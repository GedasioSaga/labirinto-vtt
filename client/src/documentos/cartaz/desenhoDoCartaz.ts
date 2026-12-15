import { sorteio } from '../resolver'
import type { ManchasDoPapel } from '../tipos'

/**
 * AS MANCHAS DO CARTAZ (voltas 2 a 5 do conselho, 14/12/2026). O anel de café
 * do `Papel` é nítido e cai em qualquer lugar: no cartaz ele cortava a moldura e
 * lia como o círculo de seleção do mapa. Aqui a mancha é de chá ou café, sem
 * anel, e só cai nos LADOS do papel, na faixa de 2,5% a 9,5% da largura: nunca
 * na moldura do retrato, numa linha de texto (título, VIVO OU MORTO, nome,
 * valor) nem na dobra horizontal. O pedaço grande fica longe da beirada
 * tostada, com papel em volta. Cada borrão tem um pedaço grande, três menores
 * na borda de cima e na de baixo dele (o contorno sai irregular, e onde eles se cruzam o miolo
 * escurece) e um pingo separado. A tinta é o marrom do chá misturado à cor do
 * próprio papel. Mesma semente, mesmas manchas.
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

const BORROES_POR_NIVEL: Readonly<Record<ManchasDoPapel, number>> = { 0: 0, 1: 1, 2: 2, 3: 3 }
/** A altura do cartaz em larguras (5 x 7): converte um tamanho da largura para a altura, e a mancha sai redonda. */
const ALTURA_EM_LARGURAS = 7 / 5
/** A faixa do lado esquerdo, em % da largura (o direito é o espelho): da beirada até antes dos fios do VIVO OU MORTO. */
const LADO = { de: 2.5, ate: 9.5 }
/** O pedaço grande começa a 4% da borda ou mais: entre ele e a beirada tostada sobra papel. */
const LONGE_DA_BEIRADA = 4
/** Os menores e o pingo também não encostam na beirada. */
const PERTO_DA_BEIRADA = 3.2
/**
 * O centro do pedaço grande, em % da altura: ao lado do título e do retrato
 * (de 14% a 56%), fora da faixa da dobra horizontal (44% a 50%) com a folga dos
 * menores, que se afastam do centro até ~3,3% da altura.
 */
const CENTRO_Y = [
  { de: 14, ate: 40.5 },
  { de: 53.5, ate: 56 },
  // O pingo de baixo sai até ~7,5% do centro: de 56%, chega a ~63,5%, antes da faixa de baixo do retrato.
] as const
/** Acima da dobra o pingo sai para cima; abaixo, para baixo: os dois ficam longe da dobra e da faixa de baixo do retrato. */
const DOBRA_Y = 47
/** O raio do pedaço grande em % da largura (o mais largo que a faixa deixa), e quanto ele se estica para baixo (a água escorre). */
const GRANDE = { r: { de: 2.3, faixa: 0.45 }, esticado: { de: 1.15, faixa: 0.3 } }
/**
 * Os menores, em frações do raio do grande: o tamanho e a distância do centro
 * dele. Ficam na borda de cima e na de baixo (a faixa é estreita dos lados),
 * mais para fora que para dentro: o contorno sai com calombos, e cada menor se
 * vê inteiro, emendado ao grande por uma costura um pouco mais escura.
 */
const MENOR = { distancia: { de: 0.95, faixa: 0.2 }, giro: 0.6, esticado: { de: 1, faixa: 0.3 } }
/** Os tamanhos dos três menores, do maior ao menor: tamanhos diferentes, o borrão não sai simétrico. */
const TAMANHOS_DOS_MENORES = [
  { de: 0.5, faixa: 0.15 },
  { de: 0.35, faixa: 0.13 },
  { de: 0.28, faixa: 0.1 },
] as const
/** O pingo, em fração do raio do grande, e a folga até a ponta mais longe dos pedaços, em % da altura. */
const PINGO = { r: { de: 0.28, faixa: 0.08 }, folga: { de: 1.3, faixa: 0.6 }, dx: 0.8 }
/** À vista no tamanho normal: de 12% a 15% de tinta por pedaço; onde os pedaços se cruzam, o miolo escurece mais. */
const ALFA = { de: 0.12, faixa: 0.03 }
/** O marrom do chá, misturado à cor do papel: no creme sai café com leite, no verde sai oliva queimado. */
const CHA = 'rgb(124, 68, 24)'
const PAPEL_NA_MANCHA = 30
/** A borda do pedaço: cheia até 88% do raio e some até 100%, sem anel e com pouco desfoque. */
const CHEIO_ATE = 88

/** Um número sorteado de `de` até `de + faixa`. */
function entre(proximo: () => number, intervalo: { de: number; faixa: number }): number {
  return intervalo.de + proximo() * intervalo.faixa
}

/** O x que cabe na faixa do lado com o raio dado e a distância mínima da borda (o esquerdo; o direito é o espelho). */
function xNoLado(x: number, rx: number, longe: number): number {
  return Math.min(LADO.ate - rx, Math.max(longe + rx, x))
}

/** O centro do pedaço grande em % da altura, sorteado nos trechos de `CENTRO_Y` na proporção do tamanho deles. */
function yDoGrande(proximo: () => number): number {
  const total = CENTRO_Y.reduce((soma, trecho) => soma + trecho.ate - trecho.de, 0)
  let resto = proximo() * total
  for (const trecho of CENTRO_Y) {
    const tamanho = trecho.ate - trecho.de
    if (resto <= tamanho) return trecho.de + resto
    resto -= tamanho
  }
  return CENTRO_Y[0].de
}

/** Os pedaços de um borrão: o grande, os menores na borda dele e o pingo separado. */
function umBorrao(proximo: () => number, direita: boolean): BorraoDoCartaz[] {
  const alfa = (): number => entre(proximo, ALFA)
  const espelho = (x: number): number => (direita ? 100 - x : x)
  const r = entre(proximo, GRANDE.r)
  const esticado = entre(proximo, GRANDE.esticado)
  const ryGrande = (r * esticado) / ALTURA_EM_LARGURAS
  const xGrande = xNoLado(LADO.de + proximo() * (LADO.ate - LADO.de), r, LONGE_DA_BEIRADA)
  const yGrande = yDoGrande(proximo)
  const pedacos: BorraoDoCartaz[] = [{ parte: 'grande', x: espelho(xGrande), y: yGrande, rx: r, ry: ryGrande, alfa: alfa() }]
  let alcance = ryGrande
  const primeiroEmCima = proximo() < 0.5
  for (const [i, tamanho] of TAMANHOS_DOS_MENORES.entries()) {
    // Um na borda de cima, um na de baixo e o terceiro em qualquer uma, cada um com um desvio para o lado.
    const emCima = i === 2 ? proximo() < 0.5 : primeiroEmCima !== (i === 1)
    const angulo = (emCima ? -Math.PI / 2 : Math.PI / 2) + (proximo() - 0.5) * 2 * MENOR.giro
    const distancia = r * entre(proximo, MENOR.distancia)
    const rx = r * entre(proximo, tamanho)
    const ry = (rx * entre(proximo, MENOR.esticado)) / ALTURA_EM_LARGURAS
    const dy = (distancia * Math.sin(angulo) * esticado) / ALTURA_EM_LARGURAS
    pedacos.push({ parte: 'menor', x: espelho(xNoLado(xGrande + distancia * Math.cos(angulo), rx, PERTO_DA_BEIRADA)), y: yGrande + dy, rx, ry, alfa: alfa() })
    alcance = Math.max(alcance, Math.abs(dy) + ry)
  }
  // O pingo fica depois da ponta mais longe dos pedaços, com uma folga: separado de verdade.
  const rxPingo = r * entre(proximo, PINGO.r)
  const ryPingo = (rxPingo * entre(proximo, MENOR.esticado)) / ALTURA_EM_LARGURAS
  const distancia = alcance + entre(proximo, PINGO.folga) + ryPingo
  const yPingo = yGrande < DOBRA_Y ? yGrande - distancia : yGrande + distancia
  const xPingo = xNoLado(xGrande + (proximo() - 0.5) * 2 * PINGO.dx, rxPingo, PERTO_DA_BEIRADA)
  pedacos.push({ parte: 'pingo', x: espelho(xPingo), y: yPingo, rx: rxPingo, ry: ryPingo, alfa: alfa() })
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

/** O fundo CSS das manchas do cartaz: cada pedaço é uma elipse cheia de borda curta, no marrom do chá com a cor do papel. */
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
