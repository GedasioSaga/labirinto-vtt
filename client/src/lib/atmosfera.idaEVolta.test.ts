/**
 * A ATMOSFERA NÃO DEIXA RASTRO (31/12/2026): o clique e o Ctrl+Z devolvem o MESMO mapa, o arquivo guarda tudo no formato 68, a cena sem ela grava os
 * mesmos bytes de antes, e a do grupo não entra em cena interior nem vence a da cena. O mapa antigo abre igual: a caverna dele continua a receber
 * tudo o que o mestre ligou. E os painéis falam do que a tela mostra: "Limpo" aos poucos vai aos poucos, e o vento é o que sopra.
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it } from 'vitest'
import { AmbienteControls } from '../components/AmbienteControls'
import { useAtmosferaEmEdicao, type AtmosferaEmEdicao } from '../components/atmosfera/usarAtmosfera'
import { entradaDoAmbiente } from '../pixi/neblinaNoEditor'
import { criarTesteDoCeuAberto } from '../regras/atmosfera/altos'
import { atmosferaNaTela, atmosferaQueVale, comAtmosferaNaTela } from '../regras/atmosfera/vale'
import { comAjustes, comEscolha, comJogo, outraPronta } from '../regras/atmosfera/mudar'
import { numerosNaTela, RECEITAS } from '../regras/atmosfera/receitas'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { escuroDaCaverna } from '../regras/caverna/escuro'
import { encher } from '../regras/caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { danoDoCeuNaFicha } from '../regras/chuvaDeFogo'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'
import type { AtmosferaPorHora } from '../types/mapa/atmosfera'
import { parseAdventure, serializeAdventure, type Adventure } from './adventure'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'

const base = () => createEmptyMap('map_clima', 'Clima', 640, 640, 64)

/** Monta um painel do mestre sem navegador e devolve o que está nele. */
function montar(peca: ReturnType<typeof createElement>): { readonly dentro: HTMLElement; readonly tirar: () => void } {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const dentro = document.createElement('div')
  const raiz = createRoot(dentro)
  act(() => raiz.render(peca))
  return { dentro, tirar: () => act(() => raiz.unmount()) }
}

describe('a atmosfera da cena, ida e volta', () => {
  beforeEach(() => useMapStore.setState({ map: base(), past: [], future: [] }))

  it('o clique é um passo só e o Ctrl+Z devolve o mesmo mapa; o arquivo guarda no 68 e a cena sem ela não muda um byte', () => {
    const antes = useMapStore.getState().map
    const texto = serializeMap(antes)
    const { mudarAtmosfera } = useMapStore.getState()
    mudarAtmosfera((a) => comEscolha(a, 'sempre', outraPronta(undefined, 'tempestadeRoxa')))
    expect(useMapStore.getState().map.atmosfera).toEqual({ sempre: { pronta: 'tempestadeRoxa' } })
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toBe(antes)

    // Escolher e tirar também não deixa nada no arquivo.
    mudarAtmosfera((a) => comEscolha(a, 'sempre', outraPronta(undefined, 'nevasca')))
    mudarAtmosfera((a) => comEscolha(a, 'sempre', null))
    expect(serializeMap(useMapStore.getState().map)).toBe(texto)

    const escolha = comJogo(comAjustes({ pronta: 'nevasca' }, { neve: 0.4, corDaLuz: '#8899aa', som: RECEITAS.nevasca.numeros.som }), { passo: 2, raioFere: { dano: 9, casas: 2 } })
    const atmosfera: AtmosferaPorHora = { sempre: escolha, noite: { pronta: 'aurora', onde: 'mestre' }, desde: 1_700_000_000_000, duraS: 300 }
    expect(escolha.ajustes, 'o número igual ao de fábrica não fica guardado').toEqual({ neve: 0.4, corDaLuz: '#8899aa' })
    const gravado = serializeMap({ ...antes, atmosfera })
    expect(JSON.parse(gravado)).toMatchObject({ versaoDoFormato: 68 })
    expect(deserializeMap(gravado).atmosfera).toEqual(atmosfera)
    expect(serializeMap(deserializeMap(gravado))).toBe(gravado)

    const torta = deserializeMap(JSON.stringify({ ...JSON.parse(texto), atmosfera: { sempre: { pronta: 'areia', ajustes: { areia: 7, corDaLuz: 'azul', nada: 1 }, jogo: { visao: -3 } }, noite: { pronta: 'chuvaDeSapos' } } }))
    expect(torta.atmosfera).toEqual({ sempre: { pronta: 'areia', ajustes: { areia: 1 }, jogo: { visao: 0.1 } } })
  })

  it('a do grupo só entra em cena externa sem a dela, segue a hora, e volta igual no arquivo da aventura', () => {
    const doGrupo: AtmosferaPorHora = { sempre: { pronta: 'pantano' }, noite: { pronta: 'aurora' } }
    const interior = base()
    const externa: MapData = { ...base(), externa: true }
    expect(atmosferaNaTela(interior, doGrupo, 'dia')).toBeNull()
    expect(comAtmosferaNaTela(interior, atmosferaNaTela(interior, doGrupo, 'dia')), 'sem atmosfera, o próprio mapa').toBe(interior)
    expect(atmosferaQueVale(externa, doGrupo, 'dia')).toEqual({ escolha: { pronta: 'pantano' }, de: 'grupo' })
    expect(atmosferaQueVale(externa, doGrupo, 'noite')?.escolha.pronta).toBe('aurora')
    const limpa: MapData = { ...externa, atmosfera: { sempre: { pronta: 'limpo' } } }
    expect(atmosferaQueVale(limpa, doGrupo, 'noite')).toEqual({ escolha: { pronta: 'limpo' }, de: 'cena' })

    const aventura: Adventure = { version: 1, id: 'a', name: 'A', startSceneId: 's', scenes: [{ id: 's', name: 'S', file: 'map.json' }], atmosfera: doGrupo, atmosferas: [{ id: 'm1', nome: 'Garoa do porto', escolha: { pronta: 'tempestadeRoxa', ajustes: { raiosPorMinuto: 0 } } }] }
    expect(parseAdventure(serializeAdventure(aventura))).toEqual(aventura)
  })

  it('"Limpo" aos poucos guarda quando a troca começou, para a tempestade ir embora andando; na hora, o campo sai do arquivo', () => {
    const texto = serializeMap(base())
    let cartao: AtmosferaEmEdicao | null = null
    const { tirar } = montar(createElement(() => {
      cartao = useAtmosferaEmEdicao()
      return null
    }))
    const mexer = (o: (c: AtmosferaEmEdicao) => void): void => act(() => { if (cartao !== null) o(cartao) })
    mexer((c) => c.escolher('limpo'))
    expect(useMapStore.getState().past, 'cena limpa: nada a gravar').toHaveLength(0)
    mexer((c) => c.escolher('tempestadeRoxa'))
    mexer((c) => c.setAosPoucosS(60))
    mexer((c) => c.escolher('limpo'))
    expect(useMapStore.getState().map.atmosfera).toEqual({ sempre: { pronta: 'limpo' }, desde: expect.any(Number), duraS: 60 })
    mexer((c) => c.setAosPoucosS(0))
    mexer((c) => c.escolher('limpo'))
    tirar()
    expect(serializeMap(useMapStore.getState().map)).toBe(texto)
  })

  it('com atmosfera, a ferramenta Clima diz o que ela soma e mostra o vento dela, e mexer só na força não vira o rumo dela', () => {
    useMapStore.setState({ map: { ...base(), atmosfera: { sempre: { pronta: 'areia' } } } })
    const { dentro, tirar } = montar(createElement(AmbienteControls))
    const rumo = () => dentro.querySelector('[aria-label="Direção do vento"] [aria-checked="true"]')?.getAttribute('aria-label')
    const forca = [...dentro.querySelectorAll<HTMLInputElement>('input[type="range"]')].find(({ value }) => value === String(RECEITAS.areia.vento?.forca))
    expect(dentro.textContent).toContain('A atmosfera Tempestade de areia soma')
    expect(rumo()).toBe('Para a direita')
    expect(forca, 'a régua na força da areia').toBeDefined()
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(forca, '40')
      forca?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    tirar()
    expect(useMapStore.getState().map.ambiente?.vento).toEqual({ direcao: RECEITAS.areia.vento?.direcao, forca: 40 })
  })

  it('na caverna de um mapa antigo cai tudo o que o mestre ligou; só o que é da atmosfera não entra', () => {
    const vazio = createEmptyMap('m', 'Gruta', 30, 20, 50)
    const gruta = comOGesto(vazio, 0, encher(cenaDaCaverna(vazio, 0, { casca: 3, irregular: 0 }), [[10, 10]], 6), { grao: 3, aparencia: APARENCIA_PADRAO })
    const map = { ...gruta, ambiente: { chuva: { ligada: true, intensidade: 30 }, chuvaDeFogo: { ligada: true, intensidade: 100, dano: { ligado: true, porTurno: 5 } } } }
    const [dentro, fora] = [{ x: 500, y: 500 }, { x: 1200, y: 500 }]
    expect([danoDoCeuNaFicha(map, dentro), danoDoCeuNaFicha(map, fora)]).toEqual([5, 5])
    expect(escuroDaCaverna({ ...map, cavernas: map.cavernas?.map((c) => ({ ...c, aparencia: { ...APARENCIA_PADRAO, escuro: undefined } })) }, 0), 'a caverna gravada sem escuro continua clara').toBeNull()
    const aberto = criarTesteDoCeuAberto(map, 0)
    expect([aberto(dentro), aberto(fora)], 'o raio e o passo da atmosfera').toEqual([false, true])

    const antes = entradaDoAmbiente(map, undefined, true, true)
    expect(antes).not.toHaveProperty('naCaverna')
    const comTempestade = entradaDoAmbiente(map, undefined, true, true, 0, numerosNaTela({ pronta: 'tempestadeRoxa' }))
    expect(comTempestade?.inteira.chuva).toBeGreaterThan(0.3)
    expect(comTempestade?.naCaverna).toEqual({ chuva: antes?.inteira.chuva, neve: 0, brasas: 0, cinzas: 0, areia: 0 })
  })
})
