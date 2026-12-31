/**
 * A ALTURA DO QUE BARRA (23/12/2026, item 22): quantas casas de altura cada tipo tem para quem voa ou escala. TODO tipo que
 * barra de fábrica está aqui, o baixo também: o teste (`jeitos.test.ts`) reprova o tipo novo sem altura. O que não barra de
 * fábrica e não está aqui tem 1 casa, e a construção, 3 (`alturaDoQueBarra.ts`), para quando o mestre liga "Barra a
 * passagem". NÃO é a altura da sombra: ela continua a de `regras/sombra/alturas.ts`, e o mapa antigo desenha igual. O campo
 * para o mestre mudar a altura de cada peça é do item 3. Pura.
 */
import type { TipoMobilia } from '../../types/map'

/** Até a altura de uma pessoa: dá para escalar e para passar voando a 1 casa. */
const BAIXO = 1
/** Mais alto que uma pessoa: nem se escala, nem se passa voando a 1 casa. */
const ALTO = 2
/** Vai até o teto, ou perto dele. */
const ATE_O_TETO = 3

const BAIXOS: readonly TipoMobilia[] = [
  // Pedras, veículos, máquinas de cerco e o tonel.
  'pedrasERochas', 'pedraDesabada', 'carroca', 'carrocaQuebrada', 'carroAntigo', 'viaturaDePolicia', 'carroBatido', 'catapulta', 'balista', 'tonelDeAdega', 'tubulao', 'cadinhoDeFundicao', 'conteinerDeLixo', 'cacambaDeEntulho',
  // Cercas e muretas: a cerca de alambrado passa de uma casa, mas é feita para se escalar.
  'cercaDeAlambrado', 'balaustradaDeCamarote', 'parapeitoComAmeias',
  // O planador pousado: as asas ficam na altura do peito.
  'planadorAVapor',
  // O braço da cancela, na altura da cintura: quem escala pula, quem voa passa.
  'cancelaListrada',
  // A mureta e o poste com corrente da base (30/12/2026).
  'muretaDaBase', 'posteComCorrente',
  // A mina e a boia de amarrar da Marinha (31/12/2026): boiam na altura da cintura.
  'minaMaritima', 'boiaDeAmarrar',
  // O panelão do refeitório (31/12/2026): um fogão baixo com a panela, na altura do peito.
  'panelaoDoRefeitorio',
  // O altar de lava (30/12/2026): uma mesa de pedra na altura da cintura.
  'altarDeLava',
  // Canhões que se carregam do chão.
  'canhaoDeCasamata', 'canhaoDeMuralha', 'canhaoAntiaereo', 'canhaoDeJato', 'canhaoLongo', 'canhaoOrgao', 'morteiroDeCerco', 'canhaoGiratorioDuplo', 'canhaoDeBarragem', 'paramentoDaBarragem', 'rostoDoColosso', 'cidadeQueAnda',
  // Construções baixas: quem voa a 1 cruza a lava, então cruza também a beira do poço e o fosso.
  'poco', 'pocoDeSangue', 'chafariz', 'fossoDeBrasas', 'fossoDoSalao', 'fossoDeArena', 'tanqueComBorda', 'plataformaDeRitual', 'estradoEmMeiaLua', 'arquibancadaDePedra', 'chiqueiroCercado',
  // Pontes e calçadas, que só barram se o mestre ligar.
  'calcadaSobreAgua', 'passarelaDeTabuas', 'ponteDeCorrente', 'ponteDePedraQuebrada', 'ponteDeTabuasQuebrada', 'ponteSobrePilares',
]

const ALTOS: readonly TipoMobilia[] = [
  // Armários e guarda-roupas.
  'armario', 'guardaRoupa', 'armarioDeFerro', 'armarioDeVestiario', 'armarioVitrine', 'closetEmbutido', 'camaArmario', 'gaveteiroDeBoticario', 'aparadorDeBaixela',
  // Estantes e prateleiras de chão.
  'estanteDeLivros', 'estanteDePocoes', 'estanteDeBussolas', 'estanteDeAdega', 'estanteDePneus', 'prateleiraDeDeposito', 'prateleiraDePotes', 'prateleiraDeToalhas',
  'prateleiraDeFrascos', 'prateleiraDeGarrafas', 'prateleiraDeCanos', 'garrafeira', 'garrafeiraB', 'garrafeiraC', 'garrafeiraDupla', 'gondola', 'gondolaB', 'prateleiraDeLoja', 'escaninhoDeBarras',
  // Geladeiras, cabines e o que é fechado até em cima.
  'geladeira', 'geladeiraDePortaDeVidro', 'vitrineRefrigerada', 'vitrineRefrigeradaB', 'camaraFrigorifica', 'boxDeChuveiro', 'provador', 'baiaDePrivada', 'relogioDePe', 'damaDeFerro', 'jaulaDeChao', 'gaiolaSuspensa', 'camaDeDossel', 'beliche', 'armarioDeEvidencias',
  // Fornos e lareiras.
  'fornoDePao', 'fornoDePaoDeParede', 'fornoDeOleiro', 'fornalha', 'fornalhaDeAlquimista', 'lareira', 'lareiraDeCoifa', 'lareiraCentral', 'lareiraDeCima', 'caldeiraAVapor',
  // Estátuas grandes e o que tem o tamanho delas.
  'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal', 'cabecaColossal', 'armadura', 'automato', 'estelaMaia', 'guilhotina', 'arvoreSeca', 'laranjeiraEmCanteiro', 'bocaDeCaverna', 'palicadaDeToras', 'esfinge',
  // As chamas, as máquinas e as peças de fortaleza que passam de uma pessoa.
  'muroDeFogo', 'torretaEmDomo', 'destiladorIndustrial', 'bombaDePistao', 'cubaDeComposto', 'bussolaDePedestal',
  // A ponte levadiça erguida: em pé, é uma parede de pranchas; a pegada dela é o fosso, que não se escala.
  'ponteLevadica',
  // Os veículos fechados e altos e os gabinetes de aparelho (28/12/2026).
  'ambulancia', 'onibus', 'furgao', 'caminhao', 'foodTruck', 'rackDeServidor', 'caixaEletronico',
  // A estante da casa de hoje e o que é alto no hospital (28/12/2026).
  'estanteModerna', 'armarioDeRemedios', 'biomboHospitalar',
  // O laboratório e a obra de hoje (28/12/2026).
  'capelaDeExaustao', 'estanteDeReagentes', 'geladeiraDeAmostras', 'armarioDeInflamaveis', 'andaime', 'tapume', 'banheiroQuimico',
  // A sala de rádio (29/12/2026).
  'radarDeParede', 'estanteDeRolos', 'cornetaDeSom', 'antenaGiratoria',
  // As máquinas a vapor (29/12/2026).
  'caldeiraDeFornalha', 'prensaAVapor', 'guindasteDeCorrente', 'elevadorDeGrade', 'paraRaios',
  // Os dirigíveis pousados (30/12/2026); o planador está entre os baixos.
  'dirigivelDeGomos', 'dirigivelPequeno', 'dirigivelDeCarga', 'dirigivelDeGuerra', 'balaoDeCesto', 'jardimSuspenso',
  // O que se põe no pátio da base (30/12/2026).
  'geradorDeFora', 'caixaDeForca', 'posteDeAltoFalantes', 'holofoteDeVigia', 'heliceDeVento',
  // Os pontos turísticos (30/12/2026): o barco parado, a fonte com os jatos e o carroção das feras.
  'barcoQueBalanca', 'fonteDancante', 'jaulaDoCirco',
  // O dieselpunk (31/12/2026): a máquina de mais de uma pessoa, o veículo fechado e o avião no chão.
  'turbogerador', 'motorADiesel', 'prensaHidraulica', 'fornoDeFundicao', 'bombaDePetroleo', 'bombaDeGasolina', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'aviaoAHelice',
  // O frostpunk (31/12/2026): a serraria, o posto de carvão, o trenó e o autômato.
  'serrariaAVapor', 'postoDeCarvao', 'trenoAVapor', 'automatoDeQuatroPatas', 'torreDeCalor',
  // O vulcão (30/12/2026): a forja com a coifa, como a fornalha, e a casa que a cinza enterrou até a beira do telhado.
  'forjaDeLava', 'casaNaCinza',
  // O periscópio e a sirene no poste, da Marinha (31/12/2026).
  'periscopio', 'sireneDeAlarme',
  // A 2ª parte (31/12/2026): a vitrine, a barraca da feira, o quiosque de palha e a toca do bicho.
  'vitrineDeMuseu', 'barracaDaFeira', 'quiosqueDePalha', 'abrigoDoBicho',
  // O toldo da barraca e o teto do contêiner, da banca e do quiosque de praça: baixos para uma construção.
  'barraca', 'conteiner', 'bancaDeJornal', 'quiosqueDePraca',
]

const DO_CHAO_AO_TETO: readonly TipoMobilia[] = [
  'colunaLisa', 'pilastraQuadrada', 'colunaComGlifos', 'colunaEgipcia', 'colunaDeDescarga', 'pilarComBraseiro', 'pilarDeOssos', 'pilarComTampa', 'mastroDeCima',
  'elevadorAntigo', 'gradeDeCorredor', 'celaComGrade', 'celaModerna', 'portaoDeJaula', 'portaoDeRocha', 'caldeiraColossal', 'chamineIndustrial', 'tubulaoVertical',
  // Prédios, fachadas e máquinas do tamanho de uma casa.
  'predioDeJanelas', 'sobradoDeArdosia', 'frontaoDeTemplo', 'estufaDeVidro', 'relogioEmblema', 'guindasteDeTorre', 'mastroDeSinais', 'tanqueDeVidro',
  'dinamoGigante', 'ventiladorGigante', 'cupulaBlindada', 'canhaoColossal',
  // A transmissão (29/12/2026).
  'torreDeHastes', 'feixeDeCabos',
  // A caverna e a casa de máquinas (29/12/2026).
  'colunaDeCaverna', 'torreDeResfriamento', 'torreDeAtracar',
  // As bases no céu (30/12/2026).
  'cupulaDeCobre', 'predioRedondo', 'campanario', 'balaoDeSustentacao',
  // A base de transmissão por fora (30/12/2026).
  'torreFarol', 'torreaoComFaixa', 'guaritaDePedra', 'antenaMastro', 'portaoDaBase',
  // Os pontos turísticos (30/12/2026).
  'montanhaRussa', 'bilheteria', 'portalDoPasseio',
  // O vulcão (30/12/2026).
  'colunaDeBasalto', 'estatuaDePedraNegra',
  // O dieselpunk (31/12/2026).
  'chamineDeFabrica',
  // O frostpunk (31/12/2026).
  'geradorCentral', 'siloComFaixa', 'portaoDeEngrenagem', 'casaDeLata',
  // A Marinha de guerra (31/12/2026). O portão do mar fechado é da altura do muro: ninguém pula nem voa baixo por cima.
  'portaoDoMar',
  'torreDeComando', 'casamata', 'estatuaDoAlmirante',
  // A 2ª parte dos pontos turísticos (31/12/2026).
  'torreDoRelogio', 'torreDeLuz', 'placarDoEstadio', 'esqueletoGigante',
  // Construções: torres, casas e abrigos.
  'torreDePedra', 'torreDeVigia', 'torreDeCerco', 'torreDoSino', 'torreDeRadio', 'torreDoDragao', 'torreaoComCanhao', 'farol', 'guarita', 'bunkerDeConcreto', 'moinho', 'cataVento', 'pombal', 'siloDeGraos',
  'casaNaArvore', 'cabanaDeLajes', 'iglu', 'quiosque', 'caixaDAguaElevada', 'tanqueDeCombustivel', 'antenaParabolica', 'guindasteDePorto', 'posteComRelogio', 'rodaDagua', 'rodaGigante', 'forcaComCadafalso',
  // Construções: monumentos, túmulos e montanhas.
  'pilar', 'obelisco', 'estatua', 'anjoDePedra', 'estatuaEquestre', 'gargula', 'estatuaDeBesta', 'estatuaEncapuzada', 'blocoDeInscricoesAzul', 'blocoDeInscricoesVermelho', 'blocoDeInscricoesDourado',
  'mausoleu', 'columbario', 'arcossolio', 'piramideEmDegraus', 'montanhaPequena', 'montanhaMedia', 'montanhaGrande',
]

const ALTURA_POR_TIPO: ReadonlyMap<TipoMobilia, number> = new Map([
  ...BAIXOS.map((tipo) => [tipo, BAIXO] as const),
  ...ALTOS.map((tipo) => [tipo, ALTO] as const),
  ...DO_CHAO_AO_TETO.map((tipo) => [tipo, ATE_O_TETO] as const),
])

/** A altura do tipo para quem passa por cima; `undefined` = ninguém a decidiu, vale o padrão de `alturaDoQueBarra.ts`. */
export function alturaDecidida(tipo: TipoMobilia | undefined): number | undefined {
  return tipo === undefined ? undefined : ALTURA_POR_TIPO.get(tipo)
}
