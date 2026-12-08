/**
 * DEGRAUS PARA O CANAL de cima (pedido do mestre de 08/12/2026, o esgoto; só cenário): a escadinha de pedra cortada
 * na beira do canal, que desce do chão até a água em quatro degraus. Cada degrau é uma laje de pedra gasta, de
 * quinas quebradas, e cada um mais FUNDO que o de cima: mais escuro, mais molhado (o brilho liso da pedra molhada
 * cresce) e, no último, o limo verde-oliva e a linha d'água. No pé de cada espelho, o canto escuro onde o degrau de
 * cima encontra o de baixo; dos dois lados, o corte escuro da beira (a escada é cavada, não posta em cima).
 *
 * A escada corre ao longo do lado MAIOR da pegada (1 x 2 casas de partida, em pé): a beira, no chão, fica no começo
 * (em cima, no giro 0) e a água no fim (embaixo); o mestre gira para pôr a água onde está o canal. É CHÃO
 * (`ehMovelDoChao`), como o bueiro: nada sobe, a fundura é pintada; o canto escuro não depende da luz, então girada
 * continua certa. Material: `pedra` (padrão: granito). O limo e a água são fixos.
 */
import { hash } from '../../ruido'
import { caixa, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { blocoRustico, escuroDe, passo } from './fossoDeArena'

/** Quantos degraus e o tom de cada um (a fundura: o de cima é o chão, o último beira a água). */
const DEGRAUS = 4
const TOM_DO_DEGRAU: readonly number[] = [1.04, 0.84, 0.68, 0.55]
/** O quanto cada degrau está molhado (0 seco, 1 encharcado): o liso da pedra molhada e o tom que escurece junto. */
const MOLHADO: readonly number[] = [0, 0.18, 0.5, 0.9]
/** O corte dos lados e a folga entre os degraus (px do protótipo, na régua da casa: não engrossam esticados). */
const CORTE_DO_LADO = 4
const FOLGA = 1.1
/** O canto escuro no pé de cada espelho: a largura (px) e a força. */
const CANTO = { largura: 14, forca: 0.58 } as const
/** A pedra molhada (o verde-cinza que a água deixa), o limo e a água rasa da linha d'água. */
const MOLHADA = [0x55, 0x5c, 0x55] as const
const LIMO = [0x5a, 0x63, 0x3c] as const
const AGUA: MaterialDaPeca = { classe: 'liso', rgb: [0x47, 0x55, 0x44] }

/** A régua da escada: `u` ao longo (da beira para a água), `v` de través; deitada, u é x. */
interface Regua {
  readonly meioC: number
  readonly meiaL: number
  readonly ponto: (u: number, v: number) => Ponto
  readonly retangulo: (u0: number, v0: number, u1: number, v1: number, raio: number) => Forma
  /** O quanto `(x, y)` já andou ao longo, de 0 (a beira) a 1 (a água). */
  readonly ao: (x: number, y: number) => number
}

function reguaDa(c: ContextoDoMovel): Regua {
  const deitada = c.w > c.h
  const meioC = deitada ? c.hw : c.hh
  return {
    meioC,
    meiaL: deitada ? c.hh : c.hw,
    ponto: (u, v) => (deitada ? [u, v] : [v, u]),
    retangulo: (u0, v0, u1, v1, raio) => (deitada ? caixa(u0, v0, u1, v1, raio) : caixa(v0, u0, v1, u1, raio)),
    ao: (x, y) => ((deitada ? x : y) + meioC) / (2 * meioC),
  }
}

/**
 * A pedra do degrau `i`: o grão da pedra, o molhado que cresce com a fundura (o tom vai para o verde-cinza e o liso
 * brilha um nada), o canto escuro no pé do espelho de cima e, no último, o limo na linha d'água (o fim do degrau).
 */
function texDoDegrau(r: Regua, i: number, daPedra: Textura | null): Textura {
  const u0 = -r.meioC + (2 * r.meioC * i) / DEGRAUS
  const u1 = u0 + (2 * r.meioC) / DEGRAUS
  return (u, v, x, y, p, s, escala) => {
    if (daPedra !== null) daPedra(u, v, x, y, p, s, escala)
    const ao = r.ao(x, y) * 2 * r.meioC - r.meioC
    const molhado = MOLHADO[i] * (0.75 + 0.25 * passo(u0, u1, ao)) * (0.85 + ruido(x * 0.12 + i * 9, y * 0.12) * 0.3)
    for (let k = 0; k < 3; k += 1) s[k] += (MOLHADA[k] - s[k]) * molhado * 0.55
    // O canto escuro no pé do espelho (o começo do degrau): não há no primeiro, que é o chão.
    const canto = i === 0 ? 0 : passo(CANTO.largura, 0, ao - u0) * CANTO.forca
    // O liso da pedra molhada: manchas largas um nada mais claras.
    const liso = molhado * 0.1 * passo(0, 0.45, ruido(x * 0.05 + 3, y * 0.05 + i))
    s[3] += liso - canto
    if (i === DEGRAUS - 1) {
      const limo = passo(u1 - 9, u1 - 2, ao) * passo(-0.3, 0.25, ruido(x * 0.22 + 5, y * 0.22)) * 0.75
      for (let k = 0; k < 3; k += 1) s[k] += (LIMO[k] - s[k]) * limo
    }
  }
}

export const montarDegrausParaOCanal: MontarMovel = (c, cena) => {
  const r = reguaDa(c)
  if (!(r.meioC > 0) || !(r.meiaL > 0)) return
  const P = c.peca
  const pedra = c.m.pedra
  const daPedra = texturaDaClasse(pedra.classe)
  const L = cena.partes
  const { meioC: C, meiaL: A } = r
  // O corte e as juntas escuras são o escuro da própria pedra (com o da nogueira, o corte saía marrom).
  cena.corDoPiso = escuroDe(pedra)

  // O CORTE: o fundo escuro de tudo, que aparece dos lados e entre os degraus (a escada é cavada na beira).
  L.push(P(r.retangulo(-C, -A, C, A, 1), pedra, { tabua: 0, bisel: 0.4, tom: 0.34, contorno: 0.24, semente: 5300 }))

  // Os DEGRAUS: uma laje cada, de quinas quebradas, mais funda (escura, molhada) a cada um. Em dois blocos, a escada
  // lia como parede de blocos; a laje inteira lê como degrau.
  const comprido = (2 * C) / DEGRAUS
  for (let i = 0; i < DEGRAUS; i += 1) {
    const u0 = -C + i * comprido + (i === 0 ? 0.4 : FOLGA / 2)
    const u1 = -C + (i + 1) * comprido - FOLGA / 2
    const v0 = -A + CORTE_DO_LADO + (hash(i, 1, 5301) - 0.5) * 0.8
    const v1 = A - CORTE_DO_LADO + (hash(i, 2, 5301) - 0.5) * 0.8
    const cantos: Ponto[] = [r.ponto(u0, v0), r.ponto(u1, v0), r.ponto(u1, v1), r.ponto(u0, v1)]
    L.push(P(blocoRustico(cantos, 5310 + i, 1, 3), pedra, { tabua: 0, bisel: 1.8, tom: TOM_DO_DEGRAU[i] * (0.96 + 0.08 * hash(i, 3, 5302)), contorno: 0.26, textura: texDoDegrau(r, i, daPedra), semente: 5320 + i }))
  }

  // A ÁGUA RASA na ponta do último degrau: o filme que sobe da linha d'água, mole, sem beira.
  L.push(P(r.retangulo(C - comprido * 0.32, -A + CORTE_DO_LADO, C, A - CORTE_DO_LADO, 2), AGUA, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.45, suave: 3, semente: 5330 }))
}
