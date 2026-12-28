/** PÔR O TREM NA LINHA (28/12/2026): onde ele fica com a frente perto do clique, ou por que não cabe. */
import type { MapData, RegionPoint } from '../../types/map'
import type { Trem, Vagao } from '../../types/mapa/trens'
import { cabeNaLinha, linhaQueOTremPede, pontasNoPercurso, posicionar, sDentroDaLinha, type PoseDoVagao } from './composicao'
import { caminhoDoTrem } from './fila'
import { maisPerto } from './linha'
import { lugarDoTremNoMapa } from './naCena'
import { folgaDoCarro } from './naFrente'
import { daquiDoPercurso, type Percurso } from './percurso'
import { lugarNoMapa } from './quemVai'
import { ENTRE_TRENS } from './trem'

export type LugarParaOTrem =
  | { tipo: 'cabe'; onde: Pick<Trem, 'trilho' | 'pos' | 'sentido'> }
  /** `casas`: o tanto de linha que ele pede. */
  | { tipo: 'curta'; casas: number }
  | { tipo: 'ocupada' }
  /** De outro tipo, ou apagada. */
  | { tipo: 'outra-linha' }

const LINHA_DE_OUTRO: LugarParaOTrem = { tipo: 'outra-linha' }

/** Os dois trens, de para-choque a para-choque, guardam a distância que o trem que anda guarda do outro? */
function longeNoPercurso({ linha: { fechada, total } }: Percurso, a: readonly [number, number], b: readonly [number, number], grid: number): boolean {
  const folga = ENTRE_TRENS * grid
  // Na volta fechada o mesmo lugar tem outro número a cada volta, e a cauda pode ter ficado na de trás.
  const voltas = fechada && total > 0 ? [-2, -1, 0, 1, 2] : [0]
  return voltas.every((volta) => Math.max(...a) + folga <= Math.min(...b) + volta * total || Math.max(...b) + volta * total + folga <= Math.min(...a))
}

/** Dois carros de linhas diferentes, no cruzamento ou lado a lado: um encosta no outro? O primeiro é medido por discos da largura dele. */
function encostam(a: PoseDoVagao, b: PoseDoVagao, grid: number): boolean {
  const meio = Math.max(0, (a.comprimento - a.largura) / 2 / grid)
  const partes = Math.max(1, Math.ceil(meio * 2))
  for (let i = -partes; i <= partes; i += 1) if (folgaDoCarro(b, { ...lugarNoMapa(a, { frente: (meio * i) / partes, lado: 0 }, grid), raio: a.largura / 2 }) < 0) return true
  return false
}

function lugarEm(map: MapData, percurso: Percurso, pedido: { s: number; rumo: 1 | -1 }, vagoes: readonly Vagao[], menos: string | undefined): LugarParaOTrem {
  const { trilhos, grid } = map
  if (trilhos === undefined) return LINHA_DE_OUTRO
  if (!cabeNaLinha(percurso, vagoes, grid)) return { tipo: 'curta', casas: Math.ceil(linhaQueOTremPede(vagoes, percurso.bitola, percurso.linha.fechada)) }
  const s = sDentroDaLinha(percurso, vagoes, pedido.s, pedido.rumo, grid)
  const novos = posicionar(percurso, vagoes, s, pedido.rumo, grid)
  const pontas = (carros: readonly PoseDoVagao[], rumo: 1 | -1): readonly [number, number] => {
    const { nariz, cauda } = pontasNoPercurso(carros, rumo)
    return [nariz, cauda]
  }
  const ocupada = (map.trens ?? []).some((outro) => {
    const la = outro.id === menos ? null : lugarDoTremNoMapa(map, outro)
    if (la === null || la.percurso.piso !== percurso.piso) return false
    const carros = posicionar(la.percurso, outro.vagoes, la.s, la.rumo, grid)
    if (la.percurso === percurso) return !longeNoPercurso(percurso, pontas(novos, pedido.rumo), pontas(carros, la.rumo), grid)
    return novos.some((a) => carros.some((b) => encostam(a, b, grid)))
  })
  if (ocupada) return { tipo: 'ocupada' }
  const onde = daquiDoPercurso(percurso, trilhos, s, pedido.rumo, grid)
  return onde === null ? LINHA_DE_OUTRO : { tipo: 'cabe', onde }
}

/** `menos`: o próprio trem, quando ele muda de lugar. Os outros contam onde o mapa diz: o que anda já vem no lugar de agora. */
export function lugarParaOTrem(map: MapData, trilho: string, ponto: RegionPoint, vagoes: readonly Vagao[], menos?: string): LugarParaOTrem {
  const percurso = caminhoDoTrem(map.trilhos, { trilho, vagoes }, map.grid)
  return percurso === null ? LINHA_DE_OUTRO : lugarEm(map, percurso, { s: maisPerto(percurso.linha, ponto)?.s ?? 0, rumo: 1 }, vagoes, menos)
}

/** O trem com a frente a `s` do começo do caminho em que ele está, virado para o mesmo lado: o arrasto do mestre. */
export function lugarNestePonto(map: MapData, trem: Trem, s: number): LugarParaOTrem {
  const la = lugarDoTremNoMapa(map, trem)
  return la === null ? LINHA_DE_OUTRO : lugarEm(map, la.percurso, { s, rumo: la.rumo }, trem.vagoes, trem.id)
}

/** O trem onde ele está, com esta fila de vagões no lugar da dele. */
export function lugarComEstesVagoes(map: MapData, trem: Trem, vagoes: readonly Vagao[]): LugarParaOTrem {
  const la = lugarDoTremNoMapa(map, trem)
  return la === null ? LINHA_DE_OUTRO : lugarEm(map, la.percurso, la, vagoes, trem.id)
}
