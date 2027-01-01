/** O QUE VAI NO MURO, COM A MÃO: pôr, levar e tirar uma torre, um portão ou um canhão. A conta é de `regras/construtor/muroNaMao.ts`, no worker; cada gesto é um Ctrl+Z. */
import type { Ponto } from '../../regras/cidade/contas'
import { comprimento } from '../../regras/cidade/contas'
import { pecasNoMuro, type PecaNoMuro, type PedidoNoMuro } from '../../regras/construtor/muroNaMao'
import type { Muro } from '../../regras/construtor/tipos'
import type { MapData } from '../../types/map'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { fazerNoConstrutor } from './fazerNoConstrutor'
import type { PecaDoMuroNaMao } from './maoDoConstrutor'

const NADA_AQUI: Readonly<Record<PecaDoMuroNaMao, string>> = { torre: 'Não há torre aqui. Clique em cima de uma.', portao: 'Não há portão aqui. Clique em cima de um.', canhao: 'Não há canhão aqui. Clique em cima de um.' }
/** Quanto o clique de tirar pode errar a peça, em casas. */
const PERTO_DA_PECA = 4

let lidas: { readonly map: MapData; readonly muro: Muro; readonly pecas: readonly PecaNoMuro[] } | null = null
/** As torres, os portões e os canhões deste muro. Guardadas: a mão pergunta a cada movimento do mouse. */
export function pecasDoMuro(muro: Muro): readonly PecaNoMuro[] {
  const { map } = useMapStore.getState()
  if (lidas === null || lidas.map !== map || lidas.muro !== muro) lidas = { map, muro, pecas: pecasNoMuro(map, muro) }
  return lidas.pecas
}

const pedir = ({ id }: Muro, pedido: PedidoNoMuro): void => fazerNoConstrutor({ tipo: 'mexerNoMuro', id, pedido })
export const porAqui = (muro: Muro, oQue: PecaDoMuroNaMao, em: Ponto): void => pedir(muro, { faz: 'por', oQue, em, novoId: `canhao-${crypto.randomUUID()}` })
export const tirarAPeca = (muro: Muro, peca: PecaNoMuro): void => pedir(muro, { faz: 'tirar', peca })
export const levarAPeca = (muro: Muro, peca: PecaNoMuro, em: Ponto): void => pedir(muro, { faz: 'levar', peca, em })
export function tirarAqui(muro: Muro, oQue: PecaDoMuroNaMao, [x, y]: Ponto): void {
  const longe = (p: PecaNoMuro): number => comprimento(p.x - x, p.y - y)
  const peca = pecasDoMuro(muro).filter((p) => p.oQue === oQue && longe(p) < PERTO_DA_PECA).sort((a, b) => longe(a) - longe(b)).at(0)
  if (peca === undefined) useConstrutorStore.setState({ recado: { frase: NADA_AQUI[oQue], onde: null } })
  else tirarAPeca(muro, peca)
}
