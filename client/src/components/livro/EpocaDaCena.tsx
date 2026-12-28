import { cidadeDosEventos } from '../../regras/populacao/eventosNaCena'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { Epoca } from '../../types/mapa/epoca'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { Nota } from '../grimorio/Nota'

const SEM_ESCOLHA = 'sem'
type Opcao = Epoca | typeof SEM_ESCOLHA

/** No feminino, como o rótulo e a cidade pedem. */
const NOME: Readonly<Record<Epoca, string>> = { medieval: 'Medieval', moderno: 'Moderna' }

const OPCOES: readonly OpcaoDoSeg<Opcao>[] = [
  { valor: SEM_ESCOLHA, rotulo: 'Sem escolha' },
  { valor: 'medieval', rotulo: NOME.medieval },
  { valor: 'moderno', rotulo: NOME.moderno },
]

const SO_ESCONDE = 'Só esconde da lista: dá para usar objeto de outra época.'
/** A frase embaixo da escolha: o que ela faz nesta cena. */
const DICA: Readonly<Record<Opcao, string>> = {
  sem: 'O painel Objeto mostra tudo; gente e prédios ficam como sempre.',
  medieval: `O painel Objeto e o Interior abrem no Medieval; gente e prédios ficam como sempre. ${SO_ESCONDE}`,
  moderno: `O painel Objeto e o Interior abrem no Moderno; a gente veste roupa de hoje e os prédios ganham fachada de hoje. ${SO_ESCONDE}`,
}

/**
 * A ÉPOCA DA CENA (28/12/2026), na página Cena: só desta cena (`MapData.epoca`), com desfazer, no molde da `EscolhaDoEstilo`.
 *
 * O rótulo é o nome inteiro porque a cidade, o painel Objeto e o Interior têm cada um a sua "Época". Com cidade na cena, a tela
 * diz qual das duas vale para quê: a da cena para o que se vê, a da cidade para os nomes e os ofícios. A cidade é a mesma dos
 * eventos (`cidadeDosEventos`): com várias e a cena de nenhuma, não se chuta uma.
 */
export function EpocaDaCena() {
  const epoca = useMapStore((s) => s.map.epoca)
  const mudar = useMapStore((s) => s.mudarEpocaDaCena)
  const valor = epoca ?? SEM_ESCOLHA
  return (
    <div className="lb-field gr-paginas__estilo">
      <CampoSeg rotulo="Época da cena" opcoes={OPCOES} valor={valor} onChange={(nova) => mudar(nova === SEM_ESCOLHA ? null : nova)} />
      {/* `polite`: quem escolhe pelo teclado ouve o que mudou sem perder o foco. */}
      <p className="lb-field__hint" aria-live="polite">
        {DICA[valor]}
      </p>
      <EpocaDaCidade epoca={epoca} onUsar={mudar} />
    </div>
  )
}

/** Qual das duas épocas vale. Sem escolha na cena e com a cidade medieval não há o que dizer: as duas dão no mesmo. */
function EpocaDaCidade({ epoca, onUsar }: { epoca: Epoca | undefined; onUsar: (epoca: Epoca) => void }) {
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const cenaId = useAdventureStore((s) => s.activeSceneId)
  const id = useMapStore((s) => s.map.id)
  const gente = useMapStore((s) => s.map.gente)
  const cidade = cidadeDosEventos(populacao, cenaId ?? id, { id, gente, epoca })
  if (cidade === null) return null
  const nome = cidade.nome.trim()
  if (epoca !== undefined) {
    return (
      <Nota>
        {nome === '' ? 'A cidade' : nome} é {NOME[cidade.epoca]}. Aqui vale a época da cena: roupa, prédios e objetos. A da cidade vale para nomes e ofícios.
      </Nota>
    )
  }
  if (cidade.epoca !== 'moderno') return null
  return (
    <Nota ir={{ rotulo: 'Usar na cena', onClick: () => onUsar(cidade.epoca) }}>
      A cidade{nome === '' ? '' : ` ${nome}`} é {NOME[cidade.epoca]}, mas isso só muda nomes e ofícios.
    </Nota>
  )
}
