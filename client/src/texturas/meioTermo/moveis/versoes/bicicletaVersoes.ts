/** As versões da BICICLETA (28/12/2026): a 1ª, em pé, é o desenho de `../bicicleta.ts`. */
import { ESCURO_NEUTRO } from '../apoioDaPericia'
import { bloco } from '../apoioDosBlocos'
import { levada } from '../apoioDosCaixotes'
import { bicicleta, SELIM } from '../bicicleta'
import { LANTERNA, LIGA, PLASTICO } from '../daCarroceria/carroceria'
import { aroDeitado } from '../daCarroceria/duasRodas'
import { anel, cadeia, caixa, capsula, elipse, menos, type Forma, type Ponto } from '../formas'
import { contato, type MaterialDaPeca } from '../motor'
import { novoFatiador, sombraNoAr } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const VIME: MaterialDaPeca = { classe: 'palha', rgb: [0xb4, 0x90, 0x60] }

export const versoesDaBicicleta = {
  // A cesta de vime na frente do guidão, com um pão e um embrulho dentro.
  comCesta: (c, cena) =>
    bicicleta(c, cena, (f, k) => {
      const fora = caixa(17.6 * k, -10 * k, 35 * k, 10 * k, 3 * k)
      const dentro = caixa(19.8 * k, -7.8 * k, 32.8 * k, 7.8 * k, 2 * k)
      bloco(f, dentro, 33 * k, 34 * k, SELIM, k, 8340)
      for (let z = 33; z <= 46; z += 1.4) f.fatia(1, z * k, menos(fora, dentro), VIME, { tabua: 1.8 * k, bisel: 0.9 * k, contorno: z > 44.6 ? 0.36 : 0.12, luz: z > 44.6 ? 0.05 : -0.05, semente: 8342 })
      bloco(f, capsula(22 * k, -4 * k, 30 * k, -5 * k, 2.2 * k), 35 * k, 44 * k, [0xc8, 0x9c, 0x62], k, 8344)
      bloco(f, caixa(21.4 * k, 0, 29 * k, 6.4 * k, 1 * k), 35 * k, 43 * k, [0xc4, 0xbc, 0xa8], k, 8346)
    }),
  // Largada no chão: de cima se vê o desenho inteiro dela.
  tombada: (c, cena) => {
    const k = Math.min(c.hw / 39.2, c.hh / 25.2)
    const cor = c.m.pintura.rgb
    cena.corDoPiso = ESCURO_NEUTRO
    const f = novoFatiador(c.peca, cena, c.giro)
    const giro = 0.12
    const em = (forma: Forma): Forma => levada(forma, { x: 0, y: 0, ang: giro })
    const ponto = (x: number, y: number): Ponto => [(x * Math.cos(giro) - y * Math.sin(giro)) * k, (x * Math.sin(giro) + y * Math.cos(giro)) * k]
    const [atras, frente] = [ponto(-22, 7), ponto(23.4, 6.4)]
    aroDeitado(f, atras[0], atras[1], 14.4 * k, 2.5 * k, 0.6 * k, 5, k, 8350)
    aroDeitado(f, frente[0], frente[1], 14.4 * k, 2.5 * k, 0.6 * k, 5, k, 8356)
    const tubo = (pontos: readonly Ponto[], grosso: number, z: number, semente: number): void => bloco(f, em(cadeia(pontos.map(([x, y]): Ponto => [x * k, y * k]), grosso * k)), z * k, (z + 3) * k, cor, k, semente)
    tubo([[-22, 7], [-2, 9.6], [-9, -8.6], [-22, 7]], 1.4, 2, 8362)
    tubo([[-2, 9.6], [15.6, -6.6], [-8.4, -7]], 1.7, 3, 8364)
    tubo([[23.4, 6.4], [15.6, -6.6], [13.6, -12]], 1.6, 3, 8366)
    bloco(f, em(elipse(-2 * k, 9.6 * k, 4 * k, 4 * k)), 5 * k, 7 * k, LIGA, k, 8368)
    bloco(f, em(capsula(-2 * k, 9.6 * k, 3.4 * k, 15 * k, 0.9 * k)), 7 * k, 9 * k, LIGA, k, 8370)
    bloco(f, em(caixa(1.4 * k, 13.6 * k, 6.4 * k, 17 * k, 0.8 * k)), 7 * k, 10 * k, PLASTICO, k, 8372)
    bloco(f, em(capsula(-9 * k, -8.6 * k, -10.4 * k, -12 * k, 1 * k)), 4 * k, 6 * k, LIGA, k, 8374)
    bloco(f, em(capsula(-15.6 * k, -13.4 * k, -5.6 * k, -12.6 * k, 2.1 * k)), 4 * k, 8 * k, SELIM, k, 8376)
    bloco(f, em(cadeia([[13.6 * k, -12 * k], [17.6 * k, -15 * k], [20 * k, -12 * k]], 1.2 * k)), 5 * k, 8 * k, LIGA, k, 8378)
    bloco(f, em(capsula(19.8 * k, -13 * k, 18 * k, -8.6 * k, 1.7 * k)), 6 * k, 9 * k, SELIM, k, 8380)
    bloco(f, em(elipse(-34.6 * k, -2 * k, 1.8 * k, 1.8 * k)), 3 * k, 6 * k, LANTERNA, k, 8382)
    f.fechar()
    cena.sombras.push(sombraNoAr(anel(atras[0], atras[1], 14.4 * k, 14.4 * k, 11.4 * k, 11.4 * k), 5 * k, f.q, 0.26, 1.6), sombraNoAr(anel(frente[0], frente[1], 14.4 * k, 14.4 * k, 11.4 * k, 11.4 * k), 5 * k, f.q, 0.26, 1.6), contato(em(cadeia([[-22 * k, 7 * k], [-9 * k, -8 * k], [15 * k, -7 * k], [23 * k, 6 * k]], 3 * k)), 0.26))
  },
} as const satisfies VersoesDesenhadas
