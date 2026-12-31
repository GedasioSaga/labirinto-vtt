import { TECLA_DO_MODO_DO_RELEVO, useFerramentaDoRelevo, type ModoDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'

const MODOS: readonly { readonly id: ModoDoRelevo; readonly nome: string; readonly traco: string }[] = [
  { id: 'mover', nome: 'Escolher', traco: 'M6 3.5v15l4-3.6 2.7 6 2.6-1.2-2.7-5.8 5.4-.4z' },
  { id: 'montanha', nome: 'Montanha', traco: 'M2.5 20 9 7l4 7 2.5-4 6 10zM7 11l2 2 2-2.5' },
  { id: 'altura', nome: 'Altura', traco: 'M7 20V6m0 0L3.5 9.5M7 6l3.5 3.5M17 4v14m0 0 3.5-3.5M17 18l-3.5-3.5' },
  { id: 'penhasco', nome: 'Penhasco', traco: 'M3 6h9v5l-1.5 3L12 17v3h9M6 9v2M9 9v3M7 14v3' },
  { id: 'passagem', nome: 'Passagem', traco: 'M3 20h4v-4h4v-4h4V8h4V4h2' },
  { id: 'material', nome: 'Material', traco: 'M4 17c0-3 4-3 4-6L16 3l5 5-8 8c-3 0-3 4-6 4-1.5 0-3-1-3-3zM13 6l5 5' },
  { id: 'apagar', nome: 'Apagar', traco: 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20' },
  { id: 'agua', nome: 'Água', traco: 'M3 5h7c2 0 3 1 3 3v7M7 5v0M17 5v10M13 15c0 2-1 2.5-2 2.5M9 8v5M3 20c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0' },
  { id: 'plantas', nome: 'Plantas e pedras', traco: 'M8 20v-6m0 0c-3 0-4.5-1.7-4.5-4S5.5 4 8 4s4.5 3.7 4.5 6-1.5 4-4.5 4zM8 14V9M12.5 20c0-2.6 1.5-4.5 4-4.5s4.5 1.9 4.5 4.5z' },
  { id: 'vulcao', nome: 'Vulcão', traco: 'M2.5 20 8.5 10.5c1 .9 2 1.3 3.5 1.3s2.5-.4 3.5-1.3L21.5 20zM11 12v3.5c0 1-1.2 1.2-1.2 2.4M13.6 12v2.2M9.5 7.5c-1.3-1.7.9-2.4.2-4M14 7.5c1.5-1.4-.6-2.6.7-4.5' },
]

/** O que a mão faz no mapa. O Barranco de terra é a ferramenta de sempre, com o dado e o painel dela, a um clique daqui. */
export function ModosDoRelevo() {
  const modo = useFerramentaDoRelevo((s) => s.modo)
  const setModo = useFerramentaDoRelevo((s) => s.setModo)
  const noBarranco = useMapStore((s) => s.activeTool === 'barranco')
  const setActiveTool = useMapStore((s) => s.setActiveTool)
  return (
    <>
      <div className="lb-cidade-modos lb-relevo-modos" role="group" aria-label="O que fazer no relevo">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            className="lb-cidade-modo"
            aria-pressed={!noBarranco && modo === m.id}
            title={`${m.nome} (${TECLA_DO_MODO_DO_RELEVO[m.id]})`}
            aria-keyshortcuts={String(TECLA_DO_MODO_DO_RELEVO[m.id])}
            onClick={() => {
              setModo(m.id)
              if (noBarranco) setActiveTool('relevo')
            }}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={m.traco} />
            </svg>
            {m.nome}
          </button>
        ))}
      </div>
      <button type="button" className="lb-btn lb-btn--block" aria-pressed={noBarranco} title="A beira de terra de antes, com risco, área alta e rampa" onClick={() => setActiveTool(noBarranco ? 'relevo' : 'barranco')}>
        {noBarranco ? 'Voltar ao relevo com altura' : 'Barranco de terra'}
      </button>
    </>
  )
}
