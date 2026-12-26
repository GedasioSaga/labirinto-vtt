import { useEffect } from 'react'
import { irAsPistas, useVerbetesNaTela } from './verbetesNaTela'
import './AvisoDePistasNovas.css'

/** O tempo de ler e de chegar ao botão, também para quem estava olhando o mapa. */
const NA_TELA_MS = 9000

interface AvisoDePistasNovasProps {
  /** Com uma revelação aberta o aviso mora no canto dela: "Ver" a fecha, e o prazo só começa depois. */
  fecharOCartao?: () => void
}

/**
 * "2 PISTAS NOVAS" (25/12/2026): uma revelação só abre o cartão dela na tela;
 * várias de uma vez, ou uma que chega com outro cartão aberto, iam quietas para
 * a lista, e quem não abrisse a aba Lugares não ficava sabendo. O aviso diz
 * quantas ela ainda não abriu e onde estão, e leva até lá.
 */
export function AvisoDePistasNovas({ fecharOCartao }: AvisoDePistasNovasProps) {
  const novas = useVerbetesNaTela((estado) => estado.novas)
  const noCartao = fecharOCartao !== undefined
  // Pelo id: a conta que só diminui (ela abriu uma, o mestre ocultou outra) não recomeça o prazo.
  const leva = novas?.id
  useEffect(() => {
    if (leva === undefined || noCartao) return
    const prazo = window.setTimeout(() => useVerbetesNaTela.setState({ novas: null }), NA_TELA_MS)
    return () => window.clearTimeout(prazo)
  }, [leva, noCartao])
  if (novas === null) return null
  const quantas = novas.verbetes.length
  return (
    <div key={novas.id} className={`pp-notice pp-notice--pistas${noCartao ? ' pp-notice--no-cartao' : ''}`} role="status" aria-live="polite">
      <span>{quantas === 1 ? '1 pista nova' : `${quantas} pistas novas`} em Lugares › Minhas pistas</span>
      <button
        type="button"
        className="pp-notice__action"
        onClick={() => {
          irAsPistas()
          fecharOCartao?.()
        }}
      >
        Ver
      </button>
    </div>
  )
}
