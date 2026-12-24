import type { PartyDestination } from '../lib/party'
import { SceneSendForm } from './SceneSendForm'

export interface TokenSceneCarryControlsProps {
  /** Nome da ficha selecionada, para o título do formulário. */
  tokenName: string
  /** As cenas para onde enviar: todas as que abriram, menos a aberta. Vazio = nada a mostrar. */
  destinations: PartyDestination[]
  /** "Enviar" confirmado. `false` = não deu, e o formulário fica aberto com o aviso. */
  onCarry(sceneId: string, pinId: string | null): boolean
}

/** O mesmo ato, o mesmo nome: a página Ficha, o Grupo e o botão direito do token (24/12/2026). */
export const ENVIAR_PARA_CENA = 'Enviar para cena'
export const ENVIAR = 'Enviar'

/** O motivo vem no aviso do mestre (`stores/enviarParaCena.ts`): o dono fora da mesa, a cena que não abriu. */
export const ENVIO_FALHOU = 'Não foi: o aviso diz por quê.'

/**
 * "Enviar para cena" da página Ficha: muda a ficha de cena sem apagar e
 * recriar — id, nome, cor e foto viajam juntos. Vale para a de NPC e para a
 * do jogador, que troca de tela junto. É o formulário do Grupo
 * (`SceneSendForm`), com o destino e a chegada já à vista.
 */
export function TokenSceneCarryControls({ tokenName, destinations, onCarry }: TokenSceneCarryControlsProps) {
  if (destinations.length === 0) return null
  const name = tokenName.trim() === '' ? 'a ficha' : tokenName.trim()
  return (
    <section className="lb-section">
      <SceneSendForm
        title={`${ENVIAR} ${name} para…`}
        ariaLabel={`${ENVIAR} ${name} para outra cena`}
        submitLabel={ENVIAR}
        failedText={ENVIO_FALHOU}
        destinations={destinations}
        onSend={onCarry}
        // Enviada, a ficha sai da cena junto com o formulário: não há o que fechar.
        onClose={() => undefined}
        direto
      />
    </section>
  )
}
