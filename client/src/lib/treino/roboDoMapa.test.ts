// @vitest-environment node
/**
 * B7 DO BALANCEADOR COMPLETO (docs/design/balanceador-completo/PLANO.md §6, B7), a parte do motor: o mapa simples na luta
 * de teste (a opção `mapa`). Os testes do plano:
 *  (1) o espadachim a 9 casas anda e bate na mesma vez quando o limite da vez deixa (rank de Agilidade 8), e só anda
 *      quando não deixa (rank 1: uma casa);
 *  (2) a técnica de raio 1 em volta de quem usa, com 2 inimigos colados e 1 aliado longe: pega os 2 e poupa o aliado.
 * O tempo das 100 lutas 6×6 com o mapa (o (3) do plano) está em `cemLutas.desempenho.test.ts`. As sobras da B7b:
 *  (3) o Agarrão com "arrasta" (sobra 7 da AGR): quem segura anda e o agarrado vem junto;
 *  (4) o Mover do contra-ataque (sobra da B6): a ação fora da vez que nenhum golpe usa anda de verdade até o alvo.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { SeloDaBatalha, ZonaDaBatalha } from '../batalha/combate'
import type { Efeito } from '../batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { bastiao, bastiaoSentinela, comAs, comDano, guarda, mira, muralha, presa, resgate, runaExplosiva, SISTEMA_DO_LABORATORIO, substituicao, tecnica } from '../laboratorio/personas.testkit'
import { paraJson } from '../nuvem/json'
import type { Personagem } from '../personagem'
import type { CarriedItem } from '../../types/map'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, retomarLuta, type LutaEmAndamento, type PassoDaLuta } from './lutaAutomatica'
import type { CasaDoTreino, EscolhaDaVaga, PosicoesDaLuta } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'
import { rodarBalanco } from './balanceador'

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

/** A luta começada, de volta com as fichas nas `posicoes` (a gravada v2 leva as casas). */
function retomarComAs(comecada: LutaEmAndamento, posicoes: PosicoesDaLuta): LutaEmAndamento {
  const gravada = comecada.gravar()
  gravada.posicoes = posicoes
  return retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA)
}

describe('B7: o mapa simples na luta de teste', () => {
  it('(1) o espadachim a 9 casas anda e bate na mesma vez quando o limite deixa, e só anda quando não deixa', () => {
    const vez = (agilidade: number): PassoDaLuta[] => {
      const escolhas: EscolhaDaVaga[] = [{ ficha: lutador('Espadachim', 400, agilidade), lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA })
      const [espadachim, saco] = luta.mesa().tokens()
      // As casas iniciais da Arena: 9 casas entre os dois.
      expect(espadachim !== undefined && saco !== undefined ? Math.max(Math.abs(espadachim.col - saco.col), Math.abs(espadachim.row - saco.row)) : null).toBe(9)
      return primeiraVez(luta, 'treino_tok_a1')
    }
    // Agilidade 400 = rank 8: 8 casas na vez, o bastante para colar no Saco.
    const longe = vez(400)
    expect(longe[0]).toMatchObject({ tipo: 'andar', blocos: 8 })
    expect(longe.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar')).toBe(true)
    // Agilidade 20 = rank 1: uma casa só, e nenhum golpe sai de longe.
    const perto = vez(20)
    expect(perto[0]).toMatchObject({ tipo: 'andar', blocos: 1 })
    expect(perto.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar')).toBe(false)
  })

  it('(2) o raio 1 em volta de quem usa pega os 2 inimigos colados e poupa o aliado longe', () => {
    const giradorBase = lutador('Girador', 600, 90)
    const giro = tecnica('Giro', giradorBase, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 1 } }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 40) }))
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(giradorBase, [giro]), lado: 'a' },
      { ficha: lutador('Aliado', 600), lado: 'a' },
      { ficha: lutador('Inimigo Um', 600), lado: 'b' },
      { ficha: lutador('Inimigo Dois', 600), lado: 'b' },
    ]
    const comecada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA })
    // As fichas onde o caso pede (a luta gravada v2 leva as casas): os inimigos colados no Girador, o aliado no canto.
    const gravada = comecada.gravar()
    gravada.posicoes = { treino_tok_a1: { col: 5, row: 3 }, treino_tok_a2: { col: 0, row: 7 }, treino_tok_b1: { col: 6, row: 3 }, treino_tok_b2: { col: 6, row: 4 } }
    const luta = retomarLuta(JSON.parse(JSON.stringify(gravada)), SISTEMA_DO_LABORATORIO, COM_MAPA)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const golpe = vez.find((passo) => passo.tipo === 'agir')
    expect(golpe?.tipo === 'agir' ? golpe.pedido : null).toMatchObject({ tipo: 'habilidade', cartaoId: giro.id })
    const alvos = golpe?.tipo === 'agir' && golpe.pedido.tipo === 'habilidade' ? golpe.pedido.alvos.map((alvo) => alvo.tokenId).sort() : []
    expect(alvos).toEqual(['treino_tok_b1', 'treino_tok_b2'])
    for (let passos = 0; passos < PASSOS_MAX && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
    expect([hpDe(luta, 'Inimigo Um') < 600, hpDe(luta, 'Inimigo Dois') < 600, hpDe(luta, 'Aliado')]).toEqual([true, true, 600])
  })

  it('(3) o Agarrão com "arrasta": quem segura anda e o agarrado vem junto (o mesmo passo, ou a casa que ele deixou)', () => {
    const enraizado = condicaoDaFabrica('enraizado')
    // O Agarrado arrasta e não deixa ser alvo: depois do Abraço, o Juggernaut vai atrás do Ogro, longe, levando o Goblin.
    const agarrado: CondicaoNaHabilidade = { nome: 'Agarrado', cor: enraizado?.cor ?? '#888888', simbolo: enraizado?.simbolo ?? 'x', tipo: 'negativa', pecas: [{ tipo: 'agarra', segura: 'Segurando', arrasta: true }, { tipo: 'bloqueio', itens: { naoAlvo: true } }], prazo: { modo: 'ateTirar', deNovo: 'renova' }, saidas: [] }
    const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: agarrado }
    const base = lutador('Juggernaut', 2000, 90)
    const abraco = tecnica('Abraço Armado', base, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 200), efeitos: [agarra] }))
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [abraco]), lado: 'a' }, { ficha: lutador('Goblin', 9000), lado: 'b' }, { ficha: lutador('Ogro', 9000), lado: 'b' }]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 5, row: 3 }, treino_tok_b1: { col: 6, row: 3 }, treino_tok_b2: { col: 11, row: 7 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const casaDe = (tokenId: string): CasaDoTreino | null => {
      const token = luta.mesa().tokens().find((candidato) => candidato.id === tokenId)
      return token === undefined ? null : { col: token.col, row: token.row }
    }
    for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
      const goblinAntes = casaDe('treino_tok_b1')
      const passo = luta.passo()
      if (passo === null) break
      if (passo.tipo !== 'andar' || passo.tokenId !== 'treino_tok_a1' || passo.arrastados === undefined) continue
      const mesmoPasso = goblinAntes === null ? null : { col: goblinAntes.col + passo.para.col - passo.de.col, row: goblinAntes.row + passo.para.row - passo.de.row }
      expect(passo.arrastados).toEqual(['treino_tok_b1'])
      expect([mesmoPasso, passo.de]).toContainEqual(casaDe('treino_tok_b1'))
      return
    }
    throw new Error('o Juggernaut nunca andou com o Goblin agarrado')
  })

  it('(4) a ação fora da vez que nenhum golpe usa (o Mover do contra-ataque) anda de verdade até onde o Atacar alcança', () => {
    const semTecnicas = { ...mira.ficha, abas: {} }
    const comando = tecnica('Comando: Avance!', semTecnicas, (buff) => ({ ...buff, acao: 'simples', custos: [], limite: { recarga: 2 }, efeitos: [{ tipo: 'foraDaVez', acao: 'qualquer', deGraca: true, de: 'alvo' }] }), 'buff')
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(semTecnicas, [comando]), lado: 'a' }, { ficha: presa.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 0, row: 6 }, treino_tok_a2: { col: 0, row: 7 }, treino_tok_b1: { col: 11, row: 0 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
      const passo = luta.passo()
      if (passo === null) break
      if (passo.tipo === 'andar' && passo.contraDe !== undefined) {
        expect(passo.blocos).toBeGreaterThan(0)
        return
      }
    }
    throw new Error('ninguém andou com a ação fora da vez')
  })

  it('(5) B7c (d): a área que pega todos com o dano só nos inimigos e a cura só nos aliados cai com o aliado dentro (o aliado cura)', () => {
    const base = lutador('Clériga', 600, 90)
    const luz = tecnica('Luz em Volta', base, (golpe) => {
      const dano = comDano(golpe, 40)
      if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
      return {
        ...golpe,
        custos: [],
        alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 1 } },
        teste: { tipo: 'naoErra' },
        dano: { ...dano, lado: 'inimigos' },
        efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: '40' }, emQuem: 'alvo', lado: 'aliados' }],
      }
    })
    const ferido = lutador('Ferido', 600)
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [luz]), lado: 'a' },
      // O Ferido em 300 de 600: a cura de 40 aparece na vida dele.
      { ficha: { ...ferido, recursos: { ...ferido.recursos, hp: 300 } }, lado: 'a' },
      { ficha: lutador('Inimigo Um', 600), lado: 'b' },
      { ficha: lutador('Inimigo Dois', 600), lado: 'b' },
    ]
    // O aliado colado na Clériga (o raio 1 em volta dela não tem colocação sem ele), os inimigos colados do outro lado.
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 5, row: 3 }, treino_tok_a2: { col: 4, row: 3 }, treino_tok_b1: { col: 6, row: 3 }, treino_tok_b2: { col: 6, row: 4 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const golpe = primeiraVez(luta, 'treino_tok_a1').find((passo) => passo.tipo === 'agir')
    const pedido = golpe?.tipo === 'agir' ? golpe.pedido : null
    expect(pedido).toMatchObject({ tipo: 'habilidade', cartaoId: luz.id })
    const alvos = pedido?.tipo === 'habilidade' ? pedido.alvos.map((alvo) => alvo.tokenId).sort() : []
    expect(alvos).toEqual(['treino_tok_a2', 'treino_tok_b1', 'treino_tok_b2'])
    for (let passos = 0; passos < PASSOS_MAX && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
    expect([hpDe(luta, 'Inimigo Um') < 600, hpDe(luta, 'Inimigo Dois') < 600, hpDe(luta, 'Ferido')]).toEqual([true, true, 340])
  })

  it('(6) B7c (b): a cura de toque anda até o aliado ferido longe e cura na mesma vez (não vai atrás do inimigo)', () => {
    const base = lutador('Curandeira', 600, 400)
    const toque = tecnica('Toque de Cura', base, (cura) => ({ ...cura, custos: [], alvo: { ...cura.alvo, alcance: 1 }, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: '200' }, emQuem: 'alvo' }] }), 'cura')
    const ferido = lutador('Ferido', 600)
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [toque]), lado: 'a' },
      { ficha: { ...ferido, recursos: { ...ferido.recursos, hp: 100 } }, lado: 'a' },
      { ficha: lutador('Inimigo', 9000), lado: 'b' },
    ]
    // O Ferido a 5 casas da Curandeira (rank 8: 8 casas na vez); o inimigo no outro canto.
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 0, row: 3 }, treino_tok_a2: { col: 5, row: 3 }, treino_tok_b1: { col: 11, row: 7 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const cura = vez.find((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === toque.id)
    expect([vez[0]?.tipo, cura?.tipo === 'agir' && cura.pedido.tipo === 'habilidade' ? cura.pedido.alvos.map((alvo) => alvo.tokenId) : null]).toEqual(['andar', ['treino_tok_a2']])
  })

  it('(7) B7c (b2): quem pôs a Guarda (1 casa) não anda para longe da colega guardada', () => {
    // O Guardião anda 8 casas por vez (rank 8); a Guardada, 1: sem a regra, ele a deixa para trás indo ao inimigo.
    const guardiao = lutador('Guardião', 2000, 400)
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(guardiao, [guarda(guardiao)]), lado: 'a' }, { ficha: lutador('Guardada', 600), lado: 'a' }, { ficha: lutador('Inimigo', 9000), lado: 'b' }]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_a2: { col: 1, row: 3 }, treino_tok_b1: { col: 11, row: 3 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const casa = (tokenId: string): CasaDoTreino | null => {
      const token = luta.mesa().tokens().find((candidato) => candidato.id === tokenId)
      return token === undefined ? null : { col: token.col, row: token.row }
    }
    const distancia = (): number => {
      const a = casa('treino_tok_a1')
      const b = casa('treino_tok_a2')
      return a === null || b === null ? Number.POSITIVE_INFINITY : Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))
    }
    const guardada = (): boolean => (luta.cena().turnos.selos ?? []).some((selo) => selo.tokenId === 'treino_tok_a2' && selo.nome === 'Guardado')
    // Cada andar do Bastião que começa colado na Guardada, com a Guarda dele nela: onde termina (a distância).
    const finais: number[] = []
    for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null && finais.length < 3; passos++) {
      const antes = guardada() && distancia() <= 1
      const passo = luta.passo()
      if (passo === null) break
      if (antes && passo.tipo === 'andar' && passo.tokenId === 'treino_tok_a1') finais.push(distancia())
    }
    expect([finais.length > 0, finais.every((final) => final <= 1)]).toEqual([true, true])
  })
  it('(8) L7 (MOV): sem golpe que alcance, o Salto leva quem usa até a casa livre colada no inimigo, e o Atacar sai na mesma vez', () => {
    // Rank 1 (anda 1 casa): andando, o Atacar desarmado (alcance 1) não chega; o Salto (Ação de Movimento) vai a até 6 casas.
    const base = lutador('Saltador', 600)
    const salto = tecnica('Salto', base, (golpe) => ({ ...golpe, acao: 'movimento', custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 1, centro: 'ponto' }, alcance: 6 }, teste: { tipo: 'naoErra' }, dano: undefined, efeitos: [{ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 6, ate: 'casa' }] }))
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [salto]), lado: 'a' }, { ficha: lutador('Inimigo', 9000), lado: 'b' }]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const saltou = vez.find((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === salto.id)
    const ponto = saltou?.tipo === 'agir' && saltou.pedido.tipo === 'habilidade' ? (saltou.pedido.ponto ?? null) : null
    const colado = ponto === null ? null : Math.max(Math.abs(ponto.col - 8), Math.abs(ponto.row - 3))
    const ataque = vez.find((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar')
    // O Atacar sai na mesma vez, depois do Salto, no Inimigo (o dado diz se acerta).
    expect([colado, ataque !== undefined && vez.indexOf(ataque) > vez.findIndex((passo) => passo === saltou), ataque?.tipo === 'agir' && ataque.pedido.tipo === 'atacar' ? ataque.pedido.alvos.map((alvo) => alvo.tokenId) : null]).toEqual([1, true, ['treino_tok_b1']])
  })

  it('(9) L7 (MUR, aviso da B7): a Muralha de lado a lado na coluna 5 é parede para o robô: o espadachim anda até ela e não passa', () => {
    const escolhas: EscolhaDaVaga[] = [{ ficha: lutador('Espadachim', 400, 400), lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]
    const comecada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA })
    const { linhas } = comecada.mesa().grade()
    const gravada = comecada.gravar()
    gravada.posicoes = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 } }
    // A Muralha do Saco (dura até a rodada 99): a coluna 5 inteira vira parede.
    const muralha: ZonaDaBatalha = {
      id: 'zona_muralha',
      nome: 'Muralha de Pedra',
      donoTokenId: 'treino_tok_b1',
      donoPersonagemId: null,
      forma: { tipo: 'linha', alcance: linhas },
      longe: false,
      origem: null,
      direcao: 'sul',
      ateRodada: 99,
      pegas: [],
      dentro: [],
      muralha: { casas: Array.from({ length: linhas }, (_, row) => ({ col: 5, row })), visao: false },
    }
    gravada.cena = { ...gravada.cena, turnos: { ...gravada.cena.turnos, zonas: [muralha] } }
    const vez = primeiraVez(retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA), 'treino_tok_a1')
    const andou = vez.find((passo) => passo.tipo === 'andar')
    // Sem a Muralha ele colaria no Saco (coluna 7) e bateria; com ela, para antes da coluna 5 e nenhum golpe sai.
    expect([andou?.tipo === 'andar' ? andou.para.col <= 4 : null, vez.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar')]).toEqual([true, false])
  })

  it('(10) B7d (c): no sistema sem rank de Agilidade, a ficha que andou pelo teto do robô sai marcada no balanço (o aviso da tela)', () => {
    const lutadores = lutadoresDe([{ ficha: lutador('Andarilho', 400), lado: 'a' }, { ficha: lutador('Saco', 400), lado: 'b' }])
    const semAgilidade = { ...SISTEMA_DO_LABORATORIO, atributos: SISTEMA_DO_LABORATORIO.atributos.filter((atributo) => atributo.id !== 'agilidade') }
    const marcadas = (sistema: typeof SISTEMA_DO_LABORATORIO) => rodarBalanco({ sistema, lutadores, semente: SEMENTE, n: 2, opcoes: COM_MAPA }).vagas.map((vaga) => vaga.andouSemLimite === true)
    // Sem a Agilidade, as duas andam pelo teto (CASAS_SEM_LIMITE); com ela, nenhuma.
    expect([marcadas(semAgilidade), marcadas(SISTEMA_DO_LABORATORIO)]).toEqual([[true, true], [false, false]])
  })

  it('(11) L7 (PER): em 20 lutas com o mapa, a Sentinela do Bastião dispara quando o espadachim foge de perto, e o Atacar fora da vez sai nele', () => {
    let disparou = 0
    let bateu = 0
    for (let semente = 1; semente <= 20; semente += 1) {
      const escolhas: EscolhaDaVaga[] = [{ ficha: bastiaoSentinela.ficha, lado: 'a' }, { ficha: lutador('Frágil', 150), lado: 'a' }, { ficha: lutador('Espadachim', 400, 150), lado: 'b' }]
      // O espadachim começa colado no Bastião, e a Frágil (o alvo mais fraco) está longe: para chegar nela, ele foge de perto.
      const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 5, row: 4 }, treino_tok_a2: { col: 11, row: 4 }, treino_tok_b1: { col: 4, row: 4 } }
      const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente, opcoes: COM_MAPA }), posicoes)
      let deOportunidade = false
      for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
        // Só a ação da Sentinela conta (o 20 natural da reação também dá um contra-ataque ao Bastião).
        const daSentinela = new Set((luta.cena().turnos.contras ?? []).filter((contra) => contra.origem === 'Sentinela').map((contra) => contra.golpeId))
        const passo = luta.passo()
        if (passo === null) break
        if (passo.tipo === 'agir' && 'contraDe' in passo.pedido && passo.pedido.contraDe !== undefined && daSentinela.has(passo.pedido.contraDe)) deOportunidade = true
      }
      const registro = luta.cena().registro.map((linha) => linha.texto)
      if (registro.some((texto) => texto.includes('Sentinela (Inimigo sai de perto (até 1 casa))'))) disparou += 1
      if (deOportunidade) bateu += 1
    }
    expect([disparou > 0, bateu > 0, bateu <= disparou]).toEqual([true, true, true])
  })

  it('(12) L8 (SAL): com o mapa, o Ricochete salta do alvo para o inimigo a 2 casas dele (a metade) e não para o que está longe', () => {
    // O tiro que não erra (sem a reação do robô no meio): 40 no alvo, 20 no salto; o 2º salto não acha ninguém a até 3 casas.
    const base = lutador('Atiradora', 600)
    const ricocheteCerto = tecnica('Ricochete', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 2 } } } }) }
    })
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [ricocheteCerto]), lado: 'a' }, { ficha: lutador('Inimigo Um', 900), lado: 'b' }, { ficha: lutador('Inimigo Dois', 900), lado: 'b' }, { ficha: lutador('Longe', 900), lado: 'b' }]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 }, treino_tok_b2: { col: 10, row: 3 }, treino_tok_b3: { col: 8, row: 9 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    expect(vez.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === ricocheteCerto.id)).toBe(true)
    const perdas = ['Inimigo Um', 'Inimigo Dois'].map((nome) => 900 - hpDe(luta, nome)).sort((a, b) => a - b)
    expect([perdas, 900 - hpDe(luta, 'Longe')]).toEqual([[20, 40], 0])
  })

  it('(12b) L8c: com "quem usa escolhe" ligado, o robô pede sem escolher (sem saltos no pedido) e o salto vai para o mais perto, igual ao (12)', () => {
    const base = lutador('Atiradora', 600)
    const ricocheteEscolhido = tecnica('Ricochete', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 2, escolhe: true } } } }) }
    })
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [ricocheteEscolhido]), lado: 'a' }, { ficha: lutador('Inimigo Um', 900), lado: 'b' }, { ficha: lutador('Inimigo Dois', 900), lado: 'b' }, { ficha: lutador('Longe', 900), lado: 'b' }]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 }, treino_tok_b2: { col: 10, row: 3 }, treino_tok_b3: { col: 8, row: 9 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const doRicochete = vez.flatMap((passo) => (passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === ricocheteEscolhido.id ? [passo.pedido] : []))
    const perdas = ['Inimigo Um', 'Inimigo Dois'].map((nome) => 900 - hpDe(luta, nome)).sort((a, b) => a - b)
    expect([doRicochete.length > 0, doRicochete.every((pedido) => pedido.saltos === undefined), perdas, 900 - hpDe(luta, 'Longe')]).toEqual([true, true, [20, 40], 0])
  })

  it('(13) L8 (ARM): com o mapa, o robô não pisa na armadilha que vê em volta do Saco; a escondida ele não vê, pisa e ela dispara', () => {
    // B10i (bloco 17): a parede à vista é a opção `pisaNaArmadilha` desligada; ligada, roboDoTerreno.b10i.test.ts (1).
    const PAREDE_A_VISTA: OpcoesDoRobo = { ...COM_MAPA, pisaNaArmadilha: false }
    /** A 1ª vez do espadachim com a armadilha do Saco (60, 1 disparo) nas 8 casas em volta dele: quanto ele perdeu, se bateu e quantas zonas ficaram. */
    const vez = (escondida: boolean): [number, boolean, number] => {
      const escolhas: EscolhaDaVaga[] = [{ ficha: lutador('Espadachim', 400, 400), lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]
      const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: PAREDE_A_VISTA }).gravar()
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
        armadilha: { quem: 'inimigos', dano: 60, disparos: 1, escondida },
      }
      gravada.cena = { ...gravada.cena, turnos: { ...gravada.cena.turnos, zonas: [armadilha] } }
      const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, PAREDE_A_VISTA)
      const passos = primeiraVez(luta, 'treino_tok_a1')
      return [400 - hpDe(luta, 'Espadachim'), passos.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar'), (luta.cena().turnos.zonas ?? []).length]
    }
    // À vista: ele não para em volta do Saco (nem bate) e a armadilha fica. Escondida: cola, toma os 60, ela some e ele bate.
    expect([vez(false), vez(true)]).toEqual([[0, false, 1], [60, true, 0]])
  })

  it('(13b) L8d: o robô que entra andando na zona com pega COM teste testa uma vez e fica com a condição', () => {
    const escolhas: EscolhaDaVaga[] = [{ ficha: lutador('Espadachim', 400, 400), lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]
    const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }).gravar()
    gravada.posicoes = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 } }
    // A névoa do Saco nas 8 casas em volta dele (sem armadilha): Lento por 2 turnos, Agilidade CD 99 (quem entra sempre falha).
    const nevoa: ZonaDaBatalha = {
      id: 'zona_nevoa',
      nome: 'Névoa do Saco',
      donoTokenId: 'treino_tok_b1',
      donoPersonagemId: null,
      forma: { tipo: 'raio', casas: 1 },
      longe: false,
      origem: { col: 8, row: 3, tamanho: 1 },
      direcao: 'norte',
      ateRodada: 99,
      pegas: [{ quem: 'inimigos', selo: { nome: 'Lento', turnos: 2 }, teste: { atributoId: 'agilidade', cd: { tipo: 'fixa', cd: 99 } } }],
      dentro: [],
    }
    gravada.cena = { ...gravada.cena, turnos: { ...gravada.cena.turnos, zonas: [nevoa] } }
    const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA)
    const passos = primeiraVez(luta, 'treino_tok_a1')
    const testes = luta.cena().registro.filter((linha) => linha.texto.includes('na zona (Névoa do Saco)'))
    const lentos = (luta.cena().turnos.selos ?? []).filter((selo) => selo.tokenId === 'treino_tok_a1' && selo.nome === 'Lento')
    // Ele cola no Saco (entra na névoa), bate, e o teste da entrada sai uma vez só, com o Lento.
    expect([passos.some((passo) => passo.tipo === 'andar'), testes.length, lentos.length]).toEqual([true, 1, 1])
  })
})

/** O 1º pedido de técnica `cartaoId` na 1ª vez de a1, com os alvos e onde a área cai. */
function pedidoDaTecnica(luta: LutaEmAndamento, cartaoId: string): { alvos: string[]; direcao?: string; ponto?: CasaDoTreino; andou: boolean } | null {
  const vez = primeiraVez(luta, 'treino_tok_a1')
  const achado = vez.find((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === cartaoId)
  if (achado?.tipo !== 'agir' || achado.pedido.tipo !== 'habilidade') return null
  const { alvos, direcao, ponto } = achado.pedido
  return { alvos: alvos.map((alvo) => alvo.tokenId), ...(direcao === undefined ? {} : { direcao }), ...(ponto === undefined ? {} : { ponto }), andou: vez.some((passo) => passo.tipo === 'andar') }
}

describe('B10 (robô do mapa, a Esperta): troca, Resgate, Muralha, saltos e armadilha', () => {
  /** A Ferida (200 de 600) colada no Inimigo, longe de a1 (a 5 casas); a1 inteira e de rank 1. */
  const naFrente: PosicoesDaLuta = { treino_tok_a1: { col: 1, row: 3 }, treino_tok_a2: { col: 6, row: 3 }, treino_tok_b1: { col: 7, row: 3 } }
  const ferida = (): Personagem => {
    const base = lutador('Ferida', 600)
    return { ...base, recursos: { ...base.recursos, hp: 200 } }
  }

  it('(14) L7c (k1): troca de lugar com a aliada abaixo da metade colada no inimigo (não em si mesma)', () => {
    const base = lutador('Trocadora', 600)
    const troca = substituicao(base)
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [troca]), lado: 'a' }, { ficha: ferida(), lado: 'a' }, { ficha: lutador('Inimigo', 9000), lado: 'b' }]
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), naFrente)
    expect(pedidoDaTecnica(luta, troca.id)?.alvos).toEqual(['treino_tok_a2'])
  })

  it('(15) L7c (k2): o Resgate puxa a aliada abaixo da metade colada no inimigo (não a si mesma)', () => {
    const base = lutador('Resgatadora', 600)
    const puxa = resgate(base)
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [puxa]), lado: 'a' }, { ficha: ferida(), lado: 'a' }, { ficha: lutador('Inimigo', 9000), lado: 'b' }]
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), naFrente)
    expect(pedidoDaTecnica(luta, puxa.id)?.alvos).toEqual(['treino_tok_a2'])
  })

  it('(16) L7c (k3): ergue a Muralha na direção do inimigo de alcance curto (a linha de 3 para o leste, entre os dois)', () => {
    const base = lutador('Geomante', 600)
    const pedra = tecnica('Pedrada', base, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 6 }, dano: comDano(golpe, 25) }))
    const parede = muralha(base, 'Muralha de Pedra', 'passagem')
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [pedra, parede]), lado: 'a' }, { ficha: lutador('Brutamontes', 9000), lado: 'b' }]
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 7, row: 3 } })
    expect(pedidoDaTecnica(luta, parede.id)).toMatchObject({ alvos: [], direcao: 'leste' })
  })

  it('(17) L8a (c): o Ricochete vai no inimigo colado em outro (40 + 20 do salto) e não no mais ferido sozinho (40)', () => {
    const base = lutador('Atiradora', 600)
    const ricochete = tecnica('Ricochete', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 2 } } } }) }
    })
    const isolado = lutador('Isolado', 900)
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [ricochete]), lado: 'a' },
      // O Isolado é o mais ferido (o alvo que o app sugere); o Um e o Dois, colados, longe dele.
      { ficha: { ...isolado, recursos: { ...isolado.recursos, hp: 800 } }, lado: 'b' },
      { ficha: lutador('Um', 900), lado: 'b' },
      { ficha: lutador('Dois', 900), lado: 'b' },
    ]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 2, row: 7 }, treino_tok_b2: { col: 9, row: 0 }, treino_tok_b3: { col: 10, row: 0 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    expect(['treino_tok_b2', 'treino_tok_b3']).toContain(pedidoDaTecnica(luta, ricochete.id)?.alvos[0])
  })

  it('(18) L8b (a): sem inimigo no alcance, a Runa cai no caminho do inimigo mais perto, na frente dele, e a ficha não anda', () => {
    const base = lutador('Runista', 600)
    const runa = runaExplosiva(base)
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [runa]), lado: 'a' }, { ficha: lutador('Bruto', 9000), lado: 'b' }]
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), { treino_tok_a1: { col: 1, row: 3 }, treino_tok_b1: { col: 11, row: 3 } })
    const pedido = pedidoDaTecnica(luta, runa.id)
    const ponto = pedido?.ponto ?? null
    // A Runa alcança até 6 casas: o centro na linha 3 (o caminho reto do Bruto), entre os dois, e nenhum andar antes.
    expect([ponto?.row, ponto !== null && ponto.col > 2 && ponto.col <= 7, pedido?.andou]).toEqual([3, true, false])
  })
})

describe('B10b (o que o laboratório mandou): o salto escolhido pelo que rende', () => {
  it('(19) L8c (d): com "quem usa escolhe", a Esperta manda o salto no Quase Caído (cai com os 20) e não no colado de 900', () => {
    const base = lutador('Atiradora', 600)
    const ricochete = tecnica('Ricochete Guiado', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1, escolhe: true } } } }) }
    })
    const quase = lutador('Quase Caído', 900)
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [ricochete]), lado: 'a' },
      { ficha: lutador('Um', 900), lado: 'b' },
      { ficha: lutador('Dois', 900), lado: 'b' },
      // Fora do alcance de quem usa (9 casas), a 3 casas do Um e do Dois: só o salto o pega.
      { ficha: { ...quase, recursos: { ...quase.recursos, hp: 15 } }, lado: 'b' },
    ]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 3 }, treino_tok_b2: { col: 8, row: 4 }, treino_tok_b3: { col: 11, row: 3 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const pedido = vez.flatMap((passo) => (passo.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === ricochete.id ? [passo.pedido] : []))[0]
    for (let passos = 0; passos < PASSOS_MAX && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
    expect([pedido?.saltos, hpDe(luta, 'Quase Caído') <= 0]).toEqual([['treino_tok_b3'], true])
  })

  it('(22) L8f ("Ficou da L8e" (d)): o item que salta com "quem usa escolhe" (a Pedra Guiada) leva os mesmos saltos no pedido "item"', () => {
    const base = lutador('Atiradora', 600)
    const ricochete = tecnica('Ricochete Guiado', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1, escolhe: true } } } }) }
    })
    const pecas = paraJson(ricochete.mecanica)
    if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Ricochete Guiado não virou peças')
    const pedra: CarriedItem = { id: 'vaga_pedra_guiada', nome: 'Pedra Guiada', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
    const quase = lutador('Quase Caído', 900)
    const fragil = lutador('Frágil', 900)
    // O 1º alvo vai no Quase Caído pelo abate, que vem antes dos saltos (desde a B10g (h) `temSalto` lê também os itens): (30, cai com
    // os 40). Dali o motor saltaria no Dois, colado (900); a Esperta manda o salto no Frágil, a 3 casas, que cai com os 20.
    const escolhas: EscolhaDaVaga[] = [
      { ficha: { ...base, mochila: [pedra] }, lado: 'a' },
      { ficha: lutador('Um', 900), lado: 'b' },
      { ficha: lutador('Dois', 900), lado: 'b' },
      { ficha: { ...quase, recursos: { ...quase.recursos, hp: 30 } }, lado: 'b' },
      { ficha: { ...fragil, recursos: { ...fragil.recursos, hp: 15 } }, lado: 'b' },
    ]
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 8, row: 4 }, treino_tok_b2: { col: 12, row: 4 }, treino_tok_b3: { col: 11, row: 3 }, treino_tok_b4: { col: 14, row: 3 } }
    const luta = retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const pedido = vez.flatMap((passo) => (passo.tipo === 'agir' && passo.pedido.tipo === 'item' && passo.pedido.vagaId === pedra.id ? [passo.pedido] : []))[0]
    for (let passos = 0; passos < PASSOS_MAX && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
    expect([pedido?.alvos.map((alvo) => alvo.tokenId), pedido?.saltos, hpDe(luta, 'Quase Caído') <= 0, hpDe(luta, 'Frágil') <= 0]).toEqual([['treino_tok_b3'], ['treino_tok_b4'], true, true])
  })
})

describe('B10e ("Ficou da B10c" (c)): o 1º alvo pelos saltos pesa o que o salto rende de fato', () => {
  it('(20) o salto no Intangível vale 0 para a Esperta: o Ricochete fica no Isolado (40) e não vai no Um (40 + 20 que o Fantasma não toma)', () => {
    const base = lutador('Atiradora', 600)
    const ricochete = tecnica('Ricochete Guiado', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1, escolhe: true } } } }) }
    })
    const isolado = lutador('Isolado', 900)
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [ricochete]), lado: 'a' },
      // O Isolado é o mais ferido (o alvo que o app sugere), sozinho; o Um tem o Fantasma (Intangível) colado: o único salto.
      { ficha: { ...isolado, recursos: { ...isolado.recursos, hp: 800 } }, lado: 'b' },
      { ficha: lutador('Um', 900), lado: 'b' },
      { ficha: lutador('Fantasma', 900), lado: 'b' },
    ]
    const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }).gravar()
    gravada.posicoes = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 2, row: 7 }, treino_tok_b2: { col: 8, row: 3 }, treino_tok_b3: { col: 8, row: 4 } }
    const intangivel: SeloDaBatalha = { id: 'selo_fantasma', tokenId: 'treino_tok_b3', nome: 'Intangível', turnos: 9, total: 9 }
    gravada.cena = { ...gravada.cena, turnos: { ...gravada.cena.turnos, selos: [...(gravada.cena.turnos.selos ?? []), intangivel] } }
    const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA)
    expect(pedidoDaTecnica(luta, ricochete.id)?.alvos[0]).toBe('treino_tok_b1')
  })

  it('(21) L7f (MOV): o Passo de Tração com o "há metal ali?" vai à casa colada no inimigo Metálico; sem metal, a regra recusa e o robô não o usa', () => {
    // Rank 1 (anda 1 casa): o Atacar desarmado não chega; o Passo (Ação de Movimento) vai pelo chão a até 3 casas (o alcance da mira, como no kit).
    const base = lutador('Puxador', 600)
    const passo = tecnica('Passo de Tração', base, (golpe) => ({ ...golpe, acao: 'movimento', custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 1, centro: 'ponto' }, alcance: 3 }, teste: { tipo: 'naoErra' }, dano: undefined, efeitos: [{ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 3, ate: 'casa', pelo: 'chao', metal: true }] }))
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 6, row: 3 } }
    const vezCom = (inimigo: Personagem): PassoDaLuta[] => {
      const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [passo]), lado: 'a' }, { ficha: inimigo, lado: 'b' }]
      return primeiraVez(retomarComAs(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }), posicoes), 'treino_tok_a1')
    }
    const pontoDoPasso = (vez: PassoDaLuta[]): { col: number; row: number } | null => {
      const usou = vez.find((item) => item.tipo === 'agir' && item.pedido.tipo === 'habilidade' && item.pedido.cartaoId === passo.id)
      return usou?.tipo === 'agir' && usou.pedido.tipo === 'habilidade' ? (usou.pedido.ponto ?? null) : null
    }
    const comMetal = pontoDoPasso(vezCom({ ...lutador('Metálico', 9000), etiquetas: ['Metálico'] }))
    const semMetal = pontoDoPasso(vezCom(lutador('Pedra', 9000)))
    // Colada no inimigo da casa (6, 3): a distância do xadrez 1.
    const colada = comMetal === null ? null : Math.max(Math.abs(comMetal.col - 6), Math.abs(comMetal.row - 3))
    expect([colada, semMetal]).toEqual([1, null])
  })

  it('(24) L7h (MOV): com a grade de ferro no mapa (objeto Metálico) e o inimigo sem metal, o Passo de Tração vai à casa colada na grade de onde o soco alcança', () => {
    const base = lutador('Puxador', 600)
    const passo = tecnica('Passo de Tração', base, (golpe) => ({ ...golpe, acao: 'movimento', custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 1, centro: 'ponto' }, alcance: 3 }, teste: { tipo: 'naoErra' }, dano: undefined, efeitos: [{ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 3, ate: 'casa', pelo: 'chao', metal: true }] }))
    const escolhas: EscolhaDaVaga[] = [{ ficha: comAs(base, [passo]), lado: 'a' }, { ficha: lutador('Pedra', 9000), lado: 'b' }]
    const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }).gravar()
    // A Pedra na casa (6, 3); a grade de ferro na (6, 5). A casa colada na Pedra mais perto de quem usa, (5, 2), fica longe da
    // grade (o host recusa); a (5, 4) é colada na Pedra e na grade.
    gravada.posicoes = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 6, row: 3 } }
    gravada.metal = [{ col: 6, row: 5 }]
    const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA)
    expect(luta.gravar().metal).toEqual([{ col: 6, row: 5 }])
    const usou = primeiraVez(luta, 'treino_tok_a1').find((item) => item.tipo === 'agir' && item.pedido.tipo === 'habilidade' && item.pedido.cartaoId === passo.id)
    expect(usou?.tipo === 'agir' && usou.pedido.tipo === 'habilidade' ? (usou.pedido.ponto ?? null) : null).toEqual({ col: 5, row: 4 })
  })
})

describe('B10f ("Ficou da B10e" (c)): o empate de distância no salto pela ordem das cartas', () => {
  it('(23) dois a 2 casas do Um: o motor salta no 1º das cartas (20), não no Intangível mais ferido; a Esperta vai no Um (40 + 20), não no Isolado (40)', () => {
    const base = lutador('Atiradora', 600, 90)
    const ricochete = tecnica('Ricochete', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1 } } } }) }
    })
    const comVida = (ficha: Personagem, hp: number): Personagem => ({ ...ficha, recursos: { ...ficha.recursos, hp } })
    const escolhas = (vidaDoB3: number, vidaDoB4: number): EscolhaDaVaga[] => [
      { ficha: comAs(base, [ricochete]), lado: 'a' },
      // O Isolado é o mais ferido (o alvo que o app sugere), sozinho; o b3 e o b4 ficam longe de quem usa (9 casas), a 2 do Um.
      { ficha: comVida(lutador('Isolado', 900), 800), lado: 'b' },
      { ficha: lutador('Um', 900), lado: 'b' },
      { ficha: comVida(lutador('Três', 900), vidaDoB3), lado: 'b' },
      { ficha: comVida(lutador('Quatro', 900), vidaDoB4), lado: 'b' },
    ]
    const ordemDoB3EDoB4 = (luta: LutaEmAndamento): string[] => luta.cena().turnos.cartas.flatMap((carta) => (carta.tokenId === 'treino_tok_b3' || carta.tokenId === 'treino_tok_b4' ? [carta.tokenId] : []))
    // A ordem das cartas sai da semente; o que vem DEPOIS nas cartas fica mais ferido (o robô o põe antes) e Intangível.
    const ordem = ordemDoB3EDoB4(comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas(900, 900)), semente: SEMENTE, opcoes: COM_MAPA }))
    const depois = ordem[1] ?? '?'
    const comecada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(depois === 'treino_tok_b3' ? escolhas(850, 900) : escolhas(900, 850)), semente: SEMENTE, opcoes: COM_MAPA })
    const gravada = comecada.gravar()
    gravada.posicoes = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 2, row: 7 }, treino_tok_b2: { col: 9, row: 3 }, treino_tok_b3: { col: 11, row: 1 }, treino_tok_b4: { col: 11, row: 5 } }
    const intangivel: SeloDaBatalha = { id: 'selo_intangivel', tokenId: depois, nome: 'Intangível', turnos: 9, total: 9 }
    gravada.cena = { ...gravada.cena, turnos: { ...gravada.cena.turnos, selos: [...(gravada.cena.turnos.selos ?? []), intangivel] } }
    const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA)
    expect([ordemDoB3EDoB4(comecada), pedidoDaTecnica(luta, ricochete.id)?.alvos[0]]).toEqual([ordem, 'treino_tok_b2'])
  })
})
