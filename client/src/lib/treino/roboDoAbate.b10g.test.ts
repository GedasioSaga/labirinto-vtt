// @vitest-environment node
/**
 * B10g-2 do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (c) = B9b (j)): o abate do golpe de
 * "vários (até N)" pelo que chega no principal, não pela soma dos alvos.
 *
 * (j) A Rajada (vários até 2, 50 em cada) soma 100 nos dois inimigos, mas tira só 50 do Tanque (90 de vida); o Soco (95)
 *     derruba o Tanque. A Esperta abre no Tanque com o Soco; pela soma, ia com a Rajada e o Tanque ficava de pé.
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

const golpeDe = (nome: string, dano: number, mudar: (golpe: MecanicaV1) => MecanicaV1 = (golpe) => golpe) => (dono: Personagem): CartaoDaFicha =>
  tecnica(nome, dono, (golpe): MecanicaV1 => mudar({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

/** O inimigo com `hp` de `maximo`, e um golpe fraco. */
function inimigo(nome: string, hp: number, maximo: number): Personagem {
  const base = ficha(nome, { forca: 1, agilidade: 1 }, { hp: maximo, sp: 0, escudo: 0 }, {})
  return comTecnicas({ ...base, recursos: { ...base.recursos, hp } }, (dono) => [golpeDe('Cutucada', 1)(dono)])
}

describe('B10g-2 (c) = B9b (j): o abate de "vários (até N)"', () => {
  it('(j) a Esperta derruba o Tanque com o Soco, não com a Rajada que soma os dois alvos', () => {
    const kael = comTecnicas(ficha('Kael', { forca: 1, agilidade: 90 }, { hp: 900, sp: 300, escudo: 0 }, {}), (dono) => [
      golpeDe('Rajada', 50, (golpe) => ({ ...golpe, alvo: { ...golpe.alvo, quem: 'inimigos', forma: { tipo: 'varios', max: 2 } } }))(dono),
      golpeDe('Soco', 95)(dono),
    ])
    const luta = comecarLuta({
      sistema: SISTEMA_DO_TESTE,
      lutadores: lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: inimigo('Tanque', 90, 90), lado: 'b' }, { ficha: inimigo('Ferido', 120, 480), lado: 'b' }]),
      semente: SEMENTE,
      opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false },
    })
    const primeiro = (): string | undefined => luta.cena().registro.map((linha) => linha.texto).find((texto) => texto.includes('Rajada') || texto.includes('Soco'))
    for (let passo = 0; passo < PASSOS_MAX && primeiro() === undefined && luta.resumo() === null; passo++) {
      if (luta.passo() === null) break
    }
    expect([primeiro()?.includes('Soco'), primeiro()?.includes('Tanque')]).toEqual([true, true])
  })
})
