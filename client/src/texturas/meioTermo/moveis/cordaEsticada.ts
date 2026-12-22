/**
 * CORDA ESTICADA de cima com volume (arte nova de 22/12/2026, item 16): a corda de cânhamo que liga dois pontos no ar. É
 * o corrimão da passarela, a amarra do barco, a linha de um telhado ao outro.
 *
 * Em cada ponta, uma argola de ferro na chapa: a corda passa por dentro dela, volta por cima, cruza sobre si mesma e
 * sobra um pedaço (a volta e meia). No meio ela cede: de cima a barriga quase não se vê na corda, e quem a conta é a
 * SOMBRA, que se afasta nas pontas, onde a corda está mais alta, e chega perto no meio.
 *
 * Como lê a 25% de zoom: um risco claro com um risco escuro ao lado, preso em dois botões escuros.
 *
 * Corre pelo lado maior da pegada. Mais comprida (de 1,5 a 8 casas), só o meio cresce: a grossura, as argolas e a volta
 * guardam o tamanho. Quem engrossa a corda é o lado menor. Sem material no painel. As outras versões moram em
 * `versoes/cordaEsticadaVersoes.ts`.
 */
import { hash, rgb } from '../../ruido'
import { tomDoMeio } from '../materiais'
import { criarCorda, entre, porCordaNoAr, porPeca, preso, type Corda, type PontoDaCorda } from './apoioDasCordas'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { anel, capsula, caixa, elipse, uniao, type Forma } from './formas'
import type { Cena, MaterialDaPeca } from './motor'

/** A altura das pontas, em casas, e quanto o meio cede. */
export const ALTURA_DA_CORDA_ESTICADA = 0.6
const BARRIGA = 0.32
/** O tamanho de partida, em casas. */
export const PEGADA_DA_CORDA_ESTICADA = [4, 0.3] as const
/** A corda tem 0,082 casa de grossura. */
const RAIO_DA_ESTICADA = 2.3
const ESPACO_DA_ESTICADA = 4.3
/** O quanto a grossura acompanha o lado menor da pegada, e o vão mínimo de cada ponta até o meio (px). */
const MENOR_ESCALA = 0.45
const MAIOR_ESCALA = 2.6
const MEIO_VAO_MINIMO = 38

const FERRO: MaterialDaPeca = { classe: 'metal', rgb: rgb(tomDoMeio('ferro', 0.95)) }
const FERRO_DA_CHAPA: MaterialDaPeca = { classe: 'metal', rgb: rgb(tomDoMeio('ferro', 0.86)) }

/** O vão da corda: metade do comprimento, a escala da grossura e o ponto a `d` px de uma ponta. */
export interface VaoDaCorda {
  readonly meia: number
  readonly k: number
  /** `lado` = -1 (a ponta do começo) ou 1; `d` = px da ponta para o meio; `t` = px de través. A outra ponta é a primeira girada. */
  readonly daPonta: (lado: -1 | 1, d: number, t: number, z?: number) => PontoDaCorda
  /** `parte` = de 0 (uma ponta) a 1 (a outra). */
  readonly doVao: (parte: number, t: number, z?: number) => PontoDaCorda
}

export function vaoDaCorda(c: Pick<ContextoDoMovel, 'w' | 'h' | 'hw' | 'hh'>): VaoDaCorda {
  const deitada = c.w >= c.h
  const meia = deitada ? c.hw : c.hh
  const grossura = (deitada ? c.h : c.w) / (PEGADA_DA_CORDA_ESTICADA[1] * G)
  const k = Math.min(preso(grossura, MENOR_ESCALA, MAIOR_ESCALA), meia / MEIO_VAO_MINIMO)
  const noLugar = (a: number, t: number, z?: number): PontoDaCorda => (deitada ? [a, t, z] : [-t, a, z])
  return {
    meia,
    k,
    daPonta: (lado, d, t, z) => noLugar(lado * (meia - d * k), -lado * t * k, z),
    doVao: (parte, t, z) => noLugar((parte * 2 - 1) * meia, t * k, z),
  }
}

/** A altura da corda no vão, em casas: a das pontas menos a barriga. */
export function alturaNoVao(parte: number): number {
  return ALTURA_DA_CORDA_ESTICADA - BARRIGA * 4 * parte * (1 - parte)
}

/** Os pontos do meio do vão, de `de` a `ate` px das pontas: uma curva leve, com um tremor de corda velha. */
export function meioDoVao(v: VaoDaCorda, d: number, desvio: number, semente: number): PontoDaCorda[] {
  const folga = (d * v.k) / (2 * v.meia)
  const n = Math.max(1, Math.round((v.meia - d * v.k) / 26))
  return Array.from({ length: n }, (_, i) => {
    const parte = entre(folga, 1 - folga, (i + 0.5) / n)
    return v.doVao(parte, desvio * Math.sin(Math.PI * parte) + (hash(i, 5, semente) - 0.5) * 1.1)
  })
}

// ---------- a argola ----------

/** A argola: o meio (px da ponta), o raio de fora e o de dentro. */
const ARGOLA = { d: 9.6, fora: 6.1, dentro: 3.9 } as const

/** A chapa que segura a argola, na ponta da pegada: vai por baixo de tudo. */
export function porChapa(c: ContextoDoMovel, cena: Cena, v: VaoDaCorda, lado: -1 | 1): void {
  const { k } = v
  const [ax, ay] = v.daPonta(lado, 0.5, -4.6)
  const [bx, by] = v.daPonta(lado, 6.4, 4.6)
  const chapa = caixa(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), 1.7 * k)
  const [cx, cy] = v.daPonta(lado, ARGOLA.d, 0)
  const aro = elipse(cx, cy, ARGOLA.fora * k, ARGOLA.fora * k)
  cena.sombras.push({ forma: uniao(chapa, aro), z: ALTURA_DA_CORDA_ESTICADA * c.g, solta: true })
  cena.partes.push(c.peca(chapa, FERRO_DA_CHAPA, { tabua: 0, bisel: 0.9 * k, contorno: 0.3, metal: 0.2, semente: 7 }))
  for (const t of [-3, 3]) {
    const [x, y] = v.daPonta(lado, 2, t)
    cena.partes.push(c.peca(elipse(x, y, 0.85 * k, 0.85 * k), FERRO_DA_CHAPA, { bisel: 0.8 * k, tom: 1.2, contorno: 0.25, metal: 0.4 }))
  }
}

/** O aro e o grampo que o prende na chapa: por cima da corda que entra por baixo dele. */
export function porAro(c: ContextoDoMovel, cena: Cena, v: VaoDaCorda, lado: -1 | 1): void {
  const { k } = v
  const [x, y] = v.daPonta(lado, ARGOLA.d, 0)
  const aro = anel(x, y, ARGOLA.fora * k, ARGOLA.fora * k, ARGOLA.dentro * k, ARGOLA.dentro * k)
  cena.partes.push(c.peca(aro, FERRO, { tabua: 0, bisel: ((ARGOLA.fora - ARGOLA.dentro) / 2) * k, contorno: 0.26, metal: 0.5, semente: 9, projeta: { dist: 1 * k, forca: 0.4, suave: 0.9 * k } }))
  const [ax, ay] = v.daPonta(lado, 2.6, 0)
  const [bx, by] = v.daPonta(lado, 5.8, 0)
  const grampo: Forma = capsula(ax, ay, bx, by, 1.5 * k)
  cena.partes.push(c.peca(grampo, FERRO, { tabua: 0, bisel: 1.4 * k, contorno: 0.28, metal: 0.4, semente: 10, projeta: { dist: 0.7 * k, forca: 0.35, suave: 0.7 * k } }))
}

/** A corda do vão, com a grossura e a torção da peça. */
export function cordaDoVao(c: ContextoDoMovel, v: VaoDaCorda, pontos: readonly PontoDaCorda[], semente: number, falcada = false, raio = RAIO_DA_ESTICADA): Corda {
  const r = raio * v.k
  return criarCorda(pontos, { raio: r, espaco: (ESPACO_DA_ESTICADA / RAIO_DA_ESTICADA) * r, semente, giro: c.giro, falcacas: falcada ? [[r * 0.8, r * 3]] : [] })
}

/** A volta e meia: sai de dentro da argola por cima do aro, cruza a corda do vão e sobra ao lado dela, falcaçada. */
export function porVoltaEMeia(c: ContextoDoMovel, cena: Cena, v: VaoDaCorda, lado: -1 | 1): void {
  const ponta = cordaDoVao(c, v, [
    v.daPonta(lado, 40.5, -5),
    v.daPonta(lado, 34, -5.5),
    v.daPonta(lado, 28, -4.4),
    v.daPonta(lado, 23, 0.6),
    v.daPonta(lado, 18.6, 3.5),
    v.daPonta(lado, 14, 2.9),
    v.daPonta(lado, 9.8, 1.9),
  ], 31 + lado, true)
  cena.sombras.push({ forma: ponta.formaDaSombra, z: (ALTURA_DA_CORDA_ESTICADA - 0.06) * c.g, solta: true })
  porPeca(c, cena, ponta, { dist: 1.3 * v.k, forca: 0.42, suave: 1.1 * v.k })
}

export const montarCordaEsticada: MontarMovel = (c, cena) => {
  const v = vaoDaCorda(c)
  porChapa(c, cena, v, -1)
  porChapa(c, cena, v, 1)
  const corda = cordaDoVao(c, v, [
    v.daPonta(-1, 9.6, -1.7),
    v.daPonta(-1, 17, -1.7),
    v.daPonta(-1, 27, -0.5),
    ...meioDoVao(v, 34, 2.6, 21),
    v.daPonta(1, 27, -0.5),
    v.daPonta(1, 17, -1.7),
    v.daPonta(1, 9.6, -1.7),
  ], 21)
  porCordaNoAr(c, cena, corda, alturaNoVao)
  porAro(c, cena, v, -1)
  porAro(c, cena, v, 1)
  porVoltaEMeia(c, cena, v, -1)
  porVoltaEMeia(c, cena, v, 1)
}
