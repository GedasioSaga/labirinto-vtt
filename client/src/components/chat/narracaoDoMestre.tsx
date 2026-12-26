import { useId } from 'react'
import type { ComNarracao } from '../../regras/narracao'
import { useNarracaoStore } from '../../stores/narracaoStore'
import type { MasterChatState } from '../../tipos/rede'
import './narracaoDoMestre.css'

/** A voz do Narrador no "Falar como" (o chat e o sussurro). */
export const COMO_NARRADOR = 'narrador'

/** O que a fala do Narrador leva: a marca dela e, com o "Mostrar na tela" ligado, os ajustes de agora. */
export function falaDoNarrador(): ComNarracao {
  const { mostrar, ajustes } = useNarracaoStore.getState()
  return { narrador: true, ...(mostrar ? { naTela: ajustes } : {}) }
}

interface MostrarNaTelaProps {
  /** Falando como Narrador: só a fala dele sobe. */
  narrador: boolean
  /** Uma imagem espera o Enter e ainda não tem legenda: não há frase para subir. */
  semFrase?: boolean
}

/** "Mostrar na tela", junto do campo (26/12/2026). Guarda a última escolha; parado, diz por quê. */
export function MostrarNaTela({ narrador, semFrase = false }: MostrarNaTelaProps) {
  const mostrar = useNarracaoStore((estado) => estado.mostrar)
  const definirMostrar = useNarracaoStore((estado) => estado.definirMostrar)
  const id = useId()
  const ajuda = !narrador ? 'Só a fala do Narrador sobe.' : !mostrar ? 'Fica só no chat.' : semFrase ? 'Só a legenda sobe.' : 'Sobe no alto da tela e some.'
  return (
    <div className="nr-mostrar" data-parado={!narrador || undefined}>
      <label className="nr-mostrar__chave">
        <input type="checkbox" checked={mostrar} disabled={!narrador} aria-describedby={`${id}-ajuda`} onChange={(event) => definirMostrar(event.target.checked)} />
        Mostrar na tela
      </label>
      <span id={`${id}-ajuda`} className="nr-mostrar__ajuda">
        {ajuda}
      </span>
    </div>
  )
}

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

type NaTela = NonNullable<MasterChatState['naTela']>
export type FraseNaTela = NaTela extends ReadonlyMap<string, infer Frase> ? Frase : never

/** Em quantas telas a frase subiu, e quem falta. Só conta quem confirmou: a página dela diz quando a frase aparece. */
export function emQuantasTelas({ para, subiu }: FraseNaTela): string {
  if (para.length === 0) return 'Ficou só no chat: ninguém estava com a tela aberta.'
  const falta = [...para]
  for (const nome of subiu) falta.splice(falta.indexOf(nome), 1)
  const faltando = `${falta.length === 1 ? 'Falta' : 'Faltam'} ${juntar.format(falta)}.`
  if (subiu.length === 0) return `Ainda não subiu. ${faltando}`
  if (falta.length > 0) return `Subiu em ${subiu.length} de ${para.length} telas. ${faltando}`
  return `Subiu em ${para.length === 1 ? '1 tela' : `${para.length} telas`}: ${juntar.format(para)}.`
}

/** A linha embaixo da fala do Narrador, no chat e no sussurro do mestre. Ausente = ficou só no chat, por escolha dele. */
export function SubiuNaTela({ frase }: { frase: FraseNaTela | undefined }) {
  if (frase === undefined) return null
  return <p className="nr-subiu">{emQuantasTelas(frase)}</p>
}
