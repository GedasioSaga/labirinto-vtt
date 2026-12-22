/**
 * ESTEIRA DE BARCO (22/12/2026): o rastro de espuma que o barco deixa na água, visto de cima. Fica embaixo dele e diz para
 * que lado ele anda. Serve em mar, rio e lago.
 *
 * Como lê a 25% de zoom: uma folha comprida e clara, larga perto do barco e em ponta atrás, com a beira em gomos.
 *
 * TEM LADO CERTO: sem giro o barco está à direita e a ponta corre para a esquerda. O carimbo vira com o giro, em oito rumos.
 *
 * Por que é assim: a água revolvida é turquesa clara no meio, e a espuma se junta nas duas beiras, onde a onda do casco
 * quebra. A espuma é um monte de gomos (`porGomos`) medido numa grade só: onde um encosta no outro fica um vinco, que é o
 * que a faz ler como espuma, e não como mancha. Cada gomo tem um rabo para trás, e é ele que diz para onde o barco vai.
 * Perto do barco eles se tocam; atrás, a esteira se desfaz em flocos soltos.
 * Tudo é meio transparente e claro, sem linha escura nem sombra: quem dá o tom é a água que está embaixo.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { campo } from '../../texturas/meioTermo/moveis/apoioDoBarcoENavio'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56

const ESPUMA = rgb('#cfe6ea')
const CRISTA = rgb('#eaf2f0')
const TURQUESA = rgb('#9fd0cf')

type Sorte = ReturnType<typeof sorteioDaPeca>

// ---------- o rastro ----------

interface Jeito {
  readonly casas: number
  /** O comprimento e a largura no lugar mais cheio, em casas. */
  readonly comprida: number
  readonly larga: number
  /** O raio da curva do barco, em casas; ausente = ele anda reto. */
  readonly curva?: number
  readonly salto: number
}

/** Um ponto do rastro: quanto já se andou para trás do barco (0 a 1) e os px para o lado. */
interface NoRastro {
  s: number
  v: number
}

interface Rastro {
  readonly comprido: number
  /** Meia largura, em px, em `s`, no lado dado (-1 ou 1). */
  meia(s: number, lado: number): number
  /** Do rastro para a peça, sem giro, e de volta. */
  em(s: number, v: number): Ponto
  ler(x: number, y: number, saida: NoRastro): void
}

/** Onde a esteira é mais larga e quanto dessa largura ela já tem ao sair do casco. */
const LUGAR_MAIS_LARGO = 0.34
const LARGURA_NO_CASCO = 0.4

function novoRastro({ comprida, larga, curva }: Jeito, sorte: Sorte): Rastro {
  const comprido = comprida * PX
  // Nenhuma sai certinha: um lado abre mais que o outro, e o rastro serpenteia de leve.
  const cheio = [-1, 1].map((_, i) => (larga / 2) * PX * (0.86 + 0.14 * sorte(i, 1)))
  const balanca = 0.075 * larga * PX * (sorte(0, 2) < 0.5 ? -1 : 1) * (0.5 + 0.5 * sorte(0, 3))
  const meio = (s: number): number => balanca * Math.sin(s * 5.2 + sorte(0, 4) * 2) * passoSuave(0, 0.4, s)
  const meia = (s: number, lado: number): number => {
    const w = s < LUGAR_MAIS_LARGO ? LARGURA_NO_CASCO + (1 - LARGURA_NO_CASCO) * Math.sin((Math.PI / 2) * Math.max(0, s / LUGAR_MAIS_LARGO)) ** 0.9 : Math.max(0, 1 - ((s - LUGAR_MAIS_LARGO) / (1 - LUGAR_MAIS_LARGO)) ** 1.45)
    return cheio[lado < 0 ? 0 : 1] * w
  }
  if (curva === undefined) {
    const doBarco = comprido / 2
    return {
      comprido,
      meia,
      em: (s, v) => [doBarco - s * comprido, v + meio(s)],
      ler: (x, y, saida) => {
        saida.s = (doBarco - x) / comprido
        saida.v = y - meio(saida.s)
      },
    }
  }
  const raio = curva * PX
  const volta = comprido / raio
  // O meio da peça fica no meio da caixa da curva.
  const [bx, by] = [(raio * Math.sin(volta)) / 2, -(raio * (1 - Math.cos(volta))) / 2]
  return {
    comprido,
    meia,
    em: (s, v) => {
      const a = s * volta
      const r = raio - v - meio(s)
      return [bx - r * Math.sin(a), by + raio - r * Math.cos(a)]
    },
    ler: (x, y, saida) => {
      const [dx, dy] = [bx - x, by + raio - y]
      saida.s = Math.atan2(dx, dy) / volta
      saida.v = raio - Math.hypot(dx, dy) - meio(saida.s)
    },
  }
}

// ---------- os gomos ----------

/** Um floco redondo de espuma, na peça sem giro: o meio, o raio (px) e a força. */
interface Gomo {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly forca: number
}

/** De quantos em quantos px a malha sorteia um floco, em fração da largura da esteira, e o menor passo. */
const PASSO_DOS_GOMOS = 0.058
const MENOR_PASSO = 4.4
const MENOR_FLOCO = 1.3
/** Quanto da meia largura a espuma da beira ocupa perto do barco e na ponta. */
const FAIXA_NO_BARCO = 0.44
const FAIXA_NA_PONTA = 0.26

/** A chance de haver espuma em `s`, a `q` da beira (0 = o meio, 1 = a beira). */
function chanceDeEspuma(s: number, q: number, desfaz: number): number {
  const faixa = FAIXA_NO_BARCO + (FAIXA_NA_PONTA - FAIXA_NO_BARCO) * s
  const naBeira = passoSuave(1 - faixa * 1.25, 1 - faixa * 0.35, q) * (1 - 0.35 * s)
  // Atrás da popa a água só ferve, em flocos soltos: a boca fica aberta para o lado do barco. Fechada de espuma, a esteira
  // lia como concha, e não dizia para onde ele vai.
  const naPopa = 0.3 * passoSuave(0.02, 0.06, s) * passoSuave(0.24, 0.1, s)
  return Math.max(naBeira, naPopa) * passoSuave(0.05 * (1 - q * q) - 0.01, 0.05 * (1 - q * q) + 0.012, s) * (1 - 0.62 * passoSuave(desfaz - 0.12, desfaz + 0.34, s))
}

/**
 * A espuma toda: uma malha de flocos que anda com o rastro, cada um com um rabo que fica para trás. Numa fila só, ao longo
 * da beira, os flocos liam como um colar de contas.
 */
function porGomos(rastro: Rastro, larga: number, sorte: Sorte, desfaz: number): Gomo[] {
  const gomos: Gomo[] = []
  const passo = Math.max(MENOR_PASSO, larga * PX * PASSO_DOS_GOMOS)
  const fileiras = Math.floor(rastro.comprido / passo)
  for (let i = 0; i < fileiras; i += 1) for (const lado of [-1, 1]) {
    const colunas = Math.ceil(rastro.meia((i + 0.5) / fileiras, lado) / passo)
    for (let j = 0; j < colunas; j += 1) {
      const n = i * 128 + j * 2 + (lado < 0 ? 0 : 1)
      const s = (i + 0.5 + 0.9 * (sorte(n, 11) - 0.5)) / fileiras
      const meia = rastro.meia(s, lado)
      const v = Math.min(meia, (j + 0.5 + 0.9 * (sorte(n, 12) - 0.5)) * passo)
      if (meia < 1) continue
      const chance = chanceDeEspuma(s, v / meia, desfaz)
      if (sorte(n, 13) > chance * 1.25) continue
      const r = Math.max(MENOR_FLOCO, passo * (0.46 + 0.9 * sorte(n, 14) ** 2) * (0.5 + 0.55 * chance) * (1 - 0.42 * s))
      const forca = (0.62 + 0.38 * chance) * (1 - 0.35 * s)
      const [x, y] = rastro.em(s, lado * v)
      gomos.push({ x, y, r, forca })
      // O rabo: o floco menor que ficou para trás, puxado para o meio.
      const [px, py] = rastro.em(s + (r * 1.15) / rastro.comprido, lado * (v - r * 0.3))
      gomos.push({ x: px, y: py, r: Math.max(MENOR_FLOCO * 0.8, r * 0.6), forca: forca * 0.8 })
    }
  }
  return gomos
}

/** Flocos miúdos largados no meio do rastro e para fora da ponta. */
function flocosSoltos(rastro: Rastro, larga: number, sorte: Sorte): Gomo[] {
  return Array.from({ length: 26 }, (_, i): Gomo => {
    const s = 0.12 + 0.84 * sorte(i, 31)
    const lado = sorte(i, 32) < 0.5 ? -1 : 1
    const [x, y] = rastro.em(s, lado * (rastro.meia(s, lado) + 3) * (0.2 + 0.95 * sorte(i, 33)))
    return { x, y, r: Math.max(MENOR_FLOCO, larga * PX * (0.008 + 0.014 * sorte(i, 34) ** 2)), forca: 0.7 - 0.3 * s }
  })
}

// ---------- a pintura ----------

const PASSO_DA_GRADE = 1.1
/** A força da espuma na crista e no corpo, a dos fios de espuma no meio e a da água turquesa. */
const FORCA_DA_CRISTA = 0.61
const FORCA_DO_CORPO = 0.45
const FORCA_DO_FIO = 0.34
const FORCA_DO_MEIO = 0.36
/** De quantos px a luz mede a subida do gomo: curto, cada floco virava papel amassado. */
const PASSO_DA_LUZ = 1.9
/** Quanto a beira do gomo treme, em fração do raio dele. */
const TREME = 0.2

/** O relevo da espuma (0 a 1, cada gomo uma meia bola) e a força dela, medidos uma vez numa grade. */
function medirEspuma(gomos: readonly Gomo[], [x0, y0, x1, y1]: readonly [number, number, number, number]): { readonly relevo: (x: number, y: number) => number; readonly forca: (x: number, y: number) => number } {
  const W = Math.ceil((x1 - x0) / PASSO_DA_GRADE) + 2
  const H = Math.ceil((y1 - y0) / PASSO_DA_GRADE) + 2
  const relevo = new Float32Array(W * H)
  const forca = new Float32Array(W * H)
  const no = (v: number, de: number, teto: number): number => Math.min(teto, Math.max(0, Math.round((v - de) / PASSO_DA_GRADE)))
  for (const { x, y, r, forca: quanto } of gomos) {
    const alcance = r * (1 + TREME)
    const [de, ate, cima, baixo] = [no(x - alcance, x0, W - 1), no(x + alcance, x0, W - 1), no(y - alcance, y0, H - 1), no(y + alcance, y0, H - 1)]
    for (let j = cima; j <= baixo; j += 1) for (let i = de; i <= ate; i += 1) {
      const [px, py] = [x0 + i * PASSO_DA_GRADE, y0 + j * PASSO_DA_GRADE]
      const [dx, dy] = [px - x + 2 * TREME * r * ruido(px * 0.17, py * 0.17 + 3), py - y + 2 * TREME * r * ruido(px * 0.17 + 9, py * 0.17)]
      const d2 = (dx * dx + dy * dy) / (r * r)
      if (d2 >= 1) continue
      const alto = Math.sqrt(1 - d2)
      const o = j * W + i
      if (alto > relevo[o]) {
        relevo[o] = alto
        forca[o] = quanto
      }
    }
  }
  const caixa = [x0, y0, x1, y1] as const
  const da = (lista: Float32Array): ((x: number, y: number) => number) => campo(caixa, PASSO_DA_GRADE, (x, y) => lista[Math.round((y - y0) / PASSO_DA_GRADE) * W + Math.round((x - x0) / PASSO_DA_GRADE)] ?? 0)
  return { relevo: da(relevo), forca: da(forca) }
}

function montar(c: ContextoDoCarimbo, cena: Cena, q: Jeito): void {
  const sorte = sorteioDaPeca(c.semente, q.salto)
  const rastro = novoRastro(q, sorte)
  const desfaz = 0.42 + 0.2 * sorte(0, 5)
  const gomos = [...porGomos(rastro, q.larga, sorte, desfaz), ...flocosSoltos(rastro, q.larga, sorte)]
  const b = [Math.min(...gomos.map((g) => g.x - g.r)) - 4, Math.min(...gomos.map((g) => g.y - g.r)) - 4, Math.max(...gomos.map((g) => g.x + g.r)) + 4, Math.max(...gomos.map((g) => g.y + g.r)) + 4] as const
  const espuma = medirEspuma(gomos, b)
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  // A luz não gira com a peça: ela é trazida para o rumo dela.
  const [lx, ly] = [LUZ_X * co + LUZ_Y * si, LUZ_Y * co - LUZ_X * si]
  const [mx, my] = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]
  const [a, h] = [(b[2] - b[0]) / 2, (b[3] - b[1]) / 2]
  const [cx, cy] = [mx * co - my * si, mx * si + my * co]
  const [ex, ey] = [Math.abs(a * co) + Math.abs(h * si), Math.abs(a * si) + Math.abs(h * co)]
  const forma: Forma = {
    b: [cx - ex, cy - ey, cx + ex, cy + ey],
    d(x, y) {
      const px = x * co + y * si
      const py = y * co - x * si
      return Math.max(b[0] - px, px - b[2], b[1] - py, py - b[3])
    },
  }
  const AQUI: NoRastro = { s: 0, v: 0 }
  // Os fios têm a mesma grossura na esteira larga e na de bote, dentro do que cabe nela.
  const fino = Math.min(1.9, 3 / q.larga)
  const salto = c.semente * 13.7
  cena.partes.push(
    c.peca(forma, { classe: 'liso', rgb: ESPUMA }, {
      bisel: 0,
      contorno: 0,
      textura: (_u, _v, x, y, _p, s) => {
        const px = x * co + y * si
        const py = y * co - x * si
        rastro.ler(px, py, AQUI)
        const { s: andado, v } = AQUI
        // O meio: a água revolvida, clara, com fios de espuma que correm com o barco e se juntam para trás.
        const meia = rastro.meia(andado, v)
        const doMeio = andado < 0 || meia <= 1 ? 2 : (v < 0 ? -v : v) / meia
        let agua = 0
        let fio = 0
        if (doMeio < 1.05) {
          const ao = andado * rastro.comprido
          const junta = 0.55 + 0.45 * (meia / rastro.meia(LUGAR_MAIS_LARGO, v))
          const n = ruido(ao * 0.017 * fino + salto, (v * 0.095 * fino) / junta + 11) + 0.42 * ruido(ao * 0.045 * fino + salto, (v * 0.24 * fino) / junta)
          const forte = passoSuave(1.02, 0.72, doMeio) * passoSuave(0, 0.07, andado) * passoSuave(0.98, 0.5, andado)
          agua = FORCA_DO_MEIO * forte * (0.72 + 0.9 * n)
          const daLinha = n < 0 ? -n : n
          fio = FORCA_DO_FIO * forte * passoSuave(0.075, 0.02, daLinha) * passoSuave(0.02, 0.2, 0.5 + ruido(ao * 0.03 + salto, v * 0.05 + 31))
        }
        // A espuma: o alto do gomo virado para a luz é a crista, e onde dois se encontram fica o vinco.
        const alto = espuma.relevo(px, py)
        const cobre = passoSuave(0.1, 0.36, alto)
        let claro = 0
        let daEspuma = 0
        if (cobre > 0) {
          const sobe = espuma.relevo(px - lx * PASSO_DA_LUZ, py - ly * PASSO_DA_LUZ) - espuma.relevo(px + lx * PASSO_DA_LUZ, py + ly * PASSO_DA_LUZ)
          claro = 0.85 * passoSuave(0.02, 0.42, sobe) + 0.15 * passoSuave(0.6, 0.9, alto)
          daEspuma = cobre * espuma.forca(px, py) * (FORCA_DO_CORPO + (FORCA_DA_CRISTA - FORCA_DO_CORPO) * claro)
        }
        const embaixo = (Math.max(0, agua) + fio * (1 - Math.max(0, agua))) * (1 - 0.72 * cobre)
        const total = 1 - (1 - embaixo) * (1 - daEspuma)
        s[5] = total
        if (total <= 0) return
        const daFlor = daEspuma / total
        const doFio = embaixo > 0 ? Math.min(1, fio / embaixo) : 0
        for (let i = 0; i < 3; i += 1) {
          const meio = TURQUESA[i] + (ESPUMA[i] - TURQUESA[i]) * doFio
          const flor = ESPUMA[i] + (CRISTA[i] - ESPUMA[i]) * claro
          s[i] = meio + (flor - meio) * daFlor
        }
      },
    }),
  )
}

const esteira = (id: string, nome: string, q: Jeito): CarimboPintado => carimboPintado({ id, nome, casas: q.casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, q) })

export const carimbo = esteira('esteira-de-barco', 'Esteira de barco', { casas: 5, comprida: 5, larga: 3, salto: 9700 })
export const fina = esteira('esteira-de-barco-fina', 'Esteira de bote', { casas: 2.6, comprida: 2.6, larga: 1, salto: 9730 })
export const emCurva = esteira('esteira-de-barco-em-curva', 'Esteira em curva', { casas: 5, comprida: 4.7, larga: 2.6, curva: 3.1, salto: 9760 })

export const paleta: readonly Rgb[] = [ESPUMA, CRISTA, TURQUESA]
