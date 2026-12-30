/**
 * O CAMPO DAS ALTURAS: a malha de meio quadrado vira contorno liso. Para cada andar que passa num pedaço do mapa guarda a
 * distância com sinal até a beira dele (dentro = negativa), a 1/4 de quadrado; daí saem a face, a altura contínua, a sombra e o
 * escuro dos fundos. Roda no worker, pedaço por pedaço, só do que a tela pede. Veio do protótipo aprovado, com a mesma conta.
 */
import { caixasSeTocam, entre, mistura, type Caixa } from '../../regras/cidade/contas'
import { alargar } from '../../regras/caverna/ruido'
import { larguraDaFace, naFaixa, perfil } from '../../regras/relevo/medidas'
import { NA_SALA, PAROU_AQUI, type RelevoParaPintar } from './cenaDaPintura'
import { SOMBRA_COMPRIDA, SX, SY } from './medidas'

/** Pontos por quadrado. */
export const RES = 4
/** Lado de um pedaço, em quadrados. */
export const PEDACO = 16
const MARGEM = 8
export const FOLGA = 2
/** Lado da grade guardada, em pontos. */
export const N = PEDACO * RES + 1 + FOLGA * 2
const W = (PEDACO + MARGEM * 2) * RES + 1
const LONGE = 8
const GUARDA = 180
const SOMBRA_MAIS_LONGA = 14
/** Mais curto que a célula: a volta até a beira não pula nenhuma. */
const PASSO_DA_VOLTA = 0.3
/** Até onde da beira a face pode chegar, com a mais larga e o tanto que ela ondula, em quadrados. */
const ATE_ONDE_HA_FACE = 5.6
/** Quantos meios quadrados para dentro da beira se procura o alto dela: a linha é lisa, e a malha, não. */
const PARA_DENTRO = 4

const mascara = new Float32Array(W * W)
const rascunho = new Float32Array(W * W)
const vx = new Float32Array(W * W)
const vy = new Float32Array(W * W)

export interface PesoDaTinta {
  readonly tinta: number
  /** `null` = cobre o pedaço inteiro. */
  readonly peso: Float32Array | null
}

export interface PedacoDoCampo {
  readonly x0: number
  readonly y0: number
  readonly niveis: number[]
  readonly sdf: Float32Array[]
  readonly z: Float32Array
  readonly rocha: Uint8Array
  /** Uma por linha de `sdf`: a rocha do alto de cada beira. `null` = há uma rocha só por perto. */
  readonly rochas: readonly Uint8Array[] | null
  readonly beira: Uint8Array | null
  readonly tintas: readonly PesoDaTinta[]
  /** Quanto cada ponto está na água, com a beira amaciada; `null` = nenhuma por perto. */
  readonly agua: Float32Array | null
  /** Há por perto sala em que a pedra do vizinho não entra. */
  readonly temParada: boolean
  sombra: Float32Array | null
  fundo: Float32Array | null
  zmin: number
  zmax: number
}

export interface PedacoComSombra extends PedacoDoCampo {
  sombra: Float32Array
  fundo: Float32Array
}

const RODA = Array.from({ length: 8 }, (_, k): readonly [number, number] => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])

export interface CampoDasAlturas {
  /** `sujas`: os lugares que mudaram, em quadrados; `null` = tudo. */
  trocar: (cena: RelevoParaPintar, sujas: readonly Caixa[] | null) => void
  pedaco: (ci: number, cj: number) => PedacoDoCampo
  comSombra: (ci: number, cj: number) => PedacoComSombra
  /** A altura do chão da sala, onde a parede dela segurou a pedra do vizinho; `null` no resto do mapa. */
  chaoParado: (x: number, y: number) => number | null
  /** De um ponto de dentro da sala de volta à beira, `ate` quadrados contra `(gx, gy)`: a pedra que desceria até ele parou na parede? `ate` nulo: entre duas beiras não há para onde voltar, e parou. */
  pedraBarrada: (x: number, y: number, gx: number, gy: number, ate: number | null) => boolean
}

export function criarCampo(): CampoDasAlturas {
  let cena: RelevoParaPintar | null = null
  const pedacos = new Map<number, PedacoDoCampo>()

  function deAgora(): RelevoParaPintar {
    if (cena === null) throw new Error('o campo do relevo ainda não tem cena')
    return cena
  }

  function trocar(nova: RelevoParaPintar, sujas: readonly Caixa[] | null): void {
    cena = nova
    if (sujas === null) {
      pedacos.clear()
      return
    }
    for (const [chave, p] of pedacos) {
      const dele: Caixa = [p.x0, p.y0, p.x0 + PEDACO, p.y0 + PEDACO]
      if (sujas.some((c) => caixasSeTocam(c, alargar(dele, MARGEM)))) pedacos.delete(chave)
      // A sombra de uma montanha chega longe: quem está perto refaz só a sombra.
      else if (sujas.some((c) => caixasSeTocam(c, alargar(dele, PEDACO)))) p.sombra = null
    }
  }

  function pedaco(ci: number, cj: number): PedacoDoCampo {
    const chave = (ci + 8) * 4096 + cj + 8
    let p = pedacos.get(chave)
    if (p === undefined) {
      p = fazer(ci, cj)
      pedacos.set(chave, p)
      const [maisVelho] = pedacos.keys()
      if (pedacos.size > GUARDA) pedacos.delete(maisVelho)
    }
    return p
  }

  /** Célula da malha na beira do mapa quando o ponto cai fora: o penhasco continua para além do papel. */
  function naMalha(i: number, j: number): number {
    const { L, A } = deAgora()
    return entre(j, 0, A - 1) * L + entre(i, 0, L - 1)
  }

  function chaoParado(x: number, y: number): number | null {
    const { H, parada } = deAgora()
    const q = naMalha(Math.floor(x * 2), Math.floor(y * 2))
    return parada[q] === PAROU_AQUI ? H[q] : null
  }

  function pedraBarrada(x: number, y: number, gx: number, gy: number, ate: number | null): boolean {
    const { parada } = deAgora()
    if (parada[naMalha(Math.floor(x * 2), Math.floor(y * 2))] !== NA_SALA) return false
    if (ate === null) return true
    for (let s = PASSO_DA_VOLTA; s <= ate; s += PASSO_DA_VOLTA) if (parada[naMalha(Math.floor((x - gx * s) * 2), Math.floor((y - gy * s) * 2))] === PAROU_AQUI) return true
    return false
  }

  /** Quanto do ponto está dentro do conjunto `sim`, com a beira amaciada: é o que tira o degrau da malha. */
  function encherMascara(ax: number, ay: number, sim: (q: number) => boolean): 0 | 0.5 | 1 {
    const n = Math.ceil(W / 2) + 2
    const i0 = Math.floor(ax * 2 - 0.5)
    const j0 = Math.floor(ay * 2 - 0.5)
    const celulas = rascunho
    let [algum, todos] = [false, true]
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const v = sim(naMalha(i0 + i, j0 + j)) ? 1 : 0
        celulas[j * n + i] = v
        if (v === 1) algum = true
        else todos = false
      }
    }
    if (!algum) return 0
    if (todos) return 1
    for (let j = 0; j < W; j += 1) {
      const y = (ay + j / RES) * 2 - 0.5 - j0
      const jj = Math.floor(y)
      const fy = y - jj
      for (let i = 0; i < W; i += 1) {
        const x = (ax + i / RES) * 2 - 0.5 - i0
        const ii = Math.floor(x)
        const fx = x - ii
        const q = jj * n + ii
        mascara[j * W + i] = mistura(mistura(celulas[q], celulas[q + 1], fx), mistura(celulas[q + n], celulas[q + n + 1], fx), fy)
      }
    }
    for (let k = 0; k < 2; k += 1) {
      amaciar(mascara, rascunho, 1)
      amaciar(rascunho, mascara, W)
    }
    return 0.5
  }

  /** Distância com sinal até a linha de 0,5 da máscara, em quadrados, na grade guardada; e para onde ela fica. */
  function distancias(vetorX: Float32Array, vetorY: Float32Array): Float32Array {
    vx.fill(1e4)
    vy.fill(1e4)
    const semente = (q: number, dx: number, dy: number): void => {
      if (dx * dx + dy * dy >= vx[q] * vx[q] + vy[q] * vy[q]) return
      vx[q] = dx
      vy[q] = dy
    }
    for (let j = 0; j < W; j += 1) {
      for (let i = 0; i < W; i += 1) {
        const q = j * W + i
        const a = mascara[q] - 0.5
        if (i + 1 < W) {
          const b = mascara[q + 1] - 0.5
          if (a > 0 !== b > 0) {
            const t = a / (a - b)
            semente(q, t, 0)
            semente(q + 1, t - 1, 0)
          }
        }
        if (j + 1 < W) {
          const b = mascara[q + W] - 0.5
          if (a > 0 !== b > 0) {
            const t = a / (a - b)
            semente(q, 0, t)
            semente(q + W, 0, t - 1)
          }
        }
      }
    }
    const passa = (q: number, v: number, dx: number, dy: number): void => semente(q, vx[v] + dx, vy[v] + dy)
    for (let j = 1; j < W; j += 1) {
      for (let i = 1; i < W - 1; i += 1) {
        const q = j * W + i
        passa(q, q - W, 0, -1)
        passa(q, q - 1, -1, 0)
        passa(q, q - W - 1, -1, -1)
        passa(q, q - W + 1, 1, -1)
      }
      for (let i = W - 2; i >= 0; i -= 1) passa(j * W + i, j * W + i + 1, 1, 0)
    }
    for (let j = W - 2; j >= 0; j -= 1) {
      for (let i = W - 2; i > 0; i -= 1) {
        const q = j * W + i
        passa(q, q + W, 0, 1)
        passa(q, q + 1, 1, 0)
        passa(q, q + W + 1, 1, 1)
        passa(q, q + W - 1, -1, 1)
      }
      for (let i = 1; i < W; i += 1) passa(j * W + i, j * W + i - 1, -1, 0)
    }
    const saida = new Float32Array(N * N)
    const canto = MARGEM * RES - FOLGA
    for (let j = 0; j < N; j += 1) {
      for (let i = 0; i < N; i += 1) {
        const q = (j + canto) * W + i + canto
        const d = Math.min(LONGE, Math.sqrt(vx[q] * vx[q] + vy[q] * vy[q]) / RES)
        saida[j * N + i] = mascara[q] > 0.5 ? -d : d
        vetorX[j * N + i] = vx[q] / RES
        vetorY[j * N + i] = vy[q] / RES
      }
    }
    return saida
  }

  function recorte(): Float32Array {
    const o = new Float32Array(N * N)
    const canto = MARGEM * RES - FOLGA
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) o[j * N + i] = mascara[(j + canto) * W + i + canto]
    return o
  }

  function fazer(ci: number, cj: number): PedacoDoCampo {
    const { H, tinta, rocha, beira, parada, agua: molhadas } = deAgora()
    const [x0, y0] = [ci * PEDACO, cj * PEDACO]
    const [ax, ay] = [x0 - MARGEM, y0 - MARGEM]
    const [quais, tintas, pedras] = [new Set<number>(), new Set<number>(), new Set<number>()]
    let [temBeira, temParada, temAgua] = [false, false, false]
    for (let j = 0; j < (PEDACO + MARGEM * 2) * 2; j += 1) {
      for (let i = 0; i < (PEDACO + MARGEM * 2) * 2; i += 1) {
        const q = naMalha(ax * 2 + i, ay * 2 + j)
        quais.add(H[q])
        tintas.add(tinta[q])
        if (rocha[q] !== 0) pedras.add(rocha[q])
        if (beira[q] !== 0) temBeira = true
        if (parada[q] === PAROU_AQUI) temParada = true
        if (molhadas[q] === 1) temAgua = true
      }
    }
    const ordem = [...quais].sort((a, b) => a - b)
    const niveis = [ordem[0]]
    const sdf: Float32Array[] = []
    const vetores: (readonly [Float32Array, Float32Array])[] = []
    for (const k of ordem.slice(1)) {
      const cheio = encherMascara(ax, ay, (q) => H[q] >= k)
      if (cheio === 1) niveis[0] = k
      if (cheio !== 0.5) continue
      const para = [new Float32Array(N * N), new Float32Array(N * N)] as const
      niveis.push(k)
      sdf.push(distancias(...para))
      vetores.push(para)
    }
    let pesos: PesoDaTinta[] = []
    for (const t of tintas) {
      const cheio = encherMascara(ax, ay, (q) => tinta[q] === t)
      if (cheio === 1) pesos = [{ tinta: t, peso: null }]
      else if (cheio === 0.5) pesos.push({ tinta: t, peso: recorte() })
    }
    const molhado = temAgua ? encherMascara(ax, ay, (q) => molhadas[q] === 1) : 0
    const agua = molhado === 0 ? null : molhado === 1 ? new Float32Array(N * N).fill(1) : recorte()
    const rochas = pedras.size < 2 ? null : sdf.map((s, n) => rochaDaBeira(x0, y0, niveis[n + 1], s, ...vetores[n]))
    const p: PedacoDoCampo = { x0, y0, niveis, sdf, z: new Float32Array(N * N), rocha: new Uint8Array(N * N), rochas, beira: temBeira ? new Uint8Array(N * N) : null, tintas: pesos, agua, temParada, sombra: null, fundo: null, zmin: 99, zmax: -99 }
    alturas(p, vetores)
    return p
  }

  /**
   * Em cada ponto, a rocha do alto de uma beira: é dela a cor da face que desce dali. Pela célula do próprio ponto, a face que
   * ondula para fora pegaria, aos quadradinhos, a cor do chão de baixo.
   */
  function rochaDaBeira(x0: number, y0: number, andar: number, s: Float32Array, vetorX: Float32Array, vetorY: Float32Array): Uint8Array {
    const { H, rocha } = deAgora()
    const o = new Uint8Array(N * N)
    for (let j = 0; j < N; j += 1) {
      const y = y0 + (j - FOLGA) / RES
      for (let i = 0; i < N; i += 1) {
        const x = x0 + (i - FOLGA) / RES
        const q = j * N + i
        let c = naMalha(Math.floor(x * 2), Math.floor(y * 2))
        if (H[c] < andar && s[q] < ATE_ONDE_HA_FACE) {
          const l = Math.sqrt(vetorX[q] * vetorX[q] + vetorY[q] * vetorY[q]) || 1e-6
          // O vetor aponta para a beira: de fora, o alto está além dela; de dentro, atrás.
          const [comeco, rumo] = s[q] < 0 ? [0, -1 / l] : [l, 1 / l]
          for (let k = 1; k <= PARA_DENTRO && H[c] < andar; k += 1) c = naMalha(Math.floor((x + vetorX[q] * rumo * (comeco + k / 2)) * 2), Math.floor((y + vetorY[q] * rumo * (comeco + k / 2)) * 2))
          // Em cima da linha o vetor não tem rumo: o alto é o vizinho que houver.
          for (let k = 0; k < RODA.length && H[c] < andar; k += 1) c = naMalha(Math.floor((x + RODA[k][0] / 2) * 2), Math.floor((y + RODA[k][1] / 2) * 2))
        }
        o[q] = rocha[c]
      }
    }
    return o
  }

  /** A altura em cada ponto, e de que rocha é a face: a do chão alto de onde ela desce. */
  function alturas(p: PedacoDoCampo, vetores: readonly (readonly [Float32Array, Float32Array])[]): void {
    const { lances, rocha, beira: daMalha } = deAgora()
    const faixas = lances.filter((f) => Math.max(f.a[0], f.b[0]) > p.x0 - 3 && Math.min(f.a[0], f.b[0]) < p.x0 + PEDACO + 3 && Math.max(f.a[1], f.b[1]) > p.y0 - 3 && Math.min(f.a[1], f.b[1]) < p.y0 + PEDACO + 3)
    for (let j = 0; j < N; j += 1) {
      const y = p.y0 + (j - FOLGA) / RES
      for (let i = 0; i < N; i += 1) {
        const x = p.x0 + (i - FOLGA) / RES
        const q = j * N + i
        let h = p.niveis[0]
        let z = h
        let [ox, oy] = [x, y]
        for (let n = 0; n < p.sdf.length; n += 1) {
          const s = p.sdf[n][q]
          const k = p.niveis[n + 1]
          if (s < 0) {
            h = k
            z = k
            ox = x
            oy = y
            continue
          }
          if (s > 4.3) continue
          const [sx, sy] = [vetores[n][0][q], vetores[n][1][q]]
          const l = Math.sqrt(sx * sx + sy * sy) || 1e-6
          const [bx, by] = [x + (sx / l) * (l + 0.5), y + (sy / l) * (l + 0.5)]
          const beira = p.beira === null ? 0 : daMalha[naMalha(Math.floor(bx * 2), Math.floor(by * 2))]
          const w = larguraDaFace(k - h, beira)
          if (s >= w) continue
          const zz = h + (k - h) * (1 - perfil(s / w, beira, k - h))
          if (zz <= z) continue
          z = zz
          ox = bx
          oy = by
        }
        const parado = p.temParada ? chaoParado(x, y) : null
        if (parado !== null) {
          z = parado
          ox = x
          oy = y
        }
        const c = naMalha(Math.floor(ox * 2), Math.floor(oy * 2))
        p.rocha[q] = rocha[c]
        if (p.beira !== null) p.beira[q] = daMalha[c]
        for (const f of faixas) {
          const [r, v, l] = naFaixa(f.a, f.b, x, y)
          if (r >= 0 && r <= l && Math.abs(v) <= f.largura / 2) z = mistura(f.za, f.zb, r / l)
        }
        p.z[q] = z
        if (z < p.zmin) p.zmin = z
        if (z > p.zmax) p.zmax = z
      }
    }
  }

  function alturaEm(x: number, y: number): number {
    const p = pedaco(Math.floor(x / PEDACO), Math.floor(y / PEDACO))
    return p.z[Math.round((y - p.y0) * RES + FOLGA) * N + Math.round((x - p.x0) * RES + FOLGA)]
  }

  /**
   * A sombra: de cada ponto anda na direção do sol; o que passar da linha do sol faz sombra, dura junto do pé e macia longe.
   * `fundo` é o tanto de céu que as paredes em volta tapam.
   */
  function comSombra(ci: number, cj: number): PedacoComSombra {
    const p = pedaco(ci, cj)
    const { sombra: pronta, fundo: pronto } = p
    if (pronta !== null && pronto !== null) return Object.assign(p, { sombra: pronta, fundo: pronto })
    const sombra = new Float32Array(N * N)
    const fundo = new Float32Array(N * N)
    let [teto, chao] = [p.zmax, p.zmin]
    for (let j = cj - 1; j <= cj + 1; j += 1) {
      for (let i = ci - 1; i <= ci + 1; i += 1) {
        const vizinho = pedaco(i, j)
        teto = Math.max(teto, vizinho.zmax)
        chao = Math.min(chao, vizinho.zmin)
      }
    }
    // De meio em meio quadrado, com passos curtos: a beira da sombra sai lisa e macia, sem escada.
    if (teto > chao) {
      for (let j = 0; j < N; j += 2) {
        const y = p.y0 + (j - FOLGA) / RES
        for (let i = 0; i < N; i += 2) {
          const x = p.x0 + (i - FOLGA) / RES
          const q = j * N + i
          const z = p.z[q]
          if (teto <= z) continue
          const ate = Math.min(SOMBRA_MAIS_LONGA, (teto - z) * SOMBRA_COMPRIDA)
          let f = 0
          for (let s = 0.3; s < ate && f < 1; s += 0.22) {
            const passa = alturaEm(x - SX * s, y - SY * s) - z - s / SOMBRA_COMPRIDA
            if (passa > 0) f = Math.max(f, passa / (0.25 + s * 0.16))
          }
          sombra[q] = Math.min(1, f)
          let tapa = 0
          for (const [cx, cy] of RODA) tapa += Math.min(1, Math.max(0, alturaEm(x + cx * 1.4, y + cy * 1.4) - z) / 3) * 0.6 + Math.min(1, Math.max(0, alturaEm(x + cx * 3.6, y + cy * 3.6) - z) / 5) * 0.4
          fundo[q] = tapa / RODA.length
        }
      }
      for (const v of [sombra, fundo]) completar(v)
    }
    return Object.assign(p, { sombra, fundo })
  }

  return { trocar, pedaco, comSombra, chaoParado, pedraBarrada }
}

/** Enche os pontos ímpares da grade com a média dos vizinhos já feitos. */
function completar(v: Float32Array): void {
  for (let j = 0; j < N; j += 2) for (let i = 1; i < N; i += 2) v[j * N + i] = (v[j * N + i - 1] + v[j * N + i + 1]) / 2
  for (let j = 1; j < N; j += 2) for (let i = 0; i < N; i += 1) v[j * N + i] = (v[(j - 1) * N + i] + v[(j + 1) * N + i]) / 2
}

/** Média de 5 pontos numa direção. */
function amaciar(de: Float32Array, para: Float32Array, passo: number): void {
  const outro = passo === 1 ? W : 1
  for (let l = 0; l < W; l += 1) {
    const b = l * outro
    for (let k = 0; k < W; k += 1) {
      const m1 = b + Math.max(0, k - 1) * passo
      const m2 = b + Math.max(0, k - 2) * passo
      const p1 = b + Math.min(W - 1, k + 1) * passo
      const p2 = b + Math.min(W - 1, k + 2) * passo
      para[b + k * passo] = de[b + k * passo] * 0.28 + (de[m1] + de[p1]) * 0.23 + (de[m2] + de[p2]) * 0.13
    }
  }
}
