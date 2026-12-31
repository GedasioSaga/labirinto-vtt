import { useMemo } from 'react'
import { cabeMaisUmPonto } from '../../lib/alcasDaCurva'
import { alcasDaParede, pedacosDaParede, quantoCurva } from '../../regras/paredeCurva/noMapa'
import { useMapStore } from '../../stores/mapStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoNum } from '../grimorio/CampoNum'
import { Fichas } from '../grimorio/Ficha'
import { Nota } from '../grimorio/Nota'
import { FichaLembrada } from './FichaLembrada'

/** A régua vai até a meia volta de cada lado; o número aceita a barriga maior que ela. */
const NA_REGUA = 100
const NO_NUMERO = 200

const naRegua = (valor: number): string => (valor === 0 ? 'Reta' : `${Math.abs(valor)}%`)
const falada = (valor: number): string => (valor === 0 ? 'Reta' : `${Math.abs(valor)} por cento para ${valor < 0 ? 'um lado' : 'o outro lado'}`)

/**
 * CURVA (31/12/2026): a parede escolhida em arco ou em S, na ficha da parede. É a mesma curva da alça do mapa (`pixi/paredeCurvaGesture.ts`): a
 * régua muda o tamanho da barriga, e o meio dela é a parede reta.
 */
export function CurvaDaParede({ id, prefixo }: { id: string; prefixo: string }) {
  const walls = useMapStore((estado) => estado.map.walls)
  const { setQuantoCurva, porMaisUmPontoDeCurva, voltarParedeAReta } = useMapStore.getState()
  const parede = walls.find((w) => w.id === id)
  const pedacos = useMemo(() => pedacosDaParede(walls, id), [walls, id])
  // Curvar o lado da Sala muda o contorno dela: com o cadeado na Sala, não.
  const salaTravada = useMapStore((estado) => parede?.regionId !== undefined && estado.map.regions.some((r) => r.id === parede.regionId && r.locked === true))
  if (parede === undefined || parede.door !== null || parede.desenhoId !== undefined || salaTravada) return null
  const { pontos, reta } = alcasDaParede(pedacos)
  const quanto = quantoCurva(pedacos)
  return (
    <Fichas>
      <FichaLembrada prefixo={prefixo} id="curva" titulo="Curva" icone="curva" padrao resumo={reta ? 'Reta' : quanto === null ? 'Fechada' : naRegua(quanto)}>
        {quanto !== null && (
          <>
            <CampoFaixa rotulo="Curva" valor={quanto} min={-NA_REGUA} max={NA_REGUA} formatar={naRegua} falar={falada} onChange={(valor) => setQuantoCurva(id, valor)} />
            <CampoNum rotulo="Quanto curva" unidade="%" nome="a curva" valor={quanto} min={-NO_NUMERO} max={NO_NUMERO} passo={5} onChange={(valor) => setQuantoCurva(id, valor)} />
          </>
        )}
        <Nota>
          {reta
            ? 'Puxe a alça redonda no meio da parede. Shift faz um arco de círculo.'
            : pontos.length === 1
              ? 'Puxe a alça para mudar a curva. Dois cliques nela voltam a parede a ser reta.'
              : 'Puxe as alças para lados opostos para fazer um S. Dois cliques numa delas tiram aquele ponto.'}
        </Nota>
        {!reta && (
          <Acoes>
            <Botao disabled={!cabeMaisUmPonto(walls, parede)} onClick={() => porMaisUmPontoDeCurva(id)}>
              Mais um ponto de curva
            </Botao>
            <Botao onClick={() => voltarParedeAReta(id)}>Voltar a ser reta</Botao>
          </Acoes>
        )}
      </FichaLembrada>
    </Fichas>
  )
}
