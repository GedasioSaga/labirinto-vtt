/**
 * O ARQUIPÉLAGO que já vem pronto: a ilha grande com a cidade murada, e em volta ilhas de vila, de farol e de ruína,
 * todas ligadas por ponte ou balsa. Feito com os gestos do mestre, com semente.
 */
import { amostrar, comprimento, distanciaAoTrecho, mistura, sorte } from './contas.js'
import { criarEstado, porBairro, porMuralha, porPraca } from './cidade.js'
import { discoDeBairros, planoDaCidade } from './cidadeGrande.js'
import { AGUA_PADRAO, aguaEm, campoDoEstado } from './agua.js'
import { mudarTravessia, porAgua, porCais, porMarco, porRuaNaAgua } from './gestosDaAgua.js'
import { partesDaRua } from './ruas.js'

const VOLTA = Math.PI * 2
const [LARGURA, ALTURA] = [270, 235]
const PALETAS_DAS_VILAS = ['palha', 'vinho', 'musgo', 'barro', 'ardosia']

export const arquipelagoVazio = (largura, altura, semente) => ({ ...criarEstado(largura, altura, semente), tipo: 'arquipelago', agua: { base: 'agua', cor: 'recife', ondas: AGUA_PADRAO.ondas, formas: [] } })

/** Uma ilha: centro, raios e a beira em cada direção, com ondas que não se repetem. */
export function fazerIlha(semente, k, x, y, rx, ry) {
  const q = (v) => sorte(semente, 31, k, v)
  const beira = (a, f = 1, folga = 0) => {
    const onda = 1 + (q(1) - 0.5) * 0.3 * Math.sin(2 * a + q(2) * VOLTA) + (q(3) - 0.5) * 0.24 * Math.sin(3 * a + q(4) * VOLTA) + (q(5) - 0.5) * 0.16 * Math.sin(5 * a + q(6) * VOLTA)
    return [x + Math.cos(a) * (rx * onda * f + folga), y + Math.sin(a) * (ry * onda * f + folga)]
  }
  return { k, x, y, r: Math.min(rx, ry), beira, contorno: (n, f, folga) => Array.from({ length: n }, (_, i) => beira((i / n) * VOLTA, f, folga)) }
}

/** Onde cabem as ilhas pequenas: da maior para a menor, cada uma no lugar sorteado que sobra perto das outras. */
export function espalharIlhas(semente, grande, tamanhos, largura, altura, vao = 9) {
  const ilhas = [grande]
  tamanhos.forEach((r, k) => {
    let melhor = null
    for (let t = 0; t < 90; t += 1) {
      const [x, y] = [mistura(r + 7, largura - r - 7, sorte(semente, 32, k, t)), mistura(r + 7, altura - r - 7, sorte(semente, 33, k, t))]
      const longe = Math.min(...ilhas.map((o) => comprimento(o.x - x, o.y - y) - r * 1.12 - (o === grande ? comprimento(...o.beira(Math.atan2(y - o.y, x - o.x)).map((v, i) => v - [o.x, o.y][i])) : o.r * 1.12)))
      if (longe < vao) continue
      const nota = Math.abs(longe - vao - 6 - sorte(semente, 34, k) * 12)
      if (!melhor || nota < melhor.nota) melhor = { nota, x, y }
    }
    if (melhor) ilhas.push(fazerIlha(semente, k + 1, melhor.x, melhor.y, r * (1 + (sorte(semente, 35, k) - 0.5) * 0.3), r * (1 - (sorte(semente, 35, k) - 0.5) * 0.3)))
  })
  return ilhas
}

/** As ligações mais curtas que juntam todas as ilhas numa só rede: `[de, para, quanto de mar]`. */
export function ligarIlhas(ilhas) {
  const mar = (a, b) => {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const [p, q] = [a.beira(rumo), b.beira(rumo + Math.PI)]
    return comprimento(p[0] - q[0], p[1] - q[1])
  }
  const [dentro, fora] = [[ilhas[0]], ilhas.slice(1)]
  const ligas = []
  while (fora.length) {
    let melhor = null
    for (const a of dentro) for (const b of fora) if (!melhor || mar(a, b) < melhor[2]) melhor = [a, b, mar(a, b)]
    ligas.push(melhor)
    dentro.push(melhor[1])
    fora.splice(fora.indexOf(melhor[1]), 1)
  }
  return ligas
}

const maiorTravessia = (estado, rua) => Math.max(...partesDaRua(estado, rua).travessias.map((t) => t.comprida))

/** A travessia mais curta é de madeira mesmo passando do tamanho em que a rua escolhe sozinha: sem isto quase nenhuma cidade tinha uma. */
function comPonteDeMadeira(estado) {
  const daRua = (r) => partesDaRua(estado, r).travessias
  if (estado.ruas.some((r) => daRua(r).some((t) => t.tipo === 'madeira'))) return { estado }
  const [curta] = estado.ruas.filter((r) => daRua(r).length && !r.travessia).sort((a, b) => maiorTravessia(estado, a) - maiorTravessia(estado, b))
  return curta ? mudarTravessia(estado, curta.id, 'madeira') : { estado }
}

/** Dos traçados para o quebra-mar, o primeiro que não encosta em ponte, píer, rota da balsa ou terra; sem nenhum assim, o mais folgado. */
function maisLivre(estado, linhas) {
  const campo = campoDoEstado(estado)
  const daAgua = estado.ruas.flatMap((r) => {
    const { obras, travessias } = partesDaRua(estado, r)
    return [...obras, ...travessias.filter((t) => t.tipo === 'balsa').map(({ linha }) => ({ linha, largura: 2 }))]
  })
  const folga = (linha) => {
    const pontos = amostrar(linha, 1.5).filter((p, k) => k > 2)
    const doMapa = pontos.map(([x, y]) => Math.min(x, y, estado.largura - x, estado.altura - y) - 1)
    const daTerra = pontos.map((p) => aguaEm(campo, ...p))
    const dasObras = daAgua.flatMap((o) => pontos.map((p) => Math.min(...o.linha.slice(1).map((b, k) => distanciaAoTrecho(...p, ...o.linha[k], ...b))) - o.largura / 2 - 2))
    return Math.min(...doMapa, ...daTerra, ...dasObras)
  }
  let melhor = null
  for (const linha of linhas) {
    const sobra = folga(linha)
    if (sobra > 2) return linha
    if (!melhor || sobra > melhor.sobra) melhor = { sobra, linha }
  }
  return melhor.linha
}

export function arquipelago(semente) {
  const q = (k) => sorte(semente, 36, k) - 0.5
  let e = arquipelagoVazio(LARGURA, ALTURA, semente)
  const gesto = (r) => {
    e = r.estado
    return r
  }
  const grande = fazerIlha(semente, 0, LARGURA / 2 + q(1) * 36, ALTURA / 2 + q(2) * 26, 66 + q(3) * 8, 56 + q(4) * 6)
  const ilhas = espalharIlhas(semente, grande, [25, 22, 20, 17, 16, 13, 12, 10].map((r, k) => r * (1 + q(10 + k) * 0.16)), LARGURA, ALTURA)
  for (const i of ilhas) {
    gesto(porAgua(e, i.contorno(i === grande ? 26 : 15), { jeito: 'contorno', faz: 'terra', beira: i !== grande && i.r < 14 ? 'falesia' : 'praia' }))
  }
  // Um lado da ilha grande é de pedra: a areia não dá a volta inteira.
  const deCostas = sorte(semente, 37) * VOLTA
  gesto(porAgua(e, [...Array.from({ length: 7 }, (_, k) => grande.beira(deCostas + (k - 3) * 0.17, 1.03, q(20 + k) * 4)), grande.beira(deCostas + 0.4, 0.8), grande.beira(deCostas - 0.4, 0.8)], { jeito: 'contorno', faz: 'terra', beira: 'falesia' }))

  // ------------------------------------------------ a cidade da ilha grande: praça, cais, muralha
  const [cx, cy] = [grande.x + q(30) * 8, grande.y + q(31) * 6]
  gesto(porPraca(e, Array.from({ length: 6 }, (_, k) => [cx + Math.cos((k / 6) * VOLTA + q(32)) * (11 + q(33 + k) * 3), cy + Math.sin((k / 6) * VOLTA + q(32)) * (9.5 + q(39 + k) * 3)])))
  const daPraca = (a) => [cx + Math.cos(a) * 9, cy + Math.sin(a) * 8]
  const ligas = ligarIlhas(ilhas)
  const rumos = []
  /** A rua da praça até a margem da ilha grande naquele rumo; as que vão para outra ilha seguem pela água. */
  const daCidade = (a, fim, jeito) => {
    rumos.push(a)
    return gesto(porRuaNaAgua(e, [daPraca(a), grande.beira(a + q(50 + rumos.length) * 0.12, 0.6), ...fim], jeito))
  }
  // O porto fica do lado mais aberto, longe da pedra e das pontes, e onde a costa é mais reta: numa ponta não cabe armazém atrás do cais.
  const daLiga = ligas.filter(([a]) => a === grande).map(([, b]) => Math.atan2(b.y - grande.y, b.x - grande.x))
  const afasta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  const inteiro = 28 / grande.r
  /** Quanto o cais abre para cada lado daquele rumo sem chegar na ponte ao lado. */
  const lados = (a) => [-1, 1].map((lado) => Math.max(0.1, Math.min(inteiro, ...daLiga.map((b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)) * lado).filter((d) => d > 0).map((d) => d - 0.19))))
  const virado = Array.from({ length: 36 }, (_, k) => (k / 36) * VOLTA).sort((a, b) => nota(b) - nota(a))[0]
  const [antes, depois] = lados(virado)
  const [porto, abre] = [virado + (depois - antes) / 2, (antes + depois) / 2]
  function nota(a) {
    const ponta = grande.beira(a, 1, 34)
    const cabe = ponta[0] > 6 && ponta[1] > 6 && ponta[0] < LARGURA - 6 && ponta[1] < ALTURA - 6 ? 1 : 0
    const vizinha = Math.min(40, ...ilhas.slice(1).map((o) => comprimento(o.x - ponta[0], o.y - ponta[1]) - o.r))
    const [[x0, y0], [x1, y1], [xm, ym]] = [grande.beira(a - inteiro), grande.beira(a + inteiro), grande.beira(a)]
    const torta = comprimento((x0 + x1) / 2 - xm, (y0 + y1) / 2 - ym)
    return cabe * 1.5 + Math.min(1.1, afasta(a, deCostas)) + Math.min(0.7, ...daLiga.map((b) => afasta(a, b))) + vizinha / 40 - torta / 12 + ((lados(a)[0] + lados(a)[1]) / inteiro) * 1.5
  }
  gesto(porCais(e, Array.from({ length: 7 }, (_, k) => grande.beira(porto + mistura(-abre, abre, k / 6))), { feitio: 'cais' }))
  // A rua principal desce um pouco fora do meio: dos dois lados dela sobra frente para os armazéns.
  const desce = porto + abre * (q(95) < 0 ? -0.15 : 0.15)
  daCidade(desce, [grande.beira(desce, 1, -1.5)], { largura: 4 })

  // A ponte com casas vai para a ilha a uma distância que caiba uma rua inteira em cima dela.
  const deCasas = ligas.filter(([a]) => a === grande).sort((a, b) => Math.abs(a[2] - 30) - Math.abs(b[2] - 30))[0]
  for (const [k, [a, b]] of ligas.entries()) {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const entra = [b.beira(rumo + Math.PI, 0.9), [b.x + q(70 + k) * 3, b.y + q(80 + k) * 3]]
    const largura = b.r > 18 ? 3 : 2.5
    const r = a === grande
      ? daCidade(rumo, [grande.beira(rumo, 0.95), ...entra], { largura })
      : gesto(porRuaNaAgua(e, [[a.x, a.y], a.beira(rumo, 0.93), ...entra], { largura, chao: 'cascalho' }))
    if (r.id && ligas[k] === deCasas) gesto(mudarTravessia(e, r.id, 'casas'))
  }
  // A ilha mais longe vai de balsa: toda carta de arquipélago tem uma.
  const daBalsa = [...ligas].sort((a, b) => b[2] - a[2])[0]
  const longe = e.ruas.filter((r) => partesDaRua(e, r).travessias.length && r.travessia !== 'casas').sort((a, b) => maiorTravessia(e, b) - maiorTravessia(e, a))[0]
  if (daBalsa && longe) gesto(mudarTravessia(e, longe.id, 'balsa'))
  gesto(comPonteDeMadeira(e))
  // Os vãos entre as pontes ganham ruas de dentro da cidade.
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * VOLTA + q(90) * 0.6
    if (rumos.every((b) => afasta(a, b) > 0.55)) daCidade(a, [grande.beira(a, 0.78)], { largura: 2.5, chao: 'cascalho' })
  }
  const anel = Array.from({ length: 16 }, (_, k) => grande.beira((k / 16) * VOLTA, 0.5 + q(100 + k) * 0.05))
  gesto(porRuaNaAgua(e, [...anel, anel[0]], { largura: 3, chao: 'cascalho' }))
  // Atrás do cais o muro recua: ali ficam os armazéns e o bairro do porto, do lado de fora.
  const muro = Array.from({ length: 17 }, (_, k) => {
    const a = porto + ((k + 0.5) / 17) * VOLTA + q(120 + k) * 0.08
    return grande.beira(a, 0.87 + q(140 + k) * 0.03 - 0.2 * Math.exp(-((afasta(a, porto) / (abre * 1.8)) ** 4)), -2)
  })
  gesto(porMuralha(e, [...muro, muro[0]], { naAgua: 'beira' }))
  for (const u of [-11, 9]) {
    const a = porto + u / grande.r
    gesto(porCais(e, [grande.beira(a, 1, -1), grande.beira(a, 1, 20 + q(150 + u) * 7)], { feitio: 'pier' }))
  }
  const quebras = [0.24, 0.12, 0.36, 0.02, 0.5].flatMap((v) => [1, 0.75].flatMap((f) => (q(160) < 0 ? [1, -1] : [-1, 1]).map((lado) => {
    const pe = porto + (abre + v) * lado
    return [[0, -2], [0.02, 13], [0.16, 27], [0.38, 33]].map(([u, fora]) => grande.beira(pe - u * lado, 1, fora * f))
  })))
  gesto(porCais(e, maisLivre(e, quebras), { feitio: 'quebramar' }))

  gesto(porBairro(e, [...muro].map(([x, y]) => [mistura(x, grande.x, 0.035), mistura(y, grande.y, 0.035)]), { semente, paleta: 'barro', escolhas: { tamanho: 0.38, aperto: 0.95 } }))
  const arco = (f, folga, sentido) => Array.from({ length: 12 }, (_, k) => grande.beira(porto + sentido * mistura(-abre * 1.5, abre * 1.5, k / 11), f, folga))
  gesto(porBairro(e, [...arco(1, 0, 1), ...arco(0.66, 0.5, -1)], { semente: semente + 1, paleta: 'vinho', escolhas: { tamanho: 0.1, aperto: 1 } }))

  // ------------------------------------------------ as ilhas pequenas
  let faroleiras = 0
  for (const [k, i] of ilhas.slice(1).entries()) {
    const chega = ligas.filter((l) => l.includes(i)).map(([a, b]) => (a === i ? Math.atan2(b.y - a.y, b.x - a.x) : Math.atan2(a.y - b.y, a.x - b.x)))
    // O lado livre da ilha: o mais longe das pontes que chegam nela.
    const noMapa = (a) => i.beira(a, 1, 20).every((v, eixo) => v > 1 && v < [LARGURA, ALTURA][eixo] - 1)
    const livre = Array.from({ length: 24 }, (_, v) => (v / 24) * VOLTA).filter(noMapa).sort((a, b) => Math.min(...chega.map((c) => afasta(b, c))) - Math.min(...chega.map((c) => afasta(a, c))))[0]
    if (i.r < 14) {
      const tipo = faroleiras % 2 ? 'ruina' : 'farol'
      gesto(porMarco(e, tipo, ...i.beira(livre, tipo === 'farol' ? 0.5 : 0.35)))
      faroleiras += 1
      continue
    }
    gesto(porRuaNaAgua(e, [[i.x, i.y], i.beira(livre, 1, -1.5)], { largura: 2.5, chao: 'cascalho' }))
    // O cais da vila vai mais para um lado da rua: sobra a frente de um armazém.
    if (i.r > 18) gesto(porCais(e, [-5, 3, 11, 19].map((u) => i.beira(livre + u / i.r)), { feitio: 'cais' }))
    gesto(porCais(e, [i.beira(livre + 0.1, 1, -1), i.beira(livre + 0.1, 1, 11 + q(180 + k) * 5)], { feitio: 'pier' }))
    gesto(porBairro(e, i.contorno(22, 0.96), { semente: semente + 10 + k, paleta: PALETAS_DAS_VILAS[k % PALETAS_DAS_VILAS.length], escolhas: { tamanho: 0.12, aperto: 0.78 + q(190 + k) * 0.4, torto: 0.6 } }))
  }
  return e
}

/** Que parte das casas pedidas vai para cada ilha; a primeira é a murada. */
const PARTES_DAS_ILHAS = [0.5, 0.15, 0.11, 0.08, 0.06, 0.05, 0.03, 0.02]
/** Ilha com menos casas que isto é uma vila em volta de uma rua, não uma cidade com anéis. */
const CASAS_DE_UMA_VILA = 260

/**
 * De 1.000 a 10.000 casas em ilhas. A margem come uma parte de cada ilha, e nas pequenas come mais: por isso se pede um
 * pouco acima do que se quer. A grande tem metade delas, e cada uma das outras é uma cidade menor.
 */
export function* arquipelagoGrande(semente, casas) {
  const q = (k) => sorte(semente, 38, k) - 0.5
  const planos = PARTES_DAS_ILHAS.map((parte) => {
    const dela = casas * parte * (1.07 + 0.27 * (1000 / casas) ** 0.75)
    const plano = planoDaCidade(Math.max(40, Math.round(dela)))
    // A vila não tem coroas: a ilha dela é medida pelas casas.
    const vila = dela < CASAS_DE_UMA_VILA
    return { plano, vila, r: vila ? 11 + Math.sqrt(dela) * 2.55 : plano.raio * 1.1 + 7 }
  })
  const area = planos.reduce((s, p) => s + p.r * p.r * Math.PI, 0)
  let lado = Math.round(Math.sqrt(area / 0.56))
  let ilhas = []
  while (ilhas.length < planos.length) {
    const grande = fazerIlha(semente, 0, lado * (0.5 + q(1) * 0.08), lado * (0.5 + q(2) * 0.08), planos[0].r, planos[0].r)
    ilhas = espalharIlhas(semente, grande, planos.slice(1).map((p) => p.r), lado, lado, 12)
    if (ilhas.length < planos.length) lado = Math.round(lado * 1.03)
  }
  let e = arquipelagoVazio(lado, lado, semente)
  const gesto = (r) => {
    e = r.estado
    return r
  }
  for (const [k, i] of ilhas.entries()) gesto(porAgua(e, i.contorno(k ? 20 : 36), { jeito: 'contorno', faz: 'terra', beira: k % 3 === 2 ? 'falesia' : 'praia' }))
  const ligas = ligarIlhas(ilhas)
  const afasta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  const rumosDe = (i) => ligas.filter((l) => l.includes(i)).map(([a, b]) => (a === i ? Math.atan2(b.y - a.y, b.x - a.x) : Math.atan2(a.y - b.y, a.x - b.x)))
  const portos = ilhas.map((i) => {
    const chega = rumosDe(i)
    const noMapa = (a) => i.beira(a, 1, 26).every((v) => v > 2 && v < lado - 2)
    const livres = Array.from({ length: 30 }, (_, v) => (v / 30) * VOLTA).filter(noMapa)
    return livres.sort((a, b) => Math.min(...chega.map((c) => afasta(b, c))) - Math.min(...chega.map((c) => afasta(a, c))))[0]
  })
  for (const [k, i] of ilhas.entries()) {
    const abre = Math.min(0.42, (planos[k].vila ? 9 : 26) / i.r)
    if (portos[k] !== undefined) gesto(porCais(e, Array.from({ length: 9 }, (_, v) => i.beira(portos[k] + mistura(-abre, abre, v / 8))), { feitio: 'cais' }))
  }
  for (const [k, [a, b]] of ligas.entries()) {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const pe = (i, para) => (planos[ilhas.indexOf(i)].vila ? [[i.x, i.y], i.beira(para, 0.9)] : [i.beira(para, 0.72), i.beira(para, 0.93)])
    const r = gesto(porRuaNaAgua(e, [...pe(a, rumo), ...pe(b, rumo + Math.PI).reverse()], { largura: 3 }))
    if (r.id && !k) gesto(mudarTravessia(e, r.id, 'casas'))
  }
  gesto(comPonteDeMadeira(e))
  yield { estado: e, parte: 0 }

  const campo = campoDoEstado(e)
  const seco = (x, y, folga) => aguaEm(campo, x, y) < -3.4 - folga
  let feitas = 0
  for (const [k, i] of ilhas.entries()) {
    const { plano, vila } = planos[k]
    if (vila) {
      if (portos[k] !== undefined) gesto(porRuaNaAgua(e, [[i.x, i.y], i.beira(portos[k], 1, -1.5)], { largura: 2.5, chao: 'cascalho' }))
      gesto(porBairro(e, i.contorno(24, 0.97), { semente: semente + 500 + k, paleta: PALETAS_DAS_VILAS[k % PALETAS_DAS_VILAS.length], escolhas: { tamanho: 0.1, aperto: 1 } }))
    } else {
      for (const passo of discoDeBairros(e, { plano, semente: semente + k * 1000, centro: [i.x, i.y], muralha: k === 0, seco })) {
        e = passo.estado
        yield { estado: e, parte: feitas + passo.parte * PARTES_DAS_ILHAS[k] * 0.99 }
      }
    }
    feitas += PARTES_DAS_ILHAS[k] * 0.99
    if (portos[k] !== undefined) for (const u of vila ? [0.1] : [-15, 1, 16]) gesto(porCais(e, [i.beira(portos[k] + u / i.r, 1, -1), i.beira(portos[k] + u / i.r, 1, vila ? 12 : 23 + q(60 + k * 3 + u) * 8)], { feitio: 'pier' }))
    yield { estado: e, parte: feitas }
  }
  yield { estado: e, parte: 1 }
}
