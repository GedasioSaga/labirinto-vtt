import { TECLA_DO_MODO, useFerramentaDoBairro, type ModoDoBairro } from '../../stores/ferramentaDoBairro'

const MODOS: readonly { readonly id: ModoDoBairro; readonly nome: string; readonly traco: string }[] = [
  { id: 'mover', nome: 'Mover', traco: 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8' },
  { id: 'bairro', nome: 'Bairro', traco: 'M3 20V11l4.5-4L12 11v9M12 20v-7l4.5-4L21 13v7M3 20h18M6.5 20v-4h2v4M15.5 20v-3h2v3' },
  { id: 'rua', nome: 'Rua', traco: 'M8 3 4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3' },
  { id: 'muralha', nome: 'Muralha', traco: 'M4 21V8h3v2h3V8h4v2h3V8h3v13zM4 14h16M9 21v-4a3 3 0 0 1 6 0v4' },
  { id: 'apagar', nome: 'Apagar', traco: 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20' },
]

/** O que a mão faz no mapa: anda e escolhe, contorna um bairro, puxa uma rua ou uma muralha, ou apaga. */
export function ModosDaCidade() {
  const modo = useFerramentaDoBairro((s) => s.modo)
  const setModo = useFerramentaDoBairro((s) => s.setModo)
  return (
    <div className="lb-cidade-modos" role="group" aria-label="O que fazer na cidade">
      {MODOS.map((m) => (
        <button key={m.id} type="button" className="lb-cidade-modo" aria-pressed={modo === m.id} title={`${m.nome} (${TECLA_DO_MODO[m.id]})`} aria-keyshortcuts={String(TECLA_DO_MODO[m.id])} onClick={() => setModo(m.id)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={m.traco} />
          </svg>
          {m.nome}
        </button>
      ))}
    </div>
  )
}
