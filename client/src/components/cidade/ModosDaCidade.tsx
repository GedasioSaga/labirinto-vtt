import { marDaCosta } from '../../regras/cidade/obstaculos'
import { SO_COM_MAR, TECLA_DO_MODO, useFerramentaDoBairro, type ModoDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import './mar.css'

const MODOS: readonly { readonly id: ModoDoBairro; readonly nome: string; readonly traco: string }[] = [
  // O primeiro é o cartão da cidade inteira, com as casinhas do botão da barra; a mão dele anda no mapa e escolhe.
  { id: 'mover', nome: 'A cidade', traco: 'M3 20V11l4.5-4L12 11v9M12 20v-7l4.5-4L21 13v7M3 20h18M6.5 20v-4h2v4M15.5 20v-3h2v3' },
  { id: 'bairro', nome: 'Bairro', traco: 'M4.5 8.5 11 4l8.5 3L21 16l-8 4.5L4 17zM9 15.5v-4l3.2-2.7 3.2 2.7v4z' },
  { id: 'rua', nome: 'Rua', traco: 'M8 3 4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3' },
  { id: 'muralha', nome: 'Muralha', traco: 'M4 21V8h3v2h3V8h4v2h3V8h3v13zM4 14h16M9 21v-4a3 3 0 0 1 6 0v4' },
  { id: 'apagar', nome: 'Apagar', traco: 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20' },
  { id: 'cais', nome: 'Cais', traco: 'M12 8.5V21M12 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8 11.5h8M4.5 14c0 4 3.4 7 7.5 7s7.5-3 7.5-7M3 15.8 4.5 14l1.8 1.5M17.7 15.5l1.8-1.5 1.5 1.8' },
  { id: 'agua', nome: 'Água', traco: 'M3 8c1.8 0 1.8 1.6 3.6 1.6S8.4 8 10.2 8s1.8 1.6 3.6 1.6S15.6 8 17.4 8 19.2 9.6 21 9.6M3 13c1.8 0 1.8 1.6 3.6 1.6s1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6 1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6M3 18c1.8 0 1.8 1.6 3.6 1.6s1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6 1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6' },
  { id: 'monumento', nome: 'Monumento', traco: 'M3 21h18M5 21v-2h14v2M6.5 19v-8M10 19v-8M14 19v-8M17.5 19v-8M4 11h16L12 4z' },
]

/** O que a mão faz no mapa: anda e escolhe (com o cartão da cidade inteira), contorna um bairro, puxa uma rua ou uma muralha, ou apaga. Onde há mar com terra, também põe o cais e puxa a beira; na capital, um monumento novo. */
export function ModosDaCidade() {
  const modo = useFerramentaDoBairro((s) => s.modo)
  const setModo = useFerramentaDoBairro((s) => s.setModo)
  const temMar = useMapStore((s) => marDaCosta(s.map) !== undefined)
  const ehCapital = useMapStore((s) => s.map.cidade?.imperio !== undefined)
  return (
    <div className={temMar || ehCapital ? 'lb-cidade-modos lb-cidade-modos--mar' : 'lb-cidade-modos'} role="group" aria-label="O que fazer na cidade">
      {MODOS.filter((m) => (temMar || !SO_COM_MAR.has(m.id)) && (ehCapital || m.id !== 'monumento')).map((m) => (
        <button key={m.id} type="button" className="lb-cidade-modo" aria-pressed={modo === m.id} title={`${m.id === 'mover' ? 'A cidade inteira: fazer uma pronta, andar no mapa e clicar no que já existe' : m.nome} (${TECLA_DO_MODO[m.id]})`} aria-keyshortcuts={String(TECLA_DO_MODO[m.id])} onClick={() => setModo(m.id)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={m.traco} />
          </svg>
          {m.nome}
        </button>
      ))}
    </div>
  )
}
