import type { HostSessionOptions } from '../contratoDaSessao'
import { type BatalhaNoHost } from '../batalhaNoHost'
import { type BatalhaDBTNoHost } from '../batalhaDBTNoHost'
import { type HostWorld, type HostScene, allScenes, type RpgDoMundo, tableSceneKey } from './mundoDaSessao'
import { type Token, type CondicaoPropria, type TokenContract, type MapData } from '../../types/map'
import { type Personagem, paraOFio, novoPersonagem } from '../../lib/personagem'
import { type TokenDoPersonagem, type PersonagemCriarMessage, type PersonagemEditarMessage, type PersonagemAjustarMessage, type PersonagemImagemMessage } from '../protocoloDoPersonagem'
import { type LugarNaBatalha, type ConexaoNaBatalha, type RespostaDaBatalha } from '../batalhaNoHost'
import { tokensDosCompanionsDe } from '../../lib/caracteristicas/naBatalha'
import { type MapaDoAlcance } from '../../lib/batalha/alcance/quemEntra'
import { mapaDoAlcance } from '../../lib/batalha/alcance/segmentos'
import { pisoDe } from '../../lib/pisos'
import { nomeDoJogadorNoHistorico, aplicarAjustes } from '../../lib/ajusteDaFicha'
import { type ConexaoNaBatalhaDBT, type RespostaDaBatalhaDBT } from '../batalhaDBTNoHost'
import { metrosPorCasa } from '../../lib/dbt/batalha/contas'
import { type Outbound, type AppliedPersonagem, type AppliedItems, type PlayerStatus } from './tiposDosPedidos'
import { marcaDaBase, problemaNaMesa, type AutoriaDaMesa, type VistaDaConexao, type MarcaDaBase } from '../nuvem/emissor'
import { type SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { type HostMessage } from '../protocol'
import { resumoDoLivro, sistemaSemLivro } from '../../lib/livroDeRegras'
import { criadasNasFichas } from '../../lib/condicoes/criadasNasFichas'
import { PERSONAGEM_JANELA_MS, PERSONAGEM_PEDIDOS_POR_JANELA, LIVRO_JANELA_MS, LIVRO_PEDIDOS_POR_JANELA } from './limitesDaSessao'
import { type HostResult } from './resultadoDaSessao'
import { partesDoLivro, type LivroPedirMessage } from '../protocoloDoLivro'
import { motorDoSistema, MOTOR_DRAGON_BALL } from '../../lib/motores'
import { aplicarPartesPelaBase, aplicarImagem } from '../edicaoDoPersonagem'
import { danoDoAjusteNaVida } from '../../lib/batalha/danoPelaFicha'
import { type BatalhaPlayerMessage, type BatalhaAcaoPlayerMessage, type BatalhaMiraMessage } from '../protocoloDaBatalha'
import { type BatalhaDBTPlayerMessage } from '../protocoloDaBatalhaDBT'
import { type PlayerRecord } from './registrosDaSessao'

// PERSONAGENS E BATALHA: a ficha de personagem do jogador (criar, editar, ajustar, imagem),
// o livro do sistema, as listas que vão a cada um e as mensagens da batalha.
// Saiu de hostSession.ts (Fase 3).

export interface ContextoDosPersonagens {
  options: HostSessionOptions
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  pedidosDePersonagem: Map<string, number[]>
  pedidosDoLivro: Map<string, number[]>
  partesPorSistema: WeakMap<SistemaDeRpg, string[] | null>
  personagensEnviados: Map<string, { sistema: SistemaDeRpg | null; personagens: readonly Personagem[]; tokens: string; marca: MarcaDaBase }>
  criadasEnviadas: Map<string, { personagens: readonly Personagem[]; criadas: readonly CondicaoPropria[] | undefined; texto: string }>
  loans: Map<string, { ownerId: string; borrowerId: string }>
  helperLoans: Map<string, { playerId: string; contrato: TokenContract }>
  batalhaNoHost: BatalhaNoHost
  batalhaDBTNoHost: BatalhaDBTNoHost
  /** O `broadcastsFeitos` do closure: é `let` e não entra por valor. */
  lerBroadcastsFeitos: () => number
  fichasDaTela: Map<string, { mapId: string; fichas: readonly { id: string; name: string }[] }>
  telaDoJogador: Map<string, MapData>
  emBatalha: (scene: HostScene) => boolean
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
}

export function criarPersonagensNaSessao(ctx: ContextoDosPersonagens) {
  const {
    options, now, randomId, players, byClient, ownership, pedidosDePersonagem, pedidosDoLivro, partesPorSistema,
    personagensEnviados, criadasEnviadas, loans, helperLoans, batalhaNoHost, batalhaDBTNoHost, lerBroadcastsFeitos,
    fichasDaTela, telaDoJogador, emBatalha, statusOf, sceneFor, backgroundSceneId, reply,
  } = ctx

  /**
   * FICHA DE PERSONAGEM — as fichas (tokens) do jogador que podem ter a ficha
   * de personagem DELE: as que ele tem de verdade, em qualquer cena. Ficam de
   * fora as mesmas que o `token.edit` recusa: a emprestada (ajudante
   * contratado, ou a do dono que saiu) e o NPC do mestre dado pelo "Atribuir"
   * — a ficha de personagem delas é de outro, ou do mestre. Exceção: a peça
   * marcada NPC (toda peça do acervo nasce assim) que o mestre ligou a um
   * personagem do tipo Jogador é a ficha desse jogador (`npcDoMestre`; o
   * `token.edit`, o `token.aura` e o recorte, sem a marca `emprestada`, seguem a mesma régua).
   */
  const fichasDoPersonagem = (playerId: string, world: HostWorld): { token: Token; scene: HostScene }[] => {
    const achadas: { token: Token; scene: HostScene }[] = []
    const deJogador = personagensDeJogador(world)
    for (const tokenId of ownership[playerId] ?? []) {
      if (helperLoans.has(tokenId) || loans.get(tokenId)?.borrowerId === playerId) continue
      for (const scene of allScenes(world)) {
        const token = scene.map.tokens.find((t) => t.id === tokenId)
        if (token === undefined) continue
        if (!npcDoMestre(token, deJogador)) achadas.push({ token, scene })
        break
      }
    }
    return achadas
  }

  /** Os ids dos personagens do tipo Jogador da aventura (a régua de `npcDoMestre`). */
  const personagensDeJogador = (world: HostWorld): ReadonlySet<string> =>
    new Set((world.rpg?.personagens ?? []).filter((personagem) => personagem.tipo === 'jogador').map((personagem) => personagem.id))

  /**
   * A ficha `npc` é do mestre (o jogador anda com ela, mas nome, foto e aura são do mestre), fora a peça do
   * acervo ligada a um personagem do tipo Jogador: essa é a ficha do jogador. Uma régua só para
   * `fichasDoPersonagem`, `token.edit`, `token.aura` e a marca `emprestada` do recorte.
   */
  const npcDoMestre = (token: Token, deJogador: ReadonlySet<string>): boolean =>
    token.npc === true && (token.characterId === null || !deJogador.has(token.characterId))

  /** O que a tela do jogador recebe: os personagens das fichas dele, na ordem da aventura, e as fichas, com ou sem personagem. */
  const personagensDoJogador = (playerId: string, world: HostWorld, rpg: RpgDoMundo): { personagens: Personagem[]; tokens: TokenDoPersonagem[] } => {
    const existentes = new Set(rpg.personagens.map((personagem) => personagem.id))
    const tokens = fichasDoPersonagem(playerId, world).map(({ token }) => ({
      tokenId: token.id,
      nome: token.name,
      // Ligado a personagem que o mestre apagou: para o jogador, a ficha está sem personagem.
      personagemId: token.characterId !== null && existentes.has(token.characterId) ? token.characterId : null,
    }))
    const ligados = new Set(tokens.map((token) => token.personagemId))
    return { personagens: rpg.personagens.filter((personagem) => ligados.has(personagem.id)), tokens }
  }

  const mesmasReferencias = (a: readonly Personagem[], b: readonly Personagem[]): boolean => a.length === b.length && a.every((personagem, i) => personagem === b[i])

  /** BATALHA F1: os personagens ligados às fichas que são dele de verdade (`fichasDoPersonagem`: sem as emprestadas). */
  const meusPersonagensDe = (playerId: string, world: HostWorld): Set<string> =>
    new Set(fichasDoPersonagem(playerId, world).flatMap(({ token }) => (token.characterId === null ? [] : [token.characterId])))

  /** BATALHA F2: tokenId → personagemId das fichas que são dele de verdade (as mesmas de `meusPersonagensDe`). */
  const personagemDasFichasDe = (playerId: string, world: HostWorld): Map<string, string> => {
    const mapa = new Map<string, string>()
    for (const { token } of fichasDoPersonagem(playerId, world)) if (token.characterId !== null) mapa.set(token.id, token.characterId)
    return mapa
  }

  /**
   * BATALHA F1 — onde a conexão está na batalha: a cena DELE, em batalha, e as
   * fichas que a tela dele tem dessa cena (`fichasDaTela`). Tela ainda de outra
   * cena (a nova não saiu) conta como fora: nenhuma carta sai de um recorte
   * que não é o da cena. `null` também sem ponte, sem ficha ou fora de batalha.
   */
  const lugarNaBatalha = (playerId: string, world: HostWorld): LugarNaBatalha | null => {
    if ((options.ponteDaBatalha === undefined && options.ponteDaBatalhaDBT === undefined) || statusOf(playerId) !== 'playing') return null
    const scene = sceneFor(playerId, world)
    if (scene === null || !emBatalha(scene)) return null
    const tela = fichasDaTela.get(playerId)
    if (tela === undefined || tela.mapId !== scene.map.id) return null
    const personagemDaFicha = personagemDasFichasDe(playerId, world)
    const sceneKey = tableSceneKey(scene)
    const meusPersonagens = new Set(personagemDaFicha.values())
    // COMPANION: na batalha, o token do companion de um personagem dele também é "dele" (a vez, o menu, o Passar).
    // Só aqui: fora da batalha a posse não muda (a névoa e o mapa seguem o `ownership`).
    const meusTokens = new Set([...(ownership[playerId] ?? []), ...tokensDosCompanionsDe(options.ponteDaBatalha?.cena(sceneKey)?.turnos, meusPersonagens)])
    return {
      sceneKey,
      meusTokens,
      fichasNaTela: tela.fichas,
      meusPersonagens,
      personagemDaFicha,
      tela: { mapaDoAlcance: (tokenId) => mapaDoAlcanceDaTela(playerId, scene.map.id, tokenId), fichas: new Set(tela.fichas.map(({ id }) => id)) },
    }
  }

  /**
   * Fase C do alcance (ALCANCE.md §5): as paredes da conta das casas acesas do pedido do jogador,
   * do recorte que saiu para ele (`telaDoJogador`), no piso da ficha como ele a vê. Assim a recusa
   * nunca conta que existe parede secreta. Sem tela dessa cena, ou a ficha fora dela: `null` (sem
   * parede, só a distância).
   */
  function mapaDoAlcanceDaTela(playerId: string, mapId: string, tokenId: string): MapaDoAlcance | null {
    const recorte = telaDoJogador.get(playerId)
    const ficha = recorte === undefined || recorte.id !== mapId ? undefined : recorte.tokens.find((token) => token.id === tokenId)
    return recorte === undefined || ficha === undefined || !(recorte.grid > 0) ? null : mapaDoAlcance(recorte, pisoDe(ficha))
  }

  /** O nome no registro passa pela mesma regra do histórico da ficha: o jogador chamado "Mestre" vira "Mestre (jogador)". */
  const conexaoNaBatalha = (clientId: string, playerId: string, world: HostWorld): ConexaoNaBatalha => ({
    clientId,
    playerId,
    nome: nomeDoJogadorNoHistorico(players.get(playerId)?.name ?? ''),
    lugar: lugarNaBatalha(playerId, world),
  })

  const conexoesNaBatalha = (world: HostWorld): ConexaoNaBatalha[] => [...byClient].map(([clientId, playerId]) => conexaoNaBatalha(clientId, playerId, world))

  /** BATALHA DBT: a mesma conexão, mais os metros por casa do mapa da cena (o deslocamento em casas da vista). */
  const conexaoNaBatalhaDBT = (clientId: string, playerId: string, world: HostWorld): ConexaoNaBatalhaDBT => {
    const conexao = conexaoNaBatalha(clientId, playerId, world)
    const scene = conexao.lugar === null ? null : sceneFor(playerId, world)
    return conexao.lugar === null || scene === null ? conexao : { ...conexao, lugar: { ...conexao.lugar, metrosPorCasa: metrosPorCasa(scene.map.scale) } }
  }

  const conexoesNaBatalhaDBT = (world: HostWorld): ConexaoNaBatalhaDBT[] => [...byClient].map(([clientId, playerId]) => conexaoNaBatalhaDBT(clientId, playerId, world))

  /**
   * O sistema e os personagens que a conexão ainda não tem. Sem `world.rpg`
   * (mapa solto): quem nunca recebeu nada não recebe; quem recebeu (o mestre
   * fechou a aventura) recebe o vazio, uma vez.
   */
  const personagensUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const enviado = personagensEnviados.get(clientId)
    const rpg = world.rpg
    if (rpg === undefined) {
      if (enviado === undefined) return []
      personagensEnviados.delete(clientId)
      return [
        { clientId, msg: { type: 'rpg.sistema', sistema: null } },
        { clientId, msg: { type: 'personagens', personagens: [], tokens: [] } },
      ]
    }
    const { personagens, tokens } = personagensDoJogador(playerId, world, rpg)
    const chave = JSON.stringify(tokens)
    const outbound: Outbound[] = []
    if (enviado === undefined || enviado.sistema !== rpg.sistema) outbound.push({ clientId, msg: mensagemDoSistema(rpg.sistema) })
    const mandaFichas = enviado === undefined || enviado.tokens !== chave || !mesmasReferencias(enviado.personagens, personagens)
    if (mandaFichas) outbound.push({ clientId, msg: { type: 'personagens', personagens: personagens.map(paraOFio), tokens } })
    personagensEnviados.set(clientId, { sistema: rpg.sistema, personagens, tokens: chave, marca: mandaFichas || enviado === undefined ? marcaDaBase() : enviado.marca })
    return outbound
  }

  /**
   * O sistema como vai ao jogador: sem o livro de regras, que vai à parte e
   * só a quem o pede (`handleLivroPedir`); no lugar dele, o resumo.
   */
  const mensagemDoSistema = (sistema: SistemaDeRpg | null): HostMessage => {
    if (sistema === null) return { type: 'rpg.sistema', sistema: null }
    const livro = resumoDoLivro(sistema)
    return livro === null ? { type: 'rpg.sistema', sistema: sistemaSemLivro(sistema) } : { type: 'rpg.sistema', sistema: sistemaSemLivro(sistema), livro }
  }

  /** A cada broadcast: cada conexão recebe só o que mudou PARA ELA (o mestre editou a ficha dela, ela ganhou ou perdeu ficha). */
  const syncPersonagens = (world: HostWorld): Outbound[] => {
    // Conexão que caiu ou saiu não recebe mais nada: a chave dela só ocuparia memória.
    for (const clientId of personagensEnviados.keys()) {
      if (!byClient.has(clientId)) personagensEnviados.delete(clientId)
    }
    for (const clientId of criadasEnviadas.keys()) {
      if (!byClient.has(clientId)) criadasEnviadas.delete(clientId)
    }
    return [...byClient].flatMap(([clientId, playerId]) => [...personagensUpdate(clientId, playerId, world), ...criadasUpdate(clientId, playerId, world)])
  }

  /**
   * LINHA 6 DA FILA DO LABORATÓRIO (a (g) da LC-3c fora da batalha): as criadas que as fichas DELE nomeiam
   * (`criadasNasFichas`, a régua do recorte da batalha), só as fichas que são dele de verdade (`personagensDoJogador`:
   * sem a emprestada, sem o NPC do mestre), no recorte do jogador. Sai só quando muda (a entrada, a lista do mestre, a
   * ficha dele); o mapa solto (sem `rpg`) manda o vazio a quem tinha alguma.
   */
  const criadasUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const enviada = criadasEnviadas.get(clientId)
    const rpg = world.rpg
    const personagens = rpg === undefined ? [] : personagensDoJogador(playerId, world, rpg).personagens
    const criadas = rpg?.condicoesCriadas
    if (enviada !== undefined && enviada.criadas === criadas && mesmasReferencias(enviada.personagens, personagens)) return []
    const condicoes = criadas === undefined ? [] : criadasNasFichas(personagens, criadas)
    const texto = JSON.stringify(condicoes)
    const antes = enviada === undefined ? '[]' : enviada.texto
    criadasEnviadas.set(clientId, { personagens, criadas, texto })
    return texto === antes ? [] : [{ clientId, msg: { type: 'condicoes.criadas', condicoes } }]
  }

  /** Mais um pedido de ficha do jogador na janela; `false` = passou do teto (`PERSONAGEM_PEDIDOS_POR_JANELA`). */
  const cabePedidoDePersonagem = (playerId: string): boolean => {
    const agora = now()
    const recentes = (pedidosDePersonagem.get(playerId) ?? []).filter((at) => agora - at < PERSONAGEM_JANELA_MS)
    const cabe = recentes.length < PERSONAGEM_PEDIDOS_POR_JANELA
    pedidosDePersonagem.set(playerId, cabe ? [...recentes, agora] : recentes)
    return cabe
  }

  const resultadoDePersonagem = (clientId: string, reqId: string, ok: boolean, personagemId?: string): Outbound => ({
    clientId,
    msg: personagemId === undefined ? { type: 'personagem.resultado', reqId, ok } : { type: 'personagem.resultado', reqId, ok, personagemId },
  })

  /**
   * O mundo como fica depois do pedido aceito: o personagem gravado e, na
   * criação, a ficha ligada a ele. Só para montar a resposta — quem grava de
   * verdade é o integrador (`applyPersonagem`).
   */
  const mundoComPersonagem = (world: HostWorld, rpg: RpgDoMundo, personagem: Personagem, ligarTokenId?: string): HostWorld => {
    const existe = rpg.personagens.some((atual) => atual.id === personagem.id)
    const personagens = existe ? rpg.personagens.map((atual) => (atual.id === personagem.id ? personagem : atual)) : [...rpg.personagens, personagem]
    const ligar = (scene: HostScene): HostScene =>
      ligarTokenId === undefined || !scene.map.tokens.some((t) => t.id === ligarTokenId)
        ? scene
        : { ...scene, map: { ...scene.map, tokens: scene.map.tokens.map((t) => (t.id === ligarTokenId ? { ...t, characterId: personagem.id } : t)) } }
    return { ...world, open: ligar(world.open), background: world.background.map(ligar), rpg: { ...rpg, personagens } }
  }

  /**
   * Pedido aceito: a ficha nova vai JÁ a quem pediu, antes da resposta — a
   * tela sai da edição com a ficha certa, sem piscar a de antes. O integrador
   * grava o mesmo objeto, e o broadcast seguinte não a manda de novo.
   */
  const personagemAceito = (clientId: string, playerId: string, reqId: string, world: HostWorld, rpg: RpgDoMundo, aplicado: AppliedPersonagem): HostResult => {
    const depois = mundoComPersonagem(world, rpg, aplicado.personagem, aplicado.ligarTokenId)
    const criado = aplicado.ligarTokenId === undefined ? undefined : aplicado.personagem.id
    return { outbound: [...personagensUpdate(clientId, playerId, depois), ...criadasUpdate(clientId, playerId, depois), resultadoDePersonagem(clientId, reqId, true, criado)], applyPersonagem: aplicado }
  }

  /** Mais um pedido do livro na janela; `false` = passou do teto (`LIVRO_PEDIDOS_POR_JANELA`). */
  const cabePedidoDoLivro = (playerId: string): boolean => {
    const agora = now()
    const recentes = (pedidosDoLivro.get(playerId) ?? []).filter((at) => agora - at < LIVRO_JANELA_MS)
    const cabe = recentes.length < LIVRO_PEDIDOS_POR_JANELA
    pedidosDoLivro.set(playerId, cabe ? [...recentes, agora] : recentes)
    return cabe
  }

  /** As partes do livro do sistema, partidas uma vez por sistema (`partesPorSistema`); `null` = grande demais. */
  const partesDoSistema = (sistema: SistemaDeRpg): string[] | null => {
    const guardadas = partesPorSistema.get(sistema)
    if (guardadas !== undefined) return guardadas
    const partes = partesDoLivro(sistema)
    partesPorSistema.set(sistema, partes)
    return partes
  }

  /**
   * LIVRO DE REGRAS — o jogador abriu o "Livro" (ou o "Escolher do livro"):
   * o livro do sistema da aventura, em partes que cabem no teto de mensagem
   * (`partesDoLivro`), todas de uma vez. Só a quem entrou na mesa, numa
   * aventura com ESSE sistema e com livro — o pedido de um sistema que o
   * mestre já trocou é recusado (a tela dele recebe o `rpg.sistema` novo) —,
   * e no máximo `LIVRO_PEDIDOS_POR_JANELA`. A recusa é a mesma para todo motivo.
   */
  function handleLivroPedir(clientId: string, msg: LivroPedirMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa: HostResult = { outbound: [{ clientId, msg: { type: 'livro.recusa', reqId: msg.reqId } }] }
    const rpg = world.rpg
    if (!players.has(playerId) || rpg === undefined || rpg.sistema === null || rpg.sistema.id !== msg.sistemaId) return recusa
    const sistema = rpg.sistema
    if (resumoDoLivro(sistema) === null || !cabePedidoDoLivro(playerId)) return recusa
    const partes = partesDoSistema(sistema)
    if (partes === null) return recusa
    return { outbound: partes.map((texto, indice) => ({ clientId, msg: { type: 'livro.parte', reqId: msg.reqId, indice, total: partes.length, texto } })) }
  }

  /**
   * FICHA DE PERSONAGEM — "Criar minha ficha": personagem novo do sistema da
   * aventura, com o nome da ficha (token), ligado a ela. Só ficha DELE de
   * verdade (`fichasDoPersonagem`) e ainda sem personagem: a que já tem não
   * ganha outro. Sem sistema não há o que criar. A recusa é `ok: false`, a
   * mesma para todo motivo — um motivo por caso ensinaria quais ids existem.
   */
  function handlePersonagemCriar(clientId: string, msg: PersonagemCriarMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa: HostResult = { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const rpg = world.rpg
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing' || rpg === undefined || rpg.sistema === null) return recusa
    if (!cabePedidoDePersonagem(playerId)) return recusa
    const alvo = fichasDoPersonagem(playerId, world).find(({ token }) => token.id === msg.tokenId)
    if (alvo === undefined) return recusa
    const { token, scene } = alvo
    if (token.characterId !== null && rpg.personagens.some((personagem) => personagem.id === token.characterId)) return recusa
    // O id vem da sessão (e não de `crypto`): o teste escolhe, e o host é quem dá nome às coisas.
    const personagem: Personagem = { ...novoPersonagem(rpg.sistema, 'jogador', token.name), id: `pers_${randomId()}` }
    // LOBBY (§5.6): a que o Lobby recusaria não é aceita — senão a ficha ligaria o token a um personagem que o funil não deixou entrar.
    if (problemaNaMesa(null, personagem, undefined, now()) !== null) return recusa
    return personagemAceito(clientId, playerId, msg.reqId, world, rpg, { personagem, ligarTokenId: token.id, ...backgroundSceneId(scene, world), criadoPor: record.name })
  }

  /**
   * O personagem que o pedido de editar (ou de imagem) quer mudar, se o
   * jogador pode: jogando, dentro do teto, e o personagem ligado a uma ficha
   * que é dele de verdade. Tudo o que não vale é a mesma recusa.
   */
  function personagemDoPedido(
    clientId: string,
    reqId: string,
    personagemId: string,
    world: HostWorld,
  ): { refuse: HostResult } | { playerId: string; rpg: RpgDoMundo; atual: Personagem } {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { refuse: reply(clientId, { type: 'error', reason: 'not_joined' }) }
    const refuse: HostResult = { outbound: [resultadoDePersonagem(clientId, reqId, false)] }
    const rpg = world.rpg
    if (statusOf(playerId) !== 'playing' || rpg === undefined || !cabePedidoDePersonagem(playerId)) return { refuse }
    if (!fichasDoPersonagem(playerId, world).some(({ token }) => token.characterId === personagemId)) return { refuse }
    const atual = rpg.personagens.find((personagem) => personagem.id === personagemId)
    return atual === undefined ? { refuse } : { playerId, rpg, atual }
  }

  /** LOBBY (§5.1): a conta do jogador na sala, para a op sair em nome dele (o emissor só a declara se ela é membro do Lobby). */
  function contaNaMesa(playerId: string): AutoriaDaMesa {
    const contaId = players.get(playerId)?.conta?.id
    return contaId === undefined ? {} : { contaId }
  }

  /** Dar, pagar e trocar pela sala saem em nome do jogador com conta (`comAutor` em `applyItemsInScene`); sem conta, como do mestre, e o campo nem vai. */
  function autoriaDosItens(playerId: string): Pick<AppliedItems, 'autoria'> {
    const autoria = contaNaMesa(playerId)
    return autoria.contaId === undefined ? {} : { autoria }
  }

  /**
   * LOBBY (§5.1): a BASE da edição do jogador — a ficha que esta conexão
   * recebeu por último e a marca da nuvem de quando ela saiu. Sem a ficha
   * enviada ainda, a de agora com a marca de agora.
   */
  function vistaDaConexao(clientId: string, atual: Personagem): VistaDaConexao {
    const enviado = personagensEnviados.get(clientId)
    const ficha = enviado?.personagens.find((personagem) => personagem.id === atual.id)
    return enviado === undefined || ficha === undefined ? { ficha: atual, marca: marcaDaBase() } : { ficha, marca: enviado.marca }
  }

  /** FICHA DE PERSONAGEM — as partes que o jogador mudou entram no personagem de AGORA, sem desfazer o que o mestre mudou depois da base dele (`aplicarPartesPelaBase`). */
  function handlePersonagemEditar(clientId: string, msg: PersonagemEditarMessage, world: HostWorld): HostResult {
    const alvo = personagemDoPedido(clientId, msg.reqId, msg.personagemId, world)
    if ('refuse' in alvo) return alvo.refuse
    // DRAGON BALL TALES: a ficha estruturada só pela rede numa aventura do motor Dragon Ball (reforço do `aplicarPartes`).
    if (msg.partes.dbt !== undefined && motorDoSistema(alvo.rpg.sistema) !== MOTOR_DRAGON_BALL) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const vista = vistaDaConexao(clientId, alvo.atual)
    const autoria: AutoriaDaMesa = { ...contaNaMesa(alvo.playerId), vista }
    const personagem = aplicarPartesPelaBase(vista.ficha, alvo.atual, msg.partes)
    // LOBBY (§5.6): a que o Lobby recusaria (texto acima do teto dele) volta como recusa ao jogador, não como "salvo".
    if (problemaNaMesa(alvo.atual, personagem, autoria, now()) !== null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    return personagemAceito(clientId, alvo.playerId, msg.reqId, world, alvo.rpg, { personagem, autoria })
  }

  /**
   * FICHA DE PERSONAGEM — ajuste rápido (−/+ do HP, a Força, a transformação
   * que liga): cada valor passa de novo pelas regras (`aplicarAjustes`) e o
   * histórico ganha a linha em nome do jogador, com o relógio do host. Sem
   * sistema não há regra: recusa. Nada mudou (o valor já era esse, chave que
   * o sistema não tem): aceita sem regravar — o pedido repetido não é erro.
   */
  function handlePersonagemAjustar(clientId: string, msg: PersonagemAjustarMessage, world: HostWorld): HostResult {
    const alvo = personagemDoPedido(clientId, msg.reqId, msg.personagemId, world)
    if ('refuse' in alvo) return alvo.refuse
    const nome = players.get(alvo.playerId)?.name
    const sistema = alvo.rpg.sistema
    if (nome === undefined || sistema === null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const quem = nomeDoJogadorNoHistorico(nome)
    // DANO PELA FICHA (Nº 4 do levantamento): com o personagem na batalha da cena dele, o "-50" da vida é o dano livre
    // dela (Escudo, redução, Desfazer, queda). O recorte sai como no `handleBatalha`: só sem o broadcast que a store já pediu.
    const dano = danoDoAjusteNaVida(alvo.atual, msg.ajustes, sistema)
    const broadcastsAntes = lerBroadcastsFeitos()
    if (dano !== null && batalhaNoHost.danoPelaFicha(conexaoNaBatalha(clientId, alvo.playerId, world), alvo.atual.id, dano)) {
      const recortes = lerBroadcastsFeitos() === broadcastsAntes ? batalhaNoHost.sync(conexoesNaBatalha(world), world.rpg) : []
      return { outbound: [...recortes, resultadoDePersonagem(clientId, msg.reqId, true)] }
    }
    // Transformações, rodada 2 (rede-1): na ordem da batalha, a forma (o cartão que liga) só liga e desliga pelo menu da
    // batalha; pela ficha, desligaria a forma travada (D12) ou no controle do mestre/robô (D7) e ligaria sem custo nem ação.
    const mexeNaForma = msg.ajustes.some((ajuste) => ajuste.parte === 'cartao')
    if (mexeNaForma && batalhaNoHost.naOrdemDaBatalha(conexaoNaBatalha(clientId, alvo.playerId, world), alvo.atual.id)) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const personagem = aplicarAjustes(alvo.atual, sistema, msg.ajustes, quem, now())
    if (personagem === alvo.atual) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, true)] }
    // LOBBY (§5.1, §5.6): o valor novo sai da ficha de AGORA, então a base também (sem a marca da conexão). Antes do registro da batalha: a recusa não deixa linha.
    const autoria = contaNaMesa(alvo.playerId)
    if (problemaNaMesa(alvo.atual, personagem, autoria, now()) !== null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    // BATALHA F1 (S6): o ajuste vira linha no registro de toda batalha com o personagem na ordem.
    // ANTES de `personagemAceito`: a store do mestre pede um broadcast na hora (`notifyBatalhaChanged`),
    // com o mundo de antes; depois de `personagemAceito` marcar a ficha nova como enviada, esse
    // broadcast mandaria a VELHA de novo, e a tela dele piscaria o valor de antes.
    options.ponteDaBatalha?.registrarAjuste(alvo.atual.id, alvo.atual, personagem, { tipo: 'jogador', playerId: alvo.playerId, nome: quem })
    // BATALHA DBT: o mesmo, no registro da batalha Dragon Ball (só PV e Ki viram linha).
    options.ponteDaBatalhaDBT?.registrarAjuste(alvo.atual.id, alvo.atual, personagem, { tipo: 'jogador', playerId: alvo.playerId, nome: quem })
    return personagemAceito(clientId, alvo.playerId, msg.reqId, world, alvo.rpg, { personagem, ajustadoPor: quem, autoria })
  }

  /**
   * BATALHA F1 — "Passar a vez" e Desfazer do jogador. Aqui só "entrou?"; o
   * resto (a cena DELE em batalha, a vez é da ficha dele nesta rodada, a linha
   * é dele, o teto de pedidos) a `batalhaNoHost` confere contra a cena da store
   * do mestre. Valeu: o recorte novo sai já a todos, antes da resposta — sem
   * depender do broadcast que a store pede (o que ele já mandou não sai de novo).
   *
   * F2 (S1): agir, reagir, dano livre e armas pelo mesmo caminho — posse, vez,
   * alvos na tela e `reqId` repetido na `batalhaNoHost`; a regra e o d20 na
   * store, pela ponte. Valeu: o recorte e os efeitos saem a todos antes da resposta.
   *
   * `world` é o de ANTES da ação (o integrador o leu ao receber a mensagem). A
   * store do mestre pede um broadcast na hora (`notifyBatalhaChanged`), ainda
   * dentro da ação e com o mundo de agora: esse já levou os aliados e a faixa
   * com a ficha nova (a forma, o HP). Sincronizar de novo com `world` mandaria
   * por cima a ficha velha (os aliados vão pela referência). Só sem esse
   * broadcast o recorte sai daqui.
   */
  function handleBatalha(clientId: string, msg: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const conexao = conexaoNaBatalha(clientId, playerId, world)
    const broadcastsAntes = lerBroadcastsFeitos()
    const resposta = respostaDaBatalha(conexao, msg)
    const jaSaiu = lerBroadcastsFeitos() !== broadcastsAntes
    const recortes = resposta.mudou && !jaSaiu ? batalhaNoHost.sync(conexoesNaBatalha(world), world.rpg) : []
    return { outbound: [...recortes, ...resposta.saidas] }
  }

  /**
   * Fase D do alcance (ALCANCE.md §6): a mira aberta do jogador, leve como o laser (sem resposta).
   * A `batalhaNoHost` confere a ficha e a vez e resolve a forma pelo cartão do mestre; mudou, cada
   * tela que vê a ficha de quem mira recebe só o que mudou para ela. Forjada ou acima do teto: nada.
   */
  function handleMiraDaBatalha(clientId: string, msg: BatalhaMiraMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { outbound: [] }
    if (!batalhaNoHost.mira(conexaoNaBatalha(clientId, playerId, world), msg)) return { outbound: [] }
    return { outbound: batalhaNoHost.mirasNaMesa(conexoesNaBatalha(world)) }
  }

  /**
   * BATALHA DRAGON BALL TALES — os pedidos `batalhaDBT.*`, com o mesmo cuidado
   * do `handleBatalha`: a store DBT pede um broadcast na hora (dentro da ação,
   * com o mundo de agora); se ele já saiu, sincronizar de novo com o `world`
   * de antes mandaria a ficha velha por cima. Só sem esse broadcast o recorte
   * sai daqui. Posse, vez, opção e alvos a `batalhaDBTNoHost` confere; a
   * regra e o d20, a store.
   */
  function handleBatalhaDBT(clientId: string, msg: BatalhaDBTPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const conexao = conexaoNaBatalhaDBT(clientId, playerId, world)
    const broadcastsAntes = lerBroadcastsFeitos()
    const resposta = respostaDaBatalhaDBT(conexao, msg)
    const jaSaiu = lerBroadcastsFeitos() !== broadcastsAntes
    const recortes = resposta.mudou && !jaSaiu ? batalhaDBTNoHost.sync(conexoesNaBatalhaDBT(world), world.rpg) : []
    return { outbound: [...recortes, ...resposta.saidas] }
  }

  function respostaDaBatalhaDBT(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTPlayerMessage): RespostaDaBatalhaDBT {
    switch (msg.type) {
      case 'batalhaDBT.declarar':
        return batalhaDBTNoHost.declarar(conexao, msg)
      case 'batalhaDBT.agir':
        return batalhaDBTNoHost.agir(conexao, msg)
      case 'batalhaDBT.responder':
        return batalhaDBTNoHost.responder(conexao, msg)
      case 'batalhaDBT.passar':
        return batalhaDBTNoHost.passar(conexao, msg)
      case 'batalhaDBT.desfazer':
        return batalhaDBTNoHost.desfazer(conexao, msg)
    }
  }

  function respostaDaBatalha(conexao: ConexaoNaBatalha, msg: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage): RespostaDaBatalha {
    switch (msg.type) {
      case 'batalha.passar':
        return batalhaNoHost.passar(conexao, msg)
      case 'batalha.desfazer':
        return batalhaNoHost.desfazer(conexao, msg)
      case 'batalha.agir':
        return batalhaNoHost.agir(conexao, msg)
      case 'batalha.reagir':
        return batalhaNoHost.reagir(conexao, msg)
      case 'batalha.dano':
        return batalhaNoHost.dano(conexao, msg)
      case 'batalha.armas':
        return batalhaNoHost.armas(conexao, msg)
      case 'batalha.zerarCarga':
        return batalhaNoHost.zerarCarga(conexao, msg)
      case 'batalha.recarregar':
        return batalhaNoHost.recarregar(conexao, msg)
      case 'batalha.passiva':
        return batalhaNoHost.passiva(conexao, msg)
      case 'batalha.evoluir':
        return batalhaNoHost.evoluir(conexao, msg)
      case 'batalha.invocar':
        return batalhaNoHost.invocar(conexao, msg)
      case 'batalha.marcar':
        return batalhaNoHost.marcar(conexao, msg)
      case 'batalha.ajustar':
        return batalhaNoHost.ajustar(conexao, msg)
      case 'batalha.contador':
        return batalhaNoHost.contador(conexao, msg)
      case 'batalha.companions':
        return batalhaNoHost.companions(conexao, msg)
      case 'batalha.ajuda':
        return batalhaNoHost.ajuda(conexao, msg)
      case 'batalha.queda':
        return batalhaNoHost.queda(conexao, msg)
    }
  }

  /** FICHA DE PERSONAGEM — o retrato ou a imagem de um cartão. Cartão que não existe mais: recusa. */
  function handlePersonagemImagem(clientId: string, msg: PersonagemImagemMessage, world: HostWorld): HostResult {
    const alvo = personagemDoPedido(clientId, msg.reqId, msg.personagemId, world)
    if ('refuse' in alvo) return alvo.refuse
    const personagem = aplicarImagem(alvo.atual, msg.cartaoId, msg.imagem)
    // LOBBY (§5.1, §5.6): a imagem troca o que está na ficha de AGORA (base de agora); a que o Lobby recusaria volta como recusa.
    const autoria = contaNaMesa(alvo.playerId)
    if (personagem === null || problemaNaMesa(alvo.atual, personagem, autoria, now()) !== null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    return personagemAceito(clientId, alvo.playerId, msg.reqId, world, alvo.rpg, { personagem, autoria })
  }

  return {
    meusPersonagensDe, fichasDoPersonagem, personagensUpdate, criadasUpdate, conexaoNaBatalha, conexaoNaBatalhaDBT,
    autoriaDosItens, personagensDeJogador, npcDoMestre, handlePersonagemCriar, handlePersonagemEditar,
    handlePersonagemImagem, handlePersonagemAjustar, handleLivroPedir, handleMiraDaBatalha, handleBatalha,
    handleBatalhaDBT, conexoesNaBatalha, syncPersonagens, conexoesNaBatalhaDBT,
  }
}
