import type { Token } from '../../types/map'
import { valorDoRank } from '../ajusteDaFicha'
import type { CompanionNaBatalha } from '../caracteristicas/tipos'
import { entraNaBatalha, fichaSemHp } from '../livros/combate'
import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { combateVazio, type AjudaPendente, type CombateDoPersonagem, type ContraAtaque, type FormaNaBatalha, type FormaPendente, type GolpeDaBatalha, type InvocacaoPendente, type InvocadoNaBatalha, type LembreteDaMarca, type SeloDaBatalha, type ZonaDaBatalha } from './combate'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { contarSelos } from './selos'
import { semODanoDaVez } from './rastro'
import type { FatosDoGolpe } from './valeEm'
import { cartoesLigados, fatorDaVelocidade } from './mecanicasAMao'

/**
 * ORDEM DOS TURNOS DA BATALHA ONE PIECE (F1 de
 * docs/planos/batalha-one-piece-f1-plano.md; decisões 2, 3 e 4 de
 * docs/planos/batalha-one-piece-2026-10-30.md): a fila de cartas, a vez, a
 * rodada, as cartas extras e o desempate de uma cena em batalha.
 *
 * Estado da SESSÃO do mestre (`stores/batalhaStore.ts`): nunca vai ao
 * `map.json` nem, inteiro, ao jogador — o recorte dele sai de
 * `vistaDoJogador.ts`, sem Agilidade, d20 nem marca de empate.
 *
 * Os campos `extras` e `gastos` já existem para a F2 (ações extras dadas pelo
 * mestre e ações gastas na vez) e ficam vazios na F1: assim a forma do estado
 * e o Desfazer não mudam quando a F2 chegar.
 *
 * Puro: sem store, sem rede. Relógio e d20 entram por parâmetro.
 */

/** Como o empate de Agilidade se resolve: o app rola 1d20, ou o mestre arrasta ("Eu decido"). */
export type Desempate = 'd20' | 'manual'

/** A carta extra (e a ação extra) vale só nesta rodada, ou em todas até o mestre tirar. */
export type DuracaoDaExtra = 'rodada' | 'sempre'

export interface CartaDaOrdem {
  /** `carta_<rand>`. A carta extra tem id próprio e o MESMO `tokenId` da original. */
  id: string
  tokenId: string
  /**
   * O personagem ligado ao token (`Token.characterId`), lido na inclusão e no
   * "Ordenar". `null` = ficha sem personagem: entra na ordem, sem perfil nem vida.
   */
  personagemId: string | null
  /** O nome do token na inclusão: o texto do registro e o painel do mestre. O jogador lê o nome do recorte dele, não este. */
  nome?: string
  /** Só na carta extra: quanto ela dura e em que rodada nasceu. */
  extra?: { duracao: DuracaoDaExtra; criadaNaRodada: number }
  /**
   * Invocação: a carta do BANDO de um dono (decisão 3 de
   * docs/planos/batalha-invocacao-plano.md). `tokenId` = `id` =
   * `bando_<donoTokenId>` (não é token do mapa) e `personagemId` null: quem
   * age é o mestre, com cada invocado (`membrosDoBando` em `invocacao.ts`).
   */
  bando?: { donoTokenId: string }
}

/** F2: ações a mais que o mestre deu para a vez de uma carta (atacar duas vezes). Na F1, nunca preenchido. */
export interface AcoesExtras {
  simples: number
  bonus: number
  mov: number
  duracao: DuracaoDaExtra
  /** F2: a rodada em que foi dada. As "rodada" somem quando a carta passa a vez e quando a rodada vira. */
  rodada?: number
  /**
   * Rework das habilidades (PLANO.md D10): o cartão da forma que deu as ações a mais (a Transformação
   * com "ações a mais"). Somem quando a forma desliga ou acaba. Ausente = dadas pelo mestre.
   */
  daForma?: string
}

/**
 * F2: o que a carta já gastou NESTA vez. Zera no "Passar a vez". Contador, e
 * não booleano, porque as ações extras dão mais de uma Simples; a Completa
 * conta 1 Simples + 1 Movimento. Reação não entra: não tem limite (decisão 8).
 */
export interface GastoDaVez {
  simples: number
  movimento: number
  bonus: number
  /** Blocos andados nesta vez, para o "Mov 2/4" (conta e não trava, decisão 6). */
  blocos: number
  /** R6 (lote de 01/11): usou a ação Atacar nesta vez (libera o ataque adicional da forma, `ataqueExtra`). Ausente = não. */
  atacou?: true
  /**
   * F2 (revisão da fatia F): lançou algum golpe nesta vez (Atacar ou técnica,
   * também a de ação livre, que não soma nos contadores). Não libera o ataque
   * adicional (isso é só do `atacou`). Ausente = não.
   */
  golpeou?: true
}

export interface TurnosDaCena {
  /** A ordem, da primeira à última carta da rodada. */
  cartas: readonly CartaDaOrdem[]
  /** Id da carta da vez; `null` antes de começar. */
  vez: string | null
  /** 1 em diante. */
  rodada: number
  desempate: Desempate
  /** cartaId → d20 rolado no desempate. Só o mestre vê. */
  d20: Readonly<Record<string, number>>
  /** cartaId → grupo de empate (modo "manual"). A marca fica até o mestre arrastar. Só o mestre vê. */
  empates: Readonly<Record<string, number>>
  /** F2: cartaId → ações extras dadas pelo mestre. */
  extras: Readonly<Record<string, AcoesExtras>>
  /** F2: cartaId → o que já gastou nesta vez. */
  gastos: Readonly<Record<string, GastoDaVez>>
  /** F2: personagemId → recargas, usos, Overload, carga e armas. Mora aqui para o Desfazer voltá-lo. Ausente = ninguém agiu. */
  combate?: Readonly<Record<string, CombateDoPersonagem>>
  /** F2: os golpes que ainda têm alvo esperando a reação (no máximo `GOLPES_PENDENTES_MAX`). */
  golpes?: readonly GolpeDaBatalha[]
  /** F2 (Q6): os contra-ataques ganhos e ainda não usados. */
  contras?: readonly ContraAtaque[]
  /** F3: personagemId → a forma ativada pelo menu nesta batalha (e a imagem escolhida). Ausente = nenhuma. */
  formas?: Readonly<Record<string, FormaNaBatalha>>
  /** F3: os selos com duração, por token (no máximo `SELOS_MAX`). Ausente = nenhum. */
  selos?: readonly SeloDaBatalha[]
  /** Kit magnético (E4): as zonas no chão (o efeito Zona da técnica), no máximo `ZONAS_MAX` (zona.ts). Ausente = nenhuma. */
  zonas?: readonly ZonaDaBatalha[]
  /** Invocação: os invocados no mapa (no máximo `INVOCADOS_MAX`). Agem na carta do bando do dono. Ausente = nenhum. */
  invocados?: readonly InvocadoNaBatalha[]
  /** Invocação: os pedidos aceitos esperando o mestre pôr no mapa (no máximo `INVOCACOES_PENDENTES_MAX`). Ausente = nenhum. */
  invocacoes?: readonly InvocacaoPendente[]
  /** Construtor C6: as formas pedidas esperando o mestre decidir os números (no máximo `FORMAS_PENDENTES_MAX`). Ausente = nenhuma. */
  formasPendentes?: readonly FormaPendente[]
  /** R1 (lote de 01/11): os lembretes "Marcar o alvo?" esperando resposta (no máximo `LEMBRETES_DA_MARCA_MAX`). Ausente = nenhum. */
  lembretesDaMarca?: readonly LembreteDaMarca[]
  /**
   * REQUISITOS, fase B3 (G5 "um aliado caiu nesta batalha"): o tokenId de cada queda (HP de mais
   * de 0 para 0 ou menos) nesta batalha, uma entrada por queda (a mesma ficha caída duas vezes
   * aparece duas vezes: o Desfazer de uma tira só uma). Até `QUEDAS_MAX`. Ausente = ninguém caiu.
   */
  jaCairam?: readonly string[]
  /**
   * REQUISITOS, fase E: os pedidos de ajuda a um aliado esperando resposta, e os avisos dos que
   * fecharam sem aceite (até `AJUDAS_PENDENTES_MAX`). Nunca vai à batalha salva. Ausente = nenhum.
   */
  pedidosDeAjuda?: readonly AjudaPendente[]
  /**
   * COMPANION (docs/design/caracteristicas/PLANO-COMPANION.md): as fichas ligadas que os donos
   * levaram, cada uma com carta própria. O jogador dono joga a vez delas. Ausente = nenhum.
   */
  companions?: readonly CompanionNaBatalha[]
  /** COMPANION: os personagemIds dos donos que ainda escolhem quem vai ("Aira escolhendo…"). Ausente = ninguém. */
  escolhendoCompanions?: readonly string[]
  /** A peça "De pé" (queda.ts): personagemId → em que pé está a queda dele. Só de quem tem a peça. Ausente = ninguém. */
  quedas?: Readonly<Record<string, QuedaNaBatalha>>
}

/** Quem deu o último golpe em quem está na queda: o prêmio por derrubar espera ele cair de verdade. */
export interface QuemDerrubaNaQueda {
  personagemId: string
  tokenId: string
  /** Os fatos do golpe, para o "só em" dos acumuladores e dos gatilhos. */
  golpe?: FatosDoGolpe
}

/**
 * A queda de uma ficha com a peça "De pé". `inteiro` = com vida; `pergunta` = chegou a 0 e a batalha espera a resposta;
 * `dePe` = ativou, o selo o segura; `caiu` = caiu de verdade.
 */
export interface QuedaNaBatalha {
  tokenId: string
  fase: 'inteiro' | 'pergunta' | 'dePe' | 'caiu'
  /** Na pergunta: os cartões que ele pode ativar agora. */
  tecnicas?: readonly string[]
  porQuem?: QuemDerrubaNaQueda
  /** Quantas vezes já caiu de verdade nesta batalha, mesmo que tenha levantado (o Desfazer tira uma). Ausente = nenhuma. */
  caiuVezes?: number
}

/** Já caiu nesta batalha: pela queda de sempre (`jaCairam`) ou pela da peça "De pé" (o requisito "o dono cair a 0", com "e também depois"). */
export function jaCaiuNaBatalha(turnos: Pick<TurnosDaCena, 'jaCairam' | 'quedas'>, tokenId: string, personagemId: string): boolean {
  return (turnos.jaCairam ?? []).includes(tokenId) || (turnos.quedas?.[personagemId]?.caiuVezes ?? 0) > 0
}

/** A ficha está a 0 e mesmo assim não conta como caída: a pergunta espera, ou o "De pé" a segura. */
export function seguraDePe(quedas: TurnosDaCena['quedas'], personagemId: string | null): boolean {
  const fase = personagemId === null ? undefined : quedas?.[personagemId]?.fase
  return fase === 'pergunta' || fase === 'dePe'
}

/** Quem fez a ação que entra no registro. O `nome` do jogador é o da mesa, na hora. */
export type AutorDaAcao = { tipo: 'mestre' } | { tipo: 'jogador'; playerId: string; nome: string }

/** "Turno N/M": a posição da vez e o total de cartas. */
export interface TurnoNoM {
  n: number
  m: number
}

/** A carta da vez, ou `null` (não começou, ou a vez aponta para carta que sumiu). */
export function cartaDaVez(turnos: TurnosDaCena): CartaDaOrdem | null {
  if (turnos.vez === null) return null
  return turnos.cartas.find((carta) => carta.id === turnos.vez) ?? null
}

/** Q6: o contra-ataque que nasce agora, carimbado com a vez e a rodada de agora (a vez espera por ele). */
export function contraGanhoAgora(turnos: Pick<TurnosDaCena, 'vez' | 'rodada'>, ganho: Omit<ContraAtaque, 'rodada' | 'vez'>): ContraAtaque {
  return turnos.vez === null ? { ...ganho, rodada: turnos.rodada } : { ...ganho, rodada: turnos.rodada, vez: turnos.vez }
}

/**
 * Conserto de 19/11/2026 ("acertou o contra-ataque e nada acontece: é para ir
 * para quem acertou o contra-ataque escolher o golpe e então voltar para quem
 * fez o primeiro ataque"): os contra-ataques ganhos NESTA vez (mesma carta,
 * mesma rodada) por outra ficha que não a da vez. Enquanto houver um, quem
 * tem a vez espera: a escolha é de quem contra-ataca; usado (golpe, técnica
 * ou Mover), a vez segue do ponto em que estava. O guardado de outra vez não
 * segura nada (fica só no menu do dono, como antes).
 */
export function contrasQueSeguramAVez(turnos: TurnosDaCena): ContraAtaque[] {
  const daVez = cartaDaVez(turnos)
  if (daVez === null) return []
  return (turnos.contras ?? []).filter((contra) => contra.vez === daVez.id && contra.rodada === turnos.rodada && contra.tokenId !== daVez.tokenId)
}

/**
 * "Turno N/M". Com `visivel`, conta só as cartas que passam (o recorte do
 * jogador, decisão Q1): `m` = quantas ele vê, `n` = a posição da vez entre
 * elas. Vez numa carta que ele não vê conta as visíveis que já passaram — o
 * jogador lê "Turno 2/5" e "Vez de alguém fora da sua vista", sem saber
 * quantas cartas escondidas há. Sem vez, `n` = 0.
 */
export function turnoNoM(turnos: TurnosDaCena, visivel: (carta: CartaDaOrdem) => boolean = () => true): TurnoNoM {
  let m = 0
  let n = 0
  let passouDaVez = false
  for (const carta of turnos.cartas) {
    const conta = visivel(carta)
    if (conta) m += 1
    if (passouDaVez) continue
    if (conta) n += 1
    if (carta.id === turnos.vez) passouDaVez = true
  }
  // Sem vez (ou vez que sumiu) nada "passou": nenhuma carta jogou ainda nesta conta.
  return { n: passouDaVez ? n : 0, m }
}

/**
 * Os tokens cuja ficha está com a vida em 0 (decisão Q3: a carta deles é
 * pulada no "Passar a vez"; o mestre ainda pode dar a vez a ela). Sem sistema
 * de vida, sem personagem ou sem máximo: não caiu — na dúvida a carta joga.
 * Quem está de pé pela peça "De pé" (`seguraDePe`) também não caiu.
 */
export function tokensCaidos({ cartas, quedas }: Pick<TurnosDaCena, 'cartas' | 'quedas'>, personagens: readonly Personagem[], sistema: SistemaDeRpg | null): ReadonlySet<string> {
  const recurso = recursoDeVida(sistema)
  const caidos = new Set<string>()
  if (recurso === null) return caidos
  const porId = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  for (const carta of cartas) {
    if (carta.personagemId === null) continue
    const personagem = porId.get(carta.personagemId)
    if (personagem === undefined) continue
    const vida = vidaDoPersonagem(personagem, recurso)
    if (vida !== null && vida.atual <= 0 && !seguraDePe(quedas, carta.personagemId)) caidos.add(carta.tokenId)
  }
  return caidos
}

/**
 * A carta que vem depois da vez, dando a volta na ordem e pulando as de token
 * caído (`caidos`, de `tokensCaidos`) e as que `visivel` recusa. `null` = sem
 * vez, ou nenhuma outra carta joga. Pode ser a própria vez, se ela for a única
 * que joga (a rodada seguinte).
 */
export function proximaCarta(
  turnos: TurnosDaCena,
  caidos: ReadonlySet<string>,
  visivel: (carta: CartaDaOrdem) => boolean = () => true,
): CartaDaOrdem | null {
  const { cartas } = turnos
  const indice = cartas.findIndex((carta) => carta.id === turnos.vez)
  if (indice < 0) return null
  for (let passo = 1; passo <= cartas.length; passo += 1) {
    const carta = cartas[(indice + passo) % cartas.length]
    if (carta !== undefined && !caidos.has(carta.tokenId) && visivel(carta)) return carta
  }
  return null
}

// ───────────────────────────────────────────────────────────────────────────
// Montar e mudar a ordem (o reducer que a store chama). Toda função devolve
// estado NOVO; nada mudou = o MESMO objeto, para a store não subir revisão.
// ───────────────────────────────────────────────────────────────────────────

/** Uma carta guardada com a posição em que estava: o Desfazer a põe de volta ali. */
export interface CartaNoLugar {
  carta: CartaDaOrdem
  indice: number
}

/** Teto do d20 do desempate e de re-rolagens do mesmo grupo (grupo com mais de 20 nunca fica todo diferente). */
const LADOS_DO_D20 = 20
const REROLAGENS_MAX = 50

const SEM_NUMEROS: Readonly<Record<string, number>> = {}
const SEM_EXTRAS: Readonly<Record<string, AcoesExtras>> = {}
const SEM_GASTOS: Readonly<Record<string, GastoDaVez>> = {}

export function novoIdDeCarta(): string {
  return `carta_${crypto.randomUUID()}`
}

/** A ordem de uma batalha que acabou de ligar sem ninguém: rodada 1, sem vez. */
export function turnosVazios(desempate: Desempate = 'd20'): TurnosDaCena {
  return { cartas: [], vez: null, rodada: 1, desempate, d20: SEM_NUMEROS, empates: SEM_NUMEROS, extras: SEM_EXTRAS, gastos: SEM_GASTOS }
}

/** A carta de um token (sem ser extra). */
export function novaCarta(tokenId: string, personagemId: string | null, nome?: string): CartaDaOrdem {
  const carta: CartaDaOrdem = { id: novoIdDeCarta(), tokenId, personagemId }
  if (nome !== undefined) carta.nome = nome
  return carta
}

/**
 * A Agilidade que ordena: o total do atributo (`valorDoRank`). O sistema sem
 * a chave `agilidade` usa o atributo de NOME "Agilidade"; sem nenhum dos dois,
 * todo mundo vale 0 (e a ordem fica a da inclusão, com empate geral).
 * F2b (Ignição): é a "Velocidade" da ficha; a forma ligada que a multiplica
 * (`fatorDaVelocidade`, ×1,2) entra aqui, para baixo. Vale no Iniciar, no
 * "Ordenar pela Agilidade" e na virada da rodada para quem ligou ou
 * desligou a forma (`passarVez` com as agilidades); no meio da rodada a
 * ordem não se mexe (tiraria a vez de quem já esperava).
 */
export function agilidadeDe(personagem: Personagem, sistema: SistemaDeRpg | null): number {
  if (sistema === null) return 0
  const atributo =
    sistema.atributos.find((candidato) => candidato.id === 'agilidade') ??
    sistema.atributos.find((candidato) => candidato.nome.trim().toLocaleLowerCase('pt-BR') === 'agilidade')
  if (atributo === undefined) return 0
  const valor = valorDoRank(personagem, atributo.id) * fatorDaVelocidade(cartoesLigados(personagem))
  return Number.isFinite(valor) ? Math.floor(valor) : 0
}

type TokenDaOrdem = Pick<Token, 'id' | 'characterId' | 'name' | 'hidden'>

/**
 * As cartas de quem entra na luta ao Iniciar: toda ficha da cena com
 * personagem ligado (que ainda existe) e não escondida no editor, maior
 * Agilidade primeiro. O empate fica na ordem do mapa: `ordenarPelaAgilidade`
 * o resolve (d20 ou marca).
 *
 * MUNDO DO LIVRO (M1): sem `incluir`, o NPC "Só no cenário" fica fora
 * (`entraNaBatalha`). Com `incluir` (os ids de token MARCADOS na caixa "Quem
 * entra na batalha?"), entram só eles — inclusive o de cenário que o mestre
 * marcou com a própria ficha: a escolha dele na caixa vale para esta batalha.
 */
export function combatentesIniciais(
  tokens: readonly TokenDaOrdem[],
  personagens: readonly Personagem[],
  sistema: SistemaDeRpg | null,
  incluir?: ReadonlySet<string>,
): CartaDaOrdem[] {
  const porId = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  const comAgilidade: { carta: CartaDaOrdem; agilidade: number }[] = []
  for (const token of tokens) {
    if (token.hidden === true || token.characterId === null) continue
    if (incluir !== undefined && !incluir.has(token.id)) continue
    const personagem = porId.get(token.characterId)
    if (personagem === undefined) continue
    if (incluir === undefined && !entraNaBatalha(personagem)) continue
    // F2 (fatia A, resposta da Saga): ficha sem HP não entra, nem marcada na caixa, nem no treino, no duelo ou na Arena.
    if (fichaSemHp(personagem, sistema)) continue
    comAgilidade.push({ carta: novaCarta(token.id, personagem.id, token.name), agilidade: agilidadeDe(personagem, sistema) })
  }
  // `sort` é estável: empate fica na ordem do mapa.
  return comAgilidade.sort((a, b) => b.agilidade - a.agilidade).map(({ carta }) => carta)
}

/** A Agilidade de cada carta (pelo personagem dela); carta sem personagem, ou de personagem apagado, vale 0. */
export function agilidadesDasCartas(cartas: readonly CartaDaOrdem[], personagens: readonly Personagem[], sistema: SistemaDeRpg | null): Map<string, number> {
  const porId = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  const agilidades = new Map<string, number>()
  for (const carta of cartas) {
    const personagem = carta.personagemId === null ? undefined : porId.get(carta.personagemId)
    agilidades.set(carta.id, personagem === undefined ? 0 : agilidadeDe(personagem, sistema))
  }
  return agilidades
}

/** Rola para cada carta do grupo até todas saírem diferentes (no teto de tentativas, o empate que sobrar fica estável). */
function rolarGrupo(grupo: readonly CartaDaOrdem[], rolarD20: () => number): Map<string, number> {
  let rolagens = new Map<string, number>()
  for (let tentativa = 0; tentativa < REROLAGENS_MAX; tentativa += 1) {
    rolagens = new Map(grupo.map((carta) => [carta.id, Math.min(LADOS_DO_D20, Math.max(1, Math.trunc(rolarD20())))]))
    if (new Set(rolagens.values()).size === grupo.length) break
  }
  return rolagens
}

/** Cada carta extra logo depois da original do mesmo token; extra sem original vai ao fim, na ordem em que estava. */
function comExtrasAoLado(originais: readonly CartaDaOrdem[], extras: readonly CartaDaOrdem[]): CartaDaOrdem[] {
  const ordem: CartaDaOrdem[] = []
  const usadas = new Set<string>()
  for (const carta of originais) {
    ordem.push(carta)
    for (const extra of extras) {
      if (extra.tokenId !== carta.tokenId || usadas.has(extra.id)) continue
      usadas.add(extra.id)
      ordem.push(extra)
    }
  }
  return [...ordem, ...extras.filter((extra) => !usadas.has(extra.id))]
}

/**
 * "Ordenar pela Agilidade" (e o Iniciar): maior primeiro. Empate em "d20": o
 * app rola 1d20 para cada um do grupo (re-rola até sair diferente) e grava o
 * número na carta (`d20`, só o mestre vê); em "manual", grava a marca do
 * grupo (`empates`) e a ordem fica a de antes, para o mestre arrastar. A
 * carta extra fica logo depois da original. A vez não muda de carta.
 */
export function ordenarPelaAgilidade(turnos: TurnosDaCena, agilidades: ReadonlyMap<string, number>, rolarD20: () => number): TurnosDaCena {
  // Invocação: a carta do bando não entra na conta; volta logo depois das cartas do dono (`comBandosAoLado`).
  const bandos = turnos.cartas.filter((carta) => carta.bando !== undefined)
  const originais = turnos.cartas.filter((carta) => carta.extra === undefined && carta.bando === undefined)
  const extras = turnos.cartas.filter((carta) => carta.extra !== undefined && carta.bando === undefined)
  const agilidade = (carta: CartaDaOrdem): number => agilidades.get(carta.id) ?? 0
  const ordenadas = [...originais].sort((a, b) => agilidade(b) - agilidade(a))
  const grupos: CartaDaOrdem[][] = []
  for (const carta of ordenadas) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo !== undefined && ultimo[0] !== undefined && agilidade(ultimo[0]) === agilidade(carta)) ultimo.push(carta)
    else grupos.push([carta])
  }
  const d20: Record<string, number> = {}
  const empates: Record<string, number> = {}
  const final: CartaDaOrdem[] = []
  let grupoDeEmpate = 0
  for (const grupo of grupos) {
    if (grupo.length === 1) {
      final.push(...grupo)
      continue
    }
    if (turnos.desempate === 'manual') {
      grupoDeEmpate += 1
      for (const carta of grupo) empates[carta.id] = grupoDeEmpate
      final.push(...grupo)
      continue
    }
    const rolagens = rolarGrupo(grupo, rolarD20)
    for (const [cartaId, valor] of rolagens) d20[cartaId] = valor
    final.push(...[...grupo].sort((a, b) => (rolagens.get(b.id) ?? 0) - (rolagens.get(a.id) ?? 0)))
  }
  return { ...turnos, cartas: comBandosAoLado(comExtrasAoLado(final, extras), bandos), d20, empates }
}

/** Invocação: cada carta de bando logo depois da última carta do dono dela; dono sem carta = no fim, na ordem em que estava. */
function comBandosAoLado(cartas: readonly CartaDaOrdem[], bandos: readonly CartaDaOrdem[]): CartaDaOrdem[] {
  const ordem = [...cartas]
  const semDono: CartaDaOrdem[] = []
  for (const bando of bandos) {
    const dono = bando.bando?.donoTokenId
    let depois = -1
    ordem.forEach((carta, indice) => {
      if (carta.tokenId === dono) depois = indice + 1
    })
    if (depois < 0) semDono.push(bando)
    else ordem.splice(depois, 0, bando)
  }
  return [...ordem, ...semDono]
}

/** Troca o modo de desempate. As marcas do modo antigo saem: o próximo "Ordenar" faz as do novo. */
export function trocarDesempate(turnos: TurnosDaCena, desempate: Desempate): TurnosDaCena {
  if (turnos.desempate === desempate) return turnos
  return { ...turnos, desempate, d20: SEM_NUMEROS, empates: SEM_NUMEROS }
}

/** Primeira carta de `cartas`, a partir de `inicio`, cujo token não caiu. */
function primeiraQueJoga(cartas: readonly CartaDaOrdem[], inicio: number, caidos: ReadonlySet<string>): CartaDaOrdem | null {
  for (let i = Math.max(0, inicio); i < cartas.length; i += 1) {
    const carta = cartas[i]
    if (carta !== undefined && !caidos.has(carta.tokenId)) return carta
  }
  return null
}

/** O que o "Passar a vez" fez: o estado novo e as extras "só nesta rodada" que saíram ao virar a rodada. */
export interface VezPassada {
  turnos: TurnosDaCena
  removidas: CartaNoLugar[]
  /** F3: os selos da carta que SAIU que chegaram a 0 e saíram (para o texto da linha e o efeito). Ausente = nenhum. */
  acabaram?: SeloDaBatalha[]
  /** F2b (revisão, Ignição): as cartas que a virada pôs no lugar da Agilidade de agora (`comAVelocidadeNova`). Ausente = nenhuma. */
  movidas?: readonly string[]
}

/**
 * F2b (revisão, Ignição): na virada, a carta (não extra, não bando) de quem
 * tem `reordenarNaVirada` vai para o lugar da Agilidade de agora: antes da
 * primeira carta de Agilidade menor (o empate fica depois). As outras ficam
 * onde estavam (o arrasto do mestre vale). A marca sai de todos.
 */
function comAVelocidadeNova(turnos: TurnosDaCena, agilidades: ReadonlyMap<string, number>): { turnos: TurnosDaCena; movidas: string[] } {
  const marcados = Object.entries(turnos.combate ?? {}).filter(([, combate]) => combate.reordenarNaVirada === true)
  if (marcados.length === 0) return { turnos, movidas: [] }
  const quem = new Set(marcados.map(([personagemId]) => personagemId))
  const original = (carta: CartaDaOrdem): boolean => carta.extra === undefined && carta.bando === undefined
  const agilidade = (carta: CartaDaOrdem): number => agilidades.get(carta.id) ?? 0
  let cartas = [...turnos.cartas]
  const movidas: string[] = []
  for (const carta of turnos.cartas) {
    if (!original(carta) || carta.personagemId === null || !quem.has(carta.personagemId)) continue
    const semEla = cartas.filter((outra) => outra.id !== carta.id)
    const menor = semEla.findIndex((outra) => original(outra) && agilidade(outra) < agilidade(carta))
    const lugar = menor < 0 ? semEla.length : menor
    if (lugar === cartas.findIndex((outra) => outra.id === carta.id)) continue
    cartas = [...semEla.slice(0, lugar), carta, ...semEla.slice(lugar)]
    movidas.push(carta.id)
  }
  const combate = { ...(turnos.combate ?? {}) }
  for (const [personagemId, deAntes] of marcados) {
    const { reordenarNaVirada: _marca, ...semAMarca } = deAntes
    combate[personagemId] = semAMarca
  }
  return { turnos: { ...turnos, cartas: movidas.length === 0 ? turnos.cartas : cartas, combate }, movidas }
}

/**
 * "Passar a vez": a próxima carta cujo token não caiu (Q3). Sem vez, começa
 * pela primeira. Ao dar a volta: rodada + 1, as cartas extras "só nesta
 * rodada" saem e a vez vai à primeira que joga. Os gastos da vez zeram.
 * `null` = ninguém joga (todos caídos, ou ordem vazia). F2b (revisão,
 * Ignição): com `agilidades` (por cartaId), a virada põe antes no lugar
 * certo a carta de quem mudou de Velocidade na rodada (`comAVelocidadeNova`).
 */
export function passarVez(antes: TurnosDaCena, caidos: ReadonlySet<string>, agilidades?: ReadonlyMap<string, number>): VezPassada | null {
  // F3 (Q4): os selos da carta que SAI descontam antes de tudo; os que acabaram vão no resultado.
  // F2 (fatia E): os lembretes da marca de quem sai vencem ("até o fim da vez do Vincent").
  const { turnos, acabaram } = descontarSelosDaVez(semLembretesDaMarcaDeQuemSai(antes))
  const comAcabaram = (passada: VezPassada): VezPassada => (acabaram.length === 0 ? passada : { ...passada, acabaram })
  const atual = turnos.vez === null ? -1 : turnos.cartas.findIndex((carta) => carta.id === turnos.vez)
  const seguinte = primeiraQueJoga(turnos.cartas, atual + 1, caidos)
  if (seguinte !== null) return comAcabaram({ turnos: aoComecarAVez({ ...turnos, vez: seguinte.id, gastos: SEM_GASTOS }, turnos.vez, seguinte, false), removidas: [] })
  const removidas: CartaNoLugar[] = []
  const ficam: CartaDaOrdem[] = []
  turnos.cartas.forEach((carta, indice) => {
    if (carta.extra?.duracao === 'rodada') removidas.push({ carta, indice })
    else ficam.push(carta)
  })
  const semAsExtras: TurnosDaCena = { ...turnos, cartas: ficam }
  const reordenada = agilidades === undefined ? { turnos: semAsExtras, movidas: [] } : comAVelocidadeNova(semAsExtras, agilidades)
  const primeira = primeiraQueJoga(reordenada.turnos.cartas, 0, caidos)
  if (primeira === null) return null
  const fora = new Set(removidas.map(({ carta }) => carta.id))
  const virada: TurnosDaCena = { ...reordenada.turnos, vez: primeira.id, rodada: turnos.rodada + 1, gastos: SEM_GASTOS, extras: semChaves(turnos.extras, fora), d20: semChaves(turnos.d20, fora), empates: semChaves(turnos.empates, fora) }
  const passada: VezPassada = { turnos: aoComecarAVez(virada, turnos.vez, primeira, true), removidas }
  return comAcabaram(reordenada.movidas.length === 0 ? passada : { ...passada, movidas: reordenada.movidas })
}

/**
 * O mestre dá a vez a qualquer carta (até a de quem caiu). Carta que não
 * existe: nada. F3 (Q4): os selos da carta que sai descontam como no
 * "Passar a vez" (os que acabaram: `selosQueSairam`).
 */
export function darVez(antes: TurnosDaCena, cartaId: string): TurnosDaCena {
  const para = antes.cartas.find((carta) => carta.id === cartaId)
  if (antes.vez === cartaId || para === undefined) return antes
  const { turnos } = descontarSelosDaVez(semLembretesDaMarcaDeQuemSai(antes))
  return aoComecarAVez({ ...turnos, vez: cartaId, gastos: SEM_GASTOS }, turnos.vez, para, false)
}

/**
 * F2 (fatia E, resposta do Vincent: "o lembrete vale até o fim da vez do
 * Vincent"): a carta da vez SAI e os lembretes "Marcar o alvo?" do token dela
 * vencem (o tiro fora da vez dele vale até o fim da próxima vez dele). Nenhum:
 * os MESMOS turnos. O Desfazer da vez os devolve (`mudancasDaVez`).
 */
export function semLembretesDaMarcaDeQuemSai(turnos: TurnosDaCena): TurnosDaCena {
  const saindo = cartaDaVez(turnos)
  const lembretes = turnos.lembretesDaMarca ?? []
  if (saindo === null || !lembretes.some((lembrete) => lembrete.tokenId === saindo.tokenId)) return turnos
  return { ...turnos, lembretesDaMarca: lembretes.filter((lembrete) => lembrete.tokenId !== saindo.tokenId) }
}

/** F3 (Q4): a carta da vez SAI: os selos da ficha dela descontam 1 (P2: 1 vez por VEZ, a carta extra conta). Sem vez ou sem selo: os MESMOS turnos. */
function descontarSelosDaVez(turnos: TurnosDaCena): { turnos: TurnosDaCena; acabaram: SeloDaBatalha[] } {
  const saindo = cartaDaVez(turnos)
  if (saindo === null || turnos.selos === undefined || turnos.selos.length === 0) return { turnos, acabaram: [] }
  // Invocação: a carta do bando não tem token; descontam os selos de cada invocado dela.
  const bando = saindo.bando
  const tokenIds = bando === undefined ? [saindo.tokenId] : (turnos.invocados ?? []).filter((invocado) => invocado.donoTokenId === bando.donoTokenId).map((invocado) => invocado.tokenId)
  let selos = turnos.selos
  const acabaram: SeloDaBatalha[] = []
  for (const tokenId of tokenIds) {
    // Kit magnético (lacuna 7): o personagem da carta que sai desconta também os selos que contam na vez de quem pôs.
    const contados = contarSelos(selos, tokenId, turnos.rodada, saindo.id, saindo.personagemId)
    selos = contados.selos
    acabaram.push(...contados.acabaram)
  }
  return selos === turnos.selos ? { turnos, acabaram: [] } : { turnos: { ...turnos, selos }, acabaram }
}

/** Os selos que estavam em `antes` e não estão em `depois` (os que o `darVez` fez acabar). */
export function selosQueSairam(antes: TurnosDaCena, depois: TurnosDaCena): SeloDaBatalha[] {
  if (antes.selos === depois.selos) return []
  const ficam = new Set((depois.selos ?? []).map((selo) => selo.id))
  return (antes.selos ?? []).filter((selo) => !ficam.has(selo.id))
}

/**
 * F2 (seção 2.3 do plano): o que muda quando a vez passa de `de` para `para`.
 * As ações extras "rodada" da carta que SAI somem (e, ao virar a rodada,
 * todas as "rodada"); as recargas do personagem da carta que ENTRA descem 1
 * (no 0 saem). Nada a mudar = os mesmos mapas.
 */
function aoComecarAVez(turnos: TurnosDaCena, de: string | null, para: CartaDaOrdem, virouRodada: boolean): TurnosDaCena {
  const extrasQueSaem = new Set(Object.entries(turnos.extras).filter(([cartaId, extra]) => extra.duracao === 'rodada' && (virouRodada || cartaId === de)).map(([cartaId]) => cartaId))
  const extras = semChaves(turnos.extras, extrasQueSaem)
  const combate = recargasDescendo(turnos.combate, para.personagemId)
  if (extras === turnos.extras && combate === turnos.combate) return turnos
  const novo: TurnosDaCena = { ...turnos, extras }
  if (combate !== undefined) novo.combate = combate
  return novo
}

/**
 * O começo da vez do personagem: as recargas menos 1 (no 0, a técnica sai da
 * lista) e a reação do contador volta. Conserto das fichas F1 (+10 SP por
 * vez): marca `jaJogou` e limpa o `gastouSp` da vez anterior (a store lê o
 * combate de ANTES para dar os +10). Nada a mudar = o mesmo mapa.
 */
function recargasDescendo(
  combate: TurnosDaCena['combate'],
  personagemId: string | null,
): TurnosDaCena['combate'] {
  if (personagemId === null) return combate
  const dele = combate?.[personagemId]
  if (dele === undefined) return { ...(combate ?? {}), [personagemId]: { ...combateVazio(), jaJogou: true } }
  if (Object.keys(dele.recargas).length === 0 && dele.semReacao === undefined && dele.jaJogou === true && dele.gastouSp === undefined && dele.rastro?.danoDesdeAVez === undefined) return combate
  const recargas: Record<string, number> = {}
  for (const [cartaoId, faltam] of Object.entries(dele.recargas)) if (faltam > 1) recargas[cartaoId] = faltam - 1
  // R5 (lote de 01/11): a reação gasta no contador volta no começo da vez dele.
  const { semReacao: _gasta, gastouSp: _gastou, ...comReacao } = dele
  // REQUISITOS B3: o "apanhou desde a vez dele" (B6) recomeça do zero.
  const rastro = semODanoDaVez(dele.rastro)
  const { rastro: _rastro, ...semRastro } = comReacao
  return { ...combate, [personagemId]: { ...semRastro, recargas, jaJogou: true, ...(rastro === undefined ? {} : { rastro }) } }
}

/** O registro sem as chaves de `fora`; nada a tirar = o mesmo objeto. */
function semChaves<T>(registro: Readonly<Record<string, T>>, fora: ReadonlySet<string>): Readonly<Record<string, T>> {
  if (!Object.keys(registro).some((chave) => fora.has(chave))) return registro
  const resto: Record<string, T> = {}
  for (const [chave, valor] of Object.entries(registro)) if (!fora.has(chave)) resto[chave] = valor
  return resto
}

/**
 * Arrastar (ou Alt + seta): a carta vai para `indice` (limitado à ordem). A
 * marca de empate dela sai — o mestre decidiu —, e a do grupo que ficou com
 * uma carta só também.
 */
export function moverCarta(turnos: TurnosDaCena, cartaId: string, indice: number): TurnosDaCena {
  const de = turnos.cartas.findIndex((carta) => carta.id === cartaId)
  const carta = turnos.cartas[de]
  if (carta === undefined) return turnos
  const para = Math.min(turnos.cartas.length - 1, Math.max(0, Math.trunc(indice)))
  if (para === de) return turnos
  const cartas = turnos.cartas.filter((_, i) => i !== de)
  cartas.splice(para, 0, carta)
  return { ...turnos, cartas, empates: semEmpateDe(turnos.empates, cartaId) }
}

function semEmpateDe(empates: Readonly<Record<string, number>>, cartaId: string): Readonly<Record<string, number>> {
  if (!Object.hasOwn(empates, cartaId)) return empates
  const resto = semChaves(empates, new Set([cartaId]))
  const porGrupo = new Map<number, number>()
  for (const grupo of Object.values(resto)) porGrupo.set(grupo, (porGrupo.get(grupo) ?? 0) + 1)
  const sozinhas = new Set(Object.entries(resto).filter(([, grupo]) => porGrupo.get(grupo) === 1).map(([id]) => id))
  return semChaves(resto, sozinhas)
}

/** Põe a carta na ordem em `indice` (ausente = no fim). Carta de mesmo id já na ordem: nada. */
export function inserirCarta(turnos: TurnosDaCena, carta: CartaDaOrdem, indice?: number): TurnosDaCena {
  if (turnos.cartas.some((existente) => existente.id === carta.id)) return turnos
  const onde = indice === undefined ? turnos.cartas.length : Math.min(turnos.cartas.length, Math.max(0, Math.trunc(indice)))
  const cartas = [...turnos.cartas]
  cartas.splice(onde, 0, carta)
  return { ...turnos, cartas }
}

/** "Incluir combatente": a carta do token entra no fim (ou em `indice`). Token já na ordem (sem ser extra): nada. */
export function incluirCombatente(turnos: TurnosDaCena, carta: CartaDaOrdem, indice?: number): TurnosDaCena {
  if (turnos.cartas.some((existente) => existente.tokenId === carta.tokenId && existente.extra === undefined)) return turnos
  return inserirCarta(turnos, carta, indice)
}

/**
 * Tira a carta. Era a vez dela: a vez anda para a carta que ficou no lugar
 * (ou a primeira, se era a última), sem virar a rodada. `null` = não existe.
 */
export function removerCarta(turnos: TurnosDaCena, cartaId: string): { turnos: TurnosDaCena; removida: CartaNoLugar } | null {
  const indice = turnos.cartas.findIndex((carta) => carta.id === cartaId)
  const carta = turnos.cartas[indice]
  if (carta === undefined) return null
  return { turnos: semCartas(turnos, new Set([cartaId])), removida: { carta, indice } }
}

/** "Tirar combatente": todas as cartas do token (a original e as extras), com o lugar de cada uma. */
export function tirarCombatente(turnos: TurnosDaCena, tokenId: string): { turnos: TurnosDaCena; removidas: CartaNoLugar[] } {
  const removidas: CartaNoLugar[] = []
  turnos.cartas.forEach((carta, indice) => {
    if (carta.tokenId === tokenId) removidas.push({ carta, indice })
  })
  if (removidas.length === 0) return { turnos, removidas }
  return { turnos: semCartas(turnos, new Set(removidas.map(({ carta }) => carta.id))), removidas }
}

/** A ordem sem as cartas `fora`; a vez que saiu anda para a primeira que ficou depois dela (ou a primeira de todas). */
function semCartas(turnos: TurnosDaCena, fora: ReadonlySet<string>): TurnosDaCena {
  const cartas = turnos.cartas.filter((carta) => !fora.has(carta.id))
  let vez = turnos.vez
  if (vez !== null && fora.has(vez)) {
    const antes = turnos.cartas.findIndex((carta) => carta.id === vez)
    const depois = turnos.cartas.slice(antes + 1).find((carta) => !fora.has(carta.id))
    vez = (depois ?? cartas[0])?.id ?? null
  }
  return {
    ...turnos,
    cartas,
    vez,
    d20: semChaves(turnos.d20, fora),
    empates: semChaves(turnos.empates, fora),
    extras: semChaves(turnos.extras, fora),
    gastos: semChaves(turnos.gastos, fora),
  }
}

/**
 * "+ Carta extra": outra carta do mesmo token em `indice`, só nesta rodada ou
 * em todas. `null` = o token não está na ordem.
 */
export function adicionarCartaExtra(turnos: TurnosDaCena, tokenId: string, indice: number, duracao: DuracaoDaExtra): { turnos: TurnosDaCena; carta: CartaDaOrdem } | null {
  const original = turnos.cartas.find((carta) => carta.tokenId === tokenId && carta.extra === undefined) ?? turnos.cartas.find((carta) => carta.tokenId === tokenId)
  // Invocação: o bando não ganha carta extra (ela nasceria sem o `bando` e sem token no mapa).
  if (original === undefined || original.bando !== undefined) return null
  const carta: CartaDaOrdem = { id: novoIdDeCarta(), tokenId, personagemId: original.personagemId, extra: { duracao, criadaNaRodada: turnos.rodada } }
  if (original.nome !== undefined) carta.nome = original.nome
  return { turnos: inserirCarta(turnos, carta, indice), carta }
}

/**
 * Cartas de fichas que sumiram da cena saem (a vez anda, sem virar a rodada).
 * Invocação: o invocado cujo token sumiu sai da lista; a carta do bando fica
 * enquanto algum invocado dela está na cena. Nada sumiu = o mesmo objeto.
 */
export function normalizar(turnos: TurnosDaCena, tokenIdsDaCena: ReadonlySet<string>): TurnosDaCena {
  const comInvocados = invocadosNaCena(turnos, tokenIdsDaCena)
  const donosComInvocado = new Set((comInvocados.invocados ?? []).map((invocado) => invocado.donoTokenId))
  // A carta do bando com a vez fica mesmo vazia (o último membro caiu na vez dela): ela sai quando a vez passar, com linha.
  const fica = (carta: CartaDaOrdem): boolean => (carta.bando === undefined ? tokenIdsDaCena.has(carta.tokenId) : donosComInvocado.has(carta.bando.donoTokenId) || carta.id === turnos.vez)
  const fora = new Set(comInvocados.cartas.filter((carta) => !fica(carta)).map((carta) => carta.id))
  const semAsCartas = fora.size === 0 ? comInvocados : semCartas(comInvocados, fora)
  return selosNaCena(golpesNaCena(semAsCartas, tokenIdsDaCena), tokenIdsDaCena)
}

/** Invocação: invocado cujo token sumiu da cena sai (o personagem temporário dele sai no fim da batalha). Nada a tirar = o mesmo objeto. */
function invocadosNaCena(turnos: TurnosDaCena, tokenIdsDaCena: ReadonlySet<string>): TurnosDaCena {
  if (turnos.invocados === undefined) return turnos
  const ficam = turnos.invocados.filter((invocado) => tokenIdsDaCena.has(invocado.tokenId))
  return ficam.length === turnos.invocados.length ? turnos : { ...turnos, invocados: ficam }
}

/** F3: selo de ficha que sumiu da cena sai. Nada a tirar = o mesmo objeto. */
function selosNaCena(turnos: TurnosDaCena, tokenIdsDaCena: ReadonlySet<string>): TurnosDaCena {
  if (turnos.selos === undefined) return turnos
  const ficam = turnos.selos.filter((selo) => tokenIdsDaCena.has(selo.tokenId))
  return ficam.length === turnos.selos.length ? turnos : { ...turnos, selos: ficam }
}

/**
 * F2: golpe cujo atacante sumiu da cena sai; alvo que sumiu sai do golpe (e o
 * golpe sem alvo esperando sai); contra-ataque de ficha que sumiu sai. Nada a
 * tirar = o mesmo objeto.
 */
function golpesNaCena(turnos: TurnosDaCena, tokenIdsDaCena: ReadonlySet<string>): TurnosDaCena {
  const golpes = turnos.golpes ?? []
  const contras = turnos.contras ?? []
  let mudou = false
  const ficam: GolpeDaBatalha[] = []
  for (const golpe of golpes) {
    const alvos = golpe.alvos.filter((alvo) => tokenIdsDaCena.has(alvo.tokenId))
    const esperando = alvos.some((alvo) => alvo.danoFinal === undefined)
    if (!tokenIdsDaCena.has(golpe.atacanteTokenId) || !esperando) {
      mudou = true
      continue
    }
    if (alvos.length !== golpe.alvos.length) mudou = true
    ficam.push(alvos.length === golpe.alvos.length ? golpe : { ...golpe, alvos })
  }
  const contrasQueFicam = contras.filter((contra) => tokenIdsDaCena.has(contra.tokenId))
  if (contrasQueFicam.length !== contras.length) mudou = true
  if (!mudou) return turnos
  return { ...turnos, golpes: ficam, contras: contrasQueFicam }
}
