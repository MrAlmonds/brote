shader_type spatial;
varying vec3 world_p;
void vertex(){
 world_p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
float grain(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
void fragment(){
 vec2 uv=world_p.xz/1.15;
 vec2 grid=abs(fract(uv)-.5);
 float blur=clamp(length(fwidth(uv)),.001,.25);
 float seam=smoothstep(.494-blur,.5,max(grid.x,grid.y))*.009/(blur+.009);
 float terrazzo=grain(floor(world_p.xz*82.));
 float tile=grain(floor(uv));
 float sheen=smoothstep(.72,1.,cos(world_p.x*2.73182+world_p.z*.66))*exp(-.3*abs(world_p.z-4.));
 vec3 base=COLOR.rgb;
 if(abs(world_p.y)<.015){
  base*=.98+.043*tile-.15*seam+.115*(terrazzo-.5)*max(0.,1.-blur*17.)+.077*sheen;
 }
 ALBEDO=base;
 ROUGHNESS=.62;
}
