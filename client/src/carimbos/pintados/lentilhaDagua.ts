/**
 * LENTILHA-D'ÁGUA (22/12/2026): a nuvem de folhinhas redondas que cobre a água parada do brejo, do fosso e do tanque velho,
 * irmã de `folhasBoiando.ts`. Como lê a 25% de zoom: uma mancha verde-clara e rasgada em cima da água.
 *
 * São mais de mil folhinhas, e por isso não são peças: moram numa tabela e saem numa pintura só. São chatas de propósito: com a
 * luz de cima à esquerda em cada uma, a nuvem lia como ervilha. O que dá corpo a ela é o tom, que muda em manchas grandes, e a
 * beira, que rareia até sobrar uma folhinha solta aqui e outra ali.
 */
import { hash, limitar01, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASA = 56
const CASAS = 2
const MEIO = (CASAS * CASA) / 2

/** Da sombra à luz. */
const ESCADA: readonly Rgb[] = ['#4a7a3e', '#638f47', '#84a955', '#a9bf6e'].map(rgb)
/** O vão entre uma e outra, onde a nuvem é cheia, e o vulto dela na água. */
const VAO: Rgb = rgb('#2f5240')
const AFUNDADO: Rgb = rgb('#1f4a56')

/** As folhinhas moram numa grade, tortas dentro da casa delas; a segunda camada cai nos vãos da primeira. */
const PASSO = 2.1
const LADO = Math.ceil((2 * MEIO) / PASSO) + 2
const CAMADAS = 2
/** x, y, raio e tom de cada uma. */
const CAMPOS = 4

/** O quanto a nuvem cobre um ponto: abaixo de zero não há nada, em 1 é o miolo dela. */
type Nuvem = (x: number, y: number) => number

function nuvemDe(c: ContextoDoCarimbo): Nuvem {
  const sorte = sorteioDaPeca(c.semente, 7000)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  // Uma mancha grande e outras menores que se soltam dela, no comprido da nuvem.
  const manchas = Array.from({ length: 6 }, (_, i) => {
    const u = i === 0 ? -0.28 : -0.62 + 1.3 * ((i - 0.5 + 0.7 * (sorte(i, 1) - 0.5)) / 5)
    const v = i === 0 ? (sorte(0, 2) - 0.5) * 0.2 : (sorte(i, 2) - 0.5) * 0.9
    const raio = i === 0 ? 0.44 : 0.15 + 0.17 * sorte(i, 3)
    const aperta = Math.min(1, (0.93 - raio) / Math.hypot(u, v))
    return { x: (u * co - v * si) * aperta * CASA, y: (u * si + v * co) * aperta * CASA, raio: raio * CASA }
  })
  const [nx, ny] = [sorte(9, 1) * 50, sorte(9, 2) * 50]
  return (x, y) => {
    let cheia = -1
    for (const m of manchas) cheia = Math.max(cheia, 1 - Math.hypot(x - m.x, y - m.y) / m.raio)
    // A beira e as clareiras são compridas no rumo da água.
    const u = x * co + y * si
    const v = y * co - x * si
    const rasga = ruido(u * 0.045 + nx, v * 0.1 + ny) * 1.15 + ruido(u * 0.12 + ny, v * 0.22 + nx) * 0.75
    const beira = passoSuave(MEIO * 0.98, MEIO * 0.8, Math.hypot(x, y))
    return (cheia + rasga) * beira - (1 - beira)
  }
}

/** Sorteia as folhinhas uma vez, numa tabela: a pintura só olha as nove casas em volta do ponto. */
function semear(c: ContextoDoCarimbo, nuvem: Nuvem): Float32Array {
  const tabela = new Float32Array(CAMADAS * LADO * LADO * CAMPOS)
  for (let k = 0; k < CAMADAS; k += 1) {
    const s = 7100 + c.semente * CAMADAS + k
    for (let j = 0; j < LADO; j += 1) {
      for (let i = 0; i < LADO; i += 1) {
        const x = (i + k * 0.5 + 0.5 + 0.7 * (hash(i, j, s) - 0.5)) * PASSO - MEIO - PASSO
        const y = (j + k * 0.5 + 0.5 + 0.7 * (hash(j, i, s + 50) - 0.5)) * PASSO - MEIO - PASSO
        const cheia = nuvem(x, y)
        // Na beira da nuvem elas rareiam.
        if (hash(i + 97, j, s) > passoSuave(-0.3, 0.42, cheia)) continue
        const tom = 0.46 + 0.75 * ruido(x * 0.06 + s, y * 0.06) + 0.34 * (hash(i + 31, j + 17, s) - 0.5)
        tabela.set([x, y, 0.72 + 0.5 * hash(i, j + 97, s), tom], ((k * LADO + j) * LADO + i) * CAMPOS)
      }
    }
  }
  return tabela
}

function texturaDaLentilha(tabela: Float32Array, nuvem: Nuvem): Textura {
  return (_u, _v, x, y, _p, s) => {
    let alfa = 0
    let tom = 0
    for (let k = CAMADAS - 1; k >= 0 && alfa < 0.98; k -= 1) {
      const ci = Math.floor((x + MEIO + PASSO) / PASSO - k * 0.5)
      const cj = Math.floor((y + MEIO + PASSO) / PASSO - k * 0.5)
      for (let j = Math.max(0, cj - 1); j <= Math.min(LADO - 1, cj + 1); j += 1) {
        for (let i = Math.max(0, ci - 1); i <= Math.min(LADO - 1, ci + 1); i += 1) {
          const o = ((k * LADO + j) * LADO + i) * CAMPOS
          const raio = tabela[o + 2]
          if (raio === 0) continue
          const dx = x - tabela[o]
          const dy = y - tabela[o + 1]
          const longe = Math.sqrt(dx * dx + dy * dy)
          const cobre = limitar01((raio - longe) / 0.4 + 0.5)
          if (cobre <= 0) continue
          // A de cima esconde a de baixo: cada uma só pinta o que ainda está descoberto.
          const novo = cobre * (1 - alfa)
          tom += novo * (tabela[o + 3] + (0.13 * (dx * LUZ_X + dy * LUZ_Y)) / raio)
          alfa += novo
        }
      }
    }
    const cheia = nuvem(x, y)
    const vao = 0.72 * passoSuave(0.1, 0.6, cheia)
    const vulto = 0.4 * passoSuave(-0.05, 0.4, nuvem(x - 1.5, y - 1.4))
    const t = limitar01(alfa > 0 ? tom / alfa : 0) * (ESCADA.length - 1.001)
    const de = Math.floor(t)
    const total = 1 - (1 - alfa) * (1 - vao) * (1 - vulto)
    for (let q = 0; q < 3; q += 1) {
      const folha = ESCADA[de][q] + (ESCADA[de + 1][q] - ESCADA[de][q]) * (t - de)
      const embaixo = VAO[q] * vao + AFUNDADO[q] * vulto * (1 - vao)
      s[q] = (folha * alfa + embaixo * (1 - alfa)) / Math.max(1e-4, total)
    }
    s[5] = total
  }
}

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const nuvem = nuvemDe(c)
  const forma = { b: [-MEIO, -MEIO, MEIO, MEIO] as const, d: () => -MEIO }
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: ESCADA[1] }, { bisel: 0, contorno: 0, textura: texturaDaLentilha(semear(c, nuvem), nuvem) }))
}

export const carimbo = carimboPintado({ id: 'folhas-boiando-lentilha', nome: 'Lentilha-d’água', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

export const paleta: readonly Rgb[] = [...ESCADA, VAO, AFUNDADO]
