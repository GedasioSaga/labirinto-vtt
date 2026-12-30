/**
 * A VIDA DA CAPITAL fora dos monumentos: a avenida com árvores em fila, estátuas, estandartes e arcos do triunfo, os
 * marcos da estrada, o aqueduto de pé e a árvore de cada terra. Nada daqui se grava.
 */
import { aguaEm, campoDoEstado } from '../agua.js'
import { caixaDosPontos, comprimento, dentroDoContorno, medirLinha, pontoMaisPerto, sorte } from '../contas.js'
import { tracosDaMuralha } from '../muralha.js'
import { linhaDaRua } from '../ruas.js'
import { LARGURA_DO_AQUEDUTO, lancesDoAqueduto, pilaresDoAqueduto } from './aqueduto.js'
import { TINTAS, imperioDe } from './estilos.js'
import { criarCanteiro, desbotada, partesDoMonumento } from './obras.js'
import { arcoDoTriunfo } from './obrasClassicas.js'
import { portalDeHonra } from './obrasOrientais.js'

/** A cada tantos quadrados de avenida, um lugar de árvore de cada lado; a cada tantos lugares, uma estátua. */
const [CADA_ARVORE, CADA_ESTATUA] = [5.2, 4]
/** Onde, na avenida principal, cada arco quer ficar (0 = fora da cidade, 1 = no palácio). */
const ARCOS = [0.4, 0.66, 0.88]
const CADA_MARCO = 17
const [ALTO_DO_AQUEDUTO, VAO_DO_ARCO] = [8, 5.6]

/** A copa que cresce nesta terra; `null` deixa a de sempre. */
export function arvoreDoImperio(estado, x, y, raio, h) {
  const { estilo } = imperioDe(estado)
  const s = sorte(431, Math.round(x * 4), Math.round(y * 4))
  if (estilo === 'deserto') return s < 0.8 ? { peca: h < 0.5 ? 'palmeira0' : 'palmeira1', tam: Math.min(1.15, 0.7 + raio * 0.2) } : null
  const parte = estilo === 'classico' ? 0.34 : 0.3
  return s < parte ? { peca: `pinheiro${Math.floor(h * 4)}`, tam: Math.min(1.1, 0.5 + raio * 0.22) } : null
}

const avenidas = new WeakMap()
/** Os lugares da avenida que não atrapalham cruzamento, portão, ponte nem aqueduto. Só muda quando o chão muda. */
function lugaresDaAvenida(estado) {
  const campo = campoDoEstado(estado)
  const antes = avenidas.get(estado.ruas)
  if (antes && antes.muralhas === estado.muralhas && antes.campo === campo && antes.aquedutos === estado.aquedutos) return antes.lugares
  const daVia = estado.ruas.filter((r) => r.avenida)
  const outras = estado.ruas.filter((r) => !r.beco).map((r) => ({ r, linha: linhaDaRua(r), caixa: caixaDosPontos(linhaDaRua(r), r.largura / 2 + 8) }))
  const muros = estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m))
  const livre = (rua, x, y, folga) => !(campo && aguaEm(campo, x, y) > -1.4 - folga)
    && !outras.some(({ r, linha, caixa }) => r !== rua && x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3] && pontoMaisPerto(linha, x, y).d < r.largura / 2 + 0.5 + folga)
    && !muros.some((l) => pontoMaisPerto(l, x, y).d < 4.5 + folga) && !estado.aquedutos.some((a) => pontoMaisPerto(a.p, x, y).d < 2 + folga)
  const lugares = { arcos: [], beira: [] }
  for (const [i, rua] of daVia.entries()) {
    const medida = medirLinha(linhaDaRua(rua))
    // A rua que ele transformou em avenida pode fazer curva: o rumo é o de cada lugar.
    const rumoEm = (s) => {
      const [a, b] = [medida.em(Math.max(0, s - 1)), medida.em(Math.min(medida.total, s + 1))]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    }
    if (i === 0) {
      for (const onde of ARCOS) {
        for (let k = 0; k < 30; k += 1) {
          const s = medida.total * onde + (k % 2 ? 1 : -1) * k * 0.8
          const [x, y] = medida.em(s)
          if (!livre(rua, x, y, 2.4) || lugares.arcos.some((v) => comprimento(v.x - x, v.y - y) < 24)) continue
          const [ux, uy] = rumoEm(s)
          lugares.arcos.push({ tipo: 'arco', x, y, giro: Math.atan2(uy, ux) + Math.PI / 2, w: 1, d: 1 })
          break
        }
      }
    }
    const beira = rua.largura / 2 - 1.15
    for (let s = 3, k = 0; s < medida.total - 4; s += CADA_ARVORE, k += 1) {
      const [[x, y], [ux, uy]] = [medida.em(s), rumoEm(s)]
      for (const lado of [1, -1]) {
        const [px, py] = [x - uy * lado * beira, y + ux * lado * beira]
        if (livre(rua, px, py, 0) && !lugares.arcos.some((v) => comprimento(v.x - x, v.y - y) < 4)) lugares.beira.push({ x: px, y: py, k, larga: rua.largura > 8 })
      }
    }
  }
  avenidas.set(estado.ruas, { muralhas: estado.muralhas, campo, aquedutos: estado.aquedutos, lugares })
  return lugares
}

/** As peças que vão com o quintal: as de cada monumento, e a árvore e a estátua da avenida. */
export function vidaDoImperio(estado, por) {
  const E = imperioDe(estado)
  const { estilo, mata, riqueza } = E
  for (const m of estado.monumentos) for (const p of partesDoMonumento(m, E).pecas) por(p.peca, p.x, p.y, p.giro, p.tam)
  const daRua = { classico: 'pinheiro1', oriental: 'copa2', deserto: 'palmeira0' }[estilo]
  for (const { x, y, k, larga } of lugaresDaAvenida(estado).beira) {
    const q = sorte(433, Math.round(x), Math.round(y))
    if (larga && k % CADA_ESTATUA === 0) {
      if (q < 0.3 + riqueza) por('estatua', x, y, 0, 1.05)
      else por('moita1', x, y, 0, 0.8)
    } else if (q < mata * 1.9) por(daRua, x, y, 0, { classico: 0.86, oriental: 0.95, deserto: 1.05 }[estilo])
  }
}

const guardadas = new WeakMap()
/** Os corpos que não são de monumento nenhum: aqueduto, arcos, estandartes e marcos de estrada. */
function corposDaCidade(estado, E) {
  const chave = [E.estilo, E.riqueza, E.bandeiras, E.bandeira].join('|')
  const antes = guardadas.get(estado.ruas)
  if (antes && antes.chave === chave && antes.aquedutos === estado.aquedutos && antes.muralhas === estado.muralhas && antes.agua === estado.agua) return antes.corpos
  const claro = desbotada(TINTAS[E.estilo].cais, E.riqueza)
  const tom = claro.map((v) => v * 0.9)
  const corpos = []
  for (const a of estado.aquedutos) {
    for (const p of pilaresDoAqueduto(estado, a)) corpos.push({ f: 0, x: p.x, y: p.y, giro: p.giro, w: 1.5, d: LARGURA_DO_AQUEDUTO + 0.7, z0: 0, z1: ALTO_DO_AQUEDUTO - 0.6, topo: 'plano', tom })
    for (const l of lancesDoAqueduto(estado, a)) corpos.push({ f: 0, x: l.x, y: l.y, giro: l.giro, w: l.comprido, d: LARGURA_DO_AQUEDUTO, z0: VAO_DO_ARCO, z1: ALTO_DO_AQUEDUTO, topo: 'aqueduto', tom: claro })
  }
  const { arcos, beira } = lugaresDaAvenida(estado)
  for (const m of arcos) {
    const k = criarCanteiro(m, E)
    if (E.estilo === 'oriental') portalDeHonra(k, 0, 0, 10.4, 8)
    else arcoDoTriunfo(k, 0, 0, 10.4, 3.4)
    corpos.push(...k.corpos)
  }
  for (const { x, y, k: vez } of beira) if (vez % CADA_ESTATUA === 2) {
    const k = criarCanteiro({ tipo: 'estandarte', x, y, giro: 0, w: 1, d: 1 }, E)
    k.estandarte(0, 0, 6)
    corpos.push(...k.corpos)
  }
  // O marco de pedra a cada tanto de estrada, do lado de fora de todos os muros.
  const deFora = estado.muralhas.map((m) => m.p)
  for (const r of estado.ruas.filter((v) => !v.beco && v.largura > 5)) {
    const medida = medirLinha(r.p)
    for (let s = 6; s < medida.total; s += CADA_MARCO) {
      const [[x, y], [bx, by]] = [medida.em(s), medida.em(Math.min(medida.total, s + 1))]
      if (!deFora.length || deFora.some((p) => dentroDoContorno(p, x, y))) continue
      const giro = Math.atan2(by - y, bx - x)
      corpos.push({ f: 0, x: x - Math.sin(giro) * (r.largura / 2 + 0.7), y: y + Math.cos(giro) * (r.largura / 2 + 0.7), giro, w: 0.9, d: 0.8, z0: 0, z1: 3, topo: 'plano', tom: claro })
    }
  }
  guardadas.set(estado.ruas, { chave, aquedutos: estado.aquedutos, muralhas: estado.muralhas, agua: estado.agua, corpos })
  return corpos
}

/** O que a cena ganha por ser do império. */
export function cenaDoImperio(estado) {
  const E = imperioDe(estado)
  const partes = estado.monumentos.map((m) => partesDoMonumento(m, E))
  return { corpos: [...partes.flatMap((p) => p.corpos), ...corposDaCidade(estado, E)], pisos: partes.flatMap((p) => p.pisos), imperio: tintasDaCena(E) }
}
/** As tintas do estilo, já com a idade: é tudo o que a tela da jogadora sabe da cidade inteira. */
export const tintasDaCena = ({ estilo, riqueza }) => ({ estilo, riqueza, seco: estilo === 'deserto', muro: desbotada(TINTAS[estilo].muro, riqueza), cais: desbotada(TINTAS[estilo].cais, riqueza), tintas: Object.fromEntries(Object.entries(TINTAS[estilo]).map(([k, v]) => [k, desbotada(v, riqueza)])) })
