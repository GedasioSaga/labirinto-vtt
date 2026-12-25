import { useMemo } from 'react'
import { comLigacaoMudada, tiposParaSugerir } from '../../lib/preparo/ligacoes'
import { alvoDaLigacao, paraDe } from '../../lib/preparo/revelado'
import type { Ligacao, Verbete } from '../../lib/preparo/tipos'
import { mudarLigacoes, useBloqueioDasLigacoes } from '../estado/mudarLigacoes'
import { useLigacoes } from '../estado/ligacoes'
import { usePreludio } from '../estado/preludio'
import { PerguntaDaLigacao } from '../ligacoes/PerguntaDaLigacao'
import { useRevelacoesDaCampanha } from '../revelar/Revelar'

interface PainelDoFioProps {
  ligacao: Ligacao
  de: Verbete
  para: Verbete
  /** A campanha em que se marca o que as jogadoras já sabem. */
  campanhaId: string | null
  avisar: (texto: string) => void
  aoFechar: () => void
  aoApagar: () => void
}

/** O FIO ESCOLHIDO: o tipo, os lados, o segredo e se as jogadoras já sabem dele. */
export function PainelDoFio({ ligacao, de, para, campanhaId, avisar, aoFechar, aoApagar }: PainelDoFioProps) {
  const lista = useLigacoes((estado) => estado.lista)
  const bloqueio = useBloqueioDasLigacoes()
  const revelar = usePreludio((estado) => estado.revelar)
  const revelacoes = useRevelacoesDaCampanha(campanhaId)
  const tipos = useMemo(() => tiposParaSugerir(lista), [lista])
  const alvo = alvoDaLigacao(ligacao.id)
  const sabem = !ligacao.segredo && paraDe(revelacoes.porAlvo, alvo) !== null
  const porQueNao = ligacao.segredo ? 'Ela é secreta: nunca aparece para as jogadoras.' : campanhaId === null ? 'O que elas sabem é marcado por campanha: escolha uma no menu, à esquerda.' : revelacoes.bloqueio
  return (
    <>
      <h3 className="pr-trilho__titulo">Esta ligação</h3>
      <PerguntaDaLigacao
        key={`${ligacao.id} ${ligacao.de}`}
        pergunta={{ de: de.titulo || 'Sem nome', para: para.titulo || 'Sem nome', tipo: ligacao.tipo, segredo: ligacao.segredo }}
        tipos={tipos}
        bloqueio={bloqueio}
        encaixada
        aoCriar={async (tipo, segredo) => {
          const falhou = await mudarLigacoes((agora) => comLigacaoMudada(agora, ligacao.id, { tipo, segredo }))
          if (falhou === null) aoFechar()
          return falhou
        }}
        aoInverter={() => void mudarLigacoes((agora) => comLigacaoMudada(agora, ligacao.id, { de: ligacao.para, para: ligacao.de })).then((falhou) => falhou !== null && avisar(falhou))}
        aoDispensar={aoFechar}
        aoApagar={aoApagar}
      />
      <label className="tp-sabem">
        <input type="checkbox" checked={sabem} disabled={porQueNao !== null || campanhaId === null} onChange={(evento) => campanhaId !== null && void revelar(campanhaId, [{ alvo, para: evento.target.checked ? 'todos' : null }])} />
        As jogadoras já sabem desta ligação
      </label>
      <p className="pr-quieto">{porQueNao ?? 'É uma anotação sua: muda o que você vê em "Como a jogadora vê". Nada disto vai à tela delas.'}</p>
    </>
  )
}
