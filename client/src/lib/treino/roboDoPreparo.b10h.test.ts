// @vitest-environment node
/**
 * B10h do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (e) = "Ficou da B10e" (g), a 1ª metade):
 * a técnica de apoio "em si" que gasta SP prepara o golpe barrado pelo acumulador que sobe ao gastar SP.
 *
 * O Golpe Final (100) pede a Fúria no nível 1 (sobe 1 a cada 30 SP gastos). Nenhum golpe custa SP; a Meditação (cura 10 em
 * si, ação livre) custa 30. Com 90% da vida, a cura nunca saía; agora a Esperta a usa para subir a Fúria e solta o Golpe
 * Final. A Simples segue igual (nunca libera o Golpe Final).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha, type SubidaDoAcumulador } from '../batalha/requisitos/modelo'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, lutaContada, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo } from './opcoesDoRobo'

const SEMENTE = 9

function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

const golpeDe = (nome: string, dano: number) => (dono: Personagem): CartaoDaFicha => tecnica(nome, dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

function cartaoDoAcumulador(nome: string, chave: string, sobe: SubidaDoAcumulador[]): CartaoDaFicha {
  const acumulador: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: `acu_${chave}`, nome, maximo: 3, sobe, desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' } }
  return { ...novoCartao(nome), acumulador: { ...acumulador } }
}

/** O Furioso com 450 de 500 (a cura do menu só sai com algo a curar; o robô só cura abaixo de 60%). */
function furiosoFerido(): Personagem {
  const base = ficha('Furioso', { forca: 1, agilidade: 90 }, { hp: 500, sp: 300, escudo: 0 }, {})
  return { ...base, recursos: { ...base.recursos, hp: 450 } }
}

const furioso = (): Personagem =>
  comTecnicas(furiosoFerido(), (dono) => [
    { ...golpeDe('Golpe Final', 100)(dono), requisitos: { v: 1, usar: { todos: [{ id: 'req_b10h', tipo: 'contador', acumulador: { id: 'acu_furia', nome: 'Fúria' }, nivel: 1, gasta: true }] } } },
    golpeDe('Toque', 10)(dono),
    tecnica(
      'Meditação',
      dono,
      (cura): MecanicaV1 => ({ ...cura, acao: 'livre', custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 10 }, emQuem: 'alvo' }] }),
      'cura',
    ),
    cartaoDoAcumulador('Fúria', 'furia', [{ quando: 'gastaSp', cada: 30, quanto: 1 }]),
  ])

const boneco = (): Personagem => comTecnicas(ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 2000, sp: 0, escudo: 0 }, {}), (dono) => [golpeDe('Cutucada', 1)(dono)])

function usosPorNome(quem: Personagem, estrategia: EstrategiaDoRobo, nomes: readonly string[]): number[] {
  const pedido: PedidoDeLuta = { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: quem, lado: 'a' }, { ficha: boneco(), lado: 'b' }]), semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia } }
  const luta = comecarLuta(pedido)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === quem.nome)
  const vaga = luta.mesa().vagas().find((uma) => uma.personagemId === copia?.id)
  if (vaga === undefined) throw new Error(`sem vaga para ${quem.nome}`)
  const usos = lutaContada(pedido).contadores.find((contador) => contador.vaga === vaga.id)?.usos ?? {}
  return nomes.map((nome) => usos[quem.abas.habilidades?.find((cartao) => cartao.nome === nome)?.id ?? '?'] ?? 0)
}

describe('B10h (e): o apoio "em si" que gasta SP prepara', () => {
  it('a Esperta usa a Meditação (30 de SP) para subir a Fúria e solta o Golpe Final; a Simples não', () => {
    const quem = furioso()
    const sairam = (estrategia: EstrategiaDoRobo): boolean[] => usosPorNome(quem, estrategia, ['Meditação', 'Golpe Final']).map((usos) => usos > 0)
    expect([sairam('esperta'), sairam('simples')]).toEqual([
      [true, true],
      [false, false],
    ])
  })
})
