shader_type spatial;
// A oscuras con la linterna UV: un velo delante de la cámara que multiplica lo ya dibujado. Dentro del haz queda violeta;
// fuera, casi negro. `campo` es la tangente de medio encuadre (ancho, alto), para que el haz abra lo mismo en cualquier
// pantalla, y `mira`, hacia dónde apunta: el centro del hueco que dejan los paneles, no el de la ventana.
render_mode unshaded,blend_mul,depth_test_disabled,depth_draw_never,cull_disabled,fog_disabled,shadows_disabled;
uniform float fuerza=0.;
uniform vec2 campo=vec2(1.);
uniform vec2 mira=vec2(0.);
uniform float haz=.35;
void vertex(){
	POSITION=vec4(VERTEX.xy*2.,1.,1.);
}
void fragment(){
	// En pantalla la vertical crece hacia abajo; en `mira`, hacia arriba.
	vec3 p=vec3((SCREEN_UV-.5)*vec2(2.,-2.)*campo,1.);
	vec3 m=vec3(mira,1.);
	float d=length(cross(p,m))/max(dot(p,m),.001)/haz;
	// Un centro vivo, el borde de la lente y un resto de luz que rebota por la sala.
	float centro=smoothstep(1.15,.2,d);
	float aro=smoothstep(.2,.0,abs(d-1.02))*.14;
	float rebote=.12+.13*smoothstep(3.4,.8,d);
	vec3 uv=mix(vec3(.2,.15,.5),vec3(.6,.44,.98),centro*centro);
	vec3 luz=vec3(.5,.5,1.)*rebote+uv*(centro+aro);
	ALBEDO=mix(vec3(1.),min(luz,vec3(1.)),fuerza);
}
