/**
 * APOIO DO FOGO E VELA (22/12/2026, família "Fogo e vela" do item 16 do goal): a VELA vista de cima, em pé ou deitada, a
 * poça de cera, a LÍNGUA de fogo e o clarão que as velas em punhado, o castiçal de três velas e a lareira vista de cima
 * dividem.
 *
 * O perigo de toda vela vista de cima é virar botão, moeda ou pãozinho: um disco claro com um ponto no meio. O que a tira
 * daí, nesta ordem: a CHAMA em gota, comprida, que aponta para cima na tela em qualquer giro e sai do disco da vela; a
 * COVA derretida, de âmbar escuro em volta do pavio, que vaza pela borda do lado por onde a cera desceu; e os ESCORRIDOS
 * (dedos de cera que descem pela lateral e acabam numa gota gorda), que não deixam o toco ser um círculo. As alturas
 * diferentes (a sombra que uma vela faz na outra) fazem um punhado, e não uma cartela.
 *
 * O chanfro do motor não serve na cera: ele acende a beira além do teto do creme e o toco lia como arruela de metal. O
 * volume dela é pintado (`texDaCera`): clara do lado da luz, escura do outro.
 */
import { hash, type Rgb } from '../../ruido'
import { BURACO, type ContextoDoMovel } from './contexto'
import { barra, capsula, elipse, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from './motor'
import { liso, luzNaCoisa } from './apoioDosLivrosEPapeis'
import { bolha } from './fossoDeArena'
import { paraCimaNaTela } from './lampiaoDeMesa'

/** A cera nova, a de abelha e a que já escorreu e esfriou na poça. */
const CERA: Rgb = [0xe8, 0xdb, 0xb8]
export const CERA_DE_ABELHA: Rgb = [0xe0, 0xc8, 0x90]
const CERA_DA_POCA: Rgb = [0xcf, 0xbd, 0x93]
/** A cova derretida com a chama acesa: o âmbar fundo junto do pavio, que faz a chama aparecer, e a cera acesa na beira. */
const COVA_NO_PAVIO: Rgb = [0xb2, 0x69, 0x38]
const COVA_NA_BEIRA: Rgb = [0xec, 0xc0, 0x78]
/** O escuro levantado: o marrom apagado da cera na sombra. */
export const ESCURO_DA_CERA: Rgb = [0x4e, 0x42, 0x34]

const VOLTA = Math.PI * 2

// ---------- o fogo ----------

/** O chão aceso pela chama: mais luz do que cor, senão o clarão vira uma mancha laranja. */
const COR_DO_CLARAO: Rgb = [0xee, 0xbc, 0x74]

/** O clarão que cai no chão (ou na mesa) em volta do fogo: cheio no meio, some na beira. Vai antes das peças. */
export function clarao(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, rx: number, ry: number, alfa: number, sem: number, cor: Rgb = COR_DO_CLARAO): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.min(1, ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2)
    s[4] = 1
    s[5] = alfa * (1 - t) * (1 - t)
  }
  cena.partes.push(c.peca(elipse(x, y, rx, ry), liso(cor), { bisel: 0, contorno: 0, textura, semente: sem }))
}

/** As três camadas da língua, de fora para dentro: o pé e a ponta de cada uma. */
const CAMADAS_DO_FOGO: readonly { readonly pe: Rgb; readonly ponta: Rgb; readonly alta: number; readonly larga: number }[] = [
  { pe: [0xf0, 0xa4, 0x54], ponta: [0xde, 0x74, 0x40], alta: 1, larga: 1 },
  { pe: [0xf4, 0xcc, 0x74], ponta: [0xf0, 0xae, 0x5a], alta: 0.76, larga: 0.68 },
  { pe: [0xf5, 0xee, 0xc8], ponta: [0xf4, 0xdc, 0x92], alta: 0.5, larga: 0.38 },
]

export interface Lingua {
  /** O pé (px), a altura e a meia largura. */
  readonly x: number
  readonly y: number
  readonly alta: number
  readonly larga: number
  /** Para que lado a ponta pende, de -1 a 1. */
  readonly torta?: number
  /** Sem o miolo quase branco: as pequenas da beira da labareda. */
  readonly semMiolo?: true
}

/** Uma camada da língua de fogo: a barriga embaixo e a ponta para cima NA TELA. Só emite: não pega luz nem sombra. */
function camadaDaLingua(c: ContextoDoMovel, cena: Cena, { x, y, alta, larga, torta = 0 }: Lingua, i: number, sem: number): void {
  const { pe, ponta, alta: ka, larga: kl } = CAMADAS_DO_FOGO[i]
  const [ux, uy] = paraCimaNaTela(c.giro)
  const h = alta * ka
  // As de dentro nascem um nada acima do pé da de fora: sobra o laranja em volta.
  const [bx, by] = [x + ux * alta * 0.05 * i, y + uy * alta * 0.05 * i]
  const em = (t: number, lado: number): Ponto => {
    const meia = larga * kl * (t < 0 ? 0.46 : (1 - t) ** 0.85 * (0.76 + 1.15 * t))
    // A língua faz um S: a barriga vai para um lado e a ponta, para o outro.
    const de = lado * meia + torta * larga * (1.7 * t * t - 1.2 * t * (1 - t))
    return [bx + ux * h * t - uy * de, by + uy * h * t + ux * de]
  }
  const PASSOS = 9
  const sobe = Array.from({ length: PASSOS }, (_, k) => k / PASSOS)
  const forma = poligono([em(-0.13, -1), ...sobe.map((t) => em(t, -1)), em(1, 0), ...[...sobe].reverse().map((t) => em(t, 1)), em(-0.13, 1)])
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.max(0, Math.min(1, ((px - bx) * ux + (py - by) * uy) / h))
    for (let q = 0; q < 3; q += 1) s[q] = pe[q] + (ponta[q] - pe[q]) * t
    s[4] = 1
  }
  cena.partes.push(c.peca(forma, liso(pe), { bisel: 0, contorno: 0, suave: 0.5, textura, semente: sem }))
}

/** Uma ou mais línguas de fogo, camada por camada: as de fora se emendam numa labareda só, e por cima vêm os miolos. */
export function linguas(c: ContextoDoMovel, cena: Cena, lista: readonly Lingua[], sem: number): void {
  CAMADAS_DO_FOGO.forEach((_, i) => lista.forEach((l, j) => {
    if (i === 2 && l.semMiolo === true) return
    camadaDaLingua(c, cena, l, i, sem + j * 3 + i)
  }))
}

// ---------- a cera que se emenda ----------

/** Uma gota redonda: o meio e o raio (px). */
export type Gota = readonly [number, number, number]

/** As gotas próximas emendadas numa mancha só, sem quina. `emenda`: até onde uma puxa a outra (px); `tremor`: a beira (px). */
export function emendadas(gotas: readonly Gota[], emenda: number, tremor: number, sem: number): Forma {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  const folga = emenda * 0.4 + tremor
  for (const [x, y, r] of gotas) {
    x0 = Math.min(x0, x - r - folga)
    y0 = Math.min(y0, y - r - folga)
    x1 = Math.max(x1, x + r + folga)
    y1 = Math.max(y1, y + r + folga)
  }
  const k = 4 / emenda
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      // Mínimo suave: a soma das exponenciais das distâncias.
      let soma = 1e-9
      for (const [gx, gy, r] of gotas) {
        const d = Math.sqrt((x - gx) * (x - gx) + (y - gy) * (y - gy)) - r
        if (d < emenda * 3) soma += Math.exp(-d * k)
      }
      return -Math.log(soma) / k + (tremor > 0 ? ruido(x * 0.27 + sem, y * 0.27) * 2 * tremor : 0)
    },
  }
}

// ---------- a vela em pé ----------

export interface Vela {
  /** O pavio e o raio do toco (px do protótipo). */
  readonly x: number
  readonly y: number
  readonly r: number
  /** Quanto ela sobe do chão (px): é a sombra que ela faz no chão e nas vizinhas. */
  readonly alta: number
  /** Para que lado a cera escorreu (rad). */
  readonly escorre: number
  /** O quanto a cova já derreteu, de 0 (vela nova) a 1 (só a casca em volta). */
  readonly derretida?: number
  readonly cera?: Rgb
  /** Esta queimou até o fim: fica sem chama mesmo com as outras acesas. */
  readonly gasta?: true
}

interface JeitoDaVela {
  readonly acesa: boolean
  /** A sombra que o toco faz no que está logo embaixo (a poça, o copo do castiçal). */
  readonly projeta?: Projecao
  /** Já está em cima de outra coisa, que faz a sombra dela no chão. */
  readonly semSombraNoChao?: true
}

/** O volume da cera: clara do lado da luz, escura do outro, com a mancha leitosa por dentro. */
function texDaCera(c: ContextoDoMovel, x: number, y: number, r: number, forca: number, sem: number): Textura {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  return (_u, _v, px, py, _p, s) => {
    s[3] += (((px - x) * lx + (py - y) * ly) / r) * forca + ruido(px * 0.42 + sem, py * 0.42) * 0.06
  }
}

/** A cova acesa, do pavio (âmbar fundo) para a beira (a cera acesa por dentro). */
function texDaCova(x: number, y: number, r: number): Textura {
  return (_u, _v, px, py, _p, s) => {
    const t = Math.min(1, Math.hypot(px - x, py - y) / r)
    for (let q = 0; q < 3; q += 1) s[q] = COVA_NO_PAVIO[q] + (COVA_NA_BEIRA[q] - COVA_NO_PAVIO[q]) * t * t
    s[4] = 0.85
  }
}

/** Um escorrido: o dedo de cera que desceu pela lateral, com a gota gorda na ponta. `longe`: o fim dele, em raios do toco. */
function escorrido(c: ContextoDoMovel, cena: Cena, { x, y, r, cera = CERA }: Vela, ang: number, longe: number, largo: number, sem: number): void {
  const em = (k: number, raio: number): Gota => [x + Math.cos(ang) * r * k, y + Math.sin(ang) * r * k, r * raio]
  const [px, py, raio] = em(longe - largo, largo)
  const forma = emendadas([em(0.72, largo * 0.95), em((0.72 + longe - largo) / 2, largo * 0.72), [px, py, raio]], r * 0.3, 0, 0)
  cena.partes.push(c.peca(forma, liso(cera), { tabua: 0, bisel: 0, contorno: 0.14, tom: 0.93, textura: texDaCera(c, px, py, raio, 0.12, sem), semente: sem, projeta: { dist: 0.7, forca: 0.3, suave: 0.6 } }))
}

/** O toco da vela: a lateral, os escorridos, o alto, a cova que vaza e o pavio. */
export function toco(c: ContextoDoMovel, cena: Cena, v: Vela, jeito: JeitoDaVela, sem: number): void {
  const { x, y, r, escorre, derretida = 0.35 } = v
  const P = c.peca
  const L = cena.partes
  const acesa = jeito.acesa && v.gasta !== true
  const cera = liso(v.cera ?? CERA)
  const lateral = elipse(x, y, r, r)
  if (jeito.semSombraNoChao !== true) cena.sombras.push(contato(lateral, 0.26), { forma: lateral, z: v.alta })
  L.push(P(lateral, cera, { tabua: 0, bisel: 0, contorno: 0.2, tom: 0.8, textura: texDaCera(c, x, y, r, 0.14, sem), semente: sem, projeta: jeito.projeta ?? { dist: 1 + v.alta * 0.26, forca: 0.42, suave: 1 } }))
  escorrido(c, cena, v, escorre, 1.42 + 0.16 * hash(1, sem, 921), 0.36, sem + 1)
  escorrido(c, cena, v, escorre + 1.5 + 0.9 * hash(2, sem, 921), 1.16 + 0.18 * hash(3, sem, 921), 0.28, sem + 2)
  escorrido(c, cena, v, escorre - 1.6 - 1.1 * hash(4, sem, 921), 1.12 + 0.18 * hash(5, sem, 921), 0.26, sem + 3)
  // O alto, mais claro que a lateral (e o da vela mais alta, mais ainda): é o que o olho pega primeiro.
  L.push(P(bolha(x, y, r * 0.91, r * 0.91, sem + 4, 0.05), cera, { tabua: 0, bisel: 0, contorno: 0.07, tom: 0.94 + Math.min(0.06, v.alta * 0.007), textura: texDaCera(c, x, y, r, 0.08, sem), semente: sem + 4 }))
  // A cova vaza pela borda do lado por onde a cera desceu: a borda nunca é um anel inteiro.
  const raioDaCova = r * (0.46 + 0.32 * derretida)
  const cova = emendadas([[x, y, raioDaCova], [x + Math.cos(escorre) * r * 0.66, y + Math.sin(escorre) * r * 0.66, r * 0.22]], r * 0.36, 0, 0)
  if (acesa) L.push(P(cova, cera, { tabua: 0, bisel: 0, contorno: 0.08, textura: texDaCova(x, y, raioDaCova * 1.16), semente: sem + 5 }))
  // Fria, a cova é rasa e quase da cor do alto: mais funda, a 64 px por casa ela lia como um anel aberto.
  else L.push(P(cova, cera, { tabua: 0, bisel: 0, contorno: 0, tom: 0.93, recesso: { k: r * 0.16, forca: 0.08 }, semente: sem + 5 }))
  pavio(c, cena, v, acesa, sem + 6)
}

/** O pavio: um ponto debaixo da chama; apagado, o fio queimado e torto que ficou para fora da cera. */
function pavio(c: ContextoDoMovel, cena: Cena, { x, y, r }: Vela, acesa: boolean, sem: number): void {
  if (acesa) {
    cena.partes.push(c.peca(elipse(x, y, r * 0.14, r * 0.14), BURACO, { bisel: 0, contorno: 0, semente: sem }))
    return
  }
  // A cera chamuscada em volta do pavio.
  cena.partes.push(c.peca(elipse(x, y, r * 0.36, r * 0.36), BURACO, { bisel: 0, contorno: 0, alfa: 0.36, suave: 1, semente: sem }))
  fioDoPavio(c, cena, x, y, hash(1, sem, 922) * VOLTA, r * 0.26 + 0.7, sem + 1)
}

/** O fio do pavio queimado, a partir do pé dele. */
export function fioDoPavio(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number, longo: number, sem: number): void {
  cena.partes.push(c.peca(capsula(x, y, x + Math.cos(ang) * longo, y + Math.sin(ang) * longo, 0.58), BURACO, { bisel: 0, contorno: 0, semente: sem, projeta: { dist: 0.5, forca: 0.26, suave: 0.4 } }))
}

/** O fogo da vela: o clarão curto na borda dela e a chama. Vai depois de todos os tocos, para nenhum a tapar. */
export function fogoDaVela(c: ContextoDoMovel, cena: Cena, { x, y, r, gasta }: Vela, sem: number): void {
  if (gasta === true) return
  clarao(c, cena, [x, y], r * 1.6 + 1, r * 1.6 + 1, 0.16, sem)
  linguas(c, cena, [{ x, y, alta: 1.25 * r + 2.9, larga: 0.26 * r + 0.95, torta: (hash(1, sem, 925) - 0.5) * 0.8 }], sem + 1)
}

// ---------- a vela deitada ----------

interface VelaDeitada {
  /** O pé (quebrado ou inteiro), para onde ela aponta (rad), o comprimento e o raio (px). */
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly longa: number
  readonly r: number
  readonly cera?: Rgb
  /** Este pedaço não tem a ponta do pavio: quebrou dos dois lados. */
  readonly semPonta?: true
}

/** Uma vela tombada ou quebrada: o roliço de cera deitado, o pé partido e, na outra ponta, a cova e o pavio queimado. */
export function velaDeitada(c: ContextoDoMovel, cena: Cena, { x, y, ang, longa, r, cera = CERA, semPonta }: VelaDeitada, sem: number): void {
  const P = c.peca
  const L = cena.partes
  const material = liso(cera)
  const [dx, dy] = [Math.cos(ang), Math.sin(ang)]
  const [fx, fy] = [x + dx * longa, y + dy * longa]
  const corpo = barra(x, y, fx, fy, r * 2)
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const virada = -dy * lx + dx * ly
  cena.sombras.push(contato(corpo, 0.3), { forma: corpo, z: r * 1.6 })
  L.push(P(corpo, material, {
    tabua: 0,
    bisel: 0,
    contorno: 0.18,
    tom: 0.96,
    semente: sem,
    projeta: { dist: 1.3, forca: 0.36, suave: 0.9 },
    textura: (_u, _v, px, py, _p, s) => {
      const q = ((px - x) * -dy + (py - y) * dx) / r
      s[3] += q * virada * 0.26 - 0.1 * q * q + ruido(px * 0.4 + sem, py * 0.4) * 0.06
    },
  }))
  // O pé partido: a massa crua, mais escura, vista de esguelha.
  L.push(P(elipseGirada(x, y, r * 0.34, r * 0.94, ang), material, { tabua: 0, bisel: 0, contorno: 0.12, tom: 0.8, semente: sem + 1 }))
  if (semPonta === true) return
  L.push(P(elipseGirada(fx, fy, r * 0.42, r * 0.96, ang), material, { tabua: 0, bisel: 0, contorno: 0.1, tom: 1.02, semente: sem + 2 }))
  L.push(P(elipseGirada(fx + dx * 0.1, fy + dy * 0.1, r * 0.24, r * 0.56, ang), material, { tabua: 0, bisel: 0, contorno: 0, tom: 0.8, semente: sem + 3 }))
  fioDoPavio(c, cena, fx, fy, ang + 0.4 * (hash(2, sem, 924) - 0.5), r * 0.5 + 0.7, sem + 4)
}

// ---------- a poça ----------

/** A poça que emenda o pé das velas. `sobra` é quanto a cera passou do pé de cada uma; `pingos` leva a cera mais longe. */
export function pocaDeCera(velas: readonly Vela[], sobra: number, pingos: readonly Gota[], sem: number): Forma {
  const doPe = velas.map((v, i): Gota => [v.x + Math.cos(v.escorre) * v.r * 0.3, v.y + Math.sin(v.escorre) * v.r * 0.3, v.r + sobra * (0.6 + 0.8 * hash(i, sem, 923))])
  return emendadas([...doPe, ...pingos], 2.6, 0.6, sem)
}

/** A cera derramada: fina e rente, mais escura que as velas e um nada transparente, com a beira que esfriou primeiro. */
export function derramada(c: ContextoDoMovel, cena: Cena, forma: Forma, sem: number, cor: Rgb = CERA_DA_POCA): void {
  cena.sombras.push(contato(forma, 0.1))
  cena.partes.push(c.peca(forma, liso(cor), { tabua: 0, bisel: 0.5, contorno: 0.12, alfa: 0.9, semente: sem, textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.24 + sem, y * 0.24) * 0.14 } }))
}
