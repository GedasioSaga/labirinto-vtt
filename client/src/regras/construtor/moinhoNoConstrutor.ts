/**
 * O MOINHO NO CONSTRUTOR: ele é do mapa, e não da mesa. Mover, girar, mudar o tamanho, copiar, colar e apagar são os mesmos gestos de qualquer
 * peça da tela; aqui viram o gesto do moinho (`regras/cidade/gestoDoMoinho.ts`), o mesmo que A cidade usa. Quando ele tira ou devolve casa do
 * chão, a cidade se relê (`releia`). Puro.
 */
import type { MapData } from '../../types/map'
import type { GestoDoMoinho } from '../cidade/gestoDoMoinho'
import { moinhoPeloNumero } from '../cidade/moinho'
import { cenaDoMapa, comACidade, contaDoGesto } from '../cidade/noMapa'
import { RAIO_DO_MOINHO } from '../cidade/terreno'
import type { RodaNoChao } from './cidade'
import { naoDa } from './fazer'
import type { GestoDoConstrutor } from './gestos'
import type { CopiaComBairro } from './levar'
import type { FeitoNoLugar } from './noLugar'
import { ehMoinhoDoLugar, idDoMoinho, numeroDoMoinho } from './pegarDoLugar'
import type { Escolhido } from './tipos'

const SO_ELE = 'O moinho se mexe sozinho. Escolha só ele.'
const SUMIU = 'Este moinho não está mais no mapa.'
const PECA_MOINHO = 'moinho'

const ehEle = ({ tabela, id }: Escolhido): boolean => tabela === 'plantas' && ehMoinhoDoLugar(id)

/** O gesto da tela dito para o moinho. `null` = não é com ele; texto = não dá. */
function pedidoDo(g: GestoDoConstrutor, map: MapData, prancheta: CopiaComBairro | null): GestoDoMoinho | string | null {
  switch (g.tipo) {
    case 'porMoinho': case 'mudarMoinho': case 'copiarMoinho': case 'tirarMoinho': return g
    case 'porPeca': return g.qual === PECA_MOINHO ? { tipo: 'porMoinho', em: g.em, como: { rumo: g.giro ?? 0 } } : null
    case 'colar': return prancheta?.moinho === undefined ? null : { tipo: 'porMoinho', em: g.em, como: prancheta.moinho }
    case 'mudarPlanta': {
      const { giro, tam } = g.partes
      return ehMoinhoDoLugar(g.id) ? { tipo: 'mudarMoinho', id: numeroDoMoinho(g.id), muda: { ...(giro === undefined ? {} : { rumo: giro }), ...(tam === undefined ? {} : { tam }) } } : null
    }
    case 'mover': case 'girar': case 'apagar': {
      const ele = g.selecao.find(ehEle)
      if (ele === undefined) return null
      if (g.selecao.length > 1) return SO_ELE
      const m = moinhoPeloNumero(map.cidade, numeroDoMoinho(ele.id))
      if (m === null) return SUMIU
      if (g.tipo === 'apagar') return { tipo: 'tirarMoinho', id: m.id }
      return { tipo: 'mudarMoinho', id: m.id, muda: g.tipo === 'mover' ? { em: [m.x + g.dx, m.y + g.dy] } : { rumo: m.rumo + g.giro } }
    }
    default: return null
  }
}

/** Guarda o jeito dele na prancheta: colar põe outro igual onde o mestre clicar. */
function copiar(map: MapData, selecao: readonly Escolhido[]): FeitoNoLugar | null {
  const ele = selecao.find(ehEle)
  if (ele === undefined) return null
  const m = selecao.length > 1 ? null : moinhoPeloNumero(map.cidade, numeroDoMoinho(ele.id))
  if (m === null) return { feito: naoDa(selecao.length > 1 ? SO_ELE : SUMIU), map }
  const { x, y, tam, rumo, parado } = m
  return { feito: { ok: true, valor: selecao }, map, copia: { dePontos: [], soltos: [], zonas: [], bairros: [], meio: [x, y], caixa: [x, y, x, y], moinho: { tam, rumo, parado } } }
}

/** `null` = o gesto não é com um moinho. */
export function fazerNoMoinho(map: MapData, g: GestoDoConstrutor, prancheta: CopiaComBairro | null): FeitoNoLugar | null {
  if (g.tipo === 'copiar') return copiar(map, g.selecao)
  const pedido = pedidoDo(g, map, prancheta)
  if (pedido === null) return null
  if (typeof pedido === 'string') return { feito: naoDa(pedido), map }
  const resposta = contaDoGesto(cenaDoMapa(map), pedido)
  const [aviso] = resposta.avisos
  if (resposta.igual && aviso !== undefined) return { feito: naoDa(aviso), map }
  const depois = comACidade(map, resposta)
  const id = pedido.tipo === 'tirarMoinho' ? undefined : pedido.tipo === 'mudarMoinho' ? pedido.id : depois.cidade?.moinhos?.lugares.at(-1)?.[0]
  return {
    feito: { ok: true, valor: id === undefined ? [] : [{ tabela: 'plantas', id: idDoMoinho(id) }] },
    map: depois,
    ...(aviso === undefined ? {} : { aviso }),
    ...(resposta.nasceram + resposta.sairam === 0 ? {} : { releia: true }),
  }
}

/** O chão de cada moinho do mapa: nenhuma casa do Construtor nasce em cima dele. */
export const chaoDosMoinhos = ({ cidade }: Pick<MapData, 'cidade'>): readonly RodaNoChao[] => (cidade?.moinhos?.lugares ?? []).map(([, x, y, tam]) => ({ x, y, r: RAIO_DO_MOINHO * tam }))
