// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { baralhoFrances } from '../../lib/jogosDeMesa/frances'
import { BARALHO_DO_TRUCO, truco, type EstadoTruco, type LanceTruco } from '../../lib/jogosDeMesa/truco'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { nomeDaCartaFrancesa } from './cartaFrancesa'
import { EscolhaDoJogo } from './EscolhaDoJogo'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { botaoComTexto, clicar, montar, trocar } from './testeDaMesa'
import { propsDoTabuleiro } from './visaoNoFio'

const NOMES = ['Ana', 'Bia', 'Caio', 'Davi']

function mesa(maos: string[], muda: Partial<EstadoTruco> = {}, opcoes: Record<string, number> = {}): EstadoTruco {
  const base = truco.comecar(maos.length, 7, opcoes)
  const lidas = maos.map((m) => m.split(' ').map((c) => `${c}.1`))
  const fora = new Set([...lidas.flat(), 'o7.1'])
  return { ...base, maos: lidas, monte: BARALHO_DO_TRUCO.filter((c) => !fora.has(c)), vira: 'o7.1', quemDeu: maos.length - 1, vez: 0, abriu: 0, eventos: [], ...muda }
}
const faz = (e: EstadoTruco, lugar: number, lance: LanceTruco): EstadoTruco => {
  const r = truco.jogar(e, lugar, lance)
  if (!r.ok) throw new Error(r.motivo)
  return r.estado
}
const QUATRO = ['pQ p2 p4', 'o4 o5 o6', 'c4 c5 c6', 'e4 e5 e6']

function janela(e: EstadoTruco, lugar: number | null, onLance = vi.fn(), versao = 1) {
  const mensagem: JogoDeMesaEstadoMessage = {
    type: 'jogoDeMesa.estado',
    partida: 'p',
    jogo: 'truco',
    versao,
    lugar,
    nomes: NOMES.slice(0, e.lugares),
    vez: truco.vez(e),
    visao: JSON.parse(JSON.stringify(truco.visaoDoLugar(e, lugar))),
    ...(lugar === null ? {} : { lances: JSON.parse(JSON.stringify(truco.lancesValidos(e, lugar))) }),
    ...(e.fim === null ? {} : { resultado: e.fim }),
  }
  return <JanelaDoJogoDeMesa estado={mensagem} onLance={onLance} onDesistir={vi.fn()} onFechar={vi.fn()} />
}
const lanceDe = (e: EstadoTruco, lugar: number, onLance: ReturnType<typeof vi.fn>): LanceTruco | undefined => truco.lancesValidos(e, lugar)[onLance.mock.lastCall?.[0]?.indice]

describe('MesaDeTruco', () => {
  it('as 52 cartas e o curinga têm nome próprio, e a manilha se diz na mão', () => {
    expect(new Set(baralhoFrances({ curingas: 1 }).map(nomeDaCartaFrancesa)).size).toBe(53)
    const caixa = montar(janela(mesa(QUATRO), 0))
    const mao = [...caixa.querySelectorAll('.un-mao button')].map((b) => b.getAttribute('aria-label'))
    expect(mao).toEqual(['Dama de paus, manilha', '2 de paus', '4 de paus'])
  })

  it('na vez: clicar joga a carta, e o pedido vai pelo botão da barra', () => {
    const e = mesa(QUATRO)
    const onLance = vi.fn()
    const caixa = montar(janela(e, 0, onLance))
    clicar(botaoComTexto(caixa, '2 de paus'))
    expect(lanceDe(e, 0, onLance)).toEqual({ tipo: 'jogar', posicao: 1 })
    clicar(botaoComTexto(caixa, 'Truco!'))
    expect(lanceDe(e, 0, onLance)).toEqual({ tipo: 'pedir', vale: 3 })
  })

  it('o pedido aparece para todos; só a dupla desafiada tem os botões, e o de quem espera diz por quem', () => {
    const e = faz(mesa(QUATRO), 0, { tipo: 'pedir', vale: 3 })
    const onLance = vi.fn()
    const caixa = montar(janela(e, 3, onLance))
    expect(caixa.querySelector('.tr-faixa')?.textContent).toBe('Truco!Ana pediu: a mão passa a valer 3.')
    for (const [texto, lance] of [['Aceitar (vale 3)', { tipo: 'aceitar', vale: 3 }], ['Correr (dá 1)', { tipo: 'correr', vale: 1 }], ['Seis!', { tipo: 'aumentar', vale: 6 }]] as const) {
      clicar(botaoComTexto(caixa, texto))
      expect(lanceDe(e, 3, onLance)).toEqual(lance)
    }
    trocar(janela(e, 2))
    expect(botaoComTexto(caixa, 'Aceitar (vale 3)')).toBeUndefined()
    expect(caixa.querySelector('.un-eu-dica')?.textContent).toBe('Esperando Bia ou Davi responder.')
  })

  it('guardada, a pílula chama a dupla inteira que tem de responder', () => {
    const e = faz(mesa(QUATRO), 0, { tipo: 'pedir', vale: 3 })
    const caixa = montar(janela(e, 3))
    clicar(botaoComTexto(caixa, 'Minimizar'))
    expect(caixa.querySelector('.jm-pilula-vez')?.textContent).toBe('Responda ao pedido')
    expect(caixa.querySelector('.jm-pilula-ponto--minha')).not.toBeNull()
  })

  it('carta virada: o botão troca o lance, e a carta sai de costas na mesa dos outros', () => {
    let e = mesa(['p3 p2 p4', 'o4 o5 o6'], {}, { coberta: 1 })
    e = faz(faz(e, 0, { tipo: 'jogar', posicao: 0 }), 1, { tipo: 'jogar', posicao: 0 })
    const onLance = vi.fn()
    const caixa = montar(janela(e, 0, onLance))
    clicar(botaoComTexto(caixa, 'Virada'))
    clicar(botaoComTexto(caixa, '4 de paus'))
    const lance = lanceDe(e, 0, onLance)
    expect(lance).toEqual({ tipo: 'jogar', posicao: 1, coberta: true })
    trocar(janela(faz(e, 0, { tipo: 'jogar', posicao: 1, coberta: true }), 1, undefined, 2))
    expect(caixa.querySelector('.tr-carta')?.getAttribute('aria-label')).toBe('Ana: carta virada para baixo')
  })

  it('mão de onze: a mão do parceiro na mesa e os dois botões; mão de ferro: três costas que se jogam', () => {
    const acabou = { fimDaMao: { venceu: null, ganhou: 0, motivo: 'vazas' } } as const
    const onze = faz(mesa(QUATRO, { placar: [11, 5], ...acabou }), 0, { tipo: 'continuar' })
    const caixa = montar(janela(onze, 0))
    expect(caixa.querySelectorAll('.tr-parceiro [role=img]')).toHaveLength(3)
    expect(botaoComTexto(caixa, 'Jogar (vale 3)')).toBeDefined()
    expect(botaoComTexto(caixa, 'Correr (dá 1)')).toBeDefined()
    const ferro = faz(mesa(QUATRO, { placar: [11, 11], quemDeu: 2, ...acabou }), 3, { tipo: 'continuar' })
    const onLance = vi.fn()
    trocar(janela(ferro, 0, onLance, 2))
    expect(caixa.querySelector('.tr-parceiro')).toBeNull()
    clicar(botaoComTexto(caixa, 'Carta 2, sem ver'))
    expect(lanceDe(ferro, 0, onLance)).toEqual({ tipo: 'jogar', posicao: 1 })
  })

  it('a vaza que acabou fica à vista com quem levou; no fim, os tentos por pessoa', () => {
    let e = mesa(QUATRO, { placar: [11 - 2, 0], vale: 3 })
    for (const l of [0, 1, 2, 3]) e = faz(e, l, { tipo: 'jogar', posicao: 0 })
    const caixa = montar(janela(e, 1))
    expect(caixa.querySelectorAll('.tr-carta')).toHaveLength(4)
    expect(caixa.querySelector('.tr-carta--levou')?.getAttribute('aria-label')).toBe('Ana: Dama de paus, manilha, levou a vaza')
    for (const l of [0, 1, 2, 3]) e = faz(e, l, { tipo: 'jogar', posicao: 0 })
    trocar(janela(e, 0, undefined, 2))
    expect(caixa.querySelector('.jm-fim-titulo')?.textContent).toBe('Sua dupla venceu')
    expect(caixa.querySelector('.jm-fim-pontos')?.textContent).toBe('Ana12 tentosBia0 tentosCaio12 tentosDavi0 tentos')
  })

  it('visão torta do fio não vira tela: cada campo trocado recusa a partida inteira', () => {
    const visao: Record<string, unknown> = JSON.parse(JSON.stringify(truco.visaoDoLugar(mesa(QUATRO), 0)))
    expect(propsDoTabuleiro('truco', visao, [])).not.toBeNull()
    for (const campo of Object.keys(visao)) expect(propsDoTabuleiro('truco', { ...visao, [campo]: 'lixo' }, []), campo).toBeNull()
    expect(propsDoTabuleiro('truco', { ...visao, lugares: 3 }, [])).toBeNull()
    expect(propsDoTabuleiro('truco', visao, [{ tipo: 'jogar', posicao: 9 }])).toBeNull()
  })

  it('a escolha: com três pessoas não dá, e a dica diz 2 ou 4; com quatro, pergunta a dupla', () => {
    const onDesafiar = vi.fn()
    const caixa = montar(
      <EscolhaDoJogo jogos={[{ id: 'truco', nome: 'Truco', min: 2, max: 4 }]} convidaveis={['Bia', 'Caio', 'Davi'].map((nome) => ({ ref: nome, nome }))} mestre={false} eu="Ana" onDesafiar={onDesafiar} onCancelar={vi.fn()} />,
    )
    const marcar = (texto: string): void => clicar([...caixa.querySelectorAll('label')].find((l) => l.textContent?.startsWith(texto))?.querySelector('input'))
    marcar('Truco')
    marcar('Bia')
    marcar('Caio')
    expect(caixa.textContent).toContain('Truco é para 2 ou 4 pessoas: ponha ou tire alguém.')
    expect(botaoComTexto(caixa, 'Desafiar')?.disabled).toBe(true)
    marcar('Davi')
    marcar('Davi joga com você')
    expect(caixa.textContent).toContain('Ana e Davi contra Bia e Caio')
    clicar(botaoComTexto(caixa, 'Desafiar'))
    expect(onDesafiar).toHaveBeenCalledWith('truco', ['Bia', 'Davi', 'Caio'], {})
  })
})
