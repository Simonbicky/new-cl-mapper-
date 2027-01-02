// Effects painted by the graphics chip: every pixel worked out with light, haze and movement, so they look filmed rather
// than drawn. All shapes share one context (phones only allow a few). No graphics chip: the drawn versions are used instead.
import { band, C2 } from "../../live/band";
import { LOOK_HEAD, LOOK_SRC as NIGHT_SRC } from "./lookShaders";
import { STAGE_SRC } from "./stageShaders";
import type { Hand } from "../../live/play";
import type { EffectId } from "../../store/session";

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 R; uniform float T, L; uniform vec3 A, B;
/* what the person is doing: hands (place, strength), humming, and a held breath (where it is, how far to follow it) */
uniform vec3 P[8]; uniform float V; uniform vec2 K;
#define TAU 6.2831853
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return v; }
float fb3(vec2 p){ float v=0.,a=.55; for(int i=0;i<3;i++){ v+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return v; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float hand(vec2 p,float r){ float s=0.; for(int i=0;i<8;i++){ vec2 d=p-P[i].xy; s+=P[i].z*exp(-dot(d,d)/(r*r)); } return min(s,1.); }
vec2 away(vec2 p,float r){ vec2 s=vec2(0); for(int i=0;i<8;i++){ vec2 d=p-P[i].xy; s+=P[i].z*d/r*exp(-dot(d,d)/(r*r)); } return s; }
vec3 film(vec3 c){ return 1.-exp(-c); }
float haze(vec2 p){ return .55+.9*fb3(p*3.+vec2(T*.07,-T*.03)); }
/* a beam of light: o where it starts, d its direction, w how fast it widens */
float beam(vec2 p,vec2 o,vec2 d,float w,float core){ vec2 q=p-o; float al=dot(q,d); if(al<0.) return 0.; float ac=abs(dot(q,vec2(-d.y,d.x))),r=core+al*w; return exp(-ac*ac/(r*r))/(1.+al*1.5); }
`;
/** uv: 0–1 from the bottom left. p: from the middle, the short side running -0.5 to 0.5. */
const TAIL = `
void main(){ vec2 uv=gl_FragCoord.xy/R, p=(gl_FragCoord.xy-.5*R)/min(R.x,R.y); vec3 c=max(vec3(0),fx(uv,p)); c*=1.+.75*hand(p,.3)+.55*V;
 c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/180.; c=clamp(c,0.,1.); gl_FragColor=vec4(c,max(c.r,max(c.g,c.b))); }`;

const SRC = {
  fire: `vec3 fx(vec2 uv,vec2 p){ float as=R.x/R.y; vec2 q=vec2(uv.x*as*3.2,uv.y*2.1);
   vec2 w=vec2(fb3(q*1.3+vec2(0,-T*.9)),fb3(q*1.3+vec2(5.2,-T*.7)))-.5;
   float n=fbm(q*1.25+w*1.1-vec2(0,T*1.35)), tongues=fb3(vec2(uv.x*as*4.5+w.x,T*.35));
   float top=.42+.5*tongues+.25*(L-.6), k=clamp((n*1.5+.28-uv.y/top)*1.25,0.,1.3); k*=smoothstep(0.,.05,uv.y+.06);
   vec3 c=A*pow(k,1.25)*1.9+vec3(1.,.62,.16)*pow(k,2.6)*1.7+vec3(1.,.95,.75)*pow(k,7.)*.45;
   c+=A*.22*exp(-uv.y*2.6)*(.8+.3*ns(vec2(T*3.,1.)));
   for(int i=0;i<3;i++){ float f=float(i); vec2 g=vec2(uv.x*as*(7.+f*3.)+sin(T*.5+uv.y*5.+f)*.5,uv.y*(5.+f*2.)-T*(1.1+f*.35)); vec2 id=floor(g),o=h22(id+f*17.); float d=length((fract(g)-.2-.6*o)*vec2(1.,.6)); c+=mix(vec3(1.,.7,.3),A,.4)*step(.72,h2(id+3.1))*.0016/(d*d+.0006)*(1.-uv.y)*.5; }
   return film(c*.92); }`,
  smoke: `vec3 fx(vec2 uv,vec2 p){ vec2 q=p*2.1+vec2(0,-T*.11); vec2 w=vec2(fbm(q+vec2(T*.05,0)),fbm(q+vec2(3.1,-T*.06)));
   float d=fbm(q+w*1.7), e=fbm(q+w*1.7+vec2(-.16,.2)); float lit=clamp((d-e)*3.2+.55,0.,1.5), den=smoothstep(.34,.86,d+.16*(1.-uv.y));
   return film(mix(A*.1,A*.85+.05,lit)*den*.95); }`,
  aurora: `vec3 fx(vec2 uv,vec2 p){ float as=R.x/R.y,x=uv.x*as; vec3 c=mix(vec3(.004,.012,.03),vec3(.01,.03,.05),1.-uv.y);
   vec2 g=vec2(x,uv.y)*46.,id=floor(g); vec2 o=h22(id); c+=step(.93,h2(id+9.))*.02/(dot(fract(g)-.15-.7*o,fract(g)-.15-.7*o)*14.+.02)*(.5+.5*sin(T*.9+o.x*40.))*.55;
   for(int i=0;i<4;i++){ float f=float(i); float fold=fb3(vec2(x*1.1+f*3.7+T*.035,T*.05+f)), y0=.16+f*.1+.34*fold+.05*sin(x*3.+T*.16+f*2.); float y=uv.y-y0;
    float rays=.35+.95*pow(ns(vec2(x*(17.+f*6.)+fold*16.+T*.12,f*9.+T*.1)),1.6), soft=.6+.6*ns(vec2(x*2.2-T*.08,f*4.));
    float v=smoothstep(-.025,.02,y)*exp(-max(y,0.)*(3.4+2.6*ns(vec2(x*6.+T*.07,f))))*rays*soft;
    vec3 col=mix(A,mix(B,vec3(.6,.12,1.),.75),smoothstep(.04,.34,y)); c+=col*v*(.95-f*.12); c+=A*.7*exp(-abs(y)*48.)*rays*soft*.4; }
   return film(c*1.35); }`,
  water: `vec2 vo(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h22(i+g); o=.5+.42*sin(T*.55+TAU*o); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b); }
   vec3 fx(vec2 uv,vec2 p){ vec2 q=p*3.4; for(int i=0;i<8;i++){ vec2 d=p-P[i].xy; float r=length(d)+.001; q+=P[i].z*d/r*.2*sin(r*34.-T*5.)*exp(-r*5.); } q+=.32*vec2(ns(q*1.1+T*.16),ns(q*1.1+7.-T*.14)); vec2 a=vo(q),b=vo(q*1.7+vec2(4.,T*.08)); float l=pow(1.-clamp(a.y-a.x,0.,1.),7.),m=pow(1.-clamp(b.y-b.x,0.,1.),9.);
   float wide=pow(1.-clamp(a.y-a.x,0.,1.),2.5), sun=.62+.6*fb3(p*1.5+T*.06); vec3 c=A*(.11+.15*uv.y)+A*wide*.3*sun+mix(A,vec3(1),.62)*(l*1.25+m*.5+l*m*2.2)*sun; return film(c*.72); }`,
  plasma: `vec3 fx(vec2 uv,vec2 p){ vec2 q=p*1.7; vec2 a=vec2(fb3(q+T*.06),fb3(q+vec2(5.2,1.3)-T*.05)); vec2 r=vec2(fb3(q+3.2*a+vec2(1.7,9.2)+T*.07),fb3(q+3.2*a+vec2(8.3,2.8)-T*.06)); float f=fb3(q+3.*r);
   float e=fb3(q+3.*r+vec2(.05,.06)); float shine=pow(clamp(.5+(f-e)*6.,0.,1.),5.); vec3 c=mix(A*.22,A*1.35,smoothstep(.2,.75,f)); c=mix(c,B*1.25,clamp(length(a-.45)*2.4,0.,1.)*.75); c=mix(c,vec3(1.,.95,.9),smoothstep(.62,.95,r.x)*.35); return film(c*(.35+1.5*f)+shine*.75); }`,
  lava: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; float s=0.; vec2 g=vec2(0); for(int i=0;i<9;i++){ float f=float(i),r=.085+.1*h1(f+1.); float ph=T*.11*(.55+h1(f+4.)*.8)+f*1.9; vec2 c=vec2(h.x*.72*sin(f*2.4+T*.045),h.y*(1.06*sin(ph))); vec2 d=p-c; d.y*=1.-.22*cos(ph); float k=exp(-dot(d,d)/(r*r)*.92)*2.5; s+=k; g+=-1.84*d/(r*r)*k; }
   float in_=smoothstep(.88,1.06,s); vec3 n=normalize(vec3(-g*.05,1.)); vec3 lt=normalize(vec3(-.35,-.75,.55)); float df=clamp(dot(n,-lt)*.5+.62,0.,1.),sp=pow(clamp(dot(reflect(vec3(0,0,-1),n),normalize(vec3(-.4,.6,.7))),0.,1.),26.),rim=pow(1.-clamp(n.z,0.,1.),2.);
   vec3 bg=A*(.34*pow(1.-uv.y,1.6)+.05)+A*.34*smoothstep(.25,.95,s); vec3 hot=mix(A*1.25,vec3(1.,.9,.55),.28+.5*(1.-uv.y)*clamp(s-1.,0.,1.)); vec3 c=mix(bg,hot*(.45+1.1*df)+A*rim*.6+sp*.55,in_); return film(c*1.25); }`,
  starfield: `vec3 fx(vec2 uv,vec2 p){ vec2 q=p; vec3 c=vec3(0); float n=fbm(q*1.6+vec2(T*.012,3.)),m=fbm(q*2.3+n*1.6-vec2(T*.01,0)); c+=mix(A*.5,B*.6,m)*pow(n*m*2.1,2.)*.95;
   for(int i=0;i<7;i++){ float f=float(i),z=fract(f/7.+T*.045),sc=mix(15.,.7,z),fd=smoothstep(0.,.35,z)*smoothstep(1.,.86,z); vec2 g=rot(f*1.1)*q*sc+f*31.7,id=floor(g),o=h22(id); vec2 d=fract(g)-.2-.6*o; float r=h2(id+5.); float dd=length(d); float st=.0011/(dd*dd+.00022)*step(.5,r)*(.4+r); float fl=max(0.,1.-abs(d.x*d.y)*900.)*smoothstep(.32,.0,dd)*step(.9,r)*.55; c+=(st+fl)*fd*mix(vec3(1),mix(A,vec3(.7,.85,1.),.4),h2(id+2.)*.75)*.5; }
   c+=A*.07/(length(p)*3.+.35); return film(c*1.5); }`,
  lightning: `float bolt(vec2 p,float s,float x0,float lean,float jag){ float y=.62-p.y; float x=x0+lean*y+(fbm(vec2(p.y*2.3+s*9.1,s*3.7))-.5)*jag+(ns(vec2(p.y*26.,s*5.))-.5)*.035; return abs(p.x-x); }
   vec3 fx(vec2 uv,vec2 p){ float n=floor(T*.9),f=fract(T*.9),on=step(.34,h1(n+.5)); float e=on*(exp(-f*7.)+.75*exp(-max(f-.17,0.)*13.)*step(.17,f)); float half_=R.x/min(R.x,R.y)*.5,x0=(h1(n*1.7)-.5)*half_*1.2,ln=(h1(n*2.3)-.5)*.5;
   float cl=fbm(p*1.9+vec2(T*.03,0)),near=exp(-pow(abs(p.x-x0),2.)*3.); vec3 c=A*cl*cl*.16; c+=mix(A,vec3(1),.3)*pow(cl,1.7)*e*(.35+1.1*near)*(.35+uv.y);
   float d=bolt(p,n,x0,ln,.75); c+=(vec3(1)*.0035/(d+.0016)+A*.02/(d+.012))*e; for(int i=1;i<4;i++){ float k=float(i),s=.5-k*.24+h1(n+k)*.12; float y=clamp(s-p.y,0.,1.); float xx=x0+ln*(.62-s)+(fbm(vec2(s*2.3+n*9.1,n*3.7))-.5)*.75; float b=abs(p.x-xx-y*(h1(n*3.+k)-.5)*2.2-(ns(vec2(p.y*17.,n+k*7.))-.5)*.07*min(1.,y*8.)); float vis=step(p.y,s)*smoothstep(.42,.0,y); c+=(vec3(1)*.0014/(b+.0014)+A*.007/(b+.012))*e*vis; } return film(c*1.3); }`,
  tunnel: `vec3 fx(vec2 uv,vec2 p){ p+=.07*vec2(sin(T*.21),cos(T*.17)); float r=length(p),a=atan(p.y,p.x)/TAU,z=.34/(r+.02),d=z+T*.5; float tw=a*16.+sin(z*.35+T*.1)*1.3; vec2 g=vec2(tw,d*2.),id=vec2(mod(floor(g.x),16.),floor(g.y)),f=abs(fract(g)-.5); float fog=exp(-z*.19), line=.02/(.5-f.x+.014)*.55+.022/(.5-f.y+.016); float panel=step(.68,h2(id))*(.35+.65*sin(T*1.2+h2(id+3.)*TAU)*.5+.3); vec3 col=mix(A,B,.5+.5*sin(d*.45+a*TAU)); vec3 c=col*line*.42*fog*smoothstep(.0,.1,r)+col*panel*smoothstep(.5,.36,max(f.x,f.y))*.6*fog; float pl=exp(-abs(fract(d*.25)-.5)*13.); c+=mix(col,vec3(1),.5)*pl*.8*fog; c+=mix(A,vec3(1),.55)*.028/(r*r+.02)*.55; return film(c*1.35); }`,
  vortex: `vec3 fx(vec2 uv,vec2 p){ float r=length(p)*1.25,a=atan(p.y,p.x); float sw=a*2.+log(r+.03)*5.2+T*.32; vec2 q=vec2(cos(sw*.5),sin(sw*.5))*(1.1+r*3.); float dust=fbm(q*1.5+r*3.2-T*.04),arms=pow(.5+.5*cos(sw),1.7); float glow=exp(-r*3.1); vec3 c=mix(B,A,clamp(r*1.7,0.,1.))*(arms*.9+.16)*pow(dust*1.55,2.4)*exp(-r*1.5)*2.3; c+=mix(vec3(1.,.93,.8),A,.25)*(glow*glow*1.7+.012/(r*r+.012)*.6);
   for(int i=0;i<3;i++){ float f=float(i); vec2 g=rot(T*(.05+.03*f)/(.35+r)*.5)*p*(17.+f*12.)+f*9.,id=floor(g),o=h22(id); float d=length(fract(g)-.2-.6*o); c+=mix(vec3(1),A,h2(id+4.))*step(.62,h2(id))*.0026/(d*d+.0016)*(arms*.8+.2)*exp(-r*1.1)*.5; } return film(c*1.35); }`,
  scanner: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec3 c=vec3(0); float hz=haze(p*1.3); for(int i=0;i<4;i++){ float f=float(i); vec2 o=vec2((-.66+.44*f)*h.x,-h.y-.02); float an=.55*sin(T*.78+f*1.25)+.18*sin(T*.37+f*2.); vec2 d=vec2(sin(an),cos(an)); float q=mod(f,2.); vec3 col=mix(A,mix(B,vec3(1),.25),q); float be=beam(p,o,d,.055,.016); c+=col*be*hz*1.05+mix(col,vec3(1),.6)*pow(be,4.)*.55; float s=length(p-o); c+=mix(col,vec3(1),.55)*(.0022/(s*s+.0012)*.35+.012/(s+.05)*.5); } c+=A*.05*hz*(1.-uv.y); return film(c*1.35); }`,
  lasers: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec3 c=vec3(0); float hz=pow(haze(p*1.6),2.); for(int s=0;s<2;s++){ float sd=float(s)*2.-1.; vec2 o=vec2(h.x*sd,-h.y),q=p-o; q.x*=-sd; float an=atan(q.y,q.x),r=length(q); float fan=.55+.3*sin(T*.5+sd),up=.28+.2*sin(T*.8+sd); float u=(an-up)/fan*8.; float k=clamp(floor(u+.5),0.,8.); float da=abs(an-up-k/8.*fan)*r; float on=.55+.45*step(.25,fract(h1(k+3.*sd)+T*.25)); vec3 col=mix(A,B,float(s)*.65); float fall=1./(1.+r*.55); c+=(col*.0042/(da+.0028)+mix(col,vec3(1),.75)*.00000700/(da*da+.0000060))*on*fall*(.45+.75*hz); float sheet=smoothstep(-.03,.03,an-up)*smoothstep(-.03,.03,up+fan-an); c+=col*sheet*hz*.085*fall; c+=mix(col,vec3(1),.5)*.005/(r*r+.006); } return film(c*1.25); }`,
  disco: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec2 q=p/(length(h)*1.02); vec3 c=vec3(0); vec2 b=p-vec2(0,h.y*.62); float rb=length(b); float bow=sqrt(max(0.,1.-q.y*q.y*.8)); vec2 g=vec2(asin(clamp(q.x/bow,-1.,1.))*5.4+T*.16,q.y*7.5); g.x+=mod(floor(g.y),2.)*.5; vec2 id=floor(g),f=fract(g)-.5; f+=(h22(id)-.5)*.3; float rn=h2(id+2.); vec3 col=rn<.45?mix(A,vec3(1),.35):rn<.72?B:vec3(1.,.97,.9); vec2 sq=abs(f*vec2(1.,1.15)); float m=max(sq.x,sq.y)*.6+length(sq)*.4; float tw=.45+.55*pow(.5+.5*sin(T*.7+rn*TAU*3.),2.); c+=col*(smoothstep(.2,.1,m)*.95+exp(-m*9.)*.35)*tw*step(.16,h2(id+8.));
   float an=atan(b.y,b.x),ray=pow(ns(vec2(an*9.+T*.3,3.)),3.)+pow(ns(vec2(an*17.-T*.24,8.)),4.); c+=mix(A,vec3(1),.3)*ray*.55/(1.+rb*2.4)*haze(p); return film(c*1.3); }`,
  spotlight: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec2 o=vec2(.25*h.x*sin(T*.13),h.y+.12),c0=vec2(h.x*.62*sin(T*.35),h.y*(-.25+.3*sin(T*.55+1.))); vec2 d=normalize(c0-o); float len=length(c0-o),w=.2/len; float al=dot(p-o,d),ac=abs(dot(p-o,vec2(-d.y,d.x))); float r=max(.01,al*w),cone=smoothstep(r,r*.72,ac)*(.55+.45*(1.-ac/r))*smoothstep(len+.03,len-.05,al)*(.9/(1.+al)); vec2 e=(p-c0)*vec2(1.,1.25); float dd=length(e); float pool=smoothstep(.225,.17,dd)*(.9+.25*smoothstep(.1,.2,dd)); vec3 c=mix(A,vec3(1),.35)*pool*.72*(.75+.5*fb3(p*5.))+A*cone*haze(p*1.6)*.62+A*exp(-dd*6.)*.35; c+=mix(A,vec3(1),.4)*vec3(1.1,.9,.75)*smoothstep(.012,.0,abs(dd-.2))*.16; return film(c*1.4); }`,
  snow: `vec3 fx(vec2 uv,vec2 p){ vec3 c=A*(.035+.07*fb3(p*2.+T*.03)*(1.-uv.y)); for(int i=0;i<8;i++){ float f=float(i),sc=mix(17.,2.6,pow(f/7.,.8)); vec2 g=p*sc; g.y+=T*(.55+.16*f); g.x+=sin(T*.16+g.y*.35+f*2.)*.55+T*.06*f+f*13.; vec2 id=floor(g),o=h22(id+f*3.); float d=length(fract(g)-.25-.5*o),r=.07+.07*o.x,bl=f<5.5?.05:.14; float s=smoothstep(r+bl,r-bl*.6,d)*step(.42,h2(id+f)); c+=mix(vec3(1),A,.25)*s*(f<5.5?(.25+f*.12):.2); } return film(c*1.5); }`,
  rain: `vec3 fx(vec2 uv,vec2 p){ vec3 c=A*(.05+.16*fb3(p*1.7+vec2(T*.1,0))*(.4+uv.y)); for(int i=0;i<6;i++){ float f=float(i),sc=mix(34.,9.,f/5.); vec2 q=p; q.x+=q.y*.1; vec2 g=q*vec2(sc,sc*.11); float col=floor(g.x+f*17.); g.y+=T*(1.15+.32*f)+h1(col+f*7.)*9.; vec2 id=vec2(col,floor(g.y)); float x=fract(g.x+f*17.)-.5-(h2(id)-.5)*.5,y=fract(g.y); float s=smoothstep(.07,.0,abs(x))*smoothstep(0.,.05,y)*smoothstep(.55,.08,y)*step(.5,h2(id+1.)); c+=mix(vec3(1),A,.45)*s*(.2+.1*f); }
   vec2 g=vec2(p.x*13.,0.); for(int i=0;i<3;i++){ float f=float(i); vec2 s=vec2(p.x*(9.+f*4.)+f*5.,uv.y*(9.+f*4.)*R.y/min(R.x,R.y)-.35-f*.7); float id=floor(s.x),n=floor(T*1.3+h1(id+f)*5.),a=fract(T*1.3+h1(id+f)*5.); vec2 d=vec2(fract(s.x)-.5-(h1(n+id)-.5)*.4,s.y*2.6); float rr=abs(length(d)-a*.4); c+=mix(vec3(1),A,.4)*smoothstep(.06,.0,rr)*(1.-a)*.5; } return film(c*1.45); }`,
  candle: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; float H=h.y*1.02; vec2 q=(p-vec2(0,-h.y*.52))/H; float fl=1.+.06*sin(T*5.3)+.05*(ns(vec2(T*3.1,1.))-.5)*2.; float y=q.y/fl; q.x+=(sin(T*1.25-y*2.4)*.03+(ns(vec2(T*1.7-y*2.,4.))-.5)*.12)*clamp(y,0.,1.)*1.4; float w=.17*pow(clamp(y+.03,0.,1.),.42)*pow(clamp(1.-y,0.,1.),.8)*1.15; float d=abs(q.x)/max(w,.0005); float in_=smoothstep(1.,.45,d)*step(-.03,y)*step(y,1.); float core=smoothstep(.75,.0,d)*smoothstep(.95,.35,y)*smoothstep(.0,.25,y); vec3 c=A*in_*1.3*smoothstep(.0,.3,y+.05)+vec3(1.,.72,.28)*core*1.9+vec3(1.,.95,.8)*pow(core,2.)*1.6; c*=1.-.45*smoothstep(.13,.02,length((q-vec2(0,.1))*vec2(1.6,1.))); c+=vec3(.12,.3,1.)*smoothstep(1.15,.5,d)*smoothstep(.2,.0,y)*step(-.03,y)*.8;
   float r=length((q-vec2(0,.42))*vec2(1.,.8)); c+=A*(.16/(r*r*3.4+.24)*.52+.05*exp(-r*1.2))*fl*fl*(.94+.12*ns(vec2(T*4.,9.))); float wick=smoothstep(.011,.005,abs(q.x+q.y*.1))*smoothstep(.11,.09,q.y)*step(-.1,q.y); c=mix(c,vec3(.05,.02,.01)+A*.5*smoothstep(.06,.1,q.y),wick*.85); return film(c*1.25); }`,
  kaleido: `vec3 fx(vec2 uv,vec2 p){ p=rot(T*.05)*p; float a=atan(p.y,p.x),r=length(p),s=TAU/12.; a=abs(mod(a,s*2.)-s); vec2 q=vec2(cos(a),sin(a))*r; vec3 c=vec3(0); vec2 z=q*2.1; for(int i=0;i<5;i++){ float f=float(i); z=abs(z)-vec2(.42+.1*sin(T*.13+f),.3+.08*cos(T*.17+f*1.7)); z=rot(.62+T*.035+f*.25)*z*1.22; float d=min(abs(z.x),abs(z.y)); float e=length(z); vec3 col=.55+.45*cos(TAU*(f*.17+r*.55-T*.03+vec3(0.,.33,.67))); col=mix(col,mix(A,B,mod(f,2.)),.55); c+=col*(.011/(d+.008)*.3+.045*exp(-e*2.6)*2.4+smoothstep(.32,.27,max(abs(z.x),abs(z.y)))*.15); } return film(pow(c,vec3(1.5))*.85*smoothstep(1.5,.2,r)); }`,
  ripple: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec2 g=vec2(0); float s=0.; for(int i=0;i<5;i++){ float n=floor(T)-float(i),age=fract(T)+float(i); vec2 o=(vec2(h1(n*3.1+.3),h1(n*7.7+2.))-.5)*h*1.7; vec2 d=p-o; float r=length(d)+.0001,x=r-age*.3; float am=exp(-x*x*90.)*exp(-age*.62); g+=d/r*cos(x*70.)*am; s+=am; } g+=.1*(vec2(ns(p*6.+T*.3),ns(p*6.+9.-T*.3))-.5); vec3 n=normalize(vec3(-g*.9,1.)); float sp=pow(clamp(dot(n,normalize(vec3(-.45,.55,.8))),0.,1.),38.); float fr_=1.-n.z; vec3 c=A*(.1+.12*uv.y)+A*fr_*1.5+mix(A,vec3(1),.7)*sp*1.25+B*clamp(g.x+g.y,0.,1.)*.3; return film(c*1.4); }`,
  bubbles: `vec3 fx(vec2 uv,vec2 p){ vec3 c=A*(.05+.13*uv.y)+A*.12*pow(ns(vec2(p.x*4.-p.y*1.3+T*.05,T*.08)),2.)*uv.y; for(int i=0;i<5;i++){ float f=float(i),sc=mix(8.5,2.1,f/4.); vec2 g=p*sc; g.y-=T*(.16+.05*f)*sc*.3; g.x+=f*11.+sin(T*.35+floor(g.y)*2.+f)*.14; vec2 id=floor(g),o=h22(id+f*5.); if(h2(id+f*2.)<.5) continue; float r=.14+.2*o.x; vec2 d=(fract(g)-.5-(o-.5)*(1.-2.*r)*.9)/r; d.x*=1.+.05*sin(T*1.4+o.y*9.); float l=length(d); float rim=smoothstep(1.,.93,l)*pow(l,5.); vec3 film_=.5+.5*cos(TAU*(l*.9+d.y*.25+o.x+T*.03+vec3(0.,.33,.67))); c+=mix(A,film_,.5)*rim*(.35+.13*f)+vec3(1)*smoothstep(.24,.08,length(d-vec2(-.38,.44)))*.6*step(l,1.)+A*.3*smoothstep(.3,.0,length(d-vec2(.36,-.46)))*step(l,1.)+A*.05*step(l,1.); } return film(c*1.45); }`,
  blocks: `float hg(vec2 id){ float n=h2(id); return .1+.5*pow(.5+.5*sin(T*.55+n*TAU*2.+length(id)*.55),2.); }
   vec3 fx(vec2 uv,vec2 p){ const float S=.17; vec3 ro=vec3(.5*sin(T*.07),.35*cos(T*.06),2.6),rd=normalize(vec3(p*1.06-ro.xy*.38,-2.6)); vec3 q=ro+rd*((.62-ro.z)/rd.z); vec2 id=floor(q.xy/S),st=sign(rd.xy); vec3 n=vec3(0,0,1),hit=q; float h=0.; bool ok=false;
    for(int i=0;i<16;i++){ h=hg(id); if(q.z<=h){ hit=q; ok=true; break; } vec2 e=((id+.5+.5*st)*S-q.xy)/rd.xy; float tx=min(e.x,e.y),tz=(h-q.z)/rd.z; if(tz<=tx){ hit=q+rd*tz; n=vec3(0,0,1); ok=true; break; } q+=rd*(tx+.00001); if(e.x<e.y){ id.x+=st.x; n=vec3(-st.x,0,0); } else { id.y+=st.y; n=vec3(0,-st.y,0); } }
    vec3 l=normalize(vec3(cos(T*.2)*.9,.75+.3*sin(T*.13),.85)); float sh=1.; vec3 s=hit+n*.002+l*.004; vec2 si=floor(s.xy/S),ss=sign(l.xy); for(int i=0;i<7;i++){ if(s.z<hg(si)-.004){ sh=.18; break; } vec2 e=((si+.5+.5*ss)*S-s.xy)/l.xy; s+=l*(min(e.x,e.y)+.00001); if(e.x<e.y) si.x+=ss.x; else si.y+=ss.y; if(s.z>.62) break; }
    float df=max(dot(n,l),0.)*sh,r=h2(id+4.); vec3 base=r<.16?mix(A,vec3(1),.55):r<.42?B:A; vec2 f=abs(fract(hit.xy/S)-.5); float edge=n.z>.5?smoothstep(.43,.48,max(f.x,f.y)):smoothstep(.018,.004,h-hit.z); float ao=mix(.35,1.,smoothstep(.0,.35,hit.z)); vec3 c=base*(.09+1.15*df)*ao+vec3(1)*edge*(.12+.5*df+.3*smoothstep(.35,.6,h))*.8; c+=pow(max(dot(reflect(rd,n),l),0.),24.)*sh*.35; return ok?film(c*1.5):vec3(0); }`,
  lines: `vec3 fx(vec2 uv,vec2 p){ float k=floor(T/8.),u=fract(T/8.),a=mod(k*3.,8.)*.785398,a0=mod((k-1.)*3.,8.)*.785398; vec3 c=vec3(0); for(int i=0;i<2;i++){ float an=i==0?a:a0,w=i==0?smoothstep(0.,.12,u):1.-smoothstep(0.,.12,u); if(w<=0.) continue; float x=dot(p,vec2(cos(an),sin(an)))*11.+30.,id=floor(x),f=abs(fract(x)-.5); float v=pow(.5+.5*sin(id*.62-T*1.57),5.)+.35*pow(h1(id+floor(T*2.)),9.); float wd=.1+.3*v; c+=(mix(A,vec3(1),.35*v)*smoothstep(wd+.05,wd-.03,f)*(.1+1.5*v)+A*exp(-f*5.)*v*.35)*w; } return film(c*1.5); }`,
  drift: `vec3 fx(vec2 uv,vec2 p){ float hd=hand(p,.42); p+=away(p,.5)*.25; float a=.5+.5*sin(p.x*1.5+p.y*.9+T*.09+1.6*fb3(p*.9+T*.02)),b=.5+.5*sin(p.y*1.7-p.x*.6-T*.07+2.); vec3 c=mix(A,B,smoothstep(0.,1.,a)); c=mix(c,mix(A,B,.5)*.55,b*.6); c=mix(c,mix(B,vec3(1.,.8,.55),.45),hd*.75); return film(c*.85); }`,
  clouds: `vec3 fx(vec2 uv,vec2 p){ float hd=hand(p,.3); vec2 q=(p-away(p,.34)*.16)*1.15+vec2(T*.022,0); float w=fb3(q*1.2+3.),d=fbm(q+w*.7+vec2(0,T*.006)),e=fbm(q+w*.7+vec2(.1,.14)); float m=smoothstep(.36,.78,d); vec3 sky=mix(A*.34,A*.6,1.-uv.y); vec3 cl=mix(mix(A,vec3(1),.45)*.62,vec3(1.,.98,.95)*.95,clamp((d-e)*2.6+.5,0.,1.)); sky=mix(sky,vec3(1.,.72,.38)*1.1,hd*.8); return film(mix(sky,cl,m*.85*(1.-.8*hd))*.95); }`,
  bubbletube: `vec3 fx(vec2 uv,vec2 p){ float as=R.x/R.y,n=clamp(floor(as*2.1+.5),1.,6.); float X=uv.x*n,id=floor(X),x=(fract(X)-.5)*as/n; float rad=min(.105,as/n*.33),l=x/rad; float tube=hand(vec2(p.x-x,p.y),.34); vec3 col=mix(A,B,.5+.5*sin(T*.1+id*1.1+uv.y*.7)); col=mix(col,mix(B,vec3(1.,.75,.5),.4),tube*.7); vec3 c=col*(.24+.3*tube)*exp(-max(abs(l)-1.,0.)*1.9)+col*.03;
   if(abs(l)<1.){ float round_=sqrt(1.-l*l); c=col*(.3+.5*round_)*(.75+.35*uv.y); for(int i=0;i<16;i++){ float f=float(i)+id*31.; float sp=.045+.05*h1(f+.3),r=rad*(.07+.15*h1(f+2.)); float y=fract(h1(f+5.)+T*sp)*1.16-.08; float bx=rad*.66*(h1(f+7.)*2.-1.)+rad*.1*sin(y*13.+f); bx*=1.-.55*hand(vec2(p.x-x,(y-.5)*R.y/min(R.x,R.y)),.2); r*=1.+.45*tube; vec2 d=vec2(x-bx,uv.y-y)/r; float q=length(d); c+=mix(col,vec3(1),.6)*(smoothstep(1.,.86,q)*pow(min(q,1.),4.)*.75+smoothstep(.34,.1,length(d-vec2(-.34,.36)))*.55+smoothstep(1.,.2,q)*.09); } c+=vec3(1)*(smoothstep(.1,.0,abs(l+.72))*.2+smoothstep(.06,.0,abs(l-.8))*.12); }
   float cap=smoothstep(.035,.03,uv.y)*step(abs(l),1.12); c=mix(c,col*.9+.1,cap*.8); return film(c*1.2); }`,
  fibre: `vec3 fx(vec2 uv,vec2 p){ float as=R.x/R.y,hd=hand(p,.26); uv.x-=away(p,.24).x*.13/as; vec3 c=vec3(0); for(int k=0;k<3;k++){ float f=float(k),N=26.+f*15.; float y=1.-uv.y; float x=uv.x*as*N/1.6+f*7.3+.55*sin(y*2.1+T*.13+f*2.)*y+.25*sin(y*5.+uv.x*3.+T*.1); float id=floor(x),u=fract(x)-.5-(h1(id+f*9.)-.5)*.5; float len=.55+.43*h1(id*1.7+f*3.); float on=smoothstep(len+.004,len-.004,y); vec3 col=mix(A,B,.5+.5*sin(id*.09+T*.11+f)); col=mix(col,vec3(1),.12+.1*f*.5+.3*hd); float run=pow(.5+.5*sin(y*5.5-T*.5+h1(id+f)*6.28),4.); float dep=.45+.28*f; c+=col*exp(-u*u*150.)*on*(.13+.5*run)*dep; vec2 d=vec2(u*1.6/N,(y-len)); float tw=.65+.35*sin(T*.45+h1(id+4.)*6.28); c+=mix(col,vec3(1),.5)*(.000018/(dot(d,d)+.000016))*tw*dep*.8; } return film(c*1.25); }`,
  oil: `vec3 fx(vec2 uv,vec2 p){ vec2 aw=away(p,.3); p-=aw*.22+vec2(-aw.y,aw.x)*.16; vec2 q=rot(T*.018)*p*1.15; vec2 w=vec2(fb3(q*1.1+T*.03),fb3(q*1.1+vec2(4.7,2.1)-T*.026)); float a=fb3(q*.95+w*1.5+T*.016),b=fb3(q*1.05-w*1.3+vec2(8.,3.)-T*.019); vec3 C=mix(A,vec3(1.,.62,.28),.75); vec3 c=mix(A,B,smoothstep(.46,.5,a)); c=mix(c,C,smoothstep(.54,.585,b)); float e1=abs(a-.48),e2=abs(b-.562); float skin=smoothstep(.0,.035,e1)*smoothstep(.0,.035,e2); float body=.55+.6*fb3(q*2.+w*2.); c*=(.35+body)*(.5+.5*skin); c+=vec3(1)*exp(-e1*130.)*.07; return film(c*1.15); }`,
  jelly: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec3 c=A*(.035+.1*uv.y)+A*.05*fb3(p*2.+T*.03)*uv.y; for(int i=0;i<12;i++){ float f=float(i); vec2 g=vec2((h1(f+3.)*2.-1.)*h.x+.03*sin(T*.1+f),mod(h1(f+8.)*2.*h.y+T*.012*(.5+h1(f)),2.*h.y)-h.y); c+=A*.00005/(dot(p-g,p-g)+.00006)*.25; }
   for(int i=0;i<5;i++){ float f=float(i),s=.1+.075*h1(f*3.1+.7),ph=T*.62+f*1.7,pu=sin(ph); float sp=.011+.007*h1(f+6.); float span=2.*h.y+s*7.; vec2 o=vec2(h.x*.78*(-1.+.5*f)*.98+.07*sin(T*.07+f*2.),mod(h1(f*5.3+1.)*span+T*sp+.006*sin(ph-.7),span)-h.y-s*2.2); float lit=0.; for(int j=0;j<8;j++){ vec2 d=P[j].xy-o; float k=P[j].z*exp(-dot(d,d)/.5); o+=d*k*.2; lit+=k; } lit=min(lit,1.); vec2 q=(p-o)/s; q.x-=.12*sin(T*.16+f+q.y*.5); if(abs(q.x)>2.4||q.y>1.6||q.y<-4.4) continue; vec3 col=mix(A,B,fract(f*.41)); col=mix(col,vec3(1),.15+.2*lit)*(1.+.3*lit+.4*V); float wd=1.+.09*pu,ht=.86-.1*pu; vec2 b=vec2(q.x/wd,q.y/ht); float r=length(b); float hem=-.16+.05*cos(q.x*9.+f)+.1*b.x*b.x; float up=smoothstep(hem-.05,hem+.03,b.y),in_=smoothstep(1.03,.95,r)*up; float rim=pow(clamp(r,0.,1.),5.); float ribs=.72+.28*cos(b.x*13./max(.35,sqrt(max(0.,1.05-b.y*b.y)))); c+=col*in_*(.2+.75*rim+.3*ribs*(1.-r)); c+=mix(col,vec3(1),.5)*in_*exp(-dot(b-vec2(0,.12),b-vec2(0,.12))*9.)*.55; c+=col*exp(-max(r-1.,0.)*4.5)*.1*smoothstep(-1.2,.3,q.y);
     if(q.y<.1){ float d=-q.y; for(int j=0;j<7;j++){ float g=float(j)-3.; float L=2.1+1.5*h1(g+f*7.); float xx=g*.24*wd*(1.-.12*d)+(.05+.1*d)*sin(d*1.9-ph*.9+g*1.3+f); float a=exp(-pow((q.x-xx)*(13.-1.3*abs(g)),2.))*smoothstep(-.05,.25,d)*smoothstep(L,L*.25,d); c+=col*a*(abs(g)<1.5?.5:.3); } } } return film(c*1.35); }`,
  swing: `vec3 fx(vec2 uv,vec2 p){ vec2 h=R/min(R.x,R.y)*.5; vec3 c=A*(.03+.06*uv.y); float W=min(h.x*.86,1.15); for(int i=0;i<15;i++){ float f=float(i),k=f/14.; float x=(k*2.-1.)*W; float a=cos(TAU*T*(17.+f)/90.); float y=-h.y*.06+a*h.y*.52; float hd=hand(vec2(x,y),.24); float r=min(W/15.*.82,h.y*.1)*(1.+.28*hd); vec3 col=mix(A,B,k); col=mix(col,vec3(1.,.85,.6),hd*.5)*(1.+.5*hd); float tr=smoothstep(r*1.1,0.,abs(p.x-x))*smoothstep(h.y*.52+r,h.y*.1,abs(p.y+h.y*.06)); c+=col*tr*.07; vec2 d=(p-vec2(x,y))/r; float q=length(d); float sph=smoothstep(1.,.94,q); float z=sqrt(max(0.,1.-q*q)); float df=clamp(dot(vec3(d,z),normalize(vec3(-.4,.6,.75))),0.,1.); c=mix(c,col*(.28+.85*df)+vec3(1)*pow(df,22.)*.35,sph); c+=col*exp(-max(q-1.,0.)*2.6)*.11*(1.-sph); } return film(c*1.25); }`,
  breath: `vec3 fx(vec2 uv,vec2 p){ float u=mod(T,10.); float s=u<4.?u/4.:1.-(u-4.)/6.; s=s*s*(3.-2.*s); s=mix(s,K.x,K.y); float r0=.13+.22*s,r=length(p),an=atan(p.y,p.x); vec3 c=mix(A,B,.5+.5*sin(p.y*2.+T*.05))*.07; for(int i=0;i<6;i++){ float k=float(i)/6.*TAU+T*.03+s*.35; vec2 o=vec2(cos(k),sin(k))*r0*.5; float d=length(p-o)/(r0*.62); vec3 col=mix(A,B,float(i)/5.); c+=col*(smoothstep(1.02,.94,d)*.13+exp(-pow((d-.97)*16.,2.))*.13); } c+=mix(A,vec3(1),.3)*exp(-r*r/(r0*r0)*1.5)*.34; c+=mix(A,vec3(1),.35)*exp(-pow((r-.355)*120.,2.))*.13; return film(c*1.35); }`,
} satisfies Partial<Record<EffectId, string>>;
export type ShaderId = keyof typeof SRC;
const LOOK_SRC = { ...NIGHT_SRC, ...STAGE_SRC };
export type LookShader = keyof typeof LOOK_SRC;
const srcOf = (id: ShaderId | LookShader) => (id in LOOK_SRC ? LOOK_HEAD + LOOK_SRC[id as LookShader] : SRC[id as ShaderId]);
export const SHADERS = Object.keys(SRC) as ShaderId[];
export const isShader = (id: EffectId): id is ShaderId => id in SRC;

type Prog = { p: WebGLProgram; R: WebGLUniformLocation | null; T: WebGLUniformLocation | null; L: WebGLUniformLocation | null; A: WebGLUniformLocation | null; B: WebGLUniformLocation | null; P: WebGLUniformLocation | null; V: WebGLUniformLocation | null; K: WebGLUniformLocation | null };
type Gpu = { c: HTMLCanvasElement; gl: WebGLRenderingContext; progs: Map<ShaderId | LookShader, Prog | null> };
let gpu: Gpu | null | undefined;
function start(): Gpu | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas"); let gl: WebGLRenderingContext | null = null;
  try { gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" }); } catch { /* none */ }
  if (!gl || typeof gl.createShader !== "function") return null;
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.disable(gl.BLEND);
  c.addEventListener("webglcontextlost", () => { gpu = undefined; }); // after the app was in the background: start again
  return { c, gl, progs: new Map() };
}
function program(g: Gpu, id: ShaderId | LookShader): Prog | null {
  const had = g.progs.get(id); if (had !== undefined) return had;
  const { gl } = g, p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 v; void main(){ gl_Position=vec4(v,0.,1.); }"], [gl.FRAGMENT_SHADER, HEAD + srcOf(id) + TAIL]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn(`Effect ${id}:`, gl.getShaderInfoLog(s));
  }
  gl.bindAttribLocation(p, 0, "v"); gl.linkProgram(p);
  const u = (k: string) => gl.getUniformLocation(p, k), out = gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, R: u("R"), T: u("T"), L: u("L"), A: u("A"), B: u("B"), P: u("P"), V: u("V"), K: u("K") } : null;
  g.progs.set(id, out); return out;
}

/** Keeps things smooth: slow frames make the pictures smaller before they are stretched to fit, which hardly shows. */
export function pacer() {
  let q = 1, avg = 16, last = 0, wait = 0;
  return (now: number): number => {
    const d = now - last; if (d < 4) return q; last = now;
    if (d > 250) { wait = 30; return q; } // a pause, not a slow frame
    avg += (d - avg) * 0.06;
    if (--wait > 0) return q;
    if (avg > 27 && q > 0.4) { q = Math.max(0.4, q * 0.8); wait = 45; } else if (avg < 18 && q < 1) { q = Math.min(1, q * 1.06); wait = 240; }
    return q;
  };
}
const pace = pacer(); let fixed: number | undefined;
/** For tests and pictures: stop adjusting. */
export const fixQuality = (q?: number) => { fixed = q; };

export const rgbOf = (hex: string): [number, number, number] => { const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16) || 0; return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
/** A colour that sits well beside this one, for effects that need two. */
export function partner([r, g, b]: [number, number, number]): [number, number, number] {
  // a third of a turn of hue toward its neighbour, keeping its lightness: YIQ makes that a plain rotation
  const y = 0.299 * r + 0.587 * g + 0.114 * b, i = 0.596 * r - 0.274 * g - 0.322 * b, q = 0.211 * r - 0.523 * g + 0.312 * b, a = -0.85, I = i * Math.cos(a) - q * Math.sin(a), Q = i * Math.sin(a) + q * Math.cos(a);
  return [y + 0.956 * I + 0.621 * Q, y - 0.272 * I - 0.647 * Q, y - 1.106 * I + 1.703 * Q].map((v) => Math.min(1, Math.max(0, v))) as [number, number, number];
}

/** What the person is doing, with places in short sides of the box (w by h of them). */
export type Playing = { hands: Hand[]; w: number; h: number; hum: number; breath: { at: number; follow: number } | null };
const spots = new Float32Array(24);
/** Paint one effect into a box. False when this device can't, so the drawn version is used. */
export function shade(ctx: CanvasRenderingContext2D, id: ShaderId | LookShader, b: { x: number; y: number; w: number; h: number }, colour: string, t: number, level: number, play: Playing | null = null, second?: string): boolean {
  if (gpu === undefined) gpu = start();
  if (!gpu || gpu.gl.isContextLost()) return false;
  const pr = program(gpu, id); if (!pr || b.w < 1 || b.h < 1) return !!pr;
  const { c, gl } = gpu, k = Math.abs(ctx.getTransform().a) || 1, big = Math.max(b.w, b.h) * k, q = (Math.min(big, 800) / big) * k * (fixed ?? pace(performance.now()));
  const w = Math.max(8, Math.round(b.w * q)), h = Math.max(8, Math.round(b.h * q));
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  gl.viewport(0, 0, w, h); gl.useProgram(pr.p);
  const a = rgbOf(colour), two = second ? rgbOf(second) : band().tint ? rgbOf(band().c2 ?? C2) : partner(a);
  gl.uniform2f(pr.R, w, h); gl.uniform1f(pr.T, t); gl.uniform1f(pr.L, level); gl.uniform3f(pr.A, ...a); gl.uniform3f(pr.B, ...two);
  spots.fill(0); play?.hands.slice(0, 8).forEach((q, i) => spots.set([q.x - play.w / 2, play.h / 2 - q.y, q.s], i * 3));
  gl.uniform3fv(pr.P, spots); gl.uniform1f(pr.V, play?.hum ?? 0); gl.uniform2f(pr.K, play?.breath?.at ?? 0, play?.breath?.follow ?? 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, 0, c.height - h, w, h, b.x, b.y, b.w, b.h);
  return true;
}

let near: HTMLCanvasElement | null = null, wide: HTMLCanvasElement | null = null;
/** The glow a camera sees round bright things. Only what's bright spreads, so dark stays black on the wall. */
export function bloom(ctx: CanvasRenderingContext2D, pic: HTMLCanvasElement, w: number, h: number, much = 1) {
  near ??= document.createElement("canvas"); wide ??= document.createElement("canvas");
  const small = (c: HTMLCanvasElement, from: HTMLCanvasElement, long: number, square: boolean) => {
    const s = Math.min(1, long / Math.max(pic.width, pic.height)), cw = Math.max(2, Math.round(pic.width * s)), ch = Math.max(2, Math.round(pic.height * s));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const k = c.getContext("2d"); if (!k) return false;
    k.imageSmoothingEnabled = true; k.imageSmoothingQuality = "high"; k.globalCompositeOperation = "source-over"; k.fillStyle = "#000"; k.fillRect(0, 0, cw, ch); k.drawImage(from, 0, 0, cw, ch);
    if (square) { k.globalCompositeOperation = "multiply"; k.drawImage(c, 0, 0); }
    return true;
  };
  if (!small(near, pic, 150, true) || !small(wide, near, 30, false)) return;
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.globalAlpha = 0.3 * much; ctx.drawImage(near, 0, 0, w, h); ctx.globalAlpha = 0.4 * much; ctx.drawImage(wide, 0, 0, w, h);
  ctx.restore();
}
