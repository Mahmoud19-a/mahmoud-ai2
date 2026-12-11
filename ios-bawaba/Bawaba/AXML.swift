import Foundation

/// Reads Android's binary XML (AndroidManifest.xml and res/xml/*.xml inside an APK).
enum AXMLValue: Equatable {
    case string(String), int(Int), bool(Bool), ref(UInt32), other(UInt32)
    var string: String? { if case .string(let s) = self { return s }; return nil }
    var int: Int? { switch self { case .int(let i): return i; case .bool(let b): return b ? 1 : 0; default: return nil } }
}

struct AXMLElement {
    let name: String
    let depth: Int
    /// attributes keyed by name ("label", "screenOrientation", "package"...)
    var attrs: [String: AXMLValue]
    /// the same attributes keyed by Android resource id (0x01010001 = label), which survive name obfuscation
    var byId: [UInt32: AXMLValue]
}

/// A flat list of the start elements, in document order, with their depth.
func parseAXML(_ data: Data) -> [AXMLElement] {
    let x = Bytes(data)
    guard x.count > 8, x.u16(0) == 0x0003 else { return [] }
    var strings: [String] = []
    var resIds: [UInt32] = []
    var out: [AXMLElement] = []
    var depth = 0
    var p = Int(x.u16(2))
    while p + 8 <= x.count {
        let type = x.u16(p), headerSize = Int(x.u16(p + 2)), size = Int(x.u32(p + 4))
        guard size >= 8, p + size <= x.count else { break }
        switch type {
        case 0x0001: strings = readStringPool(x, at: p)
        case 0x0180:
            let n = (size - headerSize) / 4
            resIds = (0..<n).map { x.u32(p + headerSize + $0 * 4) }
        case 0x0102:
            let nameIdx = Int(x.u32(p + 20))
            let attrStart = Int(x.u16(p + 24)), attrSize = Int(x.u16(p + 26)), attrCount = Int(x.u16(p + 28))
            var el = AXMLElement(name: nameIdx < strings.count ? strings[nameIdx] : "", depth: depth, attrs: [:], byId: [:])
            for k in 0..<attrCount {
                let a = p + 16 + attrStart + k * max(attrSize, 20)
                let an = Int(x.u32(a + 4)), raw = x.u32(a + 8), dtype = x.u8(a + 15), d = x.u32(a + 16)
                let v: AXMLValue
                switch dtype {
                case 0x03: v = .string(Int(d) < strings.count ? strings[Int(d)] : "")
                case 0x10, 0x11: v = .int(Int(Int32(bitPattern: d)))
                case 0x12: v = .bool(d != 0)
                case 0x01: v = .ref(d)
                default: v = raw != 0xFFFF_FFFF && Int(raw) < strings.count ? .string(strings[Int(raw)]) : .other(d)
                }
                if an < strings.count, !strings[an].isEmpty { el.attrs[strings[an]] = v }
                if an < resIds.count, resIds[an] != 0 { el.byId[resIds[an]] = v }
            }
            out.append(el)
            depth += 1
        case 0x0103: depth = max(0, depth - 1)
        default: break
        }
        p += size
    }
    return out
}

private func readStringPool(_ x: Bytes, at p: Int) -> [String] {
    let count = Int(x.u32(p + 8)), flags = x.u32(p + 16), start = Int(x.u32(p + 20))
    let utf8 = flags & 0x100 != 0
    let headerSize = Int(x.u16(p + 2))
    var list: [String] = []
    list.reserveCapacity(min(count, 100_000))
    for i in 0..<min(count, 100_000) {
        var o = p + start + Int(x.u32(p + headerSize + i * 4))
        if utf8 {
            // utf-16 length (1-2 bytes), then utf-8 length (1-2 bytes), then the bytes
            if x.u8(o) & 0x80 != 0 { o += 2 } else { o += 1 }
            var n = Int(x.u8(o))
            if n & 0x80 != 0 { n = (n & 0x7F) << 8 | Int(x.u8(o + 1)); o += 2 } else { o += 1 }
            list.append(String(decoding: x.slice(o, n), as: UTF8.self))
        } else {
            var n = Int(x.u16(o))
            if n & 0x8000 != 0 { n = (n & 0x7FFF) << 16 | Int(x.u16(o + 2)); o += 4 } else { o += 2 }
            let units = (0..<n).map { x.u16(o + $0 * 2) }
            list.append(String(decoding: units, as: UTF16.self))
        }
    }
    return list
}
