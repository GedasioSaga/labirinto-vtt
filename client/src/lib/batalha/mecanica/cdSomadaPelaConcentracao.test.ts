// @vitest-environment node
/**
 * G3 do kit magnético (docs/design/kit-magnetico/PLANO.md §10): a Concentração SOMA na CD base ("1 = base +1, 2 = base +3,
 * 3 = acerta"). Sem código novo: cada nível da tabela "Pela Concentração" já aceita uma fórmula, então a carta guarda a
 * fórmula da CD base em "Sem carga", a mesma fórmula com "+ 1" na Carga 1, com "+ 3" na Carga 2 e "pega sem teste" na
 * Carga 3. A prova passa pelo Salvar do editor e pela leitura do motor, com a Proficiência lida dos Valores da ficha. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../../components/batalha/editor/gravarNoCartao'
import { cdDaFruta, fichaComOKitMagnetico } from '../../../components/batalha/editor/kitMagnetico'
import { novoCartao } from '../../personagem'
import { SISTEMA_DO_TESTE } from '../../treino/fichasDeTreino.testkit'
import { cdDaDisputa } from '../disputa'
import { ficha } from '../fichasDaFatiaB.testkit'
import { lerMecanica, type MecanicaV1 } from './modelo'
import { mecanicaDoModelo } from './modelos'
import { cdDoTeste } from './teste'

/** Todos com 10: o mod de Espírito é 0, e a CD base = 10 + Proficiência em Fruta (1) + 0 = 11. */
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

describe('G3: a Concentração soma na CD base', () => {
  it('a tabela com a fórmula base, base + 1, base + 3 e "pega sem teste" sai do Salvar e dá 11, 12, 14 e acerta', () => {
    const kit = fichaComOKitMagnetico(ficha('Vagn', ATRIBUTOS, { hp: 500, sp: 500, escudo: 0 }, {}), SISTEMA_DO_TESTE)
    if (typeof kit === 'string') throw new Error(kit)
    const base = cdDaFruta(SISTEMA_DO_TESTE)
    const golpe = mecanicaDoModelo('golpe', SISTEMA_DO_TESTE)
    const mecanica: MecanicaV1 = {
      ...golpe,
      versao: 6,
      dano: { base: { formula: '20' }, multiplicadores: { concentracao: true, surpresa: true } },
      teste: { tipo: 'resistencia', alvo: { atributo: 'espirito' }, cd: { porCarga: [{ formula: base }, { formula: `${base} + 1` }, { formula: `${base} + 3` }, 'automatico'] }, sePassar: 'nada' },
    }
    const salvo = cartaoComAMecanica(novoCartao('Golpe do Campo'), mecanica, 'mestre', { personagem: kit.personagem, sistema: SISTEMA_DO_TESTE })
    const lida = salvo === null ? null : lerMecanica(salvo.mecanica)
    if (lida === null || lida.tipo !== 'pecas' || lida.mecanica.teste.tipo !== 'resistencia') throw new Error(`o Salvar recusou a tabela da CD: ${JSON.stringify(lida)}`)
    const cd = cdDoTeste(lida.mecanica.teste.cd)
    expect([0, 1, 2, 3].map((carga) => cdDaDisputa(cd, { personagem: kit.personagem }, SISTEMA_DO_TESTE, carga))).toEqual([11, 12, 14, 'acerta'])
  })
})
