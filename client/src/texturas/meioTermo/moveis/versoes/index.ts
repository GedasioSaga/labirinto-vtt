/**
 * O DESENHO DE CADA VERSÃO (I0-a do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`): para cada
 * tipo com versão (`lib/mobilia/versoes.ts`), o montador de cada versão que não é a 1ª. A 1ª é sempre o desenho de
 * `MONTADORES` (`../index.ts`), o de hoje. `montarCena` pergunta aqui primeiro.
 *
 * Cada `<tipo>Versoes.ts` é do desenhista (só cria o arquivo; contrato em `docs/design/arte-temas/COMO-DESENHAR.md`).
 * A linha deste registro é do integrador, junto da linha da tabela em `lib/mobilia/versoes.ts`, com os mesmos ids.
 */
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import { soOsDesenhos, VERSOES_NOVAS_DE_ANTES } from '../vapor/indice'
import { DESENHOS_NOVOS_DAS_DE_ANTES } from '../pontosTuristicos/indice'
import { comAsDoDieselpunk } from '../dieselpunk/indice'
import { comAsDoFrostpunk } from '../frostpunk/indice'
import { versoesDoNichoFunerario } from './nichoFunerarioVersoes'
import { versoesDoPiramideEmDegraus } from './piramideEmDegrausVersoes'
import { versoesDoBau } from './bauVersoes'
import { versoesDoCelaComGrade } from './celaComGradeVersoes'
import { versoesDoAlcapao } from './alcapaoVersoes'
import { versoesDoArmadilhaDeEspinhos } from './armadilhaDeEspinhosVersoes'
import { versoesDoGaiolaSuspensa } from './gaiolaSuspensaVersoes'
import { versoesDoPlacaDePressao } from './placaDePressaoVersoes'
import { versoesDoCancelaListrada } from './cancelaListradaVersoes'
import { versoesDoPonteLevadica } from './ponteLevadicaVersoes'
import { versoesDoEscadaDeMao } from './escadaDeMaoVersoes'
import { versoesDoCorrentePendurada } from './correntePenduradaVersoes'
import { versoesDoPortaoDeJaula } from './portaoDeJaulaVersoes'
import { GRADES_QUE_ABREM } from '../../../../regras/abreEFecha/chave'
import { versoesDoPortaoComGradeLevadica } from './portaoComGradeLevadicaVersoes'
import { versoesDoJaulaDeChao } from './jaulaDeChaoVersoes'
import { versoesDoLaminaPendular } from './laminaPendularVersoes'
import { versoesDoBraseiro } from './braseiroVersoes'
import { versoesDoTochaDeParede } from './tochaDeParedeVersoes'
import { versoesDoTochaDePe } from './tochaDePeVersoes'
import { versoesDosSacosDeAreia } from './sacosDeAreiaVersoes'
import { versoesDoPilarComBraseiro } from './pilarComBraseiroVersoes'
import { versoesDoGrilhoesDeParede } from './grilhoesDeParedeVersoes'
import { versoesDoEstanteDeLivros } from './estanteDeLivrosVersoes'
import { versoesDoTronoReal } from './tronoRealVersoes'
import { versoesDoTapecariaDeParede } from './tapecariaDeParedeVersoes'
import { versoesDoEstandarteDePe } from './estandarteDePeVersoes'
import { versoesDoLustreDeVelas } from './lustreDeVelasVersoes'
import { versoesDoLareira } from './lareiraVersoes'
import { versoesDoEstatua } from './estatuaVersoes'
import { versoesDoPecaDeXadrez } from './pecaDeXadrezVersoes'
import { versoesDoCarrinhoDeMina } from './carrinhoDeMinaVersoes'
import { versoesDoTrilhoDeMina } from './trilhoDeMinaVersoes'
import { versoesDoEscoraDeMina } from './escoraDeMinaVersoes'
import { versoesDoPilhaDeMinerio } from './pilhaDeMinerioVersoes'
import { versoesDaBigorna } from './bigornaVersoes'
import { versoesDoCano } from './canoVersoes'
import { versoesDoSaidaDeEsgoto } from './saidaDeEsgotoVersoes'
import { versoesDoComporta } from './comportaVersoes'
import { versoesDoBueiro } from './bueiroVersoes'
import { versoesDaCisterna } from './cisternaVersoes'
import { versoesDoRaloDeMasmorra } from './raloDeMasmorraVersoes'
import { versoesDoGradeDeCorredor } from './gradeDeCorredorVersoes'
import { versoesDoPlacaDeLoja } from './placaDeLojaVersoes'
import { versoesDoCarroca } from './carrocaVersoes'
import { versoesDoBarraca } from './barracaVersoes'
import { versoesDoLampiao } from './lampiaoVersoes'
import { versoesDoPoco } from './pocoVersoes'
import { versoesDoFonteDeParede } from './fonteDeParedeVersoes'
import { versoesDoCerca } from './cercaVersoes'
import { versoesDoHorta } from './hortaVersoes'
import { versoesDoBarril } from './barrilVersoes'
import { versoesDoRodaDeCarroca } from './rodaDeCarrocaVersoes'
import { versoesDoBancoDeTronco } from './bancoDeTroncoVersoes'
import { versoesDoCasinhaDeCachorro } from './casinhaDeCachorroVersoes'
import { versoesDoMuroBaixoDePedra } from './muroBaixoDePedraVersoes'
import { versoesDoBancoDePraca } from './bancoDePracaVersoes'
import { versoesDoBonecoDeNeve } from './bonecoDeNeveVersoes'
import { versoesDoIglu } from './igluVersoes'
import { versoesDoTreno } from './trenoVersoes'
import { versoesDoPortalMagico } from './portalMagicoVersoes'
import { versoesDoRespiradouroVulcanico } from './respiradouroVulcanicoVersoes'
import { versoesDaPonteDeCorrente } from './ponteDeCorrenteVersoes'
import { versoesDaOssadaGigante } from './ossadaGiganteVersoes'
import { versoesDoEstacaComCranio } from './estacaComCranioVersoes'
import { versoesDaCadeiraGiratoria } from './cadeiraGiratoriaVersoes'
import { versoesDoCaldeirao } from './caldeiraoVersoes'
import { versoesDoEngrenagem } from './engrenagemVersoes'
import { versoesDoRelogioDePe } from './relogioDePeVersoes'
import { versoesDoCaldeiraAVapor } from './caldeiraAVaporVersoes'
import { versoesDoAutomato } from './automatoVersoes'
import { versoesDoMostradorDeRelogio } from './mostradorDeRelogioVersoes'
import { versoesDoEsferaArmilar } from './esferaArmilarVersoes'
import { versoesDoPosteDeLuzModerno } from './posteDeLuzModernoVersoes'
import { versoesDoSemaforo } from './semaforoVersoes'
import { versoesDoPlacaDeTransito } from './placaDeTransitoVersoes'
import { versoesDoLixeiraDeRua } from './lixeiraDeRuaVersoes'
import { versoesDoCarroModerno } from './carroModernoVersoes'
import { versoesDoConeDeTransito } from './coneDeTransitoVersoes'
import { versoesDoTenda } from './tendaVersoes'
import { versoesDoEsfinge } from './esfingeVersoes'
import { versoesDoColunaEgipcia } from './colunaEgipciaVersoes'
import { versoesDoPintura } from './pinturaVersoes'
import { versoesDoTubulao } from './tubulaoVersoes'
import { versoesDoTubulaoVertical } from './tubulaoVerticalVersoes'
import { versoesDoFeixeDeCanos } from './feixeDeCanosVersoes'
import { versoesDaChamineIndustrial } from './chamineIndustrialVersoes'
import { versoesDaCaldeiraColossal } from './caldeiraColossalVersoes'
import { versoesDoTamborQuimico } from './tamborQuimicoVersoes'
import { versoesDaVigaTrelicada } from './vigaTrelicadaVersoes'
import { versoesDoGuardaCorpoDeAco } from './guardaCorpoDeAcoVersoes'
import { versoesDoRespiroBlindado } from './respiroBlindadoVersoes'
import { versoesDoGuindasteDeTorre } from './guindasteDeTorreVersoes'
import { versoesDoCanhaoColossal } from './canhaoColossalVersoes'
import { versoesDoCanhaoDeCasamata } from './canhaoDeCasamataVersoes'
import { versoesDoCanhaoDeMuralha } from './canhaoDeMuralhaVersoes'
import { versoesDaTorretaEmDomo } from './torretaEmDomoVersoes'
import { versoesDoTorreaoComCanhao } from './torreaoComCanhaoVersoes'
import { versoesDoParapeitoComAmeias } from './parapeitoComAmeiasVersoes'
import { versoesDoLanceDeDegraus } from './lanceDeDegrausVersoes'
import { versoesDoFrontaoDeTemplo } from './frontaoDeTemploVersoes'
import { versoesDoPredioDeJanelas } from './predioDeJanelasVersoes'
import { versoesDaEstufaDeVidro } from './estufaDeVidroVersoes'
import { versoesDaBombaDePistao } from './bombaDePistaoVersoes'
import { versoesDoCadinhoDeFundicao } from './cadinhoDeFundicaoVersoes'
import { versoesDaColunaDeDescarga } from './colunaDeDescargaVersoes'
import { versoesDaCubaDeComposto } from './cubaDeCompostoVersoes'
import { versoesDoDestiladorIndustrial } from './destiladorIndustrialVersoes'
import { versoesDoDinamoGigante } from './dinamoGiganteVersoes'
import { versoesDaEscadaDeMarinheiro } from './escadaDeMarinheiroVersoes'
import { versoesDoQuadroDeDisjuntores } from './quadroDeDisjuntoresVersoes'
import { versoesDaRodaDeEmpurrar } from './rodaDeEmpurrarVersoes'
import { versoesDoVentiladorGigante } from './ventiladorGiganteVersoes'
import { versoesDoCanhaoAntiaereo } from './canhaoAntiaereoVersoes'
import { versoesDoCanhaoDeJato } from './canhaoDeJatoVersoes'
import { versoesDoCanhaoLongo } from './canhaoLongoVersoes'
import { versoesDaCupulaBlindada } from './cupulaBlindadaVersoes'
import { versoesDoMorteiroDeCerco } from './morteiroDeCercoVersoes'
import { versoesDaPrateleiraDeCanos } from './prateleiraDeCanosVersoes'
import { versoesDaBussolaDeAmpulheta } from './bussolaDeAmpulhetaVersoes'
import { versoesDaBussolaDeEsfera } from './bussolaDeEsferaVersoes'
import { versoesDaBussolaDePedestal } from './bussolaDePedestalVersoes'
import { versoesDaEstanteDeBussolas } from './estanteDeBussolasVersoes'
import { versoesDoMastroDeSinais } from './mastroDeSinaisVersoes'
import { versoesDoRelogioEmblema } from './relogioEmblemaVersoes'
import { versoesDoSobradoDeArdosia } from './sobradoDeArdosiaVersoes'
import { versoesDoTanqueDeVidro } from './tanqueDeVidroVersoes'
import { versoesDoArmario } from './armarioVersoes'
import { VERSOES_DA_ARTE_NOVA } from '../doIndice/desenhosDaArteNova'
import { VERSOES_DA_MARINHA_NAS_DE_ANTES } from './daMarinhaVersoes'

/** O montador de cada versão, pelo id gravado em `Prop.mobiliaVersao` (a 1ª versão não entra). */
export type VersoesDesenhadas = Readonly<Record<string, MontarMovel>>

export const VERSOES_DESENHADAS: Readonly<Partial<Record<TipoMobilia, VersoesDesenhadas>>> = comAsDoFrostpunk(comAsDoDieselpunk({
  nichoFunerario: versoesDoNichoFunerario,
  piramideEmDegraus: versoesDoPiramideEmDegraus,
  // Lote L01 do plano de arte por tema (28/11/2026).
  bau: versoesDoBau,
  celaComGrade: versoesDoCelaComGrade,
  alcapao: versoesDoAlcapao,
  armadilhaDeEspinhos: versoesDoArmadilhaDeEspinhos,
  gaiolaSuspensa: versoesDoGaiolaSuspensa,
  placaDePressao: versoesDoPlacaDePressao,
  cancelaListrada: versoesDoCancelaListrada,
  ponteLevadica: versoesDoPonteLevadica,
  escadaDeMao: versoesDoEscadaDeMao,
  correntePendurada: versoesDoCorrentePendurada,
  portaoDeJaula: versoesDoPortaoDeJaula,
  // A grade e a jaula que abrem e fecham: só com a chave ligada (`regras/abreEFecha/chave.ts`).
  ...(GRADES_QUE_ABREM ? { portaoComGradeLevadica: versoesDoPortaoComGradeLevadica, jaulaDeChao: versoesDoJaulaDeChao } : {}),
  // Lote L02 (a lâmina pendular entrou em 29/11/2026, com o animador `oscilar` ligado na tela).
  laminaPendular: versoesDoLaminaPendular,
  braseiro: versoesDoBraseiro,
  tochaDeParede: versoesDoTochaDeParede,
  tochaDePe: versoesDoTochaDePe,
  sacosDeAreia: versoesDosSacosDeAreia,
  pilarComBraseiro: versoesDoPilarComBraseiro,
  grilhoesDeParede: versoesDoGrilhoesDeParede,
  estanteDeLivros: versoesDoEstanteDeLivros,
  // Lote L03.
  tronoReal: versoesDoTronoReal,
  tapecariaDeParede: versoesDoTapecariaDeParede,
  estandarteDePe: versoesDoEstandarteDePe,
  lustreDeVelas: versoesDoLustreDeVelas,
  lareira: versoesDoLareira,
  estatua: versoesDoEstatua,
  pecaDeXadrez: versoesDoPecaDeXadrez,
  // A onda 2: L04 (a mina).
  carrinhoDeMina: versoesDoCarrinhoDeMina,
  trilhoDeMina: versoesDoTrilhoDeMina,
  escoraDeMina: versoesDoEscoraDeMina,
  pilhaDeMinerio: versoesDoPilhaDeMinerio,
  // A mina do dono (29/12/2026): a bigorna ganha a de campo.
  bigorna: versoesDaBigorna,
  // L05 (o esgoto).
  cano: versoesDoCano,
  saidaDeEsgoto: versoesDoSaidaDeEsgoto,
  comporta: versoesDoComporta,
  bueiro: versoesDoBueiro,
  cisterna: versoesDaCisterna,
  raloDeMasmorra: versoesDoRaloDeMasmorra,
  gradeDeCorredor: versoesDoGradeDeCorredor,
  // L06 (a cidade medieval).
  placaDeLoja: versoesDoPlacaDeLoja,
  carroca: versoesDoCarroca,
  barraca: versoesDoBarraca,
  lampiao: versoesDoLampiao,
  poco: versoesDoPoco,
  fonteDeParede: versoesDoFonteDeParede,
  // A onda 3: L07 (a vila e a fazenda).
  cerca: versoesDoCerca,
  horta: versoesDoHorta,
  barril: versoesDoBarril,
  rodaDeCarroca: versoesDoRodaDeCarroca,
  bancoDeTronco: versoesDoBancoDeTronco,
  casinhaDeCachorro: versoesDoCasinhaDeCachorro,
  // L08 (a neve).
  muroBaixoDePedra: versoesDoMuroBaixoDePedra,
  bancoDePraca: versoesDoBancoDePraca,
  bonecoDeNeve: versoesDoBonecoDeNeve,
  iglu: versoesDoIglu,
  treno: versoesDoTreno,
  // L09 (a lava e o inferno). O redemoinho do portal e o vapor do respiradouro e do caldeirão verde esperam os
  // animadores `girar` e `vapor` na tela: até lá a imagem é a inteira, em repouso.
  portalMagico: versoesDoPortalMagico,
  respiradouroVulcanico: versoesDoRespiradouroVulcanico,
  ponteDeCorrente: versoesDaPonteDeCorrente,
  ossadaGigante: versoesDaOssadaGigante,
  estacaComCranio: versoesDoEstacaComCranio,
  caldeirao: versoesDoCaldeirao,
  // L10 (os mecanismos), cada versão inteira e em repouso, como as do portal.
  engrenagem: versoesDoEngrenagem,
  relogioDePe: versoesDoRelogioDePe,
  caldeiraAVapor: versoesDoCaldeiraAVapor,
  automato: versoesDoAutomato,
  mostradorDeRelogio: versoesDoMostradorDeRelogio,
  esferaArmilar: versoesDoEsferaArmilar,
  // L11 (a cidade moderna). O Ciclo do semáforo é a imagem inteira em repouso, no vermelho.
  posteDeLuzModerno: versoesDoPosteDeLuzModerno,
  semaforo: versoesDoSemaforo,
  placaDeTransito: versoesDoPlacaDeTransito,
  lixeiraDeRua: versoesDoLixeiraDeRua,
  carroModerno: versoesDoCarroModerno,
  coneDeTransito: versoesDoConeDeTransito,
  // L12 (o deserto): a tenda Beduína e a Com neve, a esfinge em ruína e a coluna quebrada.
  tenda: versoesDoTenda,
  esfinge: versoesDoEsfinge,
  colunaEgipcia: versoesDoColunaEgipcia,
  // A pintura de parede (28/11/2026): as 5 pinturas de fábrica depois da Paisagem e a janela da imagem do mestre.
  pintura: versoesDoPintura,
  // A leva de 14/12/2026 (a fábrica e a fortaleza); o canhão colossal de frente tem uma versão só.
  tubulao: versoesDoTubulao,
  tubulaoVertical: versoesDoTubulaoVertical,
  feixeDeCanos: versoesDoFeixeDeCanos,
  chamineIndustrial: versoesDaChamineIndustrial,
  caldeiraColossal: versoesDaCaldeiraColossal,
  tamborQuimico: versoesDoTamborQuimico,
  vigaTrelicada: versoesDaVigaTrelicada,
  guardaCorpoDeAco: versoesDoGuardaCorpoDeAco,
  respiroBlindado: versoesDoRespiroBlindado,
  guindasteDeTorre: versoesDoGuindasteDeTorre,
  canhaoColossal: versoesDoCanhaoColossal,
  canhaoDeCasamata: versoesDoCanhaoDeCasamata,
  canhaoDeMuralha: versoesDoCanhaoDeMuralha,
  torretaEmDomo: versoesDaTorretaEmDomo,
  torreaoComCanhao: versoesDoTorreaoComCanhao,
  parapeitoComAmeias: versoesDoParapeitoComAmeias,
  lanceDeDegraus: versoesDoLanceDeDegraus,
  frontaoDeTemplo: versoesDoFrontaoDeTemplo,
  predioDeJanelas: versoesDoPredioDeJanelas,
  estufaDeVidro: versoesDaEstufaDeVidro,
  // A leva de 15/12/2026; o canhão órgão e a mesa de calibragem têm uma versão só.
  bombaDePistao: versoesDaBombaDePistao,
  cadinhoDeFundicao: versoesDoCadinhoDeFundicao,
  colunaDeDescarga: versoesDaColunaDeDescarga,
  cubaDeComposto: versoesDaCubaDeComposto,
  destiladorIndustrial: versoesDoDestiladorIndustrial,
  dinamoGigante: versoesDoDinamoGigante,
  escadaDeMarinheiro: versoesDaEscadaDeMarinheiro,
  quadroDeDisjuntores: versoesDoQuadroDeDisjuntores,
  rodaDeEmpurrar: versoesDaRodaDeEmpurrar,
  ventiladorGigante: versoesDoVentiladorGigante,
  canhaoAntiaereo: versoesDoCanhaoAntiaereo,
  canhaoDeJato: versoesDoCanhaoDeJato,
  canhaoLongo: versoesDoCanhaoLongo,
  cupulaBlindada: versoesDaCupulaBlindada,
  morteiroDeCerco: versoesDoMorteiroDeCerco,
  prateleiraDeCanos: versoesDaPrateleiraDeCanos,
  bussolaDeAmpulheta: versoesDaBussolaDeAmpulheta,
  bussolaDeEsfera: versoesDaBussolaDeEsfera,
  bussolaDePedestal: versoesDaBussolaDePedestal,
  estanteDeBussolas: versoesDaEstanteDeBussolas,
  mastroDeSinais: versoesDoMastroDeSinais,
  relogioEmblema: versoesDoRelogioEmblema,
  sobradoDeArdosia: versoesDoSobradoDeArdosia,
  tanqueDeVidro: versoesDoTanqueDeVidro,
  // O armário de cozinha de hoje (28/12/2026, lote M4).
  armario: versoesDoArmario,
  // A cadeira giratória de escritório (29/12/2026, a sala de rádio).
  cadeiraGiratoria: versoesDaCadeiraGiratoria,
  // O fole de fábrica e o rasgado, o painel de manômetros e o estourado (29/12/2026, o céu steampunk).
  fole: soOsDesenhos(VERSOES_NOVAS_DE_ANTES.fole),
  painelDeValvulas: soOsDesenhos(VERSOES_NOVAS_DE_ANTES.painelDeValvulas),
  // As versões grandes da roda-gigante, do carrossel, do coreto e da barraca de jogos (30/12/2026, os pontos turísticos).
  ...DESENHOS_NOVOS_DAS_DE_ANTES,
  // O beliche da tropa, o sino de alarme, as caixas de bordo, as balas no berço e o alvo de tiro (31/12/2026, as bases da Marinha).
  ...VERSOES_DA_MARINHA_NAS_DE_ANTES,
  ...VERSOES_DA_ARTE_NOVA,
}))

/** O montador da versão (`undefined` = a 1ª, versão sem desenho ou tipo sem versão: vale o de `MONTADORES`). */
export function montadorDaVersao(tipo: TipoMobilia, versao: string | undefined): MontarMovel | undefined {
  const versoes = VERSOES_DESENHADAS[tipo]
  if (versao === undefined || versoes === undefined || !Object.hasOwn(versoes, versao)) return undefined
  return versoes[versao]
}
