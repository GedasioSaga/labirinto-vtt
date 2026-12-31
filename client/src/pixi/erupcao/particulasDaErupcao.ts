import { Particle, ParticleContainer, Rectangle, type Texture } from 'pixi.js'
import { LADO, pintarAtlas, type Celula } from '../ambiente/chuvaDeFogo'

/** As peças do atlas da chuva de fogo, pintado uma vez por janela e nunca solto: cada camada da erupção usa as mesmas. */
let atlas: Record<Celula, Texture> | null = null
const texturaDa = (celula: Celula): Texture => (atlas ??= pintarAtlas())[celula]

/** Maior que qualquer mapa: o corte por tela não pode sumir com a camada. */
const TUDO = new Rectangle(-1e6, -1e6, 2e6, 2e6)

export interface Pinga {
  readonly celula: Celula
  readonly x: number
  readonly y: number
  /** Em px do mapa. `comprimento` = o lado de baixo para cima, quando não é igual à largura. */
  readonly largura: number
  readonly comprimento?: number
  readonly cor: number
  readonly alfa: number
  readonly giro?: number
  /** Onde fica o ponto dela, de 0 (em cima) a 1 (embaixo). */
  readonly ancora?: number
}

/** Uma camada de partículas refeita a cada quadro, sem criar nada depois da primeira vez. */
export interface CamadaDePinga {
  readonly no: ParticleContainer
  comecar: () => void
  pingar: (p: Pinga) => void
  fechar: () => void
}

export function criarCamadaDePinga(nome: string, somada = false): CamadaDePinga {
  const no = new ParticleContainer({ label: nome, boundsArea: TUDO, dynamicProperties: { position: true, rotation: true, vertex: true, uvs: true, color: true } })
  if (somada) no.blendMode = 'add'
  const reserva: Particle[] = []
  let usadas = 0
  return {
    no,
    comecar() {
      usadas = 0
    },
    pingar({ celula, x, y, largura, comprimento = largura, cor, alfa, giro = 0, ancora = 0.5 }) {
      if (alfa <= 0.004) return
      const texture = texturaDa(celula)
      const p = (reserva[usadas] ??= new Particle({ texture, anchorX: 0.5, anchorY: 0.5 }))
      usadas += 1
      p.texture = texture
      p.x = x
      p.y = y
      p.scaleX = largura / LADO
      p.scaleY = comprimento / LADO
      p.anchorY = ancora
      p.rotation = giro
      p.tint = cor
      p.alpha = Math.min(1, alfa)
    },
    fechar() {
      const lista = no.particleChildren
      const mudou = lista.length !== usadas
      for (let i = 0; i < usadas; i += 1) lista[i] = reserva[i]
      lista.length = usadas
      if (mudou) no.update()
    },
  }
}
