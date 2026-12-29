/**
 * A PLACA DE PRESSÃO no app do mestre (29/12/2026): liga a vigia (`net/vigiaDasPlacas.ts`, a mesma da Visão de jogador) às stores do editor,
 * na cena aberta e nas de fundo. Tudo sai fora do Ctrl+Z.
 *
 * O que o mestre arrasta conta só onde ele solta: arrastar não é andar. Enquanto ele leva uma peça na mão, ela pesa no lugar de onde saiu, e
 * o que as jogadoras andam nesse meio conta normalmente.
 */
import { ehFichaDeJogador } from '../components/vida/soltarJeito'
import { criarVigiaDasPlacas } from '../net/vigiaDasPlacas'
import { useAdventureStore } from '../stores/adventureStore'
import { gestoEmCurso } from '../stores/mapa/gesto'
import { changedOnlyByPlayer, useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, RegionPoint, Token } from '../types/map'
import { donoDaFicha, entregaNaSalaAberta, estadosDaAventura, fichasDaSalaAberta, mapaDaCena, motorDoApp, recadoPara } from './automacaoNoApp'

const ESPERA_DO_GESTO_MS = 60

interface Peca extends RegionPoint {
  id: string
}

/** Guarda de onde saiu cada peça que o arrasto do mestre moveu entre os dois mapas (o arrasto não muda a ordem delas). */
function anotarDeOndeSairam(naMao: Map<string, RegionPoint>, antes: readonly Peca[], agora: readonly Peca[]): void {
  if (antes === agora) return
  agora.forEach((peca, i) => {
    const era = antes[i]
    if (era === undefined || era === peca || era.id !== peca.id || (era.x === peca.x && era.y === peca.y) || naMao.has(peca.id)) return
    naMao.set(peca.id, { x: era.x, y: era.y })
  })
}

const deVolta = <T extends Peca>(pecas: readonly T[], naMao: ReadonlyMap<string, RegionPoint>): T[] =>
  pecas.map((peca) => {
    const de = naMao.get(peca.id)
    return de === undefined ? peca : { ...peca, x: de.x, y: de.y }
  })

/** Quem pesa como jogador: a marcada, a do personagem de jogador e a que alguém da sala leva. Lê a sala uma vez. */
export function quemEhJogador(): (ficha: Token) => boolean {
  const daSala = fichasDaSalaAberta()
  return (ficha) => ehFichaDeJogador(ficha) || daSala.has(ficha.id)
}

const cenaDoMapa = (mapaId: string): { sceneId?: string } | null => {
  if (useMapStore.getState().map.id === mapaId) return {}
  const deFundo = Object.entries(useAdventureStore.getState().cache).find(([, slot]) => slot.status === 'ok' && slot.map.id === mapaId)
  return deFundo === undefined ? null : { sceneId: deFundo[0] }
}

/** Começa a vigiar; devolve o parar. */
export function vigiarAsPlacas(): () => void {
  /** O que o mestre leva na mão agora, na cena aberta, e de onde saiu. */
  const naMao = new Map<string, RegionPoint>()
  let esperaDoGesto: ReturnType<typeof setTimeout> | undefined

  const vigia = criarVigiaDasPlacas({
    mapaDaCena,
    cenaDoMapa,
    paraPesar: (map) => (naMao.size === 0 || map.id !== useMapStore.getState().map.id ? map : { ...map, tokens: deVolta(map.tokens, naMao), props: deVolta(map.props, naMao) }),
    gravar: (sceneId, transform) => {
      if (sceneId === undefined) useMapStore.getState().applyPlayerChange(transform)
      else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, transform)
    },
    motor: motorDoApp,
    fixas: fichasDaSalaAberta,
    entregar: entregaNaSalaAberta,
    estados: estadosDaAventura,
    ehJogador: quemEhJogador,
    donoDaFicha,
    recado: recadoPara,
    avisos: {
      push: (kind, text, durationMs, extras) => useToastStore.getState().push(kind, text, durationMs, extras),
      dismiss: (id) => useToastStore.getState().dismiss(id),
    },
    esperar: (ms, rodar) => {
      const id = setTimeout(rodar, ms)
      return () => clearTimeout(id)
    },
  })

  /** Soltou: o que estava na mão passa a pesar onde ficou, sem ter "passado" por nada no caminho. */
  const largar = (map: MapData): void => {
    clearTimeout(esperaDoGesto)
    esperaDoGesto = undefined
    naMao.clear()
    vigia.esquecer(map.id)
  }
  const esperarSoltar = (): void => {
    esperaDoGesto ??= setTimeout(() => {
      esperaDoGesto = undefined
      if (gestoEmCurso()) {
        esperarSoltar()
        return
      }
      largar(useMapStore.getState().map)
      vigia.conferir(undefined)
    }, ESPERA_DO_GESTO_MS)
  }

  const paraCena = useMapStore.subscribe(({ map, past }, { map: antes, past: passado }) => {
    if (map === antes) return
    if (map.id === antes.id && gestoEmCurso()) {
      if (!changedOnlyByPlayer(map, antes)) {
        anotarDeOndeSairam(naMao, antes.tokens, map.tokens)
        anotarDeOndeSairam(naMao, antes.props, map.props)
        esperarSoltar()
        return
      }
    } else if (esperaDoGesto !== undefined || past.length !== passado.length || past.at(-1) === antes) {
      // O arrasto que acabou, ou um passo do Ctrl+Z: foi o mestre que pôs a ficha ali, ela não andou.
      largar(map)
    }
    vigia.conferir(undefined)
  })
  const paraFundo = useAdventureStore.subscribe(({ cache }, { cache: antes }) => {
    if (cache === antes) return
    const aberta = useMapStore.getState().map.id
    for (const [sceneId, slot] of Object.entries(cache)) if (slot !== antes[sceneId] && slot.status === 'ok' && slot.map.id !== aberta) vigia.conferir(sceneId)
  })
  vigia.conferir(undefined)

  return () => {
    paraCena()
    paraFundo()
    clearTimeout(esperaDoGesto)
    vigia.parar()
  }
}
