import type { RegraDaVaga } from '../../lib/itens/modelo'

/**
 * A COMPARAÇÃO da carta de perto: os números da coisa ao lado dos da que ela usa no mesmo lugar do corpo. Sai da regra do item, e só dele:
 * o que veio de um verbete que ela não conhece chega aqui já sem a regra, e não se compara.
 */
export interface ComparacaoDaCoisa {
  /** A que ela usa; `null` = nada no lugar. */
  com: string | null
  linhas: { nome: string; valor: number; antes: number }[]
}

interface Numeros {
  /** O que ocupa o mesmo lugar: arma com arma, chapéu com chapéu. */
  lugar: string
  linhas: { nome: string; valor: number }[]
}

function numerosDe(regra: RegraDaVaga | undefined): Numeros | null {
  if (regra === undefined) return null
  const { ataque, golpe, pente, equipamento } = regra
  if (equipamento !== undefined) {
    const soma = (campo: 'ca' | 'escudo'): number => equipamento.bonus.reduce((s, b) => (b.campo === campo ? s + b.n : s), 0)
    return { lugar: `roupa-${equipamento.parte}`, linhas: [{ nome: 'CA', valor: soma('ca') }, { nome: 'Escudo', valor: soma('escudo') }] }
  }
  const bate = ataque ?? golpe
  if (bate === undefined) return null
  return { lugar: 'arma', linhas: [{ nome: 'Dano', valor: bate.dano }, { nome: 'Alvos', valor: bate.alvos ?? 1 }, { nome: 'Pente', valor: pente?.capacidade ?? 0 }] }
}

export interface EmUso {
  nome: string
  regra?: RegraDaVaga
}

/** `emUso`: as vagas equipadas dela, na ordem da mochila. `undefined` = a coisa não tem número para comparar. */
export function compararCom(regra: RegraDaVaga | undefined, emUso: readonly EmUso[]): ComparacaoDaCoisa | undefined {
  const novos = numerosDe(regra)
  if (novos === null) return undefined
  const dela = emUso.flatMap((vaga) => {
    const numeros = numerosDe(vaga.regra)
    return numeros !== null && numeros.lugar === novos.lugar ? [{ nome: vaga.nome, numeros }] : []
  })[0]
  const linhas = novos.linhas
    .map(({ nome, valor }) => ({ nome, valor, antes: dela?.numeros.linhas.find((l) => l.nome === nome)?.valor ?? 0 }))
    .filter(({ valor, antes }) => valor !== 0 || antes !== 0)
  return linhas.length === 0 ? undefined : { com: dela?.nome ?? null, linhas }
}
