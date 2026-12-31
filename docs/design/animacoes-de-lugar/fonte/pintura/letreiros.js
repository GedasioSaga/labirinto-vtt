// O NOME DO LUGAR. Um desenho só para todos os letreiros: a base (latão, pedra, papel...) e o jeito de a letra nascer nela.
// Textura da letra: R = cobertura, G = distância à borda (0,5 na borda), B = 1 na linha de baixo.
import { TELA } from './base.js'

/** `modo` é o número que o desenho entende. `arquivo` só serve ao olhar.py; na página quem manda é `fonte`. */
const SERIFA = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif"
const TITULO = "'Sitka Banner', 'Sitka Display', Constantia, Georgia, 'Times New Roman', serif"
const MAO = "'Segoe Print', 'Ink Free', 'Bradley Hand', 'Comic Sans MS', cursive"
const PLACA = "'Bahnschrift', 'DIN Alternate', 'Franklin Gothic Medium', 'Arial Narrow', sans-serif"
export const LETREIROS = {
  latao: { nome: 'Gravado em latão', modo: 0, placa: 1, tinta: '#2a1808', linha: '#2f1c0a', fonte: TITULO, arquivo: 'constan.ttf', corpo: 0.86, largo: 0.76 },
  pedra: { nome: 'Gravado em pedra', modo: 0, placa: 2, base: '#a79c8c', tinta: '#1d1915', linha: '#26211b', fonte: SERIFA, arquivo: 'pala.ttf', corpo: 0.84, maiusculas: true },
  pintado: { nome: 'Pintado na madeira', modo: 1, placa: 3, base: '#5d3c24', tinta: '#f3e4bf', linha: '#e3cd9c', fonte: SERIFA, arquivo: 'palab.ttf', peso: 700, corpo: 0.82, largo: 0.78 },
  brasa: { nome: 'Em brasa', modo: 2, placa: 8, tinta: '#ffb35a', linha: '#e9b887', fonte: SERIFA, arquivo: 'palab.ttf', peso: 700, corpo: 0.86 },
  tinta: { nome: 'Tinta no papel', modo: 3, placa: 4, tinta: '#35200f', linha: '#5a3b22', fonte: SERIFA, arquivo: 'palai.ttf', estilo: 'italic', corpo: 0.9 },
  areia: { nome: 'Na areia molhada', modo: 4, placa: 6, tinta: '#3a2a19', linha: '#3f2d1b', fonte: MAO, arquivo: 'segoeprb.ttf', peso: 700, corpo: 0.72 },
  casca: { nome: 'Entalhado no tronco', modo: 0, placa: 7, tinta: '#24160a', linha: '#2c1b0d', fonte: SERIFA, arquivo: 'palab.ttf', peso: 700, corpo: 0.8, largo: 0.84 },
  nevoa: { nome: 'De névoa', modo: 5, placa: 0, tinta: '#f2f5f7', linha: '#cfd8df', fonte: TITULO, arquivo: 'constan.ttf', corpo: 1 },
  ouro: { nome: 'Folha de ouro', modo: 6, placa: 0, tinta: '#f4cf7a', linha: '#e9dcc0', fonte: SERIFA, arquivo: 'pala.ttf', corpo: 0.98, maiusculas: true },
  riscado: { nome: 'Riscado', modo: 7, placa: 0, tinta: '#f0e6dc', linha: '#d9b9b0', fonte: "'Bahnschrift Condensed', Impact, 'Arial Narrow', sans-serif", arquivo: 'impact.ttf', corpo: 1, maiusculas: true },
  estampado: { nome: 'Estampado no aço', modo: 8, placa: 5, tinta: '#e9e6de', linha: '#17191b', fonte: PLACA, arquivo: 'bahnschrift.ttf', peso: 600, corpo: 0.76, maiusculas: true, largo: 0.8 },
  agua: { nome: 'Tinta na água', modo: 9, placa: 0, tinta: '#f3ecff', linha: '#d8cfe8', fonte: TITULO, arquivo: 'constani.ttf', estilo: 'italic', corpo: 1 },
  mao: { nome: 'Escrito à mão', modo: 10, placa: 0, tinta: '#33261c', linha: '#5b4838', fonte: MAO, arquivo: 'segoepr.ttf', corpo: 0.8 },
}
export const IDS_DE_LETREIRO = Object.keys(LETREIROS)

export const LETREIRO = `${TELA}
uniform sampler2D uLetra; uniform sampler2D uPlaca; uniform vec4 uL; uniform float uModo; uniform float uTemPlaca; uniform float uRevela; uniform float uBase; uniform float uBrilho; uniform vec3 uTinta; uniform vec3 uLinha; uniform float uClara;
float cob(vec2 v){ return texture(uLetra,v).r; } float dis(vec2 v){ return texture(uLetra,v).g; }
void main(){
  vec2 v=(px-uL.xy)/uL.zw; if(uModo>8.5&&uModo<9.5){ float k=pow(1.-uRevela,1.6); vec2 o=vec2(texture(uRuido,v*vec2(1.1,.5)+vec2(0.,uS*.05)).r,texture(uRuido,v*vec2(1.3,.6)+vec2(uS*.04,.4)).g)-.5; v+=o*k*vec2(.16,.75); }
  vec2 e=1./uL.zw; vec4 pl=uTemPlaca>.5?texture(uPlaca,v):vec4(0.); pl.rgb*=uClara; vec4 t=texture(uLetra,v,-.4); float baixo=step(.5,texture(uLetra,vec2(v.x,v.y)).b); float eh2=smoothstep(.62,.66,v.y)*step(.0,t.b)*uBase;
  // A frente que passa da esquerda para a direita, com a beira roída. A linha de baixo vem depois do nome.
  float r1=texture(uRuido,v*vec2(uL.z/uL.w,1.)*.55).r, r2=texture(uRuido,v*vec2(uL.z/uL.w,1.)*2.1+.3).a; float atraso=uBase>.5?smoothstep(.62,.66,v.y):0.; float R=clamp((uRevela-atraso*.34)/(1.-atraso*.34-.0),0.,1.); R=clamp(R*(uBase>.5&&atraso<.5?1.5:1.),0.,1.);
  float fr=R*1.24-.12-(r1-.5)*.13; float passou=smoothstep(.02,-.02,v.x-fr); float quente=exp(-max(fr-v.x,0.)*9.)*passou; float a=t.r; vec3 tin=mix(uTinta,uLinha,atraso); vec4 s=pl; vec3 k; float al;
  float gx=dis(v+vec2(e.x*1.5,0.))-dis(v-vec2(e.x*1.5,0.)), gy=dis(v+vec2(0.,e.y*1.5))-dis(v-vec2(0.,e.y*1.5)); float bis=dot(vec2(gx,gy),vec2(.55,.84))*6.;
  if(uModo<.5){ // gravado: fundo escuro, a parede de cima na sombra e a de baixo na luz
    al=a*passou; float fundo=smoothstep(.5,.72,t.g); k=mix(tin*1.5,tin*.75,fundo); k=mix(k,pl.rgb*.30,.35); k+=max(0.,-bis)*vec3(1.,.93,.78)*.42*(1.-atraso*.5); k-=max(0.,bis)*.10; s.rgb=mix(s.rgb,k,al*pl.a); float beira=(1.-a)*smoothstep(.36,.5,t.g)*passou*(1.-atraso); s.rgb+=pl.rgb*max(0.,-bis)*.9*beira; s.rgb+=vec3(1.,.8,.45)*quente*a*pl.a*.55*step(R,.999); }
  else if(uModo<1.5){ // pintado: pincel com falha
    float pel=smoothstep(.0,.16,fr-v.x+(texture(uRuido,vec2(v.x*.4,v.y*3.4)).a-.5)*.26); float gasto=1.-.55*smoothstep(.60,.80,r2)*(1.-atraso); al=a*pel*gasto; k=tin*(.90+.16*r1); s.rgb=mix(s.rgb,k,al*.96*pl.a); }
  else if(uModo<2.5){ // brasa: queima, incandesce e assenta em laranja
    al=a*passou; float mi=smoothstep(.46,.78,t.g); vec3 br=mix(vec3(.80,.20,.03),tin,.35+.65*mi); br=mix(br,vec3(1.,.95,.80),quente*.9); br*=.90+.16*(r1-.5)+.05*sin(uS*5.+v.x*20.)*step(uU,.985); float halo=smoothstep(.12,.5,t.g)*passou*(1.-atraso); s.rgb=mix(s.rgb,s.rgb*.35,halo*.7*pl.a); s.rgb+=vec3(1.,.34,.06)*halo*(1.-a)*(.34+.8*quente); s.rgb=mix(s.rgb,mix(br,tin,atraso),al); s.a=max(s.a,al); }
  else if(uModo<3.5||uModo>9.5){ // tinta: a pena passa e o papel puxa
    float pre=smoothstep(.0,.10,fr-v.x); float lim=mix(.66,.5,smoothstep(0.,.22,fr-v.x)); al=smoothstep(lim-.05,lim+.05,t.g+(r2-.5)*.05)*pre; al=mix(al,a,smoothstep(.2,.4,fr-v.x)); k=tin*(1.-.18*r1)+vec3(.10,.07,.03)*(1.-smoothstep(.5,.62,t.g)); float a1=uModo>9.5?1.:pl.a; s=vec4(mix(s.rgb,k*(uModo>9.5?1.:1.),al*a1*.95),max(s.a,uModo>9.5?al:0.)); }
  else if(uModo<4.5){ // areia: sulco molhado
    al=a*passou; bool solta=uTemPlaca<.5; if(solta) pl=vec4(.47,.37,.25,1.); k=mix(pl.rgb*.36,tin*(solta?.5:.72),.7); k+=max(0.,-bis)*vec3(.95,.82,.60)*(solta?.22:.40); s.rgb=mix(s.rgb,k,al*pl.a); float be=(1.-a)*smoothstep(.34,.5,t.g)*passou; s.rgb+=pl.rgb*(max(0.,bis)*.9-max(0.,-bis)*.5)*be*(1.-atraso); float mol=passou*(1.-smoothstep(0.,.5,fr-v.x))*step(R,.999); s.rgb*=1.-.35*mol*pl.a; if(solta){ float be2=be*(1.-atraso)*clamp(abs(bis)*2.6,0.,1.); s=vec4(k*al+(bis>0.?vec3(.98,.84,.62):vec3(.10,.07,.04))*be2*(1.-al)*.75, max(al*.92,be2*.75)); float seca=smoothstep(1.,.15,length((v-.5)*vec2(1.7,1.9)))*.46*smoothstep(0.,.6,uRevela); s+=vec4(vec3(.80,.65,.45),1.)*seca*(1.-s.a); } }
  else if(uModo<5.5){ // névoa: a letra condensa
    float mac=smoothstep(.02,.62,t.g); float n=smoothstep(R*1.5-.55,R*1.5-.05,1.-r1*.75-.1); float solta=(1.-R); al=mix(mac*(.25+.75*r1)*smoothstep(0.,.5,R),a,smoothstep(.45,1.,R))*(1.-n*(1.-smoothstep(.8,1.,R))); float halo=smoothstep(.05,.5,t.g)*.34*R*(1.-atraso); k=tin; s=vec4(k*al+vec3(.02,.03,.05)*halo*(1.-al),al+halo*(1.-al)); }
  else if(uModo<6.5){ // ouro: folha que gruda em pedaços e pega a luz
    float fl=texture(uRuido,v*vec2(uL.z/uL.w,1.)*.9).b; float ok=smoothstep(.10,-.06,fl*.55+abs(v.x-.5)*.9-R*1.25); al=a*ok; float lz=.5+.5*sin(v.x*7.+v.y*3.+r1*4.-uBrilho*6.); k=tin*(.62+.42*(1.-v.y)+.24*lz)+vec3(.35,.28,.12)*pow(lz,8.)*(1.-atraso); k+=max(0.,-bis)*.22-max(0.,bis)*.16; k=mix(k,tin,atraso); k+=vec3(1.,.9,.6)*smoothstep(.10,.0,abs(fl*.55+abs(v.x-.5)*.9-R*1.25))*a*.8*step(R,.999); float halo=smoothstep(.0,.5,t.g)*.40*R; s=vec4(k*al+vec3(.03,.02,.0)*halo*(1.-al),al+halo*(1.-al)); }
  else if(uModo<7.5){ // riscado: muitos cortes que somados fazem a letra
    vec2 q=v*vec2(uL.z/uL.w,1.); float c1=texture(uRuido,vec2(q.x*.9+q.y*.35,q.y*.12)).a; float fa=floor(v.x*9.)/9.; float R2=clamp(R*2.6-fa*1.6,0.,1.); float golpe=smoothstep(-.02,.10,R2*1.25-v.y-(c1-.5)*.25); float g1=abs(fract(q.x*.42-q.y*.33+.21)-.5), g2=abs(fract(q.x*.31-q.y*.27+.64)-.5); float cic=smoothstep(.006,.014,g1+(c1-.5)*.006)*smoothstep(.003,.009,g2); al=smoothstep(.43,.55,t.g+(c1-.5)*.13)*mix(.18,1.,cic)*golpe*(.80+.30*c1); al=mix(clamp(al,0.,1.),a*R,atraso); k=tin; float halo=smoothstep(.0,.5,t.g)*.5*R; s=vec4(k*al+vec3(.05,.0,.0)*halo*(1.-al),clamp(al+halo*(1.-al),0.,1.)); }
  else if(uModo<8.5){ // estampado: letra por letra, em relevo
    float n=14.; float fa=floor(v.x*n)/n; float R2=smoothstep(fa*.92,fa*.92+.05,R); al=a*mix(R2,smoothstep(.0,.2,R-fa*.5),atraso); float topo=smoothstep(.5,.62,t.g); k=mix(pl.rgb*1.25,tin*.86,.72)*(.86+.20*topo); k+=max(0.,bis)*.55-max(0.,-bis)*.62; k=mix(k,tin,atraso); float so=smoothstep(.36,.5,dis(v-vec2(e.x*3.,e.y*4.)))*(1.-a)*R2*(1.-atraso); s.rgb*=1.-.55*so*pl.a; s.rgb=mix(s.rgb,k,al*pl.a); }
  else { // tinta na água
    float mac=smoothstep(.10,.62,t.g); al=mix(mac*.8*smoothstep(.0,.35,R),a,smoothstep(.5,1.,R)); float halo=smoothstep(.0,.5,t.g)*.38*R; k=mix(tin,uCor*1.5,(1.-R)*.6); s=vec4(k*al+vec3(.02,.01,.04)*halo*(1.-al),clamp(al+halo*(1.-al),0.,1.)); }
  // A luz que corre pela placa quando ela assenta.
  float br=exp(-pow((v.x+v.y*.18-uBrilho*1.5+.25)*7.,2.))*step(.001,uBrilho)*step(uBrilho,.999); s.rgb+=vec3(1.,.92,.74)*br*.38*s.a*(uTemPlaca>.5?1.:.4); cor=s; }`
