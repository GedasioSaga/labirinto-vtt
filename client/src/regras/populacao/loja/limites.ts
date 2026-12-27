/**
 * OS LIMITES DA LOJA (População, fatia 2). À parte e sem imports: o leitor do arquivo (`lib/doMapFile/moradiaDoArquivo.ts`) e os controles leem
 * daqui sem puxar a conta do balcão.
 */

/** Quanto o lojista paga pelo que lhe vendem, em % do preço: a metade da banca do mestre (`precoDeVenda`). */
export const PAGA_PADRAO = 50
/** Acima do preço cheio, comprar e vender na mesma loja faria dinheiro do nada. */
export const PAGA_MAX = 100
/** Quantos esperam na fila e quantos ajudam no balcão, no máximo. */
export const FILA_MAX = 8
export const AJUDANTES_MAX = 3
