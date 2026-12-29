import { describe, expect, it } from 'vitest'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { comAparenciaDoMovel } from '../doMobilia/mudancasDoMovel'
import { filterMapForPlayer } from '../fogFilter'
import { fogoAcendeLuz, LUZ_DOS_OBJETOS, luzDoObjeto } from '../luzDoFogo'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { criarMovel } from '../mobilia'
import { EFEITOS_DA_PECA } from './doEfeito/tabela'
import { efeitosEmVigor, FORCA_DO_EFEITO, vezesDoGiro, VELOCIDADE_DO_GIRO } from './efeitosDaPeca'
import { TIPOS_MOBILIA } from './tipos'
import { versoesDoMovel } from './versoes'

/**
 * OS EFEITOS DA MÁQUINA (29/12/2026): sem mexer na ficha a peça é a de sempre, o que o mestre mudou volta igual do arquivo, o torto some, e a
 * jogadora recebe só o que mudou, sem a peça secreta e sem a luz da fornalha apagada.
 */

const GRADE = 40
const casa = (props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Casa de máquinas', 800, 800, GRADE), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 400, y: 480, size: 1, image: null }], props })
const dela = (props: Prop[]): Prop[] => filterMapForPlayer(casa(props), 'p1', { p1: ['ana'] }, 700).map.props
const peca = (tipo: TipoMobilia): Prop => criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)
const gravado = (mapa: MapData): unknown => JSON.parse(serializeMap(mapa)).versaoDoFormato
const voltou = (prop: unknown): Prop => deserializeMap(JSON.stringify({ ...JSON.parse(serializeMap(casa([]))), props: [prop] })).props[0]

describe('os efeitos da máquina (29/12/2026)', () => {
  it('sem mexer na ficha, toda peça com efeito nasce ligada, na velocidade e na luz de fábrica, e o mapa não sobe de formato', () => {
    const comEfeito = TIPOS_MOBILIA.filter((tipo) => EFEITOS_DA_PECA[tipo] !== undefined)
    expect(comEfeito.length).toBeGreaterThan(25)
    for (const tipo of comEfeito) {
      const prop = peca(tipo)
      expect(prop.efeitos, tipo).toBeUndefined()
      // Toda versão da tabela existe no catálogo: um id errado deixaria a máquina sem chave.
      const ids = versoesDoMovel(tipo)?.opcoes.map((opcao) => opcao.id) ?? []
      for (const versao of Object.keys(EFEITOS_DA_PECA[tipo] ?? {})) expect(ids, tipo).toContain(versao)
      for (const { nome, ligado, valor, aoContrario } of efeitosEmVigor(prop)) {
        expect([ligado, valor, aoContrario], `${tipo}: ${nome}`).toEqual([true, nome === 'giro' ? VELOCIDADE_DO_GIRO.padrao : FORCA_DO_EFEITO.padrao, false])
      }
    }
    expect(luzDoObjeto(peca('caldeiraDeFornalha'))).toBe(LUZ_DOS_OBJETOS.caldeiraDeFornalha)
    expect(gravado(casa([peca('engrenagem'), peca('caldeiraAVapor')])), 'o mapa de antes grava o formato de antes').toBeUndefined()
  })

  it('a velocidade, o sentido, a força e a chave voltam iguais no formato 43; o torto some e o fora da faixa fica na beira dela', () => {
    const motor = comAparenciaDoMovel(peca('motorAVapor'), { efeitos: { giro: { valor: 2, aoContrario: true }, vapor: { desligado: true } } })
    expect(motor.efeitos).toEqual({ giro: { valor: 2, aoContrario: true }, vapor: { desligado: true } })
    expect(vezesDoGiro(motor)).toBe(-2)
    expect(gravado(casa([motor]))).toBe(43)
    expect(deserializeMap(serializeMap(casa([motor]))).props[0].efeitos).toEqual(motor.efeitos)
    // Mudar um não mexe no outro, e voltar tudo ao de fábrica apaga o campo.
    const semVapor = comAparenciaDoMovel(motor, { efeitos: { giro: { valor: VELOCIDADE_DO_GIRO.padrao, aoContrario: false } } })
    expect(semVapor.efeitos).toEqual({ vapor: { desligado: true } })
    expect(comAparenciaDoMovel(semVapor, { efeitos: { vapor: { desligado: false } } }).efeitos).toBeUndefined()

    expect(voltou({ ...peca('motorAVapor'), efeitos: { giro: { valor: 99, aoContrario: 'sim' }, vapor: 'muito', fornalha: { desligado: true }, inventado: { valor: 1 } } }).efeitos).toEqual({ giro: { valor: VELOCIDADE_DO_GIRO.maximo } })
    expect(voltou({ ...peca('mesa'), efeitos: { giro: { desligado: true } } }).efeitos, 'a mesa não gira').toBeUndefined()
  })

  it('a jogadora recebe só o que o mestre mudou; a peça secreta não chega, e a fornalha apagada não ilumina', () => {
    const caldeira = peca('caldeiraDeFornalha')
    const apagada = comAparenciaDoMovel(caldeira, { efeitos: { fornalha: { desligado: true } } })
    const [acesaDela] = dela([caldeira])
    const [apagadaDela] = dela([apagada])
    expect(acesaDela.efeitos).toBeUndefined()
    expect(apagadaDela.efeitos).toEqual({ fornalha: { desligado: true } })
    expect([fogoAcendeLuz(acesaDela), fogoAcendeLuz(apagadaDela)]).toEqual([true, false])
    // Só a fumaça desligada não apaga o fogo, e a fornalha fraca clareia menos.
    expect(luzDoObjeto(comAparenciaDoMovel(caldeira, { efeitos: { fumaca: { desligado: true } } }))).toEqual(luzDoObjeto(caldeira))
    const fraca = luzDoObjeto(comAparenciaDoMovel(caldeira, { efeitos: { fornalha: { valor: 0.3 } } }))
    expect(fraca?.forca ?? 0).toBeLessThan(luzDoObjeto(caldeira)?.forca ?? 0)
    expect(dela([{ ...apagada, secret: true }, { ...peca('motorAVapor'), secret: true }])).toEqual([])
  })
})
