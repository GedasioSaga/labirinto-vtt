/**
 * Transformações, rodada 2, Conserto 1 (docs/design/transformacoes/PLANO.md, "Rodada 2: bugs consertados", motor-5): a forma
 * que mexe na Vida ou no SP. O editor oferece Vida, SP e Escudo na linha "atributo" da forma, com Soma ou Multiplica, mas o
 * máximo não mudava: a chave gravada era 'vida' (o recurso é 'hp') e o `maximoComposto` não lia o `vezes` do multiplica.
 */
import { describe, expect, it } from 'vitest'
import { maximoComposto } from '../ajusteDaFicha'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { ABA_DAS_TRANSFORMACOES } from '../livros/catalogo'
import { novoCartao, numeroDaFicha, type Personagem } from '../personagem'
import type { ModDaForma } from './mecanica/pecas'
import { ficha } from './fichasDaFatiaB.testkit'
import { cartaoComTextoGerado } from './mecanica/textoGerado'
import { ativarForma } from './transformacao'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

/** O Kael (HP 400, SP 100) liga a forma salva pelo editor (o texto gerado grava os modificadores) com os `mods`. */
function ligada(mods: ModDaForma[]): { hpMax: number; hp: number; spMax: number; sp: number } {
  const base = ficha('Kael', ATRIBUTOS, { hp: 400, sp: 100, escudo: 0 }, {})
  const forma = cartaoComTextoGerado(novoCartao('Gigante'), formaMontada('Gigante', base, { mods }), SISTEMA_DO_LABORATORIO, 'tecnica')
  const dono: Personagem = { ...base, abas: { ...base.abas, [ABA_DAS_TRANSFORMACOES]: [forma] } }
  const feito = ativarForma(dono, SISTEMA_DO_LABORATORIO, forma.id, 'mestre', 0)
  if (feito === null) throw new Error('a forma não ligou')
  const { personagem } = feito
  return { hpMax: maximoComposto(personagem, 'hp').total, hp: numeroDaFicha(personagem.recursos, 'hp'), spMax: maximoComposto(personagem, 'sp').total, sp: numeroDaFicha(personagem.recursos, 'sp') }
}

describe('Rodada 2 (motor-5): a forma que mexe na Vida e no SP', () => {
  it('Vida Multiplica 150% e SP Soma +50: HP 400 -> 600 (o atual ganha a diferença), SP 100 -> 150', () => {
    expect(ligada([{ atributo: 'vida', valor: 150, modo: 'multiplica' }, { atributo: 'sp', valor: 50 }])).toEqual({ hpMax: 600, hp: 600, spMax: 150, sp: 150 })
  })

  it('Vida Soma +100 e SP Multiplica 200%: HP 400 -> 500, SP 100 -> 200', () => {
    expect(ligada([{ atributo: 'vida', valor: 100 }, { atributo: 'sp', valor: 200, modo: 'multiplica' }])).toEqual({ hpMax: 500, hp: 500, spMax: 200, sp: 200 })
  })
})
