import { sorteio } from '../resolver'
import type { ManchasDoPapel } from '../tipos'

/**
 * AS MANCHAS DO CARTAZ (voltas 2 a 4 do conselho, 14/12/2026). O anel de café
 * do `Papel` é nítido e cai em qualquer lugar: no cartaz ele cortava a moldura e
 * lia como o círculo de seleção do mapa. Aqui a mancha é de água velha, fraca e
 * sem contorno, e só cai nos LADOS do papel, perto da beirada tostada: nunca na
 * moldura do retrato nem na caixa de uma linha de texto (título, VIVO OU MORTO,
 * nome, valor), que vão de ~10% a ~90% da largura. Cada borrão tem um pedaço
 * grande, seis menores sobrepostos (o contorno sai irregular, não oval, e o
 * miolo escurece onde eles se cruzam) e um pingo separado. A tinta é um pardo
 * acinzentado: no tostado quente da beirada, a mancha de água ainda se destaca. Mesma semente, mesmas
 * manchas.
 */

/** Um pedaço de borrão, em % do cartaz (x e rx da largura, y e ry da altura). */
export interface BorraoDoCartaz {
  x: number
  y: number
  rx: number
  ry: number
  alfa: number
}

const BORROES_POR_NIVEL: Readonly<Record<ManchasDoPapel, number>> = { 0: 0, 1: 1, 2: 2, 3: 3 }
/** A faixa do lado esquerdo, em % da largura (o direito é o espelho): da beirada até antes dos fios do VIVO OU MORTO. */
const LADO = { de: 2.5, ate: 9.5 }
/**
 * O centro do pedaço grande, em % da altura: ao lado do título e do retrato. Fica
 * fora da faixa entre o fim da moldura do retrato e o VIVO OU MORTO (~64% a 78%),
 * e o pingo, que sai dele para cima ou para baixo, também.
 */
const CENTRO_Y = { de: 14, ate: 56 }
/** Acima disto o pingo sai para cima; abaixo, para baixo: os dois ficam longe da faixa de baixo do retrato. */
const VIRADA_DO_PINGO = 40
const GRANDE = { rx: { de: 2.6, faixa: 0.9 }, ry: { de: 6, faixa: 4 } }
const MENOR = { dx: 0.8, dy: 2.5, rx: { de: 1.6, faixa: 1 }, ry: { de: 3, faixa: 2.5 } }
/** Os menores sobrepostos ao grande: o miolo escurece onde eles se cruzam, e o contorno sai irregular. */
const MENORES_POR_BORRAO = 6
const PINGO = { rx: { de: 0.8, faixa: 0.6 }, ry: { de: 1.2, faixa: 1 }, folga: { de: 1.5, faixa: 1.5 } }
/** Fraca e à vista: de 6% a 9% de tinta por pedaço; onde os pedaços se cruzam, o miolo escurece um pouco mais. */
const ALFA = { de: 0.06, faixa: 0.03 }

/** O centro x que cabe na faixa do lado com o raio dado (o esquerdo; o direito é o espelho). */
function xNoLado(proximo: () => number, rx: number, perto?: number): number {
  const min = LADO.de + rx
  const max = LADO.ate - rx
  const x = perto === undefined ? min + proximo() * (max - min) : perto + (proximo() - 0.5) * 2 * MENOR.dx
  return Math.min(max, Math.max(min, x))
}

/** Os pedaços de um borrão: o grande, os menores sobrepostos e o pingo separado. */
function umBorrao(proximo: () => number, direita: boolean): BorraoDoCartaz[] {
  const alfa = (): number => ALFA.de + proximo() * ALFA.faixa
  const espelho = (x: number): number => (direita ? 100 - x : x)
  const rxGrande = GRANDE.rx.de + proximo() * GRANDE.rx.faixa
  const ryGrande = GRANDE.ry.de + proximo() * GRANDE.ry.faixa
  const xGrande = xNoLado(proximo, rxGrande)
  const yGrande = CENTRO_Y.de + proximo() * (CENTRO_Y.ate - CENTRO_Y.de)
  const pedacos: BorraoDoCartaz[] = [{ x: espelho(xGrande), y: yGrande, rx: rxGrande, ry: ryGrande, alfa: alfa() }]
  let alcance = ryGrande
  for (let i = 0; i < MENORES_POR_BORRAO; i++) {
    const rx = MENOR.rx.de + proximo() * MENOR.rx.faixa
    const ry = MENOR.ry.de + proximo() * MENOR.ry.faixa
    const dy = (proximo() - 0.5) * 2 * MENOR.dy
    pedacos.push({ x: espelho(xNoLado(proximo, rx, xGrande)), y: yGrande + dy, rx, ry, alfa: alfa() })
    alcance = Math.max(alcance, Math.abs(dy) + ry)
  }
  // O pingo fica depois da ponta mais longe dos pedaços, com uma folga: separado de verdade.
  const rxPingo = PINGO.rx.de + proximo() * PINGO.rx.faixa
  const ryPingo = PINGO.ry.de + proximo() * PINGO.ry.faixa
  const distancia = alcance + PINGO.folga.de + proximo() * PINGO.folga.faixa + ryPingo
  const yPingo = yGrande > VIRADA_DO_PINGO ? yGrande - distancia : yGrande + distancia
  pedacos.push({ x: espelho(xNoLado(proximo, rxPingo, xGrande)), y: yPingo, rx: rxPingo, ry: ryPingo, alfa: alfa() })
  return pedacos
}

/** Os pedaços de borrão do nível de manchas: 1 borrão no nível 1, 2 no 2, 3 no 3, alternando os lados. */
export function manchasDoCartaz(semente: number, nivel: ManchasDoPapel): BorraoDoCartaz[] {
  const proximo = sorteio(semente ^ 0x6b2d)
  const primeiroADireita = proximo() < 0.5
  const pedacos: BorraoDoCartaz[] = []
  for (let i = 0; i < BORROES_POR_NIVEL[nivel]; i++) pedacos.push(...umBorrao(proximo, primeiroADireita !== (i % 2 === 1)))
  return pedacos
}

/** O fundo CSS das manchas do cartaz: cada pedaço é uma elipse que some aos poucos, sem anel. */
export function fundoDasManchasDoCartaz(semente: number, nivel: ManchasDoPapel): string {
  const n1 = (v: number): string => v.toFixed(1)
  return manchasDoCartaz(semente, nivel)
    .map(
      ({ x, y, rx, ry, alfa }) =>
        `radial-gradient(ellipse ${n1(rx)}% ${n1(ry)}% at ${n1(x)}% ${n1(y)}%, rgba(78, 64, 44, ${alfa.toFixed(3)}) 0%, rgba(78, 64, 44, ${(alfa * 0.85).toFixed(3)}) 55%, transparent 100%)`,
    )
    .join(', ')
}
