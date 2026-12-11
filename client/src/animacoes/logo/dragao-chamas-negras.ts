import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { easeInOutSine, easeOutCubic, span } from '../../transicoes/curvas'

/**
 * Dragão em chamas negras: a logo do RPG (cabeça de dragão tribal, desenho
 * próprio) surgindo num cenário escuro arroxeado e incendiando em chamas
 * negras com borda violeta (pedido de 04/11/2026). Protótipo em
 * docs/design/logo-dragao-chamas-negras/; a logo parada (SVG e PNG) sai deste
 * mesmo desenho por docs/design/logo-dragao/desenhar.cjs.
 *
 * Linha do tempo: a logo surge do escuro com o contorno aceso (0 a 0,8 s);
 * brasas violeta acendem no pé, bigodes e focinho (0,8 a 1,6 s); as chamas
 * negras sobem de baixo para cima (1,6 a 3,2 s); a logo inteira arde, com
 * distorção de calor (3,2 a 4,5 s); dali em diante, loop sem emenda de 4 s.
 *
 * Loop: todo ruído e toda fagulha andam pela fase `t / período`. O ruído das
 * chamas se repete na vertical a cada PERIODO células e rola um número inteiro
 * de períodos por volta; o da névoa gira o domínio num círculo; cada fagulha
 * vive um ciclo que divide o período. Todas as rampas acabam até
 * `loopInicio`, então `atualizar(loopInicio)` e `atualizar(loopInicio +
 * loopPeriodo)` dão o mesmo quadro, e depois disso segue em loop para sempre.
 *
 * Chama negra só lê contra luz: há contraluz violeta atrás da silhueta (o halo
 * é a própria logo borrada) e a borda das línguas é emissiva. O miolo é preto
 * puro, mais escuro que o fundo. Tudo em `ShaderMaterial` sem conversão de cor
 * na saída, como as outras cenas do pacote; a logo é pintada em canvas por
 * `Path2D` na hora, nunca imagem.
 */

/** Roteiro em segundos. `loopInicio` e `loopPeriodo` são os do .json (o teste confere). */
export const ROTEIRO_DO_DRAGAO = {
  cortinaFim: 0.3,
  surgeInicio: 0.05,
  surgeFim: 0.8,
  brasaInicio: 0.8,
  brasaFim: 1.6,
  chamaInicio: 1.6,
  chamaFim: 3.2,
  ardeFim: 4.5,
  loopInicio: 4.5,
  loopPeriodo: 4,
} as const

export interface EstadoDoDragao {
  /** Cortina preta do motor: 1 no começo, 0 com a cena à vista. */
  fade: number
  /** Fase do loop, 0 a 1. Parada em 0 com movimento reduzido. */
  fase: number
  /** A logo saindo do escuro. */
  aceso: number
  /** Contorno violeta aceso. */
  contorno: number
  /** Brasas no pé da logo. */
  brasa: number
  /** Altura da frente das chamas negras: 0 = pé da logo, 1 = topo dos chifres. */
  frente: number
  /** Força e altura das línguas de chama. */
  ardor: number
  /** Distorção de calor. */
  calor: number
  /** Contraluz violeta atrás da silhueta. */
  halo: number
  fagulhas: number
  /** Só no movimento reduzido: a logo escurece no lugar, sem chama subindo. */
  carvao: number
  escala: number
}

export function faseDoLoop(t: number): number {
  const x = t / ROTEIRO_DO_DRAGAO.loopPeriodo
  return x - Math.floor(x)
}

/** O estado da cena em `t` (puro: o mesmo `t` dá sempre o mesmo estado). */
export function estadoDoDragao(t: number, reduzir: boolean): EstadoDoDragao {
  const R = ROTEIRO_DO_DRAGAO
  const tt = Math.max(0, t)
  const fase = reduzir ? 0 : faseDoLoop(tt)
  const subida = span(tt, R.chamaInicio, R.chamaFim)
  const aceso = easeOutCubic(span(tt, R.surgeInicio, R.surgeFim))
  const halo = 0.45 * aceso + 0.55 * easeInOutSine(span(tt, R.brasaInicio + 0.6, R.chamaFim))
  // Respiro do contraluz no mesmo período e na mesma fase do ronco: vale na virada de cada volta,
  // cheio no meio (parado no reduzido).
  const respiro = reduzir ? 1 : 1 - 0.1 * Math.cos(2 * Math.PI * faseDoLoop(tt - R.loopInicio))
  return {
    fade: 1 - easeOutCubic(span(tt, 0, R.cortinaFim)),
    fase,
    aceso,
    contorno: easeOutCubic(span(tt, 0.2, R.surgeFim)),
    brasa: easeInOutSine(span(tt, R.brasaInicio, R.brasaFim)),
    // Sobe sem parar: um pouco mais rápido no começo (o sopro da ignição) e firme até o topo.
    frente: reduzir ? 0 : 0.55 * subida + 0.45 * easeOutCubic(subida),
    ardor: reduzir ? 0 : 0.75 * easeOutCubic(span(tt, R.chamaInicio, R.chamaInicio + 0.25)) + 0.25 * easeInOutSine(span(tt, R.chamaInicio + 0.25, R.chamaFim)),
    calor: reduzir ? 0 : 0.35 * easeInOutSine(subida) + 0.65 * easeInOutSine(span(tt, R.chamaFim, R.ardeFim)),
    halo: halo * respiro,
    fagulhas: reduzir ? 0 : easeInOutSine(span(tt, R.brasaInicio + 0.1, R.chamaInicio + 0.6)),
    carvao: reduzir ? easeInOutSine(subida) : 0,
    escala: reduzir ? 1 : 0.94 + 0.06 * easeOutCubic(span(tt, 0, R.surgeFim)),
  }
}

// ── Desenho da logo ──────────────────────────────────────────────────────────
//
// Metade esquerda em unidades de 0 a 1024 (o eixo é x = 512), espelhada.
// Ponto `[x, y]` é liso; `[x, y, 1]` é quina (a tangente quebra ali). O
// contorno vira cúbicas por Catmull-Rom; os buracos (olhos, narinas, fendas,
// anéis, divisas) são subcaminhos lidos com a regra par-ímpar.

type Ponto = number[]

const EIXO = 512
/** viewBox do SVG: o desenho com folga em volta. */
export const VIEWBOX_DO_DRAGAO = '-40 -40 1104 1104'
/** Alto dos chifres e pé dos bigodes, em unidades do desenho. */
const Y_TOPO_DO_DESENHO = 24
const Y_PE_DO_DESENHO = 996
/** A ardósia da marca. */
export const COR_DO_DRAGAO = '#2f4654'

/** Catmull-Rom aberto pelos pontos de controle; n + 1 amostras, pontas incluídas. */
function amostrar(controle: Ponto[], n: number): Ponto[] {
  const seg = controle.length - 1
  const out: Ponto[] = []
  for (let k = 0; k <= n; k++) {
    const u = (k / n) * seg
    const i = Math.min(seg - 1, Math.floor(u))
    const t = u - i
    const p0 = controle[Math.max(0, i - 1)]
    const p1 = controle[i]
    const p2 = controle[i + 1]
    const p3 = controle[Math.min(seg, i + 2)]
    const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
  }
  return out
}

interface Traco {
  centro: Ponto[]
  esq: Ponto[]
  dir: Ponto[]
}

/** Traço que afina ao longo de uma linha central (chifre, bigode). */
function traco(controle: Ponto[], n: number, largura: (s: number) => number): Traco {
  const centro = amostrar(controle, n)
  const esq: Ponto[] = []
  const dir: Ponto[] = []
  for (let k = 0; k <= n; k++) {
    const a = centro[Math.max(0, k - 1)]
    const b = centro[Math.min(n, k + 1)]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const L = Math.hypot(dx, dy) || 1
    const w = largura(k / n) / 2
    esq.push([centro[k][0] + (dy / L) * w, centro[k][1] - (dx / L) * w])
    dir.push([centro[k][0] - (dy / L) * w, centro[k][1] + (dx / L) * w])
  }
  return { centro, esq, dir }
}

/** Chifre: sai do alto da testa e abre em V, com um leve arco para fora. */
const CHIFRE = traco(
  [
    [470, 330],
    [446, 250],
    [404, 160],
    [356, 84],
    [318, 24],
  ],
  12,
  (s) => 50 * Math.pow(1 - s, 0.75) + 0.5,
)

/** Bigode: sai do focinho, desce e enrola para fora embaixo. */
const BIGODE = traco(
  [
    [404, 728],
    [352, 790],
    [326, 870],
    [306, 948],
    [262, 990],
    [218, 976],
    [206, 936],
  ],
  16,
  (s) => 32 * Math.pow(1 - s, 0.8) + 1,
)

interface Chama {
  cima: Ponto[]
  ponta: Ponto
  baixo: Ponto[]
  vale: Ponto
}

/** Juba: três línguas que saem e sobem, cada uma mais aberta e mais baixa que a anterior. */
const CHAMAS: Chama[] = [
  { cima: [[404, 346], [344, 334], [292, 306], [262, 262]], ponta: [262, 196], baixo: [[236, 244], [240, 296], [274, 340], [324, 372]], vale: [372, 394] },
  { cima: [[300, 404], [226, 396], [170, 366], [140, 316]], ponta: [148, 254], baixo: [[114, 302], [116, 364], [152, 420], [224, 462]], vale: [306, 486] },
  { cima: [[232, 506], [172, 512], [126, 494], [102, 452]], ponta: [106, 396], baixo: [[74, 446], [80, 512], [122, 562], [196, 594]], vale: [326, 610] },
]

const misturar = (a: Ponto, b: Ponto, f: number): Ponto => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
const quina = (p: Ponto): Ponto => [p[0], p[1], 1]
const liso = (p: Ponto): Ponto => [p[0], p[1]]

/** Fenda tribal no corpo de cada língua, entre as duas bordas. */
function fendaDaChama(ch: Chama): Ponto[] {
  const pares = [1, 2, 3].map((k) => [ch.cima[k], ch.baixo[4 - k]] as const)
  const ida = pares.map(([a, b]) => misturar(a, b, 0.3))
  const volta = pares.map(([a, b]) => misturar(a, b, 0.45)).reverse()
  const raiz = misturar(misturar(pares[0][0], pares[0][1], 0.5), misturar(ch.cima[0], ch.baixo[3], 0.5), 0.6)
  const fim = misturar(misturar(ch.cima[3], ch.baixo[0], 0.42), ch.ponta, 0.05)
  return [quina(raiz), ...ida.slice(1), quina(fim), ...volta.slice(0, -1)]
}

/** Anel do chifre: fenda arqueada atravessando a maior parte da largura, em `s` ao longo dele. */
function anelDoChifre(s: number, cobre: number, grossura: number): Ponto[] {
  const k = Math.round(s * (CHIFRE.centro.length - 1))
  const c = CHIFRE.centro[k]
  const antes = CHIFRE.centro[k - 1]
  const L = Math.hypot(c[0] - antes[0], c[1] - antes[1]) || 1
  const tx = ((c[0] - antes[0]) / L) * grossura
  const ty = ((c[1] - antes[1]) / L) * grossura
  return [quina(misturar(c, CHIFRE.esq[k], cobre)), [c[0] + tx * 0.9, c[1] + ty * 0.9], quina(misturar(c, CHIFRE.dir[k], cobre)), [c[0] - tx * 0.2, c[1] - ty * 0.2]]
}

/** Contorno da metade esquerda, da crista (no eixo) até o vão entre as narinas (no eixo). */
function contornoDaMetade(): Ponto[] {
  const pts: Ponto[] = [[EIXO, 232, 1], [500, 282]]
  // Chifre: sobe pelo lado de dentro, desce pelo de fora.
  pts.push(quina(CHIFRE.dir[0]))
  for (let k = 1; k < CHIFRE.dir.length - 1; k++) pts.push(liso(CHIFRE.dir[k]))
  pts.push(quina(CHIFRE.centro[CHIFRE.centro.length - 1]))
  for (let k = CHIFRE.esq.length - 2; k >= 1; k--) pts.push(liso(CHIFRE.esq[k]))
  pts.push(quina(CHIFRE.esq[0]))
  for (const ch of CHAMAS) pts.push(...ch.cima, quina(ch.ponta), ...ch.baixo, quina(ch.vale))
  // Espora da mandíbula, apontando para baixo e para fora.
  pts.push([282, 640], [246, 684], [234, 736, 1], [274, 708], [326, 690], [374, 696])
  // Bigode: desce pelo lado de fora, enrola, volta por dentro.
  pts.push(quina(BIGODE.dir[0]))
  for (let k = 1; k < BIGODE.dir.length - 1; k++) pts.push(liso(BIGODE.dir[k]))
  pts.push(quina(BIGODE.centro[BIGODE.centro.length - 1]))
  for (let k = BIGODE.esq.length - 2; k >= 1; k--) pts.push(liso(BIGODE.esq[k]))
  pts.push(quina(BIGODE.esq[0]))
  // Focinho comprido até o nariz arredondado.
  pts.push([418, 800], [416, 838], [404, 868], [410, 898], [434, 918], [470, 922], [498, 910], [EIXO, 898, 1])
  return pts
}

/** Olho amendoado e inclinado: canto de dentro baixo, de fora alto, pálpebra de cima reta e pesada. */
const OLHO: Ponto[] = [[468, 532, 1], [420, 500], [372, 470], [330, 444, 1], [356, 484], [398, 514], [440, 532]]
/** Pupila em fenda: ilha dentro do olho. */
const PUPILA: Ponto[] = [[401, 492, 1], [406, 503], [401, 514, 1], [396, 503]]
const NARINA: Ponto[] = [[494, 852, 1], [474, 842], [454, 852], [450, 872], [466, 884], [484, 874]]

function divisa(y: number, meia: number, alto: number, grossura: number): Ponto[] {
  return [
    [EIXO, y + alto, 1],
    [EIXO - meia, y, 1],
    [EIXO - meia + grossura * 0.9, y - grossura, 1],
    [EIXO, y + alto - grossura * 1.6, 1],
    [EIXO + meia - grossura * 0.9, y - grossura, 1],
    [EIXO + meia, y, 1],
  ]
}

const um = (v: number) => String(Math.round(v * 10) / 10)

/** Laço fechado -> subcaminho SVG (Catmull-Rom entre quinas; reta entre duas quinas). */
function laco(pontos: Ponto[]): string {
  const n = pontos.length
  const inicio = Math.max(0, pontos.findIndex((p) => p[2] === 1))
  const P = Array.from({ length: n }, (_, i) => pontos[(inicio + i) % n])
  const temQuina = P.some((p) => p[2] === 1)
  const em = (i: number) => P[((i % n) + n) % n]
  let d = `M${um(P[0][0])} ${um(P[0][1])}`
  for (let i = 0; i < n; i++) {
    const a = em(i)
    const b = em(i + 1)
    if (a[2] === 1 && b[2] === 1) {
      d += `L${um(b[0])} ${um(b[1])}`
      continue
    }
    const antes = a[2] === 1 && temQuina ? [2 * a[0] - b[0], 2 * a[1] - b[1]] : em(i - 1)
    const depois = b[2] === 1 && temQuina ? [2 * b[0] - a[0], 2 * b[1] - a[1]] : em(i + 2)
    const c1 = [a[0] + (b[0] - antes[0]) / 6, a[1] + (b[1] - antes[1]) / 6]
    const c2 = [b[0] - (depois[0] - a[0]) / 6, b[1] - (depois[1] - a[1]) / 6]
    d += `C${um(c1[0])} ${um(c1[1])} ${um(c2[0])} ${um(c2[1])} ${um(b[0])} ${um(b[1])}`
  }
  return d + 'Z'
}

const espelhar = (p: Ponto): Ponto => (p[2] === 1 ? [2 * EIXO - p[0], p[1], 1] : [2 * EIXO - p[0], p[1]])
/** O laço e o espelho dele. */
const parDeLacos = (b: Ponto[]) => laco(b) + laco(b.map(espelhar).reverse())

/** A logo inteira num `d` de SVG (uma cor, regra par-ímpar). */
export function caminhoDoDragao(): string {
  const metade = contornoDaMetade()
  const contorno = [...metade, ...metade.slice(1, -1).reverse().map(espelhar)]
  const buracos = [OLHO, PUPILA, NARINA, ...CHAMAS.map(fendaDaChama), anelDoChifre(0.34, 0.74, 13), anelDoChifre(0.52, 0.72, 11), anelDoChifre(0.68, 0.7, 9)]
  const doEixo = [[[EIXO, 366, 1], [EIXO + 15, 404, 1], [EIXO, 446, 1], [EIXO - 15, 404, 1]], divisa(628, 44, 26, 9), divisa(688, 38, 22, 8), divisa(744, 32, 18, 7)]
  return laco(contorno) + buracos.map(parDeLacos).join('') + doEixo.map(laco).join('')
}

/** Olhos (sem a pupila) e narinas: onde a brasa acende por dentro. */
function caminhoDosBrilhos(): string {
  return [OLHO, PUPILA, NARINA].map(parDeLacos).join('')
}

// ── Medidas ──────────────────────────────────────────────────────────────────

const FOV = 34
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
/** Lado do quadro da logo (unidades do mundo); a logo ocupa ~2/3 dele e as chamas sobem no resto. */
const QUADRO = 4
/** Altura que precisa caber na tela (chamas acima dos chifres incluídas) e largura mínima. */
const VISTA_ALTURA = 3.7
const VISTA_LARGURA = 3.1
/** Centro da vista na altura do meio do quadro: a logo fica abaixo e as chamas sobem no céu de cima. */
const CENTRO_DA_VISTA_Y = 0

const MASCARA_PX = 1024
const CAMPO_PX = 256
/** Escala e deslocamento do desenho dentro do canvas da máscara. */
const DESENHO_ESCALA = 0.7
const DESENHO_X = EIXO - EIXO * DESENHO_ESCALA
const DESENHO_Y = 216
/** Onde a logo começa e acaba no uv do quadro (v sobe para cima). */
const BASE_V: readonly [number, number] = [1 - (DESENHO_Y + DESENHO_ESCALA * Y_PE_DO_DESENHO) / MASCARA_PX, 1 - (DESENHO_Y + DESENHO_ESCALA * Y_TOPO_DO_DESENHO) / MASCARA_PX]

const N_FAGULHAS = 72
const N_PONTOS_DE_FAGULHA = 64

const VIOLETA: readonly [number, number, number] = [0.55, 0.22, 1.0]
const MAGENTA: readonly [number, number, number] = [1.0, 0.25, 0.85]

/** Mesmo mapeamento do shader: progresso 0..1 -> altura da frente na logo, com folga nas pontas. */
const alturaDaFrente = (frente: number) => -0.06 + 1.16 * frente
const alturaNaLogo = (v: number) => (v - BASE_V[0]) / (BASE_V[1] - BASE_V[0])
function suavizar(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** 1 onde a chama já passou (abaixo da frente), como `queimado()` no shader. */
function queimadoEm(v: number, frente: number): number {
  const f = alturaDaFrente(frente)
  return suavizar(f + 0.035, f - 0.035, alturaNaLogo(v))
}

// ── Shaders ──────────────────────────────────────────────────────────────────

const VERTICE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const VERTICE_FUNDO = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const VERTICE_FAGULHA = /* glsl */ `
attribute vec3 cor;
varying vec2 vUv;
varying vec3 vCor;
void main() {
  vUv = uv;
  vCor = cor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const RUIDO = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}`

/**
 * Fundo: poço violeta atrás da logo, quase preto nas bordas, e névoa de ruído
 * fractal que rola: o domínio gira num círculo uma vez por volta, então o
 * loop fecha. Mais densa embaixo.
 */
const FRAG_FUNDO = /* glsl */ `
uniform float uFase;
uniform float uAceso;
uniform float uHalo;
uniform vec3 uPoco;
uniform vec3 uBorda;
uniform vec3 uNevoa;
varying vec2 vPos;
${RUIDO}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * ruido(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
void main() {
  float g = 6.2831853 * uFase;
  vec2 giro = vec2(cos(g), sin(g));
  vec2 giro2 = vec2(cos(2.0 * g + 1.3), sin(2.0 * g + 1.3));
  vec2 p = vPos * vec2(0.32, 0.42);
  vec2 q = vec2(fbm(p + 0.55 * giro), fbm(p + vec2(5.2, 1.3) - 0.45 * giro2));
  float n = fbm(p + 1.6 * q + 0.35 * giro2);
  float baixo = smoothstep(2.6, -2.4, vPos.y);
  float nevoa = smoothstep(0.36, 0.95, n) * (0.35 + 0.65 * baixo);
  float r = length(vPos / vec2(3.6, 2.7));
  float poco = exp(-r * r * 1.5);
  vec3 cor = mix(uBorda, uPoco * (0.55 + 0.45 * uHalo), poco);
  cor += uNevoa * nevoa * (0.5 + 0.5 * poco);
  cor *= uAceso;
  cor += (hash(floor(vPos * 90.0)) - 0.5) * 0.008;
  gl_FragColor = vec4(cor, 1.0);
}`

/**
 * A logo e as chamas negras, num quadro só, em alfa pré-multiplicado: o que é
 * preto cobre o fundo (alfa) e o que brilha soma (cor). Chamas: o campo suave
 * da logo, só onde a frente já passou, é amostrado em 8 pontos abaixo de cada
 * pixel (a língua sobe da borda) e cortado por ruído que rola para cima.
 */
const FRAG_LOGO = /* glsl */ `
uniform sampler2D uMascara;
uniform sampler2D uCampo;
uniform sampler2D uSubida;
uniform float uFase;
uniform float uAceso;
uniform float uContorno;
uniform float uBrasa;
uniform float uFrente;
uniform float uArdor;
uniform float uCalor;
uniform float uCarvao;
uniform float uHalo;
uniform vec2 uBase;
uniform vec3 uArdosia;
uniform vec3 uVioleta;
uniform vec3 uMagenta;
varying vec2 vUv;
${RUIDO}
// Período vertical do ruído, em células. Rolar um múltiplo inteiro dele volta ao mesmo quadro.
const float PERIODO = 4.0;
float ruidoY(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, per);
  float y1 = mod(i.y + 1.0, per);
  return mix(mix(hash(vec2(i.x, y0)), hash(vec2(i.x + 1.0, y0)), u.x), mix(hash(vec2(i.x, y1)), hash(vec2(i.x + 1.0, y1)), u.x), u.y);
}
// Cada oitava dobra a frequência e o período juntos: continua periódica no mesmo passo.
float fbmY(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  float per = PERIODO;
  for (int k = 0; k < 4; k++) {
    v += a * ruidoY(p, per);
    p = p * 2.0 + vec2(17.3, 0.0);
    per *= 2.0;
    a *= 0.5;
  }
  return v;
}
// Quanto o ruído rola numa volta: n períodos inteiros.
float rolar(float n) { return uFase * PERIODO * n; }
float alturaNaLogo(float v) { return (v - uBase.x) / (uBase.y - uBase.x); }
// A frente rasgada: sobe mais em uns pontos que em outros, e o rasgo anda.
float rasgo(vec2 p) {
  return (ruidoY(vec2(p.x * 10.0, p.y * 3.0 - rolar(1.0)), PERIODO) * 0.6 + ruidoY(vec2(p.x * 23.0 + 5.0, p.y * 7.0 - rolar(2.0)), PERIODO) * 0.4 - 0.5) * 0.14;
}
// O rasgo nasce e some suave nas pontas da subida (sem salto quando a frente para no topo).
float alturaDaFrente(vec2 p) { return -0.06 + 1.16 * uFrente + rasgo(p) * smoothstep(0.0, 0.08, uFrente) * smoothstep(1.0, 0.92, uFrente); }
float queimado(vec2 p) {
  float f = alturaDaFrente(p);
  return smoothstep(f + 0.035, f - 0.035, alturaNaLogo(p.y));
}
void main() {
  vec2 uv = vUv;

  // Calor: tremor fino que sobe depressa (4 períodos por volta).
  // Longe da logo e das chamas (nada no campo da subida nem no contraluz) não há o que tremer nem queimar.
  float vizinhanca = max(texture2D(uCampo, uv).g, max(texture2D(uSubida, uv).r, max(texture2D(uSubida, uv + vec2(0.03, 0.0)).r, texture2D(uSubida, uv - vec2(0.03, 0.0)).r)));
  vec2 tremor = vec2(0.0);
  if (uCalor > 0.001 && vizinhanca > 0.001) {
    float hx = fbmY(vec2(uv.x * 16.0, uv.y * 12.0 - rolar(4.0))) - 0.5;
    float hy = fbmY(vec2(uv.x * 16.0 + 31.7, uv.y * 12.0 - rolar(4.0))) - 0.5;
    tremor = vec2(hx, hy) * 0.007 * uCalor;
  }
  vec2 uvD = uv + tremor;

  float m = texture2D(uMascara, uvD).r;
  vec3 campo = texture2D(uCampo, uvD).rgb;
  float suave = campo.r;
  float h = alturaNaLogo(uvD.y);
  float q = max(queimado(uvD), uCarvao);

  // Chamas negras.
  float alfaChama = 0.0;
  vec3 luzChama = vec3(0.0);
  if (uArdor > 0.001 && vizinhanca > 0.001) {
    // Balanço de lado que cresce com a altura acima da silhueta (a ponta da língua dança mais).
    float balanco = fbmY(vec2(uv.x * 3.0 + 11.0, uv.y * 3.0 - rolar(1.0))) - 0.5;
    float alto = 1.0 - texture2D(uSubida, uvD).r;
    float tremeLado = fbmY(vec2(uv.x * 9.0 + 3.0, uv.y * 7.0 - rolar(3.0))) - 0.5;
    vec2 uvC = uvD + vec2((balanco * (0.015 + 0.09 * alto) + tremeLado * 0.035) * uArdor, 0.0);
    // acc: 1 na silhueta queimada, caindo até 0 na altura máxima da chama acima dela.
    vec2 sub = texture2D(uSubida, uvC).rg;
    float acc = clamp(1.0 - (1.0 - sub.r) / uArdor, 0.0, 1.0) * queimado(vec2(uvC.x, sub.g));
    if (acc > 0.002) {
      // As línguas: o ruído que sobe decide até onde cada uma chega.
      float n = fbmY(vec2(uvC.x * 6.0, uvC.y * 4.0 - rolar(2.0)));
      float dens = acc - (0.05 + 0.62 * n);
      alfaChama = smoothstep(0.0, 0.05, dens) * 0.97;
      // Aura violeta curta por fora de cada língua (é ela que faz o preto ler) e um fio claro na borda.
      float aura = smoothstep(-0.2, 0.0, dens) * (1.0 - smoothstep(0.0, 0.04, dens));
      float fio = exp(-(dens / 0.02) * (dens / 0.02));
      vec3 cor = mix(uVioleta, uMagenta, clamp(acc * 0.9 - 0.25, 0.0, 0.6));
      luzChama = (cor * aura * aura * 1.1 + mix(uVioleta, vec3(1.0, 0.85, 1.0), 0.4) * fio * 0.8) * min(1.0, uArdor * 1.5);
    }
  }

  // Cada ruído abaixo só roda onde o efeito dele existe: a maior parte do quadro fica fora da silhueta.
  bool naSilhueta = m > 0.001;

  // Corpo: ardósia antes da chama, preto depois (com veias violeta fracas).
  float veia = naSilhueta && q > 0.001 ? smoothstep(0.66, 0.82, fbmY(vec2(uv.x * 22.0, uv.y * 22.0 - rolar(1.0)))) * 0.16 : 0.0;
  vec3 ardosia = uArdosia * (0.72 + 0.4 * h) * (0.3 + 0.7 * uAceso);
  vec3 corpo = mix(ardosia, uVioleta * veia, q);

  // Contorno: faixa por dentro da silhueta e um brilho curto por fora.
  float borda = m * (1.0 - smoothstep(0.5, 0.96, suave));
  float bordaFora = (1.0 - m) * smoothstep(0.08, 0.5, suave);
  float vivo = suave > 0.02 && q > 0.001 ? 0.75 + 0.5 * fbmY(vec2(uv.x * 9.0, uv.y * 9.0 - rolar(2.0))) : 1.0;
  vec3 corBorda = mix(uVioleta, mix(uVioleta, uMagenta, 0.25) * (1.15 + 0.4 * uArdor) * vivo, q);
  vec3 luzBorda = corBorda * (borda * 1.25 + bordaFora * 0.6) * uContorno * (1.0 - 0.3 * alfaChama);

  // A linha da frente: brasa viva atravessando a silhueta enquanto sobe.
  float dl = (h - alturaDaFrente(uvD)) / 0.03;
  float perto = m * exp(-dl * dl);
  float linha = perto > 0.001 ? perto * (0.5 + fbmY(vec2(uv.x * 12.0, uv.y * 4.0 - rolar(2.0)))) : 0.0;
  vec3 luzLinha = mix(uMagenta, vec3(1.0, 0.85, 1.0), 0.4) * linha * 1.6;

  // Brasas no pé: bigodes e focinho.
  float zona = smoothstep(0.46, 0.14, h);
  float pontos = naSilhueta && zona * uBrasa > 0.001 ? smoothstep(0.55, 0.8, fbmY(vec2(uv.x * 30.0, uv.y * 30.0 - rolar(1.0)))) : 0.0;
  vec3 luzBrasa = mix(uVioleta, uMagenta, pontos) * m * zona * uBrasa * (0.5 * (1.0 - 0.6 * suave) + 1.8 * pontos) * (1.0 - 0.6 * q);

  // Olhos e narinas acendem por dentro quando a chama passa.
  float olho = campo.b * (1.0 - m);
  vec3 luzOlho = mix(uVioleta * 0.45 * uContorno, uMagenta * 1.7, q) * olho;

  // Contraluz: a própria logo borrada, atrás de tudo.
  vec3 luzHalo = uVioleta * campo.g * 1.2 * uHalo;

  float alfaCorpo = m * uAceso;
  float alfa = alfaCorpo + alfaChama * (1.0 - alfaCorpo);
  vec3 cor = corpo * alfaCorpo * (1.0 - alfaChama);
  cor += luzHalo * (1.0 - alfa);
  cor += luzBorda + luzLinha + luzBrasa + luzChama + luzOlho;
  gl_FragColor = vec4(cor, alfa);
}`

/** Fagulha alongada: cauda que some, cabeça quente. */
const FRAG_FAGULHA = /* glsl */ `
varying vec2 vUv;
varying vec3 vCor;
void main() {
  float a = (vUv.y - 0.5) / 0.25;
  float atraves = exp(-a * a);
  float aoLongo = smoothstep(0.0, 1.0, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x) * 0.5);
  gl_FragColor = vec4(vCor * atraves * aoLongo, 1.0);
}`

// ── Pintura (canvas) ─────────────────────────────────────────────────────────

interface Descartavel {
  dispose: () => void
}

function tela(lado: number, vaiLer = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = lado
  canvas.height = lado
  const ctx = canvas.getContext('2d', { willReadFrequently: vaiLer })
  if (!ctx) throw new Error('canvas 2D indisponível')
  return [canvas, ctx]
}

/** Pinta `d` em branco sobre preto, no enquadramento do quadro da logo. */
function pintarDesenho(ctx: CanvasRenderingContext2D, lado: number, d: string) {
  const k = lado / MASCARA_PX
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, lado, lado)
  ctx.setTransform(DESENHO_ESCALA * k, 0, 0, DESENHO_ESCALA * k, DESENHO_X * k, DESENHO_Y * k)
  ctx.fillStyle = '#fff'
  ctx.fill(new Path2D(d), 'evenodd')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

/** Canal vermelho de um canvas pintado, 0..1. */
function lerCanal(ctx: CanvasRenderingContext2D, lado: number): Float32Array {
  const dados = ctx.getImageData(0, 0, lado, lado).data
  const out = new Float32Array(lado * lado)
  for (let i = 0; i < out.length; i++) out[i] = (dados[i * 4] ?? 0) / 255
  return out
}

/** Borrão de caixa separável, `passes` vezes (≈ gaussiano). */
function borrar(entrada: Float32Array, lado: number, raio: number, passes: number): Float32Array {
  let a = Float32Array.from(entrada)
  let b = new Float32Array(a.length)
  const janela = 2 * raio + 1
  for (let p = 0; p < passes; p++) {
    for (const horizontal of [true, false]) {
      for (let linha = 0; linha < lado; linha++) {
        let soma = 0
        const em = (i: number) => {
          const j = Math.min(lado - 1, Math.max(0, i))
          return horizontal ? a[linha * lado + j] : a[j * lado + linha]
        }
        for (let i = -raio; i <= raio; i++) soma += em(i)
        for (let i = 0; i < lado; i++) {
          const destino = horizontal ? linha * lado + i : i * lado + linha
          b[destino] = soma / janela
          soma += em(i + raio + 1) - em(i - raio)
        }
      }
      ;[a, b] = [b, a]
    }
  }
  return a
}

/** Altura máxima da chama acima da silhueta, em uv do quadro (com ardor 1). */
const ALTURA_DA_CHAMA_UV = 0.3

/** Textura RGBA de 256 px a partir de canais 0..1 do canvas (de cima para baixo); o DataTexture começa por baixo. */
function texturaDeCanais(THREE: ThreeModule, L: number, canais: [Float32Array, Float32Array, Float32Array]): Three.DataTexture {
  const dados = new Uint8Array(L * L * 4)
  for (let y = 0; y < L; y++) {
    const destino = (L - 1 - y) * L
    for (let x = 0; x < L; x++) {
      const i = y * L + x
      const o = (destino + x) * 4
      for (let c = 0; c < 3; c++) dados[o + c] = Math.round(Math.min(1, Math.max(0, canais[c][i])) * 255)
      dados[o + 3] = 255
    }
  }
  const textura = new THREE.DataTexture(dados, L, L, THREE.RGBAFormat)
  textura.magFilter = THREE.LinearFilter
  textura.minFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

/**
 * Campo da subida das chamas: para cada pixel, quão perto (1 a 0) está a
 * silhueta logo abaixo dele, até ALTURA_DA_CHAMA_UV, e a altura (v) desse
 * ponto da silhueta (para saber se a frente já passou por ele).
 */
function campoDaSubida(suave: Float32Array, L: number): [Float32Array, Float32Array] {
  const K = Math.round(ALTURA_DA_CHAMA_UV * L)
  const perto = new Float32Array(L * L)
  const fonteV = new Float32Array(L * L)
  for (let x = 0; x < L; x++) {
    for (let y = 0; y < L; y++) {
      let melhor = 0
      let de = y
      for (let k = 0; k <= K && y + k < L; k++) {
        const peso = 1 - k / K
        if (peso <= melhor) break
        const valor = suave[(y + k) * L + x] * peso
        if (valor > melhor) {
          melhor = valor
          de = y + k
        }
      }
      perto[y * L + x] = melhor
      fonteV[y * L + x] = 1 - (de + 0.5) / L
    }
  }
  return [borrar(perto, L, 2, 1), fonteV]
}

interface Campos {
  textura: Three.DataTexture
  subida: Three.DataTexture
  /** Pontos da borda de cima da silhueta (uv), de onde as fagulhas saem. */
  pontos: [number, number][]
}

/**
 * Campos da logo em 256 px, num RGBA: R = silhueta suave (contorno e fonte das
 * chamas), G = silhueta bem borrada (contraluz), B = olhos e narinas (brilho).
 */
function calcularCampos(THREE: ThreeModule, d: string, rnd: () => number): Campos {
  const L = CAMPO_PX
  const [, g] = tela(L, true)
  pintarDesenho(g, L, d)
  const mascara = lerCanal(g, L)
  pintarDesenho(g, L, caminhoDosBrilhos())
  const brilhos = borrar(lerCanal(g, L), L, 1, 1)
  const suave = borrar(mascara, L, 2, 2)
  const halo = borrar(mascara, L, 16, 3)
  for (let i = 0; i < halo.length; i++) halo[i] *= 1.6
  const textura = texturaDeCanais(THREE, L, [suave, halo, brilhos])
  const [perto, fonteV] = campoDaSubida(suave, L)
  const subida = texturaDeCanais(THREE, L, [perto, fonteV, new Float32Array(L * L)])

  // Borda de cima: pixel dentro com o de 3 px acima fora.
  const borda: [number, number][] = []
  for (let y = 3; y < L; y++) {
    for (let x = 0; x < L; x++) {
      if (mascara[y * L + x] > 0.5 && mascara[(y - 3) * L + x] < 0.5) borda.push([(x + 0.5) / L, 1 - (y + 0.5) / L])
    }
  }
  const pontos: [number, number][] = []
  for (let i = 0; i < N_PONTOS_DE_FAGULHA; i++) {
    if (borda.length > 0) pontos.push(borda[Math.floor(rnd() * borda.length)])
    else {
      // Sem leitura de pixel (teste sem canvas de verdade): espalha pela caixa da logo.
      const u = 0.5 + (rnd() * 2 - 1) * 0.3
      pontos.push([u, BASE_V[0] + rnd() * (BASE_V[1] - BASE_V[0])])
    }
  }
  return { textura, subida, pontos }
}

// ── Fagulhas ─────────────────────────────────────────────────────────────────

interface Fagulha {
  /** Quantos ciclos cabem num período do loop (inteiro: o loop fecha). */
  voltas: number
  fase: number
  ponto: number
  subida: number
  balanco: number
  ondas: number
  faseDoBalanco: number
  largura: number
}

interface Particulas {
  malha: Three.Mesh
  definir: (i: number, x: number, y: number, dx: number, dy: number, comprimento: number, largura: number, r: number, g: number, b: number) => void
  enviar: () => void
}

function criarParticulas(THREE: ThreeModule, n: number, z: number, guardar: <T extends Descartavel>(x: T) => T): Particulas {
  const pos = new Float32Array(n * 12)
  const cor = new Float32Array(n * 12)
  const uv = new Float32Array(n * 8)
  const indices: number[] = []
  for (let i = 0; i < n; i++) {
    uv.set([0, 0, 0, 1, 1, 1, 1, 0], i * 8)
    const v = i * 4
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3)
  }
  const geo = guardar(new THREE.BufferGeometry())
  const atributoPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)
  const atributoCor = new THREE.BufferAttribute(cor, 3).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', atributoPos)
  geo.setAttribute('cor', atributoCor)
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setIndex(indices)
  const mat = guardar(
    new THREE.ShaderMaterial({
      vertexShader: VERTICE_FAGULHA,
      fragmentShader: FRAG_FAGULHA,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  )
  const malha = new THREE.Mesh(geo, mat)
  malha.frustumCulled = false
  malha.renderOrder = 3
  return {
    malha,
    definir(i, x, y, dx, dy, comprimento, largura, r, g, b) {
      const tamanho = Math.hypot(dx, dy) || 1
      const ux = dx / tamanho
      const uy = dy / tamanho
      const nx = (-uy * largura) / 2
      const ny = (ux * largura) / 2
      const tx = x - ux * comprimento
      const ty = y - uy * comprimento
      pos.set([tx + nx, ty + ny, z, tx - nx, ty - ny, z, x - nx, y - ny, z, x + nx, y + ny, z], i * 12)
      for (let c = 0; c < 4; c++) cor.set([r, g, b], i * 12 + c * 3)
    },
    enviar() {
      atributoPos.needsUpdate = true
      atributoCor.needsUpdate = true
    },
  }
}

// ── Cena ─────────────────────────────────────────────────────────────────────

export function criarCenaDragaoChamasNegras(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const reduzir = opcoes.reduzirMovimento
  const R = ROTEIRO_DO_DRAGAO
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const vec3 = (c: readonly [number, number, number]) => new THREE.Vector3(c[0], c[1], c[2])

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 80)
  scene.add(camera)
  let distancia = VISTA_ALTURA / 2 / TAN_MEIO_FOV

  // Fundo opaco com o poço violeta e a névoa: vai primeiro, sem profundidade.
  const uFundo = {
    uFase: { value: 0 },
    uAceso: { value: 0 },
    uHalo: { value: 0 },
    uPoco: { value: new THREE.Vector3(0.16, 0.055, 0.3) },
    uBorda: { value: new THREE.Vector3(0.012, 0.006, 0.02) },
    uNevoa: { value: new THREE.Vector3(0.1, 0.035, 0.2) },
  }
  const fundo = new THREE.Mesh(
    guardar(new THREE.PlaneGeometry(80, 45)),
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE_FUNDO, fragmentShader: FRAG_FUNDO, uniforms: uFundo, depthWrite: false, depthTest: false })),
  )
  fundo.position.z = -3
  fundo.renderOrder = 0
  fundo.frustumCulled = false
  scene.add(fundo)

  // A logo: máscara nítida (1024) e campos (256), pintados agora a partir do desenho.
  const desenho = caminhoDoDragao()
  const [canvasDaMascara, g] = tela(MASCARA_PX)
  pintarDesenho(g, MASCARA_PX, desenho)
  const mascara = guardar(new THREE.CanvasTexture(canvasDaMascara))
  const campos = calcularCampos(THREE, desenho, semente(4049))
  guardar(campos.textura)
  guardar(campos.subida)

  const uLogo = {
    uMascara: { value: mascara },
    uCampo: { value: campos.textura },
    uSubida: { value: campos.subida },
    uFase: { value: 0 },
    uAceso: { value: 0 },
    uContorno: { value: 0 },
    uBrasa: { value: 0 },
    uFrente: { value: 0 },
    uArdor: { value: 0 },
    uCalor: { value: 0 },
    uCarvao: { value: 0 },
    uHalo: { value: 0 },
    uBase: { value: new THREE.Vector2(BASE_V[0], BASE_V[1]) },
    uArdosia: { value: new THREE.Vector3(0.184, 0.275, 0.329) },
    uVioleta: { value: vec3(VIOLETA) },
    uMagenta: { value: vec3(MAGENTA) },
  }
  const emblema = new THREE.Group()
  emblema.position.y = 0
  scene.add(emblema)
  const logo = new THREE.Mesh(
    guardar(new THREE.PlaneGeometry(QUADRO, QUADRO)),
    guardar(
      new THREE.ShaderMaterial({
        vertexShader: VERTICE,
        fragmentShader: FRAG_LOGO,
        uniforms: uLogo,
        transparent: true,
        premultipliedAlpha: true,
        blending: THREE.NormalBlending,
        depthWrite: false,
        depthTest: false,
      }),
    ),
  )
  logo.renderOrder = 2
  logo.frustumCulled = false
  emblema.add(logo)

  // Fagulhas que sobem da borda de cima da silhueta onde a chama já passou.
  const rnd = semente(1931)
  const fagulhas: Fagulha[] = Array.from({ length: N_FAGULHAS }, () => ({
    voltas: [1, 2, 2, 3][Math.floor(rnd() * 4)],
    fase: rnd(),
    ponto: Math.floor(rnd() * N_PONTOS_DE_FAGULHA),
    subida: QUADRO * (0.12 + 0.2 * rnd()),
    balanco: QUADRO * (0.008 + 0.02 * rnd()),
    ondas: 1 + Math.floor(rnd() * 2),
    faseDoBalanco: rnd(),
    largura: 0.022 + 0.018 * rnd(),
  }))
  const particulas = criarParticulas(THREE, N_FAGULHAS, 0.02, guardar)
  particulas.malha.visible = !reduzir
  emblema.add(particulas.malha)

  function atualizarFagulhas(t: number, e: ReturnType<typeof estadoDoDragao>) {
    const periodo = R.loopPeriodo
    for (let i = 0; i < N_FAGULHAS; i++) {
      const f = fagulhas[i]
      const x0 = (t * f.voltas) / periodo + f.fase
      const u = x0 - Math.floor(x0)
      // Cada ciclo dentro do período sai de outro ponto; o período inteiro se repete igual.
      const ciclo = Math.floor(x0) % f.voltas
      const [pu, pv] = campos.pontos[(f.ponto + ciclo * 17) % N_PONTOS_DE_FAGULHA]
      const noPe = suavizar(0.4, 0.12, alturaNaLogo(pv)) * e.brasa * 0.5
      const vista = Math.max(queimadoEm(pv, e.frente), noPe) * e.fagulhas
      const envelope = Math.pow(Math.sin(Math.PI * u), 1.3) * vista
      if (envelope <= 0.0005) {
        particulas.definir(i, 0, 0, 0, 1, 0, 0, 0, 0, 0)
        continue
      }
      const angulo = 2 * Math.PI * (f.ondas * u + f.faseDoBalanco)
      const x = (pu - 0.5) * QUADRO + f.balanco * Math.sin(angulo) * u
      const y = (pv - 0.5) * QUADRO + f.subida * (0.8 * u + 0.2 * u * u)
      const dx = f.balanco * (Math.sin(angulo) + u * 2 * Math.PI * f.ondas * Math.cos(angulo))
      const dy = f.subida * (0.8 + 0.4 * u)
      const quente = 1 - u
      const brilho = 2.2 * envelope
      particulas.definir(
        i,
        x,
        y,
        dx,
        dy,
        0.05 + 0.08 * quente,
        f.largura,
        (MAGENTA[0] * quente + VIOLETA[0] * u) * brilho,
        (MAGENTA[1] * quente + VIOLETA[1] * u) * brilho,
        (MAGENTA[2] * quente + VIOLETA[2] * u) * brilho,
      )
    }
    particulas.enviar()
  }

  function atualizar(t: number) {
    const e = estadoDoDragao(t, reduzir)
    uFundo.uFase.value = e.fase
    uFundo.uAceso.value = 0.25 + 0.75 * e.aceso
    uFundo.uHalo.value = e.halo
    uLogo.uFase.value = e.fase
    uLogo.uAceso.value = e.aceso
    uLogo.uContorno.value = e.contorno
    uLogo.uBrasa.value = e.brasa
    uLogo.uFrente.value = e.frente
    uLogo.uArdor.value = e.ardor
    uLogo.uCalor.value = e.calor
    uLogo.uCarvao.value = e.carvao
    uLogo.uHalo.value = e.halo
    emblema.scale.setScalar(e.escala)
    if (!reduzir) atualizarFagulhas(t, e)

    // Tranco curto da câmera na ignição; parado no resto do tempo.
    const desdeAIgnicao = t - R.chamaInicio
    const tranco = !reduzir && desdeAIgnicao >= 0 && desdeAIgnicao < 0.6 ? 0.025 * Math.exp(-desdeAIgnicao * 9) * Math.sin(desdeAIgnicao * 55) : 0
    camera.position.set(0, CENTRO_DA_VISTA_Y + tranco, distancia)
    return { fade: e.fade }
  }

  function ajustarTela(aspecto: number) {
    const a = Math.max(0.2, aspecto)
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, VISTA_LARGURA / 2 / (TAN_MEIO_FOV * a))
    camera.aspect = a
    camera.updateProjectionMatrix()
    camera.position.z = distancia
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, criarSom: (kit: KitDeSom) => criarSomDoDragao(kit, reduzir), descartar }
}

// ── Som (sintetizado) ────────────────────────────────────────────────────────

interface Saida {
  ctx: AudioContext
  seco: AudioNode
  sala: AudioNode
  ruido: (segundos: number) => AudioBuffer
}

function filtro(ctx: AudioContext, tipo: BiquadFilterType, frequencia: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = frequencia
  f.Q.value = q
  return f
}

/** Sala pequena de pedra (cauda curta) feita de ruído que cai, igual em toda volta. */
function respostaDaSala(ctx: AudioContext, segundos: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * segundos)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const rnd = semente(canal === 0 ? 13 : 17)
    const dados = buffer.getChannelData(canal)
    for (let i = 0; i < n; i++) dados[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 4)
  }
  return buffer
}

/** Quanto o ronco vive sem ser renovado, e quanto leva para soltar. */
const VIDA_DO_RONCO_S = 2
const SOLTA_DO_RONCO_S = 0.6
const NIVEL_ANTES_DA_CHAMA = 0.8
/** Corte do passa-baixa do ronco em repouso (Hz). */
const CORTE_DO_RONCO = 150
const NIVEL_ARDENDO = 1
/**
 * Vale do respiro, na virada de cada volta. Também é onde a primeira volta
 * começa (loopInicio = duração natural): se o motor fechar o som ali, como
 * faz numa transição, o corte cai no vale e não estala.
 */
const NIVEL_VALE = 0.03
/** Os estalos da subida param aqui: a cauda da sala some antes da virada da primeira volta. */
const ULTIMO_ESTALO_DA_SUBIDA = 3.9
const NIVEL_CHEIO = 1.15

/**
 * Ronco: ruído grave em loop e dois senos sub. Uma voz só, que vive enquanto a
 * cena chama `atualizar` (renovada a cada meio segundo); por isso não emenda
 * nada a cada volta e não estala. O loop entra como respiro: o ronco cresce e
 * volta no mesmo período das chamas.
 */
interface CurvaDoRonco {
  inicio: number
  nivel: number
  corte: number
  pontos: readonly [depois: number, nivel: number, corte: number][]
}

interface Ronco {
  corte: BiquadFilterNode
  expressao: GainNode
  vida: GainNode
  mudo: GainNode
  fontes: AudioScheduledSourceNode[]
  fim: number
  renovadoEm: number
  /** O que foi agendado na expressão e no corte (para a próxima moldagem partir dali). */
  curva: CurvaDoRonco
}

function criarRonco(s: Saida, agora: number, ataque: number, nivel: number): Ronco {
  const { ctx } = s
  const corte = filtro(ctx, 'lowpass', CORTE_DO_RONCO, 0.9)
  const expressao = ctx.createGain()
  expressao.gain.setValueAtTime(nivel, agora)
  const vida = ctx.createGain()
  const fim = agora + VIDA_DO_RONCO_S
  vida.gain.setValueAtTime(0.0001, agora)
  vida.gain.linearRampToValueAtTime(1, agora + ataque)
  vida.gain.setValueAtTime(1, fim)
  vida.gain.linearRampToValueAtTime(0.0001, fim + SOLTA_DO_RONCO_S)
  const mudo = ctx.createGain()
  corte.connect(expressao)
  expressao.connect(vida)
  vida.connect(mudo)
  mudo.connect(s.seco)
  const ruido = ctx.createBufferSource()
  ruido.buffer = s.ruido(2)
  ruido.loop = true
  const volumeDoRuido = ctx.createGain()
  volumeDoRuido.gain.value = 1.4
  ruido.connect(volumeDoRuido)
  volumeDoRuido.connect(corte)
  const fontes: AudioScheduledSourceNode[] = [ruido]
  for (const [frequencia, volume] of [
    [41, 0.2],
    [61.5, 0.09],
  ] as const) {
    const osc = ctx.createOscillator()
    osc.frequency.value = frequencia
    const v = ctx.createGain()
    v.gain.value = volume
    osc.connect(v)
    v.connect(corte)
    fontes.push(osc)
  }
  for (const fonte of fontes) {
    fonte.start(agora)
    fonte.stop(fim + SOLTA_DO_RONCO_S + 0.05)
  }
  return { corte, expressao, vida, mudo, fontes, fim, renovadoEm: agora, curva: { inicio: agora, nivel, corte: CORTE_DO_RONCO, pontos: [] } }
}

/** Empurra o fim do ronco para frente (só mexe em eventos futuros: não estala). */
function renovarRonco(r: Ronco, agora: number) {
  if (agora < r.renovadoEm + 0.5) return
  const fim = agora + VIDA_DO_RONCO_S
  r.vida.gain.cancelScheduledValues(r.fim)
  r.vida.gain.setValueAtTime(1, fim)
  r.vida.gain.linearRampToValueAtTime(0.0001, fim + SOLTA_DO_RONCO_S)
  for (const fonte of r.fontes) fonte.stop(fim + SOLTA_DO_RONCO_S + 0.05)
  r.fim = fim
  r.renovadoEm = agora
}

/** Cala o ronco em 0,15 s por um ganho que nunca foi automatizado (sem salto). */
function calarRonco(r: Ronco, agora: number) {
  r.mudo.gain.setValueAtTime(1, agora)
  r.mudo.gain.linearRampToValueAtTime(0.0001, agora + 0.15)
  for (const fonte of r.fontes) fonte.stop(agora + 0.2)
}

/** Onde a curva agendada do ronco está em `agora` (nível, corte): interpolação das mesmas rampas lineares. */
function valorDaCurva(c: CurvaDoRonco, agora: number): [number, number] {
  let t0 = c.inicio
  let n0 = c.nivel
  let c0 = c.corte
  for (const [depois, n, corte] of c.pontos) {
    const t1 = c.inicio + depois
    if (agora <= t1) {
      const f = t1 > t0 ? (agora - t0) / (t1 - t0) : 1
      return [n0 + (n - n0) * f, c0 + (corte - c0) * f]
    }
    t0 = t1
    n0 = n
    c0 = corte
  }
  return [n0, c0]
}

/**
 * Corta o que vem depois de `t` sem apagar a rampa que termina exatamente em `t`.
 * cancelScheduledValues(t) apagava essa rampa: no render offline o ronco ficava
 * parado e caía de uma vez (clique em 8,506 s, achado na gravação de 04/11/2026).
 */
function segurarEm(p: AudioParam, t: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t)
  else p.cancelScheduledValues(t)
}

/**
 * Molda o nível e o corte do ronco a partir de agora, partindo de onde a curva
 * anterior está (sem salto, mesmo se o som ligou no meio do loop).
 */
function moldarRonco(r: Ronco, agora: number, pontos: CurvaDoRonco['pontos']) {
  const [nivel, corte] = valorDaCurva(r.curva, agora)
  const g = r.expressao.gain
  const f = r.corte.frequency
  segurarEm(g, agora)
  segurarEm(f, agora)
  g.setValueAtTime(nivel, agora)
  f.setValueAtTime(corte, agora)
  for (const [depois, n, c] of pontos) {
    g.linearRampToValueAtTime(n, agora + depois)
    f.linearRampToValueAtTime(c, agora + depois)
  }
  r.curva = { inicio: agora, nivel, corte, pontos }
}

/** O sopro da ignição: ruído que varre para o agudo e um baque grave por baixo. */
function sopro(s: Saida, a: number, forca: number) {
  const { ctx } = s
  const banda = filtro(ctx, 'bandpass', 260, 0.9)
  banda.frequency.setValueAtTime(260, a)
  banda.frequency.exponentialRampToValueAtTime(2600, a + 0.55)
  banda.frequency.exponentialRampToValueAtTime(900, a + 1.3)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.5 * forca, a + 0.22)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 1.4)
  g.connect(s.seco)
  g.connect(s.sala)
  const ruido = ctx.createBufferSource()
  ruido.buffer = s.ruido(1.6)
  ruido.connect(banda)
  banda.connect(g)
  ruido.start(a)
  ruido.stop(a + 1.45)

  const baque = ctx.createOscillator()
  baque.frequency.setValueAtTime(74, a)
  baque.frequency.exponentialRampToValueAtTime(36, a + 0.6)
  const gb = ctx.createGain()
  gb.gain.setValueAtTime(0.0001, a)
  gb.gain.exponentialRampToValueAtTime(0.45 * forca, a + 0.03)
  gb.gain.exponentialRampToValueAtTime(0.0001, a + 0.75)
  baque.connect(gb)
  gb.connect(s.seco)
  baque.start(a)
  baque.stop(a + 0.8)
}

/** Brilho dos grãos de estalo, do mais surdo ao mais agudo. */
const BRILHOS_DO_ESTALO = [0.15, 0.45, 0.75, 1] as const

/**
 * Grãos de estalo sintetizados uma vez, em JS: ruído com passa-alta de um polo,
 * ataque linear de 3 ms e queda exponencial até -60 dB, terminando em zero.
 * Tocar um buffer pronto não precisa de automação nem de filtro novo por
 * estalo, então o começo e o fim são sempre os do grão (sem degrau, sem clique).
 */
function graosDeEstalo(ctx: AudioContext, rnd: () => number): AudioBuffer[] {
  const taxa = ctx.sampleRate
  return BRILHOS_DO_ESTALO.map((brilho) => {
    const queda = 0.012 + 0.03 * (1 - brilho)
    const n = Math.ceil((0.003 + queda * 1.5) * taxa)
    const buffer = ctx.createBuffer(1, n, taxa)
    const d = buffer.getChannelData(0)
    const k = Math.exp((-2 * Math.PI * (900 + 1800 * brilho)) / taxa)
    let anterior = 0
    let y = 0
    for (let i = 0; i < n; i++) {
      const x = rnd() * 2 - 1
      y = k * (y + x - anterior)
      anterior = x
      const t = i / taxa
      const envelope = t < 0.003 ? t / 0.003 : Math.exp(-((t - 0.003) / queda) * 6.9)
      // Os últimos 64 pontos descem a zero em reta.
      d[i] = y * envelope * Math.min(1, (n - 1 - i) / 64)
    }
    return buffer
  })
}

/** Estalo de brasa: um grão pronto, de um lado ou do outro. */
function estalo(s: Saida, a: number, grao: AudioBuffer, forca: number, pan: number) {
  const { ctx } = s
  const fonte = ctx.createBufferSource()
  fonte.buffer = grao
  const g = ctx.createGain()
  g.gain.value = forca
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  fonte.connect(g)
  g.connect(p)
  p.connect(s.seco)
  p.connect(s.sala)
  fonte.start(a)
}

interface Pista {
  nome: string
  quando: number
  tocar: (agora: number) => void
}

/** Pista que ficou para trás mais que isso (salto no tempo) é dada como tocada, sem tocar atrasada. */
const JANELA_DA_PISTA_S = 0.25

function criarSomDoDragao(kitDoMotor: KitDeSom, reduzir: boolean) {
  const { ctx } = kitDoMotor
  const R = ROTEIRO_DO_DRAGAO
  // Limitador na saída: o sopro, o baque e o ronco somam no mesmo instante.
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -8
  limitador.knee.value = 4
  limitador.ratio.value = 12
  limitador.attack.value = 0.002
  limitador.release.value = 0.2
  limitador.connect(kitDoMotor.destino)
  const mestre = ctx.createGain()
  mestre.gain.value = 0.5
  mestre.connect(limitador)
  const sala = ctx.createConvolver()
  sala.buffer = respostaDaSala(ctx, 1.1)
  const volta = ctx.createGain()
  volta.gain.value = 0.22
  sala.connect(volta)
  volta.connect(mestre)
  const s: Saida = { ctx, seco: mestre, sala, ruido: kitDoMotor.ruido }

  let ronco: Ronco | null = null
  const comRonco = (fazer: (r: Ronco, agora: number) => void) => (agora: number) => {
    if (ronco) fazer(ronco, agora)
  }

  // Estalos com semente: os da subida e os de cada volta (iguais em toda volta, o loop fecha também no som).
  const rnd = semente(613)
  const graos = graosDeEstalo(ctx, semente(977))
  const umEstalo = (nome: string, quando: number): Pista => {
    const forca = 0.07 + 0.16 * rnd()
    const pan = (rnd() * 2 - 1) * 0.65
    const grao = graos[Math.min(graos.length - 1, Math.floor(rnd() * graos.length))]
    return { nome, quando, tocar: (a) => estalo(s, a, grao, forca, pan) }
  }
  const estalosDaSubida = reduzir ? [] : Array.from({ length: 9 }, (_, i) => umEstalo(`estalo-subida-${i}`, R.chamaInicio + 0.15 + rnd() * (ULTIMO_ESTALO_DA_SUBIDA - R.chamaInicio - 0.15)))
  const estalosDaVolta = reduzir ? [] : Array.from({ length: 8 }, (_, i) => ({ desvio: ((i + rnd() * 0.85) / 8) * R.loopPeriodo, pista: umEstalo(`estalo-${i}`, 0) }))

  const iniciais: Pista[] = [
    {
      nome: 'ignicao',
      quando: R.chamaInicio,
      tocar: (a) => {
        sopro(s, a, reduzir ? 0.45 : 1)
        if (ronco)
          moldarRonco(ronco, a, [
            [0.25, 1.5, 260],
            [1.6, NIVEL_ARDENDO, 160],
            [R.loopInicio - R.chamaInicio, NIVEL_VALE, 130],
          ])
      },
    },
    ...estalosDaSubida,
  ]
  /** As pistas da volta `k` do loop (k = 0 começa em loopInicio). */
  const daVolta = (k: number): Pista[] => {
    const inicio = R.loopInicio + k * R.loopPeriodo
    const meio = R.loopPeriodo / 2
    return [
      {
        nome: `respiro-${k}`,
        quando: inicio,
        tocar: comRonco((r, a) =>
          moldarRonco(r, a, [
            [meio, NIVEL_CHEIO, 220],
            [R.loopPeriodo, NIVEL_VALE, 130],
          ]),
        ),
      },
      ...estalosDaVolta.map(({ desvio, pista }) => ({ ...pista, nome: `${pista.nome}-${k}`, quando: inicio + desvio })),
    ]
  }

  const tocadas = new Map<number, Set<string>>()
  function marcar(volta: number, nome: string): boolean {
    let conjunto = tocadas.get(volta)
    if (!conjunto) tocadas.set(volta, (conjunto = new Set()))
    if (conjunto.has(nome)) return false
    conjunto.add(nome)
    return true
  }

  return {
    atualizar(t: number) {
      const agora = ctx.currentTime
      if (!ronco || agora > ronco.fim) {
        const ardendo = t >= R.chamaInicio
        ronco = criarRonco(s, agora, ardendo ? 0.4 : 0.8, ardendo ? NIVEL_ARDENDO : NIVEL_ANTES_DA_CHAMA)
      } else renovarRonco(ronco, agora)

      const volta = t < R.loopInicio ? -1 : Math.floor((t - R.loopInicio) / R.loopPeriodo)
      const grupos: [number, Pista[]][] = [[-1, iniciais]]
      if (volta >= 0) {
        if (volta >= 1) grupos.push([volta - 1, daVolta(volta - 1)])
        grupos.push([volta, daVolta(volta)])
      }
      for (const chave of tocadas.keys()) if (chave >= 0 && chave < volta - 1) tocadas.delete(chave)
      for (const [chave, pistas] of grupos) {
        for (const pista of pistas) {
          if (pista.quando > t || !marcar(chave, pista.nome)) continue
          if (t - pista.quando <= JANELA_DA_PISTA_S) pista.tocar(agora)
        }
      }
    },
    reiniciar() {
      tocadas.clear()
      if (ronco) calarRonco(ronco, ctx.currentTime)
      ronco = null
    },
  }
}

const criar: CriarCena = criarCenaDragaoChamasNegras
export default criar
