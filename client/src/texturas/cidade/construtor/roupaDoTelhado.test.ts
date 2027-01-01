/** O TELHADO QUE O CONSTRUTOR ESCOLHEU: a forma e a cor livres saem na pintura, iguais para o mestre e para a jogadora. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { cidadeInteira } from '../../../lib/nevoa/cidadeParaJogador'
import { cidadeDoMapa } from '../../../pixi/cidade/cenaDaCidade'
import { ESTILO_DE_FABRICA, ehTintaBranca } from '../../../regras/cidade/estilo'
import { corLivre, modeloDaMedida } from '../../../regras/cidade/modelos'
import { TELHADOS } from '../../../regras/construtor/catalogo'
import { pinturaDoTelhado } from '../../../regras/construtor/roupaDeHoje'
import type { CasaLeve, CidadeDoMapa } from '../../../types/mapa/cidade'
import { criarPintor } from '../pintor'

const COR = '#3060c0'
const NIVEL = 1

/** O azulejo de uma casa 9 x 8 no meio dele. */
function azulejoDa(pintura: number, tinta: number): Uint8Array {
  const pintor = criarPintor()
  pintor.trocarCena({ casas: [[6, 6, 0.2, modeloDaMedida(9, 8), pintura, tinta]], quintal: [], ruas: [] })
  const azulejo = pintor.pintarAzulejo('telhado', NIVEL, 0, 0)
  if (azulejo === null) throw new Error('nada pintado')
  return azulejo
}

it('cada forma do Construtor tem a sua cara, na cor que ele escolheu', () => {
  const caras = TELHADOS.map(([forma]) => {
    const azulejo = azulejoDa(pinturaDoTelhado({ forma, atraves: false, chamine: false, mansarda: false }, 2), corLivre('telhas', COR))
    let [vermelho, azul] = [0, 0]
    for (let o = 0; o < azulejo.length; o += 4) if (azulejo[o + 3] === 255) [vermelho, azul] = [vermelho + azulejo[o], azul + azulejo[o + 2]]
    // A casa de cal é quase toda parede: nela a cor só aparece nos detalhes.
    expect(azul / vermelho, forma).toBeGreaterThan(['cubo', 'cupula', 'cone', 'abobada'].includes(forma) ? 0.9 : 1.15)
    return azulejo.join()
  })
  expect(new Set(caras).size).toBe(TELHADOS.length)
})

it('na cidade branca a casa vestida à mão sai com a roupa dela, e é a mesma no mapa da jogadora', () => {
  const vestida: CasaLeve = [1, 10, 10, 0, 4, pinturaDoTelhado({ forma: 'duas', atraves: false, chamine: true, mansarda: false }, 2), corLivre('ardosia', COR), 1, 0]
  const doEstilo: CasaLeve = [2, 30, 10, 0, 4, 1, 3, 1, 0]
  const cidade: CidadeDoMapa = { grade: 50, proximo: 3, casas: [vestida, doEstilo], bairros: [], quintal: [], estilo: ESTILO_DE_FABRICA }
  const doMestre = cidadeDoMapa({ ...createEmptyMap('m', 'Mapa', 40, 20, 50), cidade })?.casas.map((c) => c[5])
  const dela = [...cidadeInteira(cidade).casas.values()].map((v) => v.c[5])
  expect(doMestre?.[0]).toBe(corLivre('ardosia', COR))
  expect(ehTintaBranca(doMestre?.[1] ?? 0)).toBe(true)
  expect([...dela].sort()).toEqual([...(doMestre ?? [])].sort())
})
