extends Node3D
# Gente, perro y vehículos del exterior. Es ambiente: usa su propio azar y nunca informa al motor.
const ROLES={"nurse":0,"doctor":1,"aux":2,"cleaner":3}
const CLOTHES=["7a89c2","d3a24c","5f8f6b","b0668a","c9604a","4a5878","e3d9c8","59a0a8","8a6bb0","d98c6a"]
const TROUSERS=["34465e","5b4a42","6d7384","2c3a3f","8b7a62"]
const ONE=Transform3D.IDENTITY
const SIZE=1.12
var ext
var rng=RandomNumberGenerator.new()
var hour=12.0
var night=0.0
var cache={}
var still=[]
var walkers=[]
var seated=[]
var cars=[]
var parked={}
var waiting=[]
var crew=[]
var gurney
var bringing=-1.0
var time=0.0
var frozen=false
var next_er=6.0
var next_car=0.0
var next_bus=14.0
var state={}
var arrivals=[]
var stop_at=-1.0

func setup(e):
	ext=e
	rng.seed=20261219
	people_setup()
	traffic_setup()

# ── Personajes: las piezas del juego, fundidas y con ropa de calle ───────────
func part(parent,m,pos=Vector3.ZERO):
	var n=MeshInstance3D.new()
	n.mesh=m
	n.material_override=ext.solid
	n.layers=ext.LAYER
	n.position=pos
	parent.add_child(n)
	return n

func torso(clothes,role,legs_color):
	var key="torso"+clothes+legs_color
	if not cache.has(key):
		# Sin tarjeta, ni bolsillos, ni vivos: de un uniforme queda un jersey.
		var tint={"0b7b82":clothes,"f6f7ee":Color(clothes).lightened(.28).to_html(false),"b4cad0":clothes,"1b3446":legs_color} if role<0 else {}
		cache[key]=ext.bake([["Torso"+str(maxi(role,0)),ONE,tint]])
	return cache[key]

func head_mesh(face,staff,masked):
	var key="cabeza%d%s%s"%[face,staff,masked]
	if not cache.has(key):
		var list=[["Cabeza"+str(face),ONE,{} if staff else {"0b7b82":"d3a24c","89cbbc":"e9c987"}],["Ojos"+str(face),Transform3D(Basis.IDENTITY,Vector3(0,-.016,0)),{}]]
		if masked:list.append(["Mascarilla",ONE,{}])
		cache[key]=ext.bake(list)
	return cache[key]

func arm_mesh(clothes,role,face):
	var key="brazo"+clothes+str(face)
	if not cache.has(key):
		var tint={"0b7b82":clothes,"89cbbc":Color(clothes).darkened(.12).to_html(false)} if role<0 else {}
		cache[key]=ext.bake([["Brazo"+str(maxi(role,0)),ONE,tint],["Mano"+str(face),Transform3D(Basis(Vector3.RIGHT,-.2),Vector3(0,-.149,0)),{}]])
	return cache[key]

func leg_mesh(c):
	if not cache.has("pierna"+c):cache["pierna"+c]=ext.bake([["Pierna",ONE,{"1b3446":c}]])
	return cache["pierna"+c]

func person(clothes,face,masked=false):
	face=face%6
	var role=ROLES.get(clothes,-1)
	var legs_color="1b3446" if role>=0 else TROUSERS[(face*3+clothes.hex_to_int())%TROUSERS.size()]
	var root=Node3D.new()
	add_child(root)
	root.scale=Vector3.ONE*SIZE
	var body=Node3D.new()
	root.add_child(body)
	part(body,torso(clothes,role,legs_color))
	var head=part(body,head_mesh(face,role>=0,masked),Vector3(0,.955,0))
	var arms=[]
	var legs=[]
	for s in [-1,1]:
		arms.append(part(body,arm_mesh(clothes,role,face),Vector3(s*.209,.677,0)))
		legs.append(part(root,leg_mesh(legs_color),Vector3(s*.097,.355,0)))
		arms.back().rotation=Vector3(-.1,0,s*.116)
	return {"root":root,"body":body,"head":head,"arms":arms,"legs":legs,"pose":"stand","phase":rng.randf()*20,"held":""}

func thing(kind):
	var B=func(c,x,y,z,w,h,d,shine=0.0):return ext.cube(c,x,y,z,w,h,d,shine)
	match kind:
		"mic":return [B.call("30343f",0,-.42,.1,.05,.2,.05),B.call("df5a48",0,-.54,.1,.1,.1,.1)]
		"folder":return [B.call("c98f5a",-.1,-.36,.16,.3,.04,.22),B.call("fbfaf6",-.1,-.335,.16,.25,.02,.17)]
		"bag":return [B.call("b97b4c",0,-.5,.02,.1,.24,.28)]
		"mop":return [B.call("d9b48a",0,-.3,.3,.04,1.35,.04),B.call("6fa8c9",0,-.98,.3,.34,.1,.16)]
		"phone":return [B.call("20252e",0,-.36,.1,.09,.15,.03,.4)]
		"coffee":return [B.call("fbfaf6",0,-.34,.1,.09,.13,.09)]
		"cloth":return [B.call("8fd0d6",0,-.36,.08,.2,.2,.05)]
		"balloon":return [B.call("fbfaf6",0,-.3,.75,.012,.012,1.1),["leaf",Transform3D(Basis.from_scale(Vector3(.46,.46,.54)),Vector3(0,-.3,1.5)),"f0695a"]]
	return []

func hold(a,kind):
	if a.held!="":return
	a.held=kind
	if not cache.has(kind):cache[kind]=ext.bake(thing(kind))
	part(a.arms[1],cache[kind])

func pose(a,swing=0.0):
	var t=time+a.phase
	var walking=a.pose=="walk"
	a.head.rotation=Vector3(0,.3*sin(t*.7)*(.3 if walking else 1.0),0)
	a.body.position.y=0.0
	a.body.rotation.x=0.0
	var arm=[-.1,-.1]
	if not walking and a.pose!="sit":
		for l in a.legs:l.rotation.x=0.0
	match a.pose:
		"walk":
			var w=sin(swing*5.4)
			a.legs[0].rotation.x=-w*.55
			a.legs[1].rotation.x=w*.55
			a.body.position.y=absf(w)*.03
			arm=[w*.5,-w*.5]
			if a.held!="":arm[1]=-.2 if a.held=="bag" else -1.25
		"sit":
			for l in a.legs:l.rotation.x=-1.42
			arm=[-.55,-1.1 if a.held=="phone" else -.55]
			if a.held=="phone":a.head.rotation.x=.16
		"mic":
			hold(a,"mic")
			arm=[-.3+.2*sin(t*2.1),-1.35+.05*sin(t*3)]
		"folder":
			hold(a,"folder")
			arm=[-.95+.08*sin(t*4),-1.0]
			a.head.rotation.x=.14
		"care":arm=[-.95+.16*sin(t*2.6),-.95-.16*sin(t*2.2)]
		"wipe":
			hold(a,"cloth")
			arm=[-.5,-1.9+.45*sin(t*3)]
		"mop":
			hold(a,"mop")
			arm=[-.8+.2*sin(t*2.4),-.8+.2*sin(t*2.4)]
			a.body.rotation.x=.1
		"hold":arm=[-.2,-1.5+.12*sin(t*2.2)]
		"coffee":
			hold(a,"coffee")
			arm=[-.1,-1.1-.5*smoothstep(.75,1.0,sin(t*.9))]
	for i in 2:a.arms[i].rotation.x=arm[i]

# ── Recorridos ───────────────────────────────────────────────────────────────
const IN=[Vector2(-1.7,13.6),Vector2(-3.1,9),Vector2(-1.4,4.9),Vector2(-.45,1.9),Vector2(-.3,-.4)]
const OUT=[Vector2(.3,-.4),Vector2(.6,2.2),Vector2(1.6,5.2),Vector2(3.1,9),Vector2(1.6,13.4)]
const LOOP=[Vector2(-4.4,8.9),Vector2(-8.2,8.8),Vector2(-9.6,6.4),Vector2(-14.2,5.1),Vector2(-18.8,6.4),Vector2(-20.3,8.8),Vector2(-18.6,11.0),Vector2(-14.2,12.1),Vector2(-9.8,10.9),Vector2(-8.2,9.1),Vector2(-4.4,8.9)]

func route():
	var left=rng.randf()<.5
	var x=-38.0 if left else 38.0
	var far=Vector2(x,14.9+rng.randf()*.3)
	var gate=Vector2(-3 if left else 3,14.9)
	var k=rng.randf()
	if k<.27:return [far,gate]+IN
	if k<.52:return OUT+[gate,far]
	if k<.66:return [far,Vector2(-x,far.y)]
	if k<.75:return [Vector2(-x,25),Vector2(-.6,25),Vector2(-.6,16)]+IN
	if k<.82:return [Vector2(38,15.0),Vector2(17,14.9),Vector2(16.8,9),Vector2(16.8,2.5),Vector2(16.8,-1.3)]
	if k<.9:return [Vector2(x,25.0),Vector2(-x,25.0)]
	return [far,Vector2(-14.2,15),Vector2(-14.2,12.1)]+LOOP.slice(8)+LOOP.slice(1,8)+[Vector2(-14.2,15),Vector2(-x,15)]

func measure(a):
	a.len=0.0
	for i in a.way.size()-1:a.len+=a.way[i].distance_to(a.way[i+1])

func start(a,warm=false):
	a.way=a.get("path",[])
	if a.way.is_empty():a.way=route()
	a.side=rng.randf_range(-.34,.34)
	a.speed=rng.randf_range(.85,1.25)*(.75 if a.has("chair") else 1.0)
	measure(a)
	a.go=rng.randf()*a.len if warm else 0.0
	a.pose="walk"

func people_setup():
	for i in (12 if ext.lite else 22):
		var civil=i%5!=4
		var a=person(CLOTHES[i%CLOTHES.size()] if civil else ["nurse","doctor","aux","cleaner"][(i/5)%4],i)
		a.delay=0.0
		a.slot=i
		if i>1 and civil and i%5==1:hold(a,"bag")
		elif i%5==3:hold(a,"phone")
		walkers.append(a)
	# Paseante con perro y silla de ruedas hacia la entrada (el paseo central no tiene escalones).
	walkers[0].path=LOOP
	walkers[0].dog=part(self,ext.bake(dog()))
	walkers[1].path=[Vector2(38,15.1),Vector2(3,14.8)]+IN
	walkers[1].chair=wheelchair()
	for a in walkers:start(a,true)
	# Bancos del parque, la plaza y la parada: sitio, giro y lado.
	var spots=[[-17.6,4.1,.3,-.4],[-17.6,4.1,.3,.4],[-10.9,4.6,-.25,0.0],[-19.9,11.6,PI-.35,.35],[-3.9,5.6,.85,0.0],[3.9,5.6,-.85,.4],[3.9,5.6,-.85,-.4],[4.2,12.2,PI+.8,0.0],[-4.2,12.2,PI-.8,.3],[-25.5,14.8,0.0,-.4]]
	for i in spots.size():
		var p=spots[i]
		var a=person("nurse" if i==5 else ("aux" if i==6 else CLOTHES[(i*3+1)%CLOTHES.size()]),i+2)
		var off=Vector3(p[3],0,.04).rotated(Vector3.UP,p[2])
		a.root.position=Vector3(p[0]+off.x,.06,p[1]+off.z)
		a.root.rotation.y=p[2]
		a.pose="sit"
		if i%3==0:hold(a,"phone")
		a.slot=i
		seated.append(a)
	# Personal en su descanso, junto a la entrada.
	for p in [[-5.9,4.75,.9,"doctor",2],[-5.1,4.5,-.4,"nurse",0],[-4.8,5.3,-1.9,"cleaner",1]]:
		var a=person(p[3],p[4])
		a.root.position=Vector3(p[0],.07,p[1])
		a.root.rotation.y=p[2]
		a.pose="coffee" if p[3]!="cleaner" else "stand"
		a.slot=20+p[4]
		seated.append(a)

func dog():
	var list=[ext.cube("d9a05c",0,.3,0,.2,.2,.46),ext.cube("d9a05c",0,.46,.28,.19,.2,.2),ext.cube("f3e2c4",0,.42,.41,.11,.1,.1),ext.cube("33261f",0,.46,.46,.05,.05,.03),ext.cube("d9a05c",0,.46,-.27,.05,.22,.05),ext.cube("df5a48",0,.4,.2,.2,.05,.14)]
	for s in [-1,1]:
		list.append(ext.cube("a8713a",s*.09,.52,.24,.05,.16,.1))
		for z in [-.16,.16]:list.append(ext.cube("f3e2c4",s*.07,.1,z,.06,.2,.06))
	return list

func wheelchair():
	var list=[ext.cube("2f6f8f",0,.36,0,.44,.06,.42),ext.cube("2f6f8f",0,.62,-.22,.44,.5,.05),ext.cube("a9b7bd",0,.1,.34,.34,.04,.16)]
	for s in [-1,1]:
		list.append(ext.cube("a9b7bd",s*.24,.5,0,.04,.05,.4))
		for w in [[.27,.05,"284052"],[.19,.06,"a9b7bd"]]:
			list.append(["cyl",Transform3D(Basis(Vector3.BACK,PI/2)*Basis.from_scale(Vector3(w[0]*2,w[1],w[0]*2)),Vector3(s*.27,.27,-.02)),w[2]])
	var chair=Node3D.new()
	add_child(chair)
	part(chair,ext.bake(list))
	var a=person("e3d9c8",5)
	a.root.reparent(chair,false)
	a.root.position=Vector3(0,.02,.02)
	a.pose="sit"
	still.append(a)
	return chair

# Cuánta gente hay en la calle a cada hora.
func crowd():
	if hour<6:return .14
	if hour<8:return lerpf(.2,.85,(hour-6)/2)
	if hour<20:return 1.0
	return lerpf(.9,.18,clampf((hour-20)/3,0,1))

func along(way,s):
	for i in way.size()-1:
		var l=way[i].distance_to(way[i+1])
		if s<=l or i==way.size()-2:
			var d=(way[i+1]-way[i])/maxf(l,.001)
			return [way[i]+d*clampf(s,0,l),d]
		s-=l

func show_walker(a,on):
	a.root.visible=on
	for k in ["dog","chair"]:
		if a.has(k):a[k].visible=on

func walk(a,dt):
	if a.delay>0:
		show_walker(a,false)
		a.delay-=dt
		if a.delay<=0:
			if float(a.slot)/walkers.size()>crowd():a.delay=4.0
			else:start(a)
		return
	a.go+=a.speed*dt
	if a.go>=a.len:
		a.delay=rng.randf_range(1.0,9.0)
		return
	show_walker(a,true)
	var p=along(a.way,a.go)
	var at=p[0]+Vector2(-p[1].y,p[1].x)*a.side
	var y=.07
	if at.x>11.5 and at.x<20.6 and at.y<14:y=ext.DECK+.06
	elif at.y>17 and at.y<23.6:y=.03
	a.root.position=Vector3(at.x,y,at.y)
	a.root.rotation.y=lerp_angle(a.root.rotation.y,atan2(p[1].x,p[1].y),1.0 if frozen or dt==0 else 1-exp(-dt*7))
	var f=Vector3(sin(a.root.rotation.y),0,cos(a.root.rotation.y))
	if a.has("dog"):
		a.dog.position=a.root.position+f*.75+Vector3(f.z,0,-f.x)*.35+Vector3.UP*absf(sin(time*9))*.04
		a.dog.rotation.y=a.root.rotation.y+.1*sin(time*3)
	if a.has("chair"):
		a.chair.position=a.root.position+f*.62
		a.chair.rotation.y=a.root.rotation.y

func someone_near(at,r):
	if ext.walker!=null and ext.walker.distance_to(at)<r:return true
	for a in walkers+crew:
		if a.root.visible and Vector2(a.root.position.x,a.root.position.z).distance_to(at)<r:return true
	return false

# ── Vehículos ────────────────────────────────────────────────────────────────
# Todos miran hacia +z. Los faros y pilotos llevan brillo propio.
# Caja que se estrecha hacia arriba: carrocerías y lunas.
func wedge(tx,tz,shift=0.0):
	var key="cuna%s_%s_%s"%[tx,tz,shift]
	if not cache.has(key):cache[key]=frustum(tx,tz,shift)
	return cache[key]

static func frustum(tx,tz,shift):
	var v=[Vector3(-.5,-.5,-.5),Vector3(.5,-.5,-.5),Vector3(.5,-.5,.5),Vector3(-.5,-.5,.5),Vector3(-.5*tx,.5,-.5*tz+shift),Vector3(.5*tx,.5,-.5*tz+shift),Vector3(.5*tx,.5,.5*tz+shift),Vector3(-.5*tx,.5,.5*tz+shift)]
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for q in [[4,5,6,7],[3,2,1,0],[7,6,2,3],[5,4,0,1],[6,5,1,2],[4,7,3,0]]:
		var n=(v[q[2]]-v[q[0]]).cross(v[q[1]]-v[q[0]]).normalized()
		for k in [0,1,2,0,2,3]:
			st.set_normal(n)
			st.add_vertex(v[q[k]])
	st.index()
	return st.commit()

func chassis(list,w,l,r,xs):
	var flat=Basis(Vector3.BACK,PI/2)
	for s in [-1,1]:
		for z in xs:
			list.append(["cyl",Transform3D(flat*Basis.from_scale(Vector3(r*2,.22,r*2)),Vector3(s*(w/2-.08),r,z)),"232a35"])
			list.append(["cyl",Transform3D(flat*Basis.from_scale(Vector3(r*1.1,.24,r*1.1)),Vector3(s*(w/2-.08),r,z)),"b9c3c9"])
		list.append(ext.cube("fff0c4",s*(w/2-.26),.5,l/2,.3,.14,.05,1.0))
		list.append(ext.cube("e2483c",s*(w/2-.24),.54,-l/2,.28,.12,.05,.7))

func vehicle_mesh(kind,c):
	var key="v"+kind+c
	if cache.has(key):return cache[key]
	var list=[]
	var P=func(m,col,x,y,z,w,h,d,shine=0.0):list.append([m,Transform3D(Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z)),col,shine])
	var pane="2f4a5c"
	if kind in ["car","taxi"]:
		P.call(wedge(.94,.97),c,0,.5,0,1.5,.46,3.1)
		P.call("box",Color(c).darkened(.16).to_html(false),0,.3,0,1.46,.16,3.16)
		P.call(wedge(.78,.62),pane,0,.94,-.15,1.36,.44,1.85)
		P.call("box",c,0,1.17,-.15,1.04,.05,1.12)
		P.call("box","e8ecee",0,.4,1.56,.5,.1,.03)
		for s in [-1,1]:P.call("box",c,s*.6,.94,-.2,.05,.42,.1)
		if kind=="taxi":
			P.call("box","f2c43d",0,.5,0,1.53,.12,2.6)
			P.call("box","7fe08a",0,1.26,-.1,.42,.13,.16,1.0)
		chassis(list,1.5,3.14,.27,[-.98,.98])
	elif kind=="bus":
		P.call("box",c,0,1.2,0,1.95,1.75,6.6)
		P.call("box","fbfaf6",0,2.1,0,1.85,.16,6.4)
		P.call("box",pane,0,1.45,.1,1.99,.72,6.0,.12)
		P.call("box",pane,0,1.45,0,1.7,.86,6.64,.12)
		for i in 5:P.call("box",c,0,1.45,-2.3+i*1.15,2.01,.74,.1)
		P.call("box","ffd27a",0,1.98,3.31,1.2,.2,.03,1.0)
		P.call("box","39424f",0,.36,0,1.9,.2,6.5)
		chassis(list,1.95,6.64,.36,[-2.1,2.1])
	elif kind=="ambulance":
		list.append(["Ambulancia",Transform3D(Basis.from_scale(Vector3.ONE*1.22),Vector3.ZERO),{} if c=="f6f7ee" else {"f6f7ee":c,"de5743":"3b6fb5"}])
		for s in [-1,1]:list.append(ext.cube("fff0c4",s*.64,.73,2.06,.2,.16,.05,1.0))
	else:
		var long=LENGTH[kind]
		var tall=1.7 if kind=="truck" else 1.25
		P.call("box",c,0,.42+tall/2,-.55,1.7,tall,long-1.1)
		P.call(wedge(.92,.5,-.2),c,0,.95,long/2-.6,1.66,1.02,1.3)
		P.call(wedge(.95,.75,-.05),pane,0,1.17,long/2-.56,1.6,.46,1.1)
		P.call("box","39424f",0,.36,0,1.66,.16,long)
		if kind=="press":
			P.call("box","df5a48",0,.82,-.55,1.73,.24,long-1.1)
			list.append(["cyl",Transform3D(Basis.from_scale(Vector3(.1,.6,.1)),Vector3(0,1.95,-1.2)),"a9b7bd"])
			list.append(["cone",Transform3D(Basis(Vector3.RIGHT,-2.2)*Basis.from_scale(Vector3(1.25,.34,1.25)),Vector3(0,2.35,-1.15)),"f4f3ee"])
			list.append(["box",Transform3D(Basis(Vector3.RIGHT,-.65)*Basis.from_scale(Vector3(.05,.05,.5)),Vector3(0,2.5,-.95)),"df5a48"])
		elif kind=="health":P.call("box","2f9c7c",0,.82,-.55,1.73,.2,long-1.1)
		elif kind=="truck":P.call("box","f0b04a",0,.8,-.55,1.73,.24,long-1.1)
		chassis(list,1.66,long,.31,[-long*.3,long*.31])
	cache[key]=ext.bake(list)
	return cache[key]

func beam_mesh():
	if not cache.has("haz"):
		var pm=PlaneMesh.new()
		pm.size=Vector2(2.6,5.2)
		var arr=pm.get_mesh_arrays()
		var cc=PackedColorArray()
		cc.resize(arr[Mesh.ARRAY_VERTEX].size())
		cc.fill(Color(1,.86,.58,.6))
		arr[Mesh.ARRAY_COLOR]=cc
		var am=ArrayMesh.new()
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arr)
		cache.haz=am
	return cache.haz

const LENGTH={"car":3.2,"taxi":3.2,"van":3.9,"press":3.9,"health":3.9,"truck":4.4,"bus":6.7,"ambulance":3.9}
func vehicle(kind,c):
	var n=Node3D.new()
	add_child(n)
	part(n,vehicle_mesh(kind,c))
	var v={"node":n,"kind":kind,"speed":0.0,"top":5.0,"way":null,"go":0.0,"stop":-1.0,"pause":5.0,"wait":0.0,"len":LENGTH[kind],"stuck":0.0,"stay":false,"done":false,"rush":false,"beacon":[],"at":Vector2(999,999),"fwd":Vector2.RIGHT}
	v.beam=part(n,beam_mesh(),Vector3(0,.12,v.len/2+2.0))
	v.beam.material_override=ext.glow_floor
	v.beam.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if kind=="ambulance":
		if not cache.has("sirena"):cache.sirena=ext.bake([ext.cube("4b9bff",0,0,0,.42,.17,.24,1.0)])
		for s in [-1,1]:v.beacon.append(part(n,cache.sirena,Vector3(s*.39,1.86,.9)))
	for s in [-1,1]:
		if kind=="press":ext.text(n,"press",s*.88,1.27,-.55,.4,"30343f",s*PI/2)
		if kind=="health":ext.text(n,"health",s*.88,1.2,-.55,.27,"20594b",s*PI/2)
	return v

# Polilínea con las esquinas redondeadas.
func curve(points,r=2.4):
	var c=Curve3D.new()
	c.bake_interval=.25
	for i in points.size():
		var p=Vector3(points[i].x,0,points[i].y)
		if i==0 or i==points.size()-1:
			c.add_point(p)
			continue
		var a=Vector3(points[i-1].x,0,points[i-1].y)-p
		var q=Vector3(points[i+1].x,0,points[i+1].y)-p
		var k=minf(r,minf(a.length(),q.length())*.48)
		c.add_point(p+a.normalized()*k,Vector3.ZERO,-a.normalized()*k*.56)
		c.add_point(p+q.normalized()*k,-q.normalized()*k*.56,Vector3.ZERO)
	return c

const NEAR=18.75
const FAR=21.95
const EDGE=70.0
var lane_left
var lane_right
var er_way
func traffic_setup():
	lane_left=curve([Vector2(EDGE,NEAR),Vector2(-EDGE,NEAR)])
	lane_right=curve([Vector2(-EDGE,FAR),Vector2(EDGE,FAR)])
	er_way=curve([Vector2(EDGE,NEAR),Vector2(22,NEAR),Vector2(22,5.9),Vector2(10.15,5.9),Vector2(10.15,NEAR),Vector2(-EDGE,NEAR)],3.4)
	stop_at=er_way.get_closest_offset(Vector3(16.4,0,5.9))
	# Vehículos que ya estaban aparcados; las dos ambulancias son la cola de Urgencias.
	for p in [["car","6f86b8",25.5,5.65,PI/2,.08],["car","d8d3cb",25.5,8.35,PI/2,.08],["taxi","fbfaf6",-16.4,16.2,-PI/2,.08],["ambulance","f6f7ee",25.4,11.05,-PI/2,.08],["ambulance","f6f7ee",13.0,2.2,-PI/2,ext.DECK+.06]]:
		var v=vehicle(p[0],p[1])
		v.node.position=Vector3(p[2],p[5],p[3])
		v.node.rotation.y=p[4]
		v.beam.visible=false
		if p[0]=="ambulance":
			v.node.visible=false
			waiting.append(v)
	for i in 2:
		crew.append(person(["nurse","aux"][i],[3,1][i]))
		crew[i].root.visible=false
	gurney=Node3D.new()
	add_child(gurney)
	gurney.scale=Vector3.ONE*.95
	gurney.visible=false
	part(gurney,ext.part_mesh("Cama"))
	part(gurney,ext.bake([["Manta",ONE,{}],["Pijama1",ONE,{}],["Paciente1",Transform3D(Basis(Vector3.RIGHT,-1.17)*Basis.from_scale(Vector3.ONE*.835),Vector3(0,.874,-.486)),{}],["Parpados",Transform3D(Basis(Vector3.RIGHT,-1.17)*Basis.from_scale(Vector3.ONE*.835),Vector3(0,.874,-.486)),{}]]))

func launch(kind,c,way,go=0.0,speed=5.0):
	var v=vehicle(kind,c)
	v.way=way
	v.go=go
	v.top=speed
	v.speed=speed
	cars.append(v)
	place(v)
	return v

func remove(v):
	cars.erase(v)
	for k in ["press","health"]:
		if ext.signs.has(k):ext.signs[k]=ext.signs[k].filter(func(l):return is_instance_valid(l) and not v.node.is_ancestor_of(l))
	v.node.queue_free()

func place(v):
	var l=v.way.get_baked_length()
	var p=v.way.sample_baked(v.go)
	var d=(v.way.sample_baked(minf(v.go+.7,l))-v.way.sample_baked(maxf(v.go-.7,0))).normalized()
	var h=v.len*.3
	var y0=ext.deck_y(p.x+d.x*h,p.z+d.z*h)
	var y1=ext.deck_y(p.x-d.x*h,p.z-d.z*h)
	if v.stay and p.z<17:
		y0=.08
		y1=.08
	v.node.position=Vector3(p.x,(y0+y1)/2,p.z)
	v.node.rotation=Vector3(-atan2(y0-y1,h*2),atan2(d.x,d.z),0)
	v.fwd=Vector2(d.x,d.z)
	v.at=Vector2(p.x,p.z)

func ahead(v,at,reach,side):
	var r=at-v.at
	var a=r.dot(v.fwd)
	return a>0 and a<reach and absf(r.x*v.fwd.y-r.y*v.fwd.x)<side

func blocked(v):
	for o in cars:
		if o==v or not ahead(v,o.at,(v.len+o.len)/2+1.1,1.25):continue
		# Si se cortan el paso, cede uno solo.
		if o.fwd.dot(v.fwd)<.3 and v.go>o.go:continue
		return true
	if ext.walker!=null and ahead(v,ext.walker,v.len/2+1.9,1.35):return true
	for w in walkers:
		if w.root.visible and ahead(v,Vector2(w.root.position.x,w.root.position.z),v.len/2+1.9,1.35):return true
	return false

func drive(v,dt):
	var l=v.way.get_baked_length()
	if v.stay and v.go>=l-.05:
		v.speed=0.0
		return
	if v.wait>0:
		v.wait-=dt
		v.speed=0.0
		if v.wait<=0:v.stop=-1.0
		return
	var want=v.top
	# En la rampa y las curvas, más despacio.
	if v.kind=="ambulance" and v.at.y<17.5:want=2.6
	if v.stop>=0:want=minf(want,sqrt(maxf(0,v.stop-v.go)*4.0)+.15)
	if v.stay:want=minf(want,sqrt(maxf(0,l-v.go)*4.0)+.12)
	# Tras un rato parado sigue igualmente: nadie se queda bloqueado para siempre.
	if v.stuck<5 and blocked(v):
		want=0.0
		v.stuck+=dt
	else:v.stuck=maxf(0,v.stuck-dt*.6)
	v.speed=move_toward(v.speed,want,dt*(9.0 if want<v.speed else 3.2))
	v.go=minf(v.go+v.speed*dt,l)
	if v.stop>=0 and v.go>=v.stop-.08:
		v.wait=v.pause
		if v.kind=="ambulance":bringing=0.0
	if v.go>=l-.05 and not v.stay:v.done=true
	place(v)

# Dos sanitarios salen con la camilla a recibir a la ambulancia.
func stretcher(dt):
	if bringing>=0:bringing+=dt
	var t=bringing
	var back=clampf((t-3.6)/3.0,0,1)
	var on=t>=0 and back<1
	var z=lerpf(-1.3,4.0,clampf(t/2.4,0,1)) if t<3.6 else lerpf(4.0,-1.6,back)
	gurney.visible=on and t>2.9
	gurney.position=Vector3(16.8,ext.DECK+.06,z)
	for i in 2:
		var c=crew[i]
		c.root.visible=on
		if not on:continue
		c.root.position=Vector3(16.8+(i*2-1)*.72,ext.DECK+.06,z-.1)
		c.root.rotation.y=0.0 if t<3.2 else PI
		c.pose="walk" if t<2.4 or t>3.6 else "care"
		pose(c,t*1.2)
	if not on:bringing=-1.0

# ── Lo que manda la partida ──────────────────────────────────────────────────
const BAYS={"press":["press","fbfaf6",-9.45],"health":["health","fbfaf6",5.9],"audit":["car","30343f",-5.95],"truck":["truck","e9e4d8",-12.95]}
func bay_way(x):return curve([Vector2(EDGE,NEAR),Vector2(x+7.5,NEAR),Vector2(x+2.6,16.25),Vector2(x,16.25)],2.2)
func leave_way(x):return curve([Vector2(x,16.25),Vector2(x-2.4,16.25),Vector2(x-7.2,NEAR),Vector2(-EDGE,NEAR)],2.2)

func set_state(s,fresh):
	state=s
	for id in BAYS:
		var on=s.get(id,false)
		var d=BAYS[id]
		if on and not parked.has(id):
			# Si ya estaba al asomarse, está aparcado; si llega ahora, se le ve llegar.
			var way=bay_way(d[2])
			var l=way.get_baked_length()
			var v=launch(d[0],d[1],way,l if fresh or frozen else maxf(0,l-46.0))
			v.stay=true
			place(v)
			parked[id]=v
		elif not on and parked.has(id):
			var v=parked[id]
			parked.erase(id)
			if fresh or frozen:remove(v)
			else:
				v.way=leave_way(d[2])
				v.go=0.0
				v.stay=false
	for w in waiting:w.node.visible=s.get("erQueue",false)
	if frozen:return
	arrivals.append_array(s.get("arrivals",[]))
	if arrivals.size()>3:arrivals=arrivals.slice(-3)
	if s.get("discharge",false):go_home()

func ambulance_free():
	for v in cars:
		if v.kind=="ambulance" and v.go<stop_at+26:return false
	return true

func send_ambulance(kind,go=0.0):
	var v=launch("ambulance","f7c945" if kind=="transfer" else "f6f7ee",er_way,go,6.0)
	v.stop=stop_at
	v.pause=7.5
	v.rush=kind!="transfer"
	return v

# Un alta: alguien sale por la puerta con un globo, acompañado.
func go_home():
	var n=0
	for a in walkers:
		if a.has("path") or a.delay<=0 or n>1 or (n==0 and a.held not in ["","balloon"]):continue
		a.delay=0.0
		start(a)
		a.way=OUT+[Vector2(3,14.9),Vector2(38,15.1)]
		measure(a)
		a.side=-.3+.6*n
		a.speed=.95
		if n==0:hold(a,"balloon")
		n+=1

func sits(a):return fposmod(sin(a.slot*12.9+floorf(hour/2.0)*4.7)*43758.5,1.0)<crowd()*.85

func animate(dt,quiet):
	if frozen!=quiet:
		frozen=quiet
		if frozen:freeze()
	for a in seated:a.root.visible=sits(a)
	if frozen:return
	time+=dt
	for a in walkers:
		walk(a,dt)
		if a.root.visible:pose(a,a.go*1.05)
	for a in seated+still:
		if a.root.is_visible_in_tree():pose(a)
	traffic(dt)
	stretcher(dt)

func traffic(dt):
	next_car-=dt
	if next_car<=0:
		var right=rng.randf()<.55
		var from=Vector2(-EDGE if right else EDGE,FAR if right else NEAR)
		var clear=cars.size()<(6 if ext.lite else 9)
		for v in cars:
			if v.at.distance_to(from)<12:clear=false
		if clear:
			var kind=["car","car","car","van","taxi"][rng.randi()%5]
			var paint="fbfaf6" if kind=="taxi" else ["6f86b8","d95f4e","f0b04a","5f9f8d","e6e1d8","8a6bb0","39546b"][rng.randi()%7]
			launch(kind,paint,lane_right if right else lane_left,0.0,rng.randf_range(4.6,5.6))
		next_car=rng.randf_range(2.2,6.5)/maxf(.22,crowd())
	next_bus-=dt
	if next_bus<=0:
		var v=launch("bus","1b8f97",lane_left,0.0,4.6)
		v.stop=EDGE+24.5
		next_bus=rng.randf_range(50,80)
	next_er-=dt
	if ambulance_free():
		if arrivals.size():send_ambulance(arrivals.pop_front(),34.0)
		elif next_er<=0:
			send_ambulance("transfer" if state.get("transfer",false) else "er",26.0)
			next_er=rng.randf_range(24,44)*(.55 if state.get("erQueue",false) or state.get("flu",false) else 1.0)
	for v in cars.duplicate():
		drive(v,dt)
		v.beam.visible=night>.2
		for i in v.beacon.size():v.beacon[i].visible=not v.rush or v.go>v.stop+.5 and v.stop<0 or fmod(time*3.2+i*.5,1.0)<.5
		if v.done:remove(v)

# Movimiento reducido: una escena quieta y completa, sin nadie a medio paso.
func freeze():
	for v in cars.duplicate():
		if v.stay:
			v.go=v.way.get_baked_length()
			place(v)
		else:remove(v)
	launch("car","d95f4e",lane_right,58.0)
	launch("car","6f86b8",lane_left,96.0)
	send_ambulance("er",stop_at)
	bringing=-1.0
	stretcher(0)
	for i in walkers.size():
		var w=walkers[i]
		w.delay=0.0
		start(w,true)
		walk(w,0.0)
		show_walker(w,float(i)/walkers.size()<=crowd())
		w.pose="stand"
		pose(w)
	for a in still+seated:pose(a)
