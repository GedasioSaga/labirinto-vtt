/**
 * A BRAÇADEIRA DO FEIXE DE CANOS (14/12/2026): uma cinta de ferro atravessada, esticada de um cano alto ao outro, que
 * desce nas duas pontas e é presa com um parafuso de cada lado.
 *
 * Ela é descrita pelo PERFIL dela: a que altura passa em cada ponto de través. De cima, o perfil só se lê pela luz (as
 * descidas viradas para o sol clareiam, as outras escurecem); na 3/4 ele aparece de verdade, porque cada ponto sobe na
 * tela o quanto está alto.
 */
import { caixa, type Forma } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { LUZ, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { cabecaSextavada } from '../doTubulao/flange'

/** Um cano debaixo da cinta: onde passa, de través, a que altura, e a grossura dele (px do protótipo). */
export interface CanoPreso {
  readonly y: number
  readonly z: number
  readonly raio: number
}

/** As medidas da cinta (px do protótipo, num feixe de 1 casa). */
export const MEIA_LARGURA = 4.3
const MEIO_VAO = 27.5
const ALTURA_DA_ABA = 2.6
const GROSSURA = 1.7
const RAIO_DO_PARAFUSO = 2.7
const LUGAR_DO_PARAFUSO = 25
const ALTURA_DO_PARAFUSO = 2.4

/** De quanto em quanto o perfil é guardado (px do protótipo). */
const PASSO_DO_PERFIL = 0.25
const AMOSTRAS = Math.round((2 * MEIO_VAO) / PASSO_DO_PERFIL) + 1
/** Quanto a cinta é puxada em linha reta de um cano alto ao outro (1) ou se amolda a cada um (0). */
const ESTICADA = 0.62

/** A altura da cinta em cada ponto do vão: esticada por cima dos canos, e caída nas duas abas. */
export function perfilDaBracadeira(canos: readonly CanoPreso[]): Float32Array {
  const colada = Array.from({ length: AMOSTRAS }, (_, i) => {
    const t = -MEIO_VAO + i * PASSO_DO_PERFIL
    return canos.reduce((alto, c) => {
      const r = c.raio + 0.7
      const d = t - c.y
      return Math.abs(d) < r ? Math.max(alto, c.z + Math.sqrt(r * r - d * d)) : alto
    }, ALTURA_DA_ABA)
  })
  // O fio esticado: de cada apoio ao próximo que o segura mais alto.
  const presa = [...colada]
  const altos = colada.map((z, i) => (z > ALTURA_DA_ABA ? i : -1)).filter((i) => i >= 0)
  const ultimo = altos[altos.length - 1]
  let apoio = altos[0]
  while (apoio < ultimo) {
    let proximo = apoio + 1
    let maior = -Infinity
    for (let j = apoio + 1; j <= ultimo; j += 1) {
      const sobe = (colada[j] - colada[apoio]) / (j - apoio)
      if (sobe >= maior) {
        maior = sobe
        proximo = j
      }
    }
    for (let j = apoio; j <= proximo; j += 1) presa[j] = colada[j] + (colada[apoio] + maior * (j - apoio) - colada[j]) * ESTICADA
    apoio = proximo
  }
  // Ferro não faz quina de papel: três médias curtas arredondam as dobras.
  let liso = presa
  for (let vez = 0; vez < 3; vez += 1) {
    const antes = liso
    liso = antes.map((_, i) => {
      let soma = 0
      for (let j = -3; j <= 3; j += 1) soma += antes[Math.min(AMOSTRAS - 1, Math.max(0, i + j))]
      return soma / 7
    })
  }
  return Float32Array.from(liso)
}

/** A cinta na tela: o meio dela, o rumo do feixe ali e a escala. */
export interface LugarDaBracadeira {
  readonly x: number
  readonly y: number
  readonly ux: number
  readonly uy: number
  readonly k: number
}

/** O que se vê da cinta num ponto da tela: de través e ao longo do feixe (px do protótipo). */
interface NaCinta {
  t: number
  a: number
}

/** Lê o perfil em `t`. */
export function alturaEm(perfil: Float32Array, t: number): number {
  const i = (t + MEIO_VAO) / PASSO_DO_PERFIL
  const i0 = Math.min(AMOSTRAS - 2, Math.max(0, Math.floor(i)))
  const f = Math.min(1, Math.max(0, i - i0))
  return perfil[i0] + (perfil[i0 + 1] - perfil[i0]) * f
}

function inclinacaoEm(perfil: Float32Array, t: number): number {
  return alturaEm(perfil, t + 0.5) - alturaEm(perfil, t - 0.5)
}

interface CintaNaTela {
  readonly forma: Forma
  ler(X: number, Y: number, v: NaCinta): void
}

/** O feixe deitado na tela: a cinta vai de cima para baixo. De cada altura da tela aparece o ponto mais à frente. */
function cintaDePe(l: LugarDaBracadeira, perfil: Float32Array, olhar: Olhar, grossura: number): CintaNaTela {
  const { k } = l
  const pontos = Array.from({ length: AMOSTRAS }, (_, i) => {
    const j = l.ux > 0 ? i : AMOSTRAS - 1 - i
    const t = -MEIO_VAO + j * PASSO_DO_PERFIL
    return { t, y: t * l.ux - olhar * perfil[j] }
  })
  const alto = Math.min(...pontos.map((p) => p.y))
  const baixo = Math.max(...pontos.map((p) => p.y))
  const casas = Math.ceil((baixo - alto) / PASSO_DO_PERFIL) + 1
  const tabela = new Float32Array(casas).fill(pontos[0].t)
  for (let i = 1; i < AMOSTRAS; i += 1) {
    const [de, ate] = [pontos[i - 1], pontos[i]]
    const [c0, c1] = [(de.y - alto) / PASSO_DO_PERFIL, (ate.y - alto) / PASSO_DO_PERFIL]
    const vao = c1 - c0
    for (let c = Math.ceil(Math.min(c0, c1)); c <= Math.min(casas - 1, Math.max(c0, c1)); c += 1) tabela[c] = de.t + (ate.t - de.t) * (Math.abs(vao) < 1e-6 ? 1 : (c - c0) / vao)
  }
  tabela[casas - 1] = pontos[AMOSTRAS - 1].t
  return {
    forma: caixa(l.x - MEIA_LARGURA * k, l.y + alto * k, l.x + MEIA_LARGURA * k, l.y + baixo * k + grossura, 0.8 * k),
    ler(X, Y, v) {
      const c = ((Y - l.y) / k - alto) / PASSO_DO_PERFIL
      const i0 = Math.min(casas - 2, Math.max(0, Math.floor(c)))
      v.t = tabela[i0] + (tabela[i0 + 1] - tabela[i0]) * Math.min(1, Math.max(0, c - i0))
      v.a = ((X - l.x) / k) * l.ux
    },
  }
}

/** O feixe de pé na tela: a cinta vai de lado a lado, e na 3/4 sobe e desce com o perfil. */
function cintaDeitada(l: LugarDaBracadeira, perfil: Float32Array, olhar: Olhar, grossura: number): CintaNaTela {
  const { k } = l
  const maior = olhar * Math.max(...perfil)
  return {
    forma: {
      b: [l.x - MEIO_VAO * k, l.y - (MEIA_LARGURA + maior) * k, l.x + MEIO_VAO * k, l.y + MEIA_LARGURA * k + grossura],
      d(X, Y) {
        const t = ((X - l.x) / k) * -l.uy
        const inclina = olhar * inclinacaoEm(perfil, t)
        const meio = l.y - olhar * alturaEm(perfil, t) * k + grossura / 2
        const deLado = (Math.abs(Y - meio) - MEIA_LARGURA * k - grossura / 2) / Math.sqrt(1 + inclina * inclina)
        return Math.max(deLado, Math.abs(X - l.x) - MEIO_VAO * k)
      },
    },
    ler(X, Y, v) {
      v.t = ((X - l.x) / k) * -l.uy
      v.a = ((Y - l.y) / k + olhar * alturaEm(perfil, v.t)) * l.uy
    },
  }
}

/** Os tons da braçadeira: o ferro dela e o da porca, um pouco mais claro. */
export interface TonsDaBracadeira {
  readonly cinta: TonsDoMetal
  readonly porca: TonsDoMetal
}

/** Um parafuso sextavado em cima da aba: o corpo escuro da cabeça e a face clara dela. */
function parafuso(l: LugarDaBracadeira, lado: 1 | -1, olhar: Olhar, porca: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  const { k } = l
  const t = lado * LUGAR_DO_PARAFUSO * k
  const x = l.x - l.uy * t
  const y = l.y + l.ux * t
  const r = RAIO_DO_PARAFUSO * k
  const torcao = 0.3 + ruido(l.x * 0.13 + lado * 2.2, l.y * 0.17 + 4) * 1.4
  const pe = y - olhar * ALTURA_DA_ABA * k
  const face = y - olhar * (ALTURA_DA_ABA + ALTURA_DO_PARAFUSO) * k
  return [
    {
      forma: cabecaSextavada(x, pe, r, torcao),
      mat,
      o: {
        bisel: 0,
        contorno: 0.4,
        metal: 0,
        semente,
        projeta: { dist: 1.6 * k, forca: 0.4, suave: 0.8 },
        textura: (_u, _v, _x, _y, _p, s) => {
          pintarTom(porca, -0.06, s)
          assentar(s)
        },
      },
    },
    {
      forma: cabecaSextavada(x, face, r, torcao),
      mat,
      o: {
        bisel: 0.9 * k,
        contorno: 0.3,
        metal: 0,
        semente: semente + 1,
        textura: (_u, _v, X, Y, _p, s) => {
          const tomba = ((X - x) * LUZ[0] + (Y - face) * LUZ[1]) / r
          pintarTom(porca, 0.52 + tomba * 0.5, s)
          puxar(s, porca.faixa, 0.5 * degrau(0.2, 0.7, tomba))
          assentar(s)
        },
      },
    },
  ]
}

/** A cinta e os dois parafusos, de baixo para cima. */
export function bracadeiraNaVista(l: LugarDaBracadeira, perfil: Float32Array, olhar: Olhar, tons: TonsDaBracadeira, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  const { k } = l
  const dePe = Math.abs(l.ux) > 0.5
  const luzDeTraves = -l.uy * LUZ[0] + l.ux * LUZ[1]
  const luzAoLongo = l.ux * LUZ[0] + l.uy * LUZ[1]
  const grossura = olhar * GROSSURA * k
  const { forma, ler } = (dePe ? cintaDePe : cintaDeitada)(l, perfil, olhar, grossura)
  const beiraDeBaixo = dePe ? forma.b[3] - grossura : Infinity
  const v: NaCinta = { t: 0, a: 0 }
  const cinta: PecaNaVista = {
    forma,
    mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente,
      textura: (_u, _v, X, Y, peca, s) => {
        ler(X, Y, v)
        // A face de baixo, da grossura do ferro: só se vê na 3/4.
        if (olhar === 1 && (Y > beiraDeBaixo || (!dePe && v.a * l.uy > MEIA_LARGURA))) {
          pintarTom(tons.cinta, -0.1 + 0.12 * ruido(v.t * 0.3, v.a * 0.3), s)
          assentar(s)
          return
        }
        const inclina = inclinacaoEm(perfil, v.t)
        const norma = Math.sqrt(1 + inclina * inclina)
        const daBeira = MEIA_LARGURA - Math.abs(v.a)
        const quina = Math.max(0, 1 - Math.abs(daBeira - 0.8))
        const lado = v.a < 0 ? -1 : 1
        const direta = (LUZ[2] - inclina * luzDeTraves) / norma + lado * quina * luzAoLongo * 0.7
        const mancha = ruido(v.t * 0.11 + peca.su, v.a * 0.16 + peca.sv)
        const risco = ruido(v.t * 0.22 + peca.sv, v.a * 1.1)
        pintarTom(tons.cinta, direta * 0.92 - 0.12 + mancha * 0.3, s)
        puxar(s, tons.cinta.faixa, 0.5 * degrau(0.62, 1, direta) * (0.6 + risco))
        // A ferrugem come as beiras e junta em volta dos parafusos e nas dobras.
        const alcance = 0.6 + 3.2 * degrau(-0.1, 0.45, ruido(v.t * 0.2 + 3, lado * 5 + peca.su))
        const bolor = 0.6 * (1 - degrau(0.1, 1, daBeira / alcance))
        const naDobra = 0.5 * (1 - degrau(1, 7, Math.abs(LUGAR_DO_PARAFUSO - 3 - Math.abs(v.t))))
        enferrujar(s, Math.min(0.72, Math.max(bolor, naDobra) * (1 + risco)), Math.min(1, Math.max(0, 0.45 + mancha)), Math.max(0.1, direta))
        // A quina que roça perdeu a tinta em pontos.
        if (direta > 0.2) puxar(s, tons.cinta.faixa, quina * degrau(0.02, 0.3, ruido(v.t * 0.5 + 7, lado * 3)) * 0.5)
        clarear(s, 1 + mancha * 0.12)
        assentar(s)
      },
    },
  }
  return [cinta, ...parafuso(l, -1, olhar, tons.porca, mat, semente + 2), ...parafuso(l, 1, olhar, tons.porca, mat, semente + 4)]
}
