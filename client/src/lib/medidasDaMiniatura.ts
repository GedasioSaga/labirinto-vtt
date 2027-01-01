/** As medidas da miniatura da cena. Separadas de `miniaturaDaCena.ts` porque o trabalhador do mapa do mundo também as usa, e não leva o editor junto. */

/** A imagem guardada: 4:3, a caixa da linha da lista (`.lb-cenas__mini`, 40 × 30). */
export const MINIATURA_LARGURA_PX = 256
export const MINIATURA_ALTURA_PX = 192
/** O canvas desenha no dobro e a redução faz o serrilhado sumir (fio de parede de 1 px some num corte direto). */
export const MINIATURA_SUPERAMOSTRA = 2
/** WebP com perda leve: ~10-20 KB por cena, sem mancha visível no tamanho mostrado. */
export const QUALIDADE_DO_WEBP = 0.86
