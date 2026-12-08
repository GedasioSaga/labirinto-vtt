/**
 * MÓVEIS COM TEXTURA do Meio-Termo, vista "de cima com volume": os 11 tipos do
 * catálogo (6 da fatia MT2 e 5 da MT3: cerca reta e curva, armário, aparador,
 * fogueira e tapete) e a montagem da cena de um móvel a partir do DESENHO
 * (tipo, Frente/Lado, materiais, pegada em casas, forma do tapete, volta da
 * cerca, semente).
 */
import type { TipoMobilia } from '../../../lib/mobilia/tipos'
import type { PontoDoMuro } from '../../../lib/mobilia/muroDeFogo'
import type { FormaDoTapete } from '../../../types/map'
import { LUGARES_DE_MATERIAL, ehMaterial, type OpcaoDeMaterial } from '../materiais'
import { G, materialDaPeca, type LadoDoMovel, type MateriaisDoMovel, type MontarMovel, type PrepararCena } from './contexto'
import { criarPecas, pintarCena, type Cena, type LimitesDaImagem, type MaterialDaPeca } from './motor'
import { montadorDaVersao } from './versoes'
import { movelQueMexe } from './pecasQueMexem'
import { montarBarril } from './barril'
import { montarCaixa } from './caixa'
import { montarBau } from './bau'
import { montarCatre } from './catre'
import { montarMesa } from './mesa'
import { montarCadeira } from './cadeira'
import { montarCerca } from './cerca'
import { montarArmario } from './armario'
import { montarAparador } from './aparador'
import { montarFogueira } from './fogueira'
import { montarTapete } from './tapete'
import { montarMesaQuadrada } from './mesaQuadrada'
import { montarMesaRedonda } from './mesaRedonda'
import { montarLapide } from './lapide'
import { montarVaso } from './vaso'
import { montarLampiao } from './lampiao'
import { montarQuadroDeAvisos } from './quadroDeAvisos'
import { montarPoco } from './poco'
import { montarBarraca } from './barraca'
import { montarCarroca } from './carroca'
import { montarSebe } from './sebe'
import { montarJardineira } from './jardineira'
import { montarArcoDoPortao } from './arcoDoPortao'
import { montarPlacaDeSeta } from './placaDeSeta'
import { montarTapeteLongo } from './tapeteLongo'
import { montarFogo } from './fogo'
import { montarFogao } from './fogao'
import { montarGeladeira } from './geladeira'
import { montarPia } from './pia'
import { montarBalcao } from './balcao'
import { montarPratos } from './pratos'
import { montarPrivada } from './privada'
import { montarSofa } from './sofa'
import { montarPoltrona } from './poltrona'
import { montarLareira } from './lareira'
import { montarFornalha } from './fornalha'
import { montarBigorna } from './bigorna'
import { montarBalde } from './balde'
import { montarTroncos } from './troncos'
import { montarFeno } from './feno'
import { montarChafariz } from './chafariz'
import { montarCataVento, montarCataVentoBrinquedo, montarMoinho } from './cataVento'
import { montarPonte } from './ponte'
import { montarCova } from './cova'
import { montarCaixao, montarCaixaoAberto } from './caixao'
import { montarDestrocosDeMadeira } from './destrocos'
import { montarSucataDeChapas, montarSucataDeEngrenagens, montarSucataDeTambores } from './sucata'
import { montarCampinho } from './campinho'
import { montarBonecoDeTreino } from './bonecoDeTreino'
import { montarPilar } from './pilar'
import { montarAltar } from './altar'
import { montarEstanteDeLivros } from './estanteDeLivros'
import { montarSacosDeGrao } from './sacosDeGrao'
import { montarBancoDePraca } from './bancoDePraca'
import { montarEscombrosDePedra } from './escombrosDePedra'
import { montarCanhao } from './canhao'
import { montarGuardaRoupa } from './guardaRoupa'
import { montarCaldeirao } from './caldeirao'
import { montarFornoDePao } from './fornoDePao'
import { montarPrateleiraDeDeposito } from './prateleiraDeDeposito'
import { montarEstatua } from './estatua'
import { montarPedrasERochas } from './pedrasERochas'
import { montarMausoleu } from './mausoleu'
import { montarAlvoDeArcoEFlecha } from './alvoDeArcoEFlecha'
import { montarBancaDeFrutas } from './bancaDeFrutas'
import { montarToldoListrado } from './toldoListrado'
import { montarBancadaDeFerramentas } from './bancadaDeFerramentas'
import { montarPedraDeAmolar } from './pedraDeAmolar'
import { montarSuporteDeArmas } from './suporteDeArmas'
import { montarEspantalho } from './espantalho'
import { montarCocho } from './cocho'
import { montarOssos } from './ossos'
import { montarAntenaParabolica } from './antenaParabolica'
import { montarEscrivaninha } from './escrivaninha'
import { montarCriadoMudo } from './criadoMudo'
import { montarCamaDeCasal } from './camaDeCasal'
import { montarBerco } from './berco'
import { montarBanqueta } from './banqueta'
import { montarBiombo } from './biombo'
import { montarPiano } from './piano'
import { montarCandelabroDeChao } from './candelabroDeChao'
import { montarBanheira } from './banheira'
import { montarTinaDeMadeira } from './tinaDeMadeira'
import { montarLavatorioComJarro } from './lavatorioComJarro'
import { montarPrateleiraDePotes } from './prateleiraDePotes'
import { montarMesaDeCorte } from './mesaDeCorte'
import { montarGanchoComCarne } from './ganchoComCarne'
import { montarPilhaDeCaixas } from './pilhaDeCaixas'
import { montarBarrisDeitados } from './barrisDeitados'
import { montarTonelDeAdega } from './tonelDeAdega'
import { montarAnforasDeBarro } from './anforasDeBarro'
import { montarCestoDeVime } from './cestoDeVime'
import { montarCofre } from './cofre'
import { montarVaralDeRoupa } from './varalDeRoupa'
import { montarHorta } from './horta'
import { montarCanteiroDeFlores } from './canteiroDeFlores'
import { montarMuroBaixoDePedra } from './muroBaixoDePedra'
import { montarTocoDeArvore } from './tocoDeArvore'
import { montarCarrinhoDeMao } from './carrinhoDeMao'
import { montarPlacaDeLoja } from './placaDeLoja'
import { montarCruzDeMadeira } from './cruzDeMadeira'
import { montarAnjoDePedra } from './anjoDePedra'
import { montarCercaDeFerro } from './cercaDeFerro'
import { montarPaCravada } from './paCravada'
import { montarVelasEOferendas } from './velasEOferendas'
import { montarArvoreSeca } from './arvoreSeca'
import { montarBalancaDeMercador } from './balancaDeMercador'
import { montarTendaDeAdivinha } from './tendaDeAdivinha'
import { montarGaiolaComAves } from './gaiolaComAves'
import { montarRolosDeTecido } from './rolosDeTecido'
import { montarPalcoDeBardo } from './palcoDeBardo'
import { montarBarrilDePeixe } from './barrilDePeixe'
import { montarFole } from './fole'
import { montarManequimComArmadura } from './manequimComArmadura'
import { montarPilhaDeLingotes } from './pilhaDeLingotes'
import { montarSerra } from './serra'
import { montarGalinheiro } from './galinheiro'
import { montarColmeia } from './colmeia'
import { montarArado } from './arado'
import { montarTocoComMachado } from './tocoComMachado'
import { montarPlantacaoEmFileiras } from './plantacaoEmFileiras'
import { montarCarrocaQuebrada } from './carrocaQuebrada'
import { montarBarrilQuebrado } from './barrilQuebrado'
import { montarCaixaQuebrada } from './caixaQuebrada'
import { montarVigaCaida } from './vigaCaida'
import { montarArmaduraEnferrujada } from './armaduraEnferrujada'
import { montarMesaDeJogo } from './mesaDeJogo'
import { montarRingueDeLuta } from './ringueDeLuta'
import { montarBalanco } from './balanco'
import { montarMesaDeSinuca } from './mesaDeSinuca'
import { montarAncora } from './ancora'
import { montarCordasEnroladas } from './cordasEnroladas'
import { montarTimao } from './timao'
import { montarBote } from './bote'
import { montarRedeDePesca } from './redeDePesca'
import { montarPier } from './pier'
import { montarCaixoteDePeixe } from './caixoteDePeixe'
import { montarArmaduraDespedacada } from './armaduraDespedacada'
import { montarArmadura } from './armadura'
import { montarBraseiro } from './braseiro'
import { montarCelaComGrade } from './celaComGrade'
import { montarCorrente } from './corrente'
import { montarArmadilhaDeEspinhos } from './armadilhaDeEspinhos'
import { montarCirculoMagico } from './circuloMagico'
import { montarBlocoDeInscricoesAzul } from './blocoDeInscricoesAzul'
import { montarBlocoDeInscricoesVermelho } from './blocoDeInscricoesVermelho'
import { montarBlocoDeInscricoesDourado } from './blocoDeInscricoesDourado'
import { montarPotroDeTortura } from './potroDeTortura'
import { montarDamaDeFerro } from './damaDeFerro'
import { montarTroncoDePrisioneiro } from './troncoDePrisioneiro'
import { montarGaiolaSuspensa } from './gaiolaSuspensa'
import { montarCadeiraDeInterrogatorio } from './cadeiraDeInterrogatorio'
import { montarMesaDeInstrumentos } from './mesaDeInstrumentos'
import { montarSangueNoChao } from './sangueNoChao'
import { montarEstanteDePocoes } from './estanteDePocoes'
import { montarBolaDeCristal } from './bolaDeCristal'
import { montarPedestalComLivro } from './pedestalComLivro'
import { montarBarraDeOuro } from './barraDeOuro'
import { montarMonteDeOuro } from './monteDeOuro'
import { montarMoedaDeOuro } from './moedaDeOuro'
import { montarMonteDeMoedasDeOuro } from './monteDeMoedasDeOuro'
import { montarDiamante } from './diamante'
import { montarMonteDeDiamantes } from './monteDeDiamantes'
import { montarJoia } from './joia'
import { montarMonteDeJoias } from './monteDeJoias'
import { montarTeiaDeAranha } from './teiaDeAranha'
import { montarTochaDeParede } from './tochaDeParede'
import { montarTochaDePe } from './tochaDePe'
import { montarCranio } from './cranio'
import { montarTenda } from './tenda'
import { montarTorreDePedra } from './torreDePedra'
import { montarTorreDeVigia } from './torreDeVigia'
import { montarTronoReal } from './tronoReal'
import { montarCamaDeDossel } from './camaDeDossel'
import { montarEstandarteDePe } from './estandarteDePe'
import { montarTapecariaDeParede } from './tapecariaDeParede'
import { montarLustreDeVelas } from './lustreDeVelas'
import { montarPanoplia } from './panoplia'
import { montarMesaDeBanquete } from './mesaDeBanquete'
import { montarBancosDeCapela } from './bancosDeCapela'
import { montarMesaDeGuerra } from './mesaDeGuerra'
import { montarPoleiroDeFalcao } from './poleiroDeFalcao'
import { montarAljavasEFlechas } from './aljavasEFlechas'
import { montarCatapulta } from './catapulta'
import { montarBalista } from './balista'
import { montarArieteComTeto } from './arieteComTeto'
import { montarEscadaDeCerco } from './escadaDeCerco'
import { montarCavaloDeFrisa } from './cavaloDeFrisa'
import { montarPilhaDeBalasDeCanhao } from './pilhaDeBalasDeCanhao'
import { montarTachoDeOleoQuente } from './tachoDeOleoQuente'
import { montarSacosDeAreia } from './sacosDeAreia'
import { montarCaixasDeMunicao } from './caixasDeMunicao'
import { montarOuricoAntitanque } from './ouricoAntitanque'
import { montarArameFarpado } from './arameFarpado'
import { montarBarreiraDeConcreto } from './barreiraDeConcreto'
import { montarCancelaListrada } from './cancelaListrada'
import { montarBeliche } from './beliche'
import { montarArmarioDeFerro } from './armarioDeFerro'
import { montarRadioDeCampanha } from './radioDeCampanha'
import { montarHolofote } from './holofote'
import { montarRedeDeCamuflagem } from './redeDeCamuflagem'
import { montarMetralhadoraNoTripe } from './metralhadoraNoTripe'
import { montarPaletesDeMadeira } from './paletesDeMadeira'
import { montarGerador } from './gerador'
import { montarMastroComBandeira } from './mastroComBandeira'
import { montarCaracolTelefone } from './caracolTelefone'
import { montarCaracolTelefoneCamera } from './caracolTelefoneCamera'
import { montarCaracolTelefoneDourado } from './caracolTelefoneDourado'
import { montarCartazDeProcurado } from './cartazDeProcurado'
import { montarFrutaDeEspirais } from './frutaDeEspirais'
import { montarBandeiraPirata } from './bandeiraPirata'
import { montarMesaDeNavegacao } from './mesaDeNavegacao'
import { montarLaranjeiraEmCanteiro } from './laranjeiraEmCanteiro'
import { montarPratoDeCarne } from './pratoDeCarne'
import { montarPranchaDoNavio } from './pranchaDoNavio'
import { montarEsqueletoDePeixe } from './esqueletoDePeixe'
import { montarNavioNaGarrafa } from './navioNaGarrafa'
import { montarConchaMagica } from './conchaMagica'
import { montarLanternaDePedra } from './lanternaDePedra'
import { montarBalcaoDeTaverna } from './balcaoDeTaverna'
import { montarAlvoDeDardos } from './alvoDeDardos'
import { montarMesaDeQuedaDeBraco } from './mesaDeQuedaDeBraco'
import { montarVaralDeBandeirinhas } from './varalDeBandeirinhas'
import { montarVaralDeLanternas } from './varalDeLanternas'
import { montarMastroDeFitas } from './mastroDeFitas'
import { montarCaixaDeFogosDeArtificio } from './caixaDeFogosDeArtificio'
import { montarBarracaDeJogosDaFeira } from './barracaDeJogosDaFeira'
import { montarBarracaDeEspetinho } from './barracaDeEspetinho'
import { montarChurrasqueira } from './churrasqueira'
import { montarHarpa } from './harpa'
import { montarTambores } from './tambores'
import { montarRedeDeDormir } from './redeDeDormir'
import { montarGuardaSolComEspreguicadeira } from './guardaSolComEspreguicadeira'
import { montarToalhaDePiquenique } from './toalhaDePiquenique'
import { montarXadrezDeJardim } from './xadrezDeJardim'
import { montarBolicheDeGrama } from './bolicheDeGrama'
import { montarGangorra } from './gangorra'
import { montarEscorregador } from './escorregador'
import { montarAquario } from './aquario'
import { montarOfuro } from './ofuro'
import { montarTelescopio } from './telescopio'
import { montarGloboTerrestre } from './globoTerrestre'
import { montarPebolim } from './pebolim'
import { montarArquibancadaDeTorneio } from './arquibancadaDeTorneio'
import { montarLicaDeJusta } from './licaDeJusta'
import { montarPosteDeAmarrarCavalos } from './posteDeAmarrarCavalos'
import { montarBueiro } from './bueiro'
import { montarRelogioDeSol } from './relogioDeSol'
import { montarSinoNoSuporte } from './sinoNoSuporte'
import { montarTearDePedal } from './tearDePedal'
import { montarRocaDeFiar } from './rocaDeFiar'
import { montarLagarDeUva } from './lagarDeUva'
import { montarMoDePedra } from './moDePedra'
import { montarLiteira } from './liteira'
import { montarPonteLevadica } from './ponteLevadica'
import { montarPortaoComGradeLevadica } from './portaoComGradeLevadica'
import { montarTorreDeCerco } from './torreDeCerco'
import { montarEstatuaEquestre } from './estatuaEquestre'
import { montarObelisco } from './obelisco'
import { montarForcaComCadafalso } from './forcaComCadafalso'
import { montarTorreDoSino } from './torreDoSino'
import { montarGuarita } from './guarita'
import { montarBunkerDeConcreto } from './bunkerDeConcreto'
import { montarConteiner } from './conteiner'
import { montarTendaMilitar } from './tendaMilitar'
import { montarCaixaDAguaElevada } from './caixaDAguaElevada'
import { montarTorreDeRadio } from './torreDeRadio'
import { montarTanqueDeCombustivel } from './tanqueDeCombustivel'
import { montarFarol } from './farol'
import { montarCoreto } from './coreto'
import { montarGuindasteDePorto } from './guindasteDePorto'
import { montarPosteComRelogio } from './posteComRelogio'
import { montarQuiosque } from './quiosque'
import { montarRodaDagua } from './rodaDagua'
import { montarPombal } from './pombal'
import { montarBaiaDeCavalo } from './baiaDeCavalo'
import { montarSiloDeGraos } from './siloDeGraos'
import { montarChiqueiroCercado } from './chiqueiroCercado'
import { montarCarrossel } from './carrossel'
import { montarTendaDeCirco } from './tendaDeCirco'
import { montarRodaGigante } from './rodaGigante'
import { montarCasaNaArvore } from './casaNaArvore'
import { montarPergolaComTrepadeira } from './pergolaComTrepadeira'
import { montarPortalTorii } from './portalTorii'
import { montarMuroDeFogo } from './muroDeFogo'
import { montarVasoSanitarioModerno } from './vasoSanitarioModerno'
import { montarBide } from './bide'
import { montarBoxDeChuveiro } from './boxDeChuveiro'
import { montarBanheiraModerna } from './banheiraModerna'
import { montarGabineteDeBanheiro } from './gabineteDeBanheiro'
import { montarArmarioDeBanheiro } from './armarioDeBanheiro'
import { montarToalheiro } from './toalheiro'
import { montarCestoDeRoupa } from './cestoDeRoupa'
import { montarPrateleiraDeFrascos } from './prateleiraDeFrascos'
import { montarLixeiraDePedal } from './lixeiraDePedal'
import { montarTapeteDeBanheiro } from './tapeteDeBanheiro'
import { montarPortaPapel } from './portaPapel'
import { montarMesaDeAutopsia } from './mesaDeAutopsia'
import { montarMacaComLencol } from './macaComLencol'
import { montarCamaraFrigorifica } from './camaraFrigorifica'
import { montarEsterilizador } from './esterilizador'
import { montarLuminariaArticulada } from './luminariaArticulada'
import { montarBandejaDeInstrumentos } from './bandejaDeInstrumentos'
import { montarMesaDeLaboratorio } from './mesaDeLaboratorio'
import { montarPanelasEBacias } from './panelasEBacias'
import { montarCadeiraGiratoria } from './cadeiraGiratoria'
import { montarMaquinaDeEscrever } from './maquinaDeEscrever'
import { montarElevadorAntigo } from './elevadorAntigo'
import { montarAlcapao } from './alcapao'
import { montarDeckDeMadeira } from './deckDeMadeira'
import { montarColunaQuebrada } from './colunaQuebrada'
import { montarAltarRedondo } from './altarRedondo'
import { montarLajeDeSacrificio } from './lajeDeSacrificio'
import { montarTumuloDePedra } from './tumuloDePedra'
import { montarCarroAntigo } from './carroAntigo'
import { montarPrateleiraDeToalhas } from './prateleiraDeToalhas'
import { montarCadeiraDeEspaldarAlto } from './cadeiraDeEspaldarAlto'
import { montarCentroDeMesa } from './centroDeMesa'
import { montarLapideTorta } from './lapideTorta'
import { montarMontanhaGrande, montarMontanhaMedia, montarMontanhaPequena, prepararMontanhaGrande, prepararMontanhaMedia, prepararMontanhaPequena } from './montanha'
import { montarTorreDoDragao } from './torreDoDragao'
import { montarEstatuaDeCavalo, montarEstatuaDeCavaloSemPedestal } from './estatuaDeCavalo'
import { montarCadeiraDeFerro } from './cadeiraDeFerro'
import { montarMesaDeFerro } from './mesaDeFerro'
import { montarCatreDeFerro } from './catreDeFerro'
import { montarEsteiraDePalha } from './esteiraDePalha'
import { montarBaldeDeDejetos } from './baldeDeDejetos'
import { montarGrilhoesDeParede } from './grilhoesDeParede'
import { montarBolaDeFerroComCorrente } from './bolaDeFerroComCorrente'
import { montarLatrinaDeCela } from './latrinaDeCela'
import { montarBancoDePedra } from './bancoDePedra'
import { montarMesaDoCarcereiro } from './mesaDoCarcereiro'
import { montarQuadroDeChaves } from './quadroDeChaves'
import { montarJaulaDeChao } from './jaulaDeChao'
import { montarRaloDeMasmorra } from './raloDeMasmorra'
import { montarBauDeFerro } from './bauDeFerro'
import { montarTabuaDePregos } from './tabuaDePregos'
import { montarCepoDoCarrasco } from './cepoDoCarrasco'
import { montarPosteDeAcoite } from './posteDeAcoite'
import { montarGradeDeCorredor } from './gradeDeCorredor'
import { montarCorpoAmortalhado } from './corpoAmortalhado'
import { montarPranchaDeTortura } from './pranchaDeTortura'
import { montarBraseiroComFerros } from './braseiroComFerros'
import { montarFossoDeBrasas } from './fossoDeBrasas'
import { montarRodaDeTortura } from './rodaDeTortura'
import { montarGuilhotina } from './guilhotina'
import { montarPertencesConfiscados } from './pertencesConfiscados'
import { montarGuinchoDeCorrente } from './guinchoDeCorrente'
import { montarFossoDoSalao } from './fossoDoSalao'
import { montarPilarComBraseiro } from './pilarComBraseiro'
import { montarLanternaGradeada } from './lanternaGradeada'
import { montarGloboDeLuzRubra } from './globoDeLuzRubra'
import { montarSeloDeOrbitas } from './seloDeOrbitas'
import { montarPlataformaDeRitual } from './plataformaDeRitual'
import { montarGargula } from './gargula'
import { montarEstatuaDeBesta } from './estatuaDeBesta'
import { montarEstatuaEncapuzada } from './estatuaEncapuzada'
import { montarPonteDeCorrente } from './ponteDeCorrente'
import { montarSarcofagoEntreaberto } from './sarcofagoEntreaberto'
import { montarSarcofagoDeBronze } from './sarcofagoDeBronze'
import { montarCaixaoDeFerro } from './caixaoDeFerro'
import { montarLajeTumular } from './lajeTumular'
import { montarNichoFunerario } from './nichoFunerario'
import { montarColunaLisa } from './colunaLisa'
import { montarPilastraQuadrada } from './pilastraQuadrada'
import { montarUrnaFuneraria } from './urnaFuneraria'
import { montarColumbario } from './columbario'
import { montarEstradoEmMeiaLua } from './estradoEmMeiaLua'
import { montarSarcofagoDeCristais } from './sarcofagoDeCristais'
import { montarRelicarioDeCristal } from './relicarioDeCristal'
import { montarLajeTumularAcesa } from './lajeTumularAcesa'
import { montarPedestalComCristal } from './pedestalComCristal'
import { montarArandelaDeCristal } from './arandelaDeCristal'
import { montarBraseiroDeChamaFria } from './braseiroDeChamaFria'
import { montarOssario } from './ossario'
import { montarArcossolio } from './arcossolio'
import { montarSeloDeCristal } from './seloDeCristal'
import { montarPonteDePedraQuebrada } from './ponteDePedraQuebrada'
import { montarPonteDeTabuasQuebrada } from './ponteDeTabuasQuebrada'
import { montarCalcadaSobreAgua } from './calcadaSobreAgua'
import { montarMuroEmRuina } from './muroEmRuina'
import { montarPedestalEntalhado } from './pedestalEntalhado'
import { montarColunaComGlifos } from './colunaComGlifos'
import { montarEstelaMaia } from './estelaMaia'
import { montarCabanaDeLajes } from './cabanaDeLajes'
import { montarTanqueComBorda } from './tanqueComBorda'
import { montarPiramideEmDegraus } from './piramideEmDegraus'
import { montarTopoDoTemplo } from './topoDoTemplo'
import { montarCabecaColossal } from './cabecaColossal'
import { montarIdoloDourado } from './idoloDourado'
import { montarCascataEmDegraus } from './cascataEmDegraus'
import { montarPonteSobrePilares } from './ponteSobrePilares'
import { montarCatreDesarrumado } from './catreDesarrumado'
import { montarCamaDeCaixotes } from './camaDeCaixotes'
import { montarMesaDeCaixote } from './mesaDeCaixote'
import { montarCadeiraRemendada } from './cadeiraRemendada'
import { montarBancoCorrido } from './bancoCorrido'
import { montarCortinaDePassagem } from './cortinaDePassagem'
import { montarTrouxaDeRoupa } from './trouxaDeRoupa'
import { montarPassarelaDeTabuas } from './passarelaDeTabuas'
import { montarVasoComPiaDeAco } from './vasoComPiaDeAco'
import { montarMesinhaDeCela } from './mesinhaDeCela'
import { montarMesaDePatio } from './mesaDePatio'
import { montarChuveiroColetivo } from './chuveiroColetivo'
import { montarArmarioDeVestiario } from './armarioDeVestiario'
import { montarCadeiraDePlastico } from './cadeiraDePlastico'
import { montarMaquinaDeLavar } from './maquinaDeLavar'
import { montarLeitoHospitalar } from './leitoHospitalar'
import { montarMesaComComputador } from './mesaComComputador'
import { montarCercaDeAlambrado } from './cercaDeAlambrado'
import { montarArquibancadaDePedra } from './arquibancadaDePedra'
import { montarFossoDeArena } from './fossoDeArena'
import { montarBalaustradaDeCamarote } from './balaustradaDeCamarote'
import { montarPocoDeSangue } from './pocoDeSangue'
import { montarVelaNoPires } from './velaNoPires'
import { montarSalamandra } from './salamandra'
import { montarMonteDeEntulho } from './monteDeEntulho'
import { montarCamaDeTrapos } from './camaDeTrapos'
import { montarPlacaDePressao } from './placaDePressao'
import { montarEscadaDeMao } from './escadaDeMao'
import { montarCorrentePendurada } from './correntePendurada'
import { montarPortaoDeJaula } from './portaoDeJaula'
import { montarLaminaPendularParada } from './laminaPendular'
import { montarPecaDeXadrez } from './pecaDeXadrez'
import { montarCarrinhoDeMina } from './carrinhoDeMina'
import { montarTrilhoDeMina } from './trilhoDeMina'
import { montarEscoraDeMina } from './escoraDeMina'
import { montarPilhaDeMinerio } from './pilhaDeMinerio'
import { montarCano } from './cano'
import { montarSaidaDeEsgoto } from './saidaDeEsgoto'
import { montarComporta } from './comporta'
import { montarFonteDeParedeCorrendo } from './fonteDeParede'
import { montarRodaDeCarroca } from './rodaDeCarroca'
import { montarBancoDeTronco } from './bancoDeTronco'
import { montarCasinhaDeCachorro } from './casinhaDeCachorro'
import { montarBonecoDeNeve } from './bonecoDeNeve'
import { montarIglu } from './iglu'
import { montarTreno } from './treno'
import { montarPortalMagicoInfernal } from './portalMagico'
import { montarRespiradouroVulcanico } from './respiradouroVulcanico'
import { montarEstacaComCranio } from './estacaComCranio'
import { montarPilarDeOssos } from './pilarDeOssos'
import { montarEngrenagemSimples } from './engrenagem'
import { montarRelogioDePeClassico } from './relogioDePe'
import { montarCaldeiraAVapor } from './caldeiraAVapor'
import { montarAutomato } from './automato'
import { montarMostradorDeRelogioInteiro } from './mostradorDeRelogio'
import { montarEsferaArmilarInteira } from './esferaArmilar'
import { montarPainelDeValvulas } from './painelDeValvulas'
import { montarPosteDeLuzModerno } from './posteDeLuzModerno'
import { montarSemaforo } from './semaforo'
import { montarHidrante } from './hidrante'
import { montarPlacaDeTransito } from './placaDeTransito'
import { montarLixeiraDeRua } from './lixeiraDeRua'
import { montarCarroModerno } from './carroModerno'
import { montarConeDeTransito } from './coneDeTransito'
import { montarPontoDeOnibus } from './pontoDeOnibus'
import { montarEsfinge } from './esfinge'
import { montarColunaEgipcia } from './colunaEgipcia'
import { montarBarracaDeEspeciarias } from './barracaDeEspeciarias'
import { montarOssadaGigante } from './ossadaGigante'
import { montarPintura } from './pintura'
import { montarAlavancaDeParede } from './alavancaDeParede'
import { montarAlavancaDeChao } from './alavancaDeChao'
import { montarPainelDeAlavancas } from './painelDeAlavancas'
import { montarManivelaDeValvula } from './manivelaDeValvula'
import { montarFungosGrandes, montarFungosMedios, montarFungosPequenos } from './fungosDeEsgoto'
import { montarDegrausParaOCanal } from './degrausParaOCanal'
import { montarCisterna } from './cisterna'
import { cenaEmTresQuartos, girarCena, perfilDoTresQuartos, pintaOGiroNaTresQuartos } from './tresQuartos'

const MONTADORES = {
  barril: montarBarril,
  caixa: montarCaixa,
  bau: montarBau,
  catre: montarCatre,
  mesa: montarMesa,
  cadeira: montarCadeira,
  cerca: montarCerca,
  armario: montarArmario,
  aparador: montarAparador,
  fogueira: montarFogueira,
  tapete: montarTapete,
  // As peças novas do lote 1 (MT4). Com o desenho aqui elas saem em imagem; o painel só as
  // oferece depois de medidas (`PECAS_NOVAS_PRONTAS` em `lib/mobilia/pecasNovas.ts`).
  mesaQuadrada: montarMesaQuadrada,
  mesaRedonda: montarMesaRedonda,
  lapide: montarLapide,
  vaso: montarVaso,
  lampiao: montarLampiao,
  quadroDeAvisos: montarQuadroDeAvisos,
  poco: montarPoco,
  barraca: montarBarraca,
  carroca: montarCarroca,
  // Lote 2 (MT5): a sebe tem a geometria da cerca (com a curva); o tapete longo mora no chão.
  sebe: montarSebe,
  jardineira: montarJardineira,
  arcoDoPortao: montarArcoDoPortao,
  placaDeSeta: montarPlacaDeSeta,
  tapeteLongo: montarTapeteLongo,
  // Objeto Fogo (27/10/2026): só o chão queimado; as chamas são a camada animada `pixi/fogosDoMapa.ts`.
  fogo: montarFogo,
  // Móveis de casa (28/10/2026): a cozinha.
  fogao: montarFogao,
  geladeira: montarGeladeira,
  pia: montarPia,
  balcao: montarBalcao,
  // A mesa posta: a forma (cheio, vazio, pilha) chega na `variante`, como o desenho da lápide.
  pratos: montarPratos,
  // O banheiro e a sala: o sofá e a poltrona são o mesmo estofado (`montarEstofado`).
  privada: montarPrivada,
  sofa: montarSofa,
  poltrona: montarPoltrona,
  // Lareira e oficina (29/10/2026): o fogo aceso ou apagado chega na `variante`; a chama é a camada animada.
  lareira: montarLareira,
  fornalha: montarFornalha,
  bigorna: montarBigorna,
  balde: montarBalde,
  // Troncos e feno (29/10/2026): a forma (toras ou lenha; fardos ou monte) chega na `variante`, como a dos pratos.
  troncos: montarTroncos,
  feno: montarFeno,
  // O chafariz (02/11/2026): a forma (redondo, quadrado) e a água (ligada, desligada) chegam na `variante`.
  chafariz: montarChafariz,
  // Os objetos de vento (02/11/2026): só a base; as pás em pé giram na camada animada (`pixi/pasDoVento.ts`).
  cataVento: montarCataVento,
  moinho: montarMoinho,
  cataVentoBrinquedo: montarCataVentoBrinquedo,
  // A ponte (03/11/2026): madeira, pedra ou corda (a forma é a variante).
  ponte: montarPonte,
  // O cemitério (07/11/2026): no Desenhado sai a arte do estúdio; este é o desenho do Atual.
  // A cova tem três versões (fresca, antiga, com pedras): a versão é a variante.
  cova: montarCova,
  caixao: montarCaixao,
  caixaoAberto: montarCaixaoAberto,
  // Destroços, sucata e o campinho (10/11/2026): cada sucata é um desenho próprio, não uma variante.
  destrocosDeMadeira: montarDestrocosDeMadeira,
  sucataChapas: montarSucataDeChapas,
  sucataEngrenagens: montarSucataDeEngrenagens,
  sucataTambores: montarSucataDeTambores,
  campinho: montarCampinho,
  // Lote 1 dos 95 objetos novos (11/11/2026): um desenho por arquivo. O pilar e o altar leem o `giro` (o
  // quarto de volta que a 3/4 pinta); a estante lê a `variante` (a arrumação dos livros), que hoje é sempre 0.
  bonecoDeTreino: montarBonecoDeTreino,
  pilar: montarPilar,
  altar: montarAltar,
  estanteDeLivros: montarEstanteDeLivros,
  sacosDeGrao: montarSacosDeGrao,
  bancoDePraca: montarBancoDePraca,
  escombrosDePedra: montarEscombrosDePedra,
  canhao: montarCanhao,
  // Lote 2 dos 95 objetos novos (11/11/2026): um desenho por arquivo. O caldeirão, o forno de pão, a estátua
  // e o mausoléu leem o `giro` (o quarto de volta que a 3/4 pinta). No forno de pão o fogo aceso ou apagado
  // chega na `variante`, como na lareira; a prateleira lê a `variante` (os tons da carga), que hoje é sempre 0.
  guardaRoupa: montarGuardaRoupa,
  caldeirao: montarCaldeirao,
  fornoDePao: montarFornoDePao,
  prateleiraDeDeposito: montarPrateleiraDeDeposito,
  estatua: montarEstatua,
  pedrasERochas: montarPedrasERochas,
  mausoleu: montarMausoleu,
  alvoDeArcoEFlecha: montarAlvoDeArcoEFlecha,
  // Lote 3 dos 95 objetos novos (11/11/2026): um desenho por arquivo. O toldo listrado, a pedra de amolar, o
  // suporte de armas, os ossos e a antena parabólica leem o `giro` (o quarto de volta que a 3/4 pinta).
  bancaDeFrutas: montarBancaDeFrutas,
  toldoListrado: montarToldoListrado,
  bancadaDeFerramentas: montarBancadaDeFerramentas,
  pedraDeAmolar: montarPedraDeAmolar,
  suporteDeArmas: montarSuporteDeArmas,
  espantalho: montarEspantalho,
  cocho: montarCocho,
  ossos: montarOssos,
  antenaParabolica: montarAntenaParabolica,
  // Lote 4 dos 95 objetos novos (11/11/2026): um desenho por arquivo. A cama de casal, a banqueta, o biombo e
  // o candelabro de chão leem o `giro` (o quarto de volta que a 3/4 pinta). Desde 12/11/2026 (achado V2) o quarto
  // é pintado também de cima, com o mesmo `giro`: a sombra pintada da banqueta e a do biombo já saem desviradas.
  escrivaninha: montarEscrivaninha,
  criadoMudo: montarCriadoMudo,
  camaDeCasal: montarCamaDeCasal,
  berco: montarBerco,
  banqueta: montarBanqueta,
  biombo: montarBiombo,
  piano: montarPiano,
  candelabroDeChao: montarCandelabroDeChao,
  // Lote 5 dos 95 objetos novos (11/11/2026), a cozinha e o banheiro: um desenho por arquivo. A tina de
  // madeira, a prateleira de potes, a mesa de corte e o gancho com carne leem o `giro` (o quarto de volta que a
  // 3/4 pinta); a banheira e o lavatório, não (girados, a 3/4 os deriva sozinha).
  banheira: montarBanheira,
  tinaDeMadeira: montarTinaDeMadeira,
  lavatorioComJarro: montarLavatorioComJarro,
  prateleiraDePotes: montarPrateleiraDePotes,
  mesaDeCorte: montarMesaDeCorte,
  ganchoComCarne: montarGanchoComCarne,
  // Lote 6 dos 95 objetos novos (11/11/2026), a armazenagem: um desenho por arquivo. Os barris deitados e o
  // tonel dividem um ajudante (`pipaDeitada.ts`, como o `fogoDeCasa.ts` da lareira, da fornalha, do forno de
  // pão e do caldeirão), que não é objeto e não entra aqui. Os barris deitados, o tonel, as ânforas e o cofre leem o `giro` (o quarto de volta
  // que a 3/4 pinta); a pilha de caixas e o cesto, não.
  pilhaDeCaixas: montarPilhaDeCaixas,
  barrisDeitados: montarBarrisDeitados,
  tonelDeAdega: montarTonelDeAdega,
  anforasDeBarro: montarAnforasDeBarro,
  cestoDeVime: montarCestoDeVime,
  cofre: montarCofre,
  // Lote 7 dos 95 objetos novos (11/11/2026), a rua e o jardim: um desenho por arquivo. O varal de roupa, a
  // horta, o canteiro de flores, o muro baixo de pedra e a placa de loja leem o `giro` (o quarto de volta que a
  // 3/4 pinta); o toco e o carrinho, não. O muro estica pelos controles de sempre e é reto: não lê a `curva`.
  varalDeRoupa: montarVaralDeRoupa,
  horta: montarHorta,
  canteiroDeFlores: montarCanteiroDeFlores,
  muroBaixoDePedra: montarMuroBaixoDePedra,
  tocoDeArvore: montarTocoDeArvore,
  carrinhoDeMao: montarCarrinhoDeMao,
  placaDeLoja: montarPlacaDeLoja,
  // Lote 8 dos 95 objetos novos (11/11/2026), o cemitério: um desenho por arquivo. A cerca de ferro e as velas e
  // oferendas leem o `giro` (o quarto de volta que a 3/4 pinta); a cruz, o anjo, a pá e a árvore seca, não. A
  // cerca de ferro é um trecho reto que reparte as barras pelo comprimento: não lê a `curva`.
  cruzDeMadeira: montarCruzDeMadeira,
  anjoDePedra: montarAnjoDePedra,
  cercaDeFerro: montarCercaDeFerro,
  paCravada: montarPaCravada,
  velasEOferendas: montarVelasEOferendas,
  arvoreSeca: montarArvoreSeca,
  // Lote 9 dos 95 objetos novos (11/11/2026), a feira: um desenho por arquivo. A balança de mercador, a tenda de
  // adivinha e a gaiola com aves leem o `giro` (o quarto de volta que a 3/4 pinta); os rolos de tecido, o palco
  // de bardo e o barril de peixe, não.
  balancaDeMercador: montarBalancaDeMercador,
  tendaDeAdivinha: montarTendaDeAdivinha,
  gaiolaComAves: montarGaiolaComAves,
  rolosDeTecido: montarRolosDeTecido,
  palcoDeBardo: montarPalcoDeBardo,
  barrilDePeixe: montarBarrilDePeixe,
  // Lote 10 dos 95 objetos novos (11/11/2026), a oficina e a fazenda: um desenho por arquivo. O galinheiro, a
  // colmeia e a plantação em fileiras leem o `giro` (o quarto de volta que a 3/4 pinta); o fole, o manequim com
  // armadura, a pilha de lingotes, a serra, o arado e o toco com machado, não.
  fole: montarFole,
  manequimComArmadura: montarManequimComArmadura,
  pilhaDeLingotes: montarPilhaDeLingotes,
  serra: montarSerra,
  galinheiro: montarGalinheiro,
  colmeia: montarColmeia,
  arado: montarArado,
  tocoComMachado: montarTocoComMachado,
  plantacaoEmFileiras: montarPlantacaoEmFileiras,
  // Lote 11 dos 95 objetos novos (11/11/2026), os destroços e o esporte: um desenho por arquivo. A armadura
  // enferrujada, a mesa de jogo, o ringue de luta, o balanço e a mesa de sinuca leem o `giro` (o quarto de volta
  // que a 3/4 pinta); a carroça quebrada, o barril quebrado e a viga caída, não.
  carrocaQuebrada: montarCarrocaQuebrada,
  barrilQuebrado: montarBarrilQuebrado,
  caixaQuebrada: montarCaixaQuebrada,
  vigaCaida: montarVigaCaida,
  armaduraEnferrujada: montarArmaduraEnferrujada,
  mesaDeJogo: montarMesaDeJogo,
  ringueDeLuta: montarRingueDeLuta,
  balanco: montarBalanco,
  mesaDeSinuca: montarMesaDeSinuca,
  // Lote 12 dos 95 objetos novos (11/11/2026), o porto e o navio, e o lote 15, as duas armaduras: um desenho por
  // arquivo. O bote, a rede de pesca, o píer e a armadura despedaçada leem o `giro` (o quarto de volta que a 3/4
  // pinta); a âncora, as cordas enroladas, o timão, o caixote de peixe e a armadura de pé, não.
  ancora: montarAncora,
  cordasEnroladas: montarCordasEnroladas,
  timao: montarTimao,
  bote: montarBote,
  redeDePesca: montarRedeDePesca,
  pier: montarPier,
  caixoteDePeixe: montarCaixoteDePeixe,
  armaduraDespedacada: montarArmaduraDespedacada,
  armadura: montarArmadura,
  // Lotes 13 e 16 dos 95 objetos novos (11/11/2026), o templo e a masmorra: um desenho por arquivo; os três
  // blocos de inscrições dividem `blocoDeInscricoes.ts`, que não é objeto e não entra aqui. O braseiro, a cela
  // com grade, a armadilha de espinhos e os três blocos leem o `giro` (o quarto de volta que a 3/4 pinta); a
  // corrente e o círculo mágico, não. No braseiro o fogo aceso ou apagado chega na `variante`, como na lareira.
  braseiro: montarBraseiro,
  celaComGrade: montarCelaComGrade,
  corrente: montarCorrente,
  armadilhaDeEspinhos: montarArmadilhaDeEspinhos,
  circuloMagico: montarCirculoMagico,
  blocoDeInscricoesAzul: montarBlocoDeInscricoesAzul,
  blocoDeInscricoesVermelho: montarBlocoDeInscricoesVermelho,
  blocoDeInscricoesDourado: montarBlocoDeInscricoesDourado,
  // Lote 14 dos objetos novos (11/11/2026), a sala de tortura, e os três últimos do lote 13, a magia e a
  // alquimia: um desenho por arquivo. O potro, a dama de ferro, o tronco, a gaiola suspensa, a cadeira de
  // interrogatório, a bola de cristal e o pedestal leem o `giro` (o quarto de volta que a 3/4 pinta); a mesa de
  // instrumentos, o sangue no chão e a estante de poções, não. A estante lê a `variante`, como a estante de
  // livros, que não chega ligada a nada: as duas ficam sempre na arrumação 0.
  potroDeTortura: montarPotroDeTortura,
  damaDeFerro: montarDamaDeFerro,
  troncoDePrisioneiro: montarTroncoDePrisioneiro,
  gaiolaSuspensa: montarGaiolaSuspensa,
  cadeiraDeInterrogatorio: montarCadeiraDeInterrogatorio,
  mesaDeInstrumentos: montarMesaDeInstrumentos,
  sangueNoChao: montarSangueNoChao,
  estanteDePocoes: montarEstanteDePocoes,
  bolaDeCristal: montarBolaDeCristal,
  pedestalComLivro: montarPedestalComLivro,
  // Lote 17 dos objetos novos (12/11/2026): um desenho por arquivo; o ouro divide `tesouroDeOuro.ts` e as
  // pedras e as joias, `pedraLapidada.ts`, que não são objeto e não entram aqui. Leem o `giro` (o quarto de
  // volta que a 3/4 pinta) os oito do tesouro (a barra, em pé, chega com 0), a teia de aranha, a tocha de pé, a
  // tenda e as duas torres; a tocha de parede e o crânio, não. Nas duas tochas o fogo aceso ou apagado chega na
  // `variante`, como no braseiro.
  barraDeOuro: montarBarraDeOuro,
  monteDeOuro: montarMonteDeOuro,
  moedaDeOuro: montarMoedaDeOuro,
  monteDeMoedasDeOuro: montarMonteDeMoedasDeOuro,
  diamante: montarDiamante,
  monteDeDiamantes: montarMonteDeDiamantes,
  joia: montarJoia,
  monteDeJoias: montarMonteDeJoias,
  teiaDeAranha: montarTeiaDeAranha,
  tochaDeParede: montarTochaDeParede,
  tochaDePe: montarTochaDePe,
  cranio: montarCranio,
  tenda: montarTenda,
  torreDePedra: montarTorreDePedra,
  torreDeVigia: montarTorreDeVigia,
  tronoReal: montarTronoReal,
  camaDeDossel: montarCamaDeDossel,
  estandarteDePe: montarEstandarteDePe,
  tapecariaDeParede: montarTapecariaDeParede,
  lustreDeVelas: montarLustreDeVelas,
  panoplia: montarPanoplia,
  mesaDeBanquete: montarMesaDeBanquete,
  bancosDeCapela: montarBancosDeCapela,
  mesaDeGuerra: montarMesaDeGuerra,
  poleiroDeFalcao: montarPoleiroDeFalcao,
  aljavasEFlechas: montarAljavasEFlechas,
  catapulta: montarCatapulta,
  balista: montarBalista,
  arieteComTeto: montarArieteComTeto,
  escadaDeCerco: montarEscadaDeCerco,
  cavaloDeFrisa: montarCavaloDeFrisa,
  pilhaDeBalasDeCanhao: montarPilhaDeBalasDeCanhao,
  tachoDeOleoQuente: montarTachoDeOleoQuente,
  sacosDeAreia: montarSacosDeAreia,
  caixasDeMunicao: montarCaixasDeMunicao,
  ouricoAntitanque: montarOuricoAntitanque,
  arameFarpado: montarArameFarpado,
  barreiraDeConcreto: montarBarreiraDeConcreto,
  cancelaListrada: montarCancelaListrada,
  beliche: montarBeliche,
  armarioDeFerro: montarArmarioDeFerro,
  radioDeCampanha: montarRadioDeCampanha,
  holofote: montarHolofote,
  redeDeCamuflagem: montarRedeDeCamuflagem,
  metralhadoraNoTripe: montarMetralhadoraNoTripe,
  paletesDeMadeira: montarPaletesDeMadeira,
  gerador: montarGerador,
  mastroComBandeira: montarMastroComBandeira,
  caracolTelefone: montarCaracolTelefone,
  caracolTelefoneCamera: montarCaracolTelefoneCamera,
  caracolTelefoneDourado: montarCaracolTelefoneDourado,
  cartazDeProcurado: montarCartazDeProcurado,
  frutaDeEspirais: montarFrutaDeEspirais,
  bandeiraPirata: montarBandeiraPirata,
  mesaDeNavegacao: montarMesaDeNavegacao,
  laranjeiraEmCanteiro: montarLaranjeiraEmCanteiro,
  pratoDeCarne: montarPratoDeCarne,
  pranchaDoNavio: montarPranchaDoNavio,
  esqueletoDePeixe: montarEsqueletoDePeixe,
  navioNaGarrafa: montarNavioNaGarrafa,
  conchaMagica: montarConchaMagica,
  lanternaDePedra: montarLanternaDePedra,
  balcaoDeTaverna: montarBalcaoDeTaverna,
  alvoDeDardos: montarAlvoDeDardos,
  mesaDeQuedaDeBraco: montarMesaDeQuedaDeBraco,
  varalDeBandeirinhas: montarVaralDeBandeirinhas,
  varalDeLanternas: montarVaralDeLanternas,
  mastroDeFitas: montarMastroDeFitas,
  caixaDeFogosDeArtificio: montarCaixaDeFogosDeArtificio,
  barracaDeJogosDaFeira: montarBarracaDeJogosDaFeira,
  barracaDeEspetinho: montarBarracaDeEspetinho,
  churrasqueira: montarChurrasqueira,
  harpa: montarHarpa,
  tambores: montarTambores,
  redeDeDormir: montarRedeDeDormir,
  guardaSolComEspreguicadeira: montarGuardaSolComEspreguicadeira,
  toalhaDePiquenique: montarToalhaDePiquenique,
  xadrezDeJardim: montarXadrezDeJardim,
  bolicheDeGrama: montarBolicheDeGrama,
  gangorra: montarGangorra,
  escorregador: montarEscorregador,
  aquario: montarAquario,
  ofuro: montarOfuro,
  telescopio: montarTelescopio,
  globoTerrestre: montarGloboTerrestre,
  pebolim: montarPebolim,
  arquibancadaDeTorneio: montarArquibancadaDeTorneio,
  licaDeJusta: montarLicaDeJusta,
  posteDeAmarrarCavalos: montarPosteDeAmarrarCavalos,
  bueiro: montarBueiro,
  relogioDeSol: montarRelogioDeSol,
  sinoNoSuporte: montarSinoNoSuporte,
  tearDePedal: montarTearDePedal,
  rocaDeFiar: montarRocaDeFiar,
  lagarDeUva: montarLagarDeUva,
  moDePedra: montarMoDePedra,
  liteira: montarLiteira,
  ponteLevadica: montarPonteLevadica,
  portaoComGradeLevadica: montarPortaoComGradeLevadica,
  torreDeCerco: montarTorreDeCerco,
  estatuaEquestre: montarEstatuaEquestre,
  obelisco: montarObelisco,
  forcaComCadafalso: montarForcaComCadafalso,
  torreDoSino: montarTorreDoSino,
  guarita: montarGuarita,
  bunkerDeConcreto: montarBunkerDeConcreto,
  conteiner: montarConteiner,
  tendaMilitar: montarTendaMilitar,
  caixaDAguaElevada: montarCaixaDAguaElevada,
  torreDeRadio: montarTorreDeRadio,
  tanqueDeCombustivel: montarTanqueDeCombustivel,
  farol: montarFarol,
  coreto: montarCoreto,
  guindasteDePorto: montarGuindasteDePorto,
  posteComRelogio: montarPosteComRelogio,
  quiosque: montarQuiosque,
  rodaDagua: montarRodaDagua,
  pombal: montarPombal,
  baiaDeCavalo: montarBaiaDeCavalo,
  siloDeGraos: montarSiloDeGraos,
  chiqueiroCercado: montarChiqueiroCercado,
  carrossel: montarCarrossel,
  tendaDeCirco: montarTendaDeCirco,
  rodaGigante: montarRodaGigante,
  casaNaArvore: montarCasaNaArvore,
  pergolaComTrepadeira: montarPergolaComTrepadeira,
  portalTorii: montarPortalTorii,
  // Muro de fogo (15/11/2026): só a faixa de chão queimado ao longo do traço; as chamas são `pixi/fogosDoMapa.ts`.
  muroDeFogo: montarMuroDeFogo,
  // O banheiro moderno (15/11/2026): o lote A (as peças grandes) e o lote B (as pequenas).
  vasoSanitarioModerno: montarVasoSanitarioModerno,
  bide: montarBide,
  boxDeChuveiro: montarBoxDeChuveiro,
  banheiraModerna: montarBanheiraModerna,
  gabineteDeBanheiro: montarGabineteDeBanheiro,
  armarioDeBanheiro: montarArmarioDeBanheiro,
  toalheiro: montarToalheiro,
  cestoDeRoupa: montarCestoDeRoupa,
  prateleiraDeFrascos: montarPrateleiraDeFrascos,
  lixeiraDePedal: montarLixeiraDePedal,
  tapeteDeBanheiro: montarTapeteDeBanheiro,
  portaPapel: montarPortaPapel,
  // As referências (16/11/2026): o lote L1 (o necrotério e o laboratório) e o lote L2 (do elevador à lápide torta).
  mesaDeAutopsia: montarMesaDeAutopsia,
  macaComLencol: montarMacaComLencol,
  camaraFrigorifica: montarCamaraFrigorifica,
  esterilizador: montarEsterilizador,
  luminariaArticulada: montarLuminariaArticulada,
  bandejaDeInstrumentos: montarBandejaDeInstrumentos,
  mesaDeLaboratorio: montarMesaDeLaboratorio,
  panelasEBacias: montarPanelasEBacias,
  cadeiraGiratoria: montarCadeiraGiratoria,
  maquinaDeEscrever: montarMaquinaDeEscrever,
  elevadorAntigo: montarElevadorAntigo,
  alcapao: montarAlcapao,
  deckDeMadeira: montarDeckDeMadeira,
  colunaQuebrada: montarColunaQuebrada,
  altarRedondo: montarAltarRedondo,
  lajeDeSacrificio: montarLajeDeSacrificio,
  tumuloDePedra: montarTumuloDePedra,
  carroAntigo: montarCarroAntigo,
  prateleiraDeToalhas: montarPrateleiraDeToalhas,
  cadeiraDeEspaldarAlto: montarCadeiraDeEspaldarAlto,
  centroDeMesa: montarCentroDeMesa,
  lapideTorta: montarLapideTorta,
  torreDoDragao: montarTorreDoDragao,
  montanhaPequena: montarMontanhaPequena,
  montanhaMedia: montarMontanhaMedia,
  montanhaGrande: montarMontanhaGrande,
  estatuaDeCavalo: montarEstatuaDeCavalo,
  estatuaDeCavaloSemPedestal: montarEstatuaDeCavaloSemPedestal,
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md).
  cadeiraDeFerro: montarCadeiraDeFerro,
  mesaDeFerro: montarMesaDeFerro,
  catreDeFerro: montarCatreDeFerro,
  esteiraDePalha: montarEsteiraDePalha,
  baldeDeDejetos: montarBaldeDeDejetos,
  grilhoesDeParede: montarGrilhoesDeParede,
  bolaDeFerroComCorrente: montarBolaDeFerroComCorrente,
  latrinaDeCela: montarLatrinaDeCela,
  bancoDePedra: montarBancoDePedra,
  mesaDoCarcereiro: montarMesaDoCarcereiro,
  quadroDeChaves: montarQuadroDeChaves,
  jaulaDeChao: montarJaulaDeChao,
  raloDeMasmorra: montarRaloDeMasmorra,
  bauDeFerro: montarBauDeFerro,
  tabuaDePregos: montarTabuaDePregos,
  cepoDoCarrasco: montarCepoDoCarrasco,
  posteDeAcoite: montarPosteDeAcoite,
  gradeDeCorredor: montarGradeDeCorredor,
  corpoAmortalhado: montarCorpoAmortalhado,
  pranchaDeTortura: montarPranchaDeTortura,
  braseiroComFerros: montarBraseiroComFerros,
  fossoDeBrasas: montarFossoDeBrasas,
  rodaDeTortura: montarRodaDeTortura,
  guilhotina: montarGuilhotina,
  pertencesConfiscados: montarPertencesConfiscados,
  guinchoDeCorrente: montarGuinchoDeCorrente,
  fossoDoSalao: montarFossoDoSalao,
  pilarComBraseiro: montarPilarComBraseiro,
  lanternaGradeada: montarLanternaGradeada,
  globoDeLuzRubra: montarGloboDeLuzRubra,
  seloDeOrbitas: montarSeloDeOrbitas,
  plataformaDeRitual: montarPlataformaDeRitual,
  gargula: montarGargula,
  estatuaDeBesta: montarEstatuaDeBesta,
  estatuaEncapuzada: montarEstatuaEncapuzada,
  ponteDeCorrente: montarPonteDeCorrente,
  sarcofagoEntreaberto: montarSarcofagoEntreaberto,
  sarcofagoDeBronze: montarSarcofagoDeBronze,
  caixaoDeFerro: montarCaixaoDeFerro,
  lajeTumular: montarLajeTumular,
  nichoFunerario: montarNichoFunerario,
  colunaLisa: montarColunaLisa,
  pilastraQuadrada: montarPilastraQuadrada,
  urnaFuneraria: montarUrnaFuneraria,
  columbario: montarColumbario,
  estradoEmMeiaLua: montarEstradoEmMeiaLua,
  sarcofagoDeCristais: montarSarcofagoDeCristais,
  relicarioDeCristal: montarRelicarioDeCristal,
  lajeTumularAcesa: montarLajeTumularAcesa,
  pedestalComCristal: montarPedestalComCristal,
  arandelaDeCristal: montarArandelaDeCristal,
  braseiroDeChamaFria: montarBraseiroDeChamaFria,
  ossario: montarOssario,
  arcossolio: montarArcossolio,
  seloDeCristal: montarSeloDeCristal,
  ponteDePedraQuebrada: montarPonteDePedraQuebrada,
  ponteDeTabuasQuebrada: montarPonteDeTabuasQuebrada,
  calcadaSobreAgua: montarCalcadaSobreAgua,
  muroEmRuina: montarMuroEmRuina,
  pedestalEntalhado: montarPedestalEntalhado,
  colunaComGlifos: montarColunaComGlifos,
  estelaMaia: montarEstelaMaia,
  cabanaDeLajes: montarCabanaDeLajes,
  tanqueComBorda: montarTanqueComBorda,
  piramideEmDegraus: montarPiramideEmDegraus,
  topoDoTemplo: montarTopoDoTemplo,
  cabecaColossal: montarCabecaColossal,
  idoloDourado: montarIdoloDourado,
  cascataEmDegraus: montarCascataEmDegraus,
  ponteSobrePilares: montarPonteSobrePilares,
  catreDesarrumado: montarCatreDesarrumado,
  camaDeCaixotes: montarCamaDeCaixotes,
  mesaDeCaixote: montarMesaDeCaixote,
  cadeiraRemendada: montarCadeiraRemendada,
  bancoCorrido: montarBancoCorrido,
  cortinaDePassagem: montarCortinaDePassagem,
  trouxaDeRoupa: montarTrouxaDeRoupa,
  passarelaDeTabuas: montarPassarelaDeTabuas,
  vasoComPiaDeAco: montarVasoComPiaDeAco,
  mesinhaDeCela: montarMesinhaDeCela,
  mesaDePatio: montarMesaDePatio,
  chuveiroColetivo: montarChuveiroColetivo,
  armarioDeVestiario: montarArmarioDeVestiario,
  cadeiraDePlastico: montarCadeiraDePlastico,
  maquinaDeLavar: montarMaquinaDeLavar,
  leitoHospitalar: montarLeitoHospitalar,
  mesaComComputador: montarMesaComComputador,
  cercaDeAlambrado: montarCercaDeAlambrado,
  arquibancadaDePedra: montarArquibancadaDePedra,
  fossoDeArena: montarFossoDeArena,
  balaustradaDeCamarote: montarBalaustradaDeCamarote,
  pocoDeSangue: montarPocoDeSangue,
  velaNoPires: montarVelaNoPires,
  salamandra: montarSalamandra,
  monteDeEntulho: montarMonteDeEntulho,
  camaDeTrapos: montarCamaDeTrapos,
  // O plano de arte por tema de 28/11/2026. A lâmina é a PARADA (a parte parada e o braço a prumo, juntos): a
  // imagem do catálogo e a de "menos movimento".
  placaDePressao: montarPlacaDePressao,
  escadaDeMao: montarEscadaDeMao,
  correntePendurada: montarCorrentePendurada,
  portaoDeJaula: montarPortaoDeJaula,
  laminaPendular: montarLaminaPendularParada,
  pecaDeXadrez: montarPecaDeXadrez,
  // A onda 2 (L04 a L06). A fonte de parede é a CORRENDO numa imagem só (a pedra, a água e o fio em repouso): a
  // imagem do catálogo e a de "menos movimento"; o fio que corre por cima é do animador (`pixi/fioDeAgua.ts`).
  carrinhoDeMina: montarCarrinhoDeMina,
  trilhoDeMina: montarTrilhoDeMina,
  escoraDeMina: montarEscoraDeMina,
  pilhaDeMinerio: montarPilhaDeMinerio,
  cano: montarCano,
  saidaDeEsgoto: montarSaidaDeEsgoto,
  comporta: montarComporta,
  fonteDeParede: montarFonteDeParedeCorrendo,
  // A onda 3 (L07): a 1ª versão de cada um (a encostada, o tronco, a casinha vazia).
  rodaDeCarroca: montarRodaDeCarroca,
  bancoDeTronco: montarBancoDeTronco,
  casinhaDeCachorro: montarCasinhaDeCachorro,
  // L08: o boneco clássico, o iglu inteiro e o trenó de carga.
  bonecoDeNeve: montarBonecoDeNeve,
  iglu: montarIglu,
  treno: montarTreno,
  // L09. O portal é a imagem INTEIRA da 1ª versão (a parte parada e o redemoinho em repouso): a do catálogo e a de
  // "menos movimento"; no mapa, a parte parada e o redemoinho por cima, no animador `girar` (`pecasQueMexem.ts`).
  portalMagico: montarPortalMagicoInfernal,
  respiradouroVulcanico: montarRespiradouroVulcanico,
  estacaComCranio: montarEstacaComCranio,
  pilarDeOssos: montarPilarDeOssos,
  // L10. Cada um é a imagem INTEIRA da 1ª versão (a parte parada e a peça que mexe em repouso), como o portal: a do
  // catálogo. No mapa (29/11/2026), a parte parada e, por cima, as rodas, os ponteiros, os anéis e o pêndulo nos
  // animadores `girar` e `oscilar`, e o vapor no `vapor` (`pecasQueMexem.ts`, `pixi/pecasQueMexem.ts`).
  engrenagem: montarEngrenagemSimples,
  relogioDePe: montarRelogioDePeClassico,
  caldeiraAVapor: montarCaldeiraAVapor,
  automato: montarAutomato,
  mostradorDeRelogio: montarMostradorDeRelogioInteiro,
  esferaArmilar: montarEsferaArmilarInteira,
  painelDeValvulas: montarPainelDeValvulas,
  // L11, a cidade moderna. A 1ª versão de cada um (o poste Simples, o semáforo Verde, a placa Pare, a Lixeira, o Sedã
  // e o Cone).
  posteDeLuzModerno: montarPosteDeLuzModerno,
  semaforo: montarSemaforo,
  hidrante: montarHidrante,
  placaDeTransito: montarPlacaDeTransito,
  lixeiraDeRua: montarLixeiraDeRua,
  carroModerno: montarCarroModerno,
  coneDeTransito: montarConeDeTransito,
  pontoDeOnibus: montarPontoDeOnibus,
  // L12, o deserto. A esfinge é a Inteira e a coluna, a Inteira (a 1ª versão de cada).
  esfinge: montarEsfinge,
  colunaEgipcia: montarColunaEgipcia,
  barracaDeEspeciarias: montarBarracaDeEspeciarias,
  ossadaGigante: montarOssadaGigante,
  // A pintura de parede (28/11/2026): a Paisagem; as outras e a imagem do mestre são versões (`versoes/pinturaVersoes.ts`).
  pintura: montarPintura,
  // As alavancas (07/12/2026): só enfeite, sem versões e sem nada que mexa.
  alavancaDeParede: montarAlavancaDeParede,
  alavancaDeChao: montarAlavancaDeChao,
  painelDeAlavancas: montarPainelDeAlavancas,
  manivelaDeValvula: montarManivelaDeValvula,
  // O esgoto (08/12/2026): só cenário, sem versões e sem nada que mexa.
  fungosPequenos: montarFungosPequenos,
  fungosMedios: montarFungosMedios,
  fungosGrandes: montarFungosGrandes,
  degrausParaOCanal: montarDegrausParaOCanal,
  cisterna: montarCisterna,
} as const satisfies Record<TipoMobilia, MontarMovel>

export type TipoComTextura = keyof typeof MONTADORES

/**
 * Px de MUNDO por casa que a imagem supõe. `drawPropSilhouettes` não recebe a
 * grade do mapa (a assinatura é fixa, e quem a chama no jogador é
 * `PlayerView.tsx`, arquivo quente), então a pegada em casas sai do tamanho do
 * objeto sobre a grade padrão do app (50 px, a mesma de `ladoNoChao` em `lib/itemNoMapa.ts`).
 * Em mapa de outra grade a imagem NÃO é só esticada: o desenho é feito para a
 * pegada em casas de 50 px, e o que se repete por casa sai mais denso ou mais
 * ralo. Medido: na grade 70 o tapete 3 x 2 (210 x 140 px) é desenhado como
 * 4,2 x 2,8 casas, com 2,8 losangos da borda por casa do mapa em vez de 2 (o
 * tapete longo da MT5 herda isso). A cerca não: os mourões tomam a espessura
 * dela como régua (`geometriaDaCerca`).
 */
export const GRADE_DE_REFERENCIA = 50

/** Pixels da imagem por px do protótipo no nível 1, 2 ou 3: o nível é pixels da imagem por px de mundo. */
export function escalaDoNivel(nivel: number): number {
  return (nivel * GRADE_DE_REFERENCIA) / G
}

/** Os tipos que têm desenho com textura, na ordem do catálogo: os 11. */
export const TIPOS_COM_TEXTURA: readonly TipoComTextura[] = [
  'barril', 'caixa', 'bau', 'catre', 'mesa', 'cadeira', 'cerca', 'armario', 'aparador', 'fogueira', 'tapete',
  'mesaQuadrada', 'mesaRedonda', 'lapide', 'vaso', 'lampiao', 'quadroDeAvisos', 'poco', 'barraca', 'carroca',
  'sebe', 'jardineira', 'arcoDoPortao', 'placaDeSeta', 'tapeteLongo', 'fogo',
  'fogao', 'geladeira', 'pia', 'balcao', 'pratos', 'privada', 'sofa', 'poltrona',
  'lareira', 'fornalha', 'bigorna', 'balde',
  'troncos', 'feno',
  'chafariz',
  'cataVento', 'moinho', 'cataVentoBrinquedo',
  'ponte',
  'cova', 'caixao', 'caixaoAberto',
  'destrocosDeMadeira', 'sucataChapas', 'sucataEngrenagens', 'sucataTambores', 'campinho',
  'bonecoDeTreino', 'pilar', 'altar', 'estanteDeLivros', 'sacosDeGrao', 'bancoDePraca', 'escombrosDePedra', 'canhao',
  'guardaRoupa', 'caldeirao', 'fornoDePao', 'prateleiraDeDeposito', 'estatua', 'pedrasERochas', 'mausoleu', 'alvoDeArcoEFlecha',
  'bancaDeFrutas', 'toldoListrado', 'bancadaDeFerramentas', 'pedraDeAmolar', 'suporteDeArmas', 'espantalho', 'cocho', 'ossos', 'antenaParabolica',
  'escrivaninha', 'criadoMudo', 'camaDeCasal', 'berco', 'banqueta', 'biombo', 'piano', 'candelabroDeChao',
  'banheira', 'tinaDeMadeira', 'lavatorioComJarro', 'prateleiraDePotes', 'mesaDeCorte', 'ganchoComCarne',
  'pilhaDeCaixas', 'barrisDeitados', 'tonelDeAdega', 'anforasDeBarro', 'cestoDeVime', 'cofre',
  'varalDeRoupa', 'horta', 'canteiroDeFlores', 'muroBaixoDePedra', 'tocoDeArvore', 'carrinhoDeMao', 'placaDeLoja',
  'cruzDeMadeira', 'anjoDePedra', 'cercaDeFerro', 'paCravada', 'velasEOferendas', 'arvoreSeca',
  'balancaDeMercador', 'tendaDeAdivinha', 'gaiolaComAves', 'rolosDeTecido', 'palcoDeBardo', 'barrilDePeixe',
  'fole', 'manequimComArmadura', 'pilhaDeLingotes', 'serra', 'galinheiro', 'colmeia', 'arado', 'tocoComMachado', 'plantacaoEmFileiras',
  'carrocaQuebrada', 'barrilQuebrado', 'caixaQuebrada', 'vigaCaida', 'armaduraEnferrujada', 'mesaDeJogo', 'ringueDeLuta', 'balanco', 'mesaDeSinuca',
  'ancora', 'cordasEnroladas', 'timao', 'bote', 'redeDePesca', 'pier', 'caixoteDePeixe', 'armaduraDespedacada', 'armadura',
  'braseiro', 'celaComGrade', 'corrente', 'armadilhaDeEspinhos', 'circuloMagico', 'blocoDeInscricoesAzul', 'blocoDeInscricoesVermelho', 'blocoDeInscricoesDourado',
  'potroDeTortura', 'damaDeFerro', 'troncoDePrisioneiro', 'gaiolaSuspensa', 'cadeiraDeInterrogatorio', 'mesaDeInstrumentos', 'sangueNoChao',
  'estanteDePocoes', 'bolaDeCristal', 'pedestalComLivro',
  'barraDeOuro', 'monteDeOuro', 'moedaDeOuro', 'monteDeMoedasDeOuro', 'diamante', 'monteDeDiamantes', 'joia', 'monteDeJoias',
  'teiaDeAranha', 'tochaDeParede', 'tochaDePe', 'cranio', 'tenda', 'torreDePedra', 'torreDeVigia',
  'tronoReal', 'camaDeDossel', 'estandarteDePe', 'tapecariaDeParede', 'lustreDeVelas', 'panoplia',
  'mesaDeBanquete', 'bancosDeCapela', 'mesaDeGuerra', 'poleiroDeFalcao', 'aljavasEFlechas',
  'catapulta', 'balista', 'arieteComTeto', 'escadaDeCerco',
  'cavaloDeFrisa', 'pilhaDeBalasDeCanhao', 'tachoDeOleoQuente', 'sacosDeAreia', 'caixasDeMunicao', 'ouricoAntitanque',
  'arameFarpado', 'barreiraDeConcreto', 'cancelaListrada', 'beliche', 'armarioDeFerro', 'radioDeCampanha',
  'holofote', 'redeDeCamuflagem', 'metralhadoraNoTripe', 'paletesDeMadeira', 'gerador', 'mastroComBandeira',
  'caracolTelefone', 'caracolTelefoneCamera', 'caracolTelefoneDourado', 'cartazDeProcurado', 'frutaDeEspirais', 'bandeiraPirata',
  'mesaDeNavegacao', 'laranjeiraEmCanteiro',
  'pratoDeCarne', 'pranchaDoNavio', 'esqueletoDePeixe', 'navioNaGarrafa', 'conchaMagica', 'lanternaDePedra',
  'balcaoDeTaverna', 'alvoDeDardos', 'mesaDeQuedaDeBraco', 'varalDeBandeirinhas', 'varalDeLanternas', 'mastroDeFitas',
  'caixaDeFogosDeArtificio', 'barracaDeJogosDaFeira', 'barracaDeEspetinho', 'churrasqueira', 'harpa', 'tambores',
  'redeDeDormir', 'guardaSolComEspreguicadeira', 'toalhaDePiquenique', 'xadrezDeJardim', 'bolicheDeGrama', 'gangorra',
  'escorregador', 'aquario', 'ofuro', 'telescopio', 'globoTerrestre', 'pebolim',
  'arquibancadaDeTorneio', 'licaDeJusta', 'posteDeAmarrarCavalos', 'bueiro', 'relogioDeSol', 'sinoNoSuporte',
  'tearDePedal', 'rocaDeFiar', 'lagarDeUva', 'moDePedra', 'liteira',
  'ponteLevadica',
  'portaoComGradeLevadica', 'torreDeCerco', 'estatuaEquestre', 'obelisco', 'forcaComCadafalso', 'torreDoSino',
  'guarita', 'bunkerDeConcreto', 'conteiner', 'tendaMilitar', 'caixaDAguaElevada', 'torreDeRadio', 'tanqueDeCombustivel',
  'farol', 'coreto', 'guindasteDePorto', 'posteComRelogio', 'quiosque',
  'rodaDagua', 'pombal', 'baiaDeCavalo', 'siloDeGraos', 'chiqueiroCercado',
  'carrossel', 'tendaDeCirco', 'rodaGigante', 'casaNaArvore', 'pergolaComTrepadeira', 'portalTorii',
  'muroDeFogo',
  'vasoSanitarioModerno', 'bide', 'boxDeChuveiro', 'banheiraModerna', 'gabineteDeBanheiro', 'armarioDeBanheiro',
  'toalheiro', 'cestoDeRoupa', 'prateleiraDeFrascos', 'lixeiraDePedal', 'tapeteDeBanheiro', 'portaPapel',
  'mesaDeAutopsia', 'macaComLencol', 'camaraFrigorifica', 'esterilizador', 'luminariaArticulada',
  'bandejaDeInstrumentos', 'mesaDeLaboratorio', 'panelasEBacias', 'cadeiraGiratoria', 'maquinaDeEscrever',
  'elevadorAntigo', 'alcapao', 'deckDeMadeira', 'colunaQuebrada', 'altarRedondo', 'lajeDeSacrificio', 'tumuloDePedra',
  'carroAntigo', 'prateleiraDeToalhas', 'cadeiraDeEspaldarAlto', 'centroDeMesa', 'lapideTorta',
  // Leva E2 de 16/11/2026: a torre do dragão (Castelo) e a montanha em três tamanhos (Natureza e relevo).
  'torreDoDragao', 'montanhaPequena', 'montanhaMedia', 'montanhaGrande',
  // A estátua de cavalo (21/11/2026), com e sem o pedestal.
  'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal',
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md).
  'cadeiraDeFerro', 'mesaDeFerro', 'catreDeFerro', 'esteiraDePalha', 'baldeDeDejetos', 'grilhoesDeParede',
  'bolaDeFerroComCorrente', 'latrinaDeCela', 'bancoDePedra', 'mesaDoCarcereiro', 'quadroDeChaves', 'jaulaDeChao',
  'raloDeMasmorra', 'bauDeFerro', 'tabuaDePregos', 'cepoDoCarrasco', 'posteDeAcoite', 'gradeDeCorredor',
  'corpoAmortalhado', 'pranchaDeTortura', 'braseiroComFerros', 'fossoDeBrasas', 'rodaDeTortura', 'guilhotina',
  'pertencesConfiscados', 'guinchoDeCorrente', 'fossoDoSalao', 'pilarComBraseiro', 'lanternaGradeada', 'globoDeLuzRubra',
  'seloDeOrbitas', 'plataformaDeRitual', 'gargula', 'estatuaDeBesta', 'estatuaEncapuzada', 'ponteDeCorrente',
  'sarcofagoEntreaberto', 'sarcofagoDeBronze', 'caixaoDeFerro', 'lajeTumular', 'nichoFunerario', 'colunaLisa',
  'pilastraQuadrada', 'urnaFuneraria', 'columbario', 'estradoEmMeiaLua', 'sarcofagoDeCristais', 'relicarioDeCristal',
  'lajeTumularAcesa', 'pedestalComCristal', 'arandelaDeCristal', 'braseiroDeChamaFria', 'ossario', 'arcossolio',
  'seloDeCristal', 'ponteDePedraQuebrada', 'ponteDeTabuasQuebrada', 'calcadaSobreAgua', 'muroEmRuina', 'pedestalEntalhado',
  'colunaComGlifos', 'estelaMaia', 'cabanaDeLajes', 'tanqueComBorda', 'piramideEmDegraus', 'topoDoTemplo',
  'cabecaColossal', 'idoloDourado', 'cascataEmDegraus', 'ponteSobrePilares', 'catreDesarrumado', 'camaDeCaixotes',
  'mesaDeCaixote', 'cadeiraRemendada', 'bancoCorrido', 'cortinaDePassagem', 'trouxaDeRoupa', 'passarelaDeTabuas',
  'vasoComPiaDeAco', 'mesinhaDeCela', 'mesaDePatio', 'chuveiroColetivo', 'armarioDeVestiario', 'cadeiraDePlastico',
  'maquinaDeLavar', 'leitoHospitalar', 'mesaComComputador', 'cercaDeAlambrado', 'arquibancadaDePedra', 'fossoDeArena',
  'balaustradaDeCamarote', 'pocoDeSangue', 'velaNoPires', 'salamandra', 'monteDeEntulho', 'camaDeTrapos',
  'placaDePressao', 'escadaDeMao', 'correntePendurada', 'portaoDeJaula', 'laminaPendular', 'pecaDeXadrez',
  'carrinhoDeMina', 'trilhoDeMina', 'escoraDeMina', 'pilhaDeMinerio', 'cano', 'saidaDeEsgoto', 'comporta', 'fonteDeParede',
  'rodaDeCarroca', 'bancoDeTronco', 'casinhaDeCachorro', 'bonecoDeNeve', 'iglu', 'treno',
  'portalMagico', 'respiradouroVulcanico', 'estacaComCranio', 'pilarDeOssos',
  'engrenagem', 'relogioDePe', 'caldeiraAVapor', 'automato', 'mostradorDeRelogio', 'esferaArmilar', 'painelDeValvulas',
  'posteDeLuzModerno', 'semaforo', 'hidrante', 'placaDeTransito', 'lixeiraDeRua', 'carroModerno', 'coneDeTransito', 'pontoDeOnibus',
  'esfinge', 'colunaEgipcia', 'barracaDeEspeciarias', 'ossadaGigante',
  'pintura',
  'alavancaDeParede', 'alavancaDeChao', 'painelDeAlavancas', 'manivelaDeValvula',
  'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'degrausParaOCanal', 'cisterna',
]

export function temTextura(tipo: TipoMobilia | undefined): tipo is TipoComTextura {
  return TIPOS_COM_TEXTURA.some((t) => t === tipo)
}

/** O que define a imagem de um móvel. Móveis com o mesmo desenho dividem a mesma imagem. */
export interface DesenhoDoMovel {
  readonly tipo: TipoComTextura
  readonly lado: LadoDoMovel
  /** Uma opção por lugar, na ordem de `LUGARES_DE_MATERIAL[tipo]`. */
  readonly materiais: readonly OpcaoDeMaterial[]
  /** Pegada em casas (largura e altura do objeto, sem giro). */
  readonly casasW: number
  readonly casasH: number
  /** Semente do veio: inteira, a mesma para o mesmo desenho. */
  readonly semente: number
  /** Só no tapete: retangular (o padrão) ou redondo. */
  readonly forma?: FormaDoTapete
  /** Só na cerca: a volta em graus (0 ou ausente = reta). */
  readonly curva?: number
  /** Só na lápide: o desenho (0, 1 ou 2), do hash do id do objeto (`varianteDaLapide`). Nos pratos, a forma (`varianteDosPratos`); nos troncos e no feno, a forma (`varianteDaPilha`). */
  readonly variante?: number
  /**
   * O giro do objeto em quartos de volta (90, 180 ou 270; ausente = 0), na
   * placa de seta e nos móveis derivados da 3/4, nas duas vistas
   * (`giroDaImagem`). A cena sai pintada já girada, com a sombra e a luz no
   * lugar de sempre; a tela gira a imagem só pelo que sobra.
   */
  readonly giro?: number
  /**
   * Vista 3/4 do mapa (MT11, `tresQuartos.ts`): o tampo sobe e a frente
   * aparece embaixo. Ausente = "de cima com volume".
   */
  readonly vista?: 'tres-quartos'
  /** Só no muro de fogo: o traço do mestre, em frações 0..1 da pegada (ausente = a reta pelo meio). */
  readonly tracado?: readonly PontoDoMuro[]
  /**
   * A VERSÃO dentro do objeto (I0-a, `lib/mobilia/versoes.ts`): o id gravado em `Prop.mobiliaVersao`. Ausente = a
   * 1ª, o desenho de `MONTADORES`. Separada da `variante` (o fogo, a pilha, a lápide), que segue para o contexto.
   */
  readonly versao?: string
  /**
   * Só no MÓVEL QUE MEXE (I0-e ligado em 29/11/2026, `pecasQueMexem.ts`): `parada` = só a parte parada (a que fica no
   * mapa), `peca:<i>` = só a i-ésima peça que mexe, em repouso (a imagem que a tela gira, balança ou acende por cima).
   * Ausente = a imagem inteira, a de sempre (catálogo, folha, 3/4).
   */
  readonly parte?: ParteDoMovel
}

/**
 * A parte do móvel que mexe que a imagem pinta (`DesenhoDoMovel.parte`). `sombra:<i>` (29/11/2026) = só a sombra que
 * a i-ésima peça projeta na parte parada (`Cena.soASombraProjetada`): a tela a gira junto com a peça.
 */
export type ParteDoMovel = 'parada' | `peca:${number}` | `sombra:${number}`

/** A parte é a sombra projetada de uma peça? */
function ehSombraDaPeca(parte: ParteDoMovel | undefined): parte is `sombra:${number}` {
  return parte !== undefined && parte.startsWith('sombra:')
}

/** Não pinta nada: a peça pedida não existe nesta versão (a imagem sai vazia, transparente). */
const NADA: MontarMovel = () => undefined

/** O montador da parte pedida, ou o de sempre sem parte (ou se o tipo não mexe nesta versão). */
function montadorDaParte(d: DesenhoDoMovel): MontarMovel {
  const inteira = montadorDaVersao(d.tipo, d.versao) ?? MONTADORES[d.tipo]
  if (d.parte === undefined) return inteira
  const mexe = movelQueMexe(d.tipo, d.versao)
  if (mexe === null) return inteira
  if (d.parte === 'parada') return mexe.parada
  // A peça e a sombra dela saem do mesmo montador; a sombra só projeta (`montarCena`).
  const indice = Number(d.parte.slice(d.parte.indexOf(':') + 1))
  return mexe.pecas[indice]?.montar ?? NADA
}

/**
 * O material de cada lugar. Opção fora da lista do lugar vira o padrão; as
 * que usam a madeira do móvel (`mesma` da cadeira, `varas` da cerca) viram a
 * madeira escolhida. A fogueira e o tapete não têm madeira, mas também não têm
 * essas opções.
 */
function materiaisDoDesenho(d: DesenhoDoMovel): MateriaisDoMovel {
  const lugares = LUGARES_DE_MATERIAL[d.tipo]
  const ids = lugares.map((lugar, i) => {
    const escolhida = d.materiais[i]
    return escolhida !== undefined && lugar.opcoes.includes(escolhida) ? escolhida : lugar.padrao
  })
  // Quem tem `mesma` ou `varas` tem o lugar `madeira`, e as opções dele são todas madeiras de verdade.
  const daMadeira = ids.find((_id, i) => lugares[i].id === 'madeira')
  const madeira = daMadeira !== undefined && ehMaterial(daMadeira) ? daMadeira : 'carvalho'
  const m: Record<string, MaterialDaPeca> = {}
  lugares.forEach((lugar, i) => {
    const id = ids[i]
    m[lugar.id] = materialDaPeca(ehMaterial(id) ? id : madeira)
  })
  return m
}

/** Os tipos com conta cara antes das peças: o raster anda com ela nas fatias da fila antes de montar a cena. */
const PREPAROS: Partial<Record<TipoComTextura, PrepararCena>> = {
  montanhaPequena: prepararMontanhaPequena,
  montanhaMedia: prepararMontanhaMedia,
  montanhaGrande: prepararMontanhaGrande,
}

/**
 * O que `montarCena(d)` precisa calcular antes, em passos curtos (a montanha: o relevo, dezenas de ms na grande).
 * `null` = nada a preparar: a cena sai barata e pode ser montada já. Depois do último passo, `montarCena(d)` só lê
 * o que o preparo guardou.
 */
export function preparoDaCena(d: DesenhoDoMovel): Generator<void, void, void> | null {
  const preparar = PREPAROS[d.tipo]
  return preparar === undefined ? null : preparar(d.casasW * G, d.casasH * G, d.giro ?? 0, d.vista)
}

/** As peças e as sombras do móvel, em px do protótipo, centradas na origem. */
export function montarCena(d: DesenhoDoMovel): Cena {
  const w = d.casasW * G
  const h = d.casasH * G
  const cena: Cena = { partes: [], sombras: [] }
  const contexto = { w, h, hw: w / 2, hh: h / 2, g: G, lado: d.lado, m: materiaisDoDesenho(d), peca: criarPecas(d.semente), forma: d.forma ?? 'retangular', curva: d.curva ?? 0, variante: d.variante ?? 0, giro: d.giro ?? 0, tracado: d.tracado, vista: d.vista }
  // A VERSÃO (I0-a, 28/11/2026): o desenho dela, se o tipo tem (`versoes/index.ts`); senão o de sempre. No móvel que
  // mexe (I0-e, 29/11/2026), a parte pedida: a parada ou uma das peças.
  montadorDaParte(d)(contexto, cena)
  // O quarto de volta é pintado NAS DUAS VISTAS (achado V2 de 12/11/2026): a forma das sombras gira com a cena e o
  // deslocamento delas entra depois, na pintura, então a sombra cai sempre para baixo à direita. Na 3/4 é pintado
  // antes de subir o tampo (a frente fica embaixo na tela). A placa já pinta o dela no desenho.
  const girada = pintaOGiroNaTresQuartos(d.tipo, d.lado) ? girarCena(cena, (d.giro ?? 0) / 90) : cena
  // A sombra projetada da peça (29/11/2026): as partes dela só projetam, e o chão fica na imagem da peça. Ela só cai
  // no que fica embaixo da peça em repouso: a parte parada e as peças de antes dela (a de cima escurece a de baixo).
  if (ehSombraDaPeca(d.parte)) {
    const indice = Number(d.parte.slice('sombra:'.length))
    const sobre = [...montarCena({ ...d, parte: 'parada' }).partes]
    for (let j = 0; j < indice; j += 1) sobre.push(...montarCena({ ...d, parte: `peca:${j}` }).partes)
    return { ...girada, sombras: [], soASombraProjetada: { sobre } }
  }
  if (d.vista !== 'tres-quartos') return girada
  return cenaEmTresQuartos(girada, perfilDoTresQuartos(d.tipo, d.lado), contexto.peca)
}

/** A imagem inteira de uma vez, em `S` pixels por px do protótipo (teste e folha de contato). */
export function pintarMovel(d: DesenhoDoMovel, S: number): { limites: LimitesDaImagem; pixels: Uint8ClampedArray } {
  return pintarCena(montarCena(d), S)
}
