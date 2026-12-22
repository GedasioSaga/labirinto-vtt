/**
 * LAREIRA VISTA DE CIMA (22/12/2026, família "Fogo e vela" do item 16 do goal): o bloco de pedra em U, encostado na
 * parede e aberto para a sala, com pedras roladas nos três lados, o fogo na boca do meio e, na frente, a soleira de laje
 * clara com o atiçador deitado. A parede é a beira de cima da pegada.
 *
 * A 25% de zoom sobram um U cinzento com um clarão amarelo dentro e a faixa clara da soleira na frente. A lareira de
 * antes é desenhada de frente, com o consolo; a de coifa esconde metade no capuz. Esta mostra o que se vê do alto.
 *
 * O FOGO é pintado na própria peça: a brasa, a lenha e uma labareda só, de várias pontas, que sobe na tela em qualquer
 * giro. Assim ela lê acesa mesmo sem a camada animada. Tentado e largado: cada língua com o contorno dela, uma na frente
 * da outra (lia como flor de lótus); a labareda é pintada camada por camada, com as línguas emendadas em cada uma.
 *
 * As outras versões (apagada, que atravessa a parede, em ruína) estão em `versoes/lareiraDeCimaVersoes.ts` e usam as
 * peças daqui: o bloco, a boca, a soleira, o atiçador. Um lugar de material, a pedra (de partida, granito); a laje da
 * soleira é fixa. A variante 1, a dos móveis que acendem, apaga o fogo e deixa a lenha queimada na cinza.
 *
 * Esticada no comprido ela não aumenta as pedras: ganha mais pedras e uma boca mais larga.
 */
import { hash, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { barra, cadeia, caixa, capsula, dentroDe, elipse, elipseGirada, menos, poligono, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { liso, luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { blocoRustico, bolha, passo } from './fossoDeArena'
import { paraCimaNaTela } from './lampiaoDeMesa'
import { clarao, linguas, type Lingua } from './apoioDoFogoEVela'

/** A medida de partida (px do protótipo): 2 x 1 casas. */
export const PEGADA_DA_LAREIRA: Ponto = [112, 56]
/** Uma casa de altura: a sombra do bloco no chão (px). */
export const ALTURA_DO_BLOCO = 56

/** O escuro levantado da pedra e da fuligem. */
export const ESCURO_DA_LAREIRA: Rgb = [0x48, 0x40, 0x3a]
const FULIGEM: Rgb = [0x50, 0x47, 0x41]
const LAJE: Rgb = [0xce, 0xbe, 0x9e]
export const FERRO_DA_LAREIRA: MaterialDaPeca = { classe: 'metal', rgb: [0x62, 0x5d, 0x58] }
const LATAO_DO_PUNHO: MaterialDaPeca = { classe: 'metal', rgb: [0xa6, 0x84, 0x4c] }
/** Brilho de ferro velho: o de partida do motor lia como aço novo. */
export const BRILHO_DO_FERRO = 0.2
const CINZA_FRIA: Rgb = [0xb0, 0xa8, 0x9b]
const CASCA: Rgb = [0x82, 0x64, 0x4a]
const TORA_QUEIMADA: Rgb = [0x4e, 0x41, 0x39]
const CERNE: Rgb = [0xb6, 0x93, 0x68]
const BRASA: Rgb = [0xee, 0x8e, 0x48]

const VOLTA = Math.PI * 2
/** A junta entre duas pedras (px). */
const JUNTA = 1.2

function misturado(s: Float32Array, cor: Rgb, k: number): void {
  for (let q = 0; q < 3; q += 1) s[q] += (cor[q] - s[q]) * k
}

// ---------- a pedra ----------

/** Uma pedra rolada que enche a vaga dela no muro: quadrada de longe, sem nenhuma quina viva de perto. */
export function pedraRolada(cx: number, cy: number, a: number, b: number, sem: number, volta = 0): Forma {
  const n = 2.5 + 1.2 * hash(1, sem, 931)
  const [f1, f2] = [hash(2, sem, 931) * VOLTA, hash(3, sem, 931) * VOLTA]
  const giro = volta + (hash(4, sem, 931) - 0.5) * 0.14
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const PONTOS = 18
  return poligono(Array.from({ length: PONTOS }, (_, i): Ponto => {
    const t = (i / PONTOS) * VOLTA
    const [x, y] = [Math.cos(t), Math.sin(t)]
    const k = (Math.abs(x) ** n + Math.abs(y) ** n) ** (-1 / n) * (1 + 0.045 * Math.sin(2 * t + f1) + 0.04 * Math.sin(3 * t + f2))
    const [px, py] = [x * k * a, y * k * b]
    return [cx + px * co - py * si, cy + px * si + py * co]
  }))
}

interface Pedra {
  readonly cx: number
  readonly cy: number
  /** Meia largura e meia altura da vaga dela (px). */
  readonly a: number
  readonly b: number
}

/** Um trecho de muro: a caixa dele e se a fiada anda deitada (no x) ou em pé (no y). */
interface Trecho {
  readonly caixa: Caixa
  readonly deitado: boolean
  readonly sem: number
  /** O tom de todas as pedras do trecho: acima de 1, o que está mais alto. */
  readonly tom?: number
}

/** Muro mais fino que isto (px) tem uma pedra só na grossura: partida em duas ela vira cascalho. */
const MURO_FINO = 10

/** Enche o trecho com pedras de tamanho sorteado: ora uma só, da grossura do muro, ora quatro, de junta desencontrada. */
function pedrasDoTrecho({ caixa: [x0, y0, x1, y1], deitado, sem }: Trecho): Pedra[] {
  const longo = deitado ? x1 - x0 : y1 - y0
  const grossa = deitado ? y1 - y0 : x1 - x0
  const fino = grossa < MURO_FINO
  const vaga = (a0: number, a1: number, t0: number, t1: number): Pedra =>
    deitado
      ? { cx: x0 + (a0 + a1) / 2, cy: y0 + (t0 + t1) / 2, a: (a1 - a0) / 2, b: (t1 - t0) / 2 }
      : { cx: x0 + (t0 + t1) / 2, cy: y0 + (a0 + a1) / 2, a: (t1 - t0) / 2, b: (a1 - a0) / 2 }
  const lista: Pedra[] = []
  let de = 0
  let eraInteira = true
  for (let i = 0; de < longo - 0.5; i += 1) {
    const inteira: boolean = fino || (!eraInteira && hash(i, 1, sem) < 0.6)
    eraInteira = inteira
    let ate = de + grossa * (fino ? 0.95 + 0.8 * hash(i, 2, sem) : inteira ? 0.72 + 0.34 * hash(i, 2, sem) : 1.25 + 0.45 * hash(i, 2, sem))
    if (longo - ate < grossa * 0.62) ate = longo
    if (inteira) {
      lista.push(vaga(de, ate, 0, grossa))
    } else {
      const meio = grossa * (0.4 + 0.2 * hash(i, 3, sem))
      const cedo = de + (ate - de) * (0.34 + 0.12 * hash(i, 4, sem))
      const tarde = de + (ate - de) * (0.56 + 0.12 * hash(i, 5, sem))
      const [g1, g2] = hash(i, 6, sem) < 0.5 ? [cedo, tarde] : [tarde, cedo]
      lista.push(vaga(de, g1, 0, meio), vaga(g1, ate, 0, meio), vaga(de, g2, meio, grossa), vaga(g2, ate, meio, grossa))
    }
    de = ate
  }
  return lista
}

/** Pinta uma pedra: o tom e o calor dela saem do sorteio, para o muro não ler como parede de tijolo. */
export function porPedra(c: ContextoDoMovel, cena: Cena, { cx, cy, a, b }: Pedra, sem: number, tom = 1, volta = 0, sobe = 0.9): void {
  const rocha = c.m.pedra
  const quente = hash(6, sem, 931) - 0.5
  const cor: Rgb = [rocha.rgb[0] * (1 + 0.1 * quente), rocha.rgb[1] * (1 + 0.02 * quente), rocha.rgb[2] * (1 - 0.1 * quente)]
  cena.partes.push(c.peca(pedraRolada(cx, cy, a - JUNTA / 2, b - JUNTA / 2, sem, volta), { ...rocha, rgb: cor }, {
    bisel: Math.min(2.8, Math.min(a, b) * 0.42),
    contorno: 0.14,
    tom: (0.87 + 0.22 * hash(7, sem, 931)) * tom,
    eixo: quente,
    semente: sem,
    projeta: { dist: sobe, forca: 0.26, suave: 0.8 },
  }))
}

/**
 * O bloco de alvenaria: o leito de argamassa, a sombra dele no chão e as pedras de cada trecho. A sombra sai da caixa
 * inteira do bloco (a boca, no meio, é opaca): a do leito, trecho a trecho, custava um terço do desenho. `vazado`: a forma
 * certa da sombra quando sobra chão à vista entre os trechos.
 */
export function bloco(c: ContextoDoMovel, cena: Cena, trechos: readonly Trecho[], alto: number, sem: number, vazado?: Forma): void {
  const beira = (i: 0 | 1 | 2 | 3): number => trechos.reduce((v, t) => (i < 2 ? Math.min(v, t.caixa[i]) : Math.max(v, t.caixa[i])), i < 2 ? Infinity : -Infinity)
  const [fx0, fy0, fx1, fy1] = [beira(0), beira(1), beira(2), beira(3)]
  // Do lado de fora as pedras passam um nada do leito: a silhueta é a delas, e não uma caixa de régua. Por dentro, um
  // trecho entra no outro, senão o chão aparece na emenda.
  const leito = trechos
    .map(({ caixa: [x0, y0, x1, y1] }) => caixa(x0 === fx0 ? x0 + 1 : x0 - 1, y0 === fy0 ? y0 + 0.6 : y0 - 1, x1 === fx1 ? x1 - 1 : x1 + 1, y1 === fy1 ? y1 - 1 : y1 + 1, 1.6))
    .reduce(uniao)
  const cheio = vazado ?? caixa(fx0 + 1, fy0 + 0.6, fx1 - 1, fy1 - 1, 1.6)
  cena.sombras.push(contato(cheio, 0.32), { forma: cheio, z: alto })
  cena.partes.push(c.peca(leito, liso(c.m.pedra.rgb), {
    tabua: 0,
    bisel: 0,
    contorno: 0.08,
    tom: 0.72,
    semente: sem,
    textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.5 + sem, y * 0.5) * 0.16 },
    projeta: { dist: 5.4, forca: 0.32, suave: 3 },
  }))
  for (const t of trechos) pedrasDoTrecho(t).forEach((p, i) => porPedra(c, cena, p, t.sem + i, t.tom))
}

// ---------- a boca ----------

/** O fogo do fundo para o meio: a pedra em brasa, o laranja e o amarelo claro. */
const DEGRADE_DO_FOGO: readonly (readonly [number, Rgb])[] = [
  [0, [0x7a, 0x40, 0x2c]],
  [0.2, [0xce, 0x6a, 0x3c]],
  [0.48, [0xec, 0xa0, 0x52]],
  [0.85, [0xf5, 0xd6, 0x8c]],
]

function noDegrade(t: number, s: Float32Array): void {
  let i = 1
  while (i < DEGRADE_DO_FOGO.length - 1 && t > DEGRADE_DO_FOGO[i][0]) i += 1
  const [de, corDe] = DEGRADE_DO_FOGO[i - 1]
  const [ate, corAte] = DEGRADE_DO_FOGO[i]
  const k = Math.max(0, Math.min(1, (t - de) / (ate - de)))
  for (let q = 0; q < 3; q += 1) s[q] = corDe[q] + (corAte[q] - corDe[q]) * k
}

/** O chão da boca aceso: amarelo no meio, laranja junto das três paredes de pedra. */
function texDoBrasido([x0, y0, x1, y1]: Caixa): Textura {
  return (_u, _v, x, y, _p, s) => {
    const beira = Math.min((x - x0) / 13, (x1 - x) / 13, (y - y0) / 9, (y1 - y) / 5 + 0.5)
    noDegrade(Math.max(0, Math.min(1, beira + ruido(x * 0.17, y * 0.17) * 0.5)), s)
    s[4] = 1
  }
}

/** Os ladrilhos do chão da boca (px): só aparecem com ela fria. */
const LADRILHO: Ponto = [12.6, 8.4]

/** O chão da boca apagado: os ladrilhos cobertos de fuligem, mais funda perto do fundo. `esfarela`: a beira que some. */
function texDaFuligem([x0, y0, x1, y1]: Caixa, esfarela: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const fila = Math.floor((y - y0) / LADRILHO[1])
    const fx = (((x - x0) / LADRILHO[0] + (fila & 1) * 0.5) % 1 + 1) % 1
    const fy = (((y - y0) / LADRILHO[1]) % 1 + 1) % 1
    const junta = Math.min(Math.min(fx, 1 - fx) * LADRILHO[0], Math.min(fy, 1 - fy) * LADRILHO[1])
    const perto = passo(y0, y1, y)
    s[3] += 0.36 * perto - 0.16 + ruido(x * 0.2, y * 0.2) * 0.24 + ruido(x * 0.7, y * 0.7) * 0.08 + (hash(Math.floor((x - x0) / LADRILHO[0] + (fila & 1) * 0.5), fila, 935) - 0.5) * 0.14
    if (junta < 0.8) s[3] -= 0.24 * (1 - junta / 0.8)
    if (esfarela > 0) s[5] = 1 - passo(x1 - esfarela, x1, x + ruido(x * 0.12, y * 0.12) * 16)
  }
}

/** Uma tora: a casca nas pontas, o meio queimado, as fendas em brasa (acesa) ou com cinza (fria) e o cerne na ponta. */
export function tora(c: ContextoDoMovel, cena: Cena, [ax, ay]: Ponto, [bx, by]: Ponto, r: number, acesa: boolean, sem: number): void {
  const longa = Math.hypot(bx - ax, by - ay)
  const [dx, dy] = [(bx - ax) / longa, (by - ay) / longa]
  const ang = Math.atan2(dy, dx)
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const virada = -dy * lx + dx * ly
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const ao = (x - ax) * dx + (y - ay) * dy
    const q = ((x - ax) * -dy + (y - ay) * dx) / r
    const fenda = ruido(ao * 0.11 + sem, q * 2.1 + sem) + ruido(ao * 0.34, q * 3.6 + sem) * 0.5
    const queima = passo(0.46, 0.26, Math.abs(ao / longa - 0.5) + fenda * 0.16)
    misturado(s, TORA_QUEIMADA, queima)
    s[3] += q * virada * 0.42 - 0.16 * q * q + (fenda < -0.16 ? -0.2 : fenda * 0.2)
    if (acesa) {
      // A brasa aparece nos riscos do carvão (onde o ruído cruza o zero) e na beira, onde o fogo lambe.
      const risco = Math.abs(ruido(ao * 0.2 + sem * 3, q * 1.5) + ruido(ao * 0.55, q * 3 + sem) * 0.3)
      const k = passo(0.5, 0.36, Math.abs(ao / longa - 0.5)) * Math.max(passo(0.09, 0.015, risco), passo(0.6, 1, Math.abs(q)) * 0.75)
      misturado(s, BRASA, k)
      s[4] = 0.25 + 0.75 * k
    } else {
      misturado(s, CINZA_FRIA, queima * passo(0.08, 0.34, fenda) * 0.7)
    }
  }
  const projeta = { dist: 1.4, forca: 0.36, suave: 0.9 }
  cena.partes.push(c.peca(barra(ax, ay, bx, by, r * 2), liso(CASCA), { tabua: 0, bisel: 0, contorno: acesa ? 0.08 : 0.18, textura, semente: sem, projeta }))
  // O corte da ponta, visto de esguelha: é o que diz que é lenha, e não um bastão.
  cena.partes.push(c.peca(elipseGirada(bx, by, r * 0.42, r * 0.98, ang), liso(CERNE), {
    tabua: 0,
    bisel: 0,
    contorno: 0.16,
    semente: sem + 1,
    textura: (_u, _v, x, y, _p, s) => { s[3] += Math.sin(Math.hypot((x - bx) * 2.2, y - by) * 3.2) * 0.1 },
  }))
}

/** O monte de cinza fria: três manchas moles, a de cima mais clara. */
export function cinzas(c: ContextoDoMovel, cena: Cena, x: number, y: number, rx: number, ry: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => { s[3] += ruido(px * 0.24 + sem, py * 0.24) * 0.3 + ruido(px * 0.7 + py * 0.3, py * 0.7 - px * 0.3 + sem) * 0.11 }
  ;([[0, 0, 1, 1, 0.8], [-0.14, -0.1, 0.74, 0.7, 0.94], [0.14, 0.02, 0.42, 0.4, 1.06]] as const).forEach(([dx, dy, kx, ky, tom], i) => {
    cena.partes.push(c.peca(bolha(x + dx * rx, y + dy * ry, rx * kx, ry * ky, sem + i, 0.2), liso(CINZA_FRIA), { tabua: 0, bisel: 0, contorno: 0, suave: Math.min(3.4, ry * 0.6), tom, textura, semente: sem + i }))
  })
}

/** O chão da boca, com o fogo aceso por baixo ou a fuligem fria. As toras e a labareda vêm depois. */
export function chaoDaBoca(c: ContextoDoMovel, cena: Cena, boca: Caixa, acesa: boolean, sem: number, esfarela = 0): void {
  const [x0, y0, x1, y1] = boca
  cena.partes.push(c.peca(caixa(x0 - 1.6, y0 - 1.6, x1 + 1.6, y1, 1), liso(FULIGEM), { tabua: 0, bisel: 0, contorno: 0, textura: acesa ? texDoBrasido(boca) : texDaFuligem(boca, esfarela), semente: sem }))
}

/** Os cães de ferro onde a lenha se apoia: as duas barras do fundo para a frente, com a bola na ponta. */
export function caesDeFerro(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: Caixa, abertura: number, acesa: boolean, sem: number): void {
  // No meio do fogo só se vê a bola, e só com a lenha perto dela: girada, ela sobrava solta na labareda.
  if (acesa && paraCimaNaTela(c.giro)[1] >= 0) return
  const [mx, meia] = [(x0 + x1) / 2, (x1 - x0) / 2]
  const projeta = { dist: 1.2, forca: 0.36, suave: 0.8 }
  ;[-1, 1].forEach((lado, i) => {
    const x = mx + lado * meia * abertura
    if (!acesa) cena.partes.push(c.peca(capsula(x, y0 + 5, x, y1 - 3.4, 1), FERRO_DA_LAREIRA, { tabua: 0, bisel: 0.9, contorno: 0.18, metal: BRILHO_DO_FERRO, semente: sem + i, projeta }))
    cena.partes.push(c.peca(elipse(x, y1 - 2.8, 1.9, 1.9), FERRO_DA_LAREIRA, { tabua: 0, bisel: 1.4, contorno: 0.18, metal: BRILHO_DO_FERRO, tom: 1.16, semente: sem + 2 + i, projeta }))
  })
}

/** O anel de pedra em volta da boca (sem a frente), onde pegam o calor e a fuligem: a forma e a distância até a beira. */
function voltaDaBoca([x0, y0, x1, y1]: Caixa, longe: number): { forma: Forma; fora: (x: number, y: number) => number } {
  return {
    forma: menos(caixa(x0 - longe, y0 - longe, x1 + longe, y1, longe * 0.6), caixa(x0, y0, x1, y1 + 2, 1)),
    fora: (x, y) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(y0 - y, 0)) / longe,
  }
}

/** O calor batendo na cara de dentro das pedras: laranja na beira da boca, some a `longe` px dela. */
export function calorNasPedras(c: ContextoDoMovel, cena: Cena, boca: Caixa, longe: number, sem: number): void {
  const { forma, fora } = voltaDaBoca(boca, longe)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    s[4] = 1
    s[5] = 0.6 * Math.max(0, 1 - fora(x, y)) ** 1.6
  }
  cena.partes.push(c.peca(forma, liso([0xf0, 0xa6, 0x5c]), { bisel: 0, contorno: 0, textura, semente: sem }))
}

/** A fuligem que subiu e pegou na cara de dentro das pedras. `ate`: onde o muro acaba, quando falta um braço (x). */
export function fuligemNasPedras(c: ContextoDoMovel, cena: Cena, boca: Caixa, longe: number, forca: number, sem: number, ate?: number): void {
  const { forma: volta, fora } = voltaDaBoca(boca, longe)
  const forma = ate === undefined ? volta : dentroDe(volta, caixa(boca[0] - longe, boca[1] - longe, ate, boca[3]))
  const textura: Textura = (_u, _v, x, y, _p, s) => { s[5] = forca * Math.max(0, 1 - fora(x, y) + ruido(x * 0.22 + sem, y * 0.22) * 0.5) ** 1.3 }
  cena.partes.push(c.peca(forma, liso(FULIGEM), { bisel: 0, contorno: 0, textura, semente: sem }))
}

/** As línguas da labareda: o lugar (fração da meia largura), o quanto sobe do meio, a altura, a meia largura (px) e a volta. */
const LINGUAS: readonly (readonly [number, number, number, number, number])[] = [
  [-0.7, -1.6, 10, 3.4, -0.6],
  [-0.48, 0.4, 17, 4.6, 0.55],
  [-0.22, 2, 22, 5.6, -0.45],
  [0.06, 3.4, 27, 6.4, 0.5],
  [0.32, 1.6, 20, 5.4, -0.6],
  [0.54, 0.2, 15.5, 4.4, 0.6],
  [0.74, -1.8, 9.5, 3.2, 0.4],
]
/** Com a boca de lado na tela as línguas ficariam em fila, uma dentro da outra: uma vai para cada lado da lenha (px). */
const DE_LADO = 5
/** As fagulhas soltas acima dela: o lugar, o quanto sobe e o raio. */
const FAGULHAS: readonly (readonly [number, number, number])[] = [[-0.34, 15.4, 0.7], [0.2, 19, 0.6], [0.44, 14.6, 0.75], [-0.58, 11.4, 0.55]]

/** As fogueiras da boca: a peça esticada repete a de partida, com a lenha dela, em cada pedaço da boca. */
function fogueirasDaBoca([x0, , x1]: Caixa): { readonly cada: number; readonly meios: readonly number[] } {
  const n = Math.max(1, Math.round((x1 - x0) / 68))
  const cada = (x1 - x0) / n
  return { cada, meios: Array.from({ length: n }, (_, k) => x0 + (k + 0.5) * cada) }
}

/** A labareda da boca, em cima de tudo. `alta`: quanto da altura de partida ela tem (a boca rasa pede menos). */
export function labareda(c: ContextoDoMovel, cena: Cena, boca: Caixa, alta: number, sem: number): void {
  const [ux, uy] = paraCimaNaTela(c.giro)
  const my = (boca[1] + boca[3]) / 2 - 1
  const { cada, meios } = fogueirasDaBoca(boca)
  meios.forEach((mx, k) => {
    // O pé da labareda, claro: junta as línguas numa fogueira só.
    clarao(c, cena, [mx, my - uy * 5 * alta], cada * 0.42, 8.4 * alta, 0.95, sem + k * 50, [0xf4, 0xd0, 0x80])
    const lista = LINGUAS.map(([fx, sobe, h, larga, torta], i): Lingua => {
      // O meio da língua fica no lugar dela, e não o pé: em qualquer giro ela cabe na boca.
      const pe = (sobe - h * 0.42) * alta
      const aoLado = uy === 0 ? (i % 2 === 0 ? -DE_LADO : DE_LADO) * alta : 0
      return { x: mx + fx * cada * 0.5 + ux * pe, y: my + uy * pe + aoLado, alta: h * alta, larga: larga * Math.sqrt(alta), torta, semMiolo: h < 16 ? true : undefined }
    })
    linguas(c, cena, lista, sem + k * 50 + 1)
    FAGULHAS.forEach(([fx, sobe, r], i) => {
      cena.partes.push(c.peca(elipse(mx + fx * cada * 0.5 + ux * sobe * alta, my + uy * sobe * alta, r, r), liso([0xf4, 0xbe, 0x6a]), { bisel: 0, contorno: 0, textura: (_u, _v, _x, _y, _p, s) => { s[4] = 1 }, semente: sem + k * 50 + 40 + i }))
    })
  })
}

/** Uma tora acesa: começo e fim no comprido (fração da meia largura), começo e fim no través e o raio (px). */
type LugarDaTora = readonly [number, number, number, number, number]
/** A lenha acesa, uma ou duas toras. O través conta do meio da boca para o pé do fogo. */
const TORAS_NO_FOGO: Readonly<Record<1 | 2, readonly LugarDaTora[]>> = {
  1: [[-0.62, 0.66, 4.8, 3.2, 2.8]],
  2: [[-0.3, 0.74, 3.4, 1.6, 2.8], [-0.72, 0.5, 5.4, 8, 3.1]],
}
/** As mesmas com a boca de lado na tela, quando o fogo sobe ao longo dela: uma de cada lado do meio. */
const TORAS_DE_LADO: Readonly<Record<1 | 2, readonly LugarDaTora[]>> = {
  1: [[-0.62, 0.66, 0.8, -0.6, 2.8]],
  2: [[-0.3, 0.74, -3, -4.6, 2.8], [-0.72, 0.5, 2.6, 4.4, 3.1]],
}

/** A lenha por cima do pé da labareda: o fogo sobe de trás dela. O pé troca de lado com o giro, e a lenha vai junto. */
export function lenhaNoFogo(c: ContextoDoMovel, cena: Cena, boca: Caixa, toras: 1 | 2, sem: number): void {
  const [, uy] = paraCimaNaTela(c.giro)
  const cy = (boca[1] + boca[3]) / 2
  const { cada, meios } = fogueirasDaBoca(boca)
  const lista = (uy === 0 ? TORAS_DE_LADO : TORAS_NO_FOGO)[toras]
  const pe = uy === 0 ? 1 : -uy
  meios.forEach((mx, k) => lista.forEach(([a, b, de, ate, r], i) => {
    tora(c, cena, [mx + (a * cada) / 2, cy + pe * de], [mx + (b * cada) / 2, cy + pe * ate], r, true, sem + k * 10 + i * 5)
  }))
}

// ---------- a soleira e o atiçador ----------

/** A laje clara: a mancha larga da pedra, o grão miúdo e uns furinhos. Sem veio, que lia como tábua. */
const texDaLaje: Textura = (_u, _v, x, y, p, s) => {
  // Os eixos do ruído vão tortos: retos, os furos saíam quadrados.
  const [u, v] = [x * 0.82 + y * 0.57 + p.semente * 3, y * 0.82 - x * 0.57]
  s[3] += ruido(u * 0.075, v * 0.075) * 0.22 + ruido(u * 0.3, v * 0.3) * 0.09
  const furo = ruido(u * 0.95, v * 0.95)
  if (furo > 0.32) s[3] -= (furo - 0.32) * 1.3
}

/** Uma laje clara, de quinas gastas. */
export function laje(c: ContextoDoMovel, cena: Cena, cantos: readonly Ponto[], sem: number): void {
  cena.partes.push(c.peca(blocoRustico(cantos, sem, 1, 2.8), liso(LAJE), { tabua: 0, bisel: 0.9, contorno: 0.13, tom: 0.88 + 0.08 * hash(1, sem, 933), textura: texDaLaje, semente: sem }))
}

/** As lajes claras na frente da boca. `cortes`: onde cada laje acaba, em frações da largura. */
export function soleira(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: Caixa, cortes: readonly number[], sem: number): void {
  const fins = [0, ...cortes, 1].map((f) => x0 + (x1 - x0) * f)
  const inteira = caixa(x0 + 0.4, y0, x1 - 0.4, y1 - 0.4, 2)
  cena.sombras.push(contato(inteira, 0.28), { forma: inteira, z: 3.2, forca: 0.26 })
  cena.partes.push(c.peca(inteira, liso(LAJE), { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.64, semente: sem }))
  fins.slice(1).forEach((ate, i) => laje(c, cena, [[fins[i] + 0.5, y0], [ate - 0.5, y0], [ate - 0.5, y1], [fins[i] + 0.5, y1]], sem + 1 + i))
}

/** A fuligem e a cinza pisada que saem da boca para a laje. */
export function bocaSuja(c: ContextoDoMovel, cena: Cena, x: number, y: number, rx: number, ry: number, forca: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.min(1, ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2)
    s[5] = forca * Math.max(0, 1 - t + ruido(px * 0.2 + sem, py * 0.2) * 0.5 * (1 - t))
  }
  cena.partes.push(c.peca(elipse(x, y, rx, ry), liso(FULIGEM), { bisel: 0, contorno: 0, textura, semente: sem }))
}

/** O atiçador de ferro deitado: a argola do cabo, o punho de latão, a haste e o gancho na ponta. */
export function aticador(c: ContextoDoMovel, cena: Cena, [ax, ay]: Ponto, [bx, by]: Ponto, sem: number): void {
  const longo = Math.hypot(bx - ax, by - ay)
  const [dx, dy] = [(bx - ax) / longo, (by - ay) / longo]
  const em = (ao: number, de: number): Ponto => [ax + dx * ao - dy * de, ay + dy * ao + dx * de]
  const ferro = { tabua: 0, contorno: 0.2, metal: BRILHO_DO_FERRO, projeta: { dist: 1.3, forca: 0.4, suave: 0.8 } } as const
  const haste = cadeia([em(0, 0), em(longo - 2.4, 0), em(longo, 0.4)], 1)
  const gancho = cadeia([em(longo - 5, 0), em(longo - 3.6, -1.9), em(longo - 1.6, -2.7)], 0.85)
  cena.partes.push(c.peca(menos(elipse(ax - dx * 2, ay - dy * 2, 2.3, 2.3), elipse(ax - dx * 2, ay - dy * 2, 1.05, 1.05)), FERRO_DA_LAREIRA, { ...ferro, bisel: 0.6, tom: 1.1, semente: sem }))
  cena.partes.push(c.peca(haste, FERRO_DA_LAREIRA, { ...ferro, bisel: 0.9, tom: 1.05, semente: sem + 1 }))
  cena.partes.push(c.peca(gancho, FERRO_DA_LAREIRA, { ...ferro, bisel: 0.7, tom: 1.05, semente: sem + 2 }))
  cena.partes.push(c.peca(capsula(...em(1, 0), ...em(6.6, 0), 1.4), LATAO_DO_PUNHO, { ...ferro, bisel: 1.1, semente: sem + 3 }))
}

// ---------- a de partida ----------

/** As medidas do U de partida (px): a grossura do fundo, a dos braços, até onde eles vêm e o recuo da soleira. */
const FUNDO = 13.4
const BRACO = 22.5
const FRENTE = 17.5
const RECUO = 5.5

/** O quanto a peça foi esticada, em px do desenho: a largura e a profundidade que ela tem de encher. */
export function medidaDaLareira(c: ContextoDoMovel): Ponto {
  const k = Math.min(c.w / PEGADA_DA_LAREIRA[0], c.h / PEGADA_DA_LAREIRA[1])
  return [c.w / k, c.h / k]
}

/** O fogo no chão da sala, na frente da soleira. */
export function claraoDaBoca(c: ContextoDoMovel, cena: Cena, x: number, y: number, meia: number, sem: number): void {
  clarao(c, cena, [x, y], meia * 1.5, 30, 0.6, sem)
}

function lareiraEmU(c: ContextoDoMovel, cena: Cena, acesa: boolean): void {
  const [W, H] = medidaDaLareira(c)
  const [hw, hh] = [W / 2, H / 2]
  const boca: Caixa = [-hw + BRACO, -hh + FUNDO, hw - BRACO, hh - FRENTE]
  const [bx0, by0, bx1, by1] = boca
  const cy = (by0 + by1) / 2
  if (acesa) claraoDaBoca(c, cena, 0, by1 + 6, bx1, 9100)
  soleira(c, cena, [-hw + RECUO, by1 - 1, hw - RECUO, hh - 0.6], [0.31, 0.7], 9110)
  bocaSuja(c, cena, 0, by1, bx1 * 0.9, 9, acesa ? 0.3 : 0.44, 9120)
  aticador(c, cena, [bx1 + 7, by1 + 12.4], [bx1 - 24, by1 + 6.6], 9130)
  if (acesa) clarao(c, cena, [0, by1 - 2], bx1 * 1.2, 19, 0.7, 9125)
  chaoDaBoca(c, cena, boca, acesa, 9140)
  caesDeFerro(c, cena, boca, 0.46, acesa, 9143)
  if (!acesa) {
    cinzas(c, cena, 1, cy + 2, bx1 * 0.7, 10.4, 9145)
    tora(c, cena, [bx0 * 0.6, cy - 1], [bx1 * 0.62, cy - 5.4], 3, false, 9150)
    tora(c, cena, [bx0 * 0.72, cy + 5.4], [bx1 * 0.5, cy + 8], 3.1, false, 9155)
  }
  bloco(c, cena, [
    { caixa: [-hw, -hh, hw, by0], deitado: true, sem: 9200 },
    { caixa: [-hw, by0, bx0, by1], deitado: false, sem: 9300 },
    { caixa: [bx1, by0, hw, by1], deitado: false, sem: 9340 },
  ], ALTURA_DO_BLOCO, 9190)
  fuligemNasPedras(c, cena, boca, 7, 0.5, 9400)
  if (!acesa) return
  calorNasPedras(c, cena, boca, 9, 9410)
  labareda(c, cena, boca, 1, 9420)
  lenhaNoFogo(c, cena, boca, 2, 9150)
}

export const montarLareiraDeCima: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_LAREIRA
  noTamanho(c, cena, PEGADA_DA_LAREIRA, (alvo) => lareiraEmU(c, alvo, c.variante !== 1))
}
