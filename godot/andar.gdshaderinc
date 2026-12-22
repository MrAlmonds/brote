// Luz del recorrido a pie. En la vista de planta (`andar`=0) manda el sol de siempre; dentro, con paredes y techo, la
// luz sale de una ficha de la planta (`luz`, una casilla por píxel) que prepara recorrido.gd:
//   r luminarias de la sala · g claridad de las ventanas · b hay luminaria en esta casilla
//   y dos filas más, sur y norte, con las ventanas de cada columna: r ventana · g y b dónde empieza y acaba la sala · a persiana
uniform float andar=0.;
uniform float dia=1.;
uniform float solazo=0.;
uniform vec3 sol=vec3(.3,.6,.7);
uniform vec3 ambiente=vec3(.33);
uniform vec2 tamano=vec2(73.6,29.9);
uniform sampler2D luz:filter_linear,repeat_disable;
uniform sampler2D rincones:filter_linear,repeat_disable;
const float CASILLA=2.3;
const float TECHO=3.4;
const float ALFEIZAR=.95;
const float DINTEL=2.62;

vec4 fachada(float x,bool sur){
	return texelFetch(luz,ivec2(int(x/CASILLA),textureSize(luz,0).y-(sur?2:1)),0);
}
// Cuánto pasa por la ventana de la fachada en la que acaba el rayo que sale de `p` hacia `r` (0 si da en la pared).
float ventana(vec3 p,vec3 r,float borroso){
	bool sur=r.z>0.;
	float plano=sur?tamano.y-CASILLA*.5:CASILLA*.5;
	float k=(plano-p.z)/r.z;
	if(k<0.||k>40.)return 0.;
	vec3 h=p+r*k;
	if(h.x<0.||h.x>tamano.x)return 0.;
	vec4 f=fachada(h.x,sur);
	float u=abs(fract(h.x/CASILLA)-.5)*CASILLA;
	float s=.012+borroso*k;
	float alto=mix(DINTEL,ALFEIZAR,f.a);
	float hueco=smoothstep(.9+s,.9-s,u)*smoothstep(.02-s,.035+s,u)*smoothstep(ALFEIZAR-s,ALFEIZAR+s,h.y)*smoothstep(alto+s,alto-s,h.y);
	// Las salas del norte y del sur no se ven desde el pasillo ni unas desde otras.
	float dentro=step(f.g,p.x)*step(p.x,f.b)*step(sur?8.5*CASILLA:0.,p.z)*step(p.z,sur?99.:4.5*CASILLA);
	return f.r*hueco*dentro;
}
vec3 claridad(vec3 p,vec3 n,vec3 ojo){
	vec2 q=(p.xz+n.xz*.4)/vec2(tamano.x,tamano.y+2.*CASILLA);
	vec2 l=texture(luz,q).rg;
	float plano=abs(n.y);
	// Rincones: en suelos y techos, junto a las paredes; en las paredes, donde se juntan dos.
	float rincon=mix(mix(.62,1.,texture(rincones,(p.xz+n.xz*.62)/tamano).r),texture(rincones,(p.xz+n.xz*.1)/tamano).r,plano);
	float canto=mix(smoothstep(-.12,.5,p.y)*smoothstep(-.2,.4,TECHO-p.y),1.,plano);
	vec3 lampara=mix(vec3(.87,.92,1.),vec3(1.,.985,.95),.3+.7*dia)*(.6+.24*l.r)*(n.y>0.?mix(1.42,.8,n.y):mix(1.42,1.62,-n.y));
	vec3 cielo=vec3(.84,.94,1.)*l.g*dia*.17;
	// Un relleno suave desde quien mira redondea las formas que la luz cenital deja planas.
	float relleno=.1*max(0.,dot(n,ojo));
	vec3 t=(lampara*mix(.76,1.,dia)+cielo+relleno)*mix(.72,1.,rincon)*mix(.8,1.,canto);
	// Hombro: lo muy iluminado no se quema.
	vec3 alto=max(vec3(0.),t-.86);
	return min(t,vec3(.86))+.24*(1.-exp(-alto*4.));
}
// Lo que hay que añadir a un color para que quede iluminado como dentro: la luz de la sala y el sol que entra.
vec3 interior(vec3 color,vec3 p,vec3 n,vec3 ojo){
	vec3 c=color*max(vec3(0.),claridad(p,n,ojo)-ambiente);
	if(solazo>.01){
		float cara=max(0.,dot(n,sol));
		if(cara>0.)c+=color*vec3(1.,.86,.6)*(cara*solazo*ventana(p+n*.02,sol,.012));
	}
	return c;
}
// Reflejo de las luminarias y de las ventanas en un suelo encerado.
vec3 brillo(vec3 p,vec3 mirada){
	vec3 r=vec3(mirada.x,-mirada.y,mirada.z);
	float k=(TECHO-p.y)/max(r.y,.02);
	vec2 h=p.xz+r.xz*k;
	float suave=.1+.035*k;
	vec2 celda=floor(h/CASILLA);
	vec2 d=abs(h-(celda+vec2(.5,.625))*CASILLA)-vec2(.575,.2875);
	float foco=1.-smoothstep(-suave,suave,max(d.x,d.y));
	ivec2 t=ivec2(celda);
	ivec2 lados=textureSize(luz,0);
	foco*=t.x>=0&&t.y>=0&&t.x<lados.x&&t.y<lados.y-2?texelFetch(luz,t,0).b:0.;
	// Solo se refleja lo de la misma sala: ni a través del pasillo ni de los tabiques.
	float zona=step(4.5*CASILLA,p.z)+step(8.5*CASILLA,p.z);
	foco*=1.-step(.5,abs(zona-step(4.5*CASILLA,h.y)-step(8.5*CASILLA,h.y)));
	if(zona!=1.){
		vec4 f=fachada(clamp(h.x,.1,tamano.x-.1),zona>1.);
		foco*=step(f.g,p.x)*step(p.x,f.b);
	}
	float rasante=pow(1.-clamp(r.y,0.,1.),4.);
	vec3 c=vec3(1.,.98,.94)*foco*(.05+.5*rasante)*mix(.75,1.,dia);
	if(dia>.05){
		float v=ventana(p,r,.03);
		// El ventanal del fondo del pasillo.
		if(r.x<0.&&zona==1.){
			float w=(CASILLA*.5-p.x)/r.x;
			vec3 g=p+r*w;
			float s=.02+.03*w;
			v+=smoothstep(.3-s,.3+s,g.y)*smoothstep(2.9+s,2.9-s,g.y)*smoothstep(5.*CASILLA-s,5.*CASILLA+s,g.z)*smoothstep(8.*CASILLA+s,8.*CASILLA-s,g.z);
		}
		c+=vec3(.82,.93,1.)*dia*min(v,1.)*(.06+.5*rasante);
	}
	return c;
}
