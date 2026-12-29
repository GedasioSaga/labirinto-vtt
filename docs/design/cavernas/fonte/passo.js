/**
 * O PASSO: onde se pisa e como se muda de altura. A mesma regra serve à caverna pronta (que confere se dá para chegar a
 * tudo) e à ficha da jogadora. Puro.
 *
 * A ficha pisa no meio de células firmes, que têm a volta inteira no mesmo andar: o corpo dela nunca encosta na parede.
 * Só rampa, escada e ponte mudam de altura, e só se entra nelas pela ponta: quem está embaixo passa por baixo.
 */
import { ABISMO, AGUA, CELULAS, FUNDO, LAVA, MAIS_ALTO, ROCHA, liquidoEm, manchas, naLigacao, nivelEm } from './caverna.js'
import { comprimento, entre } from './contas.js'

const AVISOS = {
  altura: 'Falta rampa, escada ou ponte.',
  rocha: 'É rocha.',
  abismo: 'É o abismo. Falta uma ponte.',
  lava: 'É lava.',
  agua: 'Fundo demais. Na água dá para ir até 1 quadrado da margem.',
  lado: 'Siga até a ponta.',
}

// -------------------------------------------------------------- por células, para a caverna inteira

/** A célula é firme? A volta inteira no mesmo andar, sem lava, e na água só o raso. É onde a ficha cabe de pé. */
export function firmeNaCelula({ nivel, liquido }, L, q) {
  const n = nivel[q]
  if (n < FUNDO || n > MAIS_ALTO) return false
  if (nivel[q - 1] !== n || nivel[q + 1] !== n || nivel[q - L] !== n || nivel[q + L] !== n || nivel[q - L - 1] !== n || nivel[q - L + 1] !== n || nivel[q + L - 1] !== n || nivel[q + L + 1] !== n) return false
  let seca = false
  for (let v = -L; v <= L; v += L) for (let u = -1; u <= 1; u += 1) {
    const l = liquido[q + v + u]
    if (l === LAVA) return false
    if (l !== AGUA) seca = true
  }
  return seca
}

/** Todas as células firmes da caverna. A beira do mapa nunca é. */
export function pisaveis(estado) {
  const L = estado.largura * CELULAS
  const A = estado.altura * CELULAS
  const o = new Uint8Array(L * A)
  for (let j = 1; j < A - 1; j += 1) for (let i = 1, q = j * L + 1; i < L - 1; i += 1, q += 1) if (firmeNaCelula(estado, L, q)) o[q] = 1
  return o
}

/** Os lugares firmes ligados entre si: por chão, cada um na sua mancha; por ligação, manchas do mesmo grupo. */
export function andares(estado) {
  const L = estado.largura * CELULAS
  const firme = pisaveis(estado)
  const { dono, lista } = manchas(L, estado.altura * CELULAS, (q) => firme[q])
  const pai = [0, ...lista.map((m) => m.n)]
  const raiz = (n) => {
    while (pai[n] !== n) n = pai[n]
    return n
  }
  const donoEm = ([x, y]) => dono[Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)]
  for (const l of estado.ligacoes) {
    const [a, b] = [donoEm(l.a), donoEm(l.b)]
    if (a && b) pai[raiz(a)] = raiz(b)
  }
  const soma = new Map()
  for (const m of lista) soma.set(raiz(m.n), (soma.get(raiz(m.n)) || 0) + m.tamanho)
  let principal = 0
  for (const [n, t] of soma) if (!principal || t > soma.get(principal)) principal = n
  return { estado, L, firme, dono, lista, donoEm, grupo: raiz, principal }
}

// -------------------------------------------------------------- a ficha

const VOLTA = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]

/** O andar em que a ficha fica de pé em (x, y), ou o motivo de não caber. `mundo` é o que `andares` devolve. */
export function pisar({ estado, firme, L }, x, y) {
  const q = Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)
  if (x > 0 && y > 0 && x < estado.largura && y < estado.altura && firme[q]) return { nivel: estado.nivel[q] }
  const tem = (v) => VOLTA.some(([a, b]) => nivelEm(estado, x + a / CELULAS, y + b / CELULAS) === v)
  const molhada = (v) => VOLTA.some(([a, b]) => liquidoEm(estado, x + a / CELULAS, y + b / CELULAS) === v)
  return { motivo: tem(ROCHA) ? AVISOS.rocha : tem(ABISMO) ? AVISOS.abismo : molhada(LAVA) ? AVISOS.lava : molhada(AGUA) ? AVISOS.agua : AVISOS.altura }
}

/** Anda (dx, dy) quadrados. `sobre` é a ligação em que a ficha está. Devolve `{ ficha }` ou `{ motivo }`. */
export function andar(mundo, ficha, dx, dy) {
  if (ficha.sobre) return andarNaLigacao(mundo, ficha, dx, dy)
  const [x, y] = [ficha.x + dx, ficha.y + dy]
  for (const l of mundo.estado.ligacoes) {
    const antes = naLigacao(l, ficha.x, ficha.y)
    const depois = naLigacao(l, x, y)
    if (Math.abs(depois.lado) > l.largura / 2 + 0.1) continue
    const andou = depois.t - antes.t
    const peloComeco = l.na === ficha.nivel && Math.abs(antes.t) < 0.8 && andou > 0.15 && depois.t > 0
    const peloFim = l.nb === ficha.nivel && Math.abs(antes.t - antes.total) < 0.8 && andou < -0.15 && depois.t < depois.total
    if (peloComeco || peloFim) return naLinha(l, depois.t, ficha.nivel)
  }
  const alvo = pisar(mundo, x, y)
  if (alvo.motivo) return alvo
  return alvo.nivel === ficha.nivel ? { ficha: { x, y, nivel: alvo.nivel, sobre: null } } : { motivo: AVISOS.altura }
}

const naLinha = (l, t, nivel) => {
  const { total, ux, uy } = naLigacao(l, 0, 0)
  const v = entre(t, 0, total)
  return { ficha: { x: l.a[0] + ux * v, y: l.a[1] + uy * v, nivel, sobre: l } }
}

/** Em cima da ligação se anda pela linha dela; de lado só se sai onde o chão está na mesma altura. */
function andarNaLigacao(mundo, ficha, dx, dy) {
  const l = ficha.sobre
  const { t, total, ux, uy } = naLigacao(l, ficha.x, ficha.y)
  const passo = comprimento(dx, dy)
  const rumo = (dx * ux + dy * uy) / passo
  if (Math.abs(rumo) < 0.38) {
    const [x, y] = [ficha.x + dx, ficha.y + dy].map((v) => (Math.floor(v * CELULAS) + 0.5) / CELULAS)
    const p = pisar(mundo, x, y)
    return l.na === l.nb && p.nivel === l.na ? { ficha: { x, y, nivel: p.nivel, sobre: null } } : { motivo: AVISOS.lado }
  }
  const novo = t + Math.sign(rumo) * passo
  if (novo > 0 && novo < total) return naLinha(l, novo, ficha.nivel)
  // Sai na ponta exata e dali segue pisando. Quem mexe na caverna tira a ligação de ponta sem chão (`gestos.js`).
  const [ponta, nivel] = novo <= 0 ? [l.a, l.na] : [l.b, l.nb]
  const chao = pisar(mundo, ...ponta)
  return chao.motivo ? chao : { ficha: { x: ponta[0], y: ponta[1], nivel, sobre: null } }
}

/** O chão firme mais perto de um ponto, na maior parte da caverna: é onde a ficha começa. */
export function comecoDaFicha(mundo, x, y) {
  let melhor = null
  for (let q = 0; q < mundo.dono.length; q += 1) {
    if (!mundo.dono[q] || mundo.grupo(mundo.dono[q]) !== mundo.principal) continue
    const [u, v] = [((q % mundo.L) + 0.5) / CELULAS, (Math.floor(q / mundo.L) + 0.5) / CELULAS]
    const d = comprimento(u - x, v - y)
    if (!melhor || d < melhor.d) melhor = { d, x: u, y: v, nivel: mundo.estado.nivel[q] }
  }
  return melhor && { x: melhor.x, y: melhor.y, nivel: melhor.nivel, sobre: null }
}

/**
 * O caminho mais curto da ficha até um ponto, só por células que ela conhece. Uma lista de fichas, uma por passo, ou
 * `null`. Clicar no meio de uma ponte leva até o meio dela.
 */
export function caminhoAte(mundo, conhece, ficha, x, y) {
  const { estado, L, firme, donoEm } = mundo
  const celula = (u, v) => Math.floor(v * CELULAS) * L + Math.floor(u * CELULAS)
  // De cima de uma ponte dá para sair pelas duas pontas: o caminho começa nas duas.
  const raizes = new Map(ficha.sobre ? [true, false].map((comeco) => [celula(...(comeco ? ficha.sobre.a : ficha.sobre.b)), ateAPonta(ficha, comeco)]) : [[celula(ficha.x, ficha.y), []]])
  const daPonte = estado.ligacoes.find((l) => { const p = naLigacao(l, x, y); return p.t > 0.4 && p.t < p.total - 0.4 && Math.abs(p.lado) < l.largura / 2 && conhece[celula(x, y)] })
  // No meio da ponte se chega pela ponta que estiver mais perto da ficha.
  const fins = new Map()
  if (daPonte) {
    const { t, total } = naLigacao(daPonte, x, y)
    fins.set(celula(...daPonte.a), pelaLigacao(daPonte, true, t / total)).set(celula(...daPonte.b), pelaLigacao(daPonte, false, 1 - t / total))
  }
  for (let r = 0; r < 5 && !fins.size; r += 1) for (let v = -r; v <= r && !fins.size; v += 1) for (let u = -r; u <= r && !fins.size; u += 1) { const q = celula(x + u / CELULAS, y + v / CELULAS); if (firme[q] && conhece[q]) fins.set(q, []) }
  if (!fins.size) return null
  const portas = new Map()
  for (const l of estado.ligacoes) if (donoEm(l.a) && donoEm(l.b)) for (const [p, r] of [[l.a, l.b], [l.b, l.a]]) portas.set(celula(...p), [...(portas.get(celula(...p)) || []), { l, ate: celula(...r) }])
  const veio = new Map()
  const baldes = []
  for (const [q, passos] of raizes) {
    veio.set(q, null)
    ;(baldes[passos.length * 2] ??= []).push(q)
  }
  let fim = 0
  for (let custo = 0; custo < baldes.length && !fim; custo += 1) {
    for (const q of baldes[custo] || []) {
      if (fins.has(q)) {
        fim = q
        break
      }
      const chega = (para, quanto, por) => {
        if (veio.has(para) || !conhece[para]) return
        veio.set(para, { de: q, por })
        ;(baldes[custo + quanto] ??= []).push(para)
      }
      for (const d of [1, -1, L, -L]) if (firme[q + d]) chega(q + d, 2, null)
      for (const [a, b] of [[1, L], [1, -L], [-1, L], [-1, -L]]) if (firme[q + a + b] && firme[q + a] && firme[q + b]) chega(q + a + b, 3, null)
      for (const { l, ate } of portas.get(q) || []) chega(ate, Math.ceil(naLigacao(l, 0, 0).total * 4), l)
    }
  }
  if (!fim) return null
  const passos = []
  let q = fim
  for (; veio.get(q); q = veio.get(q).de) {
    const { de, por } = veio.get(q)
    const chao = { x: ((q % L) + 0.5) / CELULAS, y: (Math.floor(q / L) + 0.5) / CELULAS, nivel: estado.nivel[q], sobre: null }
    passos.unshift(...(por ? [...pelaLigacao(por, celula(...por.a) === de, 1), chao] : [chao]))
  }
  return [...raizes.get(q), ...passos, ...fins.get(fim)]
}

/** Os passos por cima de uma ligação, até a fração `ate` dela. */
function pelaLigacao(l, doComeco, ate) {
  const { total } = naLigacao(l, 0, 0)
  const passos = []
  for (let t = 0.5; t < total * ate; t += 0.5) passos.push(naLinha(l, doComeco ? t : total - t, doComeco ? l.na : l.nb).ficha)
  return passos
}
/** De cima da ligação até uma das pontas, para dali seguir pelo chão. */
function ateAPonta({ sobre: l, x, y, nivel }, aoComeco) {
  const { t, total } = naLigacao(l, x, y)
  const [ponta, chao, sobra] = aoComeco ? [l.a, l.na, t] : [l.b, l.nb, total - t]
  const passos = []
  for (let d = sobra - 0.5; d > 0; d -= 0.5) passos.push(naLinha(l, aoComeco ? d : total - d, nivel).ficha)
  return [...passos, { x: ponta[0], y: ponta[1], nivel: chao, sobre: null }]
}
