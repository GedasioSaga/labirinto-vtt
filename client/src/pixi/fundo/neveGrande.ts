/**
 * A NEVE (27/12/2026) sem ladrilho: um campo aberto varrido pelo vento, com um bosque de pinheiros de um lado só, uns poucos
 * soltos na beira dele, e um lago congelado noutro canto. O bosque e o lago têm lugar no mapa: não se repetem.
 */
import { mistura, noTom } from '../../lib/vista/fundos/pincel'
import type { Periodo } from '../../types/map'
import { PECAS_NO_PIXEL } from './luzDoChao'
import { CAMERA_DO_FUNDO, ruido } from './ruidoDoFundo'
import { pelaHora } from './tintasDoFundo'

/** Passo 1: r = a altura da neve, em cristas compridas e baixas; g = onde o vento varreu. */
export const ALTURA_DA_NEVE = `${ruido(29)}
uniform int uGrao;
float crista(float volta, float quina) { float t = fract(volta); float h = min(t / quina, (1.0 - t) / (1.0 - quina)); return h * h * (3.0 - 2.0 * h); }
void main() {
  vec2 u = vU;
  int g = uGrao;
  float G = float(g);
  float largo = fbm(u, 3 * g, 3, 1u), medio = fbm(u, 9 * g, 3, 2u), miudo = fbm(u, 31 * g, 3, 3u);
  float onda = crista(dot(u, vec2(3.0, 8.0) * G) + largo * 2.4 + medio * 0.8 + miudo * 0.05, 0.78);
  float filha = crista(dot(u, vec2(9.0, 26.0) * G) + largo * 3.0 + medio * 1.6 + miudo * 0.22, 0.74);
  float trecho = smoothstep(-0.20, 0.30, fbm(u, 5 * g, 3, 4u)), fino = smoothstep(-0.05, 0.34, fbm(u, 11 * g, 3, 5u));
  float h = largo * 0.9 + onda * 0.26 * trecho + filha * 0.10 * fino + fbm(u, 70 * g, 3, 6u) * 0.010;
  finalColor = vec4(h, 0.5 + medio * 0.8, 0.0, 1.0);
}
`

export const PIXEL_DA_NEVE = `${CAMERA_DO_FUNDO}${PECAS_NO_PIXEL}
uniform sampler2D uDesenho;
#define NEVE uCor[0]
#define SOL_NA_NEVE uCor[1]
#define SOMBRA uCor[2]
#define GELO uCor[3]
#define GELO_FUNDO uCor[4]
#define PINHO uCor[5]
#define PINHO_CLARO uCor[6]
// Onde há bosque: um lado do mapa, com a beira recortada, clareiras e umas árvores soltas para fora dela.
float bosque(vec2 b) {
  vec2 m = dentro(b), u = b / uMedida.x;
  vec3 n = textureLod(uLargo, u * 1.4 + 0.37, 3.0).rgb;
  float lado = dot(m, vec2(0.78, -0.62)) - 0.24 + (n.r - 0.5) * 0.62;
  float clareira = smoothstep(0.62, 0.74, textureLod(uLargo, u * 3.3 + 0.1, 2.0).g);
  return smoothstep(-0.10, 0.10, lado) * (1.0 - clareira);
}
// O lago: um só, comprido e torto. Negativo = dentro.
float lago(vec2 b) {
  vec2 m = dentro(b) - vec2(-0.20, 0.17), u = b / uMedida.x;
  m += (textureLod(uLargo, u * 1.5 + 0.55, 4.5).rg - 0.5) * 0.26 + (textureLod(uLargo, u * 4.1 + 0.2, 3.5).rg - 0.5) * 0.035;
  m = vec2(m.x * 0.86 + m.y * 0.5, m.y * 0.86 - m.x * 0.5);
  return length(m * vec2(1.0, 1.75)) - 0.145;
}
// Os pinheiros vistos de cima: saias de galhos finos, uma por cima da outra, cada galho de um comprimento; a neve assenta em
// montinhos do lado de onde o vento vem, e nunca na beira toda.
struct Arvore { float cobre; float luz; float neve; float sombra; };
Arvore pinheiros(vec2 b, float lado, uint s, float px) {
  vec2 p = b / lado;
  ivec2 c = ivec2(floor(p));
  Arvore r = Arvore(0.0, 0.0, 0.0, 0.0);
  float alto = 0.0, macio = 0.7 / (px * lado);
  vec4 g = texture(uDetalhe, b / 4.3), g2 = texture(uDetalhe, b.yx / 11.0 + 0.3);
  float agulha = texture(uDetalhe, b / 1.9 + 0.2).r;
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    ivec2 q = c + ivec2(i, j);
    vec4 a = sorte(q, s);
    vec2 meio = vec2(q) + 0.12 + a.xy * 0.76;
    float R = 0.40 + 0.40 * a.w * a.w + 0.10 * a.x;
    vec2 d = p - meio, e = d + SOL * R * 0.55;
    // Longe da árvore e da sombra dela: nem pergunta se há bosque aqui.
    if (min(length(d), length(e)) > R * 1.06 || a.z > bosque(meio * lado)) continue;
    r.sombra = max(r.sombra, smoothstep(R + macio, R * 0.55, length(e)));
    float l = length(d), t = l / R;
    if (t > 1.05) continue;
    float giro = atan(d.y, d.x) / 6.2831853 + 0.5, volta = dot(d / max(l, 0.001), SOL);
    float altura = 0.0, luz = 0.0, cobre = 0.0, degrau = 0.0, nervura = 0.0;
    for (int k = 0; k < 4; k++) {
      float f = float(k), galhos = 17.0 - f * 3.0, g0 = (giro + f * 0.137 + a.y) * galhos;
      float n = floor(g0), x = abs(fract(g0) - 0.5) * 2.0;
      float comprido = 0.74 + 0.26 * sorte(ivec2(int(mod(n, galhos)), int(f)) + q * 31, s + 9u).x;
      float beira = (1.0 - f * 0.23) * comprido * (1.0 - 0.50 * pow(x, 0.75) + (g.r - 0.5) * 0.34 + (agulha - 0.5) * 0.16);
      float dentroDela = smoothstep(beira + macio / R, beira - macio / R, t);
      cobre = max(cobre, dentroDela);
      // Cada saia: escura junto da de cima, clara na ponta do galho, com o risco do galho no meio.
      float ponta = clamp(t / max(beira, 0.01), 0.0, 1.0);
      if (dentroDela > 0.5) { luz = 0.06 + f * 0.10 + ponta * 0.34 - x * 0.22 + (agulha - 0.5) * 0.5; altura = f + 1.0 - ponta; degrau = ponta; nervura = (0.42 - x) * 0.42; }
    }
    altura = altura * 0.25 + a.w * 0.7 + 0.05;
    r.cobre = max(r.cobre, cobre);
    if (cobre > 0.5 && altura > alto) {
      alto = altura;
      r.luz = luz + volta * 0.26 * min(1.0, t * 2.2) + (a.x - 0.5) * 0.14;
      float montinho = g.b * 0.85 + g2.r * 0.55 + volta * 0.09 * min(1.0, t * 2.0) + smoothstep(0.26, 0.0, t) * 0.16 + (a.y - 0.5) * 0.20 + nervura;
      r.neve = smoothstep(0.66, 0.80, montinho) * (0.55 + 0.45 * degrau);
    }
  }
  return r;
}
void main() {
  float P = uMedida.x;
  vec2 b = em(1e5), u = b / P;
  float l = nivel(1e5, 2048.0), px = uLente.x * uLente.y;
  vec4 d = l < 0.6 ? macia(uDesenho, u, 2048.0, l) : textureLod(uDesenho, u, l);
  float perto = smoothstep(8.0, 30.0, px) * uMedida.z;
  vec4 m = textureLod(uLargo, u * 0.9 + 0.13, 2.2), g = texture(uDetalhe, b / 15.0);
  float L = (d.r - 0.5) * 1.75;
  // De perto, os riscos finos do vento na neve.
  vec2 v = vec2(b.x * 0.35 + b.y * 0.94, b.x * 0.94 - b.y * 0.35);
  float vento = texture(uDetalhe, vec2(v.x / 5.0, v.y / 19.0)).r - 0.5;
  L += vento * 0.60 * perto + (g.r - 0.5) * 0.16;
  float q = L * 4.0 + 0.5;
  L = mix(L, (floor(q) + smoothstep(0.18, 0.82, fract(q)) - 0.5) / 4.0, 0.3);
  vec3 c = mix(NEVE, mix(NEVE, SOMBRA, 0.34), smoothstep(0.40, 0.74, m.r));
  c = mix(c, SOL_NA_NEVE, clamp(L * 1.1, 0.0, 1.0) * 0.85);
  c = mix(c, SOMBRA, clamp(max(-L * 1.0, d.g * 0.7), 0.0, 1.0) * 0.72);
  // O lago congelado: a beira com um degrau de neve, o gelo claro no raso e escuro no fundo, com neve soprada por cima.
  float beira = lago(b);
  float gelo = smoothstep(0.004, -0.004, beira);
  if (beira < 0.03) {
    float fundo = smoothstep(0.0, -0.10, beira + (g.r - 0.5) * 0.02);
    vec3 agua = mix(GELO, GELO_FUNDO, fundo * 0.85 + (m.g - 0.5) * 0.5);
    // Rachaduras: poucas e compridas; de perto, as finas entre elas.
    vec2 torto = b + (texture(uDetalhe, b / 21.0).rg - 0.5) * 3.0;
    float grande = 1.0 - smoothstep(0.0, 0.030, abs(textureLod(uLargo, torto / 95.0 + 0.3, 0.0).r - 0.5));
    float fina = 1.0 - smoothstep(0.0, 0.018, abs(texture(uDetalhe, torto / 26.0 + 0.7).r - 0.5));
    agua = mix(agua, SOL_NA_NEVE, grande * 0.55 + fina * 0.38 * perto);
    float soprada = smoothstep(0.50, 0.72, texture(uDetalhe, vec2(v.x / 13.0, v.y / 47.0) + 0.3).r + (m.b - 0.5) * 0.6 + smoothstep(-0.05, 0.0, beira) * 0.25);
    agua = mix(agua, NEVE, soprada * 0.72);
    c = mix(c, agua, gelo);
    // O barranco da margem: na margem de cá do sol a neve faz sombra no gelo; na de lá, pega luz.
    float degrau = clamp((lago(b + SOL * 0.6) - lago(b - SOL * 0.6)) * uMedida.w / uLente.y * 0.8, -1.0, 1.0);
    c = mix(c, SOMBRA, smoothstep(-0.011, -0.001, beira) * gelo * clamp(degrau, 0.0, 1.0) * 0.85);
    c = mix(c, SOL_NA_NEVE, smoothstep(0.008, 0.0, abs(beira)) * clamp(-degrau, 0.0, 1.0) * 0.8);
  }
  // O bosque, por cima de tudo. Longe do lago: árvore não nasce no gelo.
  float mato = max(bosque(b), max(bosque(b + 3.0), bosque(b - 3.0)));
  if (mato > 0.0 && beira > 0.0) {
    Arvore a = pinheiros(b, 1.9, 3u, px);
    c = mix(c, SOMBRA, a.sombra * 0.62);
    vec3 pinho = mix(PINHO, PINHO_CLARO, clamp(a.luz, 0.0, 1.0));
    c = mix(c, mix(pinho, mix(NEVE, SOL_NA_NEVE, clamp(a.luz, 0.0, 1.0)), clamp(a.neve * mix(0.62, 1.0, perto), 0.0, 0.92)), a.cobre);
  }
  // Com o fundo vivo, o vento leva véus de neve por cima de tudo, no mesmo rumo dos riscos.
  if (uVida.y > 0.0) {
    float veu = texture(uDetalhe, vec2(v.x / 8.0, (v.y - 0.5 * uVida.x) / 43.0) + 0.1).r, rajada = textureLod(uLargo, vec2(v.x / 70.0, (v.y - 0.35 * uVida.x) / 130.0) + 0.3, 1.5).g;
    c = mix(c, SOL_NA_NEVE, smoothstep(0.48, 0.80, veu) * smoothstep(0.40, 0.62, rajada) * 0.18 * viva());
  }
  finalColor = sair(c);
}
`

/** Na ordem dos `#define` de cima. O branco da neve fica abaixo do creme da parede. */
export const coresDaNeve = (cor: string, hora: Periodo): readonly string[] =>
  pelaHora([mistura(noTom(cor, -0.055, -0.04), '#d3dee8', 0.4), mistura(cor, '#f0f4f6', 0.5), mistura(noTom(cor, -0.22, 0.02), '#93abc9', 0.6), mistura(noTom(cor, -0.14, 0.02), '#a5c8d8', 0.6), mistura(noTom(cor, -0.36, 0.02), '#5b88a6', 0.7), '#2f4a46', '#5f8272'], hora, [1])
