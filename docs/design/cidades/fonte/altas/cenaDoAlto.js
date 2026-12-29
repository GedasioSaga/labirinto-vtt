/**
 * O que a cena do alto leva além das outras: o campo de andares, ladeiras, escadarias, pontes, torres e as fachadas das
 * casas escavadas. Também diz que pedaço do mapa um gesto no relevo muda.
 */
import { caixaDosPontos, comprimento, sorte } from '../contas.js'
import { TAMANHO_DO_MARCO, ehEscavada, estaAberta, tamanhoDaCasa } from '../cidade.js'
import { partesDaRua } from '../ruas.js'
import { ROCHA, andaresDoEstado, andaresMudados, lerAndar } from './andares.js'
import { LARGURA_DA_FACHADA, portaDaEscavada, temFachada } from './escavadas.js'
import { luzesDaCaverna } from './luzDaCaverna.js'

/** A sombra de um penhasco vai longe: o que muda nele repinta até aqui. No mapa grande, visto inteiro, ela estica. */
const [ALCANCE_DA_SOMBRA, ALCANCE_NO_MAPA_GRANDE] = [20, 48]
const QUARTEIRAO = 12.8

const fachadas = new WeakMap()
/** A fachada de uma casa escavada fechada: a boca dela na parede, e só. A fundura da casa não vai: ninguém a vê de fora. */
function fachadaDaCasa(estado, casa) {
  const campo = andaresDoEstado(estado)
  const guardada = fachadas.get(casa)
  if (guardada && guardada.campo === campo) return guardada.fachada
  const [w] = tamanhoDaCasa(casa)
  const p = portaDaEscavada(estado, casa, tamanhoDaCasa(casa))
  const curto = (v) => Math.round(v * 100) / 100
  const fachada = { x: curto(p.x), y: curto(p.y), nx: curto(p.nx), ny: curto(p.ny), w: curto(w * LARGURA_DA_FACHADA), face: curto(p.face), jeito: Math.floor(sorte(232, Math.round(p.x * 4), Math.round(p.y * 4)) * 1000) }
  fachadas.set(casa, { campo, fachada })
  return fachada
}

/** Aberta, ela continua com a porta na parede; só a perde se o mestre cavou a rocha em volta. */
const fachadasDoEstado = (estado) => estado.casas.filter((c) => ehEscavada(c) && (!estaAberta(c) || temFachada(estado, c, tamanhoDaCasa(c)))).map((c) => fachadaDaCasa(estado, c))

const quedasFeitas = new WeakMap()
/** Onde o rio desce de um andar: o meio da cachoeira e o rumo dela, `[rx, ry]`. */
function quedasDagua(estado) {
  const campo = andaresDoEstado(estado)
  let quedas = quedasFeitas.get(campo)
  if (quedas) return quedas
  quedas = []
  for (const { p } of (estado.relevo.liquido || { formas: [] }).formas) {
    let antes = null
    for (let k = 1; k < p.length; k += 1) {
      const [dx, dy] = [p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]]
      const l = comprimento(dx, dy) || 1
      for (let t = 0; t < l; t += 0.5) {
        const [x, y] = [p[k - 1][0] + (dx / l) * t, p[k - 1][1] + (dy / l) * t]
        const { nivel } = lerAndar(campo, x, y)
        if (antes !== null && nivel !== antes && nivel < ROCHA && antes < ROCHA) quedas.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, rx: Math.round((dx / l) * 1000) / 1000, ry: Math.round((dy / l) * 1000) / 1000 })
        antes = nivel
      }
    }
  }
  quedasFeitas.set(campo, quedas)
  return quedas
}

export function relevoDaCena(estado, enfeites) {
  const partes = estado.ruas.map((r) => partesDaRua(estado, r))
  const relevo = {
    feitio: estado.relevo.feitio,
    campo: andaresDoEstado(estado),
    lances: partes.flatMap((p) => p.lances.map(({ tipo, linha, largura, queda }) => ({ tipo, linha, largura, queda }))),
    pontes: partes.flatMap((p) => p.pontes.map(({ tipo, linha, largura }) => ({ tipo, linha, largura }))),
    marcos: (estado.marcos || []).map(({ tipo, x, y, giro }) => ({ tipo, x, y, ...(giro === undefined ? null : { giro }) })),
    fachadas: fachadasDoEstado(estado),
    neve: estado.neve || 0,
    fundo: estado.fundo || 'agua',
    quedas: quedasDagua(estado),
  }
  return estado.relevo.feitio === 'caverna' ? { ...relevo, luzes: luzesDaCaverna(estado, relevo, enfeites) } : relevo
}

/** As caixas do que mudou no relevo entre duas cenas; `null` quando mudou o mapa inteiro. */
export function caixasDoAlto(antes, depois) {
  if (!antes || !depois || antes.feitio !== depois.feitio || antes.neve !== depois.neve || antes.fundo !== depois.fundo) return null
  const caixas = antes.campo === depois.campo ? [] : andaresMudados(antes.campo, depois.campo, QUARTEIRAO)
  if (!caixas) return null
  const sombra = depois.campo.passo < 1 ? ALCANCE_DA_SOMBRA : ALCANCE_NO_MAPA_GRANDE
  const crescida = caixas.map(([x0, y0, x1, y1]) => [x0 - 3, y0 - 3, x1 + sombra, y1 + sombra])
  const juntar = (lista, folga, cantos) => new Map(lista.map((v) => [JSON.stringify(v), caixaDosPontos(cantos(v), folga(v))]))
  const pares = [
    ['lances', (l) => l.largura / 2 + 4, (l) => l.linha],
    ['pontes', (p) => p.largura / 2 + 7, (p) => p.linha],
    ['marcos', (m) => TAMANHO_DO_MARCO[m.tipo] + 7, (m) => [[m.x, m.y]]],
    ['fachadas', (f) => f.w + 3, (f) => [[f.x, f.y]]],
    ['luzes', (l) => l.r + 1, (l) => [[l.x, l.y]]],
  ]
  for (const [nome, folga, cantos] of pares) {
    const [a, b] = [juntar(antes[nome] || [], folga, cantos), juntar(depois[nome] || [], folga, cantos)]
    for (const [k, caixa] of a) if (!b.has(k)) crescida.push(caixa)
    for (const [k, caixa] of b) if (!a.has(k)) crescida.push(caixa)
  }
  return crescida
}
