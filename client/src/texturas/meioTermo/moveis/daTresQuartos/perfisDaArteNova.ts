/**
 * OS PERFIS DA VISTA 3/4 DOS MÓVEIS DA ARTE NOVA (22/12/2026, item 16), como cada desenhista os provou no visor: o que
 * é baixo e mora na mesa não ganha beirada (`espessura: 0`), o que é volume de pano ou monte fica em pé (o derivado
 * fatiava o fardo e sumia com um saco), e o que já traz a própria luz passa sem mudança (`propria`). Também passam sem
 * mudança a pilha de livros e os papéis, que a beirada cobria (folha das 26 lida em 22/12/2026).
 *
 * As do 2º lote que passam sem mudança, a boca de caverna e o desabamento são `DE_LUZ_PROPRIA`: o montador lê o quarto de
 * volta (`c.giro`) para a luz, a chama e a face do muro ficarem certas na tela em qualquer giro, e só o modo derivado
 * manda pintar o quarto na imagem (`giroDaImagem`). O desabamento de corredor é deitado de lado todo dia: com a imagem
 * girada, a luz das pedras vinha de baixo.
 */
import type { IdDaArteNova } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import { SOMBRA_DO_TAPETE } from '../tapete'
import { DERIVADO, EM_PE, FORCA_DA_SOMBRA_DAS_PILHAS, type PerfilDoTresQuartos } from './perfil'

const DE_MESA: PerfilDoTresQuartos = { modo: 'derivado', espessura: 0 }
const DE_MONTE: PerfilDoTresQuartos = { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS }
const COMO_ESTA: PerfilDoTresQuartos = { modo: 'em-pe', propria: true }
const DE_LUZ_PROPRIA: PerfilDoTresQuartos = { modo: 'derivado', propria: true }
const DE_TAPETE: PerfilDoTresQuartos = { modo: 'derivado', alturaSolta: SOMBRA_DO_TAPETE.z }

export const PERFIS_DA_ARTE_NOVA = {
  caixaReforcada: EM_PE,
  pilhaTortaDeCaixotes: DE_MONTE,
  caixoteNevado: EM_PE,
  sacosEmPilha: DE_MONTE,
  vasosDeBarro: EM_PE,
  caixoteAberto: EM_PE,
  fardoAmarrado: EM_PE,
  tapeteRedondo: DE_TAPETE,
  tapeteLiso: DE_TAPETE,
  tapeteRasgado: DE_TAPETE,
  peleDeAnimal: DE_LUZ_PROPRIA,
  lampiaoDeMesa: COMO_ESTA,
  garrafas: DE_MESA,
  cestaDePao: DE_MESA,
  papeisETinteiro: COMO_ESTA,
  pilhaDeLivros: COMO_ESTA,
  livroAberto: DE_MESA,
  mapaAberto: DE_MESA,
  ferramentasSoltas: COMO_ESTA,
  moedasEmPilha: DERIVADO,
  pedraDesabada: DE_LUZ_PROPRIA,
  teiaEsticada: DERIVADO,
  casuloDeTeia: DE_LUZ_PROPRIA,
  frascosDeRemedio: DE_MESA,
  bocaDeCaverna: DE_LUZ_PROPRIA,
  troncoComprido: EM_PE,
  camaDesfeita: DE_LUZ_PROPRIA,
  mesaVelha: DE_LUZ_PROPRIA,
  cadeiraTombada: DE_LUZ_PROPRIA,
  velasEmPunhado: DE_LUZ_PROPRIA,
  casticalDeTresVelas: DE_LUZ_PROPRIA,
  lareiraDeCima: DE_LUZ_PROPRIA,
  pilarComTampa: DERIVADO,
  muroQuebrado: DE_LUZ_PROPRIA,
  colunaTombada: DE_LUZ_PROPRIA,
  cercaDeViga: DERIVADO,
  guardaCorpoDeMadeira: DERIVADO,
  palicadaDeToras: DE_LUZ_PROPRIA,
  pierTorto: DE_LUZ_PROPRIA,
  posteDeTora: DE_LUZ_PROPRIA,
  cordaSolta: DE_LUZ_PROPRIA,
  cordaEsticada: DE_LUZ_PROPRIA,
  picaretaEPa: DE_LUZ_PROPRIA,
  vagoneteTombado: DE_LUZ_PROPRIA,
  sacoDeDormir: DE_LUZ_PROPRIA,
  fogueiraApagada: DE_LUZ_PROPRIA,
  barcoNaufragado: DE_LUZ_PROPRIA,
  mastroDeCima: DE_LUZ_PROPRIA,
  mesaDeAlquimia: DE_LUZ_PROPRIA,
  // A cena do crime (28/12/2026): só a fita, que sobe nas estacas, e a maleta têm volume. O resto é rente ou miúdo
  // demais para ganhar beirada: a tenda do marcador virava um bloco.
  fitaDeIsolamento: DERIVADO,
  marcadorDeProva: DE_LUZ_PROPRIA,
  contornoDeGiz: DE_LUZ_PROPRIA,
  capsulasNoChao: DE_LUZ_PROPRIA,
  pegadasNoChao: DE_LUZ_PROPRIA,
  maletaDePericia: DERIVADO,
  marcaDeArrasto: DE_LUZ_PROPRIA,
  manchaDeLuminol: DE_LUZ_PROPRIA,
  pistolaNoChao: DE_LUZ_PROPRIA,
  celularNoChao: DE_LUZ_PROPRIA,
  // O escritório e a delegacia (28/12/2026): tudo tem volume, menos os dois quadros, desenhados de frente. O de
  // investigação é rente à parede, então as duas vistas são iguais; o branco fica em pé no chão, com a sombra do pé.
  mesaDeEscritorio: DERIVADO,
  gaveteiroDeArquivo: DERIVADO,
  quadroDeInvestigacao: DERIVADO,
  mesaDeInterrogatorio: DERIVADO,
  quadroBranco: EM_PE,
  balcaoDeAtendimento: DERIVADO,
  bancoDeEspera: DERIVADO,
  armarioDeEvidencias: DERIVADO,
  porticoDetector: DERIVADO,
  bebedouro: DERIVADO,
  extintor: DERIVADO,
  celaModerna: DERIVADO,
  // O transporte e os aparelhos (28/12/2026): tudo em fatias, com a altura no próprio desenho.
  viaturaDePolicia: DE_MESA,
  ambulancia: DE_MESA,
  moto: DE_MESA,
  bicicleta: DE_MESA,
  onibus: DE_MESA,
  furgao: DE_MESA,
  caminhao: DE_MESA,
  carroBatido: DE_MESA,
  foodTruck: DE_MESA,
  televisao: DE_MESA,
  notebook: DE_MESA,
  telefoneDeMesa: DE_MESA,
  monitorComTeclado: DE_MESA,
  impressora: DE_MESA,
  copiadora: DE_MESA,
  cameraDeSeguranca: DE_MESA,
  caixaEletronico: DE_MESA,
  rackDeServidor: DE_MESA,
  painelDeMonitores: DE_MESA,
  balcaoComCaixa: DE_MESA,
  freezerHorizontal: DE_MESA,
  carrinhoDeCompras: DE_MESA,
  prateleiraDeLoja: DE_MESA,
  araraDeRoupas: DE_MESA,
  provador: DE_MESA,
  manequimDeLoja: DE_MESA,
  letreiroLuminoso: DE_MESA,
  mesaDeLanchonete: DE_MESA,
  maquinaDeCafe: DE_MESA,
  bancaDeJornal: DE_MESA,
  conteinerDeLixo: DE_MESA,
  posteDeRede: DE_LUZ_PROPRIA,
  faixaDePedestre: DE_LUZ_PROPRIA,
  parquimetro: DE_MESA,
  caixaDeCorreio: DE_MESA,
  fradinho: DE_MESA,
  bicicletario: DE_MESA,
  quiosqueDePraca: DE_MESA,
  placaDeRua: DE_MESA,
} as const satisfies Record<IdDaArteNova, PerfilDoTresQuartos>
