import { useId } from 'react'
import { VOLANTE_LIGADO } from '../../lib/veiculo/volanteLigado'
import { estaCaido } from '../../regras/veiculo/caido'
import { useAdventureStore } from '../../stores/adventureStore'
import type { VeiculoNoPainel } from '../../stores/aventura/fatiaDoMapaDeDentro'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { usePatrulhaAndandoStore } from '../../stores/patrulhaAndandoStore'
import { useToastStore } from '../../stores/toastStore'
import type { Token } from '../../types/map'
import './veiculo.css'

const nomeDe = (token: Token): string => (token.name.trim() === '' ? 'Ficha sem nome' : token.name)

/**
 * QUEM DIRIGE (V2 dos veículos, 26/12/2026), no cartão Veículo: o mestre põe ou tira quem quiser, jogador ou NPC, de fora ou de
 * dentro. Os jogadores também trocam entre si, e pedem a ele o lugar do NPC pela Caixa.
 */
export function QuemDirige({ token, painel }: { token: Token; painel: VeiculoNoPainel }) {
  const campo = useId()
  const ajuda = useId()
  const { lotacao, dirige, ehDeJogador, dentro, comandos } = painel
  const semNinguem = useDonosDasFichasStore((estado) => dirige !== null && estado.semNinguem.has(dirige))
  // Destruído, ele não tem volante: o cartão já diz que ele não anda.
  if (!VOLANTE_LIGADO || estaCaido(token) || (lotacao.porFora.length === 0 && lotacao.dentro.length === 0)) return null

  const trocar = (escolhida: string) => {
    if (!useAdventureStore.getState().porNoVolante(token.id, escolhida === '' ? null : escolhida)) {
      useToastStore.getState().push('error', 'Não deu para pôr essa ficha na direção.')
      return
    }
    // Com jogador na direção, o veículo é dele: a patrulha que o levava sozinho para.
    if (painel.ehDeJogador(escolhida)) usePatrulhaAndandoStore.getState().desligar(token.id)
  }

  return (
    <section className="lb-section lb-dentro" aria-label="Quem dirige">
      <label className="lb-label" htmlFor={campo}>
        Quem dirige
      </label>
      <select id={campo} className="lb-input" value={dirige ?? ''} aria-describedby={ajuda} onChange={(event) => trocar(event.target.value)}>
        <option value="">Ninguém</option>
        {lotacao.porFora.map((quem) => (
          <option key={quem.id} value={quem.id}>
            {nomeDe(quem)}
          </option>
        ))}
        {lotacao.dentro.map(({ token: quem }) => (
          <option key={quem.id} value={quem.id}>
            {`${nomeDe(quem)} (lá dentro)`}
          </option>
        ))}
      </select>
      <span className="lb-label" id={ajuda}>
        {dirige === null
          ? 'Vago: o primeiro jogador que pegar dirige. Você move o veículo arrastando.'
          : semNinguem
            ? 'O jogador dessa ficha não está na mesa agora: para os outros, ninguém dirige, e o primeiro que pegar fica com o lugar.'
            : ehDeJogador(dirige)
              ? 'É o jogador dessa ficha que move o veículo.'
              : 'Você move o veículo: arraste, ou ligue a patrulha dele. O jogador que quiser o lugar pede a você.'}
      </span>
      {dentro !== null && comandos === 0 && (
        <p className="lb-dentro__texto">Para pilotar lá de dentro, escolha um objeto da cena &quot;{dentro.nome}&quot; (um timão, um painel) e ligue Daqui se pilota.</p>
      )}
    </section>
  )
}
