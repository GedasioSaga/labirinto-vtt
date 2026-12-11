import { valorDoRank } from '../ajusteDaFicha'
import { acoesDaCarta } from '../batalha/golpe'
import { type TecnicaNoMenu } from '../batalha/acoes'
import {
  type LembreteDaPassiva,
  type PedidoDeAcao,
  type PedidoDeMarca,
  type PedidoDePassiva,
  type PedidoDeReacao,
} from '../batalha/combate'
import { type ComoMarca } from '../batalha/marca'
import { pecasDoCartao } from '../batalha/mecanica/leitura'
import { limpezaDe, type LimpezaAMao } from '../batalha/mecanicasAMao'
import { passivasDe, passivasLigadas, type PassivaNaTira } from '../batalha/passivas'
import { ehLembreteDaPreparacao } from '../batalha/preparacao'
import { ehLembreteDaSaida } from '../batalha/condicoesNaVez'
import { bonusDaBatalha, bonusDaReacao, selosDoToken } from '../batalha/selos'
import { ehLembreteDoCustoDaForma } from '../batalha/custoPorTurno'
import { cartaDaVez, type CartaDaOrdem, type TurnosDaCena } from '../batalha/turnos'
import { reacaoDoRobo, reacaoDosInvocados } from '../arena/reacaoDoBoneco'
import { type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { PULOS_DO_ROBO, type PuloDoRobo } from './coberturaDoRobo'
import { type VagaDaLuta } from './mesaEmMemoria'
import { OPCOES_DE_HOJE, type OpcoesDoRobo } from './opcoesDoRobo'
import { escolhasDoRobo, reacaoQueORoboUsa, type QuemReage } from './roboDaReacao'
import { temReviver } from './roboDosItens'
import { jeitoDoTerreno, type JeitoDoTerreno } from './roboDoTerreno'
import { type VistaDoRobo, type AndarDoRobo, type VistaDasPassivas, type JogadaDoRobo, type Lutador, type GolpeCandidato } from './doRobo/tipos'
import { lutadoresDePe, doMaisFerido } from './doRobo/lutadores'
import { custoQueDerruba, ehDeAjuda, papelDaTecnica } from './doRobo/leituraDaTecnica'
import { golpesNoAlvo, candidatosNoAlvo, emOrdem } from './doRobo/golpes'
import { VIDA_QUE_PEDE_CURA, quantoCura, formaQueTiraOSpDoGolpe, papelDoItem, soTiraCondicoes } from './doRobo/apoio'
import { saltoDaTecnica, andarDaVez } from './doRobo/mapa'
import { lerACarta, abateDaVez, vezDoRobo } from './doRobo/vez'
export { GOLPES_POR_VEZ_MAX } from './doRobo/vez'
export { decisoesDasFormasDoMestre } from './doRobo/apoio'
export { seloDaMira } from './doRobo/pedidos'
export { danoNoTeto } from './doRobo/leituraDaTecnica'
export type { VistaDoRobo, MapaDaVista, AndarDoRobo, VistaDasPassivas, JogadaDoRobo } from './doRobo/tipos'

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
 * Os pedaços moram em `doRobo/`, em camadas (ver o CLAUDE.md de lá); aqui ficam as entradas e os motivos de pulo.
 *
 * Puro: sem store, sem DOM.
 */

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

/**
 * O que a carta da vez tenta, em ordem (ver "A ORDEM DA VEZ" no topo): cura,
 * forma, ajuda, concentrar, golpes, concentrar. Lista vazia = passar a vez.
 * A opção desligada tira o passo dela (`opcoes`): o resto segue igual.
 */
export function golpesDoRobo(vista: VistaDoRobo, carta: CartaDaOrdem, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE): PedidoDeAcao[] {
  return vezDoRobo(vista, carta, opcoes).golpes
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
