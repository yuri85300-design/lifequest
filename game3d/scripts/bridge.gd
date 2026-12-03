extends RefCounted
## Talks to the audited JS rules engine (game3d/bridge/engine_bridge.cjs) over JSON lines.
## The 3D client contains NO rules: it only draws the state and sends back the player's choice.
class_name EngineBridge

signal message(m: Dictionary)

var _stdio: FileAccess
var _pid := -1
var _thread: Thread
var _mutex := Mutex.new()
var _queue: Array = []
var _running := false

func start(bridge_path: String) -> bool:
	var r := OS.execute_with_pipe("node", [bridge_path])
	if r.is_empty():
		return false
	_stdio = r["stdio"]
	_pid = r["pid"]
	_running = true
	_thread = Thread.new()
	_thread.start(_reader)
	return true

func _reader() -> void:
	# get_line() blocks until a full line arrives, so it must not run on the main thread.
	while _running and _stdio.is_open():
		var line := _stdio.get_line()
		if line == "":
			if not _stdio.is_open() or _stdio.get_error() != OK:
				break
			OS.delay_msec(5)
			continue
		var j = JSON.parse_string(line)
		if typeof(j) == TYPE_DICTIONARY:
			_mutex.lock()
			_queue.append(j)
			_mutex.unlock()

func send(o: Dictionary) -> void:
	if _stdio:
		_stdio.store_line(JSON.stringify(o))
		_stdio.flush()

## Call every frame on the main thread: emits every message received since the last call.
func poll() -> void:
	_mutex.lock()
	var batch := _queue
	_queue = []
	_mutex.unlock()
	for m in batch:
		message.emit(m)

func stop() -> void:
	_running = false
	if _pid > 0:
		OS.kill(_pid)
		_pid = -1
	if _thread and _thread.is_started():
		_thread.wait_to_finish()
