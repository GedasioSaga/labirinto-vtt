/**
 * VERSÕES DA POLTRONA DE COURO (22/12/2026): com a almofada vermelha largada no canto; com um livro esquecido aberto no
 * assento; a velha, gasta de sol, com o braço rasgado e o assento remendado; e a verde-garrafa, que é outra poltrona: o
 * encosto e os braços são um rolo só, de capitonê, com tachas de latão na frente. A marrom é a `poltronaDeCouro.ts`. O id
 * de cada uma é o que o mapa grava.
 */
import type { Rgb } from '../../../ruido'
import type { Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { caixa } from '../formas'
import { porNoLugar } from '../apoioDosCaixotes'
import { liso, noTamanho } from '../apoioDosLivrosEPapeis'
import {
  afundado, MARROM, MARROM_GASTO, porAlmofada, porAssento, porCapitone, porLivroLargado, porRasgo, porRemendo, ralado, somar, tonsDoPano, VERDE_GARRAFA, type Trilho,
} from '../apoioDoCouroEAlmofada'
import { ASSENTO_DA_POLTRONA, BRACO_DA_POLTRONA, PEGADA_DA_POLTRONA, porPoltrona, sombrasDaPoltrona } from '../poltronaDeCouro'

const VERMELHO: Rgb = [0x8f, 0x4a, 0x49]
const VERDE_DO_LIVRO: Rgb = [0x6f, 0x7d, 0x4b]

const naMedida = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_POLTRONA, (cena) => {
    desenhar(c, cena)
  })
}

const comAlmofada = naMedida((c, cena) => {
  porPoltrona(c, cena, { tons: MARROM, sem: 9711, amassa: afundado(-3, -3, 9, 1.4) })
  porAlmofada(c, cena, { x: -3.2, y: 0.8, ang: 0.42, a: 8.9, tons: tonsDoPano(VERMELHO), sem: 9719, projeta: { dist: 3, forca: 0.46, suave: 1.7 } })
})

const comLivro = naMedida((c, cena) => {
  porPoltrona(c, cena, { tons: MARROM, sem: 9721, amassa: afundado(1, 3, 10, 1.2) })
  porLivroLargado(c, cena, { x: 0.8, y: 9, ang: -0.36 }, VERDE_DO_LIVRO, 9729)
})

/** A gasta de sol: o couro ralou onde o corpo encosta (o alto do rolo do braço, a frente do assento, a crista das costas). */
const velha = naMedida((c, cena) => {
  const claro = MARROM_GASTO.escada[4]
  const { l, m } = BRACO_DA_POLTRONA
  const assento = porPoltrona(c, cena, {
    tons: MARROM_GASTO,
    sem: 9731,
    amassa: somar(afundado(-2, 1, 9, 2.2), afundado(5, 7, 5, 0.9)),
    noAssento: [ralado((x, y) => Math.max(0, (y - 4) / 10) * (Math.abs(x) < 11 ? 1 : 0) + 0.7 * Math.exp(-((x - 3) * (x - 3) + (y + 3) * (y + 3)) / 26), claro, 9732, 0.45)],
    nosBracos: [ralado((x, y) => Math.max(0, 1 - Math.abs(x) / (m * 0.75)) * Math.max(0, Math.min(1, (y + l * 0.5) / 6)), claro, 9733, 0.7)],
    noEncosto: () => [ralado((x, y) => Math.max(0, 1 - Math.abs(Math.hypot(x, y - 9) - 26.6) / 3), claro, 9734, 0.55)],
  })
  const { x, y } = ASSENTO_DA_POLTRONA
  porRemendo(c, cena, { x: -4.4, y: 10.6, ang: 0.14, a: 5, b: 4.4, sem: 9736, sobre: (px, py) => assento(px - x, py - y) })
  porRasgo(c, cena, { x: BRACO_DA_POLTRONA.x - 0.2, y: 8.4, ang: 1.42, a: 7.4, b: 2.2, tons: MARROM_GASTO, sem: 9737 })
})

const TRILHO: Trilho = { reto: 6.6, r: 11, cy: -5.6, ate: 14.6, m: 5.8 }

const verdeGarrafa = naMedida((c, cena) => {
  const tons = VERDE_GARRAFA
  cena.corDoPiso = tons.fundo
  sombrasDaPoltrona(cena)
  porNoLugar(c, cena, { x: 0, y: 0, ang: 0 })(caixa(-19, -13, 19, 19.4, 6), liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0, semente: 9741 })
  porAssento(c, cena, { x: 0, y: 5.4, ang: 0, a: 12.6, b: 16.6, alto: 4.8, quina: 4, tons, sem: 9742, amassa: afundado(0, 2, 8, 1) })
  porCapitone(c, cena, TRILHO, tons, 7.6, 9743)
})

export const versoesDaPoltronaDeCouro: Readonly<Record<string, MontarMovel>> = { comAlmofada, comLivro, velha, verdeGarrafa }
