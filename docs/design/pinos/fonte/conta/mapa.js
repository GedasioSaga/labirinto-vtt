// O MAPA DO MESTRE: cravar, mudar, apagar, ligar em caminho. Cada função devolve um mapa novo e guarda o que não mudou; o velho serve ao desfazer.
import { CAMADAS, INTENCOES } from './intencoes.js'
import { ALTURA, LARGURA } from './cenas.js'
import { pinoDoModelo, regrasDoModelo } from './regras.js'

export const TAMANHOS = { min: 0.6, max: 2.2, padrao: 1 }
/** O que "copiar o estilo" leva: a cara do pino, nunca o que está escrito nele. */
export const DO_ESTILO = ['forma', 'cor', 'material', 'icone', 'tamanho', 'nomeNoMapa', 'sombra', 'movimento']
export const CORES_DE_TRILHA = ['#b4473d', '#d59a3a', '#4f8f7a', '#5d7fb4', '#8d62a5']

export const criarMapa = () => ({ pinos: {}, ordem: [], proximo: 1, camadas: CAMADAS.map((c) => ({ ...c, ligada: true, paraEles: true })), trilhas: [], favoritos: [], meus: [], ultimo: null })
const limitar = (v, a, b) => Math.min(b, Math.max(a, v))
const casas = (x, y) => ({ x: Math.round(limitar(x, 0.3, LARGURA - 0.3) * 100) / 100, y: Math.round(limitar(y, 0.3, ALTURA - 0.3) * 100) / 100 })

/** O pino que nasce de uma intenção (ou de um "meu pino", que começa por "meu:"). */
export function moldeDe(mapa, qual) {
  const meu = qual.startsWith('meu:') ? mapa.meus.find((m) => `meu:${m.id}` === qual) : null
  if (meu) return structuredClone(meu.molde)
  const i = INTENCOES[qual] ?? INTENCOES.algo
  const intencao = INTENCOES[qual] ? qual : 'algo'
  return {
    intencao, nome: '', nomeMeu: '', texto: '', imagem: null, naCabeca: false,
    forma: i.forma, cor: i.cor, material: i.material, icone: i.icone, tamanho: 1, nomeNoMapa: true, sombra: true, movimento: true,
    camada: i.camada, regras: i.modelo ? regrasDoModelo(i.modelo) : [],
    quem: { modo: intencao === 'nota' ? 'mestre' : 'todos', pessoas: [], tem: '' }, escondido: false, acharA: 2, depois: 'fica', tranca: null, preso: false,
    ...pinoDoModelo(i.modelo),
  }
}
export function cravar(mapa, qual, cena, x, y, extra = {}) {
  const id = `p${mapa.proximo}`
  const pino = { ...moldeDe(mapa, qual), ...extra, id, cena, ...casas(x, y) }
  return { mapa: { ...mapa, proximo: mapa.proximo + 1, ultimo: qual, ordem: [...mapa.ordem, id], pinos: { ...mapa.pinos, [id]: pino } }, id }
}
/** Muda um ou vários. `mudanca` é um pedaço do pino ou uma função que o devolve. */
export function mudar(mapa, ids, mudanca) {
  const pinos = { ...mapa.pinos }
  for (const id of ids) { const p = pinos[id]; if (p) pinos[id] = { ...p, ...(typeof mudanca === 'function' ? mudanca(p) : mudanca) } }
  return { ...mapa, pinos }
}
export const mover = (mapa, ids, dx, dy) => mudar(mapa, ids.filter((id) => !mapa.pinos[id]?.preso), (p) => casas(p.x + dx, p.y + dy))
export function apagar(mapa, ids) {
  const fora = new Set(ids)
  const pinos = Object.fromEntries(Object.entries(mapa.pinos).filter(([id]) => !fora.has(id)))
  return { ...mapa, pinos, ordem: mapa.ordem.filter((id) => !fora.has(id)), trilhas: mapa.trilhas.map((t) => ({ ...t, pinos: t.pinos.filter((id) => !fora.has(id)) })) }
}
export const estiloDe = (pino) => Object.fromEntries(DO_ESTILO.map((k) => [k, pino[k]]))
export function duplicar(mapa, id, cena, x, y) { const { id: _id, cena: _cena, x: _x, y: _y, ...resto } = mapa.pinos[id]; return cravar({ ...mapa }, resto.intencao, cena, x, y, structuredClone(resto)) }

export const mudarCamada = (mapa, id, pedaco) => ({ ...mapa, camadas: mapa.camadas.map((c) => (c.id === id ? { ...c, ...pedaco } : c)) })
export const favoritar = (mapa, qual) => ({ ...mapa, favoritos: mapa.favoritos.includes(qual) ? mapa.favoritos.filter((f) => f !== qual) : [...mapa.favoritos, qual] })
/** Guarda a cara e o comportamento de um pino como um molde do mestre, sem o texto nem a imagem daquele lugar. */
export function guardarMeu(mapa, id, nome) {
  const { id: _id, cena: _c, x: _x, y: _y, nome: _n, nomeMeu: _m, texto: _t, imagem: _i, ...resto } = mapa.pinos[id]
  const meu = { id: `m${mapa.proximo}`, nome, molde: { ...structuredClone(resto), nome: '', nomeMeu: '', texto: '', imagem: null, naCabeca: false } }
  return { ...mapa, proximo: mapa.proximo + 1, meus: [...mapa.meus, meu] }
}
export const tirarMeu = (mapa, id) => ({ ...mapa, meus: mapa.meus.filter((m) => m.id !== id), ultimo: mapa.ultimo === `meu:${id}` ? null : mapa.ultimo })

// ---------------------------------------------------------------- caminhos
export function novaTrilha(mapa, nome) {
  const id = `t${mapa.proximo}`
  return { mapa: { ...mapa, proximo: mapa.proximo + 1, trilhas: [...mapa.trilhas, { id, nome, cor: CORES_DE_TRILHA[mapa.trilhas.length % CORES_DE_TRILHA.length], pinos: [], mostrar: 'mestre' }] }, id }
}
export const mudarTrilha = (mapa, id, pedaco) => ({ ...mapa, trilhas: mapa.trilhas.map((t) => (t.id === id ? { ...t, ...pedaco } : t)) })
export const apagarTrilha = (mapa, id) => ({ ...mapa, trilhas: mapa.trilhas.filter((t) => t.id !== id) })
/** Põe o pino no fim do fio; se já está nele, tira. */
export const ligarNaTrilha = (mapa, id, pino) => ({ ...mapa, trilhas: mapa.trilhas.map((t) => (t.id !== id ? t : { ...t, pinos: t.pinos.includes(pino) ? t.pinos.filter((p) => p !== pino) : [...t.pinos, pino] })) })
/** O andar do grupo: passo feito é pino usado, resolvido ou lido por alguém. */
export function progresso({ mapa, jogo }, trilha) {
  const passos = trilha.pinos.filter((id) => mapa.pinos[id]).map((id) => ({ id, feito: Boolean(jogo.usados[id]) || (jogo.resolvidos[id] ?? []).length > 0 || (jogo.vistos[id] ?? []).length > 0 }))
  return { passos, feitos: passos.filter((p) => p.feito).length, total: passos.length, proximo: passos.find((p) => !p.feito)?.id ?? null }
}
