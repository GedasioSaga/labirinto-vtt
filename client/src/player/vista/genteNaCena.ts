import { Container, type Ticker } from 'pixi.js'
import { type FiguranteNoFio, PASSOS_DO_ANGULO, POSICAO_POR_CASA } from '../../lib/fogFilter'
import { type CamadaDaGente, criarCamadaDaGente, type MarcaNoDesenho, type OndaNoDesenho, type VidaNoDesenho } from '../../pixi/gente/camadaDaGente'
import { registrarNaSonda } from '../../lib/sondaDeDesempenho'
import type { MapData } from '../../types/map'
import type { AvisosDaVidaNaTela } from '../../net/protocoloDaVida'

/**
 * A VIDA NA TELA DA JOGADORA (R0.3 da rotina de NPC): a `vida` que o mestre mandou (a gente à vista, os cones que ela
 * vê, as marcas sobre as fichas e as ondas do barulho), já recortada por ele, desenhada pela mesma camada do mestre
 * (`pixi/gente/`). Mora fora do `montarCena.ts`: a `PlayerView` cria, entrega a cada tela nova e destrói.
 *
 * Entre um tique e o outro (200 ms), cada boneco desliza e balança. Sem vida, a camada fica vazia e parada.
 */

export type { AvisosDaVidaNaTela }

/**
 * O container da faixa `genteDaVida` do jogador (`lib/camadas/ordem.ts`): desde o R1.3, sob a névoa, logo acima das
 * luzes e embaixo do gás, da penumbra, dos telhados, das fichas e do mapa de luz (a gente escurece como o chão em que
 * pisa). A camada da vida mora nele, e não na do último avistamento: lá ela contava como contorno de colega e sumia
 * na foto do telhado que fecha (`telhadosNaCena.ts`).
 */
export function criarFaixaDaGente(): Container {
  const faixa = new Container()
  faixa.label = 'genteDaVida'
  faixa.eventMode = 'none'
  faixa.interactiveChildren = false
  return faixa
}

export interface GenteNaCena {
  mostrar(gente: readonly FiguranteNoFio[] | undefined, avisos: AvisosDaVidaNaTela | undefined, map: MapData): void
  destruir(): void
  readonly camada: CamadaDaGente
}

export interface OpcoesDaGenteNaCena {
  pai: Container
  /** A faixa `marcasDaVida`, acima das fichas. */
  paiDasMarcas?: Container
  ticker: Pick<Ticker, 'add' | 'remove'>
  reducedMotion: () => boolean
  /** Onde a ficha à vista está desenhada agora: a marca dela vai junto (`camadaDaGente.ts`). */
  ondeEstaAFicha?: (tokenId: string) => { readonly x: number; readonly y: number } | null
}

export function criarGenteNaCena({ pai, ...opcoes }: OpcoesDaGenteNaCena): GenteNaCena {
  const camada = criarCamadaDaGente(opcoes)
  pai.addChild(camada.container)
  registrarNaSonda('vidaJogador', camada)
  /** Cada onda chega numa tela só; a mesma lista entregue de novo (outra prop mudou) não a recomeça. */
  const ondasVistas = new WeakSet<object>()
  let proximaOnda = 1
  let vazia = true
  return {
    camada,
    mostrar(gente, avisos, map) {
      const grid = map.grid
      const porCasa = grid / POSICAO_POR_CASA
      const ondas: OndaNoDesenho[] = []
      for (const o of avisos?.ondas ?? []) {
        if (ondasVistas.has(o) || o.largura <= 0) continue
        ondasVistas.add(o)
        const altura = Math.floor(o.custos.length / o.largura)
        ondas.push({ id: proximaOnda, coluna: o.coluna, linha: o.linha, largura: o.largura, altura, custo: Float32Array.from(o.custos), alcance: o.alcance })
        proximaOnda += 1
      }
      const sentados = new Set(avisos?.sentados ?? [])
      const deitados = new Set(avisos?.deitados ?? [])
      const porId = new Map(map.tokens.map((t) => [t.id, t]))
      const marcas: MarcaNoDesenho[] = []
      for (const m of avisos?.marcas ?? []) {
        const t = porId.get(m.tokenId)
        if (t !== undefined) marcas.push({ id: m.tokenId, x: t.x, y: t.y, sinal: m.sinal })
      }
      const vida: VidaNoDesenho = {
        // Cidade viva, C4: o número que veio em `vida.sentados` ganha o boneco sentado.
        // E o que veio em `vida.deitados`, o deitado, com a cabeça para o ângulo dele.
        gente: (gente ?? []).map(([n, x, y, ang, aparencia]) => ({ id: n, x: x * porCasa, y: y * porCasa, aparencia, sentado: sentados.has(n), ...(deitados.has(n) ? { deitado: (ang / PASSOS_DO_ANGULO) * Math.PI * 2 } : {}) })),
        cones: (avisos?.cones ?? []).map((c) => c.map((v) => v * porCasa)),
        marcas,
        ondas,
      }
      const nada = vida.gente.length === 0 && vida.cones.length === 0 && marcas.length === 0 && ondas.length === 0
      if (nada && vazia) return
      vazia = nada
      camada.mostrar(vida, grid)
    },
    destruir() {
      camada.destruir()
    },
  }
}
