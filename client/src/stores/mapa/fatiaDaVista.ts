/**
 * Fatia da store do mapa: A VISTA DO JOGADOR (`types/mapa/vista.ts`): o retrato do prédio, o fundo da cena e as
 * aberturas para o andar de baixo, cada mudança com desfazer. O ajuste que se arrasta (divisa, imagem no quadro)
 * junta os passos pela `typingKey`, como o texto digitado.
 */
import type { AberturaParaBaixo, LadoDeFora, MapData, RetratoDoPredio } from '../../types/map'
import { ABERTURAS_MAX as TETO_DE_ABERTURAS } from '../../lib/doMapFile/vistaDoArquivo'
import type { ContextoDaStore } from './contexto'

/** O que o painel muda numa abertura. */
export type MudancaDaAbertura = Partial<Omit<AberturaParaBaixo, 'id' | 'pontos'>>

export interface AcoesDaVista {
  /** O retrato desta cena (o mais novo entre os andares vale: `em` sobe agora). `undefined` tira. */
  setRetratoDoPredio: (retrato: Omit<RetratoDoPredio, 'em'> | undefined, juntar?: string) => void
  setLadoDeFora: (fora: LadoDeFora | undefined, juntar?: string) => void
  /** Faz do abismo (buraco) ou da Sala (sacada) uma abertura para o andar de baixo, com o mesmo id e os mesmos pontos. Devolve o id, ou `null`. */
  porAberturaEm: (origemId: string) => string | null
  mudarAbertura: (id: string, mudanca: MudancaDaAbertura, juntar?: string) => void
  tirarAbertura: (id: string) => void
}

const comAberturas = (map: MapData, lista: AberturaParaBaixo[]): MapData => {
  if (lista.length > 0) return { ...map, aberturas: lista }
  const { aberturas: _fora, ...resto } = map
  return resto
}

export function criarFatiaDaVista(ctx: ContextoDaStore): AcoesDaVista {
  const { get, withHistory } = ctx
  return {
    setRetratoDoPredio: (retrato, juntar) =>
      withHistory((map) => {
        if (retrato !== undefined) return { ...map, retrato: { ...retrato, em: Date.now() } }
        const { retrato: _fora, ...resto } = map
        return resto
      }, juntar),
    setLadoDeFora: (fora, juntar) =>
      withHistory((map) => {
        if (fora !== undefined) return { ...map, ladoDeFora: fora }
        const { ladoDeFora: _fora, ...resto } = map
        return resto
      }, juntar),
    porAberturaEm: (origemId) => {
      const { map } = get()
      if ((map.aberturas ?? []).some((a) => a.id === origemId)) return origemId
      if ((map.aberturas ?? []).length >= TETO_DE_ABERTURAS) return null
      const abismo = (map.abismos ?? []).find((a) => a.id === origemId)
      const sala = map.regions.find((r) => r.id === origemId)
      const pontos = abismo?.pontos ?? sala?.points ?? []
      if (pontos.length < 3) return null
      const tipo = abismo !== undefined ? 'buraco' : 'sacada'
      const nova: AberturaParaBaixo = { id: origemId, tipo, pontos: pontos.map((p) => ({ x: p.x, y: p.y })), fundo: 'andar', mostrar: 'parada', deOnde: 'beira', altura: 'media' }
      withHistory((m) => comAberturas(m, [...(m.aberturas ?? []), nova]))
      return origemId
    },
    mudarAbertura: (id, mudanca, juntar) => withHistory((m) => comAberturas(m, (m.aberturas ?? []).map((a) => (a.id === id ? { ...a, ...mudanca } : a))), juntar),
    tirarAbertura: (id) => withHistory((m) => comAberturas(m, (m.aberturas ?? []).filter((a) => a.id !== id))),
  }
}
