/**
 * AVISO DE QUE DÁ PARA USAR (23/12/2026, `regras/avisoDeUso.ts`), no app do mestre: o uso de um JOGADOR apaga o aviso que
 * some depois de usado, por qualquer caminho (a lista, o mundo que muda, a alavanca de porta), e o Desfazer o devolve. O
 * "Acionar agora" do mestre não é um uso, e a peça sem aviso não ganha marca nenhuma.
 */
import { beforeEach, expect, it } from 'vitest'
import { criarMotorDoMundoQueMuda } from '../net/motorDoMundoQueMuda'
import { hostPlayerChanges } from '../net/playerChanges'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { avisoDaPeca, contaDosAvisos } from '../regras/avisoDeUso'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import type { AutomacaoDoAcionavel, MapData, Prop } from '../types/map'
import { acionarDoMestre, automacaoNoApp } from './automacaoNoApp'

const LISTA: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'repete', travaS: 0, efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'Algo range.' }] }
const objeto = (id: string, resto: Partial<Prop>): Prop => ({ id, src: '', x: 100, y: 100, width: 40, height: 40, linkedMapPath: null, mobilia: 'alavancaDeParede', ...resto })
const quem = { playerId: 'p-ana', playerName: 'Ana' }

function cena(): MapData {
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    avisosDeUso: { jeito: 'ambos', someDepois: true },
    walls: [{ id: 'porta', x1: 0, y1: 0, x2: 40, y2: 0, blocksLight: true, blocksMove: true, door: { open: false, locked: false, kind: 'normal' } }],
    props: [
      objeto('daLista', { automacao: LISTA }),
      objeto('doMundo', { mudaOMundo: { estadoId: 'energia', valor: 'Desligada', perguntar: false, deNovo: 'volta' } }),
      objeto('calada', { automacao: LISTA, avisoDeUso: { jeito: 'nada' } }),
      objeto('semSumir', { automacao: LISTA, avisoDeUso: { jeito: 'seta' } }),
    ],
    pins: [{ ...buildPin('alav', { x: 200, y: 200 }, 'alavanca'), portaLigada: 'porta' }],
  }
}

/** As peças que mostram o aviso agora. */
function comAviso(): string[] {
  const { map } = useMapStore.getState()
  return [
    ...map.props.filter((peca) => avisoDaPeca({ tipo: 'objeto', peca }, map.avisosDeUso) !== null),
    ...map.pins.filter((peca) => avisoDaPeca({ tipo: 'pino', peca }, map.avisosDeUso) !== null),
  ].map((peca) => peca.id)
}

beforeEach(() => {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(cena())
})

it('o uso do jogador apaga o aviso, o Desfazer devolve, e o do mestre não conta', () => {
  const TODAS = ['daLista', 'doMundo', 'semSumir', 'alav']
  const tocar = (id: string) => automacaoNoApp.rodarAutomacao?.({ origem: { tipo: 'objeto', id }, aprovar: false, ...quem }, new Set(), () => {})
  expect(comAviso()).toEqual(TODAS)

  expect(acionarDoMestre({ acionavel: { tipo: 'objeto', id: 'daLista' } }, { aoRodar: () => {} })).not.toBeNull()
  expect(comAviso(), 'o "Acionar agora" do mestre').toEqual(TODAS)

  const feita = tocar('daLista')
  expect(comAviso()).toEqual(['doMundo', 'semSumir', 'alav'])
  const repetida = tocar('daLista')
  repetida?.desfazer()
  expect(comAviso(), 'desfazer o segundo uso não apaga o primeiro').toEqual(['doMundo', 'semSumir', 'alav'])
  feita?.desfazer()
  expect(comAviso()).toEqual(TODAS)

  tocar('calada')
  tocar('semSumir')
  expect(useMapStore.getState().map.props.filter((p) => p.avisoUsado !== undefined), 'quem não some não ganha marca').toEqual([])

  const motor = criarMotorDoMundoQueMuda({
    mapaDaCena: () => useMapStore.getState().map,
    estados: () => [{ id: 'energia', nome: 'Energia', valores: ['Ligada', 'Desligada'], atual: 'Ligada' }],
    trocarEstado: () => true,
    gravarMapa: (_cena, transform) => useMapStore.getState().applyPlayerChange(transform),
    cenasDaConta: () => [],
  })
  const mudanca = motor.mudarOMundo({ origem: { tipo: 'objeto', id: 'doMundo' }, ...quem }, new Set())
  expect(comAviso()).toEqual(['daLista', 'semSumir', 'alav'])
  if (mudanca !== null) motor.desfazerMudancaDoMundo(mudanca, new Set())
  expect(comAviso()).toEqual(TODAS)

  hostPlayerChanges.applyUsoDoAviso('alav')
  expect(comAviso()).toEqual(['daLista', 'doMundo', 'semSumir'])
  useMapStore.getState().mostrarAvisoDeNovo()
  expect(comAviso()).toEqual(TODAS)
})

it('a cópia de uma peça já usada nasce avisando, a recortada continua usada, e a conta da Cena só tem quem avisa', () => {
  const loja = () => useMapStore.getState()
  const usar = (id: string) => automacaoNoApp.rodarAutomacao?.({ origem: { tipo: 'objeto', id }, aprovar: false, ...quem }, new Set(), () => {})
  loja().loadMap({ ...cena(), props: [...cena().props, objeto('secreta', { automacao: LISTA, secret: true }), objeto('oculta', { automacao: LISTA, hidden: true })] })
  const deAntes = new Set([...loja().map.props, ...loja().map.pins].map((peca) => peca.id))
  const copiasComAviso = () => comAviso().filter((id) => !deAntes.has(id))
  expect(contaDosAvisos(loja().map), 'fora da conta: a secreta, a oculta e a que diz "Nada"').toEqual({ comEvento: 7, valem: 4, usados: 0 })

  usar('daLista')
  hostPlayerChanges.applyUsoDoAviso('alav')
  expect(contaDosAvisos(loja().map)).toEqual({ comEvento: 7, valem: 4, usados: 2 })
  loja().setSelection([{ kind: 'prop', id: 'daLista' }, { kind: 'pin', id: 'alav' }])
  loja().duplicateSelected()
  expect(copiasComAviso(), 'Ctrl+D: as duas cópias avisam').toHaveLength(2)

  loja().setSelection([{ kind: 'prop', id: 'daLista' }])
  loja().cutSelected()
  loja().pasteClipboardAt({ x: 400, y: 400 })
  expect(copiasComAviso(), 'a recortada é a mesma peça, já usada').toHaveLength(2)
  loja().pasteClipboardAt({ x: 600, y: 600 })
  expect(copiasComAviso(), 'a colada de novo já é uma cópia').toHaveLength(3)

  const [copia] = copiasComAviso()
  usar(copia)
  expect(copiasComAviso()).toHaveLength(2)
  loja().colarAutomacao({ tipo: 'objeto', id: copia }, LISTA)
  expect(copiasComAviso(), 'a ligação colada é um evento novo').toHaveLength(3)
})
