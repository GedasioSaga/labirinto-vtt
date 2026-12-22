/**
 * CUBO DE GOSMA visto de cima (22/12/2026, família "Gosma, carne e ninho" do item 16 do goal): o bicho mole e translúcido
 * que tapa o corredor. É criatura e é obstáculo.
 *
 * Como lê a 25% de zoom: uma almofada verde de quinas redondas, clara em dois lados e funda nos outros dois, com um risco
 * de luz na quina e o piso aparecendo por dentro. O "cubo" vem das duas faces da beira (a que olha a luz, a que não olha)
 * e da beira do fundo, que se vê através dele; o "gosma" vem do que atravessa: o piso tingido, a luz que se junta do lado
 * de lá e as bolhas presas.
 *
 * NADA MAIS NO CATÁLOGO É TRANSPARENTE ASSIM. O corpo é uma folha que o motor pinta por cima do piso com a cobertura que a
 * textura manda (`s[5]`): pouca no meio, onde se olha reto para baixo, e muita na beira, onde o olhar atravessa a parede
 * inteira. O que está lá dentro é desenhado antes dela, e por isso sai apagado.
 *
 * Com lado reto e quina de compasso ele lia como botão de tela: os lados aqui são barrigudos e nenhum é igual ao outro.
 *
 * Quem desenha as outras versões é `versoes/cuboDeGosmaVersoes.ts`.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { firme, norma } from './apoioDaGosmaECarne'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { cobrir, liso } from './apoioDoMarBravo'

/** A pegada em que ele é desenhado (px): uma casa. */
export const PEGADA_DO_CUBO: Ponto = [56, 56]
/** A altura para a sombra do chão, em casas. */
export const ALTURA_DO_CUBO_DE_GOSMA = 0.6

export interface Tinta {
  /** A face que pega a luz, o corpo e o lado de lá. */
  readonly luz: Rgb
  readonly meio: Rgb
  readonly fundo: Rgb
  /** O fio da beira. */
  readonly beira: Rgb
  readonly brilho: Rgb
}

const VERDE: Tinta = { luz: rgb('#cfdb9a'), meio: rgb('#a0b266'), fundo: rgb('#6a8546'), beira: rgb('#4b6533'), brilho: rgb('#f0f4da') }
const AZUL: Tinta = { luz: rgb('#bcd8e6'), meio: rgb('#7ea6cc'), fundo: rgb('#5b86b0'), beira: rgb('#3f6288'), brilho: rgb('#ecf4f6') }

/** A cor da gosma pelo material escolhido: o que puxa para o azul é a azul; o resto é a verde. A lã é apagada demais para ela. */
export function tintaDaGosma(m: MaterialDaPeca): Tinta {
  return m.rgb[2] > m.rgb[1] + 6 ? AZUL : VERDE
}

/** Um risco de luz numa quina: em que quina (`sx`, `sy`), a que fundura, com que meio comprimento e grossura, e para que lado escorre. */
export interface Risco {
  readonly sx: 1 | -1
  readonly sy: 1 | -1
  readonly fundo: number
  readonly longo: number
  readonly meia: number
  readonly desvia: number
  readonly forca: number
}

export interface Corpo {
  readonly forma: Forma
  /** O quanto ele é alto, de 0 (poça) a 1 (cubo): a largura das duas faces da beira. */
  readonly alto: number
  /** O meio do corpo, de onde se medem as quinas. */
  readonly meio: Ponto
  readonly riscos: readonly Risco[]
  /** As bolhas presas: o lugar e o raio. */
  readonly bolhas: readonly (readonly [x: number, y: number, raio: number])[]
}

const FOLGA_DO_HALO = 8

function folha([x0, y0, x1, y1]: Caixa, folga: number): Forma {
  return { b: [x0 - folga, y0 - folga, x1 + folga, y1 + folga], d: () => -99 }
}

/** A almofada: o quadrado de lados barrigudos (a quarta potência, em duas raízes: a conta roda sete vezes por ponto); a onda tira a régua dos lados. */
export function almofada([cx, cy]: Ponto, raio: number, onda: number, onde: number): Forma {
  const r = raio + onda
  return {
    b: [cx - r, cy - r, cx + r, cy + r],
    d(x, y) {
      const px = (x - cx) * (x - cx)
      const py = (y - cy) * (y - cy)
      return Math.sqrt(Math.sqrt(px * px + py * py)) - raio + 2 * onda * ruido(x * 0.045 + onde, y * 0.045 + onde * 1.7)
    },
  }
}

/** O halo: a luz que atravessou a gosma e tingiu o piso em volta, mais forte do lado de lá. Embaixo do corpo ele quase some, para o piso aparecer. */
export function porHalo(c: ContextoDoMovel, cena: Cena, { forma }: Corpo, tinta: Tinta): void {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  cena.partes.push(
    c.peca(folha(forma.b, FOLGA_DO_HALO), liso(tinta.meio), {
      bisel: 0,
      contorno: 0,
      textura: (_u, _v, x, y, _p, s) => {
        s[5] = 0
        const longe = Math.min(forma.d(x, y), forma.d(x + lx * 5, y + ly * 5))
        cobrir(s, tinta.meio, (0.12 + 0.28 * passoSuave(-7, 0, forma.d(x, y))) * passoSuave(FOLGA_DO_HALO - 1, -2, longe) ** 1.6)
      },
    }),
  )
}

/** O corpo por cima de tudo: as duas faces da beira, a luz que se junta do lado de lá, as bolhas e os riscos. */
export function porCorpo(c: ContextoDoMovel, cena: Cena, { forma, alto, meio, riscos, bolhas }: Corpo, tinta: Tinta): void {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const m = norma(lx, ly)
  const [ux, uy] = [lx / m, ly / m]
  const face = 1.8 + 4.4 * alto
  const [largo, abaixo] = [(forma.b[2] - forma.b[0]) / 2, 9.5 + 1.5 * alto]
  cena.partes.push(
    c.peca(folha(forma.b, 1.5), liso(tinta.meio), {
      bisel: 0,
      contorno: 0,
      textura: (_u, _v, x, y, _p, s, escala) => {
        s[5] = 0
        const t = -forma.d(x, y)
        const dentro = firme(-t, escala)
        if (dentro <= 0) return
        const gx = forma.d(x + 0.8, y) - forma.d(x - 0.8, y)
        const gy = forma.d(x, y + 0.8) - forma.d(x, y - 0.8)
        const g = norma(gx, gy) + 1e-6
        // 1 = a face da beira olha para a luz; -1 = está de costas para ela.
        const olha = (gx * ux + gy * uy) / g
        const paraLuz = ((x - meio[0]) * ux + (y - meio[1]) * uy) / largo
        const corpo = misturar(tinta.fundo, tinta.meio, passoSuave(-1, 0.35, paraLuz + 0.25 * ruido(x * 0.05, y * 0.05)))
        cobrir(s, corpo, dentro * (0.35 + 0.34 * passoSuave(face + 8, face, t)))
        // A beira do fundo, vista através dele: corrida para longe da luz, porque o de cima está mais perto do olho.
        if (alto > 0.6) cobrir(s, tinta.fundo, 0.42 * passoSuave(face, face + 2, t) * firme(Math.abs(forma.d(x + ux * 3, y + uy * 3) + abaixo) - 0.7, escala))
        // A luz entra pela quina de cima e se junta embaixo, do lado de lá.
        const junta = passoSuave(face + 9, face + 1.5, t) * passoSuave(0.35, 0.95, -olha)
        cobrir(s, tinta.luz, dentro * 0.44 * junta * (0.2 + 0.8 * alto))
        const naFace = firme(t - face, escala)
        cobrir(s, tinta.luz, dentro * naFace * 0.8 * passoSuave(-0.12, 0.5, olha))
        cobrir(s, tinta.fundo, dentro * naFace * 0.8 * passoSuave(0.12, -0.5, olha))
        for (const [bx, by, raio] of bolhas) {
          const longe = norma(x - bx, y - by)
          if (longe > raio + 1.5) continue
          const lado = ((x - bx) * ux + (y - by) * uy) / (longe + 1e-6)
          cobrir(s, tinta.luz, 0.3 * firme(longe - raio, escala))
          cobrir(s, lado > 0 ? tinta.fundo : tinta.luz, 0.85 * Math.abs(lado) ** 0.6 * firme(Math.abs(longe - raio + 0.5) - 0.55, escala))
          cobrir(s, tinta.brilho, 0.9 * firme(norma(x - bx - ux * raio * 0.4, y - by - uy * raio * 0.4) - Math.max(0.5, raio * 0.22), escala))
        }
        for (const r of riscos) {
          const [a, b] = [(x - meio[0]) * r.sx, (y - meio[1]) * r.sy]
          if (a + b < 0) continue
          const u = (a - b - r.desvia) / r.longo
          if (Math.abs(u) >= 1) continue
          cobrir(s, tinta.brilho, dentro * r.forca * firme(Math.abs(t - r.fundo) - r.meia * (1 - u * u) ** 0.8, escala))
        }
        cobrir(s, tinta.beira, dentro * (0.45 + 0.4 * passoSuave(0.4, -0.5, olha)) * firme(t - 0.75 - 0.5 * passoSuave(0.2, -0.6, olha), escala))
      },
    }),
  )
}

/** A quina que olha a luz muda com o giro: os riscos são escritos na tela e levados para o referencial do objeto. */
export function riscosNaTela(giro: number, riscos: readonly Risco[]): Risco[] {
  const voltas = ((Math.round(giro / 90) % 4) + 4) % 4
  return riscos.map((r) => {
    let [sx, sy, desvia] = [r.sx, r.sy, r.desvia]
    for (let i = 0; i < voltas; i += 1) {
      // Desfaz um quarto de volta: (x, y) da tela é (y, -x) no objeto. Na quina, os dois lados trocam.
      const [nx, ny] = [sy, sx === 1 ? (-1 as const) : (1 as const)]
      ;[sx, sy, desvia] = [nx, ny, -desvia]
    }
    return { ...r, sx, sy, desvia }
  })
}

/** O cubo inteiro. */
export function cuboInteiro(giro: number): Corpo {
  return {
    forma: almofada([0, 0], 25, 1.1, 5.3),
    alto: 1,
    meio: [0, 0],
    riscos: riscosNaTela(giro, [
      { sx: -1, sy: -1, fundo: 9, longo: 17, meia: 1.8, desvia: 4, forca: 0.95 },
      { sx: -1, sy: -1, fundo: 9, longo: 2.6, meia: 1.5, desvia: 26, forca: 0.85 },
      { sx: 1, sy: -1, fundo: 3.4, longo: 9, meia: 0.95, desvia: -5, forca: 0.9 },
      { sx: -1, sy: 1, fundo: 3.4, longo: 8, meia: 0.9, desvia: 6, forca: 0.85 },
      { sx: 1, sy: 1, fundo: 8.6, longo: 10, meia: 0.8, desvia: 0, forca: 0.6 },
    ]),
    bolhas: [[8, 3.5, 3.2], [-4, 11, 2.1], [11, -6.5, 1.5]],
  }
}

export function porSombraDaGosma(cena: Cena, forma: Forma, z: number): void {
  cena.sombras.push(contato(forma, 0.22), { forma, z, forca: 0.22, suave: 2.2 })
}

/** Monta um cubo com alguma coisa lá dentro; sem nada, é o vazio. */
export function cuboCom(porDentro?: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel {
  return (c, cena) =>
    noTamanho(c, cena, PEGADA_DO_CUBO, (alvo) => {
      const tinta = tintaDaGosma(c.m.gosma)
      const corpo = cuboInteiro(c.giro)
      porSombraDaGosma(alvo, corpo.forma, 13)
      porHalo(c, alvo, corpo, tinta)
      porDentro?.(c, alvo)
      porCorpo(c, alvo, corpo, tinta)
    })
}

export const montarCuboDeGosma: MontarMovel = cuboCom()
