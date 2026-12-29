import { chaveDoNome } from '../contasDosJogadores'
import type { Personagem, TipoDePersonagem } from '../personagem'
import { estaNaLixeira } from './lixeira'
import type { LigaFicha, Verbete } from './tipos'

/**
 * A FICHA LIGADA A UM VERBETE DE PERSONAGEM (pedido 6 de 17/11/2026): o verbete
 * guarda só o id da ficha (`LigaFicha`), e a ficha pode ser de NPC ou de
 * jogador. Puro: quem lê as pastas (`preludio/enciclopedia/tiposDasFichas.ts`)
 * passa o tipo de cada ficha já lida.
 */

/** O tipo das fichas de cada pasta já lida: pastaId → (personagemId → tipo). */
export type TiposDasFichas = ReadonlyMap<string, ReadonlyMap<string, TipoDePersonagem>>

/**
 * O que o verbete é na mesa, pela ficha ligada: `jogador` se alguma ficha
 * ligada é de jogador; `npc` se tem ficha ligada e nenhuma é de jogador
 * (inclusive a que ainda não foi lida ou que sumiu da pasta); `null` = sem ficha.
 */
export function tipoDaFichaLigada(verbete: Pick<Verbete, 'liga'>, tipos: TiposDasFichas): TipoDePersonagem | null {
  const fichas = verbete.liga?.fichas ?? []
  if (fichas.length === 0) return null
  return fichas.some((ficha) => tipos.get(ficha.pastaId)?.get(ficha.personagemId) === 'jogador') ? 'jogador' : 'npc'
}

/** A ficha da pasta com o MESMO nome (a regra do nome repetido das fichas, `chaveDoNome`: sem caixa); a primeira, se houver duas. */
export function fichaDeMesmoNome<T extends Pick<Personagem, 'nome'>>(personagens: readonly T[], nome: string): T | null {
  const chave = chaveDoNome(nome)
  if (chave === '') return null
  return personagens.find((um) => chaveDoNome(um.nome) === chave) ?? null
}

// ─── Da ficha, ou do boneco, de volta ao verbete ─────────────────────────────

const chaveDaFicha = ({ pastaId, personagemId }: LigaFicha): string => `${pastaId}\n${personagemId}`

/** Um índice por mapa de verbetes: a ficha do boneco pergunta a cada clique no mapa, e varrer todos toda vez não cabe. */
const indices = new WeakMap<ReadonlyMap<string, Verbete>, ReadonlyMap<string, Verbete>>()

function porFicha(verbetes: ReadonlyMap<string, Verbete>): ReadonlyMap<string, Verbete> {
  const pronto = indices.get(verbetes)
  if (pronto !== undefined) return pronto
  const indice = new Map<string, Verbete>()
  for (const verbete of verbetes.values()) {
    for (const ficha of verbete.liga?.fichas ?? []) {
      const chave = chaveDaFicha(ficha)
      const dono = indice.get(chave)
      // Duas páginas com a mesma ficha: vale a primeira, e a viva vence a da Lixeira.
      if (dono === undefined || (estaNaLixeira(dono) && !estaNaLixeira(verbete))) indice.set(chave, verbete)
    }
  }
  indices.set(verbetes, indice)
  return indice
}

/** O verbete ligado àquela ficha do Livro do mestre. */
export function verbeteDaFicha(ficha: LigaFicha, verbetes: ReadonlyMap<string, Verbete>): Verbete | undefined {
  return porFicha(verbetes).get(chaveDaFicha(ficha))
}

/** O que diz de quem é o boneco: o dono do nome dele, a página guardada nele e as fichas (a dele e a de que ela é cópia, nesta ordem). */
export interface LigacoesDoBoneco {
  readonly nomeDoVerbete: string | undefined
  /** `Token.paginaDoPreludio`: diz a página, e não manda no nome. */
  readonly pagina: string | undefined
  /** A pasta das fichas em uso; `null` = as fichas são do próprio mapa, e nenhum verbete se liga a elas. */
  readonly pastaId: string | null
  readonly fichas: readonly string[]
}

/** A ficha do boneco e, na cópia numerada ("Vigia 2"), a ficha original: é ela que o verbete conhece. */
export function fichasDoBoneco(characterId: string | null, personagens: readonly Pick<Personagem, 'id' | 'combate'>[]): string[] {
  if (characterId === null) return []
  const original = personagens.find((um) => um.id === characterId)?.combate?.modeloId
  return original === undefined ? [characterId] : [characterId, original]
}

/**
 * A página do boneco no Prelúdio, ou `null`. Primeiro o dono do nome (posto pelo Prelúdio, ou guardado nele); o nome
 * público escrito à mão solta essa ligação e deixa só a página; sem as duas, vale a ficha. `verbetes` nulo = o Prelúdio
 * ainda não foi lido: só o que está no boneco diz.
 */
export function verbeteDoBoneco({ nomeDoVerbete, pagina, pastaId, fichas }: LigacoesDoBoneco, verbetes: ReadonlyMap<string, Verbete> | null): string | null {
  if (verbetes === null) return nomeDoVerbete ?? pagina ?? null
  if (nomeDoVerbete !== undefined && verbetes.has(nomeDoVerbete)) return nomeDoVerbete
  if (pagina !== undefined && verbetes.has(pagina)) return pagina
  if (pastaId === null) return null
  for (const personagemId of fichas) {
    const verbete = verbeteDaFicha({ pastaId, personagemId }, verbetes)
    if (verbete !== undefined) return verbete.id
  }
  return null
}
