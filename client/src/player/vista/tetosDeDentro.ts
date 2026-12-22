/**
 * O TELHADO DE QUEM ESTÁ DENTRO (22/12/2026, item 20): a casa em que a ficha está continua coberta no que ela não
 * enxerga. É uma cópia do telhado da Sala, com o mesmo desenho, numa faixa que leva a máscara inversa da visão: onde a
 * ficha olha, a cópia não existe. Quem está fora nem recebe a marca (`RoomMeta.tetoAberto`, `lib/nevoa/tetosAbertos.ts`)
 * e segue com o telhado fechado de sempre.
 */
import { AlphaFilter, Container, Graphics, Rectangle } from 'pixi.js'
import { SOBRA_MINIMA_DO_TETO, sobraDoTeto } from '../../regras/coberturas'
import type { Region, RegionPoint } from '../../types/map'
import type { CoberturasDoMapa } from '../../types/mapa/coberturas'

export interface TetosDeDentro {
  /** A faixa inteira. Escondida enquanto não há telhado de dentro. */
  readonly camada: Container
  /** Onde o desenhista dos telhados põe as cópias; leva a máscara inversa `furo`. */
  readonly miolo: Container
  /** A visão de agora: divide a geometria de `visionMask`, sem conta nova por quadro. */
  readonly furo: Graphics
  /** A força do telhado, no conjunto: sem ela, a sombra apareceria por baixo da telha transparente. */
  readonly forca: AlphaFilter
  quantos: number
}

/** O TELHADO DE DENTRO: a visão dela e o ajuste da cena. Ausente ou desligado = a casa abre inteira. */
export interface PedidoDosTetosDeDentro {
  readonly vision: readonly (readonly RegionPoint[])[]
  readonly telhado: CoberturasDoMapa['telhado']
}

const DE_DENTRO = 'dentro:'
/** O beiral e a sombra passam do contorno da Sala: esta folga, em casas, cabe os dois. */
const FOLGA_DO_BEIRAL = 2

/** O id da cópia: outro telhado para o desenhista, ao lado do fechado da mesma Sala, que ainda pode estar sumindo. */
export const idDoTetoDeDentro = (salaId: string): string => DE_DENTRO + salaId
/** A Sala de um telhado do desenhista, seja o de fora ou a cópia de dentro. */
export const salaDoTelhado = (id: string): string => (id.startsWith(DE_DENTRO) ? id.slice(DE_DENTRO.length) : id)

export function criarTetosDeDentro(visionMask: Graphics): TetosDeDentro {
  const camada = new Container()
  camada.label = 'tetosDeDentro'
  camada.eventMode = 'none'
  camada.visible = false
  const miolo = new Container()
  const forca = new AlphaFilter({ alpha: 1, resolution: 'inherit' })
  forca.enabled = false
  camada.filters = [forca]
  const furo = new Graphics(visionMask.context)
  camada.addChild(miolo, furo)
  return { camada, miolo, furo, forca, quantos: 0 }
}

/** As Salas de que ela está dentro com alguma parte fora da vista. A sala toda à vista abre inteira, sem lasca na borda. */
export function salasDeDentro(regions: readonly Region[], pedido: PedidoDosTetosDeDentro | undefined): Region[] {
  if (pedido?.telhado?.ligado !== true) return []
  return regions.filter((r) => r.room?.tetoAberto === true && r.points.length >= 3 && sobraDoTeto(r.points, pedido.vision) >= SOBRA_MINIMA_DO_TETO)
}

/** O retângulo das Salas com a folga, em px do mapa. */
function areaDasSalas(salas: readonly Region[], folga: number): Rectangle {
  const xs = salas.flatMap((s) => s.points.map((p) => p.x))
  const ys = salas.flatMap((s) => s.points.map((p) => p.y))
  const [x, y] = [Math.min(...xs) - folga, Math.min(...ys) - folga]
  return new Rectangle(x, y, Math.max(...xs) + folga - x, Math.max(...ys) + folga - y)
}

/** Mostra a faixa com os telhados de `salas`. A máscara inversa pede algum polígono de visão; sem nenhum, a casa fica coberta. */
export function ajustarTetosDeDentro(tetos: TetosDeDentro, salas: readonly Region[], pedido: PedidoDosTetosDeDentro | undefined, grid: number): void {
  tetos.quantos = salas.length
  tetos.camada.visible = salas.length > 0
  // Sem a área dada, o Pixi mede o quadro do filtro pela máscara como se ela não fosse inversa: ficaria só com o que a
  // ficha vê, justo onde não há telhado.
  tetos.camada.filterArea = salas.length > 0 ? areaDasSalas(salas, FOLGA_DO_BEIRAL * grid) : undefined
  const comVisao = salas.length > 0 && (pedido?.vision ?? []).some((poligono) => poligono.length >= 3)
  if (comVisao) tetos.miolo.setMask({ mask: tetos.furo, inverse: true })
  else tetos.miolo.mask = null
  tetos.furo.visible = comVisao
  const forca = (pedido?.telhado?.forca ?? 100) / 100
  tetos.forca.alpha = forca
  tetos.forca.enabled = forca < 1
}
