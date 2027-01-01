/**
 * PÔR, REFAZER E MUDAR UMA BASE DA MARINHA. A planta chega pronta (`planta.ts`, feita fora da tela). Nada do que é do mestre sai, muda ou fica
 * embaixo; o que não coube vira recado. Puro.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { BaseNoMapa, EscolhasDaBase } from '../../types/mapa/marinha'
import type { Ponto } from '../cidade/contas'
import { nomeDaBase } from './escolhas'
import { ladosVirados, levantarABase } from './levantar'
import { baseMexida, coisasEmCima, marcaDaBase } from './marca'
import { noCanto, type OndeCai } from '../lugares/terrenoLivre'
import { ondeCaiABase, vazio, type Queda } from './ondeCabe'
import type { PlantaDaBase } from './obra'
import { semABase } from './tirar'

export interface BasePosta {
  readonly map: MapData
  readonly base: BaseNoMapa
  readonly avisos: readonly string[]
}

export const SEM_ESPACO_PARA_A_BASE = 'Não há espaço para esta base neste mapa, e ele já está do maior tamanho.'
const O_MAPA_CRESCEU = 'O mapa cresceu para a base caber.'
const encolheu = ({ width, height }: MapData): string => `O mapa encolheu com ela: agora tem ${width} por ${height}.`
const MUDOU_DE_LUGAR = 'Ela não cabia mais ali, e foi para o terreno livre mais perto.'
const FOI_PARA_DENTRO = 'Menor, ela coube no terreno livre do mapa de antes, e foi para lá.'
/** O meio dela andou mais que isto, em casas: mudou de lugar. */
const NO_MESMO_LUGAR = 2

/** O fundo do lado de fora: o mar continua até onde a vista alcança. */
const MAR_ABERTO = { paisagem: 'marAberto', altura: 'rente', vida: 50 } as const // as const: valores das listas do fundo

/** O que não coube, em uma frase. */
function oQueFaltou({ faltou }: PlantaDaBase): string[] {
  if (faltou.length === 0) return []
  const conta = new Map<string, number>()
  for (const f of faltou) conta.set(f, (conta.get(f) ?? 0) + 1)
  return [`Não coube tudo: ficou de fora ${[...conta].map(([nome, n]) => (n === 1 ? nome : `${nome} (${n})`)).join(', ')}.`]
}

export function comABase(map: MapData, piso: number, escolhas: EscolhasDaBase, planta: PlantaDaBase, onde: OndeCai, novoId: () => string, nome = ''): BasePosta | null {
  const lados = ladosVirados(planta, escolhas.entrada)
  const queda: Queda | null = 'em' in onde ? { ...noCanto(map, onde.em, lados), vazio: vazio(map) } : ondeCaiABase(map, piso, lados, [onde.x / map.grid, onde.y / map.grid])
  if (queda === null) return null
  const mar = planta.terra === null ? null : queda.vazio && piso === 0 ? 'ateABorda' : 'anel'
  const chao = mar === 'ateABorda' && map.ladoDeFora === undefined ? { ...map, ladoDeFora: { ...MAR_ABERTO } } : map
  const { map: feito, base } = levantarABase(chao, { piso, escolhas, planta, origem: queda.em, mar, dados: { id: novoId(), nome: nome.trim() === '' ? nomeDaBase(escolhas) : nome.trim() } }, novoId)
  return { map: feito, base, avisos: [...(queda.cresceu ? [O_MAPA_CRESCEU] : []), ...oQueFaltou(planta)] }
}

/** O que o mestre pôs solto no terreno da base (ficha, pino, objeto, luz, árvore) já estava em cima dela: não a empurra para longe. */
function semOsSoltos(map: MapData, { x, y, largura, altura }: BaseNoMapa): MapData {
  const fora = <T extends { readonly x: number; readonly y: number }>(lista: readonly T[]): T[] => lista.filter((p) => p.x <= x || p.y <= y || p.x >= x + largura || p.y >= y + altura)
  return { ...map, tokens: fora(map.tokens), pins: fora(map.pins), props: fora(map.props), lights: fora(map.lights), ...(map.carimbos === undefined ? {} : { carimbos: fora(map.carimbos) }) }
}

/**
 * A mesma base com outras escolhas. Cabendo no terreno que já é dela, fica nele; maior, vai para o livre mais perto do meio dela, porque em volta
 * pode haver o que é do mestre. O que ele pôs por cima fica. `null` = não cabe em lugar nenhum.
 */
export function comABaseRefeita(map: MapData, base: BaseNoMapa, escolhas: EscolhasDaBase, planta: PlantaDaBase, novoId: () => string, nome = base.nome): BasePosta | null {
  const piso = pisoDe(base)
  const sem = semABase(map, base)
  const [x0, y0, largura, altura] = [base.x, base.y, base.largura, base.altura].map((v) => v / map.grid)
  const lados = ladosVirados(planta, escolhas.entrada)
  const meio: Ponto = [x0 + largura / 2, y0 + altura / 2]
  const ateABorda = (map.aguas ?? []).some((a) => a.reto === true && base.pecas.some((p) => p.id === a.id))
  const cabe = lados[0] <= largura && lados[1] <= altura
  const noLugar: Queda | null = cabe ? { em: [Math.round(meio[0] - lados[0] / 2), Math.round(meio[1] - lados[1] / 2)], cresceu: false, vazio: ateABorda } : null
  // Menor, na parte que só existia por ela: cabendo no mapa de antes, ela vai para lá, e o mapa volta ao tamanho dele.
  const seguraOMapa = noLugar !== null && (noLugar.em[0] + lados[0] > sem.width || noLugar.em[1] + lados[1] > sem.height)
  const menor = lados[0] * lados[1] < largura * altura
  const livre = noLugar === null || (seguraOMapa && menor) ? ondeCaiABase(semOsSoltos(sem, base), piso, lados, meio) : null
  const queda = noLugar === null || livre?.cresceu === false ? livre : noLugar
  if (queda === null) return null
  const andou = Math.hypot(queda.em[0] + lados[0] / 2 - meio[0], queda.em[1] + lados[1] / 2 - meio[1]) > NO_MESMO_LUGAR
  const { map: feito, base: nova } = levantarABase(sem, {
    piso, escolhas, planta, origem: queda.em, mar: planta.terra === null ? null : queda.vazio && piso === 0 ? 'ateABorda' : 'anel',
    dados: { id: base.id, nome: nome.trim() === '' ? nomeDaBase(escolhas) : nome.trim() },
  }, novoId)
  const suas = coisasEmCima(feito, nova)
  return {
    map: feito, base: nova,
    avisos: [
      ...(feito.width > map.width || feito.height > map.height ? [O_MAPA_CRESCEU] : feito.width < map.width || feito.height < map.height ? [encolheu(feito)] : []), ...(!andou ? [] : noLugar === null ? [MUDOU_DE_LUGAR] : [FOI_PARA_DENTRO]),
      ...(suas === 0 ? [] : [suas === 1 ? '1 coisa sua ficou no terreno dela: confira se não caiu numa parede.' : `${suas} coisas suas ficaram no terreno dela: confira se nenhuma caiu numa parede.`]),
      ...oQueFaltou(planta),
    ],
  }
}

/** O nome novo, na lista e na placa do pórtico. */
export function comONome(map: MapData, id: string, nome: string): MapData {
  const base = map.basesDaMarinha?.find((b) => b.id === id)
  if (base === undefined) return map
  const novo: MapData = base.placa === undefined ? map : { ...map, props: map.props.map((p) => (p.id === base.placa ? { ...p, luminoso: { ...p.luminoso, texto: nome } } : p)) }
  // O nome é da base e fica no Refazer: levá-lo à placa não é mexer nela.
  const marca = baseMexida(map, base) ? base.marca : marcaDaBase(novo, base.pecas, pisoDe(base))
  return { ...novo, basesDaMarinha: (map.basesDaMarinha ?? []).map((b) => (b === base ? { ...b, nome, marca } : b)) }
}
