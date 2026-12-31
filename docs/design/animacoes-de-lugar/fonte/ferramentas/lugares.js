// Os lugares de prova, pintados em conta para este protótipo: nenhum vem de fora. O olhar.mjs os transforma em WebP (node ferramentas/olhar.mjs lugares).
import { ASSA } from '../pintura/base.js'

const TERRA = `${ASSA}
float serra(float x, float base, float alt, float f, float s){ return base-alt*(fbm(vec2(x*f+s, s*3.1))-.5)*2.; }
vec3 mistura3(vec3 a, vec3 b, vec3 c, float t){ return t<.5 ? mix(a,b,t*2.) : mix(b,c,t*2.-1.); }
float quadrado(vec2 p, vec2 c, vec2 m){ vec2 d=abs(p-c)-m; return max(d.x,d.y); }
// Casa vista de frente: corpo, telhado de duas águas e uma janela acesa.
void casa(inout vec3 k, vec2 p, vec2 pe, float t, vec3 parede, vec3 telha, float luz, float aa){
  float corpo=quadrado(p, pe-vec2(0,t*.5), vec2(t*.52,t*.5)); k=mix(k, parede*(.86+.14*step(pe.x,p.x)), smoothstep(aa,-aa,corpo));
  vec2 q=p-(pe-vec2(0,t)); float tel=max(q.y, -q.y+abs(q.x)*1.05-t*.72); k=mix(k, telha*(.8+.28*step(q.x,0.)+.08*sin(q.y*900.)), smoothstep(aa,-aa,tel));
  float j=quadrado(p, pe-vec2(t*.05,t*.56), vec2(t*.1,t*.14)); k=mix(k, mix(vec3(.16,.13,.14), vec3(1.,.78,.38), luz), smoothstep(aa,-aa,j));
  k+=vec3(.9,.5,.16)*luz*.16*exp(-length((p-pe+vec2(0,t*.56))/t)*2.4);
}
void torre(inout vec3 k, vec2 p, vec2 pe, vec2 m, vec3 pedra, vec3 telha, float luz, float aa){
  float c=quadrado(p, pe-vec2(0,m.y), m); vec2 b=vec2(floor(p.y/(m.x*.36)), 0.); b.y=floor(p.x/(m.x*.6)+.5*mod(b.x,2.));
  k=mix(k, pedra*(.72+.4*smoothstep(1.,-1.,(p.x-pe.x)/m.x))*(.92+.14*h1(b)), smoothstep(aa,-aa,c));
  vec2 q=p-(pe-vec2(0,m.y*2.)); float t=max(q.y, -q.y+abs(q.x)*2.1-m.x*2.7); k=mix(k, telha*(.75+.4*step(q.x,0.)), smoothstep(aa,-aa,t));
  float j=quadrado(p, pe-vec2(0,m.y*1.56), vec2(m.x*.18,m.x*.36)); k=mix(k, mix(vec3(.12),vec3(1.,.8,.42),luz), smoothstep(aa,-aa,j));
}
float pinho(vec2 p, vec2 pe, float t){ vec2 q=(p-pe)/t; float y=-q.y; if(y<0.||y>1.) return 1.; float d=mod(y*5.,1.); return abs(q.x)-(1.-y)*.24*(.7+.45*(1.-d))-.012; }
`
export const LUGARES = {
  vale: { w: 1440, h: 900, frag: `${TERRA}
void main(){ vec2 u=px/uTela; float r=uTela.x/uTela.y; vec2 p=vec2(u.x*r,u.y); float aa=1.2/uTela.y;
  vec3 k=mistura3(vec3(.20,.27,.43), vec3(.88,.55,.42), vec3(1.,.83,.55), smoothstep(-.05,.62,u.y));
  float nuv=smoothstep(.5,.78,fbm(vec2(p.x*1.7,p.y*5.5)+2.)); k=mix(k, vec3(1.,.74,.56), nuv*.55*smoothstep(.6,.1,u.y));
  vec2 sol=vec2(r*.67,.43); k+=vec3(1.,.72,.36)*(.85*exp(-length(p-sol)*7.)+.5*smoothstep(.052,.048,length(p-sol)));
  for(int i=0;i<4;i++){ float f=float(i); float y=serra(p.x, .47+f*.075, .13-f*.012, 1.5+f*.6, 4.+f*9.); vec3 c=mix(vec3(.66,.48,.50), vec3(.17,.23,.27), f/3.4); c*=.88+.3*fbm(vec2(p.x*9.+f,(p.y-y)*14.)); float neve=i<2?smoothstep(.09,.0,p.y-y)*smoothstep(.4,.62,fbm(p*14.+f))*.55:0.; c=mix(c,vec3(1.,.88,.78),neve); k=mix(k,c,smoothstep(-aa,aa,p.y-y)); k=mix(k, vec3(.98,.70,.48), .30*exp(-max(p.y-y-.02,0.)*16.)*step(y,p.y)*(1.-f*.22)); }
  float m=serra(p.x,.735,.05,1.3,40.); vec3 g=mix(vec3(.36,.40,.23),vec3(.20,.27,.17),smoothstep(m,1.,p.y))*(.8+.4*fbm(p*vec2(26.,44.))); k=mix(k,g,smoothstep(-aa,aa,p.y-m));
  float rio=.62*r+.10*sin(p.y*17.)-(p.y-.74)*.7; float lr=.012+(p.y-.72)*.22; float dr=abs(p.x-rio)-lr; k=mix(k, mix(vec3(.93,.66,.46),vec3(.33,.42,.50),smoothstep(.75,1.,p.y)), smoothstep(aa*2.,-aa*2.,dr)*step(m,p.y));
  torre(k,p,vec2(.30*r,.735),vec2(.026,.15),vec3(.62,.55,.52),vec3(.36,.20,.20),1.,aa); torre(k,p,vec2(.345*r,.74),vec2(.034,.105),vec3(.58,.51,.49),vec3(.40,.22,.21),1.,aa); torre(k,p,vec2(.262*r,.74),vec2(.022,.10),vec3(.60,.53,.50),vec3(.36,.20,.20),0.,aa);
  for(int i=0;i<17;i++){ float f=float(i); float x=(.10+.052*f+.02*h1(vec2(f,3.)))*r; if(abs(x-rio)<.09||x>r*.99) continue; float y=.79+.075*h1(vec2(f,8.))+.03*sin(f); casa(k,p,vec2(x,y),.046+.02*h1(vec2(f,5.)),mix(vec3(.80,.68,.54),vec3(.66,.55,.47),h1(vec2(f,1.))),mix(vec3(.52,.25,.18),vec3(.40,.24,.24),h1(vec2(f,2.))),step(.35,h1(vec2(f,7.))),aa); }
  for(int i=0;i<26;i++){ float f=float(i); float x=h1(vec2(f,21.))*r; float t=.12+.12*h1(vec2(f,23.)); float y=.955+.11*h1(vec2(f,22.)); if(abs(x-.5*r)<.24*r&&i<18) continue; float d=pinho(p,vec2(x,y),t); k=mix(k, mix(vec3(.09,.15,.13),vec3(.16,.23,.16),h1(vec2(f,24.))), smoothstep(.01,-.01,d)); }
  k*=1.-.32*pow(length(u-.5)*1.3,3.); k+=(h1(px)-.5)*.02; cor=vec4(pow(k,vec3(1.04)),1.); }` },
  gruta: { w: 1000, h: 1000, frag: `${TERRA}
void main(){ vec2 u=px/uTela; vec2 p=u; float aa=1.5/uTela.y;
  vec2 c=vec2(.53,.44); float a=atan(p.y-c.y,p.x-c.x); float R=length((p-c)*vec2(1.,1.12));
  vec3 k=mix(vec3(.16,.42,.48), vec3(.03,.07,.11), smoothstep(.0,.30,R)); k+=vec3(.45,.85,.80)*.5*exp(-R*9.);
  for(int i=0;i<5;i++){ float f=float(i); float b=.17+f*.085; float borda=b+.075*(fbm(vec2(cos(a),sin(a))*(1.6+f*.3)+f*7.)-.5)*2.; float d=R-borda; float pe=fbm(p*(7.+f*3.)+f*3.)*.6+.4*celula(p*(9.+f*2.)).y; vec3 pedra=mix(vec3(.17,.27,.30),vec3(.055,.06,.085),f/4.)*(.45+1.1*pe); pedra+=vec3(.25,.62,.62)*.6*exp(-max(d,0.)*30.)*(1.-f*.17); k=mix(k,pedra,smoothstep(-aa,aa,d)); }
  for(int i=0;i<15;i++){ float f=float(i); float x=.04+f*.066+.03*h1(vec2(f,2.)); float t=.07+.21*h1(vec2(f,4.))*(1.-abs(x-.5)*.5); float y=.02+.10*abs(x-.5); float q=(p.y-y)/t; float d=abs(p.x-x+.004*sin(p.y*60.+f))-(1.-q)*.026*(1.+.3*sin(q*17.)); if(q>-1.&&q<1.) k=mix(k, vec3(.07,.10,.13)*(.6+1.6*smoothstep(.02,-.02,p.x-x)*.6+.5*fbm(p*50.)), smoothstep(aa,-aa,d)); }
  float ag=.735+.006*sin(p.x*34.); float na=smoothstep(-aa,aa,p.y-ag)*smoothstep(.44,.40,abs(p.x-.52)*(1.-(p.y-.74)*.5)); vec2 q=vec2(p.x+.012*sin(p.y*210.)*(p.y-.7)*5., 2.*ag-p.y); float Rq=length((q-c)*vec2(1.,1.12)); vec3 ref=mix(vec3(.10,.40,.44),vec3(.02,.06,.09),smoothstep(.0,.34,Rq))+vec3(.4,.9,.85)*.35*exp(-Rq*8.); ref+=vec3(.5,1.,.9)*.12*smoothstep(.62,.7,fbm(vec2(p.x*9.,p.y*70.))); k=mix(k,ref,na);
  for(int i=0;i<9;i++){ float f=float(i); vec2 e=vec2(.10+.8*h1(vec2(f,11.)), .70+.16*h1(vec2(f,12.))); if(abs(e.x-.52)<.33) e.x=e.x<.52?.13+.05*h1(vec2(f,1.)):.88+.07*h1(vec2(f,1.)); float s=.028+.045*h1(vec2(f,13.)); vec2 g=gira(p-e,(h1(vec2(f,14.))-.5)*1.1); float d=max(abs(g.x)*2.8+max(-g.y-s*.7,0.)*1.6-s*.62, abs(g.y)-s*1.25); vec3 cr=mix(vec3(.35,.80,.86),vec3(.62,.50,.95),h1(vec2(f,15.))); k=mix(k, cr*(.45+.8*step(g.x,0.)*.6+.3), smoothstep(aa,-aa,d)); k+=cr*.20*exp(-length(p-e)*16.); }
  k*=1.-.5*pow(length(u-.5)*1.25,2.6); k+=(h1(px)-.5)*.018; cor=vec4(k,1.); }` },
  farol: { w: 760, h: 1200, frag: `${TERRA}
void main(){ vec2 u=px/uTela; float r=uTela.x/uTela.y; vec2 p=vec2(u.x*r,u.y); float aa=1.2/uTela.y;
  vec3 k=mistura3(vec3(.09,.12,.27), vec3(.34,.27,.47), vec3(.95,.58,.45), smoothstep(-.02,.68,u.y));
  float e=step(.9975,h1(floor(px/2.5))); k+=e*smoothstep(.42,.0,u.y)*.8; float nuv=smoothstep(.52,.8,fbm(vec2(p.x*2.4+7.,p.y*7.))); k=mix(k,vec3(.80,.46,.48),nuv*.5*smoothstep(.12,.5,u.y));
  vec2 l=vec2(r*.56,.262); vec2 q=p-l; float an=atan(q.y,q.x); float D=length(q);
  float f1=smoothstep(.13,.0,abs(an+.10)-.02)+smoothstep(.13,.0,abs(abs(an)-3.05)-.02); k+=vec3(1.,.86,.56)*f1*.42*exp(-D*1.6);
  float hz=.70; float mar=smoothstep(-aa,aa,p.y-hz); vec3 m=mix(vec3(.80,.50,.46),vec3(.10,.15,.28),smoothstep(hz,.98,p.y)); float on=fbm(vec2(p.x*12.,(p.y-hz)*90./(1.+(p.y-hz)*9.))); m*=.75+.5*on; m+=vec3(1.,.78,.55)*.45*smoothstep(.62,.75,on)*exp(-abs(p.x-l.x)*7.); k=mix(k,m,mar);
  float ro=.80+.16*pow(abs(p.x-r*.58)*2.6,1.6)-.035*fbm(vec2(p.x*13.,2.)); float roc=smoothstep(-aa,aa,p.y-ro); vec3 pe=mix(vec3(.30,.24,.29),vec3(.08,.08,.13),smoothstep(ro,ro+.2,p.y))*(.55+.9*celula(p*vec2(17.,24.)).y+.4*fbm(p*36.)); k=mix(k,pe,roc); k+=vec3(.85,.80,.86)*.7*(1.-roc)*smoothstep(.02,.0,ro-p.y)*step(hz+.03,p.y)*fbm(p*60.);
  float y=(p.y-.31)/.52; float lw=mix(.050,.082,clamp(y,0.,1.)); float t=max(abs(p.x-l.x)-lw, max(.31-p.y,p.y-.835)); float lista=step(.5,fract(y*3.5)); vec3 ct=mix(vec3(.92,.86,.80),vec3(.66,.22,.20),lista); float s=(p.x-l.x)/lw; ct*=.42+.62*sqrt(max(0.,1.-pow(s+.35,2.)*.72)); k=mix(k,ct,smoothstep(aa,-aa,t));
  for(int i=0;i<3;i++){ float jy=.42+.13*float(i); float j=quadrado(p,vec2(l.x-.012,jy),vec2(.009,.016)); k=mix(k,vec3(1.,.80,.42),smoothstep(aa,-aa,j)); }
  k=mix(k,vec3(.16,.13,.17),smoothstep(aa,-aa,quadrado(p,vec2(l.x,.312),vec2(.068,.008)))); k=mix(k,vec3(1.,.90,.62),smoothstep(aa,-aa,quadrado(p,l,vec2(.036,.040)))); for(int i=-1;i<=1;i++) k=mix(k,vec3(.2,.15,.17),smoothstep(aa,-aa,quadrado(p,l+vec2(float(i)*.024,0.),vec2(.0022,.040))));
  vec2 c=p-vec2(l.x,.222); k=mix(k,vec3(.52,.17,.17)*(1.1-.8*smoothstep(-.03,.05,c.x)),smoothstep(aa,-aa,max(c.y,-c.y+abs(c.x)*1.0-.048))); k+=vec3(1.,.82,.5)*.75*exp(-D*13.);
  casa(k,p,vec2(l.x+.135,.835),.085,vec3(.76,.66,.60),vec3(.42,.20,.20),1.,aa);
  k*=1.-.3*pow(length(u-.5)*1.3,3.); k+=(h1(px)-.5)*.02; cor=vec4(k,1.); }` },
  costa: { w: 1800, h: 600, frag: `${TERRA}
void main(){ vec2 u=px/uTela; float r=uTela.x/uTela.y; vec2 p=vec2(u.x*r,u.y); float aa=1.4/uTela.y;
  vec3 k=mix(vec3(.45,.72,.90),vec3(.93,.96,.94),smoothstep(0.,.56,u.y)); float nuv=smoothstep(.47,.75,fbm(vec2(p.x*1.6+3.,p.y*3.4))); k=mix(k,vec3(1.),nuv*.85*smoothstep(.55,.1,u.y));
  float hz=.54; vec3 m=mix(vec3(.62,.84,.88),vec3(.10,.50,.60),smoothstep(hz,.95,p.y)); float on=fbm(vec2(p.x*7.,(p.y-hz)*70./(1.+(p.y-hz)*6.))); m*=.86+.26*on; m=mix(m,vec3(1.),smoothstep(.68,.74,on)*.45); k=mix(k,m,smoothstep(-aa,aa,p.y-hz));
  for(int i=0;i<3;i++){ float f=float(i); float x0=i==0?r*.5:i==1?r*.16:r*.87; float la=i==0?.62:.42+.12*f; float per=exp(-pow(abs(p.x-x0)/la,3.4)); float y=.62+.08*f-(.20+.20*f)*per-.035*(fbm(vec2(p.x*6.+f*9.,1.))-.5)*per; float base=.60+.10*f; float s=max(y-p.y,p.y-base-.012*fbm(vec2(p.x*20.,f))); if(per>.03){ vec3 pd=mix(vec3(.95,.92,.84),vec3(.78,.72,.62),fbm(vec2(p.x*16.,p.y*5.+f)))*(.78+.36*fbm(vec2(p.x*30.,p.y*9.))); pd=mix(vec3(.72,.86,.90),pd,.5+f*.24); float gr=smoothstep(.055,.02,p.y-y+.03*fbm(p*17.)); pd=mix(pd,mix(vec3(.55,.70,.46),vec3(.38,.58,.27),f*.5)*(.8+.4*fbm(p*40.)),gr); k=mix(k,pd,smoothstep(aa,-aa,s)); k=mix(k,vec3(1.),smoothstep(.016,.0,abs(p.y-base))*step(.04,per)*(.5+.5*fbm(p*50.))); } }
  for(int i=0;i<13;i++){ float f=float(i); float x=r*.775+f*.052; float per=exp(-pow(abs(x-r*.87)/.66,3.4)); float y=.78-.60*per+.015+.03*h1(vec2(f,3.)); casa(k,p,vec2(x,y+.02),.062+.022*h1(vec2(f,4.)),mix(vec3(.98,.96,.92),vec3(.95,.86,.74),h1(vec2(f,5.))),mix(vec3(.84,.40,.27),vec3(.33,.55,.68),step(.72,h1(vec2(f,6.)))),0.,aa); }
  for(int i=0;i<5;i++){ float f=float(i); vec2 b=vec2(r*(.27+.10*f)+.05*h1(vec2(f,1.)),.66+.17*h1(vec2(f,2.))); float t=.03+.10*(b.y-.6); vec2 q=(p-b)/t; float casco=max(abs(q.x)-1.+max(q.y,0.)*1.1,max(-q.y,q.y-.42)); k=mix(k,vec3(.40,.26,.20),smoothstep(.04,-.04,casco)); float v=max(max(-q.x-.05,q.y+.08),q.x*1.5-q.y*1.-2.3-q.x*.0); v=max(q.y+.10,max(.02-q.x,q.x*2.3-q.y-2.5+0.)); v=max(v,-(q.y+2.4)); k=mix(k,mix(vec3(1.,.98,.93),vec3(.88,.34,.26),step(.6,h1(vec2(f,9.)))),smoothstep(.04,-.04,max(v,q.x-(q.y+2.4)*.55))); }
  k*=1.-.12*pow(length(u-.5)*1.3,3.); k+=(h1(px)-.5)*.015; cor=vec4(clamp(k,0.,1.),1.); }` },
  bosque: { w: 1280, h: 860, frag: `${TERRA}
void main(){ vec2 u=px/uTela; float r=uTela.x/uTela.y; vec2 p=vec2(u.x*r,u.y); float aa=1.3/uTela.y;
  vec2 l=vec2(r*.55,.30); vec3 k=mix(vec3(.93,.95,.72),vec3(.30,.50,.36),smoothstep(0.,.75,length(p-l)));
  for(int i=0;i<5;i++){ float f=float(i); float n=26.-f*4.4; float x=p.x*n/r+f*3.7; float id=floor(x); float w=(.10+.13*h1(vec2(id,f)))*(1.+.5*smoothstep(.6,.9,p.y)); float cx=.5+.3*(h1(vec2(id,f+9.))-.5)+.05*sin(p.y*(5.+f)+id); float d=(abs(fract(x)-cx)-w)*r/n; bool centro=abs((id+.5-f*3.7)/n-.55)<.10+.035*f; vec3 c=mix(vec3(.60,.72,.52),vec3(.10,.15,.12),f/4.)*(.75+.5*fbm(vec2(p.x*60.,p.y*7.))); c+=vec3(.5,.5,.25)*.3*smoothstep(w,0.,abs(fract(x)-cx+w*.6))*(1.-f*.2); if(!centro) k=mix(k,c,smoothstep(aa,-aa,d)); float cop=.18+.05*f-.22*fbm(vec2(p.x*(4.+f)+f*3.,f))-p.y*0.; float fo=fbm(p*(9.+f*4.)+f*5.); float dc=p.y-cop-.12*(fo-.3)-.10*abs(p.x-l.x)*1.2; k=mix(k,mix(vec3(.62,.74,.42),vec3(.10,.20,.12),f/4.)*(.55+1.*fo),smoothstep(.02,-.02,dc)); k=mix(k,vec3(.93,.95,.74),.16*exp(-length(p-l)*2.2)); }
  float y=.72+.05*sin(p.x*3.)+.03*fbm(vec2(p.x*5.,1.)); vec3 g=mix(vec3(.50,.60,.27),vec3(.12,.20,.11),smoothstep(y,1.,p.y))*(.6+.8*fbm(p*vec2(40.,70.))); k=mix(k,g,smoothstep(-aa,aa,p.y-y));
  float cam=abs(p.x-l.x-.10*sin(p.y*9.)*(p.y-.6))-(.012+(p.y-.72)*.62); k=mix(k,mix(vec3(.86,.78,.52),vec3(.42,.34,.22),smoothstep(.72,1.,p.y))*(.8+.35*fbm(p*50.)),smoothstep(.015,-.015,cam)*smoothstep(y-.005,y+.02,p.y));
  for(int i=0;i<6;i++){ float f=float(i); float a=.32+f*.085; vec2 d=vec2(cos(a+1.0),sin(a+1.0)); float fa=smoothstep(.035,.0,abs(dot(p-l+vec2(0.,.25),vec2(-d.y,d.x))-.03*f+.09)); k+=vec3(1.,.96,.62)*.10*fa*smoothstep(1.,.2,p.y); }
  casa(k,p,vec2(l.x+.05,.745),.075,vec3(.70,.62,.44),vec3(.40,.34,.22),1.,aa);
  k*=1.-.4*pow(length(u-.5)*1.3,3.); k+=(h1(px)-.5)*.02; cor=vec4(clamp(k,0.,1.),1.); }` },
  /** A mesa: o mapa visto de cima onde os pinos moram, para a vista das duas telas. */
  mesa: { w: 1600, h: 900, frag: `${TERRA}
float praia(vec2 p){ return p.x-.30-.16*fbm(vec2(p.y*2.6,2.))-.10*sin(p.y*5.+1.)-.16*exp(-pow((p.y-.80)/.10,2.))*-1.+.0; }
void copa(inout vec3 k, vec2 p, vec2 c, float t, vec3 cor2, float aa){ vec2 q=p-c; float d=length(q)-t*(.9+.16*sin(atan(q.y,q.x)*7.+c.x*90.)); k=mix(k,k*.55,smoothstep(aa*3.,-aa*3.,length(q-vec2(t*.35,t*.45))-t)*.7); vec3 g=cor2*(1.12-.55*dot(q,vec2(.6,.8))/t); k=mix(k,g,smoothstep(aa,-aa,d)); k=mix(k,cor2*.42,smoothstep(aa*1.6,0.,abs(d+aa))*.8); }
void main(){ float r=uTela.x/uTela.y; vec2 p=px/uTela.y; float aa=1.2/uTela.y; float n=fbm(p*5.), n2=fbm(p*22.);
  float d=praia(p); vec3 mar=mix(vec3(.17,.37,.45),vec3(.33,.58,.60),smoothstep(-.16,0.,d)); mar*=.92+.12*n2; mar=mix(mar,vec3(.80,.90,.86),.6*smoothstep(.006,.0,abs(d+.016+.008*n2))+.35*smoothstep(.004,0.,abs(d+.040+.010*n)));
  vec3 t=mix(vec3(.52,.57,.34),vec3(.66,.63,.40),smoothstep(.35,.65,n)); t*=.90+.18*n2; t=mix(vec3(.83,.75,.55)*(.92+.12*n2),t,smoothstep(.0,.035,d+.012*n2));
  float m=smoothstep(.40,.05,length((p-vec2(r*.80,.16))*vec2(.72,1.25))); float h=m*(.4+.9*(1.-abs(2.*fbm(p*6.5+3.)-1.))); float hx=m*(.4+.9*(1.-abs(2.*fbm((p+vec2(.004,.006))*6.5+3.)-1.))); vec3 ro=mix(vec3(.50,.45,.39),vec3(.72,.67,.58),clamp((h-hx)*26.+.5,0.,1.)); ro=mix(ro,vec3(.94,.94,.92),smoothstep(.95,1.12,h)); t=mix(t,ro*(.75+.4*clamp((h-hx)*26.+.5,0.,1.)),smoothstep(.30,.48,h));
  float rio=abs(p.x-(.95+.12*sin(p.y*7.)+.10*p.y-.42*smoothstep(.55,1.,p.y)))-(.008+.008*p.y); t=mix(t,vec3(.80,.74,.54),smoothstep(.010,.0,rio)*.7); t=mix(t,vec3(.27,.50,.56)*(.9+.2*n2),smoothstep(aa,-aa,rio)*smoothstep(.16,.24,p.y));
  float es=abs(p.y-(.50+.05*sin(p.x*6.)+.10*sin(p.x*2.3+1.))); t=mix(t,vec3(.78,.70,.52)*(.9+.15*n2),smoothstep(.011,.007,es)*smoothstep(.02,.06,d));
  vec3 k=mix(mar,t,smoothstep(-aa,aa,d));
  for(int j=0;j<16;j++) for(int i=0;i<24;i++){ vec2 id=vec2(i,j); vec2 c=vec2(.98+id.x*.034+.02*h1(id),.58+id.y*.026+.016*h1(id+9.)); float f=length((c-vec2(1.36,.78))*vec2(.62,1.)); if(f<.20+.05*h1(id+3.)) copa(k,p,c,.017+.008*h1(id+5.),mix(vec3(.24,.37,.20),vec3(.42,.50,.24),h1(id+7.)),aa); }
  for(int i=0;i<26;i++){ float f=float(i); float a=f*2.4, q=.018+.020*sqrt(f); vec2 c=vec2(.70,.40)+vec2(cos(a)*1.25,sin(a))*q; vec2 e=p-c; float g=h1(vec2(f,2.))*3.14; e=gira(e,g); vec2 mm=vec2(.013,.009)*(.8+.6*h1(vec2(f,4.))); float b=quadrado(e,vec2(0.),mm); k=mix(k,k*.5,smoothstep(aa*4.,-aa*2.,quadrado(gira(p-c-vec2(.004,.006),g),vec2(0.),mm))*.7); vec3 te=mix(vec3(.70,.36,.25),vec3(.56,.44,.36),h1(vec2(f,6.)))*(e.y<0.?1.12:.80); k=mix(k,te,smoothstep(aa,-aa,b)); k=mix(k,te*.4,smoothstep(aa*1.4,0.,abs(b))*.7); }
  vec2 v=p-vec2(r*.5,.5); k*=1.-.28*dot(v,v); k*=.96+.08*fbm(p*3.+9.); cor=vec4(clamp(k,0.,1.),1.); }` },
}
