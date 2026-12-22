/**
 * NEVE COM CISCO (22/12/2026): a neve de baixo do pinheiro, com o graveto e a agulha que caíram em cima dela. A Neve de
 * antes não tem nada caído.
 */
import { fbm, passoSuave, rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import type { Sorte } from './_chaoDeCaverna'
import { CASAS, chaoVelho, fio, formaDaPeca, PERFIS, type CorDoChao, type Fio, type Peca, type Perfil } from './_pisosGastos'
import { caco, entre, escolher, largo, manto, sombraDoCaco, type Manto } from './_nevesDeChao'

/** A agulha do pinheiro: a mesma grossura quase até o fim, e a ponta fina. São as 32 medidas do fio e a folga de duas. */
const AGULHA: Perfil = Float32Array.from({ length: 34 }, (_, i) => {
  const t = Math.min(1, i / 32)
  return Math.min(1, t * 10 + 0.4) * Math.min(1, (1 - t) * 2.4) ** 0.75
})

/** Uma camada de cisco: a de cima, solta na neve, ou a de baixo, já meio coberta. */
interface Camada {
  readonly tons: readonly Rgb[]
  readonly alfa: readonly [number, number]
  readonly altura: number
  readonly forca: number
}

interface Nevada {
  readonly manto: Manto
  readonly cima: Camada
  readonly baixo: Camada
  readonly sombra: Rgb
  /** Quantos ciscos por casa, em média, na camada de cima. */
  readonly porCasa: number
  /** Quanto cisco cai na clareira, de 0 (nenhum) a 1 (tanto quanto no ninho). */
  readonly naClareira: number
  /** De quantos ciscos é um punhado. Na rala são poucos: ali cada fieira comprida se achava de novo a cada 8 casas. */
  readonly punhado: readonly [number, number]
}

/** Um cisco no lugar: agulhas aos pares, vírgula, casquinha, graveto ou raminho de pinheiro. */
function cisco(n: Nevada, c: Camada, sorte: Sorte, x: number, y: number, rumo: number): Peca[] {
  const tom = escolher(sorte, c.tons)
  const base = { x, y, alfa: entre(sorte, c.alfa[0], c.alfa[1]), dobra: 0.05, altura: c.altura, forca: c.forca, sombra: n.sombra, pe: tom, ponta: tom } satisfies Partial<Fio>
  const qual = sorte()
  if (qual < 0.46) {
    // As agulhas do pinheiro caem aos pares, presas no pé, e entortam para o mesmo lado.
    const comprimento = entre(sorte, 0.13, 0.3)
    const abre = entre(sorte, 0.08, 0.3)
    const curva = entre(sorte, -0.28, 0.28)
    const agulha = (vira: number, parte: number): Peca => fio({ ...base, rumo: rumo + vira, comprimento: comprimento * parte, meiaLargura: entre(sorte, 0.0075, 0.0098), curva: curva + entre(sorte, -0.05, 0.05), perfil: AGULHA })
    return sorte() < 0.75 ? [agulha(-abre / 2, 1), agulha(abre / 2, entre(sorte, 0.75, 1))] : [agulha(0, 1)]
  }
  if (qual < 0.7) return [fio({ ...base, rumo, comprimento: entre(sorte, 0.05, 0.13), meiaLargura: entre(sorte, 0.01, 0.017), curva: entre(sorte, -0.4, 0.4), perfil: PERFIS.lamina })]
  if (qual < 0.88) {
    const raio = entre(sorte, 0.014, 0.036)
    const contorno = largo(sorte, 4 + Math.floor(sorte() * 2), raio, raio * entre(sorte, 0.45, 0.8), rumo)
    const casca = caco(x, y, contorno, { cor: tom, alfa: base.alfa, some: 0.25, para: rumo })
    return c.forca > 0 ? [sombraDoCaco(x, y, contorno, n.sombra, c.forca, c.altura), casca] : [casca]
  }
  const comprimento = entre(sorte, 0.18, 0.34)
  const curva = entre(sorte, -0.18, 0.18)
  const haste = fio({ ...base, rumo, comprimento, meiaLargura: entre(sorte, 0.0095, 0.013), curva, perfil: PERFIS.farpa })
  /** Um ponto da haste, de 0 (o pé) a 1. */
  const naHaste = (t: number): readonly [number, number] => {
    const lado = curva * comprimento * t * t
    return [x + Math.cos(rumo) * comprimento * t - Math.sin(rumo) * lado, y + Math.sin(rumo) * comprimento * t + Math.cos(rumo) * lado]
  }
  if (qual < 0.945) {
    const [gx, gy] = naHaste(entre(sorte, 0.35, 0.6))
    return [haste, fio({ ...base, x: gx, y: gy, rumo: rumo + (sorte() < 0.5 ? -1 : 1) * entre(sorte, 0.5, 0.95), comprimento: comprimento * entre(sorte, 0.28, 0.48), meiaLargura: 0.0085, curva: entre(sorte, -0.2, 0.2), perfil: PERFIS.farpa })]
  }
  // O raminho: agulhas dos dois lados da haste, deitadas para a ponta.
  const agulhas = 7 + Math.floor(sorte() * 5)
  return [
    haste,
    ...Array.from({ length: agulhas }, (_, i) => {
      const t = 0.12 + (0.86 * (i + sorte() * 0.6)) / agulhas
      const [gx, gy] = naHaste(t)
      return fio({ ...base, x: gx, y: gy, rumo: rumo + curva * t * 2 + (i % 2 === 0 ? 1 : -1) * entre(sorte, 0.45, 0.85), comprimento: entre(sorte, 0.09, 0.14) * (1.1 - 0.5 * t), meiaLargura: 0.0075, curva: entre(sorte, -0.2, 0.2), perfil: AGULHA })
    }),
  ]
}

/** O cisco inteiro de uma camada: punhados, fieiras que o vento varreu e uns soltos. */
function varrer(n: Nevada, c: Camada, semente: number, porCasa: number): Peca[] {
  const s = n.manto.semente
  /** Onde o cisco se junta, de 0 (neve limpa) a 1. */
  const junto = (x: number, y: number): number => passoSuave(-0.12, 0.2, fbm(x / CASAS, y / CASAS, 5, 2, s + 20))
  const sorte = sorteador(semente)
  const pecas: Peca[] = []
  const total = porCasa * CASAS * CASAS
  let postos = 0
  const por = (x: number, y: number, rumo: number): void => {
    pecas.push(...cisco(n, c, sorte, x, y, rumo))
    postos += 1
  }
  while (postos < total) {
    const [x, y] = [sorte() * CASAS, sorte() * CASAS]
    if (sorte() > n.naClareira + (1 - n.naClareira) * junto(x, y)) continue
    const qual = sorte()
    if (qual < 0.45) {
      const raio = entre(sorte, 0.14, 0.34)
      const quantos = Math.floor(entre(sorte, n.punhado[0], n.punhado[1]))
      for (let i = 0; i < quantos; i += 1) {
        const [a, longe] = [sorte() * Math.PI * 2, raio * Math.sqrt(sorte())]
        por(x + Math.cos(a) * longe, y + Math.sin(a) * longe, sorte() * Math.PI * 2)
      }
    } else if (qual < 0.8) {
      let rumo = sorte() * Math.PI * 2
      const vira = entre(sorte, -0.16, 0.16)
      let [px, py] = [x, y]
      const quantos = Math.floor(entre(sorte, n.punhado[0], n.punhado[1]) * 1.25)
      for (let i = 0; i < quantos; i += 1) {
        por(px + entre(sorte, -0.05, 0.05), py + entre(sorte, -0.05, 0.05), rumo + entre(sorte, -0.6, 0.6))
        const passo = entre(sorte, 0.06, 0.17)
        px += Math.cos(rumo) * passo
        py += Math.sin(rumo) * passo
        rumo += vira
      }
    } else por(x, y, sorte() * Math.PI * 2)
  }
  return pecas
}

const comCisco = (n: Nevada): CorDoChao =>
  chaoVelho({
    semente: n.manto.semente,
    grao: 0.012,
    fundo: manto(n.manto),
    pecas: () => [...varrer(n, n.baixo, n.manto.semente + 30, n.porCasa * 0.8), ...varrer(n, n.cima, n.manto.semente + 40, n.porCasa)],
  })

const NEVADA: Nevada = {
  manto: {
    semente: 6410,
    neve: rgb('#dee8f1'),
    lavagens: [{ cor: rgb('#c6d7e8'), nuvens: 4, oitavas: 3, de: -0.2, ate: 0.4, forca: 0.85, rumo: 0 }],
    acesa: rgb('#e4ecf3'),
    sombra: rgb('#bccbde'),
    lombos: 6,
    altura: 6,
    crosta: 0.018,
  },
  cima: { tons: ['#7a8fa0', '#8699a9', '#7a8fa0', '#8a9298', '#94918f', '#7b958f'].map(rgb), alfa: [0.8, 1], altura: 0.012, forca: 0.4 },
  baixo: { tons: ['#b4c4d3', '#aebfd0'].map(rgb), alfa: [0.6, 0.9], altura: 0, forca: 0 },
  sombra: rgb('#aebfd2'),
  porCasa: 12,
  naClareira: 0.06,
  punhado: [4, 12],
}
const RALA: Nevada = { ...NEVADA, manto: { ...NEVADA.manto, semente: 6420 }, porCasa: 5, punhado: [2, 6] }
const CHEIA: Nevada = { ...NEVADA, manto: { ...NEVADA.manto, semente: 6430 }, cima: { ...NEVADA.cima, alfa: [0.68, 0.88], forca: 0.2 }, baixo: { ...NEVADA.baixo, alfa: [0.5, 0.75] }, porCasa: 20, naClareira: 0.45 }

const NOME = 'Neve com cisco'
const GRUPO = 'neve-com-cisco'
const VIDA = { tom: [-4, -1, 2], luz: 0.012, moita: [-8, -6, -3], broto: [4, 3, 2], ralo: 0.25, meio: rgb('#d9e4ee') } as const

export const textura = formaDaPeca(GRUPO, NOME, 'neve-com-cisco', 'Média', comCisco(NEVADA), VIDA)
export const rala = formaDaPeca(GRUPO, NOME, 'neve-com-cisco-rala', 'Rala', comCisco(RALA), VIDA)
export const cheia = formaDaPeca(GRUPO, NOME, 'neve-com-cisco-cheia', 'Cheia', comCisco(CHEIA), { ...VIDA, ralo: 0.5 })
