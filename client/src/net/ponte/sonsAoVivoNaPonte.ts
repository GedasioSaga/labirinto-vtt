/**
 * SONS AO VIVO na ponte do mestre (fatia F4; `docs/planos/sons-ao-vivo-2026-10-23.md`, seção 2):
 * tocar, parar, volume e pré-carga a quem o seletor escolheu, o loop que segue quem entra e sai,
 * as mídias liberadas a cada conexão e o teto do `som.falhou`. Saiu do `createHostBridge` (Fase 3).
 */
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import { parseSomHostMessage, SOM_DESLOCAMENTO_MAX_S, type FonteDeSomNaRede, type SomFalhouMessage, type SomHostMessage } from '../protocol'
import type { SomTocouMessage } from '../protocoloDoSomDoLugar'
import { destinatarios, type TelasDaMesa } from '../audienciaDosSons'
import { avisarFalhaDeSom, registrarRedeDosSons, type PedidoDeSomAoVivo, type RedeDosSons, type ResultadoDoSomNaRede } from '../ponteDosSons'
import type { AlvoDosSons, ParteDosSons, VideoDoYoutube } from '../../lib/sons/biblioteca'
import { anotarFalhaDoVideo, esquecerFalhaDoVideo, esquecerFalhasDosJogadores, esquecerFalhasDoVideo, fraseDaFalhaDoVideo, haFalhaDeVideo } from '../../lib/sons/youtube/falhasDoYoutube'
import { refDoYoutube, videoDaFonte, videoDaInstanciaDoLugar } from '../../lib/sons/youtube/refDoYoutube'
import { MAX_LOOPS } from '../../lib/sons/aoVivo/motor'
import { APARELHO_DA_MESA, type FalhaNaMesa } from '../../lib/sons/aoVivo/naoTocouNaMesa'
import { useMapStore } from '../../stores/mapStore'
import { usePausaDosSonsDaMesa } from '../../stores/pausaDosSonsDaMesa'
import type { MapData } from '../../types/map'
import { PILHA_DO_EDITOR } from '../avisosDaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/** SONS AO VIVO: um loop tocando na mesa e quem o ouve agora (a reconciliação mantém). */
interface LoopAoVivo {
  fonte: FonteDeSomNaRede
  volume: number
  /** A parte da aba Sons de onde saiu: quem chega depois também precisa dela para saber qual barra vale. */
  parte: ParteDosSons | undefined
  alvo: AlvoDosSons
  /** Relógio do mestre quando começou: o `deslocamentoS` de quem chega depois. */
  inicioEmMs: number
  ouvintes: Set<string>
}

/**
 * SONS AO VIVO: a pré-carga de agora. Segue a audiência do seletor (como o
 * toque): quem está fora dela não recebe nem o id do áudio, que é o hash do
 * conteúdo e, com um pacote público de sons, diria qual é o som antes da hora.
 * Para quem está nela, idem: só vai o que já tocou para ela (`paraPreCarregar`).
 */
interface PreCargaAoVivo {
  midias: string[]
  alvo: AlvoDosSons
  /** Quem já recebeu: a reconciliação manda só a quem passou a ser da audiência. */
  recebedores: Set<string>
}

/** Efeitos curtos lembrados (a quem foram), para o Parar e o volume irem só a eles. */
const EFEITOS_AO_VIVO_LEMBRADOS = 32
/** Teto do `som.falhou` por conexão e janela: a rajada além dele é ignorada. */
const FALHAS_DE_SOM_POR_JANELA = 10
const JANELA_DAS_FALHAS_DE_SOM_MS = 10_000

/** O que os sons leem da ponte. `telasDaMesa` e `dispatch` moram no `createHostBridge`. */
export interface ContextoDosSonsAoVivo {
  deps: HostBridgeDeps
  lerSessao: () => HostSession | null
  world: () => HostWorld
  now: () => number
  telasDaMesa: () => TelasDaMesa
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
  /** A cutscene em vídeo se registra junto com os sons: fechar a sala tira os dois registros, nesta ordem. */
  soltarRegistroDaCutscene: () => void
}

/** Os vídeos das salas e dos objetos deste mapa. */
function videosDoMapa(map: MapData): Set<VideoDoYoutube> {
  return new Set([...map.regions, ...map.props, ...(map.aguas ?? [])].map((lugar) => videoDaFonte(lugar.som?.fonte)).filter((video) => video !== null))
}

export function criarSonsAoVivoNaPonte(ctx: ContextoDosSonsAoVivo) {
  const { deps, lerSessao, world, now, telasDaMesa, dispatch, reportError, soltarRegistroDaCutscene } = ctx
  /** SONS AO VIVO: os loops tocando, por instância. O loop é estado: quem entra, volta ou chega à cena recebe. */
  const loopsAoVivo = new Map<string, LoopAoVivo>()
  /** SONS AO VIVO: efeitos curtos recentes, por instância, e a quem foram (no máximo `EFEITOS_AO_VIVO_LEMBRADOS`). */
  const efeitosAoVivo = new Map<string, Set<string>>()
  /** SONS AO VIVO: por instância, as conexões que contaram (`som.falhou`) que o toque não soou, com o nome e o motivo (só do mestre). */
  const falhasDosSons = new Map<string, Map<string, FalhaNaMesa>>()
  /** SONS AO VIVO: a janela do teto de `som.falhou` de cada conexão. Sai ao cair. */
  const janelasDeFalhaDeSom = new Map<string, { inicio: number; contagem: number }>()

  /**
   * SONS AO VIVO: por conexão, os áudios que esta sala mandou a ELA (tocar ou
   * pré-carregar): o que a F5 pode servir por `/sons/<id>` a quem pedir. Sai ao cair.
   */
  const midiasLiberadas = new Map<string, Set<string>>()
  /** SONS AO VIVO: a pré-carga de agora; `null` = nenhuma (a F5 chama com a audiência do seletor). */
  let preCargaAoVivo: PreCargaAoVivo | null = null
  /** SONS AO VIVO: para que alvos cada áudio já tocou nesta sala: só esse é pré-carregado (27/12/2026). */
  const jaTocouPara = new Map<string, Set<string>>()
  /** Tira o registro desta ponte da aba Sons; `null` = não registrada (sala fechada ou Visão de jogador). */
  let tirarRegistroDosSons: (() => void) | null = null
  /**
   * SONS AO VIVO: a sala manda som. Cai ANTES de o `stop()` esperar o
   * `room.closed` sair: nessa espera a sessão ainda vive, e um loop mandado
   * ali chegaria depois do aviso de sala fechada, eterno no jogador.
   */
  let salaDosSonsAberta = false
  /**
   * A PAUSA DA CENA (a pílula "Da cena" em cima do mapa, `stores/pausaDosSonsDaMesa.ts`): pausada, tudo sai à mesa
   * com volume 0 (toque novo, quem chega ao loop, volume mudado); o volume pedido fica guardado no loop e no efeito.
   */
  let cenaPausada = usePausaDosSonsDaMesa.getState().cena
  const naMesa = (volume: number): number => (cenaPausada ? 0 : volume)
  /** O volume pedido de cada efeito curto lembrado: é o que volta quando a pausa sai. */
  const volumesDosEfeitos = new Map<string, number>()

  // ─── SONS AO VIVO (fatia F4; `docs/planos/sons-ao-vivo-2026-10-23.md`, seção 2) ───
  // Só mestre → jogador e TV. Toda mensagem passa pelo MESMO parser do jogador
  // antes de sair: o que ele recusaria não gasta socket. Nada do efeito além do
  // que soa (instância opaca, id do áudio, volume, loop) atravessa.

  /** Sem sala aberta para som (fechada, fechando, ou ainda abrindo): nada sai. */
  const somSemSala = (): boolean => lerSessao() === null || !salaDosSonsAberta

  const ouvintesDoAlvo = (alvo: AlvoDosSons): string[] => {
    const session = lerSessao()
    return session === null ? [] : destinatarios(alvo, session.listPlayers(world()), telasDaMesa())
  }

  const chaveDoAlvo = (alvo: AlvoDosSons): string =>
    alvo.tipo === 'escolhidos' ? `escolhidos:${[...alvo.playerIds].sort().join(',')}` : alvo.tipo === 'cena' ? `cena:${alvo.sceneId}` : alvo.tipo

  const lembrarQueTocou = (midias: readonly string[], alvo: AlvoDosSons) => {
    for (const midia of midias) jaTocouPara.set(midia, (jaTocouPara.get(midia) ?? new Set<string>()).add(chaveDoAlvo(alvo)))
  }

  /**
   * O que da pré-carga pode descer: só o que já tocou para esse alvo, ou para todos. Quem estava ali já o tem; serve a quem
   * chega depois. O favorito que nunca tocou chega com o toque.
   */
  const paraPreCarregar = (midias: readonly string[], alvo: AlvoDosSons): string[] =>
    midias.filter((midia) => jaTocouPara.get(midia)?.has('todos') === true || jaTocouPara.get(midia)?.has(chaveDoAlvo(alvo)) === true)

  /** Só a quem ainda está conectado: mandar a conexão que caiu viraria o toast de falha de envio. */
  const enviarSom = (clientIds: Iterable<string>, msg: SomHostMessage): number => {
    const conectados = new Set(ouvintesDoAlvo({ tipo: 'todos' }))
    const outbound = [...clientIds].filter((clientId) => conectados.has(clientId)).map((clientId) => ({ clientId, msg }))
    if (outbound.length > 0) void dispatch({ outbound })
    return outbound.length
  }

  /** Quem chega com o loop tocando entra no ponto de agora (o jogador dá a volta pela duração). */
  const deslocamentoDoLoop = (loop: LoopAoVivo): number => Math.min(SOM_DESLOCAMENTO_MAX_S, Math.max(0, Math.round(now() - loop.inicioEmMs)) / 1000)

  const esquecerSom = (instancia: string) => {
    loopsAoVivo.delete(instancia)
    efeitosAoVivo.delete(instancia)
    volumesDosEfeitos.delete(instancia)
    // Toque novo ou parado: o que se sabia do anterior sai também da linha do som.
    if (falhasDosSons.delete(instancia)) avisarFalhaDeSom()
  }

  const lembrarEfeitoCurto = (instancia: string, ouvintes: Set<string>, volume: number) => {
    efeitosAoVivo.set(instancia, ouvintes)
    volumesDosEfeitos.set(instancia, volume)
    for (const antigo of efeitosAoVivo.keys()) {
      if (efeitosAoVivo.size <= EFEITOS_AO_VIVO_LEMBRADOS) break
      efeitosAoVivo.delete(antigo)
      volumesDosEfeitos.delete(antigo)
      falhasDosSons.delete(antigo)
    }
  }

  /** A cópia do alvo: a lista de escolhidos de quem chamou pode mudar depois, o loop não. */
  const copiaDoAlvo = (alvo: AlvoDosSons): AlvoDosSons => (alvo.tipo === 'escolhidos' ? { tipo: 'escolhidos', playerIds: [...alvo.playerIds] } : { ...alvo })

  /** Anota, por conexão, os áudios que saíram para ela. */
  /** O que a sala serve por `/sons/<id>` para esta fonte: o arquivo. O YouTube não passa pelo servidor (cada aparelho abre o player dele). */
  const midiasDaFonte = (fonte: FonteDeSomNaRede): string[] => (fonte.tipo === 'arquivo' ? [fonte.midia] : [])

  const liberarMidias = (clientIds: Iterable<string>, midias: readonly string[]) => {
    for (const clientId of clientIds) {
      const liberadas = midiasLiberadas.get(clientId) ?? new Set<string>()
      for (const midia of midias) liberadas.add(midia)
      midiasLiberadas.set(clientId, liberadas)
    }
  }

  /** A conexão acabou (caiu, ou a aba velha foi trocada pela nova): o que era dela nos sons sai junto. */
  const esquecerConexaoDosSons = (clientId: string) => {
    janelasDeFalhaDeSom.delete(clientId)
    midiasLiberadas.delete(clientId)
    // O curto não passa pela reconciliação dos loops: sem isto, "Bia" ficava na linha do som depois de ela sair.
    if ([...falhasDosSons.values()].filter((falhas) => falhas.delete(clientId)).length > 0) avisarFalhaDeSom()
  }

  /**
   * O LOOP É ESTADO: quem passou a ser do alvo (entrou, voltou, chegou à cena;
   * a TV que passou a mostrar a cena) recebe `som.tocar` com o deslocamento, e
   * quem deixou de ser (saiu da cena) recebe `som.parar`. Chamada a cada evento
   * que pode mudar quem está onde; sem loop, não custa nada, e sem mudança não
   * manda nada. Efeito curto é evento: nunca é reenviado.
   */
  const reconciliarSons = () => {
    const session = lerSessao()
    const preCarga = preCargaAoVivo
    if (session === null || (loopsAoVivo.size === 0 && preCarga === null)) return
    const jogadores = session.listPlayers(world())
    const telas = telasDaMesa()
    const conectados = new Set(destinatarios({ tipo: 'todos' }, jogadores, telas))
    const outbound: { clientId: string; msg: SomHostMessage }[] = []
    let falhaPodada = false
    if (preCarga !== null) {
      // A pré-carga também é estado da audiência: quem passou a ser dela recebe; quem saiu fica com o que já tinha.
      const agora = new Set(destinatarios(preCarga.alvo, jogadores, telas))
      const midias = paraPreCarregar(preCarga.midias, preCarga.alvo)
      const novos = midias.length === 0 ? [] : [...agora].filter((clientId) => !preCarga.recebedores.has(clientId))
      const msg: SomHostMessage = { type: 'som.precarregar', midias }
      for (const clientId of novos) outbound.push({ clientId, msg })
      liberarMidias(novos, midias)
      preCarga.recebedores = agora
    }
    for (const [instancia, loop] of loopsAoVivo) {
      const agora = new Set(destinatarios(loop.alvo, jogadores, telas))
      const deslocamentoS = deslocamentoDoLoop(loop)
      for (const clientId of agora) {
        if (loop.ouvintes.has(clientId)) continue
        outbound.push({ clientId, msg: { type: 'som.tocar', instancia, fonte: loop.fonte, volume: naMesa(loop.volume), loop: true, ...(loop.parte === undefined ? {} : { parte: loop.parte }), deslocamentoS } })
        liberarMidias([clientId], midiasDaFonte(loop.fonte))
        lembrarQueTocou(midiasDaFonte(loop.fonte), loop.alvo)
      }
      const falhas = falhasDosSons.get(instancia)
      for (const clientId of loop.ouvintes) {
        if (agora.has(clientId)) continue
        // O "não tocou para N" conta quem ouve o loop AGORA: quem caiu (a conexão nova conta de novo, se falhar) ou saiu da cena sai.
        if (falhas?.delete(clientId) === true) falhaPodada = true
        if (conectados.has(clientId)) outbound.push({ clientId, msg: { type: 'som.parar', instancia } })
      }
      loop.ouvintes = agora
    }
    if (outbound.length > 0) void dispatch({ outbound })
    if (falhaPodada) avisarFalhaDeSom()
  }

  const tocarSomAoVivo = (pedido: PedidoDeSomAoVivo, alvo: AlvoDosSons): ResultadoDoSomNaRede => {
    if (somSemSala()) return { ok: false, motivo: 'sem-sala' }
    const msg = parseSomHostMessage({ type: 'som.tocar', instancia: pedido.instancia, fonte: pedido.fonte, volume: pedido.volume, loop: pedido.loop, parte: pedido.parte })
    if (msg === null || msg.type !== 'som.tocar') return { ok: false, motivo: 'pedido-invalido' }
    const { instancia } = msg
    const loopAntigo = loopsAoVivo.get(instancia)
    // Trocar um loop que já toca não é loop a mais; o motor do jogador recusaria o 4º do mesmo jeito.
    if (msg.loop && loopAntigo === undefined && loopsAoVivo.size >= MAX_LOOPS) return { ok: false, motivo: 'limite-de-loops' }
    const ouvintes = ouvintesDoAlvo(alvo)
    const conectados = new Set(ouvintesDoAlvo({ tipo: 'todos' }))
    // A mesma instância tocando antes é trocada (como no motor): quem a ouvia e não está no alvo novo para.
    const antes = loopAntigo?.ouvintes ?? efeitosAoVivo.get(instancia) ?? new Set<string>()
    const parar: SomHostMessage = { type: 'som.parar', instancia }
    const outbound: { clientId: string; msg: SomHostMessage }[] = [...antes]
      .filter((clientId) => !ouvintes.includes(clientId) && conectados.has(clientId))
      .map((clientId) => ({ clientId, msg: parar }))
    const naMesaAgora: SomHostMessage = { ...msg, volume: naMesa(msg.volume) }
    outbound.push(...ouvintes.map((clientId) => ({ clientId, msg: naMesaAgora })))
    esquecerSom(instancia)
    if (msg.loop) loopsAoVivo.set(instancia, { fonte: msg.fonte, volume: msg.volume, parte: msg.parte, alvo: copiaDoAlvo(alvo), inicioEmMs: now(), ouvintes: new Set(ouvintes) })
    else lembrarEfeitoCurto(instancia, new Set(ouvintes), msg.volume)
    liberarMidias(ouvintes, midiasDaFonte(msg.fonte))
    // Tocado sem ninguém ali, ninguém ouviu: na pré-carga, quem entrasse baixaria o que ainda não soou.
    if (ouvintes.length > 0) lembrarQueTocou(midiasDaFonte(msg.fonte), alvo)
    if (outbound.length > 0) void dispatch({ outbound })
    return { ok: true, enviados: ouvintes.length }
  }

  const pararSomAoVivo = (instancia: string, fadeMs?: number): number => {
    if (somSemSala()) return 0
    const msg = parseSomHostMessage(fadeMs === undefined ? { type: 'som.parar', instancia } : { type: 'som.parar', instancia, fadeMs })
    if (msg === null) return 0
    const ouvintes = loopsAoVivo.get(instancia)?.ouvintes ?? efeitosAoVivo.get(instancia)
    esquecerSom(instancia)
    return ouvintes === undefined ? 0 : enviarSom(ouvintes, msg)
  }

  const pararTodosOsSons = (): number => {
    if (somSemSala()) return 0
    loopsAoVivo.clear()
    efeitosAoVivo.clear()
    volumesDosEfeitos.clear()
    if (falhasDosSons.size > 0) {
      falhasDosSons.clear()
      avisarFalhaDeSom()
    }
    // A todos os conectados, mesmo quem nunca recebeu: é o botão de pânico, e Parar tudo no jogador sem som não faz nada.
    return enviarSom(ouvintesDoAlvo({ tipo: 'todos' }), { type: 'som.pararTudo' })
  }

  const volumeDoSom = (instancia: string, volume: number): number => {
    if (somSemSala()) return 0
    const msg = parseSomHostMessage({ type: 'som.volume', instancia, volume })
    if (msg === null || msg.type !== 'som.volume') return 0
    const loop = loopsAoVivo.get(instancia)
    // Quem chegar depois ao loop recebe o volume novo no `som.tocar`.
    if (loop !== undefined) loop.volume = msg.volume
    if (volumesDosEfeitos.has(instancia)) volumesDosEfeitos.set(instancia, msg.volume)
    const ouvintes = loop?.ouvintes ?? efeitosAoVivo.get(instancia)
    // Com a cena pausada, o volume novo fica guardado e só sai quando ela voltar.
    if (cenaPausada) return 0
    return ouvintes === undefined ? 0 : enviarSom(ouvintes, msg)
  }

  /** A pílula "Da cena": pausa (todos os toques vivos a 0) e volta (cada um ao volume que pediu por último). */
  const pausarCena = (pausada: boolean) => {
    if (pausada === cenaPausada) return
    cenaPausada = pausada
    if (somSemSala()) return
    for (const [instancia, loop] of loopsAoVivo) enviarSom(loop.ouvintes, { type: 'som.volume', instancia, volume: naMesa(loop.volume) })
    for (const [instancia, ouvintes] of efeitosAoVivo) enviarSom(ouvintes, { type: 'som.volume', instancia, volume: naMesa(volumesDosEfeitos.get(instancia) ?? 0) })
  }
  usePausaDosSonsDaMesa.subscribe((agora) => pausarCena(agora.cena))

  /** Só à audiência (o seletor), e só o que já tocou para ela; a pré-carga nova troca a anterior, e quem passar a ser dela recebe na reconciliação. */
  const precarregarSonsAoVivo = (midias: readonly string[], alvo: AlvoDosSons = { tipo: 'todos' }): number => {
    if (somSemSala()) return 0
    const msg = parseSomHostMessage({ type: 'som.precarregar', midias: [...midias] })
    if (msg === null || msg.type !== 'som.precarregar') return 0
    const destinos = ouvintesDoAlvo(alvo)
    preCargaAoVivo = { midias: msg.midias, alvo: copiaDoAlvo(alvo), recebedores: new Set(destinos) }
    const jaTocadas = paraPreCarregar(msg.midias, alvo)
    if (jaTocadas.length === 0) return 0
    liberarMidias(destinos, jaTocadas)
    return enviarSom(destinos, { ...msg, midias: jaTocadas })
  }

  /** Sem `clientId`: a união (o que a sala liberou a alguém); a F5 confere por conexão. */
  const midiasDeSomLiberadas = (clientId?: string): string[] => {
    if (clientId !== undefined) return [...(midiasLiberadas.get(clientId) ?? [])]
    const todas = new Set<string>()
    for (const liberadas of midiasLiberadas.values()) for (const midia of liberadas) todas.add(midia)
    return [...todas]
  }

  /** `true` enquanto a conexão não passou do teto de `som.falhou` da janela de agora. */
  const dentroDoTetoDeFalhas = (clientId: string): boolean => {
    const agora = now()
    const janela = janelasDeFalhaDeSom.get(clientId)
    if (janela === undefined || agora - janela.inicio >= JANELA_DAS_FALHAS_DE_SOM_MS) {
      janelasDeFalhaDeSom.set(clientId, { inicio: agora, contagem: 1 })
      return true
    }
    if (janela.contagem >= FALHAS_DE_SOM_POR_JANELA) return false
    janela.contagem += 1
    return true
  }

  /**
   * O vídeo do YouTube de uma sala ou de um objeto não tocou na tela de um jogador: o mestre lê o motivo num aviso e na
   * ficha do som. Só vale o vídeo que está em algum mapa da mesa (quem inventa um não conta). Um aviso por vídeo e
   * jogador: a tela dele tenta de novo de tempos em tempos.
   */
  const receberFalhaDoLugar = (clientId: string, video: VideoDoYoutube, motivo: SomFalhouMessage['motivo']) => {
    const session = lerSessao()
    if (session === null) return
    const mundo = world()
    const fonte = refDoYoutube(video)
    const lugar = [mundo.open, ...mundo.background].flatMap(({ map }) => [...map.regions, ...map.props, ...(map.aguas ?? [])]).find((l) => l.som?.fonte === fonte)
    if (lugar === undefined || !dentroDoTetoDeFalhas(clientId)) return
    const jogador = session.listPlayers(mundo).find((p) => p.clientId === clientId)
    const falha = { motivo, quem: jogador?.name ?? APARELHO_DA_MESA }
    if (anotarFalhaDoVideo(video, falha, jogador?.playerId ?? clientId)) (deps.toasts ?? PILHA_DO_EDITOR).push('info', `${lugar.som?.nome ?? 'Som do YouTube'}. ${fraseDaFalhaDoVideo(falha)}`)
  }

  /** `som.tocou`: o que tinha falhado naquela tela tocou. Se falhar de novo, é novidade outra vez. */
  const receberSomQueTocou = (clientId: string, { instancia }: SomTocouMessage) => {
    const video = videoDaInstanciaDoLugar(instancia)
    if (video === null) {
      // Da aba Sons: o loop que esperava um clique na tela dela e começou, ou o curto que já passou, com ela agora ouvindo.
      if (falhasDosSons.get(instancia)?.delete(clientId) === true) avisarFalhaDeSom()
      return
    }
    const jogador = lerSessao()?.listPlayers(world()).find((p) => p.clientId === clientId)
    esquecerFalhaDoVideo(video, jogador?.playerId ?? clientId)
  }

  // O mestre trocou o som de uma sala ou de um objeto: o vídeo que saiu do mapa pode voltar, e a falha dele é novidade.
  useMapStore.subscribe(({ map: agora }, { map: antes }) => {
    if (agora.id !== antes.id || (agora.regions === antes.regions && agora.props === antes.props) || !haFalhaDeVideo()) return
    const ficaram = videosDoMapa(agora)
    for (const video of videosDoMapa(antes)) if (!ficaram.has(video)) esquecerFalhasDoVideo(video)
  })

  /**
   * `som.falhou`: só conta para um toque que foi mesmo para esta conexão (quem
   * inventa instância ou não recebeu não conta), uma vez por conexão e dentro
   * do teto da janela. Não vira mensagem para ninguém: só a linha do som do mestre.
   * O `som.tocou`, que desfaz a falha, entra pela mesma porta.
   */
  const receberFalhaDeSom = (clientId: string, falha: SomFalhouMessage | SomTocouMessage) => {
    if (falha.type === 'som.tocou') {
      receberSomQueTocou(clientId, falha)
      return
    }
    const video = videoDaInstanciaDoLugar(falha.instancia)
    if (video !== null) {
      receberFalhaDoLugar(clientId, video, falha.motivo)
      return
    }
    const ouvintes = loopsAoVivo.get(falha.instancia)?.ouvintes ?? efeitosAoVivo.get(falha.instancia)
    if (ouvintes === undefined || !ouvintes.has(clientId) || !dentroDoTetoDeFalhas(clientId)) return
    const contaram = falhasDosSons.get(falha.instancia) ?? new Map<string, FalhaNaMesa>()
    if (contaram.has(clientId)) return
    const jogador = lerSessao()?.listPlayers(world()).find((p) => p.clientId === clientId)
    contaram.set(clientId, { quem: jogador?.name ?? APARELHO_DA_MESA, motivo: falha.motivo })
    falhasDosSons.set(falha.instancia, contaram)
    avisarFalhaDeSom()
  }

  const redeDosSonsDestaPonte: RedeDosSons = {
    tocarSomAoVivo,
    pararSomAoVivo,
    pararTodosOsSons,
    volumeDoSom,
    precarregarSonsAoVivo,
    falhasDoSom: (instancia) => [...(falhasDosSons.get(instancia)?.values() ?? [])],
    esquecerFalhasDoSom: (instancia) => {
      if (falhasDosSons.delete(instancia)) avisarFalhaDeSom()
    },
    midiasDeSomLiberadas,
    // F5: o servidor da sala só serve áudio de dentro desta pasta. Sem sala não há a quem contar (a próxima recebe ao registrar).
    mudarPastaDosSons: (pasta) => {
      if (!salaDosSonsAberta) return
      deps.invoke('net_sons_aventura', { pasta }).catch((error: unknown) => reportError('Os sons não vão tocar na mesa', error))
    },
  }

  const limparSons = () => {
    salaDosSonsAberta = false
    tirarRegistroDosSons?.()
    tirarRegistroDosSons = null
    soltarRegistroDaCutscene()
    loopsAoVivo.clear()
    efeitosAoVivo.clear()
    volumesDosEfeitos.clear()
    falhasDosSons.clear()
    esquecerFalhasDosJogadores()
    janelasDeFalhaDeSom.clear()
    midiasLiberadas.clear()
    jaTocouPara.clear()
    preCargaAoVivo = null
  }

  /** A sala abriu: a aba Sons passa a mandar som por ela (a Visão de jogador fica de fora). */
  const abrirSalaDosSons = () => {
    salaDosSonsAberta = true
    if (deps.redeDosSons !== false) tirarRegistroDosSons = registrarRedeDosSons(redeDosSonsDestaPonte)
  }

  return { esquecerConexaoDosSons, reconciliarSons, receberFalhaDeSom, redeDosSonsDestaPonte, limparSons, abrirSalaDosSons }
}
