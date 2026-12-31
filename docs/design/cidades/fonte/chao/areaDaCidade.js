/**
 * ONDE É DENTRO: para cada quadrado do mapa, que chão ele tem e quanto falta para a divisa. Com muralha a divisa é o meio
 * do muro, e no portão o chão de dentro transborda um pouco pela estrada; sem ela, a cidade vai até um tanto além das
 * casas. A vila e a aldeia do campo ficam com o chão do campo.
 */
import { aguaEm, campoDoEstado } from '../agua.js'
import { cantosDaCasa, lugarDaCasa, partesDaMuralha, tracosDaMuralha } from '../cidade.js'
import { Blocos, comprimento, dentroDoContorno, entre, varrerContorno, varrerLinha } from '../contas.js'
import { chaoDe, numeroDoChao } from './escolhasDoChao.js'

/** A conta guarda a distância em oitavos de quadrado, para caber num byte. */
export const OITAVOS = 8
const LONGE = 15.8
/** Quanto a divisa se espalha: no muro ela mora embaixo dele; no campo aberto vai de seca a bem suave. */
const [NO_MURO, SECA, SUAVE] = [0.8, 0.6, 12]
/** Uma casa com o pedaço de rua dela. */
const CHAO_DA_CASA = 60
/** De quanto do lugar as casas precisam para ele ser a cidade, e não o campo com uma aldeia. */
const CHEIO_DE_CASAS = 0.2
/** Sem muralha, o ajuntado de casas menor que esta parte da cidade é uma aldeia. */
const PARTE_DA_ALDEIA = 0.06
/** O bairro toma a metade da rua em volta dele. */
const RUA_DO_BAIRRO = 4
/** A metade da avenida das cidades de hoje. */
const RUA_LARGA = 6

const meio = (p) => p.map(([x, y]) => [x / 2, y / 2])

/** Distância ao marcado mais perto, com a etiqueta dele. `d` começa em zero onde se mede; `e` leva a etiqueta junto. */
function espalhar(d, e, L, A) {
  const passa = (q, v, custo) => { if (d[v] + custo < d[q]) [d[q], e[q]] = [d[v] + custo, e[v]] }
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) {
    if (i) passa(q, q - 1, 1)
    if (!j) continue
    passa(q, q - L, 1)
    if (i) passa(q, q - L - 1, 1.41)
    if (i < L - 1) passa(q, q - L + 1, 1.41)
  }
  for (let j = A - 1, q = L * A - 1; j >= 0; j -= 1) for (let i = L - 1; i >= 0; i -= 1, q -= 1) {
    if (i < L - 1) passa(q, q + 1, 1)
    if (j === A - 1) continue
    passa(q, q + L, 1)
    if (i < L - 1) passa(q, q + L + 1, 1.41)
    if (i) passa(q, q + L - 1, 1.41)
  }
}

/** Os pedaços do mapa separados por `muro`, com o tamanho e as casas de cada um. */
function pedacosDoMapa(muro, L, A, casas) {
  const de = new Int32Array(L * A).fill(-1)
  const pedacos = []
  for (let q0 = 0; q0 < de.length; q0 += 1) {
    if (muro[q0] || de[q0] >= 0) continue
    const n = pedacos.length
    const fila = [q0]
    de[q0] = n
    for (let k = 0; k < fila.length; k += 1) {
      const q = fila[k]
      const i = q % L
      for (const v of [i ? q - 1 : -1, i < L - 1 ? q + 1 : -1, q - L, q + L]) if (v >= 0 && v < de.length && !muro[v] && de[v] < 0) {
        de[v] = n
        fila.push(v)
      }
    }
    pedacos.push({ area: fila.length, casas: 0, x: (q0 % L) + 0.5, y: Math.floor(q0 / L) + 0.5 })
  }
  for (const [x, y] of casas) {
    const n = de[entre(Math.floor(y), 0, A - 1) * L + entre(Math.floor(x), 0, L - 1)]
    if (n >= 0) pedacos[n].casas += 1
  }
  return { de, pedacos }
}

/** Os quadrados de dentro (1) quando há muralha que feche, com o meio do muro na divisa; `null` se nenhuma fecha nada. */
function dentroDosMuros(estado, L, A, M) {
  if (!estado.muralhas.length) return null
  const muro = new Uint8Array(L * A)
  for (const m of estado.muralhas) for (const l of tracosDaMuralha(estado, m)) varrerLinha(M, meio(l), Math.max(1.5, m.largura / 2) / 2, (q) => { muro[q] = 1 })
  const campo = campoDoEstado(estado)
  if (campo) for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) if (aguaEm(campo, i + 0.5, j + 0.5) > -0.6) muro[q] = 1
  const { de, pedacos } = pedacosDoMapa(muro, L, A, estado.casas.map((c) => [c[1], c[2]]))
  const cheio = pedacos.map((p) => p.casas > 3 && (p.casas * CHAO_DA_CASA) / p.area > CHEIO_DE_CASAS)
  if (!cheio.some(Boolean)) return null
  // O terreiro do palácio e o pátio entre dois muros têm poucas casas, mas a muralha que os cerca também cerca a cidade.
  for (const m of estado.muralhas) if (m.fechada) {
    const cercados = pedacos.map((p, n) => n).filter((n) => dentroDoContorno(m.p, pedacos[n].x, pedacos[n].y))
    if (cercados.some((n) => cheio[n])) for (const n of cercados) cheio[n] = true
  }
  // O muro e a água ficam com o lado que está mais perto: a divisa cai no meio deles.
  const d = new Float32Array(L * A)
  const e = new Uint8Array(L * A)
  for (let q = 0; q < d.length; q += 1) if (muro[q]) d[q] = 1e6
  else e[q] = cheio[de[q]] ? 1 : 0
  espalhar(d, e, L, A)
  return e
}

/** Sem muralha: até tantos quadrados além das casas e das praças. */
function emVoltaDasCasas(estado, L, A, M, alem) {
  const d = new Float32Array(L * A).fill(1e6)
  const e = new Uint8Array(L * A)
  const aqui = (q) => { d[q] = 0 }
  for (const c of estado.casas) varrerContorno(M, meio(cantosDaCasa(c, 0.6)), aqui)
  for (const p of estado.pracas) varrerContorno(M, meio(p.p), aqui)
  for (const m of estado.monumentos || []) varrerLinha(M, meio([[m.x, m.y], [m.x, m.y]]), 4, aqui)
  espalhar(d, e, L, A)
  const ate = 4 + alem * 14
  const fora = Uint8Array.from(d, (v) => (v <= ate ? 0 : 1))
  const { de, pedacos } = pedacosDoMapa(fora, L, A, estado.casas.map((c) => [c[1], c[2]]))
  const ficam = pedacos.map((p) => estado.ilhas || estado.tipo === 'arquipelago' || p.casas > estado.casas.length * PARTE_DA_ALDEIA)
  return Uint8Array.from(fora, (v, q) => (v || !ficam[de[q]] ? 0 : 1))
}

/** Nas cidades de hoje a cidade é o que os bairros cobrem, com a rua entre eles. */
function dosBairros(estado, L, A, M) {
  const [d, e] = [new Float32Array(L * A).fill(1e6), new Uint8Array(L * A)]
  for (const b of estado.bairros) if (!b.nivel) varrerContorno(M, meio(b.contorno), (q) => { d[q] = 0 })
  espalhar(d, e, L, A)
  return Uint8Array.from(d, (v) => (v <= RUA_LARGA ? 1 : 0))
}

/** Devolve `{ L, A, K, d, abre }`: o chão, a distância até a divisa e quanto ela se espalha. */
function fazerArea(estado) {
  const [L, A] = [Math.ceil(estado.largura) + 1, Math.ceil(estado.altura) + 1]
  const M = { x0: 0, y0: 0, L, A }
  const { qual, passagem, alem } = chaoDe(estado)
  const murado = estado.tema ? null : dentroDosMuros(estado, L, A, M)
  const dentro = estado.tema ? dosBairros(estado, L, A, M) : murado || emVoltaDasCasas(estado, L, A, M, alem)
  const deTodos = numeroDoChao(qual)
  const K = new Uint8Array(L * A)
  if (estado.bairros.some((b) => b.chao)) {
    const [db, eb] = [new Float32Array(L * A).fill(1e6), new Uint8Array(L * A)]
    const etiqueta = new Map(estado.bairros.filter((b) => !b.nivel).map((b) => [b.id, b.chao ? numeroDoChao(b.chao) : 255]))
    const doBairro = (contorno, id) => varrerContorno(M, meio(contorno), (q) => {
      db[q] = 0
      eb[q] = etiqueta.get(id)
    })
    // Onde dois bairros se cobrem vale o que tem chão próprio; e cada casa leva o do bairro dela.
    for (const comChao of [false, true]) for (const b of estado.bairros) if (etiqueta.has(b.id) && Boolean(b.chao) === comChao) doBairro(b.contorno, b.id)
    if (!estado.tema) for (const c of estado.casas) if (etiqueta.has(lugarDaCasa(c).bairro)) doBairro(cantosDaCasa(c, 1), lugarDaCasa(c).bairro)
    espalhar(db, eb, L, A)
    for (let q = 0; q < K.length; q += 1) {
      const proprio = db[q] <= RUA_DO_BAIRRO && eb[q] !== 255 && (dentro[q] || db[q] === 0)
      K[q] = proprio ? eb[q] : dentro[q] ? deTodos : 0
    }
  } else for (let q = 0; q < K.length; q += 1) K[q] = dentro[q] ? deTodos : 0

  // A distância até a divisa, dos dois lados, e o chão de dentro emprestado para fora até onde a passagem alcança.
  const [ate, desde] = [new Float32Array(L * A), new Float32Array(L * A)]
  const emprestado = Uint8Array.from(K)
  for (let q = 0; q < K.length; q += 1) [ate[q], desde[q]] = K[q] ? [0, 1e6] : [1e6, 0]
  espalhar(ate, emprestado, L, A)
  espalhar(desde, new Uint8Array(L * A), L, A)
  const abre = murado ? NO_MURO + passagem * 0.8 : SECA + passagem * SUAVE
  const portoes = new Blocos(16)
  if (murado) for (const m of estado.muralhas) for (const p of partesDaMuralha(estado, m).portoes) {
    const r = p.vao * 0.6 + 3 + passagem * 12
    portoes.por([p.x - r, p.y - r, p.x + r, p.y + r], { ...p, r })
  }
  const d = new Int8Array(L * A)
  const maior = Math.min(LONGE, abre + 1.5)
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) {
    let v = K[q] ? desde[q] - 0.5 : 0.5 - ate[q]
    // O chão de dentro sai pelo portão em leque, pisado e levado pelas rodas.
    if (v < 0 && v > -LONGE * 1.4) for (const p of portoes.perto([i, j, i + 1, j + 1])) v = Math.max(v, abre * (0.9 - (comprimento(i + 0.5 - p.x, j + 0.5 - p.y) / p.r) * 1.9))
    d[q] = Math.round(entre(v, -maior, maior) * OITAVOS)
  }
  return { L, A, K: emprestado, d, abre }
}

const iguais = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
const feitas = new WeakMap()
let ultima = null
/** A área do estado, guardada. Mudou a cidade e a área ficou a mesma? Volta o MESMO objeto, e ninguém repinta. */
export function areaDoEstado(estado) {
  let area = feitas.get(estado)
  if (area) return area
  area = fazerArea(estado)
  if (ultima && ultima.abre === area.abre && ultima.L === area.L && iguais(ultima.K, area.K) && iguais(ultima.d, area.d)) area = ultima
  ultima = area
  feitas.set(estado, area)
  return area
}

/** Quanto este ponto está para dentro da divisa, em quadrados: positivo dentro. */
export function dentroEm({ L, A, d }, x, y) {
  const [u, v] = [entre(x - 0.5, 0, L - 1.001), entre(y - 0.5, 0, A - 1.001)]
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const [f, g, q] = [u - i, v - j, j * L + i]
  const a = d[q] + (d[q + 1] - d[q]) * f
  return (a + (d[q + L] + (d[q + L + 1] - d[q + L]) * f - a) * g) / OITAVOS
}
export const qualEm = ({ L, A, K }, x, y) => K[entre(Math.floor(y), 0, A - 1) * L + entre(Math.floor(x), 0, L - 1)]
/** O chão deste ponto: o número dele, ou zero do lado de fora. */
export const chaoNoPonto = (area, x, y) => (dentroEm(area, x, y) > 0 ? qualEm(area, x, y) : 0)

/** Os quarteirões em que a área mudou, em quadrados; `null` se mudou o mapa ou a largura da passagem. */
export function areaMudada(a, b, lado) {
  if (a === b) return []
  if (!a || !b || a.L !== b.L || a.A !== b.A || a.abre !== b.abre) return null
  const quais = new Set()
  for (let q = 0; q < a.K.length; q += 1) if (a.K[q] !== b.K[q] || a.d[q] !== b.d[q]) quais.add(Math.floor(Math.floor(q / a.L) / lado) * 4096 + Math.floor((q % a.L) / lado))
  return [...quais].map((k) => [(k % 4096) * lado - 3, Math.floor(k / 4096) * lado - 3, ((k % 4096) + 1) * lado + 3, (Math.floor(k / 4096) + 1) * lado + 3])
}

/** Só os quadrados que ela já viu, em `x, y, chão, distância`. */
export function areaConhecida({ L, A, K, d, abre }, pisado, largura) {
  const celas = []
  for (const q of [...pisado].sort((a, b) => a - b)) {
    const [x, y] = [q % largura, Math.floor(q / largura)]
    if (x < L && y < A) celas.push(x, y, K[y * L + x], d[y * L + x])
  }
  return { abre, celas }
}
/** A área que a página dela monta: o que não se viu copia o vizinho visto, para a beira da névoa não mudar de cor. */
export function areaDoPacote({ abre, celas }, largura, altura) {
  const [L, A] = [Math.ceil(largura) + 1, Math.ceil(altura) + 1]
  const [K, d] = [new Uint8Array(L * A), new Int8Array(L * A).fill(-127)]
  const visto = new Uint8Array(L * A)
  for (let k = 0; k < celas.length; k += 4) {
    const q = celas[k + 1] * L + celas[k]
    ;[K[q], d[q], visto[q]] = [celas[k + 2], celas[k + 3], 1]
  }
  for (let k = 0; k < celas.length; k += 4) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const [x, y] = [celas[k] + a, celas[k + 1] + b]
    const q = y * L + x
    if (x < 0 || y < 0 || x >= L || y >= A || visto[q]) continue
    ;[K[q], d[q]] = [celas[k + 2], celas[k + 3]]
  }
  return { L, A, K, d, abre }
}
