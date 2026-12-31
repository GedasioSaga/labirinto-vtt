/** A RECEITA INTEIRA numa linha: a semente e as escolhas em palavras e, se ele desenhou ou mudou nomes, o resto num código no fim. */
import { lerReceita, receitaEmTexto } from './escolhas.js'
import { entre, repartir } from './base.js'

const MARCA = 'mao='
const DO_MESTRE = ['gestos', 'nomes', 'reinos', 'pecas', 'segredos', 'notas', 'conhecido', 'grupo', 'dias', 'ligas']
const vazio = (v) => v === null || v === undefined || v === 0 || (Array.isArray(v) ? v.length === 0 : typeof v === 'object' && Object.keys(v).length === 0)

/** O traço da mão perde os pontos que ninguém vê: metade do tamanho, mesmo desenho. */
export const enxugar = (pts, passo = 7) => (pts.length < 6 ? pts : [...repartir(new Float32Array(pts), passo)]).map((v) => Math.round(v * 2) / 2)

export function guardar(estado) {
  const linha = receitaEmTexto(estado), resto = {}
  for (const id of DO_MESTRE) if (!vazio(estado[id])) resto[id] = estado[id]
  if (vazio(resto)) return linha
  let b = ''
  for (const v of new TextEncoder().encode(JSON.stringify(resto))) b += String.fromCharCode(v)
  return `${linha} ${MARCA}${btoa(b).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}`
}
export function abrir(texto, estilos) {
  const partes = texto.trim().split(/\s+/), i = partes.findIndex((p) => p.startsWith(MARCA)), codigo = i >= 0 ? partes.splice(i, 1)[0].slice(MARCA.length) : ''
  const lida = lerReceita(partes.join(' '), estilos)
  if (lida.erro || !codigo) return lida
  try {
    const b = atob(codigo.replaceAll('-', '+').replaceAll('_', '/')), dados = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)))), resto = {}
    for (const id of DO_MESTRE) if (id in dados && typeof dados[id] === typeof PADRAO[id] && Array.isArray(dados[id]) === Array.isArray(PADRAO[id])) resto[id] = dados[id]
    if (resto.gestos) resto.gestos = resto.gestos.filter(serve)
    return { ...lida, ...resto }
  } catch { return { erro: 'O fim da receita, onde fica o desenho à mão, veio cortado. Copie a linha inteira de novo.' } }
}
const PADRAO = { gestos: [], nomes: {}, reinos: {}, pecas: {}, segredos: {}, notas: {}, conhecido: [], grupo: {}, dias: 0, ligas: {} }
/** Receita colada de fora não derruba a página: gesto sem número certo fica de fora. */
const serve = (g) => g && typeof g.tipo === 'string' && [g.x, g.y, g.raio, g.largura, g.altura].every((v) => v === undefined || Number.isFinite(v)) && (g.pts === undefined || (Array.isArray(g.pts) && g.pts.length >= 2 && g.pts.length % 2 === 0 && g.pts.every((v) => Number.isFinite(v) && v === entre(v, -500, 3000))))
