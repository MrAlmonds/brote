shader_type spatial;
// Piezas montadas por código: color por instancia. Con alfa 0 lucen por sí mismas.
#include "res://andar.gdshaderinc"
#include "res://maqueta.gdshaderinc"
uniform vec3 tinte=vec3(1.);
varying vec3 world_p;
varying vec3 world_n;
void vertex(){
	world_p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	world_n=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
float grain(vec2 p){
	vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
	q+=dot(q,q.yzx+33.33);
	return fract((q.x+q.y)*q.z);
}
void fragment(){
	vec2 uv=world_p.xz/1.15;
	vec2 grid=abs(fract(uv)-.5);
	float blur=clamp(length(fwidth(uv)),.001,.25);
	vec3 base=COLOR.rgb*tinte;
	bool suelo=abs(world_p.y)<.015;
	if(suelo){
		float seam=smoothstep(.494-blur,.5,max(grid.x,grid.y))*.009/(blur+.009);
		float terrazzo=grain(floor(world_p.xz*82.));
		float tile=grain(floor(uv));
		float sheen=smoothstep(.72,1.,cos(world_p.x*2.73182+world_p.z*.66))*exp(-.3*abs(world_p.z-4.))*(1.-andar);
		base*=.98+.043*tile-.15*seam+.115*(terrazzo-.5)*max(0.,1.-blur*17.)+.077*sheen;
	}
	vec3 luce=vec3(0.);
	if(andar<.5&&COLOR.a>=.5)luce=luz_maqueta(base,world_p,normalize(world_n));
	ALBEDO=base;
	ROUGHNESS=.62;
	if(COLOR.a<.5)EMISSION=base*.9;
	else if(andar>.5){
		vec3 ojo=normalize(CAMERA_POSITION_WORLD-world_p);
		vec3 n=normalize(world_n);
		EMISSION=interior(base,world_p,n,ojo);
		// Lo que refleja se suma en la parte que aún no brilla: así ni los reflejos queman el suelo.
		if(suelo)EMISSION+=brillo(world_p,-ojo)*max(vec3(0.),1.06-base*(claridad(world_p,n,ojo)+.2));
	}
	else EMISSION=luce;
}
