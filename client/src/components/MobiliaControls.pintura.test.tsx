import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { criarMovel, ROTULO_MOBILIA } from '../lib/mobilia'
import { acharObjetos } from '../lib/mobilia/doGrupoDoObjeto/busca'
import { partesDaEscolha } from '../lib/mobilia/doGrupoDoObjeto/grupoPorTipo'
import { TIPOS_MOBILIA } from '../lib/mobilia/tipos'
import { useMapStore } from '../stores/mapStore'
import type { Prop, TipoMobilia } from '../types/map'
import { MobiliaControls } from './MobiliaControls'

/**
 * "SUA COR" NA FICHA DO OBJETO QUE PINTA (25/12/2026): o seletor do navegador manda uma cor por movimento; o arrasto
 * inteiro é um Ctrl+Z só, uma tinta de cada vez, e a cor pronta continua um passo por clique.
 */
const poste: Prop = criarMovel('posteDeFio', { x: 100, y: 100 }, 50, 'poste')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  useMapStore.setState({ map: { ...useMapStore.getState().map, props: [poste] }, selection: [], past: [], future: [] })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
})

/** A ficha ligada à loja de verdade: cada mudança redesenha, como no painel. */
function Ficha() {
  const prop = useMapStore((estado) => estado.map.props[0])
  const mudar = useMapStore((estado) => estado.setAparenciaDoMovel)
  const nada = (): void => {}
  return <MobiliaControls parte="aparencia" prop={prop} onTipoChange={nada} onVistaChange={nada} onFormaChange={nada} onAparenciaChange={mudar} />
}

function seletorDe(rotulo: string): HTMLInputElement {
  const campo = [...container.querySelectorAll('label')].find((l) => l.textContent === rotulo)?.htmlFor ?? ''
  const seletor = document.getElementById(campo)
  if (!(seletor instanceof HTMLInputElement)) throw new Error(`sem o seletor ${rotulo}`)
  return seletor
}

/** O que o navegador manda quando o seletor fecha: um `change` só, depois de todos os `input`. */
function fecharSeletor(rotulo: string): void {
  act(() => {
    seletorDe(rotulo).dispatchEvent(new Event('change', { bubbles: true }))
  })
}

function arrastarCor(rotulo: string, cores: readonly string[]): void {
  const seletor = seletorDe(rotulo)
  const gravar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  for (const cor of cores) {
    act(() => {
      gravar?.call(seletor, cor)
      seletor.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
}

const tintas = () => useMapStore.getState().map.props.map((p) => [p.mobiliaCor, p.mobiliaCorDaLinha])

describe('"Sua cor" na ficha', () => {
  it('arrastar o Corpo e depois a Faixa são dois passos: cada Ctrl+Z tira uma tinta inteira', () => {
    act(() => root.render(<Ficha />))
    arrastarCor('Corpo', ['#102030', '#203040', '#304050'])
    arrastarCor('Faixa', ['#aa0000', '#bb0000'])
    expect(tintas()).toEqual([['#304050', '#bb0000']])
    expect(useMapStore.getState().past).toHaveLength(2)

    act(() => useMapStore.getState().undo())
    expect(tintas()).toEqual([['#304050', undefined]])
    act(() => useMapStore.getState().undo())
    expect(useMapStore.getState().map.props).toEqual([poste])
  })

  it('escolher o Corpo duas vezes, fechando o seletor no meio, são dois passos: o 1º Ctrl+Z devolve a primeira cor', () => {
    act(() => root.render(<Ficha />))
    arrastarCor('Corpo', ['#102030', '#203040'])
    fecharSeletor('Corpo')
    arrastarCor('Corpo', ['#705060', '#807060'])
    fecharSeletor('Corpo')
    expect(tintas()).toEqual([['#807060', undefined]])

    act(() => useMapStore.getState().undo())
    expect(tintas()).toEqual([['#203040', undefined]])
    act(() => useMapStore.getState().undo())
    expect(useMapStore.getState().map.props).toEqual([poste])
  })
})

describe('o prato de sinal e o mastro com bandeira da Marinha', () => {
  const NOVOS: readonly TipoMobilia[] = ['pratoDeSinal', 'mastroComBandeiraDaMarinha']

  it('aparecem no grupo Marinha e na busca, e a ficha deles abre com a Cor em Branco e azul', () => {
    const itens = partesDaEscolha(TIPOS_MOBILIA).flatMap(({ titulo, tipos }) => tipos.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: titulo })))
    expect(itens.filter(({ grupo, tipo }) => grupo === 'Marinha' && NOVOS.includes(tipo)).map(({ rotulo }) => rotulo)).toEqual(['Prato de sinal', 'Mastro com bandeira da Marinha'])
    expect(acharObjetos(itens, 'antena parabólica').map(({ tipo }) => tipo)).toContain('pratoDeSinal')
    expect(acharObjetos(itens, 'bandeira').map(({ tipo }) => tipo)).toContain('mastroComBandeiraDaMarinha')
    for (const tipo of NOVOS) {
      act(() => useMapStore.setState({ map: { ...useMapStore.getState().map, props: [criarMovel(tipo, { x: 100, y: 100 }, 50, tipo)] } }))
      act(() => root.render(<Ficha />))
      const cores = [...container.querySelectorAll('[role="radiogroup"] [role="radio"]')]
      expect(cores.filter((cor) => cor.getAttribute('aria-checked') === 'true').map((cor) => cor.getAttribute('aria-label')), tipo).toEqual(['Branco e azul'])
    }
  })
})
