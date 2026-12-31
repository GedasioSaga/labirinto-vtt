/**
 * AS RUAS DE DENTRO DE UM BAIRRO. Elas nascem só onde o chão ficou longe demais de uma rua: por isso a que ele puxou vale
 * como qualquer outra, e esticar um canto do bairro só abre rua no pedaço novo. Uma malha de um quadrado diz o que é chão,
 * rua, água ou casa que ele mexeu, e serve para qualquer forma.
 */
import { aguaEm } from '../../cidades/fonte/agua.js'
import { caixaDosPontos, comprimento, curto, distanciaAoTrecho, distanciaDoRetangulo, enxugar, medirLinha, sorte } from '../../cidades/fonte/contas.js'
import { cantosDaCasa, contornoDoBairro, linhaDaRua, linhaDoMuro } from './cidade.js'
import { alargar, distanciaAoContorno } from './indice.js'
import { ZONAS } from './catalogo.js'

const [FORA, LIVRE, RUA, OBSTACULO, OUTRA] = [0, 1, 2, 3, 4]
/** Quanto a malha vê em volta do bairro: é ali que está a rua do vizinho em que a nova encosta. */
const MARGEM = 16
const LONGE = 60
/** Em volta da rua nova a distância se refaz até aqui, em limites do bairro: mais longe nenhum chão muda de nota. */
const REFAZ_ATE = 1.5
/** Rua menor que isto não leva a lugar nenhum. */
const MENOR_RUA = 9
/** A trava de uma conta que nunca acabaria. */
const TETO_DE_RUAS = 420
/** O quanto a rua de um bairro torto sai da reta. */
const TORTO = 0.45
/** Quanto a rua nova se afasta de muro e de casa que ele mexeu. */
const FOLGA = 0.9
const QUASE_REDONDO = 0.16
/** Menos chão que isto, em quadrados, não é bairro. */
const POUCO_CHAO = 40

/** O chão de cada rua nova, por estilo: a principal e as de dentro. */
const CHAO = { medieval: ['paralelepipedo', 'cascalho'], costeiro: ['lajotas', 'lajotas'], imperio: ['lajotas', 'paralelepipedo'], moderno: ['asfalto', 'asfalto'] }
export function chaoDaRua(zona, grande) {
  const [principal, deDentro] = CHAO[zona.estilo] || CHAO.medieval
  const moderna = zona.estilo === 'moderno' ? 1.2 : 0
  if (zona.tipo === 'simples' && !grande && zona.estilo === 'medieval') return { largura: 2.2, chao: 'terra-batida', grande: false }
  const larga = zona.tipo === 'comercio' ? 4 : 3.2
  return grande ? { largura: larga + moderna, chao: principal, grande: true } : { largura: 2.6 + moderna, chao: deDentro, grande: false }
}

/** Até onde o quarteirão cresce antes de ganhar uma rua: casa grande e solta pede quarteirão maior. */
export const limiteDoBairro = ({ tipo, tamanho = 0.5, aperto = 0.5, quintal = 0.5 }) => ZONAS[tipo].limite * (0.86 + (1 - aperto) * 0.28) * (0.88 + tamanho * 0.24) * (0.9 + quintal * 0.2)

// ---------------------------------------------------------------- a malha

function novaMalha([x0, y0, x1, y1]) {
  const M = { x0: Math.floor(x0), y0: Math.floor(y0) }
  M.L = Math.ceil(x1) - M.x0 + 1
  M.A = Math.ceil(y1) - M.y0 + 1
  M.m = new Uint8Array(M.L * M.A)
  return M
}
function pintarContorno(M, p, valor) {
  const cx = caixaDosPontos(p)
  for (let j = Math.max(0, Math.floor(cx[1] - M.y0)); j <= Math.min(M.A - 1, Math.ceil(cx[3] - M.y0)); j += 1) {
    const y = M.y0 + j + 0.5
    const xs = []
    for (let i = 0, k = p.length - 1; i < p.length; k = i, i += 1) if (p[i][1] > y !== p[k][1] > y) xs.push(p[k][0] + ((y - p[k][1]) * (p[i][0] - p[k][0])) / (p[i][1] - p[k][1]))
    xs.sort((a, b) => a - b)
    for (let t = 0; t + 1 < xs.length; t += 2) M.m.fill(valor, j * M.L + Math.max(0, Math.ceil(xs[t] - M.x0 - 0.5)), j * M.L + Math.max(0, Math.min(M.L, Math.floor(xs[t + 1] - M.x0 - 0.5) + 1)))
  }
}
function pintarTraco(M, linha, raio, f) {
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const cx = caixaDosPontos([a, b], raio)
    for (let j = Math.max(0, Math.floor(cx[1] - M.y0)); j <= Math.min(M.A - 1, Math.ceil(cx[3] - M.y0)); j += 1) for (let i = Math.max(0, Math.floor(cx[0] - M.x0)); i <= Math.min(M.L - 1, Math.ceil(cx[2] - M.x0)); i += 1) {
      const d = distanciaAoTrecho(M.x0 + i + 0.5, M.y0 + j + 0.5, a[0], a[1], b[0], b[1])
      if (d <= raio) f(j * M.L + i, d)
    }
  }
}
const casaDaMalha = (M, x, y) => {
  const [i, j] = [Math.floor(x - M.x0), Math.floor(y - M.y0)]
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}
const noChao = (M, x, y) => {
  const q = casaDaMalha(M, x, y)
  return q < 0 ? FORA : M.m[q]
}
const lugarDe = (M, q) => [M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5]
const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** O chão do bairro. `d`: distância até a rua mais perto; `beira`: até o que não é chão dele. */
function malhaDoBairro(c, zona) {
  const contorno = contornoDoBairro(zona)
  const caixa = alargar(caixaDosPontos(contorno), MARGEM)
  const M = novaMalha(caixa)
  pintarContorno(M, contorno, LIVRE)
  for (const outra of c.bairrosComForma()) if (outra.zona.id !== zona.id && tocam(outra.caixa, caixa) && outra.zona.ordem > zona.ordem) pintarContorno(M, outra.contorno, OUTRA)
  for (const a of c.areas.perto(caixa)) pintarContorno(M, a.p, OBSTACULO)
  const campo = c.campo()
  for (let q = 0; q < M.m.length; q += 1) if (M.m[q] && aguaEm(campo, ...lugarDe(M, q)) > -1.6) M.m[q] = OBSTACULO
  for (const id of new Set(c.muros.perto(caixa).map((s) => s.id))) { const m = c.pega('muros', id); pintarTraco(M, linhaDoMuro(m), m.largura / 2 + 1.2, (q) => { M.m[q] = OBSTACULO }) }
  for (const { casa } of c.casas.perto(caixa)) if (casa.mao || casa.trancada) pintarContorno(M, cantosDaCasa({ ...casa, w: casa.w + 3, d: casa.d + 3 }), OBSTACULO)
  for (const id of new Set(c.ruas.perto(caixa).map((s) => s.id))) riscar(M, c.pega('ruas', id))
  M.d = espalhar(M, (v) => v === RUA)
  M.beira = espalhar(M, (v) => v !== LIVRE && v !== RUA)
  return M
}

/** `ate`: até onde refazer a distância, com a malha já medida. */
function riscar(M, rua, ate = 0) {
  const linha = enxugar(linhaDaRua(rua), 0.25)
  const r = rua.largura / 2
  if (ate) pintarTraco(M, linha, ate + r, (q, d) => { if (d - r < M.d[q]) M.d[q] = Math.max(0, d - r) })
  pintarTraco(M, linha, r + 0.2, (q) => { M.m[q] = RUA })
}

function espalhar({ L, A, m }, serve) {
  const d = new Float32Array(L * A)
  for (let q = 0; q < d.length; q += 1) d[q] = serve(m[q]) ? 0 : LONGE
  const passa = (q, v, custo) => { if (d[v] + custo < d[q]) d[q] = d[v] + custo }
  for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
  for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
  return d
}

// ---------------------------------------------------------------- abrir as ruas

/** Nada do que ele fez fica embaixo da rua nova, e ela não entra na água. */
function linhaLivre(c, linha, meia) {
  const campo = c.campo()
  if (linha.some(([x, y]) => aguaEm(campo, x, y) > -1)) return false
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const caixa = caixaDosPontos([a, b], meia + 1)
    const longe = ([x, y]) => (s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) > s.r + meia + FOLGA
    if (!c.muros.perto(caixa).every(longe(b)) || !c.obras.perto(caixa).every(longe(b))) return false
    if (c.casas.perto(caixa).some((o) => (o.casa.mao || o.casa.trancada) && distanciaDoRetangulo(cantosDaCasa(o.casa), a, b) < meia + FOLGA)) return false
    if (c.areas.perto(caixa).some((o) => distanciaAoContorno(o.p, ...b) < meia)) return false
  }
  return true
}

/**
 * Abre as ruas que faltam. `por(pontos, jeito)` põe a rua na mesa e devolve o registro. Devolve se acabou: passada a hora
 * `ate`, quem chamou continua no próximo quadro da tela, do ponto em que a malha ficou.
 */
export function arruar(c, zona, por, ate = Infinity) {
  if (zona.tracado === 'nenhum' || ZONAS[zona.tipo].vazia) return true
  const M = malhaDoBairro(c, zona)
  let chao = 0
  let jaTemRua = false
  for (let q = 0; q < M.m.length; q += 1) {
    if (M.m[q] === LIVRE) chao += 1
    else if (M.m[q] === RUA && M.beira[q] > 1) jaTemRua = true
  }
  if (chao < POUCO_CHAO) return true
  const limite = limiteDoBairro(zona)
  let k = 0
  const sorteio = () => { k += 1; return sorte(zona.semente, 83, k) }
  let abriu = 0
  const abrir = (p, grande, reta = false) => {
    const pontos = p.map((v) => v.map(curto))
    const jeito = { ...chaoDaRua(zona, Boolean(grande)), reta }
    if (medirLinha(pontos).total < MENOR_RUA * 0.7 || !linhaLivre(c, linhaDaRua({ p: pontos, reta }), jeito.largura / 2)) return false
    const rua = por(pontos, jeito)
    if (!rua) return false
    riscar(M, rua, limite * REFAZ_ATE)
    abriu += 1
    return true
  }
  if (!jaTemRua && zona.tracado === 'grade') emGrade(M, contornoDoBairro(zona), limite, abrir)
  if (!jaTemRua && zona.tracado === 'anel') emAnel(M, contornoDoBairro(zona), limite, abrir)
  const desiste = []
  for (let volta = 0; volta < TETO_DE_RUAS; volta += 1) {
    // Sem fôlego, para, mas só depois de abrir uma: num PC lento a conta de entrada já gasta o quadro, e o bairro nunca encheria.
    if (abriu && performance.now() > ate) return false
    const G = piorLugar(M, limite, desiste)
    if (!G) break
    const p = melhorRua(M, G, zona, limite, sorteio, !jaTemRua && !abriu)
    if (!p || !abrir(p.linha, p.grande, zona.tracado === 'grade')) desiste.push(G.q)
  }
  return true
}

/** O chão que mais precisa de rua: longe da que existe, e com fundo para uma casa entre a rua nova e a beira. */
function piorLugar(M, limite, desiste) {
  let melhor = null
  const perto = limite * 0.7
  // De dois em dois quadrados: nenhum limite é tão pequeno que caiba entre um e outro.
  for (let j = 1; j < M.A; j += 2) for (let q = j * M.L + 1; q < (j + 1) * M.L; q += 2) {
    if (M.m[q] !== LIVRE || M.d[q] <= limite) continue
    const nota = Math.min(M.d[q], limite * 1.45) + Math.min(M.beira[q], limite * 0.8) * 1.15
    if (melhor && nota <= melhor.nota) continue
    if (desiste.some((v) => Math.abs((v % M.L) - (q % M.L)) < perto && Math.abs(Math.floor(v / M.L) - Math.floor(q / M.L)) < perto)) continue
    melhor = { q, nota }
  }
  if (!melhor) return null
  const [x, y] = lugarDe(M, melhor.q)
  return { ...melhor, x, y }
}

/** Anda do ponto até bater: `{ ate, bateu }`. Fora do bairro ainda anda um pouco, para achar a rua do vizinho. */
function andar(M, x, y, dx, dy) {
  let ultimo = 0
  for (let s = 0.8; s < 220; s += 0.8) {
    const v = noChao(M, x + dx * s, y + dy * s)
    if (v === LIVRE) { ultimo = s; continue }
    if (v === RUA) return { ate: s + 0.6, bateu: RUA }
    if (v !== FORA) return { ate: Math.max(0, ultimo - 1.2), bateu: v }
    for (let f = s; f < s + 13; f += 0.8) {
      const w = noChao(M, x + dx * f, y + dy * f)
      if (w === RUA) return { ate: f + 0.6, bateu: RUA }
      if (w === OBSTACULO || w === OUTRA) break
    }
    return { ate: Math.max(0, ultimo - 0.4), bateu: FORA }
  }
  return { ate: ultimo, bateu: FORA }
}

function melhorRua(M, G, zona, limite, sorteio, semRua) {
  const emGrade = zona.tracado === 'grade'
  const torto = emGrade ? 0 : TORTO
  const base = semRua || emGrade ? eixo(contornoDoBairro(zona)) : rumoDaRua(M, G) + (sorteio() - 0.5) * torto * 0.5
  let melhor = null
  // Na grade só servem os dois rumos dela; torta, qualquer um de doze.
  for (let k = 0; k < 12; k += emGrade ? 6 : 1) {
    const a = base + (k / 12) * Math.PI
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const [vai, volta] = [andar(M, G.x, G.y, dx, dy), andar(M, G.x, G.y, -dx, -dy)]
    const total = vai.ate + volta.ate
    if (total < MENOR_RUA) continue
    const liga = (vai.bateu === RUA) + (volta.bateu === RUA)
    let nota = semRua ? total / 30 + (k === 0 ? 0.8 : 0) : [-3, 4, 5][liga]
    if (!semRua) {
      let soma = 0
      for (let s = -volta.ate + 2; s < vai.ate - 2; s += 2) soma += Math.min(limite, M.d[Math.max(0, casaDaMalha(M, G.x + dx * s, G.y + dy * s))])
      nota += (soma / Math.max(1, (total - 4) / 2) / limite) * 5
      // Bater quase reto na outra rua; de lado, sobra uma cunha onde casa nenhuma cabe.
      for (const [v, s] of [[vai, 1], [volta, -1]]) if (v.bateu === RUA) nota += Math.min(1, M.d[Math.max(0, casaDaMalha(M, G.x + dx * s * (v.ate - 5), G.y + dy * s * (v.ate - 5)))] / 4) * 1.6
      nota -= Math.max(0, total - 90) / 25 + (total < 16 ? 1.5 : 0) + (Math.min(k, 12 - k) % 6 ? 0.55 : 0)
    }
    nota += sorteio() * 0.4
    if (!melhor || nota > melhor.nota) melhor = { nota, dx, dy, vai, volta, total }
  }
  if (!melhor || melhor.nota < -2) return null
  const { dx, dy, vai, volta, total } = melhor
  const [A, B] = [[G.x - dx * volta.ate, G.y - dy * volta.ate], [G.x + dx * vai.ate, G.y + dy * vai.ate]]
  return { linha: torto ? entortar(M, A, B, torto, sorteio) : [A, B], grande: semRua || total > 62 }
}

/** Para onde vai a rua mais perto daqui: a nova nasce paralela ou de través com ela. */
function rumoDaRua(M, G) {
  const e = 1.5
  const em = (x, y) => { const q = casaDaMalha(M, x, y); return q < 0 ? 0 : M.d[q] }
  return Math.atan2(em(G.x, G.y + e) - em(G.x, G.y - e), em(G.x + e, G.y) - em(G.x - e, G.y))
}

function entortar(M, A, B, torto, sorteio) {
  const l = comprimento(B[0] - A[0], B[1] - A[1])
  const [nx, ny] = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l]
  const n = l > 46 ? 2 : 1
  for (let forca = torto * Math.min(7, l * 0.15); forca > 0.3; forca *= 0.5) {
    const sinal = sorteio() < 0.5 ? -1 : 1
    const meio = Array.from({ length: n }, (_, k) => {
      const [t, f] = [(k + 1) / (n + 1), forca * (k ? -0.8 : 1) * sinal * (0.6 + sorteio() * 0.4)]
      return [A[0] + (B[0] - A[0]) * t + nx * f, A[1] + (B[1] - A[1]) * t + ny * f]
    })
    const p = [A, ...meio, B]
    if (linhaDaRua({ p }).slice(2, -2).every(([x, y]) => noChao(M, x, y) === LIVRE)) return p
  }
  return [A, B]
}

/** Uma linha qualquer, cortada no que é chão do bairro. */
function pedacosNoChao(M, linha, menor) {
  const o = []
  let atual = []
  const fechar = () => {
    if (atual.length > 1 && medirLinha(atual).total >= menor) o.push(atual)
    atual = []
  }
  for (const p of linha) {
    const v = noChao(M, p[0], p[1])
    if (v === LIVRE || v === RUA) atual.push(p)
    else fechar()
  }
  fechar()
  return o
}

function emGrade(M, contorno, limite, abrir) {
  const a = eixo(contorno)
  const [co, si] = [Math.cos(a), Math.sin(a)]
  const [cx, cy] = [M.x0 + M.L / 2, M.y0 + M.A / 2]
  const R = comprimento(M.L, M.A) / 2
  for (const [passo, u, v] of [[limite * 1.72, [co, si], [-si, co]], [limite * 3.4, [-si, co], [co, si]]]) {
    for (let k = -Math.ceil(R / passo); k <= Math.ceil(R / passo); k += 1) {
      const s = (k + 0.5) * passo
      const linha = Array.from({ length: Math.ceil(R * 2) }, (_, i) => [cx + v[0] * s + u[0] * (i - R), cy + v[1] * s + u[1] * (i - R)])
      for (const p of pedacosNoChao(M, linha, limite * 1.1)) abrir([p[0], p[p.length - 1]], Math.abs(k + 0.5) < 1, true)
    }
  }
}

function emAnel(M, contorno, limite, abrir) {
  let meio = -1
  for (let q = 0; q < M.m.length; q += 1) if (M.m[q] === LIVRE && (meio < 0 || M.beira[q] > M.beira[meio])) meio = q
  if (meio < 0) return
  const [x, y] = lugarDe(M, meio)
  const [passo, maior, primeiro] = [limite * 1.85, comprimento(M.L, M.A), Math.max(8, limite * 0.8)]
  for (let r = primeiro, k = 0; r < maior; r += passo, k += 1) {
    const n = Math.max(12, Math.round(r / 1.6))
    const volta = Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r])
    const dentro = volta.map((p) => [LIVRE, RUA].includes(noChao(M, p[0], p[1])))
    if (!dentro.some(Boolean)) {
      if (r > M.beira[meio] * 2.5) break
      continue
    }
    if (dentro.every(Boolean)) {
      const p = enxugar(volta, 0.35)
      p[p.length - 1] = p[0]
      abrir(p, k === 0)
      continue
    }
    const comeca = dentro.findIndex((v) => !v)
    for (const p of pedacosNoChao(M, [...volta.slice(comeca, -1), ...volta.slice(0, comeca + 1)], limite * 1.1)) abrir(enxugar(p, 0.35), false)
  }
  const raios = 5
  for (let k = 0; k < raios; k += 1) {
    const a = eixo(contorno) + (k / raios) * Math.PI * 2 + 0.3
    const [p] = pedacosNoChao(M, Array.from({ length: Math.ceil(maior) }, (_, i) => [x + Math.cos(a) * (primeiro + i), y + Math.sin(a) * (primeiro + i)]), limite)
    if (p && comprimento(p[0][0] - x, p[0][1] - y) < primeiro + 2) abrir([p[0], p[p.length - 1]], k % 2 === 0, true)
  }
}

export function meioDoContorno(p) {
  let [x, y, s] = [0, 0, 0]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]
    x += (p[j][0] + p[i][0]) * f
    y += (p[j][1] + p[i][1]) * f
    s += f
  }
  return Math.abs(s) < 1e-6 ? [...p[0]] : [x / (3 * s), y / (3 * s)]
}
/** Para onde o contorno é comprido, em radianos. */
function eixo(p) {
  const [cx, cy] = meioDoContorno(p)
  let [dif, xy, tudo] = [0, 0, 0]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const l = comprimento(p[i][0] - p[j][0], p[i][1] - p[j][1])
    const [dx, dy] = [(p[i][0] + p[j][0]) / 2 - cx, (p[i][1] + p[j][1]) / 2 - cy]
    dif += (dx * dx - dy * dy) * l
    xy += dx * dy * l
    tudo += (dx * dx + dy * dy) * l
  }
  // Quase redondo não aponta para lado nenhum: a grade fica reta com o mapa.
  return comprimento(dif, 2 * xy) < tudo * QUASE_REDONDO ? 0 : 0.5 * Math.atan2(2 * xy, dif)
}
