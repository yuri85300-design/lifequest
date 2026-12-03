extends Node3D
## One physical card: the Blender mesh (card.glb) + a live face drawn from the rules data.
class_name Card3D

const CARD_GLB := preload("res://assets/card.glb")
const SCALE := 1.35
const COLORS := {"Red": Color(0.95, 0.2, 0.3), "Blue": Color(0.2, 0.55, 1.0), "Green": Color(0.2, 0.85, 0.45),
	"Yellow": Color(1.0, 0.8, 0.2), "Purple": Color(0.7, 0.35, 1.0)}

var uid := 0
var card_id := ""
var target_pos := Vector3.ZERO
var target_rot := Vector3.ZERO
var _vp: SubViewport
var glow: MeshInstance3D
var hover := false
var _base_y := 0.0
var spawn_t := 0.0
var spawn_from := Vector3.ZERO
var fx_offset := Vector3.ZERO
var hover_dir := Vector3(0, 0.35, 0)
var disposing := false

func _add_collider() -> void:
	var body := StaticBody3D.new()
	var sh := CollisionShape3D.new()
	var bx := BoxShape3D.new()
	bx.size = Vector3(0.63, 0.06, 0.88)
	sh.shape = bx
	body.add_child(sh)
	body.set_meta("card", self)
	add_child(body)
	glow = MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(0.72, 0.97)
	glow.mesh = qm
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.1, 0.9, 1.0, 0.0)
	glow.material_override = m
	glow.rotation_degrees.x = -90.0
	glow.position.y = -0.012
	add_child(glow)

func set_glow(c: Color, on: bool) -> void:
	if glow:
		(glow.material_override as StandardMaterial3D).albedo_color = Color(c.r, c.g, c.b, 0.85 if on else 0.0)

func setup(id: String, data: Dictionary, power_override = null, face_up := true) -> void:
	card_id = id
	_add_collider()
	scale = Vector3.ONE * SCALE
	add_child(CARD_GLB.instantiate())
	if not face_up:
		rotation_degrees.x = 180.0
		return
	_vp = SubViewport.new()
	_vp.size = Vector2i(252, 352)
	_vp.transparent_bg = false
	_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	add_child(_vp)
	var accent: Color = COLORS.get(str(data.get("color", "")), Color(0.3, 0.8, 1.0))
	var bg := ColorRect.new()
	bg.color = Color(0.04, 0.06, 0.1)
	bg.size = Vector2(252, 352)
	_vp.add_child(bg)
	var band := ColorRect.new()
	band.color = accent
	band.size = Vector2(252, 10)
	_vp.add_child(band)
	var cost := _label(str(data.get("cost", "") if data.get("cost") != null else "—"), 44, Vector2(10, 14), accent)
	_vp.add_child(cost)
	var pw = power_override if power_override != null else data.get("power")
	var power := _label(str(pw) if pw != null else "", 56, Vector2(150, 284), Color.WHITE)
	_vp.add_child(power)
	var nm := _label(str(data.get("name", id)), 30, Vector2(10, 70), Color.WHITE, 232)
	_vp.add_child(nm)
	var sub := _label(str(data.get("sub", "") if data.get("sub") != null else ""), 19, Vector2(10, 150), accent.lightened(0.3), 232)
	_vp.add_child(sub)
	var txt := _label(str(data.get("txt", "")).substr(0, 110), 16, Vector2(10, 196), Color(0.8, 0.88, 0.95), 232)
	txt.size.y = 90
	_vp.add_child(txt)
	var quad := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(0.60, 0.84)
	quad.mesh = qm
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = _vp.get_texture()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	quad.material_override = mat
	quad.rotation_degrees.x = -90.0   # the Blender card lies flat (glTF Y-up): face the quad up
	quad.position.y = 0.008
	add_child(quad)

func _label(t: String, size: int, pos: Vector2, col: Color, width := 120) -> Label:
	var l := Label.new()
	l.text = t
	l.position = pos
	l.size = Vector2(width, 40)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	return l

func _process(delta: float) -> void:
	if disposing:
		return
	var tp := target_pos + fx_offset + (hover_dir if hover else Vector3.ZERO)
	if spawn_t < 1.0:
		# deal-in: fly from the deck pile along an arc
		spawn_t = minf(1.0, spawn_t + delta / 0.75)
		var k := 1.0 - pow(1.0 - spawn_t, 3.0)
		position = spawn_from.lerp(tp, k) + Vector3(0, sin(k * PI) * 1.1, 0)
	else:
		position = position.lerp(tp, clampf(delta * 9.0, 0.0, 1.0))
	rotation_degrees = rotation_degrees.lerp(target_rot, clampf(delta * 9.0, 0.0, 1.0))

## Attack animation: charge toward the target, hold a beat, snap back.
func lunge(world_target: Vector3) -> void:
	var dir := (world_target - target_pos)
	dir.y = 0.0
	var tw := create_tween()
	tw.tween_property(self, "fx_offset", dir * 0.7 + Vector3(0, 0.5, 0), 0.22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	tw.tween_interval(0.08)
	tw.tween_property(self, "fx_offset", Vector3.ZERO, 0.3).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)

## Defeat / removal: rise, spin and shrink to nothing, then free.
func dispose() -> void:
	if disposing:
		return
	disposing = true
	var tw := create_tween().set_parallel(true)
	tw.tween_property(self, "position", position + Vector3(0, 1.2, 0), 0.6).set_ease(Tween.EASE_OUT)
	tw.tween_property(self, "rotation_degrees", rotation_degrees + Vector3(0, 360, 0), 0.6)
	tw.tween_property(self, "scale", Vector3.ONE * 0.01, 0.6).set_ease(Tween.EASE_IN)
	tw.chain().tween_callback(queue_free)

func flash(c: Color) -> void:
	set_glow(c, true)
	var tw := create_tween()
	tw.tween_interval(0.35)
	tw.tween_callback(func(): set_glow(c, false))
