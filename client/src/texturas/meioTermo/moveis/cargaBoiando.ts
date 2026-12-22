/**
 * CARGA BOIANDO (22/12/2026, família "Tentáculos e mar bravo" do item 16 do goal): o barril, o caixote e o fardo que caíram
 * no mar. Vai no porto, em volta do navio naufragado, no rio e no esgoto. O barril de hoje, posto na água, pousava nela como
 * se fosse chão; este está DENTRO dela.
 *
 * COMO LÊ DE LONGE (25%): a mancha quente da madeira com uma ponta comida pelo azul, e os fios claros em volta. É o corte
 * da água, e não a sombra, que diz "boiando"; por isso a peça não faz sombra nenhuma no chão.
 *
 * COMO É FEITA: cada coisa tem uma ponta para cima e a outra afundando, e um nível de água que a corta (`fundura`). Acima
 * dele a coisa está seca, e escurece molhada perto da linha; abaixo, vira um azul transparente que some no fundo. Na linha
 * corre um fio claro, e fora dela mais dois ou três repetem o contorno, a 0,08 casa um do outro e aos pedaços.
 *
 * Cada coisa é uma peça só do motor, com a pintura feita pela conta do sólido visto de cima (o barril é um tonel inclinado,
 * o caixote uma caixa tombada): assim o aro vira arco, a tampa vira elipse e a luz cai no plano certo em qualquer giro.
 *
 * As outras versões (o caixote, o fardo, o caixote de quina, a afundada e o grupo de três) estão em
 * `versoes/cargaBoiandoVersoes.ts`. Materiais: `madeira`, `ferragens` e `pano`.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import type { Forma } from './formas'
import { elipse, uniao } from './formas'
import { ruido, type Cena } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import { degrauDoPlano, madeiraDeMar, pintarNoLugar, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { cobrir, limitar, liso, MAR, porEspuma, voltaDe, type Pincelada } from './apoioDoMarBravo'

// ---------- a coisa e a água ----------

/** Uma coisa que boia, no referencial do lugar dela (px). */
export interface Carga {
  /** A silhueta inteira, a parte afundada também. */
  readonly forma: Forma
  /** Quantos px o ponto está abaixo do nível da água (negativo = fora dela). */
  fundura(x: number, y: number): number
  /** Pinta o ponto como se estivesse seco. */
  pintar(x: number, y: number, s: Float32Array, escala: number): void
}

/** O escuro das frestas e da sombra de dentro: pardo e frio, para a madeira molhada não avermelhar. */
export const ESCURO_DA_CARGA: Rgb = rgb('#4a4039')
export const FERRUGEM_DA_CARGA: Rgb = rgb('#7a5240')

/** A madeira da carga: perde pouco da cor, porque caiu na água há pouco. */
export const madeiraDaCarga = (c: ContextoDoMovel): TonsDaMadeira => madeiraDeMar(c.m.madeira, 0.22)

/** O vulto que a coisa deixa na água em volta: não é sombra de chão, é o corpo dela lá embaixo. */
const VULTO = { alfa: 0.4, macio: 3.4, x: 1.5, y: 1.9 } as const
/** Os fios que repetem o contorno: a que distância (px; 4,5 = 0,08 casa), a meia grossura e a força. */
const FIOS = [[2.6, 0.5, 0.72], [7.1, 0.45, 0.5], [11.6, 0.4, 0.32]] as const
/** A que fundura (px) a água já engole quase tudo. */
const ENGOLE = 9
/** O fio claro na linha da água: a meia grossura (px) e a força. */
const LINHA = { meia: 0.55, forca: 0.84 } as const

export interface JeitoDeBoiar {
  readonly sem: number
  /** Quantos fios em volta (0 a 3). */
  readonly fios: number
}

/** Põe a coisa na água: o vulto, os fios, a coisa cortada pelo nível e o fio claro da linha. */
export function porCarga(c: ContextoDoMovel, cena: Cena, carga: Carga, lugar: Lugar, k: number, { sem, fios }: JeitoDeBoiar): void {
  const forma = levada(carga.forma, lugar)
  cena.partes.push(c.peca(forma, liso(MAR.vulto), { bisel: 0, contorno: 0, suave: VULTO.macio * k, alfa: VULTO.alfa, dx: VULTO.x * k, dy: VULTO.y * k, semente: sem }))
  const pinceladas: Pincelada[] = []
  FIOS.slice(0, fios).forEach(([longe, meia, forca], i) => {
    const volta = voltaDe(forma, lugar.x, lugar.y, longe * k, 3 + i * 3)
    const quantos = 4 - (i % 2)
    for (let j = 0; j < quantos; j += 1) {
      const de = (j + 0.6 * hash(j + i * 9, sem, 3701)) / quantos + i * 0.09
      pinceladas.push({ pontos: volta(de, de + (0.42 + 0.4 * hash(j + i * 9, sem, 3702)) / quantos), meia: meia * Math.pow(k, 0.6), forca, nasce: 0.4, morre: 0.4, sem: sem + i * 11 + j })
    }
  })
  porEspuma(c, cena, pinceladas, [-c.hw - 9, -c.hh - 9, c.hw + 9, c.hh + 9], sem + 1)
  const passo = 0.4
  cena.partes.push(
    c.peca(forma, liso(ESCURO_DA_CARGA), {
      bisel: 0,
      contorno: 0,
      semente: sem + 2,
      textura: pintarNoLugar(lugar, (x, y, s, escala) => {
        carga.pintar(x, y, s, escala)
        const f = carga.fundura(x, y) + ruido((x * 0.16) / k + sem, (y * 0.16) / k) * 1.8 * k
        // A distância até a linha, em px da vista: o nível corta um plano em pé e um deitado com a mesma grossura.
        const inclina = Math.hypot(carga.fundura(x + passo, y) - carga.fundura(x - passo, y), carga.fundura(x, y + passo) - carga.fundura(x, y - passo)) / (2 * passo)
        const ate = f / Math.max(0.22, inclina)
        s[3] -= 0.17 * passoSuave(-5 * k, -0.4 * k, ate)
        const dentro = limitar(0.5 + ate * escala, 0, 1)
        if (dentro > 0) {
          const fundo = passoSuave(0, ENGOLE * k, f)
          const tinge = dentro * (0.5 + 0.42 * fundo)
          s[0] += (MAR.turva[0] - s[0]) * tinge
          s[1] += (MAR.turva[1] - s[1]) * tinge
          s[2] += (MAR.turva[2] - s[2]) * tinge
          s[3] *= 1 - dentro * 0.7
          s[5] *= 1 - dentro * (0.14 + 0.72 * fundo)
        }
        const falha = passoSuave(-0.2, 0.16, ruido((x * 0.2) / k + sem * 3, (y * 0.2) / k))
        const meia = Math.max(LINHA.meia * k * escala, 0.5)
        cobrir(s, MAR.espuma, LINHA.forca * falha * limitar(meia - Math.abs(ate - 0.2 * k) * escala + 0.5, 0, 1))
      }),
    }),
  )
}

// ---------- o barril ----------

/** O barril deitado (px): o meio comprimento, o raio da barriga e o das pontas; o seno e o cosseno de quanto ele empina. */
const BARRIL = { meio: 19.5, barriga: 13.4, ponta: 10.6, seno: 0.44, cosseno: 0.898, aduelas: 8, nivel: 5 } as const
/** Onde ficam os aros, em fração do meio comprimento, e a meia largura deles (px). */
const AROS = [-0.92, -0.38, 0.38, 0.92] as const
const MEIO_ARO = 1.25
/** A beira das aduelas em volta da tampa, e até onde vai o rebaixo dela (px no plano da tampa). */
const BEIRA_DA_TAMPA = 1.9
const REBAIXO_DA_TAMPA = 3.4

/** O barril empinado: a ponta de -x para cima, com a tampa à mostra; a de +x debaixo da água. */
export function barrilNaAgua(c: ContextoDoMovel, lugar: Lugar, k: number, sem: number): Carga {
  const { escada } = madeiraDaCarga(c)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const [L, B, E] = [BARRIL.meio * k, BARRIL.barriga * k, BARRIL.ponta * k]
  const { seno, cosseno } = BARRIL
  const raio = (a: number): number => {
    const q = limitar(a / L, -1, 1)
    return B - (B - E) * q * q
  }
  const corpo: Forma = { b: [-L, -B, L, B], d: (x, y) => Math.max(Math.abs(y) - raio(x), Math.abs(x) - L) }
  const forma = uniao(uniao(corpo, elipse(-L, 0, seno * E, E)), elipse(L, 0, seno * E, E))
  /** Na tampa: o quanto o ponto está acima do meio dela (px); fora da tampa, nada. */
  const naTampa = (x: number, y: number): number | null => {
    const w = (x + L) / seno
    return w * w + y * y <= E * E ? w : null
  }
  /** O ponto do corpo: onde ele está ao longo do barril e na volta dele. */
  const noCorpo = (x: number, y: number): { a: number; q: number; cos: number; r: number } => {
    let r = raio(x)
    let cos = Math.sqrt(1 - Math.min(0.98, (y / r) ** 2))
    const a = x - seno * r * cos
    r = raio(a)
    const q = limitar(y / r, -0.99, 0.99)
    cos = Math.sqrt(1 - q * q)
    return { a, q, cos, r }
  }
  const ferro = c.m.ferragens.rgb
  const tomDoFerro = (v: number): Rgb => [ferro[0] * v, ferro[1] * v, ferro[2] * v]
  return {
    forma,
    fundura(x, y) {
      const w = naTampa(x, y)
      if (w !== null) return BARRIL.nivel * k - L * seno - w * cosseno
      const { a, cos, r } = noCorpo(x, y)
      return BARRIL.nivel * k + a * seno - r * cos * cosseno
    },
    pintar(x, y, s, escala) {
      const px = 1 / escala
      const w = naTampa(x, y)
      if (w !== null) {
        // A tampa: o topo claro das aduelas em volta e, um degrau abaixo, três tábuas com a sombra da beira.
        const plano = degrauDoPlano(luz, cosseno / seno, 0) * 0.42
        const daBeira = E - Math.sqrt(w * w + y * y)
        const tabua = y / (6.4 * k) + 0.5
        const daFresta = Math.abs(tabua - Math.round(tabua)) * 6.4 * k
        let t = 3.5 + plano + (hash(Math.floor(tabua), sem, 3711) - 0.5) * 0.7 + 0.5 * veio(w, y, sem) - 1.4 * passoSuave(0.8 * k + px * 0.5, 0.2 * k, daFresta)
        if (daBeira < BEIRA_DA_TAMPA * k) t = 4.5 + plano
        else t -= 1.5 * passoSuave(REBAIXO_DA_TAMPA * k, BEIRA_DA_TAMPA * k, daBeira)
        porTom(s, escada, t)
        return
      }
      const { a, q, cos, r } = noCorpo(x, y)
      const plano = degrauDoPlano(luz, -seno * 0.7, (-q / Math.max(0.34, cos)) * 0.92) * 0.72
      const emVolta = (Math.asin(q) / Math.PI + 0.5) * BARRIL.aduelas + 0.35
      const j = Math.floor(emVolta)
      const daFresta = Math.min(emVolta - j, j + 1 - emVolta) * ((Math.PI * r) / BARRIL.aduelas) * cos
      let t = 3.2 + plano + (hash(j, sem, 3712) - 0.5) + 0.75 * veio(a, j * 9 + (emVolta - j) * 5, sem + j)
      t -= 1.35 * passoSuave(0.75 * k + px * 0.4, 0.15 * k, daFresta)
      // A quina da ponta que subiu pega a luz.
      t += 0.9 * passoSuave(2 * k, 0.6 * k, a + L)
      porTom(s, escada, t)
      for (const lugarDoAro of AROS) {
        const d = Math.abs(a - lugarDoAro * L)
        // A sombra curta do aro na aduela.
        s[3] -= 0.16 * passoSuave((MEIO_ARO + 1.6) * k, MEIO_ARO * k, d) * (a > lugarDoAro * L ? 1 : 0.35)
        const cobre = limitar(0.5 + (MEIO_ARO * k - d) * escala, 0, 1)
        if (cobre <= 0) continue
        const cor = misturar(tomDoFerro(1.16 + plano * 0.17), FERRUGEM_DA_CARGA, 0.45 * passoSuave(0.05, 0.3, ruido((y * 0.22) / k + sem, lugarDoAro * 5)))
        s[0] += (cor[0] - s[0]) * cobre
        s[1] += (cor[1] - s[1]) * cobre
        s[2] += (cor[2] - s[2]) * cobre
      }
      // O brilho curto da madeira molhada, no alto do bojo.
      const doBrilho = Math.abs(q - (luz[1] < 0 ? -0.34 : 0.34))
      cobrir(s, MAR.fio, 0.55 * passoSuave(0.08, 0.03, doBrilho) * passoSuave(0.02, 0.16, ruido((a * 0.13) / k + sem * 5, 3.3)))
    },
  }
}

/** O barril boiando. */
export const montarCargaBoiando: MontarMovel = (c, cena) => {
  const k = tamanhoDaCarga(c)
  const lugar = noQuadroDaCarga(c, 0.4, 0, 0.3)
  porCarga(c, cena, barrilNaAgua(c, lugar, k, 5), lugar, k, { sem: 5, fios: 3 })
  cena.corDoPiso = ESCURO_DA_CARGA
}

/** Quantas vezes a pegada é maior que a do desenho (1 x 0,7 casa): a carga cresce, mas não estica. */
export function tamanhoDaCarga(c: ContextoDoMovel): number {
  return Math.min(Math.max(c.w, c.h) / 56, Math.min(c.w, c.h) / 39.2)
}

/** Um lugar no desenho de 56 x 39 px; na pegada em pé o desenho inteiro vira um quarto de volta. */
export function noQuadroDaCarga(c: ContextoDoMovel, x: number, y: number, ang: number): Lugar {
  const k = tamanhoDaCarga(c)
  return c.h > c.w ? { x: -y * k, y: x * k, ang: ang + QUARTO } : { x: x * k, y: y * k, ang }
}
