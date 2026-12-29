import { expect, it } from 'vitest'
import { cartaoComTextoGerado } from '../../../lib/batalha/mecanica/textoGerado'
import { MODELOS_DA_QUEDA } from '../../../lib/batalha/mecanica/modelosDaQueda'
import { novoCartao, type CartaoDaFicha } from '../../../lib/personagem'
import { SISTEMA_DO_TESTE } from '../../../lib/treino/fichasDeTreino.testkit'
import { semTecnica } from '../../../stores/batalhaFabrica.queda.testkit'
import { aplicarModeloNoCartao } from './aplicarModelo'
import { cartaoComAMecanica, mecanicaQueAbre } from './gravarNoCartao'
import { modelosDoEditor, type ModeloNoEditor } from './modelosDoEditor'
import { comOsRequisitosDoModelo } from './requisitosDoCartao'

/** O modelo comum herdava a ação livre, os 20 SP e o uso da "Segunda chance", e o aviso dizia que tinha preenchido os três (B47, 29/12/2026). */

const ficha = { personagem: semTecnica(), sistema: SISTEMA_DO_TESTE }
const { modelos } = modelosDoEditor('tecnica')
const comuns = modelos.filter((modelo) => modelo.requisitos === undefined)

const aplicar = (modelo: ModeloNoEditor, cartao: CartaoDaFicha) => aplicarModeloNoCartao({ modelo, ficha, cartao, antes: mecanicaQueAbre(cartao, 'mestre'), naTecnica: true })

function doId(id: string): ModeloNoEditor {
  const achado = modelos.find((modelo) => modelo.id === id)
  if (achado === undefined) throw new Error(`sem o modelo ${id}`)
  return achado
}

/** O cartão como o editor o deixa: as peças, os campos de texto que elas dizem e o "Só abre quando". */
function depoisDe(id: string, cartao: CartaoDaFicha): CartaoDaFicha {
  const modelo = doId(id)
  const montado = cartaoComAMecanica(cartao, aplicar(modelo, cartao).mecanica, 'mestre', ficha)
  if (montado === null) throw new Error(`o editor recusou o modelo ${id}`)
  return comOsRequisitosDoModelo(cartaoComTextoGerado(cartao, montado, SISTEMA_DO_TESTE, 'tecnica'), modelo.requisitos ?? [])
}

it('todo modelo comum depois de um modelo da queda sai igual ao mesmo modelo num cartão vazio', () => {
  const vazio = novoCartao('Técnica')
  const herdaram = MODELOS_DA_QUEDA.flatMap(({ id }) => {
    const usado = depoisDe(id, vazio)
    return comuns.filter((modelo) => JSON.stringify(aplicar(modelo, usado).mecanica) !== JSON.stringify(aplicar(modelo, vazio).mecanica)).map((modelo) => `${modelo.nome} depois de ${id}`)
  })
  expect([comuns.length > 20, herdaram]).toEqual([true, []])
})

it('o aviso diz só o que mudou, com a Ação, o Custo e o Limite novos; no cartão só de texto o que a pessoa escreveu vale', () => {
  const golpe = doId('golpe')
  const usado = depoisDe('segundaChance', novoCartao('Técnica'))
  expect(aplicar(golpe, usado).aviso).toBe('Modelo Golpe simples: trocou Ação (Simples), Alcance, Dano, Mecânicas, Custo (30 SP) e Limite (nenhum). Nome, descrição e requisitos ficaram. O "Só abre quando" do modelo anterior saiu.')
  expect(aplicar(golpe, depoisDe('golpe', novoCartao('Técnica'))).aviso).toBe('Modelo Golpe simples: a habilidade já estava assim. Nome, descrição e requisitos ficaram.')
  const escrito = { ...novoCartao('Técnica'), campos: { acao: 'Ação Bônus', custo: '5 SP' } }
  expect(aplicar(golpe, escrito).mecanica).toMatchObject({ acao: 'bonus', custos: [{ quanto: { fixo: 5 } }] })
})
