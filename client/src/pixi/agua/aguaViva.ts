import { BufferImageSource } from 'pixi.js'
import type { CampoComposto } from '../../lib/agua/campo'

/**
 * A ÁGUA VIVA no shader (31/12/2026): a cor funda, os veios de luz que andam e a beira torta do protótipo do relevo. As contas são as de lá,
 * em quadrados do MAPA, e não do rio: onde dois rios se juntam o desenho atravessa sem emenda.
 *
 * O `f6` só existe com alguma água viva na cena; sem nenhuma entra um pixel com tudo em zero, e o desenho sai o de sempre.
 */
let semViva: BufferImageSource | null = null

/** Sem `f6`: nenhuma água viva. Um pixel só, da página inteira (ninguém o destrói). */
function vazia(): BufferImageSource {
  semViva ??= new BufferImageSource({ resource: new Uint8Array(4), width: 1, height: 1, format: 'rgba8unorm', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha' })
  return semViva
}

/** A fonte do `uF6` deste campo. `propria` = é dele, e sai com ele. */
export function fonteDaViva(campo: CampoComposto | null, bytes: (dados: Uint8Array) => BufferImageSource): { readonly fonte: BufferImageSource; readonly propria: boolean } {
  return campo?.f6 === undefined ? { fonte: vazia(), propria: false } : { fonte: bytes(campo.f6), propria: true }
}

/** Precisa do `R` do shader da água. As medidas entram de 0 a 1; `q` em quadrados do mapa e `d` na distância da beira, em u. */
export const AGUA_VIVA_NO_SHADER = `// ---------- A ÁGUA VIVA (31/12/2026): funda, com veios de luz e a beira torta ----------

// O ruído do protótipo, de -0.5 a 0.5: o da textura é mais apertado no meio.
float ondinha(vec2 q) { return clamp((R(q).r - 0.5) * 1.7, -0.5, 0.5); }

// Quanto a beira entra e sai (u).
float beiraViva(vec2 q) { return ondinha(q * 1.3 + 3.0) * 14.4 + (R(q * 4.0).g - 0.5) * 5.0; }

// Do raso claro ao fundo escuro, na proporção da cor que o mestre escolheu. A água barrenta não esverdeia.
vec3 corViva(vec3 base, vec2 q, float d, float funda) {
  float fria = smoothstep(0.0, 0.15, max(base.g, base.b) - base.r);
  vec3 rasa = clamp(base * vec3(1.217, 1.1, 1.013), 0.0, 1.0);
  vec3 escura = base * mix(vec3(0.5), vec3(0.232, 0.65, 0.667), fria) * (1.0 - 1.2 * max(0.0, funda - 0.75));
  float onda = ondinha(vec2(q.x * 0.8 + ondinha(q * 0.4) * 2.0, q.y * 2.2)) + ondinha(vec2(q.x * 2.1, q.y * 5.0) + 5.0) * 0.5;
  return mix(rasa, escura, smoothstep(0.0, 68.0, d) * min(1.0, funda / 0.75)) + onda * vec3(0.063, 0.094, 0.078);
}

// A malha de luz do fundo: onde dois ruídos se anulam. O segundo anda para o outro lado, e a malha se refaz enquanto desce.
float malhaDeLuz(vec2 q, float t, float traco) {
  float n = ondinha(q * 0.9 + vec2(0.0, 6.0)) + ondinha(q * 2.2 + vec2(t * 0.06, -t * 0.045)) * 0.4;
  return 1.0 - smoothstep(0.0, 0.05 + traco, abs(n));
}

// Uma linha de luz que acompanha a margem, a 'onde' quadrados dela, com falhas.
float linhaDaMargem(vec2 q, float dq, float onde, float larga, float traco, float t) {
  float falha = clamp(0.55 + ondinha(q * 0.9 + vec2(onde * 20.0 + t * 0.05, -t * 0.03)) * 1.6, 0.0, 1.0);
  return (1.0 - smoothstep(larga * 0.4, larga + traco, abs(dq - onde - ondinha(q * 0.7 + 1.0) * 0.16 - sin(t * 0.8 + q.x + q.y) * 0.015))) * falha;
}

// Os veios: a malha desce com a corrente (dois tempos que se trocam, sem esticar) e a margem ganha duas linhas.
float veiosDeLuz(vec2 q, float d, vec2 rumo, float vel, float t, float uPx) {
  float traco = uPx / 40.0;
  float ciclo = 4.4;
  float pa = fract(t / ciclo), pb = fract(pa + 0.5);
  vec2 leva = rumo * mix(0.12, 0.95, vel) * ciclo;
  float troca = abs(2.0 * pa - 1.0);
  float malha = mix(malhaDeLuz(q - leva * (pa - 0.5), t, traco), malhaDeLuz(q - leva * (pb - 0.5) + 3.7, t, traco), troca);
  float dq = d / 40.0;
  // De muito longe a malha fica menor que o pixel: some, sem chuvisco.
  float longe = 1.0 - smoothstep(0.24, 0.6, traco);
  return max(max(linhaDaMargem(q, dq, 0.12, 0.05, traco, t) * 0.8, linhaDaMargem(q, dq, 0.52, 0.035, traco, t) * 0.45), malha * 0.46 * smoothstep(0.05, 0.4, dq)) * longe;
}

`
