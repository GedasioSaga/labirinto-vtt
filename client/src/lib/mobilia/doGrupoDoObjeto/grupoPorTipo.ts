/**
 * O GRUPO DE CADA TIPO (`GRUPO_DO_OBJETO`) e o catálogo arrumado em grupos (`partesDoObjeto`).
 * Saiu de `lib/mobilia/gruposDoObjeto.ts` sem mudar comportamento (etapa 1 da parte 3 da Cidade viva, 17/12/2026).
 *
 * AS CATEGORIAS DE 18/12/2026 (etapa 2): 158 linhas trocaram de grupo pela tabela da PARTE-3 (`grupos.ts`), e nenhum
 * tipo mudou. Os comentários de bloco abaixo contam a história de cada leva com o nome do grupo daquele dia ("Sala e
 * quarto", "Cidade e vila"...); o grupo de hoje é o valor da linha. A ordem das linhas continua sendo a ordem dentro
 * do grupo novo. `categorias.test.ts` prende que os tipos do Objeto são os mesmos de antes e que só o grupo mudou.
 */
import { GRUPO_DA_CONSTRUCAO } from '../construcoes'
import { porMovelDaArteNova } from '../doMovelDaArteNova/porMovel'
import { porMovelDasSalas } from '../doMovelDeImagem/todos'
import type { TipoMobilia } from '../tipos'
import { GRUPO_PADRAO, GRUPOS_DE_OBJETO, type IdDoGrupoDeObjeto } from './grupos'

/**
 * O grupo de cada objeto. O banheiro morava com a cozinha ("Banheiro" sozinho
 * teria só a privada) até chegar o banheiro moderno (15/11/2026): com as 12
 * peças novas ele ganhou grupo próprio, e a privada, a banheira, a tina de
 * madeira e o lavatório com jarro foram junto. O balde de água fica na oficina,
 * com a fornalha e a bigorna (a água da têmpera), como já estava no menu.
 */
export const GRUPO_DO_OBJETO: Readonly<Partial<Record<TipoMobilia, IdDoGrupoDeObjeto>>> = {
  // Sala e quarto: as mesas, os assentos, a cama, os tapetes e a lareira; a estante e o guarda-roupa (11/11/2026);
  // e o lote 4 dos objetos novos (11/11/2026), da escrivaninha ao candelabro de chão.
  mesa: 'mesasEAssentos',
  cadeira: 'mesasEAssentos',
  mesaQuadrada: 'mesasEAssentos',
  mesaRedonda: 'mesasEAssentos',
  sofa: 'mesasEAssentos',
  poltrona: 'mesasEAssentos',
  catre: 'quarto',
  aparador: 'sala',
  tapete: 'enfeites',
  tapeteLongo: 'enfeites',
  lareira: 'sala',
  estanteDeLivros: 'sala',
  guardaRoupa: 'quarto',
  escrivaninha: 'sala',
  criadoMudo: 'quarto',
  camaDeCasal: 'quarto',
  berco: 'quarto',
  banqueta: 'mesasEAssentos',
  biombo: 'sala',
  piano: 'sala',
  candelabroDeChao: 'enfeites',
  // Cozinha; o caldeirão e o forno de pão (11/11/2026); e a cozinha do lote 5 dos objetos novos (11/11/2026), da
  // prateleira de potes ao gancho com carne pendurada.
  armario: 'cozinha',
  balcao: 'cozinha',
  fogao: 'cozinha',
  geladeira: 'cozinha',
  pia: 'cozinha',
  pratos: 'cozinha',
  caldeirao: 'cozinha',
  fornoDePao: 'cozinha',
  prateleiraDePotes: 'cozinha',
  mesaDeCorte: 'cozinha',
  ganchoComCarne: 'cozinha',
  // Banheiro (15/11/2026), arrumado pelo uso, cada peça antiga com a moderna dela: o canto do vaso (a privada, o vaso
  // moderno, o bidê e o suporte de papel), o banho (a banheira, a banheira moderna, a tina de madeira, o box, o tapete
  // e o toalheiro), a pia (o lavatório com jarro e o gabinete) e o que se guarda (o armário, a prateleira de frascos, o
  // cesto de roupa e a lixeira).
  privada: 'banheiro',
  vasoSanitarioModerno: 'banheiro',
  bide: 'banheiro',
  portaPapel: 'banheiro',
  banheira: 'banheiro',
  banheiraModerna: 'banheiro',
  tinaDeMadeira: 'banheiro',
  boxDeChuveiro: 'banheiro',
  tapeteDeBanheiro: 'banheiro',
  toalheiro: 'banheiro',
  lavatorioComJarro: 'banheiro',
  gabineteDeBanheiro: 'banheiro',
  armarioDeBanheiro: 'banheiro',
  prateleiraDeFrascos: 'banheiro',
  cestoDeRoupa: 'banheiro',
  lixeiraDePedal: 'banheiro',
  // Armazenagem; e o lote 6 dos objetos novos (11/11/2026), da pilha de caixas ao cofre.
  barril: 'armazenagem',
  caixa: 'armazenagem',
  bau: 'armazenagem',
  sacosDeGrao: 'armazenagem',
  prateleiraDeDeposito: 'armazenagem',
  pilhaDeCaixas: 'armazenagem',
  barrisDeitados: 'armazenagem',
  tonelDeAdega: 'armazenagem',
  anforasDeBarro: 'armazenagem',
  cestoDeVime: 'armazenagem',
  cofre: 'armazenagem',
  // Rua e jardim (no cantinho da barra, o atalho da árvore fecha esta parte); o lote 7 dos objetos novos
  // (11/11/2026), do varal de roupa à placa de loja pendurada. As construções que moravam aqui (o arco do
  // portão, o poço, o chafariz, a estátua, a antena, a tenda e as duas torres) foram para a ferramenta
  // Construção em 12/11/2026 (`construcoes.ts`, no fim deste mapa).
  cerca: 'ruaEJardim',
  sebe: 'ruaEJardim',
  jardineira: 'ruaEJardim',
  vaso: 'ruaEJardim',
  placaDeSeta: 'ruaECalcada',
  lampiao: 'ruaECalcada',
  fogueira: 'ruaEJardim',
  fogo: 'ruaEJardim',
  muroDeFogo: 'ruaEJardim',
  ponte: 'ruaEJardim',
  bancoDePraca: 'ruaECalcada',
  pedrasERochas: 'ruaEJardim',
  varalDeRoupa: 'ruaEJardim',
  horta: 'ruaEJardim',
  canteiroDeFlores: 'ruaEJardim',
  muroBaixoDePedra: 'ruaEJardim',
  tocoDeArvore: 'ruaEJardim',
  carrinhoDeMao: 'ruaEJardim',
  placaDeLoja: 'ruaECalcada',
  // Cemitério; e o lote 8 dos objetos novos (11/11/2026), da cruz de madeira à árvore seca. O mausoléu e o anjo
  // de pedra são construções desde 12/11/2026.
  lapide: 'cemiterio',
  cova: 'cemiterio',
  caixao: 'cemiterio',
  caixaoAberto: 'cemiterio',
  cruzDeMadeira: 'cemiterio',
  cercaDeFerro: 'cemiterio',
  paCravada: 'cemiterio',
  velasEOferendas: 'cemiterio',
  arvoreSeca: 'cemiterio',
  // Feira; a banca de frutas e o toldo listrado (11/11/2026); e o lote 9 dos objetos novos (11/11/2026), da
  // balança de mercador ao barril de peixe. A barraca e a tenda de adivinha são construções desde 12/11/2026.
  carroca: 'veiculos',
  quadroDeAvisos: 'feira',
  cataVentoBrinquedo: 'feira',
  bancaDeFrutas: 'feira',
  toldoListrado: 'feira',
  balancaDeMercador: 'feira',
  gaiolaComAves: 'feira',
  rolosDeTecido: 'feira',
  palcoDeBardo: 'feira',
  barrilDePeixe: 'feira',
  // Oficina; a bancada de ferramentas, a pedra de amolar e o suporte de armas (11/11/2026); e o lote 10 dos
  // objetos novos (11/11/2026), do fole à serra.
  fornalha: 'oficina',
  bigorna: 'oficina',
  balde: 'oficina',
  bancadaDeFerramentas: 'oficina',
  pedraDeAmolar: 'oficina',
  suporteDeArmas: 'oficina',
  fole: 'oficina',
  manequimComArmadura: 'oficina',
  pilhaDeLingotes: 'oficina',
  serra: 'oficina',
  // Fazenda; o espantalho e o cocho (11/11/2026); e o lote 10 dos objetos novos (11/11/2026), do galinheiro à
  // plantação em fileiras. O cata-vento, o moinho e o galinheiro são construções desde 12/11/2026.
  troncos: 'fazenda',
  feno: 'fazenda',
  espantalho: 'fazenda',
  cocho: 'fazenda',
  colmeia: 'fazenda',
  arado: 'fazenda',
  tocoComMachado: 'fazenda',
  plantacaoEmFileiras: 'fazenda',
  // Destroços e sucata (10/11/2026): a madeira quebrada e as três sucatas de metal; os escombros de pedra e os ossos (11/11/2026);
  // o lote 11 dos objetos novos (11/11/2026), da carroça quebrada à armadura enferrujada; a armadura despedaçada
  // do lote 15 (11/11/2026); e o crânio do lote 17 (12/11/2026), junto dos ossos.
  destrocosDeMadeira: 'destrocosESucata',
  sucataChapas: 'destrocosESucata',
  sucataEngrenagens: 'destrocosESucata',
  sucataTambores: 'destrocosESucata',
  escombrosDePedra: 'destrocosESucata',
  ossos: 'destrocosESucata',
  carrocaQuebrada: 'destrocosESucata',
  barrilQuebrado: 'destrocosESucata',
  caixaQuebrada: 'destrocosESucata',
  vigaCaida: 'destrocosESucata',
  armaduraEnferrujada: 'destrocosESucata',
  armaduraDespedacada: 'destrocosESucata',
  cranio: 'destrocosESucata',
  // Esporte e lazer (10/11/2026); o boneco de treino e o alvo de arco e flecha (11/11/2026); e o lote 11 dos
  // objetos novos (11/11/2026), da mesa de jogo à mesa de sinuca.
  campinho: 'esporteELazer',
  bonecoDeTreino: 'esporteELazer',
  alvoDeArcoEFlecha: 'esporteELazer',
  mesaDeJogo: 'esporteELazer',
  ringueDeLuta: 'esporteELazer',
  balanco: 'esporteELazer',
  mesaDeSinuca: 'esporteELazer',
  // Porto e navio (11/11/2026): o canhão e o lote 12 dos objetos novos (11/11/2026), da âncora ao caixote de peixe.
  canhao: 'portoENavio',
  ancora: 'portoENavio',
  cordasEnroladas: 'portoENavio',
  timao: 'portoENavio',
  bote: 'portoENavio',
  redeDePesca: 'portoENavio',
  pier: 'portoENavio',
  caixoteDePeixe: 'portoENavio',
  // Templo e masmorra (11/11/2026): o pilar e o altar; a armadura de pé do lote 15 (11/11/2026); os do lote 13
  // e do lote 16 dos objetos novos (11/11/2026), do braseiro aos três blocos de inscrições; e, do lote 17
  // (12/11/2026), a teia de aranha e as tochas de parede e de pé. O pilar e os três blocos de inscrições são
  // construções desde 12/11/2026.
  altar: 'temploEMasmorra',
  armadura: 'masmorraEArmadilha',
  braseiro: 'temploEMasmorra',
  celaComGrade: 'prisaoECela',
  corrente: 'prisaoECela',
  armadilhaDeEspinhos: 'masmorraEArmadilha',
  circuloMagico: 'magiaEAlquimia',
  teiaDeAranha: 'masmorraEArmadilha',
  tochaDeParede: 'masmorraEArmadilha',
  tochaDePe: 'masmorraEArmadilha',
  // Sala de tortura (11/11/2026): o lote 14 dos objetos novos, do potro de tortura ao sangue no chão.
  potroDeTortura: 'salaDeTortura',
  damaDeFerro: 'salaDeTortura',
  troncoDePrisioneiro: 'salaDeTortura',
  gaiolaSuspensa: 'salaDeTortura',
  cadeiraDeInterrogatorio: 'salaDeTortura',
  mesaDeInstrumentos: 'salaDeTortura',
  sangueNoChao: 'salaDeTortura',
  // Magia e alquimia (11/11/2026): os três últimos do lote 13 dos objetos novos, da estante de poções ao pedestal
  // com livro aberto. O círculo mágico ficou em Templo e masmorra, com o altar e o braseiro.
  estanteDePocoes: 'magiaEAlquimia',
  bolaDeCristal: 'magiaEAlquimia',
  pedestalComLivro: 'magiaEAlquimia',
  // Tesouro (12/11/2026): os oito do lote 17 dos objetos novos, cada um sozinho e o monte dele, da barra de ouro
  // ao monte de joias. A busca da ficha acha os oito por "tesouro" (o título do grupo).
  barraDeOuro: 'tesouro',
  monteDeOuro: 'tesouro',
  moedaDeOuro: 'tesouro',
  monteDeMoedasDeOuro: 'tesouro',
  diamante: 'tesouro',
  monteDeDiamantes: 'tesouro',
  joia: 'tesouro',
  monteDeJoias: 'tesouro',
  // Castelo (14/11/2026): o lote L01, do trono à panóplia, e o L02, da mesa de banquete posta às aljavas. A ponte
  // levadiça (item 81) mora em "Cidade e vila", onde a lista do dia a pôs (correção da auditoria de 14/11/2026).
  tronoReal: 'castelo',
  camaDeDossel: 'castelo',
  estandarteDePe: 'castelo',
  tapecariaDeParede: 'castelo',
  lustreDeVelas: 'castelo',
  panoplia: 'castelo',
  mesaDeBanquete: 'castelo',
  bancosDeCapela: 'castelo',
  mesaDeGuerra: 'castelo',
  poleiroDeFalcao: 'castelo',
  aljavasEFlechas: 'castelo',
  // A estátua de cavalo (21/11/2026), com e sem o pedestal: enfeite de salão, como a armadura de pé.
  estatuaDeCavalo: 'castelo',
  estatuaDeCavaloSemPedestal: 'castelo',
  // Cerco e defesa (14/11/2026): o lote L03, da catapulta à escada de cerco, e a primeira metade do L04, do cavalo
  // de frisa ao tacho de óleo quente. O canhão continua no porto e navio.
  catapulta: 'cercoEDefesa',
  balista: 'cercoEDefesa',
  arieteComTeto: 'cercoEDefesa',
  escadaDeCerco: 'cercoEDefesa',
  cavaloDeFrisa: 'cercoEDefesa',
  pilhaDeBalasDeCanhao: 'cercoEDefesa',
  tachoDeOleoQuente: 'cercoEDefesa',
  // Base militar (14/11/2026): a segunda metade do L04, dos sacos de areia ao ouriço antitanque, o L05, do arame
  // farpado ao rádio de campanha, e o L06, do holofote ao mastro com bandeira. O mastro serve também o castelo e a
  // cidade, mas cada tipo cai num grupo só: fica aqui, onde a lista do dia o pôs.
  sacosDeAreia: 'baseMilitar',
  caixasDeMunicao: 'baseMilitar',
  ouricoAntitanque: 'baseMilitar',
  arameFarpado: 'baseMilitar',
  barreiraDeConcreto: 'baseMilitar',
  cancelaListrada: 'baseMilitar',
  beliche: 'baseMilitar',
  armarioDeFerro: 'baseMilitar',
  radioDeCampanha: 'baseMilitar',
  holofote: 'baseMilitar',
  redeDeCamuflagem: 'baseMilitar',
  metralhadoraNoTripe: 'baseMilitar',
  paletesDeMadeira: 'baseMilitar',
  gerador: 'baseMilitar',
  mastroComBandeira: 'baseMilitar',
  // Mar e piratas (14/11/2026): o lote L07, do caracol-telefone à laranjeira em canteiro, e o L08, do prato de carne no
  // osso à lanterna de pedra japonesa. A âncora, o canhão e o timão continuam no porto e navio.
  caracolTelefone: 'marEPiratas',
  caracolTelefoneCamera: 'marEPiratas',
  caracolTelefoneDourado: 'marEPiratas',
  cartazDeProcurado: 'marEPiratas',
  frutaDeEspirais: 'marEPiratas',
  bandeiraPirata: 'marEPiratas',
  mesaDeNavegacao: 'marEPiratas',
  laranjeiraEmCanteiro: 'marEPiratas',
  pratoDeCarne: 'marEPiratas',
  pranchaDoNavio: 'marEPiratas',
  esqueletoDePeixe: 'marEPiratas',
  navioNaGarrafa: 'marEPiratas',
  conchaMagica: 'marEPiratas',
  lanternaDePedra: 'marEPiratas',
  // Taverna e festa (14/11/2026): o lote L09, do balcão de taverna ao mastro de fitas, e o L10, da caixa de fogos aos
  // tambores. O balcão comum, a mesa de jogo, o varal de roupa, a barraca de feira e o braseiro, os parentes, ficam onde
  // estavam.
  balcaoDeTaverna: 'tavernaEFesta',
  alvoDeDardos: 'tavernaEFesta',
  mesaDeQuedaDeBraco: 'tavernaEFesta',
  varalDeBandeirinhas: 'tavernaEFesta',
  varalDeLanternas: 'tavernaEFesta',
  mastroDeFitas: 'tavernaEFesta',
  caixaDeFogosDeArtificio: 'tavernaEFesta',
  barracaDeJogosDaFeira: 'tavernaEFesta',
  barracaDeEspetinho: 'tavernaEFesta',
  churrasqueira: 'tavernaEFesta',
  harpa: 'tavernaEFesta',
  tambores: 'tavernaEFesta',
  // Os móveis de imagem da taverna, lote 1 (20/12/2026, `lib/mobilia/moveisDeImagem.ts`).
  prateleiraDeGarrafas: 'tavernaEFesta',
  bancoDeEncosto: 'tavernaEFesta',
  barrilNoCavalete: 'tavernaEFesta',
  lareiraDeCoifa: 'tavernaEFesta',
  lareiraCentral: 'tavernaEFesta',
  mesaRedondaDeSeis: 'tavernaEFesta',
  // Descanso e brincadeira (14/11/2026): o lote L11, da rede de dormir à gangorra, o L12, do escorregador ao pebolim, e
  // a arquibancada de torneio e a liça de justa, do L13. O balanço, a mesa de jogo, o ringue, a mesa de sinuca e a tina
  // de madeira, os parentes, continuam onde estavam.
  redeDeDormir: 'esporteELazer',
  guardaSolComEspreguicadeira: 'esporteELazer',
  toalhaDePiquenique: 'esporteELazer',
  xadrezDeJardim: 'esporteELazer',
  bolicheDeGrama: 'esporteELazer',
  gangorra: 'esporteELazer',
  escorregador: 'esporteELazer',
  aquario: 'esporteELazer',
  ofuro: 'esporteELazer',
  telescopio: 'esporteELazer',
  globoTerrestre: 'esporteELazer',
  pebolim: 'esporteELazer',
  arquibancadaDeTorneio: 'esporteELazer',
  licaDeJusta: 'esporteELazer',
  // Cidade e vila (14/11/2026): o resto do L13, do poste de amarrar cavalos ao sino no suporte, o L14, do tear à
  // liteira, e a ponte levadiça do L02 no fim (item 81, o último do grupo na lista do dia).
  posteDeAmarrarCavalos: 'ruaECalcada',
  bueiro: 'esgotoECanal',
  relogioDeSol: 'ruaECalcada',
  sinoNoSuporte: 'ruaECalcada',
  tearDePedal: 'fazenda',
  rocaDeFiar: 'fazenda',
  lagarDeUva: 'fazenda',
  moDePedra: 'fazenda',
  liteira: 'veiculos',
  ponteLevadica: 'castelo',
  // AS REFERÊNCIAS (16/11/2026), num bloco só, cada peça no grupo onde o mestre a procuraria (no fim do grupo dela).
  // Lote L1: o grupo novo, arrumado pelo uso: o corpo (a mesa de autópsia, a maca, a câmara frigorífica), o que
  // corta e ferve (a bandeja de instrumentos, o esterilizador, as panelas e bacias), a bancada (a mesa de
  // laboratório, a luminária) e a escrivaninha do legista (a cadeira giratória, a máquina de escrever).
  mesaDeAutopsia: 'necroterioELaboratorio',
  macaComLencol: 'necroterioELaboratorio',
  camaraFrigorifica: 'necroterioELaboratorio',
  bandejaDeInstrumentos: 'necroterioELaboratorio',
  esterilizador: 'necroterioELaboratorio',
  panelasEBacias: 'necroterioELaboratorio',
  mesaDeLaboratorio: 'periciaELaboratorio',
  luminariaArticulada: 'periciaELaboratorio',
  cadeiraGiratoria: 'escritorioEDelegacia',
  maquinaDeEscrever: 'escritorioEDelegacia',
  // Lote L2. A cadeira de espaldar alto e o centro de mesa na sala, com as mesas e a cadeira; a prateleira de toalhas
  // no banheiro; o túmulo e a lápide torta no cemitério, com a lápide; a coluna quebrada, o altar redondo, a laje de
  // sacrifício e o alçapão no templo e masmorra, com o pilar, o altar e a cela; o deck na rua e jardim; o elevador e o
  // carro na cidade e vila (o prédio e a rua).
  cadeiraDeEspaldarAlto: 'mesasEAssentos',
  centroDeMesa: 'mesasEAssentos',
  prateleiraDeToalhas: 'banheiro',
  tumuloDePedra: 'cemiterio',
  lapideTorta: 'cemiterio',
  colunaQuebrada: 'temploEMasmorra',
  altarRedondo: 'temploEMasmorra',
  lajeDeSacrificio: 'temploEMasmorra',
  alcapao: 'masmorraEArmadilha',
  deckDeMadeira: 'ruaEJardim',
  elevadorAntigo: 'ruaECalcada',
  carroAntigo: 'veiculos',
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md). Os objetos; as construções vêm de `construcoes.ts`.
  cadeiraDeFerro: 'prisaoECela',
  mesaDeFerro: 'prisaoECela',
  catreDeFerro: 'prisaoECela',
  esteiraDePalha: 'prisaoECela',
  baldeDeDejetos: 'prisaoECela',
  grilhoesDeParede: 'prisaoECela',
  bolaDeFerroComCorrente: 'prisaoECela',
  latrinaDeCela: 'prisaoECela',
  bancoDePedra: 'prisaoECela',
  mesaDoCarcereiro: 'prisaoECela',
  quadroDeChaves: 'prisaoECela',
  jaulaDeChao: 'prisaoECela',
  raloDeMasmorra: 'salaDeTortura',
  bauDeFerro: 'prisaoECela',
  tabuaDePregos: 'salaDeTortura',
  cepoDoCarrasco: 'salaDeTortura',
  posteDeAcoite: 'salaDeTortura',
  gradeDeCorredor: 'prisaoECela',
  corpoAmortalhado: 'masmorraEArmadilha',
  pranchaDeTortura: 'salaDeTortura',
  braseiroComFerros: 'salaDeTortura',
  rodaDeTortura: 'salaDeTortura',
  guilhotina: 'salaDeTortura',
  pertencesConfiscados: 'prisaoECela',
  guinchoDeCorrente: 'salaDeTortura',
  pilarComBraseiro: 'temploEMasmorra',
  lanternaGradeada: 'masmorraEArmadilha',
  globoDeLuzRubra: 'magiaEAlquimia',
  seloDeOrbitas: 'magiaEAlquimia',
  sarcofagoEntreaberto: 'cemiterio',
  sarcofagoDeBronze: 'cemiterio',
  caixaoDeFerro: 'cemiterio',
  lajeTumular: 'cemiterio',
  nichoFunerario: 'cemiterio',
  colunaLisa: 'temploEMasmorra',
  pilastraQuadrada: 'temploEMasmorra',
  urnaFuneraria: 'cemiterio',
  sarcofagoDeCristais: 'cemiterio',
  relicarioDeCristal: 'cemiterio',
  lajeTumularAcesa: 'cemiterio',
  pedestalComCristal: 'magiaEAlquimia',
  arandelaDeCristal: 'magiaEAlquimia',
  braseiroDeChamaFria: 'magiaEAlquimia',
  ossario: 'cemiterio',
  seloDeCristal: 'magiaEAlquimia',
  muroEmRuina: 'temploEMasmorra',
  pedestalEntalhado: 'temploEMasmorra',
  colunaComGlifos: 'temploEMasmorra',
  estelaMaia: 'temploEMasmorra',
  cabecaColossal: 'temploEMasmorra',
  idoloDourado: 'temploEMasmorra',
  catreDesarrumado: 'quarto',
  camaDeCaixotes: 'quarto',
  mesaDeCaixote: 'mesasEAssentos',
  cadeiraRemendada: 'mesasEAssentos',
  bancoCorrido: 'tavernaEFesta',
  cortinaDePassagem: 'enfeites',
  trouxaDeRoupa: 'armazenagem',
  vasoComPiaDeAco: 'banheiro',
  mesinhaDeCela: 'prisaoECela',
  mesaDePatio: 'ruaEJardim',
  chuveiroColetivo: 'banheiro',
  armarioDeVestiario: 'esporteELazer',
  cadeiraDePlastico: 'mesasEAssentos',
  maquinaDeLavar: 'banheiro',
  leitoHospitalar: 'necroterioELaboratorio',
  mesaComComputador: 'escritorioEDelegacia',
  cercaDeAlambrado: 'ruaEJardim',
  balaustradaDeCamarote: 'esporteELazer',
  pocoDeSangue: 'salaDeTortura',
  velaNoPires: 'enfeites',
  salamandra: 'cozinha',
  monteDeEntulho: 'destrocosESucata',
  camaDeTrapos: 'quarto',
  // O plano de arte por tema de 28/11/2026: as armadilhas e a prisão na masmorra, a peça de xadrez no castelo.
  placaDePressao: 'masmorraEArmadilha',
  escadaDeMao: 'masmorraEArmadilha',
  correntePendurada: 'masmorraEArmadilha',
  portaoDeJaula: 'prisaoECela',
  laminaPendular: 'masmorraEArmadilha',
  pecaDeXadrez: 'castelo',
  // A onda 2 (28/11/2026): a mina, que morava na Oficina e ganhou o grupo dela em 29/12/2026; o esgoto e a fonte de parede na
  // Cidade e vila, junto do bueiro.
  carrinhoDeMina: 'mina',
  trilhoDeMina: 'mina',
  escoraDeMina: 'mina',
  pilhaDeMinerio: 'mina',
  cano: 'esgotoECanal',
  saidaDeEsgoto: 'esgotoECanal',
  comporta: 'esgotoECanal',
  // O esgoto (08/12/2026, só cenário): logo depois da comporta, junto do cano e da saída de esgoto, para o mestre montar
  // o esgoto inteiro sem trocar de grupo. Decisão do Claude: os fungos podiam ir ao Templo e masmorra, mas o pedido foi
  // o esgoto.
  fungosPequenos: 'esgotoECanal',
  fungosMedios: 'esgotoECanal',
  fungosGrandes: 'esgotoECanal',
  degrausParaOCanal: 'esgotoECanal',
  cisterna: 'esgotoECanal',
  fonteDeParede: 'ruaECalcada',
  // A onda 3 (28/11/2026). L07: a roda e a casinha de cachorro no terreiro da Fazenda; o banco de tronco na Rua e
  // jardim, junto do banco de praça.
  rodaDeCarroca: 'fazenda',
  bancoDeTronco: 'ruaEJardim',
  casinhaDeCachorro: 'fazenda',
  // L08: o boneco de neve na brincadeira; o trenó de carga na Feira, junto da carroça (o iglu é construção).
  bonecoDeNeve: 'esporteELazer',
  treno: 'veiculos',
  // L09: o portal na Magia e alquimia; o respiradouro, a estaca e o pilar de ossos no Templo e masmorra (a lava e o inferno).
  portalMagico: 'magiaEAlquimia',
  respiradouroVulcanico: 'masmorraEArmadilha',
  estacaComCranio: 'masmorraEArmadilha',
  pilarDeOssos: 'masmorraEArmadilha',
  // L10: os mecanismos na Oficina; o relógio de pé na Sala e quarto; a esfera armilar na Magia e alquimia (o estudo
  // dos astros, junto da bola de cristal).
  engrenagem: 'canosEEngrenagens',
  relogioDePe: 'enfeites',
  caldeiraAVapor: 'fabricaEUsina',
  automato: 'oficina',
  mostradorDeRelogio: 'canosEEngrenagens',
  esferaArmilar: 'magiaEAlquimia',
  painelDeValvulas: 'canosEEngrenagens',
  // L11: a cidade moderna inteira em Cidade e vila, junto do carro antigo.
  posteDeLuzModerno: 'ruaECalcada',
  semaforo: 'ruaECalcada',
  hidrante: 'ruaECalcada',
  placaDeTransito: 'ruaECalcada',
  lixeiraDeRua: 'ruaECalcada',
  carroModerno: 'veiculos',
  coneDeTransito: 'ruaECalcada',
  pontoDeOnibus: 'ruaECalcada',
  // L12: a coluna egípcia no Templo e masmorra, junto da coluna quebrada; a banca de especiarias na Feira; a ossada
  // gigante em Destroços e sucata, junto dos Ossos (a esfinge é construção).
  colunaEgipcia: 'temploEMasmorra',
  barracaDeEspeciarias: 'feira',
  ossadaGigante: 'destrocosESucata',
  // A pintura de parede (28/11/2026), na sala com os tapetes.
  pintura: 'enfeites',
  // As alavancas (07/12/2026, só enfeite), as quatro juntas no fim do Templo e masmorra: é onde o mestre monta o enigma
  // de masmorra, perto do alçapão e da placa de pressão. Decisão do Claude; a manivela podia ir à Oficina, mas separada
  // das outras três o mestre não acharia o conjunto.
  alavancaDeParede: 'masmorraEArmadilha',
  alavancaDeChao: 'masmorraEArmadilha',
  painelDeAlavancas: 'masmorraEArmadilha',
  manivelaDeValvula: 'masmorraEArmadilha',
  // A leva de 14/12/2026: a fábrica na Oficina, junto da caldeira a vapor; os canhões de fortaleza, a torreta e o parapeito
  // em Cerco e defesa (o canhão de navio continua no Porto); a escadaria e o prédio em Cidade e vila; a fachada no Templo
  // e a estufa em Rua e jardim (o torreão é construção).
  tubulao: 'canosEEngrenagens',
  tubulaoVertical: 'canosEEngrenagens',
  feixeDeCanos: 'canosEEngrenagens',
  chamineIndustrial: 'fabricaEUsina',
  caldeiraColossal: 'fabricaEUsina',
  tamborQuimico: 'fabricaEUsina',
  vigaTrelicada: 'obra',
  guardaCorpoDeAco: 'fabricaEUsina',
  respiroBlindado: 'canosEEngrenagens',
  guindasteDeTorre: 'obra',
  canhaoColossal: 'cercoEDefesa',
  canhaoColossalDeFrente: 'cercoEDefesa',
  canhaoDeCasamata: 'cercoEDefesa',
  canhaoDeMuralha: 'cercoEDefesa',
  torretaEmDomo: 'cercoEDefesa',
  parapeitoComAmeias: 'cercoEDefesa',
  lanceDeDegraus: 'ruaECalcada',
  frontaoDeTemplo: 'temploEMasmorra',
  predioDeJanelas: 'ruaECalcada',
  estufaDeVidro: 'ruaEJardim',
  // A leva de 15/12/2026: as máquinas na Oficina, os canhões e a cúpula em Cerco e defesa, as bússolas no Porto e navio,
  // o mastro na Base militar, o relógio e o sobrado em Cidade e vila, e o tanque de espécime no Necrotério e laboratório.
  bombaDePistao: 'fabricaEUsina',
  cadinhoDeFundicao: 'fabricaEUsina',
  colunaDeDescarga: 'fabricaEUsina',
  cubaDeComposto: 'fabricaEUsina',
  destiladorIndustrial: 'fabricaEUsina',
  dinamoGigante: 'fabricaEUsina',
  escadaDeMarinheiro: 'fabricaEUsina',
  quadroDeDisjuntores: 'fabricaEUsina',
  rodaDeEmpurrar: 'oficina',
  ventiladorGigante: 'fabricaEUsina',
  canhaoAntiaereo: 'cercoEDefesa',
  canhaoDeJato: 'cercoEDefesa',
  canhaoLongo: 'cercoEDefesa',
  canhaoOrgao: 'cercoEDefesa',
  cupulaBlindada: 'cercoEDefesa',
  morteiroDeCerco: 'cercoEDefesa',
  prateleiraDeCanos: 'cercoEDefesa',
  bussolaDeAmpulheta: 'portoENavio',
  bussolaDeEsfera: 'portoENavio',
  bussolaDePedestal: 'portoENavio',
  estanteDeBussolas: 'portoENavio',
  mesaDeCalibragem: 'portoENavio',
  mastroDeSinais: 'baseMilitar',
  relogioEmblema: 'ruaECalcada',
  sobradoDeArdosia: 'ruaECalcada',
  tanqueDeVidro: 'periciaELaboratorio',
  // A arte nova (22/12/2026, item 16): o grupo vem da ficha dela (`../doMovelDaArteNova/moveis.ts`).
  ...porMovelDaArteNova((m) => m.grupo),
  // Os móveis de imagem das 8 salas, lotes 1 e 2 (20/12/2026): o grupo vem da curadoria (`../doMovelDeImagem/`). Aqui
  // no fim, eles ficam depois das peças de antes em cada grupo, na ordem das salas.
  ...porMovelDasSalas((m) => m.grupo),
  // As construções (19 de 12/11/2026 e 29 de 14/11/2026), nos 9 grupos da ferramenta Construção, na ordem de
  // `construcoes.ts`.
  ...GRUPO_DA_CONSTRUCAO,
}

export function grupoDoObjeto(tipo: TipoMobilia): IdDoGrupoDeObjeto {
  return GRUPO_DO_OBJETO[tipo] ?? GRUPO_PADRAO
}

export interface ParteDoObjeto {
  readonly id: IdDoGrupoDeObjeto
  readonly titulo: string
  readonly tipos: readonly TipoMobilia[]
}

/**
 * As peças que o mestre procura em mais de um lugar: aparecem TAMBÉM neste grupo, na ficha da ferramenta, sem sair do
 * delas (25/12/2026, pedido do dono: a Marinha com a âncora, o timão, as bússolas e os canhões que já existiam). Na ordem
 * em que aparecem, depois das peças do próprio grupo.
 */
const TAMBEM_NO_GRUPO: Readonly<Partial<Record<IdDoGrupoDeObjeto, readonly TipoMobilia[]>>> = {
  marinha: [
    'ancora', 'timao', 'bussolaDePedestal', 'bussolaDeEsfera', 'bussolaDeAmpulheta', 'estanteDeBussolas', 'mesaDeNavegacao', 'mesaDeCalibragem',
    'mastroDeSinais', 'holofote', 'radioDeCampanha', 'canhao', 'canhaoLongo', 'canhaoAntiaereo', 'bote', 'pier', 'cordasEnroladas',
    'torreDeRadio', 'farol', 'guindasteDePorto',
  ],
  // O que já existia no lazer, na feira, na praça e no jardim e um ponto turístico também tem (30/12/2026).
  diversao: [
    'rodaGigante', 'carrossel', 'tendaDeCirco', 'coreto', 'barracaDeJogosDaFeira', 'barracaDeEspetinho', 'palcoDeBardo', 'chafariz', 'arquibancadaDePedra', 'arquibancadaDeTorneio',
    'fossoDeArena', 'varalDeLanternas', 'varalDeBandeirinhas', 'mastroDeFitas', 'caixaDeFogosDeArtificio', 'rodaDaFortuna', 'quiosque', 'quiosqueDePraca', 'pergolaComTrepadeira', 'estatua',
  ],
  // O que um cassino também tem e já existia (26/12/2026).
  cassino: ['mesaDeJogo', 'mesaDeSinuca', 'pebolim', 'cofre', 'banqueta', 'piano', 'sofa', 'poltrona', 'lustreDeVelas'],
  // O que a sala de rádio também tem e já existia no mar, no quartel, no lazer, na delegacia e na fábrica (29/12/2026).
  radioETransmissao: [
    'caracolTelefone', 'radioDeCampanha', 'mesaDeComunicacoes', 'painelComunicador', 'torreDeComunicacoes', 'mastroDeAntena', 'globoTerrestre', 'cadeiraGiratoria',
    'gaveteiroDeArquivo', 'feixeDeCanos', 'torreDeRadio', 'antenaParabolica',
  ],
  // O que a base tem por fora e já existia na sala de rádio, no quartel, no castelo, na costa e na fábrica (30/12/2026).
  baseDeTransmissao: [
    'antenaGiratoria', 'torreDeHastes', 'antenaParabolica', 'torreDeRadio', 'torreDeComunicacoes', 'mastroDeAntena', 'altoFalanteNoPoste', 'bandeiraComprida', 'mastroComBandeira',
    'sacosDeAreia', 'canhaoDeMuralha', 'cancelaListrada', 'barreiraDeConcreto', 'holofoteGiratorio', 'farol', 'guarita', 'feixeDeCanos', 'canoGrosso',
  ],
  // O que a mina e a gruta também têm e já existia na oficina, na masmorra, no jardim e na ruína (29/12/2026).
  mina: ['vagoneteTombado', 'picaretaEPa', 'pedraDesabada', 'escadaDeMao', 'bigorna', 'carrinhoDeMao', 'pilhaDeLingotes', 'bocaDeCaverna', 'mochilaDeCouro'],
  caverna: [
    'bocaDeCaverna', 'pedraDesabada', 'teiaDeAranha', 'teiaEsticada', 'casuloDeTeia', 'ossadaGigante', 'ossos', 'fungosPequenos', 'fungosMedios', 'fungosGrandes',
    'lajeDeSacrificio', 'fogueiraApagada', 'sacoDeDormir', 'mochilaDeCouro', 'ponte', 'passarelaDeTabuas', 'andaimeDeMadeira', 'plataformaDeMadeira', 'tabuasTortas',
  ],
  // O vapor que já existia na fábrica, na oficina, na mina e no esgoto (29/12/2026).
  maquinasAVapor: [
    'caldeiraAVapor', 'caldeiraColossal', 'chamineIndustrial', 'bombaDePistao', 'dinamoGigante', 'painelDeAlavancas', 'automato', 'carrinhoDeMina', 'fole', 'ventiladorGigante',
  ],
  canosEEngrenagens: ['cano'],
  // O que já existia na fábrica, na usina, no quartel e na rua, e o dieselpunk também tem (31/12/2026).
  dieselpunk: [
    'torreDeResfriamento', 'tanqueDeCombustivel', 'siloDeGraos', 'canoGrosso', 'mesaDeComando', 'elevadorDeGrade', 'holofoteDeVigia', 'bunkerDeConcreto', 'barreiraDeConcreto', 'moto', 'estatua',
    'chamineIndustrial', 'gerador', 'geradorDeFora', 'dinamoGigante', 'cadinhoDeFundicao', 'tubulao', 'manivelaDeValvula', 'painelDeValvulas', 'guindasteDeTorre', 'guindasteDePorto', 'conteiner',
    'posteDeFio', 'fioEsticado', 'arameFarpado', 'ouricoAntitanque', 'torretaEmDomo', 'canhaoDeCasamata', 'armarioDeFerro', 'dirigivelDeGuerra',
  ],
  // O que já existia na mina, na rua, no quartel e no céu, e o frostpunk também tem, quase tudo com versão gelada (31/12/2026).
  frostpunk: [
    'pilhaDeMinerio', 'esteiraDeCarga', 'estufaDeVidro', 'treno', 'balaoDeCesto', 'tendaMilitar', 'torreDeVigia', 'lampiao', 'carroBatido', 'estatua', 'arvoreSeca', 'posteDeAltoFalantes',
    'caldeiraDeFornalha', 'caldeiraColossal', 'canoGrosso', 'canosDeParede', 'chamineDeFabrica', 'trilhoDeMina', 'carrinhoDeMina', 'escoraDeMina', 'caixoteNevado', 'bonecoDeNeve',
    'mesaDeComando', 'painelDeValvulas', 'sirene', 'relogioDePonto', 'fogueira',
  ],
  // O que já existia e uma estrutura colossal também usa (31/12/2026).
  megaestruturas: [
    'torreDeResfriamento', 'dinamoGigante', 'turbogerador', 'caldeiraColossal', 'ventiladorGigante', 'comporta', 'holofoteDeVigia', 'torreDeAtracar', 'circuloDePouso', 'elevadorDeGrade', 'ponteRolante',
  ],
  // O que já existia e serve ao vulcão (30/12/2026). A árvore queimada é carimbo, como toda árvore (`lib/naturezaNoCarimbo.ts`).
  vulcao: ['respiradouroVulcanico', 'ponteDeRochas', 'ponteDeCorrente', 'cristaisQueBrilham', 'ossadaGigante', 'fornalha'],
  // Os cabos de atracar e o que a base no céu tem e já existia na fábrica, no porto e na praça (30/12/2026).
  ceu: ['feixeDeCabos', 'cordaEsticada', 'guindasteDeTorre', 'antenaGiratoria', 'farol', 'holofoteGiratorio', 'elevadorDeGrade', 'posteComRelogio'],
  // Os aparelhos que já existiam em outros grupos (28/12/2026).
  eletronicos: ['tvComRack', 'celularNoChao', 'mesaComComputador', 'radioComRetratos', 'radioDeCampanha', 'microOndas', 'ventiladorDePe', 'arCondicionado', 'monitorCardiaco'],
  // O que a loja, a lanchonete e a rua de hoje também têm (28/12/2026).
  lojaEMercado: ['letreiroDeNeon'],
  lanchonete: ['quiosqueDePraca', 'foodTruck', 'geladeiraDePortaDeVidro'],
  ruaECalcada: ['fioEsticado', 'posteDeFio', 'quiosque'],
  // A recepção e o corredor do hospital já existiam na delegacia (28/12/2026).
  necroterioELaboratorio: ['bancoDeEspera', 'balcaoDeAtendimento', 'bebedouro'],
  // O que o canteiro também tem e já existia na rua, no quartel, na masmorra e na ruína (28/12/2026).
  obra: ['coneDeTransito', 'carrinhoDeMao', 'escadaDeMao', 'paletesDeMadeira', 'monteDeEntulho'],
}

/**
 * O catálogo em grupos para a FICHA DA FERRAMENTA: o de `partesDoObjeto`, com as peças de `TAMBEM_NO_GRUPO` repetidas no
 * segundo grupo delas. O resto do programa (a busca, a gente de fundo, o cantinho da barra) segue com um grupo por tipo.
 */
export function partesDaEscolha(catalogo: readonly TipoMobilia[]): ParteDoObjeto[] {
  const noCatalogo = new Set(catalogo)
  const partes = new Map(partesDoObjeto(catalogo).map((parte) => [parte.id, parte]))
  return GRUPOS_DE_OBJETO.flatMap((grupo) => {
    const parte = partes.get(grupo.id)
    const tambem = (TAMBEM_NO_GRUPO[grupo.id] ?? []).filter((tipo) => noCatalogo.has(tipo))
    if (parte === undefined && tambem.length === 0) return []
    return [{ id: grupo.id, titulo: grupo.titulo, tipos: [...(parte?.tipos ?? []), ...tambem] }]
  })
}

/** A ordem das linhas de `GRUPO_DO_OBJETO`, que é a ordem dentro de cada grupo. */
const ORDEM_NO_GRUPO: ReadonlyMap<string, number> = new Map(Object.keys(GRUPO_DO_OBJETO).map((tipo, indice) => [tipo, indice]))

/**
 * O catálogo em grupos, na ordem de `GRUPOS_DE_OBJETO`, só os que têm peça.
 * Cada tipo do catálogo cai em exatamente um grupo; quem não tem linha vai
 * para "Outros", no fim, na ordem do catálogo.
 */
export function partesDoObjeto(catalogo: readonly TipoMobilia[]): ParteDoObjeto[] {
  const porGrupo = new Map<IdDoGrupoDeObjeto, TipoMobilia[]>()
  for (const tipo of catalogo) {
    const grupo = grupoDoObjeto(tipo)
    const lista = porGrupo.get(grupo) ?? []
    lista.push(tipo)
    porGrupo.set(grupo, lista)
  }
  const fimDaLista = ORDEM_NO_GRUPO.size
  const ordem = (tipo: TipoMobilia) => ORDEM_NO_GRUPO.get(tipo) ?? fimDaLista
  return GRUPOS_DE_OBJETO.flatMap((grupo) => {
    const tipos = porGrupo.get(grupo.id)
    if (tipos === undefined) return []
    // `sort` é estável: os sem linha ficam na ordem do catálogo, depois dos com linha.
    return [{ id: grupo.id, titulo: grupo.titulo, tipos: [...tipos].sort((a, b) => ordem(a) - ordem(b)) }]
  })
}
