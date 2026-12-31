/**
 * AS PEÇAS DE ANTES QUE GANHARAM COR E ESTRAGO (31/12/2026): o arame farpado, a barreira, o armário de ferro, o gerador, o ouriço, o cadinho e o
 * guindaste de torre. A de fábrica é o desenho de sempre, pixel por pixel. A cor escolhida entra no lugar da tinta dele, na mesma proporção de
 * claro e escuro; a gasta passa o tempo por cima de cada peça; a destruída corta ou tira pedaços e põe o estrago.
 */
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import { rgb, type Rgb } from '../../../ruido'
import { tomDoMeio, type IdDoMaterial } from '../../materiais'
import type { Pincel } from '../apoioDaLoja'
import { FERRUGEM, puxar } from '../apoioDaTransmissao'
import { montarArameFarpado } from '../arameFarpado'
import { montarArmarioDeFerro } from '../armarioDeFerro'
import { montarBarreiraDeConcreto } from '../barreiraDeConcreto'
import { montarCadinhoVazio } from '../cadinhoDeFundicao'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { barra, cadeia, capsula, menos, poligono, type Forma, type Ponto } from '../formas'
import { montarGerador } from '../gerador'
import { montarGuindasteDeTorreVazio } from '../guindasteDeTorre'
import type { Cena, MaterialDaPeca } from '../motor'
import { montarOuricoAntitanque } from '../ouricoAntitanque'
import { FULIGEM, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { CONCRETO_SUJO, encardido } from './apoio'
import { dentesDeConcreto } from './defesa'

type Passo = (c: ContextoDoMovel, cena: Cena) => void

const soma = ([r, g, b]: Rgb): number => r + g + b
const mesma = (a: Rgb, b: Rgb): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
const vezesACor = ([r, g, b]: Rgb, k: number): Rgb => [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)]

/** A cor escolhida no lugar da tinta do desenho. `tintas`: a 1ª é a que ela substitui; as outras são a mesma tinta na sombra. */
const comCor = (lugar: string, padrao: IdDoMaterial, tintas: readonly Rgb[]): Passo => ({ m }, cena) => {
  const cor: MaterialDaPeca | undefined = m[lugar]
  if (cor === undefined || mesma(cor.rgb, materialDaPeca(padrao).rgb)) return
  cena.partes.forEach((p, i) => {
    if (tintas.some((t) => mesma(t, p.mat.rgb))) cena.partes[i] = { ...p, mat: { ...p.mat, rgb: cor.rgb }, base: vezesACor(cor.rgb, soma(p.base) / soma(tintas[0])) }
  })
  // O escuro em que o fundo é levantado vem da tinta: com o de antes, a junta do armário vermelho saía verde.
  if (cena.corDoPiso !== undefined) cena.corDoPiso = vezesACor(cor.rgb, soma(cena.corDoPiso) / soma(tintas[0]))
}

/** Passa o pincel por cima da textura de cada peça. */
const passar = (pincel: Pincel): Passo => (_c, cena) => cena.partes.forEach((p, i) => {
  cena.partes[i] = { ...p, tex: (u, v, x, y, peca, s, escala) => { p.tex?.(u, v, x, y, peca, s, escala); pincel(x, y, s, 0, true) } }
})
/** Apaga o que o desenho pinta aceso (`s[4]`): na cabine do guindaste largado sobra o vidro escuro. */
const apagar: Passo = passar((_x, _y, s) => {
  if (s[4] <= 0) return
  puxar(s, VIDRO_ESCURO, 0.84)
  s[4] = 0
})
/** Banha a tinta de todas as peças: é dela que a vista 3/4 tira a cor da frente. */
const banhar = (cor: Rgb, quanto: number): Passo => (_c, cena) => {
  const banhada = ([r, g, b]: Rgb): Rgb => [r + (cor[0] - r) * quanto, g + (cor[1] - g) * quanto, b + (cor[2] - b) * quanto]
  cena.partes.forEach((p, i) => { cena.partes[i] = { ...p, mat: { ...p.mat, rgb: banhada(p.mat.rgb) }, base: banhada(p.base) } })
}

/** Tira do desenho, e da sombra dele, o que cai dentro da forma. */
const cortar = (vao: (c: ContextoDoMovel) => Forma): Passo => (c, cena) => {
  const f = vao(c)
  cena.partes.forEach((p, i) => { cena.partes[i] = { ...p, forma: menos(p.forma, f) } })
  cena.sombras.forEach((s, i) => { cena.sombras[i] = { ...s, forma: menos(s.forma, f) } })
}

/** Tira as peças destes materiais: o que foi levado ou queimou. */
const semAs = (materiais: readonly Rgb[]): Passo => (_c, cena) => {
  const ficam = cena.partes.filter((p) => !materiais.some((cor) => mesma(cor, p.mat.rgb)))
  cena.partes.splice(0, cena.partes.length, ...ficam)
}

const montada = (montar: MontarMovel, ...passos: readonly Passo[]): MontarMovel => (c, cena) => {
  montar(c, cena)
  for (const passo of passos) passo(c, cena)
}
const parada = (inteira: MontarMovel): VersaoDaMaquina => ({ inteira, mexe: null, vapor: null })

const VIDRO_ESCURO: Rgb = [0x2f, 0x36, 0x3a]
const FERRO_TORTO: MaterialDaPeca = { classe: 'metal', rgb: FERRUGEM }
const ESCURO: MaterialDaPeca = { classe: 'liso', rgb: [0x2a, 0x27, 0x26] }

/** O ponto do trecho que se estica: `u` ao comprido, `v` de través, trocados no trecho em pé. */
const noTrecho = ({ w, h }: ContextoDoMovel) => (u: number, v: number): Ponto => (w >= h ? [u, v] : [v, u])

// ---------- o arame farpado ----------

const ARAME: Rgb = [0x9d, 0x9f, 0x9c]
const corDoArame = comCor('corpo', 'inox', [ARAME])
/** Cortado no meio: o vão torto por onde passa um corpo, e as pontas de arame soltas dos dois lados. */
const vaoDoArame = (c: ContextoDoMovel): Forma => {
  const [r, em] = [Math.min(c.w, c.h) / 2, noTrecho(c)]
  return poligono([em(-r * 0.9, -r * 1.2), em(r * 0.7, -r * 1.2), em(r * 1.05, r * 1.2), em(-r * 0.6, r * 1.2)])
}
const pontasSoltas: Passo = (c, cena) => {
  const [r, em] = [Math.min(c.w, c.h) / 2, noTrecho(c)]
  const fios: readonly (readonly Ponto[])[] = [
    [[-0.84, -0.6], [-0.5, -0.74], [-0.24, -0.5], [-0.3, -0.2]], [[-0.7, 0.2], [-0.4, 0.4], [-0.44, 0.7]], [[0.86, -0.3], [0.52, -0.4], [0.36, -0.12], [0.56, 0.08]], [[1, 0.62], [0.66, 0.8], [0.34, 0.6]],
  ]
  for (const [i, fio] of fios.entries()) cena.partes.push(c.peca(cadeia(fio.map(([u, v]) => em(u * r, v * r)), 0.75), { classe: 'metal', rgb: ARAME }, { tabua: 0, bisel: 0.5, contorno: 0.34, metal: 0.5, semente: 700 + i, projeta: { dist: 1, forca: 0.34, suave: 0.6 } }))
}

// ---------- a barreira ----------

const CONCRETO: Rgb = [0xae, 0xaa, 0xa1]
const corDoConcreto = comCor('corpo', 'granito', [CONCRETO])
const risco = (c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto[], r: number, semente: number): void => {
  const [mu, mv, em] = [Math.max(c.w, c.h) / 2, Math.min(c.w, c.h) / 2, noTrecho(c)]
  cena.partes.push({ ...c.peca(cadeia(pontos.map(([u, v]) => em(u * mu, v * mv)), r), ESCURO, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.78, semente }), decalque: true })
}
/** As rachaduras de través, só no topo: na 3/4 ele sobe, e o que passasse dele ficaria no ar. */
const lascas: Passo = (c, cena) => {
  for (const [i, pontos] of ([[[-0.62, -0.38], [-0.6, -0.12], [-0.65, 0.06], [-0.61, 0.38]], [[-0.1, 0.38], [-0.07, 0.12], [-0.12, -0.1]], [[0.72, -0.38], [0.68, -0.1], [0.74, 0.12], [0.7, 0.38]]] as const).entries()) risco(c, cena, pontos, 0.7, 710 + i)
}
const mordidas = (c: ContextoDoMovel): Forma => {
  const [mu, mv, em] = [Math.max(c.w, c.h) / 2, Math.min(c.w, c.h) / 2, noTrecho(c)]
  const mordida = (u: number, lado: number, r: number): Forma => poligono([em(u * mu - r, lado * mv * 1.1), em(u * mu - r * 0.5, lado * (mv - r * 0.5)), em(u * mu + r * 0.2, lado * (mv - r * 0.7)), em(u * mu + r, lado * mv * 1.1)])
  const todas = [mordida(-0.3, -1, 6), mordida(0.5, -1, 4.4), mordida(-0.78, 1, 5), mordida(0.06, 1, 7), mordida(0.84, 1, 4.6)]
  return { b: [-c.hw, -c.hh, c.hw, c.hh], d: (x, y) => Math.min(...todas.map((f) => f.d(x, y))) }
}
/** De quanto o vão foge do meio, em meias funduras: o meio de cada faixa do bloco é o que diz à 3/4 de quem é a frente. */
const FORA_DO_MEIO = 1.5
const noVao = (c: ContextoDoMovel) => {
  const [m, em] = [Math.min(c.w, c.h) / 2, noTrecho(c)]
  return { m, em: (u: number, v: number): Ponto => em(u + m * FORA_DO_MEIO, v) }
}
const vaoDaBarreira = (c: ContextoDoMovel): Forma => {
  const { m, em } = noVao(c)
  return poligono([em(-m * 0.7, -m * 1.2), em(m * 0.2, -m * 1.2), em(m * 0.5, -m * 0.5), em(m * 0.24, 0), em(m * 0.84, m * 0.5), em(m * 0.6, m * 1.2), em(-m * 0.5, m * 1.2), em(-m * 0.2, m * 0.4), em(-m * 0.74, -m * 0.1), em(-m * 0.36, -m * 0.6)])
}
/** O vão: os vergalhões que ainda ligam os dois pedaços e o concreto esfarelado no chão. */
const vergalhoes: Passo = (c, cena) => {
  const { m, em } = noVao(c)
  const farelo: readonly (readonly [number, number, number])[] = [[-0.1, -0.7, 2.6], [0.06, 0.1, 3.4], [0.3, 0.74, 2.8], [-0.3, 0.5, 2], [-0.06, 0.9, 2.2]]
  for (const [i, [u, v, r]] of farelo.entries()) {
    const f = poligono([em(u * m - r, v * m - r * 0.4), em(u * m + r * 0.3, v * m - r), em(u * m + r, v * m + r * 0.3), em(u * m - r * 0.2, v * m + r * 0.8)])
    cena.partes.push(c.peca(f, { classe: 'pedra', pedra: 'granito', rgb: CONCRETO }, { tabua: 0, bisel: 0.8, contorno: 0.34, tom: 0.86 + 0.08 * (i % 3), semente: 720 + i, projeta: { dist: 1, forca: 0.3 } }))
  }
  for (const [i, v] of [-0.42, 0.02, 0.44].entries()) {
    cena.partes.push(c.peca(cadeia([em(-m * 0.9, v * m), em(-m * 0.1, (v + 0.12 * (i - 1)) * m), em(m * 0.9, (v - 0.06) * m)], 0.8), FERRO_TORTO, { tabua: 0, bisel: 0.6, contorno: 0.34, metal: 0.24, semente: 730 + i, projeta: { dist: 1.2, forca: 0.32 } }))
  }
}

// ---------- o armário de ferro ----------

const PINTURA_DO_ARMARIO: readonly Rgb[] = [[0x76, 0x7c, 0x64], [0x3f, 0x42, 0x37]]
const corDoArmario = comCor('pintura', 'musgo', PINTURA_DO_ARMARIO)
/** O que estava em cima e trancado: a lona, as correias, o capacete e o latão dos cadeados. */
const DO_DONO: readonly Rgb[] = [[0xa9, 0x9e, 0x7c], [0x5a, 0x5c, 0x45], [0x5f, 0x66, 0x47], [0xa8, 0x8f, 0x55]]
/** O tampo amassado e aberto num canto, e a porta arrancada largada por cima. */
const arrombado: Passo = (c, cena) => {
  const { hw, hh, peca: P } = c
  cena.partes.push(P(poligono([[-hw * 0.86, -hh * 0.5], [-hw * 0.5, -hh * 0.72], [-hw * 0.36, -hh * 0.1], [-hw * 0.52, hh * 0.5], [-hw * 0.8, hh * 0.34]]), ESCURO, { tabua: 0, bisel: 0.6, contorno: 0.4, recesso: { k: 1.4, forca: 0.4 }, semente: 740 }))
  const [ux, uy] = [Math.cos(0.3), Math.sin(0.3)]
  const naPorta = (a: number, b: number): Ponto => [hw * 0.3 + (a * ux - b * uy) * hw * 0.52, (a * uy + b * ux * 0.9) * hw * 0.52]
  const folha = (a0: number, b0: number, a1: number, b1: number): Forma => poligono([naPorta(a0, b0), naPorta(a1, b0), naPorta(a1, b1), naPorta(a0, b1)])
  const tinta: MaterialDaPeca = { classe: 'metal', rgb: PINTURA_DO_ARMARIO[0] }
  cena.partes.push(P(folha(-1, -0.34, 1, 0.34), tinta, { tabua: 0, bisel: 1, contorno: 0.4, metal: 0.25, tom: 1.12, semente: 741, projeta: { dist: 2.4, forca: 0.42, suave: 1.2 } }))
  for (const [i, a] of [-0.76, -0.62, -0.48, 0.36, 0.5, 0.64].entries()) cena.partes.push(P(folha(a, -0.2, a + 0.06, 0.2), { classe: 'liso', rgb: PINTURA_DO_ARMARIO[1] }, { tabua: 0, bisel: 0, contorno: 0, semente: 742 + i }))
}

// ---------- o gerador ----------

const OLIVA: readonly Rgb[] = [[0x5e, 0x64, 0x47], [0x56, 0x5c, 0x3f], [0x3b, 0x3e, 0x33]]
const corDoGerador = comCor('pintura', 'musgo', OLIVA)
/** O letreiro e o vidro dos mostradores, que o fogo levou. */
const DO_FOGO: readonly Rgb[] = [[0xd4, 0xcc, 0xa8], [0xd6, 0xd0, 0xbb]]
/** O desenho dele é feito em 84 x 56 px, e o menor dos dois lados manda. */
const queimado: Passo = (c, cena) => {
  const k = Math.min(c.w / 84, c.h / 56)
  const no = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([x, y]): Ponto => [x * k, y * k])
  const rombo: readonly Ponto[] = [[-4, -9], [2, -7], [3, -12], [8, -8], [6, -2], [10, 2], [3, 1], [-1, 5], [-3, 0], [-8, -2], [-3, -5]]
  cena.partes.push(c.peca(poligono(no(rombo.map(([x, y]): Ponto => [x * 1.22, y * 1.22]))), { classe: 'metal', rgb: FERRUGEM }, { tabua: 0, bisel: 1, contorno: 0.4, metal: 0.2, semente: 750 }))
  cena.partes.push(c.peca(poligono(no(rombo)), ESCURO, { tabua: 0, bisel: 0.4, contorno: 0.4, recesso: { k: 1.6, forca: 0.4 }, semente: 751 }))
  for (const [i, fio] of ([[[-3, -4], [1, -2], [0, 2]], [[5, -6], [3, -3], [6, -1]]] as const).entries()) cena.partes.push(c.peca(cadeia(no(fio), 0.7 * k), FERRO_TORTO, { bisel: 0.4, contorno: 0.3, semente: 752 + i }))
}

// ---------- o ouriço ----------

/** A cantoneira, a chapa do meio e os parafusos: o mesmo ferro em três tons. */
const ACO_DO_OURICO: readonly Rgb[] = [0.96, 1.04, 1.12].map((tom) => rgb(tomDoMeio('ferro', tom)))
const corDoOurico = comCor('corpo', 'ferro', ACO_DO_OURICO)
/** O braço que aponta para baixo à direita saiu: ele está no chão, do lado. */
const RUMO_DO_BRACO = -1.32 + (2 * Math.PI) / 3
const bracoQuebrado = ({ hw, hh }: ContextoDoMovel): Forma => barra(Math.cos(RUMO_DO_BRACO) * hw * 0.4, Math.sin(RUMO_DO_BRACO) * hh * 0.4, Math.cos(RUMO_DO_BRACO) * hw * 1.3, Math.sin(RUMO_DO_BRACO) * hh * 1.3, Math.min(hw, hh) * 0.5)
const bracoNoChao: Passo = (c, cena) => {
  const { hw, hh } = c
  const larg = Math.min(c.w, c.h) * 0.094
  const ferro: MaterialDaPeca = { classe: 'metal', rgb: ACO_DO_OURICO[0] }
  cena.sombras.push({ forma: capsula(hw * 0.5, hh * 0.86, hw * 0.92, hh * 0.3, larg * 0.6), z: 2, forca: 0.3 })
  cena.partes.push(c.peca(barra(hw * 0.46, hh * 0.86, hw * 0.92, hh * 0.24, larg), ferro, { tabua: 0, bisel: 0.7, contorno: 0.36, metal: 0.22, tom: 0.9, semente: 760, projeta: { dist: 1, forca: 0.3 } }))
  cena.partes.push(c.peca(barra(hw * 0.49, hh * 0.9, hw * 0.95, hh * 0.28, 1.4), ferro, { tabua: 0, bisel: 0.5, contorno: 0.2, metal: 0.4, tom: 1.2, semente: 761 }))
}

// ---------- o cadinho e o guindaste ----------

/** A trinca que desce da beira ao fundo do pote frio. A régua do pote é o menor lado da pegada. */
const trincaDoPote: Passo = (c, cena) => {
  const k = Math.min(c.w, c.h) / 112
  for (const [i, pontos] of ([[[-34, -26], [-22, -20], [-25, -8], [-10, -3], [-14, 10], [0, 16]], [[-22, -20], [-12, -26]], [[-10, -3], [4, -8], [12, -2]]] as const).entries()) {
    cena.partes.push(c.peca(cadeia(pontos.map(([x, y]): Ponto => [x * k, y * k]), (i === 0 ? 1.7 : 1.1) * k), ESCURO, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.9, semente: 770 + i }))
  }
}

const velhice = (quanto: number, n: number): Passo => passar(encardido(quanto, n))

/** A de fábrica de cada uma, com a cor. O cadinho e o guindaste já tinham a deles. */
export const DE_ANTES_COM_COR = {
  arameFarpado: montada(montarArameFarpado, corDoArame),
  barreiraDeConcreto: montada(montarBarreiraDeConcreto, corDoConcreto),
  armarioDeFerro: montada(montarArmarioDeFerro, corDoArmario),
  gerador: montada(montarGerador, corDoGerador),
  ouricoAntitanque: montada(montarOuricoAntitanque, corDoOurico),
} as const satisfies Readonly<Partial<Record<TipoMobilia, MontarMovel>>>

export const ESTRAGOS_DAS_DE_ANTES = {
  arameFarpado: {
    enferrujado: parada(montada(montarArameFarpado, corDoArame, banhar(FERRUGEM, 0.5), velhice(1, 41))),
    cortado: parada(montada(montarArameFarpado, cortar(vaoDoArame), pontasSoltas, corDoArame, velhice(0.6, 42))),
  },
  barreiraDeConcreto: {
    dentes: parada(montada(dentesDeConcreto.dentes.inteira, comCor('corpo', 'granito', [CONCRETO_SUJO]))),
    lascada: parada(montada(montarBarreiraDeConcreto, cortar(mordidas), corDoConcreto, velhice(0.45, 43), lascas)),
    partida: parada(montada(montarBarreiraDeConcreto, cortar(vaoDaBarreira), vergalhoes, corDoConcreto, velhice(0.45, 44), lascas)),
  },
  armarioDeFerro: {
    enferrujado: parada(montada(montarArmarioDeFerro, corDoArmario, banhar(FERRUGEM, 0.2), velhice(1, 45))),
    arrombado: parada(montada(montarArmarioDeFerro, semAs(DO_DONO), arrombado, corDoArmario, banhar(FERRUGEM, 0.2), velhice(1, 46))),
  },
  gerador: {
    gasto: parada(montada(montarGerador, corDoGerador, banhar(FERRUGEM, 0.16), velhice(0.8, 47))),
    queimado: parada(montada(montarGerador, semAs(DO_FOGO), corDoGerador, banhar(FULIGEM, 0.6), velhice(0.8, 48), queimado)),
  },
  ouricoAntitanque: {
    enferrujado: parada(montada(montarOuricoAntitanque, corDoOurico, banhar(FERRUGEM, 0.45), velhice(1, 49))),
    partido: parada(montada(montarOuricoAntitanque, cortar(bracoQuebrado), bracoNoChao, corDoOurico, banhar(FERRUGEM, 0.2), velhice(1, 50))),
  },
  cadinhoDeFundicao: { rachado: parada(montada(montarCadinhoVazio, velhice(1, 51), trincaDoPote)) },
  guindasteDeTorre: { enferrujado: parada(montada(montarGuindasteDeTorreVazio, apagar, velhice(1, 52))) },
} as const satisfies Readonly<Partial<Record<TipoMobilia, VersoesDaMaquina>>>
