import { soONome } from '../../regras/reveladoNoPino'
import { revelarPeloMapa, usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { Botao } from '../grimorio/Botao'

/**
 * O NOME QUE VEIO DO PRELÚDIO (24/12/2026), embaixo do campo do nome: o mestre
 * sempre o lê, e as jogadoras só com o verbete revelado. Diz isso e oferece
 * revelar só o nome.
 */
const FRASES = {
  todos: 'Os jogadores leem este nome.',
  alguns: 'Só quem você escolheu no Prelúdio lê este nome.',
  ninguem: 'Só você lê este nome: o verbete está oculto no Prelúdio.',
  'sem-campanha': 'Só você lê este nome: o verbete não está em nenhuma campanha, ou foi apagado.',
} as const

/** `verbeteId`: o dono do nome; `null` ou ausente = o nome é do mestre, e não há nada a dizer. */
export function NomeDoPreludio({ verbeteId }: { verbeteId: string | null | undefined }) {
  const quem = usePreludioNaMesa((estado) => (verbeteId == null ? null : (estado.mesa?.quemLe(soONome(verbeteId)) ?? 'ninguem')))
  if (verbeteId == null || quem === null) return null
  return (
    <div className="lb-pino-ligado__quem" data-quem={quem}>
      <span>{FRASES[quem]}</span>
      {(quem === 'ninguem' || quem === 'alguns') && (
        <Botao variante="latao" tamanho="p" onClick={() => void revelarPeloMapa([soONome(verbeteId)])}>
          {quem === 'alguns' ? 'Revelar o nome a todos' : 'Revelar o nome'}
        </Botao>
      )}
    </div>
  )
}
