import type { KeyboardEvent, RefObject } from 'react'
import { GRUPOS_DA_PAGINA, ORDENS_DA_BIBLIOTECA, type GrupoDaBiblioteca, type OrdemDaBiblioteca } from '../../../lib/livros/gruposDaBiblioteca'
import type { EntradaDaBiblioteca, PaginaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'
import type { Personagem } from '../../../lib/personagem'
import type { OndeNaBiblioteca } from '../biblioteca/ColunaDasFichas'
import { formatarNumero } from '../comum'
import { IconeDoMundo } from '../icones'
import { rotuloDaFicha } from './darETirar'
import type { NOME_DA_PAGINA } from './textos'

/*
 * A barra no alto da lista da biblioteca: a busca, o "Quem tem", a Ordem e os
 * chips de grupo (que contam o que a busca e a coluna Fichas deixam). Os
 * valores e as trocas são da página. Saiu do `PaginaItens.tsx` (Fase 3 da
 * arrumação).
 */

export interface BarraDaBibliotecaProps {
  pagina: PaginaDaBiblioteca
  nomes: (typeof NOME_DA_PAGINA)[PaginaDaBiblioteca]
  buscaId: string
  quemId: string
  ordemId: string
  buscaRef: RefObject<HTMLInputElement | null>
  busca: string
  lendo: boolean
  onde: OndeNaBiblioteca
  ordem: OrdemDaBiblioteca
  fichas: readonly Personagem[]
  personagens: readonly Personagem[]
  /** Todas as entradas da página: sem nenhuma, os chips não aparecem. */
  todas: readonly EntradaDaBiblioteca[]
  /** O que a busca e a coluna Fichas deixam: os chips contam daqui. */
  base: readonly EntradaDaBiblioteca[]
  grupoPorId: ReadonlyMap<string, GrupoDaBiblioteca>
  gruposDaPagina: (typeof GRUPOS_DA_PAGINA)[PaginaDaBiblioteca]
  grupoAtivo: GrupoDaBiblioteca | 'todos'
  escreverBusca: (valor: string) => void
  teclarNaBusca: (event: KeyboardEvent<HTMLInputElement>) => void
  trocarOnde: (novo: OndeNaBiblioteca) => void
  trocarOrdem: (nova: OrdemDaBiblioteca) => void
  trocarGrupo: (novo: GrupoDaBiblioteca | 'todos') => void
}

export function BarraDaBiblioteca({
  pagina,
  nomes,
  buscaId,
  quemId,
  ordemId,
  buscaRef,
  busca,
  lendo,
  onde,
  ordem,
  fichas,
  personagens,
  todas,
  base,
  grupoPorId,
  gruposDaPagina,
  grupoAtivo,
  escreverBusca,
  teclarNaBusca,
  trocarOnde,
  trocarOrdem,
  trocarGrupo,
}: BarraDaBibliotecaProps) {
  // Os chips contam o que a busca e a coluna Fichas deixam.
  const porGrupo = new Map<GrupoDaBiblioteca, number>()
  for (const entrada of base) {
    const deQual = grupoPorId.get(entrada.id)
    if (deQual !== undefined) porGrupo.set(deQual, (porGrupo.get(deQual) ?? 0) + 1)
  }
  let separouOLivro = false

  return (
    <div className="mu-bib-barra">
      <div className="mu-bib-barra__l1">
        <div className="mu-busca">
          <IconeDoMundo nome="busca" />
          <label className="mu-it-sr" htmlFor={buscaId}>
            Buscar {nomes.varios}
          </label>
          <input
            ref={buscaRef}
            id={buscaId}
            className="mu-entrada"
            type="search"
            value={busca}
            placeholder={pagina === 'itens' ? 'Buscar nome ou efeito (cura, chave)' : 'Buscar nome, efeito ou tipo (sangra, fogo)'}
            autoComplete="off"
            spellCheck={false}
            aria-keyshortcuts="/"
            disabled={lendo}
            onChange={(event) => escreverBusca(event.target.value)}
            onKeyDown={teclarNaBusca}
          />
          {busca === '' ? (
            <kbd className="mu-kbd" aria-hidden="true">
              /
            </kbd>
          ) : (
            <button
              type="button"
              className="mu-bt mu-bt--ic mu-bt--p mu-busca__limpar"
              aria-label="Limpar a busca"
              onClick={() => {
                escreverBusca('')
                buscaRef.current?.focus()
              }}
            >
              <IconeDoMundo nome="x" />
            </button>
          )}
        </div>
        <label className="mu-bib-ordem mu-bib-quem-select" htmlFor={quemId}>
          Quem tem
          <select className="mu-entrada" id={quemId} value={onde} onChange={(event) => trocarOnde(event.target.value)}>
            <option value="todas">Todas</option>
            <option value="fichas">Em alguma ficha</option>
            <option value="livro">Só no livro</option>
            {fichas.map((ficha) => (
              <option key={ficha.id} value={ficha.id}>
                {rotuloDaFicha(ficha, personagens)}
              </option>
            ))}
          </select>
        </label>
        <label className="mu-bib-ordem" htmlFor={ordemId}>
          Ordem
          <select
            className="mu-entrada"
            id={ordemId}
            value={ordem}
            onChange={(event) => {
              const nova = ORDENS_DA_BIBLIOTECA.find((opcao) => opcao.ordem === event.target.value)
              if (nova === undefined) return
              trocarOrdem(nova.ordem)
            }}
          >
            {ORDENS_DA_BIBLIOTECA.map((opcao) => (
              <option key={opcao.ordem} value={opcao.ordem}>
                {opcao.rotulo}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!lendo && todas.length > 0 && (
        <div className="mu-bib-chips" role="group" aria-label="Mostrar só um grupo">
          <button type="button" className="mu-chip mu-chip--sem-ret" aria-pressed={grupoAtivo === 'todos'} onClick={() => trocarGrupo('todos')}>
            {nomes.todas} <small className="mu-chip__n">{formatarNumero(base.length)}</small>
          </button>
          {gruposDaPagina.map((dados) => {
            const n = porGrupo.get(dados.id) ?? 0
            const separador = dados.doLivro && !separouOLivro
            if (separador) separouOLivro = true
            return (
              <span key={dados.id} style={{ display: 'contents' }}>
                {separador && <span className="mu-bib-chips__sep" aria-hidden="true" />}
                <button type="button" className="mu-chip mu-chip--sem-ret" aria-pressed={grupoAtivo === dados.id} data-zero={n === 0 ? '' : undefined} onClick={() => trocarGrupo(grupoAtivo === dados.id ? 'todos' : dados.id)}>
                  {dados.nome} <small className="mu-chip__n">{formatarNumero(n)}</small>
                </button>
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
