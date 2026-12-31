/** O QUE ESTÁ EMBAIXO DO MOUSE, e as alças de cada coisa. Só conta: quem desenha é `sobre.js`. */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, entre } from '../../../cidades/fonte/contas.js'
import { tracoDaForma } from '../../../cidades/fonte/agua.js'
import { cantosDaCasa, contornoDoBairro, linhaDaRua, linhaDoMuro } from '../cidade.js'
import { caixaDoBairro } from '../bairro.js'
import { FRENTES } from '../catalogo.js'
import { distanciaAoContorno } from '../indice.js'

const FECHADAS = { areas: () => true, aguas: (r) => !r.raio, muros: (r) => r.fechada, zonas: () => true }
export const ehFechada = (tabela, r) => Boolean(FECHADAS[tabela] && FECHADAS[tabela](r))
const temPontos = (tabela, r) => ['ruas', 'aguas', 'obras', 'muros', 'areas'].includes(tabela) || Boolean(tabela === 'zonas' && r.p)
/** O traço que se vê: a rua passa curva pelos pontos dela. */
export const tracoDe = (tabela, r) => (tabela === 'aguas' ? tracoDaForma(r) : tabela === 'muros' ? linhaDoMuro(r) : tabela === 'areas' ? [...r.p, r.p[0]] : tabela === 'zonas' ? contornoDoBairro(r) : linhaDaRua(r))

/** Quanto as alças ficam longe do que elas mexem, em pixels. */
const [ACIMA, ENTRE_ELAS, NA_FRENTE] = [34, 19, 26]
/** Casa menor que isto na tela, em pixels, não mostra as alças dos lados: elas se cobririam. */
const CABEM_OS_LADOS = 44
/** Entre dois pontos mais juntos que isto, em quadrados, o ponto a mais só atrapalha. */
const CABE_UM_PONTO = 9

/** `folga`: quantos quadrados o clique perdoa. Devolve `{ tabela, id }` ou `null`. */
export function alvoEm(c, x, y, folga, { soCasas = false } = {}) {
  const ponto = [x - folga, y - folga, x + folga, y + folga]
  const solta = c.plantas.perto(ponto).filter((p) => comprimento(p.x - x, p.y - y) < Math.max(p.r, folga)).sort((a, b) => (b.grupo === 'solta') - (a.grupo === 'solta') || comprimento(a.x - x, a.y - y) - comprimento(b.x - x, b.y - y))[0]
  if (solta && solta.grupo === 'solta' && !soCasas) return { tabela: 'plantas', id: solta.id }
  for (const { casa } of c.casas.perto(ponto)) if (dentroDoContorno(cantosDaCasa(casa), x, y)) return { tabela: 'casas', id: casa.id }
  if (soCasas) return null
  if (solta) return { tabela: 'plantas', id: solta.id }
  for (const tabela of ['obras', 'muros', 'ruas']) {
    let melhor = null
    for (const s of c[tabela].perto(ponto)) {
      const d = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
      if (d < folga && (!melhor || d < melhor.d)) melhor = { d, id: s.id }
    }
    if (melhor) return { tabela, id: melhor.id }
  }
  for (const a of c.areas.perto(ponto)) if (distanciaAoContorno(a.p, x, y) < 0) return { tabela: 'areas', id: a.id }
  for (const l of c.lotesDaCaixa(ponto)) if (l.zona > 0 && dentroDoContorno(l.P, x, y)) return { tabela: 'zonas', id: l.zona }
  const agua = aguaEmbaixo(c, x, y)
  if (agua && agua.faz !== 'terra') return { tabela: 'aguas', id: agua.id }
  const dono = c.donoDoChao(x, y)
  return dono ? { tabela: 'zonas', id: dono.id } : agua && { tabela: 'aguas', id: agua.id }
}
/** A forma de água ou de terra que está por cima neste ponto. */
function aguaEmbaixo(c, x, y) {
  return [...c.mesa.t.aguas.values()].sort((p, q) => q.ordem - p.ordem).find((a) => {
    const traco = tracoDaForma(a)
    return a.raio ? naLinha(traco, x, y) < a.raio : dentroDoContorno(traco, x, y)
  }) || null
}
function naLinha(linha, x, y) {
  let d = Infinity
  for (let i = 1; i < linha.length; i += 1) d = Math.min(d, distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], linha[i][0], linha[i][1]))
  return d
}

/** Tudo o que cai na caixa que ele arrastou: casa e planta pelo meio; rua, muro e bairro, só quando entram inteiros. */
export function tudoNaCaixa(c, caixa) {
  const o = []
  const dentro = (x, y) => x > caixa[0] && y > caixa[1] && x < caixa[2] && y < caixa[3]
  // O bairro que entrou inteiro leva o que nasceu nele: a casa de lá não precisa ser escolhida uma a uma.
  const bairros = new Set([...c.bairros.values()].filter((b) => dentro(b.caixa[0], b.caixa[1]) && dentro(b.caixa[2], b.caixa[3])).map((b) => b.zona.id))
  for (const id of bairros) o.push({ tabela: 'zonas', id })
  for (const { casa } of c.casas.perto(caixa)) if (dentro(casa.x, casa.y) && (casa.mao || !bairros.has(casa.zona))) o.push({ tabela: 'casas', id: casa.id })
  for (const p of c.plantas.perto(caixa)) if (dentro(p.x, p.y)) o.push({ tabela: 'plantas', id: p.id })
  for (const tabela of ['ruas', 'muros', 'obras', 'areas', 'aguas']) for (const r of c.mesa.t[tabela].values()) if (!bairros.has(r.da) && r.p.every(([x, y]) => dentro(x, y))) o.push({ tabela, id: r.id })
  return o
}

/** Os pontos que marcam até onde uma coisa vai. */
export function pontosDe(c, { tabela, id }) {
  const r = c.pega(tabela, id)
  if (!r) return []
  if (tabela === 'casas') return cantosDaCasa(r)
  if (tabela === 'zonas') {
    const caixa = caixaDoBairro(c, id)
    return caixa ? [[caixa[0], caixa[1]], [caixa[2], caixa[3]]] : []
  }
  return r.p || [[r.x - r.r, r.y - r.r], [r.x + r.r, r.y + r.r]]
}
/** A caixa de uma seleção, em quadrados. */
export function caixaDaSelecao(c, sel) {
  const pontos = sel.flatMap((s) => pontosDe(c, s))
  return pontos.length ? caixaDosPontos(pontos) : null
}

// ---------------------------------------------------------------- as alças

/**
 * As alças do que está escolhido: `tipo` é `ponto` (um ponto dele), `novo` (onde entra mais um), `lado` (da casa), `tam`
 * (da planta), `girar` ou `mover`. `px`: quantos quadrados tem um pixel; `livre`: o pedaço de mapa à vista.
 */
export function alcasDe(c, sel, px, livre) {
  if (!sel.length) return []
  if (sel.length > 1) return acimaDaCaixa(caixaDaSelecao(c, sel), px, livre, false)
  const [{ tabela, id }] = sel
  const r = c.pega(tabela, id)
  if (!r) return []
  if (temPontos(tabela, r)) return [...osPontos(c, tabela, r), ...acimaDaCaixa(caixaDaSelecao(c, sel), px, livre, true)]
  if (tabela === 'zonas' || r.trancada) return []
  const frente = (r.d ? r.d / 2 : r.r) + px * NA_FRENTE
  const girar = { tipo: 'girar', x: r.x - Math.sin(r.giro) * frente, y: r.y + Math.cos(r.giro) * frente, meio: [r.x, r.y], presa: true }
  if (tabela === 'casas') return [girar, ...(Math.min(r.w, r.d) / px > CABEM_OS_LADOS ? osLados(r) : [])]
  return r.grupo === 'solta' ? [girar] : [girar, { tipo: 'tam', x: r.x + (r.r + px * 6) * Math.SQRT1_2, y: r.y - (r.r + px * 6) * Math.SQRT1_2 }]
}

/** Mover e girar ficam em cima da caixa e nunca saem da tela, mesmo num bairro maior que ela. */
function acimaDaCaixa(caixa, px, livre, mover) {
  if (!caixa || caixa[2] < livre[0] || caixa[0] > livre[2] || caixa[3] < livre[1] || caixa[1] > livre[3]) return []
  const meio = [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2]
  const lado = mover ? ENTRE_ELAS * px : 0
  const x = entre((Math.max(caixa[0], livre[0]) + Math.min(caixa[2], livre[2])) / 2, livre[0] + 40 * px, livre[2] - 40 * px)
  const y = Math.max(caixa[1] - ACIMA * px, livre[1] + 22 * px)
  return [...(mover ? [{ tipo: 'mover', x: x - lado, y }] : []), { tipo: 'girar', x: x + lado, y, meio }]
}

function osPontos(c, tabela, r) {
  const anel = tabela === 'ruas' && r.p.length > 3 && String(r.p[0]) === String(r.p[r.p.length - 1])
  const p = anel ? r.p.slice(0, -1) : r.p
  const [L, A] = [c.mesa.largura, c.mesa.altura]
  const fechada = anel || ehFechada(tabela, r)
  const o = []
  const n = p.length
  for (let k = 0; k < (fechada ? n : n - 1); k += 1) {
    const [a, b] = [p[k], p[(k + 1) % n]]
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (comprimento(b[0] - a[0], b[1] - a[1]) > CABE_UM_PONTO && x > 0 && y > 0 && x < L && y < A) o.push({ tipo: 'novo', x, y, k: k + 1 })
  }
  p.forEach(([x, y], k) => { if (x > -2 && y > -2 && x < L + 2 && y < A + 2) o.push({ tipo: 'ponto', x, y, k, ponta: !fechada && (k === 0 || k === n - 1) }) })
  return o
}

/** Para que lado da casa cada alça puxa: `[ao longo da frente, para a frente]`. */
const SENTIDO = { esquerda: [-1, 0], direita: [1, 0], fundo: [0, -1], frente: [0, 1] }
const doLado = (casa, u, v) => { const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]; return [casa.x + u * co - v * si, casa.y + u * si + v * co] }
function osLados(casa) {
  return Object.entries(SENTIDO).map(([lado, [u, v]]) => {
    const [x, y] = doLado(casa, (u * casa.w) / 2, (v * casa.d) / 2)
    return { tipo: 'lado', lado, x, y }
  })
}
/** A casa com um lado puxado até ali: ela salta entre as medidas que têm planta por dentro, e o lado oposto não sai do lugar. */
export function casaPeloLado(casa, lado, [x, y]) {
  const [u, v] = SENTIDO[lado]
  const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]
  const [dx, dy] = [x - casa.x, y - casa.y]
  const quer = u ? u * (dx * co + dy * si) + casa.w / 2 : v * (dy * co - dx * si) + casa.d / 2
  const custo = ([w, d]) => Math.abs((u ? w : d) - quer) + Math.abs(u ? d - casa.d : w - casa.w) * 1.2
  const [w, d] = FRENTES.reduce((m, f) => (custo(f) < custo(m) ? f : m))
  // Sem planta daquela medida exata, o fundo muda junto: a frente continua na rua.
  const [cx, cy] = doLado(casa, (u * (w - casa.w)) / 2, ((v || -1) * (d - casa.d)) / 2)
  return { w, d, x: cx, y: cy }
}
