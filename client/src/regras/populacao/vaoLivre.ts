import { aguaNoPonto } from '../../lib/agua/forma'
import { aguaDasRegioes } from '../../lib/agua/regiaoDeAgua'
import { papelDaParede } from '../../lib/caminhamento/malha'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import { dentroDaSala, noPedaco, type SalaDaVida } from '../../lib/vida/sala'
import type { MapData, Prop } from '../../types/map'
import { ehRenteAoPiso } from '../interior/rentesAoPiso'
import { copasDaCidade, pecasDaCidade } from './rua/pecasDaCidade'

/*
 * O VÃO LIVRE (30/12/2026, saiu de `bancasDaFeira.ts`): o que já ocupa o chão de uma Sala ou de uma rua, para as bancas da feira e os enfeites
 * da festa não caírem em parede, porta, objeto, ficha, pino, escada, água nem no chafariz da cidade. Pura.
 */

/** O chão que fica livre diante de cada porta, dos dois lados dela, em casas: quem sai de casa contorna a banca. */
const LIVRE_NA_PORTA_CASAS = 2

export interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** O trecho de `a` a `b` toca a caixa (Liang-Barsky). */
function trechoNaCaixa(a: { x: number; y: number }, b: { x: number; y: number }, c: Caixa): boolean {
  let [entra, sai] = [0, 1]
  const eixos = [[b.x - a.x, a.x - c.x1, c.x2 - a.x], [b.y - a.y, a.y - c.y1, c.y2 - a.y]] as const
  for (const [d, doComeco, ateOFim] of eixos) {
    if (Math.abs(d) < 1e-9) {
      if (doComeco < 0 || ateOFim < 0) return false
      continue
    }
    const [t1, t2] = [-doComeco / d, ateOFim / d]
    entra = Math.max(entra, Math.min(t1, t2))
    sai = Math.min(sai, Math.max(t1, t2))
  }
  return entra <= sai
}

export const seTocam = (a: Caixa, b: Caixa): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

/** A caixa reta que o objeto ocupa, com o giro dele. */
export function caixaDoObjeto(p: Prop): Caixa {
  const giro = ((p.rotation ?? 0) * Math.PI) / 180
  const [cos, sen] = [Math.abs(Math.cos(giro)), Math.abs(Math.sin(giro))]
  const [mx, my] = [(p.width * cos + p.height * sen) / 2, (p.width * sen + p.height * cos) / 2]
  return { x1: p.x - mx, y1: p.y - my, x2: p.x + mx, y2: p.y + my }
}

/** As caixas do que está no chão de um piso: objetos, fichas, pinos, escadas e as peças que a cidade de telhados pinta. O que é rente ao piso não conta. */
export function caixasDoPiso(map: MapData, piso: number): Caixa[] {
  const doPiso = mapaDoPiso(map, piso)
  return [
    ...doPiso.props.filter((p) => p.mobilia === undefined || !ehRenteAoPiso(p.mobilia)).map(caixaDoObjeto),
    ...doPiso.tokens.map((t) => ({ x1: t.x - (t.size * map.grid) / 2, y1: t.y - (t.size * map.grid) / 2, x2: t.x + (t.size * map.grid) / 2, y2: t.y + (t.size * map.grid) / 2 })),
    ...doPiso.pins.map((p) => ({ x1: p.x - map.grid / 2, y1: p.y - map.grid / 2, x2: p.x + map.grid / 2, y2: p.y + map.grid / 2 })),
    // O chafariz e as barracas, e as copas das árvores.
    ...copasDaCidade(map, piso),
    ...pecasDaCidade(map, piso).map(({ contorno }) => ({ x1: Math.min(...contorno.map(([x]) => x)), y1: Math.min(...contorno.map(([, y]) => y)), x2: Math.max(...contorno.map(([x]) => x)), y2: Math.max(...contorno.map(([, y]) => y)) })),
    ...doPiso.stairs.flatMap((e) => e.segments.map((s) => ({ x1: Math.min(s.x1, s.x2) - e.stepWidth / 2, y1: Math.min(s.y1, s.y2) - e.stepWidth / 2, x2: Math.max(s.x1, s.x2) + e.stepWidth / 2, y2: Math.max(s.y1, s.y2) + e.stepWidth / 2 }))),
  ]
}

/** O que não pode ficar debaixo do que se põe, num piso: paredes e portas (abertas também), o que barra, objetos, fichas, pinos e escadas. */
export function ocupado(map: MapData, sala: SalaDaVida): (c: Caixa) => boolean {
  const doPiso = mapaDoPiso(map, sala.piso)
  const { points } = sala.sala
  const trechos = [
    ...[...doPiso.walls, ...sala.barreiras].map((w) => ({ a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } })),
    // A beira da rua são as casas dela (`vaoNaRua`), e não a caixa.
    ...(sala.rua !== undefined ? [] : points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]
      return b === undefined ? [] : [{ a, b }]
    })),
  ]
  const caixas = caixasDoPiso(map, sala.piso)
  const aguas = (map.aguas ?? []).filter((a) => pisoDe(a) === sala.piso)
  const naRegiaoDeAgua = aguaDasRegioes(map.regions, sala.piso)
  const naAgua = (x: number, y: number): boolean => aguaNoPonto(aguas, map.grid, x, y) !== null || naRegiaoDeAgua?.(x, y) === true
  const temAgua = aguas.length > 0 || naRegiaoDeAgua !== null
  return (c) =>
    trechos.some(({ a, b }) => trechoNaCaixa(a, b, c)) ||
    caixas.some((o) => seTocam(o, c)) ||
    (temAgua && [c.x1, (c.x1 + c.x2) / 2, c.x2].some((x) => [c.y1, (c.y1 + c.y2) / 2, c.y2].some((y) => naAgua(x, y))))
}

/**
 * O chão diante de cada porta do piso, a trancada também: a banca ali fecharia a casa. A secreta é parede (`papelDaParede`): deixar um vão
 * diante dela contaria à jogadora que ela existe.
 */
export function frenteDasPortas(map: MapData, piso: number): Caixa[] {
  const longe = LIVRE_NA_PORTA_CASAS * map.grid
  return mapaDoPiso(map, piso).walls.flatMap((w) => {
    const papel = papelDaParede(w)
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if ((papel !== 'porta' && papel !== 'trancada') || comprimento === 0) return []
    const [mx, my] = [(Math.abs(w.y2 - w.y1) / comprimento) * longe, (Math.abs(w.x2 - w.x1) / comprimento) * longe]
    return [{ x1: Math.min(w.x1, w.x2) - mx, y1: Math.min(w.y1, w.y2) - my, x2: Math.max(w.x1, w.x2) + mx, y2: Math.max(w.y1, w.y2) + my }]
  })
}

/**
 * A banca rente à beira tapa uma boca: o beco que desemboca atrás dela, coberto de ponta a ponta. A boca que passa da banca para um dos lados
 * não conta, porque ali sobra a casa livre em volta.
 */
export function tapaUmaBoca(chao: (c: Caixa) => boolean, { x1, y1, x2 }: Caixa, grid: number): boolean {
  const meia = grid / 2
  let [fechou, naBoca] = [false, false]
  for (let x = x1 - meia; x < x2 + grid; x += grid) {
    if (y1 >= meia && !chao({ x1: x, y1: y1 - meia, x2: x, y2: y1 + meia / 2 })) naBoca = fechou
    else if (naBoca) return true
    else fechou = true
  }
  return false
}

/** O vão está todo no lugar, e no pedaço pintado se a zona só tem um: um ponto por meia casa. */
export function vaoNaRua(sala: SalaDaVida, { x1, y1, x2, y2 }: Caixa): boolean {
  const meia = sala.grid / 2
  for (let y = y1 + meia / 2; y < y2; y += meia) for (let x = x1 + meia / 2; x < x2; x += meia) if (!dentroDaSala(sala, { x, y }) || !noPedaco(sala, { x, y })) return false
  return true
}
