/**
 * CONES, MARCAS E ONDAS PARA A JOGADORA (R0.3 de `docs/planos/imersao/ROTINA-ARQUITETURA.md`): o que a vida desenha
 * além da gente, como ela recebe. Tudo já cortado pela vista dela, como o `genteParaJogador`:
 *
 * - o CONE de um guarda só vai se ela vê o guarda (a ficha está na tela dela e o olho dele está à vista), e cada raio
 *   do cone para no primeiro ponto que ela não vê: nunca vai o cone inteiro, nem o pedaço atrás da névoa;
 * - a MARCA "?"/"!" só vai sobre a ficha que ela vê;
 * - a ONDA do barulho só leva as casas que ela vê agora, numa caixa cortada nelas; sem casa à vista, não vai.
 *
 * Nada sai do que ela não vê: guarda em sala secreta fechada, em zona oculta, sob teto, fora da visão, em outra cena
 * ou em camada apagada não manda cone, marca nem onda, e a mesa com ele escondido manda as mesmas mensagens que a
 * mesa sem ele (`net/hostSession.vidaSecreta.test.ts`). Puro: quem chama é `net/vidaNoHost.ts`.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { ConeDaFicha } from '../vida/cones'
import type { AvisosDaCena } from '../vida/tiro'
import { cellKeyAt, unveiledCellsOf } from '../concealBrush'
import { pointInRing } from '../floorContour'
import { POSICAO_POR_CASA } from './genteParaJogador'
import { activeConcealZones } from './salaSecreta'
import type { PlayerMapView } from './tiposDaVista'

/** Cada raio do cone é conferido a cada meia casa: o primeiro ponto que ela não vê corta o raio ali. */
const PASSO_DO_CORTE_CASAS = 0.5

/** O que vai no campo `vida` além da gente (cada um ausente = nada à vista). */
export interface AvisosDaVidaNoFio {
  /** `[ox, oy, x1, y1, ...]` em 1/16 de casa (inteiro), a ponta primeiro. */
  cones?: number[][]
  /** `[id da ficha, 0 = "?" | 1 = "!"]`. */
  marcas?: [tokenId: string, sinal: number][]
  /** `[coluna, linha, largura, alcance, ...custo de cada casa]`, o custo inteiro, `-1` = nada que ela veja ali. */
  ondas?: number[][]
}

export interface EntradaDaVidaParaJogador {
  cones: readonly ConeDaFicha[]
  avisos: AvisosDaCena
  /** As ondas que ela já recebeu (número da onda no mestre): cada onda vai uma vez só, na tela em que nasce. */
  ondaJaMandada: (id: number) => boolean
  /** O mapa do piso dela nesta cena (as zonas ocultas). */
  mapa: MapData
  /** O recorte dela agora: o mapa recortado (as fichas que ela vê), a visão, os tetos e as salas secretas fechadas. */
  vista: Pick<PlayerMapView, 'map' | 'vision' | 'roofs' | 'closedSecretRooms'>
  zonaReveladaAEla: (zoneId: string) => boolean
}

export interface VidaDaJogadoraAlemDaGente {
  avisos: AvisosDaVidaNoFio
  /** As ondas que foram nesta tela (para a sessão anotar como mandadas). */
  ondasMandadas: number[]
}

/** "Ela vê este ponto agora": a visão dela, menos teto, sala secreta fechada e zona oculta não revelada. */
export function pontoAVistaDela(e: Pick<EntradaDaVidaParaJogador, 'mapa' | 'vista' | 'zonaReveladaAEla'>): (p: RegionPoint) => boolean {
  const { vista } = e
  const zonas = activeConcealZones(e.mapa)
    .filter((zona) => !e.zonaReveladaAEla(zona.id))
    .map((zona) => ({ points: zona.points, reveladas: unveiledCellsOf(zona) }))
  return (p) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
    if (!vista.vision.some((anel) => anel.length >= 3 && pointInRing(p, anel))) return false
    if (vista.roofs.some((teto) => pointInRing(p, teto))) return false
    if (vista.closedSecretRooms.some((s) => pointInRing(p, s.points))) return false
    return !zonas.some((zona) => pointInRing(p, zona.points) && !zona.reveladas.has(cellKeyAt(p)))
  }
}

const noFio = (px: number, grid: number): number => Math.round((px * POSICAO_POR_CASA) / grid)

/**
 * Quanto o contorno do cone pode se afastar do original (em 1/16 de casa, 0,15 casa). Escada do R0.3, degrau 2: o arco
 * de 41 raios vira poucos pontos onde nada o corta, e o envio cabe em 1,5 KB.
 */
const FOLGA_DO_CONE = 2.4

function distanciaAoSegmento(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const comprimento = dx * dx + dy * dy
  const k = comprimento === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / comprimento))
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k))
}

/** O contorno do cone (no fio, a ponta primeiro) só com os pontos que se afastam mais que a folga da reta que os pula. */
function coneEnxuto(fio: readonly number[]): number[] {
  const n = fio.length / 2
  if (n <= 3) return [...fio]
  const x = (i: number): number => fio[i * 2] ?? 0
  const y = (i: number): number => fio[i * 2 + 1] ?? 0
  const sai = [x(0), y(0), x(1), y(1)]
  /** Os pontos entre `de` e `ate` ficam todos perto da reta de um ao outro. */
  const cabem = (de: number, ate: number): boolean => {
    for (let i = de + 1; i < ate; i += 1) if (distanciaAoSegmento(x(i), y(i), x(de), y(de), x(ate), y(ate)) > FOLGA_DO_CONE) return false
    return true
  }
  let ancora = 1
  while (ancora < n - 1) {
    let ate = ancora + 1
    while (ate + 1 < n && cabem(ancora, ate + 1)) ate += 1
    sai.push(x(ate), y(ate))
    ancora = ate
  }
  return sai
}

/** O cone cortado pela vista dela, no fio; `null` se não sobra cone. */
function coneCortado(cone: ConeDaFicha, ve: (p: RegionPoint) => boolean, grid: number): number[] | null {
  const [ox = Number.NaN, oy = Number.NaN] = cone.pontos
  if (!ve({ x: ox, y: oy })) return null
  const fio = [noFio(ox, grid), noFio(oy, grid)]
  const passo = PASSO_DO_CORTE_CASAS * grid
  for (let i = 2; i + 1 < cone.pontos.length; i += 2) {
    const px = cone.pontos[i] ?? ox
    const py = cone.pontos[i + 1] ?? oy
    const comprimento = Math.hypot(px - ox, py - oy)
    let ate = comprimento
    for (let d = passo; d < comprimento + passo; d += passo) {
      const k = Math.min(d, comprimento) / (comprimento || 1)
      if (ve({ x: ox + (px - ox) * k, y: oy + (py - oy) * k })) continue
      ate = Math.max(0, d - passo)
      break
    }
    const k = ate / (comprimento || 1)
    fio.push(noFio(ox + (px - ox) * k, grid), noFio(oy + (py - oy) * k, grid))
  }
  return fio.length >= 6 ? coneEnxuto(fio) : null
}

/** A onda só nas casas que ela vê, numa caixa cortada nelas; `null` se nenhuma casa à vista. */
function ondaCortada(onda: AvisosDaCena['ondas'][number]['onda'], ve: (p: RegionPoint) => boolean, grid: number): number[] | null {
  const vistas: number[] = []
  let c1 = Number.POSITIVE_INFINITY
  let c2 = Number.NEGATIVE_INFINITY
  let l1 = Number.POSITIVE_INFINITY
  let l2 = Number.NEGATIVE_INFINITY
  for (let i = 0; i < onda.custo.length; i += 1) {
    const custo = onda.custo[i] ?? Number.POSITIVE_INFINITY
    if (!(custo < onda.alcance)) continue
    const c = onda.coluna + (i % onda.largura)
    const l = onda.linha + Math.floor(i / onda.largura)
    if (!ve({ x: (c + 0.5) * grid, y: (l + 0.5) * grid })) continue
    vistas.push(i)
    c1 = Math.min(c1, c)
    c2 = Math.max(c2, c)
    l1 = Math.min(l1, l)
    l2 = Math.max(l2, l)
  }
  if (vistas.length === 0) return null
  const largura = c2 - c1 + 1
  const custos = new Array<number>(largura * (l2 - l1 + 1)).fill(-1)
  for (const i of vistas) {
    const c = onda.coluna + (i % onda.largura)
    const l = onda.linha + Math.floor(i / onda.largura)
    custos[(l - l1) * largura + (c - c1)] = Math.round(onda.custo[i] ?? 0)
  }
  return [c1, l1, largura, onda.alcance, ...custos]
}

export function vidaParaJogador(e: EntradaDaVidaParaJogador): VidaDaJogadoraAlemDaGente {
  const grid = e.mapa.grid
  const avisos: AvisosDaVidaNoFio = {}
  const ondasMandadas: number[] = []
  if (grid <= 0 || (e.cones.length === 0 && e.avisos.marcas.length === 0 && e.avisos.ondas.length === 0)) return { avisos, ondasMandadas }
  const ve = pontoAVistaDela(e)
  const fichasQueEla = new Map(e.vista.map.tokens.map((t) => [t.id, t]))
  const cones: number[][] = []
  for (const cone of e.cones) {
    if (!fichasQueEla.has(cone.tokenId)) continue
    const fio = coneCortado(cone, ve, grid)
    if (fio !== null) cones.push(fio)
  }
  // A ordem do mestre não conta nada: os cones vão em ordem de posição.
  cones.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0))
  if (cones.length > 0) avisos.cones = cones
  const marcas: [string, number][] = []
  for (const m of e.avisos.marcas) {
    const t = fichasQueEla.get(m.tokenId)
    if (t !== undefined && ve(t)) marcas.push([m.tokenId, m.sinal === '!' ? 1 : 0])
  }
  marcas.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  if (marcas.length > 0) avisos.marcas = marcas
  const ondas: number[][] = []
  for (const o of e.avisos.ondas) {
    if (e.ondaJaMandada(o.id)) continue
    const fio = ondaCortada(o.onda, ve, grid)
    if (fio === null) continue
    ondas.push(fio)
    ondasMandadas.push(o.id)
  }
  if (ondas.length > 0) avisos.ondas = ondas
  return { avisos, ondasMandadas }
}
