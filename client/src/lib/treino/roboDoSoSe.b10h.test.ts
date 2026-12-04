// @vitest-environment node
/**
 * B10h do balanceador (docs/design/balanceador-completo/PLANO.md, "Segue na 20c" da B10g-2 = B9b (j), a 2ª metade): o "Só
 * se" (L4) de cada alvo no dano esperado da Esperta.
 *
 * O Choque (30, x3 só se o alvo estiver abaixo de 50%) dá 90 no Ferido (400 de 1000) e 30 no Inteiro (600 de 1000); o Soco
 * dá 50 nos dois. A Esperta abre no Ferido com o Choque e no Inteiro com o Soco; sem o "Só se" na conta, ia sempre com o Soco.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS_MAX = 60
const LIMIAR = 50

const golpeDe = (nome: string, dano: number, mudar: (golpe: MecanicaV1) => MecanicaV1 = (golpe) => golpe) => (dono: Personagem): CartaoDaFicha =>
  tecnica(nome, dono, (golpe): MecanicaV1 => mudar({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

/** O Choque: 30, x3 só se o alvo estiver abaixo de 50%. */
function choque(golpe: MecanicaV1): MecanicaV1 {
  const dano = golpe.dano
  if (dano === undefined) return golpe
  return { ...golpe, dano: { ...dano, multiplicadores: { ...dano.multiplicadores, extra: [{ nome: 'Choque', vezes: 3, soSe: [{ id: 's1', tipo: 'alvoVida', porcento: LIMIAR, lado: 'abaixo' }] }] } } }
}

/** O 1º golpe do Kael (Choque ou Soco) no inimigo com `hp` de 1000. */
function primeiroGolpeNo(hp: number): string | undefined {
  const kael = comTecnicas(ficha('Kael', { forca: 1, agilidade: 90 }, { hp: 900, sp: 300, escudo: 0 }, {}), (dono) => [golpeDe('Choque', 30, choque)(dono), golpeDe('Soco', 50)(dono)])
  const base = ficha('Alvo', { forca: 1, agilidade: 1 }, { hp: 1000, sp: 0, escudo: 0 }, {})
  const alvo = comTecnicas({ ...base, recursos: { ...base.recursos, hp } }, (dono) => [golpeDe('Cutucada', 1)(dono)])
  const luta = comecarLuta({
    sistema: SISTEMA_DO_TESTE,
    lutadores: lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: alvo, lado: 'b' }]),
    semente: SEMENTE,
    opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false },
  })
  const primeiro = (): string | undefined => luta.cena().registro.map((linha) => linha.texto).find((texto) => texto.includes('Choque') || texto.includes('Soco'))
  for (let passo = 0; passo < PASSOS_MAX && primeiro() === undefined && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  const texto = primeiro()
  return texto === undefined ? undefined : texto.includes('Choque') ? 'Choque' : 'Soco'
}

describe('B10h (j), a 2ª metade: o "Só se" de cada alvo no dano esperado', () => {
  it('a Esperta usa o Choque (x3 abaixo de 50%) no alvo ferido e o Soco no inteiro', () => {
    expect([primeiroGolpeNo(400), primeiroGolpeNo(600)]).toEqual(['Choque', 'Soco'])
  })
})
