extends Node3D
# El hospital por fuera: edificio, jardines, calle y Urgencias. Es el mismo sitio se mire desde donde se mire: en la
# calle se ve el edificio entero, y desde dentro se quitan las plantas de encima y la que se visita queda apoyada a
# su altura real sobre las de debajo (`cut`). Todo se genera aquí con cajas, cilindros y esferas, y la gente sale de
# las mismas piezas que el personal de la planta. Solo refleja lo que la web dice que se sabe.
const Vida=preload("res://exterior/vida.gd")
const Materias=preload("res://materias.gd")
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
const DECK=.17
# Huella del edificio. Es la de la planta más ancha (43 casillas), y SCALE la lleva al tamaño del interior.
const SCALE=1.7
const X0=-31.0
const X1=26.0
const ZF=-.7
const ZB=-17.1
# Donde acaba la UCI, que es más estrecha: allí su planta se abre en una terraza.
const TERRACE=11.1
const TERRACE_FLOOR=3
# La última planta (Oncohematología) es la más corta: a su lado queda la azotea, con el helipuerto y un jardín.
const TOP=5
const TOP_BAND="6a4f93"
const ATTIC=1.7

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
# Dónde está quien pasea a pie (nulo si nadie).
var walker=null
# Partes que se enseñan o se quitan según desde dónde se mire.
var behind
var storeys=[]
var roofing
# La azotea que queda junto a la última planta: se ve desde la calle. Desde dentro la
# dibuja la propia planta (`terrace` en planta.gd).
var deck
var soil
var inner=false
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
# Lo que no se puede atravesar al pasear: la huella de todo lo que sobresale del suelo, en una rejilla fina.
const CELL=.25
const AREA=Rect2(-46,-46,92,74)
const WIDTH=368
const DEPTH=296
var blocks=PackedByteArray()
var collect=false
# Dónde hay algo encima del césped (caminos, asfalto, bancos), para no sembrar hierba ahí.
var paved=PackedByteArray()
var grassing

func shader(path):
	var m=ShaderMaterial.new()
	m.shader=load("res://exterior/"+path+".gdshader")
	return m

func build(parts,small):
	if built:return
	built=true
	kit=parts
	lite=small
	root=piece()
	behind=piece()
	roofing=piece()
	deck=piece()
	soil=piece()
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
	shapes.tuft=blades()
	shapes.cyl=cylinder(.5,.5,14)
	shapes.cone=cylinder(0.0,.5,12)
	shapes.roof=Vida.frustum(.001,.001,0.0)
	var leaf=SphereMesh.new()
	leaf.radius=.5
	leaf.height=1.0
	leaf.radial_segments=9
	leaf.rings=5
	shapes.leaf=leaf
	blocks.resize(WIDTH*DEPTH)
	paved.resize(WIDTH*DEPTH)
	collect=true
	ground()
	park()
	entrance()
	emergency()
	flush(root)
	for f in TOP+1:
		storeys.append(piece())
		storey(f)
		flush(storeys[f])
	roof()
	flush(roofing)
	rooftop()
	flush(deck)
	garden()
	city()
	flush(behind)
	earth()
	flush(soil)
	soil.visible=false
	collect=false
	# Los vehículos aparcados.
	for p in [[5.0,-31.0],[7.4,-31.0],[12.2,-31.0],[17.0,-31.0],[9.8,-38.4],[14.6,-38.4],[19.4,-38.4]]:block(p[0]-.75,p[1]-1.3,p[0]+.75,p[1]+1.3)
	for p in [[25.5,5.65],[25.5,8.35],[25.4,11.05]]:block(p[0]-1.5,p[1]-.8,p[0]+1.5,p[1]+.8)
	block(-17.9,15.4,-14.9,17.0)
	# La fuente, redonda.
	for i in 25:block(-2.6*cos(i*PI/24),9-2.6*sin(i*PI/24),2.6*cos(i*PI/24),9+2.6*sin(i*PI/24),0.0)
	if not lite:meadow()
	lights()
	sky_dome()
	fountain_water()
	birds()
	life=Vida.new()
	add_child(life)
	life.setup(self)
	for c in [["car","5f9f8d",5.0,-31.0,0.0],["car","e6e1d8",7.4,-31.0,PI],["van","fbfaf6",12.2,-31.0,0.0],["car","d95f4e",17.0,-31.0,0.0],["car","39546b",9.8,-38.4,PI],["car","f0b04a",14.6,-38.4,0.0],["car","6f86b8",19.4,-38.4,PI]]:
		var v=life.part(behind,life.vehicle_mesh(c[0],c[1]),Vector3(c[2],.06,c[3]))
		v.rotation.y=c[4]
	props_setup()

func piece():
	var n=Node3D.new()
	add_child(n)
	return n

# ── Mirar desde dentro ───────────────────────────────────────────────────────
# Coloca el hospital alrededor de la planta `level`: su suelo queda en y=0 y la calle, a la distancia que toca.
# Con `level` nulo es la vista de la calle, con el edificio entero.
func cut(level,origin=Vector3.ZERO):
	inner=level!=null
	var k=SCALE if inner else 1.0
	var under=inner and level<0
	var high=0.0
	if inner:high=-3.05 if under else floor_y(level)*SCALE
	scale=Vector3.ONE*k
	position=origin-Vector3(X0,0,ZB)*k+Vector3.DOWN*(high+.15) if inner else Vector3.ZERO
	root.visible=not under
	life.visible=not under
	soil.visible=under
	roofing.visible=not inner
	deck.visible=not inner
	if grassing:grassing.visible=not inner
	for f in storeys.size():storeys[f].visible=not inner or f<level
	# El rótulo, las marquesinas y la copa de los árboles de la puerta no pueden tapar la planta que se mira.
	canopy.visible=not inner or level>0
	nameplate.visible=not inner or level>1
	lit=-1.0
	turn=0
	for m in [solid,leafy]:
		m.set_shader_parameter("suelo",position.y)
		m.set_shader_parameter("escala",k)
		m.set_shader_parameter("dentro",1.0 if inner else 0.0)

# ¿Entra la plaza en el encuadre? Desde una planta casi nunca, y entonces no hace falta mover a nadie allí.
func plaza_in_view():
	var cam=get_viewport().get_camera_3d()
	if cam==null or not root.visible:return false
	var size=get_viewport().get_visible_rect().size
	var ground=Plane(Vector3.UP,global_position.y)
	var area=Rect2()
	for i in 4:
		var corner=Vector2(size.x*(i%2),size.y*(i/2))
		var hit=ground.intersects_ray(cam.project_ray_origin(corner),cam.project_ray_normal(corner))
		if hit==null:return true
		var p=to_local(hit)
		if i==0:area=Rect2(p.x,p.z,0,0)
		else:area=area.expand(Vector2(p.x,p.z))
	return area.intersects(Rect2(-44,-1,88,29))

var lit=-1.0
var turn=0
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
	var tr=Transform3D(basis*Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z))
	buckets[shape].append([tr,col,Materias.de(c)])
	if collect:
		var box=tr*AABB(Vector3.ONE*-.5,Vector3.ONE)
		if box.position.y<.75 and box.end.y>.42:block(box.position.x,box.position.z,box.end.x,box.end.z)
		if box.end.y>.005 and box.position.y<.4 and buckets[shape].back()[2]!=Materias.CESPED:mark_grid(paved,box.position.x,box.position.z,box.end.x,box.end.z,.12)
func block(x0,z0,x1,z1,by=.2):
	mark_grid(blocks,x0,z0,x1,z1,by)
func mark_grid(grid,x0,z0,x1,z1,by):
	var i0=maxi(0,int((x0-by-AREA.position.x)/CELL))
	var i1=mini(WIDTH-1,int((x1+by-AREA.position.x)/CELL))
	var j0=maxi(0,int((z0-by-AREA.position.y)/CELL))
	var j1=mini(DEPTH-1,int((z1+by-AREA.position.y)/CELL))
	for j in range(j0,j1+1):
		for i in range(i0,i1+1):grid[j*WIDTH+i]=1
func free_at(p):
	if not AREA.grow(-1.0).has_point(Vector2(p.x,p.z)):return false
	return blocks[int((p.z-AREA.position.y)/CELL)*WIDTH+int((p.x-AREA.position.x)/CELL)]==0
# Altura del suelo que se pisa.
func ground_y(p):
	if p.x>8.8 and p.x<23.4 and p.z>-.8 and p.z<8.1:return DECK+.06
	if p.x>11.5 and p.x<20.6 and p.z>8.1 and p.z<14.1:return .34
	if p.z>17.1 and p.z<23.6:return .03
	return .07
func b(c,x,y,z,w,h,d,turn=0.0,shine=0.0):
	put("box",c,x,y,z,w,h,d,Basis(Vector3.UP,turn) if turn else Basis.IDENTITY,shine)
func cyl(c,x,y,z,r,h,shine=0.0):put("cyl",c,x,y,z,r*2,h,r*2,Basis.IDENTITY,shine)
func ball(c,x,y,z,w,h,d):put("leaf",c,x,y,z,w,h,d,Basis(Vector3.UP,x*3.1+z))

# Por tramos a lo ancho: desde una planta solo se ve un trozo de calle, y lo demás no hace falta dibujarlo.
const STRIP=26.0
func flush(parent):
	for shape in buckets:
		var strips={}
		for piece in buckets[shape]:
			var at=piece[0]
			var k=99 if at.basis.x.length()>STRIP else int(floor(at.origin.x/STRIP))
			if not strips.has(k):strips[k]=[]
			strips[k].append(piece)
		for k in strips:
			var list=strips[k]
			var mm=MultiMesh.new()
			mm.transform_format=MultiMesh.TRANSFORM_3D
			mm.use_colors=true
			mm.use_custom_data=true
			mm.mesh=shapes[shape]
			mm.instance_count=list.size()
			for i in list.size():
				mm.set_instance_transform(i,list[i][0])
				mm.set_instance_color(i,list[i][1])
				mm.set_instance_custom_data(i,Color(list[i][2],0,0,0))
			var mi=MultiMeshInstance3D.new()
			mi.multimesh=mm
			mi.material_override=leafy if shape=="leaf" else solid
			if parent==behind and shape!="leaf" and shape!="cyl":mi.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			if shape=="leaf":mi.set_meta("copa",true)
			parent.add_child(mi)
	buckets.clear()
	if panes.size():glazing(parent)

# Todo lo de fuera va en su propia capa: desde dentro de una planta solo proyectan sombra las copas de los árboles.
const LAYER=2
const CROWNS=4
func own_layer(node):
	if node is GeometryInstance3D:node.layers=LAYER|(CROWNS if node.has_meta("copa") else 0)
	for n in node.get_children():own_layer(n)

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

# Matas de hierba sueltas por el césped, sin pisar caminos ni bancos. Solo se ven en la calle.
func meadow():
	grassing=piece()
	var r=RandomNumberGenerator.new()
	r.seed=5
	for i in 30000:
		var p=Vector3(r.randf_range(-44,42),0,r.randf_range(-44,14))
		var at=int((p.z-AREA.position.y)/CELL)*WIDTH+int((p.x-AREA.position.x)/CELL)
		if paved[at] or blocks[at]:continue
		var s=r.randf_range(1.0,1.8)
		put("tuft",["83b98e","8abf7c","a5cf86","bcdc8e","74ad84"][r.randi()%5],p.x,0,p.z,s,s*r.randf_range(.8,1.3),s,Basis(Vector3.UP,r.randf()*TAU))
	flush(grassing)
	for mi in grassing.get_children():mi.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
# Cinco briznas, cada una un triángulo por las dos caras.
func blades():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for k in 5:
		var a=k*TAU/5+.3
		var out=Vector3(cos(a),0,sin(a))
		var side=Vector3(-out.z,0,out.x)*.014
		var base=out*.035
		var tip=out*(.075+.02*(k%2))+Vector3.UP*(.11+.025*(k%3))
		for tri in [[base-side,base+side,tip],[base+side,base-side,tip]]:
			for v in tri:
				st.set_normal(Vector3.UP)
				st.add_vertex(v)
	return st.commit()
func ground():
	slab(GRASS2,-120,ZB,120,190,-.04)
	slab(GRASS,-44,ZB,42,14,0,.2)
	slab(CURB,-120,13.9,120,17.1,.05)
	slab(STONE,-120,14,120,16.9,.07)
	slab(ASPHALT,-120,17.1,120,23.6,.02)
	slab(CURB,-120,23.6,120,26.2,.05)
	slab(STONE,-120,23.8,120,26.2,.07)
	for i in 60:
		if absf(-118+i*4.0)>3.4:b("f2d27a",-118+i*4.0,.026,20.35,1.7,.012,.11)
	# Las bandas van en el sentido de los coches; quien cruza las pisa una tras otra.
	for i in 8:b(WHITE,0,.03,17.48+i*.82,4.4,.014,.42)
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
	for k in 16:
		var a=k*2.39996+x
		var far=(.25+.045*k)*s
		b(tones[k%3],x+cos(a)*far,.013+.001*(k%3),z+sin(a)*far*.9,.09,.006,.055,a*1.7)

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
	for t in [[-34.8,-12.4,1.45,3],[-37.5,-5,1.6,0],[-40,-14,1.6,1],[-35.4,-.6,1.3,2],[33.4,-14,1.5,0],[36,-5,1.5,1],[32.8,-1.6,1.2,2],[-22.5,11.5,1.35,1],[-23.5,6,1.5,0],[-21.3,3.2,1.1,2],[-9.3,12.2,1.05,1],[-9.2,5.4,1.0,2],[-18.6,12.9,1.0,3],[-26,9.5,1.3,3],[-28.5,12.4,1.4,0],[-28,4,1.6,1],[-32,8,1.5,2],[7.4,6.6,.95,1],[29,8,1.5,1],[31.5,12,1.35,0],[28.5,3,1.5,3],[34,5,1.6,2]]:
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

# ── Edificio: la torre tiene las plantas reales del hospital ─────────────────
func floor_y(f):return 0.0 if f==0 else H0+(f-1)*H

# Hasta dónde llega cada planta hacia el este.
func east_of(f):return TERRACE if f==TERRACE_FLOOR else ATTIC if f==TOP else X1

# La planta de la misión elegida en el menú, iluminada en la fachada.
var beacon
func mark(level):
	if level==null or level<1:
		if beacon:beacon.visible=false
		return
	if not beacon:
		beacon=MeshInstance3D.new()
		beacon.mesh=BoxMesh.new()
		beacon.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		beacon.material_override=shader("planta")
		root.add_child(beacon)
	var east=east_of(level)
	beacon.visible=true
	beacon.mesh.size=Vector3(east-X0+.5,H-.06,ZF-ZB+1.7)
	beacon.position=Vector3((X0+east)/2,floor_y(level)+H/2-.02,(ZF+ZB)/2+.1)

func has_window(f,x):
	if f>1:return x<east_of(f)
	return not(absf(x)<3.7) and not(x>9.6 and x<23.4)

# Una planta vista por fuera. La torre del centro sobresale un poco; al este, la caja de ascensores.
func storey(f):
	var y0=floor_y(f)
	var h=floor_y(f+1)-y0
	var mid=y0+h/2
	var east=east_of(f)
	var put_slab=func(x0,x1,z0,z1,c):
		b(c,(x0+x1)/2,mid,(z0+z1)/2,x1-x0,h,z1-z0)
		b(TOP_BAND if f==TOP else BAND,(x0+x1)/2,y0+h-.047,(z0+z1)/2,x1-x0+.1,.1,z1-z0+.1)
		if f==0:b("b9b3c6",(x0+x1)/2,.2,(z0+z1)/2,x1-x0+.1,.4,z1-z0+.1)
	put_slab.call(X0,east,ZB,ZF,WALL2)
	var core=minf(9.0,east)
	put_slab.call(-9.0,core,ZF+.06,0.0,WALL)
	b("c9c5cf",(core-9.0)/2,y0+h+.005,(ZF+.06)/2,core+8.7,.03,-ZF-.1)
	for x in [-8.9,core-.1]:b(WHITE,x,mid,.06,.34,h,.3)
	var y=y0+(1.22 if f==0 else .95)
	for part in [[X0,-9.0,ZF],[-9.0,core,0.0],[9.0,X1,ZF]]:
		var w=part[1]-part[0]
		var n=int((w-.5)/1.72)
		for i in n:
			var x=part[0]+.3+(w-.6)*(i+.5)/n
			if has_window(f,x):window(x,y,part[2],f*11+i+int(part[0]),f)
	# Por detrás, una ventana por casilla: las mismas que se ven desde dentro.
	for i in range(1,42):
		var x=X0+i*2.3/SCALE
		if x<east-.6:window(x,y,ZB,f*7+i,f,-1)
	for side in [-1,1]:
		var sx=X0 if side<0 else east
		for i in 8:
			var sz=ZF-1.2-i*2.1
			if side>0 and sz<-6 and sz>-12:continue
			b(WHITE,sx+side*.02,y,sz,.08,1.12,1.1)
			panes.append([Transform3D(Basis(Vector3.UP,side*PI/2)*Basis.from_scale(Vector3(.94,.94,.06)),Vector3(sx+side*.06,y,sz)),f*5+i+int(X0)])
			b(WHITE,sx+side*.1,y+.6,sz,.22,.07,1.36)
	# Ascensores: una caja acristalada que sube por el lado este.
	if east<X1:lift_box(east,y0,h)
	if f!=TOP:lift_box(X1,y0,h)
	if f==TERRACE_FLOOR:terrace(y0,h)

func lift_box(x,y0,h):
	b(WALL,x+1.65,y0+h/2,-8.9,3.3,h,5.2)
	b(BAND,x+1.65,y0+h-.045,-8.9,3.4,.1,5.3)
	for i in 3:
		b(WHITE,x+.65+i,y0+h/2,-6.28,.92,h-.3,.06)
		panes.append([Transform3D(Basis.from_scale(Vector3(.8,h-.42,.05)),Vector3(x+.65+i,y0+h/2,-6.24)),int(x)+i+int(y0*3)])

# Terraza de la UCI: la planta de encima la cubre y las jardineras asoman a la calle.
func terrace(y0,h):
	var w=X1-TERRACE
	for i in 6:
		for z in [ZF-.3,ZB+.3]:b(WHITE,TERRACE+.6+i*(w-.9)/5,y0+h/2,z,.3,h,.3)
	b(BAND,TERRACE+w/2,y0+h-.05,(ZF+ZB)/2,w+.1,.1,ZF-ZB+.1)
	b("bfdbe2",TERRACE+w/2,y0+.42,ZF-.14,w-.3,.62,.04)
	b(NAVY,TERRACE+w/2,y0+.76,ZF-.14,w,.06,.08)
	b("bfdbe2",X1-.14,y0+.42,(ZF+ZB)/2,.04,.62,ZF-ZB-.3)
	b(NAVY,X1-.14,y0+.76,(ZF+ZB)/2,.08,.06,ZF-ZB)
	for i in 5:
		var x=TERRACE+2+i*2.8
		b(OAK,x,y0+.2,ZF-.75,2.0,.4,.6)
		for k in 3:ball(["4f9377","6cae86","5fa583"][k],x-.6+k*.6,y0+.58,ZF-.75,.7,.6,.55)
	b("e6c99a",TERRACE+w/2,y0+h*.5,ZB+5.5,w-1.2,h-.2,.1,0.0,.35)

# La ventana de la portada: marco blanco, cristal, dintel, lama y persiana.
func window(x,y,z,seed_value,f,face=1):
	b(WHITE,x,y,z+face*.02,1.09,1.12,.09)
	panes.append([Transform3D(Basis.from_scale(Vector3(.91,.94,.05)),Vector3(x,y,z+face*.065)),seed_value])
	b(WHITE,x,y,z+face*.1,.91,.04,.04)
	b(STEEL,x+face*.16,y,z+face*.1,.035,.94,.045)
	for n in 2+absi(seed_value*3)%4:b("d8d8d2",x,y+.43-n*.066,z+face*.11,.93,.028,.035)
	b(STEEL,x-face*.7,y+.02,z+face*.05,.055,1.5 if f else 1.7,.16)
	b(WHITE,x,y+.64,z+face*.13,1.48,.08,.34)
	b(WHITE,x,y-.61,z+face*.1,1.3,.065,.24)

# Lo que queda delante de la puerta y solo se dibuja si no tapa la planta que se mira.
var canopy
var nameplate

func entrance():
	canopy=piece()
	nameplate=piece()
	slab(STONE,-9.2,ZF-.1,9.2,.2,.062)
	slab(STONE,9.2,ZF-.1,23.6,.2,.062)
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
	var ground_parts=buckets
	buckets={}
	# Marquesina sobre dos pilares.
	b(WHITE,0,2.42,1.75,9.4,.24,3.5)
	b("b3afbf",0,2.55,1.75,8.9,.04,3.0)
	for i in 5:b("9fc3d0",-3.4+i*1.7,2.59,1.75,1.1,.06,1.9)
	b(BAND,0,2.25,3.45,9.45,.16,.14)
	b("f3ead2",0,2.28,1.75,8.6,.03,2.9,0.0,.55)
	for x in [-4.2,4.2]:
		b(WHITE,x,1.15,3.1,.3,2.3,.3)
		b("b9b3c6",x,.14,3.1,.42,.28,.42)
	for i in 4:b(WARM,-3+i*2.0,2.25,2.0,.5,.05,.3,0.0,1.0)
	flush(canopy)
	buckets=ground_parts
	pools.append([0,2.4,6.2,.95])
	slab("e4e0e4",-5,-.1,5,3.5,.08,.14)
	slab("6f7a86",-1.5,.5,1.5,2.0,.092,.02)
	# Rótulo del hospital.
	ground_parts=buckets
	buckets={}
	b(BAND,0,3.28,.12,6.4,.95,.16)
	text(nameplate,"hospital",.35,3.27,.215,.66,"ffffff")
	b(WHITE,-2.65,3.28,.22,.56,.17,.05,0.0,.8)
	b(WHITE,-2.65,3.28,.22,.17,.56,.05,0.0,.8)
	flush(nameplate)
	buckets=ground_parts

func roof():
	var top=floor_y(TOP+1)
	var mid=(X0+ATTIC)/2
	b(ROOF,mid,top+.06,(ZF+ZB)/2,ATTIC-X0-.2,.12,ZF-ZB-.2)
	b(ROOF,(ATTIC-9.0)/2,top+.06,-.4,ATTIC+8.8,.12,.8)
	# Peto, con el remate claro de la portada.
	b(PALE,(X0-9.0)/2,top+.26,ZF+.1,-9.0-X0+.4,.52,.3)
	b(PALE,mid,top+.26,ZB-.1,ATTIC-X0+.4,.52,.3)
	b(PALE,(ATTIC-9.0)/2,top+.36,.1,ATTIC+9.4,.72,.34)
	# El color de la planta, en el peto: así se distingue desde la calle.
	b(TOP_BAND,(X0-9.0)/2,top+.15,ZF+.27,-9.0-X0+.2,.26,.05)
	b(TOP_BAND,(ATTIC-9.0)/2,top+.15,.28,ATTIC+9.3,.26,.05)
	b(TOP_BAND,ATTIC+.27,top+.15,(ZF+ZB)/2,.05,.26,ZF-ZB+.4)
	for x in [-9.05,ATTIC+.05]:b(PALE,x,top+.36,-.3,.3,.72,.9)
	for x in [X0-.1,ATTIC+.1]:b(PALE,x,top+.26,(ZF+ZB)/2,.3,.52,ZF-ZB+.4)
	b("b7b0cb",ATTIC+1.65,top+.3,-8.9,3.5,.6,5.4)
	b(ROOF,ATTIC+1.65,top+.65,-8.9,3.8,.14,5.7)
	# Planta técnica y cruz.
	b(WALL,-4,top+.8,-7.5,9.0,1.6,6.5)
	b(ROOF,-4,top+1.65,-7.5,9.4,.16,6.9)
	b(BAND,-4,top+1.3,-4.2,9.1,.1,.1)
	for i in 4:
		b("aab4ba",-7+i*2.0,top+.75,-4.22,1.4,.9,.06)
		for k in 4:b("d3d6da",-7+i*2.0,top+.45+k*.2,-4.17,1.3,.05,.04)
	for x in [-1.1,1.1]:b(STEEL,-3.65+x,top+.5,-2,.1,.9,.1)
	b(WHITE,-3.65,top+1.65,-2,3.1,2.0,.2)
	b(RED,-3.65,top+1.65,-1.88,1.6,.46,.08,0.0,.75)
	b(RED,-3.65,top+1.65,-1.88,.46,1.6,.08,0.0,.75)
	# Las climatizadoras del ambiente protegido, con su conducto.
	for p in [[-12,-4],[-15.5,-9],[-27.5,-5],[-12,-13]]:air_unit(p[0],top,p[1])
	b("d3d6da",-13.7,top+.45,-9,3.2,.4,.5)
	for i in 4:
		for j in 4:put("box","31536e",-25.4+i*2.3,top+.55,-3.6-j*3.0,2.0,.06,1.5,Basis(Vector3.RIGHT,.42))

func air_unit(x,top,z):
	b("d3d6da",x,top+.6,z,1.8,.9,1.3)
	for i in 4:b("aab4ba",x,top+.35+i*.16,z+.67,1.4,.06,.03)

# La azotea del este, al nivel de la última planta: helipuerto sobre Urgencias y jardín para los pacientes.
func rooftop():
	var top=floor_y(TOP)
	var x0=ATTIC+.2
	b(ROOF,(x0+X1)/2,top+.03,(ZF+ZB)/2,X1-x0,.06,ZF-ZB-.2)
	b(ROOF,(x0+8.9)/2,top+.03,-.4,8.9-x0,.06,.8)
	b(PALE,(x0+9.0)/2,top+.3,.1,9.2-x0,.6,.34)
	b(PALE,9.05,top+.3,-.3,.3,.6,.9)
	b(PALE,17.5,top+.26,ZF+.1,17.4,.52,.3)
	b(PALE,(x0+X1)/2,top+.26,ZB-.1,X1-x0+.4,.52,.3)
	b(PALE,X1+.1,top+.26,(ZF+ZB)/2,.3,.52,ZF-ZB+.4)
	b("b7b0cb",27.65,top+.5,-8.9,3.5,1.0,5.4)
	b(ROOF,27.65,top+1.05,-8.9,3.8,.14,5.7)
	air_unit(23.6,top,-14.6)
	air_unit(20.9,top,-14.6)
	# Jardín: tarima, jardineras y bancos.
	b("e6c99a",9.6,top+.075,-3.6,8.4,.03,4.4)
	for x in [6.4,9.6,12.8]:
		b(OAK,x,top+.29,-1.7,2.3,.42,.7)
		for k in 4:ball(["4f9377","6cae86","5fa583","5a9d7e"][k],x-.84+k*.56,top+.68,-1.7,.66,.55,.55)
	for x in [8.0,11.2]:
		b(OAK,x,top+.38,-4.9,1.7,.08,.5)
		for a in [-.65,.65]:b(NAVY,x+a,top+.22,-4.9,.08,.28,.4)
	var hy=top+.1
	cyl("8d93a1",19,hy,-8.4,3.5,.2)
	cyl(WHITE,19,hy+.05,-8.4,3.1,.2)
	cyl("8d93a1",19,hy+.1,-8.4,2.8,.2)
	for s in [-1,1]:b(WHITE,19+s*.75,hy+.21,-8.4,.36,.02,2.5)
	b(WHITE,19,hy+.21,-8.4,1.5,.02,.36)
	for i in 10:b("ffca6b",19+cos(i*TAU/10)*3.3,hy+.2,-8.4+sin(i*TAU/10)*3.3,.14,.12,.14,0.0,1.0)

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
	for i in 5:b(WHITE,16.8,DECK+.006,4.3+i*.75,1.9,.012,.34)
	for x in [10.15,22.0]:
		for i in 3:b(WHITE,x,.084,14.0+i*.95,.1,.01,.5)
	for r in [[12.4,15.6],[18.3,20.4]]:
		for z in [4.5,7.5]:b(RED,(r[0]+r[1])/2,DECK+.007,z,r[1]-r[0],.012,.1)
	# Fachada acristalada, rótulo y puertas automáticas.
	b("f9e6bb",16.3,1.25,-.64,11.8,1.75,.12,0.0,.85)
	for i in 12:b(NAVY,10.5+i*1.054,1.25,-.55,.07,1.75,.1)
	b(NAVY,16.3,2.1,-.55,11.9,.1,.12)
	sliding(16.8,DECK+.05,-.42,Vector2(16.8,0))
	var ground_parts=buckets
	buckets={}
	b(WHITE,16.2,2.9,2.5,13.2,.24,5.9)
	b("b3afbf",16.2,3.03,2.5,12.7,.04,5.4)
	for i in 6:b("9fc3d0",10.9+i*2.12,3.07,2.2,1.4,.06,3.4)
	b(RED,16.2,3.4,5.35,8.6,1.05,.24,0.0,.3)
	text(canopy,"er",16.75,3.39,5.48,.86,"ffffff")
	b(WHITE,12.75,3.4,5.49,.66,.2,.04,0.0,.9)
	b(WHITE,12.75,3.4,5.49,.2,.66,.04,0.0,.9)
	b(RED,16.2,2.9,5.5,13.25,.28,.12,0.0,.4)
	b("f3ead2",16.2,2.76,2.5,12.4,.03,5.2,0.0,.55)
	for x in [10.2,22.2]:
		b(WHITE,x,1.45,4.2,.3,2.8,.3)
		b("f0b04a",x,.62,4.2,.34,.7,.34)
	for i in 5:b(WARM,11.2+i*2.5,2.73,3.6,.7,.05,.3,0.0,1.0)
	flush(canopy)
	buckets=ground_parts
	pools.append([13,4.6,5.0,.8])
	pools.append([19,4.6,5.0,.8])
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

# ── Detrás del edificio ──────────────────────────────────────────────────────
# Jardín para pacientes, aparcamiento y arbolado: es lo que más se ve desde las habitaciones del norte.
func garden():
	slab(GRASS2,-120,-120,120,ZB,-.04)
	slab(GRASS,-44,-44,42,ZB,0,.2)
	slab(STONE,X0-.6,-19.5,X1+4,ZB,.06)
	for i in 29:b("cbc8d0",X0+i*2.05,.064,-18.3,.03,.006,2.3)
	for i in 14:
		if i!=4 and i!=9:bush(-30+i*1.5,-20.1,.95,"4f9377" if i%2 else "5a9d7e")
	# Paseo ondulado que une la terraza con el jardín.
	var last=Vector2(-25,-19.4)
	for i in range(1,56):
		var p=Vector2(-25+i*.5,-24.4-3.4*sin(i*.17-.5)*minf(1,i*.2)+maxf(0,3-i)*1.3)
		b(PALE,(p.x+last.x)/2,.03+.002*(i%2),(p.y+last.y)/2,p.distance_to(last)+.34,.07,1.5,-atan2(p.y-last.y,p.x-last.x))
		last=p
	# Plazoleta con pérgola.
	cyl(CURB,-14,.03,-30.6,4.0,.09)
	cyl(STONE,-14,.045,-30.6,3.8,.09)
	for i in 6:
		for z in [-32.2,-29.0]:
			if i in [0,5]:b(OAK,-16.5+i,1.15,z,.16,2.3,.16)
		b(OAK,-16.5+i,2.36,-30.6,.12,.1,4.0)
	for z in [-32.2,-29.0]:b(OAK,-14,2.26,z,5.6,.12,.14)
	for i in 5:ball(["6da677","8abf7c","79bb8d"][i%3],-16.2+i*1.1,2.48,-31.9+.5*(i%2),1.2,.4,.9)
	for p in [[-15.3,-31.4,.3],[-12.7,-31.4,-.3],[-24.2,-28.4,.2],[-5,-29,-.3],[-19.6,-20.9,0.0],[-8.2,-20.9,0.0]]:bench(p[0],p[1],p[2])
	for p in [[-22,-21.5,3.0,.9,2],[-6.5,-22.2,2.6,.9,6],[-9.2,-30.2,1.0,2.6,8],[-19,-31.2,1.0,2.6,11],[1.4,-21.2,2.8,.8,4]]:flowers(p[0],p[1],p[2],p[3],p[4])
	for p in [[-21,-23.6],[-11,-22.6],[-2,-23.5],[-17.6,-27.6],[-10.2,-33.6]]:lamp(p[0],p[1])
	# Aparcamiento del personal.
	slab(CURB,1.6,-41.4,24.4,-24.4,.05)
	slab("5a6170",2.0,-41.0,24.0,-24.8,.07,.2)
	slab("5a6170",24.0,-36.4,44,-32.8,.065,.2)
	for z in [-31.0,-38.4]:
		for i in 9:b(WHITE,3.8+i*2.4,.075,z,.09,.012,3.8)
	for i in 3:b(WHITE,8+i*5.0,.075,-34.7,1.6,.012,.1)
	for x in [3.0,23.0]:lamp(x,-27.6,3.4)
	slab(STONE,11.6,-24.8,14.2,-19.5,.06)
	# Arbolado: bajo y suelto junto al edificio, más denso al fondo.
	for t in [[-28.4,-22.6,1.15,1],[-30.5,-27,1.4,0],[-26.6,-31.4,1.3,3],[-22.4,-34.6,1.5,1],[-16.6,-23.4,.95,2],[-7.4,-25.9,1.1,1],[-3.6,-32.8,1.4,0],[-9.6,-37,1.5,3],[-16,-38,1.6,1],[-.8,-27.2,1.0,2],[.2,-37.6,1.45,1],[5,-22,.95,1],[9.4,-22.4,1.0,0],[17,-22.2,1.0,2],[21.4,-21.8,1.1,1],[26.6,-25.8,1.3,0],[28.4,-30,1.4,3],[33,-22,1.5,1],[37,-28,1.6,2],[31,-39,1.6,0],[-36,-21,1.5,2],[-38,-30,1.7,1],[-33.5,-35.5,1.6,2]]:tree(t[0],t[1],t[2],t[3])
	for i in 13:bush(2.6+i*1.75,-23.9,.95,["5a9d7e","4f9377"][i%2])

# El corte del terreno cuando se mira el sótano: capas de tierra, piedras y el cimiento.
func earth():
	var low=-1.95
	slab("a58a70",-120,ZB-.1,120,60,low,.3)
	var y=0.0
	for layer in [["6c9b6a",.16],["8f7059",.5],["a5856a",.6],["bb9c7e",.75]]:
		b(layer[0],0,y-layer[1]/2-.02,ZB-.24,240,layer[1],.4)
		y-=layer[1]
	for i in 46:
		var x=-70+i*3.1
		if x>X0-2 and x<X1+5:continue
		ball(["b59a80","94785f","c4ad95"][i%3],x,-.6-.42*(i%3),ZB-.04,.5+.12*(i%4),.34,.3)
	b("b4b9bb",(X0+X1)/2+1.6,low+.02,(ZB+ZF)/2,X1-X0+6.4,.14,ZF-ZB+3.4)

func city():
	var r=RandomNumberGenerator.new()
	r.seed=11
	var tones=["d7a5c3","c99bbd","b9a9cf","d9c3a8","c7b8b0","a9b6cc","e2b9a7"]
	for i in 54:
		var x=-92+i*3.5+r.randf_range(-1.2,1.2)
		var z=-50-r.randf()*34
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
	for i in 34:tree(-84+i*5.1+r.randf_range(-1.5,1.5),-43.5-r.randf()*4.5,r.randf_range(1.6,2.2),r.randi()%4)
	for i in 16:tree((-1 if i%2 else 1)*(46+i*2.2),-19-r.randf()*20,r.randf_range(1.6,2.2),r.randi()%4)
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

func glazing(parent):
	var mi=instances(shapes.box,glass,panes.size(),true)
	for i in panes.size():
		var k=float(panes[i][1])
		mi.multimesh.set_instance_transform(i,panes[i][0])
		mi.multimesh.set_instance_custom_data(i,Color(fposmod(sin(k*12.9898+i*.37)*43758.5,1.0),fposmod(sin(k*78.233+i)*12543.1,1.0),0,0))
	parent.add_child(mi)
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
	var kinds=PackedVector2Array()
	for p in list:
		var mesh=p[0]
		if mesh is String:mesh=shapes[mesh] if shapes.has(mesh) else kit[mesh]
		var xf=p[1]
		var turn=xf.basis.inverse().transposed()
		var light=1.0-(p[3] if p.size()>3 else 0.0)
		for s in mesh.get_surface_count():
			var arr=mesh.surface_get_arrays(s)
			var size=arr[Mesh.ARRAY_VERTEX].size()
			var base=verts.size()
			verts.append_array(xf*arr[Mesh.ARRAY_VERTEX])
			for n in arr[Mesh.ARRAY_NORMAL]:norms.append((turn*n).normalized())
			# Los modelos llegan en una sola superficie, con los vértices de cada color seguidos: así se cambia la ropa.
			# El material: el de los modelos viene en el alfa de sus vértices; el de una pieza suelta, de su color.
			for band in mesh.get_meta("tramos") if p[2] is Dictionary else [["",0,size]]:
				var kind=Materias.de(str(p[2]))
				if p[2] is Dictionary:
					var own=arr[Mesh.ARRAY_COLOR][band[1]].a
					kind=clampi(int((1.0-own)*25.0+.5),0,11) if own>=.5 else 0
				var ks=PackedVector2Array()
				ks.resize(band[2])
				ks.fill(Vector2(kind,1))
				kinds.append_array(ks)
				var c=Color(p[2].get(band[0],band[0])) if p[2] is Dictionary else Color(p[2])
				c.a=light
				var cc=PackedColorArray()
				cc.resize(band[2])
				cc.fill(c)
				cols.append_array(cc)
			for i in arr[Mesh.ARRAY_INDEX]:index.append(base+i)
	var out=[]
	out.resize(Mesh.ARRAY_MAX)
	out[Mesh.ARRAY_VERTEX]=verts
	out[Mesh.ARRAY_NORMAL]=norms
	out[Mesh.ARRAY_COLOR]=cols
	out[Mesh.ARRAY_INDEX]=index
	out[Mesh.ARRAY_TEX_UV2]=kinds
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

# Desde dentro solo cambian el cielo y los materiales: la luz de la planta la pone la planta.
func daylight(hour,sun,env):
	# Dentro solo cambia cuando cambia la hora.
	if inner and absf(hour-lit)<.004:return
	lit=hour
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
	var day=clampf((hour-6.0)/14.0,0,1)
	var arc=sin(day*PI)
	var moon=night>.7
	if not inner:
		sun.light_color=mix.call(3)
		sun.light_energy=lerpf(p[4],q[4],f)
		env.ambient_light_color=mix.call(5)
		env.ambient_light_energy=lerpf(p[6],q[6],f)
		env.fog_enabled=true
		env.fog_light_color=horizon
		# El sol cruza por delante de la fachada para modelarla; de noche la luna queda quieta.
		sun.rotation=Vector3(-deg_to_rad(44.0 if moon else 16+34*arc),deg_to_rad(-34.0 if moon else lerpf(58,-58,day)),0)
	env.background_color=horizon
	# En el cielo se ve detrás del edificio y más bajo: es un decorado, no astronomía.
	sky_mat.set_shader_parameter("hacia",Vector3(-.42,.27,-1) if moon else Vector3(lerpf(.75,-.75,day),.04+.34*arc,-1))
	sky_mat.set_shader_parameter("astro",Color("dfe8ff") if moon else Color("ffe7b5"))
	var busy=.62
	if hour>=23 or hour<6:busy=.34
	elif hour>=20:busy=.8
	glass.set_shader_parameter("ocupadas",busy)
	glass.set_shader_parameter("cielo",mix.call(1).lerp(Color("5b8296"),.6))
	for m in [solid,leafy,glass,glow_floor,glow_air,water,sky_mat]:m.set_shader_parameter("noche",night)
	if beacon:beacon.material_override.set_shader_parameter("noche",night)
	for m in [solid,leafy]:m.set_shader_parameter("bruma",horizon)
	for l in lamps:
		l.light_energy=1.5*smoothstep(.25,.9,night)
		l.visible=l.light_energy>.01 and not inner
	cloud_mat.albedo_color=Color.WHITE.lerp(horizon,.45).lerp(Color("2c3f63"),night*.9)
	life.hour=hour
	life.night=night

func animate(dt,quiet):
	if not quiet:clock+=dt
	for m in [solid,leafy,sky_mat,water,wings]:m.set_shader_parameter("reloj",clock)
	if beacon and beacon.visible:beacon.material_override.set_shader_parameter("reloj",clock)
	leafy.set_shader_parameter("viento",0.0 if quiet else 1.0)
	flock.visible=night<.5 and not inner
	if inner:
		if turn%6==0:life.visible=plaza_in_view()
		turn+=1
		if not life.visible:return
	clouds.position.x=pingpong(clock*.35+40,80)-40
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
