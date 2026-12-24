import { useId } from 'react'
import { useJanelaDoSol } from '../../stores/janelaDoSolStore'
import { useMapStore } from '../../stores/mapStore'
import { Botao } from '../grimorio/Botao'
import { resumoDoSol } from './textosDoSol'
import './janelaDoSol.css'

/** "Sol e sombra" na seção Período: como está o sol da cena aberta e o botão que abre a janela dele. */
export function LinhaDoSol() {
  const rotuloId = useId()
  const resumoId = useId()
  const resumo = useMapStore((s) => resumoDoSol(s.map.sombras))
  const aberta = useJanelaDoSol((s) => s.aberta)
  const alternar = (peloTeclado: boolean) => (aberta ? useJanelaDoSol.getState().fechar(peloTeclado) : useJanelaDoSol.getState().abrir(peloTeclado))
  return (
    <div className="lb-field" data-linha-do-sol="">
      <div className="lb-section__row">
        <span id={rotuloId}>Sol e sombra</span>
        <Botao tamanho="p" aria-expanded={aberta} aria-describedby={`${rotuloId} ${resumoId}`} onClick={(evento) => alternar(evento.detail === 0)}>
          {aberta ? 'Recolher' : 'Expandir'}
        </Botao>
      </div>
      <p id={resumoId} className="lb-field__hint lb-field__hint--fixa">
        {resumo}
      </p>
    </div>
  )
}
