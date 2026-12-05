import type { CondicaoPropria } from '../../types/map'
import { efeitosAoAcertar } from '../batalha/aoAcertarDoItem'
import type { Personagem } from '../personagem'
import { condicaoDoCatalogoPeloNome } from './catalogo'
import { condicaoParaOJogador } from './paraOJogador'
import { nomesNaFicha } from './usos'

/**
 * LC-3c (g) do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC; linha 6 da fila): a régua única de "as
 * criadas que as fichas DELE nomeiam", a mesma no recorte da batalha (`lib/batalha/vistaDoJogador.ts`) e, fora dela, na
 * mensagem `condicoes.criadas` do host (`net/hostSession.ts`). O percurso único dos nomes (`nomesNaFicha`: os cartões, a
 * mochila e o gatilho das postas) mais a bala que está só no pente (a vaga da munição já saiu da mochila). Quem chama
 * passa SÓ as fichas que são dele: a do aliado, a do outro jogador e a do NPC não entram (o que ela nomeia é dela). O
 * nome vale como na batalha (`condicaoDoCatalogoPeloNome`): o de uma de fábrica fica com a de fábrica.
 */
export function idsDasCriadasNasFichas(fichas: readonly Personagem[], criadas: readonly CondicaoPropria[]): Set<string> {
  const ids = new Set<string>()
  if (criadas.length === 0) return ids
  const nomes = new Set<string>()
  for (const personagem of fichas) {
    nomesNaFicha(personagem, (achado) => {
      nomes.add(achado.nome)
      return null
    })
    for (const vaga of personagem.mochila ?? []) for (const condicao of efeitosAoAcertar(vaga.pente?.regra).condicoes) nomes.add(condicao.nome)
  }
  for (const nome of nomes) {
    const achada = condicaoDoCatalogoPeloNome(nome, criadas)
    if (achada?.criada === true) ids.add(achada.id)
  }
  return ids
}

/** As criadas que as fichas dele nomeiam, na ordem do mestre e no recorte do jogador (sem o "Confira" e sem a origem). */
export function criadasNasFichas(fichas: readonly Personagem[], criadas: readonly CondicaoPropria[]): CondicaoPropria[] {
  const ids = idsDasCriadasNasFichas(fichas, criadas)
  return criadas.filter((criada) => ids.has(criada.id)).map(condicaoParaOJogador)
}
