import { useManchaEscolhida } from '../../stores/manchaEscolhida'

export const DICA_DO_ESCOLHER = 'Clique no que já está pintado para trocar, clarear, mover, copiar ou apagar. Clique de novo no mesmo lugar para pegar o que está embaixo.'

/** O primeiro jeito do painel das Texturas, do Ambiente e do Gás: o clique no mapa pega a mancha em vez de pintar. */
export function BotaoEscolherMancha() {
  const escolhendo = useManchaEscolhida((s) => s.escolhendo)
  return (
    <button type="button" role="radio" aria-checked={escolhendo} className="lb-seg__option" onClick={() => useManchaEscolhida.setState({ escolhendo: true })}>
      Escolher
    </button>
  )
}
