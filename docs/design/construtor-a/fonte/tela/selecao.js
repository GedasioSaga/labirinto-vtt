/** O QUE ESTÁ EMBAIXO DO MOUSE, e os pontos de puxar de cada coisa. Só conta: quem desenha é `sobre.js`. */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho } from '../../../cidades/fonte/contas.js'
import { tracoDaForma } from '../../../cidades/fonte/agua.js'
import { cantosDaCasa, linhaDaRua, linhaDoMuro } from '../cidade.js'
import { distanciaAoContorno } from '../indice.js'

const FECHADAS = { areas: () => true, aguas: (r) => !r.raio, muros: (r) => r.fechada }
export const ehFechada = (tabela, r) => Boolean(FECHADAS[tabela] && FECHADAS[tabela](r))
export const temPontos = (tabela) => ['ruas', 'aguas', 'obras', 'muros', 'areas'].includes(tabela)
/** O traço que se vê: a rua passa curva pelos pontos dela. */
export const tracoDe = (tabela, r) => (tabela === 'aguas' ? tracoDaForma(r) : tabela === 'muros' ? linhaDoMuro(r) : tabela === 'areas' ? [...r.p, r.p[0]] : linhaDaRua(r))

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
  for (const a of [...c.mesa.t.aguas.values()].sort((p, q) => q.ordem - p.ordem)) {
    const traco = tracoDaForma(a)
    if (a.raio ? naLinha(traco, x, y) < a.raio : dentroDoContorno(traco, x, y)) return { tabela: 'aguas', id: a.id }
  }
  return null
}
function naLinha(linha, x, y) {
  let d = Infinity
  for (let i = 1; i < linha.length; i += 1) d = Math.min(d, distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], linha[i][0], linha[i][1]))
  return d
}

/** Tudo o que cai na caixa que ele arrastou: casa e planta pelo meio; rua e muro, só quando entram inteiros. */
export function tudoNaCaixa(c, caixa) {
  const o = []
  const dentro = (x, y) => x > caixa[0] && y > caixa[1] && x < caixa[2] && y < caixa[3]
  for (const { casa } of c.casas.perto(caixa)) if (dentro(casa.x, casa.y)) o.push({ tabela: 'casas', id: casa.id })
  for (const p of c.plantas.perto(caixa)) if (dentro(p.x, p.y)) o.push({ tabela: 'plantas', id: p.id })
  for (const tabela of ['ruas', 'muros', 'obras', 'areas', 'aguas']) for (const r of c.mesa.t[tabela].values()) if (r.p.every(([x, y]) => dentro(x, y))) o.push({ tabela, id: r.id })
  return o
}

/** A caixa de uma seleção, em quadrados. */
export function caixaDaSelecao(c, sel) {
  const pontos = sel.flatMap(({ tabela, id }) => {
    const r = c.pega(tabela, id)
    return !r || tabela === 'zonas' ? [] : tabela === 'casas' ? cantosDaCasa(r) : r.p || [[r.x - r.r, r.y - r.r], [r.x + r.r, r.y + r.r]]
  })
  return pontos.length ? caixaDosPontos(pontos) : null
}

/** Onde fica a alça de girar: na frente da casa, ou em cima da caixa quando são várias. `giro` é o de agora. */
export function alcaDeGirar(c, sel, px) {
  const [s] = sel
  if (!s || sel.every((v) => v.tabela === 'zonas')) return null
  if (sel.length === 1) {
    const r = c.pega(s.tabela, s.id)
    if (!r || temPontos(s.tabela) || r.trancada) return null
    const longe = (r.d ? r.d / 2 : r.r) + px * 26
    return { x: r.x - Math.sin(r.giro) * longe, y: r.y + Math.cos(r.giro) * longe, meio: [r.x, r.y], base: Math.PI / 2 }
  }
  const caixa = caixaDaSelecao(c, sel)
  return caixa && { x: (caixa[0] + caixa[2]) / 2, y: caixa[1] - px * 30, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], base: -Math.PI / 2 }
}

/** As alças de pontos: `{ x, y, k }` é um ponto dele; com `novo`, o lugar onde entra um ponto a mais. */
export function alcasDe(c, sel) {
  if (sel.length !== 1 || !temPontos(sel[0].tabela)) return []
  const { tabela, id } = sel[0]
  const r = c.pega(tabela, id)
  if (!r) return []
  const anel = tabela === 'ruas' && r.p.length > 3 && String(r.p[0]) === String(r.p[r.p.length - 1])
  const p = anel ? r.p.slice(0, -1) : r.p
  const [L, A] = [c.mesa.largura, c.mesa.altura]
  const o = []
  const n = p.length
  for (let k = 0; k < (anel || ehFechada(tabela, r) ? n : n - 1); k += 1) {
    const [a, b] = [p[k], p[(k + 1) % n]]
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    // Entre dois pontos muito juntos, a alça a mais só atrapalha.
    if (comprimento(b[0] - a[0], b[1] - a[1]) > 9 && x > 0 && y > 0 && x < L && y < A) o.push({ x, y, k: k + 1, novo: true })
  }
  p.forEach(([x, y], k) => { if (x > -2 && y > -2 && x < L + 2 && y < A + 2) o.push({ x, y, k, ponta: !anel && !ehFechada(tabela, r) && (k === 0 || k === n - 1) }) })
  return o
}
