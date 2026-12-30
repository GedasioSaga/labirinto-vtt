// O LANCE À LUZ DA VELA: o leilão da casa e a disputa pelo último item são a mesma conta. A vela queima desde o último lance; quando
// apaga, leva quem deu o maior. O tempo vem de fora, em milissegundos, e assim o mesmo leilão se repete igual.
import { sorteio, misturar, entre, limitar } from './sorteio.js'

/** Outros compradores: o jeito de cada um diz quando entra, quanto pula e quando desiste. */
export const PERFIS = {
  frio: { nome: 'espera até o fim', de: 0.45, ate: 0.8, pulo: 1 },
  impulsivo: { nome: 'pula alto', de: 0.12, ate: 0.4, pulo: 2.4 },
  teimoso: { nome: 'cobre qualquer lance', de: 0.2, ate: 0.55, pulo: 1.2 },
}
const GENTE = [['Dona Brasa', 'teimoso'], ['Seu Galego', 'frio'], ['A de Luvas', 'impulsivo'], ['O Escrivão', 'frio'], ['Capitã Ruiva', 'impulsivo'], ['Velho Tomo', 'teimoso']]

/** O menor lance que cobre `preco`: 5%, e nunca menos de uma moeda. */
export const proximoLance = (preco) => preco + Math.max(1, Math.ceil(preco * 0.05))

export function abrirLeilao({ tipo, m, nome, preco, vale, vela, semente, agora, compradores = 3, pessoas }) {
  const r = sorteio(misturar(semente, m, 'leilao'))
  const inicio = Math.floor(r() * GENTE.length)
  const outros = Array.from({ length: compradores }, (_, i) => {
    const [quem, perfil] = GENTE[(inicio + i * 2) % GENTE.length]
    return { id: `comprador${i}`, nome: quem, perfil, limite: Math.max(1, Math.round(vale * entre(r, 0.62, 1.22))), semente: Math.floor(r() * 1e9), quando: null, desistiu: false }
  })
  const l = { tipo, m, nome, preco, inicial: preco, dono: null, donoNome: null, vela, acende: agora, apaga: agora + vela * 1.6, compradores: outros, pessoas, historico: [], lances: 0, fim: null }
  marcar(l, agora)
  return l
}

/** Quando cada comprador vai levantar a mão, contando do último lance. */
function marcar(l, agora) {
  for (const c of l.compradores) {
    if (c.id === l.dono) { c.quando = null; continue }
    if (proximoLance(l.preco) > c.limite && l.dono !== null) { c.desistiu = true; c.quando = null; continue }
    const p = PERFIS[c.perfil]
    const r = sorteio(misturar(c.semente, l.lances))
    c.quando = agora + l.vela * entre(r, p.de, p.ate)
  }
}

/** Um lance. Devolve o motivo de não valer, ou `null` quando valeu. */
export function darLance(l, quem, nome, valor, agora, bolsa = Infinity) {
  if (l.fim !== null) return 'O martelo já bateu.'
  if (l.dono === quem) return 'O maior lance já é seu.'
  const minimo = l.dono === null ? l.preco : proximoLance(l.preco)
  if (!Number.isInteger(valor) || valor < minimo) return `O lance precisa ser de ${minimo} ou mais.`
  if (valor > bolsa) return 'A bolsa não cobre esse lance.'
  l.preco = valor
  l.dono = quem
  l.donoNome = nome
  l.lances++
  l.historico.push({ quem, nome, valor })
  l.acende = agora
  l.apaga = agora + l.vela
  marcar(l, agora)
  return null
}

/** O tempo passa: quem ia levantar a mão levanta, e a vela pode apagar. Devolve o que aconteceu. */
export function passarTempo(l, agora) {
  if (l.fim !== null) return []
  const houve = []
  for (;;) {
    const proximo = l.compradores.filter((c) => c.quando !== null && !c.desistiu && c.quando <= agora && c.quando < l.apaga).sort((a, b) => a.quando - b.quando)[0]
    if (proximo === undefined) break
    const quando = proximo.quando
    const minimo = l.dono === null ? l.preco : proximoLance(l.preco)
    if (minimo > proximo.limite) { proximo.desistiu = true; proximo.quando = null; houve.push({ t: 'desistiu', quem: proximo.id, nome: proximo.nome }); continue }
    const pulo = Math.round((minimo - l.preco) * PERFIS[proximo.perfil].pulo)
    const valor = limitar(l.preco + pulo, minimo, proximo.limite)
    darLance(l, proximo.id, proximo.nome, valor, quando)
    houve.push({ t: 'lance', quem: proximo.id, nome: proximo.nome, valor })
  }
  if (agora >= l.apaga) {
    l.fim = l.dono === null ? 'ninguem' : 'vendido'
    houve.push({ t: 'fim', fim: l.fim, quem: l.dono, nome: l.donoNome, valor: l.preco })
  }
  return houve
}
