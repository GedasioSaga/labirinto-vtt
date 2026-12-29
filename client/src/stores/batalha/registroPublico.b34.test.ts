// @vitest-environment node
/**
 * B34 (28/12/2026): a linha do golpe pode ter dois textos: o inteiro, de quem tem a ficha do alvo (o mestre, a Arena), e o de
 * quem não a tem, com o que aconteceu ("tomou 0 de dano").
 */
import { describe, expect, it } from 'vitest'
import { ANULA_DE_PARTIDA } from '../../lib/batalha/anulaODano'
import type { PedidoDeAcao } from '../../lib/batalha/combate'
import type { MecanicaV1 } from '../../lib/batalha/mecanica/modelo'
import { mecanicaDoModeloNovo } from '../../lib/batalha/mecanica/modelos'
import type { PecaResiste } from '../../lib/batalha/mecanica/pecas'
import { REGISTRO_TEXTO_MAX, registroParaJogador } from '../../lib/batalha/registro'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../../lib/batalha/requisitos/modelo'
import { combatentesIniciais, turnosVazios, type AutorDaAcao } from '../../lib/batalha/turnos'
import { brakka, comAPeleDePedra, comAs, comDano, formaMontada, passivaComGatilho, rosa, SISTEMA_DO_LABORATORIO, tecnica } from '../../lib/laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import { lutadoresDe } from '../../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena } from '../batalhaFabrica'

const CENA = 'cena_do_registro'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DANO = 40
const CORPO = 'Corpo de Neblina'
const RAIZ = 'Raiz do Vulto'
const MURO = 'Muro de Teste'
const npc = (nome: string): Personagem => ({ ...brakka.ficha, id: `ficha_${nome}`, nome, tipo: 'npc' })
const jogadora = (nome: string): Personagem => ({ ...npc(nome), tipo: 'jogador' })
const queAnula = (dono: Personagem): Personagem => comAs(dono, [passivaComGatilho(CORPO, dono, { quando: 'aoSerAtingido', efeitos: [{ tipo: 'anula', ...ANULA_DE_PARTIDA }] })])
const quePergunta = (dono: Personagem): Personagem => comAs(dono, [passivaComGatilho('Alerta do Vulto', dono, { quando: 'aoReceber', pergunta: true, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] })])

/** A passiva que resiste a tudo o que tem categoria; sem teste no golpe, ela pede um ("testa sempre"). */
const queResiste = (dono: Personagem, como: PecaResiste['como']): Personagem =>
  comAs(dono, [tecnica(RAIZ, dono, () => ({ ...mecanicaDoModeloNovo('folegoDeBatalha', SISTEMA_DO_LABORATORIO), pecas: [{ tipo: 'resiste', contra: ['deslocamento', 'desarme', 'derrubar'], como, testaSempre: { atributo: 'forca', cd: 12 } }] }))])

/** O acumulador que sobe ao apanhar de perto, uma vez por rodada (cada subida vira uma nota no registro), numa técnica de reação. */
const queAcumula = (dono: Personagem, nome: string): Personagem => {
  const muro = tecnica(MURO, dono, (bloqueio) => ({ ...bloqueio, custos: [] }), 'bloqueio')
  const acumulador: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: `acu_${dono.id}`, nome, maximo: 5, sobe: [{ quando: 'apanha', quanto: 1, se: { em: 'corpo' }, porRodada: 1 }], desce: [], ganho: { ganho: 'nada' } }
  return comAs(dono, [{ ...muro, acumulador: { ...acumulador } }])
}

/** A forma que dura duas vezes dele e pega quem está em volta, e a técnica que gasta duas do acumulador (cheio no começo). */
const queMudaEGasta = (dono: Personagem): Personagem => {
  const acumulador: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: 'acu_da_vez', nome: 'Couraça', maximo: 5, inicial: 3, sobe: [], desce: [], ganho: { ganho: 'dano', cada: 10 }, bonusPor: 'gasto' }
  const requisitos = { v: 1, usar: { todos: [{ id: 'req_da_vez', tipo: 'contador', acumulador: { id: acumulador.id, nome: acumulador.nome }, nivel: 2, gasta: true }] } }
  const descarga = { ...tecnica('Descarga', dono, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 12 }, dano: comDano(golpe, DANO) })), id: 'cartao_descarga', requisitos }
  const urso = { ...formaMontada('Urso', dono, { dura: 2, aoLigar: { casas: 10, quem: 'inimigos', condicao: { nome: 'Amedrontado', turnos: 2 } }, aoAcabar: { casas: 10, quem: 'inimigos', dano: 1 } }), id: 'cartao_urso' }
  const comTudo = comAs(dono, [descarga, { ...novoCartao('Couraça'), acumulador: { ...acumulador } }])
  return { ...comTudo, abas: { ...comTudo.abas, transformacoes: [urso] } }
}

/** Como o golpe da Rosa fecha: na hora (com Surpresa), o alvo passa, reage com a técnica dele, ou ninguém responde até a virada. */
type Fecho = 'surpresa' | 'passa' | 'tecnica' | 'virada'

interface ComoFoi {
  fichasAVista?: 'soAsDela' | 'todas'
  /** Ausente = o Atacar de mãos vazias. */
  tecnicaDela?: CartaoDaFicha
  fecho?: Fecho
}

/** A Rosa bate nos `alvos`; a linha do golpe do mestre, a mesma linha como a jogadora a lê, e o registro inteiro de cada um. */
function linhas(alvos: readonly Personagem[], { fichasAVista = 'soAsDela', tecnicaDela, fecho = 'surpresa' }: ComoFoi = {}): { doMestre: string; dela: string; tudoDoMestre: string; tudoDela: string } {
  const fichaDaRosa: Personagem = comAs({ ...rosa.ficha, tipo: 'jogador' }, tecnicaDela === undefined ? [] : [tecnicaDela])
  // Com o mapa: a zona da técnica fica no chão e testa quem está nela.
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: fichaDaRosa, lado: 'a' }, ...alvos.map((ficha) => ({ ficha, lado: 'b' as const }))]), undefined, false, undefined, tecnicaDela === undefined ? undefined : {}) // as const: o literal do lado, não conversão
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = () => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const { turnos } = cena()
  const daRosa = turnos.cartas.find((carta) => carta.nome === 'Rosa')
  if (daRosa === undefined || turnos.vez !== daRosa.id) throw new Error('a vez não é da Rosa')
  const noAlvo = turnos.cartas.filter((carta) => carta.id !== daRosa.id).map((carta) => ({ tokenId: carta.tokenId, dano: DANO }))
  const surpresa = fecho === 'surpresa'
  const vez = { cartaId: daRosa.id, rodada: turnos.rodada }
  const comum = { armaId: null, alvos: noAlvo, surpresa, perfurante: false }
  const pedido: PedidoDeAcao = tecnicaDela === undefined ? { tipo: 'atacar', ...comum } : { tipo: 'habilidade', cartaoId: tecnicaDela.id, custo: null, acao: null, ...comum }
  expect(loja.getState().agir(CENA, MESTRE, vez, pedido) || loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBe(true)
  if (fecho === 'passa' || fecho === 'tecnica') {
    const golpeId = cena().turnos.golpes?.[0]?.id ?? ''
    for (const { tokenId } of noAlvo) {
      const dele = mesa.personagens().find((ficha) => ficha.id === turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId)
      const muro = Object.values(dele?.abas ?? {}).flat().find((cartao) => cartao.nome === MURO)
      expect(loja.getState().reagir(CENA, MESTRE, fecho === 'passa' ? { tipo: 'naoReagir', golpeId, tokenId } : { tipo: 'tecnica', golpeId, tokenId, cartaoId: muro?.id ?? '', saida: 'metade', custo: null })).toBe(true)
    }
  }
  // A volta inteira: quem está na zona testa no começo da vez dele, e o golpe sem resposta fecha na virada da rodada.
  turnos.cartas.forEach(() => expect(loja.getState().passarVez(CENA)).toBe(true))

  const { registro } = cena()
  const doGolpe = registro.find((linha) => linha.tipo === 'golpe' || linha.tipo === 'habilidade')
  const recorte = comoElaLe(registro, mesa, fichasAVista)
  return { doMestre: doGolpe?.texto ?? '', dela: recorte.find((linha) => linha.id === doGolpe?.id)?.texto ?? '', tudoDoMestre: juntas(registro), tudoDela: juntas(recorte) }
}

const juntas = (todas: readonly { texto: string }[]): string => todas.map((linha) => linha.texto).join('\n')

/** O registro como a jogadora o recebe: ela vê todas as fichas no mapa e lê só as de jogador (ou todas, na Arena). */
function comoElaLe(registro: BatalhaDaCena['registro'], mesa: MesaEmMemoria, fichasAVista: 'soAsDela' | 'todas' = 'soAsDela') {
  const fichas = mesa.personagens()
  const visiveis = fichas.filter((ficha) => fichasAVista === 'todas' || ficha.tipo === 'jogador').map((ficha) => ficha.id)
  return registroParaJogador(registro, { playerId: 'jog_bia', minhaVez: true, tokensNoRecorte: new Set(mesa.tokens().map((token) => token.id)), personagensVisiveis: new Set(visiveis), npcs: new Set(fichas.filter((ficha) => ficha.tipo === 'npc').map((ficha) => ficha.id)) })
}

/** Quem age é o `dono`: liga a forma, usa a técnica duas vezes (na 2ª falta acumulador, e o mestre força) e a forma acaba sozinha; ligada de novo, ele a desfaz. */
function naVezDele(dono: Personagem): { doMestre: string; dela: string } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: queMudaEGasta(dono), lado: 'a' }, { ficha: { ...rosa.ficha, tipo: 'jogador' }, lado: 'b' }]), undefined, false, undefined, {})
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const turnos = () => loja.getState().cenas[CENA]?.turnos ?? turnosVazios()
  const [dele, daRosa] = [dono.nome, 'Rosa'].map((nome) => turnos().cartas.find((carta) => carta.nome === nome))
  const agir = (pedido: PedidoDeAcao): void => {
    for (let i = 0; turnos().vez !== dele?.id && i < 3; i += 1) loja.getState().passarVez(CENA)
    const vez = { cartaId: dele?.id ?? '', rodada: turnos().rodada }
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido) || loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBe(true)
  }
  const mudar: PedidoDeAcao = { tipo: 'transformar', cartaoId: 'cartao_urso', acao: 'livre', trocarImagem: false }
  const descarga = { tipo: 'habilidade', cartaoId: 'cartao_descarga', custo: null, acao: null, armaId: null, alvos: [{ tokenId: daRosa?.tokenId ?? '', dano: DANO }], surpresa: true, perfurante: false } satisfies PedidoDeAcao
  agir(mudar)
  agir(descarga)
  loja.getState().passarVez(CENA)
  agir({ ...descarga, forcarRequisitos: true })
  for (let i = 0; i < 4; i += 1) loja.getState().passarVez(CENA)
  agir(mudar)
  agir({ tipo: 'destransformar', cartaoId: 'cartao_urso' })
  const registro = loja.getState().cenas[CENA]?.registro ?? []
  return { doMestre: juntas(registro), dela: juntas(comoElaLe(registro, mesa)) }
}

describe('B34: o registro diz o que aconteceu, e cada um lê os nomes das fichas que são dele', () => {
  it('a passiva que anula: "tomou 0 de dano" para ela, com o nome só para o mestre (e para quem vê a ficha toda, na Arena)', () => {
    const { doMestre, dela } = linhas([queAnula(npc('Vulto'))])
    expect(doMestre).toContain(`Intangível: Vulto tomou 0 de dano (${CORPO})`)
    expect(dela).toContain('Intangível: Vulto tomou 0 de dano')
    expect(dela).not.toContain(CORPO)
    // Na Arena todas as fichas são de quem olha: a linha sai inteira.
    expect(linhas([queAnula(npc('Vulto'))], { fichasAVista: 'todas' }).dela).toContain(CORPO)
    // A passiva da ficha de JOGADOR continua com o nome.
    expect(linhas([queAnula(jogadora('Lia'))]).dela).toContain(CORPO)
  })

  it('a forma que o golpe liga e a passiva que pergunta: ela lê que a forma mudou, e a passiva não aparece', () => {
    const daPele = linhas([comAPeleDePedra(npc('Vulto'))])
    expect(daPele.doMestre).toContain('Pele de Pedra: Pedra ligou')
    expect(daPele.dela).toContain('mudou de forma')
    expect(daPele.dela).not.toContain('Pedra')

    const daPergunta = linhas([quePergunta(npc('Vulto'))])
    expect(daPergunta.doMestre).toContain('Alerta do Vulto pergunta: Ativar?')
    expect(daPergunta.dela).toContain('sem reação')
    expect(daPergunta.dela).not.toMatch(/Alerta|Ativar/)
  })

  it('na linha comprida, a troca vem antes do corte: nenhum pedaço do nome sobra no fim', () => {
    const vultos = ['Vulto', 'Sombra', 'Bruma', 'Espectro'].map((nome) => queAnula(npc(nome)))
    const { doMestre, dela } = linhas(vultos)
    expect([doMestre.length, dela.length]).toEqual([REGISTRO_TEXTO_MAX, REGISTRO_TEXTO_MAX])
    // O corte cai no meio do nome da passiva: "(C…".
    expect(doMestre).toMatch(/\(C[a-z]*…$/)
    expect(dela).not.toMatch(/\(C|Corpo|Neblina/)
  })

  it('a passiva que resiste ao teste do uso, ao do selo, ao do empurrão e ao da zona: ela lê que resistiu, sem o nome', () => {
    const comTeste = { atributo: 'resistencia', cd: { fixo: 60 }, contra: 'derrubar' as const } // as const: o literal da categoria, não conversão
    const queTesta = (mudar: (golpe: MecanicaV1) => MecanicaV1): CartaoDaFicha => tecnica('Gás', rosa.ficha, (golpe) => mudar({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 12 }, teste: { tipo: 'naoErra' } }))
    const noSelo = queTesta((golpe) => ({ ...golpe, efeitos: [{ tipo: 'selo', nome: 'Caído', duracao: 1, pega: comTeste }] }))
    const noEmpurrao = queTesta((golpe) => ({ ...golpe, efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'longe', casas: 1 }] }))
    const aoUsar = queTesta((golpe) => ({ ...golpe, teste: { tipo: 'resistencia', alvo: { atributo: 'forca' }, cd: { fixo: 60 }, sePassar: 'nada', contra: 'desarme' } }))
    const EM_VOLTA = { quem: 'inimigos', forma: { tipo: 'raio', casas: 10 } } as const // as const: os literais do alvo, não conversão
    const naZona = queTesta((golpe) => ({ ...golpe, alvo: EM_VOLTA, efeitos: [{ tipo: 'zona', rodadas: 2, presa: 'chao', pegas: [{ quem: 'inimigos', condicao: { nome: 'Lento', turnos: 1 }, teste: comTeste }] }] }))
    const naArmadilha = queTesta((golpe) => ({ ...golpe, alvo: EM_VOLTA, efeitos: [{ tipo: 'zona', rodadas: 2, presa: 'chao', pegas: [], armadilha: { quem: 'inimigos', disparos: 2, teste: comTeste } }] }))

    const vantagem = 'resiste com vantagem'
    const imune = 'imune: passou sem rolar'
    const lidas = [aoUsar, noSelo, noEmpurrao, naZona, naArmadilha].flatMap((tecnicaDela) => (['vantagem', 'imune'] as const).map((como) => ({ como, ...linhas([queResiste(npc('Vulto'), como)], { tecnicaDela }) }))) // as const: os literais da peça, não conversão
    for (const { como, tudoDoMestre, tudoDela } of lidas) {
      expect(tudoDoMestre).toContain(como === 'imune' ? `imune (${RAIZ}): passou sem rolar` : `${vantagem} (${RAIZ})`)
      expect(tudoDela).toContain(como === 'imune' ? imune : vantagem)
      expect(tudoDela).not.toMatch(/Raiz|testa sempre/)
    }
    // O empurrão sem teste, que a passiva mandou testar: a jogadora vê a rolagem, sem o porquê.
    expect(lidas[4]?.doMestre).toContain(`(${RAIZ}: testa sempre)`)
    expect(lidas[4]?.dela).toMatch(/resiste com vantagem; Força: .* contra CD 12/)
    // A armadilha dispara de novo no começo da vez de quem está nela, em linha própria.
    expect(lidas[9]?.tudoDela).toMatch(/^Vulto pisa na armadilha \(Gás\): imune: passou sem rolar, toma a metade/m)
    // Na ficha de jogador o nome fica, também na linha em que um NPC tem a mesma passiva.
    expect(linhas([queResiste(npc('Vulto'), 'imune'), queResiste(jogadora('Lia'), 'imune')], { tecnicaDela: naZona }).dela).toMatch(/Vulto na zona \(Gás\): imune: passou.*Lia na zona \(Gás\): imune \(Rai/)
  })

  it('a contagem do acumulador de um NPC não sai para ela, por nenhum dos caminhos que fecham o golpe; a da ficha de jogador sai', () => {
    for (const fecho of ['surpresa', 'passa', 'tecnica', 'virada'] as const) { // as const: os literais do fecho, não conversão
      const doNpc = linhas([queAcumula(npc('Vulto'), 'Couraça')], { fecho })
      const daJogadora = linhas([queAcumula(jogadora('Lia'), 'Fôlego')], { fecho })
      expect([fecho, /Couraça \+1/.test(doNpc.tudoDoMestre), /Couraça/.test(doNpc.tudoDela), /Fôlego \+1/.test(daJogadora.tudoDela)]).toEqual([fecho, true, false, true])
    }
    // Os dois no mesmo golpe: a mesma linha, cada nota pela ficha dela.
    const osDois = linhas([queAcumula(npc('Vulto'), 'Couraça'), queAcumula(jogadora('Lia'), 'Fôlego')])
    expect(osDois.doMestre).toMatch(/ \(Couraça \+1 .*; Fôlego \+1 .*\)$/)
    expect(osDois.dela).toMatch(/[^;] \(Fôlego \+1 [^;]*\)$/)
  })

  it('na vez do NPC, ela lê o que ele fez sem o nome da forma nem do acumulador; na do jogador, tudo', () => {
    const { doMestre, dela } = naVezDele(npc('Vulto'))
    for (const trecho of ['ativa Urso', 'gastou Couraça 2 (+20)', '(o mestre forçou: faltava Couraça', 'Urso: falta 1 vez', 'Urso acabou', 'desfaz Urso']) expect(doMestre).toContain(trecho)
    for (const trecho of ['Vulto mudou de forma (sem gastar ação) · a forma (ao ligar): Amedrontado em Rosa', '(o mestre forçou)', 'a forma: falta 1 vez', 'a forma acabou · a forma (ao acabar): 1 de dano em Rosa', 'Vulto desfaz a forma (ação livre)']) expect(dela).toContain(trecho)
    expect(dela).not.toMatch(/Urso|Couraça| {2}| $/m)
    const daJogadora = naVezDele(jogadora('Lia'))
    expect(daJogadora.dela).toBe(daJogadora.doMestre)
  })
})
