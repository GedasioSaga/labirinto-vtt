/**
 * CENTRÍFUGA vista de cima (lote M6 da Cidade viva, 28/12/2026): a de bancada, uma caixa clara de cantos redondos com a cuba de aço
 * no meio, a tampa de vidro fechada por cima e o painel de teclas na frente. Como lê de longe: um círculo escuro numa caixa clara.
 *
 * OS QUATRO BRAÇOS DO ROTOR NÃO ESTÃO AQUI: eles giram, e quem os desenha é `pixi/luzesQueAndam.ts` (`lib/mobilia/
 * luzesDosModernos.ts`, `centrifuga`), no meio (`Y_DA_CUBA`) e na altura (`Z_DO_ROTOR`) daqui. Mudou um, mude o outro.
 *
 * Mora em cima da mesa. Material: nenhum. A aberta e a fechada moram em `versoes/centrifugaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, VIDRO } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, BRANCO_GELO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { VERDE_LED } from './apoioDosAparelhos'
import { anel, caixa, elipse } from './formas'

export const Y_DA_CUBA = -3.4
export const Z_DO_ROTOR = 17
export const RAIO_DA_CUBA = 13
const ALTO = 17
const FUNDO_DA_CUBA: Rgb = [0x56, 0x5c, 0x60]

/** A caixa com o painel na beira da frente: o mostrador de um lado e as teclas do outro. */
export function porCorpoDaCentrifuga(o: Obra, a: number): void {
  const corpo = caixa(-a + 0.8, -a + 0.8, a - 0.8, a - 0.8, 5)
  o.sombra(corpo, ALTO)
  o.bloco(corpo, 0, ALTO, BRANCO_GELO, 1, {
    bisel: 2, contorno: 0.42,
    pincel: (x, y, s, z, topo) => {
      if (topo) { if (Math.abs(y - 11.4) < 0.4 && Math.abs(x) < a - 4) s[3] -= 0.16 } else if (z < 2.4 || (entre(z, 5, 11) && Math.abs(x) < 9 && naRepeticao(z, 2) < 0.8)) s[3] -= 0.22
    },
  })
  o.chapa(caixa(-14.6, 12.6, -2.4, 17, 0.8), ALTO + 0.4, GRAFITE, 3, { camada: 2, contorno: 0.36, pincel: (x, y, s) => { if (entre(y, 13.7, 15.9) && naRepeticao(x + 13.6, 2.6) < 1.7 && x > -13.6 && x < -3.4) { tinta(s, VERDE_LED); s[4] = 0.5 } } })
  for (const [i, x] of [2.4, 7.4, 12.4].entries()) o.bloco(elipse(x, 14.8, 1.8, 1.8), ALTO, ALTO + 1.2, i === 2 ? [0xb6, 0x68, 0x5a] : ACO, 4 + i, { camada: 2, contorno: 0.4 })
}

/** A cuba de aço, funda, com o cone do rotor no meio. */
export function porCuba(o: Obra): void {
  o.chapa(elipse(0, Y_DA_CUBA, RAIO_DA_CUBA, RAIO_DA_CUBA), ALTO + 0.2, FUNDO_DA_CUBA, 10, { camada: 2, contorno: 0.44, pincel: (x, y, s) => { const r = Math.hypot(x, y - Y_DA_CUBA); if (r > RAIO_DA_CUBA - 2.4) { tinta(s, ARAME); s[3] += (x + (y - Y_DA_CUBA)) * 0.012 } else s[3] -= 0.012 * (RAIO_DA_CUBA - r) } })
  o.bloco(elipse(0, Y_DA_CUBA, 3.6, 3.6), ALTO, ALTO + 1.6, GRAFITE, 12, { camada: 3, bisel: 1.2 })
}

/** A tampa de vidro deitada, com o aro, a dobradiça atrás, a trava na frente e o reflexo da janela. */
export function porTampaDeVidro(o: Obra): void {
  const y = Y_DA_CUBA
  o.chapa(elipse(0, y, RAIO_DA_CUBA, RAIO_DA_CUBA), ALTO + 2.4, VIDRO, 20, { camada: 5, alfa: 0.16, contorno: 0, pincel: (px, py, s) => { const v = px + (py - y) * 0.8; if (entre(v, -9, -5.4) || entre(v, -3.6, -2.4)) { tinta(s, [0xf2, 0xf6, 0xf4]); s[5] = 1.9 } } })
  o.bloco(anel(0, y, RAIO_DA_CUBA + 1.6, RAIO_DA_CUBA + 1.6, RAIO_DA_CUBA - 0.6, RAIO_DA_CUBA - 0.6), ALTO, ALTO + 2.6, ACO, 22, { camada: 5, bisel: 1, contorno: 0.42 })
  o.bloco(caixa(-4, -18.6, 4, -15.4, 0.8), ALTO, ALTO + 3.2, GRAFITE, 24, { camada: 6 })
  o.bloco(caixa(-2.6, 9.4, 2.6, 12, 0.8), ALTO, ALTO + 3.2, GRAFITE, 25, { camada: 6 })
}

export const montarCentrifuga = naPegada(0.7, 0.7, (o, a) => {
  porCorpoDaCentrifuga(o, a)
  porCuba(o)
  porTampaDeVidro(o)
})
