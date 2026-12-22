/**
 * NINHO DE GALHOS visto de cima (22/12/2026, família "Gosma, carne e ninho" do item 16 do goal): a roda de gravetos
 * pontudos onde se põem os ovos de `ovoDeBicho.ts`. É chão para eles: vai sempre por baixo.
 *
 * Como lê a 25% de zoom: uma roda castanha de beira espinhuda com uma cova escura no meio. A roda é uma rosca, clara no
 * lombo do lado da luz e na parede de dentro do lado de lá; quem diz "ninho", e não "coroa", são as pontas que escapam e a
 * cama de fios finos que cruza o fundo da cova.
 *
 * É uma folha só: cento e tantos gravetos com uma peça cada um custavam cinco vezes mais. A folha pergunta, em cada ponto,
 * que graveto passa por cima e quais fazem sombra nele, do de cima para o de baixo. Um fundo castanho liso por baixo da
 * roda inteira foi tentado e jogado fora: ele aparecia em volta dos gravetos e o ninho lia como um bolo com palitos.
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import type { Forma, Ponto } from './formas'
import { contato, ruido } from './motor'
import type { MontarMovel } from './contexto'
import { limitar, liso } from './apoioDoBarcoENavio'
import { cobrir } from './apoioDoMarBravo'
import { firme, norma } from './apoioDaGosmaECarne'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'

/** A pegada em que o ninho é desenhado (px): 1,8 x 1,8 casa. */
export const PEGADA_DO_NINHO: Ponto = [100.8, 100.8]
/** A altura para a sombra do chão, em casas: rasa, para o ovo pousar em cima. */
export const ALTURA_DO_NINHO_DE_GALHOS = 0.16

const VOLTA = Math.PI * 2
/** O raio do lombo da roda, o da cova e até onde uma ponta chega, em px. */
const RODA = 32
const COVA = 21
const PONTA_MAIS_LONGE = 49

/** Um graveto: dois pedaços que se encontram num joelho, grosso no pé e em ponta na outra. */
interface Graveto {
  readonly pontos: readonly [Ponto, Ponto, Ponto]
  readonly raios: readonly [number, number, number]
  /** O degrau de partida dele na escada de tons: o de cima é mais claro. */
  readonly tom: number
}

/** A cama: fios finos que cruzam o fundo da cova de uma beira à outra. */
function sortearCama(sem: number): Graveto[] {
  return Array.from({ length: 30 }, (_, i): Graveto => {
    const sorte = (q: number): number => hash(i, q, sem + 5)
    const a = VOLTA * sorte(1)
    const b = a + Math.PI + (sorte(2) - 0.5) * 2.4
    const [longe, cheio] = [COVA + 3, 0.62 + 0.42 * sorte(3)]
    const [ax, ay, bx, by] = [Math.cos(a) * longe, Math.sin(a) * longe, Math.cos(b) * longe, Math.sin(b) * longe]
    const lado = 9 * (sorte(4) - 0.5)
    const [dx, dy] = [bx - ax, by - ay]
    const m = norma(dx, dy) + 1e-6
    return { pontos: [[ax, ay], [(ax + bx) / 2 - (dy / m) * lado, (ay + by) / 2 + (dx / m) * lado], [bx, by]], raios: [cheio, cheio, cheio * 0.7], tom: 0.35 + 1.1 * sorte(5) }
  })
}

/** As camadas da roda, da que encosta no chão à do lombo: quantos gravetos, o tom e o comprimento. */
const CAMADAS: readonly (readonly [quantos: number, tom: number, longo: number])[] = [[44, 1.3, 42], [38, 2.1, 40], [30, 2.9, 38]]

function sortearRoda(sem: number): Graveto[] {
  return CAMADAS.flatMap(([quantos, tom, longo], k) =>
    Array.from({ length: quantos }, (_, i): Graveto => {
      const sorte = (q: number): number => hash(i + k * 100, q, sem)
      const onde = ((i + 0.8 * sorte(1)) / quantos) * VOLTA
      const raio = RODA + (sorte(2) - 0.5) * 13
      // Deitado ao longo da roda, um pouco para fora ou para dentro; um em cada três escapa de vez.
      const foge = sorte(3) < 0.33 ? 0.95 : 0.32
      const sentido = sorte(4) < 0.5 ? -1 : 1
      const rumo = onde + (sentido * Math.PI) / 2 + (sorte(5) - 0.5) * 2 * foge
      const comprimento = longo * (0.62 + 0.62 * sorte(6))
      const [mx, my] = [Math.cos(onde) * raio, Math.sin(onde) * raio]
      // Dobrado para o lado do meio, para abraçar a roda.
      const curva = sentido * (0.16 + 0.3 * sorte(7))
      const cabe = ([x, y]: Ponto): Ponto => {
        const r = norma(x, y)
        const alvo = limitar(r, COVA - 1 + 5 * sorte(8), PONTA_MAIS_LONGE)
        return [(x / r) * alvo, (y / r) * alvo]
      }
      const grosso = 1.1 + 0.9 * sorte(9)
      return {
        pontos: [cabe([mx - Math.cos(rumo - curva) * comprimento * 0.42, my - Math.sin(rumo - curva) * comprimento * 0.42]), [mx, my], cabe([mx + Math.cos(rumo + curva) * comprimento * 0.58, my + Math.sin(rumo + curva) * comprimento * 0.58])],
        raios: [grosso * 0.8, grosso, 0.22],
        tom: tom + (sorte(10) - 0.5) * 1.3,
      }
    }),
  )
}

/** Um pedaço reto de graveto, com o número dele na pilha. */
interface Pedaco {
  readonly ax: number
  readonly ay: number
  readonly dx: number
  readonly dy: number
  readonly l2: number
  readonly ra: number
  readonly afina: number
  readonly tom: number
  readonly numero: number
}

function pedacosDe(gravetos: readonly Graveto[]): Pedaco[] {
  return gravetos.flatMap(({ pontos, raios, tom }, numero) =>
    [0, 1].map((i): Pedaco => {
      const [[ax, ay], [bx, by]] = [pontos[i], pontos[i + 1]]
      const [dx, dy] = [bx - ax, by - ay]
      return { ax, ay, dx, dy, l2: dx * dx + dy * dy || 1e-9, ra: raios[i], afina: raios[i + 1] - raios[i], tom, numero }
    }),
  )
}

const MEDIDA = { lado: 0, u: 0 }

/** A distância até o pedaço. Onde o ponto cai nele fica em `MEDIDA`: a conta roda milhões de vezes por desenho. */
function medir(p: Pedaco, x: number, y: number): number {
  const px = x - p.ax
  const py = y - p.ay
  let h = (px * p.dx + py * p.dy) / p.l2
  h = h < 0 ? 0 : h > 1 ? 1 : h
  const qx = px - p.dx * h
  const qy = py - p.dy * h
  const raio = p.ra + p.afina * h
  const longe = Math.sqrt(qx * qx + qy * qy)
  MEDIDA.lado = (p.dx * py - p.dy * px >= 0 ? longe : -longe) / raio
  MEDIDA.u = h
  return longe - raio
}

const CELA = 5
/** Px que a sombra de um graveto corre no de baixo, e a distância em que ela já não chega. */
const CORRE = 2.2
const SEM_SOMBRA = CORRE + 1.2

/** Os pedaços que passam perto de cada célula, do de cima para o de baixo. */
function porCelas(pedacos: readonly Pedaco[], meio: number): (x: number, y: number) => readonly Pedaco[] {
  const n = Math.ceil((2 * meio) / CELA)
  const alem = CELA * Math.SQRT1_2 + SEM_SOMBRA
  const celas = Array.from({ length: n * n }, (_, k) => {
    const [cx, cy] = [((k % n) + 0.5) * CELA - meio, (Math.floor(k / n) + 0.5) * CELA - meio]
    return pedacos.filter((p) => medir(p, cx, cy) < alem).sort((a, b) => b.numero - a.numero)
  })
  const nada: readonly Pedaco[] = []
  return (x, y) => {
    const [i, j] = [Math.floor((x + meio) / CELA), Math.floor((y + meio) / CELA)]
    return i < 0 || j < 0 || i >= n || j >= n ? nada : celas[j * n + i]
  }
}

const DEGRAUS_DO_GALHO = [0.58, 0.78, 1, 1.26, 1.54, 1.82]
const TOM_MAIS_CLARO = DEGRAUS_DO_GALHO.length - 1

/** O ninho de galhos, sem ovo: a roda trançada, com pontas que escapam, e a cova com a cama de fios. */
export const montarNinhoDeGalhos: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_NINHO, (alvo) => {
    const madeira = c.m.galho.rgb
    const escada = DEGRAUS_DO_GALHO.map((k): Rgb => [Math.min(232, madeira[0] * k + 4), Math.min(232, madeira[1] * k + 2), Math.min(232, madeira[2] * k + 6)])
    const luz = luzNaCoisa(c.giro, 0)
    const m = norma(luz[0], luz[1])
    const [ux, uy] = [luz[0] / m, luz[1] / m]
    const perto = porCelas(pedacosDe([...sortearCama(13), ...sortearRoda(13)]), 52.5)
    const chao: Forma = { b: [-42, -42, 42, 42], d: (x, y) => norma(x, y) - 38 }
    alvo.sombras.push(contato(chao, 0.3), { forma: chao, z: 9, forca: 0.32, suave: 2.4 })
    alvo.partes.push(
      c.peca({ b: [-50.4, -50.4, 50.4, 50.4], d: () => -99 }, liso(escada[2]), {
        bisel: 0,
        contorno: 0,
        textura: (_u, _v, x, y, _p, s, escala) => {
          s[5] = 0
          const longe = norma(x, y) + 1e-6
          // A rosca: do lombo para fora ela cai para o chão, do lombo para dentro cai para a cova.
          const rosca = (limitar((longe - RODA) / 10, -1, 1) * (x * ux + y * uy)) / longe
          let falta = 1
          let sombra = 0
          let r = 0
          let g = 0
          let b = 0
          for (const p of perto(x, y)) {
            const d = medir(p, x, y)
            const dele = firme(d, escala)
            if (dele > 0) {
              const { lado: q, u } = MEDIDA
              const norma = Math.sqrt(p.l2)
              const naLuz = (-p.dy * ux + p.dx * uy) / norma
              const redondo = Math.sqrt(1 - Math.min(0.98, q * q))
              const tom = limitar(p.tom + 1.2 * naLuz * q + 0.7 * redondo - 0.3 + 0.9 * rosca + 0.9 * ruido(u * norma * 0.16 + p.numero * 3.3, q * 0.6) - 2.2 * sombra, 0, TOM_MAIS_CLARO)
              const i = Math.min(TOM_MAIS_CLARO - 1, Math.floor(tom))
              const f = tom - i
              const [de, ate] = [escada[i], escada[i + 1]]
              const parte = falta * dele
              r += parte * (de[0] + (ate[0] - de[0]) * f)
              g += parte * (de[1] + (ate[1] - de[1]) * f)
              b += parte * (de[2] + (ate[2] - de[2]) * f)
              falta -= parte
              if (falta < 0.02) break
            }
            if (d < SEM_SOMBRA && sombra < 1) sombra = Math.max(sombra, passoSuave(1, -0.8, medir(p, x + ux * CORRE, y + uy * CORRE)))
          }
          if (falta >= 0.02) {
            // O que sobra entre os gravetos: a cova e o vão escuro da trama; do lado de fora, só a sombra deles no piso.
            const fundo = firme(longe - RODA - 4 - 5 * ruido(x * 0.11, y * 0.11), escala)
            cobrir(s, escada[0], 0.36 * sombra * (1 - fundo))
            const claro = limitar(0.55 - 0.7 * ((x * ux + y * uy) / COVA) - 0.8 * sombra, 0, 1) * firme(longe - COVA - 4, escala)
            cobrir(s, [escada[0][0] + (escada[1][0] - escada[0][0]) * claro, escada[0][1] + (escada[1][1] - escada[0][1]) * claro, escada[0][2] + (escada[1][2] - escada[0][2]) * claro], fundo)
          }
          const coberto = 1 - falta
          if (coberto > 0) cobrir(s, [r / coberto, g / coberto, b / coberto], coberto)
        },
      }),
    )
  })
