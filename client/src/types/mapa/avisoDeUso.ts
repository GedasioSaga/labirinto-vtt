/**
 * AVISO DE QUE DÁ PARA USAR (23/12/2026): o contorno de luz e a seta que dizem ao jogador que um objeto com evento se
 * mexe. A escolha mora na peça (`Prop.avisoDeUso`, `Pin.avisoDeUso`) ou vale para a cena (`MapData.avisosDeUso`); a da
 * peça vence. A regra é `regras/avisoDeUso.ts`. Grava o formato 9.
 */
export type DesenhoDoAviso = 'contorno' | 'seta' | 'ambos'

export interface AvisoDeUso {
  /** `nada` só se grava na peça que desliga o aviso da cena. */
  jeito: 'nada' | DesenhoDoAviso
  /** `#rrggbb`. Ausente = a luz de sempre (`COR_DO_AVISO`). */
  cor?: string
  /** Só aparece com uma ficha do jogador a até estas casas. Ausente = sempre à vista. */
  perto?: number
  /** Some depois que um jogador usa. */
  someDepois?: true
}

/** SÓ NO RECORTE DO JOGADOR: o que desenhar, já decidido pelo mestre. Nunca no arquivo. */
export interface AvisoNaTela {
  jeito: DesenhoDoAviso
  cor?: string
}
