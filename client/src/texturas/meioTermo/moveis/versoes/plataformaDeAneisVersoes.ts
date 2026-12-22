/**
 * As VERSÕES da PLATAFORMA REDONDA DE ANÉIS (22/12/2026, item 16 do goal): os três degraus, a gasta, a ruína, a da hera e a da
 * neve. A versão de partida (dois anéis largos, inteira) é o `montarPlataformaDeAneis` de `../plataformaDeAneis.ts`.
 *
 * O que muda de uma para a outra se vê de longe: a rachadura em Y corta a plataforma de fora a fora, a ruína perde uma fatia
 * da silhueta, a hera sobe por dois lados e a neve cobre o miolo e o pé de cada degrau.
 */
import { hash } from '../../../ruido'
import { ruido, type Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import type { Forma, Ponto } from '../formas'
import { mancha } from '../apoioDosCaixotes'
import { limitar } from '../apoioDosArcosDePedra'
import { bloco, porPedraCaida, porPedrisco, tonsDaRuina } from '../apoioDaRuinaDePedra'
import type { Risco } from '../apoioDosLivrosEPapeis'
import { naTela } from '../pilhaDeFatias'
import {
  acharNoAnel,
  desenharNaTela,
  LUZ_X,
  LUZ_Y,
  naMalha,
  NO_ANEL,
  porManto,
  porTouceiras,
  rachar,
  sombrear,
  TERRA,
  VOLTA,
  type Anel,
  type Touceira,
} from '../apoioDasPlataformasRedondas'
import { DOIS_ANEIS, levantarPlataforma, plantaDosAneis, type Extras, type Fatia, type FeitioDosAneis, type PlantaDeAneis } from '../plataformaDeAneis'
import type { VersoesDesenhadas } from '.'

/** O raio (px) da plataforma de quatro casas: as medidas escritas aqui embaixo são dela. */
const RAIO_CHEIO = 106
const LUZ: Ponto = [LUZ_X, LUZ_Y]

type DepoisDela = (t: ContextoDoMovel, tela: Cena, q: PlantaDeAneis, forma: Forma) => void

/** Uma versão: o feitio dos anéis, o que a pintura leva a mais e o que se põe em volta e em cima da plataforma. */
function versao(f: FeitioDosAneis, extras: (t: ContextoDoMovel, q: PlantaDeAneis) => Extras = () => ({}), depois?: DepoisDela): MontarMovel {
  return (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDosAneis(t, quartos, f)
      const forma = levantarPlataforma(t, tela, q, extras(t, q))
      depois?.(t, tela, q, forma)
    })
}

/** Um ponto escrito na plataforma de quatro casas, levado ao tamanho e ao giro desta (px a partir do meio dela). */
function noTamanhoDela(q: PlantaDeAneis, [x, y]: Ponto): Ponto {
  const [tx, ty] = naTela(x, y, q.quartos)
  const k = q.R / RAIO_CHEIO
  return [tx * k * q.ex, ty * k * q.ey]
}

// ---------- a gasta ----------

/** Os três braços do Y, de perto do meio até a beira. */
const BRACOS: readonly (readonly Ponto[])[] = [
  [[3, -5], [-3, -18], [6, -31], [1, -47], [10, -62], [5, -82], [14, -110]],
  [[3, -5], [16, 3], [26, 17], [43, 20], [54, 36], [73, 41], [92, 62]],
  [[3, -5], [-11, 3], [-23, 1], [-37, 15], [-53, 13], [-71, 30], [-101, 37]],
]
/** As rachas finas de uma pedra só. */
const FINAS: readonly (readonly Ponto[])[] = [
  [[26, 17], [24, 29], [30, 41]],
  [[-37, 15], [-33, 27], [-39, 36]],
  [[6, -31], [19, -36], [27, -46]],
  [[62, -58], [70, -66], [68, -80]],
  [[-58, 66], [-66, 74], [-64, 88]],
]
/** Meia largura da rachadura no meio e o lábio claro dela. */
const MEIA_RACHADURA = 1.7

function rachaduraEmY(t: ContextoDoMovel, q: PlantaDeAneis): Risco {
  const tons = tonsDaRuina(t.m.pedra)
  const levar = (pontos: readonly Ponto[]): Ponto[] => pontos.map((p) => noTamanhoDela(q, p))
  return rachar([...BRACOS.map((b) => ({ pontos: levar(b), m: MEIA_RACHADURA, labio: 0.24 })), ...FINAS.map((f) => ({ pontos: levar(f), m: 0.6, labio: 0.15 }))], LUZ, tons)
}

// ---------- a ruína ----------

/** As pedras que caíram, a partir da pedra em que o rumo cai. */
function fatiaDe(anel: Anel, rumo: number, quantas: number): Fatia {
  acharNoAnel(anel, rumo)
  const n = anel.juntas.length - 1
  const fim = NO_ANEL.k + quantas
  return { de: anel.de, a0: anel.juntas[NO_ANEL.k], a1: fim <= n ? anel.juntas[fim] : anel.juntas[fim - n] + VOLTA }
}

/** O meio da fatia, no objeto: embaixo à direita. */
const RUMO_DA_FATIA = 0.42
/** Os seis blocos: onde (px, a partir do meio), o giro e os meios lados. */
const CAIDOS: readonly (readonly [number, number, number, number, number])[] = [
  [61, 47, 0.42, 13, 9.4],
  [44, 76, 1.2, 12, 8.8],
  [87, 73, -0.38, 11.4, 8.6],
  [70, 97, 0.85, 10, 7.6],
  [97, 45, 0.1, 7.6, 5.6],
  [96, 98, 0.5, 6.6, 5],
]

function fatiasDaRuina(q: PlantaDeAneis): Fatia[] {
  const rumo = RUMO_DA_FATIA + (q.quartos * Math.PI) / 2
  const deFora = q.aneis[q.aneis.length - 1]
  const fatias = [fatiaDe(deFora, rumo - 0.12, Math.max(2, Math.round((deFora.juntas.length - 1) * 0.2)))]
  if (q.aneis.length > 1) fatias.push(fatiaDe(q.aneis[q.aneis.length - 2], rumo + 0.25, 1))
  return fatias
}

/** Até onde a sombra do que ficou de pé cai na terra, e a borda mole dela (px). */
const SOMBRA_NA_TERRA = 4.2
const BORDA_DA_SOMBRA = 2.2

/**
 * A cama de terra que aparece onde a pedra saiu: sem ela, a fatia lia como um corte limpo no chão do mapa. A sombra da quebra
 * é pintada nela: projetada pela plataforma, a conta era feita na peça inteira.
 */
const camaDeTerra: DepoisDela = (t, tela, q, forma) => {
  const [fora] = fatiasDaRuina(q)
  const pontos: Ponto[] = []
  const passos = 13
  for (let i = 0; i <= passos; i += 1) {
    const a = fora.a0 - 0.1 + ((fora.a1 - fora.a0 + 0.2) * i) / passos
    const r = q.R * (0.9 + 0.11 * hash(i, 3, 4971))
    pontos.push([q.cx + Math.cos(a) * r * q.ex, q.cy + Math.sin(a) * r * q.ey + q.face])
  }
  const deDentro = q.aneis.length > 1 ? q.miolo * 0.9 : fora.de * 0.9
  for (let i = passos; i >= 0; i -= 1) {
    const a = fora.a0 - 0.1 + ((fora.a1 - fora.a0 + 0.2) * i) / passos
    pontos.push([q.cx + Math.cos(a) * deDentro * q.ex, q.cy + Math.sin(a) * deDentro * q.ey])
  }
  // Por baixo de tudo.
  tela.partes.unshift(
    t.peca(naMalha(mancha(pontos), 1.8), { classe: 'liso', rgb: TERRA }, {
      bisel: 0,
      contorno: 0.1,
      suave: 1.6,
      semente: 5,
      textura: (_u, _v, x, y, _p, s) => {
        s[3] += 0.05 + ruido(x * 0.1 + 4, y * 0.1) * 0.26 + ruido(x * 0.42, y * 0.42 + 7) * 0.2 + (hash(Math.floor(x * 0.9), Math.floor(y * 0.9), 4973) > 0.93 ? 0.16 : 0)
        sombrear(s, 0.42 * limitar(0.5 - forma.d(x + LUZ_X * SOMBRA_NA_TERRA, y + LUZ_Y * SOMBRA_NA_TERRA) / (2 * BORDA_DA_SOMBRA), 0, 1))
      },
    }),
  )
}

const caidosDaRuina: DepoisDela = (t, tela, q, forma) => {
  camaDeTerra(t, tela, q, forma)
  const tons = tonsDaRuina(t.m.pedra)
  const k = Math.min(1.15, q.R / RAIO_CHEIO)
  const caidos = CAIDOS.map(([x, y, ang, a, b], i) => {
    const [px, py] = noTamanhoDela(q, [x, y])
    return { x: q.cx + px, y: q.cy + py, ang: ang + (q.quartos * Math.PI) / 2, a: a * k, b: b * k, sem: 830 + i * 7 }
  }).sort((a, b) => a.y - b.y)
  porPedrisco(t, tela, caidos.map((p) => [p.x + 3, p.y + 2, p.a + 7, 6] as const), tons, 860)
  for (const p of caidos) {
    porPedraCaida(t, tela, {
      ...p,
      pontos: bloco(p.a, p.b, p.sem, 1.5),
      tons,
      mat: t.m.pedra,
      alto: 7.5 * k + 1,
      tom: 0.94 + 0.12 * hash(p.sem, 2, 4972),
      chanfro: 2,
      canto: 1.4,
      roida: 0.8,
      lascas: [{ x: p.a * 0.94, y: (p.sem % 2 === 0 ? 1 : -1) * p.b * 0.94, rumo: (p.sem % 2 === 0 ? 1 : -1) * 0.8, meia: p.b * 0.7, fundo: p.b * 0.5 }],
      projeta: { dist: 3.6, forca: 0.44, suave: 1.7 },
    })
  }
  porTouceiras(t, tela, [touceira(q, 2.75, 0.97, 17, 40, 9, 12, 3)])
}

// ---------- a hera ----------

/** Uma touceira na beira: o rumo dela a partir do meio, a fração do raio, e as medidas (px). Ela avança para o miolo. */
function touceira(q: PlantaDeAneis, rumo: number, longe: number, meia: number, alcance: number, hastes: number, deCima: number, sem: number): Touceira {
  const a = rumo + (q.quartos * Math.PI) / 2
  const k = Math.min(1.2, Math.max(0.5, q.R / RAIO_CHEIO))
  return { x: q.cx + Math.cos(a) * q.R * longe * q.ex, y: q.cy + Math.sin(a) * q.R * longe * q.ey, rumo: a + Math.PI, meia: meia * k, alcance: alcance * k, hastes, deCima, sem }
}

const comHera: DepoisDela = (t, tela, q) =>
  porTouceiras(t, tela, [touceira(q, 2.5, 0.93, 34, 58, 15, 26, 11), touceira(q, 3.5, 0.96, 15, 30, 6, 9, 12), touceira(q, -0.55, 0.95, 21, 38, 9, 13, 13), touceira(q, 1.25, 0.97, 9, 17, 4, 5, 14)])

// ---------- a neve ----------

/** O que a quina tem de pedra à mostra (px). */
const QUINA_LIMPA = 3.6

const comNeve: DepoisDela = (t, tela, q) => {
  const raios = [q.miolo, ...q.aneis.map((a) => a.ate)]
  const sem = 23 + q.sem
  porManto(
    t,
    tela,
    [q.cx - q.R * q.ex, q.cy - q.R * q.ey, q.cx + q.R * q.ex, q.cy + q.R * q.ey],
    (x, y) => {
      const px = (x - q.cx) / q.ex
      const py = (y - q.cy) / q.ey
      const r = Math.hypot(px, py)
      const onda = 6 * ruido(x * 0.075 + sem, y * 0.075) + 1.5 * ruido(x * 0.2, y * 0.2 + sem)
      if (r < q.miolo) {
        // No miolo, um manto só, comido do lado da sombra.
        const naLuz = (px * LUZ_X + py * LUZ_Y) / q.miolo
        return Math.min(q.miolo - QUINA_LIMPA - r + 0.5 * onda, q.miolo * 0.78 - r + 12 * naLuz + 1.7 * onda)
      }
      let i = 1
      while (i < raios.length && r > raios[i]) i += 1
      if (i === raios.length) return -9
      const dentro = r - raios[i - 1] - 0.8 - q.degrau * Math.max(0, py / r)
      const larga = raios[i] - raios[i - 1]
      // A neve se junta no pé do degrau de cima e rareia para a quina; onde o ruído é baixo, a pedra fica limpa.
      const cobre = larga * (0.72 + 2.1 * ruido(x * 0.032 + sem * 1.7, y * 0.032 + i * 5.3)) + 1.3 * onda
      return Math.min(dentro, cobre - dentro, raios[i] - QUINA_LIMPA - r + 0.6 * onda)
    },
    2.4,
    91,
  )
}

// ---------- as versões ----------

const TRES_DEGRAUS: FeitioDosAneis = { largura: 20.4, pedra: 45, minimo: 3, degrau: 4.8, sem: 171 }

export const versoesDaPlataformaDeAneis: VersoesDesenhadas = {
  tresDegraus: versao(TRES_DEGRAUS),
  gasta: versao({ ...DOIS_ANEIS, sem: 212, gasto: 1 }, (t, q) => ({ riscos: [rachaduraEmY(t, q)], musgo: 0.2 })),
  emRuina: versao({ ...DOIS_ANEIS, sem: 318, gasto: 0.8 }, (_t, q) => ({ fatias: fatiasDaRuina(q), musgo: 0.62 }), caidosDaRuina),
  comHera: versao({ ...DOIS_ANEIS, sem: 433, gasto: 0.3 }, () => ({ musgo: 0.42 }), comHera),
  comNeve: versao({ ...DOIS_ANEIS, sem: 547, gasto: 0.2 }, undefined, comNeve),
}
