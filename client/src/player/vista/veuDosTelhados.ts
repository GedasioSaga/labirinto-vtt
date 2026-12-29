import { Container, Particle, ParticleContainer, Texture } from 'pixi.js'
import { amostrasNosAneis, boxRings } from '../../lib/nevoa/caixas'
import { MODELOS, contornoVisto } from '../../regras/cidade/modelos'
import { casasDoMapa } from '../../regras/cidade/paredes'
import { roomHasRoof } from '../../lib/roomOps'
import type { PortaDeFora } from '../../lib/telhado/portasDeFora'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaVista } from '../../types/mapa/cidade'
import { tintaDoLembrado } from '../../pixi/mapaDePenumbra'
import { prefersReducedMotion } from './constantes'

/**
 * O TELHADO LEMBRADO (P45). Os telhados vão por cima da névoa, porque a casa vem inteira; sem isto a que ela só lembra
 * ficava tão clara quanto a que ela vê. Um véu por casa, na mesma tinta do chão lembrado, que sai de cima da que está à
 * vista. A conta é toda da tela dela, com o que o recorte já trouxe: a casa está à vista pela mesma régua do recorte
 * (`contornoVisto`).
 */
export interface VeuDosTelhados {
  readonly no: Container
  /** `brilho`: o do lembrado, das preferências dela. */
  atualizar: (map: MapData, visao: RegionPoint[][], brilho: number) => void
  destruir: () => void
}

const TROCA_MS = 180
const TOM_CHEIO = 0xffffff

interface VeuDaCasa {
  readonly casa: CasaVista
  readonly particula: Particle
}

function aVistaAgora(map: MapData, visao: RegionPoint[][]): ReadonlySet<string> {
  const cidade = casasDoMapa(map)
  const aneis = boxRings(visao)
  if (cidade === null || aneis.length === 0) return new Set()
  const perto = new Set(aneis.flatMap((a) => cidade.indice.perto([a.minX, a.minY, a.maxX, a.maxY])).map((c) => c.lugar))
  const grade = map.gradeDasCasas ?? map.grid
  const vistas = (map.casasVistas ?? []).filter(({ id, c: [x, y, giro, modelo] }) => perto.has(id) && amostrasNosAneis(contornoVisto({ x, y, giro, modelo }, grade), aneis).length > 0)
  return new Set(vistas.map((c) => c.id))
}

/** A folga para fora do telhado da Sala e os pontos por lado: a parede segura o olhar em cima da linha (a mesma régua de `contornoVisto`). */
const FOLGA_DA_SALA_EM_CASAS = 0.15
const AMOSTRAS_POR_LADO = 4

function contornoDaSala(pontos: readonly RegionPoint[], grid: number): RegionPoint[] {
  const area = pontos.reduce((soma, p, i) => {
    const q = pontos[(i + 1) % pontos.length]
    return soma + p.x * q.y - q.x * p.y
  }, 0)
  const folga = Math.sign(area) * FOLGA_DA_SALA_EM_CASAS * grid
  return pontos.flatMap((p, i) => {
    const q = pontos[(i + 1) % pontos.length]
    const lado = Math.hypot(q.x - p.x, q.y - p.y)
    if (lado === 0) return []
    const [fx, fy] = [((q.y - p.y) / lado) * folga, (-(q.x - p.x) / lado) * folga]
    return Array.from({ length: AMOSTRAS_POR_LADO }, (_, k) => {
      const t = (k + 0.5) / AMOSTRAS_POR_LADO
      return { x: p.x + (q.x - p.x) * t + fx, y: p.y + (q.y - p.y) * t + fy }
    })
  })
}

/**
 * AS SALAS ENTRE OS TELHADOS DA CIDADE (29/12/2026): a casa que se abriu virou Sala, e o telhado dela é o das Salas
 * (`telhadosRenderer.ts`), sem o véu daqui. Na tela que tem telhados da cidade, a que ela só lembra escurece como as vizinhas.
 */
export function salasSoLembradas(map: Pick<MapData, 'regions' | 'grid' | 'casasVistas' | 'quintalVisto'>, visao: RegionPoint[][]): ReadonlySet<string> {
  if (map.casasVistas === undefined && map.quintalVisto === undefined) return new Set()
  const aneis = boxRings(visao)
  return new Set(map.regions.flatMap((r) => (roomHasRoof(r.room) && r.points.length >= 3 && amostrasNosAneis(contornoDaSala(r.points, map.grid), aneis).length === 0 ? [r.id] : [])))
}

/** A porta por cima do telhado anda com o tom dele, por id da parede. A do telhado de tom cheio não entra na lista. */
export function tintasDasPortas(portas: readonly PortaDeFora[], aVista: ReadonlySet<string>, tintaDe: (sala: string) => number): ReadonlyMap<string, number> {
  return new Map(
    portas.flatMap(({ parede, salaIds }): [string, number][] => {
      // Entre duas casas, vale a mais clara: basta uma à vista para a porta estar.
      const tinta = Math.max(...salaIds.filter((id) => aVista.has(id)).map(tintaDe))
      return Number.isFinite(tinta) && tinta !== TOM_CHEIO ? [[parede.id, tinta]] : []
    }),
  )
}

export const corDaTinta = (brilho: number): number => tintaDoLembrado(brilho).reduce((cor, canal) => cor * 256 + Math.round(canal * 255), 0)

export function criarVeuDosTelhados(pedir: () => void): VeuDosTelhados {
  const no = new Container({ label: 'veuDosTelhados' })
  let lote: ParticleContainer | null = null
  let veus: VeuDaCasa[] = []
  let desenhado: readonly unknown[] = []
  let cena = ''
  let quadro: number | null = null

  function parar(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
  }

  /** Uma partícula por casa; a que já existia guarda a opacidade em que estava. */
  function refazer(casas: readonly CasaVista[], cor: number): void {
    const antes = new Map(veus.map((v) => [v.casa.id, v.particula.alpha]))
    veus = casas.map((casa) => {
      const { id, c: [x, y, rotation, modelo] } = casa
      const [w, d] = MODELOS[modelo]
      return { casa, particula: new Particle({ texture: Texture.WHITE, x, y, anchorX: 0.5, anchorY: 0.5, rotation, scaleX: w / Texture.WHITE.width, scaleY: d / Texture.WHITE.height, tint: cor, alpha: antes.get(id) ?? 0 }) }
    })
    lote?.destroy()
    lote = null
    if (veus.length === 0) return
    lote = new ParticleContainer({ texture: Texture.WHITE, dynamicProperties: { position: false, rotation: false, vertex: false, uvs: false, color: false } })
    lote.blendMode = 'multiply'
    lote.addParticle(...veus.map((v) => v.particula))
    no.addChild(lote)
  }

  function levar(aVista: ReadonlySet<string>, jaEsta: boolean): void {
    const mudam = veus.map(({ casa, particula }) => ({ particula, de: particula.alpha, ate: aVista.has(casa.id) ? 0 : 1 })).filter((m) => m.de !== m.ate)
    if (mudam.length === 0) return
    const por = (t: number): void => {
      for (const { particula, de, ate } of mudam) particula.alpha = de + (ate - de) * t
      lote?.update()
      pedir()
    }
    if (jaEsta) {
      por(1)
      return
    }
    const comeco = performance.now()
    const passo = (): void => {
      const t = Math.min(1, (performance.now() - comeco) / TROCA_MS)
      por(1 - (1 - t) ** 3)
      quadro = t < 1 ? requestAnimationFrame(passo) : null
    }
    quadro = requestAnimationFrame(passo)
  }

  return {
    no,
    atualizar(map, visao, brilho) {
      const agora = [map.casasVistas, map.gradeDasCasas, map.grid, visao, brilho]
      if (agora.every((v, i) => v === desenhado[i])) return
      const mudouOLote = map.casasVistas !== desenhado[0] || brilho !== desenhado[4]
      desenhado = agora
      parar()
      if (mudouOLote) refazer(map.casasVistas ?? [], corDaTinta(brilho))
      no.scale.set(map.gradeDasCasas ?? map.grid)
      // A cena que abre já nasce no tom certo.
      levar(aVistaAgora(map, visao), cena !== map.id || prefersReducedMotion())
      cena = map.id
    },
    destruir: parar,
  }
}
