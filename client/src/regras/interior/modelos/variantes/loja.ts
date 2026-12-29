import type { VarianteDoInterior } from '../../modelos'
import { atrasSenaoAoLado, c, CANTO, CANTO_LONGE, cadeiras, junto, MEDIEVAL, MEDIO, MEIO, MODERNO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, RICO } from './pecas'

/*
 * AS VARIANTES DA LOJA (pesquisa de 17-18/12, VARIACOES-COMERCIO.md, L1 a L6). Fora, por FALTA: o varal de ervas, o
 * espelho de corpo inteiro, o manequim de costura e as pilhas de livros. Os ≈ entram: a mesa como bancada de boticário e de
 * alfaiate; a geladeira como a de bebidas; a prateleira de depósito como gôndola. O caixa da conveniência e o provador, a
 * arara e o manequim da loja de roupa moderna existem desde 28/12/2026 (lote M2 da Cidade viva).
 *
 * O ASSENTO (volta 1 do conselho da V2, 18/12/2026: a loja não tinha onde sentar e o Senta da gente dizia "0 lugares"):
 * - o lojista atrás do balcão (`lojista`, no lado norte do balcão, o de quem atende; sem corredor atrás, ao lado dele, na
 *   mesma parede), em toda variante com balcão: a banqueta no medieval, a cadeira giratória no moderno; o sentado olha
 *   para o balcão (`regras/vida/assentos.ts`, a mesa a até 1,5 casa);
 * - a espera perto da porta (`espera`) nas médias e ricas onde o freguês espera: armas, boticário, alfaiate e penhores.
 *   A livraria já senta na mesa de leitura, e a conveniência não tem espera.
 *
 * A ARRUMAÇÃO (20/12/2026, `arrumacaoLoja.ts`, loja.md §2): cada variante diz as suas em `arrumacaoDaLoja`, e a época
 * com a riqueza escolhe entre elas: L1 o armazém e a rica, L2 a janela (a loja pequena) e o armazém, L4 a rica, L5 o
 * armazém, L6 o autosserviço. A L3 (o alfaiate) não tem balcão: fica no peça a peça de sempre (PENDENTE: a mesa de
 * corte como foco). Na arrumação, o balcão vai PARALELO à parede de trás com a faixa do dono atrás, não na parede perto
 * da porta (`PAREDE_PERTO`, que vale só no peça a peça, na Casa inteira e nos mapas salvos).
 */

/** O lojista no medieval e no moderno. */
const LOJISTA = [c('banqueta', MEDIEVAL), c('cadeiraGiratoria', MODERNO)]
/** O banco de espera no medieval e a cadeira no moderno. */
const ESPERA = [c('bancoCorrido', MEDIEVAL), c('cadeira', MODERNO)]

export const VARIANTES_DA_LOJA: readonly VarianteDoInterior[] = [
  {
    id: 'armasEArmaduras', codigo: 'L1', nome: 'Armas e armaduras', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [5, 4], ideal: [8, 6], principal: 'balcao', arrumacaoDaLoja: ['armazem', 'rica'],
    pecas: [
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')], OBRIG),
      peca('lojista', 'assento', atrasSenaoAoLado('balcao'), [1, 1], LOJISTA, OBRIG),
      peca('armas', 'armario', PAREDE_LONGE, [1, 4, 8], [c('suporteDeArmas'), c('panoplia', undefined, RICO)]),
      peca('armaduras', 'armario', MEIO, [0, 3, 12], [c('manequimComArmadura'), c('armadura', undefined, RICO)]),
      peca('espera', 'assento', PAREDE_PERTO, [0, 1], ESPERA),
      peca('flechas', 'guarda', PAREDE, [0, 2], [c('aljavasEFlechas')]),
      peca('amolar', 'bancada', CANTO, [0, 1], [c('pedraDeAmolar')]),
      peca('estoque', 'guarda', CANTO_LONGE, [0, 2], [c('bau'), c('caixa')]),
      peca('cofre', 'guarda', CANTO_LONGE, [0, 1], [c('cofre')], { padroes: RICO }),
    ],
  },
  {
    id: 'boticario', codigo: 'L2', nome: 'Ervanário e boticário', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [7, 5], principal: 'balcao', arrumacaoDaLoja: ['janela', 'armazem'],
    pecas: [
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')], OBRIG),
      peca('lojista', 'assento', atrasSenaoAoLado('balcao'), [1, 1], LOJISTA, OBRIG),
      peca('potes', 'estante', PAREDE, [2, 5, 6], [c('prateleiraDePotes'), c('estanteDePocoes', undefined, ['medio'])]),
      peca('preparo', 'bancada', PAREDE_LONGE, [1, 1], [c('mesa')]),
      peca('espera', 'assento', PAREDE_PERTO, [0, 1], ESPERA, { padroes: MEDIO }),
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
      peca('provador', 'armario', CANTO_LONGE, [0, 1], [c('provador', MODERNO), c('biombo', MEDIEVAL)]),
      peca('roupas', 'armario', PAREDE, [0, 2], [c('araraDeRoupas', MODERNO), c('manequimDeLoja', MODERNO), c('guardaRoupa', MEDIEVAL)]),
      // A espera do freguês perto da porta: a poltrona no rico, a cadeira no médio (até 18/12 só a poltrona, só no rico).
      peca('espera', 'assento', PAREDE_PERTO, [0, 1], [c('poltrona', undefined, RICO), c('cadeira', undefined, MEDIO)]),
    ],
  },
  {
    id: 'livraria', codigo: 'L4', nome: 'Livraria e sebo', epoca: 'ambas', padroes: ['medio'], minimo: [5, 5], ideal: [9, 7], principal: 'estantes', arrumacaoDaLoja: ['rica'],
    pecas: [
      peca('estantes', 'estante', PAREDE, [2, 8, 5], [c('estanteDeLivros')], OBRIG),
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')]),
      // O balcão da livraria pode faltar: o lojista vai com ele, sem entrar em "faltou" (mínimo 0, um a cada casa).
      peca('lojista', 'assento', atrasSenaoAoLado('balcao'), [0, 1, 1], LOJISTA),
      peca('estantesDoMeio', 'estante', MEIO, [0, 3, 15], [c('estanteDeLivros')]),
      peca('leitura', 'mesaComCadeiras', MEIO, [0, 1, 20], [c('mesa')], { cadeiras: cadeiras([c('cadeira'), c('poltrona')], 1, 2) }),
      peca('livroRaro', 'enfeite', MEIO, [0, 1], [c('pedestalComLivro')]),
      peca('escada', 'enfeite', junto('estantes'), [0, 1], [c('escadaDeMao')]),
      peca('globo', 'enfeite', CANTO, [0, 1], [c('globoTerrestre')]),
    ],
  },
  {
    id: 'penhores', codigo: 'L5', nome: 'Casa de penhores', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [7, 5], principal: 'balcao', arrumacaoDaLoja: ['armazem'],
    pecas: [
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcao')], OBRIG),
      peca('cofre', 'guarda', junto('balcao', 'norte'), [1, 1], [c('cofre')]),
      peca('lojista', 'assento', atrasSenaoAoLado('balcao'), [1, 1], LOJISTA, OBRIG),
      peca('paredeDeCoisas', 'estante', PAREDE, [1, 4, 8], [c('prateleiraDeDeposito')]),
      peca('corredores', 'estante', MEIO, [1, 3, 10], [c('prateleiraDeDeposito')]),
      peca('espera', 'assento', PAREDE_PERTO, [0, 1], ESPERA, { padroes: MEDIO }),
      peca('instrumentos', 'enfeite', PAREDE, [0, 2], [c('harpa'), c('tambores')]),
      peca('armas', 'armario', PAREDE, [0, 1], [c('suporteDeArmas', MEDIEVAL), c('armarioDeFerro', MODERNO)]),
      peca('miudezas', 'enfeite', CANTO, [0, 3], [c('relogioDePe'), c('pintura'), c('navioNaGarrafa', MEDIEVAL), c('globoTerrestre')]),
    ],
  },
  {
    id: 'conveniencia', codigo: 'L6', nome: 'Loja de conveniência', epoca: 'moderno', padroes: ['medio'], minimo: [5, 5], ideal: [8, 6], principal: 'caixa', arrumacaoDaLoja: ['autosservico'],
    pecas: [
      // O caixa é o balcão com a registradora; o `balcao` fica na lista porque é por ele que a arrumação acha esta peça.
      peca('caixa', 'balcao', PAREDE_PERTO, [1, 1], [c('balcaoComCaixa'), c('balcao')], { ...OBRIG, ordem: true }),
      peca('lojista', 'assento', atrasSenaoAoLado('caixa'), [1, 1], LOJISTA, OBRIG),
      peca('geladeiras', 'estante', PAREDE_LONGE, [1, 4, 8], [c('geladeira')]),
      peca('gondolas', 'estante', MEIO, [2, 3, 12], [c('prateleiraDeDeposito')]),
      peca('lixo', 'enfeite', PAREDE_PERTO, [0, 1], [c('lixeiraDePedal')]),
    ],
  },
]
