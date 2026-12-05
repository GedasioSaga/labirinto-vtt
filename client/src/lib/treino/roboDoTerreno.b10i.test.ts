// @vitest-environment node
/**
 * B10i DO BALANCEADOR (bloco 17; linha 20c (d) e linha 17 da fila do laboratório; plano do balanceador, §6 B10, "Ficou da
 * B10-robô" (b), (c) e (e), e a condição que sangra contada na técnica que a pôs). Cada caso visto vermelho antes do conserto:
 *  (1) (b) a armadilha à vista em volta do Saco: com `pisaNaArmadilha` o Espadachim pisa nela (toma os 60) e bate, porque
 *      nenhum golpe sai sem pisar e o disparo não o derruba; desligada, ela segue como parede (o de antes);
 *  (2) (c) a Muralha "num ponto" (a área longe, sem direção) sai, com o centro entre quem usa e o inimigo de alcance curto;
 *  (3) (e) o Resgate confere a casa de chegada: o de 5 casas tira a aliada do cerco e sai; o de 1 casa a deixaria colada no
 *      outro inimigo e não sai;
 *  (4) (linha 17) o Queimando da Lyra conta no dano da técnica que o pôs: a soma do dano por técnica dela é todo o dano
 *      que o Saco sofreu.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { ZonaDaBatalha } from '../batalha/combate'
import { comAs, comDano, lyra, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, lutaContada, retomarLuta, type LutaEmAndamento, type PassoDaLuta } from './lutaAutomatica'
import type { CasaDoTreino, EscolhaDaVaga, PosicoesDaLuta } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const COM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: true }
const SEMENTE = 7
/** Passos de sobra para a 1ª vez de alguém (uma rodada de 4 fichas fica bem abaixo disto). */
const PASSOS_MAX = 400

/** Atributos de 20 (a Agilidade pedida) e a vida pedida, sem Escudo e sem arma: o Atacar é o desarmado (alcance 1). */
function lutador(nome: string, hp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
}

/** Os passos da 1ª vez de `tokenId` (do primeiro dele até o passar a vez, ou até outro token agir). */
function primeiraVez(luta: LutaEmAndamento, tokenId: string): PassoDaLuta[] {
  const daVez: PassoDaLuta[] = []
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
    const passo = luta.passo()
    if (passo === null) break
    const dele = (passo.tipo === 'agir' || passo.tipo === 'passarVez' || passo.tipo === 'andar') && passo.tokenId === tokenId
    if (dele) daVez.push(passo)
    else if (daVez.length > 0 && (passo.tipo === 'agir' || passo.tipo === 'andar' || passo.tipo === 'passarVez')) return daVez
    if (dele && passo.tipo === 'passarVez') return daVez
  }
  return daVez
}

/** A luta começada com `escolhas`, de volta com as fichas nas `posicoes` (a gravada v2 leva as casas). */
function lutaNasCasas(escolhas: EscolhaDaVaga[], posicoes: PosicoesDaLuta, opcoes: OpcoesDoRobo = COM_MAPA): LutaEmAndamento {
  const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes }).gravar()
  gravada.posicoes = posicoes
  return retomarLuta(gravada, SISTEMA_DO_LABORATORIO, opcoes)
}

/** O 1º pedido de técnica `cartaoId` na 1ª vez de a1, com os alvos e onde a área cai; `null` = não saiu. */
function pedidoDaTecnica(luta: LutaEmAndamento, cartaoId: string): { alvos: string[]; ponto?: CasaDoTreino } | null {
  const achado = primeiraVez(luta, 'treino_tok_a1').find((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === cartaoId)
  if (achado?.tipo !== 'agir' || achado.pedido.tipo !== 'habilidade') return null
  const { alvos, ponto } = achado.pedido
  return { alvos: alvos.map((alvo) => alvo.tokenId), ...(ponto === undefined ? {} : { ponto }) }
}

describe('B10i: o resto do "Ficou da B10-robô" e a condição que sangra', () => {
  it('(1) (b) a armadilha à vista: com a opção o robô pisa nela quando nenhum golpe sai sem pisar; desligada, é parede', () => {
    /** A 1ª vez do espadachim com a armadilha à vista do Saco (60, 1 disparo) nas 8 casas em volta dele: quanto perdeu, se bateu e quantas zonas ficaram. */
    const vez = (pisaNaArmadilha: boolean): [number, boolean, number] => {
      const opcoes: OpcoesDoRobo = { ...COM_MAPA, pisaNaArmadilha }
      const escolhas: EscolhaDaVaga[] = [{ ficha: lutador('Espadachim', 400, 400), lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]
      const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes }).gravar()
      gravada.posicoes = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 } }
      const armadilha: ZonaDaBatalha = {
        id: 'zona_armadilha',
        nome: 'Runa do Saco',
        donoTokenId: 'treino_tok_b1',
        donoPersonagemId: null,
        forma: { tipo: 'raio', casas: 1 },
        longe: false,
        origem: { col: 8, row: 3, tamanho: 1 },
        direcao: 'norte',
        ateRodada: 99,
        pegas: [],
        dentro: [],
        armadilha: { quem: 'inimigos', dano: 60, disparos: 1, escondida: false },
      }
      gravada.cena = { ...gravada.cena, turnos: { ...gravada.cena.turnos, zonas: [armadilha] } }
      const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, opcoes)
      const passos = primeiraVez(luta, 'treino_tok_a1')
      return [400 - hpDe(luta, 'Espadachim'), passos.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar'), (luta.cena().turnos.zonas ?? []).length]
    }
    // Desligada: não para em volta do Saco (nem bate) e a armadilha fica. Ligada: pisa (60 dos 400), ela some e ele bate.
    expect([vez(false), vez(true)]).toEqual([[0, false, 1], [60, true, 0]])
  })

  it('(2) (c) a Muralha "num ponto" sai, com o centro entre quem usa e o inimigo de alcance curto', () => {
    const base = lutador('Geomante', 600)
    const pedra = tecnica('Pedrada', base, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 6 }, dano: comDano(golpe, 25) }))
    // A Muralha do Geomante (`muralha` do kit), com a área 3x3 "em volta de uma casa" a até 6 casas (sem direção).
    const parede = tecnica('Muralha num Ponto', base, (golpe) => ({
      ...golpe,
      custos: [],
      alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: 6 },
      teste: { tipo: 'naoErra' },
      dano: undefined,
      efeitos: [{ tipo: 'zona', rodadas: 2, presa: 'chao', pegas: [], bloqueia: 'passagem' }],
    }))
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [pedra, parede]), lado: 'a' }, { ficha: lutador('Brutamontes', 9000), lado: 'b' }]
    const pedido = pedidoDaTecnica(lutaNasCasas(escolhas, { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 7, row: 3 } }), parede.id)
    const ponto = pedido?.ponto ?? null
    // O centro com a explosão inteira livre e entre os dois: a coluna 4 ou 5 (a 3 pega quem usa, a 6 o Brutamontes).
    expect([pedido?.alvos, ponto !== null && ponto.col >= 4 && ponto.col <= 5 && Math.abs(ponto.row - 3) <= 1]).toEqual([[], true])
  })

  it('(3) (e) o Resgate confere a casa de chegada: o de 1 casa deixaria a aliada colada no outro inimigo e não sai', () => {
    /** O alvo do Resgate de `casas` na 1ª vez de a1; `null` = não saiu. A Ferida (200 de 600) entre o Inimigo e o Outro. */
    const alvoDoResgate = (casas: number): string[] | null => {
      const base = lutador('Resgatadora', 600)
      // O Resgate do kit (`resgate`: alcance 6, puxa 5 casas) com o puxão de `casas`.
      const puxa = tecnica('Resgate', base, (buff) => ({ ...buff, acao: 'simples', custos: [], alvo: { ...buff.alvo, alcance: 6 }, efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'perto', casas }] }), 'buff')
      const ferida = lutador('Ferida', 600)
      const escolhas: EscolhaDaVaga[] = [
        { ficha: comAs(base, [puxa]), lado: 'a' },
        { ficha: { ...ferida, recursos: { ...ferida.recursos, hp: 200 } }, lado: 'a' },
        { ficha: lutador('Inimigo', 9000), lado: 'b' },
        { ficha: lutador('Outro', 9000), lado: 'b' },
      ]
      // A Resgatadora anda 1 casa antes (o limite da vez), até a (2, 2), e puxa de lá, na diagonal; o Outro fica acima.
      const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 1, row: 3 }, treino_tok_a2: { col: 6, row: 3 }, treino_tok_b1: { col: 7, row: 3 }, treino_tok_b2: { col: 6, row: 1 } }
      return pedidoDaTecnica(lutaNasCasas(escolhas, posicoes), puxa.id)?.alvos ?? null
    }
    // 5 casas: ela chega na (3, 2), colada na Resgatadora, longe dos dois. 1 casa: para na (5, 2), colada no Outro.
    expect([alvoDoResgate(5), alvoDoResgate(1)]).toEqual([['treino_tok_a2'], null])
  })

  it('(4) (linha 17) o Queimando da Lyra conta no dano da técnica que o pôs', () => {
    const escolhas: EscolhaDaVaga[] = [{ ficha: lyra.ficha, lado: 'a' }, { ficha: lutador('Saco', 900), lado: 'b' }]
    const { resumo, contadores } = lutaContada({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false } })
    const daLyra = contadores.find((contador) => contador.vaga === 'a1')
    const doSaco = contadores.find((contador) => contador.vaga === 'b1')
    const porTecnica = Object.values(daLyra?.danoPorUso ?? {}).reduce((soma, dano) => soma + dano, 0)
    const queimou = resumo.registro.some((linha) => linha.includes('queima'))
    // A soma do dano por técnica da Lyra é todo o dano que o Saco sofreu (o Queimando incluído).
    expect([queimou, (doSaco?.danoSofrido ?? 0) > 0, porTecnica]).toEqual([true, true, doSaco?.danoSofrido])
  })
})
