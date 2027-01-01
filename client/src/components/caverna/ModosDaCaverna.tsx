import { TECLA_DO_MODO_DA_CAVERNA, useFerramentaDaCaverna, type ModoDaCaverna } from '../../stores/ferramentaDaCaverna'

const MODOS: readonly { readonly id: ModoDaCaverna; readonly nome: string; readonly traco: string }[] = [
  { id: 'mover', nome: 'Mover', traco: 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8' },
  { id: 'cavar', nome: 'Cavar', traco: 'M4.5 9C8 4.5 15 3.5 19.5 6M13 5.6 5.5 20.5M9.5 4.6c2 .2 5 1.6 6.6 3.2' },
  { id: 'encher', nome: 'Encher', traco: 'M3.5 19.5 6 12l4-1.5 2.5 3 .5 6zM13 19.5l-.5-6 2-6 4 .5 2.5 6-1 5.500z' },
  { id: 'salao', nome: 'Salão', traco: 'M6 7c2.5-3 8-3.500 11-1.500S21 12 19 16s-6 4.500-10 3.500S3 15 3.500 12 4.500 8.500 6 7zM11 11.500l2-1 1.500 2-1.500 1.500-2-.5z' },
  { id: 'tunel', nome: 'Túnel', traco: 'M3 8c5 0 5 4.500 9 4.500S17 5 21 5M3 14c4 0 5 5 10 5s4-7.500 8-7.500' },
  { id: 'niveis', nome: 'Níveis', traco: 'M3 20h5v-5h5v-5h5V5h3M3 20v-2M12 4 9.500 6.500M12 4l2.500 2.500M12 4v4' },
  { id: 'abismo', nome: 'Abismo', traco: 'M3 6h4l1.500 4h2L12 20l1.500-10h2L17 6h4M8 6h8' },
  { id: 'ponte', nome: 'Ponte', traco: 'M3 9c5 3 13 3 18 0M3 14c5 3 13 3 18 0M3 6v10M21 6v10M8 11v5M12 11.500v5M16 11v5' },
  { id: 'agua', nome: 'Água', traco: 'M12 3.500c3 4 5.500 6.800 5.500 10.200a5.500 5.500 0 0 1-11 0C6.500 10.300 9 7.500 12 3.500zM9.200 14.200a2.900 2.900 0 0 0 2.600 2.900' },
  { id: 'luz', nome: 'Luz', traco: 'M12 3c2.300 2.600 3.500 4.300 3.500 6.300a3.500 3.500 0 0 1-7 0c0-1.300.7-2.400 1.700-3.400.2 1 .7 1.600 1.300 1.900C11.300 6.300 11.400 4.600 12 3zM9.800 14.500h4.400M10.600 14.500 11.200 21h1.600l.6-6.500' },
  { id: 'enfeites', nome: 'Plantas e pedras', traco: 'M8 14.5V9.500M8 11c-3 0-4.500-1.600-4.500-4.500C6.500 6.500 8 8 8 11zM8 9.500c0-3 1.500-4.800 4.500-5C12.500 7.500 11 9.300 8 9.500zM3 20c0-3 2-5.500 5-5.500s5 2.500 5 5.500zM14 20l1-4 2.500-1.500L20.500 16l.5 4z' },
  { id: 'apagar', nome: 'Apagar', traco: 'M8.500 19.500 4 15l9.500-9.500a1.800 1.800 0 0 1 2.500 0l3 3a1.800 1.800 0 0 1 0 2.500l-8.500 8.500zM9 10l5 5M8.500 19.500H20' },
]

/** O que a mão faz no mapa: anda, cava, enche, contorna um salão, puxa um túnel, pinta um nível ou um abismo, liga os dois lados com uma ponte, pinta água, põe luz, tira e põe planta e pedra ou apaga o que pôs. */
export function ModosDaCaverna() {
  const modo = useFerramentaDaCaverna((s) => s.modo)
  const setModo = useFerramentaDaCaverna((s) => s.setModo)
  return (
    <div className="lb-cidade-modos lb-caverna-modos" role="group" aria-label="O que fazer na caverna">
      {MODOS.map((m) => (
        <button key={m.id} type="button" className="lb-cidade-modo" aria-pressed={modo === m.id} title={`${m.nome} (${TECLA_DO_MODO_DA_CAVERNA[m.id]})`} aria-keyshortcuts={TECLA_DO_MODO_DA_CAVERNA[m.id]} onClick={() => setModo(m.id)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={m.traco} />
          </svg>
          {m.nome}
        </button>
      ))}
    </div>
  )
}
