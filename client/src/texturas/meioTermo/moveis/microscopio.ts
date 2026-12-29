/**
 * MICROSCÓPIO visto de cima (lote M6 da Cidade viva, 28/12/2026): o de laboratório, claro, com a base, a mesa preta com a lâmina
 * corada, a cabeça e os dois canudos de olhar apontando para quem senta na frente.
 *
 * Como lê de longe: o par de olhos na ponta do braço claro. Mora em cima da mesa. Material: nenhum. Com a tela e coberto moram em
 * `versoes/microscopioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, porTorneado } from './apoioDaCasaEDoHospital'
import { ACO, BRANCO_GELO, PRETO_DE_PLASTICO, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { caixa, capsula, elipse } from './formas'

const LAMINA: Rgb = [0xd4, 0xe2, 0xe0]
const CORANTE: Rgb = [0xb8, 0x74, 0x90]
const DEGRAUS_DO_CANUDO = 6

export function porMicroscopio(o: Obra): void {
  o.sombra(caixa(-9, -13, 9, 10.6, 4), 6)
  o.sombra(capsula(0, -9, 0, 6, 5), 34, 0.18, true)
  o.bloco(caixa(-10.4, -13.6, 10.4, 14.4, 4.8), 0, 5, BRANCO_GELO, 1, { bisel: 1.6, contorno: 0.4 })
  o.bloco(elipse(0, 2, 3.8, 3.8), 5, 8, PRETO_DE_PLASTICO, 2)
  o.bloco(caixa(-4.6, -13.6, 4.6, -7.4, 2.4), 5, 33, BRANCO_GELO, 4, { contorno: 0.36 })
  // Os dois botões do foco, um de cada lado do braço.
  for (const lado of [-1, 1]) {
    o.bloco(capsula(lado * 4.4, -10, lado * 10.4, -10, 2.7), 9, 14.4, GRAFITE, 6 + lado, { camada: 2, contorno: 0.4 })
    o.bloco(capsula(lado * 10.4, -10, lado * 12.2, -10, 1.5), 10.2, 13.2, ACO, 8 + lado, { camada: 2 })
  }
  // A mesa preta e a lâmina, presa por duas garras.
  o.bloco(caixa(-9.6, -5.6, 9.6, 7.6, 1.4), 17, 19.6, PRETO_DE_PLASTICO, 10, { camada: 2, bisel: 0.9, contorno: 0.36 })
  o.chapa(caixa(-8.4, 0.8, 8.4, 5.6, 0.4), 20, LAMINA, 12, { camada: 3, contorno: 0.3, pincel: (x, y, s) => { if (Math.hypot(x * 0.6, y - 3.2) < 1.7) tinta(s, CORANTE); if (x > 5.6) tinta(s, [0xe8, 0xe2, 0xcc]) } })
  for (const lado of [-1, 1]) o.chapa(capsula(lado * 8.6, -2.6, lado * 5.4, 2.4, 0.6), 20.6, ACO, 14, { camada: 3, contorno: 0.4 })
  porTorneado(o, 0, 0, [21, 28], (t) => 1.8 + 2.8 * t, ACO, 16, { camada: 4 })
  o.bloco(capsula(0, -9, 0, -1.4, 5.2), 28, 34, BRANCO_GELO, 18, { camada: 5, bisel: 1.8, contorno: 0.4 })
  // Os canudos sobem para a frente, e acabam nas duas lentes.
  for (const lado of [-1, 1]) {
    for (let i = 0; i < DEGRAUS_DO_CANUDO; i += 1) o.bloco(capsula(lado * 2.7, -1 + i * 1.7, lado * 3.2, 1 + i * 1.7, 2.2), 33 + i * 1.5, 36 + i * 1.5, GRAFITE, 20 + i, { camada: 6, bisel: 0.7, contorno: 0.14 })
    o.bloco(elipse(lado * 3.4, 10.6, 3, 3), 41, 44, PRETO_DE_PLASTICO, 30, { camada: 7, contorno: 0.42 })
    o.chapa(elipse(lado * 3.4, 10.6, 1.9, 1.9), 44.2, [0x6c, 0x84, 0x90], 32, { camada: 7, pincel: (x, y, s) => { if (Math.hypot(x - lado * 3.4 + 0.6, y - 10) < 0.7) s[3] += 0.34 } })
  }
}

export const montarMicroscopio = naPegada(0.5, 0.6, (o) => porMicroscopio(o))
