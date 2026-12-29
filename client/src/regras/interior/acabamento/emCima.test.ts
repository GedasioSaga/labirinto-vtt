import { describe, expect, it } from 'vitest'
import type { MapData, Prop } from '../../../types/map'
import { createEmptyMap } from '../../../lib/mapFactory'
import { ehMovelDoChao, ficaEmCima } from '../../../lib/doMobilia/catalogo'
import { cantosDoRetangulo, posicaoValida, type RetanguloGirado } from '../../posicaoValida'
import { mobiliarSala } from '../aplicar'
import { MODELOS_DE_INTERIOR } from '../modelos'
import { aplicarPlanta } from '../planta/aplicarPlanta'
import { casaPlanejada } from '../planta/casaPlanejada.fixture'
import { ACABAMENTO_PADRAO } from '../meusArranjos'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../salasDeProva.fixture'
import { dentroDoTampo, ehMovelDeApoio, naPegada, tampoDe, tampoInteiro, tampoNoMundo } from './superficies'

/*
 * ACEITE DO ITEM 15 (22/12/2026): "Mesa, estante, bancada e balcão saem com coisas em cima nos 15 modelos, sem nada
 * pendurado para fora." Os 15 de então, o Hospital (28/12/2026) e a Sala de rádio (29/12/2026), 3 tamanhos, 40 sementes, nas duas épocas e nas três quantidades.
 */

const SEMENTES = 40
/** A sala média de cada modelo, em casas; as outras duas são 0,8 e 1,4 dela. */
const MEDIA: Readonly<Record<string, readonly [number, number]>> = {
  quarto: [6, 5], salaDeEstar: [7, 5], cozinha: [6, 5], banheiro: [4, 3], taverna: [18, 12], loja: [6, 5], ferraria: [7, 6], escritorio: [6, 5],
  salaDeRadio: [9, 7], hospital: [8, 6], delegacia: [7, 6], cela: [4, 3], templo: [8, 10], deposito: [6, 5], estabulo: [8, 6], paiol: [6, 6], quintal: [8, 6],
}
const QUANTIDADES = ['pouca', 'media', 'cheia'] as const
/** Pendem do teto ou da parede: o móvel só com uma destas está vazio, e a lista do teste não vem da regra testada. */
const PENDEM = new Set<string | undefined>(['varaDePendurar', 'aroDeCaca', 'suporteDeFunis', 'espetoDaLareira', 'espelhoRedondo', 'espelhoRetangular'])

/** Até onde da parede a vara ainda está pendurada nela, em casas: a meia grossura da parede e o prego. */
const NA_PAREDE = 0.3

const pegada = (p: Prop): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 })

function salaMobiliada(modeloId: string, escala: number, s: number, emCima: boolean, quantos: number, quantidade: (typeof QUANTIDADES)[number] = QUANTIDADES[s % 3]): Prop[] {
  const [w, h] = MEDIA[modeloId]
  const largura = Math.max(3, Math.round(w * escala))
  const altura = Math.max(3, Math.round(h * escala))
  const sala = salaDeProva({ nome: 'sala', pontos: retangulo(largura, altura), portas: [{ aresta: 2, casa: Math.floor(largura / 2) }] }, { material: 'madeira', thickness: 'medium' })
  const mapa: MapData = { ...createEmptyMap('prova', 'Prova', 40, 30, GRADE_DE_PROVA), regions: [...sala.mapa.regions], walls: [...sala.mapa.walls], props: [] }
  let n = 0
  const opcoes = { epoca: s % 2 === 0 ? 'medieval' : 'moderno', quantidade, acabamento: { ...ACABAMENTO_PADRAO, emCima, emCimaQuantos: quantos } } as const
  return mobiliarSala(mapa, { salaId: sala.salaId, modeloId, modo: 'trocar', vez: s, opcoes }, () => `m${(n += 1)}`).map.props
}

/** A vara está rente a uma das quatro paredes da sala de prova (o retângulo com um canto na origem dela). */
function penduradaNaParede(vara: Prop, modeloId: string, escala: number): boolean {
  const [w, h] = MEDIA[modeloId]
  const sala = salaDeProva({ nome: 'sala', pontos: retangulo(Math.max(3, Math.round(w * escala)), Math.max(3, Math.round(h * escala))), portas: [] }, { material: 'madeira', thickness: 'medium' })
  const xs = sala.mapa.regions[0].points.map((p) => p.x)
  const ys = sala.mapa.regions[0].points.map((p) => p.y)
  const cantos = cantosDoRetangulo(pegada(vara))
  const longe = [Math.min(...cantos.map((c) => c.x)) - Math.min(...xs), Math.max(...xs) - Math.max(...cantos.map((c) => c.x)), Math.min(...cantos.map((c) => c.y)) - Math.min(...ys), Math.max(...ys) - Math.max(...cantos.map((c) => c.y))]
  return Math.min(...longe) <= NA_PAREDE * GRADE_DE_PROVA
}

describe('coisas em cima dos móveis (item 15)', () => {
  it('nos 17 modelos, todo tampo livre sai com coisa em cima, até o pedido, inteira nele e sem encostar em outra', () => {
    const salasSemApoio: string[] = []
    const vazios: string[] = []
    const demais: string[] = []
    const paraFora: string[] = []
    const encostam: string[] = []
    const noChao: string[] = []
    const varasSoltas: string[] = []
    for (const modelo of MODELOS_DE_INTERIOR) {
      for (const escala of [0.8, 1, 1.4]) {
        let comApoio = 0
        for (let s = 1; s <= SEMENTES; s += 1) {
          const quantos = 1 + (s % 6)
          const props = salaMobiliada(modelo.id, escala, s, true, quantos)
          const onde = `${modelo.id} ${escala} semente ${s}`
          // A sala entupida de feno não tem onde pôr mesa: vale a caixa com algo em cima.
          if (props.some((p) => p.mobilia !== undefined && ehMovelDeApoio(p.mobilia)) || props.some((p) => p.emCima === true)) comApoio += 1
          const deCima = props.filter((p) => ficaEmCima(p) && !PENDEM.has(p.mobilia))
          const moveis = props.flatMap((p) => (p.mobilia === undefined || ficaEmCima(p) || ehMovelDoChao(p.mobilia) ? [] : [{ tipo: p.mobilia, ...pegada(p) }]))
          // Coisa de mesa fora de uma mesa: só a vela, no chão e sem encostar em móvel nenhum.
          for (const c of deCima) {
            if (moveis.some((m) => (ehMovelDeApoio(m.tipo) || tampoDe(m) !== undefined) && naPegada(m, c))) continue
            if (c.mobilia !== 'velaNoPires' || !posicaoValida(pegada(c), { paredes: [], portas: [], lado: GRADE_DE_PROVA, outras: moveis }).ok) noChao.push(`${onde}: ${c.mobilia}`)
          }
          // A vara de presuntos pende da parede, sem cobrir nada: nem o balcão, nem o banquinho de quem vende (23/12/2026).
          for (const vara of props.filter((p) => p.mobilia === 'varaDePendurar')) {
            const outras = props.filter((p) => p.id !== vara.id && p.mobilia !== undefined && !ehMovelDoChao(p.mobilia)).map(pegada)
            if (!posicaoValida(pegada(vara), { paredes: [], portas: [], lado: GRADE_DE_PROVA, outras }).ok || !penduradaNaParede(vara, modelo.id, escala)) varasSoltas.push(onde)
          }
          for (const p of props) {
            if (p.mobilia === undefined || ficaEmCima(p)) continue
            const movel = { tipo: p.mobilia, ...pegada(p) }
            const tampo = tampoNoMundo(movel)
            if (tampo === null) continue
            const nele = deCima.filter((c) => naPegada(movel, c))
            if (tampo.jeito !== 'baixo' && nele.length === 0) vazios.push(`${onde}: ${p.mobilia}`)
            const novas = nele.filter((c) => c.emCima === true)
            if (nele.length > quantos) demais.push(`${onde}: ${p.mobilia} com ${nele.length} de ${quantos}`)
            // O micro-ondas é tão fundo quanto a bancada: ele vai até a beira do móvel, nunca além.
            for (const c of novas) if (!dentroDoTampo(c.mobilia === 'microOndas' ? (tampoInteiro(movel) ?? tampo) : tampo, pegada(c))) paraFora.push(`${onde}: ${c.mobilia} em ${p.mobilia}`)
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
    expect(noChao.slice(0, 20)).toEqual([])
    expect(varasSoltas.slice(0, 20)).toEqual([])
    expect(demais.slice(0, 20)).toEqual([])
    expect(vazios.slice(0, 20)).toEqual([])
    expect(salasSemApoio.slice(0, 20)).toEqual([])
    // 40 s sozinho: a Pouca e a Muita conferem a régua a cada peça. Com a máquina cheia passava dos 60, e com o Hospital, dos 120.
  }, 240_000)

  it('aumentar a régua só acrescenta: de até 1 a até 6, nada sai de cima de móvel nenhum', () => {
    const sumiram: string[] = []
    for (const modelo of MODELOS_DE_INTERIOR)
      for (const quantidade of QUANTIDADES)
        for (let s = 1; s <= 3; s += 1) {
          let antes = new Set<string>()
          for (const quantos of [1, 3, 6]) {
            const props = salaMobiliada(modelo.id, 1, s, true, quantos, quantidade)
            // Os móveis também: a régua não troca a mesa de lugar.
            const agora = new Set(props.map((p) => [p.mobilia, p.mobiliaVersao, p.x, p.y, p.width, p.height, p.rotation].join(' ')))
            for (const chave of antes) if (!agora.has(chave)) sumiram.push(`${modelo.id} ${quantidade} semente ${s}, até ${quantos}: ${chave}`)
            antes = agora
          }
        }
    expect(sumiram.slice(0, 20)).toEqual([])
  }, 60_000)

  it('a casa dividida em cômodos segue a chave e a régua da tela', () => {
    const casas = (['medio', 'rico'] as const).flatMap((padrao) => [1, 2].flatMap((vez) => {
      const casa = casaPlanejada('18x12', 18, 12, { aresta: 2, casa: 9 }, 'medieval', padrao, vez)
      return casa === null ? [] : [{ ...casa, padrao }]
    }))
    expect(casas).toHaveLength(4)
    const porMovel = (emCima: boolean, emCimaQuantos: number): number[] => casas.flatMap((casa) => {
      let n = 0
      const pedido = { epoca: 'medieval', padrao: casa.padrao, ajustes: { ...ACABAMENTO_PADRAO, emCima, emCimaQuantos } } as const
      const moveis = aplicarPlanta(casa.mapa, casa.grade, casa.planta, pedido, () => `p${(n += 1)}`)?.moveis ?? []
      const deCima = moveis.filter((p) => ficaEmCima(p) && !PENDEM.has(p.mobilia))
      return moveis.flatMap((m) => (m.mobilia !== undefined && !ficaEmCima(m) && ehMovelDeApoio(m.mobilia) ? [deCima.filter((c) => naPegada(pegada(m), c)).length] : []))
    })
    expect(Math.max(...porMovel(false, 3))).toBe(0)
    expect(Math.max(...porMovel(true, 1))).toBe(1)
    expect(Math.max(...porMovel(true, 6))).toBeGreaterThan(3)
    // Cada cômodo tenta até 8 arranjos (24/12/2026): com a máquina cheia a casa passa dos 5 s do padrão.
  }, 30_000)
})
