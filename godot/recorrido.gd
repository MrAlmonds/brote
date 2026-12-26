extends Node3D
const Comunes=preload("res://comunes.gd")
# Interior completo para recorrer la planta a pie. La vista de planta recorta los muros para poder ver dentro; aquí se
# cambian por paredes hasta el techo, con ventanas a la calle, falso techo de placas, luminarias, puertas altas,
# pasamanos y rótulos. Todo sale del mismo plano, así que vale para cualquier planta.
# Con `cut` monta lo mismo para la vista de planta: muros recortados, sin techo, y lo que cuelga, bajado hasta que cabe.
const T=2.3
const H=3.4
const W=.24
const SILL=.95
const HEAD=2.62
const DOOR=2.36
const IVORY="e7e8e0"
const FRAME="c9d3d6"
const WHITE="f7f6fd"
const NAVY="284052"
const JADE="117983"
const STEEL="a9b7bd"
# Luminarias del vestíbulo, contando casillas desde donde acaba la planta.
const HALL=[Vector2i(0,5),Vector2i(0,7)]
# Con alfa 0, luce.
const COVE="fff1d600"

# Alturas de la vista de planta: las dos fachadas, los muros de dentro y el murete tras un cabecero de espaldas.
const BACK=3.02
const CUT=2.0
const FRONT=1.3
# Puertas de la calle en la planta baja (planta.gd, `gate`): ahí la fachada solo lleva el dintel.
const GATES=[[22,24],[35,36]]

var cut=false
var sink=0.0
var plan
var s
var cols=0
var rows=0
var walls=[]
var wall_mat
var ceiling_mat
var glass
# Ventanas: columna → persiana bajada (0 a 1), al norte y al sur.
var north={}
var south={}
# En la vista de planta, ventanales de delante con una cama detrás: sin montante ni persiana, para no taparla.
var bedside={}
var west=false
var spots=[]
var room_at={}
# Rótulos: dónde va cada uno; la imagen la manda la web (`signs`) y puede llegar antes o después.
var marks=[]
var sign_mat
var sign_map={}
var sign_node
var board_mat
var hands=[]
# Dónde se aparece al salir del ascensor.
var arrival=Vector3.ZERO
# Lo que se puede tocar, además de las camas: [qué es, dónde y desde qué distancia].
var touch=[]
# El interruptor de cada sala, junto a su puerta.
var switches={}

func setup(planta):
	plan=planta
	wall_mat=ShaderMaterial.new()
	wall_mat.shader=preload("res://muro.gdshader")
	ceiling_mat=ShaderMaterial.new()
	ceiling_mat.shader=preload("res://techo.gdshader")
	sign_mat=ShaderMaterial.new()
	sign_mat.shader=preload("res://rotulo.gdshader")
	board_mat=sign_mat.duplicate()
	glass=StandardMaterial3D.new()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color=Color(.8,.93,1.0,.13)
	glass.roughness=.05
	glass.cull_mode=BaseMaterial3D.CULL_DISABLED

func build(data):
	for n in get_children():n.free()
	s=data
	rows=s.tiles.size()
	cols=s.tiles[0].size()
	walls.clear()
	north.clear()
	south.clear()
	bedside.clear()
	spots.clear()
	room_at.clear()
	marks.clear()
	touch.clear()
	switches.clear()
	art=0
	hands.clear()
	sign_node=null
	for k in s.rooms.size():
		var q=s.rooms[k].rect
		for j in range(q.y,q.y+q.h):
			for i in range(q.x,q.x+q.w):room_at[Vector2i(i,j)]=k
	west=s.tiles[6][1]!="wall"
	# Con una cama de espaldas a quien mira, el muro de su cabecero baja para no taparla.
	dips.clear()
	if cut:
		for b in s.layout:
			if b.headDown:dips[Vector2i(b.x,b.y+1)]=true
	windows()
	lamps()
	runs()
	if not cut:doors()
	corridor()
	dress_corridor()
	dress_rooms()
	dress_beds()
	for j in rows:
		for i in cols:
			if tile(i,j) in ["rub","sink"]:touch.append(["gel" if tile(i,j)=="rub" else "sink:%d,%d"%[i,j],Vector3((i+.5)*T,1,(j+.5)*T),2.6])
	for d in plan.desks:touch.append(["pc",d*Vector3(0,.862,0),3.6])
	# Los cacharros con minijuego: el carro de limpieza, los contenedores y, en el sótano −2, el autoclave.
	for c in plan.carts:touch.append(["cart",c+Vector3(0,.9,0),2.8])
	for b in plan.bins:touch.append(["bins",b+Vector3(0,.5,0),2.6])
	if s.unit=="cssd":touch.append(["autoclave",Vector3(3.6*T,1.0,10.3*T),3.4])
	lobby()
	if not cut and s.unit in ["cafe","lab","cssd"]:Comunes.new(plan).above(self,s)
	flush()
	hang_signs()
	if not cut:ceiling(Vector2(cols*T/2,rows*T/2),Vector2(cols*T-T+W,rows*T-T+W))
	light()

func tile(i,j):
	if i<0 or j<0 or i>=cols or j>=rows:return "wall"
	return s.tiles[j][i]
func room(i,j):
	var k=room_at.get(Vector2i(i,j),-1)
	return s.rooms[k] if k>=0 else null
func box(c,x,y,z,w,h,d,turn=0.0):
	if cut:
		# Lo que baja no asoma por debajo del suelo.
		var top=y-sink+h/2
		h=minf(h,top)
		if h<=0:return
		y=top-h/2
	plan.box(c,x,y,z,w,h,d,turn)
# Cuelga algo que llega a la altura `top` en la pared de `z`: donde el muro está recortado, baja hasta que cabe.
func hung(top,x,z,fn,w=.5):
	var was=sink
	if cut:sink=maxf(sink,top-roof(x,z,w)+.07)
	fn.call()
	sink=was
func side(x,y,z,w,h,d,c=IVORY):
	walls.append([Transform3D(Basis.from_scale(Vector3(w,h,d)),Vector3(x,y,z)),Color(c)])

# ── Paredes ──────────────────────────────────────────────────────────────────
# Dónde hay ventana: en las fachadas, salvo detrás de un cabecero, de un lavabo o en almacenes y quirófanos.
func windows():
	var heads={}
	for b in s.layout:
		if b.headDown and b.y>=rows-3:
			if cut:bedside[int(b.x)]=true
			else:heads[Vector2i(b.x,1)]=true
		if not b.headDown and b.y==1:heads[Vector2i(b.x,0)]=true
	for i in range(1,cols-1):
		for face in 2:
			var j=1 if face==0 else rows-2
			var r=room(i,j)
			if r==null or r.kind in ["support","operating"] or tile(i,j) in ["wall","sink"] or heads.has(Vector2i(i,face)):continue
			(north if face==0 else south)[i]=0.0 if face==1 and bedside.has(i) else [.08,.22,.0,.34,.14][(i*7+face*3)%5]

func runs():
	# Tramos de pared en medias casillas: cada tabique va por el centro de las suyas.
	for j in rows:run(j)
	for i in cols:
		var on=[]
		for j in rows:
			var here=tile(i,j)=="wall" and not (i==0 and west and j in [5,6,7])
			on.append(here and j>0 and plan.solid(s,i,j-1))
			on.append(here and j<rows-1 and plan.solid(s,i,j+1))
		stretch(on,func(a,b):
			# Donde ya pasa un tramo horizontal, el vertical empieza en su cara.
			var z0=a*T/2+(W/2 if int(a)%2==1 else 0.0)
			var z1=b*T/2-(W/2 if int(b)%2==1 else 0.0)
			var high=tall(1)
			side((i+.5)*T,high/2,(z0+z1)/2,W,high,z1-z0)
			cap((i+.5)*T,high,(z0+z1)/2,W,z1-z0))
	if west:big_window()

# Los muros de la fila `j`, con sus ventanas.
func run(j):
	var high=tall(j)
	var gates=[]
	if cut and s.unit=="cafe" and j==rows-1 and cols>=40:
		for g in GATES:gates.append_array(range(g[0],g[1]+1))
	var on=[]
	for i in cols:
		var here=tile(i,j)=="wall" and not i in gates
		var open=not i in gates and ((j==0 and north.has(i)) or (j==rows-1 and south.has(i)))
		if open:opening(i,j)
		# Las que dentro no están (tapadas por un cabecero o un lavabo) sí se ven desde la calle.
		elif cut and j==0 and i>0 and i<cols-1:plan.cover_window((i+.5)*T,1.95,(j+.5)*T-W/2,1.36,i,-1)
		elif cut and j==rows-1 and here and room(i,j-1)!=null:plan.cover_window((i+.5)*T,1.95,(j+.5)*T+W/2,1.36,i,1)
		on.append(here and not open and i>0 and plan.solid(s,i-1,j))
		on.append(here and not open and i<cols-1 and plan.solid(s,i+1,j))
	var row=func(a,b,high):
		var x0=a*T/2-(W/2 if int(a)%2==1 else 0.0)
		var x1=b*T/2+(W/2 if int(b)%2==1 else 0.0)
		side((x0+x1)/2,high/2,(j+.5)*T,x1-x0,high,W)
		cap((x0+x1)/2,high,(j+.5)*T,x1-x0,W)
	var low=[]
	for k in on.size():low.append(on[k] and j<rows-1 and dips.has(Vector2i(k/2,j)))
	stretch(range(on.size()).map(func(k):return on[k] and not low[k]),row.bind(high))
	stretch(low,row.bind(FRONT))
	if gates.size():
		for g in GATES:
			var x0=g[0]*T
			var x1=(g[1]+1)*T
			side((x0+x1)/2,(2.1+high)/2,(j+.5)*T,x1-x0,high-2.1,W)
			cap((x0+x1)/2,high,(j+.5)*T,x1-x0,W)

# En las zonas comunes, la vista de planta solo toma de aquí la fachada de delante.
func facade(data):
	for n in get_children():n.free()
	s=data
	rows=s.tiles.size()
	cols=s.tiles[0].size()
	walls.clear()
	north.clear()
	south.clear()
	bedside.clear()
	dips.clear()
	room_at.clear()
	marks.clear()
	hands.clear()
	sign_node=null
	for k in s.rooms.size():
		var q=s.rooms[k].rect
		for j in range(q.y,q.y+q.h):
			for i in range(q.x,q.x+q.w):room_at[Vector2i(i,j)]=k
	windows()
	run(rows-1)
	flush()

# Hasta dónde llega el muro recortado en ese trozo de pared.
var dips={}
func roof(x,z,w=.5):
	if z<T:return BACK
	if z>(rows-1)*T:return BACK
	for i in range(int(floor((x-w/2)/T)),int(floor((x+w/2)/T))+1):
		if dips.has(Vector2i(i,int(z/T))):return FRONT
	return CUT
func tall(j):
	return H if not cut else (BACK if j==0 or j==rows-1 else CUT)
# El canto oscuro de los muros recortados.
func cap(x,y,z,w,d):
	if cut:box(NAVY,x,y+.037,z,w+.016,.074,d+.016)

func stretch(on,fn):
	var start=-1
	for k in on.size()+1:
		var here=k<on.size() and on[k]
		if here and start<0:start=k
		elif not here and start>=0:
			fn.call(start,k)
			start=-1

func opening(i,j):
	var x=(i+.5)*T
	var z=(j+.5)*T
	# `dir` apunta hacia dentro de la sala.
	var dir=1 if j==0 else -1
	var half=.9
	var clear=j!=0 and bedside.has(i)
	var head=HEAD+.24 if clear else HEAD
	var high=tall(j)
	cap(x,high,z,T,W)
	for a in [-1,1]:side(x+a*(half+(T/2-half)/2),high/2,z,T/2-half,high,W)
	side(x,SILL/2,z,half*2,SILL,W)
	side(x,(head+high)/2,z,half*2,high-head,W)
	var mid=(SILL+head)/2
	var tall=head-SILL
	for a in [-1,1]:box(WHITE,x+a*(half-.03),mid,z,.06,tall,.15)
	if not clear:box(WHITE,x,mid,z,.055,tall,.1)
	box(WHITE,x,head-.03,z,half*2,.06,.15)
	box(WHITE,x,SILL+.03,z,half*2,.06,.15)
	# Repisa y persiana.
	box(WHITE,x,SILL+.015,z+dir*.2,half*2+.16,.05,.24)
	var drop=[north,south][0 if j==0 else 1][i]
	box("dfe4e0",x,head-.05,z+dir*.13,half*2-.02,.1,.1)
	for k in int(round(drop*tall/.075)):box("eceee6",x,head-.13-k*.075,z+dir*.13,half*2-.06,.05,.02)
	pane(Vector3(x,mid,z),Vector3(half*2-.1,tall-.1,.02))

# El pasillo acaba en un ventanal de suelo a techo.
func big_window():
	var x=.5*T
	var z0=5*T
	var z1=8*T
	var mid=(z0+z1)/2
	side(x,.15,mid,W,.3,z1-z0)
	var top=CUT if cut else 2.9
	if cut:cap(x,top,mid,W,z1-z0)
	else:side(x,(2.9+H)/2,mid,W,H-2.9,z1-z0)
	for k in 4:box(WHITE,x,.3+(top-.3)/2,z0+k*T+(.04 if k==0 else (-.04 if k==3 else 0.0)),.16,top-.3,.08)
	for y in [.33,1.2 if cut else 2.16,top-.03]:box(WHITE,x,y,mid,.14,.06,z1-z0)
	box(WHITE,x+.2,.32,mid,.26,.05,z1-z0+.1)
	pane(Vector3(x,.3+(top-.3)/2,mid),Vector3(.02,top-.3,z1-z0-.1))

func pane(at,size):
	var m=MeshInstance3D.new()
	var mesh=BoxMesh.new()
	mesh.size=size
	mesh.material=glass
	m.mesh=mesh
	m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)
	m.position=at

# ── Puertas ──────────────────────────────────────────────────────────────────
func doors():
	for j in rows:
		for i in cols:
			if tile(i,j)=="door":
				var x=(i+.5)*T
				var z=(j+.5)*T
				side(x,(DOOR+.16+H)/2,z,T,H-DOOR-.16,W)
				for a in [-1,1]:box(FRAME,x+a*1.09,DOOR/2,z,.12,DOOR,.3)
				box(FRAME,x,DOOR+.08,z,T+.06,.16,.3)
				box("9aa9ae",x,.02,z,T,.03,.3)
				for a in [-1,1]:box(JADE,x,DOOR+.08,z+a*.153,T*.5,.07,.01)
			elif tile(i,j)=="entrance" and tile(i,j-1)!="entrance":
				var n=1
				while tile(i,j+n)=="entrance":n+=1
				side((i+.5)*T,(2.2+H)/2,(j+n/2.0)*T,W,H-2.2,n*T)

# ── Techo y luz ──────────────────────────────────────────────────────────────
func lamps():
	for r in s.rooms:
		var q=r.rect
		var n=maxi(1,roundi(q.w/3.0))
		for k in n:spots.append(Vector2i(int(q.x+floor((k+.5)*q.w/n)),int(q.y+q.h/2)))

func ceiling(at,size):
	var m=MeshInstance3D.new()
	var mesh=PlaneMesh.new()
	mesh.size=size
	mesh.flip_faces=true
	mesh.material=ceiling_mat
	m.mesh=mesh
	# No proyecta sombra: la luz cenital que marca los contactos con el suelo viene de arriba.
	m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.position=Vector3(at.x,H,at.y)
	add_child(m)

# La ficha de luz de la planta (ver andar.gdshaderinc) y los rincones oscurecidos.
func light():
	# Tres columnas más, para el vestíbulo.
	var wide=cols+3
	var img=Image.create_empty(wide,rows+2,false,Image.FORMAT_RGBAH)
	var level={}
	for j in range(4,9):
		for i in range(cols,wide):
			var lamp=0.0
			for p in HALL:lamp+=1.0/(1.0+Vector2(i+.5,j+.5).distance_squared_to(Vector2(cols+p.x+.5,p.y+.6))/1.6)
			level[Vector2i(i,j)]=Vector2(minf(lamp,1.2),0)
	for p in HALL:spots.append(Vector2i(cols+p.x,p.y))
	for t in room_at:
		var r=s.rooms[room_at[t]].rect
		var here=Vector2(t)+Vector2(.5,.5)
		var lamp=0.0
		for p in spots:
			if room_at.get(p,-1)!=room_at[t]:continue
			lamp+=1.0/(1.0+here.distance_squared_to(Vector2(p)+Vector2(.5,.6))/1.6)
		var sky=0.0
		for i in range(r.x,r.x+r.w):
			if r.y==1 and north.has(i):sky+=1.0/(1.0+here.distance_squared_to(Vector2(i+.5,.5))/2.4)
			if r.y+r.h==rows-1 and south.has(i):sky+=1.0/(1.0+here.distance_squared_to(Vector2(i+.5,rows-.5))/2.4)
		if west and s.rooms[room_at[t]].kind=="corridor":sky+=3.0/(1.0+pow(here.x-.5,2)/5.0)
		level[t]=Vector2(minf(lamp,1.2),minf(sky,1.0))
	for j in rows:
		for i in wide:
			var t=Vector2i(i,j)
			var v=level.get(t)
			if v==null:
				# Un muro toma la luz de las salas que toca.
				v=Vector2.ZERO
				var n=0
				for a in [-1,0,1]:
					for b in [-1,0,1]:
						var u=level.get(t+Vector2i(a,b))
						if u!=null:
							v+=u
							n+=1
				if n:v/=n
			# El alfa dice si las paredes de la sala llevan el mural.
			var here=room(i,j)
			img.set_pixel(i,j,Color(v.x,v.y,1.0 if t in spots else 0.0,1.0 if here!=null and here.kind in ["bay","single"] else 0.0))
	for i in cols:
		for face in 2:
			var set=[south,north][face]
			var r=room(i,rows-2 if face==0 else 1)
			var ends=Vector2(r.rect.x-.5,r.rect.x+r.rect.w+.5)*T if r!=null else Vector2(-1,-1)
			img.set_pixel(i,rows+face,Color(1.0 if set.has(i) else 0.0,ends.x,ends.y,set.get(i,0.0)))
	# Rincones: el plano de los muros, desenfocado encogiéndolo y estirándolo.
	var plano=Image.create_empty(wide*8,rows*8,false,Image.FORMAT_RGBAH)
	plano.fill(Color.WHITE)
	for w in walls:
		var o=w[0].origin
		var e=Vector3(w[0].basis.x.length(),w[0].basis.y.length(),w[0].basis.z.length())
		if o.y-e.y/2>.1:continue
		plano.fill_rect(Rect2i(roundi((o.x-e.x/2)*8/T),roundi((o.z-e.z/2)*8/T),maxi(1,roundi(e.x*8/T)),maxi(1,roundi(e.z*8/T))),Color.BLACK)
	plano.resize(wide*4,rows*4,Image.INTERPOLATE_BILINEAR)
	plano.resize(wide*2,rows*2,Image.INTERPOLATE_BILINEAR)
	plano.resize(wide*4,rows*4,Image.INTERPOLATE_BILINEAR)
	var lit=ImageTexture.create_from_image(img)
	var dim=ImageTexture.create_from_image(plano)
	for m in all_materials():
		m.set_shader_parameter("luz",lit)
		m.set_shader_parameter("rincones",dim)
		m.set_shader_parameter("tamano",Vector2(wide,rows)*T)
	var tone=Color(plan.COLORS[s.unit])
	wall_mat.set_shader_parameter("friso",tone.lerp(Color("e9edea"),.42))
	wall_mat.set_shader_parameter("mural",tone.lerp(Color("e9edea"),.22))
	wall_mat.set_shader_parameter("zocalo",tone.darkened(.42).lerp(Color("31505c"),.5))

func all_materials():
	return own() if cut else plan.materials()+own()
func own():return [wall_mat,ceiling_mat,sign_mat,board_mat]
func tune(key,value):
	for m in all_materials():m.set_shader_parameter(key,value)

# ── Pasillo ──────────────────────────────────────────────────────────────────
func corridor():
	var top=4.5*T+W/2
	var low=8.5*T-W/2
	var x0=.5*T+W/2
	var x1=(cols-.5)*T-W/2
	# Foseados a los lados con luz indirecta: bajan el techo junto a las paredes y dan fondo al centro.
	for a in [] if cut else [[top,1],[low,-1]]:
		box("eef0eb",(x0+x1)/2,H-.17,a[0]+a[1]*.6,x1-x0,.34,1.2)
		box(COVE,(x0+x1)/2,H-.3,a[0]+a[1]*1.215,x1-x0,.05,.03)
	# Pasamanos con topes, a lo largo de cada tramo de pared.
	for a in [[4,top,1],[8,low,-1]]:
		var on=[]
		for i in cols:
			var here=tile(i,a[0])=="wall"
			on.append(here and i>0)
			on.append(here and i<cols-1)
		stretch(on,func(p,q):
			var u=maxf(p*T/2,x0)+.14
			var v=minf(q*T/2,x1)-.14
			if v-u<.5:return
			# Recortado, va pegado al muro: así pasa por detrás de lo que se ha bajado.
			var z=a[1]+a[2]*(.018 if cut else .075)
			var rail=plan.SIGNS.get(s.unit,JADE)
			box(rail,(u+v)/2,1.1,z,v-u,.11,.045)
			box(Color(rail).lightened(.45).to_html(false),(u+v)/2,1.16,z,v-u,.02,.05)
			for k in [u,v]:box(rail,k,1.1,a[1]+a[2]*.045,.05,.11,.1)
			box("5f7f88",(u+v)/2,.36,a[1]+a[2]*.02,v-u,.16,.04))

# ── Rótulos y decoración ─────────────────────────────────────────────────────
# `turn`: 0 mira al sur, PI al norte, PI/2 al este y -PI/2 al oeste.
func mark(key,x,y,z,turn,grow=1.0):marks.append([key,Vector3(x,y-sink,z),turn,grow])
# Cuadro o cartel con su marco. `d` es hacia dónde mira: (0,1) al sur, (1,0) al este…
func frame(key,x,y,z,turn,w,h,tone="cb925c",rim=.05):
	hung(y+h/2+rim,x,z,framed.bind(key,x,y,z,turn,w,h,tone,rim),w if absf(sin(turn))<.5 else .1)
func framed(key,x,y,z,turn,w,h,tone,rim):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	box(tone,x+out.x*.02,y,z+out.z*.02,w+rim*2,h+rim*2,.05,turn)
	mark(key,x+out.x*.052,y,z+out.z*.052,turn)
func poster(key,x,y,z,turn):frame(key,x,y,z,turn,.86,1.21,"f7f5ee",.03)
const ART=["sea","lemons","peaks","balloons","woods","rooftop","shapes","lighthouse"]
func painting(k,x,y,z,turn):frame(ART[k%ART.size()],x,y,z,turn,1.34,.856,["cb925c","f7f5ee","284052"][k%3])
# Dispensador de gel de pared, con su bandeja.
func dispenser(x,y,z,turn):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	box("f7f6fd",x+out.x*.03,y,z+out.z*.03,.26,.46,.05,turn)
	box("dfe8ea",x+out.x*.1,y+.04,z+out.z*.1,.17,.28,.13,turn)
	box("4fb9b3",x+out.x*.1,y-.02,z+out.z*.1,.13,.15,.135,turn)
	box(JADE,x+out.x*.12,y-.13,z+out.z*.12,.11,.06,.17,turn)
	box("b7c4c8",x+out.x*.1,y-.25,z+out.z*.1,.2,.02,.15,turn)
	touch.append(["gel",Vector3(x,y,z)+out*.1,2.1])
func fire_point(x,z,turn):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var at=Vector3(x,0,z)+out*.17
	for k in 3:box("c9413d",at.x,.86,at.z,.22,.56,.22,turn+k*PI/6)
	box("a8322f",at.x,1.17,at.z,.13,.08,.13,turn)
	box("24333f",at.x,1.23,at.z,.07,.08,.16,turn)
	box("24333f",at.x+out.z*.15,.98,at.z-out.x*.15,.035,.4,.035,turn+.2)
	box("e9ecec",at.x+out.x*.112,.9,at.z+out.z*.112,.12,.16,.01,turn)
	hung(1.97,x,z,mark.bind("fire",x+out.x*.012,1.72,z+out.z*.012,turn))
# Banco de espera de tres plazas.
func bench(x,z,turn,seats=3):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var way=Vector3(1,0,0).rotated(Vector3.UP,turn)
	var at=Vector3(x,0,z)+out*.42
	box("8fa0a8",at.x,.36,at.z,seats*.66,.06,.1,turn)
	for k in seats:
		var p=at+way*((k-(seats-1)/2.0)*.66)
		box(JADE,p.x,.45,p.z,.58,.08,.52,turn)
		box(JADE,p.x-out.x*.24,.76,p.z-out.z*.24,.58,.46,.07,turn)
		box("0c5f66",p.x-out.x*.24,.98,p.z-out.z*.24,.58,.04,.08,turn)
	for e in [-1,1]:
		var p=at+way*(e*(seats*.33-.16))
		box("8fa0a8",p.x,.18,p.z,.07,.36,.07,turn)
		box("8fa0a8",p.x,.02,p.z,.09,.04,.5,turn)
	plan.shade(at.x,at.z,seats*.66+.5 if absf(out.z)>.5 else 1.1,1.1 if absf(out.z)>.5 else seats*.66+.5)
func plant(x,z,size=1.5):
	plan.static_model("Planta",x,.01,z,size)
	plan.shade(x,z,1.1,1.1)
# Camilla aparcada contra la pared.
func stretcher(x,z,turn):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	plan.static_model("Cama",x+out.x*.72,.02,z+out.z*.72,1.32,turn+PI/2)
	plan.shade(x+out.x*.72,z+out.z*.72,2.7,1.5)
func linen(x,z,turn):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var at=Vector3(x,0,z)+out*.45
	box("5f86a8",at.x,.62,at.z,.95,.8,.7,turn)
	box("f4f3e8",at.x,1.1,at.z,.8,.2,.56,turn)
	box("8fb8e8",at.x+.1,1.25,at.z,.5,.12,.46,turn)
	for a in [-1,1]:box("132c3b",at.x+a*.36,.12,at.z,.12,.22,.12)
	plan.shade(at.x,at.z,1.4,1.2)

func dress_corridor():
	var top=4.5*T+W/2
	var low=8.5*T-W/2
	var x0=.5*T+W/2
	var x1=(cols-.5)*T-W/2
	var station=0.0
	var n=0
	for i in cols:
		if tile(i,6)=="nurse":
			station+=(i+.5)*T
			n+=1
	if n:station/=n
	else:station=cols*T/2
	# Lo que se cuelga entre puerta y puerta: se reparte siguiendo una lista, distinta en cada pared.
	var lists=[["hands","art","chairs","contact","fire","thanks","line","linen","wanted","chairs"],["art","fever","fire","wanted","chairs","line","thanks","stretcher","contact","hands"]]
	for face in 2:
		var j=4 if face==0 else 8
		var z=top if face==0 else low
		var out=1 if face==0 else -1
		var turn=0.0 if face==0 else PI
		var doors=[]
		for i in cols:
			if tile(i,j)=="door":doors.append((i+.5)*T)
		for x in doors:
			var r=room(int(x/T),j-1 if face==0 else j+1)
			portal(x,z,out)
			if r:hung(2.1,x+out*1.57,z,mark.bind("room:"+str(r.id),x+out*1.57,1.86,z+out*.062,turn))
			dispenser(x-out*1.52,1.42,z+out*.045,turn)
		var edges=[x0-1.9]+doors+[x1+1.9]
		var turnover=0
		for k in edges.size()-1:
			var a=edges[k]+(2.05 if k>0 else 2.4)
			var b=edges[k+1]-(2.05 if k<edges.size()-2 else 2.4)
			var length=b-a
			if length<1.0:continue
			# La pizarra de camas, frente al control.
			if face==0 and not s.layout.is_empty() and station>=edges[k] and station<edges[k+1] and length>3.0:
				hung(3.0,(a+b)/2,z,board.bind((a+b)/2,z,turn),2.8)
				if length>6.5:
					frame("notices",b-.9,1.82,z,turn,1.9,1.127)
					poster("hands",a+.4,1.85,z,turn)
				continue
			var count=maxi(1,int(floor(length/2.7)))
			for m in count:
				var x=a+(m+.5)*length/count
				# En las zonas comunes no hay tabique de pasillo en todas partes: sin pared, no se cuelga nada.
				if tile(int(x/T),j)!="wall":
					turnover+=1
					continue
				hang(lists[face][turnover%lists[face].size()],x,z,turn,length/count)
				turnover+=1
	# Número y nombre de la planta, pintados en el suelo junto a los ascensores.
	# Y otra vez en la otra punta, que es lo que se ve al empezar. En las zonas comunes ahí hay jardineras.
	for i in [] if s.unit in ["cafe","lab","cssd"] else [3.4,cols-3.4]:
		mark("ground",i*T,.03,6.75*T,0.0)
		marks[-1].append(true)
	# Letreros del techo, cada uno con dos caras.
	for f in [] if cut else ([.36,.7] if cols>36 else [.42,.78]):
		var x=cols*T*f
		var z=(top+low)/2
		box("dfe6e8",x,H-.62,z,.1,.52,3.0)
		for a in [-1,1]:box("8fa0a8",x,H-.18,z+a*1.2,.03,.36,.03)
		mark("hang:lifts",x-.056,H-.62,z,-PI/2)
		mark("hang:desk",x+.056,H-.62,z,PI/2)
	# Reloj y salida al final del pasillo.
	clock(x1-.01,2.62,(top+low)/2-2.1,-PI/2)
	if not cut:mark("exit",x1-.012,2.72,(top+low)/2,-PI/2,1.25)

# Marco de color de suelo a foseado alrededor de cada puerta: se sabe dónde se entra desde la otra punta del pasillo.
func portal(x,z,out):
	var c=plan.SIGNS.get(s.unit,Color(plan.COLORS[s.unit]).darkened(.16).to_html(false))
	for a in [-1,1]:
		var top=roof(x+a*1.59,z,.8) if cut else H-.34
		box(c,x+a*1.59,top/2,z+out*.022,.86,top,.05)
		box("f7f5ee",x+a*2.035,top/2,z+out*.022,.03,top,.056)
	var top=H-.34
	if not cut:box(c,x,(DOOR+.16+top)/2,z+out*.022,T+.02,top-DOOR-.16,.05)

var art=0
func hang(what,x,z,turn,room_for=9.0):
	var out=1 if turn==0.0 else -1
	if what=="thanks" and room_for<2.3:what="art"
	match what:
		"art":
			painting(art,x,1.92,z,turn)
			art+=1
		"chairs":
			bench(x,z,turn)
			painting(art,x,2.02,z,turn)
			art+=1
		"fire":
			fire_point(x-.5,z,turn)
			plant(x+.55,z+out*.5)
		"thanks":frame("thanks",x,1.95,z,turn,1.9,1.127)
		"linen":linen(x,z,turn)
		"stretcher":stretcher(x,z,turn)
		_:poster(what,x,1.86,z,turn)

# Pizarra blanca con las camas y lo que se sabe de cada una.
func board(x,z,turn):
	var w=2.72
	var h=w*420/704
	var y=2.13
	var out=1 if turn==0.0 else -1
	touch.append(["board",Vector3(x,y,z),4.0])
	box("b7c4c8",x,y,z+out*.02,w+.1,h+.1,.05)
	box("dfe6e8",x,y-h/2-.05,z+out*.09,w*.5,.03,.12)
	for k in 3:box(["c9413d","117983","284052"][k],x-.3+k*.22,y-h/2-.02,z+out*.09,.16,.03,.03)
	sheet_of(board_mat,[[Transform3D(Basis(Vector3.UP,turn)*Basis.from_scale(Vector3(w,h,1)),Vector3(x,y-sink,z+out*.052)),Color(0,0,1,1)]])

func clock(x,y,z,turn):hung(y+.28,x,z,clocked.bind(x,y,z,turn))
func clocked(x,y,z,turn):
	mark("clock",x,y,z,turn)
	var node=Node3D.new()
	add_child(node)
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	node.position=Vector3(x,y-sink,z)+out*.012
	node.rotation.y=turn
	for k in 2:
		var hand=MeshInstance3D.new()
		var mesh=BoxMesh.new()
		mesh.size=Vector3(.03 if k==0 else .02,.14 if k==0 else .2,.008)
		mesh.material=ink()
		hand.mesh=mesh
		hand.position=Vector3(0,mesh.size.y*.42,.004*k)
		var pivot=Node3D.new()
		node.add_child(pivot)
		pivot.add_child(hand)
		hands.append([pivot,k])
var ink_mat
func ink():
	if not ink_mat:
		ink_mat=StandardMaterial3D.new()
		ink_mat.albedo_color=Color(NAVY)
		ink_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	return ink_mat
func tell_time(hour):
	for h in hands:h[0].rotation.z=-TAU*(fmod(hour,12.0)/12.0 if h[1]==0 else fmod(hour,1.0))

# Habitaciones: cuadros, la hoja de la habitación, reloj o balda y, junto a la puerta, gel, guantes y un cartel.
func dress_rooms():
	var k=0
	for r in s.rooms:
		if r.kind=="corridor":continue
		var q=r.rect
		var left=(q.x-.5)*T+W/2
		var right=(q.x+q.w+.5)*T-W/2
		var north_side=q.y<5
		# La pared del pasillo, vista desde dentro.
		var z=(q.y+q.h+.5)*T-W/2 if north_side else (q.y-.5)*T+W/2
		var turn=PI if north_side else 0.0
		var door=-1.0
		var j=q.y+q.h if north_side else q.y-1
		for i in range(q.x,q.x+q.w):
			if tile(i,j)=="door":door=(i+.5)*T
		k+=1
		if r.kind in ["support"]:continue
		if r.kind=="operating":
			clock((left+right)/2,2.7,(q.y-.5)*T+W/2 if north_side else (q.y+q.h+.5)*T-W/2,0.0 if north_side else PI)
			continue
		var deep=1.3 if north_side else 1.7
		painting(k*2,left,1.95,(q.y+deep)*T,PI/2)
		if q.w>3:
			painting(k*2+1,right,1.95,(q.y+1.5)*T,-PI/2)
			# Hacia la puerta: la hoja de la habitación, el reloj y una balda.
			var near=(q.y+(2.35 if north_side else .62))*T
			frame("today",left,1.86,near,PI/2,1.0,.733,"b7c4c8",.03)
			if k%2:shelf(right,1.72,near,-PI/2,k)
			else:clock(right-.005,2.3,near,-PI/2)
		else:frame("today",right,1.98,(q.y+1.5)*T,-PI/2,1.0,.733,"b7c4c8",.03)
		if door>0:
			var beside=door+(1.42 if door-left<right-door else -1.42)
			var out=1.0 if turn==0.0 else -1.0
			hung(2.24,beside,z,func():
				dispenser(beside,1.42,z,turn)
				gloves(beside,1.79,z,turn))
			box("f7f6fd",beside,.93,z+out*.015,.17,.21,.03)
			box("dfe8ea",beside,.93,z+out*.035,.09,.13,.02)
			switches[room_at[Vector2i(q.x,q.y)]]=Vector3(beside,.95,z+out*.06)
			if right-left>5:
				var x=door+(2.35 if door-left<right-door else -2.35)
				if x>left+.7 and x<right-.7 and north_side:poster("hands" if k%2 else "line",x,1.85,z,turn)

# Tres cajas de guantes en su soporte, como las que hay junto a cualquier puerta.
func gloves(x,y,z,turn):
	var out=1.0 if turn==0.0 else -1.0
	box("c9d3d6",x,y+.2,z+out*.02,.32,.47,.03)
	for k in 3:
		box(["8fb8e8","b9a5e0","94d4ca"][k],x,y+.06+k*.145,z+out*.085,.27,.125,.11)
		box("ffffff",x,y+.06+k*.145,z+out*.142,.14,.05,.008)
		box("5a8fc4",x+.01,y+.05+k*.145,z+out*.15,.06,.035,.02)
func shelf(x,y,z,turn,k):hung(y+.36,x,z,shelved.bind(x,y,z,turn,k))
func shelved(x,y,z,turn,k):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var way=Vector3(1,0,0).rotated(Vector3.UP,turn)
	var at=Vector3(x,y,z)+out*.12
	box("cb925c",at.x,y,at.z,1.15,.045,.23,turn)
	for e in [-1,1]:box("a8703f",at.x+way.x*e*.45,y-.07,at.z+way.z*e*.45,.03,.1,.18,turn)
	for n in 5:
		var b=at+way*(-.46+n*.075)
		var tall=[.27,.22,.3,.24,.26][(n+k)%5]
		box(["375169","eaad52","c9604a","2f9490","dcd5e8"][(n+k)%5],b.x,y+.022+tall/2,b.z,.06,tall,.17,turn)
	var pot=at+way*.3
	plan.static_model("Planta",pot.x,y-sink+.02,pot.z,.5)
	box("f7f5ee",at.x+way.x*.03,y+.09,at.z+way.z*.03,.13,.14,.13,turn)

# Cabeceros: panel de color con su luz indirecta, el número de la cama y, enfrente, la tele.
func dress_beds():
	var tone=Color(plan.COLORS[s.unit])
	var panel=tone.darkened(.1).to_html(false)
	for b in s.layout:
		var dir=-1 if b.headDown else 1
		var turn=PI if b.headDown else 0.0
		var x=(b.x+.5)*T
		var face=(b.y-.5)*T+W/2 if dir==1 else (b.y+1.5)*T-W/2
		var wood=s.unit=="uci-kpc" and b.y==1 and dir==1
		if cut:
			# Delante, el cabecero se queda por debajo del ventanal que deja ver la cama.
			sink=2.55-(SILL if bedside.has(int(b.x)) and dir==-1 and b.y>=rows-3 else minf(2.55,roof(x,face))) if not wood else 0.0
		if not wood:
			box(panel,x,1.42,face+dir*.02,2.24,2.1,.05)
			for k in 9:box("cb925c" if k%2 else "d9a672",x+(k-4)*.246,1.96,face+dir*.055,.215,.94,.03)
			box("f7f5ee",x,2.49,face+dir*.05,2.3,.05,.12)
			box(COVE,x,2.525,face+dir*.045,2.2,.02,.07)
		mark("bed:"+str(b.id),x,2.2 if not wood else 2.86,face+dir*(.076 if not wood else .012),turn)
		sink=0.0
		# La tele cuelga donde la pared de enfrente es ciega.
		var r=room(b.x,b.y)
		if r==null or r.rect.w<4:continue
		var far=r.rect.y+r.rect.h if dir==1 else r.rect.y-1
		if tile(b.x,far)!="wall" or (far==rows-1 and south.has(int(b.x))) or (far==0 and north.has(int(b.x))):continue
		var z=(far+.5)*T-dir*W/2
		if s.layout.any(func(o):return o.x==b.x and o.headDown!=b.headDown and room(o.x,o.y)==r):continue
		hung(2.69,x,z,func():
			box("8fa0a8",x,2.3,z-dir*.05,.3,.2,.1)
			box("1b2a36",x,2.3,z-dir*.12,1.24,.74,.06)
			mark("tv",x,2.3,z-dir*.152,PI-turn))

# La lámina de rótulos: un solo dibujo para todos.
func hang_signs():
	if is_instance_valid(sign_node):sign_node.queue_free()
	sign_node=null
	if sign_map.is_empty():return
	var list=marks.filter(func(m):return sign_map.has(m[0]))
	sign_node=sheet_of(sign_mat,list.map(func(m):
		var r=sign_map[m[0]]
		var lie=Basis(Vector3.RIGHT,-PI/2) if m.size()>4 else Basis()
		return [Transform3D(Basis(Vector3.UP,m[2])*lie*Basis.from_scale(Vector3(r[4]*m[3],r[5]*m[3],1)),m[1]),Color(r[0],r[1],r[2],r[3])]))
# Láminas pegadas a la pared: cada una con su sitio y su trozo de imagen (x, y, ancho y alto).
func sheet_of(material,list):
	var mesh=PlaneMesh.new()
	mesh.orientation=PlaneMesh.FACE_Z
	mesh.size=Vector2.ONE
	mesh.material=material
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.use_custom_data=true
	multi.mesh=mesh
	multi.instance_count=list.size()
	for i in list.size():
		multi.set_instance_transform(i,list[i][0])
		multi.set_instance_custom_data(i,list[i][1])
	var node=MultiMeshInstance3D.new()
	node.multimesh=multi
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)
	return node
static func picture(data):
	var img=Image.new()
	img.load_png_from_buffer(Marshalls.base64_to_raw(data))
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)
func set_signs(map,image):
	sign_map=map
	sign_mat.set_shader_parameter("lamina",image)
	if s!=null:hang_signs()
func set_board(image):
	board_mat.set_shader_parameter("lamina",image)

# ── Vestíbulo de ascensores ──────────────────────────────────────────────────
func lobby():
	var w=cols*T
	var lx0=w-1.03
	var lx1=lx0+5.6
	var z0=10.55
	var z1=19.4
	var cx=(lx0+lx1)/2
	if not cut:
		side(lx1,H/2,(z0+z1)/2,W,H,z1-z0+W)
		side(cx,(3.0+H)/2,z0,5.6,H-3.0,W)
		side(cx,H/2,z1,5.6,H,W)
		side(cx,H/2,z0+.006,5.6,H,W)
		ceiling(Vector2(cx,(z0+z1)/2),Vector2(5.8,z1-z0+W))
	for a in [-1,1]:touch.append(["lift",Vector3(cx+a*1.32,1.3,z0+.2),3.6])
	arrival=Vector3(cx+1.1,0,z0+2.3)
	# Qué planta es, junto a la puerta; enfrente, dónde sentarse a esperar.
	hung(2.4,lx1,z1,mark.bind("level",(cols-.5)*T+W/2+.015,1.95,17.72,PI/2))
	bench(lx1-W/2,z0+3.7,-PI/2,4)
	painting(0,lx1-W/2,2.02,z0+3.7,-PI/2)
	hung(2.4,lx1-W/2,z0+6.6,mark.bind("directory",lx1-W/2-.015,1.7,z0+6.6,-PI/2))

# ── Volcado ──────────────────────────────────────────────────────────────────
func flush():
	var zones={}
	for w in walls:
		var z=plan.zone_of(w[0])
		if not zones.has(z):zones[z]=[[],[]]
		zones[z][0].append(w[0])
		zones[z][1].append(w[1])
	# Las paredes no dan sombra: la luz que marca los contactos con el suelo es la del techo, que cae dentro de cada sala.
	for z in zones:plan.batch(brick(),zones[z][0],cut,zones[z][1],self)
	plan.finish(self,cut)

var brick_mesh
func brick():
	if not brick_mesh:
		brick_mesh=BoxMesh.new()
		brick_mesh.material=wall_mat
	return brick_mesh
