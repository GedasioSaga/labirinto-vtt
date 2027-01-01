/** O GESTO INTEIRO DO CONSTRUTOR: ou acontece, ou devolve a frase que explica por que não. O robô de teste e a tela chamam os mesmos. */
import type { Ponto } from '../cidade/contas'
import type { Cidade } from './cidade'
import { temForma } from './lugares'
import { Recusa } from './mesa'
import { LADOS, type Feito } from './tipos'

export const naoDa = (frase: string): { readonly ok: false; readonly frase: string; readonly onde: null } => ({ ok: false, frase, onde: null })

/** O valor de um gesto feito dentro de outro: se ele não pôde, o de fora também não pode. */
export function valorDe<V>(feito: Feito<V>): V {
  if (!feito.ok) throw new Recusa(feito.frase, feito.onde)
  return feito.valor
}

/** Fecha o gesto: junta o que sobrou, refaz os lotes e guarda de onde a cidade continua crescendo (`foco`). */
export function fazer<V>(c: Cidade, nome: string, foco: Ponto | null, f: () => V): Feito<V> {
  // Gesto dentro de outro: quem fecha é o de fora.
  if (c.mesa.noMeioDoGesto) return { ok: true, valor: f() }
  const comecou = performance.now()
  const feito = c.mesa.gesto(nome, () => {
    const valor = f()
    varrerZonas(c)
    desalojar(c)
    return valor
  })
  for (const [id, gesto] of c.porAbrir) if (gesto === null) c.porAbrir.set(id, c.mesa.ultimoFeito)
  // O gesto pesado gasta o fôlego dele no próprio gesto: os lotes ficam para os quadros seguintes.
  c.atualizarLotes(Math.max(performance.now() + 1, comecou + c.folego))
  if (foco !== null && feito.ok) c.foco = foco
  return feito
}

/** Um gesto só, feito aos pedaços: quem chama decide quando respirar. */
export function* fazerAosPoucos(c: Cidade, nome: string, foco: Ponto, passos: Generator<undefined, void, undefined>): Generator<undefined, void, undefined> {
  c.mesa.abre(nome)
  yield* passos
  varrerZonas(c)
  desalojar(c)
  c.mesa.fecha()
  yield
  yield* c.lotesAosPoucos()
  c.foco = foco
}

/** O personagem dele cuja casa sumiu fica sem casa: ele não some com ela. */
function desalojar(c: Cidade): void {
  for (const n of [...c.mesa.t.npcs.values()]) if (n.casa !== 0 && c.pega('casas', n.casa) === null) c.mesa.troca('npcs', n.id, { casa: 0 })
}

/** A zona sem contorno que não tem mais nenhum lado de rua nem casa deixa de existir. */
function varrerZonas(c: Cidade): void {
  const { ruas, casas, zonas } = c.mesa.t
  const usadas = new Set<number>()
  for (const r of ruas.values()) for (const lado of LADOS) for (const f of r.faixas[lado]) usadas.add(f[2])
  for (const casa of casas.values()) usadas.add(casa.zona)
  for (const z of [...zonas.values()]) if (!temForma(z) && !usadas.has(z.id)) c.mesa.tira('zonas', z.id)
}
