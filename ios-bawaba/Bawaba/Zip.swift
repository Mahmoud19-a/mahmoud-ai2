import Foundation
#if canImport(Compression)
import Compression
#elseif canImport(CZlib)
import CZlib
#endif

/// One file inside a ZIP archive (an APK is a ZIP).
struct ZipEntry {
    let name: String
    let method: UInt16
    let crc: UInt32
    let compressedSize: UInt64
    let size: UInt64
    let localOffset: UInt64
    var isDirectory: Bool { name.hasSuffix("/") }
}

enum ZipError: LocalizedError {
    case notZip, corrupt(String), unsupported(String)
    var errorDescription: String? {
        switch self {
        case .notZip: return "The file is not an APK or ZIP archive."
        case .corrupt(let s): return "The archive is damaged (\(s))."
        case .unsupported(let s): return "Unsupported archive feature: \(s)."
        }
    }
}

/// Little-endian reads from a byte array.
struct Bytes {
    let b: [UInt8]
    init(_ d: Data) { b = [UInt8](d) }
    var count: Int { b.count }
    func u8(_ o: Int) -> UInt8 { o < b.count ? b[o] : 0 }
    func u16(_ o: Int) -> UInt16 { guard o + 2 <= b.count else { return 0 }; return UInt16(b[o]) | UInt16(b[o + 1]) << 8 }
    func u32(_ o: Int) -> UInt32 { guard o + 4 <= b.count else { return 0 }; return UInt32(b[o]) | UInt32(b[o + 1]) << 8 | UInt32(b[o + 2]) << 16 | UInt32(b[o + 3]) << 24 }
    func u64(_ o: Int) -> UInt64 { UInt64(u32(o)) | UInt64(u32(o + 4)) << 32 }
    func slice(_ o: Int, _ n: Int) -> [UInt8] { guard o >= 0, n >= 0, o + n <= b.count else { return [] }; return Array(b[o..<(o + n)]) }
}

/// Reads the table of contents of a ZIP file and extracts single entries (stored or deflated, ZIP64 aware).
final class ZipArchive {
    let url: URL
    private let handle: FileHandle
    let fileSize: UInt64
    private(set) var entries: [ZipEntry] = []
    private var byName: [String: Int] = [:]

    init(url: URL) throws {
        self.url = url
        guard let h = try? FileHandle(forReadingFrom: url) else { throw ZipError.notZip }
        handle = h
        fileSize = h.seekToEndOfFile()
        guard fileSize >= 22 else { throw ZipError.notZip }
        try readDirectory()
    }
    deinit { handle.closeFile() }

    private func read(_ offset: UInt64, _ count: Int) -> Data {
        guard count > 0, offset < fileSize else { return Data() }
        handle.seek(toFileOffset: offset)
        return handle.readData(ofLength: count)
    }

    private func readDirectory() throws {
        // the end-of-central-directory record is in the last 64 KB + 22 bytes
        let tailLen = Int(min(fileSize, 65_557))
        let tailStart = fileSize - UInt64(tailLen)
        let tail = Bytes(read(tailStart, tailLen))
        var eocd = -1
        var i = tail.count - 22
        while i >= 0 { if tail.u32(i) == 0x0605_4b50 { eocd = i; break }; i -= 1 }
        guard eocd >= 0 else { throw ZipError.notZip }
        var count = UInt64(tail.u16(eocd + 10))
        var cdSize = UInt64(tail.u32(eocd + 12))
        var cdOffset = UInt64(tail.u32(eocd + 16))
        if count == 0xFFFF || cdSize == 0xFFFF_FFFF || cdOffset == 0xFFFF_FFFF {
            // ZIP64: a locator sits just before the normal record and points at the 64-bit one
            let loc = eocd - 20
            guard loc >= 0, tail.u32(loc) == 0x0706_4b50 else { throw ZipError.corrupt("zip64 locator") }
            let z64 = tail.u64(loc + 8)
            let rec = Bytes(read(z64, 56))
            guard rec.u32(0) == 0x0606_4b50 else { throw ZipError.corrupt("zip64 record") }
            count = rec.u64(32); cdSize = rec.u64(40); cdOffset = rec.u64(48)
        }
        guard cdOffset + cdSize <= fileSize, cdSize < 512 * 1024 * 1024 else { throw ZipError.corrupt("central directory") }
        let cd = Bytes(read(cdOffset, Int(cdSize)))
        var p = 0
        var list: [ZipEntry] = []
        list.reserveCapacity(Int(min(count, 200_000)))
        while p + 46 <= cd.count, cd.u32(p) == 0x0201_4b50 {
            let method = cd.u16(p + 10), crc = cd.u32(p + 16)
            var comp = UInt64(cd.u32(p + 20)), size = UInt64(cd.u32(p + 24))
            let nameLen = Int(cd.u16(p + 28)), extraLen = Int(cd.u16(p + 30)), commentLen = Int(cd.u16(p + 32))
            var local = UInt64(cd.u32(p + 42))
            let name = String(decoding: cd.slice(p + 46, nameLen), as: UTF8.self)
            if comp == 0xFFFF_FFFF || size == 0xFFFF_FFFF || local == 0xFFFF_FFFF {
                var e = p + 46 + nameLen
                let end = e + extraLen
                while e + 4 <= end {
                    let id = cd.u16(e), len = Int(cd.u16(e + 2))
                    if id == 0x0001 {
                        var q = e + 4
                        if size == 0xFFFF_FFFF { size = cd.u64(q); q += 8 }
                        if comp == 0xFFFF_FFFF { comp = cd.u64(q); q += 8 }
                        if local == 0xFFFF_FFFF { local = cd.u64(q) }
                    }
                    e += 4 + len
                }
            }
            list.append(ZipEntry(name: name, method: method, crc: crc, compressedSize: comp, size: size, localOffset: local))
            p += 46 + nameLen + extraLen + commentLen
        }
        guard !list.isEmpty else { throw ZipError.corrupt("empty") }
        entries = list
        for (k, e) in list.enumerated() where byName[e.name] == nil { byName[e.name] = k }
    }

    func entry(_ name: String) -> ZipEntry? { byName[name].map { entries[$0] } }

    /// The uncompressed bytes of one entry.
    func data(_ e: ZipEntry) throws -> Data {
        let head = Bytes(read(e.localOffset, 30))
        guard head.u32(0) == 0x0403_4b50 else { throw ZipError.corrupt("local header of \(e.name)") }
        let start = e.localOffset + 30 + UInt64(head.u16(26)) + UInt64(head.u16(28))
        guard e.compressedSize < 2_000_000_000, e.size < 2_000_000_000, start + e.compressedSize <= fileSize else { throw ZipError.unsupported("file larger than 2 GB") }
        let raw = read(start, Int(e.compressedSize))
        guard raw.count == Int(e.compressedSize) else { throw ZipError.corrupt("short read of \(e.name)") }
        switch e.method {
        case 0: return raw
        case 8: return try inflateRaw(raw, size: Int(e.size))
        default: throw ZipError.unsupported("compression method \(e.method) in \(e.name)")
        }
    }

    /// Writes one entry to disk, creating folders as needed. Big entries go through in pieces.
    func extract(_ e: ZipEntry, to dest: URL) throws {
        let fm = FileManager.default
        try fm.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
        if e.size < 16_000_000 { return try data(e).write(to: dest, options: .atomic) }
        let head = Bytes(read(e.localOffset, 30))
        guard head.u32(0) == 0x0403_4b50 else { throw ZipError.corrupt("local header of \(e.name)") }
        var pos = e.localOffset + 30 + UInt64(head.u16(26)) + UInt64(head.u16(28))
        let end = pos + e.compressedSize
        guard end <= fileSize else { throw ZipError.corrupt("short entry \(e.name)") }
        let part = dest.appendingPathExtension("part")
        fm.createFile(atPath: part.path, contents: nil)
        guard let out = try? FileHandle(forWritingTo: part) else { throw ZipError.corrupt("cannot write \(dest.lastPathComponent)") }
        var written: UInt64 = 0
        do {
            func next() -> Data {
                let n = Int(min(UInt64(4 << 20), end - pos))
                let d = read(pos, n)
                pos += UInt64(d.count)
                return d
            }
            switch e.method {
            case 0:
                while pos < end { let d = next(); if d.isEmpty { break }; out.write(d); written += UInt64(d.count) }
            case 8:
                try inflateRawChunks(next: next) { out.write($0); written += UInt64($0.count) }
            default:
                throw ZipError.unsupported("compression method \(e.method) in \(e.name)")
            }
            out.closeFile()
            guard written == e.size else { throw ZipError.corrupt("\(e.name): \(written) of \(e.size) bytes") }
            try? fm.removeItem(at: dest)
            try fm.moveItem(at: part, to: dest)
        } catch {
            out.closeFile()
            try? fm.removeItem(at: part)
            throw error
        }
    }
}

/// Raw DEFLATE of unknown output size (a zlib stream's body, for example).
func inflateUnknownSize(_ src: Data) throws -> Data {
    var out = Data()
    var given = false
    try inflateRawChunks(next: { if given { return Data() }; given = true; return Data(src) }) { out.append($0) }
    return out
}

/// Raw DEFLATE in pieces: `next` gives compressed pieces (empty at the end), `out` receives the output.
func inflateRawChunks(next: () throws -> Data, out: (Data) throws -> Void) throws {
    let outSize = 1 << 20
    let buffer = UnsafeMutablePointer<UInt8>.allocate(capacity: outSize)
    defer { buffer.deallocate() }
    var input = Data(), used = 0, eof = false
    #if canImport(Compression)
    let stream = UnsafeMutablePointer<compression_stream>.allocate(capacity: 1)
    defer { stream.deallocate() }
    guard compression_stream_init(stream, COMPRESSION_STREAM_DECODE, COMPRESSION_ZLIB) == COMPRESSION_STATUS_OK else { throw ZipError.corrupt("inflate init") }
    defer { compression_stream_destroy(stream) }
    var dummy: UInt8 = 0
    while true {
        if used == input.count && !eof { input = try next(); used = 0; if input.isEmpty { eof = true } }
        let before = input.count - used
        let status: compression_status = input.withUnsafeBytes { (s: UnsafeRawBufferPointer) in
            withUnsafeMutablePointer(to: &dummy) { d in
                stream.pointee.src_ptr = UnsafePointer(s.baseAddress.map { $0.assumingMemoryBound(to: UInt8.self) + used } ?? UnsafePointer(d))
                stream.pointee.src_size = before
                stream.pointee.dst_ptr = buffer
                stream.pointee.dst_size = outSize
                return compression_stream_process(stream, eof ? Int32(COMPRESSION_STREAM_FINALIZE.rawValue) : 0)
            }
        }
        let consumed = before - stream.pointee.src_size
        used += consumed
        let produced = outSize - stream.pointee.dst_size
        if produced > 0 { try out(Data(bytes: buffer, count: produced)) }
        if status == COMPRESSION_STATUS_END { return }
        if status == COMPRESSION_STATUS_ERROR { throw ZipError.corrupt("inflate") }
        if eof && consumed == 0 && produced == 0 { throw ZipError.corrupt("deflate stream ends early") }
    }
    #elseif canImport(CZlib)
    var strm = z_stream()
    guard inflateInit2_(&strm, -15, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size)) == Z_OK else { throw ZipError.corrupt("zlib init") }
    defer { inflateEnd(&strm) }
    while true {
        if used == input.count && !eof { input = try next(); used = 0; if input.isEmpty { eof = true } }
        let before = input.count - used
        var dummy: UInt8 = 0
        let rc: Int32 = input.withUnsafeMutableBytes { (s: UnsafeMutableRawBufferPointer) in
            withUnsafeMutablePointer(to: &dummy) { d in
                strm.next_in = s.baseAddress.map { $0.assumingMemoryBound(to: Bytef.self) + used } ?? d
                strm.avail_in = uInt(before)
                strm.next_out = buffer
                strm.avail_out = uInt(outSize)
                return inflate(&strm, eof ? Z_FINISH : Z_NO_FLUSH)
            }
        }
        let consumed = before - Int(strm.avail_in)
        used += consumed
        let produced = outSize - Int(strm.avail_out)
        if produced > 0 { try out(Data(bytes: buffer, count: produced)) }
        if rc == Z_STREAM_END { return }
        if rc != Z_OK && rc != Z_BUF_ERROR { throw ZipError.corrupt("inflate rc \(rc)") }
        if eof && consumed == 0 && produced == 0 { throw ZipError.corrupt("deflate stream ends early") }
    }
    #endif
}

/// Raw DEFLATE (RFC 1951), as used inside ZIP files.
func inflateRaw(_ src: Data, size: Int) throws -> Data {
    if size == 0 { return Data() }
    guard !src.isEmpty else { throw ZipError.corrupt("empty deflate stream") }
    var dst = Data(count: size)
    #if canImport(Compression)
    // Apple's COMPRESSION_ZLIB is raw DEFLATE without the zlib header, which is what ZIP stores
    let n = dst.withUnsafeMutableBytes { (d: UnsafeMutableRawBufferPointer) -> Int in
        src.withUnsafeBytes { (s: UnsafeRawBufferPointer) -> Int in
            compression_decode_buffer(d.bindMemory(to: UInt8.self).baseAddress!, size, s.bindMemory(to: UInt8.self).baseAddress!, src.count, nil, COMPRESSION_ZLIB)
        }
    }
    guard n == size else { throw ZipError.corrupt("inflate gave \(n) of \(size) bytes") }
    #elseif canImport(CZlib)
    var strm = z_stream()
    guard inflateInit2_(&strm, -15, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size)) == Z_OK else { throw ZipError.corrupt("zlib init") }
    defer { inflateEnd(&strm) }
    var src2 = src
    let rc: Int32 = dst.withUnsafeMutableBytes { d in
        src2.withUnsafeMutableBytes { s in
            strm.next_in = s.bindMemory(to: Bytef.self).baseAddress
            strm.avail_in = uInt(src.count)
            strm.next_out = d.bindMemory(to: Bytef.self).baseAddress
            strm.avail_out = uInt(size)
            return inflate(&strm, Z_FINISH)
        }
    }
    guard rc == Z_STREAM_END, Int(strm.total_out) == size else { throw ZipError.corrupt("inflate rc \(rc)") }
    #endif
    return dst
}
