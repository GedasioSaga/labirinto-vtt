/**
 * O DESERTO (27/12/2026) sem ladrilho: cordões de duna compridos, que atravessam o mapa inteiro, entortam, engrossam e somem.
 * Do lado do vento a areia sobe mansa e clara; do outro lado ela despenca na sombra, e a quina entre os dois é o desenho.
 * Entre os cordões aparece o chão duro. De perto entram as marcas do vento na areia.
 */
import { mistura, noTom } from '../../lib/vista/fundos/pincel'
import type { Periodo } from '../../types/map'
import { PECAS_NO_PIXEL } from './luzDoChao'
import { CAMERA_DO_FUNDO, ruido } from './ruidoDoFundo'
import { pelaHora } from './tintasDoFundo'

/** Passo 1: r = a altura da areia; g = onde o chão é duro. */
export const ALTURA_DO_DESERTO = `${ruido(47)}
uniform int uGrao;
// O perfil de um cordão: sobe devagar até a quina e cai depressa.
float duna(float volta, float quina) {
  float t = fract(volta);
  float sobe = t / quina, cai = (1.0 - t) / (1.0 - quina);
  float h = min(sobe, cai);
  return h * h * (1.6 - 0.6 * h);
}
void main() {
  vec2 u = vU;
  int g = uGrao;
  float G = float(g);
  float largo = fbm(u, 3 * g, 3, 1u), medio = fbm(u, 8 * g, 3, 2u), miudo = fbm(u, 26 * g, 3, 3u);
  float cordao = duna(dot(u, vec2(4.0, 7.0) * G) + largo * 1.9 + medio * 0.55 + miudo * 0.07, 0.74);
  float filho = duna(dot(u, vec2(7.0, 19.0) * G) + largo * 2.6 + medio * 1.0 + miudo * 0.14 + 0.4, 0.70);
  float neto = duna(dot(u, vec2(23.0, 41.0) * G) + medio * 2.2 + miudo * 0.42, 0.66);
  // Cada cordão engrossa e some por trechos.
  float grosso = smoothstep(-0.34, 0.22, fbm(u, 5 * g, 3, 4u)), meio = smoothstep(-0.25, 0.30, fbm(u, 9 * g, 3, 5u)), fino = smoothstep(-0.10, 0.34, fbm(u, 13 * g, 3, 6u));
  float h = cordao * (0.22 + 0.78 * grosso) + filho * 0.30 * meio * (0.35 + 0.65 * cordao) + neto * 0.085 * fino;
  h += fbm(u, 60 * g, 4, 7u) * 0.012;
  finalColor = vec4(h, (1.0 - grosso) * 0.6 + (1.0 - cordao) * 0.4 + miudo * 0.35, 0.0, 1.0);
}
`

export const PIXEL_DO_DESERTO = `${CAMERA_DO_FUNDO}${PECAS_NO_PIXEL}
uniform sampler2D uDesenho;
#define AREIA uCor[0]
#define SOL_NA_AREIA uCor[1]
#define SOMBRA uCor[2]
#define VALE uCor[3]
#define DURO uCor[4]
#define PEDRA uCor[5]
// Onde o chão é duro e a pedra se junta. A pedra pergunta uma vez, no meio dela: senão a beira do punhado a corta ao meio.
float punhado(vec2 b) {
  vec2 u = b / uMedida.x;
  vec4 d = textureLod(uDesenho, u, 2.5);
  return smoothstep(0.55, 0.80, d.a) * (1.0 - smoothstep(0.10, 0.34, d.b)) * smoothstep(0.50, 0.68, textureLod(uLargo, u * 3.1 + 0.6, 1.0).g);
}
// Uma pedra solta: um seixo torto, com o lado do sol claro. Devolve x: quanto cobre; y: a luz; z: a sombra que ela deixa.
vec3 pedras(vec2 b, float lado, uint s, float px) {
  vec2 p = b / lado;
  ivec2 c = ivec2(floor(p));
  vec3 r = vec3(0.0);
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    ivec2 q = c + ivec2(i, j);
    vec4 a = sorte(q, s);
    vec2 d = p - vec2(q) - a.xy;
    float raio = 0.10 + 0.24 * a.w * a.w;
    if (length(d) > raio * 2.2 || a.z > punhado((vec2(q) + a.xy) * lado) * 0.62) continue;
    float giro = atan(d.y, d.x), torto = raio * (1.0 + 0.16 * sin(giro * 3.0 + a.x * 40.0) + 0.09 * sin(giro * 5.0 + a.y * 40.0));
    float macio = 0.6 / (px * lado) + 0.012;
    float cobre = smoothstep(torto + macio, torto - macio, length(d * vec2(1.0, 1.18)));
    if (cobre > r.x) { r.x = cobre; r.y = dot(d / raio, SOL) * 0.7 + 0.12 + (a.y - 0.5) * 0.3; }
    r.z = max(r.z, smoothstep(torto * 1.12 + macio, torto * 0.7, length((d + SOL * raio * 0.62) * vec2(1.0, 1.18))));
  }
  return r;
}
void main() {
  float P = uMedida.x;
  vec2 b = em(1e5), u = b / P;
  float l = nivel(1e5, 2048.0), px = uLente.x * uLente.y;
  vec4 d = l < 0.6 ? macia(uDesenho, u, 2048.0, l) : textureLod(uDesenho, u, l);
  float perto = smoothstep(8.0, 30.0, px) * uMedida.z;
  vec4 m = textureLod(uLargo, u * 0.9 + 0.23, 2.0);
  vec4 g = texture(uDetalhe, b / 13.0);
  float L = (d.r - 0.5) * 2.0;
  // A cor da areia anda em manchas largas: aqui mais rosada, ali mais clara.
  vec3 c = mix(AREIA, VALE, smoothstep(0.42, 0.78, m.r) * 0.55 + (1.0 - smoothstep(0.05, 0.5, d.b)) * 0.40);
  // O chão duro, entre os cordões.
  float duro = smoothstep(0.62, 0.86, d.a + (m.g - 0.5) * 0.7 + (g.r - 0.5) * 0.10) * (1.0 - smoothstep(0.10, 0.34, d.b));
  vec3 chao = mix(DURO, VALE, (g.r - 0.5) * 0.7 + 0.35);
  // As marcas do vento: riscos juntos, que acompanham a duna e somem no chão duro e no barranco da sombra.
  float volta = dot(b, vec2(0.46, 1.22)) + mole(uLargo, u * 1.7 + 0.4, 1024.0, 4.0) * 16.0 + mole(uDetalhe, b / 37.0, 512.0, 4.0) * 3.0 + d.b * 1.6;
  float t = fract(volta), marca = (t < 0.68 ? t / 0.68 : (1.0 - t) / 0.32) * 2.0 - 1.0;
  float forcaDaMarca = smoothstep(0.30, 0.62, textureLod(uDetalhe, b.yx / 31.0 + 0.2, 1.5).r);
  L += marca * mix(0.10, 0.24, forcaDaMarca) * perto * (1.0 - duro) * smoothstep(-0.55, 0.0, L);
  L += (texture(uDetalhe, b.yx / 5.1 + 0.3).r - 0.5) * 0.16 * perto;
  float q = L * 4.0 + 0.5;
  L = mix(L, (floor(q) + smoothstep(0.2, 0.8, fract(q)) - 0.5) / 4.0, 0.25);
  c = mix(c, SOL_NA_AREIA, clamp(L * 1.25, 0.0, 1.0) * 0.72);
  c = mix(c, SOMBRA, clamp(max(-L * 1.05, d.g * 0.62), 0.0, 1.0) * 0.72);
  c = mix(c, chao * (1.0 + L * 0.12), duro * 0.80);
  // Pedra solta no chão duro: pouca, aos punhados, grande e miúda.
  if (d.a > 0.45) {
    vec3 g1 = pedras(b, 2.6, 1u, px), g2 = pedras(b, 1.0, 2u, px);
    float miudas = smoothstep(5.0, 14.0, px);
    c = mix(c, SOMBRA, max(g1.z, g2.z * miudas) * 0.62);
    c = mix(c, mix(PEDRA, SOL_NA_AREIA, clamp(g2.y, 0.0, 0.75)), g2.x * miudas);
    c = mix(c, mix(PEDRA, SOL_NA_AREIA, clamp(g1.y, 0.0, 0.75)), g1.x);
  }
  // Com o fundo vivo, o vento leva véus de areia por cima de tudo, compridos no rumo dele.
  if (uVida.y > 0.0) {
    vec2 s = vec2(b.x * 0.93 + b.y * 0.37, b.y * 0.93 - b.x * 0.37);
    float veu = texture(uDetalhe, vec2((s.x - 0.6 * uVida.x) / 41.0, s.y / 8.0)).r, rajada = textureLod(uLargo, vec2((s.x - 0.4 * uVida.x) / 130.0, s.y / 70.0) + 0.3, 1.5).g;
    c = mix(c, SOL_NA_AREIA, smoothstep(0.48, 0.80, veu) * smoothstep(0.40, 0.62, rajada) * 0.16 * viva());
  }
  finalColor = sair(c);
}
`

/** Na ordem dos `#define` de cima. */
export function coresDoDeserto(cor: string, hora: Periodo): readonly string[] {
  const cores = [cor, mistura(noTom(cor, 0.09, -0.02), '#f6dfb4', 0.35), mistura(noTom(cor, -0.24, -0.10), '#7a5a5e', 0.30), mistura(noTom(cor, -0.05, 0.0), '#cf9066', 0.30), mistura(noTom(cor, -0.10, -0.14), '#a98a70', 0.35), mistura(noTom(cor, -0.24, -0.20), '#84695a', 0.5)]
  return pelaHora(cores, hora, [1])
}
