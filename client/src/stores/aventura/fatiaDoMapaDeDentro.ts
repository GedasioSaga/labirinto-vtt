/**
 * Fatia da store da aventura: O MAPA DE DENTRO DO VEÍCULO (V1, 26/12/2026) — criar a cena de dentro com a porta já presa no
 * veículo, usar uma cena que já existe, desligar, e tirar todos de dentro. A regra é de `lib/veiculo/mapaDeDentro.ts` e a
 * lotação, de `regras/veiculo/lotacao.ts`.
 *
 * Tudo aqui fica FORA do Ctrl+Z, como criar cena, e entra em TODOS os passos do desfazer das duas cenas: nenhum Ctrl+Z tira a
 * porta e deixa alguém preso lá dentro.
 */
import type { MapData, Pin, Token } from '../../types/map'
import type { LadoDeFora } from '../../types/mapa/vista'
import * as mapFactory from '../../lib/mapFactory'
import { escondidosDosJogadores } from '../../lib/nevoa/escondidoDosJogadores'
import { fichasDeJogadorNoMapa } from '../../lib/npcWatch'
import { arrivalPoint, arrivalSpot, travelExitsOf, unlinkBack } from '../../lib/pinTravel'
import { comOConves, ladosDoConves } from '../../regras/megaestruturas/cidadeNoMapa'
import { casaDeSaida } from '../../regras/veiculo/saida'
import { tamanhoAoEntrar } from '../../lib/tamanhoAoEntrar'
import type { SceneHistory } from '../../lib/travessiaDaFicha'
import { comAPortaNoVeiculo, mapaDeDentro, NOME_DA_SAIDA, portaDoVeiculo, portaNova, veiculosComPorta, type CenaDaAventura } from '../../lib/veiculo/mapaDeDentro'
import { aBordoNoVolante, comEntrada, comMotorista, driverOf, passengerIdsOf, vehicleOf } from '../../lib/vehicle'
import { comandosDoVeiculo, deOndePegou, lugarDeVolta } from '../../lib/veiculo/comando'
import { casaLivreNoVeiculo } from '../../lib/veiculo/trazerABordo'
import { pisoDe } from '../../lib/pisos'
import { lotacaoDoVeiculo, type EhDeJogador, type LotacaoDoVeiculo } from '../../regras/veiculo/lotacao'
import { chaoNaTelaDela } from '../chaoNaTelaDela'
import { personagensAtivos } from '../donoDasFichas'
import { useDonosDasFichasStore } from '../donosDasFichasStore'
import { ligarGenteDosVeiculos, type VeiculoComGente } from '../mapa/genteDentroDoVeiculo'
import { useMapStore } from '../mapStore'
import { withEmptyScene } from './cenaQueNasce'
import type { ContextoDaAventura } from './contexto'
import type { AdventureState } from './estado'
import type { EstadoDoMapaDeDentro } from './estadoDoMapaDeDentro'
import { cenasCarregadas } from './seletores'

/** O convés nasce menor que o mar: até 40 por 30 casas. O mestre muda o tamanho como em qualquer cena. */
const LARGURA_DE_DENTRO = 40
const ALTURA_DE_DENTRO = 30

export type EstadoLido = Pick<AdventureState, 'adventure' | 'activeSceneId' | 'cache' | 'pasta'>

/** As cenas carregadas, a aberta primeiro; mapa solto = só ele, sem id de cena. */
export function cenasDe(state: EstadoLido, live: MapData): readonly CenaDaAventura[] {
  return state.activeSceneId === null ? [{ sceneId: null, map: live }] : cenasCarregadas(state.activeSceneId, live, state.cache)
}

/**
 * Onde `ficha` sai: na casa que o mapa da tela da dona dela dá, como quando é ela que sai pela porta (`chegadasNaSessao.ts`). Uma por
 * vez, com quem já saiu no lugar (as que não são de `jaEstavam`): ninguém cai em cima de ninguém, também a que ela não vê.
 */
function casaForaDoVeiculo(fora: MapData, porta: Pin, ficha: Token, tamanho: number, jaEstavam: ReadonlySet<string>): { x: number; y: number } {
  const chao = chaoNaTelaDela(ficha.id, fora, { x: porta.x, y: porta.y, piso: porta.piso })
  if (chao === null) return casaDeSaida(fora, porta, ficha, tamanho) ?? arrivalSpot(fora, porta, tamanho, ficha.id)
  const naTela = new Set(chao.mapa.tokens.map((t) => t.id))
  const jaSairam = fora.tokens.filter((t) => !jaEstavam.has(t.id) && !naTela.has(t.id)).map((t) => ({ ...t, hidden: false, secret: false }))
  const mapa = { ...chao.mapa, tokens: [...chao.mapa.tokens, ...jaSairam] }
  const serve = (casa: { x: number; y: number }): boolean => !chao.cortada(porta, casa)
  return casaDeSaida(mapa, porta, ficha, tamanho, escondidosDosJogadores(mapa), serve) ?? arrivalSpot(mapa, porta, tamanho, ficha.id, serve)
}

/** A régua da casa de "ficha de jogador", para as fichas de `cenas`: o dono na mesa, a marca, ou o personagem de um jogador. */
export function deJogadorNaAventura(state: EstadoLido, cenas: readonly CenaDaAventura[]): EhDeJogador {
  const ids = fichasDeJogadorNoMapa(cenas.flatMap((c) => c.map.tokens), personagensAtivos(state), useDonosDasFichasStore.getState().posse)
  return (token) => ids.has(token.id)
}

/** O que o painel da ficha mostra do veículo `tokenId` da cena aberta. */
export interface VeiculoNoPainel {
  lotacao: LotacaoDoVeiculo
  /** O nome de cada cena, para dizer onde cada um está. */
  nomeDaCena: (sceneId: string | null) => string
  /** A cena de dentro; `null` = não tem. */
  dentro: { sceneId: string; nome: string; fundo: LadoDeFora | undefined } | null
  /** Tinha porta e ela não leva mais a lugar nenhum: apagada à mão, ou a cena de dentro foi apagada. */
  portaPerdida: boolean
  /** Fichas de jogador nas cenas de dentro: com alguma, desligar o mapa de dentro a deixaria sem saída. */
  jogadoresDentro: number
  /** O VOLANTE: a ficha que dirige; `null` = ninguém. */
  dirige: string | null
  /** A ficha é de um jogador? Dirigindo, é ele que move o veículo. */
  ehDeJogador: (tokenId: string | null) => boolean
  /** Os objetos de onde se pilota lá dentro. */
  comandos: number
  /** As cenas que podem virar o mapa de dentro: as carregadas, menos esta e as que já são de outro veículo. */
  cenas: { sceneId: string; nome: string }[]
}

/** Leitura para o painel; `null` = a ficha não é veículo nesta cena. */
export function veiculoNoPainel(state: EstadoLido, live: MapData, tokenId: string): VeiculoNoPainel | null {
  const token = live.tokens.find((t) => t.id === tokenId)
  if (token === undefined) return null
  const cenas = cenasDe(state, live)
  const ehDeJogador = deJogadorNaAventura(state, cenas)
  const lotacao = lotacaoDoVeiculo(cenas, state.activeSceneId, token, ehDeJogador)
  if (lotacao === null) return null
  const nomes = new Map((state.adventure?.scenes ?? []).map((cena): [string, string] => [cena.id, cena.name]))
  const nomeDaCena = (sceneId: string | null): string => (sceneId === null ? live.name : (nomes.get(sceneId) ?? ''))
  const la = mapaDeDentro(cenas, state.activeSceneId, token)
  const ocupadas = new Set(veiculosComPorta(cenas).flatMap(({ cena, token: outro }) => mapaDeDentro(cenas, cena.sceneId, outro)?.cena.sceneId ?? []))
  const dirige = driverOf(live, tokenId)
  return {
    lotacao,
    dirige,
    ehDeJogador: (id) => [...lotacao.porFora, ...lotacao.dentro.map((quem) => quem.token)].some((t) => t.id === id && ehDeJogador(t)),
    comandos: comandosDoVeiculo(cenas, state.activeSceneId, token).length,
    nomeDaCena,
    dentro: la === null ? null : { sceneId: la.cena.sceneId, nome: nomeDaCena(la.cena.sceneId), fundo: la.cena.map.ladoDeFora },
    jogadoresDentro: lotacao.dentro.filter((quem) => ehDeJogador(quem.token)).length,
    portaPerdida: la === null && token.veiculo?.entrada !== undefined,
    cenas: cenas.flatMap(({ sceneId }) => (sceneId === null || sceneId === state.activeSceneId || ocupadas.has(sceneId) ? [] : [{ sceneId, nome: nomeDaCena(sceneId) }])),
  }
}

/** O nome do veículo de que `sceneId` é o mapa de dentro; `null` = de nenhum. */
export function veiculoDaCenaDeDentro(state: EstadoLido, live: MapData, sceneId: string): string | null {
  const cenas = cenasDe(state, live)
  const dono = veiculosComPorta(cenas).find(({ cena, token }) => mapaDeDentro(cenas, cena.sceneId, token)?.cena.sceneId === sceneId)
  return dono === undefined ? null : nomeDoVeiculo(dono.token)
}

const nomeDoVeiculo = (token: Token): string => (token.name.trim() === '' ? 'veículo' : token.name.trim())

/** O veículo `tokenId` de `sceneId` com jogador dentro; `null` = ninguém (ou não é veículo). */
function comGenteDentro(state: EstadoLido, live: MapData, sceneId: string | null, token: Token): VeiculoComGente | null {
  if (token.veiculo?.entrada === undefined) return null
  const cenas = cenasDe(state, live)
  const ehDeJogador = deJogadorNaAventura(state, cenas)
  const lotacao = lotacaoDoVeiculo(cenas, sceneId, token, ehDeJogador)
  const quantos = lotacao === null ? 0 : lotacao.dentro.filter((quem) => ehDeJogador(quem.token)).length
  return quantos === 0 ? null : { tokenId: token.id, nome: nomeDoVeiculo(token), quantos }
}

/** O mesmo `mudar` no mapa e em todo passo do desfazer. */
export const emTodosOsPassos = ({ map, past, future }: SceneHistory, mudar: (map: MapData) => MapData): SceneHistory => ({ map: mudar(map), past: past.map(mudar), future: future.map(mudar) })

/** O centro da casa do meio; ocupado por outro pino, o lugar livre de `arrivalPoint`. */
function casaDoMeio(map: MapData): { x: number; y: number } {
  const livre = arrivalPoint(map)
  const casa = { x: (Math.floor(livre.x / map.grid) + 0.5) * map.grid, y: (Math.floor(livre.y / map.grid) + 0.5) * map.grid }
  return map.pins.some((p) => Math.hypot(p.x - casa.x, p.y - casa.y) < map.grid / 2) ? livre : casa
}

export function criarFatiaDoMapaDeDentro(ctx: ContextoDaAventura) {
  const { set, get } = ctx
  /** A porta de cada veículo que saiu do mapa e pode voltar (`guardarAPortaDoVeiculo`). */
  const portasGuardadas = new Map<string, Pin>()

  /** Muda a cena aberta em todos os passos, sem `withHistory`: não é um passo do Ctrl+Z. */
  const mudarAberta = (mudar: (map: MapData) => MapData): void => {
    const { map, past, future } = useMapStore.getState()
    useMapStore.setState(emTodosOsPassos({ map, past, future }, mudar))
  }
  const mudarDeFundo = (sceneId: string, mudar: (map: MapData) => MapData): boolean => {
    const { cache, dirty } = get()
    const slot = cache[sceneId]
    if (slot === undefined || slot.status !== 'ok') return false
    set({ cache: { ...cache, [sceneId]: { ...slot, ...emTodosOsPassos(slot, mudar) } }, dirty: { ...dirty, [sceneId]: true } })
    return true
  }
  const mudarNaCena = (sceneId: string, mudar: (map: MapData) => MapData): void => {
    if (sceneId === get().activeSceneId) mudarAberta(mudar)
    else mudarDeFundo(sceneId, mudar)
  }
  const mapaDa = (sceneId: string): MapData | null => cenasDe(get(), useMapStore.getState().map).find((c) => c.sceneId === sceneId)?.map ?? null

  /** Os jogadores de dentro do veículo que está em `sceneId` saem para o lado dele. Devolve quantos saíram. */
  const tirarOsDeDentro = (tokenId: string, sceneId: string): number => {
    const cenas = cenasDe(get(), useMapStore.getState().map)
    const token = mapaDa(sceneId)?.tokens.find((t) => t.id === tokenId)
    if (token === undefined) return 0
    const ehDeJogador = deJogadorNaAventura(get(), cenas)
    const dentro = lotacaoDoVeiculo(cenas, sceneId, token, ehDeJogador)?.dentro ?? []
    const jaEstavam = new Set(mapaDa(sceneId)?.tokens.map((t) => t.id))
    let quantos = 0
    for (const { token: ficha, cena } of dentro) {
      const fora = mapaDa(sceneId)
      const porta = fora === null ? null : portaDoVeiculo(fora, token)
      if (!ehDeJogador(ficha) || cena.sceneId === null || fora === null || porta === null) continue
      const tamanho = tamanhoAoEntrar(fora, ficha)
      const casa = casaForaDoVeiculo(fora, porta, ficha, tamanho, jaEstavam)
      if (get().transferToken(ficha.id, cena.sceneId, sceneId, casa.x, casa.y, porta.piso)) quantos += 1
    }
    return quantos
  }

  /** O veículo da cena aberta que ainda não tem mapa de dentro valendo. */
  const semMapaDeDentro = (tokenId: string): Token | null => {
    const live = useMapStore.getState().map
    const token = live.tokens.find((t) => t.id === tokenId)
    if (token === undefined || vehicleOf(token) === null) return null
    return mapaDeDentro(cenasDe(get(), live), get().activeSceneId, token) === null ? token : null
  }
  /** Põe a porta no veículo, já ligada ao pino `saidaId` da cena `sceneId`; a porta velha, sem par, sai. */
  const porPorta = (token: Token, portaId: string, sceneId: string, saidaId: string): void => {
    const live = useMapStore.getState().map
    const velha = portaDoVeiculo(live, token)?.id
    const porta = portaNova(live, token, portaId, { sceneId, pinId: saidaId })
    mudarAberta((map) => comAPortaNoVeiculo(velha === undefined ? map : { ...map, pins: map.pins.filter((p) => p.id !== velha) }, token, porta))
  }
  /**
   * O pino de dentro, na casa do meio da cena, que já leva de volta à porta. No meio da casa, e não no canto entre quatro: assim
   * os quatro primeiros a entrar chegam encostados nele, e ninguém precisa andar para poder sair.
   */
  const saidaPara = (map: MapData, id: string, activeSceneId: string, portaId: string) => ({
    ...mapFactory.buildPin(id, casaDoMeio(map), 'viagem'),
    description: NOME_DA_SAIDA,
    passagem: 'livre' as const,
    destino: { sceneId: activeSceneId, pinId: portaId },
  })

  ligarGenteDosVeiculos({
    ler: (tokenId) => {
      const live = useMapStore.getState().map
      const token = live.tokens.find((t) => t.id === tokenId)
      return token === undefined ? null : comGenteDentro(get(), live, get().activeSceneId, token)
    },
    tirarTodos: (tokenId) => void get().tirarTodosDoVeiculo(tokenId),
  })

  return {
    criarMapaDeDentro: (tokenId, nome, loosePath, conves) => {
      const token = semMapaDeDentro(tokenId)
      if (token === null) return null
      const live = useMapStore.getState().map
      const [width, height] = conves === undefined ? [Math.min(live.width, LARGURA_DE_DENTRO), Math.min(live.height, ALTURA_DE_DENTRO)] : ladosDoConves(conves)
      const doTamanhoDeDentro = { ...live, width, height }
      const { id: sceneId, patch } = withEmptyScene(get(), doTamanhoDeDentro, nome, loosePath, true)
      const slot = patch.cache?.[sceneId]
      const { activeSceneId } = patch
      if (slot === undefined || slot.status !== 'ok' || activeSceneId === undefined || activeSceneId === null) return null
      const portaId = crypto.randomUUID()
      const saidaId = crypto.randomUUID()
      const dentro = conves === undefined ? slot.map : comOConves(slot.map, conves, () => crypto.randomUUID())
      const map = mapFactory.addPin(dentro, saidaPara(dentro, saidaId, activeSceneId, portaId))
      set({ ...patch, cache: { ...patch.cache, [sceneId]: { ...slot, map } } })
      porPorta(token, portaId, sceneId, saidaId)
      // O mapa que cresceu para o veículo caber fica grande em todo passo: num Ctrl+Z, ele e a porta não caem fora do mapa.
      if (conves !== undefined) mudarAberta((m) => (m.width >= live.width && m.height >= live.height ? m : { ...m, width: Math.max(m.width, live.width), height: Math.max(m.height, live.height) }))
      return sceneId
    },

    usarCenaDeDentro: (tokenId, sceneId) => {
      const token = semMapaDeDentro(tokenId)
      const { activeSceneId } = get()
      const live = useMapStore.getState().map
      if (token === null || activeSceneId === null || !veiculoNoPainel(get(), live, tokenId)?.cenas.some((cena) => cena.sceneId === sceneId)) return false
      const slot = get().cache[sceneId]
      if (slot === undefined || slot.status !== 'ok') return false
      const portaId = crypto.randomUUID()
      // A saída que um "Desligar" deixou solta volta a valer, no lugar onde o mestre a pôs, em vez de nascer outra.
      const solta = slot.map.pins.find((p) => p.kind === 'viagem' && p.description === NOME_DA_SAIDA && (p.destino ?? null) === null && (p.saidas ?? []).length === 0)
      const nova = saidaPara(slot.map, solta?.id ?? crypto.randomUUID(), activeSceneId, portaId)
      const saida = solta === undefined ? nova : { ...solta, destino: nova.destino }
      const comASaida = (map: MapData): MapData =>
        map.pins.some((p) => p.id === saida.id) ? { ...map, pins: map.pins.map((p) => (p.id === saida.id ? { ...p, destino: saida.destino } : p)) } : mapFactory.addPin(map, saida)
      if (!mudarDeFundo(sceneId, comASaida)) return false
      porPorta(token, portaId, sceneId, saida.id)
      return true
    },

    desligarMapaDeDentro: (tokenId) => {
      const live = useMapStore.getState().map
      const token = live.tokens.find((t) => t.id === tokenId)
      const { activeSceneId } = get()
      if (token === undefined || token.veiculo?.entrada === undefined) return false
      if (comGenteDentro(get(), live, activeSceneId, token) !== null) return false
      const la = mapaDeDentro(cenasDe(get(), live), activeSceneId, token)
      const porta = portaDoVeiculo(live, token)
      // A cena de dentro fica, com o pino solto: o desenho é do mestre, e "Usar uma cena que já existe" a traz de volta.
      if (la !== null && activeSceneId !== null) mudarDeFundo(la.cena.sceneId, (map) => unlinkBack(map, la.saida.id, { sceneId: activeSceneId, pinId: la.porta.id }))
      mudarAberta((map) => comEntrada(porta === null ? map : { ...map, pins: map.pins.filter((p) => p.id !== porta.id) }, tokenId, null))
      return true
    },

    tirarTodosDoVeiculo: (tokenId) => {
      const { activeSceneId } = get()
      return activeSceneId === null ? 0 : tirarOsDeDentro(tokenId, activeSceneId)
    },

    porNoVolante: (vehicleId, tokenId) => {
      const { map, darOVolante, applyPlayerChange } = useMapStore.getState()
      const token = map.tokens.find((t) => t.id === vehicleId)
      const { activeSceneId } = get()
      const cenas = cenasDe(get(), map)
      // Quem dirigia volta para onde estava antes de pegar; por fora, segue a bordo (`lugarDeVolta`). Lido antes de o volante mudar.
      const dirigia = map.tokens.find((t) => t.id === driverOf(map, vehicleId))
      const volta = token === undefined || dirigia === undefined || dirigia.id === tokenId ? null : lugarDeVolta(cenas, activeSceneId, token, dirigia, (la, onde) => chaoNaTelaDela(dirigia.id, la, onde))
      const devolver = (): boolean =>
        volta !== null && dirigia !== undefined && activeSceneId !== null && volta.cena.sceneId !== null && get().transferToken(dirigia.id, activeSceneId, volta.cena.sceneId, volta.x, volta.y, volta.piso)
      if (tokenId === null) return devolver() || darOVolante(vehicleId, null)
      if (passengerIdsOf(map, vehicleId).includes(tokenId)) {
        if (volta === null) return darOVolante(vehicleId, tokenId)
        // A ida dela para dentro fica fora do Ctrl+Z, como toda travessia: a troca também, para ele não desfazer só a metade.
        applyPlayerChange((agora) => comMotorista(agora, vehicleId, tokenId))
        devolver()
        return true
      }
      if (token === undefined || activeSceneId === null) return false
      const quem = veiculoNoPainel(get(), map, vehicleId)?.lotacao.dentro.find((la) => la.token.id === tokenId)
      if (quem === undefined || quem.cena.sceneId === null) return false
      const veioDe = deOndePegou(cenas, activeSceneId, token, quem.cena, quem.token)
      const casa = casaLivreNoVeiculo(map, token)
      if (!get().transferToken(tokenId, quem.cena.sceneId, activeSceneId, casa.x, casa.y, pisoDe(token))) return false
      applyPlayerChange((agora) => aBordoNoVolante(agora, vehicleId, tokenId, veioDe))
      devolver()
      return true
    },

    guardarAPortaDoVeiculo: (tokenId, sceneId = get().activeSceneId ?? undefined) => {
      if (sceneId === undefined) return
      tirarOsDeDentro(tokenId, sceneId)
      const map = mapaDa(sceneId)
      const token = map?.tokens.find((t) => t.id === tokenId)
      const porta = map === null || token === undefined ? null : portaDoVeiculo(map, token)
      if (porta === null) return
      portasGuardadas.set(tokenId, porta)
      mudarNaCena(sceneId, (agora) => ({ ...agora, pins: agora.pins.filter((p) => p.id !== porta.id) }))
    },

    devolverAPortaDoVeiculo: (tokenId, sceneId = get().activeSceneId ?? undefined) => {
      const porta = portasGuardadas.get(tokenId)
      const map = sceneId === undefined ? null : mapaDa(sceneId)
      const token = map?.tokens.find((t) => t.id === tokenId)
      if (porta === undefined || sceneId === undefined || token === undefined) return
      portasGuardadas.delete(tokenId)
      mudarNaCena(sceneId, (agora) => (agora.pins.some((p) => p.id === porta.id) ? agora : comAPortaNoVeiculo(agora, token, porta)))
      // Sem a porta, a saída de lá perdeu o destino: ela volta a valer.
      for (const { destino } of travelExitsOf(porta)) {
        mudarNaCena(destino.sceneId, (la) => ({ ...la, pins: la.pins.map((p) => (p.id === destino.pinId ? { ...p, destino: { sceneId, pinId: porta.id } } : p)) }))
      }
    },
  } satisfies EstadoDoMapaDeDentro
}
