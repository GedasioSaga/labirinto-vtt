import { useEffect, useRef, useState } from 'react'
import { tremerOMapa } from '../../lib/canhao/tremerOMapa'
import { movimentoReduzido } from '../../lib/movimento'
import { LADOS } from '../../regras/ferrovia/aviso'
import { LADOS_DO_SOM } from '../../regras/somPelaPorta'
import type { AvisoDoTremNaPagina } from '../conexao/tremNaConexao'
import { MAPA_DA_JOGADORA } from './seletorDoMapa'
import './avisoDoTrem.css'

/**
 * SAIA DO TRILHO (28/12/2026): a placa na borda de onde o trem vem, com a seta, e o mapa treme. Vale também com ela olhando outro andar: a
 * ficha dela é que está no trilho. O apito é do `SomDoTremDela`. Quem pede menos movimento lê a placa sem o tremor.
 */
const FICA_MS = 2200
const SAI_MS = 140
/** Com a força em 100. */
const TREMOR = { px: 6, s: 0.9 } as const

export function AvisoDoTremNaTela({ aviso }: { aviso: AvisoDoTremNaPagina | undefined }) {
  const [placa, setPlaca] = useState<AvisoDoTremNaPagina | null>(null)
  const [saindo, setSaindo] = useState(false)
  // A vez do aviso que já estava aqui ao abrir a tela: esse trem já passou.
  const mostrou = useRef(aviso?.vez)

  useEffect(() => {
    if (aviso === undefined || aviso.vez === mostrou.current) return
    mostrou.current = aviso.vez
    setPlaca(aviso)
    setSaindo(false)
    const mapa = document.querySelector<HTMLCanvasElement>(MAPA_DA_JOGADORA)?.parentElement ?? null
    if (mapa !== null && !movimentoReduzido()) tremerOMapa(mapa, { px: (TREMOR.px * aviso.tremor) / 100, s: TREMOR.s })
  }, [aviso])

  useEffect(() => {
    if (placa === null) return
    const esmaecer = setTimeout(() => setSaindo(true), FICA_MS - SAI_MS)
    const tirar = setTimeout(() => setPlaca(null), FICA_MS)
    return () => {
      clearTimeout(esmaecer)
      clearTimeout(tirar)
    }
  }, [placa])

  if (placa === null) return null
  return (
    <div className="pp-aviso-do-trem" data-lado={placa.lado}>
      <p key={placa.vez} className="pp-aviso-do-trem__placa" role="alert" data-saindo={saindo ? '' : undefined}>
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" style={{ transform: `rotate(${(placa.lado / LADOS) * 360}deg)` }}>
          <path d="M12 3 L20 12 H15 V21 H9 V12 H4 Z" fill="currentColor" stroke="rgba(0, 0, 0, 0.55)" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        <span>
          <strong>Saia do trilho!</strong> O trem {LADOS_DO_SOM[placa.lado]}.
        </span>
      </p>
    </div>
  )
}
