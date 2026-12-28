/**
 * O RUÍDO DOS FUNDOS SEM LADRILHO (27/12/2026), em GLSL. O sorteio é por número inteiro: a conta sai igual em qualquer
 * placa, então o mestre e a jogadora veem a mesma nuvem no mesmo lugar do mapa. Tudo emenda na beirada da textura.
 *
 * Aqui moram só os textos que os fundos dividem: o vértice de assar, o vértice da tela, o ruído, a câmera de cada camada e as
 * duas texturas de apoio (o ruído largo e o detalhe). O desenho de cada fundo fica no arquivo dele.
 */

/** Assa um quadrado da textura: `uParte` = x, y e lado dele, em pontos; `vU` = o lugar na textura inteira (0 a 1). */
export const VERTICE_DE_ASSAR = `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uParte;
out vec2 vU;
void main() {
  vec2 p = uParte.xy + aPosition * uParte.z;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(p, 1.0)).xy, 0.0, 1.0);
  vU = p / uParte.w;
}
`

/** A tela inteira: `vD` = a distância até o meio dela, em px. */
export const VERTICE_DA_TELA = `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uTela;
out vec2 vD;
void main() {
  vec2 p = aPosition * uTela;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(p, 1.0)).xy, 0.0, 1.0);
  vD = p - uTela * 0.5;
}
`

export const ruido = (semente: number): string => `#version 300 es
precision highp float;
precision highp int;
in vec2 vU;
out vec4 finalColor;
uint h1(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
uint hc(ivec2 c, uint s) { return h1(uint(c.x) * 73856093u ^ h1(uint(c.y) * 19349663u ^ (s * 2654435761u + ${semente}u))); }
vec2 r2(ivec2 c, uint s) { uint a = hc(c, s); return vec2(float(a & 0xffffu), float(a >> 16)) / 65535.0; }
// O resto de número negativo não é garantido em toda placa: soma antes, para nunca haver um.
int mo(int a, int n) { return (a + n * 64) % n; }
float gn(vec2 p, ivec2 n, uint s) {
  vec2 i = floor(p), f = p - i;
  ivec2 c = ivec2(i);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(r2(ivec2(mo(c.x, n.x), mo(c.y, n.y)), s) * 2.0 - 1.0, f);
  float b = dot(r2(ivec2(mo(c.x + 1, n.x), mo(c.y, n.y)), s) * 2.0 - 1.0, f - vec2(1, 0));
  float d = dot(r2(ivec2(mo(c.x, n.x), mo(c.y + 1, n.y)), s) * 2.0 - 1.0, f - vec2(0, 1));
  float e = dot(r2(ivec2(mo(c.x + 1, n.x), mo(c.y + 1, n.y)), s) * 2.0 - 1.0, f - vec2(1, 1));
  return mix(mix(a, b, w.x), mix(d, e, w.x), w.y);
}
float fbm2(vec2 u, ivec2 n, int oitavas, uint s, float g) {
  float t = 0.0, p = 1.0;
  for (int o = 0; o < oitavas; o++) { t += gn(u * vec2(n), n, s + uint(o) * 17u) * p; p *= g; n *= 2; }
  return t;
}
float fbm(vec2 u, int n, int oitavas, uint s) { return fbm2(u, ivec2(n), oitavas, s, 0.5); }
// Gomos de algodão: calotas de raios sorteados, as maiores por cima.
float gomo(vec2 u, int n, uint s) {
  vec2 p = u * float(n), f = fract(p);
  ivec2 c = ivec2(floor(p));
  float v = 0.0;
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    ivec2 q = ivec2(mo(c.x + i, n), mo(c.y + j, n));
    vec2 r = r2(q, s);
    float R = 0.62 + 0.5 * r2(q, s + 91u).x;
    vec2 d = vec2(float(i), float(j)) + r - f;
    float k = 1.0 - dot(d, d) / (R * R);
    if (k > 0.0) { float z = R * 0.86 * sqrt(k); float m = max(0.16 - abs(v - z), 0.0) / 0.16; v = max(v, z) + m * m * 0.04; }
  }
  return v;
}
`

/** O ruído largo: as cores do fundo, o véu, as nebulosas, as manchas da areia. */
export const PIXEL_DO_RUIDO_LARGO = `${ruido(1207)}
void main() {
  vec2 u = vU;
  vec2 w = vec2(fbm(u, 4, 4, 71u), fbm(u, 4, 4, 72u)), w3 = vec2(fbm(u + w * 0.1, 7, 4, 73u), fbm(u + w * 0.1, 7, 4, 74u));
  float a = fbm(u + w * 0.14, 3, 6, 75u), b = fbm(u + w3 * 0.16, 5, 7, 76u);
  vec2 r = vec2(u.x + u.y, u.y - u.x);
  float risco = fbm2(r + w * 0.10 + w3 * 0.03, ivec2(5, 22), 5, 77u, 0.55);
  float veia = 1.0 - abs(fbm(u + w3 * 0.12, 6, 6, 78u)) * 2.6;
  finalColor = clamp(vec4(a, b, risco, veia - 0.5) * 0.8 + 0.5, 0.0, 1.0);
}
`

/** O detalhe de perto: r = ruído, g = gomos grandes, b = gomos miúdos, a = fiapo. */
export const PIXEL_DO_DETALHE = `${ruido(77)}
void main() {
  vec2 u = vU;
  vec2 w = vec2(fbm(u, 6, 3, 81u), fbm(u, 6, 3, 82u));
  float a = fbm(u + w * 0.06, 7, 6, 83u);
  float grandes = gomo(u + w * 0.05, 7, 88u) * 0.72 + gomo(u + w * 0.04, 17, 89u) * 0.34;
  float miudos = gomo(u + w * 0.03, 13, 85u) * 0.55 + gomo(u + w * 0.02, 29, 86u) * 0.45;
  float fiapo = 1.0 - abs(fbm(u + w * 0.12, 9, 5, 87u)) * 3.0;
  finalColor = clamp(vec4(a * 0.85 + 0.5, grandes, miudos, fiapo * 0.5 + 0.25), 0.0, 1.0);
}
`

/**
 * O começo do pixel da tela. Cada camada tem uma fundura (`zero`): afastada, ela anda quase junto do mapa; de perto, fica para
 * trás, como numa câmera que desce de verdade.
 */
export const CAMERA_DO_FUNDO = `#version 300 es
precision highp float;
in vec2 vD;
out vec4 finalColor;
uniform vec2 uCam;
// x: px por casa; y: escala do desenho; z: quanto a fundura se achata (muito = rente ao mapa); w: pontos da tela por px.
uniform vec4 uLente;
// x: o lado da textura em casas do desenho; y: desfoque (níveis); z: força do detalhe; w: o lado do mapa em casas (no céu, o lado do desenho das estrelas).
uniform vec4 uMedida;
// O FUNDO QUE SE MEXE. x: segundos de vida; y: a força dela, de 0 a 1; z: 1 = já correu com o veículo. Tudo zero = o desenho parado, ponto a ponto.
uniform vec4 uVida;
// Quantas casas do desenho o veículo já andou. Já vêm somadas em uCam: quem fica parado no céu as desconta.
uniform vec2 uAnda;
uniform vec3 uTinta;
uniform vec3 uCor[8];
uniform sampler2D uLargo;
uniform sampler2D uDetalhe;
float recuo(float zero) { return 1.0 / (1.0 + uLente.x / (zero * uLente.z)); }
vec2 em(float zero) { return uCam + vD / (uLente.x * uLente.y * recuo(zero)); }
// O quanto a vida aparece: cheia da metade da barra em diante; dali para cima, só anda mais depressa.
float viva() { return min(1.0, uVida.y * 2.0); }
float nivel(float zero, float lado) { return max(0.0, log2(lado / (uMedida.x * uLente.x * uLente.y * recuo(zero) * uLente.w))) + uMedida.y; }
// Perto, a textura esticada não pode mostrar o quadriculado dela: leitura cúbica.
vec4 macia(sampler2D t, vec2 u, float lado, float l) {
  if (l > 0.6) return textureLod(t, u, l);
  vec2 p = u * lado - 0.5, i = floor(p), f = p - i;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / lado, b = (i + 1.5 + w3 / g1) / lado;
  return (textureLod(t, vec2(a.x, a.y), 0.0) * g0.x + textureLod(t, vec2(b.x, a.y), 0.0) * g1.x) * g0.y
       + (textureLod(t, vec2(a.x, b.y), 0.0) * g0.x + textureLod(t, vec2(b.x, b.y), 0.0) * g1.x) * g1.y;
}
float grao() { return fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }
// A tinta do "Escuro" e da hora, o branco que não estoura e um grão fraco, que tira a faixa do degradê.
vec4 sair(vec3 c) {
  c *= uTinta;
  c = mix(c, 0.9 + 0.1 * (1.0 - exp(-(c - 0.9) * 10.0)), step(0.9, c));
  return vec4(c + grao() * 0.012, 1.0);
}
`
