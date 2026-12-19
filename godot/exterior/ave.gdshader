shader_type spatial;
render_mode cull_disabled;
uniform float reloj=0.;
void vertex(){
 float a=sin(reloj*11.+INSTANCE_CUSTOM.x*20.)*.5+.18;
 VERTEX.y+=abs(VERTEX.x)*a*1.5;
}
void fragment(){ALBEDO=vec3(.06,.08,.12);ROUGHNESS=1.;}
