/**
 * O TEMPO DA VIAGEM NO CALENDÁRIO DA CAMPANHA: o mundo guarda quantos minutos o grupo já andou nele, e a agenda anda pela
 * diferença. Por ser a diferença, o Ctrl+Z da viagem devolve o dia, e refazer torna a passar. Um caminho só: ninguém mais mexe
 * na agenda por causa do mundo.
 */
import { levarAgendaA, novaAgenda, type AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import { maisMinutos } from '../../regras/calendario/saltos'
import type { MapData } from '../../types/map'
import { useAdventureStore } from '../adventureStore'
import { dispararEventos, type SoarAlarme } from '../eventosDaAgenda'
import { useMapStore } from '../mapStore'

/** A última vez que a viagem mexeu na agenda: enquanto ninguém mexer depois, voltar atrás devolve até os eventos que dispararam. */
interface Passo { antes: AgendaDaCampanha; depois: AgendaDaCampanha; minutos: number }

/** Começa a escutar. `alarme` é lido na hora: a sala abre e fecha com o mundo na tela. Devolve o desligar. */
export function ligarTempoDaViagem(alarme: () => SoarAlarme | undefined): () => void {
  let passos: Passo[] = []

  const andar = (minutos: number): void => {
    if (useAdventureStore.getState().adventure === null) useAdventureStore.getState().virarAventura(null)
    const { adventure, setAgenda } = useAdventureStore.getState()
    if (adventure === null) return
    const antes = adventure.agenda ?? novaAgenda()
    if (minutos < 0) {
      const ultimo = passos.at(-1)
      if (ultimo !== undefined && ultimo.minutos === -minutos && adventure.agenda === ultimo.depois) { passos = passos.slice(0, -1); setAgenda(ultimo.antes); return }
      // O mestre já mexeu na hora depois da viagem: volta só a hora, e o que disparou fica.
      passos = []
      setAgenda({ ...antes, agora: maisMinutos(antes.agora, minutos) })
      return
    }
    const { agenda, disparados } = levarAgendaA(antes, maisMinutos(antes.agora, minutos))
    setAgenda(agenda)
    const gravada = useAdventureStore.getState().adventure?.agenda
    if (gravada !== undefined) passos = [...passos, { antes, depois: gravada, minutos }]
    dispararEventos(disparados, antes.calendario, alarme())
  }

  const minutosDe = (m: MapData): number => m.mundo?.minutos ?? 0
  return useMapStore.subscribe((agora, antes) => {
    if (agora.map === antes.map) return
    // Trocar de cena e abrir arquivo também mudam o mapa, e não são viagem.
    if (agora.map.id !== antes.map.id || agora.map.mundo === undefined || antes.map.mundo === undefined || agora.map.mundo.semente !== antes.map.mundo.semente) { passos = agora.map.id === antes.map.id ? passos : []; return }
    const minutos = minutosDe(agora.map) - minutosDe(antes.map)
    if (minutos !== 0) andar(minutos)
  })
}
