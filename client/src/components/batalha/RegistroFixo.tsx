import { useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import './registroFixo.css'

/**
 * O PAINEL FIXO DO REGISTRO (pedido do dono de 02/11/2026: "um log para ver quem deu dano em quem", resposta "Painel
 * fixo na tela"): na lateral direita, com umas 8 linhas à vista, sem tapar a fila de cartas nem o menu da vez. A lista
 * inteira está sempre nele: a caixa rola, e "Ver tudo" a leva até o pé da tela.
 *
 * É a mesma casca no mapa do mestre, na tela do jogador, na Arena, no site e na faixa Dragon Ball; quem monta põe a
 * lista dentro. A faixa da ordem manda no alto dele: começa logo abaixo dela, na altura que ela tiver.
 */

export interface RegistroFixoProps {
  /** O `id` que o botão "Registro" da faixa aponta (`aria-controls`). */
  id: string
  /** Quantas linhas o registro tem. */
  total: number
  /** A faixa da ordem dos turnos: o painel começa abaixo dela. */
  faixa: RefObject<HTMLElement | null>
  /** Onde ele mora: ausente = preso na janela, ao lado de quem monta; `null` = o lugar ainda não existe; elemento = dentro dele (a coluna da Arena). */
  lugar?: HTMLElement | null
  /** Mestre: o que o Ctrl+Z desfaz agora, a frase inteira. Ausente = aqui o Ctrl+Z não desfaz nada. */
  ctrlZ?: string | null
  /** Mestre: o aviso do Desfazer, no pé do painel, onde não cobre nada; `''` = nenhum agora. Ausente = quem monta não tem avisos. */
  aviso?: string
  onRecolher: () => void
  children: ReactNode
}

/** O fundo da faixa, contado do alto do bloco em que o painel está preso (a janela, ou a tela embaixo da barra da visão de teste). */
function medirOFundo(painel: HTMLElement, faixa: HTMLElement): void {
  const alto = painel.getBoundingClientRect().top - (Number.parseFloat(getComputedStyle(painel).top) || 0)
  painel.style.setProperty('--bt-faixa-fundo', `${Math.round(faixa.getBoundingClientRect().bottom - alto)}px`)
}

export function RegistroFixo({ id, total, faixa, lugar, ctrlZ = null, aviso, onRecolher, children }: RegistroFixoProps) {
  const tituloId = useId()
  const listaId = useId()
  const painel = useRef<HTMLElement>(null)
  const [tudo, setTudo] = useState(false)

  // Antes da pintura: o painel já nasce no lugar. A faixa cresce com a dica, o recado e as cartas que chegam.
  useLayoutEffect(() => {
    const [elemento, daFaixa] = [painel.current, faixa.current]
    if (lugar !== undefined || elemento === null || daFaixa === null) return
    const medir = () => medirOFundo(elemento, daFaixa)
    medir()
    window.addEventListener('resize', medir)
    const tamanho = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    tamanho?.observe(daFaixa)
    return () => {
      window.removeEventListener('resize', medir)
      tamanho?.disconnect()
    }
  }, [faixa, lugar])

  if (lugar === null) return null
  const conteudo = (
    <aside ref={painel} id={id} className="bt-registro-fixo" aria-labelledby={tituloId} data-tudo={tudo ? 'sim' : 'nao'} data-lugar={lugar === undefined ? undefined : 'coluna'}>
      <header className="bt-registro-fixo__cab">
        <h3 className="bt-registro-fixo__titulo" id={tituloId}>
          Registro
          {total > 0 && <small aria-label={total === 1 ? '1 linha' : `${total} linhas`}>{total}</small>}
        </h3>
        {total > 0 && (
          <button type="button" className="bt-registro-fixo__acao" aria-expanded={tudo} aria-controls={listaId} onClick={() => setTudo((antes) => !antes)}>
            {tudo ? 'Ver menos' : 'Ver tudo'}
          </button>
        )}
        <button type="button" className="bt-registro-fixo__acao bt-registro-fixo__acao--icone" aria-label="Recolher o registro" title="Recolher o registro" onClick={onRecolher}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" />
          </svg>
        </button>
      </header>
      {ctrlZ !== null && <p className="bt-registro-fixo__tecla">{ctrlZ}</p>}
      <div className="bt-registro-fixo__rolo" id={listaId}>
        {children}
      </div>
      {/* Montado mesmo vazio: o leitor de tela só anuncia o texto que chega numa região que já existia. */}
      {aviso !== undefined && (
        <p className="bt-registro-fixo__aviso" role="status">
          {aviso !== '' && <span>{aviso}</span>}
        </p>
      )}
    </aside>
  )
  return lugar === undefined ? conteudo : createPortal(conteudo, lugar)
}
