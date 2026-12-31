import { useState } from 'react'
import { CenarioOverlay } from '../cenario/CenarioOverlay'
import { revelacaoDoPino } from '../cenario/revelacao/doPino'
import { PREFERENCIA_DE_SOM_PADRAO } from '../stores/somStore'
import type { PlayerState } from './playerConnection'

/**
 * A ANIMAÇÃO DO LUGAR NA TV: toca quando o mestre mostra o pino a todos, inteira, no volume fixo dela, e sai sozinha. O cartão não abre: o que
 * chega aqui é só a imagem, o nome e a linha de baixo (`net/sessao/pinosNaSessao.ts`).
 */
export function AnimacaoNaTv({ aconteceu }: { aconteceu: PlayerState['pinoAconteceu'] }) {
  // A que já tinha passado quando a TV abriu (ou voltou da queda) não toca de novo.
  const [jaFoi, setJaFoi] = useState(aconteceu?.vez)
  const cartao = aconteceu?.dados.cartao
  if (aconteceu === undefined || cartao === undefined || aconteceu.vez === jaFoi) return null
  const dados = revelacaoDoPino({ kind: 'exclamacao', ...cartao })
  if (dados?.lugar === undefined) return null
  return <CenarioOverlay key={aconteceu.vez} imagem={null} nome={dados.nome} descricao="" lugar={dados.lugar} tv={PREFERENCIA_DE_SOM_PADRAO} onFim={() => setJaFoi(aconteceu.vez)} />
}
