import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { noPoligono } from '../../regras/interior/gradeDaSala'
import { AJUSTES_PADRAO } from '../../regras/interior/meusArranjos'
import { GRADE_DE_PROVA as G, retangulo, salaDeProva } from '../../regras/interior/salasDeProva.fixture'
import { modeloPeloNome } from '../../regras/interior/sugestao'
import { useMapStore } from '../../stores/mapStore'
import type { Drawing, Region, Wall } from '../../types/map'
import { ComodosDaCasa } from './ComodosDaCasa'
import { lembrarEscolha } from './escolhaLembrada'
import { EscolhaDoInterior } from './EscolhaDoInterior'

// O NOME DA SALA DIZ A SALA DO HOSPITAL (29/12/2026): "Sala de cirurgia" saía com oito leitos e nenhuma mesa de cirurgia, e o
// "Jardim do hospital", com dez leitos. Vale nos três caminhos da tela: o cartão, "Mobiliar a casa" e os cômodos achados.

const s = () => useMapStore.getState()
/** Os tipos dos móveis que estão dentro da região. */
const dentroDe = (r: Pick<Region, 'points'>): string[] => s().map.props.flatMap((p) => (p.mobilia !== undefined && noPoligono(p, r.points) ? [p.mobilia] : []))
const regiao = (id: string): Region => {
  const r = s().map.regions.find((x) => x.id === id)
  if (r === undefined) throw new Error(`sem a sala ${id}`)
  return r
}
const quantos = (tipos: readonly string[], tipo: string): number => tipos.filter((t) => t === tipo).length

let raiz: Root | null = null
const montar = (tela: ReactNode): void => {
  act(() => raiz?.unmount())
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => raiz?.render(tela))
}
const clicar = (achar: (b: HTMLButtonElement) => boolean): void => {
  const alvo = [...document.querySelectorAll('button')].find(achar)
  if (alvo === undefined) throw new Error(`sem o botão: ${[...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent).join(' | ')}`)
  act(() => alvo.click())
}
const noCartao = (nome: string) => (b: HTMLButtonElement): boolean => b.getAttribute('aria-label') === nome
const escrito = (texto: string) => (b: HTMLButtonElement): boolean => b.textContent === texto

// O jsdom não rola a tela, e a lista de versões rola até a marcada.
beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined
})
afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.replaceChildren()
})

it('o nome da sala escolhe a sala certa do Hospital, e o depósito e o jardim do hospital não viram enfermaria', async () => {
  const nomes = ['Depósito do hospital', 'Despensa da enfermaria', 'Porão do hospital', 'Celeiro do hospital', 'Jardim do hospital', 'Pátio da clínica', 'Sala de cirurgia', 'Centro cirúrgico']
  expect(nomes.map(modeloPeloNome)).toEqual(['deposito', 'deposito', 'deposito', 'paiol', 'quintal', 'quintal', 'hospital', 'hospital'])

  // "Mobiliar a casa": um prédio com seis salas, cada uma com a porta dela.
  const SALAS = [['Recepção do hospital', 8, 6], ['Sala de cirurgia', 6, 6], ['Consultório 1', 5, 5], ['Enfermaria', 6, 5], ['Consultório apertado', 3, 3], ['Cirurgia apertada', 3, 4]] as const
  const regions: Region[] = []
  const walls: Wall[] = []
  let x = 0
  SALAS.forEach(([nome, largura, altura], n) => {
    const { mapa } = salaDeProva({ nome, pontos: retangulo(largura, altura), portas: [{ aresta: 2, casa: 1 }] })
    const anda = x * G
    regions.push({ ...mapa.regions[0], id: `s${n}`, parentId: 'predio', points: mapa.regions[0].points.map((p) => ({ x: p.x + anda, y: p.y })) })
    walls.push(...mapa.walls.map((w) => ({ ...w, id: `s${n}-${w.id}`, x1: w.x1 + anda, x2: w.x2 + anda })))
    x += largura
  })
  const predio = { ...salaDeProva({ nome: 'Prédio', pontos: retangulo(x, 7), portas: [] }).mapa.regions[0], id: 'predio' }
  const mapa = { ...createEmptyMap('m', 'Hospital', x + 6, 12, G), regions: [predio, ...regions], walls }
  act(() => s().loadMap(mapa))
  lembrarEscolha({ epoca: 'moderno', padrao: 'medio', ajustes: AJUSTES_PADRAO })
  montar(<EscolhaDoInterior salaId="predio" onFechar={() => undefined} />)
  clicar(escrito('Mobiliar os 7 cômodos'))
  const [recepcao, cirurgia, consultorio, enfermaria, consultorioApertado, cirurgiaApertada] = SALAS.map((_, n) => dentroDe(regiao(`s${n}`)))
  expect([quantos(recepcao, 'balcaoDeAtendimento'), quantos(recepcao, 'leitoHospitalar')]).toEqual([1, 0])
  expect([quantos(cirurgia, 'mesaDeCirurgia'), quantos(cirurgia, 'leitoHospitalar')]).toEqual([1, 0])
  expect([quantos(consultorio, 'mesaComComputador'), quantos(consultorio, 'leitoHospitalar')]).toEqual([1, 1])
  expect(quantos(enfermaria, 'leitoHospitalar')).toBeGreaterThan(1)
  // A sala apertada ainda é a que o nome diz, com o que couber.
  expect([quantos(consultorioApertado, 'mesaComComputador'), quantos(consultorioApertado, 'leitoHospitalar') <= 1]).toEqual([1, true])
  expect([quantos(cirurgiaApertada, 'mesaDeCirurgia'), quantos(cirurgiaApertada, 'leitoHospitalar')]).toEqual([1, 0])

  // O cartão: no Medieval só há a Enfermaria; ao passar para o Moderno, a sala vira a que o nome diz.
  act(() => s().loadMap(mapa))
  lembrarEscolha({ epoca: 'medieval' })
  montar(<EscolhaDoInterior salaId="s1" onFechar={() => undefined} />)
  clicar(noCartao('Enfermaria'))
  expect(quantos(dentroDe(regiao('s1')), 'catre')).toBeGreaterThan(1)
  clicar(escrito('Moderno'))
  expect(quantos(dentroDe(regiao('s1')), 'mesaDeCirurgia')).toBe(1)
  // A versão clicada à mão vence o nome.
  clicar(noCartao('Básica'))
  expect([quantos(dentroDe(regiao('s1')), 'mesaDeCirurgia'), quantos(dentroDe(regiao('s1')), 'leitoHospitalar') > 1]).toEqual([0, true])

  // Os cômodos achados: o texto escrito no chão diz a sala, e o segundo consultório também é um consultório.
  const casa = salaDeProva({ nome: 'Casa', pontos: retangulo(12, 6), portas: [{ aresta: 2, casa: 2 }, { aresta: 2, casa: 8 }] })
  const meio: Wall = { id: 'meio', x1: 9 * G, y1: 2 * G, x2: 9 * G, y2: 8 * G, blocksLight: true, blocksMove: true, door: null }
  const texto = (id: string, cx: number): Drawing => ({ id, kind: 'text', x: cx * G, y: 5 * G, text: 'Consultório', color: '#000000', fontSize: 20 })
  act(() => s().loadMap({ ...createEmptyMap('m2', 'Casa', 20, 12, G), ...casa.mapa, walls: [...casa.mapa.walls, meio], drawings: [texto('t1', 6), texto('t2', 12)] }))
  lembrarEscolha({ epoca: 'moderno' })
  montar(<ComodosDaCasa lugar={{ tipo: 'sala', salaId: casa.salaId }} onFechar={() => undefined} />)
  clicar(escrito('Mobiliar os 2 cômodos'))
  for (let n = 0; n < 1500 && s().map.props.length === 0; n += 1) await act(() => new Promise((ir) => setTimeout(ir, 20)))
  const lados = [3, 9].map((c) => dentroDe({ points: retangulo(6, 6).map((p) => ({ x: (p.x + c) * G, y: (p.y + 2) * G })) }))
  expect(lados.map((l) => [quantos(l, 'mesaComComputador'), quantos(l, 'leitoHospitalar')])).toEqual([[1, 1], [1, 1]])
}, 240_000)
