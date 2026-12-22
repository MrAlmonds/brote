extends Node3D
const Plant=preload("res://planta.gd")
const Street=preload("res://exterior/exterior.gd")
const INK="143443"
const TEAL="087974"
const PAPER="eef3f1"
const DIM="526c75"
const WHITE="ffffff"
const GOLD="ffbd65"
const IDs=["uci-kpc","medicina-sarm","geriatria-cdiff","cirugia-isq"]
const LANG=["es","ca","en"]
var lang="es"
var lex={}
var ward
var cam
var sun
var env
var hud
var clock
var layer
var side
var toast
var toast_time=0.0
var beat=0.0
var tick_time=0.0
var speed=0
var tab="actions"
var selection=""
var data={}
var pid=-1
var busy=false
var timer=0.0
var offline=false
var dir
var prev={}
var reduced=false
var mode=0
var target=Vector3.ZERO
var follow_id=""
var illumination=1.0
var yaw=.095
var pitch=.876
var zoom=30.0
var mouse_down=false
var origin=Vector2.ZERO
var dragged=false
var on_front=false
var stage
var ready_at=0
var auto=false
var phase=0
var progress=0.0
var mission_id=""
var scroll_y=0
var scroll
var wants_focus=false
var web=OS.has_feature("web")
# Dentro de la interfaz web: Godot solo dibuja el hospital; el motor y los paneles son los de la web.
var host=false
# Banco de pruebas (`banco/banco.gd`): se dibuja como dentro de la web, pero sin navegador.
var bench=false
var inset=Vector2.ZERO
var moving=false
# Exterior: cámara en perspectiva propia; `goal` es adonde va y `lens` dónde está.
var street
var street_hour=11.0
const FOV=28.0
# Dentro, un objetivo más largo: casi no deforma la planta, pero la calle se ve más lejos cuanto más arriba se está.
const LONG=17.0
const LEVELS={"lab":-1,"cafe":0,"cirugia-isq":1,"medicina-sarm":2,"uci-kpc":3,"geriatria-cdiff":4}
var words={}
var pixel_ratio=1.0
var lite=false
var settled=false
const FRONT={"target":Vector3(3.6,3.9,5),"yaw":.07,"pitch":.165,"dist":54.0}
const SPOTS={"press":[Vector3(-7.6,1.4,14),24.0],"health":[Vector3(4.6,1.4,10),27.0],"audit":[Vector3(-3.6,1.4,9),26.0],"truck":[Vector3(-11.6,1.4,14.5),24.0],"hygiene":[Vector3(0,3.6,2),29.0],"vaccination":[Vector3(-7.4,1.5,7),22.0],"flu":[Vector3(6.4,1.5,9.5),22.0],"closed":[Vector3(0,1.6,10),21.0],"erQueue":[Vector3(17.5,1.8,6),30.0],"transfer":[Vector3(16.5,1.8,6),28.0],"cleaning":[Vector3(2.4,3.4,2.5),26.0],"family":[Vector3(2.8,1.2,7),19.0],"protest":[Vector3(0,1.6,14.5),24.0],"thanks":[Vector3(0,5.6,2),28.0]}
var goal=FRONT.duplicate()
var lens=FRONT.duplicate()
var touches={}
# Portada: la calle vista desde el menú, sin partida. `shot` es el encuadre y `drift` lo mece despacio.
var cover=false
var shot={}
var drift=0.0
var hole=Vector2.ONE
# Fotogramas que faltan para avisar a la web de que lo pedido ya se ve.
var announce=0
# Recorrido en primera persona: opcional, con la cámara a la altura de los ojos del personal.
var walking=false
var wpos=Vector3.ZERO
var wyaw=0.0
var wpitch=-.06
var wkeys=Vector3.ZERO
var wpath=[]
var wlook=null
var grid
var bed_tiles={}
const EYE=1.85
const WALK_FOV=68.0
const WALK_SPEED=3.4

func t(k):
	return str(lex[lang].get(k,k))

# Llamada al navegador; fuera de la web no hace nada.
func js(code):
	return JavaScriptBridge.eval(code,true) if web else null

func _ready():
	lex=JSON.parse_string(FileAccess.get_file_as_string("res://datos/catalog.json"))
	for line in FileAccess.get_file_as_string("res://textos.txt").split("\n",false):
		var bits=line.strip_edges().split("|")
		for i in 3:lex[LANG[i]][bits[0]]=bits[i+1]
	lang=OS.get_locale_language() if LANG.has(OS.get_locale_language()) else "es"
	if OS.get_cmdline_user_args().has("test"):lang="es";auto=true
	ward=Plant.new()
	add_child(ward)
	env=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("accbd1")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("edf7ff")
	env.ambient_light_energy=0.84
	env.tonemap_mode=Environment.TONE_MAPPER_LINEAR
	env.tonemap_exposure=.92
	env.tonemap_white=4.0
	var world=WorldEnvironment.new()
	world.environment=env
	add_child(world)
	sun=DirectionalLight3D.new()
	add_child(sun)
	sun.rotation_degrees=Vector3(-53,-32,0)
	sun.shadow_enabled=true
	sun.shadow_bias=.046
	sun.shadow_normal_bias=.67
	sun.shadow_blur=1.55
	cam=Camera3D.new()
	add_child(cam)
	cam.projection=Camera3D.PROJECTION_PERSPECTIVE
	cam.fov=LONG
	cam.current=true
	cam.near=.5
	cam.far=700
	layer=CanvasLayer.new()
	add_child(layer)
	get_viewport().size_changed.connect(resized)
	host=bench or str(js("window.higieaHost?1:0")).begins_with("1")
	if host:
		js("higieaHost.ready=true")
		return
	var folder="user://sesion_"+str(OS.get_process_id())+"_"+str(Time.get_ticks_usec())
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder))
	dir=ProjectSettings.globalize_path(folder)+"/"
	var node="node.exe" if OS.get_name()=="Windows" else "node"
	var local=ProjectSettings.globalize_path("res://sim/"+node)
	if FileAccess.file_exists(local):node=local
	elif OS.get_name()=="Windows":
		var path=OS.get_environment("ProgramFiles").path_join("nodejs/node.exe")
		if FileAccess.file_exists(path):node=path
	elif FileAccess.file_exists("/opt/homebrew/bin/node"):node="/opt/homebrew/bin/node"
	elif FileAccess.file_exists("/usr/local/bin/node"):node="/usr/local/bin/node"
	if web:pid=1
	else:pid=OS.create_process(node,[ProjectSettings.globalize_path("res://sim/motor.cjs"),dir])
	ui()
	if pid<=0:preview()
	else:send({"op":"new","id":IDs[0],"seed":20261218})

func preview():
	offline=true
	busy=false
	receive(JSON.parse_string(FileAccess.get_file_as_string("res://datos/demo.json")))

func send(msg):
	if busy or offline:return
	msg.lang=lang
	if not msg.op in ["new","load"]:msg.unit=msg.get("unit",data.get("unit",""))
	prev=msg
	busy=msg.op!="ping"
	timer=0.0
	beat=0
	if web:
		JavaScriptBridge.eval("broteSend("+JSON.stringify(JSON.stringify(msg))+")",true)
		return
	var file=FileAccess.open(dir+"tmp",FileAccess.WRITE)
	file.store_string(JSON.stringify(msg))
	file.close()
	DirAccess.rename_absolute(dir+"tmp",dir+"in")

func _exit_tree():
	if web:return
	if pid>0 and OS.is_process_running(pid):OS.kill(pid)
	if dir:
		for n in ["in","out","tmp","out.tmp"]: 
			if FileAccess.file_exists(dir+n):DirAccess.remove_absolute(dir+n)
		DirAccess.remove_absolute(dir)

func receive(s):
	busy=false
	if s.has("error"):
		speed=0
		notify(t("error"))
		if data.is_empty():preview()
		return
	var changed=s.unit!=data.get("unit","") or prev.get("op") in ["new","load","view"]
	if changed:
		selection=""
		tab="actions" if s.focus==s.unit else "view"
		scroll_y=0
		speed=0
	if s.dialog!=null or s.ending!=null:speed=0
	data=s
	ward.sync(data)
	if changed:
		center()
		if is_instance_valid(toast):toast.visible=false
	light_scene()
	if s.transfer!=null:center()
	if s.notice:notify(s.notice)
	elif prev.get("op")=="save":notify(t("saved"))
	elif prev.has("action"):notify(t("applied"))
	ui()

func light_scene():
	if on_front:return
	var daylight=1.0 if mode==0 else (0.0 if mode==1 else smoothstep(5,9,data.hour)*(1.0-smoothstep(17,21,data.hour)))
	# Con la interfaz web la noche se queda a media luz: las camas tienen que leerse.
	if host:daylight=lerpf(.55,1.0,daylight)
	illumination=daylight
	ward.local_lighting(target,illumination)
	sun.light_energy=lerpf(.205,.385,daylight)
	sun.light_color=Color("9fbfff").lerp(Color("fff1d2"),daylight)
	env.ambient_light_color=Color("a7c7ed").lerp(Color("edf7ff"),daylight)
	env.ambient_light_energy=lerpf(.245,.335,daylight)
	# Investigando, la planta queda a oscuras y solo destacan las pistas.
	if ward.clues!=null:
		sun.light_energy=.09
		env.ambient_light_color=Color("7486c4")
		env.ambient_light_energy=.17
	surround()

func resized():
	if not data.is_empty():update_camera();ui()
func center():
	follow_id=""
	ward.crew_view(false)
	leave_street()
	var size=ward.map_size
	target=Vector3(minf(size.x*.5,19.5),0.55,size.y*.5)
	yaw=.096
	pitch=.79
	zoom=31.0
	update_camera()
func update_camera():
	if walking:
		walk_cam()
		return
	var view=get_viewport().get_visible_rect().size
	ward.local_lighting(target,illumination)
	if on_front:
		aim()
		return
	var dist=zoom/(2.0*tan(deg_to_rad(LONG/2)))
	var dir3=Vector3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
	var right=Vector3(cos(yaw),0,-sin(yaw))
	var point=target+right*(190.0*zoom/view.y)
	if host:point=target-right*(inset.x*view.x*zoom/view.y)+Vector3.UP.slide(dir3).normalized()*(inset.y*zoom)
	cam.position=point+dir3*dist
	cam.look_at(point)
	if web:pixel_ratio=view.y/maxf(1.0,float(js("window.innerHeight")))
	# El plano cercano se adelanta con la cámara: así las sombras gastan su resolución en la planta.
	cam.near=maxf(.5,dist-70)
	sun.directional_shadow_max_distance=dist+46
	place_sky()
func outside():
	follow_id=""
	ward.crew_view(false)
	enter_street({})
# ── Exterior ─────────────────────────────────────────────────────────────────
# El edificio existe siempre: dentro rodea a la planta que se visita y fuera se ve entero.
func need_street():
	if street:return
	street=Street.new()
	add_child(street)
	street.words=words
	street.build(ward.parts,lite)
	street.set_words(words)
func surround():
	need_street()
	street.cut(int(data.get("level",LEVELS.get(data.unit,0))),Vector3(1.03,0,1.03))
	street.daylight(street_hour,sun,env)
	place_sky()
# Lo que se mueve alrededor mientras se está en una planta.
func around(dt):
	street.daylight(street_hour,sun,env)
	street.animate(dt,reduced)
func place_sky():
	if street:street.sky.global_position=Vector3(cam.position.x,street.position.y,cam.position.z)
func enter_street(new_words,small=false):
	if not new_words.is_empty():words=new_words
	lite=small
	need_street()
	if street.words!=words:street.set_words(words)
	street.cut(null)
	on_front=true
	ward.visible=false
	cam.fov=FOV
	cam.near=.5
	sun.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL if lite else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance=105
	sun.shadow_bias=.09
	sun.shadow_normal_bias=2.2
	goal=home()
	lens=goal.duplicate()
	# Llegada: la cámara baja desde lo alto y se asienta.
	if not reduced:
		lens.dist*=1.22
		lens.pitch+=.16
	street.daylight(street_hour,sun,env)
	aim()
func leave_street():
	if not on_front:return
	on_front=false
	street.mark(null)
	ward.visible=true
	cam.fov=LONG
	cam.h_offset=0
	cam.v_offset=0
	env.fog_enabled=false
	sun.rotation_degrees=Vector3(-53,-32,0)
	sun.directional_shadow_mode=DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.shadow_bias=.046
	sun.shadow_normal_bias=.67
	light_scene()
	update_camera()
# Encuadre para que quepan la entrada y Urgencias en el hueco que dejan los paneles.
# En el móvil vertical no caben las dos: la cámara se aleja lo justo y mira más desde arriba.
func home():
	var g=FRONT.duplicate()
	var view=get_viewport().get_visible_rect().size
	var ratio=view.x*(1.0-2.0*absf(inset.x))/(view.y*(1.0-2.0*absf(inset.y)))
	var tall=clampf((1.0-ratio)/.5,0,1)
	g.dist=clampf(76.0/ratio,FRONT.dist,84.0)
	g.pitch=lerpf(FRONT.pitch,.36,tall)
	g.target=FRONT.target+Vector3(1.4+.6*tall,1.0+1.6*tall,0)
	return g
func look(id):
	if not SPOTS.has(id):return
	goal={"target":SPOTS[id][0],"yaw":.12,"pitch":.2,"dist":SPOTS[id][1]}
	var view=get_viewport().get_visible_rect().size
	if view.x<view.y:goal.dist*=1.25
	if reduced:lens=goal.duplicate()
	aim()
func aim():
	var view=get_viewport().get_visible_rect().size
	var high=2.0*lens.dist*tan(deg_to_rad(FOV/2))
	cam.h_offset=-inset.x*high*view.x/view.y
	cam.v_offset=inset.y*high
	var dir3=Vector3(sin(lens.yaw)*cos(lens.pitch),sin(lens.pitch),cos(lens.yaw)*cos(lens.pitch))
	cam.position=lens.target+dir3*lens.dist
	cam.look_at(lens.target)
	# La bruma es la misma sobre lo que se mira desde cerca o desde lejos, y crece por detrás.
	env.fog_mode=Environment.FOG_MODE_DEPTH
	env.fog_density=.55
	env.fog_depth_begin=lens.dist-80.0
	env.fog_depth_end=lens.dist+260.0
	env.fog_depth_curve=.8
	place_sky()
func street_process(dt):
	var k=1.0 if reduced else 1-exp(-dt*(5.5 if mouse_down else 3.4))
	for key in goal:lens[key]=lerp(lens[key],goal[key],k)
	aim()
	street.daylight(street_hour,sun,env)
	street.animate(dt,reduced)
func street_limits():
	goal.yaw=clampf(goal.yaw,-.95,.95)
	goal.pitch=clampf(goal.pitch,.07,1.15)
	goal.dist=clampf(goal.dist,13,96)
	goal.target=Vector3(clampf(goal.target.x,-24,26),clampf(goal.target.y,1,8),clampf(goal.target.z,0,18))
func amenities_detail():
	leave_street()
	follow_id=""
	zoom=8.69
	yaw=-.228
	pitch=.53
	target=Vector3(8.33,1.14,21.28) if data.unit=="cafe" else Vector3(10.49,1.18,5.975)
	update_camera()
func team():
	follow_id=""
	ward.crew_view(true)
	if not data.staff.size():return
	leave_street()
	var a=ward.actors[data.staff[1 if data.staff.size()>1 else 0].id].root
	target=a.position+Vector3(1.03,1.29,-.83)
	pitch=.431
	yaw=-.293
	zoom=7.39
	update_camera()
func follow():
	if not data.staff.size() or reduced:return
	ward.crew_view(false)
	leave_street()
	var ids=[]
	for nurse in data.staff:ids.append(nurse.id)
	follow_id=ids[(ids.find(follow_id)+1)%ids.size()]
	target=ward.actors[follow_id].root.position+Vector3.UP
	pitch=.776
	yaw=-.237
	zoom=7.43
	update_camera()
func focus(id):
	follow_id=""
	ward.crew_view(false)
	selection=id
	tab="care"
	scroll_y=0
	leave_street()
	var dir=ward.beds[id].sign_dir
	target=ward.beds[id].pos+Vector3(.68,1.08,.29*dir)
	pitch=.636
	yaw=-.316 if dir==1 else PI+.316
	zoom=6.75
	update_camera()
	ui()

func hosted(msg):
	match msg.type:
		"sleep":
			# Con el lienzo fuera de la página no se dibuja nada.
			RenderingServer.render_loop_enabled=not msg.on
			Engine.max_fps=6 if msg.on else 0
		"cover":
			set_cover(msg)
		"scene":
			var first=cover or data.is_empty() or data.unit!=msg.unit
			cover=false
			if first:announce=2
			data=msg
			if msg.get("fresh",false):settled=false
			if msg.has("words"):words=msg.words
			if msg.has("lite"):lite=msg.lite
			ward.sync(data)
			if first:
				selection=""
				if walking:walk_off()
				center()
			elif walking:build_grid()
			light_scene()
		"icons":
			ward.set_icons(msg.images)
		"heat":
			ward.set_heat(msg.on)
		"clues":
			var was=ward.clues!=null
			ward.set_clues(msg)
			if was!=msg.on and not data.is_empty() and not on_front:
				center()
				if msg.on:
					pitch=1.08
					zoom=38.0
					update_camera()
				light_scene()
		"frame":
			if data.is_empty():return
			data.staff=msg.staff
			moving=msg.moving
			if reduced!=msg.still:ward.monitors_still(msg.still)
			reduced=msg.still
			var wanted=2 if msg.night else 0
			if mode!=wanted or int(msg.hour)!=int(data.hour):
				mode=wanted
				data.hour=msg.hour
				light_scene()
			# Sin ciclo de día y noche, fuera siempre es media mañana.
			street_hour=msg.hour if msg.night else 11.0
			if not on_front:ward.follow_staff(data.staff)
		"street":
			reduced=msg.still
			if msg.has("hour"):street_hour=msg.hour
			if msg.on!=on_front:announce=2
			if msg.on and not on_front:
				ward.crew_view(false)
				enter_street(msg.words,msg.lite)
			elif not msg.on and on_front:center()
			if street==null:return
			if street.words!=msg.words:
				words=msg.words
				street.set_words(words)
			# Lo que ya estaba al empezar aparece en su sitio; lo que pasa después se ve llegar.
			street.set_state(msg.state,not settled)
			settled=true
		"look":
			if on_front:look(msg.id)
		"inset":
			var same=inset==Vector2.ZERO
			inset=Vector2(msg.x,msg.y)
			if on_front and same and not cover:goal=home()
			if not data.is_empty():update_camera()
		"camera":
			if data.is_empty():return
			match msg.cmd:
				"in":zoom_by(.833)
				"out":zoom_by(1.2)
				"left":rotate_view(-1)
				"right":rotate_view(1)
				"center":
					if on_front:goal=home()
					else:center()
				"staff":
					if not on_front:team()
				"higher":tilt(.12)
				"lower":tilt(-.12)
		"walk":
			if msg.on:walk_on()
			elif walking:walk_off()
		"walkkeys":
			wkeys=Vector3(msg.turn,msg.fwd,msg.strafe)
		"select":
			selection=msg.bed
			if walking:
				if ward.beds.has(selection):walk_to_bed(selection)
				return
			ward.focus_mark.visible=ward.beds.has(selection)
			if ward.focus_mark.visible:ward.focus_mark.position=ward.beds[selection].pos+Vector3.UP*.046
			if ward.beds.has(selection):
				target=ward.beds[selection].pos+Vector3(0,1.0,0)
				zoom=minf(zoom,17.0)
				update_camera()

func tilt(k):
	if on_front:
		goal.pitch+=k
		street_limits()
		return
	pitch=clampf(pitch+k,.133,1.54)
	update_camera()

# ── Portada ──────────────────────────────────────────────────────────────────
# El menú enseña la calle con el edificio en el hueco que dejan el título y la tarjeta, a la hora real de quien juega.
func set_cover(msg):
	reduced=msg.still
	street_hour=msg.hour
	hole=Vector2(msg.box[2],msg.box[3])
	inset=Vector2(msg.box[0],msg.box[1])
	if walking:walk_off()
	if not cover or not on_front:
		cover=true
		ward.crew_view(false)
		enter_street(msg.words,msg.lite)
		street.set_state({},true)
		announce=2
	elif street.words!=msg.words:
		words=msg.words
		street.set_words(words)
	shot=cover_shot()
	goal=shot.duplicate()
	if announce:lens=shot.duplicate()
	street.mark(LEVELS.get(msg.floor))
	aim()
func cover_shot():
	var view=get_viewport().get_visible_rect().size
	var tall=clampf((1.15-view.x/view.y)/.5,0,1)
	var wide=lerpf(33.0,27.0,tall)
	# En vertical el hueco es apaisado: manda lo que cabe a lo ancho, pero sin dejar el tejado fuera.
	var high=clampf(wide/(hole.x*view.x/view.y),lerpf(13.0,14.5,tall)/hole.y,64.0)
	return {"target":Vector3(lerpf(2.6,1.6,tall),lerpf(5.7,4.6,tall),3),"yaw":lerpf(.2,.14,tall),"pitch":lerpf(.13,.16,tall),"dist":high/(2.0*tan(deg_to_rad(FOV/2)))}
func cover_process(dt):
	if not reduced:
		drift+=dt
		goal.yaw=shot.yaw+.1*sin(drift*.13)
		goal.pitch=shot.pitch+.014*sin(drift*.19)
	street_process(dt)
	# La luna, entera y junto al título.
	if street.night>.7:street.sky_mat.set_shader_parameter("hacia",Vector3(-.4,.19,-1))

func _process(dt):
	if host:
		var queued=str(js("higieaHost.queue.length?JSON.stringify(higieaHost.queue.splice(0)):''"))
		if queued.begins_with("["):
			for msg in JSON.parse_string(queued):hosted(msg)
		if announce:
			announce-=1
			if not announce:js("higieaHost.shown()")
		if cover:
			cover_process(dt)
			return
		if data.is_empty():return
		if on_front:
			street_process(dt)
			return
		if walking:walk_process(dt)
		ward.animate_hosted(dt if moving else 0.0,dt,reduced)
		ward.transport(dt,reduced)
		var unit=2.0*tan(deg_to_rad(cam.fov/2))*pixel_ratio/get_viewport().get_visible_rect().size.y
		ward.place_chips(cam,unit,reduced)
		ward.flow_clues(dt,reduced)
		around(dt)
		return
	if pid>0 and not offline:
		beat+=dt
		timer+=dt
		var raw=""
		if busy and web:raw=str(JavaScriptBridge.eval("broteTake()",true))
		elif busy and FileAccess.file_exists(dir+"out"):
			raw=FileAccess.get_file_as_string(dir+"out")
			DirAccess.remove_absolute(dir+"out")
		if raw!="":
			var reply=JSON.parse_string(raw)
			if reply is Dictionary:receive(reply)
			else:preview()
		elif busy and (timer>25 or (not web and not OS.is_process_running(pid))):preview()
		elif not busy and beat>26:send({"op":"ping"})
	if data.is_empty():return
	if toast_time>0:
		toast_time-=dt
		if toast_time<=0 and is_instance_valid(toast):toast.visible=false
	if speed>0 and not offline and not busy:
		tick_time+=dt*speed
		ward.animate(dt*speed,reduced)
		if tick_time>=8:
			tick_time=0
			send({"op":"step"})
	if follow_id!="" and ward.actors.has(follow_id) and not reduced:
		target=target.lerp(ward.actors[follow_id].root.position+Vector3.UP,1-exp(-dt*12.0))
		update_camera()
	ward.transport(dt,reduced)
	if street and not on_front:around(dt)
	if auto and not busy:test_sequence(dt)

func _unhandled_input(e):
	if data.is_empty() or cover:return
	if host and e is InputEventKey:return
	if pinch(e):return
	if e is InputEventKey and e.pressed and not e.echo:
		match e.keycode:
			KEY_SPACE:play(1 if speed==0 else 0)
			KEY_ESCAPE:selection="";center();show_tab("actions")
			KEY_Q:rotate_view(-1)
			KEY_E:rotate_view(1)
			KEY_F:center()
			KEY_T:team()
			KEY_G:follow()
			KEY_N:lights()
	if e is InputEventMouseButton:
		if e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN] and e.pressed:
			zoom_by(.833 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.2)
		elif e.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]:
			if e.pressed:
				mouse_down=true
				origin=e.position
				dragged=false
			elif mouse_down:
				mouse_down=false
				if not dragged and walking and e.button_index==MOUSE_BUTTON_LEFT:
					walk_click(e.position)
				elif not dragged and not on_front and e.button_index==MOUSE_BUTTON_LEFT:
					var v=cam.project_ray_normal(e.position)
					var q=cam.project_ray_origin(e.position)
					var p=q+v*((.91-q.y)/v.y)
					var best=1.0
					var chosen=""
					for pair in ward.pickables:
						var r=p-pair[0]
						var dist=Vector2(r.x/1.26,r.z/1.94).length()
						if dist<best:best=dist;chosen=pair[1]
					if host:js("higieaHost.pick("+JSON.stringify(chosen)+")")
					elif chosen:focus(chosen)
	if e is InputEventMouseMotion and mouse_down:
		if not e.button_mask:mouse_down=false;return
		if e.position.distance_to(origin)>5:dragged=true
		if not dragged:return
		if walking:
			wyaw-=e.relative.x*.004
			wpitch=clampf(wpitch-e.relative.y*.003,-.85,.85)
			walk_cam()
			return
		follow_id=""
		ward.crew_view(false)
		if on_front:
			if e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
				goal.yaw-=e.relative.x*.005
				goal.pitch+=e.relative.y*.004
			else:
				var unit=2.0*lens.dist*tan(deg_to_rad(FOV/2))/get_viewport().get_visible_rect().size.y
				goal.target-=Vector3(e.relative.x*unit,0,e.relative.y*unit*1.6).rotated(Vector3.UP,lens.yaw)
			street_limits()
			return
		if e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
			yaw-=e.relative.x*.006
			pitch=clampf(pitch+e.relative.y*.005,.133,1.54)
		else:
			var offset=Vector3(e.relative.x,0,e.relative.y/maxf(sin(pitch),.36))
			target-=offset.rotated(Vector3.UP,yaw)*zoom/get_viewport().get_visible_rect().size.y
			target.x=clampf(target.x,0,ward.map_size.x)
			target.z=clampf(target.z,0,ward.map_size.y+4)
		update_camera()
# Dos dedos: pellizcar acerca, girar los dedos gira y arrastrar en vertical inclina.
func pinch(e):
	if e is InputEventScreenTouch:
		if e.pressed:touches[e.index]=e.position
		else:touches.erase(e.index)
		if touches.size()>1:mouse_down=false
		return false
	if not e is InputEventScreenDrag or touches.size()<2:return touches.size()>1
	if walking:return true
	if not touches.has(e.index):return true
	var other=Vector2.ZERO
	for k in touches:
		if k!=e.index:other=touches[k]
	var was=touches[e.index]-other
	var now=e.position-other
	var tilt_by=(e.position.y-touches[e.index].y)*.0025
	touches[e.index]=e.position
	if was.length()<8 or now.length()<8:return true
	var turn=was.angle_to(now)
	if on_front:
		goal.dist*=was.length()/now.length()
		goal.yaw+=turn
		goal.pitch+=tilt_by
		street_limits()
	else:
		zoom=clampf(zoom*was.length()/now.length(),4,64)
		yaw+=turn
		pitch=clampf(pitch+tilt_by,.133,1.54)
		follow_id=""
		update_camera()
	return true
func rotate_view(k):
	if on_front:
		goal.yaw+=k*.32
		street_limits()
		return
	yaw+=k*PI/4
	update_camera()
func zoom_by(factor):
	if on_front:
		goal.dist*=factor
		street_limits()
		return
	zoom=clampf(zoom*factor,4,64)
	update_camera()
func play(k):
	if not offline and data.dialog==null and data.ending==null:
		speed=k
		ui()
func lights():
	mode=(mode+1)%3
	light_scene()
	ui()
func show_tab(key):
	tab=key
	scroll_y=0
	ui()
func act(a):
	if busy or offline or data.ending!=null:return
	speed=0
	tick_time=0
	var msg={"op":"step","unit":data.unit}
	if a.size():
		msg.action=a
		if a.type=="resolveEvent":msg.unit=data.focus
	send(msg)
func view(id):
	if not busy:
		speed=0
		send({"op":"view","unit":id})
func new_mission(id):
	mission_id=id
	speed=0
	show_tab("confirm")
func begin():
	send({"op":"new","id":mission_id,"seed":randi_range(1,999999999)})
func switch_language():
	lang=LANG[(LANG.find(lang)+1)%3]
	if not offline:send({"op":"refresh"})
	ui()
func motion():
	reduced=not reduced
	follow_id=""
	ward.animate(0,reduced)
	ui()

func skin(color,r=14,edge="",pad=10):
	var st=StyleBoxFlat.new()
	st.bg_color=Color(color)
	st.set_corner_radius_all(r)
	st.content_margin_left=pad
	st.content_margin_right=pad
	st.content_margin_top=pad*.72
	st.content_margin_bottom=pad*.72
	if edge!="":
		st.border_color=Color(edge)
		st.border_width_bottom=3
		st.shadow_color=Color(0,0.06,0.105,.18)
		st.shadow_size=5
		st.shadow_offset=Vector2(0,3)
	return st

func label(parent,text,size=16,c=INK,bold=false):
	var l=Label.new()
	l.text=str(text)
	l.add_theme_font_size_override("font_size",size)
	l.add_theme_color_override("font_color",Color(c))
	if bold:
		l.add_theme_constant_override("outline_size",1)
		l.add_theme_color_override("font_outline_color",Color(c))
	parent.add_child(l)
	return l
func paragraph(parent,text,sz=15,color=DIM):
	var l=label(parent,text,sz,color)
	l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	return l
func row(parent,gap=8):
	var n=HBoxContainer.new()
	parent.add_child(n)
	n.add_theme_constant_override("separation",gap)
	return n
func col(parent,gap=8):
	var n=VBoxContainer.new()
	parent.add_child(n)
	n.add_theme_constant_override("separation",gap)
	return n
func card(parent,color=PAPER,pad=12):
	var p=PanelContainer.new()
	p.add_theme_stylebox_override("panel",skin(color,17,"102939" if color==INK else "90a9ac",pad))
	parent.add_child(p)
	p.mouse_filter=Control.MOUSE_FILTER_STOP
	return p
func flex(n):
	n.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	return n
func btn(p,txt,fn,style=0,sz=15,w=0):
	var b=Button.new()
	if p==side:b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	p.add_child(b)
	b.text=txt
	b.custom_minimum_size=Vector2(w,42)
	b.add_theme_font_size_override("font_size",sz)
	var bg=[WHITE,TEAL,GOLD,"294b5b","deeceb","aa433b"][style]
	var edge=["bbcacc","054d50","ce8547","102c3b","a6c4c4","702821"][style]
	var fg=WHITE if style in [1,3,5] else INK
	b.add_theme_stylebox_override("normal",skin(bg,10,edge,9))
	b.add_theme_stylebox_override("hover",skin(Color(bg).lightened(.1),10,edge,9))
	b.add_theme_stylebox_override("pressed",skin(Color(bg).darkened(.09),10,"",9))
	for k in ["font_color","font_hover_color","font_pressed_color","font_focus_color"]:b.add_theme_color_override(k,Color(fg))
	b.focus_mode=Control.FOCUS_NONE
	if fn.is_valid():b.pressed.connect(fn)
	return b
func metric(p,key,val):
	var v=col(p,1)
	flex(v)
	label(v,t(key),13,"aed0d3")
	label(v,val,19,WHITE,true)
func place(c,x,y,width,height=0):
	c.position=Vector2(x,y)
	c.size=Vector2(width,height)
func notify(text):
	if is_instance_valid(toast):toast.queue_free()
	toast=card(layer,INK)
	toast.z_index=5
	label(toast,text,16,WHITE)
	toast.position=Vector2(23,105)
	toast_time=4
func section(title):
	var l=label(side,t(title).to_upper(),13,TEAL,true)
	l.custom_minimum_size.y=26
	l.vertical_alignment=VERTICAL_ALIGNMENT_BOTTOM
func line(k,value):
	var r=row(side)
	flex(label(r,t(k),15,DIM))
	label(r,value,15,INK,true)
func toggle(k):
	var flag=data.switches[k]
	var actn={"type":k}
	if k=="setAdmissionsOpen":actn.open=not flag
	elif k=="setScreeningMethod":actn.method="culture" if flag else "pcr"
	else:actn.enabled=not flag
	var value=t("on" if flag else "off")
	if k=="setScreeningMethod":value=t("pcr") if flag else t("culture")
	var b=btn(side,"  "+initial(t(k))+"    "+value,act.bind(actn),1 if flag else 0,14)
	b.alignment=HORIZONTAL_ALIGNMENT_LEFT
func single(k,args={}):
	var a=args.duplicate()
	a.type=k
	var b=btn(side,initial(t(k)),act.bind(a),4,14)
	b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	return b
func ui():
	if host:return
	if is_instance_valid(scroll) and tab!="confirm":scroll_y=scroll.scroll_vertical
	if is_instance_valid(hud):
		layer.remove_child(hud)
		hud.queue_free()
	hud=Control.new()
	layer.add_child(hud)
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var size=get_viewport().get_visible_rect().size
	if data.is_empty():
		var loading=card(hud,INK)
		label(loading,t("loading"),22,WHITE)
		place(loading,32,32,336)
		return
	var top=card(hud,INK,16)
	place(top,20,17,size.x-40,74)
	var bar=row(top,18)
	var logo=col(bar,0)
	var mark=TextureRect.new()
	mark.texture=load("res://assets/logo.svg")
	mark.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	mark.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	mark.custom_minimum_size=Vector2(112,30)
	mark.tooltip_text=t("logo")
	logo.add_child(mark)
	label(logo,t(data.unit).to_upper(),12,"8ae0ce")
	var divider=VSeparator.new()
	bar.add_child(divider)
	metric(bar,t_key_day(),"%02d:00"%int(data.hour))
	if not offline:
		var timing=row(bar,5)
		btn(timing,"II" if speed else ">",play.bind(0 if speed else 1),2,18,46).tooltip_text=t("pause" if speed else "play")
		for k in [1,2,4]:btn(timing,"×"+str(k),play.bind(k),1 if speed==k else 3,14,39)
		btn(timing,t("oneHour"),act.bind({}),3,14).tooltip_text=t("step")
	metric(bar,"budget",str(int(data.meters.budget))+" €")
	metric(bar,"hours","%.1f"%data.meters.pciHours)
	metric(bar,"beds","%d / %d"%[data.occupied,data.meters.operativeBeds])
	metric(bar,"trust",str(roundi(data.meters.trust)))
	metric(bar,"morale",str(roundi(data.meters.morale)))
	btn(bar,lang.to_upper(),switch_language,3,14,48)
	var panel=card(hud,PAPER,15)
	place(panel,size.x-373,108,353,size.y-128)
	var stack=col(panel,11)
	var tabs=row(stack,5)
	for k in ["actions","care","view","settings"]:
		flex(btn(tabs,t(k),show_tab.bind(k),1 if tab==k else 0,13))
	scroll=ScrollContainer.new()
	stack.add_child(scroll)
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical=Control.SIZE_EXPAND_FILL
	var margin=MarginContainer.new()
	scroll.add_child(margin)
	flex(margin)
	margin.add_theme_constant_override("margin_right",10)
	side=col(margin,9)
	flex(side)
	if offline:paragraph(side,t("offline"),15,"aa433b")
	if data.ending!=null:
		section("done")
		label(side,t(data.ending.reason),21,INK,true)
		for k in [["admit","admitted"],["deaths","died"],["discharge","discharged"]]:line(k[0],str(int(data.stats[k[1]])))
		if tab!="confirm":btn(side,t("new"),new_mission.bind(data.focus),2)
	if data.dialog!=null and data.ending==null:
		section("notice")
		paragraph(side,data.dialog.title,20,INK)
		paragraph(side,data.dialog.body,15,DIM)
		for opt in data.dialog.options:
			var b=btn(side,opt[1],act.bind({"type":"resolveEvent","dialogId":data.dialog.id,"option":opt[0]}),2,15)
			b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	if data.unit!=data.focus and not offline:btn(side,t("back"),view.bind(data.focus),2)
	if tab=="confirm":
		paragraph(side,t(mission_id),24,INK)
		paragraph(side,t("warning"))
		btn(side,t("confirm"),begin,2)
		btn(side,t("cancel"),show_tab.bind("settings"))
	elif tab=="settings":
		section("settings")
		btn(side,t("motion")+"    "+t("on" if reduced else "off"),motion,4)
		btn(side,t(["light","night","cycle"][mode]),lights,4)
		if not offline:
			btn(side,t("save"),send.bind({"op":"save"}),1)
			if FileAccess.file_exists("user://turno.json"):btn(side,t("load"),send.bind({"op":"load"}))
			section("new")
			for k in IDs:btn(side,t(k),new_mission.bind(k))
	elif tab=="view" or data.unit in ["cafe","lab"]:
		if data.unit in ["lab","cafe"]:btn(side,t("details"),amenities_detail,1)
		section("unit")
		for k in IDs+["cafe","lab"]:
			var b=btn(side,t(k),view.bind(k),1 if data.unit==k else 0)
			b.disabled=offline
		btn(side,t("exterior"),outside,3)
		paragraph(side,t("move"))
	elif tab=="surv":
		btn(side,t("actions"),show_tab.bind("actions"),4)
		label(side,t("surv"),23,INK,true)
		line("alarm",str(int(data.alerts)))
		for k in ["acquisition","infection"]:
			section(k)
			var r=data.sir[k]
			line("obs","%d / %.2f"%[r.observed,r.expected])
			line("ratio","%.2f [%.2f, %.2f]"%[r.ratio,r.ci.lower,r.ci.upper] if r.ratio!=null else "—")
			for w in data.weeks:
				var rate=w[k].rate
				var row_item=row(side,9)
				flex(label(row_item,t("week")+" "+str(int(w.week)+1),14,DIM))
				label(row_item,"%.2f"%rate if rate!=null else "—",15,INK)
		paragraph(side,t("rates"))
	elif tab=="care":
		if ward.beds.has(selection):
			var b=data.beds.filter(func(v):return v.id==selection)[0]
			label(side,t("room")+"  "+selection,23,INK,true)
			line("status",t(b.state))
			if b.patient:
				var p=b.patient
				line("stay",str(int(p.daysInUnit)))
				line("pending",str(int(p.pendingSamples)))
				if not offline:
					var args={"patientId":p.id}
					single("screenPatient",args)
					for a in ["contact","isolation"]:
						var k="setContactPrecautions" if a=="contact" else "setIsolation"
						btn(side,initial(t(k))+"    "+t("on" if p.precautions[a] else "off"),act.bind({"type":k,"patientId":p.id,"enabled":not p.precautions[a]}),1 if p.precautions[a] else 0,14)
					if p.deteriorating and not p.escalated:single("escalateCare",args)
					if b.state=="colonized":single("decolonize",args)
					for dest in data.beds:
						if dest.state=="empty":
							btn(side,initial(t("movePatient"))+"   »   "+dest.id,act.bind({"type":"movePatient","patientId":p.id,"bedId":dest.id}),4,14)
				for k in ["mv","urinary","cvc"]:
					if p.devices[k]:line(k,t("on"))
			elif not offline:single("terminalClean",{"bedId":b.id})
			if not offline:
				single("uvDisinfection",{"roomId":b.roomId})
				single("drainDisinfection",{"roomId":b.roomId})
				paragraph(side,t("timecost"),13)
		else:paragraph(side,t("tap"))
		section("beds")
		var grid=GridContainer.new()
		grid.columns=4
		side.add_child(grid)
		for b in data.beds:flex(btn(grid,b.id,focus.bind(b.id),1 if b.id==selection else (5 if b.state=="infected" else 0),14,65))
	elif not offline and data.ending==null:
		btn(side,t("surv")+"    ·    "+str(int(data.alerts)),show_tab.bind("surv"),3)
		label(side,t("prevention"),23,INK,true)
		paragraph(side,t("timecost"),14)
		section("screen")
		for k in ["setAdmissionScreening","setWeeklyScreening","setScreeningMethod"]:toggle(k)
		single("pointPrevalenceScreening")
		section("actions")
		single("hygieneCampaign")
		for k in ["setAudit","setReinforcedCleaning","setSoapWater","setCohort","setStewardship","setFollowUp"]:toggle(k)
		section("setBundle")
		for k in ["mv","urinary","cvc","ssi"]:
			if k=="ssi" and data.unit!="cirugia-isq":continue
			var active=data.bundles[k].active
			btn(side,t(k)+"    "+t("on" if active else "off"),act.bind({"type":"setBundle","bundle":k,"enabled":not active}),1 if active else 0,14)
		if data.unit=="cirugia-isq":
			btn(side,t("thorough")+"    "+t("on" if data.thorough else "off"),act.bind({"type":"setOrTurnover","mode":"standard" if data.thorough else "thorough"}),1 if data.thorough else 0,14)
			for room in data.rooms:
				if room.kind=="operating":btn(side,initial(t("deepCleanOr"))+"  "+room.id,act.bind({"type":"deepCleanOr","roomId":room.id}),4,14)
		section("management")
		btn(side,t("managementTo"),act.bind({"type":"communicate","to":"management"}),4,14)
		btn(side,t("healthTo"),act.bind({"type":"communicate","to":"publicHealth"}),4,14)
		toggle("setAdmissionsOpen")
		single("startInvestigation")
		line("reputation",str(int(data.meters.reputation)))
	if tab in ["actions","care"] and data.beds.size():
		section("result")
		line("pending",str(int(data.pending)))
		for result in data.results:paragraph(side,result.bedId+"   ·   "+result.pathogen+"   ·   "+t("pos" if result.positive else "neg"),14)
	scroll.set_deferred("scroll_vertical",scroll_y if data.dialog==null else 0)
	var ribbon=card(hud,INK,9)
	place(ribbon,20,size.y-83,488,61)
	var tools=row(ribbon,6)
	btn(tools,"−",zoom_by.bind(1.24),3,21,45)
	btn(tools,"+",zoom_by.bind(.805),3,21,45)
	btn(tools,"‹",rotate_view.bind(-1),3,20,43)
	btn(tools,"›",rotate_view.bind(1),3,20,43)
	btn(tools,t("center"),center,4,14)
	if data.staff.size():btn(tools,t("team"),team,3,14)
	if data.staff.size() and not reduced:btn(tools,t("follow"),follow,3,14)
	btn(tools,t("exterior"),outside,3,14)
	btn(tools,t(["light","night","cycle"][mode]),lights,3,14)
	ward.focus_mark.visible=ward.beds.has(selection)
	if ward.focus_mark.visible:ward.focus_mark.position=ward.beds[selection].pos+Vector3.UP*.046

func t_key_day():
	var k="clock"
	lex[lang][k]=t("day")+" %d / %d"%[data.day,ceil(data.end/24)]
	return k

func test_sequence(dt):
	progress+=dt
	if progress<.13:return
	progress=0
	if OS.has_environment("BROTE_CAPTURES") and DisplayServer.get_name()!="headless":
		get_viewport().get_texture().get_image().save_png(OS.get_environment("BROTE_CAPTURES").path_join("brote"+str(phase)+".png"))
	print("TEST ",phase," ",data.unit," ",data.tick," offline=",offline)
	phase+=1
	match phase:
		1:focus(data.beds.filter(func(b):return b.patient!=null)[0].id)
		2:act({"type":"setAdmissionScreening","enabled":true})
		3:view("cafe")
		4:view("lab")
		5:view("medicina-sarm")
		6:view("geriatria-cdiff")
		7:view("cirugia-isq")
		8:outside()
		9:view("uci-kpc")
		10:team()
		11:show_tab("surv")
		12:lights();focus("B01")
		13:
			var dest=data.beds.filter(func(b):return b.state=="empty")
			if dest.size():act({"type":"movePatient","patientId":data.beds[1].patient.id,"bedId":dest[0].id})
		14:
			print("Transfer ",data.transfer!=null," ",data.notice, " ", data.beds[0].state)
			follow()
			ward.animate(2.4,false)
		15:lights();mode=0;light_scene();view("cafe")
		16:amenities_detail()
		17:view("lab")
		18:amenities_detail()
		19:get_tree().quit()

func initial(value):
	return value.left(1).to_upper()+value.substr(1)

# ── Recorrido en primera persona ─────────────────────────────────────────────
# Solo se mueve la cámara: la simulación no se entera. Las baldosas transitables son las mismas que usa el personal.
func build_grid():
	var tiles=data.tiles
	grid=AStarGrid2D.new()
	grid.region=Rect2i(0,0,tiles[0].size(),tiles.size())
	grid.cell_size=Vector2.ONE
	grid.diagonal_mode=AStarGrid2D.DIAGONAL_MODE_NEVER
	grid.update()
	bed_tiles.clear()
	for b in data.layout:
		# La cama ocupa su baldosa y la siguiente, hacia los pies.
		var dir=int(ward.beds[str(b.id)].sign_dir)
		bed_tiles[Vector2i(int(b.x),int(b.y))]=true
		bed_tiles[Vector2i(int(b.x),int(b.y)+dir)]=true
	for j in tiles.size():
		for i in tiles[j].size():
			var kind=str(tiles[j][i])
			grid.set_point_solid(Vector2i(i,j),not (kind in ["floor","door","entrance"]) or bed_tiles.has(Vector2i(i,j)))
func tile_centre(c):
	return Vector3((c.x+.5)*Plant.T,0,(c.y+.5)*Plant.T)
func tile_of(p):
	return Vector2i(int(floor(p.x/Plant.T)),int(floor(p.z/Plant.T)))
func walk_open(p):
	var c=tile_of(p)
	return grid.is_in_boundsv(c) and not grid.is_point_solid(c)
func walk_free(p):
	for d in [Vector3(.3,0,.3),Vector3(-.3,0,.3),Vector3(.3,0,-.3),Vector3(-.3,0,-.3)]:
		if not walk_open(p+d):return false
	return true
func walk_on():
	if data.is_empty() or not data.has("tiles") or data.layout.is_empty():return
	leave_street()
	follow_id=""
	ward.crew_view(false)
	build_grid()
	ward.build_shell(data)
	ward.shell.visible=true
	var bed=selection if ward.beds.has(selection) else str(data.layout[0].id)
	wpos=tile_centre(stand_tile(bed))
	wpath.clear()
	wkeys=Vector3.ZERO
	wpitch=-.06
	face(ward.beds[bed].pos)
	walking=true
	cam.fov=WALK_FOV
	cam.near=.1
	sun.directional_shadow_max_distance=70
	walk_cam()
func walk_off():
	walking=false
	if is_instance_valid(ward.shell):ward.shell.visible=false
	wpath.clear()
	wkeys=Vector3.ZERO
	cam.fov=LONG
	center()
func face(p):
	var d=p-wpos
	wyaw=atan2(-d.x,-d.z)
func walk_cam():
	cam.h_offset=0
	cam.v_offset=0
	cam.position=wpos+Vector3(0,EYE,0)
	cam.rotation=Vector3(wpitch,wyaw,0)
	target=wpos
	place_sky()
func walk_to(c):
	wlook=null
	if not grid.is_in_boundsv(c) or grid.is_point_solid(c):return
	var path=grid.get_id_path(tile_of(wpos),c)
	wpath.clear()
	for i in range(1,path.size()):wpath.append(tile_centre(path[i]))
# Dónde se queda quien visita una cama: a los pies, a dos o tres baldosas, para verla entera.
func stand_tile(id):
	var spot=Vector2i(1,1)
	var dir=int(ward.beds[id].sign_dir)
	for b in data.layout:
		if str(b.id)!=id:continue
		spot=Vector2i(int(b.side.x),int(b.side.y))
		for k in [2,3,4]:
			var c=Vector2i(int(b.x),int(b.y)+dir*k)
			if grid.is_in_boundsv(c) and not grid.is_point_solid(c):
				spot=c
				break
	return spot
func walk_to_bed(id):
	walk_to(stand_tile(id))
	wlook=ward.beds[id].pos
func walk_click(at):
	var v=cam.project_ray_normal(at)
	var q=cam.project_ray_origin(at)
	if v.y>-.01:return
	var p=q+v*((.91-q.y)/v.y)
	var best=1.0
	var chosen=""
	for pair in ward.pickables:
		var r=p-pair[0]
		var dist=Vector2(r.x/1.26,r.z/1.94).length()
		if dist<best:best=dist;chosen=pair[1]
	if chosen!="":
		js("higieaHost.pick("+JSON.stringify(chosen)+")")
		walk_to_bed(chosen)
	else:
		var f=q+v*(-q.y/v.y)
		walk_to(tile_of(f))
func walk_process(delta):
	var dt=minf(delta,.05)
	var strafe=wkeys.z
	var ahead=wkeys.y
	wyaw-=wkeys.x*dt*1.9
	var manual=strafe!=0.0 or ahead!=0.0
	if manual:
		wpath.clear()
		wlook=null
	if wpath.size()>0:
		var d=wpath[0]-wpos
		d.y=0
		if d.length()<.1:
			wpath.pop_front()
		else:
			wpos+=d.normalized()*minf(WALK_SPEED*dt,d.length())
			if wlook==null or wpath.size()>1:wyaw=lerp_angle(wyaw,atan2(-d.x,-d.z),1-exp(-dt*6.0))
	elif wlook!=null and not manual:
		var d=wlook-wpos
		wyaw=lerp_angle(wyaw,atan2(-d.x,-d.z),1-exp(-dt*5.0))
		if absf(angle_difference(wyaw,atan2(-d.x,-d.z)))<.02:wlook=null
	elif manual:
		var fwd=Vector3(-sin(wyaw),0,-cos(wyaw))
		var rgt=Vector3(cos(wyaw),0,-sin(wyaw))
		var step=(fwd*ahead+rgt*strafe)*WALK_SPEED*dt
		if walk_free(wpos+Vector3(step.x,0,0)):wpos.x+=step.x
		if walk_free(wpos+Vector3(0,0,step.z)):wpos.z+=step.z
	walk_cam()
