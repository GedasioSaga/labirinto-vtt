import { afterEach, describe, expect, it } from 'vitest'
import { tentativasDoTexto, textoDasTentativas, type TentativaNaFechadura } from '../lib/fechaduras/tentativas'
import { gravarTentativasAgora, ligarTentativasAoDisco, useTentativasNasFechadurasStore, type LugarDasTentativas } from './tentativasNasFechadurasStore'

/**
 * G3 das fechaduras (PLANO, tabela da G2): o registro das tentativas vai à
 * pasta da aventura; fechar o app não apaga mais a lista.
 */

function tentativa(quando: number, ficha = 'Lara'): TentativaNaFechadura {
  return { quando, jogador: 'Bia', ficha, cena: 'Cripta', wallId: 'w1', tipo: 'arrombar', dificuldade: 'normal', resultado: 'barulho', texto: 'A porta aguentou. Fez barulho.' }
}

const esperar = () => new Promise((resolver) => setTimeout(resolver, 10))

function discoDeMentira(inicial: Record<string, TentativaNaFechadura[]>) {
  const pastas = new Map(Object.entries(inicial))
  return {
    pastas,
    ler: async (pasta: string) => pastas.get(pasta) ?? null,
    gravar: async (pasta: string, lista: readonly TentativaNaFechadura[]) => {
      pastas.set(pasta, [...lista])
    },
  }
}

afterEach(() => useTentativasNasFechadurasStore.setState({ tentativas: [] }))

describe('as tentativas nas fechaduras no disco, por aventura', () => {
  it('abrir a aventura lê a lista dela; a tentativa nova vai ao arquivo dela', async () => {
    const disco = discoDeMentira({ '/a': [tentativa(1)] })
    let lugar: LugarDasTentativas | null = { pasta: '/a', mesaId: 'adv-a' }
    const avisos: (() => void)[] = []
    const parar = ligarTentativasAoDisco({ lugar: () => lugar, assinarLugar: (aoMudar) => (avisos.push(aoMudar), () => undefined), disco, intervaloMs: 0 })
    await esperar()
    expect(useTentativasNasFechadurasStore.getState().tentativas.map((t) => t.quando)).toEqual([1])
    useTentativasNasFechadurasStore.getState().registrar(tentativa(2))
    await esperar()
    expect(disco.pastas.get('/a')?.map((t) => t.quando)).toEqual([2, 1])

    // Outra aventura: a lista é a dela, e a da primeira fica no disco.
    lugar = { pasta: '/b', mesaId: 'adv-b' }
    for (const avisar of avisos) avisar()
    await esperar()
    expect(useTentativasNasFechadurasStore.getState().tentativas).toEqual([])
    useTentativasNasFechadurasStore.getState().registrar(tentativa(3, 'Zoro'))
    await esperar()
    expect(disco.pastas.get('/b')?.map((t) => t.ficha)).toEqual(['Zoro'])
    expect(disco.pastas.get('/a')?.map((t) => t.quando)).toEqual([2, 1])
    parar()
  })

  it('a aventura nunca salva (sem pasta) guarda na memória e leva a lista ao ganhar a pasta', async () => {
    const disco = discoDeMentira({})
    let lugar: LugarDasTentativas | null = null
    const avisos: (() => void)[] = []
    const parar = ligarTentativasAoDisco({ lugar: () => lugar, assinarLugar: (aoMudar) => (avisos.push(aoMudar), () => undefined), disco, intervaloMs: 0 })
    useTentativasNasFechadurasStore.getState().registrar(tentativa(5))
    await esperar()
    expect(disco.pastas.size).toBe(0)
    lugar = { pasta: '/nova', mesaId: 'adv-nova' }
    for (const avisar of avisos) avisar()
    await esperar()
    expect(disco.pastas.get('/nova')?.map((t) => t.quando)).toEqual([5])
    parar()
  })

  it('fechar a janela grava na hora a tentativa que a espera de 1 s segurava, e o desligar depois não grava de novo', async () => {
    const disco = discoDeMentira({ '/a': [] })
    let gravacoes = 0
    const lento = {
      ler: disco.ler,
      // O disco de verdade demora: o fechar espera a gravação acabar, e não só começar.
      gravar: async (pasta: string, lista: readonly TentativaNaFechadura[]) => {
        gravacoes++
        await esperar()
        await disco.gravar(pasta, lista)
      },
    }
    const parar = ligarTentativasAoDisco({ lugar: () => ({ pasta: '/a', mesaId: 'adv-a' }), assinarLugar: () => () => undefined, disco: lento })
    await esperar()
    useTentativasNasFechadurasStore.getState().registrar(tentativa(2))
    // O que o App faz no X da janela (onCloseRequested): a limpeza do efeito não roda quando a janela morre.
    await gravarTentativasAgora()
    expect(disco.pastas.get('/a')?.map((t) => t.quando)).toEqual([2])
    parar()
    await esperar()
    expect(gravacoes).toBe(1)
  })

  it('fechar a aventura grava na hora o que a espera segurava, como trocar de aventura', async () => {
    const disco = discoDeMentira({ '/a': [], '/b': [] })
    let lugar: LugarDasTentativas | null = { pasta: '/a', mesaId: 'adv-a' }
    const avisos: (() => void)[] = []
    const mudarPara = async (novo: LugarDasTentativas | null) => {
      lugar = novo
      for (const avisar of avisos) avisar()
      await esperar()
    }
    // Um intervalo que o teste nunca alcança: só o "na hora" grava.
    const parar = ligarTentativasAoDisco({ lugar: () => lugar, assinarLugar: (aoMudar) => (avisos.push(aoMudar), () => undefined), disco, intervaloMs: 60_000 })
    await esperar()
    useTentativasNasFechadurasStore.getState().registrar(tentativa(1))
    await mudarPara({ pasta: '/b', mesaId: 'adv-b' })
    expect(disco.pastas.get('/a')?.map((t) => t.quando)).toEqual([1])
    useTentativasNasFechadurasStore.getState().registrar(tentativa(2))
    await mudarPara(null)
    expect(disco.pastas.get('/b')?.map((t) => t.quando)).toEqual([2])
    parar()
  })

  it('G4: o mapa novo (sem pasta) aberto depois de uma aventura não grava no arquivo dela, e leva a lista dele ao primeiro Salvar', async () => {
    const disco = discoDeMentira({ '/a': [tentativa(1)] })
    let lugar: LugarDasTentativas | null = { pasta: '/a', mesaId: 'adv-a' }
    const avisos: (() => void)[] = []
    const mudarPara = async (novo: LugarDasTentativas | null) => {
      lugar = novo
      for (const avisar of avisos) avisar()
      await esperar()
    }
    const parar = ligarTentativasAoDisco({ lugar: () => lugar, assinarLugar: (aoMudar) => (avisos.push(aoMudar), () => undefined), disco, intervaloMs: 0 })
    await esperar()
    useTentativasNasFechadurasStore.getState().registrar(tentativa(2))
    await esperar()
    // O mapa novo, nunca salvo: a lista da aventura fica no disco dela, e a do mapa começa vazia.
    await mudarPara(null)
    useTentativasNasFechadurasStore.getState().registrar(tentativa(3, 'Zoro'))
    await esperar()
    expect(disco.pastas.get('/a')?.map((t) => t.quando)).toEqual([2, 1])
    expect(useTentativasNasFechadurasStore.getState().tentativas.map((t) => t.quando)).toEqual([3])
    // O primeiro Salvar: a pasta nova leva só a tentativa do mapa novo.
    await mudarPara({ pasta: '/nova', mesaId: 'adv-nova' })
    expect(disco.pastas.get('/nova')?.map((t) => t.ficha)).toEqual(['Zoro'])
    expect(useTentativasNasFechadurasStore.getState().tentativas.map((t) => t.quando)).toEqual([3])
    parar()
  })

  it('o texto do arquivo volta igual; a linha torta sai e o arquivo que não é a lista é null', () => {
    const lista = [tentativa(2), tentativa(1)]
    expect(tentativasDoTexto(textoDasTentativas(lista))).toEqual(lista)
    const comTorta = JSON.stringify({ versao: 1, tentativas: [tentativa(2), { quando: 'ontem' }] })
    expect(tentativasDoTexto(comTorta)).toEqual([tentativa(2)])
    expect(tentativasDoTexto('{ nada')).toBeNull()
    expect(tentativasDoTexto(JSON.stringify({ versao: 99, tentativas: [] }))).toBeNull()
  })
})
