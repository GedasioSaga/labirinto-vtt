/**
 * GRAMA DE LÂMINAS (22/12/2026): o chão inteiro de tufos de capim vistos de cima, sem vão e sem fileira. A grama de
 * antes tem tufinhos de 0,1 a 0,25 casa, que somem no mapa de batalha; aqui a lâmina tem de 0,35 a 0,6 casa e lê a 64 px
 * por casa. Como lê a 35% de zoom: um verde calmo, penteado em redemoinhos largos, sem nenhum tufo que chame o olho.
 *
 * O ladrilho tem 8 casas e é um TORO: cada tufo cai por sorteio com distância mínima, e a lâmina que passa da borda
 * entra do outro lado. O tufo é uma MECHA: as lâminas saem lado a lado, quase no mesmo rumo e com a mesma curva (de um
 * ponto só, em leque, o tufo lia como concha). O rumo segue um ruído largo, por isso o capim muda de lado a cada casa e
 * nunca faz listra. Cada ponto é pintado da lâmina de cima para a de baixo; a de cima faz uma sombra curta na de baixo
 * e as duas metades da lâmina têm luz diferente: nenhum risco de contorno. O contraste é baixo de propósito, para
 * ficha, nome e parede lerem por cima.
 */
import { empacotar, fbm, hash, limitar01, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { espalhar } from '../espalhar'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import type { DefinicaoDeTextura } from '../embutidas'

/** Lado do ladrilho em casas. */
const CASAS = 8

/** O capim de uma versão: as cores do pé à ponta e o tamanho. */
interface Capim {
  readonly fundo: Rgb
  /** O verde fundo que a lâmina de cima deixa na de baixo: escurecer a cor puxava a ponta para o bege. */
  readonly sombra: Rgb
  readonly pe: Rgb
  readonly meio: Rgb
  readonly ponta: Rgb
  /** Comprimento da lâmina em casas, da menor à maior. */
  readonly comprimento: readonly [number, number]
  /** Largura no bojo, em casas. */
  readonly largura: number
  /** Distância mínima entre dois tufos, em casas. */
  readonly espaco: number
  readonly semente: number
}

/** O verde do Campo que já existe (a cor média dele é #7dc267): as duas gramas têm de casar no mesmo mapa. */
const DE_DIA: Capim = {
  fundo: rgb('#62a757'),
  sombra: rgb('#589c50'),
  pe: rgb('#6fb35e'),
  meio: rgb('#7fc067'),
  ponta: rgb('#94cf7a'),
  comprimento: [0.4, 0.62],
  largura: 0.1,
  espaco: 0.21,
  semente: 8101,
}

/** A mesma receita da vida do Campo: o tom, a moita e o broto mudam pelo lugar no mapa, e nunca se repetem. */
const VIDA_DE_DIA: VidaDoChao = { tom: [9, 0, -13], luz: 0.012, moita: [-12, -10, -2], broto: [7, 6, 1], meio: rgb('#7bbd68'), ralo: 0.55 }

/** Campos de cada lâmina na tabela: pé (x, y), rumo (cos, sen), comprimento, meia largura, curva e tom. */
const CAMPOS = 8
/** Células por lado da grade de busca. */
const GRADE = 80
/** Quanto a borda da lâmina amacia, em casas: três texels do ladrilho de 1024. */
const MACIO = (CASAS / 1024) * 3
/** O vão entre as raízes vizinhas de uma mecha, em casas, e quanto ela abre (radianos, da primeira à última). */
const VAO_DAS_RAIZES = 0.042
const ABERTURA = 0.95
/** A sombra da lâmina de cima na de baixo: para onde ela cai (casas) e quanto ela puxa para o verde fundo. */
const SOMBRA_X = 0.022
const SOMBRA_Y = 0.017
const FORCA_DA_SOMBRA = 0.4
/** A luz, de cima à esquerda. */
const LUZ_X = -0.79
const LUZ_Y = -0.61

interface Gramado {
  readonly dados: Float64Array
  readonly baldes: readonly Int32Array[]
}

/** O rumo do capim no lugar: em volta das curvas de nível de um ruído largo, para fazer redemoinho. */
function rumoDoCapim(u: number, v: number, semente: number): number {
  const e = 1 / 256
  const gx = fbm(u + e, v, 5, 2, semente) - fbm(u - e, v, 5, 2, semente)
  const gy = fbm(u, v + e, 5, 2, semente) - fbm(u, v - e, 5, 2, semente)
  return Math.atan2(gx, -gy)
}

function plantar(c: Capim): Gramado {
  const espaco = c.espaco / CASAS
  const tufos = espalhar({
    semente: c.semente,
    dardos: 12000,
    grade: 32,
    raio: () => espaco / 2,
    fica: () => true,
    distanciaMinima: () => espaco,
  }).pontos
  const laminas: number[][] = []
  // Do tufo de cima para o de baixo: a ordem é sorteada, então a emenda não aparece.
  const ordem = tufos.map((_, i) => i).sort((a, b) => tufos[a].c - tufos[b].c)
  for (const i of ordem) {
    const t = tufos[i]
    const doTufo = (q: number): number => hash(i, q, c.semente + 3)
    const rumo = rumoDoCapim(t.x, t.y, c.semente + 1) + (doTufo(1) - 0.5) * 0.9
    const n = 5 + Math.floor(t.a * 3)
    const tamanho = c.comprimento[0] + (c.comprimento[1] - c.comprimento[0]) * t.b
    const curvaDoTufo = (doTufo(2) - 0.5) * 0.7
    const tomDoTufo = (doTufo(3) - 0.5) * 0.05
    // As do meio da mecha ficam por cima das de fora.
    const mecha = Array.from({ length: n }, (_, k) => k - (n - 1) / 2).sort((a, b) => Math.abs(a) - Math.abs(b))
    for (const k of mecha) {
      const sorte = (q: number): number => hash(i * 16 + Math.round(k * 2) + 8, q, c.semente + 2)
      const angulo = rumo + (k / n) * ABERTURA + (sorte(1) - 0.5) * 0.3
      const comprimento = tamanho * (1 - 0.32 * Math.abs(k / n) * 2) * (0.82 + 0.34 * sorte(2))
      const raiz = k * VAO_DAS_RAIZES
      laminas.push([
        t.x * CASAS - Math.cos(rumo) * tamanho * 0.4 - Math.sin(rumo) * raiz,
        t.y * CASAS - Math.sin(rumo) * tamanho * 0.4 + Math.cos(rumo) * raiz,
        Math.cos(angulo),
        Math.sin(angulo),
        comprimento,
        (c.largura / 2) * (0.75 + 0.45 * sorte(3)),
        curvaDoTufo + (k / n) * 0.35 + (sorte(4) - 0.5) * 0.2,
        tomDoTufo + (sorte(5) - 0.5) * 0.06 + 0.02 * (Math.cos(angulo) * LUZ_X + Math.sin(angulo) * LUZ_Y),
      ])
    }
  }
  const baldes: number[][] = Array.from({ length: GRADE * GRADE }, () => [])
  laminas.forEach(([x, y, co, si, L, M, curva], k) => {
    // A caixa da lâmina: o pé, a ponta e o meio, com a largura e a sombra.
    const xs: number[] = []
    const ys: number[] = []
    for (const t of [0, 0.35, 0.7, 1]) {
      const lado = curva * L * t * t
      xs.push(x + co * t * L - si * lado)
      ys.push(y + si * t * L + co * lado)
    }
    const folga = M + 0.02
    const x0 = Math.floor(((Math.min(...xs) - folga) / CASAS) * GRADE)
    const x1 = Math.floor(((Math.max(...xs) + folga + SOMBRA_X) / CASAS) * GRADE)
    const y0 = Math.floor(((Math.min(...ys) - folga) / CASAS) * GRADE)
    const y1 = Math.floor(((Math.max(...ys) + folga + SOMBRA_Y) / CASAS) * GRADE)
    for (let cy = y0; cy <= y1; cy += 1) {
      const linha = (((cy % GRADE) + GRADE) % GRADE) * GRADE
      for (let cx = x0; cx <= x1; cx += 1) baldes[linha + (((cx % GRADE) + GRADE) % GRADE)].push(k)
    }
  })
  return { dados: Float64Array.from(laminas.flat()), baldes: baldes.map((b) => Int32Array.from(b)) }
}

/** O que `medir` acha: a distância com sinal à borda, a fração do comprimento e o lado (com sinal, em meias larguras). */
const MEDIDA = new Float64Array(3)

/** A distância do ponto (dx, dy, a partir do pé) à lâmina que começa em `o` na tabela. */
function medir(d: Float64Array, o: number, dx: number, dy: number): void {
  const co = d[o + 2]
  const si = d[o + 3]
  const L = d[o + 4]
  const curva = d[o + 6]
  const u = dx * co + dy * si
  const t = u <= 0 ? 0 : u >= L ? 1 : u / L
  const e = -dx * si + dy * co - curva * L * t * t
  // Bojo perto do pé e ponta fina.
  const s = t + 0.5 * t * (1 - t)
  const w = d[o + 5] * 4 * s * (1 - s)
  const fora = u < 0 ? -u : u > L ? u - L : 0
  MEDIDA[0] = fora > 0 ? Math.hypot(fora, e) : (Math.abs(e) - w) / Math.sqrt(1 + 4 * curva * curva * t * t)
  MEDIDA[1] = t
  MEDIDA[2] = e / (w || 1e-9)
}

function naVolta(d: number): number {
  return d - Math.round(d / CASAS) * CASAS
}

/** A cor do ponto: as lâminas de cima para baixo, cada uma cobrindo o que sobra, e o fundo no fim. */
function capim(c: Capim): (u: number, v: number) => number {
  let gramado: Gramado | null = null
  return (u, v) => {
    gramado ??= plantar(c)
    const { dados, baldes } = gramado
    const x = (u - Math.floor(u)) * CASAS
    const y = (v - Math.floor(v)) * CASAS
    const balde = baldes[Math.min(GRADE - 1, Math.floor((y / CASAS) * GRADE)) * GRADE + Math.min(GRADE - 1, Math.floor((x / CASAS) * GRADE))]
    let resta = 1
    let sombra = 0
    let r = 0
    let g = 0
    let b = 0
    for (const k of balde) {
      const o = k * CAMPOS
      const dx = naVolta(x - dados[o])
      const dy = naVolta(y - dados[o + 1])
      medir(dados, o, dx, dy)
      const cobre = limitar01(0.5 - MEDIDA[0] / MACIO)
      if (cobre > 0) {
        const t = MEDIDA[1]
        // Três tons do pé à ponta, em passagem larga: o pé fica no escuro da mecha.
        const clara = t < 0.5 ? misturar(c.pe, c.meio, passoSuave(0.08, 0.5, t)) : misturar(c.meio, c.ponta, passoSuave(0.5, 1, t))
        const cor = misturar(clara, c.sombra, sombra)
        // A lâmina dobrada: a metade que olha para a luz clareia um nada, a outra escurece.
        const dobra = Math.max(-1, Math.min(1, MEDIDA[2] * 1.6)) * (-dados[o + 3] * LUZ_X + dados[o + 2] * LUZ_Y) * 0.028
        const f = (1 + dados[o + 7] + dobra) * resta * cobre
        r += cor[0] * f
        g += cor[1] * f
        b += cor[2] * f
        resta *= 1 - cobre
        if (resta < 0.02) break
      }
      medir(dados, o, dx - SOMBRA_X, dy - SOMBRA_Y)
      // Só a sombra mais forte vale: somadas, as das mechas de cima faziam riscos escuros.
      sombra = Math.max(sombra, FORCA_DA_SOMBRA * passoSuave(0.02, -0.02, MEDIDA[0]))
    }
    const fundo = misturar(c.fundo, c.sombra, sombra)
    const grao = 1 + (valor(u * 512, v * 512, 512, c.semente + 5) - 0.5) * 0.012
    return empacotar([(r + fundo[0] * resta) * grao, (g + fundo[1] * resta) * grao, (b + fundo[2] * resta) * grao])
  }
}

export const texturaGramaDeLaminas = capim(DE_DIA)

/** Como ela entra no catálogo (`embutidas.ts`): uma forma do Campo. */
export const textura: DefinicaoDeTextura = {
  id: 'grama-de-laminas',
  nome: 'Campo',
  escala: 64,
  casas: CASAS,
  lado: 1024,
  forma: { grupo: 'grama', nome: 'De lâminas' },
  cor: texturaGramaDeLaminas,
  vida: VIDA_DE_DIA,
}
