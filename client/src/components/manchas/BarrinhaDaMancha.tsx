import { useMemo, useState } from 'react'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { pinceladasDaMancha, type Mancha, type OndeHaMancha } from '../../regras/manchas/achar'
import { desenhoDaMancha } from '../../regras/manchas/contorno'
import { FORCA_MAX } from '../../lib/texturas'
import type { MapData } from '../../types/map'
import { andarComAMancha, apagarAMancha, copiarAMancha, manchasDaFerramenta, mudarAMancha, nomeDaMancha, useManchaEscolhida } from '../../stores/manchaEscolhida'
import { useMapStore } from '../../stores/mapStore'
import { Apagar, BarrinhaNoMapa, Copiar, MaisForte, MaisFraca, Mover, Trocar } from '../barrinhaNoMapa/BarrinhaNoMapa'
import { EscolhasDaMancha } from './EscolhasDaMancha'

/** Quanto a força muda a cada clique. */
const PASSO_DA_FORCA = 0.15

const DICA_DO_TROCAR: Readonly<Record<OndeHaMancha, string>> = {
  texturas: 'Escolhe outra textura', gas: 'Escolhe outra cor', neblinaPintada: 'Escolhe outro clima ou outra cor', ambientePintado: 'Escolhe outro clima ou outra cor',
  penhascos: 'Escolhe outra altura ou outra largura', abismoPintado: 'Escolhe outro brilho', areaAlta: 'Escolhe outra altura ou outro material',
}

/** A força de agora; `null` = o terreno, que não tem. */
function forcaDe(map: MapData, piso: number, mancha: Mancha): number | null {
  if (!('ids' in mancha) && mancha.onde === 'gas') return map.gas?.gases.find((g) => g.id === mancha.gas)?.forca ?? FORCA_MAX
  return !('ids' in mancha) ? null : (pinceladasDaMancha(map, piso, mancha)[0]?.forca ?? null)
}

/**
 * A BARRINHA DA MANCHA PINTADA (01/01/2027): a textura, a neblina, o clima, o gás, o penhasco, o abismo pintado ou a parte alta do barranco que está na mão. Cada botão mexe só nela; o que está por baixo
 * aparece.
 */
export function BarrinhaDaMancha() {
  const mancha = useManchaEscolhida((s) => s.mancha)
  const andouNaMao = useManchaEscolhida((s) => s.andou)
  const trocando = useManchaEscolhida((s) => s.trocando)
  const valeAqui = useMapStore((s) => mancha !== null && (manchasDaFerramenta(s.activeTool)?.includes(mancha.onde) ?? false))
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const [passo, setPasso] = useState<Ponto | null>(null)
  // No arrasto só o passo muda: a conta do contorno não se refaz a cada movimento do mouse.
  const desenho = useMemo(() => (mancha === null || !valeAqui ? null : desenhoDaMancha(map, piso, mancha)), [mancha, valeAqui, map, piso])
  if (mancha === null || desenho === null) return null

  const grade = map.grid
  const { minX, minY, maxX, maxY } = desenho.caixa
  const caixa: Caixa = [minX / grade, minY / grade, maxX / grade, maxY / grade]
  const forca = forcaDe(map, piso, mancha)
  const nome = nomeDaMancha(map, mancha)
  return (
    <BarrinhaNoMapa rotulo={`O que fazer com: ${nome}`} caixa={caixa} grade={grade} andou={passo} some={andouNaMao !== null && passo === null}>
      {(onde) => (
        <>
          <Trocar aberto={trocando} dica={DICA_DO_TROCAR[mancha.onde]} aoClicar={() => useManchaEscolhida.setState({ trocando: !trocando })} />
          {forca !== null && <MaisFraca aoClicar={() => mudarAMancha({ forca: forca - PASSO_DA_FORCA })} />}
          {forca !== null && <MaisForte aoClicar={() => mudarAMancha({ forca: forca + PASSO_DA_FORCA })} />}
          <Mover
            parado={false}
            largar={() => {
              setPasso(null)
              useManchaEscolhida.setState({ andou: null })
            }}
            onde={onde}
            mover={([dx, dy]) => {
              setPasso([dx, dy])
              useManchaEscolhida.setState({ andou: { x: dx * grade, y: dy * grade } })
              return () => andarComAMancha(dx * grade, dy * grade)
            }}
            pelaSeta={([dx, dy]) => andarComAMancha(dx * grade, dy * grade)}
          />
          <Copiar aoClicar={copiarAMancha} />
          <Apagar aoClicar={apagarAMancha} />
          {trocando && <EscolhasDaMancha mancha={mancha} map={map} piso={piso} fechar={() => useManchaEscolhida.setState({ trocando: false })} />}
        </>
      )}
    </BarrinhaNoMapa>
  )
}
