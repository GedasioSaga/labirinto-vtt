import { useId } from 'react'
import { LIMITES_DA_LUZ_VIVA, LUZ_VIVA_PADRAO } from '../../lib/luzViva'
import { useMapStore } from '../../stores/mapStore'
import type { LuzViva } from '../../types/mapa/luzViva'
import type { EfeitoComValor } from '../../types/mapa/pocas'
import { Toggle } from '../Toggle'
import { useArrastoComUmPasso } from '../useArrastoComUmPasso'
import './luzViva.css'

interface LinhaDoBalao {
  parte: 'realce' | 'brilho'
  rotulo: string
  dica: string
  /** Esta parte da luz viva, para a store. */
  montar: (efeito: EfeitoComValor) => Partial<LuzViva>
}

const LINHAS: readonly LinhaDoBalao[] = [
  { parte: 'realce', rotulo: 'A luz realça a cor', dica: 'O chão perto do fogo fica mais quente que o resto.', montar: (realce) => ({ realce }) },
  { parte: 'brilho', rotulo: 'Brilho em volta da chama', dica: 'Tochas, velas e fogueiras ganham um clarão.', montar: (brilho) => ({ brilho }) },
]

/**
 * As chaves da luz viva no balão "Luz da cena" (22/12/2026, item 10): cada efeito liga e desliga, e a força só aparece com
 * ele ligado. Vale para o mapa inteiro, na hora, na tela do mestre e na dos jogadores.
 */
export function LuzVivaDaCena() {
  return (
    <div className="lb-luz-viva">
      <h3 className="lb-eyebrow">Fogo e luzes</h3>
      {LINHAS.map((linha) => (
        <LinhaDaLuzViva key={linha.parte} {...linha} />
      ))}
      <p className="lb-field__hint">De dia não aparecem: só à tarde, à noite ou com um tema no andar.</p>
    </div>
  )
}

function LinhaDaLuzViva({ parte, rotulo, dica, montar }: LinhaDoBalao) {
  const dicaId = useId()
  const efeito = useMapStore((s) => s.map.luzViva?.[parte])
  const arrastar = useArrastoComUmPasso()
  const ligado = efeito?.ligado === true
  const valor = efeito?.valor ?? LUZ_VIVA_PADRAO[parte].valor
  const { minimo, maximo, passo } = LIMITES_DA_LUZ_VIVA[parte]

  return (
    <div className="lb-field">
      <Toggle label={rotulo} checked={ligado} describedBy={dicaId} onChange={(ligar) => useMapStore.getState().setLuzViva(montar({ ligado: ligar, valor }))} />
      {ligado && (
        <div className="lb-luz-viva__forca">
          <input
            className="lb-range"
            type="range"
            min={minimo}
            max={maximo}
            step={passo}
            value={valor}
            aria-label={`Força: ${rotulo}`}
            aria-valuetext={`${valor}%`}
            onChange={(event) => {
              const novo = Number(event.target.value)
              arrastar(() => useMapStore.getState().setLuzVivaLive(montar({ ligado: true, valor: novo })))
            }}
          />
          <span className="lb-num">{valor}%</span>
        </div>
      )}
      <p id={dicaId} className="lb-field__hint">
        {dica}
      </p>
    </div>
  )
}
