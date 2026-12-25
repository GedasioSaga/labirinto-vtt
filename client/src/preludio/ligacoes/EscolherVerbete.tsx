import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Dialogo } from '../../components/grimorio/Dialogo'
import { compararTitulos, naCampanha, ROTULO_DO_TIPO, semAcento } from '../../lib/preparo/enciclopedia'
import { TIPOS_QUE_SE_LIGAM } from '../../lib/preparo/ligacoes'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import type { Verbete } from '../../lib/preparo/tipos'
import { Retrato } from '../enciclopedia/Imagens'
import { retratoDe } from '../enciclopedia/pastas/CartaoDoVerbete'
import { usePreludio } from '../estado/preludio'
import '../enciclopedia/lixeira.css'
import './ligacoes.css'

/**
 * ESCOLHER ALGUÉM (ou um lugar, uma facção, um item) pelo nome: para ligar a
 * outro verbete, pôr num evento da linha do tempo ou trazer para a Teia. Busca
 * pelo nome e pelos apelidos; seta para baixo vai à lista; Enter na busca
 * escolhe o primeiro.
 */

/** A lista mostra até aqui; o resto aparece digitando. */
const NA_LISTA = 60

interface ListaParaEscolherProps {
  /** Quem não se oferece: o próprio, quem já está. */
  fora: ReadonlySet<string>
  aoEscolher: (verbete: Verbete) => void
}

export function ListaParaEscolher({ fora, aoEscolher }: ListaParaEscolherProps) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhaId = usePreludio((estado) => estado.campanhaId)
  const [busca, setBusca] = useState('')
  const lista = useRef<HTMLUListElement>(null)
  const campo = useRef<HTMLInputElement>(null)

  const candidatos = useMemo(
    () =>
      [...verbetes.values()]
        .filter((verbete) => TIPOS_QUE_SE_LIGAM.includes(verbete.tipo) && !fora.has(verbete.id) && !estaNaLixeira(verbete) && naCampanha(verbete, campanhaId))
        .sort((a, b) => TIPOS_QUE_SE_LIGAM.indexOf(a.tipo) - TIPOS_QUE_SE_LIGAM.indexOf(b.tipo) || compararTitulos(a.titulo, b.titulo)),
    [verbetes, campanhaId, fora],
  )
  const procurado = semAcento(busca.trim()).toLowerCase()
  const achados = useMemo(() => (procurado === '' ? candidatos : candidatos.filter((verbete) => [verbete.titulo, ...verbete.apelidos].some((nome) => semAcento(nome).toLowerCase().includes(procurado)))), [candidatos, procurado])
  const naTela = achados.slice(0, NA_LISTA)

  const itens = () => [...(lista.current?.querySelectorAll<HTMLButtonElement>('.pr-escolha__item') ?? [])]
  const aoTeclarNaBusca = (evento: KeyboardEvent<HTMLInputElement>) => {
    const primeiro = naTela[0]
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      itens()[0]?.focus()
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      if (procurado !== '' && primeiro !== undefined) aoEscolher(primeiro)
    }
  }
  const aoTeclarNaLista = (evento: KeyboardEvent<HTMLUListElement>) => {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return
    evento.preventDefault()
    const todos = itens()
    const atual = todos.findIndex((item) => item === document.activeElement)
    if (evento.key === 'ArrowUp' && atual <= 0) campo.current?.focus()
    else todos[Math.min(todos.length - 1, atual + (evento.key === 'ArrowDown' ? 1 : -1))]?.focus()
  }

  return (
    <div className="pr-por-dentro">
      <label className="pr-por-dentro__busca" data-gr-foco>
        <span className="pr-sr">Procurar pelo nome</span>
        <input ref={campo} type="search" className="pr-filtro__campo" placeholder="Procurar pelo nome ou apelido" autoComplete="off" value={busca} onChange={(evento) => setBusca(evento.target.value)} onKeyDown={aoTeclarNaBusca} />
      </label>
      <ul ref={lista} className="pr-escolha pr-por-dentro__lista" aria-label="Verbetes" onKeyDown={aoTeclarNaLista}>
        {naTela.map((verbete) => (
          <li key={verbete.id}>
            <button type="button" className="pr-escolha__item pr-por-dentro__item lg-escolha" onClick={() => aoEscolher(verbete)}>
              <Retrato nome={verbete.titulo} midia={retratoDe(verbete)} tamanho="p" />
              <span className="pr-por-dentro__nome">{verbete.titulo || 'Sem nome'}</span>
              <span className="pr-escolha__detalhe">{ROTULO_DO_TIPO[verbete.tipo].um}</span>
            </button>
          </li>
        ))}
        {achados.length === 0 && (
          <li className="pr-quieto pr-por-dentro__nada" role="status">
            {procurado !== '' ? `Ninguém com "${busca.trim()}" no nome.` : 'Não há mais ninguém para escolher nesta campanha.'}
          </li>
        )}
        {achados.length > NA_LISTA && <li className="pr-quieto pr-por-dentro__nada">Mais {achados.length - NA_LISTA}: escreva o nome para achar.</li>}
      </ul>
    </div>
  )
}

interface EscolherVerbeteProps extends ListaParaEscolherProps {
  aberto: boolean
  titulo: string
  descricao: string
  aoFechar: () => void
}

export function EscolherVerbete({ aberto, titulo, descricao, aoFechar, ...lista }: EscolherVerbeteProps) {
  return (
    <Dialogo aberto={aberto} pequeno titulo={titulo} descricao={descricao} onFechar={aoFechar}>
      <ListaParaEscolher {...lista} />
    </Dialogo>
  )
}
