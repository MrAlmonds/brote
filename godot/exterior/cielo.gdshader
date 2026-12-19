shader_type spatial;
render_mode unshaded,cull_front,shadows_disabled,fog_disabled,depth_draw_never;
uniform vec3 alto:source_color=vec3(.3,.5,.7);
uniform vec3 bajo:source_color=vec3(.7,.8,.85);
uniform vec3 astro:source_color=vec3(1.,.95,.8);
uniform vec3 hacia=vec3(0.,.5,-1.);
uniform float noche=0.;
uniform float reloj=0.;
varying vec3 d;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void vertex(){d=VERTEX;}
void fragment(){
 vec3 n=normalize(d);
 vec3 c=mix(bajo,alto,pow(smoothstep(-.02,.42,n.y),.8));
 float s=dot(n,normalize(hacia));
 c+=astro*(smoothstep(.99935,.9996,s)*mix(.9,.75,noche)+pow(max(s,0.),mix(90.,420.,noche))*.18);
 vec3 q=n*95.;
 vec3 k=floor(q);
 float e=h(k);
 float punto=smoothstep(.42,.12,length(fract(q)-.5));
 c+=vec3(.85,.92,1.)*step(.965,e)*punto*noche*smoothstep(.03,.3,n.y)*(.55+.45*sin(reloj*1.7+e*900.));
 ALBEDO=c;
}
