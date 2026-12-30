/**
 * A MURETA DO CANHÃO (26/12/2026): a peça na torre ou na muralha atira por cima da mureta dela. A primeira parede do caminho,
 * se passa a até 3 casas da peça, é a do cômodo em que ela está e deixa o tiro reto sair; as de depois seguram. A distância
 * é da peça até a PAREDE, no ponto mais perto dela, e não o comprimento do tiro: o tiro inclinado, que cruza a parede da
 * torre lá na quina, sai como o de frente. Na casa grande a parede do outro lado da sala fica longe da peça e segura.
 *
 * A porta fechada à vista não é mureta: a bala bate nela e a arromba. A porta secreta é parede dos dois lados (no mapa do
 * mestre e no da jogadora), então a tela dela nunca diz qual das duas é.
 */
import { MIN_HIT_DISTANCE, PARALLEL_EPSILON, trechoSegura, type Segment } from '../lib/linhaDeVisao'
import type { Prop } from '../types/map'
import type { Ponto } from './canhao'

/** Até onde a parede ainda é a do cômodo da peça, em casas, da beira da peça ao ponto mais perto da parede. */
export const MURETA_CASAS = 3
/** Duas salas coladas têm cada uma a sua parede na mesma linha, e a quina junta duas: contam como uma só. */
export const ESPESSURA_DA_MURETA_CASAS = 0.6
/** A parede desenhada em pedaços, ou com uma porta aberta no meio, é uma parede só: o vão entre dois pedaços vai até isto. */
const VAO_NA_PAREDE_CASAS = 2
/** Quanto a ponta de um pedaço pode sair da linha do outro, em casas, e os dois ainda serem a mesma parede. */
const FORA_DA_LINHA_CASAS = 0.1

/** Um trecho que segura a bala. */
export interface TrechoDoTiro extends Segment {
  /** A porta fechada que ela arromba. */
  readonly porta?: true
  /** A boca já está do lado de fora da parede (a peça atravessa a muralha): a mureta já ficou para trás. */
  readonly jaFora?: true
  /** É parede do cômodo da peça (`marcarMureta`): a primeira no caminho deixa a bala sair. */
  readonly daPeca?: true
}

type Peca = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>

/** A distância de `p` ao trecho, em px. */
function ateOTrecho(p: Ponto, s: Segment): number {
  const vx = s.x2 - s.x1
  const vy = s.y2 - s.y1
  const l2 = vx * vx + vy * vy
  const t = l2 === 0 ? 0 : Math.min(Math.max(((p.x - s.x1) * vx + (p.y - s.y1) * vy) / l2, 0), 1)
  return Math.hypot(p.x - s.x1 - vx * t, p.y - s.y1 - vy * t)
}

/** A distância de `p` à linha do trecho, sem fim para os dois lados, em px. */
function ateALinha(p: Ponto, s: Segment): number {
  const longe = Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
  return longe === 0 ? Math.hypot(p.x - s.x1, p.y - s.y1) : Math.abs((s.x2 - s.x1) * (p.y - s.y1) - (s.y2 - s.y1) * (p.x - s.x1)) / longe
}

/** A distância da beira da peça ao ponto mais perto da parede, em px; 0 = a parede corta a peça. */
function daPecaAteAParede(peca: Peca, s: Segment): number {
  const giro = -((peca.rotation ?? 0) * Math.PI) / 180
  const naPeca = (x: number, y: number): Ponto => ({
    x: (x - peca.x) * Math.cos(giro) - (y - peca.y) * Math.sin(giro),
    y: (x - peca.x) * Math.sin(giro) + (y - peca.y) * Math.cos(giro),
  })
  const a = naPeca(s.x1, s.y1)
  const b = naPeca(s.x2, s.y2)
  const trecho: Segment = { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  const w = peca.width / 2
  const h = peca.height / 2
  // Quem corta a peça de lado a lado cruza uma das diagonais dela.
  if (cruzamentos({ x: -w, y: -h }, { x: w, y: h }, [trecho]).length > 0 || cruzamentos({ x: w, y: -h }, { x: -w, y: h }, [trecho]).length > 0) return 0
  const daPonta = (p: Ponto) => Math.hypot(Math.max(Math.abs(p.x) - w, 0), Math.max(Math.abs(p.y) - h, 0))
  return Math.min(daPonta(a), daPonta(b), ...[[-w, -h], [w, -h], [w, h], [-w, h]].map(([x = 0, y = 0]) => ateOTrecho({ x, y }, trecho)))
}

/** `b` continua `a`: na mesma linha, com um vão pequeno entre as pontas. */
function mesmaParede(a: Segment, b: Segment, grid: number): boolean {
  const fora = FORA_DA_LINHA_CASAS * grid
  if (ateALinha({ x: b.x1, y: b.y1 }, a) > fora || ateALinha({ x: b.x2, y: b.y2 }, a) > fora) return false
  return Math.min(ateOTrecho({ x: b.x1, y: b.y1 }, a), ateOTrecho({ x: b.x2, y: b.y2 }, a)) <= VAO_NA_PAREDE_CASAS * grid
}

/** Marca as paredes do cômodo da peça: as que passam a até `MURETA_CASAS` dela e os pedaços que as continuam. */
export function marcarMureta(paredes: readonly TrechoDoTiro[], peca: Peca, grid: number): TrechoDoTiro[] {
  const dela = new Set(paredes.filter((s) => daPecaAteAParede(peca, s) <= MURETA_CASAS * grid))
  // O `Set` cresce enquanto se anda nele: o pedaço que entra também procura quem o continua.
  for (const a of dela) for (const b of paredes) if (!dela.has(b) && mesmaParede(a, b, grid)) dela.add(b)
  return paredes.map((s) => (dela.has(s) ? { ...s, daPeca: true } : s))
}

interface Cruzamento {
  readonly d: number
  readonly trecho: TrechoDoTiro
}

/** Cada parede que a reta de `de` até `ate` cruza, da mais perto para a mais longe, em px. */
function cruzamentos(de: Ponto, ate: Ponto, paredes: readonly TrechoDoTiro[]): Cruzamento[] {
  const dx = ate.x - de.x
  const dy = ate.y - de.y
  const longe = Math.hypot(dx, dy)
  if (longe < MIN_HIT_DISTANCE) return []
  const lista: Cruzamento[] = []
  for (const s of paredes) {
    // A janela que só segura o olhar de longe não segura a bala; nem a beira do relevo, a de quem atira do alto.
    if (s.soDePerto !== undefined || !trechoSegura(s, 0, 'olho', de)) continue
    const ex = s.x2 - s.x1
    const ey = s.y2 - s.y1
    const denom = dx * ey - dy * ex
    if (Math.abs(denom) < PARALLEL_EPSILON) continue
    const t = ((s.x1 - de.x) * ey - (s.y1 - de.y) * ex) / denom
    const u = ((s.x1 - de.x) * dy - (s.y1 - de.y) * dx) / denom
    if (t * longe > MIN_HIT_DISTANCE && t <= 1 && u >= 0 && u <= 1) lista.push({ d: t * longe, trecho: s })
  }
  return lista.sort((a, b) => a.d - b.d)
}

/** A que distância da boca, em px, a bala para a caminho de `ate`; `null` = nada a segura. */
export function distanciaAteQuemSegura(boca: Ponto, ate: Ponto, paredes: readonly TrechoDoTiro[], grid: number): number | null {
  const longe = Math.hypot(ate.x - boca.x, ate.y - boca.y)
  const noCaminho = (d: number): Ponto => ({ x: boca.x + ((ate.x - boca.x) * d) / longe, y: boca.y + ((ate.y - boca.y) * d) / longe })
  /** Onde a bala já saiu do cômodo da peça. */
  let saiu: { readonly d: number; readonly em: Ponto } | null = null
  for (const { d, trecho } of cruzamentos(boca, ate, paredes)) {
    if (trecho.porta === true) return d
    if (saiu === null && trecho.jaFora !== true) {
      if (trecho.daPeca !== true) return d
      saiu = { d, em: noCaminho(d) }
      continue
    }
    saiu ??= { d: 0, em: boca }
    // A parede colada na mureta é a mesma mureta. Medida de través, para valer também no tiro inclinado.
    if (d - saiu.d > MURETA_CASAS * grid || ateALinha(saiu.em, trecho) > ESPESSURA_DA_MURETA_CASAS * grid) return d
  }
  return null
}
