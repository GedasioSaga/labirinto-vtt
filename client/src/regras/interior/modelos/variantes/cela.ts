import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, cadeiras, junto, MEDIEVAL, MEIO, MODERNO, EM_FILA, OBRIG, OBRIG_EM_FILA, OBRIG_UNICA, PAREDE, PAREDE_LONGE, peca, sob } from './pecas'

/*
 * AS VARIANTES DA CELA (pesquisa de 17/12, VARIACOES-CASA.md, X1 a X5). Fora, por FALTA: a caneca e o prato do
 * preso, a cama de laje, a prateleira chumbada e o penico.
 */

export const VARIANTES_DA_CELA: readonly VarianteDoInterior[] = [
  {
    id: 'masmorra', codigo: 'X1', nome: 'Masmorra', epoca: 'medieval', padroes: ['pobre'], minimo: [2, 2], ideal: [3, 3], principal: 'grilhoes',
    pecas: [
      peca('grilhoes', 'guarda', PAREDE_LONGE, [1, 1], [c('grilhoesDeParede')], OBRIG),
      peca('balde', 'guarda', CANTO, [1, 1], [c('baldeDeDejetos')]),
      peca('palha', 'cama', CANTO, [0, 1, 4], [c('esteiraDePalha'), c('camaDeTrapos')]),
      peca('bola', 'enfeite', junto('grilhoes', 'sul'), [0, 1, 4], [c('bolaDeFerroComCorrente')]),
      peca('ralo', 'enfeite', MEIO, [0, 1, 4], [c('raloDeMasmorra')]),
      peca('ossos', 'enfeite', CANTO, [0, 1, 9], [c('ossos'), c('cranio')]),
    ],
  },
  {
    id: 'celaDaVila', codigo: 'X2', nome: 'Cela da cadeia da vila', epoca: 'ambas', padroes: ['medio'], minimo: [2, 3], ideal: [3, 3], principal: 'catres',
    pecas: [
      peca('catres', 'cama', PAREDE, [1, 2], [c('catreDeFerro'), c('beliche', MODERNO)], OBRIG_EM_FILA),
      peca('latrina', 'banheiro', CANTO_LONGE, [1, 1], [c('latrinaDeCela', MEDIEVAL), c('vasoComPiaDeAco', MODERNO)]),
      peca('mesinha', 'mesaComCadeiras', PAREDE, [0, 1, 8], [c('mesinhaDeCela')]),
      peca('banco', 'assento', PAREDE, [0, 1, 8], [c('bancoDePedra')]),
      peca('trouxas', 'guarda', junto('catres', 'sul'), [0, 2], [c('trouxaDeRoupa')]),
    ],
  },
  {
    id: 'celaIndividual', codigo: 'X3', nome: 'Cela de delegacia', epoca: 'moderno', padroes: ['medio'], minimo: [2, 2], ideal: [2, 3], principal: 'cama',
    pecas: [
      peca('cama', 'cama', PAREDE, [1, 1], [c('catreDeFerro')], OBRIG_UNICA),
      peca('vaso', 'banheiro', CANTO_LONGE, [1, 1], [c('vasoComPiaDeAco')]),
    ],
  },
  {
    id: 'xadrezColetivo', codigo: 'X4', nome: 'Xadrez coletivo', epoca: 'ambas', padroes: ['pobre'], minimo: [3, 4], ideal: [4, 6], principal: 'bancos',
    pecas: [
      peca('bancos', 'assento', PAREDE, [2, 4, 6], [c('bancoDePedra', MEDIEVAL), c('bancoCorrido', MODERNO)], OBRIG),
      peca('latrina', 'banheiro', CANTO, [1, 1], [c('latrinaDeCela', MEDIEVAL), c('vasoComPiaDeAco', MODERNO)]),
      peca('ralo', 'enfeite', MEIO, [0, 1], [c('raloDeMasmorra')]),
      peca('esteiras', 'cama', PAREDE, [0, 3, 8], [c('esteiraDePalha', MEDIEVAL), c('camaDeTrapos')], EM_FILA),
      peca('balde', 'guarda', CANTO, [0, 1], [c('baldeDeDejetos')]),
    ],
  },
  {
    id: 'refemNobre', codigo: 'X5', nome: 'Prisão do refém nobre', epoca: 'medieval', padroes: ['rico'], minimo: [3, 3], ideal: [4, 4], principal: 'cama',
    pecas: [
      peca('cama', 'cama', PAREDE_LONGE, [1, 1], [c('catre'), c('camaDeCasal')], OBRIG_UNICA),
      peca('escrita', 'mesaComCadeiras', PAREDE, [0, 1], [c('escrivaninha')], { repetivel: false, cadeiras: cadeiras([c('cadeira')], 1, 1) }),
      peca('vela', 'enfeite', junto('escrita', 'leste'), [0, 1], [c('velaNoPires')]),
      peca('bau', 'guarda', PAREDE, [0, 1], [c('bau')]),
      peca('tapete', 'enfeite', sob('cama'), [0, 1, 12], [c('tapete')]),
    ],
  },
]
