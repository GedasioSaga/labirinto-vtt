// @vitest-environment node
/**
 * Migração das habilidades, rodada 2 (docs/design/migracao-habilidades/PLANO.md, M2), com fichas inventadas: a peça Liga à
 * mão da passiva montada (o Ativar em qualquer rodada pelo caminho da passiva de texto, as opções do Ativar, o selo até
 * desligar e o "a cada começo da vez" que soma no MESMO selo).
 * - (a) a leitura e a gravação: a versão 15, a ida e volta, a técnica que não é passiva, o Dispara sozinha junto, a frase;
 * - (b) o que a batalha lê da peça: o lembrete, o alvo, o selo até desligar, o custo e os usos, as opções e o "a cada vez".
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { tecnica } from '../../laboratorio/personas.testkit'
import { SISTEMA_DO_TESTE } from '../../treino/fichasDeTreino.testkit'
import { variantesDe } from '../escolhaEEvolucao'
import { alvoDaPassiva, custoDaPassiva, efeitoPorTurno, ehPassiva, ehPassivaMontada, gatilhoDaPassiva, seloDaOpcaoDaPassiva, seloDaPassiva, tempoDaPassiva } from '../passivas'
import { pecasDoCartao } from './leitura'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'
import { pecasParaGuardar, type PecaLigada } from './pecas'
import { fraseDaPeca } from './resumo'

const BASE = ficha('Inventada', { forca: 10 }, { hp: 500, sp: 100, escudo: 0 }, {})
const LIGADA: PecaLigada = {
  tipo: 'ligada',
  lembra: { quando: 'rodada', n: 3 },
  aCadaVez: { hp: 30, sp: 0, mods: [{ atributo: 'forca', valor: 10 }] },
  opcoes: [{ nome: 'Opção Eco', mods: [{ atributo: 'reacao', valor: 1 }] }],
}

const motivo = (mecanica: Record<string, unknown>): string => {
  const lida = lerMecanica({ versao: 15, uso: 'passiva', acao: 'livre', custos: [], alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], limite: {}, ...mecanica })
  return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
}

const cancao = (): ReturnType<typeof tecnica> =>
  tecnica('Canção Inventada', BASE, (g): MecanicaV1 => ({
    ...g,
    uso: 'passiva',
    acao: 'livre',
    custos: [{ recurso: 'sp', quanto: { fixo: 15 }, quando: 'aoUsar' }],
    limite: { usosPorBatalha: 1 },
    dano: undefined,
    alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
    teste: { tipo: 'naoErra' },
    efeitos: [{ tipo: 'selo', nome: 'Canção', duracao: 'ateTirar', natureza: 'debuff' }],
    pecas: [LIGADA],
  }))

describe('M2 (a): a peça Liga à mão, lida e gravada', () => {
  it('lê na versão 15 com ida e volta igual; recusa fora da passiva, junto do Dispara sozinha e o "a cada vez" vazio; a frase diz', () => {
    const gatilho = { tipo: 'gatilho', quando: 'comeco', n: 2, vezes: 'sempre', pergunta: false, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] }
    const pecas = pecasDoCartao(cancao())
    expect([
      motivo({ pecas: pecasParaGuardar([LIGADA]) }),
      pecas?.pecas,
      motivo({ uso: 'ativa', acao: 'simples', pecas: [LIGADA] }).includes('só vale na passiva'),
      motivo({ pecas: [LIGADA, gatilho] }).includes('não junta com o Dispara sozinha'),
      motivo({ pecas: [{ tipo: 'ligada', aCadaVez: { hp: 0 } }] }).includes('não faz nada'),
      precisaDaVersao15({ pecas: [LIGADA] }),
      pecas === null ? '' : fraseDaPeca(LIGADA, pecas),
    ]).toEqual(['pecas', [LIGADA], true, true, true, true, expect.stringContaining('Força +10 somando no mesmo selo, sem fim')])
  })
})

describe('M2 (b): o que a batalha lê da passiva que liga à mão', () => {
  it('o lembrete da rodada 3, o oponente, o selo até desligar, 15 SP e 1 uso, a opção com os mods dela e o +30 HP / Força +10 a cada vez', () => {
    const cartao = cancao()
    const [principal, eco] = variantesDe(cartao)
    expect([
      ehPassiva(cartao) && !ehPassivaMontada(cartao),
      gatilhoDaPassiva(cartao),
      alvoDaPassiva(cartao),
      seloDaPassiva(cartao, SISTEMA_DO_TESTE),
      custoDaPassiva(cartao, BASE, null),
      tempoDaPassiva(cartao),
      [principal?.principal, eco?.chave, eco?.rotulo],
      eco === undefined ? null : seloDaOpcaoDaPassiva(cartao, eco, SISTEMA_DO_TESTE),
      efeitoPorTurno(cartao, SISTEMA_DO_TESTE),
    ]).toEqual([
      true,
      { tipo: 'rodada', rodada: 3 },
      'oponente',
      { nome: 'Canção', turnos: null },
      { tipo: 'valor', recurso: 'sp', valor: 15, porTurno: false },
      { tipo: 'usos', vezes: 1 },
      [true, 'Opção Eco', 'Eco'],
      { nome: 'Canção', turnos: null, mods: [{ alvo: 'reacao', delta: 1 }] },
      { recursos: [{ recurso: 'hp', delta: 30 }], mods: [{ alvo: 'forca', delta: 10 }] },
    ])
  })
})
