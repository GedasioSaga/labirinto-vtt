import { useId, useMemo } from 'react'
import { cadeadoDoItem, contarTravados, type ContagemDosTravados } from '../../lib/edicaoEmMassa/mudarVarios'
import { editandoUmPiso } from '../../lib/pisos'
import { useMapStore } from '../../stores/mapStore'
import { Toggle } from '../Toggle'

type Loja = ReturnType<typeof useMapStore.getState>

const NENHUM_TRAVADO: ContagemDosTravados = { todos: 0, fora: 0 }

const cadeadoDoSozinho = ({ map, selection }: Loja): ReturnType<typeof cadeadoDoItem> => (selection.length === 1 ? cadeadoDoItem(map, selection[0]) : null)

/** A luz, a parede (a porta também), a escada e o texto não têm o "Travado" na ficha deles, e "Mudar vários" os trava. */
function sozinhoSemCadeadoNaFicha({ map, selection }: Loja): boolean {
  if (selection.length !== 1) return false
  const [{ kind, id }] = selection
  if (kind === 'drawing') return map.drawings.some((desenho) => desenho.id === id && desenho.kind === 'text')
  return kind === 'light' || kind === 'wall' || kind === 'stair'
}

/** Os travados do piso, contados só com `ligado`: sem ele o arrasto não acorda quem chama. */
export function useTravadosDoPiso(ligado: boolean): ContagemDosTravados {
  const map = useMapStore((state) => (ligado ? state.map : null))
  const piso = useMapStore((state) => state.pisoAtivo)
  const selection = useMapStore((state) => state.selection)
  return useMemo(() => (map === null ? NENHUM_TRAVADO : contarTravados(map, piso, selection)), [map, piso, selection])
}

/** O laço e o Ctrl+A pulam o travado: sem este botão, a sala travada inteira só se soltaria item por item. */
export function DestravarTudo({ quantos }: { quantos: number }) {
  const ondeConta = useMapStore((state) => (editandoUmPiso(state.map, state.pisoAtivo) ? 'neste piso' : 'nesta cena'))
  const destravar = useMapStore((state) => state.destravarTodosDoPiso)
  return (
    <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => destravar()}>
      {`Destravar tudo ${ondeConta} (${quantos.toLocaleString('pt-BR')})`}
    </button>
  )
}

/**
 * O CADEADO DE UM ITEM SÓ (22/12/2026, item 26): o que "Mudar vários" trava tem de se soltar com o item escolhido sozinho.
 * O interruptor entra só para quem não o tem na própria ficha; o "Destravar tudo", quando há outros travados.
 */
export function CadeadoDoItem() {
  const dicaId = useId()
  const cadeado = useMapStore(cadeadoDoSozinho)
  const semOProprio = useMapStore(sozinhoSemCadeadoNaFicha)
  const travar = useMapStore((state) => state.travarOsVarios)
  const travado = cadeado === 'travado'
  const { todos, fora } = useTravadosDoPiso(travado)
  if (cadeado === null || (!semOProprio && fora === 0)) return null
  return (
    <section className="lb-section" aria-label="Cadeado">
      <h2 className="lb-eyebrow">Cadeado</h2>
      {semOProprio && (
        <div className="lb-field">
          <Toggle label="Travar no lugar" checked={travado} onChange={travar} describedBy={travado ? dicaId : undefined} />
          {travado && (
            <p className="lb-field__hint" id={dicaId}>
              Não se move nem muda de tamanho no mapa.
            </p>
          )}
        </div>
      )}
      {fora > 0 && <DestravarTudo quantos={todos} />}
    </section>
  )
}
