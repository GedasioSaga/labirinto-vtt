/**
 * A abertura da batalha nas telas da sala: quem é TV (`telasDaMesa`), o aviso
 * `batalha.iniciada` (`anunciarBatalha`), a largada combinada (espera as telas
 * avisarem `cutscene.pronta` e manda `cutscene.tocar` a todas de uma vez) e o
 * aquecimento pela intenção (`cutscene.aquecer` a quem ainda não tem a abertura
 * marcada). As largadas no ar e quem já foi avisado moram aqui.
 * Saiu do `createHostBridge` (Fase 3).
 */
import { aberturaPretendida } from '../../transicoes/intencao'
import { BATIDA_DE_CARREGANDO_MS, combinarLargada, type Combinado } from '../../transicoes/largada'
import { destinatarios, type TelasDaMesa } from '../audienciaDosSons'
import { tableSceneKey, type HostResult, type HostSession, type HostWorld } from '../hostSession'
import { lerBatalhaIniciada, lerCutsceneAquecer, type CutsceneTocarMessage } from '../protocol'
import { entrouNaSala } from './leitoresDaPonte'
import type { HostBridge } from './tiposDaPonte'

/**
 * O que a largada lê da ponte. A sessão (`let` do `createHostBridge`) entra
 * como `lerSessao`; o vídeo da cutscene nasce depois e entra por uma seta.
 */
export interface ContextoDaLargada {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  lastHeard: Map<string, number>
  awayClients: Set<string>
  dispatch: (result: HostResult) => Promise<void>
  tirarDaExibicaoDeVideo: (clientId: string) => void
  encerrarExibicaoDeVideo: () => void
}

export function criarLargadaNaPonte(ctx: ContextoDaLargada) {
  const { lerSessao, world, lastHeard, awayClients, dispatch, tirarDaExibicaoDeVideo, encerrarExibicaoDeVideo } = ctx
  /** LARGADA COMBINADA: as aberturas de batalha esperando as telas ficarem prontas, por número do preparo. */
  const largadasEmCurso = new Map<number, Combinado>()
  let proximoPreparo = 1
  /**
   * AQUECER PELA INTENÇÃO: a abertura que esta sala tocou por último (quem chega depois a aquece
   * para a próxima batalha), a que já foi avisada e a quem. Trocou a abertura, todos são avisados de novo.
   */
  let ultimaAberturaAnunciada: string | null = null
  let aberturaAvisada: string | null = null
  const avisadosDaAbertura = new Set<string>()

  /** As telas da mesa na sala: a sessão diz quem é TV (`isTable`), a ponte sabe quem está conectado. */
  const telasDaMesa = (): TelasDaMesa => {
    const room = lerSessao()
    if (room === null) return { clientIds: [], cena: null }
    // Como no recorte da TV (`tableView`): a escolha que já não está no mundo deixa a tela esperando, sem som de cena.
    const escolha = room.tableScene()
    const mundo = world()
    const naMesa = escolha !== null && [mundo.open, ...mundo.background].some((cena) => tableSceneKey(cena) === escolha)
    return { clientIds: [...lastHeard.keys()].filter((clientId) => room.isTable(clientId)), cena: naMesa ? escolha : null }
  }

  /** LARGADA COMBINADA: a conexão acabou, e ninguém espera por quem saiu. */
  const tirarDasLargadas = (clientId: string) => {
    for (const combinado of [...largadasEmCurso.values()]) combinado.saiu(clientId)
    avisadosDaAbertura.delete(clientId)
    tirarDaExibicaoDeVideo(clientId)
  }

  /**
   * AQUECER PELA INTENÇÃO (`transicoes/intencao.ts`): manda `cutscene.aquecer` com a abertura que
   * o mestre marcou (ou, sem marca, a última que esta sala tocou) a quem ainda não a recebeu:
   * todos, quando a abertura muda; depois, só quem entra. Chamada a cada evento que pode mudar
   * quem está na sala; sem abertura a aquecer, ou sem ninguém novo, não manda nada.
   */
  const reconciliarAquecimento = () => {
    const room = lerSessao()
    const abertura = aberturaPretendida() ?? ultimaAberturaAnunciada
    if (room === null || abertura === null) return
    const msg = lerCutsceneAquecer({ type: 'cutscene.aquecer', abertura })
    if (msg === null) return
    if (abertura !== aberturaAvisada) {
      aberturaAvisada = abertura
      avisadosDaAbertura.clear()
    }
    const novos = destinatarios({ tipo: 'todos' }, room.listPlayers(world()), telasDaMesa()).filter((clientId) => !avisadosDaAbertura.has(clientId))
    if (novos.length === 0) return
    for (const clientId of novos) avisadosDaAbertura.add(clientId)
    void dispatch({ outbound: novos.map((clientId) => ({ clientId, msg })) })
  }

  /**
   * LARGADA COMBINADA (`transicoes/largada.ts`): espera as telas avisarem
   * `cutscene.pronta` e manda `cutscene.tocar` a todas de uma vez, na última
   * resposta ou no prazo. Aba de lado não desenha (o navegador segura os
   * quadros dela): não se espera por ela, mas a ordem vai, e ela entra no
   * ponto certo quando o jogador voltar.
   */
  const abrirLargadaDaAbertura = (preparo: number, clientIds: readonly string[]) => {
    let largou = false
    const combinado = combinarLargada({
      telas: clientIds.filter((clientId) => !awayClients.has(clientId)),
      aoLargar: () => {
        largou = true
        largadasEmCurso.delete(preparo)
        const room = lerSessao()
        if (room === null) return
        const ordem: CutsceneTocarMessage = { type: 'cutscene.tocar', preparo }
        const naSala = clientIds.filter((clientId) => entrouNaSala(room, clientId))
        if (naSala.length > 0) void dispatch({ outbound: naSala.map((clientId) => ({ clientId, msg: ordem })) })
      },
    })
    // Sem tela a esperar, a largada já saiu ali em cima: nada a guardar.
    if (!largou) largadasEmCurso.set(preparo, combinado)
  }

  /** A sala fechou: quem esperava uma largada (a tela do mestre) segue sozinho. */
  const cancelarLargadas = () => {
    for (const combinado of [...largadasEmCurso.values()]) combinado.cancelar()
    largadasEmCurso.clear()
    // CUTSCENE EM VÍDEO: o `room.closed` já tira o vídeo da tela do jogador; aqui só a conta some.
    encerrarExibicaoDeVideo()
  }

  const metodosDaLargada: Pick<HostBridge, 'anunciarBatalha'> = {
    anunciarBatalha({ sceneKey, transicao, texto }) {
      const room = lerSessao()
      if (room === null) return
      // LARGADA COMBINADA: com animação a tocar, o aviso leva o número do preparo e a ordem de tocar sai depois.
      const preparo = transicao === undefined ? undefined : proximoPreparo++
      // E pede a batida `cutscene.carregando`: a tela viva que ainda carrega segura a largada até o teto maior.
      const msg = lerBatalhaIniciada({ type: 'batalha.iniciada', transicao, texto, preparo, batidaMs: BATIDA_DE_CARREGANDO_MS })
      if (msg === null) return
      // Jogador da cena aberta de mapa solto não tem `sceneId`: a chave dele é a do mapa aberto.
      const aberta = tableSceneKey(world().open)
      const naCena = room
        .listPlayers(world())
        .filter((p) => p.connected && p.clientId !== null && p.status === 'playing' && (p.sceneId ?? aberta) === sceneKey)
        .flatMap((p) => (p.clientId === null ? [] : [p.clientId]))
      const telas = telasDaMesa()
      const clientIds = telas.cena === sceneKey ? [...naCena, ...telas.clientIds] : naCena
      // AQUECER PELA INTENÇÃO: quem entrar depois aquece esta abertura para a próxima batalha.
      // Quem a recebe agora para tocar já a carrega: não precisa do recado.
      if (msg.transicao !== undefined) {
        if (msg.transicao !== aberturaAvisada) avisadosDaAbertura.clear()
        ultimaAberturaAnunciada = msg.transicao
        aberturaAvisada = msg.transicao
        for (const clientId of clientIds) avisadosDaAbertura.add(clientId)
      }
      if (clientIds.length === 0) return
      void dispatch({ outbound: clientIds.map((clientId) => ({ clientId, msg })) })
      if (msg.preparo !== undefined) abrirLargadaDaAbertura(msg.preparo, clientIds)
    },
  }

  return { largadasEmCurso, telasDaMesa, tirarDasLargadas, reconciliarAquecimento, cancelarLargadas, metodosDaLargada }
}
