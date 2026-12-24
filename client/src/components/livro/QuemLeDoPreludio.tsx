import type { FonteNoPreludio } from '../../types/map'
import { revelarPeloMapa, usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'

/**
 * QUEM LÊ O TEXTO LIGADO, na ficha do pino (24/12/2026): a mesma resposta que
 * vai no fio, com o "Revelar" ali mesmo. O pino só mostra o que foi revelado.
 */
const FRASES = {
  todos: 'Os jogadores leem este texto.',
  alguns: 'Só quem você escolheu no Prelúdio lê este texto.',
  ninguem: 'Oculto: os jogadores ainda não leem este texto.',
  'sem-campanha': 'Os jogadores não leem: o verbete não está em nenhuma campanha, ou foi apagado. Para o texto ficar no pino, desligue do Prelúdio.',
} as const

export function QuemLeDoPreludio({ fonte }: { fonte: FonteNoPreludio }) {
  const quem = usePreludioNaMesa((estado) => estado.mesa?.quemLe(fonte) ?? null)
  if (quem === null) return <Nota>O Prelúdio ainda não foi lido nesta janela: até lá, os jogadores não leem este texto.</Nota>
  return (
    <div className="lb-pino-ligado__quem" data-quem={quem}>
      <span>{FRASES[quem]}</span>
      {(quem === 'ninguem' || quem === 'alguns') && (
        <Botao variante="latao" tamanho="p" onClick={() => void revelarPeloMapa([fonte])}>
          {quem === 'alguns' ? 'Revelar a todos' : 'Revelar'}
        </Botao>
      )}
    </div>
  )
}
