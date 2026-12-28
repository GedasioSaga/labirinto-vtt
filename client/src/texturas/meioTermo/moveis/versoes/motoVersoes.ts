/** As versões da MOTO (28/12/2026): a 1ª, parada, é o desenho de `../moto.ts`. */
import type { Rgb } from '../../../ruido'
import { ESCURO_NEUTRO } from '../apoioDaPericia'
import { bloco } from '../apoioDosBlocos'
import { levada } from '../apoioDosCaixotes'
import { FAROL, LANTERNA, LIGA, PLASTICO } from '../daCarroceria/carroceria'
import { aroDeitado } from '../daCarroceria/duasRodas'
import { cadeia, caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { BANCO, moto, MOTOR } from '../moto'
import { contato } from '../motor'
import { novoFatiador, sombraNoAr } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const CLARO_DO_BAU: Rgb = [0xd8, 0xd4, 0xc8]

export const versoesDaMoto = {
  // O baú quadrado do entregador, na cor da moto, com a tampa clara. Sem letreiro.
  entrega: (c, cena) =>
    moto(c, cena, (f, k) => {
      const [x, y] = [-24 * k, 13 * k]
      bloco(f, caixa(x - y, -y, x + y, y, 2.4 * k), 35 * k, 60 * k, c.m.pintura.rgb, k, 8250, (_u, _v, px, py, _p, s) => {
        const beira = Math.min(y - Math.abs(py), y - Math.abs(px - x)) / k
        if (beira > 2.6 && beira < 4) [s[0], s[1], s[2]] = CLARO_DO_BAU
        else if (beira >= 4 && Math.abs(px - x) < 1 * k) s[3] -= 0.12
      })
    }),
  // Caída de lado: de cima se vê o perfil dela.
  tombada: (c, cena) => {
    const k = Math.min(c.hw / 42, c.hh / 30.8)
    const cor = c.m.pintura.rgb
    cena.corDoPiso = ESCURO_NEUTRO
    const f = novoFatiador(c.peca, cena, c.giro)
    const lugar = { x: 0, y: 1 * k, ang: -0.1 }
    const em = (forma: Forma): Forma => levada(forma, lugar)
    const p = (pontos: readonly (readonly [number, number])[]): Ponto[] => pontos.map(([x, y]) => [x * k, y * k])
    const roda = (x: number, y: number): Ponto => [lugar.x + (x * Math.cos(lugar.ang) - y * Math.sin(lugar.ang)) * k, lugar.y + (x * Math.sin(lugar.ang) + y * Math.cos(lugar.ang)) * k]
    const [atras, frente] = [roda(-27, 11.6), roda(27.4, 11.6)]
    aroDeitado(f, atras[0], atras[1], 12.8 * k, 4.4 * k, 1 * k, 4, k, 8260)
    aroDeitado(f, frente[0], frente[1], 12.8 * k, 3.8 * k, 1 * k, 4, k, 8266)
    bloco(f, em(capsula(20 * k, -11 * k, 27.4 * k, 11.6 * k, 1.8 * k)), 3 * k, 8 * k, LIGA, k, 8270)
    bloco(f, em(capsula(-6 * k, 8 * k, -27 * k, 11.6 * k, 1.9 * k)), 3 * k, 7 * k, PLASTICO, k, 8272)
    bloco(f, em(caixa(-10 * k, -4 * k, 11 * k, 13 * k, 3 * k)), 3 * k, 11 * k, MOTOR, k, 8274, (_u, _v, _x, y, _q, s) => {
      if (((y / k / 2.7) % 1 + 1) % 1 < 0.3) s[3] -= 0.13
    })
    bloco(f, em(elipse(0, 7 * k, 5 * k, 5 * k)), 11 * k, 13 * k, LIGA, k, 8276)
    bloco(f, em(cadeia(p([[9, 12], [-4, 16], [-31, 14]]), 2.2 * k)), 8 * k, 12 * k, LIGA, k, 8278)
    bloco(f, em(poligono(p([[-37, -13], [-34, -8.6], [-12, -5], [-10, -11]]))), 4 * k, 9 * k, cor, k, 8280)
    bloco(f, em(caixa(-39.6 * k, -13.4 * k, -36 * k, -9 * k, 1 * k)), 4 * k, 8 * k, LANTERNA, k, 8282)
    bloco(f, em(cadeia(p([[-33, -14.6], [-18, -13], [-6, -11.4]]), 2.7 * k)), 5 * k, 10 * k, BANCO, k, 8284)
    bloco(f, em(uniao(elipse(7 * k, -11.6 * k, 10.4 * k, 6 * k), elipse(0, -10 * k, 7 * k, 4.6 * k))), 4 * k, 13 * k, cor, k, 8286)
    bloco(f, em(elipse(25 * k, -10 * k, 4.4 * k, 4.8 * k)), 4 * k, 10 * k, FAROL, k, 8288)
    bloco(f, em(cadeia(p([[20, -12], [17, -18], [9.6, -20.6]]), 1.3 * k)), 9 * k, 12 * k, LIGA, k, 8290)
    bloco(f, em(capsula(12.6 * k, -20 * k, 6.6 * k, -21.4 * k, 2 * k)), 9 * k, 13 * k, BANCO, k, 8292)
    bloco(f, em(elipse(21 * k, -22 * k, 3.2 * k, 2 * k)), 9 * k, 11 * k, PLASTICO, k, 8294)
    // A gota de óleo que escorreu do motor.
    f.fatia(0, 0.1 * k, uniao(elipse(2 * k, 24 * k, 9 * k, 4 * k), elipse(8 * k, 27 * k, 4 * k, 2 * k)), { classe: 'liso', rgb: [0x4a, 0x44, 0x40] }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.5, suave: 1.2 * k, semente: 8296 })
    f.fechar()
    cena.sombras.push(sombraNoAr(em(caixa(-32 * k, -14 * k, 32 * k, 20 * k, 9 * k)), 6 * k, f.q, 0.2, 3), contato(em(elipse(0, 4 * k, 38 * k, 17 * k)), 0.24))
  },
} as const satisfies VersoesDesenhadas
