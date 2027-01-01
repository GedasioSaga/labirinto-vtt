import { BufferImageSource, Container, Particle, ParticleContainer, Rectangle, Texture } from 'pixi.js'
import { amostrasNosAneis, boxRings } from '../../lib/nevoa/caixas'
import { medidaDoModelo, TORRE, contornoVisto, lugarDaVista } from '../../regras/cidade/modelos'
import { casasDoMapa } from '../../regras/cidade/paredes'
import { roomHasRoof } from '../../lib/roomOps'
import type { PortaDeFora } from '../../lib/telhado/portasDeFora'
import type { PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaVista } from '../../types/mapa/cidade'
import { tintaDoLembrado } from '../../pixi/mapaDePenumbra'
import { prefersReducedMotion } from './constantes'
import { criarVeuDasObras } from './veuDasObras'

/**
 * O TELHADO LEMBRADO (P45). Os telhados vão por cima da névoa, porque a casa vem inteira; sem isto a que ela só lembra
 * ficava tão clara quanto a que ela vê. Um véu por casa, na mesma tinta do chão lembrado, que sai de cima da que está à
 * vista. A conta é toda da tela dela, com o que o recorte já trouxe: a casa está à vista pela mesma régua do recorte
 * (`contornoVisto`). A MURALHA (P32) tem o véu dela peça por peça: o da torre é redondo, e o do trecho para na beira da torre.
 * O dos monumentos (P57) é outro, `veuDasObras.ts`: eles têm o contorno deles, e ficam uns em cima dos outros.
 */
export interface VeuDosTelhados {
  readonly no: Container
  /** `brilho`: o do lembrado, das preferências dela. `abertos`: os prédios de telhado aberto, sempre a mesma lista enquanto forem os mesmos. */
  atualizar: (map: MapData, visao: RegionPoint[][], brilho: number, abertos: readonly PredioDaObra[]) => void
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
  const vistas = (map.casasVistas ?? []).filter((c) => perto.has(c.id) && amostrasNosAneis(contornoVisto(lugarDaVista(c), grade), aneis).length > 0)
  return new Set(vistas.map((c) => c.id))
}

/** O círculo da torre e, no canto, um pedaço cheio: o lote das partículas só aceita uma textura. */
const LADO_DO_RECORTE = 128
const CHEIO = 8
let recortes: { readonly cheio: Texture; readonly redondo: Texture } | null = null

function recortesDoVeu(): { readonly cheio: Texture; readonly redondo: Texture } {
  if (recortes !== null) return recortes
  const largura = LADO_DO_RECORTE + CHEIO
  const pixels = new Uint8Array(largura * LADO_DO_RECORTE * 4)
  for (let y = 0; y < LADO_DO_RECORTE; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      const meio = LADO_DO_RECORTE / 2
      const cobre = x >= LADO_DO_RECORTE ? 1 : Math.min(1, Math.max(0, meio - Math.hypot(x + 0.5 - meio, y + 0.5 - meio)))
      pixels.fill(Math.round(cobre * 255), (y * largura + x) * 4, (y * largura + x) * 4 + 4)
    }
  }
  const source = new BufferImageSource({ resource: pixels, width: largura, height: LADO_DO_RECORTE, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' })
  recortes = {
    // Longe da borda do pedaço cheio: a mistura com o vizinho clarearia a beira.
    cheio: new Texture({ source, frame: new Rectangle(LADO_DO_RECORTE + 2, 2, CHEIO - 4, LADO_DO_RECORTE - 4) }),
    redondo: new Texture({ source, frame: new Rectangle(0, 0, LADO_DO_RECORTE, LADO_DO_RECORTE) }),
  }
  return recortes
}

interface FormaDoVeu {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly d: number
  readonly redondo: boolean
}

/** Até onde a torre ainda está na linha do trecho, em casas. */
const NA_LINHA = 0.6

/** O trecho sem o pedaço que está debaixo das torres que ela conhece: dois véus no mesmo lugar escureceriam em dobro. */
function formaDoVeu({ c: [x, y, giro, modelo], m }: CasaVista, torres: readonly CasaVista[]): FormaDoVeu {
  if (m === undefined) return { x, y, w: medidaDoModelo(modelo)[0], d: medidaDoModelo(modelo)[1], redondo: false }
  const [tipo, comprimento, largura] = m
  if (tipo === TORRE) return { x, y, w: comprimento, d: comprimento, redondo: true }
  const [ux, uy] = [Math.cos(giro), Math.sin(giro)]
  let [de, ate] = [-comprimento / 2, comprimento / 2]
  for (const { c: [tx, ty], m: daTorre } of torres) {
    const [dx, dy] = [tx - x, ty - y]
    const onde = dx * ux + dy * uy
    const raio = (daTorre?.[1] ?? 0) / 2
    if (Math.abs(dy * ux - dx * uy) > NA_LINHA || onde + raio <= de || onde - raio >= ate) continue
    if (onde < 0) de = Math.max(de, onde + raio)
    else ate = Math.min(ate, onde - raio)
  }
  const meio = (de + ate) / 2
  return { x: x + ux * meio, y: y + uy * meio, w: Math.max(0, ate - de), d: largura, redondo: false }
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
  const obras = criarVeuDasObras(pedir)
  no.addChild(obras.no)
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
    const torres = casas.filter((c) => c.m?.[0] === TORRE)
    const comMuro = casas.some((c) => c.m !== undefined)
    veus = casas.map((casa) => {
      const { id, c: [, , rotation] } = casa
      const { x, y, w, d, redondo } = formaDoVeu(casa, torres)
      const texture = comMuro ? recortesDoVeu()[redondo ? 'redondo' : 'cheio'] : Texture.WHITE
      return { casa, particula: new Particle({ texture, x, y, anchorX: 0.5, anchorY: 0.5, rotation, scaleX: w / texture.width, scaleY: d / texture.height, tint: cor, alpha: antes.get(id) ?? 0 }) }
    })
    lote?.destroy()
    lote = null
    if (veus.length === 0) return
    lote = new ParticleContainer({ texture: veus[0].particula.texture, dynamicProperties: { position: false, rotation: false, vertex: false, uvs: false, color: false } })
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
    atualizar(map, visao, brilho, abertos) {
      const jaEsta = cena !== map.id || prefersReducedMotion()
      no.scale.set(map.gradeDasCasas ?? map.grid)
      obras.atualizar(map, visao, abertos, corDaTinta(brilho), jaEsta)
      const agora = [map.casasVistas, map.gradeDasCasas, map.grid, visao, brilho]
      if (agora.every((v, i) => v === desenhado[i])) return
      const mudouOLote = map.casasVistas !== desenhado[0] || brilho !== desenhado[4]
      desenhado = agora
      parar()
      if (mudouOLote) refazer((map.casasVistas ?? []).filter((c) => c.o === undefined), corDaTinta(brilho))
      // A cena que abre já nasce no tom certo.
      levar(aVistaAgora(map, visao), jaEsta)
      cena = map.id
    },
    destruir() {
      parar()
      obras.destruir()
    },
  }
}
