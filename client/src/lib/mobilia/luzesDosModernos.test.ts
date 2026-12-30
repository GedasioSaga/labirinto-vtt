import { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { createPropsRenderer, MESA_POSTA_LABEL } from '../../pixi/drawProps'
import { chaveDoMovel } from '../../pixi/moveis/chaveDoMovel'
import { claroDoGiroflex, claroDoPulso, criarLuzesQueAndam, GIROFLEX_MS, PASSADA_DO_PULSO_MS, VOLTA_DO_VENTILADOR_MS } from '../../pixi/luzesQueAndam'
import { pintarMovel } from '../../texturas/meioTermo/moveis'
import type { Prop, TipoMobilia } from '../../types/map'
import { comAparenciaDoMovel, mobiliaParaJogador, movelComOutraVersao, propMobiliaFromFile } from '../doMobilia/mudancasDoMovel'
import { pegadaDeFabrica } from '../doMobilia/tamanhoDaVersao'
import { luzDoObjeto } from '../luzDoFogo'
import { criarMovel } from '../mobilia'
import { ehLuminoso, lampadasDoTipo, versaoAcesa } from './luminosos'
import { LUZES_DOS_MODERNOS } from './luzesDosModernos'
import { versaoEmVigor, versoesDoMovel } from './versoes'

const G = 50
const LINHAS = Object.entries(LUZES_DOS_MODERNOS).flatMap(([tipo, versoes]) => Object.keys(versoes).map((versao) => ({ tipo: tipo as TipoMobilia, versao }))) // as: a chave da tabela é um tipo do catálogo
const peca = (tipo: TipoMobilia, versao: string, id = 'peca'): Prop => {
  const deFabrica = criarMovel(tipo, { x: 0, y: 0 }, G, id)
  return versaoEmVigor(tipo, undefined) === versao ? deFabrica : movelComOutraVersao(deFabrica, versao, G)
}
/** O claro de cada lâmpada de um objeto na tela, no instante. */
function clarosNaTela(prop: Prop, fase: number, tempo: number): number[] {
  const luzes = criarLuzesQueAndam(() => fase)
  const claros = luzes.colocar(prop, tempo, false)?.children[0]?.children.map((lampada) => lampada.alpha) ?? []
  luzes.destruir()
  return claros
}

describe('as luzes das peças modernas (28/12/2026)', () => {
  it('toda linha é uma versão que existe, com a lâmpada em cima da peça; a versão fora da tabela fica apagada', () => {
    expect(LINHAS.length).toBeGreaterThan(20)
    for (const { tipo, versao } of LINHAS) {
      expect(versoesDoMovel(tipo)?.opcoes.map((opcao) => opcao.id), tipo).toContain(versao)
      const { width, height } = pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular')
      for (const [x, y, raio, jeito] of lampadasDoTipo(tipo, versao)?.pontos ?? []) {
        // Do clarão só o meio fica na peça: ele é a luz que vaza para o chão em volta.
        const sobra = jeito?.clarao === undefined ? raio : 0
        expect(Math.abs(x) + sobra, `${tipo} ${versao} em x`).toBeLessThanOrEqual(width / 2)
        expect(Math.abs(y) + sobra, `${tipo} ${versao} em y`).toBeLessThanOrEqual(height / 2)
      }
    }
    expect([versaoAcesa('televisao', undefined), versaoAcesa('televisao', 'desligada'), versaoAcesa('celularNoChao', undefined), ehLuminoso('carroBatido')]).toEqual([true, false, false, false])
  })

  it('apagar e enfraquecer ficam no mapa e chegam à jogadora; acender de novo devolve a peça de fábrica', () => {
    const viatura = peca('viaturaDePolicia', 'suv')
    expect(mobiliaParaJogador(viatura)).not.toHaveProperty('luminoso')
    const fraca = comAparenciaDoMovel(viatura, { luminoso: { forca: 0.3 } })
    const apagada = comAparenciaDoMovel(fraca, { luminoso: { desligado: true } })
    expect(propMobiliaFromFile(apagada)).toBe(apagada)
    expect(mobiliaParaJogador(apagada).luminoso).toEqual({ forca: 0.3, desligado: true })
    expect([clarosNaTela(viatura, 0, 0).length > 0, clarosNaTela(apagada, 0, 0).length]).toEqual([true, 0])
    expect(comAparenciaDoMovel(apagada, { luminoso: { desligado: false, forca: 0.8 } })).not.toHaveProperty('luminoso')

    // O celular aceso já estava em mapa salvo antes de ter brilho: ele abre como era, e o mestre liga o brilho na ficha.
    for (const versao of ['aceso', 'tocando']) {
      const celular = peca('celularNoChao', versao)
      expect(clarosNaTela(celular, 0, 0), versao).toEqual([])
      const brilhando = comAparenciaDoMovel(celular, { luminoso: { desligado: false } })
      expect(propMobiliaFromFile(brilhando)).toBe(brilhando)
      expect(mobiliaParaJogador(brilhando).luminoso).toEqual({ desligado: false })
      expect(clarosNaTela(brilhando, 0, 0), versao).toHaveLength(1)
      // O celular que uma alavanca apaga e acende guarda a escolha, mesmo com o mapa salvo no meio.
      const apagadoNoDisco = propMobiliaFromFile(movelComOutraVersao(brilhando, 'apagado', G))
      expect(clarosNaTela(movelComOutraVersao(apagadoNoDisco, versao, G), 0, 0), versao).toHaveLength(1)
    }
    expect(clarosNaTela(peca('celularNoChao', 'inteiro'), 0, 0)).toHaveLength(1)
  })

  it('o giroflex bate até uma vez por segundo em cada lâmpada, uma cor na folga da outra, e duas viaturas batem juntas', () => {
    const [vermelha, azul] = [0, 1].map((lampada) => Array.from({ length: 200 }, (_nada, k) => claroDoGiroflex(lampada, k * 50)))
    const picos = vermelha.filter((claro, k) => k > 0 && k < 199 && claro > vermelha[k - 1] && claro >= vermelha[k + 1]).length
    expect(picos).toBeLessThanOrEqual(10)
    expect([claroDoGiroflex(0, 0) > 0.9, claroDoGiroflex(1, 0) < 0.1, claroDoGiroflex(1, GIROFLEX_MS / 2) > 0.9]).toEqual([true, true, true])
    // Nunca as duas no auge: a tela não dá um claro só, inteiro.
    expect(Math.max(...vermelha.map((claro, k) => Math.min(claro, azul[k])))).toBeLessThan(0.5)
    const daqui = clarosNaTela(peca('viaturaDePolicia', 'seda', 'uma'), 0.2, 430)
    expect(daqui).toEqual(clarosNaTela(peca('viaturaDePolicia', 'seda', 'outra'), 0.9, 430))
    expect(new Set(daqui).size).toBeGreaterThan(1)
  })

  it('em 3/4 a barra do giroflex fica pintada por cima do teto nos quatro giros, também com o carro virado para cima', () => {
    const vermelhos = (tipo: TipoMobilia, versao: string, rotation: number): number => {
      const chave = chaveDoMovel({ ...peca(tipo, versao), rotation }, 1, 1, 'tres-quartos')
      if (chave === null) throw new Error(`${tipo} sem desenho`)
      const { pixels } = pintarMovel(chave.desenho, 1)
      let quantos = 0
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 200 && pixels[i] > 130 && pixels[i] > pixels[i + 1] * 1.8 && pixels[i] > pixels[i + 2] * 1.8) quantos += 1
      return quantos
    }
    for (const versao of ['seda', 'suv']) {
      const [deLado, ...outros] = [0, 90, 180, 270].map((giro) => vermelhos('viaturaDePolicia', versao, giro))
      for (const [i, quantos] of outros.entries()) expect(quantos, `${versao} a ${(i + 1) * 90} graus`).toBeGreaterThan(deLado * 0.4)
    }
  })

  it('o batimento anda da esquerda para a direita na tela do monitor, as pás do ventilador giram, e desligado elas param à vista', () => {
    const oMaisClaro = (tempo: number): number => {
      const claros = Array.from({ length: 40 }, (_nada, i) => claroDoPulso(i, 40, tempo))
      return claros.indexOf(Math.max(...claros))
    }
    const passada = [0.1, 0.35, 0.6, 0.85].map((parte) => oMaisClaro(parte * PASSADA_DO_PULSO_MS))
    expect(passada).toEqual([...passada].sort((a, b) => a - b))
    expect(new Set(passada).size).toBe(4)
    expect([clarosNaTela(peca('monitorCardiaco', 'desligado'), 0, 0).length, clarosNaTela(peca('monitorCardiaco', 'semPulso'), 0, 0).length > 10]).toEqual([0, true])

    const giros = (prop: Prop, tempo: number): number[] => {
      const luzes = criarLuzesQueAndam(() => 0)
      const giro = luzes.colocar(prop, tempo, false)?.children[0]?.children.map((pa) => pa.rotation) ?? []
      luzes.destruir()
      return giro
    }
    const ventilador = peca('ventiladorDePe', 'dePe')
    const parado = comAparenciaDoMovel(ventilador, { luminoso: { desligado: true } })
    expect(giros(ventilador, 0)).toHaveLength(3)
    expect(giros(ventilador, VOLTA_DO_VENTILADOR_MS / 4)).not.toEqual(giros(ventilador, 0))
    expect([giros(parado, 0).length, giros(parado, VOLTA_DO_VENTILADOR_MS / 4)]).toEqual([3, giros(parado, 0)])
  })

  it('mudar a Velocidade não pula o ângulo, a linha do monitor é a da chave, e o laboratório e a obra apagam e enfraquecem na tela da jogadora', () => {
    const luzes = criarLuzesQueAndam(() => 0.3)
    const angulo = (prop: Prop, tempo: number): number => luzes.colocar(prop, tempo, false)?.children[0]?.children[0]?.rotation ?? NaN
    const naVelocidade = (prop: Prop, forca: number): Prop => comAparenciaDoMovel(prop, { luminoso: { forca } })
    for (const [tipo, versao] of [['ventiladorDePe', 'dePe'], ['centrifuga', 'girando'], ['betoneira', 'girando']] as const) { // o literal é o tipo do catálogo
      const girando = peca(tipo, versao, tipo)
      angulo(girando, 60_000)
      const antes = angulo(girando, 60_100)
      expect(angulo(naVelocidade(girando, 0.2), 60_100), `${tipo} mais devagar`).toBeCloseTo(antes, 9)
      expect(angulo(naVelocidade(girando, 1), 60_100), `${tipo} mais depressa`).toBeCloseTo(antes, 9)
      const depois = angulo(naVelocidade(girando, 1), 60_150)
      expect(depois, `${tipo} segue girando`).not.toBeCloseTo(antes, 3)
      // Desligado para onde está; ligado de novo parte dali, por mais que tenha ficado parado.
      const parado = comAparenciaDoMovel(girando, { luminoso: { desligado: true, forca: 1 } })
      expect([angulo(parado, 60_150), angulo(parado, 90_000), angulo(naVelocidade(girando, 1), 90_000)].map((a) => a.toFixed(6)), `${tipo} parado`).toEqual(Array(3).fill(depois.toFixed(6)))
    }
    luzes.destruir()

    // O monitor: nenhum ponto da linha some entre uma passada e outra, e um encosta no seguinte até na subida do pico.
    const monitor = peca('monitorCardiaco', 'batendo')
    for (const tempo of [0, 700, 1900]) expect(Math.min(...clarosNaTela(monitor, 0, tempo).slice(1))).toBeGreaterThanOrEqual(0.3)
    const linha = (lampadasDoTipo('monitorCardiaco', 'batendo')?.pontos ?? []).slice(1)
    const saltos = linha.slice(1).map(([x, y, , jeito], i) => Math.hypot(x - linha[i][0], y - (jeito?.alto ?? 0) - (linha[i][1] - (linha[i][3]?.alto ?? 0))))
    expect(Math.max(...saltos)).toBeLessThan(0.036)
    expect(clarosNaTela(comAparenciaDoMovel(monitor, { luminoso: { desligado: true } }), 0, 0)).toEqual([])

    for (const [tipo, versao] of [['centrifuga', 'girando'], ['mesaDeLuz', 'comNegativos'], ['capelaDeExaustao', 'acesa'], ['betoneira', 'girando'], ['cavaleteDeObra', 'listrado'], ['cavaleteDeObra', 'dePolicia']] as const) { // idem
      const nome = `${tipo} ${versao}`
      const acesa = peca(tipo, versao)
      const [fraca, apagada] = [{ forca: 0.3 }, { desligado: true }].map((luminoso) => comAparenciaDoMovel(acesa, { luminoso }))
      expect([ehLuminoso(tipo), clarosNaTela(acesa, 0, 0).length > 0], nome).toEqual([true, true])
      expect([mobiliaParaJogador(fraca).luminoso, mobiliaParaJogador(apagada).luminoso], nome).toEqual([{ forca: 0.3 }, { desligado: true }])
      const naTelaDela = (prop: Prop): Prop => ({ id: prop.id, x: prop.x, y: prop.y, width: prop.width, height: prop.height, rotation: prop.rotation, ...mobiliaParaJogador(prop) } as Prop) // as: o que a jogadora recebe do objeto
      for (const prop of [acesa, fraca, apagada]) expect(clarosNaTela(naTelaDela(prop), 0, 430), nome).toEqual(clarosNaTela(prop, 0, 430))
      const gira = lampadasDoTipo(tipo, versao)?.corre === 'gira'
      expect(clarosNaTela(apagada, 0, 0).length > 0, `${nome} desligada`).toBe(gira)
      const doMapa = [acesa, fraca, apagada].map((prop) => luzDoObjeto(prop)?.forca ?? 0)
      if (tipo === 'mesaDeLuz' || tipo === 'capelaDeExaustao') expect([doMapa[0] > doMapa[1], doMapa[1] > 0, doMapa[2]], `${nome} no mapa`).toEqual([true, true, 0])
      else expect(doMapa, `${nome} no mapa`).toEqual([0, 0, 0])
      expect(luzDoObjeto({ ...acesa, hidden: true }), `${nome} escondida`).toBeNull()
    }
    expect([versaoAcesa('mesaDeLuz', 'apagada'), versaoAcesa('capelaDeExaustao', 'apagada'), versaoAcesa('betoneira', 'parada'), versaoAcesa('cavaleteDeObra', 'tombado')]).toEqual([false, false, false, false])
  })

  it('a boca do fogão nasce apagada, e a chave da luminária e do foco apaga a luz do mapa junto com o brilho', () => {
    const fogao = criarMovel('fogaoAGas', { x: 0, y: 0 }, G, 'fogao')
    expect([ehLuminoso('fogaoAGas'), clarosNaTela(fogao, 0, 0).length]).toEqual([true, 0])
    expect(clarosNaTela(comAparenciaDoMovel(fogao, { luminoso: { desligado: false } }), 0, 0).length).toBeGreaterThan(0)

    for (const [tipo, versao] of [['luminariaDeChao', 'deCupula'], ['luminariaDeChao', 'arco'], ['mesaDeCirurgia', 'comFoco']] as const) { // o literal é o tipo do catálogo
      const acesa = peca(tipo, versao)
      const inteira = luzDoObjeto(acesa)?.forca ?? 0
      expect(inteira, `${tipo} ${versao}`).toBeGreaterThan(0)
      expect(luzDoObjeto(comAparenciaDoMovel(acesa, { luminoso: { forca: 0.3 } }))?.forca, `${tipo} fraca`).toBeLessThan(inteira)
      const apagada = comAparenciaDoMovel(acesa, { luminoso: { desligado: true } })
      expect([luzDoObjeto(apagada), clarosNaTela(apagada, 0, 0).length], `${tipo} desligada`).toEqual([null, 0])
    }
    expect(luzDoObjeto(peca('mesaDeCirurgia', 'coberta'))).toBeNull()
  })

  it('D33: em 10% a luminária ainda se vê acesa, e de 50% para cima a força é a que o mestre pôs', () => {
    const luminaria = peca('luminariaDeChao', 'deCupula')
    const inteira = luzDoObjeto(luminaria)?.forca ?? 0
    const vistas = [0.1, 0.3, 0.5, 1].map((forca) => {
      const naForca = comAparenciaDoMovel(luminaria, { luminoso: { forca } })
      const luzes = criarLuzesQueAndam(() => 0)
      const brilho = luzes.colocar(naForca, 0, false)?.children[0]?.alpha ?? 0
      luzes.destruir()
      return [brilho, (luzDoObjeto(naForca)?.forca ?? 0) / inteira].map((parte) => Math.round(parte * 1000) / 1000)
    })
    expect(vistas).toEqual([[0.3, 0.375], [0.4, 0.5], [0.5, 0.625], [1, 1]])
  })

  it('onde a força é a velocidade, o radar devagar ilumina o mesmo tanto que o rápido', () => {
    const [devagar, rapido] = [0.1, 1].map((forca) => luzDoObjeto(comAparenciaDoMovel(peca('radarDeParede', 'medio'), { luminoso: { forca } }))?.forca)
    expect(rapido).toBeGreaterThan(0)
    expect(devagar).toBe(rapido)
  })

  // Visto no programa em 28/12/2026: a tela acesa em cima da mesa derrubava o desenho do mapa inteiro.
  it('no editor, a luz do que fica em cima da mesa mora na mesa posta, logo acima da peça, e desce com ela para o chão', () => {
    const container = new Container()
    const renderer = createPropsRenderer()
    const vista = { cameraScale: 1, rendererResolution: 1 }
    const vizinhos = (pai: Container | undefined): string[] => (pai?.children ?? []).map((no) => no.label).filter((nome) => nome === 'mobilia' || nome === 'luzesQueAndam')
    const mesaPosta = (): Container | undefined => container.children.find((no) => no.label === MESA_POSTA_LABEL) as Container | undefined // as: o pai de peças é sempre um Container
    const viatura = { ...criarMovel('viaturaDePolicia', { x: 0, y: 0 }, G, 'v'), emCima: true as const }
    renderer.draw(container, [criarMovel('televisao', { x: 0, y: 0 }, G, 'tv'), viatura], null, vista)
    expect(vizinhos(mesaPosta())).toEqual(['mobilia', 'luzesQueAndam', 'mobilia', 'luzesQueAndam'])
    const { emCima: _emCima, ...noChao } = viatura
    renderer.draw(container, [criarMovel('televisao', { x: 0, y: 0 }, G, 'tv'), noChao], null, vista)
    expect([vizinhos(mesaPosta()), vizinhos(container)]).toEqual([['mobilia', 'luzesQueAndam'], ['mobilia', 'luzesQueAndam']])
  })
})
