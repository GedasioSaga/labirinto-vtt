import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, cadeiras, emLinha, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, oposta, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca } from './pecas'

/*
 * AS VARIANTES DA COZINHA (pesquisa de 17/12, VARIACOES-CASA.md, C1 a C6). Fora, por FALTA: a pia de pedra, a tina
 * de fermentar, o fogão a lenha de ferro, o fogão a gás, o armário de cozinha moderno e o micro-ondas.
 * A ARRUMAÇÃO (20/12/2026, `arrumacaoCozinha.ts`): na cozinha retangular de lado 4 para cima, as peças daqui só dão os
 * nomes (o fogo, a mesa) e a arrumação das referências (`docs/design/referencias-casas/cozinha.md` §2) põe o resto:
 * C1 `fogoLargo`, C2 `fogoDeCanto`, C3, C4 e C6 `lareiraEMesa` (medieval) e `bancadaEmLinha` (moderna), C5
 * `bancadaEmLinha`. FALTA no catálogo (cozinha.md §5, CF1 a CF15; 20 deles já desenhados no estúdio, sem o OK do
 * dono): a bancada modular e a de canto, o fogão a gás, o fogão a lenha de ferro e a caixa de lenha, o fogão
 * vitoriano, a pia de pedra (o medieval usa o balde no lugar dela), o armário alto, a prateleira de pratos, o espeto
 * e a trempe da lareira, o cepo, a barra de panelas, o aro de caça, a ilha (hoje o `balcao`), a coluna de forno, a
 * cadeira de bebê e o forno de pão de parede: são GANCHOS em `ganchosDaCozinha.ts`, nenhum entra no mapa.
 */

export const VARIANTES_DA_COZINHA: readonly VarianteDoInterior[] = [
  {
    id: 'cozinhaDeCastelo', codigo: 'C1', nome: 'Cozinha de castelo', epoca: 'medieval', padroes: ['rico'], minimo: [6, 5], ideal: [8, 7], principal: 'fogo', arrumacaoDaCozinha: ['fogoLargo'],
    pecas: [
      peca('fogo', 'fogo', PAREDE_LONGE, [1, 1], [c('lareira')], OBRIG),
      peca('forno', 'fogo', junto('fogo', 'leste'), [0, 1], [c('fornoDePao')]),
      peca('caldeirao', 'fogo', junto('fogo', 'sul'), [0, 1], [c('caldeirao')]),
      peca('mesas', 'bancada', MEIO, [1, 2, 20], [c('mesaDeCorte'), c('mesa')]),
      peca('bancadas', 'bancada', emLinha('fogo'), [1, 3, 10], [c('aparador'), c('armario')]),
      peca('carne', 'guarda', PAREDE, [0, 2, 14], [c('ganchoComCarne')]),
      peca('barris', 'guarda', CANTO, [0, 3, 10], [c('barril'), c('sacosDeGrao')]),
      peca('potes', 'estante', PAREDE, [0, 2, 14], [c('prateleiraDePotes')]),
      peca('balde', 'guarda', junto('fogo'), [0, 1], [c('balde')]),
    ],
  },
  {
    id: 'cozinhaDoCampones', codigo: 'C2', nome: 'Cozinha de chão do camponês', epoca: 'medieval', padroes: ['pobre'], minimo: [3, 3], ideal: [4, 4], principal: 'fogo', arrumacaoDaCozinha: ['fogoDeCanto'],
    pecas: [
      peca('fogo', 'fogo', MEIO, [1, 1], [c('caldeirao'), c('fogueira')], OBRIG),
      peca('mesa', 'mesaComCadeiras', PAREDE, [0, 1, 9], [c('mesaDeCaixote')], { cadeiras: cadeiras([c('bancoCorrido'), c('banqueta')], 1, 2) }),
      peca('potes', 'estante', PAREDE, [0, 1, 10], [c('prateleiraDePotes')]),
      peca('anforas', 'guarda', CANTO, [0, 1, 10], [c('anforasDeBarro')]),
      peca('graos', 'guarda', PAREDE, [0, 1, 10], [c('sacosDeGrao')]),
      peca('cesto', 'guarda', CANTO, [0, 1, 12], [c('cestoDeVime')]),
      peca('balde', 'guarda', junto('fogo'), [0, 1], [c('balde')]),
    ],
  },
  {
    id: 'cozinhaCorredor', codigo: 'C3', nome: 'Cozinha corredor', epoca: 'ambas', padroes: ['medio'], minimo: [3, 4], ideal: [3, 6], principal: 'fogao', arrumacaoDaCozinha: ['lareiraEMesa', 'bancadaEmLinha'],
    pecas: [
      peca('fogao', 'fogo', PAREDE, [1, 1], [c('fogao', MODERNO), c('lareira', MEDIEVAL)], OBRIG),
      // A pia na parede de frente para o fogão: as duas filas do corredor.
      peca('pia', 'bancada', oposta('fogao'), [0, 1, 4], [c('pia', MODERNO)]),
      peca('bancadas', 'bancada', emLinha('fogao'), [2, 4, 5], [c('armario'), c('aparador')], OBRIG),
      peca('fria', 'guarda', PAREDE_PERTO, [0, 1], [c('geladeira', MODERNO), c('barril', MEDIEVAL)]),
      peca('potes', 'estante', PAREDE, [0, 1, 10], [c('prateleiraDePotes')]),
      peca('lixo', 'guarda', CANTO, [0, 1, 12], [c('lixeiraDePedal', MODERNO)]),
    ],
  },
  {
    id: 'cozinhaEmU', codigo: 'C4', nome: 'Cozinha em U com mesa', epoca: 'ambas', padroes: ['medio'], minimo: [4, 4], ideal: [5, 5], principal: 'fogao', arrumacaoDaCozinha: ['lareiraEMesa', 'bancadaEmLinha'],
    pecas: [
      peca('fogao', 'fogo', PAREDE_LONGE, [1, 1], [c('fogao', MODERNO), c('lareira', MEDIEVAL)], OBRIG),
      peca('bancadas', 'bancada', emLinha('fogao'), [1, 4, 6], [c('armario'), c('aparador')], OBRIG),
      peca('mesa', 'mesaComCadeiras', MEIO, [1, 1], [c('mesaRedonda'), c('mesa')], { obrigatoria: true, cadeiras: cadeiras([c('cadeira')], 2, 4) }),
      peca('cantos', 'bancada', emLinha('fogao'), [0, 2, 8], [c('aparador')]),
      peca('pia', 'bancada', emLinha('fogao'), [0, 1], [c('pia', MODERNO)]),
      peca('fria', 'guarda', CANTO, [0, 1], [c('geladeira', MODERNO), c('barril', MEDIEVAL)]),
    ],
  },
  {
    id: 'cozinhaComIlha', codigo: 'C5', nome: 'Cozinha moderna com ilha', epoca: 'moderno', padroes: ['rico'], minimo: [5, 4], ideal: [6, 5], principal: 'fogao', arrumacaoDaCozinha: ['bancadaEmLinha'],
    pecas: [
      peca('fogao', 'fogo', PAREDE, [1, 1], [c('fogao')], OBRIG),
      peca('ilha', 'balcao', MEIO, [1, 1], [c('balcao')], OBRIG),
      peca('bancadas', 'bancada', emLinha('fogao'), [2, 4, 6], [c('armario')], OBRIG),
      peca('pia', 'bancada', emLinha('fogao'), [1, 1], [c('pia')]),
      peca('geladeira', 'guarda', CANTO, [1, 1], [c('geladeira')]),
      peca('banquetas', 'assento', junto('ilha', 'sul'), [2, 2], [c('banqueta')]),
      peca('lixo', 'guarda', CANTO, [0, 1], [c('lixeiraDePedal')]),
    ],
  },
  {
    id: 'cozinhaDeFazenda', codigo: 'C6', nome: 'Cozinha de fazenda', epoca: 'ambas', padroes: ['medio'], minimo: [4, 4], ideal: [6, 5], principal: 'fogo', arrumacaoDaCozinha: ['lareiraEMesa', 'bancadaEmLinha'],
    pecas: [
      peca('fogo', 'fogo', PAREDE_LONGE, [1, 1], [c('fogao', MODERNO), c('lareira', MEDIEVAL)], OBRIG),
      peca('lenha', 'guarda', junto('fogo', 'leste'), [0, 1], [c('troncos')]),
      peca('mesa', 'mesaComCadeiras', MEIO, [1, 1], [c('mesa')], { obrigatoria: true, cadeiras: cadeiras([c('bancoCorrido')], 2, 4) }),
      peca('louceiro', 'estante', PAREDE, [0, 1, 14], [c('aparador')]),
      peca('barris', 'guarda', CANTO, [0, 2, 12], [c('barril')]),
      peca('cestos', 'guarda', CANTO, [0, 1, 12], [c('cestoDeVime')]),
      peca('potes', 'estante', PAREDE, [0, 1, 14], [c('prateleiraDePotes')]),
    ],
  },
]
