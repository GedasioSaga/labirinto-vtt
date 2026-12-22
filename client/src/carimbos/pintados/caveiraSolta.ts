/**
 * CAVEIRA SOLTA (22/12/2026, item 16): a caveira sozinha no chão, vista de cima, sem a mandíbula. No fim da trilha de ossos,
 * na boca da toca, no altar e no canto da cela. A de hoje (`cranio`) mostra o rosto de frente; estas caíram: de cocuruto, de
 * lado e tombada, com a cara para qualquer rumo.
 *
 * A 25% de zoom sobram um ponto claro e redondo e, numa ponta, o escuro das órbitas, de 6 a 8 px: por isso as órbitas são
 * grandes e escuras em toda vista, mesmo na de cocuruto, onde de verdade quase não apareceriam.
 *
 * A caveira é um volume só (`_ossoDoRastro.ts`): a abóbada, a cara, as maçãs e o arco da face se fundem, e a luz desce por
 * elas de uma vez. As suturas são quase nada: escuras, a caveira lia como ovo rachado. O que separa os oito desenhos é a
 * largura, o lado, a terra que pegou, a racha e o furo na abóbada.
 */
import { hash, limitar01, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type OpcoesDaPeca } from '../../texturas/meioTermo/moveis/motor'
import { girar, GRAU } from './_entulho'
import { calombo, fundir, juntar, OCO, OSSO, PISO_DO_OSSO, porVolume, pousar, type Risco, type Volume } from './_ossoDoRastro'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Um buraco da caveira: o centro e as meias medidas no desenho dela, e o giro. */
interface Buraco {
  readonly em: Ponto
  readonly rx: number
  readonly ry: number
  readonly giro?: number
  /** O quanto a beira é roída: a órbita é lisa, o furo na abóbada não. */
  readonly roido?: number
  /** De 0 a 1: a órbita é funda (1), a têmpora só escurece. */
  readonly fundo?: number
}

/** O desenho de uma caveira, em px, com a cara para +x e o meio dela em (0, 0). */
interface Desenho {
  readonly volume: Volume
  readonly buracos: readonly Buraco[]
  readonly riscos: readonly Risco[]
  /** Do meio à ponta mais longe (px). */
  readonly raio: number
}

const risco = (meia: number, fundo: number, ...pontos: Ponto[]): Risco => ({ meia, fundo, pontos })
/** A sutura, a racha e o vão entre dois dentes: a meia largura (px) e quanto escurecem. */
const sutura = (...pontos: Ponto[]): Risco => risco(0.27, 0.19, ...pontos)
const racha = (...pontos: Ponto[]): Risco => risco(0.32, 0.34, ...pontos)
const dente = (de: Ponto, ate: Ponto): Risco => risco(0.3, 0.4, de, ate)

/** Quanto cada parte tem tampo largo (`cheio` do calombo): a abóbada, a cara e a arcada dos dentes. */
const ABOBADA = 0.42
const CARA = 0.55
const ARCADA = 0.65

// ---------- as três vistas ----------

/**
 * De cocuruto: a abóbada com as duas suturas, os arcos da face saindo dos lados com a fossa escura por dentro e, na ponta, a
 * sobrancelha com a sombra das órbitas embaixo. São os arcos que dizem "caveira": sem eles, lia como ovo; com a cara estreita
 * demais, como amendoim.
 */
function deCocuruto(largo: number): Desenho {
  const cranio = fundir(calombo(-2.8, 0, 7.3, 7.3 * largo, 6.5, 0, ABOBADA), calombo(1.7, 0, 7.4, 5.9 * largo, 6.3, 0, ABOBADA), 2.4)
  const cara = juntar(1, calombo(7.6, 0, 3.2, 4.5 * largo, 3.1, 0, ARCADA), calombo(6.8, -2.6, 1.4, 2.6, 4.7), calombo(6.8, 2.6, 1.4, 2.6, 4.7), calombo(9.6, 0, 1.9, 0.95, 3.4), calombo(7.9, -4.5 * largo, 1.6, 1.4, 3.3), calombo(7.9, 4.5 * largo, 1.6, 1.4, 3.3))
  const arcos = fundir(calombo(5, -5.65 * largo, 4.4, 0.95, 2.9, 0.09), calombo(5, 5.65 * largo, 4.4, 0.95, 2.9, -0.09), 0.2)
  return {
    volume: fundir(fundir(cranio, cara, 1), arcos, 0.9),
    buracos: [
      { em: [8.9, -2.4], rx: 1.55, ry: 1.9 },
      { em: [8.9, 2.4], rx: 1.55, ry: 1.9 },
      { em: [4.7, -4.75 * largo], rx: 2.1, ry: 0.55, giro: 0.12, fundo: 0.6 },
      { em: [4.7, 4.75 * largo], rx: 2.1, ry: 0.55, giro: -0.12, fundo: 0.6 },
    ],
    riscos: [
      sutura([1.9, -5.6 * largo], [1.3, -3.6], [1.5, -2.3], [0.5, -1.1], [0.5, 0], [0.5, 1.1], [1.5, 2.3], [1.3, 3.6], [1.9, 5.6 * largo]),
      sutura([0.5, 0], [-1.2, 0.35], [-2.8, -0.3], [-4.6, 0.3], [-6.4, -0.25], [-8, 0]),
    ],
    raio: 12.2,
  }
}

/** De lado: o perfil, com uma órbita só, o arco da face, a orelha e os dentes de cima. Sem a mandíbula. */
function deLado(comprido: number): Desenho {
  const cranio = juntar(1.8, calombo(-1.4, -1.9, 9 * comprido, 7.4, 6.6, -0.1, ABOBADA), calombo(-5 * comprido, 0.2, 5.2, 5.4, 5.4, 0, ABOBADA), calombo(4.2, -2.2, 5, 5.5, 5.6, 0, ABOBADA))
  const cara = juntar(1.2, calombo(7, 3.4, 3.6, 4.6, 4, 0.12, CARA), calombo(7.2, 7.1, 3.7, 1.8, 3.2, 0.06, ARCADA), calombo(8.3, -0.6, 2.1, 1.2, 4.6), calombo(10, 2, 1.4, 1.2, 2.8))
  // O fundo atrás do arco da face: sem ele, o arco lia como um osso solto encostado na caveira.
  const base = calombo(1.8, 3.7, 6.6, 2.9, 2.6, 0, CARA)
  const arcoDaFace = calombo(2.7, 4.4, 5, 1.05, 4.1, -0.04)
  const atrasDaOrelha = calombo(-3, 5, 1.9, 2.4, 3.6)
  return {
    volume: juntar(1.1, fundir(fundir(cranio, base, 1.4), cara, 1.4), arcoDaFace, atrasDaOrelha),
    buracos: [
      { em: [7.1, 1.4], rx: 2.15, ry: 2.25 },
      { em: [10.3, 4.6], rx: 1.25, ry: 1.7, giro: 0.2 },
      { em: [2.4, 2.5], rx: 3.3, ry: 0.95, fundo: 0.45 },
      { em: [2.6, 5.9], rx: 3, ry: 0.7, fundo: 0.5 },
      { em: [-1.5, 4.5], rx: 0.6, ry: 0.65 },
    ],
    riscos: [
      ...[4.8, 6, 7.2, 8.4, 9.5].map((x) => dente([x, 7], [x + 0.1, 9.3])),
      sutura([2.4, -8.6], [2.9, -6.6], [2.3, -4.6], [3, -2.4], [2.8, -0.6]),
      sutura([-5.6, 3], [-4.4, 0], [-1.8, -1.3], [1, -0.4], [2.6, 1.2]),
    ],
    raio: 12.8,
  }
}

/** Tombada para trás e meio virada: as duas órbitas em perspectiva, a de lá mais estreita, o nariz e os dentes de cima. */
function tombada(virada: number): Desenho {
  const cranio = juntar(1.8, calombo(-4, -0.6, 7, 7.6, 6.6, 0, ABOBADA), calombo(-2.4, -3 * virada, 6.4, 6.2, 5.9, 0, ABOBADA))
  const cara = juntar(1.1, calombo(3.6, 1.2, 5.6, 5.6, 4.8, 0, CARA), calombo(8.5, 1.6, 3.1, 3.4, 3.7, 0, ARCADA), calombo(0.4, -1.9, 1.3, 2.9, 5.4), calombo(0.4, 4, 1.2, 2, 5))
  const macas = fundir(calombo(4.2, -4.5, 3, 1.7, 3.6, 0.3), calombo(4.2, 5.8, 2.4, 1.1, 3, -0.25), 0.3)
  return {
    volume: fundir(fundir(cranio, cara, 1.4), macas, 1.3),
    buracos: [
      { em: [2.9, -1.9], rx: 2.2, ry: 2.35, giro: 0.2 },
      { em: [2.8, 4], rx: 2.1, ry: 1.65, giro: -0.2 },
      { em: [6.6, 0.9], rx: 1.35, ry: 0.62, giro: 0.22 },
      { em: [6.6, 2.1], rx: 1.35, ry: 0.55, giro: -0.22 },
    ],
    riscos: [
      ...[-0.9, 0.3, 1.5, 2.7, 3.9].map((y) => dente([9.4, y], [11.6, y])),
      sutura([-10.6, 1.6], [-8.4, 2.2], [-6.8, 1.2], [-4.8, 2], [-3, 1.4]),
    ],
    raio: 12.4,
  }
}

// ---------- pôr no chão ----------

/** O claro da parede de lá do buraco: a luz entra e bate no lado oposto. */
const PAREDE_CLARA = 0.42
/** Para onde a sombra cai (a luz do motor, no chão). */
const SOMBRA_X = 0.79
const SOMBRA_Y = 0.61

interface Posta {
  readonly em: Ponto
  /** Para onde a cara olha, em graus. */
  readonly rumo: number
  readonly tamanho: number
  readonly espelhado: boolean
  readonly sujo: number
  readonly opcoes?: OpcoesDaPeca
}

function porCaveira(c: ContextoDoCarimbo, cena: Cena, d: Desenho, p: Posta, i: number): void {
  const rumo = c.giro + p.rumo * GRAU
  const { tamanho, espelhado } = p
  const [x0, y0] = girar(c.giro, p.em[0], p.em[1])
  const caveira = pousar(d.volume, [[0, 0]], d.raio, { x: x0, y: y0, rumo, tamanho, espelhado })
  const buracos = d.buracos.map((b) => {
    const [x, y] = caveira.naCena(b.em)
    const giro = rumo + (b.giro ?? 0) * (espelhado ? -1 : 1)
    return { x, y, co: Math.cos(giro), si: Math.sin(giro), rx: b.rx * tamanho, ry: b.ry * tamanho, roido: b.roido ?? 0.12, fundo: b.fundo ?? 1 }
  })
  const oco: Volume = (x, y) => {
    let k = 0
    for (const b of buracos) {
      const dx = x - b.x
      const dy = y - b.y
      const u = (dx * b.co + dy * b.si) / b.rx
      const v = (dy * b.co - dx * b.si) / b.ry
      const q = u * u + v * v
      if (q > 2) continue
      const dentro = limitar01((1.12 - q + ruido(x * 0.8 + i, y * 0.8) * 2 * b.roido) / 0.4)
      const naParede = limitar01((dx * SOMBRA_X + dy * SOMBRA_Y) / Math.max(b.rx, b.ry)) * limitar01(q * 1.2)
      k = Math.max(k, dentro * b.fundo * (1 - PAREDE_CLARA * naParede))
    }
    return k
  }
  const riscos = d.riscos.map((r) => ({ ...r, meia: r.meia * tamanho, pontos: r.pontos.map(caveira.naCena) }))
  porVolume(c, cena, caveira, OSSO, 0, { sujo: p.sujo, riscos, oco }, { semente: 1 + i * 5, ...p.opcoes })
}

// ---------- as versões ----------

/** O que separa uma caveira da outra: o furo na abóbada, a racha, ou nada. O furo redondo no meio lia como um terceiro olho. */
interface Estrago {
  readonly furo?: Buraco
  readonly racha?: Risco
}

const ESTRAGOS: readonly Estrago[] = [
  {},
  { racha: racha([-1.5, -6.4], [-2.4, -4.6], [-1.6, -3], [-3.2, -1.2]) },
  { furo: { em: [-4.6, -2.6], rx: 2.1, ry: 1.7, giro: 0.4, roido: 0.5 } },
  {},
  { racha: racha([-8.6, -2.2], [-6.6, -2.6], [-5.4, -1.4], [-3.4, -2.2], [-2.2, -1.2]) },
  { furo: { em: [-6.2, 3.6], rx: 2.9, ry: 1.05, giro: 0.75, roido: 0.7 } },
  { racha: racha([-3, 6.4], [-3.8, 4.6], [-2.8, 3.2], [-4.4, 1.6]) },
  {},
]

/** Uma vista com o tamanho, a largura e o estrago que o sorteio pede. */
function caveira(vista: (medida: number) => Desenho, semente: number, n: number): Desenho {
  const d = vista(0.94 + 0.12 * hash(semente, n, 911))
  const estrago = ESTRAGOS[(semente + n * 3) % ESTRAGOS.length]
  return {
    ...d,
    buracos: estrago.furo === undefined ? d.buracos : [...d.buracos, estrago.furo],
    riscos: estrago.racha === undefined ? d.riscos : [...d.riscos, estrago.racha],
  }
}

const TAMANHO = 0.94

function sozinha(id: string, nome: string, vista: (medida: number) => Desenho): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = PISO_DO_OSSO
    const s = (k: number): number => hash(c.semente, k, 911)
    porCaveira(c, cena, caveira(vista, c.semente, 0), { em: [0, 0], rumo: 40, tamanho: TAMANHO * (0.96 + 0.08 * s(2)), espelhado: c.semente % 2 === 1, sujo: 0.2 + 0.45 * s(3) }, 0)
  }
  return carimboPintado({ id, nome, casas: 0.5, altura: 0.1, sombra: 'deitada', montar })
}

/** Uma caveira das duas: a vista, o lugar, para onde olha, o tamanho e o lado. */
type NoPar = readonly [vista: (medida: number) => Desenho, em: Ponto, rumo: number, tamanho: number, espelhado: boolean]

const PARES: readonly (readonly [NoPar, NoPar])[] = [
  [[deLado, [-6.2, -3], 150, 0.84, false], [deCocuruto, [7, 4], 40, 0.88, false]],
  [[deCocuruto, [-7, 2.5], 200, 0.86, false], [tombada, [6.6, -2.5], 20, 0.84, true]],
  [[tombada, [-6, -4], 120, 0.88, false], [deLado, [7, 4.4], 10, 0.82, true]],
  [[deCocuruto, [-6, -4], 250, 0.84, false], [deCocuruto, [6.4, 4.2], 330, 0.9, false]],
  [[tombada, [-6.8, 3], 170, 0.86, true], [deCocuruto, [7, -3], 300, 0.82, false]],
  [[deLado, [-7, 1], 190, 0.86, true], [tombada, [7.4, 0], 60, 0.86, false]],
  [[deCocuruto, [-7, -1.6], 140, 0.9, false], [deLado, [6.6, 2.6], 340, 0.84, false]],
  [[tombada, [-6, 4.4], 210, 0.86, false], [tombada, [6.6, -4], 340, 0.84, true]],
]
/** A de cima encosta na de baixo e faz sombra nela. */
const POR_CIMA: OpcoesDaPeca = { projeta: { dist: 2.6, forca: 0.36, suave: 1.1 } }

function montarPar(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO_DO_OSSO
  PARES[c.semente % PARES.length].forEach(([vista, em, rumo, tamanho, espelhado], i) => {
    porCaveira(c, cena, caveira(vista, c.semente, i + 1), { em, rumo, tamanho, espelhado, sujo: i === 0 ? 0.6 : 0.3, opcoes: i === 1 ? POR_CIMA : undefined }, i)
  })
}

export const carimbo = sozinha('caveira-solta', 'Caveira de cocuruto', deCocuruto)
export const perfil = sozinha('caveira-solta-de-lado', 'Caveira de lado', deLado)
export const caida = sozinha('caveira-solta-tombada', 'Caveira tombada', tombada)
export const par = carimboPintado({ id: 'caveira-solta-duas', nome: 'Duas caveiras', casas: 0.75, altura: 0.1, sombra: 'deitada', montar: montarPar })

export const paleta: readonly Rgb[] = [...OSSO.tons, OSSO.mancha, OCO]
