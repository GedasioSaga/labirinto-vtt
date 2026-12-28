/**
 * O FUNDO DO MAR (27/12/2026) sem ladrilho: areia clara em ondas de um lado, recife de pedra e coral no meio, campos de alga, e o
 * outro lado do mapa afundando no escuro. A rede de luz do sol só alcança o raso.
 */
import { mistura, noTom } from '../../lib/vista/fundos/pincel'
import type { Periodo } from '../../types/map'
import { PECAS_NO_PIXEL } from './luzDoChao'
import { CAMERA_DO_FUNDO, ruido } from './ruidoDoFundo'
import { pelaHora } from './tintasDoFundo'

/** Passo 1: r = a altura do fundo; g = onde é recife. */
export const ALTURA_DO_FUNDO_DO_MAR = `${ruido(91)}
uniform int uGrao;
void main() {
  vec2 u = vU;
  int g = uGrao;
  float G = float(g), s = 1.0 / G;
  vec2 w = vec2(fbm(u, 6 * g, 3, 1u), fbm(u, 6 * g, 3, 2u)) * s;
  float largo = fbm(u, 3 * g, 3, 3u), medio = fbm(u, 10 * g, 3, 4u);
  float recife = smoothstep(0.06, 0.24, fbm(u + w * 0.10, 3 * g, 5, 5u) + medio * 0.12);
  float pedra = gomo(u + w * 0.05, 19 * g, 6u) * 0.55 + gomo(u + w * 0.03, 47 * g, 7u) * 0.30 + gomo(u, 110 * g, 8u) * 0.12;
  float onda = 0.5 + 0.5 * sin(6.2831853 * (dot(u, vec2(31.0, 74.0) * G) + largo * 5.0 + medio * 2.2));
  float h = largo * 0.6 + pedra * recife * 0.62 + pow(onda, 1.7) * 0.030 * (1.0 - recife) + fbm(u, 80 * g, 3, 9u) * 0.014;
  finalColor = vec4(h, recife, 0.0, 1.0);
}
`

export const PIXEL_DO_FUNDO_DO_MAR = `${CAMERA_DO_FUNDO}${PECAS_NO_PIXEL}
uniform sampler2D uDesenho;
#define AREIA uCor[0]
#define LUZ uCor[1]
#define SOMBRA uCor[2]
#define ALGA uCor[3]
#define PEDRA uCor[4]
#define FUNDURA uCor[5]
#define CORAL uCor[6]
#define CORAL_CLARO uCor[7]
vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
// As moitas de coral: nascem em colônias, uma encostada na outra, com a beira torta e a pele de gomo.
vec4 corais(vec2 b, float lado, uint s, float px) {
  vec2 p = b / lado;
  ivec2 c = ivec2(floor(p));
  vec4 r = vec4(0.0);
  float macio = 0.7 / (px * lado), alto = 0.0;
  vec4 g = texture(uDetalhe, b / 7.0);
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    ivec2 q = c + ivec2(i, j);
    vec4 a = sorte(q, s);
    vec2 meio = vec2(q) + 0.15 + a.xy * 0.7, bm = meio * lado, d = p - meio;
    float R = 0.20 + 0.44 * a.w * a.w;
    if (length(d) > R * 1.8 + 0.05) continue;
    float recife = textureLod(uDesenho, bm / uMedida.x, 2.0).a, colonia = textureLod(uDetalhe, gira(bm, 0.6) / 43.0 + 0.4, 3.0).r;
    if (a.z > smoothstep(0.45, 0.8, recife) * smoothstep(0.50, 0.62, colonia) * 0.92) continue;
    float giro = atan(d.y, d.x), l = length(d) * (1.0 + 0.10 * sin(giro * 2.0 + a.x * 30.0) + 0.07 * sin(giro * 5.0 + a.y * 30.0) + (g.r - 0.5) * 0.7);
    r.w = max(r.w, smoothstep(R * 1.15 + macio, R * 0.6, length(d + SOL * R * 0.45)));
    float cobre = smoothstep(R + macio, R - macio, l);
    if (cobre > 0.0 && a.w + 0.1 > alto) {
      alto = a.w + 0.1;
      r.x = max(r.x, cobre);
      r.y = 0.46 + dot(d / R, SOL) * 0.40 + (g.b - 0.5) * 0.75 - smoothstep(0.75, 1.0, l / R) * 0.2;
      // A cor é da colônia, com uma vizinha diferente aqui e ali.
      r.z = fract(floor(textureLod(uDetalhe, bm / 61.0, 4.0).g * 9.0) * 0.37 + step(0.86, a.x) * 0.4);
    }
  }
  return r;
}
// A rede de luz: as costuras entre bolhas largas, com duas medidas de bolha, como a luz do sol através da onda.
float rede(vec2 b, float grande) {
  vec2 t = b + (textureLod(uDetalhe, gira(b, 0.3) / 41.0, 2.0).rg - 0.5) * 7.0;
  // Com o fundo vivo as duas andam em sentidos contrários: a rede abre e fecha em vez de escorregar.
  float a = texture(uDetalhe, gira(t + vec2(0.12, 0.05) * uVida.x, 0.5) / grande).b, c = texture(uDetalhe, gira(t - vec2(0.09, 0.06) * uVida.x, -0.9) / (grande * 0.71) + 0.3).b;
  return smoothstep(0.34, 0.12, a) * 0.75 + smoothstep(0.30, 0.10, c) * 0.45;
}
void main() {
  float P = uMedida.x;
  vec2 b = em(1e5), u = b / P;
  float l = nivel(1e5, 2048.0), px = uLente.x * uLente.y;
  vec4 d = l < 0.6 ? macia(uDesenho, u, 2048.0, l) : textureLod(uDesenho, u, l);
  float perto = smoothstep(8.0, 30.0, px) * uMedida.z;
  vec2 v = gira(u, 0.7) + (textureLod(uLargo, u * 1.9 + 0.8, 3.0).rg - 0.5) * 0.13;
  vec4 m = textureLod(uLargo, v * 1.1 + 0.33, 2.2), g = texture(uDetalhe, gira(b, 0.4) / 12.0);
  // A fundura cresce para um lado do mapa, com a beira torta: ali o chão some.
  float fundo = smoothstep(-0.16, 0.62, dot(dentro(b), vec2(0.66, 0.75)) + (m.r - 0.5) * 0.75 - d.b * 0.10);
  float L = (d.r - 0.5) * 2.0;
  vec3 c = mix(AREIA, mix(AREIA, SOMBRA, 0.30), smoothstep(0.40, 0.72, m.g));
  // O campo de alga: tufos deitados pela corrente, na beira do recife e solto na areia.
  float campo = smoothstep(0.55, 0.70, textureLod(uLargo, v * 1.15 + 0.2, 2.0).g + (g.r - 0.5) * 0.26) * (1.0 - smoothstep(0.30, 0.70, d.a));
  vec2 deitada = vec2(b.x * 0.82 + b.y * 0.57, b.y * 0.82 - b.x * 0.57);
  // A corrente balança a alga de leve, um trecho depois do outro.
  deitada.y += sin(uVida.x * 0.9 + b.x * 0.30 + b.y * 0.17) * 0.16 * viva();
  float folha = texture(uDetalhe, vec2(deitada.x / 9.0, deitada.y / 2.6)).r * 0.55 + texture(uDetalhe, vec2(deitada.x / 5.3, deitada.y / 1.3) + 0.4).r * 0.45;
  float tom = mix(g.r, folha, 0.35 + 0.65 * perto);
  vec3 mato = mix(mix(ALGA, SOMBRA, 0.55), ALGA, smoothstep(0.30, 0.50, tom));
  mato = mix(mato, mix(ALGA, LUZ, 0.34), smoothstep(0.50, 0.70, tom));
  float moita = smoothstep(0.30, 0.55, campo + (folha - 0.5) * 0.7);
  // A pedra do recife; de perto ela ganha os próprios gomos, com o lado do sol claro.
  if (perto > 0.001) {
    float a0 = texture(uDetalhe, gira(b, 0.4) / 19.0).g + texture(uDetalhe, gira(b, 1.3) / 8.0).b * 0.55, a1 = texture(uDetalhe, gira(b + SOL * 0.34, 0.4) / 19.0).g + texture(uDetalhe, gira(b + SOL * 0.34, 1.3) / 8.0).b * 0.55;
    L += clamp((a0 - a1) * 2.6, -0.75, 0.75) * perto * smoothstep(0.30, 0.60, d.a);
    // E a areia, a ondinha dela.
    float t = fract(dot(b, vec2(0.36, 1.10)) + mole(uLargo, u * 1.7 + 0.4, 1024.0, 4.0) * 15.0 + mole(uDetalhe, b / 41.0, 512.0, 4.0) * 3.0);
    L += ((t < 0.62 ? t / 0.62 : (1.0 - t) / 0.38) - 0.5) * 0.42 * perto * (1.0 - smoothstep(0.10, 0.40, d.a));
  }
  float recife = smoothstep(0.24, 0.52, d.a + (g.r - 0.5) * 0.22);
  c = mix(c, mix(PEDRA, mix(PEDRA, ALGA, 0.55), smoothstep(0.44, 0.62, g.g)), recife * 0.88);
  float q = L * 4.0 + 0.5;
  L = mix(L, (floor(q) + smoothstep(0.18, 0.82, fract(q)) - 0.5) / 4.0, 0.3);
  c = mix(c, LUZ, clamp(L, 0.0, 1.0) * 0.50);
  c = mix(c, SOMBRA, clamp(max(-L, d.g * 0.75), 0.0, 1.0) * 0.66);
  c = mix(c, SOMBRA, smoothstep(0.10, 0.40, campo) * (1.0 - moita) * 0.34);
  c = mix(c, mato, moita * 0.92);
  if (d.a > 0.05) {
    vec4 k = corais(b, 1.7, 7u, px);
    c = mix(c, SOMBRA, k.w * 0.55);
    vec3 cor = k.z < 0.34 ? CORAL : (k.z < 0.62 ? CORAL_CLARO : mix(ALGA, LUZ, 0.45));
    c = mix(c, mix(mix(cor, SOMBRA, 0.55), mix(cor, LUZ, 0.35), clamp(k.y, 0.0, 1.0)), k.x);
  }
  // O sol lá de cima: a rede de luz no raso, que se apaga com a fundura.
  float sol = mix(rede(b, 46.0) * 0.6, rede(b, 30.0), perto) * (1.0 - fundo) * smoothstep(0.16, 0.56, m.b + (g.r - 0.5) * 0.4);
  c = mix(c, LUZ, clamp(sol, 0.0, 1.0) * mix(0.16, 0.34, perto));
  c = mix(c, FUNDURA, fundo * 0.88);
  finalColor = sair(c);
}
`

/** Na ordem dos `#define` de cima. A água tinge tudo: a cor escolhida manda até na areia e no coral. */
export const coresDoFundoDoMar = (cor: string, hora: Periodo): readonly string[] =>
  pelaHora([
    mistura(noTom(cor, 0.12, -0.10), '#a9c4a6', 0.42), mistura(noTom(cor, 0.26, -0.10), '#d6ecd6', 0.4), mistura(noTom(cor, -0.16, 0), '#123f58', 0.4), mistura(noTom(cor, -0.12, 0.0), '#2c6a48', 0.55),
    mistura(noTom(cor, -0.06, -0.14), '#5b7a86', 0.45), mistura(noTom(cor, -0.27, 0.02), '#06283f', 0.55), mistura('#c8705f', cor, 0.32), mistura('#d8a766', cor, 0.30),
  ], hora, [1])
