/**
 * O MAR (27/12/2026) sem ladrilho: o ALTO-MAR, de ondas compridas e calmas, com manchas de água funda e de água clara; e o MAR DE
 * TEMPESTADE, de ondas de três tamanhos, com o rumo virando devagar e a espuma só em alguns trechos. A onda é assada uma vez
 * para o mapa inteiro; de perto entra a ondinha do detalhe.
 */
import { mistura, noTom } from '../../lib/vista/fundos/pincel'
import type { Periodo } from '../../types/map'
import { CAMERA_DO_FUNDO, ruido } from './ruidoDoFundo'
import { pelaHora } from './tintasDoFundo'

interface Ondas {
  readonly semente: number
  /** Cada onda: quantas cabem no desenho, de lado e de alto, e a força. Números inteiros: o desenho emenda na beirada. */
  readonly trens: readonly (readonly [number, number, number])[]
  /** Quanto o caminho da crista entorta, em voltas. */
  readonly entorta: number
  /** Quanto a crista é bicuda. */
  readonly bico: number
}

/** Passo 1: r = a altura da onda; g = onde o mar está mais agitado. */
const alturaDasOndas = ({ semente, trens, entorta, bico }: Ondas): string => `${ruido(semente)}
uniform int uGrao;
float trem(vec2 u, vec2 k, float volta, float forca, uint s) {
  // Cada trem de onda cresce e some por trechos: nenhuma crista atravessa o mapa.
  float grupo = 0.25 + 1.5 * smoothstep(-0.25, 0.35, fbm(u, 9 * uGrao, 2, s));
  float o = 0.5 + 0.5 * sin(6.2831853 * (dot(u, k * float(uGrao)) + volta));
  return pow(o, ${bico.toFixed(2)}) * forca * grupo;
}
void main() {
  vec2 u = vU;
  float largo = fbm(u, 3 * uGrao, 3, 1u) * ${(entorta * 1.6).toFixed(2)}, medio = fbm(u, 11 * uGrao, 3, 2u) * ${entorta.toFixed(2)}, miudo = fbm(u, 37 * uGrao, 2, 3u) * ${(entorta * 0.28).toFixed(2)};
  float h = 0.0;
${trens.map(([kx, ky, forca], i) => `  h += trem(u, vec2(${kx.toFixed(1)}, ${ky.toFixed(1)}), largo * ${(1 + i * 0.13).toFixed(2)} + medio * ${(i % 2 === 0 ? 1 : -0.8).toFixed(2)} + miudo + ${(i * 0.37).toFixed(2)}, ${forca.toFixed(3)}, ${10 + i}u);`).join('\n')}
  h += fbm(u, 90 * uGrao, 3, 40u) * 0.10;
  finalColor = vec4(h, fbm(u, 5 * uGrao, 4, 50u), 0.0, 1.0);
}
`

/** Passo 2: r = a luz da onda; g = a crista (onde a espuma nasce); b = a altura; a = a agitação. */
export const LUZ_DAS_ONDAS = `#version 300 es
precision highp float;
in vec2 vU;
out vec4 finalColor;
uniform sampler2D uAltura;
const float TEXEL = 1.0 / 2048.0;
const vec2 SOL = vec2(-0.5, -0.87);
float le(vec2 u, float l) { return textureLod(uAltura, u, l).r; }
void main() {
  vec2 aqui = textureLod(uAltura, vU, 0.0).rg;
  float fino = le(vU - SOL * TEXEL * 1.6, 0.4) - le(vU + SOL * TEXEL * 1.6, 0.4);
  float medio = le(vU - SOL * TEXEL * 5.0, 1.6) - le(vU + SOL * TEXEL * 5.0, 1.6);
  float s = fino * 1.7 + medio * 1.3;
  float crista = aqui.r - le(vU, 3.2);
  finalColor = clamp(vec4(0.5 + 0.5 * s / (1.0 + abs(s)), 0.5 + crista * 0.9, aqui.r * 0.5, aqui.g + 0.5), 0.0, 1.0);
}
`

/** As ondas do alto-mar vêm quase todas do mesmo lado, compridas. */
export const ALTURA_DO_MAR = alturaDasOndas({
  semente: 61, entorta: 0.75, bico: 1.6,
  trens: [[9, 38, 0.34], [-7, 44, 0.26], [21, 33, 0.24], [14, 71, 0.16], [-19, 66, 0.13], [38, 97, 0.10], [-8, 118, 0.09]],
})

/** Na tempestade, a onda grande manda, e as outras cruzam por cima dela. */
export const ALTURA_DA_TEMPESTADE = alturaDasOndas({
  semente: 83, entorta: 1.25, bico: 2.3,
  trens: [[11, 15, 0.62], [17, 9, 0.44], [6, 23, 0.36], [31, 27, 0.26], [-14, 41, 0.18], [52, 38, 0.15], [23, 79, 0.10]],
})

interface Mar {
  /** Onde a espuma começa na crista, e em que trechos do mar ela aparece. */
  readonly espuma: number
  readonly trechos: readonly [number, number]
  readonly luz: number
  /** A renda de espuma que a onda larga para trás. */
  readonly renda: number
  /** A força da ondinha de perto. */
  readonly ondinha: number
  /** Com "O fundo se mexe", quantas casas por segundo andam a onda grande, a média e a miúda. A miúda corre por cima da grande. */
  readonly deriva: readonly [number, number, number]
  /** Para onde elas vão: de través com a crista das ondas que mandam. */
  readonly rumo: readonly [number, number]
}

const pixelDoMar = ({ espuma, trechos, luz, renda, ondinha, deriva, rumo }: Mar): string => `${CAMERA_DO_FUNDO}
uniform sampler2D uDesenho;
#define AGUA uCor[0]
#define FUNDA uCor[1]
#define CLARA uCor[2]
#define BRILHO uCor[3]
#define VALE uCor[4]
#define ESPUMA uCor[5]
vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
void main() {
  float P = uMedida.x;
  vec2 b = em(1e5), u = b / P;
  // A onda anda; a água funda e a clara ficam onde estão.
  vec2 rumo = vec2(${rumo[0].toFixed(2)}, ${rumo[1].toFixed(2)}) * uVida.x, onda = b - rumo * ${deriva[0].toFixed(2)};
  // As manchas grandes: água funda e água clara, em diagonal, com a beira torcida e sem risco fino (a leitura é a borrada).
  vec2 torce = (textureLod(uLargo, gira(u, 0.6) * 1.3 + 0.7, 3.0).rg - 0.5) * 0.24 + (textureLod(uLargo, gira(u, 2.2) * 4.3 + 0.2, 2.0).rg - 0.5) * 0.06, v = gira(u, 0.9) + torce;
  float mancha = (textureLod(uLargo, v * 0.93 + 0.31, 2.6).r - 0.5) * 1.25 + (textureLod(uLargo, gira(v, 1.1) * 2.1 + 0.12, 2.0).r - 0.5) * 0.75;
  float n = textureLod(uLargo, v * 2.7 + 0.55, 1.5).g;
  float l = nivel(1e5, 2048.0);
  vec4 d = l < 0.3 ? macia(uDesenho, onda / P, 2048.0, l) : textureLod(uDesenho, onda / P, l);
  float px = uLente.x * uLente.y;
  // De perto, a onda grande carrega ondas menores: o mesmo mar, em dois tamanhos menores e noutro rumo, uma em cima da outra.
  float um = smoothstep(9.0, 26.0, px) * uMedida.z, dois = smoothstep(26.0, 70.0, px) * uMedida.z;
  vec4 o1 = textureLod(uDesenho, gira(b - rumo * ${deriva[1].toFixed(2)}, 0.31) * 5.3 / P + 0.17, max(0.0, l + 2.4)), o2 = textureLod(uDesenho, gira(b - rumo * ${deriva[2].toFixed(2)}, -0.44) * 14.0 / P + 0.61, max(0.0, l + 3.8));
  vec3 c = mix(AGUA, FUNDA, smoothstep(-0.04, 0.50, mancha));
  c = mix(c, CLARA, smoothstep(0.0, 0.60, -mancha) * 0.85);
  float L = (d.r - 0.5) * 2.0 * ${luz.toFixed(2)};
  float q = L * 3.0 + 0.5;
  L = mix(L, (floor(q) + smoothstep(0.15, 0.85, fract(q)) - 0.5) / 3.0, 0.35);
  L += (o1.r - 0.5) * 2.0 * ${ondinha.toFixed(2)} * um + (o2.r - 0.5) * 1.5 * ${ondinha.toFixed(2)} * dois;
  c = mix(c, VALE, clamp(-L, 0.0, 1.0) * 0.62);
  c = mix(c, BRILHO, clamp(L, 0.0, 1.0) * 0.44);
  // A água fina da crista deixa passar a luz, e a crista da onda pequena ganha um fio de sol.
  c = mix(c, CLARA, smoothstep(0.50, 0.68, d.g) * 0.34);
  float fio = smoothstep(0.56, 0.68, o1.g) * um * 0.55 + smoothstep(0.55, 0.68, o2.g) * dois * 0.45;
  c = mix(c, BRILHO, fio * smoothstep(-0.5, 0.4, L) * 0.62);
  // A espuma nasce na crista grande, só em trechos. A beira dela se rasga na onda pequena, e o miolo é bolha.
  float trecho = smoothstep(${trechos[0].toFixed(2)}, ${trechos[1].toFixed(2)}, d.a + (n - 0.5) * 0.55);
  float longe = (texture(uDetalhe, onda / 9.0 + 0.1).r - 0.5) * 0.7;
  float rasga = mix(longe, longe * 0.5 + (o1.g - 0.5) * 2.4 + (o2.g - 0.5) * 1.5 * dois, um);
  float forca = (d.g - 0.5) - ${espuma.toFixed(3)} + rasga * 0.20 - (1.0 - trecho) * 0.24;
  float f = smoothstep(0.0, mix(0.08, 0.05, um), forca);
  // Atrás dela fica a renda: a espuma velha, quebrada em malha pela onda pequena.
  float rala = smoothstep(-0.16, 0.02, forca) * trecho * smoothstep(0.47, 0.60, o1.g + (o2.g - 0.5) * 0.8 * dois) * (0.35 + 0.65 * um);
  c = mix(c, ESPUMA, clamp(rala * (1.0 - f), 0.0, 1.0) * ${renda.toFixed(2)});
  c = mix(c, ESPUMA, f * mix(0.88, 0.62 + 0.32 * smoothstep(0.38, 0.62, o1.r * 0.5 + o2.r * 0.5), um));
  finalColor = sair(c);
}
`

export const PIXEL_DO_MAR = pixelDoMar({ espuma: 0.10, trechos: [0.58, 0.78], luz: 0.95, renda: 0.40, ondinha: 0.86, deriva: [0.10, 0.28, 0.45], rumo: [0.23, 0.97] })
export const PIXEL_DA_TEMPESTADE = pixelDoMar({ espuma: 0.08, trechos: [0.36, 0.66], luz: 1.25, renda: 0.62, ondinha: 0.74, deriva: [0.25, 0.60, 1.00], rumo: [0.59, 0.81] })

/** As duas na ordem dos `#define` de cima. */
export const coresDoMar = (cor: string, hora: Periodo): readonly string[] =>
  pelaHora([cor, noTom(cor, -0.075, -0.02), mistura(noTom(cor, 0.075, 0.02), '#3f9c9c', 0.24), noTom(cor, 0.22, -0.06), noTom(cor, -0.10, 0.02), mistura('#eef6f4', cor, 0.10)], hora, [3, 5])

export const coresDaTempestade = (cor: string, hora: Periodo): readonly string[] =>
  pelaHora([cor, noTom(cor, -0.09, -0.02), noTom(cor, 0.065, 0.0), mistura(noTom(cor, 0.24, -0.06), '#a8c0c0', 0.2), noTom(cor, -0.12, 0.0), mistura('#dfe8e6', cor, 0.14)], hora, [3, 5])
