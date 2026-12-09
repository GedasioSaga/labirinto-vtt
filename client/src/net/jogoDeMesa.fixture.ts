/**
 * MOTOR DE MENTIRA dos jogos de mesa, só para os testes do host (fatias F3 e
 * F4 de docs/design/jogos-de-mesa/PLANO.md): cumpre o contrato com 2 lugares e
 * lance = número. Cada lance soma ao total; quem leva o total a `ALVO_DE_MENTIRA`
 * vence. A visão de cada lugar leva um segredo só dele, para o teste ver que
 * nenhum lugar recebe o do outro (como a mão do dominó).
 */
import { conferirLugares, type JogoDeMesa, type Resultado } from '../lib/jogosDeMesa/contrato'

export interface EstadoDeMentira {
  total: number
  vez: number
  fim: Resultado | null
}

export interface VisaoDeMentira {
  total: number
  segredo: string | null
}

export const ALVO_DE_MENTIRA = 5
const NOME = 'Damas de mentira'

export const motorDeMentira: JogoDeMesa<EstadoDeMentira, number, VisaoDeMentira> = {
  id: 'damas',
  nome: NOME,
  lugares: { min: 2, max: 2 },
  comecar(lugares) {
    conferirLugares(NOME, lugares, 2, 2)
    return { total: 0, vez: 0, fim: null }
  },
  vez: (estado) => (estado.fim === null ? estado.vez : null),
  lancesValidos: (estado, lugar) => (estado.fim === null && estado.vez === lugar ? [1, 2] : []),
  jogar(estado, lugar, lance) {
    if (estado.fim !== null || lugar !== estado.vez || (lance !== 1 && lance !== 2)) return { ok: false, motivo: 'fora da vez' }
    const total = estado.total + lance
    const fim = total >= ALVO_DE_MENTIRA ? { vencedores: [lugar], empate: false, motivo: 'chegou ao alvo' } : null
    return { ok: true, estado: { total, vez: 1 - lugar, fim } }
  },
  visaoDoLugar: (estado, lugar) => ({ total: estado.total, segredo: lugar === null ? null : `segredo do ${lugar}` }),
  resultado: (estado) => estado.fim,
  desistir(estado, lugar) {
    if (estado.fim !== null || (lugar !== 0 && lugar !== 1)) return estado
    return { ...estado, fim: { vencedores: [1 - lugar], empate: false, motivo: 'desistência' } }
  },
}
