import { beforeEach, describe, expect, it } from 'vitest'
import { comportaFechada } from '../lib/agua/comporta'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { AutomacaoDoAcionavel, Prop } from '../types/map'
import { acionarDoMestre } from './automacaoNoApp'

/**
 * O "ACIONAR AGORA" DO MESTRE (automação dos acionáveis, fatia d2): `acionarDoMestre` no mapa aberto, com um acionável
 * simples (a alavanca que fecha a comporta). A ida fecha, a volta abre, e cada uma é UM passo do Ctrl+Z do mestre.
 * A fatia (e) escreveu a função; esta é a primeira prova dela rodando.
 */

const s = () => useMapStore.getState()
const GRADE = 50
const LISTA: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ ligado: true, alvo: 'comporta', tipo: 'comporta', valor: 'fechar' }] }
const COMPORTA: Prop = { id: 'comporta', src: '', x: 550, y: 300, width: 100, height: 50, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta', playerLabel: 'Grande Comporta' }
const ALAVANCA: Prop = { id: 'alavanca', src: '', x: 300, y: 300, width: 50, height: 50, linkedMapPath: null, mobilia: 'alavancaDeParede', automacao: LISTA }
const ONDE = { acionavel: { tipo: 'objeto' as const, id: 'alavanca' } }
/** Fechada é a versão de fábrica (sem o campo); aberta, `'aberta'` (`lib/agua/comporta.ts`). */
const fechada = () => comportaFechada(s().map.props.find((p) => p.id === 'comporta') ?? {})
const puxada = () => s().map.props.find((p) => p.id === 'alavanca')?.automacao?.puxada

describe('acionarDoMestre: o "Acionar agora" do mestre', () => {
  beforeEach(() => {
    s().loadMap({ ...createEmptyMap('m', 'M', 20, 12, GRADE), props: [COMPORTA, ALAVANCA] })
  })

  it('a ida fecha a comporta e a volta a abre, cada uma um passo do Ctrl+Z; o Ctrl+Z devolve o mapa de antes', () => {
    const passosAntes = s().past.length
    const ida = acionarDoMestre(ONDE)
    expect(ida).not.toBeNull()
    expect(ida?.quantas).toBe(1)
    expect(fechada()).toBe(true)
    expect(puxada()).toBe(true)
    expect(s().past.length).toBe(passosAntes + 1)

    acionarDoMestre(ONDE)
    expect(fechada()).toBe(false)
    expect(puxada()).toBeUndefined()
    expect(s().past.length).toBe(passosAntes + 2)

    s().undo()
    expect(fechada()).toBe(true)
    expect(puxada()).toBe(true)
    s().undo()
    expect(fechada()).toBe(false)
    expect(puxada()).toBeUndefined()
  })

  it('sem lista, ou com o acionável que sumiu, não roda nada nem gasta passo', () => {
    const passosAntes = s().past.length
    expect(acionarDoMestre({ acionavel: { tipo: 'objeto', id: 'comporta' } })).toBeNull()
    expect(acionarDoMestre({ acionavel: { tipo: 'objeto', id: 'sumiu' } })).toBeNull()
    expect(s().past.length).toBe(passosAntes)
    expect(fechada()).toBe(false)
  })
})
