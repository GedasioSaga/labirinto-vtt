import type { ModeloDeInterior } from '../modelos'
import { c, CANTO, CANTO_LONGE, CANTO_PERTO, emLinha, MEDIEVAL, MEDIO, MEDIO_E_POBRE, MEIO, OBRIG, PAREDE, PAREDE_LONGE, peca, POBRE, RICO, RICO_E_MEDIO } from './variantes/pecas'

/*
 * OS ANEXOS DA CASA GRANDE (P4b da parte 5, 18/12/2026; plano `docs/planos/cidade-viva/PARTE-5-PLANTA.md`, volta 2 do
 * conselho, item 2): a casa grande cresce com anexos mobiliados, nunca com cômodo vazio. Estábulo, Paiol e Quintal não
 * tinham modelo; nascem aqui, só com peças que já estão no catálogo. O programa da planta os pede pela variante de base
 * (`planta/programa.ts`, `estabulo/base`, `paiol/base`, `quintal/base`), e a sala ideal de cada um é a de
 * `planta/tamanhos.ts` (8x6, 6x6, 8x6). Eles também aparecem no Mobiliar comum, como os outros modelos.
 *
 * A riqueza: o pobre tem uma cocheira, o galinheiro no paiol e duas hortas; o médio e o rico ganham a segunda cocheira
 * (no estábulo de 54 casas para cima) e a carroça; o quintal do rico é o jardim, com canteiros e bancos. A época: o
 * Estábulo e o Paiol são só do medieval (no moderno o programa da planta não os pede); o Quintal serve às duas, com o
 * forno de pão só no medieval.
 */

/** A cocheira (a baia de cavalo do catálogo já tem duas baias) e o que mais um cavalo pede: cocho e feno. */
export const ESTABULO: ModeloDeInterior = {
  id: 'estabulo',
  nome: 'Estábulo',
  epoca: 'medieval',
  ideal: [8, 6],
  principal: 'baia',
  pecas: [
    // De costas na parede do fundo, longe da porta: a frente aberta dá para o chão do estábulo.
    peca('baia', 'guarda', PAREDE_LONGE, [1, 1], [c('baiaDeCavalo')], { obrigatoria: true, repetivel: true }),
    // A segunda cocheira em linha com a primeira, na mesma parede (a fila das baias), no estábulo de 54 casas para cima:
    // abaixo disso, com a carroça, passava de 45% de chão com móvel.
    peca('outraBaia', 'guarda', emLinha('baia'), [0, 1, 54], [c('baiaDeCavalo')], { padroes: RICO_E_MEDIO }),
    peca('cocho', 'guarda', PAREDE, [1, 2, 40], [c('cocho')], { repetivel: true }),
    peca('feno', 'guarda', CANTO, [1, 2, 24], [c('feno')], { repetivel: true }),
    // A carroça perto da porta, por onde ela sai.
    peca('carroca', 'guarda', CANTO_PERTO, [0, 1], [c('carroca', MEDIEVAL)], { padroes: RICO_E_MEDIO }),
  ],
}

/** O paiol: o feno em fila na parede do fundo, a carroça, os barris e as caixas; no pobre, o galinheiro. */
export const PAIOL: ModeloDeInterior = {
  id: 'paiol',
  nome: 'Paiol',
  epoca: 'medieval',
  ideal: [6, 6],
  principal: 'feno',
  pecas: [
    // O primeiro fardo no canto do fundo e os outros colados a ele, na mesma parede (ou dobrando o canto): o monte de
    // feno, não fardos soltos. Do canto, cabem 4 fardos (1,5 casa cada) numa parede de 6; do meio dela, só 2.
    peca('feno', 'guarda', CANTO_LONGE, [1, 1], [c('feno')], { obrigatoria: true, repetivel: true }),
    peca('maisFeno', 'guarda', emLinha('feno'), [1, 3, 14], [c('feno')]),
    peca('carroca', 'guarda', CANTO_PERTO, [0, 1], [c('carroca', MEDIEVAL)], { padroes: RICO_E_MEDIO }),
    // O galinheiro (2x2) antes dos barris e das caixas, numa parede longe da porta: no canto, com 2 portas, às vezes não
    // sobrava lugar.
    peca('galinheiro', 'guarda', PAREDE_LONGE, [0, 1], [c('galinheiro')], { padroes: POBRE }),
    peca('barris', 'guarda', CANTO, [0, 2, 20], [c('barril')], { repetivel: true }),
    peca('caixas', 'guarda', PAREDE, [0, 2, 20], [c('caixa')], { repetivel: true }),
  ],
}

/** O quintal da casa da cidade, sem poço (24/12/2026): a casa moderna tem água encanada, e o poço de pedra não era dela. */
export const QUINTAL_SEM_POCO = 'semPoco'

/**
 * O quintal: o poço no meio, a horta, o varal, o banco e, no medieval, o forno de pão; o médio ganha um canteiro. No rico
 * é o JARDIM do programa (§2.2: "o quintal, com canteiro e banco"): os canteiros nos cantos e os bancos, sem horta, varal
 * nem forno (na 1ª folha do P4b, o rico de 8x6 saía igual ao médio, sem flor nenhuma: a horta tomava os cantos).
 */
export const QUINTAL: ModeloDeInterior = {
  id: 'quintal',
  nome: 'Quintal',
  epoca: 'ambas',
  ideal: [8, 6],
  principal: 'poco',
  pecas: [
    peca('poco', 'guarda', MEIO, [1, 1], [c('poco')], OBRIG),
    // A horta e o canteiro são de chão (`ehMovelDoChao`): não barram e não contam na densidade.
    peca('canteiros', 'enfeite', CANTO, [2, 3, 24], [c('canteiroDeFlores')], { padroes: RICO }),
    peca('horta', 'bancada', CANTO_LONGE, [1, 2, 24], [c('horta')], { padroes: MEDIO_E_POBRE, repetivel: true }),
    peca('varal', 'bancada', PAREDE, [1, 1], [c('varalDeRoupa')], { padroes: MEDIO_E_POBRE }),
    peca('banco', 'assento', PAREDE, [1, 2, 40], [c('bancoDePraca')], { padroes: MEDIO_E_POBRE, repetivel: true }),
    peca('bancos', 'assento', PAREDE, [2, 3, 30], [c('bancoDePraca')], { padroes: RICO, repetivel: true }),
    peca('flores', 'enfeite', CANTO, [0, 1, 24], [c('canteiroDeFlores')], { padroes: MEDIO }),
    peca('forno', 'fogo', PAREDE_LONGE, [0, 1], [c('fornoDePao', MEDIEVAL)], { padroes: MEDIO_E_POBRE }),
  ],
  variantes: [
    {
      // Fora do sorteio: o Mobiliar da sala solta segue como o dono aprovou, com o poço; quem pede esta é a planta da casa.
      id: QUINTAL_SEM_POCO, codigo: 'QU2', nome: 'Quintal da cidade', epoca: 'moderno', minimo: [1, 1], ideal: [8, 6], principal: 'mesa', foraDoSorteio: true,
      pecas: [
        peca('mesa', 'guarda', MEIO, [1, 1], [c('mesaDePatio')], OBRIG),
        peca('canteiros', 'enfeite', CANTO, [2, 3, 24], [c('canteiroDeFlores')], { padroes: RICO }),
        peca('horta', 'bancada', CANTO_LONGE, [1, 2, 24], [c('horta')], { padroes: MEDIO_E_POBRE, repetivel: true }),
        peca('varal', 'bancada', PAREDE, [1, 1], [c('varalDeRoupa')], { padroes: MEDIO_E_POBRE }),
        peca('bancos', 'assento', PAREDE, [1, 2, 40], [c('bancoDePraca')], { repetivel: true }),
        peca('flores', 'enfeite', CANTO, [0, 1, 24], [c('canteiroDeFlores')], { padroes: MEDIO }),
        peca('churrasqueira', 'fogo', PAREDE_LONGE, [0, 1], [c('churrasqueira')]),
      ],
    },
  ],
}
