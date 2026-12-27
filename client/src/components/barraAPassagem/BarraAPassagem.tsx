import { useEffect, useId, useMemo, useRef, type RefObject } from 'react'
import { barraPassagemEscolhida, objetoBarraPassagem, passagemDosVarios, porQueNaoBarra } from '../../lib/obstaculosDeObjeto'
import { abreEFechaLigado, passagemFechada, passagemQuebrada } from '../../regras/abreEFecha/estado'
import { verboDaPassagem } from '../../regras/abreEFecha/textos'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { ControleParado, MotivoDeEstarParado } from '../controleParado/ControleParado'
import { Toggle } from '../Toggle'

/** O mesmo nome na ficha do objeto, no botão direito e na seleção de vários. */
export const BARRA_A_PASSAGEM = 'Barra a passagem'

interface BarraNaFichaProps {
  prop: Prop
  /** Tira o "Oculto para jogadores" e o "Secreto" do objeto. */
  onMostrar: () => void
}

/**
 * "Barra a passagem" no alto da ficha do objeto (pedido do dono, 24/12/2026: a chave existia dentro da pasta "No mapa" e
 * ele não achou). O objeto em que se pisa mostra a chave parada, com o motivo.
 */
export function BarraNaFicha({ prop, onMostrar }: BarraNaFichaProps) {
  const setPropBarraPassagem = useMapStore((state) => state.setPropBarraPassagem)
  const moverPassagem = useMapStore((state) => state.moverPassagem)
  const textoId = useId()
  const campo = useRef<HTMLDivElement>(null)
  const nunca = porQueNaoBarra(prop)
  // Na peça que abre e fecha, a chave parada mostra o que ela faz agora.
  const barra = abreEFechaLigado(prop) ? passagemFechada(prop) : barraPassagemEscolhida(prop)
  // Escondido, o objeto não barra: seria uma parede invisível que conta que há algo ali.
  const esperaAparecer = barra && !objetoBarraPassagem(prop)
  return (
    <div className="lb-field" ref={campo}>
      <Toggle label={BARRA_A_PASSAGEM} checked={barra} disabled={nunca !== null} onChange={(ligada) => setPropBarraPassagem(prop.id, ligada)} describedBy={esperaAparecer || abreEFechaLigado(prop) ? undefined : textoId} />
      {nunca !== null && abreEFechaLigado(prop) && !passagemQuebrada(prop) ? (
        <ControleParado botao={verboDaPassagem(prop, passagemFechada(prop))} aoResolver={() => moverPassagem(prop.id)} controle={campo}>
          {nunca}
        </ControleParado>
      ) : nunca !== null ? (
        <MotivoDeEstarParado id={textoId}>{nunca}</MotivoDeEstarParado>
      ) : esperaAparecer ? (
        <ControleParado botao="Mostrar aos jogadores" aoResolver={onMostrar} controle={campo}>
          Escondido dos jogadores: só barra quando você mostrar.
        </ControleParado>
      ) : (
        <p id={textoId} className="lb-field__hint">
          A ficha do jogador não atravessa este objeto. Você, mestre, atravessa sempre.
        </p>
      )}
    </div>
  )
}

interface BarraNoMenuProps {
  ids: readonly string[]
  itemRef: RefObject<HTMLButtonElement | null>
  onPassar: () => void
  onClose: () => void
}

/** O item do botão direito: todos barrando, desliga; senão, liga os que podem. Um passo do Ctrl+Z. */
export function BarraNoMenu({ ids, itemRef, onPassar, onClose }: BarraNoMenuProps) {
  const props = useMapStore((state) => state.map.props)
  const { podem, barram, motivo } = useMemo(() => passagemDosVarios(props, new Set(ids)), [props, ids])
  const todos = podem.length > 0 && barram === podem.length
  return (
    <>
      <button
        ref={itemRef}
        type="button"
        role="menuitemcheckbox"
        aria-checked={todos}
        aria-disabled={motivo !== null}
        tabIndex={-1}
        className="lb-portamenu__item lb-menusel__pai"
        title={motivo ?? undefined}
        onPointerEnter={(event) => {
          event.currentTarget.focus()
          onPassar()
        }}
        onClick={() => {
          if (motivo !== null) return
          useMapStore.getState().setPropBarraPassagem(podem, !todos)
          onClose()
        }}
      >
        <span>{BARRA_A_PASSAGEM}</span>
        <span className="lb-menusel__marca" aria-hidden="true">
          {todos ? '✓' : ''}
        </span>
      </button>
      {motivo !== null && <p className="lb-menusel__motivo">{motivo}</p>}
    </>
  )
}

/** A linha do "Mudar vários", no molde do "Travados": uns barram e outros não, o clique liga todos. */
export function BarraDeVarios({ ids }: { ids: readonly string[] }) {
  const props = useMapStore((state) => state.map.props)
  const setPropBarraPassagem = useMapStore((state) => state.setPropBarraPassagem)
  const { podem, barram, motivo } = useMemo(() => passagemDosVarios(props, new Set(ids)), [props, ids])
  const caixa = useRef<HTMLInputElement>(null)
  const motivoId = useId()
  // A cada render: o clique nativo zera o `indeterminate` antes de o React devolver o `checked`.
  useEffect(() => {
    if (caixa.current !== null) caixa.current.indeterminate = barram > 0 && barram < podem.length
  })
  if (ids.length === 0) return null
  const fora = ids.length - podem.length
  const todos = podem.length > 0 && barram === podem.length
  return (
    <div className="lb-field">
      <label className="lb-switch">
        <span>
          {BARRA_A_PASSAGEM} {podem.length > 0 && <span className="lb-num lb-varios__quantos">{`${barram} de ${podem.length}`}</span>}
        </span>
        <span className="lb-switch__track">
          <input
            ref={caixa}
            className="lb-switch__input"
            type="checkbox"
            checked={todos}
            disabled={motivo !== null}
            aria-describedby={motivo === null ? undefined : motivoId}
            onChange={() => setPropBarraPassagem(podem, !todos)}
          />
        </span>
      </label>
      {motivo !== null && <MotivoDeEstarParado id={motivoId}>{motivo}</MotivoDeEstarParado>}
      {motivo === null && fora > 0 && (
        <p className="lb-field__hint">{fora === 1 ? '1 objeto nunca barra: a ficha pisa em cima dele.' : `${fora} objetos nunca barram: a ficha pisa em cima deles.`}</p>
      )}
    </div>
  )
}
