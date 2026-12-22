/**
 * OS GALHOS da copa aberta (não é carimbo): o caminho torto de cada galho, a galhada inteira numa forma só e a casca em
 * faixas largas. Quem monta a árvore é `_copasAbertas.ts`.
 */
import { misturar, passoSuave, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'

/** Um pedaço reto de galho, que afina de `ra` até `ra + afina`. */
export interface Trecho {
  readonly ax: number
  readonly ay: number
  readonly dx: number
  readonly dy: number
  readonly l2: number
  readonly ra: number
  readonly afina: number
  readonly galho: number
  /** Quantos px de galho já passaram quando o trecho começa: a casca corre sem emenda de um trecho para outro. */
  readonly de: number
}

export interface Ramo {
  readonly pontos: readonly Ponto[]
  readonly raios: readonly number[]
}

export interface MedidasDoRamo {
  readonly raioNoPe: number
  readonly raioNaPonta: number
  /** Quanto a curva larga sai da reta, em fração do comprimento; e a curta, que vai para um lado e volta para o outro. */
  readonly arco: number
  readonly volteio: number
}

/** Px entre dois pontos do caminho. */
const PASSO = 10

/** O caminho de um galho, do pé à ponta. Em zigue-zague lia como raio: o galho torce em curva. */
export function ramo(de: Ponto, ate: Ponto, m: MedidasDoRamo): Ramo {
  const dx = ate[0] - de[0]
  const dy = ate[1] - de[1]
  const passos = Math.max(3, Math.round(Math.hypot(dx, dy) / PASSO))
  const pontos: Ponto[] = []
  const raios: number[] = []
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos
    const lado = m.arco * Math.sin(Math.PI * t) + m.volteio * Math.sin(Math.PI * 2 * t)
    pontos.push([de[0] + dx * t - dy * lado, de[1] + dy * t + dx * lado])
    raios.push(m.raioNaPonta + (m.raioNoPe - m.raioNaPonta) * Math.pow(1 - t, 1.1))
  }
  return { pontos, raios }
}

export function trechosDoRamo(r: Ramo, galho: number): Trecho[] {
  let de = 0
  return r.pontos.slice(1).map(([bx, by], i): Trecho => {
    const [ax, ay] = r.pontos[i]
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy
    const trecho: Trecho = { ax, ay, dx, dy, l2, ra: r.raios[i], afina: r.raios[i + 1] - r.raios[i], galho, de }
    de += Math.sqrt(l2)
    return trecho
  })
}

/** Lado da célula do mapa de trechos (px): cada ponto só pergunta aos trechos da célula dele. */
const CELA = 7
/** Os nós da tabela de distâncias em cada lado da célula: um a cada 0,9 px, que ainda desenha o graveto. */
const NOS_DA_CELA = 8
/** Até onde (px) a distância da galhada é exata do lado de fora; daí em diante ela só responde "longe". */
const ALCANCE = 3.6
/** Quantos px antes de se encontrarem dois galhos começam a se fundir: é a pele da forquilha. */
const EMENDA = 7
/** Sem galho por perto. É número, e não infinito: infinito menos infinito não dá conta. */
const LONGE = 1e4
/** O primeiro ramo da lista é o corpo do tronco; os outros são galhos. */
const O_TRONCO = 0

/** A distância até um trecho sozinho: negativa dentro dele. */
export function longeDoTrecho(t: Trecho, x: number, y: number): number {
  const px = x - t.ax
  const py = y - t.ay
  let h = (px * t.dx + py * t.dy) / t.l2
  h = h < 0 ? 0 : h > 1 ? 1 : h
  const qx = px - t.dx * h
  const qy = py - t.dy * h
  return Math.sqrt(qx * qx + qy * qy) - t.ra - t.afina * h
}

function fundir(a: number, b: number, emenda: number): number {
  const h = Math.max(emenda - Math.abs(a - b), 0) / emenda
  return Math.min(a, b) - (h * h * emenda) / 4
}

type TrechosPerto = (x: number, y: number) => readonly Trecho[]

export interface Galhada {
  readonly forma: Forma
  readonly perto: TrechosPerto
}

const NENHUM: readonly Trecho[] = []

/** A distância até a união dos trechos: dentro de um galho eles se encostam, e de um galho para outro se fundem. */
function distanciaAte(trechos: readonly Trecho[], emenda: number, x: number, y: number): number {
  let total = LONGE
  let doGalho = LONGE
  let galho = -1
  for (const t of trechos) {
    if (t.galho !== galho) {
      total = fundir(total, doGalho, emenda)
      doGalho = LONGE
      galho = t.galho
    }
    const longe = longeDoTrecho(t, x, y)
    if (longe < doGalho) doGalho = longe
  }
  return Math.min(ALCANCE, fundir(total, doGalho, emenda))
}

/**
 * A galhada inteira numa forma só: com uma peça por galho, cada um tinha borda e chanfro próprios no tronco, e a
 * forquilha lia como palitos empilhados.
 *
 * A distância fica guardada numa tabela: a pintura a pergunta até oito vezes por ponto (cobertura, chanfro, sombra), e a
 * conta é cara. Só as células com galho são calculadas: a caixa é a copa toda e quase tudo nela é vazio.
 */
export function galhada(trechos: readonly Trecho[], emenda = EMENDA, nos = NOS_DA_CELA): Galhada {
  const entreNos = CELA / nos
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const t of trechos) {
    const r = Math.max(t.ra, t.ra + t.afina)
    x0 = Math.min(x0, t.ax - r, t.ax + t.dx - r)
    y0 = Math.min(y0, t.ay - r, t.ay + t.dy - r)
    x1 = Math.max(x1, t.ax + r, t.ax + t.dx + r)
    y1 = Math.max(y1, t.ay + r, t.ay + t.dy + r)
  }
  const gx = x0 - ALCANCE
  const gy = y0 - ALCANCE
  const nx = Math.ceil((x1 + ALCANCE - gx) / CELA)
  const ny = Math.ceil((y1 + ALCANCE - gy) / CELA)
  const alem = ALCANCE + CELA * Math.SQRT1_2
  const celas: Trecho[][] = []
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const cx = gx + (i + 0.5) * CELA
      const cy = gy + (j + 0.5) * CELA
      celas.push(trechos.filter((t) => longeDoTrecho(t, cx, cy) < alem))
    }
  }
  const W = nx * nos + 1
  const H = ny * nos + 1
  const tabela = new Float32Array(W * H).fill(ALCANCE)
  celas.forEach((cela, k) => {
    if (cela.length === 0) return
    const i0 = (k % nx) * nos
    const j0 = Math.floor(k / nx) * nos
    for (let j = j0; j < j0 + nos; j += 1) {
      for (let i = i0; i < i0 + nos; i += 1) tabela[j * W + i] = distanciaAte(cela, emenda, gx + i * entreNos, gy + j * entreNos)
    }
  })
  const perto: TrechosPerto = (x, y) => {
    const i = Math.floor((x - gx) / CELA)
    const j = Math.floor((y - gy) / CELA)
    return i < 0 || j < 0 || i >= nx || j >= ny ? NENHUM : celas[j * nx + i]
  }
  return {
    perto,
    forma: {
      b: [x0, y0, x1, y1],
      d(x, y) {
        const u = (x - gx) / entreNos
        const v = (y - gy) / entreNos
        const i = Math.floor(u)
        const j = Math.floor(v)
        if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return ALCANCE
        const o = j * W + i
        const a = tabela[o]
        const b = tabela[o + 1]
        const c = tabela[o + W]
        const fu = u - i
        const fv = v - j
        return a + (b - a) * fu + (c - a) * fv + (a - b - c + tabela[o + W + 1]) * fu * fv
      },
    },
  }
}

export interface CoresDaCasca {
  readonly sombra: Rgb
  readonly meio: Rgb
  readonly luz: Rgb
  /** A neve pousada no lombo do galho; ausente = galho limpo. */
  readonly neve?: Rgb
}

/** Onde a casca passa da sombra para o meio e do meio para a luz, na conta do cilindro (de -0,8 a 1), e onde a neve segura. */
const DA_SOMBRA = 0.2
const DA_LUZ = 0.7
const DA_NEVE = 0.93
/** Quanto o veio empurra a divisa das faixas. */
const TREMOR = 0.5
const BEIRA_DA_FAIXA = 0.05
/** Só o galho grosso (raio em px) tem fenda: no fino ela virava sujeira. */
const RAIO_COM_FENDA = 4.5
/** De quanto a quanto (px) do meio do tronco a casca passa do tom chapado do nó para as faixas dos galhos: com elas até o centro, a forquilha lia como pedra lapidada. */
const NO_DO_TRONCO = [5, 19] as const
/** O nó na conta do cilindro: o tom do meio, e quanto ele sobe do lado da luz e desce do outro, até a beira do tronco (px). */
const LUZ_DO_NO = 0.46
const VOLUME_DO_NO = 0.34
const BEIRA_DO_NO = 15
/** Quantos px de diferença entre dois galhos vizinhos até a casca voltar às faixas cheias. */
const DIVISA = 3

/** A casca em três faixas largas ao longo do galho, o lado da luz, o meio e o de baixo: o galho é um cilindro deitado. */
export function texturaDaCasca(perto: TrechosPerto, cores: CoresDaCasca, tronco: Ponto): Textura {
  return (_u, _v, x, y, p, s) => {
    let trecho: Trecho | undefined
    let menor = LONGE
    let doVizinho = LONGE
    for (const t of perto(x, y)) {
      // O corpo do tronco não tem veio próprio: com ele a casca dava uma cinta atravessada na forquilha.
      if (t.galho === O_TRONCO) continue
      const longe = longeDoTrecho(t, x, y)
      if (longe < menor) {
        if (trecho !== undefined && trecho.galho !== t.galho) doVizinho = menor
        menor = longe
        trecho = t
      } else if (longe < doVizinho && trecho !== undefined && trecho.galho !== t.galho) doVizinho = longe
    }
    if (trecho === undefined) return
    const comprimento = Math.sqrt(trecho.l2)
    const ex = trecho.dx / comprimento
    const ey = trecho.dy / comprimento
    const px = x - trecho.ax
    const py = y - trecho.ay
    const u = Math.min(comprimento, Math.max(0, px * ex + py * ey))
    const raio = trecho.ra + (trecho.afina * u) / comprimento
    const lado = Math.min(0.98, Math.max(-0.98, (-px * ey + py * ex) / raio))
    const aoLongo = trecho.de + u + p.su + trecho.galho * 17
    const doMeio = Math.sqrt((x - tronco[0]) * (x - tronco[0]) + (y - tronco[1]) * (y - tronco[1]))
    // Na divisa de dois galhos as faixas também somem: sem isso ficava um degrau serrilhado de um para o outro.
    const noGalho = passoSuave(NO_DO_TRONCO[0], NO_DO_TRONCO[1], doMeio) * passoSuave(0, DIVISA, doVizinho - menor)
    const doNo = LUZ_DO_NO + (VOLUME_DO_NO * ((x - tronco[0]) * LUZ_X + (y - tronco[1]) * LUZ_Y)) / Math.max(BEIRA_DO_NO, doMeio)
    const cilindro = doNo + noGalho * (0.79 * lado * (-ey * LUZ_X + ex * LUZ_Y) + 0.62 * Math.sqrt(1 - lado * lado) - doNo)
    const q = cilindro + ruido(aoLongo * 0.08, lado * 1.7 + p.sv) * TREMOR
    let cor = q < DA_LUZ - BEIRA_DA_FAIXA ? misturar(cores.sombra, cores.meio, passoSuave(DA_SOMBRA - BEIRA_DA_FAIXA, DA_SOMBRA + BEIRA_DA_FAIXA, q)) : misturar(cores.meio, cores.luz, passoSuave(DA_LUZ - BEIRA_DA_FAIXA, DA_LUZ + BEIRA_DA_FAIXA, q))
    if (raio > RAIO_COM_FENDA) s[3] -= 0.14 * noGalho * passoSuave(0.2, 0.27, -ruido(aoLongo * 0.06 + 31, lado * 3.2))
    if (cores.neve !== undefined) cor = misturar(cor, cores.neve, passoSuave(DA_NEVE - BEIRA_DA_FAIXA, DA_NEVE + BEIRA_DA_FAIXA, q))
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
  }
}
