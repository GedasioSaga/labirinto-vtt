/**
 * A MESA DE SOM DO CANHÃO (26/12/2026), a do protótipo aprovado (`docs/design/imersao/canhao/som.js:85`): o estouro passa por
 * um compressor e por um teto macio, em vez de sair um terço mais baixo para não estourar. Vai direto ao alto-falante: o
 * abafador de 4 kHz dos sons de clima tiraria o estalo da pólvora. O volume do canal entra no fim, depois do aperto.
 */
interface MesaDoCanhao {
  readonly entrada: GainNode
  readonly sai: GainNode
}

const mesas = new WeakMap<BaseAudioContext, MesaDoCanhao>()
const PASSOS_DO_TETO = 1024
/** O volume cheio encosta no teto sem passar dele. */
const GANHO_DE_SAIDA = 1.12

/** A curva do teto: segue reta no baixo e dobra perto do máximo. */
function tetoMacio(): Float32Array<ArrayBuffer> {
  const curva = new Float32Array(PASSOS_DO_TETO * 2 + 1)
  for (let i = 0; i < curva.length; i++) curva[i] = Math.tanh((i / PASSOS_DO_TETO - 1) * 1.6) * 0.86
  return curva
}

export function mesaDoCanhao(ctx: BaseAudioContext, volume: number): GainNode {
  let mesa = mesas.get(ctx)
  if (mesa === undefined) {
    const entrada = ctx.createGain()
    entrada.gain.value = 1.1
    const aperta = ctx.createDynamicsCompressor()
    aperta.threshold.value = -16
    aperta.ratio.value = 5
    aperta.attack.value = 0.003
    aperta.release.value = 0.18
    aperta.knee.value = 10
    const teto = ctx.createWaveShaper()
    teto.curve = tetoMacio()
    const sai = ctx.createGain()
    entrada.connect(aperta).connect(teto).connect(sai).connect(ctx.destination)
    mesas.set(ctx, (mesa = { entrada, sai }))
  }
  // O volume do controle vale ao quadrado, como nos outros sons (`sintetizador.ts`).
  mesa.sai.gain.setValueAtTime(volume * volume * GANHO_DE_SAIDA, ctx.currentTime)
  return mesa.entrada
}
