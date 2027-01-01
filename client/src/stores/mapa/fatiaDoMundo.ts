/** Fatia da store do mapa: a cena "Mapa do mundo" (`types/mapa/mundo.ts`). O desenho e as escolhas entram no Ctrl+Z da cena; o mundo erguido mora fora (`mundo/erguidos.ts`). */
import * as mapFactory from '../../lib/mapFactory'
import type { MapData, Pin } from '../../types/map'
import type { GestoDoMundo, MundoDaCena, PontoDoMundo } from '../../types/mapa/mundo'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoMundo {
  /** Um passo do Ctrl+Z; `juntar` une o arrasto de um controle num passo só. Fora de uma cena de mundo, nada acontece. */
  mudarMundo: (mudar: (antes: MundoDaCena) => MundoDaCena, juntar?: string) => void
  /** Um traço da mão. O pino do lugar anda com ele, e sai com ele. */
  gestoNoMundo: (gesto: GestoDoMundo) => void
  /**
   * O pino de viagem do lugar e a ligação dele. Não é um traço: vai em todos os passos do desfazer, como o nome da cena. Sem isso, o
   * Ctrl+Z do desenho levaria a ligação junto, sem nada mudar na tela, e abrir o lugar de novo faria uma segunda cidade.
   */
  porPinoDoLugar: (lugarId: string, pino: Pin) => void
}

/** Como começa o id do lugar que o mestre pôs à mão (`mundo/mao.ts`). */
const DA_MAO = 'lugar-'
/**
 * O lugar ainda existe? O tirado não, nem o que a mão pôs num desenho que não está mais aqui. Vale o último gesto: a vila que virou cidade sai
 * e volta com o mesmo número, e a cena dela continua ligada.
 */
function existe({ gestos = [] }: MundoDaCena, id: string): boolean {
  let vive = !id.startsWith(DA_MAO)
  for (const g of gestos) if ((g.tipo === 'lugar' || g.tipo === 'tirar') && g.id === id) vive = g.tipo === 'lugar'
  return vive
}
/** Onde a mão deixou o lugar. Nada, se ela nunca mexeu nele. */
function ondeFicou({ gestos = [] }: MundoDaCena, id: string): PontoDoMundo | undefined {
  let onde: PontoDoMundo | undefined
  for (const g of gestos) if ((g.tipo === 'lugar' || g.tipo === 'mover') && g.id === id) onde = { x: g.x, y: g.y }
  return onde
}

/** O mapa com o mundo novo. O pino do lugar que saiu com o mundo de antes sai também: sozinho, ficaria invisível e sem ter como apagar. */
function comOMundo(map: MapData, antes: MundoDaCena, mudado: MundoDaCena): MapData {
  const dele = Object.entries(antes.pinos ?? {}), ficam = Object.entries(mudado.pinos ?? {}).filter(([id]) => existe(mudado, id)), idsQueFicam = new Set(ficam.map(([, id]) => id))
  const mundo = ficam.length === Object.keys(mudado.pinos ?? {}).length ? mudado : { ...mudado, pinos: Object.fromEntries(ficam) }
  const saem = new Set(dele.map(([, id]) => id).filter((id) => !idsQueFicam.has(id))), lugarDo = new Map(ficam.map(([lugar, pino]) => [pino, lugar]))
  // O pino anda com o lugar.
  const pins = map.pins.filter((p) => !saem.has(p.id)).map((p) => { const lugar = lugarDo.get(p.id), onde = lugar === undefined ? undefined : ondeFicou(antes, lugar); return !onde || (onde.x === p.x && onde.y === p.y) ? p : { ...p, ...onde } })
  return pins.length === map.pins.length && pins.every((p, i) => p === map.pins[i]) ? { ...map, mundo } : { ...map, mundo, pins }
}
// A cena do lugar tirado fica na lista: o que o mestre desenhou nela é dele.
const comGesto = (map: MapData, mundo: MundoDaCena, gesto: GestoDoMundo): MapData => comOMundo(map, mundo, { ...mundo, gestos: [...(mundo.gestos ?? []), gesto] })

export function criarFatiaDoMundo({ get, set, passoSeMudou }: ContextoDaStore): AcoesDoMundo {
  return {
    mudarMundo: (mudar, juntar) => passoSeMudou((m) => {
      if (m.mundo === undefined) return m
      const mundo = mudar(m.mundo)
      return mundo === m.mundo ? m : comOMundo(m, m.mundo, mundo)
    }, juntar),
    gestoNoMundo: (gesto) => passoSeMudou((m) => (m.mundo === undefined ? m : comGesto(m, m.mundo, gesto))),
    porPinoDoLugar: (lugarId, pino) => {
      const { map, past, future } = get(), semente = map.mundo?.semente
      if (semente === undefined) return
      // O passo de um mundo de antes do sorteio não tem este lugar.
      const ligar = (m: MapData): MapData => (m.mundo?.semente !== semente || !existe(m.mundo, lugarId) ? m : { ...mapFactory.addPin({ ...m, pins: m.pins.filter((p) => p.id !== pino.id) }, pino), mundo: { ...m.mundo, pinos: { ...m.mundo.pinos, [lugarId]: pino.id } } })
      set({ map: ligar(map), past: past.map(ligar), future: future.map(ligar) })
    },
  }
}
