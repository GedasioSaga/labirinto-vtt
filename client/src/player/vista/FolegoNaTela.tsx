import { useEffect, useState } from 'react'
import { casasGastas, type GastoDeFolego, proximaVolta } from '../../regras/vida/folego'
import { dicaDoFolego, folegoNoMostrador } from '../../components/vida/rotulosDaFurtividade'

/** De quanto em quanto tempo a contagem é refeita enquanto falta fôlego (ms). */
const CONTAGEM_MS = 200
const NADA_GASTO: readonly GastoDeFolego[] = []

export interface FolegoDela {
  limite: readonly [casas: number, segundos: number]
  gastos: readonly GastoDeFolego[] | undefined
}

/** O FÔLEGO NA TELA DELA (23/12/2026): quantas casas ainda anda e em quanto tempo volta mais. Cheio, nada roda. */
export function FolegoNaTela({ folego }: { folego: FolegoDela }) {
  const [agora, setAgora] = useState(() => Date.now())
  const [casas, segundos] = folego.limite
  const gastos = folego.gastos ?? NADA_GASTO

  useEffect(() => {
    setAgora(Date.now())
    if (proximaVolta(gastos, Date.now()) === 0) return undefined
    const relogio = window.setInterval(() => {
      setAgora(Date.now())
      if (proximaVolta(gastos, Date.now()) === 0) window.clearInterval(relogio)
    }, CONTAGEM_MS)
    return () => window.clearInterval(relogio)
  }, [gastos])

  const resta = Math.max(0, casas - casasGastas(gastos, agora))
  // Fora do leitor de tela contínuo: a contagem muda a cada segundo e falaria sem parar.
  return (
    <div className="lb-furtiva__folego" aria-live="off" title={dicaDoFolego(casas, segundos)} data-resta={Math.round(resta * 10) / 10}>
      <span className="lb-furtiva__barra" aria-hidden="true">
        <span className="lb-furtiva__cheio" style={{ transform: `scaleX(${resta / casas})` }} />
      </span>
      <span className="lb-furtiva__conta">{folegoNoMostrador(resta, casas, proximaVolta(gastos, agora))}</span>
    </div>
  )
}
