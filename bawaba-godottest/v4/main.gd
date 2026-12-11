extends Node2D

var t := 0.0
var taps := 0
var lbl: Label
var spr: Sprite2D

func _ready() -> void:
	RenderingServer.set_default_clear_color(Color(0.16, 0.10, 0.36))
	spr = Sprite2D.new()
	spr.texture = load("res://icon.svg")
	spr.position = Vector2(360, 900)
	spr.scale = Vector2(2, 2)
	add_child(spr)
	lbl = Label.new()
	lbl.position = Vector2(40, 60)
	lbl.add_theme_font_size_override("font_size", 44)
	add_child(lbl)
	_update()
	print("BAWABA_GODOT_OK ", Engine.get_version_info()["string"])

func _update() -> void:
	lbl.text = "Bawaba + Godot %s\ntaps: %d" % [Engine.get_version_info()["string"], taps]

func _process(delta: float) -> void:
	t += delta
	spr.rotation = t
	queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(Vector2(310 + sin(t * 2.0) * 220, 560), Vector2(100, 100)), Color(1, 0.8, 0.1))

func _input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed:
		taps += 1
		_update()
		print("BAWABA_TAP ", taps)
