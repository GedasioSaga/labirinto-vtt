import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, QuadroDaCena, ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { easeInOutSine, easeOutCubic, span } from '../../transicoes/curvas'

/**
 * Pistola e girassol: a quarta logo do RPG. A v1 (05/11/2026) pintava em
 * camadas (base, cor, detalhe) com varreduras retas; o usuário pediu "mais
 * fluido como um balde de tinta e pintura a óleo", "um balde de tinta sendo
 * jogado e a pintura se formando". Esta é a v2: óleo grosso e fluido, mesmo
 * tempo, sem paradas.
 *
 * Uma pistola roxa de dois canos (laca, ouro rosé e prata, com uma moldura de
 * filigrana em volta da fecharia) cruza com um girassol grande em X. O X surge
 * preto; uma lâmina de tinta (roxo, ouro e creme torcidos) voa de fora da tela
 * e bate atrás do cruzamento; a poça se espalha com dedos líquidos e, dali, a
 * cor sobe pelo emblema seguindo a forma de cada peça; a poça se acomoda nos
 * quatro anéis do alvo e a logo fica respirando em loop. Tudo SUAVE: sem
 * tremor, sem clarão, sem impact frame. Protótipo em docs/design/pistola-girassol/;
 * a logo parada sai deste mesmo desenho por docs/design/logo-pistola-girassol/desenhar.cjs.
 *
 * Como a pintura acontece sem trabalho por quadro: um MAPA DE TEMPO DE
 * CHEGADA (calculado uma vez) guarda, em cada pixel do X, o instante em que a
 * tinta chega ali. Ele sai de uma distância geodésica a partir do impacto,
 * dentro da silhueta, com um campo de fluxo por peça (ao longo dos canos, em
 * volta da fecharia, radial nas pétalas, ao longo da haste e das folhas) e
 * estrias de velocidade alongadas na direção da peça: a frente avança em
 * dedos, nunca em linha reta. Depois os tempos são reordenados (a ordem fica,
 * o ritmo muda) para a área pintada crescer numa curva lisa. O shader só
 * compara o mapa com o tempo: frente larga, tinta molhada misturando as cores
 * do balde, relevo de impasto com brilho que seca, detalhe 0,6 s depois.
 *
 * Linha do tempo (constantes em LINHA_DA_PISTOLA; as fases se emendam):
 *   0 a 0,6 s    o X preto surge do escuro (opacidade e escala 0,98 a 1), fio de luz roxa fria no contorno
 *   0,5 a 1,3    o balde: a lâmina de tinta voa em arco de baixo à esquerda até o centro, soltando gotas
 *   1,1 a 2,2    o impacto macio: a poça se espalha com dedos (freio viscoso) e os respingos pousam
 *   1,2 a 5,0    a pintura se forma a partir do impacto (o detalhe chega 0,6 s depois, até 5,6)
 *   3,8 a 6,6    a poça vira alvo: as cores se separam por raio e a borda alisa; sobra uma escorrida
 *   6,6 a 7,0    assenta (o brilho molhado seca), acorde suave
 *   7,0 a 10,0   respira em loop de 3 s: estado(7) = estado(10), e o som também fecha em 3 s
 */

type Par = [number, number]
type Janela = readonly [number, number]
type Matriz = readonly [number, number, number, number, number, number]
type Paradas = readonly (readonly [number, string])[]

const TAU = Math.PI * 2

// ── Linha do tempo ───────────────────────────────────────────────────────────

export const LINHA_DA_PISTOLA = {
  /** A cortina do app: 1 no começo, 0 daqui em diante (a entrada de verdade é o X surgindo). */
  cortinaFim: 0.25,
  /** O X preto termina de surgir. */
  surgeFim: 0.6,
  /** O arremesso: a lâmina sai de fora da tela e a cauda chega ao impacto no fim. */
  balde: [0.5, 1.3] as Janela,
  /** A cabeça da lâmina corre o arco nesta janela (bate no impacto no fim dela). */
  cabeca: [0.5, 1.1] as Janela,
  /** A cauda da lâmina corre o arco nesta janela (a lâmina some quando ela chega). */
  cauda: [0.62, 1.3] as Janela,
  /** A poça se espalha a partir do impacto (freio viscoso: depressa no começo, devagar no fim). */
  poca: [1.1, 2.2] as Janela,
  /** Os dedos da poça terminam de se formar aqui (a irregularidade é máxima neste instante). */
  dedos: 1.6,
  respingos: [1.1, 1.85] as Janela,
  /** A cor sobe pelo X: a área pintada de cada objeto segue a rampaSuave nesta janela. */
  pintura: { arma: [1.2, 4.6] as Janela, girassol: [1.25, 5.0] as Janela },
  /** O detalhe (filigrana, rosa, sementes, brilhos) chega este tanto depois da cor, na mesma onda. */
  atrasoDoDetalhe: 0.6,
  /** Corrente, pingente e borla: a tinta desce da argola (a cor; o detalhe vem atrasoDoDetalhe depois). */
  pecas: [2.5, 3.6] as Janela,
  /** A poça vira alvo: as cores se separam por raio e a borda ondulada alisa. */
  alvo: [3.8, 6.6] as Janela,
  escorrida: [5.4, 6.95] as Janela,
  /** O brilho molhado seca e o balanço chega ao cheio entre o fim do alvo e o começo do loop. */
  assenta: [6.6, 7.0] as Janela,
  balancoInicio: 5.0,
  respira: 7.0,
  periodo: 3.0,
  fim: 10.0,
} as const

/** Quanto a frente da tinta leva para passar por um pixel (s): larga e macia. */
const FRENTE_S = 0.34
/** O brilho molhado da tinta fresca some com esta constante de tempo (a tinta seca). */
const SECA_S = 0.85
/** Fração de cada ponta da rampaSuave em que a velocidade sobe ou desce (em cosseno). */
const RAMPA_BORDA = 0.25
const OMEGA = TAU / LINHA_DA_PISTOLA.periodo
/** Amplitudes do balanço (rad). Todas as oscilações têm período 3 s ou 1,5 s: dividem o loop. */
const AMPLITUDE = { petalas: 0.034, corrente: 0.05, pingente: 0.075, borla: 0.1, borla2: 0.03 } as const
const FASE = { corrente: 0.4, pingente: -0.55, borla: -1.15, borla2: 0.3 } as const
/** O brilho úmido do loop: no máximo isto no meio do período, 0 na emenda (7,0 e 10,0 s). */
const BRILHO_DO_LOOP = 0.75

export type NomeDoObjeto = 'arma' | 'girassol'
const OBJETOS: readonly NomeDoObjeto[] = ['arma', 'girassol']

// ── Geometria do emblema (unidades de desenho: 0 a 1024, y para baixo) ───────

export const LADO = 1024
/** Centro do alvo e cruzamento do X. */
export const CENTRO: Par = [512, 512]

/** A pistola é desenhada em unidades de arma (origem na mão, cano para a direita, y para cima), espelhada e girada: cano para cima à esquerda. */
const S_ARMA = 190
const ANGULO_DA_ARMA = Math.PI / 4
/** O ponto da arma que cai no centro do X (o eixo entre os canos, logo à frente da cinta de trás). */
const CRUZA_NA_ARMA: Par = [0.8, 0.42]
/** Onde os canos terminam (a boca) e o comprimento a mais em relação à pistola de batalha. */
const BOCA = 2.45
const MAIS = BOCA - 2.1
const COS_A = Math.cos(ANGULO_DA_ARMA)
const SEN_A = Math.sin(ANGULO_DA_ARMA)
function deslocDaArma(x: number, y: number): Par {
  const px = -S_ARMA * x
  const py = -S_ARMA * y
  return [px * COS_A - py * SEN_A, px * SEN_A + py * COS_A]
}
const ORIGEM_DA_ARMA: Par = (() => {
  const [dx, dy] = deslocDaArma(CRUZA_NA_ARMA[0], CRUZA_NA_ARMA[1])
  return [CENTRO[0] - dx, CENTRO[1] - dy]
})()
/** Unidades de arma para unidades de desenho. */
export function naArma(x: number, y: number): Par {
  const [dx, dy] = deslocDaArma(x, y)
  return [ORIGEM_DA_ARMA[0] + dx, ORIGEM_DA_ARMA[1] + dy]
}
/** Unidades de desenho para unidades de arma (o inverso de naArma). */
function daArma(X: number, Y: number): Par {
  const dx = X - ORIGEM_DA_ARMA[0]
  const dy = Y - ORIGEM_DA_ARMA[1]
  const px = dx * COS_A + dy * SEN_A
  const py = -dx * SEN_A + dy * COS_A
  return [-px / S_ARMA, -py / S_ARMA]
}
/** A transformação de canvas/SVG que leva as unidades de arma ao desenho. */
const MATRIZ_DA_ARMA: Matriz = [-S_ARMA * COS_A, -S_ARMA * SEN_A, S_ARMA * SEN_A, -S_ARMA * COS_A, ORIGEM_DA_ARMA[0], ORIGEM_DA_ARMA[1]]
/** Contorno fino de cada peça (unidades de arma). */
const ESPESSURA = 0.011

/** Ponto e direção da cúbica em `t`. */
function naCurva(p0: Par, p1: Par, p2: Par, p3: Par, t: number): [number, number, number] {
  const u = 1 - t
  const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
  const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
  return [x, y, Math.atan2(dy, dx)]
}

/** O guarda-mato (unidades de arma): a corrente pende do ponto mais baixo dele na tela. */
const GUARDA: readonly [Par, Par, Par, Par][] = [
  [
    [0.31, 0.07],
    [0.345, -0.1],
    [0.27, -0.29],
    [0.07, -0.295],
  ],
  [
    [0.07, -0.295],
    [-0.06, -0.298],
    [-0.16, -0.22],
    [-0.17, -0.1],
  ],
]
const PONTO_MAIS_BAIXO_DA_GUARDA: Par = (() => {
  let melhor: Par = GUARDA[0][3]
  let maiorY = Number.NEGATIVE_INFINITY
  for (const seg of GUARDA) {
    for (let i = 0; i <= 60; i++) {
      const [x, y] = naCurva(seg[0], seg[1], seg[2], seg[3], i / 60)
      const Y = naArma(x, y)[1]
      if (Y > maiorY) {
        maiorY = Y
        melhor = [x, y]
      }
    }
  }
  return melhor
})()
/** A argola (unidades de desenho): logo abaixo da guarda; a corrente pende da base dela. */
const RAIO_DA_ARGOLA = 5
const CENTRO_DA_ARGOLA: Par = (() => {
  const [x, y] = naArma(PONTO_MAIS_BAIXO_DA_GUARDA[0], PONTO_MAIS_BAIXO_DA_GUARDA[1])
  return [x, y + 4.5]
})()
export const ANCORA_DA_CORRENTE: Par = [CENTRO_DA_ARGOLA[0], CENTRO_DA_ARGOLA[1] + RAIO_DA_ARGOLA]

export const ELOS = 7
const PASSO_DO_ELO = 11
export const COMPRIMENTO_DA_CORRENTE = ELOS * PASSO_DO_ELO
/** Do topo do pingente ao ponto onde a borla pendura. */
export const ALTURA_DO_PINGENTE = 30
export const ALTURA_DA_BORLA = 60

/** O girassol: cabeça grande em cima à direita, haste descendo para baixo à esquerda, por cima da arma. */
export const FLOR: Par = [742, 282]
export const RAIO_DO_MIOLO = 70
export const RAIO_DAS_PETALAS = 178
const HASTE: readonly [Par, Par, Par, Par] = [
  [262, 842],
  [352, 700],
  [540, 462],
  [690, 340],
]
/** Meia largura da haste no pé e no alto. */
const HASTE_PE = 12.5
const HASTE_ALTO = 9

interface Folha {
  /** Onde nasce na haste (parâmetro da cúbica). */
  t: number
  angulo: number
  comprimento: number
  meia: number
  curva: number
}
/** A primeira encosta no cano de cima (deitada ao longo dele); a segunda abre para a esquerda. */
const FOLHAS: readonly Folha[] = [
  { t: 0.7, angulo: Math.atan2(-0.69, -0.72), comprimento: 150, meia: 29, curva: -0.1 },
  { t: 0.3, angulo: Math.atan2(-0.2, -0.93), comprimento: 132, meia: 28, curva: 0.16 },
]
function baseDaFolha(f: Folha): Par {
  const [x, y] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], f.t)
  return [x + Math.cos(f.angulo) * 8, y + Math.sin(f.angulo) * 8]
}
function pontaDaFolha(f: Folha): Par {
  const [x, y] = baseDaFolha(f)
  return [x + Math.cos(f.angulo) * f.comprimento, y + Math.sin(f.angulo) * f.comprimento]
}

interface Petala {
  volta: 0 | 1 | 2
  angulo: number
  r0: number
  r1: number
  meia: number
  curva: number
  /** -1 (mais escura e laranja) a 1 (mais clara e amarela). */
  tom: number
}
/** Três voltas de pétalas pontudas: a de trás mais longa e escura, a da frente curta e clara. */
const PETALAS: readonly Petala[] = (() => {
  const rnd = semente(5211)
  const lista: Petala[] = []
  const voltas = [
    { n: 20, r1: RAIO_DAS_PETALAS, meia: 17, desvio: 0 },
    { n: 20, r1: 166, meia: 16, desvio: Math.PI / 20 },
    { n: 16, r1: 140, meia: 14.5, desvio: Math.PI / 16 + 0.05 },
  ]
  voltas.forEach((v, k) => {
    for (let i = 0; i < v.n; i++) {
      lista.push({
        volta: k as 0 | 1 | 2,
        angulo: v.desvio + (i * TAU) / v.n + (rnd() - 0.5) * 0.07,
        r0: RAIO_DO_MIOLO * 0.72,
        r1: v.r1 * (0.95 + rnd() * 0.08),
        meia: v.meia * (0.92 + rnd() * 0.16),
        curva: (rnd() - 0.5) * 0.24,
        tom: rnd() * 2 - 1,
      })
    }
  })
  return lista
})()

// ── Curvas (velocidade contínua: nada arranca nem para de estalo) ────────────

/**
 * Freio viscoso: sai do repouso depressa e freia devagar, como tinta grossa
 * que se espalha. f(u) = 1 - (1 - u)^n (1 + n u): f'(0) = f'(1) = 0 e o pico
 * da velocidade fica em u = 1/n.
 */
export function freioViscoso(u: number, n = 5): number {
  const x = Math.min(1, Math.max(0, u))
  return 1 - Math.pow(1 - x, n) * (1 + n * x)
}

/**
 * Rampa suave: velocidade constante no meio, com subida e descida em cosseno
 * (fração `borda` de cada ponta). É a curva da área pintada do X no tempo.
 */
export function rampaSuave(u: number, borda = RAMPA_BORDA): number {
  const x = Math.min(1, Math.max(0, u))
  if (x > 0.5) return 1 - rampaSuave(1 - x, borda)
  const c = 1 / (1 - borda)
  if (x < borda) return c * (x / 2 - (borda / (2 * Math.PI)) * Math.sin((Math.PI * x) / borda))
  return c * (borda / 2 + (x - borda))
}

/** O inverso da rampaSuave (por tabela e busca binária): de que fração do tempo sai a fração `r` da área. */
const TABELA_DA_RAMPA = (() => {
  const n = 4096
  const v = new Float64Array(n + 1)
  for (let i = 0; i <= n; i++) v[i] = rampaSuave(i / n)
  return v
})()
function inversoDaRampa(r: number): number {
  const v = TABELA_DA_RAMPA
  const n = v.length - 1
  let a = 0
  let b = n
  while (b - a > 1) {
    const m = (a + b) >> 1
    if (v[m] <= r) a = m
    else b = m
  }
  const k = v[b] > v[a] ? (r - v[a]) / (v[b] - v[a]) : 0
  return Math.min(1, Math.max(0, (a + Math.min(1, Math.max(0, k))) / n))
}

/** Onde a cabeça (ou uma gota atrasada) está no arco do balde: 0 = fora da tela, 1 = o impacto. Desacelera um pouco no ar. */
export function noArco(t: number, janela: Janela): number {
  const u = span(t, janela[0], janela[1])
  return u * (1.25 - 0.25 * u)
}

// ── O balde: a lâmina de tinta que voa até o impacto ─────────────────────────

/** Onde a cabeça da lâmina bate: atrás do cruzamento do X, um pouco abaixo do centro do alvo. */
export const IMPACTO: Par = [505, 535]
/** O arco do voo: um arco de círculo de fora da tela (embaixo à esquerda) até o impacto, subindo antes de cair. */
export const ARCO_DO_BALDE = (() => {
  const inicio: Par = [-560, 1580]
  const flecha = 260
  const cx = IMPACTO[0] - inicio[0]
  const cy = IMPACTO[1] - inicio[1]
  const corda = Math.hypot(cx, cy)
  const raio = (corda * corda) / 4 / (2 * flecha) + flecha / 2
  // O centro fica do lado de baixo à direita da corda: o arco passa por cima da reta.
  const nx = -cy / corda
  const ny = cx / corda
  const centro: Par = [(inicio[0] + IMPACTO[0]) / 2 + nx * (raio - flecha), (inicio[1] + IMPACTO[1]) / 2 + ny * (raio - flecha)]
  const anguloInicial = Math.atan2(inicio[1] - centro[1], inicio[0] - centro[0])
  const anguloFinal = Math.atan2(IMPACTO[1] - centro[1], IMPACTO[0] - centro[0])
  return { inicio, centro, raio, anguloInicial, varredura: anguloFinal - anguloInicial }
})()
/** Meia largura máxima da lâmina (unidades de desenho). */
export const LARGURA_DA_LAMINA = 50

export interface GotaDoBalde {
  /** Quanto a gota anda atrás da cabeça (s). */
  atraso: number
  lado: 1 | -1
  /** Quanto ela se afasta da borda da lâmina por segundo (unidades de desenho). */
  afasta: number
  raio: number
}
/** As gotas que se soltam da borda da lâmina (fixas: a mesma semente dá o mesmo voo). */
export const GOTAS_DO_BALDE: readonly GotaDoBalde[] = (() => {
  const rnd = semente(2718)
  return Array.from({ length: 16 }, (_, i): GotaDoBalde => ({
    atraso: 0.03 + 0.17 * rnd(),
    lado: i % 2 === 0 ? 1 : -1,
    afasta: 40 + 90 * rnd(),
    raio: 4 + 8 * rnd() * rnd(),
  }))
})()

// ── A poça e o alvo ──────────────────────────────────────────────────────────

export interface Anel {
  /** Raio de dentro e de fora da faixa (unidades de desenho, do centro do alvo). */
  dentro: number
  fora: number
  cor: string
}
/** Do centro para fora: roxo profundo, amarelo-ouro, creme e roxo. As faixas encostam: a poça vira os quatro anéis. */
export const ANEIS_DO_ALVO: readonly Anel[] = [
  { dentro: 0, fora: 132, cor: '#2e1245' },
  { dentro: 132, fora: 221, cor: '#d9a43c' },
  { dentro: 221, fora: 311, cor: '#ebdcb8' },
  { dentro: 311, fora: 402, cor: '#7c4ead' },
]
export const RAIO_DO_ALVO = ANEIS_DO_ALVO[ANEIS_DO_ALVO.length - 1].fora

export interface Dedo {
  /** Direção do dedo (rad, no desenho: 0 = direita, y para baixo). */
  angulo: number
  /** Quanto ele estica a borda (fração do raio da poça) e a meia largura angular (rad). */
  comprimento: number
  largura: number
}
/** Os dedos líquidos da poça: mais compridos para cima à direita, para onde a tinta vinha correndo. */
export const DEDOS_DA_POCA: readonly Dedo[] = (() => {
  const rnd = semente(8123)
  const direcao = Math.atan2(-0.62, 0.78)
  return Array.from({ length: 11 }, (_, i): Dedo => {
    const angulo = (i / 11) * TAU + (rnd() - 0.5) * 0.4
    const alinhado = 0.5 + 0.5 * Math.cos(angulo - direcao)
    return { angulo, comprimento: 0.035 + 0.1 * alinhado + 0.04 * rnd(), largura: 0.06 + 0.07 * rnd() }
  })
})()
/** A onda larga da borda (somada aos dedos, também some com a irregularidade). */
const ONDA_DA_BORDA = [
  [3, 1.1, 0.025],
  [5, 2.3, 0.018],
] as const
/** A borda da poça no ângulo `a` (rad), como fração do raio: 1 + irregularidade x (dedos + onda). O shader faz a mesma conta. */
export function bordaDaPoca(a: number, irregularidade: number): number {
  let s = 0
  for (const d of DEDOS_DA_POCA) {
    let dif = a - d.angulo
    dif -= TAU * Math.floor((dif + Math.PI) / TAU)
    s += d.comprimento * Math.exp(-((dif / d.largura) ** 2))
  }
  for (const [k, fase, amp] of ONDA_DA_BORDA) s += amp * Math.sin(k * a + fase)
  return 1 + irregularidade * s
}
/** O raio médio da poça: chega a 94% com o espalhamento e aos 100% do alvo quando as cores se separam. */
export function raioDaPoca(poca: number, alvo: number): number {
  return RAIO_DO_ALVO * (0.94 * poca + 0.06 * alvo)
}

export interface Respingo {
  /** Onde pousa (unidades de desenho), o raio e o quanto se alonga na direção do voo. */
  x: number
  y: number
  raio: number
  alonga: number
  angulo: number
  cor: number
  /** Sai do impacto e pousa (s). */
  sai: number
  pousa: number
}
/** Os respingos do impacto: voam da poça e pousam em volta do alvo. `cor` é o índice do anel. */
export const RESPINGOS: readonly Respingo[] = (() => {
  const rnd = semente(4242)
  const n = 16
  return Array.from({ length: n }, (_, i): Respingo => {
    const angulo = (i / n) * TAU + (rnd() - 0.5) * 0.35
    const longe = RAIO_DO_ALVO * (1.03 + rnd() * 0.1)
    const sai = LINHA_DA_PISTOLA.respingos[0] + rnd() * 0.08
    return {
      x: IMPACTO[0] + (CENTRO[0] - IMPACTO[0]) + Math.cos(angulo) * longe,
      y: IMPACTO[1] + (CENTRO[1] - IMPACTO[1]) + Math.sin(angulo) * longe,
      raio: 2.6 + rnd() * rnd() * 7,
      alonga: 1 + rnd() * 0.8,
      angulo,
      cor: (i * 3 + 1) % ANEIS_DO_ALVO.length,
      sai,
      pousa: Math.min(LINHA_DA_PISTOLA.respingos[1], sai + 0.3 + rnd() * 0.32),
    }
  })
})()

/** A escorrida: uma só, do anel de fora, descendo devagar pela gravidade. */
export const ESCORRIDA = (() => {
  const angulo = 1.98
  const raio = RAIO_DO_ALVO - 16
  return { x: CENTRO[0] + Math.cos(angulo) * raio, y0: CENTRO[1] + Math.sin(angulo) * raio, comprimento: 116, meia: 5, cor: ANEIS_DO_ALVO[3].cor }
})()

// ── Estado (puro) ────────────────────────────────────────────────────────────

export interface EstadoDaPistolaGirassol {
  /** Cortina do app: 1 só no começo, 0 da cortina em diante (a logo termina no próprio quadro, respirando). */
  fade: number
  /** O X saindo do escuro (opacidade 0 a 1). */
  aparece: number
  /** Escala do emblema (0,98 a 1 na entrada; 1 no movimento reduzido). */
  escala: number
  /** Posição do emblema no mundo: parado o tempo todo. */
  posicao: readonly [number, number]
  /** Força do fio de luz roxa fria no contorno (o shader apaga onde a tinta já chegou). */
  fio: number
  /** O arremesso (0 a 1, liso): entra na fração revelada. */
  balde: number
  /** A lâmina no arco: cabeça e cauda (0 = fora da tela, 1 = o impacto). Com a cauda em 1 a lâmina sumiu. */
  cabeca: number
  cauda: number
  /** O espalhamento da poça (0 a 1). No movimento reduzido é a opacidade dela. */
  poca: number
  /** O tamanho dos dedos da poça (0 a 1): máximo em 1,6 s, cai sem voltar até 0 em 6,6 s. */
  irregularidade: number
  /** Os respingos do impacto (fração do voo de todos, 0 a 1). */
  respingos: number
  /** Fração de cada objeto onde a tinta já chegou (a curva que o mapa de tempo segue). */
  pintura: Record<NomeDoObjeto, number>
  /** O mesmo para o detalhe, 0,6 s atrás. */
  detalhe: Record<NomeDoObjeto, number>
  /** Corrente, pingente e borla. */
  pecas: { cor: number; detalhe: number }
  /** A poça vira alvo: as cores se separam por raio (0 a 1). */
  alvo: number
  escorrida: number
  /** Quanto o brilho molhado ainda pode aparecer (seca entre 6,6 e 7,0 s). */
  molhado: number
  /** O brilho úmido do loop (0 nas emendas, máximo no meio do período). */
  brilho: number
  /** Para onde a luz do brilho do loop aponta (rad, periódico em 3 s). */
  luzDoBrilho: number
  /** Envelope do balanço (0 até 5 s, cheio de 7 s em diante). */
  balanco: number
  angulos: { petalas: number; corrente: number; pingente: number; borla: number }
  /** Fração revelada total: a média dos sete processos (balde, poça, respingos, cor, detalhe, alvo e escorrida). */
  revelado: number
}

const POSICAO_PARADA = [0, 0] as const
/** easeInOutSine(0) e 0 · seno negativo dão -0; a peça parada fica com rotação +0 (a mesma em qualquer ordem). */
const semMenosZero = (v: number) => (v === 0 ? 0 : v)

/** O estado da cena em `t` (puro: o mesmo `t` dá sempre o mesmo estado). */
export function estadoDaPistolaGirassol(t: number, reduzir: boolean): EstadoDaPistolaGirassol {
  const L = LINHA_DA_PISTOLA
  const tt = Math.max(0, t)
  const suave = (j: Janela, x = tt) => semMenosZero(easeInOutSine(span(x, j[0], j[1])))
  const surge = easeOutCubic(span(tt, 0, L.surgeFim))
  // A cor: no movimento reduzido o X inteiro esmaece junto (sem onda); senão cada objeto segue a rampa do mapa.
  const tudo: Janela = [L.pintura.arma[0], L.pintura.girassol[1]]
  const pintura = (x: number): Record<NomeDoObjeto, number> =>
    reduzir ? { arma: suave(tudo, x), girassol: suave(tudo, x) } : { arma: rampaSuave(span(x, L.pintura.arma[0], L.pintura.arma[1])), girassol: rampaSuave(span(x, L.pintura.girassol[0], L.pintura.girassol[1])) }
  const cor = pintura(tt)
  const detalhe = pintura(tt - L.atrasoDoDetalhe)
  const balde = reduzir ? 0 : suave(L.balde)
  const poca = reduzir ? suave(L.poca) : freioViscoso(span(tt, L.poca[0], L.poca[1]))
  const formacao = freioViscoso(span(tt, L.poca[0], L.dedos), 3)
  const relaxa = (1 - 0.2 * suave([L.dedos, L.alvo[0]])) * (1 - suave(L.alvo))
  const irregularidade = reduzir ? 0 : semMenosZero(formacao * relaxa)
  const respingos = reduzir ? suave(L.alvo) : RESPINGOS.reduce((soma, r) => soma + easeInOutSine(span(tt, r.sai, r.pousa)), 0) / RESPINGOS.length
  const alvo = suave(L.alvo)
  const escorrida = suave(L.escorrida)
  const balanco = reduzir ? 0 : semMenosZero(easeInOutSine(span(tt, L.balancoInicio, L.respira)))
  // Fase em [0, 3): sin(OMEGA · fase) é contínua e periódica em 3 s, e o número não cresce com t.
  const resto = ((tt % L.periodo) + L.periodo) % L.periodo
  const fase = resto * OMEGA
  // O brilho do loop: sen² da fração do período a partir de 7,0 s (0 com derivada 0 nas emendas).
  const doLoop = tt >= L.respira ? Math.sin((Math.PI * (((tt - L.respira) % L.periodo) + L.periodo)) / L.periodo) ** 2 : 0
  const brilho = reduzir ? 0 : semMenosZero(BRILHO_DO_LOOP * doLoop)
  const mediaCor = (cor.arma + cor.girassol) / 2
  const mediaDetalhe = (detalhe.arma + detalhe.girassol) / 2
  return {
    fade: 1 - easeOutCubic(span(tt, 0, L.cortinaFim)),
    aparece: surge,
    escala: reduzir ? 1 : 0.98 + 0.02 * surge,
    posicao: POSICAO_PARADA,
    fio: 0.85 * surge,
    balde,
    cabeca: reduzir ? 0 : noArco(tt, L.cabeca),
    cauda: reduzir ? 0 : noArco(tt, L.cauda),
    poca,
    irregularidade,
    respingos,
    pintura: cor,
    detalhe,
    pecas: reduzir ? { cor: mediaCor, detalhe: mediaDetalhe } : { cor: rampaSuave(span(tt, L.pecas[0], L.pecas[1])), detalhe: rampaSuave(span(tt - L.atrasoDoDetalhe, L.pecas[0], L.pecas[1])) },
    alvo,
    escorrida,
    molhado: reduzir ? 0 : 1 - suave(L.assenta),
    brilho,
    luzDoBrilho: fase,
    balanco,
    angulos: {
      petalas: semMenosZero(AMPLITUDE.petalas * balanco * Math.sin(fase)),
      corrente: semMenosZero(AMPLITUDE.corrente * balanco * Math.sin(fase + FASE.corrente)),
      pingente: semMenosZero(AMPLITUDE.pingente * balanco * Math.sin(fase + FASE.pingente)),
      borla: semMenosZero(balanco * (AMPLITUDE.borla * Math.sin(fase + FASE.borla) + AMPLITUDE.borla2 * Math.sin(2 * fase + FASE.borla2))),
    },
    revelado: (balde + poca + respingos + mediaCor + mediaDetalhe + alvo + escorrida) / 7,
  }
}

// ── Traço: um caminho que vira Path2D (canvas) e `d` (SVG) ───────────────────

const fmt = (v: number) => String(Math.round(v * 10000) / 10000)

export class Traco {
  private readonly partes: string[] = []
  private temPonto = false
  moveTo(x: number, y: number): this {
    this.partes.push(`M${fmt(x)} ${fmt(y)}`)
    this.temPonto = true
    return this
  }
  lineTo(x: number, y: number): this {
    if (!this.temPonto) return this.moveTo(x, y)
    this.partes.push(`L${fmt(x)} ${fmt(y)}`)
    return this
  }
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number): this {
    this.partes.push(`C${fmt(a)} ${fmt(b)} ${fmt(c)} ${fmt(d)} ${fmt(x)} ${fmt(y)}`)
    return this
  }
  quadraticCurveTo(a: number, b: number, x: number, y: number): this {
    this.partes.push(`Q${fmt(a)} ${fmt(b)} ${fmt(x)} ${fmt(y)}`)
    return this
  }
  closePath(): this {
    this.partes.push('Z')
    this.temPonto = false
    return this
  }
  /** Elipse (ou arco dela) de a0 a a1 (a1 > a0, sentido do relógio no canvas), em cúbicas de até 90 graus. */
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, a1: number): this {
    const varre = Math.min(TAU, a1 - a0)
    const n = Math.max(1, Math.ceil(varre / (Math.PI / 2) - 1e-9))
    const passo = varre / n
    const k = (4 / 3) * Math.tan(passo / 4)
    const cr = Math.cos(rot)
    const sr = Math.sin(rot)
    const P = (x: number, y: number): Par => [cx + x * rx * cr - y * ry * sr, cy + x * rx * sr + y * ry * cr]
    const [sx, sy] = P(Math.cos(a0), Math.sin(a0))
    if (this.temPonto) this.lineTo(sx, sy)
    else this.moveTo(sx, sy)
    for (let i = 0; i < n; i++) {
      const b0 = a0 + i * passo
      const b1 = b0 + passo
      const c1 = P(Math.cos(b0) - k * Math.sin(b0), Math.sin(b0) + k * Math.cos(b0))
      const c2 = P(Math.cos(b1) + k * Math.sin(b1), Math.sin(b1) - k * Math.cos(b1))
      const fim = P(Math.cos(b1), Math.sin(b1))
      this.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], fim[0], fim[1])
    }
    return this
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number): this {
    return this.ellipse(cx, cy, r, r, 0, a0, a1)
  }
  /** Polígono liso por pontos (quadráticas pelos pontos médios). */
  liso(pontos: readonly Par[], fechar = true): this {
    const n = pontos.length
    if (n < 3) return this
    const meio = (a: Par, b: Par): Par => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (fechar) {
      const m0 = meio(pontos[n - 1], pontos[0])
      this.moveTo(m0[0], m0[1])
      for (let i = 0; i < n; i++) {
        const m = meio(pontos[i], pontos[(i + 1) % n])
        this.quadraticCurveTo(pontos[i][0], pontos[i][1], m[0], m[1])
      }
      return this.closePath()
    }
    this.moveTo(pontos[0][0], pontos[0][1])
    for (let i = 1; i < n - 1; i++) {
      const m = meio(pontos[i], pontos[i + 1])
      this.quadraticCurveTo(pontos[i][0], pontos[i][1], m[0], m[1])
    }
    return this.lineTo(pontos[n - 1][0], pontos[n - 1][1])
  }
  get d(): string {
    return this.partes.join('')
  }
  p(): Path2D {
    return new Path2D(this.d)
  }
}

function retangulo(x0: number, y0: number, x1: number, y1: number, raio = 0): Traco {
  const r = Math.min(raio, (x1 - x0) / 2, (y1 - y0) / 2)
  return new Traco()
    .moveTo(x0 + r, y0)
    .lineTo(x1 - r, y0)
    .quadraticCurveTo(x1, y0, x1, y0 + r)
    .lineTo(x1, y1 - r)
    .quadraticCurveTo(x1, y1, x1 - r, y1)
    .lineTo(x0 + r, y1)
    .quadraticCurveTo(x0, y1, x0, y1 - r)
    .lineTo(x0, y0 + r)
    .quadraticCurveTo(x0, y0, x0 + r, y0)
    .closePath()
}
/** Um cano: afina de `r0` para `r1` até a boca, com os cantos da boca quebrados. */
function tubo(x0: number, x1: number, yc: number, r0: number, r1: number): Traco {
  const b = Math.min(0.012, r1 * 0.3)
  return new Traco()
    .moveTo(x0, yc + r0)
    .lineTo(x1 - b, yc + r1)
    .quadraticCurveTo(x1, yc + r1, x1, yc + r1 - b)
    .lineTo(x1, yc - r1 + b)
    .quadraticCurveTo(x1, yc - r1, x1 - b, yc - r1)
    .lineTo(x0, yc - r0)
    .closePath()
}
const circulo = (x: number, y: number, r: number) => new Traco().arc(x, y, r, 0, TAU).closePath()
const elipse = (x: number, y: number, rx: number, ry: number, rot = 0) => new Traco().ellipse(x, y, rx, ry, rot, 0, TAU).closePath()

// ── Formas (as mesmas na pintura, nas máscaras e no SVG) ─────────────────────

/** O cão no pino, como na pistola de batalha (unidades de arma), um pouco maior: é ele que diz "pederneira" na silhueta. */
const PINO_DO_CAO: Par = [-0.36, 0.5]
const ESCALA_DO_CAO = 1.05
const noCao = (x: number, y: number): Par => [PINO_DO_CAO[0] + (x - PINO_DO_CAO[0]) * ESCALA_DO_CAO, PINO_DO_CAO[1] + (y - PINO_DO_CAO[1]) * ESCALA_DO_CAO]
/** O filete de ouro rosé que sobe pelas costas do cabo até a fecharia (unidades de arma). */
const FILETE: readonly [Par, Par, Par, Par] = [
  [-1.0, -0.33],
  [-0.86, -0.22],
  [-0.72, -0.06],
  [-0.53, 0.15],
]
/** A placa de prata da fecharia (com a espiral gravada), embaixo do cão. */
const PLACA = { x: -0.2, y: 0.36, rx: 0.22, ry: 0.14 } as const
/** A moldura de filigrana de ouro rosé em volta da placa (mesmo centro). */
const MOLDURA = { rx: 0.262, ry: 0.178, largura: 0.03 } as const
/** Os dois canos (unidades de arma): o eixo de cada um e o raio na culatra e na boca. A fresta entre eles fica aberta. */
const CANOS = { cima: 0.52, baixo: 0.32, raio: [0.078, 0.074] } as const
/** A boca de cada cano: um anel de ouro rosé um pouco mais largo que o cano, que passa da ponta. */
function bocaDoCano(yc: number): Traco {
  const m = MAIS
  const r = CANOS.raio[1] + 0.018
  return new Traco()
    .moveTo(1.975 + m, yc + r - 0.016)
    .lineTo(2.07 + m, yc + r)
    .quadraticCurveTo(2.125 + m, yc + r, 2.125 + m, yc + r - 0.04)
    .lineTo(2.125 + m, yc - r + 0.04)
    .quadraticCurveTo(2.125 + m, yc - r, 2.07 + m, yc - r)
    .lineTo(1.975 + m, yc - r + 0.016)
    .closePath()
}

function formasDaArma() {
  const corpo = new Traco()
    .moveTo(0.53, 0.615)
    .bezierCurveTo(0.3, 0.665, -0.08, 0.675, -0.3, 0.655)
    .bezierCurveTo(-0.4, 0.648, -0.47, 0.62, -0.505, 0.56)
    .bezierCurveTo(-0.545, 0.48, -0.555, 0.35, -0.565, 0.22)
    .lineTo(-0.09, -0.005)
    .bezierCurveTo(0.1, 0.015, 0.3, 0.06, 0.42, 0.14)
    .bezierCurveTo(0.5, 0.19, 0.535, 0.23, 0.545, 0.26)
    .closePath()
  const m = MAIS
  const guarda = new Traco().moveTo(...GUARDA[0][0]).bezierCurveTo(...GUARDA[0][1], ...GUARDA[0][2], ...GUARDA[0][3]).bezierCurveTo(...GUARDA[1][1], ...GUARDA[1][2], ...GUARDA[1][3])
  const gatilho = new Traco()
    .moveTo(0.1, 0.02)
    .bezierCurveTo(0.14, -0.06, 0.11, -0.17, 0.03, -0.215)
    .bezierCurveTo(0.01, -0.225, -0.012, -0.215, -0.004, -0.2)
    .bezierCurveTo(0.05, -0.15, 0.06, -0.07, 0.035, 0.02)
    .closePath()
  // O cabo de pederneira: desce para trás uns 45 graus a partir da fecharia e alarga na soleira
  // (o cabo quase vertical da pistola de batalha lia como revólver moderno na silhueta).
  const cabo = new Traco()
    .moveTo(-0.06, 0.02)
    .bezierCurveTo(-0.24, -0.08, -0.49, -0.26, -0.68, -0.52)
    .lineTo(-0.74, -0.6)
    .bezierCurveTo(-0.82, -0.7, -0.98, -0.71, -1.08, -0.61)
    .bezierCurveTo(-1.16, -0.53, -1.18, -0.41, -1.12, -0.32)
    .bezierCurveTo(-0.92, -0.19, -0.77, 0.03, -0.574, 0.164)
    .lineTo(-0.5, 0.42)
    .lineTo(0.0, 0.2)
    .closePath()
  const caboDeDentro = new Traco()
    .moveTo(-0.14, -0.02)
    .bezierCurveTo(-0.27, -0.13, -0.46, -0.29, -0.64, -0.46)
    .lineTo(-0.99, -0.31)
    .bezierCurveTo(-0.86, -0.17, -0.72, 0.0, -0.6, 0.14)
    .closePath()
  const capa = new Traco()
    .moveTo(-0.69, -0.53)
    .lineTo(-0.75, -0.61)
    .bezierCurveTo(-0.83, -0.72, -0.99, -0.73, -1.09, -0.62)
    .bezierCurveTo(-1.18, -0.54, -1.19, -0.41, -1.13, -0.31)
    .lineTo(-1.06, -0.35)
    .bezierCurveTo(-1.1, -0.43, -1.08, -0.52, -1.02, -0.57)
    .bezierCurveTo(-0.94, -0.63, -0.82, -0.62, -0.75, -0.53)
    .closePath()
  const P = (x: number, y: number) => noCao(x, y)
  const cao = new Traco()
    .moveTo(...P(-0.33, 0.44))
    .lineTo(...P(-0.315, 0.6))
    .bezierCurveTo(...P(-0.315, 0.69), ...P(-0.37, 0.755), ...P(-0.455, 0.775))
    .bezierCurveTo(...P(-0.545, 0.795), ...P(-0.63, 0.765), ...P(-0.64, 0.71))
    .bezierCurveTo(...P(-0.648, 0.665), ...P(-0.61, 0.638), ...P(-0.575, 0.652))
    .bezierCurveTo(...P(-0.545, 0.664), ...P(-0.548, 0.7), ...P(-0.575, 0.703))
    .bezierCurveTo(...P(-0.53, 0.718), ...P(-0.47, 0.705), ...P(-0.435, 0.665))
    .bezierCurveTo(...P(-0.405, 0.63), ...P(-0.398, 0.58), ...P(-0.402, 0.52))
    .lineTo(...P(-0.41, 0.44))
    .closePath()
  const argola = daArma(CENTRO_DA_ARGOLA[0], CENTRO_DA_ARGOLA[1])
  // A crista de acanto: três folhas de ouro rosé que sobem do alto da fecharia e se curvam para trás (é ela que diz "ornada" já na silhueta).
  const crista = new Traco()
    .moveTo(0.44, 0.6)
    .bezierCurveTo(0.45, 0.66, 0.39, 0.73, 0.3, 0.748)
    .bezierCurveTo(0.33, 0.715, 0.28, 0.688, 0.235, 0.682)
    .bezierCurveTo(0.22, 0.735, 0.16, 0.788, 0.075, 0.8)
    .bezierCurveTo(0.115, 0.762, 0.06, 0.722, 0.018, 0.7)
    .bezierCurveTo(-0.01, 0.745, -0.07, 0.778, -0.145, 0.778)
    .quadraticCurveTo(-0.2, 0.776, -0.218, 0.742)
    .bezierCurveTo(-0.19, 0.752, -0.165, 0.73, -0.19, 0.645)
    .bezierCurveTo(0.0, 0.652, 0.28, 0.635, 0.44, 0.6)
    .closePath()
  // A voluta de trás: uma folha que sai das costas da fecharia, embaixo do cão, e enrola para baixo (longe da haste do girassol).
  const volutaDeTras = new Traco()
    .moveTo(-0.52, 0.4)
    .bezierCurveTo(-0.6, 0.43, -0.7, 0.45, -0.78, 0.41)
    .bezierCurveTo(-0.83, 0.38, -0.84, 0.31, -0.8, 0.28)
    .quadraticCurveTo(-0.76, 0.26, -0.74, 0.29)
    .bezierCurveTo(-0.765, 0.31, -0.76, 0.35, -0.72, 0.36)
    .bezierCurveTo(-0.66, 0.37, -0.6, 0.3, -0.56, 0.2)
    .lineTo(-0.53, 0.22)
    .closePath()
  return {
    corpo,
    crista,
    volutaDeTras,
    canoDeCima: tubo(0.5, BOCA, CANOS.cima, CANOS.raio[0], CANOS.raio[1]),
    canoDeBaixo: tubo(0.5, BOCA, CANOS.baixo, CANOS.raio[0], CANOS.raio[1]),
    bandaDeTras: retangulo(0.48, CANOS.baixo - 0.086, 0.625, CANOS.cima + 0.086, 0.02),
    bandaDoMeio: retangulo(1.27 + m / 2, CANOS.baixo - 0.084, 1.355 + m / 2, CANOS.cima + 0.084, 0.018),
    bocaDeCima: bocaDoCano(CANOS.cima),
    bocaDeBaixo: bocaDoCano(CANOS.baixo),
    guarda,
    gatilho,
    cabo,
    caboDeDentro,
    capa,
    cao,
    mira: circulo(1.92 + m, CANOS.cima + CANOS.raio[1] + 0.008, 0.017),
    placa: elipse(PLACA.x, PLACA.y, PLACA.rx, PLACA.ry),
    moldura: elipse(PLACA.x, PLACA.y, MOLDURA.rx, MOLDURA.ry),
    argola: circulo(argola[0], argola[1], RAIO_DA_ARGOLA / S_ARMA),
  }
}

/** A haste como polígono (unidades de desenho): afina do pé ao alto. */
function formaDaHaste(): Traco {
  const esquerda: Par[] = []
  const direita: Par[] = []
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    const [x, y, a] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], t)
    const w = HASTE_PE + (HASTE_ALTO - HASTE_PE) * t
    esquerda.push([x - Math.sin(a) * w, y + Math.cos(a) * w])
    direita.push([x + Math.sin(a) * w, y - Math.cos(a) * w])
  }
  const tr = new Traco().moveTo(esquerda[0][0], esquerda[0][1])
  for (const [x, y] of esquerda.slice(1)) tr.lineTo(x, y)
  for (const [x, y] of direita.reverse()) tr.lineTo(x, y)
  return tr.closePath()
}

/** A lâmina da folha de girassol: oval pontuda com a borda serrilhada (no referencial dela: x ao longo, y de lado). */
function pontosDaFolha(f: Folha): Par[] {
  const n = 18
  const meiaDe = (u: number) => f.meia * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.9) * (1 - 0.18 * u)
  const lado = (sinal: 1 | -1): Par[] => {
    const pts: Par[] = []
    for (let j = 1; j < n; j++) {
      const u = j / n
      const dente = j % 2 === 0 ? 1.07 : 0.97
      pts.push([u * f.comprimento + (j % 2 === 0 ? 2.5 : 0), sinal * meiaDe(u) * dente])
    }
    return pts
  }
  const cima = lado(1)
  const baixo = lado(-1).reverse()
  const pts: Par[] = [[0, 0], ...cima, [f.comprimento, 0], ...baixo]
  return pts.map(([x, y]) => [x, y + f.curva * f.comprimento * Math.pow(x / f.comprimento, 2)])
}
function formaDaFolha(f: Folha): Traco {
  const [bx, by] = baseDaFolha(f)
  const c = Math.cos(f.angulo)
  const s = Math.sin(f.angulo)
  const pts = pontosDaFolha(f).map(([x, y]): Par => [bx + x * c - y * s, by + x * s + y * c])
  return new Traco().liso(pts)
}
function formaDoPeciolo(f: Folha): Traco {
  const [x0, y0] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], f.t)
  const [bx, by] = baseDaFolha(f)
  const nx = -Math.sin(f.angulo) * 3.4
  const ny = Math.cos(f.angulo) * 3.4
  return new Traco()
    .moveTo(x0 + nx * 1.3, y0 + ny * 1.3)
    .lineTo(bx + nx, by + ny)
    .lineTo(bx - nx, by - ny)
    .lineTo(x0 - nx * 1.3, y0 - ny * 1.3)
    .closePath()
}

/** Pétala pontuda, no referencial dela (x do centro para fora). */
function formaDaPetala(p: Petala): Traco {
  const L = p.r1 - p.r0
  const w = p.meia
  const c = Math.cos(p.angulo)
  const s = Math.sin(p.angulo)
  const P = (x: number, y: number): Par => {
    const u = (x - p.r0) / L
    const yy = y + p.curva * L * u * u
    return [FLOR[0] + x * c - yy * s, FLOR[1] + x * s + yy * c]
  }
  const r0 = p.r0
  return new Traco()
    .moveTo(...P(r0, 0))
    .bezierCurveTo(...P(r0 + L * 0.22, w * 0.95), ...P(r0 + L * 0.58, w * 1.08), ...P(r0 + L * 0.84, w * 0.5))
    .quadraticCurveTo(...P(r0 + L * 0.95, w * 0.14), ...P(p.r1, 0))
    .quadraticCurveTo(...P(r0 + L * 0.95, -w * 0.12), ...P(r0 + L * 0.84, -w * 0.46))
    .bezierCurveTo(...P(r0 + L * 0.58, -w * 1.04), ...P(r0 + L * 0.22, -w * 0.9), ...P(r0, 0))
    .closePath()
}

/** Peças penduradas (unidades de desenho, origem no ponto de cima, y para baixo). */
function formasDaCorrente() {
  const elos: { forma: Traco; deFrente: boolean }[] = []
  for (let i = 0; i < ELOS; i++) {
    const y = (i + 0.5) * PASSO_DO_ELO
    if (i % 2 === 0) elos.push({ forma: elipse(0, y, 3.5, 6.4), deFrente: true })
    else elos.push({ forma: retangulo(-1.35, y - 6.8, 1.35, y + 6.8, 1.2), deFrente: false })
  }
  return elos
}
const ROSA_DO_PINGENTE = { y: 16.5, r: 11.5 } as const
function formasDoPingente() {
  const pts: Par[] = []
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU
    const r = ROSA_DO_PINGENTE.r * (0.9 + 0.1 * Math.cos(5 * a - 0.4))
    pts.push([Math.cos(a) * r, ROSA_DO_PINGENTE.y + Math.sin(a) * r])
  }
  const folha = (lado: 1 | -1) =>
    new Traco()
      .moveTo(lado * 3, 6)
      .bezierCurveTo(lado * 8, 2, lado * 13, 4, lado * 15, 9)
      .bezierCurveTo(lado * 11, 11, lado * 6, 10, lado * 3, 6)
      .closePath()
  return {
    capa: retangulo(-3.4, 0, 3.4, 5.5, 1.6),
    rosa: new Traco().liso(pts),
    folhas: [folha(-1), folha(1)],
    conta: circulo(0, ALTURA_DO_PINGENTE - 1.8, 2.2),
  }
}
function formasDaBorla() {
  const fios: Par[] = [
    [-4.4, 13],
    [-5.6, 26],
    [-7.2, 42],
    [-7.8, 56],
    [-5.5, 58.5],
    [-3, 57],
    [-0.6, 59.5],
    [2.2, 57.4],
    [4.8, 59],
    [7.6, 56.5],
    [7.1, 42],
    [5.5, 26],
    [4.4, 13],
  ]
  const corpo = new Traco().moveTo(fios[0][0], fios[0][1])
  for (const [x, y] of fios.slice(1)) corpo.lineTo(x, y)
  corpo.closePath()
  return {
    conta: circulo(0, 3.4, 3.4),
    capa: new Traco().moveTo(-3.4, 7).lineTo(3.4, 7).lineTo(4.8, 13.5).lineTo(-4.8, 13.5).closePath(),
    corpo,
  }
}

// ── Silhueta (máscaras e SVG) ────────────────────────────────────────────────

interface ParteDaSilhueta {
  d: string
  matriz: Matriz | null
  preencher: boolean
  /** Largura do contorno nas unidades da peça (0 = sem contorno). */
  contorno: number
  objeto: NomeDoObjeto | 'pecas'
  /** Pétala: no SVG, um anel fino em volta do miolo fica vazio (é ele que faz o girassol ler como flor em preto). */
  petala?: boolean
  /** Por onde a tinta corre nesta peça (o mapa de tempo segue): ao longo dos canos, em volta da fecharia, radial nas pétalas... */
  fluxo?: Fluxo
}

/** A direção (rad, no desenho) de um vetor dado em unidades de arma. */
function direcaoNoDesenho(dx: number, dy: number): number {
  const [x, y] = deslocDaArma(dx, dy)
  return Math.atan2(y, x)
}

const MATRIZ_IDENTIDADE: Matriz = [1, 0, 0, 1, 0, 0]
const transladar = (x: number, y: number): Matriz => [1, 0, 0, 1, x, y]

/** As peças penduradas em repouso (vertical, pela gravidade): onde fica o topo de cada uma. */
export const PECAS_EM_REPOUSO = {
  corrente: ANCORA_DA_CORRENTE,
  pingente: [ANCORA_DA_CORRENTE[0], ANCORA_DA_CORRENTE[1] + COMPRIMENTO_DA_CORRENTE] as Par,
  borla: [ANCORA_DA_CORRENTE[0], ANCORA_DA_CORRENTE[1] + COMPRIMENTO_DA_CORRENTE + ALTURA_DO_PINGENTE] as Par,
} as const

function partesDaSilhueta(): ParteDaSilhueta[] {
  const f = formasDaArma()
  // A tinta corre ao longo dos canos e do cabo, e dá a volta na fecharia e no guarda-mato.
  const canos: Fluxo = { tipo: 'eixo', angulo: direcaoNoDesenho(1, 0) }
  const cabo: Fluxo = { tipo: 'eixo', angulo: direcaoNoDesenho(-1.02, -0.63) }
  const fecharia: Fluxo = { tipo: 'volta', centro: naArma(PLACA.x, PLACA.y) }
  const guardaMato: Fluxo = { tipo: 'volta', centro: naArma(0.08, -0.12) }
  const argola: Fluxo = { tipo: 'volta', centro: CENTRO_DA_ARGOLA }
  const radial: Fluxo = { tipo: 'raio', centro: FLOR }
  const arma = (t: Traco, fluxo: Fluxo, contorno = ESPESSURA, preencher = true): ParteDaSilhueta => ({ d: t.d, matriz: MATRIZ_DA_ARMA, preencher, contorno, objeto: 'arma', fluxo })
  const flor = (t: Traco, fluxo: Fluxo, contorno = 1.6): ParteDaSilhueta => ({ d: t.d, matriz: null, preencher: true, contorno, objeto: 'girassol', fluxo })
  const peca = (t: Traco, onde: Par, contorno = 0.9, preencher = true): ParteDaSilhueta => ({ d: t.d, matriz: transladar(onde[0], onde[1]), preencher, contorno, objeto: 'pecas' })
  const daFolha = (fo: Folha): Fluxo => ({ tipo: 'eixo', angulo: fo.angulo })
  const partes: ParteDaSilhueta[] = [
    arma(f.cabo, cabo),
    arma(f.capa, cabo),
    arma(f.gatilho, guardaMato),
    arma(f.corpo, fecharia),
    arma(f.crista, fecharia),
    arma(f.volutaDeTras, fecharia),
    ...[f.bandaDeTras, f.canoDeBaixo, f.canoDeCima, f.bandaDoMeio, f.bocaDeBaixo, f.bocaDeCima, f.mira].map((t) => arma(t, canos)),
    arma(f.cao, fecharia),
    arma(f.guarda, guardaMato, 0.04 + 2 * ESPESSURA, false),
    arma(f.argola, argola, 0.012 + 2 * ESPESSURA, false),
    ...FOLHAS.map((fo) => flor(formaDoPeciolo(fo), daFolha(fo))),
    ...FOLHAS.map((fo) => flor(formaDaFolha(fo), daFolha(fo))),
    flor(formaDaHaste(), { tipo: 'haste' }),
    ...PETALAS.map((p): ParteDaSilhueta => ({ ...flor(formaDaPetala(p), radial), petala: true })),
    flor(circulo(FLOR[0], FLOR[1], RAIO_DO_MIOLO), radial),
  ]
  for (const elo of formasDaCorrente()) partes.push(peca(elo.forma, PECAS_EM_REPOUSO.corrente, elo.deFrente ? 2.4 + 1.4 : 1.2, !elo.deFrente))
  const pg = formasDoPingente()
  for (const t of [pg.capa, pg.rosa, ...pg.folhas, pg.conta]) partes.push(peca(t, PECAS_EM_REPOUSO.pingente))
  const bo = formasDaBorla()
  for (const t of [bo.conta, bo.capa, bo.corpo]) partes.push(peca(t, PECAS_EM_REPOUSO.borla))
  return partes
}

/** A cor da silhueta (a mesma da katana e das outras logos). */
export const COR_DA_SILHUETA = '#0b0b0d'
/** Largura do anel vazio entre o miolo e as pétalas, na silhueta (unidades de desenho). */
const FOLGA_DO_MIOLO = 9

/** A caixa do X (sem o alvo) em unidades de desenho, para o SVG. */
export const CAIXA_DO_X = (() => {
  const pts: Par[] = [
    ...(
      [
        [BOCA + 0.03, CANOS.cima + CANOS.raio[1] + 0.02],
        [BOCA + 0.03, CANOS.baixo - CANOS.raio[1] - 0.02],
        [0.3, 0.76],
        [0.075, 0.81],
        [-0.15, 0.79],
        [-0.85, 0.42],
        [-0.85, 0.26],
        [-0.56, 0.84],
        [-0.69, 0.75],
        [-1.2, -0.42],
        [-1.0, -0.74],
        [-0.74, -0.62],
        [0.1, -0.32],
      ] as Par[]
    ).map(([x, y]) => naArma(x, y)),
    [FLOR[0] - RAIO_DAS_PETALAS - 6, FLOR[1]],
    [FLOR[0] + RAIO_DAS_PETALAS + 6, FLOR[1]],
    [FLOR[0], FLOR[1] - RAIO_DAS_PETALAS - 6],
    [FLOR[0], FLOR[1] + RAIO_DAS_PETALAS + 6],
    [HASTE[0][0] - 16, HASTE[0][1] + 10],
    ...FOLHAS.map(pontaDaFolha),
    [PECAS_EM_REPOUSO.borla[0] - 9, PECAS_EM_REPOUSO.borla[1] + ALTURA_DA_BORLA],
  ]
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
})()

/** A silhueta preta do X (sem o alvo) em SVG: só caminhos, numa cor. */
export function silhuetaSvg(): string {
  const m = 20
  const c = CAIXA_DO_X
  const vb = [c.x0 - m, c.y0 - m, c.x1 - c.x0 + 2 * m, c.y1 - c.y0 + 2 * m].map((v) => fmt(v)).join(' ')
  const caminho = (p: ParteDaSilhueta, recuo: string) => {
    const mz = p.matriz && p.matriz !== MATRIZ_IDENTIDADE ? ` transform="matrix(${p.matriz.map(fmt).join(' ')})"` : ''
    const contorno = p.contorno > 0 ? ` stroke-width="${fmt(p.contorno)}"` : ' stroke="none"'
    return `${recuo}<path${mz}${p.preencher ? '' : ' fill="none"'}${contorno} d="${p.d}"/>`
  }
  const partes = partesDaSilhueta()
  const linhas = partes.filter((p) => !p.petala).map((p) => caminho(p, '  '))
  const petalas = partes.filter((p) => p.petala).map((p) => caminho(p, '    '))
  const [vx, vy, vw, vh] = vb.split(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="Pistola de dois canos cruzada com um girassol">
<title>Pistola e girassol</title>
<defs>
  <mask id="folga-do-miolo" maskUnits="userSpaceOnUse" x="${vx}" y="${vy}" width="${vw}" height="${vh}">
    <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#fff"/>
    <circle cx="${fmt(FLOR[0])}" cy="${fmt(FLOR[1])}" r="${fmt(RAIO_DO_MIOLO + FOLGA_DO_MIOLO)}" fill="#000"/>
  </mask>
</defs>
<g fill="${COR_DA_SILHUETA}" stroke="${COR_DA_SILHUETA}" stroke-linejoin="round" stroke-linecap="round">
${linhas.join('\n')}
  <g mask="url(#folga-do-miolo)">
${petalas.join('\n')}
  </g>
</g>
</svg>
`
}

// ── Pintura em canvas ────────────────────────────────────────────────────────

const CONTORNO = '#12071a'
const LACA_TUBO: Paradas = [
  [0, '#1a0926'],
  [0.09, '#4e2878'],
  [0.18, '#b48ee6'],
  [0.245, '#f3e9ff'],
  [0.32, '#7a4ab0'],
  [0.52, '#3b1a5c'],
  [0.78, '#1c0a2d'],
  [0.9, '#3a1d57'],
  [1, '#0e0517'],
]
const LACA_CHAPA: Paradas = [
  [0, '#8a5cc0'],
  [0.1, '#5a3290'],
  [0.5, '#3a1a5c'],
  [1, '#1c0a2e'],
]
const OURO_TUBO: Paradas = [
  [0, '#4d261c'],
  [0.12, '#b77764'],
  [0.22, '#f2c6b1'],
  [0.28, '#fff1e8'],
  [0.38, '#cb8a74'],
  [0.6, '#8c4d3c'],
  [0.85, '#5b2e23'],
  [1, '#331812'],
]
const OURO_CHAPA: Paradas = [
  [0, '#f8d3c0'],
  [0.3, '#d6977f'],
  [0.7, '#9a5946'],
  [1, '#5e3125'],
]
const PRATA_CHAPA: Paradas = [
  [0, '#f4f6fa'],
  [0.25, '#c3c8d2'],
  [0.6, '#868c99'],
  [1, '#4a4f5c'],
]
const PRATA_TUBO: Paradas = [
  [0, '#3c4049'],
  [0.2, '#a3a9b5'],
  [0.38, '#f2f4f8'],
  [0.55, '#b2b7c2'],
  [0.8, '#6b707c'],
  [1, '#30333b'],
]
const OURO = '#d4917a'

function degrade(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, paradas: Paradas): CanvasGradient {
  const grd = g.createLinearGradient(x0, y0, x1, y1)
  for (const [p, c] of paradas) grd.addColorStop(p, c)
  return grd
}
const vertical = (g: CanvasRenderingContext2D, topo: number, pe: number, paradas: Paradas) => degrade(g, 0, topo, 0, pe, paradas)

/** Preenche e contorna (a ordem de pintura decide o que fica na frente). */
function peca(g: CanvasRenderingContext2D, p: Path2D, preenchimento: string | CanvasGradient, contorno: string, espessura = ESPESSURA): void {
  g.fillStyle = preenchimento
  g.fill(p)
  g.lineJoin = 'round'
  g.strokeStyle = contorno
  g.lineWidth = espessura
  g.stroke(p)
}

/** Traço grosso com contorno e um fio de luz por cima (guarda-mato, argola, elos). */
function tracar(g: CanvasRenderingContext2D, p: Path2D, largura: number, cor: string, contorno: string, luz: string, espessura = ESPESSURA): void {
  g.save()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = contorno
  g.lineWidth = largura + 2 * espessura
  g.stroke(p)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke(p)
  g.translate(0, largura * 0.22)
  g.globalAlpha = 0.75
  g.strokeStyle = luz
  g.lineWidth = largura * 0.24
  g.stroke(p)
  g.restore()
}

/** Linha de ouro rosé embutida: um sulco escuro, o metal e um fio de luz (unidades de arma). */
function gravar(g: CanvasRenderingContext2D, p: Path2D, largura: number, metal = OURO, brilho = 'rgba(255, 236, 226, 0.75)'): void {
  g.save()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.translate(0.003, -0.004)
  g.strokeStyle = 'rgba(10, 3, 14, 0.75)'
  g.lineWidth = largura * 1.6
  g.stroke(p)
  g.translate(-0.003, 0.004)
  g.strokeStyle = metal
  g.lineWidth = largura
  g.stroke(p)
  g.translate(-0.0015, 0.002)
  g.strokeStyle = brilho
  g.lineWidth = largura * 0.35
  g.stroke(p)
  g.restore()
}

/** Espiral logarítmica gravada. */
function espiral(cx: number, cy: number, r0: number, r1: number, voltas: number, sentido: 1 | -1, inicio = 0): Path2D {
  const p = new Path2D()
  const passos = Math.max(24, Math.round(voltas * 60))
  for (let i = 0; i <= passos; i++) {
    const k = i / passos
    const ang = inicio + sentido * k * voltas * TAU
    const r = r0 * Math.pow(r1 / r0, k)
    const x = cx + Math.cos(ang) * r
    const y = cy + Math.sin(ang) * r
    if (i === 0) p.moveTo(x, y)
    else p.lineTo(x, y)
  }
  return p
}
function voluta(g: CanvasRenderingContext2D, cx: number, cy: number, r0: number, r1: number, voltas: number, sentido: 1 | -1, largura: number, inicio = 0): void {
  gravar(g, espiral(cx, cy, r0, r1, voltas, sentido, inicio), largura)
}

/** Folha de acanto em ouro rosé (enfeite das volutas). */
function folhaDeOuro(g: CanvasRenderingContext2D, x: number, y: number, comprimento: number, largura: number, angulo: number): void {
  g.save()
  g.translate(x, y)
  g.rotate(angulo)
  const p = new Path2D()
  p.moveTo(0, 0)
  p.bezierCurveTo(comprimento * 0.3, largura, comprimento * 0.75, largura * 0.8, comprimento, 0)
  p.bezierCurveTo(comprimento * 0.75, -largura * 0.45, comprimento * 0.3, -largura * 0.7, 0, 0)
  p.closePath()
  g.fillStyle = degrade(g, 0, largura, 0, -largura, OURO_CHAPA)
  g.fill(p)
  g.strokeStyle = CONTORNO
  g.lineWidth = 0.004
  g.stroke(p)
  g.strokeStyle = 'rgba(255, 236, 226, 0.6)'
  g.lineWidth = 0.003
  g.beginPath()
  g.moveTo(comprimento * 0.08, 0)
  g.quadraticCurveTo(comprimento * 0.5, largura * 0.2, comprimento * 0.88, 0)
  g.stroke()
  g.restore()
}

function parafuso(g: CanvasRenderingContext2D, x: number, y: number, r: number, angulo: number): void {
  peca(g, circulo(x, y, r).p(), degrade(g, x - r, y + r, x + r, y - r, OURO_CHAPA), CONTORNO, ESPESSURA * 0.6)
  g.save()
  g.strokeStyle = 'rgba(8, 6, 6, 0.85)'
  g.lineWidth = r * 0.28
  g.beginPath()
  g.moveTo(x - Math.cos(angulo) * r * 0.78, y - Math.sin(angulo) * r * 0.78)
  g.lineTo(x + Math.cos(angulo) * r * 0.78, y + Math.sin(angulo) * r * 0.78)
  g.stroke()
  g.restore()
}

/** Um brilho comprido e macio (o lustro da laca); `px` = pixels por unidade, para o borrão. */
function lustro(g: CanvasRenderingContext2D, p: Path2D, largura: number, alfa: number, px: number): void {
  g.save()
  g.lineCap = 'round'
  g.globalAlpha = alfa
  g.shadowColor = 'rgba(245, 232, 255, 0.9)'
  g.shadowBlur = largura * px * 1.4
  g.strokeStyle = 'rgba(248, 240, 255, 0.85)'
  g.lineWidth = largura
  g.stroke(p)
  g.restore()
}

/** Uma pétala de ouro rosé da rosa gravada: sai do miolo e termina redonda, com um sulco no meio. */
function petalaGravada(g: CanvasRenderingContext2D, cx: number, cy: number, angulo: number, comprimento: number, largura: number): void {
  g.save()
  g.translate(cx, cy)
  g.rotate(angulo)
  const p = new Path2D()
  p.moveTo(comprimento * 0.12, 0)
  p.bezierCurveTo(comprimento * 0.12, largura, comprimento, largura * 1.3, comprimento, 0)
  p.bezierCurveTo(comprimento, -largura * 1.3, comprimento * 0.12, -largura, comprimento * 0.12, 0)
  p.closePath()
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, comprimento)
  grd.addColorStop(0, '#5e2c22')
  grd.addColorStop(0.55, '#c2806b')
  grd.addColorStop(0.9, '#f6cdb9')
  grd.addColorStop(1, '#ffe9dd')
  g.fillStyle = grd
  g.fill(p)
  g.strokeStyle = 'rgba(24, 8, 14, 0.85)'
  g.lineWidth = 0.0042
  g.stroke(p)
  g.strokeStyle = 'rgba(70, 28, 22, 0.55)'
  g.lineWidth = 0.003
  g.beginPath()
  g.moveTo(comprimento * 0.3, 0)
  g.quadraticCurveTo(comprimento * 0.6, largura * 0.25, comprimento * 0.86, largura * 0.05)
  g.stroke()
  g.restore()
}

/** A rosa grande gravada no cabo: três voltas de pétalas, o botão em espiral, o talo e as folhas (o talo desce na direção `angulo`). */
function rosaGravada(g: CanvasRenderingContext2D, px: number, py: number, r: number, angulo = 0): void {
  g.save()
  g.translate(px, py)
  g.rotate(angulo)
  desenharRosa(g, 0, 0, r)
  g.restore()
}
function desenharRosa(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  const talo = new Path2D()
  talo.moveTo(cx + r * 0.1, cy - r * 0.5)
  talo.bezierCurveTo(cx + r * 0.45, cy - r * 1.25, cx + r * 0.05, cy - r * 1.55, cx + r * 0.2, cy - r * 2.0)
  gravar(g, talo, 0.008)
  folhaDeOuro(g, cx + r * 0.34, cy - r * 1.2, r * 0.7, r * 0.24, -0.5)
  folhaDeOuro(g, cx + r * 0.2, cy - r * 1.55, r * 0.6, r * 0.2, Math.PI + 0.4)
  folhaDeOuro(g, cx - r * 0.95, cy + r * 0.35, r * 0.62, r * 0.2, Math.PI - 0.35)
  for (let i = 0; i < 6; i++) petalaGravada(g, cx, cy, (i * TAU) / 6 + 0.3, r, r * 0.4)
  for (let i = 0; i < 5; i++) petalaGravada(g, cx, cy, (i * TAU) / 5 + 0.9, r * 0.72, r * 0.36)
  for (let i = 0; i < 3; i++) petalaGravada(g, cx, cy, (i * TAU) / 3 + 0.2, r * 0.46, r * 0.3)
  peca(g, circulo(cx, cy, r * 0.17).p(), degrade(g, cx - r * 0.17, cy + r * 0.17, cx + r * 0.17, cy - r * 0.17, OURO_CHAPA), CONTORNO, 0.004)
  g.strokeStyle = 'rgba(60, 22, 18, 0.9)'
  g.lineWidth = 0.004
  g.stroke(espiral(cx, cy, r * 0.02, r * 0.15, 1.6, 1))
}

/** Filigrana nos canos: uma onda fina com caracóis nas cristas e pontos gravados entre elas. */
function filigrana(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, amplitude: number, ondas: number): void {
  const p = new Path2D()
  for (let i = 0; i <= 80; i++) {
    const k = i / 80
    const x = x0 + (x1 - x0) * k
    const yy = y + Math.sin(k * Math.PI * 2 * ondas) * amplitude
    if (i === 0) p.moveTo(x, yy)
    else p.lineTo(x, yy)
  }
  gravar(g, p, 0.005)
  for (let c = 0; c < ondas * 2; c++) {
    const k = (c + 0.5) / (ondas * 2)
    const sinal = c % 2 === 0 ? 1 : -1
    voluta(g, x0 + (x1 - x0) * k, y + sinal * amplitude * 1.55, 0.005, 0.022, 1.15, sinal === 1 ? 1 : -1, 0.004)
    g.fillStyle = 'rgba(255, 226, 210, 0.85)'
    g.beginPath()
    g.arc(x0 + (x1 - x0) * (k + 0.25 / ondas), y - sinal * amplitude * 1.2, 0.006, 0, TAU)
    g.fill()
  }
}

/** Uma peça de acanto de ouro rosé: chapa em degradê (de `alto` a `baixo`), brilho na borda e, no detalhe, as nervuras gravadas. */
function pintarAcanto(g: CanvasRenderingContext2D, p: Path2D, alto: number, baixo: number, detalhe: boolean, nervuras: (n: Path2D) => void): void {
  peca(g, p, vertical(g, alto, baixo, OURO_CHAPA), CONTORNO)
  g.save()
  g.clip(p)
  g.strokeStyle = 'rgba(255, 236, 226, 0.45)'
  g.lineWidth = 0.014
  g.stroke(p)
  g.restore()
  if (!detalhe) return
  const n = new Path2D()
  nervuras(n)
  gravar(g, n, 0.006, '#8c4d3c', 'rgba(255, 236, 226, 0.6)')
}

/** A pistola, em unidades de arma (o contexto já transformado). `px` = pixels por unidade de arma. */
function pintarArma(g: CanvasRenderingContext2D, detalhe: boolean, px: number): void {
  const f = formasDaArma()
  g.lineJoin = 'round'

  // O cabo de laca, o lustro comprido pelas costas, o filete de ouro rosé e a rosa grande.
  peca(
    g,
    f.cabo.p(),
    degrade(g, -0.4, -0.32, -0.74, 0.08, [
      [0, '#1c0a2e'],
      [0.3, '#4a2478'],
      [0.52, '#6a3aa4'],
      [0.75, '#3b1a5e'],
      [1, '#160823'],
    ]),
    CONTORNO,
  )
  if (detalhe) {
    const costas = new Path2D()
    costas.moveTo(-0.56, 0.05)
    costas.bezierCurveTo(-0.68, -0.08, -0.82, -0.22, -0.93, -0.3)
    lustro(g, costas, 0.014, 0.5, px)
    const frente = new Path2D()
    frente.moveTo(-0.16, -0.06)
    frente.bezierCurveTo(-0.3, -0.17, -0.47, -0.31, -0.62, -0.45)
    lustro(g, frente, 0.008, 0.3, px)
    gravar(g, f.caboDeDentro.p(), 0.0075)
    rosaGravada(g, -0.6, -0.17, 0.14, -Math.PI / 4)
  }
  // O filete de ouro rosé pelas costas do cabo até a fecharia, com folhas de acanto (dentro do contorno).
  const filete = new Path2D()
  filete.moveTo(...FILETE[0])
  filete.bezierCurveTo(...FILETE[1], ...FILETE[2], ...FILETE[3])
  gravar(g, filete, 0.022)
  if (detalhe) {
    ;[0.16, 0.4, 0.64, 0.86].forEach((t, i) => {
      const [x, y, a] = naCurva(FILETE[0], FILETE[1], FILETE[2], FILETE[3], t)
      folhaDeOuro(g, x, y, 0.12 - i * 0.01, 0.032, a - (i % 2 === 0 ? 0.7 : 1.15))
    })
    voluta(g, -0.95, -0.27, 0.004, 0.032, 1.3, -1, 0.006, 0.8)
  }
  peca(g, f.capa.p(), degrade(g, -0.74, -0.52, -1.1, -0.68, OURO_CHAPA), CONTORNO)
  if (detalhe) {
    g.save()
    g.clip(f.capa.p())
    g.strokeStyle = 'rgba(80, 36, 26, 0.6)'
    g.lineWidth = 0.005
    g.beginPath()
    g.moveTo(-0.77, -0.6)
    g.bezierCurveTo(-0.85, -0.69, -0.98, -0.69, -1.07, -0.6)
    g.stroke()
    g.restore()
  }

  // Guarda-mato de ouro rosé, a argola da corrente e o gatilho.
  tracar(g, f.argola.p(), 0.012, '#c9866f', CONTORNO, '#ffe2d3')
  tracar(g, f.guarda.p(), 0.04, '#c4826b', CONTORNO, '#ffe6da')
  peca(g, f.gatilho.p(), degrade(g, 0.12, 0, -0.01, -0.22, OURO_CHAPA), CONTORNO)

  // A crista de acanto e a voluta de trás, de ouro rosé, por baixo da borda do corpo.
  pintarAcanto(g, f.crista.p(), 0.8, 0.6, detalhe, (p) => {
    p.moveTo(0.4, 0.63)
    p.bezierCurveTo(0.38, 0.68, 0.34, 0.715, 0.29, 0.73)
    p.moveTo(0.2, 0.68)
    p.bezierCurveTo(0.18, 0.73, 0.13, 0.77, 0.08, 0.782)
    p.moveTo(-0.02, 0.69)
    p.bezierCurveTo(-0.06, 0.735, -0.1, 0.758, -0.15, 0.762)
  })
  pintarAcanto(g, f.volutaDeTras.p(), 0.45, 0.26, detalhe, (p) => {
    p.moveTo(-0.56, 0.38)
    p.bezierCurveTo(-0.64, 0.41, -0.71, 0.42, -0.77, 0.395)
  })
  if (detalhe) voluta(g, -0.775, 0.33, 0.004, 0.034, 1.2, 1, 0.005, 0.3)

  // O corpo de laca com um lustro largo no alto e a moldura de ouro rosé por dentro da borda.
  peca(g, f.corpo.p(), vertical(g, 0.675, 0.0, LACA_CHAPA), CONTORNO)
  g.save()
  g.clip(f.corpo.p())
  g.fillStyle = vertical(g, 0.66, 0.5, [
    [0, 'rgba(240, 225, 255, 0)'],
    [0.35, 'rgba(240, 225, 255, 0.32)'],
    [1, 'rgba(240, 225, 255, 0)'],
  ])
  g.fillRect(-0.6, 0.5, 1.2, 0.18)
  g.strokeStyle = 'rgba(14, 4, 20, 0.7)'
  g.lineWidth = 0.075
  g.stroke(f.corpo.p())
  g.strokeStyle = OURO
  g.lineWidth = 0.036
  g.stroke(f.corpo.p())
  g.strokeStyle = 'rgba(255, 232, 220, 0.55)'
  g.lineWidth = 0.008
  g.stroke(f.corpo.p())
  g.restore()
  // A moldura de filigrana em volta da fecharia: o aro de ouro rosé (cor) e, no detalhe, as folhas e as volutas das pontas.
  tracar(g, f.moldura.p(), MOLDURA.largura, '#c98670', CONTORNO, '#ffe4d6')
  if (detalhe) {
    const xFrente = PLACA.x + MOLDURA.rx
    const xTras = PLACA.x - MOLDURA.rx
    voluta(g, xFrente + 0.035, PLACA.y + 0.05, 0.005, 0.04, 1.3, 1, 0.006, Math.PI)
    voluta(g, xFrente + 0.035, PLACA.y - 0.05, 0.005, 0.04, 1.3, -1, 0.006, Math.PI)
    voluta(g, xTras - 0.01, PLACA.y - 0.1, 0.004, 0.03, 1.2, 1, 0.005, 0)
    ;[0.55, 1.25, 1.9, 2.6, 3.7, 4.4, 5.1, 5.75].forEach((ang, i) => {
      const x = PLACA.x + Math.cos(ang) * MOLDURA.rx
      const y = PLACA.y + Math.sin(ang) * MOLDURA.ry
      // A folha deita ao longo do aro, alternando o lado (por fora e por dentro).
      folhaDeOuro(g, x, y, 0.07, 0.02, ang + Math.PI / 2 + (i % 2 === 0 ? 0.35 : -0.35))
    })
    g.fillStyle = 'rgba(255, 230, 216, 0.9)'
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * TAU + 0.2
      g.beginPath()
      g.arc(PLACA.x + Math.cos(ang) * MOLDURA.rx, PLACA.y + Math.sin(ang) * MOLDURA.ry, 0.0055, 0, TAU)
      g.fill()
    }
  }
  // A placa de prata da fecharia (a espiral gravada é detalhe).
  peca(g, f.placa.p(), degrade(g, PLACA.x - 0.15, PLACA.y + 0.12, PLACA.x + 0.08, PLACA.y - 0.12, PRATA_CHAPA), CONTORNO, ESPESSURA * 0.8)
  if (detalhe) {
    g.save()
    g.clip(f.placa.p())
    gravar(g, espiral(PLACA.x, PLACA.y, 0.006, 0.12, 2.6, -1, 0.6), 0.007, '#5b606c', 'rgba(255, 255, 255, 0.8)')
    g.restore()
    // O arabesco do corpo: voluta grande na frente, ramo com folhas embaixo da placa, e os parafusos.
    voluta(g, 0.24, 0.33, 0.012, 0.12, 2.0, 1, 0.01, Math.PI * 1.15)
    const ramo: [Par, Par, Par, Par] = [
      [0.12, 0.12],
      [0.02, 0.06],
      [-0.14, 0.08],
      [-0.3, 0.14],
    ]
    const p = new Path2D()
    p.moveTo(...ramo[0])
    p.bezierCurveTo(...ramo[1], ...ramo[2], ...ramo[3])
    gravar(g, p, 0.009)
    ;[0.35, 0.75].forEach((t, i) => {
      const [x, y, a] = naCurva(ramo[0], ramo[1], ramo[2], ramo[3], t)
      folhaDeOuro(g, x, y, 0.085 - i * 0.012, 0.024, a + (i % 2 === 0 ? 0.75 : -0.75))
    })
    folhaDeOuro(g, 0.3, 0.5, 0.12, 0.03, 0.3)
    folhaDeOuro(g, 0.34, 0.18, 0.11, 0.028, -0.45)
    folhaDeOuro(g, 0.02, 0.58, 0.12, 0.026, 2.9)
    parafuso(g, 0.42, 0.25, 0.03, 0.8)
    parafuso(g, -0.46, 0.55, 0.018, 0.2)
    parafuso(g, -0.42, 0.14, 0.018, 1.4)
  }

  // Os dois canos de laca, separados por uma fresta, e as cintas de ouro rosé que os prendem, com filigrana entre elas.
  const [r0] = CANOS.raio
  const laca = (yc: number) => vertical(g, yc + r0, yc - r0, LACA_TUBO)
  peca(g, f.canoDeBaixo.p(), laca(CANOS.baixo), CONTORNO)
  peca(g, f.canoDeCima.p(), laca(CANOS.cima), CONTORNO)
  // Os trechos de cano entre as cintas (a cinta do meio fica no meio do cano mais longo).
  const m = MAIS
  const trechos: [number, number][] = [
    [0.66, 1.25 + m / 2],
    [1.57 + m / 2, 1.955 + m],
  ]
  if (detalhe) {
    for (const [x0, x1] of trechos) {
      filigrana(g, x0, x1, CANOS.cima, 0.02, 3)
      filigrana(g, x0, x1, CANOS.baixo, 0.02, 3)
    }
  }
  const alto = CANOS.cima + r0 + 0.01
  const baixo = CANOS.baixo - r0 - 0.01
  peca(g, f.bandaDeTras.p(), vertical(g, alto, baixo, OURO_TUBO), CONTORNO)
  peca(g, f.bandaDoMeio.p(), vertical(g, alto, baixo, OURO_TUBO), CONTORNO)
  // As duas bocas: um anel de ouro rosé em cada cano e o furo escuro na ponta (dois tiros, dois furos).
  for (const [boca, yc] of [
    [f.bocaDeBaixo, CANOS.baixo],
    [f.bocaDeCima, CANOS.cima],
  ] as const) {
    const r = CANOS.raio[1] + 0.018
    peca(g, boca.p(), vertical(g, yc + r, yc - r, OURO_TUBO), CONTORNO)
    const furo = elipse(2.125 + m - 0.016, yc, 0.011, CANOS.raio[1] * 0.62)
    peca(g, furo.p(), degrade(g, 2.125 + m - 0.03, yc, 2.125 + m, yc, [
      [0, '#05020a'],
      [0.7, '#1d0d2a'],
      [1, '#5a3a4a'],
    ]), CONTORNO, ESPESSURA * 0.5)
    if (detalhe) {
      g.save()
      g.clip(boca.p())
      g.strokeStyle = 'rgba(70, 30, 20, 0.6)'
      g.lineWidth = 0.004
      for (const x of [2.005 + m, 2.03 + m, 2.085 + m]) {
        g.beginPath()
        g.moveTo(x, yc - r - 0.02)
        g.lineTo(x, yc + r + 0.02)
        g.stroke()
      }
      g.restore()
    }
  }
  if (detalhe) {
    for (const banda of [f.bandaDeTras, f.bandaDoMeio]) {
      g.save()
      g.clip(banda.p())
      g.strokeStyle = 'rgba(70, 30, 20, 0.55)'
      g.lineWidth = 0.0035
      g.beginPath()
      for (let y = baixo + 0.02; y < alto - 0.01; y += 0.035) {
        g.moveTo(0.4, y)
        g.lineTo(1.8, y + 0.012)
      }
      g.stroke()
      g.restore()
    }
  }
  const yMira = CANOS.cima + CANOS.raio[1] + 0.008
  peca(g, f.mira.p(), degrade(g, 1.9 + m, yMira + 0.012, 1.94 + m, yMira - 0.018, OURO_CHAPA), CONTORNO, ESPESSURA * 0.6)
  if (detalhe) {
    const lustroDeCima = new Path2D()
    const lustroDeBaixo = new Path2D()
    for (const [x0, x1] of trechos) {
      lustroDeCima.moveTo(x0, CANOS.cima + 0.046)
      lustroDeCima.lineTo(x1, CANOS.cima + 0.044)
      lustroDeBaixo.moveTo(x0, CANOS.baixo + 0.046)
      lustroDeBaixo.lineTo(x1, CANOS.baixo + 0.044)
    }
    lustro(g, lustroDeCima, 0.006, 0.55, px)
    lustro(g, lustroDeBaixo, 0.006, 0.45, px)
  }

  // O cão de ouro rosé, com a espora enrolada.
  peca(g, f.cao.p(), degrade(g, -0.32, 0.72, -0.56, 0.5, OURO_CHAPA), CONTORNO)
  if (detalhe) {
    const linha = new Path2D()
    linha.moveTo(...noCao(-0.36, 0.5))
    linha.bezierCurveTo(...noCao(-0.355, 0.64), ...noCao(-0.4, 0.72), ...noCao(-0.48, 0.745))
    gravar(g, linha, 0.004)
  }
}

/** Mistura duas cores #rrggbb (k = 0 dá a primeira). */
function misturar(a: string, b: string, k: number): string {
  const n = (s: string, i: number) => parseInt(s.slice(1 + 2 * i, 3 + 2 * i), 16)
  const c = [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * Math.min(1, Math.max(0, k))))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const PETALA = { escura: '#9c5e16', meia: '#d9962c', clara: '#f3c95a', ponta: '#e7b143', contorno: '#4a2a0c', laranja: '#c46f1d', limao: '#f6d871' }
const VERDE = { claro: '#86ad5c', meio: '#5a8a42', escuro: '#2e5a2c', contorno: '#1b361c', nervura: '#b9d58c' }

function pintarFolha(g: CanvasRenderingContext2D, f: Folha, detalhe: boolean): void {
  const [bx, by] = baseDaFolha(f)
  const c = Math.cos(f.angulo)
  const s = Math.sin(f.angulo)
  const forma = formaDaFolha(f).p()
  peca(g, formaDoPeciolo(f).p(), VERDE.meio, VERDE.contorno, 1.4)
  const nx = -s * f.meia
  const ny = c * f.meia
  const meio: Par = [bx + c * f.comprimento * 0.45, by + s * f.comprimento * 0.45]
  peca(
    g,
    forma,
    degrade(g, meio[0] - nx, meio[1] - ny, meio[0] + nx, meio[1] + ny, [
      [0, VERDE.claro],
      [0.5, VERDE.meio],
      [1, VERDE.escuro],
    ]),
    VERDE.contorno,
    1.6,
  )
  if (!detalhe) return
  g.save()
  g.clip(forma)
  g.lineCap = 'round'
  const P = (x: number, y: number): Par => {
    const yy = y + f.curva * f.comprimento * Math.pow(x / f.comprimento, 2)
    return [bx + x * c - yy * s, by + x * s + yy * c]
  }
  g.strokeStyle = VERDE.nervura
  g.globalAlpha = 0.85
  g.lineWidth = 2.2
  g.beginPath()
  g.moveTo(...P(2, 0))
  for (let i = 1; i <= 12; i++) g.lineTo(...P((i / 12) * f.comprimento * 0.94, 0))
  g.stroke()
  g.lineWidth = 1.2
  g.globalAlpha = 0.6
  for (let i = 1; i <= 5; i++) {
    const x = (i / 6.2) * f.comprimento
    const alcance = f.meia * 0.85 * Math.sin(Math.PI * Math.pow(x / f.comprimento, 0.72))
    for (const lado of [1, -1]) {
      g.beginPath()
      g.moveTo(...P(x, 0))
      g.quadraticCurveTo(...P(x + alcance * 0.35, lado * alcance * 0.5), ...P(x + alcance * 0.75, lado * alcance * 0.85))
      g.stroke()
    }
  }
  g.restore()
}

function pintarHaste(g: CanvasRenderingContext2D, detalhe: boolean): void {
  const forma = formaDaHaste().p()
  const [mx, my, ma] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], 0.5)
  const nx = -Math.sin(ma) * 11
  const ny = Math.cos(ma) * 11
  peca(
    g,
    forma,
    degrade(g, mx + nx, my + ny, mx - nx, my - ny, [
      [0, VERDE.claro],
      [0.45, VERDE.meio],
      [1, VERDE.escuro],
    ]),
    VERDE.contorno,
    1.6,
  )
  // O corte do pé da haste.
  const [x0, y0, a0] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], 0)
  peca(g, elipse(x0, y0, 4.2, HASTE_PE - 1, a0).p(), '#a9c77c', VERDE.contorno, 1.4)
  if (!detalhe) return
  g.save()
  g.clip(forma)
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(214, 236, 170, 0.6)'
  g.lineWidth = 2.4
  g.beginPath()
  for (let i = 0; i <= 30; i++) {
    const [x, y, a] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], 0.04 + (i / 30) * 0.9)
    const w = (HASTE_PE + (HASTE_ALTO - HASTE_PE) * (i / 30)) * 0.45
    if (i === 0) g.moveTo(x - Math.sin(a) * w, y + Math.cos(a) * w)
    else g.lineTo(x - Math.sin(a) * w, y + Math.cos(a) * w)
  }
  g.stroke()
  g.restore()
  // Os pelinhos da haste.
  g.save()
  g.strokeStyle = 'rgba(40, 72, 34, 0.7)'
  g.lineWidth = 0.9
  g.lineCap = 'round'
  g.beginPath()
  for (let i = 1; i < 34; i++) {
    const t = i / 34
    const [x, y, a] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], t)
    const w = HASTE_PE + (HASTE_ALTO - HASTE_PE) * t
    const lado = i % 2 === 0 ? 1 : -1
    const bx = x - Math.sin(a) * w * lado
    const by = y + Math.cos(a) * w * lado
    g.moveTo(bx, by)
    g.lineTo(bx - Math.sin(a) * 3 * lado + Math.cos(a) * 1.5, by + Math.cos(a) * 3 * lado + Math.sin(a) * 1.5)
  }
  g.stroke()
  g.restore()
}

function pintarPetala(g: CanvasRenderingContext2D, p: Petala, detalhe: boolean): void {
  const forma = formaDaPetala(p).p()
  const c = Math.cos(p.angulo)
  const s = Math.sin(p.angulo)
  const ponto = (r: number): Par => [FLOR[0] + c * r, FLOR[1] + s * r]
  const escurecer = [0.3, 0.12, 0][p.volta]
  const tom = (cor: string) => (p.tom >= 0 ? misturar(cor, PETALA.limao, p.tom * 0.28) : misturar(cor, PETALA.laranja, -p.tom * 0.35))
  const [ax, ay] = ponto(p.r0)
  const [bx, by] = ponto(p.r1)
  peca(
    g,
    forma,
    degrade(g, ax, ay, bx, by, [
      [0, misturar('#6b3a0e', '#000000', escurecer)],
      [0.3, misturar(tom(PETALA.meia), '#5a2e08', escurecer)],
      [0.72, misturar(tom(PETALA.clara), '#5a2e08', escurecer)],
      [1, misturar(tom(PETALA.ponta), '#5a2e08', escurecer)],
    ]),
    PETALA.contorno,
    1.5,
  )
  if (!detalhe) return
  const L = p.r1 - p.r0
  const P = (x: number, y: number): Par => {
    const u = (x - p.r0) / L
    const yy = y + p.curva * L * u * u
    return [FLOR[0] + x * c - yy * s, FLOR[1] + x * s + yy * c]
  }
  g.save()
  g.clip(forma)
  g.lineCap = 'round'
  // A nervura do meio e duas finas dos lados; um brilho de um lado só (a luz vem de cima à esquerda).
  g.strokeStyle = 'rgba(122, 64, 12, 0.55)'
  g.lineWidth = 1.3
  g.beginPath()
  g.moveTo(...P(p.r0 + L * 0.12, 0))
  g.quadraticCurveTo(...P(p.r0 + L * 0.5, 0), ...P(p.r0 + L * 0.88, 0))
  g.stroke()
  g.strokeStyle = 'rgba(122, 64, 12, 0.3)'
  g.lineWidth = 0.9
  for (const lado of [1, -1]) {
    g.beginPath()
    g.moveTo(...P(p.r0 + L * 0.2, lado * p.meia * 0.25))
    g.quadraticCurveTo(...P(p.r0 + L * 0.5, lado * p.meia * 0.5), ...P(p.r0 + L * 0.8, lado * p.meia * 0.22))
    g.stroke()
  }
  const luz = Math.cos(p.angulo - (-Math.PI * 0.75)) > 0 ? 1 : -1
  g.strokeStyle = 'rgba(255, 244, 196, 0.5)'
  g.lineWidth = 2.4
  g.beginPath()
  g.moveTo(...P(p.r0 + L * 0.3, luz * p.meia * 0.55))
  g.quadraticCurveTo(...P(p.r0 + L * 0.55, luz * p.meia * 0.7), ...P(p.r0 + L * 0.78, luz * p.meia * 0.35))
  g.stroke()
  g.restore()
}

function pintarMiolo(g: CanvasRenderingContext2D, detalhe: boolean): void {
  const [cx, cy] = FLOR
  const R = RAIO_DO_MIOLO
  const grd = g.createRadialGradient(cx - R * 0.12, cy - R * 0.12, R * 0.05, cx, cy, R)
  grd.addColorStop(0, '#2c2412')
  grd.addColorStop(0.45, '#40271a')
  grd.addColorStop(0.8, '#5e3a1d')
  grd.addColorStop(0.93, '#8f5f2a')
  grd.addColorStop(1, '#a7763a')
  peca(g, circulo(cx, cy, R).p(), grd, '#26150a', 1.8)
  if (!detalhe) return
  // As sementes em espiral de ângulo áureo: escuras no meio, mais claras e maiores perto da borda.
  const N = 360
  const passo = (R - 11) / Math.sqrt(N)
  const aureo = Math.PI * (3 - Math.sqrt(5))
  for (let i = 1; i <= N; i++) {
    const r = passo * Math.sqrt(i)
    const a = i * aureo
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    const k = r / R
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.fillStyle = misturar('#1f140a', '#3d2412', k)
    g.beginPath()
    g.ellipse(0, 0, 1.5 + 1.1 * k, 1.05 + 0.6 * k, 0, 0, TAU)
    g.fill()
    g.fillStyle = misturar('#6a4a22', '#b9853c', k)
    g.globalAlpha = 0.85
    g.beginPath()
    g.arc(-0.45, -0.4, 0.45 + 0.35 * k, 0, TAU)
    g.fill()
    g.restore()
  }
  // A borda do miolo, mais clara: florzinhas pontudas e grãos de pólen.
  const rnd = semente(808)
  for (let i = 0; i < 52; i++) {
    const a = (i / 52) * TAU + rnd() * 0.05
    g.save()
    g.translate(cx + Math.cos(a) * (R - 4.2), cy + Math.sin(a) * (R - 4.2))
    g.rotate(a)
    g.fillStyle = i % 2 === 0 ? '#c9933f' : '#b07a33'
    g.beginPath()
    g.moveTo(-3.2, -1.9)
    g.quadraticCurveTo(1.8, -1.6, 3.6, 0)
    g.quadraticCurveTo(1.8, 1.6, -3.2, 1.9)
    g.closePath()
    g.fill()
    g.restore()
  }
  g.fillStyle = 'rgba(244, 206, 110, 0.85)'
  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU
    const r = R * (0.8 + rnd() * 0.14)
    g.beginPath()
    g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.5 + rnd() * 0.6, 0, TAU)
    g.fill()
  }
  // Um brilho úmido em cima à esquerda.
  g.save()
  g.clip(circulo(cx, cy, R - 1).p())
  const brilho = g.createRadialGradient(cx - R * 0.35, cy - R * 0.38, 2, cx - R * 0.35, cy - R * 0.38, R * 0.55)
  brilho.addColorStop(0, 'rgba(255, 230, 170, 0.22)')
  brilho.addColorStop(1, 'rgba(255, 230, 170, 0)')
  g.fillStyle = brilho
  g.fillRect(cx - R, cy - R, 2 * R, 2 * R)
  g.restore()
}

/** O girassol em unidades de desenho; a sombra da haste e da folha cai só sobre a arma (já pintada). */
function pintarGirassol(g: CanvasRenderingContext2D, detalhe: boolean, pxPorUnidade: number): void {
  g.save()
  g.globalCompositeOperation = 'source-atop'
  g.filter = `blur(${(4 * pxPorUnidade).toFixed(2)}px)`
  g.fillStyle = 'rgba(10, 3, 16, 0.5)'
  g.translate(5, 7)
  g.fill(formaDaHaste().p())
  g.fill(formaDaFolha(FOLHAS[0]).p())
  g.restore()
  for (const f of FOLHAS) pintarFolha(g, f, detalhe)
  pintarHaste(g, detalhe)
  for (const volta of [0, 1, 2]) for (const p of PETALAS) if (p.volta === volta) pintarPetala(g, p, detalhe)
  pintarMiolo(g, detalhe)
}

/** Corrente de prata (origem no topo, y para baixo). */
function pintarCorrente(g: CanvasRenderingContext2D): void {
  for (const elo of formasDaCorrente()) {
    if (elo.deFrente) tracar(g, elo.forma.p(), 2.4, '#b9bec9', CONTORNO, '#ffffff', 0.7)
    else peca(g, elo.forma.p(), degrade(g, -1.4, 0, 1.4, 0, PRATA_TUBO), CONTORNO, 0.7)
  }
}

/** O pingente: rosa vermelha numa capa de ouro rosé, duas folhinhas e a conta de onde pende a borla. */
function pintarPingente(g: CanvasRenderingContext2D): void {
  const f = formasDoPingente()
  for (const folha of f.folhas) peca(g, folha.p(), degrade(g, 0, 3, 0, 11, [[0, '#7fae5a'], [1, '#2f5e2e']]), VERDE.contorno, 0.7)
  peca(g, f.conta.p(), degrade(g, -2, ALTURA_DO_PINGENTE - 4, 2, ALTURA_DO_PINGENTE, OURO_CHAPA), CONTORNO, 0.6)
  const { y, r } = ROSA_DO_PINGENTE
  const grd = g.createRadialGradient(-r * 0.3, y - r * 0.35, r * 0.1, 0, y, r)
  grd.addColorStop(0, '#f2707a')
  grd.addColorStop(0.45, '#c42a3a')
  grd.addColorStop(0.85, '#8a1022')
  grd.addColorStop(1, '#5a0814')
  peca(g, f.rosa.p(), grd, '#2a0408', 0.9)
  g.save()
  g.clip(f.rosa.p())
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(70, 4, 14, 0.75)'
  g.lineWidth = 0.9
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.2
    g.beginPath()
    g.arc(Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.48, a + 1.6, a + 3.4)
    g.stroke()
  }
  g.stroke(espiral(0, y, 0.6, r * 0.42, 1.7, 1))
  g.strokeStyle = 'rgba(255, 190, 196, 0.55)'
  g.lineWidth = 0.8
  g.beginPath()
  g.arc(0, y, r * 0.78, Math.PI * 1.05, Math.PI * 1.45)
  g.stroke()
  g.restore()
  peca(g, f.capa.p(), degrade(g, -3.4, 0, 3.4, 5.5, OURO_TUBO), CONTORNO, 0.7)
}

/** A borla rosa: conta e capa de ouro rosé e os fios soltos. */
function pintarBorla(g: CanvasRenderingContext2D): void {
  const f = formasDaBorla()
  const corpo = f.corpo.p()
  peca(g, corpo, degrade(g, -7, 0, 7, 0, [[0, '#a8456c'], [0.35, '#f0a3be'], [0.6, '#e486a6'], [1, '#93365c']]), '#3a0d1e', 0.8)
  g.save()
  g.clip(corpo)
  g.lineCap = 'round'
  for (let i = 0; i < 13; i++) {
    const x = -6 + i
    g.strokeStyle = i % 3 === 0 ? 'rgba(255, 214, 228, 0.55)' : 'rgba(120, 30, 64, 0.5)'
    g.lineWidth = 0.55
    g.beginPath()
    g.moveTo(x * 0.62, 13)
    g.quadraticCurveTo(x * 0.85, 34, x * 1.18, 59)
    g.stroke()
  }
  g.fillStyle = degrade(g, -6, 18, 6, 18, OURO_TUBO)
  g.fillRect(-6.5, 17.2, 13, 2.6)
  g.restore()
  peca(g, f.capa.p(), degrade(g, -4.8, 0, 4.8, 0, OURO_TUBO), CONTORNO, 0.7)
  peca(g, f.conta.p(), degrade(g, -3, 1, 3, 6, OURO_CHAPA), CONTORNO, 0.7)
}

function tela(largura: number, altura = largura, vaiLer = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const g = canvas.getContext('2d', { willReadFrequently: vaiLer })
  if (!g) throw new Error('pistola e girassol: sem canvas 2D')
  return [canvas, g]
}

/** A arte do X (arma e girassol, sem as peças penduradas) num canvas `lado` x `lado`. `detalhe` = false: só a cor plena. */
export function pintarArte(lado: number, detalhe: boolean): HTMLCanvasElement {
  const [canvas, g] = tela(lado)
  const k = lado / LADO
  g.setTransform(k, 0, 0, k, 0, 0)
  g.save()
  g.transform(...MATRIZ_DA_ARMA)
  pintarArma(g, detalhe, S_ARMA * k)
  g.restore()
  pintarGirassol(g, detalhe, k)
  return canvas
}

export type NomeDaPeca = 'corrente' | 'pingente' | 'borla'
/** Caixa de cada peça (unidades de desenho, origem no topo): x de -meia a +meia, y de -acima a altura. */
export const CAIXA_DAS_PECAS: Record<NomeDaPeca, { meia: number; acima: number; altura: number }> = {
  corrente: { meia: 8, acima: 2, altura: COMPRIMENTO_DA_CORRENTE + 3 },
  pingente: { meia: 17, acima: 2, altura: ALTURA_DO_PINGENTE + 2 },
  borla: { meia: 10, acima: 1, altura: ALTURA_DA_BORLA + 2 },
}
const PECA_PX = 4

export function pintarPeca(qual: NomeDaPeca, pxPorUnidade = PECA_PX): HTMLCanvasElement {
  const c = CAIXA_DAS_PECAS[qual]
  const [canvas, g] = tela(Math.ceil(2 * c.meia * pxPorUnidade), Math.ceil((c.acima + c.altura) * pxPorUnidade))
  g.setTransform(pxPorUnidade, 0, 0, pxPorUnidade, c.meia * pxPorUnidade, c.acima * pxPorUnidade)
  if (qual === 'corrente') pintarCorrente(g)
  else if (qual === 'pingente') pintarPingente(g)
  else pintarBorla(g)
  return canvas
}

// ── Ruído determinístico (inteiros: o mesmo em qualquer máquina) ─────────────

function hash2(ix: number, iy: number, sem: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(sem, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
/** Ruído de valor liso em 2D, de 0 a 1; `px`/`py` > 0 fazem ele repetir nesse período (em células). */
function ruido2(x: number, y: number, sem: number, px = 0, py = 0): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const dobra = (i: number, p: number) => (p > 0 ? ((i % p) + p) % p : i)
  const x0 = dobra(ix, px)
  const x1 = dobra(ix + 1, px)
  const y0 = dobra(iy, py)
  const y1 = dobra(iy + 1, py)
  const a = hash2(x0, y0, sem)
  const b = hash2(x1, y0, sem)
  const c = hash2(x0, y1, sem)
  const d = hash2(x1, y1, sem)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

// ── Máscara analítica: o mesmo desenho, rasterizado sem canvas ───────────────

interface Contorno {
  pontos: Par[]
  fechado: boolean
}

/** Lê o `d` que o Traco escreve (M, L, C, Q, Z) e achata as curvas em segmentos. */
function contornosDe(d: string, passos = 10): Contorno[] {
  const fichas = d.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? []
  const lista: Contorno[] = []
  let atual: Par[] = []
  let x = 0
  let y = 0
  let i = 0
  const num = () => Number(fichas[i++])
  const fechar = (fechado: boolean) => {
    if (atual.length > 1) lista.push({ pontos: atual, fechado })
    atual = []
  }
  while (i < fichas.length) {
    const cmd = fichas[i++]
    if (cmd === 'M') {
      fechar(false)
      x = num()
      y = num()
      atual = [[x, y]]
    } else if (cmd === 'L') {
      x = num()
      y = num()
      atual.push([x, y])
    } else if (cmd === 'C') {
      const [a, b, c, e, fx, fy] = [num(), num(), num(), num(), num(), num()]
      for (let k = 1; k <= passos; k++) {
        const s = k / passos
        const u = 1 - s
        atual.push([u * u * u * x + 3 * u * u * s * a + 3 * u * s * s * c + s * s * s * fx, u * u * u * y + 3 * u * u * s * b + 3 * u * s * s * e + s * s * s * fy])
      }
      x = fx
      y = fy
    } else if (cmd === 'Q') {
      const [a, b, fx, fy] = [num(), num(), num(), num()]
      for (let k = 1; k <= passos; k++) {
        const s = k / passos
        const u = 1 - s
        atual.push([u * u * x + 2 * u * s * a + s * s * fx, u * u * y + 2 * u * s * b + s * s * fy])
      }
      x = fx
      y = fy
    } else if (cmd === 'Z') fechar(true)
  }
  fechar(false)
  return lista
}

/** Marca os pixels (centro dentro) de um segmento grosso de raio `r` (em pixels). */
function capsula(a: Par, b: Par, r: number, L: number, marcar: (i: number) => void): void {
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r))
  const x1 = Math.min(L - 1, Math.ceil(Math.max(a[0], b[0]) + r))
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r))
  const y1 = Math.min(L - 1, Math.ceil(Math.max(a[1], b[1]) + r))
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len2 = Math.max(1e-9, dx * dx + dy * dy)
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const cx = px + 0.5 - a[0]
      const cy = py + 0.5 - a[1]
      const s = Math.min(1, Math.max(0, (cx * dx + cy * dy) / len2))
      const ex = cx - s * dx
      const ey = cy - s * dy
      if (ex * ex + ey * ey <= r * r) marcar(py * L + px)
    }
  }
}

/** Rasteriza uma parte da silhueta (preenchimento não nulo e contorno), já com a matriz dela, numa grade L x L. */
function rasterizarParte(parte: ParteDaSilhueta, L: number, marcar: (i: number) => void): void {
  const m = parte.matriz ?? MATRIZ_IDENTIDADE
  const k = L / LADO
  const contornos = contornosDe(parte.d).map((c) => ({ fechado: c.fechado, pontos: c.pontos.map(([x, y]): Par => [(m[0] * x + m[2] * y + m[4]) * k, (m[1] * x + m[3] * y + m[5]) * k]) }))
  if (parte.preencher) {
    const arestas: number[] = []
    let ya = Infinity
    let yb = -Infinity
    for (const c of contornos) {
      const n = c.pontos.length
      for (let j = 0; j < n; j++) {
        const a = c.pontos[j]
        const b = c.pontos[(j + 1) % n]
        arestas.push(a[0], a[1], b[0], b[1])
        ya = Math.min(ya, a[1])
        yb = Math.max(yb, a[1])
      }
    }
    const xs: number[] = []
    const ws: number[] = []
    for (let py = Math.max(0, Math.floor(ya)); py <= Math.min(L - 1, Math.ceil(yb)); py++) {
      const yc = py + 0.5
      xs.length = 0
      ws.length = 0
      for (let e = 0; e < arestas.length; e += 4) {
        const ay = arestas[e + 1]
        const by = arestas[e + 3]
        if (ay <= yc === by <= yc) continue
        xs.push(arestas[e] + ((yc - ay) / (by - ay)) * (arestas[e + 2] - arestas[e]))
        ws.push(by > ay ? 1 : -1)
      }
      const ordem = xs.map((_, j) => j).sort((p, q) => xs[p] - xs[q])
      let enrolamento = 0
      for (let j = 0; j < ordem.length - 1; j++) {
        enrolamento += ws[ordem[j]]
        if (enrolamento === 0) continue
        const xa = Math.max(0, Math.ceil(xs[ordem[j]] - 0.5))
        const xb = Math.min(L - 1, Math.floor(xs[ordem[j + 1]] - 0.5))
        for (let px = xa; px <= xb; px++) marcar(py * L + px)
      }
    }
  }
  if (parte.contorno > 0) {
    const r = (parte.contorno / 2) * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) * k
    for (const c of contornos) {
      const n = c.pontos.length
      for (let j = 0; j < (c.fechado ? n : n - 1); j++) capsula(c.pontos[j], c.pontos[(j + 1) % n], r, L, marcar)
    }
  }
}

interface Mascara {
  L: number
  /** 0 = fora, 1 = arma, 2 = girassol (o girassol pinta por cima, como na arte). */
  objeto: Uint8Array
  /** Índice da parte (em partesDaSilhueta) que ficou por cima em cada pixel; -1 fora. */
  parte: Int16Array
}

/** A silhueta do X (sem as peças penduradas) numa grade L x L, sem canvas: dá o mesmo no navegador e no teste. */
export function mascaraDoX(L: number, partes: readonly ParteDaSilhueta[] = partesDaSilhueta()): Mascara {
  const objeto = new Uint8Array(L * L)
  const parte = new Int16Array(L * L).fill(-1)
  partes.forEach((p, indice) => {
    if (p.objeto === 'pecas') return
    const codigo = p.objeto === 'arma' ? 1 : 2
    rasterizarParte(p, L, (i) => {
      objeto[i] = codigo
      parte[i] = indice
    })
  })
  return { L, objeto, parte }
}

// ── Fluxo: por onde a tinta corre em cada peça ───────────────────────────────

/** Como a tinta corre numa peça (no desenho): ao longo de um eixo, em volta de um centro, para fora de um centro, ou ao longo da haste. */
export type Fluxo = { tipo: 'eixo'; angulo: number } | { tipo: 'volta'; centro: Par } | { tipo: 'raio'; centro: Par } | { tipo: 'haste' }
const FLUXO_PADRAO: Fluxo = { tipo: 'raio', centro: CENTRO }
/** O raio de referência das pétalas, para as estrias de lado do fluxo radial darem a volta inteira sem emenda. */
const RAIO_DAS_ESTRIAS = 120

const AMOSTRAS_DA_HASTE = (() => {
  const lista: { x: number; y: number; dx: number; dy: number; s: number }[] = []
  let s = 0
  let antes: Par | null = null
  for (let i = 0; i <= 160; i++) {
    const [x, y, a] = naCurva(HASTE[0], HASTE[1], HASTE[2], HASTE[3], i / 160)
    if (antes) s += Math.hypot(x - antes[0], y - antes[1])
    lista.push({ x, y, dx: Math.cos(a), dy: Math.sin(a), s })
    antes = [x, y]
  }
  return lista
})()

/**
 * O fluxo num ponto do desenho. Escreve em `c`: [0, 1] o eixo (unitário),
 * [2] a coordenada ao longo do fluxo, [3] a de lado (unidades de desenho) e
 * [4], [5] o período de cada uma (0 = não repete; o fluxo em volta e o radial
 * dão a volta inteira sem emenda nas estrias).
 */
function fluxoEm(f: Fluxo, x: number, y: number, c: Float64Array): void {
  c[4] = 0
  c[5] = 0
  if (f.tipo === 'eixo') {
    const ax = Math.cos(f.angulo)
    const ay = Math.sin(f.angulo)
    c[0] = ax
    c[1] = ay
    c[2] = x * ax + y * ay
    c[3] = -x * ay + y * ax
    return
  }
  if (f.tipo === 'haste') {
    let melhor = 0
    let menor = Infinity
    for (let i = 0; i < AMOSTRAS_DA_HASTE.length; i++) {
      const a = AMOSTRAS_DA_HASTE[i]
      const d = (x - a.x) ** 2 + (y - a.y) ** 2
      if (d < menor) {
        menor = d
        melhor = i
      }
    }
    const a = AMOSTRAS_DA_HASTE[melhor]
    c[0] = a.dx
    c[1] = a.dy
    c[2] = a.s + (x - a.x) * a.dx + (y - a.y) * a.dy
    c[3] = -(x - a.x) * a.dy + (y - a.y) * a.dx
    return
  }
  const dx = x - f.centro[0]
  const dy = y - f.centro[1]
  const r = Math.max(1e-6, Math.hypot(dx, dy))
  const ang = Math.atan2(dy, dx)
  if (f.tipo === 'raio') {
    c[0] = dx / r
    c[1] = dy / r
    c[2] = r
    c[3] = ang * RAIO_DAS_ESTRIAS
    c[5] = TAU * RAIO_DAS_ESTRIAS
  } else {
    c[0] = -dy / r
    c[1] = dx / r
    c[2] = ang * r
    c[3] = r
    c[4] = TAU * r
  }
}

/** Ruído alongado no fluxo: `ao` e `lado` são as escalas (unidades de desenho) ao longo e de lado. */
function estria(c: Float64Array, ao: number, lado: number, sem: number): number {
  const pa = c[4] > 0 ? Math.max(1, Math.round(c[4] / ao)) : 0
  const pl = c[5] > 0 ? Math.max(1, Math.round(c[5] / lado)) : 0
  const x = pa ? (c[2] / c[4]) * pa : c[2] / ao
  const y = pl ? (c[3] / c[5]) * pl : c[3] / lado
  return ruido2(x, y, sem, pa, pl)
}

// ── Mapa de tempo de chegada da tinta ────────────────────────────────────────

/** Fila de prioridade mínima (heap binário) para a distância geodésica. */
class FilaDePrioridade {
  private chaves = new Float64Array(4096)
  private itens = new Int32Array(4096)
  private n = 0
  vazia(): boolean {
    return this.n === 0
  }
  topo(): number {
    return this.chaves[0]
  }
  por(item: number, chave: number): void {
    if (this.n === this.chaves.length) {
      const chaves = new Float64Array(this.n * 2)
      chaves.set(this.chaves)
      const itens = new Int32Array(this.n * 2)
      itens.set(this.itens)
      this.chaves = chaves
      this.itens = itens
    }
    let i = this.n++
    while (i > 0) {
      const p = (i - 1) >> 1
      if (this.chaves[p] <= chave) break
      this.chaves[i] = this.chaves[p]
      this.itens[i] = this.itens[p]
      i = p
    }
    this.chaves[i] = chave
    this.itens[i] = item
  }
  tirar(): number {
    const item = this.itens[0]
    this.n--
    const chave = this.chaves[this.n]
    const ultimo = this.itens[this.n]
    let i = 0
    for (;;) {
      let f = 2 * i + 1
      if (f >= this.n) break
      if (f + 1 < this.n && this.chaves[f + 1] < this.chaves[f]) f++
      if (this.chaves[f] >= chave) break
      this.chaves[i] = this.chaves[f]
      this.itens[i] = this.itens[f]
      i = f
    }
    this.chaves[i] = chave
    this.itens[i] = ultimo
    return item
  }
}

/** Os 16 vizinhos (os 8 de sempre e os 8 do cavalo, para o ângulo do fluxo não ficar preso em 45 graus). */
const VIZINHOS: readonly (readonly [number, number, number])[] = (
  [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
    [2, 1],
    [2, -1],
    [-2, 1],
    [-2, -1],
    [1, 2],
    [1, -2],
    [-1, 2],
    [-1, -2],
  ] as const
).map(([dx, dy]) => [dx, dy, Math.hypot(dx, dy)] as const)

/** O tempo bruto (em "distância") da tinta: geodésica a partir do impacto, mais rápida ao longo do fluxo e nas estrias rápidas. */
export const GEODESICA = {
  /** Grade da distância geodésica (o mapa final é maior: o tempo é liso, a grade grossa basta). */
  L: 512,
  /** Velocidade de lado / ao longo do fluxo: a tinta prefere correr na direção da peça. */
  kappa: 0.5,
  /** Velocidade nas estrias lentas e nas rápidas: a diferença faz os dedos da frente. */
  rapidez: [0.42, 1.6] as Janela,
  /** Escalas da estria de velocidade (ao longo, de lado), em unidades de desenho. */
  estria: [70, 20] as Janela,
  /** Raio, em volta do impacto, por onde a tinta entra no X. */
  semente: 30,
  /** Estria fina somada ao tempo bruto (a frente rasga em pinceladas menores). */
  estriaFina: 9,
} as const

function chegadaGeodesica(m: Mascara, partes: readonly ParteDaSilhueta[]): Float32Array {
  const { L, objeto, parte } = m
  const n = L * L
  const k = L / LADO
  const eixo = new Float32Array(2 * n)
  const rapidez = new Float32Array(n)
  const c = new Float64Array(6)
  const fila = new FilaDePrioridade()
  const tempo = new Float32Array(n).fill(Infinity)
  let maisPerto = -1
  let menor = Infinity
  for (let i = 0; i < n; i++) {
    if (!objeto[i]) continue
    const px = i % L
    const py = (i - px) / L
    const X = (px + 0.5) / k
    const Y = (py + 0.5) / k
    fluxoEm(partes[parte[i]].fluxo ?? FLUXO_PADRAO, X, Y, c)
    eixo[2 * i] = c[0]
    eixo[2 * i + 1] = c[1]
    const [lenta, rapida] = GEODESICA.rapidez
    rapidez[i] = lenta + (rapida - lenta) * estria(c, GEODESICA.estria[0], GEODESICA.estria[1], parte[i] * 7 + 3)
    const d = Math.hypot(X - IMPACTO[0], Y - IMPACTO[1])
    if (d < menor) {
      menor = d
      maisPerto = i
    }
    if (d <= GEODESICA.semente) {
      tempo[i] = d
      fila.por(i, d)
    }
  }
  if (fila.vazia() && maisPerto >= 0) {
    tempo[maisPerto] = 0
    fila.por(maisPerto, 0)
  }
  while (!fila.vazia()) {
    const ti = fila.topo()
    const i = fila.tirar()
    if (ti > tempo[i]) continue
    const x = i % L
    const y = (i - x) / L
    const ax = eixo[2 * i]
    const ay = eixo[2 * i + 1]
    for (const [dx, dy, comp] of VIZINHOS) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= L || ny >= L) continue
      const j = ny * L + nx
      if (!objeto[j]) continue
      // O pulo do cavalo não atravessa uma fresta (o vão entre os canos, por exemplo).
      if (comp > 2 && !objeto[(y + Math.trunc(dy / 2)) * L + x + Math.trunc(dx / 2)]) continue
      const ux = dx / comp
      const uy = dy / comp
      const ao = ux * ax + uy * ay
      const lado = (-ux * ay + uy * ax) / GEODESICA.kappa
      const tj = ti + ((comp / k) * Math.sqrt(ao * ao + lado * lado)) / (0.5 * (rapidez[i] + rapidez[j]))
      if (tj < tempo[j]) {
        tempo[j] = tj
        fila.por(j, tj)
      }
    }
  }
  return tempo
}

/** Amostra bilinear de um campo G x G só entre os vizinhos alcançados (o vizinho fora do X não puxa o valor). */
function amostrar(campo: Float32Array, G: number, gx: number, gy: number): number {
  const x0 = Math.floor(gx)
  const y0 = Math.floor(gy)
  let soma = 0
  let peso = 0
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const x = Math.min(G - 1, Math.max(0, x0 + dx))
      const y = Math.min(G - 1, Math.max(0, y0 + dy))
      const v = campo[y * G + x]
      if (!Number.isFinite(v)) continue
      const w = (dx ? gx - x0 : 1 - (gx - x0)) * (dy ? gy - y0 : 1 - (gy - y0))
      soma += v * w
      peso += w
    }
  }
  if (peso > 1e-6) return soma / peso
  // Peça fina demais para a grade grossa: o vizinho alcançado mais perto.
  for (let r = 1; r <= 3; r++) {
    let melhor = Infinity
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = Math.min(G - 1, Math.max(0, Math.round(gx) + dx))
        const y = Math.min(G - 1, Math.max(0, Math.round(gy) + dy))
        melhor = Math.min(melhor, campo[y * G + x])
      }
    }
    if (Number.isFinite(melhor)) return melhor
  }
  return Infinity
}

/** Janela de codificação do canal R do mapa do X (s): 8 bits dão ~15 ms de passo, bem menos que a frente. */
export const JANELA_DO_MAPA: Janela = [1.15, 5.05]

export interface MapaDoEmblema {
  L: number
  /** RGBA de cima para baixo: R = chegada da tinta (JANELA_DO_MAPA), G = altura do impasto, B = qual cor do balde a estria leva. */
  dados: Uint8Array
  /** O tempo de chegada (s) em cada pixel do X; Infinity fora dele. */
  tempo: Float32Array
  /** 0 = fora, 1 = arma, 2 = girassol. */
  objeto: Uint8Array
}

const codificar = (t: number, j: Janela) => (Number.isFinite(t) ? Math.round(Math.min(1, Math.max(0, (t - j[0]) / (j[1] - j[0]))) * 255) : 255)

/**
 * O mapa do X: geodésica a partir do impacto (grade grossa), estria fina por
 * cima, e os tempos reordenados por objeto para a área pintada seguir a
 * rampaSuave da janela dele (a ordem de chegada não muda, só o ritmo).
 */
function calcularMapaDoEmblema(L: number): MapaDoEmblema {
  const partes = partesDaSilhueta()
  const fino = mascaraDoX(L, partes)
  const G = Math.min(L, GEODESICA.L)
  const bruto = chegadaGeodesica(G === L ? fino : mascaraDoX(G, partes), partes)
  const n = L * L
  const tempo = new Float32Array(n).fill(Infinity)
  const altura = new Float32Array(n)
  const tinta = new Float32Array(n)
  const c = new Float64Array(6)
  const k = G / L
  let maior = 0
  for (let i = 0; i < n; i++) {
    if (!fino.objeto[i]) continue
    const px = i % L
    const py = (i - px) / L
    const p = partes[fino.parte[i]]
    fluxoEm(p.fluxo ?? FLUXO_PADRAO, ((px + 0.5) * LADO) / L, ((py + 0.5) * LADO) / L, c)
    const sem = fino.parte[i] * 7 + 3
    const v = amostrar(bruto, G, (px + 0.5) * k - 0.5, (py + 0.5) * k - 0.5)
    tempo[i] = v + (estria(c, 34, 6, sem + 11) - 0.5) * GEODESICA.estriaFina
    if (Number.isFinite(tempo[i])) maior = Math.max(maior, tempo[i])
    altura[i] = 0.6 * estria(c, 48, 14, sem + 5) + 0.4 * estria(c, 11, 2.4, sem + 9)
    tinta[i] = estria(c, 90, 18, sem + 17)
  }
  for (const [codigo, nome] of [
    [1, 'arma'],
    [2, 'girassol'],
  ] as const) {
    const janela = LINHA_DA_PISTOLA.pintura[nome]
    const ids: number[] = []
    for (let i = 0; i < n; i++) {
      if (fino.objeto[i] !== codigo) continue
      // Pixel que a tinta não alcançou (ilha solta): chega por último.
      if (!Number.isFinite(tempo[i])) tempo[i] = maior + 1
      ids.push(i)
    }
    ids.sort((a, b) => tempo[a] - tempo[b])
    ids.forEach((id, r) => {
      tempo[id] = janela[0] + (janela[1] - janela[0]) * inversoDaRampa((r + 0.5) / ids.length)
    })
  }
  const dados = new Uint8Array(n * 4)
  const valido = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (!fino.objeto[i]) {
      dados[i * 4] = 255
      dados[i * 4 + 1] = 128
      dados[i * 4 + 3] = 255
      continue
    }
    valido[i] = 1
    dados[i * 4] = codificar(tempo[i], JANELA_DO_MAPA)
    dados[i * 4 + 1] = Math.round(altura[i] * 255)
    dados[i * 4 + 2] = Math.round(tinta[i] * 255)
    dados[i * 4 + 3] = 255
  }
  dilatar(L, dados, valido, 3)
  return { L, dados, tempo, objeto: fino.objeto }
}

/** Pixels sem valor pegam o vizinho mais cedo (a filtragem linear e o mip na borda da silhueta não leem lixo). */
function dilatar(L: number, dados: Uint8Array, valido: Uint8Array, passes: number): void {
  for (let passe = 0; passe < passes; passe++) {
    const antes = Uint8Array.from(valido)
    for (let y = 0; y < L; y++) {
      for (let x = 0; x < L; x++) {
        const i = y * L + x
        if (antes[i]) continue
        let melhor = -1
        for (const j of [x > 0 ? i - 1 : -1, x < L - 1 ? i + 1 : -1, y > 0 ? i - L : -1, y < L - 1 ? i + L : -1]) {
          if (j < 0 || !antes[j]) continue
          if (melhor < 0 || dados[j * 4] < dados[melhor * 4]) melhor = j
        }
        if (melhor < 0) continue
        for (let c = 0; c < 4; c++) dados[i * 4 + c] = dados[melhor * 4 + c]
        valido[i] = 1
      }
    }
  }
}

const mapasProntos = new Map<number, MapaDoEmblema>()
/** O mapa do X em L x L, calculado uma vez por tamanho (a cena, a logo parada e o teste usam o mesmo). */
export function mapaDoEmblema(L: number): MapaDoEmblema {
  const pronto = mapasProntos.get(L)
  if (pronto) return pronto
  const novo = calcularMapaDoEmblema(L)
  mapasProntos.set(L, novo)
  return novo
}

// ── A frente da tinta anda: a medida da borda dura ───────────────────────────

/**
 * Como medir a borda: o salto mínimo de tempo (s) entre dois pixels vizinhos
 * para a borda contar como dura (parada: de um lado já pintou, do outro só
 * pinta bem depois), e a margem (px) da borda da peça que não entra na conta.
 */
export const MEDIDA_DA_BORDA = { salto: 0.1, margem: 3 } as const

/**
 * Fração da borda da tinta do objeto `qual` no instante `t` que é DURA: o
 * pixel pintado encosta num vizinho que só pinta mais de `salto` depois. Uma
 * frente que escorre (a tinta chegando contínua, como óleo) tem salto pequeno
 * em toda a borda; pinceladas retas deixam costuras e lados parados (a borda
 * reta de cada pincelada, os dentes das cerdas), com salto grande. Só conta a
 * borda dentro da peça (longe do contorno da silhueta).
 */
export function bordaDura(tempo: Float32Array, objeto: Uint8Array, L: number, qual: number, t: number, medida = MEDIDA_DA_BORDA): number {
  const m = medida.margem
  const dentro = (i: number) => objeto[i] === qual && Number.isFinite(tempo[i])
  let borda = 0
  let dura = 0
  for (let y = m; y < L - m; y++) {
    for (let x = m; x < L - m; x++) {
      const i = y * L + x
      if (!dentro(i) || tempo[i] > t) continue
      if (!dentro(i - m) || !dentro(i + m) || !dentro(i - m * L) || !dentro(i + m * L)) continue
      let maiorSalto = -1
      for (const j of [i - 1, i + 1, i - L, i + L]) {
        if (dentro(j) && tempo[j] > t) maiorSalto = Math.max(maiorSalto, tempo[j] - tempo[i])
      }
      if (maiorSalto < 0) continue
      borda++
      if (maiorSalto > medida.salto) dura++
    }
  }
  return borda > 0 ? dura / borda : Number.NaN
}

// ── O alvo pronto (a arte final dos anéis, dos respingos e da escorrida) ─────

/** Ruído liso e periódico no ângulo (soma de senos), de -1 a 1. */
function ondulacao(rnd: () => number): (a: number) => number {
  const termos = [3, 5, 9, 14, 23].map((f) => ({ f, fase: rnd() * TAU, peso: 1 / Math.sqrt(f) }))
  const soma = termos.reduce((s, t) => s + t.peso, 0)
  return (a) => termos.reduce((s, t) => s + t.peso * Math.sin(t.f * a + t.fase), 0) / soma
}

function tabelaDeCerdas(sem: number, n: number): Float32Array {
  const rnd = semente(sem)
  return Float32Array.from({ length: n }, () => rnd())
}

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]

/** Janela de codificação do mapa do alvo (s): quando cada respingo pousa e a escorrida desce. */
export const JANELA_DO_ALVO: Janela = [1.05, 7.0]
/** A borda dos anéis prontos não é um círculo de compasso: este tanto (fração do raio), fixo, não se mexe. */
const BORDA_FINA = 0.006
/** Classes do mapa do alvo (canal B): anel (a poça cuida), respingo e escorrida (aparecem pelo tempo do canal R). */
const CLASSE = { anel: 0, respingo: 128, escorrida: 255 } as const

/**
 * O alvo como fica no fim: quatro anéis com listras concêntricas de pincel,
 * os respingos pousados e a escorrida. O mapa (de cima para baixo) diz, em R,
 * quando cada respingo e cada ponto da escorrida aparecem e, em B, a classe.
 */
export function pintarAlvo(lado: number): { canvas: HTMLCanvasElement; mapa: Uint8Array } {
  const [canvas, g] = tela(lado)
  const esc = lado / LADO
  const borda = ondulacao(semente(9091))
  const listras = ANEIS_DO_ALVO.map((_, k) => tabelaDeCerdas(300 + k, 64))
  const rgb = ANEIS_DO_ALVO.map((a) => hex(a.cor))
  const n = lado * lado
  const img = g.createImageData(lado, lado)
  const px = img.data
  const anel = new Float32Array(n)
  for (let py = 0; py < lado; py++) {
    const Y = (py + 0.5) / esc - CENTRO[1]
    for (let qx = 0; qx < lado; qx++) {
      const X = (qx + 0.5) / esc - CENTRO[0]
      const r = Math.hypot(X, Y)
      if (r > RAIO_DO_ALVO * (1 + 2 * BORDA_FINA) + 2) continue
      const ang = Math.atan2(Y, X)
      const cob = Math.min(1, Math.max(0, (RAIO_DO_ALVO * (1 + BORDA_FINA * borda(ang)) - r) * esc + 0.5))
      if (cob <= 0) continue
      let cr = 0
      let cg = 0
      let cb = 0
      ANEIS_DO_ALVO.forEach((a, k) => {
        // Cada faixa entra por cima da de dentro com 1 px de borda lisa.
        const w = k === 0 ? 1 : Math.min(1, Math.max(0, (r - a.dentro) * esc + 0.5))
        if (w <= 0) return
        const u = Math.min(0.999, Math.max(0, (r - a.dentro) / (a.fora - a.dentro)))
        const luz = (1 + 0.08 * (listras[k][Math.floor(u * 64)] - 0.5)) * (1 + 0.03 * Math.sin(2 * ang + k * 1.7))
        cr = cr * (1 - w) + rgb[k][0] * luz * w
        cg = cg * (1 - w) + rgb[k][1] * luz * w
        cb = cb * (1 - w) + rgb[k][2] * luz * w
      })
      const i = py * lado + qx
      anel[i] = cob
      px[i * 4] = Math.min(255, cr)
      px[i * 4 + 1] = Math.min(255, cg)
      px[i * 4 + 2] = Math.min(255, cb)
      px[i * 4 + 3] = Math.round(cob * 255)
    }
  }
  g.putImageData(img, 0, 0)

  // Respingos (com uma ou duas gotinhas mais longe) e a escorrida, por cima, em canvas.
  const quando = new Float32Array(n).fill(Infinity)
  const classe = new Uint8Array(n)
  const marcar = (x: number, y: number, raio: number, t: number, qual: number, soFora: boolean) => {
    for (let py = Math.max(0, Math.floor((y - raio) * esc)); py <= Math.min(lado - 1, Math.ceil((y + raio) * esc)); py++) {
      for (let qx = Math.max(0, Math.floor((x - raio) * esc)); qx <= Math.min(lado - 1, Math.ceil((x + raio) * esc)); qx++) {
        const i = py * lado + qx
        if (Math.hypot((qx + 0.5) / esc - x, (py + 0.5) / esc - y) > raio) continue
        if (soFora && anel[i] >= 0.5) continue
        if (t < quando[i]) {
          quando[i] = t
          classe[i] = qual
        }
      }
    }
  }
  g.setTransform(esc, 0, 0, esc, 0, 0)
  const rnd = semente(4243)
  for (const r of RESPINGOS) {
    const cor = ANEIS_DO_ALVO[r.cor].cor
    const gotas: { x: number; y: number; raio: number; alonga: number; quando: number }[] = [{ x: r.x, y: r.y, raio: r.raio, alonga: r.alonga, quando: r.pousa }]
    const satelites = 1 + Math.floor(rnd() * 2)
    for (let s = 0; s < satelites; s++) {
      const mais = r.raio * 2.4 + 4 + rnd() * 10
      const desvio = r.angulo + (rnd() - 0.5) * 0.05
      gotas.push({ x: r.x + Math.cos(desvio) * mais, y: r.y + Math.sin(desvio) * mais, raio: 0.8 + rnd() * 1.1, alonga: 1, quando: r.pousa + 0.03 })
    }
    for (const gt of gotas) {
      g.save()
      g.translate(gt.x, gt.y)
      g.rotate(r.angulo)
      g.fillStyle = cor
      g.beginPath()
      g.ellipse(0, 0, gt.raio * gt.alonga, gt.raio, 0, 0, TAU)
      g.fill()
      g.fillStyle = 'rgba(255, 255, 255, 0.18)'
      g.beginPath()
      g.ellipse(-gt.raio * 0.25, -gt.raio * 0.3, gt.raio * 0.45, gt.raio * 0.3, 0, 0, TAU)
      g.fill()
      g.restore()
      marcar(gt.x, gt.y, gt.raio * gt.alonga + 1.5, gt.quando, CLASSE.respingo, false)
    }
  }
  const E = ESCORRIDA
  const fim = E.y0 + E.comprimento
  const escorre = new Path2D()
  escorre.moveTo(E.x - E.meia * 1.6, E.y0)
  escorre.bezierCurveTo(E.x - E.meia, E.y0 + E.comprimento * 0.3, E.x - E.meia * 0.8, fim - 14, E.x - E.meia * 0.9, fim - 6)
  escorre.arc(E.x, fim - 5, E.meia * 1.55, Math.PI, TAU, true)
  escorre.bezierCurveTo(E.x + E.meia * 0.8, fim - 14, E.x + E.meia, E.y0 + E.comprimento * 0.3, E.x + E.meia * 1.6, E.y0)
  escorre.closePath()
  g.fillStyle = degrade(g, E.x - E.meia * 1.6, 0, E.x + E.meia * 1.6, 0, [
    [0, misturar(E.cor, '#ffffff', 0.25)],
    [0.4, E.cor],
    [1, misturar(E.cor, '#000000', 0.3)],
  ])
  g.fill(escorre)
  g.setTransform(1, 0, 0, 1, 0, 0)
  // A escorrida desce no ritmo do easeInOutSine da janela dela: a ponta passa pela fração p em acos(1 - 2p) / pi.
  const [e0, e1] = LINHA_DA_PISTOLA.escorrida
  for (let py = Math.max(0, Math.floor(E.y0 * esc)); py <= Math.min(lado - 1, Math.ceil((fim + 4) * esc)); py++) {
    const p = Math.min(1, Math.max(0, ((py + 0.5) / esc - E.y0) / E.comprimento))
    const t = e0 + (e1 - e0 - 0.06) * (Math.acos(1 - 2 * p) / Math.PI)
    for (let qx = Math.max(0, Math.floor((E.x - E.meia * 2.2) * esc)); qx <= Math.min(lado - 1, Math.ceil((E.x + E.meia * 2.2) * esc)); qx++) {
      const i = py * lado + qx
      if (anel[i] >= 0.5) continue
      quando[i] = t
      classe[i] = CLASSE.escorrida
    }
  }
  const mapa = new Uint8Array(n * 4)
  const valido = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    mapa[i * 4] = codificar(quando[i], JANELA_DO_ALVO)
    mapa[i * 4 + 2] = classe[i]
    mapa[i * 4 + 3] = 255
    valido[i] = classe[i] > 0 ? 1 : 0
  }
  // O mip da arte vaza uns 3 px além da gota: esses pixels precisam do tempo e da classe dela.
  dilatar(lado, mapa, valido, 4)
  return { canvas, mapa }
}

/** A sombra do X sobre o alvo: deslocamento (unidades de desenho) e força; a cena faz o mesmo com o mip da arte. */
const SOMBRA = { dx: 5, dy: 7, forca: 0.5 } as const

/** A logo parada, colorida e final (o último quadro sem o fundo preto), num canvas `lado` x `lado`. */
export function pintarEmblemaFinal(lado: number): HTMLCanvasElement {
  const [canvas, g] = tela(lado)
  const k = lado / LADO
  g.drawImage(pintarAlvo(lado).canvas, 0, 0)
  const arte = pintarArte(lado, true)
  g.save()
  g.globalCompositeOperation = 'source-atop'
  g.filter = `brightness(0) blur(${(5 * k).toFixed(2)}px)`
  g.globalAlpha = SOMBRA.forca
  g.drawImage(arte, SOMBRA.dx * k, SOMBRA.dy * k)
  g.restore()
  g.drawImage(arte, 0, 0)
  for (const qual of ['borla', 'pingente', 'corrente'] as NomeDaPeca[]) {
    const c = CAIXA_DAS_PECAS[qual]
    const peca = pintarPeca(qual, Math.max(2, 4 * k))
    const [x, y] = PECAS_EM_REPOUSO[qual]
    g.drawImage(peca, (x - c.meia) * k, (y - c.acima) * k, 2 * c.meia * k, (c.acima + c.altura) * k)
  }
  return canvas
}

// ── Medidas da cena ──────────────────────────────────────────────────────────

const FOV = 30
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
/** Lado do quadro do emblema (unidades do mundo) para as 1024 unidades de desenho. */
export const QUADRO = 4.4
const POR_UNIDADE = QUADRO / LADO
/** Altura e largura que precisam caber na tela (o alvo com respingos, a escorrida e a borla, com folga). */
export const VISTA_ALTURA = 4.65
export const VISTA_LARGURA = 4.3
const ARTE_PX = 2048
const COR_PX = 1024
const MAPA_PX = 1024
const ALVO_PX = 1024

/** Um ponto do desenho no mundo (plano do emblema em z = 0, centro do alvo na origem). */
export function noMundo(x: number, y: number): Par {
  return [(x - LADO / 2) * POR_UNIDADE, (LADO / 2 - y) * POR_UNIDADE]
}

/** A caixa de tudo que aparece (alvo com respingos, escorrida, X e peças balançando), no mundo. */
export const CAIXA_NO_MUNDO = (() => {
  // A poça no pico dos dedos (borda máxima) passa do alvo pronto; os respingos pousam fora dele.
  let borda = 0
  for (let i = 0; i < 720; i++) borda = Math.max(borda, bordaDaPoca((i / 720) * TAU, 1))
  const raio = Math.max(...RESPINGOS.map((r) => Math.hypot(r.x - CENTRO[0], r.y - CENTRO[1]) + r.raio * r.alonga), raioDaPoca(1, 0) * borda + 3, RAIO_DO_ALVO + 9)
  const fundo = Math.max(ESCORRIDA.y0 + ESCORRIDA.comprimento + 3, PECAS_EM_REPOUSO.borla[1] + ALTURA_DA_BORLA, CAIXA_DO_X.y1)
  const [x0, y1] = noMundo(Math.min(CENTRO[0] - raio, CAIXA_DO_X.x0), Math.min(CENTRO[1] - raio, CAIXA_DO_X.y0))
  const [x1, y0] = noMundo(Math.max(CENTRO[0] + raio, CAIXA_DO_X.x1), fundo)
  return { x0, x1, y0, y1 }
})()

/** A câmera: parada, olhando o centro do alvo. */
export const CENTRO_DA_VISTA: Par = [0, 0]

// ── Shaders ──────────────────────────────────────────────────────────────────

const VERTICE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const FRAG_FUNDO = /* glsl */ `
void main() {
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
}`

/** O que o X, as peças e o alvo têm em comum: ruído e a onda da tinta (cobertura, mistura molhada, detalhe e brilho). */
const GLSL_TINTA = /* glsl */ `
const float FRENTE = ${FRENTE_S.toFixed(3)};
const float SECA = ${SECA_S.toFixed(3)};
const float ATRASO_DETALHE = ${LINHA_DA_PISTOLA.atrasoDoDetalhe.toFixed(3)};
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { return 0.6 * ruido(p) + 0.3 * ruido(p * 2.07 + 3.1) + 0.1 * ruido(p * 4.13 + 7.7); }
// Pela idade da tinta no pixel (s desde a chegada): x = cobertura, y = mistura molhada, z = detalhe, w = brilho molhado.
vec4 onda(float idade) {
  float cob = smoothstep(-0.5 * FRENTE, 0.5 * FRENTE, idade);
  float mistura = 1.0 - smoothstep(0.0, 0.8, idade);
  float det = smoothstep(ATRASO_DETALHE - 0.22, ATRASO_DETALHE + 0.22, idade);
  float mol = smoothstep(-0.5 * FRENTE, 0.1, idade) * exp(-max(idade, 0.0) / SECA);
  return vec4(cob, mistura, det, mol);
}
// As três tintas do balde (roxo, ouro, creme), com a passagem molhada entre elas.
vec3 tintaDoBalde(float sel, vec3 a, vec3 b, vec3 c) {
  float k = sel * 3.0;
  return mix(mix(a, b, smoothstep(0.8, 1.2, k)), c, smoothstep(1.8, 2.2, k));
}`

const FRAG_EMBLEMA = /* glsl */ `
uniform sampler2D uArte;
uniform sampler2D uCor;
uniform sampler2D uMapa;
uniform float uT;
uniform float uAparece;
uniform float uFio;
uniform float uMolhado;
uniform float uBrilho;
uniform float uLuzDoBrilho;
uniform float uBalanco;
uniform float uFase;
uniform vec2 uFlor;
uniform vec2 uRaioFlor;
uniform float uReduzir;
uniform vec2 uReduzido;
uniform vec3 uPreto;
uniform vec3 uFrio;
uniform vec2 uJanela;
uniform vec2 uTexel;
uniform vec3 uTinta0;
uniform vec3 uTinta1;
uniform vec3 uTinta2;
varying vec2 vUv;
${GLSL_TINTA}
const float RELEVO = 7.0;
void main() {
  vec2 uv = vUv;
  // As pétalas balançam: o miolo fica parado, as pontas andam mais (onda que gira em volta da flor).
  vec2 q = uv - uFlor;
  float r = length(q);
  float w = smoothstep(uRaioFlor.x, uRaioFlor.y, r) * (1.0 - smoothstep(uRaioFlor.y * 1.03, uRaioFlor.y * 1.14, r));
  if (w > 0.0 && uBalanco != 0.0) {
    float ang = atan(q.y, q.x);
    float d = uBalanco * w * sin(uFase + 3.0 * ang);
    float e = 1.0 + 0.4 * abs(uBalanco) * w * sin(2.0 * uFase + 2.0 * ang + 1.3);
    float c = cos(d);
    float s = sin(d);
    uv = uFlor + vec2(c * q.x + s * q.y, -s * q.x + c * q.y) / e;
  }
  vec4 arte = texture2D(uArte, uv);
  float a = arte.a;
  if (a < 0.003) discard;
  vec3 final = arte.rgb / a;
  vec4 cor = texture2D(uCor, uv);
  vec3 plena = cor.a > 0.003 ? cor.rgb / cor.a : final;
  vec4 m = texture2D(uMapa, uv);
  float chegada = uJanela.x + m.r * uJanela.y;
  vec4 o = uReduzir > 0.5 ? vec4(uReduzido.x, 0.0, uReduzido.y, 0.0) : onda(uT - chegada);
  // Na frente, a tinta fresca ainda traz as cores do balde em estrias; atrás dela assenta na cor plena e o detalhe emerge.
  vec3 fresca = mix(plena, tintaDoBalde(m.b, uTinta0, uTinta1, uTinta2), 0.5 * o.y);
  vec3 c = mix(fresca, final, o.z);
  // Impasto: o relevo das pinceladas (canal G) pega a luz enquanto a tinta está molhada.
  float hx = texture2D(uMapa, uv + vec2(uTexel.x, 0.0)).g - texture2D(uMapa, uv - vec2(uTexel.x, 0.0)).g;
  float hy = texture2D(uMapa, uv + vec2(0.0, uTexel.y)).g - texture2D(uMapa, uv - vec2(0.0, uTexel.y)).g;
  vec3 n = normalize(vec3(-hx * RELEVO, -hy * RELEVO, 1.0));
  vec3 luz = normalize(vec3(-0.5, 0.55, 0.67));
  float molhado = o.w * uMolhado;
  c *= 1.0 + (dot(n, luz) - luz.z) * 1.3 * molhado;
  float espec = pow(max(dot(reflect(-luz, n), vec3(0.0, 0.0, 1.0)), 0.0), 22.0);
  c += espec * 0.4 * molhado * vec3(1.0, 0.97, 1.03);
  // No loop, uma luz baixa passa pelo relevo seco (0 nas emendas de 7,0 e 10,0 s).
  if (uBrilho > 0.0) {
    vec3 luz2 = normalize(vec3(cos(uLuzDoBrilho), sin(uLuzDoBrilho), 1.6));
    float e2 = pow(max(dot(reflect(-luz2, n), vec3(0.0, 0.0, 1.0)), 0.0), 26.0);
    c += e2 * 0.16 * uBrilho * vec3(1.0, 0.97, 1.03);
  }
  c = mix(uPreto, c, o.x);
  // O fio de luz roxa fria no contorno: some onde a tinta já chegou.
  float borrada = texture2D(uArte, uv, 2.2).a;
  float fio = clamp((1.0 - borrada) * 2.6, 0.0, 1.0);
  c += uFrio * fio * uFio * (1.0 - 0.92 * o.x);
  gl_FragColor = vec4(c * a * uAparece, a * uAparece);
}`

/** Quanto a poça gira (rad, no centro) do impacto até os anéis assentarem: o mármore nunca fica parado. */
const GIRO_DA_POCA = 0.9

const FRAG_ALVO = /* glsl */ `
#define N_DEDOS ${DEDOS_DA_POCA.length}
#define N_RESPINGOS ${RESPINGOS.length}
uniform sampler2D uAlvo;
uniform sampler2D uMapa;
uniform sampler2D uArte;
uniform float uT;
uniform float uReduzir;
uniform float uPoca;
uniform float uIrregular;
uniform float uAlvoP;
uniform float uMolhado;
uniform float uVisivel;
uniform vec2 uImpacto;
uniform vec2 uCentro;
uniform vec4 uRaios;
uniform vec4 uDedos[N_DEDOS];
uniform vec4 uOndas;
uniform vec4 uRespingos[N_RESPINGOS];
uniform vec4 uVoo[N_RESPINGOS];
uniform vec3 uCor0;
uniform vec3 uCor1;
uniform vec3 uCor2;
uniform vec3 uCor3;
uniform vec2 uJanela;
uniform vec2 uSombra;
uniform float uForcaDaSombra;
varying vec2 vUv;
${GLSL_TINTA}
vec3 corDoAnel(float k) { return k < 0.5 ? uCor0 : (k < 1.5 ? uCor1 : (k < 2.5 ? uCor2 : uCor3)); }
// b é cíclico em [0, 4): a cor da faixa, com a passagem molhada de largura e (em faixas) para as vizinhas.
vec3 corDaBanda(float b, float e) {
  float bb = mod(b, 4.0);
  float k = floor(bb);
  float f = bb - k;
  vec3 c = mix(corDoAnel(k), corDoAnel(mod(k + 1.0, 4.0)), smoothstep(1.0 - e, 1.0 + e, f));
  return mix(corDoAnel(mod(k + 3.0, 4.0)), c, smoothstep(-e, e, f));
}
float angDif(float a, float b) {
  float d = a - b;
  return d - 6.2831853 * floor((d + 3.14159265) / 6.2831853);
}
// A borda da poça (fração do raio): a mesma conta de bordaDaPoca no TypeScript.
float borda(float th) {
  float s = 0.0;
  for (int j = 0; j < N_DEDOS; j++) {
    float d = angDif(th, uDedos[j].x) / uDedos[j].z;
    s += uDedos[j].y * exp(-d * d);
  }
  s += uOndas.y * sin(3.0 * th + uOndas.x) + uOndas.w * sin(5.0 * th + uOndas.z);
  return 1.0 + uIrregular * s;
}
// A faixa do alvo pronto pelo raio: o disco do meio começa no meio da faixa 0 (sem borda no centro).
float faixaDoRaio(float r) {
  if (r < uRaios.x) return 0.5 + 0.5 * r / uRaios.x;
  if (r < uRaios.y) return 1.0 + (r - uRaios.x) / (uRaios.y - uRaios.x);
  if (r < uRaios.z) return 2.0 + (r - uRaios.y) / (uRaios.z - uRaios.y);
  return 3.0 + 0.9 * min((r - uRaios.z) / (uRaios.w - uRaios.z), 1.0);
}
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * 1024.0;
  vec4 tex = texture2D(uAlvo, vUv);
  vec4 m = texture2D(uMapa, vUv);
  float A = uAlvoP;
  // A poça: nasce no impacto, escorrega para o centro do alvo e se espalha com dedos.
  vec2 centro = mix(uImpacto, uCentro, smoothstep(0.0, 1.0, uPoca));
  vec2 d = p - centro;
  float r = length(d);
  float th = atan(d.y, d.x);
  float rc = length(p - uCentro);
  float R = uRaios.w * (0.94 * uPoca + 0.06 * A);
  float cobP;
  if (uReduzir > 0.5) cobP = smoothstep(uRaios.w + 1.6, uRaios.w - 1.6, rc) * uVisivel;
  else cobP = smoothstep(1.6, -1.6, r - R * borda(th)) * uVisivel;
  // As cores do balde torcidas na poça (mármore) se separam por raio: a faixa de cada pixel anda até a do anel.
  // O mármore é a faixa dos anéis mais um desvio contínuo (uma faixa a mais no meio do raio, 3 lobos torcidos e
  // ruído), sem volta inteira em torno do centro: assim a ida até o anel é uma mistura contínua de dois números
  // e a tinta não ganha costura. (Escolher o caminho mais curto no ciclo das 4 cores trocava de lado de repente
  // e cortava a poça em linha dura no meio da transição.)
  vec2 q = d / uRaios.w;
  float rq = length(q);
  vec2 dirQ = q / max(rq, 1e-4);
  // O óleo não para: do impacto até os anéis assentarem a poça gira devagar, o meio mais que a borda (um
  // redemoinho que freia como tinta grossa e chega parado em ${LINHA_DA_PISTOLA.assenta[0]} s). Movimento reduzido: sem giro.
  float idadeDoGiro = clamp((uT - ${LINHA_DA_PISTOLA.poca[0].toFixed(3)}) / ${(LINHA_DA_PISTOLA.assenta[0] - LINHA_DA_PISTOLA.poca[0]).toFixed(3)}, 0.0, 1.0);
  float giro = ${GIRO_DA_POCA.toFixed(3)} * (1.0 - pow(1.0 - idadeDoGiro, 3.0)) * (1.0 - uReduzir) * (1.0 - 0.7 * min(rq, 1.0));
  vec2 qg = vec2(cos(giro) * q.x - sin(giro) * q.y, sin(giro) * q.x + cos(giro) * q.y);
  float thg = th + giro;
  float lobos = smoothstep(0.0, 0.3, rq) * (0.35 * sin(3.0 * thg + 5.0 * rq) + 0.18 * sin(2.0 * thg - 7.0 * rq + 1.3));
  float desvio = sin(3.14159265 * min(rq, 1.0)) + lobos + 0.6 * (fbm(qg * 3.0 + 1.7) - 0.5);
  float bm = faixaDoRaio(r) + 4.0 * desvio;
  float br = faixaDoRaio(rc);
  float separa = smoothstep(0.0, 1.0, clamp(A * 1.35 - 0.35 * clamp(rc / uRaios.w, 0.0, 1.0), 0.0, 1.0));
  float b = mix(bm, br, separa);
  float e = clamp(fwidth(b) * 1.2, 0.004, 0.3) + 0.1 * (1.0 - separa);
  vec3 c = corDaBanda(b, e);
  // Óleo: estrias que seguem as faixas e um brilho molhado no relevo do mármore. A direção entra como vetor
  // (não como ângulo) para o ruído não ter emenda à esquerda do centro, onde o atan dá a volta.
  c *= 1.0 + 0.07 * (fbm(vec2(b * 9.0, 0.0) + 2.5 * dirQ) - 0.5);
  float h0 = fbm(q * 9.0 + b * 0.35);
  float hx = fbm((d + vec2(1.5, 0.0)) / uRaios.w * 9.0 + b * 0.35) - h0;
  float hy = fbm((d + vec2(0.0, 1.5)) / uRaios.w * 9.0 + b * 0.35) - h0;
  vec3 n = normalize(vec3(-hx * 9.0, hy * 9.0, 1.0));
  vec3 luz = normalize(vec3(-0.5, 0.55, 0.67));
  float molhado = uReduzir > 0.5 ? 0.0 : uMolhado * (1.0 - 0.55 * A);
  c *= 1.0 + (dot(n, luz) - luz.z) * 0.9 * molhado;
  c += pow(max(dot(reflect(-luz, n), vec3(0.0, 0.0, 1.0)), 0.0), 18.0) * 0.32 * molhado * vec3(1.0, 0.97, 1.03);
  // Perto do fim a poça vira a arte pronta dos anéis (a mesma da logo parada).
  float pronta = smoothstep(0.72, 1.0, A);
  float classe = m.b;
  vec3 arteAnel = tex.a > 0.003 ? tex.rgb / tex.a : c;
  float cobAnel = mix(cobP, classe < 0.25 ? tex.a : 0.0, pronta);
  c = mix(c, arteAnel, pronta);
  // Respingos pousados e a escorrida: aparecem pelo tempo do mapa.
  float extra = 0.0;
  if (classe > 0.25) {
    float quando = uJanela.x + m.r * uJanela.y;
    extra = tex.a * (uReduzir > 0.5 ? A : smoothstep(quando, quando + 0.06, uT));
  }
  // Composição "por cima" sem pré-multiplicar: a cor da poça só pesa onde a poça cobre.
  float alfa = extra + cobAnel * (1.0 - extra);
  c = (arteAnel * extra + c * cobAnel * (1.0 - extra)) / max(alfa, 1e-4);
  // Respingos no ar: saem do impacto, freiam e pousam onde a arte pronta tem a gota.
  if (uReduzir < 0.5) {
    for (int i = 0; i < N_RESPINGOS; i++) {
      vec4 rs = uRespingos[i];
      vec4 vo = uVoo[i];
      float u = (uT - rs.w) / (vo.x - rs.w);
      if (u <= 0.0 || u >= 1.0) continue;
      float ida = 1.0 - (1.0 - u) * (1.0 - u);
      vec2 dir = normalize(rs.xy - uImpacto);
      vec2 lado = vec2(-dir.y, dir.x);
      vec2 pos = mix(uImpacto, rs.xy, ida) + lado * sin(3.14159265 * u) * 14.0;
      vec2 rel = p - pos;
      float esticar = 1.0 + 1.8 * (1.0 - u);
      float dist = length(vec2(dot(rel, dir) / esticar, dot(rel, lado))) - rs.z * (0.8 + 0.4 * sin(3.14159265 * u));
      float g = smoothstep(1.2, -1.2, dist);
      if (g > 0.0) {
        vec3 cg = corDoAnel(vo.y) * (1.0 + 0.25 * smoothstep(0.0, -rs.z, dist));
        float na = g + alfa * (1.0 - g);
        c = (cg * g + c * alfa * (1.0 - g)) / max(na, 1e-4);
        alfa = na;
      }
    }
  }
  if (alfa <= 0.002) discard;
  // A sombra macia do X sobre a tinta.
  float sombra = texture2D(uArte, vUv - uSombra, 3.4).a;
  c *= 1.0 - uForcaDaSombra * sombra;
  gl_FragColor = vec4(c * alfa, alfa);
}`

/** A lâmina do balde: um arco de tinta grossa, três cores torcidas, borda que ondula e gotas que se soltam (SDF com união lisa). */
const FRAG_BALDE = /* glsl */ `
#define N_GOTAS ${GOTAS_DO_BALDE.length}
uniform float uT;
uniform float uCabeca;
uniform float uCauda;
uniform vec2 uCentroDoArco;
uniform float uRaioDoArco;
uniform float uAnguloInicial;
uniform float uVarredura;
uniform float uLargura;
uniform vec2 uJanelaDaCabeca;
uniform vec4 uGotas[N_GOTAS];
uniform vec3 uTinta0;
uniform vec3 uTinta1;
uniform vec3 uTinta2;
uniform vec2 uMeio;
uniform float uLado;
varying vec2 vUv;
${GLSL_TINTA}
float noArco(float t) {
  float u = clamp((t - uJanelaDaCabeca.x) / (uJanelaDaCabeca.y - uJanelaDaCabeca.x), 0.0, 1.0);
  return u * (1.25 - 0.25 * u);
}
vec2 pontoDoArco(float s, float desvio) {
  float a = uAnguloInicial + s * uVarredura;
  return uCentroDoArco + (uRaioDoArco + desvio) * vec2(cos(a), sin(a));
}
float uniao(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// Meia largura da lâmina na fração sg (0 = cauda, 1 = cabeça): fina na cauda, cheia perto da cabeça.
float meia(float sg) {
  return uLargura * pow(sin(1.5707963 * clamp(sg, 0.0, 1.0)), 0.8);
}
void main() {
  vec2 p = uMeio + (vec2(vUv.x, 1.0 - vUv.y) - 0.5) * uLado;
  vec2 v = p - uCentroDoArco;
  float ang = atan(v.y, v.x);
  float s = (ang - uAnguloInicial) / uVarredura;
  float lat = length(v) - uRaioDoArco;
  float cab = min(uCabeca, 1.0);
  float comp = max(cab - uCauda, 0.0001);
  float sg = (s - uCauda) / comp;
  float ondula = 1.0 + 0.16 * (2.0 * ruido(vec2(s * 38.0 + sign(lat) * 11.0, uT * 2.5)) - 1.0);
  float largura = meia(sg) * ondula;
  float dist = (sg >= 0.0 && sg <= 1.0) ? abs(lat) - largura : 1e4;
  // A cabeça redonda (some no impacto, quando a cauda chega).
  float cabeca = uLargura * (1.05 - 0.6 * smoothstep(0.75, 1.0, uCauda));
  dist = uniao(dist, length(p - pontoDoArco(cab, 0.0)) - cabeca, 14.0);
  for (int i = 0; i < N_GOTAS; i++) {
    vec4 g = uGotas[i];
    float sgota = noArco(uT - g.x);
    if (sgota <= uCauda) continue;
    float idade = max(0.0, uT - g.x - uJanelaDaCabeca.x - 0.12);
    float fora = g.y * (meia((sgota - uCauda) / comp) * 0.85 + g.z * idade);
    float raio = g.w * (1.0 - smoothstep(0.94, 1.0, sgota));
    dist = uniao(dist, length(p - pontoDoArco(sgota, fora)) - raio, 9.0);
  }
  float alfa = smoothstep(1.3, -1.3, dist);
  if (alfa <= 0.002) discard;
  // As três tintas torcidas em hélice ao longo da lâmina.
  float faixa = lat / uLargura * 0.55 + s * 6.0 - uT * 1.3;
  vec3 c = tintaDoBalde(fract(faixa), uTinta0, uTinta1, uTinta2);
  // Tinta grossa: o meio cheio, a borda caindo, e um risco de brilho molhado.
  float grosso = clamp(-dist / max(largura * 0.9, 6.0), 0.0, 1.0);
  float nz = sqrt(1.0 - (1.0 - grosso) * (1.0 - grosso));
  vec2 gd = vec2(dFdx(dist), dFdy(dist));
  vec2 inclina = length(gd) > 1e-5 ? normalize(gd) * (1.0 - nz) : vec2(0.0);
  vec3 n = normalize(vec3(inclina, nz + 0.0001));
  vec3 luz = normalize(vec3(-0.45, 0.6, 0.66));
  c *= 0.7 + 0.3 * max(dot(n, luz), 0.0) / luz.z;
  c += pow(max(dot(reflect(-luz, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0) * 0.5 * vec3(1.0, 0.97, 1.03);
  gl_FragColor = vec4(c * alfa, alfa);
}`

const FRAG_PECA = /* glsl */ `
uniform sampler2D uArte;
uniform float uT;
uniform float uAparece;
uniform float uFio;
uniform float uMolhado;
uniform float uReduzir;
uniform vec2 uReduzido;
uniform vec2 uJanela;
uniform vec3 uPreto;
uniform vec3 uFrio;
uniform vec3 uTinta0;
uniform vec3 uTinta1;
uniform vec3 uTinta2;
uniform float uSemente;
varying vec2 vUv;
${GLSL_TINTA}
void main() {
  vec4 arte = texture2D(uArte, vUv);
  float a = arte.a;
  if (a < 0.003) discard;
  vec3 final = arte.rgb / a;
  vec4 bloco = texture2D(uArte, vUv, 1.6);
  vec3 plena = bloco.a > 0.01 ? bloco.rgb / bloco.a : final;
  // A tinta desce da argola pela peça: cada fio chega um pouco atrasado.
  float desce = 0.8 * (1.0 - vUv.y) + 0.2 * ruido(vec2(vUv.x * 9.0, uSemente));
  float chegada = mix(uJanela.x, uJanela.y, desce);
  vec4 o = uReduzir > 0.5 ? vec4(uReduzido.x, 0.0, uReduzido.y, 0.0) : onda(uT - chegada);
  vec3 fresca = mix(plena, tintaDoBalde(ruido(vec2(vUv.x * 5.0 + uSemente, vUv.y * 2.0)), uTinta0, uTinta1, uTinta2), 0.45 * o.y);
  vec3 c = mix(fresca, final, o.z);
  c += 0.12 * o.w * uMolhado * vec3(1.0, 0.96, 1.04);
  c = mix(uPreto, c, o.x);
  float borrada = texture2D(uArte, vUv, 1.6).a;
  c += uFrio * clamp((1.0 - borrada) * 2.4, 0.0, 1.0) * uFio * (1.0 - 0.92 * o.x);
  gl_FragColor = vec4(c * a * uAparece, a * uAparece);
}`

// ── A cena ───────────────────────────────────────────────────────────────────

interface Descartavel {
  dispose: () => void
}

/** DataTexture a partir de um RGBA de cima para baixo (a DataTexture começa por baixo). */
function texturaDoMapa(THREE: ThreeModule, L: number, dados: Uint8Array): Three.DataTexture {
  const invertido = new Uint8Array(dados.length)
  const linha = L * 4
  for (let y = 0; y < L; y++) invertido.set(dados.subarray(y * linha, (y + 1) * linha), (L - 1 - y) * linha)
  const textura = new THREE.DataTexture(invertido, L, L, THREE.RGBAFormat)
  textura.magFilter = THREE.LinearFilter
  textura.minFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

function texturaDaArte(THREE: ThreeModule, canvas: HTMLCanvasElement): Three.CanvasTexture {
  const textura = new THREE.CanvasTexture(canvas)
  textura.premultiplyAlpha = true
  textura.generateMipmaps = true
  textura.minFilter = THREE.LinearMipmapLinearFilter
  textura.magFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

const PRETO: readonly [number, number, number] = [0.043, 0.043, 0.051]
const FRIO: readonly [number, number, number] = [0.6, 0.48, 1.0]
/** As três tintas do balde: roxo, ouro e creme (as do alvo). */
const TINTAS_DO_BALDE = ['#7c4ead', '#d9a43c', '#ebdcb8'] as const
/** Lado do quadro da lâmina (unidades de desenho): cobre a tela larga e a estreita, de onde a lâmina entra. */
const LADO_DO_BALDE = 2600

export function criarCenaPistolaGirassol(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const L = LINHA_DA_PISTOLA
  const reduzir = opcoes.reduzirMovimento
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const vec3 = (c: readonly [number, number, number]) => new THREE.Vector3(c[0], c[1], c[2])
  /** Cor #rrggbb crua (o shader escreve o valor do canvas, sem conversão de espaço de cor). */
  const deHex = (c: string) => {
    const [r, g, b] = hex(c)
    return new THREE.Vector3(r / 255, g / 255, b / 255)
  }

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 80)
  scene.add(camera)
  let distancia = VISTA_ALTURA / 2 / TAN_MEIO_FOV

  const fundo = new THREE.Mesh(guardar(new THREE.PlaneGeometry(80, 45)), guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAG_FUNDO, depthWrite: false, depthTest: false })))
  fundo.name = 'fundo'
  fundo.position.z = -3
  fundo.renderOrder = 0
  fundo.frustumCulled = false
  scene.add(fundo)

  const emblema = new THREE.Group()
  emblema.name = 'emblema'
  scene.add(emblema)
  const quadro = guardar(new THREE.PlaneGeometry(QUADRO, QUADRO))
  const material = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false }))

  // As artes e os mapas, pintados agora a partir do desenho (nada disso é refeito por quadro).
  const arte = guardar(texturaDaArte(THREE, pintarArte(ARTE_PX, true)))
  const cor = guardar(texturaDaArte(THREE, pintarArte(COR_PX, false)))
  const mapa = guardar(texturaDoMapa(THREE, MAPA_PX, mapaDoEmblema(MAPA_PX).dados))
  const alvoPintado = pintarAlvo(ALVO_PX)
  const alvoArte = guardar(texturaDaArte(THREE, alvoPintado.canvas))
  const alvoMapa = guardar(texturaDoMapa(THREE, ALVO_PX, alvoPintado.mapa))
  const [tinta0, tinta1, tinta2] = TINTAS_DO_BALDE.map(deHex)
  const tintas = () => ({ uTinta0: { value: tinta0 }, uTinta1: { value: tinta1 }, uTinta2: { value: tinta2 } })

  const uAlvo = {
    uAlvo: { value: alvoArte },
    uMapa: { value: alvoMapa },
    uArte: { value: arte },
    uT: { value: 0 },
    uReduzir: { value: reduzir ? 1 : 0 },
    uPoca: { value: 0 },
    uIrregular: { value: 0 },
    uAlvoP: { value: 0 },
    uMolhado: { value: 1 },
    uVisivel: { value: 0 },
    uImpacto: { value: new THREE.Vector2(IMPACTO[0], IMPACTO[1]) },
    uCentro: { value: new THREE.Vector2(CENTRO[0], CENTRO[1]) },
    uRaios: { value: new THREE.Vector4(ANEIS_DO_ALVO[0].fora, ANEIS_DO_ALVO[1].fora, ANEIS_DO_ALVO[2].fora, ANEIS_DO_ALVO[3].fora) },
    uDedos: { value: DEDOS_DA_POCA.map((d) => new THREE.Vector4(d.angulo, d.comprimento, d.largura, 0)) },
    uOndas: { value: new THREE.Vector4(ONDA_DA_BORDA[0][1], ONDA_DA_BORDA[0][2], ONDA_DA_BORDA[1][1], ONDA_DA_BORDA[1][2]) },
    uRespingos: { value: RESPINGOS.map((r) => new THREE.Vector4(r.x, r.y, r.raio, r.sai)) },
    uVoo: { value: RESPINGOS.map((r) => new THREE.Vector4(r.pousa, r.cor, r.alonga, r.angulo)) },
    uCor0: { value: deHex(ANEIS_DO_ALVO[0].cor) },
    uCor1: { value: deHex(ANEIS_DO_ALVO[1].cor) },
    uCor2: { value: deHex(ANEIS_DO_ALVO[2].cor) },
    uCor3: { value: deHex(ANEIS_DO_ALVO[3].cor) },
    uJanela: { value: new THREE.Vector2(JANELA_DO_ALVO[0], JANELA_DO_ALVO[1] - JANELA_DO_ALVO[0]) },
    uSombra: { value: new THREE.Vector2(SOMBRA.dx / LADO, -SOMBRA.dy / LADO) },
    uForcaDaSombra: { value: SOMBRA.forca },
  }
  const alvo = new THREE.Mesh(quadro, material(FRAG_ALVO, uAlvo))
  alvo.name = 'alvo'
  alvo.position.z = -0.02
  alvo.renderOrder = 1
  alvo.frustumCulled = false
  emblema.add(alvo)

  // A lâmina do balde: na frente da poça, atrás do X (a tinta bate atrás do cruzamento).
  const ARCO = ARCO_DO_BALDE
  const uBalde = {
    uT: { value: 0 },
    uCabeca: { value: 0 },
    uCauda: { value: 0 },
    uCentroDoArco: { value: new THREE.Vector2(ARCO.centro[0], ARCO.centro[1]) },
    uRaioDoArco: { value: ARCO.raio },
    uAnguloInicial: { value: ARCO.anguloInicial },
    uVarredura: { value: ARCO.varredura },
    uLargura: { value: LARGURA_DA_LAMINA },
    uJanelaDaCabeca: { value: new THREE.Vector2(L.cabeca[0], L.cabeca[1]) },
    uGotas: { value: GOTAS_DO_BALDE.map((g) => new THREE.Vector4(g.atraso, g.lado, g.afasta, g.raio)) },
    uMeio: { value: new THREE.Vector2(CENTRO[0], CENTRO[1]) },
    uLado: { value: LADO_DO_BALDE },
    ...tintas(),
  }
  const balde = new THREE.Mesh(guardar(new THREE.PlaneGeometry(LADO_DO_BALDE * POR_UNIDADE, LADO_DO_BALDE * POR_UNIDADE)), material(FRAG_BALDE, uBalde))
  balde.name = 'balde'
  balde.position.z = -0.01
  balde.renderOrder = 2
  balde.frustumCulled = false
  balde.visible = false
  emblema.add(balde)

  const uLogo = {
    uArte: { value: arte },
    uCor: { value: cor },
    uMapa: { value: mapa },
    uT: { value: 0 },
    uAparece: { value: 0 },
    uFio: { value: 0 },
    uMolhado: { value: 1 },
    uBrilho: { value: 0 },
    uLuzDoBrilho: { value: 0 },
    uBalanco: { value: 0 },
    uFase: { value: 0 },
    uFlor: { value: new THREE.Vector2(FLOR[0] / LADO, 1 - FLOR[1] / LADO) },
    uRaioFlor: { value: new THREE.Vector2((RAIO_DO_MIOLO * 0.95) / LADO, (RAIO_DAS_PETALAS * 0.92) / LADO) },
    uReduzir: { value: reduzir ? 1 : 0 },
    uReduzido: { value: new THREE.Vector2(0, 0) },
    uPreto: { value: vec3(PRETO) },
    uFrio: { value: vec3(FRIO) },
    uJanela: { value: new THREE.Vector2(JANELA_DO_MAPA[0], JANELA_DO_MAPA[1] - JANELA_DO_MAPA[0]) },
    uTexel: { value: new THREE.Vector2(1 / MAPA_PX, 1 / MAPA_PX) },
    ...tintas(),
  }
  const logo = new THREE.Mesh(quadro, material(FRAG_EMBLEMA, uLogo))
  logo.name = 'logo'
  logo.renderOrder = 3
  logo.frustumCulled = false
  emblema.add(logo)

  // As peças penduradas: cada uma gira no ponto de cima, pela gravidade (não giram com a arma).
  const pecas = (['borla', 'pingente', 'corrente'] as NomeDaPeca[]).map((qual, k) => {
    const c = CAIXA_DAS_PECAS[qual]
    const largura = 2 * c.meia * POR_UNIDADE
    const altura = (c.acima + c.altura) * POR_UNIDADE
    const geometria = guardar(new THREE.PlaneGeometry(largura, altura))
    // O pivô (o ponto de cima) na origem: a peça fica embaixo dele, só a argolinha passa um pouco acima.
    geometria.translate(0, c.acima * POR_UNIDADE - altura / 2, 0)
    // A tinta desce a corrente, depois o pingente, depois a borla.
    const fatia = (L.pecas[1] - L.pecas[0]) / 3
    const comeca = L.pecas[0] + fatia * (2 - k)
    const uniforms = {
      uArte: { value: guardar(texturaDaArte(THREE, pintarPeca(qual))) },
      uT: { value: 0 },
      uAparece: { value: 0 },
      uFio: { value: 0 },
      uMolhado: { value: 1 },
      uReduzir: { value: reduzir ? 1 : 0 },
      uReduzido: { value: new THREE.Vector2(0, 0) },
      uJanela: { value: new THREE.Vector2(comeca, comeca + fatia) },
      uPreto: { value: vec3(PRETO) },
      uFrio: { value: vec3(FRIO) },
      uSemente: { value: 17.3 * (k + 1) },
      ...tintas(),
    }
    const m = new THREE.Mesh(geometria, material(FRAG_PECA, uniforms))
    m.name = qual
    m.renderOrder = 4 + k
    m.position.z = 0.01 + 0.001 * k
    m.frustumCulled = false
    emblema.add(m)
    return { qual, m, uniforms }
  })
  const pecaDe = (qual: NomeDaPeca) => {
    const achada = pecas.find((p) => p.qual === qual)
    if (!achada) throw new Error(`peça ${qual} não montada`)
    return achada
  }
  const corrente = pecaDe('corrente')
  const pingente = pecaDe('pingente')
  const borla = pecaDe('borla')
  const [ancoraX, ancoraY] = noMundo(ANCORA_DA_CORRENTE[0], ANCORA_DA_CORRENTE[1])
  const COMPRIMENTO_NO_MUNDO = COMPRIMENTO_DA_CORRENTE * POR_UNIDADE
  const PINGENTE_NO_MUNDO = ALTURA_DO_PINGENTE * POR_UNIDADE

  function atualizar(t: number): QuadroDaCena {
    const e = estadoDaPistolaGirassol(t, reduzir)
    const tt = Math.max(0, t)
    uAlvo.uT.value = tt
    uAlvo.uPoca.value = e.poca
    uAlvo.uIrregular.value = e.irregularidade
    uAlvo.uAlvoP.value = e.alvo
    uAlvo.uMolhado.value = e.molhado
    uAlvo.uVisivel.value = reduzir ? e.poca : tt >= L.poca[0] ? 1 : 0
    balde.visible = !reduzir && e.cabeca > 0 && e.cauda < 1
    uBalde.uT.value = tt
    uBalde.uCabeca.value = e.cabeca
    uBalde.uCauda.value = e.cauda
    uLogo.uT.value = tt
    uLogo.uAparece.value = e.aparece
    uLogo.uFio.value = e.fio
    uLogo.uMolhado.value = e.molhado
    uLogo.uBrilho.value = e.brilho
    uLogo.uLuzDoBrilho.value = e.luzDoBrilho
    uLogo.uBalanco.value = AMPLITUDE.petalas * e.balanco
    uLogo.uFase.value = (((tt % L.periodo) + L.periodo) % L.periodo) * OMEGA
    uLogo.uReduzido.value.set(e.pintura.arma, e.detalhe.arma)
    for (const p of pecas) {
      p.uniforms.uT.value = tt
      p.uniforms.uAparece.value = e.aparece
      p.uniforms.uFio.value = e.fio
      p.uniforms.uMolhado.value = e.molhado
      p.uniforms.uReduzido.value.set(e.pecas.cor, e.pecas.detalhe)
    }
    // O X inteiro (alvo, arma, girassol e peças) surge junto: só escala, no lugar.
    emblema.scale.setScalar(e.escala)
    emblema.position.set(e.posicao[0], e.posicao[1], 0)
    const qc = e.angulos.corrente
    const qp = qc + e.angulos.pingente
    const qb = qp + e.angulos.borla
    corrente.m.position.set(ancoraX, ancoraY, corrente.m.position.z)
    corrente.m.rotation.z = qc
    const px = ancoraX + Math.sin(qc) * COMPRIMENTO_NO_MUNDO
    const py = ancoraY - Math.cos(qc) * COMPRIMENTO_NO_MUNDO
    pingente.m.position.set(px, py, pingente.m.position.z)
    pingente.m.rotation.z = qp
    borla.m.position.set(px + Math.sin(qp) * PINGENTE_NO_MUNDO, py - Math.cos(qp) * PINGENTE_NO_MUNDO, borla.m.position.z)
    borla.m.rotation.z = qb
    // A câmera não se mexe nunca.
    camera.position.set(CENTRO_DA_VISTA[0], CENTRO_DA_VISTA[1], distancia)
    camera.rotation.set(0, 0, 0)
    return { fade: e.fade }
  }

  function ajustarTela(novoAspecto: number) {
    const a = Math.max(0.2, novoAspecto)
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, VISTA_LARGURA / 2 / (TAN_MEIO_FOV * a))
    camera.aspect = a
    camera.updateProjectionMatrix()
    camera.position.set(CENTRO_DA_VISTA[0], CENTRO_DA_VISTA[1], distancia)
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, criarSom: (kit: KitDeSom) => criarSomDaPistola(kit, reduzir), descartar }
}

// ── Som (sintetizado) ────────────────────────────────────────────────────────

function filtro(ctx: BaseAudioContext, tipo: BiquadFilterType, frequencia: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = frequencia
  f.Q.value = q
  return f
}

/**
 * Corta o que vem depois de `t` sem apagar a rampa que termina exatamente em
 * `t` (a cautela da cena do dragão: cancelScheduledValues apagava essa rampa e
 * o som caía de uma vez, com clique).
 */
function segurarEm(p: AudioParam, t: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t)
  else p.cancelScheduledValues(t)
}

/** A cauda da sala (s). Tudo o que vai para a sala termina este tanto antes do loop, para o loop ser só som seco e periódico. */
export const SALA_S = 1.6

/** Uma sala macia (cauda escura) feita de ruído que cai até zero. */
function respostaDaSala(ctx: BaseAudioContext, segundos: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * segundos)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const rnd = semente(canal === 0 ? 31 : 37)
    const dados = buffer.getChannelData(canal)
    let antes = 0
    for (let i = 0; i < n; i++) {
      // Um passa-baixa de um polo: a cauda é escura, sem chiado.
      antes = antes * 0.6 + (rnd() * 2 - 1) * 0.4
      dados[i] = antes * Math.pow(1 - i / n, 3)
    }
  }
  return buffer
}

/** Cada rodada de som tem a própria saída: o reinício cala a anterior e começa limpa. */
interface Rodada {
  saida: GainNode
  seco: GainNode
  sala: ConvolverNode
  fontes: AudioScheduledSourceNode[]
}

interface Som {
  ctx: BaseAudioContext
  r: Rodada
  ruido: (segundos: number) => AudioBuffer
  rnd: () => number
}

function comecar(s: Som, fonte: AudioScheduledSourceNode, a: number, ate: number, deslocamento?: number) {
  if (deslocamento !== undefined && fonte instanceof AudioBufferSourceNode) fonte.start(a, deslocamento)
  else fonte.start(a)
  fonte.stop(ate)
  s.r.fontes.push(fonte)
}

/** Saída com pan, ligada ao seco e (se `sala` > 0) à sala. */
function panorama(s: Som, pan: number, sala: number): StereoPannerNode {
  const p = s.ctx.createStereoPanner()
  p.pan.value = Math.max(-1, Math.min(1, pan))
  p.connect(s.r.seco)
  if (sala > 0) {
    const envio = s.ctx.createGain()
    envio.gain.value = sala
    p.connect(envio)
    envio.connect(s.r.sala)
  }
  return p
}

/** Termina a envoltória em zero exato (rampa linear curta depois da queda exponencial): nada fica soando. */
function zerar(g: AudioParam, quando: number) {
  g.linearRampToValueAtTime(0, quando)
}

/** O X surgindo: um sopro grave e curto, quase só sentido. */
function sopro(s: Som, a: number, dur: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(forca, a + 0.35)
  g.gain.exponentialRampToValueAtTime(0.0001, a + dur - 0.03)
  zerar(g.gain, a + dur)
  const passaBaixa = filtro(ctx, 'lowpass', 380, 0.6)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(2)
  fonte.connect(passaBaixa)
  passaBaixa.connect(g)
  g.connect(panorama(s, 0, 0.3))
  comecar(s, fonte, a, a + dur + 0.02, 0.2)
}

/** O arremesso: ar e tinta passando, de baixo à esquerda para o centro, subindo de tom até bater. */
function arremesso(s: Som, a: number, dur: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(forca, a + dur * 0.88)
  zerar(g.gain, a + dur)
  const banda = filtro(ctx, 'bandpass', 320, 1.1)
  banda.frequency.setValueAtTime(320, a)
  banda.frequency.exponentialRampToValueAtTime(1500, a + dur * 0.9)
  const p = panorama(s, -0.85, 0.15)
  p.pan.setValueAtTime(-0.85, a)
  p.pan.linearRampToValueAtTime(-0.05, a + dur * 0.9)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(2)
  fonte.connect(banda)
  banda.connect(g)
  g.connect(p)
  comecar(s, fonte, a, a + dur + 0.02, s.rnd())
}

/** O impacto: um "chap" grosso e abafado (ruído grave que fecha) e um baque de seno que cai. Ataque de 12 ms: sem clique. */
function chapada(s: Som, a: number, dur: number, forca: number) {
  const { ctx } = s
  const p = panorama(s, -0.05, 0.35)
  const corpo = ctx.createGain()
  corpo.gain.setValueAtTime(0, a)
  corpo.gain.linearRampToValueAtTime(forca, a + 0.012)
  corpo.gain.exponentialRampToValueAtTime(forca * 0.22, a + 0.14)
  corpo.gain.exponentialRampToValueAtTime(0.0001, a + dur - 0.03)
  zerar(corpo.gain, a + dur)
  const fecha = filtro(ctx, 'lowpass', 1200, 0.9)
  fecha.frequency.setValueAtTime(1200, a)
  fecha.frequency.exponentialRampToValueAtTime(240, a + dur * 0.8)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(1)
  fonte.connect(fecha)
  fecha.connect(corpo)
  corpo.connect(p)
  comecar(s, fonte, a, a + dur + 0.02, s.rnd() * 0.4)
  const baque = ctx.createGain()
  baque.gain.setValueAtTime(0, a)
  baque.gain.linearRampToValueAtTime(forca * 0.8, a + 0.015)
  baque.gain.exponentialRampToValueAtTime(0.0001, a + dur * 0.8)
  zerar(baque.gain, a + dur * 0.8 + 0.02)
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(92, a)
  osc.frequency.exponentialRampToValueAtTime(46, a + dur * 0.6)
  osc.connect(baque)
  baque.connect(p)
  comecar(s, osc, a, a + dur + 0.02)
}

/** Uma gota leve: um "plic" de seno que cai de tom e um tique abafado de ruído. */
function gota(s: Som, a: number, forca: number, pan: number, altura: number, sala: number) {
  const { ctx } = s
  const p = panorama(s, pan, sala)
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(altura, a)
  osc.frequency.exponentialRampToValueAtTime(altura * 0.55, a + 0.07)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, a)
  g.gain.linearRampToValueAtTime(forca, a + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 0.12)
  zerar(g.gain, a + 0.13)
  osc.connect(g)
  g.connect(p)
  comecar(s, osc, a, a + 0.14)
  const tique = ctx.createGain()
  tique.gain.setValueAtTime(0, a)
  tique.gain.linearRampToValueAtTime(forca * 0.3, a + 0.004)
  tique.gain.exponentialRampToValueAtTime(0.0001, a + 0.035)
  zerar(tique.gain, a + 0.045)
  const banda = filtro(ctx, 'bandpass', 2400, 1.1)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(1)
  fonte.connect(banda)
  banda.connect(tique)
  tique.connect(p)
  comecar(s, fonte, a, a + 0.05, s.rnd() * 0.8)
}

/** Uma bolha de tinta grossa: "plop" grave e curto, de ataque macio. */
function bolha(s: Som, a: number, forca: number, pan: number, altura: number) {
  const { ctx } = s
  const p = panorama(s, pan, 0.25)
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(altura, a)
  osc.frequency.exponentialRampToValueAtTime(altura * 0.62, a + 0.1)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, a)
  g.gain.linearRampToValueAtTime(forca, a + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 0.17)
  zerar(g.gain, a + 0.19)
  osc.connect(g)
  g.connect(p)
  comecar(s, osc, a, a + 0.2)
}

/**
 * A tinta grossa correndo pelo X: ruído escuro (passa-baixa que abre devagar,
 * a cor subindo), com um borbulhar lento (dois LFOs que nunca deixam o ganho
 * negativo). A envoltória segue o ritmo da área pintada e termina em zero.
 */
function tintaEspessa(s: Som, a: number, dur: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, a)
  for (const [fracao, nivel] of ENVOLTORIA_DA_TINTA) g.gain.linearRampToValueAtTime(forca * nivel, a + dur * fracao)
  const borbulha = ctx.createGain()
  borbulha.gain.value = 1
  for (const [frequencia, profundidade] of BORBULHAR) {
    const lfo = ctx.createOscillator()
    lfo.frequency.value = frequencia
    const k = ctx.createGain()
    k.gain.value = profundidade
    lfo.connect(k)
    k.connect(borbulha.gain)
    comecar(s, lfo, a, a + dur + 0.02)
  }
  const escuro = filtro(ctx, 'lowpass', 520, 0.8)
  escuro.frequency.setValueAtTime(520, a)
  escuro.frequency.linearRampToValueAtTime(1050, a + dur * 0.75)
  const p = panorama(s, -0.05, 0.2)
  p.pan.setValueAtTime(-0.05, a)
  p.pan.linearRampToValueAtTime(0.22, a + dur)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(2)
  fonte.loop = true
  fonte.connect(escuro)
  escuro.connect(borbulha)
  borbulha.connect(g)
  g.connect(p)
  comecar(s, fonte, a, a + dur + 0.02, s.rnd() * 1.5)
}
/** (fração da duração, nível): sobe com o espalhamento, segura com a pintura, cai quando ela acaba. */
const ENVOLTORIA_DA_TINTA = [
  [0.1, 0.8],
  [0.25, 1],
  [0.75, 0.85],
  [0.94, 0.3],
  [1, 0],
] as const
/** O borbulhar: duas frequências que não se alinham (Hz) e a profundidade de cada uma (soma 0,44: o ganho fica entre 0,56 e 1,44). */
const BORBULHAR = [
  [2.3, 0.24],
  [3.7, 0.2],
] as const

/** A poça girando até virar alvo: ruído grave com o pan dando voltas. Seco: acaba antes do loop sem deixar cauda. */
function redemoinho(s: Som, a: number, dur: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, a)
  g.gain.linearRampToValueAtTime(forca, a + dur * 0.3)
  g.gain.linearRampToValueAtTime(forca * 0.8, a + dur * 0.75)
  zerar(g.gain, a + dur)
  const banda = filtro(ctx, 'bandpass', 520, 0.6)
  banda.frequency.setValueAtTime(520, a)
  banda.frequency.exponentialRampToValueAtTime(300, a + dur)
  const p = panorama(s, 0, 0)
  const volta = ctx.createOscillator()
  volta.frequency.value = 0.5
  const largura = ctx.createGain()
  largura.gain.value = 0.45
  volta.connect(largura)
  largura.connect(p.pan)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(2)
  fonte.loop = true
  fonte.connect(banda)
  banda.connect(g)
  g.connect(p)
  comecar(s, fonte, a, a + dur + 0.02, s.rnd())
  comecar(s, volta, a, a + dur + 0.02)
}

// ── O loop do som ─────────────────────────────────────────────────────────────

/**
 * O som do loop (7,0 a 10,0 s): um acorde de Fá com sétima maior e nona que
 * fica soando, respirando com as pétalas, e um brilho de tinta úmida que sobe
 * e desce com o brilho da imagem. Tudo SECO e com período de 3 s: cada
 * frequência vezes 3 é inteira (a forma de onda volta igual a cada 3 s), o
 * ruído é um buffer de exatamente 3 s em loop e a envoltória fica constante
 * depois de `entra`. Assim o fim (10,0) emenda no começo (7,0) sem clique.
 */
export const SOM_DO_LOOP = {
  /** Começa a montar (os LFOs já correndo, o volume ainda em zero). */
  quando: 6.25,
  /** Fá3, Dó4, Mi4, Sol4 e Lá4 arredondados para múltiplos de 1/3 Hz. */
  notas: [524 / 3, 785 / 3, 989 / 3, 392, 440],
  /** As duas vozes de cada nota se afastam ±1/3 Hz: batem a 2/3 Hz (período 1,5 s, divide o loop). */
  desafino: 1 / 3,
  /** O segundo harmônico de cada voz (relativo). */
  harmonico: 0.12,
  /** A respiração do acorde: LFO de 1/3 Hz em fase com o balanço das pétalas. */
  respiracao: { frequencia: 1 / 3, profundidade: 0.12 },
  /** O brilho úmido: ruído em banda alta, no ritmo do brilho da imagem (sen², 0 nas emendas). */
  brilho: { frequencia: 1 / 3, centro: 3200, nivel: 0.35 },
  /** Comprimento do ruído do loop (s): igual ao período. */
  ruidoS: 3,
  /** (instante da cena, nível): o acorde abre por cima e assenta; de 6,98 s em diante fica constante. */
  envoltoria: [
    [6.6, 0],
    [6.85, 1.35],
    [6.98, 1],
  ],
} as const

/** As frequências de todos os osciladores do loop (vozes, harmônicos e LFOs): o teste confere que cada uma fecha em 3 s. */
export function frequenciasDoLoop(): number[] {
  const L = SOM_DO_LOOP
  const vozes = L.notas.flatMap((f) => [f - L.desafino, f + L.desafino])
  return [...vozes, ...vozes.map((f) => 2 * f), L.respiracao.frequencia, L.brilho.frequencia]
}

/** O nível da envoltória do loop na cena (a mesma conta que o agendamento usa). */
export function envoltoriaDoLoop(x: number): number {
  const pontos = SOM_DO_LOOP.envoltoria
  if (x <= pontos[0][0]) return 0
  for (let i = 1; i < pontos.length; i++) {
    const [t1, v1] = pontos[i]
    if (x <= t1) {
      const [t0, v0] = pontos[i - 1]
      return v0 + ((v1 - v0) * (x - t0)) / (t1 - t0)
    }
  }
  return pontos[pontos.length - 1][1]
}

/** LFO senoidal com a fase escolhida: sin(2π f τ + fase), τ contado do começo dele (PeriodicWave sem normalizar). */
function lfoEmFase(ctx: BaseAudioContext, frequencia: number, fase: number): OscillatorNode {
  const osc = ctx.createOscillator()
  const real = new Float32Array([0, Math.sin(fase)])
  const imag = new Float32Array([0, Math.cos(fase)])
  osc.setPeriodicWave(ctx.createPeriodicWave(real, imag, { disableNormalization: true }))
  osc.frequency.value = frequencia
  return osc
}

/** Fontes do loop vivem até o reinício ou o fim do contexto: param muito depois de qualquer sessão. */
const LOOP_ATE_S = 3600

function lacoDoSom(s: Som, a: number, t: number, forca: number, reduzir: boolean) {
  const { ctx } = s
  const L = SOM_DO_LOOP
  const naCena = (x: number) => a + Math.max(0, x - t)
  const ate = a + LOOP_ATE_S
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, a)
  const [primeiro] = L.envoltoria
  if (t < primeiro[0]) {
    env.gain.setValueAtTime(0, naCena(primeiro[0]))
    for (const [x, v] of L.envoltoria.slice(1)) env.gain.linearRampToValueAtTime(forca * v, naCena(x))
  } else {
    // Ligado no meio (salto no tempo): entra macio em 0,35 s no nível de agora em diante.
    env.gain.linearRampToValueAtTime(forca * envoltoriaDoLoop(Number.POSITIVE_INFINITY), a + 0.35)
  }
  env.connect(s.r.seco)
  // A respiração: 1 + p · sin(2π x / 3), x = instante da cena (em fase com o balanço das pétalas).
  const respira = ctx.createGain()
  respira.gain.value = 1
  respira.connect(env)
  if (!reduzir) {
    const f = L.respiracao.frequencia
    const lfo = lfoEmFase(ctx, f, TAU * f * t)
    const k = ctx.createGain()
    k.gain.value = L.respiracao.profundidade
    lfo.connect(k)
    k.connect(respira.gain)
    comecar(s, lfo, a, ate)
  }
  L.notas.forEach((nota, i) => {
    for (const lado of [-1, 1] as const) {
      const f = nota + lado * L.desafino
      const p = ctx.createStereoPanner()
      p.pan.value = lado * (0.18 + 0.06 * i)
      const g = ctx.createGain()
      g.gain.value = i === 0 ? 1.15 : 0.85
      g.connect(p)
      p.connect(respira)
      const osc = ctx.createOscillator()
      osc.frequency.value = f
      osc.connect(g)
      const harmonico = ctx.createOscillator()
      harmonico.frequency.value = 2 * f
      const gh = ctx.createGain()
      gh.gain.value = L.harmonico
      harmonico.connect(gh)
      gh.connect(g)
      comecar(s, osc, a, ate)
      comecar(s, harmonico, a, ate)
    }
  })
  if (reduzir) return
  // O brilho úmido: nivel · sen²(π (x − 7) / 3) = nivel/2 − (nivel/2) · cos(2π (x − 7) / 3).
  const b = L.brilho
  const brilho = ctx.createGain()
  brilho.gain.value = b.nivel / 2
  const lfo = lfoEmFase(ctx, b.frequencia, TAU * b.frequencia * (t - LINHA_DA_PISTOLA.respira) + Math.PI / 2)
  const k = ctx.createGain()
  k.gain.value = -b.nivel / 2
  lfo.connect(k)
  k.connect(brilho.gain)
  const banda = filtro(ctx, 'bandpass', b.centro, 0.8)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(L.ruidoS)
  fonte.loop = true
  fonte.connect(banda)
  banda.connect(brilho)
  brilho.connect(env)
  comecar(s, fonte, a, ate)
  comecar(s, lfo, a, ate)
}

// ── A partitura ──────────────────────────────────────────────────────────────

type Toque =
  | { tipo: 'sopro' | 'arremesso' | 'chapada' | 'tinta' | 'redemoinho'; forca: number }
  | { tipo: 'gota' | 'bolha'; forca: number; pan: number; altura: number }

/** Um som antes do loop: começa em `quando`, termina (em zero) em `fim`, e manda `sala` para a sala. */
export interface EventoDoSom {
  nome: string
  quando: number
  fim: number
  sala: number
  toque: Toque
}

/** Pan pela posição x no desenho. */
const panDe = (x: number) => Math.max(-0.7, Math.min(0.7, ((x - CENTRO[0]) / CENTRO[0]) * 0.75))
/** Respingos menores que isso pousam sem som (são muitos: o som ficaria picotado). */
const RESPINGO_COM_SOM = 4
const BOLHAS = 9

/** Os sons antes do loop (puro: o teste confere que nada passa de 7,0 s nem deixa cauda de sala no loop). */
export function partituraDaPistola(reduzir: boolean): EventoDoSom[] {
  const L = LINHA_DA_PISTOLA
  const fator = reduzir ? 0.7 : 1
  const eventos: EventoDoSom[] = [{ nome: 'sopro', quando: 0, fim: 1.1, sala: 0.3, toque: { tipo: 'sopro', forca: 0.09 } }]
  if (!reduzir) {
    eventos.push({ nome: 'arremesso', quando: L.cabeca[0], fim: L.cabeca[1] + 0.06, sala: 0.15, toque: { tipo: 'arremesso', forca: 0.2 } })
    eventos.push({ nome: 'chapada', quando: L.cabeca[1], fim: L.cabeca[1] + 0.52, sala: 0.35, toque: { tipo: 'chapada', forca: 0.55 } })
    const rnd = semente(5150)
    RESPINGOS.forEach((r, k) => {
      if (r.raio < RESPINGO_COM_SOM) return
      eventos.push({ nome: `gota-${k}`, quando: r.pousa, fim: r.pousa + 0.14, sala: 0.4, toque: { tipo: 'gota', forca: 0.05 + 0.01 * r.raio, pan: panDe(r.x), altura: 850 + 700 * rnd() } })
    })
    for (let k = 0; k < BOLHAS; k++) {
      const quando = 1.45 + (k + 0.25 + 0.5 * rnd()) * ((4.75 - 1.45) / BOLHAS)
      eventos.push({ nome: `bolha-${k}`, quando, fim: quando + 0.2, sala: 0.25, toque: { tipo: 'bolha', forca: 0.07 + 0.04 * rnd(), pan: -0.3 + 0.7 * rnd(), altura: 120 + 70 * rnd() } })
    }
    const fatia = (L.pecas[1] - L.pecas[0]) / 3
    for (let k = 0; k < 3; k++) {
      const quando = L.pecas[0] + fatia * k
      eventos.push({ nome: `peca-${k}`, quando, fim: quando + 0.14, sala: 0.3, toque: { tipo: 'gota', forca: 0.035, pan: panDe(ANCORA_DA_CORRENTE[0]), altura: 1250 + 150 * k } })
    }
  }
  eventos.push({ nome: 'tinta', quando: L.poca[0] + 0.05, fim: 5.25, sala: 0.2, toque: { tipo: 'tinta', forca: 0.3 * fator } })
  eventos.push({ nome: 'redemoinho', quando: L.alvo[0], fim: L.alvo[1], sala: 0, toque: { tipo: 'redemoinho', forca: 0.12 * fator } })
  return eventos
}

function tocarEvento(s: Som, e: EventoDoSom, a: number) {
  const dur = e.fim - e.quando
  const q = e.toque
  switch (q.tipo) {
    case 'sopro':
      return sopro(s, a, dur, q.forca)
    case 'arremesso':
      return arremesso(s, a, dur, q.forca)
    case 'chapada':
      return chapada(s, a, dur, q.forca)
    case 'tinta':
      return tintaEspessa(s, a, dur, q.forca)
    case 'redemoinho':
      return redemoinho(s, a, dur, q.forca)
    case 'gota':
      return gota(s, a, q.forca, q.pan, q.altura, e.sala)
    case 'bolha':
      return bolha(s, a, q.forca, q.pan, q.altura)
  }
}

interface Pista {
  nome: string
  quando: number
  /** Passado disso (salto no tempo, som ligado no meio), a pista é dada como tocada, sem tocar. */
  ate: number
  tocar: (agora: number, t: number) => void
}

/** Pista que ficou para trás mais que isso não toca atrasada. */
const JANELA_DA_PISTA_S = 0.25
/** Volume geral: mais calmo que as outras logos. */
const VOLUME_DA_PISTOLA = 1.0
/** Nível do acorde do loop (antes do volume geral). */
const NIVEL_DO_LOOP = 0.045

function criarSomDaPistola(kitDoMotor: KitDeSom, reduzir: boolean) {
  const { ctx } = kitDoMotor
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -10
  limitador.knee.value = 6
  limitador.ratio.value = 8
  limitador.attack.value = 0.003
  limitador.release.value = 0.25
  limitador.connect(kitDoMotor.destino)
  const mestre = ctx.createGain()
  mestre.gain.value = VOLUME_DA_PISTOLA
  mestre.connect(limitador)
  const sala = respostaDaSala(ctx, SALA_S)

  function novaRodada(): Rodada {
    const saida = ctx.createGain()
    saida.connect(mestre)
    const seco = ctx.createGain()
    seco.connect(saida)
    const convolver = ctx.createConvolver()
    convolver.buffer = sala
    const retorno = ctx.createGain()
    retorno.gain.value = 0.35
    convolver.connect(retorno)
    retorno.connect(saida)
    return { saida, seco, sala: convolver, fontes: [] }
  }
  const s: Som = { ctx, r: novaRodada(), ruido: kitDoMotor.ruido, rnd: semente(613) }

  const pistas: Pista[] = partituraDaPistola(reduzir).map((e) => ({ nome: e.nome, quando: e.quando, ate: e.quando + JANELA_DA_PISTA_S, tocar: (a: number) => tocarEvento(s, e, a) }))
  // O loop entra mesmo ligado no meio: é ele que acompanha a logo respirando.
  pistas.push({ nome: 'loop', quando: SOM_DO_LOOP.quando, ate: LINHA_DA_PISTOLA.fim, tocar: (a, t) => lacoDoSom(s, a, t, NIVEL_DO_LOOP * (reduzir ? 0.8 : 1), reduzir) })

  const tocadas = new Set<string>()
  return {
    atualizar(t: number) {
      const agora = ctx.currentTime
      for (const p of pistas) {
        if (p.quando > t || tocadas.has(p.nome)) continue
        tocadas.add(p.nome)
        if (t <= p.ate) p.tocar(agora, t)
      }
    },
    reiniciar() {
      // Cala a rodada que estava tocando em 0,12 s e começa outra, limpa.
      const agora = ctx.currentTime
      const g = s.r.saida.gain
      segurarEm(g, agora)
      g.setValueAtTime(g.value, agora)
      g.linearRampToValueAtTime(0.0001, agora + 0.12)
      for (const fonte of s.r.fontes) {
        try {
          fonte.stop(agora + 0.15)
        } catch {
          // Já parada: nada a fazer.
        }
      }
      s.r = novaRodada()
      tocadas.clear()
    },
  }
}

const criar: CriarCena = criarCenaPistolaGirassol
export default criar

export { OBJETOS }
