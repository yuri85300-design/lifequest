extends Node3D
## 3D campaign « NIGHT CITY : LES CENDRES DU SIGNAL » — 15 chapters, same rules/progression as the mobile game
## (the story module comes from the published runtime through the bridge; this client only draws and asks).
class_name Campaign3D

signal closed
signal duel_requested(chapter: Dictionary)

const SAVE_PATH := "user://campaign.json"
const SHIFT := 2.0
const CAM_MAP := Vector3(3.4, 11.5, 9.5)
const CAM_STAGE := Vector3(SHIFT, 2.2, 6.2)
const ACT_COLORS := [Color(0.2, 0.85, 1.0), Color(1.0, 0.3, 0.6), Color(1.0, 0.7, 0.2), Color(0.6, 0.4, 1.0), Color(1.0, 0.25, 0.2)]
const PARTNER := {"MARA": "corpo", "IRIS": "netrunner", "KITE": "solo", "VOSS": "maelstrom"}

var bridge: EngineBridge
var cards: Dictionary = {}
var sfx: Sfx
var cam_pos := CAM_MAP
var cam_look := Vector3(0, 0, 0)
var active := false
var pack: Dictionary = {}
var chapter_index := -1
var layer: CanvasLayer
var panel: PanelContainer
var body: VBoxContainer
var topbar: HBoxContainer
var title_label: Label
var map_root := Node3D.new()
var stage_root := Node3D.new()
var wall_root := Node3D.new()
var player_char: Character3D
var partner_char: Character3D
var _quiz: Dictionary = {}
var _quiz_id := ""
var _pending_kind := ""
var typing_tween: Tween
signal story_updated

func open(b: EngineBridge, c: Camera3D, catalogue: Dictionary, s: Sfx) -> void:
	bridge = b
	cards = catalogue
	sfx = s
	active = true
	if layer == null:
		_build_ui()
		add_child(map_root)
		add_child(stage_root)
		add_child(wall_root)
	layer.visible = true
	_send_op({"op": "init"})
	_pending_kind = "map"

func close() -> void:
	active = false
	layer.visible = false
	_clear_3d()
	closed.emit()

func _save_state() -> void:
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	f.store_string(JSON.stringify(pack.get("state", {})))
	f.close()

func load_saved() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH): return {}
	var j = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	return j if typeof(j) == TYPE_DICTIONARY else {}

func _send_op(o: Dictionary) -> void:
	var st: Dictionary = pack.get("state", load_saved())
	var m := {"cmd": "story", "state": st}
	m.merge(o)
	bridge.send(m)

# ----------------------------------------------------------------------------- UI shell --
func _build_ui() -> void:
	layer = CanvasLayer.new()
	add_child(layer)
	topbar = HBoxContainer.new()
	topbar.position = Vector2(12, 8)
	topbar.add_theme_constant_override("separation", 8)
	layer.add_child(topbar)
	var back := Button.new()
	back.text = "← Menu"
	back.pressed.connect(close)
	topbar.add_child(back)
	var mapb := Button.new()
	mapb.text = "Carte"
	mapb.pressed.connect(show_map)
	topbar.add_child(mapb)
	var jb := Button.new()
	jb.text = "Journal des décisions"
	jb.pressed.connect(show_journal)
	topbar.add_child(jb)
	title_label = Label.new()
	title_label.add_theme_font_size_override("font_size", 20)
	topbar.add_child(title_label)
	panel = PanelContainer.new()
	panel.position = Vector2(740, 60)
	panel.size = Vector2(530, 640)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.02, 0.04, 0.08, 0.93)
	sb.border_color = Color(1.0, 0.3, 0.6, 0.85)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(12)
	panel.add_theme_stylebox_override("panel", sb)
	layer.add_child(panel)
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(510, 620)
	panel.add_child(sc)
	body = VBoxContainer.new()
	body.custom_minimum_size = Vector2(500, 0)
	body.add_theme_constant_override("separation", 8)
	sc.add_child(body)

func _clear_body() -> void:
	for c in body.get_children(): c.queue_free()

func _clear_3d() -> void:
	for r in [map_root, stage_root, wall_root]:
		for c in r.get_children(): c.queue_free()
	player_char = null
	partner_char = null

func _label(text: String, size := 17, color := Color.WHITE) -> RichTextLabel:
	var l := RichTextLabel.new()
	l.bbcode_enabled = true
	l.fit_content = true
	l.scroll_active = false
	l.custom_minimum_size = Vector2(490, 0)
	l.add_theme_font_size_override("normal_font_size", size)
	l.add_theme_color_override("default_color", color)
	l.text = text
	body.add_child(l)
	return l

func _button(text: String, cb: Callable, disabled := false) -> Button:
	var b := Button.new()
	b.text = text
	b.disabled = disabled
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.custom_minimum_size = Vector2(490, 44)
	b.pressed.connect(cb)
	body.add_child(b)
	return b

# ------------------------------------------------------------------------------ messages --
func on_story(m: Dictionary) -> void:
	if not active: return
	var was_correct = m.get("correct")
	pack = m
	_save_state()
	story_updated.emit()
	match _pending_kind:
		"map": show_map()
		"hub": show_hub(chapter_index)
		"lesson": _after_quiz_answer(was_correct)
		"combo": _after_combo(was_correct)
		"choice": _after_choice()
		"seal": _after_seal()
		"duel": show_hub(chapter_index)
	_pending_kind = ""

func on_quiz(q: Dictionary) -> void:
	if not active: return
	_quiz = q
	_render_quiz()

func on_pair(p) -> void:
	if not active: return
	_render_combo(p)

func chapters() -> Array:
	return pack.get("chapters", [])

# ----------------------------------------------------------------------------------- map --
func show_map() -> void:
	_clear_3d()
	_clear_body()
	chapter_index = -1
	cam_pos = CAM_MAP
	cam_look = Vector3(3.4, 0, 0.5)
	title_label.text = "  Night City — Les Cendres du Signal"
	var done := int(pack.get("state", {}).get("complete", []).size())
	_label("[font_size=24][b]LES CENDRES DU SIGNAL[/b][/font_size]\n%d / 15 chapitres terminés." % done, 17)
	_label("Cliquez un quartier lumineux sur la carte. Les chapitres se débloquent dans l'ordre : apprenez les 10 cartes, passez le test de combo, prenez votre décision, puis scellez le chapitre.", 15, Color(0.75, 0.85, 0.95))
	var acts := {}
	for c in chapters():
		if not acts.has(int(c["act"])): acts[int(c["act"])] = []
		acts[int(c["act"])].append(c)
	for a in acts:
		_label("[color=#%s][b]ACTE %d[/b][/color]" % [ACT_COLORS[(a - 1) % 5].to_html(false), a], 15)
	var list := chapters()
	for i in list.size():
		var c: Dictionary = list[i]
		var p: Dictionary = c["progress"]
		var tag := "✓ " if bool(p["completed"]) else ("▶ " if bool(c["available"]) else "✕ ")
		_button("%s%d. %s — %s" % [tag, i + 1, c["title"], c["place"]], func(): _enter(i), not bool(c["available"]))
	var ending: Variant = pack.get("ending")
	if ending != null:
		_button("★ Voir l'épilogue", func(): _show_ending())
	# 3D: glowing district pylons along an S-shaped route
	var prev := Vector3.ZERO
	for i in list.size():
		var c2: Dictionary = list[i]
		var pos := Vector3(-6.4 + i * 0.92, 0.0, sin(i * 0.7) * 2.2)
		var col: Color = ACT_COLORS[(int(c2["act"]) - 1) % 5]
		var done2 := bool(c2["progress"]["completed"])
		var avail := bool(c2["available"])
		var body3 := StaticBody3D.new()
		body3.position = pos
		body3.set_meta("chapter", i)
		var cs := CollisionShape3D.new()
		var sh := CylinderShape3D.new()
		sh.radius = 0.4
		sh.height = 1.6
		cs.shape = sh
		cs.position.y = 0.8
		body3.add_child(cs)
		var mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.28
		cm.bottom_radius = 0.34
		cm.height = 0.5 + (0.9 if avail else 0.2)
		mi.mesh = cm
		mi.position.y = cm.height * 0.5
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color(0.3, 1.0, 0.5) if done2 else (col if avail else Color(0.25, 0.28, 0.35))
		mi.material_override = mat
		body3.add_child(mi)
		var lab := Label3D.new()
		lab.text = str(i + 1)
		lab.font_size = 80
		lab.pixel_size = 0.006
		lab.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		lab.position = Vector3(0, cm.height + 0.35, 0)
		lab.modulate = mat.albedo_color
		lab.outline_size = 12
		body3.add_child(lab)
		map_root.add_child(body3)
		if i > 0:
			var seg := MeshInstance3D.new()
			var bm := BoxMesh.new()
			var d := pos - prev
			bm.size = Vector3(d.length(), 0.04, 0.06)
			seg.mesh = bm
			seg.position = (pos + prev) * 0.5 + Vector3(0, 0.03, 0)
			seg.rotation.y = -atan2(d.z, d.x)
			var sm := StandardMaterial3D.new()
			sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			sm.albedo_color = Color(0.3, 1.0, 0.5, 1) if bool(list[i - 1]["progress"]["completed"]) else Color(0.3, 0.4, 0.6)
			seg.material_override = sm
			map_root.add_child(seg)
		prev = pos

func _enter(i: int) -> void:
	if i < 0 or i >= chapters().size() or not bool(chapters()[i]["available"]): return
	sfx.play("click")
	chapter_index = i
	show_hub(i)

# ------------------------------------------------------------------------------- chapter hub --
func _stage(partner_name: String) -> void:
	for c in stage_root.get_children(): c.queue_free()
	player_char = Character3D.new()
	player_char.setup("rocker")
	stage_root.add_child(player_char)
	player_char.position = Vector3(-1.6, 0, 1.4)
	player_char.face(Vector3(0.6, 0, 3.0))
	partner_char = Character3D.new()
	partner_char.setup(PARTNER.get(partner_name, "corpo"))
	stage_root.add_child(partner_char)
	partner_char.position = Vector3(1.3, 0, 1.4)
	partner_char.face(Vector3(-0.6, 0, 3.0))

func _speaker_of(text: String) -> String:
	var rx := RegEx.new()
	rx.compile("—\\s*([A-ZÉÈ]{3,})\\s*\\.?\\s*$")
	var m := rx.search(text.strip_edges())
	return m.get_string(1) if m else ""

func show_hub(i: int) -> void:
	_clear_3d()
	_clear_body()
	cam_pos = CAM_STAGE
	cam_look = Vector3(SHIFT, 1.1, 1.4)
	var c: Dictionary = chapters()[i]
	var p: Dictionary = c["progress"]
	_stage(_speaker_of(String(c["scene"])))
	title_label.text = "  Chapitre %d — %s" % [i + 1, c["title"]]
	_label("[font_size=22][b]%s[/b][/font_size]\n[color=#8fb4d0]%s · Acte %d[/color]\n[color=#9fd6ff]%s[/color]" % [c["title"], c["place"], int(c["act"]), c["theme"]], 17)
	var mastered := 0
	for id in c["cards"]:
		var s := int(pack["state"]["steps"].get(id, 0))
		if s >= 2 and bool(pack["state"]["practices"].get(id, false)): mastered += 1
	_button("▶ Briefing et transmission", func(): _dialogue(i, "intro"))
	_button("♠ Leçons des cartes — %d / %d maîtrisées" % [mastered, int(p["total"])], func(): show_lesson(i))
	_button("%s Atelier de combo" % ("✓" if bool(p["combo"]) else "◻"), func(): _open_combo(i))
	_button("%s Décision narrative" % ("✓" if bool(p["choice"]) else "◻"), func(): _show_choice(i))
	_button("%s Duel réel : %s (%s)" % ["✓" if bool(p["duel"]) else "⚔", c["enemyName"], c["levelName"]], func(): duel_requested.emit(c))
	var ready := mastered == int(p["total"]) and bool(p["combo"]) and bool(p["choice"])
	if bool(p["completed"]):
		_label("[color=#55ff88][b]✓ Chapitre terminé.[/b][/color]\n[i]%s[/i]" % c["reveal"], 16)
		if i < chapters().size() - 1:
			_button("Chapitre suivant →", func(): _enter(i + 1))
		else:
			_button("★ Voir l'épilogue", func(): _show_ending())
	else:
		_button("Terminer le chapitre", func(): _seal(i), not ready)
		if not ready:
			_label("[color=#ffd27a]Pour terminer : maîtrisez les 10 cartes (2 quiz + 1 décision tactique chacune), réussissez le combo et prenez votre décision. Le duel est un défi à part : une victoire réelle est enregistrée.[/color]", 14)

# ----------------------------------------------------------------------------- dialogue --
func _dialogue(i: int, kind: String) -> void:
	var c: Dictionary = chapters()[i]
	_clear_body()
	var parts: Array = [String(c["intro"]), String(c["scene"])] if kind == "intro" else [String(c["response"][int(pack["state"]["choices"].get(c["id"], 0))])]
	var rt := _label("", 18)
	var idx := [0]
	var show := func(): pass
	var nxt: Array = [null]
	show = func():
		var txt: String = parts[idx[0]]
		var sp := _speaker_of(txt)
		if sp != "" and partner_char: partner_char.gesture()
		rt.text = txt
		rt.visible_ratio = 0.0
		if typing_tween: typing_tween.kill()
		typing_tween = create_tween()
		typing_tween.tween_property(rt, "visible_ratio", 1.0, clampf(txt.length() * 0.018, 0.6, 5.0))
		(nxt[0] as Button).text = "Suite ▶" if idx[0] < parts.size() - 1 else "Fermer"
	nxt[0] = _button("Suite ▶", func():
		if rt.visible_ratio < 1.0:
			typing_tween.kill()
			rt.visible_ratio = 1.0
			return
		idx[0] += 1
		if idx[0] >= parts.size(): show_hub(i)
		else: show.call())
	show.call()

# -------------------------------------------------------------------------------- lessons --
func show_lesson(i: int) -> void:
	_clear_3d()
	_clear_body()
	cam_pos = Vector3(SHIFT, 2.4, 8.2)
	cam_look = Vector3(SHIFT, 2.3, 0)
	var c: Dictionary = chapters()[i]
	title_label.text = "  Chapitre %d — Leçons des cartes" % (i + 1)
	_label("[font_size=22][b]Leçons des cartes[/b][/font_size]\nCliquez une carte : 2 quiz de lecture puis 1 décision tactique. [color=#ffd24a]Or = maîtrisée[/color], [color=#4de3ff]cyan = en cours[/color].", 16)
	_button("← Retour au chapitre", func(): show_hub(i))
	_refresh_wall(i)

func _refresh_wall(i: int) -> void:
	for ch in wall_root.get_children(): ch.queue_free()
	var c: Dictionary = chapters()[i]
	var ids: Array = c["cards"]
	for k in ids.size():
		var id: String = ids[k]
		var card := Card3D.new()
		card.setup(id, cards.get(id, {}), null, true)
		card.hover_dir = Vector3(0, 0, 0.35)
		card.spawn_t = 1.0
		wall_root.add_child(card)
		var col := k % 5
		var row := k / 5
		card.target_pos = Vector3((col - 2) * 1.25, 3.0 - row * 1.55, 0)
		card.position = card.target_pos
		card.target_rot = Vector3(90, 0, 0)
		card.rotation_degrees = Vector3(90, 0, 0)
		var s := int(pack["state"]["steps"].get(id, 0))
		var pr := bool(pack["state"]["practices"].get(id, false))
		if s >= 2 and pr: card.set_glow(Color(1.0, 0.8, 0.2), true)
		elif s > 0 or pr: card.set_glow(Color(0.3, 0.9, 1.0), true)

func _card_click(card: Card3D) -> void:
	_quiz_id = card.card_id
	var st: Dictionary = pack["state"]
	var s := int(st["steps"].get(_quiz_id, 0))
	if s >= 2 and bool(st["practices"].get(_quiz_id, false)):
		_clear_body()
		_label("[color=#ffd24a][b]✓ Carte maîtrisée.[/b][/color]\n%s" % String(cards.get(_quiz_id, {}).get("name", _quiz_id)), 18)
		_button("← Retour aux cartes", func(): show_lesson(chapter_index))
		return
	var req := {"cmd": "story_quiz", "id": _quiz_id}
	if s >= 2: req["practice"] = true
	else: req["stage"] = s
	bridge.send(req)

func _render_quiz() -> void:
	_clear_body()
	var info: Dictionary = _quiz.get("card", {})
	var st: Dictionary = pack["state"]
	var s := int(st["steps"].get(_quiz_id, 0))
	var stage_txt := "Quiz %d / 2" % (s + 1) if s < 2 else "Décision tactique"
	_label("[font_size=20][b]%s[/b][/font_size]  [color=#8fb4d0]%s[/color]" % [info.get("name", _quiz_id), stage_txt], 17)
	var inf: Dictionary = info.get("info", {})
	_label("[color=#9fd6ff]%s · %s · %s · %s[/color]\n%s" % [inf.get("type", ""), inf.get("color", ""), inf.get("price", ""), inf.get("ram", ""), String(inf.get("effect", "")).left(240)], 14)
	_label("[b]%s[/b]" % _quiz.get("question", ""), 17)
	var opts: Array = _quiz.get("options", [])
	for k in opts.size():
		_button(String(opts[k]), func(): _answer_quiz(k))
	_button("← Retour aux cartes", func(): show_lesson(chapter_index))

func _answer_quiz(k: int) -> void:
	sfx.play("click")
	var st: Dictionary = pack["state"]
	var s := int(st["steps"].get(_quiz_id, 0))
	_pending_kind = "lesson"
	if s >= 2: _send_op({"op": "practice", "id": _quiz_id, "answer": k})
	else: _send_op({"op": "learn", "id": _quiz_id, "stage": s, "answer": k})

func _after_quiz_answer(correct) -> void:
	_clear_body()
	var good: bool = (correct == true)
	sfx.play("gig" if good else "defeat")
	if good:
		_label("[color=#55ff88][b]✔ Bonne réponse.[/b][/color]\n%s" % String(_quiz.get("why", "")), 16)
	else:
		_label("[color=#ff8866][b]✘ Pas tout à fait.[/b][/color]\n%s" % String(_quiz.get("why", "")), 16)
	_button("Continuer", func(): show_lesson(chapter_index))
	_refresh_wall(chapter_index)

# ---------------------------------------------------------------------------------- combo --
func _open_combo(i: int) -> void:
	bridge.send({"cmd": "story_pair", "id": chapters()[i]["id"]})

func _render_combo(p) -> void:
	_clear_3d()
	_clear_body()
	cam_pos = Vector3(SHIFT, 2.3, 6.8)
	cam_look = Vector3(SHIFT, 2.0, 0)
	_stage_cards_pair(p)
	var c: Dictionary = chapters()[chapter_index]
	_label("[font_size=22][b]Test de combo[/b][/font_size]", 17)
	if p != null:
		_label("[b]%s[/b]\n%s" % [p["title"], p["reason"]], 15)
	_label("Que faut-il vérifier avant de combiner ces deux cartes ?", 17)
	var opts := ["Le texte, les coûts, la couleur, la RAM, le timing et les cibles.", "Elles s'activent automatiquement si je les possède.", "Les effets ignorent les réactions adverses."]
	for k in opts.size():
		_button(opts[k], func():
			_pending_kind = "combo"
			_send_op({"op": "combo", "id": c["id"], "answer": k}))
	_button("← Retour au chapitre", func(): show_hub(chapter_index))

func _stage_cards_pair(p) -> void:
	if p == null: return
	for k in 2:
		var d: Dictionary = p["a"] if k == 0 else p["b"]
		var card := Card3D.new()
		card.setup(String(d["id"]), cards.get(String(d["id"]), {}), null, true)
		card.spawn_t = 1.0
		wall_root.add_child(card)
		card.target_pos = Vector3(-1.0 + k * 2.0, 2.2, 0)
		card.position = card.target_pos
		card.target_rot = Vector3(90, 0, 0)
		card.rotation_degrees = Vector3(90, 0, 0)
		card.scale = Vector3.ONE * 1.6

func _after_combo(correct) -> void:
	_clear_body()
	if correct == true:
		sfx.play("gig")
		_label("[color=#55ff88][b]✔ Exact.[/b][/color] Les combos ont des conditions : texte, coût, couleur, RAM, timing, cibles.", 17)
	else:
		sfx.play("defeat")
		_label("[color=#ff8866][b]✘ Non.[/b][/color] Les combos ont des conditions. Relisez les deux cartes.", 17)
	_button("Continuer", func(): show_hub(chapter_index))

# ------------------------------------------------------------------------------- decision --
func _show_choice(i: int) -> void:
	_clear_body()
	var c: Dictionary = chapters()[i]
	_label("[font_size=22][b]Décision[/b][/font_size]", 17)
	_label("[b]%s[/b]" % c["question"], 18)
	for k in 2:
		_button(String(c["options"][k]), func():
			_pending_kind = "choice"
			_send_op({"op": "choose", "id": c["id"], "option": k}))
	_button("← Retour au chapitre", func(): show_hub(i))

func _after_choice() -> void:
	sfx.play("play")
	var c: Dictionary = chapters()[chapter_index]
	_dialogue(chapter_index, "response")
	var imp := ""
	for e in pack.get("journal", []):
		if String(e["id"]) == String(c["id"]): imp = String(e["impact"])
	if imp != "":
		_label("[color=#ffd24a][b]Conséquence :[/b][/color] %s" % imp, 16)

# ---------------------------------------------------------------------- seal / ending / journal --
func _seal(i: int) -> void:
	_pending_kind = "seal"
	_send_op({"op": "seal", "id": chapters()[i]["id"]})

func _after_seal() -> void:
	var c: Dictionary = chapters()[chapter_index]
	if bool(c["progress"]["completed"]):
		sfx.play("win")
		_clear_body()
		_label("[font_size=24][color=#55ff88][b]CHAPITRE TERMINÉ[/b][/color][/font_size]\n[i]%s[/i]" % c["reveal"], 18)
		if chapter_index >= chapters().size() - 1:
			_button("★ Voir l'épilogue", func(): _show_ending())
		else:
			_button("Chapitre suivant →", func(): _enter(chapter_index + 1))
		_button("← Retour au chapitre", func(): show_hub(chapter_index))
	else:
		show_hub(chapter_index)

func _show_ending() -> void:
	_clear_3d()
	_clear_body()
	cam_pos = CAM_STAGE
	cam_look = Vector3(SHIFT, 1.1, 1.4)
	_stage("IRIS")
	var e: Variant = pack.get("ending")
	if e == null:
		_label("L'épilogue se débloque après le dernier chapitre.", 17)
		_button("← Carte", show_map)
		return
	_label("[font_size=26][b]%s[/b][/font_size]" % e["title"], 18)
	_label(String(e["text"]), 17)
	_label("[color=#9fd6ff]%s[/color]" % e["ally"], 16)
	_label("[color=#9fd6ff]%s[/color]" % e["city"], 16)
	_button("← Carte", show_map)

func show_journal() -> void:
	_clear_body()
	var j: Array = pack.get("journal", [])
	_label("[font_size=22][b]Journal des décisions · %d / 15[/b][/font_size]" % j.size(), 17)
	if j.is_empty(): _label("Aucune décision enregistrée.", 16)
	for e in j:
		_label("[b]%s[/b] — %s\n[color=#9fd6ff]%s[/color]" % [e["title"], e["decision"], e["impact"]], 15)
	_button("← Carte", show_map)

# -------------------------------------------------------------------------------- duel hook --
func duel_finished(winner: int, reason: String) -> void:
	if chapter_index < 0: return
	_pending_kind = "duel"
	_send_op({"op": "duel", "id": chapters()[chapter_index]["id"], "result": {"winner": winner, "status": "complete", "reason": reason}})

# ------------------------------------------------------------------------------------ input --
func _ray(pos: Vector2, cam: Camera3D) -> Node:
	var from := cam.project_ray_origin(pos)
	var q := PhysicsRayQueryParameters3D.create(from, from + cam.project_ray_normal(pos) * 80.0)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	return hit["collider"] if not hit.is_empty() else null

func click_at(pos: Vector2, cam: Camera3D) -> void:
	var n := _ray(pos, cam)
	if n == null: return
	if n.has_meta("chapter"): _enter(int(n.get_meta("chapter")))
	elif n.has_meta("card") and wall_root.is_ancestor_of(n): _card_click(n.get_meta("card"))
