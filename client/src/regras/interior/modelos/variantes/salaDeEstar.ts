import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, cadaLado, cadeiras, defronte, junto, MEDIEVAL, MEIO, OBRIG, oposta, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, RICO, sob } from './pecas'

/*
 * AS VARIANTES DA SALA DE ESTAR (pesquisa de 17/12, VARIACOES-CASA.md, S1 a S6). Fora, por FALTA: a mesa de centro
 * baixa, a TV, a luminária de chão, o ventilador, o louceiro, o sofá moderno e o micro-ondas. A lareira vale nas duas
 * épocas (a sala vitoriana).
 * Desde 20/12/2026, na sala retangular a base, o Salão (S1), a vitoriana (S2) e a da TV (S3) saem pela arrumação das
 * referências (`arrumacaoDaSala`, `arrumacaoSala.ts`); as peças daqui dão os nomes (a principal, o tapete `sob`).
 */

export const VARIANTES_DA_SALA: readonly VarianteDoInterior[] = [
  {
    id: 'salaoDaCasa', codigo: 'S1', nome: 'Salão', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [5, 4], ideal: [8, 6], principal: 'lareira',
    arrumacaoDaSala: ['solar'],
    pecas: [
      peca('lareira', 'fogo', PAREDE_LONGE, [1, 1], [c('lareira')], OBRIG),
      peca('mesa', 'mesaComCadeiras', MEIO, [1, 2, 30], [c('mesa', undefined, ['medio']), c('mesaDeBanquete', undefined, RICO)], { obrigatoria: true, cadeiras: cadeiras([c('bancoCorrido'), c('banqueta')], 2, 6) }),
      peca('banco', 'assento', PAREDE, [0, 2, 14], [c('bancoCorrido')]),
      peca('bau', 'guarda', PAREDE, [0, 1, 12], [c('bau')]),
      peca('aparador', 'armario', PAREDE, [0, 1, 16], [c('aparador')]),
      peca('tapecaria', 'enfeite', PAREDE, [0, 2, 14], [c('tapecariaDeParede')], { padroes: RICO }),
    ],
  },
  {
    // Simplificada: um sofá de frente para o fogo, com as poltronas dos lados (a pesquisa pede dois sofás frente a
    // frente, perpendiculares ao fogo, e a mesa de centro baixa, que falta).
    id: 'salaVitoriana', codigo: 'S2', nome: 'Sala de visitas vitoriana', epoca: 'ambas', padroes: ['rico'], minimo: [5, 5], ideal: [7, 6], principal: 'lareira',
    arrumacaoDaSala: ['solar', 'conversa'],
    pecas: [
      peca('lareira', 'fogo', PAREDE, [1, 1], [c('lareira')], OBRIG),
      peca('sofa', 'assento', defronte('lareira', 2), [1, 1], [c('sofa')], OBRIG),
      peca('poltronas', 'assento', cadaLado('sofa'), [0, 2, 10], [c('poltrona')]),
      peca('piano', 'enfeite', PAREDE, [0, 1, 24], [c('piano')]),
      peca('livros', 'estante', PAREDE, [0, 1, 16], [c('estanteDeLivros')]),
      peca('vasos', 'enfeite', CANTO, [0, 2, 14], [c('vaso')]),
      peca('relogio', 'enfeite', CANTO, [0, 1, 24], [c('relogioDePe')]),
      peca('quadros', 'enfeite', PAREDE, [0, 2, 12], [c('pintura')]),
      peca('tapete', 'enfeite', sob('sofa'), [0, 1, 20], [c('tapete')]),
    ],
  },
  {
    // Sem a TV (falta): a estante fica onde ela ficaria, na parede de frente para o sofá.
    id: 'salaDaTv', codigo: 'S3', nome: 'Sala da TV', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [6, 5], principal: 'sofa',
    arrumacaoDaSala: ['modernaPobre', 'conversa'],
    pecas: [
      peca('sofa', 'assento', PAREDE_LONGE, [1, 1], [c('sofa')], OBRIG),
      peca('estante', 'estante', oposta('sofa'), [0, 1, 8], [c('estanteDeLivros')]),
      peca('poltronas', 'assento', cadaLado('sofa'), [0, 2, 10], [c('poltrona')]),
      peca('tapete', 'enfeite', sob('sofa'), [0, 1, 16], [c('tapete')]),
      // P5.1 (18/12/2026): a Sala da TV ficava com 17% de casas com móvel na sala ideal. Apoio encostado: o aparador,
      // o cesto e o vaso de canto.
      peca('aparador', 'armario', PAREDE, [0, 1, 12], [c('aparador')]),
      peca('cesto', 'guarda', CANTO, [0, 1, 12], [c('cestoDeVime')]),
      peca('vaso', 'enfeite', CANTO, [0, 1, 15], [c('vaso')]),
    ],
  },
  {
    id: 'cantoEmL', codigo: 'S4', nome: 'Canto em L', epoca: 'ambas', padroes: ['medio'], minimo: [3, 3], ideal: [4, 4], principal: 'sofa',
    pecas: [
      peca('sofa', 'assento', CANTO, [1, 1], [c('sofa')], OBRIG),
      peca('poltrona', 'assento', junto('sofa', 'leste'), [0, 1], [c('poltrona')]),
      peca('mesinha', 'mesaComCadeiras', junto('sofa', 'sul'), [0, 1], [c('mesaRedonda')]),
      peca('leitura', 'assento', CANTO, [0, 1, 9], [c('poltrona')]),
      peca('luz', 'enfeite', junto('leitura'), [0, 1], [c('candelabroDeChao', MEDIEVAL)]),
      peca('livros', 'estante', PAREDE, [0, 1, 10], [c('estanteDeLivros')]),
      peca('vaso', 'enfeite', CANTO, [0, 1, 12], [c('vaso')]),
    ],
  },
  {
    id: 'casaDeUmComodo', codigo: 'S5', nome: 'Casa de um cômodo, chão de terra', epoca: 'medieval', padroes: ['pobre'], minimo: [3, 3], ideal: [4, 4], principal: 'fogo',
    pecas: [
      peca('fogo', 'fogo', MEIO, [1, 1], [c('caldeirao'), c('fogueira')], OBRIG),
      peca('bancoNorte', 'assento', junto('fogo', 'norte'), [0, 1], [c('bancoDeTronco')]),
      peca('bancoSul', 'assento', junto('fogo', 'sul'), [0, 1], [c('bancoDeTronco')]),
      // A mesa da casa de um cômodo é uma só, mesmo na casa grande (a Casa de vila de um cômodo, CI2).
      peca('mesa', 'mesaComCadeiras', PAREDE, [0, 1, 10], [c('mesaDeCaixote')], { repetivel: false, cadeiras: cadeiras([c('cadeiraRemendada')], 1, 2) }),
      peca('roca', 'bancada', CANTO, [0, 1, 12], [c('rocaDeFiar')]),
      peca('esteira', 'enfeite', PAREDE, [0, 1, 10], [c('esteiraDePalha')]),
      peca('barril', 'guarda', CANTO, [0, 1, 10], [c('barril'), c('sacosDeGrao')]),
      peca('cesto', 'guarda', CANTO, [0, 1, 12], [c('cestoDeVime')]),
    ],
  },
  {
    id: 'quitinete', codigo: 'S6', nome: 'Quitinete', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [5, 4], ideal: [8, 4], principal: 'sofa', foraDoSorteio: true,
    pecas: [
      peca('cozinha', 'bancada', PAREDE_PERTO, [1, 2, 10], [c('pia'), c('fogao'), c('geladeira')]),
      // A cama da quitinete é uma só, mesmo na sala grande (volta 3 do conselho, 18/12/2026).
      peca('cama', 'cama', PAREDE_LONGE, [0, 1], [c('camaDeCasal', undefined, ['medio']), c('catre', undefined, ['pobre'])], { repetivel: false }),
      peca('sofa', 'assento', MEIO, [1, 1], [c('sofa')], OBRIG),
      peca('mesa', 'mesaComCadeiras', PAREDE, [0, 1, 12], [c('mesaQuadrada')], { cadeiras: cadeiras([c('cadeiraDePlastico')], 2, 2) }),
      peca('divisoria', 'armario', junto('cama', 'sul'), [0, 1], [c('biombo')]),
    ],
  },
]
