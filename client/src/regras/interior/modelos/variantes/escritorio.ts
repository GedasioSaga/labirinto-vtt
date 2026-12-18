import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, cadeiras, defronte, FILEIRA, junto, MEIO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca } from './pecas'

/*
 * AS VARIANTES DO ESCRITÓRIO (pesquisa de 17-18/12, VARIACOES-COMERCIO.md, E1 a E6). Fora, por FALTA: a mesa de
 * contar com tabuleiro, a carteira alta, o cabide de pé e o bebedouro. Os ≈ entram: a escrivaninha como carteira de
 * escriturário, de copista e de detetive; o armário de ferro como arquivo; o quadro de avisos como quadro de
 * investigação; o balcão de loja como o de atendimento.
 */

export const VARIANTES_DO_ESCRITORIO: readonly VarianteDoInterior[] = [
  {
    // Os escriturários em fileira, de frente para a mesa do mercador no fundo.
    id: 'casaDeContas', codigo: 'E1', nome: 'Casa de contas do mercador', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [5, 4], ideal: [8, 6], principal: 'mesaDoMercador',
    pecas: [
      peca('mesaDoMercador', 'mesaComCadeiras', PAREDE_LONGE, [1, 1], [c('escrivaninha')], { obrigatoria: true, repetivel: false, cadeiras: cadeiras([c('cadeiraDeEspaldarAlto')], 1, 1) }),
      peca('escriturarios', 'mesaComCadeiras', FILEIRA, [0, 4, 8], [c('escrivaninha')], { cadeiras: cadeiras([c('banqueta')], 1, 1) }),
      // O cofre, a balança e os livros de contas são o mercador: entram antes da fileira dos escriturários (na zona da
      // Casa inteira, a fileira tomava a parede e faltavam os livros; volta 2 do conselho, 18/12/2026). Os escriturários
      // são o que sobra: sem mínimo, a zona apertada não diz que faltou escrivaninha.
      peca('cofre', 'guarda', PAREDE_LONGE, [1, 1], [c('cofre'), c('bauDeFerro')], OBRIG),
      peca('balanca', 'bancada', PAREDE, [1, 1], [c('balancaDeMercador')], OBRIG),
      peca('livros', 'estante', PAREDE, [1, 2], [c('estanteDeLivros')], OBRIG),
      peca('amostras', 'guarda', PAREDE_PERTO, [0, 3], [c('sacosDeGrao'), c('rolosDeTecido'), c('anforasDeBarro')]),
    ],
  },
  {
    id: 'scriptorium', codigo: 'E2', nome: 'Scriptorium', epoca: 'medieval', padroes: ['medio'], minimo: [6, 5], ideal: [10, 7], principal: 'copistas',
    pecas: [
      peca('copistas', 'mesaComCadeiras', PAREDE, [2, 7, 6], [c('escrivaninha')], { obrigatoria: true, cadeiras: cadeiras([c('banqueta')], 1, 1) }),
      peca('mesaCentral', 'bancada', MEIO, [1, 1], [c('mesa')]),
      peca('bancos', 'assento', PAREDE, [1, 2], [c('bancoCorrido')]),
      peca('livros', 'estante', PAREDE, [1, 2], [c('estanteDeLivros'), c('bau')]),
      peca('luz', 'enfeite', junto('copistas'), [0, 3], [c('velaNoPires'), c('candelabroDeChao')]),
    ],
  },
  {
    id: 'salaDeGuerra', codigo: 'E3', nome: 'Sala de guerra do comandante', epoca: 'medieval', padroes: ['rico'], minimo: [6, 6], ideal: [9, 8], principal: 'mesaDeGuerra',
    pecas: [
      peca('mesaDeGuerra', 'mesaComCadeiras', MEIO, [1, 1], [c('mesaDeGuerra')], { obrigatoria: true, repetivel: false, cadeiras: cadeiras([c('cadeiraDeEspaldarAlto')], 2, 6) }),
      peca('estantes', 'estante', PAREDE, [1, 3], [c('estanteDeLivros')]),
      peca('estandartes', 'enfeite', CANTO, [0, 2], [c('estandarteDePe')]),
      peca('armadura', 'armario', PAREDE, [0, 2], [c('armadura'), c('manequimComArmadura')]),
      peca('trofeus', 'enfeite', PAREDE, [0, 2], [c('panoplia'), c('tapecariaDeParede')]),
      peca('lareira', 'fogo', PAREDE, [0, 1], [c('lareira')]),
    ],
  },
  {
    id: 'gabineteDoMago', codigo: 'E4', nome: 'Gabinete do mago', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [5, 5], ideal: [8, 7], principal: 'escrivaninha',
    pecas: [
      peca('escrivaninha', 'mesaComCadeiras', PAREDE, [1, 2], [c('escrivaninha')], { obrigatoria: true, cadeiras: cadeiras([c('cadeira')], 1, 1) }),
      peca('estantes', 'estante', PAREDE, [2, 4], [c('estanteDeLivros'), c('estanteDePocoes')]),
      peca('instrumentos', 'enfeite', CANTO, [0, 3, 12], [c('esferaArmilar'), c('bolaDeCristal'), c('globoTerrestre')]),
      peca('circulo', 'enfeite', CANTO_LONGE, [0, 1], [c('circuloMagico')]),
      peca('mesaDeEstudo', 'mesaComCadeiras', MEIO, [0, 1], [c('mesaRedonda')], { cadeiras: cadeiras([c('cadeira')], 1, 2) }),
      peca('telescopio', 'enfeite', PAREDE, [0, 1], [c('telescopio')]),
      peca('pocoes', 'fogo', CANTO, [0, 1], [c('caldeirao')]),
      peca('livroAberto', 'enfeite', MEIO, [0, 1], [c('pedestalComLivro')]),
    ],
  },
  {
    // As poltronas do cliente de frente para a mesa, a uma casa dela.
    id: 'detetive', codigo: 'E5', nome: 'Escritório de detetive particular', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [6, 5], principal: 'mesa',
    pecas: [
      peca('mesa', 'mesaComCadeiras', PAREDE_LONGE, [1, 1], [c('escrivaninha')], { obrigatoria: true, repetivel: false, cadeiras: cadeiras([c('cadeiraGiratoria')], 1, 1) }),
      peca('cliente', 'assento', defronte('mesa', 1), [1, 2], [c('poltrona'), c('cadeira')]),
      peca('arquivo', 'armario', PAREDE, [1, 2], [c('armarioDeFerro')]),
      peca('quadro', 'enfeite', PAREDE, [1, 1], [c('quadroDeAvisos')]),
      peca('luz', 'enfeite', junto('mesa'), [0, 1], [c('luminariaArticulada')]),
      peca('sofa', 'assento', PAREDE, [0, 1], [c('sofa')]),
    ],
  },
  {
    id: 'reparticao', codigo: 'E6', nome: 'Repartição e cartório', epoca: 'moderno', padroes: ['medio'], minimo: [6, 5], ideal: [9, 7], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE_PERTO, [1, 1], [c('balcao')], OBRIG),
      peca('mesas', 'mesaComCadeiras', MEIO, [1, 4, 10], [c('mesaComComputador')], { cadeiras: cadeiras([c('cadeiraGiratoria')], 1, 1) }),
      peca('arquivos', 'armario', PAREDE_LONGE, [1, 4], [c('armarioDeFerro')]),
      peca('espera', 'assento', PAREDE_PERTO, [1, 2], [c('cadeiraDePlastico'), c('bancoCorrido')]),
      peca('avisos', 'enfeite', PAREDE, [0, 1], [c('quadroDeAvisos')]),
    ],
  },
]
