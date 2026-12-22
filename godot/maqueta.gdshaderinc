// Luz de la planta vista desde arriba. Sale de una sola imagen del plano (`mapa`, que prepara planta.gd al montarla):
//   r rincones, oscuros junto a las paredes · g lámparas que se quedan encendidas de noche · b sol que entra de día
// Así no cuesta luces ni sombras: una lectura de textura por píxel, también en el móvil.
uniform float maqueta=0.;
uniform float nocturno=0.;
uniform vec2 extension=vec2(73.6,29.9);
uniform sampler2D mapa:filter_linear,repeat_disable;

// Cambia el color `c` por el que toca en ese sitio y devuelve lo que además luce.
vec3 luz_maqueta(inout vec3 c,vec3 p,vec3 n){
	vec2 q=(p.xz+n.xz*.16)/extension;
	if(maqueta<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.||p.y<-.12)return vec3(0.);
	vec3 m=texture(mapa,q).rgb;
	float plano=clamp(n.y,0.,1.);
	// Algo más de color: la luz de ambiente lo lava.
	c=max(vec3(0.),mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.14));
	// En el suelo pesan los rincones; en lo vertical, lo cerca que está del suelo.
	float bajo=1.-smoothstep(.05,1.1,p.y);
	c*=mix(mix(.62,1.,smoothstep(0.,1.,p.y+.05)),mix(1.,smoothstep(-.35,1.,m.r),bajo),plano);
	// La luz tiñe además de iluminar: sobre un suelo azul, el sol y las lámparas siguen siendo cálidos.
	vec3 tono=mix(c,vec3(dot(c,vec3(.33))),.45);
	vec3 entra=vec3(1.,.82,.5)*m.b*(1.-nocturno)*.62*bajo*(.2+.8*plano);
	vec3 lampara=vec3(1.,.7,.36)*m.g*nocturno*(.62+.5*plano);
	return tono*(entra+lampara);
}
