/**
 * A COPA ABERTA (não é carimbo): a árvore de tufos separados vista do alto, com o tronco e os galhos à mostra. É o
 * esqueleto das três peças da família, a verde, a de outono e a nevada: a mesma árvore em três estações.
 *
 * De baixo para cima: a sombra macia do vão, os tufos de baixo, a galhada, os do meio e os de cima. O galho passa por
 * cima do tufo de baixo e some por baixo do de cima: é isso que mostra os andares da copa. Os galhos moram em
 * `_copasAbertasGalhos.ts`; as folhas, em `_copasAbertasTufo.ts`; e o inverno, que pinta esta mesma árvore de outro
 * jeito, em `_copasAbertasNeve.ts`.
 */
import type { Rgb } from '../../texturas/ruido'
import { elipseGirada, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { galhada, ramo, texturaDaCasca, trechosDoRamo, type CoresDaCasca, type Ramo, type Trecho } from './_copasAbertasGalhos'
import {
  dentroDoTufo,
  FOLHA,
  folhaEm,
  folhasDoTufo,
  porFolhas,
  porMassa,
  texturaComPe,
  type Andar,
  type CoresDaFolha,
  type FolhaDoTufo,
  type TufoPosto,
} from './_copasAbertasTufo'
import { LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- os planos: oito árvores escritas à mão ----------

/** Um tufo: o centro, os dois raios (frações do raio da copa), o giro (graus) e o andar. */
type Tufo = readonly [x: number, y: number, rx: number, ry: number, eixo: number, andar: Andar]

/** Uma árvore: onde fica o tronco e, para cada galho mestre, os tufos dele. O primeiro está na ponta; os outros saem de uma forquilha. */
interface Plano {
  readonly tronco: Ponto
  readonly galhos: readonly (readonly Tufo[])[]
}

/** Com tufos iguais em volta de um buraco no meio a copa lia como guirlanda: aqui um lado é cheio e o outro é magro. */
const PLANOS: readonly Plano[] = [
  // Roda: um tufo grande encosta no tronco e o vão é a meia-lua do outro lado dele.
  {
    tronco: [0.1, 0.1],
    galhos: [
      [[-0.6, -0.35, 0.27, 0.23, -50, 1], [-0.24, -0.2, 0.36, 0.29, -35, 2], [-0.71, 0.12, 0.25, 0.21, 85, 0]],
      [[-0.22, -0.64, 0.29, 0.24, 10, 1]],
      [[0.62, -0.42, 0.22, 0.19, 50, 0], [0.22, -0.48, 0.33, 0.27, 25, 2]],
      [[0.7, 0.06, 0.27, 0.22, 80, 1]],
      [[0.46, 0.54, 0.27, 0.22, -40, 2], [0.02, 0.7, 0.26, 0.21, 5, 1]],
      [[-0.38, 0.46, 0.34, 0.28, 40, 2]],
    ],
  },
  // Anel: cheio de um lado e magro do outro, com o vão fora do centro e o tronco na beira dele.
  {
    tronco: [0.02, -0.02],
    galhos: [
      [[-0.28, -0.66, 0.25, 0.21, -20, 1], [-0.34, -0.3, 0.36, 0.31, -45, 2]],
      [[0.28, -0.68, 0.24, 0.2, 20, 0], [0.04, -0.46, 0.34, 0.28, 5, 2]],
      [[0.76, 0.02, 0.2, 0.18, 90, 1], [0.55, -0.4, 0.28, 0.23, 50, 1]],
      [[0.41, 0.64, 0.22, 0.19, -30, 1], [0.68, 0.35, 0.2, 0.17, -60, 0]],
      [[-0.04, 0.62, 0.32, 0.26, 5, 2]],
      [[-0.72, 0.06, 0.25, 0.21, 85, 1], [-0.44, 0.4, 0.34, 0.28, 45, 1]],
    ],
  },
  // Ferradura: aberta para um lado, com um tufo solto na ponta do galho comprido.
  {
    tronco: [0, 0.04],
    galhos: [
      [[0.35, -0.64, 0.24, 0.2, 25, 1], [-0.06, -0.56, 0.36, 0.29, -5, 2]],
      [[-0.5, -0.44, 0.3, 0.25, -45, 1]],
      [[-0.78, -0.08, 0.18, 0.16, 0, 0], [-0.52, 0.06, 0.34, 0.28, 80, 2]],
      [[-0.44, 0.54, 0.28, 0.23, 45, 1], [-0.16, 0.26, 0.2, 0.18, 0, 0]],
      [[0.41, 0.68, 0.17, 0.15, -20, 1], [0.02, 0.6, 0.36, 0.28, 5, 2]],
      [[0.72, 0.14, 0.24, 0.16, 8, 1]],
    ],
  },
  // Comprida, com o tufo solto na ponta.
  {
    tronco: [-0.08, 0],
    galhos: [
      [[-0.73, -0.06, 0.24, 0.2, 90, 1], [-0.4, -0.3, 0.36, 0.29, -25, 2]],
      [[0.06, -0.42, 0.31, 0.25, 5, 1]],
      [[-0.46, 0.32, 0.32, 0.26, 20, 1]],
      [[0.1, 0.4, 0.34, 0.27, -10, 2]],
      [[0.74, 0.1, 0.23, 0.16, 7, 1], [0.42, -0.22, 0.24, 0.2, 10, 0]],
    ],
  },
  // Roda de tufos menores, com dois vãos.
  {
    tronco: [-0.1, 0.06],
    galhos: [
      [[0.42, -0.58, 0.25, 0.21, 30, 1], [0.18, -0.14, 0.34, 0.28, 20, 2]],
      [[-0.42, -0.58, 0.24, 0.2, -30, 1], [-0.02, -0.6, 0.3, 0.24, -5, 2]],
      [[0.7, -0.2, 0.25, 0.21, 75, 1], [0.64, 0.24, 0.28, 0.22, -70, 2]],
      [[0.34, 0.62, 0.26, 0.22, -25, 1], [-0.1, 0.62, 0.28, 0.22, 5, 0]],
      [[-0.48, 0.48, 0.3, 0.25, 45, 2]],
      [[-0.7, -0.02, 0.26, 0.22, 90, 1], [-0.44, -0.24, 0.2, 0.18, -40, 0]],
    ],
  },
  // Anel cheio do outro lado.
  {
    tronco: [-0.06, 0.04],
    galhos: [
      [[0.72, 0.06, 0.24, 0.2, 90, 1], [0.34, -0.18, 0.33, 0.27, 70, 2], [0.3, 0.3, 0.36, 0.3, 45, 2]],
      [[0.56, -0.46, 0.24, 0.2, 45, 1], [0.1, -0.62, 0.32, 0.25, 5, 1]],
      [[-0.34, -0.66, 0.22, 0.19, -25, 2]],
      [[-0.7, -0.34, 0.19, 0.17, -60, 1], [-0.74, 0.06, 0.21, 0.18, 90, 0]],
      [[-0.5, 0.44, 0.3, 0.25, 50, 2]],
      [[0.44, 0.64, 0.2, 0.17, -35, 1], [-0.04, 0.64, 0.32, 0.26, 0, 1]],
    ],
  },
  // Ferradura de abertura larga.
  {
    tronco: [0.06, -0.04],
    galhos: [
      [[0.76, -0.1, 0.17, 0.15, 90, 0], [0.48, -0.42, 0.32, 0.26, 45, 2]],
      [[0.1, -0.62, 0.3, 0.25, 5, 1]],
      [[-0.34, -0.5, 0.35, 0.29, -40, 2]],
      [[-0.68, -0.14, 0.28, 0.23, 85, 1], [-0.24, -0.06, 0.24, 0.2, 20, 0]],
      [[-0.5, 0.34, 0.34, 0.28, 50, 2]],
      [[0.22, 0.74, 0.17, 0.15, -10, 1], [-0.14, 0.62, 0.3, 0.24, 10, 1]],
      [[0.65, 0.33, 0.24, 0.16, 31, 1]],
    ],
  },
  // Comprida, mais cheia numa ponta.
  {
    tronco: [0.16, 0],
    galhos: [
      [[0.72, -0.12, 0.24, 0.2, 80, 0], [0.5, 0.2, 0.36, 0.29, 30, 2], [0.56, -0.28, 0.3, 0.24, -50, 1]],
      [[0.16, -0.44, 0.33, 0.27, 5, 2]],
      [[0.08, 0.46, 0.32, 0.26, -5, 1]],
      [[-0.26, -0.28, 0.28, 0.23, -20, 1]],
      [[-0.73, 0.02, 0.24, 0.16, 0, 1], [-0.3, 0.28, 0.25, 0.21, 20, 0]],
    ],
  },
]

const GRAU = Math.PI / 180

// ---------- o que muda de uma estação para outra ----------

export interface CoresDaCopa extends CoresDaFolha {
  readonly casca: CoresDaCasca
  /** O chão na sombra, dentro do vão. */
  readonly vao: Rgb
}

export interface CopaAberta {
  /** O raio da copa em px do protótipo: a ponta da folha mais comprida encosta nele. */
  readonly raio: number
  readonly cores: CoresDaCopa
  /** Quantos planos pular: duas irmãs de cor postas no mesmo giro não saem gêmeas. */
  readonly salto?: number
  /** O tamanho dos tufos contra o do plano: na árvore que já perdeu folha o vão é maior. */
  readonly folhagem?: number
  /** Que parte das folhas sobrou. Abaixo de 1 o tufo perde a massa escura e mostra os gravetos dele. */
  readonly cheio?: number
  /** Quantas folhas soltas ficam pousadas nos galhos. */
  readonly pousadas?: number
}

// ---------- o esqueleto ----------

/** Quanto o andar e o lugar na copa valem em degraus da escada de cores. */
const LUZ_DO_ANDAR = [-0.9, 0, 0.5] as const
const DEGRAUS_DO_LUGAR = 0.7
/** O raio (px, na copa de 5 casas) do galho mestre no tronco: o de quem leva mais tufos é mais grosso. */
const PE_DO_GALHO = 7.4
const PE_POR_TUFO = 1.4
const PONTA_DO_GALHO = 2.2
/** O corpo do tronco, onde os galhos se juntam: o raio e a metade do comprimento (px, na copa de 5 casas). Sem ele a galhada lia como estrela. */
const RAIO_DO_TRONCO = 12.5
const MEIO_TRONCO = 6
/** A fração do raio do mestre que fica com a forquilha, e a fração do caminho em que ela sai. */
const DA_FORQUILHA = 0.74
const ONDE_BIFURCA = [0, 0.46, 0.3] as const
/** Os gravetos do tufo ralo e os que saem do meio do galho. */
const GRAVETOS_DO_TUFO = 3
const GRAVETOS_DO_GALHO = 2
const RAIO_DO_GRAVETO = 2
const PONTA_DO_GRAVETO = 0.8

/** A ponta de um graveto: é onde fica a folha que ainda não caiu. */
interface PontaDoGraveto {
  readonly x: number
  readonly y: number
  readonly rumo: number
}

export interface Esqueleto {
  readonly tronco: Ponto
  /** Do meio da copa à beira (px), ao comprido e na largura dela. */
  readonly meia: Ponto
  /** De baixo para cima. */
  readonly tufos: readonly TufoPosto[]
  /** O primeiro é o corpo do tronco. */
  readonly ramos: readonly Ramo[]
  readonly pontas: readonly PontaDoGraveto[]
}

function graveto(de: Ponto, rumo: number, longe: number, arco: number): { ramo: Ramo; ponta: PontaDoGraveto } {
  const ate: Ponto = [de[0] + Math.cos(rumo) * longe, de[1] + Math.sin(rumo) * longe]
  return { ramo: ramo(de, ate, { raioNoPe: RAIO_DO_GRAVETO, raioNaPonta: PONTA_DO_GRAVETO, arco, volteio: 0 }), ponta: { x: ate[0], y: ate[1], rumo } }
}

/** Põe o plano no mapa: gira, escala e liga cada tufo ao tronco. */
export function esqueletoDaArvore(c: ContextoDoCarimbo, copa: Pick<CopaAberta, 'raio' | 'salto' | 'folhagem' | 'cheio'>): Esqueleto {
  const { raio, folhagem = 1, cheio = 1 } = copa
  const plano = PLANOS[(c.semente + (copa.salto ?? 0)) % PLANOS.length]
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const noMapa = (x: number, y: number): Ponto => [(x * co - y * si) * raio, (x * si + y * co) * raio]
  /** Quanto esta copa é menor que a de 5 casas, em que os galhos foram medidos. */
  const porte = raio / 140
  const tronco = noMapa(plano.tronco[0], plano.tronco[1])
  const tufos: Omit<TufoPosto, 'numero'>[] = []
  const ramos: Ramo[] = []
  const pontas: PontaDoGraveto[] = []
  const porGraveto = (de: Ponto, rumo: number, longe: number, arco: number, comFolha: boolean): void => {
    const g = graveto(de, rumo, longe, arco)
    ramos.push(g.ramo)
    if (comFolha) pontas.push(g.ponta)
  }

  const deitado = c.giro + sorteioDaPeca(c.semente, 7050)(0, 1) * VOLTA
  const corpo: Ponto = [Math.cos(deitado) * MEIO_TRONCO * porte, Math.sin(deitado) * MEIO_TRONCO * porte]
  ramos.push(ramo([tronco[0] - corpo[0], tronco[1] - corpo[1]], [tronco[0] + corpo[0], tronco[1] + corpo[1]], { raioNoPe: RAIO_DO_TRONCO * porte, raioNaPonta: RAIO_DO_TRONCO * porte * 0.8, arco: 0, volteio: 0 }))

  plano.galhos.forEach((doGalho, g) => {
    const sorte = sorteioDaPeca(c.semente, 7100 + g * 13)
    let mestre: Ramo | undefined
    doGalho.forEach(([tx, ty, rx, ry, eixo, andar], k) => {
      const [x, y] = noMapa(tx, ty)
      const onde = mestre === undefined ? 0 : Math.round((mestre.pontos.length - 1) * ONDE_BIFURCA[Math.min(k, ONDE_BIFURCA.length - 1)])
      const de = mestre === undefined ? tronco : mestre.pontos[onde]
      const rumo = Math.atan2(y - de[1], x - de[0])
      // O galho entra no tufo, mas não o atravessa: a ponta fica embaixo das folhas.
      const recuo = Math.min(rx, ry) * raio * 0.2
      const ate: Ponto = [x - Math.cos(rumo) * recuo, y - Math.sin(rumo) * recuo]
      const volteio = (sorte(k, 2) - 0.5) * 0.12
      let novo: Ramo
      if (mestre === undefined) {
        novo = ramo(de, ate, { raioNoPe: (PE_DO_GALHO + PE_POR_TUFO * doGalho.length) * porte, raioNaPonta: PONTA_DO_GALHO, arco: (sorte(k, 1) - 0.5) * 0.3, volteio })
      } else {
        // A forquilha sai quase no rumo do mestre e só depois vira para o tufo dela.
        const [px, py] = mestre.pontos[onde]
        const [qx, qy] = mestre.pontos[onde + 1]
        const paraOLado = -Math.sin(rumo) * (qx - px) + Math.cos(rumo) * (qy - py) > 0 ? 1 : -1
        novo = ramo(de, ate, { raioNoPe: mestre.raios[onde] * DA_FORQUILHA, raioNaPonta: PONTA_DO_GALHO, arco: paraOLado * (0.1 + 0.1 * sorte(k, 1)), volteio })
      }
      ramos.push(novo)
      mestre ??= novo
      const lugar = (x * LUZ_X + y * LUZ_Y) / raio
      tufos.push({
        x,
        y,
        rx: rx * raio * folhagem,
        ry: ry * raio * folhagem,
        eixo: eixo * GRAU + c.giro,
        andar,
        fora: Math.atan2(y - tronco[1], x - tronco[0]),
        ponta: ate,
        luz: LUZ_DO_ANDAR[andar] + lugar * DEGRAUS_DO_LUGAR,
      })
      if (cheio >= 1) return
      for (let i = 0; i < GRAVETOS_DO_TUFO; i += 1) {
        const abre = (i - (GRAVETOS_DO_TUFO - 1) / 2) * 0.85 + (sorte(k * 9 + i, 3) - 0.5) * 0.5
        porGraveto(ate, rumo + abre, rx * raio * folhagem * (0.75 + 0.3 * sorte(k * 9 + i, 4)), (sorte(k * 9 + i, 5) - 0.5) * 0.4, false)
      }
      for (let i = 0; i < GRAVETOS_DO_GALHO; i += 1) {
        const em = Math.round(novo.pontos.length * (0.45 + 0.25 * i + 0.1 * sorte(k * 9 + i, 6)))
        if (em + 1 >= novo.pontos.length) continue
        const [px, py] = novo.pontos[em]
        const noRumo = Math.atan2(novo.pontos[em + 1][1] - py, novo.pontos[em + 1][0] - px)
        const lado = (i + g) % 2 === 0 ? 1 : -1
        porGraveto([px, py], noRumo + lado * (0.6 + 0.5 * sorte(k * 9 + i, 7)), raio * (0.13 + 0.1 * sorte(k * 9 + i, 8)), -lado * 0.12, true)
      }
    })
  })
  const emOrdem = tufos.sort((a, b) => a.andar - b.andar || a.luz - b.luz).map((t, numero): TufoPosto => ({ ...t, numero }))
  const doPlano = plano.galhos.flat()
  const meia: Ponto = [Math.max(...doPlano.map(([x, , rx]) => Math.abs(x) + rx)) * raio, Math.max(...doPlano.map(([, y, , ry]) => Math.abs(y) + ry)) * raio]
  return { tronco, meia, tufos: emOrdem, ramos, pontas }
}

// ---------- a árvore ----------

/** O chão do vão, em frações da meia copa: o tamanho e a beira macia. Maior, ele saía por fora da copa comprida e a imagem o cortava em linha reta. */
const VAO = 0.54
const BEIRA_DO_VAO = 0.5
/** A folha a menos que isto (px) da ponta do galho cai por cima dela, também no tufo de baixo: sem ela o galho acabava em toco. */
const EM_CIMA_DA_PONTA = 11
/** Até quanto um tufo inteiro puxa para o tom quente: sem isso os dez saíam da mesma lata de tinta. */
const TOQUE_DO_TUFO = 0.13

/** As folhas avulsas: as pousadas nos galhos do vão, longe de qualquer tufo, e as que ainda seguram na ponta de um graveto. */
function porAvulsas(c: ContextoDoCarimbo, cena: Cena, copa: CopaAberta, e: Esqueleto): void {
  const sorte = sorteioDaPeca(c.semente, 8600)
  const avulsa = (i: number, x: number, y: number, rumo: number): void => {
    const folha = folhaEm(x, y, rumo, FOLHA * copa.raio * (0.8 + 0.2 * sorte(i, 6)), (k) => sorte(i, k))
    porFolha(c, cena, folha, tomDaEscada(copa.cores.escadas[1 + (i % 2)], 2.2 + sorte(i, 5)), { bisel: 1.2, contorno: 0.14, semente: 700 + i, textura: texturaComPe(folha), projeta: { dist: 2.4, forca: 0.3, suave: 1.4 } })
  }
  e.pontas.forEach((p, i) => {
    avulsa(100 + i * 2, p.x, p.y, p.rumo + 0.5)
    if (sorte(i, 11) < 0.6) avulsa(101 + i * 2, p.x, p.y, p.rumo - 0.55)
  })
  const livres = e.ramos.flatMap((r) => r.pontos.slice(1, -1)).filter(([x, y]) => e.tufos.every((t) => t.andar === 0 || dentroDoTufo(t, x, y) > 1.2))
  if (livres.length === 0) return
  for (let i = 0; i < (copa.pousadas ?? 0); i += 1) {
    const [x, y] = livres[Math.floor(sorte(i, 1) * livres.length)]
    avulsa(i, x + (sorte(i, 2) - 0.5) * 7, y + (sorte(i, 3) - 0.5) * 7, sorte(i, 4) * VOLTA)
  }
}

/** O chão do vão, macio e puxado para o lado cheio da copa: na abertura da ferradura ele aparecia como nódoa. */
export function porVao(c: ContextoDoCarimbo, cena: Cena, { tufos, tronco, meia }: Esqueleto, cor: Rgb): void {
  const meioX = tufos.reduce((soma, t) => soma + t.x, 0) / tufos.length
  const meioY = tufos.reduce((soma, t) => soma + t.y, 0) / tufos.length
  const vao = elipseGirada(tronco[0] * 0.66 + meioX * 0.34, tronco[1] * 0.66 + meioY * 0.34, meia[0] * VAO, meia[1] * VAO, c.giro)
  cena.partes.push(c.peca(vao, { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, alfa: 0.4, suave: Math.min(...meia) * BEIRA_DO_VAO, semente: 2 }))
}

/** Põe a árvore na cena. */
export function porCopaAberta(c: ContextoDoCarimbo, cena: Cena, copa: CopaAberta): void {
  const { cores, raio, cheio = 1 } = copa
  const e = esqueletoDaArvore(c, copa)
  const { tufos, tronco } = e
  porVao(c, cena, e, cores.vao)

  const sorte = sorteioDaPeca(c.semente, 7900)
  const folhagens = tufos.map((t) => folhasDoTufo({ semente: c.semente, raio, cheio }, t, tufos.slice(t.numero + 1)))
  const porTufo = (t: TufoPosto, folhas: readonly FolhaDoTufo[]): void => {
    if (cheio >= 1) porMassa(c, cena, cores, t)
    porFolhas(c, cena, cores, folhas, sorte(t.numero, 1) * TOQUE_DO_TUFO)
  }
  const naPonta = (t: TufoPosto, f: FolhaDoTufo): boolean => Math.hypot(f.x - t.ponta[0], f.y - t.ponta[1]) < EM_CIMA_DA_PONTA
  const deBaixo = tufos.filter((t) => t.andar === 0)

  for (const t of deBaixo) porTufo(t, folhagens[t.numero].filter((f) => !naPonta(t, f)))
  const { forma, perto } = galhada(e.ramos.flatMap((r, galho): Trecho[] => trechosDoRamo(r, galho)))
  // A sombra do galho só é calculada onde há tufo embaixo dele: na caixa inteira da copa ela custava um décimo do desenho.
  for (const t of deBaixo) {
    const r = Math.max(t.rx, t.ry) + 8
    cena.partes.push(c.peca({ b: [t.x - r, t.y - r, t.x + r, t.y + r], d: forma.d }, { classe: 'liso', rgb: cores.casca.sombra }, { bisel: 0, alfa: 0, semente: 20 + t.numero, projeta: { dist: 5, forca: 0.34, suave: 2.4 } }))
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cores.casca.meio }, { bisel: 1.6, contorno: 0.18, semente: 30, textura: texturaDaCasca(perto, cores.casca, tronco) }))
  for (const t of deBaixo) porFolhas(c, cena, cores, folhagens[t.numero].filter((f) => naPonta(t, f)), 0)
  porAvulsas(c, cena, copa, e)
  for (const t of tufos.slice(deBaixo.length)) porTufo(t, folhagens[t.numero])
}
