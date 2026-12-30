/**
 * AS DUAS CIDADES ALTAS DE 1.000 A 10.000 CASAS. O chão inteiro nasce no começo (mudar o relevo refaz a conta do mapa
 * todo) e a cidade cresce em cima dele, um pedaço por passo, do meio para fora, até passar do número pedido. O que não
 * encheu fica pasto ou caverna natural.
 */
import { amostrar, comprimento, entre, mistura, pontoMaisPerto, sorte } from '../contas.js'
import { porBairro, porMuralha, porPraca, porRua } from '../cidade.js'
import { ABISMO, ROCHA, andaresDoEstado, larguraDaFace, lerAndar, quedaEntre } from './andares.js'
import { alturasDaEncosta, desenhoDaEncosta, erguer, novoMarco, porOAlto, semEncosta, semIlhados } from './cidadeMontanhosa.js'
import { comFormas, cortar, pilar, salao, semCaverna, serpente } from './cidadeSubterranea.js'

const VOLTA = Math.PI * 2
const LADO_MAIOR = 1400
/** Quantas casas este relevo deixa por quadrado de mapa, medido: é a conta do tamanho dele. */
const CASAS_POR_QUADRADO = { montanha: 0.0071, caverna: 0.0071 }
const ladoPara = (casas, feitio) => Math.min(LADO_MAIOR, Math.round(Math.sqrt(casas / CASAS_POR_QUADRADO[feitio]) / 5) * 5 + 40)

/** Cresce pedaço a pedaço e, se o que ficou sem caminho fez falta, cresce mais um pouco. */
function* crescer(e, pedacos, casas) {
  let estado = e
  for (const [k, pedaco] of pedacos.entries()) {
    estado = pedaco(estado)
    if (estado.casas.length >= casas) estado = semIlhados(estado)
    const pronta = estado.casas.length >= casas
    yield { estado, parte: Math.min(1, pronta ? 1 : Math.max((k + 1) / pedacos.length, estado.casas.length / casas) * 0.98) }
    if (pronta) return
  }
  yield { estado: semIlhados(estado), parte: 1 }
}

// -------------------------------------------------------------- a encosta

/** Do meio de uma rua ao da outra: cabem duas fileiras de casas com quintal. */
const ENTRE_RUAS = 25
const QUADRA = 78

export function* montanhosaGrande(semente, casas) {
  const lado = ladoPara(casas, 'montanha')
  const quantos = Math.round(entre(3 + casas / 1700, 4, 9))
  const q = (k) => sorte(semente, 81, k)
  const serra = 46 + lado * 0.05
  // As duas gargantas da cidade grande, uma de cada lado do meio.
  const onde = (q(1) < 0.5 ? 1 : -1) * lado * mistura(0.14, 0.2, q(2))
  const garganta = { onde, meia: 6.4, ate: lado / 2 }
  const base = { semente, largura: lado, altura: lado, quantos, onda: 1.15, garganta }
  const provisorio = desenhoDaEncosta({ ...base, cortes: Array(quantos).fill(0) })
  const [baixo, alto] = [-provisorio.alcanceV * 0.72, provisorio.alcanceV * 0.78 - serra]
  const fundo = (alto - baixo) / quantos
  const cortes = Array.from({ length: quantos }, (_, k) => baixo + (k + 1) * fundo)
  const d = desenhoDaEncosta({ ...base, garganta: { ...garganta, ate: cortes[quantos - 1] }, cortes })
  const { em, beira, dentro, eixoDaGarganta, meiaGarganta } = d
  const cai = beira(quantos, eixoDaGarganta(cortes[quantos - 2])) - 5.4
  const perto = -Math.sign(onde)
  const nasce = eixoDaGarganta(cortes[quantos - 1]) + perto * 19
  d.rio = [[nasce, beira(quantos + 1, nasce) + 8], [nasce, beira(quantos + 1, nasce) - 6], [nasce - perto * 3, beira(quantos, nasce) + 8], [nasce - perto * 5, beira(quantos, nasce) - 4.6], [mistura(nasce, eixoDaGarganta(cai), 0.6), cai + 0.4], [eixoDaGarganta(cai), cai]]
  let e = erguer(semEncosta(lado, lado, semente, alturasDaEncosta(semente, quantos)), d)
  yield { estado: e, parte: 0 }

  /** De baixo para cima, onde passa a rua `r` do andar `k`. */
  const pe = (k, u) => (k === 1 ? beira(2, u) - fundo : beira(k, u))
  const ruas = Math.max(1, Math.round((fundo - 8) / ENTRE_RUAS))
  const naRua = (k, r, u) => mistura(pe(k, u) + 6, beira(k + 1, u) - 7.5, (r + 0.5) / ruas)
  const meioDaCidade = eixoDaGarganta(0) + perto * lado * 0.17
  // As quadras saem da garganta para os dois lados: assim ela nunca corta uma no meio.
  const quadras = []
  for (let k = 1; k <= quantos; k += 1) {
    const v = naRua(k, (ruas - 1) / 2, onde)
    for (const s of [1, -1]) {
      const comeca = eixoDaGarganta(v) + s * (meiaGarganta(v) + 8)
      for (let c = 0; ; c += 1) {
        const [u0, u1] = [comeca + s * c * QUADRA, comeca + s * (c + 1) * QUADRA]
        const meio = (u0 + u1) / 2
        if (!dentro(meio, v, 26)) break
        const longe = comprimento((meio - meioDaCidade) / 1.25, (k - 1) * fundo * 0.62)
        quadras.push({ k, s, c, u0, u1, longe })
      }
    }
  }
  quadras.sort((a, b) => a.longe - b.longe)
  // A coluna da primeira quadra vai inteira na frente: do portão ao castelo, a cidade sempre tem um caminho que sobe.
  const espinha = quadras.filter((v) => v.s === quadras[0].s && v.c === quadras[0].c)
  quadras.sort((a, b) => espinha.includes(b) - espinha.includes(a) || a.longe - b.longe)
  const feitas = new Set()
  const chave = (k, s, c) => `${k}|${s}|${c}`
  const rua = (linha, jeito) => { e = porRua(e, linha.filter(([u, v]) => dentro(u, v, 3)).map((p) => em(...p)), jeito).estado }
  const largura = (r) => (r === (ruas >> 1) ? 3.4 : 2.6)

  const pedacos = quadras.map(({ k, s, c, u0, u1 }, vez) => (antes) => {
    e = antes
    const passos = Array.from({ length: 6 }, (_, i) => mistura(u0, u1, i / 5))
    for (let r = 0; r < ruas; r += 1) rua(passos.map((u) => [u, naRua(k, r, u)]), { largura: largura(r), chao: 'paralelepipedo' })
    if (ruas > 1) for (const u of c ? [u1] : [u0, u1]) rua(Array.from({ length: ruas }, (_, r) => [u + (sorte(semente, 82, k, r, Math.round(u)) - 0.5) * 7, naRua(k, r, u)]), { largura: 2.8, chao: 'paralelepipedo' })
    // A passagem para o andar vizinho: ladeira larga numa quadra, escadaria na outra. Quem nasce depois é que liga.
    for (const [de, vizinho] of [[k, k + 1], [k - 1, k]]) if (de >= 1 && feitas.has(chave(vizinho === k ? de : vizinho, s, c))) ligar(de, mistura(u0, u1, 0.3 + sorte(semente, 83, de, c, s + 1) * 0.4), (de + c) % 2 === 0)
    // A ponte, quando os dois lados da garganta já têm cidade.
    if (!c && feitas.has(chave(k, -s, 0))) atravessar(k)
    feitas.add(chave(k, s, c))
    const borda = Array.from({ length: 9 }, (_, i) => mistura(u0 - s * (c ? 0 : 5), u1, i / 8))
    e = porBairro(e, [...borda.map((u) => em(u, pe(k, u) - 1)), ...borda.slice().reverse().map((u) => em(u, beira(k + 1, u) + 1))], { semente: semente * 13 + vez, paleta: ['serra', 'pinho', 'ardosia'][Math.floor(sorte(semente, 84, vez) * 2.4)], escolhas: { tamanho: 0.12, aperto: 1, torto: 0.3 } }).estado
    return e
  })
  function ligar(k, u, larga) {
    const corte = beira(k + 1, u)
    const vira = larga ? 6 : 1.5
    rua([[u - vira, naRua(k, ruas - 1, u - vira)], [u - vira * 0.2, corte - 8], [u, corte - 1], [u + vira * 0.2, corte + 4.5], [u + vira, naRua(k + 1, 0, u + vira)]], larga ? { largura: 3.4, chao: 'paralelepipedo' } : { largura: 2, chao: 'lajotas' })
  }
  function atravessar(k) {
    const r = ruas >> 1
    const v = naRua(k, r, onde)
    const g = meiaGarganta(v) + 12
    rua([[eixoDaGarganta(v) - g, naRua(k, r, eixoDaGarganta(v) - g)], [eixoDaGarganta(v) - g * 0.6, v], [eixoDaGarganta(v) + g * 0.6, v], [eixoDaGarganta(v) + g, naRua(k, r, eixoDaGarganta(v) + g)]], { largura: k % 2 ? 3.4 : 2.4, chao: 'paralelepipedo' })
    e = { ...e, ruas: e.ruas.map((v2, i) => (i === e.ruas.length - 1 ? { ...v2, travessia: k % 2 ? 'pedra' : 'corda' } : v2)) }
  }

  // O caminho que vem do vale até a primeira quadra, com a muralha de baixo, e as praças: a cidade começa pelo portão.
  const chega = mistura(quadras[0].u0, quadras[0].u1, 0.45)
  let fileira = 0
  while (fileira < ruas - 1 && !dentro(chega, naRua(1, fileira, chega), 8)) fileira += 1
  const alvo = naRua(1, fileira, chega)
  let fim = alvo
  while (dentro(chega, fim, 0.5)) fim -= 0.5
  const volta = Math.min(12, (alvo - fim) * 0.3)
  e = porRua(e, [[chega, fim], [chega + volta, mistura(fim, alvo, 0.35)], [chega + volta * 0.4, mistura(fim, alvo, 0.7)], [chega, alvo]].map((p) => em(...p)), { largura: 4, chao: 'paralelepipedo' }).estado
  for (const { k, u0, u1 } of quadras.filter((_, i) => i % 9 === 1).slice(0, 8)) {
    const u = mistura(u0, u1, 0.5)
    const v = naRua(k, ruas >> 1, u)
    e = porPraca(e, Array.from({ length: 7 }, (_, i) => em(u + Math.cos((i / 7) * VOLTA) * 9, v + Math.sin((i / 7) * VOLTA) * 7.4))).estado
  }
  const noAlto = quadras.filter((v) => v.k === quantos)[0]
  if (noAlto) {
    const u = (noAlto.u0 + noAlto.u1) / 2
    e = porOAlto(e, d, [u, naRua(quantos, ruas >> 1, u)], sorte(semente, 39) < 0.6, 36)
  }
  for (const { k, u0 } of quadras.filter((_, i) => i % 6 === 3).slice(0, 14)) if (k > 1) e = novoMarco(e, 'vigia', em(u0 + 9, beira(k, u0 + 9) + 4.4))
  const naBeira = quadras.filter((v) => v.k === 1)
  const [a, b] = [Math.min(...naBeira.map((v) => Math.min(v.u0, v.u1))) - 8, Math.max(...naBeira.map((v) => Math.max(v.u0, v.u1))) + 8]
  for (const [u0, u1] of [[a, eixoDaGarganta(pe(1, onde)) - 14], [eixoDaGarganta(pe(1, onde)) + 14, b]]) {
    if (u1 - u0 < 30) continue
    const n = Math.round((u1 - u0) / 24)
    e = porMuralha(e, Array.from({ length: n + 1 }, (_, i) => mistura(u0, u1, i / n)).map((u) => [u, pe(1, u) - 3]).filter(([u, v]) => dentro(u, v, 3)).map((p) => em(...p)), { largura: 2.2, cadaTorre: 28 }).estado
  }
  yield { estado: e, parte: 0.02 }
  yield* crescer(e, pedacos, casas)
}

// -------------------------------------------------------------- a caverna

const RAIO_DO_SALAO = 61
const ENTRE_SALOES = 116
const ANEL = 9.4

export function* subterraneaGrande(semente, casas) {
  const lado = ladoPara(casas, 'caverna')
  const q = (k, n = 0) => sorte(semente, 91, k, n)
  const meio = [lado / 2, lado / 2]
  // Os salões numa malha de colmeia torta, só os que cabem com rocha em volta.
  const colunas = Math.max(2, Math.floor((lado - 2 * RAIO_DO_SALAO - 34) / ENTRE_SALOES) + 1)
  const linhas = Math.max(2, Math.floor((lado - 2 * RAIO_DO_SALAO - 34) / (ENTRE_SALOES * 0.92)) + 1)
  const saloes = []
  for (let j = 0; j < linhas; j += 1) {
    const recuo = j % 2 ? 0.25 : -0.25
    for (let i = 0; i < colunas; i += 1) {
      const k = saloes.length
      const x = lado / 2 + (i - (colunas - 1) / 2 + recuo * 0.6) * ENTRE_SALOES + (q(k, 1) - 0.5) * 14
      const y = lado / 2 + (j - (linhas - 1) / 2) * ENTRE_SALOES * 0.92 + (q(k, 2) - 0.5) * 14
      const r = RAIO_DO_SALAO * mistura(0.9, 1.1, q(k, 3))
      saloes.push(Object.assign(salao(semente, 100 + k, entre(x, r + 14, lado - r - 14), entre(y, r + 14, lado - r - 14), r, r * mistura(0.86, 0.98, q(k, 4)), q(k, 5) * 3), { k }))
    }
  }
  saloes.sort((a, b) => comprimento(a.x - meio[0], a.y - meio[1]) - comprimento(b.x - meio[0], b.y - meio[1]) || a.k - b.k)
  saloes.forEach((s, i) => { s.vez = i })
  // Quem se liga a quem: cada salão com os vizinhos de perto; a ligação é da vez do que nasce depois.
  const pares = []
  for (const a of saloes) for (const b of saloes) if (b.vez > a.vez && comprimento(a.x - b.x, a.y - b.y) < ENTRE_SALOES * 1.32) pares.push([a, b])
  const ligadas = pares.filter(([a, b], i) => pares.findIndex(([, o]) => o === b) === i || sorte(semente, 92, a.k, b.k) < 0.62)
  const avenidas = ligadas.map(([a, b], i) => ({ a, b, p: serpente(semente, 200 + i, [a.x, a.y], [b.x, b.y], 5, 6) }))

  // As portas: os três salões mais perto de três lados do mapa.
  const lados = [[0, 1], [1, 0], [0, -1], [-1, 0]]
  const giro = Math.floor(q(7) * 4)
  const portas = [0, 1, 2].map((n) => {
    const [dx, dy] = lados[(giro + n) % 4]
    const s = saloes.slice().sort((a, b) => (b.x * dx + b.y * dy) - (a.x * dx + a.y * dy) || a.vez - b.vez)[Math.floor(q(8, n) * Math.min(2, saloes.length))]
    const fora = [dx ? (dx > 0 ? lado + 8 : -8) : s.x + (q(9, n) - 0.5) * 20, dy ? (dy > 0 ? lado + 8 : -8) : s.y + (q(9, n) - 0.5) * 20]
    return { s, p: serpente(semente, 300 + n, [s.x, s.y], fora, 4, 7), dx, dy }
  })
  const vira = (s) => sorte(semente, 93, s.k) * VOLTA
  const aneis = new Map(saloes.map((s) => [s, Array.from({ length: 27 }, (_, i) => s.em(vira(s) + (i / 26) * (VOLTA - 0.02), ANEL))]))
  const raios = new Map(saloes.map((s) => [s, [0, 1, 2].map((n) => serpente(semente, 400 + s.k * 3 + n, [s.x, s.y], s.em(vira(s) + ((n + 0.3 + q(s.k, 20 + n) * 0.4) / 3) * VOLTA, ANEL), 3, 3))]))

  // O chão: salões, passagens, túneis, patamares, duas fendas e um lago a cada tanto; por cima, os pilares.
  const formas = [...saloes.map((s) => ({ andar: 1, p: s.contorno() })), ...avenidas.map((v) => ({ andar: 1, p: v.p, raio: 9.5 })), ...portas.map((t) => ({ andar: 1, p: t.p, raio: 5.6 }))]
  let e = comFormas(semCaverna(lado, lado, semente), formas)
  const doLago = (s) => s.vez > 0 && s.vez % 6 === 4
  const lagos = saloes.filter(doLago).map((s) => {
    const a = vira(s) + 1.1
    const [x, y] = s.em(a, 27)
    return { faz: 'agua', p: salao(semente, 500 + s.k, x, y, 13, 11, q(s.k, 6) * 3).contorno() }
  })
  if (lagos.length) e = comFormas(e, lagos, true)
  const fendas = []
  const largos = saloes.filter((s) => s.vez % 5 === 0)
  for (let n = 0; n < Math.max(1, Math.round(lado / 420)); n += 1) {
    // De doze riscos sorteados fica o que corre menos tempo ao lado de uma rua, longe das praças: aí a ponte sai curta.
    let melhor = null
    for (let k = 0; k < 12; k += 1) {
      const [x, y] = [lado * mistura(0.2, 0.8, q(10, n * 12 + k)), lado * mistura(0.22, 0.78, q(11, n * 12 + k))]
      const a = q(12, n * 12 + k) * Math.PI
      const l = mistura(70, 120, q(13, n * 12 + k))
      const p = serpente(semente, 600 + n * 12 + k, [x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.cos(a) * l, y + Math.sin(a) * l], 12, 9)
      const pontos = amostrar(p, 3)
      const praca = largos.some((s) => pontos.some((v) => comprimento(v[0] - s.x, v[1] - s.y) < 27)) ? 60 : 0
      const junto = pontos.filter((v) => avenidas.some((o) => pontoMaisPerto(o.p, ...v).d < 9)).length
      const nota = praca + (junto < 3 ? 40 : junto) + (fendas.some((f) => pontoMaisPerto(f.p, x, y).d < 90) ? 80 : 0)
      if (!melhor || nota < melhor.nota) melhor = { nota, p }
    }
    fendas.push({ andar: ABISMO, raio: 5, p: melhor.p })
  }
  e = comFormas(e, fendas)
  e = comFormas(e, pilaresDaGrande(e, semente, saloes, [...avenidas.map((v) => v.p), ...portas.map((t) => t.p), ...saloes.flatMap((s) => [aneis.get(s), ...raios.get(s)])]))
  yield { estado: e, parte: 0 }

  // ------------------------------------------------ as ruas-mestras: das portas até o meio, pelo caminho das ligações
  const rua = (linha, jeito) => { e = porRua(e, linha, jeito).estado }
  const abertas = new Set()
  const feitos = new Set()
  const abrir = (v) => {
    if (abertas.has(v)) return
    abertas.add(v)
    rua(v.p, { largura: 3.4, chao: 'paralelepipedo' })
  }
  const paraOMeio = (s) => {
    let aqui = s
    for (let k = 0; aqui.vez > 0 && k < saloes.length; k += 1) {
      const v = avenidas.filter((o) => o.b === aqui).sort((o, u) => o.a.vez - u.a.vez)[0]
      if (!v) return
      abrir(v)
      aqui = v.a
    }
  }
  for (const { s, p, dx, dy } of portas) {
    const n = p.findIndex(([x, y]) => x < 1 || y < 1 || x > lado - 1 || y > lado - 1)
    const fora = p[n].map((v) => entre(v, 0.4, lado - 0.4))
    rua([...p.slice(0, n), fora], { largura: 3.4, chao: 'paralelepipedo' })
    paraOMeio(s)
    const m = [mistura(p[n - 1][0], fora[0], 0.4), mistura(p[n - 1][1], fora[1], 0.4)]
    e = porMuralha(e, [[m[0] - dy * 8, m[1] - dx * 8], m, [m[0] + dy * 8, m[1] + dx * 8]], { largura: 2, cadaTorre: 30, quina: 90 }).estado
  }
  for (const s of largos) {
    e = novoMarco(e, 'claraboia', [s.x, s.y])
    e = porPraca(e, Array.from({ length: 8 }, (_, i) => [s.x + Math.cos((i / 8) * VOLTA + 0.3) * 9, s.y + Math.sin((i / 8) * VOLTA + 0.3) * 8.4])).estado
  }
  yield { estado: e, parte: 0.02 }

  yield* crescer(e, saloes.map((s) => (antes) => {
    e = antes
    for (const v of avenidas) if ((v.a === s && feitos.has(v.b)) || (v.b === s && feitos.has(v.a))) abrir(v)
    feitos.add(s)
    rua(aneis.get(s), { largura: 2.6, chao: 'paralelepipedo' })
    for (const p of raios.get(s)) rua(p, { largura: 2.4, chao: 'paralelepipedo' })
    let fatia = [[0, 0], [lado, 0], [lado, lado], [0, lado]]
    for (const o of saloes) {
      const l = comprimento(o.x - s.x, o.y - s.y)
      if (o !== s && l < ENTRE_SALOES * 3) fatia = cortar(fatia, [(o.x - s.x) / l, (o.y - s.y) / l], [(s.x + o.x) / 2, (s.y + o.y) / 2])
    }
    // A fatia do salão da ponta não vai até o fim do mapa: rocha de sobra só pesa na conta.
    for (const [dx, dy] of lados) fatia = cortar(fatia, [dx, dy], [s.x + dx * 84, s.y + dy * 84])
    const a = vira(s)
    for (const lado2 of [1, -1]) {
      const metade = cortar(fatia, [Math.sin(a) * lado2, -Math.cos(a) * lado2], [s.x, s.y])
      e = porBairro(e, metade, { semente: semente * 17 + s.k * 2 + (lado2 + 1) / 2, paleta: sorte(semente, 94, s.k, lado2) < 0.5 ? 'laje' : 'cobre', escolhas: { tamanho: 0.1, aperto: 1, torto: 0.5 } }).estado
    }
    return e
  }), casas)
}

/** Os pilares da cidade grande: dois ou três por salão, longe do que vai ser rua. */
function pilaresDaGrande(e, semente, saloes, linhas) {
  const campo = andaresDoEstado(e)
  const face = larguraDaFace(quedaEntre(campo, ROCHA, 1))
  const pontos = linhas.flat()
  const formas = []
  for (const s of saloes) {
    const postos = []
    for (let k = 0; k < 26 && postos.length < 2; k += 1) {
      const [a, f, r] = [sorte(semente, 95, s.k, k) * VOLTA, sorte(semente, 96, s.k, k), mistura(4.4, 7.6, sorte(semente, 97, s.k, k))]
      const [x, y] = s.em(a, mistura(20 + r, Math.min(s.rx, s.ry) - 16, f))
      if (postos.some((p) => comprimento(p[0] - x, p[1] - y) < p[2] + r + 16)) continue
      if (pontos.some((p) => Math.abs(p[0] - x) < 30 && Math.abs(p[1] - y) < 30 && comprimento(p[0] - x, p[1] - y) < r * 1.1 + face + 3)) continue
      const livre = Array.from({ length: 10 }, (_, i) => lerAndar(campo, x + Math.cos((i / 10) * VOLTA) * (r + face + 3), y + Math.sin((i / 10) * VOLTA) * (r + face + 3)).nivel).every((n) => n === 1)
      if (!livre) continue
      postos.push([x, y, r])
      formas.push({ andar: ROCHA, p: pilar(semente, 700 + formas.length, x, y, r) })
    }
  }
  return formas
}
