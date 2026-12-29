/**
 * A MECÂNICA 18 (28/12/2026): a peça "De pé" e os modelos que só abrem na queda ou por derrubados, como Overload ou não. A leitura é
 * estrita; a técnica sem a peça grava na versão de antes; o requisito novo vem com o modelo sem repetir o que já havia.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../../components/batalha/editor/gravarNoCartao'
import { comOsRequisitosDoModelo, semAHoraDoModeloAnterior } from '../../../components/batalha/editor/requisitosDoCartao'
import { novoCartao, type CartaoDaFicha } from '../../personagem'
import { SISTEMA_DO_TESTE, ze } from '../../treino/fichasDeTreino.testkit'
import { lerRequisitos } from '../requisitos/ler'
import { lerMecanica } from './modelo'
import { guardarMecanica, mecanicaDoModelo, problemaDaMecanica, trocarUso } from './modelos'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA } from './modelosDaQueda'
import { PECA_DE_PARTIDA } from './pecas'

const SO_COM_O_NECESSARIO = { tipo: 'dePe', turnos: 1, vida: 0, entrada: { jeito: 'todas' }, cadaTurno: { jeito: 'uma' }, aoAcabar: 0, curado: false, cansa: true }
const COMPLETA = {
  ...SO_COM_O_NECESSARIO,
  turnos: 5,
  vida: 20,
  entrada: { jeito: 'uma', dado: { lados: 6, passa: 4 }, perde: { atributo: 'forca', n: 5 } },
  cadaTurno: { jeito: 'uma', sp: 15, dado: { lados: 20, passa: 12, soma: 'espirito', sobe: 2 }, perde: { atributo: 'agilidade', n: 3 }, derrubar: true },
  aoAcabar: 40,
  curado: true,
  cansa: false,
}
const comAPeca = (peca: object, versao = 18): object => ({ ...mecanicaDoModeloDaQueda('segurarAQueda', SISTEMA_DO_TESTE), versao, pecas: [peca] })

describe('a mecânica 18', () => {
  it('a peça volta igual, com tudo e só com o necessário; sem ela, a técnica (com ou sem Transformação) grava a versão de antes', () => {
    for (const peca of [SO_COM_O_NECESSARIO, COMPLETA]) {
      const lida = lerMecanica(comAPeca(peca))
      if (lida.tipo !== 'pecas') throw new Error(JSON.stringify(lida))
      expect([lida.mecanica.pecas, guardarMecanica(lida.mecanica).versao]).toEqual([[peca], 18])
    }
    const overload = mecanicaDoModelo('overload', SISTEMA_DO_TESTE)
    const semAPeca = [overload, { ...overload, pecas: [PECA_DE_PARTIDA.transformacao] }].map((mecanica) => Number(guardarMecanica(mecanica).versao))
    expect(Math.max(...semAPeca)).toBeLessThan(18)
  })

  it('a peça torta, repetida ou numa versão velha é mecânica inválida', () => {
    const dado = (troca: object): object => ({ ...COMPLETA, entrada: { jeito: 'todas', dado: { lados: 6, passa: 4, ...troca } } })
    const tortas: Record<string, object> = {
      'versão 17 com a peça da 18': comAPeca(COMPLETA, 17),
      'duas na mesma técnica': { ...comAPeca(COMPLETA), pecas: [COMPLETA, COMPLETA] },
      'zero turnos': comAPeca({ ...COMPLETA, turnos: 0 }),
      'dado que não existe': comAPeca(dado({ lados: 7 })),
      'número que o dado nunca tira': comAPeca(dado({ passa: 7 })),
      'SP na entrada (o lugar dele é o Custo)': comAPeca({ ...COMPLETA, entrada: { jeito: 'todas', sp: 5 } }),
      'jeito que não existe': comAPeca({ ...COMPLETA, cadaTurno: { jeito: 'duas' } }),
      'chave estranha': comAPeca({ ...COMPLETA, estranha: 1 }),
    }
    expect(Object.entries(tortas).filter(([, valor]) => lerMecanica(valor).tipo !== 'invalida').map(([nome]) => nome)).toEqual([])
  })

  it('sem Overload, a Passiva é recusada com o porquê, e as outras Ações passam', () => {
    const segunda = mecanicaDoModeloDaQueda('segundaChance', SISTEMA_DO_TESTE)
    expect([segunda.limite, problemaDaMecanica(trocarUso(segunda, 'passiva'))]).toEqual([{ usosPorBatalha: 1 }, expect.stringContaining('a batalha pergunta se a pessoa ativa')])
    expect((['ativa', 'reacao', 'ativaOuReacao', 'manter'] as const).map((uso) => problemaDaMecanica(trocarUso(segunda, uso)))).toEqual([null, null, null, null])
  })

  it('os modelos valem no editor e trazem o "Só abre quando" uma vez só, sem apagar o requisito que já havia', () => {
    const dono = ze(40)
    for (const { id, requisitos } of MODELOS_DA_QUEDA) {
      const mecanica = mecanicaDoModeloDaQueda(id, SISTEMA_DO_TESTE)
      expect(problemaDaMecanica(mecanica), id).toBeNull()
      const cartao = cartaoComAMecanica({ ...novoCartao('Teste'), requisitos: { v: 1, usar: { todos: [{ id: 'r1', tipo: 'vida', porcento: 50, lado: 'abaixo' }] } } }, mecanica, 'mestre', { personagem: dono, sistema: SISTEMA_DO_TESTE })
      if (cartao === null) throw new Error(`o editor recusou ${id}`)
      const uma = comOsRequisitosDoModelo(cartao, requisitos)
      const duas = comOsRequisitosDoModelo(uma, requisitos)
      const texto = JSON.stringify(uma.requisitos)
      expect([texto.includes('"r1"'), texto.includes(`"${requisitos[0]?.tipo}"`), JSON.stringify(duas.requisitos) === texto], id).toEqual([true, true, true])
      expect(lerRequisitos(uma.requisitos).bloco?.usar?.todos.map((peca) => 'tipo' in peca && peca.tipo), id).toEqual(['vida', requisitos[0]?.tipo])
    }
  })

  it('trocar de modelo troca o "Só abre quando", em vez de pedir os dois; o que a pessoa mudou à mão e os outros requisitos ficam', () => {
    const doModelo = (id: string) => MODELOS_DA_QUEDA.find((modelo) => modelo.id === id)?.requisitos ?? []
    const pede = (cartao: CartaoDaFicha) => lerRequisitos(cartao.requisitos).bloco?.usar?.todos.map((peca) => ('tipo' in peca ? peca.tipo : ''))
    const vida = { ...novoCartao('Teste'), requisitos: { v: 1, usar: { todos: [{ id: 'r1', tipo: 'vida', porcento: 50, lado: 'abaixo' }] } } }
    const porDerrubados = comOsRequisitosDoModelo(vida, doModelo('golpePorDerrubados'))
    const naQueda = comOsRequisitosDoModelo(porDerrubados, doModelo('segundaChance'))
    expect([pede(porDerrubados), pede(naQueda), pede(semAHoraDoModeloAnterior(naQueda))]).toEqual([['vida', 'derrubou'], ['vida', 'caiu'], ['vida']])
    const aMao = { ...vida, requisitos: { v: 1, usar: { todos: [{ id: 'r2', tipo: 'derrubou', n: 5 }] } } }
    expect([semAHoraDoModeloAnterior(aMao) === aMao, comOsRequisitosDoModelo(aMao, doModelo('golpePorDerrubados')) === aMao]).toEqual([true, true])
  })
})
