/**
 * OS LUGARES: cada tipo procura o canto dele. A cidade quer rio e chão bom, o porto quer enseada, a fortaleza quer o passo da
 * serra na fronteira, a mina quer montanha, e a ruína e o mistério querem ficar longe de todo mundo.
 */
import type { EscolhasDoMundo, GestoDoMundo, TipoDeLugar } from '../../types/mapa/mundo'
import type { Chao, Lembranca, Lugar, Reinos } from './tipos'
import { FINA, GROSSA, acaso, distancias, entre } from './base'
import { N } from './clima'
import { vidaBoa } from './reinos'

/** `raio` é o espaço que o desenho ocupa; `nivel` é a partir de que aproximação ele aparece (0 = sempre). */
export const TIPOS_DE_LUGAR: Record<TipoDeLugar, { nome: string; raio: number; nivel: number }> = {
  capital: { nome: 'Capital', raio: 46, nivel: 0 }, cidade: { nome: 'Cidade', raio: 27, nivel: 0 }, porto: { nome: 'Porto', raio: 21, nivel: 0 }, fortaleza: { nome: 'Fortaleza', raio: 17, nivel: 0 },
  vila: { nome: 'Vila', raio: 11, nivel: 1 }, mina: { nome: 'Mina', raio: 11, nivel: 1 }, torre: { nome: 'Torre', raio: 10, nivel: 1 }, templo: { nome: 'Templo', raio: 13, nivel: 1 }, ruina: { nome: 'Ruína', raio: 13, nivel: 0 }, misterio: { nome: 'Lugar misterioso', raio: 13, nivel: 0 },
}

/** O porto encosta na água; esta é a menor folga que um lugar qualquer pode ter. */
const FOLGA_DO_PORTO = 3
export const casasDeTerra = (terra: Float32Array): number => terra.reduce((s, v) => s + (v ? 1 : 0), 0)
/**
 * `antes` é o mundo sem o desenho dele, com as ilhas no lugar novo: o que já existia fica onde estava, e só a terra nova ganha lugares novos. Quantos
 * são sai de `casas`, a terra com cada ilha no lugar de origem (`null` = ele não pegou nenhuma), e de `limpo`: a ilha que sai leva os dela e não semeia
 * nem tira nenhum noutro canto.
 */
export function fazerLugares(semente: number, e: EscolhasDoMundo, m: Chao, reinos: Reinos, gestos: readonly GestoDoMundo[], antes: Lembranca | null, limpo: Lembranca | null, casas: number | null): Lugar[] {
  const { w, h, passo } = GROSSA
  const lista: Lugar[] = []
  const longe = (x: number, y: number, d: number) => lista.every((l) => Math.hypot(l.x - x, (l.y - y) * 1.15) > d + TIPOS_DE_LUGAR[l.tipo].raio * 0.55)
  const rio = distancias(m.vazao.map((v, k) => (v > m.corte && m.terra[k] ? 1 : 0)), w, h)
  const borda = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; borda[k] = (x > 0 && reinos.de[k - 1] !== reinos.de[k]) || (y > 0 && reinos.de[k - w] !== reinos.de[k]) ? 1 : 0 }
  const fronteira = distancias(borda, w, h)
  const seco = (x: number, y: number, folga: number, nota = m.nota) => {
    for (const [a, b] of [[0, 0], [folga, 0], [-folga, 0], [0, folga * 0.6], [0, -folga * 0.6]]) {
      const i = Math.floor((x + a) / FINA.passo), j = Math.floor((y + b) / FINA.passo)
      if (i < 0 || j < 0 || i >= FINA.w || j >= FINA.h || nota[j * FINA.w + i] <= 0) return false
    }
    return true
  }
  /** O lugar que já nasceu encostado num lago fica: não foi o recorte que o molhou. */
  const jaEraAssim = (l: Lugar): boolean => { const era = casas !== null && limpo?.lugares.find((q) => q.id === l.id); return !!era && !seco(era.x, era.y, FOLGA_DO_PORTO, limpo?.nota) && seco(l.x, l.y, 0) }
  /** O melhor lado para o mar, e quanto a terra abraça a água ali: é o abrigo do porto. */
  const enseada = (k: number) => {
    const x = k % w, y = (k - x) / w
    let terra = 0, total = 0, mx = 0, my = 0
    for (let j = -5; j <= 5; j += 1) for (let i = -5; i <= 5; i += 1) {
      if (i * i + j * j > 27) continue
      const a = x + i, b = y + j
      if (a < 0 || b < 0 || a >= w || b >= h) continue
      total += 1
      if (m.terra[b * w + a]) terra += 1; else { mx += i; my += j }
    }
    return { abrigo: 1 - Math.abs(terra / total - 0.62) * 2.4, lado: Math.atan2(my, mx), agua: total - terra }
  }
  const quantos = (n: number) => Math.max(0, Math.round(n)), noMundo = (q: Lembranca | null, tipo: TipoDeLugar) => q?.lugares.filter((l) => l.tipo === tipo).length ?? 0
  const foramComAIlha = (tipo: TipoDeLugar) => noMundo(limpo, tipo) - noMundo(antes, tipo)
  const semear = (tipo: TipoDeLugar, n: number, dist: number, nota: (k: number) => number, extra?: (k: number) => { lado: number }) => {
    const raio = TIPOS_DE_LUGAR[tipo].raio, folga = tipo === 'porto' ? FOLGA_DO_PORTO : Math.min(raio * 0.62, 24)
    const c: [number, number][] = []
    for (let k = 0; k < m.terra.length; k += 1) {
      if (!m.terra[k] || m.lago[k] || (antes?.terra[k] && tipo !== 'capital') || acaso(semente, k, 41) > 0.4) continue
      const v = nota(k)
      if (v > 0) c.push([v * (0.6 + acaso(semente, k, 43 + tipo.length) * 0.8), k])
    }
    c.sort((a, b) => b[0] - a[0])
    let feitos = tipo === 'capital' ? 0 : lista.filter((l) => l.tipo === tipo).length + foramComAIlha(tipo)
    for (const [, k] of c) {
      if (feitos >= n) break
      const x = (k % w + 0.5) * passo, y = (Math.floor(k / w) + 0.5) * passo
      if (x < 70 || y < 74 || x > w * passo - 70 || y > h * passo - 70 || !longe(x, y, dist) || !seco(x, y, folga)) continue
      lista.push({ id: `${tipo[0]}${tipo.length}-${k}`, tipo, x, y, reino: reinos.de[k], bioma: m.bioma[k], altura: m.altura[k], semente: Math.floor(acaso(semente, k, 47) * 1e6), rio: rio[k] < 2.2, costa: m.terra[k] < 16, ...(extra ? extra(k) : {}), nome: '' })
      feitos += 1
    }
  }
  const area = (casas ?? casasDeTerra(m.terra)) / 30000
  if (antes) for (const l of antes.lugares) if (seco(l.x, l.y, FOLGA_DO_PORTO) || jaEraAssim(l)) { const k = Math.floor(l.y / passo) * w + Math.floor(l.x / passo); lista.push({ ...l, reino: reinos.de[k], bioma: m.bioma[k] || l.bioma, altura: m.altura[k] }) }
  for (const r of reinos.lista) {
    // Uma capital por reino: a que sobrou de uma união vira cidade, e o reino novo promove a cidade mais perto do seu meio.
    const sedes = lista.filter((l) => l.reino === r.id && l.tipo === 'capital'), doMeio = (a: Lugar, b: Lugar) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y)
    sedes.sort(doMeio).slice(1).forEach((l) => { l.tipo = 'cidade' })
    if (sedes.length) continue
    const promovida = lista.filter((l) => l.reino === r.id && l.tipo === 'cidade').sort(doMeio)[0]
    if (promovida) { promovida.tipo = 'capital'; continue }
    const alvo = Math.min(r.folga, 60)
    semear('capital', 1, 62, (k) => (reinos.de[k] === r.id && m.serra[k] < 0.34 ? 0.15 + vidaBoa(m, k) + (rio[k] < 2.5 ? 0.5 : 0) + (m.terra[k] < 26 ? 0.25 : 0) + entre(fronteira[k] * passo / alvo, 0, 1) * 0.9 - Math.hypot((k % w) * passo - r.x, Math.floor(k / w) * passo - r.y) / 900 : 0))
  }
  semear('porto', quantos(e.cidades * 17 * area), 74, (k) => { if (m.terra[k] > 9 || m.serra[k] > 0.3) return 0; const b = enseada(k); return b.agua < 8 ? 0 : b.abrigo + vidaBoa(m, k) * 0.4 + (rio[k] < 2.5 ? 0.35 : 0) }, (k) => ({ lado: enseada(k).lado }))
  semear('cidade', quantos(e.cidades * 22 * area), 72, (k) => (m.serra[k] < 0.2 && m.terra[k] > 24 ? vidaBoa(m, k) + (rio[k] < 2.2 ? 0.75 : 0) - 0.3 : 0))
  semear('fortaleza', quantos(e.cidades * 11 * area), 62, (k) => (fronteira[k] < 3.5 && m.terra[k] > 14 ? 0.3 + (m.serra[k] > 0.1 && m.serra[k] < 0.6 ? 0.8 : 0) : 0))
  semear('ruina', quantos(e.misterios * 13 * area), 58, (k) => (m.serra[k] < 0.25 && m.terra[k] > 16 ? 1.2 - vidaBoa(m, k) : 0))
  semear('misterio', quantos(e.misterios * 8 * area), 60, (k) => (m.terra[k] > 15 && m.serra[k] < 0.4 ? 0.5 + (m.bioma[k] === N.magica ? 3 : 0) + (m.bioma[k] === N.gelo || m.bioma[k] === N.cinzas || m.bioma[k] === N.pantano ? 0.9 : 0) + (m.terra[k] < 30 ? 0.2 : 0) : 0))
  semear('templo', quantos(e.misterios * 9 * area), 48, (k) => (m.terra[k] > 15 && m.serra[k] < 0.5 ? 0.4 + m.serra[k] : 0))
  semear('mina', quantos(e.cidades * 10 * area), 46, (k) => (m.serra[k] > 0.22 && m.serra[k] < 0.62 ? 1 : 0))
  semear('torre', quantos(e.misterios * 10 * area), 44, (k) => (m.terra[k] > 10 && m.serra[k] < 0.35 ? 0.4 + (m.terra[k] < 22 ? 0.5 : 0) : 0))
  semear('vila', quantos(e.vilas * 74 * area), 32, (k) => (m.serra[k] < 0.3 && m.terra[k] > 11 ? vidaBoa(m, k) + (rio[k] < 3 ? 0.4 : 0) - 0.15 : 0))
  // O que ele pôs, tirou ou arrastou.
  let saida = lista
  for (const g of gestos) {
    if (g.tipo === 'lugar') { const k = Math.floor(g.y / passo) * w + Math.floor(g.x / passo); saida.push({ id: g.id, tipo: g.qual, x: g.x, y: g.y, reino: reinos.de[k], bioma: m.bioma[k] || N.pradaria, altura: m.altura[k], semente: Math.floor(acaso(semente, k, 47) * 1e6), rio: rio[k] < 2.2, costa: m.terra[k] < 16, lado: g.qual === 'porto' ? enseada(k).lado : undefined, dele: true, nome: '' }) }
    else if (g.tipo === 'tirar') saida = saida.filter((l) => l.id !== g.id)
    else if (g.tipo === 'mover') saida = saida.map((l) => (l.id === g.id ? { ...l, x: g.x, y: g.y } : l))
  }
  // Onde a mão dele trouxe o mar, o que estava ali em cima sai junto.
  return saida.filter((l) => seco(l.x, l.y, 0))
}
