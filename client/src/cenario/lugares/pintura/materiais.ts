// OS MATERIAIS, assados uma vez por tamanho: madeira, pedra, rocha, papel, metal, folhas, engrenagens e telhados. A luz vem do alto à esquerda, como no
// resto do programa, e nada tem contorno preto.
import { ASSA, relevo } from './base'

const MADEIRA = `
// Tábua com veio, nó e uma leve diferença de tom entre vizinhas. p em pontos, ao longo do veio = y.
vec3 madeira(vec2 p, vec3 tom, float larg, out float junta){
  float id=floor(p.x/larg); float x=fract(p.x/larg); float s=h1(vec2(id,3.)); vec2 q=vec2(p.x, p.y+s*900.);
  float onda=fbm(vec2(q.x*.022+s*9., q.y*.0032))*7.; float no=0.; for(int i=0;i<2;i++){ vec2 c=vec2((id+.3+.4*h1(vec2(id,float(i)+5.)))*larg, (floor(q.y/520.)+h1(vec2(id+floor(q.y/520.),float(i))))*520.); float d=length((q-c)*vec2(1.,.42)); no+=exp(-d/(larg*.10)); onda+=2.6*exp(-d/(larg*.20)); }
  float veio=.5+.5*sin((q.x*.10+onda*5.2)*1.15); float fino=fbm(vec2(q.x*.55,q.y*.018)); float poro=smoothstep(.62,.80,fbm(vec2(q.x*.9,q.y*.035)));
  junta=smoothstep(.0,.03,x)*smoothstep(1.,.97,x);
  vec3 c=tom*(.72+.34*veio*.55+.42*(fino-.35)+.16*(s-.5)); c*=1.-.30*poro; c=mix(c,tom*.34,clamp(no*.8,0.,.8)); c*=mix(.30,1.,junta); c+=tom*.16*smoothstep(.10,.03,x)*junta; return max(c,0.); }
`
const PEDRA = `
// Parede de blocos com quina quebrada. Devolve cor e, em w, o relevo.
vec4 blocos(vec2 p, vec2 t, vec3 tom){
  float l=floor(p.y/t.y); p.x+=t.x*.5*mod(l,2.)+t.x*.16*(h1(vec2(l,4.))-.5); vec2 id=vec2(floor(p.x/t.x),l); vec2 q=p-(id+.5)*t; vec2 m=t*.5-t.y*.035;
  vec2 d=abs(q)-m+t.y*.09; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-t.y*.09; s+=(fbm(p*.055)-.5)*t.y*.07;
  float cheio=smoothstep(0.,-t.y*.05,s); float g=fbm(p*.045+id*3.); float f=fbm(p*.21);
  vec3 c=tom*(.72+.34*g+.22*(f-.5)+.20*(h1(id)-.5)); c=mix(tom*.30,c,cheio); float lasca=smoothstep(.70,.78,fbm(p*.03+id*9.)); c*=1.-.14*lasca; return vec4(c, cheio*(.7+.3*g)+f*.12); }
`
const FOLHAS = `
float folha(vec2 p, vec2 a, float ang, float t, out float nerv){ vec2 q=gira(p-a,-ang); q.x/=t; q.y/=t; float x=q.x; nerv=0.; if(x<0.||x>1.) return 1.; float w=.30*pow(sin(3.1416*pow(x,.78)),.9)+.0; w*=1.+.04*sin(x*46.); nerv=smoothstep(.022,.0,abs(q.y))+.5*smoothstep(.02,.0,abs(fract(x*7.-abs(q.y)*5.)-.5)*.14)*step(abs(q.y),w); return (abs(q.y)-w)*t; }
`
const PLACA = `${ASSA}${MADEIRA}
uniform float uTipo;
// O chanfro pega a luz pela borda mais próxima: em cima e à esquerda clareia, embaixo e à direita escurece.
float quina(vec2 p, vec2 T, float claro, float escuro){ vec2 m=min(p,T-p); return m.y<=m.x?(p.y<T.y*.5?claro:-escuro):(p.x<T.x*.5?claro*.45:-escuro*.5); }
void main(){ vec2 T=uTela/uPt; vec2 p=px/uPt; vec4 R=vec4(5.,5.,T-10.); float f=fbm(p*.03), g=fbm(p*.16); vec3 c=vec3(0.); float a=0.; float d;
  if(uTipo<1.5){ d=caixa(p,R,10.); vec2 k=abs(p-T*.5)-T*.5+22.; float rec=length(max(k,0.))-14.; d=max(d,-(length(abs(p-T*.5)-T*.5+5.)-17.)); c=vec3(.70,.49,.21)*(.62+.30*fbm(vec2(p.x*.012,p.y*1.1))+.34*smoothstep(T.y,0.,p.y)); c=mix(c,c*vec3(.62,.66,.52),smoothstep(.56,.8,f)*.45); float b=smoothstep(-7.,-1.,d); c*=1.+b*quina(p,T,.55,.42); float fi=abs(d+15.)-1.1; c*=1.-.45*smoothstep(.8,-.8,fi); c+=vec3(.9,.7,.4)*.20*smoothstep(.8,-.8,fi-1.4)*step(0.,fi); for(int s=-1;s<=1;s+=2){ vec2 q=p-vec2(T.x*.5+float(s)*(T.x*.5-34.),T.y*.5); float r=length(q)-7.; c*=1.-.5*smoothstep(4.,0.,length(q-1.8)-7.)*step(0.,r); c=mix(c,vec3(.80,.60,.30)*(.45+1.*max(0.,dot(normalize(vec3(q/7.,.7)),LUZ))),smoothstep(.7,-.7,r)); c=mix(c,vec3(.18,.11,.05),smoothstep(.6,-.6,max(abs(q.x*.8-q.y*.6)-.9,r+1.2))); } }
  else if(uTipo<2.5){ d=caixa(p,R,8.)+(fbm(p*.05)-.45)*11.; c=uCor*(.66+.40*f+.26*(g-.5)); float b=smoothstep(-12.,-1.,d); c*=1.+b*(quina(p,T,.34,.45)); c*=1.-.35*smoothstep(1.6,.0,abs(fbm(p*.018+3.)-.5)*60.)*.55; }
  else if(uTipo<3.5){ float j; d=caixa(p,R,5.)+(fbm(vec2(p.x*.02,p.y*.16))-.5)*5.*smoothstep(40.,0.,min(p.x,T.x-p.x)); c=madeira(p.yx+vec2(0.,40.),uCor,T.y*.5,j); float b=smoothstep(-6.,-1.,d); c*=1.+b*quina(p,T,.42,.40); for(int s=-1;s<=1;s+=2){ vec2 q=p-vec2(T.x*.5+float(s)*(T.x*.5-30.),T.y*.5); float r=length(q)-6.; c=mix(c,vec3(.30,.27,.25)*(.5+1.3*max(0.,dot(normalize(vec3(q/6.,.7)),LUZ))),smoothstep(.7,-.7,r)); } }
  else if(uTipo<4.5){ d=caixa(p,R,2.)+(fbm(p*.045)-.4)*12.; c=vec3(.90,.81,.62)*(.84+.22*f+.08*(g-.5)); c=mix(c,vec3(.62,.44,.26),smoothstep(-26.,0.,d)*.55); }
  else if(uTipo<5.5){ d=caixa(p,R,6.); c=vec3(.46,.48,.50)*(.62+.34*fbm(vec2(p.x*.010,p.y*1.3))+.30*smoothstep(T.y,0.,p.y)); c=mix(c,vec3(.36,.22,.14),smoothstep(.60,.82,f)*.5); float b=smoothstep(-6.,-1.,d); c*=1.+b*quina(p,T,.5,.45); vec2 k=abs(p-T*.5)-T*.5+22.; float r=length(k)-7.; c*=1.-.5*smoothstep(4.,0.,length(k-1.5*sign(T*.5-p)*-1.)-7.)*step(0.,r); vec2 q=k*sign(p-T*.5); c=mix(c,vec3(.52,.53,.54)*(.45+1.1*max(0.,dot(normalize(vec3(q/7.,.7)),LUZ))),smoothstep(.7,-.7,r)); }
  else if(uTipo<6.5){ vec2 q=(p-T*.5)/(T*.5); d=(length(vec2(pow(abs(q.x),3.2),pow(abs(q.y),2.)))-.86+(f-.5)*.24)*T.y*.5; c=vec3(.76,.62,.43)*(.74+.24*f+.18*(h1(floor(px/1.6))-.5)+.05*sin(p.y*.38+8.*f)); c*=.80+.2*smoothstep(0.,-20.,d); a=smoothstep(4.,-16.,d); }
  else if(uTipo<7.5){ d=caixa(p,R,14.)+(fbm(p*vec2(.03,.09))-.45)*16.; float sul=fbm(vec2(p.x*.018,p.y*.13)+fbm(p*.02)*2.); c=mix(vec3(.20,.14,.09),vec3(.44,.33,.22),smoothstep(.30,.62,sul)); float mi=smoothstep(.06,.0,abs(p.y/T.y-.53+.03*sin(p.x*.02))-.34); vec3 al=vec3(.66,.52,.34)*(.82+.30*fbm(vec2(p.x*.012,p.y*.35))); c=mix(c,al,mi); float mu=smoothstep(.55,.72,fbm(p*.03+8.))*smoothstep(.2,1.,abs(p.y/T.y-.5)*2.2); c=mix(c,vec3(.34,.44,.16)*(.6+.8*g),mu*.85); c*=1.+smoothstep(-7.,-1.,d)*quina(p,T,.3,.4); }
  else { float j; d=caixa(p,R,5.)+(fbm(p*vec2(.03,.12))-.5)*9.; c=madeira(p.yx+vec2(9.,240.),vec3(.23,.17,.14),T.y*.5,j)*(.6+.55*f); float rac=celula(p*vec2(.022,.05)+fbm(p*.02)*2.).y; c*=.70+.30*smoothstep(.0,.10,rac); c*=1.+smoothstep(-6.,-1.,d)*quina(p,T,.4,.4); }
  if(uTipo<5.5||uTipo>6.5) a=smoothstep(.9,-.9,d); cor=vec4(max(c,0.)*a,a); }`
export const MATERIAIS: Record<string, string> = {
  /** Porta, tábua e parede de tábua. uTab = largura da tábua; uDeitada vira o veio. */
  assarMadeira: `${ASSA}${MADEIRA}
uniform float uTab; uniform float uDeitada;
void main(){ vec2 p=px/uPt; if(uDeitada>.5) p=p.yx; float j; vec3 c=madeira(p,uCor,uTab,j); cor=vec4(c,1.); }`,

  /** Uma folha da porta grande: tábuas, três ferros forjados com cravos, a argola. uLado = 1 na folha da direita. */
  assarPorta: `${ASSA}${MADEIRA}
uniform float uLado;
vec4 ferro(vec4 c, float s, vec2 p, float bri){ float a=smoothstep(.8,-.8,s); float b=smoothstep(-5.,0.,s); vec3 f=vec3(.135,.13,.135)*(.75+.7*fbm(p*.09))+vec3(.10,.095,.09)*bri*b; return vec4(mix(c.rgb,f,a),1.); }
void main(){ vec2 T=uTela/uPt; vec2 p=px/uPt; if(uLado>.5) p.x=T.x-p.x; float j; vec4 c=vec4(madeira(p+vec2(uLado*77.,uLado*300.),uCor,T.x/5.2,j),1.);
  float bo=min(min(p.x,T.x-p.x+4.),min(p.y,T.y-p.y)); float moldura=smoothstep(34.,31.,bo); float jj; vec3 mm=madeira(abs(p.x-T.x*.5)>T.x*.5-34.?p*vec2(1.,1.)+500.:p.yx+300.,uCor*.86,90.,jj); c.rgb=mix(c.rgb,mm,moldura); c.rgb*=1.-.55*smoothstep(8.,0.,abs(bo-36.))*step(33.,bo);
  for(int i=0;i<3;i++){ float y=T.y*(.17+.33*float(i)); vec2 q=p-vec2(0.,y); float w=23.*(1.-.42*q.x/T.x); float s=max(abs(q.y)-w,q.x-T.x*.80); vec2 v=q-vec2(T.x*.80,0.); float vol=abs(length(v-vec2(-4.,-20.*sign(q.y)*-1.))-21.)-6.; s=min(s,max(vol,-v.x-14.)); s=min(s,abs(v.x+abs(v.y)*.8-22.)>9.?99.:abs(v.y)-34.);
    float som=smoothstep(12.,0.,s-0.)*.55*step(0.,s); c.rgb*=1.-som; c=ferro(c,s,p,smoothstep(0.,-w,q.y)*2.6-.4);
    for(int k=0;k<4;k++){ vec2 g=q-vec2(26.+T.x*.19*float(k),0.); float d=length(g)-9.5; c.rgb*=1.-.5*smoothstep(6.,0.,length(g-vec2(2.,3.))-9.5)*step(0.,d); c.rgb=mix(c.rgb,vec3(.17,.165,.165)+vec3(.55,.52,.48)*pow(max(0.,dot(normalize(vec3(g/9.5,sqrt(max(.02,1.-dot(g,g)/90.)))),LUZ)),3.),smoothstep(.8,-.8,d)); } }
  vec2 a=p-vec2(T.x-62.,T.y*.535); float an=abs(length(a-vec2(0.,30.))-33.)-5.5; float ch=length(a*vec2(1.,.8))-15.; c.rgb*=1.-.55*smoothstep(9.,0.,min(abs(length(a-vec2(4.,37.))-33.)-5.5,ch))*step(0.,min(an,ch)); vec2 n=normalize(a-vec2(0.,30.)); float lb=.5+.5*dot(n,normalize(LUZ.xy))*sign(length(a-vec2(0.,30.))-33.);
  c.rgb=mix(c.rgb,vec3(.42,.29,.13)*(.55+1.1*pow(lb,2.)),smoothstep(.8,-.8,an)); c.rgb=mix(c.rgb,vec3(.40,.28,.13)*(.5+1.3*max(0.,dot(normalize(vec3(a/15.,.6)),LUZ))),smoothstep(.8,-.8,ch));
  c.rgb*=.80+.28*smoothstep(T.y,0.,p.y); cor=c; }`,

  /** Moldura de quadro: quatro tábuas em esquadria, filete de latão por dentro, cantoneiras. O meio é furado. */
  assarMoldura: `${ASSA}${MADEIRA}
uniform float uGrossa;
void main(){ vec2 T=uTela/uPt; vec2 p=px/uPt; float g=uGrossa; vec2 b=min(p,T-p); float d=min(b.x,b.y); bool alto=b.y<b.x; bool escura=alto?p.y>T.y*.5:p.x>T.x*.5; float j; vec3 c=madeira(alto?vec2(p.y*1.+7.,p.x):vec2(p.x,p.y+99.),uCor,300.,j);
  float t=d/g; float perfil=t<.16?mix(.55,1.35,t/.16):t<.62?mix(1.12,.80,(t-.16)/.46):t<.74?mix(.50,.62,(t-.62)/.12):1.; perfil*=escura?.66:1.12; c*=perfil; c*=1.-.6*smoothstep(1.3,0.,abs(b.x-b.y))*step(t,.74);
  float me=step(.74,t); float tm=(t-.74)/.26; float r=sin(clamp(tm,0.,1.)*3.1416); vec3 la=vec3(.72,.50,.22)*(.42+.95*pow(r,1.4))*(escura?.72:1.12)*(.9+.2*fbm(p*.5)); la+=vec3(1.,.9,.65)*.35*pow(r,9.)*(escura?.35:1.); c=mix(c,la,me);
  vec2 k=b-g*.37; float pr=length(k)-g*.13; c*=1.-.45*smoothstep(3.,0.,length(k-1.5)-g*.13)*step(0.,pr); c=mix(c,vec3(.70,.50,.24)*(.5+1.1*max(0.,dot(normalize(vec3(k/(g*.13),.7)),LUZ))),smoothstep(.7,-.7,pr)); c=mix(c,vec3(.16,.10,.05),smoothstep(.7,-.7,max(abs(k.x-k.y)-1.1,pr+1.5)));
  float a=smoothstep(g+.6,g-.6,d)*smoothstep(-.2,1.2,d); cor=vec4(c*a,a); }`,

  /** Paredes de pedra, chão, laje. */
  assarPedra: `${ASSA}${PEDRA}
uniform vec2 uBloco;
float al(vec2 p){ return blocos(p/uPt,uBloco,vec3(1.)).w*9.*uPt; } ${relevo('al', '1.6')}
void main(){ vec4 b=blocos(px/uPt,uBloco,uCor); float l=max(0.,dot(normalDe(px),LUZ)); cor=vec4(b.rgb*(.42+.86*l),1.); }`,

  /** A boca da caverna. RGB = pedra sem luz, A = relevo, para a tocha acender na hora. */
  assarRocha: `${ASSA}
float al(vec2 p){ vec2 q=p*.0042+vec2(fbm(p*.004),fbm(p*.004+7.))*.55; vec3 c=celula(q*1.5); float g=smoothstep(.0,.42,c.y); return g*.46+c.z*.13+fbm(q*3.4)*.30+fbm(p*.05)*.13; }
void main(){ vec2 p=px/uPt; float a=al(p); vec3 c=uCor*(.55+.75*fbm(p*.012))*(.70+.42*fbm(p*.09)); c=mix(c*vec3(.62,.66,.80),c,smoothstep(.2,.75,a)); cor=vec4(c,clamp(a,0.,1.)); }`,

  /** Papel velho: fibras, manchas e a beira roída. A = recorte. */
  assarPapel: `${ASSA}
uniform float uRoido;
void main(){ vec2 T=uTela/uPt; vec2 p=px/uPt; float f=fbm(p*.012), g=fbm(p*vec2(.35,.10)), h=fbm(p*.06+20.); vec3 c=uCor*(.86+.20*f+.07*(g-.5)+.08*(h-.5)); float d=min(min(p.x,T.x-p.x),min(p.y,T.y-p.y)); float b=d-uRoido*(6.*fbm(p*.035)+5.*fbm(p*.13)-1.);
  c=mix(c,c*vec3(.70,.54,.36),smoothstep(70.,0.,b)*.62*uRoido); float ma=smoothstep(.60,.66,fbm(p*.007+5.)); c*=1.-.07*ma*uRoido; c*=1.-.10*smoothstep(.012,.0,abs(fract(p.x/T.x*4.)-.5)*.25)*uRoido; float a=mix(1.,smoothstep(0.,1.4,b),uRoido); cor=vec4(c*a,a); }`,

  /** Chapa de ferro com arrebites e juntas. */
  assarChapa: `${ASSA}
uniform vec2 uPlaca;
void main(){ vec2 p=px/uPt; vec2 id=floor(p/uPlaca), q=p-(id+.5)*uPlaca; vec2 e=uPlaca*.5-abs(q); float d=min(e.x,e.y); float esc=fbm(vec2(p.x*.02+id.y*7.,p.y*.9))*.5+fbm(p*.03+id*5.)*.5; vec3 c=uCor*(.60+.55*esc)*(.92+.14*h1(id)); float fer=smoothstep(.56,.78,fbm(p*.014+id*3.)); c=mix(c,vec3(.33,.19,.11)*(.6+.8*fbm(p*.11)),fer*.55); c*=smoothstep(0.,5.,d)*.75+.25; c+=uCor*.35*smoothstep(3.,0.,abs(d-6.5))*step(q.x*.6+q.y,0.); c*=1.-.35*smoothstep(3.,0.,abs(d-6.5))*step(0.,q.x*.6+q.y);
  vec2 n=max(vec2(3.),floor(uPlaca/64.)); vec2 t=(uPlaca-44.)/n; vec2 g=abs(q)-0.; vec2 s=vec2(0); vec2 z=q+uPlaca*.5-22.; vec2 k=round(z/t); bool bor=k.x<.5||k.x>n.x-.5||k.y<.5||k.y>n.y-.5; if(bor){ vec2 r=z-k*t; float a=length(r)-8.; c*=1.-.55*smoothstep(7.,0.,length(r-vec2(2.5,3.5))-8.)*step(0.,a); vec3 nn=normalize(vec3(r/8.,sqrt(max(.03,1.-dot(r,r)/64.)))); c=mix(c,uCor*(.45+1.0*max(0.,dot(nn,LUZ)))+vec3(.55)*pow(max(0.,dot(nn,normalize(LUZ+vec3(0,0,1)))),24.),smoothstep(.8,-.8,a)); }
  cor=vec4(c,1.); }`,

  /** Três engrenagens de latão e aço (quadros 0 a 2) e um ferrolho (quadro 3), lado a lado. */
  assarRodas: `${ASSA}
void main(){ vec2 C=vec2(uTela.x*.25,uTela.y); float k=floor(px.x/C.x); vec2 p=(vec2(mod(px.x,C.x),px.y)-C*.5)/(C.y*.5); float aa=2.4/C.y; vec3 tom=k<.5?vec3(.72,.51,.24):k<1.5?vec3(.52,.50,.48):k<2.5?vec3(.62,.36,.20):vec3(.60,.62,.64); float s; float r=length(p), a=atan(p.y,p.x);
  if(k<2.5){ float n=k<.5?20.:k<1.5?14.:11.; float de=smoothstep(-.32,.32,cos(a*n)); float R=.84+.11*de; s=r-R; float aro=k<.5?.62:.58; float br=k<.5?6.:k<1.5?5.:4.; float va=max(r-aro,.27-r); float am=abs(mod(a+.4,6.2832/br)-3.1416/br); float raio=(3.1416/br-am)*r-.075; va=max(va,-raio); s=max(s,-va+.0); s=max(s,.10-r); }
  else { vec2 q=abs(p-vec2(0.,0.))-vec2(.90,.25); s=length(max(q,0.))+min(max(q.x,q.y),0.)-.05; }
  float alma=smoothstep(aa,-aa,s); float bi=smoothstep(-.055,-.0,s); vec2 dir=k<2.5?vec2(cos(a),sin(a)):vec2(0.,sign(p.y)); float f=fbm(k<2.5?vec2(r*46.,a*1.2+k):p*vec2(3.,40.)); vec3 c=tom*(.62+.40*f); float l=k<2.5?.5+.5*sin(a*2.+1.2):.5-.5*p.y*2.4; c*=.70+.42*l; vec2 lz=normalize(LUZ.xy); float aresta=dot(dir,lz)*(r>.5||k>2.5?1.:-1.); c*=1.+bi*aresta*.75; if(k<2.5){ c*=1.-.35*smoothstep(.02,.0,abs(r-.74)-.004); c=mix(c,tom*1.25*(.6+.5*l),smoothstep(aa,-aa,abs(r-.19)-.055)); }
  if(k>2.5){ float y=p.y/.30; float cil=sqrt(max(0.,1.-y*y)); c=tom*(.20+.55*cil)*(.90+.16*f)+vec3(.95,.98,1.)*.55*exp(-pow((y+.42)*5.,2.)); float an=min(abs(abs(p.x)-.62),abs(abs(p.x)-.74)); c*=1.-.6*smoothstep(.022,.008,an); c*=1.-.35*smoothstep(.80,.95,abs(p.x)); }
  cor=vec4(c*alma,alma); }`,

  /** Galhos e tufos de folha: oito retalhos, do mais claro ao mais escuro. A raiz fica no meio da borda esquerda. */
  assarFolhas: `${ASSA}${FOLHAS}
void main(){ vec2 C=uTela/vec2(4.,2.); vec2 id=floor(px/C); float k=id.x+id.y*4.; vec2 p=(px-id*C)/C.y; p.x*=1.; float aa=1.8/C.y; vec4 c=vec4(0.); float s=h1(vec2(k,1.))*40.; bool galho=k<5.5;
  vec2 A=vec2(-.02,.5), B=vec2(.90,.5+.16*(h1(vec2(k,2.))-.5)); float cur=.10*(h1(vec2(k,8.))-.5);
  if(galho){ float x=clamp(p.x,0.,.90); float yy=.5+(B.y-.5)*x+cur*sin(x*3.4)*2.; float e=abs(p.y-yy)-mix(.020,.004,x); float a=smoothstep(aa,-aa,max(e,p.x-.88)); vec3 t=mix(vec3(.30,.22,.14),vec3(.18,.14,.10),smoothstep(-.02,.02,p.y-yy)); c=vec4(t*a,a); }
  for(int i=0;i<44;i++){ float f=float(i); vec2 b; float an; float t; if(galho){ float x=.06+.82*f/44.; b=vec2(x,.5+(B.y-.5)*x+cur*sin(x*3.4)*2.); float la=mod(f,2.)*2.-1.; an=la*(1.05-.55*x+.35*(h1(vec2(f,s))-.5)); t=.20+.13*h1(vec2(f,s+2.))-.09*abs(x-.45); if(f>41.) an*=.2; } else { b=vec2(.12+.55*h1(vec2(f,s)),.22+.56*h1(vec2(f,s+4.))); an=(h1(vec2(f,s+5.))-.5)*2.4+(b.y-.5)*1.4; t=.17+.13*h1(vec2(f,s+2.)); }
    float ne; float d=folha(p,b,an,t,ne); float a=smoothstep(aa,-aa,d); if(a<=0.) continue; vec2 q=gira(p-b,-an)/t; float lado=smoothstep(-.02,.02,-q.y*sign(cos(an))); vec3 g=mix(vec3(.20,.34,.12),vec3(.44,.56,.20),h1(vec2(f,s+7.))*.8); g=mix(g,vec3(.62,.60,.22),step(.88,h1(vec2(f,s+3.)))*.7); g*=.66+.38*lado+.34*q.x; g=mix(g,g*1.45,ne*.30); g*=.55+.45*f/44.; c=mix(c,vec4(g,1.),a); }
  cor=c; }`,

  /** Quatro ruas de telhado, da mais longe (em cima) à mais perto. Tudo em cinza: a cor vem da imagem na hora. A = recorte, B = janela acesa. */
  assarTelhados: `${ASSA}
void main(){ float L=floor(px.y/(uTela.y*.25)); vec2 p=vec2(px.x,px.y-L*uTela.y*.25)/(uTela.y*.25); float aa=1.6/(uTela.y*.25); float larg=uTela.x/(uTela.y*.25); float n=L<.5?17.:L<1.5?12.:L<2.5?8.:5.; float a=0., v=0., j=0.;
  for(int t=0;t<2;t++) for(int i=-1;i<18;i++){ float f=float(i); if(f>n) break; float T=float(t); float s=h1(vec2(f+T*50.,L+3.)); float w=larg/n*(.62+.42*s); float x=(f+.5+.5*T+.3*(h1(vec2(f,L+T))-.5))*larg/n; float y=.46-.20*s+T*.20; float m=w*(.42+.24*h1(vec2(f,L+7.+T))); vec2 q=p-vec2(x,y); bool frente=h1(vec2(f,L+11.+T))>.45;
    float te=frente?max(-q.y+abs(q.x)*m*1.9/w*1.05, q.y-m):max(max(-q.y,q.y-m*.72),abs(q.x)-w*.5-q.y*.20); if(frente) te=max(te,abs(q.x)-w*.56);
    float co=max(abs(q.x)-w*.47,(frente?m*.0+abs(q.x)*m*1.9/w*1.05+.02:m*.70)-q.y); co=max(co,-(q.y-.0));
    float ch=h1(vec2(f,L+21.+T))>.55?9.:max(abs(q.x-w*.20*(s>.5?1.:-1.))-.030,max(-q.y-.05,q.y-m*.55)); float cap=max(abs(q.x-w*.20*(s>.5?1.:-1.))-.040,abs(q.y+.05)-.012); ch=ch>8.?9.:min(ch,cap);
    float ac=smoothstep(aa,-aa,ch); v=mix(v,.40,ac); a=max(a,ac);
    float ab=smoothstep(aa,-aa,co); if(ab>0.){ v=mix(v,.30+.05*s,ab); a=max(a,ab); j=mix(j,0.,ab); vec2 g=vec2(w*.24,.15); vec2 z=q-vec2(0.,m+.05); vec2 c=round(z/g); vec2 r=abs(z-c*g)-vec2(w*.052,.040); float ja=max(r.x,r.y); if(abs(c.x)<1.5&&c.y>-.5&&c.y<3.) { float ac2=step(.45,h1(vec2(c.x+f*9.,c.y+L*5.+T))); float am=smoothstep(aa,-aa,ja)*ab; v=mix(v,.16,am); j=max(j,am*ac2); } }
    float at=smoothstep(aa,-aa,te); if(at>0.){ float te2=.52+.20*(q.x<0.?1.:-.5)*(frente?1.:0.)+.10*(1.-q.y/m)-.10*step(.80,fract(q.y*44.))-.05*h1(vec2(floor(q.x*60.),floor(q.y*44.))); v=mix(v,te2,at); a=max(a,at); j*=1.-at; } }
  float chao=smoothstep(.72,.80,p.y); a=max(a,chao); v=mix(v,.28,chao*(1.-step(.01,v))); cor=vec4(v*a,(L+1.)/8.*a,j*a,a); }`,

  /** A base do letreiro. uTipo: 1 latão, 2 pedra, 3 madeira pintada, 4 papel, 5 aço, 6 areia, 7 casca, 8 tábua queimada. A = recorte. */
  /** Uma placa por programa: juntas, as oito compilavam em 1,4 s; separadas, cada letreiro só espera a dele. */
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((tipo) => [`assarPlaca${tipo}`, PLACA.replace('uniform float uTipo;', `const float uTipo=${tipo}.;`)])),
}
