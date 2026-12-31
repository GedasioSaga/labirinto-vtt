/**
 * OS BECOS DO BAIRRO (P30): caminhos de terra que entram no miolo fundo demais, para toda casa ter a frente num chão que
 * se anda. O bairro sem rua nenhuma por dentro ganha antes uma rua dele. Puro.
 */
import type { BairroDoMapa, CasaLeve } from '../../types/mapa/cidade'
import { FORA, LIVRE, RUA, caixaDosPontos, comprimento, distanciaAoTrecho, distanciaDoRetangulo, mistura, naMalha, sorte, type Malha, type Ponto } from './contas'
import { riscarARua, terrenoDoBairro, type CenaDaCidade, type RuaDaCena } from './terreno'

export const LARGURA_DO_BECO = 1.5
export const LARGURA_DA_RUA = 3
/** A chave do beco conta daqui para não mudar quando o bairro se refaz; a da rua principal vem logo antes. */
export const PRIMEIRA_CHAVE_DE_BECO = 10000
export const CHAVE_DA_PRINCIPAL = PRIMEIRA_CHAVE_DE_BECO - 1
/** As duas ruas da praça: a volta, por onde as casas dela dão a frente, e o miolo calçado. */
export const CHAVE_DA_VOLTA_DA_PRACA = CHAVE_DA_PRINCIPAL - 1
export const CHAVE_DO_MIOLO_DA_PRACA = CHAVE_DA_PRINCIPAL - 2
export const ehDaPraca = ({ bairro, chave, largo }: Pick<RuaDaCena, 'bairro' | 'chave' | 'largo'>): boolean => largo !== undefined || (bairro !== undefined && (chave === CHAVE_DA_VOLTA_DA_PRACA || chave === CHAVE_DO_MIOLO_DA_PRACA))
/** Teto de becos: 220 num bairro comum, e mais um a cada tantas casas de chão no bairro enorme. */
const BECOS_NO_MINIMO = 220
const CHAO_POR_BECO = 160

/** Quem desenha a rua diz por onde ela passa de verdade: a conta e a tela usam a mesma curva. */
export type FazerRua = (pontos: readonly Ponto[], largura: number, chave: number, beco: boolean) => RuaDaCena | null

interface Campo {
  readonly L: number
  readonly A: number
  readonly rua: Float32Array
  readonly beira: Float32Array
}

/** Distância (em casas) até a rua mais perto e até a beira do bairro, em malha de 1 casa. */
function campoDosBecos(M: Malha): Campo {
  const L = M.L >> 1
  const A = M.A >> 1
  const rua = new Float32Array(L * A).fill(99)
  const beira = new Float32Array(L * A).fill(99)
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const c = M.m[j * 2 * M.L + i * 2]
      if (c === RUA) rua[j * L + i] = 0
      if (c === FORA) beira[j * L + i] = 0
    }
  }
  const espalhar = (d: Float32Array): void => {
    const passa = (q: number, vizinho: number, custo: number): void => {
      if (d[vizinho] + custo < d[q]) d[q] = d[vizinho] + custo
    }
    for (let j = 1; j < A; j += 1) {
      for (let i = 1; i < L - 1; i += 1) {
        const q = j * L + i
        passa(q, q - 1, 1)
        passa(q, q - L, 1)
        passa(q, q - L - 1, 1.414)
        passa(q, q - L + 1, 1.414)
      }
    }
    for (let j = A - 2; j >= 0; j -= 1) {
      for (let i = L - 2; i > 0; i -= 1) {
        const q = j * L + i
        passa(q, q + 1, 1)
        passa(q, q + L, 1)
        passa(q, q + L + 1, 1.414)
        passa(q, q + L - 1, 1.414)
      }
    }
  }
  espalhar(rua)
  espalhar(beira)
  return { L, A, rua, beira }
}

export interface Batida {
  readonly t: number
  readonly v: number
  readonly x: number
  readonly y: number
}

export function andarAteBater(M: Malha, x: number, y: number, dx: number, dy: number, limite: number): Batida {
  let t = 0
  let v = LIVRE
  while (t < limite && v === LIVRE) {
    t += 0.5
    v = naMalha(M, x + dx * t, y + dy * t)
  }
  return { t, v, x: x + dx * t, y: y + dy * t }
}

/** A ponta `p`, `d` casas mais perto de (x, y). */
function recuar(p: Batida, x: number, y: number, d: number): Batida {
  const t = Math.max(0, p.t - d)
  const f = p.t > 0 ? t / p.t : 0
  return { v: p.v, x: x + (p.x - x) * f, y: y + (p.y - y) * f, t }
}

/** As duas pontas da melhor das 24 direções que passam por (x, y). */
function melhorCorda(M: Malha, x: number, y: number, limite: number, nota: (a: Batida, b: Batida) => number): { a: Batida; b: Batida; angulo: number } {
  let melhor = { a: andarAteBater(M, x, y, 1, 0, limite), b: andarAteBater(M, x, y, -1, 0, limite), angulo: 0 }
  let menor = nota(melhor.a, melhor.b)
  for (let k = 1; k < 24; k += 1) {
    const angulo = (k / 24) * Math.PI
    const a = andarAteBater(M, x, y, Math.cos(angulo), Math.sin(angulo), limite)
    const b = andarAteBater(M, x, y, -Math.cos(angulo), -Math.sin(angulo), limite)
    const n = nota(a, b)
    if (n < menor) {
      menor = n
      melhor = { a, b, angulo }
    }
  }
  return melhor
}

function cordaMaisLonga(bairro: BairroDoMapa, M: Malha): Ponto[] {
  const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
  let cx = 0
  let cy = 0
  for (const [x, y] of bairro.contorno) {
    cx += x / bairro.contorno.length
    cy += y / bairro.contorno.length
  }
  if (naMalha(M, cx, cy) !== LIVRE) {
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
  }
  const { a, b, angulo } = melhorCorda(M, cx, cy, 1000, (p, q) => -(p.t + q.t))
  const torce = (sorte(bairro.semente, 43) - 0.5) * (a.t + b.t) * 0.14
  return [[a.x, a.y], [cx - Math.sin(angulo) * torce, cy + Math.cos(angulo) * torce], [b.x, b.y]]
}

/**
 * Enquanto houver um miolo fundo demais, um beco passa pelo ponto mais fundo dele, na direção que liga duas ruas pelo
 * caminho mais curto. A rua principal do bairro sem rua fica quando ele se refaz; só os becos nascem de novo.
 */
export function tracarBecos(cena: CenaDaCidade, bairro: BairroDoMapa, casas: readonly CasaLeve[], fazerRua: FazerRua): RuaDaCena[] {
  const novas: RuaDaCena[] = []
  if (!bairro.escolhas.becos) return novas
  const T = terrenoDoBairro(cena, bairro, casas)
  const { M } = T
  const porRua = (rua: RuaDaCena): void => {
    novas.push(rua)
    riscarARua(M, rua, 0, RUA)
  }
  const usadas = new Set(T.ruas.filter((r) => r.bairro === bairro.id).map((r) => r.chave))
  let chave = PRIMEIRA_CHAVE_DE_BECO
  if (!M.m.includes(RUA)) {
    const principal = fazerRua(cordaMaisLonga(bairro, M), LARGURA_DA_RUA, CHAVE_DA_PRINCIPAL, false)
    if (principal !== null) porRua(principal)
  }
  const C = campoDosBecos(M)
  const limite = mistura(14, 8, bairro.escolhas.aperto)
  const teto = Math.max(BECOS_NO_MINIMO, Math.round((C.L * C.A) / CHAO_POR_BECO))

  /** De viés, o beco passa rente à casa do bairro vizinho mesmo com o meio dele em chão livre. */
  const pisaEmCasa = ({ linha }: RuaDaCena): boolean => {
    const perto = T.lotes.perto(caixaDosPontos(linha, LARGURA_DO_BECO))
    return linha.some((b, i) => i > 0 && perto.some(({ P }) => distanciaDoRetangulo(P, linha[i - 1], b) < LARGURA_DO_BECO / 2 + 0.05))
  }

  for (let volta = 0; volta < teto; volta += 1) {
    let pior = limite
    let q = -1
    for (let j = 1; j < C.A - 1; j += 1) {
      for (let i = 1; i < C.L - 1; i += 1) {
        const k = j * C.L + i
        // Perto da beira o fundo conta menos: a última fila dá as costas para o campo, não precisa de beco.
        const e = Math.min(C.rua[k], C.beira[k] + 3)
        if (e > pior && M.m[j * 2 * M.L + i * 2] === LIVRE) {
          pior = e
          q = k
        }
      }
    }
    if (q < 0) break
    const x = M.x0 + (q % C.L) + 0.25
    const y = M.y0 + Math.floor(q / C.L) + 0.25
    const corda = melhorCorda(M, x, y, 70, (a, b) => a.t + b.t + (a.v === RUA ? 0 : 25) + (b.v === RUA ? 0 : 25) + Math.abs(a.t - b.t) * 0.3)
    // Quem morre na beira para antes dela: a ponta redonda do beco entrava na casa do bairro vizinho.
    const a = corda.a.v === RUA ? corda.a : recuar(corda.a, x, y, LARGURA_DO_BECO)
    const b = corda.b.v === RUA ? corda.b : recuar(corda.b, x, y, LARGURA_DO_BECO)
    const total = a.t + b.t
    // O meio sai um pouco da reta: beco de régua denuncia o computador.
    const torce = (sorte(bairro.semente, 41, volta) - 0.5) * Math.min(3, total * 0.12)
    const meio: Ponto = [x - ((b.y - a.y) / total) * torce, y + ((b.x - a.x) / total) * torce]
    while (usadas.has(chave)) chave += 1
    const beco = total < 8 || comprimento(b.x - a.x, b.y - a.y) < 4 ? null : fazerRua([[a.x, a.y], meio, [b.x, b.y]], LARGURA_DO_BECO, chave, true)
    if (beco === null || pisaEmCasa(beco)) {
      C.rua[q] = 0
      continue
    }
    chave += 1
    porRua(beco)
    encurtar(C, M, beco.linha, [a.x, a.y], meio, [b.x, b.y])
  }
  return novas
}

/** O beco novo encurta a distância até a rua do chão em volta dele. */
function encurtar(C: Campo, M: Malha, linha: readonly Ponto[], a: Ponto, meio: Ponto, b: Ponto): void {
  const caixa = caixaDosPontos(linha, 40)
  for (let j = Math.max(0, Math.floor(caixa[1] - M.y0)); j < Math.min(C.A, caixa[3] - M.y0); j += 1) {
    for (let i = Math.max(0, Math.floor(caixa[0] - M.x0)); i < Math.min(C.L, caixa[2] - M.x0); i += 1) {
      const k = j * C.L + i
      if (C.rua[k] === 0) continue
      const px = M.x0 + i + 0.25
      const py = M.y0 + j + 0.25
      const d = Math.min(distanciaAoTrecho(px, py, a[0], a[1], meio[0], meio[1]), distanciaAoTrecho(px, py, meio[0], meio[1], b[0], b[1])) - LARGURA_DO_BECO / 2
      if (d < C.rua[k]) C.rua[k] = Math.max(0, d)
    }
  }
}
