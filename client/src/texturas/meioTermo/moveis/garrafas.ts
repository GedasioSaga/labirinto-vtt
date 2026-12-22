/**
 * GARRAFAS vistas de cima (22/12/2026, item 16 do goal, família "Comes, bebes e frascos"): as garrafas soltas da mesa da
 * taverna, do balcão, do chão da adega. No desenho base são TRÊS EM PÉ: a verde de vinho, com a rolha; a marrom, com o
 * lacre vermelho; e a EMPALHADA, com o bojo de palha trançada e só o ombro de vidro de fora.
 *
 * De cima, garrafa em pé é um disco de vidro escuro com o gargalo no centro. O que tira dela a cara de botão é o degrau:
 * o gargalo é alto e faz sombra no próprio ombro, e o reflexo é uma meia-lua do lado da luz. A garrafa DEITADA
 * (`garrafaDeitada`, usada pelas outras versões) mostra o perfil: corpo reto, ombro, gargalo fino, rolha e o risco claro
 * ao longo.
 *
 * A 25% de zoom (uns 6 px) sobram três pingos escuros, verde, marrom e palha, juntos; a rolha, o lacre e o reflexo somem.
 *
 * Sem material: o vidro, a cortiça e a palha são de cor fixa. Medidas na pegada de partida (0,4 x 0,35 casa); maior ou
 * menor, as garrafas crescem por igual. O giro só serve para o reflexo. As outras versões estão em
 * `versoes/garrafasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { caixa, elipse, uniao, type Ponto } from './formas'
import { ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import {
  brilhar, comprimento, CORTICA, deitado, emPe, ESCURO_DO_VIDRO, ladoDaLuz, luzNoChao, sombraDoVidro, texDaTranca, texDoVidro, VERMELHO, type Liquido, type Perfil, type Tampa,
} from './apoioDosComesEBebes'

/** A pegada de partida (px do protótipo): 0,4 x 0,35 casa. */
export const PEGADA_DAS_GARRAFAS: Ponto = [22.4, 19.6]

/** O vidro de garrafa: a cor dele cheio, a cor da luz que o atravessa e o aro. */
export interface VidroDeGarrafa {
  readonly liquido: Liquido
  readonly aro: Rgb
}

export const VIDRO_VERDE: VidroDeGarrafa = { liquido: { cor: [0x42, 0x60, 0x49], aceso: [0x86, 0xa8, 0x74] }, aro: [0x94, 0xb0, 0x92] }
/** O vidro claro do vinho branco: é o vinho que dá a cor. */
export const VIDRO_CLARO: VidroDeGarrafa = { liquido: { cor: [0xa6, 0xa2, 0x5e], aceso: [0xdc, 0xd6, 0x9c] }, aro: [0xd2, 0xdc, 0xc4] }
export const VIDRO_MARROM: VidroDeGarrafa = { liquido: { cor: [0x68, 0x44, 0x2e], aceso: [0xb8, 0x7c, 0x4a] }, aro: [0xb4, 0x92, 0x72] }
const PALHA: Rgb = [0xb8, 0x94, 0x5c]
const PALHA_FUNDA: Rgb = [0x8a, 0x66, 0x3a]

/** A altura da garrafa em pé (px): 0,15 casa. */
const Z_DA_GARRAFA = 8.4

// ---------- em pé ----------

export interface GarrafaEmPe {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly vidro: VidroDeGarrafa
  readonly tampa: Tampa
  readonly corDaTampa?: Rgb
  /** O bojo empalhado: a palha trançada em volta, com o raio de fora dela (px). */
  readonly palha?: number
  readonly sem: number
}

/** Quantos gomos tem a trança de palha do bojo. */
const GOMOS_DA_PALHA = 15

export function garrafaEmPe(c: ContextoDoMovel, cena: Cena, q: GarrafaEmPe): void {
  const { x, y, r, vidro, sem } = q
  if (q.palha !== undefined) {
    const forma = elipse(x, y, q.palha, q.palha)
    sombraDoVidro(cena, forma, Z_DA_GARRAFA)
    cena.partes.push(c.peca(forma, liso(PALHA), { tabua: 0, bisel: 1.2, contorno: 0.2, semente: sem, projeta: { dist: 2, forca: 0.28, suave: 1 }, textura: texDaTranca({ x, y, rx: q.palha, ry: q.palha, faixa: q.palha - r, gomos: GOMOS_DA_PALHA, funda: PALHA_FUNDA }) }))
  }
  emPe(c, cena, {
    x, y, ang: 0,
    corpo: elipse(0, 0, r, r),
    fundo: r,
    liquido: vidro.liquido,
    aro: vidro.aro,
    forcaDoAro: 0.36,
    acende: 0.62,
    gargalo: r * (q.palha === undefined ? 0.46 : 0.56),
    tampa: q.tampa,
    corDaTampa: q.corDaTampa,
    z: q.palha === undefined ? Z_DA_GARRAFA : 0,
    sem: sem + 5,
  })
}

// ---------- deitada ----------

const PERFIL_DA_GARRAFA: Perfil = { corpo: 3.9, comprido: 11.4, ombro: 3.4, gargalo: 1.35, pescoco: 5.2 }

interface GarrafaDeitada extends Lugar {
  readonly perfil?: Perfil
  readonly vidro: VidroDeGarrafa
  readonly rotulo?: Rgb
  readonly rolha?: boolean
  /** Quantos px ela está acima do chão (em cima de outras). */
  readonly degrau?: number
  readonly sem: number
}

const TINTA_DO_ROTULO: Rgb = [0x7c, 0x58, 0x44]

/** A garrafa deitada, com o meio no lugar e a boca para +x dele. */
export function garrafaDeitada(c: ContextoDoMovel, cena: Cena, q: GarrafaDeitada): void {
  const perfil = q.perfil ?? PERFIL_DA_GARRAFA
  const { vidro, sem } = q
  const meio = comprimento(perfil) / 2
  const forma = levada(deitado(perfil), q)
  const luz = ladoDaLuz(c)
  const degrau = q.degrau ?? 0
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const rolha = q.rolha === false ? undefined : caixa(meio - 0.6, -perfil.gargalo * 0.8, meio + 1.5, perfil.gargalo * 0.8, 0.4)
  // Deitada, a beira dela fica a meia altura: é essa a altura da sombra. A rolha entra na mesma forma.
  const inteira = rolha === undefined ? forma : uniao(forma, levada(rolha, q))
  if (degrau === 0) {
    sombraDoVidro(cena, inteira, perfil.corpo)
    luzNoChao(c, cena, q.x - co * meio * 0.4, q.y - si * meio * 0.4, perfil.corpo, vidro.liquido, 0.34)
  } else {
    cena.sombras.push({ forma: inteira, z: perfil.corpo + degrau, solta: true, forca: 0.26 })
  }
  const por = porNoLugar(c, cena, q)
  const ombro = -meio + perfil.comprido
  const pescoco = ombro + perfil.ombro * 0.75
  // Quanto a luz vem de lado (com o sinal do lado): é ela que diz em que beira do gargalo corre o risco.
  const deLado = luz[1] * co - luz[0] * si
  if (rolha !== undefined) por(rolha, CORTICA, { tabua: 0, bisel: 0.8, contorno: 0.22, semente: sem + 4 })
  cena.partes.push(c.peca(forma, liso(vidro.liquido.cor), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.16,
    semente: sem,
    projeta: degrau > 0 ? { dist: 2.6, forca: 0.42, suave: 1.2 } : { dist: 1.6, forca: 0.3, suave: 0.9 },
    textura: texDoVidro({
      forma,
      fundo: perfil.corpo,
      liquido: vidro.liquido,
      aro: vidro.aro,
      forcaDoAro: 0.42,
      acende: 0.62,
      meiaLua: { t: perfil.corpo * 0.34, m: perfil.corpo * 0.13, ate: 0.35 },
      // O risco claro corre o corpo e para no ombro. O do gargalo é outro: tão fino, a conta do corpo caía no eixo dele e
      // partia o risco em pontinhos.
      mascara: (x, y) => {
        const ao = (x - q.x) * co + (y - q.y) * si
        return ao > pescoco ? 0 : ao > ombro - 0.4 ? 0.25 : ao < -meio + 1.4 ? 0.2 : 1
      },
      dentro: (x, y, s, escala) => {
        const [dx, dy] = [x - q.x, y - q.y]
        const ao = dx * co + dy * si
        if (ao < pescoco) return
        const doRisco = dy * co - dx * si - Math.sign(deLado) * perfil.gargalo * 0.42
        brilhar(s, 0.9 * Math.min(1, Math.abs(deLado) * 1.6) * traco(doRisco, 0.27, escala))
      },
    }, luz),
  }))
  // O anel da boca, um dedo antes do fim do gargalo.
  por(caixa(meio - 1.5, -perfil.gargalo - 0.35, meio - 0.3, perfil.gargalo + 0.35, 0.3), liso(vidro.aro), { tabua: 0, bisel: 0.7, contorno: 0.2, tom: 0.94, semente: sem + 2 })
  if (q.rotulo !== undefined) rotulo(c, cena, q, perfil, q.rotulo)
}

/** O rótulo colado no corpo: curva com o vidro, com a moldura e duas linhas. */
function rotulo(c: ContextoDoMovel, cena: Cena, q: GarrafaDeitada, perfil: Perfil, cor: Rgb): void {
  const meio = comprimento(perfil) / 2
  const [x0, x1] = [-meio + perfil.comprido * 0.2, -meio + perfil.comprido * 0.84]
  const b = perfil.corpo * 0.94
  const luz = luzNaCoisa(c.giro, q.ang)
  porNoLugar(c, cena, q)(caixa(x0, -b, x1, b, 0.5), liso(cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.12,
    semente: q.sem + 3,
    textura: noLugar(q, (px, py, s, escala) => {
      s[3] += ruido(px * 0.5 + q.sem, py * 0.5) * 0.08 + Math.min(0.03, 0.62 * claridade(luz, 0, inclinacaoDoRolo((py / perfil.corpo) * 0.9)))
      const borda = Math.min(px - x0, x1 - px)
      tingir(s, TINTA_DO_ROTULO, 0.5 * traco(borda - 1, 0.24, escala))
      const linha = Math.min(Math.abs(py + 0.9), Math.abs(py - 1.1) + 0.12)
      if (borda > 1.9) tingir(s, TINTA_DO_ROTULO, 0.75 * traco(linha, 0.36, escala))
    }),
  })
}

const AS_TRES: readonly GarrafaEmPe[] = [
  { x: 1, y: 4.6, r: 3, palha: 5, vidro: VIDRO_VERDE, tampa: 'rolha', sem: 9730 },
  { x: 5.6, y: -4.6, r: 4.2, vidro: VIDRO_MARROM, tampa: 'capsula', corDaTampa: VERMELHO.cor, sem: 9720 },
  { x: -5, y: -3.4, r: 4.5, vidro: VIDRO_VERDE, tampa: 'rolha', sem: 9710 },
]

export const montarGarrafas: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DAS_GARRAFAS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    for (const q of AS_TRES) luzNoChao(c, cena, q.x, q.y, q.r, q.vidro.liquido, 0.36)
    for (const q of AS_TRES) garrafaEmPe(c, cena, q)
  })
}
