import { describe, expect, it, vi } from 'vitest'
import { BARALHO_DO_BURACO, buraco, type EstadoBuraco, type LanceBuraco } from '../../lib/jogosDeMesa/buraco'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { botaoComTexto, clicar, clicarEmSeguida, montar, trocar } from './testeDaMesa'

const NOMES = ['Bia', 'Caio']
const cartas = (texto: string): string[] => texto.split(' ').filter(Boolean).map((c) => (c.includes('.') ? c : `${c}.1`))

/** Uma mesa a dois na vez da Bia: o que não foi pedido fica no monte, e as cartas continuam 108. */
function mesaCom(mao: string, muda: Partial<Pick<EstadoBuraco, 'fase' | 'pegouMorto'>> & { jogos?: string[]; lixo?: string; opcoes?: Record<string, number> } = {}): EstadoBuraco {
  const base = buraco.comecar(2, 7, muda.opcoes ?? {})
  const jogos = (muda.jogos ?? []).map(cartas)
  const usadas = new Set([...cartas(mao), ...jogos.flat(), ...cartas(muda.lixo ?? '')])
  const sobra = BARALHO_DO_BURACO.filter((c) => !usadas.has(c))
  const pegouMorto = muda.pegouMorto ?? [false, false]
  const mortos = pegouMorto.filter((p) => !p).map(() => sobra.splice(0, 11))
  return { ...base, maos: [cartas(mao), sobra.splice(0, 11)], jogos: [jogos, []], lixo: cartas(muda.lixo ?? ''), mortos, monte: sobra, pegouMorto, fase: muda.fase ?? 'jogar', vez: 0 }
}

/** A tela da Bia ligada ao motor: cada lance que sai vira o estado seguinte, como o host faz. */
function telaDe(inicial: EstadoBuraco) {
  let e = inicial
  let versao = 1
  const feitos: LanceBuraco[] = []
  const janela = () => (
    <JanelaDoJogoDeMesa
      estado={{ type: 'jogoDeMesa.estado', partida: 'p1', jogo: 'buraco', versao, lugar: 0, nomes: NOMES, vez: buraco.vez(e), visao: JSON.parse(JSON.stringify(buraco.visaoDoLugar(e, 0))), lances: JSON.parse(JSON.stringify(buraco.lancesValidos(e, 0))) }}
      onLance={onLance}
      onDesistir={() => undefined}
      onFechar={() => undefined}
    />
  )
  const pendentes: number[] = []
  const onLance = vi.fn((l: { indice: number }) => void pendentes.push(l.indice))
  const tela = montar(janela())
  /** O host responde a tudo que a tela mandou, um lance por vez. */
  const responde = (): void => {
    for (let indice = pendentes.shift(); indice !== undefined; indice = pendentes.shift()) {
      const lance = buraco.lancesValidos(e, 0)[indice]
      if (lance === undefined) throw new Error('lance fora da lista')
      const r = buraco.jogar(e, 0, lance)
      if (!r.ok) throw new Error(r.motivo)
      feitos.push(lance)
      e = r.estado
      versao += 1
      trocar(janela())
    }
  }
  const naMao = (carta: string) => tela.querySelector(`.bu-mao [data-carta="${carta}"]`)
  return { tela, onLance, responde, feitos, naMao, estado: () => e }
}

describe('mesa de buraco', () => {
  it('marcar e baixar: sete cartas saem num gesto só, um lance por resposta do host, e viram uma canastra', () => {
    const { tela, responde, feitos, naMao, estado } = telaDe(mesaCom('o3 o4 o5 o6 o7 o8 o9 pK c10'))
    expect(botaoComTexto(tela, 'Baixar jogo')?.disabled).toBe(true)
    for (const c of cartas('o3 o4 o5 o6 o7 o8 o9')) clicar(naMao(c))
    clicar(botaoComTexto(tela, 'Baixar jogo'))
    // O segundo clique do par não marca nem baixa de novo.
    clicarEmSeguida(botaoComTexto(tela, 'Baixar jogo'))
    responde()
    expect(feitos.map((l) => l.tipo)).toEqual(['baixar', 'completar', 'completar', 'completar', 'completar'])
    expect(estado().jogos[0]).toEqual([cartas('o3 o4 o5 o6 o7 o8 o9')])
    expect(tela.textContent).toContain('Limpa')
    // Carta que não serve em lugar nenhum: a tela diz o porquê, e nada sai.
    clicar(naMao('pK.1'))
    clicar(naMao('c10.1'))
    expect(tela.textContent).toContain('Um jogo começa com três cartas.')
    expect(feitos).toHaveLength(5)
  })

  it('o clique duplo em Comprar não descarta a carta que apareceu debaixo do ponteiro, e a do lixo pede confirmação quando são muitas', () => {
    const lixo = 'p3 p5 p7 p9 pJ c3 c5 c7 c9 cJ e3 e5 e7'
    const { tela, onLance, responde, naMao, estado } = telaDe(mesaCom('o3 o4 cK eK', { fase: 'comprar', lixo }))
    clicar(botaoComTexto(tela, 'Levar o lixo'))
    expect(onLance).not.toHaveBeenCalled()
    expect(tela.textContent).toContain('Levar as 13 cartas do lixo para a mão?')
    // "Voltar" e "Comprar" ocupam o mesmo lugar: o segundo clique do par não compra.
    clicar(botaoComTexto(tela, 'Voltar'))
    clicarEmSeguida(botaoComTexto(tela, 'Comprar'))
    expect(onLance).not.toHaveBeenCalled()
    clicar(botaoComTexto(tela, 'Comprar'))
    clicarEmSeguida(botaoComTexto(tela, 'Comprar'))
    responde()
    clicarEmSeguida(naMao('cK.1'))
    expect(naMao('cK.1')?.getAttribute('aria-pressed')).toBe('false')
    expect(onLance).toHaveBeenCalledTimes(1)
    expect(estado().maos[0]).toHaveLength(5)
  })

  it('sem canastra limpa e com o morto já pego, a última carta não sai: o botão não acende e a tela diz o que falta', () => {
    const { tela, onLance, naMao } = telaDe(mesaCom('o6 o7 cK', { jogos: ['o3 o4 o5'], pegouMorto: [true, true] }))
    for (const c of ['o6.1', 'o7.1', 'cK.1']) clicar(naMao(c))
    expect(botaoComTexto(tela, 'Baixar jogo')?.disabled).toBe(true)
    clicar(naMao('cK.1'))
    clicar(tela.querySelector('[data-alvo="jogo:0"]'))
    expect(tela.textContent).toContain('Guarde duas cartas na mão: sem uma canastra limpa a dupla não bate.')
    expect(onLance).not.toHaveBeenCalled()
  })
})
