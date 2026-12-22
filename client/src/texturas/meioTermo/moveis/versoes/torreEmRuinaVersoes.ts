/**
 * As VERSÕES da TORRE EM RUÍNA (22/12/2026, item 16 do goal): o meio arco, o alicerce baixo, a com hera e a com neve. A de
 * partida (o anel com um vão) é o `montarTorreEmRuina` de `../torreEmRuina.ts`.
 *
 * Cada uma tem a planta dela: o vão, a escada e o entulho mudam de lugar. Só trocar a hera pela neve em cima do mesmo anel
 * dava quatro vezes o mesmo carimbo.
 */
import { hash, limitar01, rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import type { Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { arcoDePedra, emGrade, neveEmManchas, rumoDe, VOLTA } from '../apoioDasTorresECabana'
import { LADO_DA_RUINA, musgo, naRuina, porAlicerce, porTorreEmRuina, type CorDoChao, type PlantaDaRuina, type TrocasDaRuina } from '../torreEmRuina'
import { folhasDaHaste, haste, porHaste, porHera, tonsDaHera, VERDE_DA_HERA, type FolhaDeHera } from '../../../../carimbos/pintados/_hera'
import type { ContextoDoCarimbo } from '../../../../carimbos/pintados/pintura'
import type { VersoesDesenhadas } from '.'

/** Desenha a ruína na régua dela e a leva para a pegada. */
const ruina = (q: PlantaDaRuina | ((c: ContextoDoMovel) => PlantaDaRuina), trocas?: TrocasDaRuina): MontarMovel => (c, cena) => {
  noTamanho(c, cena, [LADO_DA_RUINA, LADO_DA_RUINA], (nova) => porTorreEmRuina(c, nova, typeof q === 'function' ? q(c) : q, trocas))
}

// ---------- o meio arco ----------

/** De pé só a metade de cima; do resto sobrou o alicerce, com o entulho de tudo o que caiu. */
const MEIO_ARCO: PlantaDaRuina = {
  sem: 23,
  meio: [2, 4],
  raio: 122,
  vao: 1.42,
  abre: 1.62,
  alto: 64,
  escada: [3.5, 4.52, 5],
  piso: 0.44,
  derrama: 10,
  saia: 8,
  ralo: 0.1,
  alicerces: [[0.62, 1.36], [5.18, 5.6]],
  caidos: [
    [104, 0.1, 0.4, 10.5, 7.4, 9], [88, -0.16, -0.7, 9, 6.6, 8], [122, -0.12, 1.2, 8, 6, 7], [118, 0.3, 0.1, 7, 5, 6], [74, 0.26, 0.9, 7.6, 5.6, 7], [126, -0.42, -0.4, 8.6, 6, 7], [100, -0.4, 0.5, 6, 4.6, 5],
    [150, 0.72, 0.6, 8, 6, 7], [164, 0.86, -0.3, 5.6, 4.2, 5], [150, -0.92, -0.6, 8, 5.6, 7], [168, -0.8, 0.4, 5, 4, 4], [74, 1.5, 0.4, 9, 6.6, 8], [62, 1.72, 1.3, 6, 4.6, 5],
    [76, -1.5, -0.2, 8.6, 6, 7], [60, -1.36, 0.8, 5.6, 4.4, 5], [40, 0.62, 0.3, 6.4, 5, 5], [139, 1.74, 0.2, 6.4, 5, 6], [147, -1.86, 1, 6, 4.4, 5], [50, -0.72, 1.2, 5, 4, 4],
  ],
  lascas: [[102, 0.02, 26, 9], [72, 1.6, 16, 6], [76, -1.42, 16, 6], [150, -0.86, 14, 4]],
  tufos: [[108, 0.86, 8], [106, 1.3, 7], [108, -0.98, 7.5], [22, 1.2, 8], [58, -2.6, 7], [80, 2.4, 7], [134, 0.5, 7.5], [136, -1.4, 7], [60, 0.05, 6.5]],
  tabua: [40, -2.2, 2.3, 50],
  naPedra: musgo(23, 0.06),
}

// ---------- o alicerce ----------

const DE_CAPIM: CorDoChao = { terra: [rgb('#6d5743'), rgb('#87704f'), rgb('#9f8b65')], capim: rgb('#73824d'), quanto: 0.54 }

/** O que sobra quando levam as pedras embora: a planta da torre numa fiada gasta, com o capim por dentro. */
const ALICERCE: PlantaDaRuina = {
  sem: 37,
  meio: [0, 0],
  raio: 124,
  vao: 0.72,
  abre: 0.3,
  alto: 12,
  piso: 0.3,
  derrama: 0,
  saia: 7,
  ralo: 0.26,
  caidos: [
    [102, 0.52, 0.8, 9, 6.6, 7], [94, -0.46, -0.3, 7.6, 5.4, 6], [66, 2.5, 0.5, 8, 6, 6], [52, 2.76, 1.1, 5.4, 4.2, 4], [70, -2.1, 0.3, 7, 5, 5], [150, 0.02, 0.4, 7, 5, 6], [40, 0.3, -0.5, 6, 4.4, 4],
    [156, 1.66, 0.2, 6.6, 5, 5], [160, -1.5, 0.9, 7, 5, 5], [154, 3.1, -0.4, 6, 4.4, 5],
  ],
  lascas: [[116, 0.04, 16, 7], [70, 2.62, 14, 5], [30, -1.2, 18, 5]],
  tufos: [[108, 0.02, 8.5], [92, 1.2, 8], [90, 2, 7], [92, -1.1, 8], [88, -2.6, 7.5], [40, 1.7, 9], [24, -2.4, 8], [66, 0.5, 7], [58, -0.9, 7.5], [128, 2.5, 7], [140, -0.36, 7], [120, -2, 7]],
  cor: DE_CAPIM,
  naPedra: musgo(37, 0.16),
}

/** A parede inteira é a fiada baixa, sem os degraus da quebra. */
const paredeGasta: TrocasDaRuina['parede'] = (c, cena, q, tons) => porAlicerce(c, cena, q, tons, [q.abre, VOLTA - q.abre], q.alto, 0.13)

// ---------- a hera ----------

const COM_HERA: PlantaDaRuina = {
  sem: 53,
  meio: [-11, 6],
  raio: 121,
  vao: -0.3,
  abre: 0.44,
  alto: 67,
  escada: [0.62, 2.02, 6],
  piso: 0.5,
  derrama: 22,
  saia: 6,
  caidos: [
    [116, 0.1, 0.2, 10.5, 7.4, 9], [136, -0.14, -0.5, 9, 6.6, 8], [140, 0.26, 0.9, 8, 5.8, 7], [104, -0.26, 1.2, 7, 5.2, 6], [96, 0.32, -0.3, 6.4, 5, 6], [152, 0.06, 0.4, 5.6, 4.4, 5],
    [164, -0.62, 0.3, 8.6, 6.4, 7], [180, -0.56, 1, 5.4, 4, 4], [150, 1.04, -0.4, 8.4, 6, 7], [163, 1.14, 0.5, 5, 4, 4], [148, 2.66, 0.2, 7.6, 5.6, 6], [147, -2.02, 0.6, 7, 5, 6],
    [66, -0.2, 0.6, 8, 6, 7], [48, 0.5, -0.4, 6.6, 5, 5], [70, 1.24, 0.9, 7, 5, 6], [30, -1.6, 0.2, 5.4, 4.2, 4],
  ],
  lascas: [[126, 0.04, 22, 8], [72, 0.06, 18, 6], [162, -0.6, 12, 4]],
  tufos: [[80, 0.8, 8], [80, -1, 7.5], [80, 2.4, 8], [40, 2.9, 8], [132, 0.62, 7.5], [130, -0.74, 7], [133, 1.96, 7], [78, 3.3, 7]],
  tabua: [40, 1.9, 0.9, 52],
  naPedra: musgo(53, 0.2),
}

/** As touceiras: o rumo do meio dela a partir do vão, a meia largura (rad), quantas hastes e quantas folhas por cima. */
const TOUCEIRAS: readonly (readonly [number, number, number, number])[] = [[2.94, 0.46, 11, 20], [4.3, 0.2, 5, 9], [-1.02, 0.15, 4, 6]]
const FOLHA: readonly [number, number] = [8.9, 5.3]

/** A hera que tomou o alto da parede: cai pelos dois lados, mais para fora, e as folhas claras ficam em cima. */
function porHeraNaTorre(c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina): void {
  const carimbo: ContextoDoCarimbo = { giro: 0, semente: 3, peca: c.peca, g: c.g }
  // A haste corre por cima da parede: a sombra dela no chão, que o ajudante pinta, ninguém vê.
  const semSombra: Cena = { ...cena, sombras: [] }
  const meio = q.raio - 16
  const pilha: { folha: FolhaDeHera; tom: number; nova: number }[] = []
  TOUCEIRAS.forEach(([onde, meia, hastes, deCima], j) => {
    const h = (i: number, k: number): number => hash(i + j * 50, k, 4841)
    const fundo = arcoDePedra(q.meio[0], q.meio[1], meio - 13, meio + 14, q.vao + onde - meia, q.vao + onde + meia)
    cena.partes.push(
      c.peca(fundo, { classe: 'folha', rgb: VERDE_DA_HERA.escada[0] }, { bisel: 0, contorno: 0, suave: 3, semente: 2, projeta: { dist: 3, forca: 0.36, suave: 2.4 }, textura: (_u, _v, x, y, _p, s) => { s[5] = limitar01(1.3 + 3 * ruido(x * 0.12, y * 0.12)) } }),
    )
    for (let i = 0; i < hastes * 2; i += 1) {
      const paraFora = i % 2 === 0
      const t = ((Math.floor(i / 2) + 0.5 + (h(i, 1) - 0.5) * 0.8) / hastes) * 2 - 1
      const rumoDaqui = onde + t * meia
      const [x, y] = naRuina(q, meio + (paraFora ? 5 : -5), rumoDaqui)
      const rumo = q.vao + rumoDaqui + (paraFora ? 0 : Math.PI) + (paraFora ? t : -t) * 0.7 + (h(i, 2) - 0.5) * 0.7
      const comprimento = (paraFora ? 10 + 9 * h(i, 3) : 13 + 15 * h(i, 3)) * (1 - 0.35 * t * t)
      const ramo = haste({ x, y, rumo, comprimento, vira: (h(i, 4) - 0.5) * 1.1, treme: 0.6, numero: i + j * 40 })
      porHaste(carimbo, semSombra, ramo, VERDE_DA_HERA.haste, 0.6, 5 + i)
      for (const { folha, ponta } of folhasDaHaste(ramo, { feitio: 'tres', vao: [5.5, 6.7], tamanho: FOLHA, abre: 0.95, semente: i + j * 40 })) {
        pilha.push({ folha, tom: 2.8 - 1.7 * ponta + 1.6 * ruido(folha.x * 0.09, folha.y * 0.09), nova: ponta > 0.8 ? 0.4 : 0 })
      }
    }
    for (let i = 0; i < deCima; i += 1) {
      const t = ((i + h(i, 5)) / deCima) * 2 - 1
      const [x, y] = naRuina(q, meio + (h(i, 6) - 0.5) * 24, onde + t * meia * 0.96)
      pilha.push({ folha: { feitio: 'tres', x, y, rumo: Math.PI * 2 * h(i, 7), comprimento: FOLHA[0] * (0.9 + 0.4 * h(i, 8)), semente: 9000 + i + j * 40 }, tom: 3.6 + 1.6 * h(i, 9) + 1.6 * ruido(x * 0.08, y * 0.08), nova: 0 })
    }
  })
  pilha.sort((a, b) => a.tom - b.tom)
  pilha.forEach(({ folha, tom, nova }, i) => {
    porHera(carimbo, cena, folha, tonsDaHera(VERDE_DA_HERA, Math.round(tom * 2) / 2, nova), { fio: 0.5, alto: 0 })
    // Metade de baixo da pilha: a sombra dessas folhas cai em cima de outras já cobertas, e custava um décimo do desenho.
    const posta = i < pilha.length / 2 ? cena.partes.pop() : undefined
    if (posta !== undefined) cena.partes.push({ ...posta, projeta: undefined })
  })
}

// ---------- a neve ----------

const GELADA: CorDoChao = { terra: [rgb('#615447'), rgb('#7c6a58'), rgb('#958470')], capim: rgb('#7a7d5c'), quanto: 0.25 }

/** A neve pousada: placas no alto da parede, que deixam a pedra aparecer, e montes no chão, mais grossos à sombra dela. */
function comNeve(c: ContextoDoMovel): PlantaDaRuina {
  const luz = luzNaCoisa(c.giro, 0)
  const l = Math.hypot(luz[0], luz[1])
  const [ux, uy] = [luz[0] / l, luz[1] / l]
  const meio: Ponto = [10, -10]
  const raio = 121
  const naParede = neveEmManchas(71, -0.6, 0.85)
  const [vao, abre] = [2.42, 0.42]
  const dentro = raio - 33.6
  // O vento junta mais neve ao pé da parede, do lado de onde vem a luz; por fora dela o monte encosta e afina.
  const aoPe = (x: number, y: number): number => {
    const [dx, dy] = [x - meio[0], y - meio[1]]
    return 12 * limitar01(((dx * ux + dy * uy) / dentro) * 1.8 - 0.7) - 5.2 - 1.3 * Math.max(0, Math.sqrt(dx * dx + dy * dy) - raio + 1)
  }
  const noChao = neveEmManchas(83, aoPe, 1.25)
  // Em cima da parede ela recua da beira; na pedra caída, longe dela, é a mancha solta.
  const naPedra = (x: number, y: number): number => {
    const [dx, dy] = [x - meio[0], y - meio[1]]
    const r = Math.sqrt(dx * dx + dy * dy)
    const daBeira = Math.min(r - dentro, raio - r)
    const mancha = Math.min(naParede(x, y), (Math.abs(daBeira) - 3) * 1.4)
    if (daBeira <= 0 || mancha < -1) return mancha
    // As pontas do vão descem em pedras tortas, e nelas a neve não pousa.
    return Math.min(mancha, (Math.abs(((rumoDe(dy, dx) - vao + 3 * Math.PI) % VOLTA) - Math.PI) - abre) * r - 18)
  }
  return {
    sem: 71,
    meio,
    raio,
    vao,
    abre,
    alto: 67,
    escada: [5.4, 4, 6],
    piso: 0.56,
    derrama: 22,
    saia: 6,
    caidos: [
      [114, 0.1, 0.5, 10.5, 7.4, 9], [134, -0.12, -0.4, 9, 6.6, 8], [136, 0.3, 1, 8, 6, 7], [108, -0.28, 0.2, 7, 5, 6], [150, 0.08, 0.7, 6, 4.6, 5], [152, -0.32, -0.6, 7, 5, 6],
      [150, 1.06, 0.4, 8, 6, 7], [146, -1.02, -0.3, 8.6, 6, 7], [148, -0.82, 0.8, 5, 4, 4], [135, 2.7, 0.3, 7.6, 5.4, 6], [62, 0.16, 0.7, 8, 6, 7], [48, -0.6, -0.4, 6.4, 5, 5], [70, 1.2, 0.3, 7, 5, 6], [70, -1.4, 1, 6, 4.4, 5],
    ],
    lascas: [[126, 0.05, 22, 6], [74, 0.1, 16, 5]],
    tufos: [[80, 0.74, 7], [132, 0.7, 7], [134, -2.2, 6.5]],
    tabua: [36, -1.7, 1.2, 54],
    cor: GELADA,
    neve: { naPedra: emGrade(naPedra, LADO_DA_RUINA * 0.6), noChao: emGrade(noChao, LADO_DA_RUINA * 0.6) },
  }
}

export const versoesDaTorreEmRuina: VersoesDesenhadas = {
  meioArco: ruina(MEIO_ARCO),
  alicerce: ruina(ALICERCE, { parede: paredeGasta }),
  comHera: ruina(COM_HERA, { porCima: porHeraNaTorre }),
  comNeve: ruina(comNeve),
}
