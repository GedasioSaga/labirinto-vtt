import type { MotivoDaRecusa } from '../aoVivo/motor'
import type { VideoDoYoutube } from '../biblioteca'

/**
 * POR QUE O VÍDEO DE UM LUGAR NÃO TOCOU (23/12/2026): a sala ou o objeto fica mudo e o mestre lê o motivo ao lado de
 * "Qual som". Quem anota: o editor e o "Ouvir" (neste computador) e a ponte (o `som.falhou` de um jogador). Some quando o
 * vídeo toca aqui. Só na memória: nada disto vai ao mapa nem ao jogador.
 */

export interface FalhaDoVideo {
  motivo: MotivoDaRecusa
  /** O jogador em cuja tela ele não tocou; `null` = neste computador. */
  quem: string | null
}

const falhas = new Map<VideoDoYoutube, FalhaDoVideo>()
const ouvintes = new Set<() => void>()

function avisar(): void {
  for (const ouvinte of [...ouvintes]) ouvinte()
}

/** `true` = é novidade (vale avisar o mestre); a mesma falha da mesma tela não conta de novo. */
export function anotarFalhaDoVideo(video: VideoDoYoutube, falha: FalhaDoVideo): boolean {
  const antes = falhas.get(video)
  if (antes !== undefined && antes.motivo === falha.motivo && antes.quem === falha.quem) return false
  falhas.set(video, falha)
  avisar()
  return true
}

export function esquecerFalhaDoVideo(video: VideoDoYoutube): void {
  if (falhas.delete(video)) avisar()
}

export function falhaDoVideo(video: VideoDoYoutube | null): FalhaDoVideo | null {
  return video === null ? null : (falhas.get(video) ?? null)
}

/** Para o `useSyncExternalStore` do painel. */
export function assinarFalhasDosVideos(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

/** O fim da frase "Não tocou: …". */
const PORQUE: Partial<Record<MotivoDaRecusa, string>> = {
  'youtube-bloqueado': 'este vídeo não deixa tocar fora do YouTube. Escolha outro.',
  'youtube-indisponivel': 'o vídeo foi removido ou é privado. Escolha outro.',
  'nao-carregou': 'o YouTube não respondeu. Confira a internet.',
  'fonte-invalida': 'o YouTube não reconheceu este vídeo.',
  'sem-gesto': 'a tela ainda não recebeu um toque.',
}

export function fraseDaFalhaDoVideo({ motivo, quem }: FalhaDoVideo): string {
  return `Não tocou ${quem === null ? 'neste computador' : `na tela de ${quem}`}: ${PORQUE[motivo] ?? 'o YouTube recusou o vídeo.'}`
}
