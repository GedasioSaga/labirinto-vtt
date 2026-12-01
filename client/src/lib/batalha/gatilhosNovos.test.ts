// @vitest-environment node
/**
 * L5 DO LABORATÓRIO (GAT, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, testes 1 e 2): os gatilhos novos da peça
 * Dispara sozinha, pela store do app (`criarBatalhaStore`) sobre a mesa em memória do treino, com as personas. O "ao
 * derrubar" (a Sede de Sangue do Brakka: cura 30 e age fora da vez, com Desfazer), o "ao esquivar" (o Instinto do Kael) e
 * o "de quem: minhas criaturas" (a Fúria da Mira: a Presa cai, e a Mira ganha +20 de Força). No máximo 2 testes por caso.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { MesaDaBatalha, PosicaoNaGrade } from './mesa'
import type { VezEsperada } from './ponte'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import { ficha } from './fichasDaFatiaB.testkit'
import type { ModoDoCompanion } from '../caracteristicas/tipos'
import { numeroDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, brakka, comAs, kael, mira, passivaComGatilho, presa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_dos_gatilhos'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const CURA_DA_SEDE = 30
const FORCA_DA_FURIA = 20
const ID_DA_PRESA_NO_TREINO = 'treino_a2'
const MODO_NA_LUTA: ModoDoCompanion = 'luta'

/** `colunas` = a coluna de cada ficha (pelo nome) numa fileira do mapa, como a Arena; ausente = a mesa sem mapa do treino. */
function batalha(lutadores: readonly { ficha: Personagem; lado: 'a' | 'b' }[], d20 = 10, colunas?: Readonly<Record<string, number>>): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe(lutadores))
  const nomeDoToken = new Map(mesa.tokens().map((token) => [token.id, token.name]))
  const posicaoDoToken = (_cena: string, tokenId: string): PosicaoNaGrade | null => {
    const col = colunas?.[nomeDoToken.get(tokenId) ?? '']
    return col === undefined ? null : { casa: { col, row: 0 }, direcao: null }
  }
  const comMapa: MesaDaBatalha = colunas === undefined ? mesa : { ...mesa, posicaoDoToken }
  const loja = criarBatalhaStore(comMapa, { rolarD20: () => d20, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 6; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function cartaoDe(mesa: MesaEmMemoria, dono: string, nome: string): string {
  const achado = mesa.personagens().find((personagem) => personagem.nome === dono)
  const cartao = achado === undefined ? undefined : Object.values(achado.abas).flat().find((candidato) => candidato.nome === nome)
  if (cartao === undefined) throw new Error(`sem a técnica ${nome} de ${dono}`)
  return cartao.id
}

const hp = (mesa: MesaEmMemoria, nome: string): number => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'hp')
const linhaCom = (loja: LojaDaBatalha, texto: string) => cena(loja).registro.find((linha) => linha.texto.includes(texto) && linha.desfeita === undefined)

/** `quem` bate `dano` em `alvo` com a técnica `golpe` (o número que a tela manda) e o alvo não reage. */
function golpeSemReacao(loja: LojaDaBatalha, mesa: MesaEmMemoria, quem: string, golpe: string, alvo: string, dano: number): void {
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: cartaoDe(mesa, quem, golpe), armaId: null, alvos: [{ tokenId: token(loja, alvo), dano }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, quem), pedido)).toBe(true)
  const esperando = cena(loja).turnos.golpes?.find((candidato) => candidato.alvos.some((pego) => pego.tokenId === token(loja, alvo)))
  if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: token(loja, alvo) })).toBe(true)
}

describe('os gatilhos novos (L5, GAT)', () => {
  it('(1) a Sede de Sangue do Brakka: ao derrubar, cura 30 e ganha a ação fora da vez; o Desfazer da linha tira as duas', () => {
    const sede = passivaComGatilho('Sede de Sangue', brakka.ficha, { quando: 'aoDerrubar', efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: CURA_DA_SEDE, turnos: 1 }, { tipo: 'foraDaVez', acao: 'qualquer', deGraca: false }] })
    const ferido: Personagem = { ...comAs(brakka.ficha, [sede]), recursos: { ...brakka.ficha.recursos, hp: 500 } }
    const recruta = ficha('Recruta', { forca: 10, agilidade: 1, percepcao: 10, resistencia: 1, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }, { hp: 40, sp: 10, escudo: 0 }, {})
    const { loja, mesa } = batalha([{ ficha: ferido, lado: 'a' }, { ficha: recruta, lado: 'b' }, { ficha: bastiao.ficha, lado: 'b' }])
    golpeSemReacao(loja, mesa, 'Brakka', 'Golpe Sangrento', 'Recruta', 70)
    expect(hp(mesa, 'Recruta')).toBe(0)
    const linha = linhaCom(loja, 'Sede de Sangue (Ao derrubar)')
    expect(linha?.texto).toContain(`+${CURA_DA_SEDE} HP · age fora da vez: Atacar, Habilidade ou Mover`)
    expect(hp(mesa, 'Brakka')).toBe(500 + CURA_DA_SEDE)
    expect((cena(loja).turnos.contras ?? []).map((contra) => ({ tokenId: contra.tokenId, origem: contra.origem }))).toEqual([{ tokenId: token(loja, 'Brakka'), origem: 'Sede de Sangue' }])
    if (linha === undefined) throw new Error('sem a linha da Sede de Sangue')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect(hp(mesa, 'Brakka')).toBe(500)
    expect(cena(loja).turnos.contras ?? []).toEqual([])
  })

  it('(1) o Instinto do Kael: ao esquivar do golpe do Bastião, fica Fortalecido (o próximo golpe dele)', () => {
    const instinto = passivaComGatilho('Instinto', kael.ficha, { quando: 'aoEsquivar', efeitos: [{ tipo: 'condSi', condicao: { nome: 'Fortalecido', turnos: 1 } }] })
    const { loja, mesa } = batalha([{ ficha: comAs(kael.ficha, [instinto]), lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }], 20)
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: cartaoDe(mesa, 'Bastião', 'Golpe de Escudo'), armaId: null, alvos: [{ tokenId: token(loja, 'Kael'), dano: 40 }], surpresa: false, perfurante: false, custo: null, acao: null }
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Bastião'), pedido)).toBe(true)
    const golpe = cena(loja).turnos.golpes?.[0]
    if (golpe === undefined) throw new Error('o golpe não esperou a reação do Kael')
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: golpe.id, tokenId: token(loja, 'Kael'), modificador: 0 })).toBe(true)
    if ((cena(loja).turnos.golpes ?? []).some((esperando) => esperando.id === golpe.id)) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'escolher', golpeId: golpe.id, tokenId: token(loja, 'Kael'), saida: 'esquiva' })).toBe(true)
    expect(linhaCom(loja, 'Instinto (Ao esquivar)')).toBeDefined()
    expect((cena(loja).turnos.selos ?? []).filter((selo) => selo.tokenId === token(loja, 'Kael')).map((selo) => selo.nome)).toContain('Fortalecido')
  })

  it('(2) a Fúria da Mira, de quem: minhas criaturas: a Presa cai, e a Mira ganha +20 de Força', () => {
    const furia = passivaComGatilho('Fúria', mira.ficha, { quando: 'aoCair', deQuem: { tipo: 'criaturas' }, efeitos: [{ tipo: 'atributo', atributo: 'forca', valor: FORCA_DA_FURIA, turnos: 3 }] })
    const presaFerida: Personagem = { ...presa.ficha, recursos: { ...presa.ficha.recursos, hp: 30 } }
    // A luta do treino dá ids novos às fichas (`lutadoresDe`: a Presa, 2ª do lado a, vira `treino_a2`): o companion da Mira aponta para ele.
    const caracteristicas = (mira.ficha.caracteristicas ?? []).map((caracteristica) => (caracteristica.tipo === 'companion' ? { ...caracteristica, ligados: [{ personagemId: ID_DA_PRESA_NO_TREINO, modo: MODO_NA_LUTA }] } : caracteristica))
    const { loja, mesa } = batalha([{ ficha: { ...comAs(mira.ficha, [furia]), caracteristicas }, lado: 'a' }, { ficha: presaFerida, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    golpeSemReacao(loja, mesa, 'Bastião', 'Golpe de Escudo', 'Presa', 40)
    expect(hp(mesa, 'Presa')).toBe(0)
    expect(linhaCom(loja, 'Fúria (Ao cair (das minhas criaturas))')).toBeDefined()
    const daMira = (cena(loja).turnos.selos ?? []).filter((selo) => selo.tokenId === token(loja, 'Mira'))
    expect(daMira.flatMap((selo) => selo.mods ?? []).map((mod) => mod.delta)).toContain(FORCA_DA_FURIA)
  })

  it('(2) a Fúria da Mira, de quem: um aliado a até 2 casas: sem mapa (a luta do treino) o Kael apanha, e a Mira ganha +20 de Força', () => {
    const furia = passivaComGatilho('Fúria', mira.ficha, { quando: 'aoReceber', deQuem: { tipo: 'aliado', casas: 2 }, efeitos: [{ tipo: 'atributo', atributo: 'forca', valor: FORCA_DA_FURIA, turnos: 3 }] })
    const { loja, mesa } = batalha([{ ficha: comAs(mira.ficha, [furia]), lado: 'a' }, { ficha: kael.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    golpeSemReacao(loja, mesa, 'Bastião', 'Golpe de Escudo', 'Kael', 40)
    expect(linhaCom(loja, 'Fúria (Ao receber dano (de um aliado a até 2 casas))')).toBeDefined()
    const daMira = (cena(loja).turnos.selos ?? []).filter((selo) => selo.tokenId === token(loja, 'Mira'))
    expect(daMira.flatMap((selo) => selo.mods ?? []).map((mod) => mod.delta)).toContain(FORCA_DA_FURIA)
  })

  it('L5d: o "aliado a até 2 casas" COM mapa (a Arena): o Kael a 2 colunas da Mira dispara a Fúria; a 6 colunas, não', () => {
    const furia = passivaComGatilho('Fúria', mira.ficha, { quando: 'aoReceber', deQuem: { tipo: 'aliado', casas: 2 }, efeitos: [{ tipo: 'atributo', atributo: 'forca', valor: FORCA_DA_FURIA, turnos: 3 }] })
    const lutadores: { ficha: Personagem; lado: 'a' | 'b' }[] = [{ ficha: comAs(mira.ficha, [furia]), lado: 'a' }, { ficha: kael.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]
    // Numa fileira só; o Bastião colado no Kael (o Golpe de Escudo é corpo a corpo).
    const perto = batalha(lutadores, 10, { Mira: 0, Kael: 2, Bastião: 3 })
    golpeSemReacao(perto.loja, perto.mesa, 'Bastião', 'Golpe de Escudo', 'Kael', 40)
    expect(linhaCom(perto.loja, 'Fúria (Ao receber dano')).toBeDefined()
    const longe = batalha(lutadores, 10, { Mira: 0, Kael: 6, Bastião: 7 })
    golpeSemReacao(longe.loja, longe.mesa, 'Bastião', 'Golpe de Escudo', 'Kael', 40)
    expect(linhaCom(longe.loja, 'Fúria (Ao receber dano')).toBeUndefined()
  })
})
