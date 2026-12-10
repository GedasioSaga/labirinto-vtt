import { acaoDoGolpe, armaNaVez, motivoDaAcao, motivoDaArmaNaVez, motivoDoAtacar, motivoDaTecnica, tecnicasNoMenu, type AcoesDaVez, type TecnicaNoMenu } from '../../lib/batalha/acoes'
import { ehInvocacao } from '../../lib/batalha/invocacao'
import { cartaoDoItem, fichaComOItem, itensQueNarram, vagasDeUsarNaBatalha, type ItemParaJogador } from '../../lib/batalha/itemNaBatalha'
import { quantidadeDe } from '../../lib/items'
import { armaPadraoEntre, comAPadraoNaFrente } from '../../lib/batalha/mecanica/arma'
import { bonusParaOGolpe, golpeDoBonus, type FatosDoGolpe } from '../../lib/batalha/bonusDoGolpe'
import { etiquetasDaFicha } from '../../lib/batalha/etiquetas'
import { resumoDaMecanica } from '../../lib/batalha/mecanica/resumo'
import type { LadoDoEfeito, MultiplicadorExtra, SaltoDoGolpe } from '../../lib/batalha/mecanica/modelo'
import { soSeVale, type SoSe } from '../../lib/batalha/requisitos/soSe'
import { cartaoEstaOculto, NOME_DO_OCULTO, ocultoNaBatalha } from '../../lib/habilidadeOculta'
import {
  ALVOS_MAX,
  CARGA_MAX,
  MULTIPLICADOR_DA_CARGA,
  MODIFICADOR_DA_REACAO_MAX,
  MULTIPLICADOR_DA_SURPRESA,
  PERFURACAO_MAX,
  PERFURACAO_MIN,
  type AcaoDaTecnica,
  type BonusDaBatalha,
  type CombateDoPersonagem,
  type EfeitoDaBatalha,
  type OrigemDoTeste,
  type RolagemDaReacao,
  type RolagemDoTeste,
  type SaidaDaReacao,
  type SeloDoGolpe,
  type TesteNaTela,
} from '../../lib/batalha/combate'
import { palavraDoTeste } from '../../lib/batalha/palavraDoTeste'
import { alvosDeMod, seloDaTecnica, type AlvoDeMod } from '../../lib/batalha/selos'
import { motivoDoBloqueioNosSelos, motivoDoNaoAlvoNosSelos, seloComBloqueio, type SeloComARegra } from '../../lib/batalha/condicoes'
import { basesDaEvolucao, efeitoNaBatalha, evolucaoDe, evoluiuNaBatalha, preenchimentoDaVariante, usoEvoluido, variantesDe } from '../../lib/batalha/escolhaEEvolucao'
import { armaSoDeEfeito, CAMPO_DO_DANO, danoDoAtaque, formulaUsaBala, lerCura, lerDano, type LeituraDoDano } from '../../lib/batalha/formula'
import { lerMarca } from '../../lib/batalha/marca'
import { textoDoAoAcertar } from '../../lib/batalha/aoAcertarDoItem'
import { alvoTemOPedido, balasParaAResposta, cartoesLigados, chavesDoDono, golpesSaoOverload, type ChaveDaMecanica, type LigadasDoDono, limpezaDe, mecanicaDoCartao, moverDoGolpe, perguntaAArma, perguntasComAsFormas, perguntasComOPreco, perguntasDoGolpe, respostasPadrao, seloDaMecanica, semSeloPelaResposta, type AreaAMao, formulaDaCura, ladoVale, type LimpezaAMao } from '../../lib/batalha/mecanicasAMao'
import type { MoverDoGolpe, ParteDoBonus } from '../../lib/batalha/combate'
import type { CategoriaDoTeste } from '../../lib/batalha/mecanica/pecas'
import { categoriasQueOGolpeTesta, notaDaResistenciaNaMira, type ResistenciaNoTeste } from '../../lib/batalha/resiste'
import { resistenciasDaFicha } from '../../lib/batalha/resisteNaFicha'
import { cdDaDisputa } from '../../lib/batalha/disputa'
import { textoDaZonaDoGolpe } from '../../lib/batalha/zona'
import { cartaoMontado, formulaDoDanoDasPecas, pecasDoCartao, reacaoDasPecas, seloDasPecas } from '../../lib/batalha/mecanica/leitura'
import { atrasDaFrente, direcaoDaRotacao, DIRECOES, distanciaEntreFichas, pegadaDaCasa, type Casa, type Direcao, type LadoDaMira, type PegadaNaGrade } from '../../lib/batalha/area'
import { alcanceDaTabela, alcanceDoCartao } from '../../lib/batalha/alcanceDoCartao'
import { casasDaExplosao, casasDoAlcance } from '../../lib/batalha/alcance/casas'
import type { FormaDoAlcance } from '../../lib/batalha/alcance/forma'
import type { SeloQueMudaOAlcance } from '../../lib/batalha/alcance/condicoes'
import { casasDaFormaDeQuemUsa, fichasNaForma, foraDasCasas, MAPA_SEM_PAREDES, type CandidatoNaForma, type MapaDoAlcance } from '../../lib/batalha/alcance/quemEntra'
import { pegadaDaFichaEm } from '../../lib/batalha/movimentoEmBatalha'
import { motivoDoAlvoDePe } from '../../lib/batalha/golpe'
import { danoDaTecnica } from '../../lib/batalha/leituraDaTecnica'
import { formaQueATecnicaLiga, subidaDeParte } from '../../lib/batalha/transformacao'
import type { PerguntaNaHora, RespostasDoPedido } from '../../lib/batalha/perguntaNaHora'
import { perguntasDasSubidas } from '../../lib/batalha/acumuladorNaBatalha'
import type { Referencia } from '../../lib/batalha/requisitos/modelo'
import { motivoDosRequisitosNoMenu } from '../../lib/batalha/requisitos/portao'
import { leitorDasPerguntas, leitorDoDanoDoGasto, somasDaTecnica, tiposDoGolpe, type SomaNaTira, type TipoNaTira } from './requisitosNoMenu'
import { alvoPadraoEmSi, reacaoDoTipo, rotuloDoTipo, seloSugeridoDaTecnica, type ReacaoDoTipo } from '../../lib/batalha/tiposDaHabilidade'
import {
  CAMPO_DA_ACAO,
  CAMPO_DO_EFEITO,
  CATEGORIAS_DE_ARMA,
  armasDe,
  lerAcao,
  motivoDaArmaNaMao,
  motivoDoPente,
  perfuracaoDe,
  tecnicasDe,
  type ArmaDaFicha,
  type BalaDaArma,
  type LeituraDoCusto,
  type LeituraDoTempo,
  vezesDeRecarga,
} from '../../lib/batalha/leituraDaFicha'
import { danoFinal, danoQueChega, saidasDaRolagem } from '../../lib/batalha/reacao'
import { blocosEntreTokens, ordenarAlvosDaMira } from '../../lib/batalha/ordemDosAlvos'
import type { CartaParaJogador, CombateParaJogador } from '../../lib/batalha/vistaDoJogador'
import { NOME_DO_TEXTO_DE_ANTES, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { recursoDeVida, recursoDoCusto, vidaDoPersonagem } from '../../lib/vidaDaFicha'
import type { AlvoNoContexto, ContextoDosRequisitos, QuemUsaNoContexto } from '../../lib/batalha/requisitos/contexto'
import { contextoDoMenuDoJogador } from '../../lib/batalha/requisitos/montar'
import { TIPOS_DE_ARMA } from '../../lib/itens/modelo'
import { tipoDaVaga, type AcervoDaMochila } from '../../lib/mochila/armaNaMochila'
import { acaoDaRecarga, balasParaRecarregar, type BalaParaRecarregar } from '../../lib/batalha/penteNaBatalha'
import type { CondicaoPropria } from '../../types/map'

/**
 * O ADAPTADOR DO MENU DA VEZ (F2 da batalha One Piece, seção 5.2 do plano):
 * personagem, combate e sistema viram as props que as telas de golpe e de
 * reação desenham. Puro, nos dois lados (mestre e jogador): toda regra mora em
 * `lib/batalha` (`tecnicasNoMenu`, `danoDoAtaque`, `danoQueChega`,
 * `saidasPossiveis`); aqui só se junta o texto.
 */

/** O dano como a tira e a mira o mostram. `valor` null = a ficha não dá um número (a pessoa digita). */
export interface DanoNaTela {
  valor: number | null
  /** "160 Força + 5 Balmung = 165", ou o porquê de não ter número. */
  conta: string
  /** Golpe de suporte ("-"): nenhum dano a digitar. */
  semDano: boolean
  /** F2 (fatia D, Explosão): o dano sai da vida de cada alvo e o app calcula ao lançar; nada a digitar. */
  pelaVida?: true
}

/** Os selos de quem age como o menu os conhece: os nomes do retrato dos requisitos (as regras vêm da de fábrica pelo nome). */
function selosDeQuemUsa(requisitos: ContextoDosRequisitos | undefined): SeloComARegra[] {
  return (requisitos?.quemUsa.selos ?? []).map((nome) => ({ nome }))
}

/**
 * Rework das condições (D10, os bloqueios no menu): a técnica cinza pelos selos de quem age, a mesma regra do host
 * (`podeAgir`): "Não pode usar técnica" (o Silenciado; o item virado técnica passa) e, na de Completa ou Bônus, "Só
 * ação simples" (o Confuso). O motivo de antes (a ação gasta, a recarga) vem primeiro.
 *
 * Linha 6 da fila do laboratório (o bloqueio de quem age): com `selosDeQuemAge` (os selos da carta dele, com a regra
 * congelada: a da criada pelo mestre também), o menu lê a regra como o host; sem eles, só os nomes do retrato dos
 * requisitos (a de fábrica pelo nome), como antes.
 */
function comOBloqueioDaTecnica(golpe: GolpeNaTela, requisitos: ContextoDosRequisitos | undefined, doItem: boolean, selosDeQuemAge?: readonly SeloComARegra[]): GolpeNaTela {
  if (golpe.motivo !== null) return golpe
  const selos = selosDeQuemAge ?? selosDeQuemUsa(requisitos)
  const semTecnica = doItem ? null : motivoDoBloqueioNosSelos(selos, 'naoTecnica')
  const motivo = semTecnica ?? (golpe.acao === 'completa' || golpe.acao === 'bonus' ? motivoDoBloqueioNosSelos(selos, 'soSimples') : null)
  return motivo === null ? golpe : { ...golpe, motivo }
}

/** Fatia C7: o sufixo do nome da técnica oculta no menu do mestre ("Garra Lunar (os jogadores veem ???)"). */
const MARCA_DE_OCULTA_NO_MENU = ` (os jogadores veem ${NOME_DO_OCULTO})`
/** Fatia C7 (revisão): a oculta que revela ao usar sai com o nome de verdade, e o uso a revela. */
const MARCA_DE_REVELA_AO_USAR_NO_MENU = ' (revela ao usar)'

/** O sufixo do nome no menu do mestre: o que os jogadores vão ver quando ele usar a técnica oculta; '' = visível. */
function marcaDeOcultaNoMenu(personagem: Personagem, cartao: CartaoDaFicha): string {
  if (!cartaoEstaOculto(personagem, cartao.id)) return ''
  return ocultoNaBatalha(personagem, cartao) ? MARCA_DE_OCULTA_NO_MENU : MARCA_DE_REVELA_AO_USAR_NO_MENU
}

/** Um golpe que o menu oferece: uma arma (Atacar) ou uma técnica (Habilidades). */
export interface GolpeNaTela {
  /** Chave estável na lista: "arma:<id>", "tecnica:<id>" ou "ataque" (sem arma). */
  chave: string
  /** F2 (fatia C): a técnica sai sem alvo (Armadilhar posiciona a armadilha); a mira não pede ninguém. */
  semAlvo?: true
  /** F2 (fatia F, Giro de Pá): a área da técnica; a mira já abre com quem está nela marcado (quem usa pode mudar). */
  area?: AreaAMao
  /** F2 (fatia F, Lua Incandescente): o dano se divide entre os marcados, até este teto de alvos. */
  divide?: number
  /** L8c: o 2º golpe salta e quem usa escolhe para quem (a mira pergunta cada salto). Ausente = não pergunta (o mais perto). */
  saltoNaMira?: SaltoDoGolpe
  /** Construtor C3: a área da técnica montada marca pela grade (a ficha inteira, a frente de quem age, a mira vira a área). */
  areaPelaGrade?: true
  /** Construtor C3: a técnica montada acerta no máximo tantos alvos (1 alvo, "até N"); a mira avisa antes do host. */
  tetoDeAlvos?: number
  /** Fase 6: até quantas casas de quem usa (o alvo, ou o centro da área longe); a escolha do centro e o host conferem. */
  alcance?: number
  /**
   * Fase C do alcance (ALCANCE.md §3.2): a forma do alcance, sem as condições (`alcanceDoCartao` para
   * qualquer cartão; o Atacar desarmado é o alvo colado). As casas só mostram: o alvo de fora pede o
   * "Fora do alcance, usar mesmo assim?". Ausente = sem alcance definido (nada é conferido).
   */
  formaDoAlcance?: FormaDoAlcance
  /** Fase 6 (H14): só vale em aliado caído; a mira abre nele e recusa quem está de pé, com o motivo. */
  reviver?: true
  /**
   * Kit magnético (lacuna 4, PLANO.md E1 "Mira"): só vale em quem tem o selo OU a etiqueta (basta um); a mira cinza o
   * alvo sem os dois, com o motivo do host (`motivoDoSeloPedido`). Ausente = qualquer alvo.
   */
  soContra?: { nome?: string; etiqueta?: string; motivo: string }
  /** F2 (fatia F, Golpe Baixo): o que a mira lembra (o mestre confere). */
  lembrete?: string
  /** Construtor C1: os multiplicadores extras da técnica montada (furtivo ×3), na ordem; a prévia os mostra na conta. */
  multiplicadores?: readonly { nome: string; vezes: number; soma?: number }[]
  /** L4 (SOS 3): os extras com "só se"; a mira mostra cada um só no alvo que cumpre (`extrasNoAlvo`). */
  multiplicadoresSoSe?: readonly MultiplicadorExtra[]
  /** Construtor C1: a técnica montada não multiplica a Surpresa (o ×1,5). */
  semSurpresa?: true
  /** F2 (fatia F, Siegfried): as armas levadas, cada uma com o dano da técnica com ela; a mira pergunta qual (a 1ª vem marcada). Ausente = sem escolha. */
  armas?: readonly { id: string; nome: string; dano: DanoNaTela }[]
  tipo: 'atacar' | 'habilidade'
  /** Só na habilidade. */
  cartaoId: string | null
  /** A arma do Atacar; na habilidade, a arma que entra na conta ("Dano da arma"). */
  armaId: string | null
  nome: string
  descricao: string
  /** A transformação ligada de onde a técnica vem. */
  forma?: string
  /** "45 SP", "? SP", "15 SP por turno"; `null` = não custa. */
  custoTexto: string | null
  custo: LeituraDoCusto
  /** A da ficha; `null` = a ficha não diz (a mira pergunta). */
  acao: AcaoDaTecnica | 'passiva' | null
  acaoTexto: string
  /** "Recarga 1", "1/2 usos", "Overload"; `null` = livre. */
  tempoTexto: string | null
  dano: DanoNaTela
  overload: boolean
  /** Q4: o valor inicial do interruptor Perfurante. */
  perfurante: boolean
  /** Quanto perfura, de 1 a 100, quando a habilidade diz ("perfura 50%"); `null` = não diz (a mira começa em 100). */
  perfuracao: number | null
  /** Presente = apagado, com a frase. */
  motivo: string | null
  /** O texto inteiro da ficha, para ler antes de usar (a caixa de leitura da lista). */
  leitura: readonly LinhaDaLeitura[]
  /**
   * F3: o selo que o texto sugere ("Atordoa por 1 turno"); a mira o traz
   * marcado. Ausente = nenhum. Tipos de habilidade F2: Buff e Debuff sempre
   * trazem um, com os mods lidos do Efeito e a natureza (a cor).
   */
  selo?: SeloDoGolpe
  /** Tipos de habilidade F2: as opções das linhas "atributo / delta" do selo (só Buff e Debuff); ausente = o selo sem mods. */
  alvosDeMod?: readonly AlvoDeMod[]
  /** Tipos de habilidade F2: se o alvo reage (Buff "nunca", Debuff "sempre"); ausente = como sempre (reage se há dano). */
  reacao?: ReacaoDoTipo
  /** Tipos de habilidade F2: Buff, a mira começa em quem usa (aliados também marcáveis). */
  alvoEmSi?: boolean
  /** Pedido de 09/11 (a Bolha): a técnica cura; a mira abre nos feridos do lado de quem usa (`feridosParaACura`) e mostra a vida de cada um. */
  cura?: boolean
  /**
   * Contrato do combate (10/11/2026): a peça de alvo mira os INIMIGOS. Mesmo sem reação (a técnica "não erra", ou o
   * teste é rolado ao usar), é golpe, não ajuda: a mira abre no inimigo de pé. Ausente = a regra de sempre.
   */
  contraInimigos?: true
  /**
   * "Ficou da 9b-ACU" (h): a técnica montada que pega todos, não erra e tem dano. Ninguém reage, mas é golpe, não Buff:
   * a nota diz "Não erra" e a mira abre como golpe. Ausente = a regra de sempre.
   */
  golpeCerto?: true
  /** "Ficou da 9b-EMQ" (d): o dano só pega neste lado (o "Pega em" do dano na técnica que pega todos); ausente = em todos. */
  ladoDoDano?: LadoDoEfeito
  /** "Ficou da 9b-FOR" (a) e "9b-EMQ" (d): a cura que a mira mostra alvo a alvo (`curaNoAlvoDaMira`); ausente = não mostra. */
  curaNaMira?: CuraNaMira
  /** Tipos de habilidade F2: o bônus dos selos de quem age que entrou na conta (`bonusDaBatalha`); ausente = nenhum. */
  bonus?: BonusDaBatalha
  /** Atacar com arma: a categoria da ficha ("De fogo"); ausente = a ficha não diz. */
  categoria?: string
  /** Atacar com arma: a capacidade da ficha ("6"), só mostra; ausente = a ficha não diz. */
  capacidade?: string
  /**
   * Os tipos de bala, cada um com o dano já feito; ausente = sem escolha. No
   * Atacar, os da arma de fogo ou híbrida; na habilidade cuja fórmula diz
   * "Dano da Bala", os da arma que entra na conta.
   */
  balas?: readonly BalaNaTela[]
  /** MUNIÇÃO: a arma do Acervo só atira gastando uma das munições que aceita; a mira tira o "Sem bala especial". */
  exigeMunicao?: true
  /** Só na habilidade: o Tipo ("Reação"), o selo pequeno da tira. */
  tipoTexto?: string
  /** Só na habilidade: o Tipo veio da Ação, não do campo Tipo (o selo diz "pela Ação"). */
  tipoInferido?: boolean
  /** Tipos de habilidade F4: a marca e o estado da evolução nesta batalha; ausente = a técnica não evolui nem é evoluída. */
  evolucao?: EvolucaoNaTela
  /** Tipos de habilidade F4: as opções "um ou outro" (a principal primeiro), os chips da mira; ausente = sem escolha. */
  opcoes?: readonly OpcaoNaTela[]
  /**
   * F2 (fatia B): as perguntas na hora da mecânica à mão ("Acertou ponto
   * vital?", "Quantos quadrados empurrou?"); a resposta vai no pedido
   * (`respostas`). Ausente = a técnica não pergunta.
   */
  perguntas?: readonly PerguntaNaHora[]
  /** F2 (fatia B): o que cada resposta muda, com o dano já feito (a última que casa vence). */
  respostasMudam?: readonly RespostaNaTela[]
  /** Invocação F3: a técnica de Tipo Invocação. Abre a mira da invocação (não lança golpe); o `motivo` é o do Invocar. */
  invocacao?: boolean
  /** Fase 8: o item da mochila (a vaga); a mira manda o pedido `item` com ela, não o da técnica. Ausente = golpe da ficha. */
  vagaId?: string
  /**
   * L8h (decisão 34 (c)): o item na mira do JOGADOR: o host não ouve o número, a Surpresa nem o Perfurante dele no item,
   * então a mira não mostra o "Ajustar" e o pedido vai sem `daMira`. Ausente = a mira do mestre (o "Ajustar" dele vale).
   */
  semAjuste?: true
  /** REQUISITOS G: o que falta dos requisitos; com `motivo` igual a ele, o mestre vê "Usar mesmo assim". Ausente = o cinza não é dos requisitos. */
  faltaDosRequisitos?: string
  /** REQUISITOS G: o mestre usou mesmo assim: o pedido vai com `forcarRequisitos` (o host pula o que falta; o custo normal fica). */
  forcarRequisitos?: true
  /** REQUISITOS G: as perguntas dos requisitos na hora de usar (a caixa "Cumpriu?", o "Um destes"), relidas com as respostas. Ausente = não pergunta. */
  perguntasDosRequisitos?: (respostas: RespostasDoPedido) => readonly PerguntaNaHora[]
  /**
   * L4 (ACU 1, nº 9b): o dano do acumulador "pelo que gastou" com as respostas dos requisitos ("Quanto gastar de Carga
   * Magnética?"; sem resposta, o teto), que a mira soma na base de cada alvo como o host. Ausente = a técnica não soma nada assim.
   */
  danoDoGasto?: (respostas: RespostasDoPedido) => readonly ParteDoBonus[]
  /** L4 (ACU 2, nº 9b): as categorias que o golpe testa no alvo (o Mover: deslocamento), para a nota da Resiste. Ausente = nenhuma. */
  categoriasDoTeste?: readonly CategoriaDoTeste[]
  /**
   * Kit magnético (E3): o Mover do golpe com as respostas de agora (a Polaridade troca puxa por empurra), para a prévia
   * por alvo na mira; o mesmo `moverDoGolpe` do host. `undefined` = não move com essas respostas. Ausente = a técnica não move.
   */
  moverNaMira?: (respostas: RespostasDoPedido) => MoverDoGolpe | undefined
  /** Kit magnético (E4): "fica 2 rodadas: inimigo que entrar testa Espírito CD 13" (`textoDaZonaDoGolpe`). Ausente = a técnica não deixa zona. */
  zonaNaMira?: string
  /** REQUISITOS G (ED1): os tipos do golpe montado, o ícone da tira (fogo, veneno, gelo...). Ausente = sem golpe. */
  tiposDoGolpe?: readonly TipoNaTira[]
  /** REQUISITOS G: o que a técnica soma nos acumuladores (o selo dourado "+1 Polaridade"). Ausente = nada. */
  somas?: readonly SomaNaTira[]
}

/**
 * Tipos de habilidade F4: a evolução como a tira e o detalhe a mostram.
 * "Evolui" = a base que ainda pode evoluir; "Evoluída" = a versão evoluída
 * (o "Evolui para" de outra) ou a base evoluída sem link; "Evoluiu" = a base
 * com link que já evoluiu (apagada: "Evoluiu: use Y").
 */
export interface EvolucaoNaTela {
  marca: 'Evolui' | 'Evoluída' | 'Evoluiu'
  /** A base ainda não evoluiu nesta batalha: o detalhe dá o botão Evoluir. */
  podeEvoluir: boolean
  /** O nome da técnica do "Evolui para", achada na ficha; `null` = sem link. */
  para: string | null
  /** O nome escrito em "Evolui para" que não acha técnica nenhuma; `null` = achou, ou não escreveu. */
  paraNaoAchada: string | null
  /** Sem link, o texto da Evolution diz OVERLOAD: o uso evoluído é Overload. */
  overload: boolean
  /** "Condições do Evolution" ('' = não tem). O app só mostra. */
  condicoes: string
  /** O título da marca: o que ela quer dizer nesta batalha. */
  dica: string
}

/**
 * Tipos de habilidade F4: uma opção da habilidade na mira (`variantesDe`), com
 * o que ela já preenche (`preenchimentoDaVariante`); tudo segue editável.
 */
export interface OpcaoNaTela {
  /** O que vai no pedido (`variante`). */
  chave: string
  /** O chip: "Efeito principal", "Cirugia". */
  rotulo: string
  texto: string
  principal: boolean
  /** O dano lido do texto da opção; `null` = o do campo Dano (o da técnica). */
  dano: DanoNaTela | null
  /** O selo que o texto da opção traz; `null` = o da técnica. */
  selo: SeloDoGolpe | null
}

/** Um tipo de bala na mira: o texto da ficha e o dano do ataque com ela. */
export interface BalaNaTela {
  id: string
  nome: string
  /** Como a ficha diz: "+15" soma ao dano da arma, "40" troca; vazio = o da arma. */
  danoTexto: string
  efeito: string
  /** Texto livre, só mostra. Com `municao`, a mira mostra a mochila no lugar dele. */
  quantidade: string
  /** MUNIÇÃO (pedido de 16/11/2026): quantas a mochila da ficha tem; 0 = "Sem <nome>", o tiro não sai. Ausente = bala só de texto. */
  municao?: number
  /** ITENS REFEITOS, E6a: o número de `municao` é o do PENTE da arma (a mira diz "6 no pente"). Ausente = o da mochila. */
  doPente?: true
  /** O dano do Atacar com esta bala ("160 Força + 20 Rosa + 15 Prata = 195"). */
  dano: DanoNaTela
  /** Pedido de 26/11: a bala é perfurante; escolhê-la liga o Perfurante da mira. */
  perfurante?: true
  /** Conserto de 27/11/2026: o "Ao acertar" da bala ("Ao acertar: Cura reduzida 50% por 1 turno"); ausente = nada além do dano. */
  aoAcertar?: string
}

/** A munição da bala como a mira a mostra: só o número da mochila ou do pente (ausente = bala de texto). */
function municaoNaTela(bala: BalaDaArma): { municao?: number; doPente?: true; perfurante?: true } {
  const perfura = bala.perfurante === true ? { perfurante: true as const } : {}
  if (bala.municao === undefined) return perfura
  return bala.municao.pente === true ? { municao: bala.municao.quantos, doPente: true, ...perfura } : { municao: bala.municao.quantos, ...perfura }
}

/** Uma linha da leitura inteira: o rótulo do campo e o texto como a ficha diz. */
export interface LinhaDaLeitura {
  rotulo: string
  texto: string
  /** O campo da ficha de onde veio ("custo", "tempo"...); ausente nos extras. */
  campo?: string
}

/** A leitura começa por estes campos (descrição, efeito, dano, ação, custo, tempo); os outros da aba seguem a ordem dela. */
const ORDEM_DA_LEITURA = ['descricao', 'efeito', 'dano', 'acao', 'custo', 'tempo'] as const
const ROTULO_DA_LEITURA: Record<(typeof ORDEM_DA_LEITURA)[number], string> = {
  descricao: 'Descrição',
  efeito: 'Efeito',
  dano: 'Dano',
  acao: 'Ação',
  custo: 'Custo',
  tempo: 'Tempo',
}

/**
 * O cartão inteiro em linhas de leitura: cada campo da aba com texto, o dano
 * com a fórmula da ficha e a conta já feita ("Conta: 160 Força + 5 Balmung =
 * 165"), e os extras (Overload, Requisito, Alcance...) pelo nome que a ficha
 * deu. Campo vazio não entra.
 */
export function leituraDoCartao(cartao: CartaoDaFicha | null, sistema: SistemaDeRpg | null, abaId: string, dano: DanoNaTela): LinhaDaLeitura[] {
  const campos = sistema?.abas.find((aba) => aba.id === abaId)?.campos ?? []
  const rotuloDe = new Map<string, string>(Object.entries(ROTULO_DA_LEITURA))
  for (const campo of campos) rotuloDe.set(campo.id, campo.rotulo.trim() || rotuloDe.get(campo.id) || campo.id)
  const primeiros: readonly string[] = ORDEM_DA_LEITURA
  const ids = [...primeiros, ...campos.map((campo) => campo.id).filter((id) => !primeiros.includes(id))]
  const linhas: LinhaDaLeitura[] = []
  for (const id of ids) {
    const texto = (cartao?.campos[id] ?? '').trim()
    const rotulo = rotuloDe.get(id) ?? id
    if (id === 'dano') {
      if (texto !== '') linhas.push({ rotulo, texto, campo: id })
      // A conta só quando diz algo além da fórmula (a fórmula "-" já é "sem dano").
      if (!dano.semDano && dano.conta !== texto) linhas.push({ rotulo: texto === '' ? rotulo : 'Conta', texto: dano.conta, campo: id })
      continue
    }
    if (texto !== '') linhas.push({ rotulo, texto, campo: id })
  }
  for (const extra of cartao?.extras ?? []) {
    const nome = extra.nome.trim()
    const valor = extra.valor.trim()
    // O "Texto de antes" é o guardado do Desmontar, não linha para ler.
    if ((nome === '' && valor === '') || extra.nome === NOME_DO_TEXTO_DE_ANTES) continue
    linhas.push(valor === '' || nome === '' ? { rotulo: 'Extra', texto: valor || nome } : { rotulo: nome, texto: valor })
  }
  return linhas
}

/**
 * Uma ficha que pode ser alvo, como a mira a lista. Unificação do combate U1
 * (10/11/2026): a mesma forma em toda entrada (o mestre no mapa, o jogador
 * por LAN, a Arena e o site), montada por `alvoDaMira`.
 */
export interface AlvoNaMira {
  tokenId: string
  nome: string
  /** O lado NA LUTA em relação a quem age: 'eu' = a ficha que age (só ela); 'aliado' = luta do lado dela, jogador ou NPC; 'outro' = o outro lado. */
  lado: 'eu' | 'aliado' | 'outro'
  /** A vida chegou a 0. Sem a vida na mão (a ficha do outro lado na tela do jogador), só o que o recorte diz. */
  caiu: boolean
  /** U1: a vida não está cheia (o caído também conta). Só vem junto da `vida`: ausente = quem olha não vê a vida deste alvo. */
  ferido?: boolean
  /** Presente = não pode ser alvo (ficha sem personagem), com a frase. */
  motivo?: string | null
  /**
   * Rework das condições (D10): os selos do alvo com o bloqueio "Não pode ser alvo" (o Invisível). Vale no golpe de alvo
   * escolhido; a área e a ajuda pegam, a não ser que a condição as desligue (`alvoMas`, LC item 1; `motivoDoAlvoNaTecnica`).
   * Ausente = pode, ou quem monta não sabe os selos dele.
   */
  selosDoNaoAlvo?: readonly SeloComARegra[]
  /** Kit magnético (lacuna 4): os nomes dos selos do alvo, para o "só em quem tem o selo ou a etiqueta". Ausente = não sei. */
  nomesDosSelos?: readonly string[]
  /**
   * L6 do laboratório (PRO): quem age está provocado por outra ficha ("Provocado: só mira Bastião"): o golpe de alvo
   * escolhido que não é de ajuda não marca este alvo (`motivoDoAlvoNaTecnica`). Ausente = a mira livre.
   */
  provocado?: string
  /** Kit magnético (lacuna 4): as etiquetas da ficha do alvo (com os itens equipados). Ausente = quem olha não vê a ficha. */
  etiquetas?: readonly string[]
  /** L4 (ACU 2, nº 9b): a Resiste que vale agora no alvo, por categoria (a Âncora com Carga 1 ou mais). Ausente = quem olha não vê a ficha. */
  resistencias?: Partial<Record<CategoriaDoTeste, ResistenciaNoTeste>>
  /** A miniatura: a imagem da forma, a foto do token ou o retrato (referência ou embutida, como na faixa); ausente = as iniciais. */
  imagem?: string | null
  /** A cor da equipe, no anel da miniatura; ausente = o anel neutro. */
  cor?: string | null
  /** F2 (fatia F): a casa do alvo em relação a quem age (colunas e linhas); ausente = sem posição ou sem o tamanho da casa. */
  deslocamento?: Casa
  /** Construtor C3: a ficha do alvo e a de quem age na grade, inteiras (token grande), e para onde quem age olha; ausente = sem posição. */
  naGrade?: GradeDaMira
  /**
   * Pedido de 09/11 (a Bolha): a vida do alvo, para a mira da cura marcar os feridos e mostrar quanto falta.
   * U1: vem sempre que quem olha pode ver: o mestre e a Arena veem todos; o jogador, a dele e a dos aliados
   * jogadores (a regra do recorte: número de NPC não sai). Ausente = quem olha não vê.
   */
  vida?: VidaNaMira
}

/** A vida de um alvo na mira, nos pontos da ficha. */
export interface VidaNaMira {
  atual: number
  maximo: number
}

/**
 * "Ficou da 9b-FOR" (a) e "9b-EMQ" (d): a cura da técnica com o contexto de quem usa, para a mira fechar a conta pela
 * vida de cada alvo que quem olha vê ("Vida que falta do alvo / 2") e dizer quem fica sem cura pelo lado. A prévia não
 * conta os selos de quem recebe (a store conta, `curaComOsSelos`).
 */
export interface CuraNaMira {
  limpeza: LimpezaAMao
  personagem: Personagem
  sistema: SistemaDeRpg
  bonus?: BonusDaBatalha
  acumuladores?: Readonly<Record<string, number>>
}

/** A cura num alvo da mira: o número, o "sem cura" do lado, ou `null` (quem olha não vê a vida, ou a conta não fecha). */
export type CuraNoAlvoDaMira = { tipo: 'cura'; valor: number } | { tipo: 'foraDoLado'; texto: string } | null

export function curaNoAlvoDaMira(cura: CuraNaMira, alvo: Pick<AlvoNaMira, 'lado' | 'vida'>, carga: number): CuraNoAlvoDaMira {
  const lado = cura.limpeza.ladoDaCura
  if (!ladoVale(lado, alvo.lado !== 'outro')) return { tipo: 'foraDoLado', texto: `sem cura: só nos ${lado === 'inimigos' ? 'inimigos' : 'aliados'}` }
  const vidaDoAlvo = alvo.vida === undefined ? null : { atual: alvo.vida.atual, maximo: alvo.vida.maximo }
  const lida = lerCura(formulaDaCura(cura.limpeza, carga), { personagem: cura.personagem, sistema: cura.sistema, arma: null, vidaDoAlvo, bonusDaBatalha: cura.bonus, acumuladores: cura.acumuladores })
  return lida.tipo === 'valor' ? { tipo: 'cura', valor: lida.valor } : null
}

/** "Ficou da 9b-EMQ" (d): o dano que o host zera neste alvo (o outro lado do "Pega em"), em frase; `null` = pega. */
export function danoForaDoLado(golpe: Pick<GolpeNaTela, 'ladoDoDano'>, alvo: Pick<AlvoNaMira, 'lado'>): string | null {
  if (golpe.ladoDoDano === undefined || ladoVale(golpe.ladoDoDano, alvo.lado !== 'outro')) return null
  return `sem dano: só nos ${golpe.ladoDoDano}`
}

/**
 * U1: a vida que a mira mostra, lida como a regra da cura a lê
 * (`motivoDaCuraSemFerido`: o recurso de vida do sistema), para o "ferido" da
 * tela ser o mesmo da regra. `undefined` = sem ficha, sem sistema ou sem vida.
 */
export function vidaNaMira(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null): VidaNaMira | undefined {
  const recurso = recursoDeVida(sistema)
  if (personagem === null || personagem === undefined || recurso === null) return undefined
  const vida = vidaDoPersonagem(personagem, recurso)
  return vida === null ? undefined : { atual: vida.atual, maximo: vida.maximo }
}

/** U1: o que cada entrada sabe de uma ficha antes de ela virar alvo da mira. */
export interface DadosDoAlvo {
  tokenId: string
  nome: string
  lado: AlvoNaMira['lado']
  /** Quem monta já sabe que caiu (a carta do recorte, `tokensCaidos`). Com a vida na mão, a vida em 0 também vale. */
  caiu?: boolean
  motivo?: string | null
  imagem?: string | null
  cor?: string | null
  /** Só quando quem olha pode ver. */
  vida?: VidaNaMira
  /** Rework das condições (D10): os selos do alvo (o nome basta: vale a de fábrica), para o "Não pode ser alvo". Ausente = não sei. */
  selos?: readonly SeloComARegra[]
  /** Kit magnético (lacuna 4): as etiquetas da ficha do alvo, com os itens equipados (`etiquetasDaFicha`). Ausente = não sei. */
  etiquetas?: readonly string[]
  /** L6 (PRO): o motivo do Provocar de quem age, quando este alvo não é quem provocou. */
  provocado?: string
  /** L4 (ACU 2): a Resiste que vale agora no alvo (`resistenciasDaFicha`). Ausente = não sei. */
  resistencias?: Partial<Record<CategoriaDoTeste, ResistenciaNoTeste>>
}

/**
 * U1: UM alvo da mira, igual em toda entrada. Quem monta diz o lado na luta e
 * o que sabe; daqui saem o caído e o ferido, sempre do mesmo jeito.
 */
export function alvoDaMira(dados: DadosDoAlvo): AlvoNaMira {
  const { vida } = dados
  const caiu = dados.caiu === true || (vida !== undefined && vida.atual <= 0)
  const alvo: AlvoNaMira = { tokenId: dados.tokenId, nome: dados.nome, lado: dados.lado, caiu, motivo: dados.motivo ?? null, imagem: dados.imagem ?? null, cor: dados.cor ?? null }
  if (vida !== undefined) {
    alvo.vida = vida
    alvo.ferido = vida.atual < vida.maximo
  }
  const selosDoNaoAlvo = (dados.selos ?? []).filter((selo) => seloComBloqueio(selo, 'naoAlvo'))
  if (selosDoNaoAlvo.length > 0) alvo.selosDoNaoAlvo = selosDoNaoAlvo
  // Kit magnético (lacuna 4): o que a mira sabe do alvo para o "só em quem tem o selo ou a etiqueta".
  if (dados.selos !== undefined) alvo.nomesDosSelos = dados.selos.map((selo) => selo.nome)
  if (dados.etiquetas !== undefined) alvo.etiquetas = dados.etiquetas
  if (dados.provocado !== undefined) alvo.provocado = dados.provocado
  if (dados.resistencias !== undefined && Object.keys(dados.resistencias).length > 0) alvo.resistencias = dados.resistencias
  return alvo
}

/**
 * L4 (ACU 2, nº 9b): a nota da Resiste do alvo na mira ("Âncora Magnética: vantagem"), quando o golpe testa uma categoria
 * em que ela vale agora (a imune vence a de vantagem, como no host). `null` = nada a dizer.
 */
export function resistenciaNoAlvoDaMira(golpe: Pick<GolpeNaTela, 'categoriasDoTeste'>, alvo: Pick<AlvoNaMira, 'resistencias'>): string | null {
  const resistencias = alvo.resistencias
  if (golpe.categoriasDoTeste === undefined || resistencias === undefined) return null
  const valem = golpe.categoriasDoTeste.flatMap((categoria) => {
    const resistencia = resistencias[categoria]
    return resistencia === undefined ? [] : [resistencia]
  })
  const vence = valem.find((resistencia) => resistencia.como === 'imune') ?? valem[0]
  return vence === undefined ? null : notaDaResistenciaNaMira(vence)
}

/** As duas cartas são da mesma equipe (o recorte só leva o nome e a cor; duas equipes com os dois iguais contam como uma). */
function mesmaEquipeNaCarta(a: CartaParaJogador['equipe'], b: CartaParaJogador['equipe']): boolean {
  return a !== undefined && b !== undefined && a.nome === b.nome && a.cor === b.cor
}

/** O lado pela conta do host (`ladoNaLuta`); `null` = o estado não traz o lado de nenhuma das duas (o host de antes). */
function ladoQueOHostMandou(carta: Pick<CartaParaJogador, 'ladoNaLuta'>, quemAge: Pick<CartaParaJogador, 'ladoNaLuta'>): 'aliado' | 'outro' | null {
  if (carta.ladoNaLuta === undefined && quemAge.ladoNaLuta === undefined) return null
  return carta.ladoNaLuta === quemAge.ladoNaLuta ? 'aliado' : 'outro'
}

/**
 * U1: o lado de uma carta do RECORTE em relação a quem age, pela regra da
 * luta (`ladoNaBatalha`, a que o host confere), com o que o recorte traz:
 *  - a ficha que age é 'eu', só ela (a outra ficha do mesmo jogador é aliada);
 *  - o lado que o host mandou (`ladoNaLuta`, 10/11/2026) vence o resto: é a
 *    conta que ele confere, e é por ela que o NPC emprestado acha os aliados
 *    DELE. Só uma das duas com lado = a outra não tem lado na luta: o outro
 *    lado. Nenhuma das duas (o host de antes) = as regras abaixo;
 *  - as duas com equipe: a mesma equipe é aliada, outra é o outro lado. É por
 *    aqui que o NPC da equipe dos jogadores (o Tree) vira aliado na tela do
 *    jogador, e que a Arena (tudo "meu" no recorte) separa o Lado A do B;
 *  - sem as duas equipes, ficha de jogador: vale o recorte (os colegas);
 *  - sem as duas equipes, NPC que age (o emprestado, sem equipe): do lado dele
 *    ficam os outros sem equipe que não são do jogador (os outros NPCs).
 */
export function ladoDaCartaNaMira(carta: Pick<CartaParaJogador, 'tokenId' | 'lado' | 'equipe' | 'ladoNaLuta'>, quemAge: Pick<CartaParaJogador, 'tokenId' | 'equipe' | 'ladoNaLuta'>, npcQueAge: boolean): AlvoNaMira['lado'] {
  if (carta.tokenId === quemAge.tokenId) return 'eu'
  const doHost = ladoQueOHostMandou(carta, quemAge)
  if (doHost !== null) return doHost
  if (carta.equipe !== undefined && quemAge.equipe !== undefined) return mesmaEquipeNaCarta(carta.equipe, quemAge.equipe) ? 'aliado' : 'outro'
  if (!npcQueAge) return carta.lado === 'outro' ? 'outro' : 'aliado'
  return carta.lado === 'outro' && carta.equipe === undefined && quemAge.equipe === undefined ? 'aliado' : 'outro'
}

/** U1: o que a mira do recorte precisa para listar os alvos. */
export interface MiraDoRecorte {
  cartas: readonly CartaParaJogador[]
  /** A carta de quem age (a da vez, a do contra-ataque guardado, o dono do lembrete); `null` = ninguém age: o lado fica o do recorte. */
  quemAge: CartaParaJogador | null
  /** As fichas que quem olha tem inteiras: as dele e as dos aliados (na Arena, todas as cópias). É daqui que sai a vida. */
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  nomeDe: (tokenId: string) => string
  imagemDe: (tokenId: string) => string | null
  /**
   * A vida que TODOS podem ver, por ficha (o site, onde a ficha é pública): entra só onde a ficha inteira e a carta não
   * trazem a vida. Não muda o lado de ninguém. Ausente = sem vida pública (a mesa por LAN).
   */
  vidaPublica?: (tokenId: string) => VidaNaMira | null
  /**
   * L4 (ACU 2, nº 9b): o combate das fichas de quem olha (`estado.meus`: na Arena, todas as cópias; na LAN, só as dele),
   * para a Resiste que vale agora no alvo (a Âncora com Carga 1 ou mais). Ausente = não sei.
   */
  combates?: readonly CombateParaJogador[]
}

/** L4 (ACU 2, nº 9b): a Resiste que vale agora na ficha do recorte, pelo combate dela em `combates`; sem o combate, nada. */
function resistenciasNoRecorte(ficha: Personagem, carta: Pick<CartaParaJogador, 'selos'>, mira: Pick<MiraDoRecorte, 'combates' | 'sistema'>): Pick<DadosDoAlvo, 'resistencias'> {
  const combate = combateDoJogador(mira.combates?.find((meu) => meu.personagemId === ficha.id), null)
  if (combate === undefined) return {}
  return { resistencias: resistenciasDaFicha(ficha, combate, mira.sistema, carta.selos?.map((selo) => selo.nome)) }
}

/**
 * U1: os alvos da mira a partir do RECORTE (o jogador por LAN, a Arena, o
 * site), na ordem das cartas. A mesma montagem do mestre no mapa
 * (`alvoDaMira`): o lado na luta, a vida quando quem olha a tem, o ferido e o
 * caído. A carta do bando vira os invocados dela. O NPC que luta do lado de
 * quem olha chega com a vida na carta (`carta.vida`), e daí o ferido e o caído.
 */
export function alvosDoRecorte(mira: MiraDoRecorte): AlvoNaMira[] {
  const { cartas, quemAge, personagens, sistema, nomeDe, imagemDe } = mira
  const vidaPublica = (tokenId: string): VidaNaMira | undefined => mira.vidaPublica?.(tokenId) ?? undefined
  const fichaDe =(personagemId: string | undefined) => (personagemId === undefined ? undefined : personagens.find((candidato) => candidato.id === personagemId))
  const npcQueAge = fichaDe(quemAge?.personagemId)?.tipo === 'npc'
  const ladoDe = (carta: CartaParaJogador): AlvoNaMira['lado'] => (quemAge === null ? carta.lado : ladoDaCartaNaMira(carta, quemAge, npcQueAge))
  // L6 (PRO): o Provocar forte de quem age (o selo do recorte diz quem ele pode mirar).
  const soMira = quemAge?.selos?.find((selo) => selo.soMira !== undefined)
  const provocadoEm = (tokenId: string): Pick<DadosDoAlvo, 'provocado'> =>
    soMira?.soMira === undefined || tokenId === soMira.soMira.tokenId || tokenId === quemAge?.tokenId ? {} : { provocado: `${soMira.nome}: só mira ${soMira.soMira.nome}` }
  const vistos = new Set<string>()
  const alvos: AlvoNaMira[] = []
  for (const carta of cartas) {
    const { bando } = carta
    // Invocação F3: a carta do bando não é ficha do mapa; os invocados dela são os alvos, do lado e com a cor do dono.
    if (bando !== undefined) {
      const dono = bando.donoTokenId === undefined ? undefined : cartas.find((candidata) => candidata.tokenId === bando.donoTokenId && candidata.bando === undefined)
      // Dono fora da vista: a carta do bando traz o lado dele na luta; sem ele (o host de antes), o lado do recorte.
      const doDono = dono !== undefined ? ladoDe(dono) : ((quemAge === null ? null : ladoQueOHostMandou(carta, quemAge)) ?? carta.lado)
      for (const membro of bando.membros) {
        if (vistos.has(membro.tokenId)) continue
        vistos.add(membro.tokenId)
        alvos.push(alvoDaMira({ tokenId: membro.tokenId, nome: membro.nome.trim() || nomeDe(membro.tokenId), lado: doDono === 'outro' ? 'outro' : 'aliado', imagem: imagemDe(membro.tokenId), cor: dono?.equipe?.cor ?? null, vida: membro.vida ?? vidaPublica(membro.tokenId), ...provocadoEm(membro.tokenId) }))
      }
      continue
    }
    if (vistos.has(carta.tokenId)) continue
    vistos.add(carta.tokenId)
    const ficha = fichaDe(carta.personagemId)
    alvos.push(
      alvoDaMira({
        tokenId: carta.tokenId,
        nome: carta.nome.trim() || nomeDe(carta.tokenId),
        lado: ladoDe(carta),
        caiu: carta.caiu === true,
        // A carta "outro" do recorte não diz se tem personagem: o host confere.
        motivo: carta.lado !== 'outro' && carta.personagemId === undefined ? MOTIVO_SEM_PERSONAGEM : null,
        // A imagem da carta na faixa: a forma, a foto do token e o retrato (só de ficha que quem olha já tem).
        imagem: imagemDe(carta.tokenId) ?? ficha?.retrato ?? null,
        cor: carta.equipe?.cor ?? null,
        // A ficha inteira (a dele, a do aliado); sem ela, a vida que o host pôs na carta (o NPC que luta do lado dele); sem as duas, a pública (o site).
        vida: vidaNaMira(ficha, sistema) ?? carta.vida ?? vidaPublica(carta.tokenId),
        // Rework das condições (D10): os selos da carta (o nome), para o "Não pode ser alvo" do Invisível.
        ...(carta.selos === undefined ? {} : { selos: carta.selos }),
        // Kit magnético (lacuna 4): as etiquetas só da ficha que quem olha tem (a dele, a do aliado); a do inimigo, o host confere.
        ...(ficha === undefined || ficha === null ? {} : { etiquetas: etiquetasDaFicha(ficha) }),
        // L4 (ACU 2, nº 9b): a Resiste do alvo só com a ficha e o combate dele na mão (na Arena, todos; na LAN, a dele).
        ...(ficha === undefined || ficha === null ? {} : resistenciasNoRecorte(ficha, carta, mira)),
        ...provocadoEm(carta.tokenId),
      }),
    )
  }
  return alvos
}

/**
 * Pedido de 09/11/2026 (a Bolha do NPC "não curou nada"): quem a mira da cura
 * marca ao abrir. Antes ela abria só em quem usa, mesmo com a vida cheia, e o
 * Executar gastava o custo sem curar ninguém. Agora: os feridos do lado de
 * quem usa (ele junto), o mais ferido primeiro, até o teto de alvos da técnica.
 * `null` = ninguém ferido, ou a lista não traz a vida: vale a regra de sempre.
 * Quem caiu não entra sozinho (o mestre marca à mão, se a mesa deixar).
 */
export function feridosParaACura(alvos: readonly AlvoNaMira[], teto: number): string[] | null {
  const falta = vidaQueFalta
  const feridos = alvos.filter((alvo) => alvo.lado !== 'outro' && !alvo.motivo && !alvo.caiu && falta(alvo) > 0).sort((a, b) => falta(b) - falta(a))
  return feridos.length === 0 ? null : feridos.slice(0, Math.max(1, teto)).map((alvo) => alvo.tokenId)
}

/** Quanto falta para a vida encher; sem a vida na lista, 0. */
function vidaQueFalta(alvo: AlvoNaMira): number {
  return alvo.vida === undefined ? 0 : Math.max(0, alvo.vida.maximo - alvo.vida.atual)
}

/**
 * Conserto de 09/11/2026 (achado 5): ninguém do lado de quem usa está ferido,
 * e a lista sabe disso (traz a vida). A mira da cura abre sem alvo marcado e
 * diz a frase, em vez de marcar quem usa com a vida cheia. Lista sem a vida (a
 * tela do jogador) = `false`: vale a regra de sempre.
 */
export function semFeridoDoLado(alvos: readonly AlvoNaMira[]): boolean {
  const doLado = alvos.filter((alvo) => alvo.lado !== 'outro' && !alvo.motivo && !alvo.caiu && alvo.vida !== undefined)
  return doLado.length > 0 && doLado.every((alvo) => vidaQueFalta(alvo) === 0)
}

/**
 * A técnica é de ajuda: cura, ou ninguém reage a ela (Buff; a peça "em si" e
 * "nos aliados"). O golpe certo nos inimigos (a peça "não erra", o teste
 * rolado ao usar) também não tem reação, mas é golpe: antes a mira dele abria
 * sem alvo, com os aliados na frente e os inimigos atrás do "mostrar todos".
 */
export function golpeDeAjuda(golpe: Pick<GolpeNaTela, 'cura' | 'reacao' | 'contraInimigos' | 'golpeCerto'>): boolean {
  return golpe.cura === true || (golpe.reacao === 'nunca' && golpe.contraInimigos !== true && golpe.golpeCerto !== true)
}

/**
 * Conserto de 09/11/2026 (a Bolha do Tree): os alvos na ordem da AJUDA. A
 * ordem de sempre (`alvosNaOrdemDaMira`) é a do golpe: inimigos primeiro. Na
 * cura e no Buff, primeiro quem é do lado de quem usa: os feridos (o mais
 * ferido antes), depois o resto do lado, e por último o outro lado. Dentro de
 * cada grupo a ordem que veio se mantém.
 */
export function alvosNaOrdemDaAjuda<T extends AlvoNaMira>(alvos: readonly T[]): T[] {
  const grupo = (alvo: T): number => (alvo.lado === 'outro' ? 2 : vidaQueFalta(alvo) > 0 && !alvo.caiu ? 0 : 1)
  return alvos
    .map((alvo, indice) => ({ alvo, indice }))
    .sort((a, b) => grupo(a.alvo) - grupo(b.alvo) || (grupo(a.alvo) === 0 ? vidaQueFalta(b.alvo) - vidaQueFalta(a.alvo) : 0) || a.indice - b.indice)
    .map(({ alvo }) => alvo)
}

/**
 * U1 (decisão 3 do plano de unificação): o alvo SERVE à técnica, e por isso
 * fica à vista quando a mira abre; o resto vai para trás do "mostrar todos".
 *  - golpe: os inimigos de pé;
 *  - cura: os feridos do lado de quem usa (ele junto). O aliado cuja vida quem
 *    olha não vê (o NPC da equipe, na tela do jogador) fica à vista: pode
 *    estar ferido, e só o host sabe;
 *  - outra ajuda (Buff): o lado de quem usa, de pé.
 */
/**
 * Fase 6 (H14): o caído que o reviver serve: o do lado de quem usa (o contrário de toda outra ajuda). L6c do laboratório
 * (o Erguer): o reviver com o alvo nos inimigos (`contraInimigos`) serve ao INIMIGO caído.
 */
export function caidoQueOReviverServe(golpe: Pick<GolpeNaTela, 'contraInimigos'>, alvo: Pick<AlvoNaMira, 'caiu' | 'lado'>): boolean {
  return alvo.caiu && (golpe.contraInimigos === true ? alvo.lado === 'outro' : alvo.lado !== 'outro')
}

export function alvoServeAoAbrir(golpe: Pick<GolpeNaTela, 'cura' | 'reacao' | 'contraInimigos' | 'golpeCerto' | 'reviver'>, alvo: AlvoNaMira): boolean {
  if (golpe.reviver === true) return !alvo.motivo && caidoQueOReviverServe(golpe, alvo)
  if (alvo.motivo || alvo.caiu) return false
  if (!golpeDeAjuda(golpe)) return alvo.lado === 'outro'
  if (alvo.lado === 'outro') return false
  return golpe.cura !== true || alvo.vida === undefined || vidaQueFalta(alvo) > 0
}

/** U1: o que a mira sabe a mais ao abrir. */
export interface AberturaDaMira {
  /** A sugestão do app (a vez do NPC): `undefined` = sem sugestão (vale a regra); `null` = a sugestão é não marcar ninguém. */
  sugerido?: string | null
  /** Quem está na área, quando quem monta já calculou; ausente = a conta daqui (a grade, ou a casa de cada alvo). */
  daArea?: readonly string[]
  /** Para onde a área montada aponta; ausente = a frente de quem age (`direcaoDaAreaAoAbrir`). */
  direcao?: LadoDaMira
}

/**
 * U1 (decisão 3): QUEM A MIRA MARCA AO ABRIR, a regra única para toda entrada.
 * Nunca abre marcada num alvo que a regra vai recusar:
 *  - cura: os feridos do lado de quem usa, o mais ferido primeiro, até o teto
 *    da técnica; ninguém ferido = SEM alvo marcado (a mira diz por quê);
 *  - ajuda em quem usa (Buff): a ficha que age;
 *  - técnica sem alvo: ninguém;
 *  - área: quem está nela (a montada, mesmo ninguém);
 *  - golpe: a sugestão do app, ou o primeiro inimigo de pé da lista (o mais
 *    perto); sem inimigo de pé, SEM alvo marcado (nunca um aliado, nunca quem age).
 */
export function marcadosAoAbrirAMira(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], abertura: AberturaDaMira = {}): string[] {
  const valido = (tokenId: string): boolean => alvos.some((alvo) => alvo.tokenId === tokenId && !alvo.motivo)
  if (golpe.cura === true) return feridosParaACura(alvos, golpe.tetoDeAlvos ?? 1) ?? []
  // Fase 6 (H14): o reviver abre no primeiro caído do lado de quem usa; ninguém caído = ninguém marcado (a mira diz por quê).
  if (golpe.reviver === true) {
    const caido = alvos.find((alvo) => alvoServeAoAbrir(golpe, alvo))
    return caido === undefined ? [] : [caido.tokenId]
  }
  // Fase 6: a área longe só marca depois que quem usa escolhe o centro.
  if (golpe.area?.centro !== undefined) return []
  if (golpe.alvoEmSi === true) {
    const quemUsa = alvos.find((alvo) => alvo.lado === 'eu' && !alvo.motivo)
    return quemUsa === undefined ? [] : [quemUsa.tokenId]
  }
  if (golpe.semAlvo === true) return []
  if (golpe.area !== undefined) {
    const pelaGrade = golpe.areaPelaGrade === true && miraComGrade(alvos)
    // A ajuda que pega quem usa (a Bênção "com ele"): as casas dele acendem no chão, e ele vem marcado como os aliados.
    const comQuemUsa = golpeDeAjuda(golpe)
    const daArea = abertura.daArea ?? (pelaGrade ? alvosNaAreaPelaGrade(golpe.area, alvos, abertura.direcao ?? direcaoDaAreaAoAbrir(golpe.area, alvos), undefined, comQuemUsa) : alvosNaAreaDaMira(golpe.area, alvos, comQuemUsa))
    if (pelaGrade || daArea.length > 0) return daArea.filter(valido).slice(0, ALVOS_MAX)
  }
  const { sugerido } = abertura
  if (sugerido === null) return []
  if (sugerido !== undefined && valido(sugerido)) return [sugerido]
  const primeiro = alvos.find((alvo) => alvoServeAoAbrir(golpe, alvo))
  return primeiro === undefined || golpeDeAjuda(golpe) ? [] : [primeiro.tokenId]
}

/** Construtor C3: onde o alvo e quem age estão na grade (a ficha inteira de cada um). */
export interface GradeDaMira {
  ficha: PegadaNaGrade
  deQuemAge: PegadaNaGrade
  /** Para onde quem age olha (a rotação do token); `null` = o mestre nunca deu frente. */
  frente: Direcao | null
  /**
   * Fase C do alcance: as paredes e a grade da conta das casas (`mapaDoAlcance`, do mapa que a tela
   * tem: o mestre, o inteiro; o jogador, o recorte). Ausente = sem parede (a Arena), só a distância.
   */
  mapa?: MapaDoAlcance
  /**
   * Fase E do alcance: os selos de quem age que mudam o alcance (Ofuscado, Mira Firme), na ordem da
   * carta, para a mira contar como o host (`alcanceComCondicoes`). Ausente = nenhum.
   */
  condicoes?: readonly SeloQueMudaOAlcance[]
}

/** A ficha sem personagem não é alvo (a store recusa): fica na lista, apagada. */
export const MOTIVO_SEM_PERSONAGEM = 'sem ficha ligada'

/**
 * A recusa dita a quem opera como mestre (a vez do NPC no mapa, a Arena)
 * quando a regra não dá o motivo: a frase do `MenuDaVez` fala de conexão, que
 * é do jogador na LAN.
 */
export const RECUSA_SEM_MOTIVO = 'A regra recusou: confira a ação, o custo, a recarga e o alvo.'

/** Uma ficha do mapa como a ordem da mira a lê: a posição (px do mundo); sem posição, vai para o fim do lado dela. */
export interface FichaComPosicao {
  id: string
  x?: number
  y?: number
  /** Construtor C3: casas por lado (o token grande ocupa várias); ausente = 1. */
  size?: number
  /** Construtor C3: a rotação do token (graus, 0 = para cima), para a frente de quem age. */
  rotation?: number
}

/**
 * C4 (lote de 01/11): os alvos na ordem da mira, do ponto de vista de `deTokenId`:
 * inimigos do mais perto ao mais longe, os aliados depois, quem age por último
 * (`ordenarAlvosDaMira`). `tamanhoDaCasa` ausente (a Arena) = a conta em px, que
 * dá a mesma ordem fora do empate dentro da casa.
 */
export function alvosNaOrdemDaMira<T extends AlvoNaMira>(alvos: readonly T[], fichas: readonly FichaComPosicao[], deTokenId: string, tamanhoDaCasa?: number, mapa?: MapaDoAlcance, condicoes?: readonly SeloQueMudaOAlcance[]): T[] {
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha] as const))
  const ponto = (tokenId: string) => {
    const ficha = porId.get(tokenId)
    return ficha === undefined || ficha.x === undefined || ficha.y === undefined ? undefined : { x: ficha.x, y: ficha.y }
  }
  const temCasa = tamanhoDaCasa !== undefined && Number.isFinite(tamanhoDaCasa) && tamanhoDaCasa > 0
  const casa = temCasa ? tamanhoDaCasa : 1
  const origem = ponto(deTokenId)
  const ordenados = ordenarAlvosDaMira(alvos, (tokenId) => blocosEntreTokens(origem, ponto(tokenId), casa))
  if (!temCasa || origem === undefined) return ordenados
  // F2 (fatia F, Giro de Pá): a casa de cada alvo em relação a quem age, para a mira marcar quem está na área.
  const casaDe = (p: { x: number; y: number }): Casa => ({ col: Math.floor(p.x / casa), row: Math.floor(p.y / casa) })
  const daOrigem = casaDe(origem)
  // Construtor C3: a ficha inteira na grade, pela mesma casa de referência do passo em batalha, com o corpo onde ele está (`pegadaDaFichaEm`, o mesmo do host).
  const pegadaDe = (p: { x: number; y: number }, tokenId: string): PegadaNaGrade => {
    const size = porId.get(tokenId)?.size
    return pegadaDaFichaEm(p, size, casa)
  }
  const deQuemAge = pegadaDe(origem, deTokenId)
  const frente = direcaoDaRotacao(porId.get(deTokenId)?.rotation)
  return ordenados.map((alvo) => {
    const p = ponto(alvo.tokenId)
    if (p === undefined) return alvo
    const dele = casaDe(p)
    const naGrade: GradeDaMira = { ficha: pegadaDe(p, alvo.tokenId), deQuemAge, frente }
    if (mapa !== undefined) naGrade.mapa = mapa
    if (condicoes !== undefined && condicoes.length > 0) naGrade.condicoes = condicoes
    return { ...alvo, deslocamento: { col: dele.col - daOrigem.col, row: dele.row - daOrigem.row }, naGrade }
  })
}

/** Onde cada ficha está na grade e para onde olha, como a tela as tem. */
export interface PosicoesDaTela {
  pegadaDoToken: (tokenId: string) => PegadaNaGrade | null
  /** `null` = a ficha nunca ganhou frente (sem `rotation`) ou não está na tela. */
  frenteDoToken: (tokenId: string) => Direcao | null
}

/**
 * L4 (9b-SOS (a) e (b)): a pegada e a frente de cada ficha pelo que a tela tem (x, y, size e rotation, a mesma conta da
 * ordem da mira), para o "pelas costas" da prévia. Sem o lado da casa (a mesa sem grade) = `undefined`: não sei.
 */
export function posicoesDaTela(fichas: readonly FichaComPosicao[], tamanhoDaCasa: number | undefined): PosicoesDaTela | undefined {
  if (tamanhoDaCasa === undefined || !Number.isFinite(tamanhoDaCasa) || tamanhoDaCasa <= 0) return undefined
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha] as const))
  return {
    pegadaDoToken: (tokenId) => {
      const ficha = porId.get(tokenId)
      return ficha?.x === undefined || ficha.y === undefined ? null : pegadaDaFichaEm({ x: ficha.x, y: ficha.y }, ficha.size, tamanhoDaCasa)
    },
    frenteDoToken: (tokenId) => direcaoDaRotacao(porId.get(tokenId)?.rotation),
  }
}

/** O que a tela de quem joga sabe de um alvo para o "Só se" (o nome, os selos e, só com a barra à vista, a vida). */
export type AlvoDoSoSeNaTela = Pick<AlvoNoContexto, 'nome' | 'barraVisivel' | 'vida' | 'selos' | 'tipo'>

/**
 * L4 (9b-SOS (b)): o "Só se" de um alvo na mira de quem joga pela tela do jogador (o menu da vez, o bando e, na Arena,
 * todas as fichas). O retrato é o do menu (`quemUsa`) com só esse alvo. A vida do alvo só entra com a barra dele à vista
 * (decisão do Claude, 04/12: o NPC na LAN fica "não sei" e o x2 da vida não aparece; o host confere). O que a tela não
 * sabe (a marca, quem já agiu) fica "não sei" e não liga, como no host sem certeza.
 */
export function soSeNoAlvoDaTela(quemUsa: QuemUsaNoContexto, posicoes: PosicoesDaTela | undefined, alvoDe: (tokenId: string) => AlvoDoSoSeNaTela | undefined): (soSe: SoSe, tokenId: string) => boolean {
  return (soSe, tokenId) => {
    const sabido = alvoDe(tokenId)
    const alvo: AlvoNoContexto = { tokenId, nome: sabido?.nome ?? 'Ficha', barraVisivel: sabido?.barraVisivel === true }
    if (sabido?.selos !== undefined) alvo.selos = sabido.selos
    if (sabido?.tipo !== undefined) alvo.tipo = sabido.tipo
    if (sabido?.vida !== undefined && alvo.barraVisivel) alvo.vida = sabido.vida
    const minha = posicoes?.pegadaDoToken(quemUsa.tokenId) ?? null
    const dele = posicoes?.pegadaDoToken(tokenId) ?? null
    const frente = posicoes?.frenteDoToken(tokenId) ?? null
    if (tokenId !== quemUsa.tokenId && minha !== null && dele !== null && frente !== null) alvo.deCostas = atrasDaFrente(dele, frente, minha)
    return soSeVale(soSe, { quemUsa, alvos: [alvo] })
  }
}

/**
 * L4 (9b-SOS (b)): o alvo como o recorte do jogador o tem: os selos da carta (para todos que a veem) e a vida só das
 * fichas que esta tela tem (a dele e a dos aliados; na Arena, todas): é a barra que ele vê. Fora da ordem = não sei.
 */
export function alvoDoSoSeNoRecorte(cartas: readonly Pick<CartaParaJogador, 'tokenId' | 'personagemId' | 'nome' | 'selos'>[], fichas: readonly Personagem[], sistema: SistemaDeRpg, tokenId: string): AlvoDoSoSeNaTela | undefined {
  const carta = cartas.find((candidata) => candidata.tokenId === tokenId)
  if (carta === undefined) return undefined
  const ficha = carta.personagemId === undefined ? undefined : fichas.find((candidata) => candidata.id === carta.personagemId)
  const alvo: AlvoDoSoSeNaTela = { nome: ficha?.nome.trim() || carta.nome.trim() || 'Ficha', barraVisivel: ficha !== undefined }
  if (carta.selos !== undefined) alvo.selos = carta.selos.map((selo) => selo.nome)
  const vida = ficha === undefined ? undefined : contextoDoMenuDoJogador(ficha, sistema, tokenId, undefined).quemUsa.vida
  if (vida !== undefined) alvo.vida = vida
  return alvo
}

const ROTULO_DA_ACAO: Record<AcaoDaTecnica | 'passiva', string> = {
  simples: 'Simples',
  completa: 'Completa',
  bonus: 'Bônus',
  livre: 'Livre',
  // Kit magnético (lacuna 7): a técnica de Ação de Movimento.
  movimento: 'Movimento',
  passiva: 'Passiva',
}

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function formatarNumero(valor: number): string {
  return numero.format(valor)
}

export function textoDaAcao(acao: AcaoDaTecnica | 'passiva' | null): string {
  return acao === null ? 'Ação ?' : ROTULO_DA_ACAO[acao]
}

/** "45 SP", "? SP", "15 SP por turno"; `null` = não custa. */
export function textoDoCusto(custo: LeituraDoCusto): string | null {
  switch (custo.tipo) {
    case 'nada':
      return null
    case 'valor':
      return `${formatarNumero(custo.valor)} ${custo.recurso.toUpperCase()}${custo.porTurno ? ' por turno' : ''}`
    case 'pergunta':
      return `? ${custo.recurso.toUpperCase()}`
  }
}

/** "Recarga 1" (o que falta, se está recarregando), "1/2 usos", "Overload"; `null` = livre. */
export function textoDoTempo(tempo: LeituraDoTempo, combate: CombateDoPersonagem | undefined, cartaoId: string): string | null {
  switch (tempo.tipo) {
    case 'livre':
      return null
    case 'recarga': {
      // P1: a recarga guarda o "+1" da vez do uso; a tela mostra as vezes que ainda ficam bloqueadas.
      const falta = vezesDeRecarga(combate?.recargas[cartaoId] ?? 0, tempo)
      return falta > 0 ? `Recarga ${falta}/${tempo.turnos}` : `Recarga ${tempo.turnos}`
    }
    case 'usos':
      return `${combate?.usos[cartaoId] ?? 0}/${tempo.vezes} usos`
    case 'overload':
      return 'Overload'
    case 'texto':
      return tempo.texto.trim() || null
  }
}

/**
 * ARMAS-FONTE-UNICA §7: na arma montada, os usos dizem o que sobra ("Restam 2 de 3"); a técnica segue
 * "1/3 usos" (gastos). O resto do tempo (recarga, Overload) é o mesmo da técnica.
 */
export function textoDoTempoDaArma(tempo: LeituraDoTempo, combate: CombateDoPersonagem | undefined, cartaoId: string): string | null {
  if (tempo.tipo !== 'usos') return textoDoTempo(tempo, combate, cartaoId)
  return `Restam ${Math.max(0, tempo.vezes - (combate?.usos[cartaoId] ?? 0))} de ${tempo.vezes}`
}

/** F2 (fatia B): uma mudança por resposta, como a mira a usa: o dano já lido e o selo; `null` = a resposta não muda aquilo. */
export interface RespostaNaTela {
  chave: string
  valor: string | number
  dano: DanoNaTela | null
  selo: SeloDoGolpe | null
}

/** A leitura do dano em texto de tela. */
export function danoNaTela(leitura: LeituraDoDano): DanoNaTela {
  switch (leitura.tipo) {
    case 'semDano':
      return { valor: null, conta: 'Sem dano', semDano: true }
    case 'valor':
      return { valor: leitura.valor, conta: leitura.conta, semDano: false }
    case 'precisaArma':
      return { valor: null, conta: `Precisa de uma arma: ${leitura.conta}`, semDano: false }
    case 'precisaAlvo':
      return { valor: null, conta: 'Depende da vida do alvo: o app calcula ao lançar', semDano: false, pelaVida: true }
    case 'naoEntende':
      return { valor: null, conta: leitura.texto.trim() === '' ? 'A ficha não diz: digite o dano' : `"${leitura.texto.trim()}": digite o dano`, semDano: false }
  }
}

/** A aba das técnicas (a das transformações também guarda técnicas desta aba). */
const ABA_DAS_TECNICAS = 'habilidades'
const ABA_DAS_ARMAS = 'armas'

/**
 * As balas da técnica cuja fórmula diz "Dano da Bala" (tipos de habilidade
 * F1): uma por tipo de bala da arma que entra na conta, com o dano da técnica
 * já feito com ela. Sem arma, arma sem balas ou fórmula sem bala: nenhuma.
 * Construtor C1 (revisão): no cartão montado, a fórmula e a prévia são as da
 * peça (o campo Dano é só descrição), a mesma conta que o host confere.
 */
function balasDaTecnica(cartao: CartaoDaFicha, personagem: Personagem, sistema: SistemaDeRpg, arma: ArmaDaFicha | null, bonus: BonusDaBatalha | undefined, acumuladores: Readonly<Record<string, number>> | undefined): BalaNaTela[] {
  const formula = formulaDoDanoDasPecas(cartao) ?? cartao.campos[CAMPO_DO_DANO] ?? ''
  if (arma === null || arma.balas.length === 0 || !formulaUsaBala(formula)) return []
  const montado = cartaoMontado(cartao)
  return arma.balas.map((bala) => ({
    id: bala.id,
    nome: bala.nome,
    danoTexto: bala.dano,
    efeito: bala.efeito,
    quantidade: bala.quantidade,
    ...municaoNaTela(bala),
    dano: danoNaTela(montado ? danoDaTecnica(cartao, { personagem, sistema, arma, bala, bonusDaBatalha: bonus, acumuladores }) : lerDano(formula, { personagem, sistema, arma, vidaDoAlvo: null, bala, bonusDaBatalha: bonus, acumuladores })),
  }))
}

/** O bônus que vai junto do golpe (para pintar a conta): só quando algum selo soma. */
function comBonus(bonus: BonusDaBatalha | undefined): { bonus?: BonusDaBatalha } {
  return bonus === undefined || Object.keys(bonus).length === 0 ? {} : { bonus }
}

/**
 * Tipos de habilidade F4: a evolução da técnica nesta batalha (`todas` = as
 * técnicas que valem agora). Base que evolui: "Evolui" até Evoluir; depois,
 * "Evoluída" (sem link: o efeito vira o da Evolution) ou "Evoluiu" (com link:
 * apagada, use a outra). A técnica do "Evolui para" de outra: "Evoluída"
 * (apagada até a base evoluir: o motivo vem de `motivoDaTecnica`).
 */
function evolucaoNaTela(cartao: CartaoDaFicha, todas: readonly CartaoDaFicha[], evoluidas: readonly string[] | undefined, overloadUsado = false): EvolucaoNaTela | undefined {
  const evolucao = evolucaoDe(cartao, todas)
  if (evolucao === null) {
    const [base] = basesDaEvolucao(cartao, todas)
    if (base === undefined) return undefined
    const nomeDaBase = base.nome.trim() || 'a base'
    return { marca: 'Evoluída', podeEvoluir: false, para: null, paraNaoAchada: null, overload: false, condicoes: '', dica: `A versão evoluída de ${nomeDaBase}: libera quando ${nomeDaBase} evoluir nesta batalha` }
  }
  const evoluiu = evoluiuNaBatalha(evoluidas, cartao.id)
  const para = evolucao.para === null ? null : evolucao.para.nome.trim() || 'a evoluída'
  const paraNaoAchada = evolucao.para === null && evolucao.paraEscrito !== '' ? evolucao.paraEscrito : null
  const base = { podeEvoluir: !evoluiu, para, paraNaoAchada, overload: evolucao.para === null && evolucao.overload, condicoes: evolucao.condicoes }
  if (!evoluiu) {
    const vira = para !== null ? `vira ${para}` : evolucao.overload ? 'o efeito vira o da Evolução, como Overload' : 'o efeito vira o da Evolução'
    return { ...base, marca: 'Evolui', dica: `Evolui nesta batalha: ${vira}` }
  }
  // F2b (revisão da fatia F, CAÇA AS BRUXAS!): depois da evoluída usada (Overload, 1 por batalha) a base volta; a dica não manda mais para ela.
  // P12 (migração das habilidades, R2): pelo cartão, a técnica montada também volta.
  if (para !== null && overloadUsado && mecanicaDoCartao(cartao)?.voltaDepoisDoOverload === true) return { ...base, marca: 'Evoluiu', dica: `${para} já foi usada (Overload, 1 por batalha): esta técnica volta, sem evoluir de novo` }
  if (para !== null) return { ...base, marca: 'Evoluiu', dica: `Evoluiu nesta batalha: use ${para}` }
  return { ...base, marca: 'Evoluída', dica: base.overload ? 'Evoluída nesta batalha: vale o efeito da Evolução, como Overload' : 'Evoluída nesta batalha: vale o efeito da Evolução' }
}

/** Tipos de habilidade F4: as opções da técnica com o pré-preenchimento de cada uma; uma só (sem escolha) = `undefined`. */
function opcoesNaTela(cartao: CartaoDaFicha, personagem: Personagem, sistema: SistemaDeRpg, arma: ArmaDaFicha | null, bonus: BonusDaBatalha | undefined, acumuladores: Readonly<Record<string, number>> | undefined): OpcaoNaTela[] | undefined {
  const variantes = variantesDe(cartao)
  if (variantes.length < 2) return undefined
  const ctx = { personagem, sistema, arma, vidaDoAlvo: null, bonusDaBatalha: bonus, acumuladores }
  return variantes.map((variante) => {
    // A principal é a técnica como sempre: o dano e o selo do golpe.
    const lido = variante.principal ? { dano: null, selo: null } : preenchimentoDaVariante(cartao, variante, ctx)
    return { chave: variante.chave, rotulo: variante.rotulo, texto: variante.texto, principal: variante.principal, dano: lido.dano === null ? null : danoNaTela(lido.dano), selo: lido.selo }
  })
}

/** Tipos de habilidade F4: a base evoluída sem link lê o efeito da Evolution no lugar do Efeito (e diz que é o evoluído). */
function leituraEvoluida(leitura: LinhaDaLeitura[], efeito: string): LinhaDaLeitura[] {
  const linha: LinhaDaLeitura = { rotulo: 'Efeito evoluído', texto: efeito, campo: CAMPO_DO_EFEITO }
  const indice = leitura.findIndex((candidata) => candidata.campo === CAMPO_DO_EFEITO)
  if (indice < 0) return [linha, ...leitura]
  return leitura.map((candidata, i) => (i === indice ? linha : candidata))
}

function golpeDaTecnica(
  tecnica: TecnicaNoMenu,
  personagem: Personagem,
  sistema: SistemaDeRpg,
  combate: CombateDoPersonagem | undefined,
  arma: ArmaDaFicha | null,
  bonusDaVez: BonusDaBatalha | undefined,
  todas: readonly CartaoDaFicha[],
  acoes: AcoesDaVez | null,
  requisitos?: ContextoDosRequisitos,
): GolpeNaTela {
  // Pedido de 28/11/2026 (o "Vale em" do acumulador): só as partes do dano que valem nesta técnica com esta arma.
  const bonus = bonusParaOGolpe(bonusDaVez, golpeDoBonus(tecnica.cartao, arma))
  const dano = danoNaTela(tecnica.dano)
  // L4 (FOR, nº 9b): as prévias leem o acumulador de quem usa pelo nome, como o host.
  const balas = balasDaTecnica(tecnica.cartao, personagem, sistema, arma, bonus, combate?.acumuladores)
  const tipo = tecnica.tipo.tipo
  const golpe: GolpeNaTela = {
    ...(balas.length === 0 ? {} : { balas }),
    ...comBonus(bonus),
    reacao: reacaoDoTipo(tipo),
    alvoEmSi: alvoPadraoEmSi(tipo),
    tipoTexto: rotuloDoTipo(tecnica.tipo.tipo),
    tipoInferido: tecnica.tipo.inferido,
    chave: `tecnica:${tecnica.cartao.id}`,
    tipo: 'habilidade',
    cartaoId: tecnica.cartao.id,
    armaId: arma?.id ?? null,
    // Fatia C7: só o mestre tem o cartão oculto no menu; a marca lembra que, para os jogadores, o golpe sai como "???".
    nome: `${tecnica.cartao.nome.trim() || 'Habilidade sem nome'}${marcaDeOcultaNoMenu(personagem, tecnica.cartao)}`,
    descricao: (tecnica.cartao.campos.descricao ?? tecnica.cartao.campos.efeito ?? '').trim(),
    custoTexto: textoDoCusto(tecnica.custo),
    custo: tecnica.custo,
    acao: tecnica.acao,
    acaoTexto: textoDaAcao(tecnica.acao),
    tempoTexto: textoDoTempo(tecnica.tempo, combate, tecnica.cartao.id),
    dano,
    // F2b (A Caçada Começa): com a forma ligada, todo golpe dele é Overload (a mira diz que o alvo não reage).
    overload: tecnica.overload || golpesSaoOverload(cartoesLigados(personagem)),
    perfurante: tecnica.perfurante,
    perfuracao: tecnica.perfuracao ?? null,
    motivo: tecnica.motivo,
    leitura: leituraDoCartao(tecnica.cartao, sistema, ABA_DAS_TECNICAS, dano),
  }
  if (tecnica.forma !== undefined) golpe.forma = tecnica.forma
  // Invocação F3: a regra do Invocar (`motivoDaInvocacao`): a técnica como toda técnica, sem a carga virar Completa.
  // Conserto de 29/11/2026 (print #89, Arena): a montada com a peça Invocação também (`ehInvocacao`, E5). O editor escreve o
  // Tipo pelas peças ("Ativa"); pelo Tipo escrito ela abria a mira de golpe comum, a Simples saía e ninguém era chamado.
  if (ehInvocacao(tecnica.cartao)) {
    golpe.invocacao = true
    const { transformacao } = lerAcao(tecnica.cartao.campos[CAMPO_DA_ACAO] ?? '')
    golpe.motivo = motivoDaTecnica({ ...tecnica, transformacao }, personagem, sistema, combate === undefined ? undefined : { ...combate, carga: 0 }, acoes, false, true)
  }
  // Tipos de habilidade F2: Buff e Debuff trazem o selo com mods (editável na mira); o resto, o "por N turnos" de sempre.
  // A técnica que marca ao acertar (Desenhar o Alvo, Tipo Debuff) já põe a marca: o selo do Tipo deixaria o alvo marcado duas vezes.
  // F2 (fatia B): o selo da mecânica à mão (Aéreo, Paralisado 2, o Atordoado da disputa) vence a leitura do texto;
  // a técnica que só põe selo por resposta (Grande Chifre: bateu na parede) começa sem.
  const id = tecnica.cartao.id
  // Construtor C1: a mecânica é procurada pelo cartão (o montado dá a linha das peças; o de texto cai na tabela pelo id).
  const { cartao } = tecnica
  const padrao = respostasPadrao(cartao)
  // Tudo ou nada: a técnica montada sem selo na peça não sugere o selo lido do texto.
  const semSelo = lerMarca(cartao, sistema)?.tipo === 'aoAcertar' || semSeloPelaResposta(cartao, padrao) || cartaoMontado(cartao)
  const selo = seloDaMecanica(cartao, padrao) ?? (semSelo ? null : seloSugeridoDaTecnica(cartao, sistema))
  if (selo !== null) golpe.selo = selo
  const mecanica = mecanicaDoCartao(cartao)
  // L4 (ACU 2, nº 9b): o que o golpe testa no alvo com categoria (o Mover do Punho de Massa: deslocamento), para a nota da Âncora.
  const categorias = mecanica === null ? [] : categoriasQueOGolpeTesta(mecanica)
  if (categorias.length > 0) golpe.categoriasDoTeste = categorias
  // Kit magnético (lacuna 4): o "só em quem tem o selo ou a etiqueta", para a mira dar o motivo no alvo sem os dois.
  if (mecanica?.soContraOSelo !== undefined) golpe.soContra = mecanica.soContraOSelo
  // Kit magnético (E3): a prévia do Mover na mira só quando a técnica move (pelo efeito ou por alguma resposta).
  if (mecanica?.mover !== undefined || mecanica?.respostasMudam?.some((muda) => muda.mover !== undefined && muda.mover !== null) === true) {
    golpe.moverNaMira = (respostas) => moverDoGolpe(cartao, respostas)
  }
  // Kit magnético (E4): a zona que a técnica deixa, na mira (a CD pela ficha de quem usa, como o host rola).
  if (mecanica?.zona !== undefined) {
    const usa = { personagem, ...comBonus(bonus), acumuladores: combate?.acumuladores }
    golpe.zonaNaMira = textoDaZonaDoGolpe(mecanica.zona, (id) => sistema.atributos.find((atributo) => atributo.id === id)?.nome ?? id, (cd) => cdDaDisputa(cd, usa, sistema, 0))
  }
  // L8 (ARM): a armadilha cai no chão vazio (o dano é de quem pisar depois): a mira a lança sem alvo marcado.
  // L7h (achado da jornada só de cliques): o salto até a casa escolhida (o Salto, o Passo de Tração) vai à casa vazia; quem
  // estiver na área segue marcado, mas a mira não pede alvo (antes: "Escolha ao menos um alvo" e o salto nunca saía).
  if (mecanica?.semAlvo === true || mecanica?.zona?.armadilha !== undefined || (mecanica?.mover?.quem === 'quemUsa' && mecanica.mover.ate === 'casa')) golpe.semAlvo = true
  // F2 (fatia F): a área (Giro de Pá), o dano dividido (Lua Incandescente) e o lembrete da mira (Golpe Baixo).
  if (mecanica?.area !== undefined) golpe.area = mecanica.area
  if (mecanica?.divide !== undefined) golpe.divide = mecanica.divide.teto
  // L8c: o salto que quem usa escolhe (a mira pergunta para quem; o host confere).
  if (mecanica?.segundoGolpe?.salta?.escolhe === true) golpe.saltoNaMira = mecanica.segundoGolpe.salta
  // Fase C do alcance: o alcance de QUALQUER cartão (montado, da tabela à mão ou o campo do cartão), como o host confere.
  const doAlcance = alcanceDoCartao(cartao)
  if (doAlcance !== null) golpe.formaDoAlcance = doAlcance.forma
  const ate = doAlcance === null ? null : ateDoAlvoOuDoCentro(doAlcance.forma)
  if (ate !== null) golpe.alcance = ate
  // Construtor C3: só a técnica montada marca pela grade e avisa o teto na mira (as fichas de hoje seguem como estão).
  if (cartaoMontado(cartao)) {
    if (mecanica?.area !== undefined) golpe.areaPelaGrade = true
    if (mecanica?.tetoDeAlvosComDano !== undefined) golpe.tetoDeAlvos = mecanica.tetoDeAlvosComDano
    if (mecanica?.reviver !== undefined) golpe.reviver = true
    // A peça de alvo manda na mira como manda no host (`reacaoDasPecas`), não o Tipo escrito: ajuda não reage e começa em quem usa.
    const alvoDasPecas = pecasDoCartao(cartao)
    if (alvoDasPecas !== null) {
      golpe.reacao = reacaoDasPecas(alvoDasPecas)
      golpe.alvoEmSi = alvoDasPecas.alvo.quem === 'si' || (alvoDasPecas.alvo.quem === 'aliados' && mecanica?.area === undefined)
      if (alvoDasPecas.alvo.quem === 'inimigos') golpe.contraInimigos = true
      // "Ficou da 9b-ACU" (h): a que pega todos, não erra e tem dano é golpe certo, não Buff.
      if (alvoDasPecas.alvo.quem === 'todos' && golpe.reacao === 'nunca' && alvoDasPecas.dano !== undefined) golpe.golpeCerto = true
      // "Ficou da 9b-EMQ" (d): o lado do dano, para a mira não prometer dano no aliado que o host zera.
      if (alvoDasPecas.alvo.quem === 'todos' && alvoDasPecas.dano?.lado !== undefined) golpe.ladoDoDano = alvoDasPecas.dano.lado
    }
  }
  if (mecanica?.lembreteNaMira !== undefined) golpe.lembrete = mecanica.lembreteNaMira
  // Construtor C1: os multiplicadores da peça entram na prévia (o host recalcula de qualquer jeito).
  const multiplicadores = pecasDoCartao(cartao)?.dano?.multiplicadores
  const extrasDeTodos = extrasEmTodoAlvo(multiplicadores?.extra)
  if (extrasDeTodos.length > 0) golpe.multiplicadores = extrasDeTodos
  const comSoSe = extrasComSoSe(multiplicadores?.extra)
  if (comSoSe.length > 0) golpe.multiplicadoresSoSe = comSoSe
  if (multiplicadores?.surpresa === false) golpe.semSurpresa = true
  // F2 (fatia F, Siegfried): qual arma, quando o dano muda com ela (a técnica com "Dano da Arma").
  // Construtor C8: a técnica montada pergunta pela peça (`arma: 'perguntar'`), já marcada a arma padrão.
  const perguntaQualArma = perguntaAArma(idsDosCartoes(personagem)) || pecasDoCartao(cartao)?.dano?.arma === 'perguntar'
  const armas = perguntaQualArma ? armasDaTecnica(tecnica.cartao, personagem, sistema, combate, bonusDaVez) : null
  if (armas !== null) golpe.armas = armas
  // F2 (fatia E, Fúria do Dragão): sem Parte acima, apagada com o motivo (a mesma frase do host).
  const subida = subidaDeParte(personagem, sistema, id)
  if (golpe.motivo === null && subida !== null && 'motivo' in subida) golpe.motivo = subida.motivo
  // REQUISITOS D (I1, I2): a técnica que sobe a Parte ou liga a forma do "Só liga com" vira o Ativar: sem mira (o host ignora alvos).
  if (subida !== null || formaQueATecnicaLiga(personagem, sistema, cartao) !== null) golpe.semAlvo = true
  // F2 (fatia D, Revigorar): a técnica que limpa começa em quem usa (vale nele ou num aliado).
  // Construtor C3: a cura montada em área começa em quem está na área (a grade marca os aliados).
  // L4 (EMQ): a montada que cura ou tira condições também no inimigo mira como golpe (cada efeito pega o lado dele).
  const limpezaDaVez = limpezaDe(cartao)
  if (limpezaDaVez !== null && limpezaDaVez.ladoDaCura === undefined && limpezaDaVez.ladoDoTira === undefined && golpe.areaPelaGrade !== true) {
    golpe.alvoEmSi = true
    golpe.cura = true
  }
  // "Ficou da 9b-FOR" (a) e "9b-EMQ" (d): a mira mostra a cura alvo a alvo quando a conta lê o alvo ou a cura tem lado.
  if (limpezaDaVez !== null && limpezaDaVez.porcentoDoMaximo === undefined && limpezaDaVez.cura.trim() !== '0') {
    const curaNaMira: CuraNaMira = { limpeza: limpezaDaVez, personagem, sistema, bonus, acumuladores: combate?.acumuladores }
    const leOAlvo = lerCura(limpezaDaVez.cura, { personagem, sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: bonus, acumuladores: combate?.acumuladores }).tipo === 'precisaAlvo'
    if (leOAlvo || limpezaDaVez.ladoDaCura !== undefined) golpe.curaNaMira = curaNaMira
  }
  // F2 (fatia C): mais as perguntas de todo golpe do dono (o Electro da Aira).
  // F2 (fatia D, Imbuir Fogo): a opção que a forma ligada não deixa some (a Ignição ligada deixa só "Não" no fogo).
  // Rework das habilidades (D4): o cartão, não o id, para a técnica montada trazer as perguntas dela; e as ligadas, para o Imbuir.
  // L4 (ACU): mais as perguntas das subidas do acumulador ("O alvo tem algo magnético?"), só na ficha de jogador.
  const perguntas = [...perguntasComAsFormas(perguntasDoGolpe(tecnica.cartao, idsDosCartoes(personagem), ligadasNoMenu(personagem, requisitos, golpeDoBonus(tecnica.cartao, arma))), tecnica.cartao, personagem.cartoesAtivos), ...perguntasDasSubidasNoMenu(personagem, { id: tecnica.cartao.id, nome: tecnica.cartao.nome })]
  if (perguntas.length > 0) {
    // L10 (PCU): a resposta que custa mais do que quem usa tem (SP) ou que a vida não paga (HP) fica apagada, com o motivo.
    const spDoSistema = recursoDoCusto(sistema, 'sp')
    const hpDoSistema = recursoDeVida(sistema)
    // L10e: as balas da bala da técnica que mais tem (a bala se escolhe depois; o host confere a escolhida).
    const tem = { sp: spDoSistema === null ? null : numeroDaFicha(personagem.recursos, spDoSistema.id), hp: hpDoSistema === null ? null : numeroDaFicha(personagem.recursos, hpDoSistema.id), balas: balasParaAResposta(arma === null || balas.length === 0 ? [] : arma.balas) }
    const spDaTecnica = tecnica.custo !== undefined && tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
    golpe.perguntas = perguntasComOPreco(perguntas, tem, spDaTecnica, mecanica?.custoEmHp ?? 0)
    const ctxDaFormula = { personagem, sistema, arma, vidaDoAlvo: null, bonusDaBatalha: bonus, acumuladores: combate?.acumuladores }
    golpe.respostasMudam = (mecanicaDoCartao(tecnica.cartao)?.respostasMudam ?? []).map((regra) => ({
      chave: regra.chave,
      valor: regra.valor,
      dano: regra.dano === undefined ? null : danoNaTela(lerDano(regra.dano, ctxDaFormula)),
      selo: regra.selo ?? null,
    }))
  }
  // Tipos de habilidade F4: a evolução nesta batalha e as opções "um ou outro".
  const evolucao = evolucaoNaTela(tecnica.cartao, todas, combate?.evoluidas, combate?.overload === true)
  if (evolucao !== undefined) golpe.evolucao = evolucao
  if (usoEvoluido(tecnica.cartao, todas, combate?.evoluidas)) {
    const efeito = efeitoNaBatalha(tecnica.cartao, todas, combate?.evoluidas)
    golpe.leitura = leituraEvoluida(golpe.leitura.slice(), efeito)
    // A linha da tira vinha do Efeito (sem Descrição): passa a ser o evoluído, o que vale agora.
    if ((tecnica.cartao.campos.descricao ?? '').trim() === '' && efeito.trim() !== '') golpe.descricao = efeito.trim()
  }
  const opcoes = opcoesNaTela(tecnica.cartao, personagem, sistema, arma, bonus, combate?.acumuladores)
  if (opcoes !== undefined) golpe.opcoes = opcoes
  // As linhas "atributo / delta" do selo: Buff e Debuff, ou a opção cujo texto traz mods (senão a mira os perderia).
  const comMods = selo?.natureza === 'buff' || selo?.natureza === 'debuff' || (opcoes ?? []).some((opcao) => (opcao.selo?.mods?.length ?? 0) > 0)
  if (comMods) golpe.alvosDeMod = alvosDeMod(sistema)
  comOsRequisitosNaTira(golpe, cartao, tecnica.motivoDosRequisitos, requisitos)
  // L4 (ACU 1, nº 9b): o +N por Carga gasta na prévia, pela resposta de "Quanto gastar…?" (a mesma conta do host).
  const danoDoGasto = leitorDoDanoDoGasto(cartao.requisitos, requisitos, personagem, golpeDoBonus(tecnica.cartao, arma))
  if (danoDoGasto !== undefined) golpe.danoDoGasto = danoDoGasto
  const tipos = tiposDoGolpe(cartao)
  if (tipos.length > 0) golpe.tiposDoGolpe = tipos
  const somas = somasDaTecnica(personagem, cartao)
  if (somas.length > 0) golpe.somas = somas
  return golpe
}

/**
 * REQUISITOS G: o cinza que vem dos requisitos fica marcado (o mestre usa mesmo assim) e as perguntas
 * dos requisitos vão para a mira (a caixa "Cumpriu?", o "Um destes"). `falta` = o motivo dos requisitos.
 */
function comOsRequisitosNaTira(golpe: GolpeNaTela, cartao: Pick<CartaoDaFicha, 'requisitos'>, falta: string | undefined, requisitos: ContextoDosRequisitos | undefined): void {
  if (falta !== undefined && golpe.motivo === falta) golpe.faltaDosRequisitos = falta
  const perguntas = golpe.motivo === null ? leitorDasPerguntas(cartao.requisitos, 'usar', requisitos) : undefined
  if (perguntas !== undefined) golpe.perguntasDosRequisitos = perguntas
}

/**
 * As técnicas (Habilidades + as das transformações ligadas), com o motivo de
 * cada apagada. `acoes` null = fora da vez (contra-ataque). `bonus` (tipos de
 * habilidade F2) = o `bonusDaBatalha` de quem age: entra na conta do dano. `selosDeQuemAge` = os selos dele com a regra
 * (a carta do jogador, a ordem do mestre): o bloqueio da criada também apaga; ausente = só pelos nomes do retrato.
 */
export function golpesDeHabilidade(
  personagem: Personagem,
  sistema: SistemaDeRpg,
  combate: CombateDoPersonagem | undefined,
  acoes: AcoesDaVez | null,
  arma: ArmaDaFicha | null,
  bonus?: BonusDaBatalha,
  requisitos?: ContextoDosRequisitos,
  selosDeQuemAge?: readonly SeloComARegra[],
): GolpeNaTela[] {
  const todas = tecnicasDe(personagem, sistema)
  // REQUISITOS C: `requisitos` = o retrato de quem age (o mestre vê tudo; o jogador, o recorte): o que FALTA apaga com o motivo.
  // Rework das condições (D10): o bloqueio de quem age (Silenciado, Confuso) apaga a técnica com o motivo, como o host recusa.
  return tecnicasNoMenu(personagem, sistema, combate, acoes, arma, bonus, requisitos).map((tecnica) => comOBloqueioDaTecnica(golpeDaTecnica(tecnica, personagem, sistema, combate, arma, bonus, todas, acoes, requisitos), requisitos, false, selosDeQuemAge))
}

/** Fase 8: o golpe da técnica do item com a cara do item: a chave, o nome, a frase e quantos tem. */
function comACaraDoItem(golpe: GolpeNaTela, item: { vagaId: string; nome: string; resumo: string; quantos: number; gasta: boolean }): GolpeNaTela {
  const { evolucao: _evolucao, opcoes: _opcoes, perguntas: _perguntas, respostasMudam: _respostasMudam, armas: _armas, ...semExtras } = golpe
  return {
    ...semExtras,
    chave: `item:${item.vagaId}`,
    vagaId: item.vagaId,
    nome: item.nome,
    descricao: item.resumo,
    // O custo do item é o próprio item: a tira diz quantos tem (o amuleto não acaba).
    custoTexto: item.gasta ? `tem ${item.quantos}` : 'não acaba',
    custo: { tipo: 'nada' },
    tempoTexto: null,
    tipoTexto: 'Item',
    leitura: item.resumo === '' ? [] : [{ rotulo: 'O que faz', texto: item.resumo }],
  }
}

/**
 * Fase 8: os itens com efeito da mochila de quem age (as vagas sem efeito não
 * aparecem), cada um como a técnica dele na mira: o MESMO golpe que o motor
 * lança (`ctxDoItem`). Para quem tem as peças: o mestre e o NPC com ficha. O
 * jogador recebe a lista pronta do host (`golpesDosItensDoJogador`).
 */
export function golpesDeItem(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, acoes: AcoesDaVez | null, bonus?: BonusDaBatalha, requisitos?: ContextoDosRequisitos, selosDeQuemAge?: readonly SeloComARegra[]): GolpeNaTela[] {
  // E6b (decisão 12): o consumível sem efeito entra na lista com "o mestre narra" (sem alvo, nada é gasto).
  const narram = golpesDosItensDoJogador(itensQueNarram(personagem.mochila), acoes)
  const vagas = vagasDeUsarNaBatalha(personagem.mochila)
  if (vagas.length === 0) return narram
  // Todos os cartões dos itens de uma vez na conta: o menu das técnicas é lido uma vez só.
  const cartoes = new Map(vagas.map((vaga) => [cartaoDoItem(vaga).id, vaga]))
  const ficha = [...cartoes.keys()].reduce((atual, id) => {
    const vaga = cartoes.get(id)
    return vaga === undefined ? atual : fichaComOItem(atual, cartaoDoItem(vaga))
  }, personagem)
  const todas = tecnicasDe(ficha, sistema)
  // REQUISITOS G: os requisitos da vaga (a cópia do Acervo) apagam o item como apagam a técnica.
  const comEfeito = tecnicasNoMenu(ficha, sistema, combate, acoes, null, bonus, requisitos).flatMap((tecnica) => {
    const vaga = cartoes.get(tecnica.cartao.id)
    if (vaga === undefined) return []
    // Rework das condições (D10): o item passa pelo "Não pode usar técnica"; o "Só ação simples" vale nele também.
    const golpe = comOBloqueioDaTecnica(golpeDaTecnica(tecnica, ficha, sistema, combate, null, bonus, todas, acoes, requisitos), requisitos, true, selosDeQuemAge)
    return [comACaraDoItem(golpe, { vagaId: vaga.id, nome: vaga.nome.trim() || 'Item', resumo: vaga.efeitoResumo ?? '', quantos: quantidadeDe(vaga), gasta: vaga.efeito.gasta === 'um' })]
  })
  return [...comEfeito, ...narram]
}

/**
 * Fase 8: os itens do jogador como a mira os pede, montados do que o host
 * mandou (a frase e a mira, sem as peças). O motivo da tira é só a ação da
 * vez; o resto (alvo, alcance, posse) o host confere e devolve com o motivo.
 */
export function golpesDosItensDoJogador(itens: readonly ItemParaJogador[], acoes: AcoesDaVez | null): GolpeNaTela[] {
  return itens.map((item) => {
    const base: GolpeNaTela = {
      chave: `item:${item.vagaId}`,
      tipo: 'habilidade',
      cartaoId: null,
      armaId: null,
      nome: item.nome,
      descricao: item.resumo,
      custoTexto: null,
      custo: { tipo: 'nada' },
      acao: item.acao,
      acaoTexto: textoDaAcao(item.acao),
      tempoTexto: null,
      // L8g: o dano que o host leu das peças (o alvo reage); sem ele, o item não dá dano.
      dano: danoNaTela(item.dano === undefined ? { tipo: 'semDano' } : item.dano === 'pelaVida' ? { tipo: 'precisaAlvo' } : { tipo: 'valor', valor: item.dano, conta: String(item.dano) }),
      overload: false,
      perfurante: false,
      perfuracao: null,
      motivo: acoes === null ? 'Só na sua vez' : item.acao === 'livre' ? null : motivoDaAcao(acoes, item.acao),
      leitura: [],
      // A peça de alvo manda na mira como no host: ajuda não reage e começa em quem usa; contra inimigos, no inimigo.
      reacao: item.reacao,
      alvoEmSi: item.quem === 'si' || (item.quem === 'aliados' && item.area === undefined),
    }
    if (item.quem === 'inimigos') base.contraInimigos = true
    if (item.area !== undefined) {
      base.area = item.area
      base.areaPelaGrade = true
    }
    if (item.alcance !== undefined) base.alcance = item.alcance
    // Fase C do alcance: o jogador recebe a área e o número do item; a forma sai pela mesma leitura da tabela à mão.
    const formaDoItem = alcanceDaTabela({ ...(item.area === undefined ? {} : { area: item.area }), ...(item.alcance === undefined ? {} : { alcance: item.alcance }) })
    if (formaDoItem !== null) base.formaDoAlcance = formaDoItem
    if (item.tetoDeAlvos !== undefined) base.tetoDeAlvos = item.tetoDeAlvos
    if (item.reviver === true) base.reviver = true
    if (item.semAlvo === true) base.semAlvo = true
    // L8e: o item com o salto que quem usa escolhe: a mira do jogador pergunta cada salto, como na técnica.
    if (item.salta !== undefined) base.saltoNaMira = item.salta
    if (item.cura === true && item.area === undefined) {
      base.alvoEmSi = true
      base.cura = true
    }
    // L8h: o jogador não ajusta o dano do item (o host lê das peças).
    base.semAjuste = true
    return comACaraDoItem(base, item)
  })
}

/**
 * F2 (fatia F, Siegfried): cada arma levada com o dano da técnica com ela.
 * Construtor C8: a arma padrão da ficha vem na frente (a mira abre marcada
 * nela); sem padrão, a ordem das levadas. `null` = uma arma só, ou o dano não
 * muda com a arma (a técnica não usa "Dano da Arma").
 */
function armasDaTecnica(cartao: CartaoDaFicha, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, bonus: BonusDaBatalha | undefined): { id: string; nome: string; dano: DanoNaTela }[] | null {
  const armas = comAPadraoNaFrente(armasNaBatalha(personagem, combate))
  if (armas.length < 2) return null
  const comDano = armas.map((arma) => ({ id: arma.id, nome: arma.nome.trim() || 'Arma sem nome', dano: danoNaTela(danoDaTecnica(cartao, { personagem, sistema, arma, bonusDaBatalha: bonusParaOGolpe(bonus, golpeDoBonus(cartao, arma)), acumuladores: combate?.acumuladores })) }))
  const valores = new Set(comDano.map((arma) => arma.dano.valor))
  return valores.size < 2 ? null : comDano
}

/**
 * Fase C do alcance (ALCANCE.md §5): a área de quem usa como a forma do alcance (o raio é o "em
 * volta"); a área longe aqui é medida em volta de quem usa, como antes de escolher o centro.
 */
function formaDaAreaDeQuemUsa(area: AreaAMao): FormaDoAlcance | null {
  return alcanceDaTabela({ area: { forma: area.forma, quem: area.quem } })
}

/** Quem age na grade (a ficha inteira e o mapa da conta, com as paredes que a tela tem); `null` = sem posição. */
function quemAgeNaGrade(alvos: readonly AlvoNaMira[]): GradeDaMira | null {
  return alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade ?? null
}

/** Os alvos que podem entrar numa área (com posição, de pé e com ficha), como candidatos da conta das casas. */
function candidatosDaArea(alvos: readonly AlvoNaMira[]): CandidatoNaForma[] {
  return alvos.flatMap((alvo) => (alvo.motivo || alvo.caiu || alvo.naGrade === undefined ? [] : [{ tokenId: alvo.tokenId, ficha: alvo.naGrade.ficha, inimigo: alvo.lado === 'outro' }]))
}

/**
 * F2 (fatia F, Giro de Pá): quem a área da técnica pega. A frente de quem usa não é conhecida
 * aqui: vale qualquer lado. Fase C do alcance: pelas casas acesas (`lib/batalha/alcance`), com a
 * parede cortando; quem usa só entra com `acendeQuemUsa` (a ajuda que o pega, as casas dele acesas
 * no chão); alvo sem posição fica de fora (quem usa marca à mão).
 */
export function alvosNaAreaDaMira(area: AreaAMao, alvos: readonly AlvoNaMira[], acendeQuemUsa = false): string[] {
  const grade = quemAgeNaGrade(alvos)
  const forma = formaDaAreaDeQuemUsa(area)
  if (grade === null || forma === null) return []
  const casas = casasDaFormaDeQuemUsa(forma, grade.deQuemAge, null, grade.mapa ?? MAPA_SEM_PAREDES, acendeQuemUsa)
  const eu = new Set(alvos.filter((alvo) => alvo.lado === 'eu').map((alvo) => alvo.tokenId))
  return fichasNaForma(casas, candidatosDaArea(alvos), area.quem).filter((tokenId) => acendeQuemUsa || !eu.has(tokenId))
}

/**
 * Construtor C3: quem a área da técnica montada pega, pela grade, com a área virada para
 * `direcao`: a ficha inteira de quem age e a de cada alvo (o token grande entra com qualquer casa
 * dele). Fase C do alcance: pelas casas acesas, com a parede cortando. Quem age só entra com
 * `acendeQuemUsa` (a ajuda que o pega: a Bênção "com ele", as casas dele acesas no chão); alvo sem
 * posição fica de fora (quem usa marca à mão).
 */
export function alvosNaAreaPelaGrade(area: AreaAMao, alvos: readonly AlvoNaMira[], direcao: LadoDaMira, comCondicoes?: FormaDoAlcance, acendeQuemUsa = false): string[] {
  const grade = quemAgeNaGrade(alvos)
  // Fase E do alcance: a mira passa a forma com as condições de quem usa (o host conta com elas).
  const forma = comCondicoes ?? formaDaAreaDeQuemUsa(area)
  if (grade === null || forma === null) return []
  return fichasNaForma(casasDoAlcance({ forma, quemUsa: grade.deQuemAge, direcao, acendeQuemUsa, ...(grade.mapa ?? MAPA_SEM_PAREDES) }), candidatosDaArea(alvos), area.quem)
}

/**
 * Fase 6: quem a área longe pega, em volta de `centro` (a casa escolhida, ou a ficha no centro,
 * que entra): a ficha inteira de cada alvo a até as casas do raio. Quem age entra só na "todos" (a
 * granada aos pés dele pega ele também). Fase C do alcance: quem está atrás de parede, vista do
 * centro, não entra.
 */
export function alvosEmVoltaDoCentro(area: AreaAMao, alvos: readonly AlvoNaMira[], centro: PegadaNaGrade): string[] {
  const raio = area.forma.tipo === 'raio' ? area.forma.casas : 0
  const mapa = quemAgeNaGrade(alvos)?.mapa ?? MAPA_SEM_PAREDES
  const casas = casasDaExplosao({ forma: { tipo: 'ponto', ate: 1, raio }, centro, ...mapa })
  const eu = new Set(alvos.filter((alvo) => alvo.lado === 'eu').map((alvo) => alvo.tokenId))
  return fichasNaForma(casas, candidatosDaArea(alvos), area.quem).filter((tokenId) => area.quem === 'todos' || !eu.has(tokenId))
}

/** Fase 6: a distância do alvo a quem age, da borda da ficha (`null` = sem posição na grade). */
export function distanciaNaMira(alvo: AlvoNaMira): number | null {
  return alvo.naGrade === undefined ? null : distanciaEntreFichas(alvo.naGrade.deQuemAge, alvo.naGrade.ficha)
}

/**
 * Fase 6: por que a mira não deixa marcar `alvo` nesta técnica: o reviver em quem está de pé (a
 * mesma frase do host). `null` = pode. Fase C do alcance: o alvo longe é marcável (as casas só
 * mostram); ao mandar, a mira pede a confirmação (`foraDoAlcanceNaMira`). Rework das condições
 * (D10): o "Não pode ser alvo" (o Invisível) no golpe de alvo escolhido; a área, a ajuda (cura,
 * buff) e quem age em si mesmo pegam, como no host. LC item 1: a área e a ajuda que a condição desliga
 * (`alvoMas`) também não; a área não acende quem tem o motivo (`candidatosDaArea`).
 */
export function motivoDoAlvoNaTecnica(golpe: Pick<GolpeNaTela, 'reviver' | 'area' | 'cura' | 'reacao' | 'contraInimigos' | 'golpeCerto' | 'soContra'>, alvo: AlvoNaMira): string | null {
  if (golpe.reviver === true && !alvo.caiu) return motivoDoAlvoDePe(alvo.nome)
  // Kit magnético (lacuna 4): sem o selo nem a etiqueta pedidos, a mesma regra do host (`alvoTemOPedido`). Sem saber os selos
  // do alvo, ou a etiqueta pedida de quem a mira não vê a ficha: o host confere.
  const pedido = golpe.soContra
  if (pedido !== undefined && alvo.lado !== 'eu' && alvo.nomesDosSelos !== undefined && (pedido.etiqueta === undefined || alvo.etiquetas !== undefined) && !alvoTemOPedido(pedido, alvo.nomesDosSelos, alvo.etiquetas ?? [])) return pedido.motivo
  if (alvo.lado === 'eu') return null
  const proibido = motivoDoNaoAlvoNosSelos(alvo.selosDoNaoAlvo, { area: golpe.area !== undefined, ajuda: golpeDeAjuda(golpe) })
  if (proibido !== null) return proibido
  // L6 (PRO): provocado, quem age só marca quem provocou no golpe de alvo escolhido; a área e a ajuda seguem livres (o host).
  return alvo.provocado !== undefined && golpe.area === undefined && !golpeDeAjuda(golpe) ? alvo.provocado : null
}

/** O que a mira escolheu, para a conferência do alcance. `direcao` `null` = a forma não olha para um lado escolhido. */
export interface EscolhaNoAlcance {
  marcados: readonly string[]
  direcao: LadoDaMira | null
  ponto: Casa | null
  centroId: string | null
}

/**
 * Fase C do alcance: o golpe sai das casas acesas de quem usa (a mesma conta do host,
 * `foraDasCasas`, com as paredes que a tela tem)? `false` também sem grade ou sem alcance
 * definido. As condições de quem usa ficam para o host (a recusa abre a mesma confirmação).
 */
export function foraDoAlcanceNaMira(golpe: Pick<GolpeNaTela, 'formaDoAlcance'>, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance): boolean {
  return quemSaiDoAlcanceNaMira(golpe, alvos, escolha) !== null
}

/**
 * Fase E do alcance: o que sai das casas acesas (`foraDasCasas`): `'centro'`, o tokenId do
 * primeiro marcado fora, ou `null` (tudo dentro, sem grade ou sem alcance definido). A mira passa
 * a forma já com as condições de quem usa, para a confirmação dizer quem ficou de fora.
 */
export function quemSaiDoAlcanceNaMira(golpe: Pick<GolpeNaTela, 'formaDoAlcance'>, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance): string | 'centro' | null {
  const grade = quemAgeNaGrade(alvos)
  const forma = golpe.formaDoAlcance
  const quemUsa = alvos.find((alvo) => alvo.lado === 'eu')
  if (grade === null || forma === undefined) return null
  const fichaDe = (tokenId: string): PegadaNaGrade | null => alvos.find((alvo) => alvo.tokenId === tokenId)?.naGrade?.ficha ?? null
  const centro = escolha.ponto !== null ? pegadaDaCasa(escolha.ponto) : escolha.centroId !== null ? fichaDe(escolha.centroId) : null
  const marcados = escolha.marcados.flatMap((tokenId) => {
    const ficha = fichaDe(tokenId)
    return ficha === null ? [] : [{ tokenId, ficha }]
  })
  const golpeNoAlcance = { forma, quemUsa: grade.deQuemAge, quemUsaTokenId: quemUsa?.tokenId ?? '', direcao: escolha.direcao, mapa: grade.mapa ?? MAPA_SEM_PAREDES, centro, alvos: marcados }
  return foraDasCasas(golpeNoAlcance)
}

/** Fase C do alcance: a forma só entra no golpe quando há uma (sem alcance definido, nada a conferir). */
function comAlcance(forma: FormaDoAlcance | null): { formaDoAlcance?: FormaDoAlcance } {
  return forma === null ? {} : { formaDoAlcance: forma }
}

/** Fase C do alcance: o número de casas até o alvo (ou até o centro da área longe); `null` = a forma que sai de quem usa. */
function ateDoAlvoOuDoCentro(forma: FormaDoAlcance): number | null {
  return forma.tipo === 'alvo' || forma.tipo === 'ponto' || forma.tipo === 'ficha' ? forma.ate : null
}

/** Construtor C3: a área aponta para um lado (linha, quadrado à frente); o raio e o "em volta" não. */
export function areaComFrente(area: AreaAMao): boolean {
  // Fase C do alcance: a cruz pega os quatro lados (não vira); o leque aponta, como a linha.
  return area.forma.tipo !== 'raio' && area.forma.tipo !== 'cruz'
}

/** Construtor C3: alguma ficha da mira tem posição na grade (sem mapa, a Arena: a área não marca nada sozinha). */
export function miraComGrade(alvos: readonly AlvoNaMira[]): boolean {
  return alvos.some((alvo) => alvo.naGrade !== undefined)
}

/**
 * Construtor C3: para onde a área aponta ao abrir a mira: a frente de quem
 * age (a rotação do token) ou, sem ela, o lado que pega mais fichas (no
 * empate, a ordem cima, direita, baixo, esquerda).
 */
export function direcaoDaAreaAoAbrir(area: AreaAMao, alvos: readonly AlvoNaMira[]): Direcao {
  const frente = alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade?.frente ?? null
  if (frente !== null) return frente
  let melhor: Direcao = 'norte'
  let pegos = -1
  for (const direcao of DIRECOES) {
    const quantos = alvosNaAreaPelaGrade(area, alvos, direcao).length
    if (quantos > pegos) {
      melhor = direcao
      pegos = quantos
    }
  }
  return melhor
}

/** As armas que valem nesta batalha: as levadas (Q8) ou, sem escolha, todas da aba Armas. */
/** F2 (fatia C): os ids dos cartões da ficha (todas as abas), e (fatia E) as chaves da raça e da ficha, para as perguntas de todo golpe do dono. */
function idsDosCartoes(personagem: Personagem): ChaveDaMecanica[] {
  return chavesDoDono(personagem)
}

/**
 * D7: o que o dono tem ligado, para o "Imbuir?" aparecer no menu. O contexto dos requisitos já junta as
 * mantidas e os selos que ele pôs (`ligadasDe`, requisitos/montar.ts); quem confere de verdade é o host,
 * pelo selo `ligada` (`ligadasDoDono`). Sem contexto, nada ligado: o Imbuir não pergunta.
 */
/**
 * L4 (ACU): as perguntas das subidas do acumulador na mira. Só a ficha de jogador pergunta: o NPC (e o robô, que não
 * abre a mira) fica com o padrão de cada pergunta, que o host aplica sem resposta.
 */
function perguntasDasSubidasNoMenu(personagem: Personagem, tecnica: Referencia | null): PerguntaNaHora[] {
  return personagem.tipo === 'npc' ? [] : perguntasDasSubidas(personagem, tecnica)
}

function ligadasNoMenu(personagem: Personagem, requisitos: ContextoDosRequisitos | undefined, fatos: FatosDoGolpe): LigadasDoDono {
  const tecnicas = new Set<string>()
  for (const ligada of requisitos?.quemUsa.ligadas ?? []) if (ligada.id !== undefined) tecnicas.add(ligada.id)
  // Kit magnético (lacuna 14): os fatos do golpe, os mesmos do host (`golpeDoBonus`), para o "Imbuir?" só no golpe do "Vale em".
  return { tecnicas, formas: personagem.cartoesAtivos, fatos }
}

/**
 * As armas que valem nesta batalha: as EQUIPADAS da mochila de agora (itens refeitos, E6a; a escolha
 * das levadas saiu). O 2º argumento fica só porque os testes de antes ainda o passam (a E7b os ajusta).
 */
export function armasNaBatalha(personagem: Personagem | null, _combateDeAntes?: Pick<CombateDoPersonagem, 'armas'>): ArmaDaFicha[] {
  return personagem === null ? [] : armasDe(personagem)
}

/** O jogador não tem o Acervo: vale o tipo que a vaga traz. */
const SEM_ACERVO: Pick<AcervoDaMochila, 'item'> = { item: () => undefined }

/** Uma arma da mochila no pé do Atacar: equipada ("Guardar") ou guardada ("Equipar"). */
export interface ArmaDaMochilaNoMenu {
  vagaId: string
  nome: string
  equipada: boolean
}

/**
 * Pendência do rework de itens (26/11/2026): equipar e guardar sem sair da batalha. As vagas de arma
 * (`TIPOS_DE_ARMA`; a roupa fica na mochila) de quem age, as equipadas primeiro. Sem acervo (o jogador),
 * o tipo que a vaga traz.
 */
export function armasDaMochilaNoMenu(personagem: Personagem | null, acervo: Pick<AcervoDaMochila, 'item'> = SEM_ACERVO): ArmaDaMochilaNoMenu[] {
  const armas = (personagem?.mochila ?? []).flatMap((vaga) => {
    const tipo = tipoDaVaga(vaga, acervo)
    return tipo === undefined || !TIPOS_DE_ARMA.has(tipo) ? [] : [{ vagaId: vaga.id, nome: vaga.nome.trim() || 'Arma sem nome', equipada: vaga.equipado === true }]
  })
  return [...armas.filter((arma) => arma.equipada), ...armas.filter((arma) => !arma.equipada)]
}

/** Uma bala no Recarregar / Trocar bala: `noPente` = a que o pente leva agora; `cheio` = é ela e o pente está cheio (não recarrega). */
export interface BalaNoRecarregar extends BalaParaRecarregar {
  noPente: boolean
  cheio: boolean
}

/** Itens refeitos, E6a: uma arma de pente equipada no Recarregar / Trocar bala do pé do Atacar. */
export interface RecargaNoMenu {
  /** O id da arma no Atacar: o pedido leva este. */
  armaId: string
  nome: string
  /** "Pente 3 de 6 · Bala de Prata" (vazio: "Pente 0 de 6"). */
  pente: string
  /** O que a recarga gasta: o "Tipo de recarga" da arma ("Ação Simples"). */
  acao: string
  /** As balas que a arma aceita e a mochila tem, com quantas. */
  balas: readonly BalaNoRecarregar[]
  /** Por que o Recarregar está apagado (recarregando, nenhuma bala, sem a ação, fora da vez); `null` = pode. */
  motivo: string | null
}

/**
 * Itens refeitos, E6a ("trocar de bala conta como recarga"; pedido da sessão de 09/12/2026): as armas de pente
 * equipadas de quem age, cada uma com as balas que aceita e a mochila tem. A regra é a da mesa
 * (`motivoDaRecargaPedida`); aqui só o que apaga o botão antes do pedido. `combate` = o de quem age (a espera
 * do "Tempo de recarga" de cada arma); `acoes` `null` = fora da vez.
 */
export function recargasNoMenu(personagem: Personagem | null, acoes: AcoesDaVez | null, combate: { recargas: Readonly<Record<string, number>> } | undefined): RecargaNoMenu[] {
  if (personagem === null) return []
  const mochila = personagem.mochila ?? []
  return armasDe(personagem).flatMap((arma): RecargaNoMenu[] => {
    const pente = arma.pente
    if (pente === undefined) return []
    const balas = balasParaRecarregar(mochila, pente.vagaId).map((bala) => ({ ...bala, noPente: bala.balaId === pente.balaId, cheio: bala.balaId === pente.balaId && pente.n >= pente.capacidade }))
    const nomeNoPente = pente.balaId === undefined ? undefined : arma.balas.find((bala) => bala.itemId === pente.balaId)?.nome
    const espera = combate?.recargas[arma.id] ?? 0
    const semAcao = acoes === null ? 'Só na sua vez' : motivoDaAcao(acoes, acaoDaRecarga(pente.recarga))
    const motivo = espera > 0 ? motivoDoPente(arma, espera) : balas.length === 0 ? `Nenhuma bala que ${arma.nome} aceita na mochila` : semAcao
    const texto = `Pente ${pente.n} de ${pente.capacidade}${nomeNoPente === undefined ? '' : ` · ${nomeNoPente}`}`
    return [{ armaId: arma.id, nome: arma.nome, pente: texto, acao: pente.recarga.acao, balas, motivo }]
  })
}

/**
 * Construtor C8: a arma que entra no "Dano da arma" das técnicas: a padrão da
 * ficha, se foi levada; senão a 1ª levada (como antes). `null` = sem arma.
 */
export function armaPadraoNaBatalha(personagem: Personagem | null, combate: Pick<CombateDoPersonagem, 'armas'> | undefined): ArmaDaFicha | null {
  return armaPadraoEntre(armasNaBatalha(personagem, combate))
}

const DESCRICAO_DO_DESARMADO = 'Sem arma: o dano é a Força.'

/**
 * Pedido de 09/11/2026 (item 3): a "Mão nua" está sempre na lista do Atacar,
 * depois das armas, para o jogador e para o NPC. É o Atacar sem arma que o
 * host já aceitava (`armaId: null`, o dano é a Força); antes ele só aparecia
 * em quem não levava arma nenhuma.
 */
export const CHAVE_DA_MAO_NUA = 'ataque'
const NOME_DA_MAO_NUA = 'Mão nua'

/** R6: o que sobra do ataque adicional da forma nesta rodada ("+1 ataque"); `null` = fora da vez, nenhuma forma dá, ou já usou. */
function textoDoAtaqueExtra(acoes: AcoesDaVez | null): string | null {
  if (acoes === null || acoes.ataqueExtra === undefined) return null
  const sobram = acoes.ataqueExtra.total - acoes.ataqueExtra.usadas
  return sobram <= 0 ? null : `+${sobram} ${sobram === 1 ? 'ataque' : 'ataques'}`
}

/**
 * O Atacar: uma tira por arma levada; sem arma, o ataque desarmado (Força).
 * Q2: Força + dano da arma, editável. `bonus` (tipos de habilidade F2) = o
 * `bonusDaBatalha` de quem age ("FOR +20" entra na Força da conta). LC-3 (nº 15): `criadas` = o catálogo do mestre,
 * para o "Ao acertar" da bala ler a condição criada como a batalha a põe; ausente = só as de fábrica. O jogador da LAN
 * passa as do recorte (LC-3c (g), `EstadoParaJogador.condicoesCriadas`: as que a ficha dele nomeia); o site não passa
 * nenhuma, porque a luta do treino não carrega o catálogo do mestre (a mira diz o que o motor dele faz).
 */
export function golpesDeAtaque(
  personagem: Personagem | null,
  sistema: SistemaDeRpg | null,
  combate: CombateDoPersonagem | undefined,
  acoes: AcoesDaVez | null,
  bonus?: BonusDaBatalha,
  requisitos?: ContextoDosRequisitos,
  criadas: readonly CondicaoPropria[] = [],
): GolpeNaTela[] {
  const carga = combate?.carga ?? 0
  const danoCom = (arma: ArmaDaFicha | null, bala: BalaDaArma | null): DanoNaTela =>
    personagem === null || sistema === null ? danoNaTela({ tipo: 'naoEntende', texto: '' }) : danoNaTela(danoDoAtaque({ personagem, sistema, arma, vidaDoAlvo: null, bonusDaBatalha: bonusParaOGolpe(bonus, golpeDoBonus(null, arma)) }, bala))
  // Kit magnético (lacuna 14): as perguntas do Atacar por arma (o "Imbuir?" do "Vale em" depende da arma do golpe).
  const perguntasDoAtaque = (arma: ArmaDaFicha | null): PerguntaNaHora[] => (personagem === null ? [] : [...perguntasDoGolpe(null, idsDosCartoes(personagem), ligadasNoMenu(personagem, requisitos, golpeDoBonus(null, arma))), ...perguntasDasSubidasNoMenu(personagem, null)])
  const golpeDe = (arma: ArmaDaFicha | null): GolpeNaTela => {
    const lida = arma === null ? null : lerAcao(arma.campos[CAMPO_DA_ACAO] ?? '').acao
    const acaoDaFicha: AcaoDaTecnica = lida === null || lida === 'passiva' ? 'simples' : lida
    const gasta = acaoDoGolpe(acaoDaFicha, carga) ?? acaoDaFicha
    const dano = danoCom(arma, null)
    const descricao = arma === null ? DESCRICAO_DO_DESARMADO : (arma.campos.descricao ?? arma.campos.efeito ?? '').trim()
    const selo = arma === null ? null : seloDaTecnica(arma)
    const perguntas = perguntasDoAtaque(arma)
    const categoria = arma === null || arma.categoria === null ? null : (CATEGORIAS_DE_ARMA.find((candidata) => candidata.id === arma.categoria)?.rotulo ?? null)
    const balas: BalaNaTela[] =
      arma === null
        ? []
        : arma.balas.map((bala) => {
            // Conserto de 27/11/2026 (Bala de Prata): a condição do "Ao acertar" da bala aparece na mira, numa linha dela (inteira).
            const acerto = textoDoAoAcertar(bala.aoAcertar, criadas)
            return { id: bala.id, nome: bala.nome, danoTexto: bala.dano, efeito: bala.efeito, quantidade: bala.quantidade, ...municaoNaTela(bala), dano: danoCom(arma, bala), ...(acerto === '' ? {} : { aoAcertar: acerto }) }
          })
    return {
      ...(selo === null ? {} : { selo }),
      // Construtor C8: a arma só de efeito ("Nada" no Soma no ataque) não dá dano; com selo, o alvo reage para fugir dele (a regra do host).
      ...(selo !== null && arma !== null && armaSoDeEfeito(arma) ? { reacao: 'sempre' as const } : {}),
      // F2 (fatia C): as perguntas de todo golpe do dono (o Electro da Aira) também no Atacar.
      ...(perguntas.length === 0 ? {} : { perguntas }),
      ...comBonus(bonus),
      ...(categoria === null ? {} : { categoria }),
      ...(arma === null || arma.capacidade === null ? {} : { capacidade: arma.capacidade }),
      ...(balas.length === 0 ? {} : { balas }),
      ...(arma?.exigeMunicao === true ? { exigeMunicao: true as const } : {}),
      // Rodada 3: o "Alvos" do ataque do item é o teto da mira (o host recusa mais que isso, `motivoDoTetoDaArma`).
      ...(arma?.alvos === undefined ? {} : { tetoDeAlvos: arma.alvos }),
      // Fase C do alcance: a arma pelo leitor único, como o host confere (a Mão nua fica sem, como no host).
      ...comAlcance(arma === null ? null : (alcanceDoCartao(arma)?.forma ?? null)),
      chave: arma === null ? CHAVE_DA_MAO_NUA : `arma:${arma.id}`,
      tipo: 'atacar',
      cartaoId: null,
      armaId: arma?.id ?? null,
      nome: arma === null ? NOME_DA_MAO_NUA : arma.nome.trim() || 'Arma sem nome',
      descricao,
      leitura: arma === null ? [{ rotulo: 'Descrição', texto: DESCRICAO_DO_DESARMADO }, ...leituraDoCartao(null, sistema, ABA_DAS_ARMAS, dano)] : leituraDoCartao(arma, sistema, ABA_DAS_ARMAS, dano),
      custoTexto: null,
      custo: { tipo: 'nada' },
      acao: acaoDaFicha,
      acaoTexto: textoDaAcao(gasta),
      // R6: o ataque adicional da forma ligada (Ignição) aparece como etiqueta do Atacar.
      tempoTexto: textoDoAtaqueExtra(acoes),
      dano,
      // F2b (A Caçada Começa): com a forma ligada, os tiros dele são Overload (a mira diz que o alvo não reage).
      overload: personagem !== null && golpesSaoOverload(cartoesLigados(personagem)),
      perfurante: false,
      // A arma que diz "perfura 50%" já traz o número, para quando ligarem o Perfurante.
      perfuracao: arma === null ? null : perfuracaoDe(arma),
      // R6: a mesma regra do host (`podeAgir`): depois do primeiro Atacar, o adicional da forma cabe sem a Simples.
      // ITENS REFEITOS, E6a: antes, o pente (vazio ou esperando a recarga), como no host.
      motivo: (arma === null ? null : motivoDaArmaNaMao(arma, combate?.recargas[arma.id] ?? 0, combate?.usos[arma.id] ?? 0)) ?? (acoes === null ? null : motivoDoAtacar(acoes)),
    }
  }
  // Construtor C8: a arma padrão da ficha vem primeiro na lista do Atacar.
  const armas = comAPadraoNaFrente(armasNaBatalha(personagem, combate))
  // Construtor C8: a arma montada (o Boomerang) ataca pelas peças; a de texto segue como sempre.
  const comArma = armas.map((arma) => {
    const golpe = personagem !== null && sistema !== null && cartaoMontado(arma) ? golpeDaArmaMontada(golpeDe(arma), arma, personagem, sistema, combate, acoes, bonus) : golpeDe(arma)
    // REQUISITOS G: os requisitos da arma (o portão do Atacar no host) apagam depois do que a vez já recusa.
    const falta = motivoDosRequisitosNoMenu(arma.requisitos, 'usar', requisitos)
    if (golpe.motivo === null && falta !== null) golpe.motivo = falta
    comOsRequisitosNaTira(golpe, arma, falta ?? undefined, requisitos)
    const tipos = tiposDoGolpe(arma)
    if (tipos.length > 0) golpe.tiposDoGolpe = tipos
    return golpe
  })
  // Pedido de 09/11 (item 3): a Mão nua fecha a lista, com arma ou sem.
  return [...comArma, golpeDe(null)]
}

/**
 * Construtor C8: a tira da arma montada (o Boomerang). O dano, o selo do
 * acerto, quem reage, o custo, a ação e os usos ("Restam 2 de 3") saem das peças,
 * e o motivo é o mesmo do host (`motivoDaArmaNaVez`). Tudo ou nada: o Dano em
 * texto da arma fica só na leitura, o Efeito em texto sai (a "Mecânica" o diz),
 * e as balas saem (o dano delas é o do Atacar de texto).
 */
function golpeDaArmaMontada(
  base: GolpeNaTela,
  arma: ArmaDaFicha,
  personagem: Personagem,
  sistema: SistemaDeRpg,
  combate: CombateDoPersonagem | undefined,
  acoes: AcoesDaVez | null,
  bonus: BonusDaBatalha | undefined,
): GolpeNaTela {
  const lida = armaNaVez(arma, personagem, sistema)
  if (lida.tipo === 'texto') return base
  const { balas: _balas, selo: _selo, ...semOTexto } = base
  if (lida.tipo === 'recusada') return { ...semOTexto, motivo: lida.motivo }
  const { mecanica } = lida
  const tempo = [textoDoTempoDaArma(lida.tempo, combate, arma.id), lida.acao === 'simples' ? textoDoAtaqueExtra(acoes) : null].filter((texto): texto is string => texto !== null)
  // A leitura com o dano das peças: a "Conta" do Dano em texto diria um número que a arma montada não dá.
  const dano = danoNaTela(danoDaTecnica(arma, { personagem, sistema, arma, bonusDaBatalha: bonusParaOGolpe(bonus, golpeDoBonus(null, arma)) }))
  const golpe: GolpeNaTela = {
    ...semOTexto,
    dano,
    reacao: reacaoDasPecas(mecanica),
    custoTexto: textoDoCusto(lida.custo),
    custo: lida.custo,
    acao: lida.acao,
    acaoTexto: textoDaAcao(acaoDoGolpe(lida.acao, combate?.carga ?? 0) ?? lida.acao),
    tempoTexto: tempo.length === 0 ? null : tempo.join(' · '),
    perfurante: mecanica.dano?.perfurante === true,
    perfuracao: null,
    motivo: motivoDaArmaNaVez(arma, lida, personagem, sistema, combate, acoes),
    // O Efeito em texto sai: a linha "Mecânica" diz o que ela faz com os números de quem usa, e o texto (frase do boneco de treino, ou um velho escrito à mão) diria outros.
    leitura: [...leituraDoCartao(arma, sistema, ABA_DAS_ARMAS, dano).filter((linha) => linha.campo !== CAMPO_DO_EFEITO), { rotulo: 'Mecânica', texto: resumoDaMecanica(mecanica, { personagem, sistema }).join(' ') }],
  }
  const selo = seloDasPecas(mecanica)
  if (selo !== null) golpe.selo = selo
  if (mecanica.alvo.quem === 'inimigos') golpe.contraInimigos = true
  const linha = mecanicaDoCartao(arma)
  if (linha?.tetoDeAlvosComDano !== undefined) golpe.tetoDeAlvos = linha.tetoDeAlvosComDano
  if (linha?.divide !== undefined) golpe.divide = linha.divide.teto
  if (linha?.segundoGolpe?.salta?.escolhe === true) golpe.saltoNaMira = linha.segundoGolpe.salta
  if (linha?.lembreteNaMira !== undefined) golpe.lembrete = linha.lembreteNaMira
  const extras = extrasEmTodoAlvo(mecanica.dano?.multiplicadores.extra)
  if (extras.length > 0) golpe.multiplicadores = extras
  const comSoSe = extrasComSoSe(mecanica.dano?.multiplicadores.extra)
  if (comSoSe.length > 0) golpe.multiplicadoresSoSe = comSoSe
  if (mecanica.dano?.multiplicadores.surpresa === false) golpe.semSurpresa = true
  return golpe
}

/** A arma de um golpe pelo id, entre as da ficha. */
export function armaPorId(personagem: Personagem | null, armaId: string | null): CartaoDaFicha | null {
  if (personagem === null || armaId === null) return null
  return armasDe(personagem).find((arma) => arma.id === armaId) ?? null
}

/** Um pip da cabeça do menu ("Simples 1", riscado quando gasto). */
export interface PipDaVez {
  id: 'simples' | 'bonus' | 'mov'
  texto: string
  gasto: boolean
  /** Mov passou do limite: vermelho, nunca trava (decisão 6). */
  passou?: boolean
}

/** "Simples 1 · Bônus 0 · Mov 2/4": o que sobrou da vez, como no protótipo. */
export function pipsDaVez(acoes: AcoesDaVez): PipDaVez[] {
  const sobra = (contagem: { usadas: number; total: number }) => Math.max(0, contagem.total - contagem.usadas)
  const pips: PipDaVez[] = [{ id: 'simples', texto: `Simples ${sobra(acoes.simples)}`, gasto: sobra(acoes.simples) === 0 }]
  if (acoes.bonus.total > 0) pips.push({ id: 'bonus', texto: `Bônus ${sobra(acoes.bonus)}`, gasto: sobra(acoes.bonus) === 0 })
  const { andados, limite } = acoes.blocos
  pips.push({
    id: 'mov',
    texto: limite === null ? `Mov ${andados}` : `Mov ${andados}/${limite}`,
    gasto: sobra(acoes.movimento) === 0,
    passou: limite !== null && andados > limite,
  })
  return pips
}

/** O mesmo texto dos pips, numa linha, para o leitor de tela e o painel do mestre. */
export function economiaEmTexto(acoes: AcoesDaVez): string {
  return pipsDaVez(acoes)
    .map((pip) => pip.texto)
    .join(' · ')
}

/** O combate do personagem dele como a regra o lê, a partir do recorte (`concentrouNestaVez` vira a chave da vez). */
export function combateDoJogador(meu: CombateParaJogador | undefined, chaveDaVezAgora: string | null): CombateDoPersonagem | undefined {
  if (meu === undefined) return undefined
  const carga = Math.min(CARGA_MAX, Math.max(0, Math.trunc(meu.carga))) as CombateDoPersonagem['carga']
  const combate: CombateDoPersonagem = { recargas: meu.recargas, usos: meu.usos, overload: meu.overload, carga, armas: meu.armas }
  if (meu.concentrouNestaVez && chaveDaVezAgora !== null) combate.concentrouEm = chaveDaVezAgora
  // Tipos de habilidade F4: as evoluídas apagam e liberam técnicas no menu e valem como Overload na caixa REAÇÃO.
  if (meu.evoluidas !== undefined && meu.evoluidas.length > 0) combate.evoluidas = meu.evoluidas
  // REQUISITOS C: os níveis dos acumuladores (o menu apaga pelo requisito e soma o ganho no dano).
  if (meu.acumuladores !== undefined) combate.acumuladores = meu.acumuladores
  // L4 (ACU): o teto por rodada das subidas (o chip "1/1 nesta rodada").
  if (meu.subidasNaRodada !== undefined) combate.subidasNaRodada = meu.subidasNaRodada
  // R5: sem reação até a vez dele (o "reação livre" dos requisitos).
  if (meu.semReacao === true) combate.semReacao = true
  return combate
}

/** "Carga 2 · próximo golpe ×2"; `null` sem carga. */
export function textoDaCarga(carga: number): string | null {
  if (carga <= 0) return null
  const vezes = MULTIPLICADOR_DA_CARGA[Math.min(CARGA_MAX, carga)] ?? 1
  return `Carga ${carga} · próximo golpe ×${formatarNumero(vezes)}`
}

/** A porcentagem do Perfurante digitada: inteiro de 1 a 100, ou `null` (vazio, 0, mais de 100, texto). */
export function lerPerfuracao(texto: string): number | null {
  const limpo = texto.trim().replace(/\s*%$/, '')
  if (!/^\d{1,3}$/.test(limpo)) return null
  const valor = Number(limpo)
  return valor >= PERFURACAO_MIN && valor <= PERFURACAO_MAX ? valor : null
}

/** O que o Perfurante faz: "direto no HP, sem gastar o Escudo" (100%) ou "30% direto no HP, o resto passa pelo Escudo". */
export function textoDoPerfurante(porcentagem: number): string {
  return porcentagem >= PERFURACAO_MAX ? 'direto no HP, sem gastar o Escudo' : `${porcentagem}% direto no HP, o resto passa pelo Escudo`
}

/**
 * Laboratório L4 (SOS): a prévia da mira mostra só os extras que valem em todo alvo; o do "só se" o host confere em cada
 * alvo na hora do golpe (o registro mostra o dano de verdade).
 */
function extrasEmTodoAlvo(extras: readonly MultiplicadorExtra[] | undefined): MultiplicadorExtra[] {
  return (extras ?? []).filter((extra) => extra.soSe === undefined)
}

/** L4 (SOS 3): os extras com "só se", que a mira confere em cada alvo (`extrasNoAlvo`). */
function extrasComSoSe(extras: readonly MultiplicadorExtra[] | undefined): MultiplicadorExtra[] {
  return (extras ?? []).filter((extra) => extra.soSe !== undefined)
}

/** Um extra na conta da mira: o "× N" e o "+N" (o `soma`, somado à base antes de multiplicar, como no host). */
export interface ExtraNaConta {
  nome: string
  vezes: number
  soma?: number
}

/**
 * L4 (SOS 3): os extras deste alvo na prévia da mira: os de todo alvo e os com "só se" que o alvo cumpre agora
 * (`cumpre`, o mesmo componente do host com o retrato deste alvo). Sem `cumpre` (quem lê não sabe), só os de todo alvo:
 * o host confere de novo e o registro mostra o dano de verdade.
 */
export function extrasNoAlvo(golpe: Pick<GolpeNaTela, 'multiplicadores' | 'multiplicadoresSoSe' | 'danoDoGasto'>, tokenId: string, cumpre: ((soSe: SoSe, tokenId: string) => boolean) | undefined, respostasDoGasto?: RespostasDoPedido): ExtraNaConta[] {
  const comSoSe = cumpre === undefined ? [] : (golpe.multiplicadoresSoSe ?? []).filter((extra) => extra.soSe !== undefined && cumpre(extra.soSe, tokenId))
  return [...(golpe.multiplicadores ?? []), ...comSoSe, ...extrasDoGasto(golpe, respostasDoGasto)]
}

/**
 * L4 (ACU 1, nº 9b): o "+N" do acumulador "pelo que gastou" ("+ 30 Carga Magnética: gastou 3"), somado na base antes de
 * multiplicar, como o host. `respostas` = as dos requisitos na mira (sem resposta, o teto); ausente = não soma (o dano
 * editado à mão já é o dano daquele alvo).
 */
function extrasDoGasto(golpe: Pick<GolpeNaTela, 'danoDoGasto'>, respostas: RespostasDoPedido | undefined): ExtraNaConta[] {
  if (golpe.danoDoGasto === undefined || respostas === undefined) return []
  return golpe.danoDoGasto(respostas).flatMap((parte) => (parte.delta > 0 ? [{ nome: parte.nome, vezes: 1, soma: parte.delta }] : []))
}

/**
 * O dano que chega e a conta ao lado: "205 × 2 concentração × 1,5 Surpresa = 615".
 * Construtor C1: `extras` (os multiplicadores da técnica montada) entram depois
 * da Surpresa, na ordem: "100 × 1,5 Surpresa × 3 furtivo = 450". L4 (SOS 3): o "+N" de
 * cada extra soma na base antes de tudo: "(100 + 20 Peso) × 2 Execução = 240".
 */
export function contaDoGolpe(base: number, carga: number, surpresa: boolean, extras?: readonly ExtraNaConta[]): { valor: number; conta: string } {
  const somas = (extras ?? []).filter((extra) => extra.soma !== undefined && extra.soma > 0)
  const comSoma = somas.reduce((total, extra) => total + (extra.soma ?? 0), base)
  const valor = danoQueChega(comSoma, carga, surpresa, extras === undefined ? undefined : { extras: extras.map((extra) => extra.vezes) })
  const partes = [somas.length === 0 ? formatarNumero(base) : `(${[formatarNumero(base), ...somas.map((extra) => `${formatarNumero(extra.soma ?? 0)} ${extra.nome}`)].join(' + ')})`]
  const vezes = MULTIPLICADOR_DA_CARGA[Math.min(CARGA_MAX, Math.max(0, carga))] ?? 1
  if (vezes !== 1) partes.push(`${formatarNumero(vezes)} concentração`)
  if (surpresa) partes.push(`${formatarNumero(MULTIPLICADOR_DA_SURPRESA)} Surpresa`)
  for (const extra of extras ?? []) if (extra.vezes !== 1 || extra.soma === undefined) partes.push(`${formatarNumero(extra.vezes)} ${extra.nome}`)
  return { valor, conta: partes.length === 1 && somas.length === 0 ? formatarNumero(valor) : `${partes.join(' × ')} = ${formatarNumero(valor)}` }
}

/** O que cada saída diz no botão da caixa REAÇÃO e no selo do d20. */
export const TEXTO_DA_SAIDA: Record<SaidaDaReacao, { botao: string; selo: string }> = {
  critico: { botao: 'Receber o golpe', selo: 'Falha crítica · ×1,5' },
  cheio: { botao: 'Receber o golpe', selo: 'Acertou' },
  metade: { botao: 'Defender', selo: 'Defendeu · metade' },
  esquiva: { botao: 'Esquivar', selo: 'Esquivou' },
  contra: { botao: 'Contra-atacar', selo: 'Contra-ataque!' },
  naoReagiu: { botao: 'Não reagir', selo: 'Não reagiu' },
  passou: { botao: 'Passar', selo: 'Passou' },
  semReacao: { botao: 'Receber o golpe', selo: 'Sem reação' },
}

export interface SaidaNaTela {
  saida: SaidaDaReacao
  rotulo: string
  /** O dano que cai com esta saída; `null` = golpe sem dano. */
  dano: number | null
}

/**
 * As saídas que o d20 liberou (a melhor primeiro), com o dano de cada uma.
 * `tiradas` (F2, fatia A) = as que os selos de quem reage tiram (Aéreo). F2
 * (revisão da fatia E): o Marcado só esquiva se o dado da esquiva também deixa (`saidasDaRolagem`).
 */
export function saidasNaTela(rolagem: Pick<RolagemDaReacao, 'd20' | 'modificador' | 'total' | 'd20DaEsquiva' | 'critaAte' | 'critico'>, dano: number | null, tiradas: readonly SaidaDaReacao[] = []): SaidaNaTela[] {
  // L10 (CRI): a faixa e o multiplicador do crítico desta rolagem (a Marca, o Ataca com).
  return saidasDaRolagem(rolagem).filter((saida) => !tiradas.includes(saida)).map((saida) => ({ saida, rotulo: TEXTO_DA_SAIDA[saida].botao, dano: dano === null ? null : danoFinal(dano, saida, rolagem.critico) }))
}

/** A palavra grande sobre o número do dano; `null` = só o número. */
export function palavraDoDano(saida: SaidaDaReacao | 'direto'): string | null {
  switch (saida) {
    case 'critico':
      return 'CRÍTICO'
    case 'esquiva':
      return 'ESQUIVOU'
    case 'contra':
      return 'CONTRA-ATAQUE'
    case 'metade':
      return 'DEFENDEU'
    default:
      return null
  }
}

/**
 * Dados 3D, E0: um efeito de versão mais nova do motor, com um tipo que esta tela não conhece. O leitor da LAN já o pula
 * (`parseBatalhaEfeitos`), mas o fio do site não confere os efeitos (o site com cache velho e o DO novo): só `seq` e `tipo`
 * são certos.
 */
export interface EfeitoDeOutraVersao {
  readonly seq: number
  readonly tipo: string
}

/**
 * Os tipos que esta tela sabe tocar e anunciar. O tipo novo do motor entra aqui junto com o desenho dele; até lá, não entra
 * na fila (sem "NaN" no fim do `tocar`) nem no anúncio. O `satisfies` recusa nome que não é tipo da união.
 */
const TIPOS_TOCAVEIS = { golpe: true, reacao: true, dano: true, judge: true, transformacao: true, forma: true, selo: true, teste: true } satisfies Partial<Record<EfeitoDaBatalha['tipo'], true>>

/** Um efeito que esta tela sabe tocar. */
export type EfeitoTocavel = Extract<EfeitoDaBatalha, { tipo: keyof typeof TIPOS_TOCAVEIS }>

/**
 * O efeito é de um tipo que esta tela sabe tocar. O predicado olha só o `tipo` (o discriminante da união): os outros campos
 * do tipo conhecido quem confere é o leitor do fio (`lerEfeito`, estrito para tipo conhecido na LAN; no site, o motor do DO).
 */
export function efeitoTocavel(efeito: EfeitoDaBatalha | EfeitoDeOutraVersao): efeito is EfeitoTocavel {
  return Object.hasOwn(TIPOS_TOCAVEIS, efeito.tipo)
}

/** O efeito como texto para a região viva (leitor de tela); o tipo que esta tela não conhece não diz nada. */
export function anuncioDoEfeito(efeito: EfeitoDaBatalha | EfeitoDeOutraVersao, nomeDe: (tokenId: string) => string): string {
  if (!efeitoTocavel(efeito)) return ''
  switch (efeito.tipo) {
    case 'golpe':
      return `${nomeDe(efeito.atacanteTokenId)} usa ${efeito.nome}${efeito.surpresa ? ', Surpresa' : ''}`
    case 'reacao':
      return `${nomeDe(efeito.tokenId)} rolou ${efeito.d20}${efeito.modificador === 0 ? '' : ` ${efeito.modificador > 0 ? '+' : '−'} ${Math.abs(efeito.modificador)}`} = ${efeito.total}`
    case 'dano': {
      const palavra = palavraDoDano(efeito.saida)
      return `${nomeDe(efeito.tokenId)}: ${palavra === null ? '' : `${palavra.toLowerCase()}, `}${formatarNumero(efeito.valor)} de dano`
    }
    case 'judge':
      return 'O Judge ergue a carta: jogada desfeita'
    // F3 (fatia T): o texto da região viva (a animação toca em `EfeitosDaBatalha`).
    case 'transformacao':
      return `${nomeDe(efeito.tokenId)} ativa ${efeito.forma}`
    case 'forma':
      return `${nomeDe(efeito.tokenId)} desfaz ${efeito.forma}`
    case 'selo':
      return `${efeito.nome} acabou em ${nomeDe(efeito.tokenId)}`
    // Dados 3D, E4: quem rolou, o atributo, o 20/1 natural (só dito: quem decide é o total), a conta e a palavra.
    case 'teste':
      return efeito.testes.map((teste) => `${quemRolaOTeste(teste, nomeDe)}: ${naturalDoTeste(teste.d20)}${textoDoTeste(teste, efeito.origem, nomeDe)}`).join('; ')
    default:
      return ''
  }
}

/** Dados 3D, E4: "13 + 2 = 15", "9 − 2 = 7" e, sem modificador, só "9"; com vantagem, o d20 descartado entre parênteses. */
export function contaDoTeste(rolagem: RolagemDoTeste): string {
  const d20 = rolagem.outro === undefined ? String(rolagem.d20) : `${rolagem.d20} (e ${rolagem.outro})`
  if (rolagem.modificador === 0) return d20
  return `${d20} ${rolagem.modificador > 0 ? '+' : '−'} ${formatarNumero(Math.abs(rolagem.modificador))} = ${formatarNumero(rolagem.total)}`
}

/** Dados 3D, E4: contra o quê ("CD 15", "contra Força de Juggernaut 12"); quem resiste fora da tela fica sem nome. */
export function contraDoTeste(teste: TesteNaTela, nomeDe: (tokenId: string) => string): string {
  const { contra } = teste
  if (contra.tipo === 'cd') return `CD ${formatarNumero(contra.cd)}`
  const atributo = contra.atributo === '' ? 'd20' : contra.atributo
  const deQuem = contra.tokenId === null ? '' : ` de ${nomeDe(contra.tokenId)}`
  return `contra ${atributo}${deQuem} ${formatarNumero(contra.total)}`
}

/**
 * Dados 3D, E4 (o conserto do "Esquivou"): a linha do teste na tela e no anúncio, "13 + 2 = 15 · CD 15 · Marcado". A palavra
 * é a do teste (`palavraDoTeste`), nunca a da reação.
 */
export function textoDoTeste(teste: TesteNaTela, origem: OrigemDoTeste, nomeDe: (tokenId: string) => string): string {
  return `${contaDoTeste(teste)} · ${contraDoTeste(teste, nomeDe)} · ${palavraDoTeste(origem, teste.lado, teste.passou)}`
}

/** Dados 3D, E4: "Vincent, Percepção"; o d20 puro (atributo '') fica só com o nome. */
export function quemRolaOTeste(teste: TesteNaTela, nomeDe: (tokenId: string) => string): string {
  return teste.atributo === '' ? nomeDe(teste.tokenId) : `${nomeDe(teste.tokenId)}, ${teste.atributo}`
}

/** O 20 e o 1 natural só são ditos (o total decide). */
function naturalDoTeste(d20: number): string {
  if (d20 === 20) return '20 natural, '
  if (d20 === 1) return '1 natural, '
  return ''
}

/** Movimento reduzido do sistema (o jogador não carrega o grimório, então não importa `grimorio/comum`). */
export function movimentoReduzido(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
}

/** Um inteiro de 0 ao teto, a partir do que foi digitado; `null` = vazio ou inválido. */
/** O modificador de reação digitado ("+3", "-2"); vazio ou torto = 0, no teto de ±`MODIFICADOR_DA_REACAO_MAX`. */
export function lerModificadorDaReacao(texto: string): number {
  const limpo = texto.trim().replace(/^\+/, '')
  const valor = Number(limpo)
  if (limpo === '' || limpo === '-' || !Number.isFinite(valor)) return 0
  return Math.max(-MODIFICADOR_DA_REACAO_MAX, Math.min(MODIFICADOR_DA_REACAO_MAX, Math.trunc(valor)))
}

export function lerInteiro(texto: string, teto: number): number | null {
  const limpo = texto.replace(/\D/g, '')
  if (limpo === '') return null
  const valor = Number(limpo)
  return Number.isFinite(valor) ? Math.min(teto, Math.max(0, Math.trunc(valor))) : null
}
