import { describe, expect, it } from 'vitest'
import type { Prop } from '../../types/map'
import { createEmptyMap, trocarPintura } from '../mapFactory'
import { mobiliaParaJogador, propMobiliaFromFile } from '../mobilia'
import { idsDaMidiaUsada } from '../midiaDaPasta'
import { opcoesDaPintura, varianteDaPintura } from './pintura'

const GRADE = 40
const MIDIA = `midia:${'ab'.repeat(32)}.webp`

function pinturaNoMapa(extra: Partial<Prop> = {}) {
  const pintura: Prop = { id: 'p', src: '', x: 200, y: 120, width: GRADE, height: 0.82 * GRADE, linkedMapPath: null, mobilia: 'pintura', ...extra }
  return { ...createEmptyMap('m1', 'Galeria', 800, 800, GRADE), props: [pintura] }
}

/** O mapa como sai do disco: o JSON gravado e a porta de leitura do móvel. */
function salvarEReabrir(mapa: ReturnType<typeof pinturaNoMapa>): Prop {
  const lido: { props: Prop[] } = JSON.parse(JSON.stringify(mapa))
  return propMobiliaFromFile(lido.props[0])
}

describe('pintura de parede (28/11/2026)', () => {
  it('a pintura, a moldura e o tamanho escolhidos no painel salvam e reabrem iguais (e o desenho lê a mesma variante)', () => {
    const mapa = trocarPintura(pinturaNoMapa(), 'p', { versao: 'castelo', moldura: 'dourada', tamanho: 'grande' })
    const reaberta = salvarEReabrir(mapa)
    expect(reaberta.mobiliaVersao).toBe('castelo')
    expect(opcoesDaPintura(reaberta.mobiliaForma)).toEqual({ moldura: 'dourada', tamanho: 'grande' })
    expect(varianteDaPintura(reaberta.mobiliaForma)).toBe(varianteDaPintura(mapa.props[0].mobiliaForma))
    // O Grande troca a pegada pela da folha (1 x 1,66 casa), no mesmo centro.
    expect([reaberta.width, reaberta.height, reaberta.x, reaberta.y]).toEqual([GRADE, 1.66 * GRADE, 200, 120])
    // A de fábrica (Paisagem, madeira, médio) não grava campo nenhum.
    const padrao = salvarEReabrir(pinturaNoMapa())
    expect([padrao.mobiliaVersao, padrao.mobiliaForma]).toEqual([undefined, undefined])
    expect(opcoesDaPintura(padrao.mobiliaForma)).toEqual({ moldura: 'madeira', tamanho: 'medio' })
  })

  it('a imagem do mestre fica como referência de mídia: reabre, vai com a pasta e chega ao jogador só na "Imagem sua"', () => {
    const mapa = trocarPintura(pinturaNoMapa(), 'p', { versao: 'imagemSua', imagem: { midia: MIDIA, fx: 0.3, fy: 0.7, zoom: 2 } })
    const reaberta = salvarEReabrir(mapa)
    expect(reaberta.mobiliaImagem).toEqual({ midia: MIDIA, fx: 0.3, fy: 0.7, zoom: 2 })
    expect(idsDaMidiaUsada({ mapas: [{ ...mapa, props: [reaberta] }] })).toEqual([`${'ab'.repeat(32)}.webp`])
    expect(mobiliaParaJogador(reaberta)).toMatchObject({ mobilia: 'pintura', mobiliaVersao: 'imagemSua', mobiliaImagem: { midia: MIDIA, fx: 0.3, fy: 0.7, zoom: 2 } })
    // Atrás de uma pintura de fábrica a imagem fica guardada para voltar, mas não viaja ao jogador.
    const mar = trocarPintura(mapa, 'p', { versao: 'mar' })
    expect(mar.props[0].mobiliaImagem?.midia).toBe(MIDIA)
    expect(mobiliaParaJogador(mar.props[0])).not.toHaveProperty('mobiliaImagem')
    // O que não é referência de mídia (um caminho do disco, um endereço) não entra no arquivo.
    const torta = salvarEReabrir(pinturaNoMapa({ mobiliaVersao: 'imagemSua', mobiliaImagem: { midia: 'C:/fotos/x.png', fx: 0.5, fy: 0.5, zoom: 1 } }))
    expect(torta).not.toHaveProperty('mobiliaImagem')
  })
})
