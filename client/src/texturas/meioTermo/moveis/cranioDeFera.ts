/**
 * CRÂNIO DE FERA OU DRAGÃO visto de cima (22/12/2026, família "Crânios e ossos gigantes" do item 16 do goal): o troféu na
 * parede da taverna, o nicho do templo, o que sobrou do dragão no chão da toca.
 *
 * Como lê a 25% de zoom: um focinho comprido apontado para baixo e dois chifres pardos abrindo para os lados. O crânio de boi
 * do catálogo é de frente e de chifre reto; este é o topo do crânio, com o focinho deitado no chão. O que o afasta de "bicho
 * de pelúcia": a arcada em V que desce para o focinho, a órbita aberta para o lado e não para cima, os dentes saindo por
 * baixo da beira e os anéis do chifre.
 *
 * Um bicho é uma ficha (`Fera`): o relevo do crânio, os vãos, os dentes, os chifres e as rachas, só do lado direito; o
 * esquerdo é o espelho. Os outros bichos e poses são de `versoes/cranioDeFeraVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { contato, type Cena, type OpcoesDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import {
  alisar,
  boca,
  calombo,
  cano,
  cavar,
  crista,
  emendar,
  escadaDoChifre,
  escadaDoDente,
  escadaDoOsso,
  esculpir,
  MANCHA_DO_OSSO,
  PISO_DO_OSSO_GRANDE,
  porDente,
  porEscultura,
  pousar,
  rachaFunda,
  sombraArrastada,
  type Aneis,
  type No,
  type Pousado,
  type Pouso,
  type Relevo,
  type Vao,
} from './apoioDosOssosGigantes'

/** A pegada em que ele é desenhado (px): 2,6 x 2,4 casas. */
const PEGADA_DA_FERA: Ponto = [145.6, 134.4]

// ---------- a ficha de um bicho ----------

/** Um dente do lado direito: a raiz, para onde a ponta olha, a largura, o comprimento e o gancho (px do desenho). */
export type DenteDaFera = readonly [x: number, y: number, rumo: number, larga: number, alta: number, gancho: number]

export interface Fera {
  /** O crânio: a altura em cada ponto, com `x` já sem sinal. */
  readonly relevo: Relevo
  readonly caixa: Caixa
  /** Os vãos do lado direito. */
  readonly vaos: readonly Vao[]
  readonly dentes: readonly DenteDaFera[]
  readonly chifre?: { readonly nos: readonly No[]; readonly aneis: Aneis; readonly porCima?: true }
  /** As rachas, dos dois lados: a meia largura e o caminho. */
  readonly rachas: readonly (readonly [meia: number, pontos: readonly Ponto[]])[]
}

const espelhada = (f: Forma): Forma => ({ b: [-f.b[2], f.b[1], -f.b[0], f.b[3]], d: (x, y) => f.d(-x, y) })

export interface ComoPor {
  readonly sem: number
  /** A altura da sombra do crânio no chão (px) e a do chifre. */
  readonly alta?: number
  readonly quanto?: number
  /** Pendurado: a sombra cai solta, longe da peça. */
  readonly noAr?: number
  /** Os dentes que caíram, pelo lugar na ficha; negativo = do lado esquerdo, contando de 1. */
  readonly faltam?: readonly number[]
  readonly corte?: Forma
}

/** Põe um bicho na cena: os chifres, os dentes e o crânio por cima deles (ou o chifre por cima, no carneiro). */
export function porFera(c: ContextoDoMovel, cena: Cena, pouso: Pouso, fera: Fera, o: ComoPor): Pousado {
  const luz = luzNaCoisa(c.giro, 0)
  const posto = pousar(pouso)
  const osso = escadaDoOsso(c.m.osso)
  const dentina = escadaDoDente(c.m.osso)
  const { sem, alta = 26, faltam = [], noAr } = o
  const noChao = (forma: Forma, z: number): void => {
    if (noAr !== undefined) cena.sombras.push({ forma, z: noAr, solta: true, forca: 0.3, suave: 3 })
    else cena.sombras.push(contato(forma, 0.32), sombraArrastada(forma, luz, z))
  }
  const { chifre } = fera
  const porChifres = (): void => {
    if (chifre === undefined) return
    const nos = alisar(chifre.nos, 4)
    const lado = cano(nos, 0.86, chifre.aneis)
    const meia = Math.max(...nos.map((n) => n[0] + n[2])) + 1.5
    const [cima, baixo] = [Math.min(...nos.map((n) => n[1] - n[2])) - 2, Math.max(...nos.map((n) => n[1] + n[2])) + 2]
    const e = esculpir(posto.relevo((x, y) => lado(x < 0 ? -x : x, y)), posto.caixa([-meia, cima, meia, baixo]), luz, { vinco: 1.25, pe: 3, corte: o.corte })
    noChao(e.vulto, alta * 0.8)
    const opcoes: OpcoesDaPeca = { projeta: { dist: 3.4, forca: 0.5, suave: 1.6 } }
    porEscultura(c, cena, e, luz, { escada: escadaDoChifre(c.m.osso), sem: sem + 1 }, 0, opcoes)
  }
  if (chifre !== undefined && chifre.porCima !== true) porChifres()
  fera.dentes.forEach(([x, y, rumo, larga, alto, gancho], i) => {
    for (const lado of [1, -1]) {
      if (faltam.includes(lado * (i + 1))) continue
      const [px, py] = posto.ponto([lado * x, y])
      porDente(c, cena, { x: px, y: py, rumo: posto.rumo(lado > 0 ? rumo : Math.PI - rumo), larga: larga * posto.k, alta: alto * posto.k, gancho: lado * gancho * posto.k }, dentina, luz, sem + 20 + i * 2 + (lado > 0 ? 0 : 1))
    }
  })
  const vaos = fera.vaos.flatMap((v) => [v, { ...v, forma: espelhada(v.forma) }])
  const e = esculpir(posto.relevo((x, y) => cavar(fera.relevo(x < 0 ? -x : x, y), x, y, vaos)), posto.caixa(fera.caixa), luz, { corte: o.corte })
  noChao(e.vulto, alta)
  const mancha: { cor: Rgb; quanto: number } = { cor: MANCHA_DO_OSSO, quanto: o.quanto ?? 0.3 }
  porEscultura(
    c,
    cena,
    e,
    luz,
    {
      escada: osso,
      sem,
      mancha,
      vaos: vaos.map((v) => ({ ...v, forma: posto.forma(v.forma), parede: v.parede * posto.k })),
      riscos: fera.rachas.map(([meia, pontos]) => rachaFunda(posto.pontos(pontos), luz, osso, meia * posto.k)),
    },
    0,
    { projeta: { dist: 3, forca: 0.48, suave: 1.5 } },
  )
  if (chifre?.porCima === true) porChifres()
  return posto
}

export const naPegadaDaFera = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) =>
  noTamanho(c, cena, PEGADA_DA_FERA, (alvo) => {
    alvo.corDoPiso = PISO_DO_OSSO_GRANDE
    desenhar(c, alvo)
  })

// ---------- o dragão ----------

/** O espinhaço do crânio, da nuca à ponta do focinho. */
const DORSO = crista([[0, -42, 5, 20], [0, -22, 7, 26], [0, 0, 5.5, 24], [0, 26, 4.6, 20], [0, 44, 4.4, 17.5]])
const FOCINHO = cano([[0, -10, 24, 4], [0, 10, 17.5, 4], [0, 29, 13.6, 5], [0, 43, 14.4, 4], [0, 49, 11.4, 4]], 0.85)
/** A arcada: o V que desce da raiz do chifre para o focinho e faz a cara de bravo. */
const ARCADA = crista(alisar([[7, 10, 4.4, 20.5], [14, 0, 5.8, 25], [22, -13, 7, 27], [29, -25, 8.4, 25.5]], 2))
/** O osso da bochecha, por fora da órbita. */
const BOCHECHA = crista(alisar([[16, 14, 5.5, 16], [29, 12, 6.4, 17.5], [39, 2, 6.8, 18], [42, -13, 6.6, 17], [37, -27, 6, 17]], 2))
/** A beira do focinho, de onde saem os dentes. */
const BEIRA = crista(alisar([[6, 54, 4.6, 14], [11.4, 46, 5.2, 15.5], [11, 32, 4.8, 15], [13.6, 19, 5, 15.5], [17.6, 9, 5.2, 16]], 2))
/** As pontas que saem da bochecha. */
const PONTAS = [cano([[39, 5, 5.6, 6], [50, 6, 3.4, 3], [59, 3, 0.8, 0]]), cano([[32, 14, 4.8, 5], [42, 19, 3, 2], [50, 19, 0.7, 0]])]
/** Os espinhos da nuca. */
const ESPINHOS = [cano([[0, -37, 6.4, 6], [0, -51, 4.2, 3], [0, -64, 0.8, 0]]), cano([[11.5, -36, 5.8, 5], [14, -48, 3.6, 2], [16.5, -59, 0.8, 0]])]

/** O crânio do dragão; `daNuca` = com os espinhos atrás (o troféu, encostado na tábua, não os tem). */
export function relevoDoDragao(ax: number, y: number, daNuca = true): number {
  let z = calombo(ax, y + 18, 33, 25, 21, 0.8)
  if (y > -36) z = emendar(emendar(z, FOCINHO(ax, y), 5), BEIRA(ax, y), 3)
  z = emendar(z, BOCHECHA(ax, y), 3)
  z = emendar(z, ARCADA(ax, y), 3)
  z = emendar(z, DORSO(ax, y), 3)
  if (ax > 30) for (const ponta of PONTAS) z = Math.max(z, ponta(ax, y))
  if (daNuca && y < -28) for (const espinho of ESPINHOS) z = Math.max(z, espinho(ax, y))
  return z
}

/** Os anéis do chifre de dragão. */
export const ANEIS_DO_DRAGAO: Aneis = { passo: 5.6, degrau: 0.14 }

export const DRAGAO: Fera = {
  relevo: relevoDoDragao,
  caixa: [-60, -65, 60, 62],
  vaos: [
    { forma: boca(28, -0.5, 11.6, 7.4, -0.95, 0.4), parede: 4.4, fundo: 20 },
    { forma: boca(6.3, 48, 4.4, 2.6, 1.15, 0), parede: 1.7, fundo: 12 },
    { forma: boca(8.3, 23, 7, 2.6, 1.42, 0.2), parede: 2, fundo: 13 },
  ],
  dentes: [
    [4, 55.5, 1.5, 5.8, 10, 0.6],
    [9.6, 53, 1.15, 7, 13.6, -1.4],
    [12.8, 44.5, 0.62, 8.4, 17.5, -3.4],
    [12, 34.5, 0.38, 7.4, 14, -2.8],
    [12.6, 24.5, 0.36, 7.8, 16.5, -3.2],
    [15.4, 15, 0.42, 6.6, 12.5, -2.2],
  ],
  // O chifre nasce por cima da arcada: por baixo dela, a ponta da arcada lia como orelha.
  chifre: {
    nos: [[29, -26, 9.8, 10], [36, -40, 11, 9], [49, -48.5, 10.4, 7], [60.5, -42, 8.4, 5], [66.5, -28, 5.6, 3], [66.5, -13, 2.8, 0], [62.5, -4, 0.8, 0]],
    aneis: ANEIS_DO_DRAGAO,
    porCima: true,
  },
  rachas: [
    [0.85, [[-13, -38], [-9, -29], [-13, -20], [-7, -11], [-10, -2]]],
    [0.6, [[-13, -20], [-20, -16], [-22, -9]]],
    [0.7, [[8, 39], [4.5, 31], [7, 23], [3.5, 15]]],
    [0.55, [[41, 8], [36, 5], [38, -1]]],
  ],
}

export const montarCranioDeFera: MontarMovel = naPegadaDaFera((c, cena) => {
  porFera(c, cena, { x: 0, y: 0, ang: 0, kx: 1, ky: 1 }, DRAGAO, { sem: 5, faltam: [-4] })
})
