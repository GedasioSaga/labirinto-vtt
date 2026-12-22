/**
 * MOITA DE FOLHAS PONTUDAS (22/12/2026): ramos rentes ao chão, vistos de cima. É a peça que esconde emenda: metade na pedra,
 * metade no chão, na quina do muro, na borda da estrada. Como lê a 25% de zoom: uma mancha verde torta, de folhas em ponta
 * de lança, com o chão aparecendo entre os ramos.
 *
 * Tudo é ramo: uma haste fina com folhas dos dois lados, da ponta para o pé. Os da beira saem para fora, e um em cada
 * quatro foge dela, que é o que entorta o contorno; os do miolo ficam por cima, mais claros; os de cima, os mais claros,
 * são os do lado da luz. O pé escuro de cada folha é o que a separa da folha de baixo.
 *
 * O que não serviu: ramo do miolo nascendo ali e indo para fora (abria um buraco no meio), raminho claro solto em cima de
 * folha escura (lia como confete) e folha riscada, com contorno e nervura fortes (a 64 px por casa, virava chuvisco).
 *
 * A moita de quina e as duas hastes têm lado certo, e por isso são carimbos próprios: os oito desenhos são os oito rumos.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA, type Folha } from './_folha'
import { mancha, naBeira, noMiolo } from './_matoRasteiro'
import { discosNoLugar, girador, porFolhinha, type Disco, type Escada } from './_moitas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.4
/** A altura (casas) que a sombra do sol usa: a moita é rente, e o raminho solto está deitado no chão. */
const ALTURA = 0.2
const ALTURA_DO_RAMINHO = 0.1

const VERDE: Escada = ['#34643a', '#427442', '#50844a', '#629150', '#749e5d', '#87ad6b', '#a0c07e'].map(rgb)
const OLIVA: Escada = ['#32522e', '#446533', '#587c3a', '#6a8b42', '#809a4c', '#95ab5f', '#abbd77'].map(rgb)
const OUTONO: Escada = ['#734837', '#885840', '#9b6547', '#a9724c', '#ad8154', '#af9060', '#b9a27a'].map(rgb)
const GEADA: Escada = ['#33525d', '#3c5e6a', '#63838c', '#8aa8ae', '#b4c7ce', '#d0dbe4', '#dee6ee'].map(rgb)

const MOITAS: readonly (readonly Disco[])[] = [
  [[-0.24, -0.06, 0.34], [0.24, 0.08, 0.34], [0.02, -0.26, 0.24]],
  [[-0.3, 0.12, 0.28], [0.08, -0.08, 0.36], [0.4, -0.2, 0.2]],
  [[-0.1, -0.14, 0.38], [0.22, 0.2, 0.3], [-0.36, 0.2, 0.18]],
  [[-0.36, -0.16, 0.24], [-0.06, 0.06, 0.34], [0.34, 0.12, 0.28]],
  [[-0.2, 0.08, 0.36], [0.26, -0.1, 0.32], [0.12, 0.34, 0.18]],
  [[-0.34, 0.02, 0.28], [0, -0.14, 0.3], [0.32, 0.08, 0.3]],
  [[-0.16, -0.2, 0.32], [0.18, 0.04, 0.34], [-0.2, 0.24, 0.24]],
  [[-0.3, -0.1, 0.32], [0.1, 0.14, 0.34], [0.42, -0.04, 0.2]],
]

/** A comprida em L, para abraçar quina: sem giro, a quina é a de cima à esquerda, a mesma régua da teia de canto. */
const EM_L: readonly (readonly Disco[])[] = [
  [[-0.52, 0.52, 0.17], [-0.5, 0.2, 0.22], [-0.48, -0.14, 0.24], [-0.42, -0.44, 0.27], [-0.08, -0.5, 0.23], [0.24, -0.48, 0.21], [0.54, -0.52, 0.16]],
  [[-0.5, 0.44, 0.18], [-0.52, 0.1, 0.24], [-0.46, -0.2, 0.22], [-0.44, -0.46, 0.26], [-0.12, -0.48, 0.22], [0.2, -0.52, 0.24], [0.5, -0.48, 0.2]],
  [[-0.54, 0.56, 0.15], [-0.48, 0.28, 0.23], [-0.5, -0.08, 0.21], [-0.44, -0.42, 0.28], [-0.1, -0.52, 0.2], [0.16, -0.48, 0.23], [0.44, -0.5, 0.17]],
  [[-0.5, 0.36, 0.17], [-0.5, 0.06, 0.24], [-0.46, -0.24, 0.23], [-0.42, -0.48, 0.25], [-0.06, -0.5, 0.24], [0.28, -0.5, 0.22], [0.58, -0.5, 0.15]],
]

/** Os ramos compridos das duas hastes: o rumo (radianos, a partir do eixo), o comprimento (fração do lado) e a curva. */
type Haste = readonly [rumo: number, comprimento: number, curva: number]
const HASTES: readonly (readonly [Haste, Haste])[] = [
  [[-0.62, 0.72, -0.16], [0.5, 0.62, 0.22]],
  [[-0.5, 0.6, -0.26], [0.66, 0.74, 0.1]],
  [[-0.72, 0.68, 0.14], [0.46, 0.72, 0.24]],
  [[-0.44, 0.74, -0.2], [0.78, 0.6, 0.12]],
]
/** O pé das duas hastes, no eixo do carimbo (fração do meio lado), e o rumo dos raminhos curtos em volta dele. */
const PE_DAS_HASTES = -0.62
const EM_VOLTA_DO_PE = [1.9, -2.2, 3.1, -1.1, 0.1]

interface Ramo {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly comprimento: number
  readonly curva: number
  readonly folhas: number
  /** O comprimento da folha maior (px). */
  readonly folha: number
  readonly tom: number
  readonly noChao: boolean
}

/** Quanto a folha encolhe até caber no quadro; 0 = não cabe. */
function noQuadro(x: number, y: number, rumo: number, comprimento: number, meio: number): number {
  for (let L = comprimento; L > 5; L *= 0.85) {
    if (Math.abs(x + Math.cos(rumo) * L) < meio - 1 && Math.abs(y + Math.sin(rumo) * L) < meio - 1) return L
  }
  return 0
}

/** Um ponto da haste, do pé (0) à ponta (1). */
function naHaste(r: Ramo, t: number): Ponto {
  const u = t * r.comprimento
  const v = r.curva * r.comprimento * t * t
  const co = Math.cos(r.rumo)
  const si = Math.sin(r.rumo)
  return [r.x + u * co - v * si, r.y + u * si + v * co]
}

/** O ramo encolhe, e perde folhas, até a folha da ponta caber no quadro. */
function encolhido(r: Ramo, meio: number): Ramo {
  let k = 1
  while (k > 0.3) {
    const menor = { ...r, comprimento: r.comprimento * k }
    const [x, y] = naHaste(menor, 1)
    if (noQuadro(x, y, r.rumo + Math.atan(2 * r.curva), r.folha, meio) >= r.folha * 0.8) break
    k -= 0.1
  }
  return { ...r, comprimento: r.comprimento * k, folhas: Math.max(3, Math.round(r.folhas * k)) }
}

function porRamo(c: ContextoDoCarimbo, cena: Cena, escada: Escada, inteiro: Ramo, numero: number, meio: number): void {
  const sorte = sorteioDaPeca(c.semente, 7000 + numero)
  const r = encolhido(inteiro, meio)
  const haste = cadeia([0, 0.35, 0.7, 1].map((t) => naHaste(r, t)), 0.7)
  cena.partes.push(c.peca(haste, { classe: 'liso', rgb: tomDaEscada(escada, r.tom - 0.6) }, { bisel: 0.6, contorno: 0.1, semente: numero * 12 }))
  for (let i = 0; i < r.folhas; i += 1) {
    const lado = i === 0 ? 0 : i % 2 === 1 ? 1 : -1
    const t = 1 - (i / r.folhas) * 0.82
    const [x, y] = naHaste(r, t)
    const rumo = r.rumo + Math.atan(2 * r.curva * t) + lado * (0.6 + 0.45 * (1 - t)) + (sorte(i, 1) - 0.5) * 0.6
    const comprimento = noQuadro(x, y, rumo, r.folha * (lado === 0 ? 1.05 : 0.74 + 0.3 * Math.sin(Math.PI * (1 - t))) * (0.88 + 0.24 * sorte(i, 2)), meio)
    if (comprimento === 0) continue
    const f: Folha = { x, y, rumo, comprimento, largura: comprimento * (0.38 + 0.08 * sorte(i, 3)), curva: (sorte(i, 4) - 0.5) * 0.3, bojo: 0.45, cheia: 0 }
    const tom = r.tom + 0.55 * (Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y) + (sorte(i, 5) - 0.5) * 0.6
    if (r.noChao) cena.sombras.push({ forma: formaDaFolha(f), z: 3, suave: 1.3, forca: 0.24 })
    porFolhinha(c, cena, f, tomDaEscada(escada, tom), { dobra: 0.1, nervura: 0.06, pe: 0.2 }, {
      bisel: 1,
      contorno: 0.1,
      semente: numero * 12 + 1 + i,
      projeta: { dist: 1.8, forca: 0.26, suave: 1.2 },
    })
  }
}

type MedidaDoRamo = Pick<Ramo, 'comprimento' | 'folhas' | 'folha' | 'tom' | 'noChao'>

/** `saltos`: quantos degraus de cor separam um ramo do seguinte. Na geada, um ramo pegou gelo e o do lado não. */
function porMoita(c: ContextoDoCarimbo, cena: Cena, escada: Escada, discos: readonly Disco[], saltos: number, meio: number): void {
  const m = mancha(discosNoLugar(discos, c.giro, meio), [], { liga: 8, torta: 8, onda: 14, semente: 7100 + c.semente })
  const sorte = sorteioDaPeca(c.semente, 7200)
  let numero = 0
  const ramo = (x: number, y: number, rumo: number, de: MedidaDoRamo): void => {
    const k = numero
    numero += 1
    porRamo(c, cena, escada, {
      x,
      y,
      rumo: rumo + (sorte(k, 1) - 0.5) * 0.8,
      comprimento: de.comprimento * (0.8 + 0.4 * sorte(k, 2)),
      curva: (sorte(k, 3) - 0.5) * 0.7,
      folhas: de.folhas + Math.floor(sorte(k, 4) * 3),
      folha: de.folha * (0.85 + 0.3 * sorte(k, 5)),
      tom: de.tom + (k % 2 === 0 ? saltos : -saltos) / 2,
      noChao: de.noChao,
    }, k, meio)
  }
  // A meia sombra debaixo dos ramos: o chão aparece entre as folhas, mas mais fundo que o de fora.
  cena.sombras.push({ forma: m, z: 0, suave: 5, forca: 0.24 })
  const daLuz = (x: number, y: number): number => (x * LUZ_X + y * LUZ_Y) / meio
  const paraFora = (x: number, y: number): number => Math.atan2(m.d(x, y + 1) - m.d(x, y - 1), m.d(x + 1, y) - m.d(x - 1, y))
  for (const l of naBeira(m, 1, 9, 7300 + c.semente)) {
    const foge = l.numero % 4 === 0
    ramo(l.x - Math.cos(l.fora) * 11, l.y - Math.sin(l.fora) * 11, l.fora, { comprimento: foge ? 23 : 14, folhas: foge ? 6 : 5, folha: 12, tom: 1.3 + daLuz(l.x, l.y) * 0.9, noChao: true })
  }
  // O ramo do miolo e o de cima são centrados no lugar deles.
  for (const l of noMiolo(m, 2, 8.6, 7400 + c.semente)) {
    const rumo = paraFora(l.x, l.y) + (sorte(l.numero, 7) - 0.5) * 2.4
    ramo(l.x - Math.cos(rumo) * 9, l.y - Math.sin(rumo) * 9, rumo, { comprimento: 13, folhas: 5, folha: 11, tom: 2.8 + daLuz(l.x, l.y) * 1.4, noChao: false })
  }
  for (const l of noMiolo(m, 3, 12, 7500 + c.semente).sort((a, b) => daLuz(a.x, a.y) - daLuz(b.x, b.y))) {
    const rumo = sorte(l.numero, 8) * VOLTA
    ramo(l.x - Math.cos(rumo) * 6 + LUZ_X * 2, l.y - Math.sin(rumo) * 6 + LUZ_Y * 2, rumo, { comprimento: 10, folhas: 5, folha: 9.5, tom: 4.2 + daLuz(l.x, l.y) * 1.8, noChao: false })
  }
}

/** O ramo solto: uma haste de sete ou oito folhas e, na maioria, um galhinho menor. */
function porSolto(c: ContextoDoCarimbo, cena: Cena, escada: Escada, meio: number): void {
  const sorte = sorteioDaPeca(c.semente, 7600)
  const rumo = c.giro + (sorte(0, 1) - 0.5) * 0.5
  const lado = c.semente % 2 === 0 ? 1 : -1
  const haste: Ramo = {
    x: -Math.cos(rumo) * meio * 0.66,
    y: -Math.sin(rumo) * meio * 0.66,
    rumo,
    comprimento: meio * (0.96 + 0.12 * sorte(0, 2)),
    curva: -lado * 0.24,
    folhas: 7 + (c.semente % 2),
    folha: 10.6,
    tom: 3.6,
    noChao: true,
  }
  if (c.semente % 4 !== 3) {
    // O galhinho sai do meio da haste, do lado de fora da curva dela.
    const [x, y] = naHaste(haste, 0.22)
    porRamo(c, cena, escada, { x, y, rumo: rumo + lado * 0.9, comprimento: meio * 0.56, curva: lado * 0.2, folhas: 4, folha: 8.6, tom: 1.8, noChao: true }, 1, meio)
  }
  porRamo(c, cena, escada, haste, 2, meio)
}

/** Duas hastes que se abrem do mesmo pé, com uns raminhos curtos nele. */
function porHastes(c: ContextoDoCarimbo, cena: Cena, escada: Escada, meio: number): void {
  const [x, y] = girador(c.giro)(PE_DAS_HASTES * meio, 0)
  const doPe = { x, y, noChao: true }
  EM_VOLTA_DO_PE.forEach((rumo, i) => porRamo(c, cena, escada, { ...doPe, rumo: c.giro + rumo, comprimento: 9, curva: 0.1, folhas: 5, folha: 9.5, tom: 1.2 + i * 0.35 }, 10 + i, meio))
  HASTES[c.semente % HASTES.length].forEach(([rumo, comprimento, curva], i) => {
    porRamo(c, cena, escada, { ...doPe, rumo: c.giro + rumo, comprimento: comprimento * meio * 2, curva, folhas: 12, folha: 12.5, tom: 2.4 + i * 0.7 }, 20 + i, meio)
  })
  porRamo(c, cena, escada, { ...doPe, rumo: c.giro + 0.05, comprimento: 14, curva: 0.2, folhas: 6, folha: 9.5, tom: 4.4, noChao: false }, 30, meio)
}

type MontarNoMeio = (c: ContextoDoCarimbo, cena: Cena, escada: Escada, meio: number) => void

const comDiscos = (desenhos: readonly (readonly Disco[])[], saltos = 0): MontarNoMeio => (c, cena, escada, meio) => porMoita(c, cena, escada, desenhos[c.semente % desenhos.length], saltos, meio)

function moita(id: string, nome: string, casas: number, escada: Escada, montar: MontarNoMeio, altura = ALTURA): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas,
    altura,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      montar(c, cena, escada, (casas * PX) / 2)
    },
  })
}

export const carimbo = moita('moita-pontuda', 'Moita de folhas pontudas', CASAS, VERDE, comDiscos(MOITAS))
export const raminho = moita('moita-pontuda-raminho', 'Raminho de folhas pontudas', 0.6, VERDE, porSolto, ALTURA_DO_RAMINHO)
export const emL = moita('moita-pontuda-em-l', 'Moita pontuda de quina', 1.8, VERDE, comDiscos(EM_L))
export const hastes = moita('moita-pontuda-hastes', 'Duas hastes de folhas pontudas', CASAS, VERDE, porHastes)
export const oliva = moita('moita-pontuda-oliva', 'Moita pontuda oliva', CASAS, OLIVA, comDiscos(MOITAS))
export const outono = moita('moita-pontuda-outono', 'Moita pontuda de outono', CASAS, OUTONO, comDiscos(MOITAS))
export const geada = moita('moita-pontuda-geada', 'Moita pontuda com geada', CASAS, GEADA, comDiscos(MOITAS, 1.8))

export const paleta: readonly Rgb[] = [...VERDE, ...OLIVA, ...OUTONO, ...GEADA]
