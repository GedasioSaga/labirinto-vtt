/**
 * FUNGO QUE BRILHA (22/12/2026): a colônia sem haste, colada no chão da caverna e no pé do tronco, acesa por dentro: uma ou
 * duas bolas achatadas e as gotas em arco, de um lado só. Em verde-água, azul e rosa; em cacho; em tapete; e a planta de
 * folha escura de miolo aceso.
 *
 * Como lê a 25% de zoom: um ponto de luz fria com um claro curto em volta; o tapete, uma mancha acesa de contorno solto; a
 * planta, uma estrela escura de meio aceso.
 *
 * A cor é quase toda emissão (`s[4]`): não pega a sombra nem a luz de fora, então parece acesa mesmo parada e de dia. O claro
 * no chão é pintado aqui e é curto; a luz de verdade, que abre o escuro, é a da tabela de luz dos carimbos. Por isso a
 * colônia não tem sombra do programa: ela sairia do claro também, e sujaria o chão em volta.
 */
import { hash, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, sorteioDaPeca, texturaDaFolha, tomDaEscada, VOLTA, type Folha } from './_folha'
import { aprontarChapeu, fibraDoChapeu, LUGAR, naSombra, pintarDaEscada, rampa, type ChapeuPronto } from './_cogumelosELuzes'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56

/** Seis tons, do aro escuro ao miolo aceso. */
type Escada = readonly Rgb[]
const VERDE_AGUA: Escada = ['#35686b', '#468284', '#5ba5a0', '#74beb6', '#ace2d6', '#e0f4ec'].map(rgb)
const CIANO: Escada = ['#2f7086', '#3f93a8', '#5fb0c4', '#80cadb', '#a6e4ee', '#e2f5f4'].map(rgb)
const ROSA: Escada = ['#80405f', '#a2587c', '#bd7597', '#d294b3', '#e8b0cc', '#f5e4ec'].map(rgb)

interface Bola {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly numero: number
}

/** Quanto da cor não pega sombra nem luz de fora. */
const ACENDE = 0.88
/** As lamelas da bola por px de raio, e de que raio (px) em diante elas aparecem. */
const LAMELAS_POR_RAIO = 1.5
const RAIO_COM_LAMELA = 3.2

/**
 * A bola acesa: o miolo quase branco escorre pelas lamelas, que se veem por dentro do chapéu fino, até a cor da beira, e um
 * aro fino e escuro fecha. Lisa, ela lia como gota d'água; com um umbigo escuro no alto, como olho.
 */
function texturaDaBola(p: ChapeuPronto, escada: Escada): Textura {
  const lamelas = Math.max(6, Math.round(p.raio * LAMELAS_POR_RAIO))
  const riscos = p.raio > RAIO_COM_LAMELA ? 0.6 : 0
  return (_u, _v, x, y, _p, s) => {
    p.lugar(x, y)
    const longe = LUGAR[0]
    const fibra = fibraDoChapeu(p)
    let tom = 5.3 - 2.6 * rampa(0.2, 1, longe + 0.3 * fibra * rampa(0.1, 0.5, longe))
    if (riscos > 0 && longe > 0.26) {
      // A fibra empurra a lamela para os lados e a faz mais forte ou mais fraca: iguais, liam como tampinha de garrafa.
      const lamela = Math.cos(Math.atan2(LUGAR[2], LUGAR[1]) * lamelas + p.semente * 2.4 + 4 * fibra)
      tom += riscos * (lamela - 0.25) * (0.75 + 1.5 * fibra) * rampa(0.26, 0.58, longe) * (1 - 0.6 * rampa(0.86, 1, longe))
    }
    if (longe > 0.88) tom -= ((longe - 0.88) / 0.12) * (0.4 + 1.5 * naSombra())
    pintarDaEscada(escada, tom, s)
    s[4] = ACENDE
  }
}

/** Até onde o claro vai além da beira da bola: 2,2 raios dela, e no máximo 0,2 casa (px). */
const ALCANCE_EM_RAIOS = 2.2
const ALCANCE_DO_CLARO = 11.2

/** O claro no chão em volta da bola: firme encostado nela, e some sem beira. */
function porClaro(c: ContextoDoCarimbo, cena: Cena, escada: Escada, b: Bola): void {
  const alcance = Math.min(ALCANCE_DO_CLARO, b.raio * ALCANCE_EM_RAIOS)
  const ate = b.raio + alcance
  const forca = Math.min(0.66, 0.3 + b.raio * 0.05)
  const forma: Forma = { b: [b.x - ate, b.y - ate, b.x + ate, b.y + ate], d: (x, y) => Math.hypot(x - b.x, y - b.y) - ate }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const q = Math.max(0, Math.min(1, 1 - (Math.hypot(x - b.x, y - b.y) - b.raio) / alcance))
    pintarDaEscada(escada, 3 + q, s)
    s[4] = 1
    s[5] = forca * (0.3 * q + 0.7 * q * q * q)
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: escada[3] }, { textura, bisel: 0, contorno: 0, semente: 300 + b.numero }))
}

function porBola(c: ContextoDoCarimbo, cena: Cena, escada: Escada, b: Bola): void {
  const semente = c.semente * 37 + b.numero
  const p = aprontarChapeu({ x: b.x, y: b.y, raio: b.raio, rumo: hash(semente, 1, 7021) * VOLTA, pende: 0.15 + 0.45 * hash(semente, 2, 7021), torto: 0.036, cortes: [], semente })
  cena.sombras.push({ forma: p.forma, z: 1.6 + b.raio * 0.16, suave: 1.2, forca: 0.26 })
  cena.partes.push(c.peca(p.forma, { classe: 'liso', rgb: escada[3] }, { textura: texturaDaBola(p, escada), bisel: Math.min(1.4, b.raio * 0.3), contorno: 0.06, semente: 10 + b.numero, projeta: { dist: 0.9, forca: 0.24, suave: 1 } }))
}

function porColonia(c: ContextoDoCarimbo, cena: Cena, escada: Escada, bolas: readonly Bola[]): void {
  cena.corDoPiso = escada[0]
  for (const b of bolas) porClaro(c, cena, escada, b)
  for (const b of [...bolas].sort((a, z) => a.raio - z.raio)) porBola(c, cena, escada, b)
}

// ---------- as colônias ----------

/** Uma bola da colônia: onde e o raio, em frações do meio do quadro. */
type Posto = readonly [x: number, y: number, raio: number]

/** As oito colônias: uma ou duas bolas e as gotas em arco, de um lado só. */
const COLONIAS: readonly (readonly Posto[])[] = [
  [[-0.16, -0.14, 0.31], [0.32, 0.1, 0.23], [-0.5, 0.18, 0.09], [-0.36, 0.38, 0.12], [-0.08, 0.46, 0.08], [0.14, 0.5, 0.11], [0.42, 0.5, 0.07], [-0.62, -0.06, 0.055], [-0.18, 0.66, 0.05]],
  [[0.14, -0.2, 0.33], [-0.34, 0.04, 0.2], [-0.14, 0.34, 0.12], [0.14, 0.34, 0.075], [0.38, 0.32, 0.1], [0.62, 0.1, 0.065], [0.54, 0.5, 0.055], [-0.48, 0.42, 0.06]],
  [[-0.08, 0.06, 0.34], [0.4, -0.18, 0.18], [0.42, 0.24, 0.11], [0.24, 0.5, 0.08], [-0.08, 0.6, 0.12], [-0.42, 0.46, 0.07], [0.64, 0.4, 0.055]],
  [[-0.28, -0.22, 0.24], [0.18, -0.06, 0.3], [0.58, 0.2, 0.09], [0.42, 0.42, 0.12], [0.1, 0.44, 0.09], [-0.18, 0.34, 0.11], [-0.48, 0.2, 0.075], [0.24, 0.68, 0.055], [-0.4, 0.52, 0.05]],
  [[0.06, -0.1, 0.36], [-0.42, 0.16, 0.1], [-0.24, 0.42, 0.13], [0.08, 0.46, 0.08], [0.36, 0.38, 0.11], [-0.62, 0, 0.06], [0.24, 0.68, 0.055]],
  [[-0.3, 0.06, 0.28], [0.18, 0.2, 0.22], [-0.02, -0.34, 0.12], [0.28, -0.24, 0.085], [0.5, -0.06, 0.11], [0.64, 0.24, 0.06], [-0.34, -0.46, 0.07], [0.12, -0.62, 0.05]],
  [[0.12, 0.12, 0.35], [-0.38, -0.02, 0.13], [-0.28, -0.32, 0.1], [0, -0.44, 0.08], [0.3, -0.38, 0.12], [-0.62, 0.18, 0.07], [0.58, -0.26, 0.055], [-0.5, -0.46, 0.05]],
  [[-0.22, 0.18, 0.3], [0.24, -0.1, 0.25], [-0.48, -0.2, 0.1], [-0.24, -0.38, 0.12], [0.06, -0.5, 0.08], [0.36, -0.5, 0.1], [-0.64, 0.04, 0.06], [0.6, 0.2, 0.09]],
]
/** Uma bola só e três gotas: o começo de cada colônia. */
const UMAS: readonly (readonly Posto[])[] = COLONIAS.map((lista) => {
  const gotas = lista.filter(([, , r]) => r < 0.14).sort((a, b) => b[2] - a[2]).slice(0, 3)
  return [[0, 0, 0.44], ...gotas.map(([x, y, r]): Posto => { const l = Math.hypot(x, y); return [(x / l) * 0.68, (y / l) * 0.68, r * 1.35] })]
})
/** O cacho: cinco bolas, da maior à menor, cada uma por baixo da beira das outras. */
const RAIOS_DO_CACHO = [0.36, 0.27, 0.22, 0.17, 0.12] as const
const CACHOS: readonly (readonly Posto[])[] = COLONIAS.map((_, k) => {
  const sorte = sorteioDaPeca(k, 7600)
  let a = sorte(9, 1) * VOLTA
  const roda = RAIOS_DO_CACHO.slice(1).map((r, i): Posto => {
    a += i === 0 ? 0 : 1.05 + 0.55 * sorte(i, 1)
    const longe = (RAIOS_DO_CACHO[0] + r) * (0.76 + 0.1 * sorte(i, 2))
    return [Math.cos(a) * longe, Math.sin(a) * longe, r]
  })
  const [mx, my] = [0, 1].map((e) => roda.reduce((s, p) => s + p[e], 0) / 7)
  return [[-mx, -my, RAIOS_DO_CACHO[0]], ...roda.map(([x, y, r]): Posto => [x - mx, y - my, r])]
})

function bolasDe(c: ContextoDoCarimbo, postos: readonly Posto[], meio: number): Bola[] {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  return postos.map(([x, y, raio], numero) => ({ x: (x * co - y * si) * meio, y: (x * si + y * co) * meio, raio: raio * meio, numero }))
}

function colonia(id: string, nome: string, casas: number, escada: Escada, postosDe: (semente: number) => readonly Posto[]): CarimboPintado {
  const meio = (casas * PX) / 2
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => porColonia(c, cena, escada, bolasDe(c, postosDe(c.semente), meio)) })
}

// ---------- o tapete ----------

const CASAS_DO_TAPETE = 2
const NINHOS_DO_TAPETE = 7

const RETAS_DO_FIO = 14
/** Um fio de luz no chão, de um ponto a outro, torto. */
function porFio(c: ContextoDoCarimbo, cena: Cena, escada: Escada, [x0, y0]: Ponto, [x1, y1]: Ponto, forca: number, numero: number): void {
  const sorte = sorteioDaPeca(c.semente, 7750 + numero)
  const l = Math.hypot(x1 - x0, y1 - y0) || 1
  const [nx, ny] = [-(y1 - y0) / l, (x1 - x0) / l]
  const [f1, f2] = [sorte(0, 1) * VOLTA, sorte(0, 2) * VOLTA]
  const pontos = Array.from({ length: RETAS_DO_FIO + 1 }, (_, i): Ponto => {
    const t = i / RETAS_DO_FIO
    const lado = Math.sin(Math.PI * t) * (0.14 * l * Math.sin(t * 4 + f1) + 1.1 * Math.sin(t * 9 + f2))
    return [x0 + (x1 - x0) * t + nx * lado, y0 + (y1 - y0) * t + ny * lado]
  })
  const textura: Textura = (_u, _v, _x, _y, _p, s) => {
    pintarDaEscada(escada, 3.3, s)
    s[4] = 1
    s[5] = forca
  }
  cena.partes.push(c.peca(cadeia(pontos, 0.72), { classe: 'liso', rgb: escada[4] }, { textura, bisel: 0, contorno: 0, semente: 500 + numero }))
}

/** O tapete: sete ninhos de miúdos encostados, ligados por fios de luz que correm no chão. */
function porTapete(c: ContextoDoCarimbo, cena: Cena, escada: Escada): void {
  const meio = (CASAS_DO_TAPETE * PX) / 2
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const bolas = espalharPunhado({
    quantos: 52,
    semente: 7700 + c.semente * 19,
    raioMenor: 1.5,
    raioMaior: 6.2,
    vao: -0.8,
    ninhos: NINHOS_DO_TAPETE,
    alcance: 12.5,
    lugar: (a, b) => {
      const longe = Math.sqrt(a) * 0.66 * meio
      const rumo = b * 1.6 + a * VOLTA * 2.1
      const [x, y] = [Math.cos(rumo) * longe, Math.sin(rumo) * longe]
      return [x * co - y * si, x * si + y * co]
    },
    limite: meio * 0.95,
  }).map((g): Bola => ({ x: g.x, y: g.y, raio: g.raio, numero: g.numero }))
  const chefes = bolas.filter((b) => b.numero < NINHOS_DO_TAPETE)
  chefes.forEach((b, i) => {
    const antes = chefes.slice(0, i).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))
    antes.slice(0, 2).forEach((p, k) => porFio(c, cena, escada, [b.x, b.y], [p.x, p.y], k === 0 ? 0.72 : 0.5, i * 4 + k))
    const solto = hash(i, c.semente, 7760) * VOLTA
    porFio(c, cena, escada, [b.x, b.y], [b.x + Math.cos(solto) * 15, b.y + Math.sin(solto) * 15], 0.5, i * 4 + 2)
  })
  porColonia(c, cena, escada, bolas)
}

// ---------- a planta de miolo aceso ----------

/** Seis tons da folha escura. */
const FOLHA_ESCURA: Escada = ['#1c4646', '#225453', '#2c6660', '#397a70', '#4c9183', '#6aaa9a'].map(rgb)
/** As duas rodas de folha larga, em frações do meio do quadro. */
const RODAS = [
  { folhas: 6, comprimento: [0.62, 0.96], largura: 0.6, tom: 0.8 },
  { folhas: 4, comprimento: [0.38, 0.6], largura: 0.7, tom: 2 },
] as const
/** Até onde, em frações do meio, a luz do miolo sobe pela folha; e o vão entre duas nervuras de lado (px). */
const LUZ_NA_FOLHA = 0.86
const VAO_DAS_NERVURAS = 4.4

/** A folha escura com a luz do miolo subindo pelas nervuras. */
function texturaAcesa(f: Folha, escada: Escada, alcance: number): Textura {
  const dobrada = texturaDaFolha(f, 0.13, 0)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  return (u, v, x, y, p, s, escala) => {
    dobrada(u, v, x, y, p, s, escala)
    const dx = x - f.x
    const dy = y - f.y
    const anda = dx * co + dy * si
    const t = anda / f.comprimento
    const doMeio = Math.abs(-dx * si + dy * co - f.curva * f.comprimento * t * t)
    const passo = (anda - doMeio * 0.9) / VAO_DAS_NERVURAS
    const daNervura = Math.abs(passo - Math.round(passo)) * VAO_DAS_NERVURAS
    const nervo = Math.max(0, 1 - doMeio / 0.95, 0.8 * Math.min(1, 1.5 - daNervura * 1.5) * (1 - doMeio / (f.largura * 0.5)))
    const sobe = Math.max(0, 1 - Math.hypot(x, y) / alcance)
    const k = Math.min(1, 0.6 * sobe * sobe + nervo * (0.12 + 0.95 * sobe))
    const cor = escada[sobe > 0.55 ? 4 : 3]
    for (let q = 0; q < 3; q += 1) s[q] += (cor[q] - s[q]) * k * 0.92
    s[4] = k * 0.8
  }
}

function porPlanta(c: ContextoDoCarimbo, cena: Cena, escada: Escada, meio: number): void {
  cena.corDoPiso = [0x22, 0x54, 0x53]
  const sorte = sorteioDaPeca(c.semente, 7800)
  RODAS.forEach((roda, r) => {
    const comeco = c.giro + sorte(r, 1) * VOLTA
    for (let i = 0; i < roda.folhas; i += 1) {
      const n = r * 20 + i
      const rumo = comeco + ((i + 0.8 * (sorte(n, 2) - 0.5)) / roda.folhas) * VOLTA
      const comprimento = meio * (roda.comprimento[0] + (roda.comprimento[1] - roda.comprimento[0]) * sorte(n, 3))
      const folha: Folha = { x: Math.cos(rumo) * 1.2, y: Math.sin(rumo) * 1.2, rumo, comprimento, largura: comprimento * roda.largura, curva: (sorte(n, 4) - 0.5) * 0.5, bojo: -0.05, cheia: 0.7 }
      const forma = formaDaFolha(folha)
      cena.sombras.push({ forma, z: 1.2, suave: 1.3, forca: 0.22 })
      cena.partes.push(c.peca(forma, { classe: 'folha', rgb: tomDaEscada(FOLHA_ESCURA, roda.tom + 1.1 * (sorte(n, 5) - 0.5)) }, { textura: texturaAcesa(folha, escada, meio * LUZ_NA_FOLHA), bisel: 1.2, contorno: 0.12, semente: 40 + n, projeta: { dist: 2.2 - r * 0.6, forca: 0.36, suave: 1.6 } }))
    }
  })
  const quantas = 4 + (c.semente % 3)
  for (let i = 0; i < quantas; i += 1) {
    const a = c.giro + ((i + 0.5 * sorte(i, 7)) / (quantas - 1)) * VOLTA
    const raio = i === 0 ? 4.4 : 1.7 + 1.3 * sorte(i, 8)
    const longe = i === 0 ? 0.5 : 4.4 + raio * 0.6
    const b: Bola = { x: Math.cos(a) * longe, y: Math.sin(a) * longe, raio, numero: i }
    porClaro(c, cena, escada, b)
    porBola(c, cena, escada, b)
  }
}

const CASAS = 0.9
const daColonia = (semente: number): readonly Posto[] => COLONIAS[semente % 8]

export const carimbo = colonia('fungo-aceso', 'Fungo que brilha', CASAS, VERDE_AGUA, daColonia)
export const um = colonia('fungo-aceso-um', 'Um fungo que brilha', 0.6, VERDE_AGUA, (semente) => UMAS[semente % 8])
export const cacho = colonia('fungo-aceso-cacho', 'Cacho de fungos', 0.8, VERDE_AGUA, (semente) => CACHOS[semente % 8])
export const tapete = carimboPintado({ id: 'fungo-aceso-tapete', nome: 'Tapete de fungos', casas: CASAS_DO_TAPETE, altura: 0, sombra: 'nenhuma', montar: (c, cena) => porTapete(c, cena, VERDE_AGUA) })
export const ciano = colonia('fungo-aceso-ciano', 'Fungo azul', CASAS, CIANO, (semente) => daColonia(semente + 3))
export const rosa = colonia('fungo-aceso-rosa', 'Fungo rosa', CASAS, ROSA, (semente) => daColonia(semente + 5))
export const planta = carimboPintado({ id: 'fungo-aceso-planta', nome: 'Planta acesa', casas: CASAS, altura: 0.1, sombra: 'deitada', montar: (c, cena) => porPlanta(c, cena, VERDE_AGUA, (CASAS * PX) / 2) })

export const paleta: readonly Rgb[] = [...VERDE_AGUA, ...CIANO, ...ROSA, ...FOLHA_ESCURA]
