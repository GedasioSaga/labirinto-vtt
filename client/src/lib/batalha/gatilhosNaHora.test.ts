// @vitest-environment node
/**
 * L5c DO LABORATÓRIO (GAT, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, teste (2) 1ª metade e o "O dono percebe"):
 * pela store do app sobre a mesa em memória do treino, com as personas. A Pele de Pedra do Kael (ao ser atingido, antes do
 * dano: liga a Pedra, e o mesmo golpe já sai com -50%), e o "Age fora da vez" com "só a técnica X" que sai na hora: a forma
 * liga e a invocação é chamada sozinha (R0, achado 7), sem ação guardada no menu. Os dois com o Desfazer.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import { numeroDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, comAPeleDePedra, comAs, kael, kaelDePedra, passivaComGatilho, PEDRA, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_dos_gatilhos_na_hora'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DANO_DO_ESCUDO = 40

function batalha(lutadores: readonly { ficha: Personagem; lado: 'a' | 'b' }[]): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe(lutadores))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function ficha(mesa: MesaEmMemoria, nome: string): Personagem {
  const achada = mesa.personagens().find((personagem) => personagem.nome === nome)
  if (achada === undefined) throw new Error(`sem a ficha de ${nome}`)
  return achada
}

/** O Bastião bate 40 com o Golpe de Escudo em `alvo`, que não reage. Devolve a linha do golpe. */
function bastiaoBate(loja: LojaDaBatalha, mesa: MesaEmMemoria, alvo: string): string {
  for (let i = 0; i < 6 && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== 'Bastião'; i += 1) {
    const { turnos } = cena(loja)
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
  }
  const { turnos } = cena(loja)
  const golpe = Object.values(ficha(mesa, 'Bastião').abas).flat().find((cartao) => cartao.nome === 'Golpe de Escudo')
  if (golpe === undefined) throw new Error('sem o Golpe de Escudo')
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: golpe.id, armaId: null, alvos: [{ tokenId: token(loja, alvo), dano: DANO_DO_ESCUDO }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada }, pedido)).toBe(true)
  const esperando = cena(loja).turnos.golpes?.find((candidato) => candidato.alvos.some((pego) => pego.tokenId === token(loja, alvo)))
  if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: token(loja, alvo) })).toBe(true)
  const linha = [...cena(loja).registro].reverse().find((candidata) => candidata.texto.includes('Golpe de Escudo') && candidata.desfeita === undefined)
  if (linha === undefined) throw new Error('sem a linha do golpe')
  return linha.id
}

const hp = (mesa: MesaEmMemoria, nome: string): number => numeroDaFicha(ficha(mesa, nome).recursos, 'hp')

describe('L5c: o que o gatilho liga e chama na hora', () => {
  it('(2) a Pele de Pedra: o Bastião bate 40, a Pedra liga antes do dano e o mesmo golpe sai com -50%; o Desfazer do golpe desliga a Pedra', () => {
    const { loja, mesa } = batalha([{ ficha: kaelDePedra.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    const linhaId = bastiaoBate(loja, mesa, 'Kael de Pedra')
    expect(ficha(mesa, 'Kael de Pedra').cartoesAtivos).toContain(PEDRA.id)
    expect(hp(mesa, 'Kael de Pedra')).toBe(500 - DANO_DO_ESCUDO / 2)
    expect(cena(loja).registro.find((linha) => linha.id === linhaId)?.texto).toContain('Pele de Pedra: Pedra ligou')
    expect(loja.getState().desfazer(CENA, linhaId, MESTRE)).toBe(true)
    expect(ficha(mesa, 'Kael de Pedra').cartoesAtivos).not.toContain(PEDRA.id)
    expect(hp(mesa, 'Kael de Pedra')).toBe(500)
  })

  it('L5d (h): a Pele de Pedra numa ficha SEM a forma Pedra: o golpe passa inteiro, nada liga, e a linha diz por quê', () => {
    const semAForma: Personagem = { ...kaelDePedra.ficha, abas: { ...kaelDePedra.ficha.abas, transformacoes: [] } }
    const { loja, mesa } = batalha([{ ficha: semAForma, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    const linhaId = bastiaoBate(loja, mesa, 'Kael de Pedra')
    expect(ficha(mesa, 'Kael de Pedra').cartoesAtivos).toEqual([])
    expect(hp(mesa, 'Kael de Pedra')).toBe(500 - DANO_DO_ESCUDO)
    expect(cena(loja).registro.find((linha) => linha.id === linhaId)?.texto).toContain('Pele de Pedra: sem a forma Pedra')
  })

  it('o "Age fora da vez" com "só a técnica" sai na hora: ao receber dano, a Pedra liga e a Armadura Viva é chamada sozinha, sem ação guardada; o Desfazer tira as duas', () => {
    const chamado = passivaComGatilho('Chamado da Pedra', kael.ficha, {
      quando: 'aoReceber',
      efeitos: [
        { tipo: 'foraDaVez', acao: { tecnica: 'Pedra' }, deGraca: true },
        { tipo: 'foraDaVez', acao: { tecnica: 'Armadura Viva' }, deGraca: true },
      ],
    })
    const comAPedra = comAPeleDePedra(kael.ficha)
    // Só a forma da Pele de Pedra (sem a passiva dela): quem liga aqui é o "Ao receber dano".
    const semAPele: Personagem = { ...comAs(kael.ficha, [chamado]), abas: { ...comAs(kael.ficha, [chamado]).abas, transformacoes: comAPedra.abas.transformacoes ?? [] } }
    const { loja, mesa } = batalha([{ ficha: semAPele, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    bastiaoBate(loja, mesa, 'Kael')
    const linha = cena(loja).registro.find((candidata) => candidata.texto.includes('Chamado da Pedra') && candidata.desfeita === undefined)
    expect(linha?.texto).toContain('liga Pedra · chama 1 Armadura com Armadura Viva')
    expect(ficha(mesa, 'Kael').cartoesAtivos).toContain(PEDRA.id)
    expect((cena(loja).turnos.invocacoes ?? []).map((pendente) => pendente.nome)).toEqual(['Armadura'])
    expect(cena(loja).turnos.contras ?? []).toEqual([])
    if (linha === undefined) throw new Error('sem a linha do Chamado da Pedra')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect(ficha(mesa, 'Kael').cartoesAtivos).not.toContain(PEDRA.id)
    expect(cena(loja).turnos.invocacoes ?? []).toEqual([])
  })

  it('L5e (a): a técnica comum sem alvo ("só o Grito de Guerra", em si) sai na hora pelo golpe fora da vez, sem ação guardada; o Desfazer dela devolve a ação', () => {
    const grito = tecnica('Grito de Guerra', kael.ficha, (buff) => ({ ...buff, custos: [], alvo: { quem: 'si', forma: { tipo: 'um' } } }), 'buff')
    const chamado = passivaComGatilho('Chamado da Fúria', kael.ficha, { quando: 'aoReceber', efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: 'Grito de Guerra' }, deGraca: true }] })
    const { loja, mesa } = batalha([{ ficha: comAs(kael.ficha, [chamado, grito]), lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    bastiaoBate(loja, mesa, 'Kael')
    const kaelId = token(loja, 'Kael')
    const doGrito = cena(loja).registro.find((linha) => linha.texto.includes('Grito de Guerra') && !linha.texto.includes('Chamado da Fúria') && linha.desfeita === undefined)
    expect(doGrito?.texto).toContain('Kael usa Grito de Guerra')
    expect((cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === kaelId && selo.nome === 'Fortalecido')).toBe(true)
    expect(cena(loja).turnos.contras ?? []).toEqual([])
    if (doGrito === undefined) throw new Error('sem a linha do Grito de Guerra')
    expect(loja.getState().desfazer(CENA, doGrito.id, MESTRE)).toBe(true)
    expect((cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === kaelId && selo.nome === 'Fortalecido')).toBe(false)
    expect((cena(loja).turnos.contras ?? []).map((contra) => contra.so)).toEqual([{ tecnica: 'Grito de Guerra' }])
  })
})
