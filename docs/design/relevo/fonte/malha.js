/**
 * A MALHA: o relevo pronto, em meios quadrados. É a única conta de altura do protótipo; os três jeitos de ver, os olhos
 * da jogadora e o passo da ficha leem daqui.
 *
 * `H` é o andar (inteiro, de -5 a +20), `Z` a altura de verdade em cada lugar (na face e na escada ela desce aos poucos),
 * `face` marca a rocha em pé, onde ninguém anda.
 */
import { sorte } from './contas.js'
import { encherLago, riscarRio } from './agua.js'
import { BEIRAS, degrausDaMontanha, degrausDoPenhasco, larguraDaFace } from './montanha.js'
import { acharEscadasDaMontanha, conferirPassagem, conferirPonte, marcarPassagem, marcarPonte } from './passagens.js'

export const FUNDO = -5
export const TETO = 20
export const MATERIAIS = ['grama', 'terra', 'pedra', 'areia', 'neve', 'vulcanica']
export const NEVE = MATERIAIS.indexOf('neve')

/** Que parte da queda já foi vencida a `u` (0 na beira, 1 no pé): em pé no alto, espalhada embaixo. */
export function perfil(u, beira = 0, queda = 1) {
  if (u <= 0) return 0
  if (u >= 1) return 1
  if (beira === 2) {
    const n = Math.max(2, Math.round(queda / 1.5))
    const k = Math.floor(u * n)
    const f = u * n - k
    return (k + (f < 0.45 ? f / 0.45 : 1)) / n
  }
  return 1 - (1 - u) ** 1.7
}

const DISCO = []
for (let j = -9; j <= 9; j += 1) for (let i = -9; i <= 9; i += 1) if (i || j) DISCO.push([i, j, Math.max(0, Math.sqrt(i * i + j * j) * 0.5 - 0.25)])
DISCO.sort((a, b) => a[2] - b[2])

const prontas = new WeakMap()

export function malhaDoEstado(estado) {
  let M = prontas.get(estado)
  if (!M) prontas.set(estado, (M = fazerMalha(estado)))
  return M
}

function fazerMalha(estado) {
  const L = estado.largura * 2
  const A = estado.altura * 2
  const n = L * A
  const M = {
    largura: estado.largura, altura: estado.altura, L, A,
    H: new Int8Array(n), mat: new Uint8Array(n).fill(MATERIAIS.indexOf(estado.chao)), beira: new Uint8Array(n), agua: new Uint8Array(n),
    face: new Uint8Array(n), Z: new Float32Array(n), pass: new Int16Array(n), sob: new Uint8Array(n),
    passagens: [], pontes: [], rios: [], semApoio: [], coube: new Map(),
  }
  for (const f of estado.formas) if (f.tipo === 'montanha' || f.tipo === 'penhasco' || f.tipo === 'pincel' || f.tipo === 'tinta') erguer(M, f)
  for (const f of estado.formas) {
    if (f.tipo === 'rio') {
      const curso = riscarRio(M, f)
      if (curso.length) M.rios.push({ id: f.id, curso, largura: f.largura })
      else M.semApoio.push(f.id)
    } else if (f.tipo === 'lago' && !encherLago(M, f)) M.semApoio.push(f.id)
  }
  if (estado.neveAcimaDe !== null) for (let q = 0; q < n; q += 1) if (M.H[q] >= estado.neveAcimaDe && !M.agua[q]) M.mat[q] = NEVE
  porAsFaces(M)
  for (const f of estado.formas) if (f.tipo === 'montanha' && f.trilha) for (const p of acharEscadasDaMontanha(M, f, baseDaForma(M, f))) marcarPassagem(M, { ...p, id: f.id, daMontanha: true })
  for (const f of estado.formas) {
    if (f.tipo === 'passagem') {
      if (conferirPassagem(M, f)) marcarPassagem(M, f)
      else M.semApoio.push(f.id)
    }
  }
  for (const f of estado.formas) {
    if (f.tipo !== 'ponte') continue
    const p = conferirPonte(M, f)
    if (p.recusa) M.semApoio.push(f.id)
    else marcarPonte(M, { ...f, za: p.za, zb: p.zb })
  }
  return M
}

/** A altura do chão em que a montanha ou o penhasco nasceu, guardada quando a forma entrou na malha. */
const baseDaForma = (M, f) => M.coube.get(f.id).base

function erguer(M, f) {
  const { L, A, H } = M
  if (f.tipo === 'pincel' || f.tipo === 'tinta') {
    const material = f.tipo === 'tinta' ? MATERIAIS.indexOf(f.material) : 0
    for (const q of f.celulas) {
      if (f.tipo === 'tinta') M.mat[q] = material
      else H[q] = Math.max(FUNDO, Math.min(TETO, H[q] + f.sobe))
    }
    return
  }
  const d = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
  const [x, y] = f.tipo === 'montanha' ? [f.x, f.y] : peDoPenhasco(f)
  const base = H[Math.max(0, Math.min(A - 1, Math.floor(y * 2))) * L + Math.max(0, Math.min(L - 1, Math.floor(x * 2)))]
  M.coube.set(f.id, { base, coube: d.coube ?? 1 })
  const material = MATERIAIS.indexOf(f.material)
  const beira = BEIRAS.indexOf(f.beira)
  for (let j = Math.max(0, d.j0); j < Math.min(A, d.j0 + d.A); j += 1) {
    for (let i = Math.max(0, d.i0); i < Math.min(L, d.i0 + d.L); i += 1) {
      const sobe = d.degrau[(j - d.j0) * d.L + i - d.i0]
      if (!sobe) continue
      const q = j * L + i
      const alto = Math.min(TETO, base + sobe)
      if (alto < H[q]) continue
      H[q] = alto
      M.mat[q] = material
      M.beira[q] = beira
    }
  }
}

/** Um ponto do lado baixo, no meio da beira: é o chão de onde o penhasco sobe. */
function peDoPenhasco({ linha, lado }) {
  const k = Math.floor(linha.length / 2)
  const a = linha[Math.max(0, k - 1)]
  const b = linha[Math.min(linha.length - 1, k + 1)]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [linha[k][0] - ((b[1] - a[1]) / l) * lado, linha[k][1] + ((b[0] - a[0]) / l) * lado]
}

/** Toda célula mais baixa perto da beira de uma mais alta vira face, com a altura descendo pelo perfil. */
function porAsFaces(M) {
  const { L, A, H, Z, face, beira, agua } = M
  let menor = TETO
  for (let q = 0; q < H.length; q += 1) {
    Z[q] = H[q]
    if (H[q] < menor) menor = H[q]
  }
  const larguras = BEIRAS.map((_, b) => Float32Array.from({ length: TETO - FUNDO + 1 }, (_, q) => larguraDaFace(q, b)))
  M.origem = new Int32Array(H.length).fill(-1)
  M.cachoeira = new Uint8Array(H.length)
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const c = j * L + i
      const alto = H[c]
      if (!((i > 0 && H[c - 1] < alto) || (i < L - 1 && H[c + 1] < alto) || (j > 0 && H[c - L] < alto) || (j < A - 1 && H[c + L] < alto))) continue
      const w = larguras[beira[c]]
      const maior = w[alto - menor]
      for (const [di, dj, d] of DISCO) {
        if (d >= maior) break
        const ii = i + di
        const jj = j + dj
        if (ii < 0 || jj < 0 || ii >= L || jj >= A) continue
        const t = jj * L + ii
        const queda = alto - H[t]
        if (queda <= 0 || d >= w[queda]) continue
        const z = H[t] + queda * (1 - perfil(d / w[queda], beira[c], queda))
        if (z <= Z[t] && face[t]) continue
        Z[t] = Math.max(z, Z[t])
        face[t] = 1
        M.origem[t] = c
        M.cachoeira[t] = agua[c] && agua[t] ? 1 : 0
      }
    }
  }
}

// ---------------------------------------------------------------- perguntas

export function celulaEm(M, x, y) {
  const i = Math.floor(x * 2)
  const j = Math.floor(y * 2)
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}

/** Altura do chão num ponto; fora do mapa, a da beira. */
export function alturaDoChao(M, x, y) {
  const i = Math.max(0, Math.min(M.L - 1, Math.floor(x * 2)))
  const j = Math.max(0, Math.min(M.A - 1, Math.floor(y * 2)))
  return M.Z[j * M.L + i]
}

/** O chão em que dá para ficar de pé: sem rocha em pé, sem água e sem ponte baixa por cima. */
export const pisavel = (M, q) => q >= 0 && !M.face[q] && !M.agua[q] && !M.sob[q]

/** Um número por andar, no meio da mancha dele: `[{ x, y, altura }]`. É a altura escrita no mapa. */
export function numerosDosAndares(M, menorMancha = 24) {
  const { L, A, H } = M
  const visto = new Uint8Array(H.length)
  const o = []
  for (let c = 0; c < H.length; c += 1) {
    if (visto[c] || M.face[c] || M.pass[c]) continue
    const fila = [c]
    visto[c] = 1
    let [sx, sy] = [0, 0]
    for (let k = 0; k < fila.length; k += 1) {
      const q = fila[k]
      const i = q % L
      const j = (q - i) / L
      sx += i
      sy += j
      for (const [v, ok] of [[q - 1, i > 0], [q + 1, i < L - 1], [q - L, j > 0], [q + L, j < A - 1]]) {
        if (!ok || visto[v] || H[v] !== H[c] || M.face[v] || M.pass[v]) continue
        visto[v] = 1
        fila.push(v)
      }
    }
    if (H[c] === 0 || fila.length < menorMancha) continue
    const [mx, my] = [sx / fila.length, sy / fila.length]
    // O meio da conta pode cair fora de um andar em anel: vale a célula dele mais perto do meio.
    let melhor = fila[0]
    let perto = Infinity
    for (const q of fila) {
      const d = (q % L - mx) ** 2 + (Math.floor(q / L) - my) ** 2 + sorte(q) * 0.01
      if (d < perto) {
        perto = d
        melhor = q
      }
    }
    o.push({ x: ((melhor % L) + 0.5) / 2, y: (Math.floor(melhor / L) + 0.5) / 2, altura: H[c] })
  }
  return o
}
