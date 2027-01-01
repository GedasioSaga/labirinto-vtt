/** A CIDADE DE HOJE NO CONSTRUTOR: abre igual, o que ele mexe volta para o mapa, e o que não tocou continua a mesma peça. */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import type { EscolhasDaCidade } from '../../types/mapa/cidade'
import { mapaDeUmBairro } from '../cidade/cidadeGrande.testkit'
import type { Ponto } from '../cidade/contas'
import { COSTEIRA, cidadeErguida } from '../cidade/mar/mar.testkit'
import { N, naPonte } from '../cidade/modelos'
import { ESCOLHAS_DA_CIDADE } from '../cidade/pronta/escolhas'
import { imperioPronto } from '../cidade/pronta/imperiosProntos'
import { encherVazios, porBairro } from './bairro'
import { apagarCasa, crescer, moverCasa, mudarCasa } from './casas'
import type { Cidade } from './cidade'
import { noConstrutor } from './deHoje'
import { circulo } from './indice'
import { mudarLugar } from './noBairro'
import { paraHoje } from './paraHoje'
import { ateOFim } from './prontas'
import { conferir } from './robo.testkit'
import { moverPontoDaRua } from './ruas'
import { moverPonto, porAgua } from './terreno'
import type { Casa, Registros, Tabela } from './tipos'

const DOIS_MINUTOS = 120_000
const costeiraComQuebraMar: EscolhasDaCidade = { ...COSTEIRA, costa: { costa: 'baia', lado: 0, beira: 'mistura', pieres: 2, armazens: 2, pierEmL: false, navio: true, quebraMar: true, farol: false } }
const CIDADES: readonly (readonly [nome: string, erguer: () => MapData])[] = [
  ['um bairro com praça', () => mapaDeUmBairro(3, { praca: true })],
  ['a murada', () => cidadeErguida(ESCOLHAS_DA_CIDADE, 5)],
  ['a costeira', () => cidadeErguida(costeiraComQuebraMar, 6)],
  ['a capital', () => cidadeErguida(imperioPronto(ESCOLHAS_DA_CIDADE, 'capital'), 8)],
]
/** Como se ele tivesse apagado uma casa a cada seis: o lugar delas não pode encher sozinho ao abrir. */
const semAlgumasCasas = (map: MapData): MapData => (map.cidade === undefined ? map : { ...map, cidade: { ...map.cidade, casas: map.cidade.casas.filter((_, k) => k % 6 !== 5) } })
const aCara = ({ id, x, y, giro, w, d, zona, trancada, telhado: { forma, cor } }: Casa): string => JSON.stringify([id, x, y, giro, w, d, zona, trancada, forma, cor])
const casasDe = (c: Cidade): string[] => [...c.mesa.t.casas.values()].map(aCara).sort()
const quantos = ({ mesa: { t } }: Cidade): Record<string, number> => ({ ruas: t.ruas.size, obras: t.obras.size, aguas: t.aguas.size, muros: t.muros.size })
const primeiro = <T extends Tabela>(c: Cidade, tabela: T, serve: (r: Registros[T]) => boolean = () => true): Registros[T] | undefined => [...c.mesa.t[tabela].values()].find(serve)
const ao = ([x, y]: Ponto, dx: number, dy: number): Ponto => [x + dx, y + dy]

/** Um pouco de tudo o que ele faz à mão. Devolve os gestos que esta cidade aceitou. */
function mexer(c: Cidade): readonly string[] {
  const aceitos: string[] = []
  const faz = (nome: string, gesto: () => { readonly ok: boolean }): void => { if (gesto().ok) aceitos.push(nome) }
  const casas = [...c.mesa.t.casas.values()].filter((v) => v.semRua !== true)
  const [puxada, pintada, saiu] = [casas[1], casas[7], casas[12]]
  // A que anda vai para o lugar da que saiu.
  const andou = casas.find((v) => ![puxada, pintada, saiu].includes(v) && v.w <= saiu.w && v.d <= saiu.d)
  faz('puxar a casa pelo lado', () => mudarCasa(c, puxada.id, { w: puxada.w - 0.35 }))
  faz('cor do telhado', () => mudarCasa(c, pintada.id, { telhado: { cor: '#123456' } }))
  faz('apagar casa', () => apagarCasa(c, saiu.id))
  if (andou !== undefined) faz('mover casa', () => moverCasa(c, andou.id, { x: saiu.x, y: saiu.y, giro: saiu.giro }))
  const rua = primeiro(c, 'ruas', (r) => r.p.length > 2)
  if (rua !== undefined) faz('puxar a rua', () => moverPontoDaRua(c, rua.id, 1, ao(rua.p[1], 3, 2)))
  const quebraMar = primeiro(c, 'obras', (o) => o.feitio === 'quebramar')
  if (quebraMar !== undefined) faz('puxar o quebra-mar', () => moverPonto(c, 'obras', quebraMar.id, quebraMar.p.length - 1, ao(quebraMar.p[quebraMar.p.length - 1], 4, -3)))
  const muro = primeiro(c, 'muros')
  if (muro !== undefined) faz('puxar a muralha', () => moverPonto(c, 'muros', muro.id, 0, ao(muro.p[0], -3, -3)))
  const praca = primeiro(c, 'areas')
  if (praca !== undefined) faz('puxar a praça', () => mudarLugar(c, praca.id, { p: praca.p.map((p) => ao(p, 1, 0)) }, 'Mover'))
  faz('bairro novo', () => porBairro(c, circulo(14, 14, 11, 10), { tipo: 'densas', estilo: 'medieval', tracado: 'torto' }))
  faz('lago', () => porAgua(c, 'lago', circulo(c.mesa.largura - 12, 12, 7, 10)))
  while (crescer(c, 200).length > 0);
  return aceitos
}

describe('a cidade de hoje no construtor', () => {
  it.each(CIDADES)('%s abre igual, e o que ele mexe volta para o mapa', (_nome, erguer) => {
    const map = semAlgumasCasas(erguer())
    const aqui = ateOFim(noConstrutor(map))
    const { cidade } = aqui
    const hoje = (map.cidade?.casas ?? []).filter((c) => !naPonte(c))
    expect([...cidade.mesa.t.casas.values()].map(({ id, x, y, giro }) => [id, x, y, giro])).toEqual(hoje.map((c) => c.slice(0, 4)))
    expect(conferir(cidade)).toEqual([])
    expect(crescer(cidade, 200)).toEqual([])
    expect(paraHoje(map, aqui, cidade).map).toBe(map)

    const aceitos = mexer(cidade)
    const esperados = ['puxar a casa pelo lado', 'cor do telhado', 'apagar casa', 'mover casa', 'puxar a rua', ...(map.cidade?.muralhas === undefined ? [] : ['puxar a muralha']), 'bairro novo', 'lago']
    expect(aceitos).toEqual(expect.arrayContaining(esperados))
    const volta = paraHoje(map, aqui, cidade)
    const daTupla = new Map((volta.map.cidade?.casas ?? []).map((c) => [c[N], c]))
    const intocadas = hoje.filter((c) => daTupla.get(c[N]) === c).length
    expect(intocadas).toBeGreaterThan(hoje.length / 3)
    // Cada portão do muro puxado tem a sua porta de verdade no mapa.
    const paredes = new Set(volta.map.walls.map((w) => w.id))
    expect((volta.map.cidade?.muralhas ?? []).flatMap((m) => m.portoes).filter(([id]) => !paredes.has(id))).toEqual([])

    const deNovo = ateOFim(noConstrutor(volta.map)).cidade
    expect(casasDe(deNovo)).toEqual(casasDe(cidade))
    expect(quantos(deNovo)).toEqual(quantos(cidade))
    expect(conferir(deNovo)).toEqual([])
    const agora = [...cidade.bairros.keys()]
    expect([...deNovo.bairros.keys()]).toEqual(agora)
    // O lugar sem casa entrou vazio, e não perdido: "Encher vazios" continua valendo.
    expect(agora.filter((id) => encherVazios(deNovo, id).ok).length).toBeGreaterThan(0)
  }, DOIS_MINUTOS)
})
