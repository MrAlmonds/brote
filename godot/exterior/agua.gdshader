shader_type spatial;
// Chorros de la fuente: cada gota sigue su parábola en la tarjeta gráfica.
uniform float reloj=0.;
uniform float noche=0.;
varying float vida;
void vertex(){
 vida=fract(INSTANCE_CUSTOM.y+reloj*.72);
 float a=INSTANCE_CUSTOM.x*6.28318;
 float r=INSTANCE_CUSTOM.z*vida;
 float y=INSTANCE_CUSTOM.w*vida*(1.-vida)*4.-vida*.95;
 VERTEX=VERTEX*mix(1.,.62,vida)+vec3(cos(a)*r,y,sin(a)*r);
}
void fragment(){
 ALBEDO=vec3(.62,.84,.92);
 EMISSION=mix(vec3(.12,.2,.23),vec3(.22,.48,.56),noche);
 ROUGHNESS=.2;
}
