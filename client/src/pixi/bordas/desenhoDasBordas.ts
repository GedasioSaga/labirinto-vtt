/**
 * O DESENHO DAS BORDAS VIVAS (22/12/2026, itens 6 e 7), o mesmo no editor, na tela da jogadora e na imagem exportada: um
 * conjunto parado de partículas por bloco de 8 x 8 casas (e por folha do atlas). Nada é refeito por quadro: o bloco só muda
 * quando o texto dele muda, e o que está fora da vista não é desenhado.
 *
 * A luz de cada desenho vem de cima e da esquerda, já pintada nele. Por isso o giro escolhe o desenho mais perto (há um a
 * cada 45 graus) e a imagem só roda o que falta, no máximo 22,5 graus.
 */
import { Container, Particle, ParticleContainer, Rectangle } from 'pixi.js'
import { varianteDoGiro } from '../../lib/carimbos'
import type { Caixa } from '../../lib/texturas'
import { CASAS_DO_BLOCO, lerBloco, type PecaDaBorda, type TipoDePeca } from '../../regras/bordas/pecas'
import { carimboDaPeca } from '../../regras/bordas/tabelas'
import type { BlocoDeBordas } from '../../types/mapa/bordas'
import type { BlocoDeTrilhos } from '../../types/mapa/ferrovia'
import { pegarAtlas, type AtlasDasBordas } from './atlasDasBordas'
import { noLeitoDos, trilhosEmVolta } from './matoNoTrilho'

const GRAUS_POR_DESENHO = 45
/** Quanto a peça da beirada do bloco passa dele, em casas. */
const FOLGA_DO_BLOCO = 1.5
/** De baixo para cima: o que está caído, a pedra, e o que está de pé. No mesmo andar, de trás para a frente. */
const ANDAR: Partial<Record<TipoDePeca, number>> = { folha: 0, musgo: 0, seixo: 1, pedra: 1 }
const ANDAR_DO_MATO = 2

interface BlocoNaTela {
  readonly texto: string
  /** Os trilhos em volta, em texto: mudou, o mato em cima deles é outro. */
  readonly trilhos: string
  readonly no: Container
  readonly quantas: number
  readonly caixa: Caixa
}

export interface DesenhoDasBordas {
  readonly no: Container
  /** Mostra estes blocos, e só eles, sem o mato que cairia em cima dos `trilhos` desta tela. */
  atualizar: (blocos: readonly BlocoDeBordas[], grid: number, trilhos?: readonly BlocoDeTrilhos[]) => void
  ajustarAVista: (vista: Caixa | null) => void
  quantas: () => number
  /** Quando todos os desenhos pedidos já estão pintados. */
  pronto: () => Promise<void>
  destruir: () => void
}

function andar(p: PecaDaBorda): number {
  return ANDAR[p.tipo] ?? ANDAR_DO_MATO
}

function particula(p: PecaDaBorda, grid: number, atlas: AtlasDasBordas): Particle | null {
  const carimbo = carimboDaPeca(p.tipo, p.variante)
  if (carimbo === undefined) return null
  const graus = (p.giro * 180) / Math.PI
  const desenho = atlas.desenho(carimbo, varianteDoGiro(graus))
  if (desenho === null) return null
  const escala = (desenho.casas * p.escala * grid) / desenho.textura.width
  const resto = graus - Math.round(graus / GRAUS_POR_DESENHO) * GRAUS_POR_DESENHO
  return new Particle({ texture: desenho.textura, x: p.x, y: p.y, anchorX: 0.5, anchorY: 0.5, scaleX: escala, scaleY: escala, rotation: (resto * Math.PI) / 180 })
}

export function criarDesenhoDasBordas(): DesenhoDasBordas {
  const no = new Container()
  no.label = 'bordas-pecas'
  const { atlas, largar } = pegarAtlas()
  const naTela = new Map<string, BlocoNaTela>()
  let gradeDaTela = 0
  let vista: Caixa | null = null

  function soltar(id: string, bloco: BlocoNaTela): void {
    // A textura é do atlas, que outros usam.
    if (!bloco.no.destroyed) bloco.no.destroy({ children: true, texture: false, textureSource: false })
    naTela.delete(id)
  }

  function mostrar(bloco: BlocoNaTela): void {
    const { caixa } = bloco
    bloco.no.visible = vista === null || (caixa.minX <= vista.maxX && vista.minX <= caixa.maxX && caixa.minY <= vista.maxY && vista.minY <= caixa.maxY)
  }

  function montar(bloco: BlocoDeBordas, grid: number, emVolta: readonly BlocoDeTrilhos[], trilhos: string): BlocoNaTela | null {
    const noLeito = noLeitoDos(emVolta, grid)
    const pecas = lerBloco(bloco, grid)
      .filter((p) => !noLeito(p))
      .sort((a, b) => andar(a) - andar(b) || a.y - b.y)
    const particulas = pecas.flatMap((p) => particula(p, grid, atlas) ?? [])
    if (particulas.length === 0) return null
    const [coluna, linha] = bloco.id.split(',').map(Number)
    const lado = CASAS_DO_BLOCO * grid
    const folga = FOLGA_DO_BLOCO * grid
    const caixa = { minX: coluna * lado - folga, minY: linha * lado - folga, maxX: (coluna + 1) * lado + folga, maxY: (linha + 1) * lado + folga }
    const area = new Rectangle(caixa.minX, caixa.minY, caixa.maxX - caixa.minX, caixa.maxY - caixa.minY)
    const conjunto = new Container({ label: `bordas-${bloco.id}` })
    // Um conjunto de partículas só lê uma folha.
    for (const folha of new Set(particulas.map((p) => p.texture.source))) {
      const daFolha = new ParticleContainer({
        dynamicProperties: { position: false, vertex: false, rotation: false, uvs: false, color: false },
        particles: particulas.filter((p) => p.texture.source === folha),
        boundsArea: area,
      })
      // Pixi 8: as partículas dadas no construtor só vão para a placa depois deste aviso.
      daFolha.update()
      conjunto.addChild(daFolha)
    }
    no.addChild(conjunto)
    return { texto: bloco.p, trilhos, no: conjunto, quantas: particulas.length, caixa }
  }

  return {
    no,
    atualizar(blocos, grid, trilhos = []) {
      const vivos = new Set(blocos.map((b) => b.id))
      const trilhosPorBloco = new Map(trilhos.map((b) => [b.id, b]))
      for (const [id, antes] of naTela) if (grid !== gradeDaTela || !vivos.has(id)) soltar(id, antes)
      gradeDaTela = grid
      for (const bloco of blocos) {
        const antes = naTela.get(bloco.id)
        const emVolta = trilhosEmVolta(trilhosPorBloco, bloco.id)
        const textoDosTrilhos = emVolta.map((b) => `${b.id}:${b.p}`).join(' ')
        if (antes?.texto === bloco.p && antes.trilhos === textoDosTrilhos) continue
        if (antes !== undefined) soltar(bloco.id, antes)
        const novo = montar(bloco, grid, emVolta, textoDosTrilhos)
        if (novo === null) continue
        naTela.set(bloco.id, novo)
        mostrar(novo)
      }
    },
    ajustarAVista(nova) {
      vista = nova
      for (const bloco of naTela.values()) mostrar(bloco)
    },
    quantas: () => [...naTela.values()].reduce((soma, b) => soma + b.quantas, 0),
    pronto: () => atlas.pronto(),
    destruir() {
      for (const [id, bloco] of [...naTela]) soltar(id, bloco)
      if (!no.destroyed) no.destroy({ children: true })
      largar()
    },
  }
}
