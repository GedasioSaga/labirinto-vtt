import { seguraDePe, type CartaDaOrdem, type TurnosDaCena } from '../turnos'
import type { BatalhaEmTurnos } from '../ponte'
import { APARENCIAS_MAX, type CartaParaJogador, type ComandoDoBando, type ContextoDoJogador, type LadoNaCarta, type MembroDoBandoParaJogador, NOME_NA_CARTA_MAX, type SeloParaJogador, type VidaNaCarta } from './tipos'
import { numeroDaFicha, type Personagem } from '../../personagem'
import { aparenciaDaForma, controleDaForma, nomeDaFormaLigada } from '../transformacao'
import { DANO_MAX, MEMBROS_DO_BANDO_MAX, MODS_POR_SELO_MAX, NOME_DA_FORMA_MAX, NOME_DO_SELO_MAX, type SeloDaBatalha, SELOS_POR_TOKEN_MAX, TURNOS_DO_SELO_MAX } from '../combate'
import { ehAlvoDeMod, type SeloQueSoma, selosDoToken } from '../selos'
import { selosParaACarta } from '../../../regras/batalha/selosDaCarta'
import { mudancaDoSelo } from '../../../regras/batalha/alcance'
import { regraDaFichaNaTela } from '../../../regras/batalha/regraDaFicha'
import { bloqueiosParaATela } from '../../../regras/batalha/bloqueiosNaTela'
import { provocacaoDe, tipoDoSelo } from '../condicoes'
import { PILHAS_MAX, PILHAS_MIN } from '../../condicoes/modelo'
import type { CondicaoPropria } from '../../../types/map'
import { idsDasCriadasNasFichas } from '../../condicoes/criadasNasFichas'
import { condicaoParaOJogador } from '../../condicoes/paraOJogador'
import { traduzirCondicao } from '../../condicoes/traducao'
import { cartaoEstaOculto, temOculta } from '../../habilidadeOculta'
import { montarCondicao } from '../../condicoes/montadaDaAntiga'
import { acoesDoInvocado } from '../invocacao'
import { corDaEquipe, equipeDe, equipesNaLeitura, ladoNaBatalha, type LadosDaBatalha, NOME_DA_EQUIPE_MAX, NOME_DA_EQUIPE_PADRAO, quemDaAEquipeNaCarta, quemLutaPeloDono } from '../equipes'
import { recursoDeVida, vidaDoPersonagem } from '../../vidaDaFicha'
import { escudoMaisAlto, type LinhaDoRegistro } from '../registro'
import { recursoDoEscudo } from '../leituraDaFicha'
import { ehImagemDaMesa, ehRefDeMidia } from '../../midia'
import { ALGUEM_SEM_NOME, ehFichaDisfarcada } from '../nomesParaOJogador'
import { cartasDaLuta } from './nomesDeTrabalho'

/**
 * As cartas do recorte (corte de `vistaDoJogador.ts`, Fase 3): o lado, a forma e os selos da carta,
 * as condições criadas, o comando e a carta do bando, a vida do NPC do lado dele, o escudo, as
 * aparências e os retratos. Quem usa: a fachada (`vistaParaJogador`).
 */

function ladoDa(carta: CartaDaOrdem, ctx: ContextoDoJogador): LadoNaCarta {
  if (ctx.meusTokens.has(carta.tokenId)) return 'eu'
  if (carta.personagemId === null) return 'outro'
  if (ctx.meusPersonagens.has(carta.personagemId)) return 'eu'
  return ctx.aliados.has(carta.personagemId) && !ehDisfarce(carta, ctx) ? 'aliado' : 'outro'
}

/** 0.6.39 (vazamento 5): a tela dele mostra esta ficha disfarçada (`ehFichaDisfarcada`). A dele e a do lado dele (`doMeuLado`) nunca são. */
export function ehDisfarce(carta: CartaDaOrdem, ctx: ContextoDoJogador): boolean {
  const nomeNaTela = ctx.tokensNoRecorte.get(carta.tokenId)
  const minha = ctx.meusTokens.has(carta.tokenId) || (carta.personagemId !== null && ctx.meusPersonagens.has(carta.personagemId))
  if (nomeNaTela === undefined || minha || carta.bando !== undefined || ctx.doMeuLado?.has(carta.tokenId) === true) return false
  return comEsteNomeDisfarca(nomeNaTela, carta, ctx)
}

/**
 * 0.6.39 (R1): o contexto com quem luta do lado dele e o mestre não disfarçou (`doMeuLado`). Em mapa sem luz o colega a
 * poucas casas já é vulto, e a carta dele perdia o retrato, a vida e a equipe em quase toda luta. O aliado também volta a
 * ter nome: a ficha dele chega ao jogador de qualquer jeito. O NPC segue com o nome da tela, porque o de trabalho é do mestre.
 */
export function comOsDoMeuLado(ctx: ContextoDoJogador, cena: BatalhaEmTurnos): ContextoDoJogador {
  if (ctx.nomesDePerto === undefined) return ctx
  const lados = ladosNoRecorte(cena.turnos, ctx)
  const doMeuLado = new Set<string>()
  const tokensNoRecorte = new Map(ctx.tokensNoRecorte)
  for (const carta of cartasDaLuta(cena)) {
    const dePerto = ctx.nomesDePerto.get(carta.tokenId)
    const aliado = carta.personagemId !== null && ctx.aliados.has(carta.personagemId)
    if (dePerto === undefined || carta.bando !== undefined || (!aliado && !lados.doMeuLado(carta.personagemId)) || comEsteNomeDisfarca(dePerto, carta, ctx)) continue
    doMeuLado.add(carta.tokenId)
    if (aliado && tokensNoRecorte.has(carta.tokenId)) tokensNoRecorte.set(carta.tokenId, dePerto)
  }
  return { ...ctx, tokensNoRecorte, doMeuLado }
}

/** Com este nome na tela, a ficha da carta sai disfarçada? */
function comEsteNomeDisfarca(nomeNaTela: string, carta: CartaDaOrdem, ctx: ContextoDoJogador): boolean {
  const personagem = personagemDaCarta(carta, ctx)
  return ehFichaDisfarcada(nomeNaTela, { nomeDoToken: ctx.nomesNoMapa?.get(carta.tokenId) ?? carta.nome, nomeDaFicha: personagem?.nome, deJogador: personagem?.tipo === 'jogador' })
}

function personagemDaCarta(carta: CartaDaOrdem, ctx: ContextoDoJogador): Personagem | undefined {
  return carta.personagemId === null ? undefined : ctx.personagens.find((candidato) => candidato.id === carta.personagemId)
}

/** Transformações (M4b, D7): a ficha da carta está com a forma no controle do mestre ou do robô (`controleDaForma`). */
export function formaNoControleDeOutro(carta: CartaDaOrdem, ctx: ContextoDoJogador): boolean {
  const personagem = personagemDaCarta(carta, ctx)
  return personagem !== undefined && controleDaForma(personagem, ctx.sistema) !== null
}

/** F3: a forma (nome) e os selos que a carta mostra a quem a vê (Q5: também de NPC). Nada de número da ficha (os mods são deltas). */
function formaESelosDaCarta(saida: CartaParaJogador, carta: CartaDaOrdem, turnos: TurnosDaCena, ctx: ContextoDoJogador): void {
  if (carta.personagemId !== null && !ehDisfarce(carta, ctx)) {
    const forma = nomeDaFormaLigada(turnos.formas?.[carta.personagemId], personagemDaCarta(carta, ctx))
    const noTeto = forma?.slice(0, NOME_DA_FORMA_MAX) ?? ''
    // Cartão sem nome não sai: o fio recusa forma vazia e derrubaria o estado inteiro.
    if (noTeto.length > 0) saida.forma = noTeto
  }
  // R4: o "Ajustar..." do mestre num NPC (modificador de atributo) não sai a quem não é da ficha.
  const doToken = selosDoToken(turnos.selos, carta.tokenId).filter((selo) => selo.ajuste !== true || saida.lado !== 'outro')
  // Nome torto fica de fora pelo mesmo motivo. Fase 2, item 6: o selo que a tela confere (alcance, bloqueio, saída) vai
  // antes do teto e, torto, com o nome limpo (`selosParaACarta`), para a mira e a caixa dele conferirem como o host.
  const selos = selosParaACarta(doToken, SELOS_POR_TOKEN_MAX).map(({ selo, nome }) => seloNaCarta(selo, nome, saida.lado === 'eu', turnos, ctx))
  if (selos.length > 0) saida.selos = selos
}

/**
 * Um selo como a carta o mostra. Tipos de habilidade F2: os mods vão (são
 * deltas, nunca o número da ficha, também de NPC), nos tetos do fio; a
 * natureza vai fora "condicao" (a ausência). O cartaoId e a origem, não.
 * `naFichaDele`: quem olha joga esta ficha.
 */
function seloNaCarta(selo: SeloDaBatalha, nome: string, naFichaDele: boolean, turnos: TurnosDaCena, ctx: ContextoDoJogador): SeloParaJogador {
  const saida: SeloParaJogador = { nome, turnos: selo.turnos === null ? null : Math.max(0, Math.min(TURNOS_DO_SELO_MAX, Math.round(selo.turnos))) }
  const mods = (selo.mods ?? [])
    .filter((mod) => ehAlvoDeMod(mod.alvo) && Number.isInteger(mod.delta) && mod.delta !== 0 && Math.abs(mod.delta) <= DANO_MAX)
    .slice(0, MODS_POR_SELO_MAX)
    .map((mod) => ({ alvo: mod.alvo, delta: mod.delta }))
  if (mods.length > 0) saida.mods = mods
  if (selo.natureza !== undefined && selo.natureza !== 'condicao') saida.natureza = selo.natureza
  // Fase C do alcance: o do selo montado e, sem ele, o da tabela de condições (`mudancaDoSelo`, a mesma leitura do host).
  const alcance = mudancaDoSelo(selo)
  if (alcance !== null) saida.alcance = alcance
  // Rework das condições (E9): o tipo e as pilhas, os mesmos que a pílula do mestre lê do selo.
  const tipo = tipoDoSelo(selo)
  if (tipo !== null) saida.tipo = tipo
  if (selo.pilhas !== undefined && Number.isInteger(selo.pilhas) && selo.pilhas >= PILHAS_MIN && selo.pilhas <= PILHAS_MAX) saida.pilhas = selo.pilhas
  // L6 (PRO): o Provocar forte diz a ficha que a mira de quem tem pode marcar (a carta de quem pôs, na ordem). 0.6.39
  // (vazamento 4): só se a tela dele a tem, e com o nome de lá. Fora da vista, nem o id sai: o host recusa a mira errada.
  const provocacao = provocacaoDe([selo], selo.tokenId)
  const deQuemPos = provocacao === null ? undefined : turnos.cartas.find((carta) => carta.personagemId === provocacao.personagemId && carta.bando === undefined)
  const nomeDeQuemPos = deQuemPos === undefined ? undefined : ctx.tokensNoRecorte.get(deQuemPos.tokenId)
  if (deQuemPos !== undefined && nomeDeQuemPos !== undefined) saida.soMira = { tokenId: deQuemPos.tokenId, nome: (nomeDeQuemPos.trim() || ALGUEM_SEM_NOME).slice(0, NOME_DO_SELO_MAX) }
  // LC-2 (i) (o 23): a criada do mestre cuja regra o selo congelou; a lista sai junto (`criadasDasCartas`).
  const criada = criadaDoSelo(selo, ctx.condicoesCriadas)
  if (criada !== null) saida.criada = criada.id
  // B34: a regra que mora numa técnica vai lida por quem pode ler aquela ficha. B33: também o dano que a tela dele leria errado.
  const naTela = criada === null ? { nome } : { nome, ...regraDaCriada(condicaoParaOJogador(criada), saida.pilhas) }
  const leAFicha = (personagemId: string): boolean => leATecnicaDoSelo(personagemId, selo, turnos, ctx)
  const daFicha = regraDaFichaNaTela(selo, leAFicha, naTela)
  if (daFicha !== undefined) saida.regraDaFicha = daFicha
  // B36: o que ela proíbe. Quem joga a ficha sabe o que não pode fazer; nas outras, só pela técnica que ele já lê.
  const podeLer = naFichaDele || (selo.regraDe !== undefined && leAFicha(selo.regraDe))
  const bloqueios = bloqueiosParaATela(selo, podeLer, naTela)
  if (bloqueios !== undefined) saida.bloqueios = bloqueios
  // Sem ler a ficha, os dois campos vão juntos: qual parte da criada mudou não se deduz do que falta.
  if (!podeLer && criada !== null && (daFicha !== undefined || bloqueios !== undefined)) return { ...saida, regraDaFicha: 'incerta', bloqueios: 'incertos' }
  return saida
}

/**
 * B34: a tela de quem olha já mostra a técnica que pôs este selo? A ficha é dele, ou de um aliado que ele vê sem disfarce, e
 * a técnica não está escondida (`habilidadeOculta.ts`). Sem saber de qual técnica o selo veio, uma escondida já basta para não ler.
 */
function leATecnicaDoSelo(personagemId: string, selo: SeloDaBatalha, turnos: TurnosDaCena, ctx: ContextoDoJogador): boolean {
  const doAliadoAVista = (): boolean => ctx.aliados.has(personagemId) && turnos.cartas.some((carta) => carta.personagemId === personagemId && ctx.tokensNoRecorte.has(carta.tokenId) && !ehDisfarce(carta, ctx))
  if (!ctx.meusPersonagens.has(personagemId) && !doAliadoAVista()) return false
  const personagem = ctx.personagens.find((candidato) => candidato.id === personagemId)
  if (personagem === undefined) return false
  return selo.cartaoId === undefined ? !temOculta(personagem) : !cartaoEstaOculto(personagem, selo.cartaoId)
}

/**
 * LC-2 (i) do laboratório (o 23): a condição criada pelo mestre cuja regra o selo congelou (`regras.condId`). A variação
 * ("Névoa (Punho)") fica de fora: o ajuste mora na técnica de quem pôs, e a regra da base apagaria o que o host deixa. O
 * selo sem regra congelada também: o host o lê pelo nome só na de fábrica (`regrasDoSelo`).
 */
function criadaDoSelo(selo: SeloDaBatalha, criadas: readonly CondicaoPropria[] | undefined): CondicaoPropria | null {
  const { regras } = selo
  if (regras === undefined || regras.base !== undefined || regras.variacao !== undefined || criadas === undefined) return null
  return criadas.find((criada) => criada.id === regras.condId) ?? null
}

/**
 * LC-2 (i): as criadas que os selos das cartas que SAEM marcam e, LC-3c (g), as que as fichas DELE nomeiam (a bala da Rosa
 * com "Ao acertar" Névoa, sem selo à vista: a mira e a mochila dele dizem o que ela faz). Cada uma uma vez, na ordem do
 * mestre, no recorte do jogador.
 */
export function criadasDoRecorte(cartas: readonly CartaParaJogador[], ctx: ContextoDoJogador): CondicaoPropria[] {
  const marcadas = new Set(cartas.flatMap((carta) => (carta.selos ?? []).map((selo) => selo.criada)))
  // LC-3c (g): a régua única (`idsDasCriadasNasFichas`, a mesma da mensagem `condicoes.criadas` fora da batalha), só com
  // `meusPersonagens`: a ficha do aliado e a do NPC não entram (o que ela nomeia é dela, não dele).
  const minhasFichas = ctx.personagens.filter((personagem) => ctx.meusPersonagens.has(personagem.id))
  const nomeadas = idsDasCriadasNasFichas(minhasFichas, ctx.condicoesCriadas ?? [])
  return (ctx.condicoesCriadas ?? []).filter((criada) => marcadas.has(criada.id) || nomeadas.has(criada.id)).map(condicaoParaOJogador)
}

/**
 * LC-2 (i) do laboratório (o 23), NA TELA DO JOGADOR: cada selo marcado com uma criada da lista ganha a regra dela, lida
 * como o host a lê (`traduzirCondicao` da montada, com as pilhas do selo): o menu e a mira dele (`seloComBloqueio`,
 * `motivoDoNaoAlvoNosSelos`) apagam o que o host recusaria. A marca sem a criada na lista sai. Quem chama é o leitor do
 * fio (`lerEstadoParaJogador`), depois de ler as duas.
 */
export function cartasComAsCriadas(cartas: readonly CartaParaJogador[], criadas: readonly CondicaoPropria[]): CartaParaJogador[] {
  return cartas.map((carta) => (carta.selos?.some((selo) => selo.criada !== undefined) === true ? { ...carta, selos: carta.selos.map((selo) => seloComACriada(selo, criadas)) } : carta))
}

function seloComACriada(selo: SeloParaJogador, criadas: readonly CondicaoPropria[]): SeloParaJogador {
  if (selo.criada === undefined) return selo
  const { criada: id, ...semAMarca } = selo
  const criada = criadas.find((candidata) => candidata.id === id)
  if (criada === undefined) return semAMarca
  return { ...selo, ...regraDaCriada(criada, selo.pilhas) }
}

/** O que a criada faz com estas pilhas, como o host a traduz: as regras, o que vai na regra do selo (o "recebe +25%") e a marca. */
function regraDaCriada(criada: CondicaoPropria, pilhas: number | undefined): Pick<SeloParaJogador, 'regra' | 'regras' | 'marca' | 'marcaVezes' | 'marcaSo'> {
  const { regra, regras, marca, marcaVezes, marcaSo } = traduzirCondicao(montarCondicao(criada), pilhas === undefined ? {} : { pilhas })
  return {
    ...(regra === undefined ? {} : { regra }),
    ...(regras === undefined ? {} : { regras }),
    ...(marca === undefined ? {} : { marca }),
    ...(marcaVezes === undefined ? {} : { marcaVezes }),
    ...(marcaSo === undefined ? {} : { marcaSo }),
  }
}

/**
 * Tipos de habilidade F2: os selos do recorte na forma que `bonusDaBatalha`
 * lê, um token só uma vez (a carta extra repete os selos da ficha). Na tela do
 * jogador: `bonusDaBatalha(selosParaOBonus(estado.cartas), tokenId)`.
 */
export function selosParaOBonus(cartas: readonly Pick<CartaParaJogador, 'tokenId' | 'selos'>[]): SeloQueSoma[] {
  const vistos = new Set<string>()
  const selos: SeloQueSoma[] = []
  for (const carta of cartas) {
    if (vistos.has(carta.tokenId)) continue
    vistos.add(carta.tokenId)
    for (const selo of carta.selos ?? []) selos.push(selo.mods === undefined ? { tokenId: carta.tokenId, nome: selo.nome } : { tokenId: carta.tokenId, nome: selo.nome, mods: selo.mods })
  }
  return selos
}

/**
 * G1 (L2, "quem comanda: o dono"): o comando da carta do bando na vez dela, para o jogador dono (a mesma conta do host,
 * `comandadosNaVez`). Só os membros no recorte dele; nenhum, ou a carta fora do fio = `null`.
 */
export function comandoDoBando(turnos: TurnosDaCena, daVez: CartaDaOrdem, ctx: ContextoDoJogador, idNoFio: ReadonlyMap<string, string>): ComandoDoBando | null {
  const cartaId = idNoFio.get(daVez.id)
  if (daVez.bando === undefined || cartaId === undefined) return null
  const { donoTokenId } = daVez.bando
  const membros = (turnos.invocados ?? [])
    .filter((invocado) => invocado.donoTokenId === donoTokenId && invocado.comanda === 'dono' && ctx.meusPersonagens.has(invocado.donoPersonagemId) && ctx.tokensNoRecorte.has(invocado.tokenId))
    .slice(0, MEMBROS_DO_BANDO_MAX)
    .map((invocado) => ({ tokenId: invocado.tokenId, personagemId: invocado.personagemId, acoes: acoesDoInvocado(turnos, daVez.id, invocado) }))
  return membros.length === 0 ? null : { cartaId, membros }
}

/**
 * Unificação do combate (10/11/2026): os lados NA LUTA das cartas que saem
 * para uma conexão. O id do lado (o da equipe, o do tipo) não sai: cada lado
 * vira um número na ordem em que aparece entre as cartas que ele vê, então o
 * número não conta nada das que ele não vê.
 */
interface LadosNoRecorte {
  /** O número do lado do personagem; `undefined` = sem lado (ninguém é aliado dele). */
  numeroDe: (personagemId: string | null) => number | undefined
  /** O personagem luta do lado de algum personagem DELE de verdade (nunca conta a ficha emprestada). */
  doMeuLado: (personagemId: string | null) => boolean
}

export function ladosNoRecorte(turnos: TurnosDaCena, ctx: ContextoDoJogador): LadosNoRecorte {
  const mesa: LadosDaBatalha = { equipes: ctx.equipes, personagens: ctx.personagens, invocados: quemLutaPeloDono(turnos) }
  const meus = new Set<string>()
  for (const personagemId of ctx.meusPersonagens) {
    const lado = ladoNaBatalha(personagemId, mesa)
    if (lado !== null) meus.add(lado)
  }
  const numeros = new Map<string, number>()
  return {
    numeroDe: (personagemId) => {
      const lado = ladoNaBatalha(personagemId, mesa)
      if (lado === null) return undefined
      const jaTem = numeros.get(lado)
      if (jaTem !== undefined) return jaTem
      const novo = numeros.size + 1
      numeros.set(lado, novo)
      return novo
    },
    doMeuLado: (personagemId) => {
      const lado = ladoNaBatalha(personagemId, mesa)
      return lado !== null && meus.has(lado)
    },
  }
}

/**
 * Unificação do combate (10/11/2026): a vida do NPC que luta do lado dele,
 * na carta "outro" (a de "eu" e a de "aliado" ele lê da ficha que já tem).
 * Só NPC: o jogador de outra equipe segue sem vida exposta. `null` = não sai.
 */
function vidaDoNpcDoMeuLado(carta: CartaDaOrdem, ctx: ContextoDoJogador, lados: LadosNoRecorte): VidaNaCarta | null {
  const personagem = personagemDaCarta(carta, ctx)
  const recurso = recursoDeVida(ctx.sistema)
  if (personagem === undefined || personagem.tipo !== 'npc' || recurso === null || !lados.doMeuLado(personagem.id)) return null
  const vida = vidaDoPersonagem(personagem, recurso)
  return vida === null ? null : { atual: vidaNoFio(vida.atual), maximo: Math.max(1, vidaNoFio(vida.maximo)) }
}

export function cartaParaJogador(carta: CartaDaOrdem, nome: string, ctx: ContextoDoJogador, caidos: ReadonlySet<string>, turnos: TurnosDaCena, registro: readonly LinhaDoRegistro[], lados: LadosNoRecorte): CartaParaJogador {
  const lado = ladoDa(carta, ctx)
  const disfarcada = ehDisfarce(carta, ctx)
  const saida: CartaParaJogador = { id: carta.id, tokenId: carta.tokenId, nome: nome.slice(0, NOME_NA_CARTA_MAX), lado }
  // 0.6.39 (E): a disfarçada sai sem o lado, como a ficha solta: "outro", do lado dele e sem a vida só acontecia com ficha de
  // jogador, e o número repetido dizia de que lado ela luta. Para a mira dele ela é "outro", e o host confere o lado de verdade.
  const ladoNaLuta = disfarcada ? undefined : lados.numeroDe(carta.personagemId)
  if (ladoNaLuta !== undefined) saida.ladoNaLuta = ladoNaLuta
  // U1: a equipe como a regra a lê (`equipesNaLeitura`): o jogador criado depois da equipe automática conta
  // como dela, senão a carta dele saía sem equipe e a mira o punha do outro lado do NPC aliado (o Tree).
  // L6d (i): o encantado e o erguido mostram a equipe de quem os pôs, como a carta do mestre (`quemDaAEquipeNaCarta`).
  const doLado = carta.personagemId === null ? null : quemDaAEquipeNaCarta(carta.personagemId, carta.tokenId, turnos.selos, quemLutaPeloDono(turnos))
  const equipe = doLado === null || ctx.equipes === undefined || disfarcada ? null : equipeDe(doLado, equipesNaLeitura(ctx.equipes, ctx.personagens))
  // Cor e nome passam de novo pelos tetos: a equipe pode ter vindo da tela do mestre sem passar pelo arquivo.
  if (equipe !== null) saida.equipe = { nome: equipe.nome.trim().slice(0, NOME_DA_EQUIPE_MAX) || NOME_DA_EQUIPE_PADRAO, cor: corDaEquipe(equipe.cor) }
  if (carta.extra !== undefined) saida.extra = carta.extra.duracao
  if (lado !== 'outro') {
    if (carta.personagemId !== null) saida.personagemId = carta.personagemId
    if (caidos.has(carta.tokenId)) saida.caiu = true
    const escudo = escudoDaCarta(carta, ctx)
    if (escudo > 0) {
      saida.escudo = escudo
      const cheio = cheioDoEscudo(carta, ctx, registro)
      if (cheio > escudo) saida.escudoMax = cheio
    }
    // Contrato do combate (10/11/2026): o NPC que ele CONTROLA e que luta do lado dele sai como "eu", mas a ficha não é
    // dele: fora da vez do NPC a página não a tem, e a mira da cura não sabia que ele estava ferido (controlar o NPC
    // deixava o jogador sabendo MENOS do que o colega que só o tem na equipe).
    if (lado === 'eu' && carta.personagemId !== null && !ctx.meusPersonagens.has(carta.personagemId)) {
      const vida = vidaDoNpcDoMeuLado(carta, ctx, lados)
      if (vida !== null) saida.vida = vida
    }
  } else {
    // O "caiu" não sai na carta "outro" (a página antiga recusa o estado inteiro): a mira lê a queda na vida em 0.
    const vida = vidaDoNpcDoMeuLado(carta, ctx, lados)
    if (vida !== null) saida.vida = vida
  }
  // A peça "De pé": só onde a carta já diz a vida. A do inimigo não leva nada (o selo público já diz que ele está de pé).
  if (seguraDePe(turnos.quedas, carta.personagemId) && (lado !== 'outro' || saida.vida !== undefined)) saida.dePe = true
  formaESelosDaCarta(saida, carta, turnos, ctx)
  return saida
}

/** C10: o Escudo atual da ficha da carta, no teto do fio; sem ficha ou sem Escudo no sistema, 0. Só para "eu" e "aliado". */
function escudoDaCarta(carta: CartaDaOrdem, ctx: ContextoDoJogador): number {
  const personagem = personagemDaCarta(carta, ctx)
  const escudo = ctx.sistema === null ? null : recursoDoEscudo(ctx.sistema)
  if (personagem === undefined || escudo === null) return 0
  return Math.max(0, Math.min(DANO_MAX, Math.round(numeroDaFicha(personagem.recursos, escudo.id))))
}

/** C10: o cheio da barra do Escudo (o maior na batalha, `escudoMaisAlto`), no teto do fio; 0 = nenhuma linha mexeu nele. */
function cheioDoEscudo(carta: CartaDaOrdem, ctx: ContextoDoJogador, registro: readonly LinhaDoRegistro[]): number {
  const escudo = ctx.sistema === null ? null : recursoDoEscudo(ctx.sistema)
  if (carta.personagemId === null || escudo === null) return 0
  return Math.max(0, Math.min(DANO_MAX, Math.round(escudoMaisAlto(registro, carta.personagemId, escudo.id))))
}

/** Teto da vida de um invocado no fio (o mesmo do dano). */
const VIDA_DO_INVOCADO_MAX = DANO_MAX
/** O nome da carta do bando quando a tela dele não tem o dono. */
export const NOME_DO_BANDO_FORA_DA_VISTA = 'Bando'
/** O começo do id da carta do bando cujo dono a tela dele não tem: `bando_fora_1`, `bando_fora_2` (nunca o tokenId do dono). */
export const PREFIXO_DO_BANDO_FORA_DA_VISTA = 'bando_fora_'

/**
 * O lado do bando: o da ficha do dono que é DELE de verdade (`meusPersonagens`)
 * ou de aliado. O atalho de `meusTokens` do `ladoDa` não vale aqui: o NPC
 * emprestado (ownership) mostraria a vida dos invocados do NPC.
 */
function ladoDoDono(donoPersonagemId: string | null, ctx: ContextoDoJogador): LadoNaCarta {
  if (donoPersonagemId === null) return 'outro'
  if (ctx.meusPersonagens.has(donoPersonagemId)) return 'eu'
  return ctx.aliados.has(donoPersonagemId) ? 'aliado' : 'outro'
}

/**
 * Invocação: a carta do bando para esta conexão, ou `null` (a tela dele não
 * tem o dono nem nenhum invocado). O lado é o do DONO; a vida de cada
 * invocado sai só com o lado "eu" ou "aliado" (decisão 7). O nome usa o nome
 * do dono na tela dele, nunca o de trabalho do mestre. Dono fora da vista:
 * o id (e o tokenId) da carta é `idForaDaVista`, não o `bando_<tokenId do dono>`.
 */
export function bandoParaJogador(carta: CartaDaOrdem, turnos: TurnosDaCena, ctx: ContextoDoJogador, idForaDaVista: () => string, lados: LadosNoRecorte): CartaParaJogador | null {
  const { bando } = carta
  if (bando === undefined) return null
  const todos = (turnos.invocados ?? []).filter((invocado) => invocado.donoTokenId === bando.donoTokenId)
  const nomeDoDono = ctx.tokensNoRecorte.get(bando.donoTokenId)
  const vistos = todos.filter((invocado) => ctx.tokensNoRecorte.has(invocado.tokenId)).slice(0, MEMBROS_DO_BANDO_MAX)
  if (nomeDoDono === undefined && vistos.length === 0) return null
  const donoPersonagemId = todos[0]?.donoPersonagemId ?? turnos.cartas.find((candidata) => candidata.tokenId === bando.donoTokenId)?.personagemId ?? null
  // O dono disfarçado não é dito aliado pelo bando dele (e a vida dos invocados só sai de "eu" e de aliado).
  const doDono = turnos.cartas.find((candidata) => candidata.tokenId === bando.donoTokenId && candidata.bando === undefined)
  const donoDisfarcado = doDono !== undefined && ehDisfarce(doDono, ctx)
  const lado = donoDisfarcado ? 'outro' : ladoDoDono(donoPersonagemId, ctx)
  const recurso = recursoDeVida(ctx.sistema)
  const membros = vistos.map((invocado): MembroDoBandoParaJogador => {
    const membro: MembroDoBandoParaJogador = { tokenId: invocado.tokenId, nome: (ctx.tokensNoRecorte.get(invocado.tokenId) ?? invocado.nome).slice(0, NOME_NA_CARTA_MAX) }
    const personagem = ctx.personagens.find((candidato) => candidato.id === invocado.personagemId)
    const vida = lado === 'outro' || recurso === null || personagem === undefined ? null : vidaDoPersonagem(personagem, recurso)
    if (vida !== null) membro.vida = { atual: vidaNoFio(vida.atual), maximo: Math.max(1, vidaNoFio(vida.maximo)) }
    if (invocado.erguido !== undefined) membro.erguido = true
    return membro
  })
  // O bando luta do lado do dono (`ladoNaBatalha` lê o invocado pelo dono); o do disfarçado, sem o lado, como a carta dele.
  const ladoNaLuta = donoDisfarcado ? undefined : lados.numeroDe(donoPersonagemId)
  const daLuta = ladoNaLuta === undefined ? {} : { ladoNaLuta }
  if (nomeDoDono === undefined) {
    const id = idForaDaVista()
    return { id, tokenId: id, nome: NOME_DO_BANDO_FORA_DA_VISTA, lado, bando: { membros }, ...daLuta }
  }
  return { id: carta.id, tokenId: carta.tokenId, nome: `Bando de ${nomeDoDono}`.slice(0, NOME_NA_CARTA_MAX), lado, bando: { donoTokenId: bando.donoTokenId, membros }, ...daLuta }
}

/** Inteiro de 0 ao teto (o fio recusa fração). */
function vidaNoFio(valor: number): number {
  return Number.isFinite(valor) ? Math.max(0, Math.min(VIDA_DO_INVOCADO_MAX, Math.round(valor))) : 0
}

/** F3: as imagens de forma das fichas cujas cartas saem (uma por token). Só referência de mídia ou a embutida. */
export function aparenciasParaJogador(cartas: readonly CartaDaOrdem[], turnos: TurnosDaCena, ctx: ContextoDoJogador): Record<string, string> {
  const aparencias: Record<string, string> = {}
  if (turnos.formas === undefined) return aparencias
  const vistos = new Set<string>()
  for (const carta of cartas) {
    if (vistos.size >= APARENCIAS_MAX) break
    if (carta.personagemId === null || vistos.has(carta.tokenId) || ehDisfarce(carta, ctx)) continue
    const imagem = aparenciaDaForma(turnos.formas[carta.personagemId], personagemDaCarta(carta, ctx))
    if (imagem === null || !ehImagemDaMesa(imagem)) continue
    aparencias[carta.tokenId] = imagem
    vistos.add(carta.tokenId)
  }
  return aparencias
}

/** C8/C9: os retratos das fichas de JOGADOR cujas cartas saem (um por token), só referência de mídia; NPC nunca. */
export function retratosParaJogador(cartas: readonly CartaDaOrdem[], ctx: ContextoDoJogador): Record<string, string> {
  const retratos: Record<string, string> = {}
  let vistos = 0
  for (const carta of cartas) {
    if (vistos >= APARENCIAS_MAX) break
    if (Object.hasOwn(retratos, carta.tokenId) || ehDisfarce(carta, ctx)) continue
    const personagem = personagemDaCarta(carta, ctx)
    if (personagem?.tipo !== 'jogador' || !ehRefDeMidia(personagem.retrato)) continue
    retratos[carta.tokenId] = personagem.retrato
    vistos += 1
  }
  return retratos
}
