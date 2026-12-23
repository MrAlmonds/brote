shader_type spatial;
// Piezas del exterior: color por vértice o por instancia. El alfa marca lo que luce de noche (0 = luz propia).
uniform float noche=0.;
uniform float reloj=0.;
uniform float viento=0.;
uniform float facetas=0.;
// Desde una planta: dónde queda la calle, a qué escala, y la bruma que separa lo que está muy abajo.
uniform float suelo=0.;
uniform float escala=1.;
uniform float dentro=0.;
uniform vec3 bruma:source_color=vec3(.76,.89,.95);
#include "res://materia.gdshaderinc"
varying vec3 w;
varying vec3 wm;
varying vec3 wn;
varying vec3 obj;
varying flat float tipo;
void vertex(){
 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 wm=w;
 wn=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 obj=VERTEX*vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz))/escala;
 // Las piezas sueltas lo traen en sus datos; las mallas fundidas (gente, coches), en la segunda coordenada.
 tipo=INSTANCE_CUSTOM.r+UV2.x;
 w.y=(w.y-suelo)/escala;
 float soplo=sin(reloj*1.3+w.x*.31+w.z*.23)+.5*sin(reloj*2.7+w.z*.9);
 VERTEX+=(inverse(mat3(MODEL_MATRIX))*vec3(soplo,0.,soplo*.4))*viento*max(0.,w.y-.5)*.018;
}
void fragment(){
 if(facetas>.5)NORMAL=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)))*(FRONT_FACING?1.:-1.);
 vec3 c=pow(COLOR.rgb,vec3(2.2));
 float luz=1.-COLOR.a;
 c*=mix(.8,1.,smoothstep(-.05,.9,w.y))*mix(1.,1.07,smoothstep(0.,9.,w.y));
 // La luz de una planta es más cenital que la de la calle: se compensa para que los colores sean los mismos.
 c=mix(c,mix(vec3(dot(c,vec3(.3,.55,.15))),c,.86)*mix(1.27,1.0,noche),dentro);
 float rough=.86;
 float metal=0.;
 vec3 reflejo=vec3(0.);
 if(COLOR.a>.98||tipo>.5){
  // En lo que se mueve el dibujo va con la pieza; en el resto, con el suelo (así no se repite).
  vec3 p=UV2.y>.5?obj:vec3(wm.x,(wm.y-suelo),wm.z)/escala;
  vec3 mira=normalize(CAMERA_POSITION_WORLD-wm);
  materia(int(tipo+.5),c,rough,metal,reflejo,p,facetas>.5?normalize((INV_VIEW_MATRIX*vec4(NORMAL,0.)).xyz):normalize(wn),mira,1.-.7*noche);
 }
 float lejos=dentro*clamp((-w.y*escala-suelo)/42.,0.,.3);
 ALBEDO=mix(c,bruma*mix(.9,.5,noche),lejos);
 EMISSION=c*luz*mix(.25,1.15,noche)+reflejo*(1.-lejos);
 ROUGHNESS=rough;
 METALLIC=metal;
 SPECULAR=.3;
}
