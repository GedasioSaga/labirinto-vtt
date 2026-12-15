/**
 * O FLANGE E A ALMA DO TUBULÃO (14/12/2026): as medidas do cano gigante, o colar aparafusado de cada ponta e o escuro de
 * dentro. Na vista de cima o flange é uma volta larga com as porcas do lado de dentro; na 3/4, a ponta virada para quem
 * olha mostra a face redonda, os parafusos de frente e a alma.
 */
import { caixa, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca, type Textura } from '../motor'
import { contornoDaCorrente, luzDoTrecho, novoPontoVisto, olharADentro, olharOTubo, secaoNaTela, uniaoDe, type Olhar, type PecaNaVista, type Trecho } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, faixaClara, mistura, PISO_DE_AMEIXA, pintarTom, puxar, type TonsDoMetal } from './chapa'

// ---------- as medidas (px do protótipo, num tubulão de 3 casas; 56 px = 1 casa) ----------

const LADO_DA_PEGADA = 168
const RAIO = 61.6
const ALTURA_DO_EIXO = 67.2
const RAIO_DO_FLANGE = 72.8
const LARGURA_DO_FLANGE = 16.8
const RAIO_DA_ALMA = 52
/** Os parafusos que se veem em cada flange, e a volta em que eles ficam. */
const PARAFUSOS = 10
const RAIO_DOS_PARAFUSOS = 67.5

export interface Medidas {
  /** Escala do desenho: 1 num tubulão de 3 casas. */
  readonly k: number
  readonly raio: number
  readonly altura: number
  readonly raioDoFlange: number
  readonly larguraDoFlange: number
  readonly raioDaAlma: number
  readonly raioDosParafusos: number
}

export function medidasDe(menorLado: number): Medidas {
  const k = menorLado / LADO_DA_PEGADA
  return {
    k,
    raio: RAIO * k,
    altura: ALTURA_DO_EIXO * k,
    raioDoFlange: RAIO_DO_FLANGE * k,
    larguraDoFlange: LARGURA_DO_FLANGE * k,
    raioDaAlma: RAIO_DA_ALMA * k,
    raioDosParafusos: RAIO_DOS_PARAFUSOS * k,
  }
}

/** Uma ponta do cano: onde o eixo acaba e para que lado ela está virada. */
export interface Ponta {
  readonly x: number
  readonly y: number
  readonly ox: number
  readonly oy: number
}

/** Os tons de cada parte do cano. */
export interface CoresDoCano {
  readonly corpo: TonsDoMetal
  readonly flange: TonsDoMetal
  readonly porca: TonsDoMetal
}

export function trechoDoFlange(p: Ponta, m: Medidas): Trecho {
  const l = m.larguraDoFlange
  return { ax: p.x - p.ox * l, ay: p.y - p.oy * l, ux: p.ox, uy: p.oy, comprimento: l, raio: m.raioDoFlange, altura: m.altura, desde: 0 }
}

// ---------- a volta ----------

/** A volta do flange: a faixa clara do cano continua nele, com a quina viva dos dois lados e o risco do torno. */
export function texturaDaVolta(t: Trecho, olhar: Olhar, tons: TonsDoMetal, k: number): Textura {
  const visto = novoPontoVisto()
  const olharAqui = olharOTubo([t], olhar, visto)
  const luz = luzDoTrecho(t, olhar)
  const l = t.comprimento
  const risco = l * 0.6
  return (_u, _v, X, Y, peca, s) => {
    olharAqui(X, Y)
    const sen = visto.a / t.raio
    const cos = visto.w / t.raio
    const volta = Math.atan2(sen, cos) * t.raio
    // No colar de viés (a boca) a volta é medida a partir do corte.
    const ao = visto.ao + (t.viesDe ?? 0) * visto.w + (t.tortoDe ?? 0) * visto.a
    const deDentro = Math.max(0, 1 - ao / (2.2 * k))
    const deFora = Math.max(0, 1 - (l - ao) / (2.2 * k))
    const noRisco = Math.max(0, 1 - Math.abs(ao - risco) / (1.1 * k))
    const depoisDoRisco = Math.max(0, 1 - Math.abs(ao - risco - 1.5 * k) / (1.1 * k))
    const direta = sen * luz.a + cos * luz.w
    pintarTom(tons, direta + (deFora - deDentro + depoisDoRisco * -0.5) * 0.6 * luz.s, s)
    const mancha = ruido(volta * 0.05 + peca.su, ao * 0.05)
    const faixa = faixaClara(1 - sen * luz.fa - cos * luz.fw, 0.9) * luz.ganho * 1.12
    puxar(s, tons.faixa, Math.min(0.95, faixa * (1 + mancha * 0.6)))
    // A ferrugem junta no risco e na junta com o cano vizinho, de largura desigual em volta.
    const alcance = (1.6 + 9 * degrau(-0.1, 0.5, ruido(volta * 0.07 + 9, 2.3 + t.ux))) * k
    const ferrugem = Math.max(0.6 * (1 - degrau(0.2, 1, (l - ao) / alcance)), 0.5 * (1 - degrau(0.1, 1, Math.abs(ao - risco) / (alcance * 0.7))))
    const salpico = ruido(volta * 0.4, ao * 0.5 + peca.sv)
    if (ferrugem > 0.02) enferrujar(s, ferrugem * (1 + salpico * 0.9), Math.min(1, 0.5 + salpico), direta)
    clarear(s, (1 + mancha * 0.16) * (1 - 0.4 * noRisco))
    assentar(s)
    s[3] += ruido(X * 0.9, Y * 0.9) * 0.03
  }
}

/** A porca de cada parafuso do flange, deitada ao longo do cano, com a ponta do parafuso sobrando dela. */
function porcas(p: Ponta, olhar: Olhar, m: Medidas, tons: TonsDoMetal, mat: MaterialDaPeca): PecaNaVista[] {
  const t = trechoDoFlange(p, m)
  const luz = luzDoTrecho(t, olhar)
  const deLado = p.oy === 0
  // O que aparece: de cima, a metade de cima da volta; na 3/4, do alto de trás até a barriga.
  const primeiro = olhar === 1 && deLado ? -45 : -90
  const passo = 180 / PARAFUSOS
  const [comprimento, meia, sobra, meiaPonta] = [5 * m.k, 3.9 * m.k, 2.4 * m.k, 2.2 * m.k]
  /** A caixa que vai de `de` a `ate` px para dentro do flange, com `larga` px para cada lado. */
  const deitada = (x: number, y: number, de: number, ate: number, larga: number, raio: number): Forma => {
    const [x0, x1] = [x - t.ux * de, x - t.ux * ate]
    const [y0, y1] = [y - t.uy * de, y - t.uy * ate]
    const [fx, fy] = deLado ? [0, larga] : [larga, 0]
    return caixa(Math.min(x0, x1) - fx, Math.min(y0, y1) - fy, Math.max(x0, x1) + fx, Math.max(y0, y1) + fy, raio)
  }
  return Array.from({ length: PARAFUSOS }, (_, i): PecaNaVista => {
    // O sinal de `a` acompanha o trecho; a frente na tela é sempre o lado de y maior.
    const angulo = ((primeiro + passo * (i + 0.5)) * Math.PI) / 180
    const paraAFrente = deLado ? t.ux : 1
    const a = Math.sin(angulo) * paraAFrente * m.raioDosParafusos
    const w = Math.cos(angulo) * m.raioDosParafusos
    const x = t.ax - t.uy * a
    const y = t.ay + t.ux * a - olhar * (m.altura + w)
    const direta = (a * luz.a + w * luz.w) / m.raioDosParafusos
    return {
      forma: uniaoDe([deitada(x, y, -0.6 * m.k, comprimento, meia, 1.4 * m.k), deitada(x, y, 0, comprimento + sobra, meiaPonta, 1.2 * m.k)]),
      mat,
      o: {
        bisel: 1.6 * m.k,
        contorno: 0.36,
        metal: 0,
        semente: 61100 + i,
        projeta: { dist: 1.8 * m.k, forca: 0.34, suave: 0.8 },
        textura: (_u, _v, X, Y, _p, s) => {
          // Três faces do sextavado: a do meio de frente, as outras tombadas para os dois lados.
          const atraves = (deLado ? Y - y : X - x) / meia
          pintarTom(tons, direta * 0.9 + 0.16 - 0.36 * degrau(-0.5, 0.5, atraves), s)
          assentar(s)
        },
      },
    }
  })
}

// ---------- a face e a alma ----------

/** A cabeça sextavada de um parafuso visto de frente, torcida cada uma do seu jeito. */
export function cabecaSextavada(x: number, y: number, raio: number, torcao: number): Forma {
  return poligono(Array.from({ length: 6 }, (_, i): Ponto => [x + Math.cos(torcao + (i * Math.PI) / 3) * raio, y + Math.sin(torcao + (i * Math.PI) / 3) * raio]))
}

/** Quanto a claridade entra pela ponta do cano antes de morrer (px), e onde ficam as emendas de dentro (vezes isso). */
const CLARIDADE_QUE_ENTRA = 20
const EMENDAS_DE_DENTRO = [0.9, 2.4] as const

/** O que muda de uma alma para outra. */
interface OpcoesDaAlma {
  readonly raio?: number
  readonly claridade?: number
  /** O que suja a parede de dentro, por cima do tom dela: `fundura` px adentro, a `volta` px da barriga. */
  readonly sujeira?: (fundura: number, volta: number, s: Float32Array) => void
}

/**
 * A alma do cano vista pela ponta do trecho: a parede de baixo ainda pega a claridade da boca, com as emendas das
 * chapas em arco, e o resto some no escuro. Não há alma se a ponta está de perfil ou de costas.
 */
export function almaDoCano(t: Trecho, m: Medidas, olhar: Olhar, cores: CoresDoCano, mat: MaterialDaPeca, opcoes: OpcoesDaAlma = {}): PecaNaVista[] {
  const { raio: r = m.raioDaAlma, claridade = CLARIDADE_QUE_ENTRA, sujeira } = opcoes
  const vies = t.viesAte ?? 0
  const torto = t.tortoAte ?? 0
  const forma = olhar * (t.uy + torto * t.ux) + vies > 0 ? secaoNaTela(t, true, r, olhar) : null
  if (forma === null) return []
  const visto = novoPontoVisto()
  const olharAqui = olharADentro(t, r, olhar, visto)
  return [
    {
      forma,
      mat,
      o: {
        bisel: 0,
        contorno: 0.18,
        metal: 0,
        semente: 61300,
        textura: (_u, _v, X, Y, peca, s) => {
          olharAqui(X, Y)
          const fundura = Math.max(0, t.comprimento - vies * visto.w - torto * visto.a - visto.ao)
          const volta = Math.atan2(visto.a, -visto.w) * r
          puxar(s, PISO_DE_AMEIXA, 1)
          const claro = Math.exp(-fundura / (claridade * m.k))
          const mancha = ruido(volta * 0.06 + peca.su, fundura * 0.03)
          puxar(s, mistura(cores.corpo.meio, cores.corpo.luz, claro), Math.min(1, claro * 0.8 * (1 + mancha * 0.5)))
          // A ferrugem de dentro: riscada ao comprido pela água, e uma crosta desigual rente à boca.
          const risca = degrau(0, 0.4, ruido(volta * 0.12 + peca.sv, fundura * 0.02) + 0.06)
          const crosta = 1 - degrau(0.2, 1, fundura / ((3 + 15 * degrau(-0.2, 0.5, ruido(volta * 0.07 + 2, 8.1))) * m.k))
          enferrujar(s, Math.min(1, claro * 1.8) * Math.max(risca * 0.62, crosta * 0.72), 0.45 + mancha, 0.3)
          for (const em of EMENDAS_DE_DENTRO) {
            const d = fundura - em * claridade * m.k
            const perto = Math.min(1, claro * 4)
            clarear(s, 1 - 0.42 * perto * Math.max(0, 1 - Math.abs(d) / (1.5 * m.k)))
            puxar(s, cores.corpo.luz, 0.6 * perto * Math.max(0, 1 - Math.abs(d - 2.6 * m.k) / (1.5 * m.k)))
          }
          if (sujeira !== undefined) sujeira(fundura, volta, s)
          // O fio de luz na espessura da chapa, na beira de baixo da boca.
          const naBeira = Math.max(0, 1 + forma.d(X, Y) / (2.4 * m.k))
          puxar(s, cores.flange.luz, naBeira * degrau(0.1, 0.9, -visto.w / r) * degrau(4 * m.k, 0, fundura) * 0.8)
        },
      },
    },
  ]
}

/** A face redonda do flange virada para quem olha (só na 3/4): o anel, os parafusos de frente e a alma do cano. */
function faceDoFlange(t: Trecho, m: Medidas, olhar: Olhar, cores: CoresDoCano, mat: MaterialDaPeca): PecaNaVista[] {
  const { k, raioDoFlange, raioDaAlma } = m
  const forma = secaoNaTela(t, true, raioDoFlange, olhar)
  if (forma === null) return []
  const [cx, cy] = [(forma.b[0] + forma.b[2]) / 2, (forma.b[1] + forma.b[3]) / 2]
  const tons = cores.flange
  const face: PecaNaVista = {
    forma,
    mat,
    o: {
      bisel: 2.2 * k,
      contorno: 0.3,
      metal: 0,
      semente: 61200,
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X - cx, Y - cy]
        const r = Math.sqrt(dx * dx + dy * dy)
        // De frente para quem olha, a face fica na meia sombra; o alto e a esquerda pegam um resto de luz.
        const direta = 0.28 - (dx * 0.6 + dy * 0.5) * (0.26 / raioDoFlange)
        pintarTom(tons, direta, s)
        const mancha = ruido(dx * 0.05 + peca.su, dy * 0.05)
        const ressalto = Math.max(0, 1 - Math.abs(r - raioDaAlma - 6 * k) / (1.2 * k))
        // A água junta no pé dos parafusos e na beira de baixo da alma, e dali a ferrugem desce.
        const desce = degrau(0.02, 0.4, ruido(dx * 0.11 + 5, dy * 0.028 + peca.sv) + (dy > 0 ? 0.1 : -0.06))
        if (desce > 0.02) enferrujar(s, desce * 0.6, 0.45 + mancha, direta)
        clarear(s, 1 + mancha * 0.2 - ressalto * 0.34)
        assentar(s)
      },
    },
  }
  const parafusos = Array.from({ length: PARAFUSOS }, (_, i): PecaNaVista => {
    const angulo = ((i + 0.5) / PARAFUSOS) * Math.PI * 2
    const r = (raioDoFlange + raioDaAlma) / 2 + 3 * k
    const [x, y] = [cx + Math.cos(angulo) * r, cy + Math.sin(angulo) * r]
    return {
      forma: cabecaSextavada(x, y, 5.2 * k, ruido(i * 2.7, 6.1) * 2),
      mat,
      o: {
        bisel: 1.7 * k,
        contorno: 0.36,
        metal: 0,
        semente: 61220 + i,
        projeta: { dist: 2 * k, forca: 0.36, suave: 0.8 },
        textura: (_u, _v, X, Y, _p, s) => pintarTom(cores.porca, 0.42 - (X - x + (Y - y)) * (0.035 / k), s),
      },
    }
  })
  return [face, ...parafusos]
}

/** Um flange numa vista. `atras` = as peças que o corpo cobre (a ponta de longe, na 3/4 de pé). */
export function flangeNaVista(p: Ponta, olhar: Olhar, m: Medidas, cores: CoresDoCano, mat: MaterialDaPeca): { atras: PecaNaVista[]; frente: PecaNaVista[] } {
  const t = trechoDoFlange(p, m)
  const volta: PecaNaVista = {
    forma: contornoDaCorrente([t], olhar),
    mat,
    o: {
      bisel: 1.5 * m.k,
      contorno: 0.3,
      metal: 0,
      semente: 61010 + Math.round(p.ox * 2 + p.oy),
      projeta: { dist: 7 * m.k, forca: 0.26, suave: 2 * m.k },
      textura: texturaDaVolta(t, olhar, cores.flange, m.k),
    },
  }
  if (olhar === 0 || p.oy === 0) return { atras: [], frente: [volta, ...porcas(p, olhar, m, cores.porca, mat)] }
  if (p.oy > 0) return { atras: [], frente: [volta, ...faceDoFlange(t, m, olhar, cores, mat), ...almaDoCano(t, m, olhar, cores, mat)] }
  // A ponta de longe mostra a face de trás (a que encosta no corpo): o trecho lido ao contrário a põe de frente.
  const doAvesso: Trecho = { ...t, ax: p.x, ay: p.y, ux: -t.ux, uy: -t.uy }
  return { atras: [volta, ...faceDoFlange(doAvesso, m, olhar, cores, mat)], frente: [] }
}
