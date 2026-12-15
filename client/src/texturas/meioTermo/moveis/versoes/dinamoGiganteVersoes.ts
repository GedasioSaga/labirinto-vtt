/**
 * As versões do dínamo gigante: `parado` (o cobre apagado e empoeirado, a janela fria) e `queimado` (as bobinas pretas,
 * o verniz escorrido, a fuligem em leque e os dois cabos de saída partidos). A `girando` é o desenho do arquivo
 * principal. As três saem de `dinamoGiganteNo`.
 */
import { dinamoGiganteNo } from '../dinamoGigante'
import type { VersoesDesenhadas } from '.'

export const versoesDoDinamoGigante: VersoesDesenhadas = {
  parado: dinamoGiganteNo('parado'),
  queimado: dinamoGiganteNo('queimado'),
}
