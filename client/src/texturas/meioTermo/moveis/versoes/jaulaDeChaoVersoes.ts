/**
 * As versões da JAULA DE CHÃO (26/12/2026, ideia 8). A 1ª, a fechada com um preso desenhado, é o desenho do próprio tipo; aqui ficam
 * a vazia, em que cabe uma ficha, e a aberta, com a porta girada para fora. As três saem do arquivo do tipo.
 */
import type { VersoesDesenhadas } from '.'
import { montarJaulaAberta, montarJaulaVazia } from '../jaulaDeChao'

export const versoesDoJaulaDeChao: VersoesDesenhadas = {
  fechadaVazia: montarJaulaVazia,
  aberta: montarJaulaAberta,
}
