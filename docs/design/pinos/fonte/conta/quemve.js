// QUEM VÊ: a conta que decide se um pino chega a uma pessoa, e o RECORTE dela, que é tudo o que a tela da jogadora recebe. O segredo do mestre
// não sai daqui: nem texto, nem frase, nem o nome que só ele lê, nem quantos pinos faltam. O id vira apelido, para a numeração não contar nada.
import { CENAS, dentroDaCaixa } from './cenas.js'
import { misturar } from '../../../vendedor/fonte/conta/sorteio.js'

const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const areaFechada = (jogo, cena, x, y) => CENAS[cena].areas.find((a) => a.escondida && !jogo.areas[`${cena}.${a.id}`] && dentroDaCaixa(a.caixa, x, y)) ?? null

/** `null`: esta pessoa não recebe o pino. Senão: 'novo', 'visto', 'usado' ou 'lembranca'. */
export function estadoPara({ mapa, jogo }, pino, pessoa) {
  const eu = jogo.pessoas[pessoa]
  if (!eu || pino.quem.modo === 'mestre' || eu.cena !== pino.cena) return null
  if (mapa.camadas.find((c) => c.id === pino.camada)?.paraEles === false) return null
  if (pino.quem.modo === 'alguns' && !pino.quem.pessoas.includes(pessoa)) return null
  if (pino.quem.modo === 'tem' && !eu.tem.some((x) => igual(x, pino.quem.tem))) return null
  if (areaFechada(jogo, pino.cena, pino.x, pino.y)) return null
  if (pino.escondido && !(jogo.achados[pino.id] ?? []).includes(pessoa)) return null
  if (jogo.usados[pino.id]) { if (pino.depois === 'some') return null; if (pino.depois === 'lembranca') return 'lembranca'; return 'usado' }
  return (jogo.vistos[pino.id] ?? []).includes(pessoa) ? 'visto' : 'novo'
}

/** O que o mestre vê de relance. */
export function estadoDoMestre(mundo, pino) {
  const { jogo } = mundo
  const achado = jogo.achados[pino.id] ?? []
  return {
    soMeu: pino.quem.modo === 'mestre',
    escondido: pino.escondido && achado.length === 0,
    achadoPor: achado,
    vistoPor: jogo.vistos[pino.id] ?? [],
    usado: Boolean(jogo.usados[pino.id]),
    trancado: Boolean(pino.tranca) && !jogo.abertos[pino.id],
    chegaA: Object.keys(jogo.pessoas).filter((p) => estadoPara({ ...mundo, jogo: { ...jogo, pessoas: { ...jogo.pessoas, [p]: { ...jogo.pessoas[p], cena: pino.cena } } } }, pino, p) !== null),
  }
}
/** Uma palavra só, para o filtro e a lista. */
export function palavraDoEstado(e) { return e.usado ? 'usado' : e.trancado ? 'trancado' : e.soMeu ? 'meu' : e.escondido ? 'escondido' : e.vistoPor.length ? 'visto' : 'novo' }

export const apelido = (mundo, id, pessoa) => `v${misturar(mundo.semente, pessoa, id).toString(36)}`
/** De volta do apelido para o pino, só do lado do mestre. */
export const doApelido = (mundo, nome, pessoa) => mundo.mapa.ordem.find((id) => apelido(mundo, id, pessoa) === nome) ?? null

export function recorte(mundo, pessoa) {
  const { mapa, jogo } = mundo
  const { cena, x, y, cor, nome, tem } = jogo.pessoas[pessoa]
  const vistos = []
  for (const id of mapa.ordem) {
    const p = mapa.pinos[id]
    const estado = estadoPara(mundo, p, pessoa)
    if (estado === null) continue
    const k = apelido(mundo, id, pessoa)
    vistos.push({ id: k, x: p.x, y: p.y, forma: p.forma, cor: p.cor, material: p.material, icone: p.icone, tamanho: p.tamanho, foto: p.naCabeca ? p.imagem : null, nome: p.nomeNoMapa ? p.nome : '', sombra: p.sombra, movimento: p.movimento, estado, trancado: Boolean(p.tranca) && !jogo.abertos[id] && estado !== 'novo', nota: jogo.notas[`${pessoa}.${id}`] ?? '', resolvido: (jogo.resolvidos[id] ?? []).length > 0 })
  }
  // A ordem do mapa, e não a de quando o mestre cravou: a posição na lista não conta que algo nasceu no meio.
  vistos.sort((a, b) => a.y - b.y || a.x - b.x)
  const fios = mapa.trilhas.filter((t) => t.mostrar !== 'mestre').map((t) => {
    const chegam = t.pinos.filter((id) => mapa.pinos[id] && ['visto', 'usado', 'lembranca'].includes(estadoPara(mundo, mapa.pinos[id], pessoa)))
    const base = { nome: t.nome, cor: t.cor, pontos: chegam.map((id) => apelido(mundo, id, pessoa)) }
    return t.mostrar === 'conta' ? { ...base, total: t.pinos.length } : base
  }).filter((t) => t.pontos.length > 0)
  return {
    eu: { cena, x, y, cor, nome, tem }, cena,
    outros: Object.entries(jogo.pessoas).filter(([id, p]) => id !== pessoa && p.cena === cena).map(([, p]) => ({ x: p.x, y: p.y, cor: p.cor, nome: p.nome })),
    pinos: vistos, fios,
    portas: CENAS[cena].portas.filter((d) => !areaFechada(jogo, cena, d.x, d.y)).map((d) => ({ x: d.x, y: d.y, emPe: d.emPe, aberta: d.aberta || Boolean(jogo.portas[`${cena}.${d.id}`]) })),
    // Só o protótipo precisa disto: a cena é uma imagem pronta, e a página troca o pedaço fechado pela pintura sem o segredo. No programa, o que está
    // fechado simplesmente não é mandado.
    fechadas: CENAS[cena].areas.filter((a) => a.escondida && !jogo.areas[`${cena}.${a.id}`]).map((a) => a.id),
    diario: (jogo.diario[pessoa] ?? []).filter((id) => mapa.pinos[id]).map((id) => { const p = mapa.pinos[id]; return { nome: p.nome, texto: p.texto, nota: jogo.notas[`${pessoa}.${id}`] ?? '', icone: p.icone, cor: p.cor, cena: CENAS[p.cena].nome, resolvido: (jogo.resolvidos[id] ?? []).length > 0 } }),
  }
}
/** O cartão que abre na tela dela: só na hora em que abre, e só o que é dela. */
export function cartaoPara(mundo, id, pessoa) {
  const p = mundo.mapa.pinos[id]
  return { id: apelido(mundo, id, pessoa), nome: p.nome, texto: p.texto, imagem: p.imagem, forma: p.forma, cor: p.cor, material: p.material, icone: p.icone, nota: mundo.jogo.notas[`${pessoa}.${id}`] ?? '', resolvido: (mundo.jogo.resolvidos[id] ?? []).length > 0 }
}
