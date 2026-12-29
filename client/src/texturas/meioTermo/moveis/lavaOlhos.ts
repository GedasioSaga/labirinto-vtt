/**
 * LAVA-OLHOS visto de cima (lote M6 da Cidade viva, 28/12/2026): a cuba redonda de emergência num pedestal, com os dois bicos de
 * tampa amarela virados para o rosto e a pá verde de empurrar. Como lê de longe: um círculo claro com dois olhos amarelos.
 *
 * Material: nenhum. O com chuveiro e o da parede moram em `versoes/lavaOlhosVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, porGota } from './apoioDaCasaEDoHospital'
import { ACO, tinta, type Obra } from './apoioDaLoja'
import { anel, caixa, capsula, elipse } from './formas'

export const ALTO_DA_CUBA = 42
export const VERDE_DE_EMERGENCIA: Rgb = [0x62, 0x98, 0x78]
const CUBA: Rgb = [0xcc, 0xd2, 0xce]
const BICO: Rgb = [0xd4, 0xb0, 0x5e]
const RAIO = 13.4

/** A cuba de raio 13,4 com o ralo, o cano, os dois bicos e a pá, no meio de `o`. */
export function porCubaDeOlhos(o: Obra, n: number): void {
  o.sombra(elipse(0, 0, RAIO, RAIO), ALTO_DA_CUBA, 0.2, true)
  for (let i = 0; i < 5; i += 1) o.bloco(elipse(0, 0, 5 + i * 2, 5 + i * 2), ALTO_DA_CUBA - 9 + i * 1.6, ALTO_DA_CUBA - 7.4 + i * 1.6, CUBA, n, { contorno: 0.1 })
  o.chapa(elipse(0, 0, RAIO - 1, RAIO - 1), ALTO_DA_CUBA - 1, CUBA, n + 1, {
    contorno: 0.1,
    pincel: (x, y, s) => { const r = Math.hypot(x, y); s[3] -= 0.17 * (1 - (r / RAIO) ** 2) - 0.008 * (x + y); if (r < 2) tinta(s, [0x74, 0x7c, 0x80]) },
  })
  o.bloco(anel(0, 0, RAIO, RAIO, RAIO - 2, RAIO - 2), ALTO_DA_CUBA - 1.4, ALTO_DA_CUBA + 1, CUBA, n + 2, { camada: 2, bisel: 1, contorno: 0.42 })
  // O cano em T e os dois bicos, tampados.
  o.bloco(capsula(0, -RAIO, 0, -3, 1.4), ALTO_DA_CUBA, ALTO_DA_CUBA + 2.6, ACO, n + 4, { camada: 3, contorno: 0.42 })
  o.bloco(capsula(-5.4, -3, 5.4, -3, 1.4), ALTO_DA_CUBA, ALTO_DA_CUBA + 2.6, ACO, n + 5, { camada: 3, contorno: 0.42 })
  for (const lado of [-1, 1]) {
    o.bloco(elipse(lado * 5.2, -2.2, 3.2, 3.2), ALTO_DA_CUBA + 1, ALTO_DA_CUBA + 4.4, BICO, n + 7 + lado, { camada: 4, bisel: 1.2, contorno: 0.44 })
    o.chapa(elipse(lado * 5.2, -2.2, 1.3, 1.3), ALTO_DA_CUBA + 4.7, [0xb0, 0x8a, 0x44], n + 9 + lado, { camada: 4 })
  }
  // A pá de empurrar com a mão, do lado direito.
  o.bloco(capsula(RAIO - 3, 6.4, RAIO + 0.4, 9.4, 1), ALTO_DA_CUBA - 3, ALTO_DA_CUBA - 1, ACO, n + 12, { camada: 3 })
  o.em(RAIO - 0.6, 11.4, 0.5).bloco(caixa(-3.4, -2.6, 3.4, 2.6, 1.2), ALTO_DA_CUBA - 2, ALTO_DA_CUBA + 1, VERDE_DE_EMERGENCIA, n + 13, { camada: 4, contorno: 0.42 })
}

export const montarLavaOlhos = naPegada(0.6, 0.6, (o) => {
  o.sombra(elipse(0, 1, 9, 9), 3)
  o.bloco(elipse(0, 0, 9.4, 9.4), 0, 3, VERDE_DE_EMERGENCIA, 1, { bisel: 1.6, contorno: 0.42 })
  o.bloco(elipse(0, 0, 2.7, 2.7), 3, ALTO_DA_CUBA - 9, VERDE_DE_EMERGENCIA, 2, { contorno: 0.36 })
  porCubaDeOlhos(o, 10)
  porGota(o, 0, 7.4, ALTO_DA_CUBA - 0.4, 30, 2.3, 3)
})
