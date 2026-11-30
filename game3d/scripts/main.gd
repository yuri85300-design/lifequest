extends Node3D
## PRIME 3D — vertical slice. Arena built in Blender, rules from the audited JS engine via EngineBridge.

const ARENA := preload("res://assets/arena.glb")
const BRIDGE_PATH := "res://bridge/engine_bridge.cjs"

var bridge := EngineBridge.new()
var cards := {}                 # catalogue from the engine
var cam: Camera3D
var board := Node3D.new()
var nodes := {}                 # uid -> Card3D
var hud: Label
var log_label: RichTextLabel
var options_box: VBoxContainer
var title_label: Label
var _ask_id := -1
var screenshot_path := ""
var _frames := 0
var _autoplay := false
var _autoplay_asks := 0

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	for a in args:
		if a.begins_with("--shot="): screenshot_path = a.substr(7)
		if a == "--autoplay": _autoplay = true
	_build_world()
	_build_ui()
	add_child(board)
	var path := ProjectSettings.globalize_path(BRIDGE_PATH)
	if not FileAccess.file_exists(path):
		path = ProjectSettings.globalize_path("res://bridge/engine_bridge.cjs")
	if not bridge.start(path):
		hud.text = "Impossible de lancer le moteur (node introuvable)."
		return
	bridge.message.connect(_on_message)
	bridge.send({"cmd": "cards"})

func _build_world() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.01, 0.015, 0.035)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.25, 0.3, 0.45)
	env.ambient_light_energy = 0.9
	env.glow_enabled = true
	env.glow_intensity = 0.55
	env.glow_bloom = 0.0
	env.glow_hdr_threshold = 1.6
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var arena := ARENA.instantiate()
	add_child(arena)
	# Blender point lights export in watts (hundreds) and blow the scene out in Godot: use our own lights.
	for l in arena.find_children("*", "Light3D", true, false):
		l.queue_free()
	for tag in [["L_cyan", Vector3(-6, 5, 5), Color(0.2, 0.8, 1.0)], ["L_mag", Vector3(6, 5, -5), Color(1.0, 0.2, 0.6)]]:
		var o := OmniLight3D.new()
		o.position = tag[1]
		o.light_color = tag[2]
		o.light_energy = 2.2
		o.omni_range = 18.0
		add_child(o)
	cam = Camera3D.new()
	cam.position = Vector3(0, 5.8, 5.2)
	add_child(cam)
	cam.look_at(Vector3(0, 0, 0.5), Vector3.UP)
	cam.fov = 52
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-60, -20, 0)
	sun.light_energy = 0.8
	add_child(sun)

func _build_ui() -> void:
	var cl := CanvasLayer.new()
	add_child(cl)
	hud = Label.new()
	hud.position = Vector2(16, 10)
	hud.add_theme_font_size_override("font_size", 20)
	cl.add_child(hud)
	log_label = RichTextLabel.new()
	log_label.position = Vector2(16, 560)
	log_label.size = Vector2(520, 150)
	log_label.scroll_following = true
	log_label.bbcode_enabled = false
	log_label.add_theme_font_size_override("normal_font_size", 15)
	cl.add_child(log_label)
	var panel := PanelContainer.new()
	panel.position = Vector2(880, 60)
	panel.size = Vector2(380, 600)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.05, 0.09, 0.88)
	sb.border_color = Color(0.1, 0.8, 1.0, 0.7)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	panel.add_theme_stylebox_override("panel", sb)
	cl.add_child(panel)
	var v := VBoxContainer.new()
	panel.add_child(v)
	title_label = Label.new()
	title_label.add_theme_font_size_override("font_size", 20)
	title_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(title_label)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.custom_minimum_size = Vector2(360, 520)
	v.add_child(sc)
	options_box = VBoxContainer.new()
	options_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(options_box)

func _process(_d: float) -> void:
	bridge.poll()
	_frames += 1
	if screenshot_path != "" and _frames == 240:
		get_viewport().get_texture().get_image().save_png(screenshot_path)
		print("SHOT ", screenshot_path)
		get_tree().quit()

func _on_message(m: Dictionary) -> void:
	match m.get("ev", ""):
		"cards":
			cards = m["cards"]
			bridge.send({"cmd": "new", "deck0": "rockers", "deck1": "voodoo", "seed": 11})
		"state": _render_state(m["state"])
		"log": log_label.append_text(String(m["msg"]) + "\n")
		"ask": _show_ask(m)
		"over":
			title_label.text = "Partie terminée : %s" % m.get("reason", "")
			_clear_options()
		"error": hud.text = "Erreur moteur : %s" % m.get("msg", "")

func _clear_options() -> void:
	for c in options_box.get_children():
		c.queue_free()

func _show_ask(m: Dictionary) -> void:
	_ask_id = int(m["id"])
	title_label.text = String(m.get("title", ""))
	_clear_options()
	var opts: Array = m["options"]
	var kind := String(m["kind"])
	var chosen: Array = []
	var maxn := int(m.get("max", 1))
	for o in opts:
		var b := Button.new()
		b.text = String(o["label"]) if String(o.get("desc", "")) == "" else "%s\n%s" % [o["label"], o["desc"]]
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size = Vector2(350, 44)
		b.pressed.connect(func():
			if kind == "choose":
				chosen.append(o["value"])
				if chosen.size() >= maxn or chosen.size() >= opts.size() or int(m.get("min", 1)) <= chosen.size() and maxn == 1:
					_answer(chosen)
			else:
				_answer(o["value"]))
		options_box.add_child(b)
	if _autoplay and _autoplay_asks < 26:
		_autoplay_asks += 1
		# deterministic demo: first sensible option
		var pick = opts[0]
		for o in opts:
			if kind == "main" and o.get("action", {}).get("type", "") != "end":
				pick = o
				break
		if kind == "choose": _answer([pick["value"]])
		else: _answer(pick["value"])

func _answer(v) -> void:
	var id := _ask_id
	_ask_id = -1
	_clear_options()
	title_label.text = "…"
	bridge.send({"cmd": "answer", "id": id, "value": v})

func _render_state(s: Dictionary) -> void:
	var me: Dictionary = s["players"][0]
	var ai: Dictionary = s["players"][1]
	hud.text = "Tour %d   |   Vous : %d Gig(s), %d/%d €$, deck %d   |   IA : %d Gig(s), deck %d" % [
		s["turn"], me["gigs"].size(), me["eddies"]["ready"], me["eddies"]["total"], me["deck"], ai["gigs"].size(), ai["deck"]]
	var live := {}
	_layout(me["hand"], 2.55, 1.0, true, live, 0.35, -42.0)
	_layout(me["field"], 1.15, 1.0, true, live, 0.02, 0.0)
	_layout(ai["field"], -1.2, -1.0, true, live, 0.02, 0.0)
	_layout(ai["hand"], -2.55, -1.0, false, live, 0.1, 0.0)
	for uid in nodes.keys():
		if not live.has(uid):
			nodes[uid].queue_free()
			nodes.erase(uid)

func _layout(list: Array, z: float, side: float, face_up: bool, live: Dictionary, y: float, tilt: float) -> void:
	var n := list.size()
	var spacing := minf(0.95, 7.4 / maxf(n, 1))
	for i in n:
		var c: Dictionary = list[i]
		var key = c["uid"] if int(c["uid"]) != 0 else "hidden_%d_%d" % [int(side), i]
		live[key] = true
		var node: Card3D = nodes.get(key)
		if node == null:
			node = Card3D.new()
			var id = c.get("id")
			node.setup(str(id) if id else "", cards.get(id, {}) if id else {}, c.get("power"), face_up and id != null)
			board.add_child(node)
			node.position = Vector3(0, 1.5, 0)
			nodes[key] = node
		var x := (i - (n - 1) * 0.5) * spacing
		node.target_pos = Vector3(x, y, z)
		var rot_y := 0.0 if side > 0 else 180.0
		var ready_roll := 0.0 if c.get("ready", true) else 90.0
		node.target_rot = Vector3(tilt, rot_y + ready_roll, 0)

func _exit_tree() -> void:
	bridge.stop()
