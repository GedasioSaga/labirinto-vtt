/**
 * O CANO QUE SAI DE UM CORPO EM PÉ (14/12/2026): um tubo de metal velho por qualquer caminho no espaço, com as luvas
 * dele. A forma e a luz são as do cano fino (`doFeixe/canoFino.ts`); aqui mora só a pele.
 *
 * O PEDAÇO DE PÉ, na 3/4, tem a luz dos corpos em pé (`LUZ_EM_PE`), como o corpo ao lado dele: com a do cano deitado, que
 * vem de trás dele, seria uma tira de uma cor só.
 */
import { ruido, type MaterialDaPeca } from '../motor'
import { menos } from '../formas'
import { uniaoDe, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, faixaClara, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { novoVistoNoCano, pedacoDoCaminho, tuboNaTela } from '../doFeixe/canoFino'
import { ladoDaSombra, limitar, quina } from './chapaEmPe'
import { LUZ_EM_PE, type Ponto3 } from './corpo'

export interface PedidoDoCano {
  readonly caminho: readonly Ponto3[]
  readonly raio: number
  readonly olhar: Olhar
  readonly tons: TonsDoMetal
  readonly mat: MaterialDaPeca
  readonly semente: number
  readonly k: number
  readonly ferrugem?: number
  /** A sombra que o cano faz no que está embaixo: quantos px ele está afastado. */
  readonly afastado?: number
}

/** Em que lado do pedaço de pé corre a faixa clara (radianos, 0 = de frente): a 30% da largura dele. */
const FAIXA_DO_PEDACO_DE_PE = -0.41
/** Entre que inclinações (o seno dela) o cano passa da luz de deitado à de pé. */
const DE_PE = [0.72, 0.97] as const

/** O que `olharOPedacoDePe` achou: quanto o cano está de pé ali (0 a 1), de que lado do eixo é o ponto (-1 a 1) e a luz dele. */
interface PontoDePe {
  quanto: number
  lado: number
  direta: number
  faixa: number
}

/** Prepara a luz do pedaço de pé: `s` = quanto se andou pelo caminho, X = o ponto na tela. */
function olharOPedacoDePe(caminho: readonly Ponto3[], raio: number, olhar: Olhar, visto: PontoDePe): (s: number, X: number) => void {
  let andado = 0
  const elos = caminho.slice(1).map((b, i) => {
    const a = caminho[i]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
    const elo = { de: andado, l, x: a[0], dx: b[0] - a[0], dePe: Math.abs(b[2] - a[2]) / l }
    andado += l
    return elo
  })
  const L = LUZ_EM_PE[olhar]
  return (s, X) => {
    let i = 0
    while (i < elos.length - 1 && s > elos[i].de + elos[i].l) i += 1
    const elo = elos[i]
    const t = limitar((s - elo.de) / elo.l, 0, 1)
    // Na curva a inclinação muda de elo em elo: aqui ela muda aos poucos, do meio de um ao meio do vizinho.
    const outro = elos[limitar(t < 0.5 ? i - 1 : i + 1, 0, elos.length - 1)]
    const perto = (Math.abs(t - 0.5) * elo.l) / Math.max(1e-6, (elo.l + outro.l) / 2)
    visto.quanto = olhar === 0 ? 0 : degrau(DE_PE[0], DE_PE[1], elo.dePe + (outro.dePe - elo.dePe) * Math.min(0.5, perto))
    visto.lado = limitar((X - elo.x - elo.dx * t) / raio, -1, 1)
    visto.direta = visto.lado * L[0] + Math.sqrt(1 - visto.lado * visto.lado) * L[1]
    visto.faixa = faixaClara(1 - Math.cos(Math.asin(visto.lado) - FAIXA_DO_PEDACO_DE_PE), 1.5)
  }
}

export function canoGrosso(p: PedidoDoCano): PecaNaVista {
  const { tons, k, raio } = p
  const tubo = tuboNaTela(p.caminho, raio, p.olhar)
  const v = novoVistoNoCano()
  const pe: PontoDePe = { quanto: 0, lado: 0, direta: 0, faixa: 0 }
  const olharDePe = olharOPedacoDePe(p.caminho, raio, p.olhar, pe)
  const velhice = p.ferrugem ?? 1
  return {
    forma: tubo.forma,
    mat: p.mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: p.semente,
      projeta: p.afastado === undefined ? undefined : { dist: p.afastado, forca: 0.34, suave: 1.8 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        tubo.ler(X, Y, v)
        olharDePe(v.s, X)
        const direta = v.direta + (pe.direta - v.direta) * pe.quanto
        pintarTom(tons, direta, s)
        const volta = Math.atan2(v.a, v.w) * raio
        const mancha = ruido(v.s * 0.05 + peca.su, volta * 0.06)
        const pincel = ruido(v.s * 0.04 + peca.sv, volta * 0.3)
        const faixa = faixaClara(Math.max(0, 1 - v.lombo), 1.5) * v.ganho * (1 - pe.quanto) + pe.faixa * pe.quanto
        puxar(s, tons.faixa, limitar(faixa * (1 + mancha * 0.5 + pincel * 0.4), 0, 0.94))
        const naPonta = Math.min(v.s, tubo.comprimento - v.s)
        // A ferrugem corre ao comprido do cano, nunca em anel.
        const velho = ruido(v.s * 0.016 + 7, volta * 0.17 + peca.su)
        const bolor = Math.max(0.6 * degrau(0.04, 0.42, velho), 0.6 * (1 - degrau(0, 1, naPonta / ((3 + 8 * degrau(-0.2, 0.4, ruido(volta * 0.12, 3.3))) * k)))) * velhice
        if (bolor > 0.02) enferrujar(s, limitar(bolor * (1 + pincel), 0, 0.84), limitar(0.45 + pincel, 0, 1), direta)
        if (pe.quanto > 0.5) ladoDaSombra(s, direta, pe.lado)
        clarear(s, 1 + mancha * 0.16 + pincel * 0.08)
        assentar(s)
      },
    },
  }
}

/** Quanto do cano se vê sair da ponta da luva (vezes o raio dele): daí para a frente ele já não a tapa. */
const SAI_DA_LUVA = 3

/** A luva que abraça o cano entre `de` e `ate` px do caminho: mais grossa, com a quina dos dois lados. */
export function luvaDoCano(p: PedidoDoCano, de: number, ate: number, alto: number): PecaNaVista {
  const pedaco = pedacoDoCaminho(p.caminho, de, ate)
  const tubo = tuboNaTela(pedaco, p.raio + alto, p.olhar)
  // Da ponta virada para quem olha sai o cano, e só a beira da luva sobra em volta dele.
  const sai = SAI_DA_LUVA * p.raio
  const canos = [pedacoDoCaminho(p.caminho, ate, ate + sai), pedacoDoCaminho(p.caminho, Math.max(0, de - sai), de).reverse()]
    .filter((c) => c.length > 1 && (c[1][1] - c[0][1]) * p.olhar + c[1][2] - c[0][2] > 0)
    .map((c) => tuboNaTela(c, p.raio, p.olhar).forma)
  const v = novoVistoNoCano()
  const pe: PontoDePe = { quanto: 0, lado: 0, direta: 0, faixa: 0 }
  const olharDePe = olharOPedacoDePe(pedaco, p.raio + alto, p.olhar, pe)
  const { tons, k } = p
  return {
    forma: canos.length === 0 ? tubo.forma : menos(tubo.forma, uniaoDe(canos)),
    mat: p.mat,
    o: {
      bisel: 1.2 * k,
      contorno: 0.36,
      metal: 0,
      semente: p.semente + 1,
      projeta: { dist: 3 * k, forca: 0.3, suave: 1 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        tubo.ler(X, Y, v)
        olharDePe(v.s, X)
        const direta = v.direta + (pe.direta - v.direta) * pe.quanto
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, limitar(faixaClara(Math.max(0, 1 - v.lombo), 1.5) * v.ganho * (1 - pe.quanto) + pe.faixa * pe.quanto, 0, 0.94))
        const meio = quina(v.s - tubo.comprimento / 2, 1.1 * k)
        const mancha = ruido(X * 0.09 + peca.su, Y * 0.09)
        if (mancha > 0) enferrujar(s, mancha * 1.1 * (p.ferrugem ?? 1), 0.5, direta)
        if (pe.quanto > 0.5) ladoDaSombra(s, direta, pe.lado)
        clarear(s, (1 + mancha * 0.14) * (1 - 0.4 * meio))
        assentar(s)
      },
    },
  }
}
