extends Node3D
## PlayDrop / Stack Worlds. Select a ship, drag to orbit, click an action.
const FLEET = [
    ["Rook’s brig", preload("res://ships/brig.glb"), 1.0],
    ["Needle cutter", preload("res://ships/cutter.glb"), 0.80],
    ["Amber trade barque", preload("res://ships/barque.glb"), 1.1],
    ["Cobalt frigate", preload("res://ships/frigate.glb"), 1.21],
    ["Crownless", preload("res://ships/crownless.glb"), 1.62]
]
const CREAM = Color("#fff9e5")
const INK = Color("#0a2338")
const GOLD = Color("#ffd06a")
var camera := Camera3D.new()
var sea := ShaderMaterial.new()
var ship: Node3D
var motion: AnimationPlayer
var current := 0
var yaw := .98
var pitch := .37
var clock := 0.0
var zoom := 1.0
var label := Label.new()
var counter := Label.new()
var flag_button: Button
var hud := CanvasLayer.new()
var ui := Control.new()
var random := RandomNumberGenerator.new()

func _ready() -> void:
    random.seed = 214
    camera.projection = Camera3D.PROJECTION_ORTHOGONAL
    add_child(camera)
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("#f8fbff")
    env.ambient_light_energy = .71
    camera.environment = env
    var key := DirectionalLight3D.new()
    key.light_color = Color("#fff2d3")
    key.light_energy = .88
    key.rotation_degrees = Vector3(-48, 38, 0)
    key.shadow_enabled = true
    add_child(key)
    var ocean := MeshInstance3D.new()
    var plane := PlaneMesh.new()
    plane.size = Vector2(900,900)
    ocean.mesh = plane
    sea.shader = preload("res://sea.gdshader")
    ocean.material_override = sea
    ocean.position.y = .42
    add_child(ocean)
    _create_controls()
    show_ship(0)

func show_ship(index: int) -> void:
    if is_instance_valid(ship):
        ship.queue_free()
    current = posmod(index,FLEET.size())
    var spec: Array = FLEET[current]
    ship = spec[1].instantiate()
    add_child(ship)
    motion = ship.find_children("*","AnimationPlayer",true,false)[0]
    calm_water(motion)
    motion.get_animation("Under way").loop_mode = Animation.LOOP_LINEAR
    motion.animation_finished.connect(_finished)
    motion.play("Under way")
    sea.set_shader_parameter("length_scale",spec[2])
    label.text = spec[0]
    counter.text = "STACK WORLDS    /    %02d   OF   05" % (current + 1)
    flag_button.visible = motion.has_animation("Signal the fleet")
    _frame()

func _finished(clip: StringName) -> void:
    if clip != &"Under way":
        motion.play("Under way",.28)

func trigger(clip: StringName) -> void:
    if not motion.has_animation(clip):
        return
    motion.play(clip,.11)
    motion.seek(0,true)
    if clip == &"Broadside":
        for side in [-1, 1]:
            var battery := ship.find_child("Port battery" if side < 0 else "Starboard battery",true,false) as MeshInstance3D
            var span := battery.get_aabb().size.z * .36
            for i in range(3):
                var p := battery.to_global(Vector3(side*1.35,-.24,(i-1)*span))
                _volley(p,side,i*.065)

func _volley(p: Vector3, side: int, delay: float) -> void:
    var ball := _cube(p,.46,INK)
    var travel := create_tween()
    travel.tween_interval(delay)
    travel.tween_method(_arc.bind(ball,p,side),0.,1.,1.05)
    travel.tween_callback(ball.queue_free)
    for i in 10:
        var first := i < 3
        var color := GOLD if first else CREAM
        var puff := _cube(p,0.01,color)
        var drift := Vector3(side*random.randf_range(1.,5.),random.randf_range(1.,3.),random.randf_range(-1.25,1.25))
        var life := .18 if first else .7
        var t := create_tween()
        t.tween_interval(delay + i*.007)
        t.tween_property(puff,"position",p+drift,life).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
        t.parallel().tween_property(puff,"scale",Vector3.ONE*random.randf_range(.48,1.5),life*.35)
        t.parallel().tween_property(puff,"scale",Vector3.ZERO,life*.65).set_delay(life*.35)
        t.tween_callback(puff.queue_free)

func _arc(fraction: float, ball: MeshInstance3D, p: Vector3, side: int) -> void:
    ball.position = p + Vector3(side*22.*fraction,2.8*fraction-(p.y+2.3)*fraction*fraction,0.)

func _cube(p: Vector3, size: float, color: Color) -> MeshInstance3D:
    var bit := MeshInstance3D.new()
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    bit.mesh = BoxMesh.new()
    bit.material_override = material
    bit.scale = Vector3.ONE*size
    bit.position = p
    add_child(bit)
    return bit

func _frame() -> void:
    var s: float = FLEET[current][2]
    var target := Vector3(0,10.5*s,0)
    var viewport := get_viewport().get_visible_rect().size
    camera.size = 41.*s*zoom*maxf(1.,1.13*viewport.y/viewport.x)
    camera.position = target + 110.*Vector3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
    camera.look_at(target)

func _process(delta: float) -> void:
    clock += delta
    ship.rotation.z = sin(clock*1.84)*.023
    ship.position.y = sin(clock*1.53)*.075
    _frame()

func _unhandled_input(e: InputEvent) -> void:
    if e is InputEventKey and e.pressed and not e.echo:
        match e.keycode:
            KEY_LEFT: show_ship(current - 1)
            KEY_RIGHT: show_ship(current + 1)
            KEY_SPACE: trigger("Broadside")
            KEY_R: trigger("Reef sails")
            KEY_F: trigger("Foundering")
            KEY_S: trigger("Signal the fleet")
            KEY_H: hud.visible = not hud.visible
            KEY_HOME:
                yaw = .98
                pitch = .37
                zoom = 1.
    if e is InputEventMouseButton and e.pressed:
        if e.button_index == MOUSE_BUTTON_WHEEL_UP: zoom = maxf(.54,zoom-.08)
        if e.button_index == MOUSE_BUTTON_WHEEL_DOWN: zoom = minf(1.45,zoom+.08)
    if e is InputEventScreenDrag or (e is InputEventMouseMotion and e.button_mask & MOUSE_BUTTON_MASK_LEFT):
        yaw -= e.relative.x*.007
        pitch = clampf(pitch+e.relative.y*.004,.18,1.32)

func _button(row: HBoxContainer, caption: String, action: Callable, hot := false) -> Button:
    var b := Button.new()
    b.text = caption
    b.focus_mode = Control.FOCUS_NONE
    b.custom_minimum_size = Vector2(80,65)
    b.add_theme_font_size_override("font_size",24)
    for state in ["normal","hover","pressed"]:
        var style := StyleBoxFlat.new()
        style.bg_color = GOLD if hot else INK
        if state == "hover": style.bg_color = style.bg_color.lightened(.12)
        if state == "pressed": style.bg_color = style.bg_color.darkened(.12)
        style.set_corner_radius_all(8)
        style.content_margin_left = 22
        style.content_margin_right = 22
        b.add_theme_stylebox_override(state,style)
        b.add_theme_color_override("font_color" if state=="normal" else "font_"+state+"_color",INK if hot else CREAM)
    b.pressed.connect(action)
    row.add_child(b)
    return b

func _create_controls() -> void:
    add_child(hud)
    hud.add_child(ui)
    ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
    var title := VBoxContainer.new()
    ui.add_child(title)
    title.position = Vector2(38,32)
    title.mouse_filter = Control.MOUSE_FILTER_IGNORE
    for item: Label in [counter,label]:
        item.add_theme_font_size_override("font_size",18 if item==counter else 40)
        item.add_theme_color_override("font_color",GOLD if item==counter else CREAM)
        item.add_theme_color_override("font_shadow_color",Color(0.,.07,.16,.48))
        item.add_theme_constant_override("shadow_offset_y",2)
        title.add_child(item)
    var row := HBoxContainer.new()
    ui.add_child(row)
    row.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
    row.offset_top = -100
    row.offset_bottom = -35
    row.alignment = BoxContainer.ALIGNMENT_CENTER
    row.mouse_filter = Control.MOUSE_FILTER_IGNORE
    row.add_theme_constant_override("separation",8)
    _button(row,"←",func(): show_ship(current - 1))
    _button(row,"Fire broadside",trigger.bind("Broadside"),true)
    _button(row,"Reef sails",trigger.bind("Reef sails"))
    _button(row,"Sink",trigger.bind("Foundering"))
    flag_button = _button(row,"Signal",trigger.bind("Signal the fleet"))
    _button(row,"→",func(): show_ship(current + 1))


# The originals ride high ocean waves. Keep their timing and pivots, but
# compress the heave to match this calm sea. Leave the GLBs untouched.
func calm_water(player: AnimationPlayer) -> void:
    for animation_name in player.get_animation_list():
        var clip := player.get_animation(animation_name)
        if clip.has_meta("calm"): continue
        clip.set_meta("calm",true)
        for t in clip.get_track_count():
            if not str(clip.track_get_path(t)).ends_with("Hull"): continue
            for k in clip.track_get_key_count(t):
                if clip.track_get_type(t)==Animation.TYPE_POSITION_3D:
                    var p: Vector3 = clip.track_get_key_value(t,k)
                    p.y = .61 + (p.y-1.75) * (.1 if animation_name != &"Foundering" or p.y > 1.75 else 1.)
                    clip.track_set_key_value(t,k,p)
                if clip.track_get_type(t)==Animation.TYPE_ROTATION_3D and animation_name != &"Foundering":
                    var q: Quaternion = clip.track_get_key_value(t,k)
                    clip.track_set_key_value(t,k,Quaternion.IDENTITY.slerp(q,.48))
