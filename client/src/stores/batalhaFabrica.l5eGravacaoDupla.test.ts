// @vitest-environment node
/**
 * L5e DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou da L5d" (h), somado pela T0): a
 * gravação dupla. O "Ao acertar" do item põe 2 pilhas da Toxina NA FICHA, que estoura na hora (`estourosNaFicha`) e tira
 * 30 de vida pelo `mexerNaFicha` do `itemNoAcerto`. Depois, o que o assinante da mesa da aventura faz a cada ficha gravada
 * (`ponteDasCondicoes.ts`: o espelho das pastilhas e as auras da cena) roda de novo, e nada muda outra vez: a vida cai uma
 * vez só, o registro e os selos ficam iguais; o Desfazer da linha volta uma vez só, e o assinante não traz nada de volta.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import { condicoesDe } from '../lib/condicoes/naFicha'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { bastiao, brakka, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import { numeroDaFicha } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type TokenDaVaga } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria, Token } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena } from './batalhaFabrica'

const CENA = 'cena_da_gravacao_dupla'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DANO_DA_TOXINA = 30

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

/** A Toxina: o Envenenado que, ao chegar a 2 pilhas, tira 30 de vida e some. */
const TOXINA_QUE_FERE: CondicaoPropria | null = lerCondicaoPropria({
  id: 'lab_cond_toxina_l5e',
  nome: 'Toxina Cumulativa',
  cor: ENVENENADO.cor,
  simbolo: ENVENENADO.simbolo,
  tipo: ENVENENADO.tipo,
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: 2, pecas: [{ tipo: 'dano', valor: DANO_DA_TOXINA }] } }],
  prazo: { ...ENVENENADO.prazo, n: 10 },
  saidas: [],
})

function batalha(toxina: CondicaoPropria) {
  const base = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: brakka.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]), undefined, false, [toxina])
  // O mapa da cena (a mesa da aventura tem): o espelho das pastilhas lê a ficha do token.
  const fichaDaVaga = (vaga: TokenDaVaga): Token => ({ id: vaga.id, characterId: vaga.characterId, name: vaga.name, x: vaga.col * 50 + 25, y: vaga.row * 50 + 25, size: 1, image: null })
  const mapa = new Map<string, Token>(base.tokens().map((vaga) => [vaga.id, fichaDaVaga(vaga)]))
  // A mesa da aventura guarda a condição NA FICHA (`condicoesCriadas`); sem ela, o "Ao acertar" vira selo só da batalha.
  const mesa: MesaDaBatalha = {
    ...base,
    condicoesCriadas: (): readonly CondicaoPropria[] => [toxina],
    fichaDaCena: (_sceneKey, tokenId) => mapa.get(tokenId) ?? null,
    mudarFichaDaCena: (_sceneKey, tokenId, mudar) => {
      const atual = mapa.get(tokenId)
      if (atual !== undefined) mapa.set(tokenId, mudar(atual))
    },
  }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = base.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const brakkaAgora = () => {
    const achado = base.personagens().find((personagem) => personagem.nome === 'Brakka')
    if (achado === undefined) throw new Error('sem o Brakka')
    return achado
  }
  return { loja, mesa: base, cena, brakkaAgora }
}

describe('L5e (h): a gravação dupla do estouro na ficha', () => {
  it('o "Ao acertar" que estoura a Toxina na ficha tira a vida uma vez; o assinante da mesa não grava de novo; o Desfazer volta uma vez', () => {
    if (TOXINA_QUE_FERE === null) throw new Error('a Toxina não leu')
    const { loja, mesa, cena, brakkaAgora } = batalha(TOXINA_QUE_FERE)
    for (let i = 0; i < 4 && cena().turnos.cartas.find((carta) => carta.id === cena().turnos.vez)?.nome !== 'Bastião'; i += 1) {
      const { turnos } = cena()
      expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    }
    const doBrakka = cena().turnos.cartas.find((carta) => carta.nome === 'Brakka')?.tokenId ?? ''
    const golpe = Object.values(mesa.personagens().find((personagem) => personagem.nome === 'Bastião')?.abas ?? {}).flat().find((cartao) => cartao.nome === 'Golpe de Escudo')
    if (golpe === undefined) throw new Error('sem o Golpe de Escudo')
    const vida = () => numeroDaFicha(brakkaAgora().recursos, 'hp')
    const { turnos } = cena()
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: golpe.id, armaId: null, alvos: [{ tokenId: doBrakka, dano: 40 }], surpresa: false, perfurante: false, custo: null, acao: null }
    expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada }, pedido)).toBe(true)
    // O golpe do teste ganha o "Ao acertar" de uma Adaga Tóxica (a arma da mochila não entra na persona): 2 pilhas da Toxina.
    const esperando = cena().turnos.golpes?.find((candidato) => candidato.alvos.some((pego) => pego.tokenId === doBrakka))
    if (esperando === undefined) throw new Error('o golpe não esperou a reação')
    const comItem = (cena().turnos.golpes ?? []).map((candidato) => (candidato.id === esperando.id ? { ...candidato, aoAcertar: { condicoes: [{ nome: 'Toxina Cumulativa', duracao: 10, pilhas: 2 }], origem: 'Adaga Tóxica' } } : candidato))
    loja.setState({ cenas: { ...loja.getState().cenas, [CENA]: { ...cena(), turnos: { ...cena().turnos, golpes: comItem } } } })
    const vidaAntes = vida()
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: doBrakka })).toBe(true)
    const linha = [...cena().registro].reverse().find((candidata) => candidata.desfeita === undefined)
    expect(linha?.texto).toContain('Toxina Cumulativa de Brakka disparou')
    const vidaDepois = vida()
    const fotoDepois = { registro: cena().registro.length, selos: cena().turnos.selos, condicoes: condicoesDe(brakkaAgora()) }
    // O que o assinante da mesa da aventura faz depois de cada ficha gravada (`ponteDasCondicoes.ts`, na microtarefa).
    loja.getState().espelharPastilhas(CENA)
    loja.getState().recalcularAuras(CENA)
    expect(vida()).toBe(vidaDepois)
    expect(vidaAntes - vidaDepois).toBe(40 + DANO_DA_TOXINA)
    expect({ registro: cena().registro.length, selos: cena().turnos.selos, condicoes: condicoesDe(brakkaAgora()) }).toEqual(fotoDepois)
    if (linha === undefined) throw new Error('sem a linha do golpe')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    loja.getState().espelharPastilhas(CENA)
    loja.getState().recalcularAuras(CENA)
    expect(vida()).toBe(vidaAntes)
    expect(condicoesDe(brakkaAgora())).toEqual([])
  })
})
