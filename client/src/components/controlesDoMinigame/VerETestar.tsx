import { useState } from 'react'
import { BotaoVerComoE } from '../../minigames/demonstracao/VerComoE'
import { temDemonstracao } from '../../minigames/demonstracao/registro'
import type { JogoDoMinigame } from '../../minigames/tipos'
import type { TesteSozinho } from './props'

/** Os que a Visão de jogador roda; o puzzle e a alquimia têm o teste deles no próprio editor. */
const TESTA_SOZINHO: ReadonlySet<JogoDoMinigame> = new Set<JogoDoMinigame>(['danca', 'pesca', 'tiro'])
const AINDA_NAO: ReadonlySet<JogoDoMinigame> = new Set<JogoDoMinigame>(['fogo', 'bolha', 'alavanca'])

interface VerETestarProps {
  jogo: JogoDoMinigame
  teste?: TesteSozinho
}

/** NO ALTO DA FICHA DO JOGO: "Ver como é" (o jogo jogado certo) e "Testar sozinho" (você joga, pela Visão de jogador). */
export function VerETestar({ jogo, teste }: VerETestarProps) {
  const [semFicha, setSemFicha] = useState(false)
  const testa = TESTA_SOZINHO.has(jogo) && teste !== undefined
  const demonstra = temDemonstracao(jogo)
  if (!testa && !demonstra && !AINDA_NAO.has(jogo)) return null
  return (
    <div className="lb-minigame__grupo">
      <div className="lb-minigame__acoes">
        {demonstra && <BotaoVerComoE jogo={jogo} className="lb-btn lb-btn--sm" />}
        {testa && !teste.aberta && (
          <button type="button" className="lb-btn lb-btn--sm" onClick={() => setSemFicha(!teste.abrir())}>
            Testar sozinho
          </button>
        )}
      </div>
      {testa && teste.aberta && <span className="lb-label">Visão de jogador aberta com {teste.ficha ?? 'a ficha'}: chame essa ficha aqui embaixo e jogue na outra janela.</span>}
      {testa && !teste.aberta && semFicha && (
        <span className="lb-label" role="status">
          Ponha uma ficha no mapa para testar com ela.
        </span>
      )}
      {AINDA_NAO.has(jogo) && <span className="lb-label">Testar sozinho ainda não dá neste jogo: ele só roda com a mesa online aberta e um jogador.</span>}
    </div>
  )
}
