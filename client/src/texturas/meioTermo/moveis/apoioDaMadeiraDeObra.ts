/**
 * APOIO DA MADEIRA DE OBRA (22/12/2026, família "Madeira de obra" do item 16 do goal): o que o andaime e o cavalete dividem,
 * para os dois lerem como do mesmo canteiro:
 *
 * - o TRECHO virado: o braço do canto é o mesmo tabuado, um quarto de volta depois;
 * - a CORDA torcida, em voltas, em X e em ponta solta: é ela, clara em cima da madeira escura, que diz "montado à mão";
 * - o TACO quadrado, de topo serrado;
 * - a LASCA e as FARPAS, mais claras que tudo em volta: é o claro que diz "abriu agora";
 * - a SOMBRA que uma coisa alta faz no piso debaixo dela, que some onde o piso acaba.
 *
 * A prancha é a das pontes (`porPrancha`): beira comida, veio e filete claro do corte. Aqui ela só muda de medida.
 * Tudo tem tamanho fixo em px do protótipo: a peça esticada ganha mais madeira, nunca madeira esticada.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { poligono, type Caixa, type Forma, type Ponto } from './formas'
import { ruido, type Projecao } from './motor'
import { liso, tingir } from './apoioDosLivrosEPapeis'
import { CORTE, vezes, type Ponte } from './apoioDasPontes'

const VOLTA = Math.PI * 2

/** A cor com o canal mais claro até `teto`: a luz ainda soma por cima, e sem isto a madeira clara (o pinho) estourava em branco. */
export const comTeto = (cor: Rgb, teto: number): Rgb => vezes(cor, Math.min(1, teto / Math.max(cor[0], cor[1], cor[2])))

// ---------- o trecho virado ----------

/** O cosseno e o seno de cada quarto de volta, inteiros: com `Math.cos` a beira reta saía um nada torta. */
const DO_QUARTO = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

/**
 * Um trecho dentro de outro: o meio dele fica em (a0, b0) do pai, e ele corre `quartos` quartos de volta depois. Quem
 * desenha nele não sabe que virou, e a luz continua vindo do mesmo canto da tela.
 */
export function trechoVirado(pai: Ponte, [a0, b0]: Ponto, quartos: 0 | 1 | 2 | 3, ida: number, meia: number): Ponte {
  const [co, si] = DO_QUARTO[quartos]
  const virada = (f: Forma): Forma => {
    const cantos = [[f.b[0], f.b[1]], [f.b[2], f.b[3]]].map(([a, b]): Ponto => [a0 + a * co - b * si, b0 + a * si + b * co])
    const caixa: Caixa = [Math.min(cantos[0][0], cantos[1][0]), Math.min(cantos[0][1], cantos[1][1]), Math.max(cantos[0][0], cantos[1][0]), Math.max(cantos[0][1], cantos[1][1])]
    return { b: caixa, d: (x, y) => f.d((x - a0) * co + (y - b0) * si, (y - b0) * co - (x - a0) * si) }
  }
  return {
    ida,
    meia,
    luz: [pai.luz[0] * co + pai.luz[1] * si, pai.luz[1] * co - pai.luz[0] * si],
    virada: (f) => pai.virada(virada(f)),
    por(f, mat, o, pintar) {
      pai.por(virada(f), mat, o, pintar === undefined ? undefined : (x, y, s, escala) => pintar((x - a0) * co + (y - b0) * si, (y - b0) * co - (x - a0) * si, s, escala))
    },
    sombra(s) {
      pai.sombra({ ...s, forma: virada(s.forma) })
    },
  }
}

// ---------- a sombra no piso ----------

/** Px que a sombra anda no chão por px de altura (a do motor: 0,27 para o lado e 0,21 para baixo). */
export const SOMBRA_POR_PX = 0.342

/** Para onde anda, no referencial do trecho, a sombra de uma coisa `alto` px acima do que está embaixo. */
function passoDaSombraEm(P: Pick<Ponte, 'luz'>, alto: number): Ponto {
  const n = Math.hypot(P.luz[0], P.luz[1]) || 1
  return [(-P.luz[0] / n) * SOMBRA_POR_PX * alto, (-P.luz[1] / n) * SOMBRA_POR_PX * alto]
}

/**
 * A sombra de uma coisa em pé, do pé até `alto` px, só no que já foi pintado embaixo dela: a peça não aparece (alfa zero), só
 * projeta. Como sombra no chão ela escureceria também a grama, uma altura inteira abaixo do piso.
 */
export function sombraNoPiso(P: Ponte, a: number, b: number, r: number, alto: number, forca = 0.34): void {
  const [da, db] = passoDaSombraEm(P, alto)
  const l2 = da * da + db * db || 1e-9
  const forma: Forma = {
    b: [Math.min(a, a + da) - r, Math.min(b, b + db) - r, Math.max(a, a + da) + r, Math.max(b, b + db) + r],
    d(x, y) {
      const [px, py] = [x - a, y - b]
      const h = Math.max(0, Math.min(1, (px * da + py * db) / l2))
      return Math.hypot(px - da * h, py - db * h) - r
    },
  }
  P.por(forma, liso(CORDA), { alfa: 0, bisel: 0, contorno: 0, projeta: { dist: 0, forca, suave: 1.5 } })
}

// ---------- a corda ----------

const CORDA = rgb('#b49c6d')
const CORDA_CLARA = rgb('#d0bb8c')
const CORDA_FUNDA = rgb('#7a6142')
/** De um gomo da torção ao outro, em raios da corda, e o tom do vão entre dois. */
const GOMO = 2.7
const VAO_DO_GOMO = 0.42

export interface Cordao {
  readonly pontos: readonly Ponto[]
  readonly r: number
  readonly sem: number
  readonly tom?: number
  readonly projeta?: Projecao
}

/** O ponto da corda mais perto do último ponto medido: quanto de corda já passou, de que lado do eixo e para onde ela corre. */
interface NoCordao {
  ao: number
  lado: number
  ea: number
  eb: number
}

export interface FormaDoCordao extends Forma {
  readonly aqui: NoCordao
}

/**
 * A forma de uma corda pelos pontos, sem pintar: é a que faz a sombra no chão. `d` guarda em `aqui` onde na corda o ponto
 * caiu: devolvendo isso numa lista a cada ponto da imagem, a corda custava o dobro.
 */
export function formaDoCordao(pontos: readonly Ponto[], r: number): FormaDoCordao {
  const n = pontos.length - 1
  const [A, B, EA, EB, L, DE] = Array.from({ length: 6 }, () => new Float64Array(n))
  let passou = 0
  for (let i = 0; i < n; i += 1) {
    const [a, b] = pontos[i]
    const l = Math.hypot(pontos[i + 1][0] - a, pontos[i + 1][1] - b) || 1e-6
    A[i] = a
    B[i] = b
    EA[i] = (pontos[i + 1][0] - a) / l
    EB[i] = (pontos[i + 1][1] - b) / l
    L[i] = l
    DE[i] = passou
    passou += l
  }
  const aqui: NoCordao = { ao: 0, lado: 0, ea: 1, eb: 0 }
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  return {
    b: [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r],
    aqui,
    d(x, y) {
      let menor = Infinity
      for (let i = 0; i < n; i += 1) {
        const px = x - A[i]
        const py = y - B[i]
        const reto = px * EA[i] + py * EB[i]
        const u = reto < 0 ? 0 : reto > L[i] ? L[i] : reto
        const qx = px - EA[i] * u
        const qy = py - EB[i] * u
        const d2 = qx * qx + qy * qy
        if (d2 >= menor) continue
        menor = d2
        aqui.ao = DE[i] + reto
        aqui.lado = py * EA[i] - px * EB[i]
        aqui.ea = EA[i]
        aqui.eb = EB[i]
      }
      return Math.sqrt(menor) - r
    },
  }
}

/** Uma corda torcida pelos pontos: roliça, com o vão de um gomo ao outro enviesado. */
export function porCordao(P: Ponte, { pontos, r, sem, tom = 1, projeta = { dist: 1, forca: 0.4, suave: 0.8 } }: Cordao): void {
  const forma = formaDoCordao(pontos, r)
  const { aqui } = forma
  const n = Math.hypot(P.luz[0], P.luz[1]) || 1
  const [la, lb] = [P.luz[0] / n, P.luz[1] / n]
  P.por(forma, liso(CORDA), { bisel: 0, contorno: 0, projeta }, (a, b, s) => {
    forma.d(a, b)
    const l = aqui.lado > r ? 1 : aqui.lado < -r ? -1 : aqui.lado / r
    // 0 = o lado da sombra, 1 = o da luz.
    const claro = 0.56 + 0.44 * l * (aqui.ea * lb - aqui.eb * la) - 0.16 * l * l
    const [de, ate, t] = claro < 0.5 ? [CORDA_FUNDA, CORDA, claro * 2] : [CORDA, CORDA_CLARA, claro * 2 - 1]
    const fase = (aqui.ao + aqui.lado * 1.1) / (GOMO * r) + sem * 0.37
    const vao = passoSuave(0.62, 1, Math.abs(fase - Math.floor(fase) - 0.5) * 2)
    const k = tom * (1 - VAO_DO_GOMO * vao)
    for (let q = 0; q < 3; q += 1) s[q] = (de[q] + (ate[q] - de[q]) * t) * k
  })
}

export interface AmarraEmX {
  readonly a: number
  readonly b: number
  /** Meia largura do X, ao comprido e de través (px). */
  readonly ma: number
  readonly mb: number
  readonly r: number
  readonly sem: number
  /** A ponta que sobrou do nó: para onde ela corre (px, a partir do meio do X). */
  readonly sobra?: readonly Ponto[]
}

/** A amarra em X, de dois cordões em cada perna, com um nó apertado no meio: a do corrimão no taco. */
export function porAmarraEmX(P: Ponte, { a, b, ma, mb, r, sem, sobra }: AmarraEmX): void {
  if (sobra !== undefined) porCordao(P, { pontos: sobra.map(([x, y]): Ponto => [a + x, b + y]), r: r * 0.92, sem: sem + 9, tom: 0.94 })
  // Os dois cordões de cada perna lado a lado: um só, grosso, lia como pau cruzado.
  const passo = r * 0.98
  const perna = (sentido: 1 | -1, de: number): void => {
    const l = Math.hypot(ma, mb)
    const [na, nb] = [(-mb * sentido) / l, ma / l]
    for (const lado of [-1, 1] as const) {
      const torto = (hash(sem + de, lado + 2, 5401) - 0.5) * 1.3
      const [fa, fb] = [na * passo * lado, nb * passo * lado]
      const pontos: readonly Ponto[] = [[a - ma + fa, b - mb * sentido + fb], [a + fa * 0.7 + torto * 0.4, b + fb * 0.7], [a + ma + fa + torto, b + mb * sentido + fb]]
      porCordao(P, { pontos, r, sem: sem + de + lado, tom: 0.95 + 0.08 * hash(sem + de, lado + 2, 5402) })
    }
  }
  perna(1, 0)
  perna(-1, 4)
}

// ---------- o taco ----------

export interface Taco {
  readonly a: number
  readonly b: number
  readonly meio: number
  readonly ang: number
  readonly cor: Rgb
  readonly sem: number
  readonly projeta?: Projecao
}

/** O topo de um taco quadrado: as quinas gastas, o corte mais claro que os lados e dois anéis de miolo fora do centro. */
export function porTaco(P: Ponte, { a, b, meio, ang, cor, sem, projeta = { dist: 2.4, forca: 0.42, suave: 1.4 } }: Taco): Forma {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const r = Math.min(1.5, meio * 0.25)
  const alcance = meio * (Math.abs(co) + Math.abs(si))
  const forma: Forma = {
    b: [a - alcance, b - alcance, a + alcance, b + alcance],
    d(x, y) {
      const qx = Math.abs((x - a) * co + (y - b) * si) - meio + r
      const qy = Math.abs((y - b) * co - (x - a) * si) - meio + r
      const [ox, oy] = [qx > 0 ? qx : 0, qy > 0 ? qy : 0]
      const dentro = qx > qy ? qx : qy
      return Math.sqrt(ox * ox + oy * oy) + (dentro < 0 ? dentro : 0) - r
    },
  }
  const rumo = hash(sem, 1, 5411) * VOLTA
  const [ma, mb] = [a + Math.cos(rumo) * meio * 0.5, b + Math.sin(rumo) * meio * 0.5]
  P.por(forma, liso(cor), { bisel: 1.5, contorno: 0.2, projeta }, (x, y, s) => {
    const topo = passoSuave(0.9, 2, -forma.d(x, y))
    tingir(s, CORTE, 0.33 * topo)
    const longe = Math.hypot(x - ma, y - mb) + 1.3 * ruido(x * 0.22 + sem, y * 0.22)
    const anel = Math.abs(longe / 3.1 - Math.round(longe / 3.1)) * 3.1
    s[3] += 0.16 * ruido(x * 0.3 + sem, y * 0.3) - topo * (0.17 * passoSuave(1, 0.3, anel) + (longe < 1.2 ? 0.14 : 0))
  })
  return forma
}

// ---------- a madeira que abriu ----------

/** A madeira nova que aparece onde a tábua abriu: o creme do corte, descontada a luz que ainda bate nele. */
const MIOLO: Rgb = vezes(CORTE, 0.87)

/** Uma lasca comprida e clara, no rumo `ang`, deitada em cima do que está embaixo. */
export function porLasca(P: Ponte, a: number, b: number, ang: number, comprida: number, larga: number, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (u: number, v: number): Ponto => [a + u * co - v * si, b + u * si + v * co]
  const torta = (hash(sem, 1, 5421) - 0.5) * larga
  const forma = poligono([
    em(-comprida / 2, torta * 0.4),
    em(-comprida * 0.2, -larga * 0.5),
    em(comprida * 0.24, -larga * 0.38 + torta * 0.3),
    em(comprida / 2, torta),
    em(comprida * 0.16, larga * 0.46),
    em(-comprida * 0.26, larga * 0.4),
  ])
  P.por(forma, liso(misturar(MIOLO, [0xb9, 0x89, 0x5f], 0.22 * hash(sem, 2, 5421))), { bisel: 0.5, contorno: 0.16, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
}

export interface Farpas {
  /** O meio da quebra, para onde a madeira apontava (rad) e a meia largura dela (px). */
  readonly a: number
  readonly b: number
  readonly rumo: number
  readonly meia: number
  /** A farpa mais comprida (px). */
  readonly comprida: number
  readonly cor: Rgb
  readonly sem: number
}

/** Px de largura de cada farpa, quanto dela vai escondido por baixo da madeira velha e o canal mais claro dela, antes da luz. */
const LARGURA_DA_FARPA = 2.5
const POR_BAIXO = 9
const TETO_DA_FARPA = 198

/** As farpas de uma ponta partida: tiras claras de comprimentos soltos. Vão antes da madeira velha, que esconde o pé delas. */
export function porFarpas(P: Ponte, q: Farpas): void {
  const [co, si] = [Math.cos(q.rumo), Math.sin(q.rumo)]
  const em = (u: number, v: number): Ponto => [q.a + u * co - v * si, q.b + u * si + v * co]
  const n = Math.max(2, Math.round((q.meia * 2) / LARGURA_DA_FARPA))
  const passo = (q.meia * 2) / n
  const paraCa = hash(q.sem, 1, 5431) < 0.5
  for (let i = 0; i < n; i += 1) {
    const t = n === 1 ? 0.5 : i / (n - 1)
    const ate = q.comprida * (0.26 + 0.42 * (paraCa ? 1 - t : t) + 0.32 * hash(i, q.sem, 5432))
    const meio = -q.meia + (i + 0.5) * passo
    const fora = (hash(i, q.sem, 5433) - 0.5) * 2.4
    const larga = passo * (0.5 + 0.26 * hash(i, q.sem, 5434))
    const forma = poligono([
      em(-POR_BAIXO, meio - larga),
      em(ate * 0.4, meio - larga * 0.8 + fora * 0.3),
      em(ate, meio + fora),
      em(ate * 0.34, meio + larga * 0.86 + fora * 0.3),
      em(-POR_BAIXO, meio + larga),
    ])
    const cor = comTeto(misturar(q.cor, MIOLO, 0.5 + 0.5 * hash(i, q.sem, 5435)), TETO_DA_FARPA)
    P.por(forma, liso(cor), { bisel: 0.6, contorno: 0.2, projeta: { dist: 1, forca: 0.34, suave: 0.6 } })
  }
}
