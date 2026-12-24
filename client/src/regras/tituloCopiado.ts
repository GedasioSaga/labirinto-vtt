/**
 * A CÓPIA DO TÍTULO (24/12/2026): o nome que o Prelúdio põe no pino, no item e
 * no token é uma cópia do título do verbete. O verbete que troca de título antes
 * de ser revelado não pode chegar aos jogadores pelo de antes ("O Traidor"): a
 * coisa posta guarda de que título o nome saiu, e o nome troca junto. O nome que
 * o mestre escreveu à mão fica. Puro.
 */

/** O mesmo nome, sem olhar o espaço em volta nem a caixa. */
export function mesmoNome(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')
}

export interface NomePosto {
  readonly nome: string
  /** O título de onde o nome saiu. */
  readonly copia: string
}

/** "O Traidor 2": o segundo boneco do mesmo verbete. O número volta inteiro, com o espaço. */
const NUMERO_DA_COPIA = /\s\d+$/

/**
 * O nome posto, com o título de agora no lugar do que ele copiou; o número da
 * cópia fica ("O Traidor 2" vira "Bento 2"). `comoFica`: como este lugar guarda
 * um título (o corte, e o nome de quem não tem um).
 */
export function comOTituloDeAgora({ nome, copia }: NomePosto, agora: string, comoFica: (titulo: string) => string): NomePosto {
  if (copia === agora) return { nome, copia }
  const numero = mesmoNome(nome, comoFica(copia)) ? '' : (NUMERO_DA_COPIA.exec(nome)?.[0] ?? '')
  const seguia = mesmoNome(nome.slice(0, nome.length - numero.length), comoFica(copia))
  return { nome: seguia ? `${comoFica(agora)}${numero}` : nome, copia: agora }
}
