import type { Prop } from '../../types/map'
import { vistaDoMovel } from '../../lib/doMobilia/catalogo'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { ehMovelDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'

/*
 * QUANTO O DESENHO SOBE NA VISTA 3/4 (28/12/2026, o selo no meio da frente da geladeira). Na 3/4 a peça fica em pé e passa
 * da pegada para cima; o tampo (`alturaDoTampo.ts`) é só onde as coisas pousam, e a geladeira e a estátua vão bem além dele.
 *
 * É medida do desenho, com o topo dele contra o da vista de cima (`desenhoDasPecas.ts`), em px de mundo, no tamanho de
 * fábrica da versão (a fileira de três racks tem o dela), em casa de 50 px; `topoDoObjeto.test.ts` confere cada peça e cada
 * versão. Um número = o mesmo em qualquer giro; quatro = a 0, 90, 180 e 270 graus. A versão que sobe outro tanto tem a
 * linha dela (`tipo/versão`). Fora das tabelas (e de lado, que já se desenha em pé), o desenho não passa do de cima.
 */

type Subida = number | readonly [number, number, number, number]
type Tabela = Readonly<Record<string, Subida | undefined>>

/** A altura é a mesma em qualquer tamanho do objeto. */
const SOBE: Tabela = {
  barril: 28, caixa: 25, bau: 28, catre: [30, 33, 16, 33], mesa: 22, cadeira: [31, 31, 13, 31], cerca: 36, 'cerca/estacas': 41, armario: [76, 76, 62, 76],
  aparador: 32, fogueira: 6, mesaQuadrada: 25, mesaRedonda: 25, vaso: 23, 'poco/comManivela': 4, carroca: [12, 0, 12, 22], 'carroca/comFeno': [13, 0, 12, 26],
  sebe: 28, jardineira: 18, arcoDoPortao: 48, placaDeSeta: 37, fogao: [57, 38, 38, 54], geladeira: 75, pia: 38, balcao: 30, pratos: 28,
  privada: [40, 40, 21, 40], sofa: [42, 38, 28, 38], poltrona: [45, 45, 31, 45], lareira: [55, 45, 34, 45], 'lareira/salao': [65, 63, 40, 63], balde: 21,
  cova: 4, caixao: 21, caixaoAberto: 21, pilar: 83, altar: 34, estanteDeLivros: 79, bancoDePraca: 32, guardaRoupa: 85, fornoDePao: [46, 16, 19, 16],
  prateleiraDeDeposito: 73, estatua: 60, mausoleu: [84, 63, 56, 63], bancaDeFrutas: [42, 43, 29, 43], toldoListrado: 72, bancadaDeFerramentas: 34, cocho: 24,
  escrivaninha: 30, criadoMudo: 25, camaDeCasal: [46, 45, 23, 45], berco: 42, banqueta: 11, biombo: 60, piano: [51, 51, 22, 51], candelabroDeChao: 67,
  banheira: 23, tinaDeMadeira: 22, lavatorioComJarro: 46, prateleiraDePotes: 64, mesaDeCorte: 40, ganchoComCarne: 65, barrisDeitados: 32, cestoDeVime: 16,
  cofre: 40, varalDeRoupa: [67, 63, 53, 63], muroBaixoDePedra: 20, tocoDeArvore: 9, cercaDeFerro: 54, velasEOferendas: 16, arvoreSeca: 70,
  rolosDeTecido: [36, 19, 5, 33], barrilDePeixe: 27, galinheiro: [27, 44, 14, 15], colmeia: 29, tocoComMachado: 6, barrilQuebrado: 18, caixaQuebrada: 15,
  armaduraEnferrujada: 3, mesaDeJogo: 17, balanco: [52, 67, 52, 67], mesaDeSinuca: 23, bote: 11, redeDePesca: [42, 52, 35, 52], caixoteDePeixe: 9,
  potroDeTortura: 24, cadeiraDeInterrogatorio: [49, 47, 22, 47], mesaDeInstrumentos: 28, estanteDePocoes: 80, bolaDeCristal: [27, 27, 46, 27],
  tochaDeParede: 5, tronoReal: [86, 86, 40, 86], 'tronoReal/gelo': [95, 94, 45, 94], 'tronoReal/obsidiana': [95, 94, 45, 94], camaDeDossel: 91,
  lustreDeVelas: 85, 'lustreDeVelas/apagado': 74, 'lustreDeVelas/caido': 5, mesaDeBanquete: 22, bancosDeCapela: [25, 30, 16, 30], mesaDeGuerra: 20,
  poleiroDeFalcao: 38, aljavasEFlechas: [23, 24, 4, 4], arieteComTeto: [62, 56, 61, 36], escadaDeCerco: 7, sacosDeAreia: 24, barreiraDeConcreto: 21,
  cancelaListrada: 28, 'cancelaListrada/erguida': [80, 60, 80, 20], 'cancelaListrada/deTrem': [63, 44, 63, 25],
  'cancelaListrada/deTremErguida': [80, 61, 80, 20], beliche: 56, armarioDeFerro: 60, radioDeCampanha: [69, 44, 37, 38], holofote: 43, redeDeCamuflagem: 40,
  mastroComBandeira: 100,
  mesaDeNavegacao: 27, pratoDeCarne: 28, lanternaDePedra: 47, balcaoDeTaverna: 26, mesaDeQuedaDeBraco: [21, 8, 21, 8], varalDeBandeirinhas: [97, 88, 80, 88],
  varalDeLanternas: [97, 88, 82, 88], mastroDeFitas: 60, caixaDeFogosDeArtificio: [16, 19, 16, 5], barracaDeJogosDaFeira: [73, 71, 20, 71],
  barracaDeEspetinho: [70, 70, 42, 70], churrasqueira: 49, tambores: [37, 37, 21, 29], redeDeDormir: 48, guardaSolComEspreguicadeira: [66, 66, 40, 40],
  toalhaDePiquenique: 10, xadrezDeJardim: 7, bolicheDeGrama: 10, gangorra: [43, 5, 43, 36], escorregador: [52, 20, 51, 0], aquario: 44,
  ofuro: [27, 28, 12, 28], telescopio: [44, 20, 18, 47], globoTerrestre: 24, pebolim: 26, licaDeJusta: 36, posteDeAmarrarCavalos: 34,
  relogioDeSol: [31, 30, 43, 30], sinoNoSuporte: [47, 64, 66, 64], tearDePedal: [35, 53, 13, 53], lagarDeUva: [28, 36, 11, 36], moDePedra: 13,
  liteira: [15, 41, 15, 41], farol: 117, coreto: 74, guindasteDePorto: [63, 63, 63, 96], quiosque: 52, rodaDagua: [42, 32, 53, 25], pombal: 107,
  baiaDeCavalo: [72, 93, 41, 93], siloDeGraos: 152, chiqueiroCercado: [33, 27, 21, 18], vasoSanitarioModerno: [29, 29, 15, 29], bide: 14, boxDeChuveiro: 71,
  banheiraModerna: 17, gabineteDeBanheiro: [63, 58, 29, 58], armarioDeBanheiro: 68, toalheiro: [61, 60, 40, 60], cestoDeRoupa: 27, prateleiraDeFrascos: 74,
  lixeiraDePedal: 20, mesaDeAutopsia: 22, macaComLencol: 25, camaraFrigorifica: 74, esterilizador: 32, luminariaArticulada: 47, bandejaDeInstrumentos: 26,
  mesaDeLaboratorio: 23, panelasEBacias: 9, cadeiraGiratoria: [32, 32, 12, 32], maquinaDeEscrever: 34, elevadorAntigo: 95, altarRedondo: 32,
  lajeDeSacrificio: 24, tumuloDePedra: 33, carroAntigo: [37, 42, 37, 20], prateleiraDeToalhas: 62, cadeiraDeEspaldarAlto: [56, 55, 35, 55], centroDeMesa: 42,
  cadeiraDeFerro: [35, 35, 16, 35], mesaDeFerro: 25, catreDeFerro: 21, baldeDeDejetos: 14, bancoDePedra: 20, mesaDoCarcereiro: 24, jaulaDeChao: 26,
  bauDeFerro: 20, tabuaDePregos: 16, cepoDoCarrasco: 16, gradeDeCorredor: 70, corpoAmortalhado: 7, pertencesConfiscados: 3, pilarComBraseiro: 69,
  lanternaGradeada: 5, sarcofagoEntreaberto: 36, sarcofagoDeBronze: 34, caixaoDeFerro: 21, colunaLisa: 84, pilastraQuadrada: [92, 88, 64, 89],
  estradoEmMeiaLua: 10, sarcofagoDeCristais: 28, relicarioDeCristal: 18, pedestalComCristal: [28, 27, 4, 5], arandelaDeCristal: 4,
  muroEmRuina: [13, 13, 2, 0], pedestalEntalhado: 13, colunaComGlifos: 25, estelaMaia: 37, cabanaDeLajes: 38, topoDoTemplo: 14,
  ponteSobrePilares: [11, 24, 16, 24], catreDesarrumado: [30, 33, 7, 17], mesaDeCaixote: 23, cadeiraRemendada: [31, 31, 13, 22], bancoCorrido: 15,
  cortinaDePassagem: 47, vasoComPiaDeAco: [34, 34, 15, 34], mesinhaDeCela: [25, 23, 12, 24], mesaDePatio: 24, chuveiroColetivo: [68, 55, 44, 55],
  armarioDeVestiario: 62, cadeiraDePlastico: [29, 29, 14, 29], maquinaDeLavar: 50, cercaDeAlambrado: 60, arquibancadaDePedra: 14,
  balaustradaDeCamarote: [14, 22, 27, 22], pocoDeSangue: 12, velaNoPires: 10, salamandra: [48, 24, 17, 24], camaDeTrapos: 6, 'escadaDeMao/deitada': 2,
  carrinhoDeMina: 20, escoraDeMina: 58, pilhaDeMinerio: 8, saidaDeEsgoto: [63, 60, 23, 60], comporta: 44, bancoDeTronco: 18, 'iglu/emRuina': 6,
  treno: [9, 24, 20, 24], 'treno/pequeno': 5, 'engrenagem/par': 5, 'engrenagem/catraca': 7, posteDeLuzModerno: [178, 124, 178, 175],
  'posteDeLuzModerno/duplo': 178, hidrante: 19, placaDeTransito: 66, lixeiraDeRua: 27, 'lixeiraDeRua/conteiner': 39, 'lixeiraDeRua/cacamba': 36,
  pontoDeOnibus: 92, respiroBlindado: 8, 'respiroBlindado/persiana': [5, 13, 0, 13], bussolaDeEsfera: 6, 'garrafas/deitada': 4, 'garrafas/quebrada': 4,
  cestaDePao: 7, livroAberto: 3, mapaAberto: 6, 'moedasEmPilha/jogo': 8, frascosDeRemedio: 7, 'velasEmPunhado/apagadas': 0, 'casticalDeTresVelas/tombado': 0,
  'lareiraDeCima/apagada': 0, 'lareiraDeCima/ruina': 0, pilarComTampa: 74, cercaDeViga: 27, 'cercaDeViga/caida': [26, 21, 28, 8], guardaCorpoDeMadeira: 38,
  'guardaCorpoDeMadeira/deNavio': 42, posteDeTora: 38, 'posteDeTora/par': 40, fitaDeIsolamento: 23, maletaDePericia: 6, 'extintor/usado': 0,
  // A doca seca da Marinha (31/12/2026): as outras peças dela crescem com o objeto e ficam na tabela de baixo.
  docaSeca: [5, 5, 4, 14],
}

/** A altura cresce com o objeto: aqui, a do tamanho de fábrica. */
const SOBE_COM_O_TAMANHO: Tabela = {
  'barril/tombado': 25, 'bau/comTesouro': [65, 47, 18, 47], 'bau/vazio': [65, 47, 18, 47], lampiao: 113, 'lampiao/posteDeRua': [119, 113, 121, 127], 'lampiao/posteApagado': [70, 68, 72, 77],
  'lampiao/posteAGas': 155, poco: 7, 'poco/comTelhado': 10, fornalha: [70, 41, 34, 56], caldeirao: 15, pedraDeAmolar: 31, suporteDeArmas: [73, 49, 89, 43],
  antenaParabolica: [57, 50, 37, 54], tonelDeAdega: [85, 61, 73, 61], anforasDeBarro: [21, 22, 0, 16], placaDeLoja: [79, 64, 74, 64], balancaDeMercador: 37,
  tendaDeAdivinha: 47, gaiolaComAves: [35, 23, 22, 34], braseiro: 36, blocoDeInscricoesAzul: 91, blocoDeInscricoesVermelho: 91, blocoDeInscricoesDourado: 91,
  damaDeFerro: 52, troncoDePrisioneiro: 61, gaiolaSuspensa: [77, 93, 67, 74], pedestalComLivro: [32, 37, 70, 36], tochaDePe: 58, tenda: [44, 12, 44, 12],
  torreDePedra: 134, torreDeVigia: 105, gerador: [28, 21, 17, 0], laranjeiraEmCanteiro: 52, portaoComGradeLevadica: 136, torreDeCerco: [132, 151, 162, 151],
  estatuaEquestre: [76, 54, 77, 86], obelisco: 123, forcaComCadafalso: [109, 115, 116, 102], torreDoSino: 159, guarita: 63, bunkerDeConcreto: 24,
  conteiner: 77, tendaMilitar: [62, 71, 39, 71], caixaDAguaElevada: 109, torreDeRadio: 162, tanqueDeCombustivel: 43, posteComRelogio: 91, carrossel: 41,
  tendaDeCirco: 32, casaNaArvore: [114, 113, 63, 81], pergolaComTrepadeira: 69, portalTorii: [89, 104, 89, 104], portaPapel: 19, colunaQuebrada: 21,
  torreDoDragao: [101, 112, 149, 112], montanhaGrande: 10, 'jaulaDeChao/aberta': [26, 37, 65, 26], braseiroComFerros: 11, fossoDeBrasas: 8, rodaDeTortura: 32,
  globoDeLuzRubra: 14, braseiroDeChamaFria: 30, leitoHospitalar: [35, 35, 57, 35], mesaComComputador: [37, 39, 56, 33], escadaDeMao: [55, 55, 0, 55],
  correntePendurada: [78, 75, 64, 68], portaoDeJaula: [58, 57, 18, 45], 'portaoDeJaula/aberto': [58, 57, 50, 45], cano: [5, 18, 5, 18],
  'cano/cotovelo': [5, 18, 18, 5], 'cano/juncaoEmT': [5, 18, 18, 18], 'cano/comValvula': 26, bonecoDeNeve: 28, 'bonecoDeNeve/derretendo': 9, iglu: 10,
  caldeiraAVapor: [22, 36, 22, 20], esferaArmilar: 25, semaforo: 97, carroModerno: [32, 17, 32, 13], 'carroModerno/ambulancia': [57, 60, 57, 16],
  coneDeTransito: [14, 1, 14, 1], 'coneDeTransito/cavalete': 28, 'coneDeTransito/barril': 27, esfinge: [39, 43, 9, 43],
  barracaDeEspeciarias: [73, 72, 37, 72], fungosPequenos: 9, fungosGrandes: [3, 16, 12, 16], tubulao: [77, 115, 77, 115],
  'tubulao/cotovelo': [77, 115, 125, 67], 'tubulao/juncaoEmT': [77, 115, 125, 115], 'tubulao/valvulao': [83, 115, 83, 115], 'tubulao/boca': [77, 115, 77, 32],
  tubulaoVertical: 136, feixeDeCanos: 10, 'feixeDeCanos/cotovelo': [10, 7, 15, 0], chamineIndustrial: [120, 120, 133, 120], 'chamineIndustrial/tijolo': 133,
  'chamineIndustrial/apagada': [120, 124, 133, 120], caldeiraColossal: [120, 67, 54, 101], tamborQuimico: 43, 'tamborQuimico/aberto': 45,
  'tamborQuimico/tombado': 22, vigaTrelicada: [22, 8, 22, 7], 'vigaTrelicada/comPassarela': [22, 10, 22, 8], guardaCorpoDeAco: 36,
  'guardaCorpoDeAco/canto': [34, 33, 110, 0], 'guardaCorpoDeAco/quebrado': 41, 'respiroBlindado/soltandoGas': 24, guindasteDeTorre: [126, 125, 117, 110],
  canhaoDeCasamata: [54, 14, 54, 46], 'canhaoDeCasamata/recolhido': [54, 14, 54, 0], canhaoDeMuralha: [26, 0, 26, 41],
  'canhaoDeMuralha/recuado': [34, 19, 32, 16], torretaEmDomo: [4, 5, 4, 22], torreaoComCanhao: [93, 93, 93, 120], 'torreaoComCanhao/ameias': 93,
  parapeitoComAmeias: [43, 24, 31, 22], 'parapeitoComAmeias/canto': [17, 3, 15, 5], bombaDePistao: [53, 52, 60, 79], 'bombaDePistao/parada': [53, 72, 60, 59],
  cadinhoDeFundicao: 52, colunaDeDescarga: 56, cubaDeComposto: 44, destiladorIndustrial: [55, 36, 33, 32], dinamoGigante: [147, 110, 139, 104],
  'dinamoGigante/parado': 113, 'dinamoGigante/queimado': 113, rodaDeEmpurrar: 22, 'rodaDeEmpurrar/partida': [22, 22, 0, 22],
  canhaoAntiaereo: [56, 18, 56, 91], 'canhaoAntiaereo/quadruplo': [67, 18, 67, 91], canhaoDeJato: 30, canhaoLongo: [106, 13, 104, 101],
  'canhaoLongo/quebrado': [82, 13, 80, 13], canhaoOrgao: 26, 'cupulaBlindada/comMastro': 59, morteiroDeCerco: 49,
  'morteiroDeCerco/carregado': [49, 37, 49, 51], mastroDeSinais: 76, tanqueDeVidro: 116, garrafas: 7, 'mapaAberto/enrolado': 7, moedasEmPilha: 7,
  velasEmPunhado: 8, 'velasEmPunhado/doze': 11, casticalDeTresVelas: 9, lareiraDeCima: [0, 0, 14, 0], 'lareiraDeCima/comChamine': [0, 0, 17, 0],
  'muroQuebrado/emL': [0, 0, 59, 0], 'muroQuebrado/emT': [0, 0, 59, 0], 'muroQuebrado/emU': [0, 0, 59, 0], 'guardaCorpoDeMadeira/canto': [38, 30, 107, 0],
  'mesaDeAlquimia/emUso': [5, 7, 14, 0], 'maletaDePericia/fechada': 6, mesaDeEscritorio: 25, gaveteiroDeArquivo: 43,
  'gaveteiroDeArquivo/arrombado': [43, 28, 38, 28], mesaDeInterrogatorio: 25,
  balcaoDeAtendimento: [25, 55, 55, 55], 'balcaoDeAtendimento/aberto': 34, 'balcaoDeAtendimento/fechado': [25, 55, 61, 55], bancoDeEspera: 28,
  armarioDeEvidencias: 62, porticoDetector: 71, bebedouro: 48, 'bebedouro/deInox': 31,
  'bebedouro/vazio': 31, extintor: 29, 'extintor/caido': [4, 4, 8, 1],
  viaturaDePolicia: [33, 23, 33, 20], 'viaturaDePolicia/suv': [47, 45, 46, 23], ambulancia: [61, 71, 60, 21], 'ambulancia/portasAbertas': [63, 46, 63, 21],
  moto: [46, 26, 45, 30], 'moto/entrega': [48, 50, 47, 30], 'moto/tombada': 5, bicicleta: [40, 27, 40, 26], 'bicicleta/comCesta': [40, 27, 40, 37],
  'bicicleta/tombada': 2, onibus: [73, 81, 72, 59], furgao: [59, 66, 58, 22], 'furgao/portasAbertas': [61, 48, 61, 22], caminhao: [81, 83, 81, 44],
  'caminhao/carroceriaAberta': [53, 36, 52, 44], 'caminhao/comCarga': [53, 40, 52, 44], carroBatido: [26, 23, 25, 18], foodTruck: [69, 74, 47, 35],
  'foodTruck/fechado': [66, 74, 65, 35], televisao: [41, 41, 14, 41], 'televisao/deTubo': [48, 45, 14, 45], notebook: [20, 18, 1, 18], 'notebook/fechado': 3,
  telefoneDeMesa: [9, 7, 8, 4], 'telefoneDeMesa/deDisco': [14, 12, 7, 12], monitorComTeclado: [30, 30, 0, 30], impressora: [22, 15, 3, 15],
  copiadora: [40, 37, 33, 37], 'copiadora/copiando': [61, 52, 33, 58], cameraDeSeguranca: [11, 6, 9, 4], 'cameraDeSeguranca/domo': 3,
  caixaEletronico: [65, 65, 36, 65], 'caixaEletronico/arrombado': [66, 62, 23, 59], rackDeServidor: [69, 68, 50, 68], 'rackDeServidor/aberto': [69, 67, 65, 66],
  painelDeMonitores: [61, 64, 30, 64],
  balcaoComCaixa: 40, freezerHorizontal: 36, carrinhoDeCompras: 43, 'carrinhoDeCompras/tombado': 14, prateleiraDeLoja: [57, 54, 46, 51],
  'prateleiraDeLoja/revirada': [56, 51, 23, 51], araraDeRoupas: 52, provador: 59, manequimDeLoja: 43, 'manequimDeLoja/tombado': 4, letreiroLuminoso: 30,
  mesaDeLanchonete: 46, maquinaDeCafe: [25, 22, 17, 22], bancaDeJornal: [64, 47, 29, 47], 'bancaDeJornal/fechada': [64, 56, 50, 56],
  conteinerDeLixo: 35, 'conteinerDeLixo/tombado': [43, 30, 9, 25], parquimetro: 42, caixaDeCorreio: 38, fradinho: 30, bicicletario: 34,
  'bicicletario/comBicicletas': [28, 42, 28, 23], quiosqueDePraca: 57, 'quiosqueDePraca/flores': [44, 37, 29, 37], 'quiosqueDePraca/fechado': 46,
  placaDeRua: 40, 'placaDeRua/naParede': 23,
  microOndas: 13, camaBox: 29, 'camaBox/bauAberto': [45, 69, 12, 69], ventiladorDePe: 49, 'ventiladorDePe/tombado': [9, 13, 8, 5], arCondicionado: 41,
  'arCondicionado/deJanela': 43, 'arCondicionado/condensadora': 31, luminariaDeChao: 55, 'luminariaDeChao/arco': [54, 43, 53, 41], estanteModerna: 67, 'estanteModerna/comPlantas': 75,
  'estanteModerna/revirada': [66, 66, 36, 66], mesaDeCentroDeVidro: 21, sofaModerno: 35, 'sofaModerno/comManta': 39,
  poltronaReclinavel: [46, 41, 29, 41], 'poltronaReclinavel/reclinada': 31, suporteDeSoro: 57, 'suporteDeSoro/tombado': [14, 18, 14, 0],
  monitorCardiaco: [57, 58, 38, 58], cadeiraDeRodas: [47, 41, 16, 41], 'cadeiraDeRodas/comManta': [47, 47, 20, 47],
  'cadeiraDeRodas/comSoro': [59, 47, 41, 62], biomboHospitalar: 60, armarioDeRemedios: 65, carrinhoDeEmergencia: 48,
  'carrinhoDeEmergencia/comDesfibrilador': 52, mesaDeCirurgia: [73, 39, 53, 68], 'mesaDeCirurgia/coberta': [39, 41, 39, 42], 'mesaDeCirurgia/usada': 39,
  cilindroDeOxigenio: 53, 'cilindroDeOxigenio/noCarrinho': 63, 'cilindroDeOxigenio/caido': [9, 14, 8, 4], lixeiraHospitalar: 33,
  'lixeiraHospitalar/perfurocortante': 18, 'lixeiraHospitalar/tombada': [16, 17, 13, 1],
  microscopio: [29, 33, 37, 33], 'microscopio/coberto': 24, centrifuga: 17, 'centrifuga/aberta': [39, 27, 15, 27], capelaDeExaustao: [75, 71, 45, 71],
  estanteDeReagentes: 59, 'estanteDeReagentes/revirada': [58, 57, 35, 57], geladeiraDeAmostras: 67, mesaDeLuz: 32, armarioDeInflamaveis: 55,
  lavaOlhos: 38, 'lavaOlhos/comChuveiro': [76, 74, 55, 75], 'lavaOlhos/naParede': [66, 64, 40, 64], andaime: 70, 'andaime/desmontado': 4,
  betoneira: [43, 39, 42, 30], 'betoneira/despejando': [49, 18, 44, 28], cacambaDeEntulho: 44, 'cacambaDeEntulho/coberta': [52, 46, 52, 46],
  tapume: 72, 'tapume/metalico': [70, 75, 70, 75], 'tapume/derrubado': 0, pilhaDeTijolos: 24, 'pilhaDeTijolos/soltos': 0, 'pilhaDeTijolos/blocos': 31, sacosDeCimento: 20,
  'sacosDeCimento/umSaco': 0, 'sacosDeCimento/rasgado': 0, cavaleteDeObra: [49, 48, 41, 48], 'cavaleteDeObra/tombado': [9, 4, 4, 4],
  bancadaDeRadio: [37, 36, 24, 36], radioDeMesa: [15, 13, 13, 12], gravadorDeRolo: [10, 11, 9, 11], telegrafo: [6, 7, 5, 10], microfoneDeMesa: [15, 13, 12, 13],
  foneDeOuvido: [12, 12, 7, 12], telefoneConcha: [11, 10, 8, 10], cornetaDeSom: [26, 27, 25, 27], 'cornetaDeSom/naParede': [47, 47, 39, 47],
  consoleDeControle: [43, 41, 26, 41], antenaGiratoria: [35, 37, 34, 25], 'antenaGiratoria/enferrujada': [18, 25, 25, 25], torreDeHastes: 84,
  mesaDeMapas: 29, estanteDeRolos: [53, 51, 51, 48], 'estanteDeRolos/revirada': [53, 51, 21, 48], bauDeViagem: [20, 19, 21, 19],
  'bauDeViagem/aberto': [27, 25, 15, 25], 'bauDeViagem/comMaletas': [28, 25, 24, 25], luminariaDeLatao: [16, 14, 12, 14],
  'luminariaDeLatao/deBraco': [22, 16, 12, 19], 'luminariaDeLatao/tombada': [3, 5, 5, 5], lustreDeLanternas: 65, 'lustreDeLanternas/caido': 2,
  lanternaDeLatao: [57, 50, 46, 50], 'lanternaDeLatao/pendurada': 55, feixeDeCabos: 56, 'feixeDeCabos/comCanos': [66, 60, 56, 60], 'feixeDeCabos/partido': [5, 4, 3, 4],
  // A mina e a caverna (29/12/2026).
  'escoraDeMina/dupla': [58, 50, 58, 50],
  veioDeMinerio: [5, 5, 5, 4], 'veioDeMinerio/cristal': [22, 17, 15, 10], guinchoDeMina: [45, 18, 44, 36],
  'guinchoDeMina/roldana': [35, 9, 34, 7], elevadorDeMina: [63, 63, 62, 63], britador: [19, 17, 18, 16],
  barrilDePolvora: 23, 'barrilDePolvora/trio': 17, 'barrilDePolvora/estourado': 0,
  'barrilDePolvora/tombado': [16, 10, 9, 16], 'barrilDePolvora/aberto': [25, 25, 18, 18], dinamite: [7, 4, 6, 6], 'dinamite/caixa': [12, 15, 11, 12],
  'dinamite/comPavio': [0, 6, 4, 0], detonador: [19, 29, 16, 29], 'detonador/apertado': [5, 16, 5, 16], lampiaoDeMineiro: [13, 12, 13, 12],
  'lampiaoDeMineiro/pendurado': [55, 43, 44, 43], capaceteDeMineiro: [7, 3, 12, 3], 'capaceteDeMineiro/comLampiao': [7, 0, 9, 0],
  'capaceteDeMineiro/comPicareta': [5, 0, 5, 2], caixoteDeFerramentas: [10, 21, 12, 21], 'caixoteDeFerramentas/fechado': [13, 13, 15, 13],
  'caixoteDeFerramentas/tombado': [21, 19, 17, 0], placaDePerigo: [12, 11, 11, 11], plataformaDeMadeira: [52, 53, 24, 53],
  'plataformaDeMadeira/semEscada': [52, 53, 52, 53], colunaDeCaverna: [64, 62, 64, 68], 'colunaDeCaverna/fina': [55, 58, 58, 59],
  'colunaDeCaverna/partida': [7, 12, 0, 0], cristaisQueBrilham: [21, 20, 9, 24], cogumeloGigante: [34, 31, 24, 28], 'cogumeloGigante/cortado': [0, 5, 4, 6],
  cogumelosQueBrilham: [8, 4, 0, 7], arcoNatural: [40, 45, 39, 42], 'arcoNatural/partido': [36, 46, 37, 32], portaoDeRocha: [34, 35, 33, 35],
  mochilaDeCouro: [12, 12, 7, 12], 'mochilaDeCouro/aberta': [9, 11, 7, 11], 'mochilaDeCouro/pequena': [0, 4, 7, 0], 'mochilaDeCouro/revirada': [9, 10, 0, 6],
  // A casa de máquinas, os canos e as engrenagens (29/12/2026, o céu steampunk).
  caldeiraDeFornalha: [35, 41, 34, 59], motorAVapor: [31, 7, 6, 27], turbinaAVapor: 19, geradorDeCobre: 15, compressorDeAr: 27, prensaAVapor: 43,
  pistoesEmFila: [30, 29, 11, 29], tanqueDeVapor: 37, 'tanqueDeVapor/emPe': [54, 53, 66, 53], torreDeResfriamento: [44, 60, 38, 66],
  'torreDeResfriamento/quebrada': [44, 60, 50, 66], condensador: 26, mesaDeComando: 38, telegrafoDeOrdens: 51, bobinaDeCobre: 28, paraRaios: 59,
  'paraRaios/torto': [23, 0, 0, 25], holofoteGiratorio: 28, 'holofoteGiratorio/quebrado': 32, guindasteDeCorrente: [19, 46, 18, 40],
  'guindasteDeCorrente/quebrado': [3, 21, 2, 0], bancadaDeInventor: 39, elevadorDeGrade: [38, 54, 38, 54], 'elevadorDeGrade/caido': 43, canoGrosso: 30,
  'canoGrosso/comValvula': 34, 'canoGrosso/comRegistro': 35, 'canoGrosso/juntaVazando': 34, 'respiroBlindado/soltandoVapor': 10, 'bombaDePistao/vazando': [53, 72, 60, 59], 'chamineIndustrial/deLatao': 78, 'cano/cruz': 18,
  'cano/comRegistro': [7, 18, 18, 18], 'cano/juntaVazando': [8, 18, 8, 18], 'engrenagem/pequena': 7, 'engrenagem/grande': 5, 'engrenagem/gigante': 7,
  // Os dirigíveis, a torre de atracar e as peças avulsas deles (30/12/2026).
  dirigivelDeGomos: [68, 75, 35, 29], dirigivelPequeno: [27, 18, 27, 24], dirigivelDeCarga: [59, 63, 59, 61], dirigivelDeGuerra: [62, 34, 62, 17],
  balaoDeCesto: [35, 23, 34, 54], planadorAVapor: [15, 2, 15, 21], torreDeAtracar: [30, 30, 30, 51], 'torreDeAtracar/dePedra': [28, 28, 28, 51],
  'dirigivelDeGomos/destruido': [24, 57, 24, 43], 'dirigivelPequeno/destruido': [46, 40, 27, 24], 'dirigivelDeCarga/destruido': [24, 63, 39, 47],
  'dirigivelDeGuerra/destruido': [8, 68, 45, 29], 'balaoDeCesto/destruido': [3, 30, 3, 3], 'planadorAVapor/destruido': [3, 36, 25, 27],
  motorDeAeronave: [15, 20, 21, 19], 'motorDeAeronave/avariado': [6, 20, 6, 0], ancoraDeCeu: [0, 0, 4, 12], sacosDeLastro: [8, 7, 3, 3],
  // As bases no céu (30/12/2026).
  cupulaDeCobre: 4, predioRedondo: [7, 7, 18, 7], campanario: 48, 'campanario/coberta': 67, balaoDeSustentacao: [21, 32, 21, 32], escadaEmCaracol: 31, jardimSuspenso: 18,
  // A base de transmissão por fora (30/12/2026).
  torreFarol: 52, torreaoComFaixa: 64, guaritaDePedra: 46, antenaMastro: [51, 54, 70, 57], 'antenaMastro/comHastes': [26, 54, 70, 57], 'antenaMastro/comPratos': [20, 54, 70, 57],
  'antenaMastro/torta': [38, 2, 70, 80], geradorDeFora: [32, 27, 22, 32], caixaDeForca: 31, posteComCorrente: [23, 27, 22, 27], posteDeAltoFalantes: 54,
  'posteDeAltoFalantes/dois': [42, 54, 42, 54], 'posteDeAltoFalantes/torto': [34, 52, 44, 57], holofoteDeVigia: [20, 20, 26, 20], 'holofoteDeVigia/quebrado': [20, 26, 30, 22],
  heliceDeVento: [58, 38, 27, 53], 'heliceDeVento/seisPas': 56, 'heliceDeVento/quebrada': [58, 0, 0, 53], portaoDaBase: [52, 57, 48, 57], muretaDaBase: [17, 22, 17, 22],
  'muretaDaBase/comPilares': 30, trepadeiraDeParede: [6, 4, 0, 1], 'canosDeParede/comCurva': [4, 2, 5, 2], 'antenaGiratoria/colossal': [59, 62, 58, 40],
  'sacosDeAreia/emCurva': [22, 15, 4, 14], 'sacosDeAreia/pilhaAlta': [17, 12, 17, 15],
  // O vulcão (30/12/2026).
  geiserDeVapor: [0, 0, 8, 0], colunaDeBasalto: [38, 17, 21, 17], 'colunaDeBasalto/emDegraus': [15, 4, 14, 23], 'colunaDeBasalto/tombada': [8, 7, 11, 12],
  altarDeLava: [18, 15, 18, 15], forjaDeLava: [42, 17, 4, 23], estatuaDePedraNegra: [31, 33, 28, 33], 'estatuaDePedraNegra/partida': [0, 9, 0, 7],
  casaNaCinza: [26, 37, 35, 30], 'casaNaCinza/queimada': [13, 13, 11, 8], 'casaNaCinza/soAsVigas': [9, 15, 9, 4],
  banheiroQuimico: [79, 74, 73, 79], 'banheiroQuimico/aberto': [79, 74, 60, 79], 'banheiroQuimico/tombado': [44, 28, 44, 40],
  // Os pontos turísticos (30/12/2026): as peças novas e as versões novas de quatro de antes.
  montanhaRussa: [0, 2, 6, 0], barcoQueBalanca: [51, 34, 50, 4], 'barcoQueBalanca/listrado': [51, 23, 50, 0], 'barcoQueBalanca/gasto': [51, 8, 50, 30],
  carrinhoDeDoces: [23, 21, 22, 12], 'carrinhoDeDoces/pipoca': [29, 24, 10, 12], 'carrinhoDeDoces/sorvete': [34, 11, 34, 32],
  bilheteria: [43, 41, 26, 41], 'bilheteria/pedra': [50, 49, 33, 49], portalDoPasseio: [54, 61, 54, 62], jaulaDoCirco: [32, 34, 31, 34], fonteDancante: 4, poltronasDeTeatro: [14, 22, 26, 22],
  'barracaDeJogosDaFeira/tiroAoAlvo': [36, 32, 12, 33], 'barracaDeJogosDaFeira/argolas': [36, 32, 12, 33], 'barracaDeJogosDaFeira/pescaria': [36, 32, 12, 33],
  'coreto/grande': [23, 23, 9, 23], 'coreto/deFerro': [35, 35, 22, 35], 'carrossel/grande': 0, 'carrossel/doisAndares': 0, 'carrossel/enferrujado': [0, 37, 38, 21],
  // O dieselpunk (31/12/2026): as dezesseis peças novas e as versões novas das de antes.
  chamineDeFabrica: 33, 'chamineDeFabrica/baixa': [25, 24, 24, 24], 'chamineDeFabrica/alta': [52, 53, 51, 53], 'chamineDeFabrica/quebrada': [22, 38, 21, 17],
  turbogerador: [29, 13, 28, 16], motorADiesel: [24, 16, 20, 21], esteiraDeCarga: [26, 29, 25, 29], prensaHidraulica: [50, 31, 3, 31],
  'prensaHidraulica/travada': [50, 31, 8, 31], fornoDeFundicao: [36, 38, 27, 11], ponteRolante: [55, 67, 54, 67], letreiroDeco: [18, 10, 17, 10],
  sirene: [12, 12, 7, 12], relogioDePonto: [11, 10, 10, 10], 'relogioDePonto/parado': [11, 10, 11, 10], bombaDePetroleo: [14, 20, 14, 35],
  'bombaDePetroleo/parada': [16, 20, 24, 38], bombaDeGasolina: [31, 20, 30, 20], caminhaoAntigo: [37, 41, 36, 13], 'caminhaoAntigo/deCarga': [18, 22, 21, 13],
  'caminhaoAntigo/deTanque': [36, 44, 35, 13], 'caminhaoAntigo/queimado': [18, 21, 18, 13], meiaLagarta: [16, 27, 16, 13], 'meiaLagarta/deLona': [36, 45, 36, 13],
  tanqueDeGuerra: [8, 13, 8, 34], 'tanqueDeGuerra/deDoisCanhoes': [9, 13, 9, 34], 'tanqueDeGuerra/queimado': [8, 13, 37, 15], aviaoAHelice: [21, 42, 21, 0],
  'aviaoAHelice/caido': [21, 42, 48, 0], 'torreDeResfriamento/deConcreto': [27, 26, 26, 26], 'torreDeResfriamento/rachada': [27, 26, 38, 26],
  'tanqueDeCombustivel/rebitado': [17, 17, 17, 11], 'tanqueDeCombustivel/estourado': [17, 17, 17, 11], 'siloDeGraos/deAco': [45, 44, 37, 44],
  'siloDeGraos/bateria': [30, 63, 17, 63], 'canoGrosso/vazandoOleo': [29, 30, 28, 30], 'mesaDeComando/deUsina': [30, 26, 21, 26],
  'elevadorDeGrade/deCarga': [44, 43, 43, 43], 'holofoteDeVigia/deBusca': [13, 13, 11, 13], 'bunkerDeConcreto/comSeteiras': [0, 6, 2, 14],
  'bunkerDeConcreto/arrombado': [0, 6, 2, 5], 'barreiraDeConcreto/dentes': [11, 0, 12, 0], 'moto/comCarroLateral': [22, 14, 9, 14], 'estatua/deco': [16, 14, 21, 14],
  // O frostpunk (31/12/2026): as treze peças novas e as versões geladas das de antes.
  geradorCentral: [16, 16, 15, 16], 'geradorCentral/congelado': [16, 27, 27, 16], 'geradorCentral/destruido': [16, 16, 15, 5], torreDeCalor: 13, siloComFaixa: [24, 26, 29, 28],
  'siloComFaixa/congelado': [29, 26, 29, 30], 'siloComFaixa/estourado': [24, 26, 23, 23], tuboGigante: [45, 56, 45, 56], portaoDeEngrenagem: [47, 43, 41, 43],
  postoDeCarvao: [27, 27, 23, 17], 'postoDeCarvao/soterrado': [29, 29, 23, 17], serrariaAVapor: [45, 39, 6, 18], 'serrariaAVapor/congelada': [45, 39, 15, 29],
  trenoAVapor: [21, 19, 20, 21], 'trenoAVapor/congelado': [21, 31, 20, 21], casaDeLata: [24, 29, 0, 29], 'casaDeLata/soterrada': [27, 29, 0, 29],
  panelaoDoRefeitorio: [39, 18, 38, 26], sinoDeTurno: [24, 46, 23, 45], 'sinoDeTurno/congelado': [24, 46, 23, 46], geloPendurado: [28, 25, 14, 25],
  'geloPendurado/naParede': [8, 14, 1, 0], 'geloPendurado/grosso': [28, 25, 16, 25], 'geloPendurado/quebrado': [24, 25, 2, 25], automatoDeQuatroPatas: [14, 32, 13, 34],
  'automatoDeQuatroPatas/destruido': [14, 37, 15, 28], 'pilhaDeMinerio/carvaoComNeve': [11, 12, 10, 14], 'esteiraDeCarga/congelada': [26, 29, 25, 29], 'estufaDeVidro/comHorta': 0,
  'estufaDeVidro/congelada': 0, 'treno/deCacadores': [15, 25, 19, 24], 'balaoDeCesto/deExploracao': [35, 22, 33, 53], 'tendaMilitar/comNeve': [62, 71, 39, 71],
  'tendaMilitar/enfermaria': [70, 71, 69, 71], 'torreDeVigia/comNeve': [110, 113, 98, 108], 'torreDeVigia/caida': [8, 7, 0, 12], 'lampiao/gasComNeve': [150, 153, 155, 153],
  'lampiao/gasApagado': [98, 105, 103, 105], 'carroBatido/soterrado': [37, 21, 30, 38], 'estatua/congelada': [60, 58, 57, 58], 'arvoreSeca/comGelo': [68, 63, 66, 69],
  'posteDeAltoFalantes/comGelo': 51,
  // A muralha com andar e as peças da Marinha (31/12/2026).
  muralhaReta: [66, 65, 49, 65], 'muralhaReta/gasta': [66, 65, 49, 77], muralhaQuina: [72, 65, 64, 72], muralhaTorre: [69, 69, 43, 69], 'muralhaTorre/semEscada': [69, 69, 50, 69],
  muralhaPortao: [73, 67, 59, 67], porticoDeEntrada: [45, 59, 49, 59], 'porticoDeEntrada/comEmblema': [56, 59, 55, 59], 'porticoDeEntrada/gasto': [45, 59, 54, 59],
  bateriaEmArco: [14, 27, 28, 27], canhaoGiratorioDuplo: [26, 22, 26, 24], casamata: [12, 3, 11, 34], 'casamata/gasta': [12, 30, 11, 34], torreDeComando: [27, 33, 32, 33],
  guindasteDeCais: [22, 49, 22, 55], portaoDoMar: [49, 59, 48, 59], 'portaoDoMar/aberto': [49, 59, 58, 59], correnteDoPorto: [9, 12, 9, 12], 'correnteDoPorto/comBoias': [9, 12, 12, 12],
  estatuaDoAlmirante: [26, 32, 11, 32], 'estatuaDoAlmirante/derrubada': [4, 6, 49, 40], obstaculosDeTreino: [26, 15, 26, 12], arquibancadaDeFormatura: [53, 52, 12, 52],
  armarioDeArmas: [29, 29, 33, 29], bancadaDeRancho: [14, 21, 13, 21], 'bancadaDeRancho/revirada': [14, 21, 24, 21], painelDeComando: [34, 34, 20, 34],
  minaMaritima: 11, periscopio: [40, 50, 46, 50], 'periscopio/recolhido': [11, 11, 17, 11], 'periscopio/quebrado': [40, 50, 45, 40], quadroDePatentes: 7, rampaDeBarcos: [8, 13, 7, 0],
  celaDoMar: [39, 39, 33, 39], 'celaDoMar/arrombada': [39, 39, 52, 39], sireneDeAlarme: [42, 53, 42, 53], 'sireneDeAlarme/quebrada': [46, 53, 32, 32], boiaDeAmarrar: 8,
  // A 2ª parte dos pontos turísticos (31/12/2026).
  torreDoRelogio: [63, 54, 54, 91], 'torreDoRelogio/tijolo': [65, 42, 42, 42], 'torreDoRelogio/gasta': 54, lunetaDeMirante: [23, 12, 28, 13],
  'lunetaDeMirante/deMoeda': [23, 17, 28, 17], 'lunetaDeMirante/coberta': [20, 11, 21, 11], trampolim: [6, 18, 17, 18], 'trampolim/torre': [33, 45, 44, 45],
  'trampolim/gasto': [6, 18, 0, 18], quiosqueDePalha: [35, 27, 20, 28], 'quiosqueDePalha/listrado': [38, 29, 22, 29], abrigoDoBicho: [28, 18, 13, 19],
  'abrigoDoBicho/casinha': [38, 39, 26, 39], esqueletoGigante: [15, 14, 15, 32], 'esqueletoGigante/chifres': [15, 14, 15, 14],
  'esqueletoGigante/desmontado': [15, 14, 15, 14], vitrineDeMuseu: [32, 32, 31, 32], barracaDaFeira: [47, 49, 26, 49], 'barracaDaFeira/brinquedos': [47, 49, 27, 49],
  arcoDeLanternas: [46, 51, 44, 51], 'arcoDeLanternas/compridas': [48, 51, 45, 51], 'arcoDeLanternas/estrelas': [46, 51, 40, 51], torreDeLuz: [42, 70, 66, 70],
  'torreDeLuz/aro': [50, 59, 71, 59], placarDoEstadio: [42, 43, 41, 43], 'placarDoEstadio/madeira': [46, 43, 39, 43],
  // As megaestruturas (31/12/2026): a barragem, o canhão dela, o rosto do colosso e a cidade que anda.
  barragemReta: [76, 86, 68, 86], barragemTorre: [81, 71, 74, 71], 'barragemTorre/semEscada': [81, 71, 80, 71],
  paramentoDaBarragem: [64, 64, 7, 64], 'paramentoDaBarragem/comTubos': [64, 64, 52, 64], 'paramentoDaBarragem/vertedouro': [89, 64, 73, 64], 'paramentoDaBarragem/gasto': [64, 64, 7, 87],
  canhaoDeBarragem: [49, 44, 48, 39], 'canhaoDeBarragem/coberto': [69, 65, 68, 63], rostoDoColosso: [21, 15, 31, 15], 'rostoDoColosso/partido': [21, 1, 31, 15],
  cidadeQueAnda: [0, 0, 0, 12], 'cidadeQueAnda/dePernas': [9, 1, 8, 12], 'cidadeQueAnda/queimada': [9, 1, 8, 12],
}

/** A casa em que as tabelas foram medidas, em px. */
const CASA_DA_MEDIDA = 50

/** O que a conta lê do objeto. */
export type ObjetoNaMedida = Pick<Prop, 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVista' | 'mobiliaVersao'>

/** Quanto o desenho da peça passa, para cima na tela, do que se vê dela de cima. Em px de mundo. */
export function subidaDoDesenho(prop: ObjetoNaMedida): number {
  const tipo = prop.mobilia
  if (tipo === undefined || ehMovelDeImagem(tipo) || vistaDoMovel(prop) === 'lado') return 0
  const versao = normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)
  const chave = [`${tipo}/${versao}`, tipo].find((linha) => SOBE[linha] !== undefined || SOBE_COM_O_TAMANHO[linha] !== undefined)
  if (chave === undefined) return 0
  // A pegada é a da versão, em casas: pela do tipo, a fileira de três racks passaria por um rack três vezes maior.
  const deFabrica = pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular')
  const casa = Math.max(prop.width / deFabrica.width, prop.height / deFabrica.height)
  const sobe = SOBE[chave] ?? SOBE_COM_O_TAMANHO[chave] ?? 0
  // O quarto de volta mais perto, como a imagem o pinta.
  const quarto = ((Math.round((prop.rotation ?? 0) / 90) % 4) + 4) % 4
  return (typeof sobe === 'number' ? sobe : sobe[quarto]) * (SOBE[chave] === undefined ? Math.max(1, casa / CASA_DA_MEDIDA) : 1)
}
