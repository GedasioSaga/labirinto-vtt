/**
 * A CIDADE EM PEDAÇOS (P35): quem entra, volta ou ganha a planta de uma cidade grande recebe as casas, os fundos e as ruas aos poucos,
 * do que está perto da ficha dela para o que está longe. Inteira, a mensagem passava de 2 MB e segurava a fila de todo mundo. A sessão
 * continua sabendo tudo o que ela conhece: o passo dela esbarra na casa que ainda não chegou à tela. Nada diz a ela que falta algo.
 */
import { caixaDoBloco } from '../../lib/nevoa/cidadeEscondida'
import type { PlanMemory } from '../../lib/nevoa/tiposDaVista'
import type { MapData, RegionPoint } from '../../types/map'

/** Quanto de cidade nova cabe numa mensagem. */
export const NO_PEDACO = { casas: 1500, blocos: 400, trechos: 1000 } as const
/** Entre um pedaço e o seguinte, para o clique do mestre e as outras mensagens passarem. */
const ESPERA_DO_PEDACO_MS = 60
/** A página conta que aplica pedaços logo depois de entrar. A antiga nunca conta, e recebe o resto de uma vez. */
const ESPERA_DA_PAGINA_MS = 1500

/** Uma tela que ainda não tem a cidade toda que ela conhece, e daqui a quanto mandar o resto. */
export interface TelaPorCompletar {
  readonly clientId: string
  readonly emMs: number
}

type ComId = { readonly id: string }

/** O que cabe agora, na mesma ordem; a própria lista quando cabe tudo. `conta`: o que é da cidade. */
function pedacoDa<T extends ComId>(inteira: T[] | undefined, jaTem: readonly ComId[] | undefined, teto: number, conta: (item: T) => boolean = () => true): T[] | undefined {
  if (inteira === undefined || inteira.length <= teto || inteira === jaTem) return inteira
  const tem = new Set(jaTem?.map((item) => item.id))
  let novas = 0
  const cabem = inteira.filter((item) => tem.has(item.id) || !conta(item) || (novas += 1) <= teto)
  return cabem.length === inteira.length ? inteira : cabem
}

/** A tela dela só com o pedaço que cabe agora; `null` = cabe inteira. */
export function pedacoDaTela(tela: MapData, jaTem: MapData | null): MapData | null {
  const casasVistas = pedacoDa(tela.casasVistas, jaTem?.casasVistas, NO_PEDACO.casas)
  const quintalVisto = pedacoDa(tela.quintalVisto, jaTem?.quintalVisto, NO_PEDACO.blocos)
  // Na ordem do chão, que é a de desenho. Só as ruas contam: o resto do chão nunca espera.
  const floor = pedacoDa(tela.floor, jaTem?.floor, NO_PEDACO.trechos, (peca) => peca.shape.kind === 'corridor') ?? tela.floor
  if (casasVistas === tela.casasVistas && quintalVisto === tela.quintalVisto && floor === tela.floor) return null
  return { ...tela, casasVistas, quintalVisto, floor }
}

/** Os que ela já tem, como estavam; depois os que faltam, do mais perto das fichas dela para o mais longe. */
function pertoPrimeiro<T extends ComId>(lista: ReadonlyMap<string, T> | undefined, jaTem: readonly ComId[] | undefined, fichas: readonly RegionPoint[], lugar: (item: T) => RegionPoint): ReadonlyMap<string, T> | undefined {
  if (lista === undefined) return undefined
  const tem = new Set(jaTem?.map((item) => item.id))
  const longe = (item: T): number => {
    const p = lugar(item)
    return Math.min(...fichas.map((f) => Math.hypot(f.x - p.x, f.y - p.y)))
  }
  const [ficam, faltam] = [[...lista].filter(([id]) => tem.has(id)), [...lista].filter(([id]) => !tem.has(id))]
  const emOrdem = faltam.map((entrada) => ({ entrada, d: longe(entrada[1]) })).sort((a, b) => a.d - b.d)
  return new Map([...ficam, ...emOrdem.map(({ entrada }) => entrada)])
}

/** A lembrança dela com a cidade na ordem de envio: os recortes seguintes já saem nela, e cada pedaço só acrescenta no fim. */
export function planoPertoPrimeiro(plano: PlanMemory, jaTem: MapData | null, fichas: readonly RegionPoint[], grade: number): PlanMemory {
  const casas = pertoPrimeiro(plano.casas, jaTem?.casasVistas, fichas, (c) => ({ x: c.c[0] * grade, y: c.c[1] * grade }))
  const quintal = pertoPrimeiro(plano.quintal, jaTem?.quintalVisto, fichas, (b) => {
    const caixa = caixaDoBloco(b.id, grade)
    return caixa === null ? { x: Infinity, y: Infinity } : { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 }
  })
  return { ...plano, ...(casas === undefined ? {} : { casas }), ...(quintal === undefined ? {} : { quintal }) }
}

/** A lista do recorte na ordem da lembrança. */
export function naOrdemDoPlano<T extends ComId>(lista: T[] | undefined, plano: ReadonlyMap<string, unknown> | undefined): T[] | undefined {
  if (lista === undefined || plano === undefined) return lista
  const porId = new Map(lista.map((item) => [item.id, item]))
  return [...plano.keys()].flatMap((id) => porId.get(id) ?? [])
}

/** As telas que esperam o resto da cidade. `aplica`: a página desta conexão já disse que aplica pedaços. */
export function criarTelasPorCompletar({ aplica, temTela }: { readonly aplica: (clientId: string) => boolean; readonly temTela: (clientId: string) => boolean }) {
  const faltam = new Set<string>()
  return {
    marcar(clientId: string, falta: boolean): void {
      if (falta) faltam.add(clientId)
      else faltam.delete(clientId)
    },
    listar(): TelaPorCompletar[] {
      for (const clientId of faltam) if (!temTela(clientId)) faltam.delete(clientId)
      return [...faltam].map((clientId) => ({ clientId, emMs: aplica(clientId) ? ESPERA_DO_PEDACO_MS : ESPERA_DA_PAGINA_MS }))
    },
  }
}
