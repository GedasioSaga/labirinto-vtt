/**
 * ENTRAR E SAIR DO METRÔ (28/12/2026, `net/protocoloDoTrem.ts`): com o mapa de dentro criado, "Entrar" leva a jogadora para a Sala do vagão
 * e "Sair" a devolve ao lado do trem, onde ele estiver. A passagem é a de sempre (`transferResult`): aqui só se montam os dois pinos, de
 * mentira, no lugar em que a porta do vagão está agora. Assim o que ela já viu, quem a acompanha, o diário e o Desfazer vêm prontos.
 *
 * Lá dentro ela não recebe nada de fora: nem os vagões, nem a estação, nem o lugar. Sabe só se dá para sair agora.
 */
import { buildPin } from '../../lib/mapFactory'
import { comPiso } from '../../lib/pisos'
import { vehicleCarrying, vehicleOf } from '../../lib/vehicle'
import { passaPelaPorta } from '../../regras/ferrovia/estacao'
import { lugarNoTunel, type TremNaCena } from '../../regras/ferrovia/naCena'
import { folgaDoCarro } from '../../regras/ferrovia/naFrente'
import { naoSeguraOTrem } from '../../regras/ferrovia/plataforma'
import { chegadaLaDentro, naSala, ondeEstaLaDentro, salasDosCarros, type LugarPorDentro } from '../../regras/ferrovia/porDentro'
import { lugarMaisPerto, lugarNoMapa } from '../../regras/ferrovia/quemVai'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import type { MapData, Pin, RegionPoint, Token } from '../../types/map'
import type { RecusaDoTrem } from '../protocoloDoTrem'
import { allScenes, type HostScene, type HostWorld } from './mundoDaSessao'
import type { ValidTravel } from './registrosDaSessao'
import type { HostResult } from './resultadoDaSessao'

export interface ContextoDoDentroDoTrem {
  viajar: (playerId: string, clientId: string, travel: ValidTravel, world: HostWorld) => HostResult
  seenOnArrival: (playerId: string, to: MapData, lead: Token, at: { x: number; y: number; piso?: number }, going: ReadonlySet<string>) => ChaoDaChegada
  casaNoPino: (chegada: ChaoDaChegada, pino: Pin, ficha: Token) => RegionPoint
}

/** Quem pediu, de que cena, com que ficha. */
interface Pedido {
  clientId: string
  playerId: string
  scene: HostScene
  token: Token
  world: HostWorld
}

export interface TremDaCena {
  fora: HostScene
  trem: TremNaCena
}

type CenaComId = HostScene & { sceneId: string }
const comId = (scene: HostScene): scene is CenaComId => scene.sceneId !== null

/** De quantas casas da parede do vagão parte a procura do lugar de quem sai. */
const AO_LADO = 1

/** O trem de que esta cena é o lado de dentro, e a cena em que ele está; `null` = de nenhum. */
export function tremDaCenaDeDentro(scene: HostScene, world: HostWorld): TremDaCena | null {
  if (scene.sceneId === null) return null
  for (const fora of allScenes(world)) {
    const trem = fora.trens?.find((t) => t.trem.dentro === scene.sceneId)
    if (trem !== undefined) return { fora, trem }
  }
  return null
}

const lugarDela = (trem: TremNaCena, { map }: HostScene, token: Token): LugarPorDentro => ondeEstaLaDentro(salasDosCarros(trem.trem, map), token)

/** Do meio do vagão até ela, em casas do mapa de fora. */
const frenteEmCasas = (trem: TremNaCena, { vagao, frente }: LugarPorDentro, grid: number): number => (frente * (trem.carros[vagao]?.comprimento ?? 0)) / 2 / grid

/** Por que não dá para sair deste lugar do trem agora; `null` = dá. */
function porQueNaoSai({ fora, trem }: TremDaCena, lugar: LugarPorDentro): RecusaDoTrem | null {
  const carro = trem.carros[lugar.vagao]
  if (carro === undefined) return 'sem_saida'
  // Com o mestre deixando, sai-se andando ou de portas fechadas; dentro do morro, nunca.
  if (trem.trem.saiAndando !== true && trem.andando) return 'andando'
  if (trem.trem.saiAndando !== true && trem.portas === 0) return 'portas'
  return lugarNoTunel(carro, frenteEmCasas(trem, lugar, fora.map.grid), fora.map.grid) ? 'tunel' : null
}

/** O que ela sabe lá dentro: 1 = dá para sair agora. `null` = a cena não é o lado de dentro de um trem, ou nenhuma ficha dela está nela. */
export function podeSairDoTrem(minhas: readonly string[], scene: HostScene, world: HostWorld): 0 | 1 | null {
  const aqui = tremDaCenaDeDentro(scene, world)
  const delas = aqui === null ? [] : scene.map.tokens.filter((t) => minhas.includes(t.id) && t.hidden !== true)
  if (aqui === null || delas.length === 0) return null
  return delas.some((t) => porQueNaoSai(aqui, lugarDela(aqui.trem, scene, t)) === null) ? 1 : 0
}

export function criarDentroDoTrem({ viajar, seenOnArrival, casaNoPino }: ContextoDoDentroDoTrem) {
  const emVeiculo = ({ map }: HostScene, token: Token): boolean => vehicleOf(token) !== null || vehicleCarrying(map, token.id) !== null

  /**
   * Ela passa pela porta do carro `vagao`, já conferida, por este ponto dele; sem ele, pelo mais perto dela. `null` = este trem não tem mapa
   * de dentro: ela sobe no vagão.
   */
  function entrar({ clientId, playerId, scene, token, world }: Pedido, trem: TremNaCena, vagao: number, por: RegionPoint = token): HostResult | 'a_bordo' | null {
    const la = allScenes(world).filter(comId).find((s) => s.sceneId === trem.trem.dentro)
    const carro = trem.carros[vagao]
    if (la === undefined || carro === undefined || !comId(scene)) return null
    const { grid } = scene.map
    const salas = salasDosCarros(trem.trem, la.map)
    const { frente, lado } = lugarMaisPerto(carro, por, grid)
    const onde = chegadaLaDentro(salas, { vagao, frente: (frente * 2 * grid) / carro.comprimento, lado: lado < 0 ? -1 : 1 }, la.map.grid)
    if (onde === null) return null
    if (emVeiculo(scene, token)) return 'a_bordo'
    const travel: ValidTravel = {
      from: scene,
      to: la,
      pin: buildPin('porta-do-trem', token, 'viagem'),
      partner: buildPin('vagao-por-dentro', onde, 'viagem'),
      token,
      cabine: null,
      serve: (casa) => salas.some((sala) => naSala(sala, casa)),
    }
    return viajar(playerId, clientId, travel, world)
  }

  /** Ela sai para o lado do trem: o da porta que abriu ou, com as duas valendo, o mais perto dela. */
  function sair({ clientId, playerId, scene, token, world }: Pedido, aqui: TremDaCena): HostResult | RecusaDoTrem {
    const { fora, trem } = aqui
    const lugar = lugarDela(trem, scene, token)
    const recusa = porQueNaoSai(aqui, lugar)
    if (recusa !== null) return recusa
    const carro = trem.carros[lugar.vagao]
    if (!comId(scene) || !comId(fora) || carro === undefined) return 'sem_saida'
    if (emVeiculo(scene, token)) return 'a_bordo'
    const { map } = fora
    const { grid } = map
    // De portas fechadas, ou andando, ela só chega aqui com o mestre deixando.
    const portas = trem.portas === 0 || trem.andando ? 3 : trem.portas
    const lado = portas === 3 ? lugar.lado : portas === 1 ? 1 : -1
    const porta = lugarNoMapa(carro, { frente: frenteEmCasas(trem, lugar, grid), lado: lado * (carro.largura / 2 / grid + AO_LADO) }, grid)
    const partner = comPiso(buildPin('porta-do-trem', porta, 'viagem'), trem.piso)
    const raio = (token.size * grid) / 2
    const serve = (casa: RegionPoint): boolean => trem.carros.every((c) => folgaDoCarro(c, { ...casa, raio }) >= 0) && passaPelaPorta(carro, casa, portas)
    // Sem casa livre a passagem a poria no lugar da porta: melhor dizer que não dá do que deixá-la debaixo do trem.
    const chegada = seenOnArrival(playerId, map, token, { ...porta, piso: partner.piso }, new Set([token.id]))
    // A casa em que ela prenderia o próprio trem na partida só serve quando não há outra.
    const semSegurar = (c: RegionPoint): boolean => serve(c) && naoSeguraOTrem(map, trem, { id: token.id, x: c.x, y: c.y, size: token.size }, 'jogadora')
    const vale = [semSegurar, serve].find((regra) => regra(casaNoPino({ ...chegada, cortada: (de, para) => chegada.cortada(de, para) || !regra(para) }, partner, token)))
    if (vale === undefined) return 'sem_saida'
    return viajar(playerId, clientId, { from: scene, to: fora, pin: buildPin('vagao-por-dentro', token, 'viagem'), partner, token, cabine: null, serve: vale }, world)
  }

  return { entrar, sair }
}
