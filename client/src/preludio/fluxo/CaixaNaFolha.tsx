import { memo, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { ROTULO_DA_CAIXA, type TipoDeCaixa } from '../../lib/preparo/fluxo'
import { IconeDaCaixa } from './icones'
import { SEM_NOME } from './nomesDasCaixas'

/** Como a caixa está no jogo: onde o grupo está, por onde ele passou, o que pode vir agora e o que já não acontece. */
export type NoCaminho = 'agora' | 'passou' | 'seguinte' | 'apagada' | null

/** Com o nome de antes todo marcado (a primeira letra o troca), ou já com o começo digitado e o cursor depois dele. */
export type ComoAbriu = 'marcado' | 'digitado'

export type ComoFechou = 'enter' | 'esc' | 'fora'

interface CaixaNaFolhaProps {
  id: string
  tipo: TipoDeCaixa
  /** O que se lê: o escrito, ou o nome do que está ligado. */
  nome: string
  /** O que o mestre escreveu nela. */
  texto: string
  passo: number | undefined
  noCaminho: NoCaminho
  ligada: 'mapa' | 'verbete' | null
  quebrada: string | null
  naLixeira: boolean
  escolhida: boolean
  noTab: boolean
  /** Como o nome se abriu para escrever; `null` = fechado. */
  editando: ComoAbriu | null
  editavel: boolean
  aoEscrever: (id: string, texto: string) => void
  aoFecharNome: (id: string, como: ComoFechou) => void
}

/** UMA CAIXA DO FLUXO. O lugar dela é do `ControleDaFolha`; aqui só o que se lê. Escrever o nome é nela mesma. */
export const CaixaNaFolha = memo(function CaixaNaFolha({ id, tipo, nome, texto, passo, noCaminho, ligada, quebrada, naLixeira, escolhida, noTab, editando, editavel, aoEscrever, aoFecharNome }: CaixaNaFolhaProps) {
  const campo = useRef<HTMLTextAreaElement>(null)
  const fechado = useRef(false)
  useLayoutEffect(() => {
    if (editando === null) return
    fechado.current = false
    campo.current?.focus({ preventScroll: true })
    if (editando === 'marcado') campo.current?.select()
    else campo.current?.setSelectionRange(campo.current.value.length, campo.current.value.length)
  }, [editando])
  const fechar = (como: ComoFechou) => {
    if (fechado.current) return
    fechado.current = true
    aoFecharNome(id, como)
  }
  const aoTeclar = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    // As teclas do texto são do texto: nem a folha nem a tela do Prelúdio as veem.
    evento.stopPropagation()
    if (evento.key !== 'Escape' && (evento.key !== 'Enter' || evento.shiftKey)) return
    evento.preventDefault()
    fechar(evento.key === 'Enter' ? 'enter' : 'esc')
  }
  const classe = ['fx-caixa', `fx-tipo--${tipo}`, noCaminho !== null && `fx-caixa--${noCaminho}`, editando !== null && 'fx-caixa--editando'].filter(Boolean).join(' ')
  const estado = noCaminho === 'agora' ? ', o grupo está aqui' : passo !== undefined ? `, passo ${passo} do grupo` : noCaminho === 'seguinte' ? ', pode vir agora' : noCaminho === 'apagada' ? ', não aconteceu' : ''
  return (
    <div className={classe} data-caixa={id}>
      <button type="button" className="fx-caixa__corpo" aria-pressed={escolhida} aria-label={`${ROTULO_DA_CAIXA[tipo]}: ${nome || SEM_NOME}${estado}${quebrada === null ? '' : `. ${quebrada}`}`} tabIndex={noTab ? 0 : -1}>
        <span className="fx-caixa__topo">
          <IconeDaCaixa tipo={tipo} />
          <span className="fx-caixa__tipo">{ROTULO_DA_CAIXA[tipo]}</span>
          {ligada !== null && (
            <span className={`fx-caixa__ligada${quebrada === null ? '' : ' fx-caixa__ligada--quebrada'}`} title={quebrada ?? (ligada === 'mapa' ? 'Ligada a um mapa' : 'Ligada a um verbete')}>
              {naLixeira ? 'na Lixeira' : quebrada !== null ? 'link perdido' : ligada === 'mapa' ? 'no mapa' : 'no Prelúdio'}
            </span>
          )}
        </span>
        <span className={`fx-caixa__nome${nome === '' ? ' fx-caixa__nome--vazio' : ''}`}>{nome || SEM_NOME}</span>
      </button>
      {passo !== undefined && (
        <span className="fx-caixa__passo" aria-hidden="true">
          {passo}
        </span>
      )}
      {editando !== null && (
        <textarea
          ref={campo}
          className="fx-caixa__campo"
          data-por-cima=""
          rows={2}
          maxLength={160}
          value={texto}
          aria-label="O que acontece aqui"
          placeholder={nome || 'O que acontece aqui?'}
          onChange={(evento) => aoEscrever(id, evento.target.value.replace(/\n/g, ' '))}
          onKeyDown={aoTeclar}
          onBlur={() => fechar('fora')}
        />
      )}
      {editavel && tipo !== 'fim' && (
        <span className="fx-puxar" data-puxar="" title="Clique para criar a próxima, ou puxe até outra caixa">
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M10 5v10M5.5 10.5L10 15l4.5-4.5" />
          </svg>
        </span>
      )}
    </div>
  )
})
