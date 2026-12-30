/**
 * AS BANCAS DA FEIRA (Cidade viva, parte 2, B8, 27/12/2026): quais objetos do mapa a feira pôs, por sala. Eles são objetos de verdade em
 * `MapData.props` (o mestre pode mover e apagar); aqui fica só de quem são, para a feira desligada levar os dela e mais nenhum. Só do mestre:
 * NUNCA sai no recorte do jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`): ele vê a banca à vista, como qualquer objeto.
 */
export interface BancasNaSala {
  /** O id da Sala ou o da rua pintada (`AreaDeGente.sala`). */
  sala: string
  /** Quantas a feira queria nesta sala (na rua, em cada fileira): outro número soma ou tira as últimas; o mesmo não repõe a que o mestre apagou. */
  pedidas: number
  /** Os ids dos objetos postos; vazio = não havia espaço. */
  ids: string[]
  /**
   * Só na rua pintada: quantas casas ela tinha quando a feira procurou lugar. A pintura que cresce procura de novo, para as bancas que
   * faltam. 0 = a pintura mudou e ela ainda não procurou. Ausente = mapa de antes de 28/12/2026: as bancas ficam como estavam.
   */
  casas?: number
}
