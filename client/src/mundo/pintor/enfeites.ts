/**
 * O QUE SE DESENHA UM A UM: serras, matas, dunas, ondas, castelos. Sai uma lista só, em ordem de cima para baixo, para o
 * que está na frente tapar o que está atrás. Cada coisa vem do lugar onde está: mudar um canto não embaralha o resto.
 */
import { ALT, FINA, GROSSA, LARG, acaso, amostra, celula, criarRuido, entre } from '../../regras/mundo/base'
import type { LigaDoMundo } from '../../types/mapa/mundo'
import type { Mundo } from '../../regras/mundo/tipos'
import type { Enfeite, EstiloDoPintor, JeitoDasCasas, NomeDaRocha, Planta, VisualDoTema } from './tipos'
import { N } from '../../regras/mundo/clima'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { VISUAL_DO_TEMA } from './estilos'

const ROCHA_DO_CLIMA: readonly NomeDaRocha[] = ['rocha', 'gelo', 'fria', 'fria', 'rocha', 'rocha', 'rocha', 'areia', 'rocha', 'rocha', 'rocha', 'cinza']
const PLANTA: Record<number, readonly [Planta, number, number] | null> = { [N.gelo]: null, [N.tundra]: ['pinheiro', 0.12, 7.5], [N.taiga]: ['pinheiro', 0.85, 8.2], [N.mata]: ['copa', 0.8, 8.4], [N.pradaria]: ['copa', 0.13, 8], [N.savana]: ['acacia', 0.1, 9], [N.deserto]: ['cacto', 0.02, 7], [N.selva]: ['copa', 0.96, 9.6], [N.pantano]: ['junco', 0.4, 7], [N.magica]: ['copa', 0.94, 9.4], [N.cinzas]: ['seca', 0.12, 8] }
const TAMANHO_DO_EXTRA: Partial<Record<Planta, number>> = { duna: 34, nuvem: 42, escura: 40, onda: 20, cristal: 15, chama: 12, pedra: 13, gelinho: 20, junco: 11 }
const CASA_DO_CLIMA: readonly JeitoDasCasas[] = ['comum', 'neve', 'neve', 'neve', 'comum', 'comum', 'areia', 'areia', 'mata', 'lama', 'magia', 'fogo']

/** Uma malha de marcas: diz se um ponto está perto demais de água, estrada, cidade ou letreiro. */
function marcar(mundo: Mundo, estilo: EstiloDoPintor): Uint8Array {
  const { w, h, passo } = GROSSA, m = new Uint8Array(w * h)
  const traco = (pts: ArrayLike<number>, bit: number) => { for (let i = 0; i < pts.length; i += 2) m[celula(GROSSA, pts[i], pts[i + 1])] |= bit }
  for (const r of mundo.rios) traco(r.pts, 1)
  for (const e of mundo.estradas) traco(e.pts, 2)
  if (mundo.canion) for (let i = 0; i < mundo.canion.pts.length; i += 2) disco(m, mundo.canion.pts[i], mundo.canion.pts[i + 1], mundo.canion.largura, 4)
  for (const l of mundo.lugares) if (TIPOS_DE_LUGAR[l.tipo].nivel < 1 || estilo.bonito) disco(m, l.x, l.y - TIPOS_DE_LUGAR[l.tipo].raio * 0.2, TIPOS_DE_LUGAR[l.tipo].raio * 0.78, 4)
  for (const v of mundo.vulcoes) disco(m, v.x, v.y - 8, v.r * 0.6, 4)
  if (estilo.icones) for (const r of mundo.reinos.lista) { const t = entre(r.folga * 0.62, 22, 84); disco(m, r.x, r.y + t * 0.15, t * 0.95, 4) }
  function disco(q: Uint8Array, x: number, y: number, r: number, bit: number): void { const R = Math.ceil(r / passo), i = Math.floor(x / passo), j = Math.floor(y / passo); for (let b = -R; b <= R; b += 1) for (let a = -R; a <= R; a += 1) if (a * a + b * b * 1.6 <= (r / passo) ** 2 && i + a >= 0 && i + a < w && j + b >= 0 && j + b < h) q[(j + b) * w + i + a] |= bit }
  return m
}

interface Cume { x: number; y: number; tam: number; E: number; k: number; tema: VisualDoTema | null | undefined }
export function fazerEnfeites(mundo: Mundo, estilo: EstiloDoPintor, op: Record<LigaDoMundo, boolean>): Enfeite[] {
  const lista: Enfeite[] = [], S = mundo.semente, r = criarRuido(S ^ 0x33), marcas = marcar(mundo, estilo), { nota, serra, bioma, T, reinos } = mundo
  const livre = (x: number, y: number, bits: number) => (marcas[celula(GROSSA, x, y)] & bits) === 0
  const temaDe = new Map(reinos.lista.map((q) => [q.id, VISUAL_DO_TEMA[q.tema]]))
  const tematico = (k: number): VisualDoTema | null | undefined => (estilo.base === 'tema' ? temaDe.get(reinos.de[k]) : null)

  // Serras: as maiores escolhem lugar primeiro, no fio da crista, e as menores enchem a volta delas.
  if (op.serras && (estilo.relevo === 'desenhado' || estilo.relevo === 'pena')) {
    const g = 15, c: Cume[] = []
    for (let y = 60; y < ALT - 50; y += g) for (let x = 60; x < LARG - 50; x += g) {
      const px = x + acaso(S, x, y) * g, py = y + acaso(S, x, y + 9999) * g, k = celula(GROSSA, px, py), tema = tematico(k)
      const E = serra[k] * (tema ? 0.5 + tema.pico * 0.5 : 1) + (tema && tema.pico > 1 && mundo.terra[k] > 16 ? (tema.pico - 1) * 0.5 * Math.max(0, r.fbm(px / 80, py / 80, 2) + 0.42) : 0)
      if (E < 0.17 || !mundo.terra[k] || mundo.lago[k] || !livre(px, py, E > 0.55 ? 4 : 5)) continue
      const tam = Math.min((26 + E * 74) * (0.76 + acaso(S, px, py) * 0.5), 26 + mundo.terra[k] * 1.5)
      // Serra na frente de castelo esconderia o castelo: ali o chão fica livre.
      if (mundo.lugares.some((l) => { const q = TIPOS_DE_LUGAR[l.tipo].raio, d = py - l.y; return d > -4 && d < tam * 0.62 + q * 0.3 && Math.abs(px - l.x) < tam * 0.42 + q * 0.6 })) continue
      c.push({ x: px, y: py, tam, E, k, tema })
    }
    c.sort((a, b) => b.tam - a.tam)
    const L = 60, casas = new Map<number, Cume[]>()
    for (const p of c) {
      const i = Math.floor(p.x / L), j = Math.floor(p.y / L)
      let cabe = true
      for (let b = -1; b <= 1 && cabe; b += 1) for (let a = -1; a <= 1 && cabe; a += 1) for (const q of casas.get((j + b) * 100 + i + a) || []) if (Math.hypot(q.x - p.x, (q.y - p.y) * 1.7) < (q.tam + p.tam) * 0.245) { cabe = false; break }
      if (!cabe) continue
      const ch = j * 100 + i
      if (!casas.has(ch)) casas.set(ch, [])
      casas.get(ch)?.push(p)
      const alto = p.E > 0.3 || (p.tema?.pico ?? 0) > 1, frio = T[p.k]
      const rocha: NomeDaRocha = p.tema ? p.tema.rocha : bioma[p.k] === N.deserto || bioma[p.k] === N.savana ? (frio < 4 ? 'rocha' : 'areia') : frio < -9 ? 'gelo' : frio < 0 ? 'fria' : ROCHA_DO_CLIMA[bioma[p.k]]
      lista.push({ x: p.x, y: p.y, t: 'serra', forma: alto ? 'pico' : 'colina', v: 1 + Math.floor(acaso(S, p.x * 3, p.y) * (alto ? 12 : 5)), tam: alto ? p.tam : p.tam * 1.15, cor: alto || p.tema ? rocha : bioma[p.k] === N.deserto || bioma[p.k] === N.savana ? 'areia' : bioma[p.k] < 3 ? 'gelo' : 'verde' })
    }
  }
  for (const v of mundo.vulcoes) lista.push({ x: v.x, y: v.y, t: estilo.relevo === 'sombra' || estilo.relevo === 'suave' ? 'cone' : 'serra', forma: 'vulcao', v: 1 + (v.semente % 5), tam: v.r * 1.75, cor: 'cinza', lava: true })

  // Matas: manchas com beira de verdade (o ruído decide onde há clareira), árvore por árvore.
  if (op.matas && estilo.matas === true && estilo.mata) {
    const g = 6.6
    for (let j = 0, y = 48; y < ALT - 44; y += g * 0.86, j += 1) for (let x = 48 + (j % 2) * g * 0.5; x < LARG - 44; x += g) {
      const px = x + (acaso(S, x * 8, y * 8) - 0.5) * g * 0.8, py = y + (acaso(S, x * 8 + 3, y * 8) - 0.5) * g * 0.7, k = celula(GROSSA, px, py)
      if (!mundo.terra[k] || serra[k] > 0.5) continue
      const tema = tematico(k), b = bioma[k], P = PLANTA[b]
      let forma: Planta, dens: number, tam: number, cor: string
      if (tema) { forma = tema.planta; dens = tema.mata; tam = tema.planta === 'flutuante' ? 24 : 9; cor = tema.cor; if (tema.planta === 'flutuante' && acaso(S, x, y * 3) > 0.1) continue }
      else { if (!P) continue; [forma, dens, tam] = P; cor = estilo.mata[b]; if (b === N.selva && acaso(S, x, y) < 0.16) forma = 'palmeira' }
      const mancha = r.fbm(px / 74, py / 74, 4) * 0.95 + 0.5
      if (mancha < 1 - dens * 1.02 && !(dens < 0.3 && acaso(S, x * 5, y * 7) < dens * 0.42)) continue
      if (dens < 0.3 && acaso(S, x * 9, y * 2) > dens + 0.22) continue
      if (!livre(px, py, 7) || amostra(nota, FINA, px, py + 2) < 0.02) continue
      lista.push({ x: px, y: py, t: 'planta', forma, v: Math.floor(acaso(S, x * 2, y * 5) * 5), tam: tam * (0.86 + acaso(S, x * 7, y) * 0.42), cor, tom: Math.floor(acaso(S, x * 11, y * 3) * 3) })
    }
  }
  // Os enfeites do chão: dunas, moitas, chamas, nuvens, cristais; e as ondas no mar.
  if (estilo.bonito && estilo.chao) {
    const g = 21
    for (let y = 52; y < ALT - 50; y += g) for (let x = 52; x < LARG - 50; x += g) {
      const px = x + acaso(S, x, y * 2) * g, py = y + acaso(S, x * 2, y) * g, k = celula(GROSSA, px, py), z = acaso(S, x * 3, y * 3), tema = tematico(k), b = bioma[k]
      if (!mundo.terra[k]) { if (op.ondas && z < 0.07 && mundo.mar[k] > 26) lista.push({ x: px, y: py, t: 'planta', forma: 'onda', v: Math.floor(z * 60), tam: 17, cor: estilo.mar.onda, tom: 1 }); continue }
      if (serra[k] > 0.42 || mundo.terra[k] < 8 || !livre(px, py, 5)) continue
      if (tema) { if (z < (tema.extra === 'duna' ? 0.7 : 0.34)) lista.push({ x: px, y: py, t: 'planta', forma: tema.raio && z < 0.05 ? 'raio' : tema.extra, v: Math.floor(z * 40) % 4, tam: (TAMANHO_DO_EXTRA[tema.raio && z < 0.05 ? 'onda' : tema.extra] ?? 0) * (tema.raio && z < 0.05 ? 1.7 : 1) || 9, cor: tema.corExtra, tom: 1 }) }
      else if (b === N.deserto && z < 0.62) lista.push({ x: px, y: py, t: 'planta', forma: 'duna', v: Math.floor(z * 40) % 5, tam: 30 + z * 22, cor: estilo.chao[N.deserto], tom: 1 })
      else if ((b === N.pradaria || b === N.savana || b === N.tundra) && z < 0.4) lista.push({ x: px, y: py, t: 'planta', forma: z < 0.07 ? 'pedra' : 'capim', v: Math.floor(z * 40) % 4, tam: 9, cor: z < 0.07 ? '#9a9384' : b === N.savana ? '#8f7a34' : '#6f7f3a', tom: 1 })
      else if (b === N.gelo && z < 0.4) lista.push({ x: px, y: py, t: 'planta', forma: 'gelinho', v: Math.floor(z * 40) % 4, tam: 19, cor: '#a9cbe2', tom: 1 })
      else if (b === N.cinzas && z < 0.3) lista.push({ x: px, y: py, t: 'planta', forma: 'pedra', v: Math.floor(z * 40) % 4, tam: 11, cor: '#5a4a48', tom: 1 })
    }
  }
  for (const l of mundo.lugares) lista.push({ x: l.x, y: l.y, t: 'lugar', forma: l.tipo, v: l.semente % 7, tam: TIPOS_DE_LUGAR[l.tipo].raio * 2.1, cor: (estilo.base === 'tema' && temaDe.get(l.reino)?.casa) || CASA_DO_CLIMA[l.bioma] || 'comum', nivel: TIPOS_DE_LUGAR[l.tipo].nivel })
  // Navios nas rotas e um monstro no mar aberto.
  if (op.navios && estilo.base !== 'altitude') {
    mundo.rotas.forEach((q, i) => { if (i % 2) return; const n = Math.floor(q.pts.length / 4) * 2; lista.push({ x: q.pts[n], y: q.pts[n + 1], t: 'navio', tam: estilo.bonito ? 26 : 24, v: i }) })
  }
  if (op.monstros && estilo.base !== 'altitude') mundo.geografia.mares.slice(0, 5).forEach((m, i) => { if (i % 2 === 0 && m.folga > 60) lista.push({ x: m.x + (i % 4 ? -1 : 1) * m.folga * 0.4, y: m.y + m.folga * 0.52, t: 'monstro', tam: 62, v: i }) })
  lista.sort((a, b) => a.y - b.y)
  return lista
}
