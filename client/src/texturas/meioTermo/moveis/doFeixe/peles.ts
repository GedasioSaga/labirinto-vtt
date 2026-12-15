/**
 * AS PELES DO FEIXE DE CANOS (14/12/2026): o metal de cada cano, a luva que emenda duas varas e o pano amarrado que
 * guarda o calor. As cores e a luz são as da chapa do tubulão (`doTubulao/chapa.ts`): os dois moram na mesma parede.
 *
 * Num cano fino a faixa clara é quase tudo o que se vê. Cinco faixas iguais lado a lado virariam listra: aqui a faixa
 * de cada cano cresce e morre ao longo dele, em lugar diferente, e o cano mais alto faz sombra no vizinho.
 */
import type { Rgb } from '../../../ruido'
import { ruido, type Textura } from '../motor'
import { assentar, clarear, degrau, enferrujar, faixaClara, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { novoVistoNoCano, type TuboNaTela, type VistoNoCano } from './canoFino'

/** O cano cinza-arroxeado do feixe (o `#5b4a66` da pintura): é sempre este, seja qual for o metal dos outros. */
export const TONS_DO_ROXO: TonsDoMetal = {
  sombra: [0x45, 0x3a, 0x4d],
  meio: [0x5b, 0x4a, 0x66],
  luz: [0x79, 0x67, 0x82],
  faixa: [0xbc, 0xaa, 0xb6],
}
/** O pano de isolar: lona crua, encardida. */
const TONS_DO_PANO: TonsDoMetal = {
  sombra: [0x51, 0x45, 0x4b],
  meio: [0x74, 0x65, 0x60],
  luz: [0x97, 0x86, 0x7b],
  faixa: [0xad, 0x9c, 0x8e],
}
const NODOA_DO_PANO: Rgb = [0x5c, 0x45, 0x42]
const BARBANTE: TonsDoMetal = {
  sombra: [0x44, 0x37, 0x3a],
  meio: [0x6a, 0x56, 0x4c],
  luz: [0x94, 0x7c, 0x68],
  faixa: [0xa8, 0x90, 0x78],
}

/** Outro cano do feixe, visto deste: quanto está de través (positivo = à direita do caminho) e acima, e o raio (px). */
export interface Vizinho {
  readonly a: number
  readonly z: number
  readonly raio: number
}

/** O que passa por cima do cano ou o abraça (a braçadeira, a luva): onde, a meia largura e a altura acima do eixo dele. */
export interface CintaPorCima {
  readonly em: number
  readonly meia: number
  readonly z: number
}

/** De onde a luz vem, para cima (a do motor). */
const LUZ_DE_CIMA = 0.62

/** Quanto da luz um vizinho mais alto tira deste ponto (0 a 1): o raio que vai do ponto à luz passa por ele? */
function sombraDosVizinhos(vizinhos: readonly Vizinho[], raio: number, visto: VistoNoCano): number {
  let sombra = 0
  const norma = Math.hypot(visto.deTraves, LUZ_DE_CIMA)
  for (const v of vizinhos) {
    const [da, dw] = [v.a - visto.a * raio, v.z - visto.w * raio]
    if (da * visto.deTraves + dw * LUZ_DE_CIMA <= 0) continue
    const longe = Math.abs(da * LUZ_DE_CIMA - dw * visto.deTraves) / norma
    const cobre = 1 - degrau(v.raio * 0.62, v.raio * 1.3, longe)
    if (cobre > sombra) sombra = cobre
  }
  return sombra
}

/** A sombra que uma cinta deixa no cano, do lado de lá da luz: comprida onde a pele está longe dela, rente onde encosta. */
function sombraDasCintas(cintas: readonly CintaPorCima[], raio: number, k: number, visto: VistoNoCano): number {
  let sombra = 0
  const paraLa = visto.aoLongo < 0 ? 1 : -1
  const corre = Math.abs(visto.aoLongo) / LUZ_DE_CIMA
  for (const c of cintas) {
    const d = (visto.s - c.em) * paraLa - c.meia
    if (d > 16 * k || d < -2 * c.meia - 2 * k) continue
    const cai = Math.max(0, c.z - visto.w * raio) * corre
    const cobre = d > -c.meia ? 1 - degrau(cai - 0.9 * k, cai + 1.5 * k, d) : 0.5 * (1 - degrau(0, 1.6 * k, -d - 2 * c.meia))
    if (cobre > sombra) sombra = cobre
  }
  return sombra
}

/** A luz fria que volta do chão, na barriga do cano. */
function rebater(s: Float32Array, visto: VistoNoCano): void {
  if (visto.rebatida < 0.25 || visto.direta > 0.12) return
  const fria = degrau(0.3, 0.85, visto.rebatida)
  s[0] += 10 * fria
  s[1] += 12 * fria
  s[2] += 17 * fria
}

/** O cano roliço perde luz nas duas beiras, onde a pele quase some de vista. */
function arredondar(s: Float32Array, visto: VistoNoCano): void {
  clarear(s, 0.72 + 0.3 * Math.sqrt(1 - visto.c * visto.c))
}

export interface PeleDoCano {
  readonly tubo: TuboNaTela
  readonly tons: TonsDoMetal
  readonly raio: number
  readonly k: number
  /** As luvas e as braçadeiras: fazem sombra no cano, e é junto delas que a ferrugem nasce. */
  readonly cintas: readonly CintaPorCima[]
  readonly vizinhos: readonly Vizinho[]
  /** De onde sai o sorteio deste cano: dois canos não brilham no mesmo lugar. */
  readonly sorte: number
  /** O escuro de quem entra no ralo, de 0 (claro) a 1, pelo ponto da tela e a altura do eixo nele. */
  readonly escuroEm?: (X: number, Y: number, z: number) => number
}

/** O metal do cano: a faixa clara macia, a tinta gasta em manchas compridas e o bolor das juntas. */
export function peleDeMetal(p: PeleDoCano): Textura {
  const { tubo, tons, raio, k, cintas, vizinhos, sorte, escuroEm } = p
  const visto = novoVistoNoCano()
  return (_u, _v, X, Y, peca, s) => {
    if (tubo.sobra(X, Y)) {
      s[5] = 0
      return
    }
    tubo.ler(X, Y, visto)
    const ao = visto.s / k
    const sombra = Math.max(sombraDosVizinhos(vizinhos, raio, visto), sombraDasCintas(cintas, raio, k, visto))
    const mancha = ruido(ao * 0.024 + sorte * 7.3 + peca.su, visto.c * 0.6 + 2.1)
    const pincel = ruido(ao * 0.21 + peca.sv, visto.c * 2.1 + sorte)
    const direta = visto.direta * (1 - 0.62 * sombra) - 0.12 * sombra
    pintarTom(tons, direta - 0.06 + mancha * 0.2 + pincel * 0.08, s)
    arredondar(s, visto)

    // A faixa clara cresce e morre ao longo do cano: um fio vivo e um halo em volta dele.
    const vida = 0.5 + 0.66 * degrau(-0.34, 0.3, ruido(ao * 0.0135 + sorte * 11.7, 6.4 + peca.su))
    const faixa = faixaClara(1 - visto.lombo, 2.1 + 1.2 * mancha) * visto.ganho * vida * (1 + pincel * 0.6) * (1 - 0.94 * sombra) * degrau(1, 0.8, Math.abs(visto.c))
    puxar(s, tons.faixa, Math.min(0.86, faixa * 0.94))

    let ferrugem = 0
    for (let i = 0; i < cintas.length; i += 1) {
      const d = (Math.abs(visto.s - cintas[i].em) - cintas[i].meia) / k
      if (d > 15) continue
      const lado = visto.s < cintas[i].em ? 2 : 9
      const alcance = 2.2 + 8 * degrau(-0.2, 0.5, ruido(visto.c * 2.6 + i * 3.1 + sorte, lado + i) + 0.5 * ruido(visto.c * 6.5 + i, lado))
      ferrugem = Math.max(ferrugem, 0.6 * (1 - degrau(0.1, 1, Math.max(0, d) / alcance)))
    }
    // A tinta que já se foi em manchas compridas, sempre fora da faixa clara.
    ferrugem = Math.max(ferrugem, 0.44 * degrau(0.12, 0.4, ruido(ao * 0.045 + sorte * 3.9, visto.c * 0.8 + 11)) * degrau(0.98, 0.84, visto.lombo))
    if (ferrugem > 0.02) {
      const salpico = ruido(ao * 0.6 + sorte, visto.c * 5)
      enferrujar(s, Math.min(0.78, Math.max(0, ferrugem * (1 + pincel + salpico * 0.8))), Math.min(1, Math.max(0, 0.22 + mancha * 0.8 + salpico * 0.6)), Math.max(0.1, direta))
    }

    rebater(s, visto)
    clarear(s, 1 + mancha * 0.14)
    const escuro = escuroEm === undefined ? 0 : escuroEm(X, Y, visto.z)
    if (escuro > 0) clarear(s, 1 - escuro)
    assentar(s)
  }
}

/** A luva: um anel curto, mais grosso que o cano, com a quina viva dos dois lados e um sulco no meio. */
export function peleDaLuva(tubo: TuboNaTela, tons: TonsDoMetal, raio: number, k: number, vizinhos: readonly Vizinho[]): Textura {
  const visto = novoVistoNoCano()
  const l = tubo.comprimento
  return (_u, _v, X, Y, peca, s) => {
    tubo.ler(X, Y, visto)
    if (visto.passou > 0.4) {
      // A testa da luva, virada para quem olha: está de costas para a luz.
      pintarTom(tons, -0.12, s)
      assentar(s)
      return
    }
    const sombra = sombraDosVizinhos(vizinhos, raio, visto)
    const daPonta = Math.min(visto.s, l - visto.s) / k
    const sulco = Math.max(0, 1 - Math.abs(visto.s - l * 0.5) / (0.8 * k))
    const mancha = ruido(visto.c * 1.4 + peca.su, visto.s * 0.1)
    const direta = visto.direta * (1 - 0.6 * sombra)
    pintarTom(tons, direta + mancha * 0.2, s)
    arredondar(s, visto)
    puxar(s, tons.faixa, Math.min(0.94, faixaClara(1 - visto.lombo, 1.6) * visto.ganho * (1 - sombra)))
    enferrujar(s, degrau(0, 0.4, mancha) * 0.5, 0.55, Math.max(0.1, direta))
    if (daPonta < 1) puxar(s, tons.faixa, (1 - daPonta) * 0.34 * Math.max(0, direta))
    rebater(s, visto)
    clarear(s, 1 - 0.34 * sulco)
    assentar(s)
  }
}

/** Passo da tira de pano enrolada e a meia grossura do barbante (px do protótipo). */
const PASSO_DA_TIRA = 9.4
const MEIO_BARBANTE = 0.95

export interface PeleDoPano {
  readonly tubo: TuboNaTela
  readonly raio: number
  readonly k: number
  /** Onde o barbante dá as duas voltas (px andados a partir do começo deste pedaço de pano). */
  readonly amarrasEm: readonly number[]
  readonly vizinhos: readonly Vizinho[]
  readonly cintas: readonly CintaPorCima[]
  /** Quanto a ponta do pano desfiou, em cada lado: de 0 (cortada reta, na borda) a 1. */
  readonly desfiado: readonly [number, number]
}

/** O pano: uma tira enrolada em espiral, cada volta por cima da outra, apertada de espaço em espaço pelo barbante. */
export function peleDoPano(p: PeleDoPano): Textura {
  const { tubo, raio, k, amarrasEm, vizinhos, cintas, desfiado } = p
  const visto = novoVistoNoCano()
  const l = tubo.comprimento / k
  return (_u, _v, X, Y, peca, s) => {
    if (tubo.sobra(X, Y)) {
      s[5] = 0
      return
    }
    tubo.ler(X, Y, visto)
    const ao = visto.s / k
    const emVolta = Math.atan2(visto.a, visto.w)
    // A ponta que ninguém costurou: acaba em fiapos.
    const fiapo = 1.2 + 3.4 * degrau(-0.3, 0.4, ruido(emVolta * 4.2 + peca.su, 3.3))
    const daPonta = Math.min(desfiado[0] > 0 ? ao - fiapo * desfiado[0] : 99, desfiado[1] > 0 ? l - ao - fiapo * desfiado[1] : 99)
    if (daPonta < 0) {
      s[5] = 0
      return
    }
    const torto = ruido(ao * 0.07 + peca.sv, 4.4) * 0.7
    const fase = ao / PASSO_DA_TIRA + emVolta * 0.2 + torto
    const tira = Math.floor(fase)
    const naTira = fase - tira
    const sombra = Math.max(sombraDosVizinhos(vizinhos, raio, visto), sombraDasCintas(cintas, raio, k, visto))
    const ruga = ruido(ao * 0.3 + tira * 2.7, emVolta * 1.5 + peca.su)
    const trama = ruido(ao * 1.5 + peca.sv, emVolta * 6.5)
    const direta = visto.direta * (1 - 0.6 * sombra) - 0.1 * sombra
    // A beira de cada volta sobressai: pega luz nela e faz sombra na volta de baixo.
    const beira = degrau(0.8, 0.94, naTira) * (1 - degrau(0.95, 1, naTira))
    const pe = 1 - degrau(0, 0.2, naTira)
    pintarTom(TONS_DO_PANO, direta * 1.08 + 0.06 + ruga * 0.34 + beira * 0.22, s)
    puxar(s, TONS_DO_PANO.faixa, Math.min(0.5, faixaClara(1 - visto.lombo, 5) * visto.ganho * 0.5 * (1 - sombra)))
    const nodoa = degrau(0.02, 0.4, ruido(ao * 0.06 + peca.su + 3, emVolta * 0.5 + tira * 0.4))
    puxar(s, NODOA_DO_PANO, nodoa * 0.62)
    arredondar(s, visto)
    clarear(s, (1 + trama * 0.16 + ruido(tira * 3.3, 1.2) * 0.22) * (1 - 0.34 * pe))
    if (daPonta < 2) clarear(s, 0.8 + 0.1 * daPonta)

    for (const em of amarrasEm) {
      const x = ao - em / k - emVolta * 0.5
      if (x > 6 || x < -6) continue
      const d = Math.min(Math.abs(x - 1.15), Math.abs(x + 1.15))
      if (d < MEIO_BARBANTE) {
        // Dois fios torcidos: um risco de través em cada volta.
        const torcida = Math.sin(emVolta * 9 + x * 2.4) * 0.16
        pintarTom(BARBANTE, direta + 0.12 + torcida - 0.3 * (d / MEIO_BARBANTE) * (d / MEIO_BARBANTE), s)
      } else {
        // O pano franze e afunda junto do barbante.
        clarear(s, 1 - 0.36 * (1 - degrau(MEIO_BARBANTE, 3.6, d)) * (1 + ruido(emVolta * 5, em) * 0.8))
      }
    }
    rebater(s, visto)
    assentar(s)
  }
}
