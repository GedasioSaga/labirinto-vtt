/**
 * AS NUVENS (27/12/2026, "Céu aberto"): bancos grandes, médios e soltos em duas alturas, com muito azul no meio e uma nuvem
 * rala logo embaixo do mapa. A altura da nuvem é assada uma vez para o mapa inteiro, e a luz sai dela; de perto entram os
 * gomos do detalhe, com volume e beirada próprios, que somem com o mapa longe.
 */
import { mistura, noTom } from '../../lib/vista/fundos/pincel'
import type { Periodo } from '../../types/map'
import { CAMERA_DO_FUNDO, ruido } from './ruidoDoFundo'
import { vezesACor } from './tintasDoFundo'

/** Passo 1: a ALTURA da nuvem. r = a camada de cima, g = a de baixo. Zero = a beira. `uGrao` repete os gomos sem repetir o desenho. */
export const ALTURA_DAS_NUVENS = `${ruido(21)}
uniform int uGrao;
void main() {
  vec2 u = vU;
  int g1 = uGrao;
  float s = 1.0 / float(uGrao);
  vec2 w = vec2(fbm(u, 5 * g1, 3, 1u), fbm(u, 5 * g1, 3, 2u)) * s, w2 = vec2(fbm(u, 14 * g1, 3, 3u), fbm(u, 14 * g1, 3, 4u)) * s;
  // Bancos grandes, médios e soltos, com muito azul no meio.
  float C = fbm(u + w * 0.11, 4 * g1, 3, 31u), D = fbm(u + w * 0.05 + w2 * 0.03, 11 * g1, 2, 32u);
  // Onde a nuvem é lisa e onde ela empola: muda de trecho para trecho, senão vira reboco.
  float empola = 0.35 + 0.65 * smoothstep(-0.22, 0.26, fbm(u + w * 0.05 + 0.7, 8 * g1, 2, 37u));
  float g = gomo(u + w * 0.06 + w2 * 0.016, 22 * g1, 33u) * 0.46 + gomo(u + w * 0.03 + w2 * 0.02, 49 * g1, 34u) * 0.34 + (gomo(u + w2 * 0.014, 112 * g1, 35u) * 0.20 + gomo(u, 240 * g1, 36u) * 0.07) * empola;
  float alto = -0.30 + C * 2.0 + D * 0.95 + (g - 0.47) * 1.75;
  float g2 = gomo(u + w2 * 0.02, 64 * g1, 43u) * 0.5 + gomo(u, 136 * g1, 44u) * 0.34 + gomo(u, 270 * g1, 45u) * 0.18;
  float baixo = -0.34 + fbm(u + w * 0.10 + 0.21, 7 * g1, 5, 41u) * 1.6 + fbm(u, 23 * g1, 3, 42u) * 0.5 + (g2 - 0.45) * 1.05;
  finalColor = vec4(alto, baixo, 0.0, 1.0);
}
`

/** Passo 2: a LUZ, com o sol em cima e à esquerda: volume largo, gomo miúdo, sombra de si mesma e fresta escura. */
export const LUZ_DAS_NUVENS = `#version 300 es
precision highp float;
in vec2 vU;
out vec4 finalColor;
uniform sampler2D uAltura;
const float TEXEL = 1.0 / 2048.0;
const vec2 SOL = vec2(-0.64, -0.77);
vec2 le(vec2 u, float l) { return max(textureLod(uAltura, u, l).rg, vec2(-0.25)); }
vec2 inclina(vec2 u, float l, float d) { return le(u + SOL * d, l) - le(u - SOL * d, l); }
void main() {
  vec2 aqui = le(vU, 0.0);
  // Do lado do sol a altura desce para o sol: ali é claro.
  vec2 fino = -inclina(vU, 0.7, TEXEL * 2.4) * 1.15, medio = -inclina(vU, 2.2, TEXEL * 8.0) * 2.0, largo = -inclina(vU, 3.8, TEXEL * 24.0) * 1.15;
  vec2 tapa = vec2(0.0);
  for (int i = 1; i <= 14; i++) {
    float d = TEXEL * (1.5 + float(i) * float(i) * 0.42);
    vec2 h = le(vU + SOL * d, min(4.0, float(i) * 0.28));
    tapa = max(tapa, (h - aqui - d * 11.0) * (1.0 - float(i) / 17.0));
  }
  vec2 fresta = aqui - le(vU, 4.6), relevo = vec2(1.0, 0.7);
  vec2 s3 = (fino + medio + largo) * relevo;
  vec2 L = 0.46 + s3 / (1.0 + abs(s3) * 0.9) - smoothstep(0.02, 0.6, tapa) * 0.34 * relevo + clamp(fresta, -0.6, 0.6) * 0.36;
  finalColor = vec4(clamp(aqui.r * 0.6 + 0.3, 0.0, 1.0), clamp(L.r, 0.0, 1.0), clamp(aqui.g * 0.6 + 0.3, 0.0, 1.0), clamp(L.g, 0.0, 1.0));
}
`

export const PIXEL_DAS_NUVENS = `${CAMERA_DO_FUNDO}
uniform sampler2D uDesenho;
#define CEU uCor[0]
#define CEU_FUNDO uCor[1]
#define CEU_CLARO uCor[2]
#define LUZ uCor[3]
#define CORPO uCor[4]
#define BARRIGA uCor[5]
#define SOMBRA uCor[6]
const vec2 SOL = vec2(-0.64, -0.77);
float H(float v) { return (v - 0.3) / 0.6; }
vec4 detalhe(vec2 b, float per) { return texture(uDetalhe, b / per) - 0.5; }
// O volume de perto: gomos de 7, 3 e 1 casa, um em cima do outro. Nunca a mesma soma em dois lugares (o segundo gira e escorrega).
float volume(vec2 b, float l) {
  vec2 t = vec2(b.y, -b.x);
  return texture(uDetalhe, b / 52.0, l).g * 0.62 + texture(uDetalhe, t / 23.0 + 0.4, l).b * 0.30 + texture(uDetalhe, b / 9.0 + 0.2, l).b * 0.10;
}
struct Nuvem { vec3 c; float a; };
Nuvem nuvem(vec2 hl, vec2 b, float zero, float rasga, float macio, float per, vec3 luz, vec3 corpo, vec3 barriga, vec3 atras) {
  vec4 d1 = detalhe(b, per), d2 = detalhe(b.yx + 3.7, per * 0.31);
  float h = H(hl.x), beira = 1.0 - smoothstep(0.0, 0.55, h);
  // Há beira que se desfaz em fiapo e beira redonda: o ruído largo decide qual, trecho a trecho.
  float solta = smoothstep(0.36, 0.66, texture(uLargo, b / uMedida.x * 2.0 + 0.45).g);
  float perto = smoothstep(7.0, 20.0, uLente.x * uLente.y * recuo(zero)) * uMedida.z;
  h += (d1.x * 0.5 + d2.x * 0.22 + d1.w * 0.24) * rasga * (0.12 + beira) * mix(0.35, 1.3, solta);
  float L = hl.y + d1.x * 0.10 * (1.0 - beira * 0.5) * mix(0.6, 1.1, solta);
  float largura = macio * mix(0.55, 1.5, solta);
  if (perto > 0.001) {
    // De perto a nuvem ganha os gomos dela: cada um com o lado do sol claro, o de trás na sombra e a fresta escura entre eles.
    float g = volume(b, 0.0), gs = volume(b + SOL * 0.75, 0.6), gl = volume(b + SOL * 2.6, 1.6);
    float relevo = (g - gs) * 1.5 + (g - gl) * 0.62, fresta = smoothstep(0.44, 0.16, g);
    float miolo = smoothstep(-0.05, 0.5, h);
    h += (g - 0.46) * mix(0.95, 0.30, miolo) * perto;
    L += (relevo / (1.0 + abs(relevo) * 0.8) - fresta * 0.16) * mix(0.55, 1.0, miolo) * perto;
    largura *= 1.0 - 0.52 * perto;
  }
  float a = smoothstep(-0.03, largura, h);
  a = a * a * (3.0 - 2.0 * a) * 0.35 + a * 0.65;
  // Traço do Meio-Termo: a luz assenta em degraus macios, sem linha.
  float q = L * 4.0;
  L = mix(L, (floor(q) + smoothstep(0.25, 0.75, fract(q))) / 4.0, 0.32);
  vec3 c = L < 0.5 ? mix(barriga, corpo, clamp(L * 2.0, 0.0, 1.0)) : mix(corpo, luz, clamp(L * 2.0 - 1.0, 0.0, 1.0));
  // Na beira fina, o que está atrás aparece por dentro dela.
  return Nuvem(mix(mix(atras, corpo, 0.62), c, smoothstep(0.02, 0.62, h)), a);
}
vec3 ceu(vec2 b) {
  vec4 m = texture(uLargo, b / uMedida.x), n = texture(uLargo, b.yx / (uMedida.x * 0.61) + 0.3);
  float t = (m.r - 0.5) * 1.5 + (n.g - 0.5) * 0.5;
  return mix(mix(CEU, CEU_FUNDO, smoothstep(-0.05, 0.5, t)), CEU_CLARO, smoothstep(0.0, 0.55, -t) * 0.65);
}
float veu(vec2 b) {
  float f = texture(uLargo, b / uMedida.x + 0.17).b + detalhe(b, 31.0).w * 0.12;
  return smoothstep(0.50, 0.86, f) * smoothstep(0.38, 0.62, texture(uLargo, b / uMedida.x + 0.6).r);
}
// Uma torção larga na leitura: a beira de um banco nunca desce reta.
vec2 torto(vec2 u) { return u + (texture(uLargo, u * 3.0 + 0.13).rg - 0.5) * 0.034; }
void main() {
  float P = uMedida.x;
  // O vento: a nuvem de cima no passo dele, a de baixo mais devagar (está mais longe) e a rala, rente ao mapa, mais depressa.
  vec2 vento = vec2(0.12, 0.03) * uVida.x;
  vec2 bf = em(16.0), bs = em(24.0) - vento, bb = em(24.0) - vento * 0.6, ba = em(58.0) - vento, bv = em(150.0) - vento * 2.5;
  vec3 c = ceu(bf);
  c = mix(c, mix(CEU_CLARO, CORPO, 0.35), veu(bf * 1.1) * 0.42);
  vec4 tb = macia(uDesenho, torto(bb / P + vec2(0.43, 0.11)), 2048.0, nivel(24.0, 2048.0));
  vec4 ta = macia(uDesenho, torto(ba / P + vec2(0.02, 0.06)), 2048.0, nivel(58.0, 2048.0));
  // A sombra do banco de cima na nuvem e no ar lá embaixo: anda com ele.
  float so = H(textureLod(uDesenho, torto((bs - vec2(10.0, 12.0)) / P + vec2(0.02, 0.06)), 3.6 + uMedida.y).r);
  Nuvem n2 = nuvem(tb.ba, bb, 24.0, 0.42, 0.8, 11.0, mix(CORPO, CEU_CLARO, 0.12), mix(CORPO, CEU, 0.40), mix(BARRIGA, CEU, 0.55), c);
  n2.c = mix(n2.c, SOMBRA, smoothstep(0.0, 0.6, so) * 0.42);
  c = mix(c, n2.c, n2.a * 0.74);
  c = mix(c, SOMBRA, smoothstep(-0.02, 0.6, so) * 0.26 * (1.0 - n2.a));
  Nuvem n1 = nuvem(ta.rg, ba, 58.0, 0.46, 0.66, 17.0, LUZ, CORPO, BARRIGA, c);
  c = mix(c, n1.c, n1.a * 0.96);
  // A nuvem rala que passa logo embaixo do mapa.
  float r = smoothstep(0.56, 0.92, texture(uLargo, bv / P + vec2(0.55, 0.2)).g + detalhe(bv, 29.0).x * 0.22);
  c = mix(c, mix(LUZ, CORPO, 0.55), r * 0.20);
  finalColor = sair(c);
}
`

/** As cores saem todas da cor que o mestre escolheu; a hora muda a luz, e não só escurece. Na ordem dos `#define` de cima. */
export function coresDasNuvens(cor: string, hora: Periodo): readonly string[] {
  const ceu = noTom(cor, -0.03, -0.04)
  const fundo = noTom(cor, -0.12, -0.04)
  const claro = mistura(noTom(cor, 0.1, -0.1), '#ffffff', 0.1)
  // O branco fica um passo abaixo do creme da parede: a passarela continua lendo em cima da nuvem.
  const luz = mistura('#e3e8ea', cor, 0.15)
  const corpo = mistura(noTom(cor, 0.1, -0.24), '#ccd9e6', 0.4)
  const barriga = mistura(noTom(cor, -0.02, -0.24), '#8492b4', 0.4)
  const sombra = noTom(cor, -0.24, -0.16)
  if (hora === 'dia') return [ceu, fundo, claro, luz, corpo, barriga, sombra]
  if (hora === 'tarde') {
    return [
      mistura(vezesACor(ceu, '#e2c0bc'), '#6d7fae', 0.35), mistura(vezesACor(fundo, '#c9a9b4'), '#4d5c90', 0.4), mistura(vezesACor(claro, '#ffd9ba'), '#e3a988', 0.45),
      '#f0cda4', mistura(vezesACor(corpo, '#f2bfae'), '#d59b93', 0.4), mistura(vezesACor(barriga, '#c4a2ba'), '#786f9d', 0.5), mistura(vezesACor(sombra, '#a58cae'), '#3d3a66', 0.5),
    ]
  }
  return [
    mistura(vezesACor(ceu, '#3d4d80'), '#16233f', 0.3), mistura(vezesACor(fundo, '#36446f'), '#0c1428', 0.45), mistura(vezesACor(claro, '#46568c'), '#2b3c66', 0.4),
    mistura(vezesACor(luz, '#7f92c4'), '#8da0cc', 0.4), mistura(vezesACor(corpo, '#566692'), '#43547d', 0.35), mistura(vezesACor(barriga, '#404e7c'), '#212e50', 0.4), '#0b1226',
  ]
}
