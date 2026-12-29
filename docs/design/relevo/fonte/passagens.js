/**
 * AS PASSAGENS: rampa, escada talhada e pontes. Só por elas a ficha muda de andar. A escada entra na rocha (60% no topo,
 * 40% para fora) e a ponte liga dois topos por cima do vão, deixando passar por baixo.
 */
import { comprimento, mistura, naFaixa } from './contas.js'
import { degrausDaMontanha } from './montanha.js'

/** Quadrados de chão que cada um gasta por 1 de altura. */
export const COMPRIDO = { rampa: 2, escada: 1 }
export const PONTES = { pedra: { vao: 14, desnivel: 2, largura: 2 }, corda: { vao: 24, desnivel: 3, largura: 1.5 } }
/** Espaço livre para passar por baixo de uma ponte. */
export const FOLGA_EMBAIXO = 2
/** Subida que uma perna vence, por quadrado andado: 0,6 a cada meio quadrado. */
const LADEIRA = 1.2
const PATAMAR = 1

const celula = (M, x, y) => {
  const i = Math.floor(x * 2)
  const j = Math.floor(y * 2)
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}
const chaoLivre = (M, q) => q >= 0 && !M.face[q] && !M.agua[q] && !M.pass[q]
const noAndar = (M, x, y, h) => {
  const q = celula(M, x, y)
  return chaoLivre(M, q) && M.H[q] === h
}

/**
 * Os lances que uma linha pede: um por andar que ela atravessa. `{ lances: [{ a, b, de, para }], recusa }`, com `a`
 * embaixo e `b` em cima.
 */
export function lancesNaLinha(M, p0, p1, largura, tipo) {
  const comprida = comprimento(p1[0] - p0[0], p1[1] - p0[1])
  if (comprida < 0.5) return { lances: [], recusa: 'curta' }
  const [ux, uy] = [(p1[0] - p0[0]) / comprida, (p1[1] - p0[1]) / comprida]
  const no = (s) => celula(M, p0[0] + ux * s, p0[1] + uy * s)
  const lances = []
  let recusa = null
  let firme = null
  // A ponta que caiu na rocha procura o chão um pouco além dela.
  const comeco = chaoLivre(M, no(0)) ? 0 : -5
  const fim = chaoLivre(M, no(comprida)) ? comprida : comprida + 5
  for (let s = comeco; s <= fim; s += 0.25) {
    const q = no(s)
    if (q < 0 || M.agua[q]) {
      firme = null
      if (q >= 0) recusa = 'agua'
      continue
    }
    if (!chaoLivre(M, q)) continue
    if (firme && firme.h !== M.H[q]) {
      const sobe = M.H[q] > firme.h
      const baixo = sobe ? firme.s : s
      const alto = sobe ? s : firme.s
      const em = (t) => [p0[0] + ux * t, p0[1] + uy * t]
      const lance = encaixarLance(M, em(baixo), em(alto), Math.min(firme.h, M.H[q]), Math.max(firme.h, M.H[q]), largura, tipo)
      // Num alto estreito a subida de um lado ocupa o lugar da descida do outro: fica a que o traço encontrou antes.
      const ultimo = lances[lances.length - 1]
      if (lance && !(ultimo && encostam(ultimo, lance, ux, uy))) lances.push(lance)
      else recusa = 'espaco'
    }
    firme = { s, h: M.H[q] }
  }
  return { lances, recusa: lances.length ? null : recusa || 'mesmoAndar' }
}

/** Os dois lances dividem o mesmo pedaço do traço? */
function encostam(m, n, ux, uy) {
  const trecho = (f) => [f.a, f.b].map(([x, y]) => x * ux + y * uy).sort((i, j) => i - j)
  const [[m0, m1], [n0, n1]] = [trecho(m), trecho(n)]
  return Math.min(m1, n1) - Math.max(m0, n0) > -PATAMAR
}

/** Quanto a escada pode andar para o lado (em quadrados) e girar (em radianos) quando o traço exato não cabe. */
const JEITINHOS = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.22], [0, -0.22], [1, 0], [-1, 0], [0, 0.45], [0, -0.45], [1, 0.3], [-1, -0.3], [1, -0.3], [-1, 0.3], [2, 0], [-2, 0]]

/** O lance no lugar do traço ou no mais perto dele em que cabe: a mão não acerta o prumo da rocha. */
function encaixarLance(M, baixo, alto, ...resto) {
  const l = comprimento(alto[0] - baixo[0], alto[1] - baixo[1])
  const [ux, uy] = [(alto[0] - baixo[0]) / l, (alto[1] - baixo[1]) / l]
  const [mx, my] = [(alto[0] + baixo[0]) / 2, (alto[1] + baixo[1]) / 2]
  for (const [lado, giro] of JEITINHOS) {
    const [c, s] = [Math.cos(giro), Math.sin(giro)]
    const [vx, vy] = [ux * c - uy * s, ux * s + uy * c]
    const meio = l / 2 + (lado || giro ? 0.6 : 0)
    const [x, y] = [mx - uy * lado, my + ux * lado]
    const lance = assentarLance(M, [x - vx * meio, y - vy * meio], [x + vx * meio, y + vy * meio], ...resto)
    if (lance) return lance
  }
  return null
}

/** Do pé (`baixo`) ao topo (`alto`) de uma face: onde a escada começa e acaba, ou `null` se não cabe. */
function assentarLance(M, baixo, alto, de, para, largura, tipo) {
  const l = comprimento(alto[0] - baixo[0], alto[1] - baixo[1])
  const [ux, uy] = [(alto[0] - baixo[0]) / l, (alto[1] - baixo[1]) / l]
  const em = (r, v) => [baixo[0] + ux * r - uy * v, baixo[1] + uy * r + ux * v]
  const meia = largura / 2
  let comeca = Infinity
  let acaba = -Infinity
  // A beira pode vir torta: a face é medida nos dois lados e no meio da escada.
  for (const v of [-meia, 0, meia]) {
    let r = -3
    while (r < l + 3 && noAndar(M, ...em(r, v), de)) r += 0.125
    if (r === -3) return null
    comeca = Math.min(comeca, r)
    while (r < l + 6 && !noAndar(M, ...em(r, v), para)) r += 0.125
    if (r >= l + 6) return null
    acaba = Math.max(acaba, r)
  }
  const passa = Math.max(0, (para - de) * COMPRIDO[tipo] - (acaba - comeca))
  const ra = comeca - passa * 0.4 - 0.15
  const rb = acaba + passa * 0.6 + 0.15
  for (const v of [-meia, 0, meia]) {
    for (let r = ra - PATAMAR; r < comeca - 0.05; r += 0.25) if (!noAndar(M, ...em(r, v), de)) return null
    for (let r = rb + PATAMAR; r > acaba + 0.3; r -= 0.25) if (!noAndar(M, ...em(r, v), para)) return null
  }
  return { tipo, a: em(ra, 0), b: em(rb, 0), largura, de, para }
}

/** A passagem guardada ainda liga os mesmos dois andares? */
export function conferirPassagem(M, f) {
  const meia = f.largura / 2 - 0.1
  const l = comprimento(f.b[0] - f.a[0], f.b[1] - f.a[1])
  const [ux, uy] = [(f.b[0] - f.a[0]) / l, (f.b[1] - f.a[1]) / l]
  for (const v of [-meia, 0, meia]) {
    for (const r of [0.3, 0.7]) {
      if (!noAndar(M, f.a[0] - ux * r - uy * v, f.a[1] - uy * r + ux * v, f.de)) return false
      if (!noAndar(M, f.b[0] + ux * r - uy * v, f.b[1] + uy * r + ux * v, f.para)) return false
    }
  }
  for (let r = 0; r <= l; r += 0.25) {
    const q = celula(M, f.a[0] + ux * r, f.a[1] + uy * r)
    if (q < 0 || M.agua[q] || M.pass[q] || M.H[q] < f.de || M.H[q] > f.para) return false
  }
  return true
}

export function marcarPassagem(M, f) {
  const l = comprimento(f.b[0] - f.a[0], f.b[1] - f.a[1])
  const alcance = l / 2 + f.largura
  const [cx, cy] = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]
  M.passagens.push({ tipo: f.que || f.tipo, a: f.a, b: f.b, largura: f.largura, de: f.de, para: f.para, id: f.id, daMontanha: Boolean(f.daMontanha) })
  const numero = M.passagens.length
  for (let j = Math.max(0, Math.floor((cy - alcance) * 2)); j <= Math.min(M.A - 1, (cy + alcance) * 2); j += 1) {
    for (let i = Math.max(0, Math.floor((cx - alcance) * 2)); i <= Math.min(M.L - 1, (cx + alcance) * 2); i += 1) {
      const [r, v] = naFaixa(f.a, f.b, (i + 0.5) / 2, (j + 0.5) / 2)
      if (r < 0 || r > l || Math.abs(v) > f.largura / 2 + 0.05) continue
      const q = j * M.L + i
      M.pass[q] = numero
      M.face[q] = 0
      M.Z[q] = mistura(f.de, f.para, r / l)
    }
  }
}

/** Uma escada entre cada par de andares seguidos, em lados alternados da frente da montanha. */
export function acharEscadasDaMontanha(M, m, base) {
  const { meios } = degrausDaMontanha(m)
  const achadas = []
  meios.forEach((meio, n) => {
    const lado = n % 2 ? -1 : 1
    for (const vira of [0.62, 0.35, 0.9, 0.1, -0.35, 1.2, -0.7, 1.6, -1.1, 2.1, -1.6, 2.7]) {
      const a = Math.PI / 2 + lado * vira
      const [dx, dy] = [Math.cos(a), Math.sin(a)]
      const longe = [meio.x + dx * (meio.raio * 1.7 + 5), meio.y + dy * (meio.raio * 1.7 + 5)]
      const perto = [meio.x + dx * meio.raio * 0.25, meio.y + dy * meio.raio * 0.25]
      const { lances } = lancesNaLinha(M, longe, perto, 2, 'escada')
      const boa = lances.find((p) => p.de === base + meio.baixo && p.para === base + meio.altura && achadas.every((o) => comprimento(o.a[0] - p.a[0], o.a[1] - p.a[1]) > 3))
      if (!boa) continue
      achadas.push(boa)
      return
    }
  })
  return achadas
}

// ---------------------------------------------------------------- pontes

/** Encosta as pontas nos dois topos: a ponte começa um passo para dentro da beira. `{ a, b }` ou `{ recusa }`. */
export function encaixarPonte(M, p0, p1, tipo) {
  const l = comprimento(p1[0] - p0[0], p1[1] - p0[1])
  if (l < 1.5) return { recusa: 'curta' }
  const topo = (de, para) => {
    const [ux, uy] = [(para[0] - de[0]) / l, (para[1] - de[1]) / l]
    const livre = (s) => chaoLivre(M, celula(M, de[0] + ux * s, de[1] + uy * s))
    let s = 0
    if (!livre(0)) {
      while (s > -5 && !livre(s)) s -= 0.25
      if (!livre(s)) return null
    }
    const h = M.H[celula(M, de[0] + ux * s, de[1] + uy * s)]
    while (s < l - 1 && livre(s + 0.25) && M.H[celula(M, de[0] + ux * (s + 0.25), de[1] + uy * (s + 0.25))] === h) s += 0.25
    return [de[0] + ux * (s - 0.6), de[1] + uy * (s - 0.6)]
  }
  const a = topo(p0, p1)
  const b = topo(p1, p0)
  if (!a || !b) return { recusa: 'semTopo' }
  const ponte = { tipo, a, b, largura: PONTES[tipo].largura }
  const { recusa } = conferirPonte(M, ponte)
  return recusa ? { recusa } : { ponte }
}

/** As duas pontas em chão de andar, o vão mais baixo que elas, e o tamanho e o desnível que aquela ponte aguenta. */
export function conferirPonte(M, f) {
  const limite = PONTES[f.que || f.tipo]
  const l = comprimento(f.b[0] - f.a[0], f.b[1] - f.a[1])
  if (l > limite.vao) return { recusa: 'comprida' }
  const [ux, uy] = [(f.b[0] - f.a[0]) / l, (f.b[1] - f.a[1]) / l]
  const [qa, qb] = [celula(M, ...f.a), celula(M, ...f.b)]
  if (!chaoLivre(M, qa) || !chaoLivre(M, qb)) return { recusa: 'semTopo' }
  const [za, zb] = [M.H[qa], M.H[qb]]
  if (Math.abs(za - zb) > limite.desnivel) return { recusa: 'desnivel' }
  let vao = 0
  for (let s = 0.5; s < l - 0.5; s += 0.25) {
    const q = celula(M, f.a[0] + ux * s, f.a[1] + uy * s)
    const z = mistura(za, zb, s / l)
    if (q < 0 || M.Z[q] > z + 0.6) return { recusa: 'tapada' }
    // Rio raso também se atravessa por ponte: a água segura a ficha mesmo sem buraco.
    if (M.agua[q] || M.Z[q] < z - 0.9) vao += 0.25
  }
  return vao < 1 ? { recusa: 'semVao' } : { za, zb }
}

export function marcarPonte(M, f) {
  M.pontes.push(f)
  const l = comprimento(f.b[0] - f.a[0], f.b[1] - f.a[1])
  for (let s = 0; s <= l; s += 0.25) {
    for (let v = -f.largura / 2; v <= f.largura / 2; v += 0.25) {
      const [ux, uy] = [(f.b[0] - f.a[0]) / l, (f.b[1] - f.a[1]) / l]
      const q = celula(M, f.a[0] + ux * s - uy * v, f.a[1] + uy * s + ux * v)
      if (q < 0) continue
      const falta = mistura(f.za, f.zb, s / l) - M.Z[q]
      if (falta > 0.6 && falta < FOLGA_EMBAIXO) M.sob[q] = 1
    }
  }
}

/** Altura do piso da ponte num ponto, ou `null` fora dela. */
export function pisoDaPonte(p, x, y, folga = 0) {
  const [s, v, l] = naFaixa(p.a, p.b, x, y)
  return s < -folga || s > l + folga || Math.abs(v) > p.largura / 2 + folga ? null : mistura(p.za, p.zb, Math.max(0, Math.min(1, s / l)))
}

// ---------------------------------------------------------------- o passo

const podePisar = (M, q) => q >= 0 && !M.face[q] && !M.agua[q] && !M.sob[q]

/** Onde a ficha está de pé: a altura do chão ou a do piso da ponte. */
export function alturaDaFicha(M, ficha) {
  if (ficha.camada !== 'chao') {
    const p = M.pontes.find((v) => v.id === ficha.camada)
    const z = p && pisoDaPonte(p, ficha.x, ficha.y, 0.6)
    if (z !== null && z !== undefined) return z
  }
  const q = celula(M, ficha.x, ficha.y)
  return q < 0 ? 0 : M.Z[q]
}

/** De um ponto a outro pelo chão: nada em pé no meio e ladeira que uma perna vence. */
function peloChao(M, x0, y0, x1, y1) {
  const d = comprimento(x1 - x0, y1 - y0)
  const n = Math.max(1, Math.ceil(d / 0.25))
  let z = M.Z[celula(M, x0, y0)]
  for (let k = 1; k <= n; k += 1) {
    const q = celula(M, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n)
    if (!podePisar(M, q) || Math.abs(M.Z[q] - z) > LADEIRA * 0.5 + 0.02) return false
    z = M.Z[q]
  }
  return true
}

/**
 * Um passo de um quadrado; devolve a ficha nova ou a mesma, se não dá. Só se troca de camada na ponta da ponte, onde o
 * piso dela e o chão estão na mesma altura.
 */
export function andar(M, ficha, dx, dy) {
  const [x, y] = [ficha.x + dx, ficha.y + dy]
  const alvo = celula(M, x, y)
  if (alvo < 0) return ficha
  if (ficha.camada === 'chao') {
    if (peloChao(M, ficha.x, ficha.y, x, y)) return { ...ficha, x, y }
    for (const p of M.pontes) {
      const z = pisoDaPonte(p, x, y, 0.2)
      const daqui = pisoDaPonte(p, ficha.x, ficha.y, 1.3)
      if (z === null || daqui === null) continue
      const [s, , l] = naFaixa(p.a, p.b, ficha.x, ficha.y)
      if ((s < 1.6 || s > l - 1.6) && Math.abs(M.Z[celula(M, ficha.x, ficha.y)] - daqui) <= 0.6) return { ...ficha, x, y, camada: p.id }
    }
    return ficha
  }
  const p = M.pontes.find((v) => v.id === ficha.camada)
  if (!p) return ficha
  const daqui = pisoDaPonte(p, ficha.x, ficha.y, 0.6)
  if (podePisar(M, alvo) && daqui !== null && Math.abs(M.Z[alvo] - daqui) <= 0.6) return { ...ficha, x, y, camada: 'chao' }
  return pisoDaPonte(p, x, y, 0.2) === null ? ficha : { ...ficha, x, y }
}

const RUMOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Caminho a pé até um quadrado, por chão, escada e ponte; `conhece(x, y)` limita ao que ela já viu. `null` se não há. */
export function caminhoAte(M, ficha, x, y, conhece = () => true) {
  const [ax, ay] = [Math.floor(x) + 0.5, Math.floor(y) + 0.5]
  const chave = (f) => `${f.x}|${f.y}|${f.camada}`
  const comeco = { ...ficha }
  const veio = new Map([[chave(comeco), null]])
  let fila = [comeco]
  while (fila.length) {
    const proxima = []
    for (const f of fila) {
      for (const [dx, dy] of RUMOS) {
        const g = andar(M, f, dx, dy)
        if (g === f || !conhece(g.x, g.y)) continue
        // Na diagonal um dos dois lados tem de dar passagem: a ficha não corta quina de rocha.
        if (dx && dy && andar(M, f, dx, 0) === f && andar(M, f, 0, dy) === f) continue
        const k = chave(g)
        if (veio.has(k)) continue
        veio.set(k, f)
        if (g.x === ax && g.y === ay) {
          const caminho = [g]
          for (let v = f; chave(v) !== chave(comeco); v = veio.get(chave(v))) caminho.push(v)
          return caminho.reverse()
        }
        proxima.push(g)
      }
    }
    fila = proxima
  }
  return null
}

/** O quadrado em que dá para ficar de pé mais perto de um ponto, no mesmo andar se `h` vier. */
export function lugarLivre(M, x, y, h = null) {
  const [bx, by] = [Math.floor(x) + 0.5, Math.floor(y) + 0.5]
  const serve = (cx, cy) => [[0, 0], [0.24, 0.24], [-0.24, 0.24], [0.24, -0.24], [-0.24, -0.24]].every(([i, j]) => {
    const q = celula(M, cx + i, cy + j)
    return podePisar(M, q) && (h === null || M.H[q] === h)
  })
  for (let r = 0; r < 40; r += 1) for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) if (Math.max(Math.abs(i), Math.abs(j)) === r && serve(bx + i, by + j)) return { x: bx + i, y: by + j, camada: 'chao' }
  return h === null ? { x: bx, y: by, camada: 'chao' } : lugarLivre(M, x, y)
}
