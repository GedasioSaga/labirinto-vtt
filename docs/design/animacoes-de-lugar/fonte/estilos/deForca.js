// CINCO DE FORÇA: a ruína, o vitral, o perigo, a máquina e o sonho.
import { ASSA, TELA, PECA } from '../pintura/base.js'
import { camera, cena, graos, letreiro, peca } from '../conta/encenar.js'
import { andar, cair, corDe, estouro, gaveta, mistura, mola, prende, sair, sorteio, suave, trecho } from '../conta/curvas.js'
import { sobe } from './deFora.js'

const MUNDO = 'uniform vec3 uMundo; vec2 noMundo(vec2 p){ return (p-uTela*.5)/uMundo.x+uMundo.yz; }'
const uns = ({ uMundo, uR, uDesvio, uMacia = 0 }) => ({ ...(uMundo ? { uMundo } : {}), uR, uDesvio, uMacia })

// ------------------------------------------------------------------ 9. a ruína: os blocos caem, encaixam e a junta some
const FILAS = 6
export const ruina = {
  info: { id: 'ruina-que-se-monta', nome: 'Ruína que se monta', tipo: 'Ruína, masmorra', icone: 'lapide', duracaoS: 4.4, forte: 0.56, curta: 0.46, letreiro: 'pedra', cor: '#9a8d7a', graos: 'Pó de pedra', frase: 'Cada bloco cai com o seu pedaço do lugar; o último tranca a parede e as juntas somem.' },
  programas: {
    vazio: `${TELA} void main(){ vec2 q=px/uTela; float n=texture(uRuido,q*vec2(.9,.5)+vec2(uS*.02,-uS*.03)).r; vec3 c=mix(vec3(.05,.047,.045),uCor*.42,exp(-pow((q.x-.5)*2.6,2.))*smoothstep(1.05,-.1,q.y)*(.55+.7*n)); cor=vec4(c,1.); }`,
    bloco: `${PECA}
uniform float uLimpa; uniform vec2 uCima; uniform float uPulso;
void main(){ vec2 w=uv*uTela; vec3 pe=texture(uTex,uv).rgb; float d=caixa(w,uFim,0.); vec2 b=min(canto,1.-canto)*vMais.xy; float bo=min(b.x,b.y); float ru=texture(uRuido,w/uPt*.011).a; float q=smoothstep(0.,7.*uPt,bo-ru*3.*uPt); float luz=(canto.y<.5&&b.y<b.x?1.35:canto.y>.5&&b.y<b.x?.55:canto.x<.5?1.12:.72); vec3 c=pe*mix(luz*.62,1.,q)*mix(.45,1.,smoothstep(0.,2.4*uPt,bo));
  if(d<.5){ vec2 v=clamp((w-uFim.xy)/uFim.zw,0.,1.); vec3 im=foto(v); vec3 fr=im*(pe*1.75+.12); float k=mix(luz*.72,1.,q)*mix(.35,1.,smoothstep(0.,2.*uPt,bo)); vec3 af=fr*k; af+=vec3(1.,.86,.6)*uPulso*exp(-bo/(5.*uPt))*.9; float z=clamp(uLimpa*1.5-.5*texture(uRuido,w/uPt*.0016).r,0.,1.); c=mix(mix(af,im,z),c,smoothstep(-.5,.5,d)); }
  else c*=.55+.10*vMais.z; c*=1.-.55*smoothstep(26.*uPt,0.,d)*step(.5,d)*uLimpa; cor=vec4(c*vCor.rgb,1.)*vCor.a; }`,
  },
  assar(k, assar) {
    assar('pedra', 'assarPedra', k.W, k.H, { uBloco: [4000, 4000] })
    const r = sorteio(77)
    const alto = k.H / FILAS
    k.blocos = []
    for (let l = FILAS - 1; l >= 0; l--) {
      let x = -r() * alto
      while (x < k.W) { const w = alto * (1.25 + r() * 1.1); k.blocos.push({ x, y: l * alto, w, h: alto, l, a: r(), b: r(), c: r() }); x += w }
    }
    const meio = (b) => Math.hypot(b.x + b.w / 2 - k.W / 2, b.y + b.h / 2 - k.H * 0.36)
    k.chave = k.blocos.reduce((m, b) => (meio(b) < meio(m) ? b : m))
  },
  quadro(k) {
    const { u, H, pt } = k
    const golpe = estouro(u, 0.545, 0.56, 0.66)
    const c = cena(k, { zoom: 1.16, de: 0.1, ate: 0.92, curva: suave, fundo: 0 })
    const treme = golpe * 7 * pt * k.forca
    const em = ([x, y, w, h]) => { const r = c.em([x, y, w, h]); return [r[0] + Math.sin(u * 900) * treme, r[1] + Math.cos(u * 760) * treme, r[2], r[3]] }
    const limpa = suave(trecho(u, 0.6, 0.88))
    const pousados = []
    const caindo = []
    const po = []
    for (const b of k.blocos) {
      const chave = b === k.chave
      const pousa = chave ? 0.555 : 0.12 + ((FILAS - 1 - b.l) / FILAS) * 0.3 + b.a * 0.1
      const x = trecho(u, pousa - (chave ? 0.1 : 0.13), pousa)
      if (x <= 0) continue
      const queda = (1 - cair(x)) * H * (0.75 + 0.4 * b.b)
      const quique = x >= 1 ? -Math.abs(Math.sin(trecho(u, pousa, pousa + 0.05) * Math.PI)) * 7 * pt * (1 - trecho(u, pousa, pousa + 0.05)) : 0
      const [px, py, pw, ph] = em([b.x, b.y - queda + quique, b.w, b.h])
      const giro = (1 - x) * (b.c - 0.5) * 0.9
      ;(x >= 1 ? pousados : caindo).push(...peca(px + pw / 2, py + ph / 2, pw, ph, { giro, uv: [b.x / k.W, b.y / k.H, (b.x + b.w) / k.W, (b.y + b.h) / k.H], mais: [pw, ph, b.c, 0] }))
      const p = trecho(u, pousa, pousa + 0.2)
      if (p > 0 && p < 1) for (const s of [0, 0.5, 1]) { const t = pw * (0.32 + 0.5 * sair(p)) * (chave ? 1.7 : 1); po.push(...peca(px + pw * s, py + ph - 8 * pt, t, t * 0.62, { cor: [0.66, 0.6, 0.52, (chave ? 0.42 : 0.26) * (1 - p) ** 1.5 * k.particulas], mais: [1.1, 1, 0, 0] })) }
    }
    const u2 = { uLimpa: limpa, uPulso: golpe }
    return [
      { p: 'vazio', mistura: 'cheia' },
      { p: 'bloco', t: { uTex: 'pedra' }, u: u2, s: pousados }, { p: 'bloco', t: { uTex: 'pedra' }, u: u2, s: caindo }, { p: 'graos', s: po },
      { p: 'graos', s: graos(k, { n: 50, semente: 14, de: 0.1, ate: 0.95, vida: 0.24, area: [0, 0, k.W, H * 0.6], cor: [0.74, 0.68, 0.6], vel: [0, 220], abre: 40, tam: [1.2, 3.4], duro: 0.6, cheio: 1, alfa: 0.55 }) },
      ...(u >= 0.93 && !k.sem ? [{ p: 'lugar', area: k.I, mistura: 'cheia', u: { ...uns(c), uR: k.I, uMacia: 0, uClaro: 1, uLeito: 0, uSombra: 0, uCanto: 0 } }] : []),
      ...letreiro(k, trecho(u, 0.68, 0.94), { brilho: trecho(u, 0.76, 0.98) }).filter(() => u > 0.6).map((p) => { const x = trecho(u, 0.6, 0.69); const y = k.L[1] - (1 - cair(x)) * (k.L[1] + k.L[3]); return { ...p, area: [k.L[0], y, k.L[2], k.L[3]], u: { ...p.u, uL: [k.L[0], y, k.L[2], k.L[3]] } } }),
      { p: 'veu', u: { uVeu: [0.02, 0.018, 0.016, 1 - sair(trecho(u, 0, 0.12))] } },
    ]
  },
  sons: [['bloco', 0.13], ['bloco', 0.19], ['bloco', 0.25], ['bloco', 0.32], ['bloco', 0.38], ['bloco', 0.45], ['blocoMestre', 0.555], ['bloco', 0.69], ['cinzel', 0.74]],
}

// ------------------------------------------------------------------ 10. o vitral: acende pedaço por pedaço, e o chumbo derrete
export const vitral = {
  info: { id: 'vitral-que-acende', nome: 'Vitral que acende', tipo: 'Templo, altar', icone: 'templo', duracaoS: 5, forte: 0.6, curta: 0.52, letreiro: 'ouro', cor: '#d8b25a', graos: 'Pó dourado', frase: 'Vidro escuro; a luz sobe de pedaço em pedaço, o sol bate e o chumbo derrete.' },
  programas: {
    assarVidros: `${ASSA} uniform vec2 uGrade;
vec2 semente(vec2 i){ return vec2(h1(i+3.1),h1(i+8.7))*.78+.11; }
void main(){ vec2 g=px/uTela*uGrade; vec2 i=floor(g), f=fract(g); float a=9.; vec2 mr, mi; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 n=vec2(x,y); vec2 r=n+semente(i+n)-f; float d=dot(r,r); if(d<a){ a=d; mr=r; mi=n; } } float b=9.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 n=mi+vec2(x,y); vec2 r=n+semente(i+n)-f; if(dot(mr-r,mr-r)>.0001) b=min(b,dot(.5*(mr+r),normalize(r-mr))); } vec2 c=(i+mi+semente(i+mi))/uGrade; cor=vec4(clamp(c,0.,1.),clamp(b*2.4,0.,1.),h1(i+mi+.5)); }`,
    vitral: `${TELA}${MUNDO}
uniform sampler2D uTex; uniform sampler2D uMuro; uniform float uAcende; uniform float uFunde; uniform float uSol; uniform vec2 uGrade;
void main(){ vec2 p=noMundo(px); vec2 uv=(p-uFim.xy)/uFim.zw; float d=caixa(p,uFim,0.); vec2 u1=clamp(uv,0.,1.); vec4 v=texture(uTex,u1); vec4 vn=textureLod(uTex,u1,0.);
  vec2 cs=vn.rg; float ord=distance(cs*vec2(uFim.z/uFim.w,1.),vec2(.5*uFim.z/uFim.w,.94))*.68+vn.a*.16; float A=uAcende*1.42; float li=smoothstep(ord,ord+.045,A); float fl=exp(-max(A-ord-.03,0.)*7.)*li*(1.-smoothstep(.96,1.,uAcende)*.9);
  vec3 g=textureLod(uImg,cs,3.5).rgb*.62+foto(u1)*.38; float y=claro(g); g=max(mix(vec3(y),g,1.75),0.); g=pow(g,vec3(.92))*.94; float on=texture(uRuido,p/uPt*.0042+vn.a*3.).r; g*=.76+.48*on; float bis=v.b; g*=.70+.42*smoothstep(0.,.42,bis); vec3 ap=mix(vec3(.030,.034,.052),g*.13,.7)*(.6+.9*on);
  vec3 vi=mix(ap,g*(1.+fl*.75)+vec3(1.,.80,.45)*fl*.14,li); float O=clamp(uFunde*1.7-ord*.62,0.,1.); vec3 im=foto(comFundo(u1)); vi=mix(vi,im,smoothstep(.15,.95,O));
  float larg=mix(.115,.0,smoothstep(.0,.80,O)); float e=larg>.001?smoothstep(larg+.03,larg-.02,bis)*smoothstep(0.,.03,larg):0.; vec3 pb=vec3(.050,.052,.060)+vec3(.20,.20,.22)*smoothstep(larg*.75,larg*.30,bis)*(.25+.75*li)*.5; pb+=vec3(1.,.55,.2)*smoothstep(.02,.4,O)*smoothstep(.8,.4,O)*.55; vi=mix(vi,pb,e);
  // A parede: pedra no escuro, com a cor do vidro derramada em volta.
  vec3 mu=texture(uMuro,p/uTela).rgb; vec2 per=clamp(uv,.06,.94); vec3 der=texture(uBorrada,per).rgb; float cai=exp(-max(d,0.)/(230.*uPt)); vec3 w=mu*(vec3(.085,.088,.11)+der*cai*1.35*smoothstep(.15,1.,uAcende)); float bat=20.*uPt; float ba=smoothstep(.8,-.8,d-bat); vec3 pe=mix(vec3(.52,.48,.42),vec3(.30,.28,.26),smoothstep(0.,bat,d))*(.35+.55*smoothstep(.2,1.,uAcende))*(uv.y>1.?1.35:uv.y<0.?.6:uv.x<0.?1.:.8); pe*=.35+.65*smoothstep(0.,5.*uPt,d); w*=1.-.6*exp(-max(d-bat,0.)/(16.*uPt)); w=mix(w,pe,ba*(1.-uSem));
  vec3 c=mix(vi,w,smoothstep(-.5,.5,d)); vec2 q=(px/uTela-vec2(.5,.30))*vec2(uTela.x/uTela.y,1.); float an=atan(q.x,q.y); float ra=smoothstep(.35,.85,texture(uRuido,vec2(an*.75,.3+uS*.01)).r)*exp(-length(q)*.95); c+=(vec3(1.,.86,.56)*.34+der*.30)*ra*uSol; cor=vec4(c,1.); }`,
  },
  assar(k, assar) {
    const n = 7.5
    k.grade = k.proporcao > 1 ? [Math.round(n * k.proporcao), Math.round(n)] : [Math.round(n), Math.round(n / k.proporcao)]
    assar('vidros', 'assarVidros', k.I[2] * 0.75, k.I[3] * 0.75, { uGrade: k.grade }, { mip: false })
    assar('muro', 'assarPedra', k.W, k.H, { uBloco: [250, 128], uCor: corDe('#8d857a') })
  },
  quadro(k) {
    const { u } = k
    const c = cena(k, { zoom: 1.32, fy: 0.62, de: 0.12, ate: 0.92, curva: andar, fundo: 26 })
    return [
      { p: 'vitral', mistura: 'cheia', u: { ...uns(c), uGrade: k.grade, uAcende: 0.08 + 0.92 * (suave(trecho(u, 0.04, 0.6)) * 0.5 + trecho(u, 0.04, 0.6) * 0.5), uFunde: suave(trecho(u, 0.6, 0.94)), uSol: estouro(u, 0.5, 0.62, 0.95) }, t: { uTex: 'vidros', uMuro: 'muro' } },
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 80, semente: 17, de: 0.3, ate: 0.96, vida: 0.4, area: [k.W * 0.15, k.H * 0.05, k.W * 0.7, k.H * 0.75], cor: [1, 0.84, 0.5], vel: [14, 40], tam: [1.1, 3.2], alfa: 0.5 }) },
      ...letreiro(k, trecho(u, 0.64, 0.94), { brilho: trecho(u, 0.7, 0.98) }).filter(() => u > 0.6),
      { p: 'veu', u: { uVeu: [0.012, 0.014, 0.022, 1 - sair(trecho(u, 0, 0.12))] } },
    ]
  },
  sons: [['acorde1', 0.06], ['acorde2', 0.22], ['acorde3', 0.38], ['acorde4', 0.58], ['ouro', 0.68]],
}

// ------------------------------------------------------------------ 11. o perigo: corte seco, respiração e as garras que rasgam o escuro
export const perigo = {
  info: { id: 'corte-seco', nome: 'Corte seco', tipo: 'Perigo, covil', icone: 'perigo', duracaoS: 3.6, forte: 0.5, curta: 0.44, letreiro: 'riscado', cor: '#8e2f26', graos: 'Cinza', frase: 'Dois relances, uma respiração no escuro, e três riscos rasgam a tela.' },
  programas: {
    perigo: `${TELA}
uniform float uLuz; uniform float uRisco; uniform float uAbre; uniform vec4 uPerto; uniform float uVer; uniform float uPulsa; uniform vec2 uFaixa;
float garra(vec2 q, float k, float av, out float ao){ float a=-.40; vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float x0=(k-1.5)*.30; float cur=.09*sin(r.y*1.9+k*.7)+x0; float n=texture(uRuido,vec2(r.y*.34,k*.21)).a-.5; float n2=texture(uRuido,vec2(r.y*1.7,k*.31+.5)).a-.5; ao=(r.y+.72+.07*k)/1.44; float ponta=smoothstep(0.,.16,ao)*smoothstep(av+.001,av-.16,ao); float w=(.010+.006*sin(k*2.1)+uAbre*uAbre*.62)*ponta; return abs(r.x-cur+n*.030*(1.-uAbre*.2)+n2*.010)-w; }
void main(){ vec2 q=(px-uTela*.5)/uTela.y; vec2 uv=naImagem(px); float d=caixa(px,uR,0.); vec2 v=clamp(comFundo(clamp(uv,0.,1.)),0.,1.); vec2 vp=uVer>.5?uPerto.xy+(px/uTela-.5)*uPerto.zw:v; vec3 im=foto(clamp(vp,0.,1.)); float y=claro(im); float grao=h1(floor(px/2.)+floor(uS*12.))-.5; y=smoothstep(uFaixa.x,uFaixa.y,y+grao*.07*uFaixa.y); vec3 duo=mix(vec3(.022,.012,.014),mix(uCor*.95,vec3(.86,.70,.60),smoothstep(.72,1.,y)*.85),y); float vi=dot(q,q); duo*=uLuz*(1.-smoothstep(.10,.95,vi)*.85); vec3 c=duo+uCor*.10*uPulsa*smoothstep(.15,.8,vi);
  float g=9., ao; for(int k=0;k<4;k++){ float av=clamp(uRisco*1.9-float(k)*.26,0.,1.)*1.16; float gd=garra(q,float(k),av,ao); g=min(g,av>0.?gd:9.); }
  vec3 vivo=foto(v); vec3 fo=leito(px,.42); fo=mix(fo,uCor*.10,.5)*(1.-.5*exp(-max(d,0.)/(26.*uPt))); vec3 lim=mix(vivo,fo,fora(d)); float ab=smoothstep(.0025,-.0025,g); if(uAbre>.985) ab=1.; float labio=smoothstep(.016,.0,abs(g+.002))*(1.-uAbre); c*=1.-.6*smoothstep(.05,0.,g)*(1.-ab); c=mix(c,lim*(1.+.5*(1.-uAbre)*smoothstep(0.,-.02,g)),ab); c+=vec3(1.,.72,.58)*labio*.75*step(.001,uRisco)*smoothstep(1.,.35,uAbre); cor=vec4(c,1.); }`,
    marcas: `${TELA} uniform float uForte;
void main(){ vec2 q=(px-uTela*.5)/uTela.y; float d=caixa(px,uFim,0.); float g=9.; for(int k=0;k<4;k++){ float f=float(k); float a=-.40; vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float cur=.09*sin(r.y*1.9+f*.7)+(f-1.5)*.30; float n=texture(uRuido,vec2(r.y*.34,f*.21)).a-.5; float n2=texture(uRuido,vec2(r.y*1.7,f*.31+.5)).a-.5; float po=smoothstep(-.86,-.60,r.y)*smoothstep(.86,.55,r.y); g=min(g,abs(r.x-cur+n*.03+n2*.012)-.009*po); } float a=smoothstep(.002,-.002,g)*step(1.,d); float b=smoothstep(.010,.0,abs(g-.002))*step(1.,d)*.5; vec3 c=uCor*.95*b; cor=vec4(c*uForte*(1.-a),a*.75*uForte); }`,
  },
  quadro(k) {
    const { u, s } = k
    const c = camera(k, { zoom: 1.12, de: 0.6, ate: 0.95, curva: andar, fundo: 26 })
    // Três luzes em mais de um segundo, com vermelho fechado: longe do limite de pisca-pisca que faz mal.
    const um = u >= 0.05 && u < 0.115
    const dois = u >= 0.2 && u < 0.275
    const cheio = u >= 0.34
    const respira = 0.5 + 0.5 * Math.sin((u - 0.34) * 26)
    const luz = um || dois ? 0.9 : cheio ? 0.34 + 0.22 * respira : 0
    const zoom = um ? 3.4 - (u - 0.05) * 3 : 2.3 + (u - 0.2) * 3
    const prop = (k.W / k.H) / k.proporcao
    const janela = prop > 1 ? [1 / zoom, 1 / (zoom * prop)] : [prop / zoom, 1 / zoom]
    const alvo = um ? [0.36, 0.42] : [0.66, 0.6]
    const pulsa = Math.max(estouro(u, 0.13, 0.15, 0.2), estouro(u, 0.285, 0.3, 0.34), 0.6 * respira * (cheio ? 1 : 0))
    return [
      { p: 'perigo', mistura: 'cheia', u: { ...uns(c), uR: cheio && u < 0.6 ? cobreRespirando(c.uR, 1 + 0.025 * respira * k.forca, k) : c.uR, uLuz: luz, uVer: um || dois ? 1 : 0, uFaixa: [clara(k.tons.sombra) * 0.8, Math.max(0.12, clara(k.tons.luz) * 0.96)], uPerto: [...alvo, ...janela], uRisco: trecho(u, 0.475, 0.555), uAbre: gaveta(trecho(u, 0.55, 0.8)), uPulsa: pulsa } },
      { p: 'marcas', u: { uForte: suave(trecho(u, 0.66, 0.9)) } },
      { p: 'graos', s: graos(k, { n: 60, semente: 19, de: 0.46, ate: 0.95, vida: 0.3, area: [0, 0, k.W, k.H * 0.9], cor: [0.3, 0.24, 0.23], vel: [36, 70], abre: 90, tam: [1.3, 4], duro: 0.5, cheio: 1, alfa: 0.6 }) },
      ...letreiro(k, trecho(u, 0.66, 0.86)).filter(() => u > 0.6 && s > 0),
    ]
  },
  sons: [['golpe', 0.05], ['coracao', 0.13], ['golpe', 0.2], ['coracao', 0.29], ['folego', 0.34], ['garras', 0.475], ['baixo', 0.5], ['garraCurta', 0.67]],
}
const clara = ([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114
const cobreRespirando = ([x, y, w, h], z, k) => [k.W / 2 - (k.W / 2 - x) * z, k.H / 2 - (k.H / 2 - y) * z, w * z, h * z]

// ------------------------------------------------------------------ 12. a máquina: engrenagens, ferrolhos, vapor, e a comporta corre
export const maquina = {
  info: { id: 'comporta-rebitada', nome: 'Comporta rebitada', tipo: 'Laboratório, fábrica', icone: 'engrenagem', duracaoS: 4.6, forte: 0.47, curta: 0.42, letreiro: 'estampado', cor: '#5f6a6c', graos: 'Vapor', frase: 'As engrenagens vencem dente por dente, os ferrolhos recolhem e a comporta corre.' },
  programas: {
    atras: `${TELA} uniform float uClaridade; uniform float uFenda;
void main(){ vec2 uv=naImagem(px); float d=caixa(px,uR,0.); vec3 f=foto(comFundo(clamp(uv,0.,1.))); f*=mix(.35,1.,uClaridade); vec3 l=leito(px,.42)*(1.-.6*exp(-max(d,0.)/(28.*uPt))); vec3 c=mix(f,l,fora(d)); float b=abs(px.x-uTela.x*.5)-uFenda; c*=mix(1.,.35+.65*smoothstep(0.,-70.*uPt,b),1.-uClaridade); cor=vec4(c,1.); }`,
    chapa: `${PECA} uniform vec3 uLampada; uniform float uFaisca;
void main(){ vec4 t=texture(uTex,uv,0.); vec2 q=(px-uLampada.xy*uTela)/uTela.y; float l=uLampada.z*(.30+1.35*exp(-dot(q,q)*3.0)); float bo=vMais.x>.5?1.-canto.x:canto.x; vec3 c=t.rgb*l*vec3(1.05,.98,.88); c+=vec3(.9,.95,1.)*.18*smoothstep(.0045,.0,bo)*l; c*=1.-.45*smoothstep(.0,.03,bo)*smoothstep(.06,.03,bo)*.4; cor=vec4(c*t.a,t.a)*vCor.a; }`,
    roda: `${PECA} uniform vec3 uLampada;
void main(){ vec4 t=texture(uTex,uv,-.3); vec2 q=(px-uLampada.xy*uTela)/uTela.y; float l=uLampada.z*(.34+1.35*exp(-dot(q,q)*3.0)); cor=vec4(t.rgb*l*vMais.x,t.a)*vCor.a; }`,
  },
  assar(k, assar) {
    assar('chapa', 'assarChapa', k.W * 0.56, k.H, { uPlaca: [430, 360] })
    assar('rodas', 'assarRodas', 2048, 512)
  },
  quadro(k) {
    const { u, W, H, pt } = k
    const c = camera(k, { zoom: 1.16, de: 0.42, ate: 0.93, curva: andar, fundo: 30 })
    // Dente por dente: cada passo vence, para e vence de novo.
    const passos = 7
    const bruto = trecho(u, 0.1, 0.4) * passos
    const dente = Math.floor(bruto) + mola(prende((bruto % 1) * 1.6), 1, 6)
    const giro = (Math.min(dente, passos) * Math.PI) / 10 + andar(trecho(u, 0.46, 0.84)) * 2.6
    const solta = 0.012 * sair(trecho(u, 0.455, 0.475)) + 0.988 * andar(trecho(u, 0.5, 0.86))
    const vao = Math.max(4 * pt, k.I[0] - 14 * pt)
    const anda = solta * (W / 2 - vao)
    const meia = W * 0.56
    const esqX = W / 2 - anda - meia
    const dirX = W / 2 + anda
    const lamp = [0.5, 0.42, (0.16 + 0.84 * sair(trecho(u, 0.02, 0.16))) * mistura(1, 0.62, suave(trecho(u, 0.55, 0.95)))]
    const rodas = (sinal, borda) => {
      const s = []
      const x = (d) => borda + sinal * d * pt
      const poe = (d, y, t, q, g) => { s.push(...peca(x(d) + 7 * pt, y + 11 * pt, t * pt, t * pt, { giro: g, uv: [q / 4, 0, q / 4 + 0.25, 1], mais: [0, 0, 0, 0], cor: [1, 1, 1, 0.45] }), ...peca(x(d), y, t * pt, t * pt, { giro: g, uv: [q / 4, 0, q / 4 + 0.25, 1] })) }
      poe(150, H * 0.5, 250, 0, sinal * giro)
      poe(150, H * 0.5 - 206 * pt, 190, 1, -sinal * giro * 1.42 + 0.22)
      poe(150, H * 0.5 + 198 * pt, 170, 2, -sinal * giro * 1.8 + 0.1)
      return s
    }
    const ferrolhos = [0.2, 0.5, 0.8].map((y, i) => { const r = gaveta(trecho(u, 0.36 + i * 0.028, 0.41 + i * 0.028)); return peca(W / 2 + anda + r * 104 * pt, H * y + (i === 1 ? 0 : 0), 230 * pt, 130 * pt, { uv: [0.75, 0, 1, 1], mais: [0.95, 0, 0, 0] }) }).flat()
    const vapor = []
    const r = sorteio(41)
    for (let i = 0; i < 34 * k.particulas; i++) {
      const [a, b, e, f] = [r(), r(), r(), r()]
      const x = trecho(u, 0.44 + a * 0.12, 0.62 + a * 0.2 + 0.1 * b)
      if (x <= 0 || x >= 1) continue
      const lado = i % 2 ? 1 : -1
      const t = (90 + 260 * sair(x)) * (0.7 + 0.6 * b) * pt
      vapor.push(...peca(W / 2 + lado * (anda * 0.9 + (20 + 230 * f) * sair(x) * pt), H * (0.12 + 0.8 * e) - 150 * pt * sair(x), t, t, { cor: [0.86, 0.88, 0.88, 0.34 * Math.sin(Math.PI * x ** 0.6)], mais: [1.3, 0.8, 0, 0] }))
    }
    const uL = { uLampada: lamp }
    return [
      { p: 'atras', mistura: 'cheia', u: { ...uns(c), uClaridade: suave(trecho(u, 0.5, 0.88)), uFenda: anda } },
      { p: 'chapa', t: { uTex: 'chapa' }, u: uL, s: [...peca(esqX + meia / 2, H / 2, meia, H, { mais: [1, 0, 0, 0] }), ...peca(dirX + meia / 2, H / 2, meia, H, { uv: [1, 0, 0, 1] })] },
      { p: 'roda', t: { uTex: 'rodas' }, u: uL, s: [...rodas(-1, W / 2 - anda), ...rodas(1, W / 2 + anda), ...ferrolhos] },
      { p: 'graos', s: vapor },
      ...letreiro(k, trecho(u, 0.66, 0.92), { brilho: trecho(u, 0.72, 0.97) }).filter(() => u > 0.52).map((p) => sobe(k, p, trecho(u, 0.52, 0.68))),
      { p: 'veu', u: { uVeu: [0.012, 0.013, 0.014, 1 - sair(trecho(u, 0, 0.1))] } },
    ]
  },
  sons: [...[0, 1, 2, 3, 4, 5, 6].map((i) => ['dente', 0.1 + (0.3 / 7) * i + 0.012]), ['ferro', 0.375], ['ferro', 0.403], ['ferro', 0.431], ['vapor', 0.455], ['comporta', 0.5], ['prensa', 0.68]],
}

// ------------------------------------------------------------------ 13. o sonho: tinta na água que vira o lugar
export const sonho = {
  info: { id: 'tinta-na-agua', nome: 'Tinta na água', tipo: 'Sonho, magia', icone: 'lua', duracaoS: 4.8, forte: 0.42, curta: 0.4, letreiro: 'agua', cor: '#7a5bb0', graos: 'Bolhas de luz', frase: 'Uma gota cai, a tinta floresce em volutas e as volutas viram o lugar.' },
  programas: {
    sonho: `${TELA}
uniform float uFlor; uniform float uTorce; uniform float uGota; uniform float uCalma;
vec2 vo(vec2 p, float t){ vec2 a=vec2(textureLod(uRuido,p*.34+vec2(t*.021,-t*.013),2.).r,textureLod(uRuido,p*.34+vec2(.51,.23)+vec2(-t*.017,t*.019),2.).g)-.5; vec2 b=vec2(textureLod(uRuido,p*.92+a*.8+vec2(0.,-t*.04),1.).g,textureLod(uRuido,p*.92+a*.8+.37,1.).r)-.5; return a*1.25+b*.52; }
void main(){ vec2 q=(px-uTela*vec2(.5,.46))/uTela.y; vec2 w=vo(q,uS); vec2 w0=vo(vec2(0.),uS)*(1.-smoothstep(0.,.7,uFlor)); float d=caixa(px,uR,0.); float r=length(q); float gi=uTorce*2.4*exp(-r*1.7); vec2 qr=mat2(cos(gi),-sin(gi),sin(gi),cos(gi))*q; vec2 des=(qr-q)*uTela.y+w*uTorce*uTela.y*.62; vec2 uv=clamp(comFundo(clamp((px+des-uR.xy)/uR.zw,0.,1.)),0.,1.); vec3 im=foto(uv);
  // Três flores de tinta: a gota do meio e duas que nascem da queda dela.
  float R=uFlor*1.75; vec2 z=q+(w-w0)*(.55*(1.-uFlor*.55)); float n=textureLod(uRuido,q*1.7+w*1.2,1.).r; float f1=R-length(z*vec2(.86,1.)); float f2=R*.82-.16-length(z-vec2(-.42,.16)); float f3=R*.80-.16-length(z-vec2(.44,-.08)); float f=max(f1,max(f2,f3))+(n-.5)*.34*(1.-uCalma); float m=smoothstep(-.06,.20,f)*smoothstep(0.,.06,uFlor); float fio=exp(-abs(f-.02)*13.)*(1.-uCalma); float ve=smoothstep(.0,.9,f);
  vec3 ag=mix(vec3(.030,.026,.060),uCor*.30,exp(-r*1.5)); ag+=uCor*.13*smoothstep(.55,.8,textureLod(uRuido,q*.8+w*.5+vec2(0.,uS*.02),1.).b)*exp(-r); vec3 t1=mix(uCor*1.35,vec3(.26,.72,.78),clamp(w.x*2.2+.5,0.,1.)); vec3 ti=mix(t1,im*mix(1.12,1.,uCalma),smoothstep(.02,.55,ve+uCalma)); ti=mix(ti,ti*(.72+.6*n),1.-uCalma); float dentro=1.-fora(d); vec3 fu=leito(px,.42); fu=mix(fu,uCor*.24*(.5+1.1*smoothstep(.3,.8,n)),.55)*(1.-.45*exp(-max(d,0.)/(26.*uPt))); vec3 alvo=mix(mix(ti,fu,smoothstep(.0,1.,uCalma)*(1.-dentro)),ti,dentro); vec3 c=mix(ag,alvo,m); c+=mix(vec3(.75,.62,1.),vec3(.5,.95,1.),n)*fio*.42*smoothstep(0.,.12,uFlor);
  // A gota, antes de tocar.
  float go=length((q-vec2(0.,mix(-.62,-.02,uGota*uGota)))*vec2(1.,.72+.2*uGota)); c+=mix(uCor*1.6,vec3(.9,.85,1.),.5)*smoothstep(.024,.012,go)*step(uGota,.999)*step(.001,uGota); float an=length(q-vec2(0.,-.02))-uFlor*2.2; c+=uCor*.9*exp(-an*an*900.)*smoothstep(.34,.0,uFlor)*step(.0001,uFlor); cor=vec4(c,1.); }`,
  },
  quadro(k) {
    const { u } = k
    const c = camera(k, { zoom: 1.2, de: 0.5, ate: 0.95, curva: andar, fundo: 40, dx: 0.6 })
    return [
      { p: 'sonho', mistura: 'cheia', u: { ...uns(c), uGota: trecho(u, 0.02, 0.15), uFlor: sair(trecho(u, 0.15, 0.78)) * 0.72 + suave(trecho(u, 0.15, 0.78)) * 0.28, uTorce: (1 - sair(trecho(u, 0.2, 0.9))) * (1 - suave(trecho(u, 0.7, 0.93))), uCalma: suave(trecho(u, 0.46, 0.9)) } },
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 70, semente: 23, de: 0.2, ate: 0.96, vida: 0.36, area: [k.W * 0.1, k.H * 0.1, k.W * 0.8, k.H * 0.85], cor: [0.78, 0.7, 1], vel: [0, -110], balanco: 30, tam: [1.4, 4.4], duro: 1.1, alfa: 0.5 }) },
      ...letreiro(k, trecho(u, 0.54, 0.92)).filter(() => u > 0.5),
      { p: 'veu', u: { uVeu: [0.015, 0.012, 0.03, 1 - sair(trecho(u, 0, 0.1))] } },
    ]
  },
  sons: [['gota', 0.15], ['floresce', 0.17], ['vidros', 0.44], ['vidroLongo', 0.6]],
}
