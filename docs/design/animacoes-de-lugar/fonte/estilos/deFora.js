// CINCO DE FORA: a névoa, a caverna, a cidade, o mar e a floresta.
import { TELA, PECA } from '../pintura/base.js'
import { camera, graos, letreiro, peca } from '../conta/encenar.js'
import { andar, corDe, estouro, mistura, prende, sair, sorteio, suave, trecho } from '../conta/curvas.js'

const so = ({ uR, uDesvio, uMacia }) => ({ uR, uDesvio, uMacia })

// ------------------------------------------------------------------ 3. a névoa: bancos que se afastam do meio, o perto antes do longe
export const nevoa = {
  info: { id: 'nevoa-que-abre', nome: 'Névoa que abre', tipo: 'Pântano, serra', icone: 'floco', duracaoS: 4.6, forte: 0.44, curta: 0.36, letreiro: 'nevoa', cor: '#b9c6cc', graos: 'Gotículas', frase: 'Vultos primeiro; depois os bancos de névoa se rasgam e o fundo aparece por último.' },
  programas: {
    nevoa: `${TELA}
uniform float uRasga; uniform float uBase; uniform float uClarea;
float banco(vec2 p, float k){ return textureLod(uRuido,p*.30+vec2(k*.31,k*.17),3.2).r*.60+textureLod(uRuido,p*.72+vec2(-k*.4,k*.23),3.).g*.28+textureLod(uRuido,p*1.7+vec2(k*.2,-k*.3),2.).r*.12; }
void main(){ vec2 uv=naImagem(px); vec2 u1=clamp(uv,0.,1.); float d=caixa(px,uR,0.); vec2 q=(px-uTela*vec2(.5,.47))/uTela.y; float r=length(q*vec2(.80,1.)); vec2 dir=q/max(r,.05);
  // Os bancos fogem do meio enquanto rasgam: a amostra vem de mais perto do centro a cada instante.
  float fuga=uRasga*.55; vec2 w=vec2(texture(uRuido,q*.5+uS*.012).g,texture(uRuido,q*.5+.37-uS*.010).r)-.5;
  float n1=banco(q-dir*fuga*.55+w*.22,uS*.050), n2=banco(q*1.7-dir*fuga*1.1+w*.30+3.1,uS*.085), n3=banco(q*.75-dir*fuga*1.7+w*.18+7.7,-uS*.12);
  float n=n1*.48+n2*.24+n3*.28; float luzN=(banco(q-dir*fuga*.55+w*.22+vec2(.06,.11),uS*.050)-n1)*1.5;
  float R=uRasga*2.3-.52; float fecha=smoothstep(R-.16,R+.40,r+(n-.5)*1.5); float z=longe(u1); float dist=uBase*(.30+.95*z)*(.72+.5*n); float f=1.-(1.-clamp(fecha*(.52+.42*z+.30*n),0.,1.))*(1.-clamp(dist,0.,1.)); f=clamp(f,0.,1.);
  vec3 im=foto(comFundo(u1)); vec3 vul=mix(im,vec3(claro(im))*mix(vec3(.62,.70,.76),uCor,.5),uBase*.75); im=mix(im,vul*.82,uBase); vec3 fd=leito(px,.5); fd=mix(fd,uCor*.32,.38*smoothstep(.2,.8,n1)*smoothstep(.35,.9,r)); fd*=1.-.55*exp(-max(d,0.)/(30.*uPt)); vec3 c=mix(im,fd,fora(d));
  vec3 nv=mix(uCor*.62,mix(uCor,vec3(1.),.42),clamp(.50+luzN+(.30-q.y)*.45+(n-.5)*.35,0.,1.)); nv=mix(nv,texture(uBorrada,clamp(u1*.6+.2,0.,1.)).rgb*1.15,.30); nv*=.55+.55*uClarea; float dentro=1.-fora(d); float fr=f*mix(1.,dentro,smoothstep(.90,1.,uRasga)); c=mix(c,nv,fr); cor=vec4(c,1.); }`,
  },
  quadro(k) {
    const { u } = k
    const c = camera(k, { zoom: 1.3, fy: 0.55, de: 0.36, ate: 0.94, curva: andar, fundo: 70 })
    const rasga = 0.2 * suave(trecho(u, 0, 0.32)) + 0.8 * andar(trecho(u, 0.12, 0.8))
    return [
      { p: 'nevoa', mistura: 'cheia', u: { ...so(c), uRasga: rasga, uBase: 0.8 * (1 - suave(trecho(u, 0.3, 0.8))), uClarea: suave(trecho(u, 0, 0.45)) } },
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 70, semente: 8, de: 0.05, ate: 0.92, vida: 0.4, area: [0, 0, k.W, k.H], cor: [0.8, 0.88, 0.92], vel: [40, 12], tam: [1, 2.6], alfa: 0.3 }) },
      ...letreiro(k, trecho(u, 0.52, 0.93)),
    ]
  },
  sons: [['sopro', 0], ['rasgo', 0.34], ['vidroLongo', 0.5]],
}

// ------------------------------------------------------------------ 4. a caverna: a tocha entra e a luz corre pela pedra
export const caverna = {
  info: { id: 'tocha-na-caverna', nome: 'Tocha na caverna', tipo: 'Caverna, mina', icone: 'caverna', duracaoS: 4.6, forte: 0.56, curta: 0.48, letreiro: 'brasa', cor: '#6d5a4c', graos: 'Fagulhas', frase: 'No escuro, uma tocha entra pelo canto; a luz acha a pedra, depois o lugar.' },
  programas: {
    caverna: `${TELA}
uniform sampler2D uTex; uniform vec2 uTocha; uniform float uChama; uniform float uDia; uniform float uBoca; uniform float uZoom; uniform float uAlto;
float altura(vec2 v){ return texture(uTex,v).a; }
float lum(vec2 v){ return claro(textureLod(uImg,v,2.2).rgb); }
void main(){ vec2 uv=naImagem(px); vec2 u1=clamp(comFundo(clamp(uv,0.,1.)),0.,1.); vec2 L=uTocha*uTela; vec2 q=(px-L)/uTela.y; float dist=length(q); float d=caixa(px,uR,0.);
  // A imagem ganha relevo pela própria luz: o que clareia vira face, o que escurece vira fenda.
  vec2 e=vec2(2.4)*uPt/uR.zw; vec3 n=normalize(vec3((lum(u1-vec2(e.x,0.))-lum(u1+vec2(e.x,0.)))*2.4,(lum(u1-vec2(0.,e.y))-lum(u1+vec2(0.,e.y)))*2.4,1.)); vec3 l=normalize(vec3(-q,.34)); float inc=max(0.,dot(n,l)); float at=uChama*uAlto/(1.+dist*dist*(26./(uAlto*uAlto))); vec3 fogo=vec3(1.,.60,.27);
  vec3 im=foto(u1); vec3 fi=vec3(1.,.74,.50); vec3 a=im*(fi*min(at,1.5)*(.30+1.30*inc)+fi*.05*uChama)+fogo*min(at,1.)*.045; vec3 alem=max(a-.62,0.); a=min(a,.62)+.36*(1.-exp(-alem/.36)); a=mix(a,im,uDia);
  // A boca de pedra, com o relevo assado: a tocha acende a face virada para ela.
  vec2 v=(px/uTela-.5)/uZoom+.5; vec4 ro=texture(uTex,v); vec2 er=1.6*uPt/uTela/uZoom; vec3 nr=normalize(vec3((altura(v-vec2(er.x,0.))-altura(v+vec2(er.x,0.)))*3.6,(altura(v-vec2(0.,er.y))-altura(v+vec2(0.,er.y)))*3.6,.34)); float ir=max(0.,dot(nr,l)); vec3 rc=ro.rgb*(fogo*at*2.6*ir*(.3+.9*ro.a)+vec3(.030,.036,.052)*(.3+ro.a)+mix(fogo,vec3(.8,.75,.7),.45)*.10*uDia*(.2+.8*max(0.,nr.y*.8+nr.z*.3))*(.3+.9*smoothstep(.2,1.,px.y/uTela.y))); rc*=1.-.55*uDia*uDia;
  vec2 b=(px-uTela*.5)/(uTela*.5); float rb=length(vec2(pow(abs(b.x),2.4),pow(abs(b.y),2.4))); float fu=pow(rb,1./2.4)+(ro.a-.5)*.42+(texture(uRuido,v*1.3).r-.5)*.20; float boca=smoothstep(uBoca-.02,uBoca+.05,fu); float bc=mix(boca,boca*uSem,smoothstep(.30,.80,uDia)); bc=max(bc,fora(d)); float so=smoothstep(uBoca-.32,uBoca,fu)*(1.-uDia); a*=1.-.65*so; rc*=1.-.85*exp(-max(d,0.)/(38.*uPt))*uDia;
  vec3 c=mix(a,rc,bc);
  // A chama: gota de fogo com a ponta que lambe.
  vec2 f=(px-L)/(uTela.y*.075); float wy=(texture(uRuido,vec2(.3,f.y*.10+uS*1.7)).r-.5)*.9*smoothstep(.3,-1.6,f.y); f.x+=wy; float corpo=1.-length(vec2(f.x*(1.25+smoothstep(.2,-1.9,f.y)*2.4),(f.y+.45)*.72)); corpo+= (texture(uRuido,vec2(f.x*.22,f.y*.20+uS*1.25)).g-.5)*.8; float vis=uChama*(1.-smoothstep(.0,.30,uDia)); float ch=smoothstep(.05,.55,corpo); vec3 cf=mix(vec3(.95,.24,.04),vec3(1.,.78,.32),smoothstep(.1,.6,corpo)); cf=mix(cf,vec3(1.,.97,.85),smoothstep(.55,.95,corpo)); vis*=1.-smoothstep(.55,.85,lum(uv)*uChama*step(d,0.)*min(at,1.)); c=mix(c,cf,ch*clamp(vis,0.,1.)); c+=fogo*exp(-dist*7.)*.42*vis;
  cor=vec4(c,1.); }`,
  },
  assar(k, assar) { assar('rocha', 'assarRocha', k.W * 0.8, k.H * 0.8) },
  quadro(k) {
    const { u, s } = k
    const c = camera(k, { zoom: 1.2, fy: 0.52, de: 0.44, ate: 0.95, curva: andar, fundo: 40, dy: 0.5 })
    const anda = suave(trecho(u, -0.12, 0.58)) * 1.02 - 0.02
    const tremor = 1 + 0.10 * Math.sin(s * 23) * Math.sin(s * 9.1) + 0.05 * Math.sin(s * 41)
    const dia = sair(trecho(u, 0.55, 0.9)) * 0.5 + suave(trecho(u, 0.55, 0.93)) * 0.5
    // Entra por baixo, na mão de quem anda: o passo aparece no sobe e desce.
    const tocha = [mistura(-0.06, 0.53, anda) + 0.10 * Math.sin(anda * Math.PI), mistura(0.86, 0.5, anda) - 0.12 * Math.sin(anda * Math.PI) + 0.010 * Math.sin(anda * 26) * (1 - anda)]
    return [
      { p: 'caverna', mistura: 'cheia', u: { ...so(c), uTocha: tocha, uChama: tremor * sair(trecho(u, 0, 0.08)), uAlto: 0.78 + 0.35 * anda + 1.7 * estouro(u, 0.48, 0.58, 1.2), uDia: k.sem ? dia * 0.5 : dia, uBoca: 0.56 + 0.2 * suave(trecho(u, 0.1, 0.5)) + (k.sem ? 0.16 : 0.9) * suave(trecho(u, 0.5, 0.86)), uZoom: 1.02 + 0.22 * suave(trecho(u, 0.05, 0.9)) }, t: { uTex: 'rocha' } },
      { p: 'graos', mistura: 'soma', s: [
        ...graos(k, { n: 46, semente: 6, de: 0.04, ate: 0.66, vida: 0.2, area: [k.W * tocha[0] - 20, k.H * tocha[1] - 60 * k.pt, 40, 40], cor: [1, 0.55, 0.16], vel: [-30, -240], abre: 190, tam: [1.4, 3.4], duro: 0.8, alfa: 0.95 }),
        ...graos(k, { n: 80, semente: 7, de: 0.52, ate: 0.95, vida: 0.28, area: [k.W * 0.2, k.H * 0.45, k.W * 0.6, k.H * 0.4], cor: [1, 0.52, 0.16], vel: [20, -330], abre: 260, tam: [1.2, 3.2], duro: 0.8, alfa: 0.8 })] },
      ...letreiro(k, trecho(u, 0.66, 0.94), { clara: 0.22 + 0.78 * dia }).filter(() => u > 0.58),
    ].map((p) => (p.p === 'letreiro' ? sobe(k, p, trecho(u, 0.58, 0.72)) : p))
  },
  sons: [['chama', 0], ['pingo', 0.2], ['labareda', 0.475], ['brasa', 0.64]],
}
/** A placa sobe do pé do palco até o lugar dela. */
export function sobe(k, passo, x) {
  const [a, b, w, h] = k.L
  if (k.deLado) {
    // Ao lado da imagem não há pé do palco por perto: a placa vem da direita, e espera o lugar aparecer.
    const vem = [a + (1 - sair(trecho(x, 0.3, 1))) * (k.W - a + 8), b, w, h]
    return { ...passo, area: vem, u: { ...passo.u, uL: vem } }
  }
  const e = sair(x)
  const y = b + (1 - e) * (k.H - b + 8)
  return { ...passo, area: [a, y, w, h], u: { ...passo.u, uL: [a, y, w, h] } }
}

// ------------------------------------------------------------------ 6. a cidade: o voo desce até os telhados e passa entre eles
export const cidade = {
  info: { id: 'telhados-da-cidade', nome: 'Telhados da cidade', tipo: 'Cidade, porto', icone: 'torre', duracaoS: 4.6, forte: 0.5, curta: 0.42, letreiro: 'pintado', cor: '#8a5a44', graos: 'Fuligem', frase: 'O voo desce até a altura das chaminés, passa entre os telhados e chega.' },
  programas: {
    telhado: `${PECA}
uniform vec3 uSombra; uniform vec3 uAlta; uniform vec3 uBruma; uniform float uTopo;
void main(){ float L=vMais.x; float y=min(uv.y,.955); vec4 t=texture(uTex,vec2(uv.x,(L+clamp(y,.004,.99))*.25),vMais.w); float a=t.a; if(a<.003){ cor=vec4(0.); return; } float v=t.r/a, j=t.b/a; vec3 c=mix(uSombra,uAlta,smoothstep(.10,.85,v)); c=mix(c,c*uCor*2.1,smoothstep(.42,.52,v)*.62); c*=vMais.z; c=mix(c,vec3(1.,.74,.36)*(.9+.3*vMais.z),j*.92); c=mix(c,uBruma,vMais.y*(.55+.45*smoothstep(.2,1.,uv.y))); cor=vec4(c*a,a)*vCor.a; }`,
    ceu: `${TELA} uniform float uBrumaDe; uniform vec3 uBruma;
void main(){ vec2 uv=naImagem(px); float d=caixa(px,uR,0.); vec3 f=foto(comFundo(clamp(uv,0.,1.))); vec2 q=px/uTela; float n=texture(uRuido,q*vec2(1.2,.5)+vec2(uS*.02,0.)).r; f=mix(f,uBruma*(.86+.28*n),uBrumaDe*(.55+.45*smoothstep(.15,.9,q.y))); vec3 l=leito(px,.42)*(1.-.6*exp(-max(d,0.)/(28.*uPt))); cor=vec4(mix(f,l,fora(d)),1.); }`,
  },
  assar(k, assar) { assar('telhados', 'assarTelhados', 2048, 1024) },
  quadro(k) {
    const { u, W, H, tons } = k
    const c = camera(k, { zoom: 1.42, fy: 0.12, de: 0.3, ate: 0.94, curva: andar, fundo: 50, dy: 1 })
    const desce = suave(trecho(u, 0, 0.5)) * 0.4 + sair(trecho(u, 0, 0.5)) * 0.6
    const passa = andar(trecho(u, 0.36, 0.84))
    const bruma = tons.luz.map((x, i) => mistura(mistura(x, tons.sombra[i], 0.35), 0.62, 0.12))
    const cores = { uSombra: tons.sombra.map((v) => v * 0.55 + 0.02), uAlta: tons.luz.map((v) => v * 0.78 + 0.05), uBruma: bruma }
    const camadas = [0, 1, 2, 3].map((i) => {
      const perto = [0.3, 0.6, 1.1, 1.9][i]
      const larg = W * [1.1, 1.24, 1.5, 2][i] * (1 + passa * perto * 0.45)
      const alt = larg * 0.25 * 1.9
      const x = W / 2 + [0.03, -0.05, 0.05, -0.04][i] * W
      // Desce: o que está perto sobe mais. Passa: o que está perto se parte ao meio e foge pelos lados.
      const alto = H * [0.4, 0.45, 0.52, 0.6][i] + (1 - desce) * H * (0.3 + 0.36 * perto)
      const y = i < 3 ? alto + passa * H * (0.34 + 0.5 * perto) : mistura(alto, Math.max(k.I[1] + k.I[3] + 6 * k.pt, H * 0.84) - larg * 0.075, passa)
      const abre = [0, 0.1, 0.42, 0.3][i] * W * passa
      const mais = [i, mistura([0.72, 0.46, 0.16, 0][i], 0, i === 3 ? passa : 0), [0.96, 0.78, 0.54, mistura(0.32, 0.24, passa)][i], i === 3 ? 0.8 : 0]
      const metade = (l) => peca(x + (l - 0.5) * larg * 0.5 + (l ? abre : -abre), y + alt / 2, larg / 2, alt, { uv: [l / 2, 0, l / 2 + 0.5, 1.9], mais })
      return { p: 'telhado', t: { uTex: 'telhados' }, u: cores, s: [...metade(0), ...metade(1)] }
    })
    const ventania = estouro(u, 0.38, 0.5, 0.72)
    return [
      { p: 'ceu', mistura: 'cheia', u: { ...so(c), uBrumaDe: 0.72 * (1 - suave(trecho(u, 0.1, 0.72))), uBruma: bruma } },
      ...(u < 0.985 ? camadas.slice(0, 3) : []), camadas[3],
      { p: 'graos', s: graos(k, { n: 60, semente: 4, de: 0.02, ate: 0.9, vida: 0.26, area: [0, H * 0.1, W, H * 0.8], cor: tons.sombra, vel: [90, -90 - 200 * ventania], abre: 120, tam: [1.4, 3.6], duro: 0.7, cheio: 1, alfa: 0.5 }) },
      ...balancaNoGancho(k, trecho(u, 0.58, 0.84), trecho(u, 0.66, 0.93)),
      { p: 'veu', u: { uVeu: [...bruma.map((x) => x * 0.9), 0.9 * (1 - sair(trecho(u, 0, 0.16)))] } },
    ]
  },
  sons: [['altura', 0], ['passaro', 0.14], ['passagem', 0.42], ['sinoDaTorre', 0.58], ['placaDeMadeira', 0.66]],
}
/** A tabuleta desce da borda de cima da faixa e balança até parar. */
function balancaNoGancho(k, x, revela) {
  if (!k.L || x <= 0) return []
  const y = (1 - sair(prende(x * 1.7))) * (k.H - k.L[1] + 10)
  const giro = 0.045 * Math.exp(-x * 4.2) * Math.sin(x * 15) * (1 - x)
  const [a, b, w, h] = k.L
  return [...letreiro(k, revela, { para: 'viva', brilho: 0 }), { p: 'peca', t: { uTex: 'viva' }, s: peca(a + w / 2, b + y, w, h, { giro, ancora: [0.5, 0] }) }]
}

// ------------------------------------------------------------------ 7. o mar: a onda cobre o vidro e, ao voltar, deixa o lugar
export const mar = {
  info: { id: 'onda-do-mar', nome: 'Onda do mar', tipo: 'Praia, navio', icone: 'barco', duracaoS: 4.6, forte: 0.33, curta: 0.36, letreiro: 'areia', cor: '#1f7f8c', graos: 'Gotas', frase: 'A onda cobre tudo, estoura em espuma e, quando volta, o lugar ficou na areia.' },
  programas: {
    onda: `${TELA}
uniform float uNivel; uniform float uDesce; uniform float uEstouro; uniform float uSeca;
float espuma(vec2 p, float k){ vec2 w=(vec2(texture(uRuido,p*.9+k*.02).r,texture(uRuido,p*.9+.5-k*.02).g)-.5)*.16; float c=texture(uRuido,(p+w)*.85+k*.02).b; float v=texture(uRuido,(p-w*1.4)*2.1-k*.03+.3).b; float g=texture(uRuido,p*.38+k*.015).r; float re=smoothstep(.40,.78,c)*.62+smoothstep(.44,.80,v)*.34; return re*(.35+.95*g)+.12*g; }
void main(){ vec2 q=px/uTela.y; vec2 uv=naImagem(px); float d=caixa(px,uR,0.); float t=uS;
  float ond=.030*sin(q.x*4.2+t*2.1)+.018*sin(q.x*9.7-t*3.0)+(texture(uRuido,vec2(q.x*.35,t*.09)).r-.5)*.20*(.45+.55*(1.-uSeca)); float y=uNivel+ond*(1.-uSeca*.55); float ab=q.y-y; float acima=max(-ab,0.);
  // A areia em volta e a imagem, ainda molhada perto da água.
  float n=texture(uRuido,q*.9).r, gr=h1(floor(px/1.6)); vec3 areia=vec3(.76,.62,.43)*(.62+.26*n+.12*(gr-.5)+.05*sin(q.y*62.+n*9.))*(1.05-.62*dot(px/uTela-.5,px/uTela-.5)*2.); float molhada=exp(-acima*mix(2.2,7.,uSeca)); areia=mix(areia,areia*vec3(.50,.50,.54),molhada*.85); areia*=1.-.55*smoothstep(30.*uPt,0.,caixa(px-vec2(5.,9.)*uPt,uR,0.));
  float filme=exp(-acima*3.4)*(1.-uSeca)*uDesce; vec2 rr=(vec2(texture(uRuido,q*vec2(1.6,.5)+vec2(0.,-t*.16)).r,texture(uRuido,q*vec2(1.8,.6)+vec2(.4,-t*.2)).g)-.5)*filme*.10; vec2 u1=clamp(comFundo(clamp(uv+rr,0.,1.)),0.,1.); vec3 im=foto(u1); float bri=smoothstep(.60,.78,texture(uRuido,q*vec2(2.6,.34)+vec2(0.,-t*.34)).a)*filme; im=mix(im,im*vec3(.72,.92,.96),filme*.8)+vec3(.8,.95,1.)*bri*.34; vec3 c=mix(im,areia,fora(d));
  // Renda de espuma que a onda esquece para trás.
  float rd=espuma(q*vec2(1.,1.25)+vec2(0.,-uNivel*.35),t); float renda=smoothstep(.34+acima*1.3,.70+acima*1.3,rd)*uDesce*(1.-uSeca)*smoothstep(1.,.5,acima); c=mix(c,vec3(.97,.99,.98),renda*.92);
  // A água.
  float f=clamp(ab,0.,1.2); vec3 fundo=uCor*uCor*.55+vec3(.0,.018,.03); vec3 raso=mix(uCor*1.25,vec3(.62,.90,.86),.34); float ca=texture(uRuido,q*1.15+vec2(t*.05,ab*.5)).b; float ca2=texture(uRuido,q*1.5-vec2(t*.06,-t*.03)+.5).b; float caus=pow(1.-min(ca,ca2),5.); vec3 ag=mix(raso,fundo,smoothstep(0.,.95,f)); ag+=vec3(.55,.9,.85)*caus*.34*exp(-f*1.6); vec2 ref=(vec2(texture(uRuido,q*.7+vec2(t*.07,-t*.03)).r,texture(uRuido,q*.7+vec2(.5-t*.05,t*.04)).g)-.5)*.10; vec3 vi=texture(uImg,clamp(uv+ref,0.,1.),2.4).rgb; ag=mix(ag,vi*uCor*1.5,.62*uDesce*exp(-f*1.5)*(1.-fora(d)));
  float dorso=smoothstep(.0,.10,ab)*smoothstep(.34,.10,ab); ag+=vec3(.30,.55,.52)*dorso*.30*(1.-uDesce); float em=espuma(q*vec2(1.1,1.5)+vec2(t*.05,-ab*.4),t*2.); float crista=exp(-max(ab,0.)*mix(13.,24.,uDesce))*1.1+uEstouro*.95*exp(-f*.7); float esp=smoothstep(.98-crista*.85,1.30-crista*.70,em*.9+crista*.30+.10); ag=mix(ag,mix(vec3(.80,.92,.92),vec3(1.),em),clamp(esp,0.,1.));
  float a=smoothstep(-.0035,.0035,ab); c=mix(c,areia*vec3(.92,.98,1.12),(1.-a)*(1.-uDesce)); c=mix(c,ag,a*1.); float somb=exp(-acima*26.)*.35*(1.-a); c*=1.-somb*(1.-uSeca*.6); cor=vec4(c,1.); }`,
  },
  quadro(k) {
    const { u } = k
    const c = camera(k, { zoom: 1.16, fy: 0.5, de: 0.42, ate: 0.94, curva: andar, fundo: 36 })
    const sobeA = 1.16 - 1.5 * (0.3 * suave(trecho(u, 0, 0.32)) + 0.7 * andar(trecho(u, 0.01, 0.33)))
    const desceA = andar(trecho(u, 0.3, 0.84)) * 0.6 + suave(trecho(u, 0.32, 0.84)) * 0.4
    const nivel = u < 0.35 ? sobeA : mistura(-0.34, 1.06, desceA * 0.86 + 0.14 * suave(trecho(u, 0.5, 0.97)))
    return [
      { p: 'onda', mistura: 'cheia', u: { ...so(c), uNivel: nivel, uDesce: u < 0.35 ? 0 : 1, uEstouro: estouro(u, 0.22, 0.32, 0.5), uSeca: suave(trecho(u, 0.7, 1)) } },
      ...letreiro(k, trecho(u, 0.72, 0.96)).filter(() => u > 0.6).map((p) => ({ ...p, u: { ...p.u, uClara: 0.72 } })).map((p) => (k.letra.placa === 6 ? { ...p, u: { ...p.u, uTemPlaca: 0 } } : sobe(k, p, trecho(u, 0.62, 0.8)))),
      { p: 'graos', mistura: 'soma', s: graos(k, { n: 110, semente: 2, de: 0.2, ate: 0.8, vida: 0.16, area: [0, k.H * 0.05, k.W, k.H * 0.7], cor: [0.75, 0.92, 0.95], vel: [0, 210], abre: 240, tam: [1.4, 4.6], duro: 0.7, alfa: 0.6 }) },
      { p: 'veu', u: { uVeu: [0.02, 0.05, 0.06, 0.8 * (1 - sair(trecho(u, 0, 0.1)))] } },
    ]
  },
  sons: [['mareSobe', 0], ['quebra', 0.27], ['mareVolta', 0.42], ['areia', 0.72]],
}

// ------------------------------------------------------------------ 8. a floresta: galhos que se afastam, os de perto primeiro
export const floresta = {
  info: { id: 'galhos-que-se-afastam', nome: 'Galhos que se afastam', tipo: 'Floresta, jardim', icone: 'arvore', duracaoS: 4.4, forte: 0.46, curta: 0.36, letreiro: 'casca', cor: '#7d9a4a', graos: 'Folhas soltas', frase: 'Entre as folhas dá para ver um pedaço; os galhos cedem e a clareira se abre.' },
  programas: {
    clareira: `${TELA} uniform float uCopa; uniform float uSol;
void main(){ vec2 uv=naImagem(px); float d=caixa(px,uR,0.); vec3 f=foto(comFundo(clamp(uv,0.,1.))); vec2 q=px/uTela.y; float m1=texture(uRuido,q*.55+vec2(uS*.010,uS*.006)).r, m2=texture(uRuido,q*1.3-vec2(uS*.012,0.)).g; float man=smoothstep(.44,.66,m1*.6+m2*.4); vec3 s=f*mix(vec3(.10,.15,.09),vec3(1.05,1.0,.70),man*.8); f=mix(f,s,uCopa); vec2 w=q-vec2(uTela.x/uTela.y*.62,-.25); float an=atan(w.x,w.y); float ra=smoothstep(.45,.9,texture(uRuido,vec2(an*1.1,.2+uS*.008)).r)*exp(-length(w)*.75); f+=vec3(1.,.95,.62)*ra*uSol*.55; vec3 l=leito(px,.36)*mix(vec3(.55,.75,.45),vec3(1.),.25)*(1.-.6*exp(-max(d,0.)/(26.*uPt))); cor=vec4(mix(f,l,fora(d)),1.); }`,
    folha: `${PECA}
void main(){ vec4 t=texture(uTex,uv,vMais.y); float a=t.a; vec3 c=t.rgb/max(a,.001); float g=claro(c); c=mix(c,uCor*g*2.6,.42)*vMais.x; c+=vec3(1.,.95,.6)*vMais.z*smoothstep(.30,.62,g)*.5; cor=vec4(c*a,a)*vCor.a; }`,
    folhinha: `${PECA}
void main(){ vec2 q=canto*2.-1.; float w=.42*sqrt(max(0.,1.-q.x*q.x))*(1.-.25*q.x); float d=abs(q.y)-w; float a=smoothstep(.06,-.06,d); float ne=smoothstep(.07,.0,abs(q.y))*.35; cor=vec4(vCor.rgb*(.8+.35*step(0.,-q.y)+ne)*a,a)*vCor.a; }`,
  },
  assar(k, assar) { assar('folhas', 'assarFolhas', 2048, 1024) },
  quadro(k) {
    const { u, s, W, H, pt } = k
    const c = camera(k, { zoom: 1.24, fy: 0.55, de: 0.36, ate: 0.94, curva: andar, fundo: 54 })
    const camadas = [{ n: 26, tam: [0.42, 0.56], luz: 1.25, sol: 0.7, lod: 0, de: 0.27, semente: 21 }, { n: 24, tam: [0.62, 0.8], luz: 0.92, sol: 0.3, lod: 0.6, de: 0.2, semente: 22 }, { n: 12, tam: [0.95, 1.2], luz: 0.46, sol: 0, lod: 2.6, de: 0.12, semente: 23 }]
    const folhas = camadas.map(({ n, tam, luz, sol, lod, de, semente }) => {
      const r = sorteio(semente)
      const pecas = []
      for (let i = 0; i < n; i++) {
        const [a, b, d, e, f] = [r(), r(), r(), r(), r()]
        const esq = i % 2 === 0
        const L = mistura(tam[0], tam[1], a) * H * (W / H > 1.2 ? 1.12 : 0.8)
        const y = H * (((i >> 1) + 0.5 + (b - 0.5) * 0.7) / (n / 2)) * 1.1 - H * 0.05
        const abre = andar(trecho(u, de + d * 0.10, de + d * 0.10 + 0.42))
        const vento = (0.035 * Math.sin(s * 2.3 + e * 6.3) + 0.02 * Math.sin(s * 4.1 + f * 6.3)) * (1 - trecho(u, 0.6, 1)) + 0.05 * estouro(u, 0.2, 0.3, 0.5) * Math.sin(s * 11 + e * 6)
        const cima = y < H * 0.5 ? -1 : 1
        const ang = (b - 0.5) * 0.7 + vento * k.forca + abre * cima * (0.85 + 0.5 * f)
        const recuo = i % 3 === 0 ? 0.24 * W : i % 3 === 1 ? 0.06 * W : 0
        const alcance = L * (Math.abs(Math.cos(ang)) * 0.95 + Math.abs(Math.sin(ang)) * 0.36)
        const fora = Math.max(0, alcance - Math.max(0, k.I[0] - 12 * pt))
        const raiz = mistura(recuo * (1 - lod * 0.2) - 0.03 * W, -fora, abre)
        const q = Math.floor(e * 7.99)
        const uv = [(q % 4) / 4 + 0.002, Math.floor(q / 4) / 2 + 0.004, (q % 4) / 4 + 0.248, Math.floor(q / 4) / 2 + 0.496]
        const mais = [luz * (0.8 + 0.35 * f) * mistura(1, 0.42, k.I[0] < 40 ? 1 : abre * 0.8), lod, sol * (1 - abre), 0]
        pecas.push(...(esq ? peca(raiz, y, L, L, { giro: ang, uv, mais, ancora: [0, 0.5] }) : peca(W - raiz, y, L, L, { giro: Math.PI - ang, uv: [uv[0], uv[3], uv[2], uv[1]], mais, ancora: [0, 0.5] })))
      }
      return { p: 'folha', t: { uTex: 'folhas' }, s: pecas }
    })
    const soltas = []
    const r = sorteio(31)
    for (let i = 0; i < 26 * k.particulas; i++) {
      const [a, b, d, e] = [r(), r(), r(), r()]
      const idade = (u - 0.2 - a * 0.3) / (0.34 + 0.2 * b)
      if (idade <= 0 || idade >= 1) continue
      soltas.push(...peca(W * (0.1 + 0.8 * d) + Math.sin(idade * 7 + e * 6) * 50 * pt, H * (-0.05 + e * 0.5) + idade * H * 0.62, (14 + 16 * b) * pt, (10 + 9 * b) * pt * Math.abs(Math.cos(idade * 8 + a * 6)) + 2, { giro: idade * 5 + e * 6, cor: [0.42 + 0.3 * a, 0.5 + 0.1 * b, 0.18, Math.sin(Math.PI * idade) ** 0.5] }))
    }
    return [
      { p: 'clareira', mistura: 'cheia', u: { ...so(c), uCopa: 1 - suave(trecho(u, 0.28, 0.82)), uSol: estouro(u, 0.2, 0.5, 0.94) } },
      ...folhas, { p: 'folhinha', s: soltas },
      ...letreiro(k, trecho(u, 0.6, 0.92), { brilho: trecho(u, 0.7, 0.97) }).filter(() => u > 0.5).map((p) => sobe(k, p, trecho(u, 0.5, 0.7))),
      { p: 'veu', u: { uVeu: [0.02, 0.03, 0.015, 1 - sair(trecho(u, 0, 0.14))] } },
    ]
  },
  sons: [['mata', 0], ['galhos', 0.24], ['galhos', 0.36], ['passaro', 0.58], ['madeiraOca', 0.68]],
}
export { corDe }
