/** O tipo da fatia do mapa de dentro do metrô (`fatiaDoDentroDoTrem.ts`): o `AdventureState` o estende. Só tipos. */
export interface EstadoDoDentroDoTrem {
  /**
   * "Criar mapa de dentro" do metrô `tremId` da cena aberta: a cena nova já desenhada, com uma Sala por carro. Não troca de cena. Fora do
   * Ctrl+Z. `loosePath` como em `createScene`. Devolve o id da cena; `null` = não é metrô, ou já tem mapa de dentro.
   */
  criarDentroDoTrem: (tremId: string, nome: string, loosePath: string | null) => string | null
  /** "Desligar o mapa de dentro": a cena fica, e o metrô volta a levar por cima. `false` com jogador lá dentro. */
  desligarDentroDoTrem: (tremId: string) => boolean
  /** "Tirar todos aqui": as fichas de jogador de dentro saem para o lado do trem, nesta cena. Devolve quantas saíram. */
  tirarTodosDoTrem: (tremId: string) => number
}
