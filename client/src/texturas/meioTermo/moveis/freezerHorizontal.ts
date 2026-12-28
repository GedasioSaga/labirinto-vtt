/**
 * FREEZER HORIZONTAL visto de cima (lote M2 da Cidade viva, 28/12/2026): a caixa branca de canto redondo com os sorvetes em
 * fileiras sob as duas tampas de vidro corrediças. Como lê de longe: um baú branco com o miolo colorido e o reflexo do vidro.
 *
 * O que está escrito nas embalagens são blocos. A luz de dentro é da tabela das luzes. Material: nenhum. As outras versões (tampa
 * aberta, fechado, vazio) moram em `versoes/freezerHorizontalVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { ACO, comObra, embalagem, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, capsula, type Ponto } from './formas'

const PEGADA: Ponto = [0.8 * G, 0.35 * G]
export const ALTO_DO_FREEZER = 34
const LATARIA: Rgb = [0xd6, 0xda, 0xd8]
const FAIXA: Rgb = [0x7c, 0x9c, 0xb0]
const VIDRO: Rgb = [0xc4, 0xd8, 0xde]
const GELO: Rgb = [0xb6, 0xcc, 0xd6]
/** Quanto a borda da caixa come do miolo. */
const BORDA = 4.4

/** A caixa com a faixa azul, a grade do motor e a borda de borracha em volta do miolo. */
export function porCaixa(o: Obra, a: number, b: number): void {
  const corpo = caixa(-a + 0.6, -b + 0.6, a - 0.6, b - 0.6, 4)
  o.sombra(corpo, ALTO_DO_FREEZER)
  o.bloco(corpo, 0, ALTO_DO_FREEZER, LATARIA, 1, {
    bisel: 1.6,
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      if (z < 3) tinta(s, GRAFITE)
      else if (entre(z, 22, 27)) tinta(s, FAIXA)
      else if (x > a - 22 && x < a - 7 && entre(z, 5, 14) && naRepeticao(z, 2.8) < 1.4) tinta(s, [0x8a, 0x90, 0x92])
    },
  })
  o.chapa(caixa(-a + BORDA - 1.2, -b + BORDA - 1.2, a - BORDA + 1.2, b - BORDA + 1.2, 2.4), ALTO_DO_FREEZER + 0.2, [0x8e, 0x98, 0x9c], 2)
}

/** O miolo: os cestos com as caixinhas em fileiras da mesma cor, ou só o gelo no fundo. */
export function porMiolo(o: Obra, a: number, b: number, cheio: boolean): void {
  const [mx, my] = [a - BORDA, b - BORDA]
  const cesto = (2 * mx) / 5
  o.chapa(caixa(-mx, -my, mx, my, 1.6), ALTO_DO_FREEZER + 0.4, cheio ? [0x8a, 0xa0, 0xac] : GELO, 3, {
    pincel: (x, y, s) => {
      const n = Math.min(4, Math.floor((x + mx) / cesto))
      const u = x + mx - n * cesto
      if (cheio && u > 1.2 && u < cesto - 0.4) {
        const [passoX, passoY] = [(cesto - 1.6) / 2, 5.6]
        const [i, j] = [Math.floor((u - 1.2) / passoX), Math.floor((y + my) / passoY)]
        const [p, q] = [u - 1.2 - i * passoX, y + my - j * passoY]
        if (p > 0.7 && q > 0.8) {
          tinta(s, embalagem(n * 5 + 2 + (j > 2 ? 3 : 0)))
          if (entre(q, 2.4, 3.8) && entre(p, 1.8, passoX - 1.2)) s[3] += 0.24
        }
      } else if (!cheio && naRepeticao(x + mx, cesto) < 1) tinta(s, ACO)
      // O fundo do baú: a borda de cima e a da esquerda fazem sombra no que está dentro.
      s[3] -= 0.2 * Math.max(0, 1 - Math.min(y + my, x + mx) / 5)
    },
  })
}

/** Uma tampa de vidro de `x0` a `x1`, com a moldura, o puxador e o reflexo em viés. */
export function porVidro(o: Obra, x0: number, x1: number, b: number, z: number, semente: number): void {
  const my = b - BORDA + 0.6
  o.chapa(caixa(x0, -my, x1, my, 1.2), z, VIDRO, semente, {
    camada: 3,
    alfa: 0.34,
    contorno: 0.12,
    pincel: (x, y, s) => {
      const vies = naRepeticao(x + y * 0.7, 44)
      if (entre(vies, 9, 15) || entre(vies, 17.6, 19.4)) { s[3] += 0.3; s[5] = Math.min(1, s[5] * 1.7) }
      if (x < x0 + 1.5 || x > x1 - 1.5 || Math.abs(y) > my - 1.3) { tinta(s, ACO); s[5] = 1 }
    },
  })
}

export const comFreezer = (desenhar: (o: Obra, a: number, b: number) => void): MontarMovel => (c, cena) => comObra(c, cena, PEGADA, (o, a, b) => {
  porCaixa(o, a, b)
  desenhar(o, a, b)
})

export const montarFreezerHorizontal = comFreezer((o, a, b) => {
  porMiolo(o, a, b, true)
  porVidro(o, -a + BORDA - 0.4, 2, b, ALTO_DO_FREEZER + 1.4, 5)
  porVidro(o, -2, a - BORDA + 0.4, b, ALTO_DO_FREEZER + 2.2, 6)
  for (const x of [-4.6, 4.6]) o.bloco(capsula(x, -5, x, 5, 1.1), ALTO_DO_FREEZER + 2, ALTO_DO_FREEZER + 4, GRAFITE, 7, { camada: 4 })
})
