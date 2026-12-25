import { useEffect } from 'react'
import { irAsPistas, useVerbetesNaTela } from './verbetesNaTela'
import './AvisoDePistasNovas.css'

/** O tempo de ler e de chegar ao botão, também para quem estava olhando o mapa. */
const NA_TELA_MS = 9000

/**
 * "2 PISTAS NOVAS" (25/12/2026): uma revelação só abre o cartão dela na tela;
 * várias de uma vez iam quietas para a lista, e quem não abrisse a aba Lugares
 * não ficava sabendo. O aviso diz quantas são e onde estão, e leva até lá.
 */
export function AvisoDePistasNovas() {
  const novas = useVerbetesNaTela((estado) => estado.novas)
  useEffect(() => {
    if (novas === null) return
    const prazo = window.setTimeout(() => useVerbetesNaTela.setState({ novas: null }), NA_TELA_MS)
    return () => window.clearTimeout(prazo)
  }, [novas])
  if (novas === null) return null
  return (
    <div key={novas.id} className="pp-notice pp-notice--pistas" role="status" aria-live="polite">
      <span>{novas.quantas} pistas novas em Lugares › Minhas pistas</span>
      <button type="button" className="pp-notice__action pp-notice__action--primary" onClick={irAsPistas}>
        Ver
      </button>
    </div>
  )
}
