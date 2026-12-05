// @vitest-environment node
/**
 * LINHA 6 DA FILA DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §5 e §6 LC), a (g) da LC-3c FORA DA
 * BATALHA (bloco 19): sem batalha aberta, o host manda à Bia as criadas que as fichas DELA nomeiam (`condicoes.criadas`),
 * na entrada, quando a lista do mestre muda e quando a ficha dela muda; a mochila dela lê e diz o que a Névoa faz.
 * A fronteira: a criada que só a ficha de outro jogador ou a do NPC (mesmo o NPC que anda com ela) nomeia não chega, nem
 * o "Confira" nem a origem.
 */
import { describe, expect, it } from 'vitest'
import { lerCondicoesRecebidas, receberCondicoesDoMestre, receberCriadasDasFichas } from '../lib/condicoes/recebidasDoMestre'
import { nomesNaFicha } from '../lib/condicoes/usos'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { pecasDoItemGuardadas } from '../lib/itens/editorDoItem'
import type { RegraDaVaga } from '../lib/itens/modelo'
import { brakka, cleriga, rosa, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../lib/mapFactory'
import type { Personagem } from '../lib/personagem'
import { regrasDaVaga } from '../player/acoesDaMochila'
import type { CarriedItem, CondicaoPropria, MapData, Token } from '../types/map'
import { createHostSession, type HostWorld, type Outbound } from './hostSession'
import { parseCondicoesCriadasMessage } from './protocol'

const CODIGO = 'BALA19'
const ROSA = 'p_rosa'
const BRAKKA = 'p_brakka'
const CLERIGA = 'p_cleriga'

function criada(crua: unknown): CondicaoPropria {
  const lida = lerCondicaoPropria(crua)
  if (lida === null) throw new Error('a criada não leu')
  return lida
}

/** A Névoa do mestre tira vida por vez; o "Confira" e a origem são só dele. */
const NEVOA = criada({ id: 'cond_nevoa', nome: 'Névoa', cor: '#9aa5b1', simbolo: 'olho', regra: 'vida', n: 5, confira: 'anotação do mestre', origem: { jogador: 'Dora', personagemId: 'p_dora' } })
/** A que o frasco da mochila da Rosa nomeia ("Ao usar"). */
const BRASA = criada({ id: 'cond_brasa', nome: 'Brasa Lenta', cor: '#c0392b', simbolo: 'gota', regra: 'vida', n: 2 })
/** A que só a ficha do Brakka (outro jogador) nomeia. */
const MARCA = criada({ id: 'cond_marca', nome: 'Marca do Caio', cor: '#336699', simbolo: 'xis', regra: 'vida', n: 3 })
/** A que só a ficha da Clériga (NPC do mestre, atribuída à Bia) nomeia. */
const SEGREDO = criada({ id: 'cond_segredo', nome: 'Pacto Oculto', cor: '#552244', simbolo: 'xis', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', itens: { naoTecnica: true } }] })
/** A que ninguém nomeia. */
const SOBRA = criada({ id: 'cond_sobra', nome: 'Sobra Guardada', cor: '#224455', simbolo: 'gota' })

const BALA_ID = 'item_nevoa'
/** A Bala Nebulosa gravada antes das condições personalizáveis, com 7 por vez na peça; o nome pelo percurso do "Renomear". */
const BALA: RegraDaVaga = (() => {
  const deAntes: CarriedItem = { id: 'vaga_antes', nome: 'Bala Nebulosa', regra: { bala: { modo: 'soma', valor: 5 }, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: 'Envenenado', duracao: 2, n: 7 }], 'acerto') } }
  const regra = nomesNaFicha({ ...rosa.ficha, mochila: [deAntes] }, (achado) => (achado.nome === 'Envenenado' ? NEVOA.nome : null)).mochila?.[0]?.regra
  if (regra === undefined) throw new Error('a bala perdeu a regra')
  return regra
})()
/** As 6 balas no pente: a vaga da munição já saiu da mochila (a regra mora só no pente). */
const PISTOLA: CarriedItem = {
  id: 'vaga_pistola',
  nome: 'Pistola',
  tipo: 'fogo',
  equipado: true,
  pente: { balaId: BALA_ID, n: 6, regra: BALA, nome: 'Bala Nebulosa' },
  regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [BALA_ID], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
}
const FRASCO: CarriedItem = { id: 'vaga_frasco', nome: 'Frasco de Brasa', tipo: 'consumivel', quantidade: 1, regra: { aoUsar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: BRASA.nome, duracao: 2 }], 'uso') } }
const CAJADO_DO_BRAKKA: CarriedItem = { id: 'vaga_cajado', nome: 'Cajado', tipo: 'corpo', equipado: true, regra: { aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: MARCA.nome, duracao: 2 }], 'acerto') } }
const AMULETO_DA_CLERIGA: CarriedItem = { id: 'vaga_amuleto', nome: 'Amuleto', tipo: 'corpo', equipado: true, regra: { aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: SEGREDO.nome, duracao: 2 }], 'acerto') } }

function token(id: string, characterId: string, name: string, extra: Partial<Token> = {}): Token {
  return { id, characterId, name, x: 100, y: 100, size: 1, image: null, ...extra }
}

/** Sem batalha: a Bia joga a Rosa e anda com a Clériga (NPC do mestre); o Caio joga o Brakka. */
function mesa() {
  let personagens: readonly Personagem[] = [
    { ...rosa.ficha, id: ROSA, tipo: 'jogador', mochila: [PISTOLA, FRASCO] },
    { ...brakka.ficha, id: BRAKKA, tipo: 'jogador', mochila: [CAJADO_DO_BRAKKA] },
    { ...cleriga.ficha, id: CLERIGA, tipo: 'npc', mochila: [AMULETO_DA_CLERIGA] },
  ]
  let criadas: readonly CondicaoPropria[] = [NEVOA, SEGREDO, BRASA, MARCA, SOBRA]
  const mapa: MapData = { ...createEmptyMap('m1', 'Navio', 40, 40, 50), tokens: [token('tok-rosa', ROSA, 'Rosa'), token('tok-brakka', BRAKKA, 'Brakka'), token('tok-cleriga', CLERIGA, 'Clériga', { npc: true })] }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena-1', name: 'Navio', map: mapa }, background: [], rpg: { sistema: SISTEMA_DO_LABORATORIO, personagens, condicoesCriadas: criadas } })
  const session = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 0, randomId: (() => {
    let n = 0
    return () => `id-${++n}`
  })() })
  const entrar = (clientId: string, nome: string): { playerId: string; outbound: Outbound[] } => {
    const r = session.handleMessage(clientId, { type: 'join', code: CODIGO, name: nome }, mundo())
    const welcome = r.outbound.find((o) => o.msg.type === 'welcome')
    if (welcome === undefined || welcome.msg.type !== 'welcome') throw new Error('join não devolveu welcome')
    return { playerId: welcome.msg.playerId, outbound: r.outbound }
  }
  return {
    session,
    mundo,
    entrar,
    mestreGrava: (personagem: Personagem) => {
      personagens = personagens.map((atual) => (atual.id === personagem.id ? personagem : atual))
    },
    mestreTrocaAsCriadas: (lista: readonly CondicaoPropria[]) => {
      criadas = lista
    },
    personagem: (id: string): Personagem => {
      const achado = personagens.find((atual) => atual.id === id)
      if (achado === undefined) throw new Error(`sem o personagem ${id}`)
      return achado
    },
  }
}

/** As `condicoes.criadas` que saíram para a conexão, como a tela dela as lê (pelo fio). */
function criadasPara(clientId: string, outbound: readonly Outbound[]) {
  return outbound.filter((o) => o.clientId === clientId && o.msg.type === 'condicoes.criadas').map((o) => {
    const texto = JSON.stringify(o.msg)
    const lida = parseCondicoesCriadasMessage(JSON.parse(texto))
    if (lida === null) throw new Error('o leitor recusou a mensagem')
    return { texto, condicoes: lida.condicoes }
  })
}

describe('Linha 6 da fila: a (g) da LC-3c fora da batalha, pela LAN', () => {
  it('sem batalha aberta, a mochila da Bia diz o que a Névoa da Bala Nebulosa faz ("perde 7 de vida")', () => {
    const { session, mundo, entrar } = mesa()
    const bia = entrar('c-bia', 'Bia')
    session.assignToken(bia.playerId, 'tok-rosa')
    const saida = criadasPara('c-bia', session.broadcast(mundo()).outbound)
    expect(saida.length, 'o host deveria mandar à Bia as criadas que a ficha dela nomeia').toBe(1)
    // A batalha que acabou zera só a lista da batalha: a das fichas fica.
    receberCriadasDasFichas(saida[0].condicoes)
    receberCondicoesDoMestre([])
    const frases = regrasDaVaga({ key: 'vaga_bala', nome: 'Bala Nebulosa', tipo: 'municao', regra: BALA, acervoId: BALA_ID, aceita: [] }, lerCondicoesRecebidas())
    const daNevoa = frases.find((frase) => frase.includes('Névoa'))
    expect(daNevoa).toContain('perde 7 de vida')
    expect(daNevoa).not.toContain('o mestre narra')
  })

  it('só as que a ficha DELA nomeia, sem o que é do mestre; de novo quando a lista ou a ficha muda', () => {
    const { session, mundo, entrar, mestreGrava, mestreTrocaAsCriadas, personagem } = mesa()
    const bia = entrar('c-bia', 'Bia')
    const caio = entrar('c-caio', 'Caio')
    session.assignToken(bia.playerId, 'tok-rosa')
    session.assignToken(bia.playerId, 'tok-cleriga')
    session.assignToken(caio.playerId, 'tok-brakka')
    const primeira = session.broadcast(mundo()).outbound
    const daBia = criadasPara('c-bia', primeira)
    expect(daBia.map((m) => m.condicoes.map((condicao) => condicao.nome))).toEqual([['Névoa', 'Brasa Lenta']])
    for (const segredo of ['Pacto Oculto', 'cond_segredo', 'Marca do Caio', 'Sobra Guardada', 'anotação do mestre', 'p_dora']) expect(daBia[0].texto).not.toContain(segredo)
    expect(criadasPara('c-caio', primeira).map((m) => m.condicoes.map((condicao) => condicao.nome))).toEqual([['Marca do Caio']])
    // O mesmo mundo de novo não manda nada.
    expect(criadasPara('c-bia', session.broadcast(mundo()).outbound)).toEqual([])
    // A lista do mestre muda (a Névoa passa a 6; no recorte do jogador o número vai nas peças): a nova vai.
    mestreTrocaAsCriadas([{ ...NEVOA, n: 6 }, SEGREDO, BRASA, MARCA, SOBRA])
    const novas = criadasPara('c-bia', session.broadcast(mundo()).outbound)
    expect(novas.map((m) => m.condicoes.map((condicao) => condicao.nome))).toEqual([['Névoa', 'Brasa Lenta']])
    expect(novas[0].condicoes[0].pecas).not.toEqual(daBia[0].condicoes[0].pecas)
    // A ficha dela muda (o frasco sai da mochila): a Brasa sai.
    mestreGrava({ ...personagem(ROSA), mochila: [PISTOLA] })
    expect(criadasPara('c-bia', session.broadcast(mundo()).outbound).map((m) => m.condicoes.map((condicao) => condicao.nome))).toEqual([['Névoa']])
  })
})
