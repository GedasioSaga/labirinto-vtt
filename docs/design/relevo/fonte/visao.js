/**
 * OS OLHOS DA JOGADORA e o pacote que sai do mestre para ela.
 *
 * Quem está no alto vê longe e vê os de baixo; quem está embaixo vê a face e um quadrado da beira, nunca o que há em
 * cima. O pacote leva só as células que ela já viu, pedaços de ponte e de passagem à vista e as fichas à vista, sempre
 * em ordem de lugar: nada de número de forma, semente, contagem de andares, altura do que ela não viu ou nome.
 *
 * A memória guarda o que havia em cada lugar quando ela o viu, e é dela que o pacote sai: o que o mestre muda longe dos
 * olhos dela só chega quando ela olhar de novo. A memória fica no mestre e nunca vai no pacote.
 */
import { comprimento, curto, mistura } from './contas.js'
import { METROS_POR_ALTURA, NEVE, alturaDaFicha, celulaEm, malhaDe } from './relevo.js'

export const ALTURA_DO_OLHO = 1.1
const RAIOS = 900
const PASSO = 0.25
const VOLTA = Math.PI * 2
/** Quanto da beira do alto aparece para quem está embaixo, em quadrados. */
const BEIRA_A_VISTA = 1
/** O que ela sabe de uma célula: só a pedra da beira, ou tudo. */
export const SO_A_BEIRA = 1
export const TUDO = 2

export const alcanceDosOlhos = (altura) => Math.min(56, 16 + 2 * Math.max(0, altura))

/** O que se guarda de cada lugar visto, e o nome disso na malha. */
const DO_LUGAR = [['H', 'H'], ['Z', 'Z'], ['mat', 'mat'], ['beira', 'beira'], ['agua', 'agua'], ['face', 'face'], ['cai', 'cachoeira']]

export const semMemoria = () => ({ celulas: null, lugar: null, passagens: new Map(), pontes: new Map(), pecas: [] })

/**
 * O que os olhos alcançam agora: `ve` tem um número por meio quadrado (0, `SO_A_BEIRA` ou `TUDO`).
 *
 * Com a memória dela, diz também onde a lembrança deixou de valer: o que se esconde atrás de um chão que ela VÊ que
 * mudou. `duvidas` marca as células; `paredes`, por raio, a que distância uma parede nova fechou a vista de vez.
 */
export function olhar(M, ficha, memoria = semMemoria()) {
  const pe = alturaDaFicha(M, ficha)
  const olho = pe + ALTURA_DO_OLHO
  const alcance = alcanceDosOlhos(pe)
  const ve = new Uint8Array(M.H.length)
  const aqui = celulaEm(M, ficha.x, ficha.y)
  if (aqui >= 0) ve[aqui] = TUDO
  const paredes = new Float32Array(RAIOS).fill(Infinity)
  const duvidas = new Uint8Array(M.H.length)
  const { celulas, lugar } = memoria
  const mudou = (q) => celulas !== null && celulas[q] !== 0 && (lugar.H[q] !== M.H[q] || lugar.face[q] !== M.face[q])
  for (let k = 0; k < RAIOS; k += 1) {
    const [dx, dy] = [Math.cos((k / RAIOS) * VOLTA), Math.sin((k / RAIOS) * VOLTA)]
    let linha = -Infinity
    let naBeira = -1
    // Do alto ela se debruça: o chão do próprio andar não esconde o que fica embaixo dele.
    let noAndarDela = true
    let duvida = false
    let fechou = Infinity
    for (let t = PASSO; t <= alcance; t += PASSO) {
      const q = celulaEm(M, ficha.x + dx * t, ficha.y + dy * t)
      if (q < 0) break
      const z = M.Z[q]
      if (noAndarDela && Math.abs(z - pe) > 0.3) noAndarDela = false
      const inclina = (z - olho) / t
      if (naBeira < 0 && z > olho && !M.face[q] && !M.pass[q]) {
        naBeira = t
        duvida ||= mudou(q)
      }
      fechou = z > olho ? t : Infinity
      if (naBeira >= 0) {
        // Passou da beira do alto: um quadrado de pedra e mais nada.
        if (t - naBeira >= BEIRA_A_VISTA || M.face[q] || M.pass[q]) break
        if (ve[q] === 0) ve[q] = SO_A_BEIRA
        continue
      }
      if (inclina >= linha - 0.012) {
        ve[q] = TUDO
        // A parede nova conta enquanto dura; no chão de sempre que aparece depois dela a lembrança volta a valer.
        duvida = mudou(q) || (duvida && M.face[q] === 1)
      } else if (duvida) duvidas[q] = 1
      if (!noAndarDela && inclina > linha) linha = inclina
    }
    if (duvida) paredes[k] = fechou
  }
  return { ve, pe, olho, alcance, duvidas, paredes }
}

/**
 * A memória das células depois deste olhar: o que está à vista se atualiza, o resto fica como ela viu. Atrás de uma
 * parede que subiu depois, a lembrança se apaga: ela não tem como saber o que restou, e a conta usa só o que ela viu.
 */
function lembrarLugares(M, dela, { ve, duvidas, paredes }, memoria, neveAcimaDe) {
  const nova = memoria.celulas === null
  const celulas = nova ? new Uint8Array(ve.length) : memoria.celulas.slice()
  const lugar = {}
  for (const [k, daMalha] of DO_LUGAR) lugar[k] = nova ? new M[daMalha].constructor(ve.length) : memoria.lugar[k].slice()
  for (let q = 0; q < celulas.length; q += 1) if (duvidas[q] && !ve[q]) celulas[q] = 0
  if (paredes.some((t) => t < Infinity)) {
    for (let q = 0; q < celulas.length; q += 1) {
      if (!celulas[q] || ve[q]) continue
      const [dx, dy] = [((q % M.L) + 0.5) / 2 - dela.x, (Math.floor(q / M.L) + 0.5) / 2 - dela.y]
      const raio = Math.round(((Math.atan2(dy, dx) + VOLTA) / VOLTA) * RAIOS)
      const d = comprimento(dx, dy)
      if ([-1, 0, 1].some((k) => paredes[(raio + k + RAIOS) % RAIOS] < d)) celulas[q] = 0
    }
  }
  for (let q = 0; q < ve.length; q += 1) {
    if (!ve[q]) continue
    const soABeira = ve[q] === SO_A_BEIRA
    // Já esteve lá em cima e agora só alcança a pedra: se a pedra é a mesma, vale o que ela já sabia.
    if (soABeira && celulas[q] === TUDO && lugar.H[q] === M.H[q] && lugar.face[q] === M.face[q]) continue
    celulas[q] = ve[q]
    for (const [k, daMalha] of DO_LUGAR) lugar[k][q] = M[daMalha][q]
    if (!soABeira) continue
    // Da beira ela vê a pedra, nunca a água: nem pela falta de neve em cima dela.
    lugar.agua[q] = 0
    lugar.cai[q] = 0
    if (neveAcimaDe !== null && M.H[q] >= neveAcimaDe) lugar.mat[q] = NEVE
  }
  return { celulas, lugar }
}

/**
 * As escadas ou as pontes na memória, em pedaços de um quadrado: `Map(chave, { faixa, pedacos })`. `vendo` diz o que ela
 * olha agora: ali o pedaço que existe entra e o que não existe mais sai. O que não está à vista fica como estava.
 */
function lembrarFaixas(antes, agora, vendo, sabe) {
  const depois = new Map()
  const deAgora = new Map(agora.map((faixa) => [JSON.stringify([faixa.tipo, faixa.a, faixa.b, faixa.za, faixa.zb, faixa.largura]), faixa]))
  for (const chave of new Set([...antes.keys(), ...deAgora.keys()])) {
    const faixa = deAgora.get(chave) || antes.get(chave).faixa
    const pedacos = new Set(antes.get(chave)?.pedacos)
    const n = quantosPedacos(faixa)
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n
      const [x, y, z] = [mistura(faixa.a[0], faixa.b[0], t), mistura(faixa.a[1], faixa.b[1], t), mistura(faixa.za, faixa.zb, t)]
      if (vendo(x, y, z)) {
        if (deAgora.has(chave)) pedacos.add(k)
        else pedacos.delete(k)
      } else if (!sabe(x, y)) pedacos.delete(k)
    }
    if (pedacos.size) depois.set(chave, { faixa, pedacos })
  }
  return depois
}
const quantosPedacos = ({ a, b }) => Math.max(1, Math.round(comprimento(b[0] - a[0], b[1] - a[1])))

/** A linha dos olhos até um ponto a uma altura qualquer (piso de ponte): o chão do meio não pode cortar. */
function alcanca(M, ficha, { pe, olho, alcance }, x, y, z) {
  const d = comprimento(x - ficha.x, y - ficha.y)
  if (d > alcance) return false
  for (let t = PASSO; t < d; t += PASSO) {
    const q = celulaEm(M, ficha.x + ((x - ficha.x) * t) / d, ficha.y + ((y - ficha.y) * t) / d)
    if (q < 0 || (M.Z[q] > olho + ((z - olho) * t) / d + 0.15 && M.Z[q] > pe + 0.3)) return false
  }
  return true
}

/**
 * O pacote de agora e a memória nova. `dela` é a ficha da jogadora no estado do mestre. `pontesAVista` são os pedaços do
 * pacote que ela enxerga neste momento: a ponte aparece mesmo quando o fundo embaixo dela está escuro.
 */
export function vistaDaJogadora(estado, dela, memoria) {
  const M = malhaDe(estado)
  const olhos = olhar(M, dela, memoria)
  const { ve, olho } = olhos
  const { celulas, lugar } = lembrarLugares(M, dela, olhos, memoria, estado.neveAcimaDe)
  const aVista = (x, y) => ve[celulaEm(M, x, y)] === TUDO
  const conhecido = (x, y) => celulas[celulaEm(M, x, y)] === TUDO
  const escadas = M.passagens.map((p) => ({ tipo: p.tipo, a: p.a, b: p.b, za: p.de, zb: p.para, largura: p.largura }))
  const passagens = lembrarFaixas(memoria.passagens, escadas, aVista, conhecido)
  // A ponte se vê no ar: não depende do chão que há embaixo dela.
  const noAr = M.pontes.map((p) => ({ tipo: p.que, a: p.a, b: p.b, za: p.za, zb: p.zb, largura: p.largura }))
  const veNoAr = (x, y, z) => alcanca(M, dela, olhos, x, y, z)
  const pontes = lembrarFaixas(memoria.pontes, noAr, veNoAr, () => true)
  const pontesAVista = trechos(lembrarFaixas(new Map(), noAr, veNoAr, () => false))
  const pecas = [
    ...memoria.pecas.filter((p) => conhecido(p.x, p.y) && !aVista(p.x, p.y)),
    ...estado.pecas.filter((p) => aVista(p.x, p.y)).map(({ peca, x, y, giro }) => ({ peca, x, y, giro })),
  ]

  const doPacote = { onde: [] }
  for (const [k] of DO_LUGAR) doPacote[k] = []
  for (let q = 0; q < celulas.length; q += 1) {
    if (!celulas[q]) continue
    doPacote.onde.push(q)
    for (const [k] of DO_LUGAR) doPacote[k].push(k === 'Z' ? curto(lugar.Z[q]) : lugar[k][q])
  }
  const porLugar = (a, b) => a.a[0] - b.a[0] || a.a[1] - b.a[1] || a.b[0] - b.b[0]
  const porPonto = (a, b) => a.x - b.x || a.y - b.y
  const pacote = {
    mapa: [estado.largura, estado.altura],
    hora: estado.hora,
    nevoa: estado.nevoa,
    enfeites: estado.enfeites,
    queda: avisoDaQueda(M, dela, ve),
    ela: { x: dela.x, y: dela.y, z: curto(olhos.pe), naPonte: dela.camada !== 'chao' },
    celulas: doPacote,
    passagens: trechos(passagens).sort(porLugar),
    pontes: trechos(pontes).sort(porLugar),
    fichas: estado.fichas.filter((f) => f.id !== dela.id && aVista(f.x, f.y) && alturaDaFicha(M, f) <= olho).map((f) => ({ x: f.x, y: f.y, z: curto(alturaDaFicha(M, f)), cor: f.cor, naPonte: f.camada !== 'chao' })).sort(porPonto),
    pecas: pecas.slice().sort(porPonto),
  }
  return { pacote, ve, pontesAVista, memoria: { celulas, lugar, passagens, pontes, pecas } }
}

/** O que ela lê perto da beira: o tamanho da queda, ou só que o fundo não aparece. */
function avisoDaQueda(M, dela, ve) {
  const q = quedaPerto(M, dela)
  if (!q) return null
  return ve[celulaEm(M, q.x, q.y)] === TUDO ? { altura: q.altura, metros: q.metros } : { semFundo: true }
}

/** Os pedaços seguidos que ela já viu, colados: `[{ tipo, a, b, za, zb, largura, comeca, acaba }]`. */
function trechos(faixas) {
  const o = []
  for (const { faixa: p, pedacos } of faixas.values()) {
    const n = quantosPedacos(p)
    const em = (u) => [curto(mistura(p.a[0], p.b[0], u)), curto(mistura(p.a[1], p.b[1], u))]
    const altura = (u) => curto(mistura(p.za, p.zb, u))
    let de = -1
    for (let k = 0; k <= n; k += 1) {
      const visto = k < n && pedacos.has(k)
      if (visto && de < 0) de = k
      if (visto || de < 0) continue
      const [t0, t1] = [de / n, k / n]
      o.push({ tipo: p.tipo, a: em(t0), b: em(t1), za: altura(t0), zb: altura(t1), largura: p.largura, comeca: de === 0, acaba: k === n })
      de = -1
    }
  }
  return o
}

/**
 * Quanto se cai dali, para quem está a até um quadrado da beira: `{ altura, metros, x, y }` ou `null`. `x, y` é o pé da
 * queda, onde o chão de baixo começa.
 */
export function quedaPerto(M, ficha) {
  const pe = alturaDaFicha(M, ficha)
  const naPonte = ficha.camada !== 'chao'
  let melhor = null
  for (let k = 0; k < 24; k += 1) {
    const [dx, dy] = [Math.cos((k / 24) * VOLTA), Math.sin((k / 24) * VOLTA)]
    let caiu = -1
    for (let t = 0.5; t <= 6; t += 0.25) {
      const q = celulaEm(M, ficha.x + dx * t, ficha.y + dy * t)
      if (q < 0 || M.pass[q]) break
      if (caiu < 0 && t > (naPonte ? 1.6 : 1.35)) break
      if (pe - M.H[q] >= 1 && (M.face[q] || naPonte) && caiu < 0) caiu = t
      if (caiu >= 0 && !M.face[q]) {
        const altura = Math.round(pe - M.H[q])
        if (altura >= 1 && (!melhor || altura > melhor.altura)) melhor = { altura, metros: altura * METROS_POR_ALTURA, x: ficha.x + dx * t, y: ficha.y + dy * t }
        break
      }
    }
  }
  return melhor
}
