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
 * verbete já foi chamado: o título, os apelidos, o rótulo de cada menção a ele
 * (o nome de quando ela foi feita), o título que os pinos copiaram e, da
 * pessoa, o primeiro nome. Só a palavra inteira: "Baltazarino" não é "Baltazar".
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

/** Artigos, ligações e tratamentos: sozinhos não dizem quem é. */
const NAO_DIZ_QUEM_E = new Set(
  'os as um uma de da do das dos dom dona don sir lorde lady senhor senhora mestre mestra capitão capitã rei rainha príncipe princesa barão baronesa duque duquesa conde condessa doutor doutora padre frei irmão irmã tio tia velho velha almirante general sargento soldado guarda'.split(' '),
)

/** "Bento" de "Capitão Bento Lima": como o texto chama quem já foi apresentado. `null` = o nome tem uma palavra só. */
function primeiroNome(nome: string): string | null {
  const palavras = nome.split(/[^\p{L}\p{N}'-]+/u).filter((palavra) => palavra !== '')
  if (palavras.length < 2) return null
  return palavras.find((palavra) => palavra.length > 2 && /^\p{Lu}/u.test(palavra) && !NAO_DIZ_QUEM_E.has(palavra.toLocaleLowerCase('pt-BR'))) ?? null
}

/**
 * `conhecido`: as jogadoras já sabem o nome deste verbete, e no lugar do nome antigo dele entra o de agora. `deAntes`:
 * os títulos que os pinos guardaram, de quando o verbete se chamava assim. O verbete apagado, que só sobrou numa
 * menção, vira "algo".
 */
export function semOsNomesOcultos(texto: string, verbetes: ReadonlyMap<string, Verbete>, conhecido: (verbeteId: string) => boolean, deAntes: ReadonlyMap<string, readonly string[]> = new Map()): string {
  const rotulos = rotulosDasMencoes(verbetes)
  const troca = new Map<string, string>()
  // Escrito igual ou todo em caixa alta: a minúscula fica de fora, porque "o cais" não é o lugar "Cais".
  const trocar = (nome: string | null, por: (forma: string) => string): void => {
    for (const forma of nome === null || nome === '' ? [] : [nome, nome.toLocaleUpperCase('pt-BR')]) if (texto.includes(forma)) troca.set(forma, por(forma))
  }
  const ocultos: string[] = []
  const sabidos: string[] = []
  for (const id of new Set([...verbetes.keys(), ...rotulos.keys(), ...deAntes.keys()])) (conhecido(id) ? sabidos : ocultos).push(id)
  const antigos = (id: string): string[] => [...(rotulos.get(id) ?? []), ...(deAntes.get(id) ?? [])].map((nome) => nome.trim())
  const titulo = (id: string): string => verbetes.get(id)?.titulo.trim() ?? ''

  for (const id of sabidos) for (const nome of antigos(id)) trocar(nome, (forma) => titulo(id) || forma)
  for (const id of ocultos) {
    const verbete = verbetes.get(id)
    const nomes = [titulo(id), ...(verbete?.apelidos ?? []).map((nome) => nome.trim()), ...antigos(id)]
    // O primeiro nome antes dos inteiros: se for o nome inteiro de outro, vale o outro.
    if (verbete?.tipo === 'personagem') for (const nome of nomes) trocar(primeiroNome(nome), () => semONome('personagem'))
    for (const nome of nomes) trocar(nome, () => semONome(verbete?.tipo))
  }
  // O que elas conhecem fica como está, inteiro: "Porto de Baltazar" não vira "Porto de alguém", nem o nome que dois verbetes têm.
  for (const id of sabidos) for (const nome of [verbetes.get(id)?.tipo === 'personagem' ? primeiroNome(titulo(id)) : null, titulo(id)]) trocar(nome, (forma) => forma)
  if (troca.size === 0) return texto
  // O mais longo primeiro: "Baltazar, o Velho" antes de "Baltazar".
  const nomes = [...troca.keys()].sort((a, b) => b.length - a.length).map((nome) => nome.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))
  return texto.replace(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${nomes.join('|')})(?![\\p{L}\\p{N}_])`, 'gu'), (nome) => troca.get(nome) ?? nome)
}
