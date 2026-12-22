/**
 * O CLIQUE NA CASA DA BARRA (22/12/2026, item 45): cada tipo chama o caminho que já existe no programa. O alvo apagado
 * diz o motivo e não chama nada. Pura: os caminhos chegam em `MeiosDaBarra` (`components/barraDoMestre/meiosDoApp.ts`).
 */
import { lerFormulaDeDados, type DiceRequest } from '../dice'
import { alvoDaCasa, type MundoDaBarra } from './alvo'
import type { CasaDaBarra } from './tipos'

/** O que a alavanca fez, ou por que não fez nada. `desfazer` só quando o Ctrl+Z da cena aberta não alcança. */
export type FeitoDaAutomacao = { frase: string; desfazer?: () => void } | { recusa: string }

export interface MeiosDaBarra {
  /** `false` = a página Sons ainda não abriu a biblioteca. */
  tocarSom: (somId: string) => boolean
  irACena: (cenaId: string) => void
  abrirPersonagem: (personagemId: string) => void
  irAPeca: (cenaId: string, peca: 'ficha' | 'objeto' | 'pino', id: string) => boolean
  acionar: (cenaId: string, onde: 'objeto' | 'pino', id: string) => FeitoDaAutomacao
  /** `null` = sala fechada: sem mesa, ninguém vê a rolagem. */
  rolar: ((pedido: DiceRequest, escondida: boolean) => void) | null
}

export type ResultadoDaBarra = { ok: true; frase?: string; desfazer?: () => void } | { ok: false; aviso: string }

export const SEM_SALA_PARA_ROLAR = 'Abra a mesa online para rolar os dados.'

const recusa = (aviso: string): ResultadoDaBarra => ({ ok: false, aviso })

export function acionarDaBarra(casa: Pick<CasaDaBarra, 'nome' | 'acao'>, mundo: MundoDaBarra, meios: MeiosDaBarra): ResultadoDaBarra {
  const { nome, motivo } = alvoDaCasa(casa, mundo)
  if (motivo !== null) return recusa(`${nome}: ${motivo}`)
  const { acao } = casa
  switch (acao.tipo) {
    case 'som':
      return meios.tocarSom(acao.somId) ? { ok: true } : recusa(`${nome} não tocou: a biblioteca de sons ainda está abrindo.`)
    case 'cena':
      meios.irACena(acao.cenaId)
      return { ok: true }
    case 'personagem':
      meios.abrirPersonagem(acao.personagemId)
      return { ok: true }
    case 'peca':
      return meios.irAPeca(acao.cenaId, acao.peca, acao.id) ? { ok: true } : recusa(`Não deu para ir até ${nome}: a cena dela não abriu.`)
    case 'automacao': {
      const feito = meios.acionar(acao.cenaId, acao.onde, acao.id)
      return 'recusa' in feito ? recusa(`${nome}: ${feito.recusa}`) : { ok: true, ...feito }
    }
    case 'rolagem': {
      const lida = lerFormulaDeDados(acao.formula)
      if (!lida.ok) return recusa(`${nome}: a conta ${acao.formula} não dá para rolar.`)
      if (meios.rolar === null) return recusa(SEM_SALA_PARA_ROLAR)
      meios.rolar(lida.pedido, acao.escondida === true)
      return { ok: true }
    }
  }
}
