// @vitest-environment node
/**
 * LINHA 6 DA FILA DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §5 e §6 LC): o que sobrou da LC.
 * 1. A (g) do "Ficou da LC-3c": a bala da Rosa com "Ao acertar" Névoa (uma criada do mestre), SEM selo à vista. O host manda
 *    a Névoa no recorte porque a ficha DELA a nomeia (a do NPC fora da vista não sai), e a tela da Bia diz o que ela faz: a
 *    mira ("7 por vez") e a frase da mochila ("perde 7 de vida"), não "o mestre narra".
 * 2. O bloqueio de quem age: o Pacto Oculto (criado, "Não pode usar técnica") na própria Rosa apaga o Tiro Certeiro no menu
 *    dela, com o motivo que o host daria, a partir dos selos da carta dela (a regra da criada refeita na tela).
 */
import { describe, expect, it } from 'vitest'
import { golpesDaVezDoNpc } from '../../components/batalha/BatalhaDoMestre'
import { golpesDeAtaque, golpesDeHabilidade } from '../../components/batalha/dadosDoMenu'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import { regrasDaVaga } from '../../player/acoesDaMochila'
import type { CarriedItem, CondicaoPropria } from '../../types/map'
import { montarCondicao } from '../condicoes/montadaDaAntiga'
import { traduzirCondicao } from '../condicoes/traducao'
import { nomesNaFicha } from '../condicoes/usos'
import { lerCondicaoPropria } from '../condicoesProprias'
import { pecasDoItemGuardadas } from '../itens/editorDoItem'
import type { RegraDaVaga } from '../itens/modelo'
import { brakka, cleriga, rosa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import type { SeloDaBatalha } from './combate'
import { turnosVazios } from './turnos'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'

const ROSA = 'p_rosa'
const BRAKKA = 'p_brakka'
const CLERIGA = 'p_cleriga'

function criada(crua: unknown): CondicaoPropria {
  const lida = lerCondicaoPropria(crua)
  if (lida === null) throw new Error('a criada não leu')
  return lida
}

/** A Névoa do mestre tira vida por vez; o "Confira" e a origem são só dele. */
const NEVOA = criada({ id: 'cond_nevoa', nome: 'Névoa', cor: '#9aa5b1', simbolo: 'olho', regra: 'vida', n: 5, confira: 'anotação do mestre', origem: { jogador: 'Caio', personagemId: 'p_caio' } })
/** A Brasa: o "Ao usar" do frasco que a Rosa leva na mochila nomeia. */
const BRASA = criada({ id: 'cond_brasa', nome: 'Brasa Lenta', cor: '#c0392b', simbolo: 'gota', regra: 'vida', n: 2 })
/** A que só a ficha da Clériga (NPC, fora da vista) nomeia. */
const SEGREDO = criada({ id: 'cond_segredo', nome: 'Pacto Oculto', cor: '#552244', simbolo: 'xis', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', itens: { naoTecnica: true } }] })
/** A que ninguém nomeia. */
const SOBRA = criada({ id: 'cond_sobra', nome: 'Sobra Guardada', cor: '#224455', simbolo: 'gota' })

const BALA_ID = 'item_nevoa'
/**
 * A bala gravada antes das condições personalizáveis (D3), com o número na peça (7 por vez): a mira só diz o número como
 * a criada o usa com o catálogo. O nome vai pelo percurso único dos nomes (`nomesNaFicha`, o mesmo do "Renomear").
 */
const BALA: RegraDaVaga = (() => {
  const deAntes: CarriedItem = { id: 'vaga_antes', nome: 'Bala Nebulosa', regra: { bala: { modo: 'soma', valor: 5 }, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: 'Envenenado', duracao: 2, n: 7 }], 'acerto') } }
  const renomeada = nomesNaFicha({ ...rosa.ficha, mochila: [deAntes] }, (achado) => (achado.nome === 'Envenenado' ? NEVOA.nome : null))
  const regra = renomeada.mochila?.[0]?.regra
  if (regra === undefined) throw new Error('a bala perdeu a regra')
  return regra
})()
/** Rodada 3: as 6 balas no pente, a vaga da munição já saiu da mochila (a regra mora só no pente). */
const PISTOLA: CarriedItem = {
  id: 'vaga_pistola',
  nome: 'Pistola',
  tipo: 'fogo',
  equipado: true,
  pente: { balaId: BALA_ID, n: 6, regra: BALA, nome: 'Bala Nebulosa' },
  regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [BALA_ID], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
}
const FRASCO: CarriedItem = { id: 'vaga_frasco', nome: 'Frasco de Brasa', tipo: 'consumivel', quantidade: 1, regra: { aoUsar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: BRASA.nome, duracao: 2 }], 'uso') } }
const AMULETO_DA_CLERIGA: CarriedItem = { id: 'vaga_amuleto', nome: 'Amuleto', tipo: 'corpo', equipado: true, regra: { aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: SEGREDO.nome, duracao: 2 }], 'acerto') } }

const personagens = [
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const, mochila: [PISTOLA, FRASCO] }, // as const: o literal do tipo da ficha, não conversão
  { ...brakka.ficha, id: BRAKKA, tipo: 'npc' as const }, // as const: idem
  { ...cleriga.ficha, id: CLERIGA, tipo: 'npc' as const, mochila: [AMULETO_DA_CLERIGA] }, // as const: idem
]
const cartas = [ROSA, BRAKKA, CLERIGA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

/** A Bia joga a Rosa e vê o Brakka; a Clériga está fora da vista dela. */
const daBia: ContextoDoJogador = {
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map([[`tok_${ROSA}`, 'Rosa'], [`tok_${BRAKKA}`, 'Brakka']]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
  condicoesCriadas: [NEVOA, SEGREDO, BRASA, SOBRA],
}

function seloDa(condicao: CondicaoPropria, tokenId: string): SeloDaBatalha {
  const traduzido = traduzirCondicao(montarCondicao(condicao))
  return { id: `selo_${condicao.id}`, tokenId, nome: traduzido.nome, turnos: null, total: null, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }) }
}

function pelaRede(selos: SeloDaBatalha[]) {
  const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${ROSA}`, selos }, registro: [], regras: null }, daBia)
  const texto = JSON.stringify(vista)
  const lido = lerEstadoParaJogador(JSON.parse(texto))
  if (lido === null) throw new Error('o leitor recusou o estado')
  return { vista, texto, lido }
}

describe('Linha 6 da fila: a (g) da LC-3c e o bloqueio de quem age, pela LAN', () => {
  it('a bala da Rosa com "Ao acertar" Névoa, sem selo à vista: a Névoa chega e a mira e a mochila dizem o que ela faz', () => {
    const { vista, texto, lido } = pelaRede([])
    // Só as que a ficha DELA nomeia (a do pente e a do frasco), na ordem do mestre, sem o que é só do mestre.
    expect(vista.condicoesCriadas?.map((condicao) => condicao.nome)).toEqual(['Névoa', 'Brasa Lenta'])
    for (const segredo of ['Pacto Oculto', 'cond_segredo', 'Sobra Guardada', 'anotação do mestre', 'p_caio']) expect(texto).not.toContain(segredo)

    const criadas = lido.condicoesCriadas ?? []
    const pistola = golpesDeAtaque(personagens[0], SISTEMA_DO_LABORATORIO, undefined, null, undefined, undefined, criadas).find((golpe) => golpe.nome === 'Pistola')
    expect(pistola?.balas?.map((bala) => bala.aoAcertar)).toEqual(['Ao acertar: Névoa (7 por vez) por 2 turnos'])
    const frases = regrasDaVaga({ key: 'vaga_bala', nome: 'Bala Nebulosa', tipo: 'municao', regra: BALA, acervoId: BALA_ID, aceita: [] }, criadas)
    const daNevoa = frases.find((frase) => frase.includes('Névoa'))
    expect(daNevoa).toContain('7 de vida')
    expect(daNevoa).not.toContain('o mestre narra')
  })

  it('o Pacto Oculto criado na própria Rosa apaga o Tiro Certeiro no menu dela, com o motivo do host', () => {
    const { lido } = pelaRede([seloDa(SEGREDO, `tok_${ROSA}`)])
    const selos = lido.cartas.find((carta) => carta.tokenId === `tok_${ROSA}`)?.selos
    expect(selos?.map((selo) => selo.nome)).toEqual(['Pacto Oculto'])
    const tiro = golpesDeHabilidade(personagens[0], SISTEMA_DO_LABORATORIO, undefined, lido.acoes ?? null, null, undefined, undefined, selos).find((golpe) => golpe.nome === 'Tiro Certeiro')
    expect(tiro?.motivo).toBe('Pacto Oculto: não pode usar técnica')
  })

  it('o menu do mestre também apaga o Tiro Certeiro pela criada nos selos da Rosa, não só pelo nome', () => {
    const turnos = { ...turnosVazios(), cartas, vez: `carta_${ROSA}`, selos: [seloDa(SEGREDO, `tok_${ROSA}`)] }
    const mesa = { cena: undefined, fichas: [], personagens, equipes: undefined, sistema: SISTEMA_DO_LABORATORIO, rotulos: new Map<string, string>(), criadas: [SEGREDO] }
    // As ações da vez dela, as mesmas que o recorte mandou à Bia.
    const acoes = pelaRede(turnos.selos).lido.acoes
    if (acoes === undefined) throw new Error('a vez da Rosa veio sem as ações')
    const { habilidades } = golpesDaVezDoNpc(mesa, turnos, cartas[0], personagens[0], acoes)
    expect(habilidades.find((golpe) => golpe.nome === 'Tiro Certeiro')?.motivo).toBe('Pacto Oculto: não pode usar técnica')
  })
})
