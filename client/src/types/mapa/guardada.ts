/** O que Refazer guardando anota numa peça do lugar pronto, da base da Marinha ou da megaestrutura (formato 89). Sem anotação, ela é como a planta de hoje a fez. */
export interface PecaGuardada {
  /** Ficou de outro arranjo porque o mestre mexeu nela, e a planta de hoje não a tem: anda, tranca e sai com o lugar, e Refazer a guarda. Sempre no fim da lista. */
  readonly doMestre?: true
  /** A planta de hoje a tem, mas ela não entrou: cairia em cima do que o mestre guardou. Não foi ele que a apagou. */
  readonly semLugar?: true
  /** A quantos px de onde a planta a põe ela está, porque seguiu a sala que o mestre levou. Não foi ele que a puxou. */
  readonly levada?: readonly [x: number, y: number]
}
