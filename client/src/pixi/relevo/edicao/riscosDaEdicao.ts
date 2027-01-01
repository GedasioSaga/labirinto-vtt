/** OS RISCOS DE QUEM MEXE NUMA FORMA PRONTA: a linha do andar que está na mão, a forma acompanhando o arrasto e as alças. */
import { mapearVoltas, encherVoltas, type CelulasNaCaixa, type Volta } from '../../../regras/formaDoTraco/voltas'
import { voltasDasCelulas } from '../../../regras/caverna/previa'
import { comprimento, type Ponto } from '../../../regras/cidade/contas'
import { andaresDa } from '../../../regras/relevo/aMao/andares'
import { celulasDaParte, linhaDaForma, type ParteDaForma } from '../../../regras/relevo/aMao/contorno'
import { fioDoRio } from '../../../regras/relevo/agua'
import type { FormaDoRelevo } from '../../../types/mapa/relevo'
import { LATAO } from '../../bairro/riscos'
import { fechada, linha, naTela, riscar, tracejado, type PenaDoRelevo } from '../penaDoRelevo'
import type { Alca } from './alcasDaForma'

const TINTA = 0x17130e
const CLARO = 0xfffaee

/** O contorno sem os dentes das células, em quadrados: é assim que o olho lê a beira. */
export function semDentes(c: CelulasNaCaixa): Ponto[][] {
  const [dx, dy] = [c.i0 / 2, c.j0 / 2]
  return voltasDasCelulas(c, (q) => c.dentro[q] === 1, [0, 0, c.L / 2, c.A / 2]).map((volta) => volta.map(([x, y]): Ponto => [x + dx, y + dy]))
}

const prontos = new WeakMap<FormaDoRelevo, Map<ParteDaForma, readonly Volta[]>>()
/** As linhas de uma parte da forma. A forma não muda depois de feita: a conta sai uma vez. */
export function contornosDaParte(f: FormaDoRelevo, parte: ParteDaForma): readonly Volta[] {
  const dela = prontos.get(f) ?? new Map<ParteDaForma, readonly Volta[]>()
  prontos.set(f, dela)
  const pronto = dela.get(parte)
  if (pronto !== undefined) return pronto
  const celulas = celulasDaParte(f, parte)
  const voltas = celulas === null ? [] : semDentes(celulas)
  dela.set(parte, voltas)
  return voltas
}

const pares = (xy: readonly number[]): Ponto[] => Array.from({ length: xy.length / 2 }, (_, k): Ponto => [xy[k * 2], xy[k * 2 + 1]])

/** O andar que os pontos puxam, por cima do contorno da forma inteira. */
export function riscarParte(pena: PenaDoRelevo, voltas: readonly Volta[]): void {
  for (const volta of voltas) pena.g.poly(naTela(volta, pena.grade), true).fill({ color: LATAO, alpha: 0.14 })
  riscar(pena, () => {
    for (const volta of voltas) linha(pena, fechada(volta))
  }, CLARO, 2)
}

/** O contorno como ficaria se ele soltasse agora. */
export const riscarPuxada = (pena: PenaDoRelevo, voltas: readonly Volta[]): void => riscarParte(pena, semDentes(encherVoltas(voltas)))

/** O rio, a escada ou a ponte com a linha nova. */
export function riscarLinha(pena: PenaDoRelevo, f: FormaDoRelevo, pontos: readonly Ponto[]): void {
  if (!('largura' in f)) return
  const fio = f.tipo === 'rio' ? pares(fioDoRio([...pontos])) : pontos
  linha(pena, fio)
  pena.g.stroke({ width: f.largura * pena.grade, color: LATAO, alpha: 0.4, cap: f.tipo === 'rio' ? 'round' : 'butt', join: 'round' })
  riscar(pena, () => linha(pena, fio), CLARO, 2)
}

/** A forma inteira acompanhando a mão: levada, girada ou esticada. */
export function riscarLevada(pena: PenaDoRelevo, f: FormaDoRelevo, leva: (p: Ponto) => Ponto): void {
  const daForma = linhaDaForma(f)
  if (daForma !== null) {
    riscarLinha(pena, f, daForma.map(leva))
    return
  }
  const partes: readonly ParteDaForma[] = f.tipo === 'montanha' ? andaresDa(f).map((_, n) => n) : [null]
  for (const parte of partes) {
    const voltas = mapearVoltas(contornosDaParte(f, parte), leva)
    for (const volta of voltas) pena.g.poly(naTela(volta, pena.grade), true).fill({ color: LATAO, alpha: 0.12 })
    riscar(pena, () => {
      for (const volta of voltas) linha(pena, fechada(volta))
    }, CLARO, 2)
  }
}

export function riscarCaixa(pena: PenaDoRelevo, [ax, ay]: Ponto, [bx, by]: Ponto): void {
  const cantos: Ponto[] = [[ax, ay], [bx, ay], [bx, by], [ax, by]]
  pena.g.poly(naTela(cantos, pena.grade), true).fill({ color: LATAO, alpha: 0.12 })
  riscar(pena, () => tracejado(pena, fechada(cantos), 6, 11), LATAO, 1.5)
}

// ---------------------------------------------------------------- as alças

const mesmaAlca = (a: Alca | null, b: Alca): boolean => a !== null && JSON.stringify(a) === JSON.stringify(b)

/** A alça debaixo do mouse cresce: é o aviso de que dá para pegar. */
export function riscarAlcas({ g, z, grade }: PenaDoRelevo, lugares: readonly { readonly alca: Alca; readonly onde: Ponto }[], comDedo: Alca | null): void {
  for (const { alca, onde } of lugares) {
    const [x, y] = [onde[0] * grade, onde[1] * grade]
    const maior = mesmaAlca(comDedo, alca) ? 1.35 : 1
    if (alca.tipo === 'ponto') g.circle(x, y, 6 * maior * z).fill(CLARO).stroke({ width: 2 * z, color: TINTA })
    else if (alca.tipo === 'meio') g.circle(x, y, 4 * maior * z).fill(LATAO).stroke({ width: 1.5 * z, color: TINTA })
    else if (alca.tipo === 'canto') g.rect(x - 5.5 * maior * z, y - 5.5 * maior * z, 11 * maior * z, 11 * maior * z).fill(LATAO).stroke({ width: 2 * z, color: TINTA })
    else {
      const r = 11 * maior * z
      g.circle(x, y, r).fill(LATAO).stroke({ width: 2 * z, color: TINTA })
      if (alca.tipo === 'giro') riscarGiro(g, x, y, r * 0.52, z)
      else riscarCruz(g, x, y, r * 0.62, z)
    }
  }
}

function riscarGiro(g: PenaDoRelevo['g'], x: number, y: number, r: number, z: number): void {
  const [de, ate] = [-Math.PI * 0.35, Math.PI * 1.25]
  g.moveTo(x + Math.cos(de) * r, y + Math.sin(de) * r).arc(x, y, r, de, ate).stroke({ width: 2 * z, color: TINTA, cap: 'round' })
  const [px, py] = [x + Math.cos(de) * r, y + Math.sin(de) * r]
  g.moveTo(px - 4 * z, py - 0.5 * z).lineTo(px + 0.5 * z, py).lineTo(px + 1.5 * z, py - 4.5 * z).stroke({ width: 2 * z, color: TINTA, cap: 'round', join: 'round' })
}

function riscarCruz(g: PenaDoRelevo['g'], x: number, y: number, r: number, z: number): void {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { // `as const`: quatro pares, e não listas de número de qualquer tamanho
    const [px, py] = [x + dx * r, y + dy * r]
    g.moveTo(x, y).lineTo(px, py)
    g.moveTo(px - dx * 3 * z - dy * 2.6 * z, py - dy * 3 * z - dx * 2.6 * z).lineTo(px, py).lineTo(px - dx * 3 * z + dy * 2.6 * z, py - dy * 3 * z + dx * 2.6 * z)
  }
  g.stroke({ width: 1.8 * z, color: TINTA, cap: 'round', join: 'round' })
}

/** De ponta a ponta, em quadrados: o que o canto mostra enquanto estica. */
export const dizerTamanho = (largura: number, altura: number): string => `${Math.round(Math.abs(largura)).toLocaleString('pt-BR')} x ${Math.round(Math.abs(altura)).toLocaleString('pt-BR')} quadrados`
export const longeDe = ([ax, ay]: Ponto, [bx, by]: Ponto): number => comprimento(ax - bx, ay - by)
