extends RefCounted
# Qué material es cada color de lo que se monta por código (cajas, cilindros y esferas). Lo que no está en la lista va
# pintado. El número viaja en el alfa del color (1 - número * .04), que es lo que lee `materia.gdshaderinc`.
enum {PINTADO,MADERA,TELA,METAL,ESMALTE,PIEL,PELO,PIEDRA,CESPED,ASFALTO,HOJAS,TIERRA}
const COLORES={
	MADERA:["cb925c","d9b48a","c59e75","c48f5e","cd9a69","bd8856","d9a96a","c99a62","a87b48","ab6945","805e44","b97b4c","ab6945","a8703f","d9a672","b58056","c98f5a","8b543e","d9a05c","ddb07e","7f654e","8a6a50","6b4d3c"],
	TELA:["9ccfcd","bfe2de","8fd0d6","9fd3cf","e8a0c0","d99746"],
	METAL:["a9b7bd","8fa0a8","b7c4c8","9aa9ae","abbcc2","b9c6cb","d3d6da","8d93a1","aab4ba","6f7a86"],
	ESMALTE:["f4f3e8","fdfdfe","f7f6fd","fbfaf6","f6f7ee","284052","132c3b","117983","0c5f66","2e4759","1b2a36","c9413d","df5a48","f4f8f8"],
	PIEDRA:["dedbe0","ebe7e2","c2c0c8","cbc8d0","cfc9d2","b9b3c6","c9c5cf","d8d8d2","e4e0e4","b4b9bb","d4cfd6","e2dee2","b5b1c2"],
	CESPED:["83b98e","74ad84","6c9b6a"],
	ASFALTO:["4c5361","5a6170"],
	HOJAS:["4f9377","5a9d7e","5fa583","6da677","6cae86","79bb8d","8abf7c","a5cf86","3f7f72","4c9080","5fa48d","e08a4a","ee9f55","f6b76c","508756","8fac5c"],
	TIERRA:["a58a70","8f7059","a5856a","bb9c7e","b59a80","94785f","c4ad95","a9a3bd","8f8ba0"],
}
static var tabla={}
static func de(hex:String)->int:
	if tabla.is_empty():
		for k in COLORES:
			for c in COLORES[k]:tabla[c]=k
	return tabla.get(hex.substr(0,6).to_lower(),PINTADO)
static func alfa(k:int)->float:
	return 1.0-k*.04

# Los vértices de una malla. Pedírselos al motor es leerlos de la tarjeta gráfica, y en la web eso para todo cada vez:
# se leen una vez y se quedan apuntados en la propia malla. Quien vaya a cambiarlos, que los duplique antes.
static func vertices(mesh,surface=0):
	var key="vertices"+str(surface)
	if not mesh.has_meta(key):mesh.set_meta(key,mesh.surface_get_arrays(surface))
	return mesh.get_meta(key)
