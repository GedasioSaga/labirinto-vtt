import { describe, expect, it } from 'vitest'
import { fachoNaVista } from '../../pixi/luz/partePura'
import { chaveDoMovel } from '../../pixi/moveis/chaveDoMovel'
import { pintarMovel } from '../../texturas/meioTermo/moveis'
import { G } from '../../texturas/meioTermo/moveis/contexto'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { NomeDoEfeito } from '../../types/mapa/objetos'
import { comAparenciaDoMovel } from '../doMobilia/mudancasDoMovel'
import { filterMapForPlayer } from '../fogFilter'
import { fogoAcendeLuz, LUZ_DOS_OBJETOS, luzDoObjeto } from '../luzDoFogo'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { criarMovel } from '../mobilia'
import { EFEITOS_DA_PECA } from './doEfeito/tabela'
import { pegadaDeFabrica } from '../doMobilia/tamanhoDaVersao'
import { efeitosEmVigor, faixaDoEfeito, vezesDoGiro, VELOCIDADE_DO_GIRO } from './efeitosDaPeca'
import { TIPOS_MOBILIA } from './tipos'
import { versoesDoMovel } from './versoes'

/**
 * OS EFEITOS DA MÁQUINA (29/12/2026): sem mexer na ficha a peça é a de sempre, o que o mestre mudou volta igual do arquivo, o torto some, e a
 * jogadora recebe só o que mudou, sem a peça secreta e sem a luz da fornalha apagada. Desligado, o efeito some também do desenho.
 */

const GRADE = 40
const casa = (props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Casa de máquinas', 800, 800, GRADE), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 400, y: 480, size: 1, image: null }], props })
const dela = (props: Prop[]): Prop[] => filterMapForPlayer(casa(props), 'p1', { p1: ['ana'] }, 700).map.props
const peca = (tipo: TipoMobilia): Prop => criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)
const gravado = (mapa: MapData): unknown => JSON.parse(serializeMap(mapa)).versaoDoFormato
/** Na versão, no tamanho em que ela nasce: a cúpula pequena tem 3 casas, e não as 5 da média. */
const naVersao = (tipo: TipoMobilia, mobiliaVersao: string): Prop => ({ ...peca(tipo), mobiliaVersao, ...pegadaDeFabrica(tipo, mobiliaVersao, GRADE, 'frente', 'retangular') })
const sem = (prop: Prop, nome: NomeDoEfeito): Prop => comAparenciaDoMovel(prop, { efeitos: { [nome]: { desligado: true } } })

/** A peça pintada como o mapa a pede, e a cor num ponto dela, em casas a partir do meio. */
function pintada(prop: Prop): { pixels: Uint8ClampedArray; corEm: (x: number, y: number) => number[] } {
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error(`${prop.mobilia} sem desenho`)
  const { limites, pixels } = pintarMovel(chave.desenho, 1)
  // A imagem sai na escala da casa de referência, e não na da grade deste mapa.
  const pxPorCasa = (chave.desenho.casasW * G) / (prop.width / GRADE)
  return {
    pixels,
    corEm(x, y) {
      const onde = (Math.round(y * pxPorCasa - limites.y0) * limites.W + Math.round(x * pxPorCasa - limites.x0)) * 4
      return [...pixels.slice(onde, onde + 4)]
    },
  }
}
/** O quanto a cor é quente: o vermelho menos o azul. A brasa, o âmbar e a lente acesos passam longe do ferro, da fuligem e do vidro fosco. */
const calor = ([vermelho, , azul]: readonly number[]): number => vermelho - azul
const claro = ([vermelho, verde, azul]: readonly number[]): number => (vermelho + verde + azul) / 3
const iguais = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => a.length === b.length && a.every((v, i) => v === b[i])

/** O meio da fornalha é uma barra da grelha, igual acesa ou apagada: vale o ponto ou o logo ao lado, em casas. */
const NO_PONTO_OU_AO_LADO = [0, 0.05]

/** As de antes: o desenho da peça desligada é o desta outra versão dela. */
const COMO_A_DESLIGADA: readonly (readonly [TipoMobilia, string, NomeDoEfeito, string])[] = [
  ['caldeiraAVapor', 'ligada', 'fornalha', 'fria'], ['caldeiraColossal', 'acesa', 'fornalha', 'fria'], ['respiroBlindado', 'soltandoGas', 'vapor', 'persiana'],
  ['respiradouroVulcanico', 'ativo', 'fornalha', 'soFumaca'],
]
const voltou = (prop: unknown): Prop => deserializeMap(JSON.stringify({ ...JSON.parse(serializeMap(casa([]))), props: [prop] })).props[0]

describe('os efeitos da máquina (29/12/2026)', () => {
  it('sem mexer na ficha, toda peça com efeito nasce ligada, na velocidade e na luz de fábrica, e o mapa não sobe de formato', () => {
    const comEfeito = TIPOS_MOBILIA.filter((tipo) => EFEITOS_DA_PECA[tipo] !== undefined)
    expect(comEfeito.length).toBeGreaterThan(25)
    for (const tipo of comEfeito) {
      const prop = peca(tipo)
      expect(prop.efeitos, tipo).toBeUndefined()
      // Toda versão da tabela existe no catálogo: um id errado deixaria a máquina sem chave.
      const ids = versoesDoMovel(tipo)?.opcoes.map((opcao) => opcao.id) ?? []
      for (const versao of Object.keys(EFEITOS_DA_PECA[tipo] ?? {})) expect(ids, tipo).toContain(versao)
      for (const { nome, doEfeito, ligado, valor, aoContrario } of efeitosEmVigor(prop)) {
        // O alcance do calor de fábrica é o de cada peça: o do gerador é maior do que o da torre. E o gigante de pedra dorme até o mestre querer:
        // respirar, soltar bafo, abrir os olhos e tremer nascem desligados (31/12/2026).
        expect([ligado, valor, aoContrario], `${tipo}: ${nome}`).toEqual([doEfeito.nasceDesligado !== true, doEfeito.forca ?? faixaDoEfeito(nome).padrao, false])
      }
    }
    expect(luzDoObjeto(peca('caldeiraDeFornalha'))).toBe(LUZ_DOS_OBJETOS.caldeiraDeFornalha)
    expect(gravado(casa([peca('engrenagem'), peca('caldeiraAVapor')])), 'o mapa de antes grava o formato de antes').toBeUndefined()
  })

  it('a velocidade, o sentido, a força e a chave voltam iguais no formato 43; o torto some e o fora da faixa fica na beira dela', () => {
    const motor = comAparenciaDoMovel(peca('motorAVapor'), { efeitos: { giro: { valor: 2, aoContrario: true }, vapor: { desligado: true } } })
    expect(motor.efeitos).toEqual({ giro: { valor: 2, aoContrario: true }, vapor: { desligado: true } })
    expect(vezesDoGiro(motor)).toBe(-2)
    expect(gravado(casa([motor]))).toBe(43)
    expect(deserializeMap(serializeMap(casa([motor]))).props[0].efeitos).toEqual(motor.efeitos)
    // Mudar um não mexe no outro, e voltar tudo ao de fábrica apaga o campo.
    const semVapor = comAparenciaDoMovel(motor, { efeitos: { giro: { valor: VELOCIDADE_DO_GIRO.padrao, aoContrario: false } } })
    expect(semVapor.efeitos).toEqual({ vapor: { desligado: true } })
    expect(comAparenciaDoMovel(semVapor, { efeitos: { vapor: { desligado: false } } }).efeitos).toBeUndefined()

    expect(voltou({ ...peca('motorAVapor'), efeitos: { giro: { valor: 99, aoContrario: 'sim' }, vapor: 'muito', fornalha: { desligado: true }, inventado: { valor: 1 } } }).efeitos).toEqual({ giro: { valor: VELOCIDADE_DO_GIRO.maximo } })
    expect(voltou({ ...peca('mesa'), efeitos: { giro: { desligado: true } } }).efeitos, 'a mesa não gira').toBeUndefined()
  })

  it('a jogadora recebe só o que o mestre mudou; a peça secreta não chega, e a fornalha apagada não ilumina', () => {
    const caldeira = peca('caldeiraDeFornalha')
    const apagada = comAparenciaDoMovel(caldeira, { efeitos: { fornalha: { desligado: true } } })
    const [acesaDela] = dela([caldeira])
    const [apagadaDela] = dela([apagada])
    expect(acesaDela.efeitos).toBeUndefined()
    expect(apagadaDela.efeitos).toEqual({ fornalha: { desligado: true } })
    expect([fogoAcendeLuz(acesaDela), fogoAcendeLuz(apagadaDela)]).toEqual([true, false])
    // Só a fumaça desligada não apaga o fogo, e a fornalha fraca clareia menos.
    expect(luzDoObjeto(comAparenciaDoMovel(caldeira, { efeitos: { fumaca: { desligado: true } } }))).toEqual(luzDoObjeto(caldeira))
    const fraca = luzDoObjeto(comAparenciaDoMovel(caldeira, { efeitos: { fornalha: { valor: 0.3 } } }))
    expect(fraca?.forca ?? 0).toBeLessThan(luzDoObjeto(caldeira)?.forca ?? 0)
    expect(dela([{ ...apagada, secret: true }, { ...peca('motorAVapor'), secret: true }])).toEqual([])
    // As caldeiras de antes têm a mesma chave, e sem mexer nela a luz delas é a da tabela.
    for (const tipo of ['caldeiraAVapor', 'caldeiraColossal'] as const) {
      expect(luzDoObjeto(peca(tipo)), tipo).toBe(LUZ_DOS_OBJETOS[tipo])
      expect([fogoAcendeLuz(sem(peca(tipo), 'fornalha')), fogoAcendeLuz(sem(peca(tipo), 'vapor'))], tipo).toEqual([false, true])
    }
    // No holofote a força enfraquece o facho junto com o claro redondo.
    const [cheio, fraco] = [1, 0.1].map((valor) => luzDoObjeto(comAparenciaDoMovel(peca('holofoteGiratorio'), { efeitos: { janela: { valor } } })))
    const parte = (fraco?.forca ?? 1) / (cheio?.forca ?? 1)
    expect(parte).toBeLessThan(0.6)
    expect((fraco?.facho?.forca ?? 1) / (cheio?.facho?.forca ?? 1)).toBeCloseTo(parte, 6)
    // Na 3/4 a cabeça dele é a da imagem, parada: o facho para com ela. O farol, que não tem cabeça desenhada, continua a volta.
    const [doHolofote, doFarol] = [cheio, luzDoObjeto(peca('farol'))].map((luz) => luz?.facho)
    if (doHolofote === undefined || doFarol === undefined) throw new Error('sem facho')
    expect([fachoNaVista(doHolofote, {}, 'tres-quartos').vezes, fachoNaVista(doHolofote, {}, undefined).vezes, fachoNaVista(doFarol, {}, 'tres-quartos')]).toEqual([0, 1, doFarol])
  })

  it('desligado, o efeito some também do que está pintado: a brasa, os vidros, a lente, a baforada e os arcos', () => {
    const pintados = TIPOS_MOBILIA.flatMap((tipo) =>
      Object.keys(EFEITOS_DA_PECA[tipo] ?? {}).flatMap((versao) => efeitosEmVigor(naVersao(tipo, versao)).filter(({ doEfeito }) => doEfeito.pintado === true).map(({ nome, doEfeito }) => ({ tipo, versao, nome, pontos: doEfeito.pontos ?? [] }))),
    )
    expect(pintados.map(({ tipo, versao }) => `${tipo}/${versao}`).sort()).toEqual([
      'caldeiraAVapor/ligada', 'caldeiraColossal/acesa', 'caldeiraDeFornalha/acesa', 'caldeiraDeFornalha/gasta', 'colunaDeDescarga/ativa', 'holofoteGiratorio/aceso', 'holofoteGiratorio/gasto',
      'mesaDeComando/gasta', 'mesaDeComando/ligada', 'respiroBlindado/soltandoGas',
      // As bases no céu (30/12/2026).
      'cupulaDeCobre/media', 'cupulaDeCobre/pequena', 'cupulaDeCobre/grande', 'cupulaDeCobre/gasta', 'predioRedondo/baixo', 'predioRedondo/comTorre', 'predioRedondo/gasto', 'campanario/comSino', 'campanario/gasto',
      // A base de transmissão por fora (30/12/2026).
      'torreFarol/comEmblema', 'torreFarol/lisa', 'torreFarol/gasta', 'torreFarol/imagemSua', 'guaritaDePedra/comTelhado', 'guaritaDePedra/comAmeias', 'guaritaDePedra/gasta', 'holofoteDeVigia/noTripe', 'holofoteDeVigia/comGrade', 'holofoteDeVigia/gasto',
      'circuloDePouso/comEmblema', 'circuloDePouso/comH', 'circuloDePouso/lisa', 'circuloDePouso/gasta', 'circuloDePouso/imagemSua', 'radiografia/torax', 'radiografia/mao', 'radiografia/cranio',
      // O vulcão (30/12/2026): a lava acesa de cada peça.
      'pocaDeLava/viva', 'pocaDeLava/crosta', 'bombaVulcanica/emBrasa', 'bombaVulcanica/partida', 'colunaDeBasalto/comBrasa', 'pedraEmCorda/comBrasa', 'altarDeLava/aceso', 'altarDeLava/rachado',
      'forjaDeLava/acesa', 'forjaDeLava/emBrasa', 'canalDeLava/correndo', 'canalDeLava/comComporta', 'estatuaDePedraNegra/olhosAcesos',
      'respiradouroVulcanico/ativo', 'ponteDeCorrente/emBrasa', 'ossadaGigante/emBrasa',
      // O dieselpunk (31/12/2026): o metal derretido, a peça quente, os vidros, os faróis, o letreiro e a sirene.
      'turbogerador/girando', 'motorADiesel/girando', 'prensaHidraulica/batendo', 'prensaHidraulica/gasta', 'fornoDeFundicao/aceso', 'fornoDeFundicao/gasto', 'letreiroDeco/aceso', 'letreiroDeco/gasto',
      'sirene/tocando', 'bombaDeGasolina/nova', 'bombaDeGasolina/gasta', 'caminhaoAntigo/deLona', 'caminhaoAntigo/deCarga', 'caminhaoAntigo/deTanque', 'meiaLagarta/aberta', 'meiaLagarta/deLona',
      'tanqueDeGuerra/medio', 'mesaDeComando/deUsina', 'holofoteDeVigia/deBusca',
      // O frostpunk (31/12/2026): as fornalhas, as janelas e as lanternas do portão.
      'geradorCentral/medio', 'geradorCentral/baixo', 'geradorCentral/alto', 'torreDeCalor/nova', 'torreDeCalor/gasta', 'portaoDeEngrenagem/fechado', 'portaoDeEngrenagem/aberto', 'portaoDeEngrenagem/congelado',
      'portaoDeEngrenagem/arrombado', 'serrariaAVapor/serrando', 'serrariaAVapor/gasta', 'trenoAVapor/novo', 'trenoAVapor/gasto', 'casaDeLata/nova', 'casaDeLata/gasta', 'casaDeLata/soterrada',
      'panelaoDoRefeitorio/cheio', 'automatoDeQuatroPatas/andando', 'automatoDeQuatroPatas/parado',
      // As megaestruturas (31/12/2026): as janelas da cidade que anda.
      'cidadeQueAnda/deEsteiras', 'cidadeQueAnda/dePernas',
    ].sort())
    for (const { tipo, versao, nome, pontos } of pintados) {
      const [acesa, apagada] = [naVersao(tipo, versao), sem(naVersao(tipo, versao), nome)].map(pintada)
      expect(iguais(acesa.pixels, apagada.pixels), `${tipo}/${versao}`).toBe(false)
      for (const { x, y } of pontos) {
        // O painel da radiografia acende branco, a lâmpada das máquinas a diesel, verde, e a lanterna do portão, azul: neles conta o claro, e não o quente.
        const medida = tipo === 'radiografia' || tipo === 'turbogerador' || tipo === 'motorADiesel' || tipo === 'portaoDeEngrenagem' ? claro : calor
        const maisQuente = NO_PONTO_OU_AO_LADO.map((dx) => medida(acesa.corEm(x + dx, y)) - medida(apagada.corEm(x + dx, y)))
        expect(Math.max(...maisQuente), `${tipo}/${versao} em ${x}, ${y}`).toBeGreaterThan(40)
      }
    }
    for (const [tipo, versao, nome, como] of COMO_A_DESLIGADA) expect(iguais(pintada(sem(naVersao(tipo, versao), nome)).pixels, pintada(naVersao(tipo, como)).pixels), tipo).toBe(true)
    // O vapor do respiro é só o da tela: no meio da grade o desenho é o da persiana, com a folga do granulado (a baforada somava mais de 40).
    const [vapor, persiana] = ['soltandoVapor', 'persiana'].map((versao) => pintada(naVersao('respiroBlindado', versao)))
    for (const [x, y] of [[-0.1, -0.08], [0.08, -0.18], [0, -0.3], [-0.04, 0]]) expect(Math.max(...vapor.corEm(x, y).map((v, i) => Math.abs(v - persiana.corEm(x, y)[i]))), `${x}, ${y}`).toBeLessThan(25)
    // São mais de quarenta desenhos inteiros, cada um duas vezes: com a máquina cheia passa dos 5 s de fábrica (30/12/2026).
  }, 30_000)
})
