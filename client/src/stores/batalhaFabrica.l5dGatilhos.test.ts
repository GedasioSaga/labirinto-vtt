// @vitest-environment node
/**
 * L5d DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou da L5c" (c)): pela store do app sobre a
 * mesa em memória do treino. A sobra da AGR nº 2 (o Efeito na vez pelo atributo de QUEM PÔS na condição que o gatilho da
 * vez põe: quem pôs é quem pôs a que disparou), a linha 81 do rework das habilidades (o lembrete do gatilho que pergunta
 * entra no registro, junto da linha que o provocou, e sai com o Desfazer dela) e o estouro das pilhas NA HORA na pega com
 * teste da zona ("Ficou da L5b" (a)) e na ficha pelo "Ao acertar" do item ("Ficou da L5b" (b)).
 */
import { describe, expect, it } from 'vitest'
import { valorDoRank } from '../lib/ajusteDaFicha'
import type { PedidoDeAcao, ZonaDaBatalha } from '../lib/batalha/combate'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import { condicaoDoCatalogo } from '../lib/condicoes/catalogo'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import { condicoesDe } from '../lib/condicoes/naFicha'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { porCondicoesDoAcerto } from './batalha/condicoesNaFicha'
import { bastiao, brakka, comAs, kael, passivaComGatilho, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import type { Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_l5d'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const VEZES_A_FORCA = 2

function lida(cru: Record<string, unknown>): CondicaoPropria {
  const propria = lerCondicaoPropria(cru)
  if (propria === null) throw new Error(`a condição ${String(cru.nome)} não leu`)
  return propria
}

/** A Garra: no começo de cada vez, perde vida igual à Força de quem pôs ×2 (a peça do Agarrão completo). */
const GARRA = lida({
  id: 'lab_cond_garra',
  nome: 'Garra',
  cor: '#8a4b2f',
  simbolo: 'gota',
  tipo: 'negativa',
  pecas: [{ tipo: 'vez', quando: 'comeco', faz: 'tira', v: VEZES_A_FORCA, conta: 'atributo', atr: 'forca', recurso: 'vida' }],
  prazo: { modo: 'turnos', n: 3, deNovo: 'renova' },
  saidas: [],
})

/** A Pegada: depois de 1 turno, põe a Garra e some (o "Põe condição" do gatilho da vez). */
const PEGADA = lida({
  id: 'lab_cond_pegada',
  nome: 'Pegada',
  cor: '#6a5a3c',
  simbolo: 'gota',
  tipo: 'negativa',
  pecas: [{ tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pecas: [{ tipo: 'condicao', nome: 'Garra', duracao: 3 }] } }],
  prazo: { modo: 'turnos', n: 5, deNovo: 'renova' },
  saidas: [],
})

function batalha(lutadores: readonly { ficha: Personagem; lado: 'a' | 'b' }[], criadas: readonly CondicaoPropria[] = []): { loja: LojaDaBatalha; mesa: MesaEmMemoria; cena: () => BatalhaDaCena } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe(lutadores), undefined, false, criadas)
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  return { loja, mesa, cena }
}

function passarAVez(loja: LojaDaBatalha, cena: () => BatalhaDaCena): void {
  const { turnos } = cena()
  expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
}

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

/** A Toxina: o Envenenado (soma pilha) que, ao chegar a 2 pilhas, paralisa e some. */
const TOXINA = lida({
  id: 'lab_cond_toxina_l5d',
  nome: 'Toxina Cumulativa',
  cor: ENVENENADO.cor,
  simbolo: ENVENENADO.simbolo,
  tipo: ENVENENADO.tipo,
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: 2, pecas: [{ tipo: 'condicao', nome: 'Paralisado', duracao: 1 }] } }],
  prazo: { ...ENVENENADO.prazo, n: 10 },
  saidas: [],
})

describe('L5d: o resto dos gatilhos', () => {
  it('"Ficou da L5b" (b): o "Ao acertar" do item que põe 2 pilhas da Toxina NA FICHA estoura na hora: Paralisado na ficha e a Toxina sai', () => {
    const emMemoria = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: brakka.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]))
    const mesa: MesaDaBatalha = { ...emMemoria, condicoesCriadas: (): readonly CondicaoPropria[] => [TOXINA] }
    const bastiaoAgora = () => emMemoria.personagens().find((personagem) => personagem.nome === 'Bastião')
    const doBastiao = bastiaoAgora()
    if (doBastiao === undefined) throw new Error('sem o Bastião')
    const feito = porCondicoesDoAcerto(mesa, doBastiao.id, { condicoes: [{ nome: 'Toxina Cumulativa', duracao: 10, pilhas: 2 }], origem: 'Adaga Tóxica' })
    const nomes = condicoesDe(bastiaoAgora() ?? doBastiao).map((condicao) => condicaoDoCatalogo(condicao.condId, [TOXINA])?.nome)
    expect(nomes).toEqual(['Paralisado'])
    expect(feito?.disparos.map((disparo) => ({ nome: disparo.nome, saiu: disparo.saiu }))).toEqual([{ nome: 'Toxina Cumulativa', saiu: true }])
  })

  it('"Ficou da L5b" (a): a pega COM teste da zona que entra com 2 pilhas da Toxina estoura na hora: Paralisado, e a Toxina sai', () => {
    const emMemoria = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: brakka.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]), undefined, false, [TOXINA])
    const nomeDoToken = new Map(emMemoria.tokens().map((token) => [token.id, token.name]))
    const colunas: Readonly<Record<string, number>> = { Brakka: 0, Bastião: 1 }
    const mesa: MesaDaBatalha = { ...emMemoria, posicaoDoToken: (_cena, tokenId) => ({ casa: { col: colunas[nomeDoToken.get(tokenId) ?? ''] ?? 9, row: 0 }, direcao: null }) }
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = emMemoria.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, emMemoria.personagens(), emMemoria.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const cena = (): BatalhaDaCena => {
      const atual = loja.getState().cenas[CENA]
      if (atual === undefined) throw new Error('a batalha não ligou')
      return atual
    }
    const carta = (nome: string) => cena().turnos.cartas.find((candidata) => candidata.nome === nome)
    const doBrakka = carta('Brakka')
    const doBastiao = carta('Bastião')
    if (doBrakka === undefined || doBastiao === undefined) throw new Error('sem as cartas')
    // A zona do Brakka em volta da casa 0 (sem quem usou na ficha da zona: o teste pega sem rolar, como o Mover).
    const zona: ZonaDaBatalha = {
      id: 'zona_toxica',
      nome: 'Nuvem Tóxica',
      donoTokenId: doBrakka.tokenId,
      donoPersonagemId: null,
      forma: { tipo: 'raio', casas: 2 },
      longe: false,
      origem: { col: 0, row: 0, tamanho: 1 },
      direcao: 'leste',
      ateRodada: 9,
      pegas: [{ quem: 'todos', selo: { nome: 'Toxina Cumulativa', turnos: 3, pilhas: 2 }, teste: { atributoId: 'resistencia', cd: { tipo: 'fixa', cd: 15 } } }],
      dentro: [],
    }
    loja.setState({ cenas: { ...loja.getState().cenas, [CENA]: { ...cena(), turnos: { ...cena().turnos, zonas: [zona] } } } })
    loja.getState().recalcularAuras(CENA)
    const doBastiaoAgora = (cena().turnos.selos ?? []).filter((selo) => selo.tokenId === doBastiao.tokenId).map((selo) => selo.nome)
    expect(doBastiaoAgora).toContain('Paralisado')
    expect(doBastiaoAgora).not.toContain('Toxina Cumulativa')
  })

  it('AGR nº 2: a Garra que o gatilho da Pegada põe tira pela Força de quem pôs a Pegada (o Brakka), em número', () => {
    const { loja, mesa, cena } = batalha([{ ficha: brakka.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }], [GARRA, PEGADA])
    const doBastiao = cena().turnos.cartas.find((carta) => carta.nome === 'Bastião')?.tokenId ?? ''
    const doBrakka = mesa.personagens().find((personagem) => personagem.nome === 'Brakka')
    if (doBrakka === undefined) throw new Error('sem o Brakka')
    expect(loja.getState().porSelo(CENA, doBastiao, { nome: 'Pegada', turnos: 5 })).toBe(true)
    // Quem pôs: o selo do golpe do Brakka guarda o `posPor` (o Agarrado, a guarda, o Provocado); o "Pôr selo" do mestre não.
    const comQuemPos = { ...cena(), turnos: { ...cena().turnos, selos: (cena().turnos.selos ?? []).map((selo) => (selo.nome === 'Pegada' ? { ...selo, posPor: doBrakka.id } : selo)) } }
    loja.setState({ cenas: { ...loja.getState().cenas, [CENA]: comQuemPos } })
    const garra = () => (cena().turnos.selos ?? []).find((selo) => selo.tokenId === doBastiao && selo.nome === 'Garra')
    for (let passe = 0; passe < 4 && garra() === undefined; passe += 1) passarAVez(loja, cena)
    expect(garra()?.regras?.vez).toEqual([{ quando: 'comeco', faz: 'tira', v: VEZES_A_FORCA * valorDoRank(doBrakka, 'forca'), conta: 'fixo', recurso: 'vida' }])
  })

  it('L7 (AGR nº 2): a pega SEM teste da zona do Brakka põe a Garra, que tira pela Força do dono da zona, em número', () => {
    const emMemoria = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: brakka.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]), undefined, false, [GARRA])
    const nomeDoToken = new Map(emMemoria.tokens().map((token) => [token.id, token.name]))
    const colunas: Readonly<Record<string, number>> = { Brakka: 0, Bastião: 1 }
    const mesa: MesaDaBatalha = { ...emMemoria, posicaoDoToken: (_cena, tokenId) => ({ casa: { col: colunas[nomeDoToken.get(tokenId) ?? ''] ?? 9, row: 0 }, direcao: null }) }
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = emMemoria.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, emMemoria.personagens(), emMemoria.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const turnos = () => loja.getState().cenas[CENA]?.turnos
    const doBrakka = turnos()?.cartas.find((carta) => carta.nome === 'Brakka')
    const doBastiao = turnos()?.cartas.find((carta) => carta.nome === 'Bastião')
    const brakkaDaMesa = emMemoria.personagens().find((personagem) => personagem.nome === 'Brakka')
    const agora = loja.getState().cenas[CENA]
    if (doBrakka === undefined || doBastiao === undefined || brakkaDaMesa === undefined || agora === undefined) throw new Error('sem as cartas')
    const zona: ZonaDaBatalha = {
      id: 'zona_da_garra',
      nome: 'Chão de Garras',
      donoTokenId: doBrakka.tokenId,
      donoPersonagemId: brakkaDaMesa.id,
      forma: { tipo: 'raio', casas: 2 },
      longe: false,
      origem: { col: 0, row: 0, tamanho: 1 },
      direcao: 'leste',
      ateRodada: 9,
      pegas: [{ quem: 'inimigos', selo: { nome: 'Garra', turnos: 3 } }],
      dentro: [],
    }
    loja.setState({ cenas: { ...loja.getState().cenas, [CENA]: { ...agora, turnos: { ...agora.turnos, zonas: [zona] } } } })
    loja.getState().recalcularAuras(CENA)
    const garra = (turnos()?.selos ?? []).find((selo) => selo.tokenId === doBastiao.tokenId && selo.nome === 'Garra')
    expect(garra?.regras?.vez).toEqual([{ quando: 'comeco', faz: 'tira', v: VEZES_A_FORCA * valorDoRank(brakkaDaMesa, 'forca'), conta: 'fixo', recurso: 'vida' }])
  })

  it('linha 81: o lembrete do gatilho que pergunta entra na linha do golpe que o provocou, e o Desfazer dela o tira', () => {
    const alerta = passivaComGatilho('Alerta', kael.ficha, { quando: 'aoReceber', pergunta: true, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] })
    const { loja, mesa, cena } = batalha([{ ficha: comAs(kael.ficha, [alerta]), lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
    for (let i = 0; i < 4 && cena().turnos.cartas.find((carta) => carta.id === cena().turnos.vez)?.nome !== 'Bastião'; i += 1) passarAVez(loja, cena)
    const doKael = cena().turnos.cartas.find((carta) => carta.nome === 'Kael')
    const golpe = Object.values(mesa.personagens().find((personagem) => personagem.nome === 'Bastião')?.abas ?? {}).flat().find((cartao) => cartao.nome === 'Golpe de Escudo')
    if (doKael === undefined || doKael.personagemId === null || golpe === undefined) throw new Error('sem o Kael ou o Golpe de Escudo')
    const kaelId = doKael.personagemId
    const { turnos } = cena()
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: golpe.id, armaId: null, alvos: [{ tokenId: doKael.tokenId, dano: 40 }], surpresa: false, perfurante: false, custo: null, acao: null }
    expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada }, pedido)).toBe(true)
    const esperando = cena().turnos.golpes?.find((candidato) => candidato.alvos.some((pego) => pego.tokenId === doKael.tokenId))
    if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: doKael.tokenId })).toBe(true)
    const lembretes = () => cena().turnos.combate?.[kaelId]?.lembretes ?? []
    expect(lembretes().length).toBe(1)
    const linha = [...cena().registro].reverse().find((candidata) => candidata.desfeita === undefined)
    expect(linha?.texto).toContain('Alerta pergunta')
    if (linha === undefined) throw new Error('sem a linha')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect(lembretes()).toEqual([])
  })
})
