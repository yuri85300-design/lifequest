extends Node3D
## A duelist built in Blender (assets/char_<archetype>.glb), animated procedurally: breathing, head tracking, gestures.
class_name Character3D

const ARCH := {
	"rockers": "rocker", "voodoo": "netrunner", "nomades": "nomade", "netrunners": "netrunner", "arasaka": "corpo",
	"embracing-power": "corpo", "the-heist": "solo", "maelstrom": "maelstrom",
	"meta-RYY_River_Royce_Viktor": "solo", "meta-BBG_Alt_Hanako_Jackie": "netrunner",
}

var head: Node3D
var torso: Node3D
var arm_l: Node3D
var arm_r: Node3D
var t := 0.0
var _torso_y := 0.0
var look_target := Vector3.ZERO
var pose := ""
var _gesture := 0.0          # 0..1, decays
var _flinch := 0.0
var _mood := 0              # 1 = victory, -1 = defeat

static func archetype_for(deck_key: String) -> String:
	return ARCH.get(deck_key, "solo")

func setup(archetype: String) -> void:
	var packed: PackedScene = load("res://assets/char_%s.glb" % archetype)
	if packed == null:
		packed = load("res://assets/char_solo.glb")
	var model := packed.instantiate()
	add_child(model)
	head = model.find_child("Head", true, false)
	torso = model.find_child("Torso", true, false)
	arm_l = model.find_child("ArmL", true, false)
	arm_r = model.find_child("ArmR", true, false)
	if torso: _torso_y = torso.position.y   # keep the model's own pivot height

func face(world_point: Vector3) -> void:
	look_at(Vector3(world_point.x, global_position.y, world_point.z), Vector3.UP)
	rotate_y(PI)      # the Blender model's front is +Z

func gesture() -> void:   # raise the right arm (attack / play)
	_gesture = 1.0

func flinch() -> void:
	_flinch = 1.0

func victory() -> void:
	_mood = 1

func defeat() -> void:
	_mood = -1

func _process(d: float) -> void:
	t += d
	_gesture = maxf(0.0, _gesture - d * 1.4)
	_flinch = maxf(0.0, _flinch - d * 2.2)
	if torso:
		torso.position.y = _torso_y + sin(t * 1.6) * 0.012                    # breathing
		torso.rotation.x = _flinch * 0.35 + (0.35 if _mood < 0 else 0.0)
	if head:
		var to := (look_target - global_position)
		var local := global_transform.basis.inverse() * to
		head.rotation.y = clampf(atan2(local.x, -local.z) * 0.5 + PI * 0.0, -0.7, 0.7) * 0.0 + sin(t * 0.7) * 0.15
		head.rotation.x = -_flinch * 0.4 + (0.45 if _mood < 0 else -0.15 if _mood > 0 else 0.0)
	if arm_r:
		var up := _gesture if _gesture > 0.0 else 0.0
		arm_r.rotation.x = -(up * 2.2) - (2.6 if _mood > 0 else 0.0) + sin(t * 1.6 + 1.0) * 0.04
		arm_r.rotation.z = -_flinch * 0.5
	if arm_l:
		arm_l.rotation.x = -(2.6 if _mood > 0 else 0.0) + sin(t * 1.6) * 0.04
		arm_l.rotation.z = _flinch * 0.5 + (0.1 if _mood < 0 else 0.0)
