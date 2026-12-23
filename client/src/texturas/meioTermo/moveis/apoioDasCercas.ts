/**
 * APOIO DAS CERCAS (22/12/2026, família "Cerca, paliçada e guarda-corpo" do item 16 do goal): a madeira que a cerca de
 * viga, a paliçada de toras e o guarda-corpo dividem, para os três lerem como obra do mesmo carpinteiro.
 *
 * Tudo em planos de tom, sem contorno:
 * - a VIGA lavrada a machado: um plano claro em cima, a quina da luz acesa, a da sombra escura e o veio comprido;
 * - o PAU ROLIÇO, com a casca em faces ou descascado, e a corda que o amarra;
 * - o TOPO DA TORA em pé e o DO MOURÃO quadrado: o corte cor de palha, com os anéis de miolo fora do centro (de anéis
 *   centrados, lia como alvo), a racha e, em volta, a casca ou a quina gasta em quatro faces;
 * - a LASCA da madeira partida, sempre mais clara que o que está em volta: é ela que diz "quebrou agora";
 * - a NEVE de beira solta e o BURACO de onde o pau saiu.
 *
 * A luz pintada é a da tela: ela vem desgirada, então serve com o objeto em qualquer quarto de volta. Tudo tem tamanho
 * fixo em px do protótipo: a peça esticada ganha mais madeira, nunca madeira esticada.
 */
import { hash, limitar01, misturar, passoSuave, type Rgb } from '../../ruido'
import { cadeia, elipseGirada, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { madeiraCrua } from './apoioDosCaixotes'
import { desgirado } from './pedraLapidada'
import { desgirarCena } from './pipaDeitada'

/** O rumo da luz na tela (a do motor, no chão). */
const LUZ: Ponto = [-0.79, -0.61]
/** Para que lado do objeto fica a luz, com o giro desfeito. */
export const luzDoObjeto = (c: Pick<ContextoDoMovel, 'giro'>): Ponto => desgirado(LUZ[0], LUZ[1], c.giro)

// ---------- as cores ----------

/** Os tons de uma madeira de cerca, todos tirados da ficha que o mestre escolheu. */
export interface TonsDaCerca {
  /** A madeira lavrada, da sombra à luz. */
  readonly escada: readonly Rgb[]
  /** A casca, da sombra à luz. */
  readonly casca: readonly Rgb[]
  /** O topo serrado, o anel que o corta e a racha. */
  readonly topo: Rgb
  readonly anel: Rgb
  readonly racha: Rgb
}

const CREME: Rgb = [0xf3, 0xe8, 0xc9]
const TERRA_DA_CASCA: Rgb = [0x5a, 0x4a, 0x3e]
/** A madeira lavrada: vezes a cor crua, e quanto puxa para o creme (o claro só multiplicado passava do teto de cor). */
const DEGRAUS: readonly (readonly [vezes: number, creme: number])[] = [[0.45, 0], [0.7, 0], [0.95, 0.03], [1.08, 0.2], [1.08, 0.42]]
/** A casca: vezes a mesma cor crua, já puxada para a terra. */
const DEGRAUS_DA_CASCA = [0.56, 0.84, 1.16, 1.56]

const vezes = (c: Rgb, k: number): Rgb => [Math.min(242, c[0] * k), Math.min(242, c[1] * k), Math.min(242, c[2] * k)]

export function tonsDaCerca(m: MaterialDaPeca): TonsDaCerca {
  const crua = madeiraCrua(m).rgb
  const casca = misturar(vezes(crua, 0.6), TERRA_DA_CASCA, 0.5)
  return {
    escada: DEGRAUS.map(([k, creme]) => misturar(vezes(crua, k), CREME, creme)),
    casca: DEGRAUS_DA_CASCA.map((k) => vezes(casca, k)),
    topo: misturar(crua, CREME, 0.72),
    anel: vezes(crua, 0.86),
    racha: vezes(crua, 0.42),
  }
}

/** Pinta em `s` o tom `t` de uma escada de cores (0 = a sombra; o último degrau = a luz). */
export function porDegrau(s: Float32Array, escada: readonly Rgb[], t: number): void {
  const tom = Math.min(escada.length - 1.001, Math.max(0, t))
  const de = Math.floor(tom)
  const f = tom - de
  const [a, b] = [escada[de], escada[de + 1]]
  for (let q = 0; q < 3; q += 1) s[q] = a[q] + (b[q] - a[q]) * f
}

const liso = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })

/** O escuro em que o preto da madeira de cerca é levantado: o da nogueira punha um fio avermelhado na beira da sombra. */
export const ESCURO_DA_CERCA: Rgb = [0x4c, 0x40, 0x37]

// ---------- a peça comprida em pé ----------

/**
 * A peça comprida que o mestre estica em pé (pegada mais alta que larga) é montada deitada e girada um quarto de volta: a
 * cerca corre para onde a pegada é maior, em vez de sair curta e grossa.
 */
export function aoComprido(montar: MontarMovel): MontarMovel {
  return (c, cena) => {
    if (c.h <= c.w) {
      montar(c, cena)
      return
    }
    const deitada: Cena = { partes: [], sombras: [] }
    montar({ ...c, w: c.h, h: c.w, hw: c.hh, hh: c.hw, giro: c.giro + 90 }, deitada)
    // Girar um quarto de volta é desfazer três (`desgirarCena` desfaz o giro que a 3/4 aplica).
    desgirarCena(deitada, 3, cena)
  }
}

// ---------- a viga ----------

export interface Viga {
  /** As duas pontas da linha do meio (px). */
  readonly de: Ponto
  readonly ate: Ponto
  readonly larg: number
  /** A altura do alto dela (px); `noAr` = a luz passa por baixo; `sombra` = o borrão (px) e a força, se não forem os da altura. */
  readonly z: number
  readonly noAr?: boolean
  readonly sombra?: { readonly suave: number; readonly forca: number }
  readonly sem: number
  readonly tom?: number
  /** Degraus de luz a mais (a ripa do corrimão, polida pela mão). */
  readonly claro?: number
  /** A ponta de cá e a de lá partiram: acabam em dentes. */
  readonly partida?: readonly [boolean, boolean]
  /** A casca que ficou nas quinas: a meia tora lavrada só em cima. */
  readonly casca?: boolean
  /** Onde começa a face da sombra, na meia largura (menor = mais dela à vista: o mourão deitado). */
  readonly flanco?: number
  readonly projeta?: Projecao
}

/** Onde a quina da luz e a da sombra começam, na meia largura da viga; e onde começa a casca da meia tora. */
const QUINA_DA_LUZ = 0.7
const QUINA_DA_SOMBRA = 0.54
const CASCA_DA_MEIA_TORA = 0.56
/** Px de um golpe de machado ao outro, e entre um nó e o outro. */
const GOLPE = 13
const VAO_DO_NO = 46
/** A mossa da beira: quantos px ela entra e meia largura. */
const MOSSA = { fundo: 1.5, meia: 2.8, vao: 34 } as const
/** Px de racha que saem de cada ponta, junto do mourão. */
const RACHA_DA_PONTA = 22
/** As farpas da ponta partida: a largura de cada uma, quanto o vão entra no mínimo e no máximo, e quanto a ponta varia (px). */
const FARPA = { larga: 3.1, rasa: 3.5, funda: 12, varia: 5 } as const

/** Uma linha do veio a `longe` px: o escuro dela, e o fio claro do lado de cá da luz. */
const linha = (longe: number, meia: number): number => Math.max(0, 1 - Math.abs(longe) / meia)

/** Uma viga lavrada, vista de cima: a sombra, a forma de beira gasta e a pintura. */
export function porViga(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, q: Viga): void {
  const [ax, ay] = q.de
  const comprimento = Math.hypot(q.ate[0] - ax, q.ate[1] - ay)
  const [ex, ey] = [(q.ate[0] - ax) / comprimento, (q.ate[1] - ay) / comprimento]
  const luz = luzDoObjeto(c)
  // Quanto a beira de v positivo olha para a luz.
  const daLuz = ex * luz[1] - ey * luz[0]
  const lado = daLuz < 0 ? -1 : 1
  const forca = Math.min(1, 0.45 + Math.abs(daLuz))
  const w = q.larg / 2
  const { sem } = q
  const [partiuCa, partiuLa] = q.partida ?? [false, false]

  // As duas beiras ficam em tabela, dois nós por px: a pintura e a sombra perguntam por elas várias vezes por ponto.
  const n = Math.ceil(comprimento) * 2 + 4
  const beira = (l: number): Float32Array =>
    Float32Array.from({ length: n }, (_v, i) => {
      const u = i / 2
      const m = Math.floor(u / MOSSA.vao)
      const daMossa = u - (m + 0.2 + 0.6 * hash(m, sem + l, 611)) * MOSSA.vao
      const mossa = hash(m, sem + l, 612) < 0.6 ? MOSSA.fundo * Math.exp(-((daMossa / MOSSA.meia) ** 2)) : 0
      return w + (w > 3 ? 1 : 0.2) * (0.9 * ruido(u * 0.05 + sem, l * 7.3) + 0.5 * ruido(u * 0.24, l * 3.1 + sem) - mossa * 0.8)
    })
  const [cima, baixo] = [beira(1), beira(2)]
  const no = (u: number): number => Math.max(0, Math.min(n - 1, Math.round(u * 2)))
  /** Quanto a ponta partida entra em cada altura da viga: em farpas, cada uma com a ponta e o vão dela. */
  const dente = (v: number, k: number): number => {
    const fina = Math.min(1, w / 5)
    const t = (v + w) / (FARPA.larga * Math.max(0.6, fina)) + 0.5 * ruido(v * 0.4, sem + k)
    const j = Math.floor(t)
    const f = t - j
    const bico = 0.25 + 0.5 * hash(j, sem + k, 614)
    const vao = f < bico ? 1 - f / bico : (f - bico) / (1 - bico)
    return fina * (FARPA.varia * hash(j, sem + k, 615) + vao * (FARPA.rasa + (FARPA.funda - FARPA.rasa) * hash(j, sem + k, 616)))
  }
  const emU = (x: number, y: number): number => (x - ax) * ex + (y - ay) * ey
  const emV = (x: number, y: number): number => -(x - ax) * ey + (y - ay) * ex
  const folga = w + 2
  const cantos: Ponto[] = [[0, -folga], [comprimento, -folga], [comprimento, folga], [0, folga]].map(([u, v]): Ponto => [ax + u * ex - v * ey, ay + u * ey + v * ex])
  const b: Caixa = [Math.min(...cantos.map((p) => p[0])), Math.min(...cantos.map((p) => p[1])), Math.max(...cantos.map((p) => p[0])), Math.max(...cantos.map((p) => p[1]))]
  const forma: Forma = {
    b,
    d: (x, y) => {
      const u = emU(x, y)
      const v = emV(x, y)
      const i = no(u)
      const deLado = Math.max(-cima[i] - v, v - baixo[i])
      // A farpa é comprida e fina: a distância pela ponta conta menos que a de lado.
      const deCa = partiuCa ? (dente(v, 1) - u) * 0.4 : -u
      const deLa = partiuLa ? (u - comprimento + dente(v, 2)) * 0.4 : u - comprimento
      return Math.max(deLado, deCa, deLa)
    },
  }

  const nos = Array.from({ length: Math.max(1, Math.round(comprimento / VAO_DO_NO)) }, (_, i) => ({
    u: (i + 0.25 + 0.5 * hash(i, sem, 621)) * VAO_DO_NO,
    l: (hash(i, sem, 622) - 0.5) * 0.7,
  }))
  const veios = [-0.24, 0.22]
  const grossa = w > 4.5
  const flanco = q.flanco ?? QUINA_DA_SOMBRA
  const daQuina = q.casca === true ? CASCA_DA_MEIA_TORA : QUINA_DA_LUZ
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const u = emU(x, y)
    const v = emV(x, y)
    const i = no(u)
    const l = (2 * v + cima[i] - baixo[i]) / (cima[i] + baixo[i])
    // 1 = a beira da luz, -1 = a da sombra.
    const k = l * lado
    const treme = 0.09 * ruido(u * 0.09, sem + 5)
    const quinaDaLuz = passoSuave(daQuina - 0.06, daQuina + 0.1, k + treme)
    const quinaDaSombra = passoSuave(flanco - 0.08, flanco + 0.12, -k + treme * 1.6)
    let tom = 2.62 + (q.claro ?? 0) + 0.28 * k * forca + 0.95 * ruido(u * 0.026 + sem * 3.1, 3.1) + 0.5 * ruido(u * 0.05 + sem, v * 0.9 + 11)
    let fundo = 0
    let fio = 0
    if (grossa) {
      // Os golpes de machado: cada chapa um nada mais clara ou mais escura, cortada enviesada.
      const daChapa = (u + v * 0.55) / GOLPE + 0.5 * ruido(u * 0.04, sem + 21)
      const chapa = Math.floor(daChapa)
      tom += 0.5 * (hash(chapa, sem, 613) - 0.5)
      // O veio abre em volta do nó.
      let desvio = 0
      for (const o of nos) {
        const du = (u - o.u) / 6.5
        if (du < -3 || du > 3) continue
        const dl = l - o.l
        desvio += Math.sign(dl) * 0.24 * Math.exp(-du * du) * Math.exp(-Math.abs(dl) * 1.4)
        const q2 = Math.hypot((u - o.u) / 3, (dl * w) / 1.7)
        if (q2 < 1.7) {
          fundo = Math.max(fundo, 0.92 * passoSuave(1, 0.55, q2))
          tom -= 0.9 * passoSuave(1.7, 1.05, q2)
        }
      }
      veios.forEach((onde, j) => {
        const longe = (l - desvio - onde - 0.2 * ruido(u * 0.02 + j * 31 + sem, j * 5.3)) * w
        const some = passoSuave(-0.24, 0.06, ruido(u * 0.035 + j * 17, sem + j * 3.7))
        fundo = Math.max(fundo, 0.72 * some * linha(longe, 0.72))
        fio = Math.max(fio, some * linha(longe + lado * -1.15, 0.8))
      })
      // As rachas da ponta: largas junto do mourão, somem no meio do vão.
      for (let j = 0; j < 2; j += 1) {
        const daPonta = j === 0 ? u : comprimento - u
        if (daPonta > RACHA_DA_PONTA) continue
        const abre = 1 - daPonta / RACHA_DA_PONTA
        const longe = (l - (j === 0 ? 0.34 : -0.08) - 0.3 * ruido(daPonta * 0.09 + j * 13, sem)) * w
        fundo = Math.max(fundo, 0.95 * linha(longe, 0.35 + 1.1 * abre) * passoSuave(0, 0.2, abre))
      }
    }
    tom += 1.25 * forca * quinaDaLuz
    if (escala > 1.2) tom += 0.5 * fio * (1 - quinaDaSombra)
    tom -= fundo * tom * 0.8
    if (q.casca === true) {
      // A meia tora: nas duas quinas ficou a casca, com o sulco comprido dela.
      const naCasca = Math.max(quinaDaLuz, quinaDaSombra)
      porDegrau(s, tons.escada, tom)
      if (naCasca > 0) {
        const c3 = [s[0], s[1], s[2]]
        porDegrau(s, tons.casca, (k > 0 ? 2.5 : 0.8) + 1.3 * ruido(u * 0.09 + sem, v * 0.8) + 0.8 * ruido(u * 0.3, v * 0.4))
        for (let j = 0; j < 3; j += 1) s[j] = c3[j] + (s[j] - c3[j]) * naCasca
      }
    } else porDegrau(s, tons.escada, tom - 1.75 * forca * quinaDaSombra)
    if (q.tom !== undefined) for (let j = 0; j < 3; j += 1) s[j] *= q.tom
  }
  cena.sombras.push(q.noAr === true ? { forma, z: q.z, solta: true, ...q.sombra } : { forma, z: q.z, ...q.sombra })
  cena.partes.push(c.peca(forma, liso(tons.escada[2]), { textura, bisel: grossa ? 0.9 : 0.55, contorno: 0.2, semente: sem % 97, projeta: q.projeta }))
}

// ---------- o pau roliço ----------

export interface Rolico {
  readonly de: Ponto
  readonly ate: Ponto
  /** O raio no pé e na ponta (px). */
  readonly r: number
  readonly rDaPonta?: number
  readonly sem: number
  /** Sem a casca: a vara descascada. */
  readonly descascado?: boolean
  readonly tom?: number
  readonly projeta?: Projecao
}

/** Quanto a luz da tela bate de lado e de cima (o vetor da luz do motor). */
const [DE_LADO, DE_CIMA] = [0.785, 0.62]

/** O tom (0 a 1) de um pau roliço em `l` (-1 a 1, de través), com a luz vindo do lado `daLuz`. */
export const luzDoRolico = (l: number, daLuz: number): number => limitar01(0.14 + 0.86 * (l * daLuz * DE_LADO + Math.sqrt(Math.max(0, 1 - l * l)) * DE_CIMA))

/** A forma de um pau de `de` a `ate`, afinando, com as pontas cortadas retas. */
export function pauRolico({ de: [ax, ay], ate, r, rDaPonta = r, sem }: Pick<Rolico, 'de' | 'ate' | 'r' | 'rDaPonta' | 'sem'>): Forma {
  const comprimento = Math.hypot(ate[0] - ax, ate[1] - ay)
  const [ex, ey] = [(ate[0] - ax) / comprimento, (ate[1] - ay) / comprimento]
  const [fx, fy] = [Math.abs(ey) * (r + 1) + 0.5, Math.abs(ex) * (r + 1) + 0.5]
  return {
    b: [Math.min(ax, ate[0]) - fx, Math.min(ay, ate[1]) - fy, Math.max(ax, ate[0]) + fx, Math.max(ay, ate[1]) + fy],
    d: (x, y) => {
      const u = (x - ax) * ex + (y - ay) * ey
      const v = -(x - ax) * ey + (y - ay) * ex
      const raio = r + ((rDaPonta - r) * u) / comprimento + 0.9 * ruido(u * 0.09 + sem, (v > 0 ? 2.3 : 7.9) + sem)
      return Math.max(Math.abs(v) - raio, -u, u - comprimento)
    },
  }
}

/** Um pau roliço deitado: a casca em faces com o sulco entre elas, ou a vara descascada. Quem chama põe a sombra no chão. */
export function porRolico(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, q: Rolico): void {
  const [ax, ay] = q.de
  const comprimento = Math.hypot(q.ate[0] - ax, q.ate[1] - ay)
  const [ex, ey] = [(q.ate[0] - ax) / comprimento, (q.ate[1] - ay) / comprimento]
  const luz = luzDoObjeto(c)
  const daLuz = ex * luz[1] - ey * luz[0]
  const rDaPonta = q.rDaPonta ?? q.r
  const escada = q.descascado === true ? tons.escada : tons.casca
  const faces = q.r < 4 ? 3 : 5
  const { sem } = q
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const u = (x - ax) * ex + (y - ay) * ey
    const v = -(x - ax) * ey + (y - ay) * ex
    const raio = q.r + ((rDaPonta - q.r) * u) / comprimento
    const l = Math.min(0.98, Math.max(-0.98, v / raio))
    const onde = ((Math.asin(l) + 0.3 * ruido(u * 0.05 + sem, 4.1)) / Math.PI + 0.5) * faces
    const k = Math.floor(onde)
    const daDivisa = Math.abs(onde - Math.round(onde)) * (Math.PI / faces) * raio * Math.sqrt(1 - l * l)
    let tom = (escada.length - 1) * luzDoRolico(l, daLuz) + 0.7 * (hash(k, sem, 681) - 0.5) + 0.9 * ruido(u * 0.045 + k * 13 + sem, k * 3.1)
    tom -= tom * 0.62 * linha(daDivisa, 0.85) * passoSuave(-0.3, 0.05, ruido(u * 0.06 + k * 29, sem))
    porDegrau(s, escada, tom)
    if (q.tom !== undefined) for (let j = 0; j < 3; j += 1) s[j] *= q.tom
  }
  cena.partes.push(c.peca(pauRolico(q), liso(escada[2]), { textura, bisel: 0.7, contorno: 0.16, semente: sem % 97, projeta: q.projeta }))
}

/** Px que a sombra de uma coisa a `z` px de altura anda no chão, no referencial do objeto. */
export const passoDaSombra = (c: Pick<ContextoDoMovel, 'giro'>, z: number): Ponto => desgirado(SOMBRA_X * z, SOMBRA_Y * z, c.giro)

/** O cânhamo da corda: a da casa (`TOM_DA_CORDA`) é palha fria e, em cima da casca, lia como osso. */
const CANHAMO = liso([0xc9, 0xa6, 0x72])
const texDaTorcao: Textura = (u, v, _x, _y, _p, s) => {
  s[3] -= 0.22 * passoSuave(0.1, 0.9, Math.sin((u * 0.8 + v * 1.2) * 1.7))
}

/** Um pedaço de corda pelos pontos, de raio `r` (px); `ordem` = o tom e a semente dele entre os irmãos. */
export function porCorda(c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto[], r: number, rumo: number, ordem: number): void {
  cena.partes.push(c.peca(cadeia(pontos, r), CANHAMO, { eixo: rumo, textura: texDaTorcao, bisel: r * 0.95, contorno: 0.32, tom: 0.92 + 0.08 * (ordem % 2), semente: 5 + ordem, projeta: { dist: 1.1, forca: 0.44, suave: 0.6 } }))
}

/**
 * Uma amarra de corda num pau que corre no rumo `rumo`, em (x, y): `meia` = meia largura do que ela abraça (px). As voltas
 * vão lado a lado; em `cruz`, uma passa por cima da outra (a do pau que cruza o tronco).
 */
export function porAmarra(c: ContextoDoMovel, cena: Cena, x: number, y: number, rumo: number, meia: number, voltas: number, cruz = false): void {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
  for (let i = 0; i < voltas; i += 1) {
    const ao = cruz ? 0 : (i - (voltas - 1) / 2) * 1.9
    const pende = cruz ? (i % 2 === 0 ? 2.6 : -2.6) : 0.5
    porCorda(c, cena, [em(ao - pende, -meia), em(ao, 0), em(ao + pende, meia)], 0.95, rumo + Math.PI / 2, i)
  }
}

// ---------- o corte da madeira ----------

/** Px de um anel ao outro. */
const ENTRE_ANEIS = 2.7

interface Racha {
  readonly co: number
  readonly si: number
  /** Onde ela começa e quanto abre até a beira (fração e px, do miolo para fora). */
  readonly de: number
  readonly abre: number
}

/**
 * O corte de uma tora ou de um mourão de meia largura `a`: devolve a cor em (u, v), contados do meio do corte. Os anéis têm
 * o miolo fora do centro, um vão diferente do outro, e engrossam e somem pela volta. Uma racha comprida e duas curtas abrem
 * para a beira. `espiral` = quanto o anel sobe por volta (0 = inteiro, 1 = uma espiral só).
 */
function corteDaMadeira(tons: TonsDaCerca, a: number, sem: number, espiral: number): (u: number, v: number) => Rgb {
  const rumo = hash(sem, 1, 631) * Math.PI * 2
  // A árvore cresce mais do lado do sol: o miolo nunca é o centro.
  const [mx, my] = [Math.cos(rumo) * a * 0.24, Math.sin(rumo) * a * 0.24]
  const daRacha = rumo + Math.PI * (0.75 + 0.5 * hash(sem, 2, 631))
  const abre = (ang: number, onde: number, quanto: number): Racha => ({ co: Math.cos(ang), si: Math.sin(ang), de: onde, abre: quanto })
  const rachas = [abre(daRacha, 0.1, 0.5), abre(daRacha + 2.2, 0.46, 0.36), abre(daRacha - 1.8, 0.58, 0.32)]
  return (u, v) => {
    const [px, py] = [u - mx, v - my]
    const longe = Math.hypot(px, py) + 1.7 * ruido(u * 0.13 + sem, v * 0.13)
    const fase = (longe + 1.5 * ruido(longe * 0.3 + sem * 5, 2.3)) / ENTRE_ANEIS + 0.25 - (espiral === 0 ? 0 : (espiral * Math.atan2(py, px)) / (Math.PI * 2))
    const noAnel = Math.abs(fase - Math.floor(fase) - 0.5) * 2
    const forte = 0.35 + 0.65 * passoSuave(-0.22, 0.16, ruido(u * 0.13 + 7, v * 0.13 + sem))
    const escuro = Math.max(0.6 * forte * passoSuave(0.42, 0.95, noAnel) * passoSuave(1.2, 3.2, longe), 0.66 * passoSuave(2.1, 0.9, longe))
    let cor = misturar(tons.topo, tons.escada[3], 0.5 * passoSuave(0.6 * a, 0.12 * a, longe) + 0.55 * Math.max(0, ruido(u * 0.1 + sem, v * 0.1)))
    cor = misturar(cor, tons.anel, escuro)
    let aberta = 0
    for (const k of rachas) {
      const ao = (px * k.co + py * k.si) / a
      if (ao < k.de) continue
      const deLado = Math.abs(-px * k.si + py * k.co + 1.1 * ruido(ao * 3.4, sem + k.de * 9))
      const meia = 0.25 + k.abre * ao * ao
      aberta = Math.max(aberta, passoSuave(meia + 0.3, meia - 0.4, deLado) * passoSuave(k.de, k.de + 0.3, ao))
    }
    return misturar(cor, tons.racha, 0.86 * aberta)
  }
}

/** Pinta em `s` a cor `cor`, vezes `tom`. */
export const porCor = (s: Float32Array, cor: Rgb, tom: number): void => {
  s[0] = cor[0] * tom
  s[1] = cor[1] * tom
  s[2] = cor[2] * tom
}

// ---------- o topo da tora ----------

export interface TopoDeTora {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly sem: number
  readonly tom?: number
  /** Quanto o corte já escureceu (0 = serrado agora, 1 = pardo de anos). */
  readonly velho?: number
  /** Px de casca em volta. */
  readonly casca?: number
  readonly espiral?: number
  readonly projeta?: Projecao
}

/** A volta de uma tora: quase um círculo, com o bojo dela. */
function voltaDaTora(x0: number, y0: number, r: number, sem: number): Forma {
  const folga = r * 1.09
  return {
    b: [x0 - folga, y0 - folga, x0 + folga, y0 + folga],
    d: (x, y) => {
      const dx = x - x0
      const dy = y - y0
      const h = Math.hypot(dx, dy) || 1e-6
      return h - r * (1 + 0.15 * ruido((dx / h) * 1.3 + sem * 3.7, (dy / h) * 1.3 + sem * 1.9))
    },
  }
}

/** O alto de uma tora em pé: a casca em volta, do lado da luz mais clara, e o corte cor de palha. */
export function porTopoDeTora(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, q: TopoDeTora): void {
  const { x: x0, y: y0, r, sem } = q
  const forma = voltaDaTora(x0, y0, r, sem)
  const luz = luzDoObjeto(c)
  const casca = q.casca ?? 2
  const corte = corteDaMadeira(tons, r - casca, sem, q.espiral ?? 0)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const [dx, dy] = [x - x0, y - y0]
    const h = Math.hypot(dx, dy) || 1e-6
    const [ux, uy] = [dx / h, dy / h]
    const paraALuz = (dx * luz[0] + dy * luz[1]) / r
    // Quanto o ponto está para dentro da casca: ela é grossa de um lado e fina do outro, e a beira de dentro treme.
    const dentro = -forma.d(x, y) - casca * (1 + 0.5 * ruido(ux * 1.6 + sem, uy * 1.6 + 5)) - 0.7 * ruido(ux * 6 + sem, uy * 6)
    const naCasca = passoSuave(0.45, -0.45, dentro)
    if (naCasca > 0) {
      porDegrau(s, tons.casca, 1.35 + 1.5 * paraALuz + 1.7 * ruido(ux * 7 + sem, uy * 7 + 3))
      if (naCasca === 1) return
    }
    const daCasca: Rgb = [s[0], s[1], s[2]]
    // A casca sobra um nada acima do corte: do lado da luz ela faz sombra nele.
    const cor = misturar(misturar(corte(dx, dy), tons.escada[2], 0.55 * (q.velho ?? 0)), tons.escada[1], passoSuave(2.6, 0, dentro) * (0.12 + 0.5 * limitar01(paraALuz)))
    porCor(s, misturar(cor, daCasca, naCasca), (q.tom ?? 1) * (1 + 0.05 * paraALuz * (1 - naCasca)))
  }
  // A cor da peça é a da casca: é dela que a 3/4 tira a face da tora.
  cena.partes.push(c.peca(forma, liso(tons.casca[2]), { textura, bisel: 1.3, contorno: 0.22, semente: sem % 97, projeta: q.projeta }))
}

// ---------- o topo do mourão quadrado ----------

export interface TopoQuadrado {
  readonly x: number
  readonly y: number
  /** O giro (rad) e a meia largura (px). */
  readonly ang: number
  readonly a: number
  readonly sem: number
  readonly tom?: number
  readonly projeta?: Projecao
}

/** O chanfro do alto do mourão, em fração da meia largura. */
const CHANFRO_DO_MOURAO = 0.2

/** O contorno do mourão quadrado: as quinas gastas, uma delas mais que as outras, e a beira que ondula. */
function voltaDoMourao({ x: x0, y: y0, ang, a, sem }: Pick<TopoQuadrado, 'x' | 'y' | 'ang' | 'a' | 'sem'>): Forma {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const cantos = [0, 1, 2, 3].map((k) => a * (0.14 + 0.3 * hash(k, sem, 642) ** 2))
  const alcance = (Math.abs(co) + Math.abs(si)) * a + 0.8
  return {
    b: [x0 - alcance, y0 - alcance, x0 + alcance, y0 + alcance],
    d: (x, y) => {
      const u = (x - x0) * co + (y - y0) * si
      const v = -(x - x0) * si + (y - y0) * co
      const canto = cantos[(u > 0 ? 1 : 0) + (v > 0 ? 2 : 0)]
      const qx = Math.abs(u) - a + canto + 0.9 * ruido(v * 0.2 + sem, (u > 0 ? 3 : -3) + sem)
      const qy = Math.abs(v) - a + canto + 0.9 * ruido(u * 0.2 + sem + 40, (v > 0 ? 3 : -3) + sem)
      return Math.hypot(Math.max(0, qx), Math.max(0, qy)) + Math.min(0, Math.max(qx, qy)) - canto
    },
  }
}

/** O alto do mourão quadrado: as quatro faces do chanfro, cada uma no tom que a luz dá, e o corte com os anéis. */
export function porTopoQuadrado(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, q: TopoQuadrado): void {
  const { x: x0, y: y0, ang, a, sem } = q
  const forma = voltaDoMourao(q)
  const luz = luzDoObjeto(c)
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  /** O tom da face que olha para (nx, ny) no referencial do mourão. */
  const tomDaFace = (nx: number, ny: number): number => 1.8 + 1.95 * ((nx * co - ny * si) * luz[0] + (nx * si + ny * co) * luz[1])
  const faces = [tomDaFace(1, 0), tomDaFace(-1, 0), tomDaFace(0, 1), tomDaFace(0, -1)]
  const chanfro = a * CHANFRO_DO_MOURAO
  const corte = corteDaMadeira(tons, a, sem, 0)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const u = (x - x0) * co + (y - y0) * si
    const v = -(x - x0) * si + (y - y0) * co
    const [au, av] = [Math.abs(u), Math.abs(v)]
    // A linha entre o chanfro e o corte sai da machadinha: larga num canto, quase nada no outro.
    const naLargura = -forma.d(x, y) - chanfro * (1 + 0.8 * ruido(u * 0.11 + sem, v * 0.11 + 3)) - 0.5 * ruido(u * 0.4, v * 0.4 + sem)
    const naFace = passoSuave(0.45, -0.45, naLargura)
    if (naFace > 0) {
      const [deLado, deCima] = [u > 0 ? faces[0] : faces[1], v > 0 ? faces[2] : faces[3]]
      const face = deCima + (deLado - deCima) * passoSuave(-0.45, 0.45, au - av)
      porDegrau(s, tons.escada, face + 0.8 * ruido((au > av ? v : u) * 0.4 + sem, (a - Math.max(au, av)) * 0.25))
      if (naFace === 1) return
    }
    const daFace: Rgb = [s[0], s[1], s[2]]
    porCor(s, misturar(corte(u, v), daFace, naFace), q.tom ?? 1)
  }
  // A cor da peça é a da madeira lavrada: é dela que a 3/4 tira a face do mourão.
  cena.partes.push(c.peca(forma, liso(tons.escada[2]), { textura, bisel: 0.8, contorno: 0.22, semente: sem % 97, projeta: q.projeta }))
}

/**
 * O corte de um pau deitado, visto de quina: a face clara na ponta dele, achatada. `rumo` = para onde ela olha; `fundo` = px
 * que aparecem dela; `redondo` = o da tora (o do mourão é quadrado).
 */
export function porCorteDeQuina(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, x0: number, y0: number, rumo: number, a: number, fundo: number, sem: number, redondo = false): void {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (ao: number, deLado: number): Ponto => [x0 + ao * co - deLado * si, y0 + ao * si + deLado * co]
  const corte = corteDaMadeira(tons, a, sem, 0)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const [dx, dy] = [x - x0, y - y0]
    porCor(s, corte((((dx * co + dy * si) + fundo / 2) * 2 * a) / fundo, -dx * si + dy * co), 0.93)
  }
  const forma = redondo
    ? elipseGirada(x0 - (fundo / 2) * co, y0 - (fundo / 2) * si, fundo / 2, a, rumo)
    : poligono([em(0, -a + 0.7), em(0.2, -a * 0.2), em(-0.1, a - 1.4), em(-fundo * 0.2, a), em(-fundo, a - 0.2), em(-fundo * 1.05, a * 0.1), em(-fundo, -a + 0.3), em(-fundo * 0.3, -a)])
  cena.partes.push(c.peca(forma, liso(tons.topo), { textura, bisel: 0.6, contorno: 0.24, semente: sem % 97 }))
}

// ---------- a madeira partida ----------

export interface Lascas {
  /** O meio da quebra, para onde a madeira aponta (rad) e a meia largura dela (px). */
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly meia: number
  /** A lasca mais comprida (px). */
  readonly comprida: number
  readonly sem: number
}

/** Px de largura de cada lasca, e quanto dela, a mais que a ponta, vai escondido por baixo da viga: é o que a deixa subir com a viga na 3/4. */
const LARGURA_DA_LASCA = 2.7
const POR_BAIXO_DA_VIGA = 22

/**
 * As lascas de uma ponta partida: a madeira nova que ficou à vista, em farpas claras, mais compridas de um lado. Vão
 * por baixo da viga: o pé delas some nas farpas da casca velha. Com o pé à vista, lia como pente.
 */
export function porLascas(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, q: Lascas): void {
  const [co, si] = [Math.cos(q.rumo), Math.sin(q.rumo)]
  const em = (ao: number, deLado: number): Ponto => [q.x + ao * co - deLado * si, q.y + ao * si + deLado * co]
  const n = Math.max(3, Math.round((q.meia * 2) / LARGURA_DA_LASCA))
  const passo = (q.meia * 2) / n
  const paraCa = hash(q.sem, 1, 651) < 0.5
  // As compridas por baixo das curtas.
  const ordem = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(b, q.sem, 652) - hash(a, q.sem, 652))
  for (const i of ordem) {
    const t = n === 1 ? 0.5 : i / (n - 1)
    const ate = q.comprida * (0.32 + 0.4 * (paraCa ? 1 - t : t) + 0.28 * hash(i, q.sem, 652))
    const meio = -q.meia + (i + 0.5) * passo
    const fora = (hash(i, q.sem, 653) - 0.5) * 2.2
    const larga = passo * (0.6 + 0.3 * hash(i, q.sem, 654))
    const raiz = -ate - POR_BAIXO_DA_VIGA
    cena.partes.push(
      c.peca(poligono([em(raiz, meio - larga), em(ate * 0.45, meio - larga * 0.8 + fora * 0.35), em(ate, meio + fora - 0.25), em(ate - 0.8, meio + fora + 0.35), em(ate * 0.36, meio + larga * 0.86 + fora * 0.3), em(raiz, meio + larga)]), liso(misturar(tons.escada[2], tons.topo, 0.3 + 0.65 * hash(i, q.sem, 655))), {
        bisel: 0.6,
        contorno: 0.26,
        semente: (q.sem + i) % 97,
        projeta: { dist: 1.2, forca: 0.36, suave: 0.6 },
      }),
    )
  }
}

/** Os cavacos no chão, em volta de uma quebra: `ninhos` = onde, quanto espalha e quantos. */
export function porCavacos(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, ninhos: readonly (readonly [number, number, number, number])[], sem: number): void {
  ninhos.forEach(([x0, y0, espalha, quantos], j) => {
    for (let i = 0; i < quantos; i += 1) {
      const k = sem + j * 50 + i
      const [rumo, longe] = [hash(k, 1, 661) * Math.PI * 2, Math.sqrt(hash(k, 2, 661)) * espalha]
      const [x, y] = [x0 + Math.cos(rumo) * longe, y0 + Math.sin(rumo) * longe * 0.7]
      const [comprido, largo] = [1.6 + 2.8 * hash(k, 3, 661) ** 2, 0.8 + 0.9 * hash(k, 4, 661)]
      const giro = hash(k, 5, 661) * Math.PI
      const [co, si] = [Math.cos(giro), Math.sin(giro)]
      const em = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
      const forma = poligono([em(-comprido, -largo * 0.4), em(comprido * 0.4, -largo), em(comprido, 0), em(comprido * 0.2, largo), em(-comprido, largo * 0.6)])
      cena.sombras.push({ forma, z: 1.6, forca: 0.34, suave: 0.8 })
      cena.partes.push(c.peca(forma, liso(misturar(tons.escada[2], tons.topo, hash(k, 6, 661))), { bisel: 0.5, contorno: 0.2, semente: k % 97 }))
    }
  })
}

// ---------- a neve ----------

/**
 * Um monte de beira solta em volta de (x0, y0), para a neve no alto de um mourão ou de uma tora: `solto` = quanto a beira
 * ondula; `quadrado` = ele toma a forma do mourão (redondo em cima de quadrado, lia como bola).
 */
export function monteSolto(x0: number, y0: number, rx: number, ry: number, sem: number, solto = 0.34, quadrado = false): Forma {
  const folga = 1 + solto * 0.6
  const menor = Math.min(rx, ry)
  return {
    b: [x0 - rx * folga, y0 - ry * folga, x0 + rx * folga, y0 + ry * folga],
    d: (x, y) => {
      const [dx, dy] = [(x - x0) / rx, (y - y0) / ry]
      const h = (quadrado ? (Math.abs(dx) ** 2.8 + Math.abs(dy) ** 2.8) ** (1 / 2.8) : Math.hypot(dx, dy)) || 1e-6
      const [ux, uy] = [dx / h, dy / h]
      return (h - 1 - solto * (ruido(ux * 1.2 + sem * 2.3, uy * 1.2 + sem) + 0.5 * ruido(ux * 2.7 + sem, uy * 2.7 + sem * 1.7))) * menor
    },
  }
}

/**
 * Uma faixa de neve ao longo de uma viga, de `de` a `ate`: encosta na beira da luz (`rente`, px do meio para o lado
 * negativo) e acaba solta do outro lado (`solta`, px). As duas pontas afinam.
 */
export function faixaDeNeve(de: Ponto, ate: Ponto, rente: number, solta: number, sem: number): Forma {
  const comprimento = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  const [ex, ey] = [(ate[0] - de[0]) / comprimento, (ate[1] - de[1]) / comprimento]
  const n = Math.ceil(comprimento) * 2 + 2
  const meio = (solta - rente) / 2
  const meia = (solta + rente) / 2
  /** Quanto da faixa sobra a `u` px da ponta: redonda nas duas pontas. */
  const cheia = (u: number): number => {
    const t = limitar01(Math.min(u, comprimento - u) / (meia * 1.3))
    return Math.sqrt(1 - (1 - t) ** 2)
  }
  const cima = Float32Array.from({ length: n }, (_v, i) => meio - (meia + 0.9 * ruido(i * 0.06 + sem, 2.7)) * cheia(i / 2))
  const baixo = Float32Array.from({ length: n }, (_v, i) => meio + (meia + 4.6 * ruido(i * 0.055 + sem, 5.1) + 1.6 * ruido(i * 0.17, sem)) * cheia(i / 2))
  const f = Math.abs(ex) * (meia + 4) + Math.abs(ey) * 2
  const g = Math.abs(ey) * (meia + 4) + Math.abs(ex) * 2
  return {
    b: [Math.min(de[0], ate[0]) - g, Math.min(de[1], ate[1]) - f, Math.max(de[0], ate[0]) + g, Math.max(de[1], ate[1]) + f],
    d: (x, y) => {
      const u = (x - de[0]) * ex + (y - de[1]) * ey
      const v = -(x - de[0]) * ey + (y - de[1]) * ex
      const i = Math.max(0, Math.min(n - 1, Math.round(u * 2)))
      return Math.max(cima[i] - v, v - baixo[i], -u, u - comprimento)
    },
  }
}

/**
 * O monte comprido que o vento juntou no pé de um muro, de `x0` a `x1`, com o pé em `y`: sobe `sobe` px por cima da face e
 * desce `desce` px para o chão, em barriga, e acaba em ponta dos dois lados. De ponta redonda, lia como salsicha.
 */
export function monteDoPe(x0: number, x1: number, y: number, sobe: number, desce: number, sem: number): Forma {
  const n = Math.ceil(x1 - x0) * 2 + 2
  const cheio = (i: number): number => Math.sin(Math.PI * limitar01(i / (n - 1))) ** 0.65
  const cima = Float32Array.from({ length: n }, (_v, i) => -sobe * cheio(i) * limitar01(0.62 + 1.5 * ruido(i * 0.045 + sem, 3.3) + 0.35 * ruido(i * 0.15, sem)))
  const baixo = Float32Array.from({ length: n }, (_v, i) => desce * cheio(i) * limitar01(0.72 + 1.1 * ruido(i * 0.04 + sem, 8.1) + 0.3 * ruido(i * 0.14, sem + 6)))
  return {
    b: [x0 - 1, y - sobe - 1, x1 + 1, y + desce + 1],
    d: (x, y1) => {
      const i = Math.max(0, Math.min(n - 1, Math.round((x - x0) * 2)))
      return Math.max(cima[i] - (y1 - y), y1 - y - baixo[i], x0 - x, x - x1)
    },
  }
}

// ---------- a terra ----------

const TERRA = { funda: [0x41, 0x33, 0x29], solta: [0x74, 0x5c, 0x45] } as const
const texDaTerra: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += 0.5 * ruido(x * 0.35, y * 0.35) + 0.3 * ruido(x * 0.8, y * 0.8)
}

/** O buraco de onde saiu um pau fincado: a boca escura e a terra revirada em volta. `rx` e `ry` = até onde vai a terra (px). */
export function porBuraco(c: ContextoDoMovel, cena: Cena, x: number, y: number, rx: number, ry: number, sem: number): void {
  cena.partes.push(c.peca(monteSolto(x, y + 1, rx, ry, sem, 0.5), liso(TERRA.solta), { bisel: 2.2, contorno: 0.12, semente: 7, textura: texDaTerra }))
  cena.partes.push(c.peca(monteSolto(x, y, rx * 0.69, ry * 0.62, sem + 3, 0.4), liso(TERRA.funda), { bisel: 0, contorno: 0, suave: 1.6, semente: 8 }))
}
