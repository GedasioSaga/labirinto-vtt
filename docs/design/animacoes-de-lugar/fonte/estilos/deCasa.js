// QUATRO DE CASA E DE CAMINHO: o quadro na parede, o mapa, a porta dupla e a fotografia.
import { TELA } from '../pintura/base.js'
import { camera, cena, folhaComDobradica, graos, letreiro, peca, placaQueGira } from '../conta/encenar.js'
import { andar, corDe, estouro, gaveta, sair, suave, trecho } from '../conta/curvas.js'
import { sobe } from './deFora.js'

const MUNDO = 'uniform vec3 uMundo; vec2 noMundo(vec2 p){ return (p-uTela*.5)/uMundo.x+uMundo.yz; }'
const cresce = ([x, y, w, h], a, b = a) => [x - a, y - b, w + 2 * a, h + 2 * b]
const junta = (a, b) => { if (!b) return a; const x = Math.min(a[0], b[0]); const y = Math.min(a[1], b[1]); return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y] }

// ------------------------------------------------------------------ 1. o quadro na parede: a luz acende e a placa cai na dobradiça
const GROSSA = 34
export const moldura = {
  info: { id: 'quadro-na-parede', nome: 'Quadro na parede', tipo: 'Casa, salão', icone: 'casa', duracaoS: 4, forte: 0.2, curta: 0.17, letreiro: 'latao', cor: '#3c5a4a', folga: 40, graos: 'Poeira na luz', frase: 'A luminária acende, a luz corre pelo vidro e a placa cai na dobradiça.' },
  programas: {
    parede: `${TELA}${MUNDO}
uniform float uAcesa; uniform float uCone; uniform float uVidro;
void main(){ vec2 p=noMundo(px); vec2 q=p/uPt; float g=texture(uRuido,q*.0016).r, f=texture(uRuido,q*.011).g;
  // Papel de parede: losangos com uma flor de quatro pontas, um tom sobre o outro.
  vec2 t=vec2(150.,210.); vec2 a=(fract(q/t)-.5)*t, b=(fract(q/t+.5)-.5)*t; vec2 c=abs(dot(a,a)<dot(b,b)?a:b); float r=length(c); float an=atan(c.y,c.x); float flor=smoothstep(1.5,-1.5,r-34.*(.62+.38*abs(cos(an*2.)))); flor-=smoothstep(1.5,-1.5,r-13.*(.7+.3*abs(sin(an*2.)))); float haste=smoothstep(1.6,0.,abs(c.x/75.+c.y/105.-1.)*60.);
  vec3 w=uCor*(.74+.18*g+.10*(f-.5)); w*=1.+.20*max(flor,haste*.8); w*=.96+.04*step(.5,fract(q.x*.5));
  vec2 L=vec2(uFim.x+uFim.z*.5,uFim.y-26.*uPt); vec2 d=(p-L)/uPt; float abre=uFim.z/uPt*.40+max(d.y,0.)*.55; float cone=exp(-pow(d.x/abre,2.)*1.1)*exp(-max(d.y,0.)/1500.)*smoothstep(-90.,60.,d.y); float som=caixa(p-vec2(10.,20.)*uPt,vec4(uFim.xy-34.*uPt,uFim.zw+68.*uPt),6.*uPt)/uPt;
  vec3 luz=vec3(1.,.83,.58)*cone*1.75*uAcesa*uCone+vec3(.115,.135,.185); w*=luz; w*=1.-.72*smoothstep(46.,0.,som)*step(0.,som+30.);
  vec2 uv=naImagem(px); float dd=caixa(px,uR,0.); vec3 im=foto(comFundo(clamp(uv,0.,1.)));
  // O vidro: a luz desce pela imagem e um reflexo passa uma vez.
  float desce=smoothstep(0.,.55,uVidro*1.6-uv.y*.55); vec3 fria=im*vec3(.10,.12,.17)+vec3(.010,.013,.020)*smoothstep(1.,.2,abs(uv.x*1.2-uv.y*.5-.35)*5.); vec3 quente=im*(1.+.25*exp(-uv.y*3.)*(1.-uVidro)*uAcesa); vec3 v=mix(fria,quente,desce*min(uAcesa,1.)); v*=mix(1.,max(uAcesa,0.),step(1.,uAcesa)*.35*(1.-uVidro)); float re=uv.x*.8+uv.y*.35-uVidro*2.1+.5; v+=vec3(1.,.95,.85)*(exp(-re*re*130.)+.5*exp(-pow(re-.12,2.)*900.))*.17*uAcesa*(1.-uVidro);
  float dentro=smoothstep(.5,-.5,dd); cor=vec4(mix(w,v,dentro),1.); }`,
    luminaria: `${TELA}
uniform float uAcesa;
void main(){ vec2 p=(px-uTela*0.)-uR.xy; p=(p-vec2(uR.z*.5,0.))/uR.w; float aa=1.2/uR.w; vec2 q=vec2(abs(p.x)-1.55,p.y-.46); float tubo=length(max(abs(vec2(p.x,p.y-.46))-vec2(1.55,.0),0.))-.20; float br=max(abs(p.x)-.055,max(-p.y,p.y-.5)); float n=(p.y-.46)/.20; vec3 la=vec3(.78,.56,.26)*(.30+.95*pow(max(0.,1.-pow(n+.45,2.)),2.)); la+=vec3(1.,.9,.7)*.35*exp(-pow((n+.45)*6.,2.)); vec3 c=la; float a=smoothstep(aa,-aa,min(tubo,br)); float boca=smoothstep(.05,.0,abs(p.y-.655))*smoothstep(1.5,1.3,abs(p.x)); vec3 l=vec3(1.,.84,.56)*uAcesa; vec3 s=c*a*(.25+.75*min(uAcesa,1.)); s+=l*boca*1.2+l*.42*exp(-length(vec2(max(abs(p.x)-1.3,0.),p.y-.66))*3.2)*step(.55,p.y); cor=vec4(s,a); }`,
  },
  assar(k, assar) { assar('moldura', 'assarMoldura', k.I[2] + 2 * GROSSA * k.pt, k.I[3] + 2 * GROSSA * k.pt, { uCor: corDe('#6b3f22'), uGrossa: GROSSA }, { mip: true }) },
  quadro(k) {
    const { u, pt } = k
    // Acende como lâmpada velha: pisca uma vez, falha e pega.
    const pisca = u < 0.1 ? 0 : u < 0.12 ? 0.6 : u < 0.15 ? 0.08 : 1 + 0.55 * (1 - sair(trecho(u, 0.15, 0.42)))
    const acesa = pisca * sair(trecho(u, 0.095, 0.15) + (u > 0.15 ? 1 : 0))
    const c = cena(k, { zoom: 1.75, fy: 0.46, de: 0.08, ate: 0.8, curva: gaveta, fundo: 26 })
    const m = c.em(cresce(k.I, GROSSA * pt))
    const lum = c.em([k.I[0] + k.I[2] / 2 - 130 * pt, k.I[1] - (GROSSA + 22) * pt, 260 * pt, 62 * pt])
    const placa = trecho(u, 0.5, 0.74)
    return [
      { p: 'parede', mistura: 'cheia', u: { ...tres(c), uAcesa: acesa, uCone: 1, uVidro: sair(trecho(u, 0.15, 0.7)) } },
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 60, semente: 5, de: 0.18, ate: 0.95, vida: 0.4, area: [k.W * 0.3, 0, k.W * 0.4, k.H * 0.5], cor: [1, 0.86, 0.62], vel: [0, 46], tam: [1.2, 3], alfa: 0.34 * Math.min(1, acesa) }) },
      { p: 'peca', t: { uTex: 'moldura' }, s: peca(m[0] + m[2] / 2, m[1] + m[3] / 2, m[2], m[3], { mais: [0.2 + 0.8 * Math.min(1.2, acesa), 0, 0, 0] }) },
      ...(k.sem ? [] : [{ p: 'luminaria', area: cresce(lum, 90 * pt * c.z), u: { uR: lum, uAcesa: Math.min(1.4, acesa) } }]),
      ...placaQueGira(k, placa, { onde: c.em(k.L ?? [0, 0, 1, 1]), revela: trecho(u, 0.6, 0.9), brilho: trecho(u, 0.66, 0.97), clara: 0.86 + 0.14 * placa }),
    ]
  },
  sons: [['interruptor', 0.1], ['zumbido', 0.15], ['dobradica', 0.52], ['trava', 0.62], ['cinzel', 0.7]],
}
/** Os três números da câmera, sem as contas que o desenho não usa. */
const tres = ({ uMundo, uR, uDesvio, uMacia = 0 }) => ({ ...(uMundo ? { uMundo } : {}), uR, uDesvio, uMacia })

// ------------------------------------------------------------------ 2. o mapa: desenrola, a pena risca e a aguada toma cor
export const mapa = {
  info: { id: 'mapa-a-tinta', nome: 'Mapa a tinta', tipo: 'Região, estrada', icone: 'mapa', duracaoS: 4.8, forte: 0.62, curta: 0.5, letreiro: 'tinta', cor: '#d9bf8f', graos: 'Respingos', frase: 'O pergaminho desenrola, a pena risca o lugar e a aguada devolve a cor.' },
  programas: {
    pergaminho: `${TELA}${MUNDO}
uniform sampler2D uTex; uniform sampler2D uMesa; uniform vec4 uFolha; uniform float uAbre; uniform float uRisca; uniform float uAguada;
float risco(vec2 uv, vec2 e){ float a=claro(textureLod(uImg,uv-vec2(e.x,0.),1.5).rgb)-claro(textureLod(uImg,uv+vec2(e.x,0.),1.5).rgb); float b=claro(textureLod(uImg,uv-vec2(0.,e.y),1.5).rgb)-claro(textureLod(uImg,uv+vec2(0.,e.y),1.5).rgb); return length(vec2(a,b)); }
void main(){ vec2 p=noMundo(px); vec2 q=p/uPt; float meio=uFolha.x+uFolha.z*.5; float hw=uFolha.z*.5*uAbre; float dx=abs(p.x-meio)-hw; float rolo=(20.+26.*(1.-uAbre))*uPt; float dy=abs(p.y-uFolha.y-uFolha.w*.5)-uFolha.w*.5;
  vec3 mesa=texture(uMesa,p/uTela).rgb*(1.05-.7*dot(px/uTela-.5,px/uTela-.5)*1.6); float so=max(dx-rolo,dy); mesa*=1.-.70*exp(-max(so-6.*uPt,0.)/(30.*uPt))*step(0.,so);
  vec2 pv=(p-uFolha.xy)/uFolha.zw; vec4 pa=texture(uTex,clamp(pv,0.,1.)); vec3 c=mesa;
  if(dx<rolo&&pa.a>0.){ vec3 pap=pa.rgb/max(pa.a,.001);
    vec2 uv=(p-uFim.xy)/uFim.zw; vec2 qv=clamp(comFundo(clamp(uv,0.,1.)),0.,1.); float beira=min(min(uv.x*uFim.z,(1.-uv.x)*uFim.z),min(uv.y*uFim.w,(1.-uv.y)*uFim.w))/uPt; float den=step(0.,beira);
    float n1=texture(uRuido,q*.0021).r, n2=texture(uRuido,q*.009+.4).g, n3=texture(uRuido,q*.03).a; vec2 fo=uv-vec2(.42,.60); float ord=length(fo*vec2(uFim.z/uFim.w,1.))*.62+(n1-.5)*.42; float R=uRisca*1.5; float ja=smoothstep(.0,.10,R-ord);
    vec2 e=1.7*uPt/uFim.zw; float ed=risco(qv+(vec2(n2,n1)-.5)*.0035,e); float tom=claro(textureLod(uImg,qv,2.).rgb); float tr=smoothstep(.050,.17,ed)*(.70+.5*n3); float ha=q.x+q.y*.9+n2*7.; float h1x=smoothstep(.34,.0,abs(fract(ha/6.5)-.5)-.02)*0.+smoothstep(.20,.12,abs(fract(ha/6.5)-.5)); float hb=q.x-q.y*1.1+n1*9.; float h2x=smoothstep(.18,.10,abs(fract(hb/6.5)-.5)); float hach=h1x*smoothstep(.46,.26,tom)*.62+h2x*smoothstep(.26,.10,tom)*.55; float ink=clamp(max(tr,hach*(.55+.6*n3)),0.,1.)*ja; vec3 pena=vec3(.23,.135,.07);
    vec3 des=mix(pap,pena,ink*.88); float ponta=exp(-abs(R-ord)*46.)*step(.001,uRisca)*(1.-uRisca); des=mix(des,pena*1.2,ponta*tr*.9);
    // A aguada: entra manchada, com a borda mais carregada, e termina na imagem do mestre.
    float o2=length((uv-vec2(.50,.52))*vec2(uFim.z/uFim.w,1.))*.55+(n1-.5)*.55+(n2-.5)*.20; float A=uAguada*1.55-.15; float ag=smoothstep(-.02,.16,A-o2); vec3 im=foto(qv); vec3 mol=im*mix(pap*1.12,vec3(1.),smoothstep(.10,.55,A-o2)); mol=mix(mol,mol*vec3(.66,.60,.58),exp(-pow((A-o2)*26.,2.))*.8*(1.-uAguada)); mol=mix(mix(mol,pena,ink*.55),mol,smoothstep(.15,.6,A-o2)); mol=mix(mol,im,smoothstep(.86,1.,uAguada)); vec3 dt=mix(des,mol,ag);
    float bo=smoothstep(1.4,.4,abs(beira+5.)); vec3 fora=mix(pap,pena,bo*.75*smoothstep(0.,.3,uRisca)*step(-7.,beira)*(1.-den)); c=mix(mesa,mix(fora,dt,den),pa.a);
    // Os rolos das pontas.
    float sx=smoothstep(-46.*uPt,0.,dx); c*=1.-.30*sx*step(dx,0.)*(1.-smoothstep(.985,1.,uAbre)*.6); if(dx>0.){ float t=dx/rolo; float cil=sqrt(max(0.,1.-pow(t*2.-1.,2.))); vec3 pr=pap*vec3(.95,.86,.72)*(.30+.80*cil)*(.86+.2*n1); c=mix(mesa,pr,pa.a); } }
  cor=vec4(c,1.); }`,
  },
  assar(k, assar) {
    k.folha = k.sem ? cresce([0, 0, k.W, k.H], -k.H * 0.05) : cresce(junta(k.I, k.L), 40 * k.pt, 24 * k.pt)
    assar('folha', 'assarPapel', k.folha[2], k.folha[3], { uRoido: 1 })
    assar('mesa', 'assarMadeira', k.W, k.H, { uCor: corDe('#4a3020'), uTab: 260, uDeitada: 1 })
  },
  quadro(k) {
    const { u } = k
    const c = cena(k, { zoom: 1.42, fx: 0.42, fy: 0.6, de: 0.06, ate: 0.9, curva: andar, fundo: 12 })
    return [
      { p: 'pergaminho', mistura: 'cheia', u: { ...tres(c), uFolha: k.folha, uAbre: 0.05 + 0.95 * gaveta(trecho(u, 0.02, 0.34)), uRisca: suave(trecho(u, 0.14, 0.62)) * 0.5 + trecho(u, 0.14, 0.62) * 0.5, uAguada: sair(trecho(u, 0.55, 0.9)) * 0.6 + trecho(u, 0.55, 0.9) * 0.4 }, t: { uTex: 'folha', uMesa: 'mesa' } },
      ...letreiroNoPapel(k, trecho(u, 0.62, 0.92), c.em(k.L ?? [0, 0, 1, 1])),
      { p: 'graos', s: graos(k, { n: 26, semente: 9, de: 0.52, ate: 0.86, vida: 0.2, area: [k.I[0], k.I[1], k.I[2], k.I[3]], cor: [0.24, 0.14, 0.07], vel: [0, 8], abre: 60, tam: [1.5, 5], duro: 0.35, cheio: 1, alfa: 0.5 }) },
      { p: 'veu', u: { uVeu: [0.02, 0.012, 0.006, 1 - sair(trecho(u, 0, 0.1))] } },
    ]
  },
  sons: [['pergaminho', 0.02], ['pena', 0.15], ['pena', 0.29], ['pena', 0.42], ['aguada', 0.55], ['pena', 0.66]],
}
/** Em cima do próprio papel a letra dispensa a placa. */
const letreiroNoPapel = (k, revela, onde) => (k.letra.placa === 4 ? letreiro({ ...k, letra: { ...k.letra, placa: 0, modo: 10 } }, revela, { onde }) : letreiro(k, revela, { onde }))

// ------------------------------------------------------------------ 5. a porta dupla: a fresta, o facho com pó e as folhas que se abrem
export const porta = {
  info: { id: 'porta-dupla', nome: 'Porta dupla', tipo: 'Castelo, taverna', icone: 'porta', duracaoS: 4.4, forte: 0.4, curta: 0.36, letreiro: 'pedra', cor: '#6e4526', graos: 'Pó no facho', frase: 'Uma fresta de luz, o ferrolho corre e as duas folhas se abrem com pó no facho.' },
  programas: {
    alem: `${TELA}
uniform float uForte; uniform float uFresta; uniform float uNoite;
void main(){ vec2 uv=naImagem(px); vec3 f=foto(comFundo(clamp(uv,0.,1.))); float d=caixa(px,uR,0.); vec2 q=px/uTela-.5; vec3 bo=texture(uBorrada,clamp(uv,0.,1.)).rgb; f=luzes(f,(bo*.6+vec3(.42,.34,.22))*uForte*exp(-dot(q,q)*3.2)); f*=1.-uNoite; vec3 l=leito(px,.42)*(1.-.75*exp(-max(d,0.)/(30.*uPt))); cor=vec4(mix(f,l,fora(d)),1.); }`,
    facho: `${TELA}
uniform float uFresta; uniform float uFacho;
void main(){ vec2 q=(px-uTela*vec2(.5,.44))/uTela.y; float an=atan(q.x,abs(q.y)+.25); float r=length(q); float w=uFresta*.5*uTela.x/uTela.y; float cor0=smoothstep(w+.012+.10*r,w*.4,abs(q.x)-.0); float ra=.55+.75*texture(uRuido,vec2(an*.62+.2,uS*.035)).r*texture(uRuido,vec2(an*1.7,.3-uS*.05)).g*1.6; float po=.7+.6*texture(uRuido,q*.55+vec2(uS*.02,-uS*.012)).r; vec3 c=mix(vec3(1.,.84,.56),texture(uBorrada,vec2(.5)).rgb*1.4,.35)*cor0*ra*po*uFacho*exp(-r*.75); float fi=exp(-pow(q.x/(.0016+w*.5),2.))*smoothstep(.62,.45,abs(q.y+.02)); c+=vec3(1.,.90,.70)*fi*uFacho*step(w,.02)*1.3; cor=vec4(c,0.); }`,
  },
  assar(k, assar) { for (const l of [0, 1]) assar(`porta${l}`, 'assarPorta', k.W * 0.5, k.H * 1.08, { uLado: l }) },
  quadro(k) {
    const { u, W, H } = k
    const c = camera(k, { zoom: 1.12, de: 0.38, ate: 0.92, curva: andar, dy: -0.4 })
    // Empurra, prende um instante no ferrolho e cede.
    const a = 0.018 * sair(trecho(u, 0.2, 0.27)) + 0.99 * gaveta(trecho(u, 0.33, 0.8))
    // No fim as folhas ficam dos dois lados, viradas de quina, sem tocar a imagem: a câmera avançou e as dobradiças saíram do quadro.
    const livre = Math.max(4 * k.pt, k.I[0] - 14 * k.pt)
    const fim = 1.38
    const ang = a * fim
    const longeDaMao = 1 + (W * 0.5 * Math.sin(fim)) / (H * 1.7)
    const sai = andar(trecho(u, 0.4, 0.86)) * Math.max(0, (W / 2 - livre) * longeDaMao + W * 0.5 * Math.cos(fim) - W / 2)
    const luz = 0.34 * sair(trecho(u, 0, 0.18)) + 0.30 * estouro(u, 0.3, 0.42, 0.9)
    const folha = (l) => ({ p: 'peca', t: { uTex: `porta${l}` }, s: folhaComDobradica(k, [l ? W * 0.5 + sai : -sai, -H * 0.04 - H * 0.16 * andar(trecho(u, 0.4, 0.86)), W * 0.5, H * (1.08 + 0.32 * andar(trecho(u, 0.4, 0.86)))], l ? 'direita' : 'esquerda', ang, { cor: [1, 0.94, 0.86, 1], mais: [luz + 0.42 * Math.sin(ang) * sair(trecho(u, 0.33, 0.6)), 0, 0, 0] }) })
    const facho = 0.8 * sair(trecho(u, 0.16, 0.24)) * (1 - 0.72 * suave(trecho(u, 0.33, 0.42))) * (1 - suave(trecho(u, 0.4, 0.8)))
    return [
      { p: 'alem', mistura: 'cheia', u: { ...tres(c), uForte: 0.8 * (1 - sair(trecho(u, 0.34, 0.8))), uFresta: a, uNoite: 0.25 * (1 - trecho(u, 0.2, 0.4)) } },
      folha(0), folha(1),
      { p: 'facho', mistura: 'soma', u: { uFresta: a, uFacho: facho } },
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 130, semente: 3, de: 0.18, ate: 0.95, vida: 0.34, area: [W * 0.32, H * 0.1, W * 0.36, H * 0.8], cor: [1, 0.88, 0.66], vel: [0, 34], abre: 260, tam: [1.2, 4.2], alfa: 0.55 }) },
      ...letreiro(k, trecho(u, 0.62, 0.92), { brilho: trecho(u, 0.72, 0.97) }).map((p) => sobe(k, p, trecho(u, 0.52, 0.7))),
      { p: 'veu', u: { uVeu: [0.012, 0.01, 0.008, 1 - sair(trecho(u, 0, 0.14))] } },
    ].filter((p) => p.p !== 'letreiro' || u > 0.52)
  },
  sons: [['encosta', 0.2], ['ferrolho', 0.31], ['rangido', 0.35], ['folga', 0.4], ['batente', 0.74], ['cinzel', 0.72]],
}

// ------------------------------------------------------------------ 14. a lembrança: a fotografia que revela na mesa
export const lembranca = {
  info: { id: 'lembranca', nome: 'Lembrança', tipo: 'Passado, memória', icone: 'relogio', duracaoS: 5, forte: 0.56, curta: 0.46, letreiro: 'mao', cor: '#7a5636', graos: 'Poeira', frase: 'Uma fotografia em branco cai na mesa, revela em sépia e a cor volta.' },
  programas: {
    fotografia: `${TELA}${MUNDO}
uniform sampler2D uTex; uniform vec4 uFolha; uniform float uRevela; uniform float uCorVolta; uniform float uQueda; uniform float uLuzQuente; uniform float uGiro;
void main(){ vec2 p=noMundo(px); vec2 m=uTela*.5; vec3 me=texture(uTex,p/uTela).rgb; vec2 lz=(px/uTela-vec2(.34,.18))*vec2(uTela.x/uTela.y,1.); me*=(.20+1.05*exp(-dot(lz,lz)*1.25))*uLuzQuente*vec3(1.05,.94,.80);
  vec2 c=uFolha.xy+uFolha.zw*.5; float cs=cos(uGiro), sn=sin(uGiro); vec2 f=mat2(cs,-sn,sn,cs)*(p-c)/(1.+uQueda*.55)+c-vec2(0.,-uQueda*uTela.y*.9); float d=caixa(f,uFolha,5.*uPt); vec2 qs=f-vec2(10.+uQueda*120.,14.+uQueda*160.)*uPt; float so=caixa(qs,uFolha,5.*uPt); me*=1.-.62*smoothstep((26.+uQueda*200.)*uPt,-6.*uPt,so)*(1.-uQueda*.7);
  vec2 q=f/uPt; float n1=texture(uRuido,q*.0024).r, n2=texture(uRuido,q*.02).g, gr=h1(floor(f/1.25)); vec3 pap=vec3(.945,.915,.850)*(.95+.06*n1+.03*(n2-.5)); pap*=1.-.10*smoothstep(26.*uPt,0.,-d); pap+=.05*smoothstep(3.*uPt,0.,abs(d+2.*uPt))*step(f.y,uFolha.y+uFolha.w*.5);
  vec2 uv=(f-uFim.xy)/uFim.zw; float b=caixa(f,uFim,0.); vec3 k=pap; if(b<.5){ vec2 v=comFundo(clamp(uv,0.,1.)); vec3 im=foto(v); float y=claro(im);
    // Revelar: o escuro chega primeiro, em manchas que correm como o líquido na bandeja.
    float o=.10+.62*y+.34*(n1-.4)+.10*uv.x; float r=smoothstep(o-.16,o+.10,uRevela*1.28); float ys=pow(clamp(y*1.06,0.,1.),.92); vec3 sep=mix(vec3(.17,.095,.055),vec3(.96,.88,.72),ys); vec3 vel=mix(pap*vec3(.99,.96,.90),sep,r); vel*=1.+(gr-.5)*.11*(1.-uCorVolta); float ris=step(.9965,h1(vec2(floor(q.x*.7),3.)))*step(.35,texture(uRuido,vec2(q.x*.01,q.y*.002)).r); vel+=ris*.16*r*(1.-uCorVolta); vel=mix(vel,vel*vec3(1.1,.95,.74),smoothstep(.45,1.,n1)*.35*r*(1.-uCorVolta)); float vi=length(uv-.5); vel=mix(vel,vec3(.90,.80,.62),smoothstep(.50,.76,vi)*.55*(1.-uCorVolta)*r);
    float oc=length((uv-vec2(.5,.54))*vec2(uFim.z/uFim.w,1.))*.62+(n1-.5)*.36; float cv=smoothstep(-.04,.22,uCorVolta*1.5-oc-.02); vec3 vivo=im*(1.+.18*exp(-pow((uCorVolta*1.5-oc-.1)*9.,2.))*(1.-uCorVolta)); k=mix(vel,vivo,cv); float si=smoothstep(3.*uPt,0.,-b); k*=1.-.25*si*(1.-uCorVolta); k=mix(k,pap,clamp(b+.5,0.,1.)); }
  float br=uv.x*.7+uv.y*.4-uRevela*1.6; k+=.10*exp(-br*br*60.)*(1.-uRevela)*uLuzQuente; cor=vec4(mix(k*mix(.62,1.,uLuzQuente),me,smoothstep(-.6,.6,d)),1.); }`,
  },
  assar(k, assar) {
    k.folha = k.sem ? cresce([0, 0, k.W, k.H], -k.H * 0.07) : cresce(junta(k.I, k.L), 30 * k.pt, 28 * k.pt)
    assar('mesa', 'assarMadeira', k.W, k.H, { uTab: 215, uDeitada: 1 })
  },
  quadro(k) {
    const { u } = k
    const c = cena(k, { zoom: 1.34, fy: 0.5, de: 0.1, ate: 0.86, curva: andar, fundo: 16 })
    const queda = 1 - sair(trecho(u, 0.03, 0.2))
    return [
      { p: 'fotografia', mistura: 'cheia', u: { ...tres(c), uFolha: k.folha, uQueda: queda, uGiro: (-0.05 - 0.2 * queda) * (1 - andar(trecho(u, 0.2, 0.84))), uRevela: suave(trecho(u, 0.12, 0.54)), uCorVolta: sair(trecho(u, 0.54, 0.92)) * 0.4 + trecho(u, 0.54, 0.92) * 0.6, uLuzQuente: sair(trecho(u, 0, 0.12)) }, t: { uTex: 'mesa' } },
      ...letreiro(k, trecho(u, 0.6, 0.9), { onde: c.em(k.L ?? [0, 0, 1, 1]) }),
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 44, semente: 12, de: 0.05, ate: 0.95, vida: 0.42, area: [0, 0, k.W * 0.7, k.H * 0.7], cor: [1, 0.86, 0.62], vel: [26, 30], tam: [1.2, 3], alfa: 0.3 }) },
    ]
  },
  sons: [['papelNaMesa', 0.13], ['banho', 0.22], ['caixinha', 0.54], ['pena', 0.64]],
}
export { cresce, junta, tres }
