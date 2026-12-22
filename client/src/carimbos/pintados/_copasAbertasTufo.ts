/**
 * O TUFO da copa aberta (não é carimbo): as folhas da ponta de um galho e, no inverno, a calota de neve em cima delas.
 * Quem monta a árvore é `_copasAbertas.ts`.
 *
 * Duas coisas fazem o tufo ler como folhagem, e não como flor:
 * - A folha é estreita, cai para qualquer lado no miolo, só na beira aponta para fora, e quem cobre quem é meio sorteado.
 *   Larga, virada para fora e empilhada da beira para o meio, ela lia como pétala, e no vermelho de outono o tufo era
 *   uma rosa.
 * - A luz são três tons chapados em faixa, o lado do sol, o meio e o de baixo, e o recorte das folhas faz a passagem. Com o
 *   claro no centro ele voltava a ser flor.
 */
import { misturar, passoSuave, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { galhada, longeDoTrecho, type Trecho } from './_copasAbertasGalhos'
import { LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, texturaDaFolha, tomDaEscada, VOLTA, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

/** 0 = embaixo dos galhos, 1 = por cima deles, 2 = o mais alto. */
export type Andar = 0 | 1 | 2

export interface TufoPosto {
  /** A ordem dele na pintura, de baixo para cima. */
  readonly numero: number
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  /** Radianos. */
  readonly eixo: number
  readonly andar: Andar
  /** Do tronco para o tufo: é mais para lá que as folhas caem. */
  readonly fora: number
  /** Onde o galho dele termina. */
  readonly ponta: Ponto
  /** Quantos degraus de luz o lugar e o andar dele somam. */
  readonly luz: number
}

export interface CoresDaFolha {
  /** Para cada andar, a escada de tons do fundo entre as folhas à folha que pega sol. */
  readonly escadas: readonly [readonly Rgb[], readonly Rgb[], readonly Rgb[]]
  /** O tom para onde puxam as folhas do lado do sol. */
  readonly quente: Rgb
}

export interface FolhaDoTufo {
  readonly folha: Folha
  /** O meio dela. */
  readonly x: number
  readonly y: number
  /** De qual escada sai a cor: a do andar do tufo ou, em uma de cada cinco, a do vizinho. */
  readonly escada: Andar
  readonly tom: number
  readonly noSol: boolean
  readonly comSombra: boolean
  readonly semente: number
}

/** O comprimento da folha e o chão que ela cobre, em frações do raio da copa e do quadrado dele: iguais em todo tufo. */
export const FOLHA = 0.138
const CHAO_DA_FOLHA = 0.0084
/** A largura da folha, em fração do comprimento. */
const LARGURA = 0.66
/** Quanto (radianos, de ponta a ponta do sorteio) a folha foge do rumo dela no miolo e na beira. */
const SOLTA_NO_MIOLO = 2.2
const SOLTA_NA_BEIRA = 0.9
/** Os três tons do tufo na escada, e onde a luz passa de um para o outro. */
const TONS = [0.9, 2.2, 3.5] as const
const DO_ESCURO = -0.15
const DO_CLARO = 0.42
/** Quanto o sol puxa a folha para o tom quente. */
const DO_SOL = 0.3
/** Que parte das folhas toma a cor do andar vizinho: no outono, o laranja tem folha ferrugem e folha mostarda no meio. */
const DO_VIZINHO = 0.2
/** O raio da massa escura (fração do raio do tufo): maior, a roda dela aparecia entre as folhas da beira. */
const MASSA = 0.58
/** Quantas folhas de cima de cada tufo fazem sombra de verdade: uma por folha dobrava o tempo do desenho. */
const FOLHAS_COM_SOMBRA = 4
/** A folha bem dentro de um tufo que vai por cima (fração do raio dele) não entra. */
const ESCONDIDA = 0.66
/** O ângulo que espalha folhas sem formar roda nem fila. */
const ANGULO_DE_OURO = 2.39996

function aVolta(angulo: number): number {
  return angulo - Math.round(angulo / VOLTA) * VOLTA
}

/** O lugar de um ponto dentro do tufo, em raios dele: abaixo de 1, está dentro. */
export function dentroDoTufo(t: TufoPosto, x: number, y: number): number {
  const co = Math.cos(t.eixo)
  const si = Math.sin(t.eixo)
  const dx = x - t.x
  const dy = y - t.y
  return Math.hypot((dx * co + dy * si) / t.rx, (-dx * si + dy * co) / t.ry)
}

/** Uma folha com o meio em (x, y). */
export function folhaEm(x: number, y: number, rumo: number, comprimento: number, sorte: (k: number) => number): Folha {
  return {
    x: x - Math.cos(rumo) * comprimento * 0.5,
    y: y - Math.sin(rumo) * comprimento * 0.5,
    rumo,
    comprimento,
    largura: comprimento * (LARGURA - 0.08 + 0.16 * sorte(8)),
    curva: (sorte(9) - 0.5) * 0.4,
    bojo: 0.15,
    cheia: 0.35,
  }
}

/** A folha dobrada, com o pé escuro: é ele que a separa da folha de cima. */
export function texturaComPe(f: Folha): Textura {
  const dobrada = texturaDaFolha(f, 0.075, 0.05)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  return (u, v, x, y, p, s, escala) => {
    dobrada(u, v, x, y, p, s, escala)
    const t = ((x - f.x) * co + (y - f.y) * si) / f.comprimento
    s[3] -= 0.17 * (1 - passoSuave(0.15, 0.75, t))
  }
}

export interface MedidasDoTufo {
  readonly semente: number
  /** O raio da copa, em px do protótipo. */
  readonly raio: number
  /** Que parte das folhas sobrou: 1 no verão. */
  readonly cheio: number
}

/** As folhas de um tufo, da mais baixa para a mais alta. */
export function folhasDoTufo(m: MedidasDoTufo, t: TufoPosto, porCima: readonly TufoPosto[]): FolhaDoTufo[] {
  const sorte = sorteioDaPeca(m.semente, 7300 + t.numero * 41)
  const co = Math.cos(t.eixo)
  const si = Math.sin(t.eixo)
  const fases = [sorte(1, 1) * VOLTA, sorte(2, 1) * VOLTA, sorte(3, 1) * VOLTA]
  const n = Math.max(7, Math.round((m.cheio * Math.PI * t.rx * t.ry) / (CHAO_DA_FOLHA * m.raio * m.raio)))
  const postas = Array.from({ length: n }, (_, i) => {
    const q = Math.sqrt((i + 0.5) / n)
    const a = i * ANGULO_DE_OURO + fases[0] + (sorte(i, 3) - 0.5) * 0.5
    const torto = 1 + 0.1 * Math.sin(2 * a + fases[0]) + 0.08 * Math.sin(3 * a + fases[1]) + 0.05 * Math.sin(5 * a + fases[2])
    const ex = Math.cos(a) * t.rx * torto * q * 0.88
    const ey = Math.sin(a) * t.ry * torto * q * 0.88
    const nx = Math.cos(a) / t.rx
    const ny = Math.sin(a) / t.ry
    const normal = Math.atan2(nx * si + ny * co, nx * co - ny * si)
    const solta = sorte(i, 4) - 0.5
    const noMiolo = t.fora + solta * SOLTA_NO_MIOLO
    const paraALuz = (Math.cos(normal) * LUZ_X + Math.sin(normal) * LUZ_Y) * q
    const luz = paraALuz + 0.35 * (1 - q) + (sorte(i, 6) - 0.5) * 0.35
    const vizinho = sorte(i, 12)
    return {
      i,
      x: t.x + ex * co - ey * si,
      y: t.y + ex * si + ey * co,
      rumo: noMiolo + aVolta(normal + solta * SOLTA_NA_BEIRA - noMiolo) * passoSuave(0.5, 0.82, q),
      faixa: luz > DO_CLARO ? 2 : luz > DO_ESCURO ? 1 : 0,
      escada: Math.min(2, Math.max(0, t.andar + (vizinho < DO_VIZINHO / 2 ? -1 : vizinho > 1 - DO_VIZINHO / 2 ? 1 : 0))) as Andar,
      alto: 0.5 * (1 - q * q) + 0.45 * paraALuz + 0.5 * sorte(i, 5),
    }
  })
    .filter((f) => porCima.every((outro) => dentroDoTufo(outro, f.x, f.y) >= ESCONDIDA))
    .sort((a, b) => a.alto - b.alto)
  return postas.map(
    (f, ordem): FolhaDoTufo => ({
      folha: folhaEm(f.x, f.y, f.rumo, FOLHA * m.raio * (0.84 + 0.32 * sorte(f.i, 7)), (k) => sorte(f.i, k)),
      x: f.x,
      y: f.y,
      escada: f.escada,
      tom: t.luz + TONS[f.faixa],
      noSol: f.faixa === 2,
      comSombra: t.andar > 0 && ordem >= postas.length - FOLHAS_COM_SOMBRA,
      semente: 40 + t.numero * 60 + f.i,
    }),
  )
}

/** A massa escura por baixo das folhas: fecha os vãos do tufo e faz a sombra larga dele nos galhos e nos tufos de baixo. */
export function porMassa(c: ContextoDoCarimbo, cena: Cena, cores: CoresDaFolha, t: TufoPosto): void {
  cena.partes.push(
    c.peca(
      elipseGirada(t.x, t.y, t.rx * MASSA, t.ry * MASSA, t.eixo),
      { classe: 'folha', rgb: cores.escadas[t.andar][0] },
      { bisel: 0, contorno: 0, semente: 10 + t.numero, projeta: t.andar === 0 ? undefined : { dist: 12, forca: 0.42, suave: 6 } },
    ),
  )
}

/** `toque`: quanto o tufo inteiro puxa para o tom quente. */
export function porFolhas(c: ContextoDoCarimbo, cena: Cena, cores: CoresDaFolha, folhas: readonly FolhaDoTufo[], toque: number): void {
  for (const f of folhas) {
    porFolha(c, cena, f.folha, misturar(tomDaEscada(cores.escadas[f.escada], f.tom), cores.quente, f.noSol ? DO_SOL : toque), {
      bisel: 1.3,
      contorno: 0.13,
      semente: f.semente,
      textura: texturaComPe(f.folha),
      projeta: f.comSombra ? { dist: 2.4, forca: 0.24, suave: 1.6 } : undefined,
    })
  }
}

// ---------- a neve ----------

export interface NeveDaCopa {
  readonly neve: Rgb
  /** O degrau azulado da beira de baixo. */
  readonly sombra: Rgb
  /** Que parte do tufo a calota cobre, por andar; 0 = tufo sem neve. */
  readonly cobre: readonly [number, number, number]
  /** Quantos tufos levam neve, dos mais altos para os mais baixos. */
  readonly tufos: number
}

/** Quanto (fração do raio menor do tufo) a calota escorrega para a luz: embaixo sobra a beira verde. */
const PUXA_DA_NEVE = 0.14
/** Que parte das folhas da calota fura a neve. */
const FURAM = 0.24
/** A neve de uma folha, em frações do comprimento dela: o raio no pé, o raio na ponta e até onde ela vai. Fina e comprida, a calota lia como estrela. */
const PE_DA_NEVE = 0.4
const PONTA_DA_NEVE = 0.34
const COMPRIDA = 0.34
/** O miolo da calota, em fração do raio menor dela: fecha os vãos entre as folhas. */
const MIOLO_DA_NEVE = 0.68
/** Quantos px antes de se encontrarem a neve de duas folhas começa a se fundir. */
const EMENDA_DA_NEVE = 4
/** Os nós da tabela da calota em cada lado da célula: gorda, ela dispensa a malha fina do graveto. */
const NOS_DA_NEVE = 5
/** Quanto (px) o branco escorrega para a luz: o que sobra embaixo é o degrau azulado. */
const DEGRAU_DA_NEVE = 5.5
/** O plano do meio, entre o branco e o degrau: a largura dele (fração do raio menor do tufo) e quanto do azul ele leva. */
const PLANO_DO_MEIO = 0.42
const AZUL_DO_MEIO = 0.34
/** Quantas folhas aparecem por baixo da neve, a largura (px) do arco de cada uma e quanto do azul ele leva. */
const ARCOS = 5
const LARGURA_DO_ARCO = 2.4
const AZUL_DO_ARCO = 0.85

function trechoDaNeve(ax: number, ay: number, dx: number, dy: number, ra: number, afina: number, galho: number): Trecho {
  return { ax, ay, dx, dy, l2: dx * dx + dy * dy, ra, afina, galho, de: 0 }
}

/**
 * A calota de um tufo e as folhas que a furam. A beira é a das próprias folhas do tufo, engordadas e fundidas: em bolas ela
 * lia como nuvem presa na árvore, e com o contorno de cada folha, como pedra.
 */
export function porFolhasNevadas(c: ContextoDoCarimbo, cena: Cena, cores: CoresDaFolha, neve: NeveDaCopa, t: TufoPosto, folhas: readonly FolhaDoTufo[]): void {
  const cobre = neve.cobre[t.andar]
  const menor = Math.min(t.rx, t.ry)
  const px = LUZ_X * menor * PUXA_DA_NEVE
  const py = LUZ_Y * menor * PUXA_DA_NEVE
  const sorte = sorteioDaPeca(c.semente, 8100 + t.numero * 23)
  const cobertas = folhas.filter((f) => dentroDoTufo(t, f.x - px, f.y - py) < cobre)
  const furam = cobertas.filter((f) => sorte(f.semente, 22) < FURAM)

  const daFolha = cobertas.map((f, i): Trecho => {
    const L = f.folha.comprimento
    return trechoDaNeve(f.x - Math.cos(f.folha.rumo) * L * 0.3, f.y - Math.sin(f.folha.rumo) * L * 0.3, Math.cos(f.folha.rumo) * L * COMPRIDA, Math.sin(f.folha.rumo) * L * COMPRIDA, L * PE_DA_NEVE, L * (PONTA_DA_NEVE - PE_DA_NEVE), i + 1)
  })
  const meio = Math.max(1, t.rx - t.ry)
  const miolo = trechoDaNeve(t.x + px - Math.cos(t.eixo) * meio * 0.5, t.y + py - Math.sin(t.eixo) * meio * 0.5, Math.cos(t.eixo) * meio, Math.sin(t.eixo) * meio, menor * cobre * MIOLO_DA_NEVE, 0, 0)
  const { forma } = galhada([miolo, ...daFolha], EMENDA_DA_NEVE, NOS_DA_NEVE)
  const plano = menor * PLANO_DO_MEIO
  const comArco = daFolha.filter((_, i) => i % Math.max(1, Math.floor(daFolha.length / ARCOS)) === 0)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    let azul = Math.max(
      passoSuave(-0.6, 0.5, forma.d(x - LUZ_X * DEGRAU_DA_NEVE, y - LUZ_Y * DEGRAU_DA_NEVE)),
      AZUL_DO_MEIO * passoSuave(-0.6, 0.5, forma.d(x - LUZ_X * plano, y - LUZ_Y * plano)),
    )
    for (const folha of comArco) {
      if (azul >= AZUL_DO_ARCO) break
      const dentro = 1 - passoSuave(-0.5, 0.4, longeDoTrecho(folha, x, y))
      if (dentro > 0) azul = Math.max(azul, AZUL_DO_ARCO * dentro * passoSuave(-0.9, 0.7, longeDoTrecho(folha, x - LUZ_X * LARGURA_DO_ARCO, y - LUZ_Y * LARGURA_DO_ARCO)))
    }
    s[0] += (neve.sombra[0] - s[0]) * azul
    s[1] += (neve.sombra[1] - s[1]) * azul
    s[2] += (neve.sombra[2] - s[2]) * azul
  }

  // A folha com o pé, o meio e a ponta debaixo da neve não aparece: não entra.
  const aparece = (f: FolhaDoTufo): boolean => {
    const dx = f.x - f.folha.x
    const dy = f.y - f.folha.y
    return [0, 1, 2].some((k) => forma.d(f.folha.x + dx * k, f.folha.y + dy * k) > -1.5)
  }
  porFolhas(c, cena, cores, folhas.filter(aparece), 0)
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: neve.neve }, { bisel: 2.4, contorno: 0.05, luz: 0.06, semente: 5 + t.numero, textura }))
  porFolhas(c, cena, cores, furam, 0)
}
