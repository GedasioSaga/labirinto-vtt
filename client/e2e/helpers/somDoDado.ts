// O som 'dado' do combate contado no navegador (docs/design/dados-3d/PLANO.md, seção Correções 2): uma vez por efeito
// 'teste' e uma vez por desempate. Como a task-sons-do-mestre.spec.ts faz no rolador livre: um `addInitScript` registra,
// NA PÁGINA e antes de qualquer script dela, cada fonte de áudio que começa a tocar (o tipo do oscilador, ou 'ruido'),
// e a conta procura a assinatura da receita. Nada do app é trocado: o som toca de verdade, só fica anotado.
import type { Page } from '@playwright/test'

declare global {
  interface Window {
    /** Cada fonte de áudio que começou a tocar nesta página, na ordem. */
    __fontesDoSom?: string[]
  }
}

/**
 * O 'dado' do combate (`RECEITAS_DO_COMBATE.dado`, src/lib/sons/sonsDoCombate.ts), voz a voz, na ordem em que começam:
 * três estalos de ruído e o "toc" de triângulo. Nenhum outro som do combate tem três ruídos seguidos de um triângulo, e o
 * 'dado' da sala (src/lib/sons/receitas.ts) alterna ruído e seno.
 */
const DADO_DO_COMBATE = ['ruido', 'ruido', 'ruido', 'triangle']
/** Folga para um 'dado' atrasado tocar, antes de afirmar que nada mais tocou (a mesma da task-sons-do-mestre). */
export const FOLGA_DO_SOM_MS = 600

/** Roda NA PÁGINA, antes de qualquer script dela: anota cada oscilador e trecho de ruído que começa a tocar. */
function anotarAsFontes(): void {
  const fontes: string[] = []
  window.__fontesDoSom = fontes
  const tocarOscilador = OscillatorNode.prototype.start
  OscillatorNode.prototype.start = function (this: OscillatorNode, ...args: Parameters<OscillatorNode['start']>) {
    fontes.push(this.type)
    tocarOscilador.apply(this, args)
  }
  const tocarBuffer = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: Parameters<AudioBufferSourceNode['start']>) {
    // O buffer de 1 amostra é o destravamento do iOS (lib/sons/contexto.ts), não um som.
    if (this.buffer === null || this.buffer.length > 1) fontes.push('ruido')
    tocarBuffer.apply(this, args)
  }
}

/** Instala o registro na página: chame antes do `goto`. */
export async function contarOsSons(page: Page): Promise<void> {
  await page.addInitScript(anotarAsFontes)
}

/** Quantas vezes a página tocou o 'dado' do combate até agora (a assinatura inteira, sem sobrepor). */
export async function dadosTocados(page: Page): Promise<number> {
  const fontes = await page.evaluate(() => {
    const anotadas = window.__fontesDoSom
    if (anotadas === undefined) throw new Error('o registro de som não foi instalado (contarOsSons antes do goto)')
    return [...anotadas]
  })
  let vezes = 0
  for (let i = 0; i + DADO_DO_COMBATE.length <= fontes.length; ) {
    if (DADO_DO_COMBATE.every((fonte, j) => fontes[i + j] === fonte)) {
      vezes += 1
      i += DADO_DO_COMBATE.length
    } else i += 1
  }
  return vezes
}
