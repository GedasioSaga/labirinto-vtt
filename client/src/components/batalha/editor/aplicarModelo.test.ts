import { act, createElement, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { cartaoComTextoGerado } from '../../../lib/batalha/mecanica/textoGerado'
import { MODELOS_DA_QUEDA } from '../../../lib/batalha/mecanica/modelosDaQueda'
import { novoCartao, type CartaoDaFicha } from '../../../lib/personagem'
import { SISTEMA_DO_TESTE } from '../../../lib/treino/fichasDeTreino.testkit'
import { semTecnica } from '../../../stores/batalhaFabrica.queda.testkit'
import { aplicarModeloNoCartao } from './aplicarModelo'
import { EditorDaHabilidade } from './EditorDaHabilidade'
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

it('na arma, o alcance que o mestre escreveu nela vale em todo modelo, também depois de outro', () => {
  const daArma = modelosDoEditor('arma').modelos
  let rifle: CartaoDaFicha = { ...novoCartao('Rifle'), alcance: { tipo: 'alvo', ate: 6 } }
  const alcances = ['tiroCerteiro', 'golpePesado'].map((id) => {
    const modelo = daArma.find((candidato) => candidato.id === id)
    if (modelo === undefined) throw new Error(`sem o modelo ${id}`)
    const { mecanica } = aplicarModeloNoCartao({ modelo, ficha, cartao: rifle, antes: mecanicaQueAbre(rifle, 'mestre'), naTecnica: false })
    const montado = cartaoComAMecanica(rifle, mecanica, 'mestre', ficha, 'arma')
    if (montado === null) throw new Error(`o editor recusou o modelo ${id}`)
    rifle = cartaoComTextoGerado(rifle, montado, SISTEMA_DO_TESTE, 'arma')
    return mecanica.alvo.alcance
  })
  expect(alcances).toEqual([6, 6])
})

it('a técnica só de texto aberta direto nos modelos: o dano, o custo e a ação que a pessoa escreveu entram no modelo, e não o que a conversão deixou', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O jsdom não tem o modal do <dialog>.
  Reflect.set(HTMLDialogElement.prototype, 'showModal', vi.fn())
  Reflect.set(HTMLDialogElement.prototype, 'close', vi.fn())
  const escrita: CartaoDaFicha = { ...novoCartao('Investida'), campos: { acao: 'Ação Bônus', custo: '10 SP', dano: '80' } }
  let agora = escrita
  const Janela = () => {
    const [cartao, setCartao] = useState(escrita)
    const onChange = (novo: CartaoDaFicha) => {
      agora = novo
      setCartao(novo)
    }
    return createElement(EditorDaHabilidade, { cartao, ficha, quemEdita: 'mestre', onChange, onFechar: () => undefined, tecnicas: [], podeOcultar: false, aoAbrir: 'modelo' })
  }
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => root.render(createElement(Janela)))
  const convertida = mecanicaQueAbre(agora, 'mestre')
  const golpe = [...document.querySelectorAll('button')].find((botao) => botao.querySelector('b')?.textContent === 'Golpe simples')
  act(() => golpe?.click())
  act(() => root.unmount())
  expect([convertida !== null, golpe !== undefined]).toEqual([true, true])
  expect(mecanicaQueAbre(agora, 'mestre')).toMatchObject({ acao: 'bonus', custos: [{ recurso: 'sp', quanto: { fixo: 10 } }], dano: { base: { formula: '80' } } })
})
