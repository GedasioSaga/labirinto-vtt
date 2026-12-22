/**
 * VAGONETE TOMBADO visto de cima (22/12/2026, família "Mina" do item 16 do goal): a caçamba de chapa de ferro que saltou
 * do trilho e caiu de lado. Conta acidente ou pressa: vai atravessada na galeria, no pé da rampa, na boca da mina.
 *
 * De cima, um vagonete deitado mostra três faixas: a BOCA escura, virada para um lado, com o beiço de ferro; a LATERAL de
 * chapa, que ficou para o alto, com os cinco frisos e a ferrugem nas quinas; e, do outro lado, o que devia estar embaixo,
 * a longarina de madeira com as RODINHAS para o ar. As três só combinam entre si se saírem da mesma queda. Por isso ele é
 * medido em pé (caçamba em funil, rodas, longarina) e só depois tombado pela conta (`visto`), com um nada de perspectiva;
 * cada plano ganha o tom que a luz dá à inclinação dele, e a luz fica no lugar em qualquer giro.
 *
 * A 25% de zoom sobra uma chapa cinza listrada com uma boca preta e duas bolinhas atrás: "um carrinho virado".
 *
 * Materiais: `ferragens` (a chapa, os frisos, o beiço e as rodas) e `madeira` (a longarina), os do carrinho de mina. A
 * ferrugem, a pedra e o ouro são fixos. As outras versões estão em `versoes/vagoneteTombadoVersoes.ts`.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { capsula, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Peca, type Textura } from './motor'
import { levada, mancha } from './apoioDosCaixotes'
import { claridade, luzNaCoisa, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { coisaEm, cravo, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'
import type { Ponto3 } from './apoioDosMoveisGastos'
import { pintarPedacoDeMinerio, type Minerio } from './pilhaDeMinerio'
import { OURO } from './tesouroDeOuro'

/** A medida de partida (px do protótipo): 1,5 x 1,1 casa. */
export const PEGADA_DO_VAGONETE: Ponto = [84, 61.6]

// ---------- o vagonete em pé (px) ----------

/** O fundo e a boca da caçamba: o meio comprimento, a meia largura e a altura. Mais larga na boca, em funil. */
const FUNDO = { a: 22, b: 10, z: 17 } as const
const BOCA = { a: 29, b: 20, z: 38 } as const
/** As rodas: onde ficam, a altura do eixo e o raio; a aba passa do raio. */
const RODA = { x: 13.6, y: 10.4, z: 6.4, r: 6.2, aba: 7.1 } as const
/** A longarina de madeira que corre embaixo do fundo. */
const LONGARINA = { a: 24.5, y: 6.4, z0: 10.6, z1: 15.6 } as const
/** Onde ficam os cinco frisos, em fração do meio comprimento. */
const FRISOS = [-0.84, -0.42, 0, 0.42, 0.84] as const

// ---------- a queda ----------

/** Quanto ele tombou (72 graus): é nesta inclinação que o beiço da boca e as rodas de baixo encostam no chão juntos. */
const TOMBO = 1.257
const [CT, ST] = [Math.cos(TOMBO), Math.sin(TOMBO)]
/** Onde fica o chão e o meio do desenho, na medida do vagonete tombado (px). */
const CHAO = 10.8
const MEIO = 19.6
/** A altura do olho: de longe, para o beiço de cima não inchar. */
const OLHO = 420

const virado = ([x, y, z]: Ponto3): Ponto3 => [x, y * CT + z * ST, z * CT - y * ST]

/** A altura do ponto acima do chão, depois da queda. */
const altura = (p: Ponto3): number => virado(p)[2] + CHAO

/** Onde o ponto do vagonete em pé aparece na imagem, depois da queda: a boca para +y, as rodas para -y. */
function visto(x: number, y: number, z: number): Ponto {
  const [vx, vy, vz] = virado([x, y, z])
  const k = OLHO / (OLHO - vz - CHAO)
  return [vx * k, (vy - MEIO) * k]
}

/** O tom da face de costas para a luz: escura, mas ainda com os frisos à vista. */
const TOM_DA_PENUMBRA = 0.84

/** O tom que a luz dá a um plano de normal `n` (do vagonete em pé). */
function tomDoPlano(n: Ponto3, luz: Ponto): number {
  const [nx, ny, nz] = virado(n)
  const l = Math.hypot(nx, ny, nz) || 1
  return Math.min(1.14, Math.max(TOM_DA_PENUMBRA, 1 + 0.9 * ((nx * luz[0] + ny * luz[1] + nz * 0.62) / l - 0.62)))
}

// ---------- as cores ----------

/** O escuro levantado: o cinza quente do ferro na sombra. */
export const ESCURO_DA_CHAPA: Rgb = [0x44, 0x40, 0x3e]
const FERRUGEM: Rgb = [0x84, 0x55, 0x3e]
const FERRUGEM_CLARA: Rgb = [0x9c, 0x70, 0x52]
/** O pardo da chapa por dentro, de anos de pó de pedra: com o cinza frio da de fora, a boca escura saía azulada. */
const ENCARDIDO: Rgb = [0x66, 0x5a, 0x50]
/** A pedra da carga: a do carrinho de mina, um tom acima, para as faces se lerem fora da caçamba. */
const PEDRA_DA_CARGA: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: [0x84, 0x7a, 0x6e] }

/** O canal mais forte que o metal da caçamba pode ter: daqui, a cinta e o rebite, os mais claros, chegam ao fim da régua. */
const METAL_MAIS_CLARO = 128

/** O metal da caçamba. O latão, o inox e o cobre entram um degrau abaixo: no tom cheio, a cinta e os frisos estouravam em branco. */
function metalDaCacamba(c: ContextoDoMovel): MaterialDaPeca {
  const metal = c.m.ferragens
  const forte = Math.max(...metal.rgb)
  return forte <= METAL_MAIS_CLARO ? metal : { ...metal, rgb: misturar([0, 0, 0], metal.rgb, METAL_MAIS_CLARO / forte) }
}

// ---------- a chapa ----------

interface Mancha {
  readonly x: number
  readonly y: number
  readonly r: number
}

/** A ferrugem no ponto (0 a 1): cheia na quina, some aos poucos, com a beira roída. */
function ferrugemEm(px: number, py: number, manchas: readonly Mancha[], sem: number): number {
  let k = 0
  for (const m of manchas) {
    const d = Math.hypot(px - m.x, (py - m.y) * 1.15) / m.r
    if (d < 1.4) k = Math.max(k, 1 - d)
  }
  if (k <= 0) return 0
  return Math.max(0, Math.min(1, (k + ruido(px * 0.24 + sem, py * 0.24) * 0.8 + ruido(px * 0.9, py * 0.9 + sem) * 0.5) * 1.7))
}

/** A cara da chapa: as ondas largas de quem já bateu (na força `onda`), o grão e a ferrugem das quinas. */
function caraDaChapa(coisa: Coisa, sem: number, manchas: readonly Mancha[], luzPropria?: (px: number, py: number) => number, onda = 0.42): Textura {
  const { luz, pintada } = coisa
  return pintada((px, py, s) => {
    s[3] += ruido(px * 0.2 + sem, py * 0.2) * 0.24 * onda + ruido(px * 0.95, py * 0.95 + sem) * 0.06
    s[3] += claridade(luz, ruido(px * 0.1 + sem * 3, py * 0.12) * onda, ruido(px * 0.1, py * 0.12 + sem * 5) * onda)
    if (luzPropria !== undefined) s[3] += luzPropria(px, py)
    const f = ferrugemEm(px, py, manchas, sem)
    if (f <= 0) return
    tingir(s, FERRUGEM, 0.72 * f)
    tingir(s, FERRUGEM_CLARA, 0.4 * f * Math.max(0, Math.min(1, ruido(px * 0.6 + sem, py * 0.6) * 3)))
    s[3] += ruido(px * 1.4, py * 1.4 + sem) * 0.14 * f
  })
}

const LISA = { tabua: 0, metal: 0.03 } as const
/** A lateral é a cor clara da peça: é o degrau dela para a boca escura que diz "caçamba" a 1x. */
const CHAPA_LIMPA = 1.1

// ---------- as rodas ----------

/** Os raios da roda de ferro fundido. */
const RAIOS = 6

/** Os vãos entre os raios, vistos de frente: cunhas escuras em volta do cubo, dentro do aro. */
function vaos(px: number, py: number, r: number, gira: number, escala: number): number {
  const longe = Math.hypot(px, py) / r
  if (longe < 0.36 || longe > 0.74) return 0
  const passo = (Math.PI * 2) / RAIOS
  const a = Math.atan2(py, px) - gira
  const doRaio = Math.abs(a - Math.round(a / passo) * passo) * longe * r
  const radial = Math.min(longe - 0.36, 0.74 - longe) * r
  return Math.max(0, Math.min(1, Math.min(doRaio - 0.62, radial) * escala + 0.5))
}

interface RodaVista {
  /** O meio da face de fora e o da aba, na imagem, e quanto a perspectiva a aumenta. */
  readonly face: Ponto
  readonly aba: Ponto
  readonly k: number
  /** O achatado de quem a vê inclinada: 1 = deitada no chão. */
  readonly achata: number
  readonly gira: number
}

/** A roda de ferro fundido: a aba que segura no trilho, o aro claro de tanto rodar, os raios e o cubo. */
function roda(coisa: Coisa, ferro: MaterialDaPeca, q: RodaVista, sem: number, tom = 1): void {
  const { por, luz, pintada } = coisa
  const [x, y] = q.face
  const [r, ry] = [RODA.r * q.k, RODA.r * q.k * q.achata]
  por(elipse(q.aba[0], q.aba[1], RODA.aba * q.k, RODA.aba * q.k * q.achata), ferro, { ...LISA, bisel: 0.7, contorno: 0.16, tom: 1.24 * tom, semente: sem, projeta: { dist: 2.2, forca: 0.4, suave: 1 } })
  por(elipse(x, y, r, ry), ferro, {
    ...LISA,
    bisel: 0.5,
    contorno: 0.24,
    tom: 1.24 * tom,
    semente: sem + 1,
    projeta: { dist: 0.8, forca: 0.34, suave: 0.5 },
    textura: pintada((px, py, s, escala) => {
      const [dx, dy] = [px - x, (py - y) / q.achata]
      const longe = Math.hypot(dx, dy)
      s[3] += ruido(px * 0.4 + sem, py * 0.4) * 0.12
      // O aro é o que roda no trilho, claro; do aro para dentro a roda afunda.
      if (longe < r * 0.78) s[3] += claridade(luz, (0.55 * dx) / (longe + 1), (0.55 * dy) / (longe + 1)) - 0.16
      const vao = vaos(dx, dy, r, q.gira, escala)
      tingir(s, ESCURO_DA_CHAPA, 0.8 * vao)
      tingir(s, FERRUGEM, 0.34 * Math.max(0, Math.min(1, ruido(px * 0.3 + sem, py * 0.3 + sem) * 4 - 0.4)) * (1 - vao))
    }),
  })
  por(elipse(x, y, r * 0.33, ry * 0.33), ferro, { ...LISA, bisel: 0.9, contorno: 0.2, tom: 1.16 * tom, semente: sem + 2, projeta: { dist: 0.6, forca: 0.34, suave: 0.5 } })
  por(elipse(x, y, r * 0.14, ry * 0.14), ferro, { ...LISA, bisel: 0.3, contorno: 0.24, tom: 0.74 * tom, semente: sem + 3 })
}

/** A roda que saiu do eixo, deitada no chão. */
export function rodaSolta(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const coisa = coisaEm(c, cena, posto)
  coisa.sombra(elipse(0, 0, RODA.aba, RODA.aba), 4)
  roda(coisa, metalDaCacamba(c), { face: [0, 0], aba: [0, 0], k: 1, achata: 1, gira: 0.5 }, sem)
}

// ---------- o vagonete ----------

interface Vagonete {
  readonly posto: Posto
  readonly sem: number
  /** A roda de cima que falta: a da esquerda (-1) ou a da direita (1). */
  readonly semARoda?: -1 | 1
  /** O que está dentro da boca, pintado antes do beiço de baixo. */
  readonly naBoca?: () => void
}

/** Leva um ponto da imagem do vagonete (a boca para +y) ao lugar dele no móvel. */
function noVagonete({ x, y, ang, k = 1 }: Posto, px: number, py: number): Ponto {
  const [co, si] = [Math.cos(ang) * k, Math.sin(ang) * k]
  return [x + px * co - py * si, y + px * si + py * co]
}

function sombras(cena: Cena, posto: Posto, semARoda: -1 | 1 | undefined): void {
  const k = posto.k ?? 1
  const noChao = (f: Forma): Forma => levada({ b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }, posto)
  // A parede de baixo e o beiço dela, no chão; a caçamba inteira até a altura do beiço de cima.
  const deitada = poligono([visto(-FUNDO.a, FUNDO.b, FUNDO.z), visto(FUNDO.a, FUNDO.b, FUNDO.z), visto(BOCA.a, BOCA.b, BOCA.z), visto(-BOCA.a, BOCA.b, BOCA.z)])
  const inteira = poligono([visto(-FUNDO.a, -FUNDO.b, FUNDO.z), visto(FUNDO.a, -FUNDO.b, FUNDO.z), visto(BOCA.a, -BOCA.b, BOCA.z), visto(BOCA.a, BOCA.b, BOCA.z), visto(-BOCA.a, BOCA.b, BOCA.z), visto(-BOCA.a, -BOCA.b, BOCA.z)])
  cena.sombras.push(contato(noChao(deitada), 0.36), { forma: noChao(inteira), z: altura([0, -BOCA.b, BOCA.z]) * k * 0.8, forca: 0.3 })
  // O que ficou no ar atrás: a longarina e as rodas de cima. As de baixo encostam no chão.
  const pau = poligono([visto(-LONGARINA.a, -LONGARINA.y, LONGARINA.z0), visto(LONGARINA.a, -LONGARINA.y, LONGARINA.z0), visto(LONGARINA.a, -LONGARINA.y, FUNDO.z), visto(-LONGARINA.a, -LONGARINA.y, FUNDO.z)])
  cena.sombras.push({ forma: noChao(pau), z: altura([0, -LONGARINA.y, LONGARINA.z0]) * k, forca: 0.26, solta: true, suave: 2 })
  for (const l of [-1, 1] as const) {
    const [bx, by] = visto(l * RODA.x, RODA.y, RODA.z)
    cena.sombras.push(contato(noChao(elipse(bx, by, RODA.aba, RODA.aba * ST)), 0.34))
    if (semARoda === l) continue
    const [x, y] = visto(l * RODA.x, -RODA.y, RODA.z)
    cena.sombras.push({ forma: noChao(elipse(x, y, RODA.aba, RODA.aba * ST)), z: altura([0, -RODA.y, RODA.z]) * k, forca: 0.28, solta: true, suave: 2 })
  }
}

/** A caçamba por dentro: a parede de baixo, que apanha luz perto do beiço, e as duas cabeceiras. */
function pintarBoca(coisa: Coisa, limpa: MaterialDaPeca, sem: number): void {
  const { por, luz } = coisa
  const chapa: MaterialDaPeca = { ...limpa, rgb: misturar(limpa.rgb, ENCARDIDO, 0.6) }
  const [deCima, deBaixo] = [visto(0, -BOCA.b, BOCA.z)[1], visto(0, BOCA.b, BOCA.z)[1]]
  /** Da sombra da lateral de cima até o beiço que está no chão, onde a luz entra. */
  const entraLuz = (_px: number, py: number): number => -0.42 * (1 - Math.max(0, Math.min(1, (py - deCima) / (deBaixo - deCima))))
  const parede = (pontos: readonly Ponto[], n: Ponto3, tom: number, i: number): void => {
    por(poligono(pontos), chapa, { ...LISA, bisel: 0, contorno: 0, tom: tom * tomDoPlano(n, luz), semente: sem + i, textura: caraDaChapa(coisa, sem + i, [{ x: -26, y: 22, r: 6 }, { x: 26, y: 15, r: 4.5 }], entraLuz, 0.16) })
  }
  // Um fundo escuro por baixo das paredes: sem ele, o chão claro aparecia na emenda delas.
  por(poligono([visto(-BOCA.a, -BOCA.b, BOCA.z), visto(BOCA.a, -BOCA.b, BOCA.z), visto(BOCA.a, BOCA.b, BOCA.z), visto(-BOCA.a, BOCA.b, BOCA.z)]), chapa, { ...LISA, bisel: 0, contorno: 0, tom: 0.5, semente: sem })
  const subida = BOCA.z - FUNDO.z
  const [abreA, abreB] = [BOCA.a - FUNDO.a, BOCA.b - FUNDO.b]
  parede([visto(-FUNDO.a, FUNDO.b, FUNDO.z), visto(FUNDO.a, FUNDO.b, FUNDO.z), visto(BOCA.a, BOCA.b, BOCA.z), visto(-BOCA.a, BOCA.b, BOCA.z)], [0, -subida, abreB], 0.84, 1)
  for (const l of [-1, 1] as const) {
    parede([visto(l * FUNDO.a, -FUNDO.b, FUNDO.z), visto(l * FUNDO.a, FUNDO.b, FUNDO.z), visto(l * BOCA.a, BOCA.b, BOCA.z), visto(l * BOCA.a, -BOCA.b, BOCA.z)], [-l * subida, 0, abreA], l > 0 ? 0.92 : 0.72, 3 + l)
  }
}

/** O que fica embaixo do vagonete em pé: a longarina, a mesa do eixo, os engates e as rodas. */
function pintarRodado(coisa: Coisa, ferragens: MaterialDaPeca, madeira: MaterialDaPeca, q: Vagonete): void {
  const { por, luz } = coisa
  const { a, y, z0, z1 } = LONGARINA
  const deLado = tomDoPlano([0, -1, 0], luz)
  for (const l of [-1, 1] as const) {
    // O engate: a haste e a argola que prendiam o vagonete no de trás.
    const [x0, y0] = visto(l * (a - 2), 0, 13)
    const [x1, y1] = visto(l * (a + 3.4), 0, 13)
    por(capsula(x0, y0, x1, y1, 1.15), ferragens, { ...LISA, bisel: 0.9, contorno: 0.24, tom: 0.92, semente: q.sem + 20 + l })
    const [x2, y2] = visto(l * (a + 5.4), 0, 13)
    por({ b: [x2 - 2.6, y2 - 2.3, x2 + 2.6, y2 + 2.3], d: (px, py) => Math.abs(Math.hypot(px - x2, (py - y2) * 1.15) - 1.75) - 0.62 }, ferragens, { ...LISA, bisel: 0.5, contorno: 0.24, tom: 1, semente: q.sem + 22 + l })
  }
  if (q.semARoda !== undefined) {
    const naAba = visto(q.semARoda * RODA.x, RODA.y - 2.2, RODA.z)
    roda(coisa, ferragens, { face: visto(q.semARoda * RODA.x, RODA.y, RODA.z), aba: naAba, k: 1, achata: ST, gira: 0.4 }, q.sem + 50, 0.86)
  }
  const pau = poligono([visto(-a, -y, z0), visto(a, -y, z0), visto(a, -y, z1), visto(-a, -y, z1)])
  por(pau, madeira, { tabua: 0, bisel: 0.8, contorno: 0.2, tom: 0.9 * deLado, semente: q.sem + 30, projeta: { dist: 2.4, forca: 0.36, suave: 1.2 } })
  for (const l of [-1, 1] as const) {
    const [x0, y0] = visto(l * RODA.x - 3, -y, z0 - 1.2)
    const [x1, y1] = visto(l * RODA.x + 3, -y, z1 - 0.6)
    por(poligono([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), ferragens, { ...LISA, bisel: 0.7, contorno: 0.24, tom: 0.9 * deLado, semente: q.sem + 32 + l, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
    const [px, py] = visto(l * RODA.x, -RODA.y, RODA.z)
    if (q.semARoda === l) {
      // A ponta do eixo nua, e a roda de baixo aparecendo no fundo.
      const [bx, by] = visto(l * RODA.x, RODA.y, RODA.z)
      por(uniao(capsula(px, py - 0.4, bx, by, 1.35), elipse(px, py - 0.4, 1.9, 1.8)), ferragens, { ...LISA, bisel: 1, contorno: 0.24, tom: 1.1, semente: q.sem + 36, projeta: { dist: 1.4, forca: 0.36, suave: 0.8 } })
      por(elipse(px, py - 0.6, 1.3, 1.2), ferragens, { ...LISA, bisel: 0.4, contorno: 0.1, tom: 1.5, semente: q.sem + 37 })
      continue
    }
    const naAba = visto(l * RODA.x, -RODA.y + 2.2, RODA.z)
    roda(coisa, ferragens, { face: [px, py], aba: naAba, k: OLHO / (OLHO - altura([0, -RODA.y, RODA.z])), achata: ST, gira: l > 0 ? 0.2 : 0.9 }, q.sem + 40 + 6 * l)
  }
}

/** O amassado do tombo: um afundado raso na chapa, com o lado que olha para a luz claro e o outro escuro. */
function amassado(luz: Ponto, x: number, y: number, r: number, fundo: number): (px: number, py: number) => number {
  return (px, py) => {
    const [dx, dy] = [(px - x) / r, (py - y) / r]
    const d = dx * dx + dy * dy
    if (d > 5) return 0
    const k = (2 * fundo * Math.exp(-d)) / r
    return claridade(luz, k * dx, k * dy)
  }
}

/** Uma faixa de chapa grossa na lateral de cima: de uma altura à outra da caçamba, passando `fora` px das cabeceiras. */
function faixaNaLateral(z0: number, z1: number, fora: number): Forma {
  const em = (z: number): Ponto => {
    const t = (z - FUNDO.z) / (BOCA.z - FUNDO.z)
    return [FUNDO.a + (BOCA.a - FUNDO.a) * t + fora, -(FUNDO.b + (BOCA.b - FUNDO.b) * t)]
  }
  const [[a0, b0], [a1, b1]] = [em(z0), em(z1)]
  return poligono([visto(-a0, b0, z0), visto(a0, b0, z0), visto(a1, b1, z1), visto(-a1, b1, z1)])
}

/** A lateral de chapa que ficou para cima: os cinco frisos chatos, a dobra rebitada do fundo e a cinta da boca. */
function pintarLateral(coisa: Coisa, chapa: MaterialDaPeca, sem: number): void {
  const { por, luz } = coisa
  const tom = CHAPA_LIMPA * tomDoPlano([0, FUNDO.z - BOCA.z, FUNDO.b - BOCA.b], luz)
  const [q0, q1, q2, q3] = [visto(-FUNDO.a, -FUNDO.b, FUNDO.z), visto(FUNDO.a, -FUNDO.b, FUNDO.z), visto(BOCA.a, -BOCA.b, BOCA.z), visto(-BOCA.a, -BOCA.b, BOCA.z)]
  const manchas: Mancha[] = [{ x: q0[0], y: q0[1], r: 9 }, { x: q1[0], y: q1[1], r: 6 }, { x: q2[0], y: q2[1], r: 8 }, { x: -7, y: q0[1], r: 4 }]
  const [bate1, bate2] = [amassado(luz, 5.2, 3.8, 4.4, 1.15), amassado(luz, -13.2, 5, 3.4, 0.8)]
  por(poligono([q0, q1, q2, q3]), chapa, { ...LISA, bisel: 0.6, contorno: 0.14, tom, semente: sem, projeta: { dist: 6.5, forca: 0.55, suave: 2 }, textura: caraDaChapa(coisa, sem, manchas, (px, py) => bate1(px, py) + bate2(px, py)) })
  FRISOS.forEach((f, i) => {
    const [ax, ay] = visto(FUNDO.a * f, -FUNDO.b, FUNDO.z)
    const [bx, by] = visto(BOCA.a * f, -BOCA.b, BOCA.z - 3)
    por(poligono([[ax - 1.1, ay], [ax + 1.1, ay], [bx + 1.25, by], [bx - 1.25, by]]), chapa, { ...LISA, bisel: 0.55, contorno: 0.12, tom: tom * 1.17, semente: sem + 10 + i, projeta: { dist: 1.3, forca: 0.38, suave: 0.6 }, textura: caraDaChapa(coisa, sem + 10 + i, manchas) })
  })
  const chata = { ...LISA, bisel: 0.7, contorno: 0.14 }
  por(faixaNaLateral(FUNDO.z - 0.4, FUNDO.z + 3, 0.2), chapa, { ...chata, tom: tom * 1.06, semente: sem + 20, projeta: { dist: 0.9, forca: 0.34, suave: 0.5 }, textura: caraDaChapa(coisa, sem + 20, manchas) })
  por(faixaNaLateral(BOCA.z - 4.4, BOCA.z, 1), chapa, { ...chata, tom: tom * 1.24, semente: sem + 21, projeta: { dist: 1.6, forca: 0.4, suave: 0.7 }, textura: caraDaChapa(coisa, sem + 21, manchas) })
  // Os rebites: um em cada ponta de friso, e as quinas.
  for (const [i, f] of FRISOS.entries()) {
    const [ax, ay] = visto(FUNDO.a * f, -FUNDO.b - 0.7, FUNDO.z + 1.4)
    const [bx, by] = visto((BOCA.a - 0.7) * f, -BOCA.b + 1, BOCA.z - 2.2)
    cravo(por, ax, ay, 0.72, chapa, sem + 30 + i, tom * 1.36)
    cravo(por, bx, by, 0.78, chapa, sem + 40 + i, tom * 1.5)
  }
}

/** O beiço da boca visto por dentro: o lado que está no chão apanha luz; os dois montantes, virados para fora, não. */
function pintarBeico(coisa: Coisa, chapa: MaterialDaPeca, sem: number): void {
  const { por, luz } = coisa
  const no = (sx: number, sy: number, a: number): Ponto => visto(sx * a, sy * BOCA.b, BOCA.z)
  const deFrente = Math.max(0.74, tomDoPlano([0, 0, 1], luz))
  for (const l of [-1, 1] as const) {
    por(poligono([no(l, -1, BOCA.a - 1.4), no(l, -1, BOCA.a + 1), no(l, 1, BOCA.a + 1), no(l, 1, BOCA.a - 1.4)]), chapa, { ...LISA, bisel: 0.6, contorno: 0.16, tom: deFrente, semente: sem + 2 + l, projeta: { dist: 1.2, forca: 0.36, suave: 0.6 }, textura: caraDaChapa(coisa, sem + 2 + l, [{ x: no(l, 1, BOCA.a)[0], y: no(l, 1, BOCA.a)[1], r: 6 }]) })
  }
  const [[x0, y0], [x1, y1]] = [no(-1, 1, BOCA.a + 1), no(1, 1, BOCA.a + 1)]
  por(poligono([[x0, y0 - 1.1], [x1, y1 - 1.1], [x1, y1 + 0.9], [x0, y0 + 0.9]]), chapa, { ...LISA, bisel: 0.6, contorno: 0.16, tom: 1.16, semente: sem + 4, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 }, textura: caraDaChapa(coisa, sem + 4, [{ x: x0, y: y0, r: 7 }]) })
}

export function vagonete(c: ContextoDoMovel, cena: Cena, q: Vagonete): void {
  const coisa = coisaEm(c, cena, q.posto)
  const chapa = metalDaCacamba(c)
  sombras(cena, q.posto, q.semARoda)
  pintarBoca(coisa, chapa, q.sem)
  q.naBoca?.()
  pintarBeico(coisa, chapa, q.sem + 60)
  pintarRodado(coisa, chapa, c.m.madeira, q)
  pintarLateral(coisa, chapa, q.sem + 80)
}

// ---------- a carga ----------

/** O brilho e o tom do metal na pedra da carga. */
const METAL_DO_MINERIO = 0.12
const TOM_DO_MINERIO = 0.84
const fosca = (p: Peca): Peca => ({ ...p, metal: METAL_DO_MINERIO, base: misturar([0, 0, 0], p.base, TOM_DO_MINERIO) })

/** Um pedaço da carga: onde fica na imagem do vagonete (px, a boca para +y) e o raio. */
export type Pedaco = readonly [number, number, number]

/** Os pedaços que rolaram, cada um com a sombra dele no chão. */
export function pedacos(c: ContextoDoMovel, cena: Cena, posto: Posto, lista: readonly Pedaco[], minerio: Minerio, sem: number, noChao = true): void {
  const k = posto.k ?? 1
  lista.forEach(([px, py, r], i) => {
    const [x, y] = noVagonete(posto, px, py)
    const de = cena.partes.length
    // Nem toda pedra traz minério: uma em cada três é só pedra.
    const pedra = pintarPedacoDeMinerio(c.peca, cena, x, y, r * k, PEDRA_DA_CARGA, i % 3 === 1 ? 'entulho' : minerio, sem + i * 13, Math.PI / 2 + posto.ang)
    // O metal do minério é fosco: no brilho de fábrica, cada caco era uma faísca branca, e a carga virava confete.
    for (let j = de; j < cena.partes.length; j += 1) if (cena.partes[j].metal > METAL_DO_MINERIO) cena.partes[j] = fosca(cena.partes[j])
    if (noChao) cena.sombras.push(contato(pedra, 0.34), { forma: pedra, z: r * k * 1.1, forca: 0.3 })
  })
}

/** O pó e o miúdo que escorreram com a carga: pedra moída de beira rala, sem contorno. `contorno` na imagem do vagonete. */
export function cascalho(c: ContextoDoMovel, cena: Cena, posto: Posto, contorno: readonly Ponto[], sem: number): void {
  const forma = mancha(contorno.map(([x, y]) => noVagonete(posto, x, y)))
  cena.partes.push(c.peca(forma, PEDRA_DA_CARGA, {
    bisel: 0,
    contorno: 0,
    tom: 0.72,
    semente: sem,
    textura: (_u, _v, x, y, _p, s) => {
      const grao = ruido(x * 0.95 + sem, y * 0.95)
      s[3] += grao * 0.5 + ruido(x * 0.3, y * 0.3 + sem) * 0.2
      s[5] = Math.max(0, Math.min(1, -forma.d(x, y) * 0.34 + grao * 2.2 + ruido(x * 0.4 + sem, y * 0.4) * 1.4))
    },
  }))
}

/** As bolotas da pepita: o tamanho e a distância do meio, em frações do raio. A miúda fica só com a primeira. */
const BOLOTAS = [[0.56, 0.34], [0.42, 0.48], [0.34, 0.5]] as const

/** Uma pepita: o caroço de ouro fosco, encaroçado de bolotas, cada uma com as dela. Clara, sem estourar em amarelo puro. */
export function pepita(c: ContextoDoMovel, cena: Cena, posto: Posto, [px, py, r]: Pedaco, sem: number): void {
  const [x, y] = noVagonete(posto, px, py)
  const raio = r * (posto.k ?? 1)
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const caroco = (k: number, dx: number, dy: number, i: number): Forma => mancha(Array.from({ length: 7 }, (_, j): Ponto => {
    const a = (j / 7) * Math.PI * 2 + hash(j, sem + i, 1301) * 0.7
    const l = raio * k * (0.76 + 0.42 * hash(j, sem + i, 1302))
    return [x + dx * raio + Math.cos(a) * l, y + dy * raio + Math.sin(a) * l * 0.88]
  }))
  const corpo = caroco(1, 0, 0, 0)
  const ouro = { tabua: 0, metal: 0 }
  cena.sombras.push(contato(corpo, 0.32), { forma: corpo, z: raio, forca: 0.26 })
  cena.partes.push(c.peca(corpo, OURO, { ...ouro, bisel: raio * 0.42, contorno: 0.24, tom: 0.8, semente: sem, projeta: { dist: 1.2, forca: 0.44, suave: 0.6 } }))
  const comeca = hash(sem, 1, 1303) * Math.PI * 2
  BOLOTAS.slice(0, r < 1.9 ? 1 : BOLOTAS.length).forEach(([k, longe], i) => {
    const a = comeca + i * 2.2 + hash(i, sem, 1304) * 0.8
    const [dx, dy] = [Math.cos(a) * longe, Math.sin(a) * longe * 0.88]
    // A bolota do lado da luz sai clara; a de trás, parda.
    cena.partes.push(c.peca(caroco(k, dx, dy, i + 1), OURO, { ...ouro, bisel: raio * k * 0.5, contorno: 0.06, tom: 0.9 + 0.28 * (dx * lx + dy * ly), semente: sem + i + 1 }))
  })
  if (r > 2.4) cena.partes.push(c.peca(caroco(0.24, lx * 0.5, ly * 0.5, 5), OURO, { ...ouro, bisel: raio * 0.12, contorno: 0, tom: 1, semente: sem + 5 }))
}

/** As pedrinhas que sobraram da última carga. */
export function migalhas(c: ContextoDoMovel, cena: Cena, posto: Posto, lista: readonly Pedaco[], sem: number): void {
  pedacos(c, cena, posto, lista.map(([x, y, r], i): Pedaco => [x, y, r * (0.85 + 0.3 * hash(i, sem, 1201))]), 'entulho', sem)
}

export const montarVagoneteTombado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_CHAPA
  noTamanho(c, cena, PEGADA_DO_VAGONETE, (alvo) => {
    const posto: Posto = { x: -0.6, y: -0.6, ang: -0.2 }
    vagonete(c, alvo, { posto, sem: 9510 })
    migalhas(c, alvo, posto, [[-15, 26.4, 1.7], [-9.6, 28, 1.1], [9, 27, 1.4]], 9600)
  })
}
