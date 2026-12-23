/**
 * CAVEIRA GIGANTE vista de cima e um pouco de frente (22/12/2026, família "Crânios e ossos gigantes" do item 16 do goal): a
 * caveira do tamanho de uma sala, caída no fundo da masmorra ou talhada na parede do templo. É cenário e, na versão de
 * pedra, é porta.
 *
 * Como lê a 25% de zoom: a calota clara e larga, e embaixo dela dois buracos pretos e uma fila de dentes em arco. Os três
 * escuros (as órbitas e o nariz) num corpo claro bastam; o resto é o que faz dela uma coisa ENORME: a racha que atravessa a
 * calota, o pedaço que caiu para dentro, a linha das têmporas, a raiz de cada dente no osso.
 *
 * A caveira miúda do catálogo (`caveiraSolta`, `cranio`) é de meia casa e tem quatro formas. Esticada para três casas ela
 * virava ícone. Esta é um relevo inteiro (`apoioDosOssosGigantes.ts`): a arcada faz sombra na órbita, a maçã faz sombra na
 * maxila, e a calota é larga de tampo e a pique na beira, para não ler como bola.
 *
 * Quem desenha as outras versões é `versoes/cranioGiganteVersoes.ts`; as medidas aqui são da caveira de frente, com a origem
 * no meio dela.
 */
import type { Rgb } from '../../ruido'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import type { Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { liso, luzNaCoisa, noTamanho, type Risco } from './apoioDosLivrosEPapeis'
import { porPedrisco, tonsDaRuina } from './apoioDaRuinaDePedra'
import {
  alisar,
  boca,
  calombo,
  calomboGirado,
  cavar,
  crista,
  emendar,
  escadaDoDente,
  escadaDoOsso,
  esculpir,
  MANCHA_DO_OSSO,
  PISO_DO_OSSO_GRANDE,
  porDente,
  porEscultura,
  pousar,
  rachaFunda,
  VAO,
  type Escada,
  type Pintura,
  type Pousado,
  type Pouso,
  type Vao,
} from './apoioDosOssosGigantes'

/** A pegada em que ela é desenhada (px): 3 x 3,4 casas. */
const PEGADA_DA_CAVEIRA: Ponto = [168, 190]

// ---------- o relevo ----------

/** O aro da órbita: a arcada que desce para o nariz (é ela que dá a cara de poucos amigos), o lado de fora e a beira de baixo. */
const ARO = crista(alisar([[9, 10, 7, 28.5], [22, 2, 8.5, 30.5], [41, -6, 8.5, 28], [54, -1, 7.5, 22], [56, 14, 6.5, 20], [57, 29, 8, 22.5], [45, 40, 7.5, 24], [29, 41, 6.5, 24], [17, 35, 6.5, 25], [12, 22, 6.5, 26.5]], 2))
/** O osso do nariz, do meio da testa até a ponta do coração. */
const PONTE = crista([[0, 2, 8.5, 29], [0, 16, 7, 31], [0, 30, 6, 31.5]])
const MACA = calomboGirado(55, 36, 20, 11, 24, -0.26, 0.5)
/** A linha da têmpora: a quina que separa o tampo da calota do lado que cai. */
const TEMPORA = crista(alisar([[56, -7, 4, 17.8], [63, -23, 4, 17.6], [62, -44, 4, 17.2], [50, -62, 4, 17.4], [32, -73, 3.6, 18], [16, -79, 3, 17.2]], 2))
/** Até onde os dentes vão para cada lado (px). */
const MEIA_ARCADA = 40

/** A caveira sem a mandíbula: a altura em cada ponto. As duas metades são a mesma; quem tira a régua são as rachas e a mancha. */
function relevoDaCaveira(x: number, y: number): number {
  const ax = x < 0 ? -x : x
  let z = emendar(calombo(ax, y + 30, 78, 62, 30, 0.82), calombo(ax, y + 14, 58, 40, 30.5, 0.75), 5)
  // As duas bossas da testa.
  const bossa = ((ax - 26) / 14) ** 2 + ((y + 33) / 12) ** 2
  if (bossa < 1) z += 2.1 * (1 - bossa) * (1 - bossa)
  z = emendar(z, TEMPORA(ax, y), 1.6)
  if (y < -24) return z
  z = emendar(z, calombo(ax, y - 56, 43, 21, 24, 0.7), 5)
  z = emendar(z, MACA(ax, y), 4)
  z = emendar(z, ARO(ax, y), 3.5)
  z = emendar(z, PONTE(ax, y), 3)
  // A raiz de cada dente levanta o osso da maxila.
  if (y > 54 && ax < MEIA_ARCADA) z += 1.1 * Math.cos((ax - 5.2) * 0.67) * Math.min(1, (y - 54) / 8)
  return z
}

/** O nariz: o coração de cabeça para baixo. */
const NARIZ: Forma = {
  b: [-14, 27, 14, 60],
  d(x, y) {
    const ax = x < 0 ? -x : x
    const lobo = (Math.hypot((ax - 5.8) / 7, (y - 50) / 8.4) - 1) * 7
    const cunha = Math.max((ax * 22 - (y - 29) * 10.6) / 24.4, y - 51)
    return Math.min(lobo, cunha)
  },
}
const ORBITA_D = boca(34, 19, 20.5, 16, -0.1, 0.62)
const ORBITA_E = boca(-34, 19, 20.5, 16, 0.1, 0.62)

/** As órbitas e o nariz, com a cor de dentro. */
export function vaosDaCaveira(cor: Rgb = VAO): Vao[] {
  return [
    { forma: ORBITA_D, parede: 7, fundo: 24, cor },
    { forma: ORBITA_E, parede: 7, fundo: 24, cor },
    { forma: NARIZ, parede: 4.6, fundo: 19, cor },
  ]
}

// ---------- os dentes ----------

/** Meia arcada, do meio para o lado: o lugar, a largura e o comprimento de cada dente (px). */
const DENTES: readonly (readonly [x: number, larga: number, alta: number])[] = [[5.2, 10.6, 20.6], [15, 9.8, 19.2], [24, 9.2, 20], [31.8, 8, 16.4], [38, 6.6, 12.6]]

/** Os dentes de cima, atrás da beira da maxila. `faltam`: os que caíram (-5 a -1 e 1 a 5, do meio para o lado). */
function porDentesDeCima(c: ContextoDoMovel, cena: Cena, posto: Pousado, luz: Ponto, escada: Escada, sem: number, faltam: readonly number[]): void {
  for (const lado of [-1, 1]) {
    // Do fundo para a frente: os do meio ficam por cima.
    for (let i = DENTES.length - 1; i >= 0; i -= 1) {
      if (faltam.includes(lado * (i + 1))) continue
      const [dx, larga, alta] = DENTES[i]
      const t = dx / MEIA_ARCADA
      const [x, y] = posto.ponto([lado * dx, 69 - 11 * t * t])
      const rumo = posto.rumo(Math.PI / 2 - lado * t * 0.42)
      porDente(c, cena, { x, y, rumo, larga: larga * posto.k, alta: alta * posto.k }, escada, luz, sem + i * 2 + (lado > 0 ? 1 : 0))
    }
  }
}

// ---------- a caveira ----------

export interface Caveira {
  readonly pouso: Pouso
  readonly escada: Escada
  readonly dentes: Escada
  readonly sem: number
  readonly planos?: number
  readonly mancha?: Pintura['mancha']
  /** O pedaço da calota que caiu para dentro (px da caveira). */
  readonly buraco?: readonly Ponto[]
  /** As rachas: a meia largura e o caminho (px da caveira). */
  readonly rachas?: readonly (readonly [meia: number, pontos: readonly Ponto[]])[]
  /** Os vãos, quando não são os de sempre. */
  readonly vaos?: readonly Vao[]
  readonly faltam?: readonly number[]
  /** A altura da sombra no chão (px). */
  readonly alta?: number
  /** O corte da parede em que ela se encosta (px da cena). */
  readonly corte?: Forma
  /** O que mais se risca por cima (px da cena): a fuligem. */
  readonly riscos?: readonly Risco[]
  /** Sem o escuro embaixo dos dentes: a boca é de quem chama. */
  readonly semBoca?: true
}

/** Põe a caveira na cena e devolve o pouso dela, para quem desenha o que vem por cima. */
export function porCaveira(c: ContextoDoMovel, cena: Cena, q: Caveira): Pousado {
  const luz = luzNaCoisa(c.giro, 0)
  const posto = pousar(q.pouso)
  const vaos = [...(q.vaos ?? vaosDaCaveira()), ...(q.buraco === undefined ? [] : [{ forma: poligono(q.buraco), parede: 3.4, fundo: 13 }])]
  const relevo = posto.relevo((x, y) => cavar(relevoDaCaveira(x, y), x, y, vaos))
  const e = esculpir(relevo, posto.caixa([-81, -94, 81, 79]), luz, { corte: q.corte })
  if (q.semBoca !== true) {
    // Embaixo dos dentes o chão some na sombra: a caveira pousa, não flutua.
    const [x, y] = posto.ponto([0, 78])
    cena.partes.push(c.peca(elipse(x, y, 37 * q.pouso.kx, 13 * q.pouso.ky), liso(VAO), { tabua: 0, bisel: 0, contorno: 0, suave: 7, alfa: 0.62, semente: q.sem }))
  }
  porDentesDeCima(c, cena, posto, luz, q.dentes, q.sem + 40, q.faltam ?? [])
  porEscultura(
    c,
    cena,
    e,
    luz,
    {
      escada: q.escada,
      sem: q.sem,
      planos: q.planos,
      mancha: q.mancha,
      vaos: vaos.map((v) => ({ ...v, forma: posto.forma(v.forma), parede: v.parede * posto.k })),
      riscos: [...(q.rachas ?? []).map(([meia, pontos]) => rachaFunda(posto.pontos(pontos), luz, q.escada, meia * posto.k)), ...(q.riscos ?? [])],
    },
    q.alta ?? 34,
    { projeta: { dist: 3.2, forca: 0.5, suave: 1.6 } },
  )
  return posto
}

/** O osso velho: a escada dele, a dos dentes e a terra que o manchou. */
export function deOsso(c: ContextoDoMovel, quanto = 0.3): Pick<Caveira, 'escada' | 'dentes' | 'mancha'> {
  return { escada: escadaDoOsso(c.m.osso), dentes: escadaDoDente(c.m.osso), mancha: { cor: MANCHA_DO_OSSO, quanto } }
}

/** As pedras miúdas do chão, em volta do pé. */
export function pedrasDoPe(c: ContextoDoMovel, cena: Cena, ninhos: readonly (readonly [number, number, number, number])[], sem: number): void {
  porPedrisco(c, cena, ninhos, tonsDaRuina(c.m.pedra), sem)
}

export const naPegadaDaCaveira = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) =>
  noTamanho(c, cena, PEGADA_DA_CAVEIRA, (alvo) => {
    alvo.corDoPiso = PISO_DO_OSSO_GRANDE
    desenhar(c, alvo)
  })

const BURACO: readonly Ponto[] = [[29, -79], [41, -83], [54, -74], [52, -63], [43, -56], [33, -60], [23, -69]]
const RACHAS: Caveira['rachas'] = [
  [1.25, [[-35, -91], [-28, -77], [-32, -65], [-21, -53], [-24, -42], [-13, -32], [-15, -21], [-8, -13]]],
  [0.8, [[-21, -53], [-9, -57], [-3, -67]]],
  [0.75, [[-24, -42], [-36, -37], [-42, -27]]],
  [0.85, [[43, -56], [46, -46], [40, -38], [43, -30]]],
  [0.7, [[23, -69], [13, -67], [7, -71]]],
  [0.7, [[59, 43], [51, 39], [47, 43]]],
]

export const montarCranioGigante: MontarMovel = naPegadaDaCaveira((c, cena) => {
  pedrasDoPe(c, cena, [[-58, 68, 17, 6], [55, 74, 15, 5], [66, 58, 8, 2]], 11)
  porCaveira(c, cena, { pouso: { x: 0, y: 1, ang: 0, kx: 1, ky: 1 }, ...deOsso(c), sem: 3, buraco: BURACO, rachas: RACHAS, faltam: [4] })
})
