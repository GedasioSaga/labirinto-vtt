/**
 * PEÇAS NOVAS do Meio-Termo, lote 1 (fatia MT4 do plano
 * `docs/planos/meio-termo-texturas-objetos-2026-10-23.md`): mesa quadrada,
 * mesa redonda, lápide, vaso, lampião, quadro de avisos, poço, barraca de
 * feira e carroça. Aqui mora o registro de cada uma (nome, artigo, tamanho
 * padrão em casas, vista, silhueta e o desenho de linhas provisório) e o
 * CATÁLOGO que o painel oferece. `lib/mobilia.ts` junta este registro ao dos
 * 11 móveis de antes.
 *
 * As peças novas saem SEMPRE com o desenho de textura (a chave de obra só vale
 * para os 11 de antes, `pixi/drawPropSilhouettes.ts`). O desenho de linhas
 * daqui é o provisório que aparece enquanto a imagem não fica pronta.
 *
 * Sem import de `types/map.ts` (o tipo vem de `tipos.ts`), para não criar ciclo.
 */
import { ehConstrucao } from './construcoes'
import { IDS_DA_ARTE_NOVA } from './doMovelDaArteNova/ids'
import { ehMovelDaArteNova, MOVEIS_DA_ARTE_NOVA } from './doMovelDaArteNova/moveis'
import { porMovelDaArteNova } from './doMovelDaArteNova/porMovel'
import { tracosDosRiscos } from './doMovelDaArteNova/riscos'
import { IDS_DOS_MOVEIS_DAS_SALAS } from './doMovelDeImagem/ids'
import { porMovelDasSalas } from './doMovelDeImagem/todos'
import { tracosDoMuroDeFogo } from './muroDeFogo'
import { TIPOS_MOBILIA, type TipoMobilia } from './tipos'
import { foiParaOCarimbo } from '../naturezaNoCarimbo'

/**
 * As 9 peças do lote 1 (MT4) e as 5 do lote 2 (MT5: sebe, jardineira, arco do
 * portão, placa de seta e tapete longo), na ordem do plano.
 */
export const PECAS_NOVAS = [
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
  // O muro de fogo (15/11/2026): o fogo traçado (`lib/mobilia/muroDeFogo.ts`).
  'muroDeFogo',
  // O banheiro moderno (15/11/2026): o lote A (as peças grandes) e o lote B (as pequenas).
  'vasoSanitarioModerno', 'bide', 'boxDeChuveiro', 'banheiraModerna', 'gabineteDeBanheiro', 'armarioDeBanheiro',
  'toalheiro', 'cestoDeRoupa', 'prateleiraDeFrascos', 'lixeiraDePedal', 'tapeteDeBanheiro', 'portaPapel',
  // As referências (16/11/2026): o lote L1 (o necrotério e o laboratório) e o lote L2 (do elevador à lápide torta).
  'mesaDeAutopsia', 'macaComLencol', 'camaraFrigorifica', 'esterilizador', 'luminariaArticulada',
  'bandejaDeInstrumentos', 'mesaDeLaboratorio', 'panelasEBacias', 'cadeiraGiratoria', 'maquinaDeEscrever',
  'elevadorAntigo', 'alcapao', 'deckDeMadeira', 'colunaQuebrada', 'altarRedondo', 'lajeDeSacrificio', 'tumuloDePedra',
  'carroAntigo', 'prateleiraDeToalhas', 'cadeiraDeEspaldarAlto', 'centroDeMesa', 'lapideTorta',
  // Leva E2 de 16/11/2026: a torre do dragão (Castelo) e a montanha em três tamanhos (Natureza e relevo).
  'torreDoDragao', 'montanhaPequena', 'montanhaMedia', 'montanhaGrande',
  // A estátua de cavalo (21/11/2026), com e sem o pedestal: enfeite do Castelo no Objeto.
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
  // O plano de arte por tema de 28/11/2026 (L01, L02 e L03).
  'placaDePressao', 'escadaDeMao', 'correntePendurada', 'portaoDeJaula', 'laminaPendular', 'pecaDeXadrez',
  // A onda 2 (L04, L05 e L06).
  'carrinhoDeMina', 'trilhoDeMina', 'escoraDeMina', 'pilhaDeMinerio', 'cano', 'saidaDeEsgoto', 'comporta', 'fonteDeParede',
  // A onda 3 (L07, L08 e L09).
  'rodaDeCarroca', 'bancoDeTronco', 'casinhaDeCachorro', 'bonecoDeNeve', 'iglu', 'treno',
  'portalMagico', 'respiradouroVulcanico', 'estacaComCranio', 'pilarDeOssos',
  // A onda 4 (L10).
  'engrenagem', 'relogioDePe', 'caldeiraAVapor', 'automato', 'mostradorDeRelogio', 'esferaArmilar', 'painelDeValvulas',
  // L11.
  'posteDeLuzModerno', 'semaforo', 'hidrante', 'placaDeTransito', 'lixeiraDeRua', 'carroModerno', 'coneDeTransito', 'pontoDeOnibus',
  // L12.
  'esfinge', 'colunaEgipcia', 'barracaDeEspeciarias', 'ossadaGigante',
  // A pintura de parede (28/11/2026).
  'pintura',
  // As alavancas (07/12/2026).
  'alavancaDeParede', 'alavancaDeChao', 'painelDeAlavancas', 'manivelaDeValvula',
  // O esgoto (08/12/2026).
  'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'degrausParaOCanal', 'cisterna',
  // A leva de 14/12/2026 (a fábrica e a fortaleza).
  'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'tamborQuimico',
  'vigaTrelicada', 'guardaCorpoDeAco', 'respiroBlindado', 'guindasteDeTorre',
  'canhaoColossal', 'canhaoColossalDeFrente', 'canhaoDeCasamata', 'canhaoDeMuralha', 'torretaEmDomo',
  'torreaoComCanhao', 'parapeitoComAmeias', 'lanceDeDegraus', 'frontaoDeTemplo', 'predioDeJanelas', 'estufaDeVidro',
  // A leva de 15/12/2026 (as máquinas, os canhões, as bússolas, o mastro, a vila e o tanque).
  'bombaDePistao', 'cadinhoDeFundicao', 'colunaDeDescarga', 'cubaDeComposto', 'destiladorIndustrial', 'dinamoGigante',
  'escadaDeMarinheiro', 'quadroDeDisjuntores', 'rodaDeEmpurrar', 'ventiladorGigante', 'canhaoAntiaereo', 'canhaoDeJato',
  'canhaoLongo', 'canhaoOrgao', 'cupulaBlindada', 'morteiroDeCerco', 'prateleiraDeCanos', 'bussolaDeAmpulheta',
  'bussolaDeEsfera', 'bussolaDePedestal', 'estanteDeBussolas', 'mesaDeCalibragem', 'mastroDeSinais', 'relogioEmblema',
  'sobradoDeArdosia', 'tanqueDeVidro',
  // Os móveis de imagem (20/12/2026, PNG pronto do estúdio, `moveisDeImagem.ts`): a taverna, lote 1, e as 8 salas (geradas).
  'prateleiraDeGarrafas', 'bancoDeEncosto', 'barrilNoCavalete', 'lareiraDeCoifa', 'lareiraCentral', 'mesaRedondaDeSeis', ...IDS_DOS_MOVEIS_DAS_SALAS,
  // A arte nova (22/12/2026, `doMovelDaArteNova/`).
  ...IDS_DA_ARTE_NOVA,
] as const satisfies readonly TipoMobilia[]

export type PecaNova = (typeof PECAS_NOVAS)[number]

/** Peças novas com vista de lado (Frente | Lado): a barraca e a carroça. */
export type PecaNovaComVista = Extract<PecaNova, 'barraca' | 'carroca'>

export function ehPecaNova(tipo: TipoMobilia | undefined): tipo is PecaNova {
  return PECAS_NOVAS.some((peca) => peca === tipo)
}

interface Casas {
  readonly largura: number
  readonly altura: number
}

export interface FichaDaPecaNova {
  /** Nome na setinha e no seletor de tipo. */
  readonly rotulo: string
  /** Artigo + nome, para a dica ("Clique no mapa para pôr uma lápide."). */
  readonly artigo: string
  /** Tamanho padrão em casas (largura x altura, sem giro), de frente. */
  readonly tamanho: Casas
  /** Silhueta redonda (a elipse inscrita) vista de cima. */
  readonly redonda: boolean
}

/**
 * Tamanhos do plano. O vaso leva "de planta" no nome e a barraca "de feira":
 * "Vaso" e "Barraca" sozinhos não dizem o que são no meio dos móveis.
 */
export const FICHAS_DAS_PECAS_NOVAS: Readonly<Record<PecaNova, FichaDaPecaNova>> = {
  mesaQuadrada: { rotulo: 'Mesa quadrada', artigo: 'uma mesa quadrada', tamanho: { largura: 1, altura: 1 }, redonda: false },
  mesaRedonda: { rotulo: 'Mesa redonda', artigo: 'uma mesa redonda', tamanho: { largura: 1.25, altura: 1.25 }, redonda: true },
  lapide: { rotulo: 'Lápide', artigo: 'uma lápide', tamanho: { largura: 0.6, altura: 0.35 }, redonda: false },
  vaso: { rotulo: 'Vaso de planta', artigo: 'um vaso de planta', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  lampiao: { rotulo: 'Lampião', artigo: 'um lampião', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  quadroDeAvisos: { rotulo: 'Quadro de avisos', artigo: 'um quadro de avisos', tamanho: { largura: 1, altura: 0.4 }, redonda: false },
  poco: { rotulo: 'Poço', artigo: 'um poço', tamanho: { largura: 1.5, altura: 1.5 }, redonda: true },
  barraca: { rotulo: 'Barraca de feira', artigo: 'uma barraca de feira', tamanho: { largura: 2, altura: 2 }, redonda: false },
  carroca: { rotulo: 'Carroça', artigo: 'uma carroça', tamanho: { largura: 2, altura: 1.25 }, redonda: false },
  // Lote 2 (MT5). A sebe tem a geometria da cerca (estica e curva); o tapete longo corre em pé e estica à vontade.
  sebe: { rotulo: 'Sebe', artigo: 'uma sebe', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  jardineira: { rotulo: 'Jardineira', artigo: 'uma jardineira', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  arcoDoPortao: { rotulo: 'Arco do portão', artigo: 'um arco do portão', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  placaDeSeta: { rotulo: 'Placa de seta', artigo: 'uma placa de seta', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  tapeteLongo: { rotulo: 'Tapete longo', artigo: 'um tapete longo', tamanho: { largura: 1, altura: 4 }, redonda: false },
  // Objeto Fogo (27/10/2026): o tamanho padrão é o da Chama; o painel troca para Fogaréu e Incêndio (`TAMANHOS_DO_FOGO`).
  fogo: { rotulo: 'Fogo', artigo: 'um fogo', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Móveis de casa (28/10/2026), época "Fantasia, como os de hoje". A cozinha: o fogão de ferro a lenha,
  // a geladeira moderna de inox de duas portas lado a lado (era a caixa de gelo de madeira até 15/11/2026),
  // a pia moderna de bancada com cuba de inox e armário (era a cuba de pedra com o balde até 15/11/2026)
  // e o balcão, esticável como o aparador.
  fogao: { rotulo: 'Fogão', artigo: 'um fogão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  geladeira: { rotulo: 'Geladeira', artigo: 'uma geladeira', tamanho: { largura: 1, altura: 0.75 }, redonda: false },
  pia: { rotulo: 'Pia', artigo: 'uma pia', tamanho: { largura: 1, altura: 0.6 }, redonda: false },
  balcao: { rotulo: 'Balcão', artigo: 'um balcão', tamanho: { largura: 2, altura: 0.6 }, redonda: false },
  // A mesa posta: desenhada por cima da mesa e do balcão (`ehMovelDeCimaDaMesa`), com a forma cheio, vazio ou pilha.
  pratos: { rotulo: 'Pratos', artigo: 'uns pratos', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  // O banheiro e a sala: a privada de madeira e louça, o sofá estofado (estica, uma almofada por casa) e a poltrona, o par dele.
  privada: { rotulo: 'Privada', artigo: 'uma privada', tamanho: { largura: 0.5, altura: 0.6 }, redonda: false },
  sofa: { rotulo: 'Sofá', artigo: 'um sofá', tamanho: { largura: 2, altura: 1 }, redonda: false },
  poltrona: { rotulo: 'Poltrona', artigo: 'uma poltrona', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lareira e oficina (29/10/2026), soltos como o fogão: o mestre encosta na parede e gira. A lareira e a
  // fornalha têm a chama da fogueira e o fogo aceso ou apagado (`lib/mobilia/fogoDeCasa.ts`).
  lareira: { rotulo: 'Lareira', artigo: 'uma lareira', tamanho: { largura: 2, altura: 1 }, redonda: false },
  fornalha: { rotulo: 'Fornalha de ferreiro', artigo: 'uma fornalha de ferreiro', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  bigorna: { rotulo: 'Bigorna', artigo: 'uma bigorna', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  balde: { rotulo: 'Balde de água', artigo: 'um balde de água', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  // Troncos e feno (29/10/2026): uma forma de partida cada (a pilha de toras e os fardos), a outra no painel
  // com a pegada dela (`lib/mobilia/pilhas.ts`). O tamanho daqui é o da forma de partida.
  troncos: { rotulo: 'Troncos', artigo: 'uns troncos', tamanho: { largura: 2, altura: 1 }, redonda: false },
  // "Clique no mapa para pôr feno.": o feno é de monte, não se conta (sem artigo).
  feno: { rotulo: 'Feno', artigo: 'feno', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  // O chafariz (02/11/2026): as duas formas (Redondo, Quadrado) têm a mesma pegada de partida. A silhueta
  // redonda depende da forma (`lib/mobilia/chafariz.ts`), não da ficha: `redonda` fica falso aqui.
  chafariz: { rotulo: 'Chafariz', artigo: 'um chafariz', tamanho: { largura: 2, altura: 2 }, redonda: false },
  // Os objetos de vento (02/11/2026): a pegada é a BASE (a torre, a construção, o palito); as pás em pé
  // passam dela para os lados, na camada animada (`lib/mobilia/cataVento.ts`).
  cataVento: { rotulo: 'Cata-vento de fazenda', artigo: 'um cata-vento de fazenda', tamanho: { largura: 1, altura: 1 }, redonda: false },
  moinho: { rotulo: 'Moinho de vento', artigo: 'um moinho de vento', tamanho: { largura: 2, altura: 2 }, redonda: true },
  cataVentoBrinquedo: { rotulo: 'Cata-vento de brinquedo', artigo: 'um cata-vento de brinquedo', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  // A ponte (03/11/2026): corre ao longo da largura (x), 4 casas de comprimento por 1 de largura nas três formas
  // (`lib/mobilia/ponte.ts`); estica nos dois sentidos e gira.
  ponte: { rotulo: 'Ponte', artigo: 'uma ponte', tamanho: { largura: 4, altura: 1 }, redonda: false },
  // O cemitério (07/11/2026), com a arte do estúdio (`godot/desenhado/exportado/movel-cova`, `movel-caixao`,
  // `movel-caixao-aberto`): de pé, 1 casa de largura por 2 de comprimento. A cova estica (a imagem acompanha a
  // pegada); os caixões giram (o fechado é simétrico na meia volta, o aberto não).
  cova: { rotulo: 'Cova', artigo: 'uma cova', tamanho: { largura: 1, altura: 2 }, redonda: false },
  caixao: { rotulo: 'Caixão', artigo: 'um caixão', tamanho: { largura: 1, altura: 2 }, redonda: false },
  caixaoAberto: { rotulo: 'Caixão aberto', artigo: 'um caixão aberto', tamanho: { largura: 1, altura: 2 }, redonda: false },
  // Destroços e sucata (10/11/2026): pilhas soltas, cada uma com o próprio desenho. As pilhas grandes nascem
  // em 2 x 2 casas; a de engrenagens, um monte pequeno de peças, em 1 x 1. Esticam e giram como todo objeto.
  destrocosDeMadeira: { rotulo: 'Destroços de madeira', artigo: 'uns destroços de madeira', tamanho: { largura: 2, altura: 2 }, redonda: false },
  // "de metal" vai no nome das três: o mestre pediu "sucatas de metal", e a busca da ficha só lê o nome e o
  // título do grupo (quem digita "metal" tem de achá-las).
  sucataChapas: { rotulo: 'Sucata de metal: chapas', artigo: 'uma sucata de chapas', tamanho: { largura: 2, altura: 2 }, redonda: false },
  sucataEngrenagens: { rotulo: 'Sucata de metal: engrenagens', artigo: 'uma sucata de engrenagens', tamanho: { largura: 1, altura: 1 }, redonda: false },
  sucataTambores: { rotulo: 'Sucata de metal: tambores', artigo: 'uma sucata de tambores', tamanho: { largura: 2, altura: 2 }, redonda: false },
  // O campinho de futebol (10/11/2026): 10 x 6 casas, deitado; cabe um bate-bola de 3 contra 3. Mora no chão
  // (`ehMovelDoChao`): as fichas e os outros objetos ficam por cima dele.
  campinho: { rotulo: 'Campinho de futebol', artigo: 'um campinho de futebol', tamanho: { largura: 10, altura: 6 }, redonda: false },
  // Lote 1 dos 95 objetos novos (11/11/2026), cada um com o próprio desenho; esticam e giram como todo objeto.
  // O boneco de treino é desenhado em pé, de frente, como a lápide. A estante é rasa (meia casa), de encostar
  // na parede; a frente dela, do altar e do banco é o lado de baixo. O cano do canhão corre ao longo da
  // largura, com a boca para a direita.
  bonecoDeTreino: { rotulo: 'Boneco de treino', artigo: 'um boneco de treino', tamanho: { largura: 1, altura: 1 }, redonda: false },
  pilar: { rotulo: 'Pilar', artigo: 'um pilar', tamanho: { largura: 1, altura: 1 }, redonda: false },
  altar: { rotulo: 'Altar', artigo: 'um altar', tamanho: { largura: 2, altura: 1 }, redonda: false },
  estanteDeLivros: { rotulo: 'Estante de livros', artigo: 'uma estante de livros', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  sacosDeGrao: { rotulo: 'Sacos de grão', artigo: 'uns sacos de grão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bancoDePraca: { rotulo: 'Banco de praça', artigo: 'um banco de praça', tamanho: { largura: 2, altura: 0.7 }, redonda: false },
  escombrosDePedra: { rotulo: 'Escombros de pedra', artigo: 'uns escombros de pedra', tamanho: { largura: 2, altura: 2 }, redonda: false },
  canhao: { rotulo: 'Canhão', artigo: 'um canhão', tamanho: { largura: 2, altura: 1 }, redonda: false },
  // Lote 2 dos 95 objetos novos (11/11/2026), cada um com o próprio desenho; esticam e giram como todo objeto.
  // A frente do guarda-roupa, do forno de pão, da prateleira, da estátua e do mausoléu é o lado de baixo (no
  // mausoléu, um dos lados menores: a porta e os degraus). O caldeirão é redondo, como o barril, e a brasa
  // debaixo dele é só pintura (sem chama nem luz); o forno de pão tem o fogo de casa, aceso ou apagado, como
  // a lareira (`lib/mobilia/fogoDeCasa.ts`). O alvo é desenhado em pé, de frente, como o boneco de treino.
  guardaRoupa: { rotulo: 'Guarda-roupa', artigo: 'um guarda-roupa', tamanho: { largura: 1.5, altura: 0.6 }, redonda: false },
  caldeirao: { rotulo: 'Caldeirão', artigo: 'um caldeirão', tamanho: { largura: 1, altura: 1 }, redonda: true },
  fornoDePao: { rotulo: 'Forno de pão', artigo: 'um forno de pão', tamanho: { largura: 2, altura: 2 }, redonda: false },
  prateleiraDeDeposito: { rotulo: 'Prateleira de depósito', artigo: 'uma prateleira de depósito', tamanho: { largura: 2, altura: 0.6 }, redonda: false },
  estatua: { rotulo: 'Estátua', artigo: 'uma estátua', tamanho: { largura: 1, altura: 1 }, redonda: false },
  pedrasERochas: { rotulo: 'Pedras e rochas', artigo: 'umas pedras e rochas', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  mausoleu: { rotulo: 'Mausoléu', artigo: 'um mausoléu', tamanho: { largura: 3, altura: 4 }, redonda: false },
  alvoDeArcoEFlecha: { rotulo: 'Alvo de arco e flecha', artigo: 'um alvo de arco e flecha', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote 3 dos 95 objetos novos (11/11/2026), cada um com o próprio desenho; esticam e giram como todo objeto.
  // A frente da banca de frutas (o lado da freguesia), da bancada (a morsa), da pedra de amolar (a manivela)
  // e do suporte de armas (o escudo) é o lado de baixo. O toldo é só o pano no ar, entre quatro estacas, sem
  // balcão (a barraca é outra peça). O espantalho é desenhado em pé, de frente, como o boneco de treino. Os
  // ossos são rentes ao chão, mas não moram nele (não são `ehMovelDoChao`). Nenhum tem luz nem chama.
  bancaDeFrutas: { rotulo: 'Banca de frutas', artigo: 'uma banca de frutas', tamanho: { largura: 2, altura: 1 }, redonda: false },
  toldoListrado: { rotulo: 'Toldo listrado', artigo: 'um toldo listrado', tamanho: { largura: 2, altura: 2 }, redonda: false },
  bancadaDeFerramentas: { rotulo: 'Bancada de ferramentas', artigo: 'uma bancada de ferramentas', tamanho: { largura: 2, altura: 1 }, redonda: false },
  pedraDeAmolar: { rotulo: 'Pedra de amolar', artigo: 'uma pedra de amolar', tamanho: { largura: 1, altura: 1 }, redonda: false },
  suporteDeArmas: { rotulo: 'Suporte de armas', artigo: 'um suporte de armas', tamanho: { largura: 2, altura: 0.6 }, redonda: false },
  espantalho: { rotulo: 'Espantalho', artigo: 'um espantalho', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cocho: { rotulo: 'Cocho', artigo: 'um cocho', tamanho: { largura: 2, altura: 0.7 }, redonda: false },
  ossos: { rotulo: 'Ossos', artigo: 'uns ossos', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  antenaParabolica: { rotulo: 'Antena parabólica', artigo: 'uma antena parabólica', tamanho: { largura: 2, altura: 2 }, redonda: false },
  // Lote 4 dos 95 objetos novos (11/11/2026), a sala e o quarto, cada um com o próprio desenho; esticam e giram
  // como todo objeto. A frente da escrivaninha e do criado-mudo (as gavetas), do biombo (o bordado) e do piano
  // (o teclado e o banquinho, que contam na pegada) é o lado de baixo. A cama de casal tem a cabeceira em
  // cima, como a de solteiro, e as três cores dela (`ehCama` em `lib/mobilia.ts`); o berço tem a cabeça à
  // esquerda. A banqueta e o candelabro são redondos. A vela do criado-mudo e as cinco do candelabro só
  // iluminam em volta (`lib/luzDoFogo.ts`): a chama é pintura, sem animação nem Aceso/Apagado.
  escrivaninha: { rotulo: 'Escrivaninha', artigo: 'uma escrivaninha', tamanho: { largura: 1.5, altura: 0.8 }, redonda: false },
  criadoMudo: { rotulo: 'Criado-mudo com vela', artigo: 'um criado-mudo com vela', tamanho: { largura: 0.6, altura: 0.6 }, redonda: false },
  camaDeCasal: { rotulo: 'Cama de casal', artigo: 'uma cama de casal', tamanho: { largura: 2, altura: 2 }, redonda: false },
  berco: { rotulo: 'Berço', artigo: 'um berço', tamanho: { largura: 1, altura: 0.7 }, redonda: false },
  banqueta: { rotulo: 'Banqueta', artigo: 'uma banqueta', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  biombo: { rotulo: 'Biombo', artigo: 'um biombo', tamanho: { largura: 2, altura: 0.6 }, redonda: false },
  piano: { rotulo: 'Piano', artigo: 'um piano', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  candelabroDeChao: { rotulo: 'Candelabro de chão', artigo: 'um candelabro de chão', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true },
  // Lote 5 dos 95 objetos novos (11/11/2026), a cozinha e o banheiro, cada um com o próprio desenho; esticam e
  // giram como todo objeto. A frente da banheira (a toalha na borda), do lavatório (a barra da toalha), da mesa
  // de corte (o pano) e do gancho (onde as peças pendem) é o lado de baixo; a prateleira de potes é de parede
  // (o lado de cima encosta nela) e não toca o chão. A tina é redonda, mas o banquinho dela ocupa o canto da
  // pegada: por isso não é `redonda`. Nenhum tem luz nem chama.
  banheira: { rotulo: 'Banheira', artigo: 'uma banheira', tamanho: { largura: 2, altura: 1 }, redonda: false },
  tinaDeMadeira: { rotulo: 'Tina de madeira', artigo: 'uma tina de madeira', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  lavatorioComJarro: { rotulo: 'Lavatório com jarro', artigo: 'um lavatório com jarro', tamanho: { largura: 1, altura: 0.6 }, redonda: false },
  prateleiraDePotes: { rotulo: 'Prateleira de potes', artigo: 'uma prateleira de potes', tamanho: { largura: 1.5, altura: 0.4 }, redonda: false },
  mesaDeCorte: { rotulo: 'Mesa de corte', artigo: 'uma mesa de corte', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  ganchoComCarne: { rotulo: 'Gancho com carne pendurada', artigo: 'um gancho com carne pendurada', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false },
  // Lote 6 dos 95 objetos novos (11/11/2026), a armazenagem, cada um com o próprio desenho; esticam e giram
  // como todo objeto. Na pilha de caixas o caixote comprido fica no fundo e a lona no canto da frente à direita.
  // A frente dos barris deitados (as torneiras e a caneca), do tonel (um dos lados menores: a torneira e a
  // escadinha), das ânforas (a tombada), do cesto (por onde o pano sai) e do cofre (a porta, a roda de segredo
  // e a alavanca) é o lado de baixo. Só o cesto é `redonda`: estica em oval com a pegada. Nenhum tem luz nem chama.
  pilhaDeCaixas: { rotulo: 'Pilha de caixas', artigo: 'uma pilha de caixas', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  barrisDeitados: { rotulo: 'Barris deitados', artigo: 'uns barris deitados', tamanho: { largura: 2, altura: 1 }, redonda: false },
  tonelDeAdega: { rotulo: 'Tonel de adega', artigo: 'um tonel de adega', tamanho: { largura: 2, altura: 3 }, redonda: false },
  anforasDeBarro: { rotulo: 'Ânforas de barro', artigo: 'umas ânforas de barro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cestoDeVime: { rotulo: 'Cesto de vime', artigo: 'um cesto de vime', tamanho: { largura: 0.7, altura: 0.7 }, redonda: true },
  cofre: { rotulo: 'Cofre', artigo: 'um cofre', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote 7 dos 95 objetos novos (11/11/2026), a rua e o jardim, cada um com o próprio desenho; esticam e giram
  // como todo objeto. No varal a corda corre ao longo da largura, no fundo da pegada, e a roupa cai para a
  // frente (o lado de baixo); esticado, ganha mais roupa, nunca roupa esticada. Na horta as leiras correm ao
  // longo da largura e o regador fica à direita; esticada, ganha mais leiras. A horta e o canteiro moram no
  // chão (`ehMovelDoChao` em `lib/mobilia.ts`), como o campinho: o que o mestre põe dentro deles fica por
  // cima. O muro corre pelo lado maior da pegada (em pé, 0,5 x 2, é o trecho em pé sem girar) e é reto: o
  // trecho esticado ganha mais pedras. No carrinho a roda fica à direita e os cabos à esquerda; na placa o
  // poste fica à esquerda e a frente é o lado de baixo. Só o canteiro (um feijão sem quina) e o toco são
  // `redonda`. Nenhum tem luz nem chama.
  varalDeRoupa: { rotulo: 'Varal de roupa', artigo: 'um varal de roupa', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  horta: { rotulo: 'Horta', artigo: 'uma horta', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  canteiroDeFlores: { rotulo: 'Canteiro de flores', artigo: 'um canteiro de flores', tamanho: { largura: 1.5, altura: 1 }, redonda: true },
  muroBaixoDePedra: { rotulo: 'Muro baixo de pedra', artigo: 'um muro baixo de pedra', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  tocoDeArvore: { rotulo: 'Toco de árvore', artigo: 'um toco de árvore', tamanho: { largura: 1, altura: 1 }, redonda: true },
  carrinhoDeMao: { rotulo: 'Carrinho de mão', artigo: 'um carrinho de mão', tamanho: { largura: 1.5, altura: 0.7 }, redonda: false },
  placaDeLoja: { rotulo: 'Placa de loja pendurada', artigo: 'uma placa de loja pendurada', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  // Lote 8 dos 95 objetos novos (11/11/2026), o cemitério, cada um com o próprio desenho; esticam e giram como
  // todo objeto. A cruz, o anjo e a pá são desenhados de frente nas duas vistas, como a lápide: girados, a
  // imagem deita. A cerca de ferro é um trecho reto que corre pelo lado maior da pegada (em pé, 0,3 x 2, é o
  // trecho em pé sem girar), com um pilarete em cada ponta: esticada, ganha mais barras, nunca barras mais
  // largas, e dois trechos encostados dividem o pilarete da emenda. Nas velas o pano fica no meio, com as
  // oferendas, e as sete velas em roda; elas só iluminam em volta (`LUZ_DOS_OBJETOS` em `lib/luzDoFogo.ts`),
  // sem chama animada e sem Aceso/Apagado. A árvore seca é vista de cima de verdade: a copa de galhos é uma
  // estrela dentro do círculo da pegada, por isso é a única `redonda`.
  cruzDeMadeira: { rotulo: 'Cruz de madeira', artigo: 'uma cruz de madeira', tamanho: { largura: 0.6, altura: 0.6 }, redonda: false },
  anjoDePedra: { rotulo: 'Anjo de pedra', artigo: 'um anjo de pedra', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cercaDeFerro: { rotulo: 'Cerca de ferro', artigo: 'uma cerca de ferro', tamanho: { largura: 2, altura: 0.3 }, redonda: false },
  paCravada: { rotulo: 'Pá cravada na terra', artigo: 'uma pá cravada na terra', tamanho: { largura: 0.8, altura: 0.8 }, redonda: false },
  velasEOferendas: { rotulo: 'Velas e oferendas', artigo: 'umas velas e oferendas', tamanho: { largura: 0.8, altura: 0.8 }, redonda: false },
  arvoreSeca: { rotulo: 'Árvore seca', artigo: 'uma árvore seca', tamanho: { largura: 2, altura: 2 }, redonda: true },
  // Lote 9 dos 95 objetos novos (11/11/2026), a feira, cada um com o próprio desenho; esticam e giram como todo
  // objeto. A balança de mercador é a balança grande de dois pratos sobre um caixote, com pesos e moedas (a
  // banca de frutas só tem uma balancinha num canto). A porta da tenda de adivinha e o tapete que sai dela ficam
  // no lado de baixo; vista de cima, a tenda é o círculo do telhado em cone, por isso é `redonda`, como o
  // moinho (as cordas e as estacas dos cantos saem da elipse). A gaiola tem as ripas da frente no lado de
  // baixo e a gaiolinha dos pombos no canto de trás. Nos rolos de tecido a mesa fica à esquerda e o caixote com
  // os rolos em pé à direita. O palco de bardo mora no chão (`ehMovelDoChao` em `lib/mobilia.ts`), como a
  // horta: o que o mestre põe em cima do tablado fica por cima; a cortina fica no fundo e o degrau na frente. O
  // barril de peixe é o barril aberto, com a tampa encostada e o puçá fora do círculo: por isso não é
  // `redonda`. Nenhum tem luz nem chama (o palco não tem lanterna).
  balancaDeMercador: { rotulo: 'Balança de mercador', artigo: 'uma balança de mercador', tamanho: { largura: 1, altura: 0.7 }, redonda: false },
  tendaDeAdivinha: { rotulo: 'Tenda de adivinha', artigo: 'uma tenda de adivinha', tamanho: { largura: 2, altura: 2 }, redonda: true },
  gaiolaComAves: { rotulo: 'Gaiola com aves', artigo: 'uma gaiola com aves', tamanho: { largura: 1, altura: 1 }, redonda: false },
  rolosDeTecido: { rotulo: 'Rolos de tecido', artigo: 'uns rolos de tecido', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  palcoDeBardo: { rotulo: 'Palco de bardo', artigo: 'um palco de bardo', tamanho: { largura: 3, altura: 2 }, redonda: false },
  barrilDePeixe: { rotulo: 'Barril de peixe', artigo: 'um barril de peixe', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote 10 dos 95 objetos novos (11/11/2026), a oficina e a fazenda, cada um com o próprio desenho; esticam e
  // giram como todo objeto. O bico do fole aponta para a direita, com o cabo da alavanca na ponta larga, à
  // esquerda. O manequim é desenhado de frente, como o boneco de treino, e passa um pouco da pegada em cima (o
  // alto do elmo). Na pilha de lingotes o estrado fica à esquerda e a barra caída à direita dele. Na serra a
  // tora corre pelo lado maior. A casinha do galinheiro fica no fundo à esquerda, com a rampa na frente dela e o
  // terreiro cercado em volta. A colmeia é `redonda`: o banco redondo leva o cortiço e o favo dentro da roda. O
  // arado tem o balancim numa ponta curta e a relha, as rabiças e o sulco na outra. O toco com machado cravado
  // (o nome da lista do mestre, acertado na auditoria do lote 10) não é
  // `redonda` (o toco de árvore é): as achas, as lascas e os cavacos vão até os cantos da pegada. A plantação em
  // fileiras mora no chão, rente como o campinho (`ehMovelDoChao` em `lib/mobilia.ts`): as leiras correm ao
  // longo do lado maior e, esticada, ganha leiras e pés. Nenhum tem luz nem chama.
  fole: { rotulo: 'Fole', artigo: 'um fole', tamanho: { largura: 1.5, altura: 0.7 }, redonda: false },
  manequimComArmadura: { rotulo: 'Manequim com armadura', artigo: 'um manequim com armadura', tamanho: { largura: 1, altura: 1 }, redonda: false },
  pilhaDeLingotes: { rotulo: 'Pilha de lingotes', artigo: 'uma pilha de lingotes', tamanho: { largura: 1, altura: 0.7 }, redonda: false },
  serra: { rotulo: 'Serra', artigo: 'uma serra', tamanho: { largura: 2, altura: 1 }, redonda: false },
  galinheiro: { rotulo: 'Galinheiro', artigo: 'um galinheiro', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  colmeia: { rotulo: 'Colmeia', artigo: 'uma colmeia', tamanho: { largura: 0.8, altura: 0.8 }, redonda: true },
  arado: { rotulo: 'Arado', artigo: 'um arado', tamanho: { largura: 2, altura: 1 }, redonda: false },
  tocoComMachado: { rotulo: 'Toco com machado cravado', artigo: 'um toco com machado cravado', tamanho: { largura: 1, altura: 1 }, redonda: false },
  plantacaoEmFileiras: { rotulo: 'Plantação em fileiras', artigo: 'uma plantação em fileiras', tamanho: { largura: 4, altura: 3 }, redonda: false },
  // Lote 11 dos 95 objetos novos (11/11/2026), os destroços e o esporte, cada um com o próprio desenho; esticam
  // e giram como todo objeto. A carroça quebrada é maior que a carroça (2 x 1,5 contra 2 x 1,25): a carga caída
  // e a roda deitada pedem mais fundo; os varais apontam para a esquerda, como na carroça, a caçamba arriou para
  // baixo e o lado de cima ficou no ar, com a roda presa. No barril quebrado a meia-lua de pé fica no alto à
  // esquerda e o leque das aduelas, a tampa e a poça saem para baixo e para a direita; não é `redonda` (as
  // metades da tampa e os aros soltos vão até os cantos). A viga caída cai do alto à esquerda para baixo à
  // direita, com a trave cruzada por cima da metade da direita. A armadura enferrujada é espalhada no chão,
  // sem ossos e sem sangue. Na mesa de jogo os dois banquinhos ficam puxados, um de cada lado. O ringue de luta
  // mora no chão (`ehMovelDoChao` em `lib/mobilia.ts`), como o palco de bardo: a ficha no meio da lona sai por
  // cima da corda e dos postes. O balanço tem a trave de ponta a ponta e os dois assentos parados em pontos
  // diferentes do vaivém. A mesa de sinuca tem o comprido em x: o triângulo das bolas no pé, à direita, e a
  // branca e os tacos na cabeceira, à esquerda. Nenhum tem luz nem chama.
  carrocaQuebrada: { rotulo: 'Carroça quebrada', artigo: 'uma carroça quebrada', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  barrilQuebrado: { rotulo: 'Barril quebrado', artigo: 'um barril quebrado', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // O caixote é a caixa (0,8 casa); os pedaços se espalham em volta, como os cacos do barril quebrado.
  caixaQuebrada: { rotulo: 'Caixa quebrada', artigo: 'uma caixa quebrada', tamanho: { largura: 1.2, altura: 1.2 }, redonda: false },
  vigaCaida: { rotulo: 'Viga caída', artigo: 'uma viga caída', tamanho: { largura: 2, altura: 1 }, redonda: false },
  armaduraEnferrujada: { rotulo: 'Armadura enferrujada', artigo: 'uma armadura enferrujada', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  mesaDeJogo: { rotulo: 'Mesa de jogo', artigo: 'uma mesa de jogo', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  ringueDeLuta: { rotulo: 'Ringue de luta', artigo: 'um ringue de luta', tamanho: { largura: 3, altura: 3 }, redonda: false },
  balanco: { rotulo: 'Balanço', artigo: 'um balanço', tamanho: { largura: 2, altura: 1 }, redonda: false },
  mesaDeSinuca: { rotulo: 'Mesa de sinuca', artigo: 'uma mesa de sinuca', tamanho: { largura: 2, altura: 1 }, redonda: false },
  // Lote 12 dos 95 objetos novos (11/11/2026), o porto e o navio, cada um com o próprio desenho; esticam e giram
  // como todo objeto. A âncora fica deitada no chão, a argola à esquerda e as unhas à direita, com o cepo
  // atravessado perto da argola. O timão é desenhado de frente, como o alvo de arco e flecha, e passa um pouco da
  // pegada em cima (a malagueta de cima). O bote é deitado de propósito, com a proa à direita: a 3/4 sem giro
  // mostra o costado; esticado de pé, ele mesmo se gira e fica com a proa para baixo. Na rede de pesca a vara
  // corre pelo comprido, as estacas repartem os vãos e o monte de rede fica no canto de baixo. O píer mora no
  // chão (`ehMovelDoChao` em `lib/mobilia.ts`), como a ponte, mas não é ela: sem guarda-corpo, as tábuas sempre
  // de través ao lado menor e as estacas redondas nas duas bordas compridas; esticado, ganha tábuas e estacas. O
  // caixote de peixe é raso, com as duas fileiras de cavalinhas e o pargo atravessado no meio.
  ancora: { rotulo: 'Âncora', artigo: 'uma âncora', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  cordasEnroladas: { rotulo: 'Cordas enroladas', artigo: 'umas cordas enroladas', tamanho: { largura: 1, altura: 1 }, redonda: false },
  timao: { rotulo: 'Timão', artigo: 'um timão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bote: { rotulo: 'Bote', artigo: 'um bote', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  redeDePesca: { rotulo: 'Rede de pesca', artigo: 'uma rede de pesca', tamanho: { largura: 2, altura: 1 }, redonda: false },
  pier: { rotulo: 'Píer', artigo: 'um píer', tamanho: { largura: 2, altura: 3 }, redonda: false },
  caixoteDePeixe: { rotulo: 'Caixote de peixe', artigo: 'um caixote de peixe', tamanho: { largura: 1, altura: 0.7 }, redonda: false },
  // Lote 15 (11/11/2026), as duas armaduras que o mestre pediu. A despedaçada é desfeita na forma de um corpo
  // caído, do tamanho dos ossos e feita do mesmo jeito que eles. A armadura é desenhada de frente, de pé no
  // pedestal com a espada de ponta, como o manequim, e passa um pouco da pegada em cima (o elmo e a pluma).
  // Nenhum dos nove tem luz nem chama.
  armaduraDespedacada: { rotulo: 'Armadura despedaçada', artigo: 'uma armadura despedaçada', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  armadura: { rotulo: 'Armadura', artigo: 'uma armadura', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lotes 13 e 16 dos 95 objetos novos (11/11/2026), o templo e a masmorra, cada um com o próprio desenho;
  // esticam e giram como todo objeto. O braseiro é a bacia redonda de ferro no tripé, com o fogo de casa da
  // lareira (aceso ou apagado, `lib/mobilia/fogoDeCasa.ts`); esticado, fica oval, como o barril. A cela com grade
  // mora no chão (`ehMovelDoChao` em `lib/mobilia.ts`): o que o mestre põe dentro sai por cima das lajes; de
  // cima ela é aberta, sem teto de grade, e a porta fica na frente. A armadilha de espinhos também mora no chão,
  // com os espinhos em pé; esticada, ganha espinhos, nunca espinhos maiores. A corrente é rente ao chão, como os
  // ossos. O círculo mágico mora no chão, rente como o campinho; esticado, os anéis viram elipse. Os três blocos
  // de inscrições são o mesmo desenho (`blocoDeInscricoes.ts`, que não é objeto) em três cores, com a quina de
  // cima lascada; esticados, ganham glifos, nunca glifos esticados.
  braseiro: { rotulo: 'Braseiro', artigo: 'um braseiro', tamanho: { largura: 0.8, altura: 0.8 }, redonda: true },
  celaComGrade: { rotulo: 'Cela com grade', artigo: 'uma cela com grade', tamanho: { largura: 2, altura: 2 }, redonda: false },
  corrente: { rotulo: 'Corrente', artigo: 'uma corrente', tamanho: { largura: 1, altura: 1 }, redonda: false },
  armadilhaDeEspinhos: { rotulo: 'Armadilha de espinhos', artigo: 'uma armadilha de espinhos', tamanho: { largura: 1, altura: 1 }, redonda: false },
  circuloMagico: { rotulo: 'Círculo mágico', artigo: 'um círculo mágico', tamanho: { largura: 2, altura: 2 }, redonda: true },
  blocoDeInscricoesAzul: { rotulo: 'Bloco de inscrições azul', artigo: 'um bloco de inscrições azul', tamanho: { largura: 2, altura: 2 }, redonda: false },
  blocoDeInscricoesVermelho: { rotulo: 'Bloco de inscrições vermelho', artigo: 'um bloco de inscrições vermelho', tamanho: { largura: 2, altura: 2 }, redonda: false },
  blocoDeInscricoesDourado: { rotulo: 'Bloco de inscrições dourado', artigo: 'um bloco de inscrições dourado', tamanho: { largura: 2, altura: 2 }, redonda: false },
  // Lote 14 dos objetos novos (11/11/2026), a sala de tortura, cada um com o próprio desenho; esticam e giram
  // como todo objeto. Os equipamentos estão VAZIOS e parados: sem gente e sem sangue pintado neles; a história
  // fica no ferro gasto, na ferrugem, na madeira alisada e nas correias. A gaiola suspensa pende do braço de um
  // poste com a cruz no pé. O sangue no chão (a poça, o rastro, as gotas e uma pegada de bota) mora no chão,
  // rente como o círculo mágico (`ehMovelDoChao` em `lib/mobilia.ts`): o que o mestre põe em cima sai por cima
  // dele; o artigo diz "uma mancha de sangue no chão" porque "um sangue no chão" soa errado.
  potroDeTortura: { rotulo: 'Potro de tortura', artigo: 'um potro de tortura', tamanho: { largura: 2, altura: 1 }, redonda: false },
  damaDeFerro: { rotulo: 'Dama de ferro', artigo: 'uma dama de ferro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  troncoDePrisioneiro: { rotulo: 'Tronco de prisioneiro', artigo: 'um tronco de prisioneiro', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false },
  gaiolaSuspensa: { rotulo: 'Gaiola suspensa', artigo: 'uma gaiola suspensa', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cadeiraDeInterrogatorio: { rotulo: 'Cadeira de interrogatório', artigo: 'uma cadeira de interrogatório', tamanho: { largura: 1, altura: 1 }, redonda: false },
  mesaDeInstrumentos: { rotulo: 'Mesa de instrumentos de tortura', artigo: 'uma mesa de instrumentos de tortura', tamanho: { largura: 1.5, altura: 0.8 }, redonda: false },
  sangueNoChao: { rotulo: 'Sangue no chão', artigo: 'uma mancha de sangue no chão', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  // Os três últimos do lote 13 dos objetos novos (11/11/2026), a magia e a alquimia. A estante de poções é a
  // montagem da estante de livros com vidros, potes e o almofariz. A bola de cristal fica na mesinha redonda
  // coberta de veludo até o chão; o brilho em volta dela é pintado e não ilumina nada. O pedestal é o atril de
  // pedra com o livro grande aberto. Nenhum dos dez tem luz nem chama.
  estanteDePocoes: { rotulo: 'Estante de poções', artigo: 'uma estante de poções', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false },
  bolaDeCristal: { rotulo: 'Bola de cristal', artigo: 'uma bola de cristal', tamanho: { largura: 1, altura: 1 }, redonda: true },
  pedestalComLivro: { rotulo: 'Pedestal com livro aberto', artigo: 'um pedestal com livro aberto', tamanho: { largura: 0.8, altura: 0.8 }, redonda: false },
  // Lote 17 dos objetos novos (12/11/2026), o tesouro: cada um sozinho e em monte ("como objeto única e em
  // poças", pediu o mestre). O ouro e as pedras são cor fixa (a tabela de materiais não tem ouro nem pedra
  // preciosa) e o brilho é pintado: nenhum acende luz. Os quatro montes moram no chão COM altura (como a cela):
  // o baú, o trono ou a ficha que o mestre põe em cima saem por cima; esticados, ganham peças, nunca peças
  // esticadas. A moeda e o diamante são grandes de propósito, para se verem no mapa.
  barraDeOuro: { rotulo: 'Barra de ouro', artigo: 'uma barra de ouro', tamanho: { largura: 0.6, altura: 0.3 }, redonda: false },
  monteDeOuro: { rotulo: 'Monte de ouro', artigo: 'um monte de ouro', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  moedaDeOuro: { rotulo: 'Moeda de ouro', artigo: 'uma moeda de ouro', tamanho: { largura: 0.4, altura: 0.4 }, redonda: true },
  monteDeMoedasDeOuro: { rotulo: 'Monte de moedas de ouro', artigo: 'um monte de moedas de ouro', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  diamante: { rotulo: 'Diamante', artigo: 'um diamante', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  monteDeDiamantes: { rotulo: 'Monte de diamantes', artigo: 'um monte de diamantes', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  joia: { rotulo: 'Joia', artigo: 'uma joia', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  monteDeJoias: { rotulo: 'Monte de joias', artigo: 'um monte de joias', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  // O resto do lote 17 (12/11/2026). A teia de aranha é rente, mas NÃO mora no chão: fica por cima do móvel ou
  // da parede em que o mestre a encosta. As duas tochas têm o fogo de casa do braseiro (Aceso | Apagado,
  // `lib/mobilia/fogoDeCasa.ts`); a de parede encosta a beira de cima na parede e gira para as outras. O crânio
  // é desenhado de frente, como a lápide. A tenda é a de acampamento, de lona crua (não é a tenda de adivinha).
  // As duas torres barram a passagem do jogador (`ehMovelQueBarra` em `lib/mobilia.ts`).
  teiaDeAranha: { rotulo: 'Teia de aranha', artigo: 'uma teia de aranha', tamanho: { largura: 1, altura: 1 }, redonda: false },
  tochaDeParede: { rotulo: 'Tocha de parede', artigo: 'uma tocha de parede', tamanho: { largura: 0.4, altura: 0.5 }, redonda: false },
  tochaDePe: { rotulo: 'Tocha de pé', artigo: 'uma tocha de pé', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true },
  cranio: { rotulo: 'Crânio', artigo: 'um crânio', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  tenda: { rotulo: 'Tenda', artigo: 'uma tenda', tamanho: { largura: 2, altura: 2.5 }, redonda: false },
  torreDePedra: { rotulo: 'Torre de pedra', artigo: 'uma torre de pedra', tamanho: { largura: 3, altura: 3 }, redonda: true },
  torreDeVigia: { rotulo: 'Torre de vigia', artigo: 'uma torre de vigia', tamanho: { largura: 2, altura: 2 }, redonda: false },
  // Lote L01 de 14/11/2026, o castelo. O estandarte, a tapeçaria e a panóplia são desenhados de frente nas duas
  // vistas, como a lápide (vistos do alto, viram um risco); nos dois de parede, a parede é a beira de cima da
  // pegada, como na tocha de parede. O lustre de velas fica pendurado, 1,5 casa acima do chão, e ilumina.
  tronoReal: { rotulo: 'Trono', artigo: 'um trono', tamanho: { largura: 1.2, altura: 1.2 }, redonda: false },
  camaDeDossel: { rotulo: 'Cama de dossel', artigo: 'uma cama de dossel', tamanho: { largura: 2.2, altura: 2.6 }, redonda: false },
  estandarteDePe: { rotulo: 'Estandarte de pé', artigo: 'um estandarte de pé', tamanho: { largura: 0.8, altura: 1.8 }, redonda: false },
  tapecariaDeParede: { rotulo: 'Tapeçaria de parede', artigo: 'uma tapeçaria de parede', tamanho: { largura: 1, altura: 1.6 }, redonda: false },
  lustreDeVelas: { rotulo: 'Lustre de velas', artigo: 'um lustre de velas', tamanho: { largura: 1.2, altura: 1.2 }, redonda: true },
  panoplia: { rotulo: 'Panóplia', artigo: 'uma panóplia', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote L02 de 14/11/2026, o resto do castelo. A mesa de banquete deitada repete os lugares postos ao longo do
  // comprimento (em pé a régua gira, como na ponte); os bancos de capela ganham um banco a cada 0,64 casa quando
  // esticados para baixo; o poleiro e as aljavas são desenhados na casa e escalam pelo menor lado.
  mesaDeBanquete: { rotulo: 'Mesa de banquete posta', artigo: 'uma mesa de banquete posta', tamanho: { largura: 3, altura: 1 }, redonda: false },
  bancosDeCapela: { rotulo: 'Bancos de capela', artigo: 'uns bancos de capela', tamanho: { largura: 2, altura: 2 }, redonda: false },
  mesaDeGuerra: { rotulo: 'Mesa de guerra', artigo: 'uma mesa de guerra', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  poleiroDeFalcao: { rotulo: 'Poleiro de falcão', artigo: 'um poleiro de falcão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  aljavasEFlechas: { rotulo: 'Aljavas e feixes de flechas', artigo: 'umas aljavas e feixes de flechas', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote L03 de 14/11/2026, o cerco e a defesa. A catapulta e a balista ficam em pé na 3/4, como o canhão; o
  // aríete é a "tartaruga" de couro sobre rodas; a escada de cerco vem deitada, ganha degraus quando esticada
  // e os ganchos do alto não esticam.
  catapulta: { rotulo: 'Catapulta', artigo: 'uma catapulta', tamanho: { largura: 3, altura: 2 }, redonda: false },
  balista: { rotulo: 'Balista', artigo: 'uma balista', tamanho: { largura: 2, altura: 2 }, redonda: false },
  arieteComTeto: { rotulo: 'Aríete com teto', artigo: 'um aríete com teto', tamanho: { largura: 3, altura: 2 }, redonda: false },
  escadaDeCerco: { rotulo: 'Escada de cerco', artigo: 'uma escada de cerco', tamanho: { largura: 4, altura: 1 }, redonda: false },
  // Lote L04 de 14/11/2026: o fim do cerco e a defesa e o começo da base militar. O cavalo de frisa e os sacos de
  // areia correm pelo lado maior e esticam em linha, como a cerca; a pilha de balas esticada vira telhado. O
  // ouriço é redondo: as seis pontas ficam na elipse inscrita.
  cavaloDeFrisa: { rotulo: 'Cavalo de frisa', artigo: 'um cavalo de frisa', tamanho: { largura: 2, altura: 1 }, redonda: false },
  pilhaDeBalasDeCanhao: { rotulo: 'Pilha de balas de canhão', artigo: 'uma pilha de balas de canhão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  tachoDeOleoQuente: { rotulo: 'Tacho de óleo quente', artigo: 'um tacho de óleo quente', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  sacosDeAreia: { rotulo: 'Sacos de areia', artigo: 'uns sacos de areia', tamanho: { largura: 2, altura: 0.6 }, redonda: false },
  caixasDeMunicao: { rotulo: 'Caixas de munição', artigo: 'umas caixas de munição', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  ouricoAntitanque: { rotulo: 'Ouriço antitanque', artigo: 'um ouriço antitanque', tamanho: { largura: 1, altura: 1 }, redonda: true },
  // Lote L05 de 14/11/2026, o meio da base militar. O arame farpado e a barreira de concreto correm pelo lado maior
  // e esticam em linha, como a cerca e o muro baixo (a barreira, um bloco a cada 2 casas); a cancela tem o poste a
  // meia casa do começo; o armário ganha uma porta a cada 0,34 casa.
  arameFarpado: { rotulo: 'Arame farpado em rolo', artigo: 'um arame farpado em rolo', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  barreiraDeConcreto: { rotulo: 'Barreira de concreto', artigo: 'uma barreira de concreto', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  cancelaListrada: { rotulo: 'Cancela listrada', artigo: 'uma cancela listrada', tamanho: { largura: 3, altura: 0.5 }, redonda: false },
  beliche: { rotulo: 'Beliche', artigo: 'um beliche', tamanho: { largura: 1, altura: 2 }, redonda: false },
  armarioDeFerro: { rotulo: 'Armário de ferro', artigo: 'um armário de ferro', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  radioDeCampanha: { rotulo: 'Rádio de campanha', artigo: 'um rádio de campanha', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  // Lote L06 de 14/11/2026, o resto da base militar. O holofote ilumina (a lente aponta para a frente, mas a luz
  // nasce redonda do meio, como a de toda peça). A rede de camuflagem é alta e se passa por baixo dela.
  holofote: { rotulo: 'Holofote', artigo: 'um holofote', tamanho: { largura: 1, altura: 1 }, redonda: false },
  redeDeCamuflagem: { rotulo: 'Rede de camuflagem', artigo: 'uma rede de camuflagem', tamanho: { largura: 3, altura: 2 }, redonda: false },
  metralhadoraNoTripe: { rotulo: 'Metralhadora no tripé', artigo: 'uma metralhadora no tripé', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  paletesDeMadeira: { rotulo: 'Paletes de madeira', artigo: 'uns paletes de madeira', tamanho: { largura: 1, altura: 1 }, redonda: false },
  gerador: { rotulo: 'Gerador', artigo: 'um gerador', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  mastroComBandeira: { rotulo: 'Mastro com bandeira', artigo: 'um mastro com bandeira', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote L07 de 14/11/2026, o mar e os piratas (nome e desenho próprios, de nenhum personagem). Os três caracóis
  // são o mesmo bicho, com o fone, com a câmera e de ouro; o cartaz e a bandeira são desenho de frente num poste e
  // passam do alto da pegada, como os outros em pé.
  caracolTelefone: { rotulo: 'Caracol-telefone', artigo: 'um caracol-telefone', tamanho: { largura: 0.6, altura: 0.45 }, redonda: false },
  caracolTelefoneCamera: { rotulo: 'Caracol-câmera', artigo: 'um caracol-câmera', tamanho: { largura: 0.6, altura: 0.45 }, redonda: false },
  caracolTelefoneDourado: { rotulo: 'Caracol-telefone dourado', artigo: 'um caracol-telefone dourado', tamanho: { largura: 0.6, altura: 0.45 }, redonda: false },
  cartazDeProcurado: { rotulo: 'Cartaz de procurado', artigo: 'um cartaz de procurado', tamanho: { largura: 0.6, altura: 0.8 }, redonda: false },
  frutaDeEspirais: { rotulo: 'Fruta de espirais', artigo: 'uma fruta de espirais', tamanho: { largura: 0.45, altura: 0.45 }, redonda: true },
  bandeiraPirata: { rotulo: 'Bandeira pirata', artigo: 'uma bandeira pirata', tamanho: { largura: 0.9, altura: 0.9 }, redonda: false },
  mesaDeNavegacao: { rotulo: 'Mesa de navegação', artigo: 'uma mesa de navegação', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  laranjeiraEmCanteiro: { rotulo: 'Laranjeira em canteiro', artigo: 'uma laranjeira em canteiro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote L08 de 14/11/2026, o resto do mar e dos piratas. O prato de carne é mesa posta, como os pratos; a prancha
  // mora no chão e estica em linha, como o píer; o prato e a lanterna de pedra têm a silhueta de cima mais elipse que
  // retângulo (a travessa oval e o telhado sextavado).
  pratoDeCarne: { rotulo: 'Prato de carne no osso', artigo: 'um prato de carne no osso', tamanho: { largura: 0.8, altura: 0.6 }, redonda: true },
  pranchaDoNavio: { rotulo: 'Prancha do navio', artigo: 'uma prancha do navio', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  esqueletoDePeixe: { rotulo: 'Esqueleto de peixe gigante', artigo: 'um esqueleto de peixe gigante', tamanho: { largura: 3, altura: 1.25 }, redonda: false },
  navioNaGarrafa: { rotulo: 'Navio na garrafa', artigo: 'um navio na garrafa', tamanho: { largura: 1, altura: 0.45 }, redonda: false },
  conchaMagica: { rotulo: 'Concha mágica', artigo: 'uma concha mágica', tamanho: { largura: 0.5, altura: 0.4 }, redonda: false },
  lanternaDePedra: { rotulo: 'Lanterna de pedra japonesa', artigo: 'uma lanterna de pedra japonesa', tamanho: { largura: 0.9, altura: 0.9 }, redonda: true },
  // Lote L09 de 14/11/2026, a taverna e a festa. O balcão e a mesa de queda de braço trazem as banquetas na pegada; o
  // alvo é o armário de parede (a parede é a beira de cima); os dois varais esticam em linha e ganham bandeirinhas e
  // lanternas, nunca maiores; o mastro de fitas faz a roda pelo lado menor.
  balcaoDeTaverna: { rotulo: 'Balcão de taverna', artigo: 'um balcão de taverna', tamanho: { largura: 3, altura: 1.6 }, redonda: false },
  alvoDeDardos: { rotulo: 'Alvo de dardos', artigo: 'um alvo de dardos', tamanho: { largura: 1.3, altura: 0.9 }, redonda: false },
  mesaDeQuedaDeBraco: { rotulo: 'Mesa de queda de braço', artigo: 'uma mesa de queda de braço', tamanho: { largura: 2.2, altura: 1.1 }, redonda: false },
  varalDeBandeirinhas: { rotulo: 'Varal de bandeirinhas', artigo: 'um varal de bandeirinhas', tamanho: { largura: 4, altura: 0.6 }, redonda: false },
  varalDeLanternas: { rotulo: 'Varal de lanternas', artigo: 'um varal de lanternas', tamanho: { largura: 4, altura: 0.6 }, redonda: false },
  mastroDeFitas: { rotulo: 'Mastro de fitas', artigo: 'um mastro de fitas', tamanho: { largura: 2.2, altura: 2.2 }, redonda: true },
  // Lote L10 de 14/11/2026, o resto da taverna e da festa. As duas barracas têm o toldo (ou a lona) no fundo, a beira
  // de cima, e o balcão na frente; a churrasqueira tem a parede de tijolo na beira de cima; a harpa é desenhada de
  // frente nas duas vistas, como a lápide; os tambores são três de pé e um pandeiro deitado.
  caixaDeFogosDeArtificio: { rotulo: 'Caixa de fogos de artifício', artigo: 'uma caixa de fogos de artifício', tamanho: { largura: 1, altura: 0.8 }, redonda: false },
  barracaDeJogosDaFeira: { rotulo: 'Barraca de jogos da feira', artigo: 'uma barraca de jogos da feira', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  barracaDeEspetinho: { rotulo: 'Barraca de comida com fogareiro', artigo: 'uma barraca de comida com fogareiro', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  churrasqueira: { rotulo: 'Churrasqueira', artigo: 'uma churrasqueira', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  harpa: { rotulo: 'Harpa', artigo: 'uma harpa', tamanho: { largura: 0.8, altura: 1 }, redonda: false },
  tambores: { rotulo: 'Tambores', artigo: 'uns tambores', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // Lote L11 de 14/11/2026, o descanso e a brincadeira. A rede e a gangorra correm sempre pelo lado x (os postes e os
  // pegadores nas pontas leste e oeste); o boliche não tem pista, só os pinos em losango e a bola; o xadrez é um
  // tabuleiro quadrado no meio da pegada.
  redeDeDormir: { rotulo: 'Rede de dormir', artigo: 'uma rede de dormir', tamanho: { largura: 3, altura: 1 }, redonda: false },
  guardaSolComEspreguicadeira: { rotulo: 'Guarda-sol com espreguiçadeira', artigo: 'um guarda-sol com espreguiçadeira', tamanho: { largura: 2, altura: 2 }, redonda: false },
  toalhaDePiquenique: { rotulo: 'Toalha de piquenique', artigo: 'uma toalha de piquenique', tamanho: { largura: 1.6, altura: 1.2 }, redonda: false },
  xadrezDeJardim: { rotulo: 'Xadrez gigante de jardim', artigo: 'um xadrez gigante de jardim', tamanho: { largura: 3, altura: 3 }, redonda: false },
  bolicheDeGrama: { rotulo: 'Boliche de grama', artigo: 'um boliche de grama', tamanho: { largura: 1, altura: 1 }, redonda: false },
  gangorra: { rotulo: 'Gangorra', artigo: 'uma gangorra', tamanho: { largura: 2.4, altura: 0.6 }, redonda: false },
  // Lote L12 de 14/11/2026, o resto do descanso e da brincadeira. O escorregador corre sempre pelo lado x (a escada no
  // poente, a calha até o nascente; esticado, só a calha cresce); o ofurô é a tina quadrada de tábuas, diferente da
  // tina de madeira redonda; o globo tem o anel do horizonte redondo.
  escorregador: { rotulo: 'Escorregador', artigo: 'um escorregador', tamanho: { largura: 2.5, altura: 1 }, redonda: false },
  aquario: { rotulo: 'Aquário', artigo: 'um aquário', tamanho: { largura: 1.2, altura: 0.6 }, redonda: false },
  ofuro: { rotulo: 'Ofurô', artigo: 'um ofurô', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  telescopio: { rotulo: 'Telescópio', artigo: 'um telescópio', tamanho: { largura: 1, altura: 1 }, redonda: false },
  globoTerrestre: { rotulo: 'Globo terrestre', artigo: 'um globo terrestre', tamanho: { largura: 0.8, altura: 0.8 }, redonda: true },
  pebolim: { rotulo: 'Pebolim', artigo: 'um pebolim', tamanho: { largura: 1.2, altura: 0.9 }, redonda: false },
  // Lote L13 de 14/11/2026, o torneio e a cidade. A arquibancada ganha degraus esticada para baixo e anda-se em cima
  // (mora no chão, como o palco); a liça estica em linha como a cerca, um painel a cada casa; o bueiro é rente; o
  // relógio de sol tem o degrau oitavado, quase redondo.
  arquibancadaDeTorneio: { rotulo: 'Arquibancada de torneio', artigo: 'uma arquibancada de torneio', tamanho: { largura: 3, altura: 2 }, redonda: false },
  licaDeJusta: { rotulo: 'Liça de justa', artigo: 'uma liça de justa', tamanho: { largura: 4, altura: 0.5 }, redonda: false },
  posteDeAmarrarCavalos: { rotulo: 'Poste de amarrar cavalos', artigo: 'um poste de amarrar cavalos', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  bueiro: { rotulo: 'Bueiro', artigo: 'um bueiro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  relogioDeSol: { rotulo: 'Relógio de sol', artigo: 'um relógio de sol', tamanho: { largura: 1, altura: 1 }, redonda: true },
  sinoNoSuporte: { rotulo: 'Sino no suporte', artigo: 'um sino no suporte', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  // Lote L14 de 14/11/2026, o resto da cidade e vila. A roca de fiar é desenhada de lado nas duas vistas, como a
  // lápide; a liteira traz os dois varais na pegada.
  tearDePedal: { rotulo: 'Tear', artigo: 'um tear', tamanho: { largura: 1.4, altura: 1.6 }, redonda: false },
  rocaDeFiar: { rotulo: 'Roca de fiar', artigo: 'uma roca de fiar', tamanho: { largura: 1.4, altura: 1.2 }, redonda: false },
  lagarDeUva: { rotulo: 'Lagar', artigo: 'um lagar', tamanho: { largura: 1.2, altura: 1.4 }, redonda: false },
  moDePedra: { rotulo: 'Mó de pedra', artigo: 'uma mó de pedra', tamanho: { largura: 1, altura: 1 }, redonda: false },
  liteira: { rotulo: 'Liteira', artigo: 'uma liteira', tamanho: { largura: 1, altura: 2.2 }, redonda: false },
  // A ponte levadiça (lote L02, item 81 da lista do dia): mora no chão e anda-se em cima, como a ponte; a tora do
  // eixo fica na ponta da esquerda, o lado da muralha, e em pé a régua gira como na ponte.
  ponteLevadica: { rotulo: 'Ponte levadiça', artigo: 'uma ponte levadiça', tamanho: { largura: 3, altura: 2 }, redonda: false },
  // As construções de 14/11/2026 (lotes L15 a L19, itens 82 a 110 da lista do dia), na ferramenta Construção
  // (`construcoes.ts`). O portão está aberto (a grade erguida) e o contêiner deita ao comprido; o farol, o coreto, o
  // quiosque, o silo (como a torre de pedra) e o carrossel são redondos; a roda gigante é desenhada de frente nas duas
  // vistas, como o moinho. O quiosque é redondo e fechado para não se confundir com o coreto, octogonal e aberto.
  portaoComGradeLevadica: { rotulo: 'Portão com grade levadiça', artigo: 'um portão com grade levadiça', tamanho: { largura: 4, altura: 2 }, redonda: false },
  torreDeCerco: { rotulo: 'Torre de cerco', artigo: 'uma torre de cerco', tamanho: { largura: 2, altura: 2 }, redonda: false },
  estatuaEquestre: { rotulo: 'Estátua equestre', artigo: 'uma estátua equestre', tamanho: { largura: 2, altura: 1 }, redonda: false },
  obelisco: { rotulo: 'Obelisco', artigo: 'um obelisco', tamanho: { largura: 2, altura: 2 }, redonda: false },
  forcaComCadafalso: { rotulo: 'Forca', artigo: 'uma forca', tamanho: { largura: 2, altura: 2 }, redonda: false },
  torreDoSino: { rotulo: 'Torre do sino', artigo: 'uma torre do sino', tamanho: { largura: 2, altura: 2 }, redonda: false },
  guarita: { rotulo: 'Guarita', artigo: 'uma guarita', tamanho: { largura: 2, altura: 2 }, redonda: false },
  bunkerDeConcreto: { rotulo: 'Bunker de concreto', artigo: 'um bunker de concreto', tamanho: { largura: 3, altura: 3 }, redonda: false },
  conteiner: { rotulo: 'Contêiner', artigo: 'um contêiner', tamanho: { largura: 4, altura: 1.5 }, redonda: false },
  tendaMilitar: { rotulo: 'Tenda militar', artigo: 'uma tenda militar', tamanho: { largura: 3, altura: 2 }, redonda: false },
  caixaDAguaElevada: { rotulo: "Caixa d'água elevada", artigo: "uma caixa d'água elevada", tamanho: { largura: 2, altura: 2 }, redonda: false },
  torreDeRadio: { rotulo: 'Torre de rádio', artigo: 'uma torre de rádio', tamanho: { largura: 2, altura: 2 }, redonda: false },
  tanqueDeCombustivel: { rotulo: 'Tanque de combustível', artigo: 'um tanque de combustível', tamanho: { largura: 3, altura: 2 }, redonda: false },
  farol: { rotulo: 'Farol', artigo: 'um farol', tamanho: { largura: 2, altura: 2 }, redonda: true },
  coreto: { rotulo: 'Coreto', artigo: 'um coreto', tamanho: { largura: 3, altura: 3 }, redonda: true },
  guindasteDePorto: { rotulo: 'Guindaste de porto', artigo: 'um guindaste de porto', tamanho: { largura: 3, altura: 2 }, redonda: false },
  posteComRelogio: { rotulo: 'Poste com relógio', artigo: 'um poste com relógio', tamanho: { largura: 1, altura: 1 }, redonda: false },
  quiosque: { rotulo: 'Quiosque', artigo: 'um quiosque', tamanho: { largura: 2, altura: 2 }, redonda: true },
  rodaDagua: { rotulo: "Roda d'água", artigo: "uma roda d'água", tamanho: { largura: 3, altura: 2 }, redonda: false },
  pombal: { rotulo: 'Pombal', artigo: 'um pombal', tamanho: { largura: 2, altura: 2 }, redonda: false },
  baiaDeCavalo: { rotulo: 'Baia de cavalo', artigo: 'uma baia de cavalo', tamanho: { largura: 3, altura: 2 }, redonda: false },
  siloDeGraos: { rotulo: 'Silo', artigo: 'um silo', tamanho: { largura: 2, altura: 2 }, redonda: true },
  chiqueiroCercado: { rotulo: 'Chiqueiro', artigo: 'um chiqueiro', tamanho: { largura: 3, altura: 2 }, redonda: false },
  carrossel: { rotulo: 'Carrossel', artigo: 'um carrossel', tamanho: { largura: 3, altura: 3 }, redonda: true },
  tendaDeCirco: { rotulo: 'Tenda de circo', artigo: 'uma tenda de circo', tamanho: { largura: 5, altura: 4 }, redonda: false },
  rodaGigante: { rotulo: 'Roda gigante de madeira', artigo: 'uma roda gigante de madeira', tamanho: { largura: 4, altura: 4 }, redonda: false },
  casaNaArvore: { rotulo: 'Casa na árvore', artigo: 'uma casa na árvore', tamanho: { largura: 3, altura: 3 }, redonda: false },
  pergolaComTrepadeira: { rotulo: 'Pérgola com trepadeira', artigo: 'uma pérgola com trepadeira', tamanho: { largura: 3, altura: 2 }, redonda: false },
  portalTorii: { rotulo: 'Portal torii', artigo: 'um portal torii', tamanho: { largura: 3, altura: 1 }, redonda: false },
  // O muro de fogo (15/11/2026) nasce do traço do mestre, com o tamanho que o traço der; este é o da troca de tipo
  // no painel (a reta de 3 casas, 1 de grossura).
  muroDeFogo: { rotulo: 'Muro de fogo', artigo: 'um muro de fogo', tamanho: { largura: 3, altura: 1 }, redonda: false },
  // O banheiro moderno (15/11/2026), lote A. A caixa do vaso, o misturador do bidê, a parede da ducha, o espelho do
  // gabinete e as costas do armário ficam na beira de cima (contra a parede); a frente de cada um é o lado de baixo. O
  // vaso novo é mais baixo que a privada antiga, na escala da cadeira e do balcão. A banheira moderna tem o misturador
  // na ponta da direita e a toalha dobrada na da esquerda.
  vasoSanitarioModerno: { rotulo: 'Vaso sanitário moderno', artigo: 'um vaso sanitário moderno', tamanho: { largura: 0.5, altura: 0.7 }, redonda: false },
  bide: { rotulo: 'Bidê', artigo: 'um bidê', tamanho: { largura: 0.42, altura: 0.6 }, redonda: false },
  boxDeChuveiro: { rotulo: 'Box de chuveiro', artigo: 'um box de chuveiro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  banheiraModerna: { rotulo: 'Banheira moderna', artigo: 'uma banheira moderna', tamanho: { largura: 2, altura: 1 }, redonda: false },
  gabineteDeBanheiro: { rotulo: 'Gabinete de banheiro', artigo: 'um gabinete de banheiro', tamanho: { largura: 1, altura: 0.55 }, redonda: false },
  armarioDeBanheiro: { rotulo: 'Armário de banheiro', artigo: 'um armário de banheiro', tamanho: { largura: 0.6, altura: 0.4 }, redonda: false },
  // Lote B. O toalheiro e a prateleira encostam a beira de cima na parede; o cesto é redondo (a manga e a ponta da
  // toalha que saem da tampa são miúdas); a lixeira recua para trás e deixa o pedal na frente, e o suporte de papel tem
  // o braço do rolo de lado: os dois não são `redonda`. O tapete mora no chão, como o tapete da sala.
  toalheiro: { rotulo: 'Toalheiro', artigo: 'um toalheiro', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  cestoDeRoupa: { rotulo: 'Cesto de roupa', artigo: 'um cesto de roupa', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  prateleiraDeFrascos: { rotulo: 'Prateleira de frascos', artigo: 'uma prateleira de frascos', tamanho: { largura: 1, altura: 0.3 }, redonda: false },
  lixeiraDePedal: { rotulo: 'Lixeira de pedal', artigo: 'uma lixeira de pedal', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  tapeteDeBanheiro: { rotulo: 'Tapete de banheiro', artigo: 'um tapete de banheiro', tamanho: { largura: 1, altura: 0.6 }, redonda: false },
  portaPapel: { rotulo: 'Suporte de papel', artigo: 'um suporte de papel', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  // As referências (16/11/2026), lote L1: o necrotério e o laboratório. A mesa de autópsia e a maca têm a cabeça na
  // ponta da esquerda (o ralo da mesa no pé, à direita); a câmara frigorífica tem as portas na frente; a luminária, a
  // base no canto do fundo à esquerda e a cúpula no meio; a máquina de escrever, o carro atrás e as teclas na frente.
  // O esterilizador e a cadeira giratória são redondos (as asas, os pés e as rodinhas saem um tico da roda).
  mesaDeAutopsia: { rotulo: 'Mesa de autópsia', artigo: 'uma mesa de autópsia', tamanho: { largura: 2, altura: 0.9 }, redonda: false },
  macaComLencol: { rotulo: 'Maca com lençol', artigo: 'uma maca com lençol', tamanho: { largura: 2, altura: 0.8 }, redonda: false },
  camaraFrigorifica: { rotulo: 'Câmara frigorífica', artigo: 'uma câmara frigorífica', tamanho: { largura: 2, altura: 1 }, redonda: false },
  esterilizador: { rotulo: 'Esterilizador', artigo: 'um esterilizador', tamanho: { largura: 0.7, altura: 0.7 }, redonda: true },
  luminariaArticulada: { rotulo: 'Luminária articulada', artigo: 'uma luminária articulada', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bandejaDeInstrumentos: { rotulo: 'Bandeja de instrumentos', artigo: 'uma bandeja de instrumentos', tamanho: { largura: 0.8, altura: 0.6 }, redonda: false },
  mesaDeLaboratorio: { rotulo: 'Mesa de laboratório', artigo: 'uma mesa de laboratório', tamanho: { largura: 2, altura: 1 }, redonda: false },
  panelasEBacias: { rotulo: 'Panelas e bacias', artigo: 'umas panelas e bacias', tamanho: { largura: 1, altura: 0.8 }, redonda: false },
  cadeiraGiratoria: { rotulo: 'Cadeira giratória', artigo: 'uma cadeira giratória', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true },
  maquinaDeEscrever: { rotulo: 'Máquina de escrever', artigo: 'uma máquina de escrever', tamanho: { largura: 0.5, altura: 0.4 }, redonda: false },
  // Lote L2. O elevador tem a grade sanfonada na frente (o sul da pegada); o alçapão, as dobradiças no norte e a
  // argola no sul; o deck estica (tábuas, emendas e barrotes saem da medida); a coluna quebrada tem o toco na casa da
  // esquerda e o tambor caído na da direita; o túmulo, a cabeceira no norte; o carro, o capô para a direita (3 casas,
  // um sedã de uns 4,5 m); a prateleira de toalhas e a cadeira de espaldar alto encostam o fundo no norte. O altar
  // redondo é redondo. O alçapão e o deck moram no chão (`ehMovelDoChao`).
  elevadorAntigo: { rotulo: 'Elevador antigo', artigo: 'um elevador antigo', tamanho: { largura: 1, altura: 1 }, redonda: false },
  alcapao: { rotulo: 'Alçapão', artigo: 'um alçapão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  deckDeMadeira: { rotulo: 'Deck de madeira', artigo: 'um deck de madeira', tamanho: { largura: 3, altura: 2 }, redonda: false },
  colunaQuebrada: { rotulo: 'Coluna quebrada', artigo: 'uma coluna quebrada', tamanho: { largura: 2, altura: 1 }, redonda: false },
  altarRedondo: { rotulo: 'Altar redondo', artigo: 'um altar redondo', tamanho: { largura: 1.5, altura: 1.5 }, redonda: true },
  lajeDeSacrificio: { rotulo: 'Laje de sacrifício', artigo: 'uma laje de sacrifício', tamanho: { largura: 2, altura: 1 }, redonda: false },
  tumuloDePedra: { rotulo: 'Túmulo de pedra', artigo: 'um túmulo de pedra', tamanho: { largura: 1, altura: 2 }, redonda: false },
  carroAntigo: { rotulo: 'Carro antigo', artigo: 'um carro antigo', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  prateleiraDeToalhas: { rotulo: 'Prateleira de toalhas', artigo: 'uma prateleira de toalhas', tamanho: { largura: 1, altura: 0.4 }, redonda: false },
  cadeiraDeEspaldarAlto: { rotulo: 'Cadeira de espaldar alto', artigo: 'uma cadeira de espaldar alto', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  centroDeMesa: { rotulo: 'Centro de mesa', artigo: 'um centro de mesa', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  torreDoDragao: { rotulo: 'Torre do dragão', artigo: 'uma torre do dragão', tamanho: { largura: 3, altura: 3 }, redonda: true },
  // A montanha conta como redonda: a pegada que barra é a elipse inscrita (o pé é redondo e ondulado, não a caixa).
  montanhaPequena: { rotulo: 'Montanha pequena', artigo: 'uma montanha pequena', tamanho: { largura: 4, altura: 4 }, redonda: true },
  montanhaMedia: { rotulo: 'Montanha média', artigo: 'uma montanha média', tamanho: { largura: 6, altura: 6 }, redonda: true },
  montanhaGrande: { rotulo: 'Montanha grande', artigo: 'uma montanha grande', tamanho: { largura: 10, altura: 8 }, redonda: true },
  // A estátua de cavalo (21/11/2026) ocupa uma casa, como a armadura de pé; sem o pedestal, a cabeça fica no chão.
  estatuaDeCavalo: { rotulo: 'Estátua de cavalo', artigo: 'uma estátua de cavalo', tamanho: { largura: 1, altura: 1 }, redonda: false },
  estatuaDeCavaloSemPedestal: { rotulo: 'Estátua de cavalo sem pedestal', artigo: 'uma estátua de cavalo sem pedestal', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md).
  cadeiraDeFerro: { rotulo: 'Cadeira de ferro', artigo: 'uma cadeira de ferro', tamanho: { largura: 0.6, altura: 0.6 }, redonda: false },
  mesaDeFerro: { rotulo: 'Mesa de ferro', artigo: 'uma mesa de ferro', tamanho: { largura: 2, altura: 1 }, redonda: false },
  catreDeFerro: { rotulo: 'Catre de ferro', artigo: 'um catre de ferro', tamanho: { largura: 2, altura: 1 }, redonda: false },
  esteiraDePalha: { rotulo: 'Esteira de palha', artigo: 'uma esteira de palha', tamanho: { largura: 1, altura: 2 }, redonda: false },
  baldeDeDejetos: { rotulo: 'Balde de dejetos', artigo: 'um balde de dejetos', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  grilhoesDeParede: { rotulo: 'Grilhões de parede', artigo: 'uns grilhões de parede', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  bolaDeFerroComCorrente: { rotulo: 'Bola de ferro com corrente', artigo: 'uma bola de ferro com corrente', tamanho: { largura: 1, altura: 1 }, redonda: false },
  latrinaDeCela: { rotulo: 'Latrina de cela', artigo: 'uma latrina de cela', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bancoDePedra: { rotulo: 'Banco de pedra', artigo: 'um banco de pedra', tamanho: { largura: 2, altura: 0.7 }, redonda: false },
  mesaDoCarcereiro: { rotulo: 'Mesa do carcereiro', artigo: 'uma mesa do carcereiro', tamanho: { largura: 1.5, altura: 0.8 }, redonda: false },
  quadroDeChaves: { rotulo: 'Quadro de chaves', artigo: 'um quadro de chaves', tamanho: { largura: 1, altura: 0.6 }, redonda: false },
  jaulaDeChao: { rotulo: 'Jaula de chão', artigo: 'uma jaula de chão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  raloDeMasmorra: { rotulo: 'Ralo de masmorra', artigo: 'um ralo de masmorra', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bauDeFerro: { rotulo: 'Baú de ferro', artigo: 'um baú de ferro', tamanho: { largura: 1, altura: 0.6 }, redonda: false },
  tabuaDePregos: { rotulo: 'Tábua de pregos', artigo: 'uma tábua de pregos', tamanho: { largura: 2, altura: 0.75 }, redonda: false },
  cepoDoCarrasco: { rotulo: 'Cepo do carrasco', artigo: 'um cepo do carrasco', tamanho: { largura: 1, altura: 1 }, redonda: false },
  posteDeAcoite: { rotulo: 'Poste de açoite', artigo: 'um poste de açoite', tamanho: { largura: 1, altura: 1 }, redonda: false },
  gradeDeCorredor: { rotulo: 'Grade de corredor', artigo: 'uma grade de corredor', tamanho: { largura: 2, altura: 0.25 }, redonda: false },
  corpoAmortalhado: { rotulo: 'Corpo amortalhado', artigo: 'um corpo amortalhado', tamanho: { largura: 1.7, altura: 0.55 }, redonda: false },
  pranchaDeTortura: { rotulo: 'Prancha de tortura', artigo: 'uma prancha de tortura', tamanho: { largura: 1, altura: 2 }, redonda: false },
  braseiroComFerros: { rotulo: 'Braseiro com ferros de marcar', artigo: 'um braseiro com ferros de marcar', tamanho: { largura: 1, altura: 1 }, redonda: true },
  fossoDeBrasas: { rotulo: 'Fosso de brasas', artigo: 'um fosso de brasas', tamanho: { largura: 2, altura: 2 }, redonda: false },
  rodaDeTortura: { rotulo: 'Roda de tortura', artigo: 'uma roda de tortura', tamanho: { largura: 2, altura: 2 }, redonda: true },
  guilhotina: { rotulo: 'Guilhotina', artigo: 'uma guilhotina', tamanho: { largura: 1, altura: 2 }, redonda: false },
  pertencesConfiscados: { rotulo: 'Pertences confiscados', artigo: 'uns pertences confiscados', tamanho: { largura: 1, altura: 1 }, redonda: false },
  guinchoDeCorrente: { rotulo: 'Guincho de corrente', artigo: 'um guincho de corrente', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  fossoDoSalao: { rotulo: 'Fosso do salão', artigo: 'um fosso do salão', tamanho: { largura: 6, altura: 6 }, redonda: true },
  pilarComBraseiro: { rotulo: 'Pilar com braseiro', artigo: 'um pilar com braseiro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  lanternaGradeada: { rotulo: 'Lanterna gradeada de parede', artigo: 'uma lanterna gradeada de parede', tamanho: { largura: 0.4, altura: 0.5 }, redonda: false },
  globoDeLuzRubra: { rotulo: 'Globo de luz rubra', artigo: 'um globo de luz rubra', tamanho: { largura: 0.8, altura: 0.8 }, redonda: true },
  seloDeOrbitas: { rotulo: 'Selo de órbitas', artigo: 'um selo de órbitas', tamanho: { largura: 3, altura: 3 }, redonda: true },
  plataformaDeRitual: { rotulo: 'Plataforma de ritual', artigo: 'uma plataforma de ritual', tamanho: { largura: 5, altura: 5 }, redonda: true },
  gargula: { rotulo: 'Gárgula', artigo: 'uma gárgula', tamanho: { largura: 1, altura: 1 }, redonda: false },
  estatuaDeBesta: { rotulo: 'Estátua de besta', artigo: 'uma estátua de besta', tamanho: { largura: 2, altura: 2 }, redonda: false },
  estatuaEncapuzada: { rotulo: 'Estátua encapuzada', artigo: 'uma estátua encapuzada', tamanho: { largura: 1, altura: 1 }, redonda: false },
  ponteDeCorrente: { rotulo: 'Ponte de corrente', artigo: 'uma ponte de corrente', tamanho: { largura: 4, altura: 1 }, redonda: false },
  sarcofagoEntreaberto: { rotulo: 'Sarcófago entreaberto', artigo: 'um sarcófago entreaberto', tamanho: { largura: 1, altura: 2 }, redonda: false },
  sarcofagoDeBronze: { rotulo: 'Sarcófago de bronze', artigo: 'um sarcófago de bronze', tamanho: { largura: 1, altura: 2 }, redonda: false },
  caixaoDeFerro: { rotulo: 'Caixão de ferro', artigo: 'um caixão de ferro', tamanho: { largura: 1, altura: 2 }, redonda: false },
  lajeTumular: { rotulo: 'Laje tumular', artigo: 'uma laje tumular', tamanho: { largura: 1, altura: 2 }, redonda: false },
  nichoFunerario: { rotulo: 'Nicho funerário', artigo: 'um nicho funerário', tamanho: { largura: 2, altura: 1 }, redonda: false },
  colunaLisa: { rotulo: 'Coluna lisa', artigo: 'uma coluna lisa', tamanho: { largura: 1, altura: 1 }, redonda: true },
  pilastraQuadrada: { rotulo: 'Pilastra quadrada', artigo: 'uma pilastra quadrada', tamanho: { largura: 1, altura: 1 }, redonda: false },
  urnaFuneraria: { rotulo: 'Urna funerária', artigo: 'uma urna funerária', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  columbario: { rotulo: 'Columbário', artigo: 'um columbário', tamanho: { largura: 2, altura: 1 }, redonda: false },
  estradoEmMeiaLua: { rotulo: 'Estrado em meia-lua', artigo: 'um estrado em meia-lua', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  sarcofagoDeCristais: { rotulo: 'Sarcófago de cristais', artigo: 'um sarcófago de cristais', tamanho: { largura: 1.5, altura: 2.5 }, redonda: false },
  relicarioDeCristal: { rotulo: 'Relicário de cristal', artigo: 'um relicário de cristal', tamanho: { largura: 1, altura: 0.75 }, redonda: false },
  lajeTumularAcesa: { rotulo: 'Laje tumular acesa', artigo: 'uma laje tumular acesa', tamanho: { largura: 1, altura: 2 }, redonda: false },
  pedestalComCristal: { rotulo: 'Pedestal com cristal', artigo: 'um pedestal com cristal', tamanho: { largura: 1, altura: 1 }, redonda: false },
  arandelaDeCristal: { rotulo: 'Arandela de cristal', artigo: 'uma arandela de cristal', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  braseiroDeChamaFria: { rotulo: 'Braseiro de chama fria', artigo: 'um braseiro de chama fria', tamanho: { largura: 0.8, altura: 0.8 }, redonda: true },
  ossario: { rotulo: 'Ossário', artigo: 'um ossário', tamanho: { largura: 2, altura: 1 }, redonda: false },
  arcossolio: { rotulo: 'Arcossólio', artigo: 'um arcossólio', tamanho: { largura: 2, altura: 1 }, redonda: false },
  seloDeCristal: { rotulo: 'Selo de cristal', artigo: 'um selo de cristal', tamanho: { largura: 2, altura: 2 }, redonda: false },
  ponteDePedraQuebrada: { rotulo: 'Ponte de pedra quebrada', artigo: 'uma ponte de pedra quebrada', tamanho: { largura: 4, altura: 1 }, redonda: false },
  ponteDeTabuasQuebrada: { rotulo: 'Ponte de tábuas quebrada', artigo: 'uma ponte de tábuas quebrada', tamanho: { largura: 4, altura: 1 }, redonda: false },
  calcadaSobreAgua: { rotulo: 'Calçada sobre a água', artigo: 'uma calçada sobre a água', tamanho: { largura: 1.5, altura: 3 }, redonda: false },
  muroEmRuina: { rotulo: 'Muro em ruína', artigo: 'um muro em ruína', tamanho: { largura: 2, altura: 2 }, redonda: false },
  pedestalEntalhado: { rotulo: 'Pedestal entalhado', artigo: 'um pedestal entalhado', tamanho: { largura: 1, altura: 1 }, redonda: true },
  colunaComGlifos: { rotulo: 'Coluna com glifos', artigo: 'uma coluna com glifos', tamanho: { largura: 1, altura: 1 }, redonda: false },
  estelaMaia: { rotulo: 'Estela entalhada', artigo: 'uma estela entalhada', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  cabanaDeLajes: { rotulo: 'Cabana de lajes', artigo: 'uma cabana de lajes', tamanho: { largura: 2, altura: 2 }, redonda: false },
  tanqueComBorda: { rotulo: 'Tanque com borda de pedra', artigo: 'um tanque com borda de pedra', tamanho: { largura: 3, altura: 2 }, redonda: false },
  piramideEmDegraus: { rotulo: 'Pirâmide em degraus', artigo: 'uma pirâmide em degraus', tamanho: { largura: 6, altura: 6 }, redonda: false },
  topoDoTemplo: { rotulo: 'Topo do templo', artigo: 'um topo de templo', tamanho: { largura: 2, altura: 2 }, redonda: false },
  cabecaColossal: { rotulo: 'Cabeça colossal', artigo: 'uma cabeça colossal', tamanho: { largura: 2, altura: 2 }, redonda: false },
  idoloDourado: { rotulo: 'Ídolo dourado', artigo: 'um ídolo dourado', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cascataEmDegraus: { rotulo: 'Cascata em degraus', artigo: 'uma cascata em degraus', tamanho: { largura: 2, altura: 3 }, redonda: false },
  ponteSobrePilares: { rotulo: 'Ponte sobre pilares', artigo: 'uma ponte sobre pilares', tamanho: { largura: 5, altura: 2 }, redonda: false },
  catreDesarrumado: { rotulo: 'Catre desarrumado', artigo: 'um catre desarrumado', tamanho: { largura: 1, altura: 2 }, redonda: false },
  camaDeCaixotes: { rotulo: 'Cama de caixotes', artigo: 'uma cama de caixotes', tamanho: { largura: 1, altura: 2 }, redonda: false },
  mesaDeCaixote: { rotulo: 'Mesa de caixote', artigo: 'uma mesa de caixote', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cadeiraRemendada: { rotulo: 'Cadeira remendada', artigo: 'uma cadeira remendada', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  bancoCorrido: { rotulo: 'Banco corrido', artigo: 'um banco corrido', tamanho: { largura: 2, altura: 0.45 }, redonda: false },
  cortinaDePassagem: { rotulo: 'Cortina de passagem', artigo: 'uma cortina de passagem', tamanho: { largura: 1, altura: 0.25 }, redonda: false },
  trouxaDeRoupa: { rotulo: 'Trouxa de roupa', artigo: 'uma trouxa de roupa', tamanho: { largura: 1, altura: 0.8 }, redonda: false },
  passarelaDeTabuas: { rotulo: 'Passarela de tábuas', artigo: 'uma passarela de tábuas', tamanho: { largura: 3, altura: 1 }, redonda: false },
  vasoComPiaDeAco: { rotulo: 'Vaso com pia de aço', artigo: 'um vaso com pia de aço', tamanho: { largura: 0.6, altura: 0.7 }, redonda: false },
  mesinhaDeCela: { rotulo: 'Mesinha de cela', artigo: 'uma mesinha de cela', tamanho: { largura: 0.7, altura: 0.7 }, redonda: false },
  mesaDePatio: { rotulo: 'Mesa de pátio', artigo: 'uma mesa de pátio', tamanho: { largura: 1.4, altura: 1 }, redonda: false },
  chuveiroColetivo: { rotulo: 'Chuveiro coletivo', artigo: 'um chuveiro coletivo', tamanho: { largura: 0.6, altura: 0.7 }, redonda: false },
  armarioDeVestiario: { rotulo: 'Armário de vestiário', artigo: 'um armário de vestiário', tamanho: { largura: 1, altura: 0.4 }, redonda: false },
  cadeiraDePlastico: { rotulo: 'Cadeira de plástico', artigo: 'uma cadeira de plástico', tamanho: { largura: 0.55, altura: 0.55 }, redonda: false },
  maquinaDeLavar: { rotulo: 'Máquina de lavar', artigo: 'uma máquina de lavar', tamanho: { largura: 0.85, altura: 0.85 }, redonda: false },
  leitoHospitalar: { rotulo: 'Leito hospitalar', artigo: 'um leito hospitalar', tamanho: { largura: 0.7, altura: 1.4 }, redonda: false },
  mesaComComputador: { rotulo: 'Mesa com computador', artigo: 'uma mesa com computador', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  cercaDeAlambrado: { rotulo: 'Cerca de alambrado', artigo: 'uma cerca de alambrado', tamanho: { largura: 2, altura: 0.3 }, redonda: false },
  arquibancadaDePedra: { rotulo: 'Arquibancada de pedra curva', artigo: 'uma arquibancada de pedra curva', tamanho: { largura: 4, altura: 4 }, redonda: false },
  fossoDeArena: { rotulo: 'Fosso de arena', artigo: 'um fosso de arena', tamanho: { largura: 4, altura: 4 }, redonda: false },
  balaustradaDeCamarote: { rotulo: 'Balaustrada de camarote', artigo: 'uma balaustrada de camarote', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  pocoDeSangue: { rotulo: 'Poço de sangue', artigo: 'um poço de sangue', tamanho: { largura: 1.5, altura: 1.5 }, redonda: true },
  velaNoPires: { rotulo: 'Vela no pires', artigo: 'uma vela no pires', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true },
  salamandra: { rotulo: 'Fogareiro de ferro', artigo: 'um fogareiro de ferro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  monteDeEntulho: { rotulo: 'Monte de entulho', artigo: 'um monte de entulho', tamanho: { largura: 1.5, altura: 1.25 }, redonda: false },
  camaDeTrapos: { rotulo: 'Cama de trapos', artigo: 'uma cama de trapos', tamanho: { largura: 1, altura: 2 }, redonda: false },
  placaDePressao: { rotulo: 'Placa de pressão', artigo: 'uma placa de pressão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  escadaDeMao: { rotulo: 'Escada de mão', artigo: 'uma escada de mão', tamanho: { largura: 0.5, altura: 1.5 }, redonda: false },
  correntePendurada: { rotulo: 'Corrente pendurada', artigo: 'uma corrente pendurada', tamanho: { largura: 1, altura: 1 }, redonda: false },
  portaoDeJaula: { rotulo: 'Portão de jaula', artigo: 'um portão de jaula', tamanho: { largura: 1, altura: 1 }, redonda: false },
  laminaPendular: { rotulo: 'Lâmina pendular', artigo: 'uma lâmina pendular', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  pecaDeXadrez: { rotulo: 'Peça de xadrez gigante', artigo: 'uma peça de xadrez gigante', tamanho: { largura: 1, altura: 1 }, redonda: false },
  carrinhoDeMina: { rotulo: 'Carrinho de mina', artigo: 'um carrinho de mina', tamanho: { largura: 1, altura: 0.8 }, redonda: false },
  trilhoDeMina: { rotulo: 'Trilho de mina', artigo: 'um trilho de mina', tamanho: { largura: 1, altura: 1 }, redonda: false },
  escoraDeMina: { rotulo: 'Escora de mina', artigo: 'uma escora de mina', tamanho: { largura: 2, altura: 0.6 }, redonda: false },
  pilhaDeMinerio: { rotulo: 'Pilha de minério', artigo: 'uma pilha de minério', tamanho: { largura: 1, altura: 1 }, redonda: false },
  cano: { rotulo: 'Cano', artigo: 'um cano', tamanho: { largura: 1, altura: 1 }, redonda: false },
  saidaDeEsgoto: { rotulo: 'Saída de esgoto', artigo: 'uma saída de esgoto', tamanho: { largura: 1, altura: 1 }, redonda: false },
  comporta: { rotulo: 'Comporta', artigo: 'uma comporta', tamanho: { largura: 2, altura: 1 }, redonda: false },
  fonteDeParede: { rotulo: 'Fonte de parede', artigo: 'uma fonte de parede', tamanho: { largura: 1, altura: 0.75 }, redonda: false },
  rodaDeCarroca: { rotulo: 'Roda de carroça', artigo: 'uma roda de carroça', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bancoDeTronco: { rotulo: 'Banco de tronco', artigo: 'um banco de tronco', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false },
  casinhaDeCachorro: { rotulo: 'Casinha de cachorro', artigo: 'uma casinha de cachorro', tamanho: { largura: 1, altura: 1 }, redonda: false },
  bonecoDeNeve: { rotulo: 'Boneco de neve', artigo: 'um boneco de neve', tamanho: { largura: 1, altura: 1 }, redonda: false },
  iglu: { rotulo: 'Iglu', artigo: 'um iglu', tamanho: { largura: 3, altura: 3 }, redonda: false },
  treno: { rotulo: 'Trenó', artigo: 'um trenó', tamanho: { largura: 1, altura: 2 }, redonda: false },
  portalMagico: { rotulo: 'Portal mágico', artigo: 'um portal mágico', tamanho: { largura: 2, altura: 2 }, redonda: false },
  respiradouroVulcanico: { rotulo: 'Respiradouro vulcânico', artigo: 'um respiradouro vulcânico', tamanho: { largura: 1, altura: 1 }, redonda: false },
  estacaComCranio: { rotulo: 'Estaca com crânio', artigo: 'uma estaca com crânio', tamanho: { largura: 1, altura: 1 }, redonda: false },
  pilarDeOssos: { rotulo: 'Pilar de ossos', artigo: 'um pilar de ossos', tamanho: { largura: 1, altura: 1 }, redonda: false },
  lapideTorta: { rotulo: 'Lápide torta', artigo: 'uma lápide torta', tamanho: { largura: 0.6, altura: 0.4 }, redonda: false },
  engrenagem: { rotulo: 'Engrenagem', artigo: 'uma engrenagem', tamanho: { largura: 2, altura: 2 }, redonda: false },
  relogioDePe: { rotulo: 'Relógio de pé', artigo: 'um relógio de pé', tamanho: { largura: 1, altura: 1 }, redonda: false },
  caldeiraAVapor: { rotulo: 'Caldeira a vapor', artigo: 'uma caldeira a vapor', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  automato: { rotulo: 'Autômato', artigo: 'um autômato', tamanho: { largura: 1, altura: 1 }, redonda: false },
  mostradorDeRelogio: { rotulo: 'Mostrador de relógio', artigo: 'um mostrador de relógio', tamanho: { largura: 2, altura: 2 }, redonda: false },
  esferaArmilar: { rotulo: 'Esfera armilar', artigo: 'uma esfera armilar', tamanho: { largura: 1.5, altura: 1.5 }, redonda: false },
  painelDeValvulas: { rotulo: 'Painel de válvulas', artigo: 'um painel de válvulas', tamanho: { largura: 2, altura: 1 }, redonda: false },
  posteDeLuzModerno: { rotulo: 'Poste de luz', artigo: 'um poste de luz', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  semaforo: { rotulo: 'Semáforo', artigo: 'um semáforo', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  hidrante: { rotulo: 'Hidrante', artigo: 'um hidrante', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  placaDeTransito: { rotulo: 'Placa de trânsito', artigo: 'uma placa de trânsito', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false },
  lixeiraDeRua: { rotulo: 'Lixeira de rua', artigo: 'uma lixeira de rua', tamanho: { largura: 1.5, altura: 1 }, redonda: false },
  carroModerno: { rotulo: 'Carro moderno', artigo: 'um carro moderno', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  coneDeTransito: { rotulo: 'Cone de trânsito', artigo: 'um cone de trânsito', tamanho: { largura: 1, altura: 0.5 }, redonda: false },
  pontoDeOnibus: { rotulo: 'Ponto de ônibus', artigo: 'um ponto de ônibus', tamanho: { largura: 3, altura: 1 }, redonda: false },
  esfinge: { rotulo: 'Esfinge', artigo: 'uma esfinge', tamanho: { largura: 2, altura: 4 }, redonda: false },
  colunaEgipcia: { rotulo: 'Coluna egípcia', artigo: 'uma coluna egípcia', tamanho: { largura: 1, altura: 1 }, redonda: false },
  barracaDeEspeciarias: { rotulo: 'Banca de especiarias', artigo: 'uma banca de especiarias', tamanho: { largura: 2, altura: 1 }, redonda: false },
  ossadaGigante: { rotulo: 'Ossada gigante', artigo: 'uma ossada gigante', tamanho: { largura: 4, altura: 3 }, redonda: false },
  // O Médio (deitado) é o de partida; o Pequeno e o Grande trocam a pegada pelo painel (`MEDIDAS_DO_TAMANHO`).
  pintura: { rotulo: 'Pintura', artigo: 'uma pintura', tamanho: { largura: 1, altura: 0.82 }, redonda: false },
  // As alavancas (07/12/2026), todas desenhadas de frente: as de parede penduradas, as de chão de pé.
  alavancaDeParede: { rotulo: 'Alavanca de parede', artigo: 'uma alavanca de parede', tamanho: { largura: 0.75, altura: 0.75 }, redonda: false },
  alavancaDeChao: { rotulo: 'Alavanca de chão', artigo: 'uma alavanca de chão', tamanho: { largura: 1, altura: 1 }, redonda: false },
  painelDeAlavancas: { rotulo: 'Painel de alavancas', artigo: 'um painel de alavancas', tamanho: { largura: 1.5, altura: 0.75 }, redonda: false },
  manivelaDeValvula: { rotulo: 'Manivela de válvula', artigo: 'uma manivela de válvula', tamanho: { largura: 1, altura: 1 }, redonda: false },
  // O esgoto (08/12/2026). Os fungos em três tamanhos, como as montanhas: o cacho pequeno de uma casa, o médio de duas
  // e a colônia de três. Os degraus descem da beira (em cima) até a água (embaixo) em duas casas; a cisterna é a boca
  // redonda de três casas.
  fungosPequenos: { rotulo: 'Fungos pequenos', artigo: 'uns fungos pequenos', tamanho: { largura: 1, altura: 1 }, redonda: true },
  fungosMedios: { rotulo: 'Fungos médios', artigo: 'uns fungos médios', tamanho: { largura: 2, altura: 2 }, redonda: true },
  fungosGrandes: { rotulo: 'Fungos grandes', artigo: 'uns fungos grandes', tamanho: { largura: 3, altura: 3 }, redonda: true },
  degrausParaOCanal: { rotulo: 'Degraus para o canal', artigo: 'uns degraus para o canal', tamanho: { largura: 1, altura: 2 }, redonda: false },
  cisterna: { rotulo: 'Cisterna', artigo: 'uma cisterna', tamanho: { largura: 3, altura: 3 }, redonda: true },
  // A leva de 14/12/2026. A fábrica: peças de 3 a 10 casas, menos o tambor e o respiro, de uma casa, e o guarda-corpo, uma
  // faixa de três casas.
  tubulao: { rotulo: 'Tubulão', artigo: 'um tubulão', tamanho: { largura: 3, altura: 3 }, redonda: false },
  tubulaoVertical: { rotulo: 'Tubulão em pé', artigo: 'um tubulão em pé', tamanho: { largura: 4, altura: 4 }, redonda: true },
  feixeDeCanos: { rotulo: 'Feixe de canos', artigo: 'um feixe de canos', tamanho: { largura: 4, altura: 1 }, redonda: false },
  chamineIndustrial: { rotulo: 'Chaminé industrial', artigo: 'uma chaminé industrial', tamanho: { largura: 3, altura: 3 }, redonda: true },
  caldeiraColossal: { rotulo: 'Caldeira colossal', artigo: 'uma caldeira colossal', tamanho: { largura: 4, altura: 4 }, redonda: true },
  tamborQuimico: { rotulo: 'Tambor químico', artigo: 'um tambor químico', tamanho: { largura: 1, altura: 1 }, redonda: true },
  vigaTrelicada: { rotulo: 'Viga treliçada', artigo: 'uma viga treliçada', tamanho: { largura: 6, altura: 1 }, redonda: false },
  guardaCorpoDeAco: { rotulo: 'Guarda-corpo de aço', artigo: 'um guarda-corpo de aço', tamanho: { largura: 3, altura: 0.3 }, redonda: false },
  respiroBlindado: { rotulo: 'Respiro blindado', artigo: 'um respiro blindado', tamanho: { largura: 1, altura: 1 }, redonda: false },
  guindasteDeTorre: { rotulo: 'Guindaste de torre', artigo: 'um guindaste de torre', tamanho: { largura: 10, altura: 3 }, redonda: false },
  // A fortaleza: os colossais de 12 casas, a escadaria de 12 e o resto de 3 a 8. O torreão é redondo, como a torre de pedra.
  canhaoColossal: { rotulo: 'Canhão colossal', artigo: 'um canhão colossal', tamanho: { largura: 12, altura: 4 }, redonda: false },
  canhaoColossalDeFrente: { rotulo: 'Canhão colossal visto de frente', artigo: 'um canhão colossal visto de frente', tamanho: { largura: 12, altura: 12 }, redonda: false },
  canhaoDeCasamata: { rotulo: 'Canhão de casamata', artigo: 'um canhão de casamata', tamanho: { largura: 5, altura: 2 }, redonda: false },
  canhaoDeMuralha: { rotulo: 'Canhão de muralha', artigo: 'um canhão de muralha', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  torretaEmDomo: { rotulo: 'Torreta em domo', artigo: 'uma torreta em domo', tamanho: { largura: 3, altura: 3 }, redonda: false },
  torreaoComCanhao: { rotulo: 'Torreão com canhão', artigo: 'um torreão com canhão', tamanho: { largura: 5, altura: 5 }, redonda: true },
  parapeitoComAmeias: { rotulo: 'Parapeito com ameias', artigo: 'um parapeito com ameias', tamanho: { largura: 4, altura: 1 }, redonda: false },
  lanceDeDegraus: { rotulo: 'Lance de degraus', artigo: 'um lance de degraus', tamanho: { largura: 12, altura: 2 }, redonda: false },
  frontaoDeTemplo: { rotulo: 'Frontão de templo', artigo: 'um frontão de templo', tamanho: { largura: 8, altura: 3 }, redonda: false },
  predioDeJanelas: { rotulo: 'Prédio de janelinhas', artigo: 'um prédio de janelinhas', tamanho: { largura: 5, altura: 6 }, redonda: false },
  estufaDeVidro: { rotulo: 'Estufa de vidro', artigo: 'uma estufa de vidro', tamanho: { largura: 6, altura: 4 }, redonda: false },
  // A leva de 15/12/2026. As máquinas de 1 a 8 casas (a roda de empurrar é a maior), os canhões de 2 a 8, as bússolas de
  // mesa menores que uma casa, o mastro, o relógio e o sobrado de 4 a 6, e o tanque de 2.
  bombaDePistao: { rotulo: 'Bomba de pistão', artigo: 'uma bomba de pistão', tamanho: { largura: 3, altura: 2 }, redonda: false },
  cadinhoDeFundicao: { rotulo: 'Cadinho de fundição', artigo: 'um cadinho de fundição', tamanho: { largura: 2, altura: 2 }, redonda: false },
  colunaDeDescarga: { rotulo: 'Coluna de descarga', artigo: 'uma coluna de descarga', tamanho: { largura: 2, altura: 2 }, redonda: false },
  cubaDeComposto: { rotulo: 'Cuba de composto', artigo: 'uma cuba de composto', tamanho: { largura: 4, altura: 4 }, redonda: true },
  destiladorIndustrial: { rotulo: 'Destilador industrial', artigo: 'um destilador industrial', tamanho: { largura: 3, altura: 2 }, redonda: false },
  dinamoGigante: { rotulo: 'Dínamo gigante', artigo: 'um dínamo gigante', tamanho: { largura: 6, altura: 4 }, redonda: false },
  escadaDeMarinheiro: { rotulo: 'Escada de marinheiro', artigo: 'uma escada de marinheiro', tamanho: { largura: 1, altura: 3 }, redonda: false },
  quadroDeDisjuntores: { rotulo: 'Quadro de disjuntores', artigo: 'um quadro de disjuntores', tamanho: { largura: 2, altura: 0.75 }, redonda: false },
  rodaDeEmpurrar: { rotulo: 'Roda de empurrar', artigo: 'uma roda de empurrar', tamanho: { largura: 8, altura: 8 }, redonda: true },
  ventiladorGigante: { rotulo: 'Ventilador gigante', artigo: 'um ventilador gigante', tamanho: { largura: 6, altura: 6 }, redonda: false },
  canhaoAntiaereo: { rotulo: 'Canhão antiaéreo', artigo: 'um canhão antiaéreo', tamanho: { largura: 2, altura: 2 }, redonda: false },
  canhaoDeJato: { rotulo: 'Canhão de jato', artigo: 'um canhão de jato', tamanho: { largura: 3, altura: 1.5 }, redonda: false },
  canhaoLongo: { rotulo: 'Canhão longo', artigo: 'um canhão longo', tamanho: { largura: 8, altura: 1 }, redonda: false },
  canhaoOrgao: { rotulo: 'Canhão órgão', artigo: 'um canhão órgão', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  cupulaBlindada: { rotulo: 'Cúpula blindada', artigo: 'uma cúpula blindada', tamanho: { largura: 6, altura: 6 }, redonda: true },
  morteiroDeCerco: { rotulo: 'Morteiro de cerco', artigo: 'um morteiro de cerco', tamanho: { largura: 2, altura: 2 }, redonda: false },
  prateleiraDeCanos: { rotulo: 'Prateleira de canos de canhão', artigo: 'uma prateleira de canos de canhão', tamanho: { largura: 4, altura: 3 }, redonda: false },
  bussolaDeAmpulheta: { rotulo: 'Bússola de ampulheta', artigo: 'uma bússola de ampulheta', tamanho: { largura: 0.6, altura: 0.8 }, redonda: false },
  bussolaDeEsfera: { rotulo: 'Bússola de esfera', artigo: 'uma bússola de esfera', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true },
  bussolaDePedestal: { rotulo: 'Bússola de pedestal', artigo: 'uma bússola de pedestal', tamanho: { largura: 3, altura: 3 }, redonda: true },
  estanteDeBussolas: { rotulo: 'Estante de bússolas', artigo: 'uma estante de bússolas', tamanho: { largura: 3, altura: 0.8 }, redonda: false },
  mesaDeCalibragem: { rotulo: 'Mesa de calibragem', artigo: 'uma mesa de calibragem', tamanho: { largura: 2, altura: 1.5 }, redonda: false },
  mastroDeSinais: { rotulo: 'Mastro de sinais', artigo: 'um mastro de sinais', tamanho: { largura: 4, altura: 4 }, redonda: false },
  relogioEmblema: { rotulo: 'Relógio de fachada', artigo: 'um relógio de fachada', tamanho: { largura: 6, altura: 5 }, redonda: false },
  sobradoDeArdosia: { rotulo: 'Sobrado de telhado de ardósia', artigo: 'um sobrado de telhado de ardósia', tamanho: { largura: 5, altura: 4 }, redonda: false },
  tanqueDeVidro: { rotulo: 'Tanque de vidro', artigo: 'um tanque de vidro', tamanho: { largura: 2, altura: 2 }, redonda: true },
  // Os móveis de imagem (20/12/2026, `moveisDeImagem.ts`): a pegada é a do `.json` do estúdio; a lareira central é 2 x 2.
  prateleiraDeGarrafas: { rotulo: 'Prateleira de garrafas', artigo: 'uma prateleira de garrafas', tamanho: { largura: 3, altura: 0.5 }, redonda: false },
  bancoDeEncosto: { rotulo: 'Banco de encosto alto', artigo: 'um banco de encosto alto', tamanho: { largura: 2, altura: 0.5 }, redonda: false },
  barrilNoCavalete: { rotulo: 'Barril no cavalete', artigo: 'um barril no cavalete', tamanho: { largura: 1.2, altura: 0.8 }, redonda: false },
  lareiraDeCoifa: { rotulo: 'Lareira de coifa', artigo: 'uma lareira de coifa', tamanho: { largura: 3, altura: 1.2 }, redonda: false },
  lareiraCentral: { rotulo: 'Lareira central', artigo: 'uma lareira central', tamanho: { largura: 2, altura: 2 }, redonda: true },
  mesaRedondaDeSeis: { rotulo: 'Mesa redonda de seis', artigo: 'uma mesa redonda de seis', tamanho: { largura: 2, altura: 2 }, redonda: true },
  ...porMovelDasSalas(({ rotulo, artigo, tamanho, redonda }) => ({ rotulo, artigo, tamanho, redonda })),
  ...porMovelDaArteNova(({ rotulo, artigo, tamanho, redonda }) => ({ rotulo, artigo, tamanho, redonda })),
}

/** Um valor por peça nova, lido da ficha (o nome, o artigo, o tamanho), para juntar às tabelas de `lib/mobilia.ts`. */
export function porPecaNova<T>(valor: (ficha: FichaDaPecaNova) => T): Readonly<Record<PecaNova, T>> {
  const f = FICHAS_DAS_PECAS_NOVAS
  return {
    mesaQuadrada: valor(f.mesaQuadrada),
    mesaRedonda: valor(f.mesaRedonda),
    lapide: valor(f.lapide),
    vaso: valor(f.vaso),
    lampiao: valor(f.lampiao),
    quadroDeAvisos: valor(f.quadroDeAvisos),
    poco: valor(f.poco),
    barraca: valor(f.barraca),
    carroca: valor(f.carroca),
    sebe: valor(f.sebe),
    jardineira: valor(f.jardineira),
    arcoDoPortao: valor(f.arcoDoPortao),
    placaDeSeta: valor(f.placaDeSeta),
    tapeteLongo: valor(f.tapeteLongo),
    fogo: valor(f.fogo),
    fogao: valor(f.fogao),
    geladeira: valor(f.geladeira),
    pia: valor(f.pia),
    balcao: valor(f.balcao),
    pratos: valor(f.pratos),
    privada: valor(f.privada),
    sofa: valor(f.sofa),
    poltrona: valor(f.poltrona),
    lareira: valor(f.lareira),
    fornalha: valor(f.fornalha),
    bigorna: valor(f.bigorna),
    balde: valor(f.balde),
    troncos: valor(f.troncos),
    feno: valor(f.feno),
    chafariz: valor(f.chafariz),
    cataVento: valor(f.cataVento),
    moinho: valor(f.moinho),
    cataVentoBrinquedo: valor(f.cataVentoBrinquedo),
    ponte: valor(f.ponte),
    cova: valor(f.cova),
    caixao: valor(f.caixao),
    caixaoAberto: valor(f.caixaoAberto),
    destrocosDeMadeira: valor(f.destrocosDeMadeira),
    sucataChapas: valor(f.sucataChapas),
    sucataEngrenagens: valor(f.sucataEngrenagens),
    sucataTambores: valor(f.sucataTambores),
    campinho: valor(f.campinho),
    bonecoDeTreino: valor(f.bonecoDeTreino),
    pilar: valor(f.pilar),
    altar: valor(f.altar),
    estanteDeLivros: valor(f.estanteDeLivros),
    sacosDeGrao: valor(f.sacosDeGrao),
    bancoDePraca: valor(f.bancoDePraca),
    escombrosDePedra: valor(f.escombrosDePedra),
    canhao: valor(f.canhao),
    guardaRoupa: valor(f.guardaRoupa),
    caldeirao: valor(f.caldeirao),
    fornoDePao: valor(f.fornoDePao),
    prateleiraDeDeposito: valor(f.prateleiraDeDeposito),
    estatua: valor(f.estatua),
    pedrasERochas: valor(f.pedrasERochas),
    mausoleu: valor(f.mausoleu),
    alvoDeArcoEFlecha: valor(f.alvoDeArcoEFlecha),
    bancaDeFrutas: valor(f.bancaDeFrutas),
    toldoListrado: valor(f.toldoListrado),
    bancadaDeFerramentas: valor(f.bancadaDeFerramentas),
    pedraDeAmolar: valor(f.pedraDeAmolar),
    suporteDeArmas: valor(f.suporteDeArmas),
    espantalho: valor(f.espantalho),
    cocho: valor(f.cocho),
    ossos: valor(f.ossos),
    antenaParabolica: valor(f.antenaParabolica),
    escrivaninha: valor(f.escrivaninha),
    criadoMudo: valor(f.criadoMudo),
    camaDeCasal: valor(f.camaDeCasal),
    berco: valor(f.berco),
    banqueta: valor(f.banqueta),
    biombo: valor(f.biombo),
    piano: valor(f.piano),
    candelabroDeChao: valor(f.candelabroDeChao),
    banheira: valor(f.banheira),
    tinaDeMadeira: valor(f.tinaDeMadeira),
    lavatorioComJarro: valor(f.lavatorioComJarro),
    prateleiraDePotes: valor(f.prateleiraDePotes),
    mesaDeCorte: valor(f.mesaDeCorte),
    ganchoComCarne: valor(f.ganchoComCarne),
    pilhaDeCaixas: valor(f.pilhaDeCaixas),
    barrisDeitados: valor(f.barrisDeitados),
    tonelDeAdega: valor(f.tonelDeAdega),
    anforasDeBarro: valor(f.anforasDeBarro),
    cestoDeVime: valor(f.cestoDeVime),
    cofre: valor(f.cofre),
    varalDeRoupa: valor(f.varalDeRoupa),
    horta: valor(f.horta),
    canteiroDeFlores: valor(f.canteiroDeFlores),
    muroBaixoDePedra: valor(f.muroBaixoDePedra),
    tocoDeArvore: valor(f.tocoDeArvore),
    carrinhoDeMao: valor(f.carrinhoDeMao),
    placaDeLoja: valor(f.placaDeLoja),
    cruzDeMadeira: valor(f.cruzDeMadeira),
    anjoDePedra: valor(f.anjoDePedra),
    cercaDeFerro: valor(f.cercaDeFerro),
    paCravada: valor(f.paCravada),
    velasEOferendas: valor(f.velasEOferendas),
    arvoreSeca: valor(f.arvoreSeca),
    balancaDeMercador: valor(f.balancaDeMercador),
    tendaDeAdivinha: valor(f.tendaDeAdivinha),
    gaiolaComAves: valor(f.gaiolaComAves),
    rolosDeTecido: valor(f.rolosDeTecido),
    palcoDeBardo: valor(f.palcoDeBardo),
    barrilDePeixe: valor(f.barrilDePeixe),
    fole: valor(f.fole),
    manequimComArmadura: valor(f.manequimComArmadura),
    pilhaDeLingotes: valor(f.pilhaDeLingotes),
    serra: valor(f.serra),
    galinheiro: valor(f.galinheiro),
    colmeia: valor(f.colmeia),
    arado: valor(f.arado),
    tocoComMachado: valor(f.tocoComMachado),
    plantacaoEmFileiras: valor(f.plantacaoEmFileiras),
    carrocaQuebrada: valor(f.carrocaQuebrada),
    barrilQuebrado: valor(f.barrilQuebrado),
    caixaQuebrada: valor(f.caixaQuebrada),
    vigaCaida: valor(f.vigaCaida),
    armaduraEnferrujada: valor(f.armaduraEnferrujada),
    mesaDeJogo: valor(f.mesaDeJogo),
    ringueDeLuta: valor(f.ringueDeLuta),
    balanco: valor(f.balanco),
    mesaDeSinuca: valor(f.mesaDeSinuca),
    ancora: valor(f.ancora),
    cordasEnroladas: valor(f.cordasEnroladas),
    timao: valor(f.timao),
    bote: valor(f.bote),
    redeDePesca: valor(f.redeDePesca),
    pier: valor(f.pier),
    caixoteDePeixe: valor(f.caixoteDePeixe),
    armaduraDespedacada: valor(f.armaduraDespedacada),
    armadura: valor(f.armadura),
    braseiro: valor(f.braseiro),
    celaComGrade: valor(f.celaComGrade),
    corrente: valor(f.corrente),
    armadilhaDeEspinhos: valor(f.armadilhaDeEspinhos),
    circuloMagico: valor(f.circuloMagico),
    blocoDeInscricoesAzul: valor(f.blocoDeInscricoesAzul),
    blocoDeInscricoesVermelho: valor(f.blocoDeInscricoesVermelho),
    blocoDeInscricoesDourado: valor(f.blocoDeInscricoesDourado),
    potroDeTortura: valor(f.potroDeTortura),
    damaDeFerro: valor(f.damaDeFerro),
    troncoDePrisioneiro: valor(f.troncoDePrisioneiro),
    gaiolaSuspensa: valor(f.gaiolaSuspensa),
    cadeiraDeInterrogatorio: valor(f.cadeiraDeInterrogatorio),
    mesaDeInstrumentos: valor(f.mesaDeInstrumentos),
    sangueNoChao: valor(f.sangueNoChao),
    estanteDePocoes: valor(f.estanteDePocoes),
    bolaDeCristal: valor(f.bolaDeCristal),
    pedestalComLivro: valor(f.pedestalComLivro),
    barraDeOuro: valor(f.barraDeOuro),
    monteDeOuro: valor(f.monteDeOuro),
    moedaDeOuro: valor(f.moedaDeOuro),
    monteDeMoedasDeOuro: valor(f.monteDeMoedasDeOuro),
    diamante: valor(f.diamante),
    monteDeDiamantes: valor(f.monteDeDiamantes),
    joia: valor(f.joia),
    monteDeJoias: valor(f.monteDeJoias),
    teiaDeAranha: valor(f.teiaDeAranha),
    tochaDeParede: valor(f.tochaDeParede),
    tochaDePe: valor(f.tochaDePe),
    cranio: valor(f.cranio),
    tenda: valor(f.tenda),
    torreDePedra: valor(f.torreDePedra),
    torreDeVigia: valor(f.torreDeVigia),
    tronoReal: valor(f.tronoReal),
    camaDeDossel: valor(f.camaDeDossel),
    estandarteDePe: valor(f.estandarteDePe),
    tapecariaDeParede: valor(f.tapecariaDeParede),
    lustreDeVelas: valor(f.lustreDeVelas),
    panoplia: valor(f.panoplia),
    mesaDeBanquete: valor(f.mesaDeBanquete),
    bancosDeCapela: valor(f.bancosDeCapela),
    mesaDeGuerra: valor(f.mesaDeGuerra),
    poleiroDeFalcao: valor(f.poleiroDeFalcao),
    aljavasEFlechas: valor(f.aljavasEFlechas),
    catapulta: valor(f.catapulta),
    balista: valor(f.balista),
    arieteComTeto: valor(f.arieteComTeto),
    escadaDeCerco: valor(f.escadaDeCerco),
    cavaloDeFrisa: valor(f.cavaloDeFrisa),
    pilhaDeBalasDeCanhao: valor(f.pilhaDeBalasDeCanhao),
    tachoDeOleoQuente: valor(f.tachoDeOleoQuente),
    sacosDeAreia: valor(f.sacosDeAreia),
    caixasDeMunicao: valor(f.caixasDeMunicao),
    ouricoAntitanque: valor(f.ouricoAntitanque),
    arameFarpado: valor(f.arameFarpado),
    barreiraDeConcreto: valor(f.barreiraDeConcreto),
    cancelaListrada: valor(f.cancelaListrada),
    beliche: valor(f.beliche),
    armarioDeFerro: valor(f.armarioDeFerro),
    radioDeCampanha: valor(f.radioDeCampanha),
    holofote: valor(f.holofote),
    redeDeCamuflagem: valor(f.redeDeCamuflagem),
    metralhadoraNoTripe: valor(f.metralhadoraNoTripe),
    paletesDeMadeira: valor(f.paletesDeMadeira),
    gerador: valor(f.gerador),
    mastroComBandeira: valor(f.mastroComBandeira),
    caracolTelefone: valor(f.caracolTelefone),
    caracolTelefoneCamera: valor(f.caracolTelefoneCamera),
    caracolTelefoneDourado: valor(f.caracolTelefoneDourado),
    cartazDeProcurado: valor(f.cartazDeProcurado),
    frutaDeEspirais: valor(f.frutaDeEspirais),
    bandeiraPirata: valor(f.bandeiraPirata),
    mesaDeNavegacao: valor(f.mesaDeNavegacao),
    laranjeiraEmCanteiro: valor(f.laranjeiraEmCanteiro),
    pratoDeCarne: valor(f.pratoDeCarne),
    pranchaDoNavio: valor(f.pranchaDoNavio),
    esqueletoDePeixe: valor(f.esqueletoDePeixe),
    navioNaGarrafa: valor(f.navioNaGarrafa),
    conchaMagica: valor(f.conchaMagica),
    lanternaDePedra: valor(f.lanternaDePedra),
    balcaoDeTaverna: valor(f.balcaoDeTaverna),
    alvoDeDardos: valor(f.alvoDeDardos),
    mesaDeQuedaDeBraco: valor(f.mesaDeQuedaDeBraco),
    varalDeBandeirinhas: valor(f.varalDeBandeirinhas),
    varalDeLanternas: valor(f.varalDeLanternas),
    mastroDeFitas: valor(f.mastroDeFitas),
    caixaDeFogosDeArtificio: valor(f.caixaDeFogosDeArtificio),
    barracaDeJogosDaFeira: valor(f.barracaDeJogosDaFeira),
    barracaDeEspetinho: valor(f.barracaDeEspetinho),
    churrasqueira: valor(f.churrasqueira),
    harpa: valor(f.harpa),
    tambores: valor(f.tambores),
    redeDeDormir: valor(f.redeDeDormir),
    guardaSolComEspreguicadeira: valor(f.guardaSolComEspreguicadeira),
    toalhaDePiquenique: valor(f.toalhaDePiquenique),
    xadrezDeJardim: valor(f.xadrezDeJardim),
    bolicheDeGrama: valor(f.bolicheDeGrama),
    gangorra: valor(f.gangorra),
    escorregador: valor(f.escorregador),
    aquario: valor(f.aquario),
    ofuro: valor(f.ofuro),
    telescopio: valor(f.telescopio),
    globoTerrestre: valor(f.globoTerrestre),
    pebolim: valor(f.pebolim),
    arquibancadaDeTorneio: valor(f.arquibancadaDeTorneio),
    licaDeJusta: valor(f.licaDeJusta),
    posteDeAmarrarCavalos: valor(f.posteDeAmarrarCavalos),
    bueiro: valor(f.bueiro),
    relogioDeSol: valor(f.relogioDeSol),
    sinoNoSuporte: valor(f.sinoNoSuporte),
    tearDePedal: valor(f.tearDePedal),
    rocaDeFiar: valor(f.rocaDeFiar),
    lagarDeUva: valor(f.lagarDeUva),
    moDePedra: valor(f.moDePedra),
    liteira: valor(f.liteira),
    ponteLevadica: valor(f.ponteLevadica),
    portaoComGradeLevadica: valor(f.portaoComGradeLevadica),
    torreDeCerco: valor(f.torreDeCerco),
    estatuaEquestre: valor(f.estatuaEquestre),
    obelisco: valor(f.obelisco),
    forcaComCadafalso: valor(f.forcaComCadafalso),
    torreDoSino: valor(f.torreDoSino),
    guarita: valor(f.guarita),
    bunkerDeConcreto: valor(f.bunkerDeConcreto),
    conteiner: valor(f.conteiner),
    tendaMilitar: valor(f.tendaMilitar),
    caixaDAguaElevada: valor(f.caixaDAguaElevada),
    torreDeRadio: valor(f.torreDeRadio),
    tanqueDeCombustivel: valor(f.tanqueDeCombustivel),
    farol: valor(f.farol),
    coreto: valor(f.coreto),
    guindasteDePorto: valor(f.guindasteDePorto),
    posteComRelogio: valor(f.posteComRelogio),
    quiosque: valor(f.quiosque),
    rodaDagua: valor(f.rodaDagua),
    pombal: valor(f.pombal),
    baiaDeCavalo: valor(f.baiaDeCavalo),
    siloDeGraos: valor(f.siloDeGraos),
    chiqueiroCercado: valor(f.chiqueiroCercado),
    carrossel: valor(f.carrossel),
    tendaDeCirco: valor(f.tendaDeCirco),
    rodaGigante: valor(f.rodaGigante),
    casaNaArvore: valor(f.casaNaArvore),
    pergolaComTrepadeira: valor(f.pergolaComTrepadeira),
    portalTorii: valor(f.portalTorii),
    muroDeFogo: valor(f.muroDeFogo),
    vasoSanitarioModerno: valor(f.vasoSanitarioModerno),
    bide: valor(f.bide),
    boxDeChuveiro: valor(f.boxDeChuveiro),
    banheiraModerna: valor(f.banheiraModerna),
    gabineteDeBanheiro: valor(f.gabineteDeBanheiro),
    armarioDeBanheiro: valor(f.armarioDeBanheiro),
    toalheiro: valor(f.toalheiro),
    cestoDeRoupa: valor(f.cestoDeRoupa),
    prateleiraDeFrascos: valor(f.prateleiraDeFrascos),
    lixeiraDePedal: valor(f.lixeiraDePedal),
    tapeteDeBanheiro: valor(f.tapeteDeBanheiro),
    portaPapel: valor(f.portaPapel),
    mesaDeAutopsia: valor(f.mesaDeAutopsia),
    macaComLencol: valor(f.macaComLencol),
    camaraFrigorifica: valor(f.camaraFrigorifica),
    esterilizador: valor(f.esterilizador),
    luminariaArticulada: valor(f.luminariaArticulada),
    bandejaDeInstrumentos: valor(f.bandejaDeInstrumentos),
    mesaDeLaboratorio: valor(f.mesaDeLaboratorio),
    panelasEBacias: valor(f.panelasEBacias),
    cadeiraGiratoria: valor(f.cadeiraGiratoria),
    maquinaDeEscrever: valor(f.maquinaDeEscrever),
    elevadorAntigo: valor(f.elevadorAntigo),
    alcapao: valor(f.alcapao),
    deckDeMadeira: valor(f.deckDeMadeira),
    colunaQuebrada: valor(f.colunaQuebrada),
    altarRedondo: valor(f.altarRedondo),
    lajeDeSacrificio: valor(f.lajeDeSacrificio),
    tumuloDePedra: valor(f.tumuloDePedra),
    carroAntigo: valor(f.carroAntigo),
    prateleiraDeToalhas: valor(f.prateleiraDeToalhas),
    cadeiraDeEspaldarAlto: valor(f.cadeiraDeEspaldarAlto),
    centroDeMesa: valor(f.centroDeMesa),
    lapideTorta: valor(f.lapideTorta),
    torreDoDragao: valor(f.torreDoDragao),
    montanhaPequena: valor(f.montanhaPequena),
    montanhaMedia: valor(f.montanhaMedia),
    montanhaGrande: valor(f.montanhaGrande),
    estatuaDeCavalo: valor(f.estatuaDeCavalo),
    estatuaDeCavaloSemPedestal: valor(f.estatuaDeCavaloSemPedestal),
    cadeiraDeFerro: valor(f.cadeiraDeFerro),
    mesaDeFerro: valor(f.mesaDeFerro),
    catreDeFerro: valor(f.catreDeFerro),
    esteiraDePalha: valor(f.esteiraDePalha),
    baldeDeDejetos: valor(f.baldeDeDejetos),
    grilhoesDeParede: valor(f.grilhoesDeParede),
    bolaDeFerroComCorrente: valor(f.bolaDeFerroComCorrente),
    latrinaDeCela: valor(f.latrinaDeCela),
    bancoDePedra: valor(f.bancoDePedra),
    mesaDoCarcereiro: valor(f.mesaDoCarcereiro),
    quadroDeChaves: valor(f.quadroDeChaves),
    jaulaDeChao: valor(f.jaulaDeChao),
    raloDeMasmorra: valor(f.raloDeMasmorra),
    bauDeFerro: valor(f.bauDeFerro),
    tabuaDePregos: valor(f.tabuaDePregos),
    cepoDoCarrasco: valor(f.cepoDoCarrasco),
    posteDeAcoite: valor(f.posteDeAcoite),
    gradeDeCorredor: valor(f.gradeDeCorredor),
    corpoAmortalhado: valor(f.corpoAmortalhado),
    pranchaDeTortura: valor(f.pranchaDeTortura),
    braseiroComFerros: valor(f.braseiroComFerros),
    fossoDeBrasas: valor(f.fossoDeBrasas),
    rodaDeTortura: valor(f.rodaDeTortura),
    guilhotina: valor(f.guilhotina),
    pertencesConfiscados: valor(f.pertencesConfiscados),
    guinchoDeCorrente: valor(f.guinchoDeCorrente),
    fossoDoSalao: valor(f.fossoDoSalao),
    pilarComBraseiro: valor(f.pilarComBraseiro),
    lanternaGradeada: valor(f.lanternaGradeada),
    globoDeLuzRubra: valor(f.globoDeLuzRubra),
    seloDeOrbitas: valor(f.seloDeOrbitas),
    plataformaDeRitual: valor(f.plataformaDeRitual),
    gargula: valor(f.gargula),
    estatuaDeBesta: valor(f.estatuaDeBesta),
    estatuaEncapuzada: valor(f.estatuaEncapuzada),
    ponteDeCorrente: valor(f.ponteDeCorrente),
    sarcofagoEntreaberto: valor(f.sarcofagoEntreaberto),
    sarcofagoDeBronze: valor(f.sarcofagoDeBronze),
    caixaoDeFerro: valor(f.caixaoDeFerro),
    lajeTumular: valor(f.lajeTumular),
    nichoFunerario: valor(f.nichoFunerario),
    colunaLisa: valor(f.colunaLisa),
    pilastraQuadrada: valor(f.pilastraQuadrada),
    urnaFuneraria: valor(f.urnaFuneraria),
    columbario: valor(f.columbario),
    estradoEmMeiaLua: valor(f.estradoEmMeiaLua),
    sarcofagoDeCristais: valor(f.sarcofagoDeCristais),
    relicarioDeCristal: valor(f.relicarioDeCristal),
    lajeTumularAcesa: valor(f.lajeTumularAcesa),
    pedestalComCristal: valor(f.pedestalComCristal),
    arandelaDeCristal: valor(f.arandelaDeCristal),
    braseiroDeChamaFria: valor(f.braseiroDeChamaFria),
    ossario: valor(f.ossario),
    arcossolio: valor(f.arcossolio),
    seloDeCristal: valor(f.seloDeCristal),
    ponteDePedraQuebrada: valor(f.ponteDePedraQuebrada),
    ponteDeTabuasQuebrada: valor(f.ponteDeTabuasQuebrada),
    calcadaSobreAgua: valor(f.calcadaSobreAgua),
    muroEmRuina: valor(f.muroEmRuina),
    pedestalEntalhado: valor(f.pedestalEntalhado),
    colunaComGlifos: valor(f.colunaComGlifos),
    estelaMaia: valor(f.estelaMaia),
    cabanaDeLajes: valor(f.cabanaDeLajes),
    tanqueComBorda: valor(f.tanqueComBorda),
    piramideEmDegraus: valor(f.piramideEmDegraus),
    topoDoTemplo: valor(f.topoDoTemplo),
    cabecaColossal: valor(f.cabecaColossal),
    idoloDourado: valor(f.idoloDourado),
    cascataEmDegraus: valor(f.cascataEmDegraus),
    ponteSobrePilares: valor(f.ponteSobrePilares),
    catreDesarrumado: valor(f.catreDesarrumado),
    camaDeCaixotes: valor(f.camaDeCaixotes),
    mesaDeCaixote: valor(f.mesaDeCaixote),
    cadeiraRemendada: valor(f.cadeiraRemendada),
    bancoCorrido: valor(f.bancoCorrido),
    cortinaDePassagem: valor(f.cortinaDePassagem),
    trouxaDeRoupa: valor(f.trouxaDeRoupa),
    passarelaDeTabuas: valor(f.passarelaDeTabuas),
    vasoComPiaDeAco: valor(f.vasoComPiaDeAco),
    mesinhaDeCela: valor(f.mesinhaDeCela),
    mesaDePatio: valor(f.mesaDePatio),
    chuveiroColetivo: valor(f.chuveiroColetivo),
    armarioDeVestiario: valor(f.armarioDeVestiario),
    cadeiraDePlastico: valor(f.cadeiraDePlastico),
    maquinaDeLavar: valor(f.maquinaDeLavar),
    leitoHospitalar: valor(f.leitoHospitalar),
    mesaComComputador: valor(f.mesaComComputador),
    cercaDeAlambrado: valor(f.cercaDeAlambrado),
    arquibancadaDePedra: valor(f.arquibancadaDePedra),
    fossoDeArena: valor(f.fossoDeArena),
    balaustradaDeCamarote: valor(f.balaustradaDeCamarote),
    pocoDeSangue: valor(f.pocoDeSangue),
    velaNoPires: valor(f.velaNoPires),
    salamandra: valor(f.salamandra),
    monteDeEntulho: valor(f.monteDeEntulho),
    camaDeTrapos: valor(f.camaDeTrapos),
    placaDePressao: valor(f.placaDePressao),
    escadaDeMao: valor(f.escadaDeMao),
    correntePendurada: valor(f.correntePendurada),
    portaoDeJaula: valor(f.portaoDeJaula),
    laminaPendular: valor(f.laminaPendular),
    pecaDeXadrez: valor(f.pecaDeXadrez),
    carrinhoDeMina: valor(f.carrinhoDeMina),
    trilhoDeMina: valor(f.trilhoDeMina),
    escoraDeMina: valor(f.escoraDeMina),
    pilhaDeMinerio: valor(f.pilhaDeMinerio),
    cano: valor(f.cano),
    saidaDeEsgoto: valor(f.saidaDeEsgoto),
    comporta: valor(f.comporta),
    fonteDeParede: valor(f.fonteDeParede),
    rodaDeCarroca: valor(f.rodaDeCarroca),
    bancoDeTronco: valor(f.bancoDeTronco),
    casinhaDeCachorro: valor(f.casinhaDeCachorro),
    bonecoDeNeve: valor(f.bonecoDeNeve),
    iglu: valor(f.iglu),
    treno: valor(f.treno),
    portalMagico: valor(f.portalMagico),
    respiradouroVulcanico: valor(f.respiradouroVulcanico),
    estacaComCranio: valor(f.estacaComCranio),
    pilarDeOssos: valor(f.pilarDeOssos),
    engrenagem: valor(f.engrenagem),
    relogioDePe: valor(f.relogioDePe),
    caldeiraAVapor: valor(f.caldeiraAVapor),
    automato: valor(f.automato),
    mostradorDeRelogio: valor(f.mostradorDeRelogio),
    esferaArmilar: valor(f.esferaArmilar),
    painelDeValvulas: valor(f.painelDeValvulas),
    posteDeLuzModerno: valor(f.posteDeLuzModerno),
    semaforo: valor(f.semaforo),
    hidrante: valor(f.hidrante),
    placaDeTransito: valor(f.placaDeTransito),
    lixeiraDeRua: valor(f.lixeiraDeRua),
    carroModerno: valor(f.carroModerno),
    coneDeTransito: valor(f.coneDeTransito),
    pontoDeOnibus: valor(f.pontoDeOnibus),
    esfinge: valor(f.esfinge),
    colunaEgipcia: valor(f.colunaEgipcia),
    barracaDeEspeciarias: valor(f.barracaDeEspeciarias),
    ossadaGigante: valor(f.ossadaGigante),
    pintura: valor(f.pintura),
    alavancaDeParede: valor(f.alavancaDeParede),
    alavancaDeChao: valor(f.alavancaDeChao),
    painelDeAlavancas: valor(f.painelDeAlavancas),
    manivelaDeValvula: valor(f.manivelaDeValvula),
    fungosPequenos: valor(f.fungosPequenos),
    fungosMedios: valor(f.fungosMedios),
    fungosGrandes: valor(f.fungosGrandes),
    degrausParaOCanal: valor(f.degrausParaOCanal),
    cisterna: valor(f.cisterna),
    tubulao: valor(f.tubulao),
    tubulaoVertical: valor(f.tubulaoVertical),
    feixeDeCanos: valor(f.feixeDeCanos),
    chamineIndustrial: valor(f.chamineIndustrial),
    caldeiraColossal: valor(f.caldeiraColossal),
    tamborQuimico: valor(f.tamborQuimico),
    vigaTrelicada: valor(f.vigaTrelicada),
    guardaCorpoDeAco: valor(f.guardaCorpoDeAco),
    respiroBlindado: valor(f.respiroBlindado),
    guindasteDeTorre: valor(f.guindasteDeTorre),
    canhaoColossal: valor(f.canhaoColossal),
    canhaoColossalDeFrente: valor(f.canhaoColossalDeFrente),
    canhaoDeCasamata: valor(f.canhaoDeCasamata),
    canhaoDeMuralha: valor(f.canhaoDeMuralha),
    torretaEmDomo: valor(f.torretaEmDomo),
    torreaoComCanhao: valor(f.torreaoComCanhao),
    parapeitoComAmeias: valor(f.parapeitoComAmeias),
    lanceDeDegraus: valor(f.lanceDeDegraus),
    frontaoDeTemplo: valor(f.frontaoDeTemplo),
    predioDeJanelas: valor(f.predioDeJanelas),
    estufaDeVidro: valor(f.estufaDeVidro),
    bombaDePistao: valor(f.bombaDePistao),
    cadinhoDeFundicao: valor(f.cadinhoDeFundicao),
    colunaDeDescarga: valor(f.colunaDeDescarga),
    cubaDeComposto: valor(f.cubaDeComposto),
    destiladorIndustrial: valor(f.destiladorIndustrial),
    dinamoGigante: valor(f.dinamoGigante),
    escadaDeMarinheiro: valor(f.escadaDeMarinheiro),
    quadroDeDisjuntores: valor(f.quadroDeDisjuntores),
    rodaDeEmpurrar: valor(f.rodaDeEmpurrar),
    ventiladorGigante: valor(f.ventiladorGigante),
    canhaoAntiaereo: valor(f.canhaoAntiaereo),
    canhaoDeJato: valor(f.canhaoDeJato),
    canhaoLongo: valor(f.canhaoLongo),
    canhaoOrgao: valor(f.canhaoOrgao),
    cupulaBlindada: valor(f.cupulaBlindada),
    morteiroDeCerco: valor(f.morteiroDeCerco),
    prateleiraDeCanos: valor(f.prateleiraDeCanos),
    bussolaDeAmpulheta: valor(f.bussolaDeAmpulheta),
    bussolaDeEsfera: valor(f.bussolaDeEsfera),
    bussolaDePedestal: valor(f.bussolaDePedestal),
    estanteDeBussolas: valor(f.estanteDeBussolas),
    mesaDeCalibragem: valor(f.mesaDeCalibragem),
    mastroDeSinais: valor(f.mastroDeSinais),
    relogioEmblema: valor(f.relogioEmblema),
    sobradoDeArdosia: valor(f.sobradoDeArdosia),
    tanqueDeVidro: valor(f.tanqueDeVidro),
    // Os móveis de imagem: a taverna, lote 1, e as 8 salas (a ficha delas é a de `doMovelDeImagem/`).
    prateleiraDeGarrafas: valor(f.prateleiraDeGarrafas), bancoDeEncosto: valor(f.bancoDeEncosto), barrilNoCavalete: valor(f.barrilNoCavalete),
    lareiraDeCoifa: valor(f.lareiraDeCoifa), lareiraCentral: valor(f.lareiraCentral), mesaRedondaDeSeis: valor(f.mesaRedondaDeSeis),
    ...porMovelDasSalas((m) => valor(m)),
    ...porMovelDaArteNova((m) => valor(m)),
  }
}

/** Pegada de LADO em casas: a barraca de lado é o perfil do toldo sobre o balcão; a carroça, a roda e a caixa. */
export const TAMANHO_DE_LADO_DAS_PECAS_NOVAS: Readonly<Record<PecaNovaComVista, Casas>> = {
  barraca: { largura: 2, altura: 2 },
  carroca: { largura: 2, altura: 1.25 },
}

export const PECAS_NOVAS_COM_VISTA: readonly PecaNovaComVista[] = ['barraca', 'carroca']

/**
 * As peças novas PRONTAS: desenho com textura feito e medido. Só elas entram
 * na setinha e no seletor de tipo; a que não está aqui ainda abre de um
 * arquivo (o tipo existe), mas o painel não a oferece. As 9 do lote 1 passaram
 * nos testes de pixel (`moveisMt4.test.ts`) e na semente do app com a
 * varredura das 1000 (`pixi/rasterDosMoveis.sementesMt4.test.ts`); as 5 do
 * lote 2, em `moveisMt5.test.ts` e `pixi/rasterDosMoveis.sementesMt5.test.ts`.
 */
export const PECAS_NOVAS_PRONTAS: readonly PecaNova[] = [
  // O chafariz (02/11/2026) entra logo depois do poço: no seletor de tipo, a água da praça fica junta.
  // A ponte (03/11/2026) logo depois do chafariz: o caminho por cima da água.
  // A cova e os caixões (07/11/2026) logo depois da lápide: o cemitério junto.
  'mesaQuadrada', 'mesaRedonda', 'lapide', 'cova', 'caixao', 'caixaoAberto', 'vaso', 'lampiao', 'quadroDeAvisos', 'poco', 'chafariz', 'ponte', 'barraca', 'carroca',
  // O muro de fogo (15/11/2026) logo depois do fogo: os dois fogos soltos juntos.
  'sebe', 'jardineira', 'tapeteLongo', 'arcoDoPortao', 'placaDeSeta', 'fogo', 'muroDeFogo',
  'fogao', 'geladeira', 'pia', 'balcao', 'pratos', 'privada', 'sofa', 'poltrona',
  'lareira', 'fornalha', 'bigorna', 'balde',
  'troncos', 'feno',
  // Os objetos de vento (02/11/2026), sem parente antigo.
  'cataVento', 'moinho', 'cataVentoBrinquedo',
  // Destroços, sucata e o campinho (10/11/2026), sem parente antigo.
  'destrocosDeMadeira', 'sucataChapas', 'sucataEngrenagens', 'sucataTambores', 'campinho',
  // Lotes 1 a 17 dos objetos novos (11 e 12/11/2026), sem parente antigo: fecham o catálogo. A ordem em que o
  // mestre os acha é a dos grupos (`gruposDoObjeto.ts`), não esta.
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
  // Os objetos de 14/11/2026, também sem parente antigo, na ordem da lista do dia.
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
  // O banheiro moderno (15/11/2026), lotes A e B, sem parente antigo: o último bloco do Objeto, antes das construções.
  'vasoSanitarioModerno', 'bide', 'boxDeChuveiro', 'banheiraModerna', 'gabineteDeBanheiro', 'armarioDeBanheiro',
  'toalheiro', 'cestoDeRoupa', 'prateleiraDeFrascos', 'lixeiraDePedal', 'tapeteDeBanheiro', 'portaPapel',
  // As referências (16/11/2026), lotes L1 e L2, depois do banheiro: o novo último bloco do Objeto, antes das construções.
  'mesaDeAutopsia', 'macaComLencol', 'camaraFrigorifica', 'esterilizador', 'luminariaArticulada',
  'bandejaDeInstrumentos', 'mesaDeLaboratorio', 'panelasEBacias', 'cadeiraGiratoria', 'maquinaDeEscrever',
  'elevadorAntigo', 'alcapao', 'deckDeMadeira', 'colunaQuebrada', 'altarRedondo', 'lajeDeSacrificio', 'tumuloDePedra',
  'carroAntigo', 'prateleiraDeToalhas', 'cadeiraDeEspaldarAlto', 'centroDeMesa', 'lapideTorta',
  // Leva E2 de 16/11/2026: a torre do dragão (Castelo) e a montanha em três tamanhos (Natureza e relevo).
  'torreDoDragao', 'montanhaPequena', 'montanhaMedia', 'montanhaGrande',
  // A estátua de cavalo (21/11/2026), com e sem o pedestal, depois da leva E2.
  'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal',
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md). Os objetos e, depois, as construções.
  'cadeiraDeFerro', 'mesaDeFerro', 'catreDeFerro', 'esteiraDePalha', 'baldeDeDejetos', 'grilhoesDeParede',
  'bolaDeFerroComCorrente', 'latrinaDeCela', 'bancoDePedra', 'mesaDoCarcereiro', 'quadroDeChaves', 'jaulaDeChao',
  'raloDeMasmorra', 'bauDeFerro', 'tabuaDePregos', 'cepoDoCarrasco', 'posteDeAcoite', 'gradeDeCorredor',
  'corpoAmortalhado', 'pranchaDeTortura', 'braseiroComFerros', 'rodaDeTortura', 'guilhotina', 'pertencesConfiscados',
  'guinchoDeCorrente', 'pilarComBraseiro', 'lanternaGradeada', 'globoDeLuzRubra', 'seloDeOrbitas', 'sarcofagoEntreaberto',
  'sarcofagoDeBronze', 'caixaoDeFerro', 'lajeTumular', 'nichoFunerario', 'colunaLisa', 'pilastraQuadrada',
  'urnaFuneraria', 'sarcofagoDeCristais', 'relicarioDeCristal', 'lajeTumularAcesa', 'pedestalComCristal', 'arandelaDeCristal',
  'braseiroDeChamaFria', 'ossario', 'seloDeCristal', 'muroEmRuina', 'pedestalEntalhado', 'colunaComGlifos',
  'estelaMaia', 'cabecaColossal', 'idoloDourado', 'catreDesarrumado', 'camaDeCaixotes', 'mesaDeCaixote',
  'cadeiraRemendada', 'bancoCorrido', 'cortinaDePassagem', 'trouxaDeRoupa', 'vasoComPiaDeAco', 'mesinhaDeCela',
  'mesaDePatio', 'chuveiroColetivo', 'armarioDeVestiario', 'cadeiraDePlastico', 'maquinaDeLavar', 'leitoHospitalar',
  'mesaComComputador', 'cercaDeAlambrado', 'balaustradaDeCamarote', 'pocoDeSangue', 'velaNoPires', 'salamandra',
  'monteDeEntulho', 'camaDeTrapos',
  // O plano de arte por tema de 28/11/2026 (L01, L02 e L03).
  'placaDePressao', 'escadaDeMao', 'correntePendurada', 'portaoDeJaula', 'laminaPendular', 'pecaDeXadrez',
  // A onda 2 (L04, L05 e L06).
  'carrinhoDeMina', 'trilhoDeMina', 'escoraDeMina', 'pilhaDeMinerio', 'cano', 'saidaDeEsgoto', 'comporta', 'fonteDeParede',
  // A onda 3 (L07, L08 e L09; o iglu é construção).
  'rodaDeCarroca', 'bancoDeTronco', 'casinhaDeCachorro', 'bonecoDeNeve', 'iglu', 'treno',
  'portalMagico', 'respiradouroVulcanico', 'estacaComCranio', 'pilarDeOssos',
  // A onda 4 (L10).
  'engrenagem', 'relogioDePe', 'caldeiraAVapor', 'automato', 'mostradorDeRelogio', 'esferaArmilar', 'painelDeValvulas',
  'posteDeLuzModerno', 'semaforo', 'hidrante', 'placaDeTransito', 'lixeiraDeRua', 'carroModerno', 'coneDeTransito', 'pontoDeOnibus',
  'esfinge', 'colunaEgipcia', 'barracaDeEspeciarias', 'ossadaGigante', 'pintura',
  // As alavancas (07/12/2026).
  'alavancaDeParede', 'alavancaDeChao', 'painelDeAlavancas', 'manivelaDeValvula',
  // O esgoto (08/12/2026).
  'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'degrausParaOCanal', 'cisterna',
  // A leva de 14/12/2026 (o torreão com canhão é construção).
  'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'tamborQuimico',
  'vigaTrelicada', 'guardaCorpoDeAco', 'respiroBlindado', 'guindasteDeTorre',
  'canhaoColossal', 'canhaoColossalDeFrente', 'canhaoDeCasamata', 'canhaoDeMuralha', 'torretaEmDomo',
  'torreaoComCanhao', 'parapeitoComAmeias', 'lanceDeDegraus', 'frontaoDeTemplo', 'predioDeJanelas', 'estufaDeVidro',
  // A leva de 15/12/2026.
  'bombaDePistao', 'cadinhoDeFundicao', 'colunaDeDescarga', 'cubaDeComposto', 'destiladorIndustrial', 'dinamoGigante',
  'escadaDeMarinheiro', 'quadroDeDisjuntores', 'rodaDeEmpurrar', 'ventiladorGigante', 'canhaoAntiaereo', 'canhaoDeJato',
  'canhaoLongo', 'canhaoOrgao', 'cupulaBlindada', 'morteiroDeCerco', 'prateleiraDeCanos', 'bussolaDeAmpulheta',
  'bussolaDeEsfera', 'bussolaDePedestal', 'estanteDeBussolas', 'mesaDeCalibragem', 'mastroDeSinais', 'relogioEmblema',
  'sobradoDeArdosia', 'tanqueDeVidro',
  // Os móveis de imagem (20/12/2026, a taverna, lote 1, e as 8 salas): o desenho é o PNG do estúdio, sem medida de pixel.
  'prateleiraDeGarrafas', 'bancoDeEncosto', 'barrilNoCavalete', 'lareiraDeCoifa', 'lareiraCentral', 'mesaRedondaDeSeis', ...IDS_DOS_MOVEIS_DAS_SALAS,
  // A arte nova (22/12/2026).
  ...IDS_DA_ARTE_NOVA,
  'fossoDeBrasas', 'fossoDoSalao', 'plataformaDeRitual', 'gargula', 'estatuaDeBesta', 'estatuaEncapuzada',
  'ponteDeCorrente', 'columbario', 'estradoEmMeiaLua', 'arcossolio', 'ponteDePedraQuebrada', 'ponteDeTabuasQuebrada',
  'calcadaSobreAgua', 'cabanaDeLajes', 'tanqueComBorda', 'piramideEmDegraus', 'topoDoTemplo', 'cascataEmDegraus',
  'ponteSobrePilares', 'passarelaDeTabuas', 'arquibancadaDePedra', 'fossoDeArena',
  // As construções de 14/11/2026 (lotes L15 a L19), na ordem da lista do dia: a ferramenta Construção as arruma
  // pelos grupos de `construcoes.ts`.
  'portaoComGradeLevadica', 'torreDeCerco', 'estatuaEquestre', 'obelisco', 'forcaComCadafalso', 'torreDoSino',
  'guarita', 'bunkerDeConcreto', 'conteiner', 'tendaMilitar', 'caixaDAguaElevada', 'torreDeRadio', 'tanqueDeCombustivel',
  'farol', 'coreto', 'guindasteDePorto', 'posteComRelogio', 'quiosque',
  'rodaDagua', 'pombal', 'baiaDeCavalo', 'siloDeGraos', 'chiqueiroCercado',
  'carrossel', 'tendaDeCirco', 'rodaGigante', 'casaNaArvore', 'pergolaComTrepadeira', 'portalTorii',
]

/**
 * Peças novas que entram logo depois de um parente antigo no catálogo, e não
 * no fim: quem procura mesa acha as três juntas, a sebe e a jardineira ficam
 * com a cerca, e o tapete longo com o tapete (MT5).
 */
const DEPOIS_DE: Readonly<Partial<Record<TipoMobilia, readonly PecaNova[]>>> = {
  // A mesa posta (os Pratos) com as mesas, onde ela vai.
  // Os móveis de imagem da taverna, lote 1 (20/12/2026), cada um com o parente (os das 8 salas vão pelo grupo).
  mesa: ['mesaQuadrada', 'mesaRedonda', 'pratos', 'mesaRedondaDeSeis'],
  // A cozinha fica junto do armário de cozinha, e o balcão com o aparador, o parente esticável dele.
  armario: ['fogao', 'geladeira', 'pia', 'privada', 'prateleiraDeGarrafas'],
  // O sofá e a poltrona com a cadeira, os outros assentos.
  cadeira: ['sofa', 'poltrona', 'bancoDeEncosto'],
  aparador: ['balcao'],
  cerca: ['sebe', 'jardineira'],
  // A pintura de parede (28/11/2026) com os tapetes: a decoração da sala.
  tapete: ['tapeteLongo', 'pintura'],
  // O fogo de casa fica com a fogueira e o fogo (a mesma chama), a bigorna com a fornalha e o balde com o barril.
  fogueira: ['fogo', 'muroDeFogo', 'lareira', 'lareiraDeCoifa', 'lareiraCentral', 'fornalha', 'bigorna'],
  barril: ['balde', 'barrilNoCavalete'],
}
const COM_PARENTE: readonly PecaNova[] = Object.values(DEPOIS_DE).flat()

/**
 * O catálogo do painel de Objetos: os 11 de antes, na ordem de sempre, com as
 * peças novas prontas que têm parente logo depois dele, e as outras peças
 * novas prontas no fim.
 */
export const TIPOS_NO_CATALOGO: readonly TipoMobilia[] = [
  ...TIPOS_MOBILIA.filter((tipo) => !ehPecaNova(tipo)).flatMap((tipo) => [tipo, ...(DEPOIS_DE[tipo] ?? []).filter((p) => PECAS_NOVAS_PRONTAS.includes(p))]),
  ...PECAS_NOVAS_PRONTAS.filter((tipo) => !COM_PARENTE.includes(tipo)),
]

/**
 * O catálogo da ferramenta Objeto: o catálogo inteiro menos as construções, que moram na ferramenta Construção
 * desde 12/11/2026 (`construcoes.ts`), e menos a natureza que já tem carimbo (Fase 6, 16/11/2026,
 * `lib/naturezaNoCarimbo.ts`): o objeto já posto fica igual. Mesma ordem.
 */
export const TIPOS_DO_OBJETO: readonly TipoMobilia[] = TIPOS_NO_CATALOGO.filter((tipo) => !ehConstrucao(tipo) && !foiParaOCarimbo(tipo))

/** O catálogo da ferramenta Construção: as construções prontas, na ordem do catálogo (a ficha arruma por grupo). */
export const TIPOS_DA_CONSTRUCAO: readonly TipoMobilia[] = TIPOS_NO_CATALOGO.filter((tipo) => ehConstrucao(tipo))

/**
 * O catálogo do tipo (o do Objeto ou o da Construção) e, se não estiver nele, o próprio tipo: o seletor da
 * ficha sempre mostra o que o móvel é, e troca uma construção só por outra construção (um móvel só por outro).
 */
export function catalogoComOTipo(tipo: TipoMobilia): readonly TipoMobilia[] {
  const catalogo = ehConstrucao(tipo) ? TIPOS_DA_CONSTRUCAO : TIPOS_DO_OBJETO
  return catalogo.includes(tipo) ? catalogo : [...catalogo, tipo]
}

// ---------- variação pelo id ----------

const FNV_BASE = 2166136261
const FNV_PRIMO = 16777619
export const VARIANTES_DA_LAPIDE = 3

/** Qual dos `quantas` jeitos da peça este objeto mostra: sai do id, então não muda de uma abertura para a outra. */
export function varianteDoId(id: string | undefined, quantas: number): number {
  if (id === undefined || id === '') return 0
  let h = FNV_BASE
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), FNV_PRIMO)
  return (h >>> 0) % quantas
}

/**
 * A lápide tem 3 desenhos (arco, reta com quina partida e cruz). O desenho
 * sai do id do objeto: o mesmo objeto sempre igual, no editor e no jogador
 * (o recorte leva o id), e lápides vizinhas diferentes sem o mestre escolher.
 */
export function varianteDaLapide(id: string | undefined): number {
  return varianteDoId(id, VARIANTES_DA_LAPIDE)
}

// ---------- desenho de linhas (o provisório) ----------

/** Um traço reto, em px de mundo, centro do objeto na origem (o `TracoDoGlifo` de `lib/mobilia.ts`). */
interface Traco {
  x1: number
  y1: number
  x2: number
  y2: number
}

const LADOS_DO_ARO = 24

function aro(largura: number, altura: number, cx = 0, cy = 0): Traco[] {
  const tracos: Traco[] = []
  for (let i = 0; i < LADOS_DO_ARO; i += 1) {
    const a0 = (2 * Math.PI * i) / LADOS_DO_ARO
    const a1 = (2 * Math.PI * (i + 1)) / LADOS_DO_ARO
    tracos.push({ x1: cx + (largura / 2) * Math.cos(a0), y1: cy + (altura / 2) * Math.sin(a0), x2: cx + (largura / 2) * Math.cos(a1), y2: cy + (altura / 2) * Math.sin(a1) })
  }
  return tracos
}

function quadro(x0: number, y0: number, x1: number, y1: number): Traco[] {
  return [
    { x1: x0, y1: y0, x2: x1, y2: y0 },
    { x1: x1, y1: y0, x2: x1, y2: y1 },
    { x1: x1, y1: y1, x2: x0, y2: y1 },
    { x1: x0, y1: y1, x2: x0, y2: y0 },
  ]
}

function linha(x0: number, y: number, x1: number): Traco {
  return { x1: x0, y1: y, x2: x1, y2: y }
}

/** Os traços que ligam os pontos em volta (o último volta ao primeiro). */
function fechado(pontos: readonly (readonly [number, number])[]): Traco[] {
  return pontos.map(([x1, y1], i) => {
    const [x2, y2] = pontos[(i + 1) % pontos.length]
    return { x1, y1, x2, y2 }
  })
}

/** O ombro do caixão: a fração do comprimento, a partir da cabeça, onde ele é mais largo. */
const OMBRO_DO_CAIXAO = 0.26

/**
 * O caixão de cima (07/11/2026), ao longo do lado maior da pegada: o hexágono da tampa (a cabeça estreita, o
 * ombro largo a um quarto do comprimento, o pé estreito), a emenda das duas tábuas no meio e, no aberto, a
 * tampa da cabeça e o forro por dentro.
 */
function tracosDoCaixao(largura: number, altura: number, aberto: boolean): Traco[] {
  const deitado = largura > altura
  const meioC = (deitado ? largura : altura) / 2
  const meiaL = (deitado ? altura : largura) / 2
  const pt = (u: number, v: number): readonly [number, number] => (deitado ? [u, v] : [v, u])
  const traco = (u1: number, v1: number, u2: number, v2: number): Traco => {
    const [x1, y1] = pt(u1, v1)
    const [x2, y2] = pt(u2, v2)
    return { x1, y1, x2, y2 }
  }
  const ombro = -meioC + 2 * meioC * OMBRO_DO_CAIXAO
  const casco = (k: number): Traco[] => fechado([
    pt(-meioC * k, -meiaL * 0.62 * k), pt(ombro, -meiaL * 0.94 * k), pt(meioC * k, -meiaL * 0.55 * k),
    pt(meioC * k, meiaL * 0.55 * k), pt(ombro, meiaL * 0.94 * k), pt(-meioC * k, meiaL * 0.62 * k),
  ])
  if (!aberto) return [...casco(0.96), traco(-meioC * 0.96, 0, meioC * 0.96, 0)]
  // A tampa da cabeça vai até um pouco depois do ombro; o forro é o casco de dentro.
  const tampa = -meioC + 2 * meioC * 0.36
  return [...casco(0.96), traco(tampa, -meiaL * 0.9, tampa, meiaL * 0.9), ...casco(0.78)]
}

/**
 * Glifo de frente (de cima) da peça nova: poucos traços que dizem o que ela é.
 * `variante` só vale nos troncos e no feno: a forma (0 a de partida, 1 a outra).
 */
function tracosDeFrente(tipo: PecaNova, largura: number, altura: number, variante: number): Traco[] {
  const hw = largura / 2
  const hh = altura / 2
  switch (tipo) {
    case 'mesaQuadrada': {
      const recuo = Math.min(largura, altura) * 0.12
      return quadro(-hw + recuo, -hh + recuo, hw - recuo, hh - recuo)
    }
    case 'mesaRedonda':
      return aro(largura * 0.78, altura * 0.78)
    case 'lapide':
      return [linha(-hw, -hh + altura * 0.45, hw)]
    case 'vaso':
      return aro(largura * 0.66, altura * 0.66)
    case 'lampiao':
      return quadro(-hw * 0.55, -hh * 0.55, hw * 0.55, hh * 0.55)
    case 'quadroDeAvisos':
      // Os três papéis pregados: duas divisas de pé.
      return [
        { x1: -hw / 3, y1: -hh * 0.6, x2: -hw / 3, y2: hh * 0.6 },
        { x1: hw / 3, y1: -hh * 0.6, x2: hw / 3, y2: hh * 0.6 },
      ]
    case 'poco':
      return [...aro(largura * 0.62, altura * 0.62), linha(-hw, 0, hw)]
    case 'barraca':
      return [linha(-hw, -hh * 0.15, hw), linha(-hw, hh * 0.62, hw)]
    case 'carroca':
      return quadro(-hw * 0.4, -hh * 0.75, hw * 0.98, hh * 0.75)
    // Lote 2 (MT5). A sebe sai pela faixa da cerca em `lib/mobilia.ts` (segue o arco); aqui fica a reta.
    case 'sebe':
      return quadro(-hw, -hh, hw, hh)
    case 'jardineira':
      return quadro(-hw * 0.8, -hh * 0.55, hw * 0.8, hh * 0.55)
    case 'arcoDoPortao':
      // A trave de ponta a ponta e os dois postes.
      return [linha(-hw, 0, hw), ...quadro(-hw, -hh * 0.6, -hw * 0.8, hh * 0.6), ...quadro(hw * 0.8, -hh * 0.6, hw, hh * 0.6)]
    case 'placaDeSeta':
      // A seta aponta para a direita do objeto: o giro dá a direção.
      return [linha(-hw * 0.6, 0, hw * 0.8), { x1: hw * 0.8, y1: 0, x2: hw * 0.4, y2: -hh * 0.45 }, { x1: hw * 0.8, y1: 0, x2: hw * 0.4, y2: hh * 0.45 }]
    case 'tapeteLongo': {
      const recuo = Math.min(largura, altura) * 0.14
      return quadro(-hw + recuo, -hh + recuo, hw - recuo, hh - recuo)
    }
    case 'fogo':
      // O chão queimado: um aro por dentro da pegada (as línguas são a camada animada, `pixi/fogosDoMapa.ts`).
      return aro(largura * 0.8, altura * 0.8)
    // Móveis de casa (28/10/2026): a frente do móvel é o lado de baixo, como no armário.
    case 'fogao':
      // As duas bocas no fundo da chapa e a portinha da lenha na frente.
      return [...aro(largura * 0.3, altura * 0.3, -hw * 0.42, -hh * 0.22), ...aro(largura * 0.3, altura * 0.3, hw * 0.42, -hh * 0.22), linha(-hw * 0.4, hh * 0.62, hw * 0.4)]
    case 'geladeira': {
      // A geladeira de inox de duas portas lado a lado (15/11/2026), como o ícone: a beira de trás do tampo, o alto
      // das portas na frente, a fresta do meio e os dois puxadores retos junto dela.
      const portas = hh * 0.3
      const puxador = hw * 0.18
      return [
        linha(-hw * 0.9, -hh * 0.62, hw * 0.9),
        linha(-hw, portas, hw),
        { x1: 0, y1: portas, x2: 0, y2: hh },
        { x1: -puxador, y1: hh * 0.5, x2: -puxador, y2: hh * 0.86 },
        { x1: puxador, y1: hh * 0.5, x2: puxador, y2: hh * 0.86 },
      ]
    }
    case 'pia': {
      // A pia moderna (15/11/2026), como a textura: a rodabanca no fundo, a cuba reta à esquerda, os frisos do
      // escorredor à direita e a bica da torneira, que sai de trás da cuba para o meio dela.
      const frisos = [-0.3, 0, 0.3, 0.6].map((f) => linha(hw * 0.34, hh * f, hw * 0.82))
      return [
        linha(-hw * 0.96, -hh * 0.84, hw * 0.96),
        ...quadro(-hw * 0.85, -hh * 0.5, hw * 0.16, hh * 0.72),
        ...frisos,
        { x1: hw * 0.02, y1: -hh * 0.7, x2: -hw * 0.22, y2: -hh * 0.2 },
      ]
    }
    case 'balcao':
      // A moldura da frente do tampo e a barra de pé, de ponta a ponta.
      return [linha(-hw, hh * 0.4, hw), linha(-hw * 0.96, hh * 0.86, hw * 0.96)]
    case 'pratos':
      // O prato e a caneca no canto.
      return [...aro(largura * 0.62, altura * 0.62, -hw * 0.15, hh * 0.08), ...aro(largura * 0.24, altura * 0.24, hw * 0.6, -hh * 0.6)]
    case 'privada':
      // A caixa de descarga no fundo e o assento oval na frente.
      return [linha(-hw, -hh * 0.4, hw), ...aro(largura * 0.86, altura * 0.62, 0, hh * 0.3)]
    case 'sofa':
    case 'poltrona': {
      // O encosto no fundo e os dois braços: o "U" em volta do assento (a poltrona tem os braços mais largos).
      const braco = largura * (tipo === 'sofa' ? 0.11 : 0.2)
      const encosto = -hh + altura * 0.3
      return [linha(-hw + braco, encosto, hw - braco), { x1: -hw + braco, y1: encosto, x2: -hw + braco, y2: hh }, { x1: hw - braco, y1: encosto, x2: hw - braco, y2: hh }]
    }
    // Lareira e oficina (29/10/2026): a frente é o lado de baixo, como no fogão.
    case 'lareira':
      // O consolo de ponta a ponta e a boca entre as ombreiras, aberta para a soleira.
      return [linha(-hw * 0.94, -hh * 0.36, hw * 0.94), ...quadro(-hw * 0.54, -hh * 0.28, hw * 0.54, hh * 0.6)]
    case 'fornalha':
      // A cova das brasas na bancada e o fole à esquerda, soprando nela.
      return [...aro(Math.min(largura, altura) * 0.3, Math.min(largura, altura) * 0.3, hw * 0.2, hh * 0.2), linha(-hw * 0.96, hh * 0.2, -hw * 0.46)]
    case 'bigorna':
      // A mesa da bigorna e o chifre afinando para a esquerda.
      return [...quadro(-hw * 0.36, -hh * 0.4, hw * 0.86, hh * 0.4), { x1: -hw * 0.36, y1: -hh * 0.4, x2: -hw * 0.96, y2: 0 }, { x1: -hw * 0.36, y1: hh * 0.4, x2: -hw * 0.96, y2: 0 }]
    case 'balde':
      // A boca do balde e a alça atravessada.
      return [...aro(largura * 0.72, altura * 0.72), linha(-hw * 0.86, 0, hw * 0.86)]
    // Troncos e feno (29/10/2026), cada um nas duas formas.
    case 'troncos': {
      if (variante === 1) {
        // A lenha empilhada: as divisas entre as achas, de pé, da parede à frente.
        return [1, 2, 3, 4, 5].map((k) => {
          const x = -hw + (largura * k) / 6
          return { x1: x, y1: -hh * 0.7, x2: x, y2: hh * 0.7 }
        })
      }
      // A pilha de toras: a tora de cima de ponta a ponta, com o corte (o anel) nas duas pontas.
      // O anel tem teto pela largura (0,42 + 0,08 = 0,5 dela): nos troncos estreitos e altos não sai da caixa.
      const corte = Math.min(altura * 0.2, largura * 0.16)
      return [
        linha(-hw * 0.84, -hh / 3, hw * 0.84),
        linha(-hw * 0.84, hh / 3, hw * 0.84),
        ...aro(corte, altura * 0.6, -hw * 0.84, 0),
        ...aro(corte, altura * 0.6, hw * 0.84, 0),
      ]
    }
    case 'feno':
      if (variante === 1) {
        // O monte de feno: a roda do monte e o alto dele, um pouco para trás.
        return [...aro(largura * 0.8, altura * 0.8), ...aro(largura * 0.3, altura * 0.3, -hw * 0.08, -hh * 0.1)]
      }
      // Os fardos: o fardo de cima, atravessado no fundo, e as divisas dos três de baixo na frente.
      return [
        ...quadro(-hw * 0.94, -hh * 0.9, hw * 0.3, hh * 0.02),
        { x1: -hw / 3, y1: hh * 0.02, x2: -hw / 3, y2: hh * 0.92 },
        { x1: hw / 3, y1: -hh * 0.92, x2: hw / 3, y2: hh * 0.92 },
      ]
    // O chafariz (02/11/2026): a borda de dentro da bacia, o prato no meio e o bico. A silhueta (a elipse no
    // Redondo, a caixa no Quadrado) é a borda de fora; no Quadrado a borda de dentro é o oitavado.
    case 'chafariz': {
      const menor = Math.min(hw, hh)
      const prato = aro(menor * 0.8, menor * 0.8)
      const bico = aro(menor * 0.15, menor * 0.15)
      if (variante === 1) {
        const x = hw * 0.97 - menor * 0.15
        const y = hh * 0.97 - menor * 0.15
        const c = Math.min(menor * 0.36, x, y)
        const oito: [number, number][] = [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]]
        const borda = oito.map(([x1, y1], i) => {
          const [x2, y2] = oito[(i + 1) % oito.length]
          return { x1, y1, x2, y2 }
        })
        return [...borda, ...prato, ...bico]
      }
      return [...aro(largura * 0.97 - menor * 0.3, altura * 0.97 - menor * 0.3), ...prato, ...bico]
    }
    // Os objetos de vento (02/11/2026): a base vista de cima. As pás em pé são da camada animada.
    case 'cataVento':
      // Os quatro pés da torre, as travessas em X e a plataforma no meio.
      return [
        ...quadro(-hw * 0.8, -hh * 0.8, hw * 0.8, hh * 0.8),
        { x1: -hw * 0.8, y1: -hh * 0.8, x2: hw * 0.8, y2: hh * 0.8 },
        { x1: hw * 0.8, y1: -hh * 0.8, x2: -hw * 0.8, y2: hh * 0.8 },
        ...aro(largura * 0.3, altura * 0.3),
      ]
    case 'moinho':
      // O moinho de torre (variante 1): a varanda em anel, a torre e a cúpula do alto.
      if (variante === 1) return [...aro(largura * 0.9, altura * 0.9), ...aro(largura * 0.62, altura * 0.62), ...aro(largura * 0.3, altura * 0.3)]
      // O Clássico: a torre redonda e o telhado em cone, a beira e o pino do alto.
      return [...aro(largura * 0.86, altura * 0.86), ...aro(largura * 0.12, altura * 0.12)]
    case 'cataVentoBrinquedo':
      // O furinho do palito no chão.
      return aro(largura * 0.3, altura * 0.3)
    // A ponte (03/11/2026), ao longo do lado maior (como a imagem): o corrimão (madeira), a mureta (pedra) ou
    // as cordas (corda) dos dois lados, e as tábuas de través (a madeira a cada meia casa, a corda com vão) ou o
    // fecho do arco (pedra).
    case 'ponte': {
      const deitada = largura >= altura
      const meioC = deitada ? hw : hh
      const meiaL = deitada ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitada ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: -v1, y1: u1, x2: -v2, y2: u2 })
      const lado = meiaL * (variante === 2 ? 0.78 : variante === 3 ? 0.9 : 0.82)
      const bordas = [traco(-meioC, -lado, meioC, -lado), traco(-meioC, lado, meioC, lado)]
      if (variante === 1) return [...bordas, traco(0, -lado, 0, lado)]
      // A laje (08/12/2026): as duas beiras e as juntas das lajes, uma a cada casa de comprimento.
      if (variante === 3) {
        const juntas = Math.max(1, Math.round((2 * meioC) / Math.min(largura, altura)))
        return [...bordas, ...Array.from({ length: juntas - 1 }, (_, i) => traco(-meioC + (2 * meioC * (i + 1)) / juntas, -lado, -meioC + (2 * meioC * (i + 1)) / juntas, lado))]
      }
      const passo = Math.min(largura, altura) * (variante === 2 ? 0.4 : 0.5)
      const n = Math.max(1, Math.floor((2 * meioC) / passo))
      const tabuas: Traco[] = []
      for (let i = 1; i < n; i += 1) {
        const u = -meioC + (2 * meioC * i) / n
        tabuas.push(traco(u, -lado * 0.8, u, lado * 0.8))
      }
      return [...bordas, ...tabuas]
    }
    // O cemitério (07/11/2026). A cova: o monte de terra por dentro da pegada e a beira da terra mais escura,
    // de través no meio; os caixões, o hexágono da tampa (`tracosDoCaixao`).
    case 'cova': {
      const deitada = largura > altura
      const meio = deitada ? { x1: 0, y1: -hh * 0.86, x2: 0, y2: hh * 0.86 } : linha(-hw * 0.86, 0, hw * 0.86)
      return [...aro(largura * 0.88, altura * 0.92), meio]
    }
    case 'caixao':
      return tracosDoCaixao(largura, altura, false)
    case 'caixaoAberto':
      return tracosDoCaixao(largura, altura, true)
    // Destroços e sucata (10/11/2026): poucos traços que dizem a pilha.
    case 'destrocosDeMadeira':
      // As tábuas cruzadas, cada uma num ângulo.
      return [
        { x1: -hw * 0.9, y1: hh * 0.2, x2: hw * 0.86, y2: hh * 0.5 },
        { x1: -hw * 0.6, y1: -hh * 0.8, x2: hw * 0.1, y2: hh * 0.84 },
        { x1: -hw * 0.3, y1: hh * 0.7, x2: hw * 0.8, y2: -hh * 0.76 },
        { x1: -hw * 0.8, y1: -hh * 0.44, x2: hw * 0.6, y2: -hh * 0.3 },
      ]
    case 'sucataChapas':
      // A chapa torta e as duas vigas cruzadas por cima.
      return [
        ...fechado([[-hw * 0.8, -hh * 0.3], [hw * 0.36, -hh * 0.62], [hw * 0.56, hh * 0.5], [-hw * 0.62, hh * 0.8]]),
        { x1: -hw * 0.86, y1: -hh * 0.76, x2: hw * 0.7, y2: hh * 0.66 },
        { x1: -hw * 0.6, y1: hh * 0.3, x2: hw * 0.9, y2: -hh * 0.5 },
      ]
    case 'sucataEngrenagens': {
      // A engrenagem grande com o furo do eixo e a pequena encostada.
      const menor = Math.min(largura, altura)
      return [...aro(menor * 0.56, menor * 0.56, -hw * 0.16, hh * 0.12), ...aro(menor * 0.14, menor * 0.14, -hw * 0.16, hh * 0.12), ...aro(menor * 0.34, menor * 0.34, hw * 0.4, -hh * 0.38)]
    }
    case 'sucataTambores': {
      // O tambor em pé (a roda), o deitado (a caixa) e a tampa solta.
      const menor = Math.min(largura, altura)
      return [
        ...aro(menor * 0.42, menor * 0.42, -hw * 0.4, -hh * 0.36),
        ...quadro(-hw * 0.5, hh * 0.12, hw * 0.7, hh * 0.8),
        ...aro(menor * 0.2, menor * 0.2, hw * 0.5, -hh * 0.4),
      ]
    }
    // O campinho (10/11/2026), ao longo do lado maior: as linhas de fora, a do meio e o círculo central.
    case 'campinho': {
      const deitado = largura >= altura
      const recuo = Math.min(largura, altura) * 0.06
      const circulo = Math.min(largura, altura) * 0.3
      const meio = deitado ? { x1: 0, y1: -hh + recuo, x2: 0, y2: hh - recuo } : linha(-hw + recuo, 0, hw - recuo)
      return [...quadro(-hw + recuo, -hh + recuo, hw - recuo, hh - recuo), meio, ...aro(circulo, circulo)]
    }
    // Lote 1 dos 95 objetos novos (11/11/2026): os traços que cada desenhista entregou com o desenho.
    case 'bonecoDeTreino':
      // Em pé, de frente: a cabeça, a travessa dos braços, o poste e a base em cruz.
      return [
        ...aro(largura * 0.26, altura * 0.26, 0, -hh * 0.7),
        linha(-hw * 0.84, -hh * 0.3, hw * 0.84),
        { x1: 0, y1: -hh * 0.44, x2: 0, y2: hh * 0.7 },
        { x1: -hw * 0.62, y1: hh * 0.88, x2: hw * 0.62, y2: hh * 0.52 },
        { x1: -hw * 0.62, y1: hh * 0.52, x2: hw * 0.62, y2: hh * 0.88 },
      ]
    case 'pilar': {
      // O toro e o capitel, redondos, dentro do plinto quadrado (a silhueta), o furo de içar no meio e a quina partida.
      const menor = Math.min(largura, altura)
      const furo = menor * 0.035
      return [
        ...aro(menor * 0.74, menor * 0.74),
        ...aro(menor * 0.5, menor * 0.5),
        ...quadro(-furo, -furo, furo, furo),
        { x1: hw, y1: hh * 0.6, x2: hw * 0.6, y2: hh },
      ]
    }
    case 'altar': {
      // O tampo sobre o degrau (os dois lados e a beira da frente), o pano atravessado no meio, a tigela e um castiçal de cada lado.
      const menor = Math.min(largura, altura)
      const tampo = hw - menor * 0.12
      const pano = Math.min(menor * 0.34, hw * 0.37)
      return [
        { x1: -tampo, y1: -hh, x2: -tampo, y2: hh * 0.68 },
        { x1: tampo, y1: -hh, x2: tampo, y2: hh * 0.68 },
        linha(-tampo, hh * 0.68, tampo),
        { x1: -pano, y1: -hh, x2: -pano, y2: hh * 0.68 },
        { x1: pano, y1: -hh, x2: pano, y2: hh * 0.68 },
        ...aro(menor * 0.25, menor * 0.25, 0, -hh * 0.16),
        ...aro(menor * 0.16, menor * 0.16, -(pano + tampo) / 2, -hh * 0.16),
        ...aro(menor * 0.16, menor * 0.16, (pano + tampo) / 2, -hh * 0.16),
      ]
    }
    case 'estanteDeLivros':
      // A beira do tampo e, na frente, as lombadas em pé, de alturas desiguais.
      return [
        linha(-hw, -hh * 0.1, hw),
        ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((f, i) => ({ x1: hw * f, y1: hh * 0.84, x2: hw * f, y2: hh * (i % 2 === 0 ? 0.08 : 0.3) })),
      ]
    case 'sacosDeGrao': {
      // Os dois sacos deitados (as elipses achatadas, com o risco da amarra numa ponta) e o aberto em pé, com a boca à mostra.
      const menor = Math.min(largura, altura)
      return [
        ...aro(largura * 0.62, altura * 0.36, -hw * 0.2, -hh * 0.3),
        { x1: hw * 0.26, y1: -hh * 0.5, x2: hw * 0.26, y2: -hh * 0.1 },
        ...aro(largura * 0.62, altura * 0.36, -hw * 0.24, hh * 0.44),
        { x1: -hw * 0.7, y1: hh * 0.22, x2: -hw * 0.7, y2: hh * 0.66 },
        ...aro(menor * 0.42, menor * 0.42, hw * 0.5, hh * 0.44),
        ...aro(menor * 0.22, menor * 0.22, hw * 0.5, hh * 0.44),
      ]
    }
    case 'bancoDePraca':
      // As ripas do encosto e do assento, ao comprido, entre os dois braços de ferro.
      return [
        { x1: -hw * 0.92, y1: -hh * 0.9, x2: -hw * 0.92, y2: hh * 0.9 },
        { x1: hw * 0.92, y1: -hh * 0.9, x2: hw * 0.92, y2: hh * 0.9 },
        linha(-hw * 0.92, -hh * 0.54, hw * 0.92),
        linha(-hw * 0.92, hh * 0.02, hw * 0.92),
        linha(-hw * 0.92, hh * 0.48, hw * 0.92),
      ]
    case 'escombrosDePedra':
      // Três blocos tombados, cada um num ângulo, e uma lasca solta ao lado.
      return [
        ...fechado([[-hw * 0.78, -hh * 0.5], [-hw * 0.3, -hh * 0.8], [-hw * 0.12, -hh * 0.46], [-hw * 0.6, -hh * 0.16]]),
        ...fechado([[hw * 0.02, -hh * 0.56], [hw * 0.62, -hh * 0.44], [hw * 0.54, -hh * 0.04], [-hw * 0.06, -hh * 0.16]]),
        ...fechado([[-hw * 0.56, hh * 0.14], [hw * 0.34, hh * 0.3], [hw * 0.26, hh * 0.74], [-hw * 0.64, hh * 0.58]]),
        ...fechado([[hw * 0.58, hh * 0.3], [hw * 0.84, hh * 0.52], [hw * 0.62, hh * 0.7]]),
      ]
    case 'canhao':
      // O cano afinando até a boca, o botão do cascavel atrás, a carreta por baixo e as quatro rodas de fora dela.
      return [
        ...fechado([[-hw * 0.8, -hh * 0.3], [hw * 0.9, -hh * 0.22], [hw * 0.9, hh * 0.22], [-hw * 0.8, hh * 0.3]]),
        ...aro(largura * 0.07, largura * 0.07, -hw * 0.88, 0),
        ...quadro(-hw * 0.76, -hh * 0.48, hw * 0.3, hh * 0.48),
        ...quadro(-hw * 0.7, -hh * 0.72, -hw * 0.44, -hh * 0.48),
        ...quadro(-hw * 0.04, -hh * 0.72, hw * 0.24, -hh * 0.48),
        ...quadro(-hw * 0.7, hh * 0.48, -hw * 0.44, hh * 0.72),
        ...quadro(-hw * 0.04, hh * 0.48, hw * 0.24, hh * 0.72),
      ]
    // Lote 2 dos 95 objetos novos (11/11/2026): os traços que cada desenhista entregou com o desenho.
    case 'guardaRoupa': {
      // A moldura da cornija no tampo, a frente das portas, o encontro das duas folhas e os dois puxadores na beira.
      const frente = -hh + altura * 0.46
      const puxador = Math.min(largura, altura) * 0.14
      return [
        ...quadro(-hw * 0.86, -hh * 0.72, hw * 0.86, frente - altura * 0.12),
        linha(-hw, frente, hw),
        { x1: 0, y1: frente, x2: 0, y2: hh },
        ...aro(puxador, puxador, -puxador * 0.8, hh * 0.72),
        ...aro(puxador, puxador, puxador * 0.8, hh * 0.72),
      ]
    }
    case 'caldeirao': {
      // O bojo e o caldo (os dois aros, um nada para o fundo), a concha saindo pela beira da frente e as pontas das toras do fogo.
      const menor = Math.min(largura, altura)
      return [
        ...aro(menor * 0.66, menor * 0.66, 0, -hh * 0.05),
        ...aro(menor * 0.4, menor * 0.4, 0, -hh * 0.08),
        { x1: hw * 0.04, y1: 0, x2: hw * 0.6, y2: hh * 0.42 },
        { x1: hw * 0.7, y1: hh * 0.04, x2: hw * 0.95, y2: hh * 0.05 },
        { x1: -hw * 0.7, y1: -hh * 0.04, x2: -hw * 0.95, y2: -hh * 0.05 },
        { x1: hw * 0.32, y1: hh * 0.62, x2: hw * 0.41, y2: hh * 0.8 },
        { x1: -hw * 0.33, y1: hh * 0.62, x2: -hw * 0.42, y2: hh * 0.8 },
      ]
    }
    case 'fornoDePao': {
      // A cúpula redonda com a chaminé no fundo, o bloco da boca na frente com o vão em arco, e a soleira.
      const chamine = Math.min(largura, altura) * 0.058
      return [
        ...aro(largura * 0.77, altura * 0.77, 0, -altura * 0.105),
        ...quadro(-chamine, -altura * 0.33 - chamine, chamine, -altura * 0.33 + chamine),
        ...quadro(-hw * 0.5, hh * 0.43, hw * 0.5, hh * 0.83),
        ...aro(largura * 0.24, altura * 0.12, 0, altura * 0.365),
        linha(-hw * 0.54, hh * 0.9, hw * 0.54),
      ]
    }
    case 'prateleiraDeDeposito': {
      // A beira do tampo, os três montantes da frente e a carga entre eles: um pote redondo e um caixote em cada vão.
      const beira = -hh * 0.24
      const carga = Math.min(altura * 0.4, largura * 0.14)
      const naTabua = hh * 0.44
      return [
        linha(-hw, beira, hw),
        ...[-0.94, 0, 0.94].map((f) => ({ x1: hw * f, y1: beira, x2: hw * f, y2: hh })),
        ...[-1, 1].flatMap((lado) => [
          ...aro(carga, carga, lado * hw * 0.66, naTabua),
          ...quadro(lado * hw * 0.3 - carga / 2, naTabua - carga / 2, lado * hw * 0.3 + carga / 2, naTabua + carga / 2),
        ]),
      ]
    }
    case 'estatua': {
      // A moldura do pedestal e, dentro, a figura de cima: os ombros, a roda do elmo e a espada na frente dela (a lâmina e a guarda em cruz).
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.72, -hh * 0.72, hw * 0.72, hh * 0.72),
        ...aro(menor * 0.34, menor * 0.16),
        ...aro(menor * 0.17, menor * 0.17, 0, -menor * 0.03),
        { x1: 0, y1: menor * 0.1, x2: 0, y2: menor * 0.2 },
        linha(-menor * 0.1, menor * 0.14, menor * 0.1),
      ]
    }
    case 'pedrasERochas':
      // A rocha grande, com a rachadura que desce do alto dela, e as duas médias, ao lado e na frente.
      return [
        ...fechado([[-hw * 0.72, -hh * 0.86], [-hw * 0.2, -hh * 0.94], [hw * 0.2, -hh * 0.56], [hw * 0.22, hh * 0.1], [-hw * 0.12, hh * 0.56], [-hw * 0.66, hh * 0.44], [-hw * 0.92, -hh * 0.2]]),
        { x1: -hw * 0.46, y1: -hh * 0.7, x2: -hw * 0.36, y2: -hh * 0.2 },
        { x1: -hw * 0.36, y1: -hh * 0.2, x2: -hw * 0.3, y2: hh * 0.3 },
        ...fechado([[hw * 0.14, -hh * 0.5], [hw * 0.56, -hh * 0.78], [hw * 0.96, -hh * 0.5], [hw * 0.92, -hh * 0.06], [hw * 0.5, hh * 0.1]]),
        ...fechado([[-hw * 0.04, hh * 0.24], [hw * 0.34, hh * 0.1], [hw * 0.66, hh * 0.46], [hw * 0.5, hh * 0.9], [hw * 0.06, hh * 0.9], [-hw * 0.14, hh * 0.58]]),
      ]
    case 'mausoleu': {
      // O telhado de duas águas (a beira e a cumeeira no meio), os capitéis das quatro colunas dos cantos e os dois degraus da frente.
      const capitel = Math.min(largura, altura) * 0.045
      const [norte, sul] = [-hh * 0.93, hh * 0.64]
      const capiteis = [[-1, norte], [1, norte], [-1, sul], [1, sul]].flatMap(([lado, y]) => quadro(lado * hw * 0.9 - capitel, y - capitel, lado * hw * 0.9 + capitel, y + capitel))
      return [
        ...quadro(-hw * 0.8, norte, hw * 0.8, sul),
        { x1: 0, y1: norte, x2: 0, y2: sul },
        ...capiteis,
        linha(-hw * 0.4, hh * 0.78, hw * 0.4),
        linha(-hw * 0.48, hh * 0.93, hw * 0.48),
      ]
    }
    case 'alvoDeArcoEFlecha': {
      // Em pé, de frente: o disco com dois anéis e a mosca, os dois pés abertos do cavalete e a travessa.
      const menor = Math.min(largura, altura)
      const meio = -hh * 0.2
      return [
        ...aro(menor * 0.74, menor * 0.74, 0, meio),
        ...aro(menor * 0.44, menor * 0.44, 0, meio),
        ...aro(menor * 0.14, menor * 0.14, 0, meio),
        { x1: -hw * 0.5, y1: hh * 0.46, x2: -hw * 0.8, y2: hh * 0.92 },
        { x1: hw * 0.5, y1: hh * 0.46, x2: hw * 0.8, y2: hh * 0.92 },
        linha(-hw * 0.66, hh * 0.62, hw * 0.66),
      ]
    }
    // Lote 3 dos 95 objetos novos (11/11/2026): os traços que cada desenhista entregou com o desenho.
    case 'bancaDeFrutas': {
      // A divisa dos dois degraus, as divisas dos três caixotes do fundo, as duas abóboras na frente e a balança (os dois pratos e o travessão).
      const abobora = Math.min(altura * 0.36, largura * 0.17)
      const prato = Math.min(altura * 0.2, largura * 0.09)
      return [
        linha(-hw, -hh * 0.02, hw),
        { x1: -hw * 0.34, y1: -hh, x2: -hw * 0.34, y2: -hh * 0.02 },
        { x1: hw * 0.36, y1: -hh, x2: hw * 0.36, y2: -hh * 0.02 },
        ...aro(abobora, abobora, -hw * 0.78, hh * 0.46),
        ...aro(abobora, abobora, -hw * 0.42, hh * 0.5),
        ...aro(prato, prato, hw * 0.5, hh * 0.44),
        ...aro(prato, prato, hw * 0.84, hh * 0.44),
        linha(hw * 0.5, hh * 0.44, hw * 0.84),
      ]
    }
    case 'toldoListrado': {
      // As quatro estacas nos cantos, a beira do pano e as emendas das cinco listras, de cima a baixo.
      const estaca = Math.min(largura, altura) * 0.09
      return [
        ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => aro(estaca, estaca, sx * hw * 0.88, sy * hh * 0.88))),
        ...quadro(-hw * 0.84, -hh * 0.78, hw * 0.84, hh * 0.78),
        ...[-0.5, -0.17, 0.17, 0.5].map((f) => ({ x1: hw * f, y1: -hh * 0.78, x2: hw * f, y2: hh * 0.78 })),
      ]
    }
    case 'bancadaDeFerramentas': {
      // As duas testeiras do tampo e a beira da frente, a morsa nela (os mordentes e a manivela) e o martelo largado em cima.
      const morsa = Math.min(largura, altura) * 0.16
      const beira = hh * 0.78
      return [
        { x1: -hw * 0.9, y1: -hh, x2: -hw * 0.9, y2: beira },
        { x1: hw * 0.9, y1: -hh, x2: hw * 0.9, y2: beira },
        linha(-hw, beira, hw),
        ...quadro(-hw * 0.5 - morsa, beira - morsa * 0.9, -hw * 0.5 + morsa, beira + morsa * 0.5),
        linha(-hw * 0.5 - morsa * 0.8, hh * 0.97, -hw * 0.5 + morsa * 0.8),
        { x1: hw * 0.02, y1: hh * 0.1, x2: hw * 0.5, y2: -hh * 0.42 },
        { x1: hw * 0.42, y1: -hh * 0.6, x2: hw * 0.6, y2: -hh * 0.26 },
      ]
    }
    case 'pedraDeAmolar':
      // O quadro do cavalete, a roda vista do alto (a tira atravessada), o eixo de ponta a ponta e a manivela na frente.
      return [
        ...quadro(-hw * 0.94, -hh * 0.62, hw * 0.94, hh * 0.62),
        ...quadro(-hw * 0.82, -hh * 0.18, hw * 0.82, hh * 0.18),
        { x1: 0, y1: -hh * 0.76, x2: 0, y2: -hh * 0.18 },
        { x1: 0, y1: hh * 0.18, x2: 0, y2: hh * 0.74 },
        linha(0, hh * 0.74, hw * 0.3),
        { x1: hw * 0.3, y1: hh * 0.74, x2: hw * 0.3, y2: hh * 0.98 },
      ]
    case 'suporteDeArmas': {
      // O quadro do cavalete, a espada (a lâmina e a guarda atravessada), a lança, o machado (o cabo e a lâmina de lado) e o escudo no pé.
      const escudo = Math.min(altura * 0.9, largura * 0.26)
      return [
        ...quadro(-hw * 0.96, -hh * 0.9, hw * 0.96, hh * 0.9),
        { x1: -hw * 0.62, y1: -hh * 0.7, x2: -hw * 0.62, y2: hh * 0.6 },
        linha(-hw * 0.74, -hh * 0.2, -hw * 0.5),
        { x1: -hw * 0.2, y1: -hh * 0.7, x2: -hw * 0.2, y2: hh * 0.6 },
        { x1: hw * 0.16, y1: -hh * 0.7, x2: hw * 0.16, y2: hh * 0.6 },
        ...fechado([[hw * 0.16, -hh * 0.6], [hw * 0.34, -hh * 0.7], [hw * 0.34, 0], [hw * 0.16, -hh * 0.14]]),
        ...aro(escudo, escudo * 0.4, hw * 0.64, hh * 0.56),
      ]
    }
    case 'espantalho':
      // Em pé, de frente: a copa e a aba larga do chapéu, a cabeça, a travessa dos braços, a camisa abrindo para baixo e o poste fincado no chão.
      return [
        ...quadro(-hw * 0.24, -hh * 0.98, hw * 0.24, -hh * 0.72),
        linha(-hw * 0.52, -hh * 0.72, hw * 0.52),
        ...aro(largura * 0.28, altura * 0.28, 0, -hh * 0.42),
        linha(-hw * 0.92, -hh * 0.1, hw * 0.92),
        { x1: -hw * 0.28, y1: -hh * 0.1, x2: -hw * 0.42, y2: hh * 0.46 },
        { x1: hw * 0.28, y1: -hh * 0.1, x2: hw * 0.42, y2: hh * 0.46 },
        linha(-hw * 0.42, hh * 0.46, hw * 0.42),
        { x1: 0, y1: hh * 0.46, x2: 0, y2: hh * 0.94 },
      ]
    case 'cocho':
      // A água na cova (a roda comprida), as duas beiras do tronco e as pontas dos dois pés saindo dos lados.
      return [
        ...aro(largura * 0.82, altura * 0.46),
        linha(-hw * 0.96, -hh * 0.74, hw * 0.96),
        linha(-hw * 0.96, hh * 0.74, hw * 0.96),
        ...[-0.6, 0.6].flatMap((f) => [
          { x1: hw * f, y1: -hh, x2: hw * f, y2: -hh * 0.74 },
          { x1: hw * f, y1: hh * 0.74, x2: hw * f, y2: hh },
        ]),
      ]
    case 'ossos': {
      // O crânio no canto, com as duas órbitas; a coluna saindo dele, com três costelas atravessadas; e dois ossos compridos soltos.
      const menor = Math.min(largura, altura)
      const [cx, cy] = [-hw + menor * 0.2, -hh + menor * 0.29]
      return [
        ...aro(menor * 0.36, menor * 0.4, cx, cy),
        ...aro(menor * 0.09, menor * 0.09, cx - menor * 0.07, cy + menor * 0.02),
        ...aro(menor * 0.09, menor * 0.09, cx + menor * 0.07, cy + menor * 0.02),
        { x1: cx + menor * 0.2, y1: cy + menor * 0.14, x2: hw * 0.36, y2: hh * 0.2 },
        ...[0.3, 0.44, 0.58].map((f) => ({ x1: cx + menor * f, y1: -hh * 0.46, x2: cx + menor * f, y2: hh * 0.34 })),
        { x1: hw * 0.5, y1: hh * 0.08, x2: hw * 0.9, y2: -hh * 0.68 },
        { x1: -hw * 0.5, y1: hh * 0.82, x2: hw * 0.2, y2: hh * 0.74 },
      ]
    }
    case 'antenaParabolica': {
      // O prato inclinado (a elipse torta), as quatro hastes que se encontram no receptor, fora do meio, a base com o mastro atrás do aro e o cabo.
      const menor = Math.min(largura, altura)
      const naBoca = (m: number, n: number): [number, number] => [menor * (0.02 + 0.386 * m - 0.161 * n), menor * (-0.12 + 0.223 * m + 0.278 * n)]
      const [fx, fy] = naBoca(0, -0.43)
      const [bx, by] = naBoca(0, 1.26)
      const base = menor * 0.12
      return [
        ...fechado(Array.from({ length: 16 }, (_v, i) => naBoca(Math.cos((Math.PI * i) / 8), Math.sin((Math.PI * i) / 8)))),
        ...[0.87, 2.27, 4.01, 5.41].map((a) => {
          const [x1, y1] = naBoca(Math.cos(a), Math.sin(a))
          return { x1, y1, x2: fx, y2: fy }
        }),
        ...aro(menor * 0.08, menor * 0.08, fx, fy),
        ...quadro(bx - base, by - base, bx + base, by + base),
        { x1: bx + base, y1: by + base * 0.5, x2: menor * 0.46, y2: menor * 0.46 },
      ]
    }
    // Lote 4 dos 95 objetos novos (11/11/2026): os traços que cada desenhista entregou com o desenho.
    case 'escrivaninha': {
      // O forro de couro por dentro da moldura do tampo, o livro aberto (as duas páginas e a lombada) e o tinteiro com a pena no canto.
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw + menor * 0.16, -hh + menor * 0.16, hw - menor * 0.16, hh - menor * 0.16),
        ...quadro(-hw * 0.58, -hh * 0.28, hw * 0.02, hh * 0.44),
        { x1: -hw * 0.28, y1: -hh * 0.28, x2: -hw * 0.28, y2: hh * 0.44 },
        ...aro(menor * 0.16, menor * 0.16, hw * 0.5, -hh * 0.34),
        { x1: hw * 0.5, y1: -hh * 0.34, x2: hw * 0.74, y2: -hh * 0.56 },
      ]
    }
    case 'criadoMudo': {
      // O pires com a vela (os dois aros) no canto do fundo, o livro fechado, torto, no da frente e o puxador da gaveta na beira.
      const menor = Math.min(largura, altura)
      return [
        ...aro(menor * 0.36, menor * 0.36, -hw * 0.36, -hh * 0.34),
        ...aro(menor * 0.14, menor * 0.14, -hw * 0.36, -hh * 0.34),
        ...fechado([[hw * 0.02, hh * 0.2], [hw * 0.74, hh * 0.04], [hw * 0.84, hh * 0.56], [hw * 0.12, hh * 0.72]]),
        linha(-hw * 0.14, hh * 0.9, hw * 0.14),
      ]
    }
    case 'camaDeCasal': {
      // A cabeceira no fundo, os dois travesseiros lado a lado, a dobra do lençol (as duas beiras dela) e a peseira na frente.
      const cabeceira = -hh + altura * 0.09
      const fimDosTravesseiros = cabeceira + altura * 0.22
      return [
        linha(-hw, cabeceira, hw),
        ...quadro(-hw * 0.86, cabeceira + altura * 0.02, -hw * 0.04, fimDosTravesseiros),
        ...quadro(hw * 0.04, cabeceira + altura * 0.02, hw * 0.86, fimDosTravesseiros),
        linha(-hw * 0.94, fimDosTravesseiros + altura * 0.05, hw * 0.94),
        linha(-hw * 0.94, fimDosTravesseiros + altura * 0.16, hw * 0.94),
        linha(-hw, hh - altura * 0.07, hw),
      ]
    }
    case 'berco': {
      // A cabeceira à esquerda, o travesseiro junto dela, a dobra da manta e as ripas das duas grades.
      const cabeceira = -hw + largura * 0.16
      const ripa = altura * 0.14
      return [
        { x1: cabeceira, y1: -hh * 0.8, x2: cabeceira, y2: hh * 0.8 },
        ...quadro(cabeceira + largura * 0.05, -hh * 0.42, cabeceira + largura * 0.2, hh * 0.42),
        { x1: hw * 0.1, y1: -hh * 0.62, x2: hw * 0.1, y2: hh * 0.62 },
        ...[-0.25, 0.15, 0.55].flatMap((f) => [
          { x1: hw * f, y1: -hh * 0.8, x2: hw * f, y2: -hh * 0.8 + ripa },
          { x1: hw * f, y1: hh * 0.8 - ripa, x2: hw * f, y2: hh * 0.8 },
        ]),
      ]
    }
    case 'banqueta': {
      // O assento no meio, os três pés saindo por baixo dele (um para a frente, dois para trás) e as travessas em triângulo.
      const R = Math.min(largura, altura) / 2
      const pes = [Math.PI / 2, -Math.PI / 6, (7 * Math.PI) / 6].map((a): readonly [number, number] => [Math.cos(a), Math.sin(a)])
      return [
        ...aro(R * 0.92, R * 0.92),
        ...pes.map(([x, y]) => ({ x1: x * R * 0.46, y1: y * R * 0.46, x2: x * R * 0.96, y2: y * R * 0.96 })),
        ...fechado(pes.map(([x, y]): readonly [number, number] => [x * R * 0.78, y * R * 0.78])),
      ]
    }
    case 'biombo': {
      // As quatro folhas em ziguezague, de ponta a ponta, e a pinha do montante de cada ponta.
      const dobras = [0, 1, 2, 3, 4].map((j): readonly [number, number] => [-hw * 0.94 + (largura * 0.94 * j) / 4, (j % 2 === 0 ? -1 : 1) * hh * 0.8])
      // A pinha tem teto pela largura: no biombo esticado estreito e alto ela não sai da caixa (a ponta fica a
      // 0,03 da largura da beira); no tamanho de partida manda o lado menor.
      const pinha = Math.min(Math.min(largura, altura) * 0.16, largura * 0.05)
      return [
        ...dobras.slice(1).map(([x2, y2], j) => ({ x1: dobras[j][0], y1: dobras[j][1], x2, y2 })),
        ...aro(pinha, pinha, dobras[0][0], dobras[0][1]),
        ...aro(pinha, pinha, dobras[4][0], dobras[4][1]),
      ]
    }
    case 'piano': {
      // A beira da tampa e a do teclado, as teclas pretas em grupos de duas e de três penduradas na primeira, e o banquinho redondo na frente.
      const tampa = -hh + altura * 0.42
      const teclado = -hh + altura * 0.62
      const banquinho = Math.min(altura * 0.3, largura * 0.4)
      return [
        linha(-hw, tampa, hw),
        linha(-hw, teclado, hw),
        ...[-0.66, -0.42, -0.02, 0.22, 0.46].map((f) => ({ x1: hw * f, y1: tampa, x2: hw * f, y2: tampa + altura * 0.12 })),
        ...aro(banquinho, banquinho, 0, hh - banquinho / 2),
      ]
    }
    case 'candelabroDeChao': {
      // O mastro no meio, as cinco velas em anel em volta dele e os dois pés da frente, abertos, saindo por baixo.
      const menor = Math.min(largura, altura)
      const anel = menor * 0.32
      return [
        ...aro(menor * 0.12, menor * 0.12),
        ...[0, 1, 2, 3, 4].flatMap((i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5
          return aro(menor * 0.2, menor * 0.2, anel * Math.cos(a), anel * Math.sin(a))
        }),
        { x1: menor * 0.06, y1: menor * 0.02, x2: menor * 0.44, y2: menor * 0.16 },
        { x1: -menor * 0.06, y1: menor * 0.02, x2: -menor * 0.44, y2: menor * 0.16 },
      ]
    }
    case 'banheira':
      // A beira da água (o oval por dentro da borda), a bica da torneira na ponta direita e a toalha dobrada na borda da frente.
      return [
        ...aro(largura * 0.8, altura * 0.62),
        linha(hw * 0.58, 0, hw * 0.94),
        ...quadro(-hw * 0.5, hh * 0.68, -hw * 0.18, hh * 0.98),
      ]
    case 'tinaDeMadeira': {
      // A tina redonda no canto do fundo (a boca e a beira da água), a escova atravessada na borda e o banquinho de dois degraus colado nela, do lado do canto da frente.
      const menor = Math.min(largura, altura)
      const raio = menor * 0.43
      const cx = -hw + raio + menor * 0.01
      const cy = -hh + raio + menor * 0.01
      const ate = Math.hypot(hw - cx, hh - cy) || 1
      const ux = (hw - cx) / ate
      const uy = (hh - cy) / ate
      const perto = raio + menor * 0.035
      const longe = perto + menor * 0.176
      const meio = menor * 0.107
      const noBanco = (ao: number, lado: number): [number, number] => [cx + ux * ao - uy * lado, cy + uy * ao + ux * lado]
      const [dx1, dy1] = noBanco((perto + longe) / 2, -meio)
      const [dx2, dy2] = noBanco((perto + longe) / 2, meio)
      return [
        ...aro(raio * 2, raio * 2, cx, cy),
        ...aro(raio * 1.4, raio * 1.4, cx, cy),
        { x1: cx + raio * 0.3, y1: cy - raio * 0.24, x2: cx + raio * 0.72, y2: cy - raio * 0.56 },
        ...fechado([noBanco(perto, -meio), noBanco(perto, meio), noBanco(longe, meio), noBanco(longe, -meio)]),
        { x1: dx1, y1: dy1, x2: dx2, y2: dy2 },
      ]
    }
    case 'lavatorioComJarro': {
      // O espaldar no fundo, a bacia à esquerda (a borda e a água), o jarro à direita com a asa e a barra da toalha na frente.
      const bacia = Math.min(altura * 0.66, largura * 0.42)
      const jarro = bacia * 0.62
      const xJarro = hw * 0.43
      const yJarro = -hh * 0.18
      return [
        linha(-hw, -hh * 0.8, hw),
        ...aro(bacia, bacia, -hw * 0.5, -hh * 0.06),
        ...aro(bacia * 0.6, bacia * 0.6, -hw * 0.5, -hh * 0.06),
        ...aro(jarro, jarro, xJarro, yJarro),
        { x1: xJarro + jarro * 0.46, y1: yJarro + jarro * 0.2, x2: xJarro + jarro * 0.72, y2: yJarro + jarro * 0.3 },
        linha(-hw * 0.54, hh * 0.86, hw * 0.54),
      ]
    }
    case 'prateleiraDePotes': {
      // A ripa de fundo, rente à parede, e a fileira de potes vistos pela boca, um maior e um menor.
      const pote = Math.min(altura * 0.56, largura * 0.14)
      return [
        linha(-hw, -hh * 0.62, hw),
        ...[-0.76, -0.38, 0, 0.38, 0.76].flatMap((f, i) => aro(pote * (i % 2 === 0 ? 1 : 0.7), pote * (i % 2 === 0 ? 1 : 0.7), hw * f, hh * 0.16)),
      ]
    }
    case 'mesaDeCorte': {
      // A beira do bloco, o peixe no meio (o corpo e o rabo em V), o cutelo cravado no canto (a lâmina e o cabo) e o pano na quina da frente.
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.94, -hh * 0.92, hw * 0.94, hh * 0.92),
        ...aro(largura * 0.4, menor * 0.2, -hw * 0.1, -hh * 0.18),
        { x1: -hw * 0.5, y1: -hh * 0.18, x2: -hw * 0.66, y2: -hh * 0.36 },
        { x1: -hw * 0.5, y1: -hh * 0.18, x2: -hw * 0.66, y2: 0 },
        ...fechado([[hw * 0.3, -hh * 0.52], [hw * 0.62, -hh * 0.72], [hw * 0.68, -hh * 0.56], [hw * 0.36, -hh * 0.36]]),
        { x1: hw * 0.65, y1: -hh * 0.64, x2: hw * 0.88, y2: -hh * 0.8 },
        ...quadro(-hw * 0.86, hh * 0.38, -hw * 0.44, hh * 0.84),
      ]
    }
    case 'ganchoComCarne': {
      // A trave de ponta a ponta entre as duas sapatas atravessadas e, pendurados na frente dela, o presunto, os gomos da linguiça e a ave.
      const peca = Math.min(altura * 0.44, largura * 0.16)
      return [
        ...quadro(-hw * 0.96, -hh * 0.2, hw * 0.96, hh * 0.06),
        { x1: -hw * 0.9, y1: -hh * 0.94, x2: -hw * 0.9, y2: hh * 0.94 },
        { x1: hw * 0.9, y1: -hh * 0.94, x2: hw * 0.9, y2: hh * 0.94 },
        ...aro(peca * 1.3, peca, -hw * 0.5, hh * 0.5),
        ...[-0.14, 0.04, 0.22].flatMap((f) => aro(peca * 0.5, peca * 0.5, hw * f, hh * 0.36)),
        ...aro(peca, peca * 0.8, hw * 0.56, hh * 0.46),
      ]
    }
    case 'pilhaDeCaixas':
      // O caixote comprido do fundo, o grande da frente com o amarrado torto em cima dele e o da direita com os sarrafos em cruz.
      return [
        ...quadro(-hw * 0.62, -hh * 0.9, hw * 0.76, -hh * 0.28),
        ...quadro(-hw * 0.92, -hh * 0.16, hw * 0.04, hh * 0.86),
        ...fechado([[-hw * 0.84, hh * 0.18], [-hw * 0.3, hh * 0.02], [-hw * 0.14, hh * 0.56], [-hw * 0.68, hh * 0.72]]),
        ...quadro(hw * 0.14, -hh * 0.1, hw * 0.88, hh * 0.62),
        { x1: hw * 0.14, y1: -hh * 0.1, x2: hw * 0.88, y2: hh * 0.62 },
        { x1: hw * 0.88, y1: -hh * 0.1, x2: hw * 0.14, y2: hh * 0.62 },
      ]
    case 'barrisDeitados': {
      // Os três barris lado a lado (o dorso bojudo de cada um), o aro perto de cada ponta e a torneira saindo da frente.
      const meio = largura / 3
      return [-1, 0, 1].flatMap((k) => [
        ...aro(meio * 0.9, altura * 0.8, k * meio, -hh * 0.12),
        linha(k * meio - meio * 0.36, -hh * 0.56, k * meio + meio * 0.36),
        linha(k * meio - meio * 0.36, hh * 0.32, k * meio + meio * 0.36),
        { x1: k * meio, y1: hh * 0.68, x2: k * meio, y2: hh * 0.96 },
      ])
    }
    case 'tonelDeAdega':
      // O bojo comprido, os aros largos atravessados (quatro riscos), o batoque no alto e, na frente, a torneira e a escadinha.
      return [
        ...aro(largura * 0.86, altura * 0.86, 0, -hh * 0.1),
        ...[-0.66, -0.36, 0.16, 0.46].map((f) => linha(-hw * 0.62, hh * f, hw * 0.62)),
        ...aro(largura * 0.1, largura * 0.1, 0, -hh * 0.1),
        { x1: 0, y1: hh * 0.76, x2: 0, y2: hh * 0.96 },
        ...quadro(hw * 0.28, hh * 0.8, hw * 0.56, hh * 0.98),
      ]
    case 'anforasDeBarro': {
      // As três em pé (a roda do bojo e a boca no meio de cada uma) e a tombada na frente: o pé em ponta, o bojo, o pescoço fino e a boca.
      const menor = Math.min(largura, altura)
      const emPe: readonly (readonly [number, number, number])[] = [[-0.44, -0.42, 0.5], [0.47, -0.52, 0.4], [0.66, 0.13, 0.3]]
      return [
        ...emPe.flatMap(([x, y, r]) => [...aro(menor * r, menor * r, hw * x, hh * y), ...aro(menor * r * 0.36, menor * r * 0.36, hw * x, hh * y)]),
        ...fechado([[-hw * 0.9, hh * 0.62], [-hw * 0.24, hh * 0.3], [hw * 0.18, hh * 0.5], [hw * 0.66, hh * 0.52], [hw * 0.66, hh * 0.64], [hw * 0.18, hh * 0.68], [-hw * 0.24, hh * 0.9]]),
      ]
    }
    case 'cestoDeVime': {
      // A borda por dentro da parede, as duas alças em orelha (três traços de cada lado) e três maçãs no meio.
      const maca = Math.min(largura, altura) * 0.2
      return [
        ...aro(largura * 0.54, altura * 0.54),
        ...[-1, 1].flatMap((lado) => [
          { x1: lado * hw * 0.78, y1: -hh * 0.36, x2: lado * hw * 0.96, y2: -hh * 0.2 },
          { x1: lado * hw * 0.96, y1: -hh * 0.2, x2: lado * hw * 0.96, y2: hh * 0.2 },
          { x1: lado * hw * 0.96, y1: hh * 0.2, x2: lado * hw * 0.78, y2: hh * 0.36 },
        ]),
        ...aro(maca, maca, -maca * 0.46, -maca * 0.3),
        ...aro(maca, maca, maca * 0.5, -maca * 0.26),
        ...aro(maca, maca, 0, maca * 0.52),
      ]
    }
    case 'cofre': {
      // A moldura rebitada do tampo, a frente do corpo e a da porta saliente, a roda de segredo vista de cutelo (o eixo e a barra) e a bola da alavanca.
      const corpo = hh - altura * 0.19
      const porta = hh - altura * 0.105
      const bola = Math.min(largura, altura) * 0.07
      return [
        ...quadro(-hw * 0.8, -hh * 0.8, hw * 0.8, corpo - altura * 0.1),
        linha(-hw, corpo, hw),
        linha(-hw * 0.87, porta, hw * 0.87),
        { x1: hw * 0.09, y1: porta, x2: hw * 0.09, y2: hh * 0.95 },
        linha(-hw * 0.26, hh * 0.95, hw * 0.44),
        ...aro(bola, bola, -hw * 0.72, hh * 0.87),
      ]
    }
    case 'varalDeRoupa': {
      // Os dois postes nas pontas, a corda entre eles e as quatro roupas penduradas nela, de tamanhos desiguais (a calça com o vão das pernas).
      const corda = -hh * 0.5
      const poste = Math.min(altura * 0.36, largura * 0.08)
      return [
        ...aro(poste, poste, -hw + poste / 2, corda),
        ...aro(poste, poste, hw - poste / 2, corda),
        linha(-hw + poste, corda, hw - poste),
        ...quadro(-hw * 0.74, corda, -hw * 0.34, hh * 0.3),
        ...quadro(-hw * 0.26, corda, hw * 0.2, hh * 0.9),
        ...quadro(hw * 0.28, corda, hw * 0.5, hh * 0.72),
        { x1: hw * 0.39, y1: hh * 0.1, x2: hw * 0.39, y2: hh * 0.72 },
        ...quadro(hw * 0.58, corda, hw * 0.8, hh * 0.24),
      ]
    }
    case 'horta': {
      // A beira direita do canteiro (o resto é a silhueta), os sulcos entre as leiras, os repolhos na leira do fundo e o regador ao lado, com o bico para o fundo.
      const beira = hw * 0.7
      const repolho = Math.min(altura * 0.2, largura * 0.14)
      const regador = Math.min(altura * 0.16, largura * 0.11)
      return [
        { x1: beira, y1: -hh, x2: beira, y2: hh },
        ...[-0.5, 0, 0.5].map((f) => linha(-hw, hh * f, beira)),
        ...[-0.72, -0.3, 0.12].flatMap((f) => aro(repolho, repolho, hw * f, -hh * 0.75)),
        ...aro(regador, regador, hw * 0.85, hh * 0.42),
        { x1: hw * 0.85, y1: hh * 0.42 - regador / 2, x2: hw * 0.85, y2: -hh * 0.05 },
      ]
    }
    case 'canteiroDeFlores': {
      // A beira de dentro da borda de pedras (a de fora é a silhueta, em elipse) e quatro moitas redondas, de tamanhos desiguais, espalhadas na terra.
      const menor = Math.min(largura, altura)
      return [
        ...aro(largura * 0.8, altura * 0.74),
        ...aro(menor * 0.3, menor * 0.3, -hw * 0.42, -hh * 0.2),
        ...aro(menor * 0.28, menor * 0.28, hw * 0.34, -hh * 0.22),
        ...aro(menor * 0.3, menor * 0.3, hw * 0.1, hh * 0.3),
        ...aro(menor * 0.22, menor * 0.22, -hw * 0.34, hh * 0.36),
      ]
    }
    case 'muroBaixoDePedra': {
      // Ao longo do lado maior (como a imagem): as duas beiras da capa de lajes, de ponta a ponta, e as juntas entre as lajes, cada uma inclinada para um lado (a ponte de pedra tem as bordas rentes à beira e um fecho só, a prumo; o banco tem os braços e três ripas).
      const deitado = largura >= altura
      const meioC = deitado ? hw : hh
      const meiaL = deitado ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const capa = meiaL * 0.5
      const lajes = Math.max(2, Math.round((2 * meioC) / (Math.min(largura, altura) * 0.8)))
      const juntas: Traco[] = []
      for (let i = 1; i < lajes; i += 1) {
        const u = -meioC + (2 * meioC * i) / lajes
        const inclina = (i % 2 === 0 ? 1 : -1) * capa * 0.3
        juntas.push(traco(u - inclina, -capa, u + inclina, capa))
      }
      return [traco(-meioC, -capa, meioC, -capa), traco(-meioC, capa, meioC, capa), ...juntas]
    }
    case 'tocoDeArvore': {
      // A casca e o topo serrado (os dois aros, um dentro do outro), o anel do miolo um pouco fora do centro com a rachadura saindo dele, e quatro raízes abrindo da casca para o chão (o moinho de torre são três aros certinhos, sem raiz nem rachadura).
      const menor = Math.min(largura, altura)
      const raiz = (ang: number): Traco => ({ x1: Math.cos(ang) * menor * 0.29, y1: Math.sin(ang) * menor * 0.29, x2: Math.cos(ang + 0.12) * menor * 0.47, y2: Math.sin(ang + 0.12) * menor * 0.47 })
      return [
        ...aro(menor * 0.57, menor * 0.57),
        ...aro(menor * 0.45, menor * 0.45),
        ...aro(menor * 0.2, menor * 0.2, -menor * 0.02, menor * 0.02),
        { x1: -menor * 0.02, y1: menor * 0.02, x2: menor * 0.11, y2: menor * 0.2 },
        ...[-2.55, -0.2, 1, 2.55].map((ang) => raiz(ang)),
      ]
    }
    case 'carrinhoDeMao':
      // A caçamba (mais larga atrás), os dois cabos saindo para trás, os varais fechando na frente e, entre eles, a roda atravessada pelo eixo.
      return [
        ...fechado([[-hw * 0.55, -hh * 0.93], [hw * 0.45, -hh * 0.74], [hw * 0.45, hh * 0.74], [-hw * 0.55, hh * 0.93]]),
        { x1: -hw * 0.98, y1: -hh * 0.72, x2: -hw * 0.55, y2: -hh * 0.62 },
        { x1: -hw * 0.98, y1: hh * 0.72, x2: -hw * 0.55, y2: hh * 0.62 },
        { x1: hw * 0.45, y1: -hh * 0.4, x2: hw * 0.82, y2: -hh * 0.33 },
        { x1: hw * 0.45, y1: hh * 0.4, x2: hw * 0.82, y2: hh * 0.33 },
        ...quadro(hw * 0.5, -hh * 0.16, hw * 0.98, hh * 0.16),
        { x1: hw * 0.74, y1: -hh * 0.44, x2: hw * 0.74, y2: hh * 0.44 },
      ]
    case 'placaDeLoja':
      // De frente: o poste numa ponta, o braço saindo do alto dele com a mão-francesa, as duas correntes e a tabuleta pendurada, de cantos de baixo chanfrados.
      return [
        { x1: -hw * 0.8, y1: -hh, x2: -hw * 0.8, y2: hh },
        linha(-hw * 0.8, -hh * 0.72, hw * 0.92),
        { x1: -hw * 0.8, y1: hh * 0.1, x2: -hw * 0.3, y2: -hh * 0.72 },
        { x1: 0, y1: -hh * 0.72, x2: 0, y2: -hh * 0.36 },
        { x1: hw * 0.7, y1: -hh * 0.72, x2: hw * 0.7, y2: -hh * 0.36 },
        ...fechado([[-hw * 0.14, -hh * 0.36], [hw * 0.84, -hh * 0.36], [hw * 0.84, hh * 0.6], [hw * 0.68, hh * 0.9], [hw * 0.02, hh * 0.9], [-hw * 0.14, hh * 0.6]]),
      ]
    case 'cruzDeMadeira': {
      // Em pé, de frente: o poste e a travessa larga no alto (a cruz em T), a coroa de flores pendurada no cruzamento e o monte de terra no pé (o espantalho tem o chapéu e a cabeça; a lápide é um risco só).
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.12, -hh * 0.94, hw * 0.12, hh * 0.62),
        ...quadro(-hw * 0.86, -hh * 0.84, hw * 0.86, -hh * 0.6),
        ...aro(menor * 0.36, menor * 0.36, 0, -hh * 0.24),
        ...aro(largura * 0.92, altura * 0.28, 0, hh * 0.72),
      ]
    }
    case 'anjoDePedra': {
      // Em pé, de frente: as duas asas fechadas subindo acima da cabeça baixa, o manto abrindo até o pé e o pedestal com a placa (a estátua é vista de cima, com a espada e sem asas).
      const menor = Math.min(largura, altura)
      return [
        ...fechado([[-hw * 0.18, -hh * 0.36], [-hw * 0.42, -hh * 0.98], [-hw * 0.8, -hh * 0.62], [-hw * 0.62, hh * 0.22]]),
        ...fechado([[hw * 0.18, -hh * 0.36], [hw * 0.42, -hh * 0.98], [hw * 0.8, -hh * 0.62], [hw * 0.62, hh * 0.22]]),
        ...aro(menor * 0.2, menor * 0.2, 0, -hh * 0.5),
        ...fechado([[-hw * 0.18, -hh * 0.34], [hw * 0.18, -hh * 0.34], [hw * 0.32, hh * 0.26], [-hw * 0.32, hh * 0.26]]),
        ...quadro(-hw * 0.72, hh * 0.26, hw * 0.72, hh * 0.96),
        linha(-hw * 0.36, hh * 0.6, hw * 0.36),
      ]
    }
    case 'cercaDeFerro': {
      // Ao longo do lado maior (como a imagem): um pilarete quadrado em cada ponta, a travessa entre eles e as barras atravessadas nela (o arco do portão tem postes compridos e a trave sem barras; o muro baixo, as duas beiras da capa com as juntas tortas).
      const deitada = largura >= altura
      const meioC = deitada ? hw : hh
      const meiaL = deitada ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitada ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const p = meiaL * 0.9
      const pilarete = (u: number): Traco[] => [traco(u - p, -p, u + p, -p), traco(u + p, -p, u + p, p), traco(u + p, p, u - p, p), traco(u - p, p, u - p, -p)]
      const barras = Math.max(3, Math.round((2 * meioC - 4 * p) / (meiaL * 1.2)))
      const vao = (2 * meioC - 4 * p) / (barras + 1)
      return [
        ...pilarete(-meioC + p),
        ...pilarete(meioC - p),
        traco(-meioC + 2 * p, 0, meioC - 2 * p, 0),
        ...Array.from({ length: barras }, (_, i) => -meioC + 2 * p + vao * (i + 1)).map((u) => traco(u, -meiaL * 0.55, u, meiaL * 0.55)),
      ]
    }
    case 'paCravada': {
      // De frente, como a imagem: a meia-lua do monte de terra sobre a linha do chão, a lâmina saindo do alto dele, o cabo e o punho em D (a cova é um oval com o risco no meio; a lápide, uma linha só).
      const chao = hh * 0.72
      const monte = aro(largura * 0.88, altura * 0.66, 0, chao).filter((t) => Math.max(t.y1, t.y2) <= chao + 0.5)
      return [
        linha(-hw * 0.95, chao, hw * 0.95),
        ...monte,
        ...quadro(-hw * 0.15, -hh * 0.3, hw * 0.15, hh * 0.08),
        { x1: 0, y1: -hh * 0.3, x2: 0, y2: -hh * 0.72 },
        ...fechado([[-hw * 0.16, -hh * 0.95], [hw * 0.16, -hh * 0.95], [0, -hh * 0.72]]),
      ]
    }
    case 'velasEOferendas': {
      // O pano no meio com a tigela e o pão, e as sete velas em roda, cada uma um aro pequeno (o candelabro de chão tem o mastro no meio e cinco velas iguais em anel; o altar, o tampo, o degrau e o pano atravessado).
      const menor = Math.min(largura, altura)
      const velas: readonly (readonly [number, number])[] = [[-0.71, -0.56], [0.03, -0.71], [0.67, -0.54], [0.76, 0.19], [0.45, 0.69], [-0.32, 0.73], [-0.76, 0.15]]
      return [
        ...quadro(-hw * 0.61, -hh * 0.49, hw * 0.59, hh * 0.57),
        ...aro(menor * 0.21, menor * 0.21, -hw * 0.2, -hh * 0.14),
        ...aro(menor * 0.2, menor * 0.17, hw * 0.22, hh * 0.06),
        ...velas.flatMap(([fx, fy]) => aro(menor * 0.08, menor * 0.08, fx * hw, fy * hh)),
      ]
    }
    case 'arvoreSeca': {
      // De cima: o nó do tronco no meio, com o oco, cinco galhos abrindo em estrela desigual até a borda, cada um com a forquilha na ponta, e um sexto quebrado, curto (o toco de árvore tem os aros do topo serrado e quatro raízes curtas).
      // A estrela inteira em 0,89 do menor lado: a forquilha do galho mais longo chega a 0,56 dele e passava da pegada (0,15 px na pegada estreita de 40 x 80; até 4 px no tamanho de partida); assim cabe no círculo inscrito.
      const menor = Math.min(largura, altura) * 0.89
      const em = (ang: number, r: number): [number, number] => [Math.cos(ang) * menor * r, Math.sin(ang) * menor * r]
      const galho = (ang: number, alcance: number): Traco[] => {
        const [[x0, y0], [x1, y1]] = [em(ang, 0.1), em(ang, alcance)]
        const dente = (lado: number): Traco => ({ x1, y1, x2: x1 + em(ang + lado * 0.5, 0.1)[0], y2: y1 + em(ang + lado * 0.5, 0.1)[1] })
        return [{ x1: x0, y1: y0, x2: x1, y2: y1 }, dente(-1), dente(1)]
      }
      return [
        ...aro(menor * 0.2, menor * 0.2),
        ...aro(menor * 0.07, menor * 0.07),
        ...[[-1.95, 0.44], [-0.8, 0.47], [0.25, 0.42], [1.3, 0.46], [2.2, 0.41]].flatMap(([ang, alcance]) => galho(ang, alcance)),
        galho(2.95, 0.24)[0],
      ]
    }
    case 'balancaDeMercador': {
      // A beira do caixote, os dois pratos grandes com o travessão de um gancho ao outro, o pé redondo da coluna no meio e a escadinha de quatro pesos, do maior ao menor, na frente (a balancinha da banca de frutas é um detalhe pequeno num canto dela, sem pé nem pesos).
      const prato = Math.min(largura * 0.29, altura * 0.42)
      const peso = Math.min(largura * 0.118, altura * 0.168)
      return [
        ...quadro(-hw * 0.96, -hh * 0.92, hw * 0.96, hh * 0.92),
        ...aro(prato, prato, -hw * 0.57, -hh * 0.13),
        ...aro(prato, prato, hw * 0.57, -hh * 0.13),
        linha(-hw * 0.57, -hh * 0.13, hw * 0.57),
        ...aro(prato * 0.63, prato * 0.63, 0, -hh * 0.13),
        ...[1, 0.85, 0.7, 0.55].flatMap((f, i) => aro(peso * f, peso * f, -hw * (0.63 - i * 0.23), hh * 0.61)),
      ]
    }
    case 'tendaDeAdivinha': {
      // A beira redonda do telhado, as emendas dos doze gomos até o mastro no meio, as quatro cordas até as estacas dos cantos e o tapete que sai da porta, ao sul (o toldo é um quadro listrado com as estacas nos cantos, sem círculo).
      const emenda = (i: number): number => Math.PI / 2 + Math.PI / 12 + (i * Math.PI) / 6
      return [
        ...aro(largura * 0.86, altura * 0.86),
        ...Array.from({ length: 12 }, (_, i) => ({ x1: 0, y1: 0, x2: hw * 0.86 * Math.cos(emenda(i)), y2: hh * 0.86 * Math.sin(emenda(i)) })),
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ x1: sx * hw * 0.61, y1: sy * hh * 0.61, x2: sx * hw * 0.92, y2: sy * hh * 0.92 }))),
        ...quadro(-hw * 0.11, hh * 0.84, hw * 0.11, hh * 0.97),
      ]
    }
    case 'gaiolaComAves': {
      // A beira da gaiola, as duas ripas compridas e a travessa do teto (seis vãos), as três galinhas vistas de cima nos vãos, a gaiolinha dos pombos no canto de trás e o cocho comprido na frente (a grade sem as aves e a gaiolinha lia como um engradado).
      const galinhas: readonly (readonly [number, number])[] = [[-0.44, 0], [0.44, 0], [-0.41, 0.55]]
      return [
        ...quadro(-hw * 0.93, -hh * 0.88, hw * 0.93, hh * 0.88),
        linha(-hw * 0.93, -hh * 0.29, hw * 0.93),
        linha(-hw * 0.93, hh * 0.29, hw * 0.93),
        { x1: 0, y1: -hh * 0.88, x2: 0, y2: hh * 0.88 },
        ...galinhas.flatMap(([fx, fy]) => aro(hw * 0.5, hh * 0.33, hw * fx, hh * fy)),
        ...quadro(hw * 0.11, -hh * 0.86, hw * 0.82, -hh * 0.16),
        ...quadro(hw * 0.19, hh * 0.44, hw * 0.67, hh * 0.59),
      ]
    }
    case 'rolosDeTecido': {
      // A mesa baixa com a pilha (as divisas de três rolos), o pano que cai da beira e se amontoa no chão, o caixote com os dois rolos em pé de trás e os panos dobrados no canto.
      const rolo = Math.min(largura * 0.12, altura * 0.18)
      return [
        ...quadro(-hw * 0.98, -hh * 0.98, hw * 0.28, hh * 0.24),
        linha(-hw * 0.94, -hh * 0.6, 0),
        linha(-hw * 0.94, -hh * 0.24, 0),
        ...fechado([[-hw * 0.84, hh * 0.24], [-hw * 0.2, hh * 0.24], [-hw * 0.12, hh * 0.94], [-hw * 0.96, hh * 0.94]]),
        ...quadro(hw * 0.39, -hh * 0.9, hw * 0.98, 0),
        ...aro(rolo, rolo, hw * 0.54, -hh * 0.66),
        ...aro(rolo, rolo, hw * 0.83, -hh * 0.66),
        ...quadro(hw * 0.33, hh * 0.24, hw * 0.93, hh * 0.94),
      ]
    }
    case 'palcoDeBardo': {
      // O tablado com as linhas dos cavaletes de lado, a cortina franzida no fundo (a beira em zigue-zague), a trave de poste a poste, o degrau na frente e o banquinho no canto de trás.
      const banquinho = Math.min(largura, altura) * 0.1
      const pregas = [-0.92, -0.69, -0.46, -0.23, 0, 0.23, 0.46, 0.69, 0.92]
      return [
        ...quadro(-hw * 0.95, -hh * 0.775, hw * 0.95, hh * 0.6),
        linha(-hw * 0.95, -hh * 0.95, hw * 0.95),
        ...pregas.slice(1).map((f, i) => ({ x1: hw * pregas[i], y1: -hh * (i % 2 === 0 ? 0.8 : 0.88), x2: hw * f, y2: -hh * (i % 2 === 0 ? 0.88 : 0.8) })),
        { x1: -hw * 0.68, y1: -hh * 0.775, x2: -hw * 0.68, y2: hh * 0.6 },
        { x1: hw * 0.68, y1: -hh * 0.775, x2: hw * 0.68, y2: hh * 0.6 },
        ...quadro(-hw * 0.2, hh * 0.6, hw * 0.2, hh * 0.8),
        ...aro(banquinho, banquinho, -hw * 0.7, -hh * 0.52),
      ]
    }
    case 'barrilDePeixe': {
      // O aro do barril aberto e a boca, os peixes em roda (um traço por peixe, da parede para o meio), a tampa encostada e o puçá com o cabo.
      const menor = Math.min(largura, altura)
      const cx = -hw * 0.12
      const cy = -hh * 0.14
      return [
        ...aro(largura * 0.7, altura * 0.7, cx, cy),
        ...aro(largura * 0.5, altura * 0.5, cx, cy),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i * Math.PI) / 4 + 0.35
          return { x1: cx + Math.cos(a) * largura * 0.22, y1: cy + Math.sin(a) * altura * 0.22, x2: cx + Math.cos(a) * largura * 0.08, y2: cy + Math.sin(a) * altura * 0.08 }
        }),
        ...fechado([[hw * 0.67, -hh * 0.1], [hw * 0.95, hh * 0.17], [hw * 0.19, hh * 0.93], [-hw * 0.08, hh * 0.66]]),
        ...aro(menor * 0.22, menor * 0.22, -hw * 0.62, hh * 0.7),
        { x1: -hw * 0.72, y1: hh * 0.5, x2: -hw * 0.95, y2: -hh * 0.2 },
      ]
    }
    case 'fole':
      // De cima: a orla do couro em volta da tábua em pera, a cabeça, o bico afinando para a direita e a alavanca atravessada.
      return [
        ...fechado([[-hw * 0.97, 0], [-hw * 0.8, -hh * 0.66], [-hw * 0.43, -hh * 0.76], [-hw * 0.05, -hh * 0.58], [hw * 0.36, -hh * 0.29], [hw * 0.36, hh * 0.29], [-hw * 0.05, hh * 0.58], [-hw * 0.43, hh * 0.76], [-hw * 0.8, hh * 0.66]]),
        ...fechado([[-hw * 0.84, 0], [-hw * 0.72, -hh * 0.43], [-hw * 0.43, -hh * 0.52], [-hw * 0.05, -hh * 0.41], [hw * 0.36, -hh * 0.23], [hw * 0.36, hh * 0.23], [-hw * 0.05, hh * 0.41], [-hw * 0.43, hh * 0.52], [-hw * 0.72, hh * 0.43]]),
        ...fechado([[hw * 0.3, -hh * 0.32], [hw * 0.5, -hh * 0.25], [hw * 0.5, hh * 0.25], [hw * 0.3, hh * 0.32]]),
        { x1: hw * 0.5, y1: -hh * 0.17, x2: hw * 0.96, y2: -hh * 0.09 },
        { x1: hw * 0.5, y1: hh * 0.17, x2: hw * 0.96, y2: hh * 0.09 },
        { x1: -hw * 0.95, y1: hh * 0.02, x2: hw * 0.08, y2: -hh * 0.42 },
      ]
    case 'manequimComArmadura':
      // De frente: o elmo, a travessa dos ombros com as duas ombreiras, o peitoral afinando na cintura, o poste na base e o escudo encostado.
      return [
        ...aro(largura * 0.24, altura * 0.26, 0, -hh * 0.74),
        linha(-hw * 0.78, -hh * 0.42, hw * 0.78),
        ...aro(largura * 0.24, altura * 0.18, -hw * 0.42, -hh * 0.42),
        ...aro(largura * 0.24, altura * 0.18, hw * 0.42, -hh * 0.42),
        ...fechado([[-hw * 0.38, -hh * 0.5], [hw * 0.38, -hh * 0.5], [hw * 0.32, hh * 0.04], [hw * 0.34, hh * 0.3], [-hw * 0.34, hh * 0.3], [-hw * 0.32, hh * 0.04]]),
        { x1: 0, y1: hh * 0.3, x2: 0, y2: hh * 0.62 },
        ...quadro(-hw * 0.52, hh * 0.62, hw * 0.52, hh * 0.86),
        ...fechado([[hw * 0.18, hh * 0.32], [hw * 0.64, hh * 0.38], [hw * 0.58, hh * 0.68], [hw * 0.36, hh * 0.86], [hw * 0.2, hh * 0.62]]),
      ]
    case 'pilhaDeLingotes':
      // De cima: o estrado, as duas barras de cima com a emenda no meio, as duas de través da camada do meio, a fileira de cobre na frente e a barra caída ao lado.
      return [
        ...quadro(-hw * 0.98, -hh * 0.96, hw * 0.5, hh * 0.96),
        ...quadro(-hw * 0.53, -hh * 0.32, hw * 0.06, hh * 0.32),
        linha(-hw * 0.53, 0, hw * 0.06),
        ...quadro(-hw * 0.83, -hh * 0.42, -hw * 0.63, hh * 0.42),
        ...quadro(hw * 0.15, -hh * 0.42, hw * 0.35, hh * 0.42),
        ...quadro(-hw * 0.85, hh * 0.56, hw * 0.38, hh * 0.84),
        ...fechado([[hw * 0.7, -hh * 0.36], [hw * 0.97, hh * 0.39], [hw * 0.79, hh * 0.52], [hw * 0.52, -hh * 0.23]]),
      ]
    case 'serra':
      // A tora deitada (as duas beiras), os dois cavaletes em X cruzando por baixo dela com os pés abertos para fora, e o traçador de través perto da ponta da frente, com o cabo em cada ponta (os troncos são toras soltas, sem cavalete; o cocho é a roda comprida entre duas beiras).
      return [
        linha(-hw * 0.89, -hh * 0.49, hw * 0.8),
        linha(-hw * 0.89, hh * 0.13, hw * 0.8),
        ...[[-0.43, -1], [0.14, 1]].flatMap(([x, fora]) => [
          { x1: hw * (x + fora * 0.13), y1: hh * 0.61, x2: hw * (x - fora * 0.1), y2: -hh * 0.77 },
          { x1: hw * (x + fora * 0.13), y1: -hh * 0.97, x2: hw * (x - fora * 0.1), y2: hh * 0.41 },
        ]),
        { x1: hw * 0.48, y1: -hh * 0.86, x2: hw * 0.48, y2: hh * 0.96 },
        linha(hw * 0.45, -hh * 0.86, hw * 0.64),
        linha(hw * 0.45, hh * 0.96, hw * 0.64),
      ]
    case 'galinheiro': {
      // De cima: a casinha no fundo à esquerda (o telhado, com a cumeeira de lado a lado), a rampa saindo da frente dela, o ninho no canto do fundo à direita e as três galinhas soltas no terreiro (a cerca é a silhueta; a gaiola com aves é a grade de seis vãos com a gaiolinha e o cocho).
      const galinha = Math.min(largura * 0.1, altura * 0.12)
      const galinhas: readonly (readonly [number, number])[] = [[0.12, -0.2], [0.6, 0.32], [-0.28, 0.68]]
      return [
        ...quadro(-hw * 0.93, -hh * 0.86, -hw * 0.12, 0),
        linha(-hw * 0.93, -hh * 0.43, -hw * 0.12),
        ...quadro(-hw * 0.59, 0, -hw * 0.46, hh * 0.56),
        ...aro(galinha * 1.3, galinha * 1.3, hw * 0.74, -hh * 0.6),
        ...galinhas.flatMap(([x, y]) => aro(galinha * 1.6, galinha, hw * x, hh * y)),
      ]
    }
    case 'colmeia': {
      // De cima: a espiral do cortiço (duas voltas e meia, da beira da base até o pegador), fora do meio do banco redondo (a silhueta), e o favo cortado na frente, à direita (a mesa redonda e o vaso são uma roda só, no meio).
      const raio = Math.min(largura, altura) * 0.3
      const espira = (t: number): readonly [number, number] => [-hw * 0.16 + raio * (1 - 0.8 * t) * Math.cos(t * 5 * Math.PI), -hh * 0.19 + raio * (1 - 0.8 * t) * Math.sin(t * 5 * Math.PI)]
      return [
        ...Array.from({ length: 40 }, (_, i): Traco => {
          const [x1, y1] = espira(i / 40)
          const [x2, y2] = espira((i + 1) / 40)
          return { x1, y1, x2, y2 }
        }),
        ...aro(largura * 0.22, altura * 0.14, hw * 0.44, hh * 0.42),
      ]
    }
    case 'arado':
      // O balancim de través na frente, a corrente e o timão numa linha só até o corpo, a relha com a aiveca abrindo para um lado e as duas rabiças abrindo para trás, com a travessa entre elas (o carrinho de mão tem a caçamba e a roda).
      return [
        { x1: -hw * 0.92, y1: -hh * 0.54, x2: -hw * 0.92, y2: hh * 0.68 },
        linha(-hw * 0.92, hh * 0.07, hw * 0.38),
        ...fechado([[hw * 0.07, hh * 0.16], [hw * 0.27, -hh * 0.25], [hw * 0.64, -hh * 0.56], [hw * 0.65, -hh * 0.48], [hw * 0.31, hh * 0.18]]),
        { x1: hw * 0.3, y1: hh * 0.03, x2: hw * 0.95, y2: -hh * 0.52 },
        { x1: hw * 0.34, y1: hh * 0.17, x2: hw * 0.97, y2: hh * 0.7 },
        { x1: hw * 0.69, y1: -hh * 0.3, x2: hw * 0.72, y2: hh * 0.49 },
      ]
    case 'tocoComMachado': {
      // O cepo (um aro só: sem o aro da casca, o miolo, a rachadura e as raízes do toco de árvore), a cabeça do machado cravada nele com o fio para o alto à esquerda, o cabo comprido saindo do cepo para baixo à esquerda e três achas em volta.
      const R = Math.min(hw, hh)
      const cx = hw * 0.1
      const cy = -hh * 0.12
      const acha = (x: number, y: number, comp: number, ang: number): Traco => ({ x1: hw * x - Math.cos(ang) * R * comp * 0.5, y1: hh * y - Math.sin(ang) * R * comp * 0.5, x2: hw * x + Math.cos(ang) * R * comp * 0.5, y2: hh * y + Math.sin(ang) * R * comp * 0.5 })
      return [
        ...aro(R * 1.16, R * 1.16, cx, cy),
        ...fechado([[cx + R * 0.1, cy], [cx - R * 0.06, cy + R * 0.14], [cx - R * 0.22, cy - R * 0.05], [cx - R * 0.41, cy - R * 0.13], [cx - R * 0.12, cy - R * 0.36], [cx - R * 0.05, cy - R * 0.18]]),
        { x1: cx - R * 0.16, y1: cy + R * 0.02, x2: cx - R * 0.95, y2: cy + R * 0.64 },
        acha(0.41, 0.71, 0.66, -0.18),
        acha(0.84, -0.07, 0.55, 1.42),
        acha(-0.66, -0.64, 0.5, 0.6),
      ]
    }
    case 'plantacaoEmFileiras': {
      // Ao longo do lado maior (como a imagem): os sulcos entre as cinco leiras, quase de beira a beira, e as mudas de cada leira em xis, desencontradas de uma leira para a outra (a horta tem a beira do canteiro, os repolhos e o regador; o campinho, a linha e o círculo do meio).
      const deitado = largura >= altura
      const meioC = (deitado ? hw : hh) * 0.92
      const meiaL = (deitado ? hh : hw) * 0.92
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const leiras = 5
      const pes = 7
      const passo = (2 * meiaL) / leiras
      const muda = passo * 0.22
      return [
        ...Array.from({ length: leiras - 1 }, (_, i) => traco(-meioC, -meiaL + (i + 1) * passo, meioC, -meiaL + (i + 1) * passo)),
        ...Array.from({ length: leiras * pes }, (_, k) => k).flatMap((k) => {
          const v = -meiaL + (Math.floor(k / pes) + 0.5) * passo
          const u = -meioC + (((k % pes) + 0.5 + (Math.floor(k / pes) % 2) * 0.5) * 2 * meioC) / (pes + 0.5)
          return [traco(u - muda, v - muda, u + muda, v + muda), traco(u - muda, v + muda, u + muda, v - muda)]
        }),
      ]
    }
    case 'carrocaQuebrada':
      // De cima: a caçamba arriada com a face do lado alto, a roda presa de viés por cima da borda, a roda solta deitada, o varal inteiro com a travessa, o toco do que rachou e o caixote.
      return [
        ...fechado([[-hw * 0.51, -hh * 0.88], [hw * 0.78, -hh * 0.78], [hw * 0.73, hh * 0.34], [-hw * 0.56, hh * 0.23]]),
        { x1: -hw * 0.51, y1: -hh * 0.76, x2: hw * 0.77, y2: -hh * 0.66 },
        ...aro(hw * 0.54, hh * 0.34, hw * 0.18, -hh * 0.74),
        ...aro(hw * 0.54, hh * 0.71, -hw * 0.59, hh * 0.5),
        { x1: -hw * 0.97, y1: -hh * 0.5, x2: -hw * 0.53, y2: -hh * 0.47 },
        { x1: -hw * 0.97, y1: -hh * 0.61, x2: -hw * 0.93, y2: -hh * 0.12 },
        { x1: -hw * 0.54, y1: -hh * 0.07, x2: -hw * 0.76, y2: -hh * 0.08 },
        ...fechado([[hw * 0.67, hh * 0.32], [hw * 0.99, hh * 0.46], [hw * 0.9, hh * 0.82], [hw * 0.58, hh * 0.68]]),
      ]
    case 'barrilQuebrado':
      // De cima: o bojo do barril de pé, o aro amassado no alto à direita e as cinco aduelas caídas em leque.
      return [
        ...aro(hw * 0.94, hh * 0.94, -hw * 0.36, -hh * 0.32),
        ...aro(hw * 0.72, hh * 0.72, hw * 0.56, -hh * 0.6),
        { x1: -hw * 0.02, y1: -hh * 0.43, x2: hw * 0.79, y2: -hh * 0.67 },
        { x1: -hw * 0.01, y1: -hh * 0.24, x2: hw * 0.86, y2: -hh * 0.02 },
        { x1: -hw * 0.11, y1: -hh * 0.06, x2: hw * 0.38, y2: hh * 0.44 },
        { x1: -hw * 0.29, y1: hh * 0.03, x2: -hw * 0.11, y2: hh * 0.87 },
        { x1: -hw * 0.49, y1: hh * 0.02, x2: -hw * 0.75, y2: hh * 0.69 },
      ]
    case 'caixaQuebrada':
      // De cima: o caixote aberto (arrombado no canto da frente à direita), o pedaço da tampa caído dentro, o pedaço
      // de baixo dela na frente com o pé do X, o pedaço da parede da direita e a tábua da moldura atrás.
      return [
        { x1: -hw * 0.155, y1: hh * 0.667, x2: -hw * 0.667, y2: hh * 0.667 },
        { x1: -hw * 0.667, y1: hh * 0.667, x2: -hw * 0.667, y2: -hh * 0.667 },
        { x1: -hw * 0.667, y1: -hh * 0.667, x2: hw * 0.667, y2: -hh * 0.667 },
        { x1: hw * 0.667, y1: -hh * 0.667, x2: hw * 0.667, y2: hh * 0.155 },
        ...fechado([[-hw * 0.351, -hh * 0.461], [hw * 0.343, -hh * 0.064], [hw * 0.111, hh * 0.341], [-hw * 0.583, -hh * 0.057]]),
        ...fechado([[-hw * 0.113, hh * 0.542], [hw * 0.871, hh * 0.365], [hw * 0.952, hh * 0.817], [-hw * 0.031, hh * 0.996]]),
        { x1: hw * 0.416, y1: hh * 0.446, x2: hw * 0.69, y2: hh * 0.635 },
        ...fechado([[hw * 0.707, -hh * 0.573], [hw * 0.998, -hh * 0.559], [hw * 0.963, hh * 0.173], [hw * 0.672, hh * 0.159]]),
        { x1: -hw * 0.521, y1: -hh * 0.913, x2: hw * 0.622, y2: -hh * 0.798 },
      ]
    case 'vigaCaida':
      // De cima: as duas metades da viga, cada uma acabando nas lascas que se cruzam no meio, e a trave cruzada por cima da da direita.
      return [
        ...fechado([[-hw * 0.92, -hh * 0.84], [-hw * 0.2, -hh * 0.33], [hw * 0.04, hh * 0.04], [-hw * 0.26, hh * 0.03], [-hw * 0.98, -hh * 0.48]]),
        ...fechado([[hw * 0.96, hh * 0.11], [hw * 0.22, -hh * 0.07], [-hw * 0.04, hh * 0.06], [hw * 0.19, hh * 0.31], [hw * 0.94, hh * 0.49]]),
        ...fechado([[hw * 0.14, -hh * 0.89], [hw * 0.49, hh * 0.6], [hw * 0.62, hh * 0.84], [hw * 0.61, hh * 0.49], [hw * 0.26, -hh]]),
      ]
    case 'armaduraEnferrujada': {
      // Espalhada no chão: o peitoral de ombros largos, o elmo redondo tombado com a fresta em T, a ombreira solta no canto e a espada partida em dois pedaços embaixo.
      // A ombreira fica a 0,73 da meia largura (a ficha dava 0,78): esticada em pé, a roda dela, medida pelo lado
      // menor, chega a 0,26 da meia largura e passava da beira da pegada (`mobilia.test.ts`, todo traço cabe).
      const menor = Math.min(largura, altura)
      return [
        ...fechado([[-hw * 0.5, -hh * 0.5], [hw * 0.1, -hh * 0.5], [hw * 0.02, hh * 0.35], [-hw * 0.42, hh * 0.35]]),
        ...aro(menor * 0.36, menor * 0.36, hw * 0.52, -hh * 0.36),
        linha(hw * 0.44, -hh * 0.36, hw * 0.6),
        { x1: hw * 0.52, y1: -hh * 0.36, x2: hw * 0.52, y2: -hh * 0.12 },
        ...aro(menor * 0.26, menor * 0.16, -hw * 0.73, -hh * 0.62),
        { x1: -hw * 0.7, y1: hh * 0.72, x2: -hw * 0.34, y2: hh * 0.78 },
        { x1: -hw * 0.24, y1: hh * 0.82, x2: hw * 0.1, y2: hh * 0.86 },
      ]
    }
    case 'mesaDeJogo': {
      // O tampo da mesa, o tabuleiro quadrado no meio dividido em quatro casas grandes e os dois banquinhos redondos puxados, um de cada lado, em alturas diferentes.
      const menor = Math.min(largura, altura)
      const t = menor * 0.19
      return [
        ...quadro(-hw * 0.6, -hh * 0.7, hw * 0.6, hh * 0.62),
        ...quadro(-t, -hh * 0.1 - t, t, -hh * 0.1 + t),
        linha(-t, -hh * 0.1, t),
        { x1: 0, y1: -hh * 0.1 - t, x2: 0, y2: -hh * 0.1 + t },
        ...aro(menor * 0.2, menor * 0.2, -hw * 0.78, hh * 0.14),
        ...aro(menor * 0.2, menor * 0.2, hw * 0.78, -hh * 0.24),
      ]
    }
    case 'ringueDeLuta': {
      // De cima: o tablado, o quadro das cordas de poste a poste, os quatro postes nos cantos e o círculo pintado no meio da lona.
      const poste = Math.min(largura, altura) * 0.06
      const cantos: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]]
      return [
        ...quadro(-hw * 0.97, -hh * 0.97, hw * 0.97, hh * 0.97),
        ...quadro(-hw * 0.76, -hh * 0.76, hw * 0.76, hh * 0.76),
        ...cantos.flatMap(([sx, sy]) => aro(poste, poste, sx * hw * 0.76, sy * hh * 0.76)),
        ...aro(largura * 0.28, altura * 0.28),
      ]
    }
    case 'balanco': {
      // De cima: a trave de ponta a ponta, os dois cavaletes abertos nas pontas (um pé para a frente, outro para trás) e as duas tábuas puxadas para a frente da trave, cada uma presa por duas cordas.
      const assentos: readonly (readonly [number, number])[] = [[-0.32, 0.63], [0.32, 0.36]]
      return [
        linha(-hw * 0.92, 0, hw * 0.92),
        ...[-1, 1].flatMap((l): Traco[] => [{ x1: l * hw * 0.82, y1: 0, x2: l * hw * 0.93, y2: hh * 0.8 }, { x1: l * hw * 0.82, y1: 0, x2: l * hw * 0.71, y2: -hh * 0.8 }]),
        ...assentos.flatMap(([x, y]): Traco[] => [
          ...quadro(hw * (x - 0.15), hh * (y - 0.1), hw * (x + 0.15), hh * (y + 0.1)),
          { x1: hw * (x - 0.12), y1: 0, x2: hw * (x - 0.12), y2: hh * (y - 0.1) },
          { x1: hw * (x + 0.12), y1: 0, x2: hw * (x + 0.12), y2: hh * (y - 0.1) },
        ]),
      ]
    }
    case 'mesaDeSinuca': {
      // De cima: a moldura e o pano, as seis caçapas (nos cantos e no meio das bordas compridas), o triângulo das bolas no pé e um taco em diagonal na cabeceira.
      const boca = Math.min(largura, altura) * 0.11
      const bocas: readonly (readonly [number, number])[] = [[-0.79, -0.74], [0, -0.77], [0.79, -0.74], [-0.79, 0.74], [0, 0.77], [0.79, 0.74]]
      return [
        ...quadro(-hw * 0.9, -hh * 0.94, hw * 0.9, hh * 0.94),
        ...quadro(-hw * 0.78, -hh * 0.71, hw * 0.78, hh * 0.71),
        ...bocas.flatMap(([fx, fy]) => aro(boca, boca, hw * fx, hh * fy)),
        ...fechado([[hw * 0.37, 0], [hw * 0.56, -hh * 0.19], [hw * 0.56, hh * 0.19]]),
        { x1: -hw * 0.72, y1: hh * 0.55, x2: -hw * 0.02, y2: -hh * 0.1 },
      ]
    }
    case 'ancora': {
      // De cima, deitada: a haste do olho à cruz, a argola na ponta de trás, o cepo atravessado logo depois dela, o arco dos braços e as duas unhas em ponta de pá (a corrente fica de fora: o glifo é a âncora).
      const menor = Math.min(altura, largura / 1.5)
      const raio = altura * 0.37
      const cx = largura * 0.4 - raio
      const abre = 1.4
      const passos = 6
      return [
        linha(-largura * 0.3, 0, largura * 0.4),
        ...aro(menor * 0.25, menor * 0.25, -largura * 0.3 - menor * 0.089, 0),
        { x1: -largura * 0.16, y1: -altura * 0.47, x2: -largura * 0.16, y2: altura * 0.47 },
        ...Array.from({ length: passos }, (_, i) => {
          const a0 = -abre + (2 * abre * i) / passos
          const a1 = -abre + (2 * abre * (i + 1)) / passos
          return { x1: cx + Math.cos(a0) * raio, y1: Math.sin(a0) * raio, x2: cx + Math.cos(a1) * raio, y2: Math.sin(a1) * raio }
        }),
        ...[-1, 1].flatMap((lado) => {
          const ex = cx + Math.cos(abre) * raio
          const ey = lado * Math.sin(abre) * raio
          const fx = -Math.sin(abre)
          const fy = lado * Math.cos(abre)
          const ox = Math.cos(abre)
          const oy = lado * Math.sin(abre)
          return fechado([
            [ex + fx * menor * 0.118, ey + fy * menor * 0.118],
            [ex - fx * menor * 0.1 + ox * menor * 0.098, ey - fy * menor * 0.1 + oy * menor * 0.098],
            [ex - fx * menor * 0.1 - ox * menor * 0.098, ey - fy * menor * 0.1 - oy * menor * 0.098],
          ])
        }),
      ]
    }
    case 'cordasEnroladas': {
      // A espiral do rolo grande, a corda dele até o cabeço (o chapéu e a chapa), o rolo menor em duas voltas desencontradas e a ponta solta com o nó (o alvo tem anéis fechados; aqui é uma espiral aberta).
      const menor = Math.min(largura, altura)
      const cx = -hw * 0.29
      const cy = -hh * 0.07
      const passos = 36
      const voltas = 3
      return [
        ...Array.from({ length: passos }, (_, i) => {
          const t0 = i / passos
          const t1 = (i + 1) / passos
          const r0 = menor * (0.07 + 0.22 * t0)
          const r1 = menor * (0.07 + 0.22 * t1)
          const a0 = t0 * voltas * 2 * Math.PI
          const a1 = t1 * voltas * 2 * Math.PI
          return { x1: cx + Math.cos(a0) * r0, y1: cy + Math.sin(a0) * r0, x2: cx + Math.cos(a1) * r1, y2: cy + Math.sin(a1) * r1 }
        }),
        { x1: cx + menor * 0.24, y1: cy - menor * 0.17, x2: hw * 0.68 - menor * 0.12, y2: -hh * 0.66 + menor * 0.08 },
        ...aro(menor * 0.2, menor * 0.2, hw * 0.68, -hh * 0.66),
        ...quadro(hw * 0.68 - menor * 0.14, -hh * 0.66 - menor * 0.14, hw * 0.68 + menor * 0.14, -hh * 0.66 + menor * 0.14),
        ...aro(menor * 0.34, menor * 0.34, hw * 0.5, hh * 0.52),
        ...aro(menor * 0.3, menor * 0.32, hw * 0.46, hh * 0.47),
        { x1: hw * 0.33, y1: hh * 0.72, x2: -hw * 0.5, y2: hh * 0.82 },
        ...aro(menor * 0.1, menor * 0.1, -hw * 0.57, hh * 0.82),
        { x1: -hw * 0.62, y1: hh * 0.8, x2: -hw * 0.82, y2: hh * 0.74 },
      ]
    }
    case 'timao': {
      // Em pé, de frente: o aro e o cubo, os oito raios que passam do aro até a ponta das malaguetas, a coluna do pedestal e a base de dois degraus (o alvo tem anéis cheios e pés em A; o cofre, a roda dentro da caixa).
      const menor = Math.min(largura, altura)
      const cy = -menor * 0.17
      return [
        ...aro(menor * 0.68, menor * 0.68, 0, cy),
        ...aro(menor * 0.24, menor * 0.24, 0, cy),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i * Math.PI) / 4 - Math.PI / 2
          return { x1: Math.cos(a) * menor * 0.12, y1: cy + Math.sin(a) * menor * 0.12, x2: Math.cos(a) * menor * 0.47, y2: cy + Math.sin(a) * menor * 0.47 }
        }),
        { x1: -menor * 0.08, y1: menor * 0.17, x2: -menor * 0.1, y2: menor * 0.3 },
        { x1: menor * 0.08, y1: menor * 0.17, x2: menor * 0.1, y2: menor * 0.3 },
        ...quadro(-menor * 0.154, menor * 0.3, menor * 0.154, menor * 0.36),
        ...quadro(-menor * 0.214, menor * 0.36, menor * 0.214, menor * 0.44),
      ]
    }
    case 'bote': {
      // De cima, a proa à direita (de pé na pegada mais alta que larga, a proa para baixo): o casco de popa reta, mais largo a 40% e afinando em ponta, e os três bancos de través.
      const deitado = largura >= altura
      const comprido = deitado ? hw : hh
      const boca = (deitado ? hh : hw) * 0.92
      const ponto = (t: number, lado: number): [number, number] => {
        const v = lado * boca * (t <= 0.4 ? 0.74 + 0.26 * Math.sin((Math.PI / 2) * (t / 0.4)) : 1 - ((t - 0.4) / 0.6) ** 1.7)
        const u = -comprido + 2 * comprido * t
        return deitado ? [u, v] : [-v, u]
      }
      const ida = Array.from({ length: 13 }, (_, i) => ponto(i / 12, -1))
      const volta = Array.from({ length: 12 }, (_, i) => ponto(1 - (i + 1) / 12, 1))
      const banco = (t: number): Traco => {
        const [x1, y1] = ponto(t, -0.78)
        const [x2, y2] = ponto(t, 0.78)
        return { x1, y1, x2, y2 }
      }
      return [...fechado([...ida, ...volta]), banco(0.2), banco(0.47), banco(0.72)]
    }
    case 'redeDePesca': {
      // De cima: a vara ao comprido com as estacas redondas embaixo dela, a faixa do pano caído para trás riscada em xis (a malha) e o monte de rede no canto de baixo.
      // A meia largura do xis e a grossura das estacas saem do lado MENOR (a ficha dava `hh` e `altura`, que são
      // o menor na pegada deitada, e o desenho de partida não muda): esticada em pé, o xis da ponta chegava a
      // 1,22 da meia largura e a estaca da ponta, a 1,08, fora da pegada (`mobilia.test.ts`, todo traço cabe).
      const yv = -hh * 0.14
      const ponta = largura * 0.44
      const estacas = Math.max(2, Math.round(largura / (altura * 0.9)) + 1)
      const passo = (2 * ponta) / (estacas - 1)
      const meioXis = Math.min(hw, hh) * 0.28
      const estaca = Math.min(largura, altura) * 0.1
      const malha = Array.from({ length: 4 }, (_, i): Traco[] => {
        const x = -ponta + (2 * ponta * (i + 0.5)) / 4
        return [{ x1: x - meioXis, y1: yv - hh * 0.57, x2: x + meioXis, y2: yv }, { x1: x + meioXis, y1: yv - hh * 0.57, x2: x - meioXis, y2: yv }]
      }).flat()
      return [
        linha(-ponta - largura * 0.04, yv, ponta + largura * 0.04),
        ...quadro(-ponta, yv - hh * 0.57, ponta, yv),
        ...malha,
        ...Array.from({ length: estacas }, (_, i) => aro(estaca, estaca, -ponta + i * passo, yv)).flat(),
        ...aro(largura * 0.27, altura * 0.34, -hw * 0.63, hh * 0.57),
      ]
    }
    case 'pier': {
      // De cima: as tábuas de través ao lado menor, de ponta a ponta e sem as bordas da ponte, e as estacas redondas a intervalos nas duas bordas compridas.
      const deitado = largura > altura
      const comprido = deitado ? hw : hh
      const meia = deitado ? hh : hw
      const em = (u: number, v: number): [number, number] => (deitado ? [u, v] : [v, u])
      const tabuas = Math.max(3, Math.round(comprido / (meia * 0.18)))
      const estacas = Math.max(1, Math.round(comprido / (meia * 0.5)))
      return [
        ...Array.from({ length: tabuas - 1 }, (_, i): Traco => {
          const u = -comprido + ((i + 1) * 2 * comprido) / tabuas
          const [x1, y1] = em(u, -meia * 0.94)
          const [x2, y2] = em(u, meia * 0.94)
          return { x1, y1, x2, y2 }
        }),
        ...Array.from({ length: estacas }, (_, k) => [-1, 1].flatMap((lado) => aro(meia * 0.28, meia * 0.28, ...em(-comprido + ((k + 0.5) * 2 * comprido) / estacas, lado * meia * 0.86)))).flat(),
      ]
    }
    case 'caixoteDePeixe': {
      // A beira e o lado de dentro das paredes, as cabeças das duas fileiras de peixe junto das paredes compridas, o peixe grande atravessado (o corpo e o rabo em V), o caranguejo no canto e a faca na borda de baixo (o barril de peixe é redondo, com os peixes em roda).
      // O caranguejo tem o tamanho do lado MENOR (a ficha dava `altura`, que é o menor na pegada deitada, e o
      // desenho de partida não muda): esticado em pé, ele chegava a 1,05 da meia largura, fora da pegada
      // (`mobilia.test.ts`, todo traço cabe).
      const caranguejo = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.97, -hh * 0.96, hw * 0.97, hh * 0.96),
        ...quadro(-hw * 0.88, -hh * 0.83, hw * 0.88, hh * 0.83),
        ...Array.from({ length: 8 }, (_, i) => -hw * 0.77 + (hw * 1.54 * i) / 7).flatMap((x) => [
          { x1: x, y1: -hh * 0.76, x2: x, y2: -hh * 0.42 },
          { x1: x, y1: hh * 0.42, x2: x, y2: hh * 0.76 },
        ]),
        ...fechado([[-hw * 0.68, hh * 0.02], [-hw * 0.45, -hh * 0.36], [hw * 0.3, -hh * 0.32], [hw * 0.6, hh * 0.02], [hw * 0.3, hh * 0.36], [-hw * 0.45, hh * 0.38]]),
        ...fechado([[hw * 0.6, hh * 0.02], [hw * 0.8, -hh * 0.32], [hw * 0.8, hh * 0.36]]),
        ...aro(caranguejo * 0.22, caranguejo * 0.2, -hw * 0.61, -hh * 0.45),
        { x1: hw * 0.17, y1: hh * 0.77, x2: hw * 0.86, y2: hh * 0.9 },
      ]
    }
    case 'armaduraDespedacada': {
      // Desfeita na forma de um corpo caído: o elmo redondo no canto com a viseira levantada, o peitoral rachado em duas metades abertas em V, as duas pernas (a de cima dobrada) em traços e o escudo partido embaixo.
      // O elmo fica a 0,7 da meia largura, como na ficha, e só chega para dentro quando a roda dele, medida pelo
      // lado menor, não cabe ali (no quadrado e em pé, onde ia a 1,04 da meia largura, fora da pegada:
      // `mobilia.test.ts`, todo traço cabe). No tamanho de partida, 1,5 x 1, nada muda.
      const menor = Math.min(largura, altura)
      const xDoElmo = -Math.min(hw * 0.7, hw - menor * 0.19)
      return [
        ...aro(menor * 0.34, menor * 0.38, xDoElmo, -hh * 0.3),
        linha(xDoElmo - menor * 0.15, -hh * 0.42, xDoElmo + menor * 0.15),
        ...fechado([[-hw * 0.44, -hh * 0.44], [hw * 0.1, -hh * 0.34], [hw * 0.1, -hh * 0.04], [-hw * 0.44, -hh * 0.12]]),
        ...fechado([[-hw * 0.44, hh * 0.12], [hw * 0.1, hh * 0.04], [hw * 0.1, hh * 0.34], [-hw * 0.44, hh * 0.44]]),
        { x1: hw * 0.16, y1: -hh * 0.2, x2: hw * 0.66, y2: -hh * 0.42 },
        { x1: hw * 0.66, y1: -hh * 0.42, x2: hw * 0.7, y2: -hh * 0.86 },
        { x1: hw * 0.16, y1: hh * 0.3, x2: hw * 0.86, y2: hh * 0.66 },
        ...fechado([[-hw * 0.16, hh * 0.58], [hw * 0.12, hh * 0.58], [hw * 0.04, hh * 0.86], [-hw * 0.06, hh * 0.96]]),
      ]
    }
    case 'armadura':
      // De frente, em pé no pedestal: o elmo, as duas ombreiras, o peito afinando na cintura, as duas pernas, a espada de ponta no meio com a guarda e o pedestal baixo.
      return [
        ...aro(largura * 0.2, altura * 0.22, 0, -hh * 0.76),
        ...aro(largura * 0.2, altura * 0.16, -hw * 0.34, -hh * 0.5),
        ...aro(largura * 0.2, altura * 0.16, hw * 0.34, -hh * 0.5),
        ...fechado([[-hw * 0.28, -hh * 0.54], [hw * 0.28, -hh * 0.54], [hw * 0.22, -hh * 0.1], [hw * 0.26, hh * 0.1], [-hw * 0.26, hh * 0.1], [-hw * 0.22, -hh * 0.1]]),
        { x1: -hw * 0.14, y1: hh * 0.1, x2: -hw * 0.14, y2: hh * 0.7 },
        { x1: hw * 0.14, y1: hh * 0.1, x2: hw * 0.14, y2: hh * 0.7 },
        { x1: 0, y1: -hh * 0.18, x2: 0, y2: hh * 0.72 },
        ...quadro(-hw * 0.4, hh * 0.72, hw * 0.4, hh * 0.9),
      ]
    case 'braseiro': {
      // A borda da bacia e o monte de carvão (dois aros) e as três pernas saindo da beira: duas na frente, uma atrás.
      const pe = (graus: number): Traco => {
        const a = (graus * Math.PI) / 180
        return { x1: Math.cos(a) * hw * 0.84, y1: Math.sin(a) * hh * 0.84, x2: Math.cos(a) * hw, y2: Math.sin(a) * hh }
      }
      return [...aro(largura * 0.82, altura * 0.82), ...aro(largura * 0.6, altura * 0.6), pe(30), pe(150), pe(270)]
    }
    case 'celaComGrade': {
      // O quadro dos trilhos, a sombra das barras do fundo riscando o chão de dentro e os dois batentes da porta na frente.
      const x = hw * 0.91
      const y = hh * 0.91
      const sombra = (u: number): Traco => ({ x1: u, y1: -y, x2: u + hw * 0.3, y2: -y + hh * 0.24 })
      return [...quadro(-x, -y, x, y), sombra(-x * 0.6), sombra(-x * 0.2), sombra(x * 0.2), { x1: -hw * 0.36, y1: y, x2: -hw * 0.36, y2: y * 0.8 }, { x1: hw * 0.36, y1: y, x2: hw * 0.36, y2: y * 0.8 }]
    }
    case 'corrente': {
      // A placa no canto de trás, a corrente em curva até o meio da direita e os dois grilhões abertos (aros) na frente.
      return [
        ...quadro(-hw * 0.66, -hh * 0.64, -hw * 0.38, -hh * 0.36),
        { x1: -hw * 0.42, y1: -hh * 0.38, x2: -hw * 0.31, y2: -hh * 0.02 },
        { x1: -hw * 0.31, y1: -hh * 0.02, x2: -hw * 0.15, y2: hh * 0.24 },
        { x1: -hw * 0.15, y1: hh * 0.24, x2: hw * 0.08, y2: hh * 0.25 },
        { x1: hw * 0.08, y1: hh * 0.25, x2: hw * 0.38, y2: hh * 0.16 },
        ...aro(hw * 0.31, hh * 0.31, hw * 0.3, hh * 0.6),
        ...aro(hw * 0.31, hh * 0.31, hw * 0.72, hh * 0.26),
      ]
    }
    case 'armadilhaDeEspinhos': {
      // De cima: o alçapão dentro da moldura, a placa de pressão na soleira (embaixo; deitada, à esquerda) e os espinhos em grade de três por três, cada um um xis.
      const menor = Math.min(largura, altura)
      const [m, s, p] = [menor * 0.09, menor * 0.24, menor * 0.07]
      const [x0, y0, x1, y1] = altura >= largura ? [-hw + m, -hh + m, hw - m, hh - s] : [-hw + s, -hh + m, hw - m, hh - m]
      const [px, py] = altura >= largura ? [0, hh - s / 2] : [-hw + s / 2, 0]
      const xis = (cx: number, cy: number): Traco[] => [
        { x1: cx - p / 2, y1: cy - p / 2, x2: cx + p / 2, y2: cy + p / 2 },
        { x1: cx - p / 2, y1: cy + p / 2, x2: cx + p / 2, y2: cy - p / 2 },
      ]
      const espinhos = [0.2, 0.5, 0.8].flatMap((fx) => [0.2, 0.5, 0.8].flatMap((fy) => xis(x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy)))
      return [...quadro(x0, y0, x1, y1), ...quadro(px - p, py - p, px + p, py + p), ...espinhos]
    }
    case 'circuloMagico': {
      // De cima: o anel de fora e o do meio, e a estrela de sete pontas riscada de dois em dois vértices, com as pontas na faixa das runas.
      const ponta = (i: number): [number, number] => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 7
        return [Math.cos(a) * hw * 0.74, Math.sin(a) * hh * 0.74]
      }
      const estrela = [0, 1, 2, 3, 4, 5, 6].map((i): Traco => {
        const [[ax, ay], [bx, by]] = [ponta(i), ponta(i + 2)]
        return { x1: ax, y1: ay, x2: bx, y2: by }
      })
      return [...aro(largura * 0.9, altura * 0.9), ...aro(largura * 0.3, altura * 0.3), ...estrela]
    }
    case 'blocoDeInscricoesAzul':
      // De cima: a face de cima com a quina lascada, o friso por dentro e três fileiras de escrita deitadas.
      return [
        ...fechado([[-hw * 0.9, -hh * 0.9], [hw * 0.66, -hh * 0.9], [hw * 0.9, -hh * 0.66], [hw * 0.9, hh * 0.9], [-hw * 0.9, hh * 0.9]]),
        ...quadro(-hw * 0.72, -hh * 0.72, hw * 0.72, hh * 0.72),
        linha(-hw * 0.5, -hh * 0.36, hw * 0.5),
        linha(-hw * 0.5, 0, hw * 0.5),
        linha(-hw * 0.5, hh * 0.36, hw * 0.5),
      ]
    case 'blocoDeInscricoesVermelho':
      // De cima: a face de cima com a quina lascada, o friso por dentro e três colunas de escrita em pé.
      return [
        ...fechado([[-hw * 0.9, -hh * 0.9], [hw * 0.66, -hh * 0.9], [hw * 0.9, -hh * 0.66], [hw * 0.9, hh * 0.9], [-hw * 0.9, hh * 0.9]]),
        ...quadro(-hw * 0.72, -hh * 0.72, hw * 0.72, hh * 0.72),
        { x1: -hw * 0.36, y1: -hh * 0.5, x2: -hw * 0.36, y2: hh * 0.5 },
        { x1: 0, y1: -hh * 0.5, x2: 0, y2: hh * 0.5 },
        { x1: hw * 0.36, y1: -hh * 0.5, x2: hw * 0.36, y2: hh * 0.5 },
      ]
    case 'blocoDeInscricoesDourado':
      // De cima: a face de cima com a quina lascada, o friso por dentro e quatro glifos em caixa, dois a dois.
      return [
        ...fechado([[-hw * 0.9, -hh * 0.9], [hw * 0.66, -hh * 0.9], [hw * 0.9, -hh * 0.66], [hw * 0.9, hh * 0.9], [-hw * 0.9, hh * 0.9]]),
        ...quadro(-hw * 0.72, -hh * 0.72, hw * 0.72, hh * 0.72),
        ...quadro(-hw * 0.5, -hh * 0.5, -hw * 0.12, -hh * 0.12),
        ...quadro(hw * 0.12, -hh * 0.5, hw * 0.5, -hh * 0.12),
        ...quadro(-hw * 0.5, hh * 0.12, -hw * 0.12, hh * 0.5),
        ...quadro(hw * 0.12, hh * 0.12, hw * 0.5, hh * 0.5),
      ]
    case 'potroDeTortura': {
      // O quadro de vigas, os dois rolos atravessados nas cabeceiras e a barra da catraca saindo do rolo da direita para a frente.
      const frente = hh - altura * 0.134
      const rolo = hw * 0.77
      return [
        ...quadro(-hw * 0.98, -hh * 0.96, hw * 0.98, frente),
        { x1: -rolo, y1: -hh * 0.84, x2: -rolo, y2: hh * 0.6 },
        { x1: rolo, y1: -hh * 0.84, x2: rolo, y2: hh * 0.6 },
        { x1: rolo, y1: frente, x2: rolo, y2: hh * 0.95 },
      ]
    }
    case 'damaDeFerro': {
      // O plinto, o bojo do corpo e a cabeça em cima dele (dois ovais) e a porta aberta saindo do lado direito em curva para a frente.
      return [
        ...quadro(-hw * 0.89, -hh * 0.89, hw * 0.75, hh * 0.75),
        ...aro(largura * 0.68, altura * 0.5, -hw * 0.125, -hh * 0.107),
        ...aro(largura * 0.36, altura * 0.3, -hw * 0.125, -hh * 0.16),
        { x1: hw * 0.48, y1: hh * 0.07, x2: hw * 0.8, y2: hh * 0.28 },
        { x1: hw * 0.8, y1: hh * 0.28, x2: hw * 0.93, y2: hh * 0.55 },
      ]
    }
    case 'troncoDePrisioneiro': {
      // As duas beiras da prancha entre os mourões, os dois pés atravessados e o cadeado pendurado na frente.
      return [
        linha(-hw * 0.7, -hh * 0.18, hw * 0.7),
        linha(-hw * 0.7, hh * 0.18, hw * 0.7),
        { x1: -hw * 0.79, y1: -hh * 0.79, x2: -hw * 0.79, y2: hh * 0.79 },
        { x1: hw * 0.79, y1: -hh * 0.79, x2: hw * 0.79, y2: hh * 0.79 },
        { x1: hw * 0.49, y1: hh * 0.18, x2: hw * 0.49, y2: hh * 0.45 },
      ]
    }
    case 'gaiolaSuspensa': {
      // De cima: a viga de través da cruz do pé e o braço seguindo na mesma linha até passar do meio da gaiola, a outra viga da cruz e os dois aros da gaiola, o do fundo (o mais largo) e o do ombro.
      const menor = Math.min(largura, altura)
      return [
        linha(-hw * 0.97, -hh * 0.25, hw * 0.24),
        { x1: -hw * 0.66, y1: -hh * 0.56, x2: -hw * 0.66, y2: hh * 0.06 },
        ...aro(menor * 0.41, menor * 0.41, hw * 0.12, -hh * 0.25),
        ...aro(menor * 0.33, menor * 0.33, hw * 0.12, -hh * 0.25),
      ]
    }
    case 'cadeiraDeInterrogatorio': {
      // De cima: os dois postes e o espaldar de chapa no fundo (um quadro só), o assento, as algemas de ferro atravessando os dois braços e a gaveta saindo na frente do assento.
      const algema = Math.min(largura, altura) * 0.11
      return [
        ...quadro(-hw * 0.86, -hh * 0.9, hw * 0.86, -hh * 0.64),
        ...quadro(-hw * 0.6, -hh * 0.64, hw * 0.6, hh * 0.54),
        ...aro(algema, algema, -hw * 0.715, hh * 0.2),
        ...aro(algema, algema, hw * 0.715, hh * 0.2),
        ...quadro(-hw * 0.38, hh * 0.54, hw * 0.38, hh * 0.76),
      ]
    }
    case 'mesaDeInstrumentos': {
      // De cima: o pano de couro aberto no tampo, o rolo dele na ponta direita, os quatro cabos de pé à esquerda (tenaz, alicate e os dois ferros de marcar), a máscara de ferro no meio e o rolo de corda no alto à direita.
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.9, -hh * 0.86, hw * 0.79, hh * 0.86),
        { x1: hw * 0.86, y1: -hh * 0.9, x2: hw * 0.86, y2: hh * 0.9 },
        ...[-0.77, -0.62, -0.48, -0.35].map((x): Traco => ({ x1: hw * x, y1: -hh * 0.74, x2: hw * x, y2: hh * 0.6 })),
        ...aro(menor * 0.4, menor * 0.5, -hw * 0.05, 0),
        ...aro(menor * 0.26, menor * 0.26, hw * 0.56, -hh * 0.2),
      ]
    }
    case 'sangueNoChao': {
      // De cima: a poça (um aro só, por fora dos três lóbulos maiores), o rastro arrastado saindo dela para a esquerda e para baixo, a pegada saindo para a direita (do salto aos dedos) e as duas gotas maiores.
      const gota = Math.min(largura, altura) * 0.08
      return [
        ...aro(hw * 0.84, hh * 0.96, -hw * 0.15, 0),
        { x1: -hw * 0.5, y1: hh * 0.2, x2: -hw * 0.93, y2: hh * 0.52 },
        { x1: hw * 0.36, y1: -hh * 0.12, x2: hw * 0.66, y2: -hh * 0.32 },
        ...aro(gota, gota, hw * 0.34, hh * 0.44),
        ...aro(gota, gota, -hw * 0.64, -hh * 0.36),
      ]
    }
    case 'estanteDePocoes': {
      // A beira do tampo com o balão (o bojo e a boca) e o almofariz com o pilão em cima e, na frente, a prateleira de cima com balões de gargalo comprido entre garrafas retas (a estante de livros tem só lombadas; a prateleira de potes, as bocas dos potes, sem tampo).
      const menor = Math.min(largura, altura)
      const r = Math.min(menor * 0.13, hw * 0.07)
      const balao = (cx: number): Traco[] => [...aro(r * 2, r * 2, cx, hh * 0.86 - r), { x1: cx, y1: hh * 0.86 - r * 2, x2: cx, y2: hh * 0.08 }]
      const garrafa = (cx: number): Traco[] => [...quadro(cx - r * 0.6, hh * 0.3, cx + r * 0.6, hh * 0.86), { x1: cx, y1: hh * 0.3, x2: cx, y2: hh * 0.06 }]
      return [
        linha(-hw, -hh * 0.1, hw),
        ...aro(menor * 0.3, menor * 0.3, -hw * 0.6, -hh * 0.55),
        ...aro(menor * 0.1, menor * 0.1, -hw * 0.6, -hh * 0.55),
        ...aro(menor * 0.26, menor * 0.26, hw * 0.4, -hh * 0.55),
        { x1: hw * 0.4, y1: -hh * 0.55, x2: hw * 0.58, y2: -hh * 0.92 },
        ...[-0.72, -0.24, 0.24, 0.72].flatMap((f) => balao(hw * f)),
        ...[-0.48, 0, 0.48].flatMap((f) => garrafa(hw * f)),
      ]
    }
    case 'bolaDeCristal': {
      // A bainha redonda do pano e a beira do tampo debaixo dele, a bola no meio dentro do aro da base de latão, duas cartas do leque na frente à esquerda e o pêndulo na corrente atrás à direita (a tenda de adivinha tem os gomos do telhado até o mastro; o tapete redondo, só a beira).
      const r = Math.min(largura, altura) / 2
      const carta = (a: number): Traco[] => {
        const [cx, cy, cos, sen] = [-r * 0.37, r * 0.34, Math.cos(a), Math.sin(a)]
        const [u, v] = [r * 0.08, r * 0.122]
        const canto = (x: number, y: number): readonly [number, number] => [cx + x * cos - y * sen, cy + x * sen + y * cos]
        return fechado([canto(-u, -v), canto(u, -v), canto(u, v), canto(-u, v)])
      }
      return [
        ...aro(r * 1.68, r * 1.68),
        ...aro(r * 1.2, r * 1.2),
        ...aro(r * 0.7, r * 0.7),
        ...aro(r * 0.54, r * 0.54),
        ...carta(-0.35),
        ...carta(0.2),
        { x1: r * 0.05, y1: -r * 0.43, x2: r * 0.24, y2: -r * 0.5 },
        { x1: r * 0.24, y1: -r * 0.5, x2: r * 0.39, y2: -r * 0.35 },
        ...fechado([[r * 0.39, -r * 0.35], [r * 0.45, -r * 0.27], [r * 0.4, -r * 0.18], [r * 0.34, -r * 0.27]]),
      ]
    }
    case 'pedestalComLivro': {
      // O degrau de baixo do plinto onde a tábua não o cobre, a tábua por cima e, nela, o livro aberto: as duas folhas com a lombada no meio e duas linhas de escrita em cada uma, e a fita caindo pela frente (o pilar é um alvo redondo no plinto; o altar, um tampo comprido com o pano atravessado).
      const m = Math.min(largura, altura) / 2
      const p = m * 0.7
      const [bw, yN, yS] = [m * 0.9, -m * 0.48, m * 0.42]
      const [lw, lN, lS] = [m * 0.76, -m * 0.42, m * 0.3]
      return [
        linha(-p, -p, p),
        linha(-p, p, p),
        ...[-p, p].flatMap((x) => [{ x1: x, y1: -p, x2: x, y2: yN }, { x1: x, y1: yS, x2: x, y2: p }]),
        ...quadro(-bw, yN, bw, yS),
        ...quadro(-lw, lN, lw, lS),
        { x1: 0, y1: lN, x2: 0, y2: lS },
        ...[-m * 0.2, m * 0.02].flatMap((y) => [linha(-lw * 0.82, y, -lw * 0.16), linha(lw * 0.16, y, lw * 0.82)]),
        { x1: m * 0.06, y1: lS - m * 0.08, x2: m * 0.1, y2: yS + m * 0.14 },
      ]
    }
    case 'barraDeOuro': {
      // De cima, deitada: a base, a face de cima recuada (as rampas em volta), o cartucho redondo da marca para a esquerda e os três riscos do ensaiador (a pilha de lingotes é um estrado com barras arrumadas).
      // O cartucho mede pelo lado menor: na barra deitada é a altura, como na ficha; na barra em pé não passa da beira.
      const cartucho = Math.min(largura, altura) * 0.42
      return [
        ...quadro(-hw * 0.95, -hh * 0.88, hw * 0.95, hh * 0.88),
        ...quadro(-hw * 0.79, -hh * 0.58, hw * 0.79, hh * 0.58),
        ...aro(cartucho, cartucho, -hw * 0.33, 0),
        { x1: hw * 0.17, y1: -hh * 0.23, x2: hw * 0.17, y2: hh * 0.23 },
        { x1: hw * 0.27, y1: -hh * 0.23, x2: hw * 0.27, y2: hh * 0.23 },
        { x1: hw * 0.36, y1: -hh * 0.23, x2: hw * 0.36, y2: hh * 0.23 },
      ]
    }
    case 'monteDeOuro': {
      // De cima: o contorno irregular do monte, três barras jogadas no meio, cada uma num rumo, e as duas barras soltas fora, nas quinas (o monte de moedas tem moedas redondas; a pilha de lingotes, barras arrumadas num estrado).
      const menor = Math.min(largura, altura)
      const [meioComprimento, meiaLargura] = [0.15, 0.066]
      const cantos: readonly (readonly [number, number])[] = [[-meioComprimento, -meiaLargura], [meioComprimento, -meiaLargura], [meioComprimento, meiaLargura], [-meioComprimento, meiaLargura]]
      const barra = (cx: number, cy: number, rumo: number): Traco[] =>
        fechado(cantos.map(([u, v]): readonly [number, number] => [cx + (u * Math.cos(rumo) - v * Math.sin(rumo)) * menor, cy + (u * Math.sin(rumo) + v * Math.cos(rumo)) * menor]))
      // A barra solta fica na quina sem passar da beira do objeto (2% de folga, para o arredondamento não a pôr
      // um fio para fora): o meio dela recua o quanto ela ocupa de lado no rumo dela.
      const naQuina = (fracao: number, rumo: number): number =>
        Math.min(hw * fracao, hw * 0.98 - (meioComprimento * Math.abs(Math.cos(rumo)) + meiaLargura * Math.abs(Math.sin(rumo))) * menor)
      return [
        ...fechado([[-hw * 0.88, -hh * 0.06], [-hw * 0.58, -hh * 0.6], [hw * 0.02, -hh * 0.78], [hw * 0.6, -hh * 0.58], [hw * 0.86, -hh * 0.02], [hw * 0.56, hh * 0.62], [-hw * 0.06, hh * 0.74], [-hw * 0.62, hh * 0.52]]),
        ...barra(-hw * 0.24, -hh * 0.02, 0.35),
        ...barra(hw * 0.2, -hh * 0.24, 1.95),
        ...barra(hw * 0.12, hh * 0.32, -0.45),
        ...barra(naQuina(0.78, 0.5), hh * 0.66, 0.5),
        ...barra(-naQuina(0.84, -0.3), -hh * 0.66, -0.3),
      ]
    }
    case 'moedaDeOuro':
      // De cima: o disco, o aro de dentro (o sulco da borda em cordão) e a coroa de três pontas no meio.
      return [
        ...aro(largura * 0.92, altura * 0.92),
        ...aro(largura * 0.65, altura * 0.65),
        ...fechado([[-hw * 0.3, hh * 0.22], [-hw * 0.36, -hh * 0.2], [-hw * 0.14, hh * 0.02], [0, -hh * 0.28], [hw * 0.14, hh * 0.02], [hw * 0.36, -hh * 0.2], [hw * 0.3, hh * 0.22]]),
      ]
    case 'monteDeMoedasDeOuro': {
      // De cima: o contorno irregular do monte, a pilhinha tombada em leque (três moedas deslizadas), duas moedas inteiras por cima e duas soltas fora, nas quinas (o monte de ouro tem barras).
      const d = Math.min(largura, altura) * 0.116
      const moeda = (cx: number, cy: number, achatado = 1): Traco[] => aro(d, d * achatado, cx, cy)
      return [
        ...fechado([[-hw * 0.9, -hh * 0.12], [-hw * 0.62, -hh * 0.62], [-hw * 0.02, -hh * 0.76], [hw * 0.56, -hh * 0.6], [hw * 0.82, -hh * 0.02], [hw * 0.6, hh * 0.6], [-hw * 0.04, hh * 0.76], [-hw * 0.64, hh * 0.58]]),
        ...moeda(-hw * 0.3, hh * 0.06, 0.56),
        ...moeda(-hw * 0.3 + d * 0.38, hh * 0.06 - d * 0.2, 0.56),
        ...moeda(-hw * 0.3 + d * 0.76, hh * 0.06 - d * 0.4, 0.56),
        ...moeda(hw * 0.3, -hh * 0.28),
        ...moeda(hw * 0.12, hh * 0.4),
        ...moeda(-hw * 0.78, hh * 0.66),
        ...moeda(hw * 0.82, -hh * 0.62),
      ]
    }
    case 'diamante': {
      // De cima: a cinta da pedra caída (uma oval), a mesa octogonal fora do meio, para cima à esquerda, e quatro arestas da mesa até a cinta (a joia é o medalhão com a corrente em volta; o monte de diamantes, a poça de lóbulos com pedrinhas).
      const r = Math.min(largura, altura) / 2
      const mesa = Array.from({ length: 8 }, (_, i): readonly [number, number] => [-r * 0.14 + r * 0.3 * Math.cos(((2 * i + 1) * Math.PI) / 8), -r * 0.18 + r * 0.24 * Math.sin(((2 * i + 1) * Math.PI) / 8)])
      const aresta = ([x, y]: readonly [number, number]): Traco => ({ x1: x, y1: y, x2: -r * 0.14 + (x + r * 0.14) * 2.3, y2: -r * 0.18 + (y + r * 0.18) * 2.3 })
      return [...aro(r * 1.64, r * 1.34), ...fechado(mesa), aresta(mesa[0]), aresta(mesa[2]), aresta(mesa[4]), aresta(mesa[6])]
    }
    case 'monteDeDiamantes': {
      // De cima: a poça (um aro por fora), as três pedras grandes do alto (octógonos) e duas soltas fora da beira (o monte de joias tem o colar e a taça; o de moedas, discos).
      const pedra = (cx: number, cy: number, r: number): Traco[] => fechado(Array.from({ length: 8 }, (_, i): readonly [number, number] => [cx + r * Math.cos(((2 * i + 1) * Math.PI) / 8), cy + r * Math.sin(((2 * i + 1) * Math.PI) / 8)]))
      return [
        ...aro(largura * 0.84, altura * 0.8),
        ...pedra(-hw * 0.16, -hh * 0.2, hw * 0.14),
        ...pedra(hw * 0.22, -hh * 0.04, hw * 0.13),
        ...pedra(-hw * 0.03, hh * 0.22, hw * 0.12),
        ...pedra(-hw * 0.94, hh * 0.3, hw * 0.06),
        ...pedra(hw * 0.92, -hh * 0.52, hw * 0.06),
      ]
    }
    case 'joia': {
      // De cima: a oval do medalhão, o aro do engaste com a pedra, a argola em cima e a corrente que dá a volta pela direita e por baixo até o fecho (o diamante é a pedra sozinha; o monte de joias, a poça cheia de aros e colares).
      const r = Math.min(largura, altura) / 2
      const corrente: readonly (readonly [number, number])[] = [[0.1, -0.7], [0.34, -0.68], [0.62, -0.5], [0.8, -0.16], [0.78, 0.24], [0.56, 0.58], [0.2, 0.78], [-0.2, 0.8], [-0.54, 0.66], [-0.78, 0.4], [-0.86, 0.08]]
      return [
        ...aro(r * 0.96, r * 1.1, -r * 0.12, -r * 0.14),
        ...aro(r * 0.6, r * 0.68, -r * 0.12, -r * 0.14),
        ...aro(r * 0.2, r * 0.16, r * 0.1, -r * 0.72),
        ...corrente.slice(1).map(([x, y], i): Traco => ({ x1: corrente[i][0] * r, y1: corrente[i][1] * r, x2: x * r, y2: y * r })),
      ]
    }
    case 'monteDeJoias': {
      // De cima: a poça (um aro por fora), o colar de pérolas atravessando de um lado ao outro, a taça tombada à direita (a haste e a boca) e dois anéis (o monte de diamantes tem só pedras; o de moedas, discos).
      const colar: readonly (readonly [number, number])[] = [[-0.98, 0.42], [-0.66, 0.22], [-0.36, 0.36], [-0.06, 0.16], [0.24, 0.32], [0.5, 0.1], [0.62, -0.12]]
      return [
        ...aro(largura * 0.84, altura * 0.8),
        ...colar.slice(1).map(([x, y], i): Traco => ({ x1: colar[i][0] * hw, y1: colar[i][1] * hh, x2: x * hw, y2: y * hh })),
        { x1: hw * 0.34, y1: -hh * 0.44, x2: hw * 0.56, y2: -hh * 0.14 },
        ...aro(hw * 0.14, hh * 0.36, hw * 0.64, -hh * 0.05),
        ...aro(hw * 0.12, hw * 0.12, -hw * 0.3, -hh * 0.5),
        ...aro(hw * 0.1, hw * 0.1, hw * 0.1, hh * 0.6),
      ]
    }
    case 'teiaDeAranha': {
      // A teia de cima: sete raios saindo do miolo (um pouco acima e à esquerda do meio, como no desenho) e duas voltas tortas da espiral ligando os raios.
      const menor = Math.min(largura, altura)
      const [mx, my] = [-hw * 0.13, -hh * 0.1]
      const rumos = [-104, -55, -10, 38, 90, 140, 190].map((graus) => (graus * Math.PI) / 180)
      const volta = (r: number): Traco[] => fechado(rumos.map((a): readonly [number, number] => [mx + Math.cos(a) * r, my + Math.sin(a) * r]))
      return [
        ...rumos.map((a): Traco => ({ x1: mx, y1: my, x2: mx + Math.cos(a) * menor * 0.4, y2: my + Math.sin(a) * menor * 0.4 })),
        ...volta(menor * 0.17),
        ...volta(menor * 0.31),
      ]
    }
    case 'tochaDeParede': {
      // A chapa rente à parede (a beira de cima), o braço até a argola e a cabeça oval um pouco além dela.
      const r = Math.min(hw, hh)
      return [
        { x1: -0.28 * r, y1: -hh, x2: 0.28 * r, y2: -hh },
        { x1: 0, y1: -hh, x2: 0, y2: -hh + 0.55 * r },
        ...aro(0.64 * r, 0.8 * r, 0, -hh + 0.91 * r),
      ]
    }
    case 'tochaDePe': {
      // O aro do cesto com a cabeça dentro e as três pernas do tripé saindo dele (a de trás e as duas da frente).
      const pe = (graus: number): Traco => {
        const a = (graus * Math.PI) / 180
        return { x1: Math.cos(a) * hw * 0.44, y1: Math.sin(a) * hh * 0.44, x2: Math.cos(a) * hw * 0.86, y2: Math.sin(a) * hh * 0.86 }
      }
      return [...aro(largura * 0.44, altura * 0.44), ...aro(largura * 0.27, altura * 0.27), pe(30), pe(150), pe(270)]
    }
    case 'cranio': {
      // O crânio de frente, como no desenho: a cúpula, as duas órbitas, o nariz em ponta, o queixo de cima com a linha dos dentes e, caída à esquerda, a mandíbula em L (os ossos têm o crânio pequeno no canto, a coluna e as costelas).
      const u = Math.min(largura, altura) / 28
      return [
        ...aro(19 * u, 17 * u, 2 * u, -3.6 * u),
        ...aro(5.4 * u, 4.7 * u, -0.6 * u, 0.4 * u),
        ...aro(4.5 * u, 4.6 * u, 5.8 * u, 0.5 * u),
        ...fechado([[2.8 * u, 2.5 * u], [4.2 * u, 6 * u], [1.4 * u, 6 * u]]),
        { x1: -1.5 * u, y1: 4.2 * u, x2: -1.5 * u, y2: 9.8 * u },
        linha(-1.5 * u, 9.8 * u, 6.8 * u),
        { x1: 6.8 * u, y1: 9.8 * u, x2: 6.8 * u, y2: 4.2 * u },
        linha(-1.3 * u, 7.3 * u, 6.5 * u),
        { x1: -13.2 * u, y1: 1.2 * u, x2: -12.8 * u, y2: 8.8 * u },
        { x1: -12.8 * u, y1: 8.8 * u, x2: -2.8 * u, y2: 8.6 * u },
      ]
    }
    case 'tenda': {
      // A lona de duas águas com a cumeeira no meio e o recorte da porta na ponta de baixo, as cordas em V da ponta de cada mastro e três cordas de cada beira até as estacas (o toldo é um quadro listrado com uma estaca em cada canto; a tenda de adivinha é redonda).
      const k = hw / 56
      const e = hw - 17 * k
      const l = Math.max(hh - 20 * k, hh * 0.45)
      const porta = e * 0.3
      return [
        ...fechado([[-e, -l], [e, -l], [e, l], [porta, l], [0, l - 12 * k], [-porta, l], [-e, l]]),
        { x1: 0, y1: -l, x2: 0, y2: l - 12 * k },
        ...[-1, 1].flatMap((sy) => [-1, 1].map((sx): Traco => ({ x1: 0, y1: sy * l, x2: sx * e * 0.75, y2: sy * (hh - 3.5 * k) }))),
        ...[-1, 1].flatMap((sx) => [-2 / 3, 0, 2 / 3].map((f): Traco => ({ x1: sx * e * 0.8, y1: l * f, x2: sx * (hw - 3.5 * k), y2: l * f }))),
      ]
    }
    case 'torreDePedra': {
      // O anel da parede, o anel de dentro do parapeito e as frestas entre as doze ameias, uma bem em cima da porta (frente).
      const fresta = (i: number): Traco => {
        const a = ((90 + i * 30) * Math.PI) / 180
        return { x1: Math.cos(a) * hw * 0.62, y1: Math.sin(a) * hh * 0.62, x2: Math.cos(a) * hw * 0.8, y2: Math.sin(a) * hh * 0.8 }
      }
      return [...aro(largura * 0.8, altura * 0.8), ...aro(largura * 0.62, altura * 0.62), ...Array.from({ length: 12 }, (_, i) => fresta(i))]
    }
    case 'torreDoDragao': {
      // A parede e o terraço da torre (menor, no meio) e as duas asas abertas do dragão, do ombro à ponta.
      const asa = (lado: number): Traco[] => [
        { x1: lado * hw * 0.15, y1: hh * 0.06, x2: lado * hw * 0.55, y2: -hh * 0.16 },
        { x1: lado * hw * 0.55, y1: -hh * 0.16, x2: lado * hw * 0.97, y2: -hh * 0.26 },
        { x1: lado * hw * 0.55, y1: -hh * 0.16, x2: lado * hw * 0.79, y2: hh * 0.27 },
      ]
      return [...aro(largura * 0.59, altura * 0.59), ...aro(largura * 0.46, altura * 0.46), ...asa(1), ...asa(-1)]
    }
    case 'montanhaPequena':
    case 'montanhaMedia':
    case 'montanhaGrande': {
      // O pé e as cristas do cume até a beira: quatro na pequena, cinco na média, sete no maciço da grande.
      const crista = (graus: number): Traco => {
        const a = (graus * Math.PI) / 180
        return { x1: 0, y1: 0, x2: Math.cos(a) * hw * 0.8, y2: Math.sin(a) * hh * 0.8 }
      }
      const angulos = tipo === 'montanhaPequena' ? [30, 140, 215, 320] : tipo === 'montanhaMedia' ? [20, 100, 160, 230, 300] : [10, 60, 120, 170, 220, 280, 330]
      return [...aro(largura * 0.9, altura * 0.9), ...angulos.map(crista)]
    }
    case 'torreDeVigia': {
      // O assoalho quadrado, as arestas do telhado de quatro águas até o meio e a escada saindo pela frente.
      const [dx, dy] = [hw * 0.72, hh * 0.72]
      const [tx, ty] = [hw * 0.52, hh * 0.52]
      return [
        { x1: -dx, y1: -dy, x2: dx, y2: -dy }, { x1: dx, y1: -dy, x2: dx, y2: dy },
        { x1: dx, y1: dy, x2: -dx, y2: dy }, { x1: -dx, y1: dy, x2: -dx, y2: -dy },
        { x1: -tx, y1: -ty, x2: tx, y2: ty }, { x1: tx, y1: -ty, x2: -tx, y2: ty },
        { x1: -hw * 0.09, y1: dy, x2: -hw * 0.09, y2: hh * 0.97 }, { x1: hw * 0.09, y1: dy, x2: hw * 0.09, y2: hh * 0.97 },
      ]
    }
    // Lote L01 de 14/11/2026, o castelo: os traços que o desenhista entregou com o desenho.
    case 'tronoReal':
      // O espaldar no fundo com as duas pinhas nos cantos, os dois braços compridos e a almofada do assento.
      return [
        ...quadro(-hw * 0.66, -hh * 0.92, hw * 0.66, -hh * 0.3),
        ...aro(largura * 0.16, largura * 0.16, -hw * 0.83, -hh * 0.83),
        ...aro(largura * 0.16, largura * 0.16, hw * 0.83, -hh * 0.83),
        { x1: -hw * 0.84, y1: -hh * 0.6, x2: -hw * 0.84, y2: hh * 0.9 },
        { x1: hw * 0.84, y1: -hh * 0.6, x2: hw * 0.84, y2: hh * 0.9 },
        ...quadro(-hw * 0.56, -hh * 0.2, hw * 0.56, hh * 0.78),
      ]
    case 'camaDeDossel': {
      // A moldura do dossel, a cortina franzida em cada canto e, dentro, a linha dos travesseiros e a dobra do lençol.
      const r = Math.min(largura, altura) * 0.12
      return [
        ...quadro(-hw * 0.94, -hh * 0.94, hw * 0.94, hh * 0.94),
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sy]) => aro(r * 2, r * 2, sx * (hw - r), sy * (hh - r))),
        linha(-hw * 0.76, -hh * 0.5, hw * 0.76),
        linha(-hw * 0.76, -hh * 0.36, hw * 0.76),
      ]
    }
    case 'estandarteDePe':
      // De frente: o mastro do pé à ponta, a travessa, o pano em rabo de andorinha e o pé de cavalete no chão.
      return [
        { x1: 0, y1: -hh * 0.96, x2: 0, y2: hh },
        linha(-hw * 0.94, -hh * 0.74, hw * 0.94),
        ...fechado([[-hw * 0.74, -hh * 0.72], [hw * 0.74, -hh * 0.72], [hw * 0.74, hh * 0.4], [0, hh * 0.2], [-hw * 0.74, hh * 0.4]]),
        linha(-hw * 0.72, hh * 0.95, hw * 0.72),
        { x1: -hw * 0.6, y1: hh * 0.95, x2: 0, y2: hh * 0.64 },
        { x1: hw * 0.6, y1: hh * 0.95, x2: 0, y2: hh * 0.64 },
      ]
    case 'tapecariaDeParede': {
      // De frente: a vara rente à parede (a beira de cima), o pano com a barra, o escudo no meio e a franja embaixo.
      const ye = hh * 0.04
      return [
        linha(-hw * 0.98, -hh * 0.8, hw * 0.98),
        ...quadro(-hw * 0.84, -hh * 0.8, hw * 0.84, hh * 0.76),
        ...quadro(-hw * 0.66, -hh * 0.8, hw * 0.66, hh * 0.58),
        ...fechado([[-hw * 0.42, ye - hh * 0.22], [hw * 0.42, ye - hh * 0.22], [hw * 0.42, ye], [0, ye + hh * 0.26], [-hw * 0.42, ye]]),
        ...[-0.6, -0.3, 0, 0.3, 0.6].map((f): Traco => ({ x1: hw * f, y1: hh * 0.76, x2: hw * f, y2: hh * 0.92 })),
      ]
    }
    case 'lustreDeVelas': {
      // A roda, a argola do meio, as correntes em X e as oito velas em volta.
      const menor = Math.min(largura, altura)
      const roda = menor * 0.36
      return [
        ...aro(roda * 2, roda * 2),
        ...aro(menor * 0.12, menor * 0.12),
        { x1: -roda * 0.7, y1: -roda * 0.7, x2: roda * 0.7, y2: roda * 0.7 },
        { x1: roda * 0.7, y1: -roda * 0.7, x2: -roda * 0.7, y2: roda * 0.7 },
        ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => aro(menor * 0.1, menor * 0.1, roda * Math.cos((i * Math.PI) / 4), roda * Math.sin((i * Math.PI) / 4))),
      ]
    }
    case 'panoplia': {
      // De frente: as duas espadas em X por trás do escudo redondo, a guarda de cada uma e a bossa no meio.
      const r = Math.min(largura, altura) * 0.3
      return [
        { x1: -hw * 0.8, y1: -hh * 0.8, x2: hw * 0.86, y2: hh * 0.9 },
        { x1: hw * 0.8, y1: -hh * 0.8, x2: -hw * 0.86, y2: hh * 0.9 },
        { x1: -hw * 0.65, y1: -hh * 0.28, x2: -hw * 0.29, y2: -hh * 0.64 },
        { x1: hw * 0.65, y1: -hh * 0.28, x2: hw * 0.29, y2: -hh * 0.64 },
        ...aro(r * 2, r * 2, 0, hh * 0.1),
        ...aro(r * 0.5, r * 0.5, 0, hh * 0.1),
      ]
    }
    // Lote L02 de 14/11/2026, o resto do castelo: os traços que o desenhista entregou com o desenho (a ponte
    // levadiça, do mesmo lote, fica no fim, na ordem da lista do dia).
    case 'mesaDeBanquete': {
      // O caminho de mesa ao comprido, a travessa oval do assado no meio e os pratos postos dos dois lados.
      const deitada = largura >= altura
      const meioC = deitada ? hw : hh
      const meiaL = deitada ? hh : hw
      const pt = (u: number, v: number): [number, number] => (deitada ? [u, v] : [v, u])
      const prato = Math.min(largura, altura) * 0.22
      const pratos = [-0.7, -0.24, 0.24, 0.7].flatMap((f) => [-1, 1].flatMap((s) => aro(prato, prato, ...pt(meioC * f, meiaL * 0.6 * s))))
      const caminho = fechado([pt(-meioC * 0.92, -meiaL * 0.24), pt(meioC * 0.92, -meiaL * 0.24), pt(meioC * 0.92, meiaL * 0.24), pt(-meioC * 0.92, meiaL * 0.24)])
      return [...caminho, ...(deitada ? aro(largura * 0.2, altura * 0.36) : aro(largura * 0.36, altura * 0.2)), ...pratos]
    }
    case 'bancosDeCapela': {
      // A fileira de bancos de igreja: em cada um, o encosto (um traço), o assento (um quadro) e as duas bolas da voluta das cabeceiras.
      const bola = Math.min(largura, altura) * 0.1
      return [0.66, 0, -0.66].flatMap((f) => [
        linha(-hw * 0.8, hh * (f - 0.22), hw * 0.8),
        ...quadro(-hw * 0.8, hh * (f - 0.1), hw * 0.8, hh * (f + 0.2)),
        ...aro(bola, bola, -hw * 0.9, hh * (f - 0.2)),
        ...aro(bola, bola, hw * 0.9, hh * (f - 0.2)),
      ])
    }
    case 'mesaDeGuerra': {
      // O mapa aberto sobre o tampo, os dois rolos nas pontas, o rio cortando o mapa e uma peça de cada exército.
      const peca = Math.min(largura, altura) * 0.14
      return [
        ...quadro(-hw * 0.72, -hh * 0.7, hw * 0.72, hh * 0.7),
        { x1: -hw * 0.82, y1: -hh * 0.78, x2: -hw * 0.82, y2: hh * 0.78 },
        { x1: hw * 0.82, y1: -hh * 0.78, x2: hw * 0.82, y2: hh * 0.78 },
        { x1: -hw * 0.72, y1: hh * 0.3, x2: hw * 0.1, y2: -hh * 0.1 },
        { x1: hw * 0.1, y1: -hh * 0.1, x2: hw * 0.72, y2: -hh * 0.5 },
        ...aro(peca, peca, -hw * 0.3, -hh * 0.34),
        ...aro(peca, peca, hw * 0.36, hh * 0.32),
      ]
    }
    case 'poleiroDeFalcao': {
      // Os quatro pés em X, a trave atravessada e o falcão pousado nela (o corpo comprido e a cabeça de capuz).
      const menor = Math.min(largura, altura)
      return [
        { x1: -hw * 0.8, y1: -hh * 0.8, x2: hw * 0.8, y2: hh * 0.8 },
        { x1: hw * 0.8, y1: -hh * 0.8, x2: -hw * 0.8, y2: hh * 0.8 },
        linha(-hw * 0.7, hh * 0.1, hw * 0.7),
        ...aro(menor * 0.3, menor * 0.62, 0, -hh * 0.12),
        ...aro(menor * 0.2, menor * 0.2, 0, hh * 0.24),
      ]
    }
    case 'aljavasEFlechas': {
      // A boca redonda da aljava em pé, a aljava deitada atravessada e o feixe de flechas amarrado (duas hastes e a corda).
      const menor = Math.min(largura, altura)
      return [
        ...aro(menor * 0.34, menor * 0.34, -hw * 0.4, -hh * 0.38),
        ...fechado([[-hw * 0.87, hh * 0.5], [-hw * 0.21, hh * 0.2], [-hw * 0.05, hh * 0.56], [-hw * 0.71, hh * 0.86]]),
        { x1: hw * 0.46, y1: -hh * 0.75, x2: hw * 0.6, y2: hh * 0.72 },
        { x1: hw * 0.66, y1: -hh * 0.75, x2: hw * 0.8, y2: hh * 0.72 },
        linha(hw * 0.44, 0, hw * 0.82),
      ]
    }
    case 'estatuaDeCavalo':
      // De frente: o tampo e a frente do pedestal, o soco embaixo e, em cima, a cabeça de cavalo de perfil (a nuca, a
      // cara descendo até o focinho à esquerda e a crina atrás do pescoço).
      return [
        ...quadro(-hw * 0.46, hh * 0.08, hw * 0.46, hh * 0.78),
        linha(-hw * 0.52, hh * 0.78, hw * 0.52),
        { x1: hw * 0.24, y1: hh * 0.06, x2: hw * 0.12, y2: -hh * 0.82 },
        { x1: hw * 0.12, y1: -hh * 0.82, x2: -hw * 0.5, y2: -hh * 0.32 },
        { x1: -hw * 0.5, y1: -hh * 0.32, x2: -hw * 0.2, y2: hh * 0.06 },
      ]
    case 'estatuaDeCavaloSemPedestal':
      // De frente: a cabeça de cavalo de perfil no chão, a base cortada do pescoço embaixo.
      return [
        linha(-hw * 0.3, hh * 0.62, hw * 0.4),
        { x1: hw * 0.36, y1: hh * 0.62, x2: hw * 0.2, y2: -hh * 0.6 },
        { x1: hw * 0.2, y1: -hh * 0.6, x2: -hw * 0.6, y2: -hh * 0.05 },
        { x1: -hw * 0.6, y1: -hh * 0.05, x2: -hw * 0.26, y2: hh * 0.62 },
      ]
    // Lote L03 de 14/11/2026, o cerco e a defesa: os traços que o desenhista entregou com o desenho.
    case 'catapulta':
      // O chassi, o braço com a concha atrás, a meada atravessada no pé do braço e a trave alta do batente na frente.
      // A concha mede pelo menor lado (e não pela altura) para caber na caixa também com o objeto mais alto que largo.
      return [
        ...quadro(-hw * 0.94, -hh * 0.74, hw * 0.94, hh * 0.74),
        linha(-hw * 0.44, 0, hw * 0.34),
        ...aro(Math.min(largura, altura) * 0.26, Math.min(largura, altura) * 0.26, -hw * 0.54, 0),
        { x1: hw * 0.26, y1: -hh * 0.53, x2: hw * 0.26, y2: hh * 0.53 },
        { x1: hw * 0.57, y1: -hh * 0.79, x2: hw * 0.57, y2: hh * 0.79 },
      ]
    case 'balista':
      // O pé em X, o corpo com o virote até a ponta, o arco em ">" na frente e a corda armada em "<" até a garra.
      return [
        { x1: -hw * 0.91, y1: -hh * 0.91, x2: hw * 0.91, y2: hh * 0.91 },
        { x1: -hw * 0.91, y1: hh * 0.91, x2: hw * 0.91, y2: -hh * 0.91 },
        linha(-hw * 0.92, 0, hw * 0.98),
        { x1: hw * 0.16, y1: -hh * 0.93, x2: hw * 0.52, y2: 0 },
        { x1: hw * 0.52, y1: 0, x2: hw * 0.16, y2: hh * 0.93 },
        { x1: hw * 0.16, y1: -hh * 0.93, x2: -hw * 0.43, y2: 0 },
        { x1: -hw * 0.43, y1: 0, x2: hw * 0.16, y2: hh * 0.93 },
      ]
    case 'arieteComTeto':
      // O telhado, a cumeeira ao comprido, uma amarra de través e a cabeça do aríete saindo pela frente.
      return [
        ...quadro(-hw * 0.85, -hh * 0.86, hw * 0.6, hh * 0.86),
        linha(-hw * 0.92, 0, hw * 0.64),
        { x1: -hw * 0.33, y1: -hh * 0.86, x2: -hw * 0.33, y2: hh * 0.86 },
        { x1: hw * 0.62, y1: -hh * 0.18, x2: hw * 0.98, y2: 0 },
        { x1: hw * 0.98, y1: 0, x2: hw * 0.62, y2: hh * 0.18 },
      ]
    case 'escadaDeCerco': {
      // Os dois banzos, mais abertos no pé (à esquerda), e cinco degraus de través.
      const degrau = (f: number): Traco => ({ x1: hw * f, y1: -hh * 0.66, x2: hw * f, y2: hh * 0.66 })
      return [
        { x1: -hw * 0.93, y1: -hh * 0.62, x2: hw * 0.86, y2: -hh * 0.47 },
        { x1: -hw * 0.93, y1: hh * 0.62, x2: hw * 0.86, y2: hh * 0.47 },
        ...[-0.7, -0.35, 0, 0.35, 0.7].map(degrau),
      ]
    }
    // Lote L04 de 14/11/2026, o fim do cerco e a defesa e o começo da base militar: os traços do desenhista.
    case 'cavaloDeFrisa': {
      // Ao longo do lado maior (como a imagem): as duas beiras da viga e as estacas de través, de beira a beira da
      // pegada, cada uma um nada inclinada para um lado (o muro baixo tem as juntas só entre as beiras da capa).
      const deitado = largura >= altura
      const meioC = deitado ? hw : hh
      const meiaL = deitado ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const viga = meiaL * 0.17
      const estacas = Math.max(3, Math.round((2 * meioC) / (Math.min(largura, altura) * 0.27)))
      const tracos: Traco[] = [traco(-meioC * 0.97, -viga, meioC * 0.97, -viga), traco(-meioC * 0.97, viga, meioC * 0.97, viga)]
      for (let i = 0; i < estacas; i += 1) {
        const u = -meioC * 0.97 + ((i + 0.5) * 2 * meioC * 0.97) / estacas
        const inclina = (i % 2 === 0 ? 1 : -1) * meiaL * 0.1
        tracos.push(traco(u - inclina, -meiaL * 0.95, u + inclina, meiaL * 0.95))
      }
      return tracos
    }
    case 'pilhaDeBalasDeCanhao': {
      // O quadro de madeira (as duas beiras da viga) e, dentro, as quatro balas da camada do meio com a de cima no
      // vão delas (os montes de moedas e de ouro não têm quadro).
      const r = Math.min(largura, altura) * 0.2
      return [
        ...quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96),
        ...quadro(-hw * 0.8, -hh * 0.8, hw * 0.8, hh * 0.8),
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sy]) => aro(r * 2, r * 2, sx * r, sy * r)),
        ...aro(r * 2, r * 2),
      ]
    }
    case 'tachoDeOleoQuente': {
      // O tacho redondo (o beiço e o óleo, dois aros) entre os dois postes, o eixo de cada poste até o tacho e a
      // alavanca para trás na ponta do da direita (o caldeirão não tem poste nem eixo).
      const menor = Math.min(largura, altura)
      const xPoste = hw * 0.75
      const meioPoste = menor * 0.11
      const cy = -hh * 0.08
      const r = Math.min(hh * 0.84, xPoste - meioPoste - menor * 0.03)
      const xAlavanca = xPoste + meioPoste + menor * 0.03
      return [
        ...aro(r * 2, r * 2, 0, cy),
        ...aro(r * 1.7, r * 1.7, 0, cy),
        ...quadro(-xPoste - meioPoste, cy - meioPoste, -xPoste + meioPoste, cy + meioPoste),
        ...quadro(xPoste - meioPoste, cy - meioPoste, xPoste + meioPoste, cy + meioPoste),
        linha(-xPoste + meioPoste, cy, -r),
        linha(r, cy, xAlavanca),
        { x1: xAlavanca, y1: cy, x2: xAlavanca, y2: cy - menor * 0.4 },
      ]
    }
    case 'sacosDeAreia': {
      // Ao longo do lado maior (como a imagem): as duas beiras da fiada de baixo, de ponta a ponta, e a fila de sacos
      // de través da fiada de cima, cada um uma almofada de cantos cortados (o muro baixo tem a capa com as juntas
      // tortas).
      const deitado = largura >= altura
      const meioC = deitado ? hw : hh
      const meiaL = deitado ? hh : hw
      const ponto = (u: number, v: number): readonly [number, number] => (deitado ? [u, v] : [v, u])
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const sacos = Math.max(1, Math.round((2 * meioC) / (meiaL * 0.866)))
      const larg = (2 * meioC) / sacos
      const a = meiaL * 0.72
      const b = larg * 0.42
      const canto = b * 0.5
      const tracos: Traco[] = [traco(-meioC, -meiaL * 0.94, meioC, -meiaL * 0.94), traco(-meioC, meiaL * 0.94, meioC, meiaL * 0.94)]
      for (let i = 0; i < sacos; i += 1) {
        const u = -meioC + (i + 0.5) * larg
        tracos.push(...fechado([ponto(u - b + canto, -a), ponto(u + b - canto, -a), ponto(u + b, -a + canto), ponto(u + b, a - canto), ponto(u + b - canto, a), ponto(u - b + canto, a), ponto(u - b, a - canto), ponto(u - b, -a + canto)]))
      }
      return tracos
    }
    case 'caixasDeMunicao':
      // Os caixotes do chão em duas colunas (o contorno e as juntas), os dois de través por cima (o fechado com a
      // faixa do estêncil, o aberto com a parede por dentro) e as duas latas na frente (a pilha de caixas tem os
      // sarrafos em X).
      return [
        ...quadro(-hw * 0.97, -hh * 0.96, -hw * 0.01, hh * 0.96),
        linha(-hw * 0.97, -hh * 0.33, -hw * 0.01),
        linha(-hw * 0.97, hh * 0.32, -hw * 0.01),
        ...quadro(hw * 0.02, -hh * 0.96, hw * 0.98, hh * 0.3),
        linha(hw * 0.02, -hh * 0.33, hw * 0.98),
        ...quadro(-hw * 0.84, -hh * 0.79, -hw * 0.44, hh * 0.65),
        linha(-hw * 0.84, hh * 0.33, -hw * 0.44),
        ...quadro(hw * 0.2, -hh * 0.97, hw * 0.6, hh * 0.47),
        ...quadro(hw * 0.26, -hh * 0.88, hw * 0.54, hh * 0.38),
        ...quadro(hw * 0.03, hh * 0.53, hw * 0.45, hh * 0.85),
        ...quadro(hw * 0.5, hh * 0.55, hw * 0.92, hh * 0.87),
      ]
    case 'ouricoAntitanque': {
      // As três vigas cruzadas no meio, de ponta a ponta da pegada (a estrela de seis braços), e a chapa triangular do
      // cruzamento (a teia tem os fios em volta; o círculo mágico, os aros).
      const tracos: Traco[] = []
      const chapa: [number, number][] = []
      for (let k = 0; k < 3; k += 1) {
        const a = -1.32 + (k * 2 * Math.PI) / 3
        tracos.push({ x1: Math.cos(a) * hw * 0.95, y1: Math.sin(a) * hh * 0.95, x2: -Math.cos(a) * hw * 0.95, y2: -Math.sin(a) * hh * 0.95 })
        chapa.push([Math.cos(a) * hw * 0.16, Math.sin(a) * hh * 0.16])
      }
      return [...tracos, ...fechado(chapa)]
    }
    // Lote L05 de 14/11/2026, o meio da base militar: os traços do desenhista.
    case 'arameFarpado': {
      // Ao longo do lado maior (como a imagem): os laços do rolo, argolas estreitas encavaladas umas nas outras, e o L
      // do piquete em cada ponta (a cerca de ferro tem pilaretes e barras; o muro baixo, as duas beiras da capa; a
      // barreira de concreto, o contorno com as faixas).
      const deitado = largura >= altura
      const meioC = deitado ? hw : hh
      const meiaL = deitado ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const lacos = Math.min(14, Math.max(3, Math.round((2 * meioC) / (meiaL * 0.9))))
      const passo = (2 * meioC - meiaL * 1.4) / (lacos - 1)
      const laco = (u: number): Traco[] => (deitado ? aro(meiaL * 1.4, meiaL * 1.8, u, 0) : aro(meiaL * 1.8, meiaL * 1.4, 0, u))
      const p = meiaL * 0.35
      const piquete = (u: number): Traco[] => [traco(u - p, -p, u + p, -p), traco(u - p, -p, u - p, p)]
      return [
        ...Array.from({ length: lacos }, (_, i) => -meioC + meiaL * 0.7 + passo * i).flatMap(laco),
        ...piquete(-meioC + meiaL * 0.5),
        ...piquete(meioC - meiaL * 0.5),
      ]
    }
    case 'barreiraDeConcreto': {
      // Ao longo do lado maior (como a imagem): o contorno do pé, as duas beiras do corpo estreito no meio, os dois furos
      // de içar no topo de cada bloco e a junta entre um bloco e outro, a cada quatro larguras (2 casas na barreira de
      // 0,5; o muro baixo tem só as beiras da capa com as juntas tortas; o arame, os laços).
      const deitada = largura >= altura
      const meioC = deitada ? hw : hh
      const meiaL = deitada ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitada ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const blocos = Math.max(1, Math.round((2 * meioC) / (meiaL * 8)))
      const bloco = (2 * meioC) / blocos
      const f = meiaL * 0.16
      const furo = (u: number): Traco[] => [traco(u - f, -f, u + f, -f), traco(u + f, -f, u + f, f), traco(u + f, f, u - f, f), traco(u - f, f, u - f, -f)]
      return [
        traco(-meioC, -meiaL, meioC, -meiaL), traco(meioC, -meiaL, meioC, meiaL), traco(meioC, meiaL, -meioC, meiaL), traco(-meioC, meiaL, -meioC, -meiaL),
        traco(-meioC, -meiaL * 0.4, meioC, -meiaL * 0.4), traco(-meioC, meiaL * 0.4, meioC, meiaL * 0.4),
        ...Array.from({ length: blocos - 1 }, (_, i) => -meioC + bloco * (i + 1)).map((u) => traco(u, -meiaL, u, meiaL)),
        ...Array.from({ length: blocos }, (_, i) => -meioC + bloco * i).flatMap((u0) => [...furo(u0 + bloco * 0.25), ...furo(u0 + bloco * 0.75)]),
      ]
    }
    case 'cancelaListrada': {
      // Ao longo do lado maior (como a imagem): o poste quadrado perto do começo com o contrapeso atrás dele, a vara (as
      // duas beiras) com as listras de través e o garfo de descanso perto da outra ponta (a cerca de ferro tem um
      // pilarete em cada ponta e barras; o arco do portão, os postes compridos e a trave).
      const deitada = largura >= altura
      const meioC = deitada ? hw : hh
      const meiaL = deitada ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitada ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const p = meiaL * 0.6
      const eixo = -meioC + meiaL * 2
      const v = meiaL * 0.3
      const fim = meioC - meiaL * 0.3
      const listras = Math.max(3, Math.round((fim - eixo - p) / (meiaL * 1.2)))
      const passo = (fim - eixo - p) / listras
      return [
        traco(eixo - p, -p, eixo + p, -p), traco(eixo + p, -p, eixo + p, p), traco(eixo + p, p, eixo - p, p), traco(eixo - p, p, eixo - p, -p),
        traco(-meioC + meiaL * 0.2, -v * 1.6, eixo - p, -v * 1.6), traco(-meioC + meiaL * 0.2, v * 1.6, eixo - p, v * 1.6), traco(-meioC + meiaL * 0.2, -v * 1.6, -meioC + meiaL * 0.2, v * 1.6),
        traco(eixo + p, -v, fim, -v), traco(eixo + p, v, fim, v),
        ...Array.from({ length: listras - 1 }, (_, i) => eixo + p + passo * (i + 1)).map((u) => traco(u, -v, u, v)),
        traco(fim - meiaL * 0.2, -meiaL * 0.8, fim - meiaL * 0.2, meiaL * 0.8),
      ]
    }
    case 'beliche': {
      // De cima, como a imagem: a cama de cima (o estrado, o travesseiro na cabeceira e a beira do cobertor), os quatro
      // postes nos cantos e, no pé, a escada com os dois banzos e o degrau (o catre é uma cama só, sem poste nem
      // escada; a cama de dossel tem o teto).
      const yPe = hh - altura * 0.09
      const q = Math.min(hw, hh) * 0.14
      const poste = (x: number, y: number): Traco[] => quadro(x - q, y - q, x + q, y + q)
      return [
        ...quadro(-hw, -hh, hw, yPe),
        ...quadro(-hw * 0.72, -hh * 0.9, hw * 0.72, -hh * 0.66),
        linha(-hw, -hh * 0.4, hw),
        ...poste(-hw + q, -hh + q), ...poste(hw - q, -hh + q), ...poste(-hw + q, yPe - q), ...poste(hw - q, yPe - q),
        { x1: -hw * 0.5, y1: yPe, x2: -hw * 0.5, y2: hh }, { x1: hw * 0.5, y1: yPe, x2: hw * 0.5, y2: hh },
        linha(-hw * 0.5, (yPe + hh) / 2, hw * 0.5),
      ]
    }
    case 'armarioDeFerro': {
      // De cima, como a imagem: a tampa com a emenda entre uma porta e outra, o saco de lona deitado em cima das
      // primeiras e o capacete redondo na última (o armário de cozinha e o guarda-roupa têm a cornija de madeira; o
      // cofre é uma caixa só).
      const portas = Math.max(1, Math.round(largura / (altura * 0.68)))
      const capacete = altura * 0.48
      return [
        ...quadro(-hw, -hh, hw, hh),
        ...Array.from({ length: portas - 1 }, (_, i) => -hw + (largura * (i + 1)) / portas).map((x): Traco => ({ x1: x, y1: -hh, x2: x, y2: hh })),
        ...(largura >= altura * 1.6 ? aro(altura * 1.1, altura * 0.42, -hw + altura * 0.65, -hh * 0.08) : []),
        ...aro(capacete, capacete, hw - altura * 0.34, -hh * 0.08),
      ]
    }
    case 'radioDeCampanha': {
      // De cima, como a imagem: o tampo da mesa, a caixa do rádio no canto de trás com a janela do mostrador, os dois
      // fones redondos ligados pelo arco e o bloco de notas torto na frente (a escrivaninha tem o forro, o livro aberto
      // e o tinteiro).
      const fone = Math.min(largura, altura) * 0.16
      const yFone = -hh * 0.45
      return [
        ...quadro(-hw, -hh, hw, hh),
        ...quadro(-hw * 0.88, -hh * 0.86, -hw * 0.05, -hh * 0.14),
        linha(-hw * 0.78, -hh * 0.62, -hw * 0.3),
        ...aro(fone, fone, hw * 0.22, yFone),
        ...aro(fone, fone, hw * 0.62, yFone),
        linha(hw * 0.22, yFone - fone * 0.5, hw * 0.62),
        ...fechado([[-hw * 0.75, hh * 0.25], [-hw * 0.2, hh * 0.15], [-hw * 0.12, hh * 0.75], [-hw * 0.67, hh * 0.85]]),
      ]
    }
    // Lote L06 de 14/11/2026, o resto da base militar: os traços do desenhista.
    case 'holofote': {
      // A lente na frente (a elipse com as quatro varetas em X), a alça em U atrás e as sapatas quadradas das quatro
      // pernas nos cantos. A alça é aberta embaixo: sai o último traço do `fechado`.
      const r = Math.min(hw, hh)
      const v = r * 0.4
      const sapata = (sx: number, sy: number): Traco[] => quadro(sx * r * 0.77 - r * 0.13, sy * r * 0.72 - r * 0.13, sx * r * 0.77 + r * 0.13, sy * r * 0.72 + r * 0.13)
      return [
        ...aro(r * 1.36, r * 1.05, 0, r * 0.4),
        { x1: -v, y1: r * 0.4 - v * 0.77, x2: v, y2: r * 0.4 + v * 0.77 },
        { x1: v, y1: r * 0.4 - v * 0.77, x2: -v, y2: r * 0.4 + v * 0.77 },
        ...fechado([[-r * 0.3, -r * 0.56], [-r * 0.34, -r * 0.88], [r * 0.34, -r * 0.88], [r * 0.3, -r * 0.56]]).slice(0, 3),
        ...sapata(-1, -1), ...sapata(1, -1), ...sapata(1, 1), ...sapata(-1, 1),
      ]
    }
    case 'redeDeCamuflagem': {
      // A beira da rede cedendo para dentro entre as seis varas (os cantos e o meio dos lados compridos), o bico da
      // vara do meio e os estais de cada vara até a estaca, para fora.
      const varas: [number, number][] = [[-0.84, -0.78], [0, -0.8], [0.84, -0.78], [0.84, 0.78], [0, 0.8], [-0.84, 0.78]]
      const beira = varas.flatMap(([x, y], i): [number, number][] => {
        const [x2, y2] = varas[(i + 1) % varas.length]
        const [mx, my] = [((x + x2) / 2) * hw, ((y + y2) / 2) * hh]
        const k = (0.09 * Math.hypot((x2 - x) * hw, (y2 - y) * hh)) / Math.hypot(mx, my)
        return [[x * hw, y * hh], [mx * (1 - k), my * (1 - k)]]
      })
      const bico = Math.min(largura, altura) * 0.08
      return [...fechado(beira), ...aro(bico, bico, 0.04 * hw, -0.02 * hh), ...varas.map(([x, y]) => ({ x1: x * hw, y1: y * hh, x2: x * hw * 1.15, y2: y * hh * 1.23 }))]
    }
    case 'metralhadoraNoTripe': {
      // A arma apontada para o leste: a culatra, a camisa furada, o cano até a boca, as três pernas do tripé saindo da
      // cabeça e a caixa de munição ao norte. A conta é em px da pegada de partida (84 x 56).
      const u = Math.min(largura / 84, altura / 56)
      const perna = (x: number, y: number): Traco => ({ x1: -6 * u, y1: -2 * u, x2: x * u, y2: y * u })
      return [
        ...quadro(-27 * u, -7.6 * u, -1 * u, 3.6 * u),
        ...quadro(5 * u, -5.4 * u, 17 * u, 1.4 * u),
        linha(17 * u, -2 * u, 39.5 * u),
        perna(29, 9), perna(-34, -22), perna(-34, 20),
        ...quadro(-19.5 * u, -20.6 * u, -4.5 * u, -13.4 * u),
      ]
    }
    case 'paletesDeMadeira': {
      // O palete de cima: a beira, as quatro frestas entre as cinco tábuas ao comprido e o buraco da tábua quebrada.
      const r = Math.min(hw, hh)
      const [a, b] = [r * 0.86, r * 0.76]
      return [...quadro(-a, -b, a, b), ...[-0.56, -0.21, 0.21, 0.56].map((f) => linha(-a, b * f, a)), ...quadro(a * 0.2, b * 0.25, a * 0.5, b * 0.52)]
    }
    case 'gerador': {
      // A caixa do motor com a grade do radiador (as aletas) na ponta oeste, o painel com os três mostradores na frente
      // e o galão de lado, com o X das nervuras. A conta é em px da pegada de partida (84 x 56).
      const u = Math.min(largura / 84, altura / 56)
      return [
        ...quadro(-33 * u, -18 * u, 13 * u, 16 * u),
        ...quadro(-31 * u, -15.5 * u, -18 * u, 13.5 * u),
        ...[-27.8, -24.5, -21.2].map((x) => ({ x1: x * u, y1: -15.5 * u, x2: x * u, y2: 13.5 * u })),
        ...quadro(-12 * u, 3 * u, 10 * u, 13.5 * u),
        ...[-8.6, -4, 0.6].flatMap((x) => aro(3.4 * u, 3.4 * u, x * u, 6.8 * u)),
        ...quadro(18.9 * u, 6.7 * u, 36.1 * u, 19.3 * u),
        { x1: 18.9 * u, y1: 6.7 * u, x2: 36.1 * u, y2: 19.3 * u },
        { x1: 36.1 * u, y1: 6.7 * u, x2: 18.9 * u, y2: 19.3 * u },
      ]
    }
    case 'mastroComBandeira': {
      // O pedestal quadrado de dois degraus a oeste e a bandeira aberta ao vento para o leste, com as ondas nas duas
      // beiras, a ponta solta e o anel do emblema.
      const r = Math.min(hw, hh)
      const [px, py] = [-0.5 * hw, -0.04 * hh]
      const pano = (t: number, w: number): [number, number] => [px + t * 1.46 * r, py + t * 1.46 * r * 0.12 + (w + 0.07 * Math.min(1, t * 2) * Math.sin(t * 3.2 * Math.PI + 0.6)) * r]
      const [ex, ey] = pano(0.46, 0)
      return [
        ...quadro(px - 0.42 * r, py - 0.42 * r, px + 0.42 * r, py + 0.42 * r),
        ...quadro(px - 0.28 * r, py - 0.28 * r, px + 0.28 * r, py + 0.28 * r),
        ...fechado([...[0, 0.25, 0.5, 0.75, 1].map((t) => pano(t, -0.5)), pano(0.94, 0), ...[1, 0.75, 0.5, 0.25, 0].map((t) => pano(t, 0.5))]),
        ...aro(0.48 * r, 0.48 * r, ex, ey),
      ]
    }
    // Lote L07 de 14/11/2026, o mar e os piratas: os traços do desenhista.
    case 'caracolTelefone':
      // De cima, de lado: a casca redonda com a volta de dentro, o fone deitado na diagonal com as duas conchas, as duas
      // hastes dos olhos à direita e a ponta da cauda à esquerda (a câmera tem a caixa e a lente; o dourado, o brilho).
      return [
        ...aro(largura * 0.6, altura * 0.76, -hw * 0.14, -hh * 0.03),
        ...aro(largura * 0.22, altura * 0.3, -hw * 0.3, hh * 0.05),
        { x1: -hw * 0.05, y1: -hh * 0.57, x2: hw * 0.24, y2: hh * 0.5 },
        ...aro(altura * 0.25, altura * 0.25, -hw * 0.05, -hh * 0.57),
        ...aro(altura * 0.25, altura * 0.25, hw * 0.24, hh * 0.5),
        { x1: hw * 0.74, y1: -hh * 0.16, x2: hw * 0.89, y2: -hh * 0.52 },
        { x1: hw * 0.74, y1: hh * 0.2, x2: hw * 0.9, y2: hh * 0.56 },
        linha(-hw * 0.92, hh * 0.09, -hw * 0.74),
      ]
    case 'caracolTelefoneCamera':
      // De cima, de lado: a casca redonda, a caixa da câmera por cima dela e a lente redonda no meio da caixa, as duas
      // hastes dos olhos e a ponta da cauda (o comum tem o fone com as conchas).
      return [
        ...aro(largura * 0.6, altura * 0.76, -hw * 0.14, -hh * 0.03),
        ...quadro(-hw * 0.23, -hh * 0.43, hw * 0.35, hh * 0.37),
        ...aro(altura * 0.31, altura * 0.31, hw * 0.06, hh * 0.03),
        { x1: hw * 0.74, y1: -hh * 0.16, x2: hw * 0.89, y2: -hh * 0.52 },
        { x1: hw * 0.74, y1: hh * 0.2, x2: hw * 0.9, y2: hh * 0.56 },
        linha(-hw * 0.92, hh * 0.09, -hw * 0.74),
      ]
    case 'caracolTelefoneDourado':
      // Os traços do caracol-telefone e o brilho de quatro pontas no alto, à esquerda (é o ouro que o separa do comum).
      return [
        ...aro(largura * 0.6, altura * 0.76, -hw * 0.14, -hh * 0.03),
        ...aro(largura * 0.22, altura * 0.3, -hw * 0.3, hh * 0.05),
        { x1: -hw * 0.05, y1: -hh * 0.57, x2: hw * 0.24, y2: hh * 0.5 },
        ...aro(altura * 0.25, altura * 0.25, -hw * 0.05, -hh * 0.57),
        ...aro(altura * 0.25, altura * 0.25, hw * 0.24, hh * 0.5),
        { x1: hw * 0.74, y1: -hh * 0.16, x2: hw * 0.89, y2: -hh * 0.52 },
        { x1: hw * 0.74, y1: hh * 0.2, x2: hw * 0.9, y2: hh * 0.56 },
        { x1: -hw * 0.66, y1: -hh * 0.98, x2: -hw * 0.66, y2: -hh * 0.5 },
        linha(-hw * 0.8, -hh * 0.74, -hw * 0.52),
      ]
    case 'cartazDeProcurado':
      // De frente, num poste: o papel, a linha do título, o quadro com a cabeça da silhueta, a linha do valor e o pé do
      // poste (o quadro de avisos é largo, com três papéis).
      return [
        ...quadro(-hw * 0.89, -hh * 0.8, hw * 0.89, hh * 0.68),
        linha(-hw * 0.6, -hh * 0.66, hw * 0.6),
        ...quadro(-hw * 0.65, -hh * 0.43, hw * 0.65, hh * 0.26),
        ...aro(largura * 0.22, largura * 0.22, 0, -hh * 0.14),
        linha(-hw * 0.3, hh * 0.53, hw * 0.6),
        { x1: 0, y1: hh * 0.68, x2: 0, y2: hh },
      ]
    case 'frutaDeEspirais':
      // De cima: o corpo redondo, três espirais (a do meio maior), o cabo e a folha no alto (a moeda de ouro tem os dois
      // aros e a coroa).
      return [
        ...aro(largura * 0.87, altura * 0.83, 0, hh * 0.1),
        ...aro(largura * 0.24, altura * 0.24, 0, hh * 0.25),
        ...aro(largura * 0.18, altura * 0.18, -hw * 0.5, hh * 0.05),
        ...aro(largura * 0.18, altura * 0.18, hw * 0.5, hh * 0.05),
        { x1: 0, y1: -hh * 0.4, x2: hw * 0.07, y2: -hh * 0.65 },
        { x1: -hw * 0.63, y1: -hh * 0.51, x2: hw * 0.01, y2: -hh * 0.79 },
      ]
    case 'bandeiraPirata':
      // De frente: o mastro à esquerda, o pano com a ponta em rabo, a caveira e os dois ossos cruzados (o mastro com
      // bandeira e o estandarte não têm caveira).
      return [
        { x1: -hw * 0.67, y1: -hh * 0.94, x2: -hw * 0.67, y2: hh },
        ...fechado([[-hw * 0.63, -hh * 0.86], [hw * 0.97, -hh * 0.86], [hw * 0.82, -hh * 0.4], [hw * 0.97, hh * 0.07], [-hw * 0.63, hh * 0.07]]),
        ...aro(largura * 0.2, altura * 0.2, hw * 0.17, -hh * 0.42),
        { x1: -hw * 0.15, y1: -hh * 0.7, x2: hw * 0.5, y2: -hh * 0.12 },
        { x1: hw * 0.5, y1: -hh * 0.7, x2: -hw * 0.15, y2: -hh * 0.12 },
      ]
    case 'mesaDeNavegacao': {
      // De cima: o tampo, a carta aberta, a bússola redonda no canto da carta, a rota até o X, a carta enrolada atrás e
      // o tinteiro (a mesa de instrumentos tem as ferramentas em fila).
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.95, -hh * 0.92, hw * 0.95, hh * 0.92),
        ...quadro(-hw * 0.73, -hh * 0.6, hw * 0.56, hh * 0.75),
        ...aro(menor * 0.25, menor * 0.25, -hw * 0.67, -hh * 0.45),
        { x1: -hw * 0.4, y1: hh * 0.45, x2: hw * 0.3, y2: -hh * 0.05 },
        linha(hw * 0.14, -hh * 0.79, hw * 0.71),
        ...aro(menor * 0.1, menor * 0.1, hw * 0.81, hh * 0.32),
      ]
    }
    case 'laranjeiraEmCanteiro':
      // De cima: o canteiro quadrado (a borda e a boca), a copa redonda e três laranjas (o canteiro de flores é oval, de
      // pedras).
      return [
        ...quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96),
        ...quadro(-hw * 0.83, -hh * 0.83, hw * 0.83, hh * 0.83),
        ...aro(largura * 0.72, altura * 0.72, -hw * 0.03, -hh * 0.05),
        ...aro(largura * 0.1, altura * 0.1, -hw * 0.3, -hh * 0.2),
        ...aro(largura * 0.1, altura * 0.1, hw * 0.25, hh * 0.2),
        ...aro(largura * 0.1, altura * 0.1, hw * 0.2, -hh * 0.35),
      ]
    // Lote L08 de 14/11/2026 (o resto do mar e dos piratas): os traços do desenhista.
    case 'pratoDeCarne':
      // De cima: a travessa oval, a carne grande da frente e a pequena de trás, e o osso atravessado com o nó na ponta (os pratos têm o prato redondo e a caneca).
      return [
        ...aro(largura * 0.94, altura * 0.9),
        ...aro(largura * 0.46, altura * 0.44, -hw * 0.09, hh * 0.14),
        ...aro(largura * 0.3, altura * 0.3, hw * 0.38, -hh * 0.31),
        { x1: -hw * 0.73, y1: hh * 0.42, x2: hw * 0.55, y2: -hh * 0.14 },
        ...aro(altura * 0.14, altura * 0.14, -hw * 0.76, hh * 0.44),
      ]
    case 'pranchaDoNavio':
      // De cima: as duas tábuas compridas com a fresta no meio, as travessas de través, o pino da dobradiça numa ponta e a cinta de ferro na outra (o píer tem as estacas; a escada de cerco, o vão entre os banzos).
      return [
        ...quadro(-hw + altura * 0.2, -hh * 0.86, hw - altura * 0.04, hh * 0.86),
        linha(-hw + altura * 0.2, 0, hw - altura * 0.04),
        { x1: -hw + altura * 0.1, y1: -hh * 0.9, x2: -hw + altura * 0.1, y2: hh * 0.9 },
        ...[0, 1, 2, 3].map((i) => ({ x1: -hw + altura * 1.12 + ((largura - altura * 1.67) * i) / 3, y1: -hh * 0.76, x2: -hw + altura * 1.12 + ((largura - altura * 1.67) * i) / 3, y2: hh * 0.76 })),
        { x1: hw - altura * 0.165, y1: -hh * 0.82, x2: hw - altura * 0.165, y2: hh * 0.82 },
      ]
    case 'esqueletoDePeixe':
      // De cima, de lado: a coluna comprida, as costelas da barriga e os espinhos de cima inclinados para o rabo, o crânio grande à direita com a órbita e o rabo em V à esquerda (os ossos têm o crânio redondo e o osso solto).
      return [
        linha(-hw * 0.7, 0, hw * 0.47),
        ...[0, 1, 2, 3].map((i) => ({ x1: hw * (0.4 - i * 0.18), y1: 0, x2: hw * (0.3 - i * 0.18), y2: hh * (0.8 - i * 0.1) })),
        ...[0, 1, 2, 3].map((i) => ({ x1: hw * (0.4 - i * 0.26), y1: 0, x2: hw * (0.33 - i * 0.26), y2: -hh * (0.5 - i * 0.06) })),
        ...fechado([[hw * 0.47, -hh * 0.43], [hw * 0.67, -hh * 0.6], [hw * 0.95, -hh * 0.19], [hw * 0.97, hh * 0.2], [hw * 0.55, hh * 0.55]]),
        ...aro(altura * 0.16, altura * 0.16, hw * 0.71, -hh * 0.26),
        { x1: -hw * 0.7, y1: 0, x2: -hw, y2: -hh * 0.9 },
        { x1: -hw * 0.7, y1: 0, x2: -hw, y2: hh * 0.9 },
      ]
    case 'navioNaGarrafa':
      // De cima: a tábua, a garrafa deitada (o corpo, o ombro e o gargalo com a rolha) e, dentro dela, o casco em ponta com os três mastros atravessados (a bola de cristal é redonda, no pé).
      return [
        ...quadro(-hw * 0.98, -hh * 0.96, hw * 0.98, hh * 0.96),
        ...fechado([[-hw * 0.86, -hh * 0.67], [hw * 0.39, -hh * 0.67], [hw * 0.62, -hh * 0.28], [hw * 0.97, -hh * 0.28], [hw * 0.97, hh * 0.28], [hw * 0.62, hh * 0.28], [hw * 0.39, hh * 0.67], [-hw * 0.86, hh * 0.67]]),
        ...fechado([[-hw * 0.64, -hh * 0.3], [hw * 0.2, -hh * 0.3], [hw * 0.36, 0], [hw * 0.2, hh * 0.3], [-hw * 0.64, hh * 0.3]]),
        ...[-0.39, -0.13, 0.12].map((x) => ({ x1: hw * x, y1: -hh * 0.5, x2: hw * x, y2: hh * 0.5 })),
      ]
    case 'conchaMagica':
      // De cima: o corpo da concha, o cone da espiral à esquerda com uma volta marcada, a boca comprida aberta embaixo e o canal à direita (o caracol tem o corpo do bicho e as hastes).
      return [
        ...aro(largura * 0.7, altura * 0.68, hw * 0.07, -hh * 0.05),
        { x1: -hw * 0.36, y1: -hh * 0.6, x2: -hw * 0.96, y2: -hh * 0.25 },
        { x1: -hw * 0.36, y1: hh * 0.32, x2: -hw * 0.96, y2: -hh * 0.18 },
        { x1: -hw * 0.62, y1: -hh * 0.48, x2: -hw * 0.62, y2: hh * 0.1 },
        ...fechado([[-hw * 0.3, hh * 0.04], [hw * 0.43, -hh * 0.11], [hw * 0.83, hh * 0.23], [hw * 0.5, hh * 0.32], [-hw * 0.26, hh * 0.23]]),
        { x1: hw * 0.64, y1: hh * 0.14, x2: hw * 0.94, y2: hh * 0.32 },
      ]
    case 'lanternaDePedra': {
      // De cima: o telhado de seis águas (o sextavado com as seis arestas até a joia) e a joia redonda no alto (o pilar é quadrado; o poço, redondo e cheio).
      const quina = (i: number, k: number): readonly [number, number] => [hw * k * Math.cos((i * Math.PI) / 3), hh * k * Math.sin((i * Math.PI) / 3)]
      const quinas = [0, 1, 2, 3, 4, 5]
      return [
        ...fechado(quinas.map((i) => quina(i, 0.97))),
        ...quinas.map((i) => {
          const [x1, y1] = quina(i, 0.97)
          const [x2, y2] = quina(i, 0.12)
          return { x1, y1, x2, y2 }
        }),
        ...aro(largura * 0.22, altura * 0.22),
      ]
    }
    // Lote L09 de 14/11/2026 (a taverna e a festa): os traços do desenhista.
    case 'balcaoDeTaverna': {
      // O balcão no fundo com o barril deitado da chopeira na ponta, a barra de pé na frente e três banquetas redondas.
      const frente = -hh + altura * 0.575
      const banqueta = altura * 0.22
      return [
        ...quadro(-hw, -hh, hw, frente),
        ...quadro(-hw * 0.94, -hh + altura * 0.14, -hw * 0.52, frente - altura * 0.14),
        linha(-hw * 0.96, frente + altura * 0.05, hw * 0.96),
        ...[-hw * 0.66, 0, hw * 0.66].flatMap((x) => aro(banqueta, banqueta, x, hh * 0.6)),
      ]
    }
    case 'alvoDeDardos': {
      // Em pé, de frente: o armário, as duas portas abertas dos lados e o alvo redondo com o anel triplo e a mosca.
      const k = Math.min(largura / 72.8, altura / 50.4)
      const meio = -1.6 * k
      return [
        ...quadro(-19 * k, -24.2 * k, 19 * k, 23.2 * k),
        ...quadro(-35.6 * k, -23.2 * k, -19 * k, 22.2 * k),
        ...quadro(19 * k, -23.2 * k, 35.6 * k, 22.2 * k),
        ...aro(31.2 * k, 31.2 * k, 0, meio),
        ...aro(15.8 * k, 15.8 * k, 0, meio),
        ...aro(2.6 * k, 2.6 * k, 0, meio),
      ]
    }
    case 'mesaDeQuedaDeBraco': {
      // A mesa no meio com o risco escavado e as duas almofadas de cotovelo, os dois pinos de pegada e uma banqueta de cada lado.
      const banqueta = altura * 0.29
      return [
        ...quadro(-hw * 0.5, -hh * 0.86, hw * 0.5, hh * 0.86),
        { x1: 0, y1: -hh * 0.38, x2: 0, y2: hh * 0.38 },
        ...quadro(-hw * 0.32, -hh * 0.17, -hw * 0.12, hh * 0.17),
        ...quadro(hw * 0.12, -hh * 0.17, hw * 0.32, hh * 0.17),
        ...aro(altura * 0.08, altura * 0.08, -hw * 0.36, -hh * 0.55),
        ...aro(altura * 0.08, altura * 0.08, hw * 0.36, hh * 0.55),
        ...aro(banqueta, banqueta, -hw * 0.72, 0),
        ...aro(banqueta, banqueta, hw * 0.72, 0),
      ]
    }
    case 'varalDeBandeirinhas': {
      // Os dois mastros nas pontas, a corda entre eles e seis bandeirinhas penduradas, com o recorte em V embaixo.
      const corda = -hh * 0.6
      const passo = (largura * 0.86) / 6
      const bandeira = (i: number): Traco[] => {
        const x0 = -hw * 0.86 + (i + 0.12) * passo
        const x1 = x0 + passo * 0.76
        return fechado([[x0, corda], [x1, corda], [x1, hh * 0.3], [(x0 + x1) / 2, 0], [x0, hh * 0.3]])
      }
      return [...aro(altura * 0.16, altura * 0.16, -hw * 0.95, corda), ...aro(altura * 0.16, altura * 0.16, hw * 0.95, corda), linha(-hw * 0.95, corda, hw * 0.95), ...[0, 1, 2, 3, 4, 5].flatMap(bandeira)]
    }
    case 'varalDeLanternas': {
      // Os dois mastros nas pontas, a corda entre eles e sete lanternas redondas penduradas logo abaixo dela.
      const corda = -hh * 0.6
      const lanterna = Math.min(altura * 0.7, largura * 0.09)
      const meios = [-3, -2, -1, 0, 1, 2, 3].map((i) => i * largura * 0.12)
      return [...aro(altura * 0.16, altura * 0.16, -hw * 0.95, corda), ...aro(altura * 0.16, altura * 0.16, hw * 0.95, corda), linha(-hw * 0.95, corda, hw * 0.95), ...meios.flatMap((x) => aro(lanterna, lanterna, x, corda + lanterna / 2))]
    }
    case 'mastroDeFitas': {
      // A coroa no meio e as doze fitas em raio até as estacas em roda, de cima.
      const r = Math.min(hw, hh)
      const fita = (i: number): Traco => {
        const a = (i + 0.5) * (Math.PI / 6)
        return { x1: Math.cos(a) * r * 0.17, y1: Math.sin(a) * r * 0.17, x2: Math.cos(a) * r * 0.8, y2: Math.sin(a) * r * 0.8 }
      }
      return [...aro(r * 0.34, r * 0.34), ...aro(r * 0.14, r * 0.14), ...Array.from({ length: 12 }, (_, i) => fita(i))]
    }
    // Lote L10 de 14/11/2026 (o resto da taverna e da festa): os traços do desenhista.
    case 'caixaDeFogosDeArtificio': {
      // O caixote aberto com a roda de fogo (dois aros) e uma fileira de tubos, e os dois foguetes de vara fora, à direita.
      const roda = largura * 0.4
      return [
        ...quadro(-hw * 0.97, -hh * 0.93, hw * 0.44, hh * 0.9),
        ...aro(roda, roda, -hw * 0.46, -hh * 0.16),
        ...aro(roda * 0.35, roda * 0.35, -hw * 0.46, -hh * 0.16),
        linha(-hw * 0.9, hh * 0.62, hw * 0.38),
        { x1: hw * 0.53, y1: hh * 0.54, x2: hw * 0.87, y2: -hh * 0.5 },
        { x1: hw * 0.92, y1: hh * 0.92, x2: hw * 0.72, y2: -hh * 0.28 },
      ]
    }
    case 'barracaDeJogosDaFeira':
      // O toldo no fundo, a pirâmide de latas no pedestal à esquerda, a mesa das argolas com uma argola à direita e o balcão na frente.
      return [
        ...quadro(-hw * 0.98, -hh * 0.99, hw * 0.98, -hh * 0.52),
        ...fechado([[-hw * 0.61, -hh * 0.3], [-hw * 0.82, hh * 0.16], [-hw * 0.4, hh * 0.16]]),
        ...quadro(hw * 0.04, -hh * 0.38, hw * 0.92, hh * 0.48),
        ...aro(largura * 0.12, largura * 0.12, hw * 0.48, hh * 0.05),
        ...quadro(-hw * 0.97, hh * 0.64, hw * 0.97, hh * 0.97),
      ]
    case 'barracaDeEspetinho': {
      // A lona no fundo, o fogareiro comprido com três espetos atravessados, o saco de carvão redondo à esquerda e a bancada à direita.
      const saco = Math.min(largura, altura) * 0.27
      return [
        ...quadro(-hw * 0.98, -hh * 0.98, hw * 0.98, -hh * 0.2),
        ...quadro(-hw * 0.66, 0, hw * 0.36, hh * 0.46),
        ...[-0.42, -0.15, 0.12].map((f) => ({ x1: hw * f, y1: -hh * 0.08, x2: hw * f, y2: hh * 0.54 })),
        ...aro(saco, saco, -hw * 0.82, hh * 0.6),
        ...quadro(hw * 0.46, -hh * 0.06, hw * 0.97, hh * 0.95),
      ]
    }
    case 'churrasqueira':
      // A caixa de tijolo e a bancada lado a lado, a boca da caixa, três varetas da grelha no vão e a tábua na bancada.
      return [
        ...quadro(-hw * 0.97, -hh * 0.95, hw * 0.97, hh * 0.95),
        ...quadro(-hw * 0.8, -hh * 0.6, hw * 0.2, hh * 0.95),
        { x1: hw * 0.37, y1: -hh * 0.95, x2: hw * 0.37, y2: hh * 0.95 },
        ...[-0.55, -0.3, -0.05].map((f) => ({ x1: hw * f, y1: -hh * 0.5, x2: hw * f, y2: hh * 0.85 })),
        ...quadro(hw * 0.5, -hh * 0.8, hw * 0.84, -hh * 0.3),
      ]
    case 'harpa': {
      // De frente (em pé, como a lápide): a coluna à esquerda, o pescoço em S no alto, a caixa na diagonal, o pé e três cordas.
      const corda = (u: number, topo: number, base: number): Traco => ({ x1: hw * u, y1: hh * topo, x2: hw * u, y2: hh * base })
      return [
        { x1: -hw * 0.65, y1: hh * 0.94, x2: -hw * 0.65, y2: -hh * 0.94 },
        { x1: -hw * 0.64, y1: -hh * 0.94, x2: -hw * 0.29, y2: -hh * 0.84 },
        { x1: -hw * 0.29, y1: -hh * 0.84, x2: hw * 0.38, y2: -hh * 0.66 },
        { x1: hw * 0.38, y1: -hh * 0.66, x2: hw * 0.83, y2: -hh * 0.41 },
        { x1: -hw * 0.25, y1: hh * 0.78, x2: hw * 0.79, y2: -hh * 0.44 },
        linha(-hw * 0.85, hh * 0.94, hw * 0.1),
        corda(-0.1, -0.79, 0.6), corda(0.25, -0.7, 0.19), corda(0.55, -0.57, -0.16),
      ]
    }
    case 'tambores': {
      // Os três tambores (aros do tamanho de cada pele), o pandeiro (aro duplo) na frente e as duas baquetas cruzadas no grande.
      const tambor = (x: number, y: number, r: number): Traco[] => aro(largura * r, altura * r, hw * x, hh * y)
      return [
        ...tambor(-0.34, -0.34, 0.57),
        ...tambor(0.61, -0.43, 0.36),
        ...tambor(-0.43, 0.61, 0.33),
        ...tambor(0.47, 0.53, 0.36),
        ...tambor(0.47, 0.53, 0.26),
        { x1: -hw * 0.75, y1: -hh * 0.6, x2: hw * 0.05, y2: -hh * 0.1 },
        { x1: -hw * 0.75, y1: -hh * 0.1, x2: hw * 0.05, y2: -hh * 0.6 },
      ]
    }
    // Lote L11 de 14/11/2026 (o descanso e a brincadeira): os traços do desenhista.
    case 'redeDeDormir': {
      // De cima: os dois postes nas pontas, as cordas e os punhos até o pano, e o pano em fuso, com a faixa do meio ao comprido.
      const poste = Math.min(largura, altura) * 0.18
      const fuso: readonly (readonly [number, number])[] = [[-hw * 0.6, 0], [-hw * 0.3, -hh * 0.6], [0, -hh * 0.68], [hw * 0.3, -hh * 0.6], [hw * 0.6, 0], [hw * 0.3, hh * 0.6], [0, hh * 0.68], [-hw * 0.3, hh * 0.6]]
      return [...aro(poste, poste, -hw * 0.94, 0), ...aro(poste, poste, hw * 0.94, 0), linha(-hw * 0.88, 0, -hw * 0.6), linha(hw * 0.6, 0, hw * 0.88), ...fechado(fuso), linha(-hw * 0.4, -hh * 0.18, hw * 0.4), linha(-hw * 0.4, hh * 0.18, hw * 0.4)]
    }
    case 'guardaSolComEspreguicadeira': {
      // De cima: o guarda-sol octógono a noroeste com os quatro diâmetros dos gomos e o mastro, e a espreguiçadeira a leste, comprida de norte a sul, com a dobra do encosto.
      const [gx, gy, rx, ry] = [-hw * 0.27, -hh * 0.27, hw * 0.71, hh * 0.71]
      const oito = Array.from({ length: 8 }, (_, i): readonly [number, number] => [gx + rx * Math.cos((i * Math.PI) / 4 + Math.PI / 8), gy + ry * Math.sin((i * Math.PI) / 4 + Math.PI / 8)])
      const gomos = [0, 1, 2, 3].map((i): Traco => ({ x1: gx - rx * Math.cos((i * Math.PI) / 4), y1: gy - ry * Math.sin((i * Math.PI) / 4), x2: gx + rx * Math.cos((i * Math.PI) / 4), y2: gy + ry * Math.sin((i * Math.PI) / 4) }))
      return [...fechado(oito), ...gomos, ...quadro(hw * 0.46, -hh * 0.54, hw * 0.9, hh * 0.93), linha(hw * 0.46, -hh * 0.11, hw * 0.9)]
    }
    case 'toalhaDePiquenique': {
      // De cima: a toalha torta com a ponta do sudeste dobrada para cima, o prato a sudoeste, a cesta com a alça a nordeste e a garrafa deitada no sul.
      const menor = Math.min(largura, altura)
      return [
        ...fechado([[-hw * 0.9, -hh * 0.82], [hw * 0.88, -hh * 0.92], [hw * 0.94, hh * 0.5], [hw * 0.6, hh * 0.9], [-hw * 0.86, hh * 0.92]]),
        { x1: hw * 0.94, y1: hh * 0.5, x2: hw * 0.62, y2: hh * 0.52 },
        ...aro(menor * 0.25, menor * 0.25, -hw * 0.44, hh * 0.22),
        ...quadro(hw * 0.2, -hh * 0.66, hw * 0.76, -hh * 0.08),
        { x1: hw * 0.48, y1: -hh * 0.66, x2: hw * 0.48, y2: -hh * 0.08 },
        { x1: -hw * 0.11, y1: hh * 0.58, x2: hw * 0.32, y2: hh * 0.39 },
      ]
    }
    case 'xadrezDeJardim': {
      // De cima: o meio-fio quadrado e o tabuleiro de oito por oito dentro dele (a mesa de jogo tem só quatro casas, num tampo).
      const m = Math.min(hw, hh) * 0.96
      const d = m * 0.95
      const grade = Array.from({ length: 7 }, (_, i): Traco[] => { const t = -d + ((i + 1) * 2 * d) / 8; return [linha(-d, t, d), { x1: t, y1: -d, x2: t, y2: d }] }).flat()
      return [...quadro(-m, -m, m, m), ...quadro(-d, -d, d, d), ...grade]
    }
    case 'bolicheDeGrama': {
      // De cima: os oito pinos em pé no losango (o nono, caído, é um risco na diagonal) e a bola grande no canto do sudoeste.
      const R = Math.min(hw, hh)
      const pino = R * 0.3
      const lugares = [-1, 0, 1].flatMap((u) => [-1, 0, 1].map((v): readonly [number, number] => [u, v])).filter(([u, v]) => !(u === 1 && v === 0))
      return [...lugares.flatMap(([u, v]) => aro(pino, pino, (u - v) * R * 0.3, -R * 0.1 + (u + v) * R * 0.3)), ...aro(R * 0.48, R * 0.48, -R * 0.55, R * 0.64), { x1: R * 0.36, y1: R * 0.42, x2: R * 0.84, y2: R * 0.84 }]
    }
    case 'gangorra': {
      // De cima: a tábua comprida, os dois pilares do eixo ao norte e ao sul do meio, e as barras dos pegadores de través perto das pontas.
      const p = Math.min(largura, altura) * 0.1
      return [...quadro(-hw * 0.97, -hh * 0.33, hw * 0.97, hh * 0.33), ...quadro(-p, -hh * 0.8, p, -hh * 0.38), ...quadro(-p, hh * 0.38, p, hh * 0.8), { x1: -hw * 0.8, y1: -hh * 0.72, x2: -hw * 0.8, y2: hh * 0.72 }, { x1: hw * 0.8, y1: -hh * 0.72, x2: hw * 0.8, y2: hh * 0.72 }]
    }
    // Lote L12 de 14/11/2026 (o resto do descanso e da brincadeira): os traços do desenhista.
    case 'escorregador': {
      // De cima, comprido em x: a escada de dois banzos com cinco degraus no poente, a plataforma quadrada no meio e a calha comprida até o nascente, com as duas beiras de madeira.
      const pe = -hw + altura * 0.04
      const p0 = pe + altura * 0.52
      const p1 = p0 + altura * 0.56
      return [
        linha(pe, -altura * 0.27, p0),
        linha(pe, altura * 0.27, p0),
        ...[1, 2, 3, 4, 5].map((i): Traco => ({ x1: pe + ((p0 - pe) * i) / 6, y1: -altura * 0.27, x2: pe + ((p0 - pe) * i) / 6, y2: altura * 0.27 })),
        ...quadro(p0, -altura * 0.42, p1, altura * 0.42),
        ...quadro(p1, -altura * 0.22, hw - altura * 0.02, altura * 0.22),
        linha(p1, -altura * 0.15, hw - altura * 0.04),
        linha(p1, altura * 0.15, hw - altura * 0.04),
      ]
    }
    case 'aquario':
      // De cima: o móvel, o tanque com a moldura por dentro, um peixe de rabo em leque no meio e duas ondas da areia no fundo.
      return [
        ...quadro(-hw * 0.98, -hh * 0.96, hw * 0.98, hh * 0.96),
        ...quadro(-hw * 0.88, -hh * 0.78, hw * 0.88, hh * 0.78),
        ...aro(largura * 0.16, altura * 0.2, -hw * 0.04, hh * 0.08),
        ...fechado([[hw * 0.04, hh * 0.08], [hw * 0.2, -hh * 0.1], [hw * 0.2, hh * 0.26]]),
        linha(-hw * 0.7, hh * 0.52, -hw * 0.3),
        linha(hw * 0.32, -hh * 0.48, hw * 0.7),
      ]
    case 'ofuro':
      // De cima: a tina quadrada no canto de trás, a água por dentro da borda, a beira da tampa de tábuas sobre a parte de trás, o balde redondo no canto da frente e as ripas do estrado no lado livre.
      return [
        ...quadro(-hw * 0.97, -hh * 0.97, hw * 0.49, hh * 0.49),
        ...quadro(-hw * 0.84, -hh * 0.84, hw * 0.36, hh * 0.36),
        linha(-hw * 0.97, -hh * 0.36, hw * 0.49),
        linha(-hw * 0.97, -hh * 0.56, hw * 0.49),
        ...aro(largura * 0.2, altura * 0.2, hw * 0.75, hh * 0.74),
        linha(hw * 0.58, -hh * 0.6, hw * 0.97),
        linha(hw * 0.58, -hh * 0.2, hw * 0.97),
        linha(hw * 0.58, hh * 0.2, hw * 0.97),
      ]
    case 'telescopio':
      // De cima: o tubo comprido na diagonal, fino na ocular embaixo à esquerda e largo no para-sol em cima à direita, as três pernas abertas da cabeça e a carta do céu no canto de trás.
      return [
        ...fechado([[-hw * 0.69, hh * 0.43], [hw * 0.54, -hh * 0.68], [hw * 0.74, -hh * 0.43], [-hw * 0.56, hh * 0.58]]),
        { x1: -hw * 0.12, y1: hh * 0.08, x2: hw * 0.38, y2: hh * 0.68 },
        { x1: -hw * 0.12, y1: hh * 0.08, x2: -hw * 0.9, y2: hh * 0.01 },
        { x1: -hw * 0.12, y1: hh * 0.08, x2: -hw * 0.05, y2: -hh * 0.7 },
        ...quadro(-hw * 0.81, -hh * 0.78, -hw * 0.29, -hh * 0.42),
      ]
    case 'globoTerrestre': {
      // De cima: a esfera, o anel do horizonte em volta dela (beira de dentro e de fora), o meridiano atravessado no rumo do polo e os quatro pés saindo nas diagonais.
      const m = Math.min(hw, hh)
      return [
        ...aro(m * 1.32, m * 1.32),
        ...aro(m * 1.45, m * 1.45),
        ...aro(m * 1.87, m * 1.87),
        { x1: m * 0.3, y1: m * 0.74, x2: -m * 0.3, y2: -m * 0.74 },
        ...[1, 3, 5, 7].map((i): Traco => ({ x1: Math.cos((i * Math.PI) / 4) * m * 0.94, y1: Math.sin((i * Math.PI) / 4) * m * 0.94, x2: Math.cos((i * Math.PI) / 4) * m * 1.04, y2: Math.sin((i * Math.PI) / 4) * m * 1.04 })),
      ]
    }
    case 'pebolim': {
      // De cima: a caixa de borda grossa, o campo com a linha e o círculo do meio e as oito varetas atravessadas de lado a lado, saindo da caixa para os punhos.
      const campo = hw * 0.88
      return [
        ...quadro(-hw * 0.99, -hh * 0.62, hw * 0.99, hh * 0.62),
        ...quadro(-campo, -hh * 0.48, campo, hh * 0.48),
        { x1: 0, y1: -hh * 0.48, x2: 0, y2: hh * 0.48 },
        ...aro(altura * 0.26, altura * 0.26),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Traco => ({ x1: -campo + (campo * (i + 0.5)) / 4, y1: -hh * 0.96, x2: -campo + (campo * (i + 0.5)) / 4, y2: hh * 0.96 })),
      ]
    }
    // Lote L13 de 14/11/2026 (o torneio e a cidade): os traços do desenhista.
    case 'arquibancadaDeTorneio': {
      // As beiras dos degraus de través, o corredor no meio, o guarda-corpo atrás e a barra em bicos do pano na frente (o palco de bardo é um tablado só, com a cortina franzida atrás).
      const frente = hh * 0.76
      const fundo = -hh * 0.86
      const beiras = [1, 2, 3].map((i) => linha(-hw * 0.99, fundo + ((frente - fundo) * i) / 4, hw * 0.99))
      const bicos = Array.from({ length: 12 }, (_, i) => ({ x1: -hw + (largura * i) / 12, y1: hh * (i % 2 === 0 ? 0.76 : 0.97), x2: -hw + (largura * (i + 1)) / 12, y2: hh * (i % 2 === 0 ? 0.97 : 0.76) }))
      return [...quadro(-hw * 0.99, fundo, hw * 0.99, frente), ...beiras, { x1: -hw * 0.075, y1: fundo, x2: -hw * 0.075, y2: frente }, { x1: hw * 0.075, y1: fundo, x2: hw * 0.075, y2: frente }, linha(-hw * 0.97, -hh * 0.93, hw * 0.97), ...bicos]
    }
    case 'licaDeJusta': {
      // Ao longo do lado maior: as duas beiras da trave no meio, os postes de través a cada painel e os bicos do pano nas duas beiras (o muro de pedra tem a capa de lajes; a cerca, mourões redondos e fio).
      const deitado = largura >= altura
      const meioC = deitado ? hw : hh
      const meiaL = deitado ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const paineis = Math.max(1, Math.round(meioC / (meiaL * 2)))
      const dentes = paineis * 4
      const bicos = (lado: number): Traco[] => Array.from({ length: dentes }, (_, i) => traco(-meioC + (2 * meioC * i) / dentes, lado * meiaL * (i % 2 === 0 ? 0.7 : 0.97), -meioC + (2 * meioC * (i + 1)) / dentes, lado * meiaL * (i % 2 === 0 ? 0.97 : 0.7)))
      const postes = Array.from({ length: paineis + 1 }, (_, i) => traco(-meioC + (2 * meioC * i) / paineis, -meiaL * 0.75, -meioC + (2 * meioC * i) / paineis, meiaL * 0.75))
      return [traco(-meioC, -meiaL * 0.2, meioC, -meiaL * 0.2), traco(-meioC, meiaL * 0.2, meioC, meiaL * 0.2), ...postes, ...bicos(-1), ...bicos(1)]
    }
    case 'posteDeAmarrarCavalos': {
      // A trave deitada de ponta a ponta (duas linhas), os postes redondos debaixo das pontas, as duas argolas caídas para a frente e a ferradura no chão (a cerca tem mourões a cada casa e fio fino).
      const r = Math.min(largura, altura)
      const y = -hh * 0.12
      return [linha(-hw * 0.98, y - r * 0.15, hw * 0.98), linha(-hw * 0.98, y + r * 0.15, hw * 0.98), ...aro(r * 0.42, r * 0.42, -hw * 0.86, y), ...aro(r * 0.42, r * 0.42, hw * 0.86, y), ...aro(r * 0.24, r * 0.2, -hw * 0.35, y + r * 0.17), ...aro(r * 0.24, r * 0.2, hw * 0.35, y + r * 0.17), ...fechado([[-hw * 0.36, hh * 0.85], [-hw * 0.3, hh * 0.45], [-hw * 0.24, hh * 0.85]]).slice(0, 2)]
    }
    case 'bueiro': {
      // A moldura de pedra (dois quadrados), as barras de pé da grade e a travessa no meio (a cela com grade é alta e de pé; o bueiro é rente, com a moldura em volta).
      const bx = hw * 0.7
      const by = hh * 0.7
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), ...quadro(-bx, -by, bx, by), ...[-0.66, -0.33, 0, 0.33, 0.66].map((f) => ({ x1: f * bx, y1: -by, x2: f * bx, y2: by })), linha(-bx, 0, bx)]
    }
    case 'relogioDeSol': {
      // O degrau oitavado, o mostrador redondo, o gnômon do meio para o norte com a cunha da sombra e as linhas das horas em leque (o poço tem a boca escura; o pilar, o quadrado do plinto).
      const r = Math.min(hw, hh)
      const oitavado = fechado(Array.from({ length: 8 }, (_, k): readonly [number, number] => [Math.cos(Math.PI / 8 + (k * Math.PI) / 4) * r * 1.04, Math.sin(Math.PI / 8 + (k * Math.PI) / 4) * r * 1.04]))
      const horas = [0, 2, 4, 8, 10, 12].map((k): Traco => { const a = Math.PI + (k * Math.PI) / 12; return { x1: Math.cos(a) * r * 0.38, y1: Math.sin(a) * r * 0.38, x2: Math.cos(a) * r * 0.5, y2: Math.sin(a) * r * 0.5 } })
      return [...oitavado, ...aro(r * 1.2, r * 1.2), { x1: 0, y1: r * 0.1, x2: 0, y2: -r * 0.5 }, { x1: 0, y1: -r * 0.5, x2: r * 0.24, y2: -r * 0.31 }, ...horas]
    }
    case 'sinoNoSuporte': {
      // A trave de ponta a ponta, as sapatas de norte a sul nas pontas e o sino debaixo da trave, a boca e a coroa em dois aros (o balanço tem cavaletes em A e dois assentos).
      const r = Math.min(largura, altura) * 0.36
      return [...quadro(-hw * 0.93, -hh * 0.12, hw * 0.93, hh * 0.12), { x1: -hw * 0.8, y1: -hh * 0.86, x2: -hw * 0.8, y2: hh * 0.86 }, { x1: hw * 0.8, y1: -hh * 0.86, x2: hw * 0.8, y2: hh * 0.86 }, ...aro(r * 2, r * 2), ...aro(r, r)]
    }
    // Lote L14 de 14/11/2026 (o resto da cidade e vila): os traços do desenhista.
    case 'tearDePedal':
      // De cima: o quadro com os dois trilhos, os fios do urdume de pé, a trave do castelo atravessada, o pano tecido e o banco do tecelão na frente.
      return [
        ...quadro(-hw * 0.94, -hh * 0.98, hw * 0.94, hh * 0.38),
        ...[-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((t) => ({ x1: hw * t, y1: -hh * 0.78, x2: hw * t, y2: -hh * 0.06 })),
        linha(-hw * 0.98, -hh * 0.53, hw * 0.98),
        ...quadro(-hw * 0.72, -hh * 0.02, hw * 0.72, hh * 0.25),
        ...quadro(-hw * 0.6, hh * 0.6, hw * 0.6, hh * 0.9),
      ]
    case 'rocaDeFiar':
      // De lado, como o desenho: a roda à direita com dois raios cruzados, a mesa inclinada, as pernas, o pedal no chão e a vara da roca à esquerda com o rolo de lã.
      return [
        ...aro(altura * 0.54, altura * 0.54, hw * 0.48, -hh * 0.34),
        { x1: hw * 0.48, y1: -hh * 0.88, x2: hw * 0.48, y2: hh * 0.2 },
        linha(hw * 0.02, -hh * 0.34, hw * 0.94),
        { x1: -hw * 0.94, y1: hh * 0.06, x2: hw * 0.96, y2: hh * 0.26 },
        { x1: -hw * 0.78, y1: hh * 0.1, x2: -hw * 0.92, y2: hh * 0.9 },
        { x1: hw * 0.72, y1: hh * 0.3, x2: hw * 0.8, y2: hh * 0.9 },
        linha(-hw * 0.28, hh * 0.86, hw * 0.68),
        { x1: -hw * 0.84, y1: hh * 0.06, x2: -hw * 0.84, y2: -hh * 0.94 },
        ...aro(largura * 0.13, altura * 0.3, -hw * 0.84, -hh * 0.6),
      ]
    case 'lagarDeUva':
      // De cima: o tabuleiro quadrado, o cesto redondo no meio com o prato dentro, a alavanca comprida atravessada e o balde na frente, debaixo da bica.
      return [
        ...quadro(-hw * 0.94, -hh * 0.98, hw * 0.94, hh * 0.52),
        ...aro(largura * 0.63, largura * 0.63, 0, -hh * 0.23),
        ...aro(largura * 0.42, largura * 0.42, 0, -hh * 0.23),
        { x1: -hw * 0.76, y1: hh * 0.06, x2: hw * 0.76, y2: -hh * 0.52 },
        { x1: 0, y1: hh * 0.52, x2: 0, y2: hh * 0.62 },
        ...aro(largura * 0.22, largura * 0.22, 0, hh * 0.79),
      ]
    case 'moDePedra':
      // De cima: o estrado, as duas pedras redondas (a de baixo maior) com o olho no meio, o cabo perto da beira, o saco e a gamela nos cantos de baixo.
      return [
        ...quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96),
        ...aro(largura * 0.62, altura * 0.62, -hw * 0.16, -hh * 0.16),
        ...aro(largura * 0.51, altura * 0.51, -hw * 0.16, -hh * 0.16),
        ...aro(largura * 0.12, altura * 0.12, -hw * 0.16, -hh * 0.16),
        ...aro(largura * 0.07, altura * 0.07, hw * 0.15, hh * 0.06),
        ...aro(largura * 0.33, altura * 0.3, hw * 0.66, hh * 0.66),
        ...aro(largura * 0.24, altura * 0.19, -hw * 0.68, hh * 0.7),
      ]
    case 'liteira':
      // De cima: os dois varais compridos de ponta a ponta e a caixa no meio, com as quatro quinas do telhado subindo até a cumeeira curta.
      return [
        { x1: -hw * 0.89, y1: -hh * 0.98, x2: -hw * 0.89, y2: hh * 0.98 },
        { x1: hw * 0.89, y1: -hh * 0.98, x2: hw * 0.89, y2: hh * 0.98 },
        ...quadro(-hw * 0.74, -hh * 0.44, hw * 0.74, hh * 0.44),
        { x1: 0, y1: -hh * 0.17, x2: 0, y2: hh * 0.17 },
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ x1: sx * hw * 0.74, y1: sy * hh * 0.44, x2: sx * hw * 0.12, y2: sy * hh * 0.17 }))),
      ]
    // A ponte levadiça (lote L02, item 81 da lista do dia): os traços do desenhista.
    case 'ponteLevadica': {
      // O tabuleiro com a tora do eixo atravessada na ponta da muralha e as duas correntes em zigue-zague pelas beiras
      // (a ponte comum tem as bordas retas).
      const deitada = largura >= altura
      const meioC = deitada ? hw : hh
      const meiaL = deitada ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitada ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: -v1, y1: u1, x2: -v2, y2: u2 })
      const elo = meiaL * 0.06
      const corrente = (v: number): Traco[] => Array.from({ length: 8 }, (_, i) => traco(-meioC * 0.7 + meioC * 0.2 * i, v - elo * (i % 2 === 0 ? 1 : -1), -meioC * 0.7 + meioC * 0.2 * (i + 1), v + elo * (i % 2 === 0 ? 1 : -1)))
      return [
        traco(-meioC * 0.86, -meiaL * 0.95, -meioC * 0.86, meiaL * 0.95),
        traco(-meioC * 0.72, -meiaL * 0.95, -meioC * 0.72, meiaL * 0.95),
        ...corrente(-meiaL * 0.72),
        ...corrente(meiaL * 0.72),
        traco(meioC * 0.92, -meiaL * 0.9, meioC * 0.92, meiaL * 0.9),
      ]
    }
    // As construções de 14/11/2026 (lotes L15, L16 e L19): os traços dos desenhistas.
    case 'portaoComGradeLevadica': {
      // As duas torres, o adarve entre elas, a fenda da grade atravessando o adarve e o calçamento saindo pela frente.
      const torre = hw * 0.49
      return [
        ...quadro(-hw * 0.98, -hh * 0.94, -hw * 0.98 + torre, hh * 0.94),
        ...quadro(hw * 0.98 - torre, -hh * 0.94, hw * 0.98, hh * 0.94),
        { x1: -hw * 0.49, y1: -hh * 0.62, x2: hw * 0.49, y2: -hh * 0.62 },
        { x1: -hw * 0.2, y1: hh * 0.24, x2: hw * 0.2, y2: hh * 0.24 },
        { x1: -hw * 0.2, y1: hh * 0.5, x2: -hw * 0.2, y2: hh }, { x1: hw * 0.2, y1: hh * 0.5, x2: hw * 0.2, y2: hh },
      ]
    }
    case 'torreDeCerco': {
      // A beira do pé, a plataforma de cima (as quinas inclinadas ligando as duas), a ponte de pé na frente e as rodas nos lados.
      const alto = 0.74
      return [
        ...quadro(-hw * 0.86, -hh * 0.86, hw * 0.86, hh * 0.86),
        ...quadro(-hw * alto * 0.86, -hh * alto * 0.86, hw * alto * 0.86, hh * alto * 0.86),
        { x1: -hw * 0.42, y1: hh * 0.6, x2: hw * 0.42, y2: hh * 0.6 },
        { x1: -hw * 0.92, y1: -hh * 0.76, x2: -hw * 0.92, y2: -hh * 0.16 }, { x1: hw * 0.92, y1: hh * 0.16, x2: hw * 0.92, y2: hh * 0.76 },
      ]
    }
    case 'estatuaEquestre': {
      // A moldura do pedestal e, dentro, o cavalo ao comprido: o lombo, o pescoço até a cabeça na direita, o rabo na esquerda e o elmo do cavaleiro.
      const menor = Math.min(largura, altura)
      return [
        ...quadro(-hw * 0.86, -hh * 0.76, hw * 0.86, hh * 0.76),
        ...aro(menor * 1, menor * 0.33),
        { x1: menor * 0.36, y1: 0, x2: menor * 0.84, y2: menor * 0.12 },
        { x1: -menor * 0.5, y1: 0, x2: -menor * 0.66, y2: menor * 0.03 },
        ...aro(menor * 0.14, menor * 0.14, -menor * 0.02, 0),
      ]
    }
    case 'obelisco': {
      // Os dois degraus, o dado e, no meio, a pirâmide da ponta com as quatro arestas.
      const m = Math.min(hw, hh)
      return [
        ...quadro(-m * 0.97, -m * 0.97, m * 0.97, m * 0.97),
        ...quadro(-m * 0.5, -m * 0.5, m * 0.5, m * 0.5),
        { x1: -m * 0.27, y1: -m * 0.27, x2: m * 0.27, y2: m * 0.27 }, { x1: m * 0.27, y1: -m * 0.27, x2: -m * 0.27, y2: m * 0.27 },
        { x1: -m * 0.12, y1: m * 0.63, x2: m * 0.12, y2: m * 0.63 },
      ]
    }
    case 'forcaComCadafalso':
      // O tablado, a escada na frente à esquerda, a trave saindo do poste e o alçapão debaixo do laço.
      return [
        ...quadro(-hw * 0.92, -hh * 0.66, hw * 0.92, hh * 0.48),
        ...quadro(-hw * 0.86, hh * 0.48, -hw * 0.36, hh),
        { x1: -hw * 0.62, y1: -hh * 0.5, x2: hw * 0.44, y2: -hh * 0.5 },
        ...quadro(hw * 0.3 - hw * 0.24, -hh * 0.62, hw * 0.3 + hw * 0.24, -hh * 0.22),
      ]
    case 'torreDoSino': {
      // O rodapé, o peitoril em volta do piso do alto, os dois pilares da espadana e a roda do sino no meio.
      const m = Math.min(hw, hh)
      return [
        ...quadro(-m * 0.84, -m * 0.84, m * 0.84, m * 0.84),
        ...quadro(-m * 0.64, -m * 0.64, m * 0.64, m * 0.64),
        { x1: -m * 0.48, y1: -m * 0.1, x2: -m * 0.48, y2: m * 0.1 }, { x1: m * 0.48, y1: -m * 0.1, x2: m * 0.48, y2: m * 0.1 },
        ...aro(m * 0.6, m * 0.6),
      ]
    }
    case 'guarita': {
      // A laje, o beiral do telhado de quatro águas com as arestas até o giroflex no meio e o degrau da porta na frente.
      const [bx, by] = [hw * 0.76, hh * 0.76]
      return [
        ...quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96),
        ...quadro(-bx, -by, bx, by),
        { x1: -bx, y1: -by, x2: bx, y2: by }, { x1: bx, y1: -by, x2: -bx, y2: by },
        linha(hw * 0.06, hh * 0.9, hw * 0.5),
      ]
    }
    case 'bunkerDeConcreto': {
      // O aterro em volta, o teto de concreto com a cúpula de observação, e a vala com a escada descendo pela frente.
      const cupula = Math.min(hw, hh) * 0.3
      return [
        ...quadro(-hw * 0.97, -hh * 0.97, hw * 0.97, hh * 0.97),
        ...quadro(-hw * 0.7, -hh * 0.6, hw * 0.7, hh * 0.56),
        ...aro(cupula, cupula, hw * 0.32, -hh * 0.16),
        { x1: hw * 0.15, y1: hh * 0.56, x2: hw * 0.15, y2: hh * 0.95 }, { x1: hw * 0.41, y1: hh * 0.56, x2: hw * 0.41, y2: hh * 0.95 },
      ]
    }
    case 'conteiner': {
      // A caixa ao comprido, três cristas da chapa de través e a fresta das duas folhas da porta na ponta.
      const deitado = hw >= hh
      const [u, v] = deitado ? [hw * 0.97, hh * 0.94] : [hh * 0.97, hw * 0.94]
      const traves = (t: number): Traco => (deitado ? { x1: t, y1: -v, x2: t, y2: v } : { x1: -v, y1: t, x2: v, y2: t })
      return [...quadro(-hw * 0.97, -hh * 0.94, hw * 0.97, hh * 0.94), ...[-0.5, 0, 0.5].map((t) => traves(t * u)), traves(u * 0.86)]
    }
    case 'tendaMilitar': {
      // A lona ao comprido com a cumeeira no meio e a chaminé do fogareiro no lado da luz.
      const deitado = hw >= hh
      const [u, v] = deitado ? [hw * 0.8, hh * 0.6] : [hh * 0.8, hw * 0.6]
      const chamine = Math.min(hw, hh) * 0.07
      return [
        ...(deitado ? quadro(-u, -v, u, v) : quadro(-v, -u, v, u)),
        deitado ? linha(-u, 0, u) : { x1: 0, y1: -u, x2: 0, y2: u },
        ...(deitado ? aro(chamine, chamine, -u * 0.52, -v * 0.38) : aro(chamine, chamine, -v * 0.38, -u * 0.52)),
      ]
    }
    case 'caixaDAguaElevada': {
      // O assoalho quadrado nos quatro postes, o tanque redondo no meio com as arestas do cone e a escada pela frente.
      const r = Math.min(hw, hh)
      const arestas = [0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 4
        return { x1: -Math.cos(a) * r * 0.5, y1: -Math.sin(a) * r * 0.5, x2: Math.cos(a) * r * 0.5, y2: Math.sin(a) * r * 0.5 }
      })
      return [...quadro(-r * 0.68, -r * 0.68, r * 0.68, r * 0.68), ...aro(r, r), ...arestas, { x1: -r * 0.12, y1: r * 0.68, x2: -r * 0.12, y2: r * 0.97 }, { x1: r * 0.12, y1: r * 0.68, x2: r * 0.12, y2: r * 0.97 }]
    }
    case 'torreDeRadio': {
      // A brita redonda, o triângulo das três sapatas e as três pernas subindo até o alto no meio.
      const r = Math.min(hw, hh)
      const pes = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6].map((a): readonly [number, number] => [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62])
      return [...aro(r * 1.94, r * 1.94), ...fechado(pes), ...pes.map(([x, y]) => ({ x1: x, y1: y, x2: x * 0.18, y2: y * 0.18 }))]
    }
    case 'tanqueDeCombustivel': {
      // O dique em volta e o cilindro deitado ao comprido, com as duas pontas abauladas e a costura de cima.
      const deitado = hw >= hh
      const [u, r] = [(deitado ? hw : hh) * 0.6, Math.min(hw, hh) * 0.6]
      const ponta = u + r * 0.32
      return [
        ...quadro(-hw * 0.97, -hh * 0.97, hw * 0.97, hh * 0.97),
        ...(deitado ? quadro(-ponta, -r, ponta, r) : quadro(-r, -ponta, r, ponta)),
        deitado ? linha(-u, 0, u) : { x1: 0, y1: -u, x2: 0, y2: u },
      ]
    }
    // Lotes L17 e L18 (a cidade e porto e a vila e campo): os traços dos desenhistas.
    case 'farol':
      // A plataforma, a galeria e a cúpula da lanterna em anéis, e a porta na frente.
      return [
        ...aro(largura * 0.97, altura * 0.97),
        ...aro(largura * 0.545, altura * 0.545),
        ...aro(largura * 0.29, altura * 0.29),
        linha(-hw * 0.12, hh * 0.72, hw * 0.12),
      ]
    case 'coreto': {
      // O beiral de oito lados, as oito cumeeiras até o pináculo e os degraus saindo pela frente.
      const cantos = Array.from({ length: 8 }, (_, i): [number, number] => {
        const a = ((22.5 + i * 45) * Math.PI) / 180
        return [Math.cos(a) * hw * 0.8, Math.sin(a) * hh * 0.8]
      })
      return [...fechado(cantos), ...cantos.map(([x, y]) => ({ x1: x, y1: y, x2: 0, y2: 0 })), ...quadro(-hw * 0.24, hh * 0.84, hw * 0.24, hh * 0.99)]
    }
    case 'guindasteDePorto':
      // O cais, os dois aros da roda (de cima, duas vigas) com o eixo, a lança e o caixote na ponta.
      return [
        ...quadro(-hw * 0.97, -hh * 0.9, hw * 0.6, hh * 0.9),
        linha(-hw * 0.95, -hh * 0.3, hw * 0.23),
        linha(-hw * 0.95, hh * 0.3, hw * 0.23),
        { x1: -hw * 0.36, y1: -hh * 0.55, x2: -hw * 0.36, y2: hh * 0.55 },
        linha(hw * 0.33, 0, hw * 0.86),
        ...quadro(hw * 0.77, -hh * 0.26, hw * 0.95, hh * 0.26),
      ]
    case 'posteComRelogio':
      // A base quadrada em degrau, a cornija redonda da cabeça e os dois ponteiros (dez para as dez).
      return [
        ...quadro(-hw * 0.92, -hh * 0.92, hw * 0.92, hh * 0.92),
        ...aro(largura * 0.46, altura * 0.46),
        { x1: 0, y1: 0, x2: -hw * 0.15, y2: -hh * 0.09 },
        { x1: 0, y1: 0, x2: hw * 0.1, y2: -hh * 0.17 },
      ]
    case 'quiosque':
      // A cúpula redonda, o anel do pedestal, o toldo listrado na frente e a beira do balcão.
      return [
        ...aro(largura * 0.79, altura * 0.79),
        ...aro(largura * 0.9, altura * 0.9),
        ...quadro(-hw * 0.34, hh * 0.62, hw * 0.34, hh * 0.86),
        linha(-hw * 0.27, hh * 0.92, hw * 0.27),
      ]
    case 'rodaDagua':
      // De cima: as duas margens do canal, a roda atravessada com as pás (mais juntas nas pontas), o eixo de ponta a ponta e o pilar de pedra atrás.
      return [
        linha(-hw, -hh * 0.3, hw), linha(-hw, hh * 0.42, hw),
        ...quadro(-hw * 0.68, -hh * 0.07, hw * 0.68, hh * 0.19),
        ...[-0.67, -0.57, -0.38, -0.13, 0.13, 0.38, 0.57, 0.67].map((t) => ({ x1: hw * t, y1: -hh * 0.07, x2: hw * t, y2: hh * 0.19 })),
        { x1: 0, y1: -hh * 0.74, x2: 0, y2: hh * 0.7 },
        ...quadro(-hw * 0.16, -hh * 0.98, hw * 0.16, -hh * 0.48),
      ]
    case 'pombal': {
      // De cima: o beiral quadrado do telhado de quatro águas, as arestas das quinas até o lanternim quadradinho no meio e os dois pombos no chão da frente.
      const [bx, by, lx, ly] = [hw * 0.9, hh * 0.9, hw * 0.22, hh * 0.22]
      return [
        ...quadro(-bx, -by, bx, by), ...quadro(-lx, -ly, lx, ly),
        { x1: -bx, y1: -by, x2: -lx, y2: -ly }, { x1: bx, y1: -by, x2: lx, y2: -ly },
        { x1: bx, y1: by, x2: lx, y2: ly }, { x1: -bx, y1: by, x2: -lx, y2: ly },
        ...aro(hw * 0.14, hh * 0.08, -hw * 0.62, hh * 0.95), ...aro(hw * 0.14, hh * 0.08, hw * 0.46, hh * 0.93),
      ]
    }
    case 'baiaDeCavalo':
      // De cima: o telhado de duas águas comprido com a cumeeira de ponta a ponta, a cabeça do cavalo saindo por baixo do beiral à direita e, no terreiro, o fardo de feno, a sela no cavalete e o balde.
      return [
        ...quadro(-hw * 0.97, -hh * 0.98, hw * 0.97, hh * 0.34), linha(-hw * 0.97, -hh * 0.34, hw * 0.97),
        { x1: hw * 0.475, y1: hh * 0.34, x2: hw * 0.475, y2: hh * 0.8 },
        ...quadro(-hw * 0.9, hh * 0.55, -hw * 0.57, hh * 0.85), ...quadro(-hw * 0.33, hh * 0.54, -hw * 0.07, hh * 0.86),
        ...aro(hw * 0.14, hh * 0.21, hw * 0.82, hh * 0.76),
      ]
    case 'siloDeGraos':
      // De cima: a parede redonda, a beira da cúpula, o respiro no meio, a escada de fora descendo pela frente e o saco em pé ao lado.
      return [
        ...aro(largura * 0.84, altura * 0.84), ...aro(largura * 0.78, altura * 0.78), ...aro(largura * 0.12, altura * 0.12),
        { x1: -hw * 0.1, y1: hh * 0.84, x2: -hw * 0.1, y2: hh * 0.98 }, { x1: hw * 0.1, y1: hh * 0.84, x2: hw * 0.1, y2: hh * 0.98 },
        ...aro(hw * 0.3, hh * 0.28, hw * 0.74, hh * 0.78),
      ]
    case 'chiqueiroCercado':
      // De cima: a cerca retangular, o abrigo de tábuas no canto do fundo à esquerda, o cocho comprido à direita e os três porcos (a porca deitada na lama, um no cocho e o leitão).
      return [
        ...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95),
        ...quadro(-hw * 0.93, -hh * 0.93, -hw * 0.22, -hh * 0.12), ...quadro(hw * 0.7, -hh * 0.62, hw * 0.88, hh * 0.12),
        ...aro(hw * 0.36, hh * 0.36, hw * 0.18, hh * 0.34), ...aro(hw * 0.3, hh * 0.28, hw * 0.5, -hh * 0.3),
        ...aro(hw * 0.2, hh * 0.2, -hw * 0.18, hh * 0.12),
      ]
    case 'carrossel': {
      // O estrado redondo, a beira do telhado com oito emendas até o pináculo e os oito cavalos em volta (traços de través no anel).
      const a = (i: number): number => (i * Math.PI) / 4
      return [
        ...aro(largura * 0.97, altura * 0.97),
        ...aro(largura * 0.6, altura * 0.6),
        ...Array.from({ length: 8 }, (_, i) => ({ x1: 0, y1: 0, x2: hw * 0.6 * Math.cos(a(i)), y2: hh * 0.6 * Math.sin(a(i)) })),
        ...Array.from({ length: 8 }, (_, i) => ({ x1: hw * 0.76 * Math.cos(a(i) + 0.25), y1: hh * 0.76 * Math.sin(a(i) + 0.25), x2: hw * 0.76 * Math.cos(a(i) + 0.53), y2: hh * 0.76 * Math.sin(a(i) + 0.53) })),
      ]
    }
    case 'tendaDeCirco': {
      // A beira comprida da lona, o cume entre os dois mastros, as emendas em leque de cada mastro e a entrada ao sul.
      const d = largura >= altura
      const [ma, mb] = d ? [hw * 0.22, 0] : [0, hh * 0.22]
      const leque = (s: number, t: number): Traco => ({ x1: s * ma, y1: s * mb, x2: d ? s * hw * 0.86 * Math.cos(t) : hw * 0.86 * Math.sin(t), y2: d ? hh * 0.86 * Math.sin(t) : s * hh * 0.86 * Math.cos(t) })
      return [
        ...aro(largura * 0.86, altura * 0.86),
        { x1: -ma, y1: -mb, x2: ma, y2: mb },
        ...[-1, 1].flatMap((s) => [-0.6, 0, 0.6].map((t) => leque(s, t))),
        ...quadro(-hw * 0.08, hh * 0.86, hw * 0.08, hh * 0.98),
      ]
    }
    case 'rodaGigante': {
      // De frente: o aro com oito raios até o cubo, as duas pernas do cavalete abertas até o estrado e o estrado no pé.
      const r = Math.min(hw, hh) * 0.78
      const cy = -hh * 0.12
      return [
        ...aro(r * 2, r * 2, 0, cy),
        ...Array.from({ length: 8 }, (_, i) => ({ x1: 0, y1: cy, x2: r * Math.cos((i * Math.PI) / 4), y2: cy + r * Math.sin((i * Math.PI) / 4) })),
        { x1: 0, y1: cy, x2: -hw * 0.5, y2: hh * 0.86 },
        { x1: 0, y1: cy, x2: hw * 0.5, y2: hh * 0.86 },
        linha(-hw * 0.8, hh * 0.9, hw * 0.8),
      ]
    }
    case 'casaNaArvore':
      // A copa redonda a noroeste, a plataforma a sudeste com o cume do telhado no meio e os dois banzos da escada que desce ao sul.
      return [
        ...aro(largura * 0.5, altura * 0.5, -hw * 0.36, -hh * 0.36),
        ...quadro(-hw * 0.36, -hh * 0.31, hw * 0.67, hh * 0.52),
        linha(-hw * 0.05, hh * 0.02, hw * 0.69),
        { x1: -hw * 0.23, y1: hh * 0.52, x2: -hw * 0.23, y2: hh * 0.83 },
        { x1: -hw * 0.12, y1: hh * 0.52, x2: -hw * 0.12, y2: hh * 0.83 },
      ]
    case 'pergolaComTrepadeira': {
      // As duas vigas ao comprido, as seis ripas de través passando delas e a trepadeira em dois tufos nos cantos opostos.
      const d = largura >= altura
      const [a, b] = d ? [hw, hh] : [hh, hw]
      const pt = (u: number, v: number): [number, number] => (d ? [u, v] : [v, u])
      const reta = (u1: number, v1: number, u2: number, v2: number): Traco => {
        const [x1, y1] = pt(u1, v1)
        const [x2, y2] = pt(u2, v2)
        return { x1, y1, x2, y2 }
      }
      return [
        ...[-0.6, 0.6].map((v) => reta(-a * 0.98, v * b, a * 0.98, v * b)),
        ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((u) => reta(u * a, -b * 0.96, u * a, b * 0.96)),
        ...aro(b, b, ...pt(-a * 0.66, b * 0.4)),
        ...aro(b * 0.9, b * 0.9, ...pt(a * 0.7, -b * 0.45)),
      ]
    }
    case 'portalTorii': {
      // A viga de cima de ponta a ponta com a quina no meio e as pedras dos dois pilares espiando dos lados.
      const d = largura >= altura
      const [a, b] = d ? [hw, hh] : [hh, hw]
      const pt = (u: number, v: number): [number, number] => (d ? [u, v] : [v, u])
      const [x0, y0] = pt(-a * 0.99, -b * 0.17)
      const [x1, y1] = pt(a * 0.99, b * 0.17)
      const [cx, cy] = pt(a * 0.99, 0)
      return [
        ...quadro(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)),
        { x1: -cx, y1: -cy, x2: cx, y2: cy },
        ...aro(b * 0.6, b * 0.6, ...pt(-a * 0.6, 0)),
        ...aro(b * 0.6, b * 0.6, ...pt(a * 0.6, 0)),
      ]
    }
    case 'muroDeFogo':
      // Sem o traço do mestre (que só o objeto guarda): a faixa reta pelo lado comprido. Com o traço, quem desenha
      // é `tracosDoGlifo` de `lib/mobilia.ts`, pela conta de `muroDeFogo.ts`.
      return tracosDoMuroDeFogo(largura, altura, undefined)
    // O banheiro moderno (15/11/2026), lote A: os traços do desenhista.
    case 'vasoSanitarioModerno':
      // A caixa baixa no fundo e o assento oval na frente (como a privada, com a caixa mais rasa).
      return [...quadro(-hw * 0.84, -hh * 0.96, hw * 0.84, -hh * 0.5), ...aro(largura * 0.8, altura * 0.62, 0, hh * 0.28)]
    case 'bide':
      // A bacia oval e o misturador no fundo.
      return [...aro(largura * 0.84, altura * 0.78, 0, hh * 0.12), linha(-hw * 0.18, -hh * 0.8, hw * 0.18)]
    case 'boxDeChuveiro':
      // O vidro em volta do piso, a ducha redonda no fundo e a emenda da porta no meio da frente.
      return [...quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96), ...aro(largura * 0.22, altura * 0.22, 0, -hh * 0.62), { x1: 0, y1: hh * 0.8, x2: 0, y2: hh * 0.96 }]
    case 'banheiraModerna':
      // A cuba de cantos redondos dentro do deque e o misturador na ponta da direita.
      return [...quadro(-hw * 0.8, -hh * 0.66, hw * 0.7, hh * 0.66), ...aro(largura * 0.05, altura * 0.12, hw * 0.86, -hh * 0.3)]
    case 'gabineteDeBanheiro':
      // O espelho na beira de trás e a cuba oval no tampo.
      return [linha(-hw * 0.82, -hh * 0.94, hw * 0.82), ...aro(largura * 0.66, altura * 0.52, 0, hh * 0.08)]
    case 'armarioDeBanheiro':
      // O tampo da coluna e o vasinho de planta no canto de trás.
      return [...quadro(-hw * 0.9, -hh * 0.86, hw * 0.9, hh * 0.86), ...aro(largura * 0.24, largura * 0.24, -hw * 0.52, -hh * 0.42)]
    // Lote B: as medidas saem das constantes de cada desenho (o toalheiro, a prateleira, a lixeira e o suporte de papel).
    case 'toalheiro':
      // Os dois banzos da escada correndo da frente para trás, o degrau de baixo e o de cima, a toalha de banho no
      // degrau do meio e a de rosto, menor, no degrau da frente dela.
      return [
        { x1: -hw * 0.72, y1: hh * 0.58, x2: -hw * 0.72, y2: -hh * 0.64 },
        { x1: hw * 0.72, y1: hh * 0.58, x2: hw * 0.72, y2: -hh * 0.64 },
        linha(-hw * 0.72, hh * 0.36, hw * 0.72),
        linha(-hw * 0.72, -hh * 0.45, hw * 0.72),
        ...quadro(-hw * 0.5, -hh * 0.32, hw * 0.55, -hh * 0.04),
        ...quadro(-hw * 0.61, 0, hw * 0.23, hh * 0.2),
      ]
    case 'cestoDeRoupa':
      // A tampa redonda, a alça de couro no meio, a manga da camisa saindo na frente e a ponta da toalha atrás.
      return [
        ...aro(largura * 0.84, altura * 0.84),
        linha(-hw * 0.2, 0, hw * 0.2),
        { x1: hw * 0.42, y1: hh * 0.73, x2: hw * 0.5, y2: hh * 0.96 },
        { x1: -hw * 0.6, y1: -hh * 0.6, x2: -hw * 0.74, y2: -hh * 0.82 },
      ]
    case 'prateleiraDeFrascos':
      // A tábua de cima, da parede para a frente, com os três frascos; a beira da tábua de baixo, mais funda, com o
      // sabonete e o pote.
      return [
        ...quadro(-hw * 0.93, -hh * 0.81, hw * 0.93, hh * 0.2),
        linha(-hw * 0.93, hh * 0.88, hw * 0.93),
        ...[-0.62, -0.4, 0.6].flatMap((f) => aro(altura * 0.5, altura * 0.5, hw * f, -hh * 0.3)),
        ...[-0.3, 0.24].flatMap((f) => aro(altura * 0.5, altura * 0.5, hw * f, hh * 0.54)),
      ]
    case 'lixeiraDePedal':
      // A tampa redonda recuada para trás, a dobradiça na beira de trás e o pedal saindo na frente.
      return [
        ...aro(largura * 0.74, altura * 0.74, 0, -hh * 0.08),
        linha(-hw * 0.31, -hh * 0.8, hw * 0.31),
        ...quadro(-hw * 0.22, hh * 0.66, hw * 0.22, hh * 0.92),
      ]
    case 'tapeteDeBanheiro':
      // A beira onde o pelo cai, por dentro da borda (sem franja: é o que o separa do tapete da sala).
      return quadro(-hw * 0.84, -hh * 0.76, hw * 0.84, hh * 0.76)
    case 'portaPapel':
      // A base redonda, o rolo de reserva de cima visto pela boca (com o furo) e o rolo em uso deitado no braço, ao lado.
      return [
        ...aro(largura * 0.75, altura * 0.75),
        ...aro(largura * 0.33, altura * 0.33, -hw * 0.32, -hh * 0.07),
        ...aro(largura * 0.12, altura * 0.12, -hw * 0.32, -hh * 0.07),
        ...quadro(-hw * 0.05, -hh * 0.4, hw * 0.46, hh * 0.26),
      ]
    // As referências (16/11/2026), lote L1: os traços do desenhista.
    case 'mesaDeAutopsia':
      // A bandeja com a beira, a plataforma com o sulco do meio e o poço do ralo no pé (à direita).
      return [...quadro(-hw * 0.94, -hh * 0.9, hw * 0.94, hh * 0.9), ...quadro(-hw * 0.84, -hh * 0.7, hw * 0.62, hh * 0.7), linha(-hw * 0.7, 0, hw * 0.6), ...aro(altura * 0.16, altura * 0.16, hw * 0.78, 0)]
    case 'macaComLencol':
      // O lençol, a cabeça na ponta da esquerda e o corpo comprido até os pés.
      return [...quadro(-hw * 0.86, -hh * 0.86, hw * 0.86, hh * 0.86), ...aro(altura * 0.26, altura * 0.26, -hw * 0.72, 0), linha(-hw * 0.56, -hh * 0.3, hw * 0.72), linha(-hw * 0.56, hh * 0.3, hw * 0.72)]
    case 'camaraFrigorifica':
      // De cima: o teto, a casa de máquinas no fundo e a beira da frente (a grelha das portas).
      return [...quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96), ...quadro(-hw * 0.3, -hh * 0.9, hw * 0.3, -hh * 0.5), linha(-hw * 0.96, hh * 0.8, hw * 0.96)]
    case 'esterilizador':
      // O tambor redondo, o manômetro na tampa e as asas dos dois lados.
      return [...aro(largura * 0.8, altura * 0.8), ...aro(largura * 0.26, altura * 0.26, hw * 0.2, -hh * 0.15), linha(-hw * 0.98, 0, -hw * 0.82), linha(hw * 0.82, 0, hw * 0.98)]
    case 'luminariaArticulada':
      // A base redonda no canto do fundo, o braço até o cotovelo, o segundo lance e a cúpula no meio.
      return [
        ...aro(largura * 0.36, altura * 0.36, -hw * 0.5, -hh * 0.5),
        { x1: -hw * 0.5, y1: -hh * 0.5, x2: hw * 0.34, y2: -hh * 0.62 },
        { x1: hw * 0.34, y1: -hh * 0.62, x2: hw * 0.04, y2: hh * 0.06 },
        ...aro(largura * 0.42, altura * 0.34, hw * 0.04, hh * 0.06),
      ]
    case 'bandejaDeInstrumentos':
      // A bandeja com a beira, o pano dos instrumentos à esquerda e a cuba-rim à direita.
      return [...quadro(-hw * 0.93, -hh * 0.9, hw * 0.93, hh * 0.9), ...quadro(-hw * 0.82, -hh * 0.76, hw * 0.3, hh * 0.76), ...aro(largura * 0.17, altura * 0.38, hw * 0.62, -hh * 0.2)]
    case 'mesaDeLaboratorio':
      // O tampo com a beira, o balão no suporte no meio e o vidro de amostra à direita.
      return [...quadro(-hw * 0.96, -hh * 0.94, hw * 0.96, hh * 0.94), ...aro(altura * 0.28, altura * 0.28, 0, -hh * 0.1), ...aro(altura * 0.3, altura * 0.3, hw * 0.7, -hh * 0.12)]
    case 'panelasEBacias':
      // A pilha de bacias à esquerda, a panela no fundo à direita e as cubas na frente.
      return [...aro(altura * 0.56, altura * 0.56, -hh * 0.3, -hh * 0.12), ...aro(altura * 0.36, altura * 0.36, hh * 0.5, -hh * 0.48), ...aro(altura * 0.34, altura * 0.2, hh * 0.4, hh * 0.5)]
    case 'cadeiraGiratoria':
      // O assento redondo e o encosto atrás.
      return [...aro(largura * 0.74, altura * 0.74, 0, hh * 0.06), linha(-hw * 0.55, -hh * 0.92, hw * 0.55)]
    case 'maquinaDeEscrever':
      // O corpo, o rolo de ponta a ponta atrás e duas fileiras de teclas.
      return [...quadro(-hw * 0.84, -hh * 0.5, hw * 0.84, hh * 0.96), linha(-hw * 0.92, -hh * 0.62, hw * 0.92), linha(-hw * 0.7, hh * 0.34, hw * 0.7), linha(-hw * 0.6, hh * 0.68, hw * 0.6)]
    // Lote L2.
    case 'elevadorAntigo':
      // A gaiola quadrada inteira e a grade na frente.
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), ...quadro(-hw * 0.8, hh * 0.84, hw * 0.8, hh * 0.92)]
    case 'alcapao':
      // A tampa no batente.
      return quadro(-hw * 0.96, -hh * 0.96, hw * 0.96, hh * 0.96)
    case 'deckDeMadeira':
      // O tablado inteiro e duas emendas das tábuas (só o quadro inteiro já é a sebe).
      return [...quadro(-hw, -hh, hw, hh), linha(-hw, -hh / 3, hw), linha(-hw, hh / 3, hw)]
    case 'colunaQuebrada':
      // O toco na casa da esquerda e o tambor caído na da direita.
      return [...quadro(-hw * 0.97, -hh * 0.97, 0, hh * 0.97), ...quadro(hw * 0.05, -hh * 0.5, hw * 0.95, hh * 0.5)]
    case 'altarRedondo':
      // O tambor redondo.
      return aro(largura * 0.98, altura * 0.98, 0, 0)
    case 'lajeDeSacrificio':
      // A laje lavrada.
      return quadro(-hw * 0.94, -hh * 0.86, hw * 0.94, hh * 0.86)
    case 'tumuloDePedra':
      // A arca deitada no basamento.
      return quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95)
    case 'carroAntigo':
      // A carroceria de ponta a ponta.
      return quadro(-hw * 0.98, -hh * 0.94, hw * 0.98, hh * 0.94)
    case 'prateleiraDeToalhas':
      // O tampo de tábua.
      return quadro(-hw * 0.96, -hh * 0.9, hw * 0.96, hh * 0.9)
    case 'cadeiraDeEspaldarAlto':
      // O assento e a beira do espaldar no fundo (só o quadro já é a lápide torta).
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), linha(-hw * 0.9, -hh * 0.6, hw * 0.9)]
    case 'centroDeMesa':
      // A bandeja oval.
      return aro(largura * 0.94, altura * 0.84, 0, 0)
    case 'lapideTorta':
      // A lápide no monte de terra.
      return quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9)
    // A leva de 24/11/2026: o traço provisório de cada objeto, o contorno e um ou dois traços do que ele é (o desenho
    // de verdade é a textura).
    case 'cadeiraDeFerro':
      return [...quadro(-hw * 0.8, -hh * 0.3, hw * 0.8, hh * 0.85), ...quadro(-hw * 0.8, -hh * 0.85, hw * 0.8, -hh * 0.55), { x1: -hw * 0.3, y1: -hh * 0.2, x2: -hw * 0.3, y2: hh * 0.75 }, { x1: hw * 0.3, y1: -hh * 0.2, x2: hw * 0.3, y2: hh * 0.75 }]
    case 'mesaDeFerro':
      return [...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, hh * 0.9), { x1: 0, y1: -hh * 0.9, x2: 0, y2: hh * 0.9 }]
    case 'catreDeFerro':
      return [...quadro(-hw * 0.95, -hh * 0.35, hw * 0.95, hh * 0.95), { x1: -hw * 0.9, y1: -hh * 0.95, x2: -hw * 0.95, y2: -hh * 0.35 }, { x1: hw * 0.9, y1: -hh * 0.95, x2: hw * 0.95, y2: -hh * 0.35 }]
    case 'esteiraDePalha':
      return [...quadro(-hw * 0.85, -hh * 0.92, hw * 0.85, hh * 0.92), linha(-hw * 0.85, -hh * 0.7, hw * 0.85)]
    case 'baldeDeDejetos':
      return [...aro(largura * 0.92, altura * 0.92, 0, 0), ...aro(largura * 0.6, altura * 0.6, -hw * 0.1, -hh * 0.1)]
    case 'grilhoesDeParede':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), { x1: -hw * 0.5, y1: -hh * 0.95, x2: -hw * 0.5, y2: hh * 0.3 }, { x1: hw * 0.5, y1: -hh * 0.95, x2: hw * 0.5, y2: hh * 0.3 }, ...aro(largura * 0.4, altura * 0.5, -hw * 0.5, hh * 0.6), ...aro(largura * 0.4, altura * 0.5, hw * 0.5, hh * 0.6)]
    case 'bolaDeFerroComCorrente':
      return [...aro(largura * 0.7, altura * 0.7, hw * 0.4, hh * 0.4), ...aro(largura * 0.4, altura * 0.4, -hw * 0.6, -hh * 0.6), { x1: -hw * 0.4, y1: -hh * 0.4, x2: hw * 0.1, y2: hh * 0.1 }]
    case 'latrinaDeCela':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), ...aro(largura * 0.4, altura * 0.55, 0, -hh * 0.2)]
    case 'bancoDePedra':
      return [...quadro(-hw * 0.95, -hh * 0.8, hw * 0.95, hh * 0.6), ...quadro(-hw * 0.8, hh * 0.6, -hw * 0.45, hh * 0.95), ...quadro(hw * 0.45, hh * 0.6, hw * 0.8, hh * 0.95)]
    case 'mesaDoCarcereiro':
      return [...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, hh * 0.9), ...quadro(-hw * 0.4, -hh * 0.4, hw * 0.2, hh * 0.4)]
    case 'quadroDeChaves':
      return [...quadro(-hw * 0.9, -hh * 0.95, hw * 0.9, -hh * 0.1), { x1: -hw * 0.4, y1: -hh * 0.1, x2: -hw * 0.4, y2: hh * 0.5 }, { x1: hw * 0.4, y1: -hh * 0.1, x2: hw * 0.4, y2: hh * 0.5 }]
    case 'jaulaDeChao':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), { x1: -hw * 0.3, y1: -hh * 0.9, x2: -hw * 0.3, y2: hh * 0.9 }, { x1: hw * 0.3, y1: -hh * 0.9, x2: hw * 0.3, y2: hh * 0.9 }]
    case 'raloDeMasmorra':
      return [...quadro(-hw * 0.6, -hh * 0.6, hw * 0.6, hh * 0.6), linha(-hw * 0.6, 0, hw * 0.6), { x1: 0, y1: -hh * 0.6, x2: 0, y2: hh * 0.6 }]
    case 'bauDeFerro':
      return [...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, hh * 0.9), { x1: -hw * 0.5, y1: -hh * 0.9, x2: -hw * 0.5, y2: hh * 0.9 }, { x1: hw * 0.5, y1: -hh * 0.9, x2: hw * 0.5, y2: hh * 0.9 }]
    case 'tabuaDePregos':
      return [...quadro(-hw * 0.95, -hh * 0.7, hw * 0.95, hh * 0.7), linha(-hw * 0.8, 0, hw * 0.8)]
    case 'cepoDoCarrasco':
      return [...quadro(-hw * 0.85, -hh * 0.85, hw * 0.85, hh * 0.85), { x1: -hw * 0.2, y1: -hh * 0.85, x2: 0, y2: -hh * 0.5 }, { x1: hw * 0.2, y1: -hh * 0.85, x2: 0, y2: -hh * 0.5 }]
    case 'posteDeAcoite':
      return [...aro(largura * 0.5, altura * 0.5, 0, 0), { x1: 0, y1: hh * 0.25, x2: hw * 0.5, y2: hh * 0.8 }]
    case 'gradeDeCorredor':
      return [...quadro(-hw * 0.95, -hh * 0.8, hw * 0.95, hh * 0.8), { x1: -hw * 0.5, y1: -hh * 0.8, x2: -hw * 0.5, y2: hh * 0.8 }, { x1: 0, y1: -hh * 0.8, x2: 0, y2: hh * 0.8 }, { x1: hw * 0.5, y1: -hh * 0.8, x2: hw * 0.5, y2: hh * 0.8 }]
    case 'corpoAmortalhado':
      return [...quadro(-hw * 0.95, -hh * 0.85, hw * 0.95, hh * 0.85), { x1: -hw * 0.55, y1: -hh * 0.85, x2: -hw * 0.55, y2: hh * 0.85 }, { x1: hw * 0.2, y1: -hh * 0.85, x2: hw * 0.2, y2: hh * 0.85 }]
    case 'pranchaDeTortura':
      return [...quadro(-hw * 0.7, -hh * 0.95, hw * 0.7, hh * 0.8), linha(-hw * 0.7, -hh * 0.5, hw * 0.7), linha(-hw * 0.7, hh * 0.3, hw * 0.7)]
    case 'braseiroComFerros':
      return [...aro(largura * 0.7, altura * 0.7, -hw * 0.1, -hh * 0.1), { x1: hw * 0.3, y1: hh * 0.3, x2: hw * 0.9, y2: hh * 0.6 }, { x1: hw * 0.2, y1: hh * 0.4, x2: hw * 0.5, y2: hh * 0.95 }]
    case 'fossoDeBrasas':
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), ...quadro(-hw * 0.6, -hh * 0.6, hw * 0.6, hh * 0.6), linha(-hw * 0.6, 0, hw * 0.6)]
    case 'rodaDeTortura':
      return [...aro(largura * 0.92, altura * 0.92, 0, 0), ...aro(largura * 0.2, altura * 0.2, 0, 0), { x1: -hw * 0.9, y1: 0, x2: hw * 0.9, y2: 0 }]
    case 'guilhotina':
      return [...quadro(-hw * 0.8, -hh * 0.95, hw * 0.8, hh * 0.95), linha(-hw * 0.8, -hh * 0.5, hw * 0.8), ...aro(largura * 0.4, altura * 0.2, 0, hh * 0.3)]
    case 'pertencesConfiscados':
      return [...aro(largura * 0.9, altura * 0.7, 0, hh * 0.1), { x1: -hw * 0.8, y1: -hh * 0.8, x2: hw * 0.8, y2: hh * 0.8 }]
    case 'guinchoDeCorrente':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.6, -hh * 0.8, hw * 0.6, -hh * 0.3), { x1: -hw * 0.3, y1: -hh * 0.3, x2: -hw * 0.3, y2: hh * 0.9 }, { x1: hw * 0.3, y1: -hh * 0.3, x2: hw * 0.6, y2: hh * 0.9 }]
    case 'fossoDoSalao':
      return [...aro(largura * 0.95, altura * 0.95, 0, 0), ...aro(largura * 0.6, altura * 0.6, 0, 0), ...aro(largura * 0.25, altura * 0.25, 0, 0)]
    case 'pilarComBraseiro':
      return [...quadro(-hw * 0.85, -hh * 0.85, hw * 0.85, hh * 0.85), ...aro(largura * 0.7, altura * 0.7, 0, 0)]
    case 'lanternaGradeada':
      return [linha(-hw * 0.95, -hh * 0.9, hw * 0.95), ...quadro(-hw * 0.5, -hh * 0.6, hw * 0.5, hh * 0.8), { x1: 0, y1: -hh * 0.6, x2: 0, y2: hh * 0.8 }]
    case 'globoDeLuzRubra':
      return [...aro(largura * 0.92, altura * 0.92, 0, 0), ...aro(largura * 0.55, altura * 0.55, 0, 0)]
    case 'seloDeOrbitas':
      return [...aro(largura * 0.95, altura * 0.95, 0, 0), { x1: 0, y1: -hh * 0.95, x2: 0, y2: hh * 0.95 }]
    case 'plataformaDeRitual':
      return [...aro(largura * 0.95, altura * 0.95, 0, 0), ...aro(largura * 0.4, altura * 0.4, 0, 0)]
    case 'gargula':
      return [...quadro(-hw * 0.7, hh * 0.3, hw * 0.7, hh * 0.9), ...aro(largura * 0.6, altura * 0.6, 0, -hh * 0.3)]
    case 'estatuaDeBesta':
      return [...quadro(-hw * 0.95, hh * 0.5, hw * 0.95, hh * 0.95), ...quadro(-hw * 0.5, -hh * 0.5, hw * 0.5, hh * 0.5), { x1: -hw * 0.3, y1: -hh * 0.5, x2: -hw * 0.5, y2: -hh * 0.95 }, { x1: hw * 0.3, y1: -hh * 0.5, x2: hw * 0.5, y2: -hh * 0.95 }]
    case 'estatuaEncapuzada':
      return [...quadro(-hw * 0.6, hh * 0.6, hw * 0.6, hh * 0.95), ...aro(largura * 0.5, altura * 0.9, 0, 0)]
    case 'ponteDeCorrente':
      return [linha(-hw * 0.95, -hh * 0.8, hw * 0.95), linha(-hw * 0.95, hh * 0.8, hw * 0.95), { x1: -hw * 0.5, y1: -hh * 0.8, x2: -hw * 0.5, y2: hh * 0.8 }, { x1: 0, y1: -hh * 0.8, x2: 0, y2: hh * 0.8 }, { x1: hw * 0.5, y1: -hh * 0.8, x2: hw * 0.5, y2: hh * 0.8 }]
    case 'sarcofagoEntreaberto':
      return [...quadro(-hw * 0.9, -hh * 0.95, hw * 0.7, hh * 0.85), ...quadro(-hw * 0.7, -hh * 0.6, hw * 0.95, hh * 0.95)]
    case 'sarcofagoDeBronze':
      return [...quadro(-hw * 0.9, -hh * 0.92, hw * 0.9, hh * 0.92), ...quadro(-hw * 0.7, -hh * 0.75, hw * 0.7, hh * 0.75), ...aro(largura * 0.4, altura * 0.2, 0, -hh * 0.3)]
    case 'caixaoDeFerro':
      return [...quadro(-hw * 0.8, -hh * 0.95, hw * 0.8, hh * 0.95), linha(-hw * 0.8, -hh * 0.3, hw * 0.8), linha(-hw * 0.8, hh * 0.4, hw * 0.8)]
    case 'lajeTumular':
      return [...quadro(-hw * 0.9, -hh * 0.95, hw * 0.9, hh * 0.95), linha(-hw * 0.6, -hh * 0.6, hw * 0.6), linha(-hw * 0.6, -hh * 0.35, hw * 0.6)]
    case 'nichoFunerario':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.8, -hh * 0.95, hw * 0.8, hh * 0.85), ...quadro(-hw * 0.4, -hh * 0.3, hw * 0.4, hh * 0.85)]
    case 'colunaLisa':
      return [...aro(largura * 0.9, altura * 0.9, 0, 0), ...aro(largura * 0.7, altura * 0.7, 0, 0)]
    case 'pilastraQuadrada':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.7, -hh * 0.95, hw * 0.7, hh * 0.3), ...quadro(-hw * 0.9, -hh * 0.95, hw * 0.9, hh * 0.6)]
    case 'urnaFuneraria':
      return [...aro(largura * 0.85, altura * 0.85, 0, 0), ...aro(largura * 0.3, altura * 0.3, 0, 0)]
    case 'columbario':
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), linha(-hw * 0.95, 0, hw * 0.95), { x1: 0, y1: -hh * 0.95, x2: 0, y2: hh * 0.95 }]
    case 'estradoEmMeiaLua':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), { x1: -hw * 0.95, y1: -hh * 0.95, x2: 0, y2: hh * 0.95 }, { x1: 0, y1: hh * 0.95, x2: hw * 0.95, y2: -hh * 0.95 }]
    case 'sarcofagoDeCristais':
      return [...quadro(-hw * 0.6, -hh * 0.75, hw * 0.6, hh * 0.75), { x1: -hw * 0.95, y1: hh * 0.95, x2: -hw * 0.7, y2: hh * 0.6 }, { x1: hw * 0.95, y1: hh * 0.95, x2: hw * 0.7, y2: hh * 0.6 }]
    case 'relicarioDeCristal':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), { x1: 0, y1: -hh * 0.6, x2: hw * 0.5, y2: 0 }, { x1: hw * 0.5, y1: 0, x2: 0, y2: hh * 0.6 }, { x1: 0, y1: hh * 0.6, x2: -hw * 0.5, y2: 0 }, { x1: -hw * 0.5, y1: 0, x2: 0, y2: -hh * 0.6 }]
    case 'lajeTumularAcesa':
      return [...quadro(-hw * 0.9, -hh * 0.95, hw * 0.9, hh * 0.95), { x1: -hw * 0.3, y1: -hh * 0.7, x2: hw * 0.3, y2: -hh * 0.3 }, { x1: hw * 0.3, y1: -hh * 0.7, x2: -hw * 0.3, y2: -hh * 0.3 }]
    case 'pedestalComCristal':
      return [{ x1: -hw * 0.95, y1: -hh * 0.95, x2: hw * 0.95, y2: -hh * 0.95 }, { x1: -hw * 0.95, y1: -hh * 0.95, x2: -hw * 0.95, y2: hh * 0.95 }, { x1: -hw * 0.95, y1: hh * 0.95, x2: hw * 0.95, y2: -hh * 0.95 }, ...aro(largura * 0.4, altura * 0.4, -hw * 0.4, -hh * 0.4)]
    case 'arandelaDeCristal':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), { x1: 0, y1: -hh * 0.95, x2: 0, y2: -hh * 0.2 }, { x1: -hw * 0.4, y1: -hh * 0.2, x2: 0, y2: hh * 0.9 }, { x1: hw * 0.4, y1: -hh * 0.2, x2: 0, y2: hh * 0.9 }, { x1: -hw * 0.4, y1: -hh * 0.2, x2: hw * 0.4, y2: -hh * 0.2 }]
    case 'braseiroDeChamaFria':
      return [...aro(largura * 0.9, altura * 0.9, 0, 0), { x1: -hw * 0.3, y1: hh * 0.3, x2: hw * 0.3, y2: -hh * 0.3 }, { x1: -hw * 0.3, y1: -hh * 0.3, x2: hw * 0.3, y2: hh * 0.3 }]
    case 'ossario':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.9, -hh * 0.95, hw * 0.9, hh * 0.6), ...aro(largura * 0.3, altura * 0.6, -hw * 0.5, hh * 0.2), ...aro(largura * 0.3, altura * 0.6, hw * 0.5, hh * 0.2)]
    case 'arcossolio':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.9, -hh * 0.95, hw * 0.9, hh * 0.9), ...quadro(-hw * 0.6, hh * 0.1, hw * 0.6, hh * 0.7)]
    case 'seloDeCristal':
      return [{ x1: 0, y1: -hh * 0.95, x2: hw * 0.95, y2: 0 }, { x1: hw * 0.95, y1: 0, x2: 0, y2: hh * 0.95 }, { x1: 0, y1: hh * 0.95, x2: -hw * 0.95, y2: 0 }, { x1: -hw * 0.95, y1: 0, x2: 0, y2: -hh * 0.95 }, ...aro(largura * 0.15, altura * 0.15, 0, 0)]
    case 'ponteDePedraQuebrada':
      return [linha(-hw * 0.95, -hh * 0.85, hw * 0.95), linha(-hw * 0.95, hh * 0.85, hw * 0.95), ...aro(largura * 0.25, altura * 0.5, hw * 0.1, 0)]
    case 'ponteDeTabuasQuebrada':
      return [linha(-hw * 0.95, -hh * 0.85, hw * 0.95), linha(-hw * 0.95, hh * 0.85, hw * 0.95), { x1: -hw * 0.6, y1: -hh * 0.85, x2: -hw * 0.6, y2: hh * 0.85 }, { x1: hw * 0.4, y1: -hh * 0.85, x2: hw * 0.4, y2: hh * 0.85 }]
    case 'calcadaSobreAgua':
      return [{ x1: -hw * 0.7, y1: -hh * 0.95, x2: -hw * 0.7, y2: hh * 0.95 }, { x1: hw * 0.7, y1: -hh * 0.95, x2: hw * 0.7, y2: hh * 0.95 }, linha(-hw * 0.7, -hh * 0.3, hw * 0.7), linha(-hw * 0.7, hh * 0.35, hw * 0.7)]
    case 'muroEmRuina':
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, -hh * 0.6), ...quadro(-hw * 0.95, -hh * 0.95, -hw * 0.6, hh * 0.95)]
    case 'pedestalEntalhado':
      return [...aro(largura * 0.92, altura * 0.92, 0, 0), ...quadro(-hw * 0.4, -hh * 0.4, hw * 0.4, hh * 0.4)]
    case 'colunaComGlifos':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), ...aro(largura * 0.6, altura * 0.6, 0, 0), linha(-hw * 0.4, 0, hw * 0.4)]
    case 'estelaMaia':
      return [...quadro(-hw * 0.9, -hh * 0.5, hw * 0.9, hh * 0.5), linha(-hw * 0.9, hh * 0.8, hw * 0.9)]
    case 'cabanaDeLajes':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), { x1: -hw * 0.9, y1: -hh * 0.9, x2: 0, y2: 0 }, { x1: hw * 0.9, y1: -hh * 0.9, x2: 0, y2: 0 }, { x1: -hw * 0.9, y1: hh * 0.9, x2: 0, y2: 0 }, { x1: hw * 0.9, y1: hh * 0.9, x2: 0, y2: 0 }]
    case 'tanqueComBorda':
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), ...quadro(-hw * 0.75, -hh * 0.7, hw * 0.75, hh * 0.7)]
    case 'piramideEmDegraus':
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), ...quadro(-hw * 0.65, -hh * 0.65, hw * 0.65, hh * 0.65), ...quadro(-hw * 0.35, -hh * 0.35, hw * 0.35, hh * 0.35)]
    case 'topoDoTemplo':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), ...quadro(-hw * 0.35, 0, hw * 0.35, hh * 0.9), linha(-hw * 0.35, hh * 0.45, hw * 0.35)]
    case 'cabecaColossal':
      return [...aro(largura * 0.85, altura * 0.95, 0, 0), linha(-hw * 0.4, -hh * 0.1, -hw * 0.1), linha(hw * 0.1, -hh * 0.1, hw * 0.4), linha(-hw * 0.25, hh * 0.45, hw * 0.25)]
    case 'idoloDourado':
      return [...quadro(-hw * 0.6, hh * 0.4, hw * 0.6, hh * 0.95), ...aro(largura * 0.4, altura * 0.4, 0, -hh * 0.5), { x1: 0, y1: -hh * 0.3, x2: 0, y2: hh * 0.4 }]
    case 'cascataEmDegraus':
      return [{ x1: -hw * 0.9, y1: -hh * 0.95, x2: -hw * 0.9, y2: hh * 0.95 }, { x1: hw * 0.9, y1: -hh * 0.95, x2: hw * 0.9, y2: hh * 0.95 }, linha(-hw * 0.9, -hh * 0.3, hw * 0.9), linha(-hw * 0.9, hh * 0.35, hw * 0.9)]
    case 'ponteSobrePilares':
      return [linha(-hw * 0.95, -hh * 0.6, hw * 0.95), linha(-hw * 0.95, hh * 0.6, hw * 0.95), ...quadro(-hw * 0.5, -hh * 0.95, -hw * 0.3, hh * 0.95), ...quadro(hw * 0.3, -hh * 0.95, hw * 0.5, hh * 0.95)]
    case 'catreDesarrumado':
      return [...quadro(-hw * 0.9, -hh * 0.95, hw * 0.4, hh * 0.95), linha(-hw * 0.9, -hh * 0.6, hw * 0.4), { x1: hw * 0.4, y1: -hh * 0.2, x2: hw * 0.95, y2: hh * 0.6 }]
    case 'camaDeCaixotes':
      return [...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, hh * 0.95), ...quadro(-hw * 0.75, -hh * 0.8, hw * 0.75, hh * 0.8), linha(-hw * 0.95, 0, hw * 0.95)]
    case 'mesaDeCaixote':
      return [...quadro(-hw * 0.6, -hh * 0.6, hw * 0.6, hh * 0.6), { x1: 0, y1: -hh * 0.95, x2: hw * 0.95, y2: 0 }, { x1: hw * 0.95, y1: 0, x2: 0, y2: hh * 0.95 }, { x1: 0, y1: hh * 0.95, x2: -hw * 0.95, y2: 0 }, { x1: -hw * 0.95, y1: 0, x2: 0, y2: -hh * 0.95 }]
    case 'cadeiraRemendada':
      return [...quadro(-hw * 0.8, -hh * 0.3, hw * 0.8, hh * 0.85), { x1: -hw * 0.8, y1: -hh * 0.9, x2: -hw * 0.8, y2: -hh * 0.3 }, linha(-hw * 0.8, -hh * 0.7, hw * 0.2)]
    case 'bancoCorrido':
      return [...quadro(-hw * 0.95, -hh * 0.8, hw * 0.95, hh * 0.8), linha(-hw * 0.95, hh * 0.05, hw * 0.95)]
    case 'cortinaDePassagem':
      return [linha(-hw * 0.95, -hh * 0.9, hw * 0.95), { x1: -hw * 0.6, y1: -hh * 0.9, x2: -hw * 0.5, y2: hh * 0.9 }, { x1: 0, y1: -hh * 0.9, x2: hw * 0.1, y2: hh * 0.9 }, { x1: hw * 0.6, y1: -hh * 0.9, x2: hw * 0.5, y2: hh * 0.9 }]
    case 'trouxaDeRoupa':
      return [...aro(largura * 0.5, altura * 0.8, -hw * 0.45, 0), ...quadro(hw * 0.1, -hh * 0.4, hw * 0.9, hh * 0.8)]
    case 'passarelaDeTabuas':
      return [linha(-hw * 0.95, -hh * 0.6, -hw * 0.1), linha(hw * 0.1, -hh * 0.6, hw * 0.95), linha(-hw * 0.9, 0, 0), linha(hw * 0.15, 0, hw * 0.9), linha(-hw * 0.95, hh * 0.6, -hw * 0.05), linha(hw * 0.1, hh * 0.6, hw * 0.9)]
    case 'vasoComPiaDeAco':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.6, -hh * 0.95, hw * 0.6, -hh * 0.4), ...aro(largura * 0.6, altura * 0.5, 0, hh * 0.4)]
    case 'mesinhaDeCela':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), ...quadro(-hw * 0.7, -hh * 0.95, hw * 0.7, -hh * 0.1), ...aro(largura * 0.45, altura * 0.45, 0, hh * 0.55)]
    case 'mesaDePatio':
      return [...quadro(-hw * 0.95, -hh * 0.4, hw * 0.95, hh * 0.4), ...quadro(-hw * 0.95, -hh * 0.95, hw * 0.95, -hh * 0.7), ...quadro(-hw * 0.95, hh * 0.7, hw * 0.95, hh * 0.95)]
    case 'chuveiroColetivo':
      return [linha(-hw * 0.95, -hh * 0.95, hw * 0.95), { x1: -hw * 0.9, y1: -hh * 0.95, x2: -hw * 0.9, y2: hh * 0.9 }, { x1: hw * 0.9, y1: -hh * 0.95, x2: hw * 0.9, y2: hh * 0.9 }, ...aro(largura * 0.3, altura * 0.25, 0, -hh * 0.6)]
    case 'armarioDeVestiario':
      return [...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, hh * 0.9), { x1: -hw * 0.5, y1: -hh * 0.9, x2: -hw * 0.5, y2: hh * 0.9 }, { x1: 0, y1: -hh * 0.9, x2: 0, y2: hh * 0.9 }, { x1: hw * 0.5, y1: -hh * 0.9, x2: hw * 0.5, y2: hh * 0.9 }]
    case 'cadeiraDePlastico':
      return [...quadro(-hw * 0.85, -hh * 0.95, hw * 0.85, -hh * 0.55), ...quadro(-hw * 0.75, -hh * 0.55, hw * 0.75, hh * 0.9)]
    case 'maquinaDeLavar':
      return [...quadro(-hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9), ...aro(largura * 0.6, altura * 0.6, 0, hh * 0.1)]
    case 'leitoHospitalar':
      return [...quadro(-hw * 0.8, -hh * 0.9, hw * 0.8, hh * 0.9), linha(-hw * 0.8, -hh * 0.6, hw * 0.8), { x1: -hw * 0.95, y1: -hh * 0.3, x2: -hw * 0.95, y2: hh * 0.6 }, { x1: hw * 0.95, y1: -hh * 0.3, x2: hw * 0.95, y2: hh * 0.6 }]
    case 'mesaComComputador':
      return [...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, hh * 0.9), ...quadro(-hw * 0.4, -hh * 0.9, hw * 0.2, -hh * 0.5), { x1: hw * 0.5, y1: -hh * 0.9, x2: hw * 0.5, y2: hh * 0.9 }]
    case 'cercaDeAlambrado':
      return [linha(-hw * 0.95, 0, hw * 0.95), { x1: -hw * 0.95, y1: -hh * 0.8, x2: -hw * 0.95, y2: hh * 0.8 }, { x1: 0, y1: -hh * 0.8, x2: 0, y2: hh * 0.8 }, { x1: hw * 0.95, y1: -hh * 0.8, x2: hw * 0.95, y2: hh * 0.8 }]
    case 'arquibancadaDePedra':
      return [{ x1: -hw * 0.95, y1: hh * 0.95, x2: hw * 0.95, y2: -hh * 0.95 }, { x1: -hw * 0.3, y1: hh * 0.95, x2: hw * 0.95, y2: -hh * 0.3 }, linha(-hw * 0.95, hh * 0.95, hw * 0.95)]
    case 'fossoDeArena':
      return [...aro(largura * 0.95, altura * 0.95, 0, 0), ...aro(largura * 0.65, altura * 0.65, 0, 0), { x1: -hw * 0.12, y1: hh * 0.6, x2: -hw * 0.12, y2: hh * 0.95 }, { x1: hw * 0.12, y1: hh * 0.6, x2: hw * 0.12, y2: hh * 0.95 }]
    case 'balaustradaDeCamarote':
      return [{ x1: -hw * 0.95, y1: hh * 0.9, x2: 0, y2: -hh * 0.2 }, { x1: 0, y1: -hh * 0.2, x2: hw * 0.95, y2: hh * 0.9 }, ...quadro(-hw * 0.2, -hh * 0.9, hw * 0.2, -hh * 0.5)]
    case 'pocoDeSangue':
      return [...aro(largura * 0.92, altura * 0.92, 0, 0), ...aro(largura * 0.55, altura * 0.55, 0, 0), { x1: hw * 0.5, y1: hh * 0.5, x2: hw * 0.9, y2: hh * 0.9 }]
    case 'velaNoPires':
      return [...aro(largura * 0.85, altura * 0.85, 0, 0), ...aro(largura * 0.25, altura * 0.25, 0, 0), { x1: hw * 0.85, y1: 0, x2: hw * 0.98, y2: 0 }]
    case 'salamandra':
      return [...aro(largura * 0.7, altura * 0.7, 0, hh * 0.25), { x1: 0, y1: -hh * 0.4, x2: 0, y2: -hh * 0.95 }, linha(-hw * 0.95, -hh * 0.95, hw * 0.95)]
    case 'monteDeEntulho':
      return [...aro(largura * 0.95, altura * 0.85, 0, hh * 0.1), { x1: hw * 0.1, y1: -hh * 0.1, x2: hw * 0.95, y2: -hh * 0.9 }]
    case 'camaDeTrapos':
      return [...quadro(-hw * 0.6, -hh * 0.95, hw * 0.6, -hh * 0.7), ...aro(largura * 0.9, altura * 0.75, 0, hh * 0.2)]
    // O plano de arte por tema de 28/11/2026: o traço provisório do estilo Simples.
    case 'placaDePressao':
      return [...quadro(-hw * 0.8, -hh * 0.8, hw * 0.8, hh * 0.8), ...aro(largura * 0.3, altura * 0.3, 0, 0)]
    case 'escadaDeMao':
      return [{ x1: -hw * 0.7, y1: -hh * 0.95, x2: -hw * 0.7, y2: hh * 0.95 }, { x1: hw * 0.7, y1: -hh * 0.95, x2: hw * 0.7, y2: hh * 0.95 }, linha(-hw * 0.7, -hh * 0.5, hw * 0.7), linha(-hw * 0.7, 0, hw * 0.7), linha(-hw * 0.7, hh * 0.5, hw * 0.7)]
    case 'correntePendurada':
      return [{ x1: 0, y1: -hh * 0.95, x2: 0, y2: hh * 0.4 }, ...aro(largura * 0.3, altura * 0.3, 0, hh * 0.6)]
    case 'portaoDeJaula':
      return [linha(-hw * 0.95, -hh * 0.85, hw * 0.95), { x1: -hw * 0.5, y1: -hh * 0.85, x2: -hw * 0.5, y2: -hh * 0.5 }, { x1: 0, y1: -hh * 0.85, x2: 0, y2: -hh * 0.5 }, { x1: hw * 0.5, y1: -hh * 0.85, x2: hw * 0.5, y2: -hh * 0.5 }]
    case 'laminaPendular':
      return [linha(-hw * 0.95, -hh * 0.85, hw * 0.95), { x1: 0, y1: -hh * 0.85, x2: 0, y2: hh * 0.3 }, ...aro(largura * 0.4, altura * 0.35, 0, hh * 0.55)]
    case 'pecaDeXadrez':
      return [...aro(largura * 0.8, altura * 0.8, 0, 0), ...aro(largura * 0.35, altura * 0.35, 0, 0)]
    // A onda 2 do plano de arte por tema (L04 a L06): o traço provisório do estilo Simples.
    case 'carrinhoDeMina':
      return [...quadro(-hw * 0.8, -hh * 0.75, hw * 0.8, hh * 0.75), ...quadro(-hw * 0.55, -hh * 0.45, hw * 0.55, hh * 0.45)]
    case 'trilhoDeMina':
      return [{ x1: -hw * 0.95, y1: -hh * 0.4, x2: hw * 0.95, y2: -hh * 0.4 }, { x1: -hw * 0.95, y1: hh * 0.4, x2: hw * 0.95, y2: hh * 0.4 }, { x1: -hw * 0.5, y1: -hh * 0.7, x2: -hw * 0.5, y2: hh * 0.7 }, { x1: 0, y1: -hh * 0.7, x2: 0, y2: hh * 0.7 }, { x1: hw * 0.5, y1: -hh * 0.7, x2: hw * 0.5, y2: hh * 0.7 }]
    case 'escoraDeMina':
      return [...aro(largura * 0.12, altura * 0.5, -hw * 0.85, 0), ...aro(largura * 0.12, altura * 0.5, hw * 0.85, 0), linha(-hw * 0.9, 0, hw * 0.9)]
    case 'pilhaDeMinerio':
      return [...aro(largura * 0.9, altura * 0.8, 0, hh * 0.05), ...aro(largura * 0.3, altura * 0.3, -hw * 0.15, -hh * 0.1)]
    case 'cano':
      return [{ x1: -hw * 0.95, y1: -hh * 0.3, x2: hw * 0.95, y2: -hh * 0.3 }, { x1: -hw * 0.95, y1: hh * 0.3, x2: hw * 0.95, y2: hh * 0.3 }]
    case 'saidaDeEsgoto':
      return [...quadro(-hw * 0.3, -hh * 0.95, hw * 0.3, hh * 0.05), ...aro(largura * 0.7, altura * 0.4, 0, hh * 0.5)]
    case 'comporta':
      return [...quadro(-hw * 0.95, -hh * 0.6, -hw * 0.75, hh * 0.6), ...quadro(hw * 0.75, -hh * 0.6, hw * 0.95, hh * 0.6), linha(-hw * 0.75, 0, hw * 0.75)]
    case 'fonteDeParede':
      return [linha(-hw * 0.9, -hh * 0.9, hw * 0.9), ...aro(largura * 0.6, altura * 0.6, 0, hh * 0.2)]
    // A onda 3 (L07 a L09): o traço provisório do estilo Simples.
    case 'rodaDeCarroca':
      return [...aro(largura * 0.9, altura * 0.9), ...aro(largura * 0.2, altura * 0.2), linha(-hw * 0.9, 0, hw * 0.9), { x1: 0, y1: -hh * 0.9, x2: 0, y2: hh * 0.9 }]
    case 'bancoDeTronco':
      return [...quadro(-hw * 0.95, -hh * 0.7, hw * 0.95, hh * 0.7), ...aro(largura * 0.1, altura * 0.9, hw * 0.85, 0)]
    case 'casinhaDeCachorro':
      return [...quadro(-hw * 0.85, -hh * 0.85, hw * 0.85, hh * 0.85), linha(-hw * 0.85, 0, hw * 0.85), ...quadro(-hw * 0.3, hh * 0.35, hw * 0.3, hh * 0.85)]
    case 'bonecoDeNeve':
      return [...aro(largura * 0.8, altura * 0.8, 0, hh * 0.1), ...aro(largura * 0.45, altura * 0.45, 0, -hh * 0.4)]
    case 'iglu':
      return [...aro(largura * 0.8, altura * 0.8, 0, -hh * 0.05), ...aro(largura * 0.5, altura * 0.5, 0, -hh * 0.05), ...quadro(-hw * 0.15, hh * 0.35, hw * 0.15, hh * 0.95)]
    case 'treno':
      return [{ x1: -hw * 0.75, y1: -hh * 0.95, x2: -hw * 0.75, y2: hh * 0.9 }, { x1: hw * 0.75, y1: -hh * 0.95, x2: hw * 0.75, y2: hh * 0.9 }, ...quadro(-hw * 0.6, -hh * 0.6, hw * 0.6, hh * 0.75)]
    case 'portalMagico':
      return [...aro(largura * 0.85, altura * 0.85, 0, -hh * 0.1), ...aro(largura * 0.5, altura * 0.5, 0, -hh * 0.1), linha(-hw * 0.8, hh * 0.85, hw * 0.8)]
    case 'respiradouroVulcanico':
      return [...aro(largura * 0.9, altura * 0.9), ...aro(largura * 0.35, altura * 0.3, 0, -hh * 0.05)]
    case 'estacaComCranio':
      return [{ x1: 0, y1: -hh * 0.2, x2: 0, y2: hh * 0.95 }, ...aro(largura * 0.4, altura * 0.4, 0, -hh * 0.5)]
    case 'pilarDeOssos':
      return [...quadro(-hw * 0.45, -hh * 0.95, hw * 0.45, hh * 0.95), linha(-hw * 0.45, -hh * 0.3, hw * 0.45), linha(-hw * 0.45, hh * 0.3, hw * 0.45)]
    case 'engrenagem':
      return [
        ...aro(largura * 0.85, altura * 0.85), ...aro(largura * 0.3, altura * 0.3),
        { x1: 0, y1: -hh * 0.98, x2: 0, y2: -hh * 0.85 }, { x1: 0, y1: hh * 0.85, x2: 0, y2: hh * 0.98 },
        linha(-hw * 0.98, 0, -hw * 0.85), linha(hw * 0.85, 0, hw * 0.98),
      ]
    case 'relogioDePe':
      return [...quadro(-hw * 0.4, -hh * 0.95, hw * 0.4, hh * 0.95), ...aro(largura * 0.5, altura * 0.25, 0, -hh * 0.55), { x1: 0, y1: -hh * 0.2, x2: 0, y2: hh * 0.5 }]
    case 'caldeiraAVapor':
      return [...aro(largura * 0.7, altura * 0.7, hw * 0.1, 0), ...quadro(-hw * 0.95, -hh * 0.2, -hw * 0.6, hh * 0.2)]
    case 'automato':
      return [...aro(largura * 0.4, altura * 0.3, 0, -hh * 0.6), ...quadro(-hw * 0.35, -hh * 0.3, hw * 0.35, hh * 0.5)]
    case 'mostradorDeRelogio':
      return [...aro(largura * 0.9, altura * 0.9), { x1: 0, y1: 0, x2: 0, y2: -hh * 0.6 }, { x1: 0, y1: 0, x2: hw * 0.4, y2: 0 }]
    case 'esferaArmilar':
      return [...aro(largura * 0.85, altura * 0.85), ...aro(largura * 0.85, altura * 0.35), ...aro(largura * 0.35, altura * 0.85)]
    case 'painelDeValvulas':
      return [...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, hh * 0.9), ...aro(largura * 0.2, altura * 0.35, -hw * 0.45, 0), ...aro(largura * 0.2, altura * 0.35, hw * 0.45, 0)]
    case 'posteDeLuzModerno':
      return [linha(-hw * 0.55, 0, hw * 0.45), ...aro(largura * 0.2, altura * 0.6, -hw * 0.75, 0), ...aro(largura * 0.2, altura * 0.6, hw * 0.65, 0)]
    case 'semaforo':
      return [
        ...quadro(-hw * 0.9, -hh * 0.7, hw * 0.9, hh * 0.7),
        ...aro(largura * 0.22, altura * 0.6, -hw * 0.55, 0), ...aro(largura * 0.22, altura * 0.6, 0, 0), ...aro(largura * 0.22, altura * 0.6, hw * 0.55, 0),
      ]
    case 'hidrante':
      return [...aro(largura * 0.7, altura * 0.7), ...aro(largura * 0.3, altura * 0.3), linha(-hw * 0.95, 0, -hw * 0.35), linha(hw * 0.35, 0, hw * 0.95)]
    case 'placaDeTransito': {
      // O octógono do Pare.
      const cantos: readonly (readonly [number, number])[] = [[-0.35, -0.85], [0.35, -0.85], [0.85, -0.35], [0.85, 0.35], [0.35, 0.85], [-0.35, 0.85], [-0.85, 0.35], [-0.85, -0.35]]
      return cantos.map(([x, y], i) => {
        const [xs, ys] = cantos[(i + 1) % cantos.length]
        return { x1: x * hw, y1: y * hh, x2: xs * hw, y2: ys * hh }
      })
    }
    case 'lixeiraDeRua':
      return [
        ...quadro(-hw * 0.85, -hh * 0.8, hw * 0.85, hh * 0.8), linha(-hw * 0.85, -hh * 0.4, hw * 0.85),
        { x1: -hw * 0.3, y1: -hh * 0.1, x2: -hw * 0.3, y2: hh * 0.6 }, { x1: hw * 0.3, y1: -hh * 0.1, x2: hw * 0.3, y2: hh * 0.6 },
      ]
    case 'carroModerno':
      return [...quadro(-hw * 0.92, -hh * 0.75, hw * 0.92, hh * 0.75), ...quadro(-hw * 0.35, -hh * 0.6, hw * 0.4, hh * 0.6), linha(-hw * 0.35, 0, hw * 0.4)]
    case 'coneDeTransito':
      return [...aro(largura * 0.45, altura * 0.9), ...aro(largura * 0.15, altura * 0.3), linha(-hw * 0.9, hh * 0.85, hw * 0.9)]
    case 'pontoDeOnibus':
      return [...quadro(-hw * 0.95, -hh * 0.85, hw * 0.95, hh * 0.85), linha(-hw * 0.95, -hh * 0.4, hw * 0.95), linha(-hw * 0.7, hh * 0.3, hw * 0.7)]
    case 'esfinge':
      return [...quadro(-hw * 0.8, -hh * 0.2, hw * 0.8, hh * 0.95), ...aro(largura * 0.5, altura * 0.2, 0, -hh * 0.6), linha(-hw * 0.5, hh * 0.6, hw * 0.5)]
    case 'colunaEgipcia':
      return [...quadro(-hw * 0.3, -hh * 0.6, hw * 0.3, hh * 0.85), linha(-hw * 0.7, -hh * 0.85, hw * 0.7), linha(-hw * 0.5, hh * 0.85, hw * 0.5), linha(-hw * 0.3, -hh * 0.4, hw * 0.3)]
    case 'barracaDeEspeciarias':
      return [
        ...quadro(-hw * 0.95, -hh * 0.9, hw * 0.95, -hh * 0.3),
        ...aro(largura * 0.15, altura * 0.3, -hw * 0.6, hh * 0.4), ...aro(largura * 0.15, altura * 0.3, 0, hh * 0.4), ...aro(largura * 0.15, altura * 0.3, hw * 0.6, hh * 0.4),
      ]
    case 'ossadaGigante':
      return [
        linha(-hw * 0.7, 0, hw * 0.8), ...aro(largura * 0.25, altura * 0.3, -hw * 0.7, 0),
        { x1: -hw * 0.3, y1: -hh * 0.6, x2: -hw * 0.3, y2: hh * 0.6 }, { x1: 0, y1: -hh * 0.7, x2: 0, y2: hh * 0.7 }, { x1: hw * 0.3, y1: -hh * 0.6, x2: hw * 0.3, y2: hh * 0.6 },
      ]
    // A pintura (28/11/2026): a moldura, a janela, o cordão em V até o prego na parede (a beira de cima) e o morro da paisagem.
    case 'pintura':
      return [
        ...quadro(-hw * 0.88, -hh * 0.7, hw * 0.88, hh * 0.9), ...quadro(-hw * 0.74, -hh * 0.52, hw * 0.74, hh * 0.72),
        { x1: -hw * 0.5, y1: -hh * 0.7, x2: 0, y2: -hh * 0.93 }, { x1: 0, y1: -hh * 0.93, x2: hw * 0.5, y2: -hh * 0.7 },
        { x1: -hw * 0.6, y1: hh * 0.55, x2: -hw * 0.15, y2: 0 }, { x1: -hw * 0.15, y1: 0, x2: hw * 0.6, y2: hh * 0.55 },
      ]
    // As alavancas (07/12/2026): a placa ou a base, e o cabo inclinado ou a roda.
    case 'alavancaDeParede':
      return [...quadro(-hw * 0.5, -hh * 0.75, hw * 0.4, hh * 0.85), { x1: 0, y1: hh * 0.45, x2: hw * 0.5, y2: -hh * 0.55 }, ...aro(largura * 0.18, altura * 0.18, hw * 0.5, -hh * 0.55)]
    case 'alavancaDeChao':
      return [...quadro(-hw * 0.55, hh * 0.75, hw * 0.55, hh * 0.9), ...quadro(-hw * 0.3, hh * 0.3, hw * 0.3, hh * 0.75), { x1: 0, y1: hh * 0.35, x2: hw * 0.4, y2: -hh * 0.9 }]
    case 'painelDeAlavancas':
      return [
        ...quadro(-hw * 0.93, -hh * 0.85, hw * 0.93, hh * 0.85),
        { x1: -hw * 0.52, y1: 0, x2: -hw * 0.52, y2: -hh * 0.55 }, { x1: 0, y1: 0, x2: 0, y2: hh * 0.45 }, { x1: hw * 0.52, y1: 0, x2: hw * 0.52, y2: -hh * 0.55 },
      ]
    case 'manivelaDeValvula':
      return [...aro(largura * 0.52, altura * 0.52, 0, -hh * 0.16), linha(-hw * 0.72, -hh * 0.16, hw * 0.72), { x1: -hw * 0.72, y1: -hh * 0.16, x2: -hw * 0.72, y2: hh * 0.9 }, { x1: hw * 0.72, y1: -hh * 0.16, x2: hw * 0.72, y2: hh * 0.9 }]
    // O esgoto (08/12/2026). Os fungos: o casulo maior e dois menores encostados; no médio mais dois, no grande mais quatro.
    case 'fungosPequenos':
    case 'fungosMedios':
    case 'fungosGrandes': {
      const cacho = [...aro(largura * 0.5, altura * 0.5, -hw * 0.18, -hh * 0.1), ...aro(largura * 0.3, altura * 0.3, hw * 0.42, hh * 0.3), ...aro(largura * 0.24, altura * 0.24, -hw * 0.4, hh * 0.56)]
      if (tipo === 'fungosPequenos') return cacho
      const medio = [...cacho, ...aro(largura * 0.2, altura * 0.2, hw * 0.5, -hh * 0.56), ...aro(largura * 0.16, altura * 0.16, hw * 0.02, hh * 0.72)]
      return tipo === 'fungosMedios' ? medio : [...medio, ...aro(largura * 0.14, altura * 0.14, -hw * 0.6, -hh * 0.6), ...aro(largura * 0.12, altura * 0.12, hw * 0.7, hh * 0.66)]
    }
    // Os degraus: as bordas dos lados e a beira de cada um dos quatro degraus, de cima (a beira do canal) para baixo.
    case 'degrausParaOCanal': {
      const deitado = largura > altura
      const meioC = deitado ? hw : hh
      const meiaL = deitado ? hh : hw
      const traco = (u1: number, v1: number, u2: number, v2: number): Traco => (deitado ? { x1: u1, y1: v1, x2: u2, y2: v2 } : { x1: v1, y1: u1, x2: v2, y2: u2 })
      const degraus = [1, 2, 3].map((i) => traco(-meioC + (2 * meioC * i) / 4, -meiaL * 0.84, -meioC + (2 * meioC * i) / 4, meiaL * 0.84))
      return [traco(-meioC, -meiaL * 0.84, meioC, -meiaL * 0.84), traco(-meioC, meiaL * 0.84, meioC, meiaL * 0.84), ...degraus]
    }
    // A cisterna: a beira de fora dos blocos e a boca.
    case 'cisterna':
      return [...aro(largura * 0.94, altura * 0.94), ...aro(largura * 0.66, altura * 0.66)]
    // A leva de 14/12/2026 (a fábrica e a fortaleza).
    case 'tubulao': {
      // O tubo e os dois flanges; a largura que sobra vai para o tubo.
      const u = altura / 3
      return [
        linha(-hw + 0.3 * u, -1.1 * u, hw - 0.3 * u),
        linha(-hw + 0.3 * u, 1.1 * u, hw - 0.3 * u),
        ...quadro(-hw, -1.3 * u, -hw + 0.3 * u, 1.3 * u),
        ...quadro(hw - 0.3 * u, -1.3 * u, hw, 1.3 * u),
      ]
    }
    case 'tubulaoVertical': {
      // O anel do pé, a boca, a argola e os quatro pés em cruz, do tamanho do menor lado.
      const m = Math.min(largura, altura)
      const [l, p] = [m * 0.094, m * 0.497]
      return [
        ...aro(m * 0.9, m * 0.9), ...aro(m * 0.725, m * 0.725), ...aro(m * 0.15, m * 0.15),
        ...quadro(-l, -p, l, -m * 0.44), ...quadro(-l, m * 0.44, l, p),
        ...quadro(-p, -l, -m * 0.44, l), ...quadro(m * 0.44, -l, p, l),
      ]
    }
    case 'feixeDeCanos':
      // Os cinco canos e as duas braçadeiras, uma casa para dentro de cada ponta.
      return [
        linha(-hw, -hh * 0.66, hw),
        linha(-hw, -hh * 0.33, hw),
        linha(-hw, 0, hw),
        linha(-hw, hh * 0.33, hw),
        linha(-hw, hh * 0.66, hw),
        { x1: -hw * 0.5, y1: -hh, x2: -hw * 0.5, y2: hh },
        { x1: hw * 0.5, y1: -hh, x2: hw * 0.5, y2: hh },
      ]
    case 'chamineIndustrial': {
      // A cinta do pé, a coroa e a boca, do tamanho do menor lado, e os quatro tirantes até os cantos.
      const m = Math.min(largura, altura)
      const r = m * 0.33
      return [
        ...aro(m * 0.93, m * 0.93), ...aro(m * 0.73, m * 0.73), ...aro(m * 0.53, m * 0.53),
        { x1: -r, y1: -r, x2: -hw, y2: -hh }, { x1: r, y1: -r, x2: hw, y2: -hh },
        { x1: -r, y1: r, x2: -hw, y2: hh }, { x1: r, y1: r, x2: hw, y2: hh },
      ]
    }
    case 'caldeiraColossal': {
      // Os três círculos do sino e a porta da fornalha na frente, do tamanho do menor lado.
      const m = Math.min(largura, altura)
      return [
        ...aro(m * 0.9, m * 0.9), ...aro(m * 0.65, m * 0.65), ...aro(m * 0.31, m * 0.31),
        ...quadro(-m * 0.21, m * 0.36, m * 0.21, m * 0.49),
      ]
    }
    case 'tamborQuimico': {
      // O aro, a tampa e o losango do meio, do tamanho do menor lado.
      const m = Math.min(largura, altura)
      const r = m * 0.17
      return [
        ...aro(m * 0.8, m * 0.8), ...aro(m * 0.7, m * 0.7),
        { x1: 0, y1: -r, x2: r, y2: 0 }, { x1: r, y1: 0, x2: 0, y2: r }, { x1: 0, y1: r, x2: -r, y2: 0 }, { x1: -r, y1: 0, x2: 0, y2: -r },
      ]
    }
    case 'vigaTrelicada': {
      // As duas longarinas, as travessas das pontas e o zigue-zague, um lado por altura de pegada.
      const [u, v] = [hw * 0.98, hh * 0.75]
      const n = Math.max(2, 2 * Math.round(largura / (2 * altura)))
      const passo = (2 * u) / n
      return [
        ...quadro(-u, -v, u, v),
        ...Array.from({ length: n }, (_, i): Traco => {
          const s = i % 2 === 0 ? 1 : -1
          return { x1: -u + i * passo, y1: s * v, x2: -u + (i + 1) * passo, y2: -s * v }
        }),
      ]
    }
    case 'guardaCorpoDeAco': {
      // Os dois tubos e os montantes, um a cada 0,75 casa na pegada de fábrica (2,5 vezes a altura dela).
      const n = Math.max(1, Math.round(largura / (altura * 2.5)))
      return [
        linha(-hw, -hh * 0.7, hw), linha(-hw, hh * 0.45, hw),
        ...Array.from({ length: n }, (_, i): Traco => {
          const x = -hw + ((i + 0.5) * largura) / n
          return { x1: x, y1: -hh * 0.7, x2: x, y2: hh }
        }),
      ]
    }
    case 'respiroBlindado': {
      // O anel e as quatro barras cruzadas, do tamanho do menor lado.
      const m = Math.min(largura, altura)
      const [r, b] = [m * 0.25, m * 0.1]
      return [
        ...aro(m * 0.8, m * 0.8), ...aro(m * 0.55, m * 0.55),
        linha(-r, -b, r), linha(-r, b, r),
        { x1: -b, y1: -r, x2: -b, y2: r }, { x1: b, y1: -r, x2: b, y2: r },
      ]
    }
    case 'guindasteDeTorre': {
      // A torre quadrada com o X, a lança em zigue-zague até a ponta, o contrapeso e a cabine. Numa pegada curta tudo encolhe.
      const k = Math.min(altura / 3, largura / 6)
      const torre = -hw + 2 * k
      const [m, v] = [0.8 * k, 0.34 * k]
      const passo = (hw * 0.98 - torre - m) / 6
      return [
        ...quadro(torre - m, -m, torre + m, m),
        { x1: torre - m, y1: -m, x2: torre + m, y2: m }, { x1: torre - m, y1: m, x2: torre + m, y2: -m },
        linha(-hw, -v, hw), linha(-hw, v, hw), { x1: hw, y1: -v, x2: hw, y2: v },
        ...quadro(-hw, -0.6 * k, -hw + 1.1 * k, 0.6 * k),
        ...quadro(torre + 0.18 * k, 0.44 * k, torre + 1.18 * k, 1.33 * k),
        ...Array.from({ length: 6 }, (_, i): Traco => {
          const [x, s] = [torre + m + i * passo, i % 2 === 0 ? 1 : -1]
          return { x1: x, y1: s * v, x2: x + passo, y2: -s * v }
        }),
      ]
    }
    case 'canhaoColossal': {
      // A culatra com a roda, o cano e o anel da boca; a largura que sobra vai para o cano.
      const u = Math.min(largura / 12, altura / 4)
      const s = (largura - 12 * u) / 2
      return [
        ...quadro(-5.86 * u - s, -1.8 * u, -2.82 * u - s, 1.8 * u),
        ...aro(1.2 * u, 1.2 * u, -4.59 * u - s, 0),
        { x1: -2.82 * u - s, y1: -1.2 * u, x2: 4.95 * u + s, y2: -1.2 * u },
        { x1: -2.82 * u - s, y1: 1.2 * u, x2: 4.95 * u + s, y2: 1.2 * u },
        ...quadro(4.95 * u + s, -1.6 * u, 5.64 * u + s, 1.6 * u),
      ]
    }
    case 'canhaoColossalDeFrente': {
      // A roda da boca com a alma, as duas beiras do cano em fuga e a gola inclinada.
      const u = Math.min(largura, altura) / 12
      return [
        ...aro(4.4 * u, 4.4 * u, -3.6 * u, -3.6 * u),
        ...aro(3.2 * u, 3.2 * u, -3.6 * u, -3.6 * u),
        { x1: -1.03 * u, y1: -3.63 * u, x2: 4.18 * u, y2: 2.72 * u },
        { x1: -3.66 * u, y1: -1.03 * u, x2: 2.62 * u, y2: 4.26 * u },
        ...fechado([[2.17 * u, 4.53 * u], [3.37 * u, 5.73 * u], [5.63 * u, 3.47 * u], [4.43 * u, 2.27 * u]]),
      ]
    }
    case 'canhaoDeCasamata': {
      // O prato de cantos cortados, a culatra, o assento, o escudo em trapézio e as cinco luvas em degraus. O que sobra vai para as luvas.
      const u = Math.min(largura / 5, altura / 2)
      const sobra = (largura / u - 5) / 2
      const x = (casas: number): number => (casas - sobra) * u
      const luva = ((3.35 + 2 * sobra) * u) / 5
      return [
        ...fechado([[x(-1.5), -0.95 * u], [x(-2.09), -0.95 * u], [x(-2.48), -0.54 * u], [x(-2.48), 0.54 * u], [x(-2.09), 0.95 * u], [x(-1.5), 0.95 * u]]),
        ...quadro(x(-2.07), -0.42 * u, x(-1.5), 0.42 * u),
        ...aro(0.37 * u, 0.37 * u, x(-2.04), 0.67 * u),
        ...fechado([[x(-1.5), -u], [x(-0.89), -0.82 * u], [x(-0.89), 0.82 * u], [x(-1.5), u]]),
        ...[0, 1, 2, 3, 4].flatMap((i) => quadro(x(-0.89) + i * luva, -(0.55 - 0.06 * i) * u, x(-0.89) + (i + 1) * luva, (0.55 - 0.06 * i) * u)),
      ]
    }
    case 'canhaoDeMuralha': {
      // O cano afinando com o botão atrás, as duas pranchas da carreta, as quatro rodinhas e o rolo de corda. O que sobra vai para o cano.
      const u = Math.min(largura / 3, altura / 1.5)
      const sobra = (largura / u - 3) / 2
      const x = (casas: number): number => (casas - sobra) * u
      const boca = (1.45 + sobra) * u
      return [
        ...fechado([[x(-0.6), -0.4 * u], [boca, -0.24 * u], [boca, 0.24 * u], [x(-0.6), 0.4 * u]]),
        ...aro(0.21 * u, 0.21 * u, x(-0.75), 0),
        ...aro(0.5 * u, 0.5 * u, x(-1.24), 0.05 * u),
        ...[-1, 1].flatMap((lado) => [
          ...quadro(x(-0.96), lado * 0.37 * u, x(0.59), lado * 0.55 * u),
          ...quadro(x(-0.93), lado * 0.56 * u, x(-0.57), lado * 0.69 * u),
          ...quadro(x(0.18), lado * 0.56 * u, x(0.53), lado * 0.69 * u),
        ]),
      ]
    }
    case 'torretaEmDomo': {
      // O anel, o domo, a escotilha e os dois canos; acompanha o menor lado.
      const u = Math.min(largura, altura) / 3
      return [
        ...aro(2.58 * u, 2.58 * u, -0.21 * u, 0),
        ...aro(2.3 * u, 2.3 * u, -0.21 * u, 0),
        ...aro(0.58 * u, 0.58 * u, -0.6 * u, 0.34 * u),
        ...quadro(0.11 * u, -0.46 * u, 1.5 * u, -0.18 * u),
        ...quadro(0.11 * u, 0.18 * u, 1.5 * u, 0.46 * u),
      ]
    }
    case 'torreaoComCanhao': {
      // O pé, o parapeito com o caminho de ronda, a cúpula e o cano; acompanha o menor lado.
      const u = Math.min(largura, altura) / 5
      return [
        ...aro(4.86 * u, 4.86 * u),
        ...aro(4.4 * u, 4.4 * u),
        ...aro(3.84 * u, 3.84 * u),
        ...aro(2.8 * u, 2.8 * u),
        ...quadro(0.64 * u, -0.2 * u, 2.44 * u, 0.2 * u),
      ]
    }
    case 'parapeitoComAmeias': {
      // O muro com o pé do talude e as ameias em fila, uma por travessa.
      const n = Math.max(1, Math.round(largura / altura))
      const passo = largura / n
      const ameias = Array.from({ length: n }, (_, i) => quadro(-hw + (i + 0.2) * passo, -hh * 0.92, -hw + (i + 0.8) * passo, hh * 0.43))
      return [...quadro(-hw, -hh * 0.92, hw, hh * 0.93), linha(-hw, hh * 0.43, hw), ...ameias.flat()]
    }
    case 'lanceDeDegraus': {
      // As quatro fiadas, cada uma um dente para a direita da de baixo, com a linha da quina.
      const dente = Math.min(altura * 0.2325, largura / 8)
      const fiada = altura / 4
      return [0, 1, 2, 3].flatMap((i) => {
        const [x0, x1, y0] = [-hw + (3 - i) * dente, hw - i * dente, -hh + i * fiada]
        return [...quadro(x0, y0, x1, y0 + fiada), linha(x0, y0 + fiada * 0.68, x1)]
      })
    }
    case 'frontaoDeTemplo': {
      // O triângulo, a viga de pedra, as seis colunas e os degraus.
      const X = (u: number): number => (u * largura) / 8
      const Y = (v: number): number => (v * altura) / 3
      const meia = 0.285 * Math.min(largura / 8, altura / 3)
      const colunas = [0, 1, 2, 3, 4, 5].flatMap((i) => [-meia, meia].map((d): Traco => ({ x1: X(-3.4 + i * 1.36) + d, y1: Y(-0.17), x2: X(-3.4 + i * 1.36) + d, y2: Y(1.14) })))
      return [...fechado([[X(-4), Y(-0.52)], [0, Y(-1.47)], [X(4), Y(-0.52)]]), ...quadro(X(-3.74), Y(-0.52), X(3.74), Y(-0.17)), ...colunas, ...quadro(X(-3.97), Y(1.14), X(3.97), Y(1.47))]
    }
    case 'predioDeJanelas': {
      // O bloco, a beira da cobertura, o pé, a caixa de ar e as janelas, um traço em pé para cada uma.
      const beira = -hh + altura * 0.267
      const pe = hh - altura * 0.035
      const janelas = Array.from({ length: 25 }, (_, i): Traco => {
        const x = -hw + (((i % 5) + 0.5) * largura) / 5
        const y = beira + ((Math.floor(i / 5) + 0.5) * (pe - beira)) / 5
        return { x1: x, y1: y - altura * 0.034, x2: x, y2: y + altura * 0.034 }
      })
      return [...quadro(-hw, -hh, hw, hh), linha(-hw, beira, hw), linha(-hw, pe, hw), ...quadro(-hw + largura * 0.11, -hh + altura * 0.08, -hw + largura * 0.36, -hh + altura * 0.18), ...janelas]
    }
    case 'estufaDeVidro': {
      // O muro, as cinco linhas do caixilho e os arcos de ferro, que entortam para a direita como a abóbada.
      const raio = altura * 0.45
      const eixo = -hh + altura * 0.47
      const [x0, x1] = [-hw * 0.9, hw * 0.9]
      const alturas = [-1, -0.79, -0.13, 0.61, 0.99].map((v) => eixo + v * raio)
      const tortos = [0, 0.106, 0.15, 0.106, 0].map((v) => v * raio)
      const arcos = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => [0, 1, 2, 3].map((n): Traco => {
        const x = x0 + ((x1 - x0) * i) / 6
        return { x1: x + tortos[n], y1: alturas[n], x2: x + tortos[n + 1], y2: alturas[n + 1] }
      }))
      return [...quadro(-hw, alturas[0], hw, hh), ...alturas.map((y, n) => linha(x0 + tortos[n], y, x1 + tortos[n])), ...arcos]
    }
    // A leva de 15/12/2026.
    case 'bombaDePistao': {
      // Os dois cilindros à esquerda e o volante à direita, pelo menor lado.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.4, m * 0.4), ...aro(m * 0.6, m * 0.6)]
    }
    case 'cadinhoDeFundicao': {
      // O pote redondo e a boca, pelo menor lado.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.85, m * 0.85), ...aro(m * 0.7, m * 0.7)]
    }
    case 'colunaDeDescarga': {
      // A bobina e a esfera no meio, pelo menor lado.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.8, m * 0.8), ...aro(m * 0.25, m * 0.25)]
    }
    case 'cubaDeComposto': {
      // A borda e o miolo, dois círculos do tamanho do menor lado.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.95, m * 0.95), ...aro(m * 0.78, m * 0.78)]
    }
    case 'destiladorIndustrial': {
      // O balão à esquerda e o barril atrás à direita, pelo menor lado.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.73, m * 0.73), ...aro(m * 0.5, m * 0.5)]
    }
    case 'dinamoGigante': {
      // A sapata, o tambor com três aletas de cada lado, a janela do rotor no meio, o comutador e o quadro à direita, e o eixo com o acoplamento até a beira da esquerda.
      const u = Math.min(largura / 6, altura / 4)
      const aletas = [0.79, 1.28, 1.78].flatMap((x) => [-x, x]).map((x) => ({ x1: x * u, y1: -1.7 * u, x2: x * u, y2: 1.7 * u }))
      const acoplamento = 0.28 * u - largura / 2
      return [
        ...quadro(-2.71 * u, -1.86 * u, 2.86 * u, 1.86 * u),
        ...quadro(-2.1 * u, -1.61 * u, 2.1 * u, 1.61 * u),
        ...aletas,
        ...aro(1.11 * u, 1.11 * u),
        ...quadro(2.1 * u, -0.55 * u, 2.64 * u, 0.55 * u),
        ...quadro(2.16 * u, 0.96 * u, 2.71 * u, 1.82 * u),
        { x1: -2.1 * u, y1: 0, x2: -largura / 2, y2: 0 },
        { x1: acoplamento, y1: -0.59 * u, x2: acoplamento, y2: 0.59 * u },
      ]
    }
    case 'escadaDeMarinheiro': {
      // Os dois montantes, que fecham 12% no alto, e os degraus.
      const pe = Math.min(largura, altura / 3) * 0.3
      const fecha = pe * 0.12
      const vaos = Math.max(4, Math.round((altura / pe) * 1.2))
      const degraus = Array.from({ length: vaos - 1 }, (_, i) => (i + 1) / vaos).map((t) => linha(-pe + fecha * t, hh - altura * t, pe - fecha * t))
      return [{ x1: -pe, y1: hh, x2: fecha - pe, y2: -hh }, { x1: pe, y1: hh, x2: pe - fecha, y2: -hh }, ...degraus]
    }
    case 'quadroDeDisjuntores': {
      // A placa, os dois medidores das pontas e as seis chaves de pé, da dobradiça ao punho.
      const u = Math.min(largura / 2, altura / 0.75)
      const chaves = [0, 1, 2, 3, 4, 5].map((i) => ({ x1: (-0.512 + i * 0.189) * u, y1: 0.014 * u, x2: (-0.512 + i * 0.189) * u, y2: -0.3 * u }))
      return [
        ...quadro(-0.98 * u, -0.35 * u, 0.98 * u, 0.35 * u),
        ...aro(0.3 * u, 0.3 * u, -0.8 * u, -0.02 * u),
        ...aro(0.3 * u, 0.3 * u, 0.8 * u, -0.02 * u),
        ...chaves,
      ]
    }
    case 'rodaDeEmpurrar': {
      // A trilha, o eixo e as oito barras em raio: a primeira a 12 graus da direita, as outras de 45 em 45, no sentido do relógio.
      const u = Math.min(largura / 8, altura / 8)
      const barras = Array.from({ length: 8 }, (_, i) => {
        const a = ((12 + i * 45) * Math.PI) / 180
        return { x1: Math.cos(a) * 0.84 * u, y1: Math.sin(a) * 0.84 * u, x2: Math.cos(a) * 4 * u, y2: Math.sin(a) * 4 * u }
      })
      return [...aro(6.6 * u, 6.6 * u, 0, 0), ...aro(1.57 * u, 1.57 * u, 0, 0), ...barras]
    }
    case 'ventiladorGigante': {
      // O anel, o cubo, as três barras da grade e as cantoneiras em L dos quatro cantos.
      const u = Math.min(largura / 6, altura / 6)
      const cantoneiras = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sy]) => [
        { x1: sx * 3 * u, y1: sy * 3 * u, x2: sx * 2 * u, y2: sy * 3 * u },
        { x1: sx * 3 * u, y1: sy * 3 * u, x2: sx * 3 * u, y2: sy * 2 * u },
      ])
      return [
        ...aro(5.8 * u, 5.8 * u),
        ...aro(1.2 * u, 1.2 * u),
        linha(-2.38 * u, -1.27 * u, 2.38 * u),
        linha(-2.7 * u, 0, 2.7 * u),
        linha(-2.38 * u, 1.27 * u, 2.38 * u),
        ...cantoneiras,
      ]
    }
    case 'canhaoAntiaereo': {
      // O prato com a coroa, o berço, os dois canos com o funil e os dois assentos (o desenho do duplo); acompanha o menor lado.
      const u = Math.min(largura, altura) / 2
      return [
        ...aro(1.6 * u, 1.6 * u, 0, 0),
        ...aro(1.41 * u, 1.41 * u, 0, 0),
        ...quadro(-0.34 * u, -0.27 * u, 0.09 * u, 0.27 * u),
        ...[-1, 1].flatMap((lado) => [
          ...quadro(-0.04 * u, lado * 0.07 * u, 0.82 * u, lado * 0.15 * u),
          ...aro(0.2 * u, 0.2 * u, 0.91 * u, lado * 0.11 * u),
          ...quadro(-0.45 * u, lado * 0.5 * u, -0.23 * u, lado * 0.68 * u),
        ]),
      ]
    }
    case 'canhaoDeJato': {
      // O tanque deitado com o visor, o bico em funil até a boca e as duas rodas. O que sobra vai para o bico.
      const u = Math.min(largura / 3, altura / 1.5)
      const sobra = (largura / u - 3) / 2
      const x = (casas: number): number => (casas - sobra) * u
      const boca = (1.44 + sobra) * u
      return [
        ...quadro(x(-1.33), -0.5 * u, x(-0.13), 0.5 * u),
        ...fechado([[x(-0.13), -0.19 * u], [x(0.6), -0.09 * u], [boca, -0.1 * u], [boca, 0.1 * u], [x(0.6), 0.09 * u], [x(-0.13), 0.19 * u]]),
        ...aro(0.31 * u, 0.24 * u, x(-0.91), 0.32 * u),
        ...[-1, 1].flatMap((lado) => quadro(x(-1), lado * 0.55 * u, x(-0.46), lado * 0.65 * u)),
      ]
    }
    case 'canhaoLongo': {
      // A culatra com o contrapeso, o cano afinando até a boca e o berço. O que sobra (ou falta) vai para o cano.
      const u = Math.min(altura, largura / 7)
      const sobra = largura / u - 8
      const x = (casas: number): number => (casas - sobra / 2) * u
      const boca = (3.95 + sobra / 2) * u
      return [
        ...fechado([[x(-2.55), -0.275 * u], [boca, -0.19 * u], [boca, 0.19 * u], [x(-2.55), 0.275 * u]]),
        ...quadro(x(-3.51), -0.45 * u, x(-2.55), 0.45 * u),
        ...aro(0.6 * u, 0.6 * u, x(-3.82), 0),
        ...quadro(x(-3.77), -0.47 * u, x(-1.86), 0.47 * u),
      ]
    }
    case 'canhaoOrgao': {
      // Os doze canos em escada (a boca mais longa no norte), o cepo, as três barras, as duas rodas e a flecha com a argola. O que sobra vai para a flecha.
      const u = Math.min(largura / 2, altura / 1.5)
      const sobra = (largura / u - 2) / 2
      const x = (casas: number): number => (casas + sobra) * u
      const escada: [number, number][] = [[x(-0.43), -0.42 * u]]
      for (let c = 0; c < 6; c += 1) {
        const boca = x(0.971 - 0.091 * c)
        escada.push([boca, (-0.42 + 0.14 * c) * u], [boca, (-0.28 + 0.14 * c) * u])
      }
      escada.push([x(-0.43), 0.42 * u])
      return [
        ...fechado(escada),
        ...quadro(x(-0.54), -0.45 * u, x(-0.43), 0.45 * u),
        ...[-0.27, 0.04, 0.34].flatMap((b) => quadro(x(b - 0.03), -0.44 * u, x(b + 0.03), 0.44 * u)),
        ...[-1, 1].flatMap((lado) => quadro(x(-0.29), lado * 0.56 * u, x(0.37), lado * 0.64 * u)),
        ...quadro(x(-0.96) - 2 * sobra * u, -0.1 * u, x(-0.36), 0.1 * u),
        ...aro(0.1 * u, 0.1 * u, x(-0.92) - 2 * sobra * u, 0),
      ]
    }
    case 'cupulaBlindada': {
      // O anel do pé, a beira da calota, o chapéu do lanternim e as doze nervuras. Acompanha o menor lado.
      const u = Math.min(largura, altura) / 6
      const nervuras: Traco[] = []
      for (let i = 0; i < 12; i += 1) {
        const a = ((i + 0.5) * Math.PI) / 6
        nervuras.push({ x1: Math.cos(a) * 0.55 * u, y1: Math.sin(a) * 0.55 * u, x2: Math.cos(a) * 2.75 * u, y2: Math.sin(a) * 2.75 * u })
      }
      return [...aro(5.82 * u, 5.82 * u, 0, 0), ...aro(5.5 * u, 5.5 * u, 0, 0), ...aro(1.1 * u, 1.1 * u, 0, 0), ...nervuras]
    }
    case 'morteiroDeCerco': {
      // A plataforma de oito lados, o lábio e a alma da boca e os dois mancais. Acompanha o menor lado.
      const u = Math.min(largura, altura) / 2
      const oito: [number, number][] = []
      for (let i = 0; i < 8; i += 1) {
        const a = ((i + 0.5) * Math.PI) / 4
        oito.push([Math.cos(a) * 1.044 * u, Math.sin(a) * 1.044 * u])
      }
      return [
        ...fechado(oito),
        ...aro(1.27 * u, 1.3 * u, 0, 0),
        ...aro(0.78 * u, 0.8 * u, 0, 0),
        ...quadro(-0.45 * u, -0.75 * u, 0.16 * u, -0.62 * u),
        ...quadro(-0.45 * u, 0.62 * u, 0.16 * u, 0.75 * u),
      ]
    }
    case 'prateleiraDeCanos':
      // Os três canos deitados.
      return [-0.5, 0, 0.5].map((v) => linha(-hw * 0.9, v * hh, hw * 0.9))
    case 'bussolaDeAmpulheta': {
      // A esfera de vidro, pelo menor lado, entre as duas ponteiras.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.5, m * 0.5), linha(-hw * 0.6, -hh * 0.85, hw * 0.6), linha(-hw * 0.6, hh * 0.85, hw * 0.6)]
    }
    case 'bussolaDeEsfera':
      // A esfera e a agulha.
      return [...aro(largura * 0.8, altura * 0.8), linha(-hw * 0.5, 0, hw * 0.5)]
    case 'bussolaDePedestal':
      // O pedestal e o mostrador.
      return [...aro(largura * 0.9, altura * 0.9), ...aro(largura * 0.5, altura * 0.5)]
    case 'estanteDeBussolas':
      // O tampo e a borda da prateleira.
      return [...quadro(-hw * 0.95, -hh * 0.7, hw * 0.95, hh * 0.7), linha(-hw * 0.95, 0, hw * 0.95)]
    case 'mesaDeCalibragem': {
      // O tampo e a bússola em cima dele.
      const recuo = Math.min(largura, altura) * 0.12
      return [...quadro(-hw + recuo, -hh + recuo, hw - recuo, hh - recuo), ...aro(Math.min(largura, altura) * 0.3, Math.min(largura, altura) * 0.3)]
    }
    case 'mastroDeSinais': {
      // Visto de cima: o mirante com a casinha, os quatro braços em cruz e os estais até os cantos.
      const k = Math.min(largura, altura) / 4
      const lados = [0, 1, 2, 3].map((i) => 0.38 + (i * Math.PI) / 2)
      return [
        ...aro(1.8 * k, 1.8 * k), ...aro(0.68 * k, 0.68 * k),
        ...lados.flatMap((a): Traco[] => {
          const [c, s] = [Math.cos(a) * k, Math.sin(a) * k]
          return [-1, 1].map((l) => ({ x1: c * 0.9 - s * l * 0.13, y1: s * 0.9 + c * l * 0.13, x2: c * 1.82 - s * l * 0.06, y2: s * 1.82 + c * l * 0.06 }))
        }),
        ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]): Traco => ({ x1: x * 0.64 * k, y1: y * 0.64 * k, x2: x * 1.8 * k, y2: y * 1.8 * k })),
      ]
    }
    case 'relogioEmblema': {
      // O arco, o mostrador com os ponteiros em dez e dez, as duas pilastras, a soleira e o chão.
      const u = Math.min(largura / 6, altura / 5)
      const volta = Array.from({ length: 9 }, (_, i): readonly [number, number] => [-Math.cos((i * Math.PI) / 8) * 2.3 * u, -Math.sin((i * Math.PI) / 8) * 2.3 * u])
      const arco = volta.slice(1).map(([x2, y2], i) => ({ x1: volta[i][0], y1: volta[i][1], x2, y2 }))
      return [
        ...arco, ...aro(2.8 * u, 2.8 * u),
        { x1: 0, y1: 0, x2: -0.63 * u, y2: -0.44 * u }, { x1: 0, y1: 0, x2: 0.93 * u, y2: -0.54 * u },
        ...quadro(-2.9 * u, 0, -1.9 * u, hh), ...quadro(1.9 * u, 0, 2.9 * u, hh),
        linha(-1.9 * u, 1.7 * u, 1.9 * u), linha(-hw, hh, hw),
      ]
    }
    case 'sobradoDeArdosia': {
      // As três águas do telhado, as duas mansardas, o beiral e as quatro janelas.
      const cume = -hh + altura * 0.1
      const ombro = hh - altura * 0.774
      const beiral = hh - altura * 0.3
      const [ca, cb] = [-hw + largura * 0.22, hw - largura * 0.194]
      const mansardas = [-0.244, 0.084].flatMap((u) => quadro(largura * (u - 0.057), -hh + altura * 0.43, largura * (u + 0.057), -hh + altura * 0.616))
      const janelas = [-0.325, -0.112, 0.102, 0.315].flatMap((u) => quadro(largura * (u - 0.04), hh - altura * 0.208, largura * (u + 0.04), hh - altura * 0.052))
      return [
        linha(ca, cume, cb), linha(-hw, beiral, hw), linha(-hw, hh, hw),
        { x1: ca, y1: cume, x2: -hw, y2: ombro }, { x1: cb, y1: cume, x2: hw, y2: ombro },
        { x1: ca, y1: cume, x2: -hw, y2: beiral }, { x1: cb, y1: cume, x2: hw, y2: beiral },
        { x1: -hw, y1: ombro, x2: -hw, y2: hh }, { x1: hw, y1: ombro, x2: hw, y2: hh },
        ...mansardas, ...janelas,
      ]
    }
    case 'tanqueDeVidro': {
      // A sapata, o vidro e a tampa, três círculos do tamanho do menor lado.
      const m = Math.min(largura, altura)
      return [...aro(m * 0.94, m * 0.94), ...aro(m * 0.73, m * 0.73), ...aro(m * 0.65, m * 0.65)]
    }
    // Os móveis de imagem (20/12/2026): o glifo só aparece enquanto o PNG chega, ou no desenho de linhas.
    case 'prateleiraDeGarrafas':
      // A beira da parede (em cima) e a frente.
      return [linha(-hw, -hh * 0.4, hw), linha(-hw * 0.9, hh * 0.5, hw * 0.9)]
    case 'bancoDeEncosto':
      // O espaldar (em cima) e os dois braços.
      return [linha(-hw, -hh * 0.4, hw), { x1: -hw * 0.85, y1: -hh * 0.4, x2: -hw * 0.85, y2: hh * 0.8 }, { x1: hw * 0.85, y1: -hh * 0.4, x2: hw * 0.85, y2: hh * 0.8 }]
    case 'barrilNoCavalete':
      // O barril deitado: as duas aduelas da ponta.
      return [{ x1: -hw * 0.6, y1: -hh * 0.8, x2: -hw * 0.6, y2: hh * 0.8 }, { x1: hw * 0.6, y1: -hh * 0.8, x2: hw * 0.6, y2: hh * 0.8 }]
    case 'lareiraDeCoifa':
      // A boca: a soleira e as duas ombreiras.
      return [linha(-hw * 0.5, hh * 0.6, hw * 0.5), { x1: -hw * 0.5, y1: -hh * 0.5, x2: -hw * 0.5, y2: hh * 0.6 }, { x1: hw * 0.5, y1: -hh * 0.5, x2: hw * 0.5, y2: hh * 0.6 }]
    case 'lareiraCentral':
      // A borda de pedra e o fogo no meio.
      return [...aro(largura * 0.9, altura * 0.9), ...aro(largura * 0.45, altura * 0.45)]
    case 'mesaRedondaDeSeis':
      // O tampo, com as cadeiras em volta.
      return aro(largura * 0.6, altura * 0.6)
    default: // Os da arte nova trazem os riscos na ficha; os móveis de imagem das 8 salas (`doMovelDeImagem/`), o aro (redondo) ou a beira de cima e a frente.
      if (ehMovelDaArteNova(tipo)) return tracosDosRiscos(MOVEIS_DA_ARTE_NOVA[tipo].riscos, largura, altura)
      return FICHAS_DAS_PECAS_NOVAS[tipo].redonda ? aro(largura * 0.8, altura * 0.8) : [linha(-hw, -hh * 0.4, hw), linha(-hw * 0.9, hh * 0.5, hw * 0.9)]
  }
}

/** Glifo de lado da barraca (a beira do toldo e o tampo do balcão) e da carroça (a roda). */
function tracosDaVistaDeLado(tipo: PecaNovaComVista, largura: number, altura: number): Traco[] {
  const hw = largura / 2
  const hh = altura / 2
  if (tipo === 'barraca') return [linha(-hw, -hh + altura * 0.4, hw), linha(-hw * 0.9, hh - altura * 0.3, hw * 0.9)]
  // A roda cabe na caixa em qualquer proporção: o diâmetro é o menor entre 62% da altura e 60% da largura.
  const roda = Math.min(altura * 0.62, largura * 0.6)
  return aro(roda, roda, hw * 0.12, hh - roda / 2)
}

/**
 * O traço cortado na caixa do objeto, [-mx, mx] x [-my, my] (Liang-Barsky);
 * `null` = todo fora. As pontas cortadas são presas na beira: a conta deixa
 * um resto de vírgula flutuante além dela.
 */
function cortarNaCaixa(t: Traco, mx: number, my: number): Traco | null {
  const dx = t.x2 - t.x1
  const dy = t.y2 - t.y1
  let entra = 0
  let sai = 1
  // (p, q) das beiras esquerda, direita, de cima e de baixo.
  const beiras: ReadonlyArray<readonly [number, number]> = [
    [-dx, t.x1 + mx],
    [dx, mx - t.x1],
    [-dy, t.y1 + my],
    [dy, my - t.y1],
  ]
  for (const [p, q] of beiras) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const r = q / p
    if (p < 0) entra = Math.max(entra, r)
    else sai = Math.min(sai, r)
    if (entra > sai) return null
  }
  if (entra === 0 && sai === 1) return t
  if (entra === sai) return null
  const prender = (v: number, m: number) => Math.max(-m, Math.min(m, v))
  return {
    x1: prender(t.x1 + entra * dx, mx),
    y1: prender(t.y1 + entra * dy, my),
    x2: prender(t.x1 + sai * dx, mx),
    y2: prender(t.y1 + sai * dy, my),
  }
}

export function tracosDaPecaNova(tipo: PecaNova, largura: number, altura: number, deLado: boolean, variante = 0): Traco[] {
  if (deLado && (tipo === 'barraca' || tipo === 'carroca')) return tracosDaVistaDeLado(tipo, largura, altura)
  // O glifo nunca vaza da silhueta: peça pensada para outra proporção (a prancha comprida esticada em pé) ou com um
  // traço um tico além da caixa (o tacho de óleo, 3%) tem o traço cortado na beira do objeto (14/11/2026).
  const tracos: Traco[] = []
  for (const t of tracosDeFrente(tipo, largura, altura, variante)) {
    const cortado = cortarNaCaixa(t, largura / 2, altura / 2)
    if (cortado !== null) tracos.push(cortado)
  }
  return tracos
}

/** Contorno de lado (barraca e carroça): o retângulo do objeto, no sentido horário a partir do canto de cima à esquerda. */
export function contornoDaPecaNovaDeLado(largura: number, altura: number): { x: number; y: number }[] {
  const hw = largura / 2
  const hh = altura / 2
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ]
}
