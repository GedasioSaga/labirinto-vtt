/** O QUE VAI NO MURO, COM A MÃO: pôr, levar e tirar uma torre, um portão ou um canhão. A conta é de `regras/construtor/muroNaMao.ts`; cada gesto é um Ctrl+Z. */
import type { Ponto } from '../../regras/cidade/contas'
import { comprimento } from '../../regras/cidade/contas'
import { levarNoMuro, pecasNoMuro, porNoMuro, tirarDoMuro, type PecaNoMuro, type RespostaDoMuro } from '../../regras/construtor/muroNaMao'
import type { Muro } from '../../regras/construtor/tipos'
import type { MapData } from '../../types/map'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { fazerNoConstrutor } from './fazerNoConstrutor'
import type { PecaDoMuroNaMao } from './maoDoConstrutor'

const NADA_AQUI: Readonly<Record<PecaDoMuroNaMao, string>> = { torre: 'Não há torre aqui. Clique em cima de uma.', portao: 'Não há portão aqui. Clique em cima de um.', canhao: 'Não há canhão aqui. Clique em cima de um.' }
const TRANCADA = 'Esta muralha está trancada. Destranque na ficha para mexer.'
const CAMADA_TRANCADA = 'A camada da cidade está trancada. Destranque Telhados e Terreno para mexer.'
/** Quanto o clique de tirar pode errar a peça, em casas. */
const PERTO_DA_PECA = 4

const dizer = (frase: string): void => useConstrutorStore.setState({ recado: { frase, onde: null } })

let lidas: { readonly map: MapData; readonly muro: Muro; readonly pecas: readonly PecaNoMuro[] } | null = null
/** As torres, os portões e os canhões deste muro. Guardadas: a mão pergunta a cada movimento do mouse. */
export function pecasDoMuro(muro: Muro): readonly PecaNoMuro[] {
  const { map } = useMapStore.getState()
  if (lidas === null || lidas.map !== map || lidas.muro !== muro) lidas = { map, muro, pecas: pecasNoMuro(map, muro) }
  return lidas.pecas
}

function responder(muro: Muro, resposta: RespostaDoMuro): void {
  if (muro.trancada === true) return dizer(TRANCADA)
  if ('frase' in resposta) return dizer(resposta.frase)
  if ('partes' in resposta) return fazerNoConstrutor({ tipo: 'mudarMuro', id: muro.id, partes: resposta.partes })
  // A passagem é da rua e continua no muro: só a porta sai ou volta.
  const entrou = useMapStore.getState().porDoConstrutor((map) => ({ ...map, walls: 'volta' in resposta ? [...map.walls, resposta.volta] : map.walls.filter(({ id }) => id !== resposta.tiraPorta) }))
  return entrou ? useConstrutorStore.setState({ recado: null }) : dizer(CAMADA_TRANCADA)
}

export const porAqui = (muro: Muro, oQue: PecaDoMuroNaMao, em: Ponto): void => responder(muro, porNoMuro(useMapStore.getState().map, muro, oQue, em, `canhao-${crypto.randomUUID()}`))
export const tirarAPeca = (muro: Muro, peca: PecaNoMuro): void => responder(muro, tirarDoMuro(muro, peca))
export const levarAPeca = (muro: Muro, peca: PecaNoMuro, para: Ponto): void => responder(muro, levarNoMuro(useMapStore.getState().map, muro, peca, para))
export function tirarAqui(muro: Muro, oQue: PecaDoMuroNaMao, [x, y]: Ponto): void {
  const longe = (p: PecaNoMuro): number => comprimento(p.x - x, p.y - y)
  const peca = pecasDoMuro(muro).filter((p) => p.oQue === oQue && longe(p) < PERTO_DA_PECA).sort((a, b) => longe(a) - longe(b)).at(0)
  if (peca === undefined) dizer(NADA_AQUI[oQue])
  else tirarAPeca(muro, peca)
}
