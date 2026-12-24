/**
 * UM YOUTUBE DE LUGAR POR VEZ (pedido do dono, 23/12/2026): cada jogador ouve um som do YouTube de sala ou de objeto de
 * cada vez. A sala onde a ficha está ganha a vez na hora; entre lugares onde ela não está, ganha o que chega mais alto, e
 * o que já toca só cede a outro que chegue BEM mais alto (a folga). O vídeo que não tocou na tela dela fica para o fim da
 * fila: só tem a vez se for o único que ela ouve.
 *
 * Puro. Quem chama: `net/somPelaPortaNoHost.ts` (qual sala vai a cada jogadora: o id do vídeo só sai a quem o ouve),
 * `regras/somPelaPorta.ts` (o painel do mestre) e `lib/sons/sonsDosObjetos/youtubeDoLugar.ts` (o que a tela dela toca,
 * com os objetos na conta; lá ninguém diz `aqui`: a sala já vem escolhida pelo mestre).
 */

/** Quanto o outro precisa passar do que já toca: 25% mais 3 pontos do volume (perto do silêncio, só os 25% não bastam). */
const PARA_TOMAR_A_VEZ = { vezes: 1.25, mais: 0.03 } as const

export interface CandidatoDoYoutube {
  chave: string
  /** De 0 a 1, já com a distância e as portas. */
  volume: number
  /** A ficha está nesta sala. */
  aqui?: boolean
  /** Este vídeo não tocou na tela de quem ouve. */
  falhou?: boolean
}

/** De quem é a vez; `atual` é a chave do que já toca (`null` = nada). Sem candidato que se ouça, `null`. */
export function youtubeDaVez<T extends CandidatoDoYoutube>(candidatos: readonly T[], atual: string | null): T | null {
  const audiveis = candidatos.filter((c) => c.volume > 0)
  const queTocam = audiveis.filter((c) => c.falhou !== true)
  const naFila = queTocam.length > 0 ? queTocam : audiveis
  const daqui = naFila.filter((c) => c.aqui === true)
  let maisAlto: T | null = null
  let oDeAgora: T | null = null
  for (const candidato of daqui.length > 0 ? daqui : naFila) {
    if (candidato.chave === atual) oDeAgora = candidato
    if (maisAlto === null || candidato.volume > maisAlto.volume) maisAlto = candidato
  }
  if (maisAlto === null || oDeAgora === null) return maisAlto
  return maisAlto.volume > oDeAgora.volume * PARA_TOMAR_A_VEZ.vezes + PARA_TOMAR_A_VEZ.mais ? maisAlto : oDeAgora
}

/**
 * EM CIMA DA PORTA (DECISÃO DO CLAUDE, 23/12/2026): quem entra numa sala ouve a dela na hora, mas a sala que ACABOU de
 * perder a vez só a retoma quando a ficha passou da porta de verdade ou ficou nela este tempo. Sem isto, um passo para cá
 * e outro para lá trocaria o vídeo a cada passo.
 */
const FICOU_NA_SALA_MS = 3_000
/** Por quanto tempo a sala que perdeu a vez é lembrada: quem volta a ela depois disto a ouve na hora. */
const LEMBRA_DE_QUEM_PERDEU_MS = 10_000

export interface VezDoYoutube {
  /** A chave do que toca agora; `null` = nada. */
  chave: string | null
  /** Quem acabou de perder a vez, até quando isso vale, e desde quando a ficha voltou a ela (`null` = não voltou). */
  perdeu: { chave: string; ate: number; voltouEm: number | null } | null
}

export const NINGUEM_NA_VEZ: VezDoYoutube = { chave: null, perdeu: null }

/** A próxima vez, a partir da de `antes`. `passouDaPorta(de, para)`: a ficha já está bem dentro de `para`, longe de `de`. */
export function proximaVez(
  antes: VezDoYoutube,
  candidatos: readonly CandidatoDoYoutube[],
  agoraMs: number,
  passouDaPorta: (de: string, para: string) => boolean,
): VezDoYoutube {
  const nova = youtubeDaVez(candidatos, antes.chave)
  const { perdeu } = antes
  if (nova === null) return { chave: null, perdeu }
  if (nova.chave === antes.chave || antes.chave === null) return { chave: nova.chave, perdeu: perdeu === null ? null : { ...perdeu, voltouEm: null } }
  const aDeAgoraAindaToca = candidatos.some((c) => c.chave === antes.chave && c.volume > 0 && c.falhou !== true)
  if (perdeu !== null && perdeu.chave === nova.chave && agoraMs < perdeu.ate && aDeAgoraAindaToca && !passouDaPorta(antes.chave, nova.chave)) {
    const voltouEm = perdeu.voltouEm ?? agoraMs
    if (agoraMs - voltouEm < FICOU_NA_SALA_MS) return { chave: antes.chave, perdeu: { chave: nova.chave, ate: agoraMs + LEMBRA_DE_QUEM_PERDEU_MS, voltouEm } }
  }
  return { chave: nova.chave, perdeu: { chave: antes.chave, ate: agoraMs + LEMBRA_DE_QUEM_PERDEU_MS, voltouEm: null } }
}
