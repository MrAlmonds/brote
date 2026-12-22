shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never,cull_back,shadows_disabled,fog_disabled;
// Banda de luz sobre la planta de la misión elegida en el menú: más viva en los bordes y con un pulso lento.
uniform float reloj=0.;
uniform float noche=0.;
varying float alto;
void vertex(){alto=VERTEX.y;}
void fragment(){
 float borde=smoothstep(.62,.84,abs(alto));
 float pulso=.5+.5*sin(reloj*1.6);
 ALBEDO=mix(vec3(1.,.62,.2),vec3(1.,.8,.45),noche);
 ALPHA=mix(.13,.95,borde)*(.72+.28*pulso);
}
