// Modelos de la planta: color por vértice (con la sombra de los rincones) y acabado en el alfa (ver assets/fundir.gd).
#include "res://andar.gdshaderinc"
#include "res://maqueta.gdshaderinc"
uniform float barrido=.24;
#include "res://materia.gdshaderinc"
varying vec3 local_p;
varying vec3 world_p;
varying vec3 world_n;
varying float ancho;
varying float fase;
void vertex(){
	world_p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	world_n=normalize(MODEL_NORMAL_MATRIX*NORMAL);
	ancho=(COLOR.a-.2)*4.;
	// El dibujo del material va con la pieza, a su tamaño real.
	local_p=VERTEX*vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
	// Cada monitor lleva su propio compás, según dónde esté.
	fase=fract(MODEL_MATRIX[3].x*.173+MODEL_MATRIX[3].z*.291);
}
void fragment(){
	vec3 c=COLOR.rgb;
	float a=COLOR.a;
	vec3 n=normalize(world_n);
	vec3 ojo=normalize(CAMERA_POSITION_WORLD-world_p);
	float rough=.49;
	float metal=0.;
	vec3 reflejo=vec3(0.);
	if(a>=.5)materia(clase(a),c,rough,metal,reflejo,local_p,n,ojo,1.-.65*nocturno*(1.-andar));
	ROUGHNESS=rough;
	METALLIC=metal;
	vec3 luce=vec3(0.);
	if(andar<.5&&a>=.5)luce=luz_maqueta(c,world_p,n);
	ALBEDO=c;
	if(a<.1)EMISSION=c*1.35;
	else if(a<.5){
		// Trazado: una línea recorre la pantalla y deja la curva apagándose detrás, como en un monitor de verdad.
		float detras=fract(fract(TIME*barrido+fase)-ancho);
		float k=barrido>0.?(detras>.94?0.:1.-.8*detras):1.;
		ALBEDO=mix(vec3(.016,.075,.137),c,k);
		EMISSION=c*k*.75;
	}
	else if(andar>.5)EMISSION=interior(c,world_p,n,ojo)+reflejo;
	else EMISSION=luce+reflejo;
}
