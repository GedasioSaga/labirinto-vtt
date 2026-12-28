// @vitest-environment node
/**
 * B26 (defeito achado na tela em 28/12): desligar "Passivas e lembretes" no balanceador não tirava a passiva que dispara
 * sozinha (o "Anula o dano" roda dentro do golpe, no motor, e não no robô), e ela saía como "nunca usada" mesmo anulando o
 * dano a luta inteira. Aqui, um lado com a passiva "Corpo de Fumaça" montada como o Salvar do editor monta, sem limite: com
 * a opção ligada o registro diz que ela anulou e a tela a conta; desligada, ela não vale e a tela diz a opção que a tirou.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { ANULA_DE_PARTIDA } from '../batalha/anulaODano'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { mecanicaDoModeloNovo } from '../batalha/mecanica/modelos'
import { cartaoComTextoGerado } from '../batalha/mecanica/textoGerado'
import { novoCartao, type Personagem } from '../personagem'
import { rodarBalanco } from './balanceador'
import type { BalancoDaSerie } from './balanceadorComum'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const PASSIVA = 'Corpo de Fumaça'
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

/** A passiva do editor: "Ao ser atingido (antes do dano)", "Anula o dano", de graça e sem limite. */
function comAPassiva(heroi: Personagem): Personagem {
  const anula = { tipo: 'anula' as const, ...ANULA_DE_PARTIDA, por: 'sempre' as const }
  const mecanica: MecanicaV1 = { ...mecanicaDoModeloNovo('folegoDeBatalha', SISTEMA_DO_TESTE), pecas: [{ tipo: 'gatilho', quando: 'aoSerAtingido', n: 2, vezes: 'sempre', pergunta: false, efeitos: [anula] }] }
  const base = novoCartao(PASSIVA)
  const montada = cartaoComAMecanica(base, mecanica, 'mestre', { personagem: heroi, sistema: SISTEMA_DO_TESTE })
  if (montada === null) throw new Error('o editor recusou a passiva')
  return { ...heroi, abas: { ...heroi.abas, habilidades: [cartaoComTextoGerado(base, montada, SISTEMA_DO_TESTE, 'tecnica')] } }
}

function balanco(passivas: boolean): BalancoDaSerie {
  const lutadores = lutadoresDe([
    { ficha: ficha('Pirata', { ...ATRIBUTOS, agilidade: 40 }, { hp: 500, sp: 50, escudo: 0 }, {}), lado: 'a' },
    { ficha: comAPassiva(ficha('Hector', ATRIBUTOS, { hp: 300, sp: 50, escudo: 0 }, {})), lado: 'b' },
  ])
  return rodarBalanco({ sistema: SISTEMA_DO_TESTE, lutadores, semente: 7, n: 3, opcoes: { ...OPCOES_DO_BALANCEADOR, passivas } })
}

/** Quantas linhas da luta típica dizem que a passiva zerou o golpe. */
const zerados = ({ tipica }: BalancoDaSerie): number => (tipica?.registro ?? []).filter((linha) => linha.includes(`Hector tomou 0 de dano (${PASSIVA})`)).length
const motivoDaPassiva = ({ cobertura }: BalancoDaSerie): string | undefined => cobertura.nuncaUsadas.flatMap((deFora) => deFora.tecnicas).find((tecnica) => tecnica.nome === PASSIVA)?.motivo

describe('B26: a passiva que dispara sozinha, no balanceador', () => {
  it('ligada, anula o dano na luta e conta como usada, não como "nunca usada"', () => {
    const ligada = balanco(true)
    expect(zerados(ligada)).toBeGreaterThan(0)
    expect(motivoDaPassiva(ligada)).toBeUndefined()
    expect(ligada.tecnicas.find((tecnica) => tecnica.nome === PASSIVA)?.vezes ?? 0).toBeGreaterThan(0)
  })

  it('desligada, nenhum golpe sai anulado e o motivo é a opção desligada', () => {
    const desligada = balanco(false)
    expect(zerados(desligada)).toBe(0)
    expect(desligada.vagas.find((vaga) => vaga.nome === 'Hector')?.danoSofrido ?? 0).toBeGreaterThan(0)
    expect(motivoDaPassiva(desligada)).toBe('Passivas e lembretes desligado')
  })
})
