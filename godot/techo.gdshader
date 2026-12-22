shader_type spatial;
// Falso techo de placas con sus luminarias empotradas.
#include "res://andar.gdshaderinc"
varying vec3 world_p;
void vertex(){world_p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}
void fragment(){
	vec2 uv=world_p.xz/.575;
	vec2 m=abs(fract(uv)-.5);
	vec2 f=fwidth(uv);
	float ancho=max(f.x,f.y);
	float junta=smoothstep(.478-ancho,.492,max(m.x,m.y))*clamp(.03/(ancho+.01),0.,1.);
	float placa=fract(sin(dot(floor(uv),vec2(12.9898,78.233)))*43758.5453);
	vec3 c=vec3(.93,.94,.925)*(.985+.02*placa)*(1.-.17*junta);
	vec2 celda=floor(world_p.xz/CASILLA);
	ivec2 t=ivec2(celda);
	ivec2 lados=textureSize(luz,0);
	float hay=t.x>=0&&t.y>=0&&t.x<lados.x&&t.y<lados.y-2?texelFetch(luz,t,0).b:0.;
	vec2 d=abs(world_p.xz-(celda+vec2(.5,.625))*CASILLA)-vec2(.575,.2875);
	float borde=max(d.x,d.y);
	float s=fwidth(borde)+.002;
	float foco=hay*smoothstep(s,-s,borde+.035);
	float marco=hay*smoothstep(s,-s,borde)*(1.-foco);
	// Resplandor sobre las placas de alrededor.
	float halo=hay*exp(-max(borde,0.)*3.4)*.16;
	vec3 n=vec3(0.,-1.,0.);
	vec3 ojo=normalize(CAMERA_POSITION_WORLD-world_p);
	c=mix(c,vec3(.74,.78,.79),marco);
	ALBEDO=c*(1.-foco);
	ROUGHNESS=1.;
	SPECULAR=0.;
	vec3 lampara=mix(vec3(.93,.96,1.),vec3(1.,.985,.95),dia);
	EMISSION=mix(interior(c,world_p,n,ojo)+c*halo,lampara*1.2,foco);
}
