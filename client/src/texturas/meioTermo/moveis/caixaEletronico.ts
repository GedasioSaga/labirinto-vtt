/**
 * CAIXA ELETRÔNICO (lote M9 da Cidade viva, 28/12/2026): o gabinete alto com a cabeça na cor da pintura, a tela inclinada com o
 * menu de blocos, a prateleira do teclado, a fenda do cartão com a luz e a boca do dinheiro. Sem banco e sem letreiro.
 *
 * Material: `pintura`. As outras versões (fora do ar, arrombado) moram em `versoes/caixaEletronicoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { CINZA_CLARO, GRAFITE } from './apoioDaDelegacia'
import { menuDoCaixa, noAparelho, PLASTICO_CLARO, PLASTICO_ESCURO, porLed, porTela, VERDE_LED, VERMELHO_LED, type Conteudo } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import { luzDaNormal } from './apoioDasReferencias'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, type Ponto } from './formas'
import type { Cena } from './motor'
import type { Fatiador } from './pilhaDeFatias'

/** 0,8 x 0,8 casa. */
const PEGADA: Ponto = [22.4, 22.4]
const PRATELEIRA = 34
export const COFRE: Rgb = [0x7e, 0x84, 0x88]

/** O caixa inteiro em volta da origem; `cofre` = o que vai no lugar da porta de baixo quando ela foi arrombada. */
export function gabinete(f: Fatiador, k: number, cor: Rgb, mostra: Conteudo, noAr: boolean, arrombado = false): void {
  bloco(f, caixa(-20 * k, -21 * k, 20 * k, 13 * k, 1.6 * k), 0.6 * k, PRATELEIRA * k, CINZA_CLARO, k, 8650, (_u, _v, x, y, _p, s) => {
    if (y / k > 12) s[3] += luzDaNormal(0, 1, 0, f.q)
    if (arrombado && y / k > 11 && Math.abs(x / k) < 15) [s[0], s[1], s[2]] = PLASTICO_ESCURO
  })
  if (!arrombado) {
    bloco(f, caixa(-15 * k, 12.6 * k, 15 * k, 14 * k, 0.4 * k), 4 * k, 27 * k, COFRE, k, 8654)
    bloco(f, caixa(8 * k, 13.6 * k, 11 * k, 14.8 * k, 0.4 * k), 13 * k, 18 * k, PLASTICO_ESCURO, k, 8656)
  }
  // A prateleira com o teclado e a boca do dinheiro.
  bloco(f, caixa(-20 * k, 1 * k, 20 * k, 18.4 * k, 2 * k), PRATELEIRA * k, (PRATELEIRA + 3) * k, PLASTICO_CLARO, k, 8658, (_u, _v, x, y, _p, s) => {
    const [px, py] = [x / k, y / k]
    if (px > -16 && px < -2 && py > 6 && py < 16.4) {
      [s[0], s[1], s[2]] = GRAFITE
      if (((px + 15.4) / 4.4) % 1 < 0.7 && px > -15.4 && ((py - 6.6) / 2.5) % 1 < 0.68) [s[0], s[1], s[2]] = CINZA_CLARO
    } else if (px > 2 && px < 17 && py > 11.4 && py < 14.4) [s[0], s[1], s[2]] = PLASTICO_ESCURO
    else if (px > 6 && px < 14 && Math.abs(py - 8) < 0.7) [s[0], s[1], s[2]] = PLASTICO_ESCURO
  })
  porLed(f, 16.4, 8, PRATELEIRA + 3.2, 1.1, noAr ? VERDE_LED : VERMELHO_LED, true, k, 8662)
  // A tela inclinada e as paredes dela.
  bloco(f, caixa(-20 * k, -21 * k, 20 * k, -10 * k, 1.6 * k), PRATELEIRA * k, 64 * k, CINZA_CLARO, k, 8664)
  porTela(f, { x0: -20, x1: 20, y: 3, z0: PRATELEIRA + 3, z1: 62, recuo: 15, espessura: 6, moldura: 4, corpo: GRAFITE, mostra, semente: 8668 }, k)
  // A cabeça, na cor da pintura, com a faixa clara vazia.
  bloco(f, caixa(-21.4 * k, -21.6 * k, 21.4 * k, -10.6 * k, 1.6 * k), 62 * k, 74 * k, cor, k, 8672, (_u, _v, x, y, _p, s) => {
    if (Math.abs(x / k) < 15 && y / k > -18.4 && y / k < -14.4) s[3] += 0.12
  })
}

export function caixaEletronico(c: ContextoDoMovel, cena: Cena, mostra: Conteudo, noAr: boolean): void {
  noAparelho(c, cena, PEGADA, (k) => caixa(-20 * k, -21 * k, 20 * k, 13 * k, 2 * k), 44, (f, k) => gabinete(f, k, c.m.pintura.rgb, mostra, noAr))
}

export const montarCaixaEletronico: MontarMovel = (c, cena) => caixaEletronico(c, cena, menuDoCaixa, true)
