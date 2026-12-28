/**
 * AS ESTAÇÕES SEGUEM AS LINHAS (28/12/2026): apagar a linha leva a estação dela no mesmo Ctrl+Z; cortada, emendada ou aberta, ela fica no
 * mesmo lugar do chão e do mesmo lado (`acompanharALinha`, a conta dos trens). Chamada em todo `set` da store do mapa. Pura.
 */
import type { MapData, RegionPoint, Trilho } from '../types/map'
import type { Estacao } from '../types/mapa/estacoes'
import { acompanharALinha } from '../regras/ferrovia/acompanhar'
import { ALCANCE_DO_CLIQUE } from '../regras/ferrovia/estacao'
import { linhaDoTrilho, lugarNaLinha, maisPerto, posDoS } from '../regras/ferrovia/linha'
import { pecasDaEstacao } from '../regras/ferrovia/plataforma'

/** O mapa com estas estações; a lista vazia tira o campo, e o mapa volta a gravar como antes de haver estação. */
export function comEstacoes(map: MapData, estacoes: Estacao[]): MapData {
  if (estacoes.length > 0) return { ...map, estacoes }
  if (map.estacoes === undefined) return map
  const { estacoes: _fora, ...resto } = map
  return resto
}

/** Onde o clique do mestre põe a estação: no lugar da linha mais perto dele, com a plataforma do lado em que ele clicou. `null` = longe demais. */
export function estacaoNoClique(trilho: Trilho, ponto: RegionPoint, grid: number): Pick<Estacao, 'trilho' | 'pos' | 'lado'> | null {
  const linha = linhaDoTrilho(trilho, grid)
  const achou = maisPerto(linha, ponto)
  if (achou === null || achou.distancia > ALCANCE_DO_CLIQUE * grid) return null
  const { x, y, ang } = lugarNaLinha(linha, achou.s)
  const aDireita = (ponto.y - y) * Math.cos(ang) - (ponto.x - x) * Math.sin(ang) >= 0
  return { trilho: trilho.id, pos: posDoS(linha, achou.s), lado: aDireita ? 1 : -1 }
}

/** A estação cuja placa está neste ponto, num mapa de um piso só: até uma casa do meio dela. */
export function estacaoDaPlaca({ estacoes = [], trilhos, grid }: Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>, ponto: RegionPoint): Estacao | null {
  return (
    estacoes.find((e) => {
      const placa = pecasDaEstacao(e, trilhos, grid)?.placa
      return placa !== undefined && Math.hypot(placa.x - ponto.x, placa.y - ponto.y) <= grid
    }) ?? null
  )
}

const mesmoLugar = (a: Estacao, b: Estacao): boolean => a.trilho === b.trilho && a.pos === b.pos && a.lado === b.lado

export function comEstacoesNosTrilhos(antes: Pick<MapData, 'id' | 'trilhos' | 'estacoes'>, depois: MapData): MapData {
  if (depois.estacoes === undefined || antes.trilhos === depois.trilhos) return depois
  const linhas = new Map((depois.trilhos ?? []).map((t) => [t.id, t]))
  // Como nos trens: o passo que já traz outro lugar para a estação (o Ctrl+Z, o mestre que a mudou) sabe onde ela vai.
  const deAntes = new Map((antes.id === depois.id ? (antes.estacoes ?? []) : []).map((e) => [e.id, e]))
  let mudou = false
  const estacoes = depois.estacoes.flatMap((estacao) => {
    const era = deAntes.get(estacao.id)
    const aqui = { trilho: estacao.trilho, pos: estacao.pos, sentido: estacao.lado }
    // O lado vai como sentido: a linha que passou a andar ao contrário vira os dois, e a plataforma fica onde estava.
    const onde = era !== undefined && mesmoLugar(era, estacao) ? acompanharALinha(antes.trilhos ?? [], depois.trilhos ?? [], aqui, depois.grid) : aqui
    const linha = onde === null ? undefined : linhas.get(onde.trilho)
    if (onde === null || linha === undefined) {
      mudou = true
      return []
    }
    const nova: Estacao = { ...estacao, trilho: onde.trilho, pos: Math.min(onde.pos, linhaDoTrilho(linha, depois.grid).fim), lado: onde.sentido }
    if (mesmoLugar(nova, estacao)) return [estacao]
    mudou = true
    return [nova]
  })
  return mudou ? comEstacoes(depois, estacoes) : depois
}
