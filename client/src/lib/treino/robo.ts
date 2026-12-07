import { valorDoRank } from '../ajusteDaFicha'
import { acoesDaCarta, danoSugeridoDoAtaque, sugestaoParaNpc, type SugestaoDoNpc } from '../batalha/golpe'
import { acaoDoConcentrar, motivoDoAtacar, motivoDoConcentrar, tecnicasNoMenu, type AcoesDaVez, type TecnicaNoMenu } from '../batalha/acoes'
import {
  chaveDaVez,
  DANO_MAX,
  type AcaoDaForma,
  type AcaoDaTecnica,
  type BonusDaBatalha,
  type CombateDoPersonagem,
  type DecisaoDaForma,
  type LembreteDaPassiva,
  type PedidoDeAcao,
  type PedidoDeAlvo,
  type PedidoDeMarca,
  type PedidoDePassiva,
  type PedidoDeReacao,
  type SeloDoGolpe,
  type SeloPedido,
} from '../batalha/combate'
import { comportamentoDoSelo, danoPorVezDoSelo, motivoDoNaoAlvo, motivoDoProvocado, provocacaoDe, regrasDoSelo } from '../batalha/condicoes'
import { ladoNaLutaDaVaga } from './fimDaLuta'
import { CAMPO_DO_DANO, formulaUsaBala, lerDano, normalizar, type ContextoDaFormula } from '../batalha/formula'
import { armasDe, balaDaArma, motivoDaArmaNaMao, motivoSemMunicao, type ArmaDaFicha, type BalaDaArma } from '../batalha/leituraDaFicha'
import { danoDaTecnica, danoDaTecnicaComAVida } from '../batalha/leituraDaTecnica'
import { lerMarca, type ComoMarca } from '../batalha/marca'
import { cartaoPorId, formaDecididaPeloMestre } from '../batalha/mecanica/formaDoMestre'
import { cartaoMontado, extrasNoAlvo, formulaDoDanoDasPecas, multiplicadoresDasPecas, pecasDoCartao, seloDaPeca, seloDasPecas } from '../batalha/mecanica/leitura'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { balasParaAResposta, formulaDaCura, limpezaDe, mecanicaDoCartao, mudancaDasRespostas, perguntasComAsFormas, perguntasComOPreco, perguntasDoCartao, respostasDeMaisDano, respostasPadrao, seloDaMecanica, somaDasRespostas, type LimpezaAMao, type QueQuemUsaTem } from '../batalha/mecanicasAMao'
import { blocoDoCartao } from '../batalha/requisitos/partes'
import { chaveDaResposta, ehNaoLido, ehUmDestes, type PecaDoGrupo, type QuantoPagaDeVida, type Referencia, type Requisito } from '../batalha/requisitos/modelo'
import { acumuladoresDoPersonagem, bonusDoGasto, nivelDoAcumulador, type GastoDoAcumulador } from '../batalha/acumuladorNaBatalha'
import { seloNegativo, selosQueALimpezaTira } from '../batalha/debuffs'
import { passivasDe, passivasLigadas, type PassivaNaTira } from '../batalha/passivas'
import type { VezEsperada } from '../batalha/ponte'
import { ehLembreteDaPreparacao } from '../batalha/preparacao'
import { ehLembreteDaSaida } from '../batalha/condicoesNaVez'
import type { RegrasDaBatalha } from '../batalha/regrasDoCampo'
import { bonusDaBatalha, bonusDaReacao, seloPedidoValido, selosDoToken } from '../batalha/selos'
import { seloSugeridoDaTecnica } from '../batalha/tiposDaHabilidade'
import { controleDaForma, formasNoMenu, motivoDaFormaTravada, type FormaNoMenu } from '../batalha/transformacao'
import { alvoDoDescontrolado as alvoDoDescontroladoNaBatalha } from '../batalha/descontrole'
import { ehLembreteDoCustoDaForma, formasComCustoPorTurno } from '../batalha/custoPorTurno'
import { cartaDaVez, tokensCaidos, type CartaDaOrdem, type TurnosDaCena } from '../batalha/turnos'
import { reacaoDoRobo, reacaoDosInvocados } from '../arena/reacaoDoBoneco'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { pedidoComACondicao } from '../condicoes/seloResultante'
import type { CondicaoPropria } from '../../types/map'
import type { TipoDoGolpe } from '../condicoes/modelo'
import { recursoDeVida, recursoDoCusto, vidaDoPersonagem, type VidaDaFicha } from '../vidaDaFicha'
import { PULOS_DO_ROBO, type PuloDoRobo } from './coberturaDoRobo'
import { comOBonusDasPassivas } from '../batalha/passivaEnquanto'
import { contextoDosRequisitos, nomesDosSelos, retratoDoDono } from '../batalha/requisitos/montar'
import { soSeVale } from '../batalha/requisitos/soSe'
import { motivoDosRequisitosNoMenu } from '../batalha/requisitos/portao'
import { equipesDasVagas, type VagaDaLuta } from './mesaEmMemoria'
import { OPCOES_DE_HOJE, type OpcoesDoRobo } from './opcoesDoRobo'
import { escolhasDoRobo, reacaoQueORoboUsa, type QuemReage } from './roboDaReacao'
import type { RespostasDoPedido } from '../batalha/perguntaNaHora'
import { comOCustoDePartida, itensDoRobo, melhorBala, melhorBalaPor, pedidoDoItem, respostaDoImbuir, temReviver, type ItemDoRobo, type TecnicaDoRobo } from './roboDosItens'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge } from '../batalha/alcance/doGolpe'
import type { GrupoDoAlcance } from '../batalha/alcance/condicoes'
import type { FormaDoAlcance } from '../batalha/alcance/forma'
import { casasDaFormaDeQuemUsa, conjuntoDasCasas, type CandidatoNaForma, type MapaDoAlcance } from '../batalha/alcance/quemEntra'
import type { CartaoComAlcance } from '../batalha/alcanceDoCartao'
import { distanciaEntreFichas, pegadaDaCasa, type Casa, type PegadaNaGrade } from '../batalha/area'
import type { ParedeDoPasso } from '../batalha/blocos'
import { motivoDoBloqueio } from '../batalha/condicoes'
import { idDoCartaoDoItem } from '../batalha/itemNaBatalha'
import { alcancaOAlvo, caminhoDoAndar, CASAS_SEM_LIMITE, destinoDoAndar, formaDeArea, melhorColocacao, type AliadoNaArea, type OndeDaArea } from './movimentoDoRobo'
import { alvoDoAbate, danoEsperado, escudoDeAgora, quantoFaltaParaCair, tiposDoGolpeDoRobo } from './roboEsperto'
import { casaDaArmadilha, chegadaDoPuxao, chegaLongeDosInimigos, jeitoDoTerreno, ladoDaMuralha, pontoDaMuralha, quemResgatar, quemTrocar, rendeDosSaltos, saltosQueRendem, valorDosSaltos, type FichaNoTerreno, type JeitoDoTerreno, type RendeDoSalto } from './roboDoTerreno'

/**
 * O ROBÔ DO TREINO (LOBBY v2, fatia T3 de
 * docs/planos/lobby-jogadores-2026-11-05.md §8.2; refeito na raia R2 de
 * docs/planos/unificacao-do-combate-2026-11-10.md: "o robô usa cura, buff,
 * passiva, concentrar e forma, com alvo aliado"). A próxima jogada de quem
 * está esperando na luta:
 *  - REAÇÃO primeiro: golpe esperando uma vaga = a defesa do boneco da arena
 *    (`reacaoDoBoneco` no modo "d20"): rola com o bônus de reação dos selos e
 *    escolhe a melhor saída que o dado liberou (esquiva > metade > cheio,
 *    nunca o contra-ataque). A vaga marcada `reage: 'parado'` (o Judge com
 *    "Fica parado", fatia J) não reage: o golpe entra cheio, sem d20. B6: com
 *    a opção `reacoes`, a técnica de reação antes do d20, e com `contraAtaque`,
 *    o contra-ataque no 20 (`roboDaReacao.ts`); o guardado vira golpe com
 *    `contraDe` (`contraDoRobo`), que quem executa tenta antes da vez;
 *  - depois a VEZ: a lista do que tentar, em ordem. Quem executa tenta um por
 *    um; a regra da batalha recusa o que não vale, e se nada passar ele passa
 *    a vez.
 *
 * A ORDEM DA VEZ (`golpesDoRobo`):
 *  1. CURA: alguém do lado dele (ele inclusive) abaixo de 60% da vida e uma
 *     técnica que cura (`limpezaDe`: a Bolha, o Revigorar, a Medicina): cura
 *     o mais ferido. A cura que custa o golpe da vez (Ação Simples ou
 *     Completa) sai nas rodadas ímpares, ou em qualquer uma com o ferido
 *     abaixo de 30%, e só se devolve pelo menos 5% da vida máxima dele (a
 *     cura pequena e sem limite não toma o lugar do golpe para sempre);
 *  2. FORMA: a transformação desligada que ele pode ativar, com a ação da
 *     ficha. Ficam de fora a que troca outra forma ligada do mesmo grupo e a
 *     que o mestre decide os números (no site não há mestre para decidir);
 *  3. AJUDA: a técnica de Tipo Buff (nele; a montada "nos aliados", nele e
 *     depois nos colegas) e a de Tipo Debuff sem dano (no inimigo mais
 *     ferido), em quem ainda não tem o selo dela. Sem selo que ele consiga
 *     conferir, só abre a luta com ela (rodada 1, antes de tudo). A de selo
 *     só de rótulo (sem número nem regra) fica de fora enquanto há golpe;
 *  4. CONCENTRAR antes do golpe quando sai de graça (a 3ª carga) ou quando a
 *     técnica mais forte está em recarga e dá pelo menos o dobro do melhor
 *     golpe de agora (ele carrega enquanto espera);
 *  5. GOLPE: todos os que ele pode pagar agora, do mais forte ao mais fraco,
 *     no alvo que o app sugere para o NPC (`sugestaoParaNpc`, a mesma escolha
 *     do painel do mestre: o inimigo de pé mais ferido). No empate de dano, o
 *     golpe que o app sugere vem primeiro. A ordem segue "o mais forte"
 *     (decisão do usuário) e não a sugestão inteira porque ela prefere a
 *     técnica ao Atacar mesmo mais fraca e só lê a arma padrão;
 *  6. CONCENTRAR por último, se ainda couber (sobrou a Bônus, ou nenhum golpe
 *     passou).
 * A forma e a ajuda que custam o golpe da vez só saem nas rodadas ímpares: nas
 * pares ele bate (senão o robô com três buffs nunca atacaria). O último golpe
 * da vez (`GOLPES_POR_VEZ_MAX`) fica para a cura e o golpe, sem preparo.
 *
 * O dano do golpe vai PREENCHIDO (achado Tr1 do plano, "robô sem dano =
 * empate por tempo"): na técnica, o `dano.valor` de `tecnicasNoMenu`; na de
 * "% da vida do alvo", a conta com a vida dele (o motor refaz na hora); no
 * Atacar, `danoSugeridoDoAtaque` com a arma. Técnica de "dano à mão" é
 * pulada: a marcada À mão no cartão (`aMao`) ou a de dano que a leitura não
 * calcula (sem número, "Dano da arma" sem arma). Também ficam de fora a de
 * custo que a ficha não diz ao certo (a tela perguntaria), a de custo em HP
 * que derruba quem usa e a sem dano que não é cura, Buff nem Debuff (o robô
 * não sabe o que ela faz). Sem nenhuma técnica, o Atacar com a arma; sem arma
 * utilizável, ou sem nenhuma de dano que a conta lê ("1d6", o Escudo sem
 * dano), o Atacar sem arma (a Força): o robô não digita o dano, e a arma
 * ilegível não pode deixá-lo mais fraco do que sem arma.
 *
 * A técnica vai com o selo que a mira sugere (`seloSugeridoDaTecnica`): na
 * mira ele já abre marcado (MiraDoGolpe, `comSelo`), então é o padrão da
 * regra. Sem ele, a técnica de atordoar ou o Debuff com dano virava só dano.
 *
 * Empate de dano entre golpes: o Atacar vem antes (não gasta SP), depois as
 * técnicas na ordem da ficha. Teto de golpes por vez (`GOLPES_POR_VEZ_MAX`):
 * a técnica de Ação Livre sem custo nem recarga não segura a vez para sempre.
 *
 * FORA DA VEZ, quem executa pergunta antes: o lembrete da marca
 * (`marcaDoRobo`, o Olhar Artístico do Vincent) e as passivas
 * (`passivasDoRobo`: o lembrete esperando resposta e a passiva cujo gatilho
 * bateu). O robô nunca põe selo por conta própria ("Pôr selo..."), nunca
 * desfaz forma. A invocação (o dono invoca, o bando golpeia) mora em
 * `roboDosInvocados.ts`, ligada pela opção `invocacao` (L2 do laboratório).
 *
 * B5 (as opções novas; desligadas, o robô de antes): o REVIVER vai primeiro, no aliado caído; o ITEM da mochila
 * (`roboDosItens.ts`) entra como a técnica que ele vira: a cura depois das curas por técnica (o lugar da que falta), o
 * de condição como o Debuff sem dano, o de dano entre os golpes; o Atacar leva a melhor BALA e a ARMA MONTADA entra pelo
 * dano das peças; a técnica "VÁRIOS (até N)" acerta os N inimigos mais feridos (o dano somado conta na ordem dos golpes);
 * o inimigo que NÃO PODE SER ALVO dá lugar ao próximo; o IMBUIR responde o elemento que paga; o CUSTO PERGUNTADO vai
 * pelo valor de partida da tela.
 *
 * AS OPÇÕES (`opcoesDoRobo.ts`, B3 do balanceador completo): a cura, a ajuda,
 * o concentrar, as passivas, a marca e as formas ligam e desligam aqui; sem
 * opções, `OPCOES_DE_HOJE` (tudo ligado, o robô de antes). O que o robô faz e
 * o que pula, eixo por eixo do motor, está em `coberturaDoRobo.ts`: a peça, o
 * efeito ou o pedido novo sem linha lá quebra o tsc. O motivo de pular uma
 * técnica sai de lá (`motivoDoPulo`).
 *
 * Nada aqui olha id aleatório para decidir (carta, golpe e linha têm
 * `crypto.randomUUID`): só a ordem das vagas, das cartas e dos golpes, a vida
 * e a rodada. Assim a mesma semente dá a mesma luta, também depois de pausar
 * em JSON.
 *
 * Puro: sem store, sem DOM.
 */

/** Golpes que uma carta dá numa vez, no máximo. Com a Simples gasta, só a técnica de Ação Livre ainda passaria. */
export const GOLPES_POR_VEZ_MAX = 3

/** Abaixo desta parte da vida (60%), alguém do lado pede cura. */
const VIDA_QUE_PEDE_CURA = 0.6
/** Abaixo desta (30%), a cura sai mesmo custando o golpe numa rodada de bater. */
const VIDA_CRITICA = 0.3
/** Quantos feridos cada cura tenta, do mais ferido ao menos (o segundo, se a regra recusar o primeiro). */
const ALVOS_DA_CURA_MAX = 2
/** A cura que custa o golpe da vez tem de devolver pelo menos esta parte (5%) da vida máxima do ferido: abaixo disso, bater vale mais. */
const CURA_QUE_VALE_O_GOLPE = 0.05
/** A técnica em recarga vale a espera concentrando quando dá pelo menos isto vezes o melhor golpe de agora. */
const VANTAGEM_PARA_ESPERAR = 2

const CONCENTRAR: PedidoDeAcao = { tipo: 'concentrar' }

/** O que o robô lê da luta agora. */
export interface VistaDoRobo {
  turnos: TurnosDaCena
  regras: RegrasDaBatalha | null
  vagas: readonly VagaDaLuta[]
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  /** Quantos golpes a carta da vez já deu nesta vez (quem executa conta). */
  golpesNaVez: number
  /**
   * L3 (GUA): o catálogo do mestre que a mesa oferece (`catalogoDeCondicoes`), para o robô ler a condição que a técnica põe
   * como a store a lê (a guarda). Ausente = só as de fábrica e as criadas na técnica.
   */
  catalogo?: readonly CondicaoPropria[]
  /**
   * B7 (`mapa`): onde cada ficha está na grade da luta de teste e o mapa do alcance (a grade, sem paredes). Ausente = a
   * luta sem mapa: o golpe sai sem conferir alcance e ninguém anda, como antes.
   */
  mapa?: MapaDaVista
}

/** B7: o mapa como o robô o lê. */
export interface MapaDaVista {
  /** A ficha inteira na grade (`null` = fora da grade). */
  pegada(tokenId: string): PegadaNaGrade | null
  /** Outra ficha (de pé ou caída) está nesta casa; a de `menos` não conta. */
  ocupada(casa: Casa, menos: string): boolean
  /**
   * Bloco 18 (opção `contornar`): a `ocupada` do andar, em que a casa de quem caiu não tapa (o robô anda por ela e para
   * nela, como o mestre arrastaria o corpo para o lado). Ausente = o andar lê a `ocupada`.
   */
  ocupadaNoAndar?(casa: Casa, menos: string): boolean
  alcance: MapaDoAlcance
  /** L7 (MUR): as paredes da Muralha agora (1 unidade por casa), para o andar dar a volta. Ausente = sem paredes. */
  readonly paredes?: readonly ParedeDoPasso[]
  /** L7h (fila nº 14e (b)): as casas dos objetos Metálicos do mapa (a grade de ferro), para o "há metal ali?". Ausente = nenhuma. */
  readonly casasDeMetal?: readonly Casa[]
}

/** B7: o andar da vez: de onde, para onde, e se o limite veio do teto de quem não tem rank de Agilidade. */
export interface AndarDoRobo {
  tokenId: string
  de: Casa
  para: Casa
  semLimite: boolean
}

/** O que o robô lê para as passivas (fora da vez). */
export type VistaDasPassivas = Pick<VistaDoRobo, 'turnos' | 'vagas' | 'personagens' | 'sistema'>

/**
 * A próxima jogada. "reagir": um pedido de reação de uma vaga. "vez": a carta
 * da vez e o que tentar, na ordem; lista vazia (ou nenhum aceito) = passar a
 * vez com `esperado`.
 */
export type JogadaDoRobo =
  | { tipo: 'reagir'; pedido: PedidoDeReacao }
  /** B7: `andar` = antes dos golpes, a ficha anda (a luta faz o passo de andar e o robô relê a vez na casa nova). */
  | { tipo: 'vez'; tokenId: string; esperado: VezEsperada; golpes: readonly PedidoDeAcao[]; andar?: AndarDoRobo }

/** Uma vaga de pé na luta, com a cópia e a vida dela. */
interface Lutador {
  vaga: VagaDaLuta
  copia: Personagem
  /** `null` = sem vida legível. */
  vida: VidaDaFicha | null
  /** A parte da vida de agora (0 a 1); sem vida legível, 1: no fim da fila do alvo. */
  proporcao: number
}

/** De pé = vida acima de 0, ou sem vida legível (a mesma leitura de `fimDaLuta`). */
function dePe(personagem: Personagem, sistema: SistemaDeRpg | null): boolean {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  return vida === null || vida.atual > 0
}

/** As vagas de pé que estão na ordem, na ordem das vagas. */
function lutadoresDePe(vista: VistaDasPassivas): Lutador[] {
  const recurso = recursoDeVida(vista.sistema)
  const porId = new Map(vista.personagens.map((personagem) => [personagem.id, personagem]))
  // L2: o invocado em campo também luta (a carta é a do bando, não a dele): é alvo e aliado como as fichas.
  const naOrdem = new Set([...vista.turnos.cartas.map((carta) => carta.tokenId), ...(vista.turnos.invocados ?? []).map((invocado) => invocado.tokenId)])
  const lista: Lutador[] = []
  for (const vaga of vista.vagas) {
    if (!naOrdem.has(vaga.tokenId)) continue
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined) continue
    const vida = recurso === null ? null : vidaDoPersonagem(copia, recurso)
    if (vida !== null && vida.atual <= 0) continue
    lista.push({ vaga, copia, vida, proporcao: vida === null ? 1 : vida.atual / vida.maximo })
  }
  return lista
}

/** Do mais ferido ao menos (empate: a ordem das vagas; `sort` é estável). */
function doMaisFerido(lutadores: readonly Lutador[]): Lutador[] {
  return [...lutadores].sort((a, b) => a.proporcao - b.proporcao)
}

/** L2: em até quantos golpes do melhor golpe de agora o invocado inimigo cai para valer o alvo no lugar do sugerido. */
const GOLPES_PARA_DERRUBAR_O_INVOCADO = 2

/**
 * L2 (opção `invocacao`): o invocado inimigo com menos vida que cai em até `GOLPES_PARA_DERRUBAR_O_INVOCADO` golpes de
 * `dano` (o melhor golpe no sugerido); `undefined` = fica o sugerido. O app só sugere quem tem carta na ordem (o invocado
 * age na carta do bando), e sem isto o robô nunca batia num invocado: ele nunca caía e o dono nunca invocava de novo (o
 * estresse dava sempre o máximo por luta). O mais duro que isso o robô deixa e bate no dono, que o chamaria de novo de
 * graça: bater sempre no invocado travava a luta de dois invocadores (Kael x Morvath passava das 40 rodadas). Com o dono
 * caído, o invocado que ficou é o único inimigo de pé e vira o alvo (`inimigos[0]`, em `golpesDoRobo`), e a luta não
 * trava. Por isso o invocado duro de máximo 1 sai 1 vez por luta (a Armadura Viva do Kael no estresse): é o esperado.
 */
function invocadoQueCaiLogo(inimigos: readonly Lutador[], invocados: ReadonlySet<string>, dano: number): Lutador | undefined {
  if (dano <= 0) return undefined
  let maisFraco: Lutador | undefined
  let vidaDoMaisFraco = Number.POSITIVE_INFINITY
  for (const lutador of inimigos) {
    const atual = lutador.vida?.atual
    if (atual === undefined || !invocados.has(lutador.vaga.tokenId) || atual > dano * GOLPES_PARA_DERRUBAR_O_INVOCADO || atual >= vidaDoMaisFraco) continue
    maisFraco = lutador
    vidaDoMaisFraco = atual
  }
  return maisFraco
}

/**
 * B6: a ficha da vaga como a escolha da reação a lê (a vida de agora mede os 25% do golpe forte); `null` = sem ficha ou
 * sem sistema. B9b: o modificador do d20 puro e, com a Esperta, o SP livre (`spLivreDaVaga`).
 */
function quemReage(vista: VistaDoRobo, vaga: VagaDaLuta, opcoes?: OpcoesDoRobo, modificador?: number): QuemReage | null {
  const { sistema } = vista
  const personagem = vista.personagens.find((candidato) => candidato.id === vaga.personagemId)
  if (sistema === null || personagem === undefined) return null
  const recurso = recursoDeVida(sistema)
  const lido: QuemReage = { personagem, sistema, combate: vista.turnos.combate?.[personagem.id], vida: recurso === null ? null : vidaDoPersonagem(personagem, recurso) }
  if (modificador !== undefined) lido.modificador = modificador
  const spLivre = opcoes?.estrategia === 'esperta' ? spLivreDaVaga(vista, vaga, personagem, sistema, opcoes) : undefined
  if (spLivre !== undefined) lido.spLivre = spLivre
  return lido
}

/**
 * B9b (B6 item 2), a Esperta: o SP que a vaga pode gastar fora da vez sem perder o golpe que derruba alguém na próxima vez
 * dela (o abate de `abateDaVez`, lido fora da vez como o contra-ataque): o SP de agora menos o custo desse golpe.
 * `undefined` = nenhum abate, ou o golpe dele não custa SP.
 */
function spLivreDaVaga(vista: VistaDoRobo, vaga: VagaDaLuta, personagem: Personagem, sistema: SistemaDeRpg, opcoes: OpcoesDoRobo): number | undefined {
  const carta = vista.turnos.cartas.find((candidata) => candidata.tokenId === vaga.tokenId)
  const lida = carta === undefined ? null : lerACarta(vista, carta, () => null, opcoes)
  const golpe = lida === null ? undefined : abateDaVez(lida.vez, lida.sugestao)?.golpes[0]
  if (lida === null || golpe === undefined) return undefined
  const tecnica = lida.vez.menus.flatMap((menu) => menu.tecnicas).find((candidata) => candidata.cartao.id === golpe.cartaoId)
  const custo = tecnica?.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
  const recursoSp = sistema.recursos.find((recurso) => recurso.tom === 'energia' && recurso.atualEMaximo === true)
  const sp = recursoSp === undefined ? null : vidaDoPersonagem(personagem, recursoSp)
  return custo <= 0 || sp === null ? undefined : sp.atual - custo
}

/**
 * O pedido de reação da primeira vaga (na ordem das vagas) com golpe esperando por ela; `null` = ninguém. B6: com as
 * opções `reacoes` e `contraAtaque`, as escolhas de `roboDaReacao.ts` (a técnica antes do d20, o contra-ataque com o 20);
 * desligadas, o passo do boneco de antes.
 */
function reacaoPendente(vista: VistaDoRobo, opcoes: OpcoesDoRobo): PedidoDeReacao | null {
  // L2: o invocado que desvia sozinho rola o d20 + N da peça (a mesma decisão da Arena e do mapa); o sem desvio nem espera.
  const doInvocado = reacaoDosInvocados(vista.turnos)
  if (doInvocado !== null) return doInvocado
  for (const vaga of vista.vagas) {
    const modificador = bonusDaReacao(bonusDaBatalha(vista.turnos.selos, vaga.tokenId))
    // B7b: quem rebate por perto (o Aplauso) é outra vaga da luta: a ficha dela pela mesma leitura.
    const porPerto = (tokenId: string): QuemReage | null => {
      const dela = vista.vagas.find((outra) => outra.tokenId === tokenId)
      return dela === undefined ? null : quemReage(vista, dela)
    }
    const escolhas = escolhasDoRobo(opcoes, () => quemReage(vista, vaga, opcoes, modificador), (atacanteTokenId) => melhorGolpeDoContra(vista, vaga.tokenId, atacanteTokenId, opcoes), porPerto)
    const pedido = reacaoDoRobo(vista.turnos.golpes, vaga.tokenId, vaga.reage ?? 'd20', modificador, vista.turnos.selos, escolhas)
    if (pedido !== null) return pedido
  }
  return null
}

/** O dano no teto do pedido (inteiro de 0 a `DANO_MAX`). O duelo (`duelo.ts`) recalcula com o mesmo. */
export function danoNoTeto(valor: number): number {
  return Math.min(DANO_MAX, Math.max(0, Math.floor(valor)))
}

/**
 * As armas que o robô pode usar: as equipadas (itens refeitos, E6a) que não são de dano à mão nem estão de pente vazio.
 * Etapa Armas (migração das habilidades): nem a que já gastou os usos por combate (o host recusaria o Atacar).
 */
function armasUtilizaveis(personagem: Personagem, combate: CombateDoPersonagem | undefined): ArmaDaFicha[] {
  return armasDe(personagem).filter((arma) => arma.aMao !== true && motivoDaArmaNaMao(arma, combate?.recargas[arma.id] ?? 0, combate?.usos[arma.id] ?? 0) === null)
}

/**
 * O custo em HP que leva quem usa a 0 (ou abaixo): o robô não se derruba. L9 do laboratório (ROB): o custo soma o "ao
 * usar" em HP, o "depois" (`custoEmHp`, a Técnica Incompleta: o host cobra ao lançar, sem recusar) e o "paga vida" dos
 * requisitos (A6: o host só recusa quando falta, então pagar a vida inteira derrubava). Vale nas duas estratégias.
 */
function custoQueDerruba(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg): boolean {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  if (vida === null) return false
  const custo = hpQueATecnicaCusta(tecnica, vida)
  return custo > 0 && custo >= vida.atual
}

/**
 * L9 (ROB): o HP que usar a técnica tira de quem usa: o "ao usar" (o "% do máximo ao usar" já vem nele: a leitura do menu,
 * `custoDasPecas`, o põe no `custo`; conferido na B10c), o "depois" e cada "paga vida" da raiz "Todos estes". B10c (L9 (c)):
 * o "Um destes" em que TODA opção paga vida soma a menor (quem usa escolhe qual paga, e paga a mais barata); com uma opção
 * que não paga vida, quem usa foge do HP e o grupo não soma nada.
 */
function hpQueATecnicaCusta(tecnica: TecnicaNoMenu, vida: VidaDaFicha): number {
  const aoUsar = tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'hp' ? tecnica.custo.valor : 0
  const depois = mecanicaDoCartao(tecnica.cartao)?.custoEmHp ?? 0
  // A porcentagem é do HP máximo, para cima, como o avaliador dos requisitos (`julgarRecurso`).
  const hpDe = (paga: QuantoPagaDeVida): number => (paga.porcento !== undefined ? Math.ceil((vida.maximo * paga.porcento) / 100) : paga.hp)
  let pagaVida = 0
  for (const requisito of requisitosParaUsar(tecnica.cartao)) if (requisito.tipo === 'pagaVida') pagaVida += hpDe(requisito)
  for (const peca of blocoDoCartao(tecnica.cartao)?.usar?.todos ?? []) {
    if (!ehUmDestes(peca)) continue
    const custos = peca.umDestes.flatMap((opcao) => (ehNaoLido(opcao) || opcao.tipo !== 'pagaVida' ? [] : [hpDe(opcao)]))
    if (custos.length > 0 && custos.length === peca.umDestes.length) pagaVida += Math.min(...custos)
  }
  return aoUsar + depois + pagaVida
}

/**
 * L9 (ROB): os requisitos lidos da raiz "Todos estes" do bloco "usar" do cartão (os que sempre valem juntos). O "Um destes"
 * fica de fora (quem usa escolhe qual paga) e o não lido também (a regra recusa).
 */
function requisitosParaUsar(cartao: TecnicaNoMenu['cartao']): Requisito[] {
  const pecas: readonly PecaDoGrupo[] = blocoDoCartao(cartao)?.usar?.todos ?? []
  return pecas.flatMap((peca) => (ehUmDestes(peca) || ehNaoLido(peca) ? [] : [peca]))
}

/** A técnica tem leitura que o robô manda sem perguntar: custo certo, com ação e não à mão. */
function legivel(tecnica: TecnicaNoMenu): tecnica is TecnicaNoMenu & { acao: AcaoDaTecnica } {
  return tecnica.custo.tipo !== 'pergunta' && tecnica.acao !== null && tecnica.acao !== 'passiva' && tecnica.cartao.aMao !== true
}

/** A técnica que o robô pode usar agora: legível, disponível, e sem custo em HP que o derruba. */
function utilizavel(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg): tecnica is TecnicaNoMenu & { acao: AcaoDaTecnica } {
  return legivel(tecnica) && tecnica.motivo === null && !custoQueDerruba(tecnica, personagem, sistema)
}

/**
 * Para que o robô usa a técnica: curar o lado dele, ajudar (Buff), enfraquecer sem dano (Debuff), dissipar (B9b, a Esperta),
 * mexer no terreno (B10, a Esperta: trocar de lugar, puxar o aliado, erguer a Muralha; `terrenos`) ou bater.
 */
type PapelDaTecnica = 'cura' | 'ajuda' | 'debuff' | 'dissipa' | 'terreno' | 'golpe'

/** Sem número de dano: a de suporte ("-") ou o campo que a conta não lê (vazio). */
function semNumero(tecnica: TecnicaNoMenu): boolean {
  return tecnica.dano.tipo === 'semDano' || tecnica.dano.tipo === 'naoEntende'
}

/** A técnica de ajuda: o Tipo Buff, ou a montada que vale "em si" ou "nos aliados". */
function ehDeAjuda(tecnica: TecnicaNoMenu): boolean {
  const quem = pecasDoCartao(tecnica.cartao)?.alvo.quem
  return tecnica.tipo.tipo === 'buff' || quem === 'si' || quem === 'aliados'
}

/**
 * O papel da técnica; `null` = o robô não usa (a de ajuda com número de dano,
 * a sem dano que não é cura, Buff nem Debuff). A cura é a que a regra chama
 * de limpeza; a ajuda, o Tipo Buff ou a montada que vale "em si" ou "nos
 * aliados"; o golpe, a de dano lido (ou "% da vida do alvo").
 */
function papelDaTecnica(tecnica: TecnicaNoMenu, esperta = false): PapelDaTecnica | null {
  const limpeza = limpezaDe(tecnica.cartao)
  // L4 (EMQ): a montada que cura ou tira condições também no inimigo (o Choque Térmico) é golpe quando dá dano: o motor
  // põe cada efeito no lado dele. Sem dano (o dissipar puro no inimigo), só a Esperta usa (B9b, `dissipares`): a Simples não.
  const limpaNoInimigo = limpeza !== null && (limpeza.ladoDaCura !== undefined || limpeza.ladoDoTira !== undefined)
  if (limpaNoInimigo && (tecnica.dano.tipo === 'valor' || tecnica.dano.tipo === 'precisaAlvo')) return 'golpe'
  if (limpaNoInimigo) return esperta && dissipaPuro(limpeza) ? 'dissipa' : null
  if (limpeza !== null) return tecnica.dano.tipo === 'valor' ? null : 'cura'
  // B10 (L7c (k)), a Esperta: a técnica sem dano que só troca de lugar, só puxa o aliado ou só ergue a Muralha.
  if (esperta && jeitoDoTerreno(pecasDoCartao(tecnica.cartao)) !== null) return 'terreno'
  // L9 (ROB), a Esperta: o papel pelas peças, não pelo Tipo escrito: a montada sem dano que, no inimigo, só põe condição
  // negativa é Debuff (o "Ativa" ou o "Buff" escrito no cartão não a tira do robô).
  if (esperta && semNumero(tecnica) && soPoeNegativaNoInimigo(pecasDoCartao(tecnica.cartao))) return 'debuff'
  // B9 (g), a Esperta: o Buff com número de dano que mira inimigo (o Tipo Buff de texto, ou a montada que não vale "em si"
  // nem "nos aliados") vira golpe, com o selo que a mira manda (`pedidoDaTecnica`). A montada em si ou nos aliados segue de fora.
  if (ehDeAjuda(tecnica)) return semNumero(tecnica) ? 'ajuda' : esperta && buffQueMiraInimigo(tecnica) ? 'golpe' : null
  if (tecnica.dano.tipo === 'valor' || tecnica.dano.tipo === 'precisaAlvo') return 'golpe'
  return tecnica.tipo.tipo === 'debuff' && semNumero(tecnica) ? 'debuff' : null
}

/**
 * L9 (ROB): as peças miram inimigo (nem "em si" nem "nos aliados") e cada efeito é um selo negativo no alvo (sem "em quem
 * usa", sem "só nos aliados"), pela mesma leitura da limpeza (`seloNegativo`: o tipo da condição pelo nome, senão a
 * natureza escrita; sem as duas, negativo, como o host). B10b ("Ficou da L9" (d)): o selo lido como a store o põe
 * (`seloDaPeca` e `pedidoComACondicao`): a condição criada na técnica (`propria`) e a variação (`ajuste`) de base de fábrica
 * valem pelo tipo delas (a positiva sem natureza escrita deixa de contar como negativa). A variação de base do catálogo da
 * mesa não é lida aqui (sem a mesa): segue pela natureza, como antes.
 */
function soPoeNegativaNoInimigo(pecas: MecanicaV1 | null): boolean {
  if (pecas === null || pecas.alvo.quem === 'si' || pecas.alvo.quem === 'aliados' || pecas.efeitos.length === 0) return false
  return pecas.efeitos.every((efeito) => efeito.tipo === 'selo' && efeito.em === undefined && efeito.lado !== 'aliados' && seloNegativo(seloComoAStorePoe(seloDaPeca(efeito))))
}

/**
 * B10b (L9 (d)): o selo como a limpeza o lê, depois da condição resolvida (`pedidoComACondicao`): o nome, a natureza e a
 * regra congelada. A variação do pedido (`ajuste`, a escolha da técnica) já virou regra aqui e não é o `ajuste` do selo da
 * mesa (o de "ajuste de número"), então não vai.
 */
function seloComoAStorePoe(pedido: SeloDoGolpe): Parameters<typeof seloNegativo>[0] {
  const posto = pedidoComACondicao(pedido, [], null)
  return { nome: posto.nome, ...(posto.natureza === undefined ? {} : { natureza: posto.natureza }), ...(posto.regras === undefined ? {} : { regras: posto.regras }), ...(posto.semRegra === undefined ? {} : { semRegra: posto.semRegra }) }
}

/** B9b (EMQ): o dissipar puro: só tira condições, e tira no inimigo (sem a cura, que pegaria nele também). */
function dissipaPuro(limpeza: NonNullable<ReturnType<typeof limpezaDe>>): boolean {
  return limpeza.ladoDaCura === undefined && limpeza.ladoDoTira !== undefined && limpeza.ladoDoTira !== 'aliados'
}

/** B9 (g): a técnica de ajuda que pode mirar inimigo: a montada que não vale "em si" nem "nos aliados", ou a de texto (Tipo Buff). */
function buffQueMiraInimigo(tecnica: TecnicaNoMenu): boolean {
  const quem = pecasDoCartao(tecnica.cartao)?.alvo.quem
  return quem !== 'si' && quem !== 'aliados'
}

/** A ação gasta a Simples, que é o golpe da vez. */
function custaOGolpe(acao: AcaoDaTecnica | AcaoDaForma): boolean {
  return acao === 'simples' || acao === 'completa'
}

/** Nas rodadas ímpares o robô pode trocar o golpe por preparo (forma, Buff, Debuff sem dano, cura); nas pares, bate. */
function rodadaDePreparo(rodada: number): boolean {
  return rodada % 2 === 1
}

/**
 * Se a vez pode trocar o golpe por preparo (forma, Buff, Debuff sem dano, cura que custa o golpe). Simples: a rodada ímpar.
 * B9 (c), a Esperta: qualquer rodada, menos quando há abate (o golpe que derruba vale mais que o preparo).
 */
function preparoDaVez(vez: Pick<VezDoRobo, 'turnos' | 'opcoes' | 'abate'>): boolean {
  return vez.opcoes.estrategia === 'esperta' ? vez.abate !== true : rodadaDePreparo(vez.turnos.rodada)
}

/** As técnicas do menu lidas com uma arma (`null` = sem arma). */
interface MenuComArma {
  arma: ArmaDaFicha | null
  /** B5: com `custoPerguntado`, a de custo perguntado vem com o valor de partida (`comOCustoDePartida`). */
  tecnicas: readonly TecnicaDoRobo[]
}

/** A vez de uma carta do robô, já lida. */
interface VezDoRobo {
  turnos: TurnosDaCena
  sistema: SistemaDeRpg
  carta: CartaDaOrdem
  personagem: Personagem
  combate: CombateDoPersonagem | undefined
  /** `null` = o contra-ataque (Q6, B6): fora da vez, a ação da vez não conta (como em `podeAgir`). */
  acoes: AcoesDaVez | null
  /** O que os selos de quem age somam. */
  bonus: BonusDaBatalha
  /** Um menu por arma utilizável; sem arma, um só (sem arma). */
  menus: readonly MenuComArma[]
  /** Ele mesmo; `undefined` = fora da ordem (não deveria). */
  eu: Lutador | undefined
  /** Os de pé do lado dele (ele inclusive), do mais ferido ao menos. */
  aliados: readonly Lutador[]
  /** Os de pé dos outros lados, do mais ferido ao menos. */
  inimigos: readonly Lutador[]
  golpesNaVez: number
  /** O catálogo do mestre que a mesa oferece (`VistaDoRobo.catalogo`; vazio = só as de fábrica e as criadas na técnica). */
  catalogo: readonly CondicaoPropria[]
  /** O que o robô considera (B3); as leituras do B5 abaixo já vêm vazias com a opção desligada. */
  opcoes: OpcoesDoRobo
  /** B5 (`consumiveis`): os itens de usar na batalha da mochila, lidos como técnica. */
  itens: readonly ItemDoRobo[]
  /** B5 (`reviver`): os aliados caídos (vida 0), na ordem das vagas. */
  caidos: readonly Lutador[]
  /** L6 (LAD, `reviver`): os inimigos caídos, para o Erguer. */
  caidosInimigos: readonly Lutador[]
  /** B5 (`imbuir`): a resposta do "Imbuir?" que vai em cada golpe; `undefined` = "Não" (sem resposta). */
  imbuir: RespostasDoPedido | undefined
  /** B7: o mapa, só com a opção `mapa` ligada e a mesa com mapa; `null` = a luta sem posição. */
  mapa: MapaDaVista | null
  /** B9 (a), a Esperta: há um inimigo que cai com um golpe nesta vez (`vezDoRobo`); ausente = não olhou ou não há. */
  abate?: boolean
}

/** B7: o alcance do golpe no mapa: a forma que vale agora, o alvo escolhido e como a área trata o aliado dentro dela (B7c (d)). */
interface AlcanceDoCandidato {
  forma: FormaDoAlcance
  alvo: string
  aliado: AliadoNaArea
}

/**
 * B7c (d): como a área das `pecas` trata o aliado dentro dela, pelo "em quem" de cada efeito (L4, EMQ; `AliadoNaArea`). A
 * que pega só inimigos: `fora`. A que pega todos: `evita` quando o dano não é só nos inimigos ou um efeito no alvo não tem
 * lado (o selo sem "Pega em", o empurrão, a zona); senão `ganha` quando algo bom é dos aliados (a cura, o tirar condições,
 * o selo com "Pega em: aliados"), ou `neutro`. O host aplica cada efeito no lado dele (`danoSoNoLado`, `ladoVale`).
 */
function aliadoNaAreaDe(pecas: MecanicaV1 | null): AliadoNaArea {
  if (pecas?.alvo.quem !== 'todos') return 'fora'
  if (pecas.dano !== undefined && pecas.dano.lado !== 'inimigos') return 'evita'
  let ganha = false
  for (const efeito of pecas.efeitos) {
    if (efeito.tipo === 'cura') {
      if (efeito.em === undefined && efeito.lado !== 'inimigos') ganha = true
    } else if (efeito.tipo === 'tirarSelos') {
      if (efeito.lado === undefined && efeito.quais !== 'negativos') return 'evita'
      if (efeito.lado !== 'inimigos') ganha = true
    } else if (efeito.tipo === 'selo') {
      if (efeito.em !== undefined) continue
      if (efeito.lado === undefined) return 'evita'
      if (efeito.lado === 'aliados') ganha = true
    } else if (efeito.tipo === 'mover' || efeito.tipo === 'zona') return 'evita'
  }
  return ganha ? 'ganha' : 'neutro'
}

interface GolpeCandidato {
  dano: number
  /**
   * B9b (j), B10g-2: o peso só no alvo principal (o golpe de "vários (até N)" soma os alvos em `dano`, que superestima o
   * abate dele). Ausente = o mesmo que `dano` (um alvo só, o Atacar).
   */
  noPrincipal?: number
  pedido: PedidoDeAcao
  /** Técnica: o cartão (a mesma técnica com outra arma não repete). `null` = o Atacar. */
  cartaoId: string | null
  armaId: string | null
  /** B7: o alcance com o mapa; `null` = sem mapa ou sem alcance definido (sai sem conferir, como o host). */
  alcance?: AlcanceDoCandidato | null
  /** B7: a técnica de área refeita nos alvos que a colocação pega, com o centro e a direção. Ausente = o Atacar. */
  naArea?: (alvos: readonly Lutador[], onde: OndeDaArea) => Pick<GolpeCandidato, 'dano' | 'pedido'> | null
  /**
   * B10 (L8a (c)): o 2º golpe que salta da técnica (a parte do dano, as casas e os saltos). Ausente = não salta. B10b (L8c
   * (d)): `escolhe` = "quem usa escolhe para quem salta" (a Esperta manda os `saltos` que rendem, `pedidoComOsSaltos`).
   */
  salta?: { fracao: number; casas: number; saltos: number; escolhe?: true }
  /**
   * B10b ("Ficou da L9" (e)), a Esperta: um requisito para usar falta agora, como o menu o apaga (`barradoNoMenu`). Fica na
   * lista (o preparo da L9 o procura), mas depois dos que saem, e não conta no abate.
   */
  barrado?: true
}

/** O Atacar com a arma (`null` = sem arma, a Força); `null` = a conta não lê o dano dela. */
function ataqueCom(vez: VezDoRobo, arma: ArmaDaFicha | null, alvo: string): GolpeCandidato | null {
  const { personagem, sistema, opcoes } = vez
  const montada = arma !== null && cartaoMontado(arma)
  // Construtor C8: a arma montada (efeito com usos, o Boomerang) fica fora sem a opção `armaMontada` (B5). Com ela, o dano
  // das peças, a mesma conta do host com os selos de quem age (os usos e o custo, a regra confere); sem dano lido, fora.
  // A só de efeito ("Nada" no Soma no ataque) já sai pela conta: `danoSugeridoDoAtaque` dá `null` (sem dano).
  if (montada && !opcoes.armaMontada) return null
  const lido = arma !== null && montada ? danoDaTecnica(arma, { personagem, sistema, arma, bonusDaBatalha: vez.bonus }) : null
  const semBala = lido === null ? danoSugeridoDoAtaque(personagem, sistema, arma) : lido.tipo === 'valor' ? lido.valor : null
  // B5 (`consumiveis`): a bala de mais dano que a mochila tem, quando ela passa o tiro sem escolha.
  const bala = opcoes.consumiveis && arma !== null && !montada ? melhorBala(personagem, sistema, arma, semBala) : null
  const valor = bala?.dano ?? semBala
  if (valor === null) return null
  const dano = danoNoTeto(valor)
  const armaId = arma?.id ?? null
  const respostas = comImbuir(arma !== null && montada ? respostasPadrao(arma) : undefined, vez.imbuir)
  const extras = { ...(bala === null ? {} : { balaId: bala.balaId }), ...(respostas === undefined ? {} : { respostas }) }
  const alcance = alcanceDoCandidato(vez, arma, 'armas', alvo, 'fora')
  return { dano, cartaoId: null, armaId, alcance, pedido: { tipo: 'atacar', armaId, alvos: [{ tokenId: alvo, dano }], surpresa: false, perfurante: false, ...extras } }
}

/** B5: as respostas do golpe com a do "Imbuir?" (`VezDoRobo.imbuir`), quando há; sem ela, as de antes. */
function comImbuir(respostas: RespostasDoPedido | undefined, imbuir: RespostasDoPedido | undefined): RespostasDoPedido | undefined {
  return imbuir === undefined ? respostas : { ...respostas, ...imbuir }
}

/**
 * B7 (`mapa`): o alcance do golpe no mapa, a forma que vale agora com as condições de quem usa (a mesma leitura do host,
 * `alcanceDoGolpe`); `null` = sem mapa, ou o cartão sem alcance definido (o host não confere: sai de qualquer casa).
 */
function alcanceDoCandidato(vez: VezDoRobo, cartao: CartaoComAlcance | null, grupo: GrupoDoAlcance, alvo: string, aliado: AliadoNaArea): AlcanceDoCandidato | null {
  if (vez.mapa === null) return null
  const alcance = alcanceDoGolpe(cartao, grupo, mudancasDoAlcanceDeQuemAge(vez.turnos.selos, vez.carta.tokenId, vez.personagem, vez.sistema))
  return alcance === null ? null : { forma: alcance.forma, alvo, aliado }
}

/** B7: o grupo do alcance do cartão (o item virado técnica conta como item), a mesma leitura do host (`grupoDoCartao`). */
function grupoDoCartao(cartaoId: string): GrupoDoAlcance {
  return cartaoId.startsWith(idDoCartaoDoItem('')) ? 'itens' : 'habilidades'
}

/** B7: a técnica (ou o item) com o centro e a direção da área; o Atacar e os outros pedidos não têm onde. */
function comOnde(pedido: PedidoDeAcao, onde: OndeDaArea): PedidoDeAcao {
  return pedido.tipo === 'habilidade' || pedido.tipo === 'item' ? { ...pedido, ...onde } : pedido
}

/** B7: os tokens que o golpe marca (o Atacar, a técnica e o item). */
function tokensDoPedido(pedido: PedidoDeAcao): string[] {
  return pedido.tipo === 'atacar' || pedido.tipo === 'habilidade' || pedido.tipo === 'item' ? pedido.alvos.map((alvo) => alvo.tokenId) : []
}

/** B7: as fichas de pé que a área pode pegar (menos quem usa), com a casa e o lado, na ordem: os aliados, depois os inimigos. */
function fichasDaVez(vez: VezDoRobo, mapa: MapaDaVista): CandidatoNaForma[] {
  const fichas: CandidatoNaForma[] = []
  const somar = (lutador: Lutador, inimigo: boolean): void => {
    const ficha = lutador === vez.eu ? null : mapa.pegada(lutador.vaga.tokenId)
    if (ficha !== null) fichas.push({ tokenId: lutador.vaga.tokenId, ficha, inimigo })
  }
  for (const aliado of vez.aliados) somar(aliado, false)
  for (const inimigo of vez.inimigos) somar(inimigo, true)
  return fichas
}

/** B7: o golpe sai de `quemUsa` e alcança? A área, se alguma colocação pega inimigo; o de alvo escolhido, se o alvo dele está no alcance. */
function alcancaDe(mapa: MapaDaVista, golpe: GolpeCandidato, quemUsa: PegadaNaGrade, fichas: readonly CandidatoNaForma[]): boolean {
  const { alcance } = golpe
  if (alcance === undefined || alcance === null || alcance.forma.tipo === 'si') return true
  if (formaDeArea(alcance.forma) && golpe.naArea !== undefined) return melhorColocacao(alcance.forma, quemUsa, fichas, alcance.aliado, mapa.alcance, alcance.alvo) !== null
  const ficha = mapa.pegada(alcance.alvo)
  return ficha !== null && alcancaOAlvo(alcance.forma, quemUsa, { tokenId: alcance.alvo, ficha }, mapa.alcance)
}

/**
 * B7: o golpe como sai da casa de agora. A área cai na colocação que pega mais inimigos (`melhorColocacao`) e é refeita nos
 * alvos dela, com o centro e a direção; o de alvo escolhido sai só com o escolhido no alcance (e, na "vários", só com os
 * outros que também estão). `null` = não alcança daqui (o andar da vez cuida disso). Sem mapa ou sem alcance, o mesmo golpe.
 */
function golpeDaqui(vez: VezDoRobo, golpe: GolpeCandidato, fichas: readonly CandidatoNaForma[]): GolpeCandidato | null {
  const { mapa } = vez
  const { alcance } = golpe
  if (mapa === null || alcance === undefined || alcance === null || alcance.forma.tipo === 'si') return golpe
  const quemUsa = mapa.pegada(vez.carta.tokenId)
  if (quemUsa === null) return golpe
  // B7c (d): na área de aliado de ganho, a colocação traz os aliados dentro (depois dos inimigos).
  const lutadoresDe = (tokenIds: readonly string[]): Lutador[] => tokenIds.flatMap((tokenId) => [...vez.inimigos, ...vez.aliados].filter((lutador) => lutador.vaga.tokenId === tokenId).slice(0, 1))
  if (formaDeArea(alcance.forma) && golpe.naArea !== undefined) {
    const colocacao = melhorColocacao(alcance.forma, quemUsa, fichas, alcance.aliado, mapa.alcance, alcance.alvo)
    if (colocacao === null) return null
    const { tokenIds, ...onde } = colocacao
    const refeito = golpe.naArea(lutadoresDe(tokenIds), onde)
    return refeito === null ? null : { ...golpe, ...refeito }
  }
  const marcados = tokensDoPedido(golpe.pedido)
  const noAlcance = marcados.filter((tokenId) => {
    const ficha = mapa.pegada(tokenId)
    return ficha !== null && alcancaOAlvo(alcance.forma, quemUsa, { tokenId, ficha }, mapa.alcance)
  })
  if (!noAlcance.includes(alcance.alvo)) return null
  if (noAlcance.length === marcados.length || golpe.naArea === undefined) return golpe
  const refeito = golpe.naArea(lutadoresDe(noAlcance), {})
  return refeito === null ? null : { ...golpe, ...refeito }
}

/**
 * Os Atacar possíveis: um por arma utilizável de dano legível; nenhuma (sem
 * arma, ou todas de dano que a conta não lê) = o Atacar sem arma, que o
 * `podeAgir` aceita sempre. Simples já gasta = nenhum.
 */
function ataques(vez: VezDoRobo, alvo: string): GolpeCandidato[] {
  if (vez.acoes !== null && motivoDoAtacar(vez.acoes) !== null) return []
  const lista: GolpeCandidato[] = []
  for (const { arma } of vez.menus) {
    const golpe = arma === null ? null : ataqueCom(vez, arma, alvo)
    if (golpe !== null) lista.push(golpe)
  }
  if (lista.length > 0) return lista
  const semArma = ataqueCom(vez, null, alvo)
  return semArma === null ? [] : [semArma]
}

/**
 * O selo que a mira manda por padrão com a técnica: o sugerido, no formato
 * do fio (nome, turnos e mods; a natureza e o cartaoId o host tira da
 * técnica). A que marca ao acertar não leva, como no menu (`dadosDoMenu`):
 * a marca já é o efeito dela. O duelo (`duelo.ts`) recalcula com o mesmo.
 */
export function seloDaMira(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): SeloPedido | null {
  if (lerMarca(cartao, sistema)?.tipo === 'aoAcertar') return null
  const sugerido = seloSugeridoDaTecnica(cartao, sistema)
  return sugerido === null ? null : seloPedidoValido(sugerido, sistema)
}

/**
 * O pedido da técnica como a mira manda: o custo e a ação da ficha (`null`) e o selo que ela sugere. B10g ("Ficou da B10f"
 * (a)): `balaId` = a bala com que a técnica de "Dano da Bala" atira (`balaDaTecnica`); ausente = sem bala, como antes.
 */
function pedidoDaTecnica(tecnica: TecnicaDoRobo, sistema: SistemaDeRpg, armaId: string | null, alvos: readonly PedidoDeAlvo[], perfurante: boolean, imbuir?: RespostasDoPedido, daVez?: RespostasDoPedido, balaId?: string): PedidoDeAcao {
  const selo = seloDaMira(tecnica.cartao, sistema)
  // Rework das habilidades (PLANO.md E3): a técnica montada com perguntas vai com a 1ª opção de cada uma (a Pergunta na hora, o
  // "Marcar?"); o "Imbuir?" é do dono e, sem resposta, vale o "Não" (B5: com a opção `imbuir`, o golpe leva o elemento,
  // `imbuir`). L10 (PCU): `daVez` = as respostas que o golpe escolheu (`respostasDoGolpe`; B10f: também a da tabela à mão).
  // Fora do golpe, a da tabela e a de texto seguem sem respostas.
  const respostas = comImbuir(daVez ?? (cartaoMontado(tecnica.cartao) ? respostasPadrao(tecnica.cartao) : undefined), imbuir)
  return {
    tipo: 'habilidade',
    cartaoId: tecnica.cartao.id,
    armaId,
    alvos,
    surpresa: false,
    perfurante,
    // A porcentagem que a habilidade diz (como a mira: o interruptor Perfurante começa no da ficha).
    ...(perfurante && tecnica.perfuracao !== undefined ? { perfuracao: tecnica.perfuracao } : {}),
    // B5 (`custoPerguntado`): o valor de partida que a tela mostraria, confirmado; sem pergunta, o da ficha.
    custo: tecnica.custoDaTela ?? null,
    acao: null,
    ...(selo === null ? {} : { selo }),
    ...(respostas === undefined ? {} : { respostas }),
    ...(balaId === undefined ? {} : { balaId }),
  }
}

/**
 * B10h ("Ficou da B10f" (g)): o pedido da técnica fora do golpe (cura, apoio, Debuff, dissipar, comando, terreno, salto,
 * preparo): sem arma e sem perfurar, com as respostas padrão (a 1ª de cada pergunta, também na tabela à mão, como a Bênção
 * da Aira, "Quantos turnos?") menos a que a forma ligada veta (`semARespostaVetada`), como o golpe faz. Antes, só a montada
 * levava as padrão, e a da tabela à mão ia sem respostas.
 */
function pedidoForaDoGolpe(vez: Pick<VezDoRobo, 'sistema' | 'personagem'>, tecnica: TecnicaDoRobo, alvos: readonly PedidoDeAlvo[]): PedidoDeAcao {
  const padrao = respostasPadrao(tecnica.cartao)
  const respostas = padrao === undefined ? undefined : semARespostaVetada(tecnica.cartao, padrao, vez.personagem.cartoesAtivos)
  return pedidoDaTecnica(tecnica, vez.sistema, null, alvos, false, undefined, respostas)
}

/**
 * O dano da técnica no alvo: o lido; o "% da vida do alvo", com a vida dele (o motor refaz a conta na hora). `null` = a conta
 * não lê. B10f ("Ficou da B10e" (b)): na técnica da tabela à mão, a resposta que troca a fórmula (`respostas`) vale no número
 * do pedido, que é o que o host usa nela (ele não relê a tabela à mão). B10g ("Ficou da B10f" (a)): com a bala do pedido
 * (`formula.bala`), o "Dano da Bala" lê o número dela, como o host; o menu leu sem bala (0).
 */
function danoNoAlvo(tecnica: TecnicaNoMenu, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, alvo: Lutador, respostas: RespostasDoPedido | undefined): number | null {
  const comBala = formula.bala !== undefined && formula.bala !== null
  // Migração das habilidades (P1): também na técnica montada com a resposta que troca a fórmula (a peça Pergunta).
  if (comBala || mudancaDasRespostas(tecnica.cartao, respostas).dano !== null) {
    const comAResposta = danoDaTecnicaComAVida(tecnica.cartao, formula, alvo.vida, respostas)
    return comAResposta.tipo === 'valor' ? comAResposta.valor : null
  }
  if (tecnica.dano.tipo === 'valor') return tecnica.dano.valor
  if (tecnica.dano.tipo !== 'precisaAlvo' || alvo.vida === null) return null
  const comAVida = danoDaTecnicaComAVida(tecnica.cartao, formula, alvo.vida)
  return comAVida.tipo === 'valor' ? comAVida.valor : null
}

/** L10 (PCU): o SP e o HP de agora de quem o robô joga (sem o recurso no sistema: `null`, nada a conferir). */
function recursosDoRobo(personagem: Personagem, sistema: SistemaDeRpg): { sp: number | null; hp: number | null } {
  const sp = recursoDoCusto(sistema, 'sp')
  const hp = recursoDeVida(sistema)
  return { sp: sp === null ? null : numeroDaFicha(personagem.recursos, sp.id), hp: hp === null ? null : numeroDaFicha(personagem.recursos, hp.id) }
}

/**
 * B10b ("Ficou da L10" (e)), a Simples: as respostas padrão (`respostasPadrao`, a 1ª de cada pergunta), menos na pergunta de
 * preço cuja 1ª resposta quem usa não paga agora: ali vai a 1ª que paga (`perguntasComOPreco`, a conta da mira). Nenhuma
 * paga: fica a 1ª (o host recusa e o robô passa ao próximo golpe, como antes). Sem perguntas: `undefined`.
 */
function respostasQueCabem(cartao: TecnicaNoMenu['cartao'], tem: QueQuemUsaTem, spDaTecnica: number): RespostasDoPedido | undefined {
  const padrao = respostasPadrao(cartao)
  if (padrao === undefined) return undefined
  const respostas: Record<string, string | number> = { ...padrao }
  for (const pergunta of perguntasComOPreco(perguntasDoCartao(cartao), tem, spDaTecnica, mecanicaDoCartao(cartao)?.custoEmHp ?? 0)) {
    if (pergunta.tipo !== 'opcoes' || pergunta.opcoes[0]?.motivo === undefined) continue
    const cabe = pergunta.opcoes.find((opcao) => opcao.motivo === undefined)
    if (cabe !== undefined) respostas[pergunta.chave] = cabe.valor
  }
  return respostas
}

/** L10 (PCU): o SP que a técnica já custa (a resposta soma por cima). */
function spDaTecnicaDoRobo(tecnica: TecnicaDoRobo): number {
  return tecnica.custo !== undefined && tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
}

/**
 * As respostas da Pergunta na hora que o robô manda no golpe. L10 (PCU): a Esperta, a paga de mais dano (a que não paga
 * fica de fora); B10b ("Ficou da L10" (e)): a Simples, a 1ª que cabe. B10f ("Ficou da B10e" (b)): também na técnica da
 * tabela à mão (o fogo do Siegfried, +10), que antes ia sem respostas, e o host não refaz a padrão (`somaDasRespostas`
 * devolve 0 sem elas). A Esperta escolhe pela `soma` da resposta; a que troca a fórmula (o "vital", os quadrados empurrados)
 * fica na padrão: a tabela não separa a escolha do fato, e escolher "acertou o ponto vital" seria o robô mentir o dado.
 * Sem perguntas: `undefined`. B10g ("Ficou da B10f" (a)): a resposta de preço em balas paga com as da bala do pedido (`bala`,
 * a mesma conta do host); sem bala, 0 (o host recusa "custa 3, você tem 0"), e a resposta de balas fica de fora.
 */
function respostasDoGolpe(vez: VezDoRobo, tecnica: TecnicaDoRobo, arma: ArmaDaFicha | null, bala: BalaDaArma | null): RespostasDoPedido | undefined {
  const tem: QueQuemUsaTem = { ...recursosDoRobo(vez.personagem, vez.sistema), balas: balasParaAResposta(bala === null ? [] : [bala]) }
  const spDaTecnica = spDaTecnicaDoRobo(tecnica)
  const esperta = vez.opcoes.estrategia === 'esperta'
  const escolhidas = esperta ? respostasDeMaisDano(tecnica.cartao, tem, spDaTecnica) : respostasQueCabem(tecnica.cartao, tem, spDaTecnica)
  if (escolhidas === undefined) return undefined
  const pelaFormula = esperta ? comAFormulaQueDaMais(vez, tecnica, arma, bala, escolhidas) : escolhidas
  return semARespostaVetada(tecnica.cartao, pelaFormula, vez.personagem.cartoesAtivos)
}

/**
 * B10h ("Ficou da B10f" (f)), a Esperta: na pergunta que é ESCOLHA de quem usa (`escolha`, o "Imbuir fogo?"), a resposta que
 * troca a fórmula do dano (`dano` em `respostasMudam`, o fogo do Vagn: "Espírito + 20 + 10") vale pelo dano lido com ela;
 * empate, a de antes. A pergunta de fato ("acertou o ponto vital?") fica como veio: o robô não mente o dado.
 */
function comAFormulaQueDaMais(vez: VezDoRobo, tecnica: TecnicaDoRobo, arma: ArmaDaFicha | null, bala: BalaDaArma | null, respostas: RespostasDoPedido): RespostasDoPedido {
  const regras = mecanicaDoCartao(tecnica.cartao)?.respostasMudam ?? []
  const formula = { personagem: vez.personagem, sistema: vez.sistema, arma, bonusDaBatalha: vez.bonus, ...(bala === null ? {} : { bala }) }
  const certas: Record<string, string | number> = { ...respostas }
  for (const pergunta of perguntasDoCartao(tecnica.cartao)) {
    if (pergunta.tipo !== 'opcoes' || pergunta.escolha !== true || !regras.some((regra) => regra.chave === pergunta.chave && regra.dano !== undefined)) continue
    const lidoCom = (valor: string | number | undefined): number => {
      const lido = danoDaTecnica(tecnica.cartao, formula, valor === undefined ? certas : { ...certas, [pergunta.chave]: valor })
      return lido.tipo === 'valor' ? lido.valor : Number.NEGATIVE_INFINITY
    }
    let melhor = { valor: certas[pergunta.chave], dano: lidoCom(certas[pergunta.chave]) }
    for (const opcao of pergunta.opcoes) {
      const dano = opcao.motivo === undefined ? lidoCom(opcao.valor) : Number.NEGATIVE_INFINITY
      if (dano > melhor.dano) melhor = { valor: opcao.valor, dano }
    }
    if (melhor.valor !== undefined) certas[pergunta.chave] = melhor.valor
  }
  return certas
}

/**
 * B10f ("Ficou da B10e" (b)): a resposta que a forma ligada veta (o fogo com a Ignição, `perguntasComAsFormas`, a mesma
 * conta da mira) troca pela 1ª opção que fica; o host recusaria o golpe inteiro (`motivoDaRespostaVetada`).
 */
function semARespostaVetada(cartao: TecnicaNoMenu['cartao'], respostas: RespostasDoPedido, ativos: readonly string[]): RespostasDoPedido {
  const certas: Record<string, string | number> = { ...respostas }
  for (const pergunta of perguntasComAsFormas(perguntasDoCartao(cartao), cartao, ativos)) {
    if (pergunta.tipo !== 'opcoes' || pergunta.opcoes.some((opcao) => opcao.valor === certas[pergunta.chave])) continue
    const primeira = pergunta.opcoes[0]
    if (primeira !== undefined) certas[pergunta.chave] = primeira.valor
  }
  return certas
}

/**
 * B10g ("Ficou da B10f" (a)): a bala com que a técnica atira, quando a fórmula dela diz "Dano da Bala" (a mesma leitura do
 * host: a peça, senão o campo Dano) e a arma tem bala, com a opção `consumiveis`. A de mais dano lido na técnica, como o
 * Atacar (`melhorBala`); nenhuma passa o sem bala (a munição do pente lê 0 no "Dano da Bala"): só a resposta de preço em
 * balas pede uma, e vai a que mais tem (`balaQueMaisTem`). Decisão do Claude (04/12): sem resposta de balas, o empate fica
 * sem bala (não gasta munição por nada). `null` = sem bala, como antes.
 */
function balaDaTecnica(vez: VezDoRobo, tecnica: TecnicaDoRobo, arma: ArmaDaFicha | null): BalaDaArma | null {
  if (!vez.opcoes.consumiveis || arma === null) return null
  if (!formulaUsaBala(formulaDoDanoDasPecas(tecnica.cartao) ?? tecnica.cartao.campos[CAMPO_DO_DANO] ?? '')) return null
  const formula = { personagem: vez.personagem, sistema: vez.sistema, arma, bonusDaBatalha: vez.bonus }
  const lidoCom = (bala: BalaDaArma | null): number | null => {
    const lido = danoDaTecnica(tecnica.cartao, { ...formula, bala })
    return lido.tipo === 'valor' ? lido.valor : null
  }
  const maisDano = melhorBalaPor(arma, lidoCom(null), lidoCom)
  if (maisDano !== null) return balaDaArma(arma, maisDano.balaId)
  const pedeBalas = perguntasDoCartao(tecnica.cartao).some((pergunta) => pergunta.tipo === 'opcoes' && pergunta.opcoes.some((opcao) => opcao.custo?.recurso === 'balas'))
  return pedeBalas ? balaQueMaisTem(arma) : null
}

/** B10g: a bala da arma com mais munição (a só de texto, sem contagem, vale mais: não acaba); `null` = nenhuma tem. */
function balaQueMaisTem(arma: ArmaDaFicha): BalaDaArma | null {
  let melhor: BalaDaArma | null = null
  const quantas = (bala: BalaDaArma): number => bala.municao?.quantos ?? Number.POSITIVE_INFINITY
  for (const bala of arma.balas) {
    if (motivoSemMunicao(bala) !== null) continue
    if (melhor === null || quantas(bala) > quantas(melhor)) melhor = bala
  }
  return melhor
}

/** As técnicas de golpe possíveis, com o dano lido com cada arma utilizável (a que fala de "Dano da arma" muda com ela). */
function tecnicasDeGolpe(vez: VezDoRobo, alvo: Lutador): GolpeCandidato[] {
  const { personagem, sistema } = vez
  const lista: GolpeCandidato[] = []
  const esperta = vez.opcoes.estrategia === 'esperta'
  for (const { arma, tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica, esperta) !== 'golpe') continue
      const armaId = arma?.id ?? null
      const bala = balaDaTecnica(vez, tecnica, arma)
      const daVez = respostasDoGolpe(vez, tecnica, arma, bala)
      const pedidoCom = (alvos: readonly PedidoDeAlvo[]): PedidoDeAcao => pedidoDaTecnica(tecnica, sistema, armaId, alvos, tecnica.perfurante, vez.imbuir, daVez, bala?.id)
      const golpe = golpeNosAlvos(vez, tecnica, arma, alvo, pedidoCom)
      const barrado: { barrado?: true } = esperta && barradoNoMenu(vez, tecnica.cartao) ? { barrado: true } : {}
      if (golpe !== null) lista.push({ ...golpe, cartaoId: tecnica.cartao.id, armaId, ...noMapaDaTecnica(vez, tecnica, arma, alvo, pedidoCom), ...barrado })
    }
  }
  // B5 (`consumiveis`): o item de dano é golpe candidato como a técnica (sem arma: o host lê o dano das peças dele).
  for (const item of vez.itens) {
    if (!utilizavel(item.tecnica, personagem, sistema) || papelDaTecnica(item.tecnica) !== 'golpe') continue
    const pedidoCom = (alvos: readonly PedidoDeAlvo[]): PedidoDeAcao => pedidoDoItem(item, alvos)
    const golpe = golpeNosAlvos(vez, item.tecnica, null, alvo, pedidoCom)
    if (golpe !== null) lista.push({ ...golpe, cartaoId: item.tecnica.cartao.id, armaId: null, ...noMapaDaTecnica(vez, item.tecnica, null, alvo, pedidoCom) })
  }
  return lista
}

/** B7: o alcance da técnica (ou do item) no mapa e como refazê-la nos alvos que a área (ou o alcance) deixa. Sem mapa: nada. */
function noMapaDaTecnica(vez: VezDoRobo, tecnica: TecnicaNoMenu, arma: ArmaDaFicha | null, alvo: Lutador, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): Pick<GolpeCandidato, 'alcance' | 'naArea' | 'salta'> {
  const pecas = pecasDoCartao(tecnica.cartao)
  const alcance = alcanceDoCandidato(vez, tecnica.cartao, grupoDoCartao(tecnica.cartao.id), alvo.vaga.tokenId, aliadoNaAreaDe(pecas))
  if (alcance === null) return {}
  const forma = pecas?.alvo.forma
  const divide = forma !== undefined && forma.tipo === 'varios' && forma.dividirDano === true
  const segundo = pecas?.dano?.segundoGolpe
  const escolhe: { escolhe?: true } = segundo?.salta?.escolhe === true ? { escolhe: true } : {}
  const salta = segundo?.salta === undefined ? {} : { salta: { fracao: segundo.fracao, casas: segundo.salta.casas, saltos: segundo.salta.saltos, ...escolhe } }
  return { alcance, ...salta, naArea: (alvos, onde) => golpeNosLutadores(vez, tecnica, arma, alvos, alvos[0] ?? null, divide, (pedidos) => comOnde(pedidoCom(pedidos), onde)) }
}

/**
 * B5 (`trocarAlvo`): a regra aceita o golpe de alvo escolhido neste inimigo (ele não tem o "Não pode ser alvo"). L6 (PRO):
 * nem quem mira (`quemMiraTokenId`) está provocado por outro ("Só mira quem pôs"); a mesma regra do host.
 */
function podeSerAlvo(turnos: TurnosDaCena, lutador: Lutador, quemMiraTokenId: string): boolean {
  if (motivoDoNaoAlvo(turnos.selos, lutador.vaga.tokenId, { area: false, ajuda: false }) !== null) return false
  return motivoDoProvocado(turnos.selos, quemMiraTokenId, lutador.copia.id, () => null) === null
}

/**
 * B5 (`variosAlvos`): os alvos do golpe: o escolhido e, na técnica "vários (até N)", os inimigos seguintes do mais ferido
 * ao menos até N (com `trocarAlvo`, sem os que não podem ser alvo). `divide` = o dano se divide entre eles. Sem a opção,
 * ou de outra forma, só o escolhido, como antes.
 */
function alvosDoGolpe(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao'], alvo: Lutador): { alvos: Lutador[]; divide: boolean } {
  const forma = pecasDoCartao(cartao)?.alvo.forma
  if (!vez.opcoes.variosAlvos || forma === undefined || forma.tipo !== 'varios' || forma.max <= 1) return { alvos: [alvo], divide: false }
  const outros = vez.inimigos.filter((lutador) => lutador !== alvo && (!vez.opcoes.trocarAlvo || podeSerAlvo(vez.turnos, lutador, vez.carta.tokenId)))
  return { alvos: [alvo, ...outros].slice(0, forma.max), divide: forma.dividirDano === true }
}

/**
 * O golpe da técnica (ou do item) nos alvos dela, com o dano lido em cada um; `null` = a conta não lê o dano no escolhido.
 * Na ordem dos golpes conta a soma dos alvos (B5: a de vários alvos que acerta 3 vale o triplo); a que divide, um só.
 */
function golpeNosAlvos(vez: VezDoRobo, tecnica: TecnicaNoMenu, arma: ArmaDaFicha | null, alvo: Lutador, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): Pick<GolpeCandidato, 'dano' | 'pedido' | 'noPrincipal'> | null {
  const { alvos, divide } = alvosDoGolpe(vez, tecnica.cartao, alvo)
  return golpeNosLutadores(vez, tecnica, arma, alvos, alvo, divide, pedidoCom)
}

/**
 * B9b (f), B10g-2: o gasto "na hora" do acumulador (o requisito A4 com `gasta` e `ate`: quem usa escolhe de `nivel` até o
 * teto, no máximo o que tem; sem resposta, o host lê o teto). Só os que têm escolha (teto acima do mínimo).
 */
function gastosNaHora(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): { chave: string; minimo: number; teto: number; acumulador: Referencia }[] {
  const definicoes = acumuladoresDoPersonagem(vez.personagem)
  return requisitosParaUsar(cartao).flatMap((requisito) => {
    if (requisito.tipo !== 'contador' || requisito.gasta !== true || requisito.ate === undefined || requisito.nao === true) return []
    const { acumulador } = requisito
    const def = definicoes.find((candidato) => candidato.id === acumulador.id || mesmoNome(candidato.nome, acumulador.nome))
    const teto = def === undefined ? 0 : Math.min(requisito.ate, nivelDoAcumulador(vez.combate, def.id))
    return teto > requisito.nivel ? [{ chave: chaveDaResposta(requisito.id), minimo: requisito.nivel, teto, acumulador }] : []
  })
}

/** B9b (f): o que o pedido gasta dos acumuladores na hora, pela resposta dele (um número entre o mínimo e o teto), senão o teto. */
function gastosDoPedido(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao'], respostas: RespostasDoPedido | undefined): GastoDoAcumulador[] {
  return gastosNaHora(vez, cartao).map(({ chave, minimo, teto, acumulador }) => {
    const resposta = respostas?.[chave]
    return { acumulador, n: typeof resposta === 'number' && resposta >= minimo && resposta <= teto ? resposta : teto }
  })
}

/** B9b (f): o dano que o gasto soma no golpe (o acumulador "pelo que gastou", `bonusDoGasto`, a mesma conta do host). */
function danoDoGastoNaHora(vez: VezDoRobo, gastos: readonly GastoDoAcumulador[]): number {
  return gastos.length === 0 ? 0 : bonusDoGasto(acumuladoresDoPersonagem(vez.personagem), gastos).reduce((soma, parte) => soma + parte.delta, 0)
}

/**
 * B9b (f), B10g-2, a Esperta: o acumulador de gasto "na hora" vai inteiro (o teto, a resposta de partida) só quando o
 * golpe com ele derruba o principal (o dano cru contra o que falta para cair); senão, as respostas que gastam o mínimo e
 * guardam a carga para o abate. `null` = nada a guardar (sem gasto na hora, sem principal, ou derruba).
 */
function gastoGuardado(vez: VezDoRobo, tecnica: TecnicaNoMenu, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, principal: Lutador | null, respostas: RespostasDoPedido | undefined): Record<string, number> | null {
  const naHora = gastosNaHora(vez, tecnica.cartao)
  if (naHora.length === 0 || principal === null) return null
  const valor = danoNoAlvo(tecnica, formula, principal, respostas)
  const falta = quantoFaltaParaCair(principal.copia, vez.sistema, vez.opcoes.escudoAcimaDoMaximo)
  if (valor !== null && falta !== null && danoNoTeto(valor + danoDoGastoNaHora(vez, gastosDoPedido(vez, tecnica.cartao, respostas))) >= falta) return null
  return Object.fromEntries(naHora.map((gasto) => [gasto.chave, gasto.minimo]))
}

/** O golpe nos `alvos`, com o dano lido em cada um; `null` = a conta não lê o dano no `principal` (ou não sobrou alvo). B7: a área usa este. */
function golpeNosLutadores(vez: VezDoRobo, tecnica: TecnicaNoMenu, arma: ArmaDaFicha | null, alvos: readonly Lutador[], principal: Lutador | null, divide: boolean, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): Pick<GolpeCandidato, 'dano' | 'pedido' | 'noPrincipal'> | null {
  // As respostas que vão no pedido (as mesmas com qualquer alvo): a da tabela à mão muda o dano lido (B10f).
  const semAlvos = pedidoCom([])
  const respostas = semAlvos.tipo === 'habilidade' ? semAlvos.respostas : undefined
  // B10g ("Ficou da B10f" (a)): a bala do pedido entra na conta, como o host a lê (`balaDaArma` pelo `balaId`).
  const bala = semAlvos.tipo === 'habilidade' && semAlvos.balaId !== undefined && arma !== null ? balaDaArma(arma, semAlvos.balaId) : null
  // B9b (f), B10g-2: o dano do acumulador "pelo que gastou" que o gasto na hora do pedido leva (sem resposta, o teto), como o
  // host; a Esperta guarda a carga (o mínimo) quando o teto não derruba o principal (`gastoGuardado`).
  const semGasto = { personagem: vez.personagem, sistema: vez.sistema, arma, bonusDaBatalha: vez.bonus, ...(bala === null ? {} : { bala }) }
  const guardado = vez.opcoes.estrategia === 'esperta' ? gastoGuardado(vez, tecnica, semGasto, principal, respostas) : null
  const respostasDoGasto = guardado === null ? respostas : { ...(respostas ?? {}), ...guardado }
  const formula = semGasto
  const doGasto = danoDoGastoNaHora(vez, gastosDoPedido(vez, tecnica.cartao, respostasDoGasto))
  const pedidos: PedidoDeAlvo[] = []
  const lidos: { lutador: Lutador; dano: number }[] = []
  for (const lutador of alvos) {
    const valor = danoNoAlvo(tecnica, formula, lutador, respostas)
    if (valor === null) {
      if (lutador === principal) return null
      continue
    }
    const dano = danoNoTeto(valor + doGasto)
    pedidos.push({ tokenId: lutador.vaga.tokenId, dano })
    lidos.push({ lutador, dano })
  }
  if (pedidos.length === 0) return null
  const feito = pedidoCom(pedidos)
  const pedido = guardado !== null && feito.tipo === 'habilidade' ? { ...feito, respostas: respostasDoGasto } : feito
  const esperta = vez.opcoes.estrategia === 'esperta'
  // B10b ("Ficou da L10" (e)), a Esperta: as respostas que vão no pedido (a paga de mais dano, o Imbuir) dão o tipo e somam
  // o "+N" delas em cada alvo, como o host (`somaDasRespostas` em `lancarGolpe`). A Simples segue pelo dano cru.
  const tipos = esperta ? tiposDoGolpeDoRobo(tecnica.cartao, respostas ?? (cartaoMontado(tecnica.cartao) ? respostasPadrao(tecnica.cartao) : undefined)) : []
  const daResposta = esperta ? somaDasRespostas(tecnica.cartao, respostas) : 0
  // B10h (B9b (j), a 2ª metade), a Esperta: o "Só se" (L4) de cada alvo multiplica e soma só no alvo que cumpre, como o host.
  const soSe = esperta ? soSeDoGolpe(vez, tecnica.cartao) : null
  // O peso de cada alvo na ordem dos golpes: o dano cru (Simples) ou o que chega nele (B9 (b), a Esperta).
  const pesos = lidos.map(({ lutador, dano }) => pesoNoAlvo(vez, lutador, tecnica.cartao.nome, tipos, comOSoSe(soSe, lutador, dano + daResposta)))
  const dano = divide ? (pesos[0] ?? 0) : pesos.reduce((soma, peso) => soma + peso, 0)
  // B9b (j): com mais de um alvo, o peso no principal vai à parte, para o abate (`abateDaVez`) não contar os outros.
  const doPrincipal = lidos.findIndex(({ lutador }) => lutador === principal)
  const noPrincipal = pesos[doPrincipal]
  return lidos.length > 1 && noPrincipal !== undefined ? { dano, pedido, noPrincipal } : { dano, pedido }
}

/** B10h: o que os extras com "Só se" dão num alvo (os que ele cumpre multiplicam e somam o "+N"). */
type SoSeNoAlvo = (alvo: Lutador) => { extras: number[]; soma: number }

/**
 * B10h ("Segue na 20c" da B10g-2 = B9b (j), a 2ª metade), a Esperta: os extras com "Só se" (L4) da técnica montada,
 * conferidos em cada alvo com o retrato dos requisitos daquele alvo só, como o host (`multiplicadoresNoGolpe` em
 * `lib/batalha/golpe.ts`). O robô vê tudo (é o mestre na luta de teste, `AUTOR_DO_ROBO`). O "pelas costas" fica "não sei"
 * (a vista do mapa não tem a frente das fichas): no robô não liga, no host sim. `null` = a técnica sem "Só se".
 */
function soSeDoGolpe(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): SoSeNoAlvo | null {
  const pecas = pecasDoCartao(cartao)
  const condicionais = pecas === null ? undefined : multiplicadoresDasPecas(pecas).soSe
  if (condicionais === undefined) return null
  const lutadores = [...vez.aliados, ...vez.inimigos, ...vez.caidos, ...vez.caidosInimigos]
  const fichaDoToken = new Map(lutadores.map((lutador) => [lutador.vaga.tokenId, lutador.copia.id]))
  const { mapa } = vez
  return (alvo) => {
    const retrato = contextoDosRequisitos({
      personagem: vez.personagem,
      sistema: vez.sistema,
      tokenId: vez.carta.tokenId,
      cartaId: vez.carta.id,
      turnos: vez.turnos,
      personagens: [vez.personagem, ...lutadores.map((lutador) => lutador.copia)],
      personagemDoToken: (tokenId) => fichaDoToken.get(tokenId),
      aliados: new Set(vez.aliados.map((lutador) => lutador.copia.id)),
      ...(mapa === null ? {} : { pegadaDoToken: (tokenId: string) => mapa.pegada(tokenId) }),
      visao: 'tudo',
      alvos: [alvo.vaga.tokenId],
      autorEhMestre: true,
      noTreino: true,
    })
    return extrasNoAlvo(condicionais, (extra) => soSeVale(extra.soSe, retrato))
  }
}

/** B10h: o dano cru no alvo com o "Só se" dele, na ordem do host (`danoQueChega`): o "+N" na base, depois os extras, para baixo. */
function comOSoSe(soSe: SoSeNoAlvo | null, alvo: Lutador, dano: number): number {
  if (soSe === null) return dano
  const { extras, soma } = soSe(alvo)
  return Math.floor(extras.reduce((produto, vezes) => produto * vezes, dano + soma))
}

/** O peso do golpe num alvo: o dano cru na Simples; na Esperta (B9 (b)), o que chega nele com os cortes e o "toma 0". */
function pesoNoAlvo(vez: VezDoRobo, alvo: Lutador, nome: string, tipos: readonly TipoDoGolpe[], dano: number): number {
  if (vez.opcoes.estrategia !== 'esperta') return dano
  return danoEsperado({ turnos: vez.turnos, sistema: vez.sistema, atacante: vez.personagem, atacanteTokenId: vez.carta.tokenId, alvo: alvo.copia, alvoTokenId: alvo.vaga.tokenId, nome, tipos, dano })
}

/** O golpe é o que o app sugere para o NPC: a mesma técnica (ou o Atacar, sem técnica) com a mesma arma. */
function ehOSugerido(golpe: GolpeCandidato, sugestao: SugestaoDoNpc): boolean {
  return golpe.cartaoId === sugestao.cartaoId && golpe.armaId === sugestao.armaId
}

/**
 * Os golpes no alvo, do mais forte ao mais fraco (empate: o que o app sugere
 * para o NPC, depois o Atacar, depois as técnicas na ordem da ficha; a mesma
 * técnica com outra arma só fica a mais forte).
 */
function golpesNoAlvo(vez: VezDoRobo, alvo: Lutador, sugestao: SugestaoDoNpc, crus: GolpeCandidato[] = candidatosNoAlvo(vez, alvo)): GolpeCandidato[] {
  const { mapa } = vez
  // B7: com o mapa, só o que sai da casa de agora (a área já na colocação dela).
  const fichas = mapa === null ? null : fichasDaVez(vez, mapa)
  const ordem = fichas === null ? emOrdem(crus, sugestao) : emOrdem(crus.flatMap((golpe) => golpeDaqui(vez, golpe, fichas) ?? []), sugestao)
  // B10b ("Ficou da L9" (e)): o barrado por requisito (só a Esperta o marca) vai depois dos que saem, na mesma ordem.
  return [...ordem.filter((golpe) => golpe.barrado !== true), ...ordem.filter((golpe) => golpe.barrado === true)]
}

/**
 * B10b ("Ficou da L9" (e) do laboratório), a Esperta: o cartão tem um requisito para usar que falta agora, lido como o menu
 * do jogador o apaga (`motivoDosRequisitosNoMenu`: só o que FALTA; o que pergunta ou não se sabe segue), com os selos de
 * quem usa no retrato. O host confere tudo de novo ao lançar.
 */
function barradoNoMenu(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  if (cartao.requisitos === undefined) return false
  // Bloco 18 (linhas 9 e 9b (e)): o retrato com a ordem (as ligadas), como o do motor.
  const quemUsa = { ...retratoDoDono(vez.personagem, vez.sistema, vez.combate, nomesDosSelos(vez.turnos.selos, vez.carta.tokenId), vez.turnos), tokenId: vez.carta.tokenId }
  return motivoDosRequisitosNoMenu(cartao.requisitos, 'usar', { quemUsa }) !== null
}

/** Os golpes possíveis no alvo, sem ordem e sem olhar o mapa (o Atacar com cada arma, as técnicas e os itens de dano). */
function candidatosNoAlvo(vez: VezDoRobo, alvo: Lutador): GolpeCandidato[] {
  return [...ataquesPesados(vez, alvo), ...tecnicasDeGolpe(vez, alvo)]
}

/** O Atacar no alvo com o peso da estratégia (B9 (b): na Esperta, o que chega nele; os tipos vêm da arma). */
function ataquesPesados(vez: VezDoRobo, alvo: Lutador): GolpeCandidato[] {
  const lista = ataques(vez, alvo.vaga.tokenId)
  if (vez.opcoes.estrategia !== 'esperta') return lista
  return lista.map((golpe) => {
    const arma = vez.menus.find((menu) => menu.arma !== null && menu.arma.id === golpe.armaId)?.arma ?? null
    const respostas = golpe.pedido.tipo === 'atacar' ? golpe.pedido.respostas : undefined
    return { ...golpe, dano: pesoNoAlvo(vez, alvo, arma?.nome ?? '', tiposDoGolpeDoRobo(arma, respostas), golpe.dano) }
  })
}

/** Do mais forte ao mais fraco, o sugerido no empate, a mesma técnica com outra arma só a mais forte (ver `golpesNoAlvo`). */
function emOrdem(candidatos: GolpeCandidato[], sugestao: SugestaoDoNpc): GolpeCandidato[] {
  // `sort` é estável: no empate que sobra fica a ordem de cima (Atacar, depois a ficha).
  const ordenados = candidatos.sort((a, b) => b.dano - a.dano || Number(ehOSugerido(b, sugestao)) - Number(ehOSugerido(a, sugestao)))
  const vistas = new Set<string>()
  const golpes: GolpeCandidato[] = []
  for (const candidato of ordenados) {
    if (candidato.cartaoId !== null) {
      if (vistas.has(candidato.cartaoId)) continue
      vistas.add(candidato.cartaoId)
    }
    golpes.push(candidato)
  }
  return golpes
}

/** As técnicas de apoio (cura, ajuda) não mudam com a arma: valem as do primeiro menu. */
function tecnicasDeApoio(vez: VezDoRobo): readonly TecnicaNoMenu[] {
  return vez.menus[0]?.tecnicas ?? []
}

/**
 * Quanto a técnica cura agora, pela conta da regra (`formulaDaCura` com a
 * carga de agora, lida por `lerDano` como a store lê). `null` = a conta não
 * fecha (a regra recusa o pedido sem cobrar) ou a técnica não diz.
 */
function quantoCura(tecnica: TecnicaNoMenu, vez: Pick<VezDoRobo, 'personagem' | 'sistema' | 'combate' | 'bonus'>): number | null {
  const limpeza = limpezaDe(tecnica.cartao)
  if (limpeza === null) return null
  // L4 (FOR, nº 9b): o acumulador de quem usa pelo nome, como a store; o "do alvo" fica `null` (fecha alvo a alvo na store).
  const lida = lerDano(formulaDaCura(limpeza, vez.combate?.carga ?? 0), { personagem: vez.personagem, sistema: vez.sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: vez.bonus, acumuladores: vez.combate?.acumuladores })
  return lida.tipo === 'valor' ? lida.valor : lida.tipo === 'semDano' ? 0 : null
}

/**
 * A cura paga o golpe que ela custa? Só quando devolve pelo menos
 * `CURA_QUE_VALE_O_GOLPE` da vida máxima do ferido. Sem isso, o robô com uma
 * cura pequena e sem limite gastava todas as vezes num colega que não saía do
 * vermelho e nunca batia (fase final, risco 1: de 73% para 6% de vitória).
 * Sem número lido, decide a regra (ela recusa a conta que não fecha).
 */
function curaValeOGolpe(quanto: number | null, ferido: Lutador): boolean {
  return quanto === null || ferido.vida === null || quanto >= ferido.vida.maximo * CURA_QUE_VALE_O_GOLPE
}

/** L9 (ROB): a cura que a Esperta mira pelo recurso (`alvosPeloRecurso`): a de SP, a de Escudo e a que só tira condições. */
function curaPeloRecurso(limpeza: LimpezaAMao): boolean {
  return limpeza.recurso !== undefined || soTiraCondicoes(limpeza)
}

/**
 * L9 (ROB), a Esperta: os aliados de pé (do mais ferido ao menos) em quem a cura pelo recurso dela (`curaPeloRecurso`)
 * vale. SP: em quem o SP não paga o golpe de mais dano da ficha. Escudo: em quem está sem Escudo (o inimigo do robô mira o
 * mais ferido, a regra da sugestão do NPC: é quem vai apanhar). Só tirar condições (cura 0, sem o "só cura"): em quem tem
 * condição negativa que ela tira. A de SP ou Escudo que a conta diz que não devolve nada não sai.
 */
function alvosPeloRecurso(vez: VezDoRobo, limpeza: LimpezaAMao, quanto: number | null): Lutador[] {
  const naoDevolve = quanto !== null && quanto <= 0
  if (limpeza.recurso === 'sp') return naoDevolve ? [] : vez.aliados.filter((aliado) => spNaoPagaOMelhor(vez, aliado))
  if (limpeza.recurso === 'escudo') return naoDevolve ? [] : primeiroOsMirados(vez, vez.aliados.filter((aliado) => semEscudo(vez, aliado.copia, quanto)))
  return vez.aliados.filter((aliado) => selosQueALimpezaTira(vez.turnos.selos, aliado.vaga.tokenId, limpeza.tira).some((selo) => seloNegativo(selo)))
}

/**
 * B10e (L9 (f), a outra metade), a Esperta: o Escudo vai primeiro em quem o inimigo mira de fato. O alvo que o app sugere a
 * cada inimigo (`sugestaoParaNpc`) é o mais ferido, a mesma ordem de `aliados`, a não ser que ele esteja provocado ("Só mira
 * quem pôs", `provocacaoDe`): então mira quem o provocou, que passa à frente. O empate de vida segue a ordem das vagas
 * (a sugestão segue a das cartas): mudar isso trocaria lutas que o guarda já fixou, sem ganho que se meça.
 */
function primeiroOsMirados(vez: VezDoRobo, aliados: readonly Lutador[]): Lutador[] {
  const provocadores = new Set(vez.inimigos.flatMap((inimigo) => provocacaoDe(vez.turnos.selos, inimigo.vaga.tokenId)?.personagemId ?? []))
  const mirado = (aliado: Lutador): boolean => provocadores.has(aliado.vaga.personagemId)
  return [...aliados.filter(mirado), ...aliados.filter((aliado) => !mirado(aliado))]
}

/** L9 (ROB): o SP de agora (abaixo do máximo) não paga o golpe de mais dano da ficha: o robô pelo menu dele, o colega pelas peças. */
function spNaoPagaOMelhor(vez: VezDoRobo, aliado: Lutador): boolean {
  const recurso = recursoDoCusto(vez.sistema, 'sp')
  const sp = recurso === null ? null : vidaDoPersonagem(aliado.copia, recurso)
  if (sp === null || sp.atual >= sp.maximo) return false
  return (aliado.vaga.tokenId === vez.carta.tokenId ? spDoMelhorGolpeDoMenu(vez) : spDoMelhorGolpeDasPecas(aliado.copia)) > sp.atual
}

/** L9 (ROB): o SP do golpe de mais dano do menu, pago ou não agora (o motivo do SP curto não conta: é ele que se mede). */
function spDoMelhorGolpeDoMenu(vez: VezDoRobo): number {
  let maior = Number.NEGATIVE_INFINITY
  let custo = 0
  for (const { tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if (!legivel(tecnica) || papelDaTecnica(tecnica, true) !== 'golpe' || tecnica.dano.tipo !== 'valor' || tecnica.dano.valor <= maior) continue
      maior = tecnica.dano.valor
      custo = tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
    }
  }
  return custo
}

/** L9 (ROB): o SP "ao usar" fixo da técnica de maior dano fixo da ficha do colega (como `golpeMaisForteDaFicha` lê). */
function spDoMelhorGolpeDasPecas(personagem: Personagem): number {
  let maior = 0
  let custo = 0
  for (const cartao of personagem.abas[ABA_DAS_TECNICAS] ?? []) {
    const pecas = pecasDoCartao(cartao)
    const dano = danoFixoDasPecas(pecas)
    if (pecas === null || dano <= maior) continue
    maior = dano
    custo = pecas.custos.reduce((soma, parte) => soma + (parte.recurso === 'sp' && parte.quando === 'aoUsar' && 'fixo' in parte.quanto ? parte.quanto.fixo : 0), 0)
  }
  return custo
}

/**
 * L9 (ROB): a ficha está sem Escudo de pé (o sistema sem Escudo: não). B10b ("Ficou da L9" (f)): o que sobra conta, então
 * o Escudo abaixo do que a técnica dá (`quanto`) também é "sem Escudo" (1 de Escudo não segura o golpe); sem `quanto`, só o 0.
 * B10f ("Ficou da B10e" (a)): o Escudo como o motor o guarda (`escudoDeAgora`): o que a Barreira pôs acima do máximo conta.
 * R1 (bloco 15): só com a opção `escudoAcimaDoMaximo`; desligada, o Escudo até o máximo, como antes da B10f.
 */
function semEscudo(vez: VezDoRobo, personagem: Personagem, quanto: number | null): boolean {
  const escudo = escudoDeAgora(personagem, vez.sistema, vez.opcoes.escudoAcimaDoMaximo)
  return escudo !== null && (escudo <= 0 || (quanto !== null && escudo < quanto))
}

/**
 * As curas: cada técnica que cura, nos feridos do lado dele (abaixo de
 * `VIDA_QUE_PEDE_CURA`), do mais ferido ao menos. A que só vale "em si" (a
 * montada), só nele. A que custa o golpe da vez: nas rodadas de preparo, ou
 * com o ferido abaixo de `VIDA_CRITICA`, e só se devolve vida que pague o
 * golpe (`curaValeOGolpe`).
 */
function curas(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema, carta } = vez
  const esperta = vez.opcoes.estrategia === 'esperta'
  const feridos = vez.aliados.filter((aliado) => aliado.proporcao < VIDA_QUE_PEDE_CURA)
  // L9 (ROB): a Esperta também cura sem ferido (o SP, o Escudo, o tirar condições têm alvo próprio).
  if (feridos.length === 0 && !esperta) return []
  const preparo = preparoDaVez(vez)
  const lista: PedidoDeAcao[] = []
  // B5 (`consumiveis`): o item que cura vem depois das técnicas, com a mesma regra: entra no lugar da cura que falta.
  const candidatas = [
    ...tecnicasDeApoio(vez).map((tecnica) => ({ tecnica, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoForaDoGolpe(vez, tecnica, alvos) })),
    ...vez.itens.map((item) => ({ tecnica: item.tecnica, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoDoItem(item, alvos) })),
  ]
  for (const { tecnica, pedidoCom } of candidatas) {
    if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica) !== 'cura') continue
    const soEmMim = pecasDoCartao(tecnica.cartao)?.alvo.quem === 'si'
    const pesa = custaOGolpe(tecnica.acao)
    const semPerderOGolpe = preparo || !pesa
    // L9 (ROB), a Esperta: a cura pelo recurso dela (o SP, o Escudo, o só tirar condições) vai em quem precisa daquilo.
    const limpeza = limpezaDe(tecnica.cartao)
    if (esperta && limpeza !== null && curaPeloRecurso(limpeza)) {
      if (!semPerderOGolpe) continue
      const alvos = alvosPeloRecurso(vez, limpeza, quantoCura(tecnica, vez)).filter((aliado) => !soEmMim || aliado.vaga.tokenId === carta.tokenId)
      for (const alvo of alvos.slice(0, ALVOS_DA_CURA_MAX)) lista.push(pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }]))
      continue
    }
    // A conta da cura só com ferido (a Esperta chega aqui sem ferido também): ela é a parte cara da cura.
    if (feridos.length === 0) continue
    const quanto = quantoCura(tecnica, vez)
    // A cura que a conta diz que não devolve nada não vale nem a ação livre.
    if (quanto !== null && quanto <= 0) continue
    const alvos = feridos.filter(
      (ferido) => (!soEmMim || ferido.vaga.tokenId === carta.tokenId) && (semPerderOGolpe || ferido.proporcao < VIDA_CRITICA) && (!pesa || curaValeOGolpe(quanto, ferido)),
    )
    for (const alvo of alvos.slice(0, ALVOS_DA_CURA_MAX)) lista.push(pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }]))
  }
  return lista
}

/**
 * B5 (`reviver`): a técnica de reviver (e, com `consumiveis`, o item) no primeiro aliado caído, na ordem das vagas. Vem
 * antes de tudo na vez: um aliado de volta vale mais que a cura de quem está de pé. O custo e a ação, a regra confere.
 */
function revives(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema } = vez
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema) || !temReviver(tecnica.cartao)) continue
    // L6 (LAD): o Erguer (o reviver com o "Luta por quem pôs") vai no inimigo caído; o reviver de sempre, no aliado.
    const caido = seloQueEncanta(vez, tecnica.cartao) ? vez.caidosInimigos[0] : vez.caidos[0]
    if (caido !== undefined) lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: caido.vaga.tokenId, dano: null }]))
  }
  const caido = vez.caidos[0]
  if (caido === undefined) return lista
  const alvos: readonly PedidoDeAlvo[] = [{ tokenId: caido.vaga.tokenId, dano: null }]
  for (const item of vez.itens) {
    if (utilizavel(item.tecnica, personagem, sistema) && temReviver(item.tecnica.cartao)) lista.push(pedidoDoItem(item, alvos))
  }
  return lista
}

/**
 * B9b (e), B10g-2: o quanto a forma muda a ficha, pela prévia que a tira Transformação mostra ("FOR 160 → 190"): a soma
 * de `para - de` de cada número. Na troca, a prévia já desliga a do mesmo grupo, então a soma é o que a nova dá A MAIS
 * que a ligada (decisão do Claude 20: a mesma conta da tela, sem peso por atributo).
 */
function quantoAFormaDa(forma: Pick<FormaNoMenu, 'numeros'>): number {
  return forma.numeros.reduce((soma, numero) => soma + numero.para - numero.de, 0)
}

/**
 * B9b (e), B10g-2, a Esperta: a forma ligada cujo custo por turno em SP (com o lembrete dele esperando) deixaria a ficha
 * sem SP para o golpe: hoje algum golpe de SP que não é da forma cabe, e depois de pagar nenhum cabe. Aí o robô não paga o
 * lembrete (`respostasDoLembrete`) e desfaz a forma na vez (`formas`), que é ação livre. `null` = nenhuma.
 */
function formaQueTiraOSpDoGolpe(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): string | null {
  const recursoSp = sistema.recursos.find((recurso) => recurso.tom === 'energia' && recurso.atualEMaximo === true)
  const sp = recursoSp === undefined ? null : vidaDoPersonagem(personagem, recursoSp)
  if (sp === null) return null
  const custos = tecnicasNoMenu(personagem, sistema, combate, null, null).flatMap((tecnica) =>
    tecnica.forma === undefined && tecnica.dano.tipo !== 'semDano' && tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' && tecnica.custo.valor > 0 ? [tecnica.custo.valor] : [],
  )
  const maisBarato = Math.min(...custos)
  if (!Number.isFinite(maisBarato) || sp.atual < maisBarato) return null
  for (const { cartao, custo } of formasComCustoPorTurno(personagem, sistema)) {
    // Transformações (M1, D12): a forma que não deixa desligar antes do fim da batalha não se desfaz (o motor recusaria).
    if (custo.recurso !== 'sp' || motivoDaFormaTravada(cartao, cartao.nome) !== null) continue
    const esperando = (combate?.lembretes ?? []).some((lembrete) => lembrete.cartaoId === cartao.id && ehLembreteDoCustoDaForma(lembrete))
    if (esperando && sp.atual - custo.valor < maisBarato) return cartao.id
  }
  return null
}

/**
 * B9b (e), B10g-2: a forma do mestre ("o mestre decide os números") com os números de partida: os modificadores que o
 * cartão guarda (a última decisão, ou os que a ficha escreveu). Sem eles, o robô não a pede (decisão 9: pula com motivo).
 */
function temOsNumerosDePartida(cartao: Pick<CartaoDaFicha, 'modificadores'>): boolean {
  return cartao.modificadores.length > 0
}

/**
 * As formas que ele ativa: desligada, sem motivo que a apague (ação, usos,
 * custo, ordem das partes). A que troca outra forma ligada do grupo, só na
 * Esperta e só quando a nova dá mais (B9b (e)); a do mestre, só com os
 * números de partida (quem decide é a luta de teste, `decisoesDasFormasDoMestre`,
 * ou o mestre da Arena). A que custa o golpe, só na rodada de preparo.
 */
function formas(vez: VezDoRobo): PedidoDeAcao[] {
  if (vez.acoes === null) return []
  const preparo = preparoDaVez(vez)
  const esperta = vez.opcoes.estrategia === 'esperta'
  const lista: PedidoDeAcao[] = []
  // B9b (e), a Esperta: desfaz (ação livre) a forma cujo custo desta vez tiraria o SP do golpe; o lembrete dela esperou.
  const desfazer = esperta ? formaQueTiraOSpDoGolpe(vez.personagem, vez.sistema, vez.combate) : null
  if (desfazer !== null) lista.push({ tipo: 'destransformar', cartaoId: desfazer })
  for (const forma of formasNoMenu(vez.personagem, vez.sistema, vez.acoes, vez.combate)) {
    if (forma.ligada || forma.motivo !== null) continue
    if (forma.troca.length > 0 && !(esperta && quantoAFormaDa(forma) > 0)) continue
    if (formaDecididaPeloMestre(forma.cartao) && !temOsNumerosDePartida(forma.cartao)) continue
    if (custaOGolpe(forma.acaoDaFicha) && !preparo) continue
    lista.push({ tipo: 'transformar', cartaoId: forma.cartao.id, acao: forma.acaoDaFicha, trocarImagem: false })
  }
  // Migração das habilidades (P4): a técnica montada que sobe a Parte da forma ligada (o efeito "sobe a Parte"). O menu já
  // apaga a que não sobe (`motivo`: forma desligada, última Parte); a store a troca pelo Ativar da Parte seguinte.
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (pecasDoCartao(tecnica.cartao)?.efeitos.some((efeito) => efeito.tipo === 'sobeDeParte') !== true || !utilizavel(tecnica, vez.personagem, vez.sistema)) continue
    lista.push(pedidoForaDoGolpe(vez, tecnica, []))
  }
  return lista
}

/**
 * B9b (e), B10g-2: na luta sem mestre (a de teste e a do site), a forma do mestre que o robô pediu liga com os números de
 * partida: a decisão é a que o cartão já guarda (os modificadores, sem habilidade nova). Só as pendências das fichas do
 * robô (`doRobo`, pelo token); a forma sem os números nunca chega aqui (o robô não a pede).
 */
export function decisoesDasFormasDoMestre(turnos: Pick<TurnosDaCena, 'formasPendentes'>, personagens: readonly Personagem[], doRobo: (tokenId: string) => boolean): { pendenteId: string; decisao: DecisaoDaForma }[] {
  return (turnos.formasPendentes ?? []).flatMap((pendente) => {
    if (!doRobo(pendente.tokenId)) return []
    const personagem = personagens.find((candidato) => candidato.id === pendente.personagemId)
    const cartao = personagem === undefined ? null : cartaoPorId(personagem, pendente.cartaoId)
    if (cartao === null || !temOsNumerosDePartida(cartao)) return []
    return [{ pendenteId: pendente.id, decisao: { mods: cartao.modificadores.map((mod) => ({ atributo: mod.atributo, delta: mod.delta })), habilidade: null } }]
  })
}

/** O nome do selo que a técnica deixa em quem acerta (o da mira, ou o das peças); `null` = nenhum que o robô consiga conferir. */
function seloQueFica(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): string | null {
  const daMira = seloDaMira(cartao, sistema)
  if (daMira !== null) return daMira.nome
  const pecas = pecasDoCartao(cartao)
  // Migração das habilidades (P5): o selo pelas respostas tem nome fixo (as respostas mudam só os turnos e o atributo).
  return pecas === null ? null : (seloDasPecas(pecas)?.nome ?? mecanicaDoCartao(cartao)?.seloDasRespostas?.nome ?? null)
}

/** A ficha já tem o selo desta técnica (pelo cartão que o pôs, ou pelo nome). */
function temOSelo(turnos: TurnosDaCena, tokenId: string, cartaoId: string, nome: string | null): boolean {
  return selosDoToken(turnos.selos, tokenId).some((selo) => selo.cartaoId === cartaoId || (nome !== null && selo.nome === nome))
}

/**
 * O selo que a técnica deixa de verdade, como o golpe o monta (`lancarGolpe`
 * em `lib/batalha/golpe.ts`): o da mecânica (as peças, ou a tabela à mão)
 * vence o da mira, e a montada sem peça de selo sai sem selo.
 */
function seloQueOGolpePoe(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): SeloDoGolpe | null {
  const daMecanica = seloDaMecanica(cartao)
  if (daMecanica !== null) return daMecanica
  return cartaoMontado(cartao) ? null : seloDaMira(cartao, sistema)
}

/**
 * A ajuda muda alguma conta da batalha? Só pelo selo dela: o que soma em
 * atributo, no dano ou na reação (`mods`), o que tira vida por vez e o que tem
 * regra pelo nome (`condicoes.ts`: Atordoado trava a vez, Cego zera a
 * Percepção). O selo só de rótulo (o "Fortalecido" de uma peça, sem número) e
 * a ajuda sem selo não mudam nada: são um nome na ficha.
 */
function ajudaComEfeito(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): boolean {
  // Migração das habilidades (P5): o selo das respostas sai sem o número aqui (a resposta e a ficha só no golpe), mas soma
  // no atributo perguntado e reforça o Atacar do dono: muda conta.
  const linha = mecanicaDoCartao(cartao)
  if (linha?.seloDasRespostas?.mod !== undefined || linha?.ataqueBasico !== undefined) return true
  const selo = seloQueOGolpePoe(cartao, sistema)
  if (selo === null) return false
  return (selo.mods ?? []).length > 0 || danoPorVezDoSelo(selo) !== null || comportamentoDoSelo(selo.nome) !== null
}

/**
 * As ajudas: o Buff (nele; a montada "nos aliados", nele e depois nos colegas)
 * e o Debuff sem dano (nos inimigos, do mais ferido ao menos), na primeira
 * ficha que ainda não tem o selo da técnica. Sem selo para conferir, o robô
 * não sabe se a ajuda já vale: só abre a luta com ela (rodada 1, antes de
 * tudo, e nunca a de uso livre). A que custa o golpe, só na rodada de preparo.
 * A que não muda conta nenhuma (`ajudaComEfeito`) fica de fora enquanto há
 * golpe para dar (`haGolpe`): ela gastava o golpe da vez e o SP da técnica, e
 * o lado dele caía de 96 para 81 vitórias em 100 lutas (semente 7).
 */
/**
 * L3 do laboratório (GUA): a técnica põe a condição com a guarda (a parte do dano de quem tem vai para quem pôs), lida
 * como a store a lê (`pedidoComACondicao`: a criada na técnica, o catálogo, a de fábrica). O robô a põe num colega, nunca
 * nele: guardar a si mesmo não muda nada.
 */
function seloQueGuarda(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  const selo = seloQueOGolpePoe(cartao, vez.sistema)
  return selo !== null && pedidoComACondicao(selo, vez.catalogo, vez.personagem.id).regras?.guarda !== undefined
}

/**
 * L6 do laboratório (ACO): a técnica põe a condição que dá ações na vez (a Pressa: +1 Simples), lida como a store a lê. O
 * robô a põe num colega (a vez dele vem depois; em si, a de 1 turno acabaria no fim da própria vez), como a guarda.
 */
function seloQueApressa(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  const selo = seloQueOGolpePoe(cartao, vez.sistema)
  const acoes = selo === null ? undefined : pedidoComACondicao(selo, vez.catalogo, vez.personagem.id).regras?.acoes
  return acoes !== undefined && ((acoes.simples ?? 0) > 0 || (acoes.bonus ?? 0) > 0 || (acoes.mov ?? 0) > 0)
}

/** L6 do laboratório (LAD): a técnica põe a condição com o "Luta por quem pôs" (o Encantar, o Erguer), lida como a store a lê. */
function seloQueEncanta(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  const selo = seloQueOGolpePoe(cartao, vez.sistema)
  return selo !== null && pedidoComACondicao(selo, vez.catalogo, vez.personagem.id).regras?.bloqueios?.includes('lutaPorQuemPos') === true
}

/** L6 (LAD): o maior dano fixo entre as técnicas da ficha (o "que mais bate" do Encantar); fórmula com atributo conta 0. */
function golpeMaisForteDaFicha(personagem: Personagem): number {
  let maior = 0
  for (const cartao of personagem.abas[ABA_DAS_TECNICAS] ?? []) maior = Math.max(maior, danoFixoDasPecas(pecasDoCartao(cartao)))
  return maior
}

/** O dano fixo das peças (o número, ou a fórmula que é só um número); fórmula com atributo, sem dano ou sem peças: 0. */
function danoFixoDasPecas(pecas: MecanicaV1 | null): number {
  const base = pecas?.dano?.base
  const valor = base === undefined ? 0 : 'fixo' in base ? base.fixo : 'formula' in base ? Number(base.formula) : 0
  return Number.isFinite(valor) ? valor : 0
}

function ajudas(vez: VezDoRobo, haGolpe: boolean): PedidoDeAcao[] {
  const { personagem, sistema, turnos, eu } = vez
  const preparo = preparoDaVez(vez)
  const abrindo = turnos.rodada === 1 && vez.golpesNaVez === 0
  const meus = eu === undefined ? [] : [eu]
  const colegas = vez.aliados.filter((aliado) => aliado !== eu)
  const lista: PedidoDeAcao[] = []
  // B5 (`consumiveis`): o item de condição sem dano (a Granada de Clarão) sai como o Debuff sem dano, o de reforço (o Tônico
  // de Guerra) como o Buff, depois das técnicas.
  const candidatas = [
    // L9 (ROB): a Esperta lê o papel pelas peças (`papelDaTecnica` com a estratégia).
    ...tecnicasDeApoio(vez).map((tecnica) => ({ tecnica, papel: papelDaTecnica(tecnica, vez.opcoes.estrategia === 'esperta'), pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoForaDoGolpe(vez, tecnica, alvos) })),
    ...vez.itens.map((item) => ({ tecnica: item.tecnica, papel: papelDoItem(item.tecnica, sistema), pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoDoItem(item, alvos) })),
  ]
  for (const { tecnica, papel, pedidoCom } of candidatas) {
    if (!utilizavel(tecnica, personagem, sistema)) continue
    if (papel !== 'ajuda' && papel !== 'debuff') continue
    if (custaOGolpe(tecnica.acao) && !preparo) continue
    const guarda = papel === 'ajuda' && seloQueGuarda(vez, tecnica.cartao)
    const apressa = papel === 'ajuda' && seloQueApressa(vez, tecnica.cartao)
    // L6 (LAD): o Encantar vale a vez (um inimigo a menos e um colega a mais), com 2 ou mais inimigos de pé: o último não teria em quem bater.
    const encanta = papel === 'debuff' && vez.inimigos.length >= 2 && seloQueEncanta(vez, tecnica.cartao)
    if (haGolpe && !guarda && !apressa && !encanta && !ajudaComEfeito(tecnica.cartao, sistema)) continue
    const nomeDoSelo = seloQueFica(tecnica.cartao, sistema)
    if (nomeDoSelo === null && (!abrindo || tecnica.tempo.tipo === 'livre')) continue
    const nosAliados = pecasDoCartao(tecnica.cartao)?.alvo.quem === 'aliados'
    // L6 (LAD): o Encantar vai no inimigo de pé que mais bate.
    const queMaisBate = encanta ? [...vez.inimigos].sort((a, b) => golpeMaisForteDaFicha(b.copia) - golpeMaisForteDaFicha(a.copia)) : vez.inimigos
    const candidatos = papel === 'debuff' ? queMaisBate : guarda || apressa ? colegas : nosAliados ? [...meus, ...colegas] : meus
    const alvo = candidatos.find((lutador) => !temOSelo(turnos, lutador.vaga.tokenId, tecnica.cartao.id, nomeDoSelo))
    if (alvo === undefined) continue
    const pedido = papel === 'debuff' ? debuffNoMapa(vez, tecnica, alvo, pedidoCom) : pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }])
    if (pedido !== null) lista.push(pedido)
  }
  return lista
}

/**
 * B9b (EMQ, L4 do laboratório), a Esperta: o dissipar puro (sem dano, só tira condições do inimigo) no inimigo de quem ele
 * tira mais condições positivas (empate: o que mais bate), e nunca em quem perderia uma negativa. A que custa o golpe sai
 * só quando a vez pode trocar o golpe por preparo (sem abate). Com o mapa, pelo mesmo caminho do Debuff sem dano.
 */
function dissipares(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema, turnos } = vez
  const preparo = preparoDaVez(vez)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica, true) !== 'dissipa') continue
    if (custaOGolpe(tecnica.acao) && !preparo) continue
    const tira = limpezaDe(tecnica.cartao)?.tira
    const positivasQueSaem = (lutador: Lutador): number => {
      const saem = selosQueALimpezaTira(turnos.selos, lutador.vaga.tokenId, tira)
      return saem.some(seloNegativo) ? 0 : saem.length
    }
    const comoAlvo = vez.inimigos.map((lutador) => ({ lutador, saem: positivasQueSaem(lutador), bate: golpeMaisForteDaFicha(lutador.copia) })).filter((visto) => visto.saem > 0)
    const alvo = comoAlvo.sort((a, b) => b.saem - a.saem || b.bate - a.bate)[0]?.lutador
    if (alvo === undefined) continue
    const pedido = debuffNoMapa(vez, tecnica, alvo, (alvos) => pedidoForaDoGolpe(vez, tecnica, alvos))
    if (pedido !== null) lista.push(pedido)
  }
  return lista
}

/**
 * B7 (`mapa`; vem da B5b): o Debuff sem dano no mapa. A área (a Granada de Clarão, "raio 2 num ponto") cai na colocação que
 * pega mais inimigos, com o centro (o `ponto` na casa de um inimigo) e a direção, pelo mesmo `golpeDaqui` dos golpes; o de
 * alvo escolhido sai só com o alvo no alcance. Sem mapa, no alvo, como antes. `null` = não alcança da casa de agora.
 */
function debuffNoMapa(vez: VezDoRobo, tecnica: TecnicaNoMenu, alvo: Lutador, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): PedidoDeAcao | null {
  const noAlvo = pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }])
  const { mapa } = vez
  const alcance = alcanceDoCandidato(vez, tecnica.cartao, grupoDoCartao(tecnica.cartao.id), alvo.vaga.tokenId, aliadoNaAreaDe(pecasDoCartao(tecnica.cartao)))
  if (mapa === null || alcance === null) return noAlvo
  const naArea = (alvos: readonly Lutador[], onde: OndeDaArea): Pick<GolpeCandidato, 'dano' | 'pedido'> | null =>
    alvos.length === 0 ? null : { dano: 0, pedido: comOnde(pedidoCom(alvos.map((lutador) => ({ tokenId: lutador.vaga.tokenId, dano: null }))), onde) }
  return golpeDaqui(vez, { dano: 0, pedido: noAlvo, cartaoId: tecnica.cartao.id, armaId: null, alcance, naArea }, fichasDaVez(vez, mapa))?.pedido ?? null
}

/**
 * B5: o papel do item na vez: o da técnica que ele vira (cura, Buff, golpe) e, sem papel, o de condição sem dano que põe
 * selo no inimigo (a Granada de Clarão, que não tem o Tipo Debuff escrito) como o Debuff sem dano.
 */
function papelDoItem(tecnica: TecnicaNoMenu, sistema: SistemaDeRpg): PapelDaTecnica | null {
  const papel = papelDaTecnica(tecnica)
  if (papel !== null) return papel
  return semNumero(tecnica) && limpezaDe(tecnica.cartao) === null && seloQueFica(tecnica.cartao, sistema) !== null ? 'debuff' : null
}

/**
 * L3 do laboratório (FORA, opção `contraAtaque`): a técnica que dá a ação fora da vez (o "Comando: Ataque!" da Mira na
 * Presa): no primeiro colega de pé ("do alvo") ou nele ("de quem usa"). A recarga e o custo seguram a repetição (a regra
 * recusa, e o robô segue para o golpe). A ação guardada sai em `contraDoRobo`, como o contra-ataque.
 */
function comandos(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema, eu } = vez
  const colega = vez.aliados.find((aliado) => aliado !== eu)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema)) continue
    const fora = pecasDoCartao(tecnica.cartao)?.efeitos.find((efeito) => efeito.tipo === 'foraDaVez')
    if (fora === undefined || fora.tipo !== 'foraDaVez') continue
    const alvo = fora.de === 'alvo' ? colega : eu
    if (alvo !== undefined) lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: alvo.vaga.tokenId, dano: null }]))
  }
  return lista
}

/** O maior dano entre as técnicas de golpe que só a recarga segura agora (0 = nenhuma). */
function maiorEmRecarga(vez: VezDoRobo): number {
  const recargas = vez.combate?.recargas
  if (recargas === undefined) return 0
  let maior = 0
  for (const { tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if ((recargas[tecnica.cartao.id] ?? 0) <= 0 || !legivel(tecnica) || tecnica.dano.tipo !== 'valor' || papelDaTecnica(tecnica) !== 'golpe') continue
      maior = Math.max(maior, danoNoTeto(tecnica.dano.valor))
    }
  }
  return maior
}

/**
 * L9 (ROB): o que libera o golpe barrado: a condição em si (pelo nome), a carga do Concentrar, ou a técnica que sobe o
 * acumulador. B10e (L9 (a)): ou o acumulador que sobe "a cada `cada` SP gastos" (`sp` = o SP que falta gastar para o nível),
 * ou o que sobe ao gastar a reação.
 */
type Liberacao =
  | { tipo: 'selo'; nome: string }
  | { tipo: 'carga' }
  | { tipo: 'acumulador'; tecnica: Referencia }
  | { tipo: 'gastaSp'; sp: number; cada: number }
  | { tipo: 'gastaReacao' }

/** L9 (ROB): o mesmo nome, sem acento nem caixa (o nome da condição e da técnica, como o host compara). */
function mesmoNome(a: string, b: string): boolean {
  return normalizar(a).trim() === normalizar(b).trim()
}

/**
 * L9 (ROB): o primeiro requisito em si que falta para o cartão e que o robô sabe preparar: a condição em si que ele não
 * tem, a carga abaixo da pedida, o acumulador abaixo do nível que sobe ao usar uma técnica. `null` = nenhum (o resto
 * dos requisitos, a regra confere).
 */
function oQueLibera(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): Liberacao | null {
  const meus = nomesDosSelos(vez.turnos.selos, vez.carta.tokenId)
  for (const requisito of requisitosParaUsar(cartao)) {
    if (requisito.tipo === 'selo' && requisito.nao !== true && !meus.some((nome) => mesmoNome(nome, requisito.nome))) return { tipo: 'selo', nome: requisito.nome }
    if (requisito.tipo === 'concentracao' && requisito.nao !== true && (vez.combate?.carga ?? 0) < requisito.n) return { tipo: 'carga' }
    if (requisito.tipo !== 'contador' || requisito.nao === true) continue
    const { acumulador } = requisito
    const def = acumuladoresDoPersonagem(vez.personagem).find((candidato) => candidato.id === acumulador.id || mesmoNome(candidato.nome, acumulador.nome))
    const nivel = def === undefined ? 0 : nivelDoAcumulador(vez.combate, def.id)
    if (def === undefined || nivel >= requisito.nivel) continue
    for (const subida of def.sobe) if (subida.quando === 'usaTecnica') return { tipo: 'acumulador', tecnica: subida.tecnica }
    // B10e (L9 (a)): só depois do "ao usar a técnica X" (a ficha que tinha os dois segue igual). As subidas de golpe já sobem
    // batendo e as do inimigo não dependem de quem usa: só o SP e a reação gastos valem um preparo.
    for (const subida of def.sobe) {
      if (subida.quando === 'gastaSp' && subida.cada > 0 && subida.quanto > 0) return { tipo: 'gastaSp', sp: Math.ceil((requisito.nivel - nivel) / subida.quanto) * subida.cada, cada: subida.cada }
      if (subida.quando === 'gastaReacao' && subida.quanto > 0 && vez.combate?.semReacao !== true) return { tipo: 'gastaReacao' }
    }
  }
  return null
}

/** L9 (ROB): o cartão é o da técnica que a referência aponta (pelo id; sem id, pelo nome). */
function ehATecnica(cartao: TecnicaNoMenu['cartao'], referencia: Referencia): boolean {
  return referencia.id !== undefined ? cartao.id === referencia.id : mesmoNome(cartao.nome, referencia.nome)
}

/**
 * L9 (ROB), a Esperta: o preparo pela regra do Concentrar (`VANTAGEM_PARA_ESPERAR`). O golpe de mais dano que só um
 * requisito em si segura agora (`oQueLibera`) vale pelo menos 2x o melhor golpe que sai agora (o primeiro dos `golpes`, em
 * ordem, que não é barrado): o que o libera vem antes. `null` = nada a preparar.
 */
function liberacaoDaVez(vez: VezDoRobo, golpes: readonly GolpeCandidato[]): Liberacao | null {
  const liberacoes = new Map<string, Liberacao>()
  for (const { tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if (!utilizavel(tecnica, vez.personagem, vez.sistema) || papelDaTecnica(tecnica, true) !== 'golpe') continue
      const liberacao = oQueLibera(vez, tecnica.cartao)
      if (liberacao !== null) liberacoes.set(tecnica.cartao.id, liberacao)
    }
  }
  // O robô não confere os requisitos no menu: o golpe barrado está entre os `golpes`, com o mesmo peso dos outros.
  const barrado = golpes.find((golpe) => golpe.cartaoId !== null && liberacoes.has(golpe.cartaoId))
  if (barrado?.cartaoId === undefined || barrado.cartaoId === null) return null
  const agora = golpes.find((golpe) => golpe.cartaoId === null || !liberacoes.has(golpe.cartaoId))?.dano ?? 0
  return barrado.dano >= VANTAGEM_PARA_ESPERAR * agora ? (liberacoes.get(barrado.cartaoId) ?? null) : null
}

/**
 * L9 (ROB): a técnica de apoio que libera (a montada "em si" que põe a condição pedida, ou a que sobe o acumulador), no
 * próprio robô. A que custa o golpe, só na vez de preparo e, a da condição, só se a condição dura até a próxima vez (a de 1
 * turno em si acaba no fim da própria vez: o robô prepararia para sempre sem bater).
 */
function pedidosQueLiberam(vez: VezDoRobo, liberacao: Liberacao): PedidoDeAcao[] {
  // B10e (L9 (a)): o SP e a reação gastos sobem batendo (o golpe vai na frente, `comOPreparoNaFrente`); B10h: sem golpe que
  // os gaste, a técnica de apoio "em si" que os gasta prepara (`gastoEmSiQuePrepara`).
  if (liberacao.tipo === 'gastaSp' || liberacao.tipo === 'gastaReacao') return gastoEmSiQuePrepara(vez, liberacao)
  if (liberacao.tipo !== 'acumulador' && liberacao.tipo !== 'selo') return []
  const preparo = preparoDaVez(vez)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, vez.personagem, vez.sistema) || papelDaTecnica(tecnica, true) === 'golpe') continue
    const pecas = pecasDoCartao(tecnica.cartao)
    if (pecas === null || pecas.alvo.quem !== 'si') continue
    const pesa = custaOGolpe(tecnica.acao)
    if (pesa && !preparo) continue
    if (liberacao.tipo === 'acumulador' ? !ehATecnica(tecnica.cartao, liberacao.tecnica) : !poeACondicaoQueDura(pecas, liberacao.nome, pesa)) continue
    lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: vez.carta.tokenId, dano: null }]))
  }
  return lista
}

/**
 * B10h ("Ficou da B10f" (e) = "Ficou da B10e" (g), a 1ª metade): o acumulador que sobe ao gastar SP (pelo menos `cada`) ou
 * a reação, sem golpe que o gaste (o golpe que gasta vai na frente e prepara batendo): a técnica de apoio "em si" que gasta
 * o SP (o custo dela) ou a reação (pede a reação livre) prepara, a mais barata em SP. A que custa o golpe, só na vez de
 * preparo (`preparoDaVez`), como as outras. `[]` = há golpe que gasta, ou nenhuma técnica em si gasta.
 */
function gastoEmSiQuePrepara(vez: VezDoRobo, liberacao: Extract<Liberacao, { tipo: 'gastaSp' | 'gastaReacao' }>): PedidoDeAcao[] {
  const gasta = (tecnica: TecnicaDoRobo): boolean =>
    liberacao.tipo === 'gastaSp' ? spDaTecnicaDoRobo(tecnica) >= liberacao.cada : requisitosParaUsar(tecnica.cartao).some((requisito) => requisito.tipo === 'reacaoLivre')
  const golpeQueGasta = vez.menus.some(({ tecnicas }) => tecnicas.some((tecnica) => utilizavel(tecnica, vez.personagem, vez.sistema) && papelDaTecnica(tecnica, true) === 'golpe' && !barradoNoMenu(vez, tecnica.cartao) && gasta(tecnica)))
  if (golpeQueGasta) return []
  const preparo = preparoDaVez(vez)
  const emSi = tecnicasDeApoio(vez).filter((tecnica) => {
    if (!utilizavel(tecnica, vez.personagem, vez.sistema) || papelDaTecnica(tecnica, true) === 'golpe' || pecasDoCartao(tecnica.cartao)?.alvo.quem !== 'si') return false
    return (preparo || !custaOGolpe(tecnica.acao)) && gasta(tecnica)
  })
  const [maisBarata] = [...emSi].sort((a, b) => spDaTecnicaDoRobo(a) - spDaTecnicaDoRobo(b))
  return maisBarata === undefined ? [] : [pedidoForaDoGolpe(vez, maisBarata, [{ tokenId: vez.carta.tokenId, dano: null }])]
}

/** L9 (ROB): as peças põem a condição `nome`; `pesa` = a técnica custa o golpe, e então a condição tem de durar 2 turnos ou mais. */
function poeACondicaoQueDura(pecas: MecanicaV1, nome: string, pesa: boolean): boolean {
  return pecas.efeitos.some((efeito) => efeito.tipo === 'selo' && mesmoNome(efeito.nome, nome) && (!pesa || typeof efeito.duracao !== 'number' || efeito.duracao >= 2))
}

/** L9 (ROB): o golpe que sobe o acumulador do golpe barrado vai na frente dos outros (a ordem do resto não muda). */
function comOQueSobeNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[], referencia: Referencia): GolpeCandidato[] {
  const sobe = (golpe: GolpeCandidato): boolean => vez.menus.some(({ tecnicas }) => tecnicas.some((tecnica) => tecnica.cartao.id === golpe.cartaoId && ehATecnica(tecnica.cartao, referencia)))
  return [...golpes.filter(sobe), ...golpes.filter((golpe) => !sobe(golpe))]
}

/**
 * B10c (L9 (b)), a Esperta: a postura que libera o golpe barrado pela condição em si. O golpe no inimigo cujo selo vai em quem
 * usa (`em: 'quemUsa'`) com o nome pedido vai na frente dos outros, como o que sobe o acumulador: ele bate e deixa a condição
 * para o golpe barrado (na mesma vez, ou na próxima). A ordem do resto não muda.
 */
function comAPosturaNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[], nome: string): GolpeCandidato[] {
  const poeEmSi = (cartao: TecnicaNoMenu['cartao']): boolean =>
    (pecasDoCartao(cartao)?.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.em === 'quemUsa' && mesmoNome(efeito.nome, nome))
  const postura = (golpe: GolpeCandidato): boolean => vez.menus.some(({ tecnicas }) => tecnicas.some((tecnica) => tecnica.cartao.id === golpe.cartaoId && poeEmSi(tecnica.cartao)))
  return [...golpes.filter(postura), ...golpes.filter((golpe) => !postura(golpe))]
}

/** B10e: a técnica do menu do golpe candidato (o Atacar e o item: `undefined`). */
function tecnicaDoGolpe(vez: VezDoRobo, golpe: GolpeCandidato): TecnicaDoRobo | undefined {
  return golpe.cartaoId === null ? undefined : vez.menus.flatMap((menu) => menu.tecnicas).find((tecnica) => tecnica.cartao.id === golpe.cartaoId)
}

/**
 * B10e (L9 (a)), a Esperta: o acumulador sobe "a cada `cada` SP gastos". Vai na frente o golpe que sai (não barrado) mais
 * barato que gasta o SP que falta de uma vez; nenhum gasta tudo: o que mais gasta (sobe o que dá agora). O golpe que custa
 * menos que `cada` não sobe nada (o resto não guarda, `quantoARegraSobe`). A ordem do resto não muda.
 */
function comOGastoNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[], sp: number, cada: number): GolpeCandidato[] {
  const custoDe = (golpe: GolpeCandidato): number => {
    const tecnica = tecnicaDoGolpe(vez, golpe)
    return tecnica === undefined ? 0 : spDaTecnicaDoRobo(tecnica)
  }
  const sobem = golpes.filter((golpe) => golpe.barrado !== true && custoDe(golpe) >= cada)
  const alcancam = sobem.filter((golpe) => custoDe(golpe) >= sp)
  const escolhido = alcancam.length > 0 ? alcancam.reduce((melhor, golpe) => (custoDe(golpe) < custoDe(melhor) ? golpe : melhor)) : sobem.reduce<GolpeCandidato | undefined>((melhor, golpe) => (melhor === undefined || custoDe(golpe) > custoDe(melhor) ? golpe : melhor), undefined)
  return escolhido === undefined ? [...golpes] : [escolhido, ...golpes.filter((golpe) => golpe !== escolhido)]
}

/** B10e (L9 (a)), a Esperta: o acumulador sobe ao gastar a reação: o golpe que sai e pede a reação livre (e a gasta) vai na frente. */
function comAReacaoGastaNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[]): GolpeCandidato[] {
  const gasta = (golpe: GolpeCandidato): boolean => {
    const tecnica = tecnicaDoGolpe(vez, golpe)
    return golpe.barrado !== true && tecnica !== undefined && requisitosParaUsar(tecnica.cartao).some((requisito) => requisito.tipo === 'reacaoLivre')
  }
  return [...golpes.filter(gasta), ...golpes.filter((golpe) => !gasta(golpe))]
}

/** L9 (ROB) e B10e: os golpes com o que prepara o golpe barrado na frente (a condição e a carga saem antes, como apoio). */
function comOPreparoNaFrente(vez: VezDoRobo, golpes: GolpeCandidato[], liberacao: Liberacao | null): GolpeCandidato[] {
  switch (liberacao?.tipo) {
    case 'acumulador':
      return comOQueSobeNaFrente(vez, golpes, liberacao.tecnica)
    case 'selo':
      return comAPosturaNaFrente(vez, golpes, liberacao.nome)
    case 'gastaSp':
      return comOGastoNaFrente(vez, golpes, liberacao.sp, liberacao.cada)
    case 'gastaReacao':
      return comAReacaoGastaNaFrente(vez, golpes)
    default:
      return golpes
  }
}

/** A carta lida para o robô: a vez dela (ou o contra-ataque, com `acoes` null), o alvo que o app sugere e a sugestão. */
interface CartaLida<A extends AcoesDaVez | null> {
  vez: VezDoRobo & { acoes: A }
  alvo: Lutador
  sugestao: SugestaoDoNpc
}

/**
 * Lê a carta de uma ficha de pé para o robô; `null` = ela não joga (sem sistema, sem ficha, caída, do bando, sem inimigo de
 * pé). `acoesDe` = as ações da vez (`acoesDaCarta`) ou `null` no contra-ataque (B6), que é fora da vez.
 */
function lerACarta<A extends AcoesDaVez | null>(vista: VistaDoRobo, carta: CartaDaOrdem, acoesDe: (personagem: Personagem) => A, opcoes: OpcoesDoRobo): CartaLida<A> | null {
  const { sistema, turnos } = vista
  if (sistema === null || carta.personagemId === null || carta.bando !== undefined) return null
  const minhaVaga = vista.vagas.find((vaga) => vaga.tokenId === carta.tokenId)
  const personagem = vista.personagens.find((candidato) => candidato.id === carta.personagemId)
  if (minhaVaga === undefined || personagem === undefined || !dePe(personagem, sistema)) return null
  const naLuta = doMaisFerido(lutadoresDePe(vista))
  // L6 (LAD): o encantado e o erguido lutam pelo lado de quem os pôs; os outros, idem, pelo lado deles agora.
  const ladoDe = (vaga: VagaDaLuta): VagaDaLuta['lado'] => ladoNaLutaDaVaga(vista.vagas, turnos, vaga)
  const meuLado = ladoDe(minhaVaga)
  // Transformações (M4, D7): com a forma no controle do mestre ou do robô, o único alvo é o mais perto (`alvoDoDescontrolado`;
  // com "pode atacar aliados", o aliado também) e ele não apoia ninguém. Na luta de teste o "mestre" joga como o "robô".
  const descontrole = controleDaForma(personagem, sistema)
  const doDescontrolado = descontrole === null ? null : alvoDoDescontrolado(minhaVaga.tokenId, naLuta, ladoDe, meuLado, descontrole.atacaAliados, opcoes.mapa ? (vista.mapa ?? null) : null)
  const inimigos = descontrole === null ? naLuta.filter((lutador) => ladoDe(lutador.vaga) !== meuLado) : naLuta.filter((lutador) => lutador.vaga.tokenId === doDescontrolado)
  // O alvo e o golpe que o app sugere para o NPC (a escolha do painel do mestre), sobre as equipes da luta.
  const sugestao = sugestaoParaNpc(
    personagem,
    { turnos, registro: [], regras: vista.regras },
    { personagens: vista.personagens, sistema, equipes: equipesDasVagas(vista.vagas), caidos: tokensCaidos(turnos.cartas, vista.personagens, sistema) },
  )
  // B5 (`trocarAlvo`): o inimigo que "não pode ser alvo" dá lugar ao próximo (todos proibidos: o de antes, e a regra recusa).
  const validos = opcoes.trocarAlvo ? inimigos.filter((lutador) => podeSerAlvo(turnos, lutador, carta.tokenId)) : inimigos
  const alvo = validos.find((lutador) => lutador.vaga.tokenId === sugestao.alvoTokenId) ?? validos[0] ?? inimigos[0]
  if (alvo === undefined) return null
  const combate = turnos.combate?.[personagem.id]
  const acoes = acoesDe(personagem)
  // L4 (SOS 1): o Muda atributo das passivas com "Enquanto" que valem agora entra na conta, como na tela do mestre.
  // Bloco 18 (linhas 9 e 9b (e)): com a ordem, como o motor (`bonusDeQuemAge`): o "Enquanto a técnica X ligada" liga.
  const bonus = comOBonusDasPassivas(bonusDaBatalha(turnos.selos, carta.tokenId), personagem, sistema, combate, nomesDosSelos(turnos.selos, carta.tokenId), turnos) ?? {}
  const armas = armasUtilizaveis(personagem, combate)
  const armasDoMenu: readonly (ArmaDaFicha | null)[] = armas.length > 0 ? armas : [null]
  const doMenu = (arma: ArmaDaFicha | null): TecnicaDoRobo[] => {
    const tecnicas = tecnicasNoMenu(personagem, sistema, combate, acoes, arma, bonus)
    // B5 (`custoPerguntado`): o custo perguntado vai pelo valor de partida da tela.
    return opcoes.custoPerguntado ? tecnicas.map((tecnica) => comOCustoDePartida(tecnica, personagem, sistema, combate, acoes)) : tecnicas
  }
  const menus = armasDoMenu.map((arma) => ({ arma, tecnicas: doMenu(arma) }))
  const vez: VezDoRobo & { acoes: A } = {
    turnos,
    sistema,
    carta,
    personagem,
    combate,
    acoes,
    bonus,
    menus,
    eu: naLuta.find((lutador) => lutador.vaga.tokenId === carta.tokenId),
    aliados: naLuta.filter((lutador) => ladoDe(lutador.vaga) === meuLado && (descontrole === null || lutador.vaga.tokenId === carta.tokenId)),
    inimigos,
    golpesNaVez: vista.golpesNaVez,
    catalogo: vista.catalogo ?? [],
    opcoes,
    itens: opcoes.consumiveis ? itensDoRobo(personagem, sistema, combate, acoes, bonus) : [],
    caidos: opcoes.reviver ? caidosDoLado(vista, (lado) => lado === meuLado) : [],
    // L6 (LAD): os inimigos caídos, para o Erguer (o reviver que põe o "Luta por quem pôs"), pela mesma opção.
    caidosInimigos: opcoes.reviver ? caidosDoLado(vista, (lado) => lado !== meuLado) : [],
    imbuir: opcoes.imbuir ? respostaDoImbuir(personagem, sistema, turnos, custoDoGolpeMaisForte(menus, personagem, sistema)) : undefined,
    // B7: o mapa só com a opção ligada e a mesa com mapa.
    mapa: opcoes.mapa ? (vista.mapa ?? null) : null,
  }
  return { vez, alvo, sugestao }
}

/** M4 (D7): o alvo do descontrolado entre os de pé (ele fora), pela regra pura da batalha; sem mapa, o primeiro do outro lado. */
function alvoDoDescontrolado(eu: string, naLuta: readonly Lutador[], ladoDe: (vaga: VagaDaLuta) => VagaDaLuta['lado'], meuLado: VagaDaLuta['lado'], atacaAliados: boolean, mapa: MapaDaVista | null): string | null {
  const candidatos = naLuta.filter((lutador) => lutador.vaga.tokenId !== eu).map((lutador) => ({ tokenId: lutador.vaga.tokenId, aliado: ladoDe(lutador.vaga) === meuLado, pegada: mapa === null ? null : mapa.pegada(lutador.vaga.tokenId) }))
  return alvoDoDescontroladoNaBatalha(mapa === null ? null : mapa.pegada(eu), candidatos, atacaAliados)
}

/** B5 (`reviver`): os caídos (vida 0 ou menos) do lado que `doLado` aceita, com carta na ordem, na ordem das vagas. L6 (LAD): o lado de agora. */
function caidosDoLado(vista: VistaDoRobo, doLado: (lado: VagaDaLuta['lado']) => boolean): Lutador[] {
  const recurso = recursoDeVida(vista.sistema)
  if (recurso === null) return []
  const naOrdem = new Set(vista.turnos.cartas.map((carta) => carta.tokenId))
  const lista: Lutador[] = []
  for (const vaga of vista.vagas) {
    if (!doLado(ladoNaLutaDaVaga(vista.vagas, vista.turnos, vaga)) || !naOrdem.has(vaga.tokenId)) continue
    const copia = vista.personagens.find((personagem) => personagem.id === vaga.personagemId)
    const vida = copia === undefined ? null : vidaDoPersonagem(copia, recurso)
    if (copia !== undefined && vida !== null && vida.atual <= 0) lista.push({ vaga, copia, vida, proporcao: 0 })
  }
  return lista
}

/** B5 (`imbuir`): o SP da técnica de golpe de mais dano que ele pode usar (0 = nenhuma de SP): o que o Imbuir deixa sobrar. */
function custoDoGolpeMaisForte(menus: readonly MenuComArma[], personagem: Personagem, sistema: SistemaDeRpg): number {
  let maior = Number.NEGATIVE_INFINITY
  let custo = 0
  for (const { tecnicas } of menus) {
    for (const tecnica of tecnicas) {
      if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica) !== 'golpe' || tecnica.dano.tipo !== 'valor' || tecnica.dano.valor <= maior) continue
      maior = tecnica.dano.valor
      custo = tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
    }
  }
  return custo
}

/**
 * O que a carta da vez tenta, em ordem (ver "A ORDEM DA VEZ" no topo): cura,
 * forma, ajuda, concentrar, golpes, concentrar. Lista vazia = passar a vez.
 * A opção desligada tira o passo dela (`opcoes`): o resto segue igual.
 */
export function golpesDoRobo(vista: VistaDoRobo, carta: CartaDaOrdem, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE): PedidoDeAcao[] {
  return vezDoRobo(vista, carta, opcoes).golpes
}

/** A vez lida: o que tentar, na ordem, e (B7, com o mapa) o andar antes disso. */
interface VezLida {
  golpes: PedidoDeAcao[]
  andar: AndarDoRobo | null
}

const VEZ_SEM_NADA: VezLida = { golpes: [], andar: null }

/** B9 (a): o inimigo que cai com um golpe desta vez, com os golpes nele (crus e em ordem, da casa de agora). */
interface AbateDaVez {
  quem: Lutador
  crus: GolpeCandidato[]
  golpes: GolpeCandidato[]
}

/**
 * B9 (a), a Esperta: entre os inimigos que a regra aceita como alvo, o que cai com o melhor golpe esperado de agora
 * (`alvoDoAbate`, em roboEsperto.ts); `undefined` = nenhum cai. Com o mapa, só o que sai da casa de agora.
 */
/**
 * B9b (j), B10g-2: no abate, o golpe de "vários (até N)" vale pelo que chega no principal (`noPrincipal`), não pela soma
 * dos alvos: os que saem vão do que mais tira do principal ao que menos (estável; os barrados seguem no fim). Sem golpe de
 * vários alvos, a MESMA lista (a ordem de sempre).
 */
function pelaQuedaNoPrincipal(golpes: GolpeCandidato[]): GolpeCandidato[] {
  if (!golpes.some((golpe) => golpe.noPrincipal !== undefined)) return golpes
  const valor = (golpe: GolpeCandidato): number => golpe.noPrincipal ?? golpe.dano
  const saem = golpes.filter((golpe) => golpe.barrado !== true).sort((a, b) => valor(b) - valor(a))
  return [...saem, ...golpes.filter((golpe) => golpe.barrado === true)]
}

function abateDaVez(vez: VezDoRobo, sugestao: SugestaoDoNpc): AbateDaVez | undefined {
  const validos = vez.opcoes.trocarAlvo ? vez.inimigos.filter((lutador) => podeSerAlvo(vez.turnos, lutador, vez.carta.tokenId)) : vez.inimigos
  const vistos = validos.map((quem): AbateDaVez => {
    const crus = candidatosNoAlvo(vez, quem)
    return { quem, crus, golpes: pelaQuedaNoPrincipal(golpesNoAlvo(vez, quem, sugestao, crus)) }
  })
  // B10b ("Ficou da L9" (e)): o golpe barrado por requisito não derruba ninguém agora.
  // B9b (j), B10g-2: o golpe de vários alvos derruba pelo que chega no principal, não pela soma dos alvos.
  const melhorQueSai = (visto: AbateDaVez): number => {
    const golpe = visto.golpes.find((candidato) => candidato.barrado !== true)
    return golpe === undefined ? 0 : (golpe.noPrincipal ?? golpe.dano)
  }
  return alvoDoAbate(vistos.map((visto) => ({ quem: visto, falta: quantoFaltaParaCair(visto.quem.copia, vez.sistema, vez.opcoes.escudoAcimaDoMaximo), melhorGolpe: melhorQueSai(visto), ameaca: golpeMaisForteDaFicha(visto.quem.copia) })))
}

/** `golpesDoRobo` com o andar da vez (B7): os golpes são os que saem da casa de agora; o andar, para onde ir antes. */
function vezDoRobo(vista: VistaDoRobo, carta: CartaDaOrdem, opcoes: OpcoesDoRobo): VezLida {
  if (vista.golpesNaVez >= GOLPES_POR_VEZ_MAX) return VEZ_SEM_NADA
  const { turnos } = vista
  const lida = lerACarta(vista, carta, (personagem) => acoesDaCarta({ turnos, carta, personagem, sistema: vista.sistema, regras: vista.regras }), opcoes)
  if (lida === null) return VEZ_SEM_NADA
  const { alvo, sugestao } = lida
  // B9 (a), a Esperta: o inimigo que cai com um golpe de agora vem antes do sugerido e do invocado que cai logo; com ele,
  // a vez não troca o golpe por preparo (`preparoDaVez`).
  const abate = opcoes.estrategia === 'esperta' ? abateDaVez(lida.vez, sugestao) : undefined
  const vez = abate === undefined ? lida.vez : { ...lida.vez, abate: true }
  const { combate, acoes, inimigos } = vez
  const crusDoSugerido = candidatosNoAlvo(vez, alvo)
  const noSugerido = golpesNoAlvo(vez, alvo, sugestao, crusDoSugerido)
  // L2: com a invocação ligada, o invocado inimigo que cai logo vem antes do sugerido (`invocadoQueCaiLogo`).
  const invocados = new Set((turnos.invocados ?? []).map((invocado) => invocado.tokenId))
  const invocado = abate === undefined && opcoes.invocacao ? invocadoQueCaiLogo(inimigos, invocados, noSugerido[0]?.dano ?? 0) : undefined
  const crusDoInvocado = invocado === undefined ? [] : candidatosNoAlvo(vez, invocado)
  const noInvocado = invocado === undefined ? [] : golpesNoAlvo(vez, invocado, sugestao, crusDoInvocado)
  // B10 (L8a (c)), a Esperta com o mapa: o golpe que salta soma ao valor do alvo o dano dos saltos que o motor daria dali.
  const esperta = opcoes.estrategia === 'esperta'
  const pelosSaltos = esperta && abate === undefined && noInvocado.length === 0 && temSalto(vez) ? alvoPelosSaltos(vez, sugestao, { quem: alvo, crus: crusDoSugerido, golpes: noSugerido }) : undefined
  const escolhidos = abate !== undefined ? abate.golpes : noInvocado.length > 0 ? noInvocado : (pelosSaltos?.golpes ?? noSugerido)
  // L9 (ROB), a Esperta: o golpe barrado por um requisito em si que vale 2x o melhor de agora: o que o libera vem antes (a
  // condição em si, o Concentrar), ou o golpe que sobe o acumulador vai na frente. Sem preparo no último golpe da vez.
  const liberacao = opcoes.estrategia === 'esperta' && vista.golpesNaVez < GOLPES_POR_VEZ_MAX - 1 ? liberacaoDaVez(vez, escolhidos) : null
  const golpes = comOPreparoNaFrente(vez, escolhidos, liberacao)
  // B7: o andar mira o mesmo alvo dos golpes (o abate, o invocado que cai logo, senão o sugerido); sem mapa, nada a medir.
  const naVez = abate !== undefined ? { quem: abate.quem, crus: abate.crus } : invocado !== undefined && noInvocado.length > 0 ? { quem: invocado, crus: crusDoInvocado } : (pelosSaltos ?? { quem: alvo, crus: crusDoSugerido })
  // O último golpe da vez fica para a cura e o golpe: o preparo de ação livre não toma o lugar do ataque.
  const ultimo = vista.golpesNaVez >= GOLPES_POR_VEZ_MAX - 1
  const reviveres = revives(vez)
  const curasDaVez = opcoes.cura ? curas(vez) : []
  const ajudasDaVez = !ultimo && opcoes.apoio ? ajudas(vez, golpes.length > 0) : []
  // B9b (EMQ): o dissipar puro, só a Esperta, pela opção do apoio.
  const dissiparesDaVez = !ultimo && opcoes.apoio && opcoes.estrategia === 'esperta' ? dissipares(vez) : []
  const liberam = liberacao !== null && opcoes.apoio ? pedidosQueLiberam(vez, liberacao) : []
  // B10 (L7c (k)), a Esperta com o mapa: a troca de lugar, o Resgate e a Muralha (`terrenos`), antes do outro preparo.
  const terrenosDaVez = !ultimo && esperta ? terrenos(vez) : []
  const preparo = ultimo ? [] : [...terrenosDaVez, ...liberam, ...(opcoes.formas ? formas(vez) : []), ...(opcoes.contraAtaque ? comandos(vez) : []), ...dissiparesDaVez, ...ajudasDaVez]
  // B7c (b): o apoio (reviver, curar, ajudar) no aliado vem antes do andar até o inimigo: fica onde alcança, ou anda até lá.
  const apoio = vez.mapa === null ? null : andarDoApoio(vez, [...reviveres, ...curasDaVez, ...ajudasDaVez])
  // L7 (MOV): nada alcança daqui: o salto até a casa de onde o melhor golpe alcança vem antes do golpe, e no lugar do andar.
  const saltos = golpes.length > 0 || ultimo || apoio !== null ? [] : saltoDaVez(vez, naVez.quem, emOrdem([...naVez.crus], sugestao))
  // B10 (L8b (a)), a Esperta: nada alcança daqui: a armadilha no caminho do inimigo mais perto, no lugar do andar.
  const armadilha = esperta && golpes.length === 0 && !ultimo && apoio === null && saltos.length === 0 ? armadilhaDaVez(vez) : []
  const andar = vez.mapa === null || apoio === 'fica' || saltos.length > 0 || armadilha.length > 0 ? null : (apoio ?? andarDaVez(vez, naVez.quem, emOrdem([...naVez.crus], sugestao)))
  const podeConcentrar = opcoes.concentrar && motivoDoConcentrar(combate, acoes, chaveDaVez(turnos.rodada, carta.id)) === null
  const deGraca = podeConcentrar && acaoDoConcentrar(acoes, combate?.carga ?? 0) === 'livre'
  const emRecarga = podeConcentrar && !deGraca ? maiorEmRecarga(vez) : 0
  // L9 (ROB): a carga que o golpe barrado pede (o requisito "Concentração N") também carrega antes do golpe.
  const antesDoGolpe = deGraca || (podeConcentrar && liberacao?.tipo === 'carga') || (emRecarga > 0 && emRecarga >= VANTAGEM_PARA_ESPERAR * (golpes[0]?.dano ?? 0))
  return {
    golpes: [
      ...reviveres,
      ...curasDaVez,
      ...preparo,
      ...saltos,
      ...armadilha,
      ...(antesDoGolpe ? [CONCENTRAR] : []),
      // B10b (L8c (d)), a Esperta com o mapa: o golpe de "quem usa escolhe" leva os saltos que rendem mais que os do motor.
      ...golpes.map((golpe) => (esperta ? pedidoComOsSaltos(vez, golpe) : golpe.pedido)),
      ...(podeConcentrar && !antesDoGolpe ? [CONCENTRAR] : []),
    ],
    andar,
  }
}

/**
 * L7 (MOV): o Mover até a casa escolhida da técnica (as casas dele e o alcance da área); `null` = a técnica não salta.
 * L7h (fila nº 14e (b)): `metal` = o "há metal ali?" (o Passo de Tração).
 */
function saltoDaTecnica(cartao: TecnicaNoMenu['cartao']): { casas: number; alcance: number | undefined; metal: boolean } | null {
  const pecas = pecasDoCartao(cartao)
  const mover = pecas?.efeitos.find((efeito) => efeito.tipo === 'mover')
  return pecas === null || mover === undefined || mover.tipo !== 'mover' || mover.ate !== 'casa' ? null : { casas: mover.casas, alcance: pecas.alvo.alcance, metal: mover.metal === true }
}

/** L7 (MOV): a casa livre a até `teto` casas de `de` que `serve`, a mais perto do alvo; empate, a mais perto de quem usa. */
function casaDoSalto(mapa: MapaDaVista, tokenId: string, de: PegadaNaGrade, doAlvo: PegadaNaGrade, teto: number, serve: (aqui: PegadaNaGrade) => boolean): Casa | null {
  let escolhida: { casa: Casa; doAlvo: number; deMim: number } | null = null
  for (let col = Math.max(0, de.col - teto); col <= Math.min(mapa.alcance.colunas - 1, de.col + teto); col++) {
    for (let row = Math.max(0, de.row - teto); row <= Math.min(mapa.alcance.linhas - 1, de.row + teto); row++) {
      const casa = { col, row }
      const aqui = pegadaDaCasa(casa)
      if ((col === de.col && row === de.row) || mapa.ocupada(casa, tokenId) || !serve(aqui)) continue
      const medida = { casa, doAlvo: distanciaEntreFichas(aqui, doAlvo), deMim: distanciaEntreFichas(aqui, de) }
      if (escolhida === null || medida.doAlvo < escolhida.doAlvo || (medida.doAlvo === escolhida.doAlvo && medida.deMim < escolhida.deMim)) escolhida = medida
    }
  }
  return escolhida === null ? null : escolhida.casa
}

/**
 * L7 do laboratório (MOV, opção `mapa`): sem golpe que alcance da casa de agora, a técnica que leva quem usa até a casa
 * escolhida (o salto, o teleporte): a casa livre a até N casas (as do Mover e o alcance da área) mais perto do alvo, de
 * onde o melhor golpe alcança (`alcancaDe`); empate, a mais perto de quem usa. `[]` = sem mapa, sem a técnica, ou nenhuma
 * casa serve. L7h (fila nº 14e (b)): com o "há metal ali?" e um objeto Metálico no mapa, a casa livre colada no objeto (de
 * onde o melhor golpe alcança) vem depois dessa: o host recusa a de antes quando não há metal nela, e o robô tenta a seguinte.
 */
function saltoDaVez(vez: VezDoRobo, alvo: Lutador, emOrdemDeQualquerCasa: readonly GolpeCandidato[]): PedidoDeAcao[] {
  const { mapa, personagem, sistema, carta } = vez
  const [melhor] = emOrdemDeQualquerCasa
  const de = mapa?.pegada(carta.tokenId) ?? null
  const doAlvo = mapa?.pegada(alvo.vaga.tokenId) ?? null
  if (mapa === null || melhor === undefined || de === null || doAlvo === null) return []
  const fichas = fichasDaVez(vez, mapa)
  const alcanca = (aqui: PegadaNaGrade): boolean => alcancaDe(mapa, melhor, aqui, fichas)
  for (const tecnica of tecnicasDeApoio(vez)) {
    const salto = saltoDaTecnica(tecnica.cartao)
    if (!utilizavel(tecnica, personagem, sistema) || salto === null) continue
    const teto = Math.min(salto.casas, salto.alcance ?? salto.casas)
    const casas: Casa[] = []
    const escolhida = casaDoSalto(mapa, carta.tokenId, de, doAlvo, teto, alcanca)
    if (escolhida !== null) casas.push(escolhida)
    const metal = salto.metal ? (mapa.casasDeMetal ?? []) : []
    const coladaNoMetal = (aqui: PegadaNaGrade): boolean => alcanca(aqui) && metal.some((objeto) => distanciaEntreFichas(aqui, pegadaDaCasa(objeto)) <= 1)
    const colada = metal.length === 0 ? null : casaDoSalto(mapa, carta.tokenId, de, doAlvo, teto, coladaNoMetal)
    if (colada !== null && (escolhida === null || colada.col !== escolhida.col || colada.row !== escolhida.row)) casas.push(colada)
    if (casas.length > 0) {
      const pedido = pedidoForaDoGolpe(vez, tecnica, [])
      return casas.map((casa) => comOnde(pedido, { ponto: casa }))
    }
  }
  return []
}

/** B10: os de pé de `lutadores` com a casa na grade e a parte da vida (o caído conta 0), na ordem dada. */
function noTerreno(mapa: MapaDaVista, lutadores: readonly Lutador[]): FichaNoTerreno[] {
  return lutadores.flatMap((lutador) => {
    const ficha = mapa.pegada(lutador.vaga.tokenId)
    return ficha === null ? [] : [{ tokenId: lutador.vaga.tokenId, ficha, proporcao: lutador.proporcao }]
  })
}

/**
 * B10 ("Ficou da L7c" (k) do laboratório), a Esperta com o mapa: as técnicas sem dano que só mexem no terreno
 * (`jeitoDoTerreno`, em roboDoTerreno.ts). A troca de lugar com o aliado ferido colado num inimigo (`quemTrocar`), o Resgate
 * do aliado caído ou abaixo da metade colado num inimigo (`quemResgatar`; os caídos só com a opção `reviver`) e a Muralha
 * entre quem usa e o inimigo de alcance curto mais perto (`muralhaDaVez`). A que custa o golpe sai só quando a vez pode
 * trocar o golpe por preparo (sem abate). Sem mapa, nada (o lugar não existe).
 */
function terrenos(vez: VezDoRobo): PedidoDeAcao[] {
  const { mapa, personagem, sistema, carta } = vez
  const de = mapa?.pegada(carta.tokenId) ?? null
  if (mapa === null || de === null) return []
  const preparo = preparoDaVez(vez)
  const eu: FichaNoTerreno = { tokenId: carta.tokenId, ficha: de, proporcao: vez.eu?.proporcao ?? 1 }
  const inimigos = noTerreno(mapa, vez.inimigos).map((inimigo) => inimigo.ficha)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    const jeito = jeitoDoTerreno(pecasDoCartao(tecnica.cartao))
    if (jeito === null || !utilizavel(tecnica, personagem, sistema) || (custaOGolpe(tecnica.acao) && !preparo)) continue
    const alcance = alcanceDoGolpe(tecnica.cartao, grupoDoCartao(tecnica.cartao.id), mudancasDoAlcanceDeQuemAge(vez.turnos.selos, carta.tokenId, vez.personagem, vez.sistema))
    if (jeito === 'muralha') {
      const pedido = alcance === null ? null : muralhaDaVez(vez, mapa, tecnica, de, alcance.forma)
      if (pedido !== null) lista.push(pedido)
      continue
    }
    const mover = pecasDoCartao(tecnica.cartao)?.efeitos.find((efeito) => efeito.tipo === 'mover')
    const casas = mover?.tipo === 'mover' ? mover.casas : 0
    // B10i ("Ficou da B10-robô" (e)): a casa de chegada do aliado não pode ficar colada em inimigo. Na troca ele vai para a
    // casa de quem usa (com o tamanho dele); no Resgate, pelo caminho do puxão do motor (`chegadaDoPuxao`).
    const chegaSalvo = (aliado: FichaNoTerreno): boolean => {
      const chegada = jeito === 'troca' ? { ...aliado.ficha, col: de.col, row: de.row } : chegadaDoPuxao(de, aliado.ficha, casas, (casa) => !mapa.ocupada(casa, aliado.tokenId), mapa.alcance)
      return chegaLongeDosInimigos(chegada, inimigos)
    }
    // A troca leva o alvo a até as casas do Mover; o Resgate, o alcance da técnica (sem alcance definido, qualquer casa).
    const alcanca = (aliado: FichaNoTerreno): boolean =>
      (jeito !== 'troca' || distanciaEntreFichas(de, aliado.ficha) <= casas) && (alcance === null || alcance.forma.tipo === 'si' || alcancaOAlvo(alcance.forma, de, aliado, mapa.alcance)) && chegaSalvo(aliado)
    const aliados = noTerreno(mapa, jeito === 'resgate' ? [...vez.caidos, ...vez.aliados] : vez.aliados)
    const alvoId = jeito === 'troca' ? quemTrocar(eu, aliados, inimigos, alcanca) : quemResgatar(eu, aliados, inimigos, alcanca)
    if (alvoId !== null) lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: alvoId, dano: null }]))
  }
  return lista
}

/** B10: as casas do golpe mais longe da ficha (as técnicas de dano e as armas; sem arma, o Atacar desarmado); sem alcance definido, sem fim. */
function alcanceMaiorDaFicha(copia: Personagem): number {
  const casasDe = (forma: FormaDoAlcance | undefined): number => (forma === undefined ? Number.POSITIVE_INFINITY : forma.tipo === 'si' ? 0 : forma.tipo === 'frente' ? forma.lado : forma.ate)
  const armas = armasDe(copia)
  let maior = armas.length === 0 ? casasDe(alcanceDoGolpe(null, 'armas', [])?.forma) : 0
  for (const arma of armas) maior = Math.max(maior, casasDe(alcanceDoGolpe(arma, 'armas', [])?.forma))
  for (const cartao of copia.abas[ABA_DAS_TECNICAS] ?? []) {
    if (pecasDoCartao(cartao)?.dano === undefined) continue
    maior = Math.max(maior, casasDe(alcanceDoGolpe(cartao, 'habilidades', [])?.forma))
  }
  return maior
}

/** B10: o alcance que conta como curto para a Muralha (o corpo a corpo: a casa colada). */
const ALCANCE_CURTO = 1

/**
 * B10 (L7c (k) 3): a Muralha entre quem usa e o inimigo de alcance curto mais perto (`ladoDaMuralha`), quando quem usa não
 * tem Muralha de pé. `null` = nenhum inimigo de alcance curto, ou nenhuma direção que corte o caminho.
 */
function muralhaDaVez(vez: VezDoRobo, mapa: MapaDaVista, tecnica: TecnicaDoRobo, de: PegadaNaGrade, forma: FormaDoAlcance): PedidoDeAcao | null {
  const { carta } = vez
  if ((vez.turnos.zonas ?? []).some((zona) => zona.donoTokenId === carta.tokenId && zona.muralha !== undefined)) return null
  const curtos = noTerreno(mapa, vez.inimigos.filter((inimigo) => alcanceMaiorDaFicha(inimigo.copia) <= ALCANCE_CURTO))
  const [maisPerto] = [...curtos].sort((a, b) => distanciaEntreFichas(de, a.ficha) - distanciaEntreFichas(de, b.ficha))
  if (maisPerto === undefined) return null
  const livre = (casa: Casa): boolean => !mapa.ocupada(casa, carta.tokenId)
  // B10i ("Ficou da B10-robô" (c)): a Muralha "num ponto" (sem direção) vai no centro que mais corta o caminho.
  if (forma.tipo === 'ponto') {
    const ponto = pontoDaMuralha(forma, de, maisPerto.ficha, livre, mapa.alcance)
    return ponto === null ? null : comOnde(pedidoForaDoGolpe(vez, tecnica, []), { ponto })
  }
  const lado = ladoDaMuralha(forma, de, maisPerto.ficha, livre, mapa.alcance)
  return lado === null ? null : comOnde(pedidoForaDoGolpe(vez, tecnica, []), { direcao: lado })
}

/** B10: a casa livre colada em `eu` mais perto de `de` (onde quem vem de `de` para ao chegar); `null` = nenhuma livre. */
function casaColadaMaisPerto(eu: PegadaNaGrade, de: PegadaNaGrade, livre: (casa: Casa) => boolean, mapa: MapaDaVista): Casa | null {
  let melhor: { casa: Casa; distancia: number } | null = null
  for (let col = eu.col - 1; col <= eu.col + eu.tamanho; col += 1) {
    for (let row = eu.row - 1; row <= eu.row + eu.tamanho; row += 1) {
      const casa = { col, row }
      if (col < 0 || row < 0 || col >= mapa.alcance.colunas || row >= mapa.alcance.linhas || !livre(casa)) continue
      const distancia = distanciaEntreFichas(pegadaDaCasa(casa), de)
      if (distancia > 0 && distanciaEntreFichas(pegadaDaCasa(casa), eu) === 1 && (melhor === null || distancia < melhor.distancia)) melhor = { casa, distancia }
    }
  }
  return melhor?.casa ?? null
}

/** B10 (L8b): a técnica de golpe cuja zona é armadilha, com a área "em volta de uma casa" (o centro escolhido). */
function ehArmadilhaNumaCasa(tecnica: TecnicaNoMenu): boolean {
  const pecas = pecasDoCartao(tecnica.cartao)
  const forma = pecas?.alvo.forma
  return pecas !== null && forma !== undefined && 'centro' in forma && forma.centro === 'ponto' && pecas.efeitos.some((efeito) => efeito.tipo === 'zona' && efeito.armadilha !== undefined)
}

/**
 * B10 ("Ficou da L8b" (a) do laboratório), a Esperta com o mapa, quando nenhum golpe alcança daqui: a armadilha no caminho
 * do inimigo mais perto até quem usa (`caminhoDoAndar`, o mesmo andar do robô), na 1ª casa dele que a área alcança
 * (`casaDaArmadilha`), no lugar do andar. Com um inimigo no alcance a armadilha cai nele como golpe (dispara na hora, o
 * mesmo dano sem esperar). Uma armadilha de pé de quem usa basta. `[]` = sem a técnica, ou nenhuma casa do caminho alcança.
 */
function armadilhaDaVez(vez: VezDoRobo): PedidoDeAcao[] {
  const { mapa, carta, personagem, sistema } = vez
  const de = mapa?.pegada(carta.tokenId) ?? null
  if (mapa === null || de === null) return []
  if ((vez.turnos.zonas ?? []).some((zona) => zona.donoTokenId === carta.tokenId && zona.armadilha !== undefined)) return []
  const [maisPerto] = noTerreno(mapa, vez.inimigos).sort((a, b) => distanciaEntreFichas(de, a.ficha) - distanciaEntreFichas(de, b.ficha))
  if (maisPerto === undefined) return []
  const livre = (casa: Casa): boolean => !mapa.ocupada(casa, carta.tokenId)
  const chegada = casaColadaMaisPerto(de, maisPerto.ficha, livre, mapa)
  const andar = chegada === null ? null : caminhoDoAndar(maisPerto.ficha, chegada, mapa.alcance.colunas, mapa.alcance.linhas, (casa) => mapa.ocupada(casa, maisPerto.tokenId), mapa.paredes)
  if (andar === null) return []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica, true) !== 'golpe' || !ehArmadilhaNumaCasa(tecnica)) continue
    const alcance = alcanceDoGolpe(tecnica.cartao, grupoDoCartao(tecnica.cartao.id), mudancasDoAlcanceDeQuemAge(vez.turnos.selos, carta.tokenId, vez.personagem, vez.sistema))
    if (alcance === null) continue
    const casa = casaDaArmadilha(andar.caminho, conjuntoDasCasas(casasDaFormaDeQuemUsa(alcance.forma, de, null, mapa.alcance)), livre)
    if (casa !== null) return [comOnde(pedidoDaTecnica(tecnica, sistema, null, [], tecnica.perfurante, vez.imbuir), { ponto: casa })]
  }
  return []
}

/**
 * B10 (L8a): a ficha tem técnica com o 2º golpe que salta (sem ela, a escolha do alvo pelos saltos nem roda). B10g ("Ficou da
 * B10f" (h)): ou o item que salta (`vez.itens`, com `consumiveis`): o golpe dele já entra em `golpesNoAlvo` (`tecnicasDeGolpe`).
 */
function temSalto(vez: VezDoRobo): boolean {
  const salta = (tecnica: TecnicaNoMenu): boolean => pecasDoCartao(tecnica.cartao)?.dano?.segundoGolpe?.salta !== undefined
  return vez.mapa !== null && (vez.menus.some((menu) => menu.tecnicas.some(salta)) || vez.itens.some((item) => salta(item.tecnica)))
}

/**
 * B10 (L8a): o dano que os saltos do golpe dariam dali, saindo do último alvo do pedido; 0 = não salta. B10e ("Ficou da
 * B10c" (c) e "Ficou da B10-robô" (d)): pelo peso da Esperta em cada salto (`rendeNoSalto`: o "toma 0" e o que passa da vida
 * não contam) e, com "quem usa escolhe", pela cadeia que ela manda (`valorDosSaltos`), não pela do motor com o dano cru.
 */
function rendeDoGolpe(vez: VezDoRobo, golpe: GolpeCandidato): number {
  const { mapa } = vez
  const { pedido } = golpe
  const alvos = pedido.tipo === 'habilidade' || pedido.tipo === 'item' ? pedido.alvos : []
  const ultimo = alvos[alvos.length - 1]
  const ficha = ultimo === undefined || mapa === null ? null : mapa.pegada(ultimo.tokenId)
  if (golpe.salta === undefined || mapa === null || ultimo === undefined || ultimo.dano === null || ficha === null) return 0
  const pegos = new Set(alvos.map((alvo) => alvo.tokenId))
  const livres = naOrdemDasCartas(vez, vez.inimigos.filter((inimigo) => !pegos.has(inimigo.vaga.tokenId)))
  const tecnica = [...vez.menus.flatMap((menu) => menu.tecnicas), ...vez.itens.map((item) => item.tecnica)].find((uma) => uma.cartao.id === golpe.cartaoId)
  if (tecnica === undefined) return rendeDosSaltos(ficha, ultimo.dano, noTerreno(mapa, livres), golpe.salta, mapa.alcance)
  const tipos = tiposDoGolpeDoRobo(tecnica.cartao, pedido.tipo === 'habilidade' ? pedido.respostas : undefined)
  return valorDosSaltos(ficha, ultimo.dano, noTerreno(mapa, livres), golpe.salta, mapa.alcance, rendeNoSalto(vez, livres, tecnica.cartao.nome, tipos))
}

/**
 * B10f ("Ficou da B10e" (c), a 2ª metade do "Ficou da B10-robô" (d)): os inimigos na ordem das cartas da cena, a que o motor
 * dá aos candidatos do salto (`baseDosSaltos` em golpe.ts): no empate de distância o salto vai no 1º das cartas, e o robô
 * contava pelo 1º da ordem dele (do mais ferido ao menos). Quem não tem carta vai no fim, na ordem de antes.
 */
function naOrdemDasCartas(vez: VezDoRobo, lutadores: readonly Lutador[]): Lutador[] {
  const ordem = new Map<string, number>()
  vez.turnos.cartas.forEach((carta, indice) => {
    if (!ordem.has(carta.tokenId)) ordem.set(carta.tokenId, indice)
  })
  const lugar = (lutador: Lutador): number => ordem.get(lutador.vaga.tokenId) ?? vez.turnos.cartas.length
  return [...lutadores].sort((a, b) => lugar(a) - lugar(b))
}

/** B10b e B10e: o que um salto de `dano` rende no inimigo livre `tokenId`, pelo peso da Esperta (`pesoNoAlvo`) e o que falta para ele cair. */
function rendeNoSalto(vez: VezDoRobo, livres: readonly Lutador[], nome: string, tipos: readonly TipoDoGolpe[]): (tokenId: string, dano: number) => RendeDoSalto {
  return (tokenId, dano) => {
    const quem = livres.find((inimigo) => inimigo.vaga.tokenId === tokenId)
    if (quem === undefined) return { abate: false, dano: 0 }
    const peso = pesoNoAlvo(vez, quem, nome, tipos, dano)
    const falta = quantoFaltaParaCair(quem.copia, vez.sistema, vez.opcoes.escudoAcimaDoMaximo)
    return falta === null ? { abate: false, dano: peso } : { abate: peso >= falta, dano: Math.min(peso, falta) }
  }
}

/**
 * B10b ("Ficou da L8c" (d) do laboratório), a Esperta com o mapa: o golpe de "quem usa escolhe para quem salta" leva no pedido
 * os saltos que rendem mais que os do motor (`saltosQueRendem`: mais inimigos derrubados, depois mais dano que conta, pelo
 * peso da Esperta em cada um). Rende igual: o pedido de antes, sem `saltos` (o motor salta para o mais perto). L8f ("Ficou
 * da L8e" (d) do laboratório): o item que salta leva os mesmos `saltos` (o pedido `item` os leva desde a L8e), pela técnica
 * que o item vira (`vez.itens`); o dano cru de cada alvo vai no pedido do item como no da técnica (`golpeNosAlvos`).
 */
function pedidoComOsSaltos(vez: VezDoRobo, golpe: GolpeCandidato): PedidoDeAcao {
  const { mapa } = vez
  const { pedido } = golpe
  if (golpe.salta?.escolhe !== true || mapa === null || (pedido.tipo !== 'habilidade' && pedido.tipo !== 'item')) return pedido
  const ultimo = pedido.alvos[pedido.alvos.length - 1]
  const ficha = ultimo === undefined ? null : mapa.pegada(ultimo.tokenId)
  const tecnica = pedido.tipo === 'item' ? vez.itens.find((item) => item.vaga.id === pedido.vagaId)?.tecnica : vez.menus.flatMap((menu) => menu.tecnicas).find((uma) => uma.cartao.id === golpe.cartaoId)
  if (ultimo === undefined || ultimo.dano === null || ficha === null || tecnica === undefined) return pedido
  const pegos = new Set(pedido.alvos.map((alvo) => alvo.tokenId))
  const livres = naOrdemDasCartas(vez, vez.inimigos.filter((inimigo) => !pegos.has(inimigo.vaga.tokenId)))
  const tipos = tiposDoGolpeDoRobo(tecnica.cartao, pedido.respostas)
  const saltos = saltosQueRendem(ficha, ultimo.dano, noTerreno(mapa, livres), golpe.salta, mapa.alcance, rendeNoSalto(vez, livres, tecnica.cartao.nome, tipos))
  return saltos === null ? pedido : { ...pedido, saltos }
}

/**
 * B10 ("Ficou da L8a" (c) do laboratório), a Esperta com o mapa: o valor de cada inimigo é o do melhor golpe nele somado ao
 * que os saltos dele rendem dali; o que vale mais que o alvo de sempre (o sugerido) vira o alvo, com esse golpe na frente.
 * Empate fica com o de sempre. `undefined` = o de sempre vale mais, ou o melhor nele não salta (nada muda).
 */
function alvoPelosSaltos(vez: VezDoRobo, sugestao: SugestaoDoNpc, deSempre: AbateDaVez): AbateDaVez | undefined {
  const validos = vez.opcoes.trocarAlvo ? vez.inimigos.filter((lutador) => podeSerAlvo(vez.turnos, lutador, vez.carta.tokenId)) : vez.inimigos
  let melhor: { visto: AbateDaVez; golpe: GolpeCandidato; valor: number; rende: number } | null = null
  // O de sempre primeiro: no empate, ele fica.
  for (const quem of [deSempre.quem, ...validos.filter((lutador) => lutador !== deSempre.quem)]) {
    const crus = quem === deSempre.quem ? deSempre.crus : candidatosNoAlvo(vez, quem)
    const golpes = quem === deSempre.quem ? deSempre.golpes : golpesNoAlvo(vez, quem, sugestao, crus)
    for (const golpe of golpes) {
      const rende = rendeDoGolpe(vez, golpe)
      const valor = golpe.dano + rende
      if (melhor === null || valor > melhor.valor) melhor = { visto: { quem, crus, golpes }, golpe, valor, rende }
    }
  }
  if (melhor === null || melhor.rende === 0) return undefined
  const { visto, golpe } = melhor
  return { ...visto, golpes: [golpe, ...visto.golpes.filter((outro) => outro !== golpe)] }
}

/** B7c (b): o cartão do pedido de apoio (a técnica da ficha ou o item da mochila); `null` = outro pedido. */
function cartaoDoApoio(vez: VezDoRobo, pedido: PedidoDeAcao): TecnicaNoMenu['cartao'] | null {
  if (pedido.tipo === 'habilidade') return tecnicasDeApoio(vez).find((tecnica) => tecnica.cartao.id === pedido.cartaoId)?.cartao ?? null
  if (pedido.tipo === 'item') return vez.itens.find((item) => item.vaga.id === pedido.vagaId)?.tecnica.cartao ?? null
  return null
}

/**
 * B7c (b): o andar até o aliado do apoio (`apoios`: o reviver, a cura e a ajuda, na ordem da vez), com o mapa. O primeiro
 * pedido de alvo escolhido num aliado (ou num caído) que já alcança daqui segura a ficha onde está (`'fica'`: o apoio
 * sai antes do andar até o inimigo); o que alcança de uma casa livre no que sobra do limite da vez faz andar até a mais
 * perto delas. `null` = nenhum apoio a buscar nesta vez: o andar de sempre, até o inimigo. Decisões do Claude (01/12): o
 * aliado que nem andando se alcança nesta vez não puxa a ficha (ela segue para o inimigo); a área de apoio (a cura em
 * volta) e o apoio "em si" saem de onde estiverem, como antes.
 */
function andarDoApoio(vez: VezDoRobo & { acoes: AcoesDaVez }, apoios: readonly PedidoDeAcao[]): AndarDoRobo | 'fica' | null {
  const { mapa, acoes, carta } = vez
  const de = mapa?.pegada(carta.tokenId) ?? null
  if (mapa === null || de === null) return null
  const inimigosDePe = new Set(vez.inimigos.map((inimigo) => inimigo.vaga.tokenId))
  const restante = motivoDoBloqueio(vez.turnos.selos, carta.tokenId, 'naoMove') !== null ? 0 : (acoes.blocos.limite ?? CASAS_SEM_LIMITE) - acoes.blocos.andados
  for (const pedido of apoios) {
    const cartao = cartaoDoApoio(vez, pedido)
    const alvoId = tokensDoPedido(pedido)[0]
    if (cartao === null || alvoId === undefined || alvoId === carta.tokenId || inimigosDePe.has(alvoId)) continue
    const alcance = alcanceDoGolpe(cartao, grupoDoCartao(cartao.id), mudancasDoAlcanceDeQuemAge(vez.turnos.selos, carta.tokenId, vez.personagem, vez.sistema))
    const ficha = mapa.pegada(alvoId)
    if (alcance === null || alcance.forma.tipo === 'si' || formaDeArea(alcance.forma) || ficha === null) continue
    const { forma } = alcance
    const alcanca = (quemUsa: PegadaNaGrade): boolean => alcancaOAlvo(forma, quemUsa, { tokenId: alvoId, ficha }, mapa.alcance)
    if (alcanca(de)) return 'fica'
    if (restante <= 0) continue
    const para = destinoDoAndar({ de, restante, colunas: mapa.alcance.colunas, linhas: mapa.alcance.linhas, ocupada: (casa) => mapa.ocupada(casa, carta.tokenId), golpes: [alcanca], alvo: null, ...paredesDa(mapa) })
    if (para !== null) return { tokenId: carta.tokenId, de: { col: de.col, row: de.row }, para, semLimite: acoes.blocos.limite === null }
  }
  return null
}

/** L7 (MUR): as paredes da Muralha para o pedido do andar (`destinoDoAndar`); sem Muralha, nada. */
function paredesDa(mapa: MapaDaVista): { paredes?: readonly ParedeDoPasso[] } {
  const { paredes } = mapa
  return paredes === undefined || paredes.length === 0 ? {} : { paredes }
}

/**
 * B7 (`mapa`): para onde a ficha anda antes dos golpes (`destinoDoAndar`, em `movimentoDoRobo.ts`): os golpes no alvo na
 * ordem do robô, de qualquer casa; o que sobra do limite da vez (sem rank de Agilidade, `CASAS_SEM_LIMITE`). Quem não pode
 * se mover (o bloqueio `naoMove`) fica. `null` = sem mapa, já alcança, ou nada a ganhar andando.
 */
function andarDaVez(vez: VezDoRobo & { acoes: AcoesDaVez }, alvo: Lutador, emOrdemDeQualquerCasa: readonly GolpeCandidato[]): AndarDoRobo | null {
  const { mapa, acoes, carta } = vez
  if (mapa === null || motivoDoBloqueio(vez.turnos.selos, carta.tokenId, 'naoMove') !== null) return null
  const restante = (acoes.blocos.limite ?? CASAS_SEM_LIMITE) - acoes.blocos.andados
  const de = mapa.pegada(carta.tokenId)
  if (restante <= 0 || de === null) return null
  const fichas = fichasDaVez(vez, mapa)
  const golpes = emOrdemDeQualquerCasa.map((golpe) => (quemUsa: PegadaNaGrade) => alcancaDe(mapa, golpe, quemUsa, fichas))
  const grade = { de, restante, colunas: mapa.alcance.colunas, linhas: mapa.alcance.linhas, ocupada: (casa: Casa) => (mapa.ocupadaNoAndar === undefined ? mapa.ocupada(casa, carta.tokenId) : mapa.ocupadaNoAndar(casa, carta.tokenId)), ...paredesDa(mapa), contornar: vez.opcoes.contornar }
  // B7c (b2): quem pôs a Guarda fica a até N casas de cada colega guardado; longe dele, volta antes de tudo.
  const guardados = guardadosDaVez(vez, mapa)
  const perto = (pegada: PegadaNaGrade): boolean => guardados.every((guardado) => distanciaEntreFichas(pegada, guardado.ficha) <= guardado.casas)
  const [primeiro] = guardados
  const para =
    primeiro !== undefined && !perto(de)
      ? destinoDoAndar({ ...grade, golpes: [perto], alvo: primeiro.ficha })
      : destinoDoAndar({ ...grade, golpes, alvo: mapa.pegada(alvo.vaga.tokenId), ...(guardados.length === 0 ? {} : { permitida: (casa: Casa) => perto(pegadaDaCasa(casa)) }) })
  return para === null ? null : { tokenId: carta.tokenId, de: { col: de.col, row: de.row }, para, semLimite: acoes.blocos.limite === null }
}

/**
 * B7c (b2): os colegas de pé que a Guarda desta ficha protege (o selo com `RegrasDoSelo.guarda` que ela pôs, `posPor`), com
 * a distância da guarda: a mesma leitura do host (`guardaNoAlvo` em lib/batalha/guarda.ts). Vazio = ninguém a guardar.
 */
function guardadosDaVez(vez: VezDoRobo, mapa: MapaDaVista): { ficha: PegadaNaGrade; casas: number }[] {
  const { carta } = vez
  const guardados: { ficha: PegadaNaGrade; casas: number }[] = []
  for (const selo of vez.turnos.selos ?? []) {
    const guarda = regrasDoSelo(selo)?.guarda
    if (guarda === undefined || selo.posPor === undefined || selo.posPor !== carta.personagemId || selo.tokenId === carta.tokenId) continue
    if (!vez.aliados.some((aliado) => aliado.vaga.tokenId === selo.tokenId)) continue
    const ficha = mapa.pegada(selo.tokenId)
    if (ficha !== null) guardados.push({ ficha, casas: guarda.casas })
  }
  return guardados
}

/**
 * B6: os golpes do contra-ataque da carta (fora da vez: a ação da vez não conta, `acoes` null) em quem a atacou, de pé
 * (senão o alvo que o app sugere), do mais forte ao mais fraco; a mesma ordem dos golpes da vez.
 */
function golpesDoContra(vista: VistaDoRobo, carta: CartaDaOrdem, atacanteTokenId: string, opcoes: OpcoesDoRobo, alcanceLivre = false): GolpeCandidato[] {
  const lida = lerACarta(vista, carta, () => null, opcoes)
  if (lida === null) return []
  const atacante = lida.vez.inimigos.find((lutador) => lutador.vaga.tokenId === atacanteTokenId)
  // L7 (PER): o ataque de oportunidade alcança quem fugiu da casa de onde ele saiu: os golpes sem conferir o mapa.
  if (alcanceLivre && atacante !== undefined) return golpesNoAlvo({ ...lida.vez, mapa: null }, atacante, lida.sugestao)
  return golpesNoAlvo(lida.vez, atacante ?? lida.alvo, lida.sugestao)
}

/** B6: o dano do melhor golpe que a vaga daria no contra-ataque em quem a atacou (0 = nenhum): a conta de `contraVale`. */
function melhorGolpeDoContra(vista: VistaDoRobo, tokenId: string, atacanteTokenId: string, opcoes: OpcoesDoRobo): number {
  const carta = vista.turnos.cartas.find((candidata) => candidata.tokenId === tokenId)
  return carta === undefined ? 0 : (golpesDoContra(vista, carta, atacanteTokenId, opcoes)[0]?.dano ?? 0)
}

/** O golpe com o `contraDe` do contra-ataque guardado; `null` = pedido que não golpeia (só o Atacar e a técnica contra-atacam). */
function comContraDe(pedido: PedidoDeAcao, golpeId: string): PedidoDeAcao | null {
  if (pedido.tipo === 'atacar' || pedido.tipo === 'habilidade') return { ...pedido, contraDe: golpeId }
  return null
}

/** B6: o contra-ataque guardado que o robô usa agora: a vaga que o ganhou e o que tentar, em ordem. */
export interface ContraDoRobo {
  tokenId: string
  pedidos: readonly PedidoDeAcao[]
  /** B7b (opção `mapa`): para onde o Mover do contra-ataque anda quando a batalha o aceita; `null` = sem mapa, ou nada a andar. */
  andar: AndarDoRobo | null
}

/**
 * B7b (sobra da B6): o andar do Mover do contra-ataque, fora da vez: um Movimento inteiro (o limite de uma vez sem nada
 * gasto, `acoesDaCarta` sem o gasto da carta), para a casa de onde um golpe alcança quem atacou (senão, para perto dele),
 * pela mesma conta do andar da vez (`andarDaVez`). `null` = sem mapa, preso (`naoMove`), ou já alcança.
 */
function andarDoContra(vista: VistaDoRobo, carta: CartaDaOrdem, atacanteTokenId: string, opcoes: OpcoesDoRobo): AndarDoRobo | null {
  if (!opcoes.mapa) return null
  const gastos = Object.fromEntries(Object.entries(vista.turnos.gastos).filter(([cartaId]) => cartaId !== carta.id))
  const turnos: TurnosDaCena = { ...vista.turnos, gastos }
  const lida = lerACarta(vista, carta, () => null, opcoes)
  const personagem = vista.personagens.find((candidato) => candidato.id === carta.personagemId) ?? null
  if (lida === null || personagem === null) return null
  const acoes = acoesDaCarta({ turnos, carta, personagem, sistema: vista.sistema, regras: vista.regras })
  const atacante = lida.vez.inimigos.find((lutador) => lutador.vaga.tokenId === atacanteTokenId) ?? lida.alvo
  return andarDaVez({ ...lida.vez, acoes }, atacante, emOrdem(candidatosNoAlvo(lida.vez, atacante), lida.sugestao))
}

/**
 * B6 (opção `contraAtaque`): o primeiro contra-ataque guardado (`turnos.contras`, na ordem) de uma vaga da luta. Os golpes
 * dela em quem a atacou, com `contraDe`, e por último o Mover, que gasta o contra sem golpe (sem ele, o guardado que
 * nenhum golpe usa seria tentado de novo a cada passo). Quem executa tenta um por um, fora da vez, e a vez espera
 * (`contrasQueSeguramAVez`). `null` = nenhum guardado, ou a opção desligada.
 */
export function contraDoRobo(vista: VistaDoRobo, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE): ContraDoRobo | null {
  if (!opcoes.contraAtaque) return null
  for (const contra of vista.turnos.contras ?? []) {
    const carta = vista.turnos.cartas.find((candidata) => candidata.tokenId === contra.tokenId)
    if (carta === undefined || !vista.vagas.some((vaga) => vaga.tokenId === contra.tokenId)) continue
    // L7 (PER): o ataque de oportunidade vai em quem fugiu, sem conferir o alcance nele.
    const golpes = golpesDoContra(vista, carta, contra.oportunidade ?? contra.atacanteTokenId, opcoes, contra.oportunidade !== undefined).flatMap((golpe) => {
      const pedido = comContraDe(golpe.pedido, contra.golpeId)
      return pedido === null ? [] : [pedido]
    })
    // L3 (FORA): a ação com "só isto" não se gasta no Mover (a regra recusaria); o Atacar de reserva sai sempre.
    const mover: PedidoDeAcao[] = contra.so === undefined ? [{ tipo: 'mover', contraDe: contra.golpeId }] : []
    const andar = mover.length === 0 ? null : andarDoContra(vista, carta, contra.atacanteTokenId, opcoes)
    return { tokenId: contra.tokenId, pedidos: [...golpes, ...mover], andar }
  }
  return null
}

/**
 * Como o robô responde ao lembrete da marca (o Olhar Artístico do Vincent),
 * na ordem de tentar: o TESTE primeiro (o d20 do motor, como a reação do
 * boneco rola o dela: com semente, a mesma luta); "Passou" quando a store
 * recusa o teste por não ter CD (a passiva montada pela peça Marca nunca tem:
 * na mesa, a pessoa rola fora e o mestre diz) ou quando a passiva não pede
 * nada (é o "Marcar" sem custo); o SP só depois (o SP é o que paga os golpes
 * dele) e, se nenhum valer (SP curto, alvo já marcado), "Agora não", que
 * sempre tira o lembrete. Sem CD, o robô dá o teste por passado: é o teto de
 * cima da passiva, e a opção `marca` desligada mostra o de baixo. O duelo e a
 * luta do site recusam o "rolei fora" (`marcaRoladaFora`, em `duelo.ts`), e o
 * robô deles segue como antes; o "Passou" da passiva sem custo é o "Marcar"
 * dela (`marcaSemCusto`) e vale lá também.
 */
const RESPOSTAS_DA_MARCA: readonly ComoMarca[] = ['teste', 'passou', 'sp', 'agoraNao']

/** Com a opção `marca` desligada: só "Agora não" (o lembrete sai, ninguém marca). */
const SEM_A_MARCA: readonly ComoMarca[] = ['agoraNao']

/** O lembrete da marca que o robô responde: a ficha que acertou, a passiva da marca e os pedidos, na ordem de tentar. */
export interface MarcaDoRobo {
  tokenId: string
  /** A ficha de quem atirou (o site confere nela se a passiva pede nada, `marcaSemCusto`). */
  personagemId: string
  /** O cartão da passiva da marca (o uso que a aba das 100 lutas conta). */
  cartaoId: string
  pedidos: PedidoDeMarca[]
}

/**
 * O primeiro lembrete da marca (na ordem) de uma ficha que o robô joga
 * (`doRobo`); `null` = nenhum. Quem executa tenta um por um: a store recusa o
 * que não vale (o teste sem CD, o "Passou" com o teste que rola no app, SP
 * insuficiente), e "Agora não" sempre passa.
 */
export function marcaDoRobo(turnos: Pick<TurnosDaCena, 'lembretesDaMarca'>, doRobo: (tokenId: string) => boolean, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE): MarcaDoRobo | null {
  const lembrete = (turnos.lembretesDaMarca ?? []).find((candidato) => doRobo(candidato.tokenId))
  if (lembrete === undefined) return null
  const respostas = opcoes.marca ? RESPOSTAS_DA_MARCA : SEM_A_MARCA
  return { tokenId: lembrete.tokenId, personagemId: lembrete.personagemId, cartaoId: lembrete.cartaoId, pedidos: respostas.map((como): PedidoDeMarca => ({ tipo: 'marcar', lembreteId: lembrete.id, como })) }
}

/** O atributo de maior valor da cópia (empate: a ordem do sistema): o que a Preparação para a Batalha reforça. */
function atributoMaisAlto(copia: Personagem, sistema: SistemaDeRpg): string | null {
  let melhor: { id: string; valor: number } | null = null
  for (const atributo of sistema.atributos) {
    const valor = valorDoRank(copia, atributo.id)
    if (melhor === null || valor > melhor.valor) melhor = { id: atributo.id, valor }
  }
  return melhor?.id ?? null
}

/** As passivas da ficha como a tira Passivas as mostra agora (o estado, o motivo, o lembrete). */
function passivasDoLutador(turnos: TurnosDaCena, sistema: SistemaDeRpg, lutador: Lutador): PassivaNaTira[] {
  const { vaga, copia } = lutador
  return passivasDe(copia, sistema, { rodada: turnos.rodada, ativas: passivasLigadas(turnos.selos, copia.id), combate: turnos.combate?.[copia.id], selosNoDono: selosDoToken(turnos.selos, vaga.tokenId).length })
}

/** Ativar a passiva: no dono, ou no inimigo mais ferido quando o selo dela é para o oponente; `null` = sem inimigo de pé. */
function ativarPassiva(passiva: PassivaNaTira, tokenId: string, inimigo: Lutador | undefined): PedidoDePassiva | null {
  if (passiva.alvo !== 'oponente') return { tipo: 'passiva', tokenId, cartaoId: passiva.cartao.id, ligar: true, custo: null }
  return inimigo === undefined ? null : { tipo: 'passiva', tokenId, cartaoId: passiva.cartao.id, ligar: true, alvoTokenId: inimigo.vaga.tokenId, custo: null }
}

/**
 * As respostas a um lembrete, na ordem de tentar; a última ("Agora não" /
 * pular) sempre tira o lembrete. A Preparação para a Batalha: +20 no atributo
 * mais alto. O "a cada turno" (o efeito da passiva, o custo da forma e da
 * técnica mantida, o selo que tira por vez): Aplicar. O "ativar" de uma
 * passiva: Ativar. Com a opção `passivas` desligada, a Preparação e o "ativar"
 * vão direto ao "Agora não"; o "a cada turno" e o "Tentar sair" seguem iguais
 * (são regra e custo: o "Agora não" neles tiraria o dano e o custo).
 */
function respostasDoLembrete(lembrete: LembreteDaPassiva, lutador: Lutador, turnos: TurnosDaCena, sistema: SistemaDeRpg, inimigo: Lutador | undefined, opcoes: OpcoesDoRobo): PedidoDePassiva[] {
  const { tokenId } = lutador.vaga
  const { cartaoId } = lembrete
  const pular: PedidoDePassiva = { tipo: 'lembrete', tokenId, cartaoId, aplicar: false }
  if (ehLembreteDaPreparacao(lembrete)) {
    if (!opcoes.passivas) return [pular]
    const atributoId = atributoMaisAlto(lutador.copia, sistema)
    return atributoId === null ? [pular] : [{ tipo: 'lembrete', tokenId, cartaoId, aplicar: true, atributoId }, pular]
  }
  if (lembrete.tipo === 'porTurno') {
    // B9b (e), a Esperta: o custo da forma que tiraria o SP do golpe espera; a vez desfaz a forma (`formaQueTiraOSpDoGolpe`).
    const desfaz = opcoes.formas && opcoes.estrategia === 'esperta' && ehLembreteDoCustoDaForma(lembrete) && formaQueTiraOSpDoGolpe(lutador.copia, sistema, turnos.combate?.[lutador.copia.id]) === cartaoId
    return desfaz ? [] : [{ tipo: 'lembrete', tokenId, cartaoId, aplicar: true }, pular]
  }
  // Rework das condições (D8, E5): o robô sempre tenta sair (o host paga se puder, senão rola, como o NPC).
  if (ehLembreteDaSaida(lembrete)) return [{ tipo: 'lembrete', tokenId, cartaoId, aplicar: true }, pular]
  if (!opcoes.passivas) return [pular]
  const passiva = passivasDoLutador(turnos, sistema, lutador).find((candidata) => candidata.cartao.id === cartaoId)
  const ativar = passiva === undefined ? null : ativarPassiva(passiva, tokenId, inimigo)
  return ativar === null ? [pular] : [ativar, pular]
}

/**
 * AS PASSIVAS DO ROBÔ (fora da vez, sem gastar ação): os pedidos na ordem de
 * tentar (o primeiro que a batalha aceitar vale); lista vazia = nada a fazer.
 *  - Primeiro, o lembrete esperando resposta de uma ficha de pé que ele joga
 *    (`doRobo`, na ordem das vagas): `respostasDoLembrete`, que sempre termina
 *    no "Agora não" (o lembrete nunca fica preso);
 *  - sem lembrete, as passivas da ficha DA VEZ (se é dele) cujo gatilho já
 *    bateu ("pronta": o início, a rodada, a vida abaixo de tanto) e que ele
 *    pode pagar: Ativar, como o jogador que abre a tira Passivas na vez dele.
 * A passiva nunca ativa sozinha na regra: quem executa o robô chama isto antes
 * da vez. A "sempre" (vale sempre) e a de requisito que o app não confere
 * ficam como estão. Com a opção `passivas` desligada, nenhuma pronta ativa.
 */
export function passivasDoRobo(vista: VistaDasPassivas, doRobo: (tokenId: string) => boolean, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE): PedidoDePassiva[] {
  const { turnos, sistema } = vista
  if (sistema === null) return []
  const naLuta = lutadoresDePe(vista)
  const inimigoDe = (lutador: Lutador): Lutador | undefined => doMaisFerido(naLuta.filter((outro) => outro.vaga.lado !== lutador.vaga.lado))[0]
  for (const lutador of naLuta) {
    if (!doRobo(lutador.vaga.tokenId)) continue
    const lembrete = turnos.combate?.[lutador.copia.id]?.lembretes?.[0]
    if (lembrete !== undefined) return respostasDoLembrete(lembrete, lutador, turnos, sistema, inimigoDe(lutador), opcoes)
  }
  if (!opcoes.passivas) return []
  const carta = cartaDaVez(turnos)
  const daVez = carta === null ? undefined : naLuta.find((lutador) => lutador.vaga.tokenId === carta.tokenId)
  if (daVez === undefined || !doRobo(daVez.vaga.tokenId)) return []
  const inimigo = inimigoDe(daVez)
  const pedidos: PedidoDePassiva[] = []
  for (const passiva of passivasDoLutador(turnos, sistema, daVez)) {
    if (passiva.estado !== 'pronta' || passiva.motivo !== null || passiva.custo.tipo === 'pergunta') continue
    const ativar = ativarPassiva(passiva, daVez.vaga.tokenId, inimigo)
    if (ativar !== null) pedidos.push(ativar)
  }
  return pedidos
}

/** A próxima jogada do robô: a reação esperando, ou a vez; `null` = sem vez (a luta não começou ou a vez sumiu). */
export function jogadaDoRobo(vista: VistaDoRobo, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE): JogadaDoRobo | null {
  const pedido = reacaoPendente(vista, opcoes)
  if (pedido !== null) return { tipo: 'reagir', pedido }
  const carta = cartaDaVez(vista.turnos)
  if (carta === null) return null
  const { golpes, andar } = vezDoRobo(vista, carta, opcoes)
  return { tipo: 'vez', tokenId: carta.tokenId, esperado: { cartaId: carta.id, rodada: vista.turnos.rodada }, golpes, ...(andar === null ? {} : { andar }) }
}

/**
 * Por que o robô deixa a técnica de fora, lida a ficha como o menu a lê (a
 * técnica com a arma que quem chama escolheu); `null` = ele a usa quando o
 * papel dela aparece (a passiva fica com `passivasDoRobo`). O texto é o de
 * `PULOS_DO_ROBO` (`coberturaDoRobo.ts`): a tela "O que ficou de fora" (B4)
 * mostra o mesmo que o robô segue. O que muda na luta (o SP curto, a recarga,
 * a ação gasta) não entra: isso é o `motivo` do menu, na hora.
 */
export function motivoDoPulo(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg, esperta = false): string | null {
  if (tecnica.acao === 'passiva') return null
  const pulo = puloDaTecnica(tecnica, personagem, sistema, esperta)
  return pulo === null ? null : PULOS_DO_ROBO[pulo]
}

/**
 * B9b (sobra 2 da B4): o motivo conhecido do robô para a técnica que ele usa e nunca saiu nas lutas (a regra que a deixa
 * para trás), pelo papel dela; `null` = sem motivo próprio (a tela diz só "nunca usada em N lutas"). O golpe só tem o
 * motivo quando outro golpe da ficha (`daFicha`, fora da luta) dá mais dano: o mais forte que nunca saiu fica sem.
 */
export function porQueNuncaSai(tecnica: TecnicaNoMenu, daFicha: readonly TecnicaNoMenu[], esperta = false): string | null {
  if (tecnica.tipo.tipo === 'reacao') return PORQUE_DA_REACAO
  switch (papelDaTecnica(tecnica, esperta)) {
    case 'golpe': {
      const dano = tecnica.dano.tipo === 'valor' ? tecnica.dano.valor : null
      let maisForte: { nome: string; dano: number } | null = null
      for (const outra of daFicha) {
        if (outra.dano.tipo !== 'valor' || papelDaTecnica(outra, esperta) !== 'golpe' || (maisForte !== null && outra.dano.valor <= maisForte.dano)) continue
        maisForte = { nome: outra.cartao.nome.trim() || 'outro golpe', dano: outra.dano.valor }
      }
      return dano === null || maisForte === null || maisForte.dano <= dano ? null : `o golpe de mais dano (${maisForte.nome}) sempre ganhou dela`
    }
    case 'cura':
      return porQueACuraNaoSai(limpezaDe(tecnica.cartao), esperta)
    case 'dissipa':
      return 'nenhum inimigo teve condição positiva que ela tira'
    case 'terreno': {
      const jeito = jeitoDoTerreno(pecasDoCartao(tecnica.cartao))
      return jeito === null ? null : PORQUE_DO_TERRENO[jeito]
    }
    default:
      return null
  }
}

/** O motivo da cura que nunca saiu; L9 (ROB): na Esperta, pelo recurso dela (`alvosPeloRecurso`). */
function porQueACuraNaoSai(limpeza: LimpezaAMao | null, esperta: boolean): string {
  if (esperta && limpeza?.recurso === 'sp') return 'o SP só volta em quem não paga o golpe de mais dano da ficha'
  if (esperta && limpeza?.recurso === 'escudo') return 'o Escudo só sai em quem está sem Escudo'
  if (esperta && limpeza !== null && soTiraCondicoes(limpeza)) return 'ninguém do lado teve condição negativa que ela tira'
  return `a cura só sai com alguém do lado abaixo de ${Math.round(VIDA_QUE_PEDE_CURA * 100)}% da vida`
}

/** L9 (ROB): a limpeza que não devolve recurso e só tira condições (a cura "0", sem o "só cura"). */
function soTiraCondicoes(limpeza: LimpezaAMao): boolean {
  return limpeza.recurso === undefined && limpeza.soCura !== true && limpeza.cura.trim() === '0'
}

/** B10: o motivo da troca, do Resgate e da Muralha que nunca saíram (a regra de `terrenos`). */
const PORQUE_DO_TERRENO: Readonly<Record<JeitoDoTerreno, string>> = {
  troca: 'nenhum aliado abaixo da metade da vida ficou colado num inimigo, ao alcance dela, com quem usa longe de inimigos',
  resgate: 'nenhum aliado caído ou abaixo da metade da vida ficou colado num inimigo, ao alcance dela, com quem usa longe de inimigos',
  muralha: 'nenhum inimigo de alcance curto ficou a 2 casas ou mais com as casas da parede livres entre os dois (ou a parede dela já estava de pé)',
}

/** B9b: o motivo da técnica de reação que nunca saiu (a regra de `tecnicaDaReacao`). */
const PORQUE_DA_REACAO = 'a reação só sai no golpe que tira 25% da vida de agora ou mais'

/**
 * B4: as opções do menu que ligam a técnica que o robô usa na vez (a cura em `cura`; o Buff e o Debuff sem dano em
 * `apoio`; B5: o reviver em `reviver`, o custo perguntado em `custoPerguntado`); vazio = o golpe, que sai sempre. O "nunca
 * usada" da tela diz a primeira desligada.
 */
export function opcoesDaTecnica(tecnica: TecnicaNoMenu, esperta = false): (keyof OpcoesDoRobo)[] {
  // B5: a de custo perguntado (com valor de partida) sai só com `custoPerguntado`, além da opção do papel dela.
  const opcoes: (keyof OpcoesDoRobo)[] = tecnica.custo.tipo === 'pergunta' ? ['custoPerguntado'] : []
  // B6: a técnica só de reação sai no lugar do d20, pela opção `reacoes`.
  if (tecnica.tipo.tipo === 'reacao') return [...opcoes, 'reacoes']
  // B5: a de reviver vai no aliado caído, pela opção `reviver`.
  if (temReviver(tecnica.cartao)) return [...opcoes, 'reviver']
  // L7 (MOV): o salto até a casa escolhida só sai com o mapa (`saltoDaVez`).
  if (saltoDaTecnica(tecnica.cartao) !== null) return [...opcoes, 'mapa']
  const papel = papelDaTecnica(tecnica, esperta)
  if (papel === 'cura') return [...opcoes, 'cura']
  // B10: a troca, o Resgate e a Muralha da Esperta só saem com o mapa (`terrenos`).
  if (papel === 'terreno') return [...opcoes, 'mapa']
  return papel === 'ajuda' || papel === 'debuff' || papel === 'dissipa' ? [...opcoes, 'apoio'] : opcoes
}

/**
 * B5: as opções que ligam o item da mochila no robô (sempre `consumiveis`, mais a do papel dele), ou o texto de
 * `PULOS_DO_ROBO` de por que ele fica de fora (o Antídoto, que só tira condição; o item de ação perguntada).
 */
export function usoDoItemNoRobo(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg): (keyof OpcoesDoRobo)[] | string {
  const pulo = puloDaTecnica(tecnica, personagem, sistema)
  if (temReviver(tecnica.cartao)) return pulo === null ? ['consumiveis', 'reviver'] : PULOS_DO_ROBO[pulo]
  const papel = papelDoItem(tecnica, sistema)
  // O de condição sem dano não tem papel de técnica ("sem papel"), mas o robô o usa como o Debuff (`papelDoItem`).
  if (pulo !== null && !(pulo === 'semPapel' && papel !== null)) return PULOS_DO_ROBO[pulo]
  if (papel === null) return PULOS_DO_ROBO.semPapel
  if (papel === 'golpe') return ['consumiveis']
  return papel === 'cura' ? ['consumiveis', 'cura'] : ['consumiveis', 'apoio']
}

/** A linha de `PULOS_DO_ROBO` da técnica, na ordem em que o robô confere (`legivel`, `custoQueDerruba`, `papelDaTecnica`, `curas`). */
function puloDaTecnica(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg, esperta = false): PuloDoRobo | null {
  if (tecnica.cartao.aMao === true) return 'aMao'
  // B5: com valor de partida, o custo perguntado sai pela opção `custoPerguntado` (`comOCustoDePartida`); sem ele, de fora.
  if (tecnica.custo.tipo === 'pergunta' && tecnica.custo.sugestao === null) return 'custoPerguntado'
  if (tecnica.acao === null) return 'semAcao'
  if (custoQueDerruba(tecnica, personagem, sistema)) return 'custoQueDerruba'
  // B6: a só de reação nunca sai na vez; no lugar do d20, a que anula ou vale contra Overload e Surpresa (`roboDaReacao.ts`).
  if (tecnica.tipo.tipo === 'reacao') return reacaoQueORoboUsa(tecnica.cartao, tecnica.overload, esperta) ? null : 'reacaoQueNaoAnula'
  // B5: o reviver não tem papel de golpe nem de cura: vai no aliado caído (`revives`, opção `reviver`).
  if (temReviver(tecnica.cartao)) return null
  // L7 (MOV): o salto até a casa escolhida vai antes do golpe que não alcança (`saltoDaVez`, opção `mapa`).
  if (saltoDaTecnica(tecnica.cartao) !== null) return null
  // B9b (i): a Esperta usa o Buff com dano que mira inimigo (golpe) e o dissipar puro.
  const papel = papelDaTecnica(tecnica, esperta)
  if (papel === 'cura') {
    // A cura de fora da luta: sem carga guardada e sem selo somando, como no começo da luta (o mesmo corte de `curas`).
    const quanto = quantoCura(tecnica, { personagem, sistema, combate: undefined, bonus: bonusDaBatalha(undefined, '') })
    // L9 (ROB): a Esperta usa a que só tira condições, em quem tem a negativa (`alvosPeloRecurso`).
    const limpeza = limpezaDe(tecnica.cartao)
    if (esperta && limpeza !== null && soTiraCondicoes(limpeza)) return null
    return quanto !== null && quanto <= 0 ? 'curaQueNaoDevolve' : null
  }
  if (papel !== null) return null
  if (limpezaDe(tecnica.cartao) !== null) return 'curaComDano'
  if (ehDeAjuda(tecnica)) return 'ajudaComDano'
  if (tecnica.dano.tipo === 'naoEntende' || tecnica.dano.tipo === 'precisaArma') return 'danoIlegivel'
  return 'semPapel'
}
