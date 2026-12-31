// JUNTAR EM MONTE: pinos que se atropelam na tela viram um monte com número. A conta é em casas do mapa, e não em pixels: arrastar o mapa nunca
// muda um monte, só o zoom muda. A ordem da lista também não importa.
/** Quantos pixels cada pino precisa em volta para não atropelar o vizinho. */
const ESPACO = 50
/** Os degraus do zoom: a conta só se refaz ao passar de um para outro. */
export const degrauDoZoom = (escala) => 2 ** (Math.floor(Math.log2(escala) * 3) / 3)

/** O raio de um monte, em casas. Com a mesa muito cheia ele cresce: melhor sessenta montes que se leem do que cento e tantos de dois em dois. */
export const raioDoMonte = (escala, quantos) => (ESPACO / escala) * Math.min(1.7, Math.max(1, Math.sqrt(quantos / 110)))

/** `raio` em casas. Cada grupo: { ids, x, y }, com o meio dos seus pinos. Quem está em `soltos` nunca entra em monte. */
export function juntar(pinos, raio, soltos = new Set()) {
  const lista = [...pinos].sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : 1))
  const grade = new Map()
  const casa = (x, y) => `${Math.floor(x / raio)},${Math.floor(y / raio)}`
  for (const p of lista) { if (soltos.has(p.id)) continue; const k = casa(p.x, p.y); if (grade.has(k)) grade.get(k).push(p); else grade.set(k, [p]) }
  const levado = new Set()
  const grupos = []
  for (const p of lista) {
    if (levado.has(p.id)) continue
    levado.add(p.id)
    if (soltos.has(p.id)) { grupos.push({ ids: [p.id], x: p.x, y: p.y }); continue }
    const membros = [p]
    const [i, j] = [Math.floor(p.x / raio), Math.floor(p.y / raio)]
    for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) for (const q of grade.get(`${u},${v}`) ?? []) if (!levado.has(q.id) && Math.hypot(q.x - p.x, q.y - p.y) < raio) { levado.add(q.id); membros.push(q) }
    const soma = membros.reduce((s, m) => [s[0] + m.x, s[1] + m.y], [0, 0])
    grupos.push({ ids: membros.map((m) => m.id), x: soma[0] / membros.length, y: soma[1] / membros.length })
  }
  return grupos
}
/** O leque: onde fica cada pino do monte aberto, em pixels a partir do meio. Até 9 num arco por cima; mais que isso, em caracol. */
export function leque(n) {
  if (n <= 9) { const r = Math.max(78, n * 19); const vao = Math.min(Math.PI * 1.1, n * 0.62); return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * vao); return [Math.cos(a) * r, Math.sin(a) * r] }) }
  const pontos = []
  let a = -Math.PI / 2
  for (let i = 0; i < n; i++) { const r = 74 + i * 7.5; pontos.push([Math.cos(a) * r, Math.sin(a) * r]); a += 58 / r }
  return pontos
}
