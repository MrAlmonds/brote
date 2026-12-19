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
wheels(.17,.142)
B(ice,0,.14,0,.413,.055,.359,.025)
B(steel,0,.412,0,.132,.516,.144,.023)
B(white,0,.678,0,.53,.285,.394,.033)
B(teal,0,.68,.197,.47,.168,.026)
for i in range(3):C(ice,-.144+i*.14,.686,.23,.043,.063,12,R(pi/2))
monitor(1.023)
for i in range(2):pipe([sky,ice][i],.021,(-.144+i*.14,.68,.25),(-.17+i*.14,.46,.34),(-.29,.43+i*.08,.37),(-.41,.655+i*.046,.24),(-.417,.8,.147))
end()
for i,skin in enumerate(['edbb93','c78058','884932','f4cbaa','aa6444','d8a277']):
 hair=['382630','3a2920','241d24','ad5938','241924','92857b'][i]
 start('Pijama'+str(i))
 B('7095bb',0,.648,-.173,.429,.151,.323,.063)
 for a in [-1,1]:
  B('82a4c7',.224*a,.675,-.191,.124,.136,.203,.053)
  pipe(white,.009,(.116*a,.731,-.265),(0,.737,-.182))
  S(skin,.225*a,.757,-.083,.097,.088,.225,16,R(-.22))
  S(skin,.211*a,.781,.019,.106,.066,.102)
  S(skin,.169*a,.779,.012,.044,.042,.063)
 S(white,.225,.77,-.051,.109,.094,.035)
 end()
 for sick in [False,True]:
  start(('Paciente' if sick else 'Cabeza')+str(i))
  S(skin,0,0,0,.54,.548,.515,24)
  for s in [-1,1]:
   S(skin,.256*s,-.033,0,.074,.121,.07)
   x=.107*s
   if sick:pipe(hair,.009,(x-.045,-.017,.223),(x,-.029,.242),(x+.045,-.017,.223))
   pipe(hair,.011,(x-.045,.062,.226),(x,.078,.232),(x+.045,.062,.216))
   S('cf8068',s*.151,-.087,.196,.057,.024,.016,10)
   if i in (1,5) and not sick:
    pipe(dark,.008,*[(x+.084*cos(k*pi/9),-.014+.078*sin(k*pi/9),.259) for k in range(19)])
    pipe(dark,.008,(s*.186,0,.251),(s*.261,.021,0))
  if i in (1,5) and not sick:pipe(dark,.008,(-.025,.004,.26),(.025,.004,.26))
  S(skin,0,-.061,.246,.046,.039,.037)
  pipe('763c38',.007,(-.05,-.115,.23),(0,-.13,.226),(.05,-.115,.23))
  S(hair,0,.078,-.061,.561,.48,.485,22)
  S(hair,0,.175,.012,.539,.282,.47,22)
  for s in [-1,1]:S(hair,.236*s,.088,.034,.079,.257,.219)
  for j in range(5):
   x=(j-2)*.083
   S(hair,x,.171+.022*sin(j*2+i),.178-abs(x)*.32,.154,.165,.132,12,R(.37,'Y'))
  if i in (0,3) and not sick:S(hair,0,.241,-.185,.253,.241,.234)
  if i==2:
   for j in range(12):S(hair,.215*cos(j*pi/6),.164,.202*sin(j*pi/6),.155,.187,.153,12)
  if i in [0,1,3,5]:
   for k in range(8):
    a=-.8+k*.219
    S(hair,.208*sin(a),.187+.037*cos(a),.17*cos(a),.118,.119,.109,12,R(.42,'Y'))
  if i==4 and not sick:
   S(teal,0,.195,0,.615,.318,.568,20)
   B(mint,0,.133,.227,.332,.062,.086,.029)
  end()
for i,color in enumerate([teal,white,'7554a4','c16d34',gold]):
 start('Torso'+str(i))
 B(color,0,.537,0,.371,.392,.262,.111)
 B(color,0,.396,0,.394,.122,.281,.038)
 for s in [-1,1]:
  pipe(ice if i==1 else white,.011,(s*.086,.715,.094),(0,.627,.14))
  B(color,s*.107,.463,.137,.129,.083,.013,.005)
  B(ice,s*.107,.499,.145,.116,.01,.004)
 B(dark,.087,.58,.145,.108,.073,.011,.004)
 B(white,.089,.581,.152,.096,.061,.009)
 B(teal,.108,.58,.159,.036,.049,.004)
 if i==1:
  for s in [-1,1]:pipe(dark,.011,(s*.134,.699,.103),(s*.124,.558,.17),(s*.056,.517,.181),(0,.492,.178))
  C(steel,0,.47,.179,.038,.023,12,R(pi/2))
 end()
 start('Brazo'+str(i))
 S(color,0,-.061,0,.156,.207,.185)
 B(ice if i==1 else mint,0,-.128,0,.126,.024,.152,.01)
 end()
for i,skin in enumerate(['edbb93','c78058','884932','f4cbaa','aa6444','d8a277',sky]):
 start('Mano'+str(i))
 S(skin,0,-.064,.009,.118,.218,.124)
 S(skin,0,-.181,.026,.126,.142,.144)
 S(skin,0,-.155,.083,.061,.092,.057)
 if i in (0,1,4):
  C(dark,0,-.102,.015,.066,.032)
  C(ice,0,-.103,.079,.03,.021,12,R(pi/2))
 end()
start('Ojos')
for a in [-1,1]:
 x=.107*a
 S(white,x,0,.226,.103,.119,.047)
 S('603828',x,.002,.245,.085,.103,.034)
 S(black,x,.009,.253,.066,.086,.029)
 S(white,x-.013,.03,.269,.026,.026,.014,8)
 S(white,x+.017,-.015,.269,.011,.011,.009,8)
end()
start('Pierna')
B(dark,0,-.151,0,.16,.317,.183,.058)
B(white,0,-.292,.038,.171,.123,.257,.05)
B(steel,0,-.336,.04,.176,.039,.26,.018)
end()
start('Mascarilla')
B(mint,0,-.107,.23,.321,.156,.071,.032)
for j in range(3):B(white,0,-.066-.035*j,.267,.27,.005,.006)
for s in [-1,1]:pipe(white,.006,(s*.14,-.066,.232),(s*.268,-.035,.037),(s*.142,-.164,.217))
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
