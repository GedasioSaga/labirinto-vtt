/**
 * A CAPITAL E O TERRENO EM VOLTA EM 100 SEMENTES (P57): erguidas como o worker ergue, no mapa em branco, nos três estilos e nos três
 * terrenos. As faltas saem de contas à parte. Nove delas têm as ruas, os muros, o canal, o aqueduto e os monumentos do protótipo aprovado
 * (`__fixtures__/prototipo.json`, tirado dele com a mesma semente e as mesmas escolhas).
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../../types/map'
import type { EstiloDoImperio } from '../../../types/mapa/imperio'
import { conferir } from '../conferir.testkit'
import { distanciaAoTrecho } from '../contas'
import { terrenoDeFabrica } from '../emVolta/escolhasDoTerreno'
import { cidadeErguida } from '../mar/mar.testkit'
import { cenaDoMapa } from '../noMapa'
import { escolhasLidas } from '../pronta/escolhas'
import { casasDaComum, casasNaCidade } from '../pronta/planta'
import { trechosDasRuas } from '../terreno'
import prototipo from './__fixtures__/prototipo.json'
import { ESTILOS_DO_IMPERIO, FABRICA_DO_IMPERIO } from './estilos'
import { faltasDoImperio } from './imperio.testkit'

const SEMENTES = 100
/** A folha do canal e a poda das ruas do programa mudam poucas casas de lugar. */
const CASAS_DE_DIFERENCA = 0.035
const NO_LUGAR = 0.02
/** A ponta da rua para na beira da outra, e não no meio dela. */
const NA_RUA = 1

type Terreno = 'grama' | 'deserto' | 'ferro'
const TERRENOS: readonly Terreno[] = ['grama', 'deserto', 'ferro']

function capital(semente: number, estilo: EstiloDoImperio, terreno: Terreno, pedidas?: number): MapData {
  const escolhas = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, estilo }, ...(terreno === 'grama' ? {} : { terreno: terrenoDeFabrica(terreno) }) })
  return cidadeErguida({ ...escolhas, tamanhoDaPronta: casasNaCidade(escolhas, pedidas ?? casasDaComum(escolhas), semente) }, semente)
}

describe('a capital do Império', () => {
  it(`${SEMENTES} sementes nos três estilos e terrenos, e as cheias: nada fora do lugar, e o terreno não mexe em casa nenhuma`, () => {
    const erradas: string[] = []
    const olhar = (nome: string, map: MapData): void => {
      const { casas, ...faltas } = { ...conferir(cenaDoMapa(map)), ...faltasDoImperio(map) }
      const quais = Object.entries(faltas).filter(([, n]) => n !== 0)
      if (casas === 0 || quais.length > 0) erradas.push(`${nome}: ${JSON.stringify(Object.fromEntries(quais))}`)
    }
    for (let s = 1; s <= SEMENTES; s += 1) {
      const { id: estilo } = ESTILOS_DO_IMPERIO[s % 3]
      const terreno = TERRENOS[Math.floor(s / 3) % 3]
      const map = capital(s, estilo, terreno)
      olhar(`${estilo} ${terreno} ${s}`, map)
      if (s % 20 === 2 && terreno !== 'grama') expect(map.cidade?.casas).toEqual(capital(s, estilo, 'grama').cidade?.casas)
    }
    for (const { id: estilo } of ESTILOS_DO_IMPERIO) olhar(`cheia ${estilo}`, capital(7, estilo, 'ferro', 10_000))
    expect(erradas).toEqual([])
  }, 900_000)

  it('as nove do protótipo aprovado: mesma semente, mesmas ruas, muros, canal, aqueduto e monumentos', () => {
    for (const p of prototipo) {
      const estilo = ESTILOS_DO_IMPERIO.find((e) => e.id === p.estilo)?.id
      if (estilo === undefined) throw new Error(p.estilo)
      const map = capital(p.semente, estilo, 'grama')
      const nome = `${p.estilo} ${p.semente}`
      const { casas = [], monumentos = [], aquedutos = [], muralhas = [] } = map.cidade ?? {}
      // O mapa do programa tem lados inteiros: a cidade inteira anda a sobra, a mesma para tudo.
      const [dx, dy] = [monumentos[0].x - Number(p.monumentos[0][1]), monumentos[0].y - Number(p.monumentos[0][2])]
      const longe = monumentos.filter((m, i) => {
        const [tipo, x, y, giro, w, d] = p.monumentos[i] ?? []
        return m.tipo !== tipo || [m.x - dx - Number(x), m.y - dy - Number(y), m.giro - Number(giro), m.w - Number(w), m.d - Number(d)].some((v) => Math.abs(v) > NO_LUGAR)
      })
      expect(longe, nome).toEqual([])
      expect([monumentos.length, aquedutos.length > 0, muralhas.length], nome).toEqual([p.monumentos.length, p.aqueduto.length > 0, p.muros.length])
      // O programa parte a rua em pedaços: cada ponta de rua do protótipo tem de cair em cima de uma daqui, da mesma largura.
      const ruas = trechosDasRuas(cenaDoMapa(map).ruas)
      const semRua = p.ruas.filter(([x0, y0, x1, y1, largura]) => ![[x0, y0], [x1, y1]].every(([x, y]) => ruas.perto([x + dx, y + dy, x + dx, y + dy]).some((s) => Math.abs(s.r * 2 - largura) < NO_LUGAR && distanciaAoTrecho(x + dx, y + dy, s.a[0], s.a[1], s.b[0], s.b[1]) < NA_RUA)))
      expect(semRua, nome).toEqual([])
      expect(Math.abs(casas.length - p.casas) / p.casas, nome).toBeLessThan(CASAS_DE_DIFERENCA)
    }
  }, 120_000)
})
