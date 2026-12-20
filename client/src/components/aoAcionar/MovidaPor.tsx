/**
 * "MOVIDA POR" (automação dos acionáveis, fatia d2; plano §4: "No alvo vale o caminho inverso"): na ficha do alvo
 * (comporta, porta, água, luz, sala), a linha "Movida por: Alavanca da roda, Registro da descarga". Cada nome leva o mapa
 * até a alavanca e abre a ficha dela. Sem ninguém ligado, a linha não aparece. A conta é pura (`quemMove`).
 */
import { Fragment } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { quemMove, type TipoDoAlvo } from '../../regras/automacao/alavancasDoMapa'
import { useMapStore } from '../../stores/mapStore'
import { irAoAcionavel } from './irAoAcionavel'
import * as R from './rotulosDoAoAcionar'
import './aoAcionar.css'

const SEPARADOR = '\u0000'

export function MovidaPor({ alvo }: { alvo: { tipo: TipoDoAlvo; id: string } }) {
  // Só textos (comparados um a um): o tique da vida troca o mapa a toda hora.
  const quem = useMapStore(useShallow((s) => quemMove(s.map, alvo).map((a) => [a.acionavel.tipo, a.acionavel.id, a.nome].join(SEPARADOR))))
  if (quem.length === 0) return null
  return (
    <p className="lb-movida-por">
      <span className="lb-movida-por__rotulo">{R.movidaPor(alvo.tipo === 'gas')}</span>{' '}
      {quem.map((linha, i) => {
        const [tipo = '', id = '', nome = ''] = linha.split(SEPARADOR)
        return (
          <Fragment key={linha}>
            {i > 0 && ', '}
            <button type="button" className="lb-movida-por__ir" onClick={() => irAoAcionavel({ tipo: tipo === 'pino' ? 'pino' : 'objeto', id })}>
              {nome}
            </button>
          </Fragment>
        )
      })}
    </p>
  )
}
