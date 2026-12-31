/**
 * AS RUAS DE UM BAIRRO: nascem só onde o quarteirão ficou grande demais. Por isso a rua que ele puxou vale como qualquer
 * outra, e puxar um canto do bairro só abre rua no pedaço novo. Sem vetor de quarteirão: uma malha de 1 quadrado diz onde é
 * chão, rua, água e muro, e serve para qualquer forma.
 */
import { aguaEm } from '../../cidades/fonte/agua.js'
import { caixaDosPontos, comprimento, distanciaAoTrecho, enxugar, sorte } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { alargar, cantosDe, casaDaMalha, eixoDoPoligono, novaMalha1, pintarPoligono, pintarTraco, tocam } from './geometria.js'
import { USOS, areaDoPonto, caixaDaArea, contornoDaArea, pedacosDe } from './modelo.js'
import { caixaDaLinha, ehNaAgua } from './obra.js'

export const [FORA, LIVRE, RUA, OBSTACULO, OUTRA] = [0, 1, 2, 3, 4]
const MARGEM = 16
const LONGE = 60
/** Quanto em volta da rua nova a distância se refaz: mais longe que isto nenhum quarteirão muda de nota. */
const REFAZ_ATE = 1.5
/** Rua menor que isto não leva a lugar nenhum. */
const MENOR_RUA = 9
/** Bairro já cheio destas ruas novas de uma vez não cresce mais: é a trava de uma conta que nunca acabaria. */
const TETO_DE_RUAS = 420

/** O chão de cada rua nova, por estilo: a principal e as de dentro. */
const CHAO = {
  medieval: { grande: 'paralelepipedo', media: 'cascalho', roca: 'terra-batida' },
  costeiro: { grande: 'lajotas', media: 'lajotas', roca: 'terra-batida' },
  imperio: { grande: 'lajotas', media: 'paralelepipedo', roca: 'terra-batida' },
  moderno: { grande: 'asfalto', media: 'asfalto', roca: 'cascalho' },
}
const DE_TERRA = new Set(['simples', 'plantacao'])
export function ruaDaArea(area, grande) {
  const chaos = CHAO[area.estilo]
  const larga = USOS[area.uso].largaRua || 3.2
  const moderna = area.estilo === 'moderno' ? 1.2 : 0
  if (area.uso === 'plantacao') return { largura: 2.2, chao: chaos.roca }
  if (area.uso === 'simples' && !grande && area.estilo === 'medieval') return { largura: 2.4, chao: chaos.roca }
  return grande ? { largura: larga + moderna, chao: chaos.grande } : { largura: (DE_TERRA.has(area.uso) ? 2.5 : 2.7) + moderna, chao: chaos.media }
}

export const limiteDaArea = (area) => USOS[area.uso].limite * (0.86 + area.folga * 0.28) * (0.88 + area.tamanho * 0.24)

/** O chão de um bairro, casa por casa. `d`: distância até a rua mais perto; `beira`: até o que não é chão dele. */
export function malhaDaArea(obra, area) {
  const { estado, campo } = obra
  const caixa = alargar(caixaDaArea(area), MARGEM)
  const M = novaMalha1(caixa, FORA)
  for (const outra of estado.areas) {
    if (outra.id === area.id || outra.pai === area.id || outra.banda) continue
    if (tocam(caixaDaArea(outra), caixa)) pintarPoligono(M, contornoDaArea(outra), (q) => { M.m[q] = OUTRA })
  }
  pintarPoligono(M, contornoDaArea(area), (q) => {
    if (M.m[q] === OUTRA && !area.pai) {
      const dela = areaDoPonto(estado, M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5)
      if (dela && dela.id !== area.id && dela.pai !== area.id) return
    }
    M.m[q] = LIVRE
  })
  for (const p of pedacosDe(estado, area.id)) if (USOS[p.uso].semCasa || p.uso === 'templo' || p.uso === 'plantacao') pintarPoligono(M, contornoDaArea(p), (q) => { M.m[q] = OBSTACULO })
  if (campo) for (let q = 0; q < M.m.length; q += 1) if (aguaEm(campo, M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5) > -1.6) M.m[q] = OBSTACULO
  for (const m of estado.muros) pintarTraco(M, m.fechada ? [...m.p, m.p[0]] : m.p, m.largura / 2 + 1.2, (q) => { M.m[q] = OBSTACULO })
  for (const c of [...estado.casas, ...obra.novas.casas]) if ((c.mao || c.tranca || c.especial) && obra.viva(c) && tocam(caixaDosPontos(cantosDe(c)), caixa)) pintarPoligono(M, cantosDe({ ...c, w: c.w + 4, d: c.d + 4 }), (q) => { M.m[q] = OBSTACULO })
  for (const r of obra.todasAsRuas()) riscarRua(M, r)
  M.d = espalharDe(M, (v) => v === RUA)
  M.beira = espalharDe(M, (v) => v !== LIVRE && v !== RUA)
  return M
}

/** `ate`: até onde refazer a distância, com a malha já medida. */
function riscarRua(M, rua, ate = 0) {
  if (ehNaAgua(rua) || rua.dona !== undefined) return
  const linha = enxugar(linhaDaRua(rua), 0.25)
  if (!tocam(alargar(caixaDaLinha(linhaDaRua(rua)), rua.largura), [M.x0, M.y0, M.x0 + M.L, M.y0 + M.A])) return
  const r = rua.largura / 2
  if (ate) pintarTraco(M, linha, ate + r, (q, d) => { if (d - r < M.d[q]) M.d[q] = Math.max(0, d - r) })
  pintarTraco(M, linha, r + 0.2, (q) => { M.m[q] = RUA })
}

/** A distância de cada casa da malha até a mais perto que `serve`. */
function espalharDe(M, serve) {
  const { L, A, m } = M
  const d = new Float32Array(L * A)
  for (let q = 0; q < d.length; q += 1) d[q] = serve(m[q]) ? 0 : LONGE
  const passa = (q, v, c) => { if (d[v] + c < d[q]) d[q] = d[v] + c }
  for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
  for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
  return d
}

const noChao = (M, x, y) => { const q = casaDaMalha(M, x, y); return q < 0 ? FORA : M.m[q] }

/** Abre as ruas que faltam num bairro. `principal`: ele ainda não tinha nenhuma. */
export function arruar(obra, area, semente) {
  if (area.tracado === 'nenhum' || USOS[area.uso].semCasa || area.banda) return
  const M = malhaDaArea(obra, area)
  const limite = limiteDaArea(area)
  let k = 0
  const sorteio = () => { k += 1; return sorte(area.semente, semente, k) }
  const abrir = (p, grande, reta = false) => {
    const rua = { id: obra.id(), p: p.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]), ...ruaDaArea(area, grande), area: area.id, mao: false, chave: area.semente, ...(reta ? { reta: true } : null) }
    if (!obra.linhaLivre(linhaDaRua(rua), rua.largura / 2)) return false
    obra.porRua(rua)
    riscarRua(M, rua, limite * REFAZ_ATE)
    semRua = false
    return true
  }
  const nenhuma = !M.m.some((v, q) => v === RUA && M.beira[q] > 1)
  let semRua = nenhuma
  if (nenhuma && area.tracado === 'grade') emGrade(M, area, limite, abrir)
  if (nenhuma && area.tracado === 'anel') emAnel(M, area, limite, abrir)
  const desiste = new Set()
  for (let volta = 0; volta < TETO_DE_RUAS; volta += 1) {
    const G = piorLugar(M, limite, desiste)
    if (!G) break
    const p = melhorRua(M, G, area, limite, sorteio, semRua)
    if (!p || !abrir(p.linha, p.grande, area.tracado === 'grade')) desiste.add(G.q)
  }
}

/** O chão que mais precisa de rua: longe da que existe, e com fundo para uma casa entre a rua nova e a beira. */
function piorLugar(M, limite, desiste) {
  let melhor = null
  for (let q = 0; q < M.m.length; q += 1) {
    if (M.m[q] !== LIVRE || M.d[q] <= limite) continue
    const nota = Math.min(M.d[q], limite * 1.45) + Math.min(M.beira[q], limite * 0.8) * 1.15
    if (melhor && nota <= melhor.nota) continue
    if (desiste.size && [...desiste].some((v) => Math.abs((v % M.L) - (q % M.L)) < limite * 0.7 && Math.abs(Math.floor(v / M.L) - Math.floor(q / M.L)) < limite * 0.7)) continue
    melhor = { q, nota }
  }
  return melhor && { ...melhor, x: M.x0 + (melhor.q % M.L) + 0.5, y: M.y0 + Math.floor(melhor.q / M.L) + 0.5 }
}

/** Anda do ponto até bater: `{ ate, bateu }`. Fora do bairro ainda anda um pouco, para achar a rua do vizinho. */
function andar(M, x, y, dx, dy) {
  let ultimo = 0
  for (let s = 0.8; s < 220; s += 0.8) {
    const v = noChao(M, x + dx * s, y + dy * s)
    if (v === LIVRE) { ultimo = s; continue }
    if (v === RUA) return { ate: s + 0.6, bateu: RUA }
    if (v === FORA) {
      for (let f = s; f < s + 13; f += 0.8) {
        const w = noChao(M, x + dx * f, y + dy * f)
        if (w === RUA) return { ate: f + 0.6, bateu: RUA }
        if (w === OBSTACULO || w === OUTRA) break
      }
      return { ate: Math.max(0, ultimo - 0.4), bateu: FORA }
    }
    return { ate: Math.max(0, ultimo - 1.2), bateu: v }
  }
  return { ate: ultimo, bateu: FORA }
}

function melhorRua(M, G, area, limite, sorteio, semRua) {
  const base = semRua ? eixoDoPoligono(contornoDaArea(area)) : rumoDaRua(M, G) + (sorteio() - 0.5) * area.torto * 0.5
  let melhor = null
  for (let k = 0; k < 12; k += 1) {
    const a = base + (k / 12) * Math.PI
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const [vai, volta] = [andar(M, G.x, G.y, dx, dy), andar(M, G.x, G.y, -dx, -dy)]
    const total = vai.ate + volta.ate
    if (total < MENOR_RUA) continue
    const liga = (vai.bateu === RUA) + (volta.bateu === RUA)
    let nota = semRua ? total / 30 + (k === 0 ? 0.8 : 0) : liga === 2 ? 5 : liga === 1 ? 4 : -3
    if (!semRua) {
      let soma = 0
      for (let s = -volta.ate + 2; s < vai.ate - 2; s += 2) soma += Math.min(limite, M.d[Math.max(0, casaDaMalha(M, G.x + dx * s, G.y + dy * s))])
      nota += (soma / Math.max(1, (total - 4) / 2) / limite) * 5
      // Bater quase reto na outra rua; de lado, sobra uma cunha onde casa nenhuma cabe.
      for (const [v, s] of [[vai, 1], [volta, -1]]) if (v.bateu === RUA) nota += Math.min(1, M.d[Math.max(0, casaDaMalha(M, G.x + dx * s * (v.ate - 5), G.y + dy * s * (v.ate - 5)))] / 4) * 1.6
      nota -= Math.max(0, total - 90) / 25 + (total < 16 ? 1.5 : 0)
      nota -= Math.min(k, 12 - k) % 6 ? 0.55 : 0
    }
    nota += sorteio() * 0.4
    if (!melhor || nota > melhor.nota) melhor = { nota, dx, dy, vai, volta, total, liga }
  }
  if (!melhor || melhor.nota < -2) return null
  const { dx, dy, vai, volta, total } = melhor
  const [A, B] = [[G.x - dx * volta.ate, G.y - dy * volta.ate], [G.x + dx * vai.ate, G.y + dy * vai.ate]]
  return { linha: area.tracado === 'grade' ? [A, B] : entortar(M, A, B, area.torto, sorteio), grande: semRua || total > 62 }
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
    const linha = linhaDaRua({ p })
    if (linha.slice(2, -2).every(([x, y]) => noChao(M, x, y) === LIVRE)) return p
  }
  return [A, B]
}

/** Uma linha qualquer, cortada no que é chão do bairro: `[[A, B], ...]`. */
function pedacosNoChao(M, linha, menor) {
  const o = []
  let atual = []
  const fechar = () => { if (atual.length > 1 && comprimentoDe(atual) >= menor) o.push(atual); atual = [] }
  for (const p of linha) {
    const v = noChao(M, p[0], p[1])
    if (v === LIVRE || v === RUA) atual.push(p)
    else fechar()
  }
  fechar()
  return o
}
const comprimentoDe = (p) => { let s = 0; for (let i = 1; i < p.length; i += 1) s += comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s }

function emGrade(M, area, limite, abrir) {
  const a = eixoDoPoligono(contornoDaArea(area))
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

function emAnel(M, area, limite, abrir) {
  let meio = null
  for (let q = 0; q < M.m.length; q += 1) if (M.m[q] === LIVRE && (!meio || M.beira[q] > meio.b)) meio = { q, b: M.beira[q] }
  if (!meio) return
  const [x, y] = [M.x0 + (meio.q % M.L) + 0.5, M.y0 + Math.floor(meio.q / M.L) + 0.5]
  const passo = limite * 1.85
  const maior = comprimento(M.L, M.A)
  const primeiro = Math.max(8, limite * 0.8)
  for (let r = primeiro, k = 0; r < maior; r += passo, k += 1) {
    const n = Math.max(12, Math.round(r / 1.6))
    const volta = Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r])
    const dentro = volta.map((p) => noChao(M, p[0], p[1])).map((v) => v === LIVRE || v === RUA)
    if (!dentro.some(Boolean)) { if (r > meio.b * 2.5) break; continue }
    const pontos = (p) => enxugar(p, 0.35)
    if (dentro.every(Boolean)) { const p = pontos(volta); p[p.length - 1] = p[0]; abrir(p, k === 0) } else {
      const comeca = dentro.findIndex((v) => !v)
      const girada = [...volta.slice(comeca, -1), ...volta.slice(0, comeca + 1)]
      for (const p of pedacosNoChao(M, girada, limite * 1.1)) abrir(pontos(p), false)
    }
  }
  const raios = 5
  for (let k = 0; k < raios; k += 1) {
    const a = eixoDoPoligono(contornoDaArea(area)) + (k / raios) * Math.PI * 2 + 0.3
    const linha = Array.from({ length: Math.ceil(maior) }, (_, i) => [x + Math.cos(a) * (primeiro + i), y + Math.sin(a) * (primeiro + i)])
    const p = pedacosNoChao(M, linha, limite)[0]
    if (p && comprimento(p[0][0] - x, p[0][1] - y) < primeiro + 2) abrir([p[0], p[p.length - 1]], k % 2 === 0, true)
  }
}

/** As ruas do bairro que não são dele, aparadas na forma nova e fora de praça, roça e templo. As que ele puxou ficam. */
export function apararRuas(obra, area) {
  for (const rua of obra.todasAsRuas()) {
    if (rua.area !== area.id || rua.mao) continue
    const linha = linhaDaRua(rua)
    const serve = ([x, y]) => {
      const dela = obra.dono(x, y)
      return Boolean(dela) && (dela.id === area.id || dela.pai === area.id) && !(dela.id !== area.id && (USOS[dela.uso].semCasa || dela.uso === 'templo' || dela.uso === 'plantacao')) && !obra.molhado(x, y, 0.5)
    }
    const marcas = linha.map(serve)
    // A ponta que passa um pouco da beira para achar a rua do vizinho continua valendo.
    const ruins = marcas.filter((v) => !v).length
    if (!ruins || (ruins < 10 && marcas.slice(Math.floor(marcas.length * 0.3), Math.ceil(marcas.length * 0.7)).every(Boolean) && marcas.length > 24)) continue
    obra.tirar(rua)
    let atual = []
    const fechar = () => {
      if (atual.length > 1 && comprimentoDe(atual) >= MENOR_RUA) {
        const pedaco = { ...rua, id: obra.id(), p: enxugar(atual, 0.3) }
        // Com menos pontos a curva pode cair em cima de quem estava do lado: aí o pedaço segue a linha velha à risca.
        obra.porRua(obra.linhaLivre(linhaDaRua(pedaco), rua.largura / 2) ? pedaco : { ...pedaco, p: enxugar(atual, 0.08), reta: true })
      }
      atual = []
    }
    linha.forEach((p, i) => { if (marcas[i]) atual.push(p); else fechar() })
    fechar()
  }
}

/** A rua nova dele no meio do bairro tira as que nasceram sozinhas coladas nela. */
export function tirarParalelas(obra, nova) {
  const linha = linhaDaRua(nova)
  const perto = alargar(caixaDaLinha(linha), 12)
  for (const rua of obra.todasAsRuas()) {
    if (rua.mao || rua === nova || rua.dona !== undefined || ehNaAgua(rua)) continue
    const outra = linhaDaRua(rua)
    if (!tocam(caixaDaLinha(outra), perto)) continue
    let juntos = 0
    for (const p of outra) {
      let d = Infinity
      for (let i = 1; i < linha.length; i += 1) d = Math.min(d, distanciaAoTrecho(p[0], p[1], linha[i - 1][0], linha[i - 1][1], linha[i][0], linha[i][1]))
      if (d < 9) juntos += 1
    }
    if (juntos > outra.length * 0.62) obra.tirar(rua)
  }
}
