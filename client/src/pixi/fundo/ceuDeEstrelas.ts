/**
 * AS ESTRELAS (27/12/2026): um céu só para o mapa inteiro. Poucas nebulosas, cada uma com a sua cor, o seu tamanho e o seu
 * giro; a faixa da galáxia atravessa inclinada; e muito escuro em volta. As estrelas são pontos soltos: ficam nítidas em
 * qualquer zoom e não formam grade.
 */
import { mistura, noTom, sorteio } from '../../lib/vista/fundos/pincel'
import { CAMERA_DO_FUNDO } from './ruidoDoFundo'
import { fracoes } from './tintasDoFundo'

const QUANTAS_NEBULOSAS = 5
/** A faixa da galáxia: por onde passa (casas, do meio do mapa), a inclinação e a largura. */
const FAIXA = [6, 4, -0.62, 46] as const

/** O lugar (frações do lado do mapa), o tamanho, o giro, as duas cores e a força de cada nebulosa. */
const NEBULOSAS = [
  { x: 0.10, y: 0.12, r: 0.37, gira: 0.55, a: '#2f7f92', b: '#23386f', forca: 0.60 },
  { x: 0.86, y: 0.50, r: 0.44, gira: 2.45, a: '#8a4f86', b: '#38306f', forca: 0.62 },
  { x: 0.52, y: 0.64, r: 0.17, gira: 1.3, a: '#b98754', b: '#6a3a4c', forca: 0.55 },
  { x: 0.16, y: 0.98, r: 0.33, gira: 3.6, a: '#4a62a6', b: '#2b2a62', forca: 0.55 },
  { x: 1.22, y: -0.02, r: 0.24, gira: 5.1, a: '#3f8f7c', b: '#1e3a55', forca: 0.5 },
] as const

const emGlsl = (v: number): string => (Number.isInteger(v) ? `${v}.0` : String(v))
const LUGARES = NEBULOSAS.map((n) => `vec4(${[n.x, n.y, n.r, n.gira].map(emGlsl).join(', ')})`).join(', ')

export const PIXEL_DAS_NEBULOSAS = `${CAMERA_DO_FUNDO}
uniform vec3 uCorA[${QUANTAS_NEBULOSAS}];
uniform vec3 uCorB[${QUANTAS_NEBULOSAS}];
const vec4 LUGAR[${QUANTAS_NEBULOSAS}] = vec4[${QUANTAS_NEBULOSAS}](${LUGARES});
const vec4 FAIXA = vec4(${FAIXA.map(emGlsl).join(', ')});
#define CEU uCor[0]
#define FUNDO uCor[1]
void main() {
  // A nebulosa está longe demais para ficar para trás: com o veículo andando, só as estrelas correm.
  vec2 b = em(14.0) - uAnda, m = b + uMedida.w * 0.5;
  float P = uMedida.x, l = uMedida.y;
  vec4 lar = texture(uLargo, b / P * 0.62 + 0.1, l), tor = texture(uLargo, b.yx / P * 1.1 + 0.4, l), fin = texture(uLargo, b / P * 2.7 + 0.7, l), det = texture(uDetalhe, b / 47.0, l);
  vec3 c = mix(FUNDO, CEU, smoothstep(0.30, 0.80, lar.r) * 0.55);
  // A faixa da galáxia: atravessa o céu inclinada, sem borda.
  float d = dot(b - FAIXA.xy, vec2(-sin(FAIXA.z), cos(FAIXA.z))) + (tor.r - 0.5) * 70.0 + (fin.g - 0.5) * 22.0;
  float faixa = exp(-d * d / (FAIXA.w * FAIXA.w));
  float po = smoothstep(0.46, 0.74, fin.a * 0.55 + tor.a * 0.55);
  c += CEU * vec3(0.62, 0.60, 0.78) * faixa * (0.42 + 0.5 * (fin.g - 0.3)) * (1.0 - po * 0.62);
  for (int i = 0; i < ${QUANTAS_NEBULOSAS}; i++) {
    vec4 q = LUGAR[i];
    vec2 p = m - q.xy * uMedida.w;
    float cs = cos(q.w), sn = sin(q.w);
    p = mat2(cs, -sn, sn, cs) * p / (q.z * uMedida.w * vec2(1.0, 0.62));
    // Cada uma lê outro pedaço do ruído, torcido do seu jeito: nenhuma sai parecida com a outra.
    float fi = float(i);
    vec2 u = b / P * (1.35 + fi * 0.17) + fi * vec2(0.37, 0.23);
    vec4 r1 = texture(uLargo, u, l), r2 = texture(uLargo, u * 2.1 + (r1.rg - 0.5) * 0.16, l);
    float corpo = smoothstep(1.15, 0.0, length(p + (r1.rg - 0.5) * 1.25));
    corpo *= corpo;
    float fios = smoothstep(0.34, 0.86, r2.g * 0.7 + r1.a * 0.42), sombra = smoothstep(0.45, 0.8, r2.a * 0.6 + r1.g * 0.45);
    float forca = corpo * (0.35 + 0.95 * fios) * (1.0 - sombra * 0.6);
    c += mix(uCorB[i], uCorA[i], smoothstep(0.05, 0.75, corpo + (r2.r - 0.5) * 0.6)) * forca;
    c += uCorA[i] * smoothstep(0.62, 0.0, length(p + (r1.gr - 0.5) * 0.7)) * 0.16 * (0.6 + det.x);
  }
  c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.34);
  finalColor = sair(c);
}
`

/** Cada estrela: x, y (casas do desenho), tamanho e brilho. O céu repete a cada `uMedida.x` casas, longe do que a tela alcança. */
export const VERTICE_DAS_ESTRELAS = `#version 300 es
precision highp float;
in vec4 aEstrela;
in vec3 aCor;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uTela;
uniform vec2 uCam;
uniform vec4 uLente;
uniform vec4 uMedida;
uniform vec4 uVida;
uniform vec3 uTinta;
out vec4 vCor;
out float vLado;
void main() {
  float P = uMedida.x;
  float zero = mix(9.0, 20.0, fract(aEstrela.w * 7.31)) * uLente.z;
  float px = uLente.x * uLente.y / (1.0 + uLente.x / zero);
  vec2 p = uTela * 0.5 + (mod(aEstrela.xy - uCam + P * 0.5, P) - P * 0.5) * px;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(p, 1.0)).xy, 0.0, 1.0);
  // O desfoque do painel abre a estrela e tira o brilho dela.
  float abre = 1.0 + uMedida.y * 0.5;
  float t = aEstrela.z * (0.82 + 0.55 * smoothstep(6.0, 50.0, uLente.x)) * abre * uLente.w;
  vLado = max(3.0, t * 7.0);
  gl_PointSize = vLado;
  // Só a estrela grande pisca, cada uma no seu tempo (de 5 a 7 s), e nunca apaga.
  float volta = fract(uVida.x / mix(5.0, 7.0, fract(aEstrela.w * 13.7)) + fract(aEstrela.x * 0.37 + aEstrela.y * 0.73));
  float pisca = 1.0 - 0.35 * min(1.0, uVida.y * 2.0) * step(1.3, aEstrela.z) * (0.5 + 0.5 * sin(6.2831853 * volta));
  vCor = vec4(aCor * uTinta * min(1.0, aEstrela.w) * pisca / (abre * abre), t);
}
`

export const PIXEL_DAS_ESTRELAS = `#version 300 es
precision highp float;
in vec4 vCor;
in float vLado;
out vec4 finalColor;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * vLado;
  float r = length(p), t = vCor.a;
  float miolo = 1.0 - smoothstep(t * 0.55 - 0.5, t * 0.55 + 0.6, r);
  float halo = exp(-r / (t * 0.95 + 0.2)) * 0.42 * smoothstep(0.9, 2.2, t);
  float pontas = t > 2.3 ? exp(-min(abs(p.x), abs(p.y)) * 1.9) * exp(-r / (t * 1.05)) * 0.55 : 0.0;
  float a = min(1.0, (miolo + halo + pontas) * smoothstep(0.5, 0.36, r / vLado));
  // Com opacidade própria, e não só somando: na cópia que pinta por trás do mapa a estrela entra antes do céu.
  float forca = max(max(vCor.r, vCor.g), vCor.b);
  finalColor = vec4(vCor.rgb * a, a * forca);
}
`

/** x, y, tamanho, brilho, r, g, b. */
export const NUMEROS_POR_ESTRELA = 7

const TINTAS = [[1, 1, 1], [0.83, 0.9, 1], [1, 0.92, 0.8], [0.74, 0.84, 1], [1, 0.82, 0.68]] as const

/** O sorteio com peso: a faixa da galáxia junta mais, os tamanhos são bem diferentes e nada forma grade. */
export function sortearEstrelas(P: number, quantas: number): Float32Array {
  const r = sorteio(311)
  const v = new Float32Array(quantas * NUMEROS_POR_ESTRELA)
  const [fx, fy, inclina, larga] = FAIXA
  let i = 0
  while (i < quantas) {
    const x = (r() - 0.5) * P
    const y = (r() - 0.5) * P
    const d = (-(x - fx) * Math.sin(inclina) + (y - fy) * Math.cos(inclina)) / (larga * 1.25)
    if (r() > 0.16 + 0.84 * Math.exp(-d * d)) continue
    const sorte = r()
    const grande = sorte > 0.997 ? 3 + r() * 1.2 : sorte > 0.982 ? 2 + r() * 0.8 : sorte > 0.88 ? 1.3 + r() * 0.6 : 0.75 + r() * 0.55
    const cor = TINTAS[Math.floor(r() * r() * TINTAS.length)] ?? TINTAS[0]
    const brilho = grande > 1.9 ? 0.85 + r() * 0.15 : grande > 1.25 ? 0.5 + r() * 0.4 : 0.16 + r() * r() * 0.6
    v.set([x, y, grande, brilho, ...cor], i * NUMEROS_POR_ESTRELA)
    i += 1
  }
  return v
}

/** O céu e o escuro, da cor do mestre. */
export const coresDasEstrelas = (cor: string): readonly string[] => [noTom(cor, -0.015, -0.06), mistura(noTom(cor, -0.13, -0.05), '#05060d', 0.45)]

/** A cor do mestre puxa as nebulosas para o tom dela; o escuro é sempre dela. */
export function coresDasNebulosas(cor: string): { a: Float32Array; b: Float32Array } {
  const puxa = (h: string, forca: number) => fracoes(mistura(h, noTom(cor, 0.2, 0.05), 0.22)).map((c) => c * forca)
  return { a: Float32Array.from(NEBULOSAS.flatMap((n) => puxa(n.a, n.forca))), b: Float32Array.from(NEBULOSAS.flatMap((n) => puxa(n.b, n.forca))) }
}
