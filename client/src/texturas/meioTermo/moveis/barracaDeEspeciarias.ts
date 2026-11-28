/**
 * BANCA DE ESPECIARIAS (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema
 * Deserto; objeto novo, do grupo Feira). A banca do mercado do deserto, vista de cima: o ESTRADO baixo de tábuas, e em
 * cima dele a mercadoria em cor de terra:
 * - na frente, a fileira de SACOS abertos, cada um com a boca enrolada para fora e o MONTE da especiaria em cone (o
 *   pimentão vermelho-terra, o açafrão-da-terra ocre, o cominho pardo, a erva seca verde-sálvia e a pimenta preta), com
 *   a concha de latão enfiada no do cominho;
 * - atrás, as TIGELAS rasas (os pistilos cor de laranja, o botão de rosa seca, a pimenta seca), o feixe de canela, a
 *   BALANÇA de dois pratos de latão e o CESTO de limões secos;
 * - no fundo, o TOLDO de pano esticado em dois varais, com a barra costurada e a beira de baixo recortada em bicos,
 *   que dá sombra na fileira de trás.
 *
 * Não é a banca de frutas (lá a mesa inclinada é cheia de caixotes de ripas) nem a barraca (o toldo listrado cobre
 * quase tudo): aqui o que se lê são os círculos de cor dentro dos sacos de juta, em tons de terra, nunca vivos.
 *
 * Na 3/4 (derivada) o estrado é um tampo solto (as quatro pernas são colunas) e o toldo é o tampo mais alto, nos varais.
 * Lugares de material: `madeira` (o estrado, as pernas e os varais) e `toldo` (o pano). Os sacos, as especiarias, as
 * tigelas, a balança e o cesto são fixos. Desenhada em 112 x 56 px (2 x 1 casas); esticada, escala pelo menor lado e
 * fica no meio.
 */
import { anel, caixa, capsula, cadeia, dentroDe, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'

/** A pegada do desenho (px do protótipo): 2 x 1 casas. */
const LARGURA_DO_DESENHO = 2 * G
const ALTURA_DO_DESENHO = G

// ---------- as alturas da 3/4 ----------

const ALTURA_DO_ESTRADO = 0.5 * G
const ALTURA_DO_TOLDO = 1.45 * G
/** A beirada do estrado e do toldo na 3/4 (o integrador põe em `tresQuartos.ts`). */
export const ESPESSURA_DA_BANCA_DE_ESPECIARIAS = 0.08 * G

// ---------- as medidas (px do desenho; meio em 0, 0; a freguesia ao sul) ----------

const ESTRADO = { x: 53, norte: -21, sul: 24 } as const
const TOLDO = { x: 55.5, norte: -27.5, sul: -13.5, bicos: 9 } as const
/** Os varais do toldo: o x e o y da ponta de cada um (os da frente aparecem na beira do pano). */
const VARAIS: readonly Ponto[] = [
  [-52.5, -14.5],
  [52.5, -14.5],
]
/** A fileira de sacos: o y, o raio de fora da boca, a grossura do enrolado e o monte. */
const SACOS = { y: 10.5, raio: 9.2, enrolado: 2.3, xs: [-41, -20.5, 0, 20.5, 41] } as const

// ---------- as cores fixas (tons de terra, abaixo de 245 e sem estourar) ----------

const JUTA: MaterialDaPeca = { classe: 'tecido', fio: 'linho', rgb: [0xa8, 0x90, 0x68] }
const LATAO: MaterialDaPeca = { classe: 'metal', rgb: [0xae, 0x8c, 0x52] }
const BARRO: MaterialDaPeca = { classe: 'liso', rgb: [0x9c, 0x6c, 0x4c] }
const VIME: MaterialDaPeca = { classe: 'palha', rgb: [0xb0, 0x92, 0x5c] }
const CANELA: MaterialDaPeca = { classe: 'casca', rgb: [0x8c, 0x5a, 0x3a], casca: 'fendida' }
/** O escuro de dentro do saco, entre o enrolado e o monte. */
const DENTRO: MaterialDaPeca = { classe: 'liso', rgb: [0x4e, 0x3e, 0x2e] }

/** As especiarias dos sacos, do oeste para o leste, e as das tigelas. */
const ESPECIARIAS: readonly MaterialDaPeca[] = [
  { classe: 'liso', rgb: [0xa2, 0x4c, 0x34] }, // pimentão
  { classe: 'liso', rgb: [0xc2, 0x96, 0x44] }, // açafrão-da-terra
  { classe: 'liso', rgb: [0x92, 0x70, 0x48] }, // cominho
  { classe: 'liso', rgb: [0x80, 0x88, 0x56] }, // erva seca
  { classe: 'liso', rgb: [0x50, 0x44, 0x3a] }, // pimenta preta
]
const PISTILOS: MaterialDaPeca = { classe: 'liso', rgb: [0xb4, 0x62, 0x36] }
const ROSA_SECA: MaterialDaPeca = { classe: 'liso', rgb: [0x9e, 0x68, 0x6a] }
const PIMENTA_SECA: MaterialDaPeca = { classe: 'liso', rgb: [0x8e, 0x3e, 0x30] }
const LIMAO_SECO: MaterialDaPeca = { classe: 'liso', rgb: [0x9a, 0x86, 0x4a] }

/** Sorteio fixo de 0 a 1 por índice: a mesma banca em toda tela. */
function sorteio(i: number, semente: number): number {
  const s = Math.sin(i * 127.1 + semente * 311.7 + 74.7) * 43758.5453
  return s - Math.floor(s)
}

function escalar(f: Forma, k: number): Forma {
  return { b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }
}

// ---------- as texturas ----------

/** O pó e o grão da especiaria no monte: o grão miúdo e, no meio, o cume mais claro onde a luz bate. */
function texDoMonte(k: number, cx: number, cy: number, r: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const xd = x / k
    const yd = y / k
    const dx = (xd - cx) / r
    const dy = (yd - cy) / r
    // O cone: a encosta virada para a luz (cima à esquerda) clareia, a de lá escurece.
    const encosta = -(dx * 0.62 + dy * 0.78) * Math.max(0, 1 - Math.hypot(dx, dy) * 0.4)
    s[3] += encosta * 0.2 + ruido(xd * 2.1, yd * 2.1) * 0.12 + ruido(xd * 0.7 + 4, yd * 0.7) * 0.05
  }
}

/** O toldo: a trama da classe, as rugas que o varal puxa e a barra costurada na beira de baixo. */
function texDoToldo(k: number): Textura {
  const tecido = texturaDaClasse('tecido')
  return (u, v, x, y, p, s, escala) => {
    if (tecido !== null) tecido(u, v, x, y, p, s, escala)
    const xd = x / k
    const yd = y / k
    s[3] += Math.sin(xd * 0.42 + ruido(xd * 0.05, yd * 0.05) * 3) * 0.035 * (1 - Math.abs(xd) / TOLDO.x)
    const barra = TOLDO.sul - 3.6 - yd
    if (barra < 0 && barra > -2.2) s[3] += 0.06
    if (Math.abs(barra) < 0.45) s[3] -= 0.12
  }
}

interface Desenho {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly k: number
}

function por(d: Desenho, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca = {}): void {
  const projeta = o.projeta === undefined ? undefined : { ...o.projeta, dist: o.projeta.dist * d.k }
  d.cena.partes.push(d.c.peca(escalar(forma, d.k), mat, { ...o, bisel: (o.bisel ?? 0) * d.k, projeta }))
}

/** Uma estrutura da 3/4: coluna presa ao chão ou tampo solto no ar. */
function estrutura(d: Desenho, forma: Forma, z: number, solta: boolean, forca: number, suave = 1.4): void {
  const sombra = { forma: escalar(forma, d.k), z: z * d.k, suave, forca }
  d.cena.sombras.push(solta ? { ...sombra, solta: true } : sombra)
}

// ---------- as partes ----------

function estrado(d: Desenho): void {
  const mad = d.c.m.madeira
  // A sombra no chão: as quatro pernas (colunas) e o estrado (tampo solto); o contato do pé.
  for (const [x, y] of [
    [-49, -17.5],
    [49, -17.5],
    [-49, 20.5],
    [49, 20.5],
  ] as const) {
    estrutura(d, elipse(x, y, 2.2, 2.2), ALTURA_DO_ESTRADO, false, 0.3, 1)
  }
  const tampo = caixa(-ESTRADO.x, ESTRADO.norte, ESTRADO.x, ESTRADO.sul, 1.4)
  estrutura(d, tampo, ALTURA_DO_ESTRADO, true, 0.34, 1.6)
  d.cena.sombras.push(contato(escalar(caixa(-ESTRADO.x, ESTRADO.norte, ESTRADO.x, ESTRADO.sul, 1.4), d.k), 0.2))
  // As tábuas correm ao comprido; a travessa da frente, mais escura, segura a ponta delas.
  por(d, tampo, mad, { tabua: 7.4, eixo: 0, bisel: 1.4, contorno: 0.3, tom: 1, semente: 1400 })
  por(d, caixa(-ESTRADO.x, ESTRADO.sul - 3.2, ESTRADO.x, ESTRADO.sul, 0.8), mad, { tabua: 0, eixo: 0, bisel: 0.9, contorno: 0.28, tom: 0.82, semente: 1401 })
}

function sacos(d: Desenho): void {
  const k = d.k
  SACOS.xs.forEach((x, i) => {
    const y = SACOS.y + (sorteio(i, 3) - 0.5) * 1.6
    const r = SACOS.raio * (0.94 + 0.1 * sorteio(i, 5))
    // O corpo do saco que estufa por baixo do enrolado e a boca enrolada para fora (o anel de juta grossa).
    por(d, elipse(x, y + 0.8, r + 0.9, r * 0.9 + 0.9), JUTA, { tabua: 0, bisel: 2.6, contorno: 0.3, tom: 0.84, semente: 1410 + i, projeta: { dist: 1.4, forca: 0.32 } })
    por(d, elipse(x, y, r - SACOS.enrolado, (r - SACOS.enrolado) * 0.9), DENTRO, { tabua: 0, bisel: 0.8, contorno: 0, semente: 1420 + i })
    const monte = elipse(x + 0.3, y + 0.3, r - SACOS.enrolado - 0.6, (r - SACOS.enrolado) * 0.9 - 0.6)
    por(d, monte, ESPECIARIAS[i], { tabua: 0, bisel: 3.2, contorno: 0.16, textura: texDoMonte(k, x - 0.8, y - 1, r - SACOS.enrolado), semente: 1430 + i })
    por(d, anel(x, y, r, r * 0.9, r - SACOS.enrolado, (r - SACOS.enrolado) * 0.9), JUTA, { tabua: 0, bisel: 1.6, contorno: 0.28, tom: 1.04, semente: 1440 + i, projeta: { dist: 0.8, forca: 0.3 } })
  })
  // A concha de latão enfiada no cominho, o cabo para fora do saco.
  const x = SACOS.xs[2]
  por(d, uniao(elipse(x + 1.5, SACOS.y - 0.5, 2.6, 2), capsula(x + 3, SACOS.y - 1.2, x + 10.4, SACOS.y - 6.2, 0.75)), LATAO, { tabua: 0, bisel: 0.9, contorno: 0.3, metal: 0.5, semente: 1450, projeta: { dist: 0.8, forca: 0.3 } })
}

/** Uma tigela rasa de barro com o monte dentro. */
function tigela(d: Desenho, x: number, y: number, r: number, carga: MaterialDaPeca, semente: number): void {
  por(d, elipse(x, y, r, r * 0.92), BARRO, { tabua: 0, bisel: 1.6, contorno: 0.32, tom: 0.98, semente, projeta: { dist: 1.1, forca: 0.3 } })
  por(d, elipse(x + 0.2, y + 0.2, r - 1.3, (r - 1.3) * 0.92), carga, { tabua: 0, bisel: 2.2, contorno: 0.14, textura: texDoMonte(d.k, x - 0.6, y - 0.7, r - 1.3), semente: semente + 1 })
}

function fundo(d: Desenho): void {
  const y = -7.5
  tigela(d, -44.5, y, 6.2, PISTILOS, 1460)
  // O feixe de canela: os canudos deitados, amarrados no meio.
  for (let i = 0; i < 4; i += 1) {
    const dy = (i - 1.5) * 1.6
    por(d, capsula(-35, y + dy - 1.4, -24, y + dy + 1.6, 0.85), CANELA, { tabua: 0, bisel: 0.6, contorno: 0.3, tom: 0.94 + 0.06 * sorteio(i, 7), semente: 1462 + i, projeta: { dist: 0.6, forca: 0.26 } })
  }
  por(d, capsula(-29.6, y - 3.2, -29.4, y + 3.6, 0.55), JUTA, { tabua: 0, bisel: 0.4, contorno: 0.24, tom: 0.9, semente: 1466 })
  // A balança de dois pratos: a coluna, o travessão e os pratos de latão.
  por(d, capsula(-17.4, y, -2.6, y, 0.6), LATAO, { tabua: 0, bisel: 0.5, contorno: 0.3, metal: 0.5, semente: 1467, projeta: { dist: 1.4, forca: 0.32 } })
  for (const [i, x] of [-17.6, -2.4].entries()) {
    por(d, elipse(x, y + 0.6, 4.2, 3.6), LATAO, { tabua: 0, bisel: 1.2, contorno: 0.3, metal: 0.55, tom: 0.98, semente: 1468 + i, projeta: { dist: 0.8, forca: 0.28 } })
  }
  por(d, elipse(-17.6, y + 0.4, 2.2, 1.8), ESPECIARIAS[1], { tabua: 0, bisel: 1, contorno: 0.12, semente: 1470 })
  por(d, elipse(-10, y, 1.5, 1.5), LATAO, { tabua: 0, bisel: 0.8, contorno: 0.3, metal: 0.5, tom: 1.06, semente: 1471 })
  tigela(d, 6.5, y + 0.4, 5.8, ROSA_SECA, 1472)
  tigela(d, 20.5, y - 0.2, 5.8, PIMENTA_SECA, 1474)
  // O cesto de limões secos: a trama redonda e os limões em monte.
  por(d, elipse(39.5, y + 0.2, 8.6, 7.6), VIME, { tabua: 0, bisel: 1.6, contorno: 0.3, eixo: 0.6, semente: 1476, projeta: { dist: 1.2, forca: 0.3 } })
  const limoes: readonly Ponto[] = [
    [36, -9.5],
    [40.5, -10.4],
    [44, -7.6],
    [37.4, -5.2],
    [41.6, -5.6],
    [39.4, -7.8],
  ]
  limoes.forEach(([x, yy], i) => {
    por(d, elipse(x, yy, 2.15, 1.95), LIMAO_SECO, { tabua: 0, bisel: 1.1, contorno: 0.3, tom: 0.92 + 0.12 * sorteio(i, 11), semente: 1477 + i, projeta: { dist: 0.5, forca: 0.26 } })
  })
}

function toldo(d: Desenho): void {
  const mad = d.c.m.madeira
  // A beira de baixo recortada em bicos.
  const beira: Ponto[] = []
  const passo = (2 * TOLDO.x) / TOLDO.bicos
  for (let i = 0; i <= TOLDO.bicos; i += 1) {
    const x = TOLDO.x - i * passo
    beira.push([x, TOLDO.sul - 1.4])
    if (i < TOLDO.bicos) beira.push([x - passo / 2, TOLDO.sul + 1.6])
  }
  const pano = poligono([[-TOLDO.x, TOLDO.norte], [TOLDO.x, TOLDO.norte], ...beira])
  estrutura(d, pano, ALTURA_DO_TOLDO, true, 0.26, 2)
  for (const [x, y] of [...VARAIS, [-52.5, -26.5], [52.5, -26.5]] as const) {
    estrutura(d, elipse(x, y, 1.4, 1.4), ALTURA_DO_TOLDO, false, 0.28, 1)
  }
  por(d, pano, d.c.m.toldo, { tabua: 0, eixo: 0, bisel: 1.6, contorno: 0.3, tom: 1, textura: texDoToldo(d.k), semente: 1490, projeta: { dist: 3.2, forca: 0.34, suave: 2 } })
  // A corda que prende o pano no varal da frente e a ponta do varal, por cima.
  for (const [i, [x, y]] of VARAIS.entries()) {
    por(d, cadeia([[x, y - 3], [x + (x < 0 ? 2.2 : -2.2), y - 0.4]], 0.5), { classe: 'corda', rgb: [0xb4, 0x9e, 0x74] }, { tabua: 0, bisel: 0.4, contorno: 0.24, semente: 1492 + i })
    por(d, elipse(x, y, 1.7, 1.7), mad, { tabua: 0, bisel: 0.9, contorno: 0.32, tom: 1.06, semente: 1494 + i })
  }
}

/** BANCA DE ESPECIARIAS: o estrado, os sacos abertos, as tigelas, a balança, o cesto e o toldo do fundo. */
export const montarBarracaDeEspeciarias: MontarMovel = (c, cena) => {
  const k = Math.min(c.w / LARGURA_DO_DESENHO, c.h / ALTURA_DO_DESENHO)
  const d: Desenho = { c, cena, k }
  estrado(d)
  // A sombra do toldo na fileira de trás (por cima do estrado, por baixo da mercadoria de trás).
  por(d, dentroDe(caixa(-ESTRADO.x, ESTRADO.norte, ESTRADO.x, ESTRADO.sul, 1.4), caixa(-ESTRADO.x, -14, ESTRADO.x, -4)), DENTRO, { tabua: 0, bisel: 3, contorno: 0, alfa: 0.18, semente: 1402 })
  fundo(d)
  sacos(d)
  toldo(d)
}
