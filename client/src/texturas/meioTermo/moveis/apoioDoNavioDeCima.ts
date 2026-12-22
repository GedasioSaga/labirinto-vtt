/**
 * APOIO DO NAVIO VISTO DE CIMA (22/12/2026, família "Navio visto de cima" do item 16 do goal): a medida do casco, que o
 * navio grande e o de mapa de cidade dividem, e o pau roliço, a cinta de ferro e o pano enrolado, que vão nas vergas do
 * navio grande e no gurupés.
 *
 * O CASCO é a BANDA dele: a linha da beira na metade de baixo, da popa à proa, espelhada na outra metade. A distância de
 * cada ponto até ela é medida uma vez, numa grade, e dela sai tudo: a forma, a amurada (cada faixa mora a tantos px da
 * beira, e por isso acompanha a popa redonda e a ponta da proa), a sombra na água e os lugares dos cabeços.
 *
 * O PAU é daqui, e não a `porTora` do mastro (`mastroDeCima.ts`): a de lá escurece o lado da luz e clareia o outro, e ao
 * lado do casco parecia iluminada de baixo.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { caixa, type Caixa, type Forma, type Ponto } from './formas'
import { bordaDaSombra, ruido, SOMBRA_X, SOMBRA_Y, SUAVE_DO_CONTATO, type Cena, type MaterialDaPeca, type Projecao, type Sombra } from './motor'
import type { ContextoDoMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { inclinacaoDoRolo, luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { campo, degrauDoPlano, limitar, liso, pintarNoLugar, porTom, veio, type Ponta, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { tomDaDobra } from './mastroDeCima'

// ---------- a medida do casco ----------

export interface MedidaDoCasco {
  /** Px até a beira do casco: negativo dentro dele. */
  readonly longe: (x: number, y: number) => number
  /** Quantos px de beira vão do começo da banda até o lugar dela mais perto daqui: o veio da amurada corre por eles. */
  readonly aoLongo: (x: number, y: number) => number
}

/** Mais que o maior borrão das sombras do casco: além disto a distância exata não muda nada. */
const FOLGA_DA_MEDIDA = 9

/** Mede a banda (de `x` crescente) numa grade de `passo` px. */
export function medirCasco(banda: readonly Ponto[], passo: number): MedidaDoCasco {
  const n = banda.length
  const ate = [0]
  for (let i = 1; i < n; i += 1) ate.push(ate[i - 1] + Math.hypot(banda[i][0] - banda[i - 1][0], banda[i][1] - banda[i - 1][1]))
  const onde: Caixa = [banda[0][0] - FOLGA_DA_MEDIDA, 0, banda[n - 1][0] + FOLGA_DA_MEDIDA, Math.max(...banda.map(([, y]) => y)) + FOLGA_DA_MEDIDA]
  const lugares: number[] = []
  const longe = campo(onde, passo, (x, y) => {
    let menor = Infinity
    let lugar = 0
    let dentro = false
    for (let i = 1; i < n; i += 1) {
      const [ax, ay] = banda[i - 1]
      const dx = banda[i][0] - ax
      const dy = banda[i][1] - ay
      const h = limitar(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1)
      const qx = x - ax - dx * h
      const qy = y - ay - dy * h
      const aqui = qx * qx + qy * qy
      if (aqui < menor) {
        menor = aqui
        lugar = ate[i - 1] + (ate[i] - ate[i - 1]) * h
      }
      if (x >= ax && x < banda[i][0] && y < ay + (dy * (x - ax)) / (dx || 1e-9)) dentro = true
    }
    lugares.push(lugar)
    return dentro ? -Math.sqrt(menor) : Math.sqrt(menor)
  })
  // A segunda grade tem a mesma caixa e o mesmo passo: anda pelos nós na mesma ordem em que os lugares foram guardados.
  let proximo = 0
  const aoLongo = campo(onde, passo, () => lugares[proximo++])
  // O motor pergunta a distância de um ponto e, em seguida, a textura pergunta a mesma: a segunda sai pronta.
  let [ux, uy, ultima] = [NaN, NaN, 0]
  return {
    longe(x, y) {
      if (x === ux && y === uy) return ultima
      ux = x
      uy = y
      ultima = longe(x, y < 0 ? -y : y)
      return ultima
    },
    aoLongo: (x, y) => aoLongo(x, y < 0 ? -y : y),
  }
}

/** O tamanho da luz no plano do chão (a direção dela não é unitária ali). */
const LUZ_NO_CHAO = 0.784

/** De -1 (de costas para a luz) a 1 (de frente): para onde a beira do casco olha perto deste ponto. */
export function frenteDaBeira({ longe }: MedidaDoCasco, luz: Ponto, x: number, y: number): number {
  const gx = longe(x + 1, y) - longe(x - 1, y)
  const gy = longe(x, y + 1) - longe(x, y - 1)
  return (gx * luz[0] + gy * luz[1]) / ((Math.sqrt(gx * gx + gy * gy) || 1) * LUZ_NO_CHAO)
}

/**
 * Lugares ao longo da banda, `recuo` px para dentro dela, a cerca de `passo` px um do outro. O primeiro e o último ficam a
 * meio passo das pontas: no lado cortado, o ritmo continua na peça vizinha.
 */
export function lugaresNaBorda(banda: readonly Ponto[], recuo: number, passo: number): Ponto[] {
  const linha = banda.map(([x, y], i): Ponto => {
    const [ax, ay] = banda[Math.max(0, i - 1)]
    const [bx, by] = banda[Math.min(banda.length - 1, i + 1)]
    const l = Math.hypot(bx - ax, by - ay) || 1
    // Quem anda da popa à proa pela metade de baixo tem o navio à esquerda.
    return [x + ((by - ay) / l) * recuo, y - ((bx - ax) / l) * recuo]
  })
  const ate = [0]
  for (let i = 1; i < linha.length; i += 1) ate.push(ate[i - 1] + Math.hypot(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]))
  const total = ate[ate.length - 1]
  const n = Math.max(1, Math.round(total / passo))
  return Array.from({ length: n }, (_, j): Ponto => {
    const s = ((j + 0.5) * total) / n
    let i = 1
    while (i < ate.length - 1 && ate[i] < s) i += 1
    const f = (s - ate[i - 1]) / (ate[i] - ate[i - 1] || 1)
    return [linha[i - 1][0] + (linha[i][0] - linha[i - 1][0]) * f, linha[i - 1][1] + (linha[i][1] - linha[i - 1][1]) * f]
  })
}

// ---------- a sombra do casco ----------

export interface CascoNaAgua extends Lugar {
  readonly longe: (x: number, y: number) => number
  /** A caixa do casco no referencial dele. */
  readonly caixa: Caixa
  /** O lado que foi cortado, e continua na peça vizinha. */
  readonly cortadoNaPopa: boolean
  readonly cortadoNaProa: boolean
}

/**
 * A sombra do casco, de `z` px de altura: a do pé, a do topo e uma no meio do caminho. Arrastar a forma do pé ao topo, como
 * o motor faz com as outras peças, custava um terço do navio, e num casco deste tamanho a mancha é a mesma.
 *
 * No lado cortado a forma continua (o navio não acaba ali), mas a caixa dela encolhe o tanto que a sombra anda: cada
 * pedaço pinta a dele até a linha do corte, e nenhum escurece o convés do outro.
 */
export function porSombraDoCasco(c: ContextoDoMovel, cena: Cena, n: CascoNaAgua, z: number): void {
  const volta = -(Math.round(c.giro / 90) * Math.PI) / 2 - n.ang
  const andaAoComprido = SOMBRA_X * Math.cos(volta) - SOMBRA_Y * Math.sin(volta)
  const por = (s: Omit<Sombra, 'forma'>): void => {
    const [x0, y0, x1, y1] = n.caixa
    const borrao = 2 * bordaDaSombra(s)
    const anda = andaAoComprido * s.z
    const b: Caixa = [n.cortadoNaPopa ? x0 + borrao - Math.min(0, anda) : x0, y0, n.cortadoNaProa ? x1 - borrao - Math.max(0, anda) : x1, y1]
    cena.sombras.push({ ...s, forma: levada({ b, d: n.longe }, n) })
  }
  const forca = 0.34 - 0.0022 * z
  // A mais comprida primeiro: onde ela já escureceu tudo, o motor pula as outras.
  por({ z, solta: true, forca })
  por({ z: z * 0.5, solta: true, forca })
  por({ z: 0, suave: SUAVE_DO_CONTATO, forca: 0.32 })
}

// ---------- o pau roliço ----------

/** A ponta partida em bisel: o recorte dela, quanto ela come do pau e quanto a cara clara de dentro entra nele (px). */
export interface PontaPartida {
  readonly ponta: Ponta
  readonly fundo: number
  readonly cara: number
  /** As rachas que saem dela: o lugar na largura (-1 a 1) e o comprimento (px). */
  readonly rachas: readonly Ponto[]
}

export interface Pau extends Lugar {
  /** O meio comprimento e a grossura em cada lugar, de -1 a 1. */
  readonly a: number
  readonly raio: (t: number) => number
  readonly sem: number
  readonly tom?: number
  /** A ponta de +a, se ela partiu. */
  readonly partida?: PontaPartida
  readonly projeta?: Projecao
}

/** Longe assim da ponta partida, ela não muda a forma do pau. */
const LONGE_DA_PONTA = 8

/** A beira da ponta partida, medida uma vez em grade: a conta exata custava metade da peça. */
function beiraPartida({ a, raio }: Pau, { ponta, fundo }: PontaPartida): (x: number, y: number) => number {
  const [de, r0] = [a - fundo - LONGE_DA_PONTA, raio(1 - fundo / a) + 3]
  const T = campo([de - 1, -r0, a + LONGE_DA_PONTA, r0], 0.6, (x, y) => {
    const r = raio(limitar(x / a, -1, 1))
    return ponta.dentro(a - x, y / r, r, fundo)
  })
  return (x, y) => (x < de ? LONGE_DA_PONTA : T(x, y))
}

/** Um pau roliço deitado: a verga, o gurupés. O dorso pega a luz do lado dela, com um fio claro no alto. Devolve a forma. */
export function porPau(c: ContextoDoMovel, cena: Cena, m: TonsDaMadeira, p: Pau): Forma {
  const { a, raio, sem, tom = 3.15, partida } = p
  const maior = Math.max(...[-1, -0.5, 0, 0.5, 1].map(raio))
  const redonda = (ao: number, y: number, r: number): number => ao - (y * y) / (r * 2.6)
  const daBeira = partida === undefined ? undefined : beiraPartida(p, partida)
  const forma = levada(
    {
      b: [-a, -maior, a, maior],
      d(x, y) {
        const r = raio(limitar(x / a, -1, 1))
        return Math.max(Math.abs(y) - r, -redonda(x + a, y, r), -(daBeira === undefined ? redonda(a - x, y, r) : daBeira(x, y)))
      },
    },
    p,
  )
  const luz = luzNaCoisa(c.giro, p.ang)
  const noDorso = 0.36 * (luz[1] < 0 ? -1 : 1)
  cena.partes.push(
    c.peca(forma, liso(m.escada[3]), {
      bisel: 1.2,
      contorno: 0.18,
      semente: 1 + sem,
      projeta: p.projeta,
      textura: pintarNoLugar(p, (x, y, s) => {
        const r = raio(limitar(x / a, -1, 1))
        const q = y / r
        let t = tom + 0.74 * degrauDoPlano(luz, 0, inclinacaoDoRolo(0.87 * q)) + 0.85 * veio(x, y, sem)
        if (partida !== undefined) {
          for (const [lugar, comprida] of partida.rachas) {
            const u = (a - x - partida.fundo * partida.ponta.em(lugar)) / comprida
            if (u < 1) t -= 2.4 * passoSuave(1.6 - 1.4 * u, 0.5 - 0.5 * u, Math.abs(y - lugar * r - 2.4 * ruido(x * 0.05, lugar * 9)))
          }
        }
        porTom(s, m.escada, t)
        const doFio = Math.abs(y - noDorso * r - 1.4 * ruido(x * 0.024 + sem, 5))
        if (doFio < 1.8) tingir(s, m.quebra, 0.66 * passoSuave(1.8, 0.4, doFio) * passoSuave(-0.34, 0.06, ruido(x * 0.04 + sem, 9)))
        if (partida !== undefined) pintarCaraPartida(s, m, partida, a - x - partida.fundo * partida.ponta.em(q), y, x, sem)
      }),
    }),
  )
  return forma
}

/** A cara partida, a `ate` px da ponta: a madeira clara de dentro, em fibras, até onde a casca do pau ainda está inteira. */
function pintarCaraPartida(s: Float32Array, m: TonsDaMadeira, { cara }: PontaPartida, ate: number, y: number, x: number, sem: number): void {
  const fim = cara * (0.78 + 0.95 * ruido(y * 0.42 + sem, 3) + 0.4 * ruido(y * 1.3 + sem, 8))
  if (ate > fim + 1.6) return
  // A beira da casca, levantada, é o risco escuro em volta da cara.
  s[3] -= 0.5 * passoSuave(1.6, 0.2, Math.abs(ate - fim - 0.6))
  if (ate > fim) return
  const fibra = ruido(x * 0.035 + sem, y * 1.25 + 4)
  tingir(s, m.quebra, 0.9 * passoSuave(0, 1.4, fim - ate))
  s[3] += 0.1 * fibra - 0.34 * passoSuave(0.16, 0.34, fibra) - 0.16 * passoSuave(fim, 0, ate)
}

/** O ferro de bordo: cinza, um tico frio. Mais azul que isto, ao lado da madeira quente, lia como tinta. */
export function ferroDoMar(m: MaterialDaPeca): MaterialDaPeca {
  const [r, g, b] = m.rgb
  const quaseCinza = Math.max(r, g, b) - Math.min(r, g, b) < 14 && r < 130
  return quaseCinza ? { ...m, rgb: [r * 1.06, g * 1.08, b * 1.1] } : m
}

/** A cinta de ferro que abraça o pau, em `x`: ele tem `r` de grossura ali. */
export function porCintaNoPau(c: ContextoDoMovel, cena: Cena, ferro: MaterialDaPeca, lugar: Lugar, x: number, r: number, meia: number): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const noBrilho = luz[1] < 0 ? -0.46 : 0.46
  const [fr, fg, fb] = ferro.rgb
  const escada: readonly Rgb[] = [0.58, 0.74, 0.9, 1.04, 1.24, 1.5].map((k): Rgb => [fr * k, fg * k, fb * k])
  cena.partes.push(
    c.peca(levada(caixa(x - meia, -r - 0.8, x + meia, r + 0.8, 0.8), lugar), liso(ferro.rgb), {
      bisel: 0.9,
      contorno: 0.24,
      projeta: { dist: 1.3, forca: 0.36, suave: 0.7 },
      textura: pintarNoLugar(lugar, (px, py, s) => {
        const q = py / r
        porTom(s, escada, 2.55 + 0.8 * degrauDoPlano(luz, 0, inclinacaoDoRolo(0.82 * q)) + 1.1 * passoSuave(0.26, 0.05, Math.abs(q - noBrilho)) + 0.8 * ruido(px * 0.4, py * 0.2 + x))
      }),
    }),
  )
}

// ---------- o pano enrolado ----------

export interface RoloDePano extends Lugar {
  /** Meio comprimento (px). */
  readonly a: number
  /** A meia largura em cada lugar, de -1 a 1, antes do aperto das tiras. */
  readonly larga: (t: number) => number
  /** Onde as tiras de corda apertam o pano (px, no referencial dele). */
  readonly tiras: readonly number[]
  readonly sem: number
  readonly projeta: Projecao
}

/** A vela enrolada num pau: gomos cheios entre as tiras e as dobras que se juntam embaixo de cada uma. Devolve a forma. */
export function porRoloDePano(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], q: RoloDePano): Forma {
  const { a, larga, tiras, sem } = q
  const maior = Math.max(...[-1, -0.6, -0.2, 0.2, 0.6, 1].map(larga))
  const apertado = maior * 0.62
  const aperto = (x: number): number => {
    let perto = Infinity
    for (const t of tiras) perto = Math.min(perto, Math.abs(x - t))
    return Math.exp(-((perto / apertado) ** 2))
  }
  const n = Math.ceil(2 * a) + 3
  const meias = Float32Array.from({ length: n }, (_, i) => {
    const x = i - a - 1
    return larga(limitar(x / a, -1, 1)) * (1 - 0.3 * aperto(x)) * (1 + 0.22 * ruido(x * 0.045 + sem, 4))
  })
  const meia = (x: number): number => {
    const f = limitar(x + a + 1, 0, n - 1.001)
    const i = Math.floor(f)
    return meias[i] + (meias[i + 1] - meias[i]) * (f - i)
  }
  const daBeira = (x: number, y: number): number => Math.max((Math.abs(y) - meia(x)) * 0.94, Math.abs(x) - a + (y * y) / (maior * 2.4))
  const forma = levada({ b: [-a, -maior * 1.15, a, maior * 1.15], d: daBeira }, q)
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.partes.push(
    c.peca(forma, liso(pano[3]), {
      bisel: 1.4,
      contorno: 0.16,
      semente: 4 + sem,
      projeta: q.projeta,
      textura: pintarNoLugar(q, (x, y, s) => {
        const v = y / meia(x)
        const fase = v * 1.45 + 1.5 * ruido(x * 0.021 + sem, 1.5) + 0.7 * ruido(x * 0.06 + sem, v * 1.3 + 7)
        const redondo = -inclinacaoDoRolo(v * 0.94) + 0.5 * aperto(x) * Math.sin(v * 9 + sem)
        // Na beira o chanfro ainda soma luz: sem estes degraus a menos o pano estourava em branco.
        const naBeira = passoSuave(2.6, 0.4, -daBeira(x, y))
        porTom(s, pano, Math.min(4.6, 3.25 + tomDaDobra(luz, fase, redondo) + 0.8 * ruido(x * 0.05 + sem, v * 1.7) + 0.35 * ruido(x * 0.4, y * 0.5)) - 2.1 * naBeira)
      }),
    }),
  )
  return forma
}
