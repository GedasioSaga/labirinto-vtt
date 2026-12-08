/**
 * VISTA 3/4 DOS MÓVEIS (fatia MT11): a cena "de cima com volume" de qualquer
 * móvel do catálogo vira a 3/4 do protótipo aprovado (`docs/design/objetos/
 * prototipo/objetos.js`, vista '34'): o TAMPO sobe pela altura do móvel e a
 * FRENTE aparece embaixo dele, mais escura (0,74, a `FRENTE` do protótipo),
 * com a base apoiada na pegada e a sombra de baixo no pé.
 *
 * As alturas não são inventadas aqui: saem das SOMBRAS que cada móvel já
 * declara na vista de cima. Sombra presa ao chão com altura (`z > 0`, sem
 * `solta`) é uma COLUNA (o corpo do barril, a perna da mesa, o mourão); sombra
 * `solta` é um TAMPO no ar (o da mesa, o assento, a trave do arco). Cada peça
 * sobe a altura da estrutura em que está (a mais alta que contém o meio
 * dela); cada coluna ganha a frente varrida do chão até a altura dela, e cada
 * tampo, a beirada. As estruturas saem do norte para o sul (a base mais ao sul
 * por cima), cada uma com a frente por baixo das peças dela.
 *
 * Os móveis que JÁ são desenhados em pé (a lápide, o quadro de avisos, a
 * barraca e a vista Lado dos tipos com vista) ficam como estão e ganham só a
 * sombra de baixo, como no protótipo (as colunas "Lado, de cima" e "Lado,
 * 3/4" da folha aprovada quase não diferem).
 *
 * GIRO: na 3/4 a frente fica sempre embaixo NA TELA. O quarto de volta do
 * objeto é pintado na cena (`girarCena`, com a luz e a sombra fixas, como a
 * placa de seta da MT5) antes de subir o tampo; o que sobra do giro gira a
 * imagem inteira, como sempre.
 */
import type { TipoMobilia } from '../../../lib/mobilia/tipos'
import { ALTURA_DA_LENHA_EM_TRES_QUARTOS } from '../../../lib/mobilia/vistaTresQuartos'
import { G, PREGO, QUARTO, type LadoDoMovel } from './contexto'
import { elipse, type Caixa, type Forma } from './formas'
import { SOMBRA_DO_TAPETE } from './tapete'
import { ESPESSURA_DO_CAPITEL } from './pilar'
import { ESPESSURA_DO_TAMPO_DO_ALTAR } from './altar'
import { ESPESSURA_DO_ARCO_DO_FORNO } from './fornoDePao'
import { ESPESSURA_DO_ARO_DO_BALDE } from './baldeDeDejetos'
import { ESPESSURA_DO_BANCO_DE_PEDRA } from './bancoDePedra'
import { ESPESSURA_DA_JAULA_DE_CHAO } from './jaulaDeChao'
import { ESPESSURA_DA_TABUA_DE_PREGOS } from './tabuaDePregos'
import { ESPESSURA_DA_GRADE_DE_CORREDOR } from './gradeDeCorredor'
import { ESPESSURA_DA_RODA_DE_TORTURA } from './rodaDeTortura'
import { ESPESSURA_DO_ABACO_DO_PILAR_COM_BRASEIRO } from './pilarComBraseiro'
import { ESPESSURA_DA_LANTERNA_GRADEADA } from './lanternaGradeada'
import { FORCA_DA_SOMBRA_DE_BAIXO_DA_GARGULA } from './gargula'
import { FORCA_DA_SOMBRA_DE_BAIXO_DA_BESTA } from './estatuaDeBesta'
import { ESPESSURA_DA_TAMPA_DO_SARCOFAGO } from './sarcofagoEntreaberto'
import { ESPESSURA_DA_TAMPA_DO_SARCOFAGO_DE_BRONZE } from './sarcofagoDeBronze'
import { ESPESSURA_DO_CAPITEL_DA_PILASTRA } from './pilastraQuadrada'
import { ESPESSURA_DO_TAMPO_DA_MESINHA } from './mesinhaDeCela'
import { ESPESSURA_DAS_PECAS_DO_CHUVEIRO_COLETIVO } from './chuveiroColetivo'
import { ESPESSURA_DO_COLCHAO_DO_LEITO } from './leitoHospitalar'
import { ESPESSURA_DO_TAMPO_DA_MESA_COM_COMPUTADOR } from './mesaComComputador'
import { ESPESSURA_DA_CORNIJA } from './estatua'
import { ESPESSURA_DA_FIADA } from './mausoleu'
import { ESPESSURA_DA_BANCA } from './bancaDeFrutas'
import { ESPESSURA_DO_TAMPO_DA_BANCADA } from './bancadaDeFerramentas'
import { ESPESSURA_DO_COCHO } from './cocho'
import { ESPESSURA_DA_CAIXA_DO_CARRINHO } from './carrinhoDeMina'
import { ESPESSURA_DA_TRAVE_DA_ESCORA } from './escoraDeMina'
import { ESPESSURA_DAS_TRAVESSAS_DO_BIOMBO } from './biombo'
import { ALTURA_DA_VELA_DO_CANDELABRO } from './candelabroDeChao'
import { ESPESSURA_DA_BORDA_DA_BANHEIRA } from './banheira'
import { ESPESSURA_DO_LAVATORIO } from './lavatorioComJarro'
import { ESPESSURA_DA_TABUA_DA_PRATELEIRA_DE_POTES } from './prateleiraDePotes'
import { ESPESSURA_DO_TAMPO_DA_MESA_DE_CORTE } from './mesaDeCorte'
import { ESPESSURA_DA_TRAVE_DO_GANCHO } from './ganchoComCarne'
import { ESPESSURA_DA_FIADA_DO_MURO } from './muroBaixoDePedra'
import { ESPESSURA_DA_ESPIRA } from './colmeia'
import { ESPESSURA_DA_VIGA_DO_POTRO } from './potroDeTortura'
import { ESPESSURA_DA_TOCHA_DE_PAREDE } from './tochaDeParede'
import { ALTURA_DO_CESTO_DA_TOCHA } from './tochaDePe'
import { ESPESSURA_DA_FIADA_DA_TORRE } from './torreDePedra'
import { ESPESSURA_DA_TORRE_DE_VIGIA } from './torreDeVigia'
import { ESPESSURA_DA_SANEFA_DO_DOSSEL } from './camaDeDossel'
import { ALTURA_DA_VELA_DO_LUSTRE } from './lustreDeVelas'
import { ESPESSURA_DA_FIADA_DE_SACOS } from './sacosDeAreia'
import { ESPESSURA_DO_TAMBOR_DO_HOLOFOTE } from './holofote'
import { ESPESSURA_DA_REDE_DE_CAMUFLAGEM } from './redeDeCamuflagem'
import { ESPESSURA_DA_BANDEIRA } from './mastroComBandeira'
import { ESPESSURA_DA_COPA_DA_LARANJEIRA } from './laranjeiraEmCanteiro'
import { ESPESSURA_DO_TELHADO_DA_LANTERNA } from './lanternaDePedra'
import { ESPESSURA_DO_TANQUE_DO_AQUARIO } from './aquario'
import { ESPESSURA_DO_GLOBO } from './globoTerrestre'
import { ESPESSURA_DO_PEBOLIM } from './pebolim'
import { ESPESSURA_DA_TRAVE_DE_AMARRAR } from './posteDeAmarrarCavalos'
import { ESPESSURA_DO_RELOGIO_DE_SOL } from './relogioDeSol'
import { ESPESSURA_DO_SINO } from './sinoNoSuporte'
import { ESPESSURA_DA_FIADA_DO_PORTAO } from './portaoComGradeLevadica'
import { ESPESSURA_DA_FIADA_DA_TORRE_DE_CERCO } from './torreDeCerco'
import { ESPESSURA_DA_FATIA_DA_ESTATUA } from './estatuaEquestre'
import { ESPESSURA_DO_FUSTE_DO_OBELISCO } from './obelisco'
import { ESPESSURA_DA_TRAVE_DA_FORCA } from './forcaComCadafalso'
import { ESPESSURA_DA_FIADA_DO_SINO } from './torreDoSino'
import { ESPESSURA_DO_BEIRAL_DA_GUARITA } from './guarita'
import { ESPESSURA_DA_LAJE_DO_BUNKER } from './bunkerDeConcreto'
import { ESPESSURA_DA_CANTONEIRA_DO_CONTEINER } from './conteiner'
import { ESPESSURA_DA_AGUA_DA_TENDA_MILITAR } from './tendaMilitar'
import { ESPESSURA_DA_CAIXA_D_AGUA } from './caixaDAguaElevada'
import { ESPESSURA_DA_TORRE_DE_RADIO } from './torreDeRadio'
import { ESPESSURA_DA_FATIA_DO_TANQUE } from './tanqueDeCombustivel'
import { ESPESSURA_DO_FAROL } from './farol'
import { ESPESSURA_DO_CORETO } from './coreto'
import { ESPESSURA_DO_GUINDASTE } from './guindasteDePorto'
import { ESPESSURA_DO_POSTE_COM_RELOGIO } from './posteComRelogio'
import { ESPESSURA_DO_QUIOSQUE } from './quiosque'
import { ESPESSURA_DA_RODA_DAGUA } from './rodaDagua'
import { ESPESSURA_DO_POMBAL } from './pombal'
import { ESPESSURA_DA_BAIA } from './baiaDeCavalo'
import { ESPESSURA_DO_SILO } from './siloDeGraos'
import { ESPESSURA_DA_TABUA_DO_CHIQUEIRO } from './chiqueiroCercado'
import { ESPESSURA_DA_BORDA_DO_VASO_MODERNO } from './vasoSanitarioModerno'
import { ESPESSURA_DA_BORDA_DO_BIDE } from './bide'
import { ESPESSURA_DO_TAMPO_DA_MESA_DE_AUTOPSIA } from './mesaDeAutopsia'
import { ESPESSURA_DA_MACA } from './macaComLencol'
import { ESPESSURA_DO_TAMBOR_DO_ESTERILIZADOR } from './esterilizador'
import { ESPESSURA_DA_CUPULA_DA_LUMINARIA } from './luminariaArticulada'
import { ESPESSURA_DA_BANDEJA } from './bandejaDeInstrumentos'
import { ESPESSURA_DO_TAMPO_DA_MESA_DE_LABORATORIO } from './mesaDeLaboratorio'
import { ESPESSURA_DO_ASSENTO_GIRATORIO } from './cadeiraGiratoria'
import { ESPESSURA_DA_MAQUINA_DE_ESCREVER } from './maquinaDeEscrever'
import { ESPESSURA_DA_LAJE } from './lajeDeSacrificio'
import { ESPESSURA_DA_TAMPA_DO_TUMULO } from './tumuloDePedra'
import { ESPESSURA_DA_BANCA_DE_ESPECIARIAS } from './barracaDeEspeciarias'
import { ALTURA_DA_OSSADA_GIGANTE_EM_CASAS } from './ossadaGigante'
import { contato, type Cena, type CriarPeca, type CurvaY, type MaterialDaPeca, type Peca, type Sombra } from './motor'

/** A frente recebe menos luz que o tampo: o `FRENTE` do protótipo (`objetos.js:654`). */
export const TOM_DA_FRENTE = 0.74
/** Espessura padrão da beirada de um tampo solto (px do protótipo): a tábua grossa do tampo da mesa. */
export const ESPESSURA_DO_TAMPO = 0.06 * G
/** Força do contato da base com o chão na 3/4 (a sombra de baixo, firme, no pé). */
const FORCA_DA_SOMBRA_DE_BAIXO = 0.34
/** A sombra de baixo das pilhas de troncos e de feno, mais forte: quase toda ela fica debaixo da pilha. */
const FORCA_DA_SOMBRA_DAS_PILHAS = 0.38

export type ModoDoTresQuartos = 'derivado' | 'em-pe'

export interface PerfilDoTresQuartos {
  readonly modo: ModoDoTresQuartos
  /** Quanto sobe a peça que não está em cima de nenhuma estrutura (px do protótipo): a lenha da fogueira. */
  readonly alturaSolta?: number
  /** Espessura da beirada de cada tampo solto (px do protótipo). */
  readonly espessura?: number
  /** Poste de ferro no meio (o lampião), com este raio (px do protótipo), do chão ao tampo mais alto. */
  readonly poste?: number
  /**
   * A sombra sobe junto com as peças soltas (`alturaSolta`): a mesa posta,
   * cuja sombra cai no tampo da mesa, e não no chão debaixo dela.
   */
  readonly sombrasSobem?: boolean
  /** Força da sombra de baixo do móvel em pé, no lugar de `FORCA_DA_SOMBRA_DE_BAIXO` (as pilhas baixas e largas). */
  readonly forcaDaSombraDeBaixo?: number
  /**
   * A 3/4 é desenhada pelo PRÓPRIO montador (lê `c.vista`): a cena chega pronta e passa sem mudança. A montanha
   * (16/11/2026): a 3/4 dela é o relevo projetado, liso; de tampos empilhados ela saía em degraus e levava 7,9 s.
   */
  readonly propria?: true
}

/**
 * Quanto a MESA POSTA (os Pratos) sobe na 3/4, em px do protótipo: entre o
 * tampo da mesa (0,5 casa) e o do balcão (0,62), a menos de 4 px de cada um.
 */
export const ALTURA_DA_MESA_POSTA = 0.56 * G

const DERIVADO: PerfilDoTresQuartos = { modo: 'derivado' }
const EM_PE: PerfilDoTresQuartos = { modo: 'em-pe' }

/** O perfil de cada tipo do catálogo. Um tipo novo no catálogo sem perfil não compila. */
export const PERFIS: Readonly<Record<TipoMobilia, PerfilDoTresQuartos>> = {
  // O barril da 3/4 é desenhado à parte (15/11/2026, "quero um rework do barril"): o corpo bojudo com os aros em
  // arco, guardado em fatias penduradas em pinos, como a pipa deitada dos barris deitados (`barril.ts`). Sem
  // beirada, como eles: com a padrão cada pino ganharia um fio de madeira para baixo.
  barril: { modo: 'derivado', espessura: 0 },
  caixa: DERIVADO,
  // O baú tem a frente desenhada em faixas (15/11/2026): o perfil sem beirada fica junto da geladeira, logo abaixo.
  bau: { modo: 'derivado', espessura: 0 },
  catre: DERIVADO,
  mesa: DERIVADO,
  cadeira: DERIVADO,
  cerca: DERIVADO,
  armario: DERIVADO,
  aparador: DERIVADO,
  fogueira: { modo: 'derivado', alturaSolta: ALTURA_DA_LENHA_EM_TRES_QUARTOS },
  // O tapete sobe a espessura dele inteiro, franja junto (a franja fica fora do corpo).
  tapete: { modo: 'derivado', alturaSolta: SOMBRA_DO_TAPETE.z },
  mesaQuadrada: DERIVADO,
  mesaRedonda: DERIVADO,
  // A lápide, o quadro e a barraca já são desenhados de frente, em pé (folha da MT4).
  lapide: EM_PE,
  vaso: DERIVADO,
  lampiao: { modo: 'derivado', poste: 0.035 * G },
  quadroDeAvisos: EM_PE,
  poco: DERIVADO,
  barraca: EM_PE,
  // O corpo da carroça é um caixote em cima das rodas: a beirada é a lateral dele.
  carroca: { modo: 'derivado', espessura: 0.3 * G },
  // A sombra da sebe é solta (MT5, para não arrastar), mas a sebe é maciça: a beirada vai até o chão.
  sebe: { modo: 'derivado', espessura: Infinity },
  jardineira: DERIVADO,
  arcoDoPortao: DERIVADO,
  placaDeSeta: DERIVADO,
  tapeteLongo: { modo: 'derivado', alturaSolta: SOMBRA_DO_TAPETE.z },
  // O chão queimado do fogo é rente ao chão, como o tapete sem espessura: nada sobe.
  fogo: DERIVADO,
  // O chão queimado do muro de fogo (15/11/2026), rente ao chão como o do fogo.
  muroDeFogo: DERIVADO,
  // Móveis de casa (28/10/2026): as alturas saem das sombras de cada um, como o armário.
  fogao: DERIVADO,
  // A geladeira de inox, o baú e o balcão (15/11/2026, "o 3/4 do baú é estranho", "o balcão em 3/4 fica estranho") têm
  // a frente desenhada em faixas, como o guarda-roupa: as portas, as cintas e o fecho, e os painéis do balcão. Sem
  // beirada: a faixa de baixo começa no chão (a grade da geladeira, o pé das cintas) e a barra de pé do balcão, um
  // tampo solto na altura dela, sobe sem ganhar uma tira de latão por baixo.
  geladeira: { modo: 'derivado', espessura: 0 },
  // A pia moderna (15/11/2026) também: o armário de baixo é a frente em faixas e as duas âncoras da torneira (a de
  // cima, escondida pela bancada, e a em pé, pintada por último) são tampos soltos de um ponto, que não pintam nada.
  pia: { modo: 'derivado', espessura: 0 },
  balcao: { modo: 'derivado', espessura: 0 },
  // A mesa posta sobe a altura do tampo, com a sombra junto: ela está em cima da mesa.
  pratos: { modo: 'derivado', alturaSolta: ALTURA_DA_MESA_POSTA, sombrasSobem: true },
  privada: DERIVADO,
  sofa: DERIVADO,
  poltrona: DERIVADO,
  // Lareira e oficina (29/10/2026). O lar da lareira não está em nenhuma estrutura: fica no chão, entre as
  // ombreiras, e a chama não sobe; a cova da fornalha está na bancada e sobe com ela (`deslocamentoDaChama`).
  lareira: DERIVADO,
  fornalha: DERIVADO,
  // A bigorna fica como de cima: a 3/4 sobe cada peça pela estrutura que contém o meio dela, e o meio do
  // toco está debaixo da mesa da bigorna; derivada, a silhueta inteira varria até o chão e virava uma pílula.
  bigorna: EM_PE,
  balde: DERIVADO,
  // Troncos e feno (29/10/2026) ficam como de cima, como a bigorna: derivados, a pilha inteira subia num
  // bloco e a frente varrida (lisa, sem as toras nem os fardos) virava uma tábua chapada embaixo.
  // A pilha é baixa e larga: a sombra de baixo some quase toda debaixo das toras e dos fardos, então vai
  // mais forte (31/10/2026, aprovado no antes/depois) para a pilha assentar no chão.
  troncos: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  feno: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // O chafariz (02/11/2026) fica como de cima, como a bigorna: a 3/4 sobe cada peça pela estrutura que
  // contém o meio dela, e o meio da água da bacia é o meio do prato; derivado, a bacia inteira subia com
  // a coluna. Em pé, o jato animado também fica no lugar (sem deslocamento, como a chama da lareira).
  chafariz: EM_PE,
  // Os objetos de vento (02/11/2026) ficam como de cima: a imagem é só a base (os pés, a torre redonda, o
  // palito), e o que é alto (a roda, as velas, o papel) já fica em pé na camada animada.
  cataVento: EM_PE,
  moinho: EM_PE,
  cataVentoBrinquedo: EM_PE,
  // A ponte (03/11/2026): o perfil em pé, como o chafariz e os objetos de vento.
  ponte: EM_PE,
  // O cemitério (07/11/2026): o monte de terra e os caixões são blocos baixos e cheios, como a caixa e o baú.
  cova: DERIVADO,
  caixao: DERIVADO,
  caixaoAberto: DERIVADO,
  // Destroços e sucata (10/11/2026) ficam como de cima, como os troncos e o feno: são pilhas baixas e largas
  // de peças soltas, e derivadas subiam num bloco com a frente varrida lisa.
  destrocosDeMadeira: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  sucataChapas: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  sucataEngrenagens: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  sucataTambores: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // O campinho (10/11/2026) é chão: o gramado e a rede ficam onde estão, e só as traves sobem (os postes
  // são colunas e o travessão, o tampo no ar, pelas sombras que o desenho de cima declara).
  campinho: DERIVADO,
  // Lote 1 dos 95 objetos novos (11/11/2026). O boneco de treino já é desenhado em pé, de frente, como a lápide.
  bonecoDeTreino: EM_PE,
  // O pilar e o altar sobem pelas sombras, com a beirada do capitel e a do tampo na espessura que cada
  // desenho exporta: com a padrão (0,06 casa) os gomos do fuste apareciam soltos debaixo do capitel, e o
  // pano que cai pela frente do altar encolhia.
  pilar: { modo: 'derivado', espessura: ESPESSURA_DO_CAPITEL },
  altar: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DO_ALTAR },
  // A estante sobe pelas sombras: cada prateleira tem a própria fresta (um tampo fino no ar, sem sombra) e
  // sobe para a altura dela, então a frente mostra os livros, e não a madeira lisa que a 3/4 varreria.
  estanteDeLivros: DERIVADO,
  // Os sacos de grão ficam como de cima, como os troncos e o feno: uma pilha baixa e larga.
  sacosDeGrao: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  bancoDePraca: DERIVADO,
  // Os escombros de pedra ficam como de cima, como os destroços e as sucatas: blocos soltos num monte baixo.
  escombrosDePedra: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // O canhão fica como de cima, como a bigorna: derivado, o cano inteiro varria até o chão e virava uma
  // pílula, e a corda subia junto com a carreta.
  canhao: EM_PE,
  // Lote 2 dos 95 objetos novos (11/11/2026). O guarda-roupa sobe pelas sombras: a frente é desenhada em
  // faixas, cada uma com a fresta dela (como as prateleiras da estante), então mostra as portas e os
  // puxadores, e não a madeira lisa que a 3/4 varreria.
  guardaRoupa: DERIVADO,
  // O caldeirão sobe pelas sombras: um pino sobe o bojo e outro, a boca; o fogo fica no chão, debaixo dele.
  caldeirao: DERIVADO,
  // O forno de pão sobe pelas sombras, com a beirada das aduelas do arco na espessura que o desenho exporta:
  // com a padrão (0,06 casa) o arco saía fino demais e a boca perdia a volta. O lar não está em nenhuma
  // estrutura: fica no chão, e a chama não sobe (`deslocamentoDaChama`), como na lareira.
  fornoDePao: { modo: 'derivado', espessura: ESPESSURA_DO_ARCO_DO_FORNO },
  // A prateleira de depósito também tem a frente em faixas, mas ela começa rente ao chão (os pés e o vão
  // escuro debaixo da prateleira de baixo): com a beirada padrão dos tampos soltos, a da faixa de baixo caía
  // no chão, na frente da prateleira, como uma tira de madeira lisa. Sem beirada nenhuma.
  prateleiraDeDeposito: { modo: 'derivado', espessura: 0 },
  // A estátua e o mausoléu sobem pelas sombras, com a beirada dos tampos na espessura que cada desenho
  // exporta: com a padrão, o tronco da figura (faixas empilhadas) e as fiadas da fachada, o telhado e a
  // porta do mausoléu ficavam com vãos.
  estatua: { modo: 'derivado', espessura: ESPESSURA_DA_CORNIJA },
  // As pedras e rochas ficam como de cima, como os escombros de pedra: um monte baixo e largo.
  pedrasERochas: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  mausoleu: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA },
  // O alvo já é desenhado em pé, de frente, como o boneco de treino (de cima o disco seria um risco).
  alvoDeArcoEFlecha: EM_PE,
  // Lote 3 dos 95 objetos novos (11/11/2026). A banca de frutas são dois degraus (dois tampos soltos, o de
  // trás 0,28 casa mais alto), e a beirada de cada um é essa diferença, que o desenho exporta: a do degrau de
  // trás desce exatamente até o tampo do da frente. Com a padrão (0,06 casa) o chão aparecia entre os dois.
  bancaDeFrutas: { modo: 'derivado', espessura: ESPESSURA_DA_BANCA },
  // O pano do toldo é um tampo solto na altura das estacas, e cada estaca, uma coluna. A sanefa que cai da
  // beira da frente é desenhada pelo próprio toldo (a faixa listrada e os gomos, numa fresta um pouco mais
  // baixa que o pano): sem beirada nenhuma, ou saía por baixo da sanefa uma tira lisa de uma cor só.
  toldoListrado: { modo: 'derivado', espessura: 0 },
  // O tampo da bancada é uma prancha grossa, na espessura que o desenho exporta: com a padrão ele saía fino
  // como o de uma mesa de jantar, e a tábua da prateleira de baixo também.
  bancadaDeFerramentas: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DA_BANCADA },
  // A roda da pedra de amolar e as armas do suporte são desenhadas de frente e guardadas em fatias, cada uma
  // presa a uma âncora (um tampo solto de um quarto de px, sem sombra): com a beirada padrão cada âncora
  // ganharia um fio de 3 px debaixo dela. Sem beirada nenhuma, como a prateleira de depósito.
  pedraDeAmolar: { modo: 'derivado', espessura: 0 },
  suporteDeArmas: { modo: 'derivado', espessura: 0 },
  // O espantalho já é desenhado em pé, de frente, como o boneco de treino (de cima seria um chapéu numa cruz).
  espantalho: EM_PE,
  // O cocho é um tampo solto na altura da borda, sobre os tocos dos pés, e a beirada dele é a altura do corpo
  // do tronco, que o desenho exporta (como a lateral da carroça): com a padrão a água boiava numa tábua fina.
  cocho: { modo: 'derivado', espessura: ESPESSURA_DO_COCHO },
  // Os ossos são rentes ao chão e espalhados, e não uma pilha: o esqueleto sobe inteiro a espessura de um
  // osso e a sombra fica onde está (nenhuma sombra deles tem altura). Em pé, a sombra de baixo saía como uma
  // faixa escura solta debaixo do esqueleto inteiro.
  ossos: { modo: 'derivado', alturaSolta: 0.03 * G },
  // A antena sobe pelas sombras: o prato é o tampo no ar e o mastro, a coluna da mesma altura. A beirada são
  // as costas do prato: com 0,16 casa ele lia como uma panela de parede reta.
  antenaParabolica: { modo: 'derivado', espessura: 0.09 * G },
  // Lote 4 dos 95 objetos novos (11/11/2026). A escrivaninha, o criado-mudo e a cama de casal têm a frente
  // (as gavetas; na cama, a face da cabeceira, a da peseira e a frente dos postes) desenhada de frente e
  // guardada debaixo do tampo ou das cobertas, com a fresta dela (um tampo solto de um quarto de px, sem
  // sombra), e ela começa rente ao chão: com a beirada padrão dos tampos soltos, a da fresta caía no chão
  // como uma tira de madeira lisa (e, na cabeceira da cama, por cima da quina dela). Sem beirada nenhuma,
  // como a prateleira de depósito.
  escrivaninha: { modo: 'derivado', espessura: 0 },
  criadoMudo: { modo: 'derivado', espessura: 0 },
  camaDeCasal: { modo: 'derivado', espessura: 0 },
  // O berço sobe pelas sombras, com a beirada padrão.
  berco: DERIVADO,
  // Cada pé da banqueta é inclinado e sobe em fatias finas (um tampo solto por fatia): com a beirada padrão
  // cada fatia ganhava uma beirada reta e o pé virava uma escada de anéis. Sem beirada o pé sai liso; a
  // espessura do assento é uma peça do desenho.
  banqueta: { modo: 'derivado', espessura: 0 },
  // As travessas do biombo e cada ponto do bordado são tampos soltos numa raia fina, e a altura de cada um
  // na tela é a beirada mais a raia: com a padrão as travessas e as ondas saíam com o dobro da grossura. A
  // beirada é a que o desenho exporta.
  biombo: { modo: 'derivado', espessura: ESPESSURA_DAS_TRAVESSAS_DO_BIOMBO },
  // O piano sobe pelas sombras: a frente (os painéis, a tampa das teclas, o rodapé) é desenhada de frente e
  // fatiada, cada faixa com a fresta dela, como a do guarda-roupa; o teclado e o banquinho são tampos soltos,
  // e a beirada padrão é a grossura do leito das teclas e a do assento (o `BEIRADA` de `piano.ts` a repete).
  piano: DERIVADO,
  // Cada vela do candelabro é um tampo solto na altura do alto dela, e a beirada do tampo é o corpo de cera,
  // na altura que o desenho exporta: com a padrão as velas saíam tocos de 3 px. Os nós do mastro são tampos
  // sem peça e têm a mesma altura.
  candelabroDeChao: { modo: 'derivado', espessura: ALTURA_DA_VELA_DO_CANDELABRO },
  // Lote 5 dos 95 objetos novos (11/11/2026), a cozinha e o banheiro: nenhum serve com a beirada padrão. A
  // borda roliça da banheira é um tampo solto por cima do bojo (a coluna), e a toalha que cai pela frente é
  // outro, fino, colado nela: os dois descem a grossura da borda, que o desenho exporta.
  banheira: { modo: 'derivado', espessura: ESPESSURA_DA_BORDA_DA_BANHEIRA },
  // Os dois aros de ferro da frente da tina são tampos soltos e finos (a metade da frente de cada anel, na
  // altura dele, sem sombra): com a beirada padrão cada aro engrossaria 3 px para baixo. Sem beirada nenhuma.
  tinaDeMadeira: { modo: 'derivado', espessura: 0 },
  // A beirada do lavatório serve à saia do tampo, ao espaldar (um tampo solto uma beirada acima do tampo) e à
  // queda da toalha na barra da frente: com a padrão a mesinha virava uma tábua fina, o espaldar ficava solto
  // no ar e a toalha encolhia. É a que o desenho exporta.
  lavatorioComJarro: { modo: 'derivado', espessura: ESPESSURA_DO_LAVATORIO },
  // A prateleira de potes, a mesa de corte e o gancho desenham as peças de uma vista só (a de cima some quando
  // a 3/4 a sobe; a da frente só aparece subida) e prendem a ordem em âncoras de um ponto, que nunca pintam:
  // os três contam com a 3/4 subindo cada peça pelo `dy` dela (`cenaEmTresQuartos`). A beirada de cada um é a
  // que o desenho exporta: a grossura da tábua de cima da prateleira (a de baixo é desenhada com a mesma), o
  // bloco de açougueiro da mesa (com a padrão saía fino como o de uma mesa de jantar) e a trave do gancho (com
  // a padrão, fina como uma ripa).
  prateleiraDePotes: { modo: 'derivado', espessura: ESPESSURA_DA_TABUA_DA_PRATELEIRA_DE_POTES },
  mesaDeCorte: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DA_MESA_DE_CORTE },
  ganchoComCarne: { modo: 'derivado', espessura: ESPESSURA_DA_TRAVE_DO_GANCHO },
  // Lote 6 dos 95 objetos novos (11/11/2026), a armazenagem. A pilha de caixas fica como de cima, como os
  // sacos de grão: derivada, cada caixote de cima subiria como coluna desde o chão e taparia o de baixo.
  pilhaDeCaixas: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // O barril da 3/4 é desenhado à parte e guardado em fatias debaixo do dorso, cada fatia pendurada num pino
  // (um tampo solto do tamanho de um ponto, sem sombra; `pipaDeitada.ts`); no tonel também a torneira, os
  // degraus e a escadinha guardada. Com a beirada padrão cada pino ganharia um fio de madeira de 3 px para
  // baixo: sem beirada nenhuma, e não o derivado puro.
  barrisDeitados: { modo: 'derivado', espessura: 0 },
  tonelDeAdega: { modo: 'derivado', espessura: 0 },
  // As ânforas, o cesto e o cofre sobem pelas sombras e penduram o que fica guardado debaixo do tampo em
  // pinos sem tamanho nem tinta (`forca: 0`): a beirada que a 3/4 dá ao tampo solto não pinta nada, e o
  // derivado puro serve. Três pinos por ânfora em pé (o corpo de baixo, guardado debaixo do bojo, o bojo e a
  // boca); a tombada não tem pino e fica no chão. No cesto a parede que a 3/4 varre sai na palha trançada do
  // motor (o vime é da classe palha), a ponta do pano que cai pela frente fica guardada debaixo da boca, num
  // pino, e as alças têm uma estrutura solta sem sombra, que lhes dá a grossura. No cofre o corpo e a porta
  // saliente são duas colunas (o canudo da dobradiça é da coluna da porta); a porta é desenhada de frente e
  // fica guardada debaixo do tampo, um pino por peça, como a frente do criado-mudo, e a roda e a alavanca
  // vistas de cima têm os pinos delas, na altura dos eixos.
  anforasDeBarro: DERIVADO,
  cestoDeVime: DERIVADO,
  cofre: DERIVADO,
  // Lote 7 dos 95 objetos novos (11/11/2026), a rua e o jardim. No varal, na horta e no canteiro o que sobe
  // (as faixas da roupa, a cabeça dos repolhos, a rama das cenouras, os andares do tomateiro, as moitas, as
  // borboletas) sobe preso a um pino ou a uma fresta, um tampo solto minúsculo e sem sombra escondido debaixo
  // da própria peça: com a beirada padrão dos tampos soltos cada pino ganharia um toco de 3 px debaixo dele.
  // Sem beirada nenhuma, e não o derivado puro.
  varalDeRoupa: { modo: 'derivado', espessura: 0 },
  horta: { modo: 'derivado', espessura: 0 },
  canteiroDeFlores: { modo: 'derivado', espessura: 0 },
  // Cada pedra da face do muro é um tampo solto raso, sem peça (como as fiadas da fachada do mausoléu), e a
  // beirada dele é a face da pedra, da altura de uma fiada, que o desenho exporta: com a padrão sobrava um vão
  // escuro entre as fiadas.
  muroBaixoDePedra: { modo: 'derivado', espessura: ESPESSURA_DA_FIADA_DO_MURO },
  // O toco sobe pelas sombras: o tronco é uma coluna (o contorno da casca) e cada cogumelo, um pé com o chapéu
  // (um tampo solto, com a beirada padrão); as raízes ficam no chão.
  tocoDeArvore: DERIVADO,
  // O carrinho fica como de cima, como o canhão: derivado, a roda (uma tira no chão) viraria um bloco varrido
  // e os cabos ficariam deitados na terra debaixo da caçamba.
  carrinhoDeMao: EM_PE,
  // Na placa o poste é uma coluna de verdade; o braço, as correntes e a face da tabuleta são desenhados de
  // frente e guardados em fatias, cada uma presa a uma âncora, como a pedra de amolar: sem beirada nenhuma.
  placaDeLoja: { modo: 'derivado', espessura: 0 },
  // Lote 8 dos 95 objetos novos (11/11/2026), o cemitério. A cruz, o anjo e a pá já são desenhados em pé, de
  // frente, como a lápide e o espantalho: de cima a cruz seria um risco e o anjo, um borrão de asas.
  cruzDeMadeira: EM_PE,
  anjoDePedra: EM_PE,
  // A cerca de ferro sobe pelas sombras, com a beirada padrão: cada barra e cada pilarete são colunas, e a
  // lança, as travessas e a capa do pilarete são tampos soltos cujo corpo é a beirada.
  cercaDeFerro: DERIVADO,
  paCravada: EM_PE,
  // As velas também: cada vela é uma coluna de cera, a tigela e o pão são colunas baixas e o pano, as flores,
  // as moedas e as poças de cera ficam no chão.
  velasEOferendas: DERIVADO,
  // Na árvore seca o tronco é a coluna e a copa, um tampo solto na altura da árvore com a forma dos próprios
  // galhos: com a beirada padrão cada galho ganhava uma laje grossa por baixo. A beirada é a de um galho,
  // 0,025 casa.
  arvoreSeca: { modo: 'derivado', espessura: 0.025 * G },
  // Lote 9 dos 95 objetos novos (11/11/2026), a feira. Na balança de mercador o caixote é derivado, com a
  // beirada padrão (a 3/4 sobe o tampo e varre a frente); a balança, os pesos e as moedas são desenhados duas
  // vezes, presos às âncoras do gancho com carne (um ponto só, sem sombra), e só os de frente aparecem na 3/4.
  balancaDeMercador: DERIVADO,
  // A tenda e a gaiola são montadas inteiras pelas âncoras, cada peça de uma vista só (a de frente só aparece na
  // 3/4), e não têm caixote derivado: sem beirada nenhuma, como o toldo, o perfil com que a folha do desenhista
  // passou no portão.
  tendaDeAdivinha: { modo: 'derivado', espessura: 0 },
  gaiolaComAves: { modo: 'derivado', espessura: 0 },
  // Nos rolos a mesa é um tampo solto sobre quatro pés, o pano que cai da beira é uma coluna estreita na quina
  // da frente e cada ripa do caixote é uma coluna: a beirada padrão é a espessura do tampo da mesa.
  rolosDeTecido: DERIVADO,
  // O palco mora no chão, como o campinho, mas o tablado sobe de verdade: duas faixas soltas (a de trás com as
  // três primeiras tábuas, para o banquinho sair entre elas) e a cortina do fundo em doze pregas, cada uma uma
  // coluna.
  palcoDeBardo: DERIVADO,
  // O barril de peixe é uma coluna da altura do barril, com o peixe na boca, e a tampa encostada, uma coluna
  // mais baixa na frente dele; o puçá e os respingos ficam no chão.
  barrilDePeixe: DERIVADO,
  // Lote 10 dos 95 objetos novos (11/11/2026), a oficina e a fazenda. O fole fica como de cima, como o canhão e
  // a bigorna: derivado (provado com parede de 0,16 e de 0,08 casa), o corpo subia como um bloco no ar e as
  // pontas do cavalete ficavam soltas embaixo, como pernas.
  fole: EM_PE,
  // O manequim já é desenhado em pé, de frente, como o boneco de treino: visto de cima seria um disco de aço.
  manequimComArmadura: EM_PE,
  // A pilha de lingotes fica como de cima, como as outras pilhas: derivada, as barras da camada do meio cujo
  // meio cai debaixo da camada de cima subiriam junto com ela e sairiam do lugar das vizinhas.
  pilhaDeLingotes: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // A serra fica como de cima, como o carrinho de mão e o canhão: derivada, a tora viraria um bloco varrido até
  // o chão por cima dos cavaletes.
  serra: EM_PE,
  // No galinheiro cada tábua do telhado é um tampo solto (a beirada padrão é a face da tábua), os pés e os
  // mourões são colunas, a rampa desce em lances e a parede da frente, desenhada de frente, sobe num pino na
  // altura do piso. A colmeia sobe em voltas de palha, um tampo por volta, e a beirada é a grossura do rolo, que
  // o desenho exporta.
  galinheiro: DERIVADO,
  colmeia: { modo: 'derivado', espessura: ESPESSURA_DA_ESPIRA },
  // O arado fica como de cima: derivado, o timão e as rabiças, que sobem no ar, ficariam rentes ao chão e soltos
  // do corpo.
  arado: EM_PE,
  // O toco com machado sobe pelas sombras: o cepo é uma coluna baixa e cada acha, uma colunazinha; os cavacos e
  // as lascas ficam no chão, e as peças do machado vão presas ao meio do cepo, para subirem com o topo.
  tocoComMachado: DERIVADO,
  // A plantação mora no chão e é rente, como o fogo: nenhuma sombra dela tem altura, então nada sobe e a 3/4 sai
  // igual à vista de cima (`tresQuartos.test.ts` a dispensa das regras de subir, na lista dos rentes).
  plantacaoEmFileiras: DERIVADO,
  // Lote 11 dos 95 objetos novos (11/11/2026), os destroços e o esporte. A carroça quebrada e a viga caída ficam
  // como de cima, com a sombra de baixo das pilhas, como os destroços de madeira. A carroça inteira sobe
  // derivada, mas a quebrada tem metade no chão (a roda deitada, as tábuas, o grão, o saco caído e o caixote); a
  // viga é rente ao chão e espalhada. Derivados, as tábuas, as telhas, as lascas e o pó subiriam junto como um bloco.
  carrocaQuebrada: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // O barril quebrado foi refeito em 16/11/2026 como o barril de pé arrebentado (`barrilQuebrado.ts`): o toco
  // que ficou de pé é desenhado à parte, em fatias penduradas em pinos, como o barril. Sem beirada, como ele; os
  // cacos do chão sobem só a grossura deles (as aduelas caídas) ou nada (a palha, as lascas e os aros).
  barrilQuebrado: { modo: 'derivado', espessura: 0 },
  // A caixa quebrada (16/11/2026) sobe como a caixa: cada trecho de parede e cada pilarete é uma coluna com a altura
  // dele, e os pedaços da tampa, da parede e as tábuas do chão, colunas baixas (`caixaQuebrada.ts`).
  caixaQuebrada: DERIVADO,
  vigaCaida: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  // A armadura enferrujada é rente ao chão e espalhada, como os ossos: as peças sobem inteiras a espessura de
  // uma placa de aço e a sombra fica onde está.
  armaduraEnferrujada: { modo: 'derivado', alturaSolta: 0.035 * G },
  // Na mesa de jogo, como na banqueta, os pés dos banquinhos são inclinados e sobem em fatias (um tampo solto
  // por fatia): sem beirada eles saem lisos. Nenhum pé de banquinho passa debaixo do tampo da mesa, senão
  // subiria com ela.
  mesaDeJogo: { modo: 'derivado', espessura: 0 },
  // O ringue mora no chão, como o palco de bardo, mas sobe de verdade: as cordas, as almofadas e os aros do
  // balde sobem em pinos (tampos soltos do tamanho de um ponto) e com beirada pintariam um risco de madeira,
  // como na prateleira de depósito. O tablado é coluna, partida em cinco faixas de norte a sul.
  ringueDeLuta: { modo: 'derivado', espessura: 0 },
  // No balanço, como na banqueta e no varal, os troncos dos cavaletes e as cordas sobem em fatias: sem beirada.
  balanco: { modo: 'derivado', espessura: 0 },
  // Na mesa de sinuca a beirada é a saia de madeira, e TEM de ser a `ESPESSURA_DA_SAIA` de `mesaDeSinuca.ts`
  // (0,13 casa): os pés torneados, o friso e as redes das caçapas da frente são desenhados contando com ela. Se
  // mudar uma, muda a outra.
  mesaDeSinuca: { modo: 'derivado', espessura: 0.13 * G },
  // Lote 12 dos 95 objetos novos (11/11/2026), o porto e o navio. A âncora fica como de cima, como o canhão: é
  // ferro deitado no chão, redondo e baixo, e derivada a haste e os braços virariam colunas de pé. O timão é
  // desenhado de frente, como o alvo de arco e flecha, e a 3/4 só põe a sombra de baixo.
  ancora: EM_PE,
  // As cordas enroladas estão no chão, como o feno e os troncos: em pé com a sombra de baixo das pilhas;
  // derivada, cada volta do rolo viraria coluna.
  cordasEnroladas: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS },
  timao: EM_PE,
  // No bote e na rede de pesca a beirada fina é a grossura dos bancos e dos remos, e a da beira debaixo da vara
  // e da boia de vidro, que sobem soltos.
  bote: { modo: 'derivado', espessura: 0.04 * G },
  redeDePesca: { modo: 'derivado', espessura: 0.04 * G },
  // O píer mora no chão, como a ponte, mas as estacas sobem (colunas de 0,46 a 0,6 casa) e o tabuado fica rente.
  // No caixote de peixe só o caixote tem altura, e o que vai dentro sobe com ele.
  pier: DERIVADO,
  caixoteDePeixe: DERIVADO,
  // Lote 15 (11/11/2026). A armadura despedaçada é rente ao chão e espalhada, feita do mesmo jeito que os ossos,
  // e sobe como eles. A armadura de pé é desenhada de frente, como o manequim.
  armaduraDespedacada: { modo: 'derivado', alturaSolta: 0.03 * G },
  armadura: EM_PE,
  // A estátua de cavalo (21/11/2026) é desenhada de frente, como a armadura: a cabeça de perfil em pé no pedestal.
  estatuaDeCavalo: EM_PE,
  estatuaDeCavaloSemPedestal: EM_PE,
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md). O perfil que cada desenhista
  // pediu na ficha do lote.
  cadeiraDeFerro: DERIVADO,
  mesaDeFerro: DERIVADO,
  catreDeFerro: DERIVADO,
  esteiraDePalha: { modo: 'derivado', alturaSolta: 0.03 * G },
  baldeDeDejetos: { modo: 'derivado', espessura: ESPESSURA_DO_ARO_DO_BALDE },
  grilhoesDeParede: { modo: 'derivado', alturaSolta: 0.03 * G },
  bolaDeFerroComCorrente: { modo: 'derivado', alturaSolta: 0.03 * G },
  latrinaDeCela: DERIVADO,
  bancoDePedra: { modo: 'derivado', espessura: ESPESSURA_DO_BANCO_DE_PEDRA },
  mesaDoCarcereiro: DERIVADO,
  quadroDeChaves: DERIVADO,
  jaulaDeChao: { modo: 'derivado', espessura: ESPESSURA_DA_JAULA_DE_CHAO },
  raloDeMasmorra: DERIVADO,
  bauDeFerro: DERIVADO,
  tabuaDePregos: { modo: 'derivado', espessura: ESPESSURA_DA_TABUA_DE_PREGOS },
  cepoDoCarrasco: DERIVADO,
  posteDeAcoite: EM_PE,
  gradeDeCorredor: { modo: 'derivado', espessura: ESPESSURA_DA_GRADE_DE_CORREDOR },
  corpoAmortalhado: DERIVADO,
  pranchaDeTortura: EM_PE,
  braseiroComFerros: DERIVADO,
  fossoDeBrasas: DERIVADO,
  rodaDeTortura: { modo: 'derivado', espessura: ESPESSURA_DA_RODA_DE_TORTURA },
  guilhotina: EM_PE,
  pertencesConfiscados: DERIVADO,
  guinchoDeCorrente: { modo: 'em-pe', forcaDaSombraDeBaixo: 0.1 },
  fossoDoSalao: DERIVADO,
  pilarComBraseiro: { modo: 'derivado', espessura: ESPESSURA_DO_ABACO_DO_PILAR_COM_BRASEIRO },
  lanternaGradeada: { modo: 'derivado', espessura: ESPESSURA_DA_LANTERNA_GRADEADA },
  globoDeLuzRubra: { modo: 'derivado', espessura: 0 },
  seloDeOrbitas: DERIVADO,
  plataformaDeRitual: { modo: 'derivado', espessura: 0 },
  gargula: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DE_BAIXO_DA_GARGULA },
  estatuaDeBesta: { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DE_BAIXO_DA_BESTA },
  estatuaEncapuzada: EM_PE,
  ponteDeCorrente: EM_PE,
  sarcofagoEntreaberto: { modo: 'derivado', espessura: ESPESSURA_DA_TAMPA_DO_SARCOFAGO },
  sarcofagoDeBronze: { modo: 'derivado', espessura: ESPESSURA_DA_TAMPA_DO_SARCOFAGO_DE_BRONZE },
  caixaoDeFerro: DERIVADO,
  lajeTumular: DERIVADO,
  nichoFunerario: EM_PE,
  colunaLisa: DERIVADO,
  pilastraQuadrada: { modo: 'derivado', espessura: ESPESSURA_DO_CAPITEL_DA_PILASTRA },
  urnaFuneraria: EM_PE,
  columbario: EM_PE,
  estradoEmMeiaLua: DERIVADO,
  sarcofagoDeCristais: { modo: 'derivado', espessura: 0 },
  relicarioDeCristal: { modo: 'derivado', espessura: 0 },
  lajeTumularAcesa: { modo: 'derivado', espessura: 0 },
  pedestalComCristal: { modo: 'derivado', espessura: 0 },
  arandelaDeCristal: { modo: 'derivado', espessura: 0 },
  braseiroDeChamaFria: { modo: 'derivado', espessura: 0 },
  ossario: EM_PE,
  arcossolio: EM_PE,
  seloDeCristal: DERIVADO,
  ponteDePedraQuebrada: EM_PE,
  ponteDeTabuasQuebrada: EM_PE,
  calcadaSobreAgua: DERIVADO,
  muroEmRuina: { modo: 'derivado', espessura: 0 },
  pedestalEntalhado: { modo: 'derivado', espessura: 0 },
  colunaComGlifos: { modo: 'derivado', espessura: 0 },
  estelaMaia: { modo: 'derivado', espessura: 0 },
  cabanaDeLajes: { modo: 'derivado', espessura: 0 },
  tanqueComBorda: DERIVADO,
  piramideEmDegraus: { modo: 'derivado', propria: true },
  topoDoTemplo: { modo: 'derivado', propria: true },
  cabecaColossal: { modo: 'derivado', propria: true },
  idoloDourado: EM_PE,
  cascataEmDegraus: { modo: 'derivado', propria: true },
  ponteSobrePilares: { modo: 'derivado', propria: true },
  catreDesarrumado: DERIVADO,
  camaDeCaixotes: EM_PE,
  mesaDeCaixote: DERIVADO,
  cadeiraRemendada: DERIVADO,
  bancoCorrido: DERIVADO,
  cortinaDePassagem: DERIVADO,
  trouxaDeRoupa: EM_PE,
  passarelaDeTabuas: DERIVADO,
  vasoComPiaDeAco: DERIVADO,
  mesinhaDeCela: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DA_MESINHA },
  mesaDePatio: DERIVADO,
  chuveiroColetivo: { modo: 'derivado', espessura: ESPESSURA_DAS_PECAS_DO_CHUVEIRO_COLETIVO },
  armarioDeVestiario: DERIVADO,
  cadeiraDePlastico: DERIVADO,
  maquinaDeLavar: DERIVADO,
  leitoHospitalar: { modo: 'derivado', espessura: ESPESSURA_DO_COLCHAO_DO_LEITO },
  mesaComComputador: { modo: 'derivado', espessura: ESPESSURA_DO_TAMPO_DA_MESA_COM_COMPUTADOR },
  cercaDeAlambrado: DERIVADO,
  arquibancadaDePedra: { modo: 'derivado', espessura: 0 },
  fossoDeArena: DERIVADO,
  balaustradaDeCamarote: { modo: 'derivado', espessura: 0.07 * G },
  pocoDeSangue: DERIVADO,
  velaNoPires: DERIVADO,
  salamandra: { modo: 'derivado', espessura: 0 },
  monteDeEntulho: { modo: 'derivado', espessura: 0.1 * G },
  camaDeTrapos: { modo: 'derivado', espessura: 0.1 * G },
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
}

/** O perfil do móvel nesta vista Frente/Lado: o de Lado já é desenhado em pé. */
export function perfilDoTresQuartos(tipo: TipoMobilia, lado: LadoDoMovel): PerfilDoTresQuartos {
  return lado === 'lado' ? EM_PE : PERFIS[tipo]
}

/**
 * O quarto de volta vai PINTADO na 3/4 (a frente fica embaixo na tela)? Sim
 * nos móveis derivados; a placa de seta já pinta o dela no desenho; o móvel
 * em pé gira a imagem inteira, como sempre.
 */
export function pintaOGiroNaTresQuartos(tipo: TipoMobilia, lado: LadoDoMovel): boolean {
  return tipo !== 'placaDeSeta' && perfilDoTresQuartos(tipo, lado).modo === 'derivado'
}

// ---------- varrer: a forma arrastada do chão até a altura ----------

/** Precisão da distância perto da borda (px do protótipo): o erro some no chanfro. */
const PASSO_MINIMO_DA_VARREDURA = 0.4
/** Longe da forma a distância exata não importa (a cobertura e o chanfro só leem perto da borda). */
const LONGE_DA_VARREDURA = 4
/** Fundo o bastante: nenhum chanfro passa disto. */
const FUNDO_DA_VARREDURA = -4

/**
 * A forma `f` arrastada para CIMA na tela de 0 a `altura` px (a parede de uma
 * coluna vista de frente): a menor distância de `f` ao longo da vertical,
 * andando em passos que a distância garante (a distância muda no máximo 1 por
 * px andado), com erro menor que `PASSO_MINIMO_DA_VARREDURA` perto da borda.
 */
export function varrer(f: Forma, altura: number): Forma {
  if (!(altura > 0)) return f
  const b = f.b
  return {
    b: [b[0], b[1] - altura, b[2], b[3]],
    d(x, y) {
      let melhor = Infinity
      let t = 0
      for (;;) {
        const v = f.d(x, y + t)
        if (v < melhor) {
          melhor = v
          if (melhor <= FUNDO_DA_VARREDURA) return melhor
        }
        if (t >= altura) return melhor
        const alvo = melhor < LONGE_DA_VARREDURA ? melhor : LONGE_DA_VARREDURA
        const passo = v - alvo + PASSO_MINIMO_DA_VARREDURA
        t = t + passo > altura ? altura : t + passo
      }
    },
  }
}

// ---------- girar a cena um quarto de volta ----------

type Quartos = 1 | 2 | 3

/** O ponto do móvel girado `q` quartos de volta no sentido da tela (y para baixo: horário). */
function girarPonto(x: number, y: number, q: Quartos): [number, number] {
  return q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x]
}

/** O ponto da tela de volta no referencial do móvel. */
function desgirarPonto(x: number, y: number, q: Quartos): [number, number] {
  return q === 1 ? [y, -x] : q === 2 ? [-x, -y] : [-y, x]
}

function girarCaixa(b: Caixa, q: Quartos): Caixa {
  return q === 1 ? [-b[3], b[0], -b[1], b[2]] : q === 2 ? [-b[2], -b[3], -b[0], -b[1]] : [b[1], -b[2], b[3], -b[0]]
}

export function girarForma(f: Forma, q: Quartos): Forma {
  return {
    b: girarCaixa(f.b, q),
    d(x, y) {
      const [mx, my] = desgirarPonto(x, y, q)
      return f.d(mx, my)
    },
  }
}

/** A curva da tampa (normal inclinada ao longo de y) depois do giro: em y (meia volta) ou em x (quarto). */
function girarCurva(curva: CurvaY | undefined, q: Quartos): { curvaY: CurvaY | undefined; curvaX?: CurvaY } {
  if (curva === undefined) return { curvaY: undefined }
  if (q === 2) return { curvaY: { ...curva, c: -curva.c } }
  return { curvaY: undefined, curvaX: q === 1 ? { ...curva, c: -curva.c } : curva }
}

/**
 * A peça girada: a forma, o deslocamento, o veio, o centro do anel e do arco
 * e a curva giram; a luz, o recesso e a projeção ficam na tela (luz fixa). A
 * textura própria lê o ponto no referencial do móvel, com a peça de antes.
 */
function girarPeca(p: Peca, q: Quartos): Peca {
  const [dx, dy] = girarPonto(p.dx, p.dy, q)
  const giro = q * QUARTO
  const tex = p.tex
  const polar = p.polar === undefined ? undefined : (() => {
    const [cx, cy] = girarPonto(p.polar.cx, p.polar.cy, q)
    return { ...p.polar, cx, cy }
  })()
  const arco = p.arco === undefined ? undefined : (() => {
    const [cx, cy] = girarPonto(p.arco.cx, p.arco.cy, q)
    return { ...p.arco, cx, cy, a0: p.arco.a0 + giro }
  })()
  return {
    ...p,
    forma: girarForma(p.forma, q),
    dx,
    dy,
    eixo: p.eixo + giro,
    polar,
    arco,
    ...girarCurva(p.curvaY, q),
    tex:
      tex === null
        ? null
        : (u, v, x, y, _girada, s, escala) => {
            const [mx, my] = desgirarPonto(x, y, q)
            tex(u, v, mx, my, p, s, escala)
          },
  }
}

/** A cena girada `quartos` quartos de volta (0 = a mesma cena). */
export function girarCena(cena: Cena, quartos: number): Cena {
  const q = ((Math.round(quartos) % 4) + 4) % 4
  if (q === 0) return cena
  const qq = q as Quartos
  return {
    ...cena,
    partes: cena.partes.map((p) => girarPeca(p, qq)),
    sombras: cena.sombras.map((s) => ({ ...s, forma: girarForma(s.forma, qq) })),
  }
}

// ---------- a 3/4 ----------

interface Estrutura {
  readonly forma: Forma
  readonly z: number
  readonly coluna: boolean
  readonly partes: Peca[]
}

function areaDaCaixa(b: Caixa): number {
  return (b[2] - b[0]) * (b[3] - b[1])
}

/** A estrutura em que a peça está: a mais alta que contém o meio dela (empate: a menor, a mais justa). */
function estruturaDaPeca(p: Peca, estruturas: readonly Estrutura[]): Estrutura | null {
  const b = p.forma.b
  return estruturaNoPonto((b[0] + b[2]) / 2 + p.dx, (b[1] + b[3]) / 2 + p.dy, estruturas)
}

/** As estruturas da 3/4 derivada: as sombras com altura e, no móvel de poste, o poste até a mais alta. */
function estruturasDaCena(cena: Cena, perfil: PerfilDoTresQuartos): Estrutura[] {
  const estruturas: Estrutura[] = []
  for (const s of cena.sombras) {
    if (!(s.z > 0)) continue
    estruturas.push({ forma: s.forma, z: s.z, coluna: s.solta !== true, partes: [] })
  }
  if (perfil.poste !== undefined && estruturas.length > 0) {
    const topo = Math.max(...estruturas.map((e) => e.z))
    estruturas.push({ forma: elipse(0, 0, perfil.poste, perfil.poste), z: topo, coluna: true, partes: [] })
  }
  return estruturas
}

/**
 * Quanto sobe na 3/4 o que a vista de cima desenha no ponto (x, y), em px do protótipo (29/11/2026: a boca do vapor):
 * a peça de cima que cobre o ponto sobe pela estrutura dela, como em `cenaEmTresQuartos`; fora das peças, a estrutura
 * mais alta que contém o ponto. Na 3/4 própria ou em pé nada sobe.
 */
export function subidaDoPontoNaTresQuartos(cena: Cena, perfil: PerfilDoTresQuartos, x: number, y: number): number {
  if (perfil.propria === true || perfil.modo === 'em-pe') return 0
  const estruturas = estruturasDaCena(cena, perfil)
  let naBoca: Peca | undefined
  for (let i = cena.partes.length - 1; i >= 0 && naBoca === undefined; i -= 1) {
    const p = cena.partes[i]
    if (p.forma.d(x - p.dx, y - p.dy) <= 0) naBoca = p
  }
  const e = naBoca === undefined ? estruturaNoPonto(x, y, estruturas) : estruturaDaPeca(naBoca, estruturas)
  return e === null ? (perfil.alturaSolta ?? 0) : e.z
}

/** A mais alta que contém o ponto (empate: a menor, a mais justa). */
function estruturaNoPonto(cx: number, cy: number, estruturas: readonly Estrutura[]): Estrutura | null {
  let achada: Estrutura | null = null
  for (const e of estruturas) {
    if (e.forma.d(cx, cy) > 0) continue
    if (achada === null || e.z > achada.z || (e.z === achada.z && areaDaCaixa(e.forma.b) < areaDaCaixa(achada.forma.b))) achada = e
  }
  return achada
}

/** O material da frente: o da maior peça da estrutura; sem peça, o da maior peça do móvel. */
function materialDaFrente(partes: readonly Peca[], todas: readonly Peca[]): MaterialDaPeca {
  const fonte = partes.length > 0 ? partes : todas
  let maior = fonte[0]
  for (const p of fonte) if (areaDaCaixa(p.forma.b) > areaDaCaixa(maior.forma.b)) maior = p
  return maior.mat
}

/** A forma `f` subida `d` px na tela (a sombra da mesa posta, no tampo). */
function subida(f: Forma, d: number): Forma {
  return { b: [f.b[0], f.b[1] - d, f.b[2], f.b[3] - d], d: (x, y) => f.d(x, y + d) }
}

/** Forma redonda (o canto da caixa fica fora dela): o veio da frente corre de pé, como as aduelas do barril. */
function ehRedonda(f: Forma): boolean {
  const b = f.b
  const lado = Math.min(b[2] - b[0], b[3] - b[1])
  return f.d(b[0] + lado * 0.08, b[1] + lado * 0.08) > 0
}

/** A sombra de baixo do móvel em pé: um borrão achatado logo debaixo da base. */
function sombraDeBaixoDoEmPe(cena: Cena, forca: number): Sombra | null {
  let x0 = Infinity
  let x1 = -Infinity
  let base = -Infinity
  for (const p of cena.partes) {
    if (p.alfa < 0.5) continue
    x0 = Math.min(x0, p.forma.b[0] + p.dx)
    x1 = Math.max(x1, p.forma.b[2] + p.dx)
    base = Math.max(base, p.forma.b[3] + p.dy)
  }
  if (!Number.isFinite(base)) return null
  const rx = ((x1 - x0) / 2) * 0.92
  return { forma: elipse((x0 + x1) / 2, base - 0.6, rx, Math.max(1.6, 0.05 * G)), z: 0, suave: 1.6, forca }
}

/**
 * A cena na vista 3/4. `peca` = a fábrica de peças com a semente do móvel
 * (a frente ganha veio próprio, sempre o mesmo para o mesmo desenho).
 */
export function cenaEmTresQuartos(cena: Cena, perfil: PerfilDoTresQuartos, peca: CriarPeca): Cena {
  if (perfil.propria === true) return cena
  if (perfil.modo === 'em-pe') {
    const sombra = sombraDeBaixoDoEmPe(cena, perfil.forcaDaSombraDeBaixo ?? FORCA_DA_SOMBRA_DE_BAIXO)
    return sombra === null ? cena : { ...cena, sombras: [...cena.sombras, sombra] }
  }
  const estruturas = estruturasDaCena(cena, perfil)
  const soltas: Peca[] = []
  const alturaSolta = perfil.alturaSolta ?? 0
  for (const p of cena.partes) {
    const e = estruturaDaPeca(p, estruturas)
    if (e === null) soltas.push({ ...p, dy: p.dy - alturaSolta })
    else e.partes.push({ ...p, dy: p.dy - e.z })
  }
  // Do norte para o sul pela base da estrutura; na mesma base, a mais baixa antes (a cabeceira alta por cima do colchão).
  const ordem = estruturas
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.forma.b[3] - b.e.forma.b[3] || a.e.z - b.e.z || a.i - b.i)
    .map(({ e }) => e)
  const partes: Peca[] = [...soltas]
  const sombras: Sombra[] = perfil.sombrasSobem === true ? cena.sombras.map((s) => ({ ...s, forma: subida(s.forma, alturaSolta) })) : [...cena.sombras]
  ordem.forEach((e, i) => {
    const mat = materialDaFrente(e.partes, cena.partes)
    const veio = { eixo: ehRedonda(e.forma) ? QUARTO : 0, tom: TOM_DA_FRENTE, bisel: 0.8, contorno: 0.2, semente: 900 + i }
    if (e.coluna) {
      partes.push(peca(varrer(e.forma, e.z), e.partes.length > 0 ? mat : perfil.poste !== undefined ? PREGO : mat, veio))
      sombras.push(contato(e.forma, FORCA_DA_SOMBRA_DE_BAIXO))
    } else {
      const espessura = Math.min(perfil.espessura ?? ESPESSURA_DO_TAMPO, e.z)
      partes.push(peca(varrer(e.forma, espessura), mat, { ...veio, dy: -(e.z - espessura) }))
      // Beirada que desce até o chão (a sebe) apoia como coluna.
      if (espessura >= e.z) sombras.push(contato(e.forma, FORCA_DA_SOMBRA_DE_BAIXO))
    }
    partes.push(...e.partes)
  })
  return { ...cena, partes, sombras }
}
