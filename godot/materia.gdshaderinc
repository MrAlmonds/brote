// De qué está hecho cada cosa. No hay texturas en la descarga: la veta, el tejido, el cepillado o las briznas se
// calculan aquí a partir de la posición, y se apagan solos cuando de lejos ya no se distinguirían.
//   0 pintado · 1 madera · 2 tela · 3 metal · 4 esmalte y plástico · 5 piel · 6 pelo
//   7 piedra y hormigón · 8 césped · 9 asfalto · 10 hojas · 11 tierra y cubierta
// Cuál le toca a cada pieza lo dice su alfa (ver `materias.gd`): 1 - número * .04.
global uniform float detalle;

int clase(float alfa){
	return clamp(int((1.-alfa)*25.+.5),0,11);
}
float azar(vec3 p){
	p=fract(p*.3183099+vec3(.71,.113,.419));
	p*=17.;
	return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float ruido(vec3 p){
	vec3 i=floor(p);
	vec3 f=fract(p);
	f=f*f*(3.-2.*f);
	return mix(mix(mix(azar(i),azar(i+vec3(1,0,0)),f.x),mix(azar(i+vec3(0,1,0)),azar(i+vec3(1,1,0)),f.x),f.y),
		mix(mix(azar(i+vec3(0,0,1)),azar(i+vec3(1,0,1)),f.x),mix(azar(i+vec3(0,1,1)),azar(i+vec3(1,1,1)),f.x),f.y),f.z);
}
// Cuánto de un dibujo de `n` repeticiones por metro cabe en un píxel: 1 de cerca, 0 de lejos.
float cabe(float ancho,float n){
	return clamp(1.6-ancho*n*2.,0.,1.);
}
// Lo que se refleja en algo que brilla: suelo oscuro, pared clara, techo y una franja de ventana.
vec3 entorno(vec3 r){
	vec3 c=mix(vec3(.22,.25,.27),vec3(.72,.76,.78),smoothstep(-.35,.15,r.y));
	c=mix(c,vec3(.95,.97,1.),smoothstep(.35,.9,r.y));
	return c+vec3(.35,.4,.45)*pow(max(0.,1.-abs(r.y-.3)*5.),2.)*(.5+.5*sin(r.x*5.+r.z*3.));
}

// Cambia el color `c` y el brillo de la superficie, y devuelve en `luce` los reflejos y el contorno.
// `p` es la posición en metros (del propio objeto si se mueve); `n` y `v`, la normal y la mirada en el mundo.
void materia(int k,inout vec3 c,inout float rough,inout float metal,out vec3 luce,vec3 p,vec3 n,vec3 v,float claro_){
	luce=vec3(0.);
	float fw=length(fwidth(p));
	float borde=pow(1.-clamp(dot(n,v),0.,1.),3.);
	float fino=detalle;
	if(k==1){
		// Veta a lo largo: en lo horizontal corre en x; en lo vertical, en y.
		vec3 q=abs(n.y)>.6?vec3(p.x*1.6,p.y,p.z*14.):vec3((p.x+p.z)*14.,p.y*1.6,0.);
		float nudo=ruido(q*.55);
		float veta=fract(ruido(q*.32)*5.+nudo*1.5);
		float raya=smoothstep(.0,.45,veta)*smoothstep(1.,.55,veta);
		float f=cabe(fw,9.)*fino;
		c*=1.+f*(-.16*raya+.07+.11*(ruido(q*2.3)-.5));
		c*=1.+.1*(ruido(p*2.1)-.5)*fino;
		rough=.42;
		luce=entorno(reflect(-v,n))*borde*.16*claro_;
	}else if(k==2){
		float f=cabe(fw,55.)*fino;
		float trama=sin((p.x+p.z)*340.)*sin(p.y*340.+(p.x-p.z)*120.);
		c*=1.+.1*trama*f;
		// Pliegues: manchas alargadas de luz y sombra.
		float pliegue=ruido(vec3(p.x*13.,p.y*5.,p.z*13.))-.5;
		c*=1.+.17*pliegue*cabe(fw,12.)*fino;
		c*=1.+.06*(ruido(p*55.)-.5)*f;
		rough=.96;
		luce=c*borde*.22*claro_;
	}else if(k==3){
		float cepillo=ruido(vec3(p.x*260.,p.y*5.,p.z*260.));
		float f=cabe(fw,60.)*fino;
		rough=.26+.14*cepillo*f;
		metal=.6;
		vec3 r=reflect(-v,n);
		luce=entorno(r)*c*(.22+.4*borde)*claro_;
		c*=.9+.14*cepillo*f;
	}else if(k==4){
		rough=.3;
		luce=entorno(reflect(-v,n))*(.035+.28*borde)*claro_;
		c*=1.+.03*(ruido(p*8.)-.5)*fino;
	}else if(k==5){
		rough=.62;
		// Piel: la sombra se calienta y el contorno deja pasar algo de luz.
		luce=(c*vec3(.1,.035,.02)+vec3(.2,.09,.06)*borde)*claro_;
		c*=1.+(.05*(ruido(p*90.)-.5))*cabe(fw,30.)*fino;
	}else if(k==6){
		float giro=atan(p.x,p.z);
		float hebra=ruido(vec3(giro*46.,p.y*9.,0.));
		float f=cabe(fw,28.)*fino;
		c*=1.+.34*(hebra-.5)*f;
		rough=.55;
		float brillo=pow(max(0.,1.-abs(dot(n,normalize(v+vec3(0.,1.3,0.)))-.9)*7.),2.);
		luce=(c*1.2+vec3(.09))*brillo*(.35+hebra*.9*f)*claro_*.55;
		luce+=c*borde*.25*claro_;
	}else if(k==7){
		float f=cabe(fw,14.)*fino;
		c*=1.+(.15*(ruido(p*42.)-.5)+.08*(ruido(p*150.)-.5))*f;
		c*=1.+.11*(ruido(p*1.7)-.5);
		rough=.9;
	}else if(k==8){
		float manchas=ruido(p*.8);
		c*=mix(vec3(.86,.93,.82),vec3(1.12,1.08,.92),manchas);
		float f=cabe(fw,7.)*fino;
		float brizna=ruido(vec3(p.x*24.,p.y,p.z*24.));
		float mata=ruido(vec3(p.x*7.,p.y,p.z*7.));
		c*=1.+(.42*(brizna-.5)+.24*(mata-.5))*f;
		rough=.98;
	}else if(k==9){
		float f=cabe(fw,15.)*fino;
		float grava=ruido(p*38.);
		c*=1.+(.26*(grava-.5)+.2*step(.8,ruido(p*90.)))*f;
		c*=1.+.16*(ruido(vec3(p.x*.6,p.y,p.z*2.2))-.5);
		// Grietas finas.
		float g=abs(ruido(p*.9)-.5);
		c*=1.-.3*smoothstep(.012+fw,0.,g)*step(.55,ruido(p*.33))*fino;
		rough=.84;
	}else if(k==10){
		float f=cabe(fw,4.)*fino;
		float hoja=ruido(p*9.);
		float claro=ruido(p*3.1);
		c*=1.+(.5*(hoja-.5))*f+.26*(claro-.5);
		c=mix(c,c*vec3(1.2,1.16,.78),smoothstep(.55,.8,claro)*f);
		rough=.9;
		luce=c*borde*.18*claro_;
	}else if(k==11){
		float f=cabe(fw,10.)*fino;
		c*=1.+(.3*(ruido(p*20.)-.5))*f+.14*(ruido(p*2.)-.5);
		rough=.95;
	}else{
		// Pintura y yeso: apenas un grano y un tono que no es del todo igual.
		c*=1.+.035*(ruido(p*48.)-.5)*cabe(fw,16.)*fino+.03*(ruido(p*.9)-.5)*fino;
		luce=entorno(reflect(-v,n))*borde*.07*claro_;
	}
	// Luz que rebota del suelo en lo que mira hacia abajo o de lado, y cielo en lo que mira hacia arriba.
	luce+=c*(vec3(.075,.06,.042)*clamp(.5-n.y,0.,1.)+vec3(.012,.022,.036)*clamp(n.y,0.,1.))*claro_*fino*(k==3?.3:1.);
}
