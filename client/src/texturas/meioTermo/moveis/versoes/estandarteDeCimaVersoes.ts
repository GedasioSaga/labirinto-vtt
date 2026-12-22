/**
 * As VERSÕES do estandarte de parede visto do alto (22/12/2026, item 16, família Muro de castelo): a 1ª, de ponta em bico com a
 * torre, é o desenho de `../estandarteDeCima.ts`. Cada uma tem a ponta, o porte e o sinal dela:
 *
 * - `andorinha`: a ponta em rabo de andorinha, com a lua.
 * - `tira`: a tira comprida e estreita jogada por cima de uma viga do salão, com o ramo de folhas e franja; não tem varão.
 * - `rasgado`: soltou da última alça, tem furos e a barra em farrapos; os três traços, desbotados.
 */
import { hash } from '../../../ruido'
import { caixa, capsula, elipse, type Forma, type Ponto } from '../formas'
import type { MontarMovel } from '../contexto'
import { liso } from '../apoioDosLivrosEPapeis'
import { corDoBordado, esticada, latao, LUA, porAlcas, porPano, porVarao, RAMO, TRACOS } from '../apoioDoEstandarteDeCima'
import { ALCAS, BEIRA_DE_CIMA, DOBRAS, lados, VARAO } from '../estandarteDeCima'
import type { VersoesDesenhadas } from '.'

// ---------- em rabo de andorinha ----------

const andorinha: MontarMovel = (c, cena) => {
  const { desce, sobe } = lados(39.6)
  porPano(c, cena, { contorno: [...BEIRA_DE_CIMA, ...desce, [8.6, 31.4], [0, 22.4], [-8.6, 31.4], ...sobe], alto: VARAO, pe: 40, dobras: DOBRAS, sem: 431, sinal: { marca: LUA, x: 0, y: -6, k: 1.02 }, galao: true })
  porVarao(c, cena, VARAO)
  porAlcas(c, cena, VARAO, ALCAS)
}

// ---------- a tira comprida, de viga ----------

/** A viga: de onde a onde, no fundo da pegada (px da partida). */
const VIGA = [-41.4, -28.8] as const
const PONTA_DA_TIRA = 35

const tira: MontarMovel = (c, cena) => {
  const e = esticada(c)
  const viga = caixa(-c.hw + 0.4, VIGA[0] * e.y, c.hw - 0.4, VIGA[1] * e.y, 1)
  cena.sombras.push({ forma: viga, z: 30 * e.k, solta: true, forca: 0.32, suave: 2.2 })
  cena.partes.push(c.peca(viga, c.m.madeira, { tabua: 6.4 * e.k, bisel: 2, contorno: 0.2, tom: 0.94, semente: 441, projeta: { dist: 4, forca: 0.4, suave: 1.6 } }))
  for (const lado of [-1, 1]) {
    const x = lado * c.hw * 0.74
    cena.partes.push(c.peca(caixa(x - 2.1 * e.k, VIGA[0] * e.y - 0.3, x + 2.1 * e.k, VIGA[1] * e.y + 0.3, 0.6), latao(c), { bisel: 0.9, contorno: 0.24, tom: 0.84, metal: 0.14, semente: 443 + lado, projeta: { dist: 1, forca: 0.32, suave: 0.6 } }))
  }
  // A franja vai por baixo da barra do pano.
  const bordado = corDoBordado(c.m.pano.rgb)
  for (let i = 0; i < 9; i += 1) {
    const x = (-9.2 + (18.4 * i) / 8) * e.x
    const torto = (hash(i, 7, 4861) - 0.5) * 1.6
    cena.partes.push(c.peca(capsula(x, (PONTA_DA_TIRA - 1) * e.y, x + torto, (PONTA_DA_TIRA + 4.6 + hash(i, 8, 4861)) * e.y, 0.86 * e.k), liso(bordado), { bisel: 0.7, contorno: 0.16, tom: 0.8 + 0.2 * hash(i, 9, 4861), semente: 446 + i }))
  }
  porPano(c, cena, {
    contorno: [[-12, -42], [12, -42], [12.2, -29], [11.8, -10], [11, 12], [10.4, PONTA_DA_TIRA], [-10.4, PONTA_DA_TIRA], [-11.2, 12], [-11.7, -10], [-12.2, -29]],
    alto: -34,
    pe: 38,
    dobras: [{ emCima: -5.4, embaixo: -5.8, meia: 2.8, forca: 0.6 }, { emCima: 6, embaixo: 5, meia: 3, forca: 0.6 }],
    sem: 461,
    sinal: { marca: RAMO, x: 0, y: 2, k: 1 },
    galao: true,
    longe: 28,
  })
}

// ---------- rasgado ----------

const FARRAPO: readonly Ponto[] = [
  [-20.4, -32.6], [-16.8, -33.4], [-11.2, -31], [-5.6, -33.4], [0, -31], [5.6, -33.4], [9.4, -28.6], [14.4, -22.4], [19, -15.6],
  [18.4, -4], [16.4, 1.6], [18, 7], [17, 17], [14.4, 21], [15.6, 29.6], [12, 25], [10.4, 34.6], [7.4, 27], [5, 38.6], [2.4, 30],
  [0.4, 33.4], [-1.2, 15.6], [-3, 29], [-6, 40], [-8.6, 31], [-11, 36], [-13, 25.4], [-16.4, 30.4], [-17.4, 14], [-15.8, 8], [-18.6, 1], [-19.8, -14],
]
const FUROS: readonly Forma[] = [elipse(-9.4, 12.6, 3, 4.4), elipse(9.4, 6.4, 2.2, 3)]

const rasgado: MontarMovel = (c, cena) => {
  const e = esticada(c)
  porPano(c, cena, { contorno: FARRAPO, alto: VARAO, pe: 40, dobras: [{ emCima: -11.6, embaixo: -9.6, meia: 3.4, forca: 0.7 }, { emCima: 1, embaixo: 7, meia: 4, forca: 0.6 }, { emCima: 9, embaixo: 14.6, meia: 3, forca: 0.6 }], sem: 471, sinal: { marca: TRACOS, x: -0.4, y: -6, k: 1.08, forca: 0.8 }, desbota: 0.55, furos: FUROS })
  // O canto que soltou da alça vira e mostra o avesso.
  porPano(c, cena, { contorno: [[5.6, -33.2], [9.4, -28.6], [14.4, -22.4], [19, -15.6], [12.8, -14.6], [8.6, -19.4]], alto: -34, pe: 4, dobras: [], sem: 472, avesso: true, longe: 20 })
  porVarao(c, cena, VARAO)
  porAlcas(c, cena, VARAO, ALCAS.slice(0, 3), 0.55)
  // O que sobrou da última alça, ainda preso no varão.
  porAlcas(c, cena, VARAO, [ALCAS[3]], 0.55)
  for (const [i, [x, y, ate]] of ([[5, 38, 4], [-6, 39, 2.6], [-16.4, 30, 4.4], [15.6, 29, 3.6]] as const).entries()) {
    cena.partes.push(c.peca(capsula(x * e.x, y * e.y, (x + (i % 2 === 0 ? 1.2 : -1)) * e.x, Math.min(c.hh - 0.7 * e.k, (y + ate) * e.y), 0.45 * e.k), liso(c.m.pano.rgb), { bisel: 0, contorno: 0.1, tom: 1.1, semente: 480 + i }))
  }
}

export const versoesDoEstandarteDeCima: VersoesDesenhadas = { andorinha, tira, rasgado }
