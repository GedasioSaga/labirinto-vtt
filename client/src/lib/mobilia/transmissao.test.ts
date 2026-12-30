import { describe, expect, it } from 'vitest'
import { claroDoRadar } from '../../pixi/luzesQueAndam'
import { andarAPeca, vezesDaPeca, type TempoDaPeca } from '../../pixi/pecasQueMexem'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { comAparenciaDoMovel, propMobiliaFromFile } from '../doMobilia/mudancasDoMovel'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap, trocarPintura } from '../mapFactory'
import { criarMovel, ROTULO_MOBILIA } from '../mobilia'
import { acharObjetos, grupoDoObjeto, tituloDoGrupo } from './gruposDoObjeto'
import { TIPOS_DO_OBJETO } from './pecasNovas'
import { janelaDaImagem } from './pintura'
import { versoesDoMovel } from './versoes'

/**
 * A SALA DE RÁDIO E OS APARELHOS DE TRANSMISSÃO (29/12/2026): cada nome da lista acha a peça, o radar e a antena andam sem pular, e o
 * texto e a imagem do mestre voltam do arquivo e só chegam à jogadora com a peça que ela recebe.
 */

const GRADE = 40
const MIDIA = `midia:${'cd'.repeat(32)}.webp`

/** Os nomes da lista (`docs/planos/transmissao/LISTA.md`) e a peça de cada um. */
const NOMES: readonly (readonly [string, TipoMobilia])[] = [
  ['bancada de rádio', 'bancadaDeRadio'], ['rádio de mesa', 'radioDeMesa'], ['gravador de rolo', 'gravadorDeRolo'], ['telégrafo', 'telegrafo'],
  ['microfone', 'microfoneDeMesa'], ['fone de ouvido', 'foneDeOuvido'], ['telefone-concha', 'telefoneConcha'], ['corneta de som', 'cornetaDeSom'],
  ['radar de parede', 'radarDeParede'], ['console de controle', 'consoleDeControle'], ['antena giratória', 'antenaGiratoria'], ['torre de hastes', 'torreDeHastes'],
  ['mapa de parede', 'mapaDeParede'], ['mesa de mapas', 'mesaDeMapas'], ['estante de rolos', 'estanteDeRolos'], ['baú de viagem', 'bauDeViagem'],
  ['papéis pregados', 'papeisPregados'], ['luminária de latão', 'luminariaDeLatao'], ['lustre de lanternas', 'lustreDeLanternas'], ['lanterna de latão', 'lanternaDeLatao'],
  ['feixe de cabos', 'feixeDeCabos'], ['escada larga', 'escadaLarga'], ['tapete com barra', 'tapeteComBarra'], ['bandeira comprida', 'bandeiraComprida'],
]

const sala = (props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Rádio', 800, 800, GRADE), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 400, y: 480, size: 1, image: null }], props })
const dela = (props: Prop[]): MapData => filterMapForPlayer(sala(props), 'p1', { p1: ['ana'] }, 700).map
const peca = (tipo: TipoMobilia): Prop => criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)
/** Como a peça volta do disco: o JSON gravado e a porta de leitura do móvel. */
const reaberta = (prop: Prop): Prop => propMobiliaFromFile(JSON.parse(JSON.stringify(prop)))

describe('a sala de rádio e os aparelhos de transmissão (29/12/2026)', () => {
  it('os 24 nomes da lista acham a peça, todas no grupo delas e com duas versões ou mais', () => {
    expect(new Set(NOMES.map(([, tipo]) => tipo)).size).toBe(24)
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: tituloDoGrupo(grupoDoObjeto(tipo)) }))
    for (const [nome, tipo] of NOMES) {
      expect(acharObjetos(itens, nome).map((item) => item.tipo), nome).toContain(tipo)
      expect(grupoDoObjeto(tipo), nome).toBe('radioETransmissao')
      expect(versoesDoMovel(tipo)?.opcoes.length ?? 0, nome).toBeGreaterThanOrEqual(2)
    }
  })

  it('o ponto do radar acende depois de o ponteiro passar e some antes da volta; desligar a antena para, e religar segue de onde parou', () => {
    for (const angulo of [-2.5, 0, 1.2]) {
      const passou = angulo / (2 * Math.PI)
      const claros = Array.from({ length: 19 }, (_, i) => claroDoRadar(angulo, passou + 0.01 + i * 0.05))
      expect(claros[0], 'logo depois do ponteiro').toBeGreaterThan(0.95)
      for (let i = 1; i < claros.length; i += 1) expect(claros[i]).toBeLessThanOrEqual(claros[i - 1])
      expect(claroDoRadar(angulo, passou + 0.99), 'antes da volta seguinte').toBeLessThan(0.15)
    }

    const antena = peca('antenaGiratoria')
    const parada = comAparenciaDoMovel(antena, { luminoso: { desligado: true } })
    const [andando, quieta] = [vezesDaPeca(antena) ?? NaN, vezesDaPeca(parada) ?? NaN]
    expect([andando, quieta]).toEqual([1, 0])
    expect(vezesDaPeca(peca('esferaArmilar')), 'sem chave, segue a hora de sempre').toBeNull()
    const tempo: TempoDaPeca = { andadoMs: 0, ateMs: null }
    const lidas = [[1000, andando], [2000, andando], [2100, quieta], [9000, quieta], [9100, andando]].map(([agora, vezes]) => andarAPeca(tempo, agora, vezes))
    expect(lidas).toEqual([1000, 2000, 2000, 2000, 2100])
  })

  it('o texto do radar e a imagem do tapete voltam do arquivo; na jogadora a imagem só vai na "Imagem sua", e a peça oculta não leva nada', () => {
    const radar = comAparenciaDoMovel(peca('radarDeParede'), { luminoso: { texto: 'Torre Norte' } })
    expect(reaberta(radar)).toEqual(radar)
    const imagem = { midia: MIDIA, fx: 0.3, fy: 0.7, zoom: 2 }
    for (const tipo of ['tapeteComBarra', 'bandeiraComprida'] as const) {
      const [comImagem] = trocarPintura(sala([peca(tipo)]), tipo, { versao: 'imagemSua', imagem }).props
      expect(reaberta(comImagem), tipo).toEqual(comImagem)
      expect(dela([comImagem]).props[0], tipo).toMatchObject({ mobilia: tipo, mobiliaVersao: 'imagemSua', mobiliaImagem: imagem })
      // Na versão lisa a imagem fica guardada para o mestre, e não viaja.
      const [guardada] = trocarPintura(sala([comImagem]), tipo, { versao: tipo === 'tapeteComBarra' ? 'liso' : 'lisa' }).props
      expect(guardada.mobiliaImagem, tipo).toEqual(imagem)
      expect(JSON.stringify(dela([guardada])), tipo).not.toContain(MIDIA)
      expect(JSON.stringify(dela([{ ...comImagem, secret: true }])), tipo).not.toContain(MIDIA)
    }
    // Esticada, a bandeira cresce inteira pelo lado que menos cresceu, e a janela da imagem com ela: a barra dourada nunca some. A barra do
    // tapete tem sempre a mesma grossura.
    const beiraEmCasas = (tipo: TipoMobilia, largura: number, altura: number): number[] => {
      const { x0, y0, y1 } = janelaDaImagem(tipo, undefined, [largura, altura])
      return [x0 * largura, y0 * altura, (1 - y1) * altura].map((casas) => Math.round(casas * 1000) / 1000)
    }
    const deFabrica = beiraEmCasas('bandeiraComprida', 0.8, 2)
    expect(beiraEmCasas('bandeiraComprida', 1.6, 4)).toEqual(deFabrica.map((casas) => casas * 2))
    expect(beiraEmCasas('bandeiraComprida', 0.8, 4), 'só mais comprida').toEqual(deFabrica)
    expect(beiraEmCasas('tapeteComBarra', 8, 5.6)).toEqual(beiraEmCasas('tapeteComBarra', 4, 2.8))
    expect(dela([radar]).props[0]).toMatchObject({ mobilia: 'radarDeParede', luminoso: { texto: 'Torre Norte' } })
    expect(JSON.stringify(dela([{ ...radar, secret: true }]))).not.toContain('Torre Norte')
  })
})
