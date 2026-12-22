/**
 * ESTALAGMITE VISTA DE CIMA (22/12/2026): a ponta de pedra da caverna, olhada do alto. Como lê a 25% de zoom: uma base
 * torta que toma a peça inteira e, dentro dela, a pedra que clareia até um bico pequeno e firme, fora do meio.
 *
 * A estalagmite que já existia é um grupo em pé, visto de lado: no mapa de cima ela parecia caída. São arranjos escritos à
 * mão, oito por versão; o relevo, as faces e a luz saem de `_pontaDeCaverna.ts`. A sombra jogada no chão é do programa.
 *
 * O que não deu certo: o cone tombado para fora da base, com a ponta a duas vezes e meia o raio, lia como chifre ou garra
 * caída, e na sala cada um apontava para um lado. A mancha borrada no pé entrava na silhueta de que o programa tira a
 * sombra, e a sombra se soltava da pedra. Polígonos iguais um dentro do outro, nos anéis ou na agulha, liam como
 * pirâmide: cada andar tem o seu contorno, e a agulha é uma só, de faces desiguais.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { contato, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { fazerPonta, fazerRelevo, texturaDoRelevo, type Cota, type LuzDaPonta, type PinturaDaPonta, type PontaEscrita } from './_pontaDeCaverna'
import { escuroDaRocha } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** O pardo da caverna, o roxo-acinzentado da caverna funda e a pedra queimada do espinho e da brasa. */
const PARDO: EscadaDaPedra = [rgb('#493c32'), rgb('#695747'), rgb('#8d7861'), rgb('#b5a187'), rgb('#dacbb4')]
const ROXO: EscadaDaPedra = [rgb('#393540'), rgb('#524c59'), rgb('#77707f'), rgb('#9a949f'), rgb('#c3bfc8')]
const ESCURO: EscadaDaPedra = [rgb('#2f2d32'), rgb('#434047'), rgb('#625e67'), rgb('#88838c'), rgb('#b7b3bb')]
const QUEIMADA: EscadaDaPedra = [rgb('#332d2b'), rgb('#4a423f'), rgb('#665c57'), rgb('#877b73'), rgb('#aea196')]
const FUNDA = rgb('#76382a')
const BRASA = rgb('#b4643c')
const BRASA_CLARA = rgb('#d09462')

// ---------- os corpos ----------

/** O jeito de uma ponta subir do pé ao bico: as cotas e o quanto o contorno dela é irregular (`_pontaDeCaverna.ts`). */
type Corpo = Pick<PontaEscrita, 'cotas' | 'puxa' | 'desigual' | 'solto' | 'gotas'>

const DE_PEDRA = { desigual: 0.22, solto: 0.7, gotas: 0.1 } as const
/** A saia larga em andares partidos e, dela, a agulha de faces chapadas, que é o que lê como ponta. */
const INTEIRO: Corpo = {
  ...DE_PEDRA,
  cotas: [{ alto: 0, raio: 1 }, { alto: 0.08, raio: 0.8, degrau: 1, partido: 0.2 }, { alto: 0.18, raio: 0.56, quinas: 7, desigual: 0.38, degrau: 1, partido: 0.62 }, { alto: 0.97, raio: 0.07, segue: true }],
  puxa: 0.24,
}
/** Dois patamares largos, cada um com o seu contorno, e a agulha fina em cima. */
const DE_DEGRAU: Corpo = {
  ...DE_PEDRA,
  cotas: [{ alto: 0, raio: 1 }, { alto: 0.14, raio: 0.82, degrau: 1, partido: 0.1, foge: [160, 0.06] }, { alto: 0.32, raio: 0.6, degrau: 1, partido: 0.25, foge: [20, 0.08] }, { alto: 0.4, raio: 0.4, quinas: 6, desigual: 0.36 }, { alto: 0.97, raio: 0.07, segue: true }],
  puxa: 0.22,
}
/** O bico partido: em cima fica uma tampa clara e torta. */
const PARTIDO: Corpo = {
  ...DE_PEDRA,
  cotas: [{ alto: 0, raio: 1 }, { alto: 0.1, raio: 0.8, degrau: 1, partido: 0.2 }, { alto: 0.24, raio: 0.58, quinas: 7, desigual: 0.36, degrau: 1, partido: 0.6 }, { alto: 0.95, raio: 0.18, segue: true }],
  puxa: 0.22,
}
/** O broto, a ponta nova e baixa ao pé da grande. */
const BROTO: Corpo = { ...DE_PEDRA, cotas: [{ alto: 0, raio: 1 }, { alto: 0.16, raio: 0.7, quinas: 5, degrau: 1, partido: 0.3 }, { alto: 0.96, raio: 0.12, segue: true }], puxa: 0.24 }
/** O espinho: quase só a agulha, de quinas agudas. */
const AGUDO: Corpo = { ...DE_PEDRA, cotas: [{ alto: 0, raio: 1 }, { alto: 0.1, raio: 0.72, quinas: 6, desigual: 0.4, degrau: 1, partido: 0.5 }, { alto: 0.97, raio: 0.09, segue: true }], puxa: 0.26 }

// ---------- as peças ----------

/** [x, y, raio do pé (px), altura (vezes o raio), quinas, corpo]. */
type Ponta = readonly [x: number, y: number, raio: number, alto: number, quinas: number, corpo: Corpo]
type Arranjo = readonly Ponta[]

const LUZ_DO_CONE: LuzDaPonta = { naLuz: 0.9, clareia: 0.34, pe: 0.06, ateOnde: 0.16, parede: 2.6, amassada: 0.05, treme: 2.4, racha: 0.4 }
const PINTURA_DO_CONE: PinturaDaPonta = { camadas: 7, forcaDasCamadas: 0.06 }

/** Põe as pontas num corpo só. A sombra curta do pé acompanha a beira, sem sair dela. */
function porPontas(c: ContextoDoCarimbo, cena: Cena, pontas: Arranjo, escada: EscadaDaPedra, luz: LuzDaPonta, pintura: PinturaDaPonta): void {
  const relevo = fazerRelevo(
    pontas.map(([x, y, raio, alto, quinas, corpo], k) => fazerPonta({ x, y, raio, alto: raio * alto, quinas, ...corpo }, c.giro, c.semente * 11 + k + 1)),
    luz,
    c.semente * 7 + 1,
  )
  cena.sombras.push(contato(relevo.forma, 0.26))
  cena.partes.push(c.peca(relevo.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 1, contorno: 0.14, semente: 1 + c.semente * 3, textura: texturaDoRelevo(relevo, escada, pintura) }))
}

// ---------- os cones ----------

const SOZINHA: readonly Arranjo[] = [
  [[-3, -2, 28, 1.6, 8, INTEIRO], [23, 20, 10, 1.3, 6, BROTO]],
  [[0, 0, 31, 1.5, 9, DE_DEGRAU]],
  [[4, -3, 28, 1.6, 7, INTEIRO], [-22, 18, 11, 1.4, 6, BROTO], [-6, 31, 6, 1.2, 6, BROTO]],
  [[-2, 2, 29, 1.4, 8, PARTIDO], [22, -21, 8, 1.3, 6, BROTO]],
  [[0, 1, 31, 1.6, 8, INTEIRO]],
  [[5, 3, 27, 1.55, 9, DE_DEGRAU], [-24, -13, 12, 1.4, 6, BROTO]],
  [[-4, -4, 28, 1.65, 7, INTEIRO], [19, 22, 11, 1.3, 6, BROTO], [31, 5, 6, 1.2, 6, BROTO]],
  [[1, 0, 30, 1.5, 9, PARTIDO], [-27, -19, 7, 1.3, 6, BROTO]],
]

const TRIO: readonly Arranjo[] = [
  [[-12, -8, 28, 1.65, 8, INTEIRO], [27, 6, 20, 1.5, 8, INTEIRO], [-6, 33, 16, 1.4, 6, BROTO]],
  [[10, -12, 28, 1.6, 8, DE_DEGRAU], [-28, 4, 19, 1.5, 7, INTEIRO], [14, 32, 17, 1.4, 6, BROTO]],
  [[-8, 10, 29, 1.6, 9, INTEIRO], [28, -10, 17, 1.5, 7, INTEIRO], [-16, -32, 15, 1.4, 6, BROTO]],
  [[8, 10, 28, 1.65, 7, INTEIRO], [-26, -14, 20, 1.45, 8, DE_DEGRAU], [22, -30, 14, 1.4, 6, BROTO]],
  [[-14, 4, 29, 1.6, 8, DE_DEGRAU], [26, 18, 18, 1.5, 7, INTEIRO], [22, -22, 16, 1.4, 6, BROTO]],
  [[12, 6, 28, 1.6, 9, INTEIRO], [-26, 14, 18, 1.5, 8, INTEIRO], [-8, -30, 17, 1.4, 6, BROTO]],
  [[-6, -12, 29, 1.65, 8, INTEIRO], [-20, 29, 17, 1.5, 7, INTEIRO], [28, 20, 16, 1.4, 6, BROTO]],
  [[6, 12, 28, 1.6, 8, PARTIDO], [22, -26, 19, 1.5, 8, INTEIRO], [-30, -10, 15, 1.4, 6, BROTO]],
]

const ESPINHO: readonly Arranjo[] = [
  [[-4, -3, 17, 2.9, 7, AGUDO], [14, 13, 10, 2.6, 6, AGUDO], [-16, 17, 6, 2.2, 6, AGUDO]],
  [[2, 1, 18, 2.9, 6, AGUDO], [-18, 12, 8, 2.4, 6, AGUDO]],
  [[-2, 3, 18, 3, 7, AGUDO], [16, -12, 9, 2.6, 6, AGUDO], [-19, -11, 6, 2.2, 6, AGUDO]],
  [[4, -3, 17, 2.9, 6, AGUDO], [-15, 9, 10, 2.6, 6, AGUDO], [6, 21, 6, 2.2, 6, AGUDO]],
  [[-1, -1, 19, 2.8, 7, AGUDO], [15, 17, 7, 2.4, 6, AGUDO]],
  [[3, 3, 17, 3, 6, AGUDO], [-14, -13, 10, 2.6, 6, AGUDO], [19, -13, 6, 2.2, 6, AGUDO]],
  [[-4, 0, 18, 2.9, 7, AGUDO], [17, -8, 8, 2.4, 6, AGUDO], [10, 18, 7, 2.2, 6, AGUDO]],
  [[1, -3, 18, 2.9, 6, AGUDO], [-13, 17, 9, 2.6, 6, AGUDO]],
]

// ---------- em anéis ----------

/** Um andar: [raio, altura, para que lado foge (graus), quanto foge]. */
type Andar = readonly [raio: number, alto: number, rumo: number, foge: number]
/** [x, y, raio (px), altura (vezes o raio), lados, andares do chão para cima]. */
type Pilha = readonly [x: number, y: number, raio: number, alto: number, lados: number, andares: readonly Andar[]]

/** Nenhum degrau repete a largura do outro, e cada andar foge para um lado: iguais e no mesmo meio, liam como pirâmide. */
const ANEIS: readonly (readonly Pilha[])[] = [
  [[-1, 1, 31, 1.1, 8, [[0.8, 0.22, 200, 0.06], [0.5, 0.5, 40, 0.09], [0.26, 0.84, 100, 0.06]]]],
  [[2, -1, 30, 1.15, 7, [[0.87, 0.16, 90, 0.04], [0.66, 0.36, 330, 0.08], [0.36, 0.72, 150, 0.11]]], [-23, 19, 10, 1.1, 6, [[0.56, 0.6, 0, 0.05]]]],
  [[0, 0, 31, 1.05, 8, [[0.74, 0.26, 20, 0.1], [0.42, 0.6, 250, 0.08], [0.2, 0.88, 300, 0.05]]]],
  [[-3, 2, 30, 1.15, 7, [[0.85, 0.18, 280, 0.05], [0.6, 0.4, 170, 0.1], [0.4, 0.62, 60, 0.05], [0.19, 0.9, 200, 0.05]]], [24, -17, 9, 1.1, 6, [[0.55, 0.6, 90, 0.05]]]],
  [[1, 1, 32, 1.05, 9, [[0.82, 0.2, 140, 0.05], [0.55, 0.46, 310, 0.12], [0.25, 0.84, 80, 0.07]]]],
  [[-2, -3, 29, 1.15, 7, [[0.88, 0.15, 30, 0.04], [0.6, 0.4, 210, 0.12], [0.3, 0.8, 90, 0.08]]], [19, 22, 11, 1.1, 7, [[0.58, 0.58, 180, 0.05]]]],
  [[0, 2, 31, 1.1, 8, [[0.78, 0.22, 260, 0.08], [0.62, 0.4, 60, 0.06], [0.34, 0.72, 180, 0.12]]]],
  [[3, 0, 30, 1.1, 7, [[0.84, 0.2, 10, 0.05], [0.56, 0.44, 130, 0.12], [0.36, 0.68, 280, 0.06], [0.18, 0.9, 90, 0.04]]], [-25, -16, 9, 1.1, 6, [[0.56, 0.6, 270, 0.05]]]],
]
const LUZ_DOS_ANEIS: LuzDaPonta = { naLuz: 0.95, clareia: 0.4, pe: 0.05, ateOnde: 0.2, parede: 2.6, amassada: 0.05, treme: 0.6, racha: 0.12 }
const PINTURA_DOS_ANEIS: PinturaDaPonta = { camadas: 6, forcaDasCamadas: 0.05 }

function porAneis(c: ContextoDoCarimbo, cena: Cena, pilhas: readonly Pilha[], escada: EscadaDaPedra): void {
  const pontas = pilhas.map(([x, y, raio, alto, lados, andares]): Ponta => {
    const cotas: Cota[] = [{ alto: 0, raio: 1 }, ...andares.map(([r, a, rumo, foge]): Cota => ({ alto: a, raio: r, degrau: 1, foge: [rumo, foge] }))]
    return [x, y, raio, alto, lados, { cotas, puxa: 0.2, desigual: 0.26, solto: 0.7, gotas: 0.13 }]
  })
  porPontas(c, cena, pontas, escada, LUZ_DOS_ANEIS, PINTURA_DOS_ANEIS)
}

// ---------- a lâmina ----------

/** [x, y, meia largura (px), meio comprimento (vezes a largura), altura (vezes a largura), rumo do comprido (graus)]. */
type Folha = readonly [x: number, y: number, meia: number, comprido: number, alto: number, eixo: number]

/** Dois ou três trechos em fila, cada um fora da linha do outro: inteira, a lâmina lia como pão. */
const LAMINA: readonly (readonly Folha[])[] = [
  [[-6, 5, 13, 1.7, 3, -28], [18, -13, 9, 1.8, 2.9, -36], [-22, 5, 7, 1.6, 2.4, -14]],
  [[4, -1, 13, 1.8, 3, 18], [-20, -2, 9, 1.8, 2.8, 8], [21, 13, 7, 1.7, 2.6, 30]],
  [[-3, 7, 13, 1.7, 3.1, -44], [12, -16, 9, 1.8, 2.9, -52], [17, 14, 6, 1.6, 2.2, -30]],
  [[-8, -5, 13, 1.7, 3, 32], [14, 14, 10, 1.7, 2.9, 40], [13, -12, 6, 1.7, 2.2, 22]],
  [[4, 2, 13, 1.8, 3, -10], [-20, 1, 9, 1.8, 2.8, -20], [24, -7, 7, 1.7, 2.6, -2]],
  [[-7, -1, 13, 1.7, 3.1, 24], [17, 14, 9, 1.8, 2.9, 14], [-24, -14, 6, 1.7, 2.5, 34]],
  [[6, -5, 13, 1.7, 3, -36], [-14, 14, 10, 1.7, 2.9, -28], [13, 16, 6, 1.6, 2.2, -46]],
  [[-5, 2, 13, 1.8, 3, 4], [20, -4, 9, 1.8, 2.8, 12], [-26, 9, 6, 1.7, 2.4, -8]],
]
/** Do pé à crista, fina e comprida; o comprido vem na folha. */
const COTAS_DA_LAMINA: readonly Cota[] = [{ alto: 0, raio: 1 }, { alto: 0.14, raio: 0.72, degrau: 1, partido: 0.4 }, { alto: 0.96, raio: 0.07, segue: true }]
/** Quanto do comprido sobra em cada cota. */
const COMPRIDO_DA_LAMINA = [0.96, 0.87, 0.6] as const

function porLamina(c: ContextoDoCarimbo, cena: Cena, folhas: readonly Folha[], escada: EscadaDaPedra): void {
  const relevo = fazerRelevo(
    folhas.map(([x, y, raio, comprido, alto, eixo], k) => {
      const cotas = COTAS_DA_LAMINA.map((q, i): Cota => ({ ...q, comprido: comprido * COMPRIDO_DA_LAMINA[i] }))
      // Quase sem soltar as quinas, duas ficam nas pontas do comprido: fora delas a lâmina acabava redonda, como pão.
      return fazerPonta({ x, y, raio, alto: raio * alto, cotas, ...DE_PEDRA, solto: 0.12, quinas: 6, puxa: 0.24, eixo }, c.giro, c.semente * 13 + k + 1)
    }),
    LUZ_DO_CONE,
    c.semente * 7 + 3,
  )
  cena.sombras.push(contato(relevo.forma, 0.26))
  cena.partes.push(c.peca(relevo.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 1, contorno: 0.14, semente: 1 + c.semente * 3, textura: texturaDoRelevo(relevo, escada, PINTURA_DO_CONE) }))
}

// ---------- a brasa ----------

/** O calor sobe pelas gretas do pé, partido em trechos: numa volta inteira ele lia como aro. */
const PINTURA_NA_BRASA: PinturaDaPonta = {
  ...PINTURA_DO_CONE,
  acabar(x, y, alto, quina, longe, s) {
    if (alto > 0.34) return
    const aceso = Math.max(0, Math.min(1, 0.75 + ruido(x * 0.09 + 5, y * 0.09 + 9) * 2.6 - alto * 1.7))
    const greta = Math.max(0, Math.min(1, -quina * 1.7 - 0.1))
    const rente = Math.max(0, 1 + longe / 2.2)
    const quente = aceso * Math.min(1, 0.07 + greta + rente)
    if (quente <= 0) return
    const cor = quente > 0.8 ? BRASA_CLARA : quente > 0.35 ? BRASA : FUNDA
    for (let i = 0; i < 3; i += 1) s[i] += (cor[i] - s[i]) * quente
    s[4] = 0.55 * quente
  },
}

// ---------- os carimbos ----------

function versao(id: string, nome: string, casas: number, escada: EscadaDaPedra, por: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(escada)
    por(c, cena)
  }
  return carimboPintado({ id, nome, casas, altura: 1.2, sombra: 'deitada', montar })
}

const um = <T>(lista: readonly T[], c: ContextoDoCarimbo): T => lista[c.semente % lista.length]
const cones = (id: string, nome: string, casas: number, escada: EscadaDaPedra, arranjos: readonly Arranjo[], pintura = PINTURA_DO_CONE): CarimboPintado =>
  versao(id, nome, casas, escada, (c, cena) => porPontas(c, cena, um(arranjos, c), escada, LUZ_DO_CONE, pintura))
const aneisDe = (id: string, nome: string, escada: EscadaDaPedra): CarimboPintado => versao(id, nome, 1.5, escada, (c, cena) => porAneis(c, cena, um(ANEIS, c), escada))

export const carimbo = cones('estalagmite-de-cima', 'Estalagmite vista de cima', 1.5, PARDO, SOZINHA)
export const roxa = cones('estalagmite-de-cima-roxa', 'Estalagmite roxa vista de cima', 1.5, ROXO, SOZINHA)
export const trio = cones('estalagmite-de-cima-trio', 'Trio de estalagmites visto de cima', 2, PARDO, TRIO)
export const trioRoxo = cones('estalagmite-de-cima-trio-roxa', 'Trio de estalagmites roxas visto de cima', 2, ROXO, TRIO)
export const aneis = aneisDe('estalagmite-de-cima-aneis', 'Estalagmite em anéis', PARDO)
export const aneisRoxos = aneisDe('estalagmite-de-cima-aneis-roxa', 'Estalagmite roxa em anéis', ROXO)
export const espinho = cones('estalagmite-de-cima-espinho', 'Espinho de pedra', 1.2, ESCURO, ESPINHO)
export const lamina = versao('estalagmite-de-cima-lamina', 'Lâmina de pedra inclinada', 1.5, PARDO, (c, cena) => porLamina(c, cena, um(LAMINA, c), PARDO))
export const brasa = cones('estalagmite-de-cima-brasa', 'Estalagmite com o pé em brasa', 1.5, QUEIMADA, SOZINHA, PINTURA_NA_BRASA)

export const paleta: readonly Rgb[] = [...PARDO, ...ROXO, ...ESCURO, ...QUEIMADA, FUNDA, BRASA, BRASA_CLARA]
