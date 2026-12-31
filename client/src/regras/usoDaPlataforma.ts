/**
 * QUEM MANDA NA PLATAFORMA (31/12/2026): a que o painel da Sala comanda, a que a jogadora alcança e aonde ela a manda, e o que muda no
 * mapa quando ela anda. A mesma conta para o mestre, para o botão da jogadora e para quem confere o pedido dela. Pura.
 */
import { tokenRadiusOf } from '../lib/doorReach'
import { ITEM_REACH_CELLS } from '../lib/items'
import { comFichaNoPiso, pisoDe } from '../lib/pisos'
import { distanciaAoObjeto } from '../lib/retanguloDoObjeto'
import type { MapData, Region, Token } from '../types/map'
import type { Plataforma, PlataformaVista } from '../types/mapa/plataformas'
import { alcancaNaTela } from './colheita/alcance'
import type { MapaDaMao, PecaNoMapa } from './maoNaPeca'
import { dentroDoPoligono } from './olharParaBaixo'
import { pontoNaPlataforma, type PlanoDaViagem } from './plataforma'

type AreaDaPlataforma = Pick<Plataforma, 'x' | 'y' | 'largura' | 'altura'>
type FichaPerto = Pick<Token, 'x' | 'y' | 'size' | 'piso'>

const meioDa = (p: AreaDaPlataforma): { x: number; y: number } => ({ x: p.x + p.largura / 2, y: p.y + p.altura / 2 })
/** A plataforma como peça, para a régua da mão. */
const comoPeca = (p: AreaDaPlataforma): PecaNoMapa => ({ ...meioDa(p), width: p.largura, height: p.altura, rotation: 0 })

/**
 * A plataforma que o painel desta Sala comanda: a que o mestre pôs nela ou, sem essa, a que passa por dentro dela e para no andar dela (a do
 * lugar pronto, que nasce sem sala, e a de outro andar do mesmo poço).
 */
export function plataformaDaSala(plataformas: readonly Plataforma[] | undefined, sala: Pick<Region, 'id' | 'points' | 'piso'>): Plataforma | undefined {
  return plataformas?.find((p) => p.sala === sala.id) ?? plataformas?.find((p) => p.paradas.includes(pisoDe(sala)) && dentroDoPoligono(meioDa(p), sala.points))
}

/** A ficha está em cima dela ou encostada nela, sem olhar parede: é só o que decide se a lista de andares vai na tela. */
export function pertoDaPlataforma(p: AreaDaPlataforma, ficha: Pick<Token, 'x' | 'y' | 'size'>, grid: number): boolean {
  return pontoNaPlataforma(p, ficha) || distanciaAoObjeto(comoPeca(p), ficha) <= tokenRadiusOf(ficha, grid) + ITEM_REACH_CELLS * grid
}

/** A mão da ficha chega nela: em cima, ou ao lado sem parede no meio. */
export function alcancaAPlataforma(p: AreaDaPlataforma, ficha: FichaPerto, map: MapaDaMao): boolean {
  return pontoNaPlataforma(p, ficha) || alcancaNaTela(comoPeca(p), ficha, map)
}

/** Aonde ela pode mandar a plataforma, a partir do andar dela: com o vão à frente, só chamar; com ela ali, os outros andares. */
export function andaresQueElaPede({ chama = [], estado }: Pick<PlataformaVista, 'chama' | 'estado'>, piso: number): number[] {
  return chama.filter((parada) => (estado === 'vao' ? parada === piso : parada !== piso))
}

/** O mapa com a viagem começada: a plataforma já no piso de chegada, e quem está em cima com ela, na mesma casa. */
export function comViagem(map: MapData, id: string, { para, vaoJunto, viagem }: PlanoDaViagem): MapData {
  const levado = vaoJunto.reduce((m, fichaId) => comFichaNoPiso(m, fichaId, para), map)
  if (levado.plataformas?.some((p) => p.id === id) !== true) return levado
  return { ...levado, plataformas: levado.plataformas.map((p) => (p.id === id ? { ...p, atual: para, viagem } : p)) }
}
