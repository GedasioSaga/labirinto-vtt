/**
 * A CIDADE QUE ANDA NO MAPA: as escolhas viram o veículo, no terreno livre mais perto, e a cena de dentro dele com o convés já levantado. A frente
 * do veículo e a do convés são a mesma: quem está lá dentro vê o chão passar para o lado certo. Puro.
 */
import { criarMovel } from '../../lib/mobilia'
import { comEfeitos } from '../../lib/mobilia/efeitosDaPeca'
import { camposDaPintura, pinturaEmVigor } from '../../lib/mobilia/pinturaDoObjeto'
import { addProp } from '../../lib/mapFactory'
import { comViagem } from '../../lib/vehicle'
import { NOME_DA_SAIDA } from '../../lib/veiculo/mapaDeDentro'
import type { MapData, Prop, Token } from '../../types/map'
import type { EntradaDaMega, EscolhasDaMega, EstadoDaMega, MegaNoMapa, TamanhoDaMega } from '../../types/mapa/megaestruturas'
import type { Ponto } from '../cidade/contas'
import { objetoViraVeiculo } from '../veiculo/conversao'
import { viagemDe, type FrenteDaViagem } from '../veiculo/viagem'
import { nomeDaMega } from './escolhas'
import { comOQueSeMexe, emPedacos } from './estado'
import { ladosVirados, levantarAMega } from './levantar'
import type { PlantaDaMega } from './obra'
import { noCanto, type OndeCai } from '../lugares/terrenoLivre'
import { ondeCaiAMega } from './ondeCabe'

/** O comprimento e a largura do veículo, em casas. O maior é o maior veículo que uma ficha pode ser. */
export const LADOS_DO_VEICULO: Readonly<Record<TamanhoDaMega, Ponto>> = { pequena: [18, 12], media: [24, 16], grande: [30, 20] }
/** Para onde a frente aponta em cada giro do convés. */
const FRENTES: readonly FrenteDaViagem[] = ['direita', 'baixo', 'esquerda', 'cima']

const versaoDoVeiculo = ({ estado, base }: EscolhasDaMega): string | undefined => (estado === 'destruida' ? 'queimada' : estado === 'emRuina' ? 'emRuina' : base === 'pernas' ? 'dePernas' : undefined)

/** Parada, a chaminé não fuma, a engrenagem não gira e as janelas ficam escuras. */
const parada = (prop: Prop): Prop => comEfeitos(prop, { giro: { desligado: true }, fumaca: { desligado: true }, janela: { desligado: true } })

export interface CidadeNoMapa {
  readonly map: MapData
  readonly tokenId: string
  readonly nome: string
  readonly cresceu: boolean
  /** O que ela ocupa, em px de mundo: a tela vai até ali. */
  readonly terreno: Pick<MegaNoMapa, 'x' | 'y' | 'largura' | 'altura' | 'piso'>
}

/** O veículo no mapa. `null` = não há terreno livre, e o mapa não cresce mais. */
export function cidadeNoMapa(map: MapData, piso: number, escolhas: EscolhasDaMega, onde: OndeCai, nome: string, novoId: () => string): CidadeNoMapa | null {
  const { grid } = map
  const [comprimento, largura] = LADOS_DO_VEICULO[escolhas.tamanho]
  const lados = ladosVirados({ largura: comprimento, altura: largura }, escolhas.entrada)
  const queda = 'em' in onde ? noCanto(map, onde.em, lados) : ondeCaiAMega(map, [piso], lados, [onde.x / grid, onde.y / grid])
  if (queda === null) return null
  const { em: [x, y], cresceu } = queda
  const doNome = nome.trim() === '' ? nomeDaMega(escolhas) : nome.trim()
  const versao = versaoDoVeiculo(escolhas)
  const base: Prop = {
    ...criarMovel('cidadeQueAnda', { x: (x + lados[0] / 2) * grid, y: (y + lados[1] / 2) * grid }, grid, novoId()), width: comprimento * grid, height: largura * grid, playerLabel: doNome,
    ...(escolhas.entrada === 0 ? {} : { rotation: escolhas.entrada * 90 }), ...(versao === undefined ? {} : { mobiliaVersao: versao }), ...(piso === 0 ? {} : { piso }),
  }
  const tintas = pinturaEmVigor(base)
  const campos = tintas === null ? null : camposDaPintura({ ...tintas, faixa: escolhas.cor }, 'cidadeQueAnda')
  const pintada: Prop = { ...base, ...(campos === null || campos.cor === null ? {} : { mobiliaCor: campos.cor }), ...(campos === null || campos.corDaLinha === null ? {} : { mobiliaCorDaLinha: campos.corDaLinha }) }
  const pronta = escolhas.estado === 'parada' ? parada(pintada) : comOQueSeMexe(pintada, escolhas)
  const maior: MapData = { ...map, width: Math.max(map.width, Math.ceil(x + lados[0])), height: Math.max(map.height, Math.ceil(y + lados[1])) }
  const tokenId = novoId()
  const comVeiculo = objetoViraVeiculo(addProp(maior, pronta), pronta.id, tokenId)
  return { map: comViagem(comVeiculo, tokenId, { frente: FRENTES[escolhas.entrada] }), tokenId, nome: doNome, cresceu, terreno: { x: x * grid, y: y * grid, largura: lados[0] * grid, altura: lados[1] * grid, piso } }
}

/** O que a cena de dentro recebe para nascer com o convés. */
export interface ConvesPronto {
  readonly escolhas: EscolhasDaMega
  readonly planta: PlantaDaMega
  readonly nome: string
}

export const ladosDoConves = ({ planta, escolhas }: ConvesPronto): Ponto => ladosVirados(planta, escolhas.entrada)

/** A cena vazia do tamanho do convés, com ele levantado e a planície passando atrás. */
export function comOConves(vazia: MapData, { escolhas, planta, nome }: ConvesPronto, novoId: () => string): MapData {
  const { map } = levantarAMega(vazia, { piso: 0, escolhas, planta, origem: [0, 0], dados: { id: novoId(), nome } }, novoId)
  return { ...map, ladoDeFora: { paisagem: 'deserto', altura: 'media' } }
}

const TAMANHO_PELO_LADO = (casas: number): TamanhoDaMega => (casas < 21 ? 'pequena' : casas < 27 ? 'media' : 'grande')
const ESTADO_DA_VERSAO: Readonly<Partial<Record<string, EstadoDaMega>>> = { emRuina: 'emRuina', queimada: 'destruida' }

/** O veículo que já está no mapa manda no convés: o tamanho, o estado, a cor, a frente e em que ele anda. O resto vem das escolhas do painel. `null` = não é a cidade que anda. */
export function escolhasDoVeiculo(token: Pick<Token, 'corpo' | 'size' | 'veiculo'>, doPainel: EscolhasDaMega): EscolhasDaMega | null {
  const objeto = token.corpo?.objeto
  if (objeto?.mobilia !== 'cidadeQueAnda') return null
  const quebrado = ESTADO_DA_VERSAO[objeto.mobiliaVersao ?? '']
  const frente = FRENTES.indexOf(viagemDe(token.veiculo?.viagem).frente)
  const estado = quebrado ?? (emPedacos(doPainel.estado) ? 'funcionando' : doPainel.estado)
  return {
    ...doPainel, tamanho: TAMANHO_PELO_LADO(token.size), estado, cor: pinturaEmVigor(objeto)?.faixa ?? doPainel.cor, base: objeto.mobiliaVersao === 'dePernas' ? 'pernas' : 'esteiras',
    entrada: frente as EntradaDaMega, // as: a frente é uma das quatro da lista
  }
}

/** Refeito maior ou menor, o convés leva a saída: ela fica sempre na rua do meio, onde nada é posto. */
export function comASaidaNaRua(map: MapData, antes: MegaNoMapa, agora: MegaNoMapa): MapData {
  if (agora.tipo !== 'cidadeQueAnda') return map
  const { grid } = map
  const casa = (v: number): number => (Math.floor(v / grid) + 0.5) * grid
  const [x, y] = [casa(agora.x + agora.largura / 2), casa(agora.y + agora.altura / 2)]
  const doConves = (p: MapData['pins'][number]): boolean => p.kind === 'viagem' && p.description === NOME_DA_SAIDA && p.x >= antes.x && p.y >= antes.y && p.x <= antes.x + antes.largura && p.y <= antes.y + antes.altura
  return map.pins.some(doConves) ? { ...map, pins: map.pins.map((p) => (doConves(p) ? { ...p, x, y } : p)) } : map
}
