import { describe, expect, it } from 'vitest'
import { DESENHAR, ID_DA_PRATA, REGRA_DA_PRATA, rosaNaMochila, VAGA_DA_ROSA, vincentCom } from '../batalha/fichasDaFatiaE.testkit'
import { lerDano } from '../batalha/formula'
import { armasDe } from '../batalha/leituraDaFicha'
import { SISTEMA_DO_TESTE } from '../treino/fichasDeTreino.testkit'
import type { CarriedItem } from '../../types/map'
import { mochilaComPenteAjustado, type AcervoDaMochila } from './armaNaMochila'

/**
 * Linha 20 (b) da fila do laboratório (bloco 17): o "Dano da Bala" da técnica lia 0 com a munição do pente. O tiro
 * (o Atacar e a técnica, a mesma `BalaDaArma`) lê a regra da bala no Acervo, na vaga dela na mochila ou na cópia do
 * pente (rodada 3). O PENTE À MÃO do mestre, sem a pilha da bala na mochila, não copiava a regra do Acervo: quem joga
 * sem o Acervo (o jogador, o Worker do Lobby; aqui, a batalha sem `definirMunicoesDasArmas`) atirava "0 sem bala".
 */
const PRATA_NO_ACERVO = { nome: 'Bala de Prata', tipo: 'municao' as const, regra: REGRA_DA_PRATA }

function acervoCom(prata: typeof PRATA_NO_ACERVO | undefined): AcervoDaMochila {
  return { item: () => undefined, paraDar: (itemId) => (itemId === ID_DA_PRATA ? prata : undefined) }
}

/** O dano da bala do pente e o do "Desenhar o alvo" ("Dano da Bala + Dano da Arma + Percepção") do Vincent com esta mochila. */
function tiroComOPente(mochila: CarriedItem[] | { recusa: string }): [string | undefined, number | string] {
  if (!Array.isArray(mochila)) return [undefined, mochila.recusa]
  const vincent = { ...vincentCom(), mochila }
  const arma = armasDe(vincent)[0] ?? null
  const bala = arma?.balas?.[0] ?? null
  const lido = lerDano(DESENHAR.campos.dano ?? '', { personagem: vincent, sistema: SISTEMA_DO_TESTE, arma, vidaDoAlvo: null, bala })
  return [bala?.dano, lido.tipo === 'valor' ? lido.valor : lido.tipo]
}

describe('o pente à mão sem a pilha da bala (linha 20 (b))', () => {
  it('copia a regra da bala do Acervo: o "Dano da Bala" da técnica lê a Prata (17,5 + 20 + 35 = 72), não "0 sem bala"', () => {
    expect(tiroComOPente(mochilaComPenteAjustado([rosaNaMochila(0)], VAGA_DA_ROSA, 6, acervoCom(PRATA_NO_ACERVO)))).toEqual(['+Percepção / 2', 72])
  })

  it('sem a bala no Acervo nem na mochila, o pente segue sem regra, como antes ("0 sem bala": 20 + 35 = 55)', () => {
    expect(tiroComOPente(mochilaComPenteAjustado([rosaNaMochila(0)], VAGA_DA_ROSA, 6, acervoCom(undefined)))).toEqual(['', 55])
  })
})
