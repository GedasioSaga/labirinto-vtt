import type { Personagem } from '../personagem'
import type { LadoDaArena } from './grade'
import { FICHAS_POR_LADO_MAX, PREFIXO_DA_COPIA, VEZES_MAX, type MontagemDaArena } from './tipos'

/**
 * AS CÓPIAS DA ARENA (fase 1 de docs/planos/batalha-arena-de-testes-plano.md,
 * seção 4.3): cada ficha escolhida vira uma cópia em memória, com id novo e
 * histórico zerado. A batalha da arena só mexe nas cópias; a ficha de verdade
 * nunca é tocada.
 *
 * O id novo garante o espelho (Bruno contra Bruno) sem colisão. O nome só
 * ganha número quando a mesma ficha entra mais de uma vez na arena, nos dois
 * lados contados juntos ("Marinheiro", "Marinheiro 2", "Marinheiro 3"): o
 * registro nunca fica com dois nomes iguais.
 *
 * Puro: sem store.
 */

/** Id da cópia: `arena_<uuid>`. */
export function novoIdDeCopia(): string {
  return `${PREFIXO_DA_COPIA}${crypto.randomUUID()}`
}

/** A cópia de uma ficha real: tudo igual (clone fundo), menos o id, o nome e o histórico. */
export function copiaDaFicha(real: Personagem, id: string, nome: string): Personagem {
  return { ...structuredClone(real), id, nome, historico: [] }
}

/** Quantas cópias a escolha pede, inteiro em 1..`VEZES_MAX`. */
export function vezesValidas(vezes: number): number {
  if (!Number.isFinite(vezes)) return 1
  return Math.min(VEZES_MAX, Math.max(1, Math.trunc(vezes)))
}

/** Uma cópia pronta para a luta, com o lado e a ficha de onde veio. */
export interface CopiaNaArena {
  personagem: Personagem
  lado: LadoDaArena
  /** O id da ficha REAL. */
  origem: string
}

/**
 * L1 (docs/design/laboratorio-de-mecanicas/PLANO.md §6): OS COMPANIONS DAS CÓPIAS. Cada ficha ligada num grupo de
 * companion de uma cópia (a Presa da Mira) também vira cópia em memória, do lado do dono e FORA da grade: ela só
 * entra no palco quando a batalha a põe colada no dono (`porCompanionsAoLado` da mesa da Arena). O grupo da cópia do
 * dono passa a apontar para a cópia (a escolha de antes, `ultimaEscolha`, também). A ficha ligada que também foi
 * escolhida na montagem usa a 1ª cópia dela; a que não está na pasta fica como estava (a batalha a mostra sem ficha,
 * como no mapa). Ficha real nenhuma muda.
 */
export function comOsCompanionsCopiados(copias: readonly CopiaNaArena[], fichas: readonly Personagem[], novoId: () => string = novoIdDeCopia): { copias: CopiaNaArena[]; companions: CopiaNaArena[] } {
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha]))
  /** Ficha real → id da cópia dela (a escolhida na montagem primeiro; a do companion depois, uma por ficha). */
  const copiaDe = new Map<string, string>()
  for (const copia of copias) if (!copiaDe.has(copia.origem)) copiaDe.set(copia.origem, copia.personagem.id)
  const companions: CopiaNaArena[] = []
  const comGrupos = copias.map((copia): CopiaNaArena => {
    const caracteristicas = copia.personagem.caracteristicas
    if (caracteristicas === undefined || !caracteristicas.some((caracteristica) => caracteristica.tipo === 'companion')) return copia
    const idNaArena = (realId: string): string => {
      const ja = copiaDe.get(realId)
      if (ja !== undefined) return ja
      const real = porId.get(realId)
      if (real === undefined) return realId
      const copiaDoCompanion = copiaDaFicha(real, novoId(), real.nome)
      copiaDe.set(realId, copiaDoCompanion.id)
      companions.push({ personagem: copiaDoCompanion, lado: copia.lado, origem: realId })
      return copiaDoCompanion.id
    }
    const novas = caracteristicas.map((caracteristica) => {
      if (caracteristica.tipo !== 'companion') return caracteristica
      const ligados = caracteristica.ligados.map((ligado) => ({ ...ligado, personagemId: idNaArena(ligado.personagemId) }))
      return caracteristica.ultimaEscolha === undefined ? { ...caracteristica, ligados } : { ...caracteristica, ligados, ultimaEscolha: caracteristica.ultimaEscolha.map((id) => copiaDe.get(id) ?? id) }
    })
    return { ...copia, personagem: { ...copia.personagem, caracteristicas: novas } }
  })
  return { copias: comGrupos, companions }
}

/**
 * As cópias da montagem, a partir das fichas reais de AGORA: Lado A primeiro,
 * depois o B (só no modo "lados"), cada lado no máximo `FICHAS_POR_LADO_MAX`.
 * Ficha escolhida que sumiu da pasta fica de fora.
 */
export function copiasDaMontagem(montagem: MontagemDaArena, fichas: readonly Personagem[], novoId: () => string = novoIdDeCopia): CopiaNaArena[] {
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha]))
  const lados: LadoDaArena[] = montagem.modo === 'boneco' ? ['a'] : ['a', 'b']
  const pedidas: { real: Personagem; lado: LadoDaArena }[] = []
  for (const lado of lados) {
    let noLado = 0
    for (const escolha of montagem.escolhas) {
      if (escolha.lado !== lado) continue
      const real = porId.get(escolha.personagemId)
      if (real === undefined) continue
      // O que cabe no lado: 0 quando ele já está cheio.
      const vezes = Math.min(vezesValidas(escolha.vezes), FICHAS_POR_LADO_MAX - noLado)
      for (let i = 0; i < vezes; i += 1) pedidas.push({ real, lado })
      noLado += vezes
    }
  }
  // O número no nome conta a mesma ficha nos dois lados juntos.
  const total = new Map<string, number>()
  for (const { real } of pedidas) total.set(real.id, (total.get(real.id) ?? 0) + 1)
  const contadas = new Map<string, number>()
  return pedidas.map(({ real, lado }) => {
    const n = (contadas.get(real.id) ?? 0) + 1
    contadas.set(real.id, n)
    const nome = (total.get(real.id) ?? 1) > 1 && n > 1 ? `${real.nome} ${n}` : real.nome
    return { personagem: copiaDaFicha(real, novoId(), nome), lado, origem: real.id }
  })
}
