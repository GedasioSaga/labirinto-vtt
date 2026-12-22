/** A cutscene em vídeo desta tela (preparar, baixar, soltar) e os loops de som vivos guardados para quem assinar `ouvirSons` depois. Saiu da closure de `createPlayerConnection`. */
import type { CutsceneVideoNoJogador } from './partesDoEstado'
import { type CutsceneVideoPrepararMessage, type SomHostMessage, type SomTocarMessage, SOM_DESLOCAMENTO_MAX_S } from '../../net/protocol'
import { baixarVideoDaCutscene } from '../baixarVideoDaCutscene'
import { URL_DA_MIDIA_NA_SALA } from '../../lib/midia'
import { MAX_LOOPS } from '../../lib/sons/aoVivo/motor'
import type { PlayerState } from './estado'
import type { PlayerConnectionOptions } from './opcoes'
import type { criarEnvios } from './envios'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarVideoESonsVivos usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoVideoESons extends Pick<VariaveisDaConexao, 'baixaDoVideo' | 'state' | 'loopsVivos'> {
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly options: PlayerConnectionOptions
  readonly send: ReturnType<typeof criarEnvios>['send']
}

export function criarVideoESonsVivos(ctx: ContextoDoVideoESons) {
  /** CUTSCENE EM VÍDEO: para a baixa e solta o vídeo (blob) desta tela. O do disco (modo treino) não é blob: nada a soltar. */
  function soltarCutsceneVideo(): void {
    ctx.baixaDoVideo?.cancelar()
    ctx.baixaDoVideo = null
    const url = ctx.state.cutsceneVideo?.url
    if (url !== undefined && url.startsWith('blob:')) URL.revokeObjectURL(url)
    if (ctx.state.cutsceneVideo !== undefined) ctx.setState({ cutsceneVideo: undefined })
  }

  /** CUTSCENE EM VÍDEO: muda o vídeo desta tela só se ainda for o da `exibicao`. */
  function mudarCutsceneVideo(exibicao: number, mudanca: Partial<CutsceneVideoNoJogador>): void {
    const atual = ctx.state.cutsceneVideo
    if (atual === undefined || atual.exibicao !== exibicao) return
    ctx.setState({ cutsceneVideo: { ...atual, ...mudanca } })
  }

  /** CUTSCENE EM VÍDEO: começa a baixar o vídeo inteiro de `/media/<id>`, contando o andamento ao mestre. */
  function prepararCutsceneVideo(pedido: CutsceneVideoPrepararMessage): void {
    const { exibicao, video, titulo } = pedido
    const jaLargou = pedido.jaLargou === true
    const atual = ctx.state.cutsceneVideo
    if (atual !== undefined && atual.exibicao === exibicao && atual.video === video && atual.falhou !== true) {
      // VOLTA DA QUEDA: a conexão nova recebe o `preparar` da exibição que esta tela já tem (ou ainda baixa). O vídeo e
      // o ponto dele ficam: baixar de novo recomeçaria o filme do zero, fora do passo da mesa.
      if (jaLargou && !atual.jaLargou) ctx.setState({ cutsceneVideo: { ...atual, jaLargou, ...(atual.url === undefined ? {} : { largouEm: performance.now() }) } })
      ctx.send(atual.url === undefined ? { type: 'cutscene.video.progresso', exibicao, pct: atual.pct } : { type: 'cutscene.video.pronta', exibicao })
      return
    }
    soltarCutsceneVideo()
    if (ctx.options.baseDoVideo !== undefined) {
      // MODO TREINO: o vídeo já está neste computador; o `id` veio conferido (`ehIdDeVideo`), então a URL não sai da pasta.
      ctx.setState({ cutsceneVideo: { exibicao, video, titulo, jaLargou, pct: 100, url: `${ctx.options.baseDoVideo}${video}`, ...(jaLargou ? { largouEm: performance.now() } : {}) } })
      ctx.send({ type: 'cutscene.video.pronta', exibicao })
      return
    }
    ctx.setState({ cutsceneVideo: { exibicao, video, titulo, jaLargou, pct: 0 } })
    ctx.send({ type: 'cutscene.video.progresso', exibicao, pct: 0 })
    ctx.baixaDoVideo = baixarVideoDaCutscene(`${URL_DA_MIDIA_NA_SALA}${video}`, video, {
      aoAndar: (pct) => {
        mudarCutsceneVideo(exibicao, { pct })
        ctx.send({ type: 'cutscene.video.progresso', exibicao, pct })
      },
      aoTerminar: (url) => {
        const atual = ctx.state.cutsceneVideo
        if (atual === undefined || atual.exibicao !== exibicao) {
          URL.revokeObjectURL(url)
          return
        }
        ctx.baixaDoVideo = null
        // Com a mesa já largada (entrou depois, ou o mestre tocou agora), assiste do início, já.
        ctx.setState({ cutsceneVideo: { ...atual, pct: 100, url, ...(atual.jaLargou ? { largouEm: performance.now() } : {}) } })
        ctx.send({ type: 'cutscene.video.pronta', exibicao })
      },
      aoFalhar: () => {
        ctx.baixaDoVideo = null
        mudarCutsceneVideo(exibicao, { falhou: true })
        ctx.send({ type: 'cutscene.video.progresso', exibicao, pct: ctx.state.cutsceneVideo?.pct ?? 0, falhou: true })
      },
    })
  }

  /** SONS AO VIVO: o que cada `som.*` faz com os loops guardados para quem assinar depois. */
  function guardarLoopVivo(msg: SomHostMessage): void {
    switch (msg.type) {
      case 'som.tocar':
        // Tocar de novo a mesma instância troca o toque: o efeito curto que troca um loop também o tira daqui.
        if (!msg.loop) ctx.loopsVivos.delete(msg.instancia)
        else if (ctx.loopsVivos.has(msg.instancia) || ctx.loopsVivos.size < MAX_LOOPS) ctx.loopsVivos.set(msg.instancia, { msg, recebidoEm: Date.now() })
        return
      case 'som.parar':
        ctx.loopsVivos.delete(msg.instancia)
        return
      case 'som.pararTudo':
        ctx.loopsVivos.clear()
        return
      case 'som.volume': {
        const vivo = ctx.loopsVivos.get(msg.instancia)
        if (vivo !== undefined) vivo.msg = { ...vivo.msg, volume: msg.volume }
        return
      }
      case 'som.precarregar':
        return
    }
  }

  /** O loop guardado no ponto de agora: o deslocamento do mestre mais o tempo que esperou aqui. */
  function loopNoPontoDeAgora(vivo: { msg: SomTocarMessage; recebidoEm: number }): SomTocarMessage {
    const esperaS = Math.max(0, Date.now() - vivo.recebidoEm) / 1000
    const deslocamentoS = Math.min(SOM_DESLOCAMENTO_MAX_S, Math.round(((vivo.msg.deslocamentoS ?? 0) + esperaS) * 1000) / 1000)
    return deslocamentoS > 0 ? { ...vivo.msg, deslocamentoS } : vivo.msg
  }

  return { soltarCutsceneVideo, mudarCutsceneVideo, prepararCutsceneVideo, guardarLoopVivo, loopNoPontoDeAgora }
}
