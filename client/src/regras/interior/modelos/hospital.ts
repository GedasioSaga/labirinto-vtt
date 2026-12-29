import type { ModeloDeInterior, VarianteDoInterior } from '../modelos'
import {
  atrasSenaoAoLado, c, cadeiras, CANTO, FILEIRA, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, OBRIG_EM_FILA, OBRIG_UNICA, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca,
} from './variantes/pecas'

/*
 * O HOSPITAL (28/12/2026), no medieval a Enfermaria. A sala de base é a enfermaria, com os leitos em fila na parede do fundo, outra
 * fila onde a sala é grande, e o posto de quem cuida; a recepção, a sala de cirurgia e o consultório são só de hoje. Nenhuma tem
 * altar: a cama de doente dentro da igreja é o Templo-enfermaria (`variantes/templo.ts`), que continua lá.
 *
 * As medidas vêm dos catálogos da LISTA do lote M5 (`docs/planos/cidade-viva/lote-M5/`); a fila de leitos na parede e o posto
 * à vista deles, das fotos de enfermaria da mesma lista. Sem arrumação própria: as peças seguem os papéis delas.
 *
 * O nome da sala diz qual delas sai (`PALAVRAS_DA_VERSAO`, em `sugestao.ts`): versão nova aqui pede a palavra dela lá.
 */

const VARIANTES_DO_HOSPITAL: readonly VarianteDoInterior[] = [
  {
    // O balcão no fundo, de frente para quem entra, e os bancos de espera. Só o balcão e a cadeira de quem atende são obrigatórios: com o
    // banco também, ele entrava antes da cadeira e tomava o lugar dela, atrás do balcão.
    id: 'recepcao', codigo: 'H1', nome: 'Recepção', epoca: 'moderno', minimo: [3, 3], ideal: [8, 6], principal: 'balcao',
    pecas: [
      peca('balcao', 'balcao', PAREDE_LONGE, [1, 1], [c('balcaoDeAtendimento')], OBRIG),
      peca('atendente', 'assento', atrasSenaoAoLado('balcao'), [1, 1], [c('cadeiraGiratoria')], OBRIG),
      peca('espera', 'assento', PAREDE, [1, 4, 10], [c('bancoDeEspera')]),
      peca('fileiras', 'assento', FILEIRA, [0, 6, 12], [c('bancoDeEspera')]),
      peca('arquivo', 'armario', PAREDE_LONGE, [1, 2, 20], [c('gaveteiroDeArquivo')]),
      peca('agua', 'guarda', PAREDE, [1, 1], [c('bebedouro')]),
      peca('rodas', 'enfeite', PAREDE_PERTO, [0, 1, 12], [c('cadeiraDeRodas')]),
      peca('extintor', 'guarda', PAREDE, [0, 1, 12], [c('extintor')]),
      peca('avisos', 'enfeite', PAREDE, [0, 1, 12], [c('quadroDeAvisos')]),
      peca('vaso', 'enfeite', CANTO, [0, 2, 14], [c('vaso')]),
    ],
  },
  {
    // A mesa no meio, com lugar em volta: só o monitor e o soro ficam junto dela, o resto encosta.
    id: 'cirurgia', codigo: 'H2', nome: 'Sala de cirurgia', epoca: 'moderno', minimo: [3, 3], ideal: [6, 6], principal: 'mesa',
    pecas: [
      peca('mesa', 'bancada', MEIO, [1, 1], [c('mesaDeCirurgia')], OBRIG_UNICA),
      peca('monitor', 'enfeite', junto('mesa'), [1, 1], [c('monitorCardiaco')], OBRIG),
      peca('soro', 'enfeite', junto('mesa'), [1, 1], [c('suporteDeSoro')]),
      peca('instrumentos', 'bancada', PAREDE, [1, 1], [c('bandejaDeInstrumentos')]),
      peca('carrinho', 'armario', PAREDE, [1, 1], [c('carrinhoDeEmergencia')]),
      peca('remedios', 'armario', PAREDE, [1, 2, 18], [c('armarioDeRemedios')]),
      peca('lavar', 'banheiro', PAREDE_PERTO, [1, 1], [c('piaDeColuna')]),
      peca('oxigenio', 'guarda', CANTO, [1, 2, 20], [c('cilindroDeOxigenio')]),
      peca('esteril', 'armario', PAREDE, [0, 1, 20], [c('esterilizador')]),
      peca('lixo', 'guarda', CANTO, [1, 1], [c('lixeiraHospitalar')]),
    ],
  },
  {
    // A mesa primeiro, sempre: na sala de 3x3 o leito só cabe em 21 de 48. O leito vai na parede que sobrar, e não na do fundo: a sala
    // de 6x5 passou de 37 para 44 sem falta na régua, em 48.
    id: 'consultorio', codigo: 'H3', nome: 'Consultório', epoca: 'moderno', minimo: [3, 3], ideal: [5, 5], principal: 'mesa',
    pecas: [
      peca('mesa', 'mesaComCadeiras', PAREDE, [1, 1], [c('mesaComComputador')], { ...OBRIG_UNICA, cadeiras: cadeiras([c('cadeiraGiratoria')], 1, 1) }),
      peca('leito', 'cama', PAREDE, [1, 1], [c('leitoHospitalar')], OBRIG_UNICA),
      peca('paciente', 'assento', PAREDE, [1, 2, 12], [c('cadeiraDePlastico')], OBRIG),
      peca('remedios', 'armario', PAREDE, [1, 1], [c('armarioDeRemedios')]),
      peca('biombo', 'enfeite', junto('leito'), [0, 1, 12], [c('biomboHospitalar')]),
      peca('lavar', 'banheiro', PAREDE, [0, 1, 10], [c('piaDeColuna')]),
      peca('arquivo', 'armario', PAREDE, [0, 1, 14], [c('gaveteiroDeArquivo')]),
      peca('lixo', 'guarda', CANTO, [0, 1, 8], [c('lixeiraHospitalar')]),
    ],
  },
]

export const HOSPITAL: ModeloDeInterior = {
  id: 'hospital',
  nome: 'Enfermaria',
  nomeNoModerno: 'Hospital',
  epoca: 'ambas',
  principal: 'camas',
  variantes: VARIANTES_DO_HOSPITAL,
  ideal: [10, 8],
  pecas: [
    peca('camas', 'cama', PAREDE_LONGE, [2, 10, 6], [c('catre', MEDIEVAL), c('leitoHospitalar', MODERNO)], OBRIG_EM_FILA),
    peca('posto', 'mesaComCadeiras', PAREDE, [1, 1], [c('mesaQuadrada', MEDIEVAL), c('mesaComComputador', MODERNO)], {
      repetivel: false, cadeiras: cadeiras([c('banqueta', MEDIEVAL), c('cadeiraGiratoria', MODERNO)], 1, 1),
    }),
    peca('remedios', 'armario', PAREDE, [1, 2, 20], [c('prateleiraDeFrascos', MEDIEVAL), c('armarioDeRemedios', MODERNO)]),
    peca('lavar', 'banheiro', PAREDE, [1, 1], [c('lavatorioComJarro', MEDIEVAL), c('piaDeColuna', MODERNO)]),
    peca('camasDeFrente', 'cama', PAREDE, [0, 6, 14], [c('catre', MEDIEVAL), c('leitoHospitalar', MODERNO)], { emFila: true }),
    peca('soro', 'enfeite', junto('camas'), [0, 4, 12], [c('suporteDeSoro', MODERNO)]),
    peca('biombos', 'enfeite', junto('camas'), [0, 2, 20], [c('biombo', MEDIEVAL), c('biomboHospitalar', MODERNO)]),
    peca('lixo', 'guarda', CANTO, [1, 1], [c('balde', MEDIEVAL), c('lixeiraHospitalar', MODERNO)]),
  ],
}
