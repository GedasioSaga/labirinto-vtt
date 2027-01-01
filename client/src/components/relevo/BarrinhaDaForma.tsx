import { useState } from 'react'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { caixaDaForma } from '../../regras/relevo/aMao/contorno'
import { giroEmVolta } from '../../regras/relevo/aMao/editar'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { estaTrancada, vulcaoDaParte } from '../../regras/relevo/partesDoVulcao'
import { idsEscolhidos, useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { apagarEscolhidas, copiarEscolhidas, girarEscolhida, levaAte, moverEscolhidas, trancarEscolhidas } from '../../stores/formaEscolhida'
import { useMapStore } from '../../stores/mapStore'
import { Apagar, BarrinhaNoMapa, Copiar, Girar, MaisEscolhas, Mover, Trancar, irParaOCartao } from '../barrinhaNoMapa/BarrinhaNoMapa'
import { DESTRANCAR_O_VULCAO } from './MexerNaForma'

/**
 * A BARRINHA DA FORMA DO RELEVO (31/12/2026), ao lado dela no mapa: Mover e Girar se pegam e se arrastam no próprio botão; Copiar, Trancar e Apagar
 * são um clique; Mais escolhas leva ao cartão do painel. Vale com o Relevo e com a Selecionar na mão.
 */

/** O cartão da forma no painel (`FichaDoRelevo.tsx`). */
export const ID_DO_CARTAO_DA_FORMA = 'lb-relevo-cartao'

export function BarrinhaDaForma() {
  const tem = useFerramentaDoRelevo((s) => s.escolhido !== null)
  const naMao = useMapStore((s) => s.activeTool === 'relevo' || s.activeTool === 'select')
  return tem && naMao ? <Barrinha /> : null
}

const juntas = (caixas: readonly Caixa[]): Caixa => caixas.reduce((a, b): Caixa => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])

function Barrinha() {
  const andar = useMapStore((s) => alturasDoAndar(s.map, s.pisoAtivo))
  const escolhido = useFerramentaDoRelevo((s) => s.escolhido)
  const junto = useFerramentaDoRelevo((s) => s.junto)
  const setNaMao = useFerramentaDoRelevo((s) => s.setNaMao)
  const arrastando = useFerramentaDoRelevo((s) => s.naMao !== null || s.puxando !== null)
  const [andou, setAndou] = useState<Ponto | null>(null)
  const [daqui, setDaqui] = useState(false)
  const ids = idsEscolhidos({ escolhido, junto })
  const formas = (andar?.formas ?? []).filter((f) => ids.includes(f.id))
  if (andar === undefined || formas.length === 0) return null

  const varias = formas.length > 1
  const caixa = juntas(formas.map(caixaDaForma))
  const meio: Ponto = [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2]
  const trancada = formas.some((f) => estaTrancada(andar, f.id))
  const peloVulcao = formas.some((f) => vulcaoDaParte(andar, f.id)?.trancada === true)
  const largar = (): void => {
    setNaMao(null)
    setAndou(null)
  }
  const comum = { parado: trancada, aoPegar: setDaqui, largar }
  return (
    <BarrinhaNoMapa rotulo={varias ? `${formas.length} formas escolhidas` : 'Forma escolhida'} caixa={caixa} grade={andar.grade} andou={andou} some={arrastando && !daqui}>
      {(onde) => (
        <>
          <Mover
            {...comum}
            onde={onde}
            mover={(passo) => {
              setAndou(passo)
              setNaMao({ tipo: 'leva', leva: levaAte(...passo) })
              return () => moverEscolhidas(...passo)
            }}
            pelaSeta={([x, y]) => moverEscolhidas(x, y)}
          />
          {!varias && <Girar {...comum} onde={onde} meio={meio} girar={(angulo) => ({ mostrar: () => setNaMao({ tipo: 'leva', leva: giroEmVolta(meio, angulo) }), gravar: () => girarEscolhida(angulo) })} />}
          <Copiar aoClicar={copiarEscolhidas} />
          <Trancar trancada={trancada} nome={peloVulcao ? DESTRANCAR_O_VULCAO : undefined} aoClicar={() => trancarEscolhidas(!trancada)} />
          <Apagar aoClicar={apagarEscolhidas} />
          {!varias && <MaisEscolhas dica="Abre o cartão desta forma no painel" aoClicar={abrirOCartao} />}
        </>
      )}
    </BarrinhaNoMapa>
  )
}

/** Com a Selecionar na mão, a ferramenta passa a ser o Relevo: é lá que estão os pontos e as escolhas. */
function abrirOCartao(): void {
  useMapStore.getState().setActiveTool('relevo')
  irParaOCartao(ID_DO_CARTAO_DA_FORMA)
}
