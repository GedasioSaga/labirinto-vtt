/**
 * A BANCADA DA QUEDA (a peça "De pé"): os modelos montados como o editor monta e usados na store do app sobre a mesa em
 * memória do treino. Nada é posto à mão no estado: a vida cai por golpe, por selo, por custo e pelo ajuste na ficha.
 */
import { expect } from 'vitest'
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
import type { Requisito } from '../lib/batalha/requisitos/modelo'
import { combatentesIniciais, tokensCaidos, type AutorDaAcao } from '../lib/batalha/turnos'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type EscolhaDaVaga, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

export const CENA = 'cena_da_batalha'
export const MESTRE: AutorDaAcao = { tipo: 'mestre' }
export const HEROI = 'Heroína'
export const PIRATA = 'Pirata 1'
export const ATRIBUTOS = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
export const FRACO = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

export const pirata = (nome = PIRATA, hp = 2000): Personagem => ficha(nome, FRACO, { hp, sp: 50, escudo: 0 }, {})
export const semTecnica = (nome = HEROI, sp = 100): Personagem => ficha(nome, ATRIBUTOS, { hp: 300, sp, escudo: 0 }, {})

/** O cartão como o editor o grava ao escolher o modelo: as peças e o "Só abre quando". `mudar` = o que a pessoa mexe depois. */
export function doModelo(id: IdDoModeloDaQueda, nome: string, dono: Personagem, mudar: (mecanica: MecanicaV1) => MecanicaV1 = (mecanica) => mecanica): CartaoDaFicha {
  const modelo = MODELOS_DA_QUEDA.find((candidato) => candidato.id === id)
  const montado = cartaoComAMecanica(novoCartao(nome), mudar(mecanicaDoModeloDaQueda(id, SISTEMA_DO_TESTE)), 'mestre', { personagem: dono, sistema: SISTEMA_DO_TESTE })
  if (montado === null || modelo === undefined) throw new Error(`o editor recusou o modelo ${id}`)
  return comOsRequisitosDoModelo(montado, modelo.requisitos)
}

export const comPeca = (mudar: Partial<Omit<PecaDePe, 'tipo'>>) => (mecanica: MecanicaV1): MecanicaV1 => ({ ...mecanica, pecas: (mecanica.pecas ?? []).map((peca) => (peca.tipo === 'dePe' ? { ...peca, ...mudar } : peca)) })
export const comForma = (mecanica: MecanicaV1): MecanicaV1 => ({ ...mecanica, pecas: [...(mecanica.pecas ?? []), { ...PECA_DE_PARTIDA.transformacao, dura: 5, fadiga: false, mods: [{ atributo: 'forca', valor: 20 }] }] })

export function heroina(cartao: (dono: Personagem) => CartaoDaFicha, nome = HEROI, sp = 100): Personagem {
  const dono = semTecnica(nome, sp)
  const novo = cartao(dono)
  // A técnica com Transformação mora na aba das formas, como a ficha a guarda ao gravar.
  return { ...dono, abas: { ...dono.abas, [abaDoCartaoNovo(novo, ABA_DAS_TECNICAS)]: [novo] } }
}

/** O cartão pede mais isto para abrir, além do que o modelo já pede. */
export const comRequisito = (cartao: CartaoDaFicha, requisito: Requisito): CartaoDaFicha => ({ ...cartao, requisitos: { v: 1, usar: { todos: [{ id: 'na_queda', tipo: 'caiu' }, requisito] } } })

/** A ficha com mais cartões na aba das técnicas. */
export const comMais = (dono: Personagem, cartoes: readonly CartaoDaFicha[]): Personagem => ({ ...dono, abas: { ...dono.abas, [ABA_DAS_TECNICAS]: [...(dono.abas[ABA_DAS_TECNICAS] ?? []), ...cartoes] } })

/** Quantos inimigos a ficha já derrubou, na conta que o prêmio soma. */
export const derrubados = (prova: Prova, nome: string): number => derrubadosNaBatalha(cena(prova).turnos.combate?.[pessoa(prova, nome).id])

export const queSegura = (nome = HEROI, sp = 100, mudar?: (mecanica: MecanicaV1) => MecanicaV1): Personagem => heroina((dono) => doModelo('segurarAQueda', 'Última Força', dono, mudar), nome, sp)

export interface Prova {
  loja: LojaDaBatalha
  mesa: MesaEmMemoria
  /** O próximo valor do d20. */
  dado: { valor: number }
}

/** `mapa`: a mesa sabe onde cada um está (as distâncias valem). `invocados`: aceita a ficha temporária. */
export function batalha(escolhas: readonly EscolhaDaVaga[], { mapa = false, invocados = false }: { mapa?: boolean; invocados?: boolean } = {}): Prova {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe(escolhas), undefined, invocados, undefined, mapa ? {} : undefined)
  const dado = { valor: 10 }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => dado.valor, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa, dado }
}

export const contraUm = (dono: Personagem): Prova => batalha([{ ficha: dono, lado: 'a' }, { ficha: pirata(), lado: 'b' }])

export function cena({ loja }: Prova): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

export function naVezDe(prova: Prova, nome: string, passarAntes = false): VezEsperada {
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
export function passar(prova: Prova): void {
  const { turnos } = cena(prova)
  expect(turnos.vez !== null && prova.loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
}

export function token(prova: Prova, nome = HEROI): string {
  const achada = cena(prova).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

export function pessoa({ mesa }: Prova, nome = HEROI): Personagem {
  const achada = mesa.personagens().find((candidato) => candidato.nome === nome)
  if (achada === undefined) throw new Error(`sem ${nome}`)
  return achada
}

export const recurso = (prova: Prova, qual: string, nome = HEROI): number => numeroDaFicha(pessoa(prova, nome).recursos, qual)
export const fase = (prova: Prova, nome = HEROI): string | undefined => cena(prova).turnos.quedas?.[pessoa(prova, nome).id]?.fase
export const caido = (prova: Prova, nome = HEROI): boolean => tokensCaidos(cena(prova).turnos, prova.mesa.personagens(), SISTEMA_DO_TESTE).has(token(prova, nome))
export const selosDe = (prova: Prova, nome = HEROI): string[] => (cena(prova).turnos.selos ?? []).filter((selo) => selo.tokenId === token(prova, nome)).map((selo) => selo.nome)
export const ultima = (prova: Prova): string => cena(prova).registro.at(-1)?.texto ?? ''

export const atacar = (alvos: readonly string[], dano = 999): PedidoDeAcao => ({ tipo: 'atacar', armaId: null, alvos: alvos.map((tokenId) => ({ tokenId, dano })), surpresa: false, perfurante: false })

/** `quem` bate nos alvos e ninguém reage. */
export function bater(prova: Prova, quem: string, alvos: readonly string[], dano?: number): void {
  const vez = naVezDe(prova, quem)
  expect(prova.loja.getState().agir(CENA, MESTRE, vez, atacar(alvos.map((nome) => token(prova, nome)), dano))).toBe(true)
  for (const nome of alvos) {
    const golpe = cena(prova).turnos.golpes?.[0]
    if (golpe !== undefined) expect(prova.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: token(prova, nome) })).toBe(true)
  }
}

export function ativar(prova: Prova, nome = HEROI): boolean {
  const cartaoId = cena(prova).turnos.quedas?.[pessoa(prova, nome).id]?.tecnicas?.[0] ?? ''
  return prova.loja.getState().responderQueda(CENA, MESTRE, { tokenId: token(prova, nome), cartaoId })
}

export const cair = (prova: Prova, nome = HEROI): boolean => prova.loja.getState().responderQueda(CENA, MESTRE, { tokenId: token(prova, nome), cartaoId: null })

/** O mestre muda a vida na ficha (a cura de fora da batalha, o ajuste à mão). */
export function vidaNaFicha(prova: Prova, hp: number, nome = HEROI): void {
  prova.mesa.ajustarPersonagem(pessoa(prova, nome).id, (atual) => ({ ...atual, recursos: { ...atual.recursos, hp } }))
}
