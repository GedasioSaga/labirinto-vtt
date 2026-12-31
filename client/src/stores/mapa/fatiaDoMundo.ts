/** Fatia da store do mapa: a cena "Mapa do mundo" (`types/mapa/mundo.ts`). Tudo aqui entra no Ctrl+Z da cena; o mundo erguido mora fora (`mundo/erguidos.ts`). */
import * as mapFactory from '../../lib/mapFactory'
import type { MapData, Pin } from '../../types/map'
import type { GestoDoMundo, MundoDaCena } from '../../types/mapa/mundo'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoMundo {
  /** Um passo do Ctrl+Z; `juntar` une o arrasto de um controle num passo só. Fora de uma cena de mundo, nada acontece. */
  mudarMundo: (mudar: (antes: MundoDaCena) => MundoDaCena, juntar?: string) => void
  /** Um traço da mão. O pino do lugar anda com ele, e sai com ele. */
  gestoNoMundo: (gesto: GestoDoMundo) => void
  /** O pino de viagem do lugar e a ligação dele, num passo só. */
  porPinoDoLugar: (lugarId: string, pino: Pin) => void
}

function comGesto(map: MapData, mundo: MundoDaCena, gesto: GestoDoMundo): MapData {
  const novo: MundoDaCena = { ...mundo, gestos: [...(mundo.gestos ?? []), gesto] }
  const pinoId = gesto.tipo === 'mover' || gesto.tipo === 'tirar' ? mundo.pinos?.[gesto.id] : undefined
  if (pinoId === undefined) return { ...map, mundo: novo }
  if (gesto.tipo === 'mover') return { ...map, mundo: novo, pins: map.pins.map((p) => (p.id === pinoId ? { ...p, x: gesto.x, y: gesto.y } : p)) }
  // A cena do lugar tirado fica na lista: o que o mestre desenhou nela é dele.
  const pinos = Object.fromEntries(Object.entries(mundo.pinos ?? {}).filter(([, id]) => id !== pinoId))
  return { ...map, mundo: { ...novo, pinos }, pins: map.pins.filter((p) => p.id !== pinoId) }
}

export function criarFatiaDoMundo({ passoSeMudou }: ContextoDaStore): AcoesDoMundo {
  return {
    mudarMundo: (mudar, juntar) => passoSeMudou((m) => {
      if (m.mundo === undefined) return m
      const mundo = mudar(m.mundo)
      return mundo === m.mundo ? m : { ...m, mundo }
    }, juntar),
    gestoNoMundo: (gesto) => passoSeMudou((m) => (m.mundo === undefined ? m : comGesto(m, m.mundo, gesto))),
    porPinoDoLugar: (lugarId, pino) => passoSeMudou((m) => {
      if (m.mundo === undefined) return m
      const semEle = { ...m, pins: m.pins.filter((p) => p.id !== pino.id) }
      return { ...mapFactory.addPin(semEle, pino), mundo: { ...m.mundo, pinos: { ...m.mundo.pinos, [lugarId]: pino.id } } }
    }),
  }
}
