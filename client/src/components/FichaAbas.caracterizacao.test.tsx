/**
 * Caracterização da Fase 3 (arrumação 2026-12): prende o HTML que as abas da ficha desenham, lidas e em edição,
 * antes de partir o FichaAbas.tsx em módulos. Um cartão de cada aba do sistema, com os campos, atributo,
 * modificador e subcartão preenchidos, passa pela lista editável, pelo cartão editável e pelo cartão lido.
 * Se o snapshot mudar, a partição mudou o comportamento.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { kaelFera, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../lib/personagem'
import type { AbaDoSistema } from '../lib/sistemaDeRpg'
import { FichaDePersonagem } from './FichaDePersonagem'

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function valorDoCampo(aba: AbaDoSistema, indice: number): string {
  const campo = aba.campos[indice]
  if (campo.opcoes !== undefined && campo.opcoes.length > 0) return campo.opcoes[0]
  return `${campo.rotulo} ${indice + 1}`
}

/** Um cartão de id fixo (o snapshot não pode depender do id aleatório) com tudo o que a aba aceita. */
function cartaoCheio(aba: AbaDoSistema, sufixo: string): CartaoDaFicha {
  const atributo = SISTEMA_DO_LABORATORIO.atributos[0].id
  const sub = aba.subcartoes === undefined ? undefined : SISTEMA_DO_LABORATORIO.abas.find((outra) => outra.id === aba.subcartoes?.aba)
  return {
    id: `car-${aba.id}-${sufixo}`,
    nome: `${aba.item} ${sufixo}`,
    campos: Object.fromEntries(aba.campos.map((campo, indice) => [campo.id, valorDoCampo(aba, indice)])),
    extras: aba.extras === true ? [{ nome: 'Extra', valor: 'valor extra' }] : [],
    atributos: aba.atributos === true ? [atributo] : [],
    imagem: null,
    modificadores: aba.modificadores === true ? [{ atributo, delta: 5 }] : [],
    subcartoes: sub === undefined ? [] : [cartaoCheio(sub, `${sufixo}-sub`)],
  }
}

function fichaCheia(): Personagem {
  const base = kaelFera.ficha
  const abas: Record<string, CartaoDaFicha[]> = { ...base.abas }
  for (const aba of SISTEMA_DO_LABORATORIO.abas) abas[aba.id] = [...(abas[aba.id] ?? []), cartaoCheio(aba, 'a'), cartaoCheio(aba, 'b')]
  return { ...base, abas }
}

/** Os ids de personagem e de cartão do laboratório nascem aleatórios: o snapshot troca cada um por UUID. */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

/** O HTML de cada aba da ficha, na ordem das abas, depois de clicar nela. */
function htmlDeCadaAba(ficha: Personagem, editando: boolean): Record<string, string> {
  act(() => {
    root.render(<FichaDePersonagem personagem={ficha} sistema={SISTEMA_DO_LABORATORIO} editando={editando} onChange={() => {}} escolherImagem={async () => null} />)
  })
  const nomes = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).map((aba) => aba.textContent ?? '')
  const saida: Record<string, string> = {}
  for (const nome of nomes) {
    const aba = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((botao) => botao.textContent === nome)
    if (aba === undefined) throw new Error(`a aba ${nome} sumiu`)
    act(() => aba.click())
    saida[nome] = container.innerHTML.replace(UUID, 'UUID')
  }
  return saida
}

describe('FichaAbas: caracterização antes de partir o arquivo', () => {
  it('as abas lidas desenham o mesmo HTML', () => {
    expect(htmlDeCadaAba(fichaCheia(), false)).toMatchSnapshot()
  })

  it('as abas em edição desenham o mesmo HTML', () => {
    expect(htmlDeCadaAba(fichaCheia(), true)).toMatchSnapshot()
  })

  it('a ficha do laboratório sem os cartões cheios desenha o mesmo HTML, lida e em edição', () => {
    expect(htmlDeCadaAba(kaelFera.ficha, false)).toMatchSnapshot()
    expect(htmlDeCadaAba(kaelFera.ficha, true)).toMatchSnapshot()
  })
})
