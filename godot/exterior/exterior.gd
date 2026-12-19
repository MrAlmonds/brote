extends Node3D
# El exterior del hospital: edificio, parque, calle y Urgencias. Es una escena aparte de la planta: mientras se
# mira la calle la planta no se dibuja, y al revés. Todo se genera aquí con cajas, cilindros y esferas, y la
# gente sale de las mismas piezas que el personal de la planta. Solo refleja lo que la web dice que se sabe.
const Vida=preload("res://exterior/vida.gd")
const STONE="dedbe0"
const PALE="ebe7e2"
const CURB="c2c0c8"
const ASPHALT="4c5361"
const GRASS="83b98e"
const GRASS2="74ad84"
const WALL="e9e4d8"
const WALL2="ded9d0"
const BAND="388e96"
const ROOF="a9a3bd"
const WHITE="fbfaf6"
const NAVY="284052"
const OAK="b97b4c"
const RED="df5a48"
const STEEL="a9b7bd"
const WARM="ffe2a6"
const H0=2.2
const H=1.75
const DECK=.3

var kit={}
var shapes={}
var buckets={}
var panes=[]
var pools=[]
var halos=[]
var solid
var leafy
var glass
var glow_floor
var glow_air
var sky_mat
var water
var wings
var signs={}
var props={}
var life
var root
var clouds
var cloud_mat
var sky
var flock
var built=false
var clock=0.0
var night=0.0
var words={}
var lite=false
var lamps=[]
var doors=[]
var part_cache={}

func shader(path):
	var m=ShaderMaterial.new()
	m.shader=load("res://exterior/"+path+".gdshader")
	return m

func build(parts,small):
	if built:return
	built=true
	kit=parts
	lite=small
	root=Node3D.new()
	add_child(root)
	solid=shader("solido")
	leafy=shader("solido")
	leafy.set_shader_parameter("facetas",1.0)
	glass=shader("ventana")
	glow_floor=shader("halo")
	glow_air=shader("halo")
	glow_air.set_shader_parameter("cartel",1.0)
	sky_mat=shader("cielo")
	water=shader("agua")
	wings=shader("ave")
	shapes.box=BoxMesh.new()
	shapes.cyl=cylinder(.5,.5,14)
	shapes.cone=cylinder(0.0,.5,12)
	shapes.roof=Vida.frustum(.001,.001,0.0)
	var leaf=SphereMesh.new()
	leaf.radius=.5
	leaf.height=1.0
	leaf.radial_segments=9
	leaf.rings=5
	shapes.leaf=leaf
	ground()
	park()
	building()
	emergency()
	city()
	flush(root)
	glazing()
	lights()
	sky_dome()
	fountain_water()
	birds()
	life=Vida.new()
	add_child(life)
	life.setup(self)
	props_setup()

func cylinder(top,bottom,sides):
	var m=CylinderMesh.new()
	m.top_radius=top
	m.bottom_radius=bottom
	m.height=1.0
	m.radial_segments=sides
	m.rings=1
	return m

# ── Piezas ───────────────────────────────────────────────────────────────────
# `shine`: 0 = mate; 1 = luce de noche (viaja en el alfa del color).
func put(shape,c,x,y,z,w,h,d,basis=Basis.IDENTITY,shine=0.0):
	if not buckets.has(shape):buckets[shape]=[]
	var col=Color(c)
	col.a=1.0-shine
	buckets[shape].append([Transform3D(basis*Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z)),col])
func b(c,x,y,z,w,h,d,turn=0.0,shine=0.0):
	put("box",c,x,y,z,w,h,d,Basis(Vector3.UP,turn) if turn else Basis.IDENTITY,shine)
func cyl(c,x,y,z,r,h,shine=0.0):put("cyl",c,x,y,z,r*2,h,r*2,Basis.IDENTITY,shine)
func ball(c,x,y,z,w,h,d):put("leaf",c,x,y,z,w,h,d,Basis(Vector3.UP,x*3.1+z))

func flush(parent):
	for shape in buckets:
		var list=buckets[shape]
		var mm=MultiMesh.new()
		mm.transform_format=MultiMesh.TRANSFORM_3D
		mm.use_colors=true
		mm.mesh=shapes[shape]
		mm.instance_count=list.size()
		for i in list.size():
			mm.set_instance_transform(i,list[i][0])
			mm.set_instance_color(i,list[i][1])
		var mi=MultiMeshInstance3D.new()
		mi.multimesh=mm
		mi.material_override=leafy if shape=="leaf" else solid
		parent.add_child(mi)
	buckets.clear()

func text(parent,key,x,y,z,size,color,turn=0.0):
	var l=Label3D.new()
	l.font_size=96
	l.outline_size=10
	l.pixel_size=size/96.0
	l.modulate=Color(color)
	l.outline_modulate=Color(color)
	l.position=Vector3(x,y,z)
	l.rotation.y=turn
	l.double_sided=false
	l.text=str(words.get(key,""))
	parent.add_child(l)
	if not signs.has(key):signs[key]=[]
	signs[key].append(l)
	return l

func set_words(w):
	words=w
	for k in signs:
		for l in signs[k]:
			if is_instance_valid(l):l.text=str(w.get(k,""))

# ── Terreno ──────────────────────────────────────────────────────────────────
func slab(c,x0,z0,x1,z1,top,thick=.3):b(c,(x0+x1)/2.0,top-thick/2,(z0+z1)/2.0,x1-x0,thick,z1-z0)

func ground():
	slab(GRASS2,-120,-110,120,60,-.04)
	slab(GRASS,-34,-10,34,14,0,.2)
	slab(CURB,-120,13.9,120,17.1,.05)
	slab(STONE,-120,14,120,16.9,.07)
	slab(ASPHALT,-120,17.1,120,23.6,.02)
	slab(CURB,-120,23.6,120,26.2,.05)
	slab(STONE,-120,23.8,120,26.2,.07)
	for i in 60:
		if absf(-118+i*4.0)>3.4:b("f2d27a",-118+i*4.0,.026,20.35,1.7,.012,.11)
	for i in 8:b(WHITE,-2.03+i*.58,.03,20.35,.34,.014,6.1)
	for i in 70:b("cbc8d0",-70+i*2.0,.072,15.45,.03,.006,2.9)
	# Bahías de parada junto a la acera.
	slab("5a6170",-18.2,15.3,-4.2,17.12,.078,.1)
	slab("5a6170",3.4,15.3,8.4,17.12,.078,.1)
	for x in [-18.2,-14.7,-11.2,-7.7,-4.2,3.4,8.4]:b(WHITE,x,.083,16.2,.08,.01,1.75)
	# Explanada y paseo central.
	slab(STONE,-10.5,-.2,9.4,3.9,.06)
	slab(STONE,-2.7,3,2.7,14.1,.061)
	cyl(CURB,0,.03,9,4.95,.08)
	cyl(STONE,0,.04,9,4.75,.08)
	cyl("cfc9d2",0,.045,9,3.5,.08)
	cyl(STONE,0,.05,9,3.3,.08)
	for i in 24:
		var a=i*TAU/24
		b("cbc8d0",4.0*cos(a),.084,9+4.0*sin(a),1.3,.008,.04,-a)

func tree(x,z,s,kind):
	var tones=[["4f9377","5fa583","79bb8d"],["6da677","8abf7c","a5cf86"],["e08a4a","ee9f55","f6b76c"],["3f7f72","4c9080","5fa48d"]][kind%4]
	if kind%4==3:
		cyl("7f654e",x,.5*s,z,.13*s,1.0*s)
		for i in 4:put("cone",tones[mini(i,2)],x,(1.15+i*.72)*s,z,(2.2-i*.45)*s,1.25*s,(2.2-i*.45)*s)
		return
	cyl("8a6a50",x,.8*s,z,.14*s,1.6*s)
	for i in 5:
		var a=i*2.4+x
		var r=.62 if i<3 else .22
		ball(tones[i%3],x+cos(a)*r*s,(1.9+i*.28)*s,z+sin(a)*r*s,(1.75-i*.12)*s,(1.45-i*.06)*s,(1.7-i*.12)*s)

func bush(x,z,s,c="4f9377"):
	ball(c,x,.26*s,z,.95*s,.8*s,.85*s)
	ball("6cae86",x+.32*s,.2*s,z+.12*s,.6*s,.55*s,.6*s)

const PETALS=["f0695a","f7c14f","f6f3ee","c78be0","f49ab8","ff9a55"]
func flowers(x,z,w,d,seed_value):
	b(CURB,x,.11,z,w+.16,.2,d+.16)
	b("6b4d3c",x,.2,z,w,.06,d)
	for i in int(w*d*7.0):
		var px=x+(fposmod(i*.618+seed_value*.37,1.0)-.5)*(w-.14)
		var pz=z+(fposmod(i*.414+seed_value*.71,1.0)-.5)*(d-.12)
		ball("5fa583",px,.27,pz,.26,.2,.26)
		ball(PETALS[(i+seed_value)%PETALS.size()],px,.385+.03*(i%3),pz,.16,.13,.16)

func bench(x,z,turn):
	var o=Basis(Vector3.UP,turn)
	var at=Vector3(x,0,z)
	for j in 3:
		var p=at+o*Vector3(0,.37,-.14+j*.15)
		put("box",OAK,p.x,p.y,p.z,1.7,.05,.12,o)
	for j in 2:
		var p=at+o*Vector3(0,.55+j*.16,-.28-.03*j)
		put("box",OAK,p.x,p.y,p.z,1.7,.12,.045,o)
	for s in [-1,1]:
		var p=at+o*Vector3(s*.66,.18,-.02)
		put("box",NAVY,p.x,p.y,p.z,.07,.36,.42,o)
		p=at+o*Vector3(s*.66,.5,-.3)
		put("box",NAVY,p.x,p.y,p.z,.06,.5,.05,o)

func lamp(x,z,tall=2.5,arm=0.0):
	cyl(NAVY,x,.1,z,.13,.2)
	cyl(NAVY,x,tall/2,z,.045,tall)
	if arm:
		b(NAVY,x,tall,z+arm/2,.07,.07,absf(arm))
		b(WARM,x,tall-.07,z+arm*.9,.2,.07,.5,0.0,1.0)
		pools.append([x,z+arm,4.6,.55])
		halos.append([x,tall-.12,z+arm*.9,1.7,.5])
		return
	cyl(NAVY,x,tall+.34,z,.2,.05)
	cyl(WARM,x,tall+.16,z,.14,.3,1.0)
	cyl(NAVY,x,tall,z,.16,.05)
	pools.append([x,z,3.4,.62])
	halos.append([x,tall+.16,z,1.5,.75])

# ── Parque ───────────────────────────────────────────────────────────────────
func park():
	# Sendero ovalado con un árbol grande en el centro, unido a la plaza y a la acera.
	var c=Vector2(-14.2,8.6)
	for i in 40:
		var p=c+Vector2(cos(i*TAU/40)*6.2,sin(i*TAU/40)*3.5)
		var q=c+Vector2(cos((i+1)*TAU/40)*6.2,sin((i+1)*TAU/40)*3.5)
		b(PALE,(p.x+q.x)/2,.028+.002*(i%2),(p.y+q.y)/2,p.distance_to(q)+.28,.07,1.3,-atan2(q.y-p.y,q.x-p.x))
	slab(PALE,-8.6,8.1,-4.3,9.6,.066)
	slab(PALE,-15,11.6,-13.4,14.1,.064)
	slab(PALE,-15,3,-13.4,5.6,.064)
	slab(PALE,-15,2.2,-10,3.5,.063)
	slab(PALE,4.3,8.2,8.6,9.4,.064)
	tree(-14.2,8.5,1.75,0)
	# Primer plano: setos y flores al otro lado de la calle.
	for i in 30:
		var fx=-44+i*3.0
		if absf(fx)<2.5:continue
		bush(fx,27.2+.3*(i%3),1.15,["4f9377","5a9d7e","6da677"][i%3])
		for k in 3:ball(PETALS[(i+k)%6],fx+1.3+k*.28,.16,26.9+.22*(k%2),.2,.2,.2)
	for i in 14:
		var a=i*TAU/14
		ball(PETALS[i%6],-14.2+cos(a)*1.25,.16,8.5+sin(a),.3,.26,.3)
		ball("5fa583",-14.2+cos(a+.2)*1.5,.1,8.5+sin(a+.2)*1.2,.4,.26,.4)
	for t in [[-22.5,11.5,1.35,1],[-23.5,6,1.5,0],[-21.3,3.2,1.1,2],[-9.3,12.2,1.05,1],[-9.2,5.4,1.0,2],[-18.6,12.9,1.0,3],[-26,9.5,1.3,3],[-28.5,12.4,1.4,0],[-28,4,1.6,1],[-32,8,1.5,2],[7.4,6.6,.95,1],[29,8,1.5,1],[31.5,12,1.35,0],[28.5,3,1.5,3],[34,5,1.6,2]]:
		tree(t[0],t[1],t[2],t[3])
	for p in [[-17.6,4.1,.3],[-10.9,4.6,-.25],[-19.9,11.6,PI-.35],[-10.4,12.2,PI+.3],[-3.9,5.6,.85],[3.9,5.6,-.85],[-4.2,12.2,PI-.8],[4.2,12.2,PI+.8]]:bench(p[0],p[1],p[2])
	for s in [-1,1]:
		flowers(s*5.7,3.0 if s<0 else 3.2,3.4,.8,3+s)
		flowers(s*3.55,13.45,1.0,.6,7+s)
	flowers(-19,8.6,1.2,2.4,5)
	flowers(6.5,10.9,2.6,.8,9)
	for i in 9:bush(-20.3+i*1.25,.15,1.0,"4f9377" if i%2 else "5a9d7e")
	for i in 3:bush(5.2+i*1.2,.5,1.0)
	for i in 13:bush(-34+i*.95,13.3,.9,"5a9d7e")
	for p in [[-7.2,4.4],[-3.4,4.4],[3.4,4.4],[7.2,4.4],[-4.9,12.1],[4.9,12.1],[-12,12.9],[-20.6,9],[-16.6,4.6]]:lamp(p[0],p[1])
	for x in [-48,-34,-20.8,-3.1,9.1,25.5,40,54]:lamp(x,14.35,4.3,1.6)
	for p in [[-5.2,5.0],[5.3,12.4],[-16.0,13.0]]:
		cyl(BAND,p[0],.3,p[1],.17,.5)
		cyl(NAVY,p[0],.57,p[1],.19,.06)
	for i in 4:
		var x=5.0+i*.62
		b(STEEL,x,.35,1.5,.04,.6,.04)
		b(STEEL,x,.35,2.1,.04,.6,.04)
		b(STEEL,x,.65,1.8,.04,.04,.64)
	for i in [0,2,3]:bike(5.16+i*.62,1.8,[RED,BAND,"f0b04a","6a78c9"][i])
	# Fuente.
	cyl(CURB,0,.2,9,1.85,.4)
	cyl("f1efec",0,.41,9,1.9,.07)
	cyl("6fb7cf",0,.43,9,1.62,.06,.35)
	cyl(CURB,0,.6,9,.22,.9)
	cyl("f1efec",0,1.06,9,.72,.14)
	cyl("8fcde0",0,1.14,9,.6,.04,.35)
	cyl(CURB,0,1.3,9,.11,.4)
	ball("f1efec",0,1.56,9,.3,.3,.3)
	pools.append([0,9,5.0,.5])
	# Parada de autobús.
	var sx=-25.5
	for a in [-1.2,1.2]:b(NAVY,sx+a,1.05,14.5,.08,2.1,.08)
	b(BAND,sx,2.14,14.85,3.0,.1,1.15)
	b("bfdbe2",sx,1.1,14.45,2.5,1.5,.04)
	b(OAK,sx,.37,14.75,1.8,.07,.36)
	for a in [-.7,.7]:b(NAVY,sx+a,.18,14.75,.06,.36,.3)
	b("f5f1e6",sx+1.22,1.1,14.95,.06,1.5,.8,0.0,.75)
	pools.append([sx,15,3.0,.5])
	b(NAVY,sx-2.1,1.2,15.9,.06,2.4,.06)
	b(BAND,sx-2.1,2.3,15.9,.5,.5,.07)

func bike(x,z,c):
	var flat=Basis(Vector3.BACK,PI/2)
	for s in [-1,1]:
		put("cyl",NAVY,x,.27,z+s*.34,.5,.05,.5,flat)
		put("cyl",STEEL,x,.27,z+s*.34,.36,.06,.36,flat)
	put("box",c,x,.42,z,.05,.05,.62,Basis(Vector3.RIGHT,.15))
	b(c,x,.48,z-.18,.05,.42,.05)
	b(NAVY,x,.7,z-.2,.1,.05,.22)
	b(NAVY,x,.72,z+.32,.4,.04,.05)

# ── Edificio: la torre tiene las cinco plantas reales del hospital ───────────
func floor_y(f):return 0.0 if f==0 else H0+(f-1)*H

func free_tower(f,x):return not((f==0 and absf(x)<3.7) or (f==1 and absf(x)<3.5))
func free_wing(f,x):return not(f==0 and x>9.6 and x<23.4) and not(f==1 and x>9.6 and x<23.4)

func wing(x0,x1,floors,depth,wall,z=0.0,open=Callable()):
	depth=float(depth)
	var w=x1-x0
	var cx=(x0+x1)/2.0
	var top=floor_y(floors)
	b(wall,cx,top/2,z-depth/2,w,top,depth)
	b("b9b3c6",cx,.2,z-depth/2,w+.1,.4,depth+.1)
	b(ROOF,cx,top+.1,z-depth/2,w+.4,.22,depth+.4)
	b("c9c4d6",cx,top+.215,z-depth/2,w-.1,.04,depth-.1)
	for f in range(1,floors):b(BAND,cx,floor_y(f)-.04,z-depth/2,w+.08,.1,depth+.08)
	var n=int((w-.5)/1.72)
	for f in floors:
		var y=floor_y(f)+(1.22 if f==0 else .95)
		for i in n:
			var x=x0+.3+(w-.6)*(i+.5)/n
			if open.is_null() or open.call(f,x):window(x,y,z,f*11+i,f)
		for side in [-1,1]:
			var sx=x0 if side<0 else x1
			for i in int(depth/2.1):
				var sz=z-1.2-i*2.1
				b(WHITE,sx+side*.02,y,sz,.08,1.12,1.1)
				panes.append([Transform3D(Basis(Vector3.UP,side*PI/2)*Basis.from_scale(Vector3(.94,.94,.06)),Vector3(sx+side*.06,y,sz)),f*5+i+int(x0)])
				b(WHITE,sx+side*.1,y+.6,sz,.22,.07,1.36)

# La ventana de la portada: marco blanco, cristal, dintel, lama y persiana.
func window(x,y,z,seed_value,f):
	b(WHITE,x,y,z+.02,1.09,1.12,.09)
	panes.append([Transform3D(Basis.from_scale(Vector3(.91,.94,.05)),Vector3(x,y,z+.065)),seed_value])
	b(WHITE,x,y,z+.1,.91,.04,.04)
	b(STEEL,x+.16,y,z+.1,.035,.94,.045)
	for n in 2+absi(seed_value*3)%4:b("d8d8d2",x,y+.43-n*.066,z+.11,.93,.028,.035)
	b(STEEL,x-.7,y+.02,z+.05,.055,1.5 if f else 1.7,.16)
	b(WHITE,x,y+.64,z+.13,1.48,.08,.34)
	b(WHITE,x,y-.61,z+.1,1.3,.065,.24)

func building():
	wing(-9,9,5,8,WALL,0.0,free_tower)
	wing(-21.5,-9,4,7,WALL2,-.7)
	wing(9,26,3,7,WALL2,-.7,free_wing)
	for x in [-8.9,8.9]:b(WHITE,x,4.6,.06,.34,9.3,.3)
	# Vestíbulo iluminado detrás de las puertas.
	b("f7e0ae",0,1.0,.03,6.6,2.0,.1,0.0,.8)
	b("c98f5a",0,.62,.1,2.3,.62,.06,0.0,.5)
	for x in [-2.6,2.6]:
		cyl(BAND,x,.3,.12,.13,.36)
		ball("6cae86",x,.72,.12,.5,.7,.1)
	for x in [-3.3,-2.2,-1.1,1.1,2.2,3.3]:b(NAVY,x,1.0,.14,.07,2.0,.1)
	b(NAVY,0,2.02,.14,6.7,.1,.12)
	b(NAVY,0,1.55,.14,6.7,.05,.08)
	sliding(0,0,.2,Vector2(0,.3))
	# Marquesina sobre dos pilares.
	b(WHITE,0,2.42,1.75,9.4,.24,3.5)
	b(BAND,0,2.25,3.45,9.45,.16,.14)
	b("f3ead2",0,2.28,1.75,8.6,.03,2.9,0.0,.55)
	for x in [-4.2,4.2]:
		b(WHITE,x,1.15,3.1,.3,2.3,.3)
		b("b9b3c6",x,.14,3.1,.42,.28,.42)
	for i in 4:b(WARM,-3+i*2.0,2.25,2.0,.5,.05,.3,0.0,1.0)
	pools.append([0,2.4,6.2,.95])
	slab("e4e0e4",-5,-.1,5,3.5,.08,.14)
	slab("6f7a86",-1.5,.5,1.5,2.0,.092,.02)
	# Rótulo del hospital.
	b(BAND,0,3.28,.12,6.4,.95,.16)
	text(root,"hospital",.35,3.27,.215,.66,"ffffff")
	b(WHITE,-2.65,3.28,.22,.56,.17,.05,0.0,.8)
	b(WHITE,-2.65,3.28,.22,.17,.56,.05,0.0,.8)
	# Cruz en la azotea, como en la portada.
	var top=floor_y(5)
	for x in [-1.1,1.1]:b(STEEL,x,top+.5,-2,.1,.9,.1)
	b(WHITE,0,top+1.65,-2,3.1,2.0,.2)
	b(RED,0,top+1.65,-1.88,1.6,.46,.08,0.0,.75)
	b(RED,0,top+1.65,-1.88,.46,1.6,.08,0.0,.75)
	halos.append([0,top+1.65,-1.5,5.0,.35])
	for p in [[-6,-3.5,5],[6,-4,5],[-14,-3.4,4],[-18.4,-4,4]]:
		var y=floor_y(p[2])
		b("d3d6da",p[0],y+.5,p[1],1.5,.75,1.1)
		for i in 4:b("aab4ba",p[0],y+.3+i*.14,p[1]+.57,1.2,.05,.03)
	for i in 4:
		for j in 2:put("box","31536e",-18.8+i*2.0,floor_y(4)+.48,-2.1-j*2.0,1.7,.06,1.2,Basis(Vector3.RIGHT,.42))
	# Helipuerto sobre el ala de Urgencias.
	var hy=floor_y(3)+.24
	cyl("8d93a1",19,hy,-4.2,2.5,.1)
	cyl(WHITE,19,hy+.02,-4.2,2.2,.1)
	cyl("8d93a1",19,hy+.04,-4.2,2.0,.1)
	for s in [-1,1]:b(WHITE,19+s*.55,hy+.1,-4.2,.28,.02,1.9)
	b(WHITE,19,hy+.1,-4.2,1.1,.02,.28)
	for i in 8:b("ffca6b",19+cos(i*TAU/8)*2.35,hy+.1,-4.2+sin(i*TAU/8)*2.35,.12,.1,.12,0.0,1.0)

func cube(c,x,y,z,w,h,d,shine=0.0):return ["box",Transform3D(Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z)),c,shine]

func sliding(x,y,z,at):
	if not shapes.has("door"):
		shapes.door=bake([cube(NAVY,-.5,.75,0,.06,1.5,.05),cube(NAVY,.5,.75,0,.06,1.5,.05),cube(NAVY,0,1.48,0,1.06,.06,.05),cube(NAVY,0,.05,0,1.06,.1,.05),cube(STEEL,0,.8,.03,.05,.34,.09)])
		var pane=BoxMesh.new()
		pane.size=Vector3(.96,1.4,.02)
		var mat=StandardMaterial3D.new()
		mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color=Color(.68,.88,.93,.34)
		mat.roughness=.1
		pane.material=mat
		shapes.pane=pane
	for s in [-1,1]:
		var leaf=Node3D.new()
		root.add_child(leaf)
		leaf.position=Vector3(x+s*.54,y,z)
		var m=MeshInstance3D.new()
		m.mesh=shapes.door
		m.material_override=solid
		leaf.add_child(m)
		var g=MeshInstance3D.new()
		g.mesh=shapes.pane
		g.position.y=.76
		g.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		leaf.add_child(g)
		doors.append({"node":leaf,"x":leaf.position.x,"dir":s,"at":at,"open":0.0})

# ── Urgencias ────────────────────────────────────────────────────────────────
# Altura del suelo bajo una rueda: la rampa sube hasta el muelle de ambulancias.
func deck_y(x,z):
	if x<8.6 or x>23.6 or z>13.2:return .02
	return .02+(DECK-.02)*(1.0-smoothstep(8.0,13.0,z))

func ramp(x0,x1):
	var n=10
	for i in n:
		var z0=8.0+5.2*i/n
		var z1=8.0+5.2*(i+1)/n
		var y0=deck_y(x0+.1,z0)
		var y1=deck_y(x0+.1,z1)
		put("box",ASPHALT,(x0+x1)/2.0,(y0+y1)/2-.15,(z0+z1)/2,x1-x0,.3,5.2/n+.03,Basis(Vector3.RIGHT,atan2(y0-y1,z1-z0)))
	slab(ASPHALT,x0,13.1,x1,17.2,.074,.2)

func emergency():
	slab(ASPHALT,8.8,3.4,23.4,8.1,DECK)
	ramp(8.8,11.5)
	ramp(20.6,23.4)
	slab("e2dee2",9.4,-.8,23.0,3.5,DECK+.06,.5)
	b("f0c24f",16.2,DECK+.065,3.4,13.4,.02,.14)
	# Isleta ajardinada con el tótem de Urgencias.
	slab(CURB,11.5,8.1,20.6,14.1,.3,.5)
	slab(GRASS,11.7,8.3,20.4,13.9,.33,.1)
	slab(STONE,16.0,8.1,17.6,14.1,.345,.1)
	tree(19.2,10.2,.95,1)
	tree(12.5,9.4,.8,0)
	flowers(14.2,13.0,3.2,.7,4)
	for p in [[18.6,13.1],[19.4,12.4],[12.4,11.4]]:bush(p[0],p[1],1.0)
	b(RED,14.2,1.45,11.6,3.3,2.0,.34,0.0,.35)
	b(WHITE,14.2,.5,11.6,3.4,.16,.4)
	for x in [-1.3,1.3]:b(NAVY,14.2+x,.4,11.6,.16,.6,.2)
	text(root,"er",14.2,1.92,11.79,.5,"ffffff")
	b(WHITE,13.25,1.05,11.79,.5,.15,.03,0.0,.9)
	b(WHITE,13.25,1.05,11.79,.15,.5,.03,0.0,.9)
	b(WHITE,14.75,1.05,11.8,.75,.16,.03,0.0,.9)
	for s in [-1,1]:put("box",WHITE,15.01,1.05+s*.12,11.8,.42,.15,.03,Basis(Vector3.BACK,-s*.75),.9)
	pools.append([14.2,12.6,3.6,.5])
	# Marcas en el suelo.
	for i in 5:b(WHITE,16.1+i*.36,DECK+.006,5.8,.2,.012,3.6)
	for x in [10.15,22.0]:
		for i in 3:b(WHITE,x,.084,14.0+i*.95,.1,.01,.5)
	for r in [[12.4,15.6],[18.3,20.4]]:
		for z in [4.5,7.5]:b(RED,(r[0]+r[1])/2,DECK+.007,z,r[1]-r[0],.012,.1)
	# Fachada acristalada, rótulo y puertas automáticas.
	b("f9e6bb",16.3,1.25,-.64,11.8,1.75,.12,0.0,.85)
	for i in 12:b(NAVY,10.5+i*1.054,1.25,-.55,.07,1.75,.1)
	b(NAVY,16.3,2.1,-.55,11.9,.1,.12)
	sliding(16.8,DECK+.05,-.42,Vector2(16.8,0))
	b(WHITE,16.2,2.9,2.5,13.2,.24,5.9)
	b(RED,16.2,3.4,5.35,8.6,1.05,.24,0.0,.3)
	text(root,"er",16.75,3.39,5.48,.86,"ffffff")
	b(WHITE,12.75,3.4,5.49,.66,.2,.04,0.0,.9)
	b(WHITE,12.75,3.4,5.49,.2,.66,.04,0.0,.9)
	b(RED,16.2,2.9,5.5,13.25,.28,.12,0.0,.4)
	b("f3ead2",16.2,2.76,2.5,12.4,.03,5.2,0.0,.55)
	for x in [10.2,22.2]:
		b(WHITE,x,1.45,4.2,.3,2.8,.3)
		b("f0b04a",x,.62,4.2,.34,.7,.34)
	for i in 5:b(WARM,11.2+i*2.5,2.73,3.6,.7,.05,.3,0.0,1.0)
	pools.append([13,4.6,5.0,.8])
	pools.append([19,4.6,5.0,.8])
	halos.append([16.2,3.4,5.7,9.0,.22])
	# Rampa peatonal con barandilla, desde la explanada.
	put("box","d4cfd6",8.55,.12,1.6,2.0,.2,1.5,Basis(Vector3.BACK,.135))
	for s in [-1,1]:
		for i in 3:b(STEEL,7.8+i*.8,.5+.1*i,1.6+s*.78,.05,.75,.05)
		put("box",STEEL,8.6,.95,1.6+s*.78,1.9,.06,.06,Basis(Vector3.BACK,.12))
	b("3a6fc4",7.35,.95,2.5,.5,.5,.06)
	b(NAVY,7.35,.4,2.5,.05,.8,.05)
	b(WHITE,7.33,1.08,2.54,.09,.09,.02)
	b(WHITE,7.33,.95,2.54,.05,.18,.02)
	put("cyl",WHITE,7.38,.85,2.535,.24,.02,.24,Basis(Vector3.RIGHT,PI/2))
	for i in 3:static_part("Sillon",10.9+i*.62,DECK+.06,.3)
	for x in [11.9,21.0]:cyl("f0b04a",x,DECK+.3,3.62,.07,.6)
	# Aparcamiento junto a Urgencias.
	slab("5a6170",23.4,4.2,27.6,12.4,.06,.2)
	for i in 4:b(WHITE,25.5,.065,4.3+i*2.7,4.0,.012,.09)

# ── Ciudad de fondo ──────────────────────────────────────────────────────────
func pane(x,y,z,w,h,k):panes.append([Transform3D(Basis.from_scale(Vector3(w,h,.05)),Vector3(x,y,z)),k])

func city():
	var r=RandomNumberGenerator.new()
	r.seed=11
	var tones=["d7a5c3","c99bbd","b9a9cf","d9c3a8","c7b8b0","a9b6cc","e2b9a7"]
	for i in 54:
		var x=-92+i*3.5+r.randf_range(-1.2,1.2)
		var z=-22-r.randf()*34
		if absf(x)<24 and z>-26:z-=8
		var w=r.randf_range(3.6,6.4)
		var tall=r.randf()<.36
		var h=r.randf_range(8.5,15.0) if tall else r.randf_range(3.6,6.5)
		b(tones[r.randi()%tones.size()],x,h/2,z,w,h,w*.8)
		if tall:
			b("8f8ba0",x,h+.12,z,w+.3,.26,w*.8+.3)
			b("b5b1c2",x+w*.2,h+.6,z,w*.3,.9,w*.3)
		else:put("roof",["f09450","e8824a","f6a860"][i%3],x,h+.85,z,w+.9,1.7,w*.8+.9)
		for f in int((h-1)/1.7):
			for k in 3:
				if r.randf()>.16:pane(x+(k-1)*w*.29,1.3+f*1.7,z+w*.4+.03,.62,.8,r.randi()%97)
	for i in 34:
		tree(-84+i*5.1+r.randf_range(-1.5,1.5),-14-r.randf()*9,r.randf_range(1.5,2.2),r.randi()%4)
	# Casas bajas a los lados, para que la calle no se acabe en nada.
	for x in [-58,-49,47,56,66,-68]:
		var h=r.randf_range(5,8)
		b(tones[r.randi()%7],x,h/2,4,7,h,7)
		put("roof","f09450",x,h+1.0,4,8,2.0,8)
		for f in int(h/1.8):
			for k in 3:pane(x+(k-1)*2.1,1.2+f*1.8,7.53,.8,.9,r.randi()%97)

# ── Cristales y luces ────────────────────────────────────────────────────────
func instances(mesh,mat,count,custom):
	var mm=MultiMesh.new()
	mm.transform_format=MultiMesh.TRANSFORM_3D
	mm.use_custom_data=custom
	mm.use_colors=not custom
	mm.mesh=mesh
	mm.instance_count=count
	var mi=MultiMeshInstance3D.new()
	mi.multimesh=mm
	mi.material_override=mat
	mi.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi

func glazing():
	var mi=instances(shapes.box,glass,panes.size(),true)
	for i in panes.size():
		var k=float(panes[i][1])
		mi.multimesh.set_instance_transform(i,panes[i][0])
		mi.multimesh.set_instance_custom_data(i,Color(fposmod(sin(k*12.9898+i*.37)*43758.5,1.0),fposmod(sin(k*78.233+i)*12543.1,1.0),0,0))
	root.add_child(mi)
	panes.clear()

func lights():
	var flat=PlaneMesh.new()
	flat.size=Vector2.ONE
	var mi=instances(flat,glow_floor,pools.size(),false)
	for i in pools.size():
		var p=pools[i]
		var high=p[0]>9.5 and p[0]<23 and p[1]<8
		mi.multimesh.set_instance_transform(i,Transform3D(Basis.from_scale(Vector3(p[2]*2,1,p[2]*2)),Vector3(p[0],(DECK+.08 if high else .1)+i*.0006,p[1])))
		mi.multimesh.set_instance_color(i,Color(1,.78,.47,p[3]))
	root.add_child(mi)
	var card=QuadMesh.new()
	mi=instances(card,glow_air,halos.size(),false)
	for i in halos.size():
		var p=halos[i]
		mi.multimesh.set_instance_transform(i,Transform3D(Basis.from_scale(Vector3.ONE*p[3]),Vector3(p[0],p[1],p[2])))
		mi.multimesh.set_instance_color(i,Color(1,.78,.47,p[4]))
	root.add_child(mi)
	# Solo dos luces reales, en las entradas: modelan a la gente y a las ambulancias de noche.
	for p in [[Vector3(0,2.9,5.2),9.5],[Vector3(16.2,2.6,6.4),10.0]]:
		var l=OmniLight3D.new()
		l.position=p[0]
		l.omni_range=p[1]
		l.light_color=Color("ffd797")
		l.omni_attenuation=1.2
		root.add_child(l)
		lamps.append(l)

func sky_dome():
	sky=MeshInstance3D.new()
	var m=SphereMesh.new()
	m.radius=170
	m.height=340
	m.radial_segments=32
	m.rings=16
	sky.mesh=m
	sky.material_override=sky_mat
	sky.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(sky)
	cloud_mat=StandardMaterial3D.new()
	cloud_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	cloud_mat.disable_fog=true
	clouds=instances(shapes.leaf,cloud_mat,45,false)
	for i in 9:
		var x=-90+i*23.0
		var y=17+((i*7)%5)*3.2
		for j in 5:
			var k=absf(j-2)
			clouds.multimesh.set_instance_transform(i*5+j,Transform3D(Basis.from_scale(Vector3(9-k*2.2,2.6-k*.55,4)),Vector3(x+(j-2)*3.4,y+.35*(j%2),-70-(i%3)*9)))
			clouds.multimesh.set_instance_color(i*5+j,Color.WHITE)
	add_child(clouds)

func fountain_water():
	var n=110
	var mi=instances(shapes.leaf,water,n,true)
	for i in n:
		var high=i%3==0
		var s=.1 if high else .085
		mi.multimesh.set_instance_transform(i,Transform3D(Basis.from_scale(Vector3.ONE*s),Vector3(0,1.6 if high else 1.12,9)))
		# El sombreador mueve la gota ya escalada: las distancias van divididas por su escala.
		mi.multimesh.set_instance_custom_data(i,Color((i%12)/12.0+(.04 if high else 0.0),fposmod(i*.377,1.0),(.5 if high else 1.25)/s,(.75 if high else .42)/s))
	mi.custom_aabb=AABB(Vector3(-3,0,6),Vector3(6,4,6))
	root.add_child(mi)

func birds():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for s in [-1,1]:
		for v in [Vector3(0,0,-.12),Vector3(0,0,.16),Vector3(s*.42,0,-.06)]:
			st.set_normal(Vector3.UP)
			st.add_vertex(v)
	flock=instances(st.commit(),wings,7,true)
	for i in 7:flock.multimesh.set_instance_custom_data(i,Color(i*.31,0,0,0))
	flock.custom_aabb=AABB(Vector3(-60,0,-60),Vector3(120,60,120))
	root.add_child(flock)

# ── Fusión de mallas ─────────────────────────────────────────────────────────
# Une varias piezas en una malla con color por vértice: una sola orden de dibujo por personaje o vehículo.
# Cada pieza es [malla o nombre, transformación, color | {color original: nuevo}, brillo].
func bake(list):
	var verts=PackedVector3Array()
	var norms=PackedVector3Array()
	var cols=PackedColorArray()
	var index=PackedInt32Array()
	for p in list:
		var mesh=p[0]
		if mesh is String:mesh=shapes[mesh] if shapes.has(mesh) else kit[mesh]
		var xf=p[1]
		var turn=xf.basis.inverse().transposed()
		for s in mesh.get_surface_count():
			var arr=mesh.surface_get_arrays(s)
			var c
			if p[2] is Dictionary:
				var own=mesh.surface_get_material(s).albedo_color.to_html(false)
				c=Color(p[2].get(own,own))
			else:c=Color(p[2])
			c.a=1.0-(p[3] if p.size()>3 else 0.0)
			var base=verts.size()
			verts.append_array(xf*arr[Mesh.ARRAY_VERTEX])
			for n in arr[Mesh.ARRAY_NORMAL]:norms.append((turn*n).normalized())
			var cc=PackedColorArray()
			cc.resize(arr[Mesh.ARRAY_VERTEX].size())
			cc.fill(c)
			cols.append_array(cc)
			for i in arr[Mesh.ARRAY_INDEX]:index.append(base+i)
	var out=[]
	out.resize(Mesh.ARRAY_MAX)
	out[Mesh.ARRAY_VERTEX]=verts
	out[Mesh.ARRAY_NORMAL]=norms
	out[Mesh.ARRAY_COLOR]=cols
	out[Mesh.ARRAY_INDEX]=index
	var made=ArrayMesh.new()
	made.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,out)
	return made

func part_mesh(key):
	if not part_cache.has(key):part_cache[key]=bake([[key,Transform3D.IDENTITY,{}]])
	return part_cache[key]

func static_part(key,x,y,z,s=1.0,parent=null):
	var m=MeshInstance3D.new()
	m.mesh=part_mesh(key)
	m.material_override=solid
	m.position=Vector3(x,y,z)
	m.scale=Vector3.ONE*s
	(parent if parent else root).add_child(m)

# ── Lo que pasa en la partida ────────────────────────────────────────────────
# Cada grupo se enseña o se esconde según lo que manda la web.
func group(id):
	var g=Node3D.new()
	root.add_child(g)
	g.visible=false
	props[id]=g
	return g

func fit(l,width,size):
	l.width=width*96/size
	l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	l.line_spacing=-18

func banner(g,x,y,z,w,h,c,key,icon,size=.2):
	b(WHITE,x,y+h/2+.05,z,w+.2,.08,.1)
	b(c,x,y,z,w,h,.05,0.0,.2)
	b(WHITE,x,y-h/2+.16,z+.03,w,.05,.02)
	icon.call(x,y+h*.16,z+.05)
	if key:fit(text(g,key,x,y-h*.28,z+.05,size,"ffffff"),w,size)

func icon_drop(x,y,z):
	ball("e8fbff",x,y-.12,z,.46,.46,.08)
	put("cone","e8fbff",x,y+.2,z,.4,.48,.08)
	for i in 3:ball(WHITE,x+(i-1)*.36,y-.42-.05*(i%2),z,.13,.13,.06)
func icon_syringe(x,y,z):
	var t=Basis(Vector3.BACK,.7)
	var bar=func(c,off,w,h):
		var p=t*Vector3(0,off,0)
		put("box",c,x+p.x,y+p.y,z+(.02 if c=="f6c65a" else 0.0),w,h,.06,t)
	bar.call(WHITE,0.0,.2,.62)
	bar.call("f6c65a",0.0,.12,.4)
	bar.call(STEEL,.5,.04,.4)
	bar.call(WHITE,-.4,.07,.22)
	bar.call(WHITE,-.5,.28,.06)
func icon_heart(x,y,z):
	for s in [-1,1]:put("cyl",WHITE,x+s*.15,y+.13,z,.42,.07,.42,Basis(Vector3.RIGHT,PI/2))
	put("box",WHITE,x,y-.02,z,.42,.42,.07,Basis(Vector3.BACK,PI/4))

func tent(g,x,z,w,d,c,key):
	for a in [-1,1]:
		for e in [-1,1]:b(STEEL,x+a*w/2,1.0,z+e*d/2,.07,2.0,.07)
	put("roof","f6f3ee",x,2.5,z,w+.3,.85,d+.3)
	b(WHITE,x,1.98,z,w+.16,.2,d+.16)
	b(c,x,1.92,z+d/2+.1,w+.1,.5,.05,0.0,.3)
	text(g,key,x,1.91,z+d/2+.14,.32,"ffffff")
	b(WHITE,x,.5,z+.5,w*.75,.08,.55)
	b(c,x,.25,z+.5,w*.72,.46,.46)

# Personaje fijo de un grupo.
func stand(g,x,z,turn,clothes,face,pose,masked=false):
	var a=life.person(clothes,face,masked)
	a.root.reparent(g,false)
	a.root.position=Vector3(x,.07,z)
	a.root.rotation.y=turn
	a.pose=pose
	life.still.append(a)
	return a

func cone(x,z):
	b(NAVY,x,.09,z,.36,.05,.36)
	put("cone","f07f3c",x,.36,z,.28,.55,.28)
	cyl(WHITE,x,.38,z,.085,.09)

func props_setup():
	var g=group("hygiene")
	for s in [-1,1]:
		banner(g,s*6.1,5.2,.3,1.7,3.6,"1b8f97","hygiene",icon_drop,.3)
		static_part("Gel",s*2.1,.08,2.9,1.0,g)
	flush(g)
	g=group("vaccination")
	tent(g,-7.6,6.1,2.9,2.0,"6d55b3","vaccination")
	b("8fd0d6",-8.2,.64,6.6,.34,.2,.26)
	b(RED,-7.1,.62,6.6,.26,.16,.2)
	banner(g,-9.6,1.35,7.2,.9,1.9,"6d55b3","",icon_syringe)
	b(NAVY,-9.6,.2,7.2,.6,.3,.3)
	flush(g)
	stand(g,-7.9,5.95,0.0,"nurse",0,"care")
	for i in 3:stand(g,-6.4+i*.82,7.9+.12*(i%2),-1.9,["doctor","cleaner","aux"][i],[2,5,3][i],"stand")
	g=group("press")
	b(NAVY,-5.6,.55,13.1,.05,1.1,.05)
	for s in [-1,1]:put("box",NAVY,-5.6+s*.14,.5,13.1,.04,1.05,.04,Basis(Vector3.BACK,s*.26))
	b("30343f",-5.6,1.15,13.1,.26,.26,.46)
	put("cyl","15181f",-5.6,1.15,12.8,.2,.2,.2,Basis(Vector3.RIGHT,PI/2))
	b(RED,-5.5,1.31,13.2,.05,.05,.05,0.0,1.0)
	flush(g)
	stand(g,-5.7,11.3,.15,"c9604a",1,"mic")
	stand(g,-5.55,13.75,PI,"4a5878",4,"care")
	g=group("health")
	stand(g,2.7,4.6,-2.6,"2f7f6d",5,"folder")
	stand(g,3.5,4.0,-2.2,"e8e6e0",3,"folder")
	stand(g,2.2,3.7,.9,"doctor",1,"stand")
	g=group("audit")
	stand(g,-2.5,2.6,.9,"59637a",5,"folder")
	stand(g,-1.75,3.3,-2.2,"8a5a6a",0,"folder")
	g=group("flu")
	tent(g,7.0,8.2,2.8,2.0,"d97b35","flu")
	flush(g)
	stand(g,7.2,7.9,0.0,"nurse",4,"care",true)
	for i in 4:stand(g,5.4-.1*i,9.9+i*.8,2.6-.2*i,["7a89c2","d3a24c","5f8f6b","b0668a"][i],[5,0,2,1][i],"stand",true)
	g=group("closed")
	b(RED,0,.8,12.6,1.7,1.2,.07,.12,.25)
	b(WHITE,0,1.16,12.65,1.0,.17,.03,.12,.6)
	for x in [-.6,.6]:b(NAVY,x,.12,12.6,.1,.22,.5,.12)
	fit(text(g,"closed",0,.68,12.66,.25,"ffffff",.12),1.6,.25)
	for x in [-1.25,1.25]:cone(x,12.6)
	flush(g)
	g=group("cleaning")
	b("f7c945",-3.4,.36,3.0,.42,.6,.06,.4)
	b(NAVY,-3.38,.42,3.04,.05,.26,.04,.4)
	# Andamio colgante para los cristales.
	b(STEEL,6.7,5.2,.75,2.6,.08,.8)
	b(STEEL,6.7,5.75,1.12,2.6,.05,.05)
	for s in [-1,1]:
		b(STEEL,6.7+s*1.25,5.5,1.12,.05,.6,.05)
		b(NAVY,6.7+s*1.2,7.4,.75,.03,4.4,.03)
	b("5fb3d4",5.9,5.36,.85,.26,.26,.26)
	flush(g)
	stand(g,6.9,.85,PI,"cleaner",3,"wipe").root.position.y=5.24
	stand(g,-2.6,3.6,.7,"cleaner",1,"mop")
	g=group("family")
	stand(g,3.2,6.9,-.9,"b0668a",5,"stand")
	stand(g,2.5,7.2,.9,"5f8f6b",2,"stand")
	stand(g,3.0,7.6,2.8,"f0b04a",3,"stand").root.scale*=.72
	g=group("protest")
	for i in 4:
		var x=-3.0+i*1.9
		b(OAK,x+.28,1.35,15.2,.05,1.1,.05)
		b(WHITE,x+.28,1.95,15.22,.95,.62,.05)
		for k in 2:b([RED,NAVY][k],x+.28,2.05-.2*k,15.26,.7-.2*k,.08,.02)
	flush(g)
	for i in 4:stand(g,-3.0+i*1.9,15.1,.2-.15*i,["5f6f9c","c9604a","4f8a77","a87842"][i],[0,2,4,5][i],"hold")
	g=group("thanks")
	banner(g,0,7.4,.3,3.4,2.1,"e0607e","thanks",icon_heart,.34)
	for s in [-1,1]:flowers(s*5.9,4.35,1.2,.5,s+12)
	flush(g)
	g=group("truck")
	for i in 5:
		b("c99a62",-10.1+.5*(i%3),.3+.42*int(i/3.0),14.7+.1*(i%2),.46,.4,.42)
		b("a87b48",-10.1+.5*(i%3),.51+.42*int(i/3.0),14.7+.1*(i%2),.1,.012,.43)
	flush(g)
	stand(g,-11,14.5,1.2,"a87842",4,"care")

func set_state(s,fresh):
	for id in props:props[id].visible=s.get(id,false)
	life.set_state(s,fresh)

# ── Hora del día ─────────────────────────────────────────────────────────────
# hora, cielo alto, horizonte, sol, fuerza del sol, ambiente, fuerza del ambiente, noche
const HOURS=[
	[0.0,"0a1a38","26406a","8fb0ff",.32,"6f8fd0",.40,1.0],
	[5.3,"12264a","4a5a86","9fb4f0",.28,"7f95cc",.42,1.0],
	[6.8,"5580b4","f3c3a2","ffd0a4",.60,"c3bcdc",.50,.45],
	[8.6,"4b93c9","cfe4e6","ffe9c2",.80,"cfe0f2",.40,0.0],
	[13.0,"3a86cc","c3e4f2","fff1d4",.86,"d3e4f5",.42,0.0],
	[17.6,"4a8dc0","f2ddb8","ffdca2",.82,"d3d8ec",.40,0.0],
	[19.6,"5f7dbd","f0b7a0","ffcfae",.60,"c0c4ea",.52,.42],
	[21.2,"1b2f5c","7a5f8e","94a6ec",.32,"7f8fc9",.42,.95],
	[22.5,"0c1d3f","2c4570","8fb0ff",.30,"6f8fd0",.40,1.0],
	[24.0,"0a1a38","26406a","8fb0ff",.30,"6f8fd0",.40,1.0]]

func daylight(hour,sun,env):
	var i=0
	while i<HOURS.size()-2 and HOURS[i+1][0]<hour:i+=1
	var p=HOURS[i]
	var q=HOURS[i+1]
	var f=clampf((hour-p[0])/(q[0]-p[0]),0,1)
	var mix=func(k):return Color(p[k]).lerp(Color(q[k]),f)
	night=lerpf(p[7],q[7],f)
	var horizon=mix.call(2)
	sky_mat.set_shader_parameter("alto",mix.call(1))
	sky_mat.set_shader_parameter("bajo",horizon)
	sun.light_color=mix.call(3)
	sun.light_energy=lerpf(p[4],q[4],f)
	env.ambient_light_color=mix.call(5)
	env.ambient_light_energy=lerpf(p[6],q[6],f)
	env.background_color=horizon
	env.fog_enabled=true
	env.fog_light_color=horizon
	env.fog_density=.0026
	# El sol cruza por delante de la fachada para modelarla; de noche la luna queda quieta.
	var day=clampf((hour-6.0)/14.0,0,1)
	var arc=sin(day*PI)
	var moon=night>.7
	sun.rotation=Vector3(-deg_to_rad(44.0 if moon else 16+34*arc),deg_to_rad(-34.0 if moon else lerpf(58,-58,day)),0)
	# En el cielo se ve detrás del edificio y más bajo: es un decorado, no astronomía.
	sky_mat.set_shader_parameter("hacia",Vector3(-.42,.27,-1) if moon else Vector3(lerpf(.75,-.75,day),.04+.34*arc,-1))
	sky_mat.set_shader_parameter("astro",Color("dfe8ff") if moon else Color("ffe7b5"))
	var busy=.62
	if hour>=23 or hour<6:busy=.34
	elif hour>=20:busy=.8
	glass.set_shader_parameter("ocupadas",busy)
	glass.set_shader_parameter("cielo",mix.call(1).lerp(Color("5b8296"),.6))
	for m in [solid,leafy,glass,glow_floor,glow_air,water,sky_mat]:m.set_shader_parameter("noche",night)
	for l in lamps:
		l.light_energy=1.5*smoothstep(.25,.9,night)
		l.visible=l.light_energy>.01
	cloud_mat.albedo_color=Color.WHITE.lerp(horizon,.45).lerp(Color("2c3f63"),night*.9)
	life.hour=hour
	life.night=night

func animate(dt,quiet):
	if not quiet:clock+=dt
	for m in [solid,leafy,sky_mat,water,wings]:m.set_shader_parameter("reloj",clock)
	leafy.set_shader_parameter("viento",0.0 if quiet else 1.0)
	clouds.position.x=pingpong(clock*.35+40,80)-40
	flock.visible=night<.5
	if flock.visible:
		for i in 7:
			var a=clock*.16+(-.06*i if i%2 else -.05*i)
			var r=26.0+(i%3)*1.3
			var p=Vector3(cos(a)*r*1.5,15.5+sin(clock*.5+i)*.5,-12+sin(a)*r*.5)
			var d=Vector3(-sin(a)*1.5,0,cos(a)*.5).normalized()
			flock.multimesh.set_instance_transform(i,Transform3D(Basis.looking_at(-d),p))
	life.animate(dt,quiet)
	for door in doors:
		var near=life.someone_near(door.at,1.7)
		door.open=move_toward(door.open,1.0 if near else 0.0,dt*2.6)
		door.node.position.x=door.x+door.dir*door.open*.95
