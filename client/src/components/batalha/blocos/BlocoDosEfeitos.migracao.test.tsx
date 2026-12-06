/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md §8, Fechamento): no bloco "O que deixa", o editor apaga,
 * com o motivo, o que a leitura recusaria (`conferirEfeitos`), em vez de deixar o mestre marcar e só ouvir o "não" ao salvar.
 * - P4: "Sobe a Parte da forma" liga a Parte seguinte no lugar do golpe: não junta com dano nem com outro efeito.
 * - P9: o selo com dreno no fim da vez fica sozinho na técnica: o "+ Outro selo" apaga.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { jimboy, sistema } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import { mecanicaDoModelo } from '../../../lib/batalha/mecanica/modelos'
import { BlocoDosEfeitos } from './BlocoDosEfeitos'

const SOBE = 'Sobe a Parte da forma: liga a Parte seguinte do grupo'
const SELO_COM_DRENO = { tipo: 'selo', nome: 'Brasa Inventada', duracao: 2, natureza: 'debuff', drenoNoFimDaVez: { alvoSp: 5, donoSp: 5, donoHpPorcento: 0 } } as const

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

function montar(mecanica: MecanicaV1): void {
  const lugar = document.createElement('div')
  document.body.append(lugar)
  raiz = createRoot(lugar)
  act(() => raiz?.render(<BlocoDosEfeitos mecanica={mecanica} ficha={{ personagem: jimboy, sistema }} onChange={() => undefined} />))
}

/** A caixa pelo rótulo e o motivo escrito ao lado dela (vazio = livre). */
function caixa(rotulo: string): { apagada: boolean; motivo: string } {
  const label = Array.from(document.body.querySelectorAll('label')).find((candidato) => candidato.textContent?.trim() === rotulo)
  const entrada = label?.querySelector('input')
  if (label === undefined || entrada === null || entrada === undefined) throw new Error(`a caixa "${rotulo}" não está na tela`)
  return { apagada: entrada.disabled, motivo: label.parentElement?.querySelector('.lb-field__hint')?.textContent ?? '' }
}

function botao(comeco: string): HTMLButtonElement {
  const achado = Array.from(document.body.querySelectorAll('button')).find((candidato) => candidato.textContent?.trim().startsWith(comeco) === true)
  if (achado === undefined) throw new Error(`botão "${comeco}" não está na tela`)
  return achado
}

const golpe = (): MecanicaV1 => mecanicaDoModelo('golpe', sistema)
function semDano(mecanica: MecanicaV1): MecanicaV1 {
  const { dano: _semDano, ...sem } = mecanica
  return sem
}

describe('migração das habilidades: o bloco "O que deixa" apaga o que a leitura recusaria', () => {
  it('P4: "Sobe a Parte" fica livre só sem dano e sem outro efeito, e diz por quê', () => {
    const vistos = [golpe(), { ...semDano(golpe()), efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 1, natureza: 'debuff' } as const] }, semDano(golpe())].map((mecanica) => {
      montar(mecanica)
      const visto = caixa(SOBE)
      act(() => raiz?.unmount())
      return { apagada: visto.apagada, comMotivo: visto.motivo !== '' }
    })
    expect(vistos).toEqual([
      { apagada: true, comMotivo: true },
      { apagada: true, comMotivo: true },
      { apagada: false, comMotivo: false },
    ])
  })

  it('P9: com o dreno no fim da vez num selo, o "+ Outro selo" apaga e diz por quê; sem o dreno, fica livre', () => {
    montar({ ...golpe(), efeitos: [SELO_COM_DRENO] })
    const comDreno = botao('+ Outro selo')
    const visto = { apagado: comDreno.disabled, titulo: comDreno.title }
    act(() => raiz?.unmount())
    const { drenoNoFimDaVez: _semDreno, ...seloSemDreno } = SELO_COM_DRENO
    montar({ ...golpe(), efeitos: [seloSemDreno] })
    expect([visto.apagado, visto.titulo.includes('dreno'), botao('+ Outro selo').disabled]).toEqual([true, true, false])
  })
})
