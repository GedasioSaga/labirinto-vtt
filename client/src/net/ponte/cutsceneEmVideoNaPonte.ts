/**
 * CUTSCENE EM VÍDEO na ponte do mestre (14/11/2026; `net/redeDaCutscene.ts`, `transicoes/largada.ts`):
 * a exibição aberta (uma por vez), o `preparar` a cada tela, a largada sem prazo, o andamento que
 * cada tela conta e o painel do mestre (`cutscenesStore`). Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import { CUTSCENE_SEM_TITULO } from '../protocolo/cutsceneEBatalha'
import { lerCutsceneVideoPreparar, type CutsceneVideoDoJogador, type CutsceneVideoPararMessage, type CutsceneVideoTocarMessage } from '../protocol'
import { combinarLargadaSemPrazo, type CombinadoSemPrazo } from '../../transicoes/largada'
import type { CutsceneParaTocar, LugarDaCutscene, RedeDaCutscene, ResultadoDoTocar } from '../redeDaCutscene'
import { useCutscenesStore, type TelaDaExibicao } from '../../stores/cutscenesStore'
import { destinatarios, type TelasDaMesa } from '../audienciaDosSons'
import { entrouNaSala } from './leitoresDaPonte'

/** O que a exibição lê da ponte. `telasDaMesa` e `dispatch` moram no `createHostBridge`. */
export interface ContextoDaCutsceneEmVideo {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  telasDaMesa: () => TelasDaMesa
  dispatch: (result: HostResult) => Promise<void>
  toastSink: ToastSink
  /** MODO TREINO: a ponte da Visão de jogador escreve a exibição à parte e não marca a cutscene como exibida. */
  lugarDaCutscene: LugarDaCutscene
}

/** Uma exibição, com as telas que a recebem. */
interface Exibicao {
  numero: number
  cutscene: CutsceneParaTocar
  combinado: CombinadoSemPrazo
  largou: boolean
  /** Alguma tela chegou ao fim: a exibição conta como feita (e a Galeria pode receber o vídeo). */
  alguemTerminou: boolean
  /** O mestre já ouviu, nesta exibição, que o vídeo não tocou numa tela (um aviso por exibição). */
  avisouFalha: boolean
  /** Quem já viu até o fim (`quemVe`): caiu e voltou, não assiste tudo outra vez (o vídeo não tem botão de pular). */
  jaViram: Set<string>
  telas: Map<string, TelaDaExibicao>
}

export function criarCutsceneEmVideoNaPonte(ctx: ContextoDaCutsceneEmVideo) {
  const { lerSessao, world, telasDaMesa, dispatch, toastSink, lugarDaCutscene } = ctx
  /** CUTSCENE EM VÍDEO: a exibição aberta (uma por vez). */
  let exibicaoDeVideo: Exibicao | null = null
  /**
   * A última que fechou sem o mestre parar: ninguém mais na sala a via, mas quem caiu no meio segue com o vídeo na tela.
   * A volta dela reabre a exibição. Sem isto, a queda da única que assistia (ou o túnel que pisca para todos) cortaria o
   * filme, e o "Parar" não teria a quem alcançar.
   */
  let fechadaSemParar: Exibicao | null = null
  let proximaExibicao = 1

  // ─── CUTSCENE EM VÍDEO (14/11/2026; `net/redeDaCutscene.ts`, `transicoes/largada.ts`) ───
  // Todas as telas da sala (jogadores e TV) baixam o vídeo inteiro de `/media/<id>`; ele só toca
  // quando a última avisou "pronta" (sem prazo) ou o mestre largou. Quem entra com o vídeo já
  // tocando assiste do início; quem entra durante a espera passa a ser esperado também.

  /** A tela de quem está na exibição: o nome que o painel do mestre mostra. */
  const nomeDaTelaDoVideo = (clientId: string): string => {
    const room = lerSessao()
    if (room === null) return 'Jogador'
    if (room.isTable(clientId)) return 'Tela da mesa'
    return room.listPlayers(world()).find((p) => p.clientId === clientId)?.name ?? 'Jogador'
  }

  /** A mesma pessoa em qualquer conexão (o jogador); a TV só tem a conexão. */
  const quemVe = (clientId: string): string => lerSessao()?.listPlayers(world()).find((p) => p.clientId === clientId)?.playerId ?? clientId

  /** Quem está na sala agora para ver o vídeo: todo jogador conectado e as telas da mesa. */
  const publicoDoVideo = (): string[] => {
    const session = lerSessao()
    return session === null ? [] : destinatarios({ tipo: 'todos' }, session.listPlayers(world()), telasDaMesa())
  }

  /** O painel do mestre lê a exibição pela loja (`cutscenesStore`). */
  const publicarExibicaoDeVideo = () => {
    const atual = exibicaoDeVideo
    if (atual === null) {
      useCutscenesStore.getState().definirExibicao(null, lugarDaCutscene)
      return
    }
    useCutscenesStore.getState().definirExibicao(
      {
        numero: atual.numero,
        cutsceneId: atual.cutscene.cutsceneId,
        titulo: atual.cutscene.titulo,
        fase: atual.largou ? 'tocando' : 'esperando',
        telas: [...atual.telas.values()].map((tela) => ({ ...tela })),
      },
      lugarDaCutscene,
    )
  }

  /** Manda o `preparar` a quem ainda não o recebeu nesta exibição (o novo da sala). */
  const prepararNoVideo = (clientIds: readonly string[]) => {
    const atual = exibicaoDeVideo
    if (atual === null || clientIds.length === 0) return
    const msg = lerCutsceneVideoPreparar({
      type: 'cutscene.video.preparar',
      exibicao: atual.numero,
      video: atual.cutscene.video,
      titulo: CUTSCENE_SEM_TITULO,
      ...(atual.largou ? { jaLargou: true } : {}),
    })
    if (msg === null) return
    for (const clientId of clientIds) {
      atual.telas.set(clientId, { clientId, nome: nomeDaTelaDoVideo(clientId), pct: 0, pronta: false, falhou: false, terminou: false })
      // Na espera, o novo também é esperado; depois da largada, ele assiste do início quando baixar.
      if (!atual.largou) atual.combinado.incluir(clientId)
    }
    void dispatch({ outbound: clientIds.map((clientId) => ({ clientId, msg })) })
  }

  /**
   * Acabou para todo mundo (todas as telas terminaram, falharam ou saíram): a exibição fecha. A tela cujo vídeo
   * não tocou (`falhou`) já soltou a tela do jogador e nunca vai mandar `fim`: contá-la deixava a exibição aberta
   * e o próximo "Tocar" respondia "já há uma cutscene" até o "Parar para todos".
   */
  const fecharExibicaoSeAcabou = () => {
    const atual = exibicaoDeVideo
    if (atual === null || !atual.largou) return
    const vivas = [...atual.telas.values()].filter((tela) => !tela.terminou && !tela.falhou)
    if (vivas.length > 0) return
    encerrarExibicaoDeVideo()
    fechadaSemParar = atual
  }

  /**
   * Fecha a exibição sem mandar nada (a sala fechou, ou todos terminaram). A que chegou ao fim numa tela conta como
   * exibida; a do teste (Visão de jogador) nunca: testar não marca "já tocou" nem manda à Galeria.
   */
  const encerrarExibicaoDeVideo = () => {
    fechadaSemParar = null
    const atual = exibicaoDeVideo
    if (atual === null) return
    exibicaoDeVideo = null
    atual.combinado.cancelar()
    publicarExibicaoDeVideo()
    if (atual.alguemTerminou && lugarDaCutscene === 'sala') useCutscenesStore.getState().marcarExibida(atual.cutscene.cutsceneId)
  }

  const abrirExibicaoDeVideo = (cutscene: CutsceneParaTocar): ResultadoDoTocar => {
    const room = lerSessao()
    if (room === null) return 'sem-jogador'
    if (exibicaoDeVideo !== null) return 'ja-tocando'
    if (lerCutsceneVideoPreparar({ type: 'cutscene.video.preparar', exibicao: 1, video: cutscene.video, titulo: cutscene.titulo }) === null) return 'invalida'
    const publico = publicoDoVideo()
    if (publico.length === 0) return 'sem-jogador'
    const numero = proximaExibicao++
    const combinado = combinarLargadaSemPrazo({
      telas: publico,
      aoLargar: () => {
        const atual = exibicaoDeVideo
        // A sessão de AGORA (a largada sai depois do convite): sala fechada no meio, nada sai.
        const session = lerSessao()
        if (atual === null || atual.numero !== numero || session === null) return
        atual.largou = true
        const ordem: CutsceneVideoTocarMessage = { type: 'cutscene.video.tocar', exibicao: numero }
        const naSala = [...atual.telas.keys()].filter((clientId) => session !== null && entrouNaSala(session, clientId))
        if (naSala.length > 0) void dispatch({ outbound: naSala.map((clientId) => ({ clientId, msg: ordem })) })
        publicarExibicaoDeVideo()
      },
    })
    fechadaSemParar = null
    exibicaoDeVideo = { numero, cutscene, combinado, largou: false, alguemTerminou: false, avisouFalha: false, jaViram: new Set(), telas: new Map() }
    prepararNoVideo(publico)
    publicarExibicaoDeVideo()
    return 'ok'
  }

  const pararExibicaoDeVideo = () => {
    fechadaSemParar = null
    const atual = exibicaoDeVideo
    if (atual === null) return
    const ordem: CutsceneVideoPararMessage = { type: 'cutscene.video.parar', exibicao: atual.numero }
    const conectados = new Set(publicoDoVideo())
    const outbound = [...atual.telas.keys()].filter((clientId) => conectados.has(clientId)).map((clientId) => ({ clientId, msg: ordem }))
    if (outbound.length > 0) void dispatch({ outbound })
    encerrarExibicaoDeVideo()
  }

  /** Voltou de uma queda com o vídeo na tela, e a exibição tinha fechado por falta de quem a visse: ela reabre, com esta tela. */
  const reabrirPara = (clientId: string, msg: CutsceneVideoDoJogador): boolean => {
    if (exibicaoDeVideo !== null || fechadaSemParar?.numero !== msg.exibicao) return false
    if (msg.type !== 'cutscene.video.progresso' || msg.falhou === true) return false
    exibicaoDeVideo = fechadaSemParar
    fechadaSemParar = null
    prepararNoVideo([clientId])
    publicarExibicaoDeVideo()
    return true
  }

  /** O que a tela conta do vídeo: andamento, pronta, fim. Só da exibição em curso e de quem está nela. */
  const receberDoVideo = (clientId: string, msg: CutsceneVideoDoJogador) => {
    if (reabrirPara(clientId, msg)) return
    const atual = exibicaoDeVideo
    if (atual === null || msg.exibicao !== atual.numero) {
      // Quem caiu e voltou conta o andamento da exibição que ainda tem na tela. O mestre a parou com a tela fora, e o
      // "parar" não a alcançou: sem esta resposta, o vídeo cobriria o mapa até o fim, sem botão de sair.
      if (msg.type === 'cutscene.video.progresso') {
        const ordem: CutsceneVideoPararMessage = { type: 'cutscene.video.parar', exibicao: msg.exibicao }
        void dispatch({ outbound: [{ clientId, msg: ordem }] })
      }
      return
    }
    const tela = atual.telas.get(clientId)
    if (tela === undefined) return
    if (msg.type === 'cutscene.video.progresso') {
      tela.pct = msg.pct
      const falhouAgora = msg.falhou === true && !tela.falhou
      tela.falhou = msg.falhou === true
      // VÍDEO QUE NÃO TOCOU (o download caiu, ou o navegador dele não abre o formato): a tela acabou para esta
      // exibição. Antes da largada, ninguém espera por ela; depois, `fecharExibicaoSeAcabou` não a conta.
      // `alguemTerminou` não muda: o vídeo que só falhou não marca "já tocou" nem vai à Galeria.
      if (falhouAgora) {
        if (!atual.largou) atual.combinado.saiu(clientId)
        if (!atual.avisouFalha) {
          atual.avisouFalha = true
          toastSink.push(
            'error',
            `O vídeo "${atual.cutscene.titulo}" não tocou na tela de ${tela.nome}. Se for vídeo de celular (H.265/HEVC), converta para H.264/MP4.`,
          )
        }
      }
    } else if (msg.type === 'cutscene.video.pronta') {
      tela.pct = 100
      tela.pronta = true
      tela.falhou = false
      atual.combinado.pronta(clientId)
    } else {
      tela.terminou = true
      atual.alguemTerminou = true
      atual.jaViram.add(quemVe(clientId))
    }
    publicarExibicaoDeVideo()
    fecharExibicaoSeAcabou()
  }

  /** A conexão acabou: ninguém espera por ela, e ela sai do painel. */
  const tirarDaExibicaoDeVideo = (clientId: string) => {
    const atual = exibicaoDeVideo
    if (atual === null || !atual.telas.delete(clientId)) return
    atual.combinado.saiu(clientId)
    publicarExibicaoDeVideo()
    fecharExibicaoSeAcabou()
  }

  /** Quem entrou na sala (jogador ou TV) com uma exibição aberta recebe o vídeo. */
  const reconciliarCutsceneDeVideo = () => {
    const atual = exibicaoDeVideo
    if (atual === null) return
    prepararNoVideo(publicoDoVideo().filter((clientId) => !atual.telas.has(clientId) && !atual.jaViram.has(quemVe(clientId))))
  }

  const redeDaCutsceneDestaPonte: RedeDaCutscene = {
    tocar: abrirExibicaoDeVideo,
    tocarAgora: () => exibicaoDeVideo?.combinado.largarJa(),
    parar: pararExibicaoDeVideo,
  }

  return { receberDoVideo, tirarDaExibicaoDeVideo, encerrarExibicaoDeVideo, reconciliarCutsceneDeVideo, redeDaCutsceneDestaPonte }
}
