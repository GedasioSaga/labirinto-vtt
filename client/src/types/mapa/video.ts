/** Vídeo como peça do mapa (goal de 22/12/2026, item 29). Lido em `lib/videoDoObjeto.ts`. */

/** Sempre mudo e em repetição: isso não é gravado, é regra. */
export interface VideoDoObjeto {
  /** `midia:<sha256>.<mp4|webm>`. */
  midia: string
  /** Parado neste segundo do vídeo (0 a 86400). Ausente = tocando. */
  pausadoEm?: number
  /** 0,1 a 1. Ausente = 1. */
  opacidade?: number
}
