import { soONome } from '../../regras/reveladoNoPino'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import type { ItemDoVerbete } from '../../types/mapa/itens'
import { RevelarNoMapa } from './RevelarNoMapa'

/**
 * O NOME QUE VEIO DO PRELÚDIO (24/12/2026), embaixo do campo do nome: o mestre
 * sempre o lê, e as jogadoras só com o verbete revelado. Diz isso e oferece
 * revelar só o nome. No item, diz também o que continua só do mestre.
 */
const FRASES = {
  todos: 'Os jogadores leem este nome.',
  alguns: 'Só quem você escolheu no Prelúdio lê este nome.',
  ninguem: 'Só você lê este nome: o verbete está oculto no Prelúdio.',
  'sem-campanha': 'Só você lê este nome: o verbete não está em nenhuma campanha, ou foi apagado.',
} as const

interface NomeDoPreludioProps {
  /** O dono do nome; `null` ou ausente = o nome é do mestre, e não há nada a dizer. */
  verbeteId: string | null | undefined
  /** O que o item guarda do verbete, quando o nome é de um item. `solto` = o nome é do mestre, e o verbete não diz mais nada dele. */
  doItem?: Omit<ItemDoVerbete, 'verbeteId'>
}

export function NomeDoPreludio({ verbeteId, doItem }: NomeDoPreludioProps) {
  const quem = usePreludioNaMesa((estado) => (verbeteId == null ? null : (estado.mesa?.quemLe(soONome(verbeteId)) ?? 'ninguem')))
  if (verbeteId == null || quem === null || doItem?.solto !== undefined) return null
  return (
    <div className="lb-pino-ligado__quem" data-quem={quem}>
      <span>{FRASES[quem]}</span>
      {(quem === 'ninguem' || quem === 'alguns') && (
        <RevelarNoMapa fonte={soONome(verbeteId)} rotulo={quem === 'alguns' ? 'Revelar a todos' : 'Revelar o nome'} rotuloDoNome={quem === 'alguns' ? 'Revelar o nome a todos' : 'Revelar o nome'} />
      )}
      {Object.keys(doItem?.aindaOculto ?? {}).length > 0 && <p className="lb-pino-ligado__ajuda">O que este item é e faz ainda é só seu, até você revelar o resto do verbete no Prelúdio.</p>}
      {doItem?.guardado !== undefined && <p className="lb-pino-ligado__ajuda">Com outro nome, o item deixa de seguir o verbete, e o que ele é e faz não vai junto.</p>}
    </div>
  )
}
