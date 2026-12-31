/**
 * O QUE A JOGADORA PODE VER. O mundo dela é outro mundo, já sem o que ela não conhece: nada escondido chega à folha dela
 * para depois ser tapado. A névoa é só o papel em branco por cima do que falta.
 */
import { GROSSA, borrar, contornos, cortarCantos, criarRuido, noTraco, suave } from './base.js'

/** De fábrica o lugar misterioso é segredo; o mestre pode abrir esse e fechar qualquer outro. */
export const ehSegredo = (l, segredos) => segredos[l.id] ?? l.tipo === 'misterio'

/** O chão conhecido, célula por célula. `conhecido`: {tipo:'andou'|'abriu'|'fechou', pts, raio} ou {tipo:'reino', id}. */
export function chaoConhecido(mundo, conhecido) {
  const { w, h } = GROSSA, m = new Uint8Array(w * h), { de } = mundo.reinos
  for (const g of conhecido) {
    if (g.tipo === 'tudo') m.fill(1)
    else if (g.tipo === 'nada') m.fill(0)
    else if (g.tipo === 'reino') { for (let k = 0; k < m.length; k += 1) if (de[k] === g.id) m[k] = 1 } else noTraco(g.pts, g.raio, GROSSA, (k) => { m[k] = g.tipo === 'fechou' ? 0 : 1 })
  }
  return m
}

/** Quanto do lugar é conhecido, de 0 (papel em branco) a 1, com beira rasgada; e a linha dessa beira. */
export function beiraDoConhecido(chao, semente) {
  const { w, h, passo } = GROSSA, r = criarRuido(semente ^ 0x1f), liso = borrar(Float32Array.from(chao), w, h, 3, 2), campo = new Float32Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; campo[k] = liso[k] + (liso[k] > 0.02 && liso[k] < 0.98 ? r.fbm(x / 9, y / 9, 4) * 0.42 : 0) }
  return { campo, linha: contornos(campo, w, h, 0.5, passo).filter((a) => a.length > 16).map((a) => cortarCantos(a, 2, true)) }
}
export const opacidade = (v) => suave(0.62, 0.4, v)

/** O mundo sem o que ela não conhece: lugar, nome, estrada e rota só entram se o chão deles já foi visto. */
export function mundoDaJogadora(mundo, chao, segredos) {
  const { w, h, passo } = GROSSA, em = (x, y) => chao[Math.min(h - 1, Math.max(0, Math.floor(y / passo))) * w + Math.min(w - 1, Math.max(0, Math.floor(x / passo)))] === 1
  const conhecidos = mundo.lugares.filter((l) => em(l.x, l.y) && !ehSegredo(l, segredos)), ids = new Set(conhecidos.map((l) => l.id)), escondidos = new Set(mundo.lugares.filter((l) => !ids.has(l.id)).map((l) => l.id))
  const visto = (pts, minimo) => { let v = 0; for (let i = 0; i < pts.length; i += 2) if (em(pts[i], pts[i + 1])) v += 1; return v / (pts.length / 2) >= minimo }
  const area = new Map(), dela = new Map()
  for (let k = 0; k < chao.length; k += 1) { const r = mundo.reinos.de[k]; if (r >= 0 && mundo.terra[k]) { area.set(r, (area.get(r) || 0) + 1); if (chao[k]) dela.set(r, (dela.get(r) || 0) + 1) } }
  const g = mundo.geografia
  return {
    ...mundo, lugares: conhecidos, estradas: mundo.estradas.filter((e) => visto(e.pts, 0.5) && !escondidos.has(e.a) && !escondidos.has(e.b)), rotas: mundo.rotas.filter((r) => visto(r.pts, 0.75) && !escondidos.has(r.a) && !escondidos.has(r.b)),
    reinos: { ...mundo.reinos, lista: mundo.reinos.lista.map((r) => ({ ...r, calado: (dela.get(r.id) || 0) < area.get(r.id) * 0.3 || !em(r.x, r.y) })) },
    geografia: { mares: g.mares.filter((m) => em(m.x, m.y)), serras: g.serras.filter((s) => visto(s.pts, 0.55)), regioes: g.regioes.filter((r) => em(r.x, r.y)), rios: g.rios.filter((r) => visto(r.pts, 0.55)) },
    redemoinho: mundo.redemoinho.filter((c) => em(c.x, c.y)), furacao: mundo.furacao.filter((c) => em(c.x, c.y)), crateras: mundo.crateras.filter((c) => em(c.x, c.y)), vulcoes: mundo.vulcoes.filter((c) => em(c.x, c.y)),
  }
}
