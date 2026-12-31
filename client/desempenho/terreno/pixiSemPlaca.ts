/** O Pixi inteiro, menos o `Application`: aqui não há placa de vídeo. O `ticker` guarda quem anda por quadro, e o roteiro o toca. */
export * from 'pixi.js'
import { Container, EventEmitter, Rectangle } from 'pixi.js'

export const TELA = { largura: 1920, altura: 1080 }
export const palcos: Container[] = []
type Passo = (tempo: { readonly deltaMS: number; readonly deltaTime: number; readonly elapsedMS: number; readonly lastTime: number; readonly FPS: number }) => void
export const porQuadro = new Set<Passo>()

export class Application {
  readonly stage = new Container()
  readonly screen = new Rectangle(0, 0, TELA.largura, TELA.altura)
  readonly renderer = Object.assign(new EventEmitter(), { resolution: 1, render: () => undefined, generateTexture: () => null, width: TELA.largura, height: TELA.altura })
  readonly ticker = { add: (f: Passo) => void porQuadro.add(f), remove: (f: Passo) => void porQuadro.delete(f), start: () => undefined, stop: () => undefined, deltaMS: 16.7, lastTime: 0, maxFPS: 0, minFPS: 0, started: true }
  readonly canvas = document.createElement('canvas')
  constructor() {
    palcos.push(this.stage)
  }
  async init(): Promise<void> {}
  render(): void {}
  resize(): void {}
  destroy(): void {
    this.canvas.remove()
  }
}
