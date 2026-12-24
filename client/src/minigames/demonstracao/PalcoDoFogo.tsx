import { useMemo, useState } from 'react'
import { FOGO_ATRASO_PADRAO } from '../../net/protocoloDoFogo'
import type { FogoDoJogador } from '../../player/estadoDoFogo'
import { FogoOverlay, urlDoJogoFogoPara, type AcoesDoFogo } from '../fogo/tela/FogoOverlay'
import { MINIGAME_FOGO_PADRAO, type FerramentaFogo } from '../fogo/tipos'
import type { PropsDoPalco } from './tipos'
import { comORobo, usarFimDoGodot } from './usarFimDoGodot'

const EU = 'exemplo'
const FERRAMENTA: FerramentaFogo = 'bolha'
/**
 * As florestas do exemplo (Fácil, bolha). Medidas no motor do jogo, sem tela, em 24/12/2026: de 1000 a 1599, estas são
 * aquelas em que o robô apaga o primeiro fogo em até 8 s, apaga 15 ou mais em 13 s e salva a floresta. Nas outras ele passa o
 * exemplo inteiro andando até o fogo.
 */
const SEMENTES_DO_EXEMPLO = [1238, 1198, 1538, 1054, 1091, 1412, 1535, 1541, 1268, 1081] as const

function fogoDeExemplo(semente: number): FogoDoJogador {
  const { npc, fala, floresta } = MINIGAME_FOGO_PADRAO
  const sessao = `exemplo-${semente}`
  return {
    sessao,
    convite: { sessao, pinId: EU, npc, fala, floresta, modo: 'solo', premio: { texto: '' }, consequencia: { texto: '' }, participantes: [{ playerId: EU, nome: 'Exemplo', ferramenta: FERRAMENTA }] },
    pronto: FERRAMENTA,
    comecar: { semente: SEMENTES_DO_EXEMPLO[semente % SEMENTES_DO_EXEMPLO.length], dificuldade: 'facil', atraso: FOGO_ATRASO_PADRAO, jogadores: [{ id: EU, nome: 'Exemplo', ferramenta: FERRAMENTA }] },
    pausada: false,
    fimEnviado: false,
  }
}

export default function PalcoDoFogo({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [fogo] = useState(() => fogoDeExemplo(semente))
  const { acabou, acabar } = usarFimDoGodot('fogo', aoAcabar)
  const [falhou, setFalhou] = useState(false)
  const acoes = useMemo<AcoesDoFogo>(
    () => ({
      prontoFogo: () => false,
      entradasFogo: () => true,
      hashFogo: () => true,
      fimFogo: () => {
        acabar()
        return true
      },
      fecharFogo: () => undefined,
      falhouFogo: () => {
        setFalhou(true)
        acabar()
        return true
      },
      ouvirFogo: () => () => undefined,
    }),
    [acabar],
  )
  if (falhou) return <p className="vce-nota">O jogo não carregou aqui. Confira a conexão e veja de novo.</p>
  return <FogoOverlay fogo={{ ...fogo, pausada: acabou }} playerId={EU} acoes={acoes} raiz={raiz} demonstracao urlDoJogo={comORobo(urlDoJogoFogoPara(window.location), 'robo-rede')} />
}
