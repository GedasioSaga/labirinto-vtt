import { useId, useLayoutEffect, useRef } from 'react'
import type { SetaDoFluxo } from '../../lib/preparo/tipos'
import { CabecaDoPainel } from './CabecaDoPainel'

interface PainelDaSetaProps {
  seta: SetaDoFluxo
  de: string
  para: string
  daEscolha: boolean
  editavel: boolean
  aoEscrever: (rotulo: string) => void
  aoFechar: () => void
  aoIr: (ponta: 'de' | 'para') => void
  aoTirar: () => void
}

/** UMA SETA ESCOLHIDA: de onde sai, aonde leva e o que precisa acontecer para seguir por ela. Abre com o cursor no texto. */
export function PainelDaSeta({ seta, de, para, daEscolha, editavel, aoEscrever, aoFechar, aoIr, aoTirar }: PainelDaSetaProps) {
  const campo = useRef<HTMLInputElement>(null)
  const id = useId()
  useLayoutEffect(() => campo.current?.focus({ preventScroll: true }), [])
  return (
    <>
      <CabecaDoPainel titulo="Esta seta" aoFechar={aoFechar} />
      <section className="fx-bloco">
        <p className="fx-caminho-da-seta">
          De{' '}
          <button type="button" className="fx-link" onClick={() => aoIr('de')}>
            {de}
          </button>{' '}
          para{' '}
          <button type="button" className="fx-link" onClick={() => aoIr('para')}>
            {para}
          </button>
        </p>
        <label className="pr-campo" htmlFor={id}>
          <span className="pr-campo__rotulo">{daEscolha ? 'O que o grupo decidiu' : 'O que leva até lá'}</span>
          <input
            ref={campo}
            id={id}
            className="pr-campo__entrada"
            value={seta.rotulo}
            maxLength={120}
            readOnly={!editavel}
            placeholder={daEscolha ? 'se confiarem no capitão' : 'pode ficar em branco'}
            onChange={(evento) => aoEscrever(evento.target.value)}
            onKeyDown={(evento) => {
              if (evento.key !== 'Enter' && evento.key !== 'Escape') return
              evento.preventDefault()
              evento.stopPropagation()
              aoFechar()
            }}
          />
        </label>
      </section>
      {editavel && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--perigo fx-apagar" onClick={aoTirar}>
          Tirar esta seta
        </button>
      )}
    </>
  )
}
