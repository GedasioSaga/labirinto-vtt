/**
 * DEGRAUS DE EMBARQUE de cima (22/12/2026, item 16 do goal; Porto e navio, variante dos degraus para o canal): a escadinha
 * de madeira que sai da beira do cais e desce para a água. Marca o lugar onde o barco encosta, e é chão: a ficha pisa nela.
 *
 * COMO LÊ A 25%: um leque de tábuas que escurece de cima para baixo e acaba na água, com duas rodelas claras de corda nos
 * cantos do alto.
 *
 * QUEM DESCE É A COR: cada tábua é um tom mais escura e mais fria que a de cima, faz sombra na seguinte, e a última já está
 * debaixo da água, meio sumida. Todas no mesmo tom, a peça lia como um estrado deitado. A água não é pintada: a do mapa
 * aparece nos vãos e por cima da última tábua, seja ela mar, rio ou canal.
 *
 * O alto é o lado de cima da pegada, que encosta no cais. Esticada para baixo, ela ganha degraus; para os lados, alarga.
 *
 * As versões (`versoes/degrausDeEmbarqueVersoes.ts`) usam as mesmas tábuas e os mesmos postes.
 */
import { hash, passoSuave, rgb } from '../../ruido'
import { cadeia, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import { type ContextoDoMovel, type MontarMovel } from './contexto'
import { curvaPor, ESCURO_DO_MAR, limitar, LIMO, liso, porCorda, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { tingir } from './apoioDosLivrosEPapeis'
import { madeiraDeBarco, porRoloDeCorda, porTopoDeTora } from './apoioDoBarcoAVela'

// ---------- a descida ----------

const AGUA = rgb('#40707e')
const ESPUMA = rgb('#cfe6ea')
/** Px de pegada que cada degrau pede, e o vão entre dois. */
const PASSO_DO_DEGRAU = 9.6
const VAO = 2.3
/** O degrau de tom da primeira tábua e o que se perde até o fundo: é a descida que se lê de longe. */
const TOM_DE_CIMA = 4.5
const TOM_QUE_SE_PERDE = 4
/** Quanto a madeira de baixo já pega da cor da água, antes de entrar nela. */
const FRIO_LA_EMBAIXO = 0.24
/** Quanto a água cobre a última tábua: a cor dela e o que some. */
const COR_NA_AGUA = 0.66
const SOME_NA_AGUA = 0.62

export interface Descida {
  readonly hw: number
  readonly hh: number
  readonly degraus: number
  readonly passo: number
  /** A meia largura da escada em y. */
  meia(y: number): number
  /** De 0 (o alto) a 1 (o fundo). */
  fundura(y: number): number
  readonly tons: TonsDaMadeira
  readonly sem: number
}

/** `afina` = quanto da largura sobra lá embaixo; `folga` = os px que ela deixa de cada lado no alto. */
export function novaDescida(c: ContextoDoMovel, { afina, folga, sem, tons = madeiraDeBarco(c.m.madeira) }: { readonly afina: number; readonly folga: number; readonly sem: number; readonly tons?: TonsDaMadeira }): Descida {
  const { hw, hh } = c
  const degraus = limitar(Math.round((2 * hh - 2) / PASSO_DO_DEGRAU), 3, 14)
  const doAlto = hw - folga
  const fundura = (y: number): number => limitar((y + hh) / (2 * hh), 0, 1)
  return { hw, hh, degraus, passo: (2 * hh - 2) / degraus, meia: (y) => doAlto * (1 - (1 - afina) * fundura(y)), fundura, tons, sem }
}

/** Escurece, esfria e afunda a madeira que desce: `t` = a fundura do ponto, `naAgua` = quanto dele está coberto. */
function pintarFundura(s: Float32Array, d: Descida, t: number, tom: number, naAgua: number): void {
  porTom(s, d.tons.escada, TOM_DE_CIMA - TOM_QUE_SE_PERDE * t + tom)
  tingir(s, AGUA, FRIO_LA_EMBAIXO * passoSuave(0.25, 0.8, t) + (COR_NA_AGUA - FRIO_LA_EMBAIXO) * naAgua)
  s[5] = 1 - SOME_NA_AGUA * naAgua
}

/** Quanto a água cobre em y: nada até o penúltimo degrau, tudo na beira de baixo. */
const cobertura = (d: Descida, y: number): number => passoSuave(d.hh - d.passo * 1.12, d.hh - 1.5, y)

/** Os dois banzos, que convergem para a água por baixo das tábuas. */
export function porBanzos(c: ContextoDoMovel, cena: Cena, d: Descida): void {
  const { hh, meia, sem } = d
  for (const lado of [-1, 1]) {
    const eixo = (y: number): number => lado * (meia(y) - 4)
    const [de, ate] = [-hh + 1.5, hh - 0.6]
    const forma = poligono([[eixo(de) - 1.9, de], [eixo(de) + 1.9, de], [eixo(ate) + 1.7, ate], [eixo(ate) - 1.7, ate]])
    cena.partes.push(
      c.peca(forma, liso(d.tons.escada[2]), {
        bisel: 0.8,
        contorno: 0.2,
        semente: sem + lado,
        textura: (_u, _v, x, y, _p, s) => pintarFundura(s, d, d.fundura(y), -0.85 + 0.7 * veio(y, x, sem + lado), cobertura(d, y)),
      }),
    )
  }
}

/** Uma tábua de degrau: `i` = qual, de cima para baixo. `corta` = de onde até onde sobrou madeira (frações de -1 a 1). */
export function porDegrau(c: ContextoDoMovel, cena: Cena, d: Descida, i: number, limo = 0, corta: Ponto = [-1, 1]): void {
  const { hh, passo, meia, sem } = d
  const y0 = -hh + 1 + i * passo + (i === 0 ? 0 : 0.5 * (hash(i, sem, 2471) - 0.5))
  const y1 = y0 + passo - VAO
  // Cada tábua foi pregada à mão: uma ponta passa mais que a outra, e o prumo cede um nada.
  const [de, ate] = [0, 1].map((q) => 1.5 * (hash(i * 2 + q, sem, 2472) - 0.5))
  const cai = 0.9 * (hash(i, sem, 2473) - 0.5)
  const [wa, wb] = [meia(y0), meia(y1)]
  const quebra = (q: number): Ponto[] => (Math.abs(q) === 1 ? [] : [0.18, 0.42, 0.6, 0.84].map((t, k): Ponto => [q * wa - Math.sign(q) * (k % 2 === 0 ? 0 : 4.5), y0 + (y1 - y0) * t]))
  const contorno: Ponto[] = [[corta[0] * wa + (corta[0] === -1 ? de : 0), y0 - cai], [corta[1] * wa + (corta[1] === 1 ? ate : 0), y0 + cai], ...quebra(corta[1]), [corta[1] * wb + (corta[1] === 1 ? ate : 0), y1 + cai], [corta[0] * wb + (corta[0] === -1 ? de : 0), y1 - cai], ...quebra(corta[0]).reverse()]
  const t = d.fundura((y0 + y1) / 2 - passo * 0.5) * 1.08
  const doTom = 0.5 * (hash(i, sem, 2474) - 0.5)
  const pregos = [-1, 1].flatMap((lado) => [0.28, 0.72].map((q): Ponto => [lado * (meia(y0) - 4.2), y0 + (y1 - y0) * q]))
  cena.partes.push(
    c.peca(poligono(contorno), liso(d.tons.escada[3]), {
      bisel: 1.15,
      contorno: 0.2,
      semente: sem + 5 + i,
      projeta: { dist: 5.2, forca: 0.46, suave: 1.3 },
      textura: (_u, _v, x, y, _p, s) => {
        const naAgua = cobertura(d, y)
        // A beira de baixo, gasta de tanto pé, e a junta das duas metades da tábua larga.
        const daBeira = y1 - y
        let tom = doTom + 0.85 * veio(x, y, sem + i * 7) + 0.35 * passoSuave(2.6, 1, daBeira) - 0.55 * passoSuave(1.6, 0.4, y - y0)
        for (const [px, py] of pregos) tom -= 1.5 * passoSuave(1, 0.45, Math.hypot(x - px, y - py))
        for (const q of corta) if (Math.abs(q) !== 1) tom += 1.1 * passoSuave(7, 1, Math.abs(x - q * wa))
        pintarFundura(s, d, t, tom, naAgua)
        if (limo > 0) tingir(s, LIMO, limo * t * passoSuave(-0.16, 0.2, ruido(x * 0.13 + sem, y * 0.2 + i)))
      },
    }),
  )
}

/** O fio de espuma onde a madeira entra na água, em pedaços: inteiro, ele lia como um degrau branco. */
export function porEspuma(c: ContextoDoMovel, cena: Cena, d: Descida): void {
  const y = d.hh - d.passo * 0.98
  const meia = d.meia(y) + 1.4
  let de = -meia + 3 * hash(0, d.sem, 2475)
  for (let i = 0; de < meia - 3; i += 1) {
    const ate = Math.min(meia, de + 5 + 13 * hash(i, d.sem, 2476) ** 1.5)
    const passos = Math.max(3, Math.round((ate - de) / 1.6))
    const onda = Array.from({ length: passos + 1 }, (_, j): Ponto => {
      const x = de + ((ate - de) * j) / passos
      return [x, y + 0.4 + 3.2 * ruido(x * 0.13 + d.sem, i * 3.7)]
    })
    cena.partes.push(c.peca(cadeia(onda, 0.3 + 0.16 * hash(i, d.sem, 2477)), liso(ESPUMA), { bisel: 0, contorno: 0, alfa: 0.4, suave: 0.8 }))
    de = ate + 1.5 + 6 * hash(i, d.sem, 2478)
  }
}

/** A sombra da escada na água, mais escura nos vãos. */
export function porSombraDaDescida(cena: Cena, d: Descida): void {
  const { hh, meia } = d
  const forma: Forma = poligono([[-meia(-hh), -hh + 1], [meia(-hh), -hh + 1], [meia(hh) - 1, hh - d.passo * 0.7], [-meia(hh) + 1, hh - d.passo * 0.7]])
  cena.sombras.push(contato(forma, 0.4), { forma, z: 5, forca: 0.26 })
}

// ---------- os postes ----------

export const RAIO_DO_POSTE = 4.3
/** O rolo tem um terço de casa: 0,35 de fora a fora. */
const RAIO_DO_ROLO = 9.5
const ALTURA_DO_POSTE = 17

export interface Poste {
  readonly x: number
  readonly y: number
  readonly sem: number
  readonly rolo: boolean
}

/** Um poste curto no canto do alto, com a corda do barco enrolada nele. */
export function porPoste(c: ContextoDoMovel, cena: Cena, tons: TonsDaMadeira, { x, y, sem, rolo }: Poste): void {
  if (rolo) {
    porRoloDeCorda(c, cena, { x, y, ang: sem * 1.3, raio: RAIO_DO_ROLO, vao: 0, fio: 3.1, sem, alto: 4, projeta: { dist: 2.4, forca: 0.42, suave: 1 } })
  }
  const topo: Forma = { b: [x - RAIO_DO_POSTE, y - RAIO_DO_POSTE, x + RAIO_DO_POSTE, y + RAIO_DO_POSTE], d: (px, py) => Math.hypot(px - x, py - y) - RAIO_DO_POSTE }
  cena.sombras.push(contato(topo, 0.3), { forma: topo, z: ALTURA_DO_POSTE })
  porTopoDeTora(c, cena, tons, [x, y], RAIO_DO_POSTE, sem, { dist: rolo ? 3 : 5, forca: 0.44, suave: 1.1 })
}

/** Onde os postes ficam: nos cantos do alto, com o rolo inteiro dentro da pegada. */
export const lugarDoPoste = (d: Descida, lado: number): Ponto => [lado * (d.hw - RAIO_DO_ROLO * 1.06), -d.hh + RAIO_DO_ROLO * 1.06]

// ---------- a peça de partida ----------

/** A escada tem 0,8 casa no alto e 0,55 na água. */
export const AFINA = 0.7
const FOLGA = 2.8

export const montarDegrausDeEmbarque: MontarMovel = (c, cena) => {
  const d = novaDescida(c, { afina: AFINA, folga: FOLGA, sem: 5 })
  cena.corDoPiso = ESCURO_DO_MAR
  porSombraDaDescida(cena, d)
  porBanzos(c, cena, d)
  for (let i = d.degraus - 1; i >= 0; i -= 1) porDegrau(c, cena, d, i)
  porEspuma(c, cena, d)
  for (const lado of [-1, 1]) {
    const [x, y] = lugarDoPoste(d, lado)
    porPoste(c, cena, d.tons, { x, y, sem: 31 + lado * 6, rolo: true })
  }
  // A ponta de um dos cabos ficou solta no degrau, pronta para o barco.
  const [x, y] = lugarDoPoste(d, 1)
  porCorda(c, cena, curvaPor([[x - 5, y + 7.4], [x - 8, y + 12], [x - 3, y + 17], [x - 8, y + 21], [x - 5.5, y + 25]], 5), 1.35, { sem: 47, projeta: { dist: 1.6, forca: 0.4, suave: 0.8 } })
}
