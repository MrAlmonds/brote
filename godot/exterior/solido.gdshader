shader_type spatial;
// Piezas del exterior: color por vértice o por instancia. El alfa marca lo que luce de noche (0 = luz propia).
uniform float noche=0.;
uniform float reloj=0.;
uniform float viento=0.;
uniform float facetas=0.;
varying vec3 w;
void vertex(){
 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 float soplo=sin(reloj*1.3+w.x*.31+w.z*.23)+.5*sin(reloj*2.7+w.z*.9);
 VERTEX+=(inverse(mat3(MODEL_MATRIX))*vec3(soplo,0.,soplo*.4))*viento*max(0.,w.y-.5)*.018;
}
void fragment(){
 if(facetas>.5)NORMAL=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)))*(FRONT_FACING?1.:-1.);
 vec3 c=pow(COLOR.rgb,vec3(2.2));
 float luz=1.-COLOR.a;
 ALBEDO=c*mix(.8,1.,smoothstep(-.05,.9,w.y))*mix(1.,1.07,smoothstep(0.,9.,w.y));
 EMISSION=c*luz*mix(.25,1.15,noche);
 ROUGHNESS=.86;
 SPECULAR=.25;
}
