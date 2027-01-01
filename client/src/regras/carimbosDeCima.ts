/**
 * OS CARIMBOS VISTOS DE CIMA, para as regras (22/12/2026, item 16): centrados no ponto do clique e medidos em casas. Só
 * dado, sem importar desenho: a caixa do clique (`lib/carimbos.ts`), a sombra (`regras/sombra/alturas.ts`), a barreira
 * (`lib/carimbosQueBarram.ts`) e a ordem do desenho leem daqui. A fonte é uma só, `carimbos/pintados/tabela.ts`.
 */
import { FAMILIAS_VISTAS_DE_CIMA } from '../carimbos/pintados/tabela'
import { CASAS_DA_PEDRA, lerSolta, origemDaSolta } from './soltas/tipos'

export interface CarimboDeCima {
  /** O lado natural, em casas. */
  readonly casas: number
  /** A altura em casas; 0 = rente ao chão, sem sombra. */
  readonly altura: number
  /** O andar dele (`ANDAR_DO_CARIMBO`). */
  readonly andar: number
  /** Encosta na parede, na água ou na árvore: nasce no giro 0, e não num giro sorteado. */
  readonly ladoCerto: boolean
  /** A peça de linha (`TracoDoCarimbo.fio`) gira no ângulo de verdade e alterna estes desenhos; 0 = o giro escolhe entre os oito. */
  readonly desenhos: number
}

/**
 * De baixo para cima: a mancha do chão, o miúdo caído (folha, pedrinha), o platô, o que está de pé (a moita, a pedra e
 * todo carimbo de antes, visto de lado), a copa e o que está no ar (a sombra da nuvem, o facho de luz, o vaga-lume), que
 * passa por cima até do móvel e da ficha, com a cobertura das copas ligada ou não. Dentro do mesmo andar vale o norte-sul.
 * Só quem é do mesmo andar disputa espaço no spray: a folha cai debaixo da copa.
 */
export const ANDAR_DO_CARIMBO = { mancha: -3, miudo: -2, plato: -1, dePe: 0, copa: 1, ar: 2 } as const

const POR_TIPO: ReadonlyMap<string, CarimboDeCima> = new Map(
  FAMILIAS_VISTAS_DE_CIMA.flatMap(({ andar, pecas }) =>
    Object.entries(pecas).map(
      ([id, { casas, altura, ladoCerto, traco }]) =>
        [
          id,
          { casas, altura, andar: ANDAR_DO_CARIMBO[andar ?? (altura === 0 ? 'miudo' : 'dePe')], ladoCerto: ladoCerto === true, desenhos: traco?.fio?.desenhos ?? 0 },
        ] as const,
    ),
  ),
)

/** A ficha do visto de cima; `undefined` = o carimbo de antes, visto de lado, com o pé no clique (e o importado). */
export function carimboDeCima(tipo: string): CarimboDeCima | undefined {
  return POR_TIPO.get(tipo) ?? daSolta(tipo)
}

const soltas = new Map<string, CarimboDeCima>()
/** A planta ou pedra que o mestre pegou do relevo ou da caverna: a medida do carimbo de onde o desenho saiu, e nunca por cima da ficha. */
function daSolta(tipo: string): CarimboDeCima | undefined {
  const pronta = soltas.get(tipo)
  if (pronta !== undefined) return pronta
  const s = lerSolta(tipo)
  if (s === null) return undefined
  const origem = origemDaSolta(s)
  const base = origem === null ? undefined : POR_TIPO.get(origem)
  const ficha = { casas: base?.casas ?? CASAS_DA_PEDRA, altura: s.de === 'relevo' ? (base?.altura ?? 0) : 0, andar: ANDAR_DO_CARIMBO.dePe, ladoCerto: true, desenhos: 0 }
  soltas.set(tipo, ficha)
  return ficha
}

export function andarDoCarimbo(tipo: string): number {
  return carimboDeCima(tipo)?.andar ?? ANDAR_DO_CARIMBO.dePe
}

export function estaNoAr(tipo: string): boolean {
  return andarDoCarimbo(tipo) === ANDAR_DO_CARIMBO.ar
}
