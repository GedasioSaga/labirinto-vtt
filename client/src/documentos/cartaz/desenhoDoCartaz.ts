import { sorteio } from '../resolver'
import type { ManchasDoPapel } from '../tipos'

/**
 * AS MANCHAS DO CARTAZ (voltas 2 a 6 do conselho, 14 e 15/12/2026). O anel de
 * café do `Papel` é nítido e cai em qualquer lugar: no cartaz ele cortava a
 * moldura e lia como o círculo de seleção do mapa. Aqui a mancha é de chá, sem
 * anel, e cai no papel limpo entre o fio fino da moldura e a borda da foto
 * (~9% a 16% da largura, ou o espelho), ao lado da foto e acima da dobra (20% a
 * 40% da altura): não encosta em fio, na foto nem no título, e fica com papel
 * limpo em volta. Cada borrão tem um pedaço grande, três menores de tamanhos
 * diferentes na borda dele, num arco de ~70° a ~125° do contorno (o do meio no
 * lado sorteado, os outros a ~49° dele, cada um com um desvio: o contorno sai
 * irregular, sem ar de osso, e onde eles se cruzam o miolo escurece) e um
 * pingo separado. A tinta é
 * marrom de chá com um pouco da cor do papel. Mesma semente, mesmas manchas.
 */

/** As partes de um borrão: o grande, os menores na borda dele e o pingo separado. */
export type ParteDoBorrao = 'grande' | 'menor' | 'pingo'

/** Um pedaço de borrão, em % do cartaz (x e rx da largura, y e ry da altura). */
export interface BorraoDoCartaz {
  parte: ParteDoBorrao
  x: number
  y: number
  rx: number
  ry: number
  alfa: number
}

/** Um pedaço antes de ir para o lugar: dx e dy a partir do centro do grande. */
type PedacoSolto = Omit<BorraoDoCartaz, 'x' | 'y'> & { dx: number; dy: number }

/** Um trecho de % do cartaz. */
interface Trecho {
  de: number
  ate: number
}

const BORROES_POR_NIVEL: Readonly<Record<ManchasDoPapel, number>> = { 0: 0, 1: 1, 2: 2, 3: 3 }
/** A altura do cartaz em larguras (5 x 7): converte um tamanho da largura para a altura, e a mancha sai redonda. */
const ALTURA_EM_LARGURAS = 7 / 5
/**
 * O papel limpo do lado esquerdo, em % da largura (o direito é o espelho): do
 * fio fino da moldura (até 8,1%) à borda da foto (18%), com folga de mais de 1%.
 */
const ZONA_X: Trecho = { de: 9.3, ate: 15.8 }
/** Ao lado da foto e acima da dobra, em % da altura (o título acaba em ~17%). */
const ZONA_Y: Trecho = { de: 20.2, ate: 39.8 }
/** O raio do pedaço grande em % da largura, e quanto ele se estica para baixo (a água escorre). */
const GRANDE = { r: { de: 1.8, faixa: 0.4 }, esticado: { de: 1, faixa: 0.2 } }
/**
 * Os menores, em frações do raio do grande: a distância do centro dele, e o
 * arco onde eles se juntam (`abertura` em radianos entre um e o próximo, mais
 * um desvio cada: de ~70° a ~125° do contorno), para o borrão não sair simétrico.
 */
const MENOR = { distancia: { de: 0.88, faixa: 0.17 }, abertura: 0.85, desvio: 0.25, esticado: { de: 1, faixa: 0.15 } }
/** Os tamanhos dos três menores, do maior ao menor: o grande continua claramente maior que todos. */
const TAMANHOS_DOS_MENORES = [
  { de: 0.5, faixa: 0.12 },
  { de: 0.36, faixa: 0.1 },
  { de: 0.25, faixa: 0.07 },
] as const
/** O pingo, em fração do raio do grande, e a folga até a ponta mais longe dos pedaços, em % da altura. */
const PINGO = { r: { de: 0.26, faixa: 0.06 }, folga: { de: 1.2, faixa: 0.4 }, dx: 0.5 }
/** À vista no tamanho normal: de 12% a 15% de tinta por pedaço; onde os pedaços se cruzam, o miolo escurece mais. */
const ALFA = { de: 0.12, faixa: 0.03 }
/** O marrom do chá com um pouco da cor do papel: no creme e no verde, marrom, nunca cinza. */
const CHA = 'rgb(128, 70, 22)'
const PAPEL_NA_MANCHA = 12
/** A borda do pedaço: cheia até 88% do raio e some até 100%, sem anel e com pouco desfoque. */
const CHEIO_ATE = 88

/** Um número sorteado de `de` até `de + faixa`. */
function entre(proximo: () => number, intervalo: { de: number; faixa: number }): number {
  return intervalo.de + proximo() * intervalo.faixa
}

/**
 * O centro que põe os pedaços (de `menor` a `maior`, a partir dele) dentro do
 * trecho, sorteado entre as duas pontas. Se não couber, encosta no começo.
 */
function centroQueCabe(proximo: () => number, trecho: Trecho, menor: number, maior: number): number {
  const de = trecho.de - menor
  const ate = trecho.ate - maior
  return ate <= de ? de : de + proximo() * (ate - de)
}

/** Os pedaços de um borrão em volta do centro do grande: o grande, os menores num arco da borda dele e o pingo para `pingoPara` (-1 sobe, 1 desce). */
function pedacosSoltos(proximo: () => number, pingoPara: -1 | 1): PedacoSolto[] {
  const alfa = (): number => entre(proximo, ALFA)
  const r = entre(proximo, GRANDE.r)
  const esticado = entre(proximo, GRANDE.esticado)
  const pedacos: PedacoSolto[] = [{ parte: 'grande', dx: 0, dy: 0, rx: r, ry: (r * esticado) / ALTURA_EM_LARGURAS, alfa: alfa() }]
  const lado = proximo() * 2 * Math.PI
  for (const [i, tamanho] of TAMANHOS_DOS_MENORES.entries()) {
    const angulo = lado + (i - 1) * MENOR.abertura + (proximo() - 0.5) * 2 * MENOR.desvio
    const distancia = r * entre(proximo, MENOR.distancia)
    const rx = r * entre(proximo, tamanho)
    const ry = (rx * entre(proximo, MENOR.esticado)) / ALTURA_EM_LARGURAS
    pedacos.push({ parte: 'menor', dx: distancia * Math.cos(angulo), dy: (distancia * Math.sin(angulo) * esticado) / ALTURA_EM_LARGURAS, rx, ry, alfa: alfa() })
  }
  // O pingo fica depois da ponta mais longe dos pedaços naquela direção, com uma folga: separado de verdade.
  const rx = r * entre(proximo, PINGO.r)
  const ry = (rx * entre(proximo, MENOR.esticado)) / ALTURA_EM_LARGURAS
  const ponta = Math.max(...pedacos.map((p) => pingoPara * p.dy + p.ry))
  const dy = pingoPara * (ponta + entre(proximo, PINGO.folga) + ry)
  pedacos.push({ parte: 'pingo', dx: (proximo() - 0.5) * 2 * PINGO.dx, dy, rx, ry, alfa: alfa() })
  return pedacos
}

/** Um borrão inteiro no papel limpo do lado, dentro do `andar` (o trecho de altura dele). */
function umBorrao(proximo: () => number, direita: boolean, andar: Trecho, pingoPara: -1 | 1): BorraoDoCartaz[] {
  const soltos = pedacosSoltos(proximo, pingoPara)
  const x = centroQueCabe(proximo, ZONA_X, Math.min(...soltos.map((p) => p.dx - p.rx)), Math.max(...soltos.map((p) => p.dx + p.rx)))
  const y = centroQueCabe(proximo, andar, Math.min(...soltos.map((p) => p.dy - p.ry)), Math.max(...soltos.map((p) => p.dy + p.ry)))
  return soltos.map(({ dx, dy, ...pedaco }) => ({ ...pedaco, x: direita ? 100 - (x + dx) : x + dx, y: y + dy }))
}

/**
 * Os pedaços de borrão do nível de manchas: 1 borrão no nível 1 (um lado só),
 * 2 no 2, 3 no 3, alternando os lados. Dois do mesmo lado dividem a altura: o
 * de cima pinga para cima, o de baixo para baixo.
 */
export function manchasDoCartaz(semente: number, nivel: ManchasDoPapel): BorraoDoCartaz[] {
  const proximo = sorteio(semente ^ 0x6b2d)
  const primeiroADireita = proximo() < 0.5
  const lados = Array.from({ length: BORROES_POR_NIVEL[nivel] }, (_, i) => primeiroADireita !== (i % 2 === 1))
  return lados.flatMap((direita, i) => {
    const doLado = lados.filter((outro) => outro === direita).length
    const ordem = lados.slice(0, i).filter((outro) => outro === direita).length
    const altura = (ZONA_Y.ate - ZONA_Y.de) / doLado
    const andar = { de: ZONA_Y.de + ordem * altura, ate: ZONA_Y.de + (ordem + 1) * altura }
    const sorteado: -1 | 1 = proximo() < 0.5 ? -1 : 1
    const pingoPara: -1 | 1 = doLado === 1 ? sorteado : ordem === 0 ? -1 : 1
    return umBorrao(proximo, direita, andar, pingoPara)
  })
}

/** O fundo CSS das manchas do cartaz: cada pedaço é uma elipse cheia de borda curta, no marrom do chá com um pouco da cor do papel. */
export function fundoDasManchasDoCartaz(semente: number, nivel: ManchasDoPapel): string {
  const n1 = (v: number): string => v.toFixed(1)
  const tinta = `color-mix(in srgb, var(--cartaz-papel) ${PAPEL_NA_MANCHA}%, ${CHA})`
  return manchasDoCartaz(semente, nivel)
    .map(({ x, y, rx, ry, alfa }) => {
      const cor = `color-mix(in srgb, ${tinta} ${n1(alfa * 100)}%, transparent)`
      return `radial-gradient(ellipse ${n1(rx)}% ${n1(ry)}% at ${n1(x)}% ${n1(y)}%, ${cor} 0%, ${cor} ${CHEIO_ATE}%, transparent 100%)`
    })
    .join(', ')
}
