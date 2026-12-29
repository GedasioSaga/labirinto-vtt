/**
 * COMO SE VAI DE UMA ILHA À OUTRA: por ponte, por algumas, ou só de barco. A escolha geral é lida do próprio mapa, e
 * trocá-la muda as travessias no lugar: nenhuma casa sai para isso.
 */
import { semMudar } from '../cidade.js'
import { mudarTravessia } from '../gestosDaAgua.js'
import { partesDaRua } from '../ruas.js'

export const LIGACOES = [['pontes', 'Pontes'], ['algumas', 'Algumas pontes'], ['barco', 'Só barco']]
export const PONTES = ['madeira', 'pedra', 'casas']
/** A ponte que a rua escolhe sozinha acaba aqui; no modo de pontes, a mais comprida é de pedra. */
const LARGA_PARA_MADEIRA = 3
const CURTA_PARA_MADEIRA = 14

/** As ruas que cruzam a água de margem a margem: `{ rua, tipos, comprida }`. */
export function ligacoesDoEstado(estado) {
  if (!estado.agua) return []
  return estado.ruas.flatMap((rua) => {
    if (rua.feitio) return []
    const { travessias } = partesDaRua(estado, rua)
    return travessias.length ? [{ rua, tipos: travessias.map((t) => t.tipo), comprida: Math.max(...travessias.map((t) => t.comprida)) }] : []
  })
}

/** `pontes`, `algumas`, `barco`, ou `null` se nada cruza a água. */
export function qualLigacao(estado) {
  const tipos = new Set(ligacoesDoEstado(estado).flatMap((l) => l.tipos))
  if (!tipos.size) return null
  const [ponte, barco] = [PONTES.some((t) => tipos.has(t)), ['balsa', 'barco', 'nada'].some((t) => tipos.has(t))]
  return ponte && barco ? 'algumas' : ponte ? 'pontes' : 'barco'
}

export function mudarLigacao(estado, qual) {
  if (qualLigacao(estado) === qual) return semMudar(estado)
  const ligacoes = ligacoesDoEstado(estado)
  if (!ligacoes.length) return semMudar(estado, 'Nenhuma rua cruza a água ainda. Puxe uma rua de uma ilha até outra.')
  const daPonte = (l) => (l.comprida <= CURTA_PARA_MADEIRA && l.rua.largura <= LARGA_PARA_MADEIRA ? 'madeira' : 'pedra')
  const temPonte = (l) => l.tipos.every((t) => PONTES.includes(t))
  const novas = new Map()
  if (qual === 'barco') for (const l of ligacoes) novas.set(l.rua.id, 'barco')
  if (qual === 'pontes') for (const l of ligacoes) if (!temPonte(l)) novas.set(l.rua.id, daPonte(l))
  if (qual === 'algumas') {
    // Metade das ligações, as mais compridas, fica de barco; com uma só não há o que misturar.
    if (ligacoes.length < 2) return semMudar(estado, 'Só há uma ligação neste mapa. Clique nela para escolher entre ponte e barco.')
    const porTamanho = [...ligacoes].sort((a, b) => b.comprida - a.comprida)
    porTamanho.forEach((l, k) => {
      const deBarco = k < Math.floor(ligacoes.length / 2)
      if (deBarco && temPonte(l)) novas.set(l.rua.id, 'barco')
      else if (!deBarco && !temPonte(l)) novas.set(l.rua.id, daPonte(l))
    })
  }
  const passo = [...novas].reduce((r, [id, travessia]) => {
    const { estado: e, saiu } = mudarTravessia(r.estado, id, travessia)
    return { estado: e, saiu: [...r.saiu, ...saiu] }
  }, { estado, saiu: [] })
  return { ...semMudar(passo.estado), saiu: passo.saiu, nota: DITOS[qual] }
}
const DITOS = {
  pontes: 'Toda ilha ligada por ponte. Clique numa ponte para trocar só aquela.',
  algumas: 'As travessias longas ficaram de barco. Clique numa delas para trocar só aquela.',
  barco: 'Só dá para ir de barco: as ruas acabam no píer. Clique numa travessia para trocar só aquela.',
}
