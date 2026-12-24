import { ehRegistro } from './molde'
import { semONome } from './pacoteDoJogador'
import { PECAS_DO_TEXTO, type Verbete } from './tipos'

/**
 * O NOME DE UM OCULTO DENTRO DE UM TEXTO JÁ PRONTO (24/12/2026): o texto que um
 * pino de antes guardava é puro, com o nome de cada menção escrito nele. Aqui
 * eles saem pela mesma regra da menção (`semONome`: "alguém", "um lugar"...).
 * Puro.
 *
 * O texto não diz mais o que era menção, então vale todo nome por que o
 * verbete já foi chamado: o título, os apelidos e o rótulo de cada menção a ele
 * (o nome de quando ela foi feita). Só a palavra inteira e escrita igual:
 * "Baltazarino" não é "Baltazar", e o cais do texto não é o lugar "Cais".
 */

/** De cada verbete mencionado, os nomes guardados nas menções, em todo o Prelúdio. */
function rotulosDasMencoes(verbetes: ReadonlyMap<string, Verbete>): Map<string, Set<string>> {
  const rotulos = new Map<string, Set<string>>()
  const pilha: unknown[] = [...verbetes.values()].flatMap((verbete) => verbete.formas.flatMap((forma) => forma.secoes.map((secao) => secao.texto)))
  while (pilha.length > 0) {
    const no = pilha.pop()
    if (!ehRegistro(no)) continue
    if (Array.isArray(no.content)) pilha.push(...no.content)
    if (no.type !== PECAS_DO_TEXTO.mencao || !ehRegistro(no.attrs)) continue
    const { verbeteId, rotulo } = no.attrs
    if (typeof verbeteId !== 'string' || typeof rotulo !== 'string') continue
    const dele = rotulos.get(verbeteId) ?? new Set<string>()
    rotulos.set(verbeteId, dele.add(rotulo))
  }
  return rotulos
}

/** `conhecido`: as jogadoras já sabem o nome deste verbete. O verbete apagado, que só sobrou numa menção, vira "algo". */
export function semOsNomesOcultos(texto: string, verbetes: ReadonlyMap<string, Verbete>, conhecido: (verbeteId: string) => boolean): string {
  const rotulos = rotulosDasMencoes(verbetes)
  const troca = new Map<string, string>()
  const conhecidos = new Set<string>()
  for (const id of new Set([...verbetes.keys(), ...rotulos.keys()])) {
    const verbete = verbetes.get(id)
    const nomes = [verbete?.titulo ?? '', ...(verbete?.apelidos ?? []), ...(rotulos.get(id) ?? [])].map((nome) => nome.trim()).filter((nome) => nome !== '' && texto.includes(nome))
    if (nomes.length === 0) continue
    if (conhecido(id)) conhecidos.add(verbete?.titulo.trim() ?? '')
    else for (const nome of nomes) troca.set(nome, semONome(verbete?.tipo))
  }
  // Dois verbetes com o mesmo nome, e um deles elas conhecem: o nome já não é segredo.
  for (const nome of conhecidos) troca.delete(nome)
  if (troca.size === 0) return texto
  // O mais longo primeiro: "Baltazar, o Velho" antes de "Baltazar".
  const nomes = [...troca.keys()].sort((a, b) => b.length - a.length).map((nome) => nome.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))
  return texto.replace(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${nomes.join('|')})(?![\\p{L}\\p{N}_])`, 'gu'), (nome) => troca.get(nome) ?? nome)
}
