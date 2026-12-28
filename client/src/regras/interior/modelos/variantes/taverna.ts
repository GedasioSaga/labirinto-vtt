import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, CANTO_PERTO, cadaLado, cadeiras, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, PAREDE, PAREDE_LONGE, peca, POBRE } from './pecas'

/*
 * AS VARIANTES DA TAVERNA (pesquisa de 17-18/12, `docs/planos/cidade-viva/variacoes/VARIACOES-COMERCIO.md`, T1 a T6).
 * Fora, por FALTA: a lareira central de borda de pedra (vale a fogueira, o ≈), a mesa de roleta e a jukebox. A perna do L da
 * T1 é o segundo balcão em linha. A lanchonete (T6) ganhou a cabine, o caixa e o banquinho alto dela em 28/12/2026 (lote M2 da
 * Cidade viva); a máquina de café é de cima do balcão, e quem a põe é o mestre.
 */

export const VARIANTES_DA_TAVERNA: readonly VarianteDoInterior[] = [
  {
    id: 'tavernaDePorto', codigo: 'T1', nome: 'Taverna de porto', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [6, 5], ideal: [9, 7], principal: 'balcao', arrumacao: ['balcao', 'fileiras'],
    pecas: [
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcaoDeTaverna')], OBRIG),
      peca('perna', 'balcao', junto('balcao', 'leste'), [0, 1], [c('balcao')]),
      peca('barris', 'guarda', junto('balcao', 'norte'), [1, 4, 12], [c('barril'), c('barrisDeitados')]),
      // O mar nas paredes é o que diz "porto": a rede, a âncora, o timão e as cordas.
      peca('mar', 'enfeite', PAREDE, [1, 3, 14], [c('redeDePesca'), c('ancora'), c('timao'), c('cordasEnroladas')]),
      peca('mesas', 'mesaComCadeiras', MEIO, [1, 3, 16], [c('mesaDeCaixote', undefined, POBRE), c('mesaQuadrada', undefined, ['medio'])], { cadeiras: cadeiras([c('banqueta'), c('cadeiraRemendada')], 2, 4) }),
      peca('bancos', 'assento', PAREDE, [1, 3, 12], [c('bancoCorrido')]),
      peca('peixe', 'guarda', CANTO, [0, 2, 15], [c('barrilDePeixe'), c('caixoteDePeixe')]),
      peca('luz', 'enfeite', PAREDE, [0, 2], [c('lampiao')]),
    ],
  },
  {
    id: 'estalagemDeFogoCentral', codigo: 'T2', nome: 'Estalagem de fogo central', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [8, 6], ideal: [12, 9], principal: 'fogo', arrumacao: ['fogoCentral'],
    pecas: [
      peca('fogo', 'fogo', MEIO, [1, 1], [c('fogueira')], OBRIG),
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcaoDeTaverna')], OBRIG),
      peca('toneis', 'guarda', junto('balcao', 'norte'), [1, 3], [c('barril'), c('tonelDeAdega')]),
      peca('caldeirao', 'bancada', junto('fogo'), [0, 1], [c('caldeirao')]),
      peca('mesas', 'mesaComCadeiras', MEIO, [2, 4, 20], [c('mesaDeBanquete', undefined, ['rico']), c('mesa', undefined, ['medio'])], { cadeiras: cadeiras([c('bancoCorrido')], 2, 2) }),
      peca('pratos', 'estante', PAREDE, [0, 2], [c('prateleiraDePotes')]),
      peca('cadeiraDoDono', 'assento', junto('fogo'), [0, 1], [c('cadeiraDeEspaldarAlto')]),
    ],
  },
  {
    id: 'barDeBeco', codigo: 'T3', nome: 'Bar de beco apertado', epoca: 'ambas', padroes: ['pobre'], minimo: [3, 5], ideal: [4, 8], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE, [1, 1], [c('balcaoDeTaverna', MEDIEVAL), c('balcao', MODERNO)], OBRIG),
      peca('ponta', 'balcao', cadaLado('balcao'), [0, 1], [c('balcao', MODERNO)]),
      peca('banquinhos', 'assento', junto('balcao', 'sul'), [1, 3, 4], [c('banqueta')]),
      peca('barris', 'guarda', CANTO_LONGE, [0, 2], [c('barril')]),
      peca('mesaDoFundo', 'mesaComCadeiras', CANTO_LONGE, [0, 1], [c('mesaDeCaixote')], { repetivel: false, cadeiras: cadeiras([c('cadeiraRemendada', MEDIEVAL), c('cadeiraDePlastico', MODERNO)], 2, 2) }),
      peca('vela', 'enfeite', junto('mesaDoFundo'), [0, 1], [c('velaNoPires')]),
      peca('caixas', 'guarda', CANTO_PERTO, [0, 1], [c('pilhaDeCaixas')]),
    ],
  },
  {
    id: 'salaoComPalco', codigo: 'T4', nome: 'Salão nobre com palco do bardo', epoca: 'ambas', padroes: ['rico'], minimo: [9, 7], ideal: [14, 10], principal: 'palco',
    pecas: [
      peca('palco', 'altar', PAREDE_LONGE, [1, 1], [c('palcoDeBardo')], OBRIG),
      peca('instrumentos', 'enfeite', junto('palco'), [0, 2], [c('harpa'), c('tambores'), c('piano')]),
      peca('balcao', 'balcao', PAREDE, [1, 1], [c('balcaoDeTaverna', MEDIEVAL), c('balcao')], { ordem: true }),
      peca('mesas', 'mesaComCadeiras', MEIO, [2, 6, 14], [c('mesaRedonda')], { cadeiras: cadeiras([c('cadeiraDeEspaldarAlto', MEDIEVAL), c('cadeira')], 2, 4) }),
      peca('paredes', 'enfeite', PAREDE, [0, 3], [c('tapecariaDeParede'), c('estandarteDePe')]),
      peca('passadeira', 'enfeite', MEIO, [0, 1], [c('tapeteLongo')]),
    ],
  },
  {
    id: 'casaDeJogo', codigo: 'T5', nome: 'Casa de jogo', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [7, 6], ideal: [11, 8], principal: 'mesasDeJogo',
    pecas: [
      peca('mesasDeJogo', 'mesaComCadeiras', MEIO, [2, 5, 12], [c('mesaDeJogo')], OBRIG),
      peca('balcao', 'balcao', PAREDE, [1, 1], [c('balcaoDeTaverna', MEDIEVAL), c('balcao')], { ordem: true }),
      peca('banqueiro', 'guarda', CANTO_LONGE, [1, 1], [c('cofre')]),
      peca('quedaDeBraco', 'mesaComCadeiras', MEIO, [0, 1, 20], [c('mesaDeQuedaDeBraco')]),
      peca('sinuca', 'mesaComCadeiras', MEIO, [0, 1, 40], [c('mesaDeSinuca')]),
      peca('dardos', 'enfeite', PAREDE, [0, 1], [c('alvoDeDardos')]),
      peca('ringue', 'bancada', MEIO, [0, 1, 60], [c('ringueDeLuta')], { padroes: POBRE }),
    ],
  },
  {
    // A cabine já vem com os dois bancos: encosta a ponta na parede, sem cadeira nenhuma em volta.
    id: 'lanchonete', codigo: 'T6', nome: 'Lanchonete de estrada', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [6, 5], ideal: [10, 6], principal: 'balcao',
    pecas: [
      // O balcão comprido: dois em linha, com os banquinhos na frente dos dois.
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcao')], OBRIG),
      peca('ponta', 'balcao', cadaLado('balcao'), [1, 1], [c('balcaoComCaixa')]),
      peca('chapa', 'bancada', junto('balcao', 'norte'), [1, 2], [c('fogao'), c('geladeira')]),
      peca('banquinhos', 'assento', junto('balcao', 'sul'), [1, 2], [c('banquetaDeSoda')]),
      peca('banquinhosDaPonta', 'assento', junto('ponta', 'sul'), [0, 1], [c('banquetaDeSoda')]),
      peca('cabines', 'mesaComCadeiras', PAREDE, [1, 4, 10], [c('mesaDeLanchonete')]),
      peca('mesasDeDois', 'mesaComCadeiras', MEIO, [0, 3, 15], [c('mesaQuadrada')], { cadeiras: cadeiras([c('cadeira')], 2, 2) }),
    ],
  },
]
