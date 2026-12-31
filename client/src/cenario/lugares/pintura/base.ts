// O QUE TODO DESENHO USA. Os programas são GLSL ES 3.00. v = 0 é o alto, sempre, e tudo é medido em pontos do palco.
const CABECA = `#version 300 es
precision highp float;
precision highp int;
`
export const VERTICE_TELA = `${CABECA}
layout(location=0) in vec2 aCanto;
uniform vec2 uTela; uniform vec4 uArea; uniform float uVira;
out vec2 px;
void main(){ px = uArea.xy + aCanto*uArea.zw; vec2 c = px/uTela*2.-1.; gl_Position = vec4(c.x, c.y*uVira, 0., 1.); }`

/** Peças soltas: quatro cantos (x, y, w), o retalho da textura, a cor e quatro números livres. O w dá a perspectiva da porta que gira. */
export const VERTICE_PECA = `${CABECA}
layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2;
layout(location=4) in vec4 aUv; layout(location=5) in vec4 aCor; layout(location=6) in vec4 aMais;
uniform vec2 uTela; uniform float uVira;
out vec2 uv; out vec4 vCor; flat out vec4 vMais; out vec2 px; out vec2 canto;
void main(){
  int k = gl_VertexID;
  vec3 p = k==0 ? a0.xyz : k==1 ? vec3(a0.w, a1.xy) : k==2 ? vec3(a1.zw, a2.x) : a2.yzw;
  canto = vec2(k==1||k==3 ? 1. : 0., k>=2 ? 1. : 0.);
  uv = mix(aUv.xy, aUv.zw, canto); vCor = aCor; vMais = aMais; px = p.xy;
  vec2 c = p.xy/uTela*2.-1.; gl_Position = vec4(c.x*p.z, c.y*uVira*p.z, 0., p.z);
}`

const COMUM = `${CABECA}
out vec4 cor;
uniform vec2 uTela; uniform float uU; uniform float uS; uniform float uForca; uniform vec3 uCor;
uniform sampler2D uImg; uniform sampler2D uPlanos; uniform sampler2D uBorrada; uniform sampler2D uRuido;
uniform vec4 uR; uniform vec4 uFim; uniform vec2 uDesvio; uniform float uSem; uniform float uPt; uniform float uMacia;
float h1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p+17.13)); }
float faixa(float a, float b, float x){ return smoothstep(a, b, x); }
float caixa(vec2 p, vec4 R, float r){ vec2 m = R.zw*.5; vec2 d = abs(p-R.xy-m)-m+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
// A beira da imagem: macia enquanto a câmera anda, seca quando assenta.
float fora(float d){ return smoothstep(-uMacia-.5, uMacia+.5, d); }
vec2 naImagem(vec2 p){ return (p-uR.xy)/uR.zw; }
float longe(vec2 uv){ return texture(uPlanos, uv).r; }
// A imagem com a profundidade tirada dela mesma: o que está perto anda mais que o que está longe.
vec2 comFundo(vec2 uv){ vec2 d = uDesvio/uR.zw; vec2 a = uv+d*(longe(uv)-.6); a = uv+d*(longe(a)-.6); return uv+d*(longe(a)-.6); }
vec3 foto(vec2 uv){ return texture(uImg, uv).rgb; }
float claro(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
vec3 leito(vec2 p, float forca){ vec2 uv = (p-uFim.xy)/uFim.zw; vec3 c = texture(uBorrada, (uv-.5)*.55+.5).rgb; vec2 q = p/uTela-.5; return mix(c*c,c*.55,.4)*forca*(1.-dot(q,q)*1.2)+uCor*uCor*.055*(1.-dot(q,q)); }
vec3 luzes(vec3 c, vec3 l){ return 1.-(1.-clamp(c,0.,1.))*(1.-clamp(l,0.,1.)); }
`
export const TELA = `${COMUM}
in vec2 px;
`
export const PECA = `${COMUM}
in vec2 uv; in vec4 vCor; flat in vec4 vMais; in vec2 px; in vec2 canto; uniform sampler2D uTex;
`
/** Só para assar material: contas pesadas, feitas uma vez por tamanho. */
export const ASSA = `${CABECA}
in vec2 px; out vec4 cor; uniform vec2 uTela; uniform float uPt; uniform vec3 uCor; uniform float uSemente; uniform sampler2D uBranco;
float h1(vec2 p){ p = fract(p*vec2(123.34, 456.21)+uSemente*.137); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p+17.13)); }
// Os quatro cantos vêm prontos num ponto só da textura de sorteio. Com a conta feita aqui, a placa do bilhete levava 22 s para compilar no navegador.
float rv(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 v=texelFetch(uBranco,ivec2(i+floor(uSemente*53.))&255,0); return mix(mix(v.r,v.g,f.x),mix(v.b,v.a,f.x),f.y); }
// Dois ruídos cruzados, um girado: sozinho, ele deixa quadradinhos à vista em tudo o que é liso.
float rx(vec2 p){ return clamp((rv(p)+rv(mat2(.79,.61,-.61,.79)*p*1.07+17.3)-1.)*.68+.5,0.,1.); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*rx(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s/.97; }
vec3 celula(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; vec2 q=vec2(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=h2(i+g)*.8+.1; float d=length(g+o-f); if(d<a){ b=a; a=d; q=i+g; } else if(d<b) b=d; } return vec3(a, b-a, h1(q)); }
float caixa(vec2 p, vec4 R, float r){ vec2 m = R.zw*.5; vec2 d = abs(p-R.xy-m)-m+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
vec2 gira(vec2 p, float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c)*p; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
const vec3 LUZ = vec3(-.42, -.62, .66);
`

/** Peça parada numa direção de luz: `n` do relevo `alt(p)` em pontos. */
export const relevo = (alt: string, passo = '1.2'): string => `vec3 normalDe(vec2 p){ float e=${passo}*uPt; float c=${alt}(p); return normalize(vec3(c-${alt}(p+vec2(e,0)), c-${alt}(p+vec2(0,e)), e)); }`

export const PROGRAMAS_BASE: Record<string, string> = {
  /** A imagem no lugar dela, com a volta escura. `uClaro` acende, `uCorDaFoto` esfria ou envelhece. */
  lugar: `${TELA}
uniform float uClaro; uniform float uLeito; uniform float uSombra; uniform float uCanto;
void main(){
  vec2 uv = naImagem(px); float d = caixa(px, uR, uCanto);
  vec3 f = foto(comFundo(clamp(uv,0.,1.)))*uClaro; vec3 l = leito(px, uLeito);
  l *= 1.-uSombra*.75*exp(-max(d,0.)/(26.*uPt));
  cor = vec4(mix(f, l, fora(d)), 1.);
}`,
  peca: `${PECA}
void main(){ vec4 c = texture(uTex, uv, vMais.y); c.rgb *= vMais.x; cor = vec4(c.rgb*vCor.rgb, c.a)*vCor.a; }`,
  /** Grão de luz, poeira, fagulha: redondo, mole, sem textura. vMais.x = dureza. */
  grao: `${PECA}
void main(){ vec2 q = canto*2.-1.; float d = length(q); float a = pow(max(0.,1.-d), vMais.x); cor = vec4(vCor.rgb*a, a*vMais.y)*vCor.a; }`,
  /** Véu de uma cor só, e o apagar do começo. */
  veu: `${TELA} uniform vec4 uVeu; void main(){ cor = vec4(uVeu.rgb*uVeu.a, uVeu.a); }`,
  /** O ruído que se repete sem emenda: R e G macios, B células, A veio fino. */
  assarRuido: `${ASSA}
float hp(vec2 p, float n){ return h1(mod(p,n)+.5); }
float rp(vec2 p, float n){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hp(i,n),hp(i+vec2(1,0),n),f.x), mix(hp(i+vec2(0,1),n),hp(i+1.,n),f.x), f.y); }
float fp(vec2 u, float n){ float s=0., a=.5; for(int k=0;k<6;k++){ s+=a*rp(u*n+float(k)*7.3*0., n); n*=2.; a*=.5; } return s/.985; }
float cp(vec2 u, float n){ vec2 p=u*n, i=floor(p), f=fract(p); float a=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,n); a=min(a,length(g+vec2(h1(c+.5),h1(c+9.5))-f)); } return a; }
void main(){ vec2 u=px/uTela;
  float r=fp(u,4.), g=fp(u+vec2(.37,.61),5.); float v=0., a=.5, n=4.; for(int k=0;k<5;k++){ v+=a*(1.-abs(rp(u*n+.2,n)*2.-1.)); n*=2.; a*=.5; }
  cor=vec4(smoothstep(.2,.8,r), smoothstep(.2,.8,g), clamp(cp(u,10.),0.,1.), clamp(v*1.05,0.,1.)); }`,
}
