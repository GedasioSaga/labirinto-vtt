/**
 * MUDAR OS TRILHOS PELA TELA (28/12/2026): o que a ferramenta e o painel fazem numa linha que já existe. Antes de cada mudança o mapa guarda
 * onde cada trem está agora: gravado há até 5 s, o corte o acharia na metade errada da linha, e o Ctrl+Z o traria para trás.
 */
import { BITOLA_DE_FABRICA, bitolaValida } from '../regras/ferrovia/tabelas'
import { temTremSoNasLigadas } from '../regras/ferrovia/acompanhar'
import { comCurvasAbertas } from '../regras/ferrovia/ajuste'
import { comPontasLigadas, linhasLigadas } from '../regras/ferrovia/malha'
import { raioPedidoNaLinha } from '../regras/ferrovia/raio'
import { cortarTrecho } from '../regras/ferrovia/trechos'
import { temTremNoTrecho } from '../regras/ferrovia/tremNoTrecho'
import type { RegionPoint, TipoDoTrilho, Trilho } from '../types/map'
import { useFerramentaDosTrilhos } from './ferramentaDosTrilhos'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'
import { guardarOsTrensDeAgora } from './trensStore'

/** Um passo do desfazer. `juntar`: a régua arrastada é um passo só. `false` = nada mudou, ou a mudança foi recusada com aviso. */
export function trocarOsTrilhos(trocar: (trilhos: readonly Trilho[]) => Trilho[], juntar?: string): boolean {
  guardarOsTrensDeAgora()
  return useMapStore.getState().trocarTrilhos(trocar, juntar)
}

export function apagarOTrilho(id: string): void {
  guardarOsTrensDeAgora()
  useMapStore.getState().apagarTrilho(id)
}

/** Tira o pedaço de `posA` a `posB`. Debaixo de um trem é recusado, com aviso; apagar a linha inteira leva o trem junto, no mesmo Ctrl+Z. */
export function apagarOTrecho(trilho: Trilho, posA: number, posB: number): boolean {
  guardarOsTrensDeAgora()
  const { map, trocarTrilhos } = useMapStore.getState()
  const sobras = cortarTrecho(trilho, posA, posB, map.grid, () => crypto.randomUUID())
  if (sobras.length > 0 && temTremNoTrecho(map, trilho, posA, posB)) {
    useToastStore.getState().push('info', 'Há um trem em cima deste trecho. Mude o trem de lugar antes.', undefined, { chave: 'trem-no-trecho' })
    return false
  }
  return trocarTrilhos((trilhos) => trilhos.flatMap((t) => (t.id === trilho.id ? sobras : [t])))
}

/**
 * O tipo novo traz a bitola de fábrica dele. Com `mudarAsLigadas`, as linhas ligadas mudam no mesmo passo; sem, elas se soltam, com aviso.
 * O trem de uma ligada, que esta ficha não mostra, sumiria do mapa sem ninguém notar: aí a troca de tipo é recusada.
 */
export function mudarTipoEBitola(trilho: Trilho, mudanca: { tipo: TipoDoTrilho } | { bitola: number }, juntar?: string): void {
  const { mudarAsLigadas, escolher } = useFerramentaDosTrilhos.getState()
  const { map } = useMapStore.getState()
  const { trilhos = [], grid } = map
  const tipo = 'tipo' in mudanca ? mudanca.tipo : trilho.tipo
  const bitola = 'tipo' in mudanca ? BITOLA_DE_FABRICA[mudanca.tipo] : bitolaValida(mudanca.bitola)
  const ligadas = linhasLigadas(trilhos, trilho.id, grid)
  if (tipo !== trilho.tipo && mudarAsLigadas && temTremSoNasLigadas(map, trilho.id, ligadas)) {
    useToastStore.getState().push('info', 'Uma linha ligada a esta tem um trem, e ele sumiria do mapa. Tire o trem de lá, ou desligue a chave das linhas ligadas antes.', undefined, { chave: 'trem-na-ligada' })
    return
  }
  const muda = (t: Trilho): boolean => (t.id === trilho.id || (mudarAsLigadas && ligadas.has(t.id))) && (t.tipo !== tipo || t.bitola !== bitola)
  const mudou = trocarOsTrilhos((todos) => todos.map((t) => (muda(t) ? { ...t, tipo, bitola } : t)), juntar === undefined ? undefined : `${trilho.id}-${juntar}`)
  // Recusada, a próxima linha continua nascendo igual a esta.
  if (!mudou) return
  escolher({ id: trilho.id, tipo, bitola })
  const ficaram = linhasLigadas(useMapStore.getState().map.trilhos ?? [], trilho.id, grid).size
  if (ficaram >= ligadas.size) return
  const quais = ligadas.size === 1 ? 'A linha ligada se soltou desta' : `As ${ligadas.size} linhas ligadas se soltaram desta`
  // Com chave: a régua da bitola passa por aqui a cada passo do arrasto.
  useToastStore.getState().push('info', `${quais}: para se ligarem, elas precisam do mesmo tipo e da mesma bitola.`, undefined, { chave: 'linhas-soltas' })
}

/** A linha em que alguma curva não abriu, e o raio que se pedia: mudou uma coisa ou outra, vale tentar de novo. */
export interface LinhaSemEspaco {
  readonly pontos: readonly RegionPoint[]
  readonly raio: number
}

/** "Abrir as curvas" da linha, com as pontas ligadas a ela indo junto. `null` = todas abriram. */
export function abrirAsCurvas(trilho: Trilho): LinhaSemEspaco | null {
  const { map } = useMapStore.getState()
  const raio = raioPedidoNaLinha(map, trilho)
  const { trilho: aberta, naoCabem } = comCurvasAbertas(trilho, raio, map.grid)
  // Nada abriu: nenhum passo no desfazer.
  if (aberta !== trilho) trocarOsTrilhos((trilhos) => comPontasLigadas(trilhos, trilhos.map((t) => (t.id === trilho.id ? aberta : t)), new Set([trilho.id]), map.grid))
  if (naoCabem === 0) return null
  const agora = useMapStore.getState().map.trilhos?.find((t) => t.id === trilho.id) ?? trilho
  return { pontos: agora.pontos, raio }
}
