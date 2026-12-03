// @vitest-environment node
/**
 * L6h DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6g"): o erguido que entrou no bando
 * de quem o ergueu não tem carta própria na ordem. (b) O prazo em vezes do selo dele ("Erguido por 2 vezes") desce na vez
 * da carta do bando, e no fim o erguido volta às cartas dele. (d) O mestre tirar dele o espelho de uma condição da ficha
 * de personagem tira a condição da ficha também (o `personagemId` sai dos invocados, não só das cartas). Pela store do app
 * sobre a mesa em memória do treino, com as criadas da pasta (`condicoesCriadas`) e as fichas do mapa, como a mesa da aventura.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao, SeloDaBatalha } from '../lib/batalha/combate'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { condicoesDe, comCondicoesNaFicha } from '../lib/condicoes/naFicha'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { brakka, comAs, ERGUIDO, morvath, rosa, SISTEMA_DO_LABORATORIO, tecnica, yume } from '../lib/laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria, Token } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_l6h'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const VENENO = lerCondicaoPropria({ id: 'cond_bruxa', nome: 'Veneno da Bruxa', cor: '#7ac74f', simbolo: 'gota', regra: 'vida', n: 5 })
if (VENENO === null) throw new Error('a criada do teste não leu')
const CRIADAS: readonly CondicaoPropria[] = [VENENO]
/** O Brakka caído, com o Veneno da Bruxa na ficha de personagem (a condição que o espelho mostra na batalha) por `turnos`. */
const brakkaCaido = (turnos: number | null): Personagem => comCondicoesNaFicha({ ...brakka.ficha, recursos: { ...brakka.ficha.recursos, hp: 0 } }, [{ id: 'posta_veneno', condId: VENENO.id, turnos }])

/** O Erguer do Morvath com o bando ligado (3 casas) e o selo Erguido por `vezes` vezes (não "até tirar"). */
function erguerPor(vezes: number): CartaoDaFicha {
  return tecnica('Erguer', morvath.ficha, (reviver) => ({
    ...reviver,
    custos: [],
    alvo: { ...reviver.alvo, quem: 'inimigos', alcance: 12 },
    efeitos: [...reviver.efeitos.map((efeito) => (efeito.tipo === 'reviver' ? { ...efeito, bando: { casas: 3 } } : efeito)), { tipo: 'selo', nome: ERGUIDO.nome, duracao: vezes, propria: { ...ERGUIDO, prazo: { modo: 'turnos', n: vezes, deNovo: 'renova' } } }],
  }), 'reviver')
}

interface Luta {
  loja: LojaDaBatalha
  cena: () => BatalhaDaCena
  brakkaTok: string
  brakkaId: string
  personagens: () => readonly Personagem[]
}

/** Liga a luta (Yume e Morvath contra a Rosa e o Brakka caído), passa até a vez do Morvath e ergue o Brakka. */
function erguerOBrakka(erguer: CartaoDaFicha, turnosDoVeneno: number | null = null): Luta {
  const base = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([
    { ficha: yume.ficha, lado: 'a' },
    { ficha: comAs(morvath.ficha, [erguer]), lado: 'a' },
    { ficha: rosa.ficha, lado: 'b' },
    { ficha: brakkaCaido(turnosDoVeneno), lado: 'b' },
  ]))
  // A mesa da aventura: as criadas da pasta e as fichas do mapa (o prazo da vez só anda na mesa com mapa).
  const mapa = new Map<string, Token>(base.tokens().map((vaga) => [vaga.id, { id: vaga.id, characterId: vaga.characterId, name: vaga.name, x: vaga.col * 50 + 25, y: vaga.row * 50 + 25, size: 1, image: null }]))
  const mesa = {
    ...base,
    condicoesCriadas: (): readonly CondicaoPropria[] => CRIADAS,
    fichaDaCena: (_sceneKey: string, tokenId: string): Token | null => mapa.get(tokenId) ?? null,
    mudarFichaDaCena: (_sceneKey: string, tokenId: string, mudar: (token: Token) => Token): void => {
      const atual = mapa.get(tokenId)
      if (atual !== undefined) mapa.set(tokenId, mudar(atual))
    },
  }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const cartaDoBrakka = cena().turnos.cartas.find((carta) => carta.nome === 'Brakka')
  if (cartaDoBrakka === undefined || cartaDoBrakka.personagemId === null) throw new Error('sem a carta do Brakka')
  const { tokenId: brakkaTok, personagemId: brakkaId } = cartaDoBrakka
  for (let i = 0; i < 8; i += 1) {
    const { turnos } = cena()
    const vez = { cartaId: turnos.vez ?? '', rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === 'Morvath') {
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: erguer.id, armaId: null, alvos: [{ tokenId: brakkaTok, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
      expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
      return { loja, cena, brakkaTok, brakkaId, personagens: () => mesa.personagens() }
    }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error('a vez do Morvath não chegou')
}

/** Passa a vez até a carta do bando sair `quantas` vezes (a vez em que o Erguer saiu não conta). */
function passarAteOBandoJogar(luta: Luta, quantas: number): void {
  let jogou = 0
  for (let i = 0; i < 20 && jogou < quantas; i += 1) {
    const { turnos } = luta.cena()
    const daVez = turnos.cartas.find((carta) => carta.id === turnos.vez)
    expect(luta.loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    if (daVez?.bando !== undefined) jogou += 1
  }
  expect(jogou).toBe(quantas)
}

const seloErguido = (luta: Luta): SeloDaBatalha | undefined => (luta.cena().turnos.selos ?? []).find((selo) => selo.nome === ERGUIDO.nome && selo.tokenId === luta.brakkaTok)

describe('L6h: o erguido no bando de quem o ergueu', () => {
  it('(b) o "Erguido por 2 vezes" desce na vez do bando e, na 2ª, o Brakka volta à carta dele', () => {
    const luta = erguerOBrakka(erguerPor(2))
    expect((luta.cena().turnos.invocados ?? []).map((invocado) => invocado.nome)).toEqual(['Brakka'])
    expect(seloErguido(luta)?.turnos).toBe(2)
    passarAteOBandoJogar(luta, 1)
    expect(seloErguido(luta)?.turnos).toBe(1)
    passarAteOBandoJogar(luta, 1)
    expect(seloErguido(luta)).toBeUndefined()
    expect(luta.cena().turnos.cartas.map((carta) => carta.nome)).toContain('Brakka')
  })

  it('(b) o Veneno da Bruxa "por 2 turnos" da ficha do erguido desce na vez do bando e acaba na 2ª', () => {
    const luta = erguerOBrakka(erguerPor(5), 2)
    const doVeneno = (): (number | null)[] => condicoesDe(luta.personagens().find((personagem) => personagem.id === luta.brakkaId) ?? { condicoes: [] }).map((condicao) => condicao.turnos)
    expect(doVeneno()).toEqual([2])
    passarAteOBandoJogar(luta, 1)
    expect(doVeneno()).toEqual([1])
    passarAteOBandoJogar(luta, 1)
    expect(doVeneno()).toEqual([])
    expect(luta.cena().registro.map((linha) => linha.texto).join(' | ')).toContain('Veneno da Bruxa acabou em Brakka')
  })

  it('(d) tirar do erguido o espelho do Veneno da Bruxa tira o veneno da ficha de personagem dele', () => {
    const luta = erguerOBrakka(erguerPor(5))
    expect(luta.cena().turnos.cartas.some((carta) => carta.tokenId === luta.brakkaTok)).toBe(false)
    const espelho: SeloDaBatalha = { id: 'selo_espelho_veneno', tokenId: luta.brakkaTok, nome: VENENO.nome, turnos: null, total: null, daPastilha: true }
    luta.loja.setState((estado) => {
      const atual = estado.cenas[CENA]
      if (atual === undefined) return estado
      return { cenas: { ...estado.cenas, [CENA]: { ...atual, turnos: { ...atual.turnos, selos: [...(atual.turnos.selos ?? []), espelho] } } } }
    })
    expect(luta.loja.getState().tirarSelo(CENA, espelho.id)).toBe(true)
    const doBrakka = luta.personagens().find((personagem) => personagem.id === luta.brakkaId)
    expect(condicoesDe(doBrakka ?? { condicoes: [] }).map((condicao) => condicao.condId)).toEqual([])
  })
})
