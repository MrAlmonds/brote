extends Node3D
const Materias=preload("res://materias.gd")
const Comunes=preload("res://comunes.gd")
const Paseantes=preload("res://paseantes.gd")
# Pacientes y acompañantes que pasean o esperan; `lite` los reduce en el móvil.
var strollers
var lite=false
const Exterior=preload("res://exterior/exterior.gd")
const T=2.3
const COLORS={"onco-aspergillus":"a79fba","uci-kpc":"63899d","medicina-sarm":"7db5af","geriatria-cdiff":"c59e75","cirugia-isq":"549da1","cafe":"ddae77","lab":"82a8b7","cssd":"7fa6ae"}
# Plantas sin camas: zonas comunes de la planta baja y de los dos sótanos.
const COMMON=["cafe","lab","cssd"]
# Color del rótulo de cada planta y líneas guía del suelo: los mismos que la interfaz (`src/game/logic/wardSigns.ts`).
const SIGNS={"uci-kpc":"3c639c","medicina-sarm":"2f7358","geriatria-cdiff":"99591f","cirugia-isq":"14717a","onco-aspergillus":"6a4f93"}
const GUIDE=["3c639c","2f7358","ff7f48","14717a","6a4f93"]
const MILK="f4f3e8"
const NAVY="284052"
const INK="132c3b"
const OAK="cb925c"
const JADE="117983"
const PEA="94d4ca"
var parts={}
var buckets={}
var labels=[]
var beds={}
var actors={}
var map_root
var people
var sheet
var ao
var map_size
var last=""
var scene_data
var compact=false
var sync_time=0.0
var people_cache={}
var pickables=[]
var gem
var focus_mark
var doors=[]
var glass
var frame
var instanced={}
# Los dos materiales que comparten todos los modelos (ver assets/fundir.gd).
var coats=[]
# Capas de información: chapas de estado, mapa de calor y visión de investigador.
var icons={}
var heat_on=false
var clues=null
var clue_nodes
var dashes=[]
var hatch
var overlay_time=0.0
func _ready():
	var kit=load("res://assets/Clinica.glb").instantiate()
	for obj in kit.find_children("*","MeshInstance3D",true,false):
		parts[str(obj.name)]=obj.mesh
	kit.free()
	coats=[parts.Cama.surface_get_material(0),parts.Manta.surface_get_material(0)]
	var img=Image.create_empty(64,64,false,Image.FORMAT_RGBA8)
	for i in 64:
		for j in 64:
			var r=Vector2(i-31.5,j-31.5).length()/32
			img.set_pixel(i,j,Color(0.035,0.076,0.12,0.43*pow(maxf(0,1.0-r*r),2)))
	ao=StandardMaterial3D.new()
	ao.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	ao.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	ao.albedo_texture=ImageTexture.create_from_image(img)
	sheet=PlaneMesh.new()
	sheet.size=Vector2.ONE
	sheet.material=ao
	gem=BoxMesh.new()
	gem.size=Vector3.ONE
	var sub=ShaderMaterial.new()
	sub.shader=preload("res://vinilo.gdshader")
	gem.material=sub

func materials():
	return coats+[gem.material]+([frame] if frame else [])

func monitors_still(still):
	for m in coats:m.set_shader_parameter("barrido",0.0 if still else .24)

# Lo que solo tiene sentido con los muros recortados (los propios muros, los postes de los rótulos…): al recorrer la
# planta a pie se cambia por el interior completo de recorrido.gd.
var low
var cutaway=[{},{}]
func cut(fn):
	var keep=[buckets,instanced]
	buckets=cutaway[0]
	instanced=cutaway[1]
	fn.call()
	buckets=keep[0]
	instanced=keep[1]

func group(parent,pos=Vector3.ZERO,scale_value=1.0,turn=0.0):
	var n=Node3D.new()
	parent.add_child(n)
	n.position=pos
	n.scale=Vector3.ONE*scale_value
	n.rotation.y=turn
	return n

func model(parent,key,pos=Vector3.ZERO,sc=1.0,turn=0.0):
	var m=MeshInstance3D.new()
	m.mesh=parts[key]
	# Piezas tan pequeñas que su sombra queda dentro de la del cuerpo: dibujarla solo cuesta tiempo.
	if key.begins_with("Mano") or key.begins_with("Ojos") or key in ["Boca","Parpados","Mascarilla","Manta"]:m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(m)
	m.position=pos
	m.scale=Vector3.ONE*sc
	m.rotation.y=turn
	return m

# El respirador con sus dos tubuladuras hasta la boca (`mouth`) y el brazo que las sostiene.
func breathing_circuit(at,turn,side,mouth,dir):
	var root=group(map_root)
	model(root,"Ventilador",at,1.42,turn)
	var base=Transform3D(Basis(Vector3.UP,turn).scaled(Vector3.ONE*1.42),at)
	var apex=Vector3(lerpf(mouth.x,at.x,.42),2.2,lerpf(mouth.z,at.z,.45))
	var lips=mouth+Vector3(0,.2,.13*dir)
	for k in 2:
		var port=base*Vector3(-.13+k*.16,.67,.3)
		var off=Vector3(0,.0,(k-.5)*.11)
		hose(root,[port,port+Vector3(-side*.1,-.12,.2*dir),Vector3(lerpf(at.x,mouth.x,.36),1.55,at.z+.42*dir)+off,apex+off,lips.lerp(apex,.35)+Vector3(0,.12,0)+off*.6,lips],[Color("4fb3e8"),Color("f4f8f8")][k],.048,true)
	var post=base*Vector3(0,.8,-.17)
	hose(root,[post,post+Vector3(0,.95,0),apex+Vector3(0,.12,0),apex+Vector3(0,.0,0)],Color("8fa0a8"),.022,false)
	return root
# Tubo que pasa por una lista de puntos; `rings` lo hace corrugado.
func hose(parent,points,color,radius,rings):
	var curve=Curve3D.new()
	for i in points.size():
		var way=(points[mini(i+1,points.size()-1)]-points[maxi(i-1,0)])*.18
		curve.add_point(points[i],-way,way)
	curve.bake_interval=.05
	var path=curve.get_baked_points()
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	const SIDES=7
	for i in path.size():
		var way=(path[mini(i+1,path.size()-1)]-path[maxi(i-1,0)]).normalized()
		var u=way.cross(Vector3.RIGHT if absf(way.x)<.7 else Vector3.UP).normalized()
		var v=way.cross(u)
		var crest=rings and i%2==1
		for k in SIDES:
			var n=u*cos(TAU*k/SIDES)+v*sin(TAU*k/SIDES)
			st.set_normal(n)
			st.set_color(color.darkened(.2) if crest else color)
			st.add_vertex(path[i]+n*radius*(.8 if crest else 1.0))
		if i:
			for k in SIDES:
				var a=(i-1)*SIDES+k
				var b=(i-1)*SIDES+(k+1)%SIDES
				for q in [a,a+SIDES,b,b,a+SIDES,b+SIDES]:st.add_index(q)
	var m=MeshInstance3D.new()
	m.mesh=st.commit()
	m.material_override=gem.material
	m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(m)

# Los ordenadores de los controles: en su pantalla hay un juego abierto (el arcade de la web).
var desks=[]
# Dónde está el carro de limpieza y la fila de contenedores: ahí se encuentran dos minijuegos.
var carts=[]
var bins=[]
func screens():
	if desks.is_empty():return
	var mesh=PlaneMesh.new()
	mesh.orientation=PlaneMesh.FACE_Z
	mesh.size=Vector2(.54,.315)
	mesh.material=arcade_glow()
	var list=[]
	for d in desks:list.append(d*Transform3D(Basis(),Vector3(0,.862,.0035)))
	batch(mesh,list,false)
var arcade_mat
# La placa vista desde lejos, a píxeles gordos: el disco en el centro y las bacterias alrededor.
func arcade_glow():
	if arcade_mat:return arcade_mat
	# El motor de la web no lleva Image.create: los píxeles se dan de una vez.
	var bytes=PackedByteArray()
	var blobs=[[24,14,3.2,"f7f5fd"],[24,14,1.3,"ff7f48"],[15,9,2.4,"f5b941"],[33,8,2.1,"ef6a86"],[34,19,2.7,"3fcf9b"],[16,20,1.9,"a884f0"],[24,5,1.6,"f5b941"]]
	for y in 28:
		for x in 48:
			var c=Color("0c2029")
			var r=Vector2(x-24,y-14).length()
			if r<13.4:c=Color("9fd3da")
			if r<12.2:c=Color("24505c")
			for b in blobs:
				if Vector2(x-b[0],y-b[1]).length()<b[2]:c=Color(b[3])
			bytes.append_array([c.r8,c.g8,c.b8])
	var im=Image.create_from_data(48,28,false,Image.FORMAT_RGB8,bytes)
	arcade_mat=StandardMaterial3D.new()
	arcade_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	arcade_mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
	arcade_mat.albedo_texture=ImageTexture.create_from_image(im)
	return arcade_mat

func static_model(key,x,y,z,s=1.0,angle=0.0):
	if key=="Puesto":desks.append(Transform3D(Basis(Vector3.UP,angle).scaled(Vector3.ONE*s),Vector3(x,y,z)))
	if key=="Carro" and carts.is_empty():carts.append(Vector3(x,y,z))
	if not instanced.has(key):instanced[key]=[]
	instanced[key].append(Transform3D(Basis(Vector3.UP,angle).scaled(Vector3.ONE*s),Vector3(x,y,z)))

func shade(x,z,w,d):
	if not instanced.has("AO"):instanced.AO=[]
	instanced.AO.append(Transform3D(Basis.from_scale(Vector3(w,1,d)),Vector3(x,.033,z)))

# Un cable que pasa por tres puntos, a base de tramos rectos.
func cable(points,c,thick=.018):
	var was=points[0]
	for i in range(1,11):
		var t=i/10.0
		var p=points[0].lerp(points[1],t).lerp(points[1].lerp(points[2],t),t)
		var way=p-was
		var side=way.cross(Vector3.UP if absf(way.normalized().y)<.95 else Vector3.RIGHT).normalized()
		var basis=Basis(side*thick,way.cross(side).normalized()*thick,-way*1.08)
		if not buckets.has(c):buckets[c]=[]
		buckets[c].append(Transform3D(basis,(was+p)/2))
		was=p
func box(c,x,y,z,w,h,d,angle=0.0):
	var tr=Transform3D(Basis(Vector3.UP,angle)*Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z))
	if not buckets.has(c):buckets[c]=[]
	buckets[c].append(tr)

func batch(mesh,transforms,shadows=true,colors=null,parent=map_root):
	var mi=MultiMeshInstance3D.new()
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.use_colors=colors!=null
	multi.mesh=mesh
	multi.instance_count=transforms.size()
	for i in transforms.size():
		multi.set_instance_transform(i,transforms[i])
		if colors!=null:multi.set_instance_color(i,colors[i])
	mi.multimesh=multi
	if not shadows:mi.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

# La planta se reparte en zonas: lo que no entra en el encuadre no se dibuja y lo lejano baja de detalle.
const ZONE=8*T
func zone_of(tr):
	# Lo que cruza varias zonas (suelos, franjas largas) va aparte.
	if maxf(tr.basis.x.length(),tr.basis.z.length())>ZONE*.6:return Vector2i(-99,-99)
	return Vector2i(int(floor(tr.origin.x/ZONE)),int(floor(tr.origin.z/ZONE)))

func finish(parent=map_root,shadows=true):
	var zones={}
	for k in buckets:
		var c=Color(k)
		if c.a>=.5:c.a=Materias.alfa(Materias.de(k))
		for tr in buckets[k]:
			var z=zone_of(tr)
			if not zones.has(z):zones[z]=[[],[]]
			zones[z][0].append(tr)
			zones[z][1].append(c)
	for z in zones:batch(gem,zones[z][0],shadows,zones[z][1],parent)
	for k in instanced:
		var spots={}
		for tr in instanced[k]:
			var z=Vector2i(int(floor(tr.origin.x/ZONE)),int(floor(tr.origin.z/ZONE)))
			if not spots.has(z):spots[z]=[]
			spots[z].append(tr)
		for z in spots:batch(sheet if k=="AO" else parts[k],spots[z],shadows and k!="AO",null,parent)
	if parent!=low and parent!=mock:solids.append([buckets,instanced])
	buckets={}
	instanced={}

func sign3(txt,where,size,color,flat=false):
	var lab=Label3D.new()
	lab.text=txt
	lab.font_size=64
	lab.pixel_size=size/64.0
	lab.modulate=Color(color)
	lab.outline_size=0 if flat else 5
	lab.outline_modulate=Color(INK)
	lab.position=where
	if flat:lab.rotation.x=-PI/2
	else:lab.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	map_root.add_child(lab)
	return lab

func interior(s):
	if is_instance_valid(map_root):
		map_root.free()
		people.free()
	map_root=group(self)
	low=group(map_root)
	solids.clear()
	people=group(self)
	strollers=Paseantes.new()
	people.add_child(strollers)
	strollers.setup(self)
	beds.clear()
	extra_people.clear()
	pickables.clear()
	doors.clear()
	actors.clear()
	labels.clear()
	last=s.unit
	desks.clear()
	carts.clear()
	bins.clear()
	map_size=Vector2(s.tiles[0].size(),s.tiles.size())*T
	var w=map_size.x
	var d=map_size.y
	var col=Color(COLORS[last]).lerp(Color("e2e8e2"),.26).to_html(false)
	# El suelo acaba donde acaban las paredes; debajo, el mismo forjado que se ve en la fachada.
	box("388e96",w/2,-.25,d/2,w-T+.5,.24,d-T+.5)
	box("d6d1bc",w/2,-.066,d/2,w-T+.24,.13,d-T+.24)
	var common=last in COMMON
	for room in s.rooms:
		var r=room.rect
		if room.kind=="corridor":continue
		var tint=col if room.kind!="support" or common else "93a8b1"
		var cx=(r.x+r.w/2)*T
		var cz=(r.y+r.h/2)*T
		var rw=(r.w+.92)*T
		var rd=(r.h+.92)*T
		box(tint,cx,0,cz,rw,.017,rd)
		for a in [-1,1]:
			box(PEA,cx,.013,cz+a*(rd/2-.38),rw-.72,.008,.063)
			box(PEA,cx+a*(rw/2-.38),.013,cz,.063,.008,rd-.72)
		if room.kind=="operating":
			theatre(cx,cz,r)
	for x in range(1,int(w/T)):
		box("c6c7bf",x*T,.002,d/2,.014,.006,3*T)
	guide_lines(w)
	for j in s.tiles.size():
		var row=s.tiles[j]
		for i in row.size():
			var x=(i+.5)*T
			var z=(j+.5)*T
			var tile=row[i]
			match tile:
				"wall":
					# En las plantas con camas, los muros los monta recorrido.gd, con todo lo que cuelga de ellos.
					if common and not (last=="cafe" and j==s.tiles.size()-1 and not gate_tile(s,i,j)):cut(wall_piece.bind(s,i,j))
				"door":
					sliding_door(x,z,j)
				"sink":
					var face=wall_face(j)
					if last=="uci-kpc":
						if j==1:
							static_model("Lavamanos",x,0,face+.645)
							static_model("Lavabo",x,0,face+.645,1.56)
						else:static_model("Lavabo",x,0,face+.44,1.56)
						static_model("Residuos",x-1.11,0,face+.29)
						shade(x-1.11,face+.29,1.04,1.07)
					else:static_model("Lavabo",x,0,face+.44,1.56)
					shade(x,face+.5,2.3,1.43)
				"rub":
					var at=against_wall(s,i,j,.26)
					if at.is_equal_approx(Vector2(x,z)):
						# En mitad del pasillo: sobre su propia base, como los puntos de higiene de verdad.
						box("c9d3d6",x,.03,z,.95,.05,.95)
						box(JADE,x,.06,z,.8,.02,.8)
						shade(x,z,1.7,1.7)
					static_model("Gel",at.x,.02,at.y,1.46)
				"storage":
					var south=solid(s,i,j+1)
					cabinet(x,(j+1.5)*T-.12-.37 if south else wall_face(j)+.37,1.05 if south else 1.67,-1 if south else 1)
				"nurse":
					var coffee=last=="cafe" and j==2
					box(JADE if not coffee else "8b543e",x,.447,z,T,.894,1.38)
					box(OAK,x,.918,z,T,.128,1.56)
					box("eed195",x,.84,z+.705,T,.031,.026)
					if not coffee:
						if i%2==0:
							static_model("Portapapeles",x+.711,.999,z+.382,1.737,.17)
						else:
							for k in 4:
								box(["375169","299299","eaad52","bdd7dc"][k],x-.825+.138*k,1.228,z,.126,.491,.338)
								box(MILK,x-.825+.138*k,1.334,z+.171,.08,.157,.01)
					box(INK,x,.142,z,T,.202,1.413)
					for b in 10:box("ddb07e",x-1.04+b*.23,.463,z+.707,.053,.63,.048)
					if coffee:coffee_station(x,z,i)
					elif row[i-1]!="nurse" or i%2==0:static_model("Puesto",x,.095,z,1.6)
					else:static_model("Planta",x,.987,z,.78)
					shade(x,z,4.36,2.86)
				"entrance":
					pass
	# Qué camas tienen ambiente protegido o presión negativa (viene del plano del escenario).
	var bed_air={}
	for rec in s.get("beds",[]):
		if rec.get("air","")!="":bed_air[rec.id]=rec.air
	for b in s.layout:
		var x=(b.x+.5)*T
		var dir=-1 if b.headDown else 1
		var rot=PI if b.headDown else 0
		# Cara interior de la pared del cabecero.
		var face=(b.y-.5)*T+.12 if dir==1 else (b.y+1.5)*T-.12
		var tall=b.y==1 and dir==1
		var panel=last=="uci-kpc" and tall
		var rail=face+dir*(.437 if panel else .095)
		var z=rail+dir*(.157+.02+1.39)
		var pos=Vector3(x,.035,z)
		var orientation=1 if b.side.x>b.x else -1
		static_model("Cama",x,.035,z,1.64,rot)
		if panel:static_model("Panel",x,.02,face+.16*dir,1,rot)
		static_model("Cabecero",x,.02 if dir==1 else -.55,rail,1.29,rot)
		static_model("Monitor",x-orientation*1.13,0,face+dir*.75,1.24,rot+orientation*.31)
		static_model("Bomba",x+orientation*(1.12 if tall else 1.0),0,face+dir*.93,1.56,rot)
		if last=="uci-kpc":
			shade(x,face+dir*.6,3.4,1.5)
		overbed_table(x,z+dir*.62,orientation)
		# El timbre, enganchado en la barandilla, con su cable hasta el cabecero.
		var bell=Vector3(x-orientation*.69,1.17,z-dir*.62)
		box(MILK,bell.x,bell.y,bell.z,.08,.13,.06,orientation*.3)
		box("d9534a",bell.x,bell.y+.025,bell.z+dir*.03,.045,.045,.02,orientation*.3)
		box("8fa0a8",bell.x,bell.y-.05,(bell.z+rail)/2,.014,.014,absf(bell.z-rail)-.1)
		# Los cables del monitor y de la bomba hasta las tomas de la pared, con su caída.
		var monitor=Vector3(x-orientation*1.13,1.12,face+dir*.7)
		var pump=Vector3(x+orientation*(1.12 if tall else 1.0),1.05,face+dir*.86)
		var high=1.62 if tall else 1.2
		cable([monitor,Vector3(monitor.x+orientation*.16,.52,face+dir*.4),Vector3(monitor.x+orientation*.45,high,face+dir*.07)],"30343f")
		cable([monitor+Vector3(.05,0,0),Vector3(monitor.x-orientation*.12,.3,face+dir*.45),Vector3(monitor.x+orientation*.2,.45,face+dir*.07)],"6f7a86")
		cable([pump,Vector3(pump.x-orientation*.2,.4,face+dir*.5),Vector3(pump.x-orientation*.4,high-.12,face+dir*.07)],"30343f")
		var points={"rail":Vector3(x+orientation*.69,1.13,z+dir*.92),"table":Vector3(x+orientation*.57,1.35,z+dir*.74),
			"call":bell+Vector3(0,.04,dir*.05),"pole":Vector3(x+orientation*(1.12 if tall else 1.0),1.74,face+dir*.99)}
		var roomy=false
		for room in s.rooms:
			var q=room.rect
			if not (b.x>=q.x and b.x<q.x+q.w and b.y>=q.y and b.y<q.y+q.h):continue
			if room.kind=="bay" and dir==1 and s.tiles[b.y+3][b.x]!="door":screen(x+orientation*3.3,face)
			# En las habitaciones amplias, la mesilla y el sillón van aparte (más abajo).
			roomy=room.kind=="single" and q.w>=3
		if not roomy:
			points.merge(nightstand(x-orientation*1.75,face+dir*.42,1.3,rot,orientation))
			points.chair=armchair(x-orientation*1.72,face+dir*2.35,1.5,orientation*PI/2,dir)
		shade(x,z,3.0,3.9)
		shade(x+orientation*1.12,face+dir*.93,1.04,1.16)
		var station=group(map_root,pos,1.64,rot)
		var cloth=model(station,"Manta")
		var body=group(station)
		model(body,"Pijama"+str(beds.size()%6))
		var head=model(body,"Paciente"+str(beds.size()%6),Vector3(0,.874,-.486),.835)
		head.rotation.x=-1.17
		var eyes=model(head,"Ojos0",Vector3(0,-.016,0))
		eyes.visible=false
		var lids=model(head,"Parpados")
		var tube=model(head,"Tubo",Vector3(0,-.142,.254))
		var equip=breathing_circuit(Vector3(x+1.42*orientation,.035,face+1.8*dir),rot,orientation,pos+Vector3(0,1.72,-.5*dir),dir)
		# Catéter venoso central: apósito bajo la clavícula, del lado de la bomba, y las líneas que suben hasta ella.
		var near_pump=orientation*dir
		var via=model(body,"Via",Vector3(near_pump*.1,.765,-.225))
		var line=group(map_root)
		for k in 2:
			var cap=station.transform*Vector3(near_pump*.1+(k*2-1)*.04,.802,-.1)
			var inlet=Vector3(x+orientation*((1.12 if tall else 1.0)-.19),1.3+k*.28,face+dir*1.02)
			hose(line,[cap,cap+Vector3(orientation*.14,.07,.05*dir),Vector3(lerpf(cap.x,inlet.x,.55),1.4+k*.09,lerpf(cap.z,inlet.z,.5)),inlet],[Color("5fb4e6"),Color("f4f8f8")][k],.017,false)
		# La bolsa de la sonda, a los pies; si los pies no se ven desde la planta, en el lateral.
		var bag=model(station,"Sonda",Vector3(-orientation*.2,.42,.85) if dir==1 else Vector3(-orientation*.45,.42,.42),1.2,0.0 if dir==1 else -orientation*PI/2)
		# El carro de aislamiento espera junto a la puerta, por fuera.
		var cart_at=pos+Vector3(1.3*orientation,0,.9*dir)
		var cart_turn=0.0
		if b.door:
			var south=1 if b.door.y>b.y else -1
			cart_at=Vector3((b.door.x+.5)*T+1.55,.02,(b.door.y+.5)*T+south*.5)
			cart_turn=0.0 if south==1 else PI
		var cart=model(map_root,"Carro",cart_at,1.35,cart_turn)
		# Ambiente protegido: unidad de filtración HEPA sobre el cabecero, con su reja y su piloto.
		var air_kind=bed_air.get(b.id,"")
		if air_kind!="":
			var hz=face+dir*.09
			box(MILK,x,2.16,hz,1.08,.34,.2)
			box("8fa0a8",x,2.16,hz+dir*.09,.92,.2,.04)
			for k in 4:
				box("cfdce2",x-.33+k*.22,2.16,hz+dir*.11,.12,.16,.02)
			box("5fd3a7" if air_kind=="protected" else "e0a44a",x+.44,2.3,hz+dir*.1,.05,.05,.03)
		var badge=chip()
		var corner=chip()
		corner.render_priority=21
		var plate=MeshInstance3D.new()
		plate.mesh=PlaneMesh.new()
		plate.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		plate.visible=false
		map_root.add_child(plate)
		# En las camas de abajo, más allá de los pies: justo detrás del piecero no se leería.
		var id_label=sign3(b.id,pos+Vector3(0,.012,1.9 if dir==1 else -2.75),.66,"ffffff",true)
		id_label.outline_size=14
		beds[b.id]={"pos":pos,"sign_dir":dir,"body":body,"cloth":cloth,"vent":equip,"tube":tube,"bag":bag,"via":via,"line":line,"cart":cart,"badge":badge,"corner":corner,"plate":plate,"heat":false,"head":head,"eyes":eyes,"lids":lids,"points":points}
		pickables.append([pos,b.id])
	for room in s.rooms:
		var r=room.rect
		if room.kind=="single" and r.w>=3:
			var left=(r.x-.5)*T+.12
			var right=(r.x+r.w+.5)*T-.12
			var top=(r.y-.5)*T+.12
			var bottom=(r.y+r.h+.5)*T-.12
			if last=="uci-kpc":
				var sz=(r.y+1.86)*T
				static_model("Textil",left+.09,.029,sz,.62)
				shade(left+.2,sz,.6,1.7)
				static_model("Estacion",right-.4,.02,(r.y+2.45)*T,1.0,-PI/2)
				shade(right-.4,(r.y+2.45)*T,1.0,1.9)
				static_model("Gel",(r.x+2.2)*T,0,bottom-.26,1.42)
			# Si la puerta está en la pared del cabecero, la mesilla va al rincón libre, de cara a la habitación.
			var table=Vector2((r.x+1.5)*T+.1,top+.4)
			var turn=0.0
			for i in range(r.x,r.x+r.w):
				if s.tiles[r.y-1][i]=="door":
					table=Vector2(left+.5,bottom-.45)
					turn=PI
			var points={}
			for b in s.layout:
				if b.x>=r.x and b.x<r.x+r.w and b.y>=r.y and b.y<r.y+r.h:points=beds[b.id].points
			points.merge(nightstand(table.x,table.y,1.51,turn,signf((r.x+1.0)*T-table.x)))
			shade(table.x,table.y,1.3,1.0)
			if last!="uci-kpc":cabinet(right-.55,(r.y+2.45)*T,.8)
			points.chair=room_extras(s,r)
		elif room.kind=="support" and not common:
			storeroom(r)
		elif room.kind=="bay":
			furnish(s,r)
	lobby(w,d)
	if common:amenities(s)
	else:strollers.ward(s,lite)
	finish()
	screens()
	buckets=cutaway[0]
	instanced=cutaway[1]
	finish(low)
	cutaway=[{},{}]
	model_walls(s,common)
	paint_light(s)
	focus_mark=group(map_root)
	var ring=MeshInstance3D.new()
	var mesh=TorusMesh.new()
	mesh.inner_radius=1.53
	mesh.outer_radius=1.602
	var m=StandardMaterial3D.new()
	m.albedo_color=Color("f9bb49")
	m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mesh.material=m
	ring.mesh=mesh
	focus_mark.add_child(ring)
	focus_mark.visible=false

func wall_face(j):
	# Cara interior de la pared que queda al norte de la fila j.
	return (j-.5)*T+.12

func solid(s,i,j):
	if j<0 or j>=s.tiles.size() or i<0 or i>=s.tiles[0].size():return false
	return s.tiles[j][i] in ["wall","door","entrance"]

func row_height(j,rows):
	# Como en una maqueta: el fondo tiene la altura real y los muros bajan hacia quien mira.
	if j==0:return 3.02
	if j==rows-1:return .52
	return 1.12 if j==4 else 1.3

# Los tabiques arrancan a media altura y la fachada lateral baja en escalón desde el muro del fondo.
func side_height(s,i,j,dir):
	var outer=i==0 or i==s.tiles[0].size()-1
	if outer and j+mini(dir,0)<1:return 3.02
	return 1.95 if outer else 1.72

func wall_piece(s,i,j):
	if gate(s,i,j):return
	var x=(i+.5)*T
	var z=(j+.5)*T
	var arms=[]
	for n in [Vector2i(-1,0),Vector2i(1,0),Vector2i(0,-1),Vector2i(0,1)]:
		if not solid(s,i+n.x,j+n.y):continue
		var h=row_height(j,s.tiles.size()) if n.y==0 else side_height(s,i,j,n.y)
		arms.append([n,h])
	var post=.38
	for arm in arms:post=maxf(post,arm[1])
	wall_box(x,z,.245,.245,post)
	for arm in arms:
		var n=arm[0]
		var half=T/2-.1225
		var off=.1225+half/2
		wall_box(x+n.x*off,z+n.y*off,half if n.x!=0 else .24,half if n.y!=0 else .245,arm[1])
	if j==0 and i>0 and i<s.tiles[0].size()-1 and last!="lab" and last!="cssd":
		cover_window(x,1.95,z+.125,1.36,i,1)
		cover_window(x,1.95,z-.125,1.36,i,-1)

# Biombo de tres hojas, entre la cama y el resto de la habitación.
func screen(x,face):
	var z=face+.72
	for k in 3:
		var turn=(.62 if k%2 else -.62)
		var at=Vector3(x,0,z+k*.86)
		for part in [["9fd3cf",1.02,1.36,.9,.035],["c9d3d6",1.72,.05,.96,.06],["c9d3d6",.32,.05,.96,.06]]:
			box(part[0],at.x,part[1],at.z,part[4],part[2],part[3],turn)
		for e in [-1,1]:
			var off=Vector3(0,0,e*.47).rotated(Vector3.UP,turn)
			box("c9d3d6",at.x+off.x,.88,at.z+off.z,.06,1.74,.06,turn)
	shade(x,z+.86,1.5,3.0)

# Habitaciones compartidas: lo que falta para que no queden vacías, siempre pegado a la pared y fuera del paso.
func furnish(s,r):
	if r.w>6:return
	var north=r.y<5
	var wall=(r.y+r.h+.5)*T-.12
	var inside=r.y+r.h-1
	var row=s.tiles[inside]
	var past=s.tiles[inside+1]
	for side in [0,r.w-1]:
		var i=int(r.x+side)
		if row[i]=="bed" or past[i]=="door":continue
		var inner=1 if side==0 else -1
		var x=(i+.5)*T+inner*.1
		if north:
			# Armarios bajos de los pacientes, con su planta encima.
			box(OAK,x,.5,wall-.36,1.9,.94,.64)
			box(MILK,x,1.0,wall-.36,1.98,.06,.7)
			for k in 3:
				box(MILK,x-.62+k*.62,.5,wall-.69,.55,.8,.03)
				box(NAVY,x-.44+k*.62,.62,wall-.715,.04,.2,.03)
			static_model("Planta",x-inner*.5,1.03,wall-.36,.72)
			box("8fd0d6",x+inner*.45,1.12,wall-.36,.3,.18,.24)
			shade(x,wall-.4,2.5,1.2)
		else:
			# Rincón de visitas junto a la ventana.
			static_model("Sillon",x-inner*.55,.01,wall-.62,1.5,PI)
			static_model("Sillon",x+inner*1.35,.01,wall-.62,1.5,PI)
			box(OAK,x+inner*.4,.42,wall-.5,.62,.07,.62)
			box(NAVY,x+inner*.4,.2,wall-.5,.08,.4,.08)
			static_model("Planta",x+inner*.4,.46,wall-.5,.62)
			shade(x+inner*.4,wall-.6,3.0,1.2)

# Quirófano: mesa, lámpara cialítica, anestesia, instrumental y la zona estéril marcada en el suelo.
func theatre(x,z,r):
	static_model("Cama",x,.02,z,1.48,PI/2)
	shade(x,z,3.6,2.4)
	for a in [-1,1]:
		box(JADE,x,.014,z+a*1.9,6.2,.008,.08)
		box(JADE,x+a*3.1,.014,z,.08,.008,3.8)
	# Lámpara: un brazo desde su columna y dos campanas.
	box("c9d3d6",x+2.3,1.4,z-1.3,.14,2.8,.14)
	box("c9d3d6",x+1.2,2.76,z-.7,2.5,.09,.09,.5)
	for a in [[0.0,0.0],[.95,-.5]]:
		box("f7f6fd",x+a[0],2.5,z+a[1],.92,.14,.92,.4)
		box("ffe9b0",x+a[0],2.42,z+a[1],.7,.04,.7,.4)
	box("8fa0a8",x+2.3,.05,z-1.3,.7,.08,.7)
	# Torre de anestesia con su monitor.
	box("46707c",x-2.3,.62,z-.9,.8,1.1,.7)
	box(MILK,x-2.3,1.2,z-.9,.86,.06,.76)
	box(INK,x-2.3,1.62,z-1.0,.72,.5,.08)
	box("7fd8c9",x-2.3,1.62,z-.95,.62,.4,.02)
	for k in 3:box(MILK,x-2.3,.36+k*.27,z-.53,.68,.21,.03)
	shade(x-2.3,z-.9,1.5,1.4)
	# Mesas de instrumental con paño verde.
	for a in [[-1.1,1.35,1.5],[1.4,1.35,1.2]]:
		box("3f9c90",x+a[0],.96,z+a[1],a[2],.07,.66)
		box("3f9c90",x+a[0],.82,z+a[1]+.33,a[2],.26,.02)
		for e in [-1,1]:box("8fa0a8",x+a[0]+e*(a[2]/2-.08),.47,z+a[1],.06,.94,.5)
		for k in 5:box("dfe8ea",x+a[0]+(k-2)*a[2]*.17,1.01,z+a[1],.05,.02,.34+.06*(k%2))
		shade(x+a[0],z+a[1],a[2]+.5,1.1)
	for k in 2:cabinet((r.x+.3+k*.6)*T,(r.y+r.h+.5)*T-.5,1.0,-1)

# Puertas a la calle en la planta baja: detrás de la marquesina principal y de la de Urgencias.
func gate_tile(s,i,j):
	return last=="cafe" and j==s.tiles.size()-1 and s.tiles[0].size()>=40 and i in [22,23,24,35,36]
func gate(s,i,j):
	if not gate_tile(s,i,j):return false
	var z=(j+.5)*T
	if i==23:sliding_door((i+.5)*T,z,j)
	if i in [22,24]:
		sliding_glass((i+.5)*T,z)
	if i in [35,36]:wall_box((i+.5)*T+(-.575 if i==35 else .575),z,1.0,.245,2.1)
	if i in [23,35]:
		box("6f7a86",(i+.5)*T+(T/2 if i==35 else 0.0),.02,z-1.1,2.3,.02,1.5)
	return true

func sliding_glass(x,z):
	for a in [-1,1]:box("c9d3d6",x+a*1.1,1.0,z,.1,2.0,.2)
	box("c9d3d6",x,1.99,z,T,.1,.22)
	box("c9d3d6",x,.06,z,T,.12,.22)
	glaze()
	pane(map_root,glass,Vector3(x,1.0,z),Vector3(T-.2,1.85,.03))

# Doble puerta en la pared este: da a los ascensores.
func side_door(x,z,wide):
	for a in [-1,1]:box("c9d3d6",x,1.0,z+a*wide/2,.3,2.0,.12)
	box("c9d3d6",x,2.05,z,.3,.14,wide+.12)
	box(JADE,x-.153,2.05,z,.01,.07,wide*.5)
	box("9aa9ae",x,.02,z,.3,.03,wide)
	glaze()
	for a in [-1,1]:
		var at=z+a*(wide/2-.12)
		pane(map_root,glass,Vector3(x+a*.07,1.0,at),Vector3(.03,1.9,wide*.42))
		solids.append([{"":[Transform3D(Basis.from_scale(Vector3(.05,1.9,wide*.42)),Vector3(x+a*.07,1.0,at))]},{}])
		for y in [.06,.95,1.93]:pane(map_root,frame,Vector3(x+a*.07,y,at),Vector3(.05,.06,wide*.43))

# Vestíbulo de ascensores: la misma caja que sube por la fachada este. En la UCI, además, la terraza.
func lobby(w,d):
	var x0=w-1.03
	var x1=x0+5.6
	var z0=10.55
	var z1=19.4
	var cx=(x0+x1)/2
	var cz=(z0+z1)/2
	var gates=0
	var low=99
	for j in scene_data.tiles.size():
		if scene_data.tiles[j].back()=="entrance":
			gates+=1
			low=mini(low,j)
	if gates:side_door(w-T/2,(low+gates*.5)*T,gates*T-.1)
	var open_air=scene_data.tiles[0].size()<40 and not last in COMMON
	if not open_air:box("388e96",cx,-.25,cz,5.8,.24,z1-z0+.26)
	box("d6d8d2",cx,-.064,cz,5.6,.13,z1-z0)
	for a in [-1,1]:box(JADE,cx,.004,cz+a*(z1-z0-.8)/2,4.8,.008,.06)
	lifts(cx,z0)
	cut(tall_wall.bind(x1,cz,.24,z1-z0+.24,1.95))
	if open_air:
		cut(func():
			for a in [-1,1]:tall_wall(cx+a*1.98,z1,1.64,.24,1.3))
		sliding_door(cx,z1,0)
	else:
		cut(tall_wall.bind(cx,z1,5.6,.24,.52))
		static_model("Sillon",cx-.5,.01,z1-.6,1.5,PI)
		static_model("Sillon",cx+.7,.01,z1-.6,1.5,PI)
	static_model("Planta",x1-.6,.01,z1-.7,1.5)
	static_model("Gel",x0+.75,.01,z0+.6,1.4)
	shade(cx,z0+.5,5.2,1.4)
	if open_air:terrace(x0,x1,z0,z1,d)

# Líneas guía por el suelo del pasillo hasta los ascensores, una por planta. Junto a la otra pared, solo la de esta.
func guide_lines(w):
	var x0=w*.235
	var x1=w-T*.5
	for k in GUIDE.size():
		box(GUIDE[k],(x0+x1)/2,.016,5*T+.02+k*.17,x1-x0,.015,.12)
	box(SIGNS.get(last,JADE),(x0+x1)/2,.016,8*T,x1-x0,.015,.16)

func lifts(cx,z0):
	# Dos ascensores en la pared del fondo.
	tall_wall(cx,z0,5.6,.24,3.02)
	for a in [-1,1]:
		var x=cx+a*1.32
		box(NAVY,x,1.2,z0+.13,1.9,2.4,.06)
		for b in [-1,1]:
			box("b9c6cb",x+b*.4,1.12,z0+.17,.77,2.2,.05)
			box("d6dfe2",x+b*.4-.2,1.12,z0+.2,.05,2.1,.012)
		box(INK,x,2.62,z0+.15,.62,.26,.06)
		box("ffca6b",x,2.62,z0+.19,.3,.1,.02)
	box(NAVY,cx,1.16,z0+.15,.2,.46,.06)
	for a in [-1,1]:box("7fe0c8",cx,1.16+a*.1,z0+.19,.09,.09,.02)

func tall_wall(x,z,dx,dz,h):
	wall_box(x,z,dx,dz,h)

const STEEL="a9b7bd"
func terrace(x0,x1,z0,z1,d):
	var xe=43*T-1.03
	var top=1.03
	var end=d-1.03
	# Encima de la última planta no hay nada: es la azotea, sin pilares y con el helipuerto (`rooftop` en exterior.gd).
	var roof=int(scene_data.get("level",0))==Exterior.TOP
	var wood=xe-1.6 if not roof else 78.0
	var deck=func(a,b,c,e,tint):box(tint,(a+b)/2,-.066,(c+e)/2,b-a,.13,e-c)
	deck.call(x0,xe,top,z0,"d8cfc0")
	deck.call(x0,xe,z1,end,"d8cfc0")
	deck.call(x1,xe,z0,z1,"d8cfc0")
	box("388e96",(x0+xe)/2,-.25,d/2,xe-x0+.26,.22,end-top+.26)
	# Tarima de madera en el centro de cada zona.
	for zone in [[x0+1.6,wood,z1+1.1,end-1.7],[x1+1.6,wood,top+1.6,z0+6.2]]:
		var n=int((zone[3]-zone[2])/.42)
		for i in n:box(["c48f5e","cd9a69","bd8856"][i%3],(zone[0]+zone[1])/2,.015,zone[2]+.21+i*.42,zone[1]-zone[0],.04,.38)
	# Barandilla de vidrio y los pilares que sostienen la planta de arriba, cortados como los muros.
	glaze()
	for z in [top+.1,end-.1]:
		pane(map_root,glass,Vector3((x0+xe)/2,.56,z),Vector3(xe-x0,.95,.04))
		box(NAVY,(x0+xe)/2,1.08,z,xe-x0,.07,.1)
		if roof:continue
		for i in 6:
			var x=x0+1+i*(xe-x0-1.5)/5
			var h=3.02 if z<5 else 1.3
			box("f7f6fd",x,h/2,z+(.5 if z<5 else -.5),.46,h,.46)
			box(NAVY,x,h+.03,z+(.5 if z<5 else -.5),.48,.06,.48)
	for side in [[top,z0],[z1,end]]:
		pane(map_root,glass,Vector3(xe-.1,.56,(side[0]+side[1])/2),Vector3(.04,.95,side[1]-side[0]))
		box(NAVY,xe-.1,1.08,(side[0]+side[1])/2,.1,.07,side[1]-side[0])
	var tx=xe+2.8
	if roof:
		# La torre de ascensores del este acaba una planta más abajo: aquí solo asoma su remate.
		box("b7b0cb",tx,.7,(z0+z1)/2,5.8,1.66,z1-z0+.26)
		box("a9a3bd",tx,1.6,(z0+z1)/2,6.3,.2,z1-z0+.7)
		helipad(87.0,(z0+z1)/2)
	else:
		# La torre de ascensores que sube por la fachada también para aquí, al otro lado de la terraza.
		box("388e96",tx,-.25,(z0+z1)/2,5.8,.24,z1-z0+.26)
		box("dfe2df",tx,-.064,(z0+z1)/2,5.6,.13,z1-z0)
		lifts(tx,z0)
		tall_wall(xe+5.6,(z0+z1)/2,.24,z1-z0+.24,1.95)
		tall_wall(tx,z1,5.6,.24,.52)
		static_model("Planta",xe+4.9,.01,z1-.7,1.5)
	# Jardineras, bancos y mesas.
	for i in 6:planter(x0+3.3+i*3.9,end-1.05,2.9,.8)
	for i in 5:planter(x1+2.2+i*3.6,top+1.1,2.7,.8)
	for z in [z0-5.4,z0-1.9,z1+1.9]:planter(xe-.95,z,.8,3.0)
	for p in [[x0+5.2,z1+4.0],[x0+10.6,z1+3.6],[x0+16.4,z1+4.2],[x1+5.0,z0-1.4],[x1+11.2,z0-.6]]:
		box(OAK,p[0],.74,p[1],1.5,.09,1.5)
		box(INK,p[0],.38,p[1],.14,.72,.14)
		static_model("Planta",p[0],.79,p[1],.6)
		for k in [-1,1]:static_model("Sillon",p[0]+k*1.3,.03,p[1],1.5,-k*PI/2)
		shade(p[0],p[1],4.2,2.6)

# El helipuerto de la azotea, a la misma altura y del mismo tamaño que se ve desde la calle.
func helipad(x,z):
	for ring in [[5.95,.12,"8d93a1"],[5.3,.15,"f7f6fd"],[4.8,.18,"8d93a1"]]:
		var mi=MeshInstance3D.new()
		mi.mesh=CylinderMesh.new()
		mi.mesh.top_radius=ring[0]
		mi.mesh.bottom_radius=ring[0]
		mi.mesh.height=ring[1]
		mi.mesh.radial_segments=40
		mi.material_override=StandardMaterial3D.new()
		mi.material_override.albedo_color=Color(ring[2])
		mi.material_override.roughness=.95
		mi.position=Vector3(x,ring[1]/2,z)
		map_root.add_child(mi)
	for a in [-1,1]:box("f7f6fd",x+a*1.3,.19,z,.62,.03,4.3)
	box("f7f6fd",x,.19,z,2.6,.03,.62)
	for i in 10:box("ffca6b",x+cos(i*TAU/10)*5.62,.17,z+sin(i*TAU/10)*5.62,.24,.16,.24)

func planter(x,z,dx,dz):
	box("7f8f96",x,.3,z,dx,.6,dz)
	box("f7f6fd",x,.61,z,dx+.08,.06,dz+.08)
	box("5c4636",x,.63,z,dx-.12,.04,dz-.12)
	var long=dx>dz
	var n=int(maxf(dx,dz)/.62)
	for i in n:
		var off=(i-(n-1)/2.0)*.6
		static_model("Planta",x+(off if long else 0.0),.52,z+(0.0 if long else off),1.25+.2*(i%2))

# La misma ventana que la fachada de la portada: marco blanco, luz cálida o cielo, dintel, lama y persiana.
func cover_window(x,y,z,k,seed_value,front):
	var lit=absi(seed_value*5+int(y*3.0))%3!=0
	box("f7f6fd",x,y,z+front*.02*k,.84*k,.86*k,.07*k)
	box("ecd9a8" if lit else "5b8296",x,y,z+front*.052*k,.7*k,.72*k,.035*k)
	box("f7e9c4" if lit else "7fa7bd",x,y+.18*k,z+front*.056*k,.7*k,.36*k,.035*k)
	box("f7f6fd",x,y,z+front*.08*k,.7*k,.03*k,.03*k)
	box("b7c3c6",x+.12*k,y,z+front*.08*k,.027*k,.72*k,.035*k)
	for n in range(2+absi(seed_value)%4):
		box("c6c6bf",x,y+(.33-n*.052)*k,z+front*.085*k,.72*k,.02*k,.03*k)
	box("b7c3c6",x-.52*k,y,z+front*.03*k,.045*k,1.02*k,.1*k)
	box("fdfdfe",x,y+.48*k,z+front*.09*k,1.14*k,.064*k,.22*k)
	box("fdfdfe",x,y-.47*k,z+front*.07*k,1.0*k,.05*k,.17*k)

func wall_box(x,z,dx,dz,h):
	box("e7ebe7",x,h/2,z,dx,h,dz)
	box(NAVY,x,h+.037,z,dx+.016,.074,dz+.016)
	box("769ba1",x,.166,z,dx+.024,.25,dz+.024)
	if h>.8:box(JADE,x,.66,z,dx+.04,.113,dz+.04)

func against_wall(s,i,j,depth):
	var at=Vector2((i+.5)*T,(j+.5)*T)
	for n in [Vector2i(0,-1),Vector2i(-1,0),Vector2i(1,0),Vector2i(0,1)]:
		if solid(s,i+n.x,j+n.y):
			return at+Vector2(n)*(T-.12-depth)
	return at

const LEAF=1.92
func sliding_door(x,z,j):
	var h=LEAF
	cut(func():
		box("9aa9ae",x,.02,z,T,.03,.3)
		for a in [-1,1]:
			box("c9d3d6",x+a*1.1,h/2,z,.11,h,.3)
		box("c9d3d6",x,h+.07,z,T+.12,.14,.3)
		box(JADE,x,h+.07,z+.153,T*.5,.07,.01))
	glaze()
	var leaves=[]
	for a in [-1,1]:
		var leaf=group(map_root,Vector3(x+a*.525,0,z+(.19 if j==4 else -.19)))
		pane(leaf,glass,Vector3(0,h/2,0),Vector3(1.02,h-.08,.03))
		var rim=MeshInstance3D.new()
		rim.mesh=leaf_frame(h,a)
		leaf.add_child(rim)
		leaves.append([leaf,leaf.position.x,a])
	doors.append({"at":Vector2(x,z),"leaves":leaves,"open":0.0})

# ── Lo que ocupa sitio ───────────────────────────────────────────────────────
# A pie no se atraviesan muebles ni paredes: todo lo que se construye deja aquí su planta, repartida por casillas.
# Cada pieza: centro (x, z), medio ancho, medio fondo y hacia dónde mira su lado ancho.
var solids=[]
var bulk={}
func gather(walls):
	bulk.clear()
	var cube=AABB(Vector3.ONE*-.5,Vector3.ONE)
	for w in walls:hinder(w[0],cube)
	for pair in solids:
		for c in pair[0]:
			for tr in pair[0][c]:hinder(tr,cube)
		for k in pair[1]:
			if k=="AO":continue
			var size=parts[k].get_aabb()
			for tr in pair[1][k]:hinder(tr,size)
func hinder(tr,size):
	var mid=tr*size.get_center()
	var half=size.size*tr.basis.get_scale()*.5
	# Ni lo que cuelga del techo ni lo que se pisa.
	if mid.y-half.y>1.9 or mid.y+half.y<.24:return
	var way=tr.basis.x.normalized()
	var rx=absf(way.x)*half.x+absf(way.z)*half.z+.4
	var rz=absf(way.z)*half.x+absf(way.x)*half.z+.4
	var piece=[mid.x,mid.z,half.x,half.z,way.x,way.z]
	for i in range(int(floor((mid.x-rx)/T)),int(floor((mid.x+rx)/T))+1):
		for j in range(int(floor((mid.z-rz)/T)),int(floor((mid.z+rz)/T))+1):
			var c=Vector2i(i,j)
			if not bulk.has(c):bulk[c]=[]
			bulk[c].append(piece)
# Saca de los obstáculos un círculo de radio `r` (menos de .4): así se resbala junto a ellos en lugar de clavarse.
func clear_of(p,r):
	for turn in 4:
		var moved=false
		for q in bulk.get(Vector2i(int(floor(p.x/T)),int(floor(p.z/T))),[]):
			var dx=p.x-q[0]
			var dz=p.z-q[1]
			var u=dx*q[4]+dz*q[5]
			var v=dz*q[4]-dx*q[5]
			var eu=u-clampf(u,-q[2],q[2])
			var ev=v-clampf(v,-q[3],q[3])
			var d=sqrt(eu*eu+ev*ev)
			if d>=r:continue
			if d>.0001:
				eu*=(r-d)/d
				ev*=(r-d)/d
			elif q[2]-absf(u)<q[3]-absf(v):eu=(q[2]-absf(u)+r)*(1.0 if u>=0.0 else -1.0)
			else:ev=(q[3]-absf(v)+r)*(1.0 if v>=0.0 else -1.0)
			p.x+=eu*q[4]-ev*q[5]
			p.z+=eu*q[5]+ev*q[4]
			moved=true
		if not moved:break
	return p

# El marco de una hoja, en una sola malla compartida por todas las puertas.
var frames={}
func leaf_frame(h,a):
	if frames.has(a):return frames[a]
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var bars=[[Vector3(-a*.36,1.02,.05),Vector3(.04,.3,.04)]]
	for edge in [-1,1]:bars.append([Vector3(edge*.5,h/2,0),Vector3(.05,h-.04,.05)])
	for level in [.06,.95,h-.04]:bars.append([Vector3(0,level,0),Vector3(1.05,.06,.05)])
	for bar in bars:
		var cube=BoxMesh.new()
		cube.size=bar[1]
		st.append_from(cube,0,Transform3D(Basis.IDENTITY,bar[0]))
	st.set_material(frame)
	frames[a]=st.commit()
	return frames[a]

func glaze():
	if not glass:
		glass=StandardMaterial3D.new()
		glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		glass.albedo_color=Color(0.72,0.9,0.95,0.28)
		glass.roughness=.08
		frame=gem.material.duplicate()
		var tone=Color("b7c4c8")
		frame.set_shader_parameter("tinte",Vector3(tone.r,tone.g,tone.b))

func pane(parent,material,pos,size):
	var m=MeshInstance3D.new()
	var mesh=BoxMesh.new()
	mesh.size=size
	mesh.material=material
	m.mesh=mesh
	if material==glass:m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(m)
	m.position=pos

# Quien recorre la planta (nulo en la vista de siempre): las puertas también se le abren.
var walker=null
# Puertas que acaban de empezar a abrirse.
var creaks=[]
# Empujón de quien está demasiado cerca. Si se va derecho hacia alguien, se le rodea por el lado más corto.
func crowd(at,going=Vector3.ZERO):
	var push=Vector3.ZERO
	var there=actors.values().map(func(a):return a.root.position)
	if strollers:there.append_array(strollers.places())
	for spot in there:
		var d=at-spot
		d.y=0
		var far=d.length()
		if far>=1.1 or far<.01:continue
		push+=d/far*maxf(0.0,.95-far)*7.0
		if going.dot(d)<0.0:
			var side=going.normalized().cross(Vector3.UP)
			push+=side*(-1.0 if side.dot(d)<-.02 else 1.0)*(1.1-far)*8.0
	return push
# A pie, el personal que no está ocupado mira a quien se le acerca y saluda.
func gaze(delta,still):
	if walker==null:return
	for id in actors:
		var a=actors[id]
		var at=a.root.position
		var d=Vector3(walker.x-at.x,0,walker.y-at.z)
		var far=d.length()
		# Tan cerca, la cámara estaría dentro de su cabeza.
		a.root.visible=far>.6
		var turn=angle_difference(a.root.rotation.y,atan2(d.x,d.z))
		var free=a.pose in ["stand","walk"]
		var want=clampf(turn,-1.05,1.05) if free and far<4.8 and absf(turn)<1.9 else 0.0
		a.look=lerpf(a.look,want,1.0 if still else 1-exp(-delta*5.0))
		a.head.rotation.y=clampf(a.head.rotation.y+a.look,-1.2,1.2)
		a.mask.rotation.y=a.head.rotation.y
		a.hello-=delta
		if a.pose=="stand" and far<3.0 and absf(turn)<1.0 and a.hello<-25.0:a.hello=1.6
		if a.hello>0.0 and a.pose=="stand" and not still:
			var up=smoothstep(0.0,.3,a.hello)*smoothstep(1.6,1.3,a.hello)
			a.rig.set_bone_pose_rotation(2,Quaternion.from_euler(Vector3(-.12,0,.12)).slerp(Quaternion.from_euler(Vector3(-2.5,0,.5)),up))
			a.rig.set_bone_pose_rotation(3,Quaternion.from_euler(Vector3(-.16,0,0)).slerp(Quaternion.from_euler(Vector3(-.35,0,.42*sin(a.hello*13.0))),up))
func move_doors(delta):
	for door in doors:
		var near=walker!=null and walker.distance_to(door.at)<2.5
		for id in actors:
			var at=actors[id].root.position
			if Vector2(at.x,at.z).distance_to(door.at)<1.9:near=true
		if near and door.open==0.0 and walker!=null:creaks.append(Vector3(door.at.x,0,door.at.y))
		door.open=move_toward(door.open,1.0 if near else 0.0,delta*2.5)
		for leaf in door.leaves:
			leaf[0].position.x=leaf[1]+leaf[2]*door.open*.92

func overbed_table(x,z,orientation):
	box("d9b48a",x,1.3,z,1.55,.06,.5)
	box("8fa0a8",x+orientation*.86,.68,z,.07,1.28,.07)
	box("8fa0a8",x+orientation*.55,.07,z,.7,.07,.34)
	box("8fd0d6",x-.3,1.42,z,.14,.2,.14)
	box(MILK,x+.18,1.36,z,.36,.07,.26)

# Mesilla con teléfono. Devuelve dónde se tocan el tirador y el auricular; `near` es el lado de la cama.
func nightstand(x,z,sc,turn,near):
	static_model("Mesilla",x,.018,z,sc,turn)
	var top=.018+.654*sc
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)*sc
	var at=Vector3(x,top,z)+out*.14
	box(NAVY,at.x,top+.025,at.z,.27,.05,.17,turn)
	box(INK,at.x,top+.075,at.z,.29,.045,.06,turn)
	return {"locker":Vector3(x+near*.24*sc,top+.02,z)+out*.2,"phone":at+Vector3.UP*.1}
# Sillón. Devuelve el reposabrazos que queda hacia los pies de la cama.
func armchair(x,z,sc,turn,dir):
	static_model("Sillon",x,0,z,sc,turn)
	return Vector3(x+sin(turn)*.12*sc,.485*sc,z+dir*.18*sc)

func room_extras(s,r):
	var left=(r.x-.5)*T+.12
	var right=(r.x+r.w+.5)*T-.12
	var bottom=(r.y+r.h+.5)*T-.12
	var door_south=s.tiles[r.y+r.h][r.x+1]=="door"
	# Zona de trabajo clínico en la pared izquierda.
	counter(left+.34,(r.y+2.58)*T)
	# Silla de visitas y armario en la pared derecha.
	var seat=armchair(right-.5,(r.y+1.62)*T,1.6,-PI/2,1)
	shade(right-.5,(r.y+1.62)*T,1.5,1.3)
	box(OAK,right-.34,.82,bottom-.8,.62,1.64,1.1)
	for a in [-1,1]:
		box(MILK,right-.66,.82,bottom-.8+a*.27,.04,1.5,.5)
		box(NAVY,right-.69,.9,bottom-.8+a*.06,.03,.26,.04)
	shade(right-.34,bottom-.8,1.0,1.5)
	# Marca de la zona de la cama.
	var cx=(r.x+.5)*T
	var far=(r.y+1.82)*T
	box("e6c36a",cx,.014,far,2.5,.008,.07)
	for a in [-1,1]:
		box("e6c36a",cx+a*1.25,.014,(r.y+.95)*T,.07,.008,far-(r.y+.08)*T)
	if door_south:
		static_model("Residuos",(r.x+2.62)*T,0,bottom-.3,1.0,PI)
	return seat

func counter(x,z):
	box("46707c",x,.46,z,.62,.92,2.1)
	box("d9b48a",x,.95,z,.7,.07,2.18)
	for k in 3:
		box(MILK,x+.32,.46,z-.7+k*.7,.03,.72,.6)
		box(NAVY,x+.34,.68,z-.7+k*.7,.03,.04,.24)
	box(INK,x-.12,1.33,z-.45,.07,.46,.68)
	box("7fd8c9",x-.08,1.33,z-.45,.012,.38,.6)
	box(INK,x-.12,1.05,z-.45,.07,.14,.07)
	box(MILK,x+.16,1.0,z-.45,.22,.03,.5)
	for k in 3:
		box(["8fb8e8","e8a0c0","9fd6a8"][k],x,1.09,z+.28+k*.25,.3,.2,.2)
	box("46707c",x+.82,.52,z-.45,.46,.09,.46)
	box("8fa0a8",x+.82,.27,z-.45,.08,.46,.08)
	box(INK,x+.82,.04,z-.45,.4,.06,.4)
	shade(x,z,1.2,2.6)

func rack(x,z,len,seed_value):
	for a in [-1,1]:
		for c in [-1,1]:
			box("9aa9ae",x+a*(len/2),.9,z+c*.3,.07,1.8,.07)
	for level in 3:
		var y=.32+level*.66
		box("c3ced2",x,y,z,len+.08,.05,.66)
		for k in int(len/.56):
			if (k+level+seed_value)%5==0:continue
			var h=.26+.07*((k*3+seed_value)%3)
			box(["d9a96a","8fb8e8","f4f3e8","9fd6a8","e0917a"][(k*2+level+seed_value)%5],x-len/2+.34+k*.56,y+h/2+.02,z,.44,h,.48)
	shade(x,z,len+.6,1.2)

func storeroom(r):
	var left=(r.x-.5)*T+.12
	var right=(r.x+r.w+.5)*T-.12
	var bottom=(r.y+r.h+.5)*T-.12
	var width=right-left
	for k in 3:
		rack(left+width*(.19+.31*k),bottom-.45,width*.24,k)
	for k in 2:
		rack(left+width*(.4+.3*k),(r.y+1.55)*T,width*.2,k+3)
	# Carros, ropa limpia y cajas de suministros.
	for k in 3:
		static_model("Carro",right-1.0-k*1.15,0,(r.y+.35)*T,1.35)
	# Los contenedores de residuos, cada uno de su color, con su tapa y su pedal.
	for k in 3:
		var bx=left+.75+k*.8
		var bz=bottom-1.9
		box(["5c6b70","c9413d","7b5ea7"][k],bx,.38,bz,.66,.76,.62)
		box(INK,bx,.79,bz,.72,.08,.68)
		box("f4f3e8",bx,.5,bz+.32,.3,.3,.02)
		if k==1:bins.append(Vector3(bx,.4,bz))
	shade(left+1.55,bottom-1.9,2.8,1.2)
	for k in 2:
		var lx=left+1.0+k*1.25
		box("5f86a8",lx,.62,(r.y+1.5)*T,.95,.8,.75)
		box(MILK,lx,1.1,(r.y+1.5)*T,.8,.2,.62)
		for a in [-1,1]:box(INK,lx+a*.36,.12,(r.y+1.5)*T,.14,.22,.14)
	for k in 5:
		box("c99a62",right-.55,.24+.46*(k%3),(r.y+1.3)*T+(k/3)*.62,.62,.44,.56)
		box("a87b48",right-.55,.47+.46*(k%3),(r.y+1.3)*T+(k/3)*.62,.12,.012,.57)
	static_model("Estacion",left+.45,.02,(r.y+.95)*T,1.0,PI/2)

func cabinet(x,z,h,front=1):
	box(OAK,x,h/2,z,1.083,h,.707)
	for i in 3:
		box(MILK,x,h*(i+.5)/3,z+front*.36,1.032,h*.287,.059)
		box(NAVY,x,h*(i+.64)/3,z+front*.397,.329,.046,.039)

func coffee_station(x,z,i):
	if i%2==0:
		box(INK,x,1.448,z,1.57,.878,.937)
		box("abbcc2",x,1.65,z+.481,1.511,.33,.083)
		for a in [-1,1]:box(MILK,x+.37*a,1.172,z+.59,.222,.266,.221)
	else:
		for a in 4:
			box("f7c275",x-.66+a*.43,1.119,z,.352,.224,.343)

func amenities(s):
	var common=Comunes.new(self)
	if s.unit=="cafe":
		common.ground(s)
		# Comedor: mesas con sus sillas y gente comiendo.
		for i in range(2,int(s.tiles[0].size()/3.0)-1,2):
			var x=(i+.6)*T
			for z in [9.18*T,10.99*T]:
				box(OAK,x,.75,z,1.822,.095,1.62)
				box(INK,x,.39,z,.158,.78,.143)
				for k in [-1,1]:
					static_model("Sillon",x+k*1.38,0,z,1.547,-k*PI/2)
					static_model("Bandeja",x+.49*k,.803,z,1.16,-k*PI/2)
					if (i==4 and z<23) or (i==2 and z>23) or (i==8 and z<23):
						strollers.stay((x+k*1.3)/T,z/T,(i+k)%3==0,i*3+k,"coffee" if k==1 else "",-k*PI/2,.5)
					elif (i==2 or i==6) and z<23 or i==4 and z>23:
						extra(x+k*1.38,.118,z,"aux" if k==1 else "nurse",(i+k+1)%6,-k*PI/2,1.36)
						var guest=extra_people.back()
						for leg in guest.legs:
							leg.position.z=.246
						for a in [-1,1]:
							box("213748",x+1.192*k,.593,z+.133*a,.442,.137,.172)
						for a in 2:
							guest.rig.set_bone_pose_rotation(a*2,Quaternion(Vector3.RIGHT,-.87))
							guest.rig.set_bone_pose_rotation(a*2+1,Quaternion(Vector3.RIGHT,-.84))
				static_model("Planta",x,.796,z,.537)
				shade(x,z,4.7,3.966)
		# Urgencias: boxes con su biombo y control de enfermería.
		var w=s.tiles[0].size()
		var b=roundi(w*2/3.0)
		var first=b+2
		for i in 3:
			for side in [1,-1]:
				var x=(first+i*3.9)*T
				var face=wall_face(1) if side==1 else (11.5*T-.12)
				var z=face+side*1.95
				var turn=0.0 if side==1 else PI
				if side==-1:continue
				static_model("Cama",x,.031,z,1.6,turn)
				static_model("Monitor",x-side*1.13,.0,face+side*.75,1.24,turn)
				static_model("Bomba",x+side*1.12,.0,face+side*.8,1.5,turn)
				shade(x,z,3.0,3.9)
				static_model("Cabecero",x,.02,face+.095,1.2)
				if i<2:screen(x+1.95*T,face)
				static_model("Sillon",x+2.4,.01,face+1.9,1.5,-PI/2)
		var dx=(first+4.2)*T
		box(JADE,dx,.447,8.35*T,5.2,.894,1.2)
		box(OAK,dx,.918,8.35*T,5.3,.128,1.4)
		for k in 2:static_model("Puesto",dx-1.3+k*2.6,.095,8.35*T,1.6)
		shade(dx,8.35*T,6.4,2.6)
		for k in 3:static_model("Carro",(b+.5)*T+.9+k*1.2,.01,3.95*T,1.35)
		for p in [[dx-1.2,7.65,"nurse",2,0.0],[dx+1.5,7.65,"doctor",4,.2],[(first+4.6)*T,3.9,"aux",1,2.6]]:extra(p[0],.02,p[1]*T,p[2],p[3],p[4],1.6)
		for x in [20.6,22.6]:extra(x*T,.02,2.45*T,"nurse" if x<21 else "aux",3,0.0,1.6)
		for k in 3:extra((2.9+2*k)*T,.02,(1.31 if k%2==0 else 3.65)*T,"cleaner",k+1,0 if k%2==0 else PI,1.56)
		for n in 4:
			var gx=(1.61+n*2)*T
			box("ab6945",gx,.318,18.947,3.87,.635,.773)
			for k in 5:static_model("Planta",gx-1.42+.71*k,.577,18.947,1.419)
	elif s.unit=="cssd":common.central(s)
	else:common.basement(s)

func actor(info,index):
	var a=group(people,Vector3.ZERO,1.735)
	var role={"doctor":1,"nurse":0,"aux":2,"cleaner":3}.get(info.role,0)
	var body=group(a)
	var normal=model(body,"Torso"+str(role))
	var ppe=model(body,"Torso4")
	var head=model(body,"Cabeza"+str(index%6),Vector3(0,.955,0))
	var eyes=model(head,"Ojos"+str(index%6),Vector3(0,-.016,0))
	var mouth=model(head,"Boca",Vector3(0,-.142,.254))
	mouth.visible=false
	var mask=model(body,"Mascarilla",head.position)
	var rig=Skeleton3D.new()
	body.add_child(rig)
	var elbows=[]
	var arms=[]
	var legs=[]
	for k in [-1,1]:
		var joint=rig.get_bone_count()
		rig.add_bone("Hombro"+str(joint))
		rig.add_bone("Codo"+str(joint))
		rig.set_bone_parent(joint+1,joint)
		rig.set_bone_rest(joint,Transform3D(Basis.IDENTITY,Vector3(k*.209,.677,0)))
		rig.set_bone_rest(joint+1,Transform3D(Basis.IDENTITY,Vector3(0,-.149,0)))
		var arm=BoneAttachment3D.new()
		rig.add_child(arm)
		arm.bone_idx=joint
		var fore=BoneAttachment3D.new()
		rig.add_child(fore)
		fore.bone_idx=joint+1
		model(fore,"Mano"+str(index%6))
		model(fore,"Mano6")
		elbows.append(fore)
		model(arm,"Brazo"+str(role))
		model(arm,"Brazo4")
		arms.append(arm)
		legs.append(model(a,"Pierna",Vector3(k*.097,.355,0)))
	rig.reset_bone_poses()
	var sh=MeshInstance3D.new()
	sh.mesh=sheet
	sh.position.y=.024
	sh.scale=Vector3(1,.1,.79)
	a.add_child(sh)
	return {"rig":rig,"eyes":eyes,"mouth":mouth,"elbows":elbows,"root":a,"body":body,"head":head,"normal":normal,"ppe":ppe,"mask":mask,"legs":legs,"arms":arms,"pose":"stand","look":0.0,"hello":-30.0,"mix":1.0,"from":[],"lean":0.0,"turn":0.0,"mate":null}

# Desde la portada, la planta en la que se va a entrar se deja montada y vacía: al empezar solo falta la gente.
var prepared=false
func prepare(s):
	scene_data=s
	interior(s)
	prepared=true

func sync(s):
	scene_data=s
	var rebuilt=last!=s.unit or prepared
	if last!=s.unit:interior(s)
	prepared=false
	for info in s.beds:
		var rec=beds[info.id]
		var p=info.patient
		var occupied=p!=null and (p.surgery==null or p.surgery.status!="inOr")
		if occupied:
			var appearance=str((int(p.id.substr(1))+2)%6)
			rec.head.mesh=parts["Paciente"+appearance]
			rec.eyes.mesh=parts["Ojos"+appearance]
			rec.body.get_child(0).mesh=parts["Pijama"+appearance]
		rec.body.visible=occupied
		rec.cloth.visible=occupied or info.deceased
		rec.vent.visible=occupied and p.devices.mv
		rec.tube.visible=rec.vent.visible
		rec.via.visible=occupied and p.devices.cvc
		rec.line.visible=rec.via.visible
		rec.bag.visible=occupied and p.devices.urinary
		rec.cart.visible=occupied and p.precautions.contact
		# Un positivo nuevo en alguien que ya estaba ingresado: una onda señala la cama.
		var who=str(p.id) if p!=null else ""
		rec.info=p if occupied else null
		if not rebuilt and who!="" and rec.get("who","")==who and info.state in ["colonized","infected"] and not rec.get("state","") in ["colonized","infected",""]:
			ripple(rec.pos,Color("ff8a3d") if info.state=="colonized" else Color("f0443c"))
		rec.who=who
		rec.state=info.state
		rec.chips=info.chips
		paint(rec)
		var h=info.get("heat")
		rec.heat=h!=null
		if h:
			rec.plate.mesh.size=Vector2(h.w*T-.14,h.h*T-.14)
			rec.plate.position=Vector3((h.x+h.w/2.0)*T,.05,(h.y+h.h/2.0)*T)
			rec.plate.material_override=heat_material(h.color,info.state=="unknown")
		rec.plate.visible=heat_on and rec.heat
	if is_instance_valid(trolley):trolley.queue_free()
	trolley=null
	if s.transfer:
		elapsed=0
		trolley=group(people,Vector3.ZERO,1.31)
		model(trolley,"Cama")
		model(trolley,"Manta")
		var rec=beds[s.transfer.dest]
		trolley.add_child(rec.body.duplicate())
		rec.body.visible=false
		rec.cloth.visible=false
	var keep={}
	for i in s.staff.size():
		var info=s.staff[i]
		keep[info.id]=true
		if not actors.has(info.id):actors[info.id]=actor(info,i)
	for id in actors.keys():
		if not keep.has(id):
			actors[id].root.queue_free()
			actors.erase(id)
	if rebuilt:draw_clues()
	# En la web el reloj de los gestos no vuelve a empezar cada hora: daría un tirón.
	if not hosted:sync_time=0
	animate(0,false)

# Ondas en marcha: tres aros que crecen y se apagan. Con movimiento reducido no se dibujan.
var ripples=[]
func ripple(at,color):
	for k in 3:
		var r=MeshInstance3D.new()
		var t=TorusMesh.new()
		t.inner_radius=.93
		t.outer_radius=1.0
		t.rings=48
		t.ring_segments=4
		r.mesh=t
		r.material_override=flat_material(color)
		r.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		r.position=at+Vector3.UP*.12
		r.visible=false
		map_root.add_child(r)
		ripples.append([r,-.45*k])
func flow_ripples(delta,still):
	for w in ripples.duplicate():
		w[1]+=delta
		if still or w[1]>1.6 or not is_instance_valid(w[0]):
			if is_instance_valid(w[0]):w[0].queue_free()
			ripples.erase(w)
			continue
		var k=clampf(w[1]/1.6,0,1)
		w[0].visible=w[1]>0 and walker==null
		w[0].scale=Vector3.ONE*lerpf(1.0,4.6,1.0-pow(1.0-k,3))
		w[0].material_override.albedo_color.a=.9*(1.0-k)

var hosted=false
func follow_staff(staff):
	if not scene_data:return
	scene_data.staff=staff
	for i in staff.size():
		if not actors.has(staff[i].id):actors[staff[i].id]=actor(staff[i],i)
		mark_missed(staff[i])
		mark_crew(staff[i])

func animate_hosted(step,delta,still):
	hosted=true
	if not scene_data:return
	animate(step,still)
	flow_ripples(delta,still)
	gaze(delta,still)
	move_doors(1.0 if still else delta)

# ── Gestos ───────────────────────────────────────────────────────────────────
# Quien espera de pie hace algo cada pocos segundos: habla con quien tiene al lado, repasa la tablilla, se estira...
# El cansancio y la moral son los que ya enseña la interfaz.
const SLOT=5.2
const MORALE_LOW=40.0
const MORALE_HIGH=65.0
var mood=60.0
var hour=12.0
var social=0.0

# Con quién está cada uno: solo cuenta si los dos se tienen al lado.
func pair_up():
	var free=[]
	for id in actors:
		actors[id].mate=null
		if actors[id].pose=="stand":free.append(id)
	var near={}
	for id in free:
		var best=1.75*T
		for other in free:
			if other==id:continue
			var d=actors[id].root.position.distance_to(actors[other].root.position)
			if d<best:
				best=d
				near[id]=other
	for id in near:
		if near.get(near[id])==id:actors[id].mate=near[id]

# Sorteo de 0 a 99 que depende solo del texto. El resto de `hash()` no basta: textos seguidos dan números seguidos.
func roll(text):return absi(rand_from_seed(str(text).hash())[0])%100

func gesture_of(id,a,tired):
	var clock=sync_time+float(id.hash()%97)*.37
	var turn=int(clock/SLOT)
	var u=fmod(clock,SLOT)
	var fade=smoothstep(0.0,.45,u)*(1.0-smoothstep(SLOT-.9,SLOT-.4,u))
	var dice=roll(str(id)+str(turn))
	if a.mate!=null and actors.has(a.mate):
		# La conversación va por turnos, con el mismo reloj para los dos.
		var pair=[str(id),str(a.mate)]
		pair.sort()
		var beat=sync_time+float((pair[0]+pair[1]).hash()%89)*.41
		var round_=int(beat/SLOT)
		if roll(pair[0]+str(round_))<62:
			u=fmod(beat,SLOT)
			fade=smoothstep(0.0,.45,u)*(1.0-smoothstep(SLOT-.9,SLOT-.4,u))
			return ["talk" if (round_%2==0)==(pair[0]==str(id)) else "listen",fade,u]
	if tired:return ["yawn" if dice<34 else ("rest" if dice<60 else ""),fade,u]
	if dice<26:return ["read",fade,u]
	if dice<38:return ["watch",fade,u]
	if dice<48:return ["stretch",fade,u]
	if dice<60 and mood>=MORALE_HIGH:return ["cheer",fade,u]
	return ["",0.0,u]

# Brazo `side` (-1 o 1) en cada gesto: hombro y codo. Nadie se lleva la mano a la cara: aquí se enseña lo contrario.
func gesture_arm(kind,side,u):
	match kind:
		"talk":
			if side>0:return [Vector3(-.78+.16*sin(u*4.1),.1,.2+.12*sin(u*2.7)),-1.05+.34*sin(u*5.3)]
			return [Vector3(-.42+.1*sin(u*3.3),0,-.16),-.85+.16*sin(u*3.7)]
		"read":return [Vector3(-.62,-.32*side,-side*.05),-1.02]
		"watch":
			if side<0:return [Vector3(-.42,.45,.12),-1.12]
		"stretch":return [Vector3(-2.75,0,side*(.34+.08*sin(u*2.2))),-.18]
		"cheer":
			if side>0:return [Vector3(-1.55,0,.3),-1.15-.35*sin(u*9.0)]
	return null

func hold_board(a,on):
	if not a.has("board"):
		if not on:return
		a.board=model(a.body,"Portapapeles",Vector3(0,.55,.36),.86)
		a.board.rotation.x=.72
	a.board.visible=on

func animate(delta,still):
	if hosted:sync_time+=delta
	else:sync_time=8.0 if still else minf(8,sync_time+delta)
	var step=sync_time*8
	strollers.walker=walker
	strollers.animate(delta,still,hour)
	for j in extra_people.size():
		var a=extra_people[j]
		a.head.rotation.y=0 if still else .28*sin(sync_time*1.57+j)
		a.eyes.scale.y=1.0 if still else .06+.94*smoothstep(0,.1,abs(fmod(sync_time+j*.59,3.71)-1.66))
	social-=delta
	if social<=0.0:
		social=.35
		pair_up()
	var low_mood=1.0-smoothstep(MORALE_LOW-12.0,MORALE_LOW+8.0,mood)
	var ease=1.0 if still else 1-exp(-delta*7.0)
	for info in scene_data.staff:
		if not actors.has(info.id):continue
		var a=actors[info.id]
		var idx=mini(int(step),info.frames.size()-1)
		var f=info.frames[idx]
		var g=info.frames[mini(idx+1,info.frames.size()-1)]
		var frac=step-idx
		var pos=Vector3(lerpf(f[0],g[0],frac)*T,.04,lerpf(f[1],g[1],frac)*T)
		var tired=info.get("tired",false)
		# Hombros caídos: del todo si está cansado, un poco si el equipo está desanimado.
		var slump=maxf(1.0 if tired else 0.0,low_mood*.7)
		if a.pose!=f[2]:
			# De una postura a otra se pasa en un momento, sin saltos.
			a.from=[]
			for k in 4:a.from.append(a.rig.get_bone_pose_rotation(k))
			a.mix=0.0
		a.mix=1.0 if still else minf(1.0,a.mix+delta/.28)
		a.root.position=pos
		a.root.rotation.y=f[3]
		a.pose=f[2]
		var act=""
		var power=0.0
		var u=0.0
		var nod=0.0
		var side_look=0.0
		if f[2]=="stand":
			a.root.rotation.y+=.38*sin(info.id.hash()%37)
			if not still:
				var now=gesture_of(info.id,a,tired)
				act=now[0]
				power=now[1]
				u=now[2]
				side_look=.118*sin(sync_time*1.6+info.id.hash()%37)
		var facing=0.0
		if act in ["talk","listen"]:
			var to=actors[a.mate].root.position-pos
			facing=angle_difference(a.root.rotation.y,atan2(to.x,to.z))*power
			nod=.09*sin(u*(5.2 if act=="talk" else 3.4))*power
			side_look*=.3
		a.turn=lerpf(a.turn,facing,ease)
		# El cuerpo gira un poco y la cabeza pone el resto.
		a.root.rotation.y+=a.turn*.45
		a.head.rotation.y=clampf(side_look+a.turn*.55,-.95,.95) if f[2]=="stand" else 0.0
		a.mask.rotation.y=a.head.rotation.y
		var w=0.0 if still else sin(sync_time*8)
		var walking=f[2]=="walk"
		var gown=f[4]>.49
		a.normal.visible=not gown
		a.ppe.visible=gown
		a.mask.visible=gown
		var lean=.215 if f[2] in ["care","wipe"] else .075*slump
		if act=="stretch":lean-=.1*power
		a.lean=lerpf(a.lean,lean,ease)
		a.body.rotation.x=a.lean
		# De pie, el peso pasa despacio de una pierna a la otra; con el equipo animado, con más brío.
		var sway=0.0 if still or f[2]!="stand" else sin(sync_time*(1.05 if mood<MORALE_HIGH else 1.5)+info.id.hash()%29)
		a.body.rotation.z=.022*sway
		a.body.position.y=abs(w)*(.031-.014*slump) if walking else (abs(sin(u*4.5))*.03*power if act=="cheer" else 0.0)
		hold_board(a,act=="read" and power>.35)
		for i in 2:
			var side=i*2-1
			a.legs[i].rotation.x=side*w*.423 if walking else 0
			var arm=a.arms[i]
			arm.get_child(0).visible=not gown
			arm.get_child(1).visible=gown
			var fore=a.elbows[i]
			fore.get_child(0).visible=not gown
			fore.get_child(1).visible=gown
			var upper=Vector3(-.12-side*w*(.417-.17*slump) if walking else -.095,0,side*.116*(1.0-.5*slump))
			var bend=-.24 if walking else -.157
			match f[2]:
				"rub":
					upper=Vector3(-.85+w*.09*side,-.58*side,-side*.33)
					bend=-.92-side*w*.276
				"care","wipe","mop":
					upper=Vector3(-.88+w*side*.237,0,-side*.151)
					bend=-.48+.241*side*w
				"dress":
					upper=Vector3(-1.29+w*.47,-.282*side,-side*.22)
					bend=-.977-w*.34
			var shoulder=Quaternion.from_euler(upper)
			var elbow=Quaternion(Vector3.RIGHT,bend)
			var pose:Variant=gesture_arm(act,side,u)
			if pose:
				shoulder=shoulder.slerp(Quaternion.from_euler(pose[0]),power)
				elbow=elbow.slerp(Quaternion(Vector3.RIGHT,pose[1]),power)
			if a.mix<1.0 and a.from.size()==4:
				var k=smoothstep(0.0,1.0,a.mix)
				shoulder=a.from[i*2].slerp(shoulder,k)
				elbow=a.from[i*2+1].slerp(elbow,k)
			a.rig.set_bone_pose_rotation(i*2,shoulder)
			a.rig.set_bone_pose_rotation(i*2+1,elbow)
		var blink=abs(fmod(sync_time+float(info.id.hash()%61)*.046,3.52)-1.351)
		var lids=1.0-.42*slump
		if act=="yawn":lids*=1.0-.9*power
		elif act=="rest":lids*=1.0-.75*power
		a.eyes.scale.y=lids if still or delta==0 else maxf(.055,(smoothstep(0,.098,blink)*.945+.055)*lids)
		# La boca se abre a golpes desiguales al hablar, y del todo al bostezar.
		var open=0.0
		if act=="talk":open=power*absf(sin(u*8.3))*(.45+.35*sin(u*3.1))
		elif act=="yawn":open=1.5*smoothstep(.35,1.0,power)
		a.mouth.visible=open>.12 and not gown
		if a.mouth.visible:a.mouth.scale=Vector3(1.0-.16*open,maxf(.2,open),1)
		var tilt=-.158 if f[2] in ["care","rub","wipe"] else .1*slump+nod
		match act:
			"read","watch":tilt+=.2*power
			"stretch":tilt-=.22*power
			"yawn":tilt-=.2*power
			"rest":tilt+=.14*power
		a.head.rotation.x=tilt
		a.mask.rotation.x=a.head.rotation.x
	if not hosted:move_doors(1.0 if still or delta==0 else delta)
	patients(delta,still)

# ── Pacientes ────────────────────────────────────────────────────────────────
# De día, casi todos están despiertos y miran a quien se acerca. Duermen de noche; también los ventilados, los que
# empeoran (se les ve menos reactivos) y, a ratos, cualquiera. Todo sale de lo que se ve en la planta.
func patients(delta,still):
	for id in beds:
		var b=beds[id]
		var seed_=id.hash()%89
		var p=b.get("info")
		var worse=p!=null and p.get("deteriorating",false)
		var pace=2.17*(1.9 if worse else 1.0)
		b.cloth.scale.y=1.0 if still else 1.0+sin(sync_time*pace+seed_)*(.02 if worse else .012)
		if p==null:continue
		var nap=roll(str(p.id)+str(int(hour/2.0)))<24
		var awake=hour>=7.5 and hour<22.0 and not worse and not p.devices.mv and not nap
		b.eyes.visible=awake
		b.lids.visible=not awake
		var want=0.0
		if awake:
			# A quien tenga más cerca; si no hay nadie, a ratos mira a un lado y a otro.
			var best=2.6*T
			var who:Variant=null
			for k in actors:
				var at=actors[k].root.position
				var d=at.distance_to(b.pos)
				if d<best:
					best=d
					who=at
			if walker!=null and Vector3(walker.x,0,walker.y).distance_to(b.pos)<best:who=Vector3(walker.x,0,walker.y)
			if who!=null:
				var to=b.head.get_parent().global_transform.affine_inverse()*who
				want=clampf(to.x-b.head.position.x,-1.0,1.0)*.85
			elif not still:want=.55*sin(floorf(sync_time/4.3+seed_*.37)*2.4+seed_)
			var blink=abs(fmod(sync_time+seed_*.11,4.1)-1.7)
			b.eyes.scale.y=1.0 if still or delta==0 else smoothstep(0,.1,blink)*.94+.06
		elif worse and not still:want=.3*sin(sync_time*1.3+seed_)
		elif not still:want=.42*sin(floorf(sync_time/23.0+seed_*.19)*1.9+seed_)
		# Con el tubo puesto, la cabeza no se mueve.
		if p.devices.mv:want=0.0
		b.gaze=lerpf(b.get("gaze",0.0),want,1.0 if still else 1-exp(-delta*(2.6 if awake else 1.1)))
		b.head.basis=(Basis(Vector3.RIGHT,-1.17)*Basis(Vector3.UP,b.gaze)).scaled(Vector3.ONE*.835)
		b.body.rotation.z=b.gaze*-.07

var trolley
var elapsed=0.0
func transport(dt,still):
	if not scene_data or not scene_data.transfer or not is_instance_valid(trolley):return
	var move=scene_data.transfer
	elapsed+=dt
	var path=move.path
	var f=elapsed*(path.size()-1)/4.5
	if f>=path.size()-1 or still:
		beds[move.dest].body.visible=true
		beds[move.dest].cloth.visible=true
		trolley.queue_free()
		trolley=null
		return
	var i=int(f)
	var start=Vector3(path[i].x+.5,0,path[i].y+.5)*T
	var finish_pos=Vector3(path[i+1].x+.5,0,path[i+1].y+.5)*T
	trolley.position=start.lerp(finish_pos,f-i)
	trolley.rotation.y=atan2(finish_pos.x-start.x,finish_pos.z-start.z)

var extra_people=[]

# ── Luz de la maqueta ────────────────────────────────────────────────────────
# Lo que de noche o de día ilumina cada rincón, pintado una vez sobre el plano (ver maqueta.gdshaderinc).
const GRAIN=8
# De día el sol entra por la fachada sur, del mismo lado que las sombras (`inner_sun` en hospital.gd) pero más tendido.
const SLANT=Vector2(.75,-1.2)
func paint_light(s):
	var cols=s.tiles[0].size()
	var rows=s.tiles.size()
	var walls=Image.create_empty(cols*GRAIN,rows*GRAIN,false,Image.FORMAT_RGBAH)
	walls.fill(Color.WHITE)
	var half=GRAIN/2
	for j in rows:
		for i in cols:
			if s.tiles[j][i]!="wall":continue
			var c=Vector2i(i*GRAIN+half,j*GRAIN+half)
			if solid(s,i-1,j):walls.fill_rect(Rect2i(c.x-half,c.y-1,half,2),Color.BLACK)
			if solid(s,i+1,j):walls.fill_rect(Rect2i(c.x,c.y-1,half,2),Color.BLACK)
			if solid(s,i,j-1):walls.fill_rect(Rect2i(c.x-1,c.y-half,2,half),Color.BLACK)
			if solid(s,i,j+1):walls.fill_rect(Rect2i(c.x-1,c.y,2,half),Color.BLACK)
	for k in [2,1]:walls.resize(cols*GRAIN/4*k,rows*GRAIN/4*k,Image.INTERPOLATE_BILINEAR)
	walls.resize(cols*GRAIN,rows*GRAIN,Image.INTERPOLATE_BILINEAR)
	var lamp=PackedFloat32Array()
	lamp.resize(cols*GRAIN*rows*GRAIN)
	var sun=lamp.duplicate()
	var heads={}
	for b in s.layout:
		if b.headDown:heads[b.x]=true
		glow_at(s,lamp,cols,Vector2(b.x+.5,b.y+(.75 if b.headDown else .25)),1.55,1.0)
	for j in rows:
		for i in cols:
			var tile=s.tiles[j][i]
			if tile=="nurse":glow_at(s,lamp,cols,Vector2(i+.5,j+.5),2.3,.34)
			elif tile=="door":
				# Una luz de paso a cada lado de la puerta.
				glow_at(s,lamp,cols,Vector2(i+.5,j-.4),1.0,.3)
				glow_at(s,lamp,cols,Vector2(i+.5,j+1.4),1.0,.3)
	for i in range(1,cols-1):
		var r=room_of(s,i,rows-2)
		if r==null or r.kind in ["support","operating"] or s.tiles[rows-2][i] in ["wall","sink"] or heads.has(i):continue
		# Dos hojas por ventana, entre el alféizar y el dintel.
		for py in range(int((rows-2.2)*GRAIN),int((rows-.5)*GRAIN)):
			var up=((rows-.5)-(py+.5)/GRAIN)*T/-SLANT.y
			var fade=smoothstep(.8,1.05,up)*(1.0-smoothstep(2.4,2.7,up))
			if fade<=0:continue
			for px in range(i*GRAIN,(i+4)*GRAIN):
				var u=absf((px+.5)/GRAIN-(i+.5)-up*SLANT.x/T)*T
				if u>1.1 or px>=cols*GRAIN or room_of(s,int(px/GRAIN),rows-2)!=r:continue
				var n=py*cols*GRAIN+px
				sun[n]=maxf(sun[n],fade*(1.0-smoothstep(.72,.98,u))*smoothstep(.0,.14,u))
	var img=Image.create_empty(cols*GRAIN,rows*GRAIN,false,Image.FORMAT_RGBA8)
	for y in rows*GRAIN:
		for x in cols*GRAIN:
			var n=y*cols*GRAIN+x
			img.set_pixel(x,y,Color(walls.get_pixel(x,y).r,1.0-exp(-lamp[n]*1.25),sun[n]))
	var map=ImageTexture.create_from_image(img)
	for m in materials()+(mock.own() if mock else []):
		m.set_shader_parameter("mapa",map)
		m.set_shader_parameter("extension",map_size)

func room_of(s,i,j):
	for r in s.rooms:
		var q=r.rect
		if i>=q.x and i<q.x+q.w and j>=q.y and j<q.y+q.h:return r
	return null

# Una lámpara: no atraviesa las paredes de su sala.
func glow_at(s,into,cols,at,reach,power):
	var r=room_of(s,int(at.x),int(at.y))
	if r==null:return
	var q=r.rect
	var wide=cols*GRAIN
	for y in range(maxi(int((q.y-.5)*GRAIN),int((at.y-reach*2)*GRAIN)),mini(int((q.y+q.h+.5)*GRAIN),int((at.y+reach*2)*GRAIN))):
		for x in range(maxi(int((q.x-.5)*GRAIN),int((at.x-reach*2)*GRAIN)),mini(int((q.x+q.w+.5)*GRAIN),int((at.x+reach*2)*GRAIN))):
			var d=Vector2((x+.5)/GRAIN,(y+.5)/GRAIN).distance_to(at)/reach
			into[y*wide+x]+=power*exp(-d*d*1.7)*(1.0-smoothstep(1.5,2.0,d))

# `night` de 0 a 1. Con `on` a falso (la calle), los modelos vuelven a su luz de siempre.
func ambience(on,night):
	for m in materials()+(mock.own() if mock else []):
		m.set_shader_parameter("maqueta",1.0 if on else 0.0)
		m.set_shader_parameter("nocturno",night)

func extra(x,y,z,kind,index,ang,sc):
	var a=actor({"role":kind},index)
	a.root.position=Vector3(x,y,z)
	a.root.scale=Vector3.ONE*sc
	a.root.rotation.y=ang
	a.mask.hide()
	a.ppe.hide()
	a.head.rotation.x=-.14
	for k in 2:
		a.arms[k].get_child(1).hide()
		a.elbows[k].get_child(1).hide()
		a.rig.set_bone_pose_rotation(k*2,Quaternion(Vector3.RIGHT,-.39))
		a.rig.set_bone_pose_rotation(k*2+1,Quaternion(Vector3.RIGHT,-.77))
	extra_people.append(a)

# ── Capas de información ─────────────────────────────────────────────────────
func chip():
	var s=Sprite3D.new()
	s.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	s.no_depth_test=true
	s.shaded=false
	s.render_priority=20
	s.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	s.visible=false
	map_root.add_child(s)
	return s

func set_icons(images):
	if not icons.is_empty():return
	for k in images:
		var img=Image.new()
		img.load_png_from_buffer(Marshalls.base64_to_raw(images[k]))
		img.generate_mipmaps()
		icons[k]=ImageTexture.create_from_image(img)
	for id in beds:paint(beds[id])

func paint(rec):
	var c=rec.get("chips",{"main":null,"corner":null})
	rec.badge.texture=icons.get(c.main) if c.main else null
	rec.corner.texture=icons.get(c.corner) if c.corner else null
	rec.badge.visible=rec.badge.texture!=null
	rec.corner.visible=rec.corner.texture!=null

# `unit` es el alto en el mundo de un píxel de pantalla a una unidad de distancia.
# A oscuras con la linterna, las chapas se apagan.
var dark=false
func place_chips(cam,unit,still,chosen=""):
	var right=cam.global_transform.basis.x
	var up=cam.global_transform.basis.y
	var bob=0.0 if still else sin(Time.get_ticks_msec()/420.0)*.06
	for id in beds:
		var rec=beds[id]
		var dist=cam.global_position.distance_to(rec.pos)
		var c=rec.get("chips",{"loud":false,"main":null,"corner":null})
		# Lo que no pide nada se queda pequeño y quieto, salvo en la cama elegida.
		var loud=c.loud or id==chosen
		var big=clampf(34.0*unit*dist,.6,2.4) if walker==null else clampf(30.0*unit*dist,.2,.62)
		if not loud:big*=.5 if walker==null else .8
		var act=c.main=="act" or c.corner=="act"
		if act and not still:big*=1.0+.07*maxf(0.0,sin(Time.get_ticks_msec()/260.0))
		var lift=bob if loud else 0.0
		rec.badge.visible=rec.badge.texture!=null and not dark
		rec.corner.visible=rec.corner.texture!=null and not dark
		rec.badge.pixel_size=big/160.0
		rec.badge.position=rec.pos+Vector3(0,(1.5 if loud else 1.1)+big/2+lift,0)+right*maxf(.95,big*.7) if walker==null else rec.pos+Vector3(0,1.82+big/2+lift*.4,-.7*rec.sign_dir)
		rec.corner.pixel_size=big*.58/160.0
		rec.corner.position=rec.badge.position+(right+up)*big*.4
	for id in actors:
		var a=actors[id]
		var dist=cam.global_position.distance_to(a.root.position)
		var big=clampf(28.0*unit*dist,.5,1.8) if walker==null else clampf(26.0*unit*dist,.13,.34)
		# La chapa va en las coordenadas de la figura, que es 1,735 veces mayor; a pie, justo encima de la cabeza.
		var over=2.1 if walker==null else 1.29+big/3.47+bob*.2
		if a.has("missed") and a.missed.visible:
			a.missed.pixel_size=big/160.0
			a.missed.position.y=over
		if a.has("tag") and a.tag.visible:
			a.tag.pixel_size=big/160.0
			a.tag.position.y=over+(.3 if walker==null else big/1.735) if a.has("missed") and a.missed.visible else over

# A pie, a quién se mira (aro amarillo) y, desde cualquier vista, a quién se está acompañando (aro verde y chapa).
var crew_aim=""
func crew_ring(a,name,color):
	if not a.has(name):
		var r=MeshInstance3D.new()
		var t=TorusMesh.new()
		t.inner_radius=.25
		t.outer_radius=.31
		t.rings=40
		t.ring_segments=6
		r.mesh=t
		r.material_override=flat_material(Color(color),false)
		r.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		r.position.y=.012
		a.root.add_child(r)
		a[name]=r
	return a[name]
func mark_crew(info):
	var a=actors[info.id]
	var watched=info.get("watched",false)
	var aimed=crew_aim==str(info.id) and not watched
	if aimed or a.has("aimed"):crew_ring(a,"aimed","f9bb49").visible=aimed
	if not watched and not a.has("with"):return
	crew_ring(a,"with","46e0a4").visible=watched
	if not a.has("tag") and icons.has("watched"):
		a.tag=chip()
		a.tag.reparent(a.root,false)
		a.tag.texture=icons.watched
	if a.has("tag"):a.tag.visible=watched
func mark_missed(info):
	var a=actors[info.id]
	var missed=info.get("missed",false)
	if not a.has("missed"):
		if not missed or not icons.has("missed"):return
		var s=chip()
		s.reparent(a.root,false)
		s.texture=icons.missed
		s.position=Vector3(0,2.1,0)
		a.missed=s
	a.missed.visible=missed

func flat_material(color,through=true):
	var m=StandardMaterial3D.new()
	m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color=color
	m.no_depth_test=through
	m.disable_fog=true
	if through:m.render_priority=8
	return m

# «Sin cribar» se distingue por el rayado, no solo por el color.
func heat_material(color,hatched):
	var m=flat_material(Color(Color(color),.8 if hatched else .6),false)
	if hatched:
		if not hatch:
			var img=Image.create_empty(64,64,true,Image.FORMAT_RGBA8)
			for i in 64:
				for j in 64:img.set_pixel(i,j,Color(1,1,1,1.0 if (i+j)%16<6 else .35))
			img.generate_mipmaps()
			hatch=ImageTexture.create_from_image(img)
		m.albedo_texture=hatch
		m.uv1_scale=Vector3(3,3,1)
	return m

func set_heat(on):
	heat_on=on
	for id in beds:beds[id].plate.visible=on and beds[id].heat

func set_clues(msg):
	clues=msg if msg.on else null
	draw_clues()

func draw_clues():
	if is_instance_valid(clue_nodes):clue_nodes.free()
	dashes.clear()
	if clues==null or not is_instance_valid(map_root):return
	clue_nodes=group(map_root)
	var colors=clues.colors
	for id in clues.positives:
		if beds.has(id):beam(beds[id].pos,Color(colors.positive))
	var most=1.0
	for l in clues.links:most=maxf(most,l.count)
	for l in clues.links:arc(l.a,l.b,.07+.13*l.count/most,.7,Color(colors.contact),true)
	for c in clues.clusters:
		for i in range(1,c.beds.size()):arc(c.beds[i-1],c.beds[i],.13,2.1,Color(colors.clone),false)
		for id in c.beds:
			if not beds.has(id):continue
			var lab=Label3D.new()
			lab.text=c.label
			lab.font_size=96
			lab.pixel_size=.016
			lab.outline_size=52
			lab.outline_modulate=Color(colors.clone)
			lab.modulate=Color("2e2b45")
			lab.billboard=BaseMaterial3D.BILLBOARD_ENABLED
			lab.no_depth_test=true
			lab.render_priority=30
			lab.outline_render_priority=29
			lab.position=beds[id].pos+Vector3(0,4.3,0)
			clue_nodes.add_child(lab)
	for i in range(1,clues.route.size()):
		var p=clues.route[i-1]
		var q=clues.route[i]
		if beds.has(p) and beds.has(q):
			tube(beds[p].pos+Vector3.UP*.2,(beds[p].pos+beds[q].pos)/2+Vector3.UP*.2,beds[q].pos+Vector3.UP*.2,.15,Color(colors.route),true)

func arc(a,b,radius,lift,color,dashed):
	if not beds.has(a) or not beds.has(b):return
	var p=beds[a].pos+Vector3.UP*1.3
	var q=beds[b].pos+Vector3.UP*1.3
	tube(p,p.lerp(q,.5)+Vector3.UP*(lift+p.distance_to(q)*.22),q,radius,color,dashed)

func tube(p,mid,q,radius,color,dashed):
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings=[]
	var run=0.0
	var prev=p
	for i in 29:
		var t=i/28.0
		var at=p.lerp(mid,t).lerp(mid.lerp(q,t),t)
		var ahead=(mid-p).lerp(q-mid,t).normalized()
		var side=ahead.cross(Vector3.UP if absf(ahead.y)<.99 else Vector3.RIGHT).normalized()
		var up=side.cross(ahead)
		run+=prev.distance_to(at)
		prev=at
		var ring=[]
		for k in 7:ring.append([at+(side*cos(k*TAU/6)+up*sin(k*TAU/6))*radius,Vector2(run/1.1,0)])
		rings.append(ring)
	for i in 28:
		for k in 6:
			for v in [rings[i][k],rings[i+1][k],rings[i+1][k+1],rings[i][k],rings[i+1][k+1],rings[i][k+1]]:
				st.set_uv(v[1])
				st.add_vertex(v[0])
	var m=flat_material(color)
	m.cull_mode=BaseMaterial3D.CULL_BACK
	if dashed:
		var img=Image.create_empty(64,4,false,Image.FORMAT_RGBA8)
		for i in 64:
			for j in 4:img.set_pixel(i,j,Color(1,1,1,1.0 if i>=6 and i<42 else .16))
		m.albedo_texture=ImageTexture.create_from_image(img)
		dashes.append(m)
	var mi=MeshInstance3D.new()
	mi.mesh=st.commit()
	mi.material_override=m
	clue_nodes.add_child(mi)

# Haz de luz que se desvanece hacia arriba sobre cada positivo conocido.
func beam(at,color):
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for k in 20:
		var a=Vector3(cos(k*TAU/20),0,sin(k*TAU/20))
		var b=Vector3(cos((k+1)*TAU/20),0,sin((k+1)*TAU/20))
		var low=[a*1.3,b*1.3]
		var high=[a*1.05+Vector3.UP*6.5,b*1.05+Vector3.UP*6.5]
		for v in [[low[0],.5],[low[1],.5],[high[1],0.0],[low[0],.5],[high[1],0.0],[high[0],0.0]]:
			st.set_color(Color(color,v[1]))
			st.add_vertex(v[0])
	var m=flat_material(Color.WHITE)
	m.vertex_color_use_as_albedo=true
	m.vertex_color_is_srgb=true
	m.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
	m.cull_mode=BaseMaterial3D.CULL_DISABLED
	var mi=MeshInstance3D.new()
	mi.mesh=st.commit()
	mi.material_override=m
	mi.position=at
	clue_nodes.add_child(mi)

func flow_clues(delta,still):
	if still:return
	overlay_time+=delta
	for m in dashes:m.uv1_offset.x=-overlay_time*.9

# ── Recorrido a pie ──────────────────────────────────────────────────────────
func tile_at(p):return Vector2i(int(floor(p.x/T)),int(floor(p.z/T)))
# El grifo de la misma sala que esa cama o, si no lo hay, el más cercano.
func tap_near(id):
	var from=beds[id].pos
	var mine=shell.room_at.get(tile_at(from),-1)
	var best=null
	var least=INF
	for j in scene_data.tiles.size():
		for i in scene_data.tiles[j].size():
			if str(scene_data.tiles[j][i])!="sink":continue
			var face=wall_face(j)
			var at=Vector3((i+.5)*T,1.3,face+(.55 if last=="uci-kpc" and j==1 else .35))
			var far=at.distance_to(from)+(0.0 if shell.room_at.get(Vector2i(i,j),-2)==mine else 100.0)
			if far<least:
				least=far
				best=at
	return best
# La hoja de la puerta de su sala: [nodo, x cerrada, lado].
func leaf_near(id):
	var from=beds[id].pos
	var mine=shell.room_at.get(tile_at(from),-1)
	var best=null
	var least=INF
	for door in doors:
		var c=Vector2i(int(floor(door.at.x/T)),int(floor(door.at.y/T)))
		var here=shell.room_at.get(c+Vector2i(0,-1),-2)==mine or shell.room_at.get(c+Vector2i(0,1),-2)==mine
		var far=door.at.distance_to(Vector2(from.x,from.z))+(0.0 if here else 100.0)
		if far<least:
			least=far
			best=door.leaves[0] if from.x<door.at.x else door.leaves[1]
	return best
const Shell=preload("res://recorrido.gd")
var shell
func need_shell():
	if shell:return shell
	shell=Shell.new()
	shell.visible=false
	add_child(shell)
	shell.setup(self)
	give_sheets(shell)
	return shell
# Lo mismo que se ve a pie, para la vista de planta.
var mock
func model_walls(s,common):
	if common and last!="cafe":
		if mock:mock.visible=false
		return
	if not mock:
		mock=Shell.new()
		mock.cut=true
		add_child(mock)
		mock.setup(self)
		give_sheets(mock)
	if common:mock.facade(s)
	else:mock.build(s)
	mock.visible=true
# La lámina de rótulos y la pizarra, que manda la web, son las mismas en las dos vistas.
var sheets={}
func hang_sheet(msg):
	sheets[msg.type]=[msg.get("map"),Shell.picture(msg.image)]
	for one in [shell,mock]:
		if one:give_sheets(one)
func give_sheets(one):
	if sheets.has("signs"):one.set_signs(sheets.signs[0],sheets.signs[1])
	if sheets.has("board"):one.set_board(sheets.board[1])
func roam(on):
	if on:
		need_shell()
		if shell.s==null or shell.s.unit!=scene_data.unit:
			shell.build(scene_data)
			gather(shell.walls)
	elif not shell:return
	shell.visible=on
	low.visible=not on
	if mock:mock.visible=not on
	walker=null
	creaks.clear()
	for id in actors:actors[id].root.visible=true
	shell.tune("andar",1.0 if on else 0.0)
	# Las hojas crecen hasta el dintel de las puertas altas.
	for door in doors:
		for leaf in door.leaves:leaf[0].scale.y=shell.DOOR/LEAF if on else 1.0
	for id in beds:
		for k in ["badge","corner"]:beds[id][k].no_depth_test=not on
