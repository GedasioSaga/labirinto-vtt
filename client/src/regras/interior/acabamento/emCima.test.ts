import { describe, expect, it } from 'vitest'
import type { MapData, Prop } from '../../../types/map'
import { createEmptyMap } from '../../../lib/mapFactory'
import { ficaEmCima } from '../../../lib/doMobilia/catalogo'
import { posicaoValida, type RetanguloGirado } from '../../posicaoValida'
import { mobiliarSala } from '../aplicar'
import { MODELOS_DE_INTERIOR } from '../modelos'
import { ACABAMENTO_PADRAO } from '../meusArranjos'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../salasDeProva.fixture'
import { dentroDoTampo, ehMovelDeApoio, naPegada, tampoNoMundo } from './superficies'

/*
 * ACEITE DO ITEM 15 (22/12/2026): "Mesa, estante, bancada e balcão saem com coisas em cima nos 15 modelos, sem nada
 * pendurado para fora." 15 modelos, 3 tamanhos, 40 sementes, nas duas épocas e nas três quantidades.
 */

const SEMENTES = 40
/** A sala média de cada modelo, em casas; as outras duas são 0,8 e 1,4 dela. */
const MEDIA: Readonly<Record<string, readonly [number, number]>> = {
  quarto: [6, 5], salaDeEstar: [7, 5], cozinha: [6, 5], banheiro: [4, 3], taverna: [18, 12], loja: [6, 5], ferraria: [7, 6], escritorio: [6, 5],
  delegacia: [7, 6], cela: [4, 3], templo: [8, 10], deposito: [6, 5], estabulo: [8, 6], paiol: [6, 6], quintal: [8, 6],
}
const QUANTIDADES = ['pouca', 'media', 'cheia'] as const

const pegada = (p: Prop): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 })

function salaMobiliada(modeloId: string, escala: number, s: number, emCima: boolean, quantos: number): Prop[] {
  const [w, h] = MEDIA[modeloId]
  const largura = Math.max(3, Math.round(w * escala))
  const altura = Math.max(3, Math.round(h * escala))
  const sala = salaDeProva({ nome: 'sala', pontos: retangulo(largura, altura), portas: [{ aresta: 2, casa: Math.floor(largura / 2) }] }, { material: 'madeira', thickness: 'medium' })
  const mapa: MapData = { ...createEmptyMap('prova', 'Prova', 40, 30, GRADE_DE_PROVA), regions: [...sala.mapa.regions], walls: [...sala.mapa.walls], props: [] }
  let n = 0
  const opcoes = { epoca: s % 2 === 0 ? 'medieval' : 'moderno', quantidade: QUANTIDADES[s % 3], acabamento: { ...ACABAMENTO_PADRAO, emCima, emCimaQuantos: quantos } } as const
  return mobiliarSala(mapa, { salaId: sala.salaId, modeloId, modo: 'trocar', vez: s, opcoes }, () => `m${(n += 1)}`).map.props
}

describe('coisas em cima dos móveis (item 15)', () => {
  it('nos 15 modelos, todo tampo livre sai com coisa em cima, até o pedido, inteira nele e sem encostar em outra', () => {
    const salasSemApoio: string[] = []
    const vazios: string[] = []
    const demais: string[] = []
    const paraFora: string[] = []
    const encostam: string[] = []
    for (const modelo of MODELOS_DE_INTERIOR) {
      for (const escala of [0.8, 1, 1.4]) {
        let comApoio = 0
        for (let s = 1; s <= SEMENTES; s += 1) {
          const quantos = 1 + (s % 6)
          const props = salaMobiliada(modelo.id, escala, s, true, quantos)
          const onde = `${modelo.id} ${escala} semente ${s}`
          // A sala entupida de feno não tem onde pôr mesa: vale a caixa com algo em cima.
          if (props.some((p) => p.mobilia !== undefined && ehMovelDeApoio(p.mobilia)) || props.some((p) => p.emCima === true)) comApoio += 1
          const deCima = props.filter(ficaEmCima)
          for (const p of props) {
            if (p.mobilia === undefined || ficaEmCima(p)) continue
            const movel = { tipo: p.mobilia, ...pegada(p) }
            const tampo = tampoNoMundo(movel)
            if (tampo === null) continue
            const nele = deCima.filter((c) => naPegada(movel, c))
            if (tampo.jeito !== 'baixo' && nele.length === 0) vazios.push(`${onde}: ${p.mobilia}`)
            const novas = nele.filter((c) => c.emCima === true)
            if (nele.length > quantos) demais.push(`${onde}: ${p.mobilia} com ${nele.length} de ${quantos}`)
            for (const c of novas) if (!dentroDoTampo(tampo, pegada(c))) paraFora.push(`${onde}: ${c.mobilia} em ${p.mobilia}`)
            for (const c of novas) {
              const outras = nele.filter((q) => q.id !== c.id).map(pegada)
              if (!posicaoValida(pegada(c), { paredes: [], portas: [], lado: GRADE_DE_PROVA, outras }).ok) encostam.push(`${onde}: ${c.mobilia} em ${p.mobilia}`)
            }
          }
        }
        if (comApoio < SEMENTES) salasSemApoio.push(`${modelo.id} ${escala}: ${comApoio} de ${SEMENTES}`)
      }
    }
    expect(paraFora.slice(0, 20)).toEqual([])
    expect(encostam.slice(0, 20)).toEqual([])
    expect(demais.slice(0, 20)).toEqual([])
    expect(vazios.slice(0, 20)).toEqual([])
    expect(salasSemApoio.slice(0, 20)).toEqual([])
  }, 60_000)
})
