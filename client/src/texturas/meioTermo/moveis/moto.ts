/**
 * MOTO vista de cima (lote M8 da Cidade viva, 28/12/2026): o guidão atravessado com os dois punhos e os espelhos, o tanque
 * bojudo, o banco comprido e os dois pneus nas pontas. A frente é a direita.
 *
 * Como lê de longe: um fuso com uma travessa na frente. Material: `pintura` (o tanque, os para-lamas e a rabeta). As outras versões
 * (com baú de entrega, tombada) moram em `versoes/motoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { sombraVarrida } from './apoioDasReferencias'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { FAROL, LANTERNA, LIGA, PLASTICO } from './daCarroceria/carroceria'
import { aroEmPe } from './daCarroceria/duasRodas'
import { cadeia, caixa, capsula, elipse, poligono, uniao, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { novoFatiador, type Fatiador } from './pilhaDeFatias'

/** 1,5 x 0,7 casa. */
const PEGADA: Ponto = [42, 19.6]
export const BANCO: Rgb = [0x4a, 0x48, 0x48]
export const MOTOR: Rgb = [0x86, 0x88, 0x88]

/** A moto em pé, com o que vai na garupa. */
export function moto(c: ContextoDoMovel, cena: Cena, garupa?: (f: Fatiador, k: number) => void): void {
  const k = Math.min(c.hw / PEGADA[0], c.hh / PEGADA[1])
  const cor = c.m.pintura.rgb
  const p = (pontos: readonly (readonly [number, number])[]): Ponto[] => pontos.map(([x, y]) => [x * k, y * k])
  cena.corDoPiso = ESCURO_NEUTRO
  const f = novoFatiador(c.peca, cena, c.giro)
  const r = 12.6 * k
  aroEmPe(f, -28 * k, r, 4.6 * k, 6.4 * k, k, 8200)
  aroEmPe(f, 28.4 * k, r, 4.2 * k, 5.2 * k, k, 8204)
  // O motor, o escapamento do lado direito e a balança.
  bloco(f, caixa(-9 * k, -6 * k, 12 * k, 6 * k, 2 * k), 8 * k, 24 * k, MOTOR, k, 8210)
  bloco(f, caixa(-28 * k, -4.6 * k, -8 * k, 4.6 * k, 1 * k), 11 * k, 14 * k, PLASTICO, k, 8212)
  bloco(f, capsula(8 * k, 8 * k, -31 * k, 9.4 * k, 2.4 * k), 10 * k, 15 * k, LIGA, k, 8214)
  // A bengala, o para-lama da frente e o de trás com a lanterna.
  for (const lado of [-1, 1]) bloco(f, capsula(17 * k, lado * 4 * k, 26 * k, lado * 4 * k, 1.2 * k), 14 * k, 34 * k, LIGA, k, 8216)
  bloco(f, capsula(21 * k, 0, 35 * k, 0, 3.6 * k), 25 * k, 28 * k, cor, k, 8218)
  bloco(f, poligono(p([[-37, -3], [-37, 3], [-20, 6], [-20, -6]])), 28 * k, 33 * k, cor, k, 8220)
  bloco(f, caixa(-39.4 * k, -3 * k, -36 * k, 3 * k, 1 * k), 28 * k, 32 * k, LANTERNA, k, 8222)
  // O banco comprido, com a costura entre o piloto e a garupa.
  bloco(f, uniao(elipse(-10 * k, 0, 9 * k, 6.6 * k), poligono(p([[-31, -4], [-31, 4], [-10, 6.2], [-10, -6.2]]))), 31 * k, 36 * k, BANCO, k, 8224, (_u, _v, x, _y, _q, s) => {
    if (Math.abs(x / k + 17) < 0.8) s[3] -= 0.14
    else if (x / k < -17) s[3] += 0.05
  })
  // O tanque, com a tampa.
  bloco(f, uniao(elipse(7.6 * k, 0, 10.6 * k, 7.6 * k), elipse(1 * k, 0, 8 * k, 5.4 * k)), 28 * k, 39 * k, cor, k, 8226)
  bloco(f, elipse(8.4 * k, 0, 2.2 * k, 2.2 * k), 39 * k, 40.4 * k, LIGA, k, 8228)
  // O farol, o painel e o guidão com os punhos e os espelhos.
  bloco(f, elipse(25.6 * k, 0, 4 * k, 5 * k), 30 * k, 38 * k, FAROL, k, 8230)
  bloco(f, caixa(19 * k, -4.4 * k, 24 * k, 4.4 * k, 1.6 * k), 34 * k, 40.6 * k, PLASTICO, k, 8232)
  bloco(f, cadeia(p([[14.6, -16], [19.6, -8], [20.4, 0], [19.6, 8], [14.6, 16]]), 1.3 * k), 41 * k, 43 * k, LIGA, k, 8234)
  for (const lado of [-1, 1]) {
    bloco(f, capsula(12.4 * k, lado * 17.4 * k, 16 * k, lado * 12.6 * k, 2 * k), 41 * k, 44 * k, BANCO, k, 8236)
    bloco(f, capsula(18 * k, lado * 10.6 * k, 21.4 * k, lado * 14 * k, 0.7 * k), 43 * k, 50 * k, PLASTICO, k, 8238)
    bloco(f, elipse(22 * k, lado * 15 * k, 1.8 * k, 3.2 * k), 49 * k, 52 * k, PLASTICO, k, 8240)
  }
  garupa?.(f, k)
  f.fechar()
  cena.sombras.push(sombraVarrida(-36 * k, -7 * k, 36 * k, 7 * k, 30 * k, f.q, 0.24, 3), contato(elipse(0, 0, 38 * k, 7 * k), 0.3))
}

export const montarMoto: MontarMovel = (c, cena) => moto(c, cena)
