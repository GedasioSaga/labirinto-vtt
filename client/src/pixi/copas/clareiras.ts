/**
 * AS CLAREIRAS NA COPA (22/12/2026, item 20): o vão que abre na copa em volta da ficha, só no que ela enxerga
 * (`regras/copas.ts`). É um desenho que APAGA (`erase`) o que já está no quadro das copas, então só funciona dentro do
 * filtro que `carimbosComCopas.ts` põe em volta dos dois. A beira é de folhas, com transparência: nada de círculo de régua.
 *
 * O vão acompanha a ficha onde ela está desenhada, abre depressa e fecha mais depressa ainda, e muda de rumo no meio sem
 * pular. O relógio só anda enquanto algo muda; parado, custa zero por quadro.
 */
import { CanvasSource, Graphics, Matrix, Texture } from 'pixi.js'
import { clareiraDaCopa } from '../../regras/copas'
import { sorteador } from '../../texturas/espalhar'
import type { RegionPoint } from '../../types/map'
import type { MovimentoDasChamas } from '../chamasDasFogueiras'

export interface AlvoDaClareira {
  readonly id: string
  readonly x: number
  readonly y: number
}

export interface PedidoDasClareiras {
  readonly alvos: readonly AlvoDaClareira[]
  /** O raio aberto, em px do mapa. */
  readonly raio: number
  readonly visao: readonly (readonly RegionPoint[])[] | undefined
}

export interface Clareiras {
  /** O desenho que apaga: por cima das copas, no mesmo quadro de filtro. */
  readonly camada: Graphics
  /** Há vão desenhado agora (o filtro só é preciso com ele). */
  readonly abertas: () => boolean
  readonly definir: (pedido: PedidoDasClareiras) => void
  /** Esconde na hora, sem esquecer: a foto do mapa sai inteira e o vão volta aberto, sem piscar. */
  readonly esconder: () => void
  /** Cena nova: os vãos da anterior somem, e os primeiros desta já nascem abertos. */
  readonly esquecer: () => void
  readonly destruir: () => void
}

/** Constante de tempo da subida e da descida, em ms: ~95% do caminho em 200 ms para abrir e em 135 ms para fechar. */
const TEMPO_DE_ABRIR = 68
const TEMPO_DE_FECHAR = 45
/** O vão nasce deste tamanho e cresce até o cheio: nunca do nada. */
const RAIO_DE_PARTIDA = 0.72
/** Mais perto do alvo que isto, chegou. */
const CHEGOU = 0.01
/** A ficha a menos disto do ponto dela (px do mapa) já parou de deslizar. */
const PAROU = 0.5
/** A aba que dormiu volta sem dar um salto no tempo. */
const MAIOR_PASSO = 100

/** Lado do carimbo da folhagem, em texels. */
const LADO_DA_FOLHAGEM = 384
/** Do raio: até aqui abre inteiro. Daqui para fora, as folhas vão fechando. */
const MIOLO_ABERTO = 0.7
const FOLHAS_DA_BEIRA = 150

let folhagem: Texture | null = null

/** A beira de folhas, feita uma vez: miolo aberto e folhas soltas em volta, cada uma apagando um pouco. */
function texturaDaFolhagem(): Texture {
  // A tela que se desfaz pode levar a textura junto: aí ela é refeita.
  if (folhagem !== null && !folhagem.destroyed && !folhagem.source.destroyed) return folhagem
  const tela = document.createElement('canvas')
  tela.width = LADO_DA_FOLHAGEM
  tela.height = LADO_DA_FOLHAGEM
  const c = tela.getContext('2d')
  if (c !== null) {
    const raio = LADO_DA_FOLHAGEM / 2
    c.translate(raio, raio)
    const miolo = c.createRadialGradient(0, 0, raio * (MIOLO_ABERTO - 0.12), 0, 0, raio * (MIOLO_ABERTO + 0.08))
    miolo.addColorStop(0, 'rgba(255,255,255,1)')
    miolo.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = miolo
    c.beginPath()
    c.arc(0, 0, raio * (MIOLO_ABERTO + 0.08), 0, Math.PI * 2)
    c.fill()
    const sorte = sorteador(20)
    for (let i = 0; i < FOLHAS_DA_BEIRA; i++) {
      const longe = sorte()
      const distancia = raio * (MIOLO_ABERTO - 0.06 + longe * 0.22)
      const comprimento = raio * (0.09 - longe * 0.03) * (0.75 + sorte() * 0.5)
      const angulo = ((i + sorte()) / FOLHAS_DA_BEIRA) * Math.PI * 2
      c.save()
      c.translate(Math.cos(angulo) * distancia, Math.sin(angulo) * distancia)
      c.rotate(angulo + (sorte() - 0.5) * 2.2)
      c.scale(1, 0.56 + sorte() * 0.2)
      const folha = c.createRadialGradient(0, 0, comprimento * 0.5, 0, 0, comprimento)
      folha.addColorStop(0, `rgba(255,255,255,${(0.92 - longe * 0.4).toFixed(3)})`)
      folha.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = folha
      c.beginPath()
      c.arc(0, 0, comprimento, 0, Math.PI * 2)
      c.fill()
      c.restore()
    }
  }
  folhagem = new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
  return folhagem
}

interface Vao {
  x: number
  y: number
  alvoX: number
  alvoY: number
  /** 0 fechado, 1 aberto. */
  aberto: number
  abre: boolean
}

export function criarClareiras(opcoes: { ondeEstaAFicha?: (tokenId: string) => RegionPoint | null; movimento?: MovimentoDasChamas }): Clareiras {
  const { ondeEstaAFicha, movimento } = opcoes
  const agora = movimento?.agora ?? (() => performance.now())
  const camada = new Graphics()
  camada.label = 'copas-clareiras'
  camada.eventMode = 'none'
  camada.blendMode = 'erase'
  camada.visible = false
  const vaos = new Map<string, Vao>()
  let raio = 0
  let visao: PedidoDasClareiras['visao']
  let desenhados = 0
  let cenaNova = true
  let correndo = false
  let antes = 0

  /** O vão vai para onde a ficha está desenhada. `true` = ela ainda desliza. */
  function seguir(id: string, vao: Vao): boolean {
    const onde = ondeEstaAFicha?.(id) ?? null
    vao.x = onde?.x ?? vao.alvoX
    vao.y = onde?.y ?? vao.alvoY
    return Math.abs(vao.x - vao.alvoX) > PAROU || Math.abs(vao.y - vao.alvoY) > PAROU
  }

  function desenhar(): void {
    camada.clear()
    desenhados = 0
    // Movimento reduzido: o vão só esmaece, já no tamanho cheio (a mesma escolha do telhado que abre).
    const partida = movimento?.reducedMotion() === true ? 1 : RAIO_DE_PARTIDA
    for (const vao of vaos.values()) {
      if (vao.aberto <= 0) continue
      const r = raio * (partida + (1 - partida) * vao.aberto)
      const pedacos = clareiraDaCopa(vao, r, visao)
      if (pedacos.length === 0) continue
      const texture = texturaDaFolhagem()
      const escala = (2 * r) / LADO_DA_FOLHAGEM
      const matrix = new Matrix().scale(escala, escala).translate(vao.x - r, vao.y - r)
      for (const pedaco of pedacos) camada.poly(pedaco, true).fill({ texture, matrix, textureSpace: 'global', color: 0xffffff, alpha: vao.aberto })
      desenhados += pedacos.length
    }
    camada.visible = desenhados > 0
  }

  function parar(): void {
    if (!correndo) return
    correndo = false
    movimento?.ticker.remove(quadro)
  }

  function quadro(): void {
    const t = agora()
    const passo = Math.min(MAIOR_PASSO, Math.max(0, t - antes))
    antes = t
    if (!andar(passo)) parar()
    desenhar()
  }

  /** Um passo de `ms` em todos os vãos. `false` = nada mais a mudar. */
  function andar(ms: number): boolean {
    let resta = false
    for (const [id, vao] of vaos) {
      const alvo = vao.abre ? 1 : 0
      vao.aberto += (alvo - vao.aberto) * (1 - Math.exp(-ms / (vao.abre ? TEMPO_DE_ABRIR : TEMPO_DE_FECHAR)))
      if (Math.abs(alvo - vao.aberto) < CHEGOU) vao.aberto = alvo
      if (!vao.abre && vao.aberto === 0) {
        vaos.delete(id)
        continue
      }
      const desliza = seguir(id, vao)
      if (desliza || vao.aberto !== alvo) resta = true
    }
    return resta
  }

  return {
    camada,
    abertas: () => camada.visible && desenhados > 0,
    definir(pedido) {
      raio = pedido.raio
      visao = pedido.visao
      const ids = new Set(pedido.alvos.map((a) => a.id))
      for (const [id, vao] of vaos) if (!ids.has(id)) vao.abre = false
      for (const { id, x, y } of pedido.alvos) {
        const vao = vaos.get(id)
        if (vao === undefined) vaos.set(id, { x, y, alvoX: x, alvoY: y, aberto: 0, abre: true })
        else Object.assign(vao, { alvoX: x, alvoY: y, abre: true })
      }
      const naHora = cenaNova || movimento === undefined
      cenaNova = false
      const resta = andar(naHora ? Number.POSITIVE_INFINITY : 0)
      desenhar()
      if (!resta || movimento === undefined) parar()
      else if (!correndo) {
        correndo = true
        antes = agora()
        movimento.ticker.add(quadro)
      }
    },
    esconder() {
      parar()
      camada.visible = false
    },
    esquecer() {
      parar()
      vaos.clear()
      cenaNova = true
      desenhar()
    },
    destruir() {
      parar()
      vaos.clear()
      camada.destroy()
    },
  }
}
