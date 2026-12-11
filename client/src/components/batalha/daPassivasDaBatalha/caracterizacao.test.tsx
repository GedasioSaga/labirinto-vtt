import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { chaveDoSangramento } from '../../../lib/batalha/condicoes'
import type { SaidaPagando } from '../../../lib/batalha/condicoesNaVez'
import type { LembreteDaPassiva, PedidoDePassiva } from '../../../lib/batalha/combate'
import { chaveDoCustoDaForma, type CustoDaFormaNaTela } from '../../../lib/batalha/custoPorTurno'
import { CAMPO_DO_EFEITO } from '../../../lib/batalha/leituraDaFicha'
import type { PassivaNaTira } from '../../../lib/batalha/passivas'
import { chaveDaPreparacao } from '../../../lib/batalha/preparacao'
import { SISTEMA_DO_LABORATORIO } from '../../../lib/laboratorio/personas.testkit'
import { novoCartao } from '../../../lib/personagem'
import * as Passivas from '../PassivasDaBatalha'

/**
 * CARACTERIZAÇÃO DO CORTE de `PassivasDaBatalha.tsx` (Fase 3 do plano de arrumação). Prende, antes de mover código para
 * esta pasta, o que o arquivo exporta e o que as quatro telas desenham (a digital do HTML) e pedem: o papel da passiva,
 * a lista do menu, as linhas da ficha e a faixa de lembretes (passiva, custo da forma, sangramento, saída, preparação).
 * Uma passiva vem sem nenhum campo opcional. Mudou a digital = mudou o que a tela mostra: o corte não pode.
 */

const SISTEMA = SISTEMA_DO_LABORATORIO
const DONO = 'tok-dono'

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${h.toString(16)}/${texto.length}`
}

/** Os ids do `useId` mudam com a ordem de montagem: viram id0, id1... na ordem em que aparecem. */
function semIds(texto: string): string {
  const vistos = new Map<string, string>()
  return texto.replace(/_r_[0-9a-z]+_|«[^»]+»|:r[0-9a-z]+:|:R[0-9a-zA-Z]+:/g, (id) => {
    const nome = vistos.get(id) ?? `id${vistos.size}`
    vistos.set(id, nome)
    return nome
  })
}

function cartao(id: string, nome: string, campos: Record<string, string>): PassivaNaTira['cartao'] {
  return { ...novoCartao(nome), id, campos }
}

/** Pronta, com custo fechado e efeito no texto: o lembrete ativa num clique. */
const MELODIA: PassivaNaTira = {
  cartao: cartao('c-melodia', 'Melodia (Passiva)', { [CAMPO_DO_EFEITO]: 'Ao tocar, os aliados ganham +10 de Força até o fim do combate.' }),
  nome: 'Melodia (Passiva)',
  gatilho: { tipo: 'rodada', rodada: 3 },
  textoDoGatilho: 'Rodada 3',
  estado: 'pronta',
  custo: { tipo: 'valor', recurso: 'sp', valor: 20, porTurno: false },
  tempo: { tipo: 'livre' },
  overload: false,
  alvo: 'dono',
  selo: { nome: 'Melodia', turnos: 2 },
  porTurno: null,
  motivo: null,
  lembrete: null,
}

/** Ligada, com custo por turno, forma, Overload e o Aplicar apagado. */
const FORTALEZA: PassivaNaTira = {
  cartao: cartao('c-fortaleza', 'Fortaleza', { [CAMPO_DO_EFEITO]: 'Passiva', descricao: 'Regenera a cada turno enquanto estiver de pé, sem gastar ação.' }),
  forma: 'Parte 2',
  nome: 'Fortaleza',
  gatilho: { tipo: 'sempre' },
  textoDoGatilho: 'Sempre',
  estado: 'ativa',
  custo: { tipo: 'valor', recurso: 'sp', valor: 10, porTurno: true },
  tempo: { tipo: 'recarga', turnos: 2 },
  overload: true,
  alvo: 'dono',
  selo: { nome: 'Fortaleza', turnos: null },
  porTurno: { recursos: [{ recurso: 'hp', delta: 30 }], mods: [] },
  motivo: null,
  lembrete: null,
  motivoDoAplicar: 'SP insuficiente para o custo por turno',
}

/** Em espera, pede o oponente e o custo, com marca e motivo: o lembrete abre o papel. */
const OLHAR: PassivaNaTira = {
  cartao: cartao('c-olhar', 'Olhar Artístico', { [CAMPO_DO_EFEITO]: 'Ao atingir inimigos com dois disparos seguidos, marca o alvo.' }),
  nome: 'Olhar Artístico',
  gatilho: { tipo: 'requisito', texto: 'Ao atingir inimigos com dois disparos seguidos' },
  textoDoGatilho: 'Ao atingir inimigos com dois disparos seguidos',
  estado: 'espera',
  custo: { tipo: 'pergunta', recurso: 'sp', sugestao: 30, texto: '30 SP?' },
  tempo: { tipo: 'usos', vezes: 2 },
  overload: false,
  alvo: 'oponente',
  selo: { nome: 'Marcado', turnos: 3 },
  porTurno: null,
  motivo: null,
  lembrete: null,
  marca: '30 SP ou teste de Percepção (CD 15)',
}

/** Sem nenhum campo opcional (nem forma, marca, motivoDoAplicar), sem texto na ficha. */
const VAZIA: PassivaNaTira = {
  cartao: cartao('c-vazia', 'Passiva', {}),
  nome: 'Passiva',
  gatilho: { tipo: 'sempre' },
  textoDoGatilho: 'Sempre',
  estado: 'sempre',
  custo: { tipo: 'nada' },
  tempo: { tipo: 'livre' },
  overload: false,
  alvo: 'dono',
  selo: { nome: 'Passiva', turnos: null },
  porTurno: null,
  motivo: 'Teto de selos no dono',
  lembrete: null,
}

const PASSIVAS = [MELODIA, FORTALEZA, OLHAR, VAZIA]

const ALVOS: Passivas.AlvoDaPassiva[] = [
  { tokenId: DONO, nome: 'May', lado: 'eu' },
  { tokenId: 'tok-aliado', nome: 'Vagn', lado: 'aliado' },
  { tokenId: 'tok-outro', nome: 'Kaido', lado: 'outro' },
]

function lembrete(cartaoId: string, tipo: LembreteDaPassiva['tipo'], chave: string): LembreteDaPassiva {
  return { cartaoId, tokenId: DONO, tipo, chave, rodada: 3 }
}

const SAIDA_OU: SaidaPagando = { tipo: 'pagar', como: 'ou', paga: 'sp', v: 25, atr: 'forca', cd: 12 }

const CUSTO_DA_FORMA: CustoDaFormaNaTela = { cartaoId: 'c-forma', nome: 'Gear Second', custo: '20 SP', recurso: 'SP', semRecurso: { voltaPara: 'Parte 1' } }

const LEMBRETES: LembreteDaPassiva[] = [
  lembrete('c-melodia', 'ativar', 'c-melodia:rodada'),
  lembrete('c-fortaleza', 'porTurno', 'c-fortaleza:3'),
  lembrete('c-olhar', 'ativar', 'c-olhar:requisito'),
  lembrete('c-forma', 'porTurno', chaveDoCustoDaForma('c-forma')),
  lembrete('selo-sangra', 'porTurno', chaveDoSangramento('selo-sangra')),
  lembrete('c-prep', 'ativar', chaveDaPreparacao('c-prep')),
  lembrete('selo-agarrao', 'ativar', 'selo-agarrao:sair'),
  // Lembrete de passiva que sumiu da ficha: fica de fora.
  lembrete('c-sumiu', 'ativar', 'c-sumiu:rodada'),
]

const SAIDAS = [{ seloId: 'selo-agarrao', nome: 'Agarrado', saida: SAIDA_OU }]

function itensDosLembretes(): Passivas.LembreteNaTela[] {
  return Passivas.lembretesNaTela(LEMBRETES, PASSIVAS, ALVOS, 'May', [CUSTO_DA_FORMA], undefined, SAIDAS, { sp: 5, vida: 300 })
}

const estatico = (elemento: ReactElement): string => digital(semIds(renderToStaticMarkup(elemento)))

let raiz: HTMLDivElement
let root: Root
let pedidos: PedidoDePassiva[]
const pedir: Passivas.PedirPassiva = (pedido) => {
  pedidos.push(pedido)
  return true
}

const html = (): string => digital(semIds(raiz.innerHTML))
const botao = (texto: string): HTMLButtonElement | null => [...raiz.querySelectorAll('button')].find((candidato) => candidato.textContent?.startsWith(texto)) ?? null
const clicar = (alvo: HTMLElement | null): void => {
  if (alvo === null) throw new Error('o botão não está na tela')
  act(() => alvo.click())
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  pedidos = []
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
})

describe('PassivasDaBatalha: a caracterização antes do corte', () => {
  it('exporta o mesmo de antes', () => {
    expect(Object.keys(Passivas).sort()).toMatchInlineSnapshot(`
      [
        "LembretesDaPassiva",
        "ListaDePassivasDoMenu",
        "PainelDaPassiva",
        "PassivasDaFicha",
        "alvosDaOrdemParaPassiva",
        "lembreteDaRegraNaTela",
        "lembretesNaTela",
        "passivasNaCena",
        "passivasNoRecorte",
        "recursosParaSair",
      ]
    `)
  })

  it('as passivas da ordem como alvos e os recursos para sair', () => {
    const cartas = [
      { tokenId: DONO, personagemId: 'p-may' },
      { tokenId: 'tok-aliado', personagemId: 'p-vagn' },
      { tokenId: DONO, personagemId: 'p-may' },
      { tokenId: 'tok-outro', personagemId: null },
    ]
    expect(Passivas.alvosDaOrdemParaPassiva(cartas, (tokenId) => `nome:${tokenId}`, DONO, (personagemId) => personagemId === 'p-vagn')).toMatchInlineSnapshot(`
      [
        {
          "lado": "eu",
          "nome": "nome:tok-dono",
          "tokenId": "tok-dono",
        },
        {
          "lado": "aliado",
          "nome": "nome:tok-aliado",
          "tokenId": "tok-aliado",
        },
        {
          "lado": "outro",
          "nome": "nome:tok-outro",
          "tokenId": "tok-outro",
        },
      ]
    `)
    expect(Passivas.alvosDaOrdemParaPassiva(cartas, (tokenId) => tokenId, 'tok-outro')).toMatchInlineSnapshot(`
      [
        {
          "lado": "outro",
          "nome": "tok-dono",
          "tokenId": "tok-dono",
        },
        {
          "lado": "outro",
          "nome": "tok-aliado",
          "tokenId": "tok-aliado",
        },
        {
          "lado": "eu",
          "nome": "tok-outro",
          "tokenId": "tok-outro",
        },
      ]
    `)
    expect(Passivas.recursosParaSair(null, SISTEMA)).toBeUndefined()
    expect(Passivas.passivasNoRecorte(undefined, SISTEMA, 1, undefined, undefined)).toEqual([])
  })

  it('os lembretes na tela: um item por lembrete, com a regra, o custo e a saída', () => {
    expect(itensDosLembretes().map((item) => ('regra' in item ? `regra:${item.regra}:${JSON.stringify([item.porVez, item.peloEscudo, item.saida, item.semComoPagar, item.quem])}` : 'custo' in item ? `custo:${item.custo.nome}:${item.quem ?? '-'}` : `passiva:${item.passiva.nome}:${item.alvos.length}:${item.quem ?? '-'}`))).toMatchInlineSnapshot(`
      [
        "passiva:Melodia (Passiva):3:May",
        "passiva:Fortaleza:3:May",
        "passiva:Olhar Artístico:3:May",
        "custo:Gear Second:May",
        "regra:sangramento:[{"nome":"Sangrando","dano":10},null,null,null,"May"]",
        "regra:preparacao:[null,null,null,null,"May"]",
        "regra:saida:[null,null,{"nome":"Agarrado","saida":{"tipo":"pagar","como":"ou","paga":"sp","v":25,"atr":"forca","cd":12}},"Sem 25 SP para pagar","May"]",
      ]
    `)
    // Sem nenhum opcional: sem quem, custos, selos, saídas nem recursos.
    expect(Passivas.lembretesNaTela(LEMBRETES, PASSIVAS, []).map((item) => ('regra' in item ? `regra:${item.regra}:${JSON.stringify([item.porVez, item.saida, item.quem])}` : 'custo' in item ? 'custo' : `passiva:${item.passiva.nome}`))).toMatchInlineSnapshot(`
      [
        "passiva:Melodia (Passiva)",
        "passiva:Fortaleza",
        "passiva:Olhar Artístico",
        "regra:sangramento:[{"nome":"Sangrando","dano":10},null,null]",
        "regra:preparacao:[null,null,null]",
        "regra:saida:[null,null,null]",
      ]
    `)
    expect(Passivas.lembretesNaTela(undefined, PASSIVAS, ALVOS)).toEqual([])
    expect(Passivas.lembreteDaRegraNaTela(lembrete('c-melodia', 'ativar', 'c-melodia:rodada'))).toBeNull()
    expect(Passivas.lembreteDaRegraNaTela(lembrete('selo-sangra', 'porTurno', chaveDoSangramento('selo-sangra')), 'May')).toMatchInlineSnapshot(`
      {
        "lembrete": {
          "cartaoId": "selo-sangra",
          "chave": "selo-sangra:sangra",
          "rodada": 3,
          "tipo": "porTurno",
          "tokenId": "tok-dono",
        },
        "porVez": {
          "dano": 10,
          "nome": "Sangrando",
        },
        "quem": "May",
        "regra": "sangramento",
      }
    `)
  })

  it('a faixa de lembretes desenha o mesmo (mestre e jogador)', () => {
    const itens = itensDosLembretes()
    expect(estatico(<Passivas.LembretesDaPassiva itens={itens} sistema={SISTEMA} aplicarLivre onPedir={pedir} className="extra" />)).toMatchInlineSnapshot(`"b2514e47/4892"`)
    expect(estatico(<Passivas.LembretesDaPassiva itens={itens} sistema={null} esperando onPedir={pedir} />)).toMatchInlineSnapshot(`"8968ac1/4474"`)
    expect(renderToStaticMarkup(<Passivas.LembretesDaPassiva itens={[]} sistema={SISTEMA} onPedir={pedir} />)).toBe('')
  })

  it('o lembrete pede o mesmo: Ativar num clique, Aplicar, Pular, o papel por cima e a preparação sem atributo', () => {
    act(() => root.render(<Passivas.LembretesDaPassiva itens={itensDosLembretes()} sistema={SISTEMA} aplicarLivre onPedir={pedir} />))
    clicar(botao('Ativar · 20 SP'))
    clicar(botao('Agora não'))
    clicar(botao('Pular'))
    clicar(botao('Voltar para Parte 1'))
    clicar(botao('Aplicar · -'))
    clicar(botao('Rolar '))
    clicar(botao('Fazer ('))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "cartaoId": "c-melodia",
          "custo": null,
          "ligar": true,
          "selo": {
            "nome": "Melodia",
            "turnos": 2,
          },
          "tipo": "passiva",
          "tokenId": "tok-dono",
        },
        {
          "aplicar": false,
          "cartaoId": "c-melodia",
          "tipo": "lembrete",
          "tokenId": "tok-dono",
        },
        {
          "aplicar": false,
          "cartaoId": "c-fortaleza",
          "tipo": "lembrete",
          "tokenId": "tok-dono",
        },
        {
          "aplicar": true,
          "cartaoId": "c-forma",
          "tipo": "lembrete",
          "tokenId": "tok-dono",
        },
        {
          "aplicar": true,
          "cartaoId": "selo-sangra",
          "tipo": "lembrete",
          "tokenId": "tok-dono",
        },
        {
          "aplicar": true,
          "cartaoId": "selo-agarrao",
          "sair": "teste",
          "tipo": "lembrete",
          "tokenId": "tok-dono",
        },
      ]
    `)
    expect(raiz.querySelector('[role="alert"]')?.textContent ?? null).toMatchInlineSnapshot(`null`)
    clicar(botao('Ativar…'))
    expect(html()).toMatchInlineSnapshot(`"385944d8/9187"`)
    clicar(botao('Fechar'))
    expect(html()).toMatchInlineSnapshot(`"f963ea1/4830"`)
  })

  it('o papel da passiva desenha o mesmo, no lugar e por cima', () => {
    expect(PASSIVAS.map((passiva) => [passiva.nome, estatico(<Passivas.PainelDaPassiva passiva={passiva} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} onPedir={pedir} onVoltar={() => undefined} />)])).toMatchInlineSnapshot(`
      [
        [
          "Melodia (Passiva)",
          "2c134f85/4023",
        ],
        [
          "Fortaleza",
          "ff22f027/3725",
        ],
        [
          "Olhar Artístico",
          "3c3d864f/4283",
        ],
        [
          "Passiva",
          "9c099259/3820",
        ],
      ]
    `)
    expect(estatico(<Passivas.PainelDaPassiva passiva={OLHAR} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} aplicarLivre esperando onPedir={pedir} rotuloDoVoltar="Fechar" className="x" porCima onVoltar={() => undefined} />)).toMatchInlineSnapshot(`"d626d578/4373"`)
    expect(estatico(<Passivas.PainelDaPassiva passiva={VAZIA} tokenId={DONO} alvos={[]} sistema={null} onPedir={pedir} />)).toMatchInlineSnapshot(`"650a1e8c/3613"`)
  })

  it('o papel pede o mesmo: Ativar com o selo sugerido e Desligar', () => {
    act(() => root.render(<Passivas.PainelDaPassiva passiva={MELODIA} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} onPedir={pedir} />))
    clicar(raiz.querySelector<HTMLButtonElement>('button[type="submit"]') ?? botao('Ativar'))
    act(() => root.render(<Passivas.PainelDaPassiva passiva={FORTALEZA} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} aplicarLivre onPedir={pedir} />))
    clicar(botao('Desligar'))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "cartaoId": "c-melodia",
          "custo": null,
          "ligar": true,
          "selo": {
            "nome": "Melodia",
            "turnos": 2,
          },
          "tipo": "passiva",
          "tokenId": "tok-dono",
        },
        {
          "cartaoId": "c-fortaleza",
          "custo": null,
          "ligar": false,
          "tipo": "passiva",
          "tokenId": "tok-dono",
        },
      ]
    `)
  })

  it('as linhas da ficha desenham o mesmo e abrem o papel embaixo', () => {
    expect(estatico(<Passivas.PassivasDaFicha passivas={PASSIVAS} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} onPedir={pedir} />)).toMatchInlineSnapshot(`"7484078c/1810"`)
    expect(estatico(<Passivas.PassivasDaFicha passivas={[]} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} onPedir={pedir} mostrarVazio />)).toMatchInlineSnapshot(`"9b7d6a10/56"`)
    expect(renderToStaticMarkup(<Passivas.PassivasDaFicha passivas={[]} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} onPedir={pedir} />)).toBe('')
    act(() => root.render(<Passivas.PassivasDaFicha passivas={PASSIVAS} tokenId={DONO} alvos={ALVOS} sistema={SISTEMA} aplicarLivre onPedir={pedir} />))
    clicar(raiz.querySelector<HTMLButtonElement>('button[aria-label="Ativar Olhar Artístico"]'))
    expect(html()).toMatchInlineSnapshot(`"6752160a/6162"`)
  })

  it('a lista do menu desenha o mesmo e abre o papel', () => {
    const noMenu: Passivas.PassivasNoMenu = { itens: PASSIVAS, tokenId: DONO, sistema: SISTEMA, onPedir: pedir }
    expect(estatico(<Passivas.ListaDePassivasDoMenu pips={null} carga={0} passivas={noMenu} alvos={ALVOS} onVoltar={() => undefined} />)).toMatchInlineSnapshot(`"bec18bf3/12298"`)
    expect(estatico(<Passivas.ListaDePassivasDoMenu pips={null} carga={1} passivas={{ ...noMenu, itens: [] }} alvos={[]} instantaneo esperando onVoltar={() => undefined} />)).toMatchInlineSnapshot(`"6a94baff/576"`)
    act(() => root.render(<Passivas.ListaDePassivasDoMenu pips={null} carga={0} passivas={noMenu} alvos={ALVOS} onVoltar={() => undefined} />))
    clicar(raiz.querySelectorAll<HTMLButtonElement>('.bt-vez__tiras button')[0] ?? null)
    expect(html()).toMatchInlineSnapshot(`"4f4dd6c1/4189"`)
  })
})
