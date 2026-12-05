// @vitest-environment node
/**
 * L4 do laboratório de mecânicas, nº 9b (FOR 1 e 2, docs/design/laboratorio-de-mecanicas/PLANO.md §6, "Ficou da
 * L4-FOR"): as variáveis da batalha fora do dano das peças. (1) A cura da store lê o acumulador de quem usa pelo nome e a
 * "Vida que falta do alvo", fechando a conta alvo a alvo (antes: recusada, "o mestre precisa conferir a fórmula da
 * cura"). (2) A CD e o custo leem o acumulador pelo nome (antes: nível 0), pela store, o caminho que o robô do
 * balanceador usa (achado 7 do auditor do bloco 5: antes o teste chamava `cdDaExpressao` direto). 2 testes.
 */
import { describe, expect, it } from 'vitest'
import { combateVazio, type PedidoDeAcao } from './combate'
import type { MecanicaV1 } from './mecanica/modelo'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from './requisitos/modelo'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, brakka, cleriga, comAs, lyra, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }

/** A Fé da Clériga: o acumulador que a fórmula lê pelo nome (o nível vem do combate). */
const FE: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: 'acu_fe', nome: 'Fé', maximo: 5, sobe: [{ quando: 'acerta', quanto: 1 }], desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' } }

const comVida = (ficha: Personagem, hp: number): Personagem => ({ ...ficha, recursos: { ...ficha.recursos, hp } })
const comAFe = (cartao: CartaoDaFicha): CartaoDaFicha => ({ ...cartao, acumulador: { ...FE } })

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

/** O nível de um acumulador no combate de quem usa, como a batalha o guarda. */
function comNivel(loja: LojaDaBatalha, personagemId: string, id: string, nivel: number): void {
  const atual = cena(loja)
  const combate = atual.turnos.combate ?? {}
  const dele = { ...(combate[personagemId] ?? combateVazio()), acumuladores: { [id]: nivel } }
  loja.setState({ cenas: { ...loja.getState().cenas, [CENA]: { ...atual, turnos: { ...atual.turnos, combate: { ...combate, [personagemId]: dele } } } } })
}

describe('L4 (FOR, nº 9b): o acumulador pelo nome e o "do alvo" na cura, na CD e no custo', () => {
  it('(1) a Prece cura "Vida que falta do alvo / 2 + Fé × 10" alvo a alvo, com a Fé de quem usa', () => {
    const prece = comAFe(
      tecnica('Prece', cleriga.ficha, (golpe): MecanicaV1 => ({
        ...golpe,
        custos: [],
        alvo: { quem: 'todos', forma: { tipo: 'varios', max: 3 } },
        teste: { tipo: 'naoErra' },
        dano: undefined,
        efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: 'Vida que falta do alvo / 2 + Fé × 10' }, emQuem: 'alvo' }],
      })),
    )
    const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([
      { ficha: comAs(cleriga.ficha, [prece]), lado: 'a' },
      { ficha: comVida(bastiao.ficha, 300), lado: 'a' },
      { ficha: comVida(lyra.ficha, 250), lado: 'a' },
      { ficha: brakka.ficha, lado: 'b' },
    ]))
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const pessoa = (nome: string): Personagem | undefined => mesa.personagens().find((personagem) => personagem.nome === nome)
    const tokenDe = (nome: string): string => cena(loja).turnos.cartas.find((carta) => carta.nome === nome)?.tokenId ?? ''
    for (let i = 0; i < 4 && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== 'Clériga'; i += 1) {
      const { turnos } = cena(loja)
      expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    }
    comNivel(loja, pessoa('Clériga')?.id ?? '', 'acu_fe', 2)
    const cartaoId = [...Object.values(pessoa('Clériga')?.abas ?? {}).flat()].reverse().find((cartao) => cartao.nome === 'Prece')?.id ?? ''
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: [tokenDe('Bastião'), tokenDe('Lyra')].map((tokenId) => ({ tokenId, dano: 0 })), surpresa: false, perfurante: false, custo: null, acao: null }
    const vez = { cartaId: cena(loja).turnos.vez ?? '', rodada: cena(loja).turnos.rodada }
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
    // O Bastião (300 de 700) cura 400 / 2 + 2 × 10 = 220; a Lyra (250 de 450) cura 200 / 2 + 20 = 120.
    expect({ bastiao: pessoa('Bastião')?.recursos.hp, lyra: pessoa('Lyra')?.recursos.hp }).toEqual({ bastiao: 520, lyra: 370 })
  })

  it('(2) pela store (o caminho do robô): a CD "10 + Fé" e o custo "5 + Fé × 5" da Bênção leem a Fé de agora (3): CD 13 e 20 SP', () => {
    // O editor confere a CD com a ficha de quem usa: ela já tem de ter a Fé (numa técnica qualquer) para a CD fechar.
    const comAFeNaFicha = comAs(cleriga.ficha, [comAFe(tecnica('Oração', cleriga.ficha, (golpe): MecanicaV1 => ({ ...golpe, custos: [] })))])
    const benção = comAFe(
      tecnica('Bênção', comAFeNaFicha, (golpe): MecanicaV1 => ({
        ...golpe,
        custos: [{ quando: 'aoUsar', recurso: 'sp', quanto: { formula: '5 + Fé × 5' } }],
        teste: { tipo: 'resistencia', alvo: { atributo: 'resistencia' }, cd: { formula: '10 + Fé' }, sePassar: 'nada' },
      })),
    )
    const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([
      { ficha: comAs(cleriga.ficha, [benção]), lado: 'a' },
      { ficha: brakka.ficha, lado: 'b' },
    ]))
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const pessoa = (nome: string): Personagem | undefined => mesa.personagens().find((personagem) => personagem.nome === nome)
    const tokenDe = (nome: string): string => cena(loja).turnos.cartas.find((carta) => carta.nome === nome)?.tokenId ?? ''
    for (let i = 0; i < 4 && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== 'Clériga'; i += 1) {
      const { turnos } = cena(loja)
      expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    }
    comNivel(loja, pessoa('Clériga')?.id ?? '', 'acu_fe', 3)
    const spAntes = pessoa('Clériga')?.recursos.sp ?? 0
    const cartaoId = [...Object.values(pessoa('Clériga')?.abas ?? {}).flat()].reverse().find((cartao) => cartao.nome === 'Bênção')?.id ?? ''
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: tokenDe('Brakka'), dano: 0 }], surpresa: false, perfurante: false, custo: null, acao: null }
    const vez = { cartaId: cena(loja).turnos.vez ?? '', rodada: cena(loja).turnos.rodada }
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
    const registro = cena(loja).registro.map((linha) => linha.texto)
    expect([spAntes - (pessoa('Clériga')?.recursos.sp ?? 0), registro.some((texto) => texto.includes('contra CD 13'))], registro.join('\n')).toEqual([20, true])
  })

  it('(3) "Ficou da 9b-FOR" (a): a CD "9 + Vida que falta do alvo / 100" fecha alvo a alvo pela ficha de quem testa: o Brakka (200 de 600) testa contra CD 13', () => {
    const juizo = tecnica('Juízo', cleriga.ficha, (golpe): MecanicaV1 => ({
      ...golpe,
      custos: [],
      teste: { tipo: 'resistencia', alvo: { atributo: 'resistencia' }, cd: { formula: '9 + Vida que falta do alvo / 100' }, sePassar: 'nada' },
    }))
    const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([
      { ficha: comAs(cleriga.ficha, [juizo]), lado: 'a' },
      { ficha: comVida(brakka.ficha, 200), lado: 'b' },
    ]))
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const pessoa = (nome: string): Personagem | undefined => mesa.personagens().find((personagem) => personagem.nome === nome)
    const tokenDe = (nome: string): string => cena(loja).turnos.cartas.find((carta) => carta.nome === nome)?.tokenId ?? ''
    for (let i = 0; i < 4 && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== 'Clériga'; i += 1) {
      const { turnos } = cena(loja)
      expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    }
    const cartaoId = [...Object.values(pessoa('Clériga')?.abas ?? {}).flat()].reverse().find((cartao) => cartao.nome === 'Juízo')?.id ?? ''
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: tokenDe('Brakka'), dano: 0 }], surpresa: false, perfurante: false, custo: null, acao: null }
    const vez = { cartaId: cena(loja).turnos.vez ?? '', rodada: cena(loja).turnos.rodada }
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
    const registro = cena(loja).registro.map((linha) => linha.texto)
    expect(registro.some((texto) => texto.includes('contra CD 13')), registro.join('\n')).toBe(true)
  })
})
