/**
 * Fatia da store da aventura: O MAPA DE DENTRO DO METRÔ (28/12/2026) — criar a cena com uma Sala por carro, desligar, e tirar todos de
 * dentro. O desenho é de `lib/ferrovia/metroPorDentro.ts`, e a conta de quem está em que carro, de `regras/ferrovia/porDentro.ts`.
 *
 * Como no veículo, fica FORA do Ctrl+Z e entra em TODOS os passos do desfazer da cena: nenhum Ctrl+Z tira a ligação e deixa alguém preso lá.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { comOsCarrosPorDentro, tamanhoPorDentro } from '../../lib/ferrovia/metroPorDentro'
import { buildPin } from '../../lib/mapFactory'
import { arrivalPoint, arrivalSpot } from '../../lib/pinTravel'
import { comPiso } from '../../lib/pisos'
import { tamanhoAoEntrar } from '../../lib/tamanhoAoEntrar'
import { linhaDaFila } from '../../regras/ferrovia/fila'
import { tremDoMapa } from '../../regras/ferrovia/naCena'
import { folgaDoCarro } from '../../regras/ferrovia/naFrente'
import { naoSeguraOTrem } from '../../regras/ferrovia/plataforma'
import { ondeEstaLaDentro, salasDosCarros, type LugarPorDentro } from '../../regras/ferrovia/porDentro'
import { lugarNoMapa } from '../../regras/ferrovia/quemVai'
import { guardarOLugarDosTrens, ligarGenteDosTrens } from '../mapa/genteNoTrem'
import { useMapStore } from '../mapStore'
import { withEmptyScene } from './cenaQueNasce'
import type { ContextoDaAventura } from './contexto'
import type { EstadoDoDentroDoTrem } from './estadoDoDentroDoTrem'
import { cenasDe, deJogadorNaAventura, emTodosOsPassos, type EstadoLido } from './fatiaDoMapaDeDentro'

/** O que a ficha do trem mostra do mapa de dentro. */
export interface DentroDoTremNoPainel {
  sceneId: string
  nome: string
  /** Quem está lá, com o carro de cada um. */
  quem: readonly { token: Token; vagao: number }[]
  /** Quantas são fichas de jogador: com alguma lá, desligar ou apagar o trem a deixaria sem saída. */
  jogadores: number
  /** Há carro sem Sala lá dentro: entrou no trem depois da cena. */
  carroSemSala: boolean
}

/** O mapa de dentro do metrô `trem` da cena aberta; `null` = não tem, ou a cena foi apagada. */
export function dentroDoTremNoPainel(state: EstadoLido, live: MapData, trem: Trem): DentroDoTremNoPainel | null {
  if (trem.dentro === undefined || state.activeSceneId === null) return null
  const cenas = cenasDe(state, live)
  const la = cenas.find((c) => c.sceneId === trem.dentro)
  if (la === undefined) return null
  const salas = salasDosCarros(trem, la.map)
  const ehDeJogador = deJogadorNaAventura(state, cenas)
  const quem = la.map.tokens.map((token) => ({ token, vagao: ondeEstaLaDentro(salas, token).vagao }))
  return {
    sceneId: trem.dentro,
    nome: state.adventure?.scenes.find((cena) => cena.id === trem.dentro)?.name ?? '',
    quem,
    jogadores: quem.filter(({ token }) => ehDeJogador(token)).length,
    carroSemSala: salas.length < trem.vagoes.length,
  }
}

const comSalas = (trem: Trem, dentro: string, salas: ReadonlyMap<string, string>): Trem => ({
  ...trem,
  dentro,
  vagoes: trem.vagoes.map(({ sala: _deOutraCena, ...v }) => {
    const sala = salas.get(v.id)
    return sala === undefined ? v : { ...v, sala }
  }),
})

function semDentro({ dentro: _cena, ...trem }: Trem): Trem {
  return { ...trem, vagoes: trem.vagoes.map(({ sala: _sala, ...v }) => v) }
}

/** O mapa com o trem mudado. No passo do desfazer de antes dele, com a linha dele já lá, ele entra como está agora: sumido, prenderia quem está dentro. */
function comOTrem(map: MapData, trem: Trem, mudar: (trem: Trem) => Trem): MapData {
  const trens = map.trens ?? []
  if (trens.some((t) => t.id === trem.id)) return { ...map, trens: trens.map((t) => (t.id === trem.id ? mudar(t) : t)) }
  return map.trilhos?.some((t) => t.id === trem.trilho) === true ? { ...map, trens: [...trens, mudar(trem)] } : map
}

/** De quantas casas da parede do carro parte a procura do lugar de quem sai. */
const AO_LADO = 1

/** A casa livre ao lado do trem para quem estava em `daqui`: primeiro do lado em que ela estava. Sem lugar ali, o de sempre de quem chega sem pino. */
function casaAoLadoDoTrem(map: MapData, trem: Trem, daqui: LugarPorDentro, tamanho: number, id: string): RegionPoint & { piso?: number } {
  const parado = tremDoMapa(map, trem)
  const carro = parado?.carros[daqui.vagao]
  if (parado === null || carro === undefined) return arrivalPoint(map)
  const { grid } = map
  const raio = (tamanho * grid) / 2
  type Regra = (casa: RegionPoint) => boolean
  const foraDele: Regra = (casa) => parado.carros.every((c) => folgaDoCarro(c, { ...casa, raio }) >= 0)
  // A casa em que ela prenderia o próprio trem na partida só serve quando não há outra.
  const semSegurar: Regra = (casa) => foraDele(casa) && naoSeguraOTrem(map, parado, { id, ...casa, size: tamanho }, 'mestre')
  const doLado = (lado: 1 | -1, serve: Regra): RegionPoint => {
    const onde = lugarNoMapa(carro, { frente: (daqui.frente * carro.comprimento) / 2 / grid, lado: lado * (carro.largura / 2 / grid + AO_LADO) }, grid)
    return arrivalSpot(map, comPiso(buildPin('ao-lado-do-trem', onde, 'viagem'), parado.piso), tamanho, id, serve)
  }
  const outro: 1 | -1 = daqui.lado === 1 ? -1 : 1
  const procura = (serve: Regra): RegionPoint | undefined => [daqui.lado, outro].map((lado) => doLado(lado, serve)).find(serve)
  const casa = procura(semSegurar) ?? procura(foraDele) ?? doLado(outro, foraDele)
  return { ...casa, ...(parado.piso === 0 ? {} : { piso: parado.piso }) }
}

export function criarFatiaDoDentroDoTrem({ set, get }: ContextoDaAventura) {
  /** Muda a cena aberta em todos os passos, sem ser um passo do Ctrl+Z. */
  const mudarAberta = (mudar: (map: MapData) => MapData): void => {
    const { map, past, future } = useMapStore.getState()
    useMapStore.setState(emTodosOsPassos({ map, past, future }, mudar))
  }
  const tremAberto = (tremId: string): Trem | undefined => useMapStore.getState().map.trens?.find((t) => t.id === tremId)
  const jogadoresLa = (trem: Trem): number => dentroDoTremNoPainel(get(), useMapStore.getState().map, trem)?.jogadores ?? 0
  ligarGenteDosTrens({ jogadoresLa, tirarTodos: (tremId) => void get().tirarTodosDoTrem(tremId) })

  return {
    criarDentroDoTrem: (tremId, nome, loosePath) => {
      const live = useMapStore.getState().map
      const trem = tremAberto(tremId)
      if (trem === undefined || linhaDaFila(trem.vagoes) !== 'metro' || dentroDoTremNoPainel(get(), live, trem) !== null) return null
      const { id: sceneId, patch } = withEmptyScene(get(), { ...live, ...tamanhoPorDentro(trem.vagoes.length) }, nome, loosePath, true, 'blocked')
      const slot = patch.cache?.[sceneId]
      if (slot === undefined || slot.status !== 'ok') return null
      const { map, salas } = comOsCarrosPorDentro(slot.map, trem.vagoes)
      set({ ...patch, cache: { ...patch.cache, [sceneId]: { ...slot, map } } })
      const porCarro = new Map(trem.vagoes.map((v, i) => [v.id, salas[i]]))
      mudarAberta((m) => comOTrem(m, trem, (t) => comSalas(t, sceneId, porCarro)))
      return sceneId
    },

    desligarDentroDoTrem: (tremId) => {
      const trem = tremAberto(tremId)
      if (trem?.dentro === undefined || jogadoresLa(trem) > 0) return false
      mudarAberta((m) => ({ ...m, trens: m.trens?.map((t) => (t.id === tremId ? semDentro(t) : t)) }))
      return true
    },

    tirarTodosDoTrem: (tremId) => {
      guardarOLugarDosTrens()
      const { activeSceneId } = get()
      const live = useMapStore.getState().map
      const trem = tremAberto(tremId)
      const la = trem === undefined ? null : dentroDoTremNoPainel(get(), live, trem)
      if (trem === undefined || la === null || activeSceneId === null) return 0
      const cenas = cenasDe(get(), live)
      const ehDeJogador = deJogadorNaAventura(get(), cenas)
      const deDentro = cenas.find((c) => c.sceneId === la.sceneId)?.map
      const salas = deDentro === undefined ? [] : salasDosCarros(trem, deDentro)
      let quantos = 0
      for (const { token } of la.quem) {
        if (!ehDeJogador(token)) continue
        // Uma por vez, com quem já saiu no lugar: ninguém cai em cima de ninguém.
        const fora = useMapStore.getState().map
        const casa = casaAoLadoDoTrem(fora, trem, ondeEstaLaDentro(salas, token), tamanhoAoEntrar(fora, token), token.id)
        if (get().transferToken(token.id, la.sceneId, activeSceneId, casa.x, casa.y, casa.piso)) quantos += 1
      }
      return quantos
    },
  } satisfies EstadoDoDentroDoTrem
}
