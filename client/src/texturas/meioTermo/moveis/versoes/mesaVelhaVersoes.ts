/**
 * VERSÕES DA MESA VELHA (22/12/2026): com um canto quebrado, tombada de lado, partida ao meio e redonda. A gasta é a
 * `mesaVelha.ts`, com as tábuas, as pernas e as medidas que estas usam. O id de cada uma é o que o mapa grava.
 */
import { hash } from '../../../ruido'
import { caixa, dentroDe, elipse, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido } from '../motor'
import { G, type MontarMovel } from '../contexto'
import { levada } from '../apoioDosCaixotes'
import { luzNaCoisa, type Risco } from '../apoioDosLivrosEPapeis'
import { contornoDaPrancha, derramado, derrubar, lascaSolta, mioloDe, OLHO_LONGE, pau, pedacoNoChao, porBlocos, porDeitado, porTabuaInclinada, pranchaPartida, sombraDoBloco, sombraDoPlano, sombraEncostada, tampoInteiro, type Bloco, type Ponto3, type Prancha } from '../apoioDosMoveisGastos'
import { ALTURA_DA_MESA, LADO_DA_PERNA, marcasDeUso, novaMesaVelha, pernaDaMesa, porPrancha, porTravessas, pranchasDoTampo, pregosDaPrancha, sombraDoTampo, travessasEm, VINHO_SECO, type MesaVelha } from '../mesaVelha'

// ---------- o canto quebrado ----------

/** Um pedaço de tábua caído no chão, no referencial da mesa. */
function pedacoCaido(m: MesaVelha, x: number, y: number, ang: number, meia: number, larga: number, sem: number): void {
  pedacoNoChao(m.c, m.cena, { x, y, ang }, { x0: -meia, x1: meia, y0: -larga, y1: larga, tom: 0.92, sem }, { alto: 5 * m.k, grossura: 1.1 * m.k, k: m.k, mat: m.mad, dentro: m.lugar })
}

/** A perna que se soltou, deitada no chão: a face de cima clara e a do lado da sombra. */
function pernaCaida(m: MesaVelha, x: number, y: number, ang: number): void {
  const [l, g] = [ALTURA_DA_MESA * G * m.k * 0.42, LADO_DA_PERNA * G * m.k * 0.46]
  const lugar = { x, y, ang }
  const forma = levada(caixa(-l, -g, l, g, 0.8), lugar)
  const noChao = levada(forma, m.lugar)
  m.cena.sombras.push(contato(noChao, 0.36), { forma: noChao, z: g * 2 })
  m.por(forma, m.mad, { eixo: ang, tabua: 0, bisel: 0, contorno: 0.1, dx: 0.8 * m.k, dy: 1.5 * m.k, tom: 0.56, semente: 7 })
  m.por(forma, m.mad, { eixo: ang, tabua: 0, bisel: 1.1, contorno: 0.12, tom: 0.98, semente: 7 })
}

/** Com um CANTO QUEBRADO: as duas tábuas de baixo partiram antes da ponta, a perna saiu junto e os pedaços ficaram no chão. */
const cantoQuebrado: MontarMovel = (c, cena) => {
  const m = novaMesaVelha(c, cena)
  const pranchas = pranchasDoTampo(m, 9)
  const n = pranchas.length
  // Até onde vai cada tábua que partiu, em fração do meio tampo.
  const ate = (i: number): number | undefined => (i === n - 1 ? m.a * 0.24 : i === n - 2 ? m.a * 0.5 : undefined)
  const [y2, y3] = [pranchas[n - 2].y0, pranchas[n - 1].y0]
  sombraDoTampo(m, poligono([[-m.a, -m.b], [m.a, -m.b], [m.a, y2], [m.a * 0.52, y2], [m.a * 0.52, y3], [m.a * 0.27, y3], [m.a * 0.27, m.b], [-m.a, m.b]]))
  for (const [sx, sy, torta] of [[-1, -1, 0], [1, -1, 0.04], [-1, 1, -0.05]] as const) pernaDaMesa(m, sx, sy, torta)
  pedacoCaido(m, m.a * 0.46, m.b * 0.84, -0.24, 10 * m.k, 4 * m.k, 31)
  pedacoCaido(m, m.a * 0.68, m.b * 0.36, 0.5, 8 * m.k, 3.7 * m.k, 32)
  pernaCaida(m, m.a * 0.85, m.b * 0.62, -1.05)
  porTravessas(m, [travessasEm(m)[0]])
  const marcas = marcasDeUso(m)
  pranchas.forEach((p, i) => {
    const fim = ate(i)
    const partida = fim === undefined ? undefined : pranchaPartida({ ...p, x1: fim }, 9 * m.k, m.k)
    porPrancha(m, p, poligono(partida?.pele ?? contornoDaPrancha(p, m.k)), { marcas, deBaixo: i === n - 1, miolo: partida === undefined ? undefined : poligono(partida.miolo) })
    pregosDaPrancha(m, fim === undefined ? p : { ...p, x1: fim }, travessasEm(m))
  })
}

// ---------- a mesa em três medidas ----------

/** Meia grossura da tábua e da travessa na mesa derrubada (px): um pouco mais que a de verdade, para se ler de cima. */
const MEIA_GROSSURA = 1.5
const DE_LADO: Ponto3 = [1, 0, 0]

interface MesaEmPe {
  readonly pernas: Bloco[]
  readonly tabuas: Bloco[]
}

/** Uma parte da mesa em pé, em blocos, de `x0` a `x1`: as pernas (com as travessas) e as tábuas do tampo. */
function mesaEmPe(m: MesaVelha, x0: number, x1: number, emX: readonly number[], sem: number, tom = 1): MesaEmPe {
  const mat = m.mad
  const alto = ALTURA_DA_MESA * G * m.k
  const l = (LADO_DA_PERNA * G * m.k) / 2.3
  const debaixo = alto - MEIA_GROSSURA * 3
  const pernas: Bloco[] = []
  for (const x of emX) {
    for (const lado of [-1, 1]) pernas.push(pau([x, lado * (m.b - l - 1), 0], [x, lado * (m.b - l - 1), debaixo], l, l, DE_LADO, { mat, sem: sem + 1, tom: 0.95 }))
    pernas.push(pau([x, -m.b + 1.5, debaixo + MEIA_GROSSURA], [x, m.b - 1.5, debaixo + MEIA_GROSSURA], 3.2 * m.k, MEIA_GROSSURA, DE_LADO, { mat, sem: sem + 2, tom: 0.9, semSombra: true }))
  }
  const tabuas = pranchasDoTampo(m, sem).map((p): Bloco => ({
    c: [(x0 + x1) / 2, (p.y0 + p.y1) / 2, alto], u: [(x1 - x0) / 2, 0, 0], v: [0, (p.y1 - p.y0) / 2, 0], w: [0, 0, MEIA_GROSSURA], mat, sem: p.sem, tom: p.tom * tom,
  }))
  return { pernas, tabuas }
}

/** A tábua de um bloco, no plano dela, em volta do meio. */
const pranchaDo = (b: Bloco): Prancha => {
  const [a, l] = [Math.hypot(...b.u), Math.hypot(...b.v)]
  return { x0: -a, x1: a, y0: -l, y1: l, tom: 1, sem: b.sem }
}

/** Derruba as duas listas juntas, para o meio e o chão delas serem os mesmos. */
function derrubarJunto({ pernas, tabuas }: MesaEmPe, queda: Parameters<typeof derrubar>[1]): MesaEmPe {
  const todos = derrubar([...pernas, ...tabuas], queda)
  return { pernas: todos.slice(0, pernas.length), tabuas: todos.slice(pernas.length) }
}

/** Quanto a mesa tombada deita (rad): o tampo mostra todas as tábuas e toma mais da metade do desenho. */
const TOMBO = 0.92
/** Ela para torta na grade (rad): alinhada, com as pernas para baixo, seria o desenho de uma mesa em pé vista de frente. */
const TORTA = 0.115
/** Quanto do tampo de pé cabe na largura da pegada, e o quanto o desenho anda para ficar no meio dela (px). */
const LARGURA_DA_TOMBADA = 0.92
const ACERTO_DO_MEIO: Ponto = [1.6, -1]
/** As pernas, em frações do meio tampo, e quanto cada par passa da beira (px): o de cima inteiro, o do chão mais curto, por dentro. */
const PERNAS_DE_CIMA = { em: 0.83, passa: 13.6 }
const PERNAS_DO_CHAO = { em: 0.6, passa: 11.6 }
/** Até onde sobe a sombra do tampo erguido e a das pernas dele (px). */
const SOMBRA_DO_TOMBO = 34
const SOMBRA_DAS_PERNAS = 12
/** Em dois dos quatro giros o tampo fica de costas para a luz: sem subir o tom dele, as tábuas e a mancha viravam breu. */
const CLARO_DE_COSTAS = 1.38

/**
 * TOMBADA: a mesa virada para fazer barricada. O tampo apoia uma beira no chão e ergue a outra, e as quatro pernas saem
 * de trás da beira erguida, todas para o mesmo lado.
 *
 * Na conta exata, com o tampo tão deitado, o par de pernas do chão ficaria escondido atrás dele: ele é puxado para
 * fora, senão a mesa fica com duas pernas e vira uma bancada.
 */
const tombada: MontarMovel = (c, cena) => {
  const m = novaMesaVelha(c, cena)
  const inteira = { ...m, a: m.a * LARGURA_DA_TOMBADA }
  const vira = TORTA + m.lugar.ang
  const deCostas = luzNaCoisa(c.giro, vira)[1] > 0
  const emPe = mesaEmPe(inteira, -inteira.a, inteira.a, [], 5, deCostas ? CLARO_DE_COSTAS : 1).tabuas
  const [beira, alto] = [m.b * Math.cos(TOMBO), 2 * m.b * Math.sin(TOMBO)]
  const l = (LADO_DA_PERNA * G * m.k) / 2.3
  const perna = (x: number, de: number, ate: number, passa: number, tom: number): Bloco =>
    pau([x, beira - 4 * m.k, de], [x, beira + passa * m.k, ate], l, l, DE_LADO, { mat: m.mad, sem: 6, tom })
  const doTombo = [-1, 1].flatMap((lado) => [
    perna(lado * inteira.a * PERNAS_DO_CHAO.em, l, l, PERNAS_DO_CHAO.passa, 0.8),
    perna(lado * inteira.a * PERNAS_DE_CIMA.em, alto * 0.7, alto * 0.62, PERNAS_DE_CIMA.passa, 1.02),
  ])
  // Primeiro o tampo cai, no referencial da mesa; as pernas entram; e o conjunto vira no chão de uma vez.
  const caido = { pernas: doTombo, tabuas: derrubar(emPe, { tomba: TOMBO, rola: 0, vira: 0 }) }
  const { pernas, tabuas } = derrubarJunto(caido, { tomba: 0, rola: 0, vira, x: ACERTO_DO_MEIO[0] * m.k, y: ACERTO_DO_MEIO[1] * m.k })
  for (const b of tabuas) sombraEncostada(cena, b, OLHO_LONGE, SOMBRA_DO_TOMBO * m.k)
  porDeitado(c, cena, pernas, OLHO_LONGE, SOMBRA_DAS_PERNAS * m.k)
  sombraDoPlano(c, cena, tabuas, OLHO_LONGE)
  // O tampo inclinado encurta as marcas: sem uma mancha maior, a do vinho sumia no veio.
  const marcas = [...marcasDeUso(inteira), derramado(inteira.a * 0.06, inteira.b * 0.16, 15 * m.k, 13 * m.k, 0.4, 9, VINHO_SECO)]
  tabuas.forEach((b, i) => {
    // As marcas são do tampo inteiro; cada tábua pinta no referencial dela.
    const [mx, my] = emPe[i].c
    const nela = marcas.map((marca): Risco => (x, y, s, escala) => marca(x + mx, y + my, s, escala))
    porTabuaInclinada(c, cena, { ...b, semSombra: true }, { pele: contornoDaPrancha(pranchaDo(b), m.k) }, OLHO_LONGE, nela)
  })
}

/** PARTIDA ao meio: as duas metades caídas para dentro, cada uma de pé nas pernas da ponta de fora. */
const partida: MontarMovel = (c, cena) => {
  const m = novaMesaVelha(c, cena)
  const meia = m.a * 0.82
  const cai = Math.atan2(ALTURA_DA_MESA * G * m.k, meia * 0.92)
  const metades: readonly (readonly [1 | -1, number, number, number])[] = [[1, -m.hw * 0.5, 1.2, -0.05], [-1, m.hw * 0.5, -1, 0.07]]
  for (const [lado, x, y, vira] of metades) {
    // A metade da esquerda cai de costas para a luz: sem um nada de claro ela vira breu e a madeira some.
    const emPe = mesaEmPe(m, lado > 0 ? -meia : 0, lado > 0 ? 0 : meia, [-lado * meia * 0.92], lado > 0 ? 5 : 15, lado > 0 ? 1.26 : 1)
    const { pernas, tabuas } = derrubarJunto(emPe, { tomba: 0, rola: lado * cai, vira, x, y })
    sombraDoBloco(cena, tampoInteiro(tabuas), OLHO_LONGE)
    porBlocos(c, cena, pernas, OLHO_LONGE)
    sombraDoPlano(c, cena, tabuas, OLHO_LONGE)
    for (const b of tabuas.map((t): Bloco => ({ ...t, semSombra: true }))) {
      const p = pranchaDo(b)
      const { pele, miolo } = pranchaPartida({ ...p, x1: p.x1 - 6 * hash(b.sem, 3, 991) }, 8 * m.k, m.k)
      const virar = (pontos: readonly Ponto[]): readonly Ponto[] => (lado > 0 ? pontos : pontos.map(([px, py]): Ponto => [-px, py]))
      porTabuaInclinada(c, cena, b, { pele: virar(pele), miolo: virar(miolo) }, OLHO_LONGE)
    }
  }
  const claro = mioloDe(m.mad)
  for (const [x, y, l, ang] of [[0, -19, 9, 0.5], [2, -6, 6, -0.4], [-3, 6, 7, 0.9], [1, 17, 10, -0.7], [6, 23, 5, 0.3]]) lascaSolta(c, cena, x * m.k, y * m.k, l * m.k, ang, claro)
}

// ---------- a redonda ----------

/** A beira redonda gasta: a elipse com o topo das tábuas comido aqui e ali. */
function beiraRedonda(rx: number, ry: number, sem: number): Forma {
  const f = elipse(0, 0, rx, ry)
  return { b: f.b, d: (x, y) => f.d(x, y) + Math.max(0, ruido(x * 0.3 + sem, y * 0.3) + ruido(x * 0.09, y * 0.09 + sem) * 0.8 - 0.06) * 3.4 }
}

/** REDONDA: enche a pegada (numa pegada quadrada é um círculo), com as tábuas em faixas e um pedaço faltando na beira. */
const redonda: MontarMovel = (c, cena) => {
  const m = novaMesaVelha(c, cena)
  const [rx, ry] = [m.hw - 2 * m.k, m.hh - 2 * m.k]
  const beira = beiraRedonda(rx, ry, 3)
  const inteira = { ...m, a: rx, b: ry }
  const pranchas = pranchasDoTampo(inteira, 21)
  // A mordida: duas tábuas do lado de cima à direita que partiram antes da beira.
  const partem = new Map([[0, rx * 0.2], [1, rx * 0.56]])
  sombraDoTampo(m, elipse(0, 0, rx, ry))
  const r = LADO_DA_PERNA * G * m.k * 0.5
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const perna = elipse(sx * (rx + 0.6) * Math.SQRT1_2, sy * (ry + 0.6) * Math.SQRT1_2, r, r)
    const noChao = levada(perna, m.lugar)
    cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: ALTURA_DA_MESA * c.g, suave: 0.9, forca: 0.3 })
    m.por(perna, m.mad, { tabua: 0, bisel: 1, contorno: 0.16, tom: 0.64, semente: 7 })
  }
  porTravessas({ ...inteira, b: ry * 0.8 }, [-rx * 0.5, rx * 0.5])
  const marcas = marcasDeUso(inteira)
  pranchas.forEach((p, i) => {
    const fim = partem.get(i)
    const larga = { ...p, x0: -rx - 6, x1: rx + 6 }
    const partida = fim === undefined ? undefined : pranchaPartida({ ...larga, x1: fim }, 8 * m.k, m.k)
    const forma = dentroDe(poligono(partida?.pele ?? [[larga.x0, p.y0], [larga.x1, p.y0], [larga.x1, p.y1], [larga.x0, p.y1]]), beira)
    const miolo = partida === undefined ? undefined : dentroDe(poligono(partida.miolo), beira)
    porPrancha(inteira, larga, forma, { marcas, deBaixo: i === pranchas.length - 1, miolo })
    // Nas tábuas da beira a travessa já não alcança: sem prego.
    if (Math.abs(p.y0 + p.y1) / 2 < ry * 0.72) pregosDaPrancha(inteira, fim === undefined ? p : { ...p, x1: fim }, [-rx * 0.5, rx * 0.5])
  })
}

export const versoesDaMesaVelha: Readonly<Record<string, MontarMovel>> = { cantoQuebrado, tombada, partida, redonda }
