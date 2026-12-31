/**
 * A LAVA QUE CLAREIA (29/12/2026): `Agua.brilhoDaLava` espalha luzes de brasa pela lava. Nada vai no fio: o mestre conta pela água inteira, e
 * a página da jogadora, só pelo pedaço que o recorte dela trouxe. Cada ponto sai da malha fixa do mundo e do sorteio do lugar dele: descobrir
 * mais lava não muda as luzes que já estavam longe dali. É só desenho: não abre a visão de ninguém. Pura.
 */
import { caixaDaAgua, curvaGuardada, pontoNaAgua } from '../../lib/agua/forma'
import { corteDoRio, noTrechoSeco, noTrechoSecoDoRecorte } from '../../lib/agua/comporta'
import { liquidoDa } from '../../lib/agua/dados'
import type { Agua, Light, MapData, RegionPoint } from '../../types/map'
import { rochaNoPonto, rochasDoMapa } from '../caverna/paredes'
import { sorte } from '../cidade/contas'

/** Em casas do mapa. */
const PASSO = 0.5
const DISTANCIA = 3
const ALCANCE = 5
const POR_AGUA = 12
const POR_CENA = 48
/** Com o brilho em 100. */
const FORCA_CHEIA = 0.85
const COR = '#ff8a3c'

interface Guardada {
  readonly grid: number
  readonly rocha: unknown
  /** Onde a comporta corta a lava, em px do rio. */
  readonly corte: number | undefined
  readonly luzes: readonly Light[]
}
const guardadas = new WeakMap<Agua, Guardada>()
const SEM_LUZES: readonly Light[] = []

/** As luzes da lava deste mapa. `aguas` = as do andar que está na tela. */
export function luzesDaLava(aguas: readonly Agua[] | undefined, map: MapData, piso: number): readonly Light[] {
  const acesas = lavaAcesa(aguas)
  if (acesas === null) return SEM_LUZES
  const rocha = rochasDoMapa(map)
  return acesas.filter(clareia).flatMap((agua) => {
    const antes = guardadas.get(agua)
    const corte = corteDoRio(agua, map.props, map.grid)?.s
    if (antes !== undefined && antes.grid === map.grid && antes.rocha === rocha && antes.corte === corte) return antes.luzes
    const luzes = daAgua(agua, map, piso)
    guardadas.set(agua, { grid: map.grid, rocha, corte, luzes })
    return luzes
  }).slice(0, POR_CENA)
}

const clareia = (agua: Agua): boolean => (agua.brilhoDaLava ?? 0) > 0 && liquidoDa(agua) === 'lava'

/** As águas, se alguma clareia: é o que, mudando, refaz as luzes delas. */
export const lavaAcesa = (aguas: readonly Agua[] | undefined): readonly Agua[] | null => (aguas !== undefined && aguas.some(clareia) ? aguas : null)

function daAgua(agua: Agua, map: MapData, piso: number): readonly Light[] {
  const { grid } = map
  // O trecho que a comporta secou virou crosta: não clareia.
  const corte = corteDoRio(agua, map.props, grid)
  const secou = ({ x, y }: RegionPoint): boolean => (agua.recorte === undefined ? noTrechoSeco(agua, corte, grid, x, y) : noTrechoSecoDoRecorte(agua, x, y))
  const pontos = (agua.tipo === 'rio' ? aoLongoDoRio(agua, grid) : pelaArea(agua, grid)).filter((p) => !rochaNoPonto(map, p, piso) && !secou(p))
  const sorteados = pontos.map((p) => ({ p, vez: sorte(Math.round((p.x / grid) * 4), Math.round((p.y / grid) * 4)) })).sort((a, b) => a.vez - b.vez || a.p.x - b.p.x || a.p.y - b.p.y)
  const postas: RegionPoint[] = []
  for (const { p } of sorteados) {
    if (postas.length >= POR_AGUA) break
    if (postas.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= DISTANCIA * grid)) postas.push(p)
  }
  return postas.map((p): Light => ({
    id: `lava:${agua.id}:${Math.round(p.x)},${Math.round(p.y)}`,
    ...p,
    radius: ALCANCE * grid,
    color: COR,
    intensity: (FORCA_CHEIA * (agua.brilhoDaLava ?? 0)) / 100,
    ritmo: { tipo: 'brasa', velocidade: 'lenta', minimo: 72 },
    porCimaDoRelevo: true,
  }))
}

/** Os pontos da malha que caem na lava do lago. */
function pelaArea(agua: Agua, grid: number): RegionPoint[] {
  const { recorte } = agua
  const pontos: RegionPoint[] = []
  if (recorte === undefined) {
    const { x0, y0, x1, y1 } = caixaDaAgua(agua, grid)
    for (let v = Math.floor(y0 / grid / PASSO); v * PASSO * grid <= y1; v += 1) {
      for (let u = Math.floor(x0 / grid / PASSO); u * PASSO * grid <= x1; u += 1) {
        const p = { x: (u + 0.5) * PASSO * grid, y: (v + 0.5) * PASSO * grid }
        if (pontoNaAgua(agua, grid, p.x, p.y)) pontos.push(p)
      }
    }
    return pontos
  }
  const lado = recorte.celula
  for (const chave of recorte.celulas ?? []) {
    const [col, lin] = chave.split(',').map(Number)
    for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const p = { x: (col + u) * lado, y: (lin + v) * lado }
      if (doLadoDaLava(p, recorte.margens ?? [], lado)) pontos.push(p)
    }
  }
  return pontos
}

/** A célula do recorte pode ter só um canto de lava: perto da margem, quem diz é o lado dela. */
function doLadoDaLava({ x, y }: RegionPoint, margens: readonly (readonly number[])[], lado: number): boolean {
  // O canto oposto de uma célula que a margem só arranha fica a mais de um lado dela.
  const longe = lado * 1.5
  let perto = longe
  let empate = 0
  let deCa = 1
  for (const m of margens) {
    for (let k = 0; k + 3 < m.length; k += 2) {
      const [ax, ay, dx, dy] = [m[k], m[k + 1], m[k + 2] - m[k], m[k + 3] - m[k + 1]]
      const comprido = dx * dx + dy * dy
      if (comprido === 0 || Math.abs(x - ax) > longe + Math.abs(dx) || Math.abs(y - ay) > longe + Math.abs(dy)) continue
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / comprido))
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t)
      if (d > perto + 1e-6) continue
      // O contorno anda com a área positiva (`areaComSinal`): do lado de dentro o produto também é. Na quina empatam dois trechos:
      // vale o que o ponto olha mais de frente.
      const passa = (dx * (y - ay) - dy * (x - ax)) / Math.sqrt(comprido)
      if (d < perto - 1e-6 || Math.abs(passa) > empate) {
        empate = Math.abs(passa)
        deCa = passa
      }
      perto = Math.min(perto, d)
    }
  }
  return deCa > 0
}

/** Pontos pelo meio do rio, contados desde a nascente: o trecho que ela conhece acha os mesmos do mestre. */
function aoLongoDoRio(agua: Agua, grid: number): RegionPoint[] {
  const trechos = agua.recorte === undefined ? [{ s0: 0, pontos: curvaGuardada(agua, grid) }] : (agua.recorte.trechos ?? [])
  const passo = PASSO * grid
  return trechos.flatMap(({ s0, pontos }) => {
    const achados: RegionPoint[] = []
    let andado = s0
    for (let k = 0; k + 3 < pontos.length; k += 2) {
      const [ax, ay, dx, dy] = [pontos[k], pontos[k + 1], pontos[k + 2] - pontos[k], pontos[k + 3] - pontos[k + 1]]
      const comprido = Math.hypot(dx, dy)
      for (let s = Math.ceil(andado / passo) * passo; s < andado + comprido; s += passo) achados.push({ x: ax + (dx * (s - andado)) / comprido, y: ay + (dy * (s - andado)) / comprido })
      andado += comprido
    }
    return achados
  })
}
