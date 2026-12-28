import { create } from 'zustand'
import type { LigacaoComVerbete, PreludioDaMesa } from '../regras/reveladoNoPino'
import { useToastStore } from './toastStore'

/**
 * O PRELÚDIO NA MESA (24/12/2026), no pacote principal e pequeno de propósito:
 * o que cada jogadora pode ler, para as pontes que servem telas de jogadora.
 * Quem escreve é `preludio/mesa/reveladoNaMesa.ts`, que só baixa com o Prelúdio
 * ligado e um mapa com pino ligado ou a sala aberta. `mesa` nula = nada do
 * Prelúdio sai (falha fechada). Só desta sessão: não vai ao arquivo.
 */
interface EstadoDoPreludioNaMesa {
  mesa: PreludioDaMesa | null
  /** A campanha do mapa aberto (`campanhaDaMesa`); `null` = não dá para saber. */
  campanhaId: string | null
  /** A sala está aberta aos jogadores (o App escreve): revelar chega na hora, ou vale quando entrarem. */
  sala: boolean
  /**
   * "Revelar" a partir do mapa: o verbete, a forma e a seção destas fontes, a
   * todos. Devolve o motivo de não dar; `null` = revelado. Nula com o Prelúdio
   * não lido.
   */
  revelar: ((fontes: readonly LigacaoComVerbete[]) => Promise<string | null>) | null
  /** O que todos passam a ler se o mestre revelar estas fontes agora ("nome, retrato, História"); vazio = nada, ou não há onde revelar. Nula junto com `revelar`. */
  oQueVai: ((fontes: readonly LigacaoComVerbete[]) => string) | null
}

export const usePreludioNaMesa = create<EstadoDoPreludioNaMesa>()(() => ({ mesa: null, campanhaId: null, sala: false, revelar: null, oQueVai: null }))

const ESPERA_DO_PRELUDIO_MS = 10_000
const NAO_VEEM = 'Os jogadores ainda não veem o texto. Revelar?'
const SO_ALGUNS = 'Só quem você escolheu vê o texto. Revelar a todos?'
const SEM_CAMPANHA = 'Os jogadores não veem este texto: o verbete não está em nenhuma campanha. Marque uma no Prelúdio para poder revelar.'

/** O que dizer do texto que nem todos leem; `null` = todos leem. */
function fraseDoOculto(mesa: PreludioDaMesa, fontes: readonly LigacaoComVerbete[]): string | null {
  const quem = fontes.map((fonte) => mesa.quemLe(fonte))
  if (quem.every((um) => um === 'todos')) return null
  if (quem.includes('sem-campanha')) return SEM_CAMPANHA
  return quem.includes('ninguem') ? NAO_VEEM : SO_ALGUNS
}

/** Uma pergunta por vez: a seguinte toma o lugar da anterior. */
let pararDeOlhar = (): void => undefined

/** Revela, e diz como foi e o que os jogadores passaram a ler. */
export async function revelarPeloMapa(fontes: readonly LigacaoComVerbete[]): Promise<boolean> {
  const { revelar, oQueVai } = usePreludioNaMesa.getState()
  const partes = oQueVai?.(fontes) ?? ''
  const motivo = revelar === null ? 'O Prelúdio ainda não foi lido nesta janela.' : await revelar(fontes)
  useToastStore.getState().push(motivo === null ? 'info' : 'error', motivo ?? (partes === '' ? 'Revelado aos jogadores.' : `Revelado aos jogadores: ${partes}.`))
  return motivo === null
}

/**
 * O texto que o mestre pôs no mapa, ou mandou ler, está oculto a todos ou a
 * parte da mesa: o aviso com o botão ali, que diz o que vai. `depois` roda se
 * ele revelar (o "Ler agora" que esbarrou no oculto segue sozinho). Devolve a
 * frase; `null` = todos já leem, ou não dá para saber.
 */
export function perguntarSeRevela(fontes: readonly LigacaoComVerbete[], depois?: () => void): string | null {
  pararDeOlhar()
  if (fontes.length === 0) return null
  const { mesa, oQueVai } = usePreludioNaMesa.getState()
  if (mesa === null) {
    // O primeiro pino do Prelúdio deste mapa: o Prelúdio está sendo lido agora, e a pergunta sai quando ele chegar.
    const parar = usePreludioNaMesa.subscribe((estado) => {
      if (estado.mesa === null) return
      desistir()
      perguntarSeRevela(fontes, depois)
    })
    const relogio = setTimeout(parar, ESPERA_DO_PRELUDIO_MS)
    const desistir = () => {
      clearTimeout(relogio)
      parar()
    }
    return null
  }
  const frase = fraseDoOculto(mesa, fontes)
  if (frase === null) return null
  const { push, dismiss } = useToastStore.getState()
  if (frase === SEM_CAMPANHA) {
    push('error', SEM_CAMPANHA)
    return SEM_CAMPANHA
  }
  const partes = oQueVai?.(fontes) ?? ''
  const pergunta = partes === '' ? frase : `${frase} Vai: ${partes}.`
  const aviso = push('info', pergunta, null, {
    chave: 'texto-oculto-do-preludio',
    actions: [
      {
        label: 'Revelar',
        run: () =>
          void revelarPeloMapa(fontes).then((foi) => {
            if (foi) depois?.()
          }),
      },
    ],
  })
  // O mestre revelou por outra porta (a todos, ou só à Ana): a pergunta já foi respondida, e a frase não vale mais.
  pararDeOlhar = usePreludioNaMesa.subscribe((estado) => {
    if (estado.mesa === null || fraseDoOculto(estado.mesa, fontes) === frase) return
    pararDeOlhar()
    dismiss(aviso)
  })
  return pergunta
}
