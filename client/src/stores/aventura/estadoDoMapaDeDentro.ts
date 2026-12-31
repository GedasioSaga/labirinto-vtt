/** O tipo da fatia do mapa de dentro do veículo (`fatiaDoMapaDeDentro.ts`): o `AdventureState` o estende. Só tipos. */
import type { ConvesPronto } from '../../regras/megaestruturas/cidadeNoMapa'

export interface EstadoDoMapaDeDentro {
  /**
   * "Criar mapa de dentro" do veículo `tokenId` da cena aberta: a cena nova, os dois pinos ligados e o de fora preso a ele. Não
   * troca de cena. Fora do Ctrl+Z. `loosePath` como em `createScene` (o mapa solto vira aventura). Devolve o id da cena;
   * `null` = a ficha não é veículo, ou já tem mapa de dentro. Com `conves`, a cena nasce do tamanho dele e com ele levantado.
   */
  criarMapaDeDentro: (tokenId: string, nome: string, loosePath: string | null, conves?: ConvesPronto) => string | null
  /** "Usar uma cena que já existe": `sceneId` vira o mapa de dentro. `false` = cena que não serve (`veiculoNoPainel().cenas`). */
  usarCenaDeDentro: (tokenId: string, sceneId: string) => boolean
  /** "Desligar o mapa de dentro": tira a porta. A cena fica. `false` com jogador lá dentro, ou sem mapa de dentro. */
  desligarMapaDeDentro: (tokenId: string) => boolean
  /** "Tirar todos aqui": as fichas de jogador de dentro saem para o lado do veículo, nesta cena. Devolve quantas saíram. */
  tirarTodosDoVeiculo: (tokenId: string) => number
  /**
   * O VOLANTE (V2): põe quem está a bordo ou lá dentro para dirigir o veículo da cena aberta; `null` = ninguém dirige. Quem está
   * dentro vem para cima do veículo, fora do Ctrl+Z, como toda travessia. `false` = não é dele, ou não deu.
   */
  porNoVolante: (vehicleId: string, tokenId: string | null) => boolean
  /**
   * O veículo vai sair do mapa sem o mestre o apagar (ficha guardada, invocação desfeita): os jogadores de dentro saem para o
   * lado dele, e a porta sai junto, em vez de ficar solta levando para dentro. Sem mapa de dentro, nada muda. `sceneId` ausente
   * = a cena aberta.
   */
  guardarAPortaDoVeiculo: (tokenId: string, sceneId?: string) => void
  /** O veículo voltou ao mapa: a porta que saiu com ele volta, ligada de novo à saída de dentro. */
  devolverAPortaDoVeiculo: (tokenId: string, sceneId?: string) => void
}
