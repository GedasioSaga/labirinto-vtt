/**
 * A CARA DE CADA CASA: telhado, cor e andares, sorteados pela semente dela e pelo jeito da zona. Vai gravada na casa, por
 * isso mover não troca o telhado, e o que ele escolheu à mão fica.
 */
import { sorte } from '../../cidades/fonte/contas.js'
import { ESTILOS, LOJAS, LOJAS_DO_USO, ZONAS, paletaPadrao } from './catalogo.js'

const daRoleta = (pesos, h) => {
  const itens = Object.entries(pesos)
  let resta = h * itens.reduce((s, [, p]) => s + p, 0)
  for (const [id, p] of itens) {
    resta -= p
    if (resta <= 0) return id
  }
  return itens[0][0]
}

/** `zona`: `{ tipo, estilo, cores, andares, verde }`. */
export function vestirCasa(zona, { w, d, semente, andares, telhado }) {
  const q = (k) => sorte(semente, 31, k)
  const estilo = ESTILOS[zona.estilo] || ESTILOS.medieval
  const cores = estilo.cores[zona.cores] || estilo.cores[paletaPadrao(zona.estilo)]
  const [material, cor] = cores[1][Math.floor(q(1) * cores[1].length)]
  const uso = ZONAS[zona.tipo]
  const [menos, mais] = zona.andares || uso.andares
  const altos = andares || Math.round(menos + q(2) * (mais - menos))
  return { ...(zona.verde === undefined ? null : { verde: zona.verde }), andares: zona.estilo === 'moderno' && !andares ? Math.min(12, 1 + Math.round(altos * (1 + q(6) * 2.4))) : altos, telhado: telhadoDe(telhado || formaDoUso(zona, estilo, w, d, q), { material, cor, w, d, q, uso: zona.tipo, parede: cores[2] }) }
}

function formaDoUso(zona, estilo, w, d, q) {
  if (zona.tipo === 'nobre' && w >= 12 && (zona.estilo === 'medieval' || zona.estilo === 'imperio') && q(3) < 0.75) return 'patio'
  if (zona.tipo === 'porto' && zona.estilo === 'costeiro') return 'abobada'
  if (zona.tipo === 'porto' || zona.tipo === 'oficina') return zona.estilo === 'moderno' ? 'laje' : zona.estilo === 'costeiro' ? 'cubo' : 'duas'
  if (zona.tipo === 'templo') return zona.estilo === 'costeiro' ? 'cupula' : zona.estilo === 'moderno' ? 'laje' : 'quatro'
  if (zona.estilo === 'imperio' && zona.cores === 'oriental') return 'curvo'
  if (zona.estilo === 'imperio' && zona.cores === 'deserto') return 'terraco'
  return daRoleta(estilo.formas, q(4))
}

/** Quem é o dono de cada forma: a telha de barro não veste uma cúpula. */
const MATERIAL_DA_FORMA = { curvo: 'curva', terraco: 'terraco', cubo: 'cal', cupula: 'cal', cone: 'cal', abobada: 'cal', laje: 'laje' }
const DE_TELHA = ['telhas', 'ardosia', 'tabuinhas', 'palha']

export function telhadoDe(forma, { material, cor, w, d, q = () => 0.5, uso, parede }) {
  const comprido = d > w
  const quaseQuadrada = Math.abs(w - d) <= 1
  const daForma = MATERIAL_DA_FORMA[forma]
  return {
    forma, cor, material: daForma || (DE_TELHA.includes(material) || (forma === 'patio' && material !== 'cal' && material !== 'laje') ? material : 'telhas'),
    atraves: forma === 'patio' ? false : q(5) < (quaseQuadrada ? 0.5 : 0.1) ? !comprido : comprido,
    chamine: uso !== 'porto' && uso !== 'templo' && q(7) < (uso === 'oficina' ? 0.95 : 0.42),
    mansarda: w * d >= 40 && uso !== 'porto' && q(8) < 0.4,
    ...(parede ? { parede } : null), h: Math.floor(q(9) * 1e6),
  }
}

/** Trocar a forma ou a cor à mão, sem mexer no resto. */
export function trocarTelhado(casa, partes) {
  const antes = casa.telhado
  const forma = partes.forma || antes.forma
  const novo = { ...antes, ...partes }
  const daForma = MATERIAL_DA_FORMA[forma]
  novo.material = daForma || (DE_TELHA.includes(novo.material) ? novo.material : 'telhas')
  if (daForma === 'cal' && !novo.parede) novo.parede = [237, 232, 221]
  return novo
}

const NOMES = { simples: 'a casa', densas: 'o sobrado', nobre: 'o casarão', comercio: 'a loja', oficina: 'a oficina', porto: 'o armazém', templo: 'o templo' }
const comMaiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)
/** O que funciona na casa: o que ele escolheu (`''` é nada) ou o sorteio dela. */
export function lojaDaCasa(casa) {
  if (casa.loja !== undefined) return casa.loja || null
  const lista = LOJAS_DO_USO[casa.uso]
  return lista ? lista[Math.floor(sorte(casa.semente, 47) * lista.length)] : null
}
/** Como a tela chama uma casa: o nome que ele deu, ou o que ela é. */
export function nomeDaCasa(casa) {
  const loja = LOJAS[lojaDaCasa(casa)]
  return casa.nome || comMaiuscula(loja ? `${loja[0]} ${loja[1].toLowerCase()}` : NOMES[casa.uso] || 'a casa')
}
export function tituloDaCasa(casa) {
  const loja = LOJAS[lojaDaCasa(casa)]
  return casa.nome || (loja ? loja[1] : comMaiuscula((NOMES[casa.uso] || 'a casa').slice(2)))
}
