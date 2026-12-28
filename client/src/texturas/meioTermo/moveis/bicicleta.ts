/**
 * BICICLETA vista de cima (lote M8 da Cidade viva, 28/12/2026): o guidão, o selim, o quadro fino entre os dois pneus e os pedais.
 * De cima ela é um fio; por isso o pneu e o tubo são um tico mais grossos que os de verdade. A frente é a direita.
 *
 * Como lê de longe: um risco com uma travessa e um selim. Material: `pintura` (o quadro). As outras versões (com cesta, tombada)
 * moram em `versoes/bicicletaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { lisa, sombraVarrida } from './apoioDasReferencias'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { LANTERNA, LIGA, PLASTICO } from './daCarroceria/carroceria'
import { aroEmPe } from './daCarroceria/duasRodas'
import { cadeia, caixa, capsula, elipse, poligono, uniao, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { novoFatiador, type Fatiador } from './pilhaDeFatias'

/** 1,4 x 0,6 casa. */
const PEGADA: Ponto = [39.2, 16.8]
export const SELIM: Rgb = [0x74, 0x54, 0x40]

/** Só o corpo da bicicleta em pé, na pilha dada: o bicicletário põe três, cada uma no seu lugar. */
export function porBicicleta(f: Fatiador, k: number, cor: Rgb): void {
  const p = (pontos: readonly (readonly [number, number])[]): Ponto[] => pontos.map(([x, y]) => [x * k, y * k])
  const r = 15 * k
  aroEmPe(f, -23.4 * k, r, 2.6 * k, 3.6 * k, k, 8300)
  aroEmPe(f, 23.4 * k, r, 2.6 * k, 3.6 * k, k, 8304)
  // O quadro: o tubo de cima, o de baixo, o do selim e o garfo, cada um na sua altura.
  const tubo = (x0: number, x1: number, z0: number, z1: number, grosso: number, semente: number): void => {
    const partes = 24
    for (let i = 0; i < partes; i += 1) {
      const [a, b] = [i / partes, (i + 1) / partes]
      const [xa, xb] = [x0 + (x1 - x0) * a, x0 + (x1 - x0) * b]
      f.fatia(1, (z0 + (z1 - z0) * a) * k, capsula(xa * k, 0, xb * k, 0, grosso * k), { classe: 'liso', rgb: cor }, lisa(0.98, undefined, semente))
    }
  }
  tubo(-3, 14, 12, 32, 1.7, 8310)
  tubo(-3, -9.4, 12, 38, 1.5, 8312)
  tubo(-23.4, -8, 15, 33, 1.3, 8314)
  tubo(23.4, 14, 15, 40, 1.6, 8316)
  tubo(-8.4, 14.4, 34, 36, 1.9, 8318)
  // O pedivela com os dois pedais, um para cada lado.
  bloco(f, elipse(-3 * k, 3 * k, 4.4 * k, 1 * k), 9 * k, 15 * k, LIGA, k, 8320)
  bloco(f, caixa(1.6 * k, 5 * k, 5.6 * k, 10 * k, 0.8 * k), 10 * k, 12 * k, PLASTICO, k, 8322)
  bloco(f, caixa(-11 * k, -10 * k, -7 * k, -5 * k, 0.8 * k), 10 * k, 12 * k, PLASTICO, k, 8324)
  // Os para-lamas, na cor do quadro, e o olho de gato.
  bloco(f, capsula(-36 * k, 0, -20 * k, 0, 2.6 * k), 30.4 * k, 31.6 * k, cor, k, 8326)
  bloco(f, capsula(20 * k, 0, 35 * k, 0, 2.4 * k), 30.4 * k, 31.6 * k, cor, k, 8327)
  bloco(f, caixa(-38.6 * k, -2 * k, -36.4 * k, 2 * k, 0.6 * k), 26 * k, 30 * k, LANTERNA, k, 8328)
  // O selim em gota e o guidão com os punhos.
  bloco(f, uniao(elipse(-13 * k, 0, 4.4 * k, 5.2 * k), poligono(p([[-13, -4.6], [-13, 4.6], [-1.4, 1.1], [-1.4, -1.1]]))), 39 * k, 43 * k, SELIM, k, 8330)
  bloco(f, cadeia(p([[8.6, -14], [14, -10], [16, 0], [14, 10], [8.6, 14]]), 1.2 * k), 43 * k, 45 * k, LIGA, k, 8332)
  for (const lado of [-1, 1]) bloco(f, capsula(4.8 * k, lado * 14.6 * k, 9.6 * k, lado * 13.4 * k, 1.8 * k), 43 * k, 46 * k, SELIM, k, 8334)
}

/** A bicicleta em pé, com o que vai no guidão. */
export function bicicleta(c: ContextoDoMovel, cena: Cena, naFrente?: (f: Fatiador, k: number) => void): void {
  const k = Math.min(c.hw / PEGADA[0], c.hh / PEGADA[1])
  cena.corDoPiso = ESCURO_NEUTRO
  const f = novoFatiador(c.peca, cena, c.giro)
  porBicicleta(f, k, c.m.pintura.rgb)
  naFrente?.(f, k)
  f.fechar()
  // A sombra comprida e fina dos aros: é ela que diz que a bicicleta está de pé.
  for (const x of [-23.4 * k, 23.4 * k]) cena.sombras.push(sombraVarrida(x - 11 * k, -1.8 * k, x + 11 * k, 1.8 * k, 26 * k, f.q, 0.22, 2))
  cena.sombras.push(contato(elipse(0, 0, 37 * k, 3.4 * k), 0.34))
}

export const montarBicicleta: MontarMovel = (c, cena) => bicicleta(c, cena)
