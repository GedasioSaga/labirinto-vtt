/** As partes dos monumentos que o mapa guarda, com o nome na principal de cada um. Pura. */
import type { CidadeDoMapa, ObraDaCapital } from '../../../types/mapa/cidade'
import type { MonumentoDoMapa } from '../../../types/mapa/imperio'
import { comprimento, dentroDoContorno } from '../contas'
import { cantosDoCorpo } from './corpos'

export interface PilhaNoMapa {
  readonly pilha: ObraDaCapital
  readonly nome?: string
}

const area = ([[, , , , w, d]]: ObraDaCapital): number => w * d

/** A parte que leva o nome: a maior em cima do meio dele, ou a mais perto do meio. */
export function pilhaPrincipal({ x, y, w, d }: MonumentoDoMapa, obras: readonly ObraDaCapital[]): ObraDaCapital | null {
  const longe = ([[, px, py]]: ObraDaCapital): number => comprimento(px - x, py - y)
  const dele = obras.filter((o) => longe(o) < Math.min(w, d) / 2)
  const noMeio = dele.filter((o) => dentroDoContorno(cantosDoCorpo(o[0]), x, y))
  if (noMeio.length > 0) return noMeio.reduce((a, b) => (area(b) > area(a) ? b : a))
  return dele.length === 0 ? null : dele.reduce((a, b) => (longe(b) < longe(a) ? b : a))
}

export function pilhasDaCidade({ obras = [], monumentos = [] }: Pick<CidadeDoMapa, 'obras' | 'monumentos'>): readonly PilhaNoMapa[] {
  const nomes = new Map<ObraDaCapital, string>()
  for (const m of monumentos) {
    if (m.nome === undefined || m.nomeEscondido === true) continue
    const dele = pilhaPrincipal(m, obras)
    if (dele !== null) nomes.set(dele, m.nome)
  }
  return obras.map((pilha) => {
    const nome = nomes.get(pilha)
    return nome === undefined ? { pilha } : { pilha, nome }
  })
}

/** A parte que não mudou continua a MESMA, e a lista em que nenhuma mudou também: o desenho, as portas, os telhados e a jogadora só refazem o que é outro. */
export function mesmasObras(antes: readonly ObraDaCapital[], agora: readonly ObraDaCapital[]): readonly ObraDaCapital[] {
  if (antes.length === 0) return agora
  const textos = antes.map((o) => JSON.stringify(o))
  const porTexto = new Map(antes.map((o, i) => [textos[i], o]))
  const obras = agora.map((o, i) => {
    const texto = JSON.stringify(o)
    return texto === textos[i] ? antes[i] : porTexto.get(texto) ?? o
  })
  return obras.length === antes.length && obras.every((o, i) => o === antes[i]) ? antes : obras
}
