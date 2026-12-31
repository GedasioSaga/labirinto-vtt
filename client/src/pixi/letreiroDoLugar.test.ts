import { CanvasTextMetrics, Color, Text, type Container } from 'pixi.js'
import { describe, expect, it, vi } from 'vitest'
import { comAparenciaDoMovel } from '../lib/doMobilia/mudancasDoMovel'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { lugarDoLetreiro, tamanhoDaLetra } from '../lib/mobilia/letreiros'
import { corDaTinta } from '../regras/dieselpunk/cores'
import { comOLugar, foiMexido } from '../regras/lugares/montar'
import type { MapData, Prop } from '../types/map'
import { TIPOS_DO_DIESELPUNK, type CorDoLugar, type EscolhasDoLugar } from '../types/mapa/lugares'
import { createChamasDasFogueiras } from './chamasDasFogueiras'

/**
 * O LETREIRO DA FACHADA nos lugares do dieselpunk: o painel acende como máquina, e o nome tem de sair por cima dele, de dia e de noite, com o
 * lugar funcionando, parado ou em ruína, nas duas telas.
 */

const G = 50
const NOME = 'Motores Número 9'
/** A menor letra que ainda se lê no zoom 100%. */
const LETRA_QUE_SE_LE_PX = 9

function posto(escolhas: Partial<EscolhasDoLugar> & Pick<EscolhasDoLugar, 'tipo'>): MapData {
  let n = 0
  const feito = comOLugar(createEmptyMap('m', '', 70, 70, G), 0, { tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'nenhuma', semente: 7, ...escolhas }, { em: [6, 6] }, () => `p-${(n += 1)}`, { nome: NOME })
  if (feito === null) throw new Error(`${escolhas.tipo} não coube`)
  return feito.map
}

const daPlaca = (map: MapData): Prop => {
  const placa = map.props.find((p) => p.id === map.lugares?.[0]?.placa)
  if (placa === undefined) throw new Error('o lugar nasceu sem a placa')
  return placa
}

// O teste não tem tela de pintar, e a letra só precisa de uma medida para caber na placa; o tamanho que se lê sai de `tamanhoDaLetra`.
vi.spyOn(CanvasTextMetrics, 'measureText').mockReturnValue({ width: 400, height: 80 } as CanvasTextMetrics) // as: o resto da medida não é lido

const textosDe = (no: Container | null): Text[] => (no === null ? [] : [...(no instanceof Text ? [no] : []), ...no.children.flatMap(textosDe)])

/** O que se lê na placa: o nome, o tom da letra e o tamanho dela no zoom 100%. */
function lida(placa: Prop): { nome: string; cor: number[]; px: number } {
  const chamas = createChamasDasFogueiras()
  const [letra, ...outras] = textosDe(chamas.colocar(placa, { cameraScale: 1 }))
  const escrita = letra === undefined || outras.length > 0 ? '' : letra.text
  const lugar = lugarDoLetreiro(placa.mobilia, placa.mobiliaVersao)
  const cor = letra === undefined ? [] : [...new Color(letra.style.fill as string).toRgbArray()] // as: a letra pintada é de uma cor só
  const px = lugar === undefined || escrita === '' ? 0 : (tamanhoDaLetra(escrita.split('\n'), lugar.largura / lugar.altura) * lugar.altura * placa.width) / 6
  chamas.destruir()
  return { nome: escrita.replaceAll('\n', ' '), cor, px }
}

describe('o nome na fachada dos lugares do dieselpunk', () => {
  it('sai legível em todos, na cor do lugar, de dia e de noite, nas duas telas, e muda com o nome', () => {
    for (const tipo of TIPOS_DO_DIESELPUNK) {
      for (const hora of ['dia', 'noite'] as const) {
        for (const estado of ['funcionando', 'parada', 'emRuina'] as const) {
          const { nome, px } = lida(daPlaca(posto({ tipo, hora, estado })))
          expect(nome, `${tipo}, ${hora}, ${estado}`).toBe(NOME)
          expect(px, `${tipo}, ${hora}, ${estado}: px da letra`).toBeGreaterThanOrEqual(LETRA_QUE_SE_LE_PX)
        }
      }
    }
    // A letra é clara, para se ler no painel escuro, e o canal mais forte é o da tinta do lugar.
    const maisForte = (cor: number[]): number => cor.indexOf(Math.max(...cor))
    for (const cor of ['vinho', 'azul', 'ocre'] as const satisfies readonly CorDoLugar[]) {
      const letra = lida(daPlaca(posto({ tipo: 'arranhaCeu', cor }))).cor
      expect(Math.min(...letra), cor).toBeGreaterThan(0.55)
      expect(maisForte(letra), cor).toBe(maisForte([...new Color(corDaTinta(cor)).toRgbArray()]))
    }

    const torre = posto({ tipo: 'arranhaCeu', hora: 'dia' })
    expect(lida(comAparenciaDoMovel(daPlaca(torre), { luminoso: { texto: 'Hotel Aurora' } })).nome).toBe('Hotel Aurora')
    // A jogadora na calçada recebe a placa como o mestre a vê.
    const placa = daPlaca(torre)
    const daRua = filterMapForPlayer({ ...torre, tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: placa.x, y: placa.y + 3 * G, size: 1, image: null }] }, 'p1', { p1: ['ana'] }, 900).map
    const chegou = daRua.props.find((p) => p.mobilia === 'letreiroDeco')
    expect(chegou === undefined ? null : lida(chegou)).toEqual(lida(placa))

    // O lugar posto antes, sem a tinta na placa: o nome sai em branco, e o lugar não passa por mexido.
    const antigo: MapData = { ...torre, props: torre.props.map((p) => (p.id === placa.id ? { ...p, mobiliaCor: undefined } : p)) }
    expect(lida(daPlaca(antigo)).nome).toBe(NOME)
    expect([torre, antigo, { ...torre, props: torre.props.map((p) => (p.id === placa.id ? { ...p, mobiliaCor: '#123456' } : p)) }].map((m) => foiMexido(m, m.lugares?.[0] ?? expect.fail('sem o lugar')))).toEqual([false, false, true])
  })
})
