import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { corProntaDe, PALETAS, type PaletaDoObjeto, type PinturaDoObjeto } from '../lib/mobilia/pinturaDoObjeto'
import { CampoDeCorComPipeta } from './CampoDeCorComPipeta'
import './MaterialDaPeca.css'
import './PinturaDaPeca.css'

type EstiloDaAmostra = CSSProperties & { '--amostra': string; '--faixa': string }

const SUA_COR = 'Sua cor'

/** Para onde a tecla leva a partir da amostra `i`; `null` = não é tecla de andar. */
function destino(tecla: string, i: number, ultimo: number): number | null {
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return i === ultimo ? 0 : i + 1
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return i === 0 ? ultimo : i - 1
  if (tecla === 'Home') return 0
  if (tecla === 'End') return ultimo
  return null
}

interface PinturaDaPecaProps {
  /** As tintas de agora; `null` = os escolhidos têm cores diferentes. */
  pintura: PinturaDoObjeto | null
  /** As cores prontas da família do objeto e o nome das duas tintas. */
  paleta?: PaletaDoObjeto
  /** `tinta`: a que mudou em "Sua cor", que chega a cada passo do arrasto no seletor; sem ela, uma cor pronta. */
  onEscolher: (pintura: PinturaDoObjeto, tinta?: keyof PinturaDoObjeto) => void
  desabilitada?: boolean
  /** "3 de 5", quando a mudança não pega em todos os escolhidos. */
  quantos?: string | null
}

/**
 * A COR DO OBJETO QUE PINTA (25/12/2026, a Marinha): as cores prontas, cada amostra partida em corpo e faixa, e "Sua cor"
 * com as duas tintas, que valem na hora. Serve à ficha de um objeto e ao menu de vários. Um grupo de rádio: Tab entra pela
 * marcada, as setas andam. Sem animação: é controle de toda hora.
 */
export function PinturaDaPeca({ pintura, paleta = PALETAS.marinha, onEscolher, desabilitada = false, quantos = null }: PinturaDaPecaProps) {
  const id = useId()
  const amostras = useRef<(HTMLButtonElement | null)[]>([])
  const { prontas } = paleta
  const marcada = pintura === null ? undefined : corProntaDe(pintura, paleta)
  const tintas = pintura ?? prontas[0]
  const entrada = marcada?.id ?? prontas[0].id

  const andar = (evento: KeyboardEvent<HTMLButtonElement>, i: number): void => {
    const alvo = destino(evento.key, i, prontas.length - 1)
    if (alvo === null) return
    evento.preventDefault()
    // A tecla é das amostras: solta, a seta chegaria ao atalho do mapa e empurraria a peça.
    evento.stopPropagation()
    onEscolher(prontas[alvo])
    amostras.current[alvo]?.focus()
  }

  return (
    <div className="lb-field lb-material lb-pintura">
      <div className="lb-material__cabeca">
        <span className="lb-label" id={id}>
          Cor
        </span>
        <span className="lb-material__escolhido">
          {pintura === null ? 'Misturada' : (marcada?.nome ?? SUA_COR)}
          {quantos !== null && <span className="lb-num"> · {quantos}</span>}
        </span>
      </div>
      <div className="lb-material__amostras lb-pintura__amostras" role="radiogroup" aria-labelledby={id}>
        {prontas.map((pronta, i) => {
          const estilo: EstiloDaAmostra = { '--amostra': pronta.corpo, '--faixa': pronta.faixa }
          return (
            <button
              key={pronta.id}
              ref={(amostra) => {
                amostras.current[i] = amostra
              }}
              type="button"
              role="radio"
              aria-checked={pronta.id === marcada?.id}
              aria-label={pronta.nome}
              title={pronta.nome}
              className="lb-paleta__amostra lb-material__amostra lb-pintura__amostra"
              style={estilo}
              tabIndex={pronta.id === entrada ? 0 : -1}
              disabled={desabilitada}
              onClick={() => onEscolher(pronta)}
              onKeyDown={(evento) => andar(evento, i)}
            />
          )
        })}
      </div>
      <div className="lb-pintura__sua" role="group" aria-label={SUA_COR}>
        <label className="lb-label" htmlFor={`${id}-corpo`}>
          {paleta.corpo}
        </label>
        <CampoDeCorComPipeta id={`${id}-corpo`} value={tintas.corpo} disabled={desabilitada} rotuloDaPipeta={`Pegar do mapa a cor: ${paleta.corpo.toLowerCase()}`} onChange={(corpo) => onEscolher({ corpo: corpo.toLowerCase(), faixa: tintas.faixa }, 'corpo')} />
        <label className="lb-label" htmlFor={`${id}-faixa`}>
          {paleta.faixa}
        </label>
        <CampoDeCorComPipeta id={`${id}-faixa`} value={tintas.faixa} disabled={desabilitada} rotuloDaPipeta={`Pegar do mapa a cor: ${paleta.faixa.toLowerCase()}`} onChange={(faixa) => onEscolher({ corpo: tintas.corpo, faixa: faixa.toLowerCase() }, 'faixa')} />
      </div>
    </div>
  )
}
