/**
 * O MATO E AS PEDRAS do relevo: nascem do chão que está na cena e de um sorteio de lugar que não usa a semente do mapa. Os dois
 * lados da mesa chegam ao mesmo mato sem nada viajar. Onde falta uma vizinha conhecida não nasce nada: um enfeite nunca conta o
 * que há do outro lado. Puro.
 */
import { ruido } from '../../regras/caverna/ruido'
import { lugarDoEnfeite, sorteDoEnfeite } from '../../regras/relevo/lugarDosEnfeites'
import type { RelevoParaPintar } from './cenaDaPintura'
import type { NomeDaPeca } from './pecas'
import { AREIA, CINZA, GELO, GRAMA, NEVE, PEDRA, TERRA, VULCANICA } from './rocha'

export interface Enfeite {
  readonly nome: NomeDaPeca
  readonly x: number
  readonly y: number
  readonly z: number
  readonly tam: number
  readonly giro: number
  readonly luz: number
  /** Raio da sombra redonda, e o quanto a peça é alta. */
  readonly raio: number
  readonly alto: number
  /** Quanto a peça perde de cor: o verde do programa, para ficar no ar da pedra; a pedra em chão de vulcão, toda. */
  readonly calma: number
}

/** `[raio da sombra, altura]` de cada família de peça. */
const ALTO: Readonly<Record<string, readonly [number, number]>> = { copa: [1.35, 2.2], pinheiro: [1.05, 2.6], nevado: [1, 2.4], moita: [0.6, 0.4], pedra1: [0.85, 0.5], pedra2: [0.4, 0.3], pedra3: [0.4, 0.3], arenito0: [0.95, 0.5], arenito1: [0.38, 0.3] }
const VERDES = ['copa', 'pinheiro', 'moita', 'tufo']
const NADA: readonly [number, number] = [0, 0]

/** O bloco em que os enfeites são sorteados juntos, em quadrados. */
export const BLOCO_DE_ENFEITES = 16
/** Até onde uma peça passa do lugar em que nasceu. */
export const ALCANCE_DO_ENFEITE = 5
/** A meia medida do controle é o mato do protótipo. */
const MEIO = 0.5
const PERTO_DA_PONTE = 2

/** Quanto escurece a pedra solta em chão de vulcão: a do programa é clara e tem musgo. */
const LUZ_DA_PEDRA_QUEIMADA = 0.5

function enfeite(nome: NomeDaPeca, x: number, y: number, z: number, tam: number, giro: number, luz: number, queimado: boolean): Enfeite {
  const familia = nome.slice(0, -1)
  const [raio, alto] = ALTO[nome] ?? ALTO[familia] ?? NADA
  const daQueima = queimado && familia === 'pedra'
  return { nome, x, y, z, tam, giro, luz: daQueima ? luz * LUZ_DA_PEDRA_QUEIMADA : luz, raio: raio * tam, alto: alto * tam, calma: daQueima ? 1 : VERDES.includes(familia) ? 0.4 : 0 }
}

/** O que nasce no bloco `(bi, bj)`, dos mais baixos aos mais altos. */
export function enfeitesDoBloco({ L, A, H, face, pass, mato, conhecido, pontes, cara }: RelevoParaPintar, bi: number, bj: number): Enfeite[] {
  const o: Enfeite[] = []
  const vezes = cara.mato / MEIO
  if (vezes <= 0) return o
  const olha = (x: number, y: number): number => {
    const i = Math.floor(x * 2)
    const j = Math.floor(y * 2)
    return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i
  }
  const pontas = pontes.flatMap((p) => [p.a, p.b])
  for (let j = bj * BLOCO_DE_ENFEITES; j < Math.min(A / 2, (bj + 1) * BLOCO_DE_ENFEITES); j += 1) {
    for (let i = bi * BLOCO_DE_ENFEITES; i < Math.min(L / 2, (bi + 1) * BLOCO_DE_ENFEITES); i += 1) {
      const s = (k: number): number => sorteDoEnfeite(i, j, k)
      const [x, y] = lugarDoEnfeite(i, j)
      const q = olha(x, y)
      if (q < 0 || mato[q] === 0 || face[q] === 1 || pass[q] !== 0) continue
      const h = H[q]
      const m = mato[q]
      let [cai, sobe, muda, encosta] = [0, 0, false, false]
      let [escuro, rente] = [false, false]
      for (let k = 0; k < 8 && !escuro; k += 1) {
        for (const d of [0.6, 1.3, 2.2, 3.1]) {
          const v = olha(x + Math.cos(k * 0.785) * d, y + Math.sin(k * 0.785) * d)
          if (v < 0) continue
          if (conhecido !== null && conhecido[v] === 0) {
            escuro = true
            break
          }
          // Copa que chega até a beira tapa justo a pedra clara que diz qual é o lado alto.
          if (H[v] < h) rente = true
          if (d > 3) continue
          if (H[v] < h) cai = Math.max(cai, 3 - d)
          if (face[v] === 1 && H[v] === h) sobe = Math.max(sobe, 3 - d)
          if (d < 2 && mato[v] !== m) muda = true
          if (d < 2 && pass[v] !== 0) encosta = true
        }
      }
      if (escuro || pontas.some(([px, py]) => Math.hypot(px - x, py - y) < PERTO_DA_PONTE)) continue
      const bosque = ruido(x * 0.085 + 3, y * 0.085 + 8) + ruido(x * 0.24, y * 0.24) * 0.4
      const t = s(3) / vezes
      const giro = s(4) * Math.PI * 2
      const por = (nome: NomeDaPeca, tam: number, luz = 1): void => void o.push(enfeite(nome, x, y, h, tam, giro, luz, m === VULCANICA || m === CINZA))
      const escolhe = (lista: readonly NomeDaPeca[]): NomeDaPeca => lista[Math.floor(s(5) * lista.length)]
      const pedras: readonly NomeDaPeca[] = m === AREIA ? ['arenito0', 'arenito1'] : ['pedra1', 'pedra2', 'pedra2', 'pedra4', 'pedra4']
      // No pé da face cai pedra e cresce mato: é o que dá a escala da parede.
      if (sobe > 0.8) {
        if (t < 0.24) por(escolhe(pedras), 0.4 + s(6) * 0.6, 0.86)
        else if (t < 0.46 && m === GRAMA) por(escolhe(['moita0', 'moita1', 'tufo0', 'moita0']), 0.8 + s(6) * 0.6, 0.86)
        continue
      }
      if (cai > 0) {
        if (m === GRAMA && t < 0.13) por(escolhe(['moita0', 'moita1', 'tufo0', 'raiz0', 'raiz1', 'moita2']), 0.7 + s(6) * 0.5)
        else if (t < 0.17) por(escolhe(pedras), 0.4 + s(6) * 0.5)
        continue
      }
      if (muda || encosta) {
        if (t < 0.1) por(escolhe(m === GRAMA ? ['tufo0', 'moita0', 'pedra4', 'pedra2'] : ['pedra4', 'pedra4', 'pedra2']), 0.6 + s(6) * 0.4)
        continue
      }
      if (m === GRAMA) {
        if (bosque > 0.14 && t < 0.34 && !rente) por(escolhe(['copa0', 'copa1', 'copa2', 'copa0', 'copa3', 'pinheiro0', 'pinheiro1', 'copa4']), 0.68 + s(6) * 0.4)
        else if (t < 0.085) por(escolhe(['tufo0', 'tufo1', 'tufo0', 'tufo1', 'pedra4', 'moita1', 'moita0', 'pedra2']), 0.8 + s(6) * 0.6)
      } else if (m === NEVE || m === GELO) {
        if (m === NEVE && bosque > 0.12 && t < 0.16 && !rente) por('nevado0', 0.8 + s(6) * 0.5)
        else if (t < 0.03) por('pedra2', 0.6 + s(6) * 0.5)
      } else if (m === PEDRA || m === VULCANICA || m === CINZA) {
        if (t < 0.05) por(escolhe(['pedra2', 'pedra4', 'pedra1', 'pedra5', 'pedra3']), 0.5 + s(6) * 0.6)
        else if (t < 0.058 && bosque > 0.1) por(escolhe(['nua0', 'nua1']), 0.5 + s(6) * 0.3)
      } else if (t < 0.03) por(m === TERRA ? 'pedra4' : escolhe(pedras), 0.45 + s(6) * 0.5)
    }
  }
  return o.sort((a, b) => a.alto - b.alto || a.y - b.y)
}
