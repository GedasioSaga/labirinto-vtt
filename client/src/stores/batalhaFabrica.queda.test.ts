// @vitest-environment node
/**
 * O OVERLOAD QUE SÓ ABRE NA QUEDA OU POR DERRUBADOS (pedido de 28/12/2026): os dois modelos montados como o editor monta
 * e usados na store do app sobre a mesa em memória do treino. Nada é posto à mão no estado: a vida cai por golpe, por
 * selo de dano, por custo pago com vida e pelo ajuste do mestre na ficha.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { comOsRequisitosDoModelo } from '../components/batalha/editor/requisitosDoCartao'
import { abaDoCartaoNovo } from '../components/habilidades/listaDaFicha'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { derrubadosNaBatalha } from '../lib/batalha/derrubados'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { ABA_DAS_TECNICAS } from '../lib/batalha/leituraDaFicha'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA, type IdDoModeloDaQueda } from '../lib/batalha/mecanica/modelosDaQueda'
import { PECA_DE_PARTIDA, type PecaDePe } from '../lib/batalha/mecanica/pecas'
import type { VezEsperada } from '../lib/batalha/ponte'
import { MOTIVO_DE_QUEM_CAIU, NOME_DO_DE_PE } from '../lib/batalha/queda'
import { combatentesIniciais, tokensCaidos, type AutorDaAcao } from '../lib/batalha/turnos'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type EscolhaDaVaga, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const HEROI = 'Heroína'
const PIRATA = 'Pirata 1'
const ATRIBUTOS = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
const FRACO = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

const pirata = (nome = PIRATA, hp = 2000): Personagem => ficha(nome, FRACO, { hp, sp: 50, escudo: 0 }, {})
const semTecnica = (nome = HEROI, sp = 100): Personagem => ficha(nome, ATRIBUTOS, { hp: 300, sp, escudo: 0 }, {})

/** O cartão como o editor o grava ao escolher o modelo: as peças e o "Só abre quando". `mudar` = o que a pessoa mexe depois. */
function doModelo(id: IdDoModeloDaQueda, nome: string, dono: Personagem, mudar: (mecanica: MecanicaV1) => MecanicaV1 = (mecanica) => mecanica): CartaoDaFicha {
  const modelo = MODELOS_DA_QUEDA.find((candidato) => candidato.id === id)
  const montado = cartaoComAMecanica(novoCartao(nome), mudar(mecanicaDoModeloDaQueda(id, SISTEMA_DO_TESTE)), 'mestre', { personagem: dono, sistema: SISTEMA_DO_TESTE })
  if (montado === null || modelo === undefined) throw new Error(`o editor recusou o modelo ${id}`)
  return comOsRequisitosDoModelo(montado, modelo.requisitos)
}

const comPeca = (mudar: Partial<Omit<PecaDePe, 'tipo'>>) => (mecanica: MecanicaV1): MecanicaV1 => ({ ...mecanica, pecas: (mecanica.pecas ?? []).map((peca) => (peca.tipo === 'dePe' ? { ...peca, ...mudar } : peca)) })
const comForma = (mecanica: MecanicaV1): MecanicaV1 => ({ ...mecanica, pecas: [...(mecanica.pecas ?? []), { ...PECA_DE_PARTIDA.transformacao, dura: 5, fadiga: false, mods: [{ atributo: 'forca', valor: 20 }] }] })

function heroina(cartao: (dono: Personagem) => CartaoDaFicha, nome = HEROI, sp = 100): Personagem {
  const dono = semTecnica(nome, sp)
  const novo = cartao(dono)
  // A técnica com Transformação mora na aba das formas, como a ficha a guarda ao gravar.
  return { ...dono, abas: { ...dono.abas, [abaDoCartaoNovo(novo, ABA_DAS_TECNICAS)]: [novo] } }
}

const queSegura = (nome = HEROI, sp = 100, mudar?: (mecanica: MecanicaV1) => MecanicaV1): Personagem => heroina((dono) => doModelo('segurarAQueda', 'Última Força', dono, mudar), nome, sp)

interface Prova {
  loja: LojaDaBatalha
  mesa: MesaEmMemoria
  /** O próximo valor do d20. */
  dado: { valor: number }
}

function batalha(escolhas: readonly EscolhaDaVaga[]): Prova {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe(escolhas))
  const dado = { valor: 10 }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => dado.valor, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa, dado }
}

const contraUm = (dono: Personagem): Prova => batalha([{ ficha: dono, lado: 'a' }, { ficha: pirata(), lado: 'b' }])

function cena({ loja }: Prova): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(prova: Prova, nome: string, passarAntes = false): VezEsperada {
  for (let i = 0; i < 8; i += 1) {
    const { turnos } = cena(prova)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (!(passarAntes && i === 0) && turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(prova.loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** Passa a vez de quem estiver nela (quem caiu não tem vez). */
function passar(prova: Prova): void {
  const { turnos } = cena(prova)
  expect(turnos.vez !== null && prova.loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
}

function token(prova: Prova, nome = HEROI): string {
  const achada = cena(prova).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function pessoa({ mesa }: Prova, nome = HEROI): Personagem {
  const achada = mesa.personagens().find((candidato) => candidato.nome === nome)
  if (achada === undefined) throw new Error(`sem ${nome}`)
  return achada
}

const recurso = (prova: Prova, qual: string, nome = HEROI): number => numeroDaFicha(pessoa(prova, nome).recursos, qual)
const fase = (prova: Prova, nome = HEROI): string | undefined => cena(prova).turnos.quedas?.[pessoa(prova, nome).id]?.fase
const caido = (prova: Prova, nome = HEROI): boolean => tokensCaidos(cena(prova).turnos, prova.mesa.personagens(), SISTEMA_DO_TESTE).has(token(prova, nome))
const selosDe = (prova: Prova, nome = HEROI): string[] => (cena(prova).turnos.selos ?? []).filter((selo) => selo.tokenId === token(prova, nome)).map((selo) => selo.nome)
const ultima = (prova: Prova): string => cena(prova).registro.at(-1)?.texto ?? ''

const atacar = (alvos: readonly string[], dano = 999): PedidoDeAcao => ({ tipo: 'atacar', armaId: null, alvos: alvos.map((tokenId) => ({ tokenId, dano })), surpresa: false, perfurante: false })

/** `quem` bate nos alvos e ninguém reage. */
function bater(prova: Prova, quem: string, alvos: readonly string[], dano?: number): void {
  const vez = naVezDe(prova, quem)
  expect(prova.loja.getState().agir(CENA, MESTRE, vez, atacar(alvos.map((nome) => token(prova, nome)), dano))).toBe(true)
  for (const nome of alvos) {
    const golpe = cena(prova).turnos.golpes?.[0]
    if (golpe !== undefined) expect(prova.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: token(prova, nome) })).toBe(true)
  }
}

function ativar(prova: Prova, nome = HEROI): boolean {
  const cartaoId = cena(prova).turnos.quedas?.[pessoa(prova, nome).id]?.tecnicas?.[0] ?? ''
  return prova.loja.getState().responderQueda(CENA, MESTRE, { tokenId: token(prova, nome), cartaoId })
}

const cair = (prova: Prova, nome = HEROI): boolean => prova.loja.getState().responderQueda(CENA, MESTRE, { tokenId: token(prova, nome), cartaoId: null })

/** O mestre muda a vida na ficha (a cura de fora da batalha, o ajuste à mão). */
function vidaNaFicha(prova: Prova, hp: number, nome = HEROI): void {
  prova.mesa.ajustarPersonagem(pessoa(prova, nome).id, (atual) => ({ ...atual, recursos: { ...atual.recursos, hp } }))
}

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
    expect([fase(prova), recurso(prova, 'sp'), recurso(prova, 'hp'), selosDe(prova)]).toEqual(['inteiro', 80, 50, []])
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
