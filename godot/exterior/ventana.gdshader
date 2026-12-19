shader_type spatial;
render_mode unshaded;
// Cristales: de día reflejan el cielo (o dejan ver luz cálida); de noche se encienden según la hora.
uniform float noche=0.;
uniform float ocupadas=.6;
uniform vec3 cielo:source_color=vec3(.36,.51,.59);
varying vec4 dato;
void vertex(){dato=INSTANCE_CUSTOM;}
void fragment(){
 float on=step(dato.x,ocupadas);
 vec3 calida=mix(vec3(.93,.68,.36),vec3(.98,.84,.58),dato.y);
 if(dato.y<.12)calida=vec3(.55,.78,.86);
 vec3 apagada=mix(cielo*mix(.55,.95,UV.y<.5?1.:.35),vec3(.018,.034,.066),noche);
 vec3 dia=mix(apagada,vec3(.84,.70,.44),on*.85);
 ALBEDO=mix(dia,mix(apagada,calida*(1.08-.35*UV.y),on),noche);
}
