/**
 * UM YOUTUBE DE LUGAR POR VEZ (pedido do dono, 23/12/2026): cada jogador ouve um som do YouTube de sala ou de objeto de
 * cada vez, o que chega mais alto. O que já toca só cede a vez a outro que chegue BEM mais alto: na fronteira entre
 * dois lugares, um passo para cá e outro para lá não fica trocando de vídeo.
 *
 * Puro. Quem chama: `net/somPelaPortaNoHost.ts` (qual sala vai a cada jogadora: o id do vídeo só sai a quem o ouve) e
 * `lib/sons/sonsDosObjetos/youtubeDoLugar.ts` (o que a tela dela toca, com os objetos na conta).
 */

/** Quanto o outro precisa passar do que já toca: 25% mais 3 pontos do volume (perto do silêncio, só os 25% não bastam). */
const PARA_TOMAR_A_VEZ = { vezes: 1.25, mais: 0.03 } as const

export interface CandidatoDoYoutube {
  chave: string
  /** De 0 a 1, já com a distância e as portas. */
  volume: number
}

/** De quem é a vez; `atual` é a chave do que já toca (`null` = nada). Sem candidato que se ouça, `null`. */
export function youtubeDaVez<T extends CandidatoDoYoutube>(candidatos: readonly T[], atual: string | null): T | null {
  let maisAlto: T | null = null
  let oDeAgora: T | null = null
  for (const candidato of candidatos) {
    if (!(candidato.volume > 0)) continue
    if (candidato.chave === atual) oDeAgora = candidato
    if (maisAlto === null || candidato.volume > maisAlto.volume) maisAlto = candidato
  }
  if (maisAlto === null || oDeAgora === null) return maisAlto
  return maisAlto.volume > oDeAgora.volume * PARA_TOMAR_A_VEZ.vezes + PARA_TOMAR_A_VEZ.mais ? maisAlto : oDeAgora
}
