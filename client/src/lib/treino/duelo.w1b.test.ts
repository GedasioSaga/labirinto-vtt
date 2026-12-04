// @vitest-environment node
/**
 * W1b DO BALANCEADOR (docs/design/balanceador-completo/PLANO.md §6, "W1-fumaças-do-Worker", "Ficou da W1" (a); decisão
 * 17): no duelo do site e na luta v4, a vez própria e a reação do encantado (ou do erguido) com carta própria são da conta
 * do lado de AGORA, a de quem o encantou, como a carta do bando já é. A Ana (Yume com o Encantar) encanta a Rosa da Bia;
 * a Bia ainda tem a Yume Encantadora de pé, e a luta segue.
 */
import { describe, expect, it } from 'vitest'
import { vezDaLutaJogadaPorOutraConta, vezJogadaPeloOutro } from '../../lobby-site/telas/treino/quemJoga'
import type { PedidoDeAcao } from '../batalha/combate'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { cartaDaVez } from '../batalha/turnos'
import { comAs, encantar, rosa, SISTEMA_DO_LABORATORIO, yume, yumeEncantadora } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { aplicarJogada, criarDuelo, type DueloGravado, type JogadaDoDuelo, type MotorDoDuelo, type ResultadoDaJogada } from './duelo'
import { aplicarJogadaNaLuta, criarLuta, type EstadoDaLuta, type ResultadoNaLuta } from './luta'
import { lutaParaTodos } from './vistaDaLuta'
import { dueloParaOLado } from './vistaDoDuelo'

const CONTA_A = 'conta_ana'
const CONTA_B = 'conta_bia'
const ENCANTAR = encantar(yume.ficha)
const MOTOR: MotorDoDuelo = { sistema: SISTEMA_DO_LABORATORIO, rolarD20: () => 10 }
const LAMINA = (yumeEncantadora.ficha.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.nome === 'Lâmina Ilusória')
/** Passar a vez até a carta de quem se espera: no máximo uma volta por ficha, com folga. */
const PASSES_MAX = 12

function daConta(ficha: Personagem, contaId: string): Personagem {
  return { ...ficha, dono: contaId }
}

/** O estado comum ao duelo e à luta v4 que estes casos leem. */
type Mesa = Pick<EstadoDaLuta, 'seq' | 'cena' | 'lutadores'>

function vezDe(mesa: Mesa): { cartaId: string; rodada: number } {
  const { vez, rodada } = mesa.cena.turnos
  if (vez === null) throw new Error('sem vez')
  return { cartaId: vez, rodada }
}

/** A vaga pela ficha de partida: a luta guarda uma cópia com id próprio, de mesmo nome. */
function tokenDe(mesa: Mesa, ficha: Personagem): string {
  const copia = mesa.lutadores.personagens.find((personagem) => personagem.nome === ficha.nome)
  const vaga = mesa.lutadores.vagas.find((candidata) => candidata.personagemId === copia?.id)
  if (vaga === undefined) throw new Error(`sem a vaga de ${ficha.nome}`)
  return vaga.tokenId
}

function golpeLivre(cartaoId: string, alvo: string): PedidoDeAcao {
  return { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: alvo, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
}

/** Uma jogada pela conta, no duelo ou na luta v4 (o mesmo núcleo `jogarNaMesa`). */
type Jogar<M extends Mesa> = (mesa: M, contaId: string, jogada: JogadaDoDuelo) => { ok: true; mesa: M } | { ok: false; motivo: string }

const noDuelo: Jogar<DueloGravado> = (duelo, contaId, jogada) => {
  const feito: ResultadoDaJogada = aplicarJogada(duelo, MOTOR, contaId, jogada)
  return feito.ok ? { ok: true, mesa: feito.duelo } : { ok: false, motivo: feito.motivo }
}

const naLuta: Jogar<EstadoDaLuta> = (luta, contaId, jogada) => {
  const feito: ResultadoNaLuta = aplicarJogadaNaLuta(luta, MOTOR, contaId, jogada)
  return feito.ok ? { ok: true, mesa: feito.luta } : { ok: false, motivo: feito.motivo }
}

function aceita<M extends Mesa>(jogar: Jogar<M>, mesa: M, contaId: string, jogada: JogadaDoDuelo, oQue: string): M {
  const feito = jogar(mesa, contaId, jogada)
  if (!feito.ok) throw new Error(`${oQue} recusada: ${feito.motivo}`)
  return feito.mesa
}

/** Passa as vezes (pela conta que a regra aceitar, a Ana ou a Bia) até a vez da ficha `tokenId`. */
function passarAte<M extends Mesa>(jogar: Jogar<M>, inicio: M, tokenId: string): M {
  let mesa = inicio
  for (let passe = 0; passe < PASSES_MAX && cartaDaVez(mesa.cena.turnos)?.tokenId !== tokenId; passe += 1) {
    const jogada: JogadaDoDuelo = { tipo: 'passar', seq: mesa.seq, vez: vezDe(mesa) }
    const feito = [CONTA_A, CONTA_B].map((contaId) => jogar(mesa, contaId, jogada)).find((tentativa) => tentativa.ok)
    if (feito === undefined || !feito.ok) throw new Error('ninguém passou a vez')
    mesa = feito.mesa
  }
  if (cartaDaVez(mesa.cena.turnos)?.tokenId !== tokenId) throw new Error(`a vez não chegou a ${tokenId}`)
  return mesa
}

/** A Ana encanta a Rosa da Bia (a Bia não reage ao Encantar): o selo pega e a luta segue com a Yume Encantadora de pé. */
function rosaEncantada<M extends Mesa>(jogar: Jogar<M>, inicio: M): M {
  const yumeTok = tokenDe(inicio, yume.ficha)
  const rosaTok = tokenDe(inicio, rosa.ficha)
  let mesa = passarAte(jogar, inicio, yumeTok)
  mesa = aceita(jogar, mesa, CONTA_A, { tipo: 'agir', seq: mesa.seq, vez: vezDe(mesa), pedido: golpeLivre(ENCANTAR.id, rosaTok) }, 'o Encantar')
  const golpe = mesa.cena.turnos.golpes?.[0]
  if (golpe !== undefined) mesa = aceita(jogar, mesa, CONTA_B, { tipo: 'reagir', seq: mesa.seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: rosaTok } }, 'a Bia não reagir ao Encantar')
  expect((mesa.cena.turnos.selos ?? []).filter((selo) => selo.tokenId === rosaTok).map((selo) => selo.nome)).toContain('Encantado')
  return mesa
}

function dueloDaAnaEDaBia(): DueloGravado {
  const criado = criarDuelo(
    {
      id: 'duelo_w1b',
      a: { contaId: CONTA_A, nome: 'Ana', fichas: [daConta(comAs(yume.ficha, [ENCANTAR]), CONTA_A)] },
      b: { contaId: CONTA_B, nome: 'Bia', fichas: [daConta(rosa.ficha, CONTA_B), daConta(yumeEncantadora.ficha, CONTA_B)] },
    },
    MOTOR,
  )
  if (!criado.ok) throw new Error(`duelo recusado: ${JSON.stringify(criado)}`)
  return criado.duelo
}

function lutaDaAnaEDaBia(): EstadoDaLuta {
  const criada = criarLuta(
    {
      id: 'luta_w1b',
      modo: 'todos',
      inscricoes: [
        { contaId: CONTA_A, nome: 'Ana', papel: 'jogador', lado: 'a', fichas: [daConta(comAs(yume.ficha, [ENCANTAR]), CONTA_A)] },
        { contaId: CONTA_B, nome: 'Bia', papel: 'jogador', lado: 'b', fichas: [daConta(rosa.ficha, CONTA_B), daConta(yumeEncantadora.ficha, CONTA_B)] },
      ],
    },
    MOTOR,
  )
  if (!criada.ok) throw new Error(`luta recusada: ${JSON.stringify(criada)}`)
  return criada.luta
}

describe('W1b (a): a vez e a reação do encantado são da conta de quem o encantou', () => {
  it('duelo do site: na vez da Rosa encantada, a Bia não joga (naoEDaConta) e a Ana passa a vez dela', () => {
    const inicio = dueloDaAnaEDaBia()
    const rosaTok = tokenDe(inicio, rosa.ficha)
    const duelo = passarAte(noDuelo, rosaEncantada(noDuelo, inicio), rosaTok)
    const passar: JogadaDoDuelo = { tipo: 'passar', seq: duelo.seq, vez: vezDe(duelo) }
    expect(aplicarJogada(duelo, MOTOR, CONTA_B, passar)).toEqual({ ok: false, motivo: 'naoEDaConta' })
    expect(aplicarJogada(duelo, MOTOR, CONTA_A, passar).ok).toBe(true)
  })

  it('duelo do site: a Yume Encantadora da Bia bate na Rosa encantada; quem responde a reação da Rosa é a Ana', () => {
    if (LAMINA === undefined) throw new Error('a Yume Encantadora sem a Lâmina Ilusória')
    const inicio = dueloDaAnaEDaBia()
    const rosaTok = tokenDe(inicio, rosa.ficha)
    let duelo = passarAte(noDuelo, rosaEncantada(noDuelo, inicio), tokenDe(inicio, yumeEncantadora.ficha))
    duelo = aceita(noDuelo, duelo, CONTA_B, { tipo: 'agir', seq: duelo.seq, vez: vezDe(duelo), pedido: golpeLivre(LAMINA.id, rosaTok) }, 'a Lâmina na Rosa')
    const golpe = duelo.cena.turnos.golpes?.find((candidato) => candidato.alvos.some((alvo) => alvo.tokenId === rosaTok))
    if (golpe === undefined) throw new Error('a Lâmina não espera a reação da Rosa')
    const naoReagir: JogadaDoDuelo = { tipo: 'reagir', seq: duelo.seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: rosaTok } }
    expect(aplicarJogada(duelo, MOTOR, CONTA_B, naoReagir)).toEqual({ ok: false, motivo: 'naoEDaConta' })
    expect(aplicarJogada(duelo, MOTOR, CONTA_A, naoReagir).ok).toBe(true)
  })

  it('luta v4: na vez da Rosa encantada, a conta da Bia não joga e a da Ana passa a vez dela', () => {
    const inicio = lutaDaAnaEDaBia()
    const rosaTok = tokenDe(inicio, rosa.ficha)
    const luta = passarAte(naLuta, rosaEncantada(naLuta, inicio), rosaTok)
    const passar: JogadaDoDuelo = { tipo: 'passar', seq: luta.seq, vez: vezDe(luta) }
    expect(aplicarJogadaNaLuta(luta, MOTOR, CONTA_B, passar)).toEqual({ ok: false, motivo: 'naoEDaConta' })
    expect(aplicarJogadaNaLuta(luta, MOTOR, CONTA_A, passar).ok).toBe(true)
  })

  it('luta v4, robô do Judge: com a conta da Ana no robô, a vez da Rosa encantada é jogada pelo robô (não fica parada)', () => {
    const inicio = lutaDaAnaEDaBia()
    const rosaTok = tokenDe(inicio, rosa.ficha)
    const encantada = passarAte(naLuta, rosaEncantada(naLuta, inicio), tokenDe(inicio, yumeEncantadora.ficha))
    // A conta da Ana passa ao robô (o mestre-Judge fora 3 min): entra à mão no estado do servidor, como o contra-ataque do luta.test.
    let luta: EstadoDaLuta = { ...encantada, participantes: encantada.participantes.map((participante) => (participante.contaId === CONTA_A ? { ...participante, robo: true } : participante)) }
    const rodada = luta.cena.turnos.rodada
    const yumeDaBia = tokenDe(inicio, yumeEncantadora.ficha)
    // O golpe do robô que espera a reação da Yume Encantadora (a Bia responde "não reagir").
    const esperaABia = (agora: EstadoDaLuta) => agora.cena.turnos.golpes?.find((golpe) => golpe.alvos.some((alvo) => alvo.tokenId === yumeDaBia && alvo.danoFinal === undefined))
    // A Bia passa a vez das fichas dela (ou não reage); o robô joga as da Ana logo depois de cada jogada da Bia.
    for (let passe = 0; passe < PASSES_MAX && luta.fim === null && luta.cena.turnos.rodada <= rodada + 1; passe += 1) {
      const golpe = esperaABia(luta)
      const jogada: JogadaDoDuelo = golpe === undefined ? { tipo: 'passar', seq: luta.seq, vez: vezDe(luta) } : { tipo: 'reagir', seq: luta.seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: yumeDaBia } }
      luta = aceita(naLuta, luta, CONTA_B, jogada, 'a jogada da Bia')
      // Sem golpe esperando a Bia, a vez já é dela de novo: a da Rosa encantada o robô jogou.
      if (esperaABia(luta) === undefined) expect(cartaDaVez(luta.cena.turnos)?.tokenId).not.toBe(rosaTok)
    }
    expect(luta.cena.turnos.rodada).toBeGreaterThan(rodada)
  })
})

describe('W1b (a): a tela do site dá a vez do encantado a quem o encantou', () => {
  it('duelo do site: na vez da Rosa encantada, a vista da Ana diz "sua vez" e a da Bia não', () => {
    const inicio = dueloDaAnaEDaBia()
    const duelo = passarAte(noDuelo, rosaEncantada(noDuelo, inicio), tokenDe(inicio, rosa.ficha))
    const daBia = dueloParaOLado(duelo, 'b', SISTEMA_DO_LABORATORIO).vista
    // W1c (e): no site não há mestre: a vista da Bia não diz que "o mestre comanda" (a tela dela diz quem joga).
    expect([dueloParaOLado(duelo, 'a', SISTEMA_DO_LABORATORIO).vista.minhaVez, daBia.minhaVez, daBia.vezDoMestre]).toEqual([true, false, undefined])
  })

  it('luta v4: na vez da Rosa encantada, a vista da conta da Ana diz "sua vez" e a da Bia não', () => {
    const inicio = lutaDaAnaEDaBia()
    const luta = passarAte(naLuta, rosaEncantada(naLuta, inicio), tokenDe(inicio, rosa.ficha))
    const todas = lutaParaTodos(luta, SISTEMA_DO_LABORATORIO)
    expect([todas.get(CONTA_A)?.vista.minhaVez, todas.get(CONTA_B)?.vista.minhaVez, todas.get(CONTA_B)?.vista.vezDoMestre]).toEqual([true, false, undefined])
  })

  it('E1, luta v4: na vez da Rosa encantada, a tela da Bia (a dona) diz que quem joga é a Ana, sem mestre; a da Ana não diz nada', () => {
    const inicio = lutaDaAnaEDaBia()
    const luta = passarAte(naLuta, rosaEncantada(naLuta, inicio), tokenDe(inicio, rosa.ficha))
    const todas = lutaParaTodos(luta, SISTEMA_DO_LABORATORIO)
    const fraseNaTelaDe = (contaId: string): string | null => {
      const daConta = todas.get(contaId)
      if (daConta === undefined) throw new Error(`sem a luta de ${contaId}`)
      return vezDaLutaJogadaPorOutraConta(daConta, contaId)
    }
    expect([fraseNaTelaDe(CONTA_B), fraseNaTelaDe(CONTA_A)]).toEqual(['Rosa está sob encanto: nesta vez quem joga é Ana.', null])
  })

  it('E1, duelo: com a marca do Erguer no selo (L6f), a frase da dona diz que a Rosa luta pelo lado da Ana, e não "sob encanto"', () => {
    const inicio = dueloDaAnaEDaBia()
    const duelo = passarAte(noDuelo, rosaEncantada(noDuelo, inicio), tokenDe(inicio, rosa.ficha))
    const rosaTok = tokenDe(inicio, rosa.ficha)
    const selos = (duelo.cena.turnos.selos ?? []).map((selo) => (selo.tokenId === rosaTok ? { ...selo, erguido: { blocos: 4 } } : selo))
    const erguida: DueloGravado = { ...duelo, cena: { ...duelo.cena, turnos: { ...duelo.cena.turnos, selos } } }
    expect(vezJogadaPeloOutro(dueloParaOLado(erguida, 'b', SISTEMA_DO_LABORATORIO), 'b')).toBe('Rosa luta pelo lado de Ana: nesta vez quem joga é Ana.')
  })
})
