// O VOLUME QUE SAI DA PÁGINA, medido na última ligação antes do alto-falante: um `addInitScript` põe um medidor em tudo o
// que se liga ao `destination`. Nada do app é trocado: o som toca de verdade, só fica medido. Medir não é ouvir.
import type { Page } from '@playwright/test'

declare global {
  interface Window {
    __medidoresDoSom?: AnalyserNode[]
  }
}

/** Roda NA PÁGINA, antes de qualquer script dela. */
function porOsMedidores(): void {
  const medidores: AnalyserNode[] = []
  window.__medidoresDoSom = medidores
  const ligar = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown
  AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
    if (args[0] === this.context.destination && !(this.context instanceof OfflineAudioContext)) {
      const medidor = this.context.createAnalyser()
      medidor.fftSize = 8192
      ligar.call(this, medidor)
      medidores.push(medidor)
    }
    return ligar.apply(this, args)
  } as AudioNode['connect']
}

/** Instala o medidor: chame antes do `goto`. */
export async function medirOVolume(page: Page): Promise<void> {
  await page.addInitScript(porOsMedidores)
}

/** O volume médio (RMS, 0 a 1) do que saiu da página durante `ms`. */
export async function volumeDaPagina(page: Page, ms: number): Promise<number> {
  return page.evaluate(async (duracao) => {
    const medidores = window.__medidoresDoSom
    if (medidores === undefined) throw new Error('o medidor não foi instalado (medirOVolume antes do goto)')
    const bloco = new Float32Array(8192)
    const energias: number[] = []
    const fim = performance.now() + duracao
    while (performance.now() < fim) {
      let energia = 0
      for (const medidor of medidores) {
        medidor.getFloatTimeDomainData(bloco)
        energia += bloco.reduce((soma, x) => soma + x * x, 0) / bloco.length
      }
      energias.push(energia)
      await new Promise((pronto) => setTimeout(pronto, 100))
    }
    return Math.sqrt(energias.reduce((a, b) => a + b, 0) / energias.length)
  }, ms)
}
