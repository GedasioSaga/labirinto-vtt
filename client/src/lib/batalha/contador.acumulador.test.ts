// @vitest-environment node
/**
 * Fila 0.6.27, etapa C3 (D2 das técnicas de 07/12/2026): o leitor do contador de texto de antes ("Nível 1: +10 de dano"
 * por linha, e o nome "Polaridade" quando o texto fala dela) lia essa tabela em QUALQUER carta sem acumulador. Na ficha
 * que já tem acumulador (o bloco novo), a carta com a tabela no texto virava um contador fantasma que tomava o
 * "Carregar" do menu no lugar do acumulador. Agora a ficha com acumulador não tem contador de texto.
 * Ficha e cartas inventadas.
 */
import { describe, expect, it } from 'vitest'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from './requisitos/modelo'
import { contadorDoPersonagem } from './contador'
import { contadorNoMenu } from './contadorNoMenu'
import { ficha } from './fichasDaFatiaB.testkit'
import { turnosVazios } from './turnos'
import { comAs, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'

const TOKEN = 'tok_inventado'

/** O acumulador que sobe ao gastar a reação (o "Carregar" do menu). */
function cartaoDaCarga(): CartaoDaFicha {
  const acumulador: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: 'acu_teste', nome: 'Carga Inventada', maximo: 3, sobe: [{ quando: 'gastaReacao', quanto: 1 }], desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' } }
  // O cartão guarda o bloco cru (`Readonly<Record<string, unknown>>`): a cópia rasa o guarda como objeto simples.
  return { ...novoCartao('Fundamentos Inventados'), acumulador: { ...acumulador } }
}

/** A técnica com a tabela de antes no texto, sem acumulador. */
const PUNHO: CartaoDaFicha = { ...novoCartao('Punho Inventado'), campos: { efeito: 'A polaridade do golpe. Nível 1: +10 de dano\nNível 2: +20 de dano\nNível 3: +30 de dano' } }

const base = (): Personagem => ficha('Lutador Inventado', { forca: 30 }, { hp: 300, sp: 100, escudo: 0 }, {})

describe('o contador de texto de antes não nasce na ficha que tem acumulador (D2)', () => {
  it('com o acumulador na ficha, a tabela "Nível N" no texto não vira contador e o Carregar é do acumulador', () => {
    const lutador = comAs(base(), [cartaoDaCarga(), PUNHO])
    expect(contadorDoPersonagem(lutador, SISTEMA_DO_LABORATORIO)).toBeNull()
    expect(contadorNoMenu(TOKEN, lutador, SISTEMA_DO_LABORATORIO, turnosVazios())?.ganhar.rotulo).toBe('Carregar Carga Inventada (0 de 3)')
  })

  it('sem acumulador na ficha, a tabela no texto segue sendo o contador de antes', () => {
    const lutador = comAs(base(), [PUNHO])
    expect(contadorDoPersonagem(lutador, SISTEMA_DO_LABORATORIO)?.leitura).toEqual({ nome: 'Polaridade', danoPorNivel: [10, 20, 30] })
  })
})
