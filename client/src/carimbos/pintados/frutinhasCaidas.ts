/**
 * FRUTINHAS CAÍDAS (22/12/2026, item 16, família "Horta e quintal"): as bolinhas que caíram do pé, vistas de cima. Vão perto de
 * árvore, moita, caixote e carrinho tombado, um grupo a cada três ou quatro casas. São sete carimbos: o par, o trio, a
 * fileira, o punhado que rolou e as cinco soltas, de frutinha roxa; mais os irmãos vermelhos (tomate e maçã) e os de cor de
 * seixo, em que cada giro traz um arranjo.
 *
 * COMO LÊ A 25% DE ZOOM: três ou quatro pontos escuros juntos, com uma folhinha verde: some antes da árvore, como deve.
 *
 * POR QUE É ASSIM: bolinha redonda com um brilho no meio é miçanga. A fruta tem um UMBIGO fora do centro (a coroa da frutinha,
 * a estrela verde do tomate, a cova com o cabo da maçã), cada uma virada para um lado, a beira escura só na sombra e o
 * brilho pequeno, alto e à esquerda. E ela cai aos grupos: uma grande, as outras encostadas nela, e a que rolou mais longe é
 * sempre a menor. Espalhadas a distâncias iguais, liam como confete.
 */
import { hash, limitar01, misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, elipseGirada, poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { girar } from './_entulho'
import { LUZ_X, LUZ_Y, porFolha, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

// ---------- as cores ----------

type Escada = readonly Rgb[]

const ROXA: Escada = [rgb('#33223f'), rgb('#462d59'), rgb('#5b4370'), rgb('#765c85'), rgb('#9583a6'), rgb('#c3b6cc')]
const VERMELHA: Escada = [rgb('#612823'), rgb('#86352f'), rgb('#a8443c'), rgb('#bd5a4a'), rgb('#cc745c'), rgb('#e6b39c')]
const SEIXO: Escada = [rgb('#5f4a3f'), rgb('#7d6152'), rgb('#9c725c'), rgb('#b08a74'), rgb('#c29e88'), rgb('#dcc6b2')]
/** A face da maçã que não viu o sol. */
const VERDOSA: Rgb = rgb('#c9ae62')
const FOLHINHA: Escada = [rgb('#3b5530'), rgb('#587c3a'), rgb('#769a50')]
const GALHINHO: Rgb = rgb('#6d5a3e')
/** O escuro levantado: frio na roxa, quente nas outras. */
const PISO_DA_ROXA: Rgb = rgb('#3c2c48')
const PISO_DA_VERMELHA: Rgb = rgb('#5a2c26')
const PISO_DO_SEIXO: Rgb = rgb('#54443a')

// ---------- uma fruta ----------

type Tipo = 'frutinha' | 'tomate' | 'maca' | 'seixo'

interface Fruta {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly tipo: Tipo
  /** Para que lado o umbigo está virado (rad) e quanto ele saiu do alto (0 = no meio, 1 = na beira). */
  readonly virada: number
  readonly saiu: number
  readonly sem: number
}

const DA_COR: Readonly<Record<Tipo, Escada>> = { frutinha: ROXA, tomate: VERMELHA, maca: VERMELHA, seixo: SEIXO }
/** O quanto cada uma é alta, em raios, para a sombra dela. */
const ALTA: Readonly<Record<Tipo, number>> = { frutinha: 1.1, tomate: 0.95, maca: 1.2, seixo: 0.6 }

/** O seixo é oval: a meia largura e a meia altura dele, em raios. */
const LARGO_DO_SEIXO = 1.08
const finoDoSeixo = (f: Fruta): number => 0.66 + 0.2 * hash(f.sem, 1, 821)

/** O contorno: quase redondo; o seixo é um ovo gasto, com um lado mais reto. */
function contornoDa(f: Fruta): Forma {
  if (f.tipo === 'seixo') {
    const oval = elipseGirada(f.x, f.y, f.r * LARGO_DO_SEIXO, f.r * finoDoSeixo(f), f.virada)
    return { b: oval.b, d: (x, y) => oval.d(x, y) + 0.2 * f.r * (ruido(x * 0.3 + f.sem, y * 0.3) + 0.25) }
  }
  const torta = f.tipo === 'frutinha' ? 0.06 : 0.1
  const { x: x0, y: y0, r, sem } = f
  return {
    b: [x0 - r * 1.06, y0 - r * 1.06, x0 + r * 1.06, y0 + r * 1.06],
    d: (x, y) => {
      const [dx, dy] = [x - x0, y - y0]
      const h = Math.sqrt(dx * dx + dy * dy) || 1e-6
      return h - r * (0.98 + torta * ruido((dx / h) * 1.4 + sem * 1.3, (dy / h) * 1.4 + sem))
    },
  }
}

/** A luz do motor na bola: de 0 (na sombra) a 1 (de frente para a luz). */
const LUZ = { x: -0.62, y: -0.48, z: 0.62 } as const

/** O seixo: chato em cima e com a queda toda na beira. Pintado como bola, lia como batata. */
function texDoSeixo(f: Fruta): Textura {
  const [ux, uy] = [Math.cos(f.virada), Math.sin(f.virada)]
  const fino = finoDoSeixo(f)
  // Uns são mais claros, e três em dez têm o veio, sempre perto de uma beira: no meio, ele lia como risco de feijão.
  const claro = 3.2 + 1.1 * (hash(f.sem, 4, 821) - 0.5)
  const veio = hash(f.sem, 2, 821) < 0.3 ? (hash(f.sem, 3, 821) < 0.5 ? -1 : 1) * (0.42 + 0.2 * hash(f.sem, 5, 821)) : null
  return (_u, _v, x, y, _p, s) => {
    const [dx, dy] = [(x - f.x) / f.r, (y - f.y) / f.r]
    const [u, v] = [(dx * ux + dy * uy) / LARGO_DO_SEIXO, (dy * ux - dx * uy) / fino]
    const h2 = Math.min(1, u * u + v * v)
    const cai = 1.7 * passoSuave(0.22, 1, h2)
    const [nx, ny] = [(u * ux - v * uy) * cai, (u * uy + v * ux) * cai]
    const luz = (nx * LUZ.x + ny * LUZ.y + LUZ.z) / Math.sqrt(1 + nx * nx + ny * ny) - LUZ.z
    const tom = claro + (luz > 0 ? 4.2 : 3.1) * luz + 0.9 * ruido(dx * 1.6 + f.sem, dy * 1.6)
    const noVeio = veio === null ? 0 : passoSuave(0.17, 0.07, Math.abs(v - veio - 0.36 * u - 0.4 * ruido(u * 1.4 + f.sem, 1.3)))
    const cor = tomDaEscada(SEIXO, tom + 0.9 * noVeio)
    for (let q = 0; q < 3; q += 1) s[q] = cor[q]
  }
}

function texDaFruta(f: Fruta): Textura {
  const escada = DA_COR[f.tipo]
  const [ux, uy] = [Math.cos(f.virada), Math.sin(f.virada)]
  return (_u, _v, x, y, _p, s) => {
    const [dx, dy] = [(x - f.x) / f.r, (y - f.y) / f.r]
    const h2 = Math.min(0.97, dx * dx + dy * dy)
    const k = 1 / Math.sqrt(1 - h2 * 0.9)
    const luz = (dx * k * LUZ.x + dy * k * LUZ.y + LUZ.z) / Math.sqrt(1 + h2 * k * k)
    let tom = 0.35 + 3.1 * Math.max(0, luz) + 0.8 * ruido(dx * 1.7 + f.sem, dy * 1.7)
    // A beira de longe da luz fecha no tom escuro da própria cor.
    tom -= 0.9 * passoSuave(0.62, 1, h2) * passoSuave(0.5, -0.4, dx * LUZ_X + dy * LUZ_Y)
    let cor = tomDaEscada(escada, tom)
    if (f.tipo === 'maca') {
      // O lado que ficou para a sombra da folha é amarelo, e o vermelho desce nele em riscos.
      const doSol = dx * ux + dy * uy + 0.7 * ruido(Math.atan2(dy, dx) * 3.1 + f.sem, 1.7)
      cor = misturar(cor, misturar(VERDOSA, escada[0], limitar01(0.55 - tom * 0.17)), 0.85 * passoSuave(0.05, -0.75, doSol))
    }
    if (f.tipo === 'frutinha') {
      // A névoa clara da casca, falhada.
      cor = misturar(cor, ROXA[4], 0.42 * passoSuave(0.02, 0.32, ruido(dx * 1.2 + f.sem * 3, dy * 1.2) + 0.16 * (dx * LUZ_X + dy * LUZ_Y)))
    }
    for (let q = 0; q < 3; q += 1) s[q] = cor[q]
  }
}

function porFruta(c: ContextoDoCarimbo, cena: Cena, f: Fruta): void {
  const { x, y, r, tipo, virada, sem } = f
  const forma = contornoDa(f)
  const escada = DA_COR[tipo]
  const L = cena.partes
  cena.sombras.push(contato(forma, 0.3), { forma, z: r * ALTA[tipo], forca: 0.28, suave: 0.7 })
  L.push(c.peca(forma, { classe: 'liso', rgb: escada[2] }, { bisel: 0, contorno: 0.16, projeta: { dist: r * 0.28, forca: 0.44, suave: 0.6 }, semente: sem, textura: tipo === 'seixo' ? texDoSeixo(f) : texDaFruta(f) }))
  if (tipo !== 'seixo') porUmbigo(c, cena, f)
  // O brilho: pequeno, alto e à esquerda, e comprido no sentido da casca.
  if (tipo === 'seixo') return
  const [bx, by] = [x + LUZ_X * r * 0.5, y + LUZ_Y * r * 0.5]
  const foge = Math.hypot(bx - (x + Math.cos(virada) * r * f.saiu), by - (y + Math.sin(virada) * r * f.saiu)) < r * 0.34
  if (foge) return
  L.push(c.peca(elipseGirada(bx, by, r * 0.22, r * 0.11, Math.atan2(LUZ_X, -LUZ_Y)), { classe: 'liso', rgb: escada[5] }, { bisel: 0, contorno: 0, suave: 0.4, alfa: tipo === 'frutinha' ? 0.6 : 0.78, semente: sem }))
}

/** O umbigo: a coroa da frutinha, a estrela do tomate ou a cova da maçã com o cabo. */
function porUmbigo(c: ContextoDoCarimbo, cena: Cena, f: Fruta): void {
  const { r, tipo, virada, saiu, sem } = f
  const [ux, uy] = [Math.cos(virada), Math.sin(virada)]
  const [mx, my] = [f.x + ux * r * saiu, f.y + uy * r * saiu]
  // Visto de lado, ele achata no rumo em que saiu.
  const achata = Math.sqrt(Math.max(0.16, 1 - saiu * saiu))
  const em = (a: number, h: number): Ponto => {
    const [u, v] = [Math.cos(a) * h * achata, Math.sin(a) * h]
    return [mx + u * ux - v * uy, my + u * uy + v * ux]
  }
  const estrela = (pontas: number, fora: number, dentro: number, giro: number): Ponto[] =>
    Array.from({ length: pontas * 2 }, (_, i) => em(giro + (i / (pontas * 2)) * VOLTA, r * (i % 2 === 0 ? fora * (0.84 + 0.32 * hash(i, sem, 822)) : dentro)))
  const giro = hash(2, sem, 823) * VOLTA
  const L = cena.partes
  if (tipo === 'frutinha') {
    // Uma estrela escura só: rodela clara com furo no meio lia como olho e como bola de boliche.
    L.push(c.peca(poligono(estrela(5, 0.46, 0.2, giro)), { classe: 'liso', rgb: ROXA[0] }, { bisel: 0, contorno: 0, suave: 0.3, alfa: 0.82, semente: sem }))
    return
  }
  if (tipo === 'maca') {
    L.push(c.peca(elipseGirada(mx, my, r * 0.34 * achata, r * 0.34, virada), { classe: 'liso', rgb: VERMELHA[0] }, { bisel: 0, contorno: 0, suave: r * 0.34, alfa: 0.8, semente: sem }))
  } else {
    L.push(c.peca(poligono(estrela(5, 0.74, 0.17, giro)), { classe: 'liso', rgb: FOLHINHA[1] }, { bisel: 0.5, contorno: 0.1, projeta: { dist: 0.4, forca: 0.36, suave: 0.4 }, semente: sem }))
  }
  // O cabo sai de pé e cai para o lado.
  const cai = giro + 0.8
  const longe = r * (tipo === 'maca' ? 0.66 : 0.42)
  const noCabo = (a: number, h: number): Ponto => [mx + Math.cos(a) * h, my + Math.sin(a) * h]
  const cabo = cadeia([[mx, my], noCabo(cai, longe * 0.55), noCabo(cai + 0.4, longe)], Math.max(0.42, r * 0.1))
  L.push(c.peca(cabo, { classe: 'liso', rgb: GALHINHO }, { bisel: 0, contorno: 0, projeta: { dist: 0.5, forca: 0.4, suave: 0.4 }, semente: sem }))
}

// ---------- o que cai junto ----------

/** Uma folhinha solta, no rumo `rumo`. */
function porFolhinha(c: ContextoDoCarimbo, cena: Cena, [x, y]: Ponto, rumo: number, comprida: number, sem: number): void {
  const folha = { x, y, rumo, comprimento: comprida, largura: comprida * 0.46, curva: (hash(sem, 1, 824) - 0.5) * 0.4, bojo: 0.3, cheia: 0.1 }
  const [mx, my] = [x + Math.cos(rumo) * comprida * 0.5, y + Math.sin(rumo) * comprida * 0.5]
  cena.sombras.push({ forma: elipseGirada(mx, my, comprida * 0.46, comprida * 0.2, rumo), z: 1.4, forca: 0.24, suave: 0.7 })
  porFolha(c, cena, folha, tomDaEscada(FOLHINHA, 0.7 + hash(sem, 2, 824)), { bisel: 0, contorno: 0.12, dobra: 0.16, nervura: 0.1, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 }, semente: sem })
}

/** A que estourou no chão: a mancha do sumo, comprida para onde ela rolou. */
function porMancha(c: ContextoDoCarimbo, cena: Cena, [x, y]: Ponto, r: number, rumo: number, cor: Rgb, sem: number): void {
  const oval = elipseGirada(x + Math.cos(rumo) * r * 0.5, y + Math.sin(rumo) * r * 0.5, r * 1.75, r * 1.25, rumo)
  const forma: Forma = { b: [oval.b[0] - 1, oval.b[1] - 1, oval.b[2] + 1, oval.b[3] + 1], d: (px, py) => oval.d(px, py) + 1.5 * ruido(px * 0.45 + sem, py * 0.45) + 0.4 }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, suave: 0.9, alfa: 0.4, semente: sem }))
}

// ---------- os arranjos ----------

/** Uma fruta no arranjo, com o carimbo de pé: o lugar e o raio (px). */
type Lugar = readonly [x: number, y: number, r: number]
type Arranjo = (sorte: (i: number, k: number) => number) => readonly Lugar[]

/** Encosta uma fruta de raio `r` em outra, no rumo `a`; `folga` = o vão entre as duas (px). */
const encostada = ([x, y, r0]: Lugar, r: number, a: number, folga = -0.25): Lugar => [x + Math.cos(a) * (r0 + r + folga), y + Math.sin(a) * (r0 + r + folga), r]

const doPar: Arranjo = (s) => {
  const grande: Lugar = [-2.2 - 0.6 * s(0, 1), 0.8 * (s(0, 2) - 0.5), 3.9 + 0.5 * s(0, 3)]
  return [encostada(grande, 2.9 + 0.7 * s(1, 1), -0.7 + 1.4 * s(1, 2), 0.1 - 0.5 * s(1, 3)), grande]
}

const doTrio: Arranjo = (s) => {
  const grande: Lugar = [-2.2, -0.9 + 0.8 * s(0, 1), 4 + 0.4 * s(0, 2)]
  const segunda = encostada(grande, 3.2 + 0.6 * s(1, 1), -0.25 + 0.5 * s(1, 2))
  // A terceira cai no vão das duas, ou um nada fora dele.
  return [encostada(grande, 2.6 + 0.6 * s(2, 1), 1.05 + 0.35 * s(2, 2), 0.2 + 1.3 * s(2, 3)), segunda, grande]
}

const daFileira: Arranjo = (s) => {
  let ultima: Lugar = [-11.4, 1.6 * (s(0, 1) - 0.5), 4]
  const todas = [ultima]
  let rumo = 0.3 * (s(0, 2) - 0.5)
  for (let i = 1; i < 4; i += 1) {
    rumo += 0.95 * (s(i, 2) - 0.5)
    // Duas encostam; as outras rolaram um pouco mais.
    ultima = encostada(ultima, 4.1 - 0.42 * i + 0.4 * (s(i, 1) - 0.5), rumo, i === 1 + Math.floor(s(0, 3) * 2) ? -0.2 : 0.5 + 1.4 * s(i, 3))
    todas.push(ultima)
  }
  return todas.reverse()
}

const doPunhado: Arranjo = (s) => {
  const mae: Lugar = [-7.4, 0.6, 4.4]
  const ninho = [mae, encostada(mae, 3.9, -0.95 + 0.3 * s(1, 1)), encostada(mae, 3.6, 0.85 + 0.3 * s(2, 1)), encostada(mae, 3.3, 2.6 + 0.5 * s(3, 1), 0.3), encostada(mae, 3.1, -2.4 + 0.4 * s(4, 1), 0.2)]
  // As três que rolaram: cada vez mais longe e menores.
  const fora = [5.4, 9.4, 13.3].map((x, i): Lugar => [x + 1.4 * (s(5 + i, 1) - 0.5), (s(5 + i, 2) - 0.5) * (9 - i * 2) + (i % 2 === 0 ? 2 : -2.4), 3.5 - 0.45 * i])
  return [...fora, ...ninho.reverse()]
}

const dasSoltas: Arranjo = (s) => {
  const primeira: Lugar = [-13.5 + 3 * s(0, 1), -7.5 + 4 * s(0, 2), 4.2]
  return [
    primeira,
    encostada(primeira, 3.2, 0.4 + 1.2 * s(1, 1), 1.2 + 2.4 * s(1, 2)),
    [9.5 + 5 * s(2, 1), -12 + 6 * s(2, 2), 3.7],
    [3 + 4 * s(3, 1), 4.5 + 4 * s(3, 2), 4],
    [-11 + 6 * s(4, 1), 13.5 + 3 * s(4, 2), 3],
  ]
}

/** Dos lugares para a cena: quem é cada fruta, a folhinha e a que estourou. */
function montar(c: ContextoDoCarimbo, cena: Cena, arranjo: Arranjo, tipoDa: (i: number, sorte: number) => Tipo, salto: number): void {
  const semente = salto + c.semente * 67
  const sorte = (i: number, k: number): number => hash(i, k, semente)
  const lugares = arranjo(sorte).map(([x, y, r]): Lugar => [...girar(c.giro, x, y), r])
  const frutas = lugares.map(([x, y, r], i): Fruta => {
    const tipo = tipoDa(i, sorte(i, 11))
    // A frutinha é menor que o tomate; o seixo, mais largo que alto.
    const k = tipo === 'frutinha' ? 0.93 : tipo === 'seixo' ? 1.02 : 1
    return { x, y, r: r * k, tipo, virada: sorte(i, 12) * VOLTA, saiu: 0.12 + 0.66 * sorte(i, 13), sem: 1 + ((semente + i * 13) % 251) }
  })
  const [primeira] = frutas
  const escada = DA_COR[primeira.tipo]
  cena.corDoPiso = primeira.tipo === 'frutinha' ? PISO_DA_ROXA : primeira.tipo === 'seixo' ? PISO_DO_SEIXO : PISO_DA_VERMELHA
  if (primeira.tipo !== 'seixo') {
    if (frutas.length > 3 && c.semente % 2 === 1) {
      const estourada = frutas[2]
      porMancha(c, cena, [estourada.x, estourada.y], estourada.r, c.giro + 0.4, escada[1], 7)
    }
    // A folhinha nasce debaixo da maior e aponta para fora do grupo.
    const maior = frutas.reduce((a, b) => (b.r > a.r ? b : a))
    const [mx, my] = [frutas.reduce((s, f) => s + f.x, 0) / frutas.length, frutas.reduce((s, f) => s + f.y, 0) / frutas.length]
    const fora = Math.atan2(maior.y - my, maior.x - mx) + 1.5 * (sorte(9, 1) - 0.5)
    const comprida = 5 + 1.8 * sorte(9, 2)
    if (c.semente % 4 !== 2) porFolhinha(c, cena, [maior.x + Math.cos(fora) * maior.r * 0.55, maior.y + Math.sin(fora) * maior.r * 0.55], fora, comprida, 3)
    if (frutas.length > 4 && c.semente % 3 === 0) porFolhinha(c, cena, [mx + 3, my - 1], fora + 2.4, comprida * 0.8, 5)
  }
  for (const f of frutas) porFruta(c, cena, f)
}

const roxa = (): Tipo => 'frutinha'
const seixo = (): Tipo => 'seixo'
/** Tomate e maçã misturados, sempre com os dois quando são mais de três. */
const vermelha = (i: number, sorte: number): Tipo => (i % 3 === 0 ? 'maca' : i % 3 === 1 ? 'tomate' : sorte < 0.5 ? 'maca' : 'tomate')
/** As irmãs de outra cor trazem um arranjo em cada giro. */
const DAS_IRMAS: readonly Arranjo[] = [doPunhado, doTrio, daFileira, doPunhado, doPar, daFileira, doTrio, doPunhado]

function deFrutas(id: string, nome: string, casas: number, arranjo: Arranjo, salto: number): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, arranjo, roxa, salto) })
}

function irma(id: string, nome: string, tipoDa: (i: number, sorte: number) => Tipo, salto: number): CarimboPintado {
  return carimboPintado({ id, nome, casas: 0.7, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, DAS_IRMAS[c.semente % DAS_IRMAS.length], tipoDa, salto) })
}

export const carimbo = deFrutas('frutinhas-caidas', 'Frutinhas caídas', 0.45, doPar, 311)
export const trio = deFrutas('frutinhas-caidas-trio', 'Três frutinhas caídas', 0.45, doTrio, 331)
export const fileira = deFrutas('frutinhas-caidas-fileira', 'Frutinhas em fileira', 0.7, daFileira, 353)
export const punhado = deFrutas('frutinhas-caidas-punhado', 'Punhado de frutinhas rolando', 0.7, doPunhado, 379)
export const soltas = deFrutas('frutinhas-caidas-soltas', 'Frutinhas soltas', 1, dasSoltas, 401)
export const vermelhas = irma('frutinhas-caidas-vermelhas', 'Tomates e maçãs caídos', vermelha, 431)
export const seixos = irma('frutinhas-caidas-seixo', 'Seixos soltos', seixo, 457)

export const paleta: readonly Rgb[] = [...ROXA, ...VERMELHA, ...SEIXO, ...FOLHINHA, VERDOSA, GALHINHO]
