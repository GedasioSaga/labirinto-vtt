/**
 * ESTALAGMITE VISTA DE CIMA (22/12/2026): a ponta de pedra da caverna, olhada do alto. Como lê a 25% de zoom: um pé largo
 * e escuro no chão e uma ponta clara que sai dele para um lado; em anéis, um alvo torto que clareia até o meio.
 *
 * A estalagmite que já existia é um grupo em pé, visto de lado: no mapa de cima ela parecia caída. Aqui o cone tomba para
 * longe de quem olha, com 4 a 6 faces compridas que clareiam até a ponta. São arranjos escritos à mão, oito por versão; o
 * sólido e as faces saem de `_rochaPontudaEmAneis.ts`. A sombra jogada no chão é do programa.
 *
 * O que não deu certo: sem a saia larga e escura o cone lia como dente ou garra caída no chão; com uma face, e não uma
 * quina, virada para quem olha, os dois flancos saíam do mesmo tom e ele lia como papelão.
 */
import { hash, rgb, type Rgb } from '../../texturas/ruido'
import { elipse, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { escuroDaRocha, girar } from './_rochaGrande'
import { fazerPonta, PERFIL_DO_CONE, PINTURA_DO_CONE, texturaDaPonta, type Anel, type PinturaDaPonta, type PontaEscrita } from './_rochaPontudaEmAneis'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** O pardo da caverna, o roxo-acinzentado da caverna funda e a pedra queimada do espinho e da brasa. */
const PARDO: EscadaDaPedra = [rgb('#493c32'), rgb('#695747'), rgb('#8d7861'), rgb('#b5a187'), rgb('#dacbb4')]
const ROXO: EscadaDaPedra = [rgb('#393540'), rgb('#524c59'), rgb('#77707f'), rgb('#9a949f'), rgb('#c3bfc8')]
const ESCURO: EscadaDaPedra = [rgb('#2f2d32'), rgb('#434047'), rgb('#625e67'), rgb('#88838c'), rgb('#b7b3bb')]
const QUEIMADA: EscadaDaPedra = [rgb('#332d2b'), rgb('#4a423f'), rgb('#665c57'), rgb('#877b73'), rgb('#aea196')]
const FUNDA = rgb('#76382a')
const BRASA = rgb('#b4643c')
const BRASA_CLARA = rgb('#d09462')

// ---------- as peças ----------

function porPonta(c: ContextoDoCarimbo, cena: Cena, escrita: PontaEscrita, escada: EscadaDaPedra, pintura: PinturaDaPonta, numero: number): void {
  const ponta = fazerPonta(escrita, c.giro, numero)
  const grande = Math.min(1, escrita.raio / 18)
  cena.partes.push(
    c.peca(ponta.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, {
      bisel: 0.9 + 0.4 * grande,
      contorno: 0.15,
      semente: 1 + numero * 3,
      textura: texturaDaPonta(ponta, escada, pintura),
      projeta: { dist: 1.8 + 3.2 * grande, forca: 0.36, suave: 1.2 + 1.4 * grande },
    }),
  )
}

/** A mancha onde a pedra se perde no chão: escura, borrada, de beira torta e puxada para o lado da sombra. */
function porMancha(c: ContextoDoCarimbo, cena: Cena, meio: Ponto, raio: number, cor: Rgb, numero: number, brasa: boolean): void {
  const [x, y] = girar(c.giro, meio)
  const textura: Textura = (_u, _v, px, py, _peca, s) => {
    const torto = ruido(px * 0.11 + numero * 7, py * 0.11)
    s[3] = 0
    s[5] *= Math.max(0, Math.min(1, brasa ? 0.9 + torto * 0.7 : 0.62 + torto * 1.5))
    if (!brasa) return
    const quente = Math.max(0, Math.min(1, 1.5 - Math.hypot(px - x, py - y) / raio + torto))
    for (let i = 0; i < 3; i += 1) s[i] = FUNDA[i] + (BRASA[i] - FUNDA[i]) * quente
    s[4] = 0.5 * quente
  }
  const sai = brasa ? 0 : raio * 0.15
  const r = raio * (brasa ? 1.15 : 1)
  cena.partes.unshift(c.peca(elipse(x + sai, y + sai, r, r), { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, suave: brasa ? 4 : 3, alfa: brasa ? 0.85 : 0.6, semente: numero, textura }))
}

// ---------- os cones ----------

/** [x do pé, y do pé, raio, rumo em graus, a que distância cai a ponta, lados, quanto entorta]. */
type Cone = readonly [number, number, number, number, number, number, number?]
/** Do que fica embaixo ao que fica em cima: o que está do lado da ponta entra antes, porque o corpo cai por cima dele. */
type Cones = readonly Cone[]

const SOZINHA: readonly Cones[] = [
  [[-27, -19, 9, -40, 19, 6], [-17, 5, 25, -28, 62, 7, 6], [-1, 28, 8, -14, 18, 6]],
  [[3, 23, 9, -10, 21, 6], [-18, 3, 24, -22, 64, 8, -8]],
  [[-16, 5, 25, -32, 61, 7, 10], [-33, 25, 8, -30, 18, 6]],
  [[7, 19, 10, -8, 22, 6], [-18, 2, 24, -20, 64, 7, -5]],
  [[-31, -18, 8, -44, 18, 6], [-17, 4, 25, -30, 62, 8, -10], [-5, 29, 8, -18, 17, 6]],
  [[-17, 3, 25, -24, 62, 7, 8], [-25, 23, 9, -24, 20, 6]],
  [[-29, -17, 9, -48, 18, 6], [-16, 5, 24, -34, 62, 7, 5], [7, 23, 8, -20, 17, 6]],
  [[1, 27, 9, -10, 20, 6], [-18, 3, 25, -26, 63, 8, -6]],
]

const TRIO: readonly Cones[] = [
  [[-16, -34, 13, -38, 36, 6, -5], [-30, 0, 24, -26, 74, 7, 6], [-14, 32, 16, -18, 40, 7, 5]],
  [[8, 22, 14, -16, 34, 7, 5], [-36, -24, 15, -34, 40, 7, -6], [-28, 8, 25, -23, 76, 8, -6]],
  [[0, -24, 14, -34, 36, 7, -5], [-32, 4, 26, -27, 74, 7, 8], [-4, 34, 12, -18, 30, 6, 4]],
  [[-30, -28, 13, -34, 36, 7, -4], [-26, 4, 25, -25, 74, 7, 6], [6, 26, 14, -16, 36, 7, 6]],
  [[12, 16, 13, -14, 34, 7, 5], [-30, -4, 25, -24, 76, 8, -6], [-30, 32, 14, -26, 34, 6, 4]],
  [[-6, -36, 12, -42, 32, 7, -6], [-32, -4, 24, -28, 72, 7, 6], [-24, 30, 17, -20, 44, 7, 4]],
  [[-4, 28, 16, -18, 42, 6, 5], [-32, 0, 26, -29, 76, 7, -7], [-12, -32, 11, -38, 28, 7, 4]],
  [[-32, -26, 14, -32, 38, 7, -5], [4, 24, 12, -16, 32, 6, 5], [-30, 6, 25, -24, 74, 7, 7]],
]

const ESPINHO: readonly Cones[] = [
  [[-20, 26, 6, -22, 26, 5, 3], [-30, 12, 13, -28, 72, 6, 7]],
  [[-36, -4, 6, -36, 24, 5, -3], [-30, 10, 13, -24, 74, 7, -8]],
  [[-31, 12, 14, -30, 71, 6, 10], [-34, 28, 6, -30, 22, 5, 3]],
  [[-14, 20, 6, -14, 28, 5, 3], [-31, 10, 13, -22, 74, 6, -6]],
  [[-34, -4, 7, -42, 26, 5, -4], [-30, 12, 13, -30, 72, 7, -9]],
  [[-31, 10, 14, -26, 72, 6, 8], [-26, 28, 7, -22, 27, 5, 3]],
  [[-16, 22, 6, -20, 25, 5, 4], [-30, 12, 13, -32, 72, 6, 6]],
  [[-31, 11, 13, -26, 74, 7, -7], [-39, 21, 6, -34, 20, 5, -3]],
]
/** O espinho: quase sem pé, e fino o caminho todo. */
const PERFIL_DO_ESPINHO: readonly Anel[] = [[0, 1], [0.03, 0.8], [0.07, 0.6], [0.2, 0.5], [0.215, 0.43], [0.5, 0.31], [0.515, 0.26], [1, 0.05]]

function porCones(c: ContextoDoCarimbo, cena: Cena, cones: Cones, escada: EscadaDaPedra, perfil: readonly Anel[], pintura: PinturaDaPonta, brasa = false): void {
  cones.forEach(([x, y, raio, rumo, longe, lados, curva], k) => {
    const numero = c.semente * 11 + k + 1
    porMancha(c, cena, [x, y], raio, escada[0], numero, brasa)
    porPonta(c, cena, { x, y, raio, rumo, longe, lados, perfil, curva }, escada, pintura, numero)
  })
}

// ---------- em anéis ----------

interface Pilha {
  readonly x: number
  readonly y: number
  /** O raio de cada polígono, do pé ao topo. */
  readonly raios: readonly number[]
  readonly lados: number
  /** Para onde a pilha pende (graus) e quanto cada polígono anda (px). */
  readonly rumo: number
  readonly pende: number
}

const ANEIS: readonly (readonly Pilha[])[] = [
  [{ x: -2, y: 2, raios: [32, 23, 15, 8], lados: 7, rumo: -40, pende: 4 }],
  [{ x: 0, y: 2, raios: [33, 25, 17, 10, 5], lados: 8, rumo: -60, pende: 3 }],
  [{ x: 24, y: 18, raios: [12, 7], lados: 6, rumo: -30, pende: 3 }, { x: -6, y: -2, raios: [30, 21, 13, 7], lados: 7, rumo: -30, pende: 4 }],
  [{ x: -1, y: 1, raios: [32, 24, 16, 8], lados: 6, rumo: -20, pende: 5 }],
  [{ x: 1, y: 2, raios: [33, 24, 14, 7], lados: 8, rumo: -80, pende: 3 }],
  [{ x: -19, y: 19, raios: [12, 6], lados: 6, rumo: -50, pende: 3 }, { x: 4, y: -2, raios: [30, 22, 14, 7], lados: 7, rumo: -50, pende: 4 }],
  [{ x: 0, y: 1, raios: [33, 26, 18, 11, 5], lados: 7, rumo: -45, pende: 3.5 }],
  [{ x: -2, y: 2, raios: [32, 22, 14, 7], lados: 6, rumo: -35, pende: 5 }],
]
/**
 * Cada andar é uma parede curta com a beira quebrada, e em cima dela sobra um degrau claro antes do andar seguinte. É o
 * degrau que faz ler como anéis: sem ele só se viam paredes, cada uma de um tom, e a pilha virava uma pedra facetada.
 */
const PERFIL_DO_ANDAR: readonly Anel[] = [[0, 1], [0.7, 0.93], [1, 0.86]]

function porAneis(c: ContextoDoCarimbo, cena: Cena, pilhas: readonly Pilha[], escada: EscadaDaPedra): void {
  pilhas.forEach((p, k) => {
    porMancha(c, cena, [p.x, p.y], p.raios[0], escada[0], c.semente * 5 + k, false)
    const r = (p.rumo * Math.PI) / 180
    // Os andares saem do mesmo polígono, só um pouco virados: sorteado um a um, o de cima furava a beira do de baixo.
    const numero = c.semente * 23 + k * 9
    p.raios.forEach((raio, i) => {
      const anda = p.pende * i
      const x = p.x + Math.cos(r) * anda
      const y = p.y + Math.sin(r) * anda
      const sobe = i / (p.raios.length - 1)
      porPonta(c, cena, { x, y, raio, rumo: p.rumo + (hash(i, numero, 77) - 0.5) * 26, longe: p.pende, lados: Math.max(5, p.lados - (i > 1 ? 1 : 0)), perfil: PERFIL_DO_ANDAR }, escada, { clareia: 0.14, pe: 0.22, ateOnde: 0.4, camadas: 4, soma: -0.16 + 0.32 * sobe }, numero)
    })
  })
}

// ---------- a lâmina ----------

/** [x do pé, y do pé, raio, rumo, a que distância cai a ponta, lados, quanto entorta, quanto a crista foge do meio (graus)]. */
type Folha = readonly [number, number, number, number, number, number, number, number]

const LAMINA: readonly (readonly Folha[])[] = [
  [[10, 20, 7, -30, 30, 6, 8, 16], [-18, 2, 13, -38, 58, 7, 16, 20]],
  [[-20, -18, 7, -50, 30, 6, -6, -14], [-12, 10, 13, -30, 56, 7, -14, -20]],
  [[-16, 6, 13, -44, 60, 7, 18, 18], [-24, 26, 7, -30, 26, 6, 8, 14]],
  [[12, 18, 8, -24, 32, 6, -8, -16], [-16, 4, 13, -30, 58, 7, -16, 20]],
  [[-24, -14, 7, -52, 28, 6, 8, 12], [-12, 10, 13, -36, 58, 7, 16, -18]],
  [[-14, 6, 13, -42, 58, 7, -16, -20], [-12, 28, 7, -24, 28, 6, -6, 14]],
  [[14, 16, 8, -26, 30, 6, 8, 14], [-16, 6, 13, -34, 60, 7, 14, 20]],
  [[-22, -16, 8, -48, 30, 6, -8, -14], [-14, 10, 13, -32, 56, 7, -14, 18]],
]
/** A lâmina: comprida de través desde o pé, chata, e a ponta torta como barbatana. */
const PERFIL_DA_LAMINA: readonly Anel[] = [[0, 1, 1.95], [0.04, 0.8, 1.75], [0.34, 0.52, 1.24], [0.355, 0.44, 1.12], [0.68, 0.26, 0.62], [0.695, 0.21, 0.52], [1, 0.04, 0.05]]

function porLamina(c: ContextoDoCarimbo, cena: Cena, folhas: readonly Folha[], escada: EscadaDaPedra): void {
  folhas.forEach(([x, y, raio, rumo, longe, lados, curva, quina], k) => {
    const numero = c.semente * 13 + k + 1
    const r = (rumo * Math.PI) / 180
    for (const t of [-0.9, 0, 0.9]) porMancha(c, cena, [x - Math.sin(r) * raio * t, y + Math.cos(r) * raio * t], raio * 1.1, escada[0], numero + t, false)
    porPonta(c, cena, { x, y, raio, rumo, longe, lados, perfil: PERFIL_DA_LAMINA, curva, quina }, escada, PINTURA_DO_CONE, numero)
  })
}

// ---------- a brasa ----------

/** O calor sobe pelos sulcos do pé: a pedra acende embaixo e volta à cor dela num terço da altura. */
const PINTURA_NA_BRASA: PinturaDaPonta = {
  clareia: 0.3,
  pe: 0.5,
  ateOnde: 0.22,
  camadas: 24,
  acabar(x, y, altura, sulco, s) {
    const calor = altura < 0.4 ? 1 - altura / 0.36 + ruido(x * 0.12, y * 0.12 + 9) * 0.5 : 0
    if (calor <= 0) return
    const greta = Math.max(0, 1 - sulco / 0.085)
    const rente = Math.max(0, 1 - altura / 0.03)
    const quente = Math.min(1, calor * (0.14 + 0.95 * greta + 0.7 * rente))
    const cor = quente > 0.8 ? BRASA_CLARA : BRASA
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
const cone = (id: string, nome: string, escada: EscadaDaPedra): CarimboPintado => versao(id, nome, 1.8, escada, (c, cena) => porCones(c, cena, um(SOZINHA, c), escada, PERFIL_DO_CONE, PINTURA_DO_CONE))
const trioDe = (id: string, nome: string, escada: EscadaDaPedra): CarimboPintado => versao(id, nome, 2.4, escada, (c, cena) => porCones(c, cena, um(TRIO, c), escada, PERFIL_DO_CONE, PINTURA_DO_CONE))
const aneisDe = (id: string, nome: string, escada: EscadaDaPedra): CarimboPintado => versao(id, nome, 1.5, escada, (c, cena) => porAneis(c, cena, um(ANEIS, c), escada))

export const carimbo = cone('estalagmite-de-cima', 'Estalagmite vista de cima', PARDO)
export const roxa = cone('estalagmite-de-cima-roxa', 'Estalagmite roxa vista de cima', ROXO)
export const trio = trioDe('estalagmite-de-cima-trio', 'Trio de estalagmites visto de cima', PARDO)
export const trioRoxo = trioDe('estalagmite-de-cima-trio-roxa', 'Trio de estalagmites roxas visto de cima', ROXO)
export const aneis = aneisDe('estalagmite-de-cima-aneis', 'Estalagmite em anéis', PARDO)
export const aneisRoxos = aneisDe('estalagmite-de-cima-aneis-roxa', 'Estalagmite roxa em anéis', ROXO)
export const espinho = versao('estalagmite-de-cima-espinho', 'Espinho de pedra', 1.8, ESCURO, (c, cena) => porCones(c, cena, um(ESPINHO, c), ESCURO, PERFIL_DO_ESPINHO, PINTURA_DO_CONE))
export const lamina = versao('estalagmite-de-cima-lamina', 'Lâmina de pedra inclinada', 1.8, PARDO, (c, cena) => porLamina(c, cena, um(LAMINA, c), PARDO))
export const brasa = versao('estalagmite-de-cima-brasa', 'Estalagmite com o pé em brasa', 1.8, QUEIMADA, (c, cena) => porCones(c, cena, um(SOZINHA, c), QUEIMADA, PERFIL_DO_CONE, PINTURA_NA_BRASA, true))

export const paleta: readonly Rgb[] = [...PARDO, ...ROXO, ...ESCURO, ...QUEIMADA, FUNDA, BRASA, BRASA_CLARA]
