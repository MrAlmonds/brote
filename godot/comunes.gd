extends RefCounted
# Las zonas comunes: cafetería, vestíbulo y Urgencias en la planta baja; microbiología y farmacia en el sótano.
# Todo se monta por código con cajas y los modelos de la planta. `planta.gd` pone lo que se ve desde arriba y
# también a pie; `alto()` añade a pie lo que desde arriba taparía la vista (columnas hasta el techo, colgantes).
# Las medidas van en casillas (`t`), como el plano de `src/scenarios/common-areas.ts`.
const T=2.3
const OAK="cb925c"
const WOOD="a87b48"
const PALE="d9b48a"
const MILK="f4f3e8"
const WHITE="f7f6fd"
const NAVY="284052"
const INK="132c3b"
const JADE="117983"
const TEAL="388e96"
const MINT="9ccfcd"
const STEEL="a9b7bd"
const DARKSTEEL="8fa0a8"
const PEA="7fbfc0"
const RED="c9413d"
const SUN="e9ab37"
const CORAL="e16c58"
const SKY="8fb8e8"
const LEAF="9fd6a8"
const STONE="d8d8d2"
const GREENS=["4f9377","5fa583","6cae86","8abf7c"]
const PASTELS=["e16c58","e9ab37","8fb8e8","9fd6a8","e8a0c0","c9b6f0"]
# Columnas del vestíbulo, a los dos lados del paso.
const PILLARS=[[15.6,5.0],[20.0,5.0],[27.4,5.0],[15.6,8.0],[20.0,8.0],[27.4,8.0]]

var p

func _init(planta):p=planta

func box(c,x,y,z,w,h,d,turn=0.0):p.box(c,x,y,z,w,h,d,turn)
func shade(x,z,w,d):p.shade(x,z,w,d)
func put(key,x,y,z,s=1.0,turn=0.0):p.static_model(key,x,y,z,s,turn)
func person(x,z,kind,index,turn=0.0,y=.02):p.extra(x,y,z,kind,index,turn,1.6)
# Acompañantes y pacientes, sentados o de pie; `seat` es la altura del asiento.
func visitor(x,z,n,held="",turn=0.0,seat=-1.0):p.strollers.stay(x/T,z/T,false,n,held,turn,seat)
func patient(x,z,n,held="",turn=0.0,seat=-1.0):p.strollers.stay(x/T,z/T,true,n,held,turn,seat)
# Un paseo de ida y vuelta por puntos en casillas; en el móvil, la mitad de la gente.
func walk(way,ill,n,held="",start=0.0):
	if p.lite and n%2==0:return
	p.strollers.stroll(way,ill,n,held,start)
# Un disco, o casi: dos cajas cruzadas dan ocho lados.
func disc(c,x,y,z,r,h):
	box(c,x,y,z,r*1.848,h,r*.765)
	box(c,x,y,z,r*.765,h,r*1.848)
	box(c,x,y,z,r*1.414,h,r*1.414,PI/4)
func ball(c,x,y,z,r):
	disc(c,x,y,z,r,r*.95)
	disc(c,x,y+r*.68,z,r*.68,r*.5)
	disc(c,x,y-r*.68,z,r*.68,r*.5)
# Isla en mitad del paso: un árbol en su alcorque, con banco alrededor.
func island(x,z,who):
	disc(STONE,x,.22,z,.85,.44)
	disc("74ad84",x,.45,z,.74,.04)
	tree(x,z,.62,false)
	for k in 8:
		var a=k*TAU/8
		box(OAK,x+cos(a)*1.2,.47,z+sin(a)*1.2,.42,.1,.98,-a)
		box(NAVY,x+cos(a)*1.2,.22,z+sin(a)*1.2,.2,.42,.24,-a)
		var fa=a+TAU/16
		flowers_low(x+cos(fa)*.55,z+sin(fa)*.55,k)
	if who>=0:visitor(x,z+1.2,who+2,"bag",0.0,.52)
	if who==2:patient(x-1.2,z,who+1,"",-PI/2,.52)
	shade(x,z,3.6,3.6)
func flowers_low(x,z,k):
	box("4f9377",x,.52,z,.04,.16,.04)
	box(PASTELS[k%6],x,.62,z,.14,.09,.14,k*.7)
# Una mata de hojas: varias cajas giradas, más clara arriba.
func foliage(x,y,z,r):
	for k in 7:
		var a=k*2.39996
		var far=r*(.0 if k==0 else .55)
		var s=r*(1.25 if k==0 else .85)
		box(GREENS[k%4],x+cos(a)*far,y+(k%3)*r*.28,z+sin(a)*far,s,s*.8,s,a)
func tree(x,z,r,planter=true):
	if planter:
		disc(STONE,x,.24,z,r*1.15,.48)
		disc("94785f",x,.49,z,r,.04)
	box(WOOD,x,1.1,z,.18,1.5,.18,.4)
	box(WOOD,x+.18,1.62,z,.09,.62,.09,.9)
	foliage(x,2.05,z,r*1.05)
	shade(x,z,r*3.4,r*3.4)
func flowers(x,z,n,seed_value,y=0.0):
	box("5f86a8",x,y+.17,z,.34,.34,.34)
	for k in n:
		var a=(k+seed_value)*2.39996
		var far=.05+.02*(k%3)
		box("4f9377",x+cos(a)*far,y+.46,z+sin(a)*far,.025,.28,.025)
		box(PASTELS[(k+seed_value)%6],x+cos(a)*far*1.5,y+.62+.04*(k%3),z+sin(a)*far*1.5,.13,.1,.13,a)
# Mesa baja redonda con lo que se suele dejar encima.
func coffee_table(x,z,r=.55):
	disc(PALE,x,.44,z,r,.06)
	box(INK,x,.22,z,.12,.42,.12)
	disc(INK,x,.03,z,r*.55,.04)
	box(SKY,x+.12,.48,z-.1,.26,.012,.34,.4)
	box(MILK,x-.2,.53,z+.12,.11,.13,.11)
# Sofá de dos o tres plazas. `turn` 0 mira al sur.
func sofa(x,z,turn,color=TEAL,seats=3):
	var way=Vector3(1,0,0).rotated(Vector3.UP,turn)
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var at=Vector3(x,0,z)
	var w=seats*.78
	box(color,x,.27,z,w,.3,.86,turn)
	for k in seats:
		var s=at+way*((k-(seats-1)/2.0)*.78)
		box(color,s.x+out.x*.04,.47,s.z+out.z*.04,.74,.14,.72,turn)
		var b=s-out*.34
		box(color,b.x,.76,b.z,.74,.5,.22,turn)
	for e in [-1,1]:
		var a=at+way*(e*(w/2+.09))
		box(color,a.x,.45,a.z,.18,.52,.9,turn)
	var c=at+way*(w/2-.3)-out*.16
	box(SUN,c.x,.66,c.z,.36,.34,.12,turn+.2)
	shade(x,z,(w+.7) if absf(out.z)>.5 else 1.4,1.4 if absf(out.z)>.5 else w+.7)
func rug(x,z,w,d,a=MINT,b="bfe2de"):
	box(a,x,.016,z,w,.012,d)
	box(b,x,.022,z,w-.35,.008,d-.35)
# Máquina expendedora, mirando hacia `turn`.
func vending(x,z,turn,color,seed_value):
	var way=Vector3(1,0,0).rotated(Vector3.UP,turn)
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	box(color,x,1.0,z,1.1,2.0,.72,turn)
	var f=Vector3(x,0,z)+out*.37-way*.14
	box("cfe8ee",f.x,1.2,f.z,.7,1.3,.02,turn)
	for r in 4:
		for k in 4:
			var q=f+way*(-.24+k*.16)+out*.012
			box(PASTELS[(k+r+seed_value)%6],q.x,.72+r*.3,q.z,.1,.19,.02,turn)
	var side=Vector3(x,0,z)+out*.37+way*.37
	box(INK,side.x,1.3,side.z,.2,.3,.02,turn)
	box(INK,f.x,.32,f.z,.62,.22,.02,turn)
	shade(x,z,1.5,1.2)
# Postes con cinta que ordenan una cola.
func queue(points):
	for i in points.size():
		var q=points[i]
		disc(DARKSTEEL,q.x,.02,q.y,.17,.04)
		box(STEEL,q.x,.5,q.y,.07,.96,.07)
		box(INK,q.x,1.0,q.y,.11,.07,.11)
		if i:
			var was=points[i-1]
			var d=q-was
			box(JADE,(q.x+was.x)/2,.93,(q.y+was.y)/2,d.length(),.07,.02,-d.angle())
# Pantalla en la pared o sobre un pie, con renglones de colores en lugar de texto.
func screen(x,y,z,w,h,seed_value,turn=0.0):
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var way=Vector3(1,0,0).rotated(Vector3.UP,turn)
	box(INK,x,y,z,w,h,.08,turn)
	for k in int(h/.17)-1:
		var len=w*(.3+.11*((k*3+seed_value)%5))
		var q=Vector3(x,0,z)+out*.047-way*(w/2-.12-len/2)
		box(["7fd8c900","8fb8e800","e9ab3700"][(k+seed_value)%3],q.x,y+h/2-.16-k*.17,q.z,len,.055,.006,turn)

# ── Planta baja ──────────────────────────────────────────────────────────────
func ground(s):
	var w=s.tiles[0].size()
	var a=roundi(w/3.0)
	var b=roundi(w*2/3.0)
	cafeteria(a)
	hall(a,b)
	emergency(b,w)

func cafeteria(a):
	# Suelo de damero junto a la barra y tarima en el comedor.
	for i in int((a*T-3.0)/.78):
		for k in 7:
			box("e9ddc8" if (i+k)%2 else "c9a67e",2.55+i*.78,.0125+.0004*((i+k)%2),3.1+k*.78,.76,.006,.76)
	for k in 17:
		box(["c48f5e","cd9a69","bd8856"][k%3],(a*T+2.3)/2,.012+.0004*(k%2),18.75+k*.52,a*T-2.9,.007,.5)
	# Pared del fondo: friso de lamas y las cartas, encima de los estantes.
	for k in int((a*T-2.8)/.3):
		box(["805e44","8a6a50"][k%2],2.55+k*.3,1.35,1.3,.24,2.7,.1)
	for k in 3:
		var x=(8.3+k*1.5)*T
		screen(x,2.05,1.42,2.9,1.15,k*2)
		box(WOOD,x,1.38,1.42,3.0,.08,.14)
	# La vitrina, a continuación de la barra: bollería, fruta y bocadillos tras el cristal.
	var z=2.5*T
	p.glaze()
	for i in 4:
		var x=(7.55+i*1.0)*T
		box("8b543e",x,.45,z,2.22,.9,1.2)
		box(OAK,x,.93,z,2.26,.08,1.3)
		for k in 10:box("ddb07e",x-1.0+k*.22,.45,z+.61,.06,.8,.04)
		for e in [-1,1]:box(STEEL,x+e*1.08,1.2,z+.34,.04,.5,.04)
		box(STEEL,x,1.45,z+.34,2.2,.04,.05)
		p.pane(p.map_root,p.glass,Vector3(x,1.2,z+.5),Vector3(2.1,.48,.02))
		for k in 7:
			var fx=x-.9+k*.3
			match i:
				0:
					box("d99746",fx,1.04,z+.25,.2,.1,.16,k*.6)
					box("eed195",fx,1.1,z+.02,.16,.08,.22,-k*.4)
				1:
					disc(["e16c58","e9ab37","8abf7c"][k%3],fx,1.07,z+.22,.09,.15)
					disc(["e9ab37","8abf7c","e16c58"][k%3],fx+.12,1.06,z,.08,.13)
				2:
					box("eed195",fx,1.03,z+.18,.22,.07,.34,.2)
					box("e16c58" if k%2 else "8abf7c",fx,1.075,z+.18,.2,.02,.3,.2)
				_:
					box(MILK,fx,1.06,z+.2,.15,.18,.15)
					box(PASTELS[k%6],fx,1.17,z+.2,.16,.04,.16)
		shade(x,z,3.0,2.4)
	# Cafeteras y vajilla sobre la barra de siempre, y taburetes delante.
	for i in 4:
		var x=(2.9+i*1.05)*T
		box(STEEL,x,1.25,2.2*T,.5,.42,.4)
		box(INK,x,1.16,2.2*T+.21,.3,.14,.03)
		box("7fe0c800",x+.14,1.38,2.2*T+.21,.07,.05,.01)
		for k in 3:box(MILK,x+.42+k*.16,1.06,2.2*T,.11,.11,.11)
	for i in 14:
		var x=2.6*T+i*1.22
		if absf(x-7.55*T)<.4:continue
		disc(WOOD,x,.72,3.35*T,.24,.08)
		box(DARKSTEEL,x,.36,3.35*T,.08,.68,.08)
		disc(DARKSTEEL,x,.03,3.35*T,.2,.04)
	queue([Vector2(12.0*T,3.55*T),Vector2(12.0*T,4.4*T),Vector2(10.6*T,4.4*T),Vector2(9.2*T,4.4*T)])
	person(9.3*T,3.55*T,"nurse",2,PI)
	visitor(10.25*T,3.55*T*1.0,1,"bag",PI)
	patient(11.2*T,3.55*T,3,"drip",PI)
	for k in [1,4,7,10]:visitor(2.6*T+k*1.22,3.35*T,k+5,"coffee",PI,.76)
	# Neveras de bebidas en la pared del oeste.
	for k in 3:
		var fz=4.4+k*1.25
		box(STEEL,2.78,1.0,fz,.74,2.0,1.15)
		box("cfe8ee",3.16,1.08,fz,.02,1.6,.98)
		for r in 4:
			box(WHITE,3.175,.42+r*.4,fz,.012,.025,.98)
			for m in 6:box(PASTELS[(m+r+k)%6],3.19,.57+r*.4,fz-.37+m*.15,.02,.26,.09)
		shade(2.9,fz,1.3,1.4)
	# Comedor: maceteros que lo separan del paso y, al fondo, un banco corrido.
	for k in int((a*T-5.0)/1.55):
		var x=3.4+k*1.55
		box(JADE,x,.45,11.62*T,1.45,.34,.62)
		box(JADE,x,.82,11.83*T,1.45,.55,.16)
		if k%3==0:flowers(x,11.52*T-.14,5,k,.48)
	for k in 2:
		var x=(4.0+k*4.0)*T
		vending((a-.62)*T,(8.85+k*.55)*T,-PI/2,[JADE,"c9604a"][k],k)
		# Carro de bandejas sucias.
		box(STEEL,x+6.0,.75,11.55*T,.8,1.4,.5)
		for m in 4:box("d9b48a",x+6.0,.4+m*.32,11.55*T+.28,.7,.04,.1)
	island(5.0*T,6.5*T,-1)
	island(10.0*T,6.5*T,3)
	tree(2.0*T,11.35*T,.55)
	tree(13.2*T,1.85*T,.55)
	visitor(3.3*T,9.95*T,6,"coffee",.6)
	walk([[2.2,5.45],[9.6,5.45]],false,3,"coffee",.3)

func hall(a,b):
	var mid=roundi((a+b)/2.0)*T
	var door=23.5*T
	# Pavimento: franjas de piedra que llevan de la puerta al mostrador y a los ascensores.
	for k in 24:
		var x=(a+.62)*T+k*((b-a-1.2)*T/23.0)
		box("d9cbb3" if k%2 else "cfc0a6",x,.0115,6.5*T,.09,.006,2.9*T)
	for k in 26:
		box("2f8f8b" if k%2 else "46a7a0",door,.0135,11.85*T-k*.62,1.5,.006,.56)
	for k in 30:
		box("d99746",mid+2.0+k*.9,.0135,7.62*T,.66,.006,.2)
		box(PEA,mid-2.0-k*.55,.0135,5.38*T,.4,.006,.2)
	island(17.6*T,6.5*T,2)
	island(27.0*T,6.5*T,-1)
	# El mostrador: frente curvo de lamas con luz por debajo, delante del de siempre.
	for k in 25:
		var u=(k-12)/12.0
		var x=mid-1.4+u*5.9
		var z=4.12*T+(1.0-u*u)*1.05
		var turn=atan(u*.36)
		box(PALE if k%2 else OAK,x,.56,z,.5,1.0,.22,turn)
		box(WHITE,x,1.1,z-.04,.52,.09,.52,turn)
		box("fff1d600",x,.11,z+.09,.5,.05,.05,turn)
		if k%2==0:shade(x,z,.9,.9)
	# Detrás, la pared de lamas con la cruz iluminada, plantas colgando y la pantalla de turnos.
	for k in 34:
		box(OAK if k%3 else WOOD,mid-6.3+k*.36,1.55,1.36,.24,3.0,.12)
	box(JADE,mid-1.2,1.95,1.47,3.0,1.6,.08)
	box("e9fffa00",mid-1.2,1.95,1.52,1.05,.3,.03)
	box("e9fffa00",mid-1.2,1.95,1.52,.3,1.05,.03)
	for k in 11:
		var x=mid-5.9+k*1.06
		if absf(x-(mid-1.2))<1.8:continue
		foliage(x,2.85,1.5,.3)
		for m in 2+k%3:box(GREENS[(k+m)%4],x+.1*(m%2),2.6-m*.24,1.52,.14,.2,.08,m*.8)
	screen(mid+3.4,1.85,1.5,2.2,1.35,1)
	screen(mid-5.2,1.85,1.5,1.5,1.0,3)
	for k in 3:
		var x=mid-3.6+k*2.3
		box(INK,x,1.26,3.55*T,.62,.4,.07)
		box("7fd8c900",x,1.26,3.55*T-.04,.54,.32,.01)
	queue([Vector2(mid-2.6,11.9),Vector2(mid-2.6,13.0),Vector2(mid-.6,13.0),Vector2(mid+1.4,13.0),Vector2(mid+1.4,11.9)])
	visitor(mid-.6,11.4,2,"bag",PI)
	patient(mid+.3,12.2,5,"",PI+.4)
	visitor(mid+1.2,12.4,9,"flowers",PI+.3)
	florist(16.6*T,2.35*T)
	aquarium(27.0*T,1.72,b)
	garden(17.6*T,9.9*T)
	lounge(26.6*T,10.1*T)
	# Junto a la puerta: máquinas de turno, puntos de información, sillas de ruedas y paragüero.
	for k in [-1,1]:
		var x=door+k*2.5
		box(NAVY,x,.55,10.95*T,.5,1.1,.4)
		box(INK,x,1.28,10.95*T,.62,.44,.12,k*.2)
		box("7fe0c800",x,1.28,10.95*T+.07,.52,.34,.01,k*.2)
		box(SUN,x,.92,10.95*T+.21,.2,.05,.02)
		tree(door+k*4.3,11.3*T,.42)
	for k in 3:wheelchair(20.35*T+k*.82,11.45*T,PI)
	for k in 5:
		box(PASTELS[k],25.1*T+.09*(k%3),.55,11.5*T+.08*(k/3),.05,.95,.05,k*.4)
		box(INK,25.1*T+.09*(k%3),1.06,11.5*T+.08*(k/3),.1,.06,.05)
	box(DARKSTEEL,25.1*T+.09,.2,11.5*T+.04,.45,.4,.3)
	person(24.8*T,5.4*T,"doctor",3,-1.57)
	# El ir y venir: entre la puerta, el mostrador, la cafetería y los ascensores.
	walk([[3.0,7.45],[40.2,7.45]],false,1,"bag",.08)
	walk([[3.0,7.65],[40.2,7.65]],true,2,"drip",.42)
	walk([[23.5,11.8],[23.5,7.5],[21.4,6.1],[21.4,5.8]],false,5,"flowers",.2)
	walk([[23.5,11.8],[23.5,7.5],[13.0,7.35],[12.0,5.6],[12.0,5.0]],false,7,"",.55)
	walk([[23.2,11.8],[23.2,7.7],[30.2,7.6],[38.0,7.6]],false,10,"balloon",.3)
	walk([[14.6,6.6],[14.6,9.0],[21.0,9.0],[22.6,11.6]],true,9,"chair",.6)
	walk([[31.0,7.35],[16.0,7.35]],false,11,"",.75)
	# El pie de las columnas (el resto, a pie).
	for q in PILLARS:
		var x=q[0]*T
		var z=q[1]*T
		disc(STONE,x,.14,z,.46,.28)
		disc(OAK,x,.9,z,.34,1.26)
		disc(JADE,x,1.56,z,.37,.08)
		shade(x,z,1.5,1.5)

func wheelchair(x,z,turn):
	var way=Vector3(1,0,0).rotated(Vector3.UP,turn)
	var out=Vector3(0,0,1).rotated(Vector3.UP,turn)
	var at=Vector3(x,0,z)
	box(NAVY,x,.48,z,.48,.07,.46,turn)
	var b=at-out*.22
	box(NAVY,b.x,.78,b.z,.48,.52,.06,turn)
	for e in [-1,1]:
		var q=at+way*(e*.29)-out*.08
		for k in 4:box(INK,q.x,.3,q.z,.05,.56,.08,turn) if k==0 else box(INK,q.x,.3,q.z,.045,.56*cos(k*PI/8),.08+.14*k,turn)
		box(STEEL,q.x,.3,q.z,.07,.08,.08,turn)
		var f=at+way*(e*.2)+out*.3
		box(INK,f.x,.08,f.z,.06,.16,.16,turn)
	shade(x,z,1.0,1.0)

func florist(x,z):
	# Un quiosco de flores y regalos con su toldo de rayas.
	for e in [-1,1]:
		box(WOOD,x+e*2.0,1.15,z-.5,.12,2.3,.12)
		box(WOOD,x+e*2.0,1.0,z+.75,.1,2.0,.1)
	for k in 10:box("c9604a" if k%2 else MILK,x-1.89+k*.42,2.28,z+.1,.42,.09,1.6)
	for k in 10:box("c9604a" if k%2 else MILK,x-1.89+k*.42,2.14,z+.88,.42,.2,.05)
	box(OAK,x,.5,z+.55,3.8,1.0,.5)
	for k in 12:box(PALE,x-1.75+k*.32,.5,z+.82,.24,.9,.04)
	for level in 2:
		box(WOOD,x,1.0+level*.55,z-.7,3.7,.06,.34)
		for k in 9:box(PASTELS[(k+level*2)%6],x-1.6+k*.4,1.16+level*.55,z-.7,.24,.24+.06*(k%3),.2,.2*(k%2))
	for k in 6:flowers(x-1.55+k*.62,z+1.3+.14*(k%2),7,k*3)
	flowers(x+1.0,z+.55,6,2,1.0)
	person(x-.5,z,"aux",4,0.0)
	shade(x,z+.2,5.2,2.6)

func aquarium(x,z,b):
	var w=4.4
	box(NAVY,x,.42,z,w+.2,.84,.86)
	box(NAVY,x,2.12,z,w+.2,.16,.86)
	# Agua, con el fondo más oscuro, piedras, algas y peces.
	box("2f7ea6",x,1.45,z-.36,w,1.22,.05)
	box("d9b48a",x,.9,z,w,.14,.7)
	for k in 9:
		var fx=x-1.9+k*.47
		box("8d93a1" if k%2 else "6f7a86",fx,1.0,z-.1+.08*(k%3),.24+.05*(k%3),.12+.04*(k%2),.2,k*.8)
		for m in 2+(k*3)%4:box(GREENS[(k+m)%4],fx+.12+.05*(m%2),1.04+m*.15,z-.22,.07,.18,.05,.5*(m%2))
	for k in 11:
		var fx=x-1.85+k*.37
		var fy=1.25+.5*fposmod(k*.618,1.0)
		var dir=1 if k%2 else -1
		var tone=["e16c58","e9ab37","f4f3e8","ee9f55","8fd0d6"][k%5]
		box(tone,fx,fy,z+.02,.2,.1,.06)
		box(tone,fx-dir*.13,fy,z+.02,.07,.13,.03)
		box(INK,fx+dir*.06,fy+.015,z+.056,.025,.025,.01)
	p.glaze()
	p.pane(p.map_root,p.glass,Vector3(x,1.45,z+.4),Vector3(w,1.2,.02))
	for e in [-1,0,1]:box(STEEL,x+e*w/2,1.45,z+.41,.06,1.22,.04)
	rug(x,z+2.0,4.2,2.0)
	for e in [-1,1]:put("Sillon",x+e*1.1,.02,z+2.3,1.6,PI)
	visitor(x-.3,z+1.0,3,"balloon",PI)
	patient(x+1.1,z+2.3,4,"",PI,.45)
	shade(x,z,w+1.0,1.8)

func garden(x,z):
	# Jardín interior: césped dentro de un borde de piedra, dos árboles, estanque y banco alrededor.
	box(STONE,x,.14,z,6.6,.28,4.2)
	box("74ad84",x,.29,z,6.2,.04,3.8)
	disc(STONE,x+1.3,.34,z+.2,1.15,.12)
	disc("4fb9d900",x+1.3,.41,z+.2,.98,.01)
	for k in 6:
		var a=k*1.1
		var q=Vector2(x+1.3+cos(a)*.6,z+.2+sin(a)*.6)
		disc("5fa583",q.x,.425,q.y,.13,.01)
		if k%2:box("e8a0c0",q.x,.46,q.y,.09,.06,.09,a)
	disc(STONE,x+1.3,.56,z+.2,.2,.34)
	for k in 4:box("dff4ff00",x+1.3+cos(k*PI/2)*.2,.74,z+.2+sin(k*PI/2)*.2,.04,.2,.04)
	tree(x-1.7,z-.5,.85,false)
	tree(x-2.3,z+1.0,.5,false)
	for k in 26:
		var a=k*2.39996
		var q=Vector2(x-1.0+fposmod(k*.618,1.0)*1.9-1.1,z-1.4+fposmod(k*.414,1.0)*2.8)
		box("4f9377",q.x,.4,q.y,.03,.18,.03)
		box(PASTELS[k%6],q.x,.51,q.y,.11,.08,.11,a)
	for k in 9:
		var q=Vector2(x-2.9+k*.72,z-1.65)
		foliage(q.x,.48,q.y,.22+.05*(k%3))
	# Bancos de listones a tres lados.
	for side in [[x,z+2.45,6.0,.5,0.0],[x-3.65,z,.5,3.4,1.0],[x+3.65,z,.5,3.4,1.0]]:
		box(OAK,side[0],.46,side[1],side[2],.1,side[3])
		for e in [-1,1]:
			box(NAVY,side[0]+(e*(side[2]/2-.3) if side[4]==0.0 else 0.0),.22,side[1]+(0.0 if side[4]==0.0 else e*(side[3]/2-.3)),.3,.42,.3)
	patient(x-1.6,z+2.45,1,"drip",0.0,.5)
	visitor(x-.6,z+2.45,8,"flowers",0.0,.5)
	patient(x+3.65,z+.4,6,"",PI/2,.5)
	shade(x,z,8.6,5.8)

func lounge(x,z):
	rug(x,z,6.2,4.4,"d99746","eed195")
	sofa(x,z-1.6,0.0,TEAL,3)
	sofa(x-2.5,z+.2,PI/2,JADE,2)
	sofa(x+2.5,z+.2,-PI/2,JADE,2)
	coffee_table(x,z,.75)
	coffee_table(x-.9,z+1.2,.4)
	for e in [-1,1]:
		# Lámparas de pie.
		var q=Vector2(x+e*2.85,z-1.7)
		disc(INK,q.x,.02,q.y,.22,.04)
		box(INK,q.x,.85,q.y,.05,1.66,.05)
		disc("fff1d600",q.x,1.72,q.y,.26,.3)
	put("Planta",x+2.9,.02,z+1.9,1.7)
	put("Planta",x-2.9,.02,z+1.9,1.7)
	visitor(x-.8,z-1.6,2,"coffee",0.0,.54)
	patient(x+.2,z-1.6,7,"",0.0,.54)
	visitor(x-2.5,z+.4,4,"bag",PI/2,.54)

func emergency(b,w):
	var door=36.0*T
	# Camillas y carros aparcados a un lado del paso, y una isla para quien espera.
	island(39.4*T,6.45*T,-1)
	for k in 2:
		var bx=(31.6+k*2.0)*T
		put("Cama",bx,.02,5.55*T,1.32,PI/2)
		shade(bx,5.55*T,2.7,1.5)
	# La línea roja de Urgencias, de la puerta al triaje y a los boxes.
	for k in 14:box(RED,door,.0135,11.8*T-k*.55,.5,.006,.4)
	for k in 24:
		box(RED,door-6.0+k*.55,.0135,7.62*T,.4,.006,.22)
	# Triaje: cabina de cristal con su mostrador.
	var x=31.4*T
	var z=10.0*T
	p.glaze()
	box(JADE,x,.5,z,3.0,1.0,.62)
	box(WHITE,x,1.03,z,3.1,.07,.72)
	p.pane(p.map_root,p.glass,Vector3(x,1.45,z-.1),Vector3(2.9,.74,.02))
	for e in [-1,0,1]:box(STEEL,x+e*1.46,1.45,z-.1,.05,.78,.05)
	box(STEEL,x,1.85,z-.1,2.98,.05,.06)
	box(WHITE,x,1.72,z-.04,.5,.14,.01)
	box(WHITE,x,1.72,z-.04,.14,.5,.01)
	put("Puesto",x-.5,.1,z+.55,1.4,PI)
	person(x+.5,z+.85,"nurse",3,PI)
	patient(x+.2,z-.95,8,"",0.0)
	shade(x,z,4.2,2.0)
	# Sala de espera: filas de asientos mirando a la pantalla.
	for row in 3:
		for k in 5:
			var sx=(38.1+k*.62)*T
			var sz=(8.85+row*.95)*T
			box([RED,JADE,TEAL][row],sx,.46,sz,1.1,.09,.55)
			box([RED,JADE,TEAL][row],sx,.76,sz+.27,1.1,.44,.08)
			for e in [-1,1]:box(DARKSTEEL,sx+e*.45,.22,sz,.07,.42,.4)
			shade(sx,sz,1.5,.9)
			if (row*3+k*2)%5<2:
				var who=row*5+k
				if who%3:visitor(sx,sz,who,"coffee" if who%4==0 else "bag",PI,.5)
				else:patient(sx,sz,who,"",PI,.5)
	screen(39.3*T,1.55,8.15*T,2.0,1.1,2)
	box(DARKSTEEL,39.3*T,.5,8.15*T,.1,1.0,.1)
	disc(DARKSTEEL,39.3*T,.02,8.15*T,.4,.04)
	vending((b+.62)*T,10.4*T,PI/2,"c9604a",3)
	vending((b+.62)*T,11.0*T,PI/2,TEAL,1)
	# Material a mano: botellas de oxígeno, carro de paradas y sillas de ruedas.
	for k in 4:
		var q=Vector2(30.0*T+k*.34,1.7*T)
		disc("f4f8f8",q.x,.62,q.y,.13,1.1)
		disc(INK,q.x,1.24,q.y,.07,.14)
		shade(q.x,q.y,.6,.6)
	box(RED,40.6*T,.6,3.6*T,.9,1.05,.6)
	for k in 4:box(MILK,40.6*T,.3+k*.23,3.6*T+.31,.78,.17,.02)
	box(INK,40.6*T,1.24,3.6*T,.4,.22,.3)
	shade(40.6*T,3.6*T,1.6,1.2)
	for k in 3:wheelchair(34.0*T+k*.82,11.45*T,PI)
	for q in [[33.2,6.4,"doctor",1,1.57],[39.0,6.7,"aux",2,-1.2]]:person(q[0]*T,q[1]*T,q[2],q[3],q[4])
	walk([[36.0,11.8],[36.0,8.0],[33.0,7.6],[31.6,8.8]],false,13,"bag",.4)
	visitor(35.0*T,10.6*T,5,"",.2)

# ── Sótano ───────────────────────────────────────────────────────────────────
func basement(s):
	var w=s.tiles[0].size()
	var half=roundi(w/2.0)
	microbiology(half)
	pharmacy(half,w)
	# Las tuberías vistas y las luces que hacen de ventana.
	var wide=w*T
	for k in 3:box([STEEL,"d98a4e","6fa8c9"][k],wide/2,2.78-.19*k,1.36,wide-2.8,.12,.12)
	for i in range(2,w-1,4):box("8fa0a8",i*T,2.6,1.34,.1,.62,.2)

# Placa de Petri vista desde arriba, con sus colonias.
func petri(x,y,z,seed_value):
	var agar=["c9413d","c9413d","d99746","e9ddc8"][seed_value%4]
	disc(agar,x,y,z,.14,.025)
	for k in 5:
		var a=(k+seed_value)*2.39996
		var far=.025+.02*k
		box(["f4f3e8","e9ab37","132c3b","9fd6a8"][(seed_value/2)%4],x+cos(a)*far,y+.017,z+sin(a)*far,.022,.008,.022,a)
func tubes(x,y,z,n,seed_value):
	box("8fb8e8",x,y+.04,z,n*.1+.06,.05,.16)
	for k in n:
		var tx=x-(n-1)*.05+k*.1
		box("dff4ff",tx,y+.16,z,.05,.2,.05)
		box(PASTELS[(k/2+seed_value)%6],tx,y+.11,z,.056,.1,.056)
		box(PASTELS[(k+seed_value)%6],tx,y+.29,z,.066,.05,.066)
func stool(x,z):
	disc(NAVY,x,.62,z,.24,.1)
	box(STEEL,x,.32,z,.08,.56,.08)
	for k in 3:box(STEEL,x,.05,z,.55,.05,.07,k*PI/3)
# Cabina de seguridad biológica: campana con el cristal a media altura y luz dentro.
func cabinet_bio(x,z,who):
	box(MILK,x,.45,z,2.0,.9,.8)
	box(STEEL,x,.93,z+.04,2.02,.07,.86)
	box("e9fffa00",x,1.93,z-.1,1.8,.05,.5)
	box("cfe8ee",x,1.45,z-.36,1.86,.98,.05)
	for e in [-1,1]:box(MILK,x+e*.98,1.5,z,.1,1.1,.82)
	box(MILK,x,2.16,z,2.06,.3,.84)
	box(INK,x-.6,2.16,z+.43,.4,.14,.01)
	box("7fe0c800",x-.66,2.16,z+.44,.1,.06,.01)
	p.glaze()
	p.pane(p.map_root,p.glass,Vector3(x,1.67,z+.4),Vector3(1.84,.66,.02))
	box(STEEL,x,1.33,z+.41,1.86,.05,.04)
	for k in 3:petri(x-.5+k*.34,.98,z+.06,k*3+int(x))
	tubes(x+.55,.96,z-.12,4,int(x))
	disc(STEEL,x-.75,1.0,z+.1,.09,.07)
	box("8fd0ff00",x-.75,1.09,z+.1,.04,.1,.04)
	if who>=0:person(x,z+1.02,"doctor" if who%2 else "nurse",who%6,PI)
	stool(x+.75,z+1.0)
	# Zona de riesgo marcada en el suelo.
	for k in 9:box("e9ab37" if k%2 else INK,x-1.0+k*.25,.013,z+1.45,.25,.006,.09)
	shade(x,z,2.8,1.6)
# Estufa de cultivo: puerta de cristal y baldas llenas de placas apiladas.
func incubator(x,z,seed_value):
	box(STEEL,x,1.05,z-.05,1.2,2.1,.7)
	box("3a2c33",x,1.12,z+.31,.96,1.66,.02)
	for level in 5:
		var y=.4+level*.33
		box("dfe8ea",x,y,z+.34,.94,.02,.06)
		for k in 4:
			var n=1+(k*3+level*2+seed_value)%4
			for m in n:box(["e16c58","e9ab37","dff4ff","e16c58"][(k+level+seed_value)%4],x-.33+k*.22,y+.035+m*.052,z+.35,.17,.035,.05)
	p.glaze()
	p.pane(p.map_root,p.glass,Vector3(x,1.12,z+.39),Vector3(.98,1.68,.02))
	box(DARKSTEEL,x+.46,1.12,z+.42,.05,.7,.05)
	box(INK,x,2.02,z+.32,.5,.14,.01)
	box("ffca6b00",x-.08,2.02,z+.33,.14,.06,.008)
	shade(x,z,1.8,1.4)
# Ultracongelador con su pantalla.
func freezer(x,z,k):
	box(WHITE,x,.95,z,1.05,1.9,.78)
	box(DARKSTEEL,x-.38,1.05,z+.41,.07,.9,.05)
	box(INK,x+.14,1.62,z+.4,.42,.2,.01)
	box("8fb8e800",x+.1,1.62,z+.41,.2,.07,.008)
	box(["c9413d","117983","e9ab37"][k%3],x+.14,1.3,z+.4,.34,.12,.01)
	for m in 4:box(STEEL,x-.3+m*.2,.16,z+.4,.14,.03,.01)
	shade(x,z,1.6,1.4)
func centrifuge(x,y,z):
	box(MILK,x,y+.18,z,.62,.34,.56)
	disc(STEEL,x-.04,y+.38,z,.22,.08)
	disc("46707c",x-.04,y+.43,z,.13,.04)
	box(INK,x+.2,y+.2,z+.29,.16,.1,.01)
	box("7fe0c800",x+.2,y+.2,z+.296,.09,.04,.008)

func microbiology(half):
	var end=(half-.35)*T
	# Suelo de resina por zonas: siembra, identificación y biología molecular.
	for q in [[1.0,7.6,"9fc7d4"],[7.9,14.6,"a9d3c2"],[14.9,half-.4,"c9c2e4"]]:
		var x0=maxf(q[0]*T,2.45)
		var x1=q[1]*T
		for zone in [[1.0*T+.15,5.0*T],[8.0*T,12.0*T-.15]]:
			box(q[2],(x0+x1)/2,.012,(zone[0]+zone[1])/2,x1-x0,.006,zone[1]-zone[0])
		box(SUN,(x0+x1)/2,.0135,5.0*T,x1-x0,.006,.07)
	# Al fondo: cabinas de seguridad, estufas y ultracongeladores.
	var z=1.62*T
	for k in 4:cabinet_bio((2.05+k*1.3)*T,z,k if k!=2 else -1)
	for k in 5:incubator((7.65+k*.57)*T,z-.06,k)
	for k in 4:freezer((10.75+k*.53)*T,z-.06,k)
	# Hemocultivos: la incubadora con los frascos a la vista.
	var hx=13.55*T
	box("46707c",hx,1.05,z-.06,2.3,2.1,.72)
	box(INK,hx,1.1,z+.31,2.06,1.5,.02)
	for r in 4:
		for k in 11:
			var bx=hx-.9+k*.18
			box("dff4ff",bx,.55+r*.36,z+.34,.1,.2,.06)
			box("a85a4a",bx,.5+r*.36,z+.345,.11,.09,.065)
			box(["5fe08a00","5fe08a00","5fe08a00","ff6b5a00"][(k*7+r*5)%4 if (k+r*3)%9==0 else 0],bx,.71+r*.36,z+.34,.06,.04,.05)
	screen(hx,2.3,z+.34,1.2,.28,1)
	shade(hx,z,3.2,1.5)
	# Espectrómetro de masas: el tubo de vuelo sobre su armario.
	var mx=15.3*T
	box(MILK,mx,.6,z+.05,1.5,1.2,.9)
	box(NAVY,mx,.6,z+.51,1.36,1.0,.02)
	disc(STEEL,mx-.36,1.95,z-.1,.26,1.5)
	disc("46707c",mx-.36,2.74,z-.1,.29,.1)
	disc("46707c",mx-.36,1.25,z-.1,.29,.1)
	screen(mx+.34,1.52,z+.1,.62,.48,2)
	box(INK,mx+.3,1.21,z+.4,.5,.03,.2)
	person(mx+.3,z+1.15,"doctor",5,PI)
	shade(mx,z,2.2,1.8)
	# Biología molecular, tras su mampara: termocicladores, secuenciador y vitrina de reactivos.
	var gx=16.45*T
	p.glaze()
	p.pane(p.map_root,p.glass,Vector3(gx,1.25,2.85*T),Vector3(.03,1.9,3.5*T))
	for k in 7:box(STEEL,gx,1.15,1.1*T+k*.5*T*1.17,.06,2.1,.06)
	for y in [.12,2.2]:box(STEEL,gx,y,2.85*T,.07,.08,3.55*T)
	for k in 4:
		var bx=(17.15+k*.92)*T
		box(MILK,bx,.45,z,2.0,.9,.8)
		box(NAVY,bx,.93,z,2.06,.07,.86)
		if k%2:
			box(MILK,bx,1.32,z-.06,1.1,.72,.62)
			box(INK,bx+.2,1.4,z+.26,.5,.36,.01)
			box("8fb8e800",bx+.2,1.4,z+.27,.36,.2,.008)
			box(TEAL,bx-.34,1.3,z+.26,.28,.5,.015)
		else:
			for e in [-1,1]:
				box("46707c",bx+e*.45,1.08,z,.62,.24,.5)
				box(MILK,bx+e*.45,1.26,z-.1,.56,.12,.3)
				box("ffca6b00",bx+e*.45,1.08,z+.26,.2,.05,.008)
		tubes(bx-.1,.96,z+.27,6,k)
		shade(bx,z,2.6,1.4)
	person(18.0*T,z+1.15,"nurse",2,PI)
	person(20.3*T,z+1.2,"doctor",0,PI)
	# Los poyatas de trabajo: a las dos alturas, con placas, tubos, mecheros y microscopios.
	var n=0
	for i in range(2,half-1,3):
		var x=(i+.6)*T
		for bz in [3.55*T,10.415*T]:
			n+=1
			box(MILK,x,.459,bz,5.627,.92,1.552)
			box(NAVY,x,.965,bz,5.833,.097,1.697)
			for m in 4:
				var ax=x-2.084+1.39*m
				box("abc5c7",ax,.439,bz+.792,1.34,.836,.038)
				for h in 2:
					box(MILK,ax,.266+.399*h,bz+.827,1.282,.365,.039)
					box(NAVY,ax,.354+.399*h,bz+.852,.387,.032,.044)
			# Balda central con frascos.
			for e in [-1,1]:box(STEEL,x+e*2.5,1.28,bz-.2,.06,.56,.06)
			box(STEEL,x,1.56,bz-.2,5.2,.04,.34)
			for k in 14:
				if (k+n)%5==0:continue
				var bx=x-2.4+k*.37
				var tone=["d99746","8fb8e8","f4f3e8","9fd6a8","e16c58"][(k*3+n)%5]
				box(tone,bx,1.69,bz-.2,.17,.22,.17,.3*(k%2))
				box(INK,bx,1.83,bz-.2,.09,.06,.09)
			put("Microscopio",x-1.9,1.014,bz+.28,1.52)
			if n%3==0:centrifuge(x+1.9,1.01,bz+.3)
			elif n%3==1:put("Analizador",x+1.9,1.014,bz+.1,1.66)
			else:
				box(INK,x+1.9,1.34,bz+.16,.8,.54,.07)
				box("7fd8c900",x+1.9,1.34,bz+.2,.7,.44,.008)
				box(INK,x+1.9,1.08,bz+.16,.12,.16,.08)
				box(MILK,x+1.9,1.03,bz+.56,.66,.04,.22)
			# Siembra: placas en pilas y sueltas, asa y mechero.
			for k in 7:petri(x-1.05+k*.34,1.03,bz+.36+.16*(k%2),k+n)
			for m in 4:petri(x-1.3,1.03+m*.035,bz+.1,m+n)
			tubes(x+.55,1.01,bz+.12,7,n)
			tubes(x-.35,1.01,bz+.08,5,n+2)
			disc(STEEL,x+1.15,1.04,bz+.4,.1,.07)
			box(STEEL,x+1.15,1.12,bz+.4,.05,.12,.05)
			box("8fd0ff00",x+1.15,1.22,bz+.4,.045,.09,.045)
			box("ffe9b000",x+1.15,1.29,bz+.4,.025,.06,.025)
			box(SUN,x+2.55,1.14,bz+.3,.22,.28,.22)
			box(RED,x+2.55,1.3,bz+.3,.24,.05,.24)
			for e in [-1,1]:stool(x+e*1.25,bz+1.45)
			if n%2:person(x+.2,bz+1.3,"doctor" if n%4==1 else "aux",n%6,PI)
			shade(x,bz,7.0,2.8)
	# Recepción de muestras, con el tubo neumático y las neveras de transporte.
	var rx=3.2*T
	var rz=8.55*T
	box(TEAL,rx,.5,rz,4.2,1.0,.8)
	box(WHITE,rx,1.04,rz,4.3,.08,.9)
	for k in 5:
		box(["e16c58","8fb8e8","9fd6a8","e9ab37","8fb8e8"][k],rx-1.6+k*.62,1.18,rz,.44,.2,.34,.1*(k%3))
		box(WHITE,rx-1.6+k*.62,1.3,rz,.46,.04,.36,.1*(k%3))
	p.glaze()
	for e in [-1,1]:box(STEEL,rx+2.45+e*.16,1.5,rz,.03,2.9,.03)
	p.pane(p.map_root,p.glass,Vector3(rx+2.45,1.5,rz),Vector3(.3,2.9,.3))
	box(RED,rx+2.45,1.7,rz,.2,.42,.2)
	box(STEEL,rx+2.45,.25,rz,.62,.5,.62)
	person(rx-.6,rz-.85,"aux",3,0.0)
	shade(rx,rz,5.4,1.8)
	# Autoclave, ducha de emergencia, lavaojos, balas de gas y residuos.
	var ax=2.0*T
	box(STEEL,ax,.95,6.6*T-4.6,.1,.1,.1)
	for k in 2:
		var x=(5.6+k*1.0)*T
		box(STEEL,x,.85,11.45*T,1.5,1.7,.9)
		disc("8d93a1",x,.95,11.45*T-.48,.1,.1)
		box("6f7a86",x,.95,11.45*T-.47,.9,.9,.05)
		box(STEEL,x,.95,11.45*T-.5,.6,.07,.05,.0)
		box(STEEL,x,.95,11.45*T-.5,.07,.6,.05)
		box("ff6b5a00",x+.52,1.56,11.45*T-.46,.08,.06,.02)
		shade(x,11.45*T,2.2,1.6)
	var dx=8.2*T
	box("5fa583",dx,1.35,11.6*T,.09,2.7,.09)
	box("5fa583",dx,2.66,11.45*T,.09,.09,.7)
	disc(SUN,dx,2.54,11.3*T,.24,.09)
	box(SUN,dx+.5,1.0,11.55*T,.55,.09,.4)
	for e in [-1,1]:box("5fa583",dx+.5+e*.13,1.1,11.55*T,.08,.14,.08)
	disc(SUN,dx,.012,11.25*T,.75,.006)
	for k in 5:
		var q=Vector2(9.4*T+k*.45,11.5*T)
		disc(["46707c","46707c","c9413d","8fa0a8","388e96"][k],q.x,.8,q.y,.17,1.5)
		disc(INK,q.x,1.63,q.y,.09,.16)
		shade(q.x,q.y,.7,.7)
	for k in 4:
		var x=(14.2+k*.45)*T
		box(SUN if k<2 else INK,x,.5,11.5*T,.62,.95,.55)
		box(RED if k<2 else STEEL,x,1.02,11.5*T,.66,.09,.6)
		shade(x,11.5*T,1.0,.9)
	# Panel de la pared del paso: el plano de placas del día.
	var px=19.4*T
	box(NAVY,px,1.3,11.5*T,4.2,2.0,.14)
	for r in 3:
		for k in 8:
			disc(["c9413d","d99746","e9ddc8"][(r+k/3)%3],px-1.75+k*.5,.78+r*.52,11.5*T-.1,.17,.02)
	for k in 3:box(DARKSTEEL,px-1.9+k*1.9,.16,11.5*T,.14,.32,.4)
	shade(px,11.5*T,5.0,1.2)
	person(18.0*T,11.0*T,"doctor",2,-.4)
	# Arrimados al paso: carro de muestras y un cartel de riesgo biológico en el suelo.
	for q in [[5.2,5.35],[11.8,7.6],[17.2,5.35]]:put("Carro",q[0]*T,.01,q[1]*T,1.35)
	for q in [[8.0,5.3],[15.0,7.65]]:
		var x=q[0]*T
		var bz=q[1]*T
		box(SUN,x,.45,bz,.5,.8,.06)
		disc(INK,x,.52,bz+.04,.04,.02)
		for k in 3:box(INK,x+cos(k*TAU/3+PI/2)*.1,.52+sin(k*TAU/3+PI/2)*.1,bz+.035,.1,.1,.01,k*TAU/3)
	for q in [[6.4,6.3,"nurse",4,1.57],[13.0,6.8,"aux",1,-1.57]]:person(q[0]*T,q[1]*T,q[2],q[3],q[4])

func pharmacy(half,w):
	var x0=(half+.6)*T
	var x1=(w-1.35)*T
	box("cfe0d2",(x0+x1)/2,.012,(8.0*T+12.0*T-.15)/2,x1-x0,.006,4.0*T-.15)
	# El robot dispensador: un pasillo acristalado de cajones con su brazo.
	var rx=36.2*T
	var z=1.95*T
	var len=5.2*T
	box(NAVY,rx,.16,z,len,.32,1.5)
	box(NAVY,rx,2.34,z,len,.16,1.5)
	box(DARKSTEEL,rx,1.25,z-.7,len,2.05,.1)
	for level in 6:
		var y=.5+level*.3
		box(STEEL,rx,y-.09,z-.52,len-.2,.03,.3)
		for k in int((len-.4)/.24):
			if (k*5+level*3)%11==0:continue
			box(["f4f3e8","8fb8e8","f4f3e8","e9ab37","9fd6a8","e8a0c0","f4f3e8"][(k*3+level*5)%7],rx-len/2+.3+k*.24,y+.015,z-.52,.17,.17,.2)
	box(STEEL,rx,2.2,z,len-.3,.07,.07)
	box(STEEL,rx,.38,z,len-.3,.07,.07)
	var arm=rx+1.3
	box("d98a4e",arm,1.28,z+.08,.14,1.86,.12)
	box(INK,arm,1.4,z-.1,.4,.28,.42)
	box("7fe0c800",arm,1.4,z+.12,.14,.07,.01)
	box("f4f3e8",arm,1.4,z-.34,.17,.17,.2)
	p.glaze()
	p.pane(p.map_root,p.glass,Vector3(rx,1.29,z+.72),Vector3(len-.1,1.94,.03))
	for k in 7:box(STEEL,rx-len/2+k*len/6,1.29,z+.74,.07,1.96,.05)
	screen(rx+len/2+.5,1.4,z+.5,.62,.5,1)
	box(DARKSTEEL,rx+len/2+.5,.6,z+.5,.1,1.15,.1)
	shade(rx,z,len+1.2,2.4)
	# El rincón de dispensación: cajoneras altas al fondo y dos mesas de preparar los carros de cada planta.
	for k in 4:
		var x=(29.6+k*.85)*T
		box(WHITE,x,1.05,1.4*T,1.8,2.1,.6)
		for r in 7:
			for m in 4:
				box(["8fb8e8","f4f3e8","9fd6a8","e9ab37","e8a0c0"][(k+r*3+m)%5],x-.66+m*.44,.26+r*.29,1.4*T+.32,.38,.22,.03)
				box(NAVY,x-.66+m*.44,.29+r*.29,1.4*T+.34,.12,.03,.02)
		shade(x,1.4*T,2.6,1.3)
	for k in 2:
		var x=(30.2+k*2.0)*T
		var bz=3.3*T
		box(TEAL,x,.45,bz,2.8,.9,1.2)
		box(WHITE,x,.94,bz,2.9,.07,1.3)
		for m in 6:
			box(PASTELS[(m+k)%6],x-1.1+m*.42,1.08,bz-.2,.3,.2,.3,.2*(m%3))
			box(MILK,x-1.1+m*.42,1.01,bz+.3,.26,.06,.18,-.2*(m%2))
		person(x,bz+1.15,"nurse" if k else "doctor",k+2,PI)
		shade(x,bz,3.6,2.0)
	# Sala blanca: campanas de flujo, goteros preparados y su cristalera.
	var cx=25.0*T
	p.glaze()
	for q in [[cx,4.55*T,4.0*T,.03],[27.0*T,2.85*T,.03,3.4*T]]:
		p.pane(p.map_root,p.glass,Vector3(q[0],1.35,q[1]),Vector3(q[2],1.9,q[3]))
		for y in [.3,2.32]:box(STEEL,q[0],y,q[1],maxf(q[2],.07),.08,maxf(q[3],.07))
	for k in 6:box(STEEL,23.0*T+k*.8*T,1.3,4.55*T,.07,2.1,.07)
	for k in 2:
		var bx=(23.9+k*1.6)*T
		box(MILK,bx,.45,1.62*T,2.2,.9,.8)
		box(STEEL,bx,.93,1.62*T,2.24,.07,.86)
		box("cfe8ee",bx,1.5,1.62*T-.36,2.1,1.0,.05)
		box(MILK,bx,2.15,1.62*T,2.26,.3,.84)
		box("e9fffa00",bx,1.98,1.62*T-.1,1.9,.04,.5)
		for m in 5:
			box("dff4ff",bx-.6+m*.3,1.55,1.62*T-.1,.18,.34,.08)
			box(SKY,bx-.6+m*.3,1.46,1.62*T-.1,.19,.16,.09)
		for m in 4:box(["e16c58","f4f3e8"][m%2],bx-.45+m*.3,1.02,1.62*T+.14,.1,.11,.1)
		person(bx,1.62*T+1.05,"nurse",k+3,PI,.02)
		shade(bx,1.62*T,3.0,1.6)
	# Ventanilla: pantallas de turno y la cruz de farmacia.
	var vx=(half+5.0)*T+.5*T
	screen(vx+4.2,1.9,1.45,1.6,1.0,4)
	for q in [[.9,.3],[.3,.9]]:box("5fe08a00",vx-4.6,1.95,1.45,q[0],q[1],.05)
	visitor((half+3.6)*T,4.55*T,1,"bag",PI)
	patient((half+5.2)*T,4.55*T,2,"drip",PI)
	visitor((half+6.8)*T,4.55*T,6,"",PI)
	walk([[half+1.5,7.4],[w-3.0,7.4]],false,3,"bag",.35)
	queue([Vector2((half+2.8)*T,4.15*T),Vector2((half+2.8)*T,4.95*T),Vector2((half+8.2)*T,4.95*T)])
	# Estanterías del almacén, neveras de medicamentos y palés recién llegados.
	for k in 3:p.rack((half+4.2+k*6.0)*T,9.35*T,10.2,k)
	for k in 2:p.rack((half+7.0+k*5.2)*T,10.9*T,9.0,k+3)
	for k in 4:
		var fz=8.6*T+k*1.3
		box(WHITE,(w-1.35)*T,1.0,fz,.8,2.0,1.15)
		box("cfe8ee",(w-1.35)*T-.41,1.1,fz,.02,1.55,.95)
		for r in 4:
			for m in 4:box(["f4f3e8","8fb8e8","9fd6a8"][(m+r+k)%3],(w-1.35)*T-.43,.55+r*.38,fz-.3+m*.2,.02,.2,.14)
		shade((w-1.35)*T,fz,1.3,1.4)
	for q in [[23.6,9.0],[23.6,10.7]]:
		var bx=q[0]*T
		var bz=q[1]*T
		box(WOOD,bx,.1,bz,1.7,.16,1.3)
		for k in 7:
			var lx=-.55+(k%3)*.55
			box("c99a62",bx+lx,.42+.46*int(k/3.0),bz+(.12 if k==6 else 0.0),.52,.44,1.1,.04*(k%3))
			box("a87b48",bx+lx,.66+.46*int(k/3.0),bz,.1,.012,1.11,.04*(k%3))
		shade(bx,bz,2.4,1.9)
	for k in 2:put("Carro",(half+2.4+k*.7)*T,.01,7.75*T,1.35)
	for q in [[25.2,9.2,"aux",5,1.2],[31.0,10.3,"nurse",0,-1.6],[38.0,6.7,"doctor",4,-1.4]]:person(q[0]*T,q[1]*T,q[2],q[3],q[4])

# ── Sótano −2: central de esterilización y mantenimiento ─────────────────────
# El material va de oeste a este, como en una central de verdad: lavado (sucio), empaquetado (limpio),
# autoclaves y almacén de estéril junto a los ascensores. La mitad este es el taller, con la lencería y
# los residuos como decorado.
func central(s):
	var w=s.tiles[0].size()
	var half=roundi(w/2.0)
	sterile(half)
	workshop(half,w)
	# Tuberías vistas y rejillas de clima, como en el otro sótano.
	var wide=w*T
	for k in 3:box([STEEL,"6fa8c9","c9413d"][k],wide/2,2.78-.19*k,1.36,wide-2.8,.12,.12)
	for i in range(2,w-1,5):box("8fa0a8",i*T,2.6,1.34,.14,.62,.2)

# Autoclave: tambor de acero con su puerta redonda, el manómetro y la luz del ciclo.
func autoclave(x,z,running):
	box("c3ced3",x,1.0,z,1.9,2.0,1.5)
	box(STEEL,x,1.0,z+.78,1.7,1.8,.12)
	box(DARKSTEEL,x,2.02,z,1.94,.1,1.54)
	disc(MILK,x,1.0,z+.86,.62,.1)
	disc("46707c",x,1.0,z+.92,.5,.04)
	for k in 6:box(DARKSTEEL,x+cos(k*PI/3)*.56,1.0+sin(k*PI/3)*.56,z+.9,.12,.12,.08)
	box(DARKSTEEL,x+.72,1.0,z+.92,.12,.44,.1)
	disc(INK,x-.62,2.1,z+.8,.16,.03)
	disc("7fe0c800" if running else "c9413d00",x-.62,2.14,z+.8,.1,.02)
	box(INK,x+.4,2.08,z+.79,.5,.3,.02)
	box("8fb8e800" if running else "ffca6b00",x+.4,2.08,z+.8,.3,.1,.01)
	shade(x,z,2.6,2.2)

# Estantería del almacén de estéril: cajas envasadas con su etiqueta de lote.
func sterile_rack(x,z,seed_value):
	box(DARKSTEEL,x,1.1,z,2.4,.08,.9)
	for e in [-1,1]:box(STEEL,x+e*1.14,1.1,z,.09,2.2,.09)
	for level in 4:
		var y=.42+level*.52
		box(STEEL,x,y,z,2.3,.05,.86)
		for k in 4:
			if (k*3+level*5+seed_value)%7==0:continue
			var bx=x-.86+k*.57
			box(MILK,bx,y+.13,z,.5,.2,.66)
			box(["7fd8c9","8fb8e8","9fd6a8"][(k+level+seed_value)%3],bx,y+.235,z-.1,.44,.012,.3)
			box(INK,bx-.12,y+.235,z+.16,.16,.012,.1)
	shade(x,z,3.0,1.4)

func sterile(half):
	var end=(half-.35)*T
	# Tres zonas en el suelo: sucio, limpio y estéril, con su línea de separación.
	for q in [[1.0,7.0,"e0cfcc"],[7.3,13.0,"cde5d8"],[13.3,half-.4,"cfe0e8"]]:
		var x0=maxf(q[0]*T,2.45)
		var x1=minf(q[1]*T,end)
		if x1<=x0:continue
		for zone in [[1.0*T+.15,5.0*T],[8.0*T,12.0*T-.15]]:
			box(q[2],(x0+x1)/2,.012,(zone[0]+zone[1])/2,x1-x0,.006,zone[1]-zone[0])
		box(SUN,(x0+x1)/2,.0135,5.0*T,x1-x0,.006,.07)
	for k in 2:box(RED if k==0 else JADE,(7.15+k*6.0)*T,.014,3.0*T,.1,.008,4.0*T)
	# Lavado: pilas de acero y cestillos de instrumental, al noroeste.
	for k in 2:
		var x=(2.9+k*2.0)*T
		box(STEEL,x,.45,1.75*T,2.1,.9,1.0)
		box(DARKSTEEL,x,.93,1.75*T,2.2,.07,1.1)
		for m in 2:
			box("46707c",x-.5+m*1.0,.9,1.75*T,.8,.14,.7)
			for n in 5:box(STEEL,x-.78+m*1.0+n*.14,.99,1.75*T,.03,.1,.52,.1*n)
		box(STEEL,x,1.5,1.75*T-.5,.06,1.1,.06)
		box(STEEL,x,2.02,1.75*T-.3,.06,.06,.5)
		shade(x,1.75*T,2.8,1.6)
	# Empaquetado: mesas con bobinas de papel y selladora, a continuación del lavado.
	for k in 2:
		var x=(8.6+k*2.6)*T
		var z=1.75*T
		box(TEAL,x,.45,z,2.6,.9,1.2)
		box(MILK,x,.94,z,2.7,.07,1.3)
		disc("e9ddc8",x-.9,1.14,z,.26,.34)
		for m in 4:box(MILK,x-.1+m*.34,1.0,z,.3,.05,.44,.08*m)
		if k==1:
			box(INK,x+.9,1.12,z,.6,.3,.5)
			box("7fe0c800",x+.9,1.22,z+.26,.3,.06,.01)
		person(x,z+1.3,"aux" if k else "nurse",k+1,PI)
		shade(x,z,3.4,2.0)
	# Carros esperando entre el lavado y el empaquetado.
	for k in 2:put("Carro",(5.6+k*4.6)*T,.01,3.5*T,1.35)
	# Autoclaves, al sur, con la carga esperando delante.
	for k in 2:autoclave((3.6+k*3.2)*T,10.3*T,k==0)
	for k in 2:put("Carro",(3.2+k*3.2)*T,.01,8.5*T,1.35)
	# Almacén de estéril, junto a los ascensores, y el carro listo para subir.
	for k in 2:sterile_rack((14.6+k*2.6)*T,10.3*T,k*3)
	put("Carro",(15.2)*T,.01,8.3*T,1.35)
	person((16.4)*T,8.6*T,"aux",4,-1.5)
	walk([[2.6,6.0],[half-1.5,6.0]],false,2,"",.3)

func workshop(half,w):
	var x0=(half+.6)*T
	var x1=(w-1.35)*T
	box("cfe0d2",(x0+x1)/2,.012,(8.0*T+12.0*T-.15)/2,x1-x0,.006,4.0*T-.15)
	box("d9cdb4",(x0+x1)/2,.012,(1.0*T+5.0*T-.15)/2,x1-x0,.006,4.0*T-.15)
	# Taller: banco con tornillo, herramientas colgadas y una bomba de infusión abierta.
	var bx=(half+4.0)*T
	box(WOOD,bx,.45,10.6*T,3.6,.9,1.3)
	box("8b6a3e",bx,.94,10.6*T,3.7,.08,1.4)
	box(DARKSTEEL,bx-1.3,1.06,10.6*T,.3,.18,.3)
	for k in 9:box([STEEL,DARKSTEEL,"d98a4e"][k%3],bx-1.4+k*.36,1.9,10.6*T-.62,.08,.46,.06)
	box(INK,bx+.9,1.1,10.6*T,.5,.26,.4)
	box("8fb8e800",bx+.9,1.2,10.6*T+.2,.26,.06,.01)
	person(bx,10.6*T-1.2,"aux",0,0.0)
	shade(bx,10.6*T,4.4,2.2)
	# Lencería: jaulas de ropa limpia envuelta y un carro de sucia.
	for k in 3:
		var lx=(half+2.2+k*2.6)*T
		for e in [-1,1]:box(STEEL,lx,.62,1.75*T+e*.6,1.7,1.24,.06)
		for e in [-1,1]:box(STEEL,lx+e*.85,.62,1.75*T,.06,1.24,1.2)
		for m in 4:box([MILK,"cfe8ee",MILK,"e9ddc8"][m],lx,.26+m*.32,1.75*T,1.52,.3,1.04)
		box(DARKSTEEL,lx,.08,1.75*T,1.8,.1,1.3)
		shade(lx,1.75*T,2.2,1.8)
	put("Textil",(half+9.4)*T,.01,2.4*T,1.3)
	# Residuos: contenedores con su tapa de color y la báscula.
	for k in 3:
		var rx=(half+8.6+k*1.5)*T
		box(["e9ab37","c9413d","117983"][k],rx,.55,10.0*T,1.1,1.1,1.1)
		box(INK,rx,1.12,10.0*T,1.16,.08,1.16)
		box(MILK,rx,.62,10.0*T+.57,.5,.34,.02)
		shade(rx,10.0*T,1.6,1.6)
	box(DARKSTEEL,(half+11.6)*T,.06,11.2*T,1.4,.12,1.4)
	# Cuadros eléctricos y la climatizadora, al fondo.
	for k in 4:
		var px=(half+2.0+k*1.4)*T
		box("9aa9ae",px,1.5,1.28,1.1,1.3,.22)
		box(INK,px,1.9,1.42,.6,.3,.02)
		box(["7fe0c800","ffca6b00"][k%2],px,1.9,1.44,.3,.08,.01)
	var ax=(w-4.0)*T
	var az=3.3*T
	box("c3ced3",ax,1.3,az,3.2,2.6,2.0)
	for k in 5:box(DARKSTEEL,ax-1.3+k*.64,1.3,az+1.02,.5,2.2,.05)
	box(DARKSTEEL,ax,2.62,az,3.24,.1,2.04)
	disc(STEEL,ax+1.62,1.9,az,.5,.12)
	box(INK,ax-1.0,2.3,az+1.03,.5,.26,.02)
	box("8fb8e800",ax-1.0,2.3,az+1.04,.26,.07,.01)
	shade(ax,az,4.0,3.0)
	person((half+6.0)*T,6.0*T,"cleaner",2,1.6)

# ── Lo que solo se ve a pie ──────────────────────────────────────────────────
func above(shell,s):
	var h=shell.H
	if s.unit=="cafe":
		for q in PILLARS:
			var x=q[0]*T
			var z=q[1]*T
			disc(OAK,x,(1.6+h-.3)/2,z,.34,h-1.9)
			disc(WHITE,x,h-.18,z,.5,.36)
			disc("fff1d600",x,h-.38,z,.42,.04)
		# Lámparas colgantes sobre la barra y el comedor.
		for k in 12:
			var x=(2.6+k*.9)*T
			box(INK,x,h-.45,3.0*T,.02,.9,.02)
			disc(JADE,x,h-.98,3.0*T,.26,.22)
			disc("ffe9b000",x,h-1.11,3.0*T,.18,.04)
		for k in 8:
			for z in [9.18*T,10.99*T]:
				var x=(2.6+k*1.5)*T
				box(INK,x,h-.3,z,.02,.6,.02)
				disc([SUN,CORAL,JADE][k%3],x,h-.68,z,.34,.2)
				disc("ffe9b000",x,h-.8,z,.24,.04)
		# Un móvil de esferas de colores sobre la entrada.
		for k in 34:
			var a=k*2.39996
			var far=.35+.075*k
			var x=21.6*T+cos(a)*far*1.3
			var z=8.6*T+sin(a)*far*.8
			var y=2.5+.5*fposmod(k*.618,1.0)
			box(STEEL,x,(y+h)/2,z,.008,h-y,.008)
			ball(PASTELS[k%6],x,y,z,.09+.04*(k%3))
	else:
		# Bandejas de cables y luminarias lineales sobre las poyatas.
		for z in [3.55*T,10.415*T]:
			for i in range(2,int(s.tiles[0].size()/2.0)-1,3):
				var x=(i+.6)*T
				for e in [-1,1]:box(STEEL,x+e*2.0,h-.35,z,.02,.7,.02)
				box(MILK,x,h-.72,z,4.8,.09,.24)
				box("fff8e000",x,h-.775,z,4.6,.02,.18)
		for k in 2:box(["6fa8c9",SUN][k],s.tiles[0].size()*T/2,h-.2-k*.02,5.3*T+k*4.4,s.tiles[0].size()*T-5.0,.14,.3)
