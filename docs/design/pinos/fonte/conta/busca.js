// ACHAR: a lista ao lado do mapa. A busca entende sem acento e no meio da palavra, e põe na frente o nome que começa pelo que se escreveu.
import { INTENCOES } from './intencoes.js'
import { estadoDoMestre, palavraDoEstado } from './quemve.js'

export const limpo = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const ESTADOS = { novo: 'Ninguém viu', visto: 'Visto', escondido: 'Escondido', trancado: 'Trancado', usado: 'Usado', meu: 'Só meu' }

export function procurar(mundo, { texto = '', cena = null, intencao = null, estado = null } = {}) {
  const palavras = limpo(texto).split(/\s+/).filter(Boolean)
  const achados = []
  for (const id of mundo.mapa.ordem) {
    const p = mundo.mapa.pinos[id]
    if ((cena && p.cena !== cena) || (intencao && p.intencao !== intencao)) continue
    if (estado && palavraDoEstado(estadoDoMestre(mundo, p)) !== estado) continue
    const [nome, resto] = [limpo(p.nome), limpo(`${p.nomeMeu} ${p.texto} ${INTENCOES[p.intencao].nome}`)]
    let peso = 0
    for (const q of palavras) { const e = nome.startsWith(q) ? 3 : nome.includes(` ${q}`) ? 2 : nome.includes(q) ? 1.5 : resto.includes(q) ? 0.5 : -Infinity; peso += e }
    if (peso >= 0) achados.push([peso, p])
  }
  return achados.sort((a, b) => b[0] - a[0] || a[1].nome.localeCompare(b[1].nome, 'pt-BR')).map(([, p]) => p)
}
