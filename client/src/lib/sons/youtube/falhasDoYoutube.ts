import type { MotivoDaRecusa } from '../aoVivo/motor'
import type { VideoDoYoutube } from '../biblioteca'

/**
 * POR QUE O VÍDEO DE UM LUGAR NÃO TOCOU (23/12/2026): a sala ou o objeto fica mudo e o mestre lê o motivo ao lado de
 * "Qual som". Quem anota: o editor e o "Ouvir" (neste computador) e a ponte (o `som.falhou` de um jogador).
 *
 * Uma anotação por vídeo E por tela: a falha de um jogador não apaga a do outro, e a tela que tenta de novo não vira outro
 * aviso. Some quando o vídeo toca naquela tela (o `som.tocou` do jogador) ou quando o mestre troca o som. Só na memória:
 * nada disto vai ao mapa nem ao jogador.
 */

export interface FalhaDoVideo {
  motivo: MotivoDaRecusa
  /** O jogador em cuja tela ele não tocou; `null` = neste computador. */
  quem: string | null
}

interface FalhaAnotada {
  falha: FalhaDoVideo
  emMs: number
}

/** De quem é a tela: o id do jogador; `null` = este computador. */
type Tela = string | null

/** Sem resposta do YouTube, quanto o vídeo fica no fim da fila daquele jogador antes de ter outra chance. */
const OUTRA_CHANCE_MS = 120_000

const falhas = new Map<VideoDoYoutube, Map<Tela, FalhaAnotada>>()
const ouvintes = new Set<() => void>()

function avisar(): void {
  for (const ouvinte of [...ouvintes]) ouvinte()
}

/** `true` = é a primeira deste vídeo nesta tela (vale avisar o mestre); a repetida só atualiza a hora e o motivo. */
export function anotarFalhaDoVideo(video: VideoDoYoutube, falha: FalhaDoVideo, tela: Tela = null): boolean {
  const doVideo = falhas.get(video) ?? new Map<Tela, FalhaAnotada>()
  const antes = doVideo.get(tela)
  const mesma = antes !== undefined && antes.falha.motivo === falha.motivo && antes.falha.quem === falha.quem
  doVideo.set(tela, { falha: mesma ? antes.falha : falha, emMs: Date.now() })
  falhas.set(video, doVideo)
  if (!mesma) avisar()
  return antes === undefined
}

/** O vídeo tocou nesta tela. */
export function esquecerFalhaDoVideo(video: VideoDoYoutube, tela: Tela = null): void {
  const doVideo = falhas.get(video)
  if (doVideo?.delete(tela) !== true) return
  if (doVideo.size === 0) falhas.delete(video)
  avisar()
}

/** O mestre trocou o som: o que se sabia deste vídeo, em qualquer tela, não vale mais. */
export function esquecerFalhasDoVideo(video: VideoDoYoutube): void {
  if (falhas.delete(video)) avisar()
}

/** A sala fechou: o que cada tela de jogador contou acaba com ela. O deste computador fica. */
export function esquecerFalhasDosJogadores(): void {
  let saiu = false
  for (const [video, doVideo] of [...falhas]) {
    for (const tela of [...doVideo.keys()]) if (tela !== null) saiu = doVideo.delete(tela) || saiu
    if (doVideo.size === 0) falhas.delete(video)
  }
  if (saiu) avisar()
}

/** Há alguma falha anotada? O vigia do mapa só procura o som trocado com alguma. */
export const haFalhaDeVideo = (): boolean => falhas.size > 0

/**
 * O vídeo não tocou na tela deste jogador, e por ora a vez é melhor de outro: sempre, se o YouTube o recusou; por um
 * tempo, se só faltou resposta.
 */
export function videoFalhouNaTela(video: VideoDoYoutube, tela: string): boolean {
  const anotada = falhas.get(video)?.get(tela)
  if (anotada === undefined) return false
  return anotada.falha.motivo !== 'nao-carregou' || Date.now() - anotada.emMs < OUTRA_CHANCE_MS
}

/** A última falha deste vídeo, para a ficha do som. */
export function falhaDoVideo(video: VideoDoYoutube | null): FalhaDoVideo | null {
  if (video === null) return null
  let ultima: FalhaAnotada | null = null
  for (const anotada of falhas.get(video)?.values() ?? []) if (ultima === null || anotada.emMs >= ultima.emMs) ultima = anotada
  return ultima?.falha ?? null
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
