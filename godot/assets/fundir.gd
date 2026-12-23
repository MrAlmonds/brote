@tool
extends EditorScenePostImport
# Al importar `Clinica.glb`, cada modelo queda en una sola superficie: una llamada de dibujo en vez de hasta dieciséis.
# El color va en los vértices, con la sombra de los rincones ya calculada, y el alfa dice cómo es el acabado:
#   de .56 a 1 el material (ver materias.gd) · de .2 a .45 trazado de monitor (cuánto a lo ancho) · 0 luz propia
# Los niveles de detalle se calculan sobre el modelo ya fundido, sin fronteras entre colores que los frenen.
# «tramos» guarda qué vértices eran de cada color, para que la calle vista a la gente con otra ropa.
const Materias=preload("res://materias.gd")
const RAYS=48
# Los colores de la piel y del pelo de `fuentes/taller.py`.
const PIEL=["f0b793","c98256","8a4c36","f6c6a4","ad6a48","dba277","d98f70","a9633f","6b3527","e09a7c","8b4c33","bb7f58","e6a583","b9744b","7a412e","ecb594","9b5d3f","cc946a","a85a4a","85432f","4f231c","b5604c","673224","96553c","e9b092"]
const PELO=["4a2f3f","5a3a2a","2c2430","b9562c","2b2632","b3a9a2"]
const MADERAS=["d9a06c","966342","d09e74","b58056","c9956c","c18d5e","b78054","865435"]
const STANDING=["Cama","Ventilador","Lavamanos","Lavabo","Monitor","Bomba","Carro","Mesilla","Estacion","Residuos","Sillon","Planta","Puesto"]
const TRACES=["Monitor","Ventilador"]
const LIGHT=["ffeebe","4cfac3"]

var rays=[]
var finish=[]

func _post_import(scene):
	for k in RAYS:
		# Hemisferio con más rayos hacia la normal, repartidos con la espiral áurea.
		var up=sqrt(1.0-(k+.5)/RAYS)
		var out=sqrt(1.0-up*up)
		rays.append(Vector3(cos(k*2.39996)*out,sin(k*2.39996)*out,up))
	for shader in ["clinica","clinica_doble"]:
		var m=ShaderMaterial.new()
		m.shader=load("res://"+shader+".gdshader")
		finish.append(m)
	for obj in scene.find_children("*","MeshInstance3D",true,false):obj.mesh=weld(obj.mesh,str(obj.name))
	return scene

func weld(mesh,key):
	var verts=PackedVector3Array()
	var norms=PackedVector3Array()
	var flat=PackedColorArray()
	var index=PackedInt32Array()
	var bands=[]
	for s in mesh.get_surface_count():
		var arr=mesh.surface_get_arrays(s)
		var mat=mesh.surface_get_material(s)
		var c=mat.albedo_color
		var hex=c.to_html(false)
		var trace=key in TRACES and hex in ["4cfac3","6ac7cd","f6af43"]
		c.a=0.0 if hex in LIGHT else Materias.alfa(material(key,hex,mat.metallic>.3))
		var own=arr[Mesh.ARRAY_VERTEX]
		bands.append([hex,verts.size(),own.size()])
		for i in arr[Mesh.ARRAY_INDEX]:index.append(verts.size()+i)
		verts.append_array(own)
		norms.append_array(arr[Mesh.ARRAY_NORMAL])
		for v in own:
			# De los colores de los trazados solo se mueve lo que está dentro de la pantalla.
			if trace and key=="Ventilador" and v.z>.05 and v.z<.0885 and v.x<.16 and v.y>.95:c.a=.2+.25*clampf((v.x+.3)/.46,0,1)
			elif trace and key=="Monitor" and v.z>.05 and v.z<.0885 and v.x>-.23 and v.x<.26 and v.y>.8:c.a=.2+.25*clampf((v.x+.277)/.554,0,1)
			elif trace:c.a=0.0 if hex in LIGHT else Materias.alfa(Materias.ESMALTE)
			var painted=c
			# La almohada es blanca como la estructura de la cama: se distingue por dónde está.
			if key=="Cama" and casi(hex,["f6f7ed"]) and v.y>.54 and v.z<-.3 and absf(v.x)<.36:painted.a=Materias.alfa(Materias.TELA)
			flat.append(painted)
	if key.begins_with("Cabeza") or key.begins_with("Paciente"):blush(verts,flat,bands[0],.72 if key.begins_with("Cabeza") else .35)
	var arrays=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=verts
	arrays[Mesh.ARRAY_NORMAL]=norms
	arrays[Mesh.ARRAY_COLOR]=flat
	arrays[Mesh.ARRAY_INDEX]=index
	var draft=ImporterMesh.new()
	draft.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays)
	draft.generate_lods(25.0,0.0,[])
	var lods={}
	for i in draft.get_surface_lod_count(0):lods[draft.get_surface_lod_size(0,i)]=draft.get_surface_lod_indices(0,i)
	arrays[Mesh.ARRAY_COLOR]=corners(verts,norms,flat,index,key)
	# Con tangentes, aunque nadie las mire, los vértices se guardan comprimidos.
	var tangents=PackedFloat32Array()
	for n in norms:
		var t=n.cross(Vector3.UP if absf(n.y)<.9 else Vector3.RIGHT).normalized()
		tangents.append_array([t.x,t.y,t.z,1.0])
	arrays[Mesh.ARRAY_TANGENT]=tangents
	var made=ArrayMesh.new()
	made.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],lods,Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
	made.surface_set_material(0,finish[1 if key=="Manta" else 0])
	# La sombra de una cabeza no necesita todos sus rizos, y la de unos ojos no se ve: menos que dibujar y que descargar.
	if key.begins_with("Cabeza") or key.begins_with("Paciente"):
		var near=lods.keys()
		near.sort()
		var rest={}
		for d in near.slice(1):rest[d]=lods[d]
		made.shadow_mesh=silhouette(verts,lods[near[0]],rest)
	elif not key.begins_with("Ojos"):made.shadow_mesh=silhouette(verts,index,lods)
	made.set_meta("tramos",bands)
	# Los niveles de detalle, a mano: `paseantes.gd` los necesita al rehacer mallas y la web no puede calcularlos.
	made.set_meta("lods",lods)
	made.resource_name=key
	return made

# Los colores del modelo llegan con un punto arriba o abajo respecto a los de `taller.py`.
func casi(hex,list):
	var c=Color(hex)
	for other in list:
		var o=Color(other)
		if maxf(maxf(absf(c.r-o.r),absf(c.g-o.g)),absf(c.b-o.b))<.012:return true
	return false

# De qué es cada color de cada modelo.
func material(key,hex,metallic):
	if metallic:return Materias.METAL
	if key.begins_with("Cabeza") or key.begins_with("Paciente") or key.begins_with("Mano") or key=="Boca" or key=="Parpados":
		if casi(hex,PELO):return Materias.PELO
		if casi(hex,PIEL):return Materias.PIEL
		return Materias.ESMALTE if key=="Boca" else Materias.TELA
	if key.begins_with("Ojos"):return Materias.ESMALTE
	if key.begins_with("Torso") or key.begins_with("Brazo") or key.begins_with("Pijama") or key in ["Manta","Pierna","Mascarilla"]:return Materias.TELA
	if casi(hex,MADERAS):return Materias.MADERA
	if key=="Planta":return Materias.HOJAS if casi(hex,["137a81","508756","8fac5c"]) else Materias.PIEDRA
	if key=="Cama" and casi(hex,["dce8ed"]):return Materias.TELA
	if key=="Sillon" and casi(hex,["137a81","386187","6ac6cc","88cabb"]):return Materias.TELA
	return Materias.ESMALTE

# Rubor en mejillas y punta de las orejas, difuminado sobre la piel (el primer tramo de cada cabeza).
func blush(verts,flat,skin,force):
	for i in range(skin[1],skin[1]+skin[2]):
		var v=verts[i]
		var k=exp(-pow((absf(v.x)-.185)/.058,2)-pow((v.y+.088)/.044,2)) if v.z>0 else 0.0
		k=maxf(k,.5*smoothstep(.3,.335,absf(v.x)))*force
		var c=flat[i]
		flat[i]=Color(minf(1.0,c.r*(1.0+.03*k)),c.g*(1.0-.25*k),c.b*(1.0-.27*k),c.a)

# Solo posiciones y vértices compartidos: lo que hace falta para proyectar sombra.
func silhouette(verts,index,lods):
	var seen={}
	var pos=PackedVector3Array()
	var to=PackedInt32Array()
	for v in verts:
		if not seen.has(v):
			seen[v]=pos.size()
			pos.append(v)
		to.append(seen[v])
	var turn=func(list):
		var out=PackedInt32Array()
		for i in list:out.append(to[i])
		return out
	var arrays=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=pos
	arrays[Mesh.ARRAY_INDEX]=turn.call(index)
	var far={}
	for d in lods:far[d]=turn.call(lods[d])
	var m=ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],far,Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
	return m

# Oscurece los rincones: cuántos rayos que salen de cada vértice chocan cerca con el propio modelo o con el suelo.
func corners(verts,norms,flat,index,key):
	var faces=PackedVector3Array()
	for i in index:faces.append(verts[i])
	var solid=TriangleMesh.new()
	solid.create_from_faces(faces)
	var box=AABB(verts[0],Vector3.ZERO)
	for v in verts:box=box.expand(v)
	var reach=clampf(box.get_longest_axis_size()*.22,.05,.34)
	var floor_here=key in STANDING
	# En las cabezas, menos: la sombra de cada mechón mancharía la frente.
	var force=.55 if key.begins_with("Cabeza") or key.begins_with("Paciente") else .85
	# Se mide un poco hacia dentro de cada cara: en una cara grande, lo que pasa en la esquina no puede teñirla entera.
	var middle=PackedVector3Array()
	middle.resize(verts.size())
	var weight=PackedFloat32Array()
	weight.resize(verts.size())
	for t in range(0,index.size(),3):
		var a=verts[index[t]]
		var b=verts[index[t+1]]
		var d=verts[index[t+2]]
		var area=(b-a).cross(d-a).length()
		for e in 3:
			middle[index[t+e]]+=(a+b+d)/3.0*area
			weight[index[t+e]]+=area
	var out=PackedColorArray()
	var done={}
	for i in verts.size():
		var c=flat[i]
		if c.a<.5:
			out.append(c)
			continue
		var n=norms[i].normalized()
		var id=[Vector3i((verts[i]*4000).round()),Vector3i((n*60).round()),c]
		if not done.has(id):
			var side=n.cross(Vector3.UP if absf(n.y)<.9 else Vector3.RIGHT).normalized()
			var frame=Basis(side,n.cross(side),n)
			var inward=(middle[i]/weight[i]-verts[i]).slide(n)*.4 if weight[i]>0 else Vector3.ZERO
			var from=verts[i]+inward+n*.003
			var dark=0.0
			for r in rays:
				var way=frame*r
				var hit=solid.intersect_segment(from,from+way*reach)
				if not hit.is_empty():
					# Una cara vista por detrás no tapa: las piezas se encajan unas en otras y el punto ha caído dentro.
					if norms[index[hit.face_index*3]].dot(way)<0:dark+=1.0-.7*from.distance_to(hit.position)/reach
				elif floor_here and way.y<0 and from.y+way.y*reach<box.position.y:dark+=.45
			# En las caras grandes el degradado de esquina a esquina canta: ahí se nota menos.
			done[id]=dark/RAYS*force*clampf(reach*.55/maxf(inward.length(),.0001),.35,1)
		var k=clampf(1.0-done[id],0,1)
		# La sombra tira a frío, como el resto de la planta. Los colores se quedan en sRGB: así los pinta este renderizador.
		out.append(Color(c.r*pow(k,.95),c.g*pow(k,.85),c.b*pow(k,.76),c.a))
	return out
