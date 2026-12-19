extends Node3D
const T=2.3
const COLORS={"uci-kpc":"63899d","medicina-sarm":"7db5af","geriatria-cdiff":"c59e75","cirugia-isq":"549da1","cafe":"ddae77","lab":"82a8b7"}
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
func _ready():
	var kit=load("res://assets/Clinica.glb").instantiate()
	for obj in kit.find_children("*","MeshInstance3D",true,false):
		parts[str(obj.name)]=obj.mesh
	print("Blender ",parts.size()," / ",parts.keys())
	kit.free()
	var img=Image.create(64,64,false,Image.FORMAT_RGBA8)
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
	parent.add_child(m)
	m.position=pos
	m.scale=Vector3.ONE*sc
	m.rotation.y=turn
	return m

func static_model(key,x,y,z,s=1.0,angle=0.0):
	if not instanced.has(key):instanced[key]=[]
	instanced[key].append(Transform3D(Basis(Vector3.UP,angle).scaled(Vector3.ONE*s),Vector3(x,y,z)))

func shade(x,z,w,d):
	if not instanced.has("AO"):instanced.AO=[]
	instanced.AO.append(Transform3D(Basis.from_scale(Vector3(w,1,d)),Vector3(x,.033,z)))

func box(c,x,y,z,w,h,d,angle=0.0):
	var tr=Transform3D(Basis(Vector3.UP,angle)*Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z))
	if not buckets.has(c):buckets[c]=[]
	buckets[c].append(tr)

func batch(mesh,transforms,shadows=true):
	var mi=MultiMeshInstance3D.new()
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.mesh=mesh
	multi.instance_count=transforms.size()
	for i in transforms.size():multi.set_instance_transform(i,transforms[i])
	mi.multimesh=multi
	if not shadows:mi.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	map_root.add_child(mi)

func finish():
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.use_colors=true
	multi.mesh=gem
	var total=0
	for k in buckets:total+=buckets[k].size()
	multi.instance_count=total
	var i=0
	for k in buckets:
		for tr in buckets[k]:
			multi.set_instance_transform(i,tr)
			multi.set_instance_color(i,Color(k))
			i+=1
	var mi=MultiMeshInstance3D.new()
	mi.multimesh=multi
	map_root.add_child(mi)
	for k in instanced:batch(sheet if k=="AO" else parts[k],instanced[k],k!="AO")
	buckets.clear()
	instanced.clear()
	return mi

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
	people=group(self)
	beds.clear()
	extra_people.clear()
	foreground.clear()
	pickables.clear()
	doors.clear()
	actors.clear()
	labels.clear()
	last=s.unit
	map_size=Vector2(s.tiles[0].size(),s.tiles.size())*T
	var w=map_size.x
	var d=map_size.y
	var col=COLORS[last]
	box(INK,w/2,-.55,d/2,w+.62,.66,d+.62)
	box("63828e",w/2,-.2,d/2,w+.34,.23,d+.34)
	box("d6d1bc",w/2,-.066,d/2,w,.13,d)
	var common=last in ["cafe","lab"]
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
			static_model("Cama",cx,.02,cz,1.48,PI/2)
			static_model("Monitor",cx-1.6,.02,cz-1.1,1.44)
	for x in int(w/T):
		box("c6c7bf",x*T,.002,d/2,.014,.006,3*T)
	for j in [5,8]:
		box(JADE,w*.6,.016,j*T,w*.73,.015,.11)
		box("d99746",w*.6,.016,j*T+.17,w*.73,.015,.037)
	for j in s.tiles.size():
		var row=s.tiles[j]
		for i in row.size():
			var x=(i+.5)*T
			var z=(j+.5)*T
			var tile=row[i]
			match tile:
				"wall":
					wall_piece(s,i,j)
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
					static_model("Gel",at.x,0,at.y,1.46)
				"storage":cabinet(x,wall_face(j)+.37,1.67)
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
					box(INK,x,1.08,z,.27,2.16,T)
					for a in [-1,1]:box("94aab6",x-.145,1,z+.53*a,.055,2,1.025)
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
		elif not tall:
			# Cabecera baja: pared propia donde el muro está recortado.
			var high=1.56 if dir==1 else .8
			box("e7ebe7",x,high/2,face-dir*.11,2.3,high,.22)
			box(NAVY,x,high+.037,face-dir*.11,2.32,.074,.236)
		static_model("Cabecero",x,.02 if dir==1 else -.55,rail,1.29,rot)
		static_model("Monitor",x-orientation*1.13,0,face+dir*.75,1.24,rot+orientation*.31)
		static_model("Bomba",x+orientation*(1.12 if tall else 1.0),0,face+dir*.93,1.56,rot)
		if last=="uci-kpc":
			shade(x,face+dir*.6,3.4,1.5)
			var nameplate=sign3(b.id if dir==1 else "",Vector3(x,2.83 if tall else 1.88,face+dir*.3),.277,MILK)
			if b.y>7:foreground.append(nameplate)
		overbed_table(x,z+dir*.62,orientation)
		if not b.door:
			static_model("Mesilla",x-orientation*1.75,.018,face+dir*.42,1.3,rot)
			static_model("Sillon",x-orientation*1.72,0,face+dir*2.35,1.5,orientation*PI/2)
		shade(x,z,3.0,3.9)
		shade(x+orientation*1.12,face+dir*.93,1.04,1.16)
		var station=group(map_root,pos,1.64,rot)
		var cloth=model(station,"Manta")
		var body=group(station)
		model(body,"Pijama"+str(beds.size()%6))
		var head=model(body,"Paciente"+str(beds.size()%6),Vector3(0,.874,-.486),.835)
		head.rotation.x=-1.17
		var equip=model(map_root,"Ventilador",Vector3(x+1.33*orientation,.035,face+1.75*dir),1.31,rot)
		# El carro de aislamiento espera junto a la puerta, por fuera.
		var cart_at=pos+Vector3(1.3*orientation,0,.9*dir)
		var cart_turn=0.0
		if b.door:
			var south=1 if b.door.y>b.y else -1
			cart_at=Vector3((b.door.x+.5)*T+1.55,.02,(b.door.y+.5)*T+south*.5)
			cart_turn=0.0 if south==1 else PI
		var cart=model(map_root,"Carro",cart_at,1.35,cart_turn)
		var badge=sign3("",pos+Vector3(.935,1.78,.74),.439,MILK)
		var id_label=sign3(b.id,pos+Vector3(0,.008,1.825*dir),.417,MILK,true)
		id_label.outline_size=2
		beds[b.id]={"pos":pos,"sign_dir":dir,"body":body,"cloth":cloth,"vent":equip,"cart":cart,"badge":badge,"head":head}
		pickables.append([pos,b.id])
	for room in s.rooms:
		var r=room.rect
		if room.kind=="single" and r.w>=3:
			var ex=(r.x+r.w-.11)*T
			var ez=(r.y+1.5)*T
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
			# Si la puerta está en la pared del cabecero, la mesilla va al rincón libre.
			var table=Vector2((r.x+1.5)*T+.1,top+.4)
			for i in range(r.x,r.x+r.w):
				if s.tiles[r.y-1][i]=="door":table=Vector2(left+.5,bottom-.45)
			static_model("Mesilla",table.x,.018,table.y,1.51)
			shade(table.x,table.y,1.3,1.0)
			static_model("Sillon",right-.5,0,ez,1.74,-PI/2)
			shade(right-.5,ez,1.5,1.3)
			if last!="uci-kpc":cabinet(right-.55,(r.y+2.45)*T,.8)
			room_extras(s,r)
		elif room.kind=="support" and not common:
			storeroom(r)
		elif room.kind=="bay":
			for j in range(1,int(r.w)-1,4):
				var xx=(r.x+j+.51)*T
				for l in range(11):
					var z=(r.y+.15)*T+l*.145
					box("bee4df" if l%2 else "8abfbf",xx+.049*(l%2),1.28,z,.083,1.885,.163)
					box(MILK,xx+.049*(l%2),1.952,z,.092,.146,.173)
				box(NAVY,xx,2.27,(r.y+.15)*T+.716,.05,.05,1.606)
	if common:amenities(s)
	else:
		var back=4.5*T+.12
		for group_x in [22.4,26.6]:
			for k in 3:
				static_model("Sillon",(group_x+k*.52)*T,.01,back+.42,1.427)
		for plant_x in [17.6,29.6]:
			static_model("Planta",plant_x*T,.01,back+.48,1.526)
	exterior(w,d)
	finish()
	box("d4d0bd",w*.5,1.24,d*.5,w+.08,3.54,d+.04)
	for h in [.352,2.079]:
		box(JADE,w*.5,h-.793,d*.5,w+.31,.081,d+.31)
		for a in range(2,int(w-1),3):
			box(MILK,a,h,d+.062,2.047,1.324,.181)
			box("f7ce8c" if (a+int(h))%4<2 else "70909e",a,h,d+.069,1.803,1.127,.211)
			box(MILK,a,h,d+.092,.062,1.139,.218)
			box(MILK,a,h+.612,d+.173,2.133,.075,.29)
	box(NAVY,w*.5,3.061,d*.5,w+.411,.22,d+.403)
	cover=finish()
	cover.visible=false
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
	if j==0:return 2.62
	if j==rows-1:return .38
	return .68 if j==4 else .94

func wall_piece(s,i,j):
	var x=(i+.5)*T
	var z=(j+.5)*T
	var arms=[]
	for n in [Vector2i(-1,0),Vector2i(1,0),Vector2i(0,-1),Vector2i(0,1)]:
		if not solid(s,i+n.x,j+n.y):continue
		var h=row_height(j,s.tiles.size()) if n.y==0 else 1.35
		arms.append([n,h])
	var post=.38
	for arm in arms:post=maxf(post,arm[1])
	wall_box(x,z,.245,.245,post)
	for arm in arms:
		var n=arm[0]
		var half=T/2-.1225
		var off=.1225+half/2
		wall_box(x+n.x*off,z+n.y*off,half if n.x!=0 else .24,half if n.y!=0 else .245,arm[1])
	if j==0 and i>0 and i<s.tiles[0].size()-1:
		cover_window(x,1.93,z+.125,1.3,i,1)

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

func sliding_door(x,z,j):
	var h=1.92
	box("9aa9ae",x,.02,z,T,.03,.3)
	for a in [-1,1]:
		box("c9d3d6",x+a*1.1,h/2,z,.11,h,.3)
	box("c9d3d6",x,h+.07,z,T+.12,.14,.3)
	box(JADE,x,h+.07,z+.153,T*.5,.07,.01)
	if not glass:
		glass=StandardMaterial3D.new()
		glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		glass.albedo_color=Color(0.72,0.9,0.95,0.28)
		glass.roughness=.08
		frame=StandardMaterial3D.new()
		frame.albedo_color=Color("b7c4c8")
		frame.metallic=.4
		frame.roughness=.35
	var leaves=[]
	for a in [-1,1]:
		var leaf=group(map_root,Vector3(x+a*.525,0,z+(.19 if j==4 else -.19)))
		pane(leaf,glass,Vector3(0,h/2,0),Vector3(1.02,h-.08,.03))
		for edge in [-1,1]:pane(leaf,frame,Vector3(edge*.5,h/2,0),Vector3(.05,h-.04,.05))
		for level in [.06,.95,h-.04]:pane(leaf,frame,Vector3(0,level,0),Vector3(1.05,.06,.05))
		pane(leaf,frame,Vector3(-a*.36,1.02,.05),Vector3(.04,.3,.04))
		leaves.append([leaf,leaf.position.x,a])
	doors.append({"at":Vector2(x,z),"leaves":leaves,"open":0.0})

func pane(parent,material,pos,size):
	var m=MeshInstance3D.new()
	var mesh=BoxMesh.new()
	mesh.size=size
	mesh.material=material
	m.mesh=mesh
	parent.add_child(m)
	m.position=pos

func move_doors(delta):
	for door in doors:
		var near=false
		for id in actors:
			var at=actors[id].root.position
			if Vector2(at.x,at.z).distance_to(door.at)<1.9:near=true
		door.open=move_toward(door.open,1.0 if near else 0.0,delta*2.5)
		for leaf in door.leaves:
			leaf[0].position.x=leaf[1]+leaf[2]*door.open*.92

func overbed_table(x,z,orientation):
	box("d9b48a",x,1.3,z,1.55,.06,.5)
	box("8fa0a8",x+orientation*.86,.68,z,.07,1.28,.07)
	box("8fa0a8",x+orientation*.55,.07,z,.7,.07,.34)
	box("8fd0d6",x-.3,1.42,z,.14,.2,.14)
	box(MILK,x+.18,1.36,z,.36,.07,.26)

func room_extras(s,r):
	var left=(r.x-.5)*T+.12
	var right=(r.x+r.w+.5)*T-.12
	var bottom=(r.y+r.h+.5)*T-.12
	var door_south=s.tiles[r.y+r.h][r.x+1]=="door"
	# Zona de trabajo clínico en la pared izquierda.
	counter(left+.34,(r.y+2.72)*T)
	# Silla de visitas y armario en la pared derecha.
	static_model("Sillon",right-.48,0,(r.y+1.95)*T,1.5,-PI/2)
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
		door_plate(r,bottom+.12+.16)
	else:
		door_plate(r,(r.y-.5)*T-.16)

func door_plate(r,z):
	var x=(r.x+1.5)*T+1.38
	box("c9d3d6",x,.72,z,.07,1.44,.07)
	box(NAVY,x,1.56,z,.62,.4,.08)
	box(PEA,x,1.34,z,.62,.06,.085)
	sign3(str(int(r.x)/4+1+(0 if r.y<5 else 4)),Vector3(x,1.58,z+.09),.3,MILK)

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
	for k in 2:
		var lx=left+1.0+k*1.25
		box("5f86a8",lx,.62,(r.y+1.5)*T,.95,.8,.75)
		box(MILK,lx,1.1,(r.y+1.5)*T,.8,.2,.62)
		for a in [-1,1]:box(INK,lx+a*.36,.12,(r.y+1.5)*T,.14,.22,.14)
	for k in 5:
		box("c99a62",right-.55,.24+.46*(k%3),(r.y+1.3)*T+(k/3)*.62,.62,.44,.56)
		box("a87b48",right-.55,.47+.46*(k%3),(r.y+1.3)*T+(k/3)*.62,.12,.012,.57)
	static_model("Estacion",left+.45,.02,(r.y+.95)*T,1.0,PI/2)

func cabinet(x,z,h):
	box(OAK,x,h/2,z,1.083,h,.707)
	for i in 3:
		box(MILK,x,h*(i+.5)/3,z+.36,1.032,h*.287,.059)
		box(NAVY,x,h*(i+.64)/3,z+.397,.329,.046,.039)

func coffee_station(x,z,i):
	if i%2==0:
		box(INK,x,1.448,z,1.57,.878,.937)
		box("abbcc2",x,1.65,z+.481,1.511,.33,.083)
		for a in [-1,1]:box(MILK,x+.37*a,1.172,z+.59,.222,.266,.221)
	else:
		for a in 4:
			box("f7c275",x-.66+a*.43,1.119,z,.352,.224,.343)

func amenities(s):
	var cafe=s.unit=="cafe"
	var end=int(s.tiles[0].size()/3.0 if cafe else s.tiles[0].size()/2.0)
	for i in range(2,end-1,2 if cafe else 3):
		var x=(i+.6)*T
		if cafe:
			for z in [9.18*T,10.99*T]:
				box(OAK,x,.75,z,1.822,.095,1.62)
				box(INK,x,.39,z,.158,.78,.143)
				for k in [-1,1]:
					static_model("Sillon",x+k*1.38,0,z,1.547,-k*PI/2)
					static_model("Bandeja",x+.49*k,.803,z,1.16,-k*PI/2)
					if (i==2 or i==6) and z<23 or i==4 and z>23:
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
		else:
			for z in [2.41*T,10.415*T]:
				box(MILK,x,.459,z,5.627,.92,1.552)
				box(NAVY,x,.965,z,5.833,.097,1.697)
				for m in 4:
					var ax=x-2.084+1.39*m
					box("abc5c7",ax,.439,z+.792,1.34,.836,.038)
					for h in 2:
						box(MILK,ax,.266+.399*h,z+.827,1.282,.365,.039)
						box(NAVY,ax,.354+.399*h,z+.852,.387,.032,.044)
				static_model("Microscopio",x-1.68,1.014,z,1.52)
				if i%2:static_model("Puesto",x+1.57,.114,z,1.647)
				else:static_model("Analizador",x+1.57,1.014,z,1.66)
				box("c1d9e0",x,1.125,z,.977,.21,.476)
				for k in 6:
					box(PEA,x-.387+.155*k,1.304,z,.102,.41,.13)
					box("e9ab37" if k%2 else "e16c58",x-.387+.155*k,1.528,z,.13,.117,.13)
				static_model("Sillon",x+1.467,0,z+1.727,1.579,PI)
	if cafe:
		for n in range(4):
			var gx=(1.61+n*2)*T
			box("ab6945",gx,.318,18.947,3.87,.635,.773)
			for k in 5:static_model("Planta",gx-1.42+.71*k,.577,18.947,1.419)
		for n in 3:
			extra((3.5+2*n)*T,.02,(1.31 if n%2==0 else 3.65)*T,"cleaner",n+1,0 if n%2==0 else PI,1.56)
		for j in 3:
			box("805e44",T*(2.45+j*2.88),1.264,1.745,5.981,2.511,.821)
			for k in 3:
				var sy=.635+k*.618
				box(OAK,T*(2.45+j*2.88),sy,2.37,5.98,.094,.72)
				for m in 8:
					box([MILK,"ce7354",JADE,"eab560"][(k+m)%4],T*(2.45+j*2.88)+m*.66-2.37,sy+.245,2.38,.486,.396,.424)
		for n in 2:
			for i in 5:static_model("Sillon",(end+2+i*.82)*T,.014,(9+n*1.4)*T,1.74,PI)
		for i in range(int(s.tiles[0].size()*2/3)+2,s.tiles[0].size()-2,3):
			for z in [2.47*T,10.41*T]:
				static_model("Cama",i*T,.031,z,1.78)
				static_model("Bomba",i*T+1.19,.031,z-.745,1.69)
	else:
		for n in 4:
			extra((1.91+n*3)*T,.02,3.126*T,"doctor",n+1,PI-.51,1.62)
			var tech=extra_people.back()
			for fore in tech.elbows:
				fore.get_child(0).hide()
				fore.get_child(1).show()
			var lx=(1.61+n*3)*T
			box("2e4759",lx,1.32,1.89,6.51,2.49,.761)
			for m in 6:
				var rx=lx+(m-2.5)*1.046
				box("b6dadd",rx,1.383,2.302,.97,2.164,.102)
				for k in 4:box("def1eb",rx,.677+.476*k,2.361,.938,.075,.037)
				box(NAVY,rx+.331,1.27,2.406,.06,.36,.069)
		for i in range(end+2,s.tiles[0].size()-2,2):
			for j in range(3):cabinet(i*T+1.12*j,9.15*T,1.95)

func exterior(w,d):
	box("84ab89",w*.5,-6.53,d*.5,w+68,.27,d+58)
	box("cdc9bc",w*.5,-6.324,d*.5,w+13,.171,d+12)
	box("44525d",w*.5,-6.33,d+10,w+64,.22,8)
	box("e7e4dc",w*.5,-3.39,d*.5,w,5.73,d)
	for j in 3:
		var y=-1.52-1.855*j
		box("388e96",w/2,y-.882,d/2,w+.19,.109,d+.22)
		for i in range(2,int(w-1),3):
			if abs(i-w/2)<4:continue
			cover_window(i,y,d,1.45,i+j*2,1)
			cover_window(i,y,0,1.45,i+j,-1)
		for sign_side in [-1,1]:
			for z in range(2,int(d),3):
				var x=w/2+sign_side*w/2
				box("f7f6fd",x,y,z,.242,1.31,1.5)
				box("ecd9a8" if (z+j)%3!=0 else "5b8296",x,y,z,.27,1.12,1.3)
				box("f7f6fd",x,y,z,.29,.045,1.34)
				box("fdfdfe",x,y+.7,z,.34,.1,1.9)
	box("f8ce90",w/2,-5,d+.101,7.292,2.484,.149)
	for i in range(-3,4):box(NAVY,w/2+i*1.029,-5,d+.185,.07,2.47,.08)
	box(MILK,w/2,-3.79,d+1.64,9.33,.217,3.54)
	box(JADE,w/2,-3.956,d+3.33,9.31,.153,.177)
	for i in [-1,1]:box(NAVY,w/2+4*i,-5,d+2.882,.176,2.5,.181)
	box("df654a",w/2,-2.066,d+.124,.666,2.11,.16)
	box("df654a",w/2,-2.066,d+.128,2.28,.616,.163)
	for k in 4:
		extra(w/2-2.41+k*1.54,-6.228,d+4.185,["doctor","nurse","aux","nurse"][k],[5,1,3,4][k],.362*cos(k*2.94),1.235)
	static_model("Ambulancia",w/2+6.57,-6.212,d+7.86,1.52,-1.23)
	for a in [-1,1]:
		var bx=w/2+6.51*a
		for j in 4:box("a96c47",bx,-5.71,d+4.62+j*.151,2.52,.092,.131)
		for j in 2:box("ab7144",bx,-5.48+.172*j,d+4.51,2.52,.142,.077)
		for j in [-1,1]:box(NAVY,bx+j*.92,-5.97,d+4.827,.096,.545,.471)
	for i in 9:box(MILK,w/2,-6.2,d+6.46+i*.862,3.108,.028,.438)
	for x in range(2,int(w),5):
		for z in [-3.32,d+3.61]:
			if abs(x-w/2)<5:continue
			box(OAK,x,-5.944,z,3.747,.575,1.077)
			for k in 5:static_model("Planta",x-1.461+k*.735,-5.69,z,1.59)
			box(INK,x+2.041,-5.062,z,.094,2.467,.094)
			box("ffe2aa",x+2.041,-3.848,z,.584,.193,.264)
	for x in range(-4,int(w)+7,5):
		for z in [-9.77,d+17.83]:
			if z>d and abs(x-w/2)<19:continue
			box("7f654e",x,-4.83,z,.457,3.49,.457)
			for i in 3:
				var crown=SphereMesh.new()
				crown.radial_segments=9
				crown.rings=5
				var m=MeshInstance3D.new()
				m.mesh=crown
				m.position=Vector3(x+cos(i*2.094),-3.045+i*.628,z+sin(i*2.094))
				m.scale=Vector3(3.43,3.884,3.412)
				var leafy=StandardMaterial3D.new()
				leafy.albedo_color=Color(["408173","649c78","91bb70"][(x+i+6)%3])
				m.material_override=leafy
				map_root.add_child(m)

func actor(info,index):
	var a=group(people,Vector3.ZERO,1.735)
	var role={"doctor":1,"nurse":0,"aux":2,"cleaner":3}.get(info.role,0)
	var body=group(a)
	var normal=model(body,"Torso"+str(role))
	var ppe=model(body,"Torso4")
	var head=model(body,"Cabeza"+str(index%6),Vector3(0,.955,0))
	var eyes=model(head,"Ojos",Vector3(0,-.016,0))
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
	return {"rig":rig,"eyes":eyes,"elbows":elbows,"root":a,"body":body,"head":head,"normal":normal,"ppe":ppe,"mask":mask,"legs":legs,"arms":arms}

func sync(s):
	scene_data=s
	if last!=s.unit:interior(s)
	for info in s.beds:
		var rec=beds[info.id]
		var p=info.patient
		var occupied=p!=null and (p.surgery==null or p.surgery.status!="inOr")
		if occupied:
			var appearance=str((int(p.id.substr(1))+2)%6)
			rec.head.mesh=parts["Paciente"+appearance]
			rec.body.get_child(0).mesh=parts["Pijama"+appearance]
		rec.body.visible=occupied
		rec.cloth.visible=occupied or info.deceased
		rec.vent.visible=occupied and p.devices.mv
		rec.cart.visible=occupied and p.precautions.contact
		rec.badge.text="…" if info.pending else {"infected":"!","colonized":"+","unknown":"?","negative":"OK","closed":"×","empty":""}.get(info.state,"")
		rec.badge.modulate=Color({"infected":"ff7558","colonized":"ffbf51","negative":"75f6c4"}.get(info.state,MILK))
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
	sync_time=0
	animate(0,false)

var hosted=false
func follow_staff(staff):
	if not scene_data:return
	scene_data.staff=staff
	for i in staff.size():
		if not actors.has(staff[i].id):actors[staff[i].id]=actor(staff[i],i)

func animate_hosted(step,delta,still):
	hosted=true
	if not scene_data:return
	animate(step,still)
	move_doors(delta)

func animate(delta,still):
	if hosted:sync_time+=delta
	else:sync_time=8.0 if still else minf(8,sync_time+delta)
	var step=sync_time*8
	for j in extra_people.size():
		var a=extra_people[j]
		a.head.rotation.y=0 if still else .28*sin(sync_time*1.57+j)
		a.eyes.scale.y=1.0 if still else .06+.94*smoothstep(0,.1,abs(fmod(sync_time+j*.59,3.71)-1.66))
	for info in scene_data.staff:
		if not actors.has(info.id):continue
		var a=actors[info.id]
		var idx=mini(int(step),info.frames.size()-1)
		var f=info.frames[idx]
		var g=info.frames[mini(idx+1,info.frames.size()-1)]
		var frac=step-idx
		var pos=Vector3(lerpf(f[0],g[0],frac)*T,.04,lerpf(f[1],g[1],frac)*T)
		a.root.position=pos
		a.root.rotation.y=f[3]
		if f[2]=="stand":
			a.root.rotation.y+=.38*sin(info.id.hash()%37)
			a.head.rotation.y=0 if still else .118*sin(sync_time*1.6+info.id.hash()%37)
		else:a.head.rotation.y=0
		a.mask.rotation.y=a.head.rotation.y
		var w=0.0 if still else sin(sync_time*8)
		var walking=f[2]=="walk"
		var gown=f[4]>.49
		a.normal.visible=not gown
		a.ppe.visible=gown
		a.mask.visible=gown
		a.body.rotation.x=.215 if f[2] in ["care","wipe"] else 0
		a.body.position.y=abs(w)*.031 if walking else 0
		for i in 2:
			var side=i*2-1
			a.legs[i].rotation.x=side*w*.423 if walking else 0
			var arm=a.arms[i]
			arm.get_child(0).visible=not gown
			arm.get_child(1).visible=gown
			var fore=a.elbows[i]
			fore.get_child(0).visible=not gown
			fore.get_child(1).visible=gown
			var upper=Vector3(-.12-side*w*.417 if walking else -.095,0,side*.116)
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
			a.rig.set_bone_pose_rotation(i*2,Quaternion.from_euler(upper))
			a.rig.set_bone_pose_rotation(i*2+1,Quaternion(Vector3.RIGHT,bend))
		var blink=abs(fmod(sync_time+float(info.id.hash()%61)*.046,3.52)-1.351)
		a.eyes.scale.y=1.0 if still or delta==0 else smoothstep(0,.098,blink)*.945+.055
		a.head.rotation.x=-.158 if f[2] in ["care","rub","wipe"] else 0
		a.mask.rotation.x=a.head.rotation.x
	move_doors(1.0 if still or delta==0 else delta)
	for id in beds:
		var b=beds[id]
		b.cloth.scale.y=1.0 if still else 1.0+sin(sync_time*2.17+id.hash()%13)*.012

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

var cover
var foreground=[]
var extra_people=[]
var lamps=[]
func crew_view(active):
	for node in foreground:node.visible=not active

func local_lighting(point,daylight):
	var sites=[]
	for id in beds:
		var b=beds[id]
		var p=b.pos+Vector3(0,2.52,b.sign_dir*-.55)
		if p.distance_squared_to(point)<350:sites.append(p)
	sites.sort_custom(func(a,b):return a.distance_squared_to(point)<b.distance_squared_to(point))
	for i in 4:
		if i>=lamps.size():
			var lamp=OmniLight3D.new()
			add_child(lamp)
			lamp.light_color=Color("ffda9d")
			lamp.omni_range=3.35
			lamp.omni_attenuation=1.28
			lamps.append(lamp)
		lamps[i].visible=i<sites.size() and daylight<.98
		if lamps[i].visible:
			lamps[i].position=sites[i]
			lamps[i].light_energy=.43*(1-daylight)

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
