/**
 * A CAVERNA PRONTA: cinco receitas que usam os mesmos gestos do mestre. Cada uma é uma função geradora: a página trabalha
 * em fatias e nunca trava. Mesma semente, mesmos bytes.
 *
 * No fim `darAcesso` anda pela caverna inteira: o que ficou sem caminho ganha escada, rampa, ponte ou túnel, e o que é
 * pequeno demais para isso volta a ser rocha.
 */
import { ABISMO, AGUA, ALTO, CELULAS, CHAO, FUNDO, LAVA, MAIS_ALTO, ROCHA, SECO, criarEstado, manchas, naLigacao, nivelEm } from './caverna.js'
import { comprimento, curva, entre, mistura, sorte } from './contas.js'
import { mudarAparencia, porAbismo, porLigacao, porLiquido, porLuz, porNivel, porSalao, porTunel, preverLigacao } from './gestos.js'
import { andares } from './passo.js'

const [LARGURA, ALTURA] = [160, 120]
const MARGEM = 9
/** Pedaço com menos células firmes que isto não merece escada: vira rocha. */
const PEQUENO = 40

export const CAVERNAS = {
  mina: { nome: 'Mina abandonada', receita: mina },
  lago: { nome: 'Gruta com lago', receita: lago },
  abismo: { nome: 'Abismo com pontes', receita: abismo },
  toca: { nome: 'Toca', receita: toca },
  cristal: { nome: 'Veio de cristal', receita: cristal },
}

/** Faz a caverna em fatias: cada `next()` é um pedaço curto do trabalho; o último devolve o estado. */
export function* fazerCaverna(tipo, semente) {
  const numero = Object.keys(CAVERNAS).indexOf(tipo)
  let conta = 0
  const dado = (min = 0, max = 1) => min + sorte(semente, numero, (conta += 1)) * (max - min)
  const obra = {
    // O sorteio visual sai da semente, mas por um número curto que não a revela.
    estado: criarEstado(LARGURA, ALTURA, 1 + Math.floor(sorte(semente, numero, 0) * 65535)),
    dado,
    faz(r) {
      obra.estado = r.estado
      return r
    },
  }
  yield* CAVERNAS[tipo].receita(obra)
  return obra.estado
}

export function cavernaPronta(tipo, semente) {
  const obra = fazerCaverna(tipo, semente)
  for (;;) {
    const { done, value } = obra.next()
    if (done) return value
  }
}

/** Confere uma caverna: pedaços sem caminho, ligações sem chão na ponta, e quantos salões há. */
export function conferir(estado) {
  const m = andares(estado)
  const soltos = m.lista.filter((c) => m.grupo(c.n) !== m.principal).length
  const pontesSemChao = estado.ligacoes.filter((l) => !m.donoEm(l.a) || !m.donoEm(l.b) || nivelEm(estado, ...l.a) !== l.na || nivelEm(estado, ...l.b) !== l.nb).length
  return { soltos, pontesSemChao, saloes: contarSaloes(estado) }
}

/** Salão é onde cabe um círculo de 5 quadrados sem contar as colunas: em túnel ele não cabe. */
function contarSaloes({ largura, altura, nivel }) {
  const L = largura * CELULAS
  const A = altura * CELULAS
  const rochas = manchas(L, A, (q) => nivel[q] === ROCHA)
  const aberta = (q) => nivel[q] !== ROCHA || rochas.lista[rochas.dono[q] - 1].tamanho < 90
  const raio = 5
  const longe = new Uint8Array(L * A)
  for (let q = 0; q < L * A; q += 1) longe[q] = aberta(q) ? 99 : 0
  const passo = (q, v) => { if (v + 1 < longe[q]) longe[q] = v + 1 }
  for (let j = 1; j < A - 1; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passo(q, longe[q - 1]); passo(q, longe[q - L]); passo(q, longe[q - L - 1]); passo(q, longe[q - L + 1]) }
  for (let j = A - 2; j > 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passo(q, longe[q + 1]); passo(q, longe[q + L]); passo(q, longe[q + L + 1]); passo(q, longe[q + L - 1]) }
  return manchas(L, A, (q) => longe[q] >= raio).lista.filter((m) => m.tamanho >= 9).length
}

// -------------------------------------------------------------- peças das receitas

/** Quantos lugares se sorteia por salão, e entre quantos que servem se escolhe. */
const [TENTATIVAS, CANDIDATOS] = [160, 9]

/** Lugares para os salões: dos que servem fica o mais longe dos outros, e a caverna ocupa o mapa inteiro. */
function lugares({ dado }, quantos, [rMin, rMax], folga, ocupados = []) {
  const salas = []
  for (let aperta = 1; salas.length < quantos && aperta > 0.55; ) {
    const outras = [...ocupados, ...salas]
    let melhor = null
    let servem = 0
    for (let tenta = 0; tenta < TENTATIVAS && servem < CANDIDATOS; tenta += 1) {
      const r = dado(rMin, rMax) * aperta
      const achata = dado(0.72, 1)
      const sala = { x: dado(MARGEM + r, LARGURA - MARGEM - r), y: dado(MARGEM + r * achata, ALTURA - MARGEM - r * achata), r, achata, giro: dado(-0.5, 0.5) }
      const vao = Math.min(LARGURA, ...outras.map((s) => comprimento(s.x - sala.x, s.y - sala.y) - s.r - r))
      if (vao <= folga * aperta) continue
      servem += 1
      if (!melhor || vao > melhor.vao) melhor = { vao, sala }
    }
    if (melhor) salas.push(melhor.sala)
    // Não coube mais nenhum: os próximos são menores e mais juntos, ou a conta já basta.
    else aperta = salas.length > 5 ? 0 : aperta - 0.2
  }
  return salas
}

/** O contorno de um salão: uma volta de 13 pontos com bojo e reentrância. */
function contornoDe({ dado }, { x, y, r, achata, giro }, irregular = 0.3) {
  const volta = Array.from({ length: 13 }, (_, k) => {
    const a = (k / 13) * Math.PI * 2
    const d = r * (1 - irregular / 2 + dado(0, irregular))
    const [u, v] = [Math.cos(a) * d, Math.sin(a) * d * achata]
    return [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
  })
  return volta
}

/** Quem liga com quem: a árvore mais curta e mais `extras` atalhos, para a caverna ter volta. */
function caminhos(salas, extras) {
  const d = (a, b) => comprimento(a.x - b.x, a.y - b.y) - a.r - b.r
  const [dentro, fora, arestas] = [[salas[0]], salas.slice(1), []]
  while (fora.length) {
    let melhor = null
    for (const a of dentro) for (const b of fora) if (!melhor || d(a, b) < melhor.d) melhor = { a, b, d: d(a, b) }
    arestas.push(melhor)
    dentro.push(melhor.b)
    fora.splice(fora.indexOf(melhor.b), 1)
  }
  const outras = []
  for (let i = 0; i < salas.length; i += 1) for (let j = i + 1; j < salas.length; j += 1) if (!arestas.some((e) => (e.a === salas[i] && e.b === salas[j]) || (e.b === salas[i] && e.a === salas[j]))) outras.push({ a: salas[i], b: salas[j], d: d(salas[i], salas[j]) })
  return [...arestas, ...outras.sort((a, b) => a.d - b.d).slice(0, extras)]
}

const noMapa = ([x, y]) => [entre(x, MARGEM - 3, LARGURA - MARGEM + 3), entre(y, MARGEM - 3, ALTURA - MARGEM + 3)]

/** O caminho torto de um salão a outro. */
function torto({ dado }, a, b, quanto) {
  const d = comprimento(b.x - a.x, b.y - a.y)
  const [nx, ny] = [-(b.y - a.y) / d, (b.x - a.x) / d]
  const n = Math.max(2, Math.round(d / 11))
  return [[a.x, a.y], ...Array.from({ length: n - 1 }, (_, k) => {
    const t = (k + 1) / n
    const s = dado(-1, 1) * quanto
    return noMapa([mistura(a.x, b.x, t) + nx * s, mistura(a.y, b.y, t) + ny * s])
  }), [b.x, b.y]]
}

/** Um andar mais alto ou mais baixo encostado na beira do salão, num pedaço da volta. */
function patamar(obra, sala, alvo, largura, comeco = obra.dado(0, 6.28), quanto = obra.dado(1.2, 2)) {
  const pontos = Array.from({ length: 6 }, (_, k) => {
    const a = comeco + (k / 5) * quanto
    return [sala.x + Math.cos(a) * sala.r * 0.8, sala.y + Math.sin(a) * sala.r * sala.achata * 0.8]
  })
  obra.faz(porNivel(obra.estado, pontos, largura, alvo, false))
}

/** Ilhas de laje no meio do salão, com tábuas tortas de uma a outra. A subida até elas sai depois, em `darAcesso`. */
function ilhas(obra, { x, y, r, achata }) {
  const { dado, faz } = obra
  const giro = dado(0, 6.28)
  const quantas = r > 12 ? 5 : 4
  const feitas = Array.from({ length: quantas + 1 }, (_, k) => {
    const a = giro + (k / quantas) * 6.28 + dado(-0.18, 0.18)
    const longe = k < quantas ? r * dado(0.54, 0.64) : 0
    return { x: x + Math.cos(a) * longe, y: y + Math.sin(a) * longe * achata, lado: r * dado(0.32, 0.44) }
  })
  for (const c of feitas) faz(porNivel(obra.estado, [[c.x, c.y], [c.x + dado(-1.2, 1.2), c.y + dado(-1.2, 1.2)]], c.lado, ALTO, false))
  const meio = feitas[quantas]
  for (let k = 0; k < quantas; k += 1) {
    // Um par de vizinhas sim, outro não; e duas delas também se ligam à do meio.
    const pares = [...(k !== quantas - 1 ? [[feitas[k], feitas[k + 1 === quantas ? 0 : k + 1]]] : []), ...(k % 3 === 0 ? [[feitas[k], meio]] : [])]
    for (const [a, b] of pares) {
      const d = comprimento(b.x - a.x, b.y - a.y)
      const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d]
      for (const entra of [0.42, 0.3, 0.2]) {
        const r1 = porLigacao(obra.estado, 'tabua', [a.x + ux * a.lado * entra, a.y + uy * a.lado * entra], [b.x - ux * b.lado * entra, b.y - uy * b.lado * entra])
        if (!r1.id) continue
        faz(r1)
        break
      }
    }
  }
}

/** Dá caminho a tudo. No pior caso, o que não tem jeito volta a ser rocha. */
function* darAcesso(obra) {
  const { dado } = obra
  const tentou = new Map()
  for (let volta = 0; volta < 60; volta += 1) {
    let m = andares(obra.estado)
    // Um túnel ou um conserto pode ter mexido no chão de uma ponta: a ligação sai, e a mancha volta para a fila.
    const { nivel, ligacoes } = obra.estado
    const boas = ligacoes.filter((l) => [[l.a, l.na], [l.b, l.nb]].every(([p, n]) => m.donoEm(p) && nivel[Math.floor(p[1] * CELULAS) * m.L + Math.floor(p[0] * CELULAS)] === n))
    if (boas.length < ligacoes.length) {
      obra.estado = { ...obra.estado, ligacoes: boas }
      m = andares(obra.estado)
    }
    const soltas = m.lista.filter((c) => m.grupo(c.n) !== m.principal)
    if (!soltas.length) {
      obra.estado = semCrateras(obra.estado, m)
      return
    }
    const pequenas = soltas.filter((c) => c.tamanho < PEQUENO || volta > 45 || tentou.get(c.celula) > 1)
    if (pequenas.length) {
      obra.estado = tapar(obra.estado, m, new Set(pequenas.map((c) => c.n)))
      yield
      continue
    }
    const c = soltas.sort((a, b) => b.tamanho - a.tamanho || a.celula - b.celula)[0]
    if (!ligar(obra, m, c.n)) {
      tentou.set(c.celula, (tentou.get(c.celula) || 0) + 1)
      const [a, b] = m.pares ? m.pares[0] : []
      if (a) {
        const meio = [mistura(a[0], b[0], 0.5) + dado(-2, 2), mistura(a[1], b[1], 0.5) + dado(-2, 2)]
        obra.faz(porTunel(obra.estado, comprimento(b[0] - a[0], b[1] - a[1]) > 6 ? [a, meio, b] : [a, b], 2.5))
      }
    }
    yield
  }
}

/** Uma ligação entre a mancha `n` e o resto da caverna, no lugar mais curto que as regras aceitam. */
function ligar(obra, m, n) {
  const beira = (vale) => {
    const o = []
    for (let q = m.L; q < m.dono.length - m.L; q += 1) if (m.dono[q] && vale(m.dono[q]) && !(m.dono[q - 1] && m.dono[q + 1] && m.dono[q - m.L] && m.dono[q + m.L])) o.push([((q % m.L) + 0.5) / CELULAS, (Math.floor(q / m.L) + 0.5) / CELULAS])
    return o
  }
  const dela = beira((d) => d === n)
  const deles = beira((d) => m.grupo(d) === m.principal)
  const pares = []
  const pulo = Math.max(1, Math.floor(dela.length / 90))
  for (let i = 0; i < dela.length; i += pulo) {
    const a = dela[i]
    let melhor = null
    for (const b of deles) {
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
      if (!melhor || d < melhor.d) melhor = { b, d }
    }
    if (melhor) pares.push([a, melhor.b, melhor.d])
  }
  pares.sort((a, b) => a[2] - b[2])
  m.pares = pares
  const usados = []
  for (const [a, b, d2] of pares) {
    if (usados.length > 9 || d2 > 24 * 24) break
    if (usados.some((u) => comprimento(u[0] - a[0], u[1] - a[1]) < 1.5)) continue
    usados.push(a)
    const [na, nb] = [nivelEm(obra.estado, ...a), nivelEm(obra.estado, ...b)]
    const longe = Math.sqrt(d2)
    // Afasta um pouco as pontas da beira, para a rampa não ficar em pé.
    const [ux, uy] = [(b[0] - a[0]) / longe, (b[1] - a[1]) / longe]
    const tipos = na === nb ? (longe < 4.5 ? ['tabua', 'madeira'] : ['madeira', 'arco']) : obra.dado() < 0.55 ? ['rampa', 'escada', 'madeira'] : ['escada', 'rampa', 'madeira']
    for (const tipo of tipos) {
      const estica = tipo === 'rampa' ? 1.4 : tipo === 'escada' ? 0.4 : 0.5
      for (const e of [estica, 0]) {
        const r = porLigacao(obra.estado, tipo, [a[0] - ux * e, a[1] - uy * e], [b[0] + ux * e, b[1] + uy * e])
        if (r.id && m.donoEm(r.estado.ligacoes.at(-1).a) === n && m.grupo(m.donoEm(r.estado.ligacoes.at(-1).b)) === m.principal) {
          obra.faz(r)
          return true
        }
      }
    }
  }
  return false
}

/** O buraco que sobrou sem nenhum chão firme ligado à caverna: de longe parece cratera, e ninguém chega lá. */
function semCrateras(estado, m) {
  const abertas = manchas(m.L, estado.altura * CELULAS, (q) => estado.nivel[q] !== ROCHA)
  const boas = new Set()
  for (let q = 0; q < m.dono.length; q += 1) if (m.dono[q]) boas.add(abertas.dono[q])
  const nivel = estado.nivel.slice()
  const liquido = estado.liquido.slice()
  for (let q = 0; q < nivel.length; q += 1) {
    if (!abertas.dono[q] || boas.has(abertas.dono[q])) continue
    nivel[q] = ROCHA
    liquido[q] = SECO
  }
  return { ...estado, nivel, liquido }
}

/** As manchas pequenas e a volta delas viram rocha. */
function tapar(estado, m, quais) {
  const nivel = estado.nivel.slice()
  const liquido = estado.liquido.slice()
  for (let q = 0; q < m.dono.length; q += 1) {
    if (!quais.has(m.dono[q])) continue
    for (const v of [q, q - 1, q + 1, q - m.L, q + m.L, q - m.L - 1, q - m.L + 1, q + m.L - 1, q + m.L + 1]) {
      nivel[v] = ROCHA
      liquido[v] = SECO
    }
  }
  const temChao = (l) => [l.a, l.b].every(([x, y]) => nivel[Math.floor(y * CELULAS) * m.L + Math.floor(x * CELULAS)] !== ROCHA)
  return { ...estado, nivel, liquido, ligacoes: estado.ligacoes.filter(temChao) }
}

/** Um lugar firme dentro de um salão que passe em `criterio(distância até a parede)`, longe do que já foi posto. */
function* mobiliar(obra, m, sala, pedidos) {
  const { dado } = obra
  const { L } = m
  const parede = (x, y) => {
    let d = 9
    for (let a = 0; a < 12; a += 1) for (let t = 0.5; t < d; t += 0.5) if (nivelEm(obra.estado, x + Math.cos(a * 0.5236) * t, y + Math.sin(a * 0.5236) * t) === ROCHA) d = t
    return d
  }
  const livre = (x, y, folga) => obra.estado.objetos.every((o) => comprimento(o.x - x, o.y - y) > folga) && obra.estado.luzes.every((o) => comprimento(o.x - x, o.y - y) > folga)
    && obra.estado.ligacoes.every((l) => { const p = naLigacao(l, x, y); return Math.abs(p.lado) > l.largura / 2 + 0.7 || p.t < -1.3 || p.t > p.total + 1.3 })
  for (const { luz, peca, perto = [0.7, 2.2], folga = 1.5, ...escolhas } of pedidos) {
    for (let tenta = 0; tenta < 60; tenta += 1) {
      const [a, d] = [dado(0, 6.283), Math.sqrt(dado()) * sala.r * 1.05]
      const [x, y] = [sala.x + Math.cos(a) * d, sala.y + Math.sin(a) * d * sala.achata]
      const q = Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)
      if (!m.firme[q] || obra.estado.liquido[q] || !livre(x, y, folga)) continue
      const p = parede(x, y)
      if (p < perto[0] || p > perto[1]) continue
      if (luz) obra.faz(porLuz(obra.estado, luz, x, y, escolhas))
      else porPeca(obra, peca, x, y)
      break
    }
  }
  yield
}

function porPeca(obra, tipo, x, y) {
  const { estado } = obra
  obra.estado = { ...estado, objetos: [...estado.objetos, { id: estado.proximo, tipo, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }], proximo: estado.proximo + 1 }
}

const vezes = (n, f) => Array.from({ length: n }, (_, k) => f(k))
const escolher = (dado, lista) => lista[Math.floor(dado() * lista.length)]

// -------------------------------------------------------------- as cinco receitas

/** Galerias retas com escora e trilho, câmaras de lavra e um bolsão de ouro aceso por lampião. */
function* mina(obra) {
  const { dado, faz } = obra
  faz(mudarAparencia(obra.estado, { rocha: dado() < 0.7 ? 'parda' : 'cinza', enrugada: 0.6, pedras: 0.6, plantas: 0.2, umidade: 0.15 }))
  const salas = lugares(obra, 8, [9, 14], 6)
  for (const s of salas) {
    faz(porSalao(obra.estado, contornoDe(obra, s, 0.35), { colunas: 'poucas' }))
    yield
  }
  const galerias = []
  for (const { a, b } of caminhos(salas, 2)) {
    const canto = dado() < 0.5 ? [b.x, a.y] : [a.x, b.y]
    for (const [p, q] of [[[a.x, a.y], canto], [canto, [b.x, b.y]]]) {
      if (comprimento(q[0] - p[0], q[1] - p[1]) < 3) continue
      faz(porTunel(obra.estado, [p, q], 3.4))
      galerias.push([p, q])
    }
    yield
  }
  // O bolsão: um beco no fim de uma galeria curta, saindo do primeiro salão.
  const [casa] = salas
  const rumo = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * 0.785 + dado(0, 0.6)).find((a) => {
    const [x, y] = [casa.x + Math.cos(a) * (casa.r + 9), casa.y + Math.sin(a) * (casa.r + 9)]
    return x > MARGEM + 5 && y > MARGEM + 5 && x < LARGURA - MARGEM - 5 && y < ALTURA - MARGEM - 5 && salas.every((s) => s === casa || comprimento(s.x - x, s.y - y) > s.r + 6)
  }) ?? 0
  const bolsao = { x: entre(casa.x + Math.cos(rumo) * (casa.r + 9), 14, LARGURA - 14), y: entre(casa.y + Math.sin(rumo) * (casa.r + 9), 14, ALTURA - 14), r: 4.6, achata: 0.85, giro: 0 }
  faz(porSalao(obra.estado, contornoDe(obra, bolsao, 0.3), { colunas: 'nenhuma' }))
  faz(porTunel(obra.estado, [[casa.x, casa.y], [bolsao.x, bolsao.y]], 1.8))
  yield
  patamar(obra, salas[1], ALTO, 7)
  patamar(obra, salas[2], FUNDO, 8)
  patamar(obra, salas[3], ALTO, 8)
  if (salas[4]) patamar(obra, salas[4], MAIS_ALTO, 6)
  yield* darAcesso(obra)
  const m = andares(obra.estado)
  const plano = (x, y) => m.firme[Math.floor(y * CELULAS) * m.L + Math.floor(x * CELULAS)] && nivelEm(obra.estado, x, y) === CHAO
  const longeDe = (tipo, x, y, d) => obra.estado.objetos.every((o) => !tipo.test(o.tipo) || comprimento(o.x - x, o.y - y) > d)
  const semSala = (x, y) => salas.every((s) => comprimento(s.x - x, s.y - y) > s.r * 0.95)
  galerias.sort((a, b) => comprimento(b[1][0] - b[0][0], b[1][1] - b[0][1]) - comprimento(a[1][0] - a[0][0], a[1][1] - a[0][1]))
  for (const [k, [p, q]] of galerias.entries()) {
    const deitada = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1])
    const total = comprimento(q[0] - p[0], q[1] - p[1])
    const em = (t) => [mistura(p[0], q[0], t / total), mistura(p[1], q[1], t / total)]
    const trilhos = []
    if (k < 4) for (let t = 2; t < total - 1; t += 1.95) if (longeDe(/^trilho/, ...em(t), 1.7) && em(t).every((_, i, [x, y]) => plano(x + (i ? 0.9 : -0.9) * (deitada ? 1 : 0), y + (i ? 0.9 : -0.9) * (deitada ? 0 : 1))) && dado() > 0.04) trilhos.push(em(t))
    for (const [x, y] of trilhos) porPeca(obra, deitada ? 'trilho2' : 'trilho0', x, y)
    if (trilhos.length > 3) porPeca(obra, deitada ? 'carrinho1' : 'carrinho0', ...trilhos[Math.floor(dado(1, trilhos.length - 1))])
    for (let t = 4; t < total - 3; t += 5.5) if (semSala(...em(t)) && plano(...em(t)) && longeDe(/^escora/, ...em(t), 3.5)) porPeca(obra, deitada ? 'escora1' : 'escora0', ...em(t))
    if (total > 14 && semSala(...em(total / 2)) && plano(...em(total / 2 + 1.6))) faz(porLuz(obra.estado, 'lampiao', em(total / 2 + 1.6)[0] + (deitada ? 0 : 1), em(total / 2 + 1.6)[1] + (deitada ? 1 : 0)))
    yield
  }
  yield* mobiliar(obra, m, bolsao, [{ peca: 'ouro0', perto: [1.2, 4] }, { peca: 'ouro1', perto: [0.8, 3] }, { peca: 'ouro1', perto: [0.8, 3] }, { luz: 'lampiao', forca: 1.1, raio: 7 }])
  for (const s of salas) {
    yield* mobiliar(obra, m, s, [
      { luz: 'tocha' }, { luz: 'tocha', folga: 9 }, { peca: escolher(dado, ['minerio0', 'minerio1']), perto: [1.4, 4] }, { peca: 'minerio1', perto: [1.4, 5], folga: 2.4 },
      ...vezes(3, () => ({ peca: escolher(dado, ['barril', 'caixa', 'barril']), folga: 1.1 })),
    ])
  }
}

/** Um lago grande no meio, o rio que entra e sai dele, e a luz que cai de um rombo no teto. */
function* lago(obra) {
  const { dado, faz } = obra
  faz(mudarAparencia(obra.estado, { rocha: dado() < 0.65 ? 'cinza' : 'parda', enrugada: 0.7, pedras: 0.55, plantas: 0.85, umidade: 0.7 }))
  const grande = { x: dado(66, 94), y: dado(50, 70), r: dado(24, 29), achata: 0.78, giro: dado(-0.3, 0.3) }
  const salas = [grande, ...lugares(obra, 7, [8, 13], 4, [{ ...grande, r: grande.r * 0.92 }])]
  for (const s of salas) {
    faz(porSalao(obra.estado, contornoDe(obra, s, 0.34), { colunas: s === grande ? 'poucas' : 'muitas' }))
    yield
  }
  for (const { a, b } of caminhos(salas, 2)) {
    faz(porTunel(obra.estado, torto(obra, a, b, 5), dado(2.4, 4)))
    yield
  }
  patamar(obra, grande, ALTO, 9, dado(0, 6.28), 1.7)
  patamar(obra, salas[1], ALTO, 7)
  patamar(obra, salas[2], FUNDO, 8)
  patamar(obra, salas[3], MAIS_ALTO, 6)
  yield
  const poca = [grande.x + dado(-4, 4), grande.y + dado(-3, 3)]
  faz(porLiquido(obra.estado, [[poca[0] - grande.r * 0.34, poca[1]], [poca[0], poca[1] + dado(-3, 3)], [poca[0] + grande.r * 0.34, poca[1] + dado(-3, 3)]], grande.r * 0.74, AGUA, false))
  // O rio cava o próprio leito até a borda do mapa.
  const a = dado(0, 6.28)
  for (const volta of [0, Math.PI + dado(-0.6, 0.6)]) {
    const fim = [grande.x + Math.cos(a + volta) * 120, grande.y + Math.sin(a + volta) * 120]
    const linha = curva([poca, ...[0.24, 0.42, 0.62, 0.9].map((t) => [mistura(poca[0], fim[0], t) + dado(-5, 5), mistura(poca[1], fim[1], t) + dado(-5, 5)])], 1)
    const dentro = linha.filter(([x, y]) => x > 1 && y > 1 && x < LARGURA - 1 && y < ALTURA - 1)
    // A água ocupa o túnel inteiro: beirada estreita demais para pisar viraria rocha no fim.
    faz(porTunel(obra.estado, dentro, 3.6))
    faz(porLiquido(obra.estado, dentro, 4.6, AGUA, true))
    yield
  }
  yield* darAcesso(obra)
  const m = andares(obra.estado)
  const giro = dado(-2.6, -0.6)
  yield* mobiliar(obra, m, grande, [{ luz: 'facho', perto: [3, 9], raio: 3.2, comprimento: 19, forca: 1, giro }, { luz: 'facho', perto: [2, 9], raio: 2, comprimento: 14, giro, folga: 9 }, { luz: 'tocha' }, { luz: 'cristal', folga: 6 }, { luz: 'cristal', folga: 6 }])
  for (const s of salas.slice(1)) yield* mobiliar(obra, m, s, [{ luz: dado() < 0.5 ? 'tocha' : 'cristal' }, { luz: 'cristal', folga: 7 }])
}

/** Uma fenda atravessa a caverna em patamares; línguas de chão e pontes passam por cima. */
function* abismo(obra) {
  const { dado, faz } = obra
  const comLava = dado() < 0.4
  faz(mudarAparencia(obra.estado, { rocha: comLava ? 'vulcanica' : escolher(dado, ['cinza', 'parda', 'arenito']), enrugada: 0.75, pedras: 0.6, plantas: comLava ? 0.15 : 0.5, umidade: comLava ? 0.05 : 0.3 }))
  const grande = { x: dado(72, 88), y: dado(54, 66), r: dado(31, 36), achata: 0.76, giro: dado(-0.25, 0.25) }
  const sul = dado() < 0.5 ? 1 : -1
  const a = dado(-0.25, 0.25)
  const fenda = curva([-1.25, -0.8, -0.4, 0, 0.4, 0.8, 1.25].map((t) => [grande.x + Math.cos(a) * t * grande.r, grande.y + Math.sin(a) * t * grande.r + (Math.abs(t) > 1 ? 0 : dado(-7, 7))]), 1.2)
  const meio = (t) => fenda[Math.round(entre(t, 0, 1) * (fenda.length - 1))]
  faz(porSalao(obra.estado, contornoDe(obra, grande, 0.26), { colunas: 'poucas' }))
  yield
  // Três círculos cobrem o salão deitado melhor que um: sobra lugar em cima e embaixo dele.
  const ocupado = [-0.32, 0, 0.32].map((t) => ({ x: grande.x + Math.cos(grande.giro) * t * grande.r, y: grande.y + Math.sin(grande.giro) * t * grande.r, r: grande.r * 0.76 }))
  const cantos = lugares(obra, 6, [7.5, 11], 4, ocupado)
  const salas = [grande, ...cantos]
  for (const s of cantos) {
    faz(porSalao(obra.estado, contornoDe(obra, s, 0.34), { colunas: 'poucas' }))
    yield
  }
  for (const { a: p, b: q } of caminhos(salas, 1)) {
    // Do salão pequeno até a beira do grande: o túnel não atravessa a fenda.
    const d = comprimento(q.x - p.x, q.y - p.y)
    const corta = (s, o) => (s === grande ? { x: mistura(s.x, o.x, (grande.r * 0.62) / d), y: mistura(s.y, o.y, (grande.r * 0.62) / d) } : s)
    faz(porTunel(obra.estado, torto(obra, corta(p, q), corta(q, p), 4), dado(2.5, 4)))
    yield
  }
  // Primeiro o terraço fundo, de um lado só; depois o buraco no meio dele.
  const trecho = (de, ate) => fenda.slice(Math.floor(de * fenda.length), Math.ceil(ate * fenda.length))
  const largo = dado(13, 17)
  faz(porNivel(obra.estado, trecho(0.28, 0.72).map(([x, y]) => [x, y + sul * 6]), largo + 5, FUNDO, false))
  faz(porAbismo(obra.estado, trecho(0.04, 0.96), largo, true))
  yield
  for (const t of [dado(0.3, 0.42), dado(0.6, 0.74)]) {
    const [x, y] = meio(t)
    faz(porNivel(obra.estado, [[x, y - sul * (largo / 2 + 2.5)], [x + dado(-2, 2), y - sul * dado(0.5, 2)]], dado(2.6, 3.8), CHAO, false))
  }
  if (comLava) faz(porLiquido(obra.estado, trecho(0.05, 0.95), largo, LAVA, false))
  yield
  patamar(obra, grande, ALTO, 9, sul > 0 ? -2.4 : 0.9, 1.3)
  patamar(obra, cantos[0], ALTO, 7)
  if (cantos[1]) patamar(obra, cantos[1], MAIS_ALTO, 6)
  yield
  // Três travessias, cada uma do jeito que couber.
  for (const [k, t] of [[0, dado(0.16, 0.26)], [1, dado(0.46, 0.56)], [2, dado(0.78, 0.86)]]) {
    const [[x, y], [u, v], [w, z]] = [meio(t), meio(t - 0.04), meio(t + 0.04)]
    const d = comprimento(w - u, z - v) || 1
    const [nx, ny] = [-(z - v) / d, (w - u) / d]
    const tipos = k === 1 ? ['arco', 'madeira'] : ['madeira', 'arco']
    const achou = tipos.flatMap((tipo) => [2.5, 4, 6, 8].map((f) => ({ tipo, f }))).find(({ tipo, f }) => {
      const [p, q] = [1, -1].map((s) => [x + nx * s * (largo / 2 + f), y + ny * s * (largo / 2 + f)])
      return preverLigacao(obra.estado, tipo, p, q).ligacao && faz(porLigacao(obra.estado, tipo, p, q, k === 1 ? 2.4 : 1.6))
    })
    if (achou) yield
  }
  yield* darAcesso(obra)
  const m = andares(obra.estado)
  yield* mobiliar(obra, m, grande, [...vezes(5, () => ({ luz: 'tocha', perto: [0.7, 9], folga: 13 })), { luz: 'facho', perto: [3, 9], raio: 2.6, comprimento: 17, giro: dado(-2.6, -0.6) }, { peca: 'barril' }, { peca: 'caixa' }])
  for (const s of cantos) yield* mobiliar(obra, m, s, [{ luz: 'tocha' }, { luz: dado() < 0.5 ? 'cristal' : 'lampiao', folga: 7 }, { peca: escolher(dado, ['barril', 'caixa', 'minerio0']) }])
}

/** Câmaras redondas em alturas diferentes, ligadas por túneis tortos e baixos. */
function* toca(obra) {
  const { dado, faz } = obra
  faz(mudarAparencia(obra.estado, { rocha: escolher(dado, ['parda', 'arenito', 'parda', 'cinza']), enrugada: 0.45, pedras: 0.45, plantas: 0.55, umidade: 0.35 }))
  const salas = lugares(obra, 11, [6.5, 13], 5)
  const porTamanho = salas.slice().sort((a, b) => b.r - a.r)
  for (const s of salas) {
    s.achata = Math.max(0.86, s.achata)
    faz(porSalao(obra.estado, contornoDe(obra, s, 0.18), { colunas: s.r > 9 && s !== porTamanho[0] ? 'poucas' : 'nenhuma' }))
    yield
  }
  for (const { a, b } of caminhos(salas, 3)) {
    faz(porTunel(obra.estado, torto(obra, a, b, 7), dado(1.7, 2.6)))
    yield
  }
  // A maior vira ilhas; duas câmaras inteiras ficam em outra altura, e uma ganha um poço de água.
  for (const [s, alvo] of [[porTamanho[1], ALTO], [porTamanho[2], FUNDO], [porTamanho[4], ALTO]]) if (s) faz(porNivel(obra.estado, [[s.x - s.r * 0.3, s.y], [s.x + s.r * 0.3, s.y]], s.r * 1.15, alvo, false))
  ilhas(obra, porTamanho[0])
  const comPoco = porTamanho[3]
  faz(porLiquido(obra.estado, [[comPoco.x - 1.5, comPoco.y + 1], [comPoco.x + 2, comPoco.y]], comPoco.r * 0.6, AGUA, false))
  yield* darAcesso(obra)
  const m = andares(obra.estado)
  for (const s of salas) yield* mobiliar(obra, m, s, [{ luz: dado() < 0.7 ? 'tocha' : 'lampiao' }, ...(dado() < 0.5 ? [{ peca: escolher(dado, ['barril', 'caixa', 'ouro1']) }] : [])])
}

/** Salões compridos ao longo do veio, com o cristal aceso nas paredes e uma fenda pequena. */
function* cristal(obra) {
  const { dado, faz } = obra
  faz(mudarAparencia(obra.estado, { rocha: 'cristal', enrugada: 0.7, pedras: 0.5, plantas: 0.7, umidade: 0.45 }))
  const salas = lugares(obra, 8, [11, 17], 5)
  const veio = dado(-0.7, 0.7)
  for (const s of salas) {
    const dasIlhas = s === salas[1]
    s.achata = dasIlhas ? 0.9 : Math.min(0.66, s.achata)
    s.giro = veio + dado(-0.25, 0.25)
    faz(porSalao(obra.estado, contornoDe(obra, s, dasIlhas ? 0.16 : 0.36), { colunas: dasIlhas ? 'nenhuma' : 'poucas' }))
    yield
  }
  for (const { a, b } of caminhos(salas, 2)) {
    faz(porTunel(obra.estado, torto(obra, a, b, 5), dado(2.4, 3.8)))
    yield
  }
  patamar(obra, salas[0], ALTO, 8)
  ilhas(obra, salas[1])
  patamar(obra, salas[2], ALTO, 8)
  patamar(obra, salas[2], MAIS_ALTO, 4.5)
  const comFenda = salas[3]
  faz(porAbismo(obra.estado, [[comFenda.x - comFenda.r * 0.3, comFenda.y], [comFenda.x + comFenda.r * 0.3, comFenda.y + 1]], comFenda.r * 0.42, false))
  if (salas[4]) faz(porLiquido(obra.estado, [[salas[4].x - 3, salas[4].y], [salas[4].x + 3, salas[4].y + 1]], salas[4].r * 0.5, AGUA, false))
  yield* darAcesso(obra)
  const m = andares(obra.estado)
  for (const s of salas) {
    yield* mobiliar(obra, m, s, [
      { luz: 'cristal', raio: 7, forca: 1 }, { luz: 'cristal', raio: 6, folga: 6 }, { luz: 'cristal', raio: 6, folga: 7 },
      { peca: 'cristalao0', perto: [1.2, 3.5], folga: 2.4 }, { peca: 'cristalao1', perto: [1.2, 3.5], folga: 2.4 }, { peca: 'roseta0' }, { peca: 'roseta2' }, { peca: 'roseta0' },
      ...(dado() < 0.5 ? [{ luz: 'tocha', folga: 8 }] : []),
    ])
  }
}
