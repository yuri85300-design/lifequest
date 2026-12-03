extends Node3D
## 3D deck editor: the 150 cards on a wall you browse and click. Legality comes from the audited engine (validate).
class_name DeckEditor3D

signal closed
signal report_ready
const PER_PAGE := 18
const COLS := 6
const SAVE_PATH := "user://decks.json"
const TYPE_ORDER := ["Tous", "Legend", "Unit", "Gear", "Event", "Gig"]

var bridge: EngineBridge
var cam: Camera3D
var cards: Dictionary = {}
var ids: Array = []              # filtered, sorted ids
var page := 0
var color_filter := "Tous"
var type_filter := "Tous"
var search := ""
var deck := {"legends": [], "main": []}
var deck_name := "Mon deck"
var wall := Node3D.new()
var layer: CanvasLayer
var info: Label
var list_box: VBoxContainer
var page_label: Label
var valid_label: Label
var name_edit: LineEdit
var active := false
var sfx: Sfx
var weak_ids: Array = []
var report_panel: PanelContainer
var report_text: RichTextLabel
var report_actions: HBoxContainer
var progress_label: Label
var last_improvement: Dictionary = {}
var busy := false

func open(b: EngineBridge, c: Camera3D, catalogue: Dictionary, s: Sfx) -> void:
	bridge = b
	cam = c
	cards = catalogue
	sfx = s
	active = true
	if wall.get_parent() == null:
		add_child(wall)
		_build_ui()
	layer.visible = true
	wall.visible = true
	_apply_filters()
	_refresh_deck()

func close() -> void:
	active = false
	layer.visible = false
	wall.visible = false
	for ch in wall.get_children(): ch.queue_free()
	closed.emit()

func _build_ui() -> void:
	layer = CanvasLayer.new()
	add_child(layer)
	var top := HBoxContainer.new()
	top.position = Vector2(12, 8)
	top.add_theme_constant_override("separation", 8)
	layer.add_child(top)
	var se := LineEdit.new()
	se.placeholder_text = "Rechercher une carte…"
	se.custom_minimum_size = Vector2(220, 36)
	se.text_changed.connect(func(t): search = t.to_lower(); page = 0; _apply_filters())
	top.add_child(se)
	for col in ["Tous", "Red", "Blue", "Green", "Yellow", "Purple"]:
		var b := Button.new()
		b.text = {"Tous": "Toutes", "Red": "Rouge", "Blue": "Bleu", "Green": "Vert", "Yellow": "Jaune", "Purple": "Violet"}[col]
		b.pressed.connect(func(): color_filter = col; page = 0; _apply_filters())
		top.add_child(b)
	var top2 := HBoxContainer.new()
	top2.position = Vector2(12, 52)
	top2.add_theme_constant_override("separation", 8)
	layer.add_child(top2)
	for ty in TYPE_ORDER:
		var b2 := Button.new()
		b2.text = {"Tous": "Tous types", "Legend": "Légendes", "Unit": "Unités", "Gear": "Équipements", "Event": "Événements", "Gig": "Gigs"}[ty]
		b2.pressed.connect(func(): type_filter = ty; page = 0; _apply_filters())
		top2.add_child(b2)
	var nav := HBoxContainer.new()
	nav.position = Vector2(12, 660)
	nav.add_theme_constant_override("separation", 10)
	layer.add_child(nav)
	var prev := Button.new()
	prev.text = "◀"
	prev.custom_minimum_size = Vector2(60, 40)
	prev.pressed.connect(func(): _turn_page(-1))
	nav.add_child(prev)
	page_label = Label.new()
	page_label.custom_minimum_size = Vector2(220, 40)
	page_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nav.add_child(page_label)
	var nxt := Button.new()
	nxt.text = "▶"
	nxt.custom_minimum_size = Vector2(60, 40)
	nxt.pressed.connect(func(): _turn_page(1))
	nav.add_child(nxt)
	info = Label.new()
	info.position = Vector2(300, 668)
	info.text = "Clic gauche : ajouter · Clic droit : retirer · Molette : changer de page"
	layer.add_child(info)
	var panel := PanelContainer.new()
	panel.position = Vector2(930, 8)
	panel.size = Vector2(342, 700)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.05, 0.09, 0.9)
	sb.border_color = Color(1.0, 0.2, 0.6, 0.8)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	panel.add_theme_stylebox_override("panel", sb)
	layer.add_child(panel)
	var v := VBoxContainer.new()
	panel.add_child(v)
	name_edit = LineEdit.new()
	name_edit.text = deck_name
	name_edit.text_changed.connect(func(t): deck_name = t)
	v.add_child(name_edit)
	valid_label = Label.new()
	valid_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	valid_label.custom_minimum_size = Vector2(320, 70)
	v.add_child(valid_label)
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(320, 470)
	v.add_child(sc)
	list_box = VBoxContainer.new()
	sc.add_child(list_box)
	var row := HBoxContainer.new()
	v.add_child(row)
	var save := Button.new()
	save.text = "Enregistrer"
	save.pressed.connect(_save)
	row.add_child(save)
	var clear := Button.new()
	clear.text = "Vider"
	clear.pressed.connect(func(): deck = {"legends": [], "main": []}; _refresh_deck())
	row.add_child(clear)
	var back := Button.new()
	back.text = "Retour"
	back.pressed.connect(close)
	row.add_child(back)
	var row2 := HBoxContainer.new()
	v.add_child(row2)
	var an := Button.new()
	an.text = "🔍 Analyser"
	an.pressed.connect(func(): _start("analyze"))
	row2.add_child(an)
	var im := Button.new()
	im.text = "⚙ Améliorer"
	im.pressed.connect(func(): _start("improve"))
	row2.add_child(im)
	progress_label = Label.new()
	progress_label.custom_minimum_size = Vector2(320, 24)
	v.add_child(progress_label)
	_build_report()

func _apply_filters() -> void:
	ids = []
	for id in cards:
		var c: Dictionary = cards[id]
		if color_filter != "Tous" and String(c.get("color", "")) != color_filter: continue
		if type_filter != "Tous" and String(c.get("type", "")) != type_filter: continue
		if search != "" and not (String(c.get("name", "")).to_lower().contains(search) or String(c.get("sub", "")).to_lower().contains(search)): continue
		ids.append(id)
	ids.sort_custom(func(a, b): return String(cards[a]["name"]) < String(cards[b]["name"]))
	_show_page()

func _turn_page(dir: int) -> void:
	var pages := maxi(1, ceili(float(ids.size()) / PER_PAGE))
	page = (page + dir + pages) % pages
	_show_page()

func _show_page() -> void:
	for ch in wall.get_children(): ch.queue_free()
	var pages := maxi(1, ceili(float(ids.size()) / PER_PAGE))
	page = clampi(page, 0, pages - 1)
	page_label.text = "Page %d / %d  (%d cartes)" % [page + 1, pages, ids.size()]
	var start := page * PER_PAGE
	for i in range(start, mini(start + PER_PAGE, ids.size())):
		var k := i - start
		var id: String = ids[i]
		var c := Card3D.new()
		c.setup(id, cards[id], null, true)
		c.hover_dir = Vector3(0, 0, 0.35)
		c.spawn_t = 1.0
		c.uid = i + 1
		wall.add_child(c)
		var col := k % COLS
		var row := k / COLS
		c.target_pos = Vector3((col - (COLS - 1) * 0.5) * 1.12, 3.45 - row * 1.5, 0)
		c.position = c.target_pos + Vector3(0, 0, -1.0)
		c.target_rot = Vector3(90, 0, 0)
		c.rotation_degrees = Vector3(90, 0, 0)
		var lab := Label3D.new()
		lab.name = "count"
		lab.font_size = 72
		lab.pixel_size = 0.004
		lab.outline_size = 14
		lab.modulate = Color(1.0, 0.8, 0.2)
		lab.position = Vector3(0, 0.0, 0.05)
		lab.rotation_degrees.x = -90.0
		lab.position = Vector3(0.0, 0.02, -0.5)
		c.add_child(lab)
	_update_counts()
	_mark_weak()

func _copies(id: String) -> int:
	var n := 0
	for x in deck["main"]: if x == id: n += 1
	for x in deck["legends"]: if x == id: n += 1
	return n

func _update_counts() -> void:
	for c in wall.get_children():
		var n := _copies(String((c as Card3D).card_id))
		var lab := c.get_node_or_null("count") as Label3D
		if lab: lab.text = ("×%d" % n) if n > 0 else ""

func add_card(id: String) -> void:
	var t := String(cards[id].get("type", ""))
	if t == "Legend":
		if deck["legends"].size() >= 3 or deck["legends"].has(id): return
		deck["legends"].append(id)
	else:
		if deck["main"].size() >= 50 or _copies(id) >= 3: return
		deck["main"].append(id)
	sfx.play("play")
	_refresh_deck()

func remove_card(id: String) -> void:
	if deck["legends"].has(id): deck["legends"].erase(id)
	elif deck["main"].has(id): deck["main"].erase(id)
	else: return
	sfx.play("click")
	_refresh_deck()

func _refresh_deck() -> void:
	_update_counts()
	for ch in list_box.get_children(): ch.queue_free()
	var head := Label.new()
	head.text = "Légendes %d/3 · Cartes %d/50 (40 minimum)" % [deck["legends"].size(), deck["main"].size()]
	head.add_theme_font_size_override("font_size", 18)
	list_box.add_child(head)
	var counts := {}
	for id in deck["legends"]: counts[id] = 1
	var seen := {}
	for id in deck["main"]: counts[id] = int(counts.get(id, 0)) + 1
	var order: Array = deck["legends"].duplicate()
	for id in deck["main"]:
		if not seen.has(id) and not order.has(id): order.append(id)
		seen[id] = true
	for id in order:
		var b := Button.new()
		b.text = "%s%s ×%d   [%s]" % ["⚠ " if weak_ids.has(id) else "", cards[id]["name"], counts[id], str(cards[id].get("cost") if cards[id].get("cost") != null else "—")]
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.pressed.connect(func(): remove_card(id))
		list_box.add_child(b)
	valid_label.text = "Vérification…"
	bridge.send({"cmd": "validate", "deck": deck})

func on_valid(errors: Array) -> void:
	if not active or valid_label == null: return
	if errors.is_empty():
		valid_label.text = "✔ Deck légal : jouable."
		valid_label.add_theme_color_override("font_color", Color(0.3, 1.0, 0.5))
	else:
		valid_label.text = "✘ " + "\n✘ ".join(PackedStringArray(errors.slice(0, 3)))
		valid_label.add_theme_color_override("font_color", Color(1.0, 0.5, 0.4))

func _save() -> void:
	var all := load_all()
	all[deck_name] = deck.duplicate(true)
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	f.store_string(JSON.stringify(all))
	f.close()
	sfx.play("gig")
	info.text = "Deck « %s » enregistré." % deck_name

static func load_all() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH): return {}
	var j = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	return j if typeof(j) == TYPE_DICTIONARY else {}

func _card_at(pos: Vector2) -> Card3D:
	var from := cam.project_ray_origin(pos)
	var q := PhysicsRayQueryParameters3D.create(from, from + cam.project_ray_normal(pos) * 60.0)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit.is_empty(): return null
	return hit["collider"].get_meta("card", null)

func _unhandled_input(e: InputEvent) -> void:
	if not active: return
	if e is InputEventMouseMotion:
		var c := _card_at(e.position)
		for w in wall.get_children(): (w as Card3D).hover = (w == c)
	elif e is InputEventMouseButton and e.pressed:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP: _turn_page(-1)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN: _turn_page(1)
		else:
			var c := _card_at(e.position)
			if c == null: return
			if e.button_index == MOUSE_BUTTON_LEFT: add_card(c.card_id)
			elif e.button_index == MOUSE_BUTTON_RIGHT: remove_card(c.card_id)

# ------------------------------------------------------------------ diagnosis / improvement --
func _build_report() -> void:
	report_panel = PanelContainer.new()
	report_panel.position = Vector2(150, 90)
	report_panel.size = Vector2(740, 560)
	report_panel.visible = false
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.02, 0.04, 0.08, 0.96)
	sb.border_color = Color(0.1, 0.9, 1.0, 0.9)
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(14)
	report_panel.add_theme_stylebox_override("panel", sb)
	layer.add_child(report_panel)
	var v := VBoxContainer.new()
	report_panel.add_child(v)
	report_text = RichTextLabel.new()
	report_text.bbcode_enabled = true
	report_text.custom_minimum_size = Vector2(710, 470)
	report_text.scroll_active = true
	v.add_child(report_text)
	report_actions = HBoxContainer.new()
	v.add_child(report_actions)

func _start(cmd: String) -> void:
	if busy: return
	busy = true
	report_panel.visible = false
	progress_label.text = "Simulation en cours…"
	bridge.send({"cmd": cmd, "deck": deck})

func on_progress(m: Dictionary) -> void:
	if progress_label: progress_label.text = "%s… %d %%" % [String(m.get("phase", "")).capitalize(), int(m.get("pct", 0))]

func _bar(v: float, width := 20) -> String:
	var n := int(round(clampf(v, 0.0, 1.0) * width))
	return "█".repeat(n) + "░".repeat(width - n)

func _analysis_bbcode(a: Dictionary) -> String:
	var t := "[font_size=24][b]Diagnostic de « %s »[/b][/font_size]\n\n" % deck_name
	if not bool(a.get("legal", false)):
		t += "[color=#ff8866]Deck illégal : corrigez-le avant l'analyse.[/color]\n"
		for e in a.get("errors", []): t += "✘ %s\n" % e
		return t
	var st: Dictionary = a["structure"]
	var rate := float(a["overall"]["rate"])
	var rc := "#55ff88" if rate >= 0.55 else ("#ffd24a" if rate >= 0.45 else "#ff7755")
	t += "[b]Résultat simulé[/b] : [color=%s]%d %%[/color] de victoires contre les 10 decks du jeu (%d parties, les deux côtés)\n\n" % [rc, int(round(rate * 100)), int(a["overall"]["n"])]
	t += "[b]Faiblesses détectées[/b]\n"
	for w in a["weaknesses"]: t += "• %s\n" % w
	t += "\n[b]Courbe de coût[/b] (cartes par coût, 8 = 8 et +)\n"
	var curve: Array = st["curve"]
	var mx := 1.0
	for c in curve: mx = maxf(mx, float(c))
	for i in curve.size(): t += "%d  %s %d\n" % [i, _bar(float(curve[i]) / mx, 16), int(curve[i])]
	t += "\n[b]Composition[/b] : "
	for k in st["byType"]: t += "%s %d · " % [k, int(st["byType"][k])]
	t += "coût moyen %s\n" % str(st["avgCost"])
	var op: Dictionary = st["opening"]
	t += "[b]Main de départ (6 cartes)[/b] : %d %% d'avoir une carte à coût 0-2, %d %% d'en avoir deux, %d %% de n'en avoir aucune\n\n" % [int(op["atLeastOneEarly"] * 100), int(op["atLeastTwoEarly"] * 100), int(op["noEarly"] * 100)]
	t += "[b]Face à chaque deck[/b]\n"
	var ms: Array = a["matchups"].duplicate()
	ms.sort_custom(func(x, y): return float(x["rate"]) < float(y["rate"]))
	for m in ms:
		var r := float(m["rate"])
		t += "%s %3d %%  %s\n" % [_bar(r, 12), int(round(r * 100)), String(m["name"])]
	if not a["weakCards"].is_empty():
		t += "\n[b]Cartes les plus faibles[/b] (⚠ rouge sur le mur)\n"
		for c in a["weakCards"]: t += "⚠ %s ×%d — %s\n" % [c["name"], int(c["copies"]), "; ".join(PackedStringArray(c["why"]))]
	return t

func on_analysis(a: Dictionary) -> void:
	busy = false
	progress_label.text = "Analyse terminée."
	weak_ids = []
	for c in a.get("weakCards", []): weak_ids.append(String(c["id"]))
	report_text.text = ""
	report_text.append_text(_analysis_bbcode(a))
	_set_actions([["Fermer", func(): report_panel.visible = false]])
	report_panel.visible = true
	_refresh_deck()
	_mark_weak()
	report_ready.emit()

func on_improvement(m: Dictionary) -> void:
	busy = false
	progress_label.text = "Amélioration terminée."
	var a: Dictionary = m["analysis"]
	var r: Dictionary = m["improvement"]
	last_improvement = r
	weak_ids = []
	for c in a.get("weakCards", []): weak_ids.append(String(c["id"]))
	var t := "[font_size=22][b]Proposition d'amélioration[/b][/font_size]\n"
	var swaps: Array = r.get("swaps", [])
	if swaps.is_empty():
		t += "%s\n" % r.get("reason", "Aucun échange utile.")
	else:
		for s in swaps:
			t += "↻ [color=#ff9977]%s[/color] → [color=#77ffaa]%s[/color]  (%s)\n" % [s["outName"], s["inName"], s["reason"]]
		var v: Dictionary = r.get("validation", {})
		if not v.is_empty():
			var good := bool(r.get("improved", false))
			t += "\n[b]Contrôle sur des parties jamais vues[/b] : %d %% → [color=%s]%d %%[/color]  (%d parties, z = %s)\n" % [int(round(float(v["before"]) * 100)), "#55ff88" if good else "#ffaa44", int(round(float(v["after"]) * 100)), int(v["n"]), str(v["z"])]
			t += "Verdict : [b]%s[/b]. " % v["verdict"]
			t += ("Les échanges améliorent vraiment le deck." if good else "L'amélioration n'est pas prouvée : gardez votre version, ou testez à la main.") + "\n"
	t += "\n[color=#6688aa]────────────  détail du diagnostic  ────────────[/color]\n\n" + _analysis_bbcode(a)
	report_text.text = ""
	report_text.append_text(t)
	report_text.scroll_to_line(0)
	var acts: Array = []
	if not swaps.is_empty():
		var good2 := bool(r.get("improved", false))
		acts.append(["Appliquer les échanges" if good2 else "Appliquer quand même", func(): _apply_improvement()])
	acts.append(["Fermer", func(): report_panel.visible = false])
	_set_actions(acts)
	report_panel.visible = true
	_refresh_deck()
	_mark_weak()
	report_ready.emit()

func _set_actions(list: Array) -> void:
	for c in report_actions.get_children(): c.queue_free()
	for it in list:
		var b := Button.new()
		b.text = it[0]
		b.pressed.connect(it[1])
		report_actions.add_child(b)

func _apply_improvement() -> void:
	var d: Dictionary = last_improvement.get("deck", {})
	if d.is_empty(): return
	deck = {"legends": d["legends"].duplicate(), "main": d["main"].duplicate()}
	weak_ids = []
	sfx.play("gig")
	report_panel.visible = false
	progress_label.text = "Échanges appliqués : %d. Pensez à enregistrer." % last_improvement.get("swaps", []).size()
	_refresh_deck()

## Weak cards get a red glow on the wall (current page).
func _mark_weak() -> void:
	for c in wall.get_children():
		var cc := c as Card3D
		cc.set_glow(Color(1.0, 0.2, 0.15), weak_ids.has(cc.card_id))
