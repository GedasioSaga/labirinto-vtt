/**
 * CADEIRA DE RODAS vista de cima (lote M5 da Cidade viva, 28/12/2026): as duas rodas grandes dos lados, com o aro de empurrar, o
 * assento e o encosto de lona, os punhos atrás e os dois estribos na frente (ao sul), com as rodinhas.
 *
 * Como lê de longe: um quadrado de lona azul entre dois traços pretos compridos, com os pezinhos na frente. Senta uma pessoa
 * (`lib/mobilia/usoDoObjeto.ts`). Material: nenhum. Com manta e com soro moram em `versoes/cadeiraDeRodasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { amassado, BORRACHA, naPegada, porAlmofada } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, PRETO_DE_PLASTICO, type Obra } from './apoioDaLoja'
import { caixa, capsula, elipse } from './formas'
import { alturas } from './pilhaDeFatias'

const LONA: Rgb = [0x56, 0x70, 0x8c]
export const ASSENTO_DA_CADEIRA = 28
const RAIO = 17
/** O meio das rodas grandes, um pouco atrás do assento. */
const Y_DA_RODA = -3

/** Uma roda em pé, vista de lado na 3/4: cada altura é a corda do círculo naquele ponto. */
function porRoda(o: Obra, x: number, larg: number, raio: number, y: number, cor: Rgb, n: number, camada: number): void {
  for (const z of alturas(0.6, 2 * raio, 1.4)) {
    const meia = Math.sqrt(Math.max(0.5, raio * raio - (z - raio) ** 2))
    o.chapa(caixa(x - larg, y - meia, x + larg, y + meia, 0.8), z, cor, n, { camada, bisel: 0.6, contorno: 0.16 })
  }
}

export function porCadeira(o: Obra, a: number, b: number): void {
  o.sombra(caixa(-a + 1.4, Y_DA_RODA - RAIO, -a + 6, Y_DA_RODA + RAIO, 2), 34)
  o.sombra(caixa(a - 6, Y_DA_RODA - RAIO, a - 1.4, Y_DA_RODA + RAIO, 2), 34)
  o.sombra(caixa(-11.6, -13, 11.6, 11, 2), ASSENTO_DA_CADEIRA, 0.2, true)
  // As rodinhas da frente, os tubos que descem e os estribos.
  for (const lado of [-1, 1]) {
    porRoda(o, lado * 12.4, 1.4, 4, 17, BORRACHA, 1, 1)
    o.bloco(capsula(lado * 10.4, 9, lado * 7.4, b - 7, 1.1), 9, 12, ACO, 3)
    o.bloco(caixa(Math.min(lado * 1.6, lado * 10.4), b - 8, Math.max(lado * 1.6, lado * 10.4), b - 1.4, 1.2), 7, 9.4, PRETO_DE_PLASTICO, 5, { contorno: 0.4 })
  }
  // A cruzeta e o assento de lona, mais fundo no meio.
  o.bloco(caixa(-11.8, -11, 11.8, 11.6, 1.4), 22, 24, ACO, 7)
  porAlmofada(o, caixa(-11.2, -10.6, 11.2, 12, 2.4), 24, ASSENTO_DA_CADEIRA, LONA, 8, { camada: 2, bisel: 2, pincel: (x, y, s, z, topo) => { amassado(0.05)(x, y, s, z, topo); if (topo) s[3] -= 0.1 * (1 - Math.abs(x) / 11) } })
  o.bloco(caixa(-11.4, -14.4, 11.4, -10.4, 1.6), 24, 52, LONA, 10, { camada: 2, contorno: 0.36, pincel: (x, _y, s, _z, topo) => { if (!topo) s[3] -= 0.08 * (1 - Math.abs(x) / 11) } })
  for (const lado of [-1, 1]) {
    o.bloco(capsula(lado * 11.6, -12.4, lado * 11.6, -b + 8, 1.2), 50, 53, ACO, 12, { camada: 3 })
    o.bloco(capsula(lado * 11.6, -b + 7, lado * 11.6, -b + 1.8, 1.8), 49.6, 53.4, PRETO_DE_PLASTICO, 14, { camada: 3 })
    porRoda(o, lado * (a - 2.8), 1.7, RAIO, Y_DA_RODA, BORRACHA, 16, 1)
    porRoda(o, lado * (a - 5.4), 0.7, RAIO - 2, Y_DA_RODA, ARAME, 18, 1)
    o.bloco(elipse(lado * (a - 2.8), Y_DA_RODA, 1, 2), RAIO - 2, RAIO + 2, ACO, 20)
    // O apoio do braço, por dentro da roda.
    o.bloco(caixa(lado * 12.4 - 1.7, -9.6, lado * 12.4 + 1.7, 6.4, 1.6), 38, 41, PRETO_DE_PLASTICO, 22, { camada: 3, contorno: 0.4 })
  }
}

export const montarCadeiraDeRodas = naPegada(0.7, 1, porCadeira)
