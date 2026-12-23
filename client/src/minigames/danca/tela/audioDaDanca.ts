import { estaCalado, type PreferenciaDeSom } from '../../../stores/somStore'
import { criarRelogio, type RelogioDoAudio } from '../relogio'
import { GANHO_EFEITOS } from '../som'

/**
 * ÁUDIO DA DANÇA: um AudioContext só da dança, criado e destravado num gesto
 * dentro da tela ("Estou pronto", "Começar a medir"). Não é o contexto dos sons
 * de clima (`lib/sons/contexto.ts`): aquele passa por um abafador de 4 kHz que
 * abafaria a música, e pausar a dança suspende o contexto inteiro — o clima e o
 * bipe do mestre não podem parar junto. Fecha quando a tela da dança sai.
 *
 *   música (um barramento por partida) ─> musica (a música ambiente dela) ──┐
 *   efeitos (acerto, erro, metrônomo) ──> saidaDosEfeitos (os efeitos dela) ┴─> destination
 *
 * Duas saídas porque o jogador regula a música e os efeitos em separado (`regras/canaisDeSom.ts`).
 */

/** O ganho de cada saída: volume², como os sons de clima; 0 com ela calada. */
export interface GanhosDaDanca {
  musica: number
  efeitos: number
}

export interface AudioDaDanca {
  readonly ctx: AudioContext
  readonly efeitos: GainNode
  /** O único relógio do jogo (`relogio.ts`): toque -> tempo do som ouvido. */
  readonly relogio: RelogioDoAudio
  /** Barramento novo da música, sob o volume dela. Cada partida tem o seu; sair é desligá-lo. */
  novoBarramento(): GainNode
  definirGanhos(ganhos: GanhosDaDanca): void
  /** `true` se o contexto ficou rodando. Chame dentro de gesto quando puder (o iOS exige). */
  retomar(): Promise<boolean>
  suspender(): Promise<void>
  fechar(): void
}

export type CriarAudioDaDanca = (ganhosIniciais: GanhosDaDanca) => AudioDaDanca | null

/** O ganho do volume da mesa: o mesmo quadrado de `tocarReceita`, e silêncio quando a mesa está calada. */
export function ganhoDaMesa(pref: PreferenciaDeSom): number {
  return estaCalado(pref) ? 0 : pref.volume * pref.volume
}

/** Troca de volume sem degrau (estalo): o ganho chega lá em ~30 ms. */
const SUAVIZAR_GANHO_S = 0.01

/** iOS só libera o áudio com um som começado dentro do gesto: 1 amostra muda basta. */
function tocarSilencio(ctx: AudioContext): void {
  const fonte = ctx.createBufferSource()
  fonte.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
  fonte.connect(ctx.destination)
  fonte.start(0)
}

/** Monta o áudio num contexto já criado. Separado para o teste montar num contexto de mentira. */
export function montarAudioDaDanca(ctx: AudioContext, ganhosIniciais: GanhosDaDanca): AudioDaDanca {
  const saida = (ganhoInicial: number): GainNode => {
    const no = ctx.createGain()
    no.gain.value = ganhoInicial
    no.connect(ctx.destination)
    return no
  }
  const musica = saida(ganhosIniciais.musica)
  const saidaDosEfeitos = saida(ganhosIniciais.efeitos)
  const efeitos = ctx.createGain()
  efeitos.gain.value = GANHO_EFEITOS
  efeitos.connect(saidaDosEfeitos)
  const relogio = criarRelogio(ctx)
  return {
    ctx,
    efeitos,
    relogio,
    novoBarramento() {
      const bus = ctx.createGain()
      bus.connect(musica)
      return bus
    },
    definirGanhos(ganhos) {
      musica.gain.setTargetAtTime(ganhos.musica, ctx.currentTime, SUAVIZAR_GANHO_S)
      saidaDosEfeitos.gain.setTargetAtTime(ganhos.efeitos, ctx.currentTime, SUAVIZAR_GANHO_S)
    },
    async retomar() {
      try {
        if (ctx.state !== 'running') await ctx.resume()
      } catch {
        return false
      }
      relogio.reiniciar()
      return ctx.state === 'running'
    },
    async suspender() {
      try {
        if (ctx.state === 'running') await ctx.suspend()
      } catch {
        // Contexto fechado: não há o que suspender.
      }
    },
    fechar() {
      void ctx.close().catch(() => undefined)
    },
  }
}

/**
 * O áudio de verdade. CHAME DENTRO DO GESTO: só assim o celular deixa o
 * contexto rodar. `null` sem Web Audio (navegador antigo) ou se o construtor
 * recusar (sem saída de som): a tela avisa e a dança segue sem música.
 */
export function criarAudioDoNavegador(ganhosIniciais: GanhosDaDanca): AudioDaDanca | null {
  const Construtor = globalThis.AudioContext
  if (typeof Construtor !== 'function') return null
  try {
    const ctx = new Construtor({ latencyHint: 'interactive' })
    void ctx.resume().catch(() => undefined)
    tocarSilencio(ctx)
    return montarAudioDaDanca(ctx, ganhosIniciais)
  } catch {
    return null
  }
}
