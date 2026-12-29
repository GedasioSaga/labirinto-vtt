// @vitest-environment node
/**
 * O OVERLOAD QUE SÓ ABRE NA QUEDA OU POR DERRUBADOS (pedido de 28/12/2026): os dois modelos jogados na store do app, com a
 * bancada de `batalhaFabrica.queda.testkit.ts`. Os cantos (a virada, o Desfazer, a posse) moram em `batalhaFabrica.quedaNosCantos.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { NOME_DO_CANSACO } from '../lib/batalha/recursosDaBatalha'
import { derrubadosNaBatalha } from '../lib/batalha/derrubados'
import { MOTIVO_DE_QUEM_CAIU, NOME_DO_DE_PE } from '../lib/batalha/queda'
import type { CartaoDaFicha, Personagem } from '../lib/personagem'
import { selosNasFichasDoMestre } from '../components/batalha/marcasNoMapa'
import { CENA, MESTRE, HEROI, PIRATA, pirata, semTecnica, doModelo, comPeca, comForma, heroina, queSegura, type Prova, batalha, contraUm, cena, naVezDe, passar, token, pessoa, recurso, fase, caido, selosDe, ultima, atacar, bater, ativar, cair, vidaNaFicha } from './batalhaFabrica.queda.testkit'

describe('a pergunta da queda', () => {
  it('o golpe leva a 0, a pergunta abre e ninguém conta como caído; ativar paga, põe a vida e liga a forma pelos turnos da peça', () => {
    const prova = contraUm(queSegura(HEROI, 100, comForma))
    bater(prova, PIRATA, [HEROI])
    expect([fase(prova), caido(prova), recurso(prova, 'hp')]).toEqual(['pergunta', false, 0])
    expect(ativar(prova)).toBe(true)
    const daForma = cena(prova).turnos.formas?.[pessoa(prova).id]
    expect([fase(prova), caido(prova), recurso(prova, 'hp'), recurso(prova, 'sp'), selosDe(prova), pessoa(prova).cartoesAtivos.length, daForma?.duracao?.faltam]).toEqual(['dePe', false, 1, 80, [NOME_DO_DE_PE], 1, 3])
    expect(cena(prova).turnos.combate?.[pessoa(prova).id]?.overload).toBe(true)
  })

  it('"Cair" derruba, e o Desfazer de cada linha volta a pergunta e depois a vida', () => {
    const prova = contraUm(queSegura())
    bater(prova, PIRATA, [HEROI])
    const doGolpe = cena(prova).registro.at(-1)?.id ?? ''
    expect(cair(prova)).toBe(true)
    expect([fase(prova), caido(prova)]).toEqual(['caiu', true])
    expect(prova.loja.getState().desfazer(CENA, cena(prova).registro.at(-1)?.id ?? '', MESTRE)).toBe(true)
    expect([fase(prova), caido(prova)]).toEqual(['pergunta', false])
    expect(prova.loja.getState().desfazer(CENA, doGolpe, MESTRE)).toBe(true)
    expect([fase(prova), recurso(prova, 'hp')]).toEqual(['inteiro', 300])
  })

  it('o Desfazer do Ativar devolve o SP, o Overload, o selo e a pergunta', () => {
    const prova = contraUm(queSegura(HEROI, 100, comForma))
    bater(prova, PIRATA, [HEROI])
    expect(ativar(prova)).toBe(true)
    expect(prova.loja.getState().desfazer(CENA, cena(prova).registro.at(-1)?.id ?? '', MESTRE)).toBe(true)
    expect([fase(prova), recurso(prova, 'hp'), recurso(prova, 'sp'), selosDe(prova), pessoa(prova).cartoesAtivos, cena(prova).turnos.combate?.[pessoa(prova).id]?.overload === true]).toEqual(['pergunta', 0, 100, [], [], false])
    expect(ativar(prova)).toBe(true)
  })

  it('sem SP para o custo, ativar é recusado e nada muda; quem não responde até o fim da vez dele cai', () => {
    const prova = contraUm(queSegura(HEROI, 15))
    bater(prova, PIRATA, [HEROI])
    expect([ativar(prova), fase(prova), recurso(prova, 'sp')]).toEqual([false, 'pergunta', 15])
    naVezDe(prova, HEROI)
    expect(fase(prova)).toBe('pergunta')
    naVezDe(prova, PIRATA, true)
    expect([fase(prova), caido(prova)]).toEqual(['caiu', true])
  })

  it('dois no mesmo golpe: cada um tem a pergunta dele e responde por si', () => {
    const outra = 'Aliada'
    const prova = batalha([{ ficha: queSegura(), lado: 'a' }, { ficha: queSegura(outra), lado: 'a' }, { ficha: pirata(), lado: 'b' }])
    bater(prova, PIRATA, [HEROI, outra])
    expect([fase(prova), fase(prova, outra)]).toEqual(['pergunta', 'pergunta'])
    expect([ativar(prova), cair(prova, outra)]).toEqual([true, true])
    expect([caido(prova), caido(prova, outra)]).toEqual([false, true])
  })

  it('a queda pelo ajuste da ficha (o perigo do mapa, o dano por fora) também pergunta; a cura no meio da pergunta a desfaz', () => {
    const prova = contraUm(queSegura())
    naVezDe(prova, PIRATA)
    vidaNaFicha(prova, 0)
    naVezDe(prova, HEROI)
    expect(fase(prova)).toBe('pergunta')
    vidaNaFicha(prova, 40)
    naVezDe(prova, PIRATA, true)
    expect([fase(prova), caido(prova), recurso(prova, 'hp')]).toEqual(['inteiro', false, 40])
  })

  it('a queda pelo dano por turno pergunta, na vez dela mesma', () => {
    const prova = contraUm(queSegura())
    naVezDe(prova, PIRATA)
    vidaNaFicha(prova, 1)
    expect(prova.loja.getState().porSelo(CENA, token(prova), { nome: 'Queimando', turnos: 3 })).toBe(true)
    naVezDe(prova, HEROI)
    // O dano do começo da vez espera o Aplicar do mestre, como sempre.
    const queima = (cena(prova).turnos.selos ?? []).find((selo) => selo.nome === 'Queimando')?.id ?? ''
    expect(prova.loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId: token(prova), cartaoId: queima, aplicar: true })).toBe(true)
    expect([recurso(prova, 'hp'), fase(prova), caido(prova)]).toEqual([0, 'pergunta', false])
    expect([ativar(prova), fase(prova), recurso(prova, 'hp')]).toEqual([true, 'dePe', 1])
  })
})

describe('de pé: a cobrança de cada turno', () => {
  it('paga SP e joga o dado a cada vez, a dificuldade sobe, e no dado que falha cai de verdade com a forma desligada', () => {
    const prova = contraUm(queSegura(HEROI, 100, comForma))
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    // d20 = 10 contra 8, depois contra 10; no 3º turno a CD é 12.
    naVezDe(prova, HEROI)
    expect([fase(prova), recurso(prova, 'sp'), ultima(prova).includes('segue de pé')]).toEqual(['dePe', 70, true])
    naVezDe(prova, HEROI, true)
    expect([fase(prova), recurso(prova, 'sp')]).toEqual(['dePe', 60])
    naVezDe(prova, PIRATA, true)
    prova.loja.getState().passarVez(CENA, MESTRE, naVezDe(prova, PIRATA))
    expect([fase(prova), caido(prova), recurso(prova, 'hp'), selosDe(prova), pessoa(prova).cartoesAtivos]).toEqual(['caiu', true, 0, [], []])
  })

  it('sem SP para o turno cai na hora; o golpe que chega antes não derruba quem está de pé', () => {
    const prova = contraUm(queSegura(HEROI, 25))
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    // Mais um golpe com 1 de vida: segue de pé com 0.
    naVezDe(prova, PIRATA)
    vidaNaFicha(prova, 0)
    expect([fase(prova), caido(prova), recurso(prova, 'hp')]).toEqual(['dePe', false, 0])
    naVezDe(prova, HEROI, true)
    expect([fase(prova), recurso(prova, 'sp')]).toEqual(['caiu', 5])
    // Caiu com a vez na mão: não ataca mais, nem pelo mestre.
    expect(prova.loja.getState().motivoDoAgir(CENA, MESTRE, naVezDe(prova, HEROI), atacar([token(prova, PIRATA)]))).toBe(MOTIVO_DE_QUEM_CAIU)
  })

  it('curada enquanto está de pé: para de pagar e segue viva quando os turnos acabam', () => {
    const prova = contraUm(queSegura())
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    vidaNaFicha(prova, 50)
    for (let vezes = 0; vezes < 5; vezes += 1) naVezDe(prova, HEROI, true)
    expect([fase(prova), recurso(prova, 'sp'), recurso(prova, 'hp'), [...new Set(selosDe(prova))]]).toEqual(['inteiro', 80, 50, [NOME_DO_CANSACO]])
  })

  // D33 (29/12/2026): oito atributos não cabem num selo; a tela mostra um efeito só, e mexer nele mexe nas duas partes.
  it('o Cansaço do Overload nasce em duas partes e aparece uma vez: editar e tirar valem para o efeito inteiro, com um Desfazer', () => {
    const prova = contraUm(queSegura())
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    vidaNaFicha(prova, 50)
    for (let vezes = 0; vezes < 5; vezes += 1) naVezDe(prova, HEROI, true)
    const partes = () => (cena(prova).turnos.selos ?? []).filter((selo) => selo.tokenId === token(prova))
    const marcas = () => selosNasFichasDoMestre(cena(prova).turnos)?.get(token(prova))
    const desfazer = () => prova.loja.getState().desfazer(CENA, cena(prova).registro.at(-1)?.id ?? '', MESTRE)
    const nascido = partes()
    const mods = nascido.flatMap((parte) => parte.mods ?? [])
    expect([nascido.length, mods.length, marcas()]).toEqual([2, 8, [{ nome: NOME_DO_CANSACO, turnos: null, natureza: 'debuff' }]])

    const [aberta] = nascido
    const mudados = mods.map((mod, i) => (i === 5 ? { ...mod, delta: -1 } : mod))
    expect(prova.loja.getState().editarSelo(CENA, aberta.id, { nome: NOME_DO_CANSACO, turnos: 3, mods: mudados })).toBe(true)
    expect([partes().map((parte) => [parte.id, parte.turnos]), partes().flatMap((parte) => parte.mods ?? []), marcas()?.length]).toEqual([nascido.map((parte) => [parte.id, 3]), mudados, 1])
    expect([desfazer(), partes()]).toEqual([true, nascido])

    const linhas = cena(prova).registro.length
    expect(prova.loja.getState().tirarSelo(CENA, aberta.id)).toBe(true)
    expect([partes(), cena(prova).registro.length]).toEqual([[], linhas + 1])
    expect([desfazer(), partes()]).toEqual([true, nascido])
  })

  it('os turnos acabam: cai; com o "aguentou, fica com N" ligado, continua viva com N', () => {
    const semPreco = { cadaTurno: { jeito: 'todas' } } as const
    const queCai = contraUm(queSegura(HEROI, 100, comPeca(semPreco)))
    const queVive = contraUm(queSegura(HEROI, 100, comPeca({ ...semPreco, aoAcabar: 30 })))
    for (const prova of [queCai, queVive]) {
      bater(prova, PIRATA, [HEROI])
      ativar(prova)
      for (let vezes = 0; vezes < 9; vezes += 1) passar(prova)
    }
    expect([fase(queCai), recurso(queCai, 'hp'), fase(queVive), recurso(queVive, 'hp'), caido(queVive)]).toEqual(['caiu', 0, 'inteiro', 30, false])
  })

  it('"derrubar alguém" é julgado no fim da vez: quem derruba segue, quem não derruba cai', () => {
    const cobra = comPeca({ cadaTurno: { jeito: 'todas', derrubar: true } })
    const lutaCom = (hp: number): Prova => batalha([{ ficha: queSegura(HEROI, 100, cobra), lado: 'a' }, { ficha: pirata(), lado: 'b' }, { ficha: pirata('Capanga', hp), lado: 'b' }])
    const derruba = lutaCom(10)
    const nao = lutaCom(2000)
    for (const prova of [derruba, nao]) {
      bater(prova, PIRATA, [HEROI])
      ativar(prova)
      naVezDe(prova, HEROI)
      bater(prova, HEROI, ['Capanga'], 50)
      naVezDe(prova, PIRATA, true)
    }
    expect([fase(derruba), fase(nao)]).toEqual(['dePe', 'caiu'])
  })

  it('perder atributo põe o selo que soma a cada turno', () => {
    const prova = contraUm(queSegura(HEROI, 100, comPeca({ entrada: { jeito: 'todas', perde: { atributo: 'forca', n: 5 } }, cadaTurno: { jeito: 'todas', perde: { atributo: 'forca', n: 5 } } })))
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    naVezDe(prova, HEROI)
    const esgotado = (cena(prova).turnos.selos ?? []).find((selo) => selo.nome === 'Esgotado')
    expect(esgotado?.mods).toEqual([{ alvo: 'forca', delta: -10 }])
  })
})

describe('a segunda queda, o prêmio e o fim da batalha', () => {
  it('o Overload gasto não abre de novo: levantada pela cura, na segunda queda cai direto', () => {
    const prova = contraUm(queSegura())
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    prova.dado.valor = 1
    naVezDe(prova, HEROI)
    expect(fase(prova)).toBe('caiu')
    vidaNaFicha(prova, 100)
    naVezDe(prova, PIRATA, true)
    bater(prova, PIRATA, [HEROI])
    expect([fase(prova), caido(prova)]).toEqual(['caiu', true])
  })

  it('quem bateu só leva o derrubado quando ela cai de verdade; encerrar com alguém de pé limpa a pergunta e o selo', () => {
    const comConta = heroina((dono) => doModelo('depoisDeDerrubar', 'Fúria', dono), 'Rival')
    const prova = batalha([{ ficha: queSegura(), lado: 'a' }, { ficha: comConta, lado: 'b' }])
    const contaDoRival = (): number => derrubadosNaBatalha(cena(prova).turnos.combate?.[pessoa(prova, 'Rival').id])
    bater(prova, 'Rival', [HEROI])
    ativar(prova)
    expect(contaDoRival()).toBe(0)
    prova.dado.valor = 1
    naVezDe(prova, HEROI)
    expect([fase(prova), contaDoRival()]).toEqual(['caiu', 1])

    const aberta = contraUm(queSegura())
    bater(aberta, PIRATA, [HEROI])
    ativar(aberta)
    aberta.loja.getState().desligar(CENA)
    expect([aberta.loja.getState().cenas[CENA], recurso(aberta, 'hp')]).toEqual([undefined, 1])
  })
})

describe('só abre depois de derrubar N inimigos', () => {
  it('fechada com a conta à vista ("1 de 2"), abre no segundo; o mesmo derrubado de novo não conta', () => {
    const pede2 = (dono: Personagem): CartaoDaFicha => {
      const cartao = doModelo('depoisDeDerrubar', 'Fúria', dono)
      return { ...cartao, requisitos: { v: 1, usar: { todos: [{ id: 'r1', tipo: 'derrubou', n: 2 }] } } }
    }
    const prova = batalha([{ ficha: heroina(pede2), lado: 'a' }, { ficha: pirata('Capanga A', 10), lado: 'b' }, { ficha: pirata('Capanga B', 10), lado: 'b' }, { ficha: pirata(), lado: 'b' }])
    const golpe = (): string | null => {
      const cartaoId = pessoa(prova).abas.habilidades?.[0]?.id ?? ''
      return prova.loja.getState().motivoDoAgir(CENA, { tipo: 'jogador', playerId: 'p1', nome: 'Jogadora' }, naVezDe(prova, HEROI), { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: token(prova, PIRATA), dano: 50 }], surpresa: false, perfurante: false, custo: null, acao: null })
    }
    bater(prova, HEROI, ['Capanga A'], 50)
    naVezDe(prova, PIRATA, true)
    const comUm = golpe()
    vidaNaFicha(prova, 10, 'Capanga A')
    bater(prova, HEROI, ['Capanga A'], 50)
    naVezDe(prova, PIRATA, true)
    const oMesmo = golpe()
    bater(prova, HEROI, ['Capanga B'], 50)
    naVezDe(prova, PIRATA, true)
    expect([comUm?.includes('1 de 2'), oMesmo?.includes('1 de 2'), golpe()]).toEqual([true, true, null])
  })
})

describe('o que já existia', () => {
  it('batalha sem a peça nem a conta não ganha campo novo', () => {
    const prova = contraUm(semTecnica())
    bater(prova, PIRATA, [HEROI])
    const { turnos } = cena(prova)
    expect([turnos.quedas, turnos.combate?.[pessoa(prova).id]?.derrubou, turnos.combate?.[pessoa(prova, PIRATA).id]?.derrubou, caido(prova)]).toEqual([undefined, undefined, undefined, true])
  })
})
