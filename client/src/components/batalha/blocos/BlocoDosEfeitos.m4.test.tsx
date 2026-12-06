/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, rodada 2, M4; pendência P11 do §8): a passiva sem
 * efeito escondia a linha Efeitos, e a caixa do reforço do dono só aparecia com um selo já posto. Agora a linha aparece em
 * toda passiva, e a caixa do reforço vem desde o início: marcar cria o selo junto, com o dano a mais. Ficha inventada.
 */
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { jimboy, sistema } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import { mecanicaDoModelo, trocarUso } from '../../../lib/batalha/mecanica/modelos'
import { semGolpeNaTela } from '../editor/linhas/LinhaDaAcao'
import { efeitosNaTela } from '../editor/linhas/LinhaDosEfeitos'
import { BlocoDosEfeitos } from './BlocoDosEfeitos'

const REFORCO = 'Todo golpe do dono em quem tem o selo soma dano'

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

function Bancada({ inicial, vistos }: { inicial: MecanicaV1; vistos: MecanicaV1[] }) {
  const [mecanica, setMecanica] = useState(inicial)
  return (
    <BlocoDosEfeitos
      mecanica={mecanica}
      ficha={{ personagem: jimboy, sistema }}
      onChange={(nova) => {
        vistos.push(nova)
        setMecanica(nova)
      }}
    />
  )
}

const caixas = (rotulo: string) => Array.from(document.querySelectorAll('label')).filter((label) => label.textContent?.trim() === rotulo)

const passiva = (): MecanicaV1 => trocarUso(mecanicaDoModelo('golpe', sistema), 'passiva')

describe('migração das habilidades M4 (P11): o reforço do dono na passiva sem selo', () => {
  it('a linha Efeitos aparece na passiva sem efeito', () => {
    const sem = passiva()
    expect([sem.efeitos.length, semGolpeNaTela(sem), efeitosNaTela(sem, semGolpeNaTela(sem))]).toEqual([0, true, true])
  })

  it('a caixa do reforço vem desde o início e, marcada, cria o selo com o dano a mais (uma caixa só, depois, no selo)', () => {
    const vistos: MecanicaV1[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    raiz = createRoot(lugar)
    act(() => raiz?.render(<Bancada inicial={passiva()} vistos={vistos} />))
    const antes = caixas(REFORCO)
    const entrada = antes[0]?.querySelector('input')
    if (entrada === null || entrada === undefined) throw new Error(`a caixa "${REFORCO}" não está na tela da passiva sem selo`)
    act(() => entrada.click())
    const selo = vistos.at(-1)?.efeitos.find((efeito) => efeito.tipo === 'selo')
    const depois = caixas(REFORCO).map((label) => label.querySelector('input')?.checked)
    expect([antes.length, selo?.tipo === 'selo' ? selo.danoDoDonoContra : undefined, selo?.tipo === 'selo' ? selo.em : 'sem selo', depois]).toEqual([1, 20, undefined, [true]])
  })
})
