import { useState } from 'react'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { CELULAS } from '../../regras/caverna/malha'
import { gradeDaCaverna } from '../../regras/caverna/noMapa'
import { celulasDe } from '../../regras/caverna/partes/celulas'
import { giroEmVolta } from '../../regras/relevo/aMao/editar'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import { apagarAEscolhida, copiarAParte, girarAParte, mudarAParte, parteDaMao } from '../../stores/parteEscolhida'
import { Apagar, BarrinhaNoMapa, Copiar, Girar, MaisEscolhas, Mover, Trancar, irParaOCartao } from '../barrinhaNoMapa/BarrinhaNoMapa'

/**
 * A BARRINHA DA PARTE DA CAVERNA (31/12/2026), ao lado do salão, do túnel, do nível ou do abismo que o clique escolheu: Mover e Girar se pegam e se
 * arrastam no próprio botão, e o resto é um clique. Cada um é um passo do Ctrl+Z.
 */

/** O cartão da parte no painel (`CartaoDaParte.tsx`). */
export const ID_DO_CARTAO_DA_PARTE = 'lb-caverna-parte'
const NOMES = { salao: 'Salão escolhido', tunel: 'Túnel escolhido', nivel: 'Nível escolhido', abismo: 'Abismo escolhido' } as const

export function BarrinhaDaParte() {
  const tem = useFerramentaDaCaverna((s) => s.parte !== null)
  const naMao = useMapStore((s) => s.activeTool === 'caverna' || s.activeTool === 'select')
  return tem && naMao ? <Barrinha /> : null
}

function Barrinha() {
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const naMao = useFerramentaDaCaverna((s) => s.parte)
  const puxando = useFerramentaDaCaverna((s) => s.puxando)
  const setLevada = useFerramentaDaCaverna((s) => s.setLevada)
  const [andou, setAndou] = useState<Ponto | null>(null)
  const parte = parteDaMao(map, piso, naMao)
  if (parte === null) return null

  const { i0, j0, L, A } = celulasDe(parte)
  const caixa: Caixa = [i0 / CELULAS, j0 / CELULAS, (i0 + L) / CELULAS, (j0 + A) / CELULAS]
  const meio: Ponto = [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2]
  const trancada = parte.trancada === true
  const comum = { parado: trancada, largar: (): void => {
    setLevada(null)
    setAndou(null)
  } }
  const levar = (dx: number, dy: number): void => void mudarAParte({ como: 'mover', dx, dy })
  return (
    <BarrinhaNoMapa rotulo={NOMES[parte.que]} caixa={caixa} grade={gradeDaCaverna(map, piso)} andou={andou} some={puxando}>
      {(onde) => (
        <>
          <Mover
            {...comum}
            onde={onde}
            mover={(livre) => {
              // De meia em meia casa, como no mapa: o contorno já mostra onde ela vai parar.
              const [dx, dy] = livre.map((v) => Math.round(v * CELULAS) / CELULAS)
              setAndou([dx, dy])
              setLevada(([x, y]) => [x + dx, y + dy])
              return () => levar(dx, dy)
            }}
            pelaSeta={([x, y]) => levar(x, y)}
          />
          <Girar {...comum} onde={onde} meio={meio} girar={(angulo) => ({ mostrar: () => setLevada(giroEmVolta(meio, angulo)), gravar: () => girarAParte((angulo * 180) / Math.PI) })} />
          <Copiar aoClicar={copiarAParte} />
          <Trancar trancada={trancada} aoClicar={() => mudarAParte({ como: 'trancar', trancada: !trancada })} />
          <Apagar aoClicar={apagarAEscolhida} />
          <MaisEscolhas dica="Abre o cartão dela no painel" aoClicar={() => irParaOCartao(ID_DO_CARTAO_DA_PARTE)} />
        </>
      )}
    </BarrinhaNoMapa>
  )
}
