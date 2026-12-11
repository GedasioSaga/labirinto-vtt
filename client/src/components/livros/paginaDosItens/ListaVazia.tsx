import type { TipoDoCatalogo } from '../../../lib/livros/catalogo'
import type { GRUPOS_DA_PAGINA, GrupoDaBiblioteca } from '../../../lib/livros/gruposDaBiblioteca'
import type { PaginaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'
import type { Personagem } from '../../../lib/personagem'
import type { OndeNaBiblioteca } from '../biblioteca/ColunaDasFichas'
import { IconeDoMundo } from '../icones'
import { NADA_NA_PAGINA, NOVA_DO_TIPO, type NOME_DA_PAGINA } from './textos'

/*
 * A lista do meio sem linha: o livro ainda não tem nada nesta página (juntar
 * das fichas ou criar), ou a busca, o grupo e o "Quem tem" não deixaram nada
 * (o porquê e como voltar a ver tudo). Saiu do `PaginaItens.tsx` (Fase 3 da
 * arrumação).
 */

export interface ListaVaziaProps {
  /** O livro não tem nada nesta página (sem filtro nenhum). */
  semNada: boolean
  pagina: PaginaDaBiblioteca
  nomes: (typeof NOME_DA_PAGINA)[PaginaDaBiblioteca]
  podeGravar: boolean
  juntando: boolean
  podeCriar: boolean
  tipoSugerido: TipoDoCatalogo
  busca: string
  buscando: boolean
  onde: OndeNaBiblioteca
  fichas: readonly Personagem[]
  gruposDaPagina: (typeof GRUPOS_DA_PAGINA)[PaginaDaBiblioteca]
  grupoAtivo: GrupoDaBiblioteca | 'todos'
  juntar: () => void
  criarNovo: () => void
  escreverBusca: (valor: string) => void
  limparTudo: () => void
}

export function ListaVazia({ semNada, pagina, nomes, podeGravar, juntando, podeCriar, tipoSugerido, busca, buscando, onde, fichas, gruposDaPagina, grupoAtivo, juntar, criarNovo, escreverBusca, limparTudo }: ListaVaziaProps) {
  if (semNada) {
    return (
      <div className="mu-bib-vazio">
        <h3>{NADA_NA_PAGINA[pagina].titulo}</h3>
        <p>{NADA_NA_PAGINA[pagina].frase}</p>
        {podeGravar && (
          <div className="mu-bib-vazio__acoes">
            <button type="button" className="mu-bt" disabled={juntando} onClick={() => juntar()}>
              {juntando ? 'Juntando…' : 'Juntar das fichas da pasta'}
            </button>
            <button type="button" className="mu-bt mu-bt--primario" disabled={!podeCriar} onClick={criarNovo}>
              <IconeDoMundo nome="mais" />
              {NOVA_DO_TIPO[tipoSugerido]}
            </button>
          </div>
        )}
      </div>
    )
  }
  const fichaDoFiltro = fichas.find((ficha) => ficha.id === onde)
  const nomeDoGrupo = grupoAtivo === 'todos' ? null : (gruposDaPagina.find((dados) => dados.id === grupoAtivo)?.nome ?? null)
  let titulo: string
  let frase: string
  if (buscando) {
    const ondeBusca = [nomeDoGrupo === null ? null : `em ${nomeDoGrupo}`, fichaDoFiltro === undefined ? null : `de ${fichaDoFiltro.nome}`].filter((parte) => parte !== null).join(' ')
    titulo = `Nada com “${busca.trim()}”${ondeBusca === '' ? '' : ` ${ondeBusca}`}`
    frase = `Tente pelo efeito (cura, escudo, sangra) ou pelo tipo (${pagina === 'itens' ? 'arma, munição' : 'fogo, reação'}).`
  } else if (fichaDoFiltro !== undefined) {
    titulo = `${fichaDoFiltro.nome} não tem ${nomeDoGrupo === null ? nomes.varios : nomeDoGrupo.toLowerCase()} ainda`
    frase = `Arraste uma linha até o nome na coluna Fichas, ou escolha ${pagina === 'itens' ? 'um item' : 'uma habilidade'} e use “Dar a…”.`
  } else if (onde === 'livro') {
    titulo = 'Tudo já está em alguma ficha'
    frase = `Nenhum${pagina === 'itens' ? '' : 'a'} ${nomes.um}${nomeDoGrupo === null ? '' : ` de ${nomeDoGrupo}`} ficou só no livro.`
  } else {
    titulo = `Nada em ${nomeDoGrupo ?? nomes.varios} ainda`
    frase = `Crie com “${NOVA_DO_TIPO[tipoSugerido]}”.`
  }
  return (
    <div className="mu-bib-vazio">
      <h3>{titulo}</h3>
      <p>{frase}</p>
      <div className="mu-bib-vazio__acoes">
        {buscando && (
          <button type="button" className="mu-bt" onClick={() => escreverBusca('')}>
            Limpar a busca
          </button>
        )}
        <button type="button" className="mu-bt" onClick={limparTudo}>
          Ver {nomes.todas.toLowerCase()} {nomes.todas === 'Todas' ? 'as' : 'os'} {nomes.varios}
        </button>
      </div>
    </div>
  )
}
