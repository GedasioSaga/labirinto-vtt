import { useState } from 'react'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { CORPO, PASSO_DO_TAMANHO, aOutra, nomeDaPlanta } from '../../regras/soltas/noMapa'
import { useMapStore } from '../../stores/mapStore'
import { FERRAMENTAS_DA_SOLTA, andarComASolta, apagarSolta, carimboEscolhido, copiarASolta, meioDaSolta, mudarSolta, trocarSolta, useSoltaEscolhida } from '../../stores/soltaEscolhida'
import { Apagar, BarrinhaNoMapa, Copiar, Maior, Menor, Mover, Trocar } from '../barrinhaNoMapa/BarrinhaNoMapa'

/**
 * A BARRINHA DA PLANTA E DA PEDRA SOLTAS do relevo e da caverna (01/01/2027): a árvore, a moita, o cogumelo ou a pedra escolhida, uma de cada vez. A que
 * nasceu da conta vira do mestre no primeiro botão; a barrinha segue nela.
 */
export function BarrinhaDaSolta() {
  const natural = useSoltaEscolhida((s) => s.natural)
  const andouNaMao = useSoltaEscolhida((s) => s.andou)
  const carimbo = useMapStore(carimboEscolhido)
  const valeAqui = useMapStore((s) => FERRAMENTAS_DA_SOLTA.has(s.activeTool))
  const grade = useMapStore((s) => s.map.grid)
  const [passo, setPasso] = useState<Ponto | null>(null)
  const qual = natural ?? carimbo
  if (qual === null || !valeAqui) return null

  const meio = meioDaSolta(qual)
  const [x, y] = [meio.x / grade, meio.y / grade]
  const raio = ('marca' in qual ? qual.raio * qual.grade : qual.tamanho * CORPO) / grade
  const caixa: Caixa = [x - raio, y - raio, x + raio, y + raio]
  const largar = (): void => {
    setPasso(null)
    useSoltaEscolhida.setState({ andou: null })
  }
  return (
    <BarrinhaNoMapa rotulo={`${nomeDaPlanta(qual.tipo) ?? 'Planta'} escolhida no mapa`} caixa={caixa} grade={grade} andou={passo} some={andouNaMao !== null && passo === null}>
      {(onde) => (
        <>
          <Mover
            parado={false}
            largar={largar}
            onde={onde}
            mover={([dx, dy]) => {
              setPasso([dx, dy])
              useSoltaEscolhida.setState({ andou: { x: dx * grade, y: dy * grade } })
              return () => andarComASolta(dx * grade, dy * grade)
            }}
            pelaSeta={([dx, dy]) => andarComASolta(dx * grade, dy * grade)}
          />
          <Menor aoClicar={() => mudarSolta({ vezes: 1 / PASSO_DO_TAMANHO }, 'tamanho')} />
          <Maior aoClicar={() => mudarSolta({ vezes: PASSO_DO_TAMANHO }, 'tamanho')} />
          {aOutra(qual.tipo) !== qual.tipo && <Trocar aoClicar={trocarSolta} />}
          <Copiar aoClicar={copiarASolta} />
          <Apagar aoClicar={apagarSolta} />
        </>
      )}
    </BarrinhaNoMapa>
  )
}
