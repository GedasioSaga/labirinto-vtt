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
  sobre: 'Um contorno de luz e uma seta mostram aos jogadores que dá para interagir. Objeto secreto ou escondido nunca avisa.',
  semEventos: 'Nenhum objeto desta cena tem evento ainda. Ligue um na ficha dele, em “Ao acionar”.',
  vence: 'O que você escolher na ficha do objeto vence.',
  como: 'Como avisa',
  mostrar: 'Mostrar de novo',
} as const

const valePara = (n: number): string => (n === 1 ? 'Vale para o único objeto com evento desta cena.' : `Vale para os ${n} objetos com evento desta cena.`)
const jaUsados = (n: number): string => (n === 1 ? '1 já foi usado por um jogador, e o aviso dele sumiu.' : `${n} já foram usados por jogadores, e o aviso deles sumiu.`)

export function AvisosDeUsoDaCena() {
  const sobreId = useId()
  const daCena = useMapStore((s) => s.map.avisosDeUso)
  const props = useMapStore((s) => s.map.props)
  const pins = useMapStore((s) => s.map.pins)
  const { comEvento, usados } = useMemo(() => contaDosAvisos({ props, pins }), [props, pins])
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
      {/* Sem ligação com a chave de propósito: a frase ligada vira balão (`lib/dicaDoPainel.ts`), e esta é a conta da cena. */}
      {daCena !== undefined && <p className="lb-field__hint">{comEvento === 0 ? TEXTOS.semEventos : `${valePara(comEvento)} ${TEXTOS.vence}`}</p>}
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
