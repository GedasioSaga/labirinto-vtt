import type { FonteNoPreludio } from '../../types/map'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { Nota } from '../grimorio/Nota'
import { RevelarNoMapa } from './RevelarNoMapa'

/**
 * QUEM LÊ O TEXTO LIGADO, na ficha do pino (24/12/2026): a mesma resposta que
 * vai no fio, com o "Revelar" ali mesmo. O pino só mostra o que foi revelado, e
 * desligar solta o texto: a ficha diz isso antes (`seDesligar`).
 */
const FRASES = {
  todos: 'Os jogadores leem este texto.',
  alguns: 'Só quem você escolheu no Prelúdio lê este texto.',
  ninguem: 'Oculto: os jogadores ainda não leem este texto.',
  'sem-campanha': 'Os jogadores não leem: o verbete não está em nenhuma campanha, ou foi apagado. Para o texto ficar no pino, desligue do Prelúdio.',
} as const

export function QuemLeDoPreludio({ fonte, seDesligar }: { fonte: FonteNoPreludio; seDesligar: string }) {
  const quem = usePreludioNaMesa((estado) => estado.mesa?.quemLe(fonte) ?? null)
  if (quem === null) return <Nota>O Prelúdio ainda não foi lido nesta janela: até lá, os jogadores não leem este texto. {seDesligar}</Nota>
  return (
    <div className="lb-pino-ligado__quem" data-quem={quem}>
      <span>{FRASES[quem]}</span>
      {(quem === 'ninguem' || quem === 'alguns') && (
        <RevelarNoMapa fonte={fonte} rotulo={quem === 'alguns' ? 'Revelar a todos' : 'Revelar'} />
      )}
      {quem !== 'todos' && <p className="lb-pino-ligado__ajuda">{seDesligar}</p>}
    </div>
  )
}
