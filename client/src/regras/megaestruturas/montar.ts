/**
 * PÔR, REFAZER E MUDAR UMA MEGAESTRUTURA. A planta chega pronta (`planta.ts`, feita fora da tela). Nada do que é do mestre sai, muda ou fica
 * embaixo; o que não coube vira recado. Puro.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { EscolhasDaMega, MegaNoMapa, MudancaNaMega } from '../../types/mapa/megaestruturas'
import type { Ponto } from '../cidade/contas'
import { nomeDaMega } from './escolhas'
import { comOQueSeMexe } from './estado'
import { ladosVirados, levantarAMega } from './levantar'
import { coisasEmCima, marcaDaMega, megaMexida } from './marca'
import type { PlantaDaMega } from './obra'
import { noCanto, type OndeCai } from '../lugares/terrenoLivre'
import { livreNosAndares, ondeCaiAMega, type Queda } from './ondeCabe'
import { semAMega } from './tirar'

export interface MegaPosta {
  readonly map: MapData
  readonly mega: MegaNoMapa
  readonly avisos: readonly string[]
}

export const SEM_ESPACO_PARA_A_MEGA = 'Não há espaço para esta megaestrutura neste mapa, e ele já está do maior tamanho.'
const O_MAPA_CRESCEU = 'O mapa cresceu para ela caber.'
const encolheu = ({ width, height }: MapData): string => `O mapa encolheu com ela: agora tem ${width} por ${height}.`
const MUDOU_DE_LUGAR = 'Ela não cabia mais ali, e foi para o terreno livre mais perto.'
const FOI_PARA_DENTRO = 'Menor, ela coube no terreno livre do mapa de antes, e foi para lá.'
/** O meio dela andou mais que isto, em casas: mudou de lugar. */
const NO_MESMO_LUGAR = 2

/** O que não coube, em uma frase. */
function oQueFaltou({ faltou }: PlantaDaMega): string[] {
  if (faltou.length === 0) return []
  const conta = new Map<string, number>()
  for (const f of faltou) conta.set(f, (conta.get(f) ?? 0) + 1)
  return [`Não coube tudo: ficou de fora ${[...conta].map(([nome, n]) => (n === 1 ? nome : `${nome} (${n})`)).join(', ')}.`]
}
/** Todos os andares em que ela põe alguma coisa. */
const andaresDela = (piso: number, planta: PlantaDaMega): readonly number[] => [piso, ...(planta.andares ?? []).map((a) => piso + a.desnivel)]
const oNome = (nome: string, escolhas: EscolhasDaMega): string => (nome.trim() === '' ? nomeDaMega(escolhas) : nome.trim())

export function comAMega(map: MapData, piso: number, escolhas: EscolhasDaMega, planta: PlantaDaMega, onde: OndeCai, novoId: () => string, nome = ''): MegaPosta | null {
  const lados = ladosVirados(planta, escolhas.entrada)
  const queda = 'em' in onde ? noCanto(map, onde.em, lados) : ondeCaiAMega(map, andaresDela(piso, planta), lados, [onde.x / map.grid, onde.y / map.grid])
  if (queda === null) return null
  const { map: feito, mega } = levantarAMega(map, { piso, escolhas, planta, origem: queda.em, dados: { id: novoId(), nome: oNome(nome, escolhas) } }, novoId)
  return { map: feito, mega, avisos: [...(queda.cresceu ? [O_MAPA_CRESCEU] : []), ...oQueFaltou(planta)] }
}

/** O que o mestre pôs solto no terreno dela (ficha, pino, objeto, luz, árvore) já estava em cima: não a empurra para longe. */
function semOsSoltos(map: MapData, { x, y, largura, altura }: MegaNoMapa): MapData {
  const fora = <T extends { readonly x: number; readonly y: number }>(lista: readonly T[]): T[] => lista.filter((p) => p.x <= x || p.y <= y || p.x >= x + largura || p.y >= y + altura)
  return { ...map, tokens: fora(map.tokens), pins: fora(map.pins), props: fora(map.props), lights: fora(map.lights), ...(map.carimbos === undefined ? {} : { carimbos: fora(map.carimbos) }) }
}

/**
 * A mesma com outras escolhas. Cabendo no terreno que já é dela, fica nele; maior, ou com um andar novo onde o mestre já tem algo, vai para o livre
 * mais perto do meio dela, porque em volta pode haver o que é dele. O que ele pôs por cima fica. `null` = não cabe em lugar nenhum.
 */
export function comAMegaRefeita(map: MapData, mega: MegaNoMapa, escolhas: EscolhasDaMega, planta: PlantaDaMega, novoId: () => string, nome = mega.nome): MegaPosta | null {
  const piso = pisoDe(mega)
  const sem = semAMega(map, mega)
  const [x0, y0, largura, altura] = [mega.x, mega.y, mega.largura, mega.altura].map((v) => v / map.grid)
  const lados = ladosVirados(planta, escolhas.entrada)
  const meio: Ponto = [x0 + largura / 2, y0 + altura / 2]
  const pisos = andaresDela(piso, planta)
  const eram = new Set([piso, ...mega.pecas.map((p) => p.piso ?? piso)])
  const noMeio: Ponto = [Math.round(meio[0] - lados[0] / 2), Math.round(meio[1] - lados[1] / 2)]
  const semSoltos = semOsSoltos(sem, mega)
  const cabe = lados[0] <= largura && lados[1] <= altura && livreNosAndares(semSoltos, pisos.filter((p) => !eram.has(p)), noMeio, lados)
  const noLugar: Queda | null = cabe ? { em: noMeio, cresceu: false } : null
  // Menor, na parte que só existia por ela: cabendo no mapa de antes, ela vai para lá, e o mapa volta ao tamanho dele.
  const seguraOMapa = noLugar !== null && lados[0] * lados[1] < largura * altura && (noMeio[0] + lados[0] > sem.width || noMeio[1] + lados[1] > sem.height)
  const livre = noLugar === null || seguraOMapa ? ondeCaiAMega(semSoltos, pisos, lados, meio) : null
  const queda = noLugar === null || livre?.cresceu === false ? livre : noLugar
  if (queda === null) return null
  const andou = Math.hypot(queda.em[0] + lados[0] / 2 - meio[0], queda.em[1] + lados[1] / 2 - meio[1]) > NO_MESMO_LUGAR
  const { map: feito, mega: nova } = levantarAMega(sem, { piso, escolhas, planta, origem: queda.em, dados: { id: mega.id, nome: oNome(nome, escolhas) }, chaoDeAntes: map.floor }, novoId)
  const suas = coisasEmCima(feito, nova)
  return {
    map: feito, mega: nova,
    avisos: [
      ...(feito.width > map.width || feito.height > map.height ? [O_MAPA_CRESCEU] : feito.width < map.width || feito.height < map.height ? [encolheu(feito)] : []), ...(!andou ? [] : noLugar === null ? [MUDOU_DE_LUGAR] : [FOI_PARA_DENTRO]),
      ...(suas === 0 ? [] : [suas === 1 ? '1 coisa sua ficou no terreno dela: confira se não caiu numa parede.' : `${suas} coisas suas ficaram no terreno dela: confira se nenhuma caiu numa parede.`]),
      ...oQueFaltou(planta),
    ],
  }
}

const comAEscolha = (map: MapData, antes: MegaNoMapa, novo: MapData, mudou: Partial<MegaNoMapa>): MapData => {
  // Mudar pelo painel dela não é mexer nela: a marca só se refaz se ela ainda batia.
  const marca = megaMexida(map, antes) ? antes.marca : marcaDaMega(novo, antes.pecas)
  return { ...novo, megaestruturas: (map.megaestruturas ?? []).map((m) => (m.id === antes.id ? { ...m, ...mudou, marca } : m)) }
}

/** O nome novo, na lista e na placa. */
export function comONome(map: MapData, id: string, nome: string): MapData {
  const mega = map.megaestruturas?.find((m) => m.id === id)
  if (mega === undefined) return map
  const novo: MapData = mega.placa === undefined ? map : { ...map, props: map.props.map((p) => (p.id === mega.placa ? { ...p, luminoso: { ...p.luminoso, texto: nome } } : p)) }
  return comAEscolha(map, mega, novo, { nome })
}

/** O que se mexe nela, sem refazer nada: a chave, a força e a velocidade de todas as peças dela de uma vez, e o gigante que respira ou acorda. */
export function comOMovimento(map: MapData, id: string, muda: MudancaNaMega): MapData {
  const mega = map.megaestruturas?.find((m) => m.id === id)
  if (mega === undefined) return map
  const dela = new Set(mega.pecas.filter((p) => p.tipo === 'objeto').map((p) => p.id))
  const ligada = (pedida: boolean | undefined, antes: true | undefined): true | undefined => ((pedida ?? antes) === true ? true : undefined)
  const escolhas = { mexe: muda.mexe ?? mega.mexe, respira: ligada(muda.respira, mega.respira), acordado: ligada(muda.acordado, mega.acordado) }
  return comAEscolha(map, mega, { ...map, props: map.props.map((p) => (dela.has(p.id) ? comOQueSeMexe(p, { estado: mega.estado, ...escolhas }) : p)) }, escolhas)
}
