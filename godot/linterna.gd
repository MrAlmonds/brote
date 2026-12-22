extends Node3D
# La linterna UV del recorrido. Qué puntos se dejó la limpieza ya lo ha resuelto el motor y lo manda la web; aquí solo se
# buscan a oscuras: un haz violeta desde los ojos de quien mira y marcas de gel que brillan cuando les da.
# Tangente del ángulo que abre el haz, hasta dónde alcanza y cuánto hay que sostenerlo encima para dar una marca por vista.
const BEAM=.35
const FAR=8.0
const HOLD=.3
# Sin encontrar nada durante un rato, las que faltan empiezan a insinuarse.
const HINT=[9.0,20.0]
const UV=Color("8f6bff")
var plan
var cam
var tell
var veil
var torch
var dab
var ring
var lens
var marks=[]
var on=false
var power=0.0
var alone=0.0
var clock=0.0
var before=Vector2.ZERO
var sway=Vector2.ZERO

# `say` avisa a la web de una marca encontrada.
func setup(planta,camera,say):
	plan=planta
	cam=camera
	tell=say
	veil=MeshInstance3D.new()
	var quad=QuadMesh.new()
	quad.material=ShaderMaterial.new()
	quad.material.shader=preload("res://linterna.gdshader")
	quad.material.render_priority=10
	quad.material.set_shader_parameter("haz",BEAM)
	veil.mesh=quad
	veil.extra_cull_margin=16384
	veil.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	veil.position.z=-.5
	veil.visible=false
	cam.add_child(veil)
	dab=stain("gel")
	ring=stain("aro")
	lens=stain("lente")
	torch=body()
	torch.visible=false
	cam.add_child(torch)

# Una mancha de gel, el aro que se abre al encontrarla o el resplandor de la lente, dibujados en una textura.
func stain(kind):
	var img=Image.create_empty(96,96,false,Image.FORMAT_RGBA8)
	for i in 96:
		for j in 96:
			var v=Vector2(i-47.5,j-47.5)/47.5
			var r=v.length()
			var a=0.0
			if kind=="aro":a=smoothstep(.12,0.0,absf(r-.82))
			elif kind=="lente":a=maxf(smoothstep(.34,.24,r),.55*pow(maxf(0.0,1.0-r),1.8))
			else:
				# Borde irregular, de pasar el dedo, con un halo alrededor.
				var edge=.36+.05*sin(v.angle()*3.0+.6)+.035*sin(v.angle()*7.0+2.0)
				a=maxf(smoothstep(edge+.05,edge-.09,r),.42*pow(maxf(0.0,1.0-r),2.2))
			img.set_pixel(i,j,Color(1,1,1,a))
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

func light(bed,points):
	clear()
	on=true
	alone=0.0
	if not plan.beds.has(bed):return
	for what in points:
		var home=self
		var at=plan.beds[bed].points.get(what)
		match what:
			"tap":at=plan.tap_near(bed)
			"switch":at=plan.shell.switches.get(plan.shell.room_at.get(plan.tile_at(plan.beds[bed].pos)))
			"door":
				# La marca va en la hoja, y se abre con ella.
				var leaf=plan.leaf_near(bed)
				if leaf:
					home=leaf[0]
					at=Vector3(-leaf[2]*.36,1.12,0)
		if at==null:
			# Si no hay dónde ponerla, se da por encontrada: nunca puede faltar una que no está.
			tell.call(what)
			continue
		var pair=[]
		for k in 2:
			var spot=MeshInstance3D.new()
			var quad=QuadMesh.new()
			quad.size=Vector2.ONE*(.36 if k==0 else .6)
			var m=StandardMaterial3D.new()
			m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
			m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
			m.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
			m.billboard_mode=BaseMaterial3D.BILLBOARD_ENABLED
			m.billboard_keep_scale=true
			m.albedo_texture=dab if k==0 else ring
			m.disable_fog=true
			m.render_priority=12
			quad.material=m
			spot.mesh=quad
			spot.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			spot.visible=false
			add_child(spot)
			pair.append(spot)
		marks.append({"what":what,"home":home,"at":at,"dab":pair[0],"ring":pair[1],"hold":0.0,"found":-1.0})
func off(now=false):
	on=false
	if now:
		power=0.0
		clear()
		veil.visible=false
		torch.visible=false
func clear():
	for m in marks:
		m.dab.queue_free()
		m.ring.queue_free()
	marks.clear()

# `look` es hacia dónde se mira y `inset`, cuánto se aparta del centro de la ventana el hueco que dejan los paneles.
func process(dt,still,look,inset):
	if not on and power<=0.0:return
	clock+=dt
	alone+=dt
	power=move_toward(power,1.0 if on else 0.0,dt*(20.0 if still else 3.4))
	veil.visible=power>0.0
	torch.visible=power>0.0
	if power<=0.0:
		clear()
		return
	var view=cam.get_viewport().get_visible_rect().size
	var half=tan(deg_to_rad(cam.fov/2))
	var field=Vector2(half*view.x/view.y,half)
	veil.mesh.material.set_shader_parameter("campo",field)
	var aim=cam.global_basis.inverse()*look
	aim=Vector2(aim.x,aim.y)/maxf(-aim.z,.01)
	veil.mesh.material.set_shader_parameter("mira",aim)
	# Al encenderse parpadea un instante, como un tubo.
	var flick=1.0 if still or power>=1.0 else .6+.4*absf(sin(clock*41.0))
	veil.mesh.material.set_shader_parameter("fuerza",smoothstep(0.0,1.0,power)*flick)
	hold_torch(dt,field,still,aim,inset)
	var eye=cam.global_position
	var fwd=look
	var hint=smoothstep(HINT[0],HINT[1],alone)*.34
	for m in marks:
		if not is_instance_valid(m.home):continue
		var at=m.home.to_global(m.at)
		var d=at-eye
		var far=d.length()
		var along=d.dot(fwd)
		var off=9.0 if along<.05 else (d-fwd*along).length()/along
		var lit=smoothstep(BEAM*1.08,BEAM*.5,off)*smoothstep(FAR,FAR*.6,far)
		if m.found<0.0:
			m.hold=m.hold+dt if lit>.7 and power>=1.0 else maxf(0.0,m.hold-dt*2.0)
			if m.hold>HOLD:
				m.found=0.0
				alone=0.0
				tell.call(m.what)
		else:m.found+=dt
		var pulse=1.0 if still else .9+.1*sin(clock*5.0+at.x*3.0)
		var glow=lit if m.found<0.0 else maxf(lit,.62)
		glow=maxf(glow,hint*(1.0 if still else .5+.5*sin(clock*2.6+at.z)))*pulse*power
		var near=at-d.normalized()*minf(.16,far*.2)
		m.dab.global_position=near
		m.dab.visible=glow>.01
		m.dab.mesh.material.albedo_color=Color(.42,1.0,.55,1.0)*glow
		# Lejos se ve algo más grande de lo que es: si no, en un móvil no se distinguiría.
		var grow=1.0+.09*maxf(0.0,far-2.5)
		var pop=0.0 if m.found<0.0 or still else maxf(0.0,1.0-m.found/.5)
		m.dab.scale=Vector3.ONE*grow*(1.0+.5*pop*pop)
		m.ring.visible=pop>0.0
		if m.ring.visible:
			m.ring.global_position=near
			m.ring.scale=Vector3.ONE*grow*(.5+1.5*(1.0-pop*pop))
			m.ring.mesh.material.albedo_color=Color(.5,1.0,.7,1.0)*pop

# ── La linterna en la mano ───────────────────────────────────────────────────
func body():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# Perfil de atrás adelante: radio, dónde y color.
	var shape=[[0.0,.085,"10141f"],[.0105,.085,"10141f"],[.0112,.081,"3a4462"]]
	# Empuñadura lisa con unas acanaladuras finas, solo pintadas.
	for k in 8:
		var z=.07-.0062*k
		shape.append_array([[.0112,z,"262e46"],[.0112,z-.0044,"262e46"],[.0112,z-.0045,"121623"],[.0112,z-.0061,"121623"]])
	shape.append_array([[.0112,.019,"262e46"],[.0112,-.026,"262e46"],[.0121,-.027,"6d5fd0"],[.0121,-.031,"6d5fd0"],[.0114,-.032,"262e46"],[.0172,-.055,"262e46"],[.0178,-.058,"56618a"],[.0178,-.062,"262e46"],[.0178,-.084,"262e46"],[.0186,-.086,"56618a"],[.0186,-.092,"56618a"],[.0162,-.0925,"10141f"]])
	for i in shape.size()-1:
		var p=shape[i]
		var q=shape[i+1]
		for k in 20:
			var a=k*TAU/20
			var b=(k+1)*TAU/20
			var quad=[[p,a],[q,a],[q,b],[p,a],[q,b],[p,b]]
			for c in quad:
				# Sombreado pintado: un brillo arriba a la izquierda y el resto en penumbra.
				var n=Vector3(cos(c[1]),sin(c[1]),0)
				var shine=.42+.95*pow(maxf(0.0,n.dot(Vector3(-.5,.86,0))),3.0)
				st.set_color(Color(Color(c[0][2])*shine,1))
				st.add_vertex(Vector3(cos(c[1])*c[0][0],sin(c[1])*c[0][0],c[0][1]))
	var skin=StandardMaterial3D.new()
	skin.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	skin.vertex_color_use_as_albedo=true
	skin.vertex_color_is_srgb=true
	skin.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	skin.depth_draw_mode=BaseMaterial3D.DEPTH_DRAW_ALWAYS
	skin.cull_mode=BaseMaterial3D.CULL_DISABLED
	skin.disable_fog=true
	skin.render_priority=14
	var tube=MeshInstance3D.new()
	tube.mesh=st.commit()
	tube.material_override=skin
	tube.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var hand=Node3D.new()
	hand.add_child(tube)
	# El resplandor de la lente.
	var shine=MeshInstance3D.new()
	var quad=QuadMesh.new()
	quad.size=Vector2.ONE*.105
	var m=StandardMaterial3D.new()
	m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode=BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture=lens
	m.albedo_color=UV
	m.disable_fog=true
	m.no_depth_test=true
	m.render_priority=15
	quad.material=m
	shine.mesh=quad
	shine.position.z=-.098
	shine.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	hand.add_child(shine)
	return hand
# Abajo a la derecha, apuntando al centro; llega un poco tarde a los giros, como en la mano.
func hold_torch(dt,field,still,aim,inset):
	var now=Vector2(cam.rotation.y,cam.rotation.x)
	var turn=Vector2(angle_difference(before.x,now.x),now.y-before.y)/maxf(dt,.001)
	before=now
	sway=Vector2.ZERO if still else sway.lerp((turn*.035).limit_length(.16),1-exp(-dt*9.0))
	var deep=.27
	var room=field*(Vector2.ONE-2.0*inset.abs())*deep
	# En vertical, más arriba: abajo está la ficha.
	var low=.24 if field.y>field.x else .64
	var at=Vector3(aim.x*deep+minf(room.x*.68,.145),aim.y*deep-room.y*low,-deep)
	at.y-=(1.0-smoothstep(0.0,1.0,power))*.14
	torch.position=at+Vector3(sway.x*.12,-sway.y*.12,0)
	torch.look_at(cam.to_global(Vector3(aim.x*4.0+sway.x*3.0,aim.y*4.0-sway.y*3.0,-4.0)),cam.global_basis.y)
