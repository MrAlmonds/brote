"""BROTE · biblioteca modular. Ejecutar con blender -b -t 4 -P taller.py"""
import bpy,bmesh,math,os
from mathutils import Matrix,Vector
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
os.chdir(os.path.dirname(os.path.abspath(__file__)))
mats={}
def mat(k):
 if k in mats:return mats[k]
 v=[(int(k[i:i+2],16)/255)**2.2 for i in [0,2,4]]
 m=bpy.data.materials.new('T_'+k);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*v,1)
 p.inputs['Roughness'].default_value=.49
 if k==steel:
  p.inputs['Metallic'].default_value=.62;p.inputs['Roughness'].default_value=.29
 if k in [glow,ecg]:
  p.inputs['Emission Color'].default_value=(*v,1);p.inputs['Emission Strength'].default_value=1.35
 m.diffuse_color=(*v,1);mats[k]=m;return m
white='f6f7ed';ice='b3c9cf';steel='82959f';dark='213748';black='0c1a28';teal='137a81';blue='386187';sky='6ac6cc';mint='88cabb';gold='f6ae45';red='dd5845';oak='d9a06c';wood='966342';glow='ffedbd';ecg='4dfac2';clay='cc7858';pink='e9b092'
sc=bpy.context.scene
def start(name):
 global bm,pa,title
 bm=bmesh.new();pa=[];title=name
def end():
 me=bpy.data.meshes.new(title);bm.to_mesh(me);bm.free()
 for k in pa:me.materials.append(mat(k))
 me.update();ob=bpy.data.objects.new(title,me);sc.collection.objects.link(ob)
def V(x,y,z):return Vector((x,-z,y))
def piece(c,x,y,z,w,h,d,r=0,rot=None,kind='box',n=12):
 t=bmesh.new()
 if kind=='box':bmesh.ops.create_cube(t,size=1)
 elif kind=='ball':bmesh.ops.create_uvsphere(t,u_segments=n,v_segments=max(5,n//2),radius=.5)
 else:bmesh.ops.create_cone(t,cap_ends=True,cap_tris=False,segments=n,radius1=.5,radius2=.5,depth=1)
 bmesh.ops.scale(t,vec=(w,d,h),verts=list(t.verts))
 if r:bmesh.ops.bevel(t,geom=list(t.edges),offset=min(r,.46*min(w,h,d)),segments=3,affect='EDGES',clamp_overlap=True)
 if c not in pa:pa.append(c)
 if rot is not None:t.transform(rot)
 o=V(x,y,z)
 verts={v:bm.verts.new(v.co+o) for v in t.verts}
 for f in t.faces:
  a=bm.faces.new([verts[v] for v in f.verts]);a.material_index=pa.index(c);a.smooth=kind=='ball' or (kind=='cyl' and len(f.verts)==4)
 t.free()
B=piece
def S(c,x,y,z,w,h,d,n=16,rot=None):piece(c,x,y,z,w,h,d,rot=rot,kind='ball',n=n)
def R(a,axis='X'):return Matrix.Rotation(a,4,axis)
def C(c,x,y,z,r,h,n=12,rot=None):piece(c,x,y,z,r*2,h,r*2,rot=rot,kind='cyl',n=n)
def pipe(c,r,*points):
 for a,b in zip(points,points[1:]):
  q=V(*b)-V(*a)
  if q.length<.0001:continue
  C(c,*[(u+v)*.5 for u,v in zip(a,b)],r,q.length,8,Vector((0,0,1)).rotation_difference(q).to_matrix().to_4x4())
def wheel(x,z):
 B(steel,x,.108,z,.046,.09,.05,.009)
 C(dark,x,.057,z,.057,.048,12,R(pi/2,'Y'))
 C(ice,x,.057,z,.031,.053,10,R(pi/2,'Y'))
def wheels(dx,dz):
 for x in [-dx,dx]:
  for z in [-dz,dz]:wheel(x,z)
start('Cama')
wheels(.309,.595)
B(steel,0,.155,0,.70,.074,1.34,.033)
B(ice,0,.268,0,.36,.19,.78,.06)
B(dark,0,.353,0,.786,.056,1.53,.022)
B(white,0,.416,0,.82,.127,1.57,.049)
B('dce8ed',0,.518,0,.78,.145,1.56,.07)
B(white,0,.62,-.52,.671,.16,.38,.077,R(-.12))
for side in [-1,1]:
 z=side*.805
 B(white,0,.526,z,.832,.342,.063,.029)
 B(teal,0,.61,z+side*.033,.61,.115,.008,.003)
 B(dark,0,.614,z+side*.039,.385,.052,.009,.002)
 B(ice,0,.44,z+side*.032,.58,.036,.009)
 for j in [-1,1]:
  x=.411*side
  B(white,x,.554,j*.361,.065,.247,.638,.03)
  B(ice,x+side*.033,.568,j*.361,.008,.135,.479,.004)
  B(dark,x+side*.04,.617,j*.361,.009,.031,.312)
  B(gold,x+side*.041,.536,j*.361+.16,.012,.038,.061)
  B(steel,x*.866,.364,j*.33,.039,.127,.072,.013)
  B(red,x*.8,.103,j*.59+.075,.065,.026,.092,.01)
end()
start('Manta')
# Tejido con relieve y caída en ambos lados.
for row in range(27):
 vs=[]
 for i in range(31):
  u=i/15-1;v=row/26;z=-.114+v*.848
  y=.687+.074*math.exp(-v*4)-.026*v-.114*abs(u)**5+.011*cos(24*u+5*v)*sin(11*v+u)+.007*cos(32*v+2*u)
  vs.append(bm.verts.new(V(.373*u,y,z)))
 if row:
  for i in range(30):
   f=bm.faces.new([prev[i],vs[i],vs[i+1],prev[i+1]]);f.smooth=True;f.material_index=1 if row in [2,3,22,24] else 2 if row==1 else 0
 prev=vs
pa.extend(['79babe',teal,white])
B('79babe',0,.613,.718,.71,.096,.04,.019)
end()
start('Cabecero')
B(white,0,.949,0,1.52,.318,.118,.045)
B(steel,0,.86,.062,1.42,.042,.022)
B(glow,0,1.062,.066,1.26,.051,.041,.013)
for i in range(9):
 x=-.554+.138*i
 if i<4:
  C(dark,x,.954,.081,.049,.044,16,R(pi/2))
  C([teal,gold,blue,white][i],x,.954,.108,.031,.027,12,R(pi/2))
 else:
  B(ice,x,.948,.073,.105,.11,.029,.006)
  for s in [-1,1]: B(dark,x+s*.016,.96,.092,.009,.028,.005)
end()
def monitor(y):
 B(white,0,y,0,.554,.408,.126,.036)
 B(black,-.023,y,.067,.449,.334,.021,.01)
 for i,c in enumerate([ecg,sky,gold]):
  pts=[]
  for j,h in enumerate([0,1,0,0,-1,5,-2,0,1,0,0,0,1,0,-1,5,-2,0,1,0]):
   pts.append((-.219+j*.016,y+.098-i*.097+h*.011,.081))
  pipe(c,.0046,*pts)
  B(c,.14,y+.098-i*.097,.081,.062,.025,.006)
 for i in range(4):C([teal,ice,gold,sky][i],.232,y+.113-i*.073,.07,.02,.025,10,R(pi/2))
start('Monitor')
B(steel,0,.569,0,.061,1.089,.061,.018)
B(ice,0,.095,0,.405,.082,.32,.035)
B(white,0,.777,0,.401,.132,.276,.023)
monitor(1.09)
end()
start('Bomba')
C(steel,0,.775,0,.014,1.479)
for j in range(5):
 a=j*2*pi/5;x=.197*cos(a);z=.197*sin(a)
 pipe(steel,.017,(0,.127,0),(x,.058,z));S(dark,x,.035,z,.067,.07,.067,8)
B(steel,0,1.479,0,.38,.026,.026)
for s in [-1,1]:
 x=s*.133
 pipe(steel,.009,(x,1.48,0),(x,1.413,0))
 B('c7e9ef',x,1.292,0,.138,.246,.063,.03)
 B(white,x,1.295,.032,.12,.128,.004)
 B(blue,x,1.329,.036,.11,.018,.004)
 pipe(sky,.005,(x,1.17,0),(x,1.1,.022),(.071*s,.977,.054))
for j in range(2):
 y=.952-.177*j;B(white,0,y,.054,.247,.152,.175,.021)
 B(dark,-.023,y,.144,.146,.086,.009)
 B(ecg,-.019,y,.15,.094,.023,.005)
 C(gold,.083,y,.15,.025,.024,12,R(pi/2))
pipe(sky,.005,(.06,.72,0),(.098,.562,.015),(.18,.528,.024),(.236,.644,.081))
end()
start('Ventilador')
# Respirador: torre blanca y petróleo con pantalla grande de curvas de presión, flujo y volumen. Las tubuladuras y el
# brazo que las sostiene los tiende planta.gd, porque llegan hasta la boca del paciente.
wheels(.2,.16)
B(ice,0,.14,0,.48,.06,.4,.028)
B(steel,0,.36,-.03,.15,.42,.15,.023)
B(white,0,.68,0,.56,.34,.42,.045)
B(teal,0,.70,.208,.5,.22,.026,.012)
B(gold,.2,.79,.224,.06,.03,.012,.004)
for i,c in enumerate([sky,white]):C(c,-.13+i*.16,.67,.245,.052,.075,12,R(pi/2))
B(white,0,.885,-.04,.2,.1,.12,.02)
B(teal,0,1.17,0,.72,.54,.09,.045)
B(black,0,1.18,.046,.64,.42,.014,.008)
def waves():
 press=[0,0,5,6,6,6,0,0,0,0];flow=[0,0,5,3,1,0,-4,-2,-1,0];vol=[0,0,1,3,5,6,4,2,1,0]
 for k,(c,w,y) in enumerate([(gold,press,1.275),(ecg,flow,1.17),(sky,vol,1.03)]):
  pipe(c,.0065,*[(-.29+j*.0205,y+w[j%10]*.0125,.056) for j in range(21)])
  B(c,.23,y+.035,.056,.11,.05,.008)
waves()
end()
# Tubo endotraqueal con su fijación. El origen está en los labios.
start('Tubo')
B(sky,0,0,.012,.15,.062,.03,.012)
for s in [-1,1]:B(white,s*.115,.008,-.006,.12,.036,.014,.004,R(s*.42,'Z'))
C('d8f0f4',0,-.004,.07,.023,.11,10,R(pi/2))
C(blue,0,-.004,.128,.032,.04,10,R(pi/2))
end()
# Bolsa de la sonda urinaria, colgada del bastidor de la cama y sin tocar el suelo. El origen está en el gancho.
start('Sonda')
for s in [-1,1]:pipe(steel,.009,(s*.075,.0,-.03),(s*.075,.02,.0),(s*.075,-.035,.012))
B(white,0,-.045,.015,.225,.035,.045,.012)
B('e4f1f2',0,-.17,.015,.215,.24,.05,.024)
B('f0b93a',0,-.215,.016,.196,.13,.056,.022)
for k in range(5):B(blue,-.068,-.10-k*.036,.045,.05 if k%2 else .032,.007,.004)
C(teal,.05,-.3,.015,.014,.04,8)
pipe('f3cf6b',.0095,(.04,-.03,.02),(.04,.03,.045),(.1,.045,.03),(.135,.0,.0),(.14,-.05,-.12),(.12,.0,-.3),(.1,.12,-.42))
end()
# Catéter venoso central: apósito transparente con borde, el catéter y tres luces con su tapón de color.
start('Via')
B(white,0,.005,0,.135,.016,.115,.007)
B('a9dcea',0,.013,0,.1,.012,.08,.005)
pipe(blue,.007,(0,.02,-.03),(0,.024,.02),(0,.026,.05))
B(blue,0,.026,.058,.034,.02,.026,.006)
for i,c in enumerate([red,white,'8a5a3c']):
 a=(i-1)*.036
 pipe('e6f3f6',.0065,(0,.026,.066),(a,.03,.09),(a*1.25,.034,.115))
 B(c,a*1.25,.036,.123,.024,.022,.03,.006)
end()
# ── Personajes ───────────────────────────────────────────────────────────────
# Muñecos macizos: media altura es cabeza, el pelo son mechones esculpidos, los ojos dos óvalos oscuros y la ropa una
# campana de pliegues grandes. Pocas caras, con las aristas vivas solo donde dobla la forma.
def join(c,t,crease=.72):
 """Pasa la malla `t` (en coordenadas de juego) a la pieza en curso, lisa salvo en las aristas de más de `crease`."""
 for v in t.verts:v.co=V(*v.co)
 bmesh.ops.recalc_face_normals(t,faces=list(t.faces))
 if c not in pa:pa.append(c)
 to={v:bm.verts.new(v.co) for v in t.verts}
 for f in t.faces:
  g=bm.faces.new([to[v] for v in f.verts]);g.material_index=pa.index(c);g.smooth=True
 for e in t.edges:
  if len(e.link_faces)==2 and e.calc_face_angle()>crease:bm.edges.get([to[v] for v in e.verts]).smooth=False
 t.free()
def tube(c,rings,crease=.72,cap=True):
 """Piel cerrada sobre una lista de anillos con los mismos puntos. Un anillo de un solo punto es una punta."""
 t=bmesh.new();vs=[[t.verts.new(p) for p in r] for r in rings]
 for a,b in zip(vs,vs[1:]):
  n=max(len(a),len(b))
  for k in range(n):
   q=[]
   for v in (a[k%len(a)],a[(k+1)%len(a)],b[(k+1)%len(b)],b[k%len(b)]):
    if v not in q:q.append(v)
   t.faces.new(q)
 if cap:
  for r in (vs[0],vs[-1]):
   if len(r)>2:t.faces.new(r)
 join(c,t,crease)
def pw(v,e):return math.copysign(abs(v)**e,v)
def oval(w,d,n,e=2.4,turn=0):
 """Contorno entre elipse (e=2) y caja: `w` y `d` son medios lados."""
 return [(w*pw(cos(2*pi*(k+turn)/n),2/e),d*pw(sin(2*pi*(k+turn)/n),2/e)) for k in range(n)]
def loft(c,rows,n=16,e=2.4,crease=.72,turn=0):
 """Apila contornos: filas de (y, medio ancho, medio fondo[, centro z[, centro x]])."""
 tube(c,[[(x+(r[4] if len(r)>4 else 0),r[0],z+(r[3] if len(r)>3 else 0)) for x,z in oval(r[1],r[2],n,e,turn)] for r in rows],crease)
def blob(c,x,y,z,w,h,d,n=12,e=2.5,rot=None):
 """Canto rodado: una esfera tirando a caja."""
 rows=[]
 m=max(5,n//2)
 for j in range(m+1):
  a=-pi/2+pi*j/m
  k=pw(cos(a),2/e) if 0<j<m else 0
  rows.append([Vector((w/2*k*px,h/2*pw(sin(a),2/e),d/2*k*pz)) for px,pz in (oval(1,1,n,e) if k else [(0,0)])])
 tube(c,[[(q if rot is None else rot@q)+Vector((x,y,z)) for q in r] for r in rows],2)
def curve(pts,m):
 """Catmull-Rom: `m` tramos por segmento."""
 q=[Vector(p) for p in pts];q=[2*q[0]-q[1]]+q+[2*q[-1]-q[-2]];out=[]
 for i in range(1,len(q)-2):
  for k in range(m):
   t=k/m;a,b,d,e=q[i-1:i+3]
   out.append(.5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t**3))
 return out+[q[-2]]
def strand(c,pts,out,wide,thick,m=3,n=8,tip=(True,True),e=2.2,crease=.9):
 """Mechón: barre una sección aplastada por la curva. `out(p)` dice hacia dónde mira; `wide(t)`, el medio ancho."""
 way=curve(pts,m);rings=[]
 for i,p in enumerate(way):
  t=i/(len(way)-1)
  if (i==0 and tip[0]) or (i==len(way)-1 and tip[1]):rings.append([p]);continue
  go=(way[min(i+1,len(way)-1)]-way[max(i-1,0)]).normalized()
  up=out(p);up=(up-go*up.dot(go)).normalized();side=go.cross(up)
  w=wide(t) if callable(wide) else wide
  h=thick(t) if callable(thick) else thick
  rings.append([p+side*a+up*b for a,b in oval(w,h,n,e)])
 tube(c,rings,crease)

# La cabeza: una caja muy redondeada, ancha de mejillas y con la cara casi plana.
HW,HH,HD,HE=.299,.288,.268,2.55
def jaw(y):return 1-.13*max(0,-y/HH)**1.6-.05*max(0,y/HH)**2
def skull(d,lift=0):
 """Punto de la piel de la cabeza en la dirección `d`, levantado `lift`."""
 k=(abs(d.x/HW)**HE+abs(d.y/HH)**HE+abs(d.z/HD)**HE)**(-1/HE)
 p=d*k;p.x*=jaw(p.y)
 return p+d*lift
def way(phi,th):
 """Dirección: `phi` da la vuelta desde la nariz (positivo hacia +x) y `th` es la altura, en grados."""
 phi,th=math.radians(phi),math.radians(th)
 return Vector((cos(th)*sin(phi),sin(th),cos(th)*cos(phi)))
def on(phi,th,lift=0):return skull(way(phi,th),lift)
def face(x,y,lift=0):
 """Punto de la cara que se ve en (x, y)."""
 k=max(0,1-abs(x/HW/jaw(y))**HE-abs(y/HH)**HE)
 return Vector((x,y,HD*k**(1/HE)+lift))
def radial(p):return Vector(p).normalized()
def ahead(p):return Vector((p[0]*.9,0,1)).normalized()

def scalp(c,crown,edge,bulk,locks,groove=.02,steps=7,flare=0):
 """Casco de pelo: gajos que nacen en la coronilla y acaban en la línea `edge(phi)`, con un surco vivo entre gajos.
 `bulk` es el grosor; `flare`, cuánto se abre abajo (melenas)."""
 top=way(*crown);per=4;n=locks*per;rings=[[skull(top,bulk*.8)]]
 ends=[way(360*k/n,edge((360*k/n+180)%360-180)) for k in range(n)]
 for j in range(1,steps+1):
  t=j/steps;r=[]
  for k in range(n):
   u=k%per/per
   d=top.slerp(ends[k],t) if top.angle(ends[k])<3.1 else ends[k]
   ridge=groove*(sin(pi*u)**.7-.55 if u else -1)*min(1,t*2.2)
   r.append(skull(d,bulk*(.8+.42*sin(pi*min(1,t*1.05)))+ridge+flare*t**3))
  rings.append(r)
 rings.append([skull(ends[k],-.022) for k in range(n)])
 tube(c,rings,.62)
def lock(c,pts,wide,thick,m=4,n=9,tip=(True,True)):
 """Mechón pegado a la cabeza: puntos (phi, altura, separación)."""
 strand(c,[on(*p) for p in pts],radial,wide,thick,m,n,tip)
def leaf(w,peak=.45,end=.12):
 """Ancho de un mechón: nace estrecho, engorda en `peak` y acaba en punta."""
 return lambda t:w*(end+(1-end)*(sin(pi/2*t/peak) if t<peak else cos(pi/2*(t-peak)/(1-peak))**.8))

SKIN=['f0b793','c98256','8a4c36','f6c6a4','ad6a48','dba277']
BLUSH=['d98f70','a9633f','6b3527','e09a7c','8b4c33','bb7f58']
NOSE=['e6a583','b9744b','7a412e','ecb594','9b5d3f','cc946a']
LIPS=['a85a4a','85432f','4f231c','b5604c','673224','96553c']
HAIR=['4a2f3f','5a3a2a','2c2430','b9562c','2b2632','b3a9a2']
def features(i,sick):
 skin,hair,soft=SKIN[i],HAIR[i],NOSE[i]
 # Piel fina: el rubor de las mejillas se pinta en los vértices al importar (ver assets/fundir.gd).
 rows=[[(0,-HH,0)]]
 for th in (-76,-62,-49,-38,-29,-21,-13,-5,4,14,25,38,54,72):rows.append([tuple(on(k*10,th)) for k in range(36)])
 tube(skin,rows+[[tuple(on(0,90))]],2)
 for s in [-1,1]:
  blob(skin,s*.297,-.035,-.012,.082,.135,.1,14,2.2,R(s*.25,'Y').to_3x3())
  blob(BLUSH[i],s*.316,-.035,.02,.048,.084,.052,12,2.1,R(s*.25,'Y').to_3x3())
  # Cejas gruesas: cada cara tiene su gesto.
  lift,slope,w=[(.112,.012,.02),(.122,-.01,.022),(.112,.004,.021),(.116,.016,.019),(.112,-.008,.022),(.122,-.016,.019)][i]
  if sick:lift-=.012;slope=-.012
  strand(hair,[face(s*.058,lift-slope*.6,.004),face(s*.108,lift+.012,.008),face(s*.168,lift-.012+slope,.002)],ahead,lambda t:w*(.86+.3*sin(pi*min(1,t*1.25))-.42*t),.017,6,10,(False,False),2)
  # Ojeras de paciente.
  if sick:strand(soft,[face(s*.08,-.056,.0005),face(s*.116,-.066,.001),face(s*.154,-.05,.0005)],ahead,leaf(.0066,.5,.4),.0045,5,6)
  if i==3:
   for a,b,k in [(.074,-.052,.012),(.102,-.07,.014),(.136,-.058,.012),(.118,-.094,.011),(.166,-.074,.013),(.15,-.1,.011)]:
    q=face(s*a,b);blob(BLUSH[i],q.x,q.y,q.z-.0005,k,k*.9,.005,8,2)
  if i==5:
   # Arrugas de reír.
   for a in (-1,1):strand(soft,[face(s*.186,.012+a*.012,.001),face(s*.214,.013+a*.028,.001)],ahead,leaf(.0052,.4,.5),.004,3,6)
   strand(soft,[face(s*.058,-.082,.0005),face(s*.086,-.112,.001),face(s*.092,-.15,.0005)],ahead,leaf(.0058,.45,.3),.0045,4,6)
 blob(soft,0,-.058,face(0,-.058).z+.01,.068,.056,.056,18,2.2)
 y=-.142;bend=[.017,.015,.02,.021,.012,.017][i]*(.2 if sick else 1);wide=.05 if sick else .058
 strand(LIPS[i],[face(-wide,y+bend,.0005),face(-wide*.55,y-bend*.12,.002),face(0,y-bend*.42,.0025),face(wide*.55,y-bend*.12,.002),face(wide,y+bend,.0005)],ahead,lambda t:.0066+.0034*sin(pi*t),.0072,4,8,(False,False))

def specs(c):
 # Gafas de pasta.
 for s in [-1,1]:
  ring=[]
  for k in range(16):
   a=2*pi*k/16;mid=Vector((s*.118+.083*pw(cos(a),.8),.004+.075*pw(sin(a),.8),0));mid.z=face(s*.118,0).z+.028-.1*max(0,abs(mid.x)-.118)
   o=Vector((cos(a),sin(a),0));ring.append([mid+o*.0095+Vector((0,0,.009)),mid+o*.0095-Vector((0,0,.009)),mid-o*.0095-Vector((0,0,.009)),mid-o*.0095+Vector((0,0,.009))])
  tube(c,ring+[ring[0]],.6,False)
  strand(c,[(s*.2,.02,face(s*.118,0).z+.018),(s*.283,.02,.16),(s*.322,.012,0)],lambda p:Vector((s,0,.3)),.011,.008,2,6,(False,False))
 strand(c,[(-.036,.018,HD+.026),(0,.027,HD+.032),(.036,.018,HD+.026)],ahead,.01,.008,2,6,(False,False))

def line(front,side,back):
 """Línea del pelo: altura en la frente, junto a la oreja y en la nuca."""
 def edge(phi):
  a=abs(phi)
  if a<50:return front
  if a<92:return front+(side-front)*(.5-.5*cos(pi*(a-50)/42))
  return side+(back-side)*(.5-.5*cos(pi*min(1,(a-92)/45)))
 return edge

def bun(c,x,y,z,r,flat=.85):
 blob(c,x,y,z,r*2,r*2*flat,r*1.9,12,2.2)
 for k in range(3):strand(c,[(x-r*.7+k*r*.45,y+r*.55,z-r*.5),(x-r*.25+k*r*.4,y+r*.75,z+r*.1),(x+.1*r+k*r*.35,y-r*.1,z+r*.92)],lambda p:Vector((p[0]-x,p[1]-y,p[2]-z)).normalized(),leaf(r*.36),r*.2,3,6)

def tuft(c):
 """Tupé: tres mechones anchos que suben desde la frente y caen hacia un lado."""
 for a,b,d,w in [(44,50,-20,.08),(30,41,-46,.088),(12,35,-66,.08)]:
  lock(c,[(a+16,b+12,.03),(a,b+4,.075),((a+d)/2,b+3,.094),(d,b-6,.062),(d-14,b-20,.024)],leaf(w,.42,.25),.042,4)

def hairdo(i,sick):
 h=HAIR[i]
 if i==0:
  # Raya a un lado, flequillo que cruza la frente y moño bajo.
  scalp(h,(38,74),line(38,-8,-38),.045,11)
  lock(h,[(36,62,.045),(8,47,.066),(-30,30,.06),(-66,6,.045),(-78,-18,.028)],leaf(.098,.5,.2),.036,4)
  lock(h,[(34,66,.05),(-6,60,.068),(-48,42,.062),(-84,14,.04)],leaf(.085,.5,.2),.036,4)
  lock(h,[(38,64,.045),(54,40,.062),(72,12,.05),(80,-16,.026)],leaf(.085,.5,.2),.034,4)
  if not sick:bun(h,0,.02,-.35,.115)
 elif i==1:
  # Corto, con el tupé echado a un lado.
  scalp(h,(170,72),line(36,-2,-30),.036,10,.016)
  tuft(h)
  for s in [-1,1]:lock(h,[(s*62,38,.03),(s*76,14,.034),(s*80,-14,.012)],leaf(.05,.35,.4),.02)
 elif i==2:
  # Rizos: bolas grandes en corona, cada vez más pequeñas hacia la nuca.
  scalp(h,(180,80),line(34,2,-34),.04,8,.004)
  for th,n,r,off,l in [(88,1,.1,0,.05),(62,6,.1,30,.05),(38,10,.092,18,.045)]:
   for k in range(n):
    q=on(off+360*k/n,th,l);blob(h,q.x,q.y,q.z,r*2,r*1.86,r*2,10,2)
  for th,l,r in [(12,.036,.08),(-14,.03,.07)]:
   for k in range(7):
    q=on(90+30*k,th,l);blob(h,q.x,q.y,q.z,r*2,r*1.9,r*2,10,2)
 elif i==3:
  # Cortinilla abierta en el centro y coleta alta.
  scalp(h,(180,58),line(40,-6,-32),.04,12)
  for s in [-1,1]:
   lock(h,[(s*1,60,.04),(s*22,46,.066),(s*52,22,.056),(s*70,-4,.044),(s*74,-24,.03)],leaf(.085,.42,.2),.034,4)
   lock(h,[(s*4,70,.045),(s*46,54,.062),(s*80,24,.044),(s*92,-2,.024)],leaf(.085,.45,.2),.032,4)
  if not sick:
   blob(teal,0,.262,-.215,.13,.13,.1,10,2.4,R(-.75).to_3x3())
   strand(h,[(0,.25,-.2),(0,.33,-.31),(.012,.24,-.43),(0,.05,-.45),(-.03,-.1,-.39)],lambda p:Vector((0,.3,-1)),leaf(.105,.5,.4),lambda t:.075*(1-.5*t),4,10)
   for s in [-1,1]:strand(h,[(s*.02,.29,-.25),(s*.07,.3,-.36),(s*.075,.16,-.45),(s*.04,-.01,-.43)],lambda p:Vector((s*.6,.3,-1)),leaf(.055,.45,.3),.045,3,8)
 elif i==4:
  # Gorro de quirófano, con el pelo asomando en las sienes.
  if sick:scalp(h,(170,72),line(36,-2,-30),.036,10,.016)
  else:scalp(h,(180,80),line(30,0,-30),.02,8,.01)
  for s in [-1,1]:lock(h,[(s*58,34,.02),(s*74,10,.03),(s*80,-16,.012)],leaf(.05,.35,.4),.02)
  if sick:
   tuft(h)
  else:
   scalp(teal,(180,66),line(33,18,-14),.06,9,.012)
   band=[on(k*18,line(35,20,-12)((k*18+180)%360-180),.056) for k in range(20)]
   tube(mint,[[p+radial(p)*.014+Vector((0,.022,0)),p+radial(p)*.014-Vector((0,.022,0)),p-radial(p)*.02-Vector((0,.022,0)),p-radial(p)*.02+Vector((0,.022,0))] for p in band+band[:1]],.6,False)
   for s in [-1,1]:strand(mint,[(0,-.05,-.325),(s*.04,-.1,-.36),(s*.06,-.19,-.345)],lambda p:Vector((0,0,-1)),.022,.009,3,6,(False,False))
 else:
  # Media melena cana, con volumen abajo.
  scalp(h,(-34,74),line(40,-34,-44),.045,12,.02,9,.035)
  lock(h,[(-32,62,.045),(-4,49,.066),(32,32,.06),(62,8,.05),(72,-20,.044),(68,-38,.04)],leaf(.098,.45,.25),.036,4)
  lock(h,[(-34,62,.045),(-52,38,.06),(-68,8,.05),(-74,-20,.044),(-68,-38,.04)],leaf(.09,.45,.25),.034,4)

for i in range(6):
 skin=SKIN[i]
 start('Pijama'+str(i))
 cloth='7095bb'
 blob(cloth,0,.655,-.215,.46,.19,.3,14,2.8)
 for a in [-1,1]:
  strand('82a4c7',[(.17*a,.69,-.27),(.225*a,.71,-.19),(.236*a,.735,-.105)],lambda p:Vector((0,1,.3)),.066,.062,3,10,(True,False),2.4)
  strand(white,[(.12*a,.725,-.29),(.06*a,.752,-.25),(0,.752,-.205)],lambda p:Vector((0,1,.2)),.016,.012,2,6,(False,False))
  strand(skin,[(.234*a,.735,-.12),(.228*a,.757,-.05),(.212*a,.772,.01)],lambda p:Vector((0,1,.2)),.044,.042,2,10,(False,False))
  blob(skin,.203*a,.778,.045,.108,.076,.118,12,2.5)
  blob(skin,.155*a,.786,.022,.05,.05,.07,8,2.3)
 strand(white,[(.223,.758,-.062),(.22,.766,-.03)],lambda p:Vector((0,1,.2)),.05,.049,2,12,(False,False))
 end()
 for sick in [False,True]:
  start(('Paciente' if sick else 'Cabeza')+str(i))
  features(i,sick)
  hairdo(i,sick)
  if i in (1,5) and not sick:specs(dark if i==1 else '8c3f55')
  end()

# El cuerpo: una campana. `chest(x, y)` da el punto de la tela, para coser encima lo que haga falta.
BODY=[(.332,.196,.158),(.352,.206,.166),(.40,.2,.161),(.47,.188,.152),(.56,.176,.143),(.63,.16,.13),(.685,.124,.104),(.72,.072,.066)]
def girth(rows,y):
 for a,b in zip(rows,rows[1:]):
  if a[0]<=y<=b[0]:
   t=(y-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t
 return rows[-1][1:3] if y>rows[-1][0] else rows[0][1:3]
def chest(x,y,lift=0,rows=BODY,e=2.4):
 w,d=girth(rows,y);return Vector((x,y,d*max(0,1-abs(x/w)**e)**(1/e)+lift))
def patch(c,x,y,w,h,deep=.012,lift=0,rows=BODY,pointed=0):
 """Parche cosido a la tela, con el canto redondeado y, si se quiere, acabado en punta."""
 rings=[]
 for k,(grow,z) in enumerate([(1,-.012),(1,deep*.6),(.86,deep)]):
  r=[]
  for a,b in oval(w/2*grow,h/2*grow,16,5):
   b-=pointed*max(0,1-abs(a)/(w/2))*(b<0)
   r.append(chest(x+a,y+b,z+lift,rows))
  rings.append(r)
 tube(c,rings,.7)
def flap(c,pts,wide,thick,rows=BODY,lift=.006):
 strand(c,[chest(x,y,lift,rows) for x,y in pts],lambda p:Vector((p[0]*3,.25,1)).normalized(),wide,thick,3,8,(False,False),3)
def bib(c,wide,top,low,lift):
 """Lo que asoma por el escote: un triángulo pegado al pecho."""
 rings=[]
 for j in range(5):
  y=top+(low-top)*j/4;w=wide*(1-j/4)+.002
  rings.append([chest(w*(k/3-1),y,lift) for k in range(7)]+[chest(w*(1-k/3),y,-.01) for k in range(7)])
 tube(c,rings)
def collar(c,low=.6):
 """Escote de pico: una tira gruesa que da la vuelta al cuello."""
 for s in [-1,1]:flap(c,[(s*.092,.69),(s*.05,.645),(0,low)],.019,.011)
def coat(c,rows,gap,thick=.016,n=22):
 """Prenda abierta por delante: `gap(y)` es el medio ángulo de la abertura."""
 rings=[]
 for y,w,d in rows:
  g=gap(y);r=[]
  for grow in (0,1):
   arc=[]
   for k in range(n+1):
    a=g+(2*pi-2*g)*k/n
    arc.append((( w-thick*grow)*pw(sin(a),2/2.4),y,(d-thick*grow)*pw(cos(a),2/2.4)))
   r+=arc if not grow else arc[::-1]
  rings.append(r)
 t=bmesh.new();vs=[[t.verts.new(p) for p in r] for r in rings];m=2*(n+1)
 for a,b in zip(vs,vs[1:]):
  for k in range(m):t.faces.new([a[k],a[(k+1)%m],b[(k+1)%m],b[k]])
 for r in (vs[0],vs[-1]):
  for k in range(n):t.faces.new([r[k],r[k+1],r[m-2-k],r[m-1-k]])
 join(c,t)

for i,color in enumerate([teal,white,'7554a4','c16d34',gold]):
 start('Torso'+str(i))
 loft(dark,[(.275,.15,.1),(.3,.172,.128),(.36,.178,.14)],16)
 if i==1:
  # Bata abierta sobre el pijama, con solapas y fonendoscopio.
  COAT=[(.215,.226,.186),(.235,.232,.192),(.34,.217,.18),(.47,.203,.167),(.56,.19,.156),(.635,.172,.143),(.69,.132,.114),(.722,.085,.08)]
  loft(teal,BODY,16)
  coat(white,COAT,lambda y:.13+.34*max(0,(y-.5)/.22)+.16*max(0,(.42-y)/.2))
  bib('e3ecea',.075,.7,.615,.004)
  for s in [-1,1]:
   flap(ice,[(s*.108,.685),(s*.088,.62),(s*.045,.52)],lambda t:.03*(1.05-t*.65),.009,COAT,.006)
   patch(ice,s*.118,.4,.092,.09,.012,0,COAT)
   strand(dark,[chest(s*.075,.7,.02,COAT),chest(s*.088,.62,.024,COAT),chest(s*.06,.545,.024,COAT),chest(0,.505,.036,COAT)],lambda p:Vector((0,0,1)),.011,.011,4,6,(False,False))
  blob(steel,0,.482,.196,.066,.066,.03,12,2.3)
  row=COAT;bx,by=.118,.566
 elif i==4:
  # Bata de aislamiento: cerrada, larga y atada a la cintura.
  GOWN=[(.19,.222,.18),(.21,.23,.188),(.33,.214,.176),(.455,.19,.156),(.475,.19,.156),(.56,.186,.152),(.635,.168,.138),(.69,.13,.11),(.735,.09,.085)]
  loft(gold,GOWN,18)
  loft('f9c777',[(.445,.194,.16),(.45,.201,.167),(.482,.201,.167),(.487,.194,.16)],18)
  for s in [-1,1]:strand('f9c777',[(.07,.465,.16),(.07+s*.035,.43,.182),(.07+s*.045,.36,.19)],lambda p:Vector((0,.1,1)),.017,.008,3,6,(False,False))
  blob('f9c777',.07,.465,.168,.045,.045,.035,8)
  loft('f9c777',[(.7,.128,.11),(.71,.13,.112),(.735,.098,.092)],18)
  row=None
 else:
  loft(color,BODY,16)
  # Bajo con un dobladillo de otro tono y el escote con la camiseta asomando.
  loft(white,[(.327,.193,.156),(.332,.207,.168),(.35,.213,.173),(.356,.207,.168)],16)
  bib('e3ecea',.085,.7,.605,.004)
  collar(white)
  if i==0:
   for s in [-1,1]:patch(ice,s*.1,.432,.105,.09,.013)
   for s in [-1,1]:patch(color,s*.1,.424,.098,.084,.018)
  elif i==2:
   patch(ice,0,.43,.2,.095,.013);patch(color,0,.422,.192,.088,.018)
   patch(white,.03,.47,.014,.05,.028);patch(gold,.055,.468,.014,.05,.028)
  else:
   # Banda reflectante de limpieza.
   loft(white,[(.468,.187,.151),(.471,.196,.16),(.505,.191,.156),(.508,.183,.147)],16)
   for s in [-1,1]:patch(color,s*.1,.418,.09,.07,.015)
  row=BODY;bx,by=.088,.575
 if row:
  patch(dark,bx,by,.078,.062,.012,.002,row);patch(white,bx,by,.066,.05,.018,.002,row);patch(teal,bx-.014,by,.026,.034,.022,.002,row)
 end()
 start('Brazo'+str(i))
 loft(color,[(.052,.034,.034),(.036,.06,.062),(0,.076,.08),(-.05,.08,.084),(-.105,.081,.085),(-.128,.079,.083)],14,2.3)
 loft(ice if i==1 else mint if i<4 else 'f9c777',[(-.117,.08,.084),(-.121,.087,.091),(-.146,.087,.091),(-.152,.079,.083)],14,2.3)
 end()
for i,skin in enumerate(SKIN+[sky]):
 start('Mano'+str(i))
 loft(skin,[(.03,.05,.052),(-.03,.054,.057),(-.09,.049,.052),(-.115,.046,.048)],12,2.3)
 if i==6:loft('a5e0e3',[(-.02,.055,.058),(-.024,.063,.066),(-.045,.063,.066),(-.05,.055,.058)],12,2.3)
 blob(skin,0,-.16,.012,.112,.135,.13,12,2.7)
 strand(skin,[(0,-.105,.05),(0,-.135,.09),(0,-.178,.098)],lambda p:Vector((0,.3,1)),lambda t:.029*(1-.25*t),.026,3,8)
 if i in (0,1,4):
  loft(dark,[(-.082,.05,.053),(-.085,.058,.061),(-.108,.057,.06),(-.111,.048,.051)],12,2.3)
  blob(ice,0,-.097,.062,.05,.05,.024,10,3)
 end()
# Ojos: óvalos oscuros con el iris asomando por abajo y dos brillos. El color y las pestañas, según la cara.
IRIS=['4f7a63','7a4a26','6a3d22','4c86a0','5c3a24','5f7f98']
for i in range(6):
 start('Ojos'+str(i))
 for a in [-1,1]:
  x=.115*a;z=face(x,0).z;turn=R(a*.3,'Y').to_3x3()
  blob('17232d',x,.016,z+.001,.072,.114,.036,20,2.15,turn)
  blob(IRIS[i],x,-.002,z+.0112,.054,.068,.02,16,2.1,turn)
  blob('0c151c',x,.008,z+.0166,.034,.046,.014,14,2.1,turn)
  blob(white,x-.011,.042,z+.019,.022,.027,.011,12,2)
  blob(white,x+.013,-.014,z+.0195,.0105,.012,.007,8,2)
  if i in (0,3,5):
   for u,v,e in [(.034,.044,.024),(.039,.026,.022)]:strand('17232d',[face(x+a*u*.75,v,.008),face(x+a*(u+e*.5),v+e*.45,.012),face(x+a*(u+e*.95),v+e*1.05,.011)],ahead,leaf(.0056,.3,.6),.005,4,6)
 end()
# Ojos cerrados, para los pacientes que duermen.
start('Parpados')
for s in [-1,1]:strand('3a2a30',[face(s*.072,-.002,.002),face(s*.115,-.024,.003),face(s*.158,-.002,.001)],ahead,lambda t:.006+.004*sin(pi*t),.008,6,8,(False,False))
end()
# Boca abierta: se estira y se encoge al hablar. El origen está en el centro de los labios.
start('Boca')
blob('5a2329',0,0,0,.074,.054,.026,16,2.2)
blob('c96a6c',0,-.012,.0055,.046,.024,.019,12,2.1)
blob(white,0,.0165,.0065,.046,.0115,.015,12,2.8)
end()
start('Pierna')
loft(dark,[(.03,.07,.072),(0,.086,.09),(-.1,.086,.09),(-.19,.09,.094),(-.222,.094,.098),(-.232,.084,.088)],14,2.5)
loft(white,[(-.327,.084,.128,.044),(-.29,.086,.13,.045),(-.255,.081,.116,.036),(-.228,.066,.085,.014),(-.21,.05,.055,0)],16,2.5)
loft(steel,[(-.355,.086,.13,.044),(-.35,.092,.137,.045),(-.325,.092,.137,.045),(-.319,.085,.129,.044)],16,2.5)
end()
start('Mascarilla')
rings=[]
for j in range(9):
 v=j/8;y=-.052-.158*v;r=[]
 for k in range(13):
  u=k/6-1;x=.165*u*(1-.22*v**2);r.append(face(x,y,.006+.034*(1-u**4)*(1-(2*v-1)**6)+.005*cos(v*6*pi)*(1-u**4)))
 for k in range(12,-1,-1):
  u=k/6-1;x=.165*u*(1-.22*v**2);r.append(face(x,y,-.012))
 rings.append(r)
tube(mint,rings,.72)
strand(white,[face(-.15,-.05,.012),face(-.07,-.047,.036),face(0,-.042,.042),face(.07,-.047,.036),face(.15,-.05,.012)],ahead,.008,.007,2,6,(False,False))
for s in [-1,1]:
 for a,b in [(-.068,.02),(-.178,-.085)]:strand(white,[face(s*.15,a,.008),on(s*58,(a+b)*92,.004),on(s*74,(a*.3+b*.7)*190,.004),(s*.312,b,.03)],radial,.007,.006,3,6,(False,False))
end()
start('Lavabo')
B(steel,0,.198,0,.551,.391,.288,.024)
B(ice,0,.194,0,.59,.319,.353,.021)
B(ice,0,.74,-.248,.816,.774,.064,.028)
B(white,0,.432,0,.854,.31,.456,.067)
B(teal,0,.49,.221,.719,.042,.019)
B(ice,0,.592,0,.688,.022,.298,.009)
B(white,0,.6,.192,.832,.063,.078,.028)
for x in [-.375,.375]:B(white,x,.601,0,.092,.063,.422,.024)
pipe(steel,.021,(0,.59,-.193),(0,.795,-.193),(0,.795,.025),(0,.725,.025))
C(dark,0,.605,0,.038,.009)
B(white,.302,.917,-.19,.186,.298,.122,.028)
B(teal,.302,.882,-.12,.125,.11,.029,.009)
end()
start('Gel')
C(steel,0,.43,0,.031,.742);C(teal,0,.041,0,.167,.07,16)
B(white,0,.826,0,.225,.318,.187,.036);B(sky,0,.851,.096,.153,.127,.013);B(teal,0,.716,.117,.157,.038,.065,.01)
end()
start('Carro')
wheels(.24,.16)
B(ice,0,.464,0,.602,.626,.398,.041)
for j in range(4):
 B([gold,teal,sky,white][j],0,.261+j*.136,.208,.548,.123,.044,.014)
 B(steel,0,.29+j*.136,.241,.242,.018,.029)
B(white,0,.797,0,.677,.048,.449,.022)
for i in range(3):B([teal,blue,gold][i],-.195+i*.19,.894,0,.166,.152,.265,.022)
end()
start('Puesto')
B(dark,0,.577,0,.377,.062,.282,.012)
B(steel,0,.736,-.052,.058,.3,.068)
B(dark,0,.862,-.049,.628,.399,.061,.024)
B(blue,0,.862,-.014,.565,.34,.014)
for i in range(6):B(ice,-.076,.745+i*.046,0,.285,.015,.006)
B(sky,.171,.851,0,.13,.257,.006)
B(ice,0,.569,.257,.508,.038,.182,.014)
end()
start('Sillon')
for x in [-.19,.19]:
 for z in [-.188,.188]:B(steel,x,.179,z,.041,.358,.041)
 B(oak,x,.44,0,.067,.067,.514,.019)
B(teal,0,.33,0,.425,.106,.428,.044)
B(teal,0,.548,-.193,.44,.459,.113,.053,R(-.16))
end()
start('Planta')
C('bd6449',0,.159,0,.18,.317,16)
C(wood,0,.325,0,.167,.023)
for j in range(12):
 a=j*2.4;S([teal,'508756','8fac5c'][j%3],.134*cos(a),.505+.084*sin(j*3),.134*sin(a),.143,.515,.095,10,R(-a,'Z')@R(.75,'Y'))
end()
start('Microscopio')
B(white,0,.04,0,.493,.079,.49,.024)
B(white,0,.294,-.138,.139,.452,.143,.031)
B(dark,0,.215,.067,.375,.047,.271,.012)
B(ice,0,.46,.028,.208,.159,.32,.045)
for s in [-1,1]:
 C(dark,.065*s,.597,.12,.038,.224,12,R(-.55))
 C(steel,.05*s,.336,.089,.032,.119)
end()
start('Ambulancia')
B(white,0,.81,-.24,1.43,1.26,2.38,.118)
B(white,0,.52,.954,1.411,.581,1.424,.091)
B(dark,0,.941,1.035,1.349,.591,.702,.082)
B(white,0,1.242,1.005,1.411,.09,.802,.041)
B(steel,0,.274,1.655,1.373,.148,.108,.036)
B(dark,0,.533,1.66,.794,.227,.064,.027)
for j in range(3):B(steel,0,.458+.061*j,1.695,.714,.018,.012)
for a in [-1,1]:
 B(gold,a*.528,.592,1.66,.188,.161,.044,.022)
 B(blue,a*.321,1.493,.742,.306,.121,.156,.036)
 B(red,a*.708,.654,-.12,.032,.141,2.612,.015)
 B(gold,a*.708,.49,-.12,.032,.081,2.612,.015)
 B(red,a*.722,1.056,-.422,.038,.484,.154,.014)
 B(red,a*.722,1.056,-.422,.038,.154,.484,.014)
 for z in [-.887,1.042]:
  C(dark,a*.674,.247,z,.247,.184,16,R(pi/2,'Y'))
  C(ice,a*.675,.247,z,.154,.193,16,R(pi/2,'Y'))
  C(steel,a*.684,.247,z,.091,.204,16,R(pi/2,'Y'))
end()
start('Mesilla')
wheels(.242,.166)
B(ice,0,.375,0,.593,.487,.43,.042)
for j in range(2):
 B(white,0,.266+j*.224,.215,.543,.205,.048,.016)
 B(steel,0,.306+j*.224,.246,.285,.022,.028,.009)
B('d09e74',0,.626,0,.646,.055,.467,.02)
C('99c2d6',-.145,.763,0,.058,.214)
C(blue,-.145,.875,0,.039,.045)
C(white,-.145,.765,0,.059,.074)
B('add6cf',.112,.698,0,.217,.092,.147,.014)
B(white,.112,.756,0,.074,.047,.038,.013,R(.4))
end()
start('Analizador')
B(ice,0,.278,0,.956,.552,.572,.063)
B(white,0,.553,0,.917,.114,.558,.047)
B(dark,-.185,.303,.288,.438,.264,.039,.016)
B(teal,-.185,.305,.311,.381,.219,.009)
for i in range(4):B(mint,-.228,.243+.041*i,.317,.123+.037*i,.011,.007)
for i in range(6):B(steel,.234,.18+.037*i,.284,.227,.014,.017)
C(teal,.311,.483,.289,.032,.033,12,R(pi/2))
end()
start('Bandeja')
B(teal,0,.022,0,.613,.043,.384,.019)
C(white,-.098,.058,0,.144,.035,22)
for j in range(3):S(['e5b05c','9daf42','d55738'][j],-.108+.075*cos(2*j),.098,.059*sin(2*j),.105,.084,.093)
C(white,.174,.124,0,.068,.161,16)
C('67351e',.174,.207,0,.054,.009,16)
end()
# Módulo técnico de cabecera. La cara del panel coincide con la trasera del raíl.
start("Panel")
B('865435',0,1.34,-.086,2.95,2.64,.148,.037)
for j in range(16):
 x=(j-7.5)*.181
 B(['b58056','c9956c','c18d5e','b78054'][j%4],x,1.35,-.014,.17,2.58,.061,.012)
B('255460',0,1.09,.043,2.45,2.06,.089,.055)
B('356f76',0,1.53,.087,2.35,1.044,.021,.014)
B(dark,0,2.19,.137,2.48,.146,.204,.044)
B(glow,0,2.143,.239,2.326,.051,.035,.01)
for a in [-1,1]:
 B(steel,1.098*a,1.085,.127,.063,1.737,.082,.021)
 for y in [.714,1.466,1.781]:B(ice,1.098*a,y,.156,.095,.102,.069,.015)
for j in range(3):
 x=-.752+j*.242
 B(white,x,1.705,.127,.205,.211,.105,.023)
 C(dark,x,1.704,.197,.073,.064,16,R(pi/2))
 C([gold,teal,'6597be'][j],x,1.704,.239,.052,.044,16,R(pi/2))
 pipe([gold,sky,ice][j],.013,(x,1.704,.251),(x,1.547,.32),(x-.053,1.045,.305),(x-.081,.902,.359))
for j in range(4):
 x=.226+j*.196
 B(ice,x,1.694,.132,.178,.218,.088,.022)
 C(white,x,1.701,.183,.072,.036,16,R(pi/2))
 for k in [-1,1]:C(dark,x+k*.029,1.701,.205,.012,.014,8,R(pi/2))
end()
start("Textil")
B(steel,0,2.65,0,.086,.087,1.91,.032)
for j in range(13):
 z=-.852+j*.141
 pipe(steel,.012,(0,2.654,z),(0,2.431,z))
 x=.047*cos(j*pi)
 for y,h,c in [(1.112,1.701,'608f9a' if j%2 else '89b4ba'),(2.013,.111,white),(2.245,.36,'c0d7d4' if j%2 else 'a6c2c1'),(.348,.044,'4e7a88')]:
  B(c,x,y,z,.139 if y!=.348 else .148,h,.198,.052)
end()
start('Lavamanos')
B('416677',0,1.313,-.576,1.816,2.59,.134,.045)
for i in range(5):
 for j in range(5):
  B(['d7e2db','c2dad9','c3d6d3'][(j+2*i)%3],(i-2)*.347,1.079+j*.313,-.494,.339,.302,.044,.009)
B(steel,-.22,1.794,-.435,.889,.991,.1,.041)
B('87aabc',-.22,1.794,-.377,.802,.898,.027,.014)
B(glow,-.22,2.349,-.349,.897,.067,.117,.017)
B(white,.537,2.066,-.337,.388,.427,.291,.052)
B(teal,.537,2.025,-.185,.301,.068,.018)
B(ice,.537,1.848,-.267,.237,.105,.057)
end()
start('Residuos')
B('526877',0,.361,0,.561,.69,.492,.061)
B(gold,0,.716,0,.611,.113,.539,.046)
B(dark,0,.771,0,.362,.024,.106,.011)
B(white,0,.464,.249,.274,.193,.018,.007)
B(gold,0,.452,.261,.161,.065,.012)
B(steel,0,.072,.261,.249,.054,.107,.016)
end()
start('Estacion')
B('335869',0,.6,0,1.386,1.177,.657,.055)
for i in range(3):
 B(ice,0,.241+.32*i,.335,1.325,.298,.05,.021)
 B(dark,0,.305+.32*i,.369,.521,.048,.045,.02)
B(white,0,1.18,0,1.485,.078,.764,.029)
for j in range(3):
 B([teal,blue,clay][j],-.477+j*.316,1.351,0,.296,.256,.412,.035)
 B(white,-.477+j*.316,1.35,.208,.186,.101,.012)
 C(ice,-.477+j*.316,1.49,0,.073,.029)
C(white,.472,1.429,0,.108,.41)
C(teal,.472,1.655,0,.067,.046)
pipe(steel,.022,(.472,1.672,0),(.472,1.759,0),(.421,1.759,.092))
end()
start('Portapapeles')
B('305062',0,0,0,.31,.033,.235,.014)
B('a8d7dc',0,.017,0,.275,.008,.204)
for j in range(4):B(teal,-.024,.022,-.067+j*.041,.193-.017*j,.006,.013)
end()

bpy.ops.export_scene.gltf(filepath=os.path.abspath('../assets/Clinica.glb'),export_format='GLB',export_cameras=False,export_lights=False)
for i,obj in enumerate(bpy.context.scene.objects):
 obj.location=((i%9-4)*3.45,(3-i//9)*3.75,0)
 obj.show_name=True
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Brote.blend'),compress=True)
