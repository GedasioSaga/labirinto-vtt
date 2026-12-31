/**
 * A BARRAGEM: um muro alto de través no rio, com o lago cheio atrás e o rio baixo na frente. `assentar` acha o lugar e diz a
 * água nova; `pecas` monta o muro com sólidos. Vista do alto, a face que desce para o lado do rio baixo é o que conta a
 * altura: por ela a água das comportas abertas escorre em lâmina até a espuma do pé.
 */
import { campoDoEstado } from '../agua.js'
import { comprimento, curto, distanciaDoRetangulo, entre, medirLinha, sorte } from '../contas.js'
import { cantosDoMonumento } from '../imperio/obstaculos.js'
import { linhaDaRua } from '../ruas.js'
import { deFabrica, faixa, intocaveis, liga, medida, quadrados } from './controles.js'
import { lugarNoRio, meiaNoPonto, riachoDoCampo, riosDaCidade } from './rios.js'
import { daqui } from './solidos.js'

export const MATERIAIS = [['pedra', 'Pedra'], ['madeira', 'Madeira'], ['metal', 'Metal']]
export const ESCOLHAS_DA_BARRAGEM = [
  { id: 'material', nome: 'Material', controle: 'opcoes', itens: MATERIAIS, fabrica: 'pedra', quando: 'naHora', aVista: true },
  medida('comportas', 'Comportas', [1, 9, 1], 5, { aVista: true }),
  medida('abertas', 'Comportas abertas', [0, 9, 1], 3, { aVista: true }),
  faixa('onde', 'Onde no rio', ['Rio acima', 'Rio abaixo'], 0.25, { aVista: true }),
  medida('largura', 'Largura', [24, 110, 2], 46, { dizer: quadrados }),
  medida('altura', 'Altura', [3, 12, 1], 7, { dizer: quadrados }),
  faixa('lago', 'Lago atrás', ['Estreito', 'Largo'], 0.5),
  liga('arco', 'Muro em arco', 'Curvo contra a correnteza', true),
  liga('torres', 'Torres', 'Nas pontas e ao lado das comportas', true),
  liga('maquinas', 'Casa de máquinas', "Com roda d'água e canal", true),
  liga('vira', 'Virar a correnteza', 'O lago passa para o outro lado', false),
]
const DE_FABRICA = deFabrica(ESCOLHAS_DA_BARRAGEM)

/** Quanto de rio a barragem precisa atrás e na frente. */
const [ATRAS, NA_FRENTE] = [40, 26]
/** Até onde o rio corre baixo na frente dela. */
const RIO_BAIXO = 110
const [CRISTA, PASSO_DO_RIO] = [1.7, 6]
const faceDe = (altura) => altura * 0.72

/**
 * Acha o lugar e devolve `{ posta, formas, chao }`: onde ela fica, a água que ela faz e os retângulos de que as casas saem.
 * `null` quando não há rio nem campo em que ela caiba.
 */
export function assentar(estado, escolhas) {
  const e = { ...DE_FABRICA, ...escolhas }
  const q = (k) => sorte(estado.semente, 9100 + k)
  let base = estado
  let riacho = null
  let rios = riosDaCidade(estado)
  if (!rios.length) {
    const p = riachoDoCampo(estado, q)
    if (!p) return null
    riacho = { faz: 'agua', p, raio: 4.6, beira: 'praia' }
    base = { ...estado, agua: { ...(estado.agua || { base: 'terra', cor: 'rio', ondas: 0.6 }), formas: [...(estado.agua ? estado.agua.formas : []), { id: 0, ...riacho }] } }
    rios = riosDaCidade(base)
  }
  const campo = campoDoEstado(base, false)
  const lugar = rios.map((rio) => ondeNoRio(estado, campo, rio, e, escolhas.onde !== undefined)).filter(Boolean).sort((a, b) => a.nota - b.nota)[0]
  if (!lugar) return null
  const { rio, s, x, y, g, meia, lado } = lugar
  const em = daqui(x, y, g)
  // As pontas do muro param antes do monumento mais perto; o rio é o mínimo que ele fecha.
  const minima = Math.ceil(meia * 2 + 14)
  const monumentos = (estado.monumentos || []).map((m) => cantosDoMonumento(m))
  const bate = (l) => [-1, 1].some((d) => monumentos.some((P) => distanciaDoRetangulo(P, em(0, d * meia), em(0, (d * l) / 2)) < 9))
  let larga = Math.max(e.largura, minima)
  while (larga - 2 >= minima && bate(larga)) larga -= 2
  const posta = { x: curto(x), y: curto(y), g: curto(g), meia: curto(meia), larga }

  // O lago: sai do muro com a largura dele e se espalha rio acima, com enseadas.
  const comprido = 30 + e.lago * 62
  const [de, ate] = [[], []]
  const paradas = intocaveis(estado)
  for (let u = 1.2, k = 0; u < comprido; u += 4, k += 1) {
    const no = s - u * lado
    if (no < 0 || no > rio.total) break
    const l = lugarNoRio(rio, no)
    const gl = l.g + (lado < 0 ? Math.PI : 0)
    const t = u / comprido
    // Perto do muro a margem é reta como ele; dali em diante cada lado tem o recorte dele.
    const cheia = Math.sin(Math.min(1, t * 1.25 + 0.42) * Math.PI) ** 0.7
    const junto = 1 - entre(u / 12, 0, 1)
    const meiaDe = (n) => Math.max(meia + 1.5, (larga / 2 - 3.2) * (junto + (1 - junto) * cheia * (0.72 + e.lago * 0.75 + (q(n * 40 + Math.floor(k / 2)) - 0.5) * 0.34)))
    // O lago não alaga monumento, castelo nem praça: ali a margem encolhe até o rio de sempre.
    const encolher = (c, rumo, m, paraLa) => {
      const para = (v) => paradas.some(([a, b, r]) => comprimento(c[0] - Math.sin(rumo) * v * paraLa - a, c[1] + Math.cos(rumo) * v * paraLa - b) < r + 3)
      let v = meia
      while (v + 1 < m && !para(v + 1)) v += 1
      return v + 1 < m ? v : m
    }
    const c = junto > 0 ? [x - Math.cos(g) * u, y - Math.sin(g) * u] : [l.x, l.y]
    const rumo = junto > 0 ? g : gl
    const [m1, m2] = [encolher(c, rumo, meiaDe(1), 1), encolher(c, rumo, meiaDe(2), -1)]
    de.push([c[0] - Math.sin(rumo) * m1, c[1] + Math.cos(rumo) * m1])
    ate.push([c[0] + Math.sin(rumo) * m2, c[1] - Math.cos(rumo) * m2])
  }
  // No pé do muro a margem leva pontos juntos: num trecho comprido o recorte da praia passaria para o outro lado dele.
  const [a, b] = [ate[0], de[0]]
  const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / 4)
  const noMuro = Array.from({ length: Math.max(0, n - 1) }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n])
  const lago = { faz: 'agua', p: [...de, ...ate.reverse(), ...noMuro].map((v) => v.map(curto)), beira: 'praia' }
  // O rio baixo: pontos dele daqui para baixo, com quanto a água recua em cada um. Fechadas as comportas, quase seca.
  const baixos = []
  for (let u = 1; u < RIO_BAIXO; u += PASSO_DO_RIO) {
    const no = s + u * lado
    if (no < 0 || no > rio.total) break
    baixos.push([...rio.em(no).map(curto), curto(u / RIO_BAIXO)])
  }
  const face = faceDe(e.altura)
  const cantos = (u0, u1, v0, v1) => [em(u0, v0), em(u1, v0), em(u1, v1), em(u0, v1)]
  const maquinas = maquinasDe(posta, e)
  return { posta: { ...posta, baixos }, formas: [...(riacho ? [riacho] : []), lago], chao: [cantos(-7, face + 4, -larga / 2 - 9, larga / 2 + 9), ...(e.maquinas ? [cantos(maquinas.u - 7, maquinas.u + 7, maquinas.v - 6, maquinas.v + 6)] : [])] }
}

const maquinasDe = ({ meia }, { altura }) => ({ u: faceDe(altura) + 9.5, v: meia + 7.5 })

/** O melhor ponto do rio: longe das casas, das ruas e das muralhas, e perto da cidade. Com `pedido`, o que ele escolheu. */
function ondeNoRio(estado, campo, rio, e, pedido) {
  if (rio.total < ATRAS + NA_FRENTE + 4) return null
  const centro = [estado.largura / 2, estado.altura / 2]
  const muros = estado.muralhas.map((m) => (m.fechada ? [...m.p, m.p[0]] : m.p))
  let melhor = null
  for (const lado of e.vira ? [-1, 1] : [1, -1]) {
    const [s0, s1] = lado > 0 ? [ATRAS, rio.total - NA_FRENTE] : [rio.total - ATRAS, NA_FRENTE]
    const passos = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 3))
    for (let k = 0; k <= passos; k += 1) {
      const t = k / passos
      const s = s0 + (s1 - s0) * t
      const l = lugarNoRio(rio, s)
      const g = l.g + (lado < 0 ? Math.PI : 0)
      const m = meiaNoPonto(campo, l.x, l.y, -Math.sin(g), Math.cos(g))
      if (!m) continue
      const [x, y] = [l.x - Math.sin(g) * m.desvio, l.y + Math.cos(g) * m.desvio]
      if (Math.min(x, y, estado.largura - x, estado.altura - y) < 12) continue
      const larga = Math.max(e.largura, m.meia * 2 + 14)
      const lugar = { rio, s, x, y, g, meia: m.meia, lado }
      if (pedido) {
        const nota = Math.abs(t - e.onde) - rio.total * 1e-4
        if (!melhor || nota < melhor.nota) melhor = { ...lugar, nota }
        continue
      }
      const longe = comprimento(x - centro[0], y - centro[1])
      // O lago fica para trás: conta-se o que há em volta de um ponto um pouco rio acima.
      const [lx, ly] = [x - Math.cos(g) * 14, y - Math.sin(g) * 14]
      const casas = estado.casas.reduce((n, c) => n + (comprimento(c[1] - lx, c[2] - ly) < larga * 0.7 ? 1 : 0), 0)
      const noMuro = muros.some((p) => cruza(p, x, y, g, larga)) ? 50 : 0
      const naRua = estado.ruas.reduce((n, r) => n + (r.beco ? 0 : cruza(linhaDaRua(r), x, y, g, larga) ? 1 : 0), 0) * 14
      const nota = casas * 3 + noMuro + naRua + longe * 0.16 + (Math.cos(g) * (centro[0] - x) + Math.sin(g) * (centro[1] - y) < 0 ? 40 : 0)
      if (!melhor || nota < melhor.nota) melhor = { ...lugar, nota }
    }
    // A ordem das duas direções só decide o empate; `vira` obriga a primeira.
    if (melhor && (pedido || e.vira)) break
  }
  return melhor
}
/** A linha passa pelo muro da barragem? */
function cruza(p, x, y, g, larga) {
  const medidaDela = medirLinha(p)
  for (let s = 0; s <= medidaDela.total; s += 3) {
    const [px, py] = medidaDela.em(s)
    const [dx, dy] = [px - x, py - y]
    if (Math.abs(dx * Math.cos(g) + dy * Math.sin(g)) < 7 && Math.abs(dy * Math.cos(g) - dx * Math.sin(g)) < larga / 2 + 6) return true
  }
  return false
}

/** Onde fica cada comporta, contando do meio: `{ v, larga, aberta }`. */
function comportasDe(posta, escolhas) {
  const e = { ...DE_FABRICA, ...escolhas }
  const n = e.comportas
  const cada = Math.min((posta.meia * 2 + 6) / n, 6.4)
  // A primeira a abrir é a do meio, e as outras vão saindo para os lados.
  const vez = Array.from({ length: n }, (_, k) => k).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2) || a - b)
  const abertas = new Set(vez.slice(0, Math.min(e.abertas, n)))
  return Array.from({ length: n }, (_, k) => ({ v: (k - (n - 1) / 2) * cada, larga: cada * 0.66, aberta: abertas.has(k) }))
}

/** Quanto a água recua em cada ponto do rio baixo, para o pintor do nível. */
export function rioBaixo({ posta, ...escolhas }) {
  const e = { ...DE_FABRICA, ...escolhas }
  if (e.rota) return []
  const corre = Math.min(1, e.abertas / e.comportas)
  return posta.baixos.map(([x, y, t]) => [x, y, curto(posta.meia * (0.94 - corre * 0.6) * (1 - t ** 2))])
}

/** Os sólidos, de baixo para cima. */
export function pecas({ posta, ...escolhas }) {
  const e = { ...DE_FABRICA, ...escolhas }
  const { x, y, g, meia, larga } = posta
  const em = daqui(x, y, g)
  const o = []
  const por = (f, u, v, resto) => {
    const [px, py] = em(u, v)
    o.push({ f, x: curto(px), y: curto(py), ...resto, g: curto(g + (resto.g || 0)) })
  }
  const H = e.altura
  const face = faceDe(H)
  const M = {
    pedra: { muro: 'pedra', crista: 'laje', c: undefined, telha: 'ardosia', reforco: 'pedraEscura' },
    madeira: { muro: 'madeira', crista: 'tabua', c: undefined, telha: 'telha', reforco: 'madeira' },
    metal: { muro: 'metal', crista: 'metal', c: undefined, telha: 'verdete', reforco: 'ferro' },
  }[e.material]
  const barriga = e.arco ? larga * 0.1 : 0
  /** Quanto o muro avança rio acima a `v` do meio. */
  const arco = (v) => -barriga * (1 - (v / (larga / 2)) ** 2)
  const linha = (v0, v1, fora = 0) => {
    const n = barriga ? Math.max(1, Math.ceil(Math.abs(v1 - v0) / 4)) : 1
    return Array.from({ length: n + 1 }, (_, k) => {
      const v = v0 + ((v1 - v0) * k) / n
      return em(arco(v) + fora, v).map(curto)
    })
  }
  const fila = (v0, v1, de, ate, resto) => o.push({ f: 'faixa', p: linha(v0, v1), de, ate, ...resto })
  const comportas = comportasDe(posta, escolhas)
  const boca = e.rota ? meia * 0.8 + 2 : 0
  const trechos = boca ? [[-larga / 2, -boca], [boca, larga / 2]] : [[-larga / 2, larga / 2]]

  // As ombreiras: a rocha em que o muro se encaixa, dos dois lados.
  for (const lado of [-1, 1]) {
    const roda = Array.from({ length: 11 }, (_, k) => {
      const a = (k / 11) * Math.PI * 2
      const r = 1 + (sorte(77, Math.round(x), k, lado) - 0.5) * 0.5
      return em(Math.cos(a) * (face + 5) * r + face * 0.3, lado * (larga / 2 + 3.4) + Math.sin(a) * 5.2 * r).map(curto)
    })
    o.push({ f: 'mancha', p: roda, z0: 0, z1: curto(H * 0.55), m: 'rocha', talude: 2.6 })
    o.push({ f: 'mancha', p: roda.map(([px, py], k) => [px, py].map((v, n) => curto(v + (em(face * 0.3 - 1, lado * (larga / 2 + 4))[n] - v) * (0.42 + sorte(78, k) * 0.12)))), z0: curto(H * 0.55), z1: curto(H * 0.9), m: 'rocha', talude: 1.8, c: [162, 153, 136] })
  }
  for (const [v0, v1] of trechos) {
    // O muro inteiro faz a sombra; o pé e a face só dão a cara dele.
    fila(v0, v1, -CRISTA - face - 1.5, -CRISTA - face + 0.2, { z0: 0, z1: 0.5, m: 'pedraEscura' })
    fila(v0, v1, -CRISTA - face, -CRISTA, { z0: 0, z1: H, m: M.muro, rampa: -1, fiada: e.material === 'madeira' ? 0.8 : 1, sombra: 0.5 })
  }
  // Os contrafortes sobem pela face, entre uma comporta e outra.
  const cada = comportas[1] ? comportas[1].v - comportas[0].v : 6.4
  for (let v = comportas[0].v - cada / 2; v > -larga / 2 + 2; v -= cada) reforcar(v)
  for (let v = comportas[0].v + cada / 2; v < larga / 2 - 2; v += cada) reforcar(v)
  function reforcar(v) {
    if (Math.abs(v) < boca + 1) return
    por('caixa', arco(v) + CRISTA + face * 0.5, v, { a: face + 1, b: e.material === 'madeira' ? 0.7 : 1.1, z0: 0, z1: curto(H * 0.32), m: M.reforco, atraves: false })
  }
  for (const c of comportas) {
    if (Math.abs(c.v) < boca + 1) continue
    const u = arco(c.v)
    if (c.aberta) {
      // A lâmina e a espuma onde ela bate.
      por('caixa', u + CRISTA + face * 0.5, c.v, { a: face + 1.6, b: c.larga, z0: 0, z1: 0, m: 'queda', cai: 1 })
      for (let k = 0; k < 5; k += 1) por('ovo', u + CRISTA + face + 1.2 + k * 0.9, c.v + (sorte(79, k, Math.round(c.v * 4)) - 0.5) * 1.6, { a: 2.2 - k * 0.24, b: c.larga * (0.62 + k * 0.05), z0: 0, z1: 0, m: 'espuma', opaco: curto(0.85 - k * 0.15) })
    } else {
      por('caixa', u + CRISTA + face * 0.42, c.v, { a: face * 0.8, b: c.larga, z0: 0, z1: 0, m: 'pedraEscura', c: [84, 80, 76] })
      por('caixa', u + CRISTA + face * 0.3, c.v, { a: face * 0.42, b: c.larga * 0.92, z0: 0, z1: 0.2, m: e.material === 'madeira' ? 'madeira' : 'metal', fiada: 0.7, gasto: 0.9 })
    }
  }
  // A crista: a passarela entre dois parapeitos, com o guincho de cada comporta.
  for (const [v0, v1] of trechos) {
    fila(v0, v1, -CRISTA, CRISTA, { z0: 0, z1: curto(H * 0.72), m: M.crista, atraves: true })
    fila(v0, v1, -CRISTA, -CRISTA + 0.42, { z0: 0, z1: 0.6, m: M.muro, fiada: 0.9 })
    fila(v0, v1, CRISTA - 0.42, CRISTA, { z0: 0, z1: 0.6, m: M.muro, fiada: 0.9 })
  }
  for (const c of comportas) {
    if (Math.abs(c.v) < boca + 1) continue
    const u = arco(c.v)
    if (c.aberta) por('caixa', u - CRISTA - 0.55, c.v, { a: 0.5, b: c.larga, z0: 0, z1: 1.2, m: e.material === 'madeira' ? 'madeira' : 'metal', fiada: 0.8, gasto: 0.8 })
    por('caixa', u - 0.7, c.v, { a: 0.7, b: c.larga * 0.8, z0: 0, z1: 1.2, m: 'madeira', c: [96, 74, 54] })
    for (const lado of [-1, 1]) por('roda', u - 0.7, c.v + lado * c.larga * 0.42, { a: 0.42, furo: 0.2, z0: 1, z1: 1.4, m: 'ferro' })
  }
  if (e.rota) destrocos()
  if (e.torres) {
    const nas = [-larga / 2 + 1.5, larga / 2 - 1.5]
    const doLado = [comportas[0].v - cada / 2 - 1.2, comportas.at(-1).v + cada / 2 + 1.2].filter((v) => Math.abs(v) < larga / 2 - 7 && Math.abs(v) > boca + 3)
    for (const v of [...nas, ...doLado]) torre(v, nas.includes(v))
  }
  if (e.maquinas) casaDeMaquinas()
  return o

  function torre(v, daPonta) {
    const u = arco(v)
    const a = daPonta ? 5 : 4.4
    if (e.material === 'metal') {
      por('roda', u, v, { a: a / 2, z0: 0, z1: curto(H * 0.72 + 4), m: 'metal', lados: 12 })
      por('roda', u, v, { a: a / 2 - 0.5, z0: 0, z1: 1.4, m: 'verdete', topo: 'cupula', gomos: 8 })
      por('roda', u, v, { a: 0.35, z0: 0, z1: 1.6, m: 'ferro' })
      return
    }
    por('caixa', u, v, { a, b: a, z0: 0, z1: curto(H * 0.72 + 4), m: M.muro, fiada: 0.8 })
    por('caixa', u, v, { a: a - 0.9, b: a - 0.9, z0: 0, z1: 1.2, m: M.telha, aguas: 4 })
    por('roda', u, v, { a: 0.28, z0: 0, z1: 1.2, m: 'ouro' })
  }

  /** O que sobrou no meio: blocos do muro caídos no rio, na frente da boca. */
  function destrocos() {
    for (const lado of [-1, 1]) for (let k = 0; k < 5; k += 1) por('caixa', arco(boca) + (sorte(83, k, lado) - 0.4) * face * 1.2, lado * (boca - 0.6 - k * 0.5), { g: sorte(84, k, lado) * 3, a: 2.6 - k * 0.3, b: 1.9 - k * 0.2, z0: 0, z1: curto(1.6 - k * 0.2), m: M.muro, fiada: 0.9 })
    for (let k = 0; k < 16; k += 1) {
      const [h, i] = [sorte(85, k), sorte(86, k)]
      por('caixa', CRISTA + 2 + h * h * 26, (i - 0.5) * meia * 2, { g: h * 9, a: 0.8 + i * 1.7, b: 0.6 + h * 1.1, z0: 0, z1: curto(0.5 + i * 0.6), m: M.muro, fiada: 0.8 })
    }
    for (let k = 0; k < 9; k += 1) por('ovo', arco(0) - 2 + k * 2.6, (sorte(87, k) - 0.5) * meia, { a: 4.4, b: boca * 0.5, z0: 0, z1: 0, m: 'espuma', opaco: curto(0.62 - k * 0.05) })
  }

  /** A casa na margem, com a roda na água e o cano grosso (ou o canal) que vem do muro. */
  function casaDeMaquinas() {
    const { u, v } = maquinasDe(posta, e)
    const deMetal = e.material === 'metal'
    if (deMetal) for (const k of [0, 1]) por('cano', arco(v - k * 2.2) + CRISTA + 0.5, v - 1 + k * 2.2, { a: curto(u - 4 - arco(v - k * 2.2) - CRISTA), b: 0.7, z0: 0, z1: 1, m: 'bronze' })
    else {
      por('caixa', (arco(v) + CRISTA + face + u - 4) / 2, v - 5.6, { a: curto(u - arco(v) - CRISTA), b: 2.2, z0: 0, z1: 0.6, m: 'pedra', fiada: 0.6 })
      por('caixa', (arco(v) + CRISTA + face + u - 4) / 2, v - 5.6, { a: curto(u - arco(v) - CRISTA), b: 1.2, z0: 0, z1: 0, m: 'queda', cai: 1 })
    }
    por('caixa', u, v, { a: 10, b: 7.4, z0: 0, z1: 3, m: deMetal ? 'metal' : 'pedra' })
    por('caixa', u, v, { a: 10.4, b: 7.8, z0: 0, z1: 1, m: deMetal ? 'verdete' : 'telha', aguas: 2 })
    por('caixa', u + 2.6, v + 1.6, { a: 1.3, b: 1.3, z0: 0, z1: 2.4, m: deMetal ? 'ferro' : 'pedraEscura' })
    por('roda', u + 2.6, v + 1.6, { a: 0.4, z0: 0, z1: 0, m: 'ferro', c: [36, 34, 34] })
    // A roda d'água vista de cima: o aro comprido, as pás de través e o eixo que entra na casa.
    const rv = v - 5.4
    por('caixa', u, rv, { a: 7.6, b: 1.9, z0: 0, z1: 0, m: 'espuma', opaco: 0.55 })
    for (let k = -5; k <= 5; k += 1) por('caixa', u + 3.5 * Math.sin((k / 5.5) * 1.5), rv, { a: 0.28, b: 1.7, z0: 0, z1: curto(1.6 * Math.cos((k / 5.5) * 1.5) + 0.2), m: 'madeira' })
    for (const lado of [-1, 1]) por('caixa', u, rv + lado * 0.85, { a: 7.2, b: 0.22, z0: 0, z1: 1.8, m: 'madeira', c: [112, 82, 54] })
    por('caixa', u, rv + 1.1, { a: 0.5, b: 3, z0: 0, z1: 1.6, m: 'ferro' })
  }
}
