import { useEffect, useState } from 'react'
import { noOcioso } from '../../lib/noOcioso'
import type { MinigameCassino } from '../../minigames/cassino/tipos'
import { NOITES_DA_CONTA } from '../../regras/cassino/noites'
import { FLUXO, medirFluxo, type FluxoDaForca } from '../../regras/cassino/pachinko/casa'
import { jogarNoitesNoPachinko, MAOS, type MedidaDasNoites } from '../../regras/cassino/pachinko/noites'
import { AJUSTES_DO_PACHINKO, escolhasDoPachinko, type EscolhasDoPachinko } from '../../regras/cassino/pachinko/opcoes'

/**
 * A CONTA DA CASA com os números desta máquina, para o painel do mestre: joga as noites nas folgas da tela. O caminho da bola só se
 * mede de novo quando muda o que mexe nele; o que as bocas pagam entra direto nas noites.
 */

/** Por folga: um punhado, para o relógio ser olhado muitas vezes. */
const BOLAS_POR_VEZ = 2
const BOLAS_POR_FORCA = 1_500
const NOITES_POR_VEZ = 5
const PRAZO_MS = 400
/** O que se trabalha numa folga, mesmo quando a página não diz quanto sobra: menos que um quadro. */
const TRABALHA_MS = 8
/** Quem arrasta um número não quer uma conta por passo. */
const ASSENTA_MS = 250

const DO_CAMINHO = ['ritmo', 'peso', 'quique', 'folga'] as const
const caminhos = new Map<string, readonly FluxoDaForca[]>()
/** O que já se contou nesta sessão: voltar a uma escolha responde na hora. */
const contas = new Map<string, readonly MedidaDasNoites[]>()

function* contarOCaminho(regras: EscolhasDoPachinko): Generator<undefined, readonly FluxoDaForca[]> {
  if (DO_CAMINHO.every((qual) => regras[qual] === AJUSTES_DO_PACHINKO[qual].padrao)) return FLUXO
  const chave = JSON.stringify(DO_CAMINHO.map((qual) => regras[qual]))
  const medido = caminhos.get(chave)
  if (medido !== undefined) return medido
  const medir = medirFluxo(regras)
  let fluxo = medir(BOLAS_POR_VEZ)
  for (let bolas = BOLAS_POR_VEZ; bolas < BOLAS_POR_FORCA; bolas += BOLAS_POR_VEZ) {
    yield
    fluxo = medir(BOLAS_POR_VEZ)
  }
  caminhos.set(chave, fluxo)
  return fluxo
}

function* contar({ nivel, apostaMinima, pachinko }: MinigameCassino, fichas: number): Generator<undefined, readonly MedidaDasNoites[]> {
  const regras = escolhasDoPachinko(pachinko)
  const fluxo = yield* contarOCaminho(regras)
  const medidas: MedidaDasNoites[] = []
  for (const mao of MAOS) {
    const jogar = jogarNoitesNoPachinko({ nivel, regras, fluxo, mao, valor: apostaMinima, fichas })
    let medida = jogar(NOITES_POR_VEZ)
    for (let noites = NOITES_POR_VEZ; noites < NOITES_DA_CONTA; noites += NOITES_POR_VEZ) {
      yield
      medida = jogar(NOITES_POR_VEZ)
    }
    medidas.push(medida)
  }
  return medidas
}

/** Uma medida por mão, na ordem de `MAOS`. `null` = ainda contando. `fichas` = com quanto a pessoa chega. */
export function useContaDoPachinko(minigame: MinigameCassino, fichas: number): readonly MedidaDasNoites[] | null {
  const { nivel, apostaMinima, pachinko } = minigame
  const chave = JSON.stringify([nivel, apostaMinima, fichas, escolhasDoPachinko(pachinko)])
  const [, avisar] = useState(0)
  useEffect(() => {
    if (contas.has(chave)) return undefined
    const conta = contar(minigame, fichas)
    let desistir: () => void = () => undefined
    const passo = (sobra: number): void => {
      const ate = performance.now() + Math.min(Math.max(sobra, 0) || TRABALHA_MS, TRABALHA_MS)
      do {
        const { done, value } = conta.next()
        if (done === true) {
          contas.set(chave, value)
          avisar((n) => n + 1)
          return
        }
      } while (performance.now() < ate)
      desistir = noOcioso(passo, PRAZO_MS)
    }
    const assentou = setTimeout(() => { desistir = noOcioso(passo, PRAZO_MS) }, contas.size === 0 ? 0 : ASSENTA_MS)
    return () => {
      clearTimeout(assentou)
      desistir()
    }
    // A chave junta tudo o que a conta lê do minigame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return contas.get(chave) ?? null
}
