import type { KitDeSom } from '../../transicoes/tipos'
import { span } from '../../transicoes/curvas'
import { envoltoria, filtro, mudo, parcial } from '../../transicoes/som'
import { ANDAR, ELOS, ESPESSURA_DA_LAJE, FADE_ENTRADA, FADE_SAIDA, GRADE, OLHO, PARTIDA, VIAGEM, gradeFechada, percurso, ritmoDaViagem, type Janela, type Sentido } from './_roteiroDaCabine'

/*
 * SOM DA CABINE: as pistas (funções puras do roteiro, lidas pelo teste e pelo gráfico das provas) e o
 * `criarSom` da cena. A cena está em `_cabine.ts`; o roteiro, em `_roteiroDaCabine.ts`.
 */

// Som
// ---------------------------------------------------------------------------

/** O ar do poço, grave e baixo, por baixo de tudo. */
const AR = 0.38
/** A mixagem cala de 4,3 a 4,7 s, antes de a cortina terminar: o eco da chegada não é cortado pelo motor. */
const SAIDA_DO_SOM: Janela = [FADE_SAIDA[0] - 0.05, FADE_SAIDA[1] - 0.3]
const CONSTANTE_DO_VOLUME = 0.06
/** As pistas disparam um pouco antes do toque e caem no instante exato pelo relógio do áudio. */
const ANTECIPO_DA_PISTA = 0.15
/** Ganho da mixagem inteira (conferido com scripts/conferir-som.cjs contra as transições aprovadas). */
const MIXAGEM = 1.5

export interface PistaDaCabine {
  /** O instante do toque (segundos da cena). */
  t: number
  tipo: 'elo' | 'trinco' | 'freio' | 'laje' | 'chegada'
  /** O elo da grade (1 a 10); 0 nas outras. */
  k: number
}

/** O instante em que a função crescente `f` passa de `alvo`, entre `a` e `b`. */
function quandoPassa(f: (t: number) => number, alvo: number, a: number, b: number): number {
  let lo = a
  let hi = b
  for (let i = 0; i < 40; i++) {
    const meio = (lo + hi) / 2
    if (f(meio) < alvo) lo = meio
    else hi = meio
  }
  return (lo + hi) / 2
}

/** As pistas, em ordem: os elos da grade abrindo, o trinco, o freio soltando, a laje passando e a chegada. */
export function pistasDaCabine(sentido: Sentido): PistaDaCabine[] {
  const pistas: PistaDaCabine[] = []
  for (let k = 1; k < ELOS; k++) pistas.push({ t: quandoPassa(gradeFechada, k / ELOS, GRADE[0], GRADE[1]), tipo: 'elo', k })
  pistas.push({ t: GRADE[1], tipo: 'trinco', k: 0 })
  pistas.push({ t: PARTIDA, tipo: 'freio', k: 0 })
  // O sopro quando o olho cruza o meio da laje entre os dois andares.
  const meioDaLaje = sentido === 1 ? ANDAR - ESPESSURA_DA_LAJE / 2 : -ESPESSURA_DA_LAJE / 2
  pistas.push({ t: quandoPassa(percurso, (meioDaLaje - OLHO) / (sentido * ANDAR), VIAGEM[0], VIAGEM[1]), tipo: 'laje', k: 0 })
  pistas.push({ t: VIAGEM[1], tipo: 'chegada', k: 0 })
  return pistas.sort((a, b) => a.t - b.t)
}

function saidaDoSom(t: number): number {
  return span(t, SAIDA_DO_SOM[0], SAIDA_DO_SOM[1])
}

/**
 * O som pelo tempo da cena (nunca relógio próprio: o motor escala a duração e
 * o som acompanha). Contínuos: o ronco do motor e o gemido que sobe com a
 * velocidade, o chacoalho da cabine nas guias e o ar do poço. Pistas: os elos
 * da grade, o trinco, o freio, o sopro da laje e o freio pegando na chegada.
 */
export function somDaCabine(kit: KitDeSom, sentido: Sentido) {
  const { ctx } = kit
  const mixagem = ctx.createGain()
  mixagem.gain.value = MIXAGEM
  mixagem.connect(kit.destino)
  // Eco curto do poço de tijolo: dois atrasos que se realimentam por um passa-baixa.
  const poco = ctx.createGain()
  const abafa = filtro(ctx, 'lowpass', 1400, 0.7)
  const retorno = ctx.createGain()
  retorno.gain.value = 0.22
  for (const tempo of [0.045, 0.083]) {
    const atraso = ctx.createDelay(0.3)
    atraso.delayTime.value = tempo
    poco.connect(atraso)
    atraso.connect(abafa)
    retorno.connect(atraso)
  }
  abafa.connect(retorno)
  const molhado = ctx.createGain()
  molhado.gain.value = 0.5
  abafa.connect(molhado).connect(mixagem)

  const ronco = ctx.createOscillator()
  ronco.type = 'sawtooth'
  ronco.frequency.value = 50
  const roncoVolume = mudo(ctx)
  ronco.connect(filtro(ctx, 'lowpass', 190, 0.7)).connect(roncoVolume).connect(mixagem)
  const gemido = ctx.createOscillator()
  gemido.type = 'triangle'
  gemido.frequency.value = 120
  const gemidoVolume = mudo(ctx)
  gemido.connect(filtro(ctx, 'bandpass', 260, 2)).connect(gemidoVolume).connect(mixagem)
  const chacoalho = ctx.createBufferSource()
  chacoalho.buffer = kit.ruido(2)
  chacoalho.loop = true
  const chacoalhoVolume = mudo(ctx)
  chacoalho.connect(filtro(ctx, 'bandpass', 700, 1.1)).connect(chacoalhoVolume).connect(mixagem)
  const ar = ctx.createBufferSource()
  ar.buffer = kit.ruido(2)
  ar.loop = true
  const arVolume = mudo(ctx)
  ar.connect(filtro(ctx, 'lowpass', 160, 0.7)).connect(arVolume).connect(mixagem)

  const pistas = pistasDaCabine(sentido)
  let proxima = 0
  let ligado = false
  const alvos = new Map<AudioParam, number>()
  const mirar = (param: AudioParam, valor: number) => {
    const v = Math.round(valor * 1000) / 1000
    if (alvos.get(param) === v) return
    alvos.set(param, v)
    param.setTargetAtTime(v, ctx.currentTime, CONSTANTE_DO_VOLUME)
  }
  return {
    atualizar(t: number) {
      if (!ligado) {
        for (const fonte of [ronco, gemido, chacoalho, ar]) fonte.start(ctx.currentTime)
        ligado = true
      }
      const saida = saidaDoSom(t)
      const g = ritmoDaViagem(t)
      const motor = span(t, PARTIDA - 0.02, PARTIDA + 0.1) * (1 - span(t, VIAGEM[1], VIAGEM[1] + 0.25))
      mirar(roncoVolume.gain, 0.155 * motor * (0.45 + 0.55 * g))
      mirar(gemido.frequency, 120 + 110 * g)
      mirar(gemidoVolume.gain, 0.06 * g)
      mirar(chacoalhoVolume.gain, 0.085 * g)
      mirar(arVolume.gain, AR * span(t, 0, FADE_ENTRADA) * (1 - saida))
      mirar(mixagem.gain, MIXAGEM * (1 - saida))
      while (proxima < pistas.length && t >= pistas[proxima].t - ANTECIPO_DA_PISTA) {
        const pista = pistas[proxima]
        proxima++
        tocarPista(kit, mixagem, poco, ctx.currentTime + Math.max(0, pista.t - t), pista)
      }
    },
    reiniciar: () => {
      proxima = 0
      alvos.clear()
    },
  }
}

/** A saída de uma pista: panorâmica, direto na mixagem e um envio para o eco do poço. */
function saidaDaPista(ctx: BaseAudioContext, destino: AudioNode, poco: AudioNode, pan: number, envio: number): AudioNode {
  const saida = ctx.createGain()
  const panoramica = ctx.createStereoPanner()
  panoramica.pan.value = pan
  saida.connect(panoramica).connect(destino)
  const paraOPoco = ctx.createGain()
  paraOPoco.gain.value = envio
  saida.connect(paraOPoco).connect(poco)
  return saida
}

/** Ruído filtrado com envoltória: tique de metal, estalo, sopro. */
function rajada(kit: KitDeSom, destino: AudioNode, at: number, tipo: BiquadFilterType, hz: number, q: number, volume: number, ataque: number, queda: number) {
  const { ctx } = kit
  const fonte = ctx.createBufferSource()
  fonte.buffer = kit.ruido(ataque + queda + 0.05)
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, ataque, queda)
  fonte.connect(filtro(ctx, tipo, hz, q)).connect(ganho).connect(destino)
  fonte.start(at)
  fonte.stop(at + ataque + queda + 0.04)
}

/** Seno que cai de `de` para `para` Hz: o baque grave do freio e do trinco. */
function baque(ctx: BaseAudioContext, destino: AudioNode, at: number, de: number, para: number, volume: number, queda: number) {
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(de, at)
  osc.frequency.exponentialRampToValueAtTime(para, at + queda)
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, 0.004, queda)
  osc.connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + queda + 0.05)
}

/** O sopro da laje passando: ruído com o passa-faixa subindo e descendo em meio segundo. */
function sopro(kit: KitDeSom, destino: AudioNode, at: number) {
  const { ctx } = kit
  const meia = 0.25
  const fonte = ctx.createBufferSource()
  fonte.buffer = kit.ruido(2 * meia + 0.1)
  const passa = filtro(ctx, 'bandpass', 300, 0.8)
  passa.frequency.setValueAtTime(300, at - meia)
  passa.frequency.exponentialRampToValueAtTime(950, at)
  passa.frequency.exponentialRampToValueAtTime(300, at + meia)
  const ganho = mudo(ctx)
  ganho.gain.setValueAtTime(0, at - meia)
  ganho.gain.linearRampToValueAtTime(0.2, at)
  ganho.gain.linearRampToValueAtTime(0, at + meia)
  fonte.connect(passa).connect(ganho).connect(destino)
  fonte.start(at - meia)
  fonte.stop(at + meia + 0.05)
}

function tocarPista(kit: KitDeSom, mixagem: AudioNode, poco: AudioNode, at: number, pista: PistaDaCabine) {
  const { ctx } = kit
  switch (pista.tipo) {
    case 'elo': {
      // A tesoura abrindo: cada elo dá um tique curto, e o som anda da direita para a esquerda com a barra da frente.
      const saida = saidaDaPista(ctx, mixagem, poco, 0.35 - (0.7 * pista.k) / ELOS, 0.25)
      rajada(kit, saida, at, 'bandpass', 3000 + 90 * pista.k, 6, 0.22, 0.002, 0.03)
      parcial(ctx, saida, at, 1850 + 37 * pista.k, 0.05, 0.06)
      return
    }
    case 'trinco': {
      const saida = saidaDaPista(ctx, mixagem, poco, -0.35, 0.5)
      rajada(kit, saida, at, 'bandpass', 1800, 2, 0.55, 0.002, 0.05)
      parcial(ctx, saida, at, 1250, 0.2, 0.14)
      parcial(ctx, saida, at, 2630, 0.1, 0.09)
      baque(ctx, saida, at, 170, 90, 0.35, 0.1)
      return
    }
    case 'freio': {
      // O relé estala e o freio solta com um tranco grave no cabo.
      const saida = saidaDaPista(ctx, mixagem, poco, 0, 0.6)
      rajada(kit, saida, at, 'highpass', 4000, 0.7, 0.22, 0.001, 0.012)
      baque(ctx, saida, at + 0.02, 85, 52, 0.45, 0.28)
      parcial(ctx, saida, at + 0.02, 640, 0.08, 0.2)
      return
    }
    case 'laje':
      sopro(kit, saidaDaPista(ctx, mixagem, poco, 0, 0.2), at)
      return
    case 'chegada': {
      // O freio pega: baque grave, a grade chacoalha no trilho e o cabo range assentando.
      const saida = saidaDaPista(ctx, mixagem, poco, 0, 0.7)
      baque(ctx, saida, at, 72, 40, 0.6, 0.34)
      rajada(kit, saida, at, 'lowpass', 420, 0.7, 0.35, 0.003, 0.12)
      for (let i = 0; i < 5; i++) rajada(kit, saida, at + 0.03 + i * 0.055, 'bandpass', 2900 + 140 * i, 6, 0.14 * (1 - i / 6), 0.002, 0.03)
      rangido(ctx, saida, at + 0.06)
      return
    }
  }
}

/** O cabo rangendo ao assentar: serra num passa-faixa estreito, com a nota escorregando. */
function rangido(ctx: BaseAudioContext, destino: AudioNode, at: number) {
  const osc = ctx.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(232, at)
  osc.frequency.linearRampToValueAtTime(205, at + 0.34)
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, 0.05, 0.05, 0.3)
  osc.connect(filtro(ctx, 'bandpass', 900, 8)).connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + 0.4)
}