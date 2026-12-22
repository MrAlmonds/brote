shader_type spatial;
// Paredes del recorrido: zócalo, friso del color de la planta, pasamanos pintado y revoque claro hasta el techo.
// En las habitaciones, sobre el friso, un mural de colinas del mismo color.
#include "res://andar.gdshaderinc"
#include "res://maqueta.gdshaderinc"
uniform vec3 friso:source_color=vec3(.6,.7,.75);
uniform vec3 zocalo:source_color=vec3(.36,.5,.54);
uniform vec3 listel:source_color=vec3(.07,.47,.51);
uniform vec3 mural:source_color=vec3(.75,.85,.85);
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
	// En la vista de planta los muros también se ven por fuera: ahí son fachada.
	bool fuera=andar<.5&&((n.z<-.5&&world_p.z<CASILLA*.5)||(n.x<-.5&&world_p.x<CASILLA*.5));
	if(fuera)c=mix(c,listel,smoothstep(.6-s,.6+s,y)*smoothstep(.72+s,.72-s,y));
	else if(abs(n.y)<.5){
		// Colinas en tres planos. `x+z` hace que sigan de una pared a la otra sin salto en las esquinas.
		// En las esquinas el punto cae en la casilla del muro: se mira también un poco a cada lado.
		vec2 aqui=world_p.xz+n.xz*1.4;
		vec2 lado=abs(n.zx)*1.1;
		if(texelFetch(luz,ivec2(aqui/CASILLA),0).a+texelFetch(luz,ivec2((aqui+lado)/CASILLA),0).a+texelFetch(luz,ivec2((aqui-lado)/CASILLA),0).a>.5){
			float l=world_p.x+world_p.z;
			float lejos=2.02+.2*sin(l*.62+1.)+.09*sin(l*1.37);
			float medio=1.74+.2*sin(l*.83+3.1)+.06*sin(l*1.9+.7);
			float cerca=1.42+.15*sin(l*1.05+5.2)+.05*sin(l*2.3);
			c=mix(c,mix(c,mural,.26),smoothstep(lejos+s,lejos-s,y));
			c=mix(c,mix(COLOR.rgb,mural,.5),smoothstep(medio+s,medio-s,y));
			c=mix(c,mix(COLOR.rgb,mural,.78),smoothstep(cerca+s,cerca-s,y));
		}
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
	if(andar>.5)EMISSION=interior(c,world_p,n,normalize(CAMERA_POSITION_WORLD-world_p));
	else{
		vec3 luce=luz_maqueta(c,world_p,n);
		ALBEDO=c;
		EMISSION=luce;
	}
}
