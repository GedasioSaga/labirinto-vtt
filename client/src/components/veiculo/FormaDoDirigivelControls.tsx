import { useState } from 'react'
import type { AparenciaDoMovelPatch } from '../../lib/mobilia'
import { EMBLEMAS_DO_DIRIGIVEL, ROTULO_DO_EMBLEMA, ehDirigivel, escolhasDoDirigivel, formaDoDirigivel, type EmblemaDoDirigivel } from '../../lib/mobilia/dirigivel'
import { normalizarImagemDaPintura, ondeVaiAImagem } from '../../lib/mobilia/pintura'
import type { Prop } from '../../types/map'
import { EncaixeDaPintura } from '../EncaixeDaPintura'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import '../PinturaControls.css'

interface Props {
  prop: Prop
  onMudar: (mudanca: Pick<AparenciaDoMovelPatch, 'voo' | 'emblema'>) => void
}

/** AS ESCOLHAS DO QUE VOA (30/12/2026): os gomos do balão, as hélices, a escada de corda e o emblema. As mesmas no objeto parado e no veículo. */
export function FormaDoDirigivelControls({ prop, onMudar }: Props) {
  const [encaixando, setEncaixando] = useState(false)
  const forma = formaDoDirigivel(prop)
  if (forma === null || !ehDirigivel(prop.mobilia)) return null
  const { gomos, helices } = escolhasDoDirigivel(prop.mobilia)
  const imagem = normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem)

  function escolherEmblema(emblema: EmblemaDoDirigivel) {
    // Sem imagem guardada não há o que mostrar: a escolha só vale depois de encaixar uma.
    if (emblema !== 'imagem' || imagem !== undefined) onMudar({ voo: { emblema } })
    if (emblema === 'imagem') setEncaixando(true)
  }

  return (
    <>
      {gomos !== undefined && <CampoFaixa rotulo="Gomos do balão" valor={forma.gomos} min={gomos[0]} max={gomos[1]} onChange={(novo) => onMudar({ voo: { gomos: novo } })} />}
      {helices !== undefined && (
        <div className="lb-field">
          <span className="lb-label">Quantas hélices</span>
          <div className="lb-seg" role="radiogroup" aria-label="Quantas hélices">
            {helices.map((quantas) => (
              <button key={quantas} type="button" role="radio" aria-checked={forma.helices === quantas} className="lb-seg__option" onClick={() => onMudar({ voo: { helices: quantas } })}>
                {quantas}
              </button>
            ))}
          </div>
        </div>
      )}
      <CampoLiga rotulo="Escada de corda" ajuda="Voando baixo, é por ela que se sobe e se desce." ligado={forma.escada} onChange={(escada) => onMudar({ voo: { escada } })} />
      <div className="lb-field">
        <span className="lb-label">Emblema</span>
        <div className="lb-seg lb-seg--grid" role="radiogroup" aria-label="Emblema">
          {EMBLEMAS_DO_DIRIGIVEL.map((emblema) => (
            <button key={emblema} type="button" role="radio" aria-checked={forma.emblema === emblema} className="lb-seg__option" onClick={() => escolherEmblema(emblema)}>
              {ROTULO_DO_EMBLEMA[emblema]}
            </button>
          ))}
        </div>
        {forma.emblema === 'imagem' && (
          <>
            <button type="button" className="lb-btn lb-btn--ghost lb-pintura__encaixar" onClick={() => setEncaixando(true)}>
              {imagem === undefined ? 'Escolher a imagem…' : 'Trocar ou encaixar a imagem…'}
            </button>
            <p className="lb-field__hint">Ela aparece {ondeVaiAImagem(prop.mobilia)}.</p>
          </>
        )}
      </div>
      {encaixando && (
        <EncaixeDaPintura
          prop={prop}
          aoEncaixar={(nova) => {
            onMudar({ voo: { emblema: 'imagem' }, emblema: nova })
            setEncaixando(false)
          }}
          aoFechar={() => setEncaixando(false)}
        />
      )}
    </>
  )
}
