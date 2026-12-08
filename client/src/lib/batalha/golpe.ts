import type { Ajuste } from '../ajusteDaFicha'
import { motivoDoOcultoParaJogador, NOME_DO_OCULTO, nomeNaBatalha, ocultoNaBatalha } from '../habilidadeOculta'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { motivoForaDoPermitido } from './foraDaVez'
import {
  acaoComOverload,
  acaoDoConcentrar,
  acaoDoGolpe,
  acoesDaVez,
  armaNaVez,
  gastarAcao,
  MOTIVO_DO_OVERLOAD_USADO,
  motivoDaArmaNaVez,
  motivoDaTecnica,
  motivoDoAtacar,
  motivoDoConcentrar,
  rankDeAgilidade,
  tecnicasNoMenu,
  usaOAtaqueExtra,
  type AcoesDaVez,
} from './acoes'
import {
  ALVOS_MAX,
  type BonusDaBatalha,
  chaveDaVez,
  combateVazio,
  DANO_MAX,
  NOME_DO_GOLPE_MAX,
  PERFURACAO_MAX,
  type AcaoDaTecnica,
  type AlvoDoGolpe,
  type BalaDoGolpe,
  type CombateDoPersonagem,
  type ContraAtaque,
  type GolpeDaBatalha,
  type PedidoDeAcao,
  type PedidoDeAlvo,
  type RolagemDaReacao,
  type CriticoDoSelo,
  type SaidaDaReacao,
  type SeloDoGolpe,
  type SeloPedido,
  type VantagemNaRolagem,
} from './combate'
import { idDoCartaoDoItem, linhaComOGasto, textoDaSobra, usoDoItem, vagaQueNarra, type PedidoDoItem, type UsoDoItem } from './itemNaBatalha'
import type { CartaoComAlcance } from './alcanceDoCartao'
import type { GrupoDoAlcance } from './alcance/condicoes'
import { corDoAlcance, type CorDoAlcance } from './alcance/cor'
import { alcanceDoGolpe, MOTIVO_FORA_DO_ALCANCE, mudancasDoAlcanceDeQuemAge } from './alcance/doGolpe'
import type { FormaDoAlcance } from './alcance/forma'
import { foraDasCasas, MAPA_SEM_PAREDES, type MapaDoAlcance } from './alcance/quemEntra'
import { comAMantida } from './custoPorTurno'
import { debuffsDoToken, selosQueALimpezaTira } from './debuffs'
import { ladoNaBatalha, quemLutaPeloDono, type Equipe } from './equipes'
import { usoEvoluido, varianteDoPedido } from './escolhaEEvolucao'
import { alvoDaFormula, armaSoDeEfeito, CAMPO_DO_DANO, danoDoAtaque, formulaUsaBala, lerCura, lerDano, normalizar, type ContextoDaFormula, type LeituraDoDano } from './formula'
import {
  armasDe,
  balaDaArma,
  balaDoPedido,
  categoriaAtira,
  lerTempo,
  motivoDaArmaNaMao,
  motivoSemMunicao,
  recursoDoCusto,
  recursoDoEscudo,
  tecnicaPorId,
  tecnicasDe,
  RECARGA_A_MAIS,
  type ArmaDaFicha,
  type BalaDaArma,
  type LeituraDoCusto,
} from './leituraDaFicha'
import { aoAcertarDoGolpe, juntarEfeitos } from './aoAcertarDoItem'
import { danoDaTecnica, danoDaTecnicaComAVida, leituraDaTecnica } from './leituraDaTecnica'
import { comOBonusDoGasto, comOBonusDosAcumuladores, motivoDasRespostasDasSubidas, respostasDasSubidas, type GastoDoAcumulador } from './acumuladorNaBatalha'
import { atacarCorpoACorpo, bonusParaOGolpe, golpeDoBonus, type FatosDoGolpe, type GolpeDoBonus } from './bonusDoGolpe'
import { ETIQUETA_DO_METAL, etiquetasDaFicha, POLARIZADO } from './etiquetas'
import type { ContextoDosRequisitos } from './requisitos/contexto'
import { contextoDosRequisitos, nomesDosSelos, retratoDoDono } from './requisitos/montar'
import { comOBonusDasPassivas } from './passivaEnquanto'
import { motivoDoPortao, portaoDosRequisitos, spPagoPeloAliado, type ResultadoDoPortao } from './requisitos/portao'
import { blocoDoCartao, motivoDoSoLigaPor } from './requisitos/partes'
import {
  ataqueComOSelo,
  bateDasRespostas,
  bateDoCartao,
  chavesDoDono,
  contaQuemOViuLutar,
  custoDaMarca,
  BALAS_DO_TIRO,
  balasParaAResposta,
  custoDaPergunta,
  motivoDoPrecoDaResposta,
  extraDeTodoGolpe,
  cartoesLigados,
  golpesSaoOverload,
  ligadasDoDono,
  marcaDoCartao,
  marcaVaiNoGolpe,
  perfuracaoDasRespostas,
  selosDasRespostas,
  somaNosFisicos,
  type ChaveDaMecanica,
  type LigadasDoDono,
  somaCorpoACorpo,
  somaDasRespostas,
  formulaDaCura,
  gastaACarga,
  limpezaDe,
  mantidaDe,
  alvoTemOPedido,
  mecanicaDoCartao,
  motivoDaRespostaVetada,
  motivoDasRespostasDoGolpe,
  motivoDoSeloPedido,
  motivoDoTetoDeDano,
  perfuranteDaMecanica,
  rotulosDasRespostas,
  seloDaBala,
  seloDaMecanica,
  semSeloPelaResposta,
  somaContraOSelo,
  moverDoGolpe,
  ladoVale,
  type MecanicaAMao,
} from './mecanicasAMao'
import { distanciaEntreFichas, dividirDano, ladoReto, pegadaDaCasa, type Casa, type Direcao, type PegadaNaGrade } from './area'
import { cartaoMontado, extrasNoAlvo, formulaDoDanoDasPecas, multiplicadoresDasPecas, pecasDoCartao, reacaoDasPecas, divisaoDasPecas, selosDasPecas, selosDasPecasDoItem, somaInteiraNaDivisao, type MultiplicadoresDasPecas } from './mecanica/leitura'
import { soSeVale } from './requisitos/soSe'
import { armaPadraoEntre } from './mecanica/arma'
import { danoUsaArma, lerMecanica, type LadoDoEfeito, type SaltoDoGolpe, type TipoQueBate, type TipoQueCausa } from './mecanica/modelo'
import { alvosDosSaltos, errouOAlvo, MOTIVO_DO_SALTO_FORA, saltosEscolhidos, type CandidatoDoSalto } from './salto'
import { chaveDaCondicao, NOMES_DOS_TIPOS_DE_DANO, TIPOS_DE_DANO, type TipoDoGolpe as TipoDoDanoDoGolpe } from '../condicoes/modelo'
import type { RespostasDoPedido } from './perguntaNaHora'
import { lerMarca, MULTIPLICADOR_DA_MARCA } from './marca'
import type { BatalhaEmTurnos } from './ponte'
import { danoFinal, danoQueChega, perfuracaoValida, porcentagemQuePerfura } from './reacao'
import { BLOCOS_POR_RANK_PADRAO, type RegrasDaBatalha } from './regrasDoCampo'
import { bonusDaBatalha, nomeDoSeloNaBatalha, seloPedidoValido } from './selos'
import { lerTipo, naturezaDoTipo, reacaoDoTipo, type ReacaoDoTipo, type TipoDaHabilidade } from './tiposDaHabilidade'
import { acoesDosSelos, curaDoDanoDosSelos, motivoDoBloqueio, motivoDoNaoAlvo, motivoDoProvocado, porcentoDoDeslocamento, provocacaoDe, travaDoToken } from './condicoes'
import { comAtaqueExtra, efeitosDasFormasLigadas, formaDaFicha, formaEhOverload, formaNaVez, motivoDaForma, motivoDaFormaTravada, motivoDaOrdemDasPartes, motivoDoCustoDaForma, motivoDosUsosDaForma, subidaDeParte, motivoDoDescontrole } from './transformacao'
import { cartaDaVez, tokensCaidos, type AutorDaAcao, type CartaDaOrdem, type GastoDaVez, type TurnosDaCena } from './turnos'

/**
 * O GOLPE, F2 (seção 3.5 de docs/planos/batalha-one-piece-f2-plano.md e
 * respostas Q2, Q4, Q6 e Q8): os reducers que a store chama para agir e
 * reagir. A store aplica os ajustes pela aventura, escreve a linha e solta os
 * efeitos; aqui só a regra.
 *
 * O dano de cada alvo no pedido é a BASE (o número do campo, editável); aqui
 * entram a concentração e a Surpresa (`danoQueChega`).
 *
 * Puro: sem store, sem rede. Ids e d20 entram por parâmetro.
 */

/** O que a regra do golpe precisa saber de quem age e da mesa. */
export interface ContextoDoGolpe {
  turnos: TurnosDaCena
  /** A carta de quem age: a da vez, ou (contra-ataque, Q6) uma carta da ficha que ganhou a ação. */
  carta: CartaDaOrdem
  /** O personagem da carta; `null` = ficha sem personagem (só Atacar, sem custo). */
  personagem: Personagem | null
  sistema: SistemaDeRpg | null
  regras: RegrasDaBatalha | null
  autor: AutorDaAcao
  personagens: readonly Personagem[]
  /** tokenId → personagemId de cada ficha da cena (os alvos possíveis); `null` = ficha sem personagem; `undefined` = fora da cena. */
  personagemDoToken: (tokenId: string) => string | null | undefined
  /**
   * Invocação (decisão 8 de docs/planos/batalha-invocacao-plano.md): a ficha
   * nunca reage (o invocado): o golpe nela vai direto ao dano, sem caixa de
   * reação. Ausente = todo alvo reage como sempre.
   */
  semReacao?: (tokenId: string) => boolean
  /**
   * Conserto das fichas F1 ("Overload não erra; o alvo só se defende com
   * outra Overload"): a ficha tem técnica Overload de reação disponível. Com
   * ela, o golpe Overload espera a reação (a caixa só aceita Overload). Ausente
   * = ninguém reage a Overload (o golpe sai resolvido, como antes).
   */
  reageAOverload?: (tokenId: string) => boolean
  /**
   * F2 (revisão da fatia E, Recuperação de forças: "vale também contra
   * Surpresa"): a ficha tem técnica de reação que vale contra Surpresa
   * disponível. Com ela, o golpe Surpresa espera a reação (o d20 não defende;
   * só essa técnica). Ausente = ninguém reage a Surpresa (como antes).
   */
  reageASurpresa?: (tokenId: string) => boolean
  /**
   * F2 (fatia B, o "perto" do Aplauso): os tokens das fichas que podem rebater
   * o golpe Overload em `tokenId` (ele está na área delas). Com alguém, o alvo
   * espera a pergunta. Ausente = ninguém (a mesa sem mapa).
   */
  quemRebatePor?: (tokenId: string) => readonly string[]
  /**
   * Fase 6: a ficha do token na grade do mapa (a casa de cima e à esquerda e o
   * lado), para o host conferir o alcance e a área longe. `null` = fora do
   * mapa. Ausente = a mesa sem mapa (o Testar): só o centro é pedido.
   */
  pegadaDoToken?: (tokenId: string) => PegadaNaGrade | null
  /** Laboratório L4 (o "pelas costas"): para onde a ficha olha (`null` = sem frente); ausente = a mesa não sabe. */
  frenteDoToken?: (tokenId: string) => Direcao | null
  /**
   * Fase C do alcance (ALCANCE.md §5): as paredes e a grade da conta das casas, no piso de quem
   * usa. Para a ficha de um jogador, só as paredes que ESSE jogador vê (o recorte dele): a recusa
   * não conta que existe parede secreta. Ausente (ou `null`) com `pegadaDoToken` = sem parede, só a
   * distância (a Arena).
   */
  mapaDoAlcance?: () => MapaDoAlcance | null
  /**
   * L7h do laboratório (fila nº 14e (a)): as casas dos objetos Metálicos do mapa no piso de quem usa, para o "há metal
   * ali?" (`motivoDoMetal`). Ausente = só as fichas contam como metal (a Arena, o treino sem a grade de ferro).
   */
  casasDeMetal?: () => readonly Casa[]
  /**
   * U3 (plano de 10/11): a regra única de "quem pode ajudar quem". Os ids de
   * personagem ALIADOS de quem age NA LUTA (`aliadosNaLuta`: quem está do lado
   * dele, a equipe ou, sem equipes, o tipo; jogador ou NPC; o invocado conta
   * como o dono; nunca ele mesmo), a mesma regra da mira do mestre. Toda
   * técnica lê daqui: a peça "nos aliados", a cura e a limpeza (montadas, de
   * texto e à mão) e A Luz do Sol (o selo só nos aliados, sem dano neles).
   * Antes a de texto e a à mão liam `aliadosDe`, que nunca põe NPC.
   * Ausente = ninguém é aliado.
   */
  aliados?: ReadonlySet<string>
  /**
   * U2: o cheio do Escudo do personagem nesta batalha (`escudoMaisAlto`: o
   * maior que ele teve; o Escudo não tem máximo na ficha). A recusa da cura em
   * quem está de vida cheia diz que o Escudo segurou o golpe. Ausente ou 0 = a
   * frase de sempre (`MOTIVO_SEM_FERIDO`).
   */
  escudoCheio?: (personagemId: string) => number
  /**
   * REQUISITOS D (H1, H2): o resultado dos testes dos requisitos que o HOST rolou para este pedido (id
   * do requisito → passou). Ausente = ninguém rolou: o portão recusa com "o mestre rola" (o caminho que
   * não rola nunca deixa passar sem o dado).
   */
  testesDosRequisitos?: Readonly<Record<string, boolean>>
  /**
   * REQUISITOS E (G1, G2): o aliado do `ajudaDe` do pedido aceitou. Só a store põe, ao rodar o pedido
   * congelado no aceite (`stores/batalha/ajuda.ts`); nunca vem do fio.
   */
  ajudaAceita?: boolean
  /**
   * REQUISITOS J2: o mestre aprovou o "o mestre decide" do pedido. Só a store põe, ao rodar o pedido
   * congelado na aprovação (`stores/batalha/ajuda.ts`); nunca vem do fio.
   */
  mestreDeixou?: boolean
  /** REQUISITOS E5: a ficha está na luz (o host mede no mapa, `MesaDaBatalha.naLuz`). Ausente = não sei. */
  naLuz?: (tokenId: string) => boolean | null
  /** REQUISITOS E: o treino do Lobby (sem mestre nem relógio): o que espera alguém fica "Só na mesa". */
  noTreino?: boolean
}

/** O que `lancarGolpe` devolve para a store aplicar. */
export interface GolpeLancado {
  /**
   * O golpe inteiro (para a linha e os efeitos), com os alvos resolvidos e os
   * que esperam; `null` = Concentrar ou Mover. A store o guarda nos
   * pendentes só se `golpePendente`.
   */
  golpe: GolpeDaBatalha | null
  /** Os alvos já resolvidos (sem reação: Surpresa, Overload, golpe sem dano), para a store aplicar o dano agora. */
  resolvidos: readonly AlvoDoGolpe[]
  /** O gasto novo da carta; `null` = não gastou ação da vez (contra-ataque). */
  gasto: GastoDaVez | null
  /** O combate novo do personagem; `null` = não mudou. */
  combate: CombateDoPersonagem | null
  /** O custo de quem age (SP ou HP), para `aplicarAjustes`. */
  custo: readonly Ajuste[]
  /** Q6: o contra-ataque que este pedido gastou; `null` = nenhum. */
  contraUsado: ContraAtaque | null
  /** A ação que o golpe gastou (para o texto); `null` = nenhuma (contra-ataque, Mover). */
  acao: AcaoDaTecnica | null
  /** A carga que o golpe usou (0 = nenhuma). */
  cargaUsada: number
  /**
   * F2b (revisão): a TÉCNICA em si é Overload, e o Cansaço do Overload vem
   * agora. O golpe que é Overload só porque a forma está ligada (A Caçada
   * Começa: `golpe.overload` sem a técnica ser) não cansa: a lei põe o
   * cansaço no FIM da forma (`desligarAForma`). Ausente = não cansa.
   */
  gastaOOverload?: true
  /**
   * Construtor C5 (revisão): a técnica é de ajuda (a montada "em si" ou "nos
   * aliados"; a de texto, o Tipo Buff). O selo montado "até o próximo golpe"
   * não sai com ela (`selosQueSaemNoGolpe`). Ausente = golpe de verdade.
   */
  ajuda?: true
  /**
   * F2 (fatia B): a 2ª parte do golpe (Rapid Dash), com a própria linha, o
   * próprio perfurante e a própria reação; só quando a store passa os ids dela.
   * Os alvos já resolvidos dela vão em `resolvidosDoSegundo`.
   */
  segundo?: GolpeDaBatalha
  resolvidosDoSegundo?: readonly AlvoDoGolpe[]
  /** F2 (fatia C): as partes depois da 2ª (o 3º golpe do Atacar da Aira com a Bênção), cada uma com os alvos já resolvidos. */
  seguintes?: readonly { golpe: GolpeDaBatalha; resolvidos: readonly AlvoDoGolpe[] }[]
  /**
   * MUNIÇÃO (pedido de 16/11/2026): a bala ligada à mochila que o tiro usou.
   * A store tira 1 dela da mochila de quem atirou (`gastarMunicaoDaFicha`).
   * Ausente = sem bala, ou bala só de texto (o app não conta). L10e: `n` = as balas do tiro e as da resposta da Pergunta
   * ("+2 balas" = 3); ausente = 1.
   */
  municao?: { armaId: string; balaId: string; n?: number }
}

/** F2 (fatia C): quantos ids de parte a store manda além do 2º golpe (o Atacar da Aira com a Bênção usa 1). */
export const PARTES_SEGUINTES_MAX = 2

/** F2 (fatias B e C): as partes depois do 1º golpe, na ordem (a 2ª e as seguintes). */
export function partesSeguintes(lancado: GolpeLancado): { golpe: GolpeDaBatalha; resolvidos: readonly AlvoDoGolpe[] }[] {
  const segunda = lancado.segundo === undefined ? [] : [{ golpe: lancado.segundo, resolvidos: lancado.resolvidosDoSegundo ?? [] }]
  return [...segunda, ...(lancado.seguintes ?? [])]
}

/** O que a sugestão do NPC precisa: a mesa inteira. */
export interface ContextoDaMesa {
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  equipes: readonly Equipe[] | undefined
  /** Os tokens com vida 0 (não são alvo). */
  caidos: ReadonlySet<string>
}

export interface SugestaoDoNpc {
  cartaoId: string | null
  armaId: string | null
  alvoTokenId: string | null
}

/** O nome do golpe sem arma nem técnica: o mesmo da tira do Atacar (conserto de 09/11: o registro dizia "usa Ataque"). */
export const NOME_DO_ATAQUE = 'Mão nua'
/** O efeito da bala no registro: a linha inteira tem `REGISTRO_TEXTO_MAX`, e o efeito vem por último. */
export const EFEITO_DA_BALA_NO_REGISTRO_MAX = 80

/** O contra-ataque (Q6) que o pedido usa, ou `null` (pedido da vez). `undefined` = pediu um que não existe. */
function contraDoPedido(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): ContraAtaque | null | undefined {
  const contraDe = pedido.tipo === 'concentrar' ? undefined : pedido.contraDe
  if (contraDe === undefined) return null
  return (ctx.turnos.contras ?? []).find((contra) => contra.golpeId === contraDe && contra.tokenId === ctx.carta.tokenId)
}

/** L3 (FORA): o nome da técnica que o pedido usa (o "só a técnica X" confere por ele); `null` = não é Habilidade, ou ela não está na ficha. */
function nomeDaTecnicaDoPedido(ctx: Pick<ContextoDoGolpe, 'personagem' | 'sistema'>, pedido: PedidoDeAcao): string | null {
  if (pedido.tipo !== 'habilidade' || ctx.personagem === null || ctx.sistema === null) return null
  return tecnicaPorId(ctx.personagem, ctx.sistema, pedido.cartaoId)?.cartao.nome ?? null
}

/** L3 (FORA): a técnica da ação fora da vez "de graça" não cobra o custo (o SP, o HP); a recarga e os usos continuam. */
function semCustoSeDeGraca<T extends { custo: LeituraDoCusto }>(tecnica: T, contra: ContraAtaque | null): T {
  return contra?.deGraca === true ? { ...tecnica, custo: { ...tecnica.custo, valor: 0 } } : tecnica
}

/** As ações da carta na vez (com as extras e o "Mov" da regra do campo). */
export function acoesDaCarta(ctx: Pick<ContextoDoGolpe, 'turnos' | 'carta' | 'personagem' | 'sistema' | 'regras'>): AcoesDaVez {
  const rank = ctx.personagem === null || ctx.sistema === null ? null : rankDeAgilidade(ctx.personagem, ctx.sistema)
  // R6: o deslocamento das formas ligadas (Ignição +2, Resiliente no máximo 6 na vez) e o ataque adicional da Ignição.
  const combate = ctx.carta.personagemId === null ? undefined : ctx.turnos.combate?.[ctx.carta.personagemId]
  const forma = ctx.personagem === null || ctx.sistema === null ? undefined : formaNaVez(ctx.personagem, ctx.sistema, combate, ctx.turnos.rodada)
  // Kit magnético (E4): o Deslocamento em % das condições dela (a armadura Metálico no Campo de Arrasto: metade).
  const porcento = porcentoDoDeslocamento(ctx.turnos.selos, ctx.carta.tokenId, () => etiquetasDaFicha(ctx.personagem))
  // L6 (ACO): as Ações na vez das condições dela (a Pressa: +1 Simples; a Lentidão: −1 Bônus).
  return acoesDaVez(ctx.turnos.gastos[ctx.carta.id], ctx.turnos.extras[ctx.carta.id], rank, ctx.regras?.blocosPorRank ?? BLOCOS_POR_RANK_PADRAO, forma, porcento, acoesDosSelos(ctx.turnos.selos, ctx.carta.tokenId))
}

function combateDe(ctx: ContextoDoGolpe): CombateDoPersonagem {
  const id = ctx.carta.personagemId
  return (id === null ? undefined : ctx.turnos.combate?.[id]) ?? combateVazio()
}

/**
 * A arma pedida, entre as EQUIPADAS da mochila de agora (itens refeitos, E6a: a escolha das levadas
 * saiu; o `combate.armas` de uma batalha salva antes não vale mais). `undefined` = arma que não vale.
 */
function armaDoPedido(ctx: ContextoDoGolpe, armaId: string | null): ArmaDaFicha | null | undefined {
  if (armaId === null) return null
  if (ctx.personagem === null) return undefined
  return armasDe(ctx.personagem).find((arma) => arma.id === armaId)
}

/**
 * Rodada 3 (28/11/2026): o Atacar com a arma do item marca até o "Alvos" do ataque dela (1 = um só), a mesma
 * frase da mira. `null` = cabe (ou a arma não diz: a de texto, a Mão nua).
 */
export function motivoDoTetoDaArma(arma: Pick<ArmaDaFicha, 'nome' | 'alvos'> | null, quantos: number): string | null {
  const teto = arma?.alvos
  if (arma === null || teto === undefined || quantos <= teto) return null
  const nome = arma.nome.trim() || 'A arma'
  return teto === 1 ? `${nome} acerta um alvo só.` : `${nome} acerta no máximo ${teto} alvos.`
}

/** A arma do pedido não está entre as equipadas (foi guardada, dada ou largada). */
export const MOTIVO_ARMA_NAO_EQUIPADA = 'A arma não está equipada'

/**
 * MUNIÇÃO: "Sem Balas de prata" quando a bala do pedido está ligada à mochila
 * e acabou; "Sem munição para Garrucha" quando a arma do Acervo exige munição
 * e a mochila não tem nenhuma das que ela aceita. `null` = pode atirar.
 */
function motivoSemMunicaoDoPedido(arma: ArmaDaFicha | null, balaId: string | undefined): string | null {
  if (arma === null) return null
  const bala = balaDoPedido(arma, balaId)
  if (bala === null) return arma.exigeMunicao === true ? `Sem munição para ${arma.nome.trim() || 'a arma'}` : null
  return motivoSemMunicao(bala)
}

function motivoDosAlvos(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[], minimo: number): string | null {
  if (alvos.length < minimo) return 'Escolha um alvo'
  if (alvos.length > ALVOS_MAX) return `No máximo ${ALVOS_MAX} alvos`
  if (new Set(alvos.map((alvo) => alvo.tokenId)).size !== alvos.length) return 'Alvo repetido'
  for (const alvo of alvos) {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    if (personagemId === undefined || personagemId === null) return 'O alvo precisa ser ficha com personagem'
    if (alvo.dano !== null && (!Number.isInteger(alvo.dano) || alvo.dano < 0 || alvo.dano > DANO_MAX)) return 'Dano inválido'
  }
  // Conserto das fichas F1 (bug 2): sem teto de golpes esperando aqui. A store fecha o mais velho como "Não reagiu" (`GOLPES_PENDENTES_MAX`).
  return null
}

/**
 * Rework das condições (D10, "Não pode ser alvo"): o golpe de alvo escolhido (sem centro de área) não pega quem tem
 * o bloqueio (o Invisível); a área pega e a ajuda (cura, buff) pode. Quem age em si mesmo também pode. `null` = pode.
 * LC item 1: o `alvoMas` da condição ("a área também não pega", "a ajuda também não") vale aqui. A área é a da técnica
 * (`temArea`, a forma em volta de quem usa) ou a do pedido (o centro escolhido). L6 do laboratório (PRO): quem age
 * provocado ("Só mira quem pôs") só mira quem o provocou no golpe de alvo escolhido que não é de ajuda ("Provocado: só
 * mira Bastião"); a área e a ajuda seguem livres (decisão do Claude, 30/11: o Provocar prende a mira, não a cura do aliado).
 */
function motivoDoAlvoProibido(ctx: ContextoDoGolpe, pedido: { alvos: readonly PedidoDeAlvo[]; ponto?: { col: number; row: number }; centroId?: string }, ajuda: boolean, temArea = false): string | null {
  const area = temArea || pedido.ponto !== undefined || pedido.centroId !== undefined
  const nomeDe = (personagemId: string): string | null => ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome ?? null
  for (const alvo of pedido.alvos) {
    if (alvo.tokenId === ctx.carta.tokenId) continue
    const motivo = motivoDoNaoAlvo(ctx.turnos.selos, alvo.tokenId, { area, ajuda }) ?? (area || ajuda ? null : motivoDoProvocado(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagemDoToken(alvo.tokenId) ?? null, nomeDe))
    if (motivo !== null) return motivo
  }
  return null
}

/** A leitura da técnica com o que a tela confirmou (custo e ação). */
interface TecnicaPedida {
  cartao: CartaoDaFicha
  custo: LeituraDoCusto
  acao: AcaoDaTecnica | 'passiva' | null
  tempo: ReturnType<typeof lerTempo>
  overload: boolean
  transformacao: boolean
  /** Tipos de habilidade F2: Buff não pede reação; Debuff pede mesmo sem dano. */
  tipo: TipoDaHabilidade
  /** Tipos de habilidade F4: o uso evoluído sem "Evolui para" (o registro diz "(evoluída)"). */
  evoluida: boolean
}

/** REQUISITOS E (G1 aceito): o custo em SP de quem pede menos o que o aliado paga, nunca abaixo de 0. */
function comOPagoPeloAliado<T extends { custo: LeituraDoCusto }>(tecnica: T, pago: number): T {
  if (pago <= 0 || tecnica.custo.tipo !== 'valor' || tecnica.custo.recurso !== 'sp') return tecnica
  return { ...tecnica, custo: { ...tecnica.custo, valor: Math.max(0, tecnica.custo.valor - pago) } }
}

/**
 * A técnica do pedido. `evoluidas` (tipos de habilidade F4) = as do combate
 * de quem age: a base evoluída sem link cujo texto diz OVERLOAD vira Overload.
 */
function tecnicaPedida(personagem: Personagem, sistema: SistemaDeRpg, pedido: Extract<PedidoDeAcao, { tipo: 'habilidade' }>, combate: Pick<CombateDoPersonagem, 'evoluidas' | 'acumuladores'>): TecnicaPedida | null {
  const achada = tecnicaPorId(personagem, sistema, pedido.cartaoId)
  if (achada === null) return null
  const { cartao } = achada
  const todas = tecnicasDe(personagem, sistema)
  // F2 (fatia A): a leitura única. A tela confirma o custo: o número dela vale sobre o da ficha, no recurso que a ficha diz (SP por padrão).
  // L4 (FOR, nº 9b): o custo por fórmula lê o acumulador de quem usa pelo nome.
  const lida = leituraDaTecnica(cartao, { personagem, sistema, evoluidas: combate.evoluidas, todas, custoDaTela: pedido.custo, acumuladores: combate.acumuladores })
  return {
    cartao,
    custo: lida.custo,
    // Conserto das fichas F1 (resposta da May): Overload que não é transformação gasta a Completa.
    acao: acaoComOverload(lida.acaoDaFicha.acao ?? pedido.acao, lida.overload, lida.transformacao),
    tempo: lida.tempo,
    overload: lida.overload,
    transformacao: lida.transformacao,
    tipo: lida.tipo.tipo,
    evoluida: usoEvoluido(cartao, todas, combate.evoluidas),
  }
}

/**
 * Construtor C8: a arma montada como a técnica do golpe (custo, ação, usos e
 * as peças). O Atacar com ela passa pelo mesmo caminho da técnica montada em
 * `lancarGolpe`, e `depoisDaTecnica` conta o uso em `combate.usos[arma.id]`.
 * `null` = arma de texto ou recusada (`podeAgir` já não deixou chegar aqui).
 */
function tecnicaDaArma(personagem: Personagem, sistema: SistemaDeRpg, arma: ArmaDaFicha): TecnicaPedida | null {
  const lida = armaNaVez(arma, personagem, sistema)
  if (lida.tipo !== 'pecas') return null
  return { cartao: arma, custo: lida.custo, acao: lida.acao, tempo: lida.tempo, overload: false, transformacao: false, tipo: lerTipo(arma).tipo, evoluida: false }
}

/** Construtor C8: por que o Atacar com a arma montada não sai, ou `null`. A tira (`golpesDeAtaque`) mostra o mesmo motivo. */
function motivoDoAtacarComArmaMontada(ctx: ContextoDoGolpe, pedido: Extract<PedidoDeAcao, { tipo: 'atacar' }>, arma: ArmaDaFicha, combate: CombateDoPersonagem, acoes: AcoesDaVez | null): string | null {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return 'Ficha sem personagem não usa o efeito da arma'
  const lida = armaNaVez(arma, personagem, sistema)
  if (lida.tipo === 'recusada') return lida.motivo
  if (lida.tipo === 'texto') return null
  const bala = pedido.balaId === undefined ? null : balaDaArma(arma, pedido.balaId)
  const alvosPersonagemIds = pedido.alvos.map((alvo) => ctx.personagemDoToken(alvo.tokenId))
  return (
    motivoDaArmaNaVez(arma, lida, personagem, sistema, combate, acoes) ??
    motivoDoDanoDasPecas(ctx, arma, { personagem, sistema, arma, bala, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(null, arma, bala)) }) ??
    // Sem peça de dano (o Boomerang), a recusa diz "acerta um inimigo só", não "dá dano".
    motivoDoTetoDeDano(arma, arma.nome.trim() || 'A arma', alvosPersonagemIds, ctx.aliados ?? new Set<string>(), lida.mecanica.dano !== undefined) ??
    motivoDoDivide(arma, pedido.alvos.length)
  )
}

/**
 * REQUISITOS C: o bônus da batalha de quem age (os selos) com o ganho dos acumuladores dele no nível
 * de AGORA: o golpe que gasta o acumulador conta o dano pelo nível de antes do gasto (decisão de 23/11).
 * O "Vale em" (28/11/2026): só as partes do dano que valem NESTE golpe (`bonusParaOGolpe`), como na tela.
 */
export function bonusDeQuemAge(ctx: Pick<ContextoDoGolpe, 'turnos' | 'carta' | 'personagem' | 'sistema'>, golpe: GolpeDoBonus, gastos: readonly GastoDoAcumulador[] = []): BonusDaBatalha | undefined {
  const personagemId = ctx.carta.personagemId
  const combate = personagemId === null ? undefined : ctx.turnos.combate?.[personagemId]
  // L4 (SOS 1): o Muda atributo das passivas com "Enquanto", conferido nesta leitura (o Limiar Sangrento).
  const comAsPassivas = comOBonusDasPassivas(bonusDaBatalha(ctx.turnos.selos, ctx.carta.tokenId), ctx.personagem, ctx.sistema, combate, nomesDosSelos(ctx.turnos.selos, ctx.carta.tokenId), ctx.turnos)
  // Kit magnético (E2): o dano do acumulador "pelo que gastou" entra só no golpe que gasta, pelo gasto do portão.
  return bonusParaOGolpe(comOBonusDoGasto(comOBonusDosAcumuladores(comAsPassivas, ctx.personagem, combate), ctx.personagem, gastos), golpe)
}

/** Kit magnético (E2): o que o portão do pedido gasta dos acumuladores (com a escolha na hora); não passa = nada. */
export function gastosDeAcumuladorDoPortao(resultado: ResultadoDoPortao): GastoDoAcumulador[] {
  return resultado.tipo === 'passa' ? resultado.gastos.flatMap((gasto) => (gasto.recurso === 'acumulador' ? [{ acumulador: gasto.acumulador, n: gasto.n }] : [])) : []
}

/** REQUISITOS C: o retrato dos requisitos de quem age, pelo host (tudo), com os alvos do pedido (ausente = o menu). */
export function contextoDosRequisitosDoGolpe(ctx: ContextoDoGolpe, alvos: readonly string[] | undefined, custoEmSp?: number): ContextoDosRequisitos | null {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return null
  return contextoDosRequisitos({
    personagem,
    sistema,
    tokenId: ctx.carta.tokenId,
    cartaId: ctx.carta.id,
    turnos: ctx.turnos,
    personagens: ctx.personagens,
    personagemDoToken: ctx.personagemDoToken,
    ...(ctx.aliados === undefined ? {} : { aliados: ctx.aliados }),
    ...(ctx.pegadaDoToken === undefined ? {} : { pegadaDoToken: ctx.pegadaDoToken }),
    ...(ctx.frenteDoToken === undefined ? {} : { frenteDoToken: ctx.frenteDoToken }),
    visao: 'tudo',
    ...(alvos === undefined ? {} : { alvos }),
    ...(custoEmSp === undefined ? {} : { custoEmSp }),
    autorEhMestre: ctx.autor.tipo === 'mestre',
    ...(ctx.noTreino === true ? { noTreino: true } : {}),
    ...(ctx.naLuz === undefined ? {} : { naLuz: ctx.naLuz }),
  })
}

/**
 * REQUISITOS C (§6): o portão dos requisitos do pedido, nos caminhos da técnica, do Atacar com arma,
 * do item (o cartão do item leva os requisitos da vaga) e do ligar a forma. O Evoluir passa pelo
 * `motivoDoEvoluir`. O mesmo no `podeAgir` (o motivo) e na store (os gastos e a nota da linha).
 */
export function portaoDoPedido(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): ResultadoDoPortao {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return { tipo: 'livre' }
  const autorEhMestre = ctx.autor.tipo === 'mestre'
  const alvos = 'alvos' in pedido ? pedido.alvos.map((alvo) => alvo.tokenId) : []
  const noPortao = (requisitos: unknown, custoEmSp: number | undefined): ResultadoDoPortao => {
    if (requisitos === undefined && (!('respostas' in pedido) || pedido.respostas === undefined)) return { tipo: 'livre' }
    const retrato = contextoDosRequisitosDoGolpe(ctx, alvos, custoEmSp)
    if (retrato === null) return { tipo: 'livre' }
    const respostas = 'respostas' in pedido ? pedido.respostas : undefined
    const forcar = 'forcarRequisitos' in pedido && pedido.forcarRequisitos === true
    const testes = ctx.testesDosRequisitos
    const ajudaDe = 'ajudaDe' in pedido ? pedido.ajudaDe : undefined
    const ajuda = ajudaDe === undefined ? {} : { ajudaDe, ...(ctx.ajudaAceita === true ? { ajudaAceita: true } : {}) }
    const doMestre = ctx.mestreDeixou === true ? { mestreDeixou: true } : {}
    return portaoDosRequisitos(requisitos, 'usar', retrato, { ...(respostas === undefined ? {} : { respostas }), forcar, ...(testes === undefined ? {} : { testes }), ...ajuda, ...doMestre }, autorEhMestre)
  }
  switch (pedido.tipo) {
    case 'habilidade': {
      const tecnica = tecnicaPedida(personagem, sistema, pedido, combateDe(ctx))
      if (tecnica === null) return { tipo: 'livre' }
      return noPortao(tecnica.cartao.requisitos, custoEmSp(tecnica.custo) && tecnica.custo.tipo === 'valor' ? tecnica.custo.valor : 0)
    }
    case 'atacar': {
      const arma = armaDoPedido(ctx, pedido.armaId)
      return arma === null || arma === undefined ? { tipo: 'livre' } : noPortao(arma.requisitos, undefined)
    }
    case 'transformar': {
      const forma = formaDaFicha(personagem, sistema, pedido.cartaoId)
      const daForma: ResultadoDoPortao = forma === null ? { tipo: 'livre' } : noPortao(forma.requisitos, undefined)
      // Bug de 28/11/2026: a subida pela técnica (a Fúria do Dragão, `pela`) também passa pelo portão dela: o que falta recusa e o gasto sai na linha.
      const pela = pedido.pela === undefined ? null : tecnicaPorId(personagem, sistema, pedido.pela)
      return pela === null ? daForma : juntarOsPortoes(daForma, noPortao(pela.cartao.requisitos, 0))
    }
    case 'item': {
      const uso = ctxDoItem(ctx, pedido)
      return typeof uso === 'string' ? { tipo: 'livre' } : portaoDoPedido(uso.ctx, uso.uso.pedido)
    }
    default:
      return { tipo: 'livre' }
  }
}

/** Os dois portões de um pedido (a forma e a técnica que a liga): o primeiro que não passa manda; os dois passam = os gastos e as notas juntos. */
function juntarOsPortoes(primeiro: ResultadoDoPortao, segundo: ResultadoDoPortao): ResultadoDoPortao {
  if (primeiro.tipo === 'livre') return segundo
  if (primeiro.tipo !== 'passa' || segundo.tipo === 'livre') return primeiro
  if (segundo.tipo !== 'passa') return segundo
  const notas = [primeiro.nota, segundo.nota].filter((nota): nota is string => nota !== null)
  return { ...primeiro, gastos: [...primeiro.gastos, ...segundo.gastos], nota: notas.length === 0 ? null : notas.join(' ') }
}

/** Por que o pedido não vale, ou `null` (pode). Mesma regra no mestre e no jogador. */
export function podeAgir(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): string | null {
  const contra = contraDoPedido(ctx, pedido)
  if (contra === undefined) return 'Esse contra-ataque não existe mais'
  if (contra === null && ctx.turnos.vez !== ctx.carta.id) return 'Não é a vez desta carta'
  // L3 (FORA): a ação fora da vez com "só Atacar" ou "só a técnica X" recusa o resto (o Mover junto).
  const soIsto = contra === null ? null : motivoForaDoPermitido(contra, pedido, nomeDaTecnicaDoPedido(ctx, pedido))
  if (soIsto !== null) return soIsto
  // Conserto das fichas F1 (S4): Atordoado ou Paralisado só passa a vez (nada de agir, nem pelo contra-ataque guardado).
  const trava = travaDoToken(ctx.turnos.selos, ctx.carta.tokenId)
  if (trava !== null) return trava
  // Fatia C7: o cartão oculto é só do mestre na batalha (o jogador nem o vê; o pedido dele é forjado).
  if (ctx.autor.tipo === 'jogador') {
    const oculto = motivoDoOcultoParaJogador(ctx.personagem, 'cartaoId' in pedido ? pedido.cartaoId : undefined)
    if (oculto !== null) return oculto
    // Transformações (M4, D7): com a forma no controle do mestre ou do robô, o dono não escolhe nada (nem o Desfazer).
    const descontrole = motivoDoDescontrole(ctx.personagem, ctx.sistema)
    if (descontrole !== null) return descontrole
  }
  // O contra-ataque é fora da vez (Q6): a ação da vez não conta.
  const acoes = contra === null ? acoesDaCarta(ctx) : null
  const combate = combateDe(ctx)
  switch (pedido.tipo) {
    case 'concentrar':
      if (ctx.carta.personagemId === null || acoes === null) return 'Só um personagem concentra na vez dele'
      return motivoDoConcentrar(combate, acoes, chaveDaVez(ctx.turnos.rodada, ctx.carta.id))
    case 'mover':
      // Rework das condições (D10): "Não pode se mover" (o Enraizado) tira o Mover do contra-ataque; o mestre ainda arrasta a ficha no mapa.
      return motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'naoMove')
    // F3 (fatia T): Ativar gasta a ação escolhida; Desfazer é ação livre (só precisa estar ligada).
    case 'transformar': {
      const { personagem, sistema } = ctx
      if (personagem === null || sistema === null) return 'Ficha sem personagem não se transforma'
      const cartao = formaDaFicha(personagem, sistema, pedido.cartaoId)
      if (cartao === null) return 'Forma não encontrada na ficha'
      if (personagem.cartoesAtivos.includes(pedido.cartaoId)) return 'A forma já está ativa'
      // REQUISITOS D (I2): "Só liga com o Grito": o Ativar da tira não liga; a técnica listada liga (`pela`, posto pela store).
      const pela = pedido.pela === undefined ? null : tecnicaPorId(personagem, sistema, pedido.pela)
      const soLiga = motivoDoSoLigaPor(blocoDoCartao(cartao), pela === null ? undefined : { id: pela.cartao.id, nome: pela.cartao.nome })
      if (soLiga !== null) return soLiga
      // F2 (fatia E, Forma Híbrida da Ryoko): as Partes ligam em ordem, uma por vez.
      const ordem = motivoDaOrdemDasPartes(personagem, sistema, cartao)
      if (ordem !== null) return ordem
      // REQUISITOS C: o "Para ligar" da forma, antes do Overload, dos usos, do custo e da ação.
      const paraLigar = motivoDoPortao(portaoDoPedido(ctx, pedido))
      if (paraLigar !== null) return paraLigar
      // Conserto das fichas F1: Overload (técnica ou forma) é UMA vez por batalha.
      // A forma montada é Overload pela peça Transformação, não pelo campo de texto (formaEhOverload cai no texto sem peça).
      if (formaEhOverload(cartao) && combate.overload) return MOTIVO_DO_OVERLOAD_USADO
      // R6: "Usos por batalha" (Ignição: 2) e a Ação "Livre" (liga sem gastar ação).
      const esgotada = motivoDosUsosDaForma(cartao, ctx.turnos.combate?.[personagem.id]?.usos)
      if (esgotada !== null) return esgotada
      // Conserto das fichas F1: forma que custa mais que o máximo (A Caçada Começa: 200 SP com máximo 120) fica bloqueada.
      const cara = motivoDoCustoDaForma(cartao, personagem, sistema)
      if (cara !== null) return cara
      // Rework das condições (D10): "Só ação simples" (o Confuso) não liga forma com a Completa nem com a Bônus.
      const soSimplesNaForma = pedido.acao === 'completa' || pedido.acao === 'bonus' ? motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'soSimples') : null
      if (soSimplesNaForma !== null) return soSimplesNaForma
      // S4: a ação é a que quem se transforma escolheu na hora; "livre" não gasta.
      return pedido.acao === 'livre' ? null : motivoDaForma({ ligada: false }, pedido.acao, acoes)
    }
    case 'destransformar': {
      const { personagem, sistema } = ctx
      if (personagem === null || sistema === null) return 'Ficha sem personagem não se transforma'
      if (!personagem.cartoesAtivos.includes(pedido.cartaoId)) return 'A forma não está ativa'
      // Transformações (M1, D12): a forma "não deixa desligar antes do fim da batalha" recusa o Desfazer (o host, o menu e o robô).
      const ligada = formaDaFicha(personagem, sistema, pedido.cartaoId)
      return ligada === null ? null : motivoDaFormaTravada(ligada, ligada.nome)
    }
    case 'atacar': {
      const arma = armaDoPedido(ctx, pedido.armaId)
      if (arma === undefined) return MOTIVO_ARMA_NAO_EQUIPADA
      // ITENS REFEITOS, E6a: a arma de pente atira só com bala no pente e fora da espera da recarga.
      // E6b: o arremesso só sai com um na mão (a pilha com algum, o boomerang de volta).
      // Antes da bala do pedido: o pente zerado perde a bala, e o pedido de antes (a mesma bala) ouviria "Bala não encontrada".
      // Etapa Armas (migração das habilidades): e os usos por combate da arma do item (o contador em `combate.usos` da arma).
      const doPente = arma === null ? null : motivoDaArmaNaMao(arma, combate.recargas[arma.id] ?? 0, combate.usos[arma.id] ?? 0)
      if (doPente !== null) return doPente
      if (pedido.balaId !== undefined && (arma === null || balaDaArma(arma, pedido.balaId) === null)) return 'Bala não encontrada na arma'
      // MUNIÇÃO (decisão do mestre de 16/11: "Bloqueia o tiro"): a bala ligada à mochila com 0 não atira, aqui e no host.
      const semMunicao = motivoSemMunicaoDoPedido(arma, pedido.balaId)
      if (semMunicao !== null) return semMunicao
      const motivo = motivoDosAlvos(ctx, pedido.alvos, 1) ?? motivoDoTetoDaArma(arma, pedido.alvos.length) ?? motivoDoAlvoProibido(ctx, pedido, false) ?? motivoDasRespostasDoPedido(ctx, null, pedido.respostas, null)
      if (motivo !== null) return motivo
      // REQUISITOS C: os requisitos da arma (cinza com motivo; o mestre força), antes dos usos, do custo e da ação.
      const daArma = arma === null ? null : motivoDoPortao(portaoDoPedido(ctx, pedido))
      if (daArma !== null) return daArma
      // Construtor C8: a arma montada (o Boomerang) segue as peças: usos da batalha, custo, ação, dano e alvos.
      // R6: depois de um Atacar na vez, o ataque adicional da forma (Ignição) cabe sem a Simples.
      const daRegra = arma !== null && cartaoMontado(arma) ? motivoDoAtacarComArmaMontada(ctx, pedido, arma, combate, acoes) : acoes === null ? null : motivoDoAtacar(acoes)
      // Fase C do alcance: por último, para a confirmação do "usar mesmo assim" só aparecer quando o resto já vale.
      // A Mão nua (o alvo colado de `ALCANCE_DESARMADO`) ainda não é conferida: a Arena e o treino atacam de longe sem a mira.
      // L8c: os saltos escolhidos só na arma montada com "quem usa escolhe" (a mesma conferência da técnica).
      return daRegra ?? motivoDosSaltos(ctx, arma !== null && cartaoMontado(arma) ? arma : null, pedido) ?? (arma === null ? null : motivoDoAlcance(ctx, arma, 'armas', pedido))
    }
    case 'habilidade': {
      const { personagem, sistema } = ctx
      if (personagem === null || sistema === null) return 'Ficha sem personagem não usa habilidade'
      // Rework das condições (D10): "Não pode usar técnica" (o Silenciado) deixa só o golpe comum e o item (o item virado técnica passa).
      const semTecnica = pedido.cartaoId.startsWith(idDoCartaoDoItem('')) ? null : motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'naoTecnica')
      if (semTecnica !== null) return semTecnica
      const lida = tecnicaPedida(personagem, sistema, pedido, combate)
      if (lida === null) return 'Técnica não encontrada na ficha'
      // REQUISITOS E: o portão uma vez só; o SP que o aliado paga sai do custo de quem pede.
      const doPortao = portaoDoPedido(ctx, pedido)
      const tecnica = semCustoSeDeGraca(comOPagoPeloAliado(lida, spPagoPeloAliado(doPortao)), contra)
      // Tipos de habilidade F4: a opção dos chips da mira tem de ser opção desta técnica.
      if (pedido.variante !== undefined && varianteDoPedido(tecnica.cartao, pedido.variante) === null) return 'Opção não encontrada na técnica'
      // F2 (fatia A): com respostas, as perguntas na hora da mecânica à mão (`mecanicasAMao.ts`) todas respondidas, e só elas.
      // Sem respostas a técnica segue como antes, até a mira de cada ficha perguntar (fatias seguintes da F2).
      // F2 (fatia C): mais as perguntas de todo golpe do dono (o Electro da Aira) e o SP que o "sim" cobra, somado ao da técnica.
      // Rework das habilidades (PLANO.md D4): pelo cartão, a técnica montada pergunta as dela (a Pergunta na hora, o "Marcar?").
      const respostas = motivoDasRespostasDoPedido(ctx, tecnica.cartao, pedido.respostas, tecnica.custo)
      if (respostas !== null) return respostas
      if (tecnica.acao === null) return 'Escolha a ação da técnica'
      // Rework das condições (D10): "Só ação simples" (o Confuso): sem a técnica de Completa nem de Bônus.
      const soSimples = tecnica.acao === 'completa' || tecnica.acao === 'bonus' ? motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'soSimples') : null
      if (soSimples !== null) return soSimples
      if (tecnica.custo.tipo === 'pergunta') return 'Confirme o custo'
      const arma = armaDoPedido(ctx, pedido.armaId)
      if (arma === undefined) return MOTIVO_ARMA_NAO_EQUIPADA
      // F2 (revisão da fatia E, Desenhar o alvo com a Bala de Prata): a bala só na técnica cuja fórmula diz "Dano da Bala", e da arma dela.
      // Construtor C1: no cartão montado, a fórmula é a da peça (o campo Dano é só descrição).
      const formulaDoDano = formulaDoDanoDasPecas(tecnica.cartao) ?? tecnica.cartao.campos[CAMPO_DO_DANO] ?? ''
      if (pedido.balaId !== undefined && (arma === null || !formulaUsaBala(formulaDoDano) || balaDaArma(arma, pedido.balaId) === null)) return 'Bala não encontrada na arma'
      const semMunicao = motivoSemMunicaoDoPedido(arma, pedido.balaId)
      if (semMunicao !== null) return semMunicao
      // L10e (PCU): as balas a mais da resposta saem da bala do tiro, junto com a dele; sem bala, não há o que gastar.
      const balasDaResposta = custoDaPergunta(tecnica.cartao, pedido.respostas).balas
      const balaDoTiro = pedido.balaId !== undefined && arma !== null ? balaDaArma(arma, pedido.balaId) : null
      const semBalas = balasDaResposta === 0 ? null : motivoDoPrecoDaResposta({ recurso: 'balas', valor: balasDaResposta }, { sp: null, hp: null, balas: balasParaAResposta(balaDoTiro === null ? [] : [balaDoTiro]) }, 0, 0)
      if (semBalas !== null) return semBalas
      // Construtor C1 (revisão, decisão 2): a mesma conta que `lancarGolpe` faz pelas peças, com a arma, a bala e os selos de quem usa.
      const balaDaFormula = pedido.balaId !== undefined && arma !== null ? balaDaArma(arma, pedido.balaId) : null
      const semConta = motivoDoDanoDasPecas(ctx, tecnica.cartao, { personagem, sistema, arma, bala: balaDaFormula, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(tecnica.cartao, arma, balaDaFormula)), acumuladores: combate.acumuladores })
      // REQUISITOS C: o portão dos requisitos entra no meio do motivo da técnica (depois da evolução, antes da recarga).
      const motivo = motivoDaTecnica(tecnica, personagem, sistema, combate, acoes, undefined, undefined, motivoDoPortao(doPortao))
      // F2 (fatia D, Imbuir Fogo): a resposta que a forma ligada não deixa (fogo com a Ignição).
      const vetada = motivoDaRespostaVetada(tecnica.cartao, pedido.respostas, personagem.cartoesAtivos)
      // F2 (fatia C, A Luz do Sol): o teto de alvos que tomam dano ("em um inimigo"); os aliados marcados só levam o selo.
      const alvosPersonagemIds = pedido.alvos.map((alvo) => ctx.personagemDoToken(alvo.tokenId))
      // F2 (fatia E, Fúria do Dragão): sobe de Parte só com a forma dela ligada e uma Parte acima.
      const subida = subidaDeParte(personagem, sistema, tecnica.cartao.id)
      // F2 (fatia F, Florescer): só em quem tem a redoma da Orquídea.
      const selosDosAlvos = pedido.alvos.map((alvo) => (ctx.turnos.selos ?? []).filter((selo) => selo.tokenId === alvo.tokenId).map((selo) => selo.nome))
      // Kit magnético (lacuna 4): ou a etiqueta (a ficha do alvo e os itens equipados dela).
      const etiquetasDosAlvos = pedido.alvos.map((alvo) => etiquetasDaFicha(fichaDoToken(ctx, alvo.tokenId)))
      return (
        motivo ??
        vetada ??
        (subida !== null && 'motivo' in subida ? subida.motivo : null) ??
        motivoDosAlvos(ctx, pedido.alvos, 0) ??
        motivoDoAlvoProibido(ctx, pedido, cartaoDeAjuda(tecnica.cartao), mecanicaDoCartao(tecnica.cartao)?.area !== undefined) ??
        semConta ??
        motivoDaCuraSemConta(ctx, tecnica.cartao, personagem, sistema, gastaACarga(tecnica.cartao) ? combate.carga : 0) ??
        motivoDaLimpeza(ctx, tecnica.cartao, pedido.alvos) ??
        motivoDoAlvoDasPecas(ctx, tecnica.cartao, pedido.alvos) ??
        motivoDoTetoDeDano(tecnica.cartao, tecnica.cartao.nome.trim() || 'A técnica', alvosPersonagemIds, ctx.aliados ?? new Set<string>()) ??
        motivoDoDivide(tecnica.cartao, pedido.alvos.length) ??
        motivoDoSeloPedido(tecnica.cartao, selosDosAlvos, etiquetasDosAlvos) ??
        motivoDoReviver(ctx, mecanicaDoCartao(tecnica.cartao), pedido.alvos) ??
        motivoDaAreaLonge(ctx, mecanicaDoCartao(tecnica.cartao), pedido) ??
        motivoDoMetal(ctx, mecanicaDoCartao(tecnica.cartao), pedido.ponto) ??
        motivoDaCuraSemFerido(ctx, tecnica.cartao, pedido.alvos, pedido.selo !== undefined && pedido.selo !== null) ??
        motivoDosSaltos(ctx, tecnica.cartao, pedido) ??
        // Fase C do alcance: por último, como no Atacar.
        motivoDoAlcance(ctx, tecnica.cartao, grupoDoCartao(tecnica.cartao.id), pedido)
      )
    }
    // Fase 8: o item da mochila de quem age, virado técnica montada (sem custo); a regra é a da técnica, palavra por palavra.
    case 'item': {
      // ITENS REFEITOS, E6b (decisão 12): o consumível sem efeito sempre "sai": não gasta nada, o mestre narra (a store só registra).
      if (ctx.personagem !== null && vagaQueNarra(ctx.personagem.mochila, pedido.vagaId) !== null) return null
      const uso = ctxDoItem(ctx, pedido)
      return typeof uso === 'string' ? uso : podeAgir(uso.ctx, uso.uso.pedido)
    }
  }
}

/**
 * Fase 8: o contexto com a ficha de quem usa já com o cartão do item (só na
 * conta) e o pedido da técnica do item; ou o motivo da recusa. O mesmo no
 * `podeAgir`, no `lancarGolpe` e na store.
 */
export function ctxDoItem(ctx: ContextoDoGolpe, pedido: PedidoDoItem): { ctx: ContextoDoGolpe; uso: UsoDoItem } | string {
  // Bloco 19 (linha 9 da fila do laboratório): o dano do item com o bônus de quem age, o mesmo da técnica (as passivas
  // com "Enquanto" e os acumuladores); antes só os selos, e o número do mestre passa como veio (`comODanoDasPecas`).
  const uso = usoDoItem(ctx.personagem, ctx.sistema, pedido, (quemUsa, cartao) => bonusDeQuemAge({ ...ctx, personagem: quemUsa }, golpeDoBonus(cartao, null, null)), ctx.autor.tipo === 'mestre')
  if (typeof uso === 'string') return uso
  const { quemUsa } = uso
  return { ctx: { ...ctx, personagem: quemUsa, personagens: ctx.personagens.map((candidato) => (candidato.id === quemUsa.id ? quemUsa : candidato)) }, uso }
}

/**
 * O combate depois de usar a técnica: recarga, usos, Overload. O mesmo no
 * golpe e na reação com técnica. `custo` (o pago): SP acima de 0 marca
 * `gastouSp` (sem o +10 SP no começo da próxima vez).
 */
export function depoisDaTecnica(combate: CombateDoPersonagem, tecnica: Pick<TecnicaPedida, 'cartao' | 'tempo' | 'overload'> & { custo?: LeituraDoCusto }): CombateDoPersonagem {
  const { id } = tecnica.cartao
  let novo = combate
  if (tecnica.custo !== undefined && custoEmSp(tecnica.custo) && combate.gastouSp !== true) novo = { ...novo, gastouSp: true }
  // F2 (revisão da fatia D): a técnica mantida (Giro, Campo) liga e fica sem recarga; a recarga começa quando ela para (`pararAMantida`).
  const mantida = mantidaDe(tecnica.cartao)
  if (mantida !== null) novo = comAMantida(novo, id)
  // P1: Tempo N bloqueia N vezes do dono; a recarga desce no começo da vez, então guarda N + 1. Pedido do dono (30/11/2026):
  // a mantida com "a espera começa ao usar" marca aqui também, a cada uso (e `pararAMantida` não a recomeça).
  if ((mantida === null || mantida.esperaAoUsar === true) && tecnica.tempo.tipo === 'recarga') novo = { ...novo, recargas: { ...novo.recargas, [id]: tecnica.tempo.turnos + RECARGA_A_MAIS } }
  // Frente A (25/11/2026): o item que a técnica gasta sai da mochila de verdade (`gastarConsumivelNaMesa`); os usos contam só o limite.
  if (tecnica.tempo.tipo === 'usos') novo = { ...novo, usos: { ...novo.usos, [id]: (novo.usos[id] ?? 0) + 1 } }
  if (tecnica.overload) novo = { ...novo, overload: true }
  return novo
}

// O motivo mora em `acoes.ts` (a tira Transformação também o usa); segue exportado daqui.
export { MOTIVO_DO_OVERLOAD_USADO }

/** Conserto das fichas F1 (+10 SP por vez): o custo pago gasta SP. */
export function custoEmSp(custo: LeituraDoCusto): boolean {
  return custo.tipo === 'valor' && custo.recurso === 'sp' && custo.valor > 0
}

/** Os ajustes do custo pago. O mesmo no golpe e na reação com técnica. */
export function ajustesDoCusto(personagem: Personagem, sistema: SistemaDeRpg, custo: LeituraDoCusto): Ajuste[] {
  if (custo.tipo !== 'valor' || custo.valor <= 0) return []
  const recurso = recursoDoCusto(sistema, custo.recurso)
  if (recurso === null) return []
  return [{ parte: 'recurso', chave: recurso.id, valor: Math.max(0, numeroDaFicha(personagem.recursos, recurso.id) - custo.valor) }]
}

/**
 * Os alvos do golpe: o dano que chega e se reagem. Sem reação (Surpresa,
 * Overload, sem dano, Buff) já saem resolvidos. Debuff reage mesmo sem dano
 * (`reacaoDoTipo`): o selo só pega se acertar. Overload: só reage quem tem
 * outra Overload de reação disponível (`reageAOverload`). Surpresa (F2,
 * revisão da fatia E): só quem tem técnica que vale contra ela (`reageASurpresa`).
 * F2b (Aparência Inofensiva): a Surpresa é por alvo (`surpresaEm`).
 */
function alvosDoGolpe(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[], carga: number, surpresaEm: (tokenId: string) => boolean, overload: boolean, reacao: ReacaoDoTipo, pecas?: MultiplicadoresNoGolpe): AlvoDoGolpe[] {
  return alvos.map((pedido): AlvoDoGolpe => {
    const surpresa = surpresaEm(pedido.tokenId)
    // Construtor C1: a técnica montada pode não multiplicar a Surpresa e soma os extras e a divisão (a ordem é a de `danoQueChega`).
    const multiplica = surpresa && pecas?.surpresa !== false
    // Laboratório L4 (SOS): os extras com "só se" conferidos NESTE alvo, e o "soma +N" na base antes de multiplicar.
    const noAlvo = pecas?.noAlvo?.(pedido.tokenId) ?? { extras: [], soma: 0 }
    const somado = (pecas?.soma ?? 0) + noAlvo.soma
    const extras = pecas === undefined ? undefined : { extras: [...pecas.extras, ...noAlvo.extras], dividirPor: pecas.dividirPor }
    const dano = pedido.dano === null ? null : danoQueChega(pedido.dano + somado, carga, multiplica, extras)
    // F2 (fatia B): Overload em alvo perto de quem rebate (Aplauso) também espera, pela pergunta a ela.
    const porPerto = overload && ctx.quemRebatePor !== undefined ? ctx.quemRebatePor(pedido.tokenId) : []
    const overloadDeixa = !overload || ctx.reageAOverload?.(pedido.tokenId) === true || porPerto.length > 0
    // F2 (revisão da fatia E): a Surpresa espera só quem tem técnica que vale contra ela (Recuperação de forças da Ryoko).
    const surpresaDeixa = !surpresa || ctx.reageASurpresa?.(pedido.tokenId) === true
    // F2 (fatia A, resposta da Saga): golpe que chega com 0 de dano é golpe sem dano, sem reação (o Debuff, "sempre", ainda reage pelo selo).
    const podeReagir = surpresaDeixa && overloadDeixa && (reacao === 'sempre' || (reacao === 'comDano' && dano !== null && dano > 0)) && ctx.semReacao?.(pedido.tokenId) !== true
    const alvo: AlvoDoGolpe = { tokenId: pedido.tokenId, personagemId: ctx.personagemDoToken(pedido.tokenId) ?? null, dano, podeReagir }
    if (podeReagir) return porPerto.length === 0 ? alvo : { ...alvo, porPerto }
    const saida: SaidaDaReacao = 'semReacao'
    return { ...alvo, saida, danoFinal: dano === null ? 0 : danoFinal(dano, saida) }
  })
}

/**
 * O golpe lançado. Só depois de `podeAgir` devolver `null` (aqui não se
 * confere de novo). Concentrar: gasta a Simples (ou a Bônus), carga + 1; a
 * 3ª carga não gasta ação (C1). Atacar e Habilidade: gastam a ação da ficha
 * (a carga não a troca mais, C1), zeram a carga, cobram o custo, marcam
 * recarga, usos e Overload. O contra-ataque
 * (Q6) não gasta ação da vez e sai da lista.
 */
/** Construtor C1: os multiplicadores da técnica montada mais a divisão entre os marcados (`dividirPor`, ausente = cada um toma inteiro). */
interface MultiplicadoresNoGolpe extends MultiplicadoresDasPecas {
  dividirPor?: number
  /** Laboratório L4 (SOS): os extras com "só se" que este alvo cumpre (ausente = nenhum "só se"). */
  noAlvo?: (tokenId: string) => { extras: number[]; soma: number }
}

/**
 * Etapa Armas (migração das habilidades): o golpe furtivo da arma do item, ×N em cada alvo com Surpresa, depois do ×1,5 dela
 * (a ordem de `danoQueChega`). `undefined` = a arma não tem (ou não é o Atacar com a arma do item).
 */
function furtivoNoAtacar(arma: Pick<ArmaDaFicha, 'furtivo'> | null, surpresaEm: (tokenId: string) => boolean): MultiplicadoresNoGolpe | undefined {
  const vezes = arma?.furtivo
  if (vezes === undefined) return undefined
  return { surpresa: true, extras: [], noAlvo: (tokenId) => (surpresaEm(tokenId) ? { extras: [vezes], soma: 0 } : { extras: [], soma: 0 }) }
}

/**
 * Migração das habilidades (rodada 3): o Atacar com a arma do item que tem "o alvo reage mesmo sem dano" (o ataque do item,
 * não a arma montada, que segue as peças dela, `daArma`): o golpe de dano 0 deixa o alvo reagir como o que tem dano.
 */
function reageSemDanoNoAtacar(pedido: Pick<PedidoDeAcao, 'tipo'>, daArma: unknown, arma: Pick<ArmaDaFicha, 'reageSemDano'> | null): boolean {
  return pedido.tipo === 'atacar' && daArma === null && arma?.reageSemDano === true
}

/**
 * Construtor C1: os multiplicadores da técnica montada para estes alvos; `undefined` = técnica de texto (como sempre).
 * L4 (SOS): o "só se" de cada extra confere o retrato dos requisitos com aquele alvo só (`contextoDosRequisitosDoGolpe`).
 */
function multiplicadoresNoGolpe(ctx: ContextoDoGolpe, pecas: ReturnType<typeof pecasDoCartao>, alvos: number): MultiplicadoresNoGolpe | undefined {
  if (pecas === null) return undefined
  const teto = divisaoDasPecas(pecas)
  const lidos: MultiplicadoresNoGolpe = teto === null ? multiplicadoresDasPecas(pecas) : { ...multiplicadoresDasPecas(pecas), dividirPor: Math.max(1, alvos) }
  const condicionais = lidos.soSe
  if (condicionais === undefined) return lidos
  return {
    ...lidos,
    noAlvo: (tokenId) => {
      const retrato = contextoDosRequisitosDoGolpe(ctx, [tokenId])
      return extrasNoAlvo(condicionais, (extra) => retrato !== null && soSeVale(extra.soSe, retrato))
    },
  }
}

/**
 * Construtor C1 (decisão 2 do mestre): no cartão montado, o app do mestre
 * recalcula a base pelas peças e o número da tela não vale; só o mestre pode
 * mudá-lo (o pedido dele passa como veio). Sem peça de dano = sem dano. A
 * fórmula que pede a vida do alvo segue para `comDanoPelaVida`. A conta que
 * não fecha (fórmula fora da gramática, arma que falta, mecânica torta) nem
 * chega aqui: `podeAgir` já recusou o golpe do jogador (`motivoDoDanoDasPecas`).
 */
function comODanoDasPecas(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, alvos: readonly PedidoDeAlvo[], respostas: RespostasDoPedido | undefined): readonly PedidoDeAlvo[] {
  if (ctx.autor.tipo === 'mestre') {
    // Fase 5 (bug da Barreira do mestre com 100 digitado): peças válidas SEM a peça de dano = sem dano, também no pedido do
    // mestre. A montada torta ou de app mais novo segue à mão (o número dele vale), e a técnica de texto ou de tabela nem chega aqui.
    const pecas = pecasDoCartao(cartao)
    return pecas !== null && pecas.dano === undefined ? alvos.map((alvo) => ({ ...alvo, dano: null })) : alvos
  }
  // Migração das habilidades (P1): com a resposta que troca a fórmula do dano (a peça Pergunta).
  const lido = danoDaTecnica(cartao, formula, respostas)
  if (lido.tipo === 'semDano') return alvos.map((alvo) => ({ ...alvo, dano: null }))
  if (lido.tipo !== 'valor') return alvos
  const base = Math.min(DANO_MAX, lido.valor)
  return alvos.map((alvo) => ({ ...alvo, dano: base }))
}

/**
 * L8 (ARM): o dano da armadilha: a base das peças com a ficha de quem pôs (a mesma conta do golpe, `danoDaTecnica`),
 * no teto do dano. A conta que não fecha sem alvo (a fórmula pela vida do alvo) ou sem ficha cai no número do 1º alvo
 * do pedido (o do mestre); sem nada disso, 0 (a armadilha só põe as pegas).
 */
function danoDaArmadilha(cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'> | null, alvos: readonly PedidoDeAlvo[]): number {
  const lido = formula === null ? null : danoDaTecnica(cartao, formula)
  if (lido !== null && lido.tipo === 'valor') return Math.max(0, Math.min(DANO_MAX, Math.floor(lido.valor)))
  return Math.max(0, Math.min(DANO_MAX, alvos[0]?.dano ?? 0))
}

/**
 * Construtor C1 (decisão 2 do mestre, revisão): no cartão montado o jogador
 * não muda o número. Quando o app não fecha a conta pelas peças (fórmula fora
 * da gramática, "Dano da Arma" sem arma, mecânica torta ou de app mais novo),
 * o golpe do jogador não sai, porque o número da tela nunca vale nele. O
 * mestre segue livre. A conta pela vida do alvo (`precisaAlvo`) fecha depois,
 * alvo a alvo (`comDanoPelaVida`).
 */
function motivoDoDanoDasPecas(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>): string | null {
  if (ctx.autor.tipo === 'mestre' || !cartaoMontado(cartao)) return null
  const lido = danoDaTecnica(cartao, formula)
  if (lido.tipo === 'valor' || lido.tipo === 'semDano' || lido.tipo === 'precisaAlvo') return null
  const pecas = pecasDoCartao(cartao)
  if (pecas === null) return 'O mestre precisa conferir a mecânica desta técnica'
  if (lido.tipo === 'precisaArma' && danoUsaArma(pecas.dano) && formula.arma === null) return 'Escolha a arma da técnica'
  return 'O mestre precisa conferir a fórmula do dano desta técnica'
}

/**
 * U6 (plano de 10/11): a cura cuja fórmula não fecha (atributo que a ficha não
 * tem, texto fora da gramática) virava cura 0 na store: cobrava o custo e o
 * uso, e não avisava. Recusa ANTES de cobrar, com o motivo. A conta é a que a
 * store faz ao curar: a fórmula da carga que o golpe gasta (`formulaDaCura`),
 * lida na ficha de quem usa. "0" e "-" (a técnica que só tira selos) fecham.
 */
function motivoDaCuraSemConta(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, personagem: Personagem, sistema: SistemaDeRpg, carga: number): string | null {
  const limpeza = limpezaDe(cartao)
  if (limpeza === null) return null
  // L4 (FOR, nº 9b): o acumulador de quem usa pelo nome; o "do alvo" (`precisaAlvo`) fecha depois, alvo a alvo, na store.
  const contexto = { personagem, sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: bonusDaBatalha(ctx.turnos.selos, ctx.carta.tokenId), acumuladores: combateDe(ctx).acumuladores }
  const fecha = (lida: LeituraDoDano): boolean => lida.tipo === 'valor' || lida.tipo === 'semDano' || lida.tipo === 'precisaAlvo'
  // Fase 7 (o Elixir): a segunda cura também precisa fechar a conta (a pela parte do máximo é "0" aqui e fecha).
  const outra = limpeza.tambem
  const lidaOutra = outra === undefined ? null : lerCura(outra.formula, contexto)
  const outraNaoFecha = outra !== undefined && lidaOutra !== null && !fecha(lidaOutra)
  const formula = outraNaoFecha ? outra.formula : formulaDaCura(limpeza, carga)
  const lida = lerCura(formula, contexto)
  if (!outraNaoFecha && fecha(lida)) return null
  const nome = cartao.nome.trim() || 'A técnica'
  // O jogador não conserta a fórmula; o mestre lê qual é (cortada: o motivo tem teto no fio).
  if (ctx.autor.tipo !== 'mestre') return `${nome}: o mestre precisa conferir a fórmula da cura desta técnica`
  return `${nome} não saiu: a fórmula da cura ("${formula.trim().slice(0, FORMULA_NO_MOTIVO_MAX)}") não fecha a conta. Nada foi cobrado.`
}

/** U6: quanto da fórmula da cura cabe no motivo da recusa. */
const FORMULA_NO_MOTIVO_MAX = 40

/**
 * Construtor C1 (revisão): a peça "em si" ou "nos aliados" não pede reação
 * (`reacaoDasPecas`). Por isso só vale em quem usa ("em si") ou nele e nos
 * aliados dele, com a regra da limpeza (`motivoDaLimpeza`); lançada num
 * inimigo, ele levaria o selo ou o dano sem reagir.
 */
function motivoDoAlvoDasPecas(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, alvos: readonly PedidoDeAlvo[]): string | null {
  const quem = pecasDoCartao(cartao)?.alvo.quem
  if (quem !== 'si' && quem !== 'aliados') return null
  const deQuemUsa = ctx.carta.personagemId
  const juiz = quem === 'aliados' && mestreComNpc(ctx)
  const vale = (id: string | null | undefined): boolean => typeof id === 'string' && (juiz || id === deQuemUsa || (quem === 'aliados' && aliadoDeQuemAge(ctx, id)))
  const fora = alvos.find((alvo) => !vale(ctx.personagemDoToken(alvo.tokenId)))
  if (fora === undefined) return null
  const nome = cartao.nome.trim() || 'A técnica'
  if (quem === 'si') return ctx.autor.tipo === 'mestre' ? `${nome} só vale em quem usa` : `${nome} só vale em você`
  return motivoDeForaDaAjuda(ctx, nome, fora.tokenId)
}

/**
 * Conserto de 09/11/2026 (a Bolha do Tree "não curou nada"): o mestre é o juiz.
 * A técnica de ajuda (cura, limpeza, a peça "nos aliados") que ELE lança com um
 * NPC vale em qualquer ficha com personagem, jogador inclusive: o NPC que luta
 * ao lado dos jogadores era inimigo deles para o app, e a regra recusava
 * calada. A tela do mestre pede a confirmação do alvo do outro lado; o
 * jogador (e o mestre jogando pela ficha de um jogador) segue na regra de
 * sempre.
 */
function mestreComNpc(ctx: ContextoDoGolpe): boolean {
  return ctx.autor.tipo === 'mestre' && ctx.personagem?.tipo === 'npc'
}

/**
 * A recusa da ajuda fora do lado. O mestre lê quem está do outro lado, pelo
 * nome da carta. O jogador lê a frase de sempre: o nome da carta é o do
 * mestre e pode não ser o que o jogador vê no mapa.
 */
function motivoDeForaDaAjuda(ctx: ContextoDoGolpe, nome: string, tokenId: string): string {
  if (ctx.autor.tipo !== 'mestre') return `${nome} só vale em você ou num aliado`
  const personagemId = ctx.personagemDoToken(tokenId)
  if (typeof personagemId !== 'string') return `${nome} só vale em ficha com personagem`
  const doAlvo = ctx.turnos.cartas.find((carta) => carta.tokenId === tokenId)?.nome?.trim() || ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome.trim() || 'O alvo'
  return `${nome} só vale em quem usa ou num aliado. ${doAlvo} está do outro lado.`
}

/**
 * Conserto de 09/11/2026 (achado 5): a cura lançada só em quem está de vida
 * cheia gastava o custo e o uso sem curar ninguém. Recusa antes de cobrar,
 * quando a técnica não faria mais nada: sem selo no pedido, sem dano, e sem
 * debuff para tirar (a que limpa). Ficha sem vida conhecida não entra na
 * conta: na dúvida, a técnica sai.
 *
 * Fase final (10/11/2026): a lista de alvos VAZIA também não cura ninguém e
 * cobrava igual. A mira barra antes de mandar; a página que manda assim mesmo
 * é recusada aqui. Nenhuma técnica que cura ou limpa sai sem alvo de
 * propósito: as "sem alvo" da tabela (Armadilhar, Fúria do Dragão) não limpam
 * e saem no `limpeza === null`; passiva e forma não passam por aqui.
 */
function motivoDaCuraSemFerido(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, alvos: readonly PedidoDeAlvo[], comSelo: boolean): string | null {
  const limpeza = limpezaDe(cartao)
  const recurso = recursoDeVida(ctx.sistema)
  // Fase 5: a cura de SP e o Escudo (a Barreira) não olham a vida: vale em quem está de vida cheia.
  // Fase 7 (o Elixir): com a segunda cura (o SP), a vida cheia não basta para dizer que nada mudaria.
  if (limpeza === null || recurso === null || comSelo || limpeza.recurso !== undefined || limpeza.tambem !== undefined) return null
  // Pedido de 07/12/2026 (a condição gasta pela técnica), estreitado na auditoria: só pula a recusa o efeito que faz algo
  // além da cura. O mover faz (o puxão no alvo de vida cheia, o passo até o metal sem alvo); a zona sozinha não: a cura
  // com zona num alvo de vida cheia gastava o custo sem curar ninguém, o que o conserto de 09/11 evitava.
  if (mecanicaDoCartao(cartao)?.mover !== undefined) return null
  if (alvos.length === 0) return MOTIVO_SEM_ALVO_NA_CURA
  let comEscudoGasto: { tokenId: string; personagem: Personagem } | null = null
  for (const alvo of alvos) {
    if (alvo.dano !== null && alvo.dano > 0) return null
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    const dele = typeof personagemId === 'string' ? ctx.personagens.find((candidato) => candidato.id === personagemId) : undefined
    const vida = dele === undefined ? null : vidaDoPersonagem(dele, recurso)
    if (vida === null || vida.atual < vida.maximo) return null
    // A limpeza com debuff no alvo, como sempre (o guarda das lutas do robô fixa isto), ou o "tirar pelo nome" com o
    // que tirar NESTE alvo (também a condição que o gatilho de uma passiva pôs, mesmo que não seja negativa).
    const tiraPeloNome = typeof limpeza.tira === 'object' && selosQueALimpezaTira(ctx.turnos.selos, alvo.tokenId, limpeza.tira).length > 0
    if (limpeza.soCura !== true && (debuffsDoToken(ctx.turnos.selos, alvo.tokenId).length > 0 || tiraPeloNome)) return null
    if (comEscudoGasto === null && dele !== undefined && escudoGasto(ctx, dele)) comEscudoGasto = { tokenId: alvo.tokenId, personagem: dele }
  }
  return comEscudoGasto === null ? MOTIVO_SEM_FERIDO : motivoDoEscudoQueSegurou(ctx, cartao, comEscudoGasto)
}

/** Fase 6: a vida de agora da ficha do token; `null` = sem personagem ou sistema sem vida. */
function vidaDoToken(ctx: ContextoDoGolpe, tokenId: string): { atual: number; maximo: number } | null {
  const recurso = recursoDeVida(ctx.sistema)
  const personagemId = ctx.personagemDoToken(tokenId)
  const dele = typeof personagemId === 'string' ? ctx.personagens.find((candidato) => candidato.id === personagemId) : undefined
  return dele === undefined || recurso === null ? null : vidaDoPersonagem(dele, recurso)
}

/** O nome do alvo na frase da recusa: o da carta, ou o da ficha. */
function nomeDoAlvo(ctx: ContextoDoGolpe, tokenId: string): string {
  const personagemId = ctx.personagemDoToken(tokenId)
  return ctx.turnos.cartas.find((carta) => carta.tokenId === tokenId)?.nome?.trim() || ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome.trim() || 'O alvo'
}

/** Fase 6 (H14): a recusa do reviver em quem está de pé; a mira diz a mesma frase. */
export function motivoDoAlvoDePe(nome: string): string {
  return `${nome} está de pé: reviver só vale em quem caiu (0 de vida)`
}

/**
 * Fase 6 (H14, decisão C18): o reviver só vale em quem está com 0 de vida
 * (lido da ficha agora, como a ordem dos turnos lê o caído). Sem alvo, ou um
 * alvo de pé: recusa antes de cobrar. Ficha sem vida conhecida também recusa:
 * não há o que reviver.
 */
function motivoDoReviver(ctx: ContextoDoGolpe, linha: MecanicaAMao | null, alvos: readonly PedidoDeAlvo[]): string | null {
  if (linha?.reviver === undefined) return null
  if (alvos.length === 0) return 'Escolha quem caiu para reviver'
  const dePe = alvos.find((alvo) => (vidaDoToken(ctx, alvo.tokenId)?.atual ?? 1) > 0)
  return dePe === undefined ? null : motivoDoAlvoDePe(nomeDoAlvo(ctx, dePe.tokenId))
}

/**
 * Fase 6: o centro da área longe é obrigatório (a granada pede a casa; "em volta de um alvo", a
 * ficha, que tem de estar no mapa). Sem mapa (`pegadaDoToken` ausente, a mesa do Testar) só o
 * centro é pedido. A distância e quem está na explosão são do `motivoDoAlcance`.
 */
function motivoDaAreaLonge(ctx: ContextoDoGolpe, linha: MecanicaAMao | null, pedido: Extract<PedidoDeAcao, { tipo: 'habilidade' }>): string | null {
  const centro = linha?.area?.centro
  if (centro === 'ponto' && pedido.ponto === undefined) return 'Escolha a casa do centro da área'
  if (centro === 'alvo' && pedido.centroId === undefined) return 'Escolha a ficha do centro da área'
  if (centro !== 'alvo' || pedido.centroId === undefined || ctx.pegadaDoToken === undefined) return null
  return ctx.pegadaDoToken(pedido.centroId) === null ? 'A ficha do centro da área não está no mapa' : null
}

/** L7f (MOV): a recusa do "há metal ali?" (`motivoDoMetal`). */
export const MOTIVO_SEM_METAL = 'Não há metal ali: escolha uma casa com uma ficha Polarizada ou Metálica, ou um objeto Metálico (nela ou colada nela)'

/**
 * L7f (MOV, o "há metal ali?" do Passo de Tração): a casa escolhida tem, nela ou colada nela, uma ficha da luta (fora quem
 * usa) com o selo Polarizado ou a etiqueta Metálico (a ficha e os itens equipados, `alvoTemOPedido`). Recusa antes de cobrar.
 * Sem mapa (sem `pegadaDoToken`) ou sem a casa (o `motivoDaAreaLonge` pede) não confere: o mestre move.
 * L7h (fila nº 14e (a)): ou uma casa de objeto Metálico do mapa (`casasDeMetal`), nela ou colada nela.
 */
function motivoDoMetal(ctx: ContextoDoGolpe, linha: MecanicaAMao | null, ponto: Casa | undefined): string | null {
  const pegadaDe = ctx.pegadaDoToken
  if (linha?.mover?.metal !== true || ponto === undefined || pegadaDe === undefined) return null
  const casa = pegadaDaCasa(ponto)
  if ((ctx.casasDeMetal?.() ?? []).some((objeto) => distanciaEntreFichas(casa, pegadaDaCasa(objeto)) <= 1)) return null
  const metal = { nome: POLARIZADO, etiqueta: ETIQUETA_DO_METAL }
  const temMetal = ctx.turnos.cartas.some((carta) => {
    if (carta.bando !== undefined || carta.tokenId === ctx.carta.tokenId) return false
    const ficha = pegadaDe(carta.tokenId)
    if (ficha === null || distanciaEntreFichas(casa, ficha) > 1) return false
    const selos = (ctx.turnos.selos ?? []).filter((selo) => selo.tokenId === carta.tokenId).map((selo) => selo.nome)
    return alvoTemOPedido(metal, selos, etiquetasDaFicha(fichaDoToken(ctx, carta.tokenId)))
  })
  return temMetal ? null : MOTIVO_SEM_METAL
}

/** O pedido como a conferência do alcance o lê (Atacar, a técnica e a técnica do item). */
type PedidoNoAlcance = Pick<Extract<PedidoDeAcao, { tipo: 'habilidade' }>, 'alvos' | 'ponto' | 'centroId' | 'direcao' | 'foraDoAlcance' | 'contraDe'>

/** Fase C do alcance: de onde vem o golpe, para as condições que valem só em armas, habilidades ou itens. */
function grupoDoCartao(cartaoId: string): GrupoDoAlcance {
  return cartaoId.startsWith(idDoCartaoDoItem('')) ? 'itens' : 'habilidades'
}

/**
 * Fase C do alcance (ALCANCE.md §5): o golpe sai das casas acesas de quem usa (a distância e a
 * parede, com as condições dele)? `null` = sem conta: sem mapa, quem usa fora da grade, ou o
 * cartão sem alcance definido.
 */
function golpeForaDasCasas(ctx: ContextoDoGolpe, cartao: CartaoComAlcance, grupo: GrupoDoAlcance, pedido: PedidoNoAlcance): boolean | null {
  const pegadaDe = ctx.pegadaDoToken
  if (pegadaDe === undefined) return null
  const quemUsa = pegadaDe(ctx.carta.tokenId)
  const alcance = quemUsa === null ? null : alcanceDoGolpe(cartao, grupo, mudancasDoAlcanceDeQuemAge(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagem, ctx.sistema))
  if (quemUsa === null || alcance === null) return null
  const centro = pedido.ponto !== undefined ? pegadaDaCasa(pedido.ponto) : pedido.centroId !== undefined ? pegadaDe(pedido.centroId) : null
  // L7d (p): no ataque de oportunidade, quem fugiu (ou chegou) de perto é alcançado da casa de onde saiu (decisão (b) da
  // L7c): fica fora da conta das casas acesas. Os outros alvos do mesmo golpe seguem conferidos.
  const oportunidade = pedido.contraDe === undefined ? undefined : (ctx.turnos.contras ?? []).find((contra) => contra.golpeId === pedido.contraDe && contra.tokenId === ctx.carta.tokenId)?.oportunidade
  const alvos = pedido.alvos.flatMap((alvo) => {
    if (alvo.tokenId === oportunidade) return []
    const ficha = pegadaDe(alvo.tokenId)
    return ficha === null ? [] : [{ tokenId: alvo.tokenId, ficha }]
  })
  const mapa = ctx.mapaDoAlcance?.() ?? MAPA_SEM_PAREDES
  return foraDasCasas({ forma: alcance.forma, quemUsa, quemUsaTokenId: ctx.carta.tokenId, direcao: pedido.direcao ?? null, mapa, centro, alvos }) !== null
}

/** Fase C do alcance: fora das casas acesas sem a confirmação do "usar mesmo assim" é recusado (a mira abre a confirmação). */
function motivoDoAlcance(ctx: ContextoDoGolpe, cartao: CartaoComAlcance, grupo: GrupoDoAlcance, pedido: PedidoNoAlcance): string | null {
  if (pedido.foraDoAlcance === true) return null
  return golpeForaDasCasas(ctx, cartao, grupo, pedido) === true ? MOTIVO_FORA_DO_ALCANCE : null
}

/**
 * Fase D do alcance (ALCANCE.md §6): o que a mira aberta usa, como o jogador o manda à mesa. Só o
 * id (da arma, da técnica, da vaga): a forma e a cor quem resolve é o host, pelo cartão dele.
 */
export type AcaoDaMira = { tipo: 'atacar'; armaId: string | null } | { tipo: 'habilidade'; cartaoId: string } | { tipo: 'item'; vagaId: string }

/** A mira como a mesa a vê: a forma que vale agora (com as condições de quem usa), a cor e se as casas de quem usa acendem. */
export interface AlcanceDaMira {
  forma: FormaDoAlcance
  cor: CorDoAlcance
  acendeQuemUsa: boolean
}

/** A técnica ajuda (as casas de quem usa acendem): pelas peças ("em si", "nos aliados") ou, de texto, pelo Tipo Buff, como `tecnicaDeAjuda`. */
function cartaoDeAjuda(cartao: CartaoDaFicha): boolean {
  const pecas = pecasDoCartao(cartao)
  if (pecas !== null) return pecas.alvo.quem === 'si' || pecas.alvo.quem === 'aliados'
  return lerTipo(cartao).tipo === 'buff'
}

/** A forma, a cor e a ajuda de um cartão de técnica (ou do item virado técnica) na mão de `personagem`. */
function alcanceDoCartaoNaMira(ctx: ContextoDoGolpe, personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha, grupo: GrupoDoAlcance): AlcanceDaMira | null {
  const alcance = alcanceDoGolpe(cartao, grupo, mudancasDoAlcanceDeQuemAge(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagem, ctx.sistema))
  if (alcance === null) return null
  const cor = corDoAlcance({ tipo: 'cartao', dano: danoDaTecnica(cartao, { personagem, sistema, arma: null }) })
  return { forma: alcance.forma, cor, acendeQuemUsa: cartaoDeAjuda(cartao) }
}

/**
 * Fase D do alcance: a mira de quem age como as outras telas a desenham, pelo cartão DESTA ficha (o
 * pedido nunca traz a forma). A mesma leitura do `podeAgir` (`alcanceDoGolpe` com as condições de
 * quem usa); `null` = nada acende (sem alcance definido, a Mão nua, ação que a ficha não tem).
 */
export function alcanceDaMira(ctx: ContextoDoGolpe, acao: AcaoDaMira): AlcanceDaMira | null {
  const { personagem, sistema } = ctx
  switch (acao.tipo) {
    case 'atacar': {
      const arma = armaDoPedido(ctx, acao.armaId)
      // A Mão nua não acende na mira de quem usa (`dadosDoMenu`): na mesa também não.
      if (arma === null || arma === undefined) return null
      const alcance = alcanceDoGolpe(arma, 'armas', mudancasDoAlcanceDeQuemAge(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagem, ctx.sistema))
      return alcance === null ? null : { forma: alcance.forma, cor: corDoAlcance({ tipo: 'atacar' }), acendeQuemUsa: false }
    }
    case 'habilidade': {
      if (personagem === null || sistema === null) return null
      const tecnica = tecnicaPorId(personagem, sistema, acao.cartaoId)
      return tecnica === null ? null : alcanceDoCartaoNaMira(ctx, personagem, sistema, tecnica.cartao, grupoDoCartao(tecnica.cartao.id))
    }
    case 'item': {
      const uso = ctxDoItem(ctx, { tipo: 'item', vagaId: acao.vagaId, alvos: [] })
      if (typeof uso === 'string' || sistema === null) return null
      return alcanceDoCartaoNaMira(uso.ctx, uso.uso.quemUsa, sistema, uso.uso.cartao, 'itens')
    }
  }
}

/** A recusa da cura sem ninguém para curar; a mira diz a mesma frase antes de mandar. */
export const MOTIVO_SEM_FERIDO = 'Ninguém marcado está ferido'

/** A recusa da cura pedida sem alvo nenhum: a frase manda escolher (a mira diz a dela antes de mandar). */
const MOTIVO_SEM_ALVO_NA_CURA = 'Escolha quem vai receber'

/** U2: o Escudo do personagem está abaixo do cheio desta batalha (`ctx.escudoCheio`): ele apanhou e a vida ficou inteira. */
function escudoGasto(ctx: ContextoDoGolpe, personagem: Personagem): boolean {
  const escudo = ctx.sistema === null ? null : recursoDoEscudo(ctx.sistema)
  if (escudo === null || ctx.escudoCheio === undefined) return false
  return numeroDaFicha(personagem.recursos, escudo.id) < ctx.escudoCheio(personagem.id)
}

/**
 * U2 (decisão 2 do plano de 10/11: a cura segue só na vida, a frase diz o
 * porquê): a recusa da cura em quem levou o golpe no Escudo. O mestre lê o
 * nome do alvo; o jogador lê sem nome, como em `motivoDeForaDaAjuda`.
 */
function motivoDoEscudoQueSegurou(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, alvo: { tokenId: string; personagem: Personagem }): string {
  const nome = cartao.nome.trim() || 'A técnica'
  const fim = `o Escudo segurou o golpe. ${nome} cura só a vida.`
  if (ctx.autor.tipo !== 'mestre') return `${MOTIVO_SEM_FERIDO}: ${fim}`
  const doAlvo = ctx.turnos.cartas.find((carta) => carta.tokenId === alvo.tokenId)?.nome?.trim() || alvo.personagem.nome.trim() || 'O alvo'
  return `${doAlvo} não está ferido: ${fim}`
}

/**
 * Construtor C5 (revisão): a técnica é de ajuda? Na montada, pelas peças ("em
 * si" ou "nos aliados", como `reacaoDasPecas`); na de texto (ou montada torta),
 * pelo Tipo Buff, como `reacaoDoTipo`. O Atacar nunca é.
 */
function tecnicaDeAjuda(tecnica: TecnicaPedida | null, pecas: ReturnType<typeof pecasDoCartao>): boolean {
  if (tecnica === null) return false
  if (pecas !== null) return pecas.alvo.quem === 'si' || pecas.alvo.quem === 'aliados'
  return tecnica.tipo === 'buff'
}

/** O tipo do dano de cada condição que o golpe montado causa (as que não são dano de um elemento ficam sem tipo). */
const TIPO_DO_DANO_DA_CAUSA: Readonly<Partial<Record<TipoQueCausa, TipoDoDanoDoGolpe>>> = { queimadura: 'fogo', veneno: 'veneno', congelamento: 'gelo', choque: 'eletricidade' }

/** Os tipos de dano que um golpe pode ter (o "qualquer" é a ausência). */
const TIPOS_DO_DANO_DO_GOLPE: readonly TipoDoDanoDoGolpe[] = TIPOS_DE_DANO.filter((tipo): tipo is TipoDoDanoDoGolpe => tipo !== 'qualquer')

/**
 * L8f (o recorte B9b (h) do balanceador): o tipo do dano de cada condição que o cartão causa (Queimadura = Fogo), lido da
 * mecânica CRUA, como `bateDoCartao`: `pecasDoCartao` já trocou o `golpe` pelos selos (`pecasParaOMotor`) e não tem mais a
 * `causa`. Sem mecânica montada, o que as peças lidas ainda trazem. O motor (`tiposDoGolpe`) e o robô (`tiposDoGolpeDoRobo`)
 * leem daqui: uma conta só.
 */
export function tiposDaCausaDoCartao(cartao: ChaveDaMecanica | null): TipoDoDanoDoGolpe[] {
  if (cartao === null || typeof cartao === 'string') return []
  const crua = cartao.mecanica === undefined ? null : lerMecanica(cartao.mecanica)
  const causas = crua?.tipo === 'pecas' ? (crua.mecanica.golpe?.causa ?? []) : (pecasDoCartao(cartao)?.golpe?.causa ?? [])
  const tipos = new Set<TipoDoDanoDoGolpe>()
  for (const causa of causas) {
    const tipo = TIPO_DO_DANO_DA_CAUSA[causa.tipo]
    if (tipo !== undefined) tipos.add(tipo)
  }
  return [...tipos]
}

/** O tipo de dano de um nome ("Fogo", o rótulo do elemento do Imbuir); `null` = não é tipo de dano. */
function tipoDoDanoPeloNome(nome: string): TipoDoDanoDoGolpe | null {
  const chave = chaveDaCondicao(nome)
  return TIPOS_DO_DANO_DO_GOLPE.find((tipo) => tipo === chave || chaveDaCondicao(NOMES_DOS_TIPOS_DE_DANO[tipo]) === chave) ?? null
}

/**
 * Rework das condições (PLANO.md risco 3, E3): os tipos do dano do golpe, cada um uma vez: como ele bate (a resposta
 * vence o gravado), o que as peças causam (Queimadura = Fogo) e o elemento escolhido do Imbuir (o rótulo dele é o
 * nome do tipo). Vazio = qualquer tipo.
 */
function tiposDoGolpe(bate: TipoQueBate | null, cartao: ChaveDaMecanica | null, rotulos: readonly string[]): TipoDoDanoDoGolpe[] {
  const tipos = new Set<TipoDoDanoDoGolpe>()
  if (bate !== null) tipos.add(bate)
  for (const tipo of tiposDaCausaDoCartao(cartao)) tipos.add(tipo)
  for (const rotulo of rotulos) {
    const tipo = tipoDoDanoPeloNome(rotulo)
    if (tipo !== null) tipos.add(tipo)
  }
  return [...tipos]
}

/** Os ids de uma parte do golpe (o golpe e a linha dela no registro). */
interface IdsDaParte {
  golpe: string
  linha: string
}

export function lancarGolpe(ctx: ContextoDoGolpe, pedido: PedidoDeAcao, ids: IdsDaParte & { segundo?: IdsDaParte; seguintes?: readonly IdsDaParte[] }): GolpeLancado {
  const contra = contraDoPedido(ctx, pedido) ?? null
  const combate = combateDe(ctx)
  const gastoAtual = ctx.turnos.gastos[ctx.carta.id] ?? { simples: 0, movimento: 0, bonus: 0, blocos: 0 }
  const vazio: GolpeLancado = { golpe: null, resolvidos: [], gasto: null, combate: null, custo: [], contraUsado: contra, acao: null, cargaUsada: 0 }
  // F3: Ativar e Desfazer a forma não lançam golpe (a regra deles mora em `transformacao.ts`).
  if (pedido.tipo === 'mover' || pedido.tipo === 'transformar' || pedido.tipo === 'destransformar') return vazio
  // Fase 8: o item lança a técnica dele, pela ficha com o cartão do item (o gasto da pilha é da store, como a munição).
  if (pedido.tipo === 'item') {
    const uso = ctxDoItem(ctx, pedido)
    return typeof uso === 'string' ? vazio : lancarGolpe(uso.ctx, uso.uso.pedido, ids)
  }
  if (pedido.tipo === 'concentrar') {
    const acao = acaoDoConcentrar(acoesDaCarta(ctx), combate.carga)
    // Até `CARGA_MAX` (3): o Concentrar com carga 3 já sai apagado em `podeAgir`.
    const cargaNova: CombateDoPersonagem['carga'] = combate.carga === 0 ? 1 : combate.carga === 1 ? 2 : 3
    // C2: guarda a ação gasta e a linha, para o Zerar na mesma vez devolvê-la. A 3ª carga é livre (C1): nada a devolver.
    const { concentrouCom: _velha, ...semAVelha } = combate
    const concentrado: CombateDoPersonagem = { ...semAVelha, carga: cargaNova, concentrouEm: chaveDaVez(ctx.turnos.rodada, ctx.carta.id) }
    if (acao !== 'livre') concentrado.concentrouCom = { acao, linhaId: ids.linha }
    return { ...vazio, gasto: acao === 'livre' ? null : gastarAcao(gastoAtual, acao), combate: concentrado, acao }
  }
  const { personagem, sistema } = ctx
  const arma = armaDoPedido(ctx, pedido.armaId) ?? null
  // Construtor C8: o Atacar com a arma montada (o Boomerang) vira a "técnica" do golpe: dano, selo, custo e usos pelas peças.
  const daArma = pedido.tipo === 'atacar' && arma !== null && personagem !== null && sistema !== null && cartaoMontado(arma) ? tecnicaDaArma(personagem, sistema, arma) : null
  const pedida = pedido.tipo === 'habilidade' && personagem !== null && sistema !== null ? tecnicaPedida(personagem, sistema, pedido, combate) : null
  // REQUISITOS E: o G1 aceito paga o custo de quem pede (o SP sai do aliado; nada passa para quem pede).
  const tecnica = pedida === null ? daArma : comOPagoPeloAliado(pedida, pedido.ajudaDe === undefined ? 0 : spPagoPeloAliado(portaoDoPedido(ctx, pedido)))
  const acaoBase = pedido.tipo === 'atacar' ? (daArma?.acao ?? 'simples') : tecnica?.acao
  const acao = acaoBase === undefined || acaoBase === null || acaoBase === 'passiva' ? null : acaoDoGolpe(acaoBase, combate.carga)
  // F2b (A Caçada Começa): com a forma ligada, todo golpe do dono é Overload (não dá para desviar; só outra Overload defende).
  const overload = (tecnica?.overload ?? false) || (personagem !== null && golpesSaoOverload(cartoesLigados(personagem)))
  // F2 (fatia B): a mecânica à mão da técnica (`mecanicasAMao.ts`): o perfurante, o selo, as respostas, a 2ª parte, o HP que custa.
  // Construtor C1: o cartão montado dá a linha das peças no lugar da da tabela (tudo ou nada).
  const mecanica = tecnica === null ? null : mecanicaDoCartao(tecnica.cartao)
  const montada = tecnica !== null && cartaoMontado(tecnica.cartao)
  const pecas = tecnica === null ? null : pecasDoCartao(tecnica.cartao)
  // F2 (fatia C): a dança da Aira não pede reação (a defesa é o teste); a Luz do Sol não dá dano nos aliados marcados.
  // Construtor C1: na técnica montada, quem reage sai das peças (o teste e o selo), não do Tipo escrito.
  // F2 (fatia C): o Atacar melhorado (Aira com um aliado abençoado): a soma no dano de cada alvo, o selo no acerto e os golpes a mais. O contra-ataque fica de fora.
  const cartoes = cartoesDoDono(personagem)
  // ITENS REFEITOS, E6c: o "Ao acertar" da arma equipada e da bala do tiro (mais abaixo); a bala entra também nos fatos do golpe.
  // Bug de 28/11/2026: a técnica que atira com a bala do pente ("Dano da Bala") leva o "Ao acertar" da bala (o da arma fica no Atacar).
  const balaDoTiro = arma === null ? null : pedido.tipo === 'atacar' ? balaDoPedido(arma, pedido.balaId) : pedido.balaId !== undefined ? balaDaArma(arma, pedido.balaId) : null
  // Rework das habilidades (D7): a técnica "Ligar e manter" ligada do dono (o Imbuir pergunta em todo golpe dele).
  // Kit magnético (lacuna 14): os fatos do golpe (o Atacar com a arma montada é Atacar); o Imbuir só vale no golpe do "Vale em".
  // Kit magnético (E2): os mesmos fatos (com a bala) vão no golpe, para o "só em" da subida e do gatilho no acerto.
  const fatosDoGolpe = golpeDoBonus(pedido.tipo === 'atacar' ? null : (tecnica?.cartao ?? null), arma, balaDoTiro)
  const ligadas = ligadasDoGolpe(ctx, fatosDoGolpe)
  const melhorado = pedido.tipo === 'atacar' && contra === null ? ataqueComOSelo(cartoes, ctx.turnos.selos, ctx.carta.tokenId) : null
  // Construtor C8: a arma de texto com "Nada" no Soma no ataque (só de efeito) não dá dano, venha o número que vier;
  // o alvo reage só quando o golpe leva selo (o da mira ou o do Atacar melhorado). A arma montada segue as peças.
  const soDeEfeito = pedido.tipo === 'atacar' && daArma === null && arma !== null && !cartaoMontado(arma) && armaSoDeEfeito(arma)
  const comSelo = melhorado !== null || (pedido.selo !== undefined && seloPedidoValido(pedido.selo, sistema) !== null)
  // Sem selo, 'comDano' com o dano nulo = ninguém reage (a mira diz "Sem dano: o alvo não reage").
  // Migração das habilidades (rodada 3): o ataque do item com "o alvo reage mesmo sem dano" deixa reagir ao Atacar de dano 0
  // (o Boomerang que atordoa): a esquiva evita o "Ao acertar" (`reageSemDanoNoAtacar`).
  const reageSemDano = reageSemDanoNoAtacar(pedido, daArma, arma)
  const reacaoDoTexto: ReacaoDoTipo = (soDeEfeito && comSelo) || reageSemDano ? 'sempre' : reacaoDoTipo(tecnica?.tipo ?? null)
  const reacao: ReacaoDoTipo = mecanica?.semReacao === true ? 'nunca' : pecas !== null ? reacaoDasPecas(pecas) : reacaoDoTexto
  // F2 (fatia C): o que vale em todo golpe do dono (o Electro da Aira: +20 de dano, -10 SP), pela resposta.
  // Rework das habilidades (D3 e D7): mais o elemento do Imbuir escolhido (dano, SP, desvantagem e a condição no acerto).
  const deTodoGolpe = extraDeTodoGolpe(cartoes, pedido.respostas, ligadas)
  const somaDoAtaque = melhorado === null || personagem === null || sistema === null ? 0 : Math.max(0, Math.floor(valorNaFichaDe(personagem, sistema)(melhorado.soma) ?? 0))
  const respostas = pedido.tipo === 'habilidade' ? pedido.respostas : undefined
  // F2 (fatia E, Força Aumentada do Ogro): +20 no Atacar corpo a corpo e nas técnicas corpo a corpo que não escrevem o +20.
  // Construtor C8: o Atacar com a arma montada continua Atacar (a regra da raça olha a arma, não a técnica).
  // Rework das habilidades (D3 e D4): a raça montada (pelo cartão) e o "+N nos golpes físicos": o Atacar e a técnica que bate Impacto,
  // Cortante ou Perfurante (o tipo que a resposta der vence o gravado).
  const daTecnicaNaRaca = pedido.tipo === 'atacar' ? null : (tecnica?.cartao ?? null)
  const bate = daTecnicaNaRaca === null ? null : (bateDasRespostas(daTecnicaNaRaca, respostas) ?? bateDoCartao(daTecnicaNaRaca))
  // L4 (SOS 1): a raça com "Enquanto" confere o estado de agora de quem bate.
  const donoDaRaca = personagem === null ? null : retratoDoDono(personagem, sistema, ctx.turnos.combate?.[personagem.id], nomesDosSelos(ctx.turnos.selos, ctx.carta.tokenId), ctx.turnos)
  const daRaca = pedido.tipo === 'atacar' || tecnica !== null ? somaCorpoACorpo(cartoes, daTecnicaNaRaca, atacarCorpoACorpo(arma), donoDaRaca) + somaNosFisicos(cartoes, daTecnicaNaRaca, bate, donoDaRaca) : 0
  // F2b (Imbuir Fogo do Siegfried): o +10 da resposta soma por cima da fórmula (a da arma escolhida), em cada alvo.
  const doFogo = tecnica === null ? 0 : somaDasRespostas(tecnica.cartao, respostas)
  // ITENS REFEITOS, E6c: o Dano extra que conta soma em cada alvo (o igual ao dano de cima já ficou de fora, decisão 14),
  // e as condições e o empurrão vão no golpe para a store.
  const efeitosDoItem = arma === null || soDeEfeito ? null : pedido.tipo === 'atacar' ? juntarEfeitos(arma.aoAcertar, balaDoTiro?.aoAcertar) : balaDoTiro?.aoAcertar === undefined ? null : juntarEfeitos(balaDoTiro.aoAcertar)
  const soma = somaDoAtaque + deTodoGolpe.dano + daRaca + doFogo + (efeitosDoItem?.danoExtra ?? 0)
  // Construtor C1 (decisão 2): na técnica montada, a base do jogador sai das peças, com a arma, a bala e o bônus dos selos de quem usa.
  const balaDaFormula = pedido.balaId !== undefined && arma !== null ? balaDaArma(arma, pedido.balaId) : null
  // L8 (ARM): com a armadilha na zona, o dano da técnica é dela (quem pisa toma); o golpe não o tira na hora.
  const daArmadilha = montada && mecanica?.zona?.armadilha !== undefined
  const daTela = soDeEfeito || daArmadilha
    ? pedido.alvos.map((alvo) => ({ ...alvo, dano: null }))
    : tecnica === null || !montada || personagem === null || sistema === null
      ? pedido.alvos
      : comODanoDasPecas(ctx, tecnica.cartao, { personagem, sistema, arma, bala: balaDaFormula, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(tecnica.cartao, arma, balaDaFormula), gastosDeAcumuladorDoPortao(portaoDoPedido(ctx, pedido))), acumuladores: combateDe(ctx).acumuladores }, pedido.alvos, pedido.respostas)
  // F2 (fatia D, Explosão): o dano "% da vida do alvo" sai da vida de cada alvo. L4 (FOR): e o "Vida que falta do alvo", o "SP do alvo"...
  const pelaVida = tecnica === null || personagem === null || sistema === null ? daTela : comDanoPelaVida(ctx, tecnica.cartao, { personagem, sistema, arma, acumuladores: combateDe(ctx).acumuladores }, respostas, daTela)
  // F2 (fatia F, Lua Incandescente): a base dividida entre os marcados, para baixo (71 em 3 = 23 em cada).
  // Construtor C1: na técnica montada a divisão vem depois dos multiplicadores, dentro de `danoQueChega` (`multiplicadoresNoGolpe`).
  // Migração das habilidades (M1): a montada com as somas inteiras divide aqui, como a linha à mão (e não de novo lá).
  const pedidosDoDano = mecanica?.divide === undefined || (montada && !somaInteiraNaDivisao(pecas)) ? pelaVida : comDanoDividido(pelaVida, mecanica.divide.teto)
  const somadosSemLado = mecanica?.seloSoNosAliados === true ? comSomaNoDano(semDanoNosAliados(ctx, pedidosDoDano), soma) : comSomaNoDano(pedidosDoDano, soma)
  // L4 (EMQ): o dano só no lado que a técnica montada diz (a Luz Sagrada: nos inimigos; o aliado da área só cura).
  const somados = mecanica?.danoSoEm === undefined ? somadosSemLado : danoSoNoLado(ctx, somadosSemLado, mecanica.danoSoEm)
  // F2 (fatia F, Melodia): +20 em cada alvo que o dono analisou (o selo da passiva dele na opção principal).
  const pedidos = somados.map((alvo) => {
    // P11 (migração das habilidades, R2): com os cartões do dono, a passiva montada também soma.
    const contra = alvo.dano === null ? 0 : somaContraOSelo(ctx.turnos.selos, alvo.tokenId, ctx.carta.personagemId, cartoes)
    return contra === 0 || alvo.dano === null ? alvo : { ...alvo, dano: alvo.dano + contra }
  })
  // F2 (revisão da fatia D, Campo): a técnica que dá carga por vez não gasta a guardada (nem a usa).
  const gasta = gastaACarga(tecnica?.cartao ?? null)
  const carga = gasta ? combate.carga : 0
  // F2b (Aparência Inofensiva): com o "Sim", Surpresa também em cada alvo que ainda não viu o dono lutar (o contra-ataque nunca é Surpresa).
  const viram = new Set(combate.viramLutar ?? [])
  const inofensiva = deTodoGolpe.surpresaEmQuemNaoViu !== null && contra === null
  const surpresaEm = (tokenId: string): boolean => pedido.surpresa || (inofensiva && !viram.has(tokenId))
  const surpresosPelaAparencia = inofensiva && !pedido.surpresa && pedidos.some((alvo) => !viram.has(alvo.tokenId))
  // Etapa Armas: no Atacar com a arma do item (não a montada), o golpe furtivo dela multiplica o dano em cada alvo com Surpresa.
  const multiplicadores = multiplicadoresNoGolpe(ctx, pecas, pedidos.length) ?? furtivoNoAtacar(pedido.tipo === 'atacar' && daArma === null ? arma : null, surpresaEm)
  const alvos = alvosDoGolpe(ctx, pedidos, carga, surpresaEm, overload, reacao, multiplicadores)
  const golpe: GolpeDaBatalha = {
    id: ids.golpe,
    linhaId: ids.linha,
    cartaId: ctx.carta.id,
    rodada: ctx.turnos.rodada,
    atacanteTokenId: ctx.carta.tokenId,
    atacantePersonagemId: ctx.carta.personagemId,
    autor: ctx.autor,
    // Fatia C7: a técnica oculta aparece como "???" para todos, até o mestre revelar (ou ela revelar ao usar).
    nome: (tecnica === null ? '' : nomeNaBatalha(personagem, tecnica.cartao, '')) || arma?.nome.trim() || NOME_DO_ATAQUE,
    surpresa: pedido.surpresa,
    overload,
    // F2 (fatia D, Projeção Letal): o perfurante pela resposta ("cortante ou perfurante?") vence o fixo da tabela e o da mira.
    perfurante: (tecnica === null ? null : perfuranteDaMecanica(tecnica.cartao, respostas)) ?? pedido.perfurante,
    alvos,
  }
  // Rework das condições (risco 3, E3): os tipos do dano (como bate, o que causa, o elemento do Imbuir); sem tipo = qualquer.
  // O Atacar lê a arma montada (como ela bate e o que causa); a técnica, as peças dela e a resposta da Pergunta na hora.
  // L8f (B9b (h)): o que o golpe causa sai da mecânica crua do cartão (a arma no Atacar; a técnica, ou o item virado técnica).
  const cartaoDosTipos = pedido.tipo === 'atacar' ? arma : (tecnica?.cartao ?? null)
  const tipos = tiposDoGolpe(pedido.tipo === 'atacar' ? (arma === null ? null : bateDoCartao(arma)) : bate, cartaoDosTipos, deTodoGolpe.rotulos)
  if (tipos.length > 0) golpe.tipos = tipos
  // A porcentagem só vai quando é parcial: 100 é o Perfurante de sempre (golpe sem o campo).
  // Construtor C1: na técnica montada a perfuração do texto da ficha não vale; fase 5 (B13): vale a das peças.
  // Rework das habilidades (D3): a perfuração em % da resposta da Pergunta na hora vence a das peças.
  const perfuracaoDaResposta = tecnica === null ? null : perfuracaoDasRespostas(tecnica.cartao, respostas)
  const perfuracao = montada ? (perfuracaoDaResposta ?? mecanica?.perfuracao ?? null) : perfuracaoValida(pedido.perfuracao)
  if (perfuracao !== null && perfuracao < PERFURACAO_MAX) golpe.perfuracao = perfuracao
  if (pedido.contraDe !== undefined) golpe.contraDe = pedido.contraDe
  // Fase C do alcance: confirmado e de fato fora das casas acesas, a linha do registro diz "(fora do alcance)".
  if (pedido.foraDoAlcance === true) {
    const cartaoDoAlcance = pedido.tipo === 'habilidade' ? (tecnica?.cartao ?? null) : arma
    const grupo = pedido.tipo === 'habilidade' ? grupoDoCartao(pedido.cartaoId) : 'armas'
    if (cartaoDoAlcance !== null && golpeForaDasCasas(ctx, cartaoDoAlcance, grupo, pedido) === true) golpe.foraDoAlcance = true
  }
  // Fase ED4: a técnica do golpe, para o "+N se acertar" do acumulador (o rastro da store lê no acerto).
  if (tecnica !== null && pedido.tipo === 'habilidade') golpe.tecnicaId = tecnica.cartao.id
  // Kit magnético (E2): os fatos do golpe (corpo a corpo, etiquetas da arma e da bala), só do host: o "só em" do acumulador e do gatilho.
  // Fatia C7: o golpe fica à vista de todos; nos fatos guardados a técnica oculta vai como "???" (o id segue casando o filtro).
  const fatosGuardados = fatosDoGolpe.tecnica !== null && tecnica !== null && ocultoNaBatalha(personagem, tecnica.cartao) ? { ...fatosDoGolpe, tecnica: { ...fatosDoGolpe.tecnica, nome: NOME_DO_OCULTO } } : fatosDoGolpe
  // L4 (ACU): as respostas de quem usa às perguntas das subidas do acumulador (o rastro da store confere no acerto).
  const respostasDoAcumulador = respostasDasSubidas(pedido.respostas)
  golpe.fatos = respostasDoAcumulador === undefined ? fatosGuardados : { ...fatosGuardados, respostas: respostasDoAcumulador }
  // R1: a técnica que marca ao acertar (Desenhar o Alvo) e a arma que atira (o acerto lembra a passiva de marca).
  if (tecnica !== null && sistema !== null && lerMarca(tecnica.cartao, sistema)?.tipo === 'aoAcertar') golpe.marca = tecnica.cartao.id
  // F3 (Q6): o selo marcado na mira vai junto; pega em cada alvo que o golpe acerta (a store aplica).
  // Com a marca, o selo não vai: a mira de antes (ou de um jogador sem a versão nova) mandava o do Tipo Debuff, e o alvo ficava marcado duas vezes.
  const selo = pedido.selo === undefined || golpe.marca !== undefined ? null : seloPedidoValido(pedido.selo, sistema)
  if (selo !== null) golpe.selo = tecnica === null ? selo : seloDaTecnicaNoGolpe(selo, tecnica)
  // F2 (fatia B): o selo da tabela vence o da mira (leitura de texto); a técnica de selo só por resposta sai sem ele quando a resposta não pede.
  if (tecnica !== null && golpe.marca === undefined) {
    const daMecanica = seloDaMecanica(tecnica.cartao, respostas, personagem === null || sistema === null ? undefined : valorNaFichaDe(personagem, sistema))
    // Construtor C1: a natureza escrita na peça vence a do Tipo; sem selo na peça, o golpe sai sem selo (o da mira é leitura de texto).
    if (daMecanica !== null) golpe.selo = montada && daMecanica.natureza !== undefined ? { ...seloDaTecnicaNoGolpe(daMecanica, tecnica), natureza: daMecanica.natureza } : seloDaTecnicaNoGolpe(daMecanica, tecnica)
    else if (montada || semSeloPelaResposta(tecnica.cartao, respostas)) delete golpe.selo
    // Fase 5: na montada os selos saem das peças com a ficha de quem usa (o número por fórmula: "Força + Espírito * 0,2").
    if (pecas !== null && personagem !== null && sistema !== null) {
      const selosDaPeca = selosDasPecas(pecas, valorNaFichaDe(personagem, sistema))
      const noGolpe = selosDaPeca.noAlvo.map((selo) => seloDaPecaNoGolpe(selo, tecnica))
      const [primeiro, ...outros] = noGolpe
      if (primeiro !== undefined) golpe.selo = primeiro
      if (outros.length > 0) golpe.selosAMais = outros
      if (selosDaPeca.emQuemUsa !== null) golpe.seloEmQuemUsa = seloDaPecaNoGolpe(selosDaPeca.emQuemUsa, tecnica)
    }
  }
  // Rework das habilidades (PLANO.md E3): as peças novas da técnica montada, lidas da linha (`MecanicaAMao`): a condição de cada
  // resposta da Pergunta na hora e o tipo que ela dá ao golpe (sai o selo do tipo de antes), e o Diminui atributo.
  if (tecnica !== null && montada) {
    const dasRespostas = selosDasRespostas(tecnica.cartao, respostas)
    const doDiminui = mecanica?.diminui === undefined ? [] : [seloDoDiminui(mecanica.diminui.selo)]
    const novos = [...dasRespostas.poe, ...doDiminui].map((selo) => seloDaPecaNoGolpe(selo, tecnica))
    if (novos.length > 0 || dasRespostas.tira !== null) comOsSelosNovos(golpe, novos, dasRespostas.tira)
    // Kit magnético (E3): o Mover da técnica (o efeito, o Impacto com casas), trocado pela resposta da Pergunta que puxa ou empurra.
    const mover = moverDoGolpe(tecnica.cartao, respostas)
    // L7 (MOV): a casa escolhida e o centro do Vórtice são o centro da área do pedido (a casa ou a ficha).
    const doPedido = pedido.tipo === 'habilidade' && (mover?.ate === 'casa' || mover?.de === 'centro') ? { ...(pedido.ponto === undefined ? {} : { ponto: pedido.ponto }), ...(pedido.centroId === undefined ? {} : { centroId: pedido.centroId }) } : {}
    if (mover !== undefined) golpe.mover = { ...mover, ...doPedido }
    // Kit magnético (E4): a Zona no chão nasce quando o golpe sai (a store), no centro e na direção do pedido.
    const zona = mecanica?.zona
    if (zona !== undefined && pedido.tipo === 'habilidade') golpe.zona = { ...zona, ...(pedido.ponto === undefined ? {} : { ponto: pedido.ponto }), ...(pedido.centroId === undefined ? {} : { centroId: pedido.centroId }), ...(pedido.direcao === undefined ? {} : { direcao: zona.forma.tipo === 'linha' && zona.forma.diagonal === true ? pedido.direcao : ladoReto(pedido.direcao) }) }
    // L8 (ARM): o dano da armadilha é a base das peças com a ficha de quem pôs (sem alvo ainda: sem as somas de cada alvo).
    const armadilha = golpe.zona?.armadilha
    if (golpe.zona !== undefined && armadilha !== undefined) {
      const formula = personagem === null || sistema === null ? null : { personagem, sistema, arma, bala: balaDaFormula, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(tecnica.cartao, arma, balaDaFormula), gastosDeAcumuladorDoPortao(portaoDoPedido(ctx, pedido))), acumuladores: combateDe(ctx).acumuladores }
      golpe.zona = { ...golpe.zona, armadilha: { ...armadilha, dano: danoDaArmadilha(tecnica.cartao, formula, pedido.alvos) } }
    }
  }
  // F2 (fatia C): quem bate com a Bênção de uma Raposa recupera parte do dano (o selo de agora); a carga vai junto para a CD da disputa.
  // Fase 5: o roubo de vida da peça (`dreno`) soma na mesma conta; vale o maior, como os selos.
  const cura = Math.max(curaDoDanoDosSelos(ctx.turnos.selos, ctx.carta.tokenId), mecanica?.curaDoDano ?? 0)
  if (cura > 0) golpe.curaDoDano = cura
  // L3 (FORA): o "Age fora da vez" da técnica; a store dá a ação (e recusa a cadeia: o golpe fora da vez não gera outro).
  if (mecanica?.foraDaVez !== undefined) golpe.foraDaVez = mecanica.foraDaVez
  if (carga > 0) golpe.carga = carga
  if (melhorado !== null) {
    golpe.selo = melhorado.selo
    golpe.variante = 'com a Bênção'
  }
  // Rework das habilidades (D3, o Imbuir): a condição do elemento escolhido pega no acerto, no Atacar também (depois do selo
  // da Bênção, para não sumir debaixo dele); o cartão do Imbuir já vai no selo.
  if (deTodoGolpe.selos.length > 0) comOsSelosNovos(golpe, deTodoGolpe.selos, null)
  // F2 (revisão da fatia E): a bala vem também na técnica que diz "Dano da Bala" (Desenhar o alvo).
  // MUNIÇÃO: no Atacar com a arma que exige munição, sem bala escolhida vai a primeira que a mochila tem (o tiro do jogador).
  const bala = arma === null ? null : pedido.tipo === 'atacar' ? balaDoPedido(arma, pedido.balaId) : pedido.balaId !== undefined ? balaDaArma(arma, pedido.balaId) : null
  if (bala !== null) golpe.bala = balaDoGolpe(bala)
  // F2 (fatia E, Bala de Prata): o selo da bala ("Ferido por prata") pega em quem o tiro acerta, à parte do selo
  // da mira, do da técnica e da marca (revisão da fatia E: no Desenhar o alvo a marca não o apaga mais). 25/11: qualquer bala de prata.
  // E6c: a bala do pente é um item do Acervo, e o "Ao acertar" dele manda (o palpite pelo nome "prata" fica só para a bala de texto).
  const seloDoTiro = bala === null || bala.municao?.pente === true ? null : seloDaBala(bala)
  if (seloDoTiro !== null) golpe.seloDaBala = seloDoTiro
  const doItem = efeitosDoItem === null || arma === null ? null : aoAcertarDoGolpe(efeitosDoItem, balaDoTiro?.aoAcertar !== undefined ? balaDoTiro.nome : arma.nome)
  if (doItem !== null) golpe.aoAcertar = doItem
  // Pedido de 27/11/2026 ("os itens conseguem dar e diminuir status?"): o Muda atributo e o Diminui atributo da arma e da bala
  // viram os selos da técnica montada (no alvo acertado, em quem usa e a queda), com a fórmula na ficha de quem bate.
  if (efeitosDoItem !== null && arma !== null) {
    const fontes = [...(pedido.tipo === 'atacar' ? [arma] : []), ...(balaDoTiro === null ? [] : [balaDoTiro])]
    comOsSelosDoItem(golpe, fontes, personagem === null || sistema === null ? undefined : valorNaFichaDe(personagem, sistema))
  }
  // F2 (fatia E, vantagem de Ogro): a resposta "sim" faz os alvos reagirem com desvantagem.
  if (deTodoGolpe.desvantagemNoAlvo) golpe.reacaoComDesvantagem = true
  // F2 (fatia F, Golpe Baixo): o selo que quem usa ganha ao usar ("+8 em reação" por 2 turnos); a store o põe nele.
  if (mecanica?.seloEmQuemUsa !== undefined && golpe.seloEmQuemUsa === undefined) golpe.seloEmQuemUsa = mecanica.seloEmQuemUsa
  // Fatia C7 (revisão): o selo fica no token, à vista de todos; o que leva o nome da técnica oculta sai como "???".
  if (tecnica !== null && ocultoNaBatalha(personagem, tecnica.cartao)) {
    if (golpe.selo !== undefined) golpe.selo = { ...golpe.selo, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, golpe.selo.nome) }
    if (golpe.selosAMais !== undefined) golpe.selosAMais = golpe.selosAMais.map((selo) => ({ ...selo, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, selo.nome) }))
    if (golpe.seloEmQuemUsa !== undefined) golpe.seloEmQuemUsa = { ...golpe.seloEmQuemUsa, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, golpe.seloEmQuemUsa.nome) }
  }
  // R1: a arma que atira (o acerto lembra a passiva de marca).
  if (arma !== null && categoriaAtira(arma.categoria)) golpe.armaQueAtira = true
  // Rework das habilidades (D10, a peça Marca): a técnica montada marca pelo "quando" da peça (sempre, só no tiro, ou com o "Sim"
  // do "Marcar?"); depois dos selos, para os da técnica irem juntos (a marca de texto, a do R1, é que tira o da mira).
  const marcaDaPeca = tecnica === null || !montada ? null : marcaDoCartao(tecnica.cartao)
  if (tecnica !== null && marcaDaPeca !== null && marcaVaiNoGolpe(marcaDaPeca, respostas, golpe.armaQueAtira === true)) golpe.marca = tecnica.cartao.id
  // Tipos de habilidade F4: a opção escolhida e o uso evoluído vão para o registro ("Medicina (Cirugia)").
  if (tecnica !== null && pedido.tipo === 'habilidade') {
    const variante = pedido.variante === undefined ? null : varianteDoPedido(tecnica.cartao, pedido.variante)
    // F2 (fatia B): as respostas de opção também vão ao registro ("Grande Chifre (3 quadrados, Bateu na parede? Sim)").
    // Rework das habilidades (D4): pelo cartão, as respostas da técnica montada (a Pergunta na hora, o "Marcar?") também vão ao registro.
    const marcas = [variante?.rotulo ?? null, ...rotulosDasRespostas(tecnica.cartao, pedido.respostas)].filter((marca): marca is string => marca !== null)
    // Fatia C7: a opção escolhida também é do segredo.
    if (marcas.length > 0 && golpe.nome !== NOME_DO_OCULTO) golpe.variante = marcas.join(', ').slice(0, NOME_DO_GOLPE_MAX)
    if (tecnica.evoluida) golpe.evoluida = true
  }
  const rotulosDoDono = surpresosPelaAparencia && deTodoGolpe.surpresaEmQuemNaoViu !== null ? [...deTodoGolpe.rotulos, `Surpresa (${deTodoGolpe.surpresaEmQuemNaoViu})`] : deTodoGolpe.rotulos
  if (rotulosDoDono.length > 0) golpe.variante = [golpe.variante, ...rotulosDoDono].filter((marca): marca is string => marca !== undefined).join(', ').slice(0, NOME_DO_GOLPE_MAX)
  let combateNovo = tecnica === null ? combate : depoisDaTecnica(combate, tecnica)
  // Etapa Armas (migração das habilidades): o Atacar com a arma do item de "usos por combate" conta um uso (o contra-ataque também).
  if (pedido.tipo === 'atacar' && daArma === null && arma !== null && arma.usosPorCombate !== undefined) combateNovo = { ...combateNovo, usos: { ...combateNovo.usos, [arma.id]: (combateNovo.usos[arma.id] ?? 0) + 1 } }
  // F2b (Aparência Inofensiva, lei: "em quem nunca o viu lutar"): num golpe dele (com "Sim" ou "Não"), os alvos e todos
  // que estão na ordem agora o viram lutar; a Surpresa não vale mais neles. A carta do bando não é token: fica de fora.
  const presentes = ctx.turnos.cartas.filter((carta) => carta.bando === undefined && carta.tokenId !== ctx.carta.tokenId).map((carta) => carta.tokenId)
  const novosQueViram = contaQuemOViuLutar(cartoes) ? [...new Set([...pedido.alvos.map((alvo) => alvo.tokenId), ...presentes])].filter((tokenId) => !viram.has(tokenId)) : []
  if (novosQueViram.length > 0) combateNovo = { ...combateNovo, viramLutar: [...viram, ...novosQueViram] }
  if (gasta && combateNovo.carga !== 0) combateNovo = { ...combateNovo, carga: 0 }
  // Rework das habilidades (D10): o SP do "Sim" do "Marcar?" da técnica soma no de todo golpe (o Electro, o elemento do Imbuir).
  // L10 (PCU): e o preço das respostas da Pergunta na hora (o SP soma aqui; o HP, no custo em HP da técnica, abaixo).
  const daPergunta = pedido.tipo === 'habilidade' && tecnica !== null ? custoDaPergunta(tecnica.cartao, respostas) : { sp: 0, hp: 0, balas: 0 }
  const custoEmSp = deTodoGolpe.custoEmSp + (pedido.tipo === 'habilidade' && tecnica !== null ? custoDaMarca(tecnica.cartao, respostas) : 0) + daPergunta.sp
  // Conserto das fichas F1 (+10 SP por vez): o SP do Electro também conta como gasto.
  if (custoEmSp > 0 && combateNovo.gastouSp !== true) combateNovo = { ...combateNovo, gastouSp: true }
  // R6: o Atacar da vez marca o gasto (libera o ataque adicional da forma); o adicional não gasta a Simples e conta na rodada.
  const naVez = contra === null && pedido.tipo === 'atacar' ? acoesDaCarta(ctx) : null
  const extra = naVez !== null && usaOAtaqueExtra(naVez)
  // F2 (fatia D, Ignição): o adicional também conta nos da batalha (2 no total).
  if (extra) combateNovo = comAtaqueExtra(combateNovo, ctx.turnos.rodada, personagem === null || sistema === null ? undefined : efeitosDasFormasLigadas(personagem, sistema).adicionaisNaBatalha?.cartaoId)
  const gasto = contra !== null || acao === null || extra ? null : gastarAcao(gastoAtual, acao)
  // F2 (revisão da fatia F): todo golpe da vez marca que golpeou (a técnica livre devolve o gasto igual; a Doença das Trevas lê isto).
  const gastoDoGolpe: GastoDaVez | null = gasto === null ? null : pedido.tipo === 'atacar' ? { ...gasto, atacou: true, golpeou: true } : { ...gasto, golpeou: true }
  // L3 (FORA): a ação fora da vez "de graça" não cobra nada (o SP, o HP da técnica, o "Sim" do Marcar?).
  const custo = contra?.deGraca === true || personagem === null || sistema === null ? [] : [...custosDoGolpe(tecnica?.custo ?? null, custoEmSp).flatMap((parte) => ajustesDoCusto(personagem, sistema, parte)), ...ajustesDoHpQueCusta(personagem, sistema, mecanica, daPergunta.hp)]
  const lancado: GolpeLancado = {
    golpe,
    resolvidos: alvos.filter((alvo) => alvo.danoFinal !== undefined),
    gasto: gastoDoGolpe,
    combate: ctx.carta.personagemId === null || combateNovo === combate ? null : combateNovo,
    custo,
    contraUsado: contra,
    acao: contra !== null ? null : acao,
    cargaUsada: carga,
    ...(tecnica?.overload === true ? { gastaOOverload: true } : {}),
    ...(tecnicaDeAjuda(tecnica, pecas) ? { ajuda: true } : {}),
    // L10e (PCU): as balas da resposta saem junto com a do tiro; a ação "de graça" não cobra o preço da resposta.
    ...(bala !== null && arma !== null && bala.municao !== undefined ? { municao: { armaId: arma.id, balaId: bala.id, ...(daPergunta.balas > 0 && contra?.deGraca !== true ? { n: BALAS_DO_TIRO + daPergunta.balas } : {}) } } : {}),
  }
  // F2 (fatia C): o Atacar melhorado repete o golpe inteiro (mesmos alvos, mesmo dano e selo), cada parte com a própria reação.
  if (melhorado !== null) {
    const idsDasPartes = [ids.segundo, ...(ids.seguintes ?? [])].filter((daParte): daParte is IdsDaParte => daParte !== undefined).slice(0, melhorado.golpes - 1)
    const partes = idsDasPartes.map((daParte, indice) => {
      const alvosDaParte = alvosDoGolpe(ctx, pedidos, carga, surpresaEm, overload, reacao)
      const golpeDaParte: GolpeDaBatalha = { ...golpe, id: daParte.golpe, linhaId: daParte.linha, nome: `${golpe.nome} (${indice + 2}º golpe)`.slice(0, NOME_DO_GOLPE_MAX), alvos: alvosDaParte }
      return { golpe: golpeDaParte, resolvidos: alvosDaParte.filter((alvo) => alvo.danoFinal !== undefined) }
    })
    const [segunda, ...resto] = partes
    return segunda === undefined ? lancado : { ...lancado, segundo: segunda.golpe, resolvidosDoSegundo: segunda.resolvidos, seguintes: resto }
  }
  const parte = mecanica?.segundoGolpe
  if (parte === undefined || ids.segundo === undefined) return lancado
  // F2 (fatia B, Rapid Dash): a 2ª parte é outro golpe nos mesmos alvos, com a fração do dano base, o perfurante dela e outra reação.
  // Fase 5 (B17): na técnica montada a fração sai do dano das peças (a mira manda o do texto) e a reação é a das peças.
  const baseDaParte = montada ? pedidosDoDano : pedido.alvos
  const alvosDaParte = baseDaParte.map((alvo): PedidoDeAlvo => ({ ...alvo, dano: alvo.dano === null ? null : Math.floor(alvo.dano * parte.fracao) }))
  const reacaoDaParte = pecas !== null ? reacao : reacaoDoTipo(tecnica?.tipo ?? null)
  const { selo: _selo, marca: _marca, perfuracao: _perfuracao, bala: _bala, seloDaBala: _seloDaBala, selosAMais: _selosAMais, aoAcertar: _aoAcertar, mover: _mover, zona: _zona, ...semExtras } = golpe
  // L8 (SAL): o 2º golpe que salta vai para outros alvos, um golpe por salto, nas partes seguintes de sempre.
  if (parte.salta !== undefined) {
    const idsDosSaltos = [ids.segundo, ...(ids.seguintes ?? [])].filter((daParte): daParte is IdsDaParte => daParte !== undefined)
    return comOsSaltos(ctx, lancado, { ...semExtras, perfurante: parte.perfurante }, { fracao: parte.fracao, salta: parte.salta }, baseDaParte, idsDosSaltos, (pedidos) => alvosDoGolpe(ctx, pedidos, carga, surpresaEm, overload, reacaoDaParte), pedido.saltos)
  }
  const segundos = alvosDoGolpe(ctx, alvosDaParte, carga, surpresaEm, overload, reacaoDaParte)
  const segundo: GolpeDaBatalha = { ...semExtras, id: ids.segundo.golpe, linhaId: ids.segundo.linha, nome: `${golpe.nome} (2º golpe)`.slice(0, NOME_DO_GOLPE_MAX), perfurante: parte.perfurante, alvos: segundos }
  return { ...lancado, segundo, resolvidosDoSegundo: segundos.filter((alvo) => alvo.danoFinal !== undefined) }
}

/**
 * L8 (SAL): de onde o 1º salto sai (o último alvo pedido) e para quem os saltos podem ir: quem o golpe ainda não pegou,
 * fora quem usa, os aliados dele (`ctx.aliados`), os caídos e o bando. `null` = sem alvo ou sem mapa (sem `pegadaDoToken`).
 */
function baseDosSaltos(ctx: ContextoDoGolpe, pedidos: readonly Pick<PedidoDeAlvo, 'tokenId'>[]): { de: PegadaNaGrade; candidatos: CandidatoDoSalto[]; mapa: MapaDoAlcance } | null {
  const pegadaDe = ctx.pegadaDoToken
  const ultimo = pedidos[pedidos.length - 1]
  const de = ultimo === undefined || pegadaDe === undefined ? null : pegadaDe(ultimo.tokenId)
  if (pegadaDe === undefined || de === null) return null
  const jaPegos = new Set([ctx.carta.tokenId, ...pedidos.map((pedido) => pedido.tokenId)])
  const caidos = tokensCaidos(ctx.turnos.cartas, ctx.personagens, ctx.sistema)
  const candidatos = ctx.turnos.cartas.flatMap((carta): CandidatoDoSalto[] => {
    if (carta.bando !== undefined || jaPegos.has(carta.tokenId) || caidos.has(carta.tokenId)) return []
    const personagemId = ctx.personagemDoToken(carta.tokenId)
    if (personagemId !== null && personagemId !== undefined && ctx.aliados?.has(personagemId) === true) return []
    const ficha = pegadaDe(carta.tokenId)
    return ficha === null ? [] : [{ tokenId: carta.tokenId, ficha }]
  })
  return { de, candidatos, mapa: ctx.mapaDoAlcance?.() ?? MAPA_SEM_PAREDES }
}

/**
 * L8c ("quem usa escolhe"): os saltos escolhidos no pedido cabem? Cada um a até as casas do salto do alvo de antes, à vista
 * dele, entre os que podem levar o salto e sem repetir (`saltosEscolhidos`). Sem `saltos` no pedido = o mais perto (nada a
 * conferir); com `saltos` numa técnica sem a opção ligada, recusa.
 */
function motivoDosSaltos(ctx: ContextoDoGolpe, cartao: CartaoDaFicha | null, pedido: { alvos: readonly PedidoDeAlvo[]; saltos?: readonly string[] }): string | null {
  if (pedido.saltos === undefined) return null
  const salta = cartao === null ? undefined : mecanicaDoCartao(cartao)?.segundoGolpe?.salta
  if (salta?.escolhe !== true) return 'Esta técnica não deixa escolher para quem salta'
  const daqui = baseDosSaltos(ctx, pedido.alvos)
  if (daqui === null) return pedido.saltos.length === 0 ? null : MOTIVO_DO_SALTO_FORA
  const escolha = saltosEscolhidos(daqui.de, daqui.candidatos, salta, daqui.mapa, pedido.saltos)
  return 'motivo' in escolha ? escolha.motivo : null
}

/**
 * L8 do laboratório (SAL): os saltos do 2º golpe. Do último alvo pedido, cada salto vai para o inimigo mais perto do
 * alvo de antes, a até N casas e à vista dele (`alvosDosSaltos`: a parede e a Muralha "passagem e visão" cortam), que o
 * golpe ainda não pegou, fora quem usa, os aliados dele (`ctx.aliados`) e os caídos. Cada salto é um golpe de 1 alvo,
 * com a linha e a reação do alvo novo, e leva a `fracao` da base do anterior (os multiplicadores entram em cada um, como
 * no 2º golpe de sempre). Com o "para se errar": o salto guarda de onde saltou (`salto`, que a store usa ao resolver), e o
 * alvo que já saiu resolvido e errou não deixa sair o seguinte. Sem mapa (sem `pegadaDoToken`) não há para onde saltar.
 */
function comOsSaltos(
  ctx: ContextoDoGolpe,
  lancado: GolpeLancado,
  base: Omit<GolpeDaBatalha, 'id' | 'linhaId' | 'nome' | 'alvos'>,
  parte: { fracao: number; salta: SaltoDoGolpe },
  pedidos: readonly PedidoDeAlvo[],
  ids: readonly IdsDaParte[],
  resolver: (pedidos: readonly PedidoDeAlvo[]) => AlvoDoGolpe[],
  escolhidos: readonly string[] | undefined,
): GolpeLancado {
  const ultimo = pedidos[pedidos.length - 1]
  const primeiro = lancado.golpe
  const daqui = baseDosSaltos(ctx, pedidos)
  if (ultimo === undefined || daqui === null || primeiro === null) return lancado
  // L8c: com "quem usa escolhe" e a escolha no pedido, os saltos são os escolhidos (o `podeAgir` já os conferiu; torto = nenhum).
  const escolha = parte.salta.escolhe === true && escolhidos !== undefined ? saltosEscolhidos(daqui.de, daqui.candidatos, parte.salta, daqui.mapa, escolhidos) : null
  const tokens = (escolha === null ? alvosDosSaltos(daqui.de, daqui.candidatos, parte.salta, daqui.mapa) : 'motivo' in escolha ? [] : escolha.alvos).slice(0, ids.length)
  const partes: { golpe: GolpeDaBatalha; resolvidos: readonly AlvoDoGolpe[] }[] = []
  let anterior: { golpe: GolpeDaBatalha; tokenId: string } = { golpe: primeiro, tokenId: ultimo.tokenId }
  let dano = ultimo.dano
  for (const [indice, tokenId] of tokens.entries()) {
    const daParte = ids[indice]
    // "Para se errar": o alvo de antes que já saiu resolvido (sem reação) e errou não deixa saltar.
    if (daParte === undefined || (parte.salta.paraSeErrar === true && errouOAlvo(anterior.golpe, anterior.tokenId))) break
    dano = dano === null ? null : Math.floor(dano * parte.fracao)
    const alvos = resolver([{ tokenId, dano }])
    const golpe: GolpeDaBatalha = {
      ...base,
      id: daParte.golpe,
      linhaId: daParte.linha,
      nome: `${primeiro.nome} (${indice + 1}º salto)`.slice(0, NOME_DO_GOLPE_MAX),
      alvos,
      ...(parte.salta.paraSeErrar === true ? { salto: { de: anterior.golpe.id, alvo: anterior.tokenId } } : {}),
    }
    partes.push({ golpe, resolvidos: alvos.filter((alvo) => alvo.danoFinal !== undefined) })
    anterior = { golpe, tokenId }
  }
  const [segunda, ...resto] = partes
  return segunda === undefined ? lancado : { ...lancado, segundo: segunda.golpe, resolvidosDoSegundo: segunda.resolvidos, seguintes: resto }
}

/** F2 (fatia F, Lua Incandescente): por que os marcados passam do teto da técnica que divide o dano, ou `null`. */
function motivoDoDivide(cartao: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>, alvos: number): string | null {
  const teto = mecanicaDoCartao(cartao)?.divide?.teto
  if (teto === undefined || alvos <= teto) return null
  return `${cartao.nome.trim() || 'A técnica'} acerta no máximo ${teto} alvos (o dano é dividido)`
}

/** F2 (fatia F, Lua Incandescente): a base de cada alvo dividida pelos marcados, para baixo; sem dano fica sem dano. */
function comDanoDividido(alvos: readonly PedidoDeAlvo[], teto: number): readonly PedidoDeAlvo[] {
  return alvos.map((alvo) => (alvo.dano === null ? alvo : { ...alvo, dano: dividirDano(alvo.dano, alvos.length, teto) ?? alvo.dano }))
}

/** F2 (fatia C): os ids dos cartões da ficha (todas as abas), e (fatia E) as chaves da raça e da ficha; sem ficha, nenhum. */
function cartoesDoDono(personagem: Personagem | null): ChaveDaMecanica[] {
  return personagem === null ? [] : chavesDoDono(personagem)
}

/** Rework das habilidades (D7): as técnicas "Ligar e manter" ligadas de quem age (o selo `ligada` dele) e as formas ligadas dele. */
/** A ficha do token (para as etiquetas do alvo); `null` = sem ficha ou fora da cena. */
function fichaDoToken(ctx: Pick<ContextoDoGolpe, 'personagens' | 'personagemDoToken'>, tokenId: string): Personagem | null {
  const id = ctx.personagemDoToken(tokenId)
  return id === null || id === undefined ? null : (ctx.personagens.find((personagem) => personagem.id === id) ?? null)
}

function ligadasDoGolpe(ctx: ContextoDoGolpe, fatos?: FatosDoGolpe): LigadasDoDono {
  const ligadas = ligadasDoDono(ctx.turnos.selos, ctx.carta.personagemId, ctx.personagem?.cartoesAtivos ?? [])
  return fatos === undefined ? ligadas : { ...ligadas, fatos }
}

/**
 * D10 (o Diminui atributo): o selo da peça pronto para o golpe. O "de uma vez" fixo (só os mods) vira
 * a queda de um passo só no acerto, para o golpe novo no mesmo alvo só recomeçar o prazo (decisão 12),
 * sem pôr outro selo por cima.
 */
function seloDoDiminui(selo: SeloDoGolpe): SeloDoGolpe {
  if (selo.queda !== undefined || selo.mods === undefined || selo.mods.length === 0) return selo
  const { mods, ...semMods } = selo
  return { ...semMods, queda: { passo: mods, desde: 0, vezes: 1 } }
}

/**
 * Pedido de 27/11/2026: os selos das peças de atributo do "Ao acertar" da arma e da bala (`selosDasPecasDoItem`, a
 * mesma leitura da técnica montada), cada um com o nome do seu item: os do Muda atributo e o do Diminui (como
 * `seloDoDiminui`, o golpe novo no mesmo alvo só recomeça o prazo) entram depois dos de sempre; o do dono vai em
 * `seloEmQuemUsa` quando o golpe ainda não tem um (o golpe guarda um só: o da arma vem antes do da bala).
 */
function comOsSelosDoItem(golpe: GolpeDaBatalha, fontes: readonly Pick<ArmaDaFicha | BalaDaArma, 'nome' | 'aoAcertar'>[], valorNaFicha: ((formula: string) => number | null) | undefined): void {
  const novos: SeloDoGolpe[] = []
  for (const fonte of fontes) {
    const selos = selosDasPecasDoItem(fonte.aoAcertar?.atributos ?? [], fonte.nome, valorNaFicha)
    // A leitura recusou (o editor do item mostra o motivo antes do Salvar): nenhum selo das peças deste item.
    if (typeof selos === 'string') continue
    novos.push(...selos.noAlvo, ...(selos.diminui === null ? [] : [seloDoDiminui(selos.diminui)]))
    if (selos.emQuemUsa !== null && golpe.seloEmQuemUsa === undefined) golpe.seloEmQuemUsa = selos.emQuemUsa
  }
  if (novos.length > 0) comOsSelosNovos(golpe, novos, null)
}

/**
 * Rework das habilidades (E3): os selos novos das peças no golpe, depois dos de sempre: sai o selo do
 * tipo de antes (`tira`, o nome, quando a resposta trocou o tipo) e entram os `novos`, sem nome repetido.
 * O primeiro vira `golpe.selo` e os outros `selosAMais` (a store põe cada um com o seu teste).
 */
function comOsSelosNovos(golpe: GolpeDaBatalha, novos: readonly SeloDoGolpe[], tira: string | null): void {
  const nomeDe = (selo: Pick<SeloDoGolpe, 'nome'>): string => normalizar(selo.nome).trim()
  const saiDoTipo = tira === null ? '' : normalizar(tira).trim()
  const todos = [...(golpe.selo === undefined ? [] : [golpe.selo]), ...(golpe.selosAMais ?? [])].filter((selo) => saiDoTipo === '' || nomeDe(selo) !== saiDoTipo)
  const vistos = new Set(todos.map(nomeDe))
  for (const selo of novos) {
    if (vistos.has(nomeDe(selo))) continue
    vistos.add(nomeDe(selo))
    todos.push(selo)
  }
  const [primeiro, ...outros] = todos
  if (primeiro === undefined) delete golpe.selo
  else golpe.selo = primeiro
  if (outros.length > 0) golpe.selosAMais = outros
  else delete golpe.selosAMais
}


/**
 * F2 (fatia C): o que o golpe cobra: o custo da técnica e o SP de todo golpe
 * (Electro). Os dois em SP viram UM custo (o ajuste é "fica com X": dois
 * ajustes no mesmo recurso, o segundo apagaria o primeiro).
 */
function custosDoGolpe(daTecnica: LeituraDoCusto | null, extraEmSp: number): LeituraDoCusto[] {
  const extra: LeituraDoCusto = { tipo: 'valor', recurso: 'sp', valor: extraEmSp, porTurno: false }
  if (daTecnica === null) return extraEmSp > 0 ? [extra] : []
  if (extraEmSp <= 0) return [daTecnica]
  if (daTecnica.tipo === 'valor' && daTecnica.recurso === 'sp') return [{ ...daTecnica, valor: daTecnica.valor + extraEmSp }]
  return [daTecnica, extra]
}

/**
 * F2 (fatia D, Revigorar: "nele ou num aliado"): a técnica que limpa só vale
 * em quem usa ou nos aliados dele na luta (`aliadoDeQuemAge`, U3). Ficha
 * sem personagem ou do outro lado recusa com o motivo.
 */
function motivoDaLimpeza(ctx: ContextoDoGolpe, cartao: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>, alvos: readonly PedidoDeAlvo[]): string | null {
  const limpeza = limpezaDe(cartao)
  // L4 (EMQ): a montada que cura ou tira condições também no inimigo pega o lado de cada efeito (a store filtra alvo a alvo).
  if (limpeza === null || limpeza.ladoDaCura !== undefined || limpeza.ladoDoTira !== undefined) return null
  const deQuemUsa = ctx.carta.personagemId
  // Conserto de 09/11: o mestre com o NPC cura quem ele mirar (`mestreComNpc`).
  const juiz = mestreComNpc(ctx)
  const vale = (id: string | null | undefined): boolean => typeof id === 'string' && (juiz || id === deQuemUsa || aliadoDeQuemAge(ctx, id))
  const fora = alvos.find((alvo) => !vale(ctx.personagemDoToken(alvo.tokenId)))
  return fora === undefined ? null : motivoDeForaDaAjuda(ctx, cartao.nome.trim() || 'A técnica', fora.tokenId)
}

/**
 * U3 (plano de 10/11): o personagem é aliado de quem age, para TODA técnica
 * (a montada, a de texto e a à mão): o lado na luta (`ctx.aliados`). Antes só
 * a montada lia o lado; a Revigorar e a Medicina da ficha de jogador não
 * valiam no NPC aliado, e a recusa dizia "outro lado".
 */
function aliadoDeQuemAge(ctx: ContextoDoGolpe, personagemId: string): boolean {
  return ctx.aliados?.has(personagemId) ?? false
}

/**
 * F2 (fatia D, Explosão): a técnica de dano "% da vida do alvo" (`precisaAlvo`)
 * tem o dano calculado AQUI, com a vida atual de cada alvo: o jogador não vê
 * a vida de ninguém, só o dano no registro. Alvo sem ficha com vida: vale o
 * número que veio da mira. As outras técnicas: os alvos como vieram.
 */
function comDanoPelaVida(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, respostas: RespostasDoPedido | undefined, alvos: readonly PedidoDeAlvo[]): readonly PedidoDeAlvo[] {
  if (danoDaTecnica(cartao, formula, respostas).tipo !== 'precisaAlvo') return alvos
  return alvos.map((alvo) => {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    const dele = typeof personagemId === 'string' ? ctx.personagens.find((candidato) => candidato.id === personagemId) : undefined
    // L4 (FOR): a vida, o SP e o Escudo do alvo de agora ("Vida que falta do alvo").
    const vida = dele === undefined ? null : alvoDaFormula(dele, formula.sistema)
    const lido = vida === null ? null : danoDaTecnicaComAVida(cartao, formula, vida, respostas)
    return lido?.tipo === 'valor' ? { ...alvo, dano: lido.valor } : alvo
  })
}

/**
 * F2 (fatia C): por que as respostas do golpe não valem (as da técnica e as
 * de todo golpe do dono), ou o SP que o extra cobra não cabe; `null` = valem.
 * Sem respostas, nada a conferir (a técnica segue como antes). O SP do extra
 * é conferido SOMADO ao custo da técnica (`custoDaTecnica`; `null` = Atacar),
 * como a cobrança junta os dois (`custosDoGolpe`): Electro (10) na Luz do Sol
 * (25) com 30 de SP recusa, em vez de passar e cobrar só os 30.
 */
function motivoDasRespostasDoPedido(ctx: ContextoDoGolpe, cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined, custoDaTecnica: LeituraDoCusto | null): string | null {
  if (respostas === undefined) return null
  const cartoes = cartoesDoDono(ctx.personagem)
  // Rework das habilidades (D7): o "Imbuir?" da técnica ligada do dono também é conferido (e o SP do elemento entra na conta).
  const ligadas = ligadasDoGolpe(ctx)
  // L4 (ACU): as respostas às perguntas das subidas do acumulador ("acu.") são da ficha, não da técnica.
  const motivo = motivoDasRespostasDoGolpe(cartao, cartoes, respostas, ligadas) ?? motivoDasRespostasDasSubidas(ctx.personagem, respostas)
  if (motivo !== null || ctx.personagem === null || ctx.sistema === null) return motivo
  // L10 (PCU): o HP da resposta da Pergunta, somado ao da técnica, não pode derrubar quem usa (a mira a apaga).
  const daPergunta = custoDaPergunta(cartao, respostas)
  if (daPergunta.hp > 0) {
    const vida = recursoDeVida(ctx.sistema)
    const hpDaTecnica = (cartao === null ? null : mecanicaDoCartao(cartao))?.custoEmHp ?? 0
    const naoPaga = vida === null ? null : motivoDoPrecoDaResposta({ recurso: 'hp', valor: daPergunta.hp }, { sp: null, hp: numeroDaFicha(ctx.personagem.recursos, vida.id) }, 0, hpDaTecnica)
    if (naoPaga !== null) return naoPaga
  }
  // D10: o SP do "Sim" do "Marcar?" soma no do extra. L10 (PCU): e o das respostas da Pergunta.
  const custoEmSp = extraDeTodoGolpe(cartoes, respostas, ligadas).custoEmSp + custoDaMarca(cartao, respostas) + daPergunta.sp
  const sp = custoEmSp > 0 ? recursoDoCusto(ctx.sistema, 'sp') : null
  if (sp === null) return null
  const custa = custosDoGolpe(custoDaTecnica, custoEmSp).reduce((soma, parte) => (parte.tipo === 'valor' && parte.recurso === 'sp' ? soma + parte.valor : soma), 0)
  const tem = numeroDaFicha(ctx.personagem.recursos, sp.id)
  return tem < custa ? `SP insuficiente: custa ${custa}, você tem ${tem}` : null
}

/** F2 (fatia C, o Atacar da Aira com a Bênção; o Electro): a soma no dano de cada alvo (o dano em branco segue em branco). */
function comSomaNoDano(alvos: readonly PedidoDeAlvo[], soma: number): readonly PedidoDeAlvo[] {
  return soma <= 0 ? alvos : alvos.map((alvo) => (alvo.dano === null ? alvo : { ...alvo, dano: Math.min(DANO_MAX, alvo.dano + soma) }))
}

/** L4 (EMQ): o dano só nos alvos do lado pedido; quem usa conta como aliado. O outro lado fica sem dano (só os efeitos dele). */
function danoSoNoLado(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[], lado: LadoDoEfeito): PedidoDeAlvo[] {
  return alvos.map((alvo) => {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    const aliado = typeof personagemId === 'string' && (personagemId === ctx.carta.personagemId || aliadoDeQuemAge(ctx, personagemId))
    return ladoVale(lado, aliado) ? alvo : { ...alvo, dano: null }
  })
}

/** F2 (fatia C, A Luz do Sol): os aliados marcados de quem age ficam sem dano (só recebem o selo). */
function semDanoNosAliados(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[]): PedidoDeAlvo[] {
  const aliados = ctx.aliados ?? new Set<string>()
  return alvos.map((alvo) => {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    return typeof personagemId === 'string' && aliados.has(personagemId) ? { ...alvo, dano: null } : alvo
  })
}

/** F2 (fatia C): uma fórmula ("Espírito * 0,2") lida na ficha de quem usa, sem arma, sem alvo e sem os selos; `null` = sem número. */
function valorNaFichaDe(personagem: Personagem, sistema: SistemaDeRpg): (formula: string) => number | null {
  return (formula) => {
    const lido = lerDano(formula, { personagem, sistema, arma: null, vidaDoAlvo: null })
    return lido.tipo === 'valor' ? lido.valor : null
  }
}

/** F2 (fatia B): o HP que a técnica custa sempre (Sai Dai Rin: 200), pelo mesmo ajuste do custo. Sem mecânica: nada. */
function ajustesDoHpQueCusta(personagem: Personagem, sistema: SistemaDeRpg, mecanica: MecanicaAMao | null, daPergunta = 0): Ajuste[] {
  // L10 (PCU): o HP da resposta da Pergunta soma no da técnica num ajuste só (dois ajustes do mesmo recurso, o 2º apagaria o 1º).
  const valor = (mecanica?.custoEmHp ?? 0) + daPergunta
  return valor <= 0 ? [] : ajustesDoCusto(personagem, sistema, { tipo: 'valor', recurso: 'hp', valor, porTurno: false })
}

/** A bala como o golpe a guarda: o efeito cortado para caber no registro, e só quando há. */
function balaDoGolpe(bala: BalaDaArma): BalaDoGolpe {
  const efeito = bala.efeito.length <= EFEITO_DA_BALA_NO_REGISTRO_MAX ? bala.efeito : `${bala.efeito.slice(0, EFEITO_DA_BALA_NO_REGISTRO_MAX - 1).trimEnd()}…`
  return efeito.length === 0 ? { id: bala.id, nome: bala.nome } : { id: bala.id, nome: bala.nome, efeito }
}

/** Construtor C1: na peça, a natureza escrita vence a do Tipo. */
function seloDaPecaNoGolpe(selo: SeloDoGolpe, tecnica: TecnicaPedida): SeloDoGolpe {
  return selo.natureza === undefined ? seloDaTecnicaNoGolpe(selo, tecnica) : { ...seloDaTecnicaNoGolpe(selo, tecnica), natureza: selo.natureza }
}

/** Tipos de habilidade F2: o selo da técnica leva a natureza do Tipo (Buff, Debuff) e o cartaoId, tirados aqui e nunca do fio. */
function seloDaTecnicaNoGolpe(selo: SeloPedido, tecnica: TecnicaPedida): SeloDoGolpe {
  const natureza = naturezaDoTipo(tecnica.tipo)
  return natureza === undefined ? { ...selo, cartaoId: tecnica.cartao.id } : { ...selo, natureza, cartaoId: tecnica.cartao.id }
}

function comAlvo(golpe: GolpeDaBatalha, tokenId: string, mudar: (alvo: AlvoDoGolpe) => AlvoDoGolpe | null): GolpeDaBatalha {
  const indice = golpe.alvos.findIndex((alvo) => alvo.tokenId === tokenId)
  const alvo = golpe.alvos[indice]
  if (alvo === undefined) return golpe
  const novo = mudar(alvo)
  if (novo === null) return golpe
  const alvos = [...golpe.alvos]
  alvos[indice] = novo
  return { ...golpe, alvos }
}

/**
 * A rolagem (ou rerolagem) do alvo. Alvo resolvido ou que não reage: o MESMO
 * golpe. `d20DaEsquiva` (F2, revisão da fatia E: o alvo Marcado) = o dado que
 * vale para Esquivar e Contra-atacar.
 */
export function rolarReacao(golpe: GolpeDaBatalha, tokenId: string, modificador: number, d20: number, vantagem?: VantagemNaRolagem, d20DaEsquiva?: number, critico?: CriticoDoSelo | null): GolpeDaBatalha {
  return comAlvo(golpe, tokenId, (alvo) => {
    if (alvo.danoFinal !== undefined || !alvo.podeReagir) return null
    const rolagem: RolagemDaReacao = { d20, modificador, total: d20 + modificador, vezes: (alvo.rolagem?.vezes ?? 0) + 1 }
    if (vantagem !== undefined) rolagem.vantagem = vantagem
    if (d20DaEsquiva !== undefined) rolagem.d20DaEsquiva = d20DaEsquiva
    // L10 (CRI): a faixa e o multiplicador do crítico desta reação (`criticoDaReacao`) ficam na rolagem.
    if (critico?.critaAte !== undefined) rolagem.critaAte = critico.critaAte
    if (critico?.critico !== undefined) rolagem.critico = critico.critico
    return { ...alvo, rolagem }
  })
}

/**
 * O alvo resolvido com a saída: o dano final (contra-ataque = 0, Q6). Quem
 * confere se a saída foi liberada pelo dado é a store (`saidasPossiveis`).
 * Já resolvido: o MESMO golpe.
 */
export function resolverAlvo(golpe: GolpeDaBatalha, tokenId: string, saida: SaidaDaReacao): GolpeDaBatalha {
  return comAlvo(golpe, tokenId, (alvo) => {
    if (alvo.danoFinal !== undefined) return null
    return { ...alvo, saida, danoFinal: alvo.dano === null ? 0 : danoFinal(alvo.dano, saida, alvo.rolagem?.critico) }
  })
}

/**
 * R3 (lote de 01/11): o alvo passa sem tomar dano, rolado ou não. Saída
 * "esquiva" com `danoFinal` 0, para nada adiante (selo, marca, contra) ler um
 * acerto. Já resolvido: o MESMO golpe. A marca `semDanoNaMesa` tira o
 * "Esquivar" e o "Ao esquivar": a mesa decidiu, o alvo não esquivou (08/12/2026).
 */
export function passarSemDano(golpe: GolpeDaBatalha, tokenId: string): GolpeDaBatalha {
  return comAlvo(golpe, tokenId, (alvo) => (alvo.danoFinal !== undefined ? null : { ...alvo, saida: 'esquiva', danoFinal: 0, semDano: true, semDanoNaMesa: true }))
}

/** O golpe ainda tem alvo esperando? */
export function golpePendente(golpe: GolpeDaBatalha): boolean {
  return golpe.alvos.some((alvo) => alvo.danoFinal === undefined)
}

/** A proporção da vida (0 a 1); sem vida conhecida, 1 (no fim da fila). */
function proporcaoDaVida(personagem: Personagem, sistema: SistemaDeRpg | null): number {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  return vida === null ? 1 : vida.atual / vida.maximo
}

/**
 * O alvo da sugestão: combatente de OUTRA equipe (NPC sem equipe: os de tipo jogador), de pé, com a menor proporção de vida.
 * L6 do laboratório (PRO): o NPC provocado ("Só mira quem pôs") sugere quem o provocou, se ele está de pé na ordem.
 */
function alvoSugerido(npc: Personagem, cena: BatalhaEmTurnos, ctx: ContextoDaMesa): string | null {
  const daCarta = cena.turnos.cartas.find((carta) => carta.personagemId === npc.id && carta.bando === undefined)
  const provocacao = daCarta === undefined ? null : provocacaoDe(cena.turnos.selos, daCarta.tokenId)
  const provocador = provocacao === null ? undefined : cena.turnos.cartas.find((carta) => carta.personagemId === provocacao.personagemId && carta.bando === undefined && !ctx.caidos.has(carta.tokenId))
  if (provocador !== undefined) return provocador.tokenId
  const porId = new Map(ctx.personagens.map((personagem) => [personagem.id, personagem]))
  // L6 (LAD) e L6c: o lado de cada um é o de agora, pela regra única do host (`ladoNaBatalha`): o encantado mira os inimigos de
  // quem o encantou, e os outros miram o encantado pelo lado em que ele luta agora (o Brakka mira a Rosa encantada pela Yume).
  const lados = { equipes: ctx.equipes, personagens: ctx.personagens, invocados: quemLutaPeloDono(cena.turnos) }
  const meuLado = ladoNaBatalha(npc.id, lados)
  let melhor: { tokenId: string; proporcao: number } | null = null
  for (const carta of cena.turnos.cartas) {
    if (carta.personagemId === null || carta.personagemId === npc.id || ctx.caidos.has(carta.tokenId)) continue
    const outro = porId.get(carta.personagemId)
    if (outro === undefined) continue
    const inimigo = meuLado === null || ladoNaBatalha(outro.id, lados) !== meuLado
    if (!inimigo) continue
    const proporcao = proporcaoDaVida(outro, ctx.sistema)
    if (melhor === null || proporcao < melhor.proporcao) melhor = { tokenId: carta.tokenId, proporcao }
  }
  return melhor?.tokenId ?? null
}

/**
 * A técnica, a arma e o alvo que o painel do NPC já marca (decisão 17): a
 * técnica DISPONÍVEL de maior dano calculável que ele paga (nenhuma
 * calculável: a primeira disponível; nenhuma: Atacar com a primeira arma).
 * Ex.: Vera (SP 80) com Névoa (custo 50, dano 300) e Prisão (custo 120,
 * dano 450) = Névoa; alvos Lia 240/450 e Bruno 900/1200 = Lia.
 */
export function sugestaoParaNpc(npc: Personagem, cena: BatalhaEmTurnos, ctx: ContextoDaMesa): SugestaoDoNpc {
  const alvoTokenId = alvoSugerido(npc, cena, ctx)
  const { sistema } = ctx
  const combate = cena.turnos.combate?.[npc.id]
  const armas = armasDe(npc)
  // Construtor C8: a arma padrão, como o painel do mestre (sem marca, a primeira, como antes).
  const arma = armaPadraoEntre(armas)
  const armaId = arma?.id ?? null
  if (sistema === null) return { cartaoId: null, armaId, alvoTokenId }
  const daVez = cartaDaVez(cena.turnos)
  const acoes = daVez !== null && daVez.personagemId === npc.id ? acoesDaCarta({ turnos: cena.turnos, carta: daVez, personagem: npc, sistema, regras: cena.regras }) : null
  // Tipos de habilidade F2: os selos do NPC da vez entram no dano de cada técnica (a mesma conta do painel).
  const bonus = daVez !== null && daVez.personagemId === npc.id ? bonusDaBatalha(cena.turnos.selos, daVez.tokenId) : undefined
  const disponiveis = tecnicasNoMenu(npc, sistema, combate, acoes, arma, bonus).filter((tecnica) => tecnica.motivo === null && tecnica.custo.tipo !== 'pergunta')
  let escolhida: { cartaoId: string; dano: number } | null = null
  for (const tecnica of disponiveis) {
    if (tecnica.dano.tipo !== 'valor') continue
    if (escolhida === null || tecnica.dano.valor > escolhida.dano) escolhida = { cartaoId: tecnica.cartao.id, dano: tecnica.dano.valor }
  }
  const cartaoId = escolhida?.cartaoId ?? disponiveis[0]?.cartao.id ?? null
  return { cartaoId, armaId, alvoTokenId }
}

/** Q2: o dano do Atacar com a arma (e a bala) escolhida, para a tela já preencher (editável). `null` = a ficha não diz. */
export function danoSugeridoDoAtaque(personagem: Personagem, sistema: SistemaDeRpg, arma: CartaoDaFicha | null, bala?: BalaDaArma | null): number | null {
  const lido = danoDoAtaque({ personagem, sistema, arma, vidaDoAlvo: null }, bala)
  return lido.tipo === 'valor' ? lido.valor : null
}

// ───────────────────────────────────────────────────────────────────────────
// Texto do registro (seção 3.6): nunca HP, SP nem custo
// ───────────────────────────────────────────────────────────────────────────

function comSinal(numero: number): string {
  return numero < 0 ? String(numero) : `+${numero}`
}

/** "d20 7+2 = 9"; S4, com 2 d20: "d20 15 (vantagem: 15 e 7)+2 = 17". */
export function textoDaRolagem(d20: number, modificador: number, total: number, vantagem?: VantagemNaRolagem): string {
  const dados = vantagem === undefined ? '' : ` (${vantagem.modo}: ${d20} e ${vantagem.outro})`
  return `d20 ${d20}${dados}${comSinal(modificador)} = ${total}`
}

/** O texto da rolagem guardada no alvo; F2 (revisão da fatia E), o Marcado: "d20 13+2 = 15 · esquiva com desvantagem: 4+2 = 6". */
function textoDaRolagemDoAlvo(rolagem: RolagemDaReacao): string {
  const texto = textoDaRolagem(rolagem.d20, rolagem.modificador, rolagem.total, rolagem.vantagem)
  const esquiva = rolagem.d20DaEsquiva
  return esquiva === undefined ? texto : `${texto} · esquiva com desvantagem: ${esquiva}${comSinal(rolagem.modificador)} = ${esquiva + rolagem.modificador}`
}

/** Golpe sem dano (Buff, Debuff de suporte): o que aconteceu, sem o "recebeu 0". */
const SAIDA_SEM_DANO: Readonly<Record<SaidaDaReacao, string>> = {
  critico: 'crítico',
  cheio: 'acertou',
  metade: 'defendeu, mas acertou',
  esquiva: 'esquivou',
  contra: 'contra-atacou',
  naoReagiu: 'não reagiu',
  passou: 'passou',
  semReacao: 'sem reação',
}

/** `dano` null = golpe sem dano. */
function textoDaSaida(saida: SaidaDaReacao, dano: number | null): string {
  if (dano === null) return SAIDA_SEM_DANO[saida]
  switch (saida) {
    case 'critico':
      return `crítico, recebeu ${dano}`
    case 'cheio':
      return `recebeu ${dano}`
    case 'metade':
      return `defendeu, recebeu ${dano}`
    case 'esquiva':
      return 'esquivou'
    case 'contra':
      return 'contra-atacou'
    case 'naoReagiu':
      return `não reagiu, recebeu ${dano}`
    case 'passou':
      return `passou (tomou ${dano})`
    case 'semReacao':
      return `${dano} sem reação`
  }
}

/** "com Passo de Valsa", "com Passo de Valsa (à mão)": a técnica da reação, quando houve. */
function comATecnica(alvo: AlvoDoGolpe): string {
  if (alvo.tecnica === undefined) return ''
  return ` com ${alvo.tecnica.nome}${alvo.tecnica.aMao === true ? ' (à mão)' : ''}`
}

/**
 * O que aconteceu com um alvo: esperando, rolou, resolveu. Com técnica de
 * reação: "esquivou com Passo de Valsa"; rolando com ela, "d20 12+3 = 15 com
 * Giro da Lança".
 */
function textoDoAlvo(alvo: AlvoDoGolpe): string {
  const pedacos: string[] = []
  if (alvo.rolagem !== undefined) pedacos.push(`${textoDaRolagemDoAlvo(alvo.rolagem)}${comATecnica(alvo)}`)
  if (alvo.semDano === true) pedacos.push('passou sem dano')
  else if (alvo.saida !== undefined && alvo.danoFinal !== undefined) pedacos.push(`${textoDaSaida(alvo.saida, alvo.dano === null ? null : alvo.danoFinal)}${alvo.marcado === true ? ` (marca ×${alvo.marcaVezes ?? MULTIPLICADOR_DA_MARCA})` : ''}${alvo.reducao === undefined ? '' : ` (${alvo.reducaoDe ?? 'forma'} ${alvo.reducao < 0 ? `+${-alvo.reducao}` : `−${alvo.reducao}`}%)`}${alvo.rolagem === undefined ? comATecnica(alvo) : ''}`)
  else if (alvo.rolagem === undefined) pedacos.push('esperando reação')
  if (alvo.disputa !== undefined) pedacos.push(alvo.disputa)
  if (alvo.nota !== undefined) pedacos.push(alvo.nota)
  return pedacos.join(' · ')
}

/**
 * A linha da reação com técnica (tipos de habilidade F1): "Vincent reage com
 * Passo de Valsa: esquivou"; trocada na hora, "(à mão)"; rolando com ela,
 * "Vincent reage com Giro da Lança: d20 12+3 = 15". Nunca custo nem SP.
 */
export function textoDaReacaoComTecnica(alvo: AlvoDoGolpe, nomeDoToken: (tokenId: string) => string): string {
  const tecnica = alvo.tecnica
  const comeco = `${nomeDoToken(alvo.tokenId)} reage com ${tecnica?.nome ?? 'técnica'}${tecnica?.aMao === true ? ' (à mão)' : ''}`
  if (alvo.rolagem !== undefined) return `${comeco}: ${textoDaRolagemDoAlvo(alvo.rolagem)}`
  if (alvo.saida !== undefined && alvo.danoFinal !== undefined) return `${comeco}: ${textoDaSaida(alvo.saida, alvo.dano === null ? null : alvo.danoFinal)}`
  return comeco
}

/** Tipos de habilidade F4: "Medicina (Cirugia)", "CAÇA AS BRUXAS! (evoluída)"; sem escolha nem evolução, só o nome. */
function nomeComEscolha(golpe: GolpeDaBatalha): string {
  const marcas = [golpe.evoluida === true ? 'evoluída' : null, golpe.variante ?? null].filter((marca): marca is string => marca !== null)
  return marcas.length === 0 ? golpe.nome : `${golpe.nome} (${marcas.join(', ')})`
}

/** "perfurante" (tudo direto no HP), "perfurante 30%" (parcial) ou nada. */
function marcaDoPerfurante(golpe: GolpeDaBatalha): string | null {
  const porcentagem = porcentagemQuePerfura(golpe.perfurante, golpe.perfuracao)
  if (porcentagem === 0) return null
  return porcentagem < PERFURACAO_MAX ? `perfurante ${porcentagem}%` : 'perfurante'
}

/**
 * A linha do golpe, refeita a cada alvo resolvido:
 * "Lia usa Rajada de Penas em Ilo: 260 · d20 7+2 = 9 · recebeu 260";
 * "Lia usa Rajada em Ilo e Teo: Ilo d20 15+0 = 15 · esquivou · Teo esperando reação";
 * com bala: "Lia atira com Rosa Fúnebre (Bala de Prata) em Ilo: 195 · recebeu 195 · efeito: sangra".
 */
/** `depois` = o que a linha diz a mais (quem saiu do mapa); o gasto do item vem depois dele, no fim (`linhaComOGasto`). */
export function textoDoGolpe(golpe: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string, depois = ''): string {
  const linha = textoDoGolpeSemBala(golpe, nomeDoToken)
  const efeito = golpe.bala?.efeito
  // REQUISITOS C: "gastou Polaridade 2", "(declarou: ...)", "(o mestre forçou: ...)".
  const nota = golpe.notaDosRequisitos === undefined ? '' : ` ${golpe.notaDosRequisitos}`
  const corpo = `${efeito === undefined ? linha : `${linha} · efeito: ${efeito}`}${nota}${depois}`
  return golpe.sobraDoItem === undefined ? corpo : linhaComOGasto(corpo, textoDaSobra(golpe.sobraDoItem))
}

function textoDoGolpeSemBala(golpe: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string): string {
  const marcas = [
    golpe.surpresa ? 'Surpresa' : null,
    golpe.overload ? 'Overload' : null,
    marcaDoPerfurante(golpe),
    golpe.contraDe !== undefined ? 'contra-ataque' : null,
    // Fase C do alcance: o mestre lê depois que o golpe saiu confirmado fora das casas acesas.
    golpe.foraDoAlcance === true ? 'fora do alcance' : null,
  ].filter((marca): marca is string => marca !== null)
  const nomes = golpe.alvos.map((alvo) => nomeDoToken(alvo.tokenId))
  const emQuem = nomes.length === 0 ? '' : ` em ${nomes.length === 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1] ?? ''}`}`
  const acao = golpe.bala === undefined ? `usa ${nomeComEscolha(golpe)}` : `atira com ${golpe.nome} (${golpe.bala.nome})`
  const comeco = `${nomeDoToken(golpe.atacanteTokenId)} ${acao}${emQuem}${marcas.length > 0 ? ` (${marcas.join(', ')})` : ''}`
  const [unico] = golpe.alvos
  if (golpe.alvos.length === 1 && unico !== undefined) {
    const detalhe = textoDoAlvo(unico)
    // "sem reação" já diz o número; nos outros o dano que chega vem antes.
    return unico.dano === null || unico.saida === 'semReacao' ? `${comeco}: ${detalhe}` : `${comeco}: ${unico.dano} · ${detalhe}`
  }
  if (golpe.alvos.length === 0) return comeco
  return `${comeco}: ${golpe.alvos.map((alvo) => `${nomeDoToken(alvo.tokenId)} ${textoDoAlvo(alvo)}`).join(' · ')}`
}
