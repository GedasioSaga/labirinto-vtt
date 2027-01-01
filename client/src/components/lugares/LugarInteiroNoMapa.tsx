import { useEffect } from 'react'
import { useLugarInteiro, type PerguntaDoLugar } from '../../stores/lugarInteiroStore'
import { useMapStore } from '../../stores/mapStore'
import './sombraDoLugar.css'

/**
 * O LUGAR INTEIRO NO MAPA (01/01/2027): a pergunta do que é do mestre e está em cima do lugar. É tela por cima do mapa: não entra na imagem exportada
 * nem em nada que a jogadora recebe.
 */
export function LugarInteiroNoMapa() {
  const pergunta = useLugarInteiro((s) => s.pergunta)
  return pergunta === null ? null : <Pergunta pergunta={pergunta} />
}

/** O lugar continua onde está até a resposta; trocar de cena ou Esc desistem. */
function Pergunta({ pergunta: { frase, nome, responder } }: { readonly pergunta: PerguntaDoLugar }) {
  const { desistir } = useLugarInteiro.getState()
  const cena = useMapStore((s) => s.map.id)
  useEffect(() => desistir, [cena, desistir])
  useEffect(() => {
    const teclar = (evento: KeyboardEvent): void => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      evento.stopPropagation()
      desistir()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [desistir])
  return (
    <div className="lb-sombra__barra" role="alertdialog" aria-label={`Levar ${nome}`}>
      <p>{frase}</p>
      <button type="button" className="lb-btn lb-btn--primary" autoFocus onClick={() => responder(true)}>Levar junto</button>
      <button type="button" className="lb-btn lb-btn--ghost" onClick={() => responder(false)}>Deixar onde estão</button>
      <button type="button" className="lb-btn lb-btn--ghost" onClick={desistir}>Desistir <kbd>Esc</kbd></button>
    </div>
  )
}
