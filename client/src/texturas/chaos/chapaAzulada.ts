import { empacotar, fbm, gradiente, hash, limitar01, luz, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { cerda, criarMapa, lerMapa, noRisco, rebite, riscoDe, type Mapa, type MarcaDoRebite, type Risco } from './tintaDeChapa'

/**
 * CHAPA DE AÇO AZULADO: o piso dos alojamentos e dos depósitos de uma fortaleza industrial. Painéis de 2 x 1 casas em
 * junta de amarração (cada fiada anda uma casa, a junta cai na grade), em aço azul-violeta: arrumado e militar, o
 * contrário da chapa remendada.
 *
 * Painel deitado em fiada, sozinho, parece tijolo. Por isso em três lugares um par de painéis entra EM PÉ e corta os
 * vizinhos ao meio, a junta é fina e macia, e o tom muda pouco de um painel para o outro: o que aparece de longe é a
 * chapa, não a emenda.
 *
 * O que dá o peso é o CHANFRO de um vigésimo de casa em volta de cada painel: claro em cima e à esquerda, escuro
 * embaixo e à direita. Em cada painel corre um reflexo comprido e macio, num lugar diferente, e quatro parafusos de
 * fenda prendem os cantos (a fenda parou onde parou). TRÊS painéis são GRELHA DE RESPIRO, com persiana escura; e por
 * cima de tudo passam os riscos finos de ARRASTO, aos pares, de quem empurrou armário e caixote por anos.
 *
 * Diferente do Chão de metal (aço cinza, placa de uma casa) e da Chapa remendada: aqui o aço é violeta e limpo.
 */

const CASAS = 8
const SEMENTE = 15320
/** Onde cada fiada para e um par de painéis entra em pé: o canto de cima à esquerda (o par ocupa 2 x 2 casas). */
const PARES_EM_PE: readonly (readonly [number, number])[] = [[2, 2], [7, 5], [3, 7]]
/** Quais painéis são grelha, pelo canto de cima à esquerda: um em cada doze, sem formar linha. */
const GRELHAS: readonly (readonly [number, number])[] = [[5, 1], [0, 4], [4, 7]]
/**
 * O ladrilho inteiro anda este tanto (casas), e a emenda dele cai dentro do chanfro em vez de cair na fresta: são dois
 * pixels, e a junta continua em cima da grade.
 */
const ANDA = 0.028

/** Os tons dos painéis, do azul-violeta fundo ao lilás gasto: perto um do outro, para a emenda não mandar. */
const TONS: readonly Rgb[] = [rgb('#564a62'), rgb('#534860'), rgb('#594d65'), rgb('#50465e'), rgb('#5a4f67'), rgb('#544a63'), rgb('#4f465f')]
/** Para onde a mancha larga puxa o painel: o azul da sombra e o malva de onde bateu calor. */
const FRIA: Rgb = rgb('#494c69')
const QUENTE: Rgb = rgb('#5d485c')
/** A tinta clara esfregada, o chanfro na luz, o chanfro de costas e a fresta. */
const RASPADA: Rgb = rgb('#85799a')
const CHANFRO_CLARO: Rgb = rgb('#766b88')
const CHANFRO_ESCURO: Rgb = rgb('#372e45')
const JUNTA: Rgb = rgb('#1d1825')
/** A ferrugem de um ou outro parafuso, e o fundo da grelha. */
const FERRUGEM: Rgb = rgb('#4b3440')
const VAO: Rgb = rgb('#1c1823')

/** A linha da junta treme um pouco: o quanto, em casas, e quantas vezes por ladrilho. */
const TREMOR = { quanto: 0.01, vezes: 26 } as const
/** Em casas a partir da junta: a fresta e o chanfro. */
const FRESTA = { fio: 0.002, fim: 0.014, forca: 0.85 } as const
const CHANFRO = { largo: 0.05, macio: 0.008, claro: 0.78, escuro: 0.62 } as const
/** O reflexo comprido que atravessa o painel: a inclinação, a meia largura (casas) e a força. */
const REFLEXO = { deita: 0.36, largo: 0.4, forca: 0.15 } as const
/** Os parafusos: o recuo dos cantos, o raio e a fenda, em casas. */
const PARAFUSO = { recuo: 0.165, raio: 0.046, macio: 0.01, abaulado: 0.75, fenda: 0.011 } as const
/**
 * A grelha, medida no painel deitado (no painel em pé ela deita junto): o recorte em casas, a moldura em volta, as
 * lâminas da persiana, a travessa do meio e a beira macia.
 */
const GRELHA = { x0: 0.31, x1: 1.69, y0: 0.22, y1: 0.78, moldura: 0.045, laminas: 5, travessa: 0.03, macio: 0.007 } as const
const ARRANHAO = { largo: 0.012, claro: 0.4, entre: 0.1 } as const

interface Painel {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly tom: Rgb
  /** Onde o reflexo passa, o rumo da pincelada e o deslocamento da grade dela. */
  readonly reflexo: number
  readonly cosseno: number
  readonly seno: number
  readonly sorte: number
  readonly gasto: number
  readonly grelha: boolean
}

/** As fiadas de painéis deitados, com os pares em pé no lugar: quem bate num par é cortado na beira dele. */
const PAINEIS: readonly Painel[] = (() => {
  const noPar = (x: number, y: number): boolean => PARES_EM_PE.some(([px, py]) => ((x - px + CASAS) & (CASAS - 1)) < 2 && ((y - py + CASAS) & (CASAS - 1)) < 2)
  const medidas: [number, number, number, number][] = PARES_EM_PE.flatMap(([x, y]) => [[x, y, 1, 2], [(x + 1) & (CASAS - 1), y, 1, 2]] as [number, number, number, number][])
  for (let y = 0; y < CASAS; y += 1) {
    for (let coluna = 0; coluna < CASAS / 2; coluna += 1) {
      const x = coluna * 2 + (y & 1)
      const [a, b] = [noPar(x, y), noPar((x + 1) & (CASAS - 1), y)]
      if (!a && !b) medidas.push([x, y, 2, 1])
      else if (!a) medidas.push([x, y, 1, 1])
      else if (!b) medidas.push([(x + 1) & (CASAS - 1), y, 1, 1])
    }
  }
  return medidas.map(([x, y, w, h], k) => {
    // A pincelada corre quase sempre ao longo do painel; um em cada quatro foi pintado atravessado.
    const torto = (hash(k, 3, SEMENTE) - 0.5) * 0.5
    const deitada = hash(k, 2, SEMENTE) < 0.74 === (w >= h)
    const [cx, cy] = deitada ? [1, torto] : [torto, 1]
    const n = Math.sqrt(cx * cx + cy * cy)
    return {
      x, y, w, h,
      tom: TONS[Math.floor(hash(k, 1, SEMENTE) * TONS.length)],
      reflexo: 0.2 + hash(k, 4, SEMENTE) * (h + w * REFLEXO.deita - 0.4),
      cosseno: cx / n,
      seno: cy / n,
      sorte: hash(k, 5, SEMENTE),
      gasto: (hash(k, 6, SEMENTE) - 0.5) * 0.3,
      grelha: GRELHAS.some(([gx, gy]) => gx === x && gy === y),
    }
  })
})()

/** O dono de cada casa do ladrilho. */
const DONO: Uint8Array = (() => {
  const dono = new Uint8Array(CASAS * CASAS)
  PAINEIS.forEach((p, k) => {
    for (let j = 0; j < p.h; j += 1) for (let i = 0; i < p.w; i += 1) dono[((p.y + j) & (CASAS - 1)) * CASAS + ((p.x + i) & (CASAS - 1))] = k
  })
  return dono
})()

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/**
 * Os arrastos, em casas do ladrilho: de onde, para onde. Cada um são dois pés do mesmo móvel, então o risco sai em par
 * (o segundo mais curto). Atravessam vários painéis e a emenda do ladrilho.
 */
const ARRASTOS: readonly (readonly [number, number, number, number])[] = [
  [0.7, 2.4, 3.9, 1.5], [5.2, 4.3, 7.3, 5.6], [2.1, 6.9, 4.6, 5.9], [6.6, 0.8, 9.4, 1.3], [3.7, 3.2, 4.3, 4.9],
]
/** Os riscos que passam em cada casa do ladrilho, já nas coordenadas dela: cada ponto só olha os seus. */
const RISCOS_DA_CASA: readonly (readonly Risco[])[] = (() => {
  const casas: Risco[][] = Array.from({ length: CASAS * CASAS }, () => [])
  ARRASTOS.forEach(([xa, ya, xb, yb], k) => {
    const n = Math.sqrt((xb - xa) ** 2 + (yb - ya) ** 2)
    const [fx, fy] = [(-(yb - ya) / n) * ARRANHAO.entre, ((xb - xa) / n) * ARRANHAO.entre]
    const par = [0, 1].map((i) => {
      const encolhe = i * (0.12 + 0.2 * hash(k, 1, SEMENTE + 12))
      return [xa + fx * i + (xb - xa) * encolhe, ya + fy * i + (yb - ya) * encolhe, xb + fx * i - (xb - xa) * encolhe * 0.6, yb + fy * i - (yb - ya) * encolhe * 0.6] as const
    })
    for (const [ax, ay, bx, by] of par) {
      for (let cy = Math.floor(Math.min(ay, by) - 0.1); cy <= Math.floor(Math.max(ay, by) + 0.1); cy += 1) {
        for (let cx = Math.floor(Math.min(ax, bx) - 0.1); cx <= Math.floor(Math.max(ax, bx) + 0.1); cx += 1) {
          casas[(cy & (CASAS - 1)) * CASAS + (cx & (CASAS - 1))].push(riscoDe(ax - cx, ay - cy, bx - cx, by - cy, ARRANHAO.largo))
        }
      }
    }
  })
  return casas
})()

let campos: { readonly mancha: Mapa; readonly nodoa: Mapa; readonly tremorX: Mapa; readonly tremorY: Mapa } | null = null
/** Os campos largos do ladrilho, tabelados na primeira vez: a mancha da tinta, a nódoa miúda e o tremor da junta. */
function osCampos(): NonNullable<typeof campos> {
  campos ??= {
    mancha: criarMapa(64, (u, v) => fbm(u, v, 5, 2, SEMENTE + 20)),
    nodoa: criarMapa(256, (u, v) => fbm(u, v, 30, 2, SEMENTE + 3)),
    tremorX: criarMapa(128, (u, v) => gradiente(u * TREMOR.vezes, v * TREMOR.vezes, TREMOR.vezes, SEMENTE + 1) * TREMOR.quanto),
    tremorY: criarMapa(128, (u, v) => gradiente(u * TREMOR.vezes, v * TREMOR.vezes, TREMOR.vezes, SEMENTE + 2) * TREMOR.quanto),
  }
  return campos
}

const marca: MarcaDoRebite = { cabeca: 0, luz: 0 }

/** A cor da chapa azulada no ponto (u, v) do ladrilho. */
export function texturaChapaAzulada(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const { mancha, nodoa, tremorX, tremorY } = osCampos()
  const x = uu * CASAS - ANDA + lerMapa(tremorX, uu, vv)
  const y = vv * CASAS - ANDA + lerMapa(tremorY, uu, vv)
  const larga = lerMapa(mancha, uu, vv)
  const torta = lerMapa(nodoa, uu, vv)

  // Em que painel o ponto cai, e onde dentro dele.
  const casaX = Math.floor(x)
  const casaY = Math.floor(y)
  const casa = (casaY & (CASAS - 1)) * CASAS + (casaX & (CASAS - 1))
  const qual = DONO[casa]
  const p = PAINEIS[qual]
  const lx = x - casaX + ((casaX - p.x) & (CASAS - 1))
  const ly = y - casaY + ((casaY - p.y) & (CASAS - 1))
  const naLuz = Math.min(lx, ly)
  const naSombra = Math.min(p.w - lx, p.h - ly)
  const borda = Math.min(naLuz, naSombra)

  // A tinta do painel: a mancha larga, a pincelada, o reflexo comprido e o claro de cima à esquerda.
  const grossa = cerda(lx, ly, p.cosseno, p.seno, 0.9, 4.4, p.sorte, SEMENTE + 4)
  const fina = cerda(lx, ly, p.cosseno, p.seno, 2.6, 14, p.sorte, SEMENTE + 5)
  let k = larga * 0.14 + (0.5 - (0.62 * ly) / p.h - (0.38 * lx) / p.w) * 0.13 + grossa * 0.13 + fina * 0.065 + torta * 0.04
  k += passoSuave(REFLEXO.largo, 0, Math.abs(lx * REFLEXO.deita + ly - p.reflexo)) * REFLEXO.forca
  let c = larga > 0 ? misturar(p.tom, FRIA, passoSuave(0, 0.5, larga) * 0.7) : misturar(p.tom, QUENTE, passoSuave(0, -0.5, larga) * 0.6)
  const seca = passoSuave(0.2, 0.95, grossa * 0.55 + fina * 0.6 + torta * 0.5 + larga * 0.4 + p.gasto + 0.1)
  if (seca > 0) c = misturar(c, RASPADA, seca * 0.28)

  const riscos = RISCOS_DA_CASA[casa]
  for (let i = 0; i < riscos.length; i += 1) {
    const risco = noRisco(riscos[i], x - casaX, y - casaY)
    if (risco > 0) c = misturar(c, RASPADA, risco * limitar01(0.6 + torta) * ARRANHAO.claro)
  }

  // A sujeira junta na beira, mais nos painéis de baixo da mancha quente.
  if (borda < 0.28) k -= passoSuave(0.28, CHANFRO.largo, borda) * (0.09 - Math.min(0, larga) * 0.12)

  if (p.grelha) {
    // No painel em pé a grelha deita junto: a luz vem da diagonal, então trocar x por y não a muda de lado.
    const [ao, fora] = p.w >= p.h ? [lx, ly] : [ly, lx]
    const dentro = Math.min(ao - GRELHA.x0, GRELHA.x1 - ao, fora - GRELHA.y0, GRELHA.y1 - fora)
    if (dentro > -GRELHA.moldura - GRELHA.macio) return empacotar(corDaGrelha(luz(c, k), ao, fora, dentro, torta))
  }

  // O parafuso do canto mais perto, com a fenda virada para onde parou.
  const dx = lx < p.w / 2 ? lx - PARAFUSO.recuo : lx - p.w + PARAFUSO.recuo
  const dy = ly < p.h / 2 ? ly - PARAFUSO.recuo : ly - p.h + PARAFUSO.recuo
  if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.2) {
    const canto = qual * 4 + (lx < p.w / 2 ? 0 : 1) + (ly < p.h / 2 ? 0 : 2)
    const sorte = hash(canto, 7, SEMENTE)
    if (sorte > 0.9) c = misturar(c, FERRUGEM, passoSuave(0.14, 0.04, Math.sqrt(dx * dx + dy * dy) + torta * 0.05 - Math.max(0, dy) * 0.45) * 0.5)
    rebite(dx, dy, PARAFUSO.raio, PARAFUSO.macio, PARAFUSO.abaulado, marca)
    if (marca.cabeca > 0) {
      // A fenda: uma linha escura atravessada na cabeça, num rumo sorteado (vetor, sem seno).
      const [a, b] = [1, (sorte * 5 - Math.floor(sorte * 5)) * 4 - 2]
      const fora = Math.abs(dx * b - dy * a) / Math.sqrt(a * a + b * b)
      k -= marca.cabeca * passoSuave(PARAFUSO.fenda, PARAFUSO.fenda * 0.3, fora) * 0.42
    }
    k += marca.luz * 0.6 + marca.cabeca * 0.07
  }

  c = luz(c, k)
  if (borda < CHANFRO.largo + CHANFRO.macio) {
    // O chanfro: claro em cima e à esquerda (o de cima mais), escuro embaixo e à direita; a quina gasta falha.
    const noChanfro = passoSuave(CHANFRO.largo + CHANFRO.macio, CHANFRO.largo - CHANFRO.macio, borda)
    if (naLuz < naSombra) c = misturar(c, CHANFRO_CLARO, noChanfro * CHANFRO.claro * (ly < lx ? 1 : 0.74) * limitar01(0.9 + torta * 0.7))
    else c = misturar(c, CHANFRO_ESCURO, noChanfro * CHANFRO.escuro * (p.h - ly < p.w - lx ? 1 : 0.8))
    if (borda < FRESTA.fim) c = misturar(c, JUNTA, passoSuave(FRESTA.fim, FRESTA.fio, borda) * FRESTA.forca)
  }
  return empacotar(c)
}

/** A grelha de respiro: a moldura levantada, o vão escuro e as lâminas ao comprido, com a travessa no meio. */
function corDaGrelha(painel: Rgb, ao: number, fora: number, dentro: number, torta: number): Rgb {
  // A moldura: um filete que acende em cima e à esquerda e sombreia do outro lado.
  const naLuz = Math.min(ao - GRELHA.x0, fora - GRELHA.y0) < Math.min(GRELHA.x1 - ao, GRELHA.y1 - fora)
  const naMoldura = passoSuave(-GRELHA.moldura - GRELHA.macio, -GRELHA.moldura + GRELHA.macio, dentro)
  const moldura = misturar(luz(painel, -0.05), naLuz ? CHANFRO_CLARO : CHANFRO_ESCURO, naMoldura * 0.8)
  const noVao = passoSuave(-GRELHA.macio, GRELHA.macio, dentro)
  if (noVao <= 0) return moldura

  // Cada lâmina: o lábio aceso em cima, o corpo que desce e o vão embaixo dela.
  const t = ((fora - GRELHA.y0) / (GRELHA.y1 - GRELHA.y0)) * GRELHA.laminas
  const fase = t - Math.floor(t)
  const corpo = passoSuave(0, 0.16, fase) * passoSuave(0.7, 0.5, fase)
  const labio = passoSuave(0, 0.12, fase) * passoSuave(0.3, 0.14, fase)
  let c = misturar(VAO, painel, corpo * (0.66 - 0.4 * fase + torta * 0.15))
  c = misturar(c, CHANFRO_CLARO, labio * limitar01(0.5 + torta * 0.8) * 0.8)
  const meio = (GRELHA.x0 + GRELHA.x1) / 2
  const naTravessa = passoSuave(GRELHA.travessa + GRELHA.macio, GRELHA.travessa - GRELHA.macio, Math.abs(ao - meio))
  c = misturar(c, luz(painel, ao < meio ? 0.04 : -0.22), naTravessa * 0.9)
  // O recorte é fundo: a beira de cima e a da esquerda jogam sombra para dentro.
  c = luz(c, -0.55 * passoSuave(0.1, 0.01, Math.min((ao - GRELHA.x0) * 1.3, fora - GRELHA.y0)))
  return misturar(moldura, c, noVao)
}
