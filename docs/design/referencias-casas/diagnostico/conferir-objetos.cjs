#!/usr/bin/env node
/*
 * CONFERIR OS OBJETOS (diagnóstico de 19/12/2026, "os objetos ficam em lugares estranhos, alguns parecem até ficar
 * dentro da parede"). Node puro, sem instalar nada. Lê um map.json (ou uma pasta com vários) e, para cada objeto
 * (`Prop`), calcula o contorno real (centro x/y, largura x altura, giro `rotation` em graus em volta do centro; o
 * desenho do móvel é esticado até esse retângulo, `pixi/rasterDosMoveis.ts:146`) e acusa:
 *   - DENTRO DA PAREDE: o retângulo entra no corpo desenhado da parede (meia espessura de cada lado do eixo);
 *   - CRUZA A PAREDE: o eixo da parede passa pelo meio do objeto, mais fundo que a meia espessura;
 *   - NA PORTA: o objeto pisa a zona do arco da folha (aproximação: o quadrado de 1 folha, até 1 casa, dos dois lados);
 *   - SOBRE OUTRO: dois objetos (fora os de chão) se sobrepõem mais que 2 px;
 *   - FORA DE SALA: o centro fora de toda sala do piso; VAZA: um canto fora da sala do centro;
 *   - SOLTO: objeto pequeno (até 1 casa de área) a mais de 1,5 casa de toda borda da sala e sem vizinho a 0,75 casa.
 * O objeto preso na parede de propósito (centro a até meia espessura + 3 px do eixo, `lib/faixasDaParede.ts:316`)
 * conta à parte e não entra nas outras contas de parede. O de chão (tapete, ponte, ralo...) só entra em FORA/VAZA.
 *
 * Espessura da parede: a de verdade do arquivo (com material: 12/20/32 px a 64 por casa + 1,25 de contorno,
 * `lib/faixasDaParede.ts:33`; sem material: linha de 1/2/3 px, `pixi/drawWalls.ts:42`). `--parede-mt` faz de conta
 * que toda parede é de material médio (20 px), o corpo de madeira do Meio-Termo/Desenhado.
 *
 * Uso:
 *   node conferir-objetos.cjs <map.json|pasta>... [--parede-mt] [--json saida.json] [--figura saida.html [--salas id1,id2]]
 *   node conferir-objetos.cjs --gerar <pasta> [--espessura thin|medium|thick]
 *     (gera mapas de prova com o arranjo de verdade, via esbuild do repo; com a espessura, as paredes têm corpo)
 */
'use strict'
const fs = require('fs')
const path = require('path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const EPS = 1e-6

// ---------- constantes copiadas do app (conferir se mudarem) ----------
const ESPESSURA_DO_MATERIAL_PX = { thin: 12, medium: 20, thick: 32 } // lib/faixasDaParede.ts:33
const CONTORNO_PX = 1.25 // lib/contornoDaParede.ts:12
const WALL_SCREEN_PX = { thin: 1, medium: 2, thick: 3 } // pixi/drawWalls.ts:42 (px de tela; a 100% de zoom = px de mundo)
const FOLGA_DO_PRESO = 3 // lib/faixasDaParede.ts:315 ("meia espessura + 3 px")
const SOBREPOE_PX = 2
// lib/doMobilia/catalogo.ts:443 (ehMovelDoChao), copiado
const DE_CHAO = new Set(('tapete tapeteLongo tapeteDeBanheiro ponte campinho horta canteiroDeFlores palcoDeBardo plantacaoEmFileiras ' +
  'ringueDeLuta pier celaComGrade armadilhaDeEspinhos circuloMagico sangueNoChao monteDeOuro monteDeMoedasDeOuro monteDeDiamantes ' +
  'monteDeJoias ponteLevadica pranchaDoNavio arquibancadaDeTorneio bueiro alcapao deckDeMadeira esteiraDePalha latrinaDeCela ' +
  'raloDeMasmorra fossoDoSalao seloDeOrbitas plataformaDeRitual ponteDeCorrente lajeTumular lajeTumularAcesa seloDeCristal ' +
  'ponteDePedraQuebrada ponteDeTabuasQuebrada calcadaSobreAgua tanqueComBorda passarelaDeTabuas fossoDeArena placaDePressao ' +
  'trilhoDeMina degrausParaOCanal cisterna lanceDeDegraus').split(/\s+/))
// lib/doMobilia/catalogo.ts:499 (ehMovelDeCimaDaMesa), copiado: vai em cima da mesa de propósito, não conta em SOBRE OUTRO
const DE_CIMA_DA_MESA = new Set(['pratos', 'pratoDeCarne', 'maquinaDeEscrever', 'centroDeMesa', 'velaNoPires'])

// ---------- geometria ----------
function cantos(p) {
  const w = Number(p.width) || 0
  const h = Number(p.height) || 0
  const a = ((Number(p.rotation) || 0) * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => ({ x: p.x + x * c - y * s, y: p.y + x * s + y * c }))
}

function dentroDoPoligono(pt, pol) {
  let dentro = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const a = pol[i]
    const b = pol[j]
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y + EPS * Math.sign(b.y - a.y || 1)) + a.x) dentro = !dentro
  }
  return dentro
}

function distAoSegmento(p, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const c2 = dx * dx + dy * dy
  const t = c2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / c2)) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

function distABorda(p, pol) {
  let d = Infinity
  for (let i = 0; i < pol.length; i += 1) d = Math.min(d, distAoSegmento(p, pol[i], pol[(i + 1) % pol.length]))
  return d
}

/** Objeto x parede: projeta os cantos no eixo (s, ao longo) e na normal (d). */
function contraAParede(cs, w) {
  const dx = w.x2 - w.x1
  const dy = w.y2 - w.y1
  const L = Math.hypot(dx, dy)
  if (L < EPS) return null
  const ux = dx / L
  const uy = dy / L
  let sMin = Infinity
  let sMax = -Infinity
  let dMin = Infinity
  let dMax = -Infinity
  for (const c of cs) {
    const rx = c.x - w.x1
    const ry = c.y - w.y1
    const s = rx * ux + ry * uy
    const d = -rx * uy + ry * ux
    sMin = Math.min(sMin, s)
    sMax = Math.max(sMax, s)
    dMin = Math.min(dMin, d)
    dMax = Math.max(dMax, d)
  }
  const aoLongo = Math.min(sMax, L) - Math.max(sMin, 0)
  return { L, aoLongo, extensao: sMax - sMin, dMin, dMax, angulo: (Math.atan2(dy, dx) * 180) / Math.PI }
}

/** Penetração de dois retângulos girados (SAT): 0 = não se tocam. */
function penetracao(a, b) {
  let menor = Infinity
  for (const pol of [a, b]) {
    for (let i = 0; i < 2; i += 1) {
      const p = pol[i]
      const q = pol[i + 1]
      const L = Math.hypot(q.x - p.x, q.y - p.y) || 1
      const nx = -(q.y - p.y) / L
      const ny = (q.x - p.x) / L
      const pa = a.map((c) => c.x * nx + c.y * ny)
      const pb = b.map((c) => c.x * nx + c.y * ny)
      const sobre = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb))
      if (sobre <= 0) return 0
      menor = Math.min(menor, sobre)
    }
  }
  return menor
}

// ---------- paredes ----------
function meiaDaParede(w, grid, forcarMt) {
  const k = Number.isFinite(grid) && grid > 0 ? grid / 64 : 1
  if (forcarMt) return (ESPESSURA_DO_MATERIAL_PX.medium * k) / 2 + CONTORNO_PX * k
  if (w.material) {
    const t = w.thickness
    const esp = typeof t === 'number' && Number.isFinite(t) ? Math.min(64, Math.max(1, t)) : (ESPESSURA_DO_MATERIAL_PX[t] || ESPESSURA_DO_MATERIAL_PX.medium) * k
    return esp / 2 + CONTORNO_PX * k
  }
  const t = w.thickness
  const esp = typeof t === 'number' && Number.isFinite(t) ? Math.min(64, Math.max(1, t)) : WALL_SCREEN_PX[t] || WALL_SCREEN_PX.medium
  return esp / 2
}

// ---------- conferência ----------
function conferirMapa(map, opcoes) {
  const grid = Number(map.grid) || 64
  const piso = (o) => o.piso ?? 0
  const salas = (map.regions || []).filter((r) => r.room && Array.isArray(r.points) && r.points.length >= 3)
  const paredes = (map.walls || []).filter((w) => w.hidden !== true)
  const props = (map.props || []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.width > 0 && p.height > 0)
  const achados = []
  const porObjeto = new Map()
  const marcar = (p, tipo, valor, detalhe) => {
    const casa = { x: +(p.x / grid).toFixed(2), y: +(p.y / grid).toFixed(2) }
    const a = { mapa: opcoes.nome, id: p.id, tipo: p.mobilia || '(imagem)', problema: tipo, px: +valor.toFixed(1), casas: +(valor / grid).toFixed(2), centro: { x: +p.x.toFixed(1), y: +p.y.toFixed(1) }, casa, w: +p.width.toFixed(1), h: +p.height.toFixed(1), giro: p.rotation || 0, ...detalhe }
    achados.push(a)
    if (!porObjeto.has(p.id)) porObjeto.set(p.id, [])
    porObjeto.get(p.id).push(a)
  }
  const presos = new Set()
  const cs = new Map(props.map((p) => [p.id, cantos(p)]))
  const chao = (p) => DE_CHAO.has(p.mobilia)

  for (const p of props) {
    const c = cs.get(p.id)
    const ps = paredes.filter((w) => piso(w) === piso(p))
    // preso de propósito
    for (const w of ps) {
      if (w.door) continue
      const meia = meiaDaParede(w, grid, opcoes.paredeMt)
      const dx = w.x2 - w.x1
      const dy = w.y2 - w.y1
      const minX = Math.min(w.x1, w.x2) - meia - FOLGA_DO_PRESO
      const maxX = Math.max(w.x1, w.x2) + meia + FOLGA_DO_PRESO
      const minY = Math.min(w.y1, w.y2) - meia - FOLGA_DO_PRESO
      const maxY = Math.max(w.y1, w.y2) + meia + FOLGA_DO_PRESO
      if (!chao(p) && p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY && distAoSegmento(p, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }) <= meia + FOLGA_DO_PRESO && (dx || dy)) presos.add(p.id)
    }
    if (chao(p) || presos.has(p.id)) continue
    let pior = null
    for (const w of ps) {
      const r = contraAParede(c, w)
      if (r === null || r.aoLongo <= 1) continue
      if (w.door) {
        const folha = Math.min(r.L, grid)
        const fundo = Math.min(r.dMax, folha) - Math.max(r.dMin, -folha)
        if (fundo > 1) {
          const v = Math.min(fundo, folha)
          if (pior === null || pior.porta === undefined || v > pior.porta.v) pior = { ...(pior || {}), porta: { v, parede: w.id } }
        }
        continue
      }
      const meia = meiaDaParede(w, grid, opcoes.paredeMt)
      let entra = 0
      let cruza = 0
      if (r.dMin > 0) entra = meia - r.dMin
      else if (r.dMax < 0) entra = meia + r.dMax
      else {
        const lado = Math.min(-r.dMin, r.dMax)
        if (lado > meia + 1) cruza = lado
        else entra = meia + lado
      }
      if (cruza > 0 && (pior === null || pior.cruza === undefined || cruza > pior.cruza.v)) pior = { ...(pior || {}), cruza: { v: cruza, parede: w.id, meia } }
      else if (entra > 1.5 && (pior === null || pior.entra === undefined || entra > pior.entra.v)) pior = { ...(pior || {}), entra: { v: entra, parede: w.id, meia } }
      // QUASE ENCOSTADO: de lado para a parede (giro paralelo), metade do lado dele ao longo dela, e uma folga entre
      // 0,1 e 0,9 casa entre a beira do objeto e a beira do corpo da parede: "encostou" na grade, não na parede.
      const folga = -entra
      const giroRel = ((((Number(p.rotation) || 0) - r.angulo) % 90) + 90) % 90
      const paralelo = giroRel < 2 || giroRel > 88
      if (paralelo && r.aoLongo >= 0.5 * r.extensao && folga > 0.1 * grid && folga < 0.9 * grid && (pior?.folga === undefined || folga < pior.folga.v)) pior = { ...(pior || {}), folga: { v: folga, parede: w.id } }
    }
    if (pior?.cruza) marcar(p, 'cruza-parede', pior.cruza.v, { parede: pior.cruza.parede, meiaParede: +pior.cruza.meia.toFixed(2) })
    else if (pior?.entra) marcar(p, 'dentro-da-parede', pior.entra.v, { parede: pior.entra.parede, meiaParede: +pior.entra.meia.toFixed(2) })
    else if (pior?.folga) marcar(p, 'quase-encostado', pior.folga.v, { parede: pior.folga.parede })
    if (pior?.porta) marcar(p, 'na-porta', pior.porta.v, { parede: pior.porta.parede })
  }

  // sobre outro
  const firmes = props.filter((p) => !chao(p) && !presos.has(p.id))
  for (let i = 0; i < firmes.length; i += 1) {
    for (let j = i + 1; j < firmes.length; j += 1) {
      const a = firmes[i]
      const b = firmes[j]
      if (piso(a) !== piso(b) || DE_CIMA_DA_MESA.has(a.mobilia) || DE_CIMA_DA_MESA.has(b.mobilia)) continue
      const r = Math.hypot(a.width, a.height) / 2 + Math.hypot(b.width, b.height) / 2
      if (Math.abs(a.x - b.x) > r || Math.abs(a.y - b.y) > r) continue
      const v = penetracao(cs.get(a.id), cs.get(b.id))
      if (v > SOBREPOE_PX) {
        marcar(a, 'sobre-outro', v, { com: b.id, comTipo: b.mobilia || '(imagem)' })
        marcar(b, 'sobre-outro', v, { com: a.id, comTipo: a.mobilia || '(imagem)' })
      }
    }
  }

  // fora de sala, vaza, solto
  for (const p of props) {
    const doPiso = salas.filter((s) => piso(s) === piso(p))
    const daqui = doPiso.filter((s) => dentroDoPoligono(p, s.points))
    if (daqui.length === 0) {
      marcar(p, 'fora-de-sala', doPiso.length ? Math.min(...doPiso.map((s) => distABorda(p, s.points))) : 0, {})
      continue
    }
    // a sala mais de dentro (a de menor área) é a do objeto
    const area = (pol) => Math.abs(pol.reduce((acc, a, i) => { const b = pol[(i + 1) % pol.length]; return acc + a.x * b.y - b.x * a.y }, 0)) / 2
    const sala = daqui.sort((s, t) => area(s.points) - area(t.points))[0]
    const salaMaior = daqui[daqui.length - 1]
    let vaza = 0
    for (const c of cs.get(p.id)) if (!daqui.some((s) => dentroDoPoligono(c, s.points))) vaza = Math.max(vaza, distABorda(c, salaMaior.points))
    if (vaza > 2 && !chao(p) && !presos.has(p.id)) marcar(p, 'vaza-da-sala', vaza, { sala: sala.id })
    if (!chao(p) && !presos.has(p.id) && p.width * p.height <= grid * grid + EPS) {
      const borda = distABorda(p, sala.points)
      if (borda > 1.5 * grid) {
        const raio = Math.hypot(p.width, p.height) / 2
        const vizinho = firmes.some((q) => q.id !== p.id && piso(q) === piso(p) && Math.hypot(q.x - p.x, q.y - p.y) - raio - Math.hypot(q.width, q.height) / 2 < 0.75 * grid)
        if (!vizinho) marcar(p, 'solto-no-meio', borda, { sala: sala.id })
      }
    }
    p.__sala = sala.id
  }

  const contagem = {}
  for (const a of achados) contagem[a.problema] = (contagem[a.problema] || 0) + 1
  const objetosComProblema = porObjeto.size
  return { nome: opcoes.nome, grid, salas: salas.length, paredes: paredes.length, comMaterial: paredes.filter((w) => w.material).length, objetos: props.length, deChao: props.filter(chao).length, presos: presos.size, objetosComProblema, contagem, achados, porObjeto, map }
}

// ---------- figura ----------
function figura(resultados, salasPedidas, saida) {
  const blocos = []
  for (const { r, salaId } of salasPedidas) {
    const map = r.map
    const g = r.grid
    const sala = map.regions.find((s) => s.id === salaId)
    const xs = sala.points.map((p) => p.x)
    const ys = sala.points.map((p) => p.y)
    const x0 = Math.min(...xs) - g
    const y0 = Math.min(...ys) - g
    const W = Math.max(...xs) - x0 + g
    const H = Math.max(...ys) - y0 + g
    const dentro = (p) => p.x >= x0 && p.x <= x0 + W && p.y >= y0 && p.y <= y0 + H && (p.piso ?? 0) === (sala.piso ?? 0)
    const out = []
    out.push(`<polygon points="${sala.points.map((p) => `${p.x},${p.y}`).join(' ')}" fill="#3a3128" stroke="none"/>`)
    for (let x = Math.ceil(x0 / g) * g; x < x0 + W; x += g) out.push(`<line x1="${x}" y1="${y0}" x2="${x}" y2="${y0 + H}" stroke="#ffffff" stroke-opacity=".06"/>`)
    for (let y = Math.ceil(y0 / g) * g; y < y0 + H; y += g) out.push(`<line x1="${x0}" y1="${y}" x2="${x0 + W}" y2="${y}" stroke="#ffffff" stroke-opacity=".06"/>`)
    for (const p of map.props.filter((p) => dentro(p) && DE_CHAO.has(p.mobilia))) out.push(`<polygon points="${cantos(p).map((c) => `${c.x},${c.y}`).join(' ')}" fill="#6b4f3a" fill-opacity=".55" stroke="#8a6a50"/>`)
    for (const w of map.walls.filter((w) => (w.piso ?? 0) === (sala.piso ?? 0) && w.hidden !== true)) {
      const meia = Math.max(1.5, meiaDaParede(w, g, r.paredeMt))
      if (w.door) {
        out.push(`<line x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}" stroke="#e8a33c" stroke-width="${2 * meia}"/>`)
        const L = Math.min(Math.hypot(w.x2 - w.x1, w.y2 - w.y1), g)
        out.push(`<circle cx="${w.x1}" cy="${w.y1}" r="${L}" fill="#e8a33c" fill-opacity=".10" stroke="#e8a33c" stroke-dasharray="4 4" stroke-opacity=".7"/>`)
      } else out.push(`<line x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}" stroke="#d8d2c4" stroke-width="${2 * meia}" stroke-linecap="square"/>`)
    }
    for (const p of map.props.filter((p) => dentro(p) && !DE_CHAO.has(p.mobilia))) {
      const ruim = r.porObjeto.get(p.id)
      const cor = ruim ? '#ff2d2d' : '#9fb7c9'
      out.push(`<polygon points="${cantos(p).map((c) => `${c.x},${c.y}`).join(' ')}" fill="${cor}" fill-opacity="${ruim ? 0.45 : 0.35}" stroke="${cor}" stroke-width="${ruim ? 3 : 1.5}"/>`)
      out.push(`<text x="${p.x}" y="${p.y + 4}" font-size="11" text-anchor="middle" fill="#fff">${(p.mobilia || 'img').slice(0, 14)}</text>`)
      if (ruim) out.push(`<text x="${p.x}" y="${p.y + 17}" font-size="10" text-anchor="middle" fill="#ffd0d0">${[...new Set(ruim.map((a) => a.problema))].join(', ')}</text>`)
    }
    const titulo = `${r.nome} · sala ${sala.room?.name || salaId} · ${Math.round((W - 2 * g) / g)}x${Math.round((H - 2 * g) / g)} casas`
    blocos.push(`<figure><figcaption>${titulo}</figcaption><svg viewBox="${x0} ${y0} ${W} ${H}" width="${Math.min(1500, W)}" style="max-height:640px">${out.join('')}</svg></figure>`)
  }
  const html = `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Objetos mal postos</title><style>body{margin:0;padding:16px;background:#15120f;color:#eee;font:14px system-ui;display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}figure{margin:0}figcaption{margin-bottom:6px}.leg{width:100%}</style><div class="leg">Vermelho = objeto com problema (texto embaixo). Azul = sem problema. Laranja = porta e a zona do arco (tracejado, raio de 1 folha). Faixa clara = parede na espessura conferida.</div>${blocos.join('')}</html>`
  fs.writeFileSync(saida, html)
}

// ---------- geração dos mapas de prova (o arranjo de verdade, empacotado pelo esbuild do repo) ----------
function gerar(pasta, espessura) {
  const esbuild = require(require.resolve('esbuild', { paths: [path.join(RAIZ, 'client')] }))
  // --espessura thin|medium|thick (19/12, o conserto): as paredes sem porta ganham madeira com corpo de 12/20/32 px
  // ANTES do mobiliar, então o arranjo vê a parede que a conferência mede. Sem a opção, a linha de antes.
  const entrada = `
import { mobiliarSala } from './aplicar'
import { salaDeProva as salaDeProvaCru, salaSorteada as salaSorteadaCru, retangulo } from './salasDeProva.fixture'
const ESPESSURA: any = ${JSON.stringify(espessura || null)}
const comCorpo = (s: any) => ESPESSURA === null ? s : { ...s, mapa: { ...s.mapa, walls: s.mapa.walls.map((w: any) => w.door ? w : { ...w, material: 'madeira', thickness: ESPESSURA }) } }
const salaDeProva = (f: any) => comCorpo(salaDeProvaCru(f))
const salaSorteada = (n: number) => comCorpo(salaSorteadaCru(n))
const CASOS = [
  ['quarto', [1, 2, 3, 4, 5, 6]], ['taverna', [1, 2, 3, 4, 5, 6]], ['deposito', [1, 2, 3, 4, 5, 6]], ['loja', [1, 2, 3]],
  ['cozinha', [1, 2, 3]], ['sala', [1, 2, 3]],
]
const SALAS_FIXAS = [
  ['casa 31x15', retangulo(31, 15), [{ aresta: 2, casa: 15 }]],
  ['casa 13x19', retangulo(13, 19), [{ aresta: 3, casa: 9 }]],
  ['salao 14x10', retangulo(14, 10), [{ aresta: 2, casa: 6 }, { aresta: 1, casa: 2 }]],
  ['casa 31,25x15,13 (a da Vila)', retangulo(31.25, 15.13), [{ aresta: 2, casa: 15 }]],
]
const saida: Record<string, unknown> = {}
let n = 0
const novoId = () => 'm' + (n++)
function juntar(nome: string, partes: { mapa: any, salaId: string }[]) {
  const map: any = { name: nome, grid: 64, regions: [], walls: [], props: [] }
  let dx = 0
  partes.forEach((p, k) => {
    const xs = p.mapa.regions[0].points.map((q: any) => q.x)
    const desl = dx - Math.min(...xs) + 64
    const mv = (q: any) => ({ ...q, x: q.x + desl })
    map.regions.push({ ...p.mapa.regions[0], id: nome + '-' + k, points: p.mapa.regions[0].points.map(mv), room: { ...p.mapa.regions[0].room } })
    for (const w of p.mapa.walls) map.walls.push({ ...w, id: nome + '-' + k + '-' + w.id, x1: w.x1 + desl, x2: w.x2 + desl })
    for (const o of p.mapa.props) map.props.push({ ...o, x: o.x + desl })
    dx = Math.max(...map.regions[k].points.map((q: any) => q.x)) + 128
  })
  return map
}
for (const [modelo, vezes] of CASOS as [string, number[]][]) {
  const partes: any[] = []
  for (let s = 1; s <= 8; s += 1) {
    const sala = salaSorteada(s * 3 + modelo.length)
    const vez = vezes[(s - 1) % vezes.length]
    const r = mobiliarSala({ ...sala.mapa, tokens: [], pins: [], markers: [], drawings: [], stairs: [], lights: [] } as any, { salaId: sala.salaId, modeloId: modelo === 'sala' ? 'salaDeEstar' : modelo, modo: 'trocar', vez }, novoId)
    partes.push({ mapa: r.map, salaId: sala.salaId, faltou: r.faltou.length, recusa: r.recusa })
  }
  saida['prova-' + modelo] = juntar('prova-' + modelo, partes)
}
for (const modelo of ['casaInteira', 'taverna', 'deposito', 'quarto']) {
  const partes: any[] = []
  for (const [nome, pontos, portas] of SALAS_FIXAS as any[]) for (const vez of [1, 2]) {
    const sala = salaDeProva({ nome, pontos, portas })
    const r = mobiliarSala({ ...sala.mapa, tokens: [], pins: [], markers: [], drawings: [], stairs: [], lights: [] } as any, { salaId: sala.salaId, modeloId: modelo, modo: 'trocar', vez }, novoId)
    partes.push({ mapa: r.map, salaId: sala.salaId })
  }
  saida['grande-' + modelo] = juntar('grande-' + modelo, partes)
}
;(globalThis as any).__saida = saida
`
  const r = esbuild.buildSync({ stdin: { contents: entrada, resolveDir: path.join(RAIZ, 'client', 'src', 'regras', 'interior'), loader: 'ts', sourcefile: 'gerar.ts' }, bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'error', loader: { '.png': 'empty', '.css': 'empty', '.svg': 'empty' } })
  const codigo = r.outputFiles[0].text
  const m = { exports: {} }
  new Function('module', 'exports', 'require', codigo)(m, m.exports, require)
  fs.mkdirSync(pasta, { recursive: true })
  const saida = globalThis.__saida
  for (const [nome, mapa] of Object.entries(saida)) fs.writeFileSync(path.join(pasta, nome + '.json'), JSON.stringify(mapa))
  console.log(`gerados ${Object.keys(saida).length} mapas em ${pasta}`)
}

// ---------- linha de comando ----------
function arquivos(alvo) {
  const st = fs.statSync(alvo)
  if (st.isFile()) return [alvo]
  const out = []
  for (const n of fs.readdirSync(alvo)) {
    const p = path.join(alvo, n)
    if (fs.statSync(p).isDirectory()) out.push(...arquivos(p))
    else if (n.endsWith('.json')) out.push(p)
  }
  return out
}

function principal() {
  const args = process.argv.slice(2)
  const pegar = (f) => { const i = args.indexOf(f); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v }
  const gerarEm = pegar('--gerar')
  const espessura = pegar('--espessura')
  if (gerarEm) return gerar(path.resolve(gerarEm), espessura)
  const jsonSaida = pegar('--json')
  const figuraSaida = pegar('--figura')
  const salasFig = pegar('--salas')
  const paredeMt = args.includes('--parede-mt')
  const alvos = args.filter((a) => !a.startsWith('--'))
  const resultados = []
  for (const alvo of alvos) for (const arq of arquivos(alvo)) {
    let map
    try { map = JSON.parse(fs.readFileSync(arq, 'utf8')) } catch { continue }
    if (!map || !Array.isArray(map.props) || !Array.isArray(map.walls)) continue
    const nome = map.name ? `${map.name} (${path.basename(path.dirname(arq))}/${path.basename(arq)})` : arq
    const r = conferirMapa(map, { nome, paredeMt })
    r.paredeMt = paredeMt
    resultados.push(r)
  }
  const PROBLEMAS = ['dentro-da-parede', 'cruza-parede', 'na-porta', 'sobre-outro', 'fora-de-sala', 'vaza-da-sala', 'solto-no-meio', 'quase-encostado']
  console.log(`parede: ${paredeMt ? 'toda de material médio (20 px + contorno)' : 'a do arquivo'}`)
  console.log(['mapa', 'objetos', 'chão', 'presos', 'c/ problema', ...PROBLEMAS].join(' | '))
  const total = {}
  let tObj = 0
  let tRuim = 0
  for (const r of resultados) {
    const firmes = r.objetos - r.deChao
    tObj += r.objetos
    tRuim += r.objetosComProblema
    for (const k of PROBLEMAS) total[k] = (total[k] || 0) + (r.contagem[k] || 0)
    console.log([r.nome.slice(0, 60), r.objetos, r.deChao, r.presos, `${r.objetosComProblema} (${firmes ? Math.round((100 * r.objetosComProblema) / r.objetos) : 0}%)`, ...PROBLEMAS.map((k) => r.contagem[k] || 0)].join(' | '))
  }
  console.log(['TOTAL', tObj, '', '', tRuim, ...PROBLEMAS.map((k) => total[k] || 0)].join(' | '))
  const graves = resultados.flatMap((r) => r.achados).filter((a) => a.problema !== 'fora-de-sala' && a.problema !== 'solto-no-meio' && a.problema !== 'quase-encostado')
  const peso = { 'cruza-parede': 3, 'dentro-da-parede': 2, 'sobre-outro': 1.5, 'na-porta': 1, 'vaza-da-sala': 1 }
  graves.sort((a, b) => b.px * peso[b.problema] - a.px * peso[a.problema])
  console.log('\n5 piores:')
  const vistos = new Set()
  for (const a of graves) {
    if (vistos.has(a.mapa + a.id) || vistos.size >= 5) continue
    vistos.add(a.mapa + a.id)
    console.log(`- ${a.problema} ${a.px} px (${a.casas} casa) | ${a.tipo} ${a.w}x${a.h} giro ${a.giro} | centro (${a.centro.x}, ${a.centro.y}) = casa (${a.casa.x}, ${a.casa.y}) | ${a.mapa}${a.comTipo ? ' | com ' + a.comTipo : ''}${a.meiaParede !== undefined ? ' | meia parede ' + a.meiaParede + ' px' : ''}`)
  }
  if (jsonSaida) fs.writeFileSync(jsonSaida, JSON.stringify(resultados.map(({ map, porObjeto, ...r }) => r), null, 1))
  if (figuraSaida) {
    let pedidas = []
    if (salasFig) {
      for (const id of salasFig.split(',')) {
        const r = resultados.find((x) => x.map.regions.some((s) => s.id === id))
        if (r) pedidas.push({ r, salaId: id })
      }
    } else {
      const porSala = []
      for (const r of resultados) {
        const n = {}
        for (const p of r.map.props) if (p.__sala && r.porObjeto.has(p.id)) n[p.__sala] = (n[p.__sala] || 0) + 1
        for (const [salaId, k] of Object.entries(n)) porSala.push({ r, salaId, k })
      }
      pedidas = porSala.sort((a, b) => b.k - a.k).slice(0, 2)
    }
    figura(resultados, pedidas, figuraSaida)
    console.log(`\nfigura: ${figuraSaida} (${pedidas.map((p) => p.salaId).join(', ')})`)
  }
}

principal()
