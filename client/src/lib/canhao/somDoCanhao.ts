import type { SaidaDeSom } from '../sons/contexto'
import type { Voz } from '../sons/receitas'
import { tocarReceita } from '../sons/sintetizador'
import { atrasoDaBala, type Ponto } from '../../regras/canhao'
import type { TiroNaTela } from './desenhoDoTiro'

/**
 * OS SONS DO CANHÃO (25/12/2026; as receitas do protótipo aprovado, `docs/design/imersao/canhao/som.js`), sintetizados no
 * mesmo Web Audio dos outros sons: nada baixado. A partitura sai SÓ do tiro que está na tela de quem ouve: o que a luz
 * dela cortou não faz som, e o tremor sem ponto é um baque surdo, sem dizer de onde.
 *
 * Longe: mais baixo e mais abafado (`naDistancia`). Quem toca é `components/canhao/useSonsDoCanhao.ts`.
 */

const ruido = (tipo: 'lowpass' | 'highpass' | 'bandpass', hz: number, hzFim: number, duracao: number, pico: number, extra: { inicio?: number; ataque?: number; sustentar?: number } = {}): Voz => ({
  fonte: 'ruido', inicio: 0, ataque: 0.002, duracao, pico, filtro: { tipo, hz, hzFim, q: 0.8 }, ...extra,
})
const tom = (forma: 'sine' | 'triangle' | 'square', hzIni: number, hzFim: number, duracao: number, pico: number, extra: { inicio?: number; ataque?: number; sustentar?: number } = {}): Voz => ({
  fonte: 'osc', forma, hzIni, hzFim, inicio: 0, ataque: 0.002, duracao, pico, ...extra,
})

/** O estouro de um cano. `g` = tamanho: maior é mais grave e mais comprido; `f` = força. */
const estouro = (g: number, f: number): Voz[] => [
  ruido('highpass', 2200, 900, 0.05, 0.42 * f),
  ruido('lowpass', 1900 / g, 130 / g, 0.42 * g, 0.95 * f),
  tom('sine', 128 / g, 34 / Math.sqrt(g), 0.4 * g, 0.95 * f),
  tom('triangle', 210 / g, 70 / g, 0.16 * g, 0.35 * f),
  ruido('lowpass', 420 / g, 90 / g, 1.25 * g, 0.24 * f, { ataque: 0.05, inicio: 0.04 }),
]
/** As pedras que voltam para o chão depois da queda, em s. */
const PEDRAS = [0.16, 0.24, 0.29, 0.37, 0.46, 0.52, 0.63, 0.78]
/** Onde a bala cai: o baque, a terra que sobe e as pedras que voltam. */
const queda = (g: number, f: number): Voz[] => [
  ruido('lowpass', 1300 / g, 100 / g, 0.5 * g, 0.9 * f),
  tom('sine', 92 / g, 30 / Math.sqrt(g), 0.5 * g, 0.95 * f),
  ruido('bandpass', 700 / g, 320 / g, 0.5 * g, 0.3 * f, { inicio: 0.05, ataque: 0.04 }),
  ...PEDRAS.map((t, i) => ruido('bandpass', 1500 + ((i * 617) % 1500), 900, 0.05, 0.1 * f * (1 - i * 0.08), { inicio: t * Math.sqrt(g) })),
]

/** As receitas estão no nível do protótipo. Sem a mesa com compressor (`mesaDoCanhao.ts`), tudo desce isto para não estourar. */
const NIVEL_SEM_MESA = 0.3

const RECEITAS_DO_CANHAO = {
  muralha: estouro(1, 1),
  morteiro: [...estouro(0.85, 0.8), tom('sine', 310, 150, 0.12, 0.3)],
  gigante: estouro(1.9, 1.15),
  orgao: estouro(0.62, 0.5),
  antiaereo: estouro(0.42, 0.42),
  jato: [
    ruido('bandpass', 420, 620, 1.35, 0.55, { ataque: 0.12, sustentar: 1 }),
    ruido('lowpass', 260, 180, 1.5, 0.6, { ataque: 0.08, sustentar: 1.2 }),
    ruido('highpass', 3400, 2600, 1.2, 0.07, { ataque: 0.1, sustentar: 0.8 }),
    ruido('lowpass', 900, 90, 0.3, 0.5),
  ],
  cai: queda(1, 0.9),
  caiGrande: queda(1.8, 1.15),
  caiMiudo: [ruido('lowpass', 1800, 400, 0.14, 0.32), tom('sine', 240, 90, 0.1, 0.22)],
  /** A bala em arco assobia caindo. */
  assobio: [tom('sine', 1380, 520, 0.95, 0.085, { ataque: 0.35, sustentar: 0.3 }), ruido('bandpass', 1700, 700, 0.95, 0.035, { ataque: 0.4, sustentar: 0.27 })],
  /** O que se sente sem ver: grave e surdo. */
  longeNoEscuro: [ruido('lowpass', 260, 70, 0.7, 0.75, { ataque: 0.02 }), tom('sine', 66, 34, 0.55, 0.8)],
  dente: [ruido('bandpass', 2300, 1700, 0.022, 0.3), tom('triangle', 340, 240, 0.02, 0.12)],
  denteGrosso: [ruido('bandpass', 1200, 800, 0.035, 0.36), tom('triangle', 170, 110, 0.04, 0.24)],
  /** O clique que marca o lugar do tiro. */
  gatilho: [ruido('bandpass', 1900, 1200, 0.03, 0.42), tom('square', 130, 80, 0.03, 0.12)],
  assenta: [tom('triangle', 190, 92, 0.13, 0.46), ruido('bandpass', 950, 600, 0.06, 0.4), tom('sine', 640, 610, 0.18, 0.06)],
  fechou: [tom('sine', 880, 880, 0.06, 0.12), tom('sine', 1320, 1320, 0.09, 0.12, { inicio: 0.06 })],
  recusa: [tom('triangle', 170, 130, 0.09, 0.22), tom('triangle', 140, 104, 0.11, 0.22, { inicio: 0.1 })],
  pronto: [ruido('bandpass', 800, 500, 0.06, 0.4), tom('triangle', 240, 130, 0.14, 0.34), tom('sine', 720, 700, 0.22, 0.08, { inicio: 0.05 }), ruido('bandpass', 1500, 1100, 0.03, 0.3, { inicio: 0.09 })],
} as const satisfies Record<string, readonly Voz[]>

export type SomDoCanhao = keyof typeof RECEITAS_DO_CANHAO
export type Ouvidos = readonly Ponto[] | 'perto'

export interface Toque {
  readonly som: SomDoCanhao
  /** Quando toca, em s depois do disparo. */
  readonly em: number
  /** De quem ouve até o som, em casas. */
  readonly casas: number
  /** Força do toque (1 = a da receita). */
  readonly vol?: number
  /** Mais grave ou mais agudo (1 = o da receita). */
  readonly afina?: number
}

/** Quanto o assobio dura antes da queda, em s. */
const ASSOBIO_S = 0.95
/** O tremor mais forte (px) soa inteiro no escuro. */
const TREMOR_CHEIO_PX = 12
/** Uma área maior que isto cai com o som grande, em casas. */
const QUEDA_GRANDE_CASAS = 3
/** Quem ouve sem ficha à vista (olha outro andar): longe. */
const SEM_FICHA_CASAS = 40
/** O leque solta nove balas quase juntas: cinco sons bastam. */
const SONS_DO_LEQUE = 5

/**
 * O que UMA tela ouve de um tiro, na hora de cada coisa. `ouvidos` = as fichas dela, ou `perto` (o mestre).
 */
export function partituraDoTiro(tiro: Pick<TiroNaTela, 'modelo' | 'forma' | 'voo' | 'area' | 'quedas' | 'origem' | 'tremor' | 'efeitos'>, ouvidos: Ouvidos, grid: number): Toque[] {
  const forca = tiro.efeitos?.som ?? 1
  if (forca === 0) return []
  const ate = (p: Ponto) => (ouvidos === 'perto' ? 0 : Math.min(SEM_FICHA_CASAS, ...ouvidos.map((o) => Math.hypot(o.x - p.x, o.y - p.y) / grid)))
  const toques: Toque[] = []
  const { modelo, forma, origem, quedas, voo } = tiro
  if (origem !== undefined) {
    const casas = ate(origem)
    const vezes = forma === 'leque' ? SONS_DO_LEQUE : forma === 'rajada' ? 3 : 1
    for (let i = 0; i < vezes; i++) toques.push({ som: modelo, em: forma === 'leque' ? i * 0.062 : atrasoDaBala(forma, i), casas, ...(forma === 'leque' ? { vol: 0.8, afina: 1 + ((i * 7) % 5) * 0.05 } : {}) })
  }
  if (forma !== 'jato') {
    const som: SomDoCanhao = forma === 'leque' || forma === 'rajada' ? 'caiMiudo' : tiro.area > QUEDA_GRANDE_CASAS ? 'caiGrande' : 'cai'
    quedas.slice(0, SONS_DO_LEQUE).forEach((q, i) => {
      const casas = ate(q)
      const em = voo + atrasoDaBala(forma, i)
      if (forma === 'arco') toques.push({ som: 'assobio', em: Math.max(0, em - ASSOBIO_S), casas, ...(modelo === 'gigante' ? { vol: 1.3, afina: 0.72 } : {}) })
      toques.push({ som, em, casas })
    })
  }
  // Sentiu e não viu cair: o baque, pela força que chegou, na hora em que o chão treme.
  if (quedas.length === 0 && tiro.tremor !== undefined) toques.push({ som: 'longeNoEscuro', em: voo, casas: 0, vol: Math.min(1, tiro.tremor.px / TREMOR_CHEIO_PX) })
  return forca === 1 ? toques : toques.map((toque) => ({ ...toque, vol: (toque.vol ?? 1) * forca }))
}

/** Longe: o volume cai à metade a 20 casas, e o agudo some (de 16 kHz a 700 Hz). */
export function naDistancia(casas: number): { readonly volume: number; readonly corteHz: number } {
  return { volume: 1 / (1 + casas / 20), corteHz: Math.min(16000, Math.max(700, 16000 / (1 + casas * 0.28))) }
}

function vozesDoToque({ som, em, casas, vol = 1, afina = 1 }: Toque, nivel: number): Voz[] {
  const forca = nivel * vol * naDistancia(casas).volume
  return RECEITAS_DO_CANHAO[som].map((bruta) => {
    const voz: Voz = bruta
    const comum = { inicio: voz.inicio + em, pico: voz.pico * forca }
    const filtro = voz.filtro === undefined ? undefined : { ...voz.filtro, hz: voz.filtro.hz * afina, ...(voz.filtro.hzFim === undefined ? {} : { hzFim: voz.filtro.hzFim * afina }) }
    return voz.fonte === 'osc' ? { ...voz, ...comum, hzIni: voz.hzIni * afina, ...(voz.hzFim === undefined ? {} : { hzFim: voz.hzFim * afina }), ...(filtro === undefined ? {} : { filtro }) } : { ...voz, ...comum, ...(filtro === undefined ? {} : { filtro }) }
  })
}

/** Toca os toques na saída, cada um com o corte da distância dele. `nivel` = 1 quando a saída é a mesa do canhão. Nunca lança. */
export function tocarToques<N>(saida: SaidaDeSom<N>, toques: readonly Toque[], volume: number, nivel = NIVEL_SEM_MESA): void {
  for (const toque of toques) {
    const corte = saida.ctx.createBiquadFilter()
    corte.type = 'lowpass'
    corte.frequency.setValueAtTime(naDistancia(toque.casas).corteHz, saida.ctx.currentTime)
    corte.connect(saida.mestre)
    // O filtro entra no lugar do mestre: a receita não sabe que está longe.
    const entrada = saida.ctx.createGain()
    entrada.connect(corte)
    tocarReceita({ ctx: saida.ctx, mestre: entrada }, vozesDoToque(toque, nivel), volume)
  }
}
