/**
 * As VERSÕES da tenda (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; temas
 * Deserto e Neve): a 1ª, a de hoje, é o desenho de `MONTADORES` (`../tenda.ts`). Aqui ficam a BEDUÍNA e a COM NEVE,
 * a MESMA tenda (as águas, os mastros, as cordas, as estacas, a porta e a esteira de hoje), com outra lona por cima.
 *
 * - BEDUÍNA: a lona vira o pano de pelo de cabra, castanho quase preto, tecido em tiras compridas ao longo da cumeeira
 *   (uma tira um nada mais clara que a outra) e com duas listras finas na cor do lugar `lona` em cada água: o linho de
 *   partida dá a listra crua; o vinho, a vermelha. É a exceção pedida no plano à regra de não listrar: poucas, finas e
 *   de contraste contido. O remendo vira um pedaço de pelo mais pardo.
 * - COM NEVE: uma capa de neve em cada água, cheia junto da cumeeira e acabando numa beira ondulada perto do chão,
 *   onde ela escorregou e o pano aparece; a fita da cumeeira some debaixo dela, o remendo também; ao pé das duas
 *   beiras, a neve que o vento juntou.
 *
 * Como a troca acontece: o desenho de hoje é chamado com uma fábrica de peças que troca o material da lona (beduína)
 * ou guarda cada peça (com neve); a semente diz o que a peça é (as de `../tenda.ts`: 599 e 601 as águas, 610 a fita
 * da cumeeira, 640 o remendo, nas duas vistas). A capa de neve é a MESMA forma da água, com o mesmo deslocamento:
 * sobe e some junto com ela (o truque das duas vistas da tenda: a peça deslocada não pinta). Lugares de material: os
 * de hoje, `lona` e `madeira`.
 */
import { elipse, elipseGirada, uniao, type Forma } from '../formas'
import { ruido, type CriarPeca, type MaterialDaPeca, type OpcoesDaPeca, type Peca, type Textura } from '../motor'
import { G } from '../contexto'
import { montarTenda } from '../tenda'
import { quartosDoGiro } from '../pipaDeitada'
import { NEVE, texDaNeveDeitada } from '../bonecoDeNeve'
import type { VersoesDesenhadas } from '.'

/** As sementes das peças do desenho de hoje (`../tenda.ts`). */
const AGUAS = new Set([599, 601])
const FITA_DA_CUMEEIRA = 610
const REMENDO = 640

/** As medidas do desenho de hoje (`medir` de `../tenda.ts`), em px do protótipo por casa de `k`. */
const FOLGA_DOS_LADOS = 17
const FOLGA_DAS_PONTAS = 20
const COMPRIMENTO_MINIMO = 0.45
const ALTURA_DA_CUMEEIRA = 1.1

/** O pelo de cabra das tendas do deserto: castanho quase preto, e o do remendo, mais pardo. */
const PELO_DE_CABRA: MaterialDaPeca = { classe: 'tecido', fio: 'la', rgb: [0x4c, 0x3f, 0x35] }
const PELO_DO_REMENDO: MaterialDaPeca = { classe: 'tecido', fio: 'la', rgb: [0x66, 0x55, 0x45] }
/** As tiras do pano em cada água (da cumeeira à beira) e a meia largura da listra na emenda (fração da tira). */
const TIRAS = 3.2
const MEIA_LISTRA = 0.15
/** O quanto a listra puxa para a cor da lona (o resto fica do pelo, para não acender). */
const FORCA_DA_LISTRA = 0.62

interface Medidas {
  /** A meia largura da lona no chão (a beira) e a altura da cumeeira. */
  readonly E: number
  readonly H: number
  /** O meio comprimento da lona. */
  readonly L: number
}

function medir(c: { readonly hw: number; readonly hh: number }): Medidas {
  const k = c.hw / G
  return {
    E: c.hw - FOLGA_DOS_LADOS * k,
    H: ALTURA_DA_CUMEEIRA * G * k,
    L: Math.max(c.hh - FOLGA_DAS_PONTAS * k, c.hh * COMPRIMENTO_MINIMO),
  }
}

/** O ponto girado `q` quartos de volta no sentido da tela (o `girarPonto` de `../tenda.ts`). */
function girarPonto(x: number, y: number, q: number): readonly [number, number] {
  return q === 1 ? [-y, x] : q === 2 ? [-x, -y] : q === 3 ? [y, -x] : [x, y]
}

/**
 * Onde o ponto está na água, de 0 (a cumeeira) a 1 (a beira). Girada, a peça chega desgirada e o ponto volta à tela;
 * de lado (`q` ímpar) a água de frente desce da cumeeira (y = -H na tela) à beira (y = E).
 */
function naAgua(m: Medidas, q: number, x: number, y: number): number {
  const [sx, sy] = q === 0 ? [x, y] : girarPonto(x, y, q)
  return q % 2 === 1 ? (sy + m.H) / (m.E + m.H) : Math.abs(sx) / m.E
}

function passo(a: number, b: number, t: number): number {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

/** As tiras de pelo ao longo da cumeeira e as duas listras finas na cor da lona, por cima da lona de hoje. */
function texDasTiras(textura: Textura | undefined, m: Medidas, q: number, cor: readonly [number, number, number]): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (textura !== undefined) textura(u, v, x, y, p, s, escala)
    if (s[5] <= 0) return
    const tira = naAgua(m, q, x, y) * TIRAS
    const i = Math.floor(tira)
    s[3] += i % 2 === 0 ? 0.028 : -0.022
    const f = tira - i
    const ateAEmenda = Math.min(f, 1 - f)
    if (ateAEmenda >= MEIA_LISTRA || tira < 0.5 || tira > TIRAS - 0.4) return
    const peso = FORCA_DA_LISTRA * passo(MEIA_LISTRA, MEIA_LISTRA * 0.55, ateAEmenda)
    s[0] += (cor[0] - s[0]) * peso
    s[1] += (cor[1] - s[1]) * peso
    s[2] += (cor[2] - s[2]) * peso
  }
}

/**
 * A capa de neve de uma água: cheia junto da cumeeira e acabando numa beira ondulada perto da beira da lona, onde ela
 * escorregou. Deslocada, não pinta (como a água de baixo, na vista em que ela some).
 */
function texDaCapa(m: Medidas, q: number, cheia: boolean): Textura {
  const neve = texDaNeveDeitada(q)
  return (u, v, x, y, p, s, escala) => {
    if (q === 0 && p.dy !== 0) {
      s[5] = 0
      return
    }
    neve(u, v, x, y, p, s, escala)
    if (cheia) return
    const [sx, sy] = q === 0 ? [x, y] : girarPonto(x, y, q)
    const a = naAgua(m, q, x, y)
    const beira = 0.78 + ruido(sx * 0.09 + 5, sy * 0.09) * 0.3 + ruido(sx * 0.03 + 11, sy * 0.03 + 3) * 0.2
    s[5] *= 1 - passo(beira - 0.06, beira + 0.06, a)
  }
}

/** A capa de neve por cima da peça `p`: a mesma forma, o mesmo deslocamento e o mesmo veio. */
function capaDe(P: CriarPeca, p: Peca, textura: Textura, semente: number): Peca {
  return P(p.forma, NEVE, { tabua: 0, bisel: 1.2, contorno: 0, dx: p.dx, dy: p.dy, eixo: p.eixo, textura, semente })
}

/** A neve que o vento juntou ao pé das duas beiras, no chão (coordenadas da tenda sem giro: a 3/4 gira junto). */
function montesDoPe(P: CriarPeca, m: Medidas, q: number, k: number): Peca[] {
  const tex = texDaNeveDeitada(q, 3)
  return [-1, 1].map((lado, i) => {
    const x = lado * (m.E + 2.4 * k)
    const monte: Forma = uniao(
      elipseGirada(x, -m.L * 0.42, 4.2 * k, m.L * 0.5, lado * 0.03),
      uniao(elipse(x - lado * 0.6 * k, m.L * 0.36, 3.6 * k, m.L * 0.44), elipse(x + lado * 0.8 * k, -m.L * 0.05, 5 * k, m.L * 0.2)),
    )
    return P(monte, NEVE, { tabua: 0, bisel: 2.2 * k, contorno: 0.1, textura: tex, semente: 8930 + i })
  })
}

export const versoesDoTenda: VersoesDesenhadas = {
  beduina: (c, cena) => {
    const q = quartosDoGiro(c.giro)
    const m = medir(c)
    const lona = c.m.lona
    const trocar: CriarPeca = (forma, mat, o) => {
      const semente = o?.semente ?? -1
      if (semente === REMENDO) return c.peca(forma, PELO_DO_REMENDO, o)
      if (mat !== lona) return c.peca(forma, mat, o)
      if (!AGUAS.has(semente)) return c.peca(forma, PELO_DE_CABRA, o)
      const tom = o?.tom ?? 1
      const cor: readonly [number, number, number] = [lona.rgb[0] * tom, lona.rgb[1] * tom, lona.rgb[2] * tom]
      const opcoes: OpcoesDaPeca = { ...o, textura: texDasTiras(o?.textura, m, q, cor) }
      return c.peca(forma, PELO_DE_CABRA, opcoes)
    }
    montarTenda({ ...c, peca: trocar }, cena)
  },

  comNeve: (c, cena) => {
    const q = quartosDoGiro(c.giro)
    const m = medir(c)
    const sementes = new Map<Peca, number>()
    const guardar: CriarPeca = (forma, mat, o) => {
      const p = c.peca(forma, mat, o)
      sementes.set(p, o?.semente ?? -1)
      return p
    }
    montarTenda({ ...c, peca: guardar }, cena)

    const novas: Peca[] = montesDoPe(c.peca, m, q, c.hw / G)
    let capas = 0
    for (const p of cena.partes) {
      const semente = sementes.get(p) ?? -1
      if (semente === REMENDO) continue
      novas.push(p)
      if (AGUAS.has(semente) || semente === FITA_DA_CUMEEIRA) {
        novas.push(capaDe(c.peca, p, texDaCapa(m, q, semente === FITA_DA_CUMEEIRA), 8900 + capas))
        capas += 1
      }
    }
    cena.partes.length = 0
    cena.partes.push(...novas)
  },
}
