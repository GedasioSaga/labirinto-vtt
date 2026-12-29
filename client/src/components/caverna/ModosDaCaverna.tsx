import { TECLA_DO_MODO_DA_CAVERNA, useFerramentaDaCaverna, type ModoDaCaverna } from '../../stores/ferramentaDaCaverna'

const MODOS: readonly { readonly id: ModoDaCaverna; readonly nome: string; readonly traco: string }[] = [
  { id: 'mover', nome: 'Mover', traco: 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8' },
  { id: 'cavar', nome: 'Cavar', traco: 'M4.5 9C8 4.5 15 3.5 19.5 6M13 5.6 5.5 20.5M9.5 4.6c2 .2 5 1.6 6.6 3.2' },
  { id: 'encher', nome: 'Encher', traco: 'M3.5 19.5 6 12l4-1.5 2.5 3 .5 6zM13 19.5l-.5-6 2-6 4 .5 2.5 6-1 5.500z' },
  { id: 'salao', nome: 'Salão', traco: 'M6 7c2.5-3 8-3.500 11-1.500S21 12 19 16s-6 4.500-10 3.500S3 15 3.500 12 4.500 8.500 6 7zM11 11.500l2-1 1.500 2-1.500 1.500-2-.5z' },
  { id: 'tunel', nome: 'Túnel', traco: 'M3 8c5 0 5 4.500 9 4.500S17 5 21 5M3 14c4 0 5 5 10 5s4-7.500 8-7.500' },
]

/** O que a mão faz no mapa: anda, cava, enche, contorna um salão ou puxa um túnel. */
export function ModosDaCaverna() {
  const modo = useFerramentaDaCaverna((s) => s.modo)
  const setModo = useFerramentaDaCaverna((s) => s.setModo)
  return (
    <div className="lb-cidade-modos lb-caverna-modos" role="group" aria-label="O que fazer na caverna">
      {MODOS.map((m) => (
        <button key={m.id} type="button" className="lb-cidade-modo" aria-pressed={modo === m.id} title={`${m.nome} (${TECLA_DO_MODO_DA_CAVERNA[m.id]})`} aria-keyshortcuts={String(TECLA_DO_MODO_DA_CAVERNA[m.id])} onClick={() => setModo(m.id)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={m.traco} />
          </svg>
          {m.nome}
        </button>
      ))}
    </div>
  )
}
