/** Fatia da store do mapa: A LOJA (`regras/loja/`). Cada gesto na vitrine é um passo do desfazer; o arrasto de um controle, um passo só. */
import { comALoja, lojaDoMestre } from '../../regras/loja/doMestre'
import { comRegra } from '../../regras/loja/regrasDoPino'
import type { ChaveDaRegra, LojaDoMestre, RegraEscolhida } from '../../types/mapa/loja'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaLoja {
  /** Lê a loja do pino na hora e grava o que `mudar` devolve. O mesmo objeto de volta = nada mudou. `passo`: junta as mudanças seguidas do mesmo controle. */
  mudarALoja: (pinId: string, mudar: (loja: LojaDoMestre) => LojaDoMestre, passo?: string) => void
  /** Liga, desliga ou muda o valor de uma regra, no lugar em que ela mora (a loja da cidade guarda duas). */
  mudarRegraDaLoja: (pinId: string, chave: ChaveDaRegra, nova: RegraEscolhida, passo?: string) => void
}

export function criarFatiaDaLoja({ get, withHistory }: ContextoDaStore): AcoesDaLoja {
  const chaveDe = (pinId: string, passo: string | undefined): string | undefined => (passo === undefined ? undefined : `loja:${pinId}:${passo}`)
  return {
    mudarALoja: (pinId, mudar, passo) => {
      const { map } = get()
      const pin = map.pins.find((p) => p.id === pinId)
      if (pin === undefined) return
      const antes = lojaDoMestre(map, pin)
      const depois = mudar(antes)
      if (depois !== antes) withHistory((m) => comALoja(m, pinId, depois), chaveDe(pinId, passo))
    },
    mudarRegraDaLoja: (pinId, chave, nova, passo) => withHistory((m) => comRegra(m, pinId, chave, nova), chaveDe(pinId, passo)),
  }
}
