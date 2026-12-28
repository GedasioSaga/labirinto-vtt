import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, cadeiras, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, OBRIG_EM_FILA, oposta, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, POBRE } from './pecas'

/*
 * AS VARIANTES DO POSTO DA GUARDA, a Delegacia no moderno (pesquisa de 17-18/12, VARIACOES-COMERCIO.md, G1 a G6).
 * Fora, por FALTA: o estrado de dormir corrido, a escrivaninha de tampa de correr, a máquina de café e o espelho falso.
 * O pórtico detector e o armário de evidências já existem, mas são escolha do mestre: nenhuma variante os pede. A cela da G3 é a sub-sala do modelo (`subSala`).
 */

export const VARIANTES_DO_POSTO: readonly VarianteDoInterior[] = [
  {
    id: 'guaritaDoPortao', codigo: 'G1', nome: 'Guarita do portão', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [3, 3], ideal: [5, 4], principal: 'mesa',
    pecas: [
      peca('mesa', 'mesaComCadeiras', MEIO, [1, 1], [c('mesa', undefined, ['medio']), c('mesaDeCaixote', undefined, POBRE)], { obrigatoria: true, repetivel: false, cadeiras: cadeiras([c('banqueta')], 2, 2) }),
      peca('armas', 'armario', PAREDE, [1, 1], [c('suporteDeArmas')]),
      peca('braseiro', 'fogo', CANTO, [1, 1], [c('braseiro')]),
      peca('chaves', 'enfeite', PAREDE_PERTO, [0, 1], [c('quadroDeChaves')]),
      peca('flechas', 'guarda', PAREDE, [0, 1], [c('aljavasEFlechas')]),
      peca('guincho', 'bancada', PAREDE_LONGE, [0, 1], [c('guinchoDeCorrente')]),
    ],
  },
  {
    id: 'alojamento', codigo: 'G2', nome: 'Alojamento da guarnição', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [6, 5], ideal: [10, 7], principal: 'camas',
    pecas: [
      peca('camas', 'cama', PAREDE, [2, 8, 6], [c('catre', MEDIEVAL), c('beliche', MODERNO)], OBRIG_EM_FILA),
      // A lareira do lado oposto às camas.
      peca('lareira', 'fogo', oposta('camas'), [1, 1], [c('lareira', MEDIEVAL), c('salamandra')]),
      peca('mesa', 'mesaComCadeiras', MEIO, [1, 1], [c('mesa'), c('mesaDePatio')], { cadeiras: cadeiras([c('bancoCorrido')], 2, 2) }),
      peca('baus', 'guarda', junto('camas', 'sul'), [0, 4], [c('bau')]),
      peca('armas', 'armario', PAREDE, [1, 2], [c('suporteDeArmas', MEDIEVAL), c('armarioDeFerro', MODERNO)]),
      peca('armarios', 'armario', PAREDE, [0, 3], [c('armarioDeVestiario', MODERNO)]),
    ],
  },
  {
    id: 'xerife', codigo: 'G3', nome: 'Gabinete do xerife', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [5, 5], ideal: [8, 6], principal: 'escrivaninha',
    pecas: [
      peca('escrivaninha', 'mesaComCadeiras', PAREDE_PERTO, [1, 1], [c('escrivaninha'), c('mesaDoCarcereiro')], { obrigatoria: true, repetivel: false, cadeiras: cadeiras([c('cadeira')], 1, 1) }),
      peca('armas', 'armario', PAREDE, [1, 1], [c('suporteDeArmas')]),
      peca('procurados', 'enfeite', PAREDE, [1, 2], [c('cartazDeProcurado'), c('quadroDeAvisos')]),
      peca('fogao', 'fogo', MEIO, [0, 1], [c('salamandra')]),
      peca('chaves', 'enfeite', PAREDE, [0, 1], [c('quadroDeChaves')]),
      peca('espera', 'assento', PAREDE, [0, 1], [c('bancoCorrido')]),
    ],
  },
  {
    id: 'recepcao', codigo: 'G4', nome: 'Recepção da delegacia', epoca: 'moderno', padroes: ['medio'], minimo: [5, 4], ideal: [8, 6], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcaoDeAtendimento')], OBRIG),
      peca('espera', 'assento', PAREDE_PERTO, [1, 3], [c('bancoDeEspera')]),
      peca('mesas', 'mesaComCadeiras', PAREDE_LONGE, [1, 2], [c('mesaComComputador')], { cadeiras: cadeiras([c('cadeiraGiratoria')], 1, 1) }),
      peca('arquivo', 'armario', PAREDE, [1, 2], [c('gaveteiroDeArquivo')]),
      peca('avisos', 'enfeite', PAREDE, [1, 2], [c('quadroDeAvisos'), c('cartazDeProcurado')]),
      peca('agua', 'enfeite', PAREDE, [0, 1], [c('bebedouro')]),
    ],
  },
  {
    id: 'investigadores', codigo: 'G5', nome: 'Sala dos investigadores', epoca: 'moderno', padroes: ['medio'], minimo: [7, 6], ideal: [10, 8], principal: 'mesas',
    pecas: [
      peca('mesas', 'mesaComCadeiras', MEIO, [2, 6, 10], [c('mesaComComputador')], { obrigatoria: true, cadeiras: cadeiras([c('cadeiraGiratoria')], 1, 2) }),
      peca('quadro', 'enfeite', PAREDE, [1, 1], [c('quadroDeInvestigacao')]),
      peca('arquivos', 'armario', PAREDE, [1, 3], [c('gaveteiroDeArquivo')]),
      peca('quadroBranco', 'enfeite', PAREDE, [0, 1], [c('quadroBranco')]),
      peca('luz', 'enfeite', junto('mesas'), [0, 2], [c('luminariaArticulada')]),
      peca('retro', 'enfeite', junto('mesas'), [0, 1], [c('maquinaDeEscrever')]),
    ],
  },
  {
    id: 'interrogatorio', codigo: 'G6', nome: 'Sala de interrogatório', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [3, 3], ideal: [4, 4], principal: 'mesa',
    pecas: [
      peca('mesa', 'mesaComCadeiras', MEIO, [1, 1], [c('mesaDeInterrogatorio', MODERNO), c('mesaDeFerro', MEDIEVAL)], { obrigatoria: true, repetivel: false, cadeiras: cadeiras([c('cadeiraDeFerro', MODERNO), c('cadeiraDeInterrogatorio', MEDIEVAL)], 2, 2) }),
      peca('luz', 'enfeite', junto('mesa'), [0, 1], [c('luminariaArticulada', MODERNO), c('velaNoPires', MEDIEVAL)]),
      peca('ferros', 'fogo', CANTO, [0, 1], [c('braseiroComFerros', MEDIEVAL)]),
      peca('grilhoes', 'enfeite', PAREDE, [0, 1], [c('grilhoesDeParede', MEDIEVAL)]),
    ],
  },
]
