/**
 * A MESA DE ROCHA vista de cima (22/12/2026; não é carimbo): o tampo de contorno mole e, em volta, a parede em camadas,
 * uma saindo de baixo da outra. É a peça do platô (`platoDeRocha.ts`).
 *
 * A parede é pintada DESENROLADA: em cada ponto a conta acha quanto falta para o contorno do tampo (`d`) e quanto já se
 * andou por ele (`s`). Junta, degrau, lasca e risco são escritos nessas duas medidas, então seguem a curva sozinhos. Ela
 * é larga onde a rocha dá as costas para a luz e quase some do outro lado, como se vê de cima.
 *
 * A peça tem meio milhão de pixels e a conta do `d` é cara: ela é feita uma vez, numa grade de 2 px, e o pixel só lê.
 * O que depende só de `s` (largura, quinas, juntas, luz) fica em tabela.
 */
import { hash, passoSuave, type Rgb } from '../../texturas/ruido'
import { ruido, texturaDaClasse, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { limitar, misturarCor } from '../../texturas/meioTermo/moveis/muroEmRuina'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { TOM_DA_NEVE, TOM_DA_NEVE_NA_SOMBRA } from '../../texturas/meioTermo/moveis/bonecoDeNeve'
import { LUZ_X, LUZ_Y } from './_folha'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { corDaLuz, escuroDaRocha, girar } from './_rochaGrande'

// ---------- o contorno mole ----------

/** Em quantas retas vira cada trecho entre dois pontos escritos. */
const PARTES = 8
/** O lado do quadradinho que guarda a reta mais perto, em px: nele a busca é feita reta por reta. */
const CELULA = 8

interface ContornoMole {
  readonly b: readonly [number, number, number, number]
  /** O comprimento da volta inteira, em px. */
  readonly volta: number
  /** Para onde a rocha olha naquele ponto da volta. */
  readonly olha: (s: number) => Ponto
  /**
   * Enche `d` (distância até o contorno, negativa dentro) e `s` (quanto se andou por ele) numa grade que começa em
   * `x0`, `y0` e anda de `passo` em `passo`.
   */
  readonly encher: (d: Float32Array, s: Float32Array, x0: number, y0: number, colunas: number, linhas: number, passo: number) => void
}

/** A curva que passa pelos pontos escritos (Catmull-Rom fechada), em retas curtas. */
function curva(pontos: readonly Ponto[]): Ponto[] {
  const n = pontos.length
  return pontos.flatMap((b, i) => {
    const a = pontos[(i + n - 1) % n]
    const c = pontos[(i + 1) % n]
    const d = pontos[(i + 2) % n]
    return Array.from({ length: PARTES }, (_, k): Ponto => {
      const t = k / PARTES
      const eixo = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
      return [eixo(0), eixo(1)]
    })
  })
}

function contornoMole(escritos: readonly Ponto[]): ContornoMole {
  const linha = curva(escritos)
  const area = linha.reduce((soma, [ax, ay], i) => {
    const [bx, by] = linha[(i + 1) % linha.length]
    return soma + ax * by - bx * ay
  }, 0)
  // Na tela o y desce: com a área positiva a volta corre no sentido do relógio e o lado de fora é o esquerdo.
  if (area < 0) linha.reverse()
  const n = linha.length
  const ax = Float64Array.from(linha, (p) => p[0])
  const ay = Float64Array.from(linha, (p) => p[1])
  const ux = new Float64Array(n)
  const uy = new Float64Array(n)
  const comprimento = new Float64Array(n)
  const inicio = new Float64Array(n + 1)
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n
    const l = Math.hypot(ax[j] - ax[i], ay[j] - ay[i]) || 1e-6
    ux[i] = (ax[j] - ax[i]) / l
    uy[i] = (ay[j] - ay[i]) / l
    comprimento[i] = l
    inicio[i + 1] = inicio[i] + l
  }

  // O que a busca achou: a distância ao quadrado, o andado na reta e qual reta. Em vetor porque número solto capturado
  // por função é guardado na memória a cada escrita, e a busca roda cem mil vezes.
  const achou = new Float64Array(3)
  const tentar = (i: number, x: number, y: number): void => {
    const px = x - ax[i]
    const py = y - ay[i]
    let t = px * ux[i] + py * uy[i]
    if (t < 0) t = 0
    else if (t > comprimento[i]) t = comprimento[i]
    const ex = px - t * ux[i]
    const ey = py - t * uy[i]
    const q = ex * ex + ey * ey
    if (q < achou[0]) {
      achou[0] = q
      achou[1] = t
      achou[2] = i
    }
  }

  const encher: ContornoMole['encher'] = (d, s, x0, y0, colunas, linhas, passo) => {
    // Primeiro, em cada canto de quadradinho, a reta mais perto entre todas. No ponto bastam as dos quatro cantos em
    // volta e as vizinhas da vencedora.
    const cx = Math.ceil(((colunas - 1) * passo) / CELULA) + 1
    const cy = Math.ceil(((linhas - 1) * passo) / CELULA) + 1
    const perto = new Uint16Array(cx * cy)
    for (let j = 0; j < cy; j += 1) {
      for (let i = 0; i < cx; i += 1) {
        achou[0] = Infinity
        for (let k = 0; k < n; k += 1) tentar(k, x0 + i * CELULA, y0 + j * CELULA)
        perto[j * cx + i] = achou[2]
      }
    }
    for (let j = 0; j < linhas; j += 1) {
      const y = y0 + j * passo
      const nj = Math.min(cy - 2, Math.floor((j * passo) / CELULA)) * cx
      for (let i = 0; i < colunas; i += 1) {
        const x = x0 + i * passo
        const no = nj + Math.min(cx - 2, Math.floor((i * passo) / CELULA))
        const p = perto[no]
        const q = perto[no + 1]
        const r = perto[no + cx]
        const o = perto[no + cx + 1]
        achou[0] = Infinity
        tentar(p, x, y)
        if (q !== p) tentar(q, x, y)
        if (r !== p && r !== q) tentar(r, x, y)
        if (o !== p && o !== q && o !== r) tentar(o, x, y)
        const venceu = achou[2]
        tentar(venceu === 0 ? n - 1 : venceu - 1, x, y)
        tentar(venceu === n - 1 ? 0 : venceu + 1, x, y)
        const reta = achou[2]
        const fora = (x - ax[reta]) * uy[reta] - (y - ay[reta]) * ux[reta] > 0
        d[j * colunas + i] = fora ? Math.sqrt(achou[0]) : -Math.sqrt(achou[0])
        s[j * colunas + i] = inicio[reta] + achou[1]
      }
    }
  }

  /** De quantas retas para cada lado sai a média: sem ela a largura da parede pulava em cada quina da curva. */
  const vizinhas = 2
  const olha = (s: number): Ponto => {
    let i = 0
    while (i < n - 1 && inicio[i + 1] <= s) i += 1
    let nx = 0
    let ny = 0
    for (let k = -vizinhas; k <= vizinhas; k += 1) {
      const m = (i + k + n) % n
      nx += uy[m]
      ny -= ux[m]
    }
    const l = Math.hypot(nx, ny) || 1
    return [nx / l, ny / l]
  }
  return { b: [Math.min(...ax), Math.min(...ay), Math.max(...ax), Math.max(...ay)], volta: inicio[n], olha, encher }
}

// ---------- a mesa ----------

/** O tanto de luz do tampo, fora das manchas. */
export const LUZ_DO_TAMPO = 0.62

export interface MesaEscrita {
  /** Os pontos por onde passa a beira do tampo, em px, como a mesa aparece na tela. */
  readonly contorno: readonly Ponto[]
  /** Quanto a parede aparece do lado da sombra, em px. */
  readonly parede: number
  /** De quantas camadas é a parede: de 2 a 4. */
  readonly camadas: number
}

/** De quantos em quantos px anda a tabela da volta, e a grade. */
const PASSO = 1.5
const GRADE = 2
/** Quanto a grade passa da parede, em px: a sombra de contato ainda pergunta ali. */
const SOBRA = 16
/** De quantos lugares da tabela, para cada lado, sai a média da largura da parede. */
const ALISA = 9
/** Quanto a parede aparece do lado da luz, em px. */
const PAREDE_NA_LUZ = 4.5
/** Quanto de cada camada (fora a primeira) é o patamar de cima dela; o resto é a face. */
const PATAMAR = 0.36
/** Até onde do tampo a beira manda, em px: chanfro, trinca que entra e neve gasta. Dali para dentro só a mancha. */
const BEIRA = 24
/** A grossura da neve na beira dela, em px, e quanto ela azula do lado da sombra. */
const LABIO_DA_NEVE = 4.5
const LABIO_AZUL = 0.75

interface Camada {
  /** Até onde a camada vai, a partir do contorno. */
  readonly fora: Float32Array
  /** Onde o patamar acaba e a face começa a cair. */
  readonly quina: Float32Array
  /** Quanto falta para a junta mais perto. */
  readonly junta: Float32Array
  /** Quanto cada lasca da face sai do tom da camada. */
  readonly tom: Float32Array
  /** A que altura da face corre o risco da quebra (0 a 1); negativo no bloco que não tem. */
  readonly risco: Float32Array
}

export interface Mesa {
  readonly forma: Forma
  /** Só o tampo, para prender trinca e pedrisco nele. */
  readonly tampo: Forma
  readonly textura: (escada: EscadaDaPedra, neve: boolean) => Textura
}

/** O valor entre os quatro nós da grade. Fora dela, longe. */
function naGrade(g: Float32Array, colunas: number, linhas: number, gx: number, gy: number): number {
  if (gx < 0 || gy < 0 || gx >= colunas - 1 || gy >= linhas - 1) return SOBRA
  const i = gx | 0
  const j = gy | 0
  const no = j * colunas + i
  // Bem para dentro o valor exato não muda nada: poupa a conta em quase todo ponto do tampo.
  return g[no] < -4 * GRADE ? g[no] : entreNos(g, no, colunas, gx - i, gy - j)
}

function entreNos(g: Float32Array, no: number, colunas: number, fx: number, fy: number): number {
  const a = g[no] + (g[no + 1] - g[no]) * fx
  const b = g[no + colunas] + (g[no + colunas + 1] - g[no + colunas]) * fx
  return a + (b - a) * fy
}

/** Quanto se andou na volta. Onde ela emenda (e na dobra de um recuo) os quatro nós discordam: vale o mais perto. */
function andadoNaVolta(g: Float32Array, no: number, colunas: number, fx: number, fy: number): number {
  const a = g[no]
  const b = g[no + 1]
  const c = g[no + colunas]
  const d = g[no + colunas + 1]
  if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 12) return fy < 0.5 ? (fx < 0.5 ? a : b) : fx < 0.5 ? c : d
  return entreNos(g, no, colunas, fx, fy)
}

function naVolta(tabela: Float32Array, i: number, g: number): number {
  return tabela[i] + (tabela[i + 1] - tabela[i]) * g
}

/** Da mesa escrita à peça pronta, com o `giro` que falta. */
export function fazerMesa(escrita: MesaEscrita, giro: number, numero: number): Mesa {
  const contorno = contornoMole(escrita.contorno.map((p) => girar(giro, p)))
  const total = Math.floor(contorno.volta / PASSO)

  // Quanto a rocha dá as costas para a luz (-1 a 1), quanto a parede aparece ali e a luz da face e do patamar.
  const costas = new Float32Array(total)
  const crua = new Float32Array(total)
  const luzDaFace = new Float32Array(total)
  const luzDoPatamar = new Float32Array(total)
  for (let i = 0; i < total; i += 1) {
    const [nx, ny] = contorno.olha(i * PASSO)
    const c = -(nx * LUZ_X + ny * LUZ_Y)
    costas[i] = c
    crua[i] = PAREDE_NA_LUZ + (escrita.parede - PAREDE_NA_LUZ) * passoSuave(-0.5, 0.62, c) * (0.92 + 0.3 * ruido(i * 0.021 + numero * 3.7, 5))
    luzDaFace[i] = Math.max(-0.3, 0.2 - 0.58 * c)
    luzDoPatamar[i] = 0.6 - 0.19 * c
  }
  // Na ponta de uma gota a rocha vira as costas de uma vez: sem a média, a parede saltava ali.
  const larga = crua.map((_, i) => {
    let soma = 0
    for (let k = -ALISA; k <= ALISA; k += 1) soma += crua[(i + k + total) % total]
    return soma / (2 * ALISA + 1)
  })

  /** Os blocos de uma camada, em sequência pela volta: cada um avança, entorta e se parte em lascas de tom próprio. */
  const camada = (k: number, ate: (i: number) => number, menor: number, maior: number, avanca: number): Camada => {
    const c: Camada = { fora: new Float32Array(total), quina: new Float32Array(total), junta: new Float32Array(total), tom: new Float32Array(total), risco: new Float32Array(total) }
    let i = 0
    for (let bloco = 0; i < total; bloco += 1) {
      const sorte = (salto: number): number => hash(bloco, numero * 31 + k, 8800 + salto)
      const quantos = Math.round((menor + (maior - menor) * sorte(1) ** 1.4) / PASSO)
      // O último bloco fica com a sobra, para não nascer um caco na emenda da volta.
      const fim = total - (i + quantos) < menor / PASSO ? total : i + quantos
      const sai = (sorte(2) - 0.5) * 2 * avanca
      const torce = (sorte(3) - 0.5) * 1.7 * avanca
      const tom = (sorte(4) - 0.5) * 0.26
      const risco = sorte(5) < 0.55 ? 0.26 + 0.5 * sorte(6) : -1
      const lascas = 1 + Math.floor(sorte(7) * 3)
      const primeiro = i
      for (; i < fim; i += 1) {
        const u = (i - primeiro) / (fim - primeiro)
        const junta = Math.min(i - primeiro, fim - i) * PASSO
        // Do lado da luz a parede é um fio: ali o bloco não avança, senão a beira vira serra.
        const cheia = limitar((larga[i] - PAREDE_NA_LUZ) / (escrita.parede - PAREDE_NA_LUZ), 0, 1) ** 1.4
        const canto = junta < 4 ? (1 - junta / 4) ** 2 * 2.4 : 0
        // As lascas têm larguras desiguais: a raiz junta as primeiras.
        const lasca = Math.floor(u ** (0.6 + 0.9 * sorte(8)) * lascas)
        c.fora[i] = ate(i) + (sai + torce * (u - 0.5) - canto) * (0.12 + 0.88 * cheia) + ruido(i * 0.19 + k * 9, numero * 2.3) * (0.7 + 1.6 * cheia)
        c.junta[i] = junta
        c.tom[i] = tom + (hash(bloco * 5 + lasca, numero * 31 + k, 8809) - 0.5) * 0.28
        c.risco[i] = risco
      }
    }
    return c
  }

  // A beira do tampo é a camada de cima; as da parede vêm de dentro para fora, e nenhuma volta para dentro da anterior.
  const beira = camada(0, () => 0, 26, 92, 2.8)
  const fatias = Array.from({ length: escrita.camadas }, (_, k) => 1 + 0.5 * hash(k, numero, 8820) + (k === 0 ? 0.15 : 0))
  const soma = fatias.reduce((a, b) => a + b, 0)
  let andou = 0
  let anterior = beira.fora
  const camadas = fatias.map((fatia, k): Camada => {
    andou += fatia / soma
    const ateAqui = andou
    const c = camada(k + 1, (i) => larga[i] * ateAqui, 13, 56, 4.4)
    for (let i = 0; i < total; i += 1) {
      const tem = Math.max((larga[i] * fatia * 0.55) / soma, c.fora[i] - anterior[i])
      c.fora[i] = anterior[i] + tem
      c.quina[i] = anterior[i] + (k === 0 ? 0 : tem * PATAMAR)
    }
    anterior = c.fora
    return c
  })
  const ultima = camadas[camadas.length - 1].fora

  /**
   * O chanfro da beira, lascado em trechos: num o canto está inteiro, no outro ele perdeu até 9 px. Com a largura igual
   * na volta toda o platô lia como bandeja.
   */
  const chanfro = new Float32Array(total)
  for (let i = 0, trecho = 0; i < total; trecho += 1) {
    const quantos = Math.round((14 + 46 * hash(trecho, numero, 8821)) / PASSO)
    const funda = hash(trecho, numero, 8822) < 0.34 ? 0.8 : 2.5 + 7 * hash(trecho, numero, 8823)
    const cai = hash(trecho, numero, 8824)
    for (let j = 0; j < quantos && i < total; j += 1, i += 1) chanfro[i] = funda * (1 - 0.75 * Math.abs(j / quantos - cai))
  }

  // ---------- a grade ----------
  const r1 = numero * 13.7
  const r2 = numero * 4.9
  const sobra = escrita.parede * 1.2 + SOBRA
  const x0 = contorno.b[0] - sobra
  const y0 = contorno.b[1] - sobra
  const colunas = Math.ceil((contorno.b[2] + sobra - x0) / GRADE) + 1
  const linhas = Math.ceil((contorno.b[3] + sobra - y0) / GRADE) + 1
  const doTampo = new Float32Array(colunas * linhas)
  const daVolta = new Float32Array(colunas * linhas)
  contorno.encher(doTampo, daVolta, x0, y0, colunas, linhas, GRADE)
  const doPe = new Float32Array(colunas * linhas)
  // A luz do tampo, em manchas largas de borda quase marcada, e o tanto de quente que cada canto da rocha tem.
  const mancha = new Float32Array(colunas * linhas)
  const morna = new Float32Array(colunas * linhas)
  const caixa: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let j = 0, o = 0; j < linhas; j += 1) {
    const y = y0 + j * GRADE
    for (let i = 0; i < colunas; i += 1, o += 1) {
      const x = x0 + i * GRADE
      const n = Math.min(total - 1, Math.floor(daVolta[o] / PASSO))
      doPe[o] = doTampo[o] - ultima[n]
      if (doPe[o] > 0) continue
      caixa[0] = Math.min(caixa[0], x)
      caixa[1] = Math.min(caixa[1], y)
      caixa[2] = Math.max(caixa[2], x)
      caixa[3] = Math.max(caixa[3], y)
      morna[o] = ruido(x * 0.017 + 9 + r1, y * 0.017 + r2) * 5
      if (doTampo[o] > 4) continue
      const miudo = ruido(x * 0.13 + r1, y * 0.13 + r2)
      const clara = passoSuave(-0.02, 0.07, ruido(x * 0.021 + r2, y * 0.021 + r1) + miudo * 0.05)
      const gasta = passoSuave(0.05, 0.12, ruido(x * 0.036 + r1 + 50, y * 0.036 + r2) + miudo * 0.06)
      mancha[o] = LUZ_DO_TAMPO - 0.02 + clara * 0.1 - gasta * 0.07 + miudo * 0.06
    }
  }

  const forma: Forma = { b: [caixa[0] - GRADE, caixa[1] - GRADE, caixa[2] + GRADE, caixa[3] + GRADE], d: (x, y) => naGrade(doPe, colunas, linhas, (x - x0) / GRADE, (y - y0) / GRADE) }
  const tampo: Forma = { b: contorno.b, d: (x, y) => naGrade(doTampo, colunas, linhas, (x - x0) / GRADE, (y - y0) / GRADE) + 1.5 }

  const textura = (escada: EscadaDaPedra, neve: boolean): Textura => {
    const grao = texturaDaClasse('pedra')
    const escuro = escuroDaRocha(escada)
    return (u, v, x, y, p, s, escala) => {
      const gx = limitar((x - x0) / GRADE, 0, colunas - 1.01)
      const gy = limitar((y - y0) / GRADE, 0, linhas - 1.01)
      const no = (gy | 0) * colunas + (gx | 0)
      const fx = gx - (gx | 0)
      const fy = gy - (gy | 0)
      const d = entreNos(doTampo, no, colunas, fx, fy)
      let luz = entreNos(mancha, no, colunas, fx, fy)
      let branco = neve ? 1 : 0
      let labio = 0
      let traco = 0
      if (d > -BEIRA) {
        const volta = andadoNaVolta(daVolta, no, colunas, fx, fy)
        const f = Math.min(total - 1.001, volta / PASSO)
        const i = f | 0
        const g = f - i
        const c = costas[i]
        const daBeira = naVolta(beira.fora, i, g) - d
        if (daBeira > 0) {
          const lasca = naVolta(chanfro, i, g)
          if (daBeira < lasca) luz += limitar((lasca - daBeira) * escala, 0, 1) * (c < 0 ? 0.06 - 0.24 * c : 0.06 - 0.2 * c)
          if (daBeira < 1.5) luz += (1 - daBeira / 1.5) * (0.1 + 0.16 * limitar(c, 0, 1))
          if (neve) {
            const daNeve = daBeira - 5 - 9 * ruido(volta * 0.05 + r1, 8) - ruido(x * 0.13 + r1, y * 0.13 + r2) * 5
            branco = passoSuave(0, 0.9, daNeve)
            // A neve tem grossura: a beira dela arredonda, clara para a luz e azul para a sombra. Chapada, lia como tinta.
            labio = limitar(1 - daNeve / LABIO_DA_NEVE, 0, 1) * limitar(c * 1.5, -1, 1)
            if (labio > 0 && daNeve < 0) luz -= 0.16 * limitar(1 + daNeve / 3, 0, 1) * labio
          }
        } else {
          let k = 0
          let dentro = d + daBeira
          let fora = naVolta(camadas[0].fora, i, g)
          while (k < camadas.length - 1 && d > fora) {
            k += 1
            dentro = fora
            fora = naVolta(camadas[k].fora, i, g)
          }
          const esta = camadas[k]
          const quina = naVolta(esta.quina, i, g)
          const cheia = limitar((larga[i] - 7) / 14, 0, 1)
          const face = limitar((d - quina) * escala + 0.5, 0, 1)
          const desce = limitar((d - quina) / Math.max(1, fora - quina), 0, 1)
          // A face escurece para o pé e tem a estria deitada da quebra.
          const daFace = luzDaFace[i] + esta.tom[i] + (ruido(volta * 0.05 + k * 7, d * 0.4 + r1) * 0.14 - 0.16 * desce) * cheia
          luz = daFace
          if (face < 1) {
            // O patamar começa na sombra da camada de cima, e a quina dele é o fio claro.
            const sobe = limitar((d - dentro) / Math.max(1, quina - dentro), 0, 1)
            const doPatamar = luzDoPatamar[i] + esta.tom[i] * 0.4 - 0.42 * limitar(c, 0, 1) * cheia * (1 - passoSuave(0, 0.85, sobe))
            luz = doPatamar + (daFace - doPatamar) * face
            if (neve && k > 0) branco = (1 - face) * passoSuave(0.1, 0.45, sobe + ruido(x * 0.17 + r1, y * 0.17 + r2) * 0.5)
          }
          if (!neve || k === 0 || face === 1) branco = 0
          const daQuina = Math.abs(d - quina - 0.4)
          if (k > 0 && daQuina < 1.1) luz += (1 - daQuina / 1.1) * 0.16 * cheia
          const junta = naVolta(esta.junta, i, g)
          const grossa = 0.6 + 0.9 * desce
          if (junta < grossa + 0.5) traco = limitar((grossa + 0.5 - junta) * 1.2, 0, 1) * cheia * (0.4 + 0.6 * face)
          else if (junta < grossa + 2) luz += (grossa + 2 - junta) * 0.07 * cheia * face
          if (esta.risco[i] > 0) {
            const doRisco = Math.abs(d - quina - (fora - quina) * (esta.risco[i] + ruido(volta * 0.08, k * 5 + r2) * 0.16))
            if (doRisco < 0.9) traco = Math.max(traco, (0.9 - doRisco) * 0.7 * cheia * face)
          }
        }
      }
      if (grao !== null) grao(u, v, x, y, p, s, escala)
      s[3] *= 0.5
      s[6] *= 0.4
      corDaLuz(escada, luz, s)
      const quente = entreNos(morna, no, colunas, fx, fy)
      s[0] += quente
      s[1] += quente * 0.3
      s[2] -= quente
      if (traco > 0) misturarCor(s, escuro, limitar(traco, 0, 1) * 0.8)
      if (branco > 0) {
        misturarCor(s, TOM_DA_NEVE, branco)
        // O vento deixa a neve em ondas rasas, atravessadas à luz.
        const onda = ruido((x + y) * 0.012 + r1, (x - y) * 0.045 + r2)
        misturarCor(s, TOM_DA_NEVE_NA_SOMBRA, branco * limitar(limitar((0.66 - luz) * 1.4 + onda * 0.5, 0, 0.35) + labio * LABIO_AZUL, 0, LABIO_AZUL))
        s[3] *= 1 - branco
      }
    }
  }
  return { forma, tampo, textura }
}

/** O que a mesa nevada tem de cor além da rocha: para a conferência do carimbo. */
export const TONS_DA_NEVE: readonly Rgb[] = [TOM_DA_NEVE, TOM_DA_NEVE_NA_SOMBRA]
