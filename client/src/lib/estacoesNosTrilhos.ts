/**
 * AS ESTAÇÕES SEGUEM AS LINHAS (28/12/2026): apagar a linha leva a estação dela no mesmo Ctrl+Z; cortada, emendada ou aberta, ela fica no
 * mesmo lugar do chão e do mesmo lado (`acompanharALinha`, a conta dos trens). Chamada em todo `set` da store do mapa. Pura.
 */
import type { MapData, RegionPoint, Trilho } from '../types/map'
import type { Estacao } from '../types/mapa/estacoes'
import { acompanharALinha } from '../regras/ferrovia/acompanhar'
import { cabeNaLinha, comprimentoDoTrem, FOLGA_DA_PONTA } from '../regras/ferrovia/composicao'
import { ALCANCE_DO_CLIQUE } from '../regras/ferrovia/estacao'
import { caminhoDoTrem } from '../regras/ferrovia/fila'
import { linhaDoTrilho, lugarNaLinha, maisPerto, posDoS } from '../regras/ferrovia/linha'
import { daquiDoPercurso, noPercurso, percursoDoTrem, type Percurso } from '../regras/ferrovia/percurso'
import { pecasDaEstacao, PLATAFORMA, pontoNosPedacos } from '../regras/ferrovia/plataforma'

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

const DE_FABRICA = /^Estação ([0-9]+)$/

/** O maior número mais um, e não quantas há nem o primeiro livre: apagar a Estação 2 não ressuscita o nome dela noutro lugar. */
export function nomeDaProximaEstacao(estacoes: readonly Pick<Estacao, 'nome'>[] | undefined): string {
  return `Estação ${1 + Math.max(0, ...(estacoes ?? []).map(({ nome }) => Number(DE_FABRICA.exec(nome.trim())?.[1] ?? 0)))}`
}

/** Mexida menor que isto (casas) é só a conta. */
const JA_ESTA_LA = 0.05

/** O que tem de caber em volta da marca, em casas: a plataforma ou, sendo mais comprido, o maior trem que passa ali. */
function comprimentoNaMarca(plataforma: number | undefined, percurso: Percurso, { trilhos, trens = [], grid }: Pick<MapData, 'trilhos' | 'trens' | 'grid'>): number {
  const passamAli = trens.filter((t) => caminhoDoTrem(trilhos, t, grid) === percurso && cabeNaLinha(percurso, t.vagoes, grid))
  // Sem desenho, a estação vale pela plataforma de fábrica, como para quem espera nela.
  return Math.max(plataforma === undefined || plataforma === 0 ? PLATAFORMA.fabrica : plataforma, ...passamAli.map((t) => comprimentoDoTrem(t.vagoes, percurso.bitola)))
}

/**
 * Para onde a estação tem de ir para a plataforma dela e os trens dali caberem inteiros na linha aberta, e a quantas casas da ponta isso
 * fica: ali o trem para com o meio dele na marca. Na linha curta demais, o meio dela. `null` = já cabe onde está, ou a linha é uma volta.
 */
export function longeDaPonta(estacao: Pick<Estacao, 'trilho' | 'pos' | 'lado' | 'plataforma'>, map: Pick<MapData, 'trilhos' | 'trens' | 'grid'>): { onde: Pick<Estacao, 'trilho' | 'pos' | 'lado'>; casas: number } | null {
  const { trilhos, grid } = map
  const percurso = percursoDoTrem(trilhos, estacao.trilho, grid)
  // O lado vai como sentido, como em `comEstacoesNosTrilhos`.
  const aqui = percurso === null || trilhos === undefined || percurso.linha.fechada ? null : noPercurso(percurso, trilhos, { trilho: estacao.trilho, pos: estacao.pos, sentido: estacao.lado }, grid)
  if (percurso === null || trilhos === undefined || aqui === null) return null
  const { total } = percurso.linha
  const margem = Math.min(total / 2, (comprimentoNaMarca(estacao.plataforma, percurso, map) / 2 + FOLGA_DA_PONTA) * grid)
  const s = Math.min(total - margem, Math.max(margem, aqui.s))
  const la = Math.abs(s - aqui.s) < JA_ESTA_LA * grid ? null : daquiDoPercurso(percurso, trilhos, s, aqui.rumo, grid)
  return la === null ? null : { onde: { trilho: la.trilho, pos: la.pos, lado: la.sentido }, casas: Math.round(Math.min(s, total - s) / grid) }
}

/** A estação deste ponto, num mapa de um piso só: a placa, até uma casa do meio dela, ou o piso da plataforma. */
export function estacaoNoPonto({ estacoes = [], trilhos, grid }: Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>, ponto: RegionPoint): Estacao | null {
  return (
    estacoes.find((e) => {
      const pecas = pecasDaEstacao(e, trilhos, grid)
      return pecas !== null && (Math.hypot(pecas.placa.x - ponto.x, pecas.placa.y - ponto.y) <= grid || pontoNosPedacos(pecas.pedacos, ponto, grid))
    }) ?? null
  )
}

/** O percurso da estação e onde ela está nele; `null` = a linha não está mais aqui. */
function daEstacao({ trilhos, grid }: Pick<MapData, 'trilhos' | 'grid'>, { trilho, pos, lado }: Estacao) {
  const percurso = percursoDoTrem(trilhos, trilho, grid)
  // O lado vai como sentido, como em `comEstacoesNosTrilhos`.
  const aqui = percurso === null || trilhos === undefined ? null : noPercurso(percurso, trilhos, { trilho, pos, sentido: lado }, grid)
  return percurso === null || trilhos === undefined || aqui === null ? null : { percurso, trilhos, aqui }
}

/** Quanto a estação está à frente, pela linha, do ponto em que o mestre a pegou: sem isto ela pularia para debaixo do ponteiro. */
export function folgaDaEstacao(map: Pick<MapData, 'trilhos' | 'grid'>, estacao: Estacao, ponto: RegionPoint): number | null {
  const dela = daEstacao(map, estacao)
  const perto = dela === null ? null : maisPerto(dela.percurso.linha, ponto)
  return dela === null || perto === null ? null : dela.aqui.s - perto.s
}

/** A estação levada pela linha até o ponteiro, do mesmo lado do trilho e sem a plataforma passar da ponta. Passa para a linha ligada a esta. */
export function estacaoPelaLinha(map: Pick<MapData, 'trilhos' | 'trens' | 'grid'>, estacao: Estacao, ponto: RegionPoint, folga: number): Estacao {
  const dela = daEstacao(map, estacao)
  const perto = dela === null ? null : maisPerto(dela.percurso.linha, ponto)
  const la = dela === null || perto === null ? null : daquiDoPercurso(dela.percurso, dela.trilhos, perto.s + folga, dela.aqui.rumo, map.grid)
  if (la === null) return estacao
  const nova: Estacao = { ...estacao, trilho: la.trilho, pos: la.pos, lado: la.sentido }
  return { ...nova, ...longeDaPonta(nova, map)?.onde }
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
