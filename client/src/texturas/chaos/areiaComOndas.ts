/**
 * AREIA COM ONDINHAS (22/12/2026): a areia que o vento penteou. A Areia de antes é lisa e a Duna tem uma onda larga na
 * diagonal. Como lê a 35% de zoom: um creme claro, com campos de escama fina que se desmancham em areia lisa.
 *
 * A ondinha é a soma de centenas de ondas quase iguais, cada uma num rumo um pouco diferente: onde elas se desencontram
 * a crista some, ou se parte em duas, como na areia de verdade. Desenhada risco por risco ela lia como arranhão. A crista
 * tem a luz de um lado e a sombra do outro, e a quina fica entre as duas. O campo de 2 a 4 casas é a vida do chão.
 */
import { fbm, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { chaoComCoisas, emNinhos, entre, escolher, formaDaPeca, ladosDoCaco, LADO, PERFIS, type Coisa, type CorDoChao, type Sorte } from './_terraAreiaEMata'

interface Areal {
  readonly semente: number
  readonly funda: Rgb
  readonly clara: Rgb
  /** A crista, do lado da luz e do lado da sombra. */
  readonly crista: Rgb
  readonly cova: Rgb
  readonly sombra: Rgb
  readonly graos: readonly Rgb[]
  readonly conchas: readonly Rgb[]
  /** As ondas de pé: a crista corre de cima para baixo. */
  readonly emPe: boolean
  /** Quantas cristas cabem no lado do ladrilho, e quanto a ondinha aparece. */
  readonly cristas: number
  readonly forca: number
  /** A lâmina de água que espelha o céu nas covas. Ausente = areia seca. */
  readonly agua?: Rgb
}

/**
 * Quanto as cristas inclinam e quanto cada onda foge do tamanho (`foge`) e do rumo (`abre`) das outras, em cristas por
 * ladrilho. Com o rumo mais solto a crista saía curta, e o campo acabava num corte de cima a baixo.
 */
const CRISTAS = { inclina: 4, foge: 4.8, abre: 4.6 } as const
/** O tremido da crista: quantas células de ruído no lado do ladrilho, e quanto ela sai do lugar, em ondas. */
const TREMIDO = { celulas: 22, forca: 0.55 } as const
/** Até onde a soma vai, para cada lado da onda do meio. */
const ALCANCE = 12
const RUMOS = ALCANCE * 2 + 1

/**
 * As ondas somadas em duas tabelas: uma por coluna do ladrilho e uma por linha. O ponto é a soma, rumo por rumo, das duas
 * multiplicadas: vinte e cinco contas no lugar de seiscentas.
 */
interface Ondas {
  readonly colunas: Float32Array
  readonly linhas: Float32Array
}

function somarOndas(semente: number, cristas: number): Ondas {
  const sorte = sorteador(semente)
  const colunas = new Float32Array(LADO * RUMOS * 2)
  const linhas = new Float32Array(LADO * RUMOS * 2)
  const giro = (Math.PI * 2) / LADO
  let total = 0
  for (let r = 0; r < RUMOS; r += 1) {
    const kx = CRISTAS.inclina + r - ALCANCE
    for (let i = 0; i < LADO; i += 1) {
      colunas[(i * RUMOS + r) * 2] = Math.cos(kx * i * giro)
      colunas[(i * RUMOS + r) * 2 + 1] = Math.sin(kx * i * giro)
    }
    for (let q = -ALCANCE; q <= ALCANCE; q += 1) {
      const ky = cristas + q
      const peso = Math.exp(-((r - ALCANCE) ** 2) / (2 * CRISTAS.abre ** 2) - q ** 2 / (2 * CRISTAS.foge ** 2)) * Math.sqrt(-2 * Math.log(1 - sorte()))
      const fase = sorte() * Math.PI * 2
      total += peso * peso
      for (let i = 0; i < LADO; i += 1) {
        linhas[(i * RUMOS + r) * 2] += peso * Math.cos(ky * i * giro + fase)
        linhas[(i * RUMOS + r) * 2 + 1] += peso * Math.sin(ky * i * giro + fase)
      }
    }
  }
  const k = 1 / Math.sqrt(total)
  for (let i = 0; i < linhas.length; i += 1) linhas[i] *= k
  return { colunas, linhas }
}

/** A ondinha no texel: 1 na luz da crista, -1 na sombra dela, 0 no liso. `treme`: quanto a crista sai do lugar, em ondas. */
function ondaEm(o: Ondas, x: number, y: number, treme: number): number {
  let re = 0
  let im = 0
  const c = x * RUMOS * 2
  const l = y * RUMOS * 2
  for (let r = 0; r < RUMOS * 2; r += 2) {
    const a = o.colunas[c + r]
    const b = o.colunas[c + r + 1]
    const d = o.linhas[l + r]
    const e = o.linhas[l + r + 1]
    re += a * d - b * e
    im += a * e + b * d
  }
  const solta = Math.atan2(im, re) / (Math.PI * 2) + treme
  const fase = solta - Math.round(solta)
  const luz = passoSuave(-0.5, -0.1, fase) * passoSuave(0.05, -0.05, fase)
  const sombra = passoSuave(-0.05, 0.07, fase) * passoSuave(0.45, 0.07, fase)
  return passoSuave(0.25, 1.35, Math.sqrt(re * re + im * im)) * (luz - sombra)
}

function pedrisco(a: Areal, sorte: Sorte, x: number, y: number, perto: number): Coisa {
  const raio = entre(sorte, 0.013, 0.028) * (0.8 + 0.8 * perto)
  return { x, y, alfa: 0.9, altura: 0.009, forca: 0.3, raio, lados: ladosDoCaco(sorte, 5, raio, 0.3), quinaGasta: 0.012, relevo: 0.12, cor: escolher(sorte, a.graos) }
}

function concha(a: Areal, sorte: Sorte, x: number, y: number): Coisa {
  const comprimento = entre(sorte, 0.08, 0.11)
  return { x, y, rumo: sorte() * Math.PI * 2, alfa: 1, altura: 0.013, forca: 0.4, perfil: PERFIS.leque, comprimento, meiaLargura: comprimento * 0.52, curva: 0, quina: 0, vies: 0, dobra: 0.07, nervura: 0.05, cor: escolher(sorte, a.conchas) }
}

function areal(a: Areal): CorDoChao {
  const s = a.semente
  let ondas: Ondas | null = null
  return chaoComCoisas({
    semente: s,
    grao: 0.03,
    sombra: a.sombra,
    fundo: (u, v) => {
      const c = misturar(a.funda, a.clara, passoSuave(-0.45, 0.45, fbm(u, v, 11, 3, s + 2)))
      const f = 1 + (valor(u * 256, v * 256, 256, s + 3) - 0.5) * 0.02
      const seca: Rgb = [c[0] * f, c[1] * f, c[2] * f]
      return a.agua === undefined ? seca : misturar(seca, a.agua, 0.45 * passoSuave(-0.05, 0.4, fbm(u, v, 11, 3, s + 6)))
    },
    onda: {
      crista: a.crista,
      cova: a.cova,
      em: (x, y) => {
        ondas ??= somarOndas(s + 1, a.cristas)
        const treme = TREMIDO.forca * fbm(x / LADO, y / LADO, TREMIDO.celulas, 2, s + 4)
        // O bloco da beira pede a primeira fileira do ladrilho seguinte, que é a do começo.
        const [nx, ny] = [x % LADO, y % LADO]
        return a.forca * (a.emPe ? ondaEm(ondas, ny, nx, treme) : ondaEm(ondas, nx, ny, treme))
      },
    },
    caidas: () => [
      ...emNinhos({ semente: s + 50, espaco: 1.2, quantas: [4, 12], raio: 0.42, fica: (_u, _v, sorteio) => sorteio < 0.85 }, (sorte, x, y, perto) => pedrisco(a, sorte, x, y, perto)),
      ...(a.conchas.length === 0 ? [] : emNinhos({ semente: s + 60, espaco: 1.7, quantas: [1, 0], raio: 0, fica: (_u, _v, sorteio) => sorteio < 0.7 }, (sorte, x, y) => concha(a, sorte, x, y))),
    ],
  })
}

const PRAIA: Areal = {
  semente: 9911,
  funda: rgb('#d6c494'),
  clara: rgb('#e0d0a3'),
  crista: rgb('#e9dcb4'),
  cova: rgb('#c5b183'),
  sombra: rgb('#a8946a'),
  graos: ['#b8a478', '#a8946c', '#c9b88f', '#e6d9b6'].map(rgb),
  conchas: ['#dccfb6', '#d9c2a9', '#d8b9a1'].map(rgb),
  emPe: false,
  cristas: 42,
  forca: 0.95,
}
const EM_PE: Areal = { ...PRAIA, semente: 9921, emPe: true }
/** O deserto: ouro, ondinha mais larga, sem concha. */
const DESERTO: Areal = {
  semente: 9931,
  funda: rgb('#cfa872'),
  clara: rgb('#dcb987'),
  crista: rgb('#e8ca9c'),
  cova: rgb('#bb925f'),
  sombra: rgb('#97754c'),
  graos: ['#a88252', '#99764a', '#c09c6b', '#e2c89d'].map(rgb),
  conchas: [],
  emPe: false,
  cristas: 32,
  forca: 1,
}
const MOLHADA: Areal = {
  semente: 9941,
  funda: rgb('#a08e66'),
  clara: rgb('#b2a179'),
  crista: rgb('#c5b691'),
  cova: rgb('#8c7c56'),
  sombra: rgb('#6d5f43'),
  graos: ['#7f704e', '#90815b', '#c6ba98'].map(rgb),
  conchas: ['#c9bca0', '#c3b093'].map(rgb),
  emPe: false,
  cristas: 44,
  forca: 0.76,
  agua: rgb('#b3ab93'),
}
const LARANJA: Areal = {
  semente: 9951,
  funda: rgb('#c08b59'),
  clara: rgb('#ce9c69'),
  crista: rgb('#deb380'),
  cova: rgb('#a97648'),
  sombra: rgb('#865b38'),
  graos: ['#95683f', '#a47546', '#d6b183'].map(rgb),
  conchas: [],
  emPe: false,
  cristas: 35,
  forca: 0.94,
}

const NOME = 'Areia com ondinhas'
const GRUPO = 'areia-com-ondas'

export const textura = formaDaPeca(GRUPO, NOME, 'areia-com-ondas', 'De praia', areal(PRAIA), { tom: [5, 2, -4], luz: 0.014, moita: [-7, -7, -7], broto: [4, 4, 4], meio: rgb('#dac99a'), ralo: 0.42 })
export const deserto = formaDaPeca(GRUPO, NOME, 'areia-com-ondas-deserto', 'De deserto', areal(DESERTO), { tom: [5, 1, -5], luz: 0.014, moita: [-7, -8, -7], broto: [4, 5, 5], meio: rgb('#d5b07c'), ralo: 0.42 })
export const molhada = formaDaPeca(GRUPO, NOME, 'areia-com-ondas-molhada', 'Molhada', areal(MOLHADA), { tom: [4, 2, -4], luz: 0.014, moita: [-11, -10, -8], broto: [5, 8, 11], meio: rgb('#aa9d79'), ralo: 0.45 })
export const laranja = formaDaPeca(GRUPO, NOME, 'areia-com-ondas-laranja', 'Laranja', areal(LARANJA), { tom: [4, 2, -3], luz: 0.014, moita: [-8, -7, -5], broto: [4, 5, 5], meio: rgb('#c69361'), ralo: 0.42 })
export const emPe = formaDaPeca(GRUPO, NOME, 'areia-com-ondas-em-pe', 'De praia, em pé', areal(EM_PE), { tom: [5, 2, -4], luz: 0.014, moita: [-7, -7, -7], broto: [4, 4, 4], meio: rgb('#dac99a'), ralo: 0.42 })
