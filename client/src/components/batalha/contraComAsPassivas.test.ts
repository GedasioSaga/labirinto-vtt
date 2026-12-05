/**
 * Bloco 19 (linha 9 da fila do laboratório, docs/design/laboratorio-de-mecanicas/PLANO.md §5, "menus de contra"): o
 * contra-ataque do NPC lê o bônus do menu da vez (os selos, o Muda atributo das passivas com "Enquanto", com o combate,
 * os selos e a ordem, e os acumuladores), no centro do mapa do mestre e pela Mesa da janela. Antes os dois somavam só os
 * selos: o Brakka no Limiar Sangrento (+20 de Força abaixo de 30% da vida) contra-atacava com o Golpe da Força sem o +20,
 * e o número da tela é o que vale (o host não refaz a conta do pedido do mestre, `comODanoDasPecas`).
 */
import { afterEach, describe, expect, it } from 'vitest'
import { aplicarPedidoOP } from '../../batalhaJanela/espelhoOP'
import { lerPedido } from '../../batalhaJanela/protocolo'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import { brakkaComOLimiar, DANO_DO_GOLPE_DA_FORCA, LIMIAR_DO_LIMIAR } from '../../lib/laboratorio/limiarSangrento.testkit'
import { comAs, passivaComGatilho, sombra } from '../../lib/laboratorio/personas.testkit'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { useMapStore } from '../../stores/mapStore'
import { golpesDoContraDoNpc, mesaAgora } from './BatalhaDoMestre'
import { CENA_DO_MAPA, entradaDoMapaDoMestre } from './contratoDoCombate.testkit'

/** A vida do Brakka: 150 de 600 (25%), abaixo dos 30% do Limiar. */
const VIDA_NO_LIMIAR = 150
/** O Golpe da Força (Força + 25) com o +20 de Força do Limiar. */
const DANO_COM_O_LIMIAR = DANO_DO_GOLPE_DA_FORCA + LIMIAR_DO_LIMIAR

afterEach(() => {
  useBatalhaStore.getState().reset()
})

/** O Brakka NPC no Limiar, com a Sentinela de "qualquer ação": quem foge de perto dele ganha o contra-ataque (L7d). */
function brakkaSentinela() {
  const ficha = brakkaComOLimiar(VIDA_NO_LIMIAR)
  const sentinela = passivaComGatilho('Sentinela', ficha, { quando: 'inimigoSai', n: 1, vezes: 'umaPorRodada', efeitos: [{ tipo: 'foraDaVez', acao: 'qualquer', deGraca: true }] })
  return { ...comAs(ficha, [sentinela]), tipo: 'npc' as const }
}

/** A Sombra, colada no Brakka, foge 3 casas na vez dela: o contra-ataque dele fica esperando. */
function sombraFogeDoBrakka() {
  const brakka = brakkaSentinela()
  const mapa = entradaDoMapaDoMestre({ a: [{ ficha: brakka, casa: { col: 5, row: 2 } }], b: [{ ficha: sombra.ficha, casa: { col: 6, row: 2 } }] }, { comAsCasas: true })
  mapa.vezDe('Sombra')
  const sombraId = mapa.token('Sombra')
  const { tokens, grid } = useMapStore.getState().map
  const token = tokens.find((candidato) => candidato.id === sombraId)
  if (token === undefined) throw new Error('a Sombra não está no mapa')
  useMapStore.getState().setTokenPosition(sombraId, token.x + 3 * grid, token.y)
  useBatalhaStore.getState().somarCaminho(CENA_DO_MAPA, sombraId, 3, [{ col: 6, row: 2 }, { col: 7, row: 2 }, { col: 8, row: 2 }, { col: 9, row: 2 }])
  const golpe = (brakka.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.nome === 'Golpe da Força')
  if (golpe === undefined) throw new Error('o Brakka está sem o Golpe da Força')
  const contra = (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.turnos.contras ?? [])[0]
  if (contra === undefined || contra.tokenId !== mapa.token('Brakka')) throw new Error('a fuga da Sombra não deu o contra-ataque do Brakka')
  return { mapa, contra, golpeDaForca: `tecnica:${golpe.id}` }
}

describe('o contra-ataque do NPC com as passivas (bloco 19, linha 9: os menus de contra)', () => {
  it('(1) o contra no centro do mapa do mestre: o Golpe da Força sai com o +20 de Força do Limiar, como no menu da vez', () => {
    const { mapa, contra, golpeDaForca } = sombraFogeDoBrakka()
    const mesa = mesaAgora(CENA_DO_MAPA)
    const turnos = mesa.cena?.turnos
    const carta = turnos?.cartas.find((candidata) => candidata.tokenId === contra.tokenId)
    if (turnos === undefined || carta === undefined) throw new Error('o Brakka não está na ordem')
    const personagem = mesa.personagens.find((candidato) => candidato.id === carta.personagemId) ?? null
    const golpe = golpesDoContraDoNpc(mesa, turnos, carta, personagem).habilidades.find((candidato) => candidato.chave === golpeDaForca)
    expect(golpe?.dano.valor, 'o contra do centro deveria somar o Limiar').toBe(DANO_COM_O_LIMIAR)
    mapa.fechar()
  })

  it('(2) o contra pela Mesa da janela: a Sombra perde o Golpe da Força com o +20 do Limiar', () => {
    const { mapa, contra, golpeDaForca } = sombraFogeDoBrakka()
    const pedido = lerPedido({ acao: 'contra', sceneKey: CENA_DO_MAPA, golpeId: contra.golpeId, golpe: golpeDaForca, alvos: [mapa.token('Sombra')] })
    if (pedido === null) throw new Error('o fio da Mesa recusou o contra')
    const antes = mapa.recurso('Sombra', 'hp')
    expect(aplicarPedidoOP(pedido)).toEqual({ ok: true, motivo: null })
    mapa.ninguemReage()
    expect(antes - mapa.recurso('Sombra', 'hp'), 'o contra pela Mesa deveria somar o Limiar').toBe(DANO_COM_O_LIMIAR)
    mapa.fechar()
  })
})
