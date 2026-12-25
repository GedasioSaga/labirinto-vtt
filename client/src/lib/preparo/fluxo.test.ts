/** O FLUXO DA SESSÃO (25/12/2026): o caminho aceso, o que se apaga, o "Arrumar" e a volta do disco. Dados inventados. */
import { expect, it } from 'vitest'
import { arrumarFluxo, cobreCaixa, lugarDaSeguinte, TAMANHO_DA_CAIXA } from './arrumarFluxo'
import { verbeteNovo } from './enciclopedia'
import { acontecidosDoFluxo, alternarPasso, comCaixaMudada, comFluxo, comSeta, fluxoDaSessao, noJogo, semCaixa, type TipoDeCaixa } from './fluxo'
import type { Ponto } from './posicoesDaTeia'
import { desenharSeta, pontoDaCurva } from './setaDoFluxo'
import { ARQUIVO_DO_VERBETE, type Fluxo } from './tipos'

const caixa = (id: string, tipo: TipoDeCaixa = 'cena', extra = {}) => ({ id, tipo, texto: id, x: 0, y: 0, ...extra })
const seta = (de: string, para: string, rotulo = '') => ({ id: `${de}>${para}`, de, para, rotulo })

/** Cais, "Confiam?", duas saídas (uma com a emboscada), e o fim comum. */
const NOITE: Fluxo = {
  caixas: [caixa('cais', 'cena', { cena: { chave: 'porto', sceneId: 's1' } }), caixa('Confiam?', 'escolha'), caixa('barco'), caixa('emboscada', 'encontro'), caixa('carta', 'pista', { verbetes: ['vb-carta'] }), caixa('fim', 'fim')],
  setas: [seta('cais', 'Confiam?'), seta('Confiam?', 'barco', 'se confiarem no capitão'), seta('Confiam?', 'emboscada', 'se fugirem'), seta('emboscada', 'carta'), seta('barco', 'fim'), seta('carta', 'fim'), seta('barco', 'cais', 'se voltarem')],
  caminho: [],
}

it('o caminho fica aceso, o que já não acontece se apaga e a próxima caixa é a que a seta mostra', () => {
  const antes = noJogo(NOITE)
  expect([antes.agora, antes.seguintes.map(({ caixa }) => caixa.id), antes.apagadas.size]).toEqual([undefined, ['cais'], 0])
  const andou = ['cais', 'Confiam?', 'emboscada'].reduce(alternarPasso, NOITE)
  const jogo = noJogo(andou)
  expect(jogo.agora?.id).toBe('emboscada')
  expect([...jogo.passos]).toEqual([['cais', 1], ['Confiam?', 2], ['emboscada', 3]])
  expect([...jogo.setasAcesas]).toEqual(['cais>Confiam?', 'Confiam?>emboscada'])
  expect([...jogo.apagadas]).toEqual(['barco'])
  expect(jogo.seguintes.map(({ caixa, seta }) => [caixa.id, seta?.rotulo])).toEqual([['carta', '']])
  expect(noJogo(alternarPasso(andou, 'emboscada')).seguintes.map(({ seta }) => seta?.rotulo)).toEqual(['se confiarem no capitão', 'se fugirem'])
  // A escolha conta o que o grupo escolheu, e levar duas vezes é o mesmo evento.
  const linhas = acontecidosDoFluxo(andou, ({ texto }) => texto).map(({ linha }) => linha)
  expect(linhas.map((linha) => linha.texto)).toEqual(['cais', 'Confiam? se fugirem', 'emboscada'])
  expect(acontecidosDoFluxo(andou, ({ texto }) => texto).map(({ linha }) => linha.id)).toEqual(linhas.map((linha) => linha.id))
})

it('mudar não deixa ponta solta: apagar leva as setas e o passo, o tipo leva só o que cabe, o fim não tem depois', () => {
  const sem = semCaixa(alternarPasso(NOITE, 'Confiam?'), 'Confiam?')
  expect(sem.setas.some((uma) => uma.de === 'Confiam?' || uma.para === 'Confiam?')).toBe(false)
  expect(sem.caminho).toEqual([])
  expect(comCaixaMudada(NOITE, 'cais', { tipo: 'pista' }).caixas[0]).not.toHaveProperty('cena')
  expect(comCaixaMudada(NOITE, 'cais', { tipo: 'encontro' }).caixas[0]).toHaveProperty('cena')
  for (const [de, para] of [['fim', 'cais'], ['cais', 'cais'], ['cais', 'Confiam?'], ['cais', 'sumiu']] as const) expect(comSeta(NOITE, de, para)).toBe(NOITE)
  // A sessão com fluxo vai ao disco e volta igual; sem caixa nenhuma, o campo some.
  const sessao = verbeteNovo('sessao', 'Sessão 1', { campanhas: ['c'] })
  const com = comFluxo(sessao, alternarPasso(NOITE, 'cais'))
  const lido = ARQUIVO_DO_VERBETE.molde.ler(JSON.parse(JSON.stringify(ARQUIVO_DO_VERBETE.molde.gravar(com))), 'verbete')
  expect(lido.ok && fluxoDaSessao(lido.valor)).toEqual(fluxoDaSessao(com))
  expect(comFluxo(com, { caixas: [], setas: [], caminho: [] }).sessao).toEqual({ revelarHoje: [], aconteceu: [] })
})

it('arrumar: quem vem depois fica embaixo, ninguém cobre ninguém e o mesmo fluxo dá o mesmo desenho, com 200 caixas', () => {
  const pequena = arrumarFluxo(NOITE)
  const y = (id: string) => pequena.get(id)?.y ?? Number.NaN
  for (const uma of NOITE.setas) if (uma.rotulo !== 'se voltarem') expect(y(uma.para), uma.id).toBeGreaterThan(y(uma.de))
  expect(y('barco')).toBe(y('emboscada'))
  // A seta que pula fileiras (do barco ao fim) desvia da caixa que está no meio, a da carta.
  const [barco, carta, fim] = ['barco', 'carta', 'fim'].map((id) => pequena.get(id) ?? { x: 0, y: 0 }) as [Ponto, Ponto, Ponto]
  const { curva, abre } = desenharSeta(barco, fim, 1, 1, pequena.values())
  const pontos = Array.from({ length: 21 }, (_, i) => pontoDaCurva(curva, i / 20))
  expect(pontos.filter((ponto) => Math.abs(ponto.x - carta.x) < TAMANHO_DA_CAIXA.w / 2 && Math.abs(ponto.y - carta.y) < TAMANHO_DA_CAIXA.h / 2)).toEqual([])
  // O que está escrito nela se abre para o lado de fora da carta, não por trás.
  expect(abre).toBe(Math.sign((pontos[10]?.x ?? carta.x) - carta.x))
  // Entre duas caixas lado a lado não cabe o que está escrito: ele fica acima delas, não atrás.
  const vizinhas = [{ x: 0, y: 0 }, { x: TAMANHO_DA_CAIXA.w + 48, y: 0 }] as const
  expect(desenharSeta(vizinhas[0], vizinhas[1]).rotulo.y).toBeLessThan(-TAMANHO_DA_CAIXA.h / 2)
  const caixas = Array.from({ length: 200 }, (_, i) => caixa(`c${i}`))
  const setas = Array.from({ length: 300 }, (_, i) => (i < 180 ? seta(`c${Math.floor(i / 2)}`, `c${i + 1}`) : seta(`c${(i * 7) % 190}`, `c${((i * 7) % 190) + 1 + (i % 9)}`)))
  const grande = arrumarFluxo({ caixas, setas })
  expect(grande.size).toBe(200)
  const lugares = [...grande.values()]
  expect(lugares.flatMap((a, i) => lugares.slice(i + 1).filter((b) => cobreCaixa(a, b)))).toEqual([])
  expect([...arrumarFluxo({ caixas, setas })]).toEqual([...grande])
  // A caixa nova nasce embaixo, e a segunda ao lado dela.
  const de = { x: 100, y: 100 }
  const primeira = lugarDaSeguinte({ caixas: [caixa('a', 'cena', de)] }, de)
  const segunda = lugarDaSeguinte({ caixas: [caixa('a', 'cena', de), caixa('b', 'cena', primeira)] }, de)
  expect([primeira.x, segunda.y, cobreCaixa(primeira, segunda)]).toEqual([100, primeira.y, false])
})
