/**
 * A VIDA NA TELA DO EDITOR (rotina de NPC, R3): a ponte entre a sala (quem joga, o ruído do mestre) e o relógio da vida
 * (`stores/vidaStore.ts`), sem desenho.
 *
 * - `VigiaDosJogadoresDaVida`: diz ao relógio quais fichas são de jogadores da sala. Só elas enchem a suspeita dos
 *   guardas (R3.2); uma ficha do mestre andando à frente do guarda não é ninguém para ele.
 * - `ruidoDoMestre` (R3.3): o clique do Ruído na Mesa. O mesmo barulho vai aos jogadores (a onda decide quem ouve, com
 *   o mesmo alcance) e aos NPCs (`vidaStore.barulho`, pela linha da Cena), e o aviso diz o que cada um fez. Na sala
 *   secreta que segurou o som, o aviso traz "Deixar ouvirem", que faz o mesmo barulho de novo, solto.
 */
import { useEffect } from 'react'
import type { HostBridge } from '../net/hostBridge'
import { noiseFeedbackText } from '../lib/noise'
import { salaOnde } from '../lib/vida/sala'
import { cenaComVida } from '../lib/vida/ruidoDoMestre'
import { DEIXAR_OUVIREM, textoDoRuido } from '../components/vida/rotulosDoRuido'
import { vidaDaCenaCompleta } from '../types/mapa/vida'
import { useMapStore } from '../stores/mapStore'
import { usePausaDosNpcsStore } from '../stores/pausaDosNpcsStore'
import { useToastStore } from '../stores/toastStore'
import { useVidaStore } from '../stores/vidaStore'

export interface VigiaDosJogadoresDaVidaProps {
  /** As fichas de cada jogador da sala (`PlayerInfo.tokenIds`). */
  jogadores: ReadonlyArray<{ readonly tokenIds: readonly string[] }>
}

export function VigiaDosJogadoresDaVida({ jogadores }: VigiaDosJogadoresDaVidaProps) {
  const chave = jogadores.flatMap((j) => j.tokenIds).sort().join('|')
  useEffect(() => {
    useVidaStore.getState().definirFichasDosJogadores(new Set(chave === '' ? [] : chave.split('|')))
  }, [chave])
  return null
}

export interface RuidoDoMestre {
  x: number
  y: number
  alcance: number
  bridge: HostBridge | null
  /** Os jogadores da sala (o nome de quem ouviu sai daqui). */
  jogadores: ReadonlyArray<{ readonly playerId: string; readonly name: string }>
  deixado?: boolean
}

/** O clique do Ruído do mestre. Cena sem vida: o ruído de antes, com o aviso de antes. */
export function ruidoDoMestre(r: RuidoDoMestre): void {
  const { map, pisoAtivo } = useMapStore.getState()
  let ouviramIds: readonly string[] = []
  const heard = r.bridge?.noise(r.x, r.y, r.alcance, { piso: pisoAtivo, deixado: r.deixado === true, aoOuvir: (ids) => (ouviramIds = ids) }) ?? null
  const toasts = useToastStore.getState()
  if (!cenaComVida(map)) {
    toasts.push('info', noiseFeedbackText(heard))
    return
  }
  const feito = useVidaStore.getState().barulho({ x: r.x, y: r.y }, { alcance: r.alcance, jogadoresQueOuviram: ouviramIds, piso: pisoAtivo, deixado: r.deixado === true })
  const nomeDaSala = (id: string | null): string | null => (id === null ? null : (map.regions.find((g) => g.id === id)?.room?.name ?? null))
  const texto = textoDoRuido({
    modo: vidaDaCenaCompleta(map.vidaDaCena).ruido,
    lugar: nomeDaSala(salaOnde(map, { x: r.x, y: r.y }, pisoAtivo)),
    presa: feito === null || feito.presa === null ? null : (feito.presa.room?.name ?? 'sala secreta'),
    pausado: usePausaDosNpcsStore.getState().pausadaDesde !== null,
    reagiram: (feito?.reagiram ?? []).map((q) => ({ nome: q.nome, reacao: q.reacao })),
    ouviram: ouviramIds.map((id) => r.jogadores.find((j) => j.playerId === id)?.name ?? id),
  })
  const deixar = feito !== null && feito.presa !== null ? [{ label: DEIXAR_OUVIREM, run: () => ruidoDoMestre({ ...r, deixado: true }) }] : undefined
  toasts.push('info', texto, undefined, deixar === undefined ? {} : { actions: deixar })
}
