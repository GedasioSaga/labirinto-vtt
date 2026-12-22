/**
 * A SEGUNDA METADE DA TABELA DOS PERFIS DA 3/4 (`PERFIS` em `tresQuartos.ts`), tirada de lá na Fase 3 da arrumação
 * (11/12/2026) sem mudar nada, na ordem de sempre: do plano de arte por tema de 28/11/2026 ao fim. Tipo novo do
 * catálogo entra no fim desta tabela; sem perfil, `PERFIS` não compila.
 */
import { porMovelDasSalas } from '../../../../lib/mobilia/doMovelDeImagem/todos'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import { G } from '../contexto'
import { PERFIS_DA_ARTE_NOVA } from './perfisDaArteNova'
import { SOMBRA_DO_TAPETE } from '../tapete'
import { ESPESSURA_DA_CAIXA_DO_CARRINHO } from '../carrinhoDeMina'
import { ESPESSURA_DA_TRAVE_DA_ESCORA } from '../escoraDeMina'
import { ESPESSURA_DA_VIGA_DO_POTRO } from '../potroDeTortura'
import { ESPESSURA_DA_TOCHA_DE_PAREDE } from '../tochaDeParede'
import { ALTURA_DO_CESTO_DA_TOCHA } from '../tochaDePe'
import { ESPESSURA_DA_FIADA_DA_TORRE } from '../torreDePedra'
import { ESPESSURA_DA_TORRE_DE_VIGIA } from '../torreDeVigia'
import { ESPESSURA_DA_SANEFA_DO_DOSSEL } from '../camaDeDossel'
import { ALTURA_DA_VELA_DO_LUSTRE } from '../lustreDeVelas'
import { ESPESSURA_DA_FIADA_DE_SACOS } from '../sacosDeAreia'
import { ESPESSURA_DO_TAMBOR_DO_HOLOFOTE } from '../holofote'
import { ESPESSURA_DA_REDE_DE_CAMUFLAGEM } from '../redeDeCamuflagem'
import { ESPESSURA_DA_BANDEIRA } from '../mastroComBandeira'
import { ESPESSURA_DA_COPA_DA_LARANJEIRA } from '../laranjeiraEmCanteiro'
import { ESPESSURA_DO_TELHADO_DA_LANTERNA } from '../lanternaDePedra'
import { ESPESSURA_DO_TANQUE_DO_AQUARIO } from '../aquario'
import { ESPESSURA_DO_GLOBO } from '../globoTerrestre'
import { ESPESSURA_DO_PEBOLIM } from '../pebolim'
import { ESPESSURA_DA_TRAVE_DE_AMARRAR } from '../posteDeAmarrarCavalos'
import { ESPESSURA_DO_RELOGIO_DE_SOL } from '../relogioDeSol'
import { ESPESSURA_DO_SINO } from '../sinoNoSuporte'
import { ESPESSURA_DA_FIADA_DO_PORTAO } from '../portaoComGradeLevadica'
import { ESPESSURA_DA_FIADA_DA_TORRE_DE_CERCO } from '../torreDeCerco'
import { ESPESSURA_DA_FATIA_DA_ESTATUA } from '../estatuaEquestre'
import { ESPESSURA_DO_FUSTE_DO_OBELISCO } from '../obelisco'
import { ESPESSURA_DA_TRAVE_DA_FORCA } from '../forcaComCadafalso'
import { ESPESSURA_DA_FIADA_DO_SINO } from '../torreDoSino'
import { ESPESSURA_DO_BEIRAL_DA_GUARITA } from '../guarita'
import { ESPESSURA_DA_LAJE_DO_BUNKER } from '../bunkerDeConcreto'
import { ESPESSURA_DA_CANTONEIRA_DO_CONTEINER } from '../conteiner'
import { ESPESSURA_DA_AGUA_DA_TENDA_MILITAR } from '../tendaMilitar'
import { ESPESSURA_DA_CAIXA_D_AGUA } from '../caixaDAguaElevada'
import { ESPESSURA_DA_TORRE_DE_RADIO } from '../torreDeRadio'
import { ESPESSURA_DA_FATIA_DO_TANQUE } from '../tanqueDeCombustivel'
import { ESPESSURA_DO_FAROL } from '../farol'
import { ESPESSURA_DO_CORETO } from '../coreto'
import { ESPESSURA_DO_GUINDASTE } from '../guindasteDePorto'
import { ESPESSURA_DO_POSTE_COM_RELOGIO } from '../posteComRelogio'
import { ESPESSURA_DO_QUIOSQUE } from '../quiosque'
import { ESPESSURA_DA_RODA_DAGUA } from '../rodaDagua'
import { ESPESSURA_DO_POMBAL } from '../pombal'
import { ESPESSURA_DA_BAIA } from '../baiaDeCavalo'
import { ESPESSURA_DO_SILO } from '../siloDeGraos'
import { ESPESSURA_DA_TABUA_DO_CHIQUEIRO } from '../chiqueiroCercado'
import { ESPESSURA_DA_BORDA_DO_VASO_MODERNO } from '../vasoSanitarioModerno'
import { ESPESSURA_DA_BORDA_DO_BIDE } from '../bide'
import { ESPESSURA_DO_TAMPO_DA_MESA_DE_AUTOPSIA } from '../mesaDeAutopsia'
import { ESPESSURA_DA_MACA } from '../macaComLencol'
import { ESPESSURA_DO_TAMBOR_DO_ESTERILIZADOR } from '../esterilizador'
import { ESPESSURA_DA_CUPULA_DA_LUMINARIA } from '../luminariaArticulada'
import { ESPESSURA_DA_BANDEJA } from '../bandejaDeInstrumentos'
import { ESPESSURA_DO_TAMPO_DA_MESA_DE_LABORATORIO } from '../mesaDeLaboratorio'
import { ESPESSURA_DO_ASSENTO_GIRATORIO } from '../cadeiraGiratoria'
import { ESPESSURA_DA_MAQUINA_DE_ESCREVER } from '../maquinaDeEscrever'
import { ESPESSURA_DA_LAJE } from '../lajeDeSacrificio'
import { ESPESSURA_DA_TAMPA_DO_TUMULO } from '../tumuloDePedra'
import { ESPESSURA_DA_BANCA_DE_ESPECIARIAS } from '../barracaDeEspeciarias'
import { ALTURA_DA_OSSADA_GIGANTE_EM_CASAS } from '../ossadaGigante'
import { ALTURA_DA_MESA_POSTA, DERIVADO, EM_PE, FORCA_DA_SOMBRA_DAS_PILHAS, type PerfilDoTresQuartos } from './perfil'

export const PERFIS_DA_SEGUNDA_METADE = {
  // O plano de arte por tema de 28/11/2026 (os perfis que os desenhistas do L01 a L03 mediram nas folhas).
  placaDePressao: { modo: 'derivado', espessura: 0 },
  escadaDeMao: { modo: 'derivado', espessura: 0 },
  correntePendurada: { modo: 'derivado', espessura: 0 },
  portaoDeJaula: DERIVADO,
  laminaPendular: { modo: 'derivado', alturaSolta: 0.03 * G },
  pecaDeXadrez: EM_PE,
  // A onda 2 (L04 a L06). O carrinho e a escora sobem pela caixa e pela trave (a beirada da altura delas); o trilho
  // fica rente ao chão (na 3/4, como de cima); a fonte de parede é EM PÉ (a 3/4 derivada fazia uma língua listrada).
  carrinhoDeMina: { modo: 'derivado', espessura: ESPESSURA_DA_CAIXA_DO_CARRINHO },
  trilhoDeMina: { modo: 'derivado', espessura: 0 },
  escoraDeMina: { modo: 'derivado', espessura: ESPESSURA_DA_TRAVE_DA_ESCORA },
  pilhaDeMinerio: DERIVADO,
  cano: DERIVADO,
  saidaDeEsgoto: DERIVADO,
  comporta: DERIVADO,
  fonteDeParede: EM_PE,
  // A onda 3 (L07): a roda encostada e a casinha são EM PÉ; o banco de tronco sobe derivado, como o banco de praça.
  rodaDeCarroca: EM_PE,
  bancoDeTronco: DERIVADO,
  casinhaDeCachorro: EM_PE,
  // L08: o boneco e o iglu sobem derivados sem beirada de tampo (a neve é redonda); o trenó, derivado.
  bonecoDeNeve: { modo: 'derivado', espessura: 0 },
  iglu: { modo: 'derivado', espessura: 0 },
  treno: DERIVADO,
  // L09: o portal, a estaca e o pilar de ossos são EM PÉ; o respiradouro sobe derivado (o cone e a cratera).
  portalMagico: EM_PE,
  respiradouroVulcanico: DERIVADO,
  estacaComCranio: EM_PE,
  pilarDeOssos: EM_PE,
  // L10 (a onda 4): o relógio de pé, o autômato, o mostrador e o painel de válvulas são EM PÉ; a engrenagem, a
  // caldeira e a esfera armilar sobem derivadas, com a beirada fina das folhas do desenhista (0,05 e 0,035 casa).
  engrenagem: { modo: 'derivado', espessura: 0.05 * G },
  relogioDePe: EM_PE,
  caldeiraAVapor: { modo: 'derivado', espessura: 0.05 * G },
  automato: EM_PE,
  mostradorDeRelogio: EM_PE,
  esferaArmilar: { modo: 'derivado', espessura: 0.035 * G },
  painelDeValvulas: EM_PE,
  // L11: tudo sobe derivado, como nas folhas do desenhista. O semáforo, o carro e o cone vão sem beirada de tampo (a
  // pilha de fatias); o poste, o hidrante, a placa, a lixeira e o ponto de ônibus, com a de sempre.
  posteDeLuzModerno: DERIVADO,
  semaforo: { modo: 'derivado', espessura: 0 },
  hidrante: DERIVADO,
  placaDeTransito: DERIVADO,
  lixeiraDeRua: DERIVADO,
  carroModerno: { modo: 'derivado', espessura: 0 },
  coneDeTransito: { modo: 'derivado', espessura: 0 },
  pontoDeOnibus: DERIVADO,
  // L12, com os perfis das folhas do desenhista: a esfinge sobe derivada pelas sombras (o plinto, as patas, o corpo e a
  // cabeça); a coluna é EM PÉ; o estrado e o toldo da banca são tampos de beirada fina; a ossada inteira sobe a
  // espessura de um osso grosso, como os Ossos, sem nenhuma peça virar coluna.
  esfinge: DERIVADO,
  colunaEgipcia: EM_PE,
  barracaDeEspeciarias: { modo: 'derivado', espessura: ESPESSURA_DA_BANCA_DE_ESPECIARIAS },
  ossadaGigante: { modo: 'derivado', alturaSolta: ALTURA_DA_OSSADA_GIGANTE_EM_CASAS * G },
  // A pintura de parede (28/11/2026): de frente nas duas vistas, rente à parede, como a tapeçaria.
  pintura: EM_PE,
  // As alavancas (07/12/2026), todas de frente. As de parede ficam como o quadro de chaves (derivado sem estrutura: a
  // 3/4 sai igual, sem sombra no chão debaixo de uma peça pendurada); a de chão e a manivela são EM PÉ, com a sombra
  // de baixo.
  alavancaDeParede: DERIVADO,
  alavancaDeChao: EM_PE,
  painelDeAlavancas: DERIVADO,
  manivelaDeValvula: EM_PE,
  // O esgoto (08/12/2026). Os fungos sobem pelas sombras (cada casulo é um pino da altura dele), como a pilha de
  // minério; os degraus e a cisterna descem do chão (a fundura é pintada), rentes como o bueiro e o fosso do salão.
  fungosPequenos: DERIVADO,
  fungosMedios: DERIVADO,
  fungosGrandes: DERIVADO,
  degrausParaOCanal: DERIVADO,
  cisterna: DERIVADO,
  // Lotes 13 e 16 dos 95 objetos novos (11/11/2026), o templo e a masmorra. O braseiro sobe pelas sombras: cada
  // perna é uma coluna da altura da borda e a bacia sobe em dois pinos, o do bojo e o da boca; a chama animada
  // sobe a mesma altura (`deslocamentoDaChama`), como a da fornalha.
  braseiro: DERIVADO,
  // A cela mora no chão, como o palco de bardo, mas a grade sobe: cada barra, poste e batente é uma coluna da
  // altura da grade e cada trilho, um tampo no alto dela; as lajes, a palha e a tigela ficam no chão.
  celaComGrade: DERIVADO,
  // A corrente é rente ao chão e espalhada, feita do mesmo jeito que os ossos, e sobe como eles.
  corrente: { modo: 'derivado', alturaSolta: 0.03 * G },
  // A armadilha mora no chão, com altura, como a horta, e também sem beirada: cada espinho em pé são quatro
  // tampos soltos (o corpo, o lado claro, a luva de ferrugem e a lasca do brilho), e com beirada cada um
  // ganharia uma tira por baixo e o espinho viraria uma escada.
  armadilhaDeEspinhos: { modo: 'derivado', espessura: 0 },
  // O círculo mágico mora no chão e é rente, como a plantação: nenhuma sombra dele tem altura, então nada sobe e
  // a 3/4 sai igual à vista de cima (`tresQuartos.test.ts` o dispensa das regras de subir, na lista dos rentes).
  circuloMagico: DERIVADO,
  // Nos blocos de inscrições a face da frente é guardada debaixo da face de cima em fatias penduradas em pinos,
  // como no tonel e nos barris deitados: com beirada, os pinos ganhariam uma tira.
  blocoDeInscricoesAzul: { modo: 'derivado', espessura: 0 },
  blocoDeInscricoesVermelho: { modo: 'derivado', espessura: 0 },
  blocoDeInscricoesDourado: { modo: 'derivado', espessura: 0 },
  // Lote 14 dos objetos novos (11/11/2026), a sala de tortura. No potro o quadro é um tampo no ar e a beirada é
  // a viga dele, e TEM de ser a `ESPESSURA_DA_VIGA_DO_POTRO` do desenho (0,16 casa). Na dama de ferro e no
  // tronco nada é estrutura: tudo é pintado na tela da 3/4.
  potroDeTortura: { modo: 'derivado', espessura: ESPESSURA_DA_VIGA_DO_POTRO },
  damaDeFerro: DERIVADO,
  troncoDePrisioneiro: DERIVADO,
  // A gaiola suspensa é desenhada inteira na tela e fatiada em faixas presas a pinos, como a placa de loja: com
  // beirada, os pinos pintariam riscos de madeira.
  gaiolaSuspensa: { modo: 'derivado', espessura: 0 },
  cadeiraDeInterrogatorio: DERIVADO,
  mesaDeInstrumentos: DERIVADO,
  // O sangue no chão mora no chão e é rente, como o círculo mágico: nada sobe e a 3/4 sai igual à vista de cima
  // (`tresQuartos.test.ts` o dispensa das regras de subir, na lista dos rentes).
  sangueNoChao: DERIVADO,
  // Os três últimos do lote 13, a magia e a alquimia. A estante de poções sobe como a estante de livros. A bola de
  // cristal e a tábua do pedestal são tampos soltos na altura do meio deles, sem beirada: com ela, a bola ganharia
  // uma tira por baixo e viraria um disco, e a tábua, uma tira a mais debaixo dos dentículos do desenho.
  estanteDePocoes: DERIVADO,
  bolaDeCristal: { modo: 'derivado', espessura: 0 },
  pedestalComLivro: { modo: 'derivado', espessura: 0 },
  // Lote 17 dos objetos novos (12/11/2026), o tesouro. A barra de ouro fica como de cima, como a âncora: é ouro
  // deitado no chão, baixo; derivada, a frente varrida virava um pedestal debaixo das rampas. A moeda é uma coluna
  // fininha, e a frente mostra a grossura dela. Os quatro montes são chão com altura: o anel e o miolo sobem em
  // degraus baixos (as estruturas soltas que o desenho declara), sem beirada, e o flanco de cada degrau é pintado
  // na massa de baixo. O diamante e a joia sobem em tampos soltos, também sem beirada.
  barraDeOuro: EM_PE,
  monteDeOuro: { modo: 'derivado', espessura: 0 },
  moedaDeOuro: DERIVADO,
  monteDeMoedasDeOuro: { modo: 'derivado', espessura: 0 },
  diamante: { modo: 'derivado', espessura: 0 },
  monteDeDiamantes: { modo: 'derivado', espessura: 0 },
  joia: { modo: 'derivado', espessura: 0 },
  monteDeJoias: { modo: 'derivado', espessura: 0 },
  // O resto do lote 17 (12/11/2026). A teia de aranha é rente, como o círculo mágico: nada sobe e a 3/4 sai igual
  // à vista de cima (`tresQuartos.test.ts` a dispensa das regras de subir, na lista dos rentes). Nas duas tochas a
  // beirada de cada tampo (a chapa, o cabo e o rolo da cabeça; as metades do cesto e a cabeça) TEM de ser a
  // espessura que o desenho exporta; a chama animada sobe até a cabeça (`deslocamentoDaChama`). O crânio é
  // desenhado de frente nas duas vistas, como a lápide. A tenda é desenhada na tela em grupos presos a âncoras,
  // como a tenda de adivinha. Nas torres a beirada é a fiada de pedra e a tábua da torre de vigia, as do desenho.
  teiaDeAranha: DERIVADO,
  tochaDeParede: { modo: 'derivado', espessura: ESPESSURA_DA_TOCHA_DE_PAREDE },
  tochaDePe: { modo: 'derivado', espessura: ALTURA_DO_CESTO_DA_TOCHA },
  cranio: EM_PE,
  tenda: { modo: 'derivado', espessura: 0 },
  torreDePedra: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DA_TORRE },
  torreDoDragao: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DA_TORRE },
  // A montanha desenha a própria 3/4 (o relevo projetado, `montanha.ts`); derivada, o giro é pintado nas duas vistas.
  montanhaPequena: { modo: 'derivado', propria: true },
  montanhaMedia: { modo: 'derivado', propria: true },
  montanhaGrande: { modo: 'derivado', propria: true },
  torreDeVigia: { modo: 'derivado', espessura: ESPESSURA_DA_TORRE_DE_VIGIA },
  // Lote L01 de 14/11/2026, o castelo. O trono é derivado SEM beirada: a face do espaldar (a moldura, o capitonê
  // e as tachas) é desenhada de frente e guardada debaixo do assento e do espaldar, com a fresta dela (um tampo
  // solto de um quarto de px, sem sombra, no meio do assento), o método da cama de casal; com a beirada padrão,
  // a da fresta apareceria como uma tira no meio da face. Na cama de dossel, os quatro lados do dossel são
  // tampos soltos e a beirada deles é a sanefa pendurada; os feixes de cortina e o pano da cabeceira são colunas
  // do chão ao dossel. O lustre fica no ar, 1,5 casa acima do chão: a roda, as correntes e os pratinhos sobem com
  // a argola do meio, e cada vela é um tampo um pouco mais alto, cuja beirada é o corpo de cera (a conta do
  // candelabro de chão). O estandarte, a tapeçaria e a panóplia são desenhados de frente, como a lápide.
  tronoReal: { modo: 'derivado', espessura: 0 },
  camaDeDossel: { modo: 'derivado', espessura: ESPESSURA_DA_SANEFA_DO_DOSSEL },
  estandarteDePe: EM_PE,
  tapecariaDeParede: EM_PE,
  lustreDeVelas: { modo: 'derivado', espessura: ALTURA_DA_VELA_DO_LUSTRE },
  panoplia: EM_PE,
  // Lote L02 de 14/11/2026, o resto do castelo, todos derivados com a beirada padrão. A mesa de banquete é a da mesa
  // com pernas: tudo o que está em cima sobe com o tampo. Nos bancos de capela, o genuflexório e as cabeceiras são
  // colunas e o assento e o encosto, tampos soltos (o chão aparece debaixo deles); com a beirada de 0,34 casa a
  // fileira virava estante maciça. No poleiro, os quatro pés em X são braços separados (inteiro, o meio do X ficava
  // debaixo da ave e subia até ela), o poste é coluna até a trave e a ave, um tampo solto a 0,85 casa. Na aljava em
  // pé, coluna de 0,6 casa; a deitada, o feixe e as flechas soltas ficam rentes. (A ponte levadiça, do mesmo lote,
  // fica no fim, na ordem da lista do dia.)
  mesaDeBanquete: DERIVADO,
  bancosDeCapela: DERIVADO,
  mesaDeGuerra: DERIVADO,
  poleiroDeFalcao: DERIVADO,
  aljavasEFlechas: DERIVADO,
  // Lote L03 de 14/11/2026, o cerco e a defesa. A catapulta e a balista ficam como de cima, como o canhão:
  // derivadas, as quatro rodas da catapulta viravam caixotes varridos até o chão (e os postes do batente,
  // pernas), e o pé em X da balista subia em bloco. O aríete sobe pelas sombras: o telhado é uma coluna alta
  // e a parede de couro desce até o chão, com as rodas espiando por baixo; em pé reprovava no portão (sem
  // sombra de baixo, porque a sombra do telhado já cobre a pegada inteira). A escada também: os banzos são
  // uma coluna baixa e os degraus, a travessa e os ganchos, soltos por cima.
  catapulta: EM_PE,
  balista: EM_PE,
  arieteComTeto: DERIVADO,
  escadaDeCerco: DERIVADO,
  // Lote L04 de 14/11/2026. Cinco ficam como de cima, com a sombra de baixo das pilhas. Os sacos de areia sobem
  // fiada por fiada: cada saco é um tampo solto e a beirada dele é a face do saco (sem a espessura da fiada, a
  // face sai errada).
  cavaloDeFrisa: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  pilhaDeBalasDeCanhao: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  tachoDeOleoQuente: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  sacosDeAreia: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DE_SACOS },
  caixasDeMunicao: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  ouricoAntitanque: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // Lote L05 de 14/11/2026. O arame farpado fica como de cima: o rolo é uma renda de arame, e tampo solto não faz
  // sentido nele. Os outros cinco são derivados com a beirada padrão; a barreira é feita de colunas (o pé, a rampa e
  // o corpo), não de tampo solto, e as caixas declaradas maiores que a forma (as listras e a sapata da cancela, a cama
  // de baixo do beliche) e as tiras da frente do armário escolhem em que estrutura cada peça sobe.
  arameFarpado: EM_PE,
  barreiraDeConcreto: DERIVADO,
  cancelaListrada: DERIVADO,
  beliche: DERIVADO,
  armarioDeFerro: DERIVADO,
  radioDeCampanha: DERIVADO,
  // Lote L06 de 14/11/2026. O holofote sobe pelo costado do tambor; a rede e a bandeira, pela beirada fina do
  // pano. A metralhadora fica como de cima, como o canhão (derivada, a arma fina virava um bloco); os paletes
  // também, como a pilha de caixas (derivada, a pilha subia num bloco e a frente lisa apagava as frestas).
  holofote: { modo: 'derivado', espessura: ESPESSURA_DO_TAMBOR_DO_HOLOFOTE },
  redeDeCamuflagem: { modo: 'derivado', espessura: ESPESSURA_DA_REDE_DE_CAMUFLAGEM },
  metralhadoraNoTripe: EM_PE,
  paletesDeMadeira: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  gerador: DERIVADO,
  mastroComBandeira: { modo: 'derivado', espessura: ESPESSURA_DA_BANDEIRA },
  // Lote L07 de 14/11/2026, o mar e os piratas. Os caracóis-telefone ficam como de cima: bicho baixo no chão (na
  // primeira folha o perfil derivado fez da casca um tambor alto, um pote, debaixo do desenho). A fruta de espirais
  // também, como a barra de ouro: é volume redondo no chão, e derivada a frente varrida virava um tambor debaixo
  // dela. O cartaz de procurado e a bandeira pirata são desenho de frente, de pé num poste; a sombra de baixo cobre a
  // largura das peças (o papel, o pano), e na força padrão era uma mancha larga debaixo de um poste fino. A mesa de
  // navegação é derivada, como a mesa de instrumentos. Na laranjeira, o canteiro é a coluna baixa, o tronco sobe com
  // ele e a copa é o tampo solto alto, com a beirada da espessura da folhagem.
  caracolTelefone: EM_PE,
  caracolTelefoneCamera: EM_PE,
  caracolTelefoneDourado: EM_PE,
  cartazDeProcurado: { modo: 'em-pe', forcaDaSombraDeBaixo: 0.16 },
  frutaDeEspirais: EM_PE,
  bandeiraPirata: { modo: 'em-pe', forcaDaSombraDeBaixo: 0.16 },
  mesaDeNavegacao: DERIVADO,
  laranjeiraEmCanteiro: { modo: 'derivado', espessura: ESPESSURA_DA_COPA_DA_LARANJEIRA },
  // Lote L08 de 14/11/2026, o resto do mar e dos piratas. O prato de carne é mesa posta, como os pratos: o desenho
  // inteiro sobe a altura do tampo, a sombra junto. A prancha é derivada (as tábuas são a coluna baixa; o pino da
  // dobradiça, outra um pouco mais alta). O esqueleto de peixe é derivado com os ossos deitados quase rentes, como os
  // ossos. O navio na garrafa e a concha mágica ficam como de cima: volume redondo que encosta no chão (derivado, a
  // garrafa virava um bloco). Na lanterna de pedra, a base e o poste são colunas e o telhado é a tampa solta, com a
  // beirada da espessura que o desenho exporta.
  pratoDeCarne: { modo: 'derivado', alturaSolta: ALTURA_DA_MESA_POSTA, sombrasSobem: true },
  pranchaDoNavio: DERIVADO,
  esqueletoDePeixe: { modo: 'derivado', alturaSolta: 0.04 * G },
  navioNaGarrafa: EM_PE,
  conchaMagica: EM_PE,
  lanternaDePedra: { modo: 'derivado', espessura: ESPESSURA_DO_TELHADO_DA_LANTERNA },
  // Lote L09 de 14/11/2026, a taverna e a festa. O alvo de dardos é desenho de frente nas duas vistas, como a
  // tapeçaria de parede (a parede é a beira de cima). Os outros cinco são derivados sem beirada copiada: o tampo do
  // balcão e os assentos das banquetas são soltos com a espessura pintada; a mesa sobe com o que está em cima; nos
  // varais, a corda e o que pende dela são estruturas soltas na altura dos mastros; no mastro de fitas, cada fita é
  // cortada em pedaços que descem do topo até a estaca.
  balcaoDeTaverna: { modo: 'derivado', espessura: 0 },
  alvoDeDardos: EM_PE,
  mesaDeQuedaDeBraco: { modo: 'derivado', espessura: 0 },
  varalDeBandeirinhas: { modo: 'derivado', espessura: 0 },
  varalDeLanternas: { modo: 'derivado', espessura: 0 },
  mastroDeFitas: { modo: 'derivado', espessura: 0 },
  // Lote L10 de 14/11/2026, o resto da taverna e da festa. A harpa é desenho de frente nas duas vistas, como a lápide,
  // com a sombra de baixo mais fraca que a padrão porque o pé é estreito (o jeito do cartaz e da bandeira pirata). Os
  // outros cinco são derivados. Nas duas barracas a estrutura do toldo (ou da lona) tem um vão, de sombra de força 0, em
  // cima da prateleira ou da mesa de trás, e as peças do pano têm a caixa esticada até a faixa da frente: a 3/4 sobe o
  // pano sem levar junto a mesa e o que está nela. Tudo isso mora nos desenhos; o motor não mudou.
  caixaDeFogosDeArtificio: DERIVADO,
  barracaDeJogosDaFeira: DERIVADO,
  barracaDeEspetinho: DERIVADO,
  churrasqueira: DERIVADO,
  harpa: { modo: 'em-pe', forcaDaSombraDeBaixo: 0.2 },
  tambores: DERIVADO,
  // Lote L11 de 14/11/2026, o descanso e a brincadeira. A rede, a gangorra e o guarda-sol com espreguiçadeira sobem em
  // fatias, como o balanço: as fatias dão a altura e não há beirada copiada. A toalha (no chão, com a cesta e a comida
  // em colunas próprias), o xadrez (as peças em pé nos discos) e o boliche (os pinos em duas colunas) são derivados.
  redeDeDormir: { modo: 'derivado', espessura: 0 },
  guardaSolComEspreguicadeira: { modo: 'derivado', espessura: 0 },
  toalhaDePiquenique: DERIVADO,
  xadrezDeJardim: DERIVADO,
  bolicheDeGrama: DERIVADO,
  gangorra: { modo: 'derivado', espessura: 0 },
  // Lote L12 de 14/11/2026, o resto do descanso e da brincadeira. O escorregador e o telescópio são derivados sem
  // beirada, como o balanço: as peças inclinadas sobem em fatias, e com beirada cada fatia ganhava um dente (pente na
  // calha, corrente nas pernas, tubo serrilhado) e a âncora sem peça pintava beirada solta no ar; a grossura da
  // plataforma e da calha é pintada. O aquário (o tanque solto na altura da boca, a beirada é a frente de vidro), o
  // globo (o anel em oito setores soltos) e o pebolim (a caixa solta na altura da borda, a beirada é a lateral) copiam a
  // beirada da espessura que cada desenho exporta. O ofurô é derivado: a tina, o balde e o banquinho são colunas, o
  // estrado fica no chão.
  escorregador: { modo: 'derivado', espessura: 0 },
  aquario: { modo: 'derivado', espessura: ESPESSURA_DO_TANQUE_DO_AQUARIO },
  ofuro: DERIVADO,
  telescopio: { modo: 'derivado', espessura: 0 },
  globoTerrestre: { modo: 'derivado', espessura: ESPESSURA_DO_GLOBO },
  pebolim: { modo: 'derivado', espessura: ESPESSURA_DO_PEBOLIM },
  // Lote L13 de 14/11/2026, o torneio e a cidade. A arquibancada (um degrau por coluna), a liça e o bueiro são
  // derivados; o bueiro é rente e sai igual à vista de cima. O poste de amarrar, o relógio de sol e o sino copiam a
  // beirada da espessura que cada desenho exporta (a grossura da trave, a do capitel, um degrau do sino).
  arquibancadaDeTorneio: DERIVADO,
  licaDeJusta: DERIVADO,
  posteDeAmarrarCavalos: { modo: 'derivado', espessura: ESPESSURA_DA_TRAVE_DE_AMARRAR },
  bueiro: DERIVADO,
  relogioDeSol: { modo: 'derivado', espessura: ESPESSURA_DO_RELOGIO_DE_SOL },
  sinoNoSuporte: { modo: 'derivado', espessura: ESPESSURA_DO_SINO },
  // Lote L14 de 14/11/2026, o resto da cidade e vila. A roca de fiar é desenhada de lado nas duas vistas, como a lápide.
  // A liteira leva a face da porta por uma fresta à frente da caixa, como o espaldar do trono, e por isso não copia
  // beirada. O tear, o lagar e a mó são derivados.
  tearDePedal: DERIVADO,
  rocaDeFiar: EM_PE,
  lagarDeUva: DERIVADO,
  moDePedra: DERIVADO,
  liteira: { modo: 'derivado', espessura: 0 },
  // A ponte levadiça (lote L02, item 81 da lista do dia) fica como de cima, como a ponte: anda-se em cima, e as
  // correntes sobem da argola da ponta até o eixo, cada elo com a sua sombra solta.
  ponteLevadica: EM_PE,
  // As construções de 14/11/2026. Lotes L15 e L16, o castelo e a base militar: derivados, cada um copiando a beirada da
  // espessura que o próprio desenho exporta (uma fiada, uma fatia, a trave, a laje, o beiral; no obelisco, o fuste
  // inteiro, fatiado em 14 tampos).
  portaoComGradeLevadica: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DO_PORTAO },
  torreDeCerco: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DA_TORRE_DE_CERCO },
  estatuaEquestre: { modo: 'derivado', espessura: ESPESSURA_DA_FATIA_DA_ESTATUA },
  obelisco: { modo: 'derivado', espessura: ESPESSURA_DO_FUSTE_DO_OBELISCO },
  forcaComCadafalso: { modo: 'derivado', espessura: ESPESSURA_DA_TRAVE_DA_FORCA },
  torreDoSino: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DO_SINO },
  guarita: { modo: 'derivado', espessura: ESPESSURA_DO_BEIRAL_DA_GUARITA },
  bunkerDeConcreto: { modo: 'derivado', espessura: ESPESSURA_DA_LAJE_DO_BUNKER },
  conteiner: { modo: 'derivado', espessura: ESPESSURA_DA_CANTONEIRA_DO_CONTEINER },
  tendaMilitar: { modo: 'derivado', espessura: ESPESSURA_DA_AGUA_DA_TENDA_MILITAR },
  caixaDAguaElevada: { modo: 'derivado', espessura: ESPESSURA_DA_CAIXA_D_AGUA },
  torreDeRadio: { modo: 'derivado', espessura: ESPESSURA_DA_TORRE_DE_RADIO },
  tanqueDeCombustivel: { modo: 'derivado', espessura: ESPESSURA_DA_FATIA_DO_TANQUE },
  // Lotes L17 e L18, a cidade e porto e a vila e campo: derivados, cada um com a espessura que o próprio desenho
  // exporta (a beirada de um degrau da torre, do pódio, das vigas, da tábua).
  farol: { modo: 'derivado', espessura: ESPESSURA_DO_FAROL },
  coreto: { modo: 'derivado', espessura: ESPESSURA_DO_CORETO },
  guindasteDePorto: { modo: 'derivado', espessura: ESPESSURA_DO_GUINDASTE },
  posteComRelogio: { modo: 'derivado', espessura: ESPESSURA_DO_POSTE_COM_RELOGIO },
  quiosque: { modo: 'derivado', espessura: ESPESSURA_DO_QUIOSQUE },
  rodaDagua: { modo: 'derivado', espessura: ESPESSURA_DA_RODA_DAGUA },
  pombal: { modo: 'derivado', espessura: ESPESSURA_DO_POMBAL },
  baiaDeCavalo: { modo: 'derivado', espessura: ESPESSURA_DA_BAIA },
  siloDeGraos: { modo: 'derivado', espessura: ESPESSURA_DO_SILO },
  chiqueiroCercado: { modo: 'derivado', espessura: ESPESSURA_DA_TABUA_DO_CHIQUEIRO },
  // Lote L19, o parque: o desenho já traz a 3/4 pronta nas âncoras (o palco de `duasVistasDoParque.ts`, a técnica da
  // tenda de adivinha), sem beirada para não ganhar parede a mais. A roda gigante é desenhada de frente nas duas
  // vistas, como o moinho.
  carrossel: { modo: 'derivado', espessura: 0 },
  tendaDeCirco: { modo: 'derivado', espessura: 0 },
  rodaGigante: EM_PE,
  casaNaArvore: { modo: 'derivado', espessura: 0 },
  pergolaComTrepadeira: { modo: 'derivado', espessura: 0 },
  portalTorii: { modo: 'derivado', espessura: 0 },
  // O banheiro moderno (15/11/2026), lote A. O vaso e o bidê: a borda da louça é um tampo solto da grossura da borda
  // sobre o pé oval mais estreito, que dá a silhueta de louça (a caixa do vaso é coluna); derivado puro em todos os
  // giros. O box já sai desenhado na tela em cada giro (`montadaNaTela`): o vidro da frente é uma face meio transparente
  // guardada em faixas, cada uma pendurada numa fresta de espessura nenhuma (com a fresta de um quarto de px aparecia um
  // risco escuro atrás do vidro), os vidros dos lados são colunas finas, o de trás só a linha de cima, e a ducha e o
  // misturador sobem em pinos soltos. A banheira moderna guarda o saiote da frente em fatias penduradas em frestas
  // (giro 0) e, girada, a face de baixo da tela com `guardarFaceGirada`. O gabinete guarda a frente debaixo do tampo
  // como a pia moderna (`guardarAFrente`), com o espelho em coluna fina na beira de trás (no giro 2 só a tira de cima);
  // o armário guarda a frente em faixas (as portas e o nicho das toalhas) e, girado, a lateral e as costas.
  vasoSanitarioModerno: { modo: 'derivado', espessura: ESPESSURA_DA_BORDA_DO_VASO_MODERNO },
  bide: { modo: 'derivado', espessura: ESPESSURA_DA_BORDA_DO_BIDE },
  boxDeChuveiro: { modo: 'derivado', espessura: 0 },
  banheiraModerna: { modo: 'derivado', espessura: 0 },
  gabineteDeBanheiro: { modo: 'derivado', espessura: 0 },
  armarioDeBanheiro: { modo: 'derivado', espessura: 0 },
  // Lote B. O toalheiro, o cesto, a prateleira, a lixeira e o suporte de papel são desenhados em fatias
  // (`pilhaDeFatias.ts`), sem beirada copiada: as fatias dão a altura. O tapete de banheiro sobe a grossura do pelo,
  // como o tapete da sala.
  toalheiro: { modo: 'derivado', espessura: 0 },
  cestoDeRoupa: { modo: 'derivado', espessura: 0 },
  prateleiraDeFrascos: { modo: 'derivado', espessura: 0 },
  lixeiraDePedal: { modo: 'derivado', espessura: 0 },
  tapeteDeBanheiro: { modo: 'derivado', alturaSolta: SOMBRA_DO_TAPETE.z },
  portaPapel: { modo: 'derivado', espessura: 0 },
  // As referências (16/11/2026), lote L1: derivado puro em todos os giros. A mesa de autópsia é a bandeja de inox, um
  // tampo solto sobre o pedestal (coluna) e a chapa da base (coluna rasa). A maca: o lençol é um tampo solto (a beirada
  // é o pano que cai pelos lados), as pernas de tubo são colunas nos cantos e as rodinhas, colunas baixas. A câmara
  // frigorífica é a da geladeira: a frente desenhada e fatiada em faixas (girada, a lateral ou as costas, com
  // `guardarFaceGirada`). O esterilizador é o tambor, um tampo solto de beirada funda sobre os três pés. A luminária: a
  // base é coluna rasa, a haste coluna até 1,12 casa e a cúpula um tampo solto a 1 casa (a beirada é a saia verde). A
  // bandeja de instrumentos é um tampo solto sobre a haste, com a base em H rasa e as rodinhas. A mesa de laboratório
  // tem o tampo solto sobre as pernas e a prateleira de baixo, outro tampo solto sem sombra. As panelas e bacias são
  // uma coluna por grupo, da altura dele. A cadeira giratória: os pés da estrela em colunas rasas, o assento e o
  // encosto em tampos soltos. A máquina de escrever é mesa posta, como os pratos: posta no chão, fica no ar.
  mesaDeAutopsia: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DA_MESA_DE_AUTOPSIA },
  macaComLencol: { modo: 'derivado', espessura: ESPESSURA_DA_MACA },
  camaraFrigorifica: { modo: 'derivado', espessura: 0 },
  esterilizador: { modo: 'derivado', espessura: ESPESSURA_DO_TAMBOR_DO_ESTERILIZADOR },
  luminariaArticulada: { modo: 'derivado', espessura: ESPESSURA_DA_CUPULA_DA_LUMINARIA },
  bandejaDeInstrumentos: { modo: 'derivado', espessura: ESPESSURA_DA_BANDEJA },
  mesaDeLaboratorio: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DA_MESA_DE_LABORATORIO },
  panelasEBacias: DERIVADO,
  cadeiraGiratoria: { modo: 'derivado', espessura: ESPESSURA_DO_ASSENTO_GIRATORIO },
  maquinaDeEscrever: { modo: 'derivado', alturaSolta: ALTURA_DA_MESA_POSTA, espessura: ESPESSURA_DA_MAQUINA_DE_ESCREVER, sombrasSobem: true },
  // Lote L2. A coluna quebrada, o altar redondo, a cadeira de espaldar alto, a prateleira de toalhas, o centro de mesa,
  // o elevador e o carro são pilhas de fatias (`pilhaDeFatias.ts`): as fatias dão a altura, sem beirada copiada; o
  // centro de mesa vai em cima da mesa como os pratos (as fatias já contam o tampo, `ALTURA_DA_MESA_DO_CENTRO`). O
  // alçapão e o deck ficam rentes (o deck NÃO é tampo solto: o tablado cobria os pilares da frente); os pilares dele
  // são colunas com o chapéu. A laje é tampo solto a 0,5 casa sobre dois blocos; o túmulo, o basamento em quatro
  // estruturas, a arca em coluna e a tampa solta a 0,7 casa. A lápide torta é desenhada em pé.
  elevadorAntigo: { modo: 'derivado', espessura: 0 },
  alcapao: DERIVADO,
  deckDeMadeira: DERIVADO,
  colunaQuebrada: { modo: 'derivado', espessura: 0 },
  altarRedondo: { modo: 'derivado', espessura: 0 },
  lajeDeSacrificio: { modo: 'derivado', espessura: ESPESSURA_DA_LAJE },
  tumuloDePedra: { modo: 'derivado', espessura: ESPESSURA_DA_TAMPA_DO_TUMULO },
  carroAntigo: { modo: 'derivado', espessura: 0 },
  prateleiraDeToalhas: { modo: 'derivado', espessura: 0 },
  cadeiraDeEspaldarAlto: { modo: 'derivado', espessura: 0 },
  centroDeMesa: { modo: 'derivado', espessura: 0, alturaSolta: ALTURA_DA_MESA_POSTA, sombrasSobem: true },
  lapideTorta: EM_PE,
  // A leva de 14/12/2026. A fábrica: cada desenho já traz a 3/4 dele, montada com a de cima numa cena só
  // (`montarNasDuasVistas`, `tubosEmDuasVistas.ts`); a altura solta é a da peça de verdade, e é dela que sai o vapor da
  // chaminé, da caldeira e do respiro (o tambor tem 54 px do protótipo, quase uma casa).
  tubulao: { modo: 'derivado', espessura: 0, alturaSolta: 1.2 * G },
  tubulaoVertical: { modo: 'derivado', espessura: 0, alturaSolta: 3 * G },
  feixeDeCanos: { modo: 'derivado', espessura: 0, alturaSolta: 0.4 * G },
  chamineIndustrial: { modo: 'derivado', espessura: 0, alturaSolta: 3 * G },
  caldeiraColossal: { modo: 'derivado', espessura: 0, alturaSolta: 3 * G },
  tamborQuimico: { modo: 'derivado', espessura: 0, alturaSolta: 54 },
  vigaTrelicada: { modo: 'derivado', espessura: 0, alturaSolta: 0.5 * G },
  guardaCorpoDeAco: { modo: 'derivado', espessura: 0, alturaSolta: 0.7 * G },
  respiroBlindado: { modo: 'derivado', espessura: 0, alturaSolta: 0.6 * G },
  guindasteDeTorre: { modo: 'derivado', espessura: 0, alturaSolta: 2.8 * G },
  // A fortaleza: o que se vê de frente é EM PÉ, e o canhão colossal de frente é o mesmo desenho nas duas vistas (`propria`).
  // As peças de altura solta 1 trazem a 3/4 delas, como a fábrica; o parapeito sobe derivado e os degraus ficam rentes, como
  // os do canal.
  canhaoColossal: EM_PE,
  canhaoColossalDeFrente: { modo: 'em-pe', propria: true },
  canhaoDeCasamata: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  canhaoDeMuralha: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  torretaEmDomo: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  torreaoComCanhao: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  parapeitoComAmeias: { modo: 'derivado', espessura: 0 },
  lanceDeDegraus: DERIVADO,
  frontaoDeTemplo: EM_PE,
  predioDeJanelas: EM_PE,
  estufaDeVidro: EM_PE,
  // A leva de 15/12/2026: o perfil que cada desenhista testou. As de altura solta trazem a 3/4 delas, como a fábrica; as
  // EM_PE são as que se veem de frente (as bússolas de mesa, a estante, o quadro de parede, o relógio, o sobrado).
  bombaDePistao: { modo: 'derivado', espessura: 0, alturaSolta: 1.9 * G },
  cadinhoDeFundicao: { modo: 'derivado', espessura: 0, alturaSolta: 1.2 * G },
  colunaDeDescarga: { modo: 'derivado', espessura: 0, alturaSolta: 2.1 * G },
  cubaDeComposto: { modo: 'derivado', espessura: 0, alturaSolta: 1.5 * G },
  destiladorIndustrial: { modo: 'derivado', espessura: 0, alturaSolta: 1.8 * G },
  dinamoGigante: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  escadaDeMarinheiro: EM_PE,
  quadroDeDisjuntores: EM_PE,
  rodaDeEmpurrar: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  ventiladorGigante: EM_PE,
  canhaoAntiaereo: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  canhaoDeJato: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  canhaoLongo: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  canhaoOrgao: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  cupulaBlindada: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  morteiroDeCerco: { modo: 'derivado', espessura: 0, alturaSolta: 1 },
  prateleiraDeCanos: EM_PE,
  bussolaDeAmpulheta: EM_PE,
  bussolaDeEsfera: { modo: 'derivado', espessura: 0, alturaSolta: 0.12 * G },
  bussolaDePedestal: EM_PE,
  estanteDeBussolas: EM_PE,
  mesaDeCalibragem: EM_PE,
  mastroDeSinais: { modo: 'derivado', espessura: 0, alturaSolta: 3 * G },
  relogioEmblema: EM_PE,
  sobradoDeArdosia: EM_PE,
  tanqueDeVidro: { modo: 'derivado', espessura: 0, alturaSolta: 2.4 * G },
  // Os móveis de imagem da taverna, lote 1 (20/12/2026): o PNG do estúdio já vem com o leve 3/4 e não sobe na 3/4 do
  // mapa (a chave do Atual os recusa). Chatos, como a placa de pressão.
  prateleiraDeGarrafas: { modo: 'derivado', espessura: 0 },
  bancoDeEncosto: { modo: 'derivado', espessura: 0 },
  barrilNoCavalete: { modo: 'derivado', espessura: 0 },
  lareiraDeCoifa: { modo: 'derivado', espessura: 0 },
  lareiraCentral: { modo: 'derivado', espessura: 0 },
  mesaRedondaDeSeis: { modo: 'derivado', espessura: 0 },
  // Os das 8 salas (20/12/2026, `lib/mobilia/doMovelDeImagem/`): chatos, pelo mesmo motivo.
  ...porMovelDasSalas((): PerfilDoTresQuartos => ({ modo: 'derivado', espessura: 0 })),
  ...PERFIS_DA_ARTE_NOVA,
} satisfies Partial<Record<TipoMobilia, PerfilDoTresQuartos>>
