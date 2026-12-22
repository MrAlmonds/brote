shader_type spatial;
// Rótulos, carteles y cuadros: todos en una lámina que dibuja la web; cada uno sabe qué trozo le toca.
#include "res://andar.gdshaderinc"
#include "res://maqueta.gdshaderinc"
uniform sampler2D lamina:filter_linear_mipmap_anisotropic,repeat_disable;
varying vec2 trozo;
varying vec3 world_p;
varying vec3 world_n;
void vertex(){
	trozo=INSTANCE_CUSTOM.xy+UV*INSTANCE_CUSTOM.zw;
	world_p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	world_n=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	vec4 t=texture(lamina,trozo);
	if(t.a<.5)discard;
	vec3 c=t.rgb;
	ROUGHNESS=.7;
	if(andar>.5)EMISSION=interior(c,world_p,normalize(world_n),normalize(CAMERA_POSITION_WORLD-world_p));
	else EMISSION=luz_maqueta(c,world_p,normalize(world_n));
	ALBEDO=c;
}
