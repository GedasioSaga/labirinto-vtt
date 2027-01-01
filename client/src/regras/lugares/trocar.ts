/**
 * TROCAR SEM REFAZER: a cor e a gente de um lugar já posto mudam com tudo no lugar. Só recebe o valor novo o que ainda está como o lugar fez: a peça
 * que o mestre pintou fica com a cor dele, a que ele puxou fica onde está, e a que ele apagou não volta. Puro.
 */
import { isRecord } from '../../lib/fio/validar'
import type { MapData } from '../../types/map'
import { PECAS_DO_LUGAR, type EscolhasDoLugar, type LugarNoMapa, type PecaDoLugar } from '../../types/mapa/lugares'
import type { AreaDeGente } from '../../types/mapa/vida'
import { achadorDePecas, deNovo, type Feito } from './montar'

const iguais = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** O valor de agora com o que mudou de `antes` para `depois`, campo por campo, onde ele ainda é o de antes. */
function comATroca(agora: unknown, antes: unknown, depois: unknown): unknown {
  if (iguais(antes, depois)) return agora
  if (!isRecord(agora) || !isRecord(antes) || !isRecord(depois)) return iguais(agora, antes) ? depois : agora
  const mudados = [...new Set([...Object.keys(antes), ...Object.keys(depois)])].map((campo) => [campo, comATroca(agora[campo], antes[campo], depois[campo])] as const) // as const: um par, e não uma lista
  return Object.fromEntries(Object.entries({ ...agora, ...Object.fromEntries(mudados) }).filter(([, valor]) => valor !== undefined))
}

const ehGente = ({ tipo }: PecaDoLugar): boolean => tipo === 'gente'
const semGente = ({ pecas }: Pick<LugarNoMapa, 'pecas'>): PecaDoLugar[] => pecas.filter((p) => !ehGente(p))

/** As áreas de gente de `cheio` presas às Salas que o lugar tem no mapa. A Sala que o mestre apagou não recebe ninguém. */
function genteNova(map: MapData, lugar: LugarNoMapa, cheio: Feito, novoId: () => string): AreaDeGente[] {
  const salas = (l: LugarNoMapa): string[] => l.pecas.filter((p) => p.tipo === 'sala').map((p) => p.id)
  const daqui = salas(lugar)
  const noMapa = new Set(map.regions.map((r) => r.id))
  const dela = new Map(salas(cheio.lugar).map((id, i) => [id, daqui[i]]))
  return (cheio.map.gente ?? []).flatMap((area): AreaDeGente[] => {
    const id = novoId()
    if (area.mancha !== undefined) return [{ ...area, id, sala: id }]
    const sala = dela.get(area.sala)
    return sala === undefined || !noMapa.has(sala) ? [] : [{ ...area, id, sala }]
  })
}

/** O lugar com outra cor ou outra gente, no mesmo canto e com as mesmas peças. `null` = a planta de hoje é outra: só refazendo. */
export function trocado(map: MapData, lugar: LugarNoMapa, { cor = lugar.cor, gente = lugar.gente }: Partial<Pick<EscolhasDoLugar, 'cor' | 'gente'>>, novoId: () => string, zona?: string): Feito | null {
  const [antes, depois] = [deNovo(map, lugar), deNovo(map, lugar, { cor })]
  // O que ele guardou de outro arranjo não está na planta: fica como está.
  const [suas, doBotao] = [lugar.pecas.filter((p) => p.doMestre === true), { ...lugar, pecas: lugar.pecas.filter((p) => p.doMestre !== true) }]
  const [fixas, deAntes, deDepois] = [semGente(doBotao), semGente(antes.lugar), semGente(depois.lugar)]
  if (fixas.length !== deAntes.length || fixas.some((p, i) => p.tipo !== deAntes[i].tipo)) return null
  const [achar, acharAntes, acharDepois] = [achadorDePecas(map), achadorDePecas(antes.map), achadorDePecas(depois.map)]
  const novas = new Map(fixas.flatMap((peca, i) => {
    const [agora, era, sera] = [achar(peca), acharAntes(deAntes[i]), acharDepois(deDepois[i])]
    return agora === undefined || era === undefined || sera === undefined || iguais(era, sera) ? [] : [[peca.id, comATroca(agora, era, sera)] as const] // as const: um par, e não uma lista
  }))
  // as: a peça volta do mesmo tipo que entrou, com alguns campos dela trocados pelos de outra igual a ela.
  const comNovas = <T extends { readonly id: string }>(lista: readonly T[]): T[] => lista.map((peca) => (novas.has(peca.id) ? (novas.get(peca.id) as T) : peca))

  const outraGente = gente !== lugar.gente
  const sai = new Set(outraGente ? doBotao.pecas.filter(ehGente).map((p) => p.id) : [])
  const entram = outraGente ? genteNova(map, doBotao, deNovo(map, lugar, { cor, gente }, zona), novoId) : []
  const pessoas = [...(map.gente ?? []).filter((area) => !sai.has(area.id)), ...entram]
  const daGente = outraGente ? entram.map(({ id }): PecaDoLugar => ({ tipo: 'gente', id })) : doBotao.pecas.filter(ehGente)
  const depoisDaGente = (p: PecaDoLugar): boolean => PECAS_DO_LUGAR.indexOf(p.tipo) > PECAS_DO_LUGAR.indexOf('gente')
  const trocada: LugarNoMapa = { ...lugar, cor, gente, pecas: [...fixas.filter((p) => !depoisDaGente(p)), ...daGente, ...fixas.filter(depoisDaGente), ...suas] }
  const { gente: _antes, ...resto } = map
  return {
    lugar: trocada,
    map: {
      ...resto,
      floor: comNovas(map.floor), regions: comNovas(map.regions), walls: comNovas(map.walls), props: comNovas(map.props), stairs: comNovas(map.stairs),
      ...(map.carimbos === undefined ? {} : { carimbos: comNovas(map.carimbos) }), ...(map.aguas === undefined ? {} : { aguas: comNovas(map.aguas) }),
      ...(pessoas.length === 0 ? {} : { gente: pessoas }),
      lugares: (map.lugares ?? []).map((l) => (l.id === lugar.id ? trocada : l)),
    },
  }
}
