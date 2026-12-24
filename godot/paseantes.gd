extends Node3D
# La gente que no es plantilla: pacientes en pijama, con su gotero o en silla de ruedas, y acompañantes de calle.
# Unos pasean por un recorrido (ida y vuelta) y otros están sentados o de pie donde se les pone. Es solo ambiente:
# no sale de ningún dato de la partida ni dice nada de nadie. Las posiciones van en casillas, como el plano.
# Las piezas son las del personal, fundidas y con otra ropa: seis mallas por persona.
# Distancias (error) de los niveles de detalle de las mallas unidas.
const LEVELS=[.004,.012,.04]
const T=2.3
const Materias=preload("res://materias.gd")
const SIZE=1.6
const CLOTHES=["7a89c2","d3a24c","5f8f6b","b0668a","c9604a","4a5878","e3d9c8","59a0a8","8a6bb0","d98c6a"]
const TROUSERS=["34465e","5b4a42","6d7384","2c3a3f","8b7a62"]
const PYJAMA=["a9c9e8","c4ddd2","d9cfe8"]
const SEAT=.47

var parts
var cache={}
var coat
# Cuántos se ven de cada cien: de noche quedan pocos.
var all=[]
var time=0.0
# Quien pasea a pie (casillas no: metros), para no atravesarle.
var walker=null

func setup(planta):
	parts=planta.parts
	coat=parts["Torso0"].surface_get_material(0)

func clear():
	for n in get_children():n.free()
	all.clear()

# ── Piezas ───────────────────────────────────────────────────────────────────
# Une piezas cambiando colores, sin perder la sombra de los rincones ni el material de cada vértice.
func bake(key,list):
	if cache.has(key):return cache[key]
	var verts=PackedVector3Array()
	var norms=PackedVector3Array()
	var cols=PackedColorArray()
	var index=PackedInt32Array()
	var pieces=[]
	for piece in list:
		var mesh=parts[piece[0]]
		var arr=Materias.vertices(mesh)
		var base=verts.size()
		var at=piece[1]
		verts.append_array(at*arr[Mesh.ARRAY_VERTEX])
		for n in arr[Mesh.ARRAY_NORMAL]:norms.append((at.basis*n).normalized())
		var own=arr[Mesh.ARRAY_COLOR].duplicate()
		for band in mesh.get_meta("tramos"):
			if not piece[2].has(band[0]):continue
			var was=Color(band[0])
			var now=Color(piece[2][band[0]])
			for i in range(band[1],band[1]+band[2]):
				var c=own[i]
				var shade=clampf((c.r+c.g+c.b+.01)/(was.r+was.g+was.b+.01),0,1.15)
				own[i]=Color(now.r*shade,now.g*shade,now.b*shade,c.a)
		cols.append_array(own)
		for i in arr[Mesh.ARRAY_INDEX]:index.append(base+i)
		pieces.append([base,arr[Mesh.ARRAY_INDEX],mesh.get_meta("lods",{})])
	return store(key,verts,norms,cols,index,pieces)

# Cada nivel junta, de cada pieza, su versión más simple que no pase de ese error.
func levels(pieces,full):
	var out={}
	for level in LEVELS:
		var all_=PackedInt32Array()
		for piece in pieces:
			var best=piece[1]
			var size=0.0
			for d in piece[2]:
				if d<=level and d>size:
					size=d
					best=piece[2][d]
			for i in best:all_.append(piece[0]+i)
		# Un nivel tiene que ser más corto que el anterior, o el motor lo rechaza.
		if all_.size()<full:
			out[level]=all_
			full=all_.size()
	return out

# `pieces`: [dónde empiezan sus vértices, sus índices, sus niveles de detalle] de cada trozo.
func store(key,verts,norms,cols,index,pieces=[]):
	var out=[]
	out.resize(Mesh.ARRAY_MAX)
	out[Mesh.ARRAY_VERTEX]=verts
	out[Mesh.ARRAY_NORMAL]=norms
	out[Mesh.ARRAY_COLOR]=cols
	out[Mesh.ARRAY_INDEX]=index
	var lods=levels(pieces,index.size()) if pieces.size() else {}
	var made=ArrayMesh.new()
	made.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,out,[],lods)
	made.surface_set_material(0,coat)
	made.set_meta("lods",lods)
	if key!="":
		cache[key]=made
		made.set_meta("vertices0",out)
	return made

# Lo que se lleva en la mano o se empuja, hecho de cajas: [color, x, y, z, ancho, alto, fondo].
func boxes(key,list):
	if cache.has(key):return cache[key]
	var verts=PackedVector3Array()
	var norms=PackedVector3Array()
	var cols=PackedColorArray()
	var index=PackedInt32Array()
	var cube=BoxMesh.new().get_mesh_arrays()
	for b in list:
		var at=Transform3D(Basis.from_scale(Vector3(b[4],b[5],b[6])),Vector3(b[1],b[2],b[3]))
		var base=verts.size()
		verts.append_array(at*cube[Mesh.ARRAY_VERTEX])
		norms.append_array(cube[Mesh.ARRAY_NORMAL])
		var c=Color(b[0])
		c.a=Materias.alfa(Materias.de(b[0]))
		for i in cube[Mesh.ARRAY_VERTEX].size():cols.append(c)
		for i in cube[Mesh.ARRAY_INDEX]:index.append(base+i)
	return store(key,verts,norms,cols,index)

# Quien no se va a mover, en una sola malla.
func fuse(a):
	var verts=PackedVector3Array()
	var norms=PackedVector3Array()
	var cols=PackedColorArray()
	var index=PackedInt32Array()
	var pieces=[]
	var meshes=a.root.find_children("*","MeshInstance3D",true,false)
	for m in meshes:
		var at=Transform3D.IDENTITY
		var n=m
		while n!=a.root:
			at=n.transform*at
			n=n.get_parent()
		var arr=Materias.vertices(m.mesh)
		var base=verts.size()
		verts.append_array(at*arr[Mesh.ARRAY_VERTEX])
		for v in arr[Mesh.ARRAY_NORMAL]:norms.append((at.basis*v).normalized())
		cols.append_array(arr[Mesh.ARRAY_COLOR])
		for i in arr[Mesh.ARRAY_INDEX]:index.append(base+i)
		pieces.append([base,arr[Mesh.ARRAY_INDEX],m.mesh.get_meta("lods",{})])
	for child in a.root.get_children():child.free()
	part(a.root,store("",verts,norms,cols,index,pieces))

func part(parent,mesh,pos=Vector3.ZERO):
	var n=MeshInstance3D.new()
	n.mesh=mesh
	n.position=pos
	parent.add_child(n)
	return n

# ── Personas ─────────────────────────────────────────────────────────────────
func make(patient,n,held):
	var face=n%6
	var shirt=PYJAMA[n%3] if patient else CLOTHES[n%CLOTHES.size()]
	var legs_color=Color(shirt).darkened(.08).to_html(false) if patient else TROUSERS[(n*3)%TROUSERS.size()]
	var pale=Color(shirt).lightened(.3).to_html(false)
	var root=Node3D.new()
	add_child(root)
	root.scale=Vector3.ONE*SIZE*(.72 if held=="balloon" else 1.0)
	var body=Node3D.new()
	root.add_child(body)
	var one=Transform3D.IDENTITY
	part(body,bake("t"+shirt+legs_color,[["Torso0",one,{"0b7b82":shirt,"f6f7ee":pale,"b4cad0":shirt,"1b3446":legs_color}]]))
	var head=part(body,bake("h%d"%face,[["Cabeza%d"%face,one,{"0b7b82":"d3a24c","89cbbc":"e9c987"}],["Ojos%d"%face,Transform3D(Basis.IDENTITY,Vector3(0,-.016,0)),{}]]),Vector3(0,.955,0))
	var arms=[]
	var legs=[]
	for s in [-1,1]:
		var arm=part(body,bake("a%s%d"%[shirt,face],[["Brazo0",one,{"0b7b82":shirt,"89cbbc":Color(shirt).darkened(.12).to_html(false)}],["Mano%d"%face,Transform3D(Basis(Vector3.RIGHT,-.2),Vector3(0,-.149,0)),{}]]),Vector3(s*.209,.677,0))
		arm.rotation=Vector3(-.1,0,s*.116)
		arms.append(arm)
		legs.append(part(root,bake("l"+legs_color,[["Pierna",one,{"1b3446":legs_color}]]),Vector3(s*.097,.355,0)))
	var a={"root":root,"body":body,"head":head,"arms":arms,"legs":legs,"held":held,"seed":n*1.7,"night":n%4==0,"sit":false,"way":[],"go":0.0,"speed":0.0,"len":0.0}
	carry(a,held)
	a.at=Vector3.ZERO
	all.append(a)
	return a

func carry(a,held):
	match held:
		"bag":part(a.arms[1],boxes("bag",[["b97b4c",0,-.3,.02,.09,.2,.24],["805e44",0,-.19,.02,.03,.05,.14]]))
		"coffee":part(a.arms[1],boxes("coffee",[["fbfaf6",0,-.2,.07,.08,.12,.08],["805e44",0,-.13,.07,.09,.02,.09]]))
		"flowers":part(a.arms[1],boxes("flowers",[["5fa583",0,-.15,.1,.05,.22,.05],["e16c58",-.05,0,.1,.09,.08,.09],["e9ab37",.05,.02,.12,.09,.08,.09],["e8a0c0",0,.04,.06,.09,.08,.09]]))
		"balloon":part(a.arms[1],boxes("balloon",[["f4f3e8",0,.2,.08,.008,.75,.008],["e16c58",0,.66,.08,.2,.26,.2],["e16c58",0,.66,.08,.26,.18,.26]]))
		"drip":
			# El gotero con ruedas, que se arrastra al lado.
			part(a.root,boxes("drip",[["a9b7bd",.34,.55,.08,.025,1.08,.025],["a9b7bd",.34,.04,.08,.24,.025,.035],["a9b7bd",.34,.04,.08,.035,.025,.24],["a9b7bd",.34,1.09,.08,.17,.02,.02],["f4f8f8",.29,.98,.08,.08,.15,.05],["8fb8e8",.29,.94,.08,.082,.07,.052]]))
		"chair":
			part(a.root,boxes("chair",[["284052",0,.27,0,.36,.05,.34],["284052",0,.45,-.17,.36,.34,.04],["132c3b",-.21,.17,-.04,.04,.34,.34],["132c3b",.21,.17,-.04,.04,.34,.34],["a9b7bd",-.21,.17,-.04,.06,.07,.07],["a9b7bd",.21,.17,-.04,.06,.07,.07],["132c3b",-.15,.05,.24,.04,.1,.1],["132c3b",.15,.05,.24,.04,.1,.1],["a9b7bd",0,.09,.28,.3,.03,.1]]))

func sit(a):
	a.sit=true
	for l in a.legs:l.rotation.x=-1.42
	a.arms[0].rotation.x=-.55
	a.arms[1].rotation.x=-1.0 if a.held in ["coffee","flowers","balloon"] else -.55

# Sentado en un asiento a la altura `seat`, o de pie, mirando hacia `turn`.
func stay(x,z,patient,n,held="",turn=0.0,seat=-1.0):
	var a=make(patient,n,held)
	a.root.position=Vector3(x*T,.02 if seat<0 else seat+.03-.355*a.root.scale.y,z*T)
	a.at=a.root.position
	a.root.rotation.y=turn
	if seat>=0:sit(a)
	elif held in ["coffee","flowers","balloon"]:a.arms[1].rotation.x=-.9
	fuse(a)
	return a

# Paseando por `way` (puntos en casillas), ida y vuelta. `start` de 0 a 1 reparte a la gente por el camino.
func stroll(way,patient,n,held="",start=0.0):
	var a=make(patient,n,held)
	a.way=way.map(func(p):return Vector2(p[0],p[1])*T)
	for i in a.way.size()-1:a.len+=a.way[i].distance_to(a.way[i+1])
	a.speed=(.55 if held in ["drip","chair"] else .95)+.07*(n%4)
	a.go=start*a.len*2.0
	if held=="chair":
		# Va sentado; quien empuja anda detrás.
		sit(a)
		a.pusher=make(false,n+3,"")
		for arm in a.pusher.arms:arm.rotation.x=-1.0
		all.erase(a.pusher)
	step_one(a,0.0)
	return a

func along(way,far):
	for i in way.size()-1:
		var l=way[i].distance_to(way[i+1])
		if far<=l or i==way.size()-2:return [way[i].lerp(way[i+1],clampf(far/maxf(l,.001),0,1)),(way[i+1]-way[i]).normalized()]
		far-=l
	return [way[0],Vector2(0,1)]

func step_one(a,dt):
	var loop=a.len*2.0
	var far=fmod(a.go,loop)
	var back=far>a.len
	var p=along(a.way,loop-far if back else far)
	var way=-p[1] if back else p[1]
	# Cada uno por su derecha, para que al cruzarse no se atraviesen.
	var at=p[0]+Vector2(-way.y,way.x)*.34
	var waiting=walker!=null and walker.distance_to(at)<1.5 and ((walker-at).dot(way)>0 or walker.distance_to(at)<.9)
	if not waiting:a.go+=a.speed*dt
	var face=atan2(way.x,way.y)
	a.root.rotation.y=face if dt==0 else lerp_angle(a.root.rotation.y,face,1-exp(-dt*6))
	var seated=a.held=="chair"
	a.at=Vector3(at.x,0,at.y)
	a.root.position=Vector3(at.x,.47-.355*SIZE if seated else .02,at.y)
	var w=0.0 if waiting or dt==0 else sin(a.go*4.3+a.seed)
	if seated:
		var u=a.pusher
		u.root.visible=a.root.visible
		var fwd=Vector2(sin(a.root.rotation.y),cos(a.root.rotation.y))
		u.root.position=Vector3(at.x-fwd.x*.66,.02,at.y-fwd.y*.66)
		u.root.rotation.y=a.root.rotation.y
		u.legs[0].rotation.x=-w*.5
		u.legs[1].rotation.x=w*.5
		return
	a.legs[0].rotation.x=-w*.5
	a.legs[1].rotation.x=w*.5
	a.body.position.y=absf(w)*.025
	a.arms[0].rotation.x=w*.45-.05
	a.arms[1].rotation.x=-.9 if a.held in ["coffee","flowers","balloon"] else (-.15 if a.held in ["bag","drip"] else -w*.45-.05)

func animate(delta,still,hour):
	time+=delta
	var night=hour<7.0 or hour>=22.0
	for a in all:
		a.root.visible=a.night or not night
		if a.has("pusher"):a.pusher.root.visible=a.root.visible
		if not a.root.visible:continue
		if a.speed<=0 or still:continue
		a.head.rotation.y=.12*sin(time*.6+a.seed)
		step_one(a,minf(delta,.1))

# Dónde está cada uno ahora, para que quien va a pie no los atraviese.
func places():
	var out=[]
	for a in all:
		if not a.root.visible:continue
		out.append(a.at)
		if a.has("pusher"):out.append(a.pusher.root.position)
	return out

# ── Dónde hay cada cual ──────────────────────────────────────────────────────
# Las zonas comunes ponen a los suyos (comunes.gd). En una planta con camas, por el pasillo: en la UCI solo
# acompañantes; en las demás, además, pacientes que se levantan a andar.
func ward(s,lite):
	var cols=s.tiles[0].size()
	var icu=s.unit=="uci-kpc"
	var north=[[1.8,5.45],[cols-2.2,5.45]]
	var south=[[1.8,7.55],[cols-2.2,7.55]]
	stroll(north,false,1,"bag",.1)
	stroll(south,false,4,"coffee",.62)
	if not icu:
		stroll(north,true,2,"drip",.55)
		stroll(south,true,5,"drip",.2)
	if not lite:
		stroll(south,false,8,"flowers",.9)
		if not icu:stroll(north,true,7,"chair",.33)
