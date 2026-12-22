/**
 * A SEGUNDA METADE DA TABELA DOS MONTADORES (`MONTADORES` em `index.ts`): o desenho de cada tipo do catálogo, na
 * ordem de sempre, do muro de fogo de 15/11/2026 ao fim. Tirada de `index.ts` na Fase 3 da arrumação (11/12/2026)
 * sem mudar nada. Tipo novo do catálogo entra no fim desta tabela; sem montador, `MONTADORES` não compila.
 */
import { porMovelDasSalas } from '../../../../lib/mobilia/doMovelDeImagem/todos'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'

/** O móvel de imagem (20/12/2026) não tem desenho por código: cena vazia, que a chave do Atual nunca pede. */
const semDesenhoPorCodigo: MontarMovel = () => {}
import { montarMuroDeFogo } from '../muroDeFogo'
import { montarVasoSanitarioModerno } from '../vasoSanitarioModerno'
import { montarBide } from '../bide'
import { montarBoxDeChuveiro } from '../boxDeChuveiro'
import { montarBanheiraModerna } from '../banheiraModerna'
import { montarGabineteDeBanheiro } from '../gabineteDeBanheiro'
import { montarArmarioDeBanheiro } from '../armarioDeBanheiro'
import { montarToalheiro } from '../toalheiro'
import { montarCestoDeRoupa } from '../cestoDeRoupa'
import { montarPrateleiraDeFrascos } from '../prateleiraDeFrascos'
import { montarLixeiraDePedal } from '../lixeiraDePedal'
import { montarTapeteDeBanheiro } from '../tapeteDeBanheiro'
import { montarPortaPapel } from '../portaPapel'
import { montarMesaDeAutopsia } from '../mesaDeAutopsia'
import { montarMacaComLencol } from '../macaComLencol'
import { montarCamaraFrigorifica } from '../camaraFrigorifica'
import { montarEsterilizador } from '../esterilizador'
import { montarLuminariaArticulada } from '../luminariaArticulada'
import { montarBandejaDeInstrumentos } from '../bandejaDeInstrumentos'
import { montarMesaDeLaboratorio } from '../mesaDeLaboratorio'
import { montarPanelasEBacias } from '../panelasEBacias'
import { montarCadeiraGiratoria } from '../cadeiraGiratoria'
import { montarMaquinaDeEscrever } from '../maquinaDeEscrever'
import { montarElevadorAntigo } from '../elevadorAntigo'
import { montarAlcapao } from '../alcapao'
import { montarDeckDeMadeira } from '../deckDeMadeira'
import { montarColunaQuebrada } from '../colunaQuebrada'
import { montarAltarRedondo } from '../altarRedondo'
import { montarLajeDeSacrificio } from '../lajeDeSacrificio'
import { montarTumuloDePedra } from '../tumuloDePedra'
import { montarCarroAntigo } from '../carroAntigo'
import { montarPrateleiraDeToalhas } from '../prateleiraDeToalhas'
import { montarCadeiraDeEspaldarAlto } from '../cadeiraDeEspaldarAlto'
import { montarCentroDeMesa } from '../centroDeMesa'
import { montarLapideTorta } from '../lapideTorta'
import { montarMontanhaGrande, montarMontanhaMedia, montarMontanhaPequena } from '../montanha'
import { montarTorreDoDragao } from '../torreDoDragao'
import { montarEstatuaDeCavalo, montarEstatuaDeCavaloSemPedestal } from '../estatuaDeCavalo'
import { montarCadeiraDeFerro } from '../cadeiraDeFerro'
import { montarMesaDeFerro } from '../mesaDeFerro'
import { montarCatreDeFerro } from '../catreDeFerro'
import { montarEsteiraDePalha } from '../esteiraDePalha'
import { montarBaldeDeDejetos } from '../baldeDeDejetos'
import { montarGrilhoesDeParede } from '../grilhoesDeParede'
import { montarBolaDeFerroComCorrente } from '../bolaDeFerroComCorrente'
import { montarLatrinaDeCela } from '../latrinaDeCela'
import { montarBancoDePedra } from '../bancoDePedra'
import { montarMesaDoCarcereiro } from '../mesaDoCarcereiro'
import { montarQuadroDeChaves } from '../quadroDeChaves'
import { montarJaulaDeChao } from '../jaulaDeChao'
import { montarRaloDeMasmorra } from '../raloDeMasmorra'
import { montarBauDeFerro } from '../bauDeFerro'
import { montarTabuaDePregos } from '../tabuaDePregos'
import { montarCepoDoCarrasco } from '../cepoDoCarrasco'
import { montarPosteDeAcoite } from '../posteDeAcoite'
import { montarGradeDeCorredor } from '../gradeDeCorredor'
import { montarCorpoAmortalhado } from '../corpoAmortalhado'
import { montarPranchaDeTortura } from '../pranchaDeTortura'
import { montarBraseiroComFerros } from '../braseiroComFerros'
import { montarFossoDeBrasas } from '../fossoDeBrasas'
import { montarRodaDeTortura } from '../rodaDeTortura'
import { montarGuilhotina } from '../guilhotina'
import { montarPertencesConfiscados } from '../pertencesConfiscados'
import { montarGuinchoDeCorrente } from '../guinchoDeCorrente'
import { montarFossoDoSalao } from '../fossoDoSalao'
import { montarPilarComBraseiro } from '../pilarComBraseiro'
import { montarLanternaGradeada } from '../lanternaGradeada'
import { montarGloboDeLuzRubra } from '../globoDeLuzRubra'
import { montarSeloDeOrbitas } from '../seloDeOrbitas'
import { montarPlataformaDeRitual } from '../plataformaDeRitual'
import { montarGargula } from '../gargula'
import { montarEstatuaDeBesta } from '../estatuaDeBesta'
import { montarEstatuaEncapuzada } from '../estatuaEncapuzada'
import { montarPonteDeCorrente } from '../ponteDeCorrente'
import { montarSarcofagoEntreaberto } from '../sarcofagoEntreaberto'
import { montarSarcofagoDeBronze } from '../sarcofagoDeBronze'
import { montarCaixaoDeFerro } from '../caixaoDeFerro'
import { montarLajeTumular } from '../lajeTumular'
import { montarNichoFunerario } from '../nichoFunerario'
import { montarColunaLisa } from '../colunaLisa'
import { montarPilastraQuadrada } from '../pilastraQuadrada'
import { montarUrnaFuneraria } from '../urnaFuneraria'
import { montarColumbario } from '../columbario'
import { montarEstradoEmMeiaLua } from '../estradoEmMeiaLua'
import { montarSarcofagoDeCristais } from '../sarcofagoDeCristais'
import { montarRelicarioDeCristal } from '../relicarioDeCristal'
import { montarLajeTumularAcesa } from '../lajeTumularAcesa'
import { montarPedestalComCristal } from '../pedestalComCristal'
import { montarArandelaDeCristal } from '../arandelaDeCristal'
import { montarBraseiroDeChamaFria } from '../braseiroDeChamaFria'
import { montarOssario } from '../ossario'
import { montarArcossolio } from '../arcossolio'
import { montarSeloDeCristal } from '../seloDeCristal'
import { montarPonteDePedraQuebrada } from '../ponteDePedraQuebrada'
import { montarPonteDeTabuasQuebrada } from '../ponteDeTabuasQuebrada'
import { montarCalcadaSobreAgua } from '../calcadaSobreAgua'
import { montarMuroEmRuina } from '../muroEmRuina'
import { montarPedestalEntalhado } from '../pedestalEntalhado'
import { montarColunaComGlifos } from '../colunaComGlifos'
import { montarEstelaMaia } from '../estelaMaia'
import { montarCabanaDeLajes } from '../cabanaDeLajes'
import { montarTanqueComBorda } from '../tanqueComBorda'
import { montarPiramideEmDegraus } from '../piramideEmDegraus'
import { montarTopoDoTemplo } from '../topoDoTemplo'
import { montarCabecaColossal } from '../cabecaColossal'
import { montarIdoloDourado } from '../idoloDourado'
import { montarCascataEmDegraus } from '../cascataEmDegraus'
import { montarPonteSobrePilares } from '../ponteSobrePilares'
import { montarCatreDesarrumado } from '../catreDesarrumado'
import { montarCamaDeCaixotes } from '../camaDeCaixotes'
import { montarMesaDeCaixote } from '../mesaDeCaixote'
import { montarCadeiraRemendada } from '../cadeiraRemendada'
import { montarBancoCorrido } from '../bancoCorrido'
import { montarCortinaDePassagem } from '../cortinaDePassagem'
import { montarTrouxaDeRoupa } from '../trouxaDeRoupa'
import { montarPassarelaDeTabuas } from '../passarelaDeTabuas'
import { montarVasoComPiaDeAco } from '../vasoComPiaDeAco'
import { montarMesinhaDeCela } from '../mesinhaDeCela'
import { montarMesaDePatio } from '../mesaDePatio'
import { montarChuveiroColetivo } from '../chuveiroColetivo'
import { montarArmarioDeVestiario } from '../armarioDeVestiario'
import { montarCadeiraDePlastico } from '../cadeiraDePlastico'
import { montarMaquinaDeLavar } from '../maquinaDeLavar'
import { montarLeitoHospitalar } from '../leitoHospitalar'
import { montarMesaComComputador } from '../mesaComComputador'
import { montarCercaDeAlambrado } from '../cercaDeAlambrado'
import { montarArquibancadaDePedra } from '../arquibancadaDePedra'
import { montarFossoDeArena } from '../fossoDeArena'
import { montarBalaustradaDeCamarote } from '../balaustradaDeCamarote'
import { montarPocoDeSangue } from '../pocoDeSangue'
import { montarVelaNoPires } from '../velaNoPires'
import { montarSalamandra } from '../salamandra'
import { montarMonteDeEntulho } from '../monteDeEntulho'
import { montarCamaDeTrapos } from '../camaDeTrapos'
import { montarPlacaDePressao } from '../placaDePressao'
import { montarEscadaDeMao } from '../escadaDeMao'
import { montarCorrentePendurada } from '../correntePendurada'
import { montarPortaoDeJaula } from '../portaoDeJaula'
import { montarLaminaPendularParada } from '../laminaPendular'
import { montarPecaDeXadrez } from '../pecaDeXadrez'
import { montarCarrinhoDeMina } from '../carrinhoDeMina'
import { montarTrilhoDeMina } from '../trilhoDeMina'
import { montarEscoraDeMina } from '../escoraDeMina'
import { montarPilhaDeMinerio } from '../pilhaDeMinerio'
import { montarCano } from '../cano'
import { montarSaidaDeEsgoto } from '../saidaDeEsgoto'
import { montarComporta } from '../comporta'
import { montarFonteDeParedeCorrendo } from '../fonteDeParede'
import { montarRodaDeCarroca } from '../rodaDeCarroca'
import { montarBancoDeTronco } from '../bancoDeTronco'
import { montarCasinhaDeCachorro } from '../casinhaDeCachorro'
import { montarBonecoDeNeve } from '../bonecoDeNeve'
import { montarIglu } from '../iglu'
import { montarTreno } from '../treno'
import { montarPortalMagicoInfernal } from '../portalMagico'
import { montarRespiradouroVulcanico } from '../respiradouroVulcanico'
import { montarEstacaComCranio } from '../estacaComCranio'
import { montarPilarDeOssos } from '../pilarDeOssos'
import { montarEngrenagemSimples } from '../engrenagem'
import { montarRelogioDePeClassico } from '../relogioDePe'
import { montarCaldeiraAVapor } from '../caldeiraAVapor'
import { montarAutomato } from '../automato'
import { montarMostradorDeRelogioInteiro } from '../mostradorDeRelogio'
import { montarEsferaArmilarInteira } from '../esferaArmilar'
import { montarPainelDeValvulas } from '../painelDeValvulas'
import { montarPosteDeLuzModerno } from '../posteDeLuzModerno'
import { montarSemaforo } from '../semaforo'
import { montarHidrante } from '../hidrante'
import { montarPlacaDeTransito } from '../placaDeTransito'
import { montarLixeiraDeRua } from '../lixeiraDeRua'
import { montarCarroModerno } from '../carroModerno'
import { montarConeDeTransito } from '../coneDeTransito'
import { montarPontoDeOnibus } from '../pontoDeOnibus'
import { montarEsfinge } from '../esfinge'
import { montarColunaEgipcia } from '../colunaEgipcia'
import { montarBarracaDeEspeciarias } from '../barracaDeEspeciarias'
import { montarOssadaGigante } from '../ossadaGigante'
import { montarPintura } from '../pintura'
import { montarAlavancaDeParede } from '../alavancaDeParede'
import { montarAlavancaDeChao } from '../alavancaDeChao'
import { montarPainelDeAlavancas } from '../painelDeAlavancas'
import { montarManivelaDeValvula } from '../manivelaDeValvula'
import { montarFungosGrandes, montarFungosMedios, montarFungosPequenos } from '../fungosDeEsgoto'
import { montarDegrausParaOCanal } from '../degrausParaOCanal'
import { montarCisterna } from '../cisterna'
import { montarTubulao } from '../tubulao'
import { montarTubulaoVertical } from '../tubulaoVertical'
import { montarFeixeDeCanos } from '../feixeDeCanos'
import { montarChamineIndustrial } from '../chamineIndustrial'
import { montarCaldeiraColossal } from '../caldeiraColossal'
import { montarTamborQuimico } from '../tamborQuimico'
import { montarVigaTrelicada } from '../vigaTrelicada'
import { montarGuardaCorpoDeAco } from '../guardaCorpoDeAco'
import { montarRespiroBlindado } from '../respiroBlindado'
import { montarGuindasteDeTorre } from '../guindasteDeTorre'
import { montarCanhaoColossal } from '../canhaoColossal'
import { montarCanhaoColossalDeFrente } from '../canhaoColossalDeFrente'
import { montarCanhaoDeCasamata } from '../canhaoDeCasamata'
import { montarCanhaoDeMuralha } from '../canhaoDeMuralha'
import { montarTorretaEmDomo } from '../torretaEmDomo'
import { montarTorreaoComCanhao } from '../torreaoComCanhao'
import { montarParapeitoComAmeias } from '../parapeitoComAmeias'
import { montarLanceDeDegraus } from '../lanceDeDegraus'
import { montarFrontaoDeTemplo } from '../frontaoDeTemplo'
import { montarPredioDeJanelas } from '../predioDeJanelas'
import { montarEstufaDeVidro } from '../estufaDeVidro'
import { montarBombaDePistao } from '../bombaDePistao'
import { montarCadinhoDeFundicao } from '../cadinhoDeFundicao'
import { montarColunaDeDescarga } from '../colunaDeDescarga'
import { montarCubaDeComposto } from '../cubaDeComposto'
import { montarDestiladorIndustrial } from '../destiladorIndustrial'
import { montarDinamoGigante } from '../dinamoGigante'
import { montarEscadaDeMarinheiro } from '../escadaDeMarinheiro'
import { montarQuadroDeDisjuntores } from '../quadroDeDisjuntores'
import { montarRodaDeEmpurrar } from '../rodaDeEmpurrar'
import { montarVentiladorGigante } from '../ventiladorGigante'
import { montarCanhaoAntiaereo } from '../canhaoAntiaereo'
import { montarCanhaoDeJato } from '../canhaoDeJato'
import { montarCanhaoLongo } from '../canhaoLongo'
import { montarCanhaoOrgao } from '../canhaoOrgao'
import { montarCupulaBlindada } from '../cupulaBlindada'
import { montarMorteiroDeCerco } from '../morteiroDeCerco'
import { montarPrateleiraDeCanos } from '../prateleiraDeCanos'
import { montarBussolaDeAmpulheta } from '../bussolaDeAmpulheta'
import { montarBussolaDeEsfera } from '../bussolaDeEsfera'
import { montarBussolaDePedestalInteira } from '../bussolaDePedestal'
import { montarEstanteDeBussolas } from '../estanteDeBussolas'
import { montarMesaDeCalibragem } from '../mesaDeCalibragem'
import { montarMastroDeSinais } from '../mastroDeSinais'
import { montarRelogioEmblemaInteiro } from '../relogioEmblema'
import { montarSobradoDeArdosia } from '../sobradoDeArdosia'
import { montarTanqueDeVidro } from '../tanqueDeVidro'
import { MONTADORES_DA_ARTE_NOVA } from './desenhosDaArteNova'

export const MONTADORES_DA_SEGUNDA_METADE = {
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
  // A leva de 14/12/2026 (a fábrica e a fortaleza): o desenho da 1ª versão de cada peça; as outras estão em `versoes/`.
  tubulao: montarTubulao,
  tubulaoVertical: montarTubulaoVertical,
  feixeDeCanos: montarFeixeDeCanos,
  chamineIndustrial: montarChamineIndustrial,
  caldeiraColossal: montarCaldeiraColossal,
  tamborQuimico: montarTamborQuimico,
  vigaTrelicada: montarVigaTrelicada,
  guardaCorpoDeAco: montarGuardaCorpoDeAco,
  respiroBlindado: montarRespiroBlindado,
  guindasteDeTorre: montarGuindasteDeTorre,
  canhaoColossal: montarCanhaoColossal,
  canhaoColossalDeFrente: montarCanhaoColossalDeFrente,
  canhaoDeCasamata: montarCanhaoDeCasamata,
  canhaoDeMuralha: montarCanhaoDeMuralha,
  torretaEmDomo: montarTorretaEmDomo,
  torreaoComCanhao: montarTorreaoComCanhao,
  parapeitoComAmeias: montarParapeitoComAmeias,
  lanceDeDegraus: montarLanceDeDegraus,
  frontaoDeTemplo: montarFrontaoDeTemplo,
  predioDeJanelas: montarPredioDeJanelas,
  estufaDeVidro: montarEstufaDeVidro,
  // A leva de 15/12/2026: o desenho da 1ª versão de cada peça; as outras estão em `versoes/`. A bússola de pedestal e o
  // relógio entram inteiros (agulha e ponteiros juntos); a parte parada deles é a de `pecasQueMexem.ts`.
  bombaDePistao: montarBombaDePistao,
  cadinhoDeFundicao: montarCadinhoDeFundicao,
  colunaDeDescarga: montarColunaDeDescarga,
  cubaDeComposto: montarCubaDeComposto,
  destiladorIndustrial: montarDestiladorIndustrial,
  dinamoGigante: montarDinamoGigante,
  escadaDeMarinheiro: montarEscadaDeMarinheiro,
  quadroDeDisjuntores: montarQuadroDeDisjuntores,
  rodaDeEmpurrar: montarRodaDeEmpurrar,
  ventiladorGigante: montarVentiladorGigante,
  canhaoAntiaereo: montarCanhaoAntiaereo,
  canhaoDeJato: montarCanhaoDeJato,
  canhaoLongo: montarCanhaoLongo,
  canhaoOrgao: montarCanhaoOrgao,
  cupulaBlindada: montarCupulaBlindada,
  morteiroDeCerco: montarMorteiroDeCerco,
  prateleiraDeCanos: montarPrateleiraDeCanos,
  bussolaDeAmpulheta: montarBussolaDeAmpulheta,
  bussolaDeEsfera: montarBussolaDeEsfera,
  bussolaDePedestal: montarBussolaDePedestalInteira,
  estanteDeBussolas: montarEstanteDeBussolas,
  mesaDeCalibragem: montarMesaDeCalibragem,
  mastroDeSinais: montarMastroDeSinais,
  relogioEmblema: montarRelogioEmblemaInteiro,
  sobradoDeArdosia: montarSobradoDeArdosia,
  tanqueDeVidro: montarTanqueDeVidro,
  // Os móveis de imagem da taverna, lote 1 (20/12/2026): o desenho é o PNG do estúdio (`lib/mobilia/moveisDeImagem.ts`,
  // `pixi/moveis/chaveDeImagem.ts`). A linha só existe porque a tabela cobre todo tipo: a chave do Atual
  // (`pixi/moveis/chaveDoMovel.ts`) os recusa antes, então este montador nunca é chamado.
  prateleiraDeGarrafas: semDesenhoPorCodigo,
  bancoDeEncosto: semDesenhoPorCodigo,
  barrilNoCavalete: semDesenhoPorCodigo,
  lareiraDeCoifa: semDesenhoPorCodigo,
  lareiraCentral: semDesenhoPorCodigo,
  mesaRedondaDeSeis: semDesenhoPorCodigo,
  // Os das 8 salas (20/12/2026, `lib/mobilia/doMovelDeImagem/`): o mesmo, gerados do estúdio.
  ...porMovelDasSalas(() => semDesenhoPorCodigo),
  ...MONTADORES_DA_ARTE_NOVA,
} as const satisfies Partial<Record<TipoMobilia, MontarMovel>>
