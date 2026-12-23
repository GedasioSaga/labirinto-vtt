/**
 * O AVISO DE QUE DÁ PARA USAR na página "Esta cena" (23/12/2026): uma chave que liga o contorno e a seta em tudo que tem
 * evento nesta cena. É o padrão da cena; o que está escolhido na ficha do objeto vence.
 */
import { useId, useMemo, useRef } from 'react'
import { AVISO_NOVO, contaDosAvisos } from '../../regras/avisoDeUso'
import { useMapStore } from '../../stores/mapStore'
import type { AvisoDeUso } from '../../types/mapa/avisoDeUso'
import { AvisoDeUsoCampos, DESENHOS_DO_AVISO } from '../aoAcionar/AvisoDeUsoCampos'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'

const TEXTOS = {
  titulo: 'O que dá para usar',
  chave: 'Avisar em tudo que tem evento',
  sobre: 'Um contorno de luz e uma seta mostram aos jogadores que dá para interagir. O que está oculto para eles nunca avisa.',
  deFora: 'Baús, mesa de alquimia e puzzles ficam de fora: já têm o próprio sinal.',
  semEventos: 'Nenhum objeto desta cena tem evento ainda. Ligue um na ficha dele, em “Ao acionar”.',
  nenhumVale: 'Nenhum objeto avisa agora. A ficha de cada um diz por quê, em “Avisar que dá para usar”.',
  vence: 'O que você escolher na ficha do objeto vence.',
  como: 'Como avisa',
  mostrar: 'Mostrar de novo',
} as const

const valePara = (n: number): string => (n === 1 ? 'Vale para 1 objeto desta cena.' : `Vale para ${n} objetos desta cena.`)
const conta = (comEvento: number, valem: number): string => {
  if (comEvento === 0) return TEXTOS.semEventos
  return valem === 0 ? TEXTOS.nenhumVale : `${valePara(valem)} ${TEXTOS.vence}`
}
const jaUsados = (n: number): string => (n === 1 ? '1 já foi usado por um jogador, e o aviso dele sumiu.' : `${n} já foram usados por jogadores, e o aviso deles sumiu.`)

export function AvisosDeUsoDaCena() {
  const sobreId = useId()
  const daCena = useMapStore((s) => s.map.avisosDeUso)
  const props = useMapStore((s) => s.map.props)
  const pins = useMapStore((s) => s.map.pins)
  const { comEvento, valem, usados } = useMemo(() => contaDosAvisos({ props, pins, avisosDeUso: daCena }), [props, pins, daCena])
  // Desligar e ligar de novo traz de volta a cor e a distância escolhidas.
  const ultimo = useRef<AvisoDeUso>(AVISO_NOVO)
  const { mudarAvisosDaCena, mostrarAvisoDeNovo } = useMapStore.getState()
  const ligar = (liga: boolean) => {
    if (daCena !== undefined) ultimo.current = daCena
    mudarAvisosDaCena(liga ? ultimo.current : null)
  }
  return (
    <div className="lb-field lb-aviso-de-uso" data-avisos-da-cena="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.chave} checked={daCena !== undefined} describedBy={sobreId} onChange={ligar} />
      <p id={sobreId} className="lb-field__hint">
        {TEXTOS.sobre}
      </p>
      {/* Sem ligação com a chave de propósito: a frase ligada vira balão (`lib/dicaDoPainel.ts`), e estas ficam à vista. */}
      <p className="lb-field__hint">{TEXTOS.deFora}</p>
      {daCena !== undefined && <p className="lb-field__hint">{conta(comEvento, valem)}</p>}
      {usados > 0 && (
        <div className="lb-aviso-de-uso__linha">
          <p className="lb-field__hint">{jaUsados(usados)}</p>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={() => mostrarAvisoDeNovo()}>
            {TEXTOS.mostrar}
          </button>
        </div>
      )}
      {daCena !== undefined && (
        <>
          <CampoSeg rotulo={TEXTOS.como} opcoes={DESENHOS_DO_AVISO} valor={daCena.jeito === 'nada' ? undefined : daCena.jeito} onChange={(jeito) => mudarAvisosDaCena({ ...daCena, jeito })} />
          <AvisoDeUsoCampos aviso={daCena} mudar={mudarAvisosDaCena} dono="cena" />
        </>
      )}
    </div>
  )
}
