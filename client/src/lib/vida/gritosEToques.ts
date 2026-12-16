import type { MapData } from '../../types/map'
import { vidaDaCenaCompleta } from '../../types/mapa/vida'
import { ALARME, type AlarmeDaCena, comNivel } from '../../regras/vida/alarme'
import type { MotorDosNpcs } from '../caminhamento/tiqueDosNpcs'
import { chaveDaVida, type FichaComVida } from './fichas'
import { chaveDoFigurante } from './gente/passo'
import { toqueNaCena } from './alarmeNaCena'
import { gritoNaCena } from './grito'
import type { EventoDoGuarda } from './guarda'
import type { AvisosDaCena } from './tiro'
import type { Figurante, Sorte } from './tipos'

/** R4.3: a última ficha que um guarda flagrou em cada cena e onde (a Caçada vai lá). Da sessão: mora em quem chama. */
export type UltimoVistoPorCena = Map<string, { ficha: string; x: number; y: number }>

export interface EntradaDosGritosEToques {
  sceneId: string
  map: MapData
  fichas: ReadonlyMap<string, FichaComVida>
  eventos: readonly EventoDoGuarda[]
  alarme: AlarmeDaCena
  avisos: AvisosDaCena
  figurantes: readonly Figurante[]
  agora: number
  paradas: ReadonlySet<string>
  /** Anotado aqui a cada flagra, aviso ao alarme e alcance. */
  ultimoVisto: UltimoVistoPorCena
  /** O id da primeira onda; cada grito e cada toque gasta um (`ondas` diz quantos). */
  ondaId: number
  /** Quem foi chamado ou fugiu larga o pedido de caminho nesta agenda. */
  motor: MotorDosNpcs
  sorte: Sorte
}

/**
 * R4.3, DEPOIS DA CABEÇA DOS GUARDAS: cada flagra grita (a onda de 10 casas chama até 2 vizinhos que ouvem claro) e
 * põe a cena Calma em Atento; cada toque de alarme põe a Caçada e chama os guardas (`alarmeNaCena.ts`).
 */
export function gritosEToques(e: EntradaDosGritosEToques): { fichas: ReadonlyMap<string, FichaComVida>; avisos: AvisosDaCena; alarme: AlarmeDaCena; figurantes: readonly Figurante[] | null; ondas: number } {
  let { fichas, avisos, alarme } = e
  let figurantes: readonly Figurante[] | null = null
  let ondaId = e.ondaId
  const daCena = vidaDaCenaCompleta(e.map.vidaDaCena)
  for (const ev of e.eventos) {
    const ela = ev.ficha === undefined ? undefined : e.map.tokens.find((t) => t.id === ev.ficha)
    if (ela !== undefined && (ev.tipo === 'flagrou' || ev.tipo === 'aoAlarme' || ev.tipo === 'alcancou')) e.ultimoVisto.set(e.sceneId, { ficha: ela.id, x: ela.x, y: ela.y })
    if (ev.tipo === 'flagrou' && ev.ficha !== undefined) {
      const grito = gritoNaCena({ map: e.map, fichas, quem: ev.guarda, alvo: ev.ficha, agora: e.agora, ondaId, avisos, custos: daCena.som, secretaSegura: daCena.secretaSegura, paradas: e.paradas })
      ondaId += 1
      for (const id of grito.chamados) e.motor.agenda.cancelar(chaveDaVida(id))
      fichas = grito.fichas
      avisos = grito.avisos
      if (alarme.nivel === 'calmo') alarme = comNivel(alarme, 'atento', e.agora)
    }
    if (ev.tipo === 'tocou' && ev.objeto !== undefined) {
      const visto = e.ultimoVisto.get(e.sceneId)
      const toque = toqueNaCena({ map: e.map, fichas, figurantes: figurantes ?? e.figurantes, alarme, objeto: ev.objeto, por: ev.guarda, ...(visto === undefined ? {} : { ultimoVisto: visto }), agora: e.agora, ondaId, avisos, custos: daCena.som, secretaSegura: daCena.secretaSegura, sustoMs: ALARME.sustoDoAlarmeMs, sorte: e.sorte })
      if (!toque.tocou) continue
      ondaId += 1
      for (const id of toque.chamados) e.motor.agenda.cancelar(chaveDaVida(id))
      for (const id of toque.figurantesQueFugiram) e.motor.agenda.cancelar(chaveDoFigurante(e.sceneId, id))
      fichas = toque.fichas
      avisos = toque.avisos
      alarme = toque.alarme
      figurantes = toque.figurantes
    }
  }
  return { fichas, avisos, alarme, figurantes, ondas: ondaId - e.ondaId }
}
