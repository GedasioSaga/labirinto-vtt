import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, defronte, EM_FILA, FILEIRA, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, POBRE, RICO } from './pecas'

/*
 * AS VARIANTES DO TEMPLO, a Capela no moderno (pesquisa de 17-18/12, VARIACOES-COMERCIO.md, R1 a R6). Fora, por
 * FALTA: a pia batismal, a caixa de oferendas, o púlpito do velório, a cadeira dobrável, a coroa de flores e o
 * cavalete. Os ≈ entram: o pedestal como púlpito, o piano como órgão, o braseiro como incensário, o vaso e a pintura
 * nas flores e no retrato do velório. O santuário interno da R3 (sub-sala) fica para quando a variante tiver sub-sala.
 */

export const VARIANTES_DO_TEMPLO: readonly VarianteDoInterior[] = [
  {
    id: 'nave', codigo: 'R1', nome: 'Igreja de nave com bancos', epoca: 'ambas', padroes: ['medio', 'rico'], minimo: [6, 8], ideal: [9, 14], principal: 'altar',
    pecas: [
      peca('altar', 'altar', PAREDE_LONGE, [1, 1], [c('altar')], OBRIG),
      peca('estrado', 'enfeite', junto('altar', 'sul'), [0, 1], [c('estradoEmMeiaLua')]),
      peca('pulpito', 'bancada', junto('altar', 'leste'), [0, 1], [c('pedestalComLivro')]),
      peca('bancos', 'assento', FILEIRA, [2, 10, 6], [c('bancosDeCapela')]),
      peca('velas', 'enfeite', junto('altar'), [0, 2], [c('velasEOferendas'), c('candelabroDeChao')]),
      peca('orgao', 'enfeite', CANTO, [0, 1], [c('piano')], { padroes: RICO }),
      peca('passadeira', 'enfeite', MEIO, [0, 1], [c('tapeteLongo')]),
    ],
  },
  {
    // A nave vazia, onde se fica de pé: nada no meio; os bancos de pedra só nas paredes.
    id: 'capelaSemBancos', codigo: 'R2', nome: 'Capela de vila sem bancos', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [4, 6], ideal: [6, 10], principal: 'altar', meioLivre: 2,
    pecas: [
      peca('altar', 'altar', PAREDE_LONGE, [1, 1], [c('altar')], OBRIG),
      peca('bancosDeParede', 'assento', PAREDE, [2, 6, 6], [c('bancoDePedra'), c('bancoCorrido')]),
      peca('imagem', 'enfeite', junto('altar'), [0, 1], [c('cruzDeMadeira'), c('estatua')]),
      peca('velas', 'enfeite', junto('altar'), [1, 2], [c('velasEOferendas')]),
    ],
  },
  {
    id: 'santuarioOriental', codigo: 'R3', nome: 'Santuário oriental', epoca: 'ambas', padroes: ['medio'], minimo: [5, 5], ideal: [8, 7], principal: 'altar',
    pecas: [
      peca('altar', 'altar', PAREDE_LONGE, [1, 1], [c('altar'), c('altarRedondo')], OBRIG),
      peca('sino', 'enfeite', junto('altar'), [0, 1], [c('sinoNoSuporte')]),
      peca('lanternas', 'enfeite', PAREDE, [2, 4], [c('lanternaDePedra')]),
      peca('incenso', 'fogo', MEIO, [0, 1], [c('braseiro')]),
    ],
  },
  {
    id: 'enfermaria', codigo: 'R4', nome: 'Templo-enfermaria', epoca: 'ambas', padroes: ['medio', 'rico'], minimo: [6, 8], ideal: [8, 16], principal: 'altar', foraDoSorteio: true,
    pecas: [
      peca('altar', 'altar', PAREDE_LONGE, [1, 1], [c('altar')], OBRIG),
      peca('camas', 'cama', PAREDE, [4, 12, 6], [c('camaDeDossel', MEDIEVAL, RICO), c('catre', MEDIEVAL), c('leitoHospitalar', MODERNO), c('macaComLencol', MODERNO)], EM_FILA),
      peca('mesa', 'mesaComCadeiras', MEIO, [0, 2], [c('mesa')], { cadeiras: { candidatos: [c('bancoCorrido', MEDIEVAL), c('cadeiraDePlastico', MODERNO)], min: 2, max: 2 } }),
      peca('biombos', 'enfeite', junto('camas'), [0, 3], [c('biombo', MEDIEVAL), c('biomboHospitalar', MODERNO)]),
      peca('lavar', 'banheiro', PAREDE, [0, 2], [c('lavatorioComJarro', MEDIEVAL), c('tinaDeMadeira', MEDIEVAL)]),
      peca('velas', 'enfeite', junto('altar'), [1, 2], [c('velasEOferendas', MEDIEVAL), c('vaso', MODERNO)]),
      peca('soro', 'enfeite', junto('camas'), [0, 3], [c('suporteDeSoro', MODERNO)]),
    ],
  },
  {
    id: 'ritualDoCulto', codigo: 'R5', nome: 'Sala de ritual do culto', epoca: 'ambas', padroes: ['pobre', 'rico'], minimo: [5, 5], ideal: [8, 8], principal: 'circulo',
    pecas: [
      peca('circulo', 'altar', MEIO, [1, 1], [c('circuloMagico')], OBRIG),
      peca('idolo', 'enfeite', PAREDE_LONGE, [1, 1], [c('estatuaEncapuzada'), c('estatuaDeBesta'), c('idoloDourado', undefined, RICO)]),
      peca('braseiros', 'fogo', CANTO, [2, 4], [c('braseiro'), c('pilarComBraseiro'), c('braseiroDeChamaFria')]),
      peca('laje', 'altar', junto('circulo'), [0, 1], [c('lajeDeSacrificio'), c('altarRedondo')]),
      peca('velas', 'enfeite', MEIO, [2, 6], [c('velaNoPires'), c('velasEOferendas')]),
      peca('livro', 'enfeite', junto('circulo'), [0, 1], [c('pedestalComLivro')]),
      peca('sangue', 'enfeite', MEIO, [0, 1], [c('sangueNoChao'), c('pocoDeSangue')], { padroes: POBRE }),
    ],
  },
  {
    // Espaço livre em volta do caixão: a família de frente para ele, a uma casa; as cadeiras em fileira atrás.
    id: 'velorio', codigo: 'R6', nome: 'Capela de velório', epoca: 'moderno', padroes: ['medio'], minimo: [5, 6], ideal: [8, 10], principal: 'caixao',
    pecas: [
      peca('caixao', 'altar', PAREDE_LONGE, [1, 1], [c('caixaoAberto'), c('caixao')], OBRIG),
      peca('flores', 'enfeite', junto('caixao'), [1, 4], [c('vaso')]),
      peca('velas', 'enfeite', junto('caixao'), [0, 2], [c('candelabroDeChao')]),
      peca('retrato', 'enfeite', junto('caixao'), [0, 1], [c('pintura')]),
      peca('familia', 'assento', defronte('caixao', 1), [1, 2], [c('sofa'), c('poltrona')]),
      peca('cadeiras', 'assento', FILEIRA, [2, 12, 4], [c('cadeira'), c('bancosDeCapela')], { ordem: true }),
      peca('presenca', 'enfeite', PAREDE_PERTO, [0, 1], [c('pedestalComLivro')]),
      peca('piano', 'enfeite', CANTO, [0, 1], [c('piano')]),
    ],
  },
]
