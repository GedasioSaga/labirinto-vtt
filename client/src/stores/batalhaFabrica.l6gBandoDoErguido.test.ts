// @vitest-environment node
/**
 * L6g DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6f" (a)): a opção "Entra no bando
 * de quem ergueu" da peça Reviver. Desligada, o erguido segue na carta própria (do lado de quem pôs, como antes da L6f);
 * com as casas, entra no bando andando esse número por vez. Pela store do app sobre a mesa em memória do treino, com o
 * Erguer montado pelo editor (`cartaoComAMecanica`, que grava a versão e relê a peça).
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import type { BandoDoErguido } from '../lib/batalha/mecanica/modelo'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { brakka, comAs, ERGUIDO, morvath, rosa, SISTEMA_DO_LABORATORIO, tecnica, yume } from '../lib/laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena } from './batalhaFabrica'

const CENA = 'cena_da_l6g'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const brakkaCaido: Personagem = { ...brakka.ficha, recursos: { ...brakka.ficha.recursos, hp: 0 } }

/** O Erguer do Morvath (o da persona) com o "Entra no bando de quem ergueu" da peça Reviver trocado. */
function erguerCom(bando: BandoDoErguido): CartaoDaFicha {
  return tecnica('Erguer', morvath.ficha, (reviver) => ({
    ...reviver,
    custos: [],
    alvo: { ...reviver.alvo, quem: 'inimigos', alcance: 12 },
    efeitos: [...reviver.efeitos.map((efeito) => (efeito.tipo === 'reviver' ? { ...efeito, bando } : efeito)), { tipo: 'selo', nome: ERGUIDO.nome, duracao: 'ateTirar', propria: ERGUIDO }],
  }), 'reviver')
}

/** Liga a luta (Yume e Morvath contra a Rosa e o Brakka caído), passa até a vez do Morvath e ergue o Brakka. */
function erguerOBrakka(erguer: CartaoDaFicha): () => BatalhaDaCena {
  const lutadores = lutadoresDe([
    { ficha: yume.ficha, lado: 'a' },
    { ficha: comAs(morvath.ficha, [erguer]), lado: 'a' },
    { ficha: rosa.ficha, lado: 'b' },
    { ficha: brakkaCaido, lado: 'b' },
  ])
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadores)
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const brakkaTok = cena().turnos.cartas.find((carta) => carta.nome === 'Brakka')?.tokenId
  if (brakkaTok === undefined) throw new Error('sem a carta do Brakka')
  for (let i = 0; i < 8; i += 1) {
    const { turnos } = cena()
    const vez = { cartaId: turnos.vez ?? '', rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === 'Morvath') {
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: erguer.id, armaId: null, alvos: [{ tokenId: brakkaTok, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
      expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
      return cena
    }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error('a vez do Morvath não chegou')
}

const nomesDaOrdem = (cena: () => BatalhaDaCena): string[] => cena().turnos.cartas.map((carta) => carta.nome ?? carta.id)

describe('L6g: o "Entra no bando de quem ergueu" da peça Reviver', () => {
  it('desligada, o Brakka erguido fica na carta própria, com o selo e sem a marca; ninguém entra no bando do Morvath', () => {
    const cena = erguerOBrakka(erguerCom(false))
    expect(nomesDaOrdem(cena)).toContain('Brakka')
    expect(nomesDaOrdem(cena)).not.toContain('Bando de Morvath')
    expect(cena().turnos.invocados ?? []).toEqual([])
    const selo = (cena().turnos.selos ?? []).find((candidato) => candidato.nome === ERGUIDO.nome)
    expect(selo?.erguido).toBeUndefined()
  })

  it('com 3 casas, o Brakka entra no bando do Morvath andando 3 por vez (não o limite da carta dele)', () => {
    const cena = erguerOBrakka(erguerCom({ casas: 3 }))
    expect(nomesDaOrdem(cena)).not.toContain('Brakka')
    expect((cena().turnos.invocados ?? []).map((invocado) => [invocado.nome, invocado.blocos])).toEqual([['Brakka', 3]])
  })
})
