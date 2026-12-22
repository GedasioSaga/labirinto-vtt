/**
 * NEVE EM CACOS DE TOM (22/12/2026): neve que nunca é de um tom só. Por cima do manto claro vão cacos chapados, um ou dois
 * tons mais escuros, uns por cima dos outros, em turmas de beira picotada; entre uma turma e outra, neve limpa.
 */
import { fbm, rgb, type Rgb } from '../ruido'
import { espalhar, sorteador } from '../espalhar'
import { CASAS, chaoVelho, formaDaPeca, type CorDoChao, type Peca } from './_pisosGastos'
import type { Sorte } from './_chaoDeCaverna'
import { borrao, caco, entre, escolher, largo, manto, pontudo, VENTO, type Manto, type Tinta } from './_nevesDeChao'

/** Uma demão de cacos: onde ela cai e de que tamanho eles são, em casas. */
interface Demao {
  readonly cores: readonly Rgb[]
  /** Distância entre dois cacos e o raio deles, da beira da mancha ao miolo. */
  readonly espaco: number
  readonly raio: readonly [number, number]
  /** De quanto o ruído precisa passar para ter caco: quanto maior, menos mancha. */
  readonly de: number
  readonly alfa: readonly [number, number]
  /** Quanto cada caco se desfaz para dentro da mancha, e quanto a beira dele entra e sai, em casas. */
  readonly some: readonly [number, number]
  readonly ruga: number
}

/** Um ponto da mancha: o lugar, o raio do caco, o quanto ele é miolo (0 = beira, 1 = miolo) e para que lado o miolo fica. */
interface Lugar {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly miolo: number
  readonly dentro: number
}
type Jeito = (sorte: Sorte, l: Lugar, tinta: Omit<Tinta, 'para'>) => Peca

interface Nevada {
  readonly manto: Manto
  /** Quantas manchas cabem no lado do ladrilho. */
  readonly manchas: number
  /** Da de baixo para a de cima. */
  readonly demaos: readonly Demao[]
  readonly jeito: Jeito
}

const lados = (sorte: Sorte): number => 4 + Math.floor(sorte() * 3)

/**
 * Na mata: firme do lado de FORA e desfeito para dentro. A beira fica picotada como folhagem, e o miolo não mostra um caco
 * cruzando o outro, que lia como vidro quebrado.
 */
const naMata: Jeito = (sorte, { x, y, raio, miolo, dentro }, tinta) => {
  const forma = sorte() < 0.75 - 0.6 * miolo ? pontudo(sorte, raio * 1.25, raio * entre(sorte, 0.5, 0.75), dentro + Math.PI + entre(sorte, -0.9, 0.9)) : largo(sorte, lados(sorte), raio, raio * entre(sorte, 0.55, 0.85), sorte() * Math.PI)
  return caco(x, y, forma, { ...tinta, para: dentro + entre(sorte, -0.6, 0.6) })
}
/** No campo o vento manda: a placa é firme de onde ele vem e se desfaz para onde ele vai. */
const noCampo: Jeito = (sorte, { x, y, raio }, tinta) => caco(x, y, largo(sorte, lados(sorte), raio, raio * entre(sorte, 0.3, 0.6), VENTO + entre(sorte, -0.4, 0.4)), { ...tinta, para: VENTO + entre(sorte, -0.7, 0.7) })
/** Sem canto nenhum, para o campo aberto em que o picotado cansa. */
const mole: Jeito = (sorte, { x, y, raio }, tinta) => borrao(x, y, raio, raio * entre(sorte, 0.4, 0.65), { ...tinta, para: VENTO + entre(sorte, -0.7, 0.7) })

/** A distância em que a subida da mancha é medida, em casas. */
const PASSO_DA_MANCHA = 0.06
/** Do fio da beira ao miolo, no ruído da mancha. */
const MIOLO = 0.22

/** Uma demão: cacos por toda a mancha, miúdos na beira e largos no miolo. */
function demao(n: Nevada, d: Demao, semente: number): Peca[] {
  const s = n.manto.semente
  const mancha = (x: number, y: number): number => {
    const [u, v] = [x / CASAS, y / CASAS]
    const torce = fbm(u, v, n.manchas * 2, 2, s + 21) * 0.05
    return fbm(u + torce, v - torce, n.manchas, 3, s + 20, 0.55)
  }
  const espaco = d.espaco / CASAS
  const { pontos } = espalhar({ semente, dardos: Math.round(5 / (espaco * espaco)), grade: Math.min(64, Math.floor(1 / espaco)), raio: () => espaco / 2, fica: () => true, distanciaMinima: () => espaco })
  const sorte = sorteador(semente + 1)
  return pontos.flatMap((p) => {
    const [x, y] = [p.x * CASAS, p.y * CASAS]
    const aqui = mancha(x, y)
    const fundo = (aqui - d.de) / MIOLO
    if (fundo < -0.18 * p.a) return []
    const miolo = Math.min(1, Math.max(0, fundo)) ** 0.7
    const raio = (d.raio[0] + (d.raio[1] - d.raio[0]) * miolo) * entre(sorte, 0.7, 1.25)
    const dentro = Math.atan2(mancha(x, y + PASSO_DA_MANCHA) - aqui, mancha(x + PASSO_DA_MANCHA, y) - aqui)
    return [n.jeito(sorte, { x, y, raio, miolo, dentro }, { cor: escolher(sorte, d.cores), alfa: entre(sorte, d.alfa[0], d.alfa[1]), some: entre(sorte, d.some[0], d.some[1]), ruga: d.ruga })]
  })
}

const emCacos = (n: Nevada): CorDoChao =>
  chaoVelho({
    semente: n.manto.semente,
    grao: 0.012,
    fundo: manto(n.manto),
    pecas: () => n.demaos.flatMap((d, i) => demao(n, d, n.manto.semente + 30 + i * 10)),
  })

const NEVE = { neve: rgb('#dce7f0'), acesa: rgb('#e4ecf3'), sombra: rgb('#bccbde'), crosta: 0.018 } as const
const COVA = { cor: rgb('#cfdceb'), oitavas: 3, de: -0.3, ate: 0.3, forca: 0.7, rumo: 0 } as const
const CLAROS = ['#c3d4e5', '#bfd0e4', '#c7d5e8'].map(rgb)
const FUNDOS = ['#aec2d8', '#aebfda'].map(rgb)

const MIUDOS: Nevada = {
  manto: { ...NEVE, semente: 6310, lavagens: [{ ...COVA, nuvens: 4 }], lombos: 6, altura: 6 },
  manchas: 5,
  jeito: naMata,
  demaos: [
    { cores: CLAROS, espaco: 0.19, raio: [0.12, 0.34], de: 0.02, alfa: [0.5, 0.75], some: [0.55, 1], ruga: 0.035 },
    { cores: FUNDOS, espaco: 0.17, raio: [0.08, 0.24], de: 0.13, alfa: [0.5, 0.75], some: [0.55, 1], ruga: 0.03 },
  ],
}
const GRANDES: Nevada = {
  manto: { ...NEVE, semente: 6320, lavagens: [{ ...COVA, nuvens: 3 }], lombos: 5, altura: 6 },
  manchas: 3,
  jeito: noCampo,
  demaos: [
    { cores: CLAROS, espaco: 0.42, raio: [0.26, 0.78], de: 0, alfa: [0.55, 0.8], some: [0.8, 1.1], ruga: 0.12 },
    { cores: FUNDOS, espaco: 0.36, raio: [0.16, 0.5], de: 0.1, alfa: [0.5, 0.75], some: [0.8, 1.1], ruga: 0.1 },
  ],
}
const LUAR: Nevada = {
  ...MIUDOS,
  manto: { semente: 6330, neve: rgb('#9aaac6'), lavagens: [{ ...COVA, cor: rgb('#8b9bbb'), nuvens: 4 }], acesa: rgb('#afbdd6'), sombra: rgb('#7b8bb0'), lombos: 6, altura: 6, crosta: 0.018 },
  demaos: [
    { ...MIUDOS.demaos[0], cores: ['#8797b9', '#8293b6', '#8999bb', '#908fb7'].map(rgb) },
    { ...MIUDOS.demaos[1], cores: ['#7a8ab0', '#7e8db2', '#8683ae'].map(rgb) },
  ],
}

const MOLES: Nevada = {
  manto: { ...NEVE, semente: 6340, lavagens: [{ ...COVA, nuvens: 3 }], lombos: 5, altura: 6 },
  manchas: 3,
  jeito: mole,
  demaos: [
    { cores: CLAROS, espaco: 0.42, raio: [0.35, 1], de: 0, alfa: [0.4, 0.6], some: [0.6, 1], ruga: 0.6 },
    { cores: FUNDOS, espaco: 0.4, raio: [0.2, 0.62], de: 0.1, alfa: [0.4, 0.6], some: [0.6, 1], ruga: 0.6 },
  ],
}

const NOME = 'Neve em cacos'
const GRUPO = 'neve-de-cacos'
const VIDA = { tom: [-4, -1, 2], luz: 0.012, moita: [-8, -6, -3], broto: [4, 3, 2], ralo: 0.15 } as const

export const textura = formaDaPeca(GRUPO, NOME, 'neve-de-cacos', 'Miúdos, de mata', emCacos(MIUDOS), { ...VIDA, meio: rgb('#d8e4ee') })
export const grandes = formaDaPeca(GRUPO, NOME, 'neve-de-cacos-grandes', 'Grandes, de campo', emCacos(GRANDES), { ...VIDA, meio: rgb('#d8e4ee') })
export const manchas = formaDaPeca(GRUPO, NOME, 'neve-de-cacos-manchas', 'Manchas moles', emCacos(MOLES), { ...VIDA, meio: rgb('#d8e4ee') })
export const luar = formaDaPeca(GRUPO, NOME, 'neve-de-cacos-luar', 'Luar', emCacos(LUAR), { ...VIDA, meio: rgb('#98a8c5') })
