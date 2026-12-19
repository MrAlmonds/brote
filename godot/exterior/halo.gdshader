shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
// Charcos de luz en el suelo y resplandor de las farolas, sin gastar luces reales.
uniform float noche=0.;
uniform float cartel=0.;
void vertex(){
 if(cartel>.5){
  mat4 m=mat4(INV_VIEW_MATRIX[0],INV_VIEW_MATRIX[1],INV_VIEW_MATRIX[2],MODEL_MATRIX[3]);
  MODELVIEW_MATRIX=VIEW_MATRIX*m*mat4(vec4(length(MODEL_MATRIX[0].xyz),0.,0.,0.),vec4(0.,length(MODEL_MATRIX[1].xyz),0.,0.),vec4(0.,0.,1.,0.),vec4(0.,0.,0.,1.));
 }
}
void fragment(){
 float r=length(UV-.5)*2.;
 float f=pow(clamp(1.-r,0.,1.),cartel>.5?2.6:1.6);
 ALBEDO=pow(COLOR.rgb,vec3(2.2))*f*noche*COLOR.a;
}
