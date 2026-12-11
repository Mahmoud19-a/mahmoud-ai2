extends Node2D

var t = 0.0
var taps = 0
var lbl
var spr

func _ready():
	VisualServer.set_default_clear_color(Color(0.10, 0.28, 0.36))
	spr = Sprite.new()
	spr.texture = load("res://icon.svg")
	spr.position = Vector2(360, 900)
	spr.scale = Vector2(2, 2)
	add_child(spr)
	lbl = Label.new()
	lbl.rect_position = Vector2(40, 60)
	lbl.rect_scale = Vector2(3, 3)
	add_child(lbl)
	_update()
	print("BAWABA_GODOT_OK ", Engine.get_version_info()["string"])

func _update():
	lbl.text = "Bawaba + Godot %s\ntaps: %d" % [Engine.get_version_info()["string"], taps]

func _process(delta):
	t += delta
	spr.rotation = t
	update()

func _draw():
	draw_rect(Rect2(Vector2(310 + sin(t * 2.0) * 220, 560), Vector2(100, 100)), Color(1, 0.8, 0.1))

func _input(e):
	if e is InputEventMouseButton and e.pressed:
		taps += 1
		_update()
		print("BAWABA_TAP ", taps)
