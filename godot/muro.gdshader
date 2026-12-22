shader_type spatial;
// Paredes del recorrido: zócalo, friso del color de la planta, pasamanos pintado y revoque claro hasta el techo.
#include "res://andar.gdshaderinc"
uniform vec3 friso:source_color=vec3(.6,.7,.75);
uniform vec3 zocalo:source_color=vec3(.36,.5,.54);
uniform vec3 listel:source_color=vec3(.07,.47,.51);
varying vec3 world_p;
varying vec3 world_n;
void vertex(){
	world_p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	world_n=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	vec3 n=normalize(world_n);
	float y=world_p.y;
	float s=clamp(fwidth(y)*.7,.002,.06);
	vec3 c=COLOR.rgb;
	if(abs(n.y)<.5){
		c=mix(friso,c,smoothstep(1.12-s,1.12+s,y));
		c=mix(c,listel,smoothstep(1.07-s,1.07+s,y)*smoothstep(1.13+s,1.13-s,y));
		c=mix(zocalo,c,smoothstep(.15-s,.15+s,y));
		// Juntas del revestimiento del friso, cada media casilla.
		float a=abs(n.x)>.5?world_p.z:world_p.x;
		float f=fwidth(a)*.8+.002;
		float junta=smoothstep(.008+f,0.,abs(fract(a/1.15)-.5)*1.15)*clamp(.01/f,0.,1.);
		c*=1.-.16*junta*step(.15,y)*step(y,1.07);
	}
	ALBEDO=c;
	ROUGHNESS=.8;
	EMISSION=interior(c,world_p,n,normalize(CAMERA_POSITION_WORLD-world_p));
}
