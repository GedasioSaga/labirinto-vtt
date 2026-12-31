/**
 * OS DESENHOS DOS MÓVEIS DA ARTE NOVA (22/12/2026, item 16): o montador de cada um (a 1ª versão) e as versões dele. A
 * ficha está em `lib/mobilia/doMovelDaArteNova/moveis.ts`; `montadoresSegundaMetade.ts` e `versoes/index.ts` juntam
 * estas duas listas às de sempre.
 */
import type { IdDaArteNova } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { MontarMovel } from '../contexto'
import type { VersoesDesenhadas } from '../versoes'
import { montarCaixaReforcada } from '../caixaReforcada'
import { versoesDaCaixaReforcada } from '../versoes/caixaReforcadaVersoes'
import { montarPilhaTortaDeCaixotes } from '../pilhaTortaDeCaixotes'
import { versoesDaPilhaTortaDeCaixotes } from '../versoes/pilhaTortaDeCaixotesVersoes'
import { montarCaixoteNevado } from '../caixoteNevado'
import { versoesDoCaixoteNevado } from '../versoes/caixoteNevadoVersoes'
import { montarSacosEmPilha } from '../sacosEmPilha'
import { versoesDosSacosEmPilha } from '../versoes/sacosEmPilhaVersoes'
import { montarVasosDeBarro } from '../vasosDeBarro'
import { versoesDosVasosDeBarro } from '../versoes/vasosDeBarroVersoes'
import { montarCaixoteAberto } from '../caixoteAberto'
import { versoesDoCaixoteAberto } from '../versoes/caixoteAbertoVersoes'
import { montarFardoAmarrado } from '../fardoAmarrado'
import { versoesDoFardoAmarrado } from '../versoes/fardoAmarradoVersoes'
import { montarTapeteRedondo } from '../tapeteRedondo'
import { versoesDoTapeteRedondo } from '../versoes/tapeteRedondoVersoes'
import { montarTapeteLiso } from '../tapeteLiso'
import { versoesDoTapeteLiso } from '../versoes/tapeteLisoVersoes'
import { montarTapeteRasgado } from '../tapeteRasgado'
import { versoesDoTapeteRasgado } from '../versoes/tapeteRasgadoVersoes'
import { montarPeleDeAnimal } from '../peleDeAnimal'
import { versoesDaPeleDeAnimal } from '../versoes/peleDeAnimalVersoes'
import { montarLampiaoDeMesa } from '../lampiaoDeMesa'
import { versoesDoLampiaoDeMesa } from '../versoes/lampiaoDeMesaVersoes'
import { montarGarrafas } from '../garrafas'
import { versoesDasGarrafas } from '../versoes/garrafasVersoes'
import { montarCestaDePao } from '../cestaDePao'
import { versoesDaCestaDePao } from '../versoes/cestaDePaoVersoes'
import { montarPapeisETinteiro } from '../papeisETinteiro'
import { versoesDosPapeisETinteiro } from '../versoes/papeisETinteiroVersoes'
import { montarPilhaDeLivros } from '../pilhaDeLivros'
import { versoesDaPilhaDeLivros } from '../versoes/pilhaDeLivrosVersoes'
import { montarLivroAberto } from '../livroAberto'
import { versoesDoLivroAberto } from '../versoes/livroAbertoVersoes'
import { montarMapaAberto } from '../mapaAberto'
import { versoesDoMapaAberto } from '../versoes/mapaAbertoVersoes'
import { montarFerramentasSoltas } from '../ferramentasSoltas'
import { versoesDasFerramentasSoltas } from '../versoes/ferramentasSoltasVersoes'
import { montarMoedasEmPilha } from '../moedasEmPilha'
import { versoesDasMoedasEmPilha } from '../versoes/moedasEmPilhaVersoes'
import { montarPedraDesabada } from '../pedraDesabada'
import { versoesDoPedraDesabada } from '../versoes/pedraDesabadaVersoes'
import { montarTeiaEsticada } from '../teiaEsticada'
import { versoesDaTeiaEsticada } from '../versoes/teiaEsticadaVersoes'
import { montarCasuloDeTeia } from '../casuloDeTeia'
import { versoesDoCasuloDeTeia } from '../versoes/casuloDeTeiaVersoes'
import { montarFrascosDeRemedio } from '../frascosDeRemedio'
import { versoesDosFrascosDeRemedio } from '../versoes/frascosDeRemedioVersoes'
import { montarBocaDeCaverna } from '../bocaDeCaverna'
import { versoesDaBocaDeCaverna } from '../versoes/bocaDeCavernaVersoes'
import { montarTroncoComprido } from '../troncoComprido'
import { versoesDoTroncoComprido } from '../versoes/troncoCompridoVersoes'
import { montarCamaDesfeita } from '../camaDesfeita'
import { versoesDaCamaDesfeita } from '../versoes/camaDesfeitaVersoes'
import { montarMesaVelha } from '../mesaVelha'
import { versoesDaMesaVelha } from '../versoes/mesaVelhaVersoes'
import { montarCadeiraTombada } from '../cadeiraTombada'
import { versoesDaCadeiraTombada } from '../versoes/cadeiraTombadaVersoes'
import { montarVelasEmPunhado } from '../velasEmPunhado'
import { versoesDasVelasEmPunhado } from '../versoes/velasEmPunhadoVersoes'
import { montarCasticalDeTresVelas } from '../casticalDeTresVelas'
import { versoesDoCasticalDeTresVelas } from '../versoes/casticalDeTresVelasVersoes'
import { montarLareiraDeCima } from '../lareiraDeCima'
import { versoesDaLareiraDeCima } from '../versoes/lareiraDeCimaVersoes'
import { montarPilarComTampa } from '../pilarComTampa'
import { versoesDoPilarComTampa } from '../versoes/pilarComTampaVersoes'
import { montarMuroQuebrado } from '../muroQuebrado'
import { versoesDoMuroQuebrado } from '../versoes/muroQuebradoVersoes'
import { montarColunaTombada } from '../colunaTombada'
import { versoesDaColunaTombada } from '../versoes/colunaTombadaVersoes'
import { montarCercaDeViga } from '../cercaDeViga'
import { versoesDoCercaDeViga } from '../versoes/cercaDeVigaVersoes'
import { montarGuardaCorpoDeMadeira } from '../guardaCorpoDeMadeira'
import { versoesDoGuardaCorpoDeMadeira } from '../versoes/guardaCorpoDeMadeiraVersoes'
import { montarPalicadaDeToras } from '../palicadaDeToras'
import { versoesDoPalicadaDeToras } from '../versoes/palicadaDeTorasVersoes'
import { montarPierTorto } from '../pierTorto'
import { versoesDoPierTorto } from '../versoes/pierTortoVersoes'
import { montarPosteDeTora } from '../posteDeTora'
import { versoesDoPosteDeTora } from '../versoes/posteDeToraVersoes'
import { montarCordaSolta } from '../cordaSolta'
import { versoesDaCordaSolta } from '../versoes/cordaSoltaVersoes'
import { montarCordaEsticada } from '../cordaEsticada'
import { versoesDaCordaEsticada } from '../versoes/cordaEsticadaVersoes'
import { montarPicaretaEPa } from '../picaretaEPa'
import { versoesDaPicaretaEPa } from '../versoes/picaretaEPaVersoes'
import { montarVagoneteTombado } from '../vagoneteTombado'
import { versoesDoVagoneteTombado } from '../versoes/vagoneteTombadoVersoes'
import { montarSacoDeDormir } from '../sacoDeDormir'
import { versoesDoSacoDeDormir } from '../versoes/sacoDeDormirVersoes'
import { montarFogueiraApagada } from '../fogueiraApagada'
import { versoesDaFogueiraApagada } from '../versoes/fogueiraApagadaVersoes'
import { montarBarcoNaufragado } from '../barcoNaufragado'
import { versoesDoBarcoNaufragado } from '../versoes/barcoNaufragadoVersoes'
import { montarMastroDeCima } from '../mastroDeCima'
import { versoesDoMastroDeCima } from '../versoes/mastroDeCimaVersoes'
import { montarMesaDeAlquimia } from '../mesaDeAlquimia'
import { versoesDaMesaDeAlquimia } from '../versoes/mesaDeAlquimiaVersoes'
import { montarFitaDeIsolamento } from '../fitaDeIsolamento'
import { versoesDaFitaDeIsolamento } from '../versoes/fitaDeIsolamentoVersoes'
import { montarMarcadorDeProva } from '../marcadorDeProva'
import { versoesDoMarcadorDeProva } from '../versoes/marcadorDeProvaVersoes'
import { montarContornoDeGiz } from '../contornoDeGiz'
import { versoesDoContornoDeGiz } from '../versoes/contornoDeGizVersoes'
import { montarCapsulasNoChao } from '../capsulasNoChao'
import { versoesDasCapsulasNoChao } from '../versoes/capsulasNoChaoVersoes'
import { montarPegadasNoChao } from '../pegadasNoChao'
import { versoesDasPegadasNoChao } from '../versoes/pegadasNoChaoVersoes'
import { montarMaletaDePericia } from '../maletaDePericia'
import { versoesDaMaletaDePericia } from '../versoes/maletaDePericiaVersoes'
import { montarMarcaDeArrasto } from '../marcaDeArrasto'
import { versoesDaMarcaDeArrasto } from '../versoes/marcaDeArrastoVersoes'
import { montarManchaDeLuminol } from '../manchaDeLuminol'
import { versoesDaManchaDeLuminol } from '../versoes/manchaDeLuminolVersoes'
import { montarPistolaNoChao } from '../pistolaNoChao'
import { versoesDaPistolaNoChao } from '../versoes/pistolaNoChaoVersoes'
import { montarCelularNoChao } from '../celularNoChao'
import { versoesDoCelularNoChao } from '../versoes/celularNoChaoVersoes'
import { montarMesaDeEscritorio } from '../mesaDeEscritorio'
import { versoesDaMesaDeEscritorio } from '../versoes/mesaDeEscritorioVersoes'
import { montarGaveteiroDeArquivo } from '../gaveteiroDeArquivo'
import { versoesDoGaveteiroDeArquivo } from '../versoes/gaveteiroDeArquivoVersoes'
import { montarQuadroDeInvestigacao } from '../quadroDeInvestigacao'
import { versoesDoQuadroDeInvestigacao } from '../versoes/quadroDeInvestigacaoVersoes'
import { montarMesaDeInterrogatorio } from '../mesaDeInterrogatorio'
import { versoesDaMesaDeInterrogatorio } from '../versoes/mesaDeInterrogatorioVersoes'
import { montarQuadroBranco } from '../quadroBranco'
import { versoesDoQuadroBranco } from '../versoes/quadroBrancoVersoes'
import { montarBalcaoDeAtendimento } from '../balcaoDeAtendimento'
import { versoesDoBalcaoDeAtendimento } from '../versoes/balcaoDeAtendimentoVersoes'
import { montarBancoDeEspera } from '../bancoDeEspera'
import { versoesDoBancoDeEspera } from '../versoes/bancoDeEsperaVersoes'
import { montarArmarioDeEvidencias } from '../armarioDeEvidencias'
import { versoesDoArmarioDeEvidencias } from '../versoes/armarioDeEvidenciasVersoes'
import { montarPorticoDetector } from '../porticoDetector'
import { versoesDoPorticoDetector } from '../versoes/porticoDetectorVersoes'
import { montarBebedouro } from '../bebedouro'
import { versoesDoBebedouro } from '../versoes/bebedouroVersoes'
import { montarExtintor } from '../extintor'
import { versoesDoExtintor } from '../versoes/extintorVersoes'
import { montarCelaModerna } from '../celaModerna'
import { versoesDaCelaModerna } from '../versoes/celaModernaVersoes'
import { montarViaturaDePolicia } from '../viaturaDePolicia'
import { versoesDaViaturaDePolicia } from '../versoes/viaturaDePoliciaVersoes'
import { montarAmbulancia } from '../ambulancia'
import { versoesDaAmbulancia } from '../versoes/ambulanciaVersoes'
import { montarMoto } from '../moto'
import { versoesDaMoto } from '../versoes/motoVersoes'
import { montarBicicleta } from '../bicicleta'
import { versoesDaBicicleta } from '../versoes/bicicletaVersoes'
import { montarOnibus } from '../onibus'
import { versoesDoOnibus } from '../versoes/onibusVersoes'
import { montarFurgao } from '../furgao'
import { versoesDoFurgao } from '../versoes/furgaoVersoes'
import { montarCaminhao } from '../caminhao'
import { versoesDoCaminhao } from '../versoes/caminhaoVersoes'
import { montarCarroBatido } from '../carroBatido'
import { versoesDoCarroBatido } from '../versoes/carroBatidoVersoes'
import { montarFoodTruck } from '../foodTruck'
import { versoesDoFoodTruck } from '../versoes/foodTruckVersoes'
import { montarTelevisao } from '../televisao'
import { versoesDaTelevisao } from '../versoes/televisaoVersoes'
import { montarNotebook } from '../notebook'
import { versoesDoNotebook } from '../versoes/notebookVersoes'
import { montarTelefoneDeMesa } from '../telefoneDeMesa'
import { versoesDoTelefoneDeMesa } from '../versoes/telefoneDeMesaVersoes'
import { montarMonitorComTeclado } from '../monitorComTeclado'
import { versoesDoMonitorComTeclado } from '../versoes/monitorComTecladoVersoes'
import { montarImpressora } from '../impressora'
import { versoesDaImpressora } from '../versoes/impressoraVersoes'
import { montarCopiadora } from '../copiadora'
import { versoesDaCopiadora } from '../versoes/copiadoraVersoes'
import { montarCameraDeSeguranca } from '../cameraDeSeguranca'
import { versoesDaCameraDeSeguranca } from '../versoes/cameraDeSegurancaVersoes'
import { montarCaixaEletronico } from '../caixaEletronico'
import { versoesDoCaixaEletronico } from '../versoes/caixaEletronicoVersoes'
import { montarRackDeServidor } from '../rackDeServidor'
import { versoesDoRackDeServidor } from '../versoes/rackDeServidorVersoes'
import { montarPainelDeMonitores } from '../painelDeMonitores'
import { versoesDoPainelDeMonitores } from '../versoes/painelDeMonitoresVersoes'
import { montarBalcaoComCaixa } from '../balcaoComCaixa'
import { versoesDoBalcaoComCaixa } from '../versoes/balcaoComCaixaVersoes'
import { montarFreezerHorizontal } from '../freezerHorizontal'
import { versoesDoFreezerHorizontal } from '../versoes/freezerHorizontalVersoes'
import { montarCarrinhoDeCompras } from '../carrinhoDeCompras'
import { versoesDoCarrinhoDeCompras } from '../versoes/carrinhoDeComprasVersoes'
import { montarPrateleiraDeLoja } from '../prateleiraDeLoja'
import { versoesDaPrateleiraDeLoja } from '../versoes/prateleiraDeLojaVersoes'
import { montarAraraDeRoupas } from '../araraDeRoupas'
import { versoesDaAraraDeRoupas } from '../versoes/araraDeRoupasVersoes'
import { montarProvador } from '../provador'
import { versoesDoProvador } from '../versoes/provadorVersoes'
import { montarManequimDeLoja } from '../manequimDeLoja'
import { versoesDoManequimDeLoja } from '../versoes/manequimDeLojaVersoes'
import { montarLetreiroLuminoso } from '../letreiroLuminoso'
import { versoesDoLetreiroLuminoso } from '../versoes/letreiroLuminosoVersoes'
import { montarMesaDeLanchonete } from '../mesaDeLanchonete'
import { versoesDaMesaDeLanchonete } from '../versoes/mesaDeLanchoneteVersoes'
import { montarMaquinaDeCafe } from '../maquinaDeCafe'
import { versoesDaMaquinaDeCafe } from '../versoes/maquinaDeCafeVersoes'
import { montarBancaDeJornal } from '../bancaDeJornal'
import { versoesDaBancaDeJornal } from '../versoes/bancaDeJornalVersoes'
import { montarConteinerDeLixo } from '../conteinerDeLixo'
import { versoesDoConteinerDeLixo } from '../versoes/conteinerDeLixoVersoes'
import { montarPosteDeRede } from '../posteDeRede'
import { versoesDoPosteDeRede } from '../versoes/posteDeRedeVersoes'
import { montarFaixaDePedestre } from '../faixaDePedestre'
import { versoesDaFaixaDePedestre } from '../versoes/faixaDePedestreVersoes'
import { montarParquimetro } from '../parquimetro'
import { versoesDoParquimetro } from '../versoes/parquimetroVersoes'
import { montarCaixaDeCorreio } from '../caixaDeCorreio'
import { versoesDaCaixaDeCorreio } from '../versoes/caixaDeCorreioVersoes'
import { montarFradinho } from '../fradinho'
import { versoesDoFradinho } from '../versoes/fradinhoVersoes'
import { montarBicicletario } from '../bicicletario'
import { versoesDoBicicletario } from '../versoes/bicicletarioVersoes'
import { montarQuiosqueDePraca } from '../quiosqueDePraca'
import { versoesDoQuiosqueDePraca } from '../versoes/quiosqueDePracaVersoes'
import { montarPlacaDeRua } from '../placaDeRua'
import { versoesDaPlacaDeRua } from '../versoes/placaDeRuaVersoes'
import { montarMicroOndas } from '../microOndas'
import { versoesDoMicroOndas } from '../versoes/microOndasVersoes'
import { montarCamaBox } from '../camaBox'
import { versoesDaCamaBox } from '../versoes/camaBoxVersoes'
import { montarVentiladorDePe } from '../ventiladorDePe'
import { versoesDoVentiladorDePe } from '../versoes/ventiladorDePeVersoes'
import { montarArCondicionado } from '../arCondicionado'
import { versoesDoArCondicionado } from '../versoes/arCondicionadoVersoes'
import { montarLuminariaDeChao } from '../luminariaDeChao'
import { versoesDaLuminariaDeChao } from '../versoes/luminariaDeChaoVersoes'
import { montarEstanteModerna } from '../estanteModerna'
import { versoesDaEstanteModerna } from '../versoes/estanteModernaVersoes'
import { montarMesaDeCentroDeVidro } from '../mesaDeCentroDeVidro'
import { versoesDaMesaDeCentroDeVidro } from '../versoes/mesaDeCentroDeVidroVersoes'
import { montarSofaModerno } from '../sofaModerno'
import { versoesDoSofaModerno } from '../versoes/sofaModernoVersoes'
import { montarPoltronaReclinavel } from '../poltronaReclinavel'
import { versoesDaPoltronaReclinavel } from '../versoes/poltronaReclinavelVersoes'
import { montarSuporteDeSoro } from '../suporteDeSoro'
import { versoesDoSuporteDeSoro } from '../versoes/suporteDeSoroVersoes'
import { montarMonitorCardiaco } from '../monitorCardiaco'
import { versoesDoMonitorCardiaco } from '../versoes/monitorCardiacoVersoes'
import { montarCadeiraDeRodas } from '../cadeiraDeRodas'
import { versoesDaCadeiraDeRodas } from '../versoes/cadeiraDeRodasVersoes'
import { montarBiomboHospitalar } from '../biomboHospitalar'
import { versoesDoBiomboHospitalar } from '../versoes/biomboHospitalarVersoes'
import { montarArmarioDeRemedios } from '../armarioDeRemedios'
import { versoesDoArmarioDeRemedios } from '../versoes/armarioDeRemediosVersoes'
import { montarCarrinhoDeEmergencia } from '../carrinhoDeEmergencia'
import { versoesDoCarrinhoDeEmergencia } from '../versoes/carrinhoDeEmergenciaVersoes'
import { montarMesaDeCirurgia } from '../mesaDeCirurgia'
import { versoesDaMesaDeCirurgia } from '../versoes/mesaDeCirurgiaVersoes'
import { montarCilindroDeOxigenio } from '../cilindroDeOxigenio'
import { versoesDoCilindroDeOxigenio } from '../versoes/cilindroDeOxigenioVersoes'
import { montarLixeiraHospitalar } from '../lixeiraHospitalar'
import { versoesDaLixeiraHospitalar } from '../versoes/lixeiraHospitalarVersoes'
import { montarMicroscopio } from '../microscopio'
import { versoesDoMicroscopio } from '../versoes/microscopioVersoes'
import { montarCentrifuga } from '../centrifuga'
import { versoesDaCentrifuga } from '../versoes/centrifugaVersoes'
import { montarCapelaDeExaustao } from '../capelaDeExaustao'
import { versoesDaCapelaDeExaustao } from '../versoes/capelaDeExaustaoVersoes'
import { montarEstanteDeReagentes } from '../estanteDeReagentes'
import { versoesDaEstanteDeReagentes } from '../versoes/estanteDeReagentesVersoes'
import { montarGeladeiraDeAmostras } from '../geladeiraDeAmostras'
import { versoesDaGeladeiraDeAmostras } from '../versoes/geladeiraDeAmostrasVersoes'
import { montarMesaDeLuz } from '../mesaDeLuz'
import { versoesDaMesaDeLuz } from '../versoes/mesaDeLuzVersoes'
import { montarArmarioDeInflamaveis } from '../armarioDeInflamaveis'
import { versoesDoArmarioDeInflamaveis } from '../versoes/armarioDeInflamaveisVersoes'
import { montarLavaOlhos } from '../lavaOlhos'
import { versoesDoLavaOlhos } from '../versoes/lavaOlhosVersoes'
import { montarAndaime } from '../andaime'
import { versoesDoAndaime } from '../versoes/andaimeVersoes'
import { montarBetoneira } from '../betoneira'
import { versoesDaBetoneira } from '../versoes/betoneiraVersoes'
import { montarCacambaDeEntulho } from '../cacambaDeEntulho'
import { versoesDaCacambaDeEntulho } from '../versoes/cacambaDeEntulhoVersoes'
import { montarTapume } from '../tapume'
import { versoesDoTapume } from '../versoes/tapumeVersoes'
import { montarPilhaDeTijolos } from '../pilhaDeTijolos'
import { versoesDaPilhaDeTijolos } from '../versoes/pilhaDeTijolosVersoes'
import { montarSacosDeCimento } from '../sacosDeCimento'
import { versoesDosSacosDeCimento } from '../versoes/sacosDeCimentoVersoes'
import { montarCavaleteDeObra } from '../cavaleteDeObra'
import { versoesDoCavaleteDeObra } from '../versoes/cavaleteDeObraVersoes'
import { montarBanheiroQuimico } from '../banheiroQuimico'
import { versoesDoBanheiroQuimico } from '../versoes/banheiroQuimicoVersoes'
import { montarBancadaDeRadio } from '../bancadaDeRadio'
import { versoesDaBancadaDeRadio } from '../versoes/bancadaDeRadioVersoes'
import { montarRadioDeMesa } from '../radioDeMesa'
import { versoesDoRadioDeMesa } from '../versoes/radioDeMesaVersoes'
import { montarGravadorDeRolo } from '../gravadorDeRolo'
import { versoesDoGravadorDeRolo } from '../versoes/gravadorDeRoloVersoes'
import { montarTelegrafo } from '../telegrafo'
import { versoesDoTelegrafo } from '../versoes/telegrafoVersoes'
import { montarMicrofoneDeMesa } from '../microfoneDeMesa'
import { versoesDoMicrofoneDeMesa } from '../versoes/microfoneDeMesaVersoes'
import { montarFoneDeOuvido } from '../foneDeOuvido'
import { versoesDoFoneDeOuvido } from '../versoes/foneDeOuvidoVersoes'
import { montarTelefoneConcha } from '../telefoneConcha'
import { versoesDoTelefoneConcha } from '../versoes/telefoneConchaVersoes'
import { montarCornetaDeSom } from '../cornetaDeSom'
import { versoesDaCornetaDeSom } from '../versoes/cornetaDeSomVersoes'
import { montarRadarDeParede } from '../radarDeParede'
import { versoesDoRadarDeParede } from '../versoes/radarDeParedeVersoes'
import { montarConsoleDeControle } from '../consoleDeControle'
import { versoesDoConsoleDeControle } from '../versoes/consoleDeControleVersoes'
import { montarAntenaGiratoria } from '../antenaGiratoria'
import { versoesDaAntenaGiratoria } from '../versoes/antenaGiratoriaVersoes'
import { montarTorreDeHastes } from '../torreDeHastes'
import { versoesDaTorreDeHastes } from '../versoes/torreDeHastesVersoes'
import { montarMapaDeParede } from '../mapaDeParede'
import { versoesDoMapaDeParede } from '../versoes/mapaDeParedeVersoes'
import { montarMesaDeMapas } from '../mesaDeMapas'
import { versoesDaMesaDeMapas } from '../versoes/mesaDeMapasVersoes'
import { montarEstanteDeRolos } from '../estanteDeRolos'
import { versoesDaEstanteDeRolos } from '../versoes/estanteDeRolosVersoes'
import { montarBauDeViagem } from '../bauDeViagem'
import { versoesDoBauDeViagem } from '../versoes/bauDeViagemVersoes'
import { montarPapeisPregados } from '../papeisPregados'
import { versoesDosPapeisPregados } from '../versoes/papeisPregadosVersoes'
import { montarLuminariaDeLatao } from '../luminariaDeLatao'
import { versoesDaLuminariaDeLatao } from '../versoes/luminariaDeLataoVersoes'
import { montarLustreDeLanternas } from '../lustreDeLanternas'
import { versoesDoLustreDeLanternas } from '../versoes/lustreDeLanternasVersoes'
import { montarLanternaDeLatao } from '../lanternaDeLatao'
import { versoesDaLanternaDeLatao } from '../versoes/lanternaDeLataoVersoes'
import { montarFeixeDeCabos } from '../feixeDeCabos'
import { versoesDoFeixeDeCabos } from '../versoes/feixeDeCabosVersoes'
import { montarEscadaLarga } from '../escadaLarga'
import { versoesDaEscadaLarga } from '../versoes/escadaLargaVersoes'
import { montarTapeteComBarra } from '../tapeteComBarra'
import { versoesDoTapeteComBarra } from '../versoes/tapeteComBarraVersoes'
import { montarBandeiraComprida } from '../bandeiraComprida'
import { versoesDaBandeiraComprida } from '../versoes/bandeiraCompridaVersoes'
import { montarVeioDeMinerio } from '../veioDeMinerio'
import { versoesDoVeioDeMinerio } from '../versoes/veioDeMinerioVersoes'
import { montarGuinchoDeMina } from '../guinchoDeMina'
import { versoesDoGuinchoDeMina } from '../versoes/guinchoDeMinaVersoes'
import { montarElevadorDeMina } from '../elevadorDeMina'
import { versoesDoElevadorDeMina } from '../versoes/elevadorDeMinaVersoes'
import { montarBritador } from '../britador'
import { versoesDoBritador } from '../versoes/britadorVersoes'
import { montarBarrilDePolvora } from '../barrilDePolvora'
import { versoesDoBarrilDePolvora } from '../versoes/barrilDePolvoraVersoes'
import { montarDinamite } from '../dinamite'
import { versoesDaDinamite } from '../versoes/dinamiteVersoes'
import { montarDetonador } from '../detonador'
import { versoesDoDetonador } from '../versoes/detonadorVersoes'
import { montarLampiaoDeMineiro } from '../lampiaoDeMineiro'
import { versoesDoLampiaoDeMineiro } from '../versoes/lampiaoDeMineiroVersoes'
import { montarCapaceteDeMineiro } from '../capaceteDeMineiro'
import { versoesDoCapaceteDeMineiro } from '../versoes/capaceteDeMineiroVersoes'
import { montarCaixoteDeFerramentas } from '../caixoteDeFerramentas'
import { versoesDoCaixoteDeFerramentas } from '../versoes/caixoteDeFerramentasVersoes'
import { montarPlacaDePerigo } from '../placaDePerigo'
import { versoesDaPlacaDePerigo } from '../versoes/placaDePerigoVersoes'
import { montarAndaimeDeMadeira } from '../andaimeDeMadeira'
import { versoesDoAndaimeDeMadeira } from '../versoes/andaimeDeMadeiraVersoes'
import { montarPlataformaDeMadeira } from '../plataformaDeMadeira'
import { versoesDaPlataformaDeMadeira } from '../versoes/plataformaDeMadeiraVersoes'
import { montarTabuasTortas } from '../tabuasTortas'
import { versoesDasTabuasTortas } from '../versoes/tabuasTortasVersoes'
import { montarColunaDeCaverna } from '../colunaDeCaverna'
import { versoesDaColunaDeCaverna } from '../versoes/colunaDeCavernaVersoes'
import { montarRachaduraNoChao } from '../rachaduraNoChao'
import { versoesDaRachaduraNoChao } from '../versoes/rachaduraNoChaoVersoes'
import { montarBuracoComLuz } from '../buracoComLuz'
import { versoesDoBuracoComLuz } from '../versoes/buracoComLuzVersoes'
import { montarPocaQuePinga } from '../pocaQuePinga'
import { versoesDaPocaQuePinga } from '../versoes/pocaQuePingaVersoes'
import { montarCristaisQueBrilham } from '../cristaisQueBrilham'
import { versoesDosCristaisQueBrilham } from '../versoes/cristaisQueBrilhamVersoes'
import { montarCogumeloGigante } from '../cogumeloGigante'
import { versoesDoCogumeloGigante } from '../versoes/cogumeloGiganteVersoes'
import { montarCogumelosQueBrilham } from '../cogumelosQueBrilham'
import { versoesDosCogumelosQueBrilham } from '../versoes/cogumelosQueBrilhamVersoes'
import { montarNinhoDeGalhos } from '../ninhoDeGalhos'
import { versoesDoNinhoDeGalhos } from '../versoes/ninhoDeGalhosVersoes'
import { montarOssoGigante } from '../ossoGigante'
import { versoesDoOssoGigante } from '../versoes/ossoGiganteVersoes'
import { montarPinturaRupestre } from '../pinturaRupestre'
import { versoesDaPinturaRupestre } from '../versoes/pinturaRupestreVersoes'
import { montarArcoNatural } from '../arcoNatural'
import { versoesDoArcoNatural } from '../versoes/arcoNaturalVersoes'
import { montarPortaoDeRocha } from '../portaoDeRocha'
import { versoesDoPortaoDeRocha } from '../versoes/portaoDeRochaVersoes'
import { montarPonteDeRochas } from '../ponteDeRochas'
import { versoesDaPonteDeRochas } from '../versoes/ponteDeRochasVersoes'
import { montarMochilaDeCouro } from '../mochilaDeCouro'
import { versoesDaMochilaDeCouro } from '../versoes/mochilaDeCouroVersoes'
import { MONTADORES_DA_BASE_POR_FORA, VERSOES_DA_BASE_POR_FORA } from '../basePorFora/indice'
import { MONTADORES_DAS_BASES_NO_CEU, VERSOES_DAS_BASES_NO_CEU } from '../basesNoCeu/indice'
import { MONTADORES_DOS_PONTOS_TURISTICOS, VERSOES_DOS_PONTOS_TURISTICOS } from '../pontosTuristicos/indice'
import { MONTADORES_DOS_PASSEIOS, VERSOES_DOS_PASSEIOS } from '../pontosTuristicos/parte2/indice'
import { MONTADORES_DO_CEU, VERSOES_DO_CEU } from '../dirigiveis/indice'
import { MONTADORES_DO_VAPOR, VERSOES_DO_VAPOR } from '../vapor/indice'
import { MONTADORES_DO_VULCAO, VERSOES_DO_VULCAO } from '../vulcao/indice'
import { MONTADORES_DO_DIESELPUNK, VERSOES_DO_DIESELPUNK } from '../dieselpunk/indice'
import { MONTADORES_DO_FROSTPUNK, VERSOES_DO_FROSTPUNK } from '../frostpunk/indice'
import { MONTADORES_DA_MARINHA_DE_GUERRA, VERSOES_DA_MARINHA_DE_GUERRA } from '../marinhaDeGuerra/indice'
import { MONTADORES_DAS_MEGAS, VERSOES_DAS_MEGAS } from '../megaestruturas/indice'

export const MONTADORES_DA_ARTE_NOVA = {
  caixaReforcada: montarCaixaReforcada,
  pilhaTortaDeCaixotes: montarPilhaTortaDeCaixotes,
  caixoteNevado: montarCaixoteNevado,
  sacosEmPilha: montarSacosEmPilha,
  vasosDeBarro: montarVasosDeBarro,
  caixoteAberto: montarCaixoteAberto,
  fardoAmarrado: montarFardoAmarrado,
  tapeteRedondo: montarTapeteRedondo,
  tapeteLiso: montarTapeteLiso,
  tapeteRasgado: montarTapeteRasgado,
  peleDeAnimal: montarPeleDeAnimal,
  lampiaoDeMesa: montarLampiaoDeMesa,
  garrafas: montarGarrafas,
  cestaDePao: montarCestaDePao,
  papeisETinteiro: montarPapeisETinteiro,
  pilhaDeLivros: montarPilhaDeLivros,
  livroAberto: montarLivroAberto,
  mapaAberto: montarMapaAberto,
  ferramentasSoltas: montarFerramentasSoltas,
  moedasEmPilha: montarMoedasEmPilha,
  pedraDesabada: montarPedraDesabada,
  teiaEsticada: montarTeiaEsticada,
  casuloDeTeia: montarCasuloDeTeia,
  frascosDeRemedio: montarFrascosDeRemedio,
  bocaDeCaverna: montarBocaDeCaverna,
  troncoComprido: montarTroncoComprido,
  camaDesfeita: montarCamaDesfeita,
  mesaVelha: montarMesaVelha,
  cadeiraTombada: montarCadeiraTombada,
  velasEmPunhado: montarVelasEmPunhado,
  casticalDeTresVelas: montarCasticalDeTresVelas,
  lareiraDeCima: montarLareiraDeCima,
  pilarComTampa: montarPilarComTampa,
  muroQuebrado: montarMuroQuebrado,
  colunaTombada: montarColunaTombada,
  cercaDeViga: montarCercaDeViga,
  guardaCorpoDeMadeira: montarGuardaCorpoDeMadeira,
  palicadaDeToras: montarPalicadaDeToras,
  pierTorto: montarPierTorto,
  posteDeTora: montarPosteDeTora,
  cordaSolta: montarCordaSolta,
  cordaEsticada: montarCordaEsticada,
  picaretaEPa: montarPicaretaEPa,
  vagoneteTombado: montarVagoneteTombado,
  sacoDeDormir: montarSacoDeDormir,
  fogueiraApagada: montarFogueiraApagada,
  barcoNaufragado: montarBarcoNaufragado,
  mastroDeCima: montarMastroDeCima,
  mesaDeAlquimia: montarMesaDeAlquimia,
  fitaDeIsolamento: montarFitaDeIsolamento,
  marcadorDeProva: montarMarcadorDeProva,
  contornoDeGiz: montarContornoDeGiz,
  capsulasNoChao: montarCapsulasNoChao,
  pegadasNoChao: montarPegadasNoChao,
  maletaDePericia: montarMaletaDePericia,
  marcaDeArrasto: montarMarcaDeArrasto,
  manchaDeLuminol: montarManchaDeLuminol,
  pistolaNoChao: montarPistolaNoChao,
  celularNoChao: montarCelularNoChao,
  mesaDeEscritorio: montarMesaDeEscritorio,
  gaveteiroDeArquivo: montarGaveteiroDeArquivo,
  quadroDeInvestigacao: montarQuadroDeInvestigacao,
  mesaDeInterrogatorio: montarMesaDeInterrogatorio,
  quadroBranco: montarQuadroBranco,
  balcaoDeAtendimento: montarBalcaoDeAtendimento,
  bancoDeEspera: montarBancoDeEspera,
  armarioDeEvidencias: montarArmarioDeEvidencias,
  porticoDetector: montarPorticoDetector,
  bebedouro: montarBebedouro,
  extintor: montarExtintor,
  celaModerna: montarCelaModerna,
  viaturaDePolicia: montarViaturaDePolicia,
  ambulancia: montarAmbulancia,
  moto: montarMoto,
  bicicleta: montarBicicleta,
  onibus: montarOnibus,
  furgao: montarFurgao,
  caminhao: montarCaminhao,
  carroBatido: montarCarroBatido,
  foodTruck: montarFoodTruck,
  televisao: montarTelevisao,
  notebook: montarNotebook,
  telefoneDeMesa: montarTelefoneDeMesa,
  monitorComTeclado: montarMonitorComTeclado,
  impressora: montarImpressora,
  copiadora: montarCopiadora,
  cameraDeSeguranca: montarCameraDeSeguranca,
  caixaEletronico: montarCaixaEletronico,
  rackDeServidor: montarRackDeServidor,
  painelDeMonitores: montarPainelDeMonitores,
  balcaoComCaixa: montarBalcaoComCaixa,
  freezerHorizontal: montarFreezerHorizontal,
  carrinhoDeCompras: montarCarrinhoDeCompras,
  prateleiraDeLoja: montarPrateleiraDeLoja,
  araraDeRoupas: montarAraraDeRoupas,
  provador: montarProvador,
  manequimDeLoja: montarManequimDeLoja,
  letreiroLuminoso: montarLetreiroLuminoso,
  mesaDeLanchonete: montarMesaDeLanchonete,
  maquinaDeCafe: montarMaquinaDeCafe,
  bancaDeJornal: montarBancaDeJornal,
  conteinerDeLixo: montarConteinerDeLixo,
  posteDeRede: montarPosteDeRede,
  faixaDePedestre: montarFaixaDePedestre,
  parquimetro: montarParquimetro,
  caixaDeCorreio: montarCaixaDeCorreio,
  fradinho: montarFradinho,
  bicicletario: montarBicicletario,
  quiosqueDePraca: montarQuiosqueDePraca,
  placaDeRua: montarPlacaDeRua,
  microOndas: montarMicroOndas,
  camaBox: montarCamaBox,
  ventiladorDePe: montarVentiladorDePe,
  arCondicionado: montarArCondicionado,
  luminariaDeChao: montarLuminariaDeChao,
  estanteModerna: montarEstanteModerna,
  mesaDeCentroDeVidro: montarMesaDeCentroDeVidro,
  sofaModerno: montarSofaModerno,
  poltronaReclinavel: montarPoltronaReclinavel,
  suporteDeSoro: montarSuporteDeSoro,
  monitorCardiaco: montarMonitorCardiaco,
  cadeiraDeRodas: montarCadeiraDeRodas,
  biomboHospitalar: montarBiomboHospitalar,
  armarioDeRemedios: montarArmarioDeRemedios,
  carrinhoDeEmergencia: montarCarrinhoDeEmergencia,
  mesaDeCirurgia: montarMesaDeCirurgia,
  cilindroDeOxigenio: montarCilindroDeOxigenio,
  lixeiraHospitalar: montarLixeiraHospitalar,
  microscopio: montarMicroscopio,
  centrifuga: montarCentrifuga,
  capelaDeExaustao: montarCapelaDeExaustao,
  estanteDeReagentes: montarEstanteDeReagentes,
  geladeiraDeAmostras: montarGeladeiraDeAmostras,
  mesaDeLuz: montarMesaDeLuz,
  armarioDeInflamaveis: montarArmarioDeInflamaveis,
  lavaOlhos: montarLavaOlhos,
  andaime: montarAndaime,
  betoneira: montarBetoneira,
  cacambaDeEntulho: montarCacambaDeEntulho,
  tapume: montarTapume,
  pilhaDeTijolos: montarPilhaDeTijolos,
  sacosDeCimento: montarSacosDeCimento,
  cavaleteDeObra: montarCavaleteDeObra,
  banheiroQuimico: montarBanheiroQuimico,
  bancadaDeRadio: montarBancadaDeRadio,
  radioDeMesa: montarRadioDeMesa,
  gravadorDeRolo: montarGravadorDeRolo,
  telegrafo: montarTelegrafo,
  microfoneDeMesa: montarMicrofoneDeMesa,
  foneDeOuvido: montarFoneDeOuvido,
  telefoneConcha: montarTelefoneConcha,
  cornetaDeSom: montarCornetaDeSom,
  radarDeParede: montarRadarDeParede,
  consoleDeControle: montarConsoleDeControle,
  antenaGiratoria: montarAntenaGiratoria,
  torreDeHastes: montarTorreDeHastes,
  mapaDeParede: montarMapaDeParede,
  mesaDeMapas: montarMesaDeMapas,
  estanteDeRolos: montarEstanteDeRolos,
  bauDeViagem: montarBauDeViagem,
  papeisPregados: montarPapeisPregados,
  luminariaDeLatao: montarLuminariaDeLatao,
  lustreDeLanternas: montarLustreDeLanternas,
  lanternaDeLatao: montarLanternaDeLatao,
  feixeDeCabos: montarFeixeDeCabos,
  escadaLarga: montarEscadaLarga,
  tapeteComBarra: montarTapeteComBarra,
  bandeiraComprida: montarBandeiraComprida,
  veioDeMinerio: montarVeioDeMinerio,
  guinchoDeMina: montarGuinchoDeMina,
  elevadorDeMina: montarElevadorDeMina,
  britador: montarBritador,
  barrilDePolvora: montarBarrilDePolvora,
  dinamite: montarDinamite,
  detonador: montarDetonador,
  lampiaoDeMineiro: montarLampiaoDeMineiro,
  capaceteDeMineiro: montarCapaceteDeMineiro,
  caixoteDeFerramentas: montarCaixoteDeFerramentas,
  placaDePerigo: montarPlacaDePerigo,
  andaimeDeMadeira: montarAndaimeDeMadeira,
  plataformaDeMadeira: montarPlataformaDeMadeira,
  tabuasTortas: montarTabuasTortas,
  colunaDeCaverna: montarColunaDeCaverna,
  rachaduraNoChao: montarRachaduraNoChao,
  buracoComLuz: montarBuracoComLuz,
  pocaQuePinga: montarPocaQuePinga,
  cristaisQueBrilham: montarCristaisQueBrilham,
  cogumeloGigante: montarCogumeloGigante,
  cogumelosQueBrilham: montarCogumelosQueBrilham,
  ninhoDeGalhos: montarNinhoDeGalhos,
  ossoGigante: montarOssoGigante,
  pinturaRupestre: montarPinturaRupestre,
  arcoNatural: montarArcoNatural,
  portaoDeRocha: montarPortaoDeRocha,
  ponteDeRochas: montarPonteDeRochas,
  mochilaDeCouro: montarMochilaDeCouro,
  ...MONTADORES_DO_VAPOR,
  ...MONTADORES_DO_CEU,
  ...MONTADORES_DAS_BASES_NO_CEU,
  ...MONTADORES_DA_BASE_POR_FORA,
  ...MONTADORES_DOS_PONTOS_TURISTICOS,
  ...MONTADORES_DO_VULCAO,
  ...MONTADORES_DO_DIESELPUNK,
  ...MONTADORES_DA_MARINHA_DE_GUERRA,
  ...MONTADORES_DOS_PASSEIOS,
  ...MONTADORES_DO_FROSTPUNK,
  ...MONTADORES_DAS_MEGAS,
} as const satisfies Record<IdDaArteNova, MontarMovel>

export const VERSOES_DA_ARTE_NOVA = {
  caixaReforcada: versoesDaCaixaReforcada,
  pilhaTortaDeCaixotes: versoesDaPilhaTortaDeCaixotes,
  caixoteNevado: versoesDoCaixoteNevado,
  sacosEmPilha: versoesDosSacosEmPilha,
  vasosDeBarro: versoesDosVasosDeBarro,
  caixoteAberto: versoesDoCaixoteAberto,
  fardoAmarrado: versoesDoFardoAmarrado,
  tapeteRedondo: versoesDoTapeteRedondo,
  tapeteLiso: versoesDoTapeteLiso,
  tapeteRasgado: versoesDoTapeteRasgado,
  peleDeAnimal: versoesDaPeleDeAnimal,
  lampiaoDeMesa: versoesDoLampiaoDeMesa,
  garrafas: versoesDasGarrafas,
  cestaDePao: versoesDaCestaDePao,
  papeisETinteiro: versoesDosPapeisETinteiro,
  pilhaDeLivros: versoesDaPilhaDeLivros,
  livroAberto: versoesDoLivroAberto,
  mapaAberto: versoesDoMapaAberto,
  ferramentasSoltas: versoesDasFerramentasSoltas,
  moedasEmPilha: versoesDasMoedasEmPilha,
  pedraDesabada: versoesDoPedraDesabada,
  teiaEsticada: versoesDaTeiaEsticada,
  casuloDeTeia: versoesDoCasuloDeTeia,
  frascosDeRemedio: versoesDosFrascosDeRemedio,
  bocaDeCaverna: versoesDaBocaDeCaverna,
  troncoComprido: versoesDoTroncoComprido,
  camaDesfeita: versoesDaCamaDesfeita,
  mesaVelha: versoesDaMesaVelha,
  cadeiraTombada: versoesDaCadeiraTombada,
  velasEmPunhado: versoesDasVelasEmPunhado,
  casticalDeTresVelas: versoesDoCasticalDeTresVelas,
  lareiraDeCima: versoesDaLareiraDeCima,
  pilarComTampa: versoesDoPilarComTampa,
  muroQuebrado: versoesDoMuroQuebrado,
  colunaTombada: versoesDaColunaTombada,
  cercaDeViga: versoesDoCercaDeViga,
  guardaCorpoDeMadeira: versoesDoGuardaCorpoDeMadeira,
  palicadaDeToras: versoesDoPalicadaDeToras,
  pierTorto: versoesDoPierTorto,
  posteDeTora: versoesDoPosteDeTora,
  cordaSolta: versoesDaCordaSolta,
  cordaEsticada: versoesDaCordaEsticada,
  picaretaEPa: versoesDaPicaretaEPa,
  vagoneteTombado: versoesDoVagoneteTombado,
  sacoDeDormir: versoesDoSacoDeDormir,
  fogueiraApagada: versoesDaFogueiraApagada,
  barcoNaufragado: versoesDoBarcoNaufragado,
  mastroDeCima: versoesDoMastroDeCima,
  mesaDeAlquimia: versoesDaMesaDeAlquimia,
  fitaDeIsolamento: versoesDaFitaDeIsolamento,
  marcadorDeProva: versoesDoMarcadorDeProva,
  contornoDeGiz: versoesDoContornoDeGiz,
  capsulasNoChao: versoesDasCapsulasNoChao,
  pegadasNoChao: versoesDasPegadasNoChao,
  maletaDePericia: versoesDaMaletaDePericia,
  marcaDeArrasto: versoesDaMarcaDeArrasto,
  manchaDeLuminol: versoesDaManchaDeLuminol,
  pistolaNoChao: versoesDaPistolaNoChao,
  celularNoChao: versoesDoCelularNoChao,
  mesaDeEscritorio: versoesDaMesaDeEscritorio,
  gaveteiroDeArquivo: versoesDoGaveteiroDeArquivo,
  quadroDeInvestigacao: versoesDoQuadroDeInvestigacao,
  mesaDeInterrogatorio: versoesDaMesaDeInterrogatorio,
  quadroBranco: versoesDoQuadroBranco,
  balcaoDeAtendimento: versoesDoBalcaoDeAtendimento,
  bancoDeEspera: versoesDoBancoDeEspera,
  armarioDeEvidencias: versoesDoArmarioDeEvidencias,
  porticoDetector: versoesDoPorticoDetector,
  bebedouro: versoesDoBebedouro,
  extintor: versoesDoExtintor,
  celaModerna: versoesDaCelaModerna,
  viaturaDePolicia: versoesDaViaturaDePolicia,
  ambulancia: versoesDaAmbulancia,
  moto: versoesDaMoto,
  bicicleta: versoesDaBicicleta,
  onibus: versoesDoOnibus,
  furgao: versoesDoFurgao,
  caminhao: versoesDoCaminhao,
  carroBatido: versoesDoCarroBatido,
  foodTruck: versoesDoFoodTruck,
  televisao: versoesDaTelevisao,
  notebook: versoesDoNotebook,
  telefoneDeMesa: versoesDoTelefoneDeMesa,
  monitorComTeclado: versoesDoMonitorComTeclado,
  impressora: versoesDaImpressora,
  copiadora: versoesDaCopiadora,
  cameraDeSeguranca: versoesDaCameraDeSeguranca,
  caixaEletronico: versoesDoCaixaEletronico,
  rackDeServidor: versoesDoRackDeServidor,
  painelDeMonitores: versoesDoPainelDeMonitores,
  balcaoComCaixa: versoesDoBalcaoComCaixa,
  freezerHorizontal: versoesDoFreezerHorizontal,
  carrinhoDeCompras: versoesDoCarrinhoDeCompras,
  prateleiraDeLoja: versoesDaPrateleiraDeLoja,
  araraDeRoupas: versoesDaAraraDeRoupas,
  provador: versoesDoProvador,
  manequimDeLoja: versoesDoManequimDeLoja,
  letreiroLuminoso: versoesDoLetreiroLuminoso,
  mesaDeLanchonete: versoesDaMesaDeLanchonete,
  maquinaDeCafe: versoesDaMaquinaDeCafe,
  bancaDeJornal: versoesDaBancaDeJornal,
  conteinerDeLixo: versoesDoConteinerDeLixo,
  posteDeRede: versoesDoPosteDeRede,
  faixaDePedestre: versoesDaFaixaDePedestre,
  parquimetro: versoesDoParquimetro,
  caixaDeCorreio: versoesDaCaixaDeCorreio,
  fradinho: versoesDoFradinho,
  bicicletario: versoesDoBicicletario,
  quiosqueDePraca: versoesDoQuiosqueDePraca,
  placaDeRua: versoesDaPlacaDeRua,
  microOndas: versoesDoMicroOndas,
  camaBox: versoesDaCamaBox,
  ventiladorDePe: versoesDoVentiladorDePe,
  arCondicionado: versoesDoArCondicionado,
  luminariaDeChao: versoesDaLuminariaDeChao,
  estanteModerna: versoesDaEstanteModerna,
  mesaDeCentroDeVidro: versoesDaMesaDeCentroDeVidro,
  sofaModerno: versoesDoSofaModerno,
  poltronaReclinavel: versoesDaPoltronaReclinavel,
  suporteDeSoro: versoesDoSuporteDeSoro,
  monitorCardiaco: versoesDoMonitorCardiaco,
  cadeiraDeRodas: versoesDaCadeiraDeRodas,
  biomboHospitalar: versoesDoBiomboHospitalar,
  armarioDeRemedios: versoesDoArmarioDeRemedios,
  carrinhoDeEmergencia: versoesDoCarrinhoDeEmergencia,
  mesaDeCirurgia: versoesDaMesaDeCirurgia,
  cilindroDeOxigenio: versoesDoCilindroDeOxigenio,
  lixeiraHospitalar: versoesDaLixeiraHospitalar,
  microscopio: versoesDoMicroscopio,
  centrifuga: versoesDaCentrifuga,
  capelaDeExaustao: versoesDaCapelaDeExaustao,
  estanteDeReagentes: versoesDaEstanteDeReagentes,
  geladeiraDeAmostras: versoesDaGeladeiraDeAmostras,
  mesaDeLuz: versoesDaMesaDeLuz,
  armarioDeInflamaveis: versoesDoArmarioDeInflamaveis,
  lavaOlhos: versoesDoLavaOlhos,
  andaime: versoesDoAndaime,
  betoneira: versoesDaBetoneira,
  cacambaDeEntulho: versoesDaCacambaDeEntulho,
  tapume: versoesDoTapume,
  pilhaDeTijolos: versoesDaPilhaDeTijolos,
  sacosDeCimento: versoesDosSacosDeCimento,
  cavaleteDeObra: versoesDoCavaleteDeObra,
  banheiroQuimico: versoesDoBanheiroQuimico,
  bancadaDeRadio: versoesDaBancadaDeRadio,
  radioDeMesa: versoesDoRadioDeMesa,
  gravadorDeRolo: versoesDoGravadorDeRolo,
  telegrafo: versoesDoTelegrafo,
  microfoneDeMesa: versoesDoMicrofoneDeMesa,
  foneDeOuvido: versoesDoFoneDeOuvido,
  telefoneConcha: versoesDoTelefoneConcha,
  cornetaDeSom: versoesDaCornetaDeSom,
  radarDeParede: versoesDoRadarDeParede,
  consoleDeControle: versoesDoConsoleDeControle,
  antenaGiratoria: versoesDaAntenaGiratoria,
  torreDeHastes: versoesDaTorreDeHastes,
  mapaDeParede: versoesDoMapaDeParede,
  mesaDeMapas: versoesDaMesaDeMapas,
  estanteDeRolos: versoesDaEstanteDeRolos,
  bauDeViagem: versoesDoBauDeViagem,
  papeisPregados: versoesDosPapeisPregados,
  luminariaDeLatao: versoesDaLuminariaDeLatao,
  lustreDeLanternas: versoesDoLustreDeLanternas,
  lanternaDeLatao: versoesDaLanternaDeLatao,
  feixeDeCabos: versoesDoFeixeDeCabos,
  escadaLarga: versoesDaEscadaLarga,
  tapeteComBarra: versoesDoTapeteComBarra,
  bandeiraComprida: versoesDaBandeiraComprida,
  veioDeMinerio: versoesDoVeioDeMinerio,
  guinchoDeMina: versoesDoGuinchoDeMina,
  elevadorDeMina: versoesDoElevadorDeMina,
  britador: versoesDoBritador,
  barrilDePolvora: versoesDoBarrilDePolvora,
  dinamite: versoesDaDinamite,
  detonador: versoesDoDetonador,
  lampiaoDeMineiro: versoesDoLampiaoDeMineiro,
  capaceteDeMineiro: versoesDoCapaceteDeMineiro,
  caixoteDeFerramentas: versoesDoCaixoteDeFerramentas,
  placaDePerigo: versoesDaPlacaDePerigo,
  andaimeDeMadeira: versoesDoAndaimeDeMadeira,
  plataformaDeMadeira: versoesDaPlataformaDeMadeira,
  tabuasTortas: versoesDasTabuasTortas,
  colunaDeCaverna: versoesDaColunaDeCaverna,
  rachaduraNoChao: versoesDaRachaduraNoChao,
  buracoComLuz: versoesDoBuracoComLuz,
  pocaQuePinga: versoesDaPocaQuePinga,
  cristaisQueBrilham: versoesDosCristaisQueBrilham,
  cogumeloGigante: versoesDoCogumeloGigante,
  cogumelosQueBrilham: versoesDosCogumelosQueBrilham,
  ninhoDeGalhos: versoesDoNinhoDeGalhos,
  ossoGigante: versoesDoOssoGigante,
  pinturaRupestre: versoesDaPinturaRupestre,
  arcoNatural: versoesDoArcoNatural,
  portaoDeRocha: versoesDoPortaoDeRocha,
  ponteDeRochas: versoesDaPonteDeRochas,
  mochilaDeCouro: versoesDaMochilaDeCouro,
  ...VERSOES_DO_VAPOR,
  ...VERSOES_DO_CEU,
  ...VERSOES_DAS_BASES_NO_CEU,
  ...VERSOES_DA_BASE_POR_FORA,
  ...VERSOES_DOS_PONTOS_TURISTICOS,
  ...VERSOES_DO_VULCAO,
  ...VERSOES_DO_DIESELPUNK,
  ...VERSOES_DA_MARINHA_DE_GUERRA,
  ...VERSOES_DOS_PASSEIOS,
  ...VERSOES_DO_FROSTPUNK,
  ...VERSOES_DAS_MEGAS,
} as const satisfies Record<IdDaArteNova, VersoesDesenhadas>
