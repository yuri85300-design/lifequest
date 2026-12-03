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
var shot_frame := 240
var _autoplay := false
var _autoplay_asks := 0
var sfx: Sfx
var dice_nodes := {}                # "p_i" -> Node3D
var cur_ask := {}
var by_uid := {}                    # uid -> [option dict]
var chosen_multi: Array = []
var menu: Control
var deck_names := {}
var deck_pick := ["rockers", "voodoo"]
var shake := 0.0
var chars := [null, null]
var editor := DeckEditor3D.new()
var editing := false
var campaign := Campaign3D.new()
var campaigning := false
var in_story_duel := false
var custom := {}
const CAM_EDIT := Vector3(0, 2.6, 8.4)
var intro_t := 0.0
var idle_t := 0.0
const CAM_HOME := Vector3(0, 4.7, 6.6)
var _click_test := false
var _editor_test := false
var _e2e := false
var _camp_e2e := false
var _pool_ids: Array = []
var _preset_deck: Dictionary = {}
var _click_result := ""
const DICE := preload("res://assets/dice.glb")

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	for a in args:
		if a.begins_with("--shot="): screenshot_path = a.substr(7)
		if a.begins_with("--shot-frame="): shot_frame = int(a.substr(13))
		if a == "--autoplay": _autoplay = true
		if a == "--click-test": _click_test = true
		if a == "--editor-test": _editor_test = true
		if a == "--custom-e2e": _e2e = true
		if a == "--campaign-e2e": _camp_e2e = true
	_build_world()
	_build_ui()
	sfx = Sfx.new()
	add_child(sfx)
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
	env.fog_enabled = true
	env.fog_light_color = Color(0.05, 0.07, 0.14)
	env.fog_density = 0.005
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
	_dust()
	cam = Camera3D.new()
	cam.position = Vector3(0, 5.8, 5.2)
	add_child(cam)
	cam.look_at(Vector3(0, 0.4, -0.2), Vector3.UP)
	cam.fov = 52
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-60, -20, 0)
	sun.light_energy = 0.8
	add_child(sun)

func _build_ui() -> void:
	var cl := CanvasLayer.new()
	cl.name = "CanvasLayerMenu"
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
	panel.name = "SidePanel"
	panel.position = Vector2(880, 60)
	panel.visible = false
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

func _process(d: float) -> void:
	bridge.poll()
	for key in dice_nodes:
		var dn: Node3D = dice_nodes[key]
		var age: float = dn.get_meta("age", 9.0) + d
		dn.set_meta("age", age)
		var spin: Vector3 = dn.get_meta("spin", Vector3(0, 0.4, 0))
		var damp := clampf(1.0 - age / 1.1, 0.0, 1.0)      # tumble ~1 s, then settle and slowly turn
		dn.rotation += (spin * damp + Vector3(0, 0.4, 0) * (1.0 - damp)) * d
		(dn.get_node("val") as Label3D).visible = age > 0.9
	if campaigning:
		cam.position = cam.position.lerp(campaign.cam_pos, clampf(d * 3.0, 0.0, 1.0))
		cam.look_at(campaign.cam_look, Vector3.UP)
	elif editing:
		cam.position = cam.position.lerp(CAM_EDIT, clampf(d * 4.0, 0.0, 1.0))
		cam.look_at(Vector3(0, 2.5, 0), Vector3.UP)
	elif intro_t < 1.0:
		intro_t = minf(1.0, intro_t + d / 2.6)
		var k := 1.0 - pow(1.0 - intro_t, 3.0)
		var from := Vector3(-9.0, 11.0, 11.0)
		cam.position = from.lerp(CAM_HOME, k)
		cam.look_at(Vector3(0, 0.4, -0.2), Vector3.UP)
	else:
		# gentle idle sway so the arena never feels frozen
		idle_t += d
		cam.position = CAM_HOME + Vector3(sin(idle_t * 0.35) * 0.18, sin(idle_t * 0.5) * 0.06, 0)
		cam.look_at(Vector3(0, 0.4, -0.2), Vector3.UP)
	if shake > 0.0:
		shake = maxf(0.0, shake - d * 0.5)
		cam.h_offset = randf_range(-shake, shake)
		cam.v_offset = randf_range(-shake, shake)
	else:
		cam.h_offset = 0.0
		cam.v_offset = 0.0
	_frames += 1
	if screenshot_path != "" and _frames == shot_frame and not _e2e and not _camp_e2e:
		get_viewport().get_texture().get_image().save_png(screenshot_path)
		print("SHOT ", screenshot_path)
		get_tree().quit()

func _on_message(m: Dictionary) -> void:
	match m.get("ev", ""):
		"cards":
			cards = m["cards"]
			bridge.send({"cmd": "decks"})
		"decks":
			for k in m["decks"]: deck_names[k] = m["decks"][k]["name"]
			if _camp_e2e: _run_campaign_e2e()
			elif _e2e: _run_custom_e2e()
			elif _editor_test: _run_editor_test()
			elif _autoplay or _click_test: _start_duel()
			else: _show_menu()
		"fx": _on_fx(m)
		"valid": editor.on_valid(m.get("errors", []))
		"pool": _pool_ids = m["ids"]
		"preset": _preset_deck = m["deck"] if m["deck"] != null else {}
		"progress": editor.on_progress(m)
		"story": campaign.on_story(m)
		"story_quiz": campaign.on_quiz(m["quiz"])
		"story_pair": campaign.on_pair(m["pair"])
		"analysis": editor.on_analysis(m["analysis"])
		"improvement": editor.on_improvement(m)
		"state": _render_state(m["state"])
		"log": log_label.append_text(String(m["msg"]) + "\n")
		"ask": _show_ask(m)
		"over":
			if in_story_duel: _end_story_duel(m)
			if _e2e: _e2e_over(m)
			sfx.play("win" if int(m.get("winner", 1)) == 0 else "lose")
			var w := int(m.get("winner", 1))
			if chars[w]: chars[w].victory()
			if chars[1 - w]: chars[1 - w].defeat()
			title_label.text = "Partie terminée : %s" % m.get("reason", "")
			_clear_options()
		"error": hud.text = "Erreur moteur : %s" % m.get("msg", "")

func _clear_options() -> void:
	for c in options_box.get_children():
		c.queue_free()

func _show_menu() -> void:
	menu = PanelContainer.new()
	menu.position = Vector2(380, 150)
	menu.size = Vector2(520, 420)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.05, 0.09, 0.94)
	sb.border_color = Color(1.0, 0.2, 0.6, 0.9)
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(14)
	menu.add_theme_stylebox_override("panel", sb)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	menu.add_child(v)
	var t := Label.new()
	t.text = "7 GIGS · NEON ARENA"
	t.add_theme_font_size_override("font_size", 38)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var sub := Label.new()
	sub.text = "Duel 3D — les règles viennent du moteur audité"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(sub)
	custom = DeckEditor3D.load_all()
	var ids: Array = deck_names.keys()
	for cn in custom: ids.append("custom:" + cn)
	for who in 2:
		var ob := OptionButton.new()
		ob.custom_minimum_size = Vector2(480, 44)
		for i in ids.size():
			ob.add_item(("Votre deck : " if who == 0 else "Deck de l'IA : ") + (String(deck_names[ids[i]]) if deck_names.has(ids[i]) else "★ " + String(ids[i]).substr(7)), i)
			if ids[i] == deck_pick[who]: ob.select(i)
		ob.item_selected.connect(func(idx): deck_pick[who] = ids[idx])
		v.add_child(ob)
	var cp := Button.new()
	cp.text = "Campagne : Les Cendres du Signal"
	cp.custom_minimum_size = Vector2(480, 48)
	cp.pressed.connect(_open_campaign)
	v.add_child(cp)
	var ed := Button.new()
	ed.text = "Éditeur de decks 3D"
	ed.custom_minimum_size = Vector2(480, 48)
	ed.pressed.connect(_open_editor)
	v.add_child(ed)
	var go := Button.new()
	go.text = "Lancer le duel"
	go.custom_minimum_size = Vector2(480, 60)
	go.add_theme_font_size_override("font_size", 24)
	go.pressed.connect(_start_duel)
	v.add_child(go)
	var mute := CheckButton.new()
	mute.text = "Musique et sons"
	mute.button_pressed = true
	mute.toggled.connect(func(on): sfx.enabled = on; if not on: sfx.music.stop())
	v.add_child(mute)
	$CanvasLayerMenu.add_child(menu)

func _start_duel() -> void:
	$CanvasLayerMenu/SidePanel.visible = true
	if menu: menu.queue_free()
	menu = null
	sfx.play("click")
	sfx.start_music()
	log_label.clear()
	_spawn_characters()
	var autopilot = "expert" if _camp_e2e else null
	var msg := {"cmd": "new", "level": _pending_level, "autopilot": autopilot, "deck0": deck_pick[0], "deck1": deck_pick[1], "seed": (1 if _camp_e2e else (int(Time.get_unix_time_from_system()) % 100000 if not (_autoplay or _click_test) else 11))}
	for i in 2:
		if String(deck_pick[i]).begins_with("custom:"):
			msg["deck%dobj" % i] = DeckEditor3D.load_all().get(String(deck_pick[i]).substr(7), {})
	bridge.send(msg)

func _node_of(uid) -> Card3D:
	if uid == null: return null
	return nodes.get(int(uid))

func _on_fx(m: Dictionary) -> void:
	var d: Dictionary = m.get("data", {})
	var who := int(d["p"]) if d.get("p") != null else 0
	match String(m.get("name", "")):
		"play", "call":
			sfx.play("play")
			if chars[who]: chars[who].gesture()
			var n := _node_of(d.get("uid"))
			if n: n.flash(Color(0.2, 0.9, 1.0) if who == 0 else Color(1.0, 0.3, 0.6)); burst(n.target_pos, Color(0.3, 0.9, 1.0), 14) if n else null
		"attack":
			sfx.play("attack")
			if chars[who]: chars[who].gesture()
			var a := _node_of(d.get("uid"))
			var t := _node_of(d.get("tuid"))
			var dest := t.target_pos if t else Vector3(0, 0, -2.8 if who == 0 else 2.8)
			if a: a.lunge(dest)
			shake = 0.06
		"fight":
			sfx.play("attack")
			shake = 0.16
			for k in ["uid", "tuid"]:
				var n2 := _node_of(d.get(k))
				if n2: burst(n2.target_pos + Vector3(0, 0.3, 0), Color(1.0, 0.8, 0.2), 22)
		"defeat":
			sfx.play("defeat")
			shake = 0.22
			if chars[who]: chars[who].flinch()
		"roll", "steal": sfx.play("roll")
		"turn":
			sfx.play("click")
			banner("VOTRE TOUR" if who == 0 else "TOUR DE L'IA", Color(0.2, 0.9, 1.0) if who == 0 else Color(1.0, 0.3, 0.6))
		"sell", "ability", "block": sfx.play("click")

## Burst of glowing sparks (CPUParticles3D: works on every renderer, including Android).
func burst(pos: Vector3, col: Color, amount: int) -> void:
	var p := CPUParticles3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.035
	sm.height = 0.07
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = col
	sm.material = mat
	p.mesh = sm
	p.amount = amount
	p.one_shot = true
	p.explosiveness = 1.0
	p.lifetime = 0.8
	p.direction = Vector3.UP
	p.spread = 80.0
	p.initial_velocity_min = 1.5
	p.initial_velocity_max = 3.6
	p.gravity = Vector3(0, -6, 0)
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.6
	p.position = pos
	board.add_child(p)
	p.emitting = true
	get_tree().create_timer(1.2).timeout.connect(p.queue_free)

func banner(text: String, col: Color) -> void:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", 64)
	l.add_theme_color_override("font_color", col)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.add_theme_constant_override("outline_size", 10)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(900, 90)
	l.position = Vector2(190, 250)
	l.modulate.a = 0.0
	$CanvasLayerMenu.add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "modulate:a", 1.0, 0.2)
	tw.parallel().tween_property(l, "position:y", 230.0, 0.2)
	tw.tween_interval(0.7)
	tw.tween_property(l, "modulate:a", 0.0, 0.4)
	tw.tween_callback(l.queue_free)

func _show_ask(m: Dictionary) -> void:
	cur_ask = m
	_ask_id = int(m["id"])
	chosen_multi = []
	_refresh_ask(-1)
	if _click_test and not m.has("_done"):
		_click_test_step()
	elif _autoplay and _autoplay_asks < 26:
		_autoplay_asks += 1
		var opts: Array = m["options"]
		var pick = opts[0]
		for o in opts:
			if String(m["kind"]) == "main" and o.get("action", {}).get("type", "") != "end":
				pick = o
				break
		if String(m["kind"]) == "choose": _answer([pick["value"]])
		else: _answer(pick["value"])

## Rebuilds the option buttons; `only_uid` >= 0 shows only that card's actions (after clicking it).
func _refresh_ask(only_uid: int) -> void:
	_clear_options()
	var m := cur_ask
	title_label.text = String(m.get("title", ""))
	var opts: Array = m["options"]
	var kind := String(m["kind"])
	var maxn := int(m.get("max", 1))
	var minn := int(m.get("min", 1))
	by_uid = {}
	for o in opts:
		var u := int(o["uid"]) if o.get("uid") != null else 0
		if u != 0:
			if not by_uid.has(u): by_uid[u] = []
			by_uid[u].append(o)
	for key in nodes:
		var n: Card3D = nodes[key]
		var sel := chosen_multi.has(int(n.uid)) if kind == "choose" else false
		n.set_glow(Color(1.0, 0.7, 0.1) if kind == "choose" else Color(0.1, 0.95, 1.0), by_uid.has(int(n.uid)) or sel)
	if only_uid >= 0:
		var back := Button.new()
		back.text = "← Retour"
		back.pressed.connect(func(): _refresh_ask(-1))
		options_box.add_child(back)
	for o in opts:
		var u := int(o["uid"]) if o.get("uid") != null else 0
		if only_uid >= 0 and u != only_uid: continue
		var b := Button.new()
		b.text = String(o["label"]) if String(o.get("desc", "")) == "" else "%s\n%s" % [o["label"], o["desc"]]
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size = Vector2(350, 44)
		b.pressed.connect(func(): _pick_option(o))
		options_box.add_child(b)
	if kind == "choose" and maxn > 1:
		var ok := Button.new()
		ok.text = "Valider (%d/%d)" % [chosen_multi.size(), maxn]
		ok.disabled = chosen_multi.size() < minn
		ok.pressed.connect(func(): _answer(chosen_multi.duplicate()))
		options_box.add_child(ok)

func _pick_option(o: Dictionary) -> void:
	sfx.play("click")
	var kind := String(cur_ask["kind"])
	if kind == "choose":
		var maxn := int(cur_ask.get("max", 1))
		if maxn > 1:
			if chosen_multi.has(o["value"]): chosen_multi.erase(o["value"])
			else: chosen_multi.append(o["value"])
			_refresh_ask(-1)
		else:
			_answer([o["value"]])
	else:
		_answer(o["value"])

func _answer(v) -> void:
	var id := _ask_id
	if id < 0: return
	_ask_id = -1
	for key in nodes: (nodes[key] as Card3D).set_glow(Color.WHITE, false)
	_clear_options()
	title_label.text = "…"
	bridge.send({"cmd": "answer", "id": id, "value": v})

func _card_at(pos: Vector2) -> Card3D:
	var from := cam.project_ray_origin(pos)
	var to := from + cam.project_ray_normal(pos) * 60.0
	var q := PhysicsRayQueryParameters3D.create(from, to)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit.is_empty(): return null
	return hit["collider"].get_meta("card", null)

func _unhandled_input(e: InputEvent) -> void:
	if campaigning and not in_story_duel:
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			campaign.click_at(e.position, cam)
		return
	if e is InputEventMouseMotion:
		var c := _card_at(e.position)
		for key in nodes: (nodes[key] as Card3D).hover = (nodes[key] == c)
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		var c := _card_at(e.position)
		if c != null: click_card(c)

func click_card(c: Card3D) -> void:
	if _ask_id < 0 or not by_uid.has(int(c.uid)): return
	var list: Array = by_uid[int(c.uid)]
	if list.size() == 1: _pick_option(list[0])
	else: _refresh_ask(int(c.uid))

## --click-test: proves a card CAN be clicked to act (first a playable hand card, else any option), then exits.
func _click_test_step() -> void:
	if String(cur_ask["kind"]) != "main": 
		_answer([cur_ask["options"][0]["value"]] if String(cur_ask["kind"]) == "choose" else cur_ask["options"][0]["value"])
		return
	await get_tree().process_frame
	await get_tree().process_frame
	for key in nodes:
		var n: Card3D = nodes[key]
		if by_uid.has(int(n.uid)):
			# real mouse path: project the card to the screen and ray-cast it back
			var sp := cam.unproject_position(n.global_position)
			var hit := _card_at(sp)
			_click_result = "PASS" if hit == n else "FAIL(ray hit %s)" % hit
			var before := _ask_id
			click_card(hit if hit else n)
			print("CLICKTEST ", _click_result, " card=", n.card_id, " asked=", before, " answered=", _ask_id == -1 or _ask_id != before)
			get_tree().quit()
			return
	_answer(cur_ask["options"][0]["value"])

func _render_state(s: Dictionary) -> void:
	var me: Dictionary = s["players"][0]
	var ai: Dictionary = s["players"][1]
	hud.text = "Tour %d   |   Vous : %d Gig(s), %d/%d €$, deck %d   |   IA : %d Gig(s), deck %d" % [
		s["turn"], me["gigs"].size(), me["eddies"]["ready"], me["eddies"]["total"], me["deck"], ai["gigs"].size(), ai["deck"]]
	var live := {}
	_layout(me["hand"], 2.95, 1.0, true, live, 0.4, 34.0)
	_layout(me["field"], 1.15, 1.0, true, live, 0.02, 0.0)
	_layout(ai["field"], -1.2, -1.0, true, live, 0.02, 0.0)
	_layout(ai["hand"], -2.55, -1.0, false, live, 0.1, 0.0)
	_render_dice(me["gigs"], 0, 0.45)
	_render_dice(ai["gigs"], 1, -0.45)
	for uid in nodes.keys():
		if not live.has(uid):
			var dead: Card3D = nodes[uid]
			burst(dead.global_position, Color(1.0, 0.35, 0.2), 28)
			dead.dispose()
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
			node.uid = int(c["uid"])
			var id = c.get("id")
			node.setup(str(id) if id else "", cards.get(id, {}) if id else {}, c.get("power"), face_up and id != null)
			board.add_child(node)
			node.spawn_from = Vector3(4.9, 0.4, 2.6 if side > 0 else -2.6)
			node.spawn_t = 0.0
			node.position = node.spawn_from
			nodes[key] = node
		var x := (i - (n - 1) * 0.5) * spacing
		node.target_pos = Vector3(x, y, z)
		var rot_y := 0.0 if side > 0 else 180.0
		var ready_roll := 0.0 if c.get("ready", true) else 90.0
		node.target_rot = Vector3(tilt, rot_y + ready_roll, 0)

func _exit_tree() -> void:
	bridge.stop()

func _render_dice(gigs: Array, who: int, z: float) -> void:
	for i in gigs.size():
		var key := "%d_%d" % [who, i]
		var g: Dictionary = gigs[i]
		var node: Node3D = dice_nodes.get(key)
		if node == null or int(node.get_meta("sides")) != int(g["sides"]):
			if node: node.queue_free()
			node = Node3D.new()
			var root := DICE.instantiate()
			var mesh: Node = root.find_child("D%d" % int(g["sides"]), true, false)
			if mesh == null: mesh = root.find_child("D6", true, false)
			var mi: Node3D = mesh.duplicate()
			mi.scale = Vector3.ONE * 1.35
			mi.position = Vector3.ZERO
			node.add_child(mi)
			var lab := Label3D.new()
			lab.name = "val"
			lab.font_size = 64
			lab.pixel_size = 0.0035
			lab.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			lab.position = Vector3(0, 0.38, 0)
			lab.modulate = Color(1.0, 0.75, 0.2) if who == 0 else Color(1.0, 0.3, 0.6)
			lab.outline_size = 12
			node.add_child(lab)
			node.set_meta("sides", int(g["sides"]))
			node.position = Vector3(-3.9 + i * 0.85, 2.4, z)
			node.set_meta("spin", Vector3(randf_range(-14, 14), randf_range(-14, 14), randf_range(-14, 14)))
			node.set_meta("age", 0.0)
			board.add_child(node)
			dice_nodes[key] = node
			sfx.play("gig")
		(node.get_node("val") as Label3D).text = str(int(g["value"])) if g["value"] != null else "d%d" % int(g["sides"])
		node.position = node.position.lerp(Vector3(-3.9 + i * 0.85, 0.22, z), 0.12)

	for key in dice_nodes.keys():
		var parts: PackedStringArray = String(key).split("_")
		if int(parts[0]) == who and int(parts[1]) >= gigs.size():
			dice_nodes[key].queue_free()
			dice_nodes.erase(key)

## Floating neon motes around the arena (ambient life).
func _dust() -> void:
	var p := CPUParticles3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.03
	sm.height = 0.06
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(0.4, 0.85, 1.0)
	sm.material = mat
	p.mesh = sm
	p.amount = 90
	p.lifetime = 9.0
	p.preprocess = 9.0
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	p.emission_box_extents = Vector3(9, 1.5, 6)
	p.direction = Vector3.UP
	p.spread = 20.0
	p.initial_velocity_min = 0.15
	p.initial_velocity_max = 0.45
	p.gravity = Vector3.ZERO
	p.position = Vector3(0, 1.8, 0)
	add_child(p)

func _spawn_characters() -> void:
	for c in chars:
		if c: c.queue_free()
	var spots := [Vector3(-4.7, 0.0, 1.0), Vector3(0.0, 0.0, -4.7)]
	for i in 2:
		var ch := Character3D.new()
		ch.setup(Character3D.archetype_for(deck_pick[i]))
		add_child(ch)
		ch.position = spots[i]
		ch.scale = Vector3.ONE * 1.25
		ch.face(Vector3(0, 0, 0) if i == 0 else Vector3(0, 0, 6))
		ch.look_target = Vector3(0, 0, 0)
		chars[i] = ch

func _open_editor() -> void:
	if menu: menu.visible = false
	for c in nodes.values(): c.queue_free()
	nodes.clear()
	board.visible = false
	editing = true
	if editor.get_parent() == null:
		add_child(editor)
		editor.closed.connect(_close_editor)
	editor.open(bridge, cam, cards, sfx)

func _close_editor() -> void:
	editing = false
	board.visible = true
	if menu:
		menu.queue_free()
		menu = null
	_show_menu()

## --editor-test: uses the real mouse path (project card to screen, ray-cast back, click) to build a deck.
func _run_editor_test() -> void:
	_open_editor()
	await get_tree().create_timer(1.2).timeout
	var clicked := 0
	for pass_ in ["Legend", "Tous"]:
		editor.type_filter = pass_
		editor.page = 0
		editor._apply_filters()
		await get_tree().create_timer(0.8).timeout
		for c in editor.wall.get_children():
			var sp := cam.unproject_position((c as Card3D).global_position)
			var hit := editor._card_at(sp)
			if hit == c:
				editor.add_card(c.card_id)
				clicked += 1
			if pass_ == "Legend" and editor.deck["legends"].size() >= 3: break
			if pass_ == "Tous" and editor.deck["main"].size() >= 8: break
	await get_tree().create_timer(0.8).timeout
	print("EDITORTEST legends=", editor.deck["legends"].size(), " main=", editor.deck["main"].size(), " clicked=", clicked, " valid_text=", editor.valid_label.text.replace("\n", " | "))
	if screenshot_path != "":
		get_viewport().get_texture().get_image().save_png(screenshot_path)
		print("SHOT ", screenshot_path)
	get_tree().quit()

## --custom-e2e : build a deck with real clicks -> diagnose -> improve -> apply -> save -> pick in menu -> play a whole duel.
var _e2e_log := {}
func _wait_msg(var_name: String) -> void:
	while true:
		await get_tree().process_frame
		if var_name == "pool" and not _pool_ids.is_empty(): return
		if var_name == "preset" and not _preset_deck.is_empty(): return

func _run_custom_e2e() -> void:
	bridge.send({"cmd": "preset", "key": "rockers"})
	await _wait_msg("preset")
	var legends: Array = _preset_deck["legends"]
	bridge.send({"cmd": "pool", "legends": legends})
	await _wait_msg("pool")
	# a deliberately clunky legal deck: the 40 most expensive legal cards, up to 3 copies each
	var pool: Array = _pool_ids.duplicate()
	pool.sort_custom(func(a, b): return int(cards[a].get("cost", 0) if cards[a].get("cost") != null else 0) > int(cards[b].get("cost", 0) if cards[b].get("cost") != null else 0))
	var wanted: Array = []
	for id in pool:
		for k in 3:
			if wanted.size() < 40: wanted.append(id)
	_open_editor()
	editor.deck_name = "E2E deck"
	editor.name_edit.text = "E2E deck"
	await get_tree().create_timer(1.0).timeout
	var clicks := 0
	# legends first (type filter), through the real ray-cast path
	editor.type_filter = "Legend"
	editor._apply_filters()
	for lid in legends:
		clicks += await _click_card_in_editor(lid)
	editor.type_filter = "Tous"
	editor._apply_filters()
	for id in wanted:
		clicks += await _click_card_in_editor(id)
	await get_tree().create_timer(0.6).timeout
	_e2e_log["built"] = "legends=%d main=%d clicks=%d valid=%s" % [editor.deck["legends"].size(), editor.deck["main"].size(), clicks, editor.valid_label.text.left(40)]
	print("E2E build: ", _e2e_log["built"])
	# diagnose
	editor._start("analyze")
	await editor.report_ready
	print("E2E analyse: weak_cards=%d  text_has_faiblesses=%s" % [editor.weak_ids.size(), str(editor.report_text.text.contains("Faiblesses"))])
	await get_tree().create_timer(0.5).timeout
	if screenshot_path != "": get_viewport().get_texture().get_image().save_png(screenshot_path)
	# improve
	var before_main: Array = editor.deck["main"].duplicate()
	editor._start("improve")
	await editor.report_ready
	var imp: Dictionary = editor.last_improvement
	print("E2E improve: swaps=%d improved=%s validation=%s" % [imp.get("swaps", []).size(), str(imp.get("improved")), JSON.stringify(imp.get("validation", {}))])
	await get_tree().create_timer(0.5).timeout
	if screenshot_path != "": get_viewport().get_texture().get_image().save_png(screenshot_path.replace(".png", "_improve.png"))
	editor._apply_improvement()
	var changed := 0
	for id in editor.deck["main"]:
		if not before_main.has(id): changed += 1
	print("E2E applied: changed_cards=%d size=%d" % [changed, editor.deck["main"].size()])
	await get_tree().create_timer(0.6).timeout
	editor._save()
	print("E2E saved: ", DeckEditor3D.load_all().has("E2E deck"))
	editor.close()
	await get_tree().process_frame
	var ids: Array = []
	for i in menu.find_children("*", "OptionButton", true, false)[0].item_count: ids.append((menu.find_children("*", "OptionButton", true, false)[0] as OptionButton).get_item_text(i))
	print("E2E menu lists custom deck: ", ids.any(func(t): return String(t).contains("E2E deck")))
	deck_pick[0] = "custom:E2E deck"
	_autoplay = true
	_autoplay_asks = -100000      # keep playing to the end instead of pausing the demo
	_start_duel()

func _click_card_in_editor(id: String) -> int:
	var idx: int = editor.ids.find(id)
	if idx < 0: return 0
	editor.page = idx / DeckEditor3D.PER_PAGE
	editor._show_page()
	await get_tree().create_timer(0.35).timeout
	for c in editor.wall.get_children():
		if (c as Card3D).card_id == id:
			var hit := editor._card_at(cam.unproject_position((c as Card3D).global_position))
			if hit == c:
				editor.add_card(id)
				return 1
	return 0

func _e2e_over(m: Dictionary) -> void:
	print("E2E duel finished: winner=%s reason=%s custom_cards=%d" % [str(m.get("winner")), String(m.get("reason", "")), editor.deck["main"].size()])
	get_tree().quit()

func _open_campaign() -> void:
	if menu: menu.visible = false
	for c in nodes.values(): c.queue_free()
	nodes.clear()
	board.visible = false
	campaigning = true
	if campaign.get_parent() == null:
		add_child(campaign)
		campaign.closed.connect(_close_campaign)
		campaign.duel_requested.connect(_start_story_duel)
	campaign.open(bridge, cam, cards, sfx)

func _close_campaign() -> void:
	campaigning = false
	board.visible = true
	if menu:
		menu.queue_free()
		menu = null
	_show_menu()

## A chapter duel: the chapter's enemy deck and level, the player's menu deck, real engine, real result.
func _start_story_duel(chapter: Dictionary) -> void:
	in_story_duel = true
	campaign.layer.visible = false
	campaign._clear_3d()
	board.visible = true
	deck_pick[1] = String(chapter["enemy"])
	_pending_level = String(chapter["level"])
	_start_duel()

var _pending_level := "normal"

func _end_story_duel(m: Dictionary) -> void:
	in_story_duel = false
	await get_tree().create_timer(2.2).timeout
	for c in nodes.values(): c.queue_free()
	nodes.clear()
	for k in dice_nodes.keys(): dice_nodes[k].queue_free()
	dice_nodes.clear()
	for ch in chars:
		if ch: ch.queue_free()
	chars = [null, null]
	board.visible = false
	$CanvasLayerMenu/SidePanel.visible = false
	campaign.layer.visible = true
	campaign.duel_finished(int(m.get("winner", 1)), String(m.get("reason", "")))

## --campaign-e2e : play chapter 1 end to end through the UI (real ray-cast clicks on the map and the card wall).
func _btn(prefix: String) -> Button:
	for c in campaign.body.get_children():
		if c is Button and (c as Button).text.begins_with(prefix) and not (c as Button).disabled: return c
	return null

func _wait_until(cond: Callable, secs := 8.0) -> bool:
	var t := 0.0
	while t < secs:
		if cond.call(): return true
		await get_tree().process_frame
		t += get_process_delta_time()
	return false

func _snap(name: String) -> void:
	await get_tree().create_timer(0.5).timeout
	if screenshot_path != "": get_viewport().get_texture().get_image().save_png(screenshot_path.replace(".png", "_%s.png" % name))

func _run_campaign_e2e() -> void:
	if FileAccess.file_exists(Campaign3D.SAVE_PATH): DirAccess.remove_absolute(ProjectSettings.globalize_path(Campaign3D.SAVE_PATH))
	_open_campaign()
	await _wait_until(func(): return not campaign.chapters().is_empty())
	print("CAMP map: chapters=%d unlocked=%d" % [campaign.chapters().size(), campaign.chapters().filter(func(c): return bool(c["available"])).size()])
	await get_tree().create_timer(2.5).timeout
	await _snap("map")
	# click pylon 1 with the real mouse path
	await get_tree().create_timer(0.8).timeout
	var pylon: Node3D = null
	for n in campaign.map_root.get_children():
		if n.has_meta("chapter") and int(n.get_meta("chapter")) == 0: pylon = n
	var sp := cam.unproject_position(pylon.global_position + Vector3(0, 0.5, 0))
	campaign.click_at(sp, cam)
	await get_tree().create_timer(1.5).timeout
	print("CAMP hub opened: chapter_index=", campaign.chapter_index)
	await get_tree().create_timer(1.5).timeout
	await _snap("hub")
	# briefing
	_btn("▶ Briefing").pressed.emit()
	for k in 4:
		await get_tree().create_timer(0.3).timeout
		var nb := _btn("Suite")
		if nb == null: nb = _btn("Fermer")
		if nb == null: break
		nb.pressed.emit()
		nb.pressed.emit()
	await _wait_until(func(): return _btn("♠") != null)
	# lessons: 10 cards x 3 questions, every click through the ray-cast
	_btn("♠").pressed.emit()
	await get_tree().create_timer(2.5).timeout
	await _snap("lesson")
	var ids: Array = campaign.chapters()[0]["cards"].duplicate()
	var answered := 0
	var wrong_first := false
	for id in ids:
		for round_ in 3:
			var target: Card3D = _wall_card(id)
			var before_q = campaign._quiz.duplicate()
			campaign._quiz = {}
			var hit := campaign._ray(cam.unproject_position(target.global_position), cam)
			if hit == null or not hit.has_meta("card"): print("CAMP FAIL: card not clickable ", id); get_tree().quit(1); return
			campaign.click_at(cam.unproject_position(target.global_position), cam)
			if not await _wait_until(func(): return not campaign._quiz.is_empty()): break
			var q: Dictionary = campaign._quiz
			var correct := int(q["correct"])
			if not wrong_first:      # once, answer wrongly first: it must not progress
				wrong_first = true
				var bad: int = (correct + 1) % int(q["options"].size())
				for b in campaign.body.get_children():
					if b is Button and (b as Button).text == String(q["options"][bad]):
						b.pressed.emit(); break
				await get_tree().create_timer(0.8).timeout
				print("CAMP wrong answer -> steps=", campaign.pack["state"]["steps"].get(id, 0))
				_btn("Continuer").pressed.emit()
				await get_tree().create_timer(0.8).timeout
				target = _wall_card(id)
				campaign._quiz = {}
				campaign.click_at(cam.unproject_position(target.global_position), cam)
				await _wait_until(func(): return not campaign._quiz.is_empty())
				q = campaign._quiz
				correct = int(q["correct"])
			for b in campaign.body.get_children():
				if b is Button and (b as Button).text == String(q["options"][correct]):
					b.pressed.emit(); break
			await get_tree().create_timer(0.6).timeout
			answered += 1
			var cb := _btn("Continuer")
			if cb: cb.pressed.emit()
			await get_tree().create_timer(0.5).timeout
	var st: Dictionary = campaign.pack["state"]
	var mastered := 0
	for id in ids: if int(st["steps"].get(id, 0)) >= 2 and bool(st["practices"].get(id, false)): mastered += 1
	print("CAMP lessons: answered=%d mastered=%d/10" % [answered, mastered])
	_btn("← Retour au chapitre").pressed.emit()
	await get_tree().create_timer(0.6).timeout
	# combo
	_btn("◻ Atelier").pressed.emit()
	await _wait_until(func(): return _btn("Le texte") != null)
	await _snap("combo")
	_btn("Le texte").pressed.emit()
	await get_tree().create_timer(0.8).timeout
	_btn("Continuer").pressed.emit()
	await get_tree().create_timer(0.6).timeout
	# decision
	_btn("◻ Décision").pressed.emit()
	await get_tree().create_timer(0.6).timeout
	var opt: String = String(campaign.chapters()[0]["options"][0])
	for b in campaign.body.get_children():
		if b is Button and (b as Button).text == opt: b.pressed.emit(); break
	await get_tree().create_timer(1.0).timeout
	await _snap("choice")
	campaign.show_hub(0)
	await get_tree().create_timer(0.6).timeout
	var seal := _btn("Terminer le chapitre")
	print("CAMP seal enabled: ", seal != null)
	if seal: seal.pressed.emit()
	await get_tree().create_timer(1.0).timeout
	await _snap("sealed")
	var done: bool = campaign.pack["state"]["complete"].has("signal")
	print("CAMP chapter 1 completed: ", done, " unlocked_ch2=", campaign.chapters()[1]["available"])
	# real duel against the chapter enemy
	campaign.show_hub(0)
	await get_tree().create_timer(0.5).timeout
	var duel_b := _btn("⚔ Duel")
	duel_b.pressed.emit()
	var back := await _wait_until(func(): return not in_story_duel and campaign.layer.visible, 90.0)
	await get_tree().create_timer(1.0).timeout
	print("CAMP duel returned=%s duel_recorded=%s" % [str(back), str(campaign.pack["state"]["duels"].has("signal"))])
	var save_ok := FileAccess.file_exists(Campaign3D.SAVE_PATH)
	print("CAMP saved: ", save_ok)
	get_tree().quit()

func _wall_card(id: String) -> Card3D:
	for c in campaign.wall_root.get_children():
		if not c.is_queued_for_deletion() and (c as Card3D).card_id == id: return c
	return null
