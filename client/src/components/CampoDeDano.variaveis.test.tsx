/**
 * L4 do laboratório ("Ficou da 9b-FOR" (b), FOR 3, docs/design/laboratorio-de-mecanicas/PLANO.md §6): o teclado do campo
 * da fórmula traz as variáveis da batalha ("Vida que falta", "SP", "Escudo", "do alvo") e os acumuladores da ficha pelo
 * nome, além dos atributos. Um clique em "Vida que falta" e outro em "do alvo" escrevem "Vida que falta do alvo". 1 teste.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { CAMPO_DO_DANO } from '../lib/batalha/formula'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../lib/batalha/requisitos/modelo'
import { cleriga, comAs, SISTEMA_DO_LABORATORIO, tecnica } from '../lib/laboratorio/personas.testkit'
import type { CartaoDaFicha } from '../lib/personagem'
import { CampoDeDano } from './CampoDeDano'

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O DOM de teste não insere pelo histórico: a tecla cai no caminho de troca do texto (o mesmo resultado).
  Reflect.set(document, 'execCommand', () => false)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

const FE: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: 'acu_fe', nome: 'Fé', maximo: 5, sobe: [{ quando: 'acerta', quanto: 1 }], desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' } }

describe('o teclado da fórmula (L4, 9b-FOR (b))', () => {
  it('traz "Vida que falta", "SP", "Escudo", "do alvo" e a Fé da ficha, e as teclas escrevem "Vida que falta do alvo"', () => {
    const oracao: CartaoDaFicha = { ...tecnica('Oração', cleriga.ficha, (golpe): MecanicaV1 => ({ ...golpe, custos: [] })), acumulador: { ...FE } }
    const ficha = comAs(cleriga.ficha, [oracao])
    let cartao: CartaoDaFicha = { ...oracao, campos: { ...oracao.campos, [CAMPO_DO_DANO]: '' } }
    const elemento = document.createElement('div')
    document.body.append(elemento)
    raiz = createRoot(elemento)
    const desenhar = (): void => {
      act(() =>
        raiz?.render(
          <CampoDeDano rotulo="Dano" campoId={CAMPO_DO_DANO} cartao={cartao} personagem={ficha} sistema={SISTEMA_DO_LABORATORIO} semDanoDaArma ehArma={false} semModo onChange={(novo) => {
            cartao = novo
            desenhar()
          }} />,
        ),
      )
    }
    desenhar()
    const tecla = (rotulo: string): HTMLButtonElement | undefined => [...elemento.querySelectorAll('button')].find((botao) => botao.textContent?.trim() === rotulo)
    const presentes = ['Vida que falta', 'SP', 'Escudo', 'do alvo', 'Fé'].map((rotulo) => tecla(rotulo) !== undefined)
    act(() => tecla('Vida que falta')?.click())
    act(() => tecla('do alvo')?.click())
    expect({ presentes, texto: cartao.campos[CAMPO_DO_DANO] }).toEqual({ presentes: [true, true, true, true, true], texto: 'Vida que falta do alvo' })
  })
})
