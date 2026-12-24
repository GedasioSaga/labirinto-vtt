import { useEffect, useRef, useState } from 'react'

/** Quanto de jogo o exemplo mostra, contado de quando a partida anda (carregar não conta). */
const JOGO_A_VISTA_MS = 14_000

/**
 * O recado do jogo que diz que a partida anda. No Fogo não é o "iniciado": ele sai antes da tela "Preparando o
 * incêndio", que leva muitos segundos; a primeira entrada (ou conferência) só sai no primeiro passo jogado.
 */
const PARTIDA_ANDA: Record<'fogo' | 'bolha', readonly string[]> = { fogo: ['"entrada"', '"hash"'], bolha: ['"iniciado"'] }

/** O endereço do jogo com o robô dele no lugar da pessoa (`robo` e `robo-rede` são as chaves que o próprio jogo lê). */
export function comORobo(url: string, chave: 'robo' | 'robo-rede'): string {
  return `${url}${url.includes('?') ? '&' : '?'}${chave}=1`
}

/** Os jogos do Godot rodam num iframe: a hora de acabar o exemplo sai dos recados que ele manda (`PARTIDA_ANDA`). */
export function usarFimDoGodot(jogo: 'fogo' | 'bolha', aoAcabar: () => void): { acabou: boolean; acabar: () => void } {
  const [acabou, setAcabou] = useState(false)
  const acabar = useRef(() => undefined as void)
  acabar.current = () => {
    setAcabou(true)
    aoAcabar()
  }
  useEffect(() => {
    let relogio: number | undefined
    const ouvir = (evento: MessageEvent<unknown>) => {
      const texto = typeof evento.data === 'string' ? evento.data : JSON.stringify(evento.data) ?? ''
      if (relogio !== undefined || !texto.includes(`"${jogo}"`) || !PARTIDA_ANDA[jogo].some((recado) => texto.includes(recado))) return
      relogio = window.setTimeout(() => acabar.current(), JOGO_A_VISTA_MS)
    }
    window.addEventListener('message', ouvir)
    return () => {
      window.removeEventListener('message', ouvir)
      window.clearTimeout(relogio)
    }
  }, [jogo])
  const [parar] = useState(() => () => acabar.current())
  return { acabou, acabar: parar }
}
