import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, cadeiras, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, RICO } from './pecas'

/*
 * AS VARIANTES DA LOJA (pesquisa de 17-18/12, VARIACOES-COMERCIO.md, L1 a L6). Fora, por FALTA: o varal de ervas, o
 * espelho de corpo inteiro, o manequim de costura, as pilhas de livros, a vitrine, o freezer, a máquina de café e o
 * caixa eletrônico. Os ≈ entram: a mesa como bancada de boticário e de alfaiate; o balcão como caixa; a geladeira
 * como a de bebidas; a prateleira de depósito como gôndola.
 */

export const VARIANTES_DA_LOJA: readonly VarianteDoInterior[] = [
  {
    id: 'armasEArmaduras', codigo: 'L1', nome: 'Armas e armaduras', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [5, 4], ideal: [8, 6], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')], OBRIG),
      peca('armas', 'armario', PAREDE_LONGE, [1, 4, 8], [c('suporteDeArmas'), c('panoplia', undefined, RICO)]),
      peca('armaduras', 'armario', MEIO, [0, 3, 12], [c('manequimComArmadura'), c('armadura', undefined, RICO)]),
      peca('flechas', 'guarda', PAREDE, [0, 2], [c('aljavasEFlechas')]),
      peca('amolar', 'bancada', CANTO, [0, 1], [c('pedraDeAmolar')]),
      peca('estoque', 'guarda', CANTO_LONGE, [0, 2], [c('bau'), c('caixa')]),
      peca('cofre', 'guarda', CANTO_LONGE, [0, 1], [c('cofre')], { padroes: RICO }),
    ],
  },
  {
    id: 'boticario', codigo: 'L2', nome: 'Ervanário e boticário', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [7, 5], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')], OBRIG),
      peca('potes', 'estante', PAREDE, [2, 5, 6], [c('prateleiraDePotes'), c('estanteDePocoes', undefined, ['medio'])]),
      peca('preparo', 'bancada', PAREDE_LONGE, [1, 1], [c('mesa')]),
      peca('caldeirao', 'fogo', CANTO, [0, 1], [c('caldeirao')]),
      peca('balanca', 'enfeite', junto('balcao'), [0, 1], [c('balancaDeMercador')]),
      peca('cestos', 'guarda', PAREDE, [0, 3], [c('cestoDeVime'), c('anforasDeBarro'), c('sacosDeGrao')]),
    ],
  },
  {
    id: 'alfaiate', codigo: 'L3', nome: 'Alfaiate', epoca: 'ambas', padroes: ['medio', 'rico'], minimo: [5, 4], ideal: [7, 6], principal: 'mesaDeCorte',
    pecas: [
      peca('mesaDeCorte', 'bancada', PAREDE_PERTO, [1, 1], [c('mesa')], OBRIG),
      peca('tecidos', 'estante', PAREDE, [1, 4, 7], [c('rolosDeTecido'), c('prateleiraDeDeposito')]),
      peca('provador', 'armario', CANTO_LONGE, [0, 1], [c('biombo')]),
      peca('roupas', 'armario', PAREDE, [0, 2], [c('guardaRoupa')]),
      peca('espera', 'assento', PAREDE, [0, 1], [c('poltrona')], { padroes: RICO }),
    ],
  },
  {
    id: 'livraria', codigo: 'L4', nome: 'Livraria e sebo', epoca: 'ambas', padroes: ['medio'], minimo: [5, 5], ideal: [9, 7], principal: 'estantes',
    pecas: [
      peca('estantes', 'estante', PAREDE, [2, 8, 5], [c('estanteDeLivros')], OBRIG),
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')]),
      peca('estantesDoMeio', 'estante', MEIO, [0, 3, 15], [c('estanteDeLivros')]),
      peca('leitura', 'mesaComCadeiras', MEIO, [0, 1, 20], [c('mesa')], { cadeiras: cadeiras([c('cadeira'), c('poltrona')], 1, 2) }),
      peca('livroRaro', 'enfeite', MEIO, [0, 1], [c('pedestalComLivro')]),
      peca('escada', 'enfeite', junto('estantes'), [0, 1], [c('escadaDeMao')]),
      peca('globo', 'enfeite', CANTO, [0, 1], [c('globoTerrestre')]),
    ],
  },
  {
    id: 'penhores', codigo: 'L5', nome: 'Casa de penhores', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [7, 5], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcao')], OBRIG),
      peca('cofre', 'guarda', junto('balcao', 'norte'), [1, 1], [c('cofre')]),
      peca('paredeDeCoisas', 'estante', PAREDE, [1, 4, 8], [c('prateleiraDeDeposito')]),
      peca('corredores', 'estante', MEIO, [1, 3, 10], [c('prateleiraDeDeposito')]),
      peca('instrumentos', 'enfeite', PAREDE, [0, 2], [c('harpa'), c('tambores')]),
      peca('armas', 'armario', PAREDE, [0, 1], [c('suporteDeArmas', MEDIEVAL), c('armarioDeFerro', MODERNO)]),
      peca('miudezas', 'enfeite', CANTO, [0, 3], [c('relogioDePe'), c('pintura'), c('navioNaGarrafa'), c('globoTerrestre')]),
    ],
  },
  {
    id: 'conveniencia', codigo: 'L6', nome: 'Loja de conveniência', epoca: 'moderno', padroes: ['medio'], minimo: [5, 5], ideal: [8, 6], principal: 'caixa',
    pecas: [
      peca('caixa', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')], OBRIG),
      peca('geladeiras', 'estante', PAREDE_LONGE, [1, 4, 8], [c('geladeira')]),
      peca('gondolas', 'estante', MEIO, [2, 3, 12], [c('prateleiraDeDeposito')]),
      peca('lixo', 'enfeite', PAREDE_PERTO, [0, 1], [c('lixeiraDePedal')]),
    ],
  },
]
