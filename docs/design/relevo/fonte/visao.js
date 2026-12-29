/**
 * OS OLHOS DA JOGADORA e o pacote que sai do mestre para ela.
 *
 * Quem está no alto vê longe e vê os de baixo; quem está embaixo vê a face e um quadrado da beira, nunca o que há em
 * cima. O pacote leva só as células que ela já viu, pedaços de ponte e de passagem à vista e as fichas à vista, sempre
 * em ordem de lugar: nada de número de forma, semente, contagem de andares, altura do que ela não viu ou nome.
 *
 * A memória (o que ela já viu) fica no mestre e nunca vai no pacote.
 */
import { comprimento, curto, mistura } from './contas.js'
import { METROS_POR_ALTURA, alturaDaFicha, celulaEm, malhaDe } from './relevo.js'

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

/** O que os olhos alcançam agora: um número por meio quadrado (0, `SO_A_BEIRA` ou `TUDO`). */
export function olhar(M, ficha) {
  const pe = alturaDaFicha(M, ficha)
  const olho = pe + ALTURA_DO_OLHO
  const alcance = alcanceDosOlhos(pe)
  const ve = new Uint8Array(M.H.length)
  const aqui = celulaEm(M, ficha.x, ficha.y)
  if (aqui >= 0) ve[aqui] = TUDO
  for (let k = 0; k < RAIOS; k += 1) {
    const [dx, dy] = [Math.cos((k / RAIOS) * VOLTA), Math.sin((k / RAIOS) * VOLTA)]
    let linha = -Infinity
    let naBeira = -1
    // Do alto ela se debruça: o chão do próprio andar não esconde o que fica embaixo dele.
    let noAndarDela = true
    for (let t = PASSO; t <= alcance; t += PASSO) {
      const q = celulaEm(M, ficha.x + dx * t, ficha.y + dy * t)
      if (q < 0) break
      const z = M.Z[q]
      if (noAndarDela && Math.abs(z - pe) > 0.3) noAndarDela = false
      const inclina = (z - olho) / t
      if (naBeira < 0 && z > olho && !M.face[q] && !M.pass[q]) naBeira = t
      if (naBeira >= 0) {
        // Passou da beira do alto: um quadrado de pedra e mais nada.
        if (t - naBeira >= BEIRA_A_VISTA || M.face[q] || M.pass[q]) break
        if (ve[q] === 0) ve[q] = SO_A_BEIRA
        continue
      }
      if (inclina >= linha - 0.012) ve[q] = TUDO
      if (!noAndarDela && inclina > linha) linha = inclina
    }
  }
  return { ve, pe, olho, alcance }
}

export const semMemoria = () => ({ celulas: null, pontes: new Map() })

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

/** O pacote de agora e a memória nova. `dela` é a ficha da jogadora no estado do mestre. */
export function vistaDaJogadora(estado, dela, memoria) {
  const M = malhaDe(estado)
  const olhos = olhar(M, dela)
  const { ve, olho } = olhos
  const sabe = memoria.celulas && memoria.celulas.length === ve.length ? memoria.celulas.slice() : new Uint8Array(ve.length)
  for (let q = 0; q < ve.length; q += 1) if (ve[q] > sabe[q]) sabe[q] = ve[q]

  const [onde, H, Z, mat, beira, agua, face, cai] = [[], [], [], [], [], [], [], []]
  for (let q = 0; q < sabe.length; q += 1) {
    if (!sabe[q]) continue
    onde.push(q)
    H.push(M.H[q])
    Z.push(curto(M.Z[q]))
    mat.push(M.mat[q])
    beira.push(M.beira[q])
    agua.push(sabe[q] === SO_A_BEIRA ? 0 : M.agua[q])
    face.push(M.face[q])
    cai.push(M.cachoeira[q])
  }

  // Passagem e ponte vão em pedaços de um quadrado, só os vistos; quem já viu a coisa inteira recebe a coisa inteira.
  const passagens = M.passagens.flatMap((p) => vistos(p, (x, y) => sabe[celulaEm(M, x, y)] === TUDO, (t) => mistura(p.de, p.para, t)))
  const pontes = M.pontes.flatMap((p) => {
    const chave = `${p.a}|${p.b}|${p.que}`
    const ja = memoria.pontes.get(chave) || new Set()
    const novos = new Set(ja)
    const l = comprimento(p.b[0] - p.a[0], p.b[1] - p.a[1])
    for (let s = 0.5; s < l; s += 1) {
      const t = s / l
      if (alcanca(M, dela, olhos, mistura(p.a[0], p.b[0], t), mistura(p.a[1], p.b[1], t), mistura(p.za, p.zb, t))) novos.add(Math.floor(s))
    }
    memoria.pontes.set(chave, novos)
    return vistos({ ...p, tipo: p.que }, (x, y) => novos.has(Math.floor(comprimento(x - p.a[0], y - p.a[1]))), (t) => mistura(p.za, p.zb, t))
  })
  const porLugar = (a, b) => a.a[0] - b.a[0] || a.a[1] - b.a[1] || a.b[0] - b.b[0]
  const aVista = (v, z) => ve[celulaEm(M, v.x, v.y)] === TUDO && z <= olho
  const pacote = {
    mapa: [estado.largura, estado.altura],
    hora: estado.hora,
    nevoa: estado.nevoa,
    enfeites: estado.enfeites,
    queda: avisoDaQueda(M, dela, ve),
    ela: { x: dela.x, y: dela.y, z: curto(olhos.pe), naPonte: dela.camada !== 'chao' },
    celulas: { onde, H, Z, mat, beira, agua, face, cai },
    passagens: passagens.sort(porLugar),
    pontes: pontes.sort(porLugar),
    fichas: estado.fichas.filter((f) => f.id !== dela.id && aVista(f, alturaDaFicha(M, f))).map((f) => ({ x: f.x, y: f.y, z: curto(alturaDaFicha(M, f)), cor: f.cor, naPonte: f.camada !== 'chao' })).sort((a, b) => a.x - b.x || a.y - b.y),
    pecas: estado.pecas.filter((p) => sabe[celulaEm(M, p.x, p.y)] === TUDO).map((p) => ({ peca: p.peca, x: p.x, y: p.y, giro: p.giro })).sort((a, b) => a.x - b.x || a.y - b.y),
  }
  return { pacote, ve, memoria: { celulas: sabe, pontes: memoria.pontes } }
}

/** O que ela lê perto da beira: o tamanho da queda, ou só que o fundo não aparece. */
function avisoDaQueda(M, dela, ve) {
  const q = quedaPerto(M, dela)
  if (!q) return null
  return ve[celulaEm(M, q.x, q.y)] === TUDO ? { altura: q.altura, metros: q.metros } : { semFundo: true }
}

/** Os trechos seguidos de uma faixa que ela já viu: `[{ tipo, a, b, za, zb, largura, comeca, acaba }]`. */
function vistos(p, visto, altura) {
  const l = comprimento(p.b[0] - p.a[0], p.b[1] - p.a[1])
  const n = Math.max(1, Math.round(l))
  const o = []
  let de = -1
  for (let k = 0; k <= n; k += 1) {
    const t = Math.min(1, (k + 0.5) / n)
    const sim = k < n && visto(mistura(p.a[0], p.b[0], t), mistura(p.a[1], p.b[1], t))
    if (sim && de < 0) de = k
    if (sim || de < 0) continue
    const [t0, t1] = [de / n, k / n]
    const em = (u) => [curto(mistura(p.a[0], p.b[0], u)), curto(mistura(p.a[1], p.b[1], u))]
    o.push({ tipo: p.tipo, a: em(t0), b: em(t1), za: curto(altura(t0)), zb: curto(altura(t1)), largura: p.largura, comeca: de === 0, acaba: k === n })
    de = -1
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
