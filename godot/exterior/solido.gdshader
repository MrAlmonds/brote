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
varying vec3 w;
void vertex(){
 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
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
 float lejos=dentro*clamp((-w.y*escala-suelo)/42.,0.,.3);
 ALBEDO=mix(c,bruma*mix(.9,.5,noche),lejos);
 EMISSION=c*luz*mix(.25,1.15,noche);
 ROUGHNESS=.86;
 SPECULAR=.25;
}
