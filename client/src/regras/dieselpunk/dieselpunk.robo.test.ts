import { describe, expect, it } from 'vitest'
import { luzDoObjeto } from '../../lib/luzDoFogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData, Prop } from '../../types/map'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, ESTADOS_DO_LUGAR, TAMANHOS_DO_LUGAR, TIPOS_DO_DIESELPUNK, type EscolhasDoLugar, type TipoDoDieselpunk } from '../../types/mapa/lugares'
import { comOLugar, foiMexido, refeito } from '../lugares/montar'
import { chaosQueSomem, defeitos, GRADE, mapaDoMestre } from '../lugares/roboDosLugares.testkit'
import { comAQuadra } from './quadra'

/**
 * O ROBÔ DOS LUGARES DO DIESELPUNK: 60 sementes por lugar, com o tamanho, a entrada, o estado e as chaminés rodando juntos. Nada do mestre muda;
 * nenhuma peça que barra nasce em outra nem numa parede; a placa, as máquinas que dão nome ao lugar e as chaminés pedidas nascem todas; parado ou
 * em ruína, nada dele acende; mudar uma escolha não tira o trem que o mestre pôs na linha dele; a ficha vai da entrada a cada ponto de visita de cada andar, por porta e escada; e tirar
 * o lugar devolve o mapa. Um lugar ao lado do outro não some com o chão dele. Em 1 de cada 6, o mapa salvo e aberto não parece mexido, e cada mudança do mestre conta.
 */

const SEMENTES = 60

/** Sem isto o lugar não é ele. */
const SEMPRE_TEM: Readonly<Record<TipoDoDieselpunk, readonly NonNullable<Prop['mobilia']>[]>> = {
  fabricaDeMotores: ['prensaHidraulica', 'esteiraDeCarga', 'fornoDeFundicao', 'ponteRolante', 'chamineDeFabrica'],
  usina: ['torreDeResfriamento', 'turbogerador', 'caldeiraColossal', 'mesaDeComando', 'chamineDeFabrica'],
  refinaria: ['bombaDePetroleo', 'tanqueDeCombustivel', 'destiladorIndustrial', 'chamineDeFabrica'],
  estacaoDeManobra: ['conteiner', 'guaritaDePedra', 'relogioDePonto', 'guinchoDeMotor'],
  arranhaCeu: ['estatua', 'balcaoDeAtendimento', 'cofre'],
  bunker: ['canhaoDeCasamata', 'holofoteDeVigia', 'tanqueDeGuerra', 'beliche', 'mesaDeMapas'],
}
const TREM_DO_MESTRE = 'trem-do-mestre'

/** O que falta no lugar que acabou de nascer. */
function faltas({ map, lugar }: NonNullable<ReturnType<typeof comOLugar>>, { tipo, chamines, estado, hora }: EscolhasDoLugar): string[] {
  const erros: string[] = []
  const ids = new Set(lugar.pecas.map((p) => p.id))
  const props = map.props.filter((p) => ids.has(p.id))
  const chaminesPostas = props.filter((p) => p.mobilia === 'chamineDeFabrica').length
  if (chamines !== undefined && chaminesPostas !== chamines) erros.push(`${chamines} chaminés pedidas, ${chaminesPostas} postas`)
  for (const peca of SEMPRE_TEM[tipo as TipoDoDieselpunk]) if (!props.some((p) => p.mobilia === peca)) erros.push(`nasceu sem ${peca}`)
  if (!props.some((p) => p.id === lugar.placa && (p.luminoso?.texto ?? '') !== '')) erros.push('nasceu sem o nome na placa')
  if (estado !== 'funcionando') for (const p of props) if (luzDoObjeto(p) !== null) erros.push(`${p.mobilia} aceso`)
  const linha = lugar.pecas.find((p) => p.tipo === 'trilho')
  if (linha === undefined) return erros
  const comTrem: MapData = { ...map, trens: [...(map.trens ?? []), { id: TREM_DO_MESTRE, trilho: linha.id, pos: 0.5, sentido: 1, vagoes: [{ id: 'locomotiva-do-mestre', tipo: 'diesel' }], velocidade: 4 }] }
  let n = 0
  const outraHora = refeito(comTrem, lugar.id, { hora: hora === 'dia' ? 'noite' : 'dia' }, () => `outra-${(n += 1)}`)?.map
  if (outraHora?.trens?.some((t) => t.id === TREM_DO_MESTRE && outraHora.trilhos?.some((l) => l.id === t.trilho)) !== true) erros.push('mudar a hora tirou o trem do mestre')
  return erros
}

describe('os lugares do dieselpunk', () => {
  it('cabem, deixam a ficha chegar a todo andar e saem sem rastro, em 60 sementes por lugar', { timeout: 180_000 }, () => {
    const mestre = mapaDoMestre()
    const ruins: string[] = []
    for (const tipo of TIPOS_DO_DIESELPUNK) {
      for (let s = 0; s < SEMENTES; s += 1) {
        const escolhas: EscolhasDoLugar = {
          tipo, semente: 97 * s + 5, tamanho: TAMANHOS_DO_LUGAR[s % 3], cor: CORES_DO_LUGAR[s % 6], entrada: ENTRADAS_DO_LUGAR[s % 4], gente: 'media',
          estado: ESTADOS_DO_LUGAR[Math.floor(s / 3) % 3], hora: s % 2 === 0 ? 'dia' : 'noite', ...(s % 7 === 0 ? {} : { chamines: s % 7 }),
        }
        for (const erro of defeitos(mestre, escolhas, s % 6 === 0, faltas)) ruins.push(`${tipo} ${escolhas.tamanho} ${escolhas.estado} semente ${escolhas.semente} entrada ${escolhas.entrada}: ${erro}`)
      }
    }
    // Os seis, dois a dois, no mesmo mapa.
    for (const primeiro of TIPOS_DO_DIESELPUNK) {
      for (const segundo of TIPOS_DO_DIESELPUNK) {
        let n = 0
        const juntos = [primeiro, segundo].reduce((map, tipo, i) => comOLugar(map, 0, { tipo, semente: 7, tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'nenhuma' }, { em: [1 + i * 65, 1] }, () => `par-${(n += 1)}`)?.map ?? map, createEmptyMap('par', 'Par', 130, 60, GRADE))
        for (const erro of chaosQueSomem(juntos)) ruins.push(`${primeiro} e depois ${segundo}: ${erro}`)
      }
    }
    expect(ruins).toEqual([])
  })

  it('a quadra inteira nasce com os lugares e o trem, só acende os postes de noite e volta igual do disco', () => {
    for (const hora of ['dia', 'noite'] as const) {
      let n = 0
      const { map } = comAQuadra(createEmptyMap('quadra', 'Quadra', 70, 50, GRADE), 0, hora, () => `q-${(n += 1)}`)
      expect(map.lugares?.map((l) => l.tipo), hora).toEqual(['fabricaDeMotores', 'arranhaCeu'])
      expect(map.trens, hora).toHaveLength(1)
      expect(chaosQueSomem(map), hora).toEqual([])
      const postes = map.props.filter((p) => p.mobilia === 'lampiao')
      expect(postes.length, hora).toBeGreaterThan(4)
      expect(postes.filter((p) => (luzDoObjeto(p) !== null) !== (hora === 'noite')), hora).toEqual([])
      const aberto = deserializeMap(serializeMap(map))
      expect(aberto.props, hora).toEqual(map.props)
      expect(aberto.lugares?.filter((l) => foiMexido(aberto, l)), hora).toEqual([])
    }
  })
})
