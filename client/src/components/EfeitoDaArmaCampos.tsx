import { useCallback } from 'react'
import { ABA_DAS_ARMAS } from '../lib/batalha/leituraDaFicha'
import { cartoesDaAba, type Personagem } from '../lib/personagem'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { useCatalogoStore } from '../stores/catalogoStore'
import { usePersonagensDoMundo } from '../stores/mundoDoLivroStore'
import type { FonteDaArma } from './fonteDaArma'
// Nada aqui usa o estilo, mas a janela da ficha o carrega por este import: tirar muda a ordem do CSS no app.
import './AcervoDeItensPanel.css'

/**
 * DE ONDE VEM A REGRA DA ARMA (docs/design/habilidades/ARMAS-FONTE-UNICA.md §6):
 * a fonte do "O que ela faz" é a ENTRADA do catálogo. Aqui se acha a entrada de
 * cada cartão de arma da ficha e quantas fichas da pasta seguem a mesma regra.
 */

/** Quantas fichas da pasta têm cartão de arma ligado à coisa `acervoId` (as cópias que o Salvar reescreve). */
export function fichasComAArma(personagens: readonly Personagem[] | null, acervoId: string | undefined): number {
  if (acervoId === undefined || personagens === null) return 0
  return personagens.filter((personagem) => cartoesDaAba(personagem, ABA_DAS_ARMAS).some((cartao) => cartao.itemId === acervoId)).length
}

/** A fonte de cada cartão de arma pelo `itemId`, do livro aberto neste sistema (o valor do `FonteDaArmaContexto`). */
export function useFonteDasArmas(sistema: SistemaDeRpg | undefined): (itemId: string | undefined) => FonteDaArma {
  const livroAberto = useCatalogoStore((state) => sistema !== undefined && state.podeGravar && state.sistemaId === sistema.id)
  const itens = useCatalogoStore((state) => state.itens)
  const fichas = usePersonagensDoMundo()
  return useCallback(
    (itemId: string | undefined): FonteDaArma => {
      if (itemId === undefined) return { tipo: 'soNestaFicha' }
      if (!livroAberto) return { tipo: 'semLivro' }
      const entrada = itens.find((item) => item.tipo === 'arma' && item.acervoId === itemId)
      return entrada === undefined ? { tipo: 'soNestaFicha' } : { tipo: 'livro', entrada, fichas: fichasComAArma(fichas, itemId) }
    },
    [livroAberto, itens, fichas],
  )
}

