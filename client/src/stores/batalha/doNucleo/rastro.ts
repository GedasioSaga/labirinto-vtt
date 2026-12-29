/**
 * O rastro da batalha One Piece (saiu de `batalha/nucleo.ts`, Fase 3): o que cada linha fez (dano, queda, acerto, erro, SP
 * gasto) nos acumuladores e no combate de cada ficha, os eventos dos gatilhos das passivas montadas, o selo da técnica
 * "Ligar e manter" e a ação de cada um (`anotarAcao`).
 */
import { acumuladoresComODono, acumuladoresDoPersonagem, comOEventoNosAcumuladores, eventoNosAcumuladores, type EventoDoAcumulador } from '../../../lib/batalha/acumuladorNaBatalha'
import type { MesmoLadoNaLuta } from '../../../lib/batalha/aura'
import { comDerrubado } from '../../../lib/batalha/derrubados'
import { contaQuemDerruba, podeFicarDePe } from '../../../lib/batalha/queda'
import { combateVazio, NOME_DO_SELO_MAX, type CombateDoPersonagem, type GolpeDaBatalha, type SeloDaBatalha, type SeloDoGolpe, type UltimaAcaoDoRastro } from '../../../lib/batalha/combate'
import { etiquetasDaFicha } from '../../../lib/batalha/etiquetas'
import { acertouOAlvo, alvosResolvidosAgora, chaveDaVezDe, comAcaoNoRastro, comDanoNoRastro, comGolpeNoRastro, comQueda, comReacaoNoRastro, esquivouDeVerdade } from '../../../lib/batalha/rastro'
import type { AcumuladorDaFicha, Referencia } from '../../../lib/batalha/requisitos/modelo'
import type { FatosDoGolpe } from '../../../lib/batalha/valeEm'
import { recursoDeVida } from '../../../lib/vidaDaFicha'
import { recursoDoCusto, tecnicaPorId } from '../../../lib/batalha/leituraDaFicha'
import { pecasDoCartao } from '../../../lib/batalha/mecanica/leitura'
import type { EventoDoGatilho } from '../../../lib/batalha/passivas'
import { comSeloNovo, novoIdDeSelo, ondeNaVez } from '../../../lib/batalha/selos'
import { catalogoDaMesa, type MesaDaBatalha } from '../../../lib/batalha/mesa'
import type { NotaDoRastro, Reversao } from '../../../lib/batalha/registro'
import { seguraDePe, type QuedaNaBatalha, type QuemDerrubaNaQueda, type TurnosDaCena } from '../../../lib/batalha/turnos'
import { nomeNaBatalha } from '../../../lib/habilidadeOculta'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { CondicaoPropria } from '../../../types/map'
import { type EfeitoNovo, type FichasDaMesa, personagemDoTokenNa } from '../cena'
import { criarSeloComACondicao } from '../selos'

/** L5 (GAT): a marca do evento que veio de um golpe fora da vez (o literal `true`, sem conversão). */
const FORA_DA_VEZ: { foraDaVez: true } = { foraDaVez: true }

/** REQUISITOS B3: um golpe que a linha lançou (`antes` `null`) ou resolveu (alvo a alvo), para o rastro de quem atacou. */
export interface GolpeNaLinha {
  antes: GolpeDaBatalha | null
  depois: GolpeDaBatalha
}

/** As partes soltas da reversão (a composta aberta). */
function partesSoltas(reversao: Reversao): Reversao[] {
  return reversao.tipo === 'composta' ? reversao.partes.flatMap(partesSoltas) : [reversao]
}

/** A primeira ficha do personagem na ordem (a original antes da extra). */
function tokenDoPersonagem(turnos: TurnosDaCena, personagemId: string): string | null {
  const dele = turnos.cartas.filter((carta) => carta.personagemId === personagemId)
  return (dele.find((carta) => carta.extra === undefined) ?? dele[0])?.tokenId ?? null
}

/**
 * Rework das habilidades (PLANO.md D7, E5): a técnica "Ligar e manter" que ligou põe no dono o selo
 * `ligada` (natureza "passiva", `donoId` + `cartaoId`): aparece nas passivas ativas e sai quando ela
 * para (`custoDaMantidaNaVez` tira os selos do cartão). Já tem, ou não é "manter": `null`.
 */
function comOSeloDaLigada(turnos: TurnosDaCena, personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string, criadas: readonly CondicaoPropria[]): { turnos: TurnosDaCena; parte: Reversao } | null {
  const achada = tecnicaPorId(personagem, sistema, cartaoId)
  if (achada === null || pecasDoCartao(achada.cartao)?.uso !== 'manter') return null
  if ((turnos.selos ?? []).some((selo) => selo.ligada === true && selo.donoId === personagem.id && selo.cartaoId === cartaoId)) return null
  const tokenId = tokenDoPersonagem(turnos, personagem.id)
  if (tokenId === null) return null
  const nome = nomeNaBatalha(personagem, achada.cartao, 'a técnica')
  const pedido: SeloDoGolpe = { nome: nome.slice(0, NOME_DO_SELO_MAX), turnos: null, natureza: 'passiva', cartaoId }
  const selo: SeloDaBatalha = { ...criarSeloComACondicao(tokenId, pedido, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), origem: nome }, criadas, personagem.id), donoId: personagem.id, ligada: true }
  const selos = comSeloNovo(turnos.selos, selo)
  return selos === null ? null : { turnos: { ...turnos, selos }, parte: { tipo: 'selo', seloId: selo.id, antes: null } }
}

/** O que o rastro pede do núcleo: a mesa, as fichas dela agora e a fila dos gatilhos. */
export interface ContextoDoRastro {
  mesa: MesaDaBatalha
  mesaDoRpg: () => FichasDaMesa
  /** E5 (D6): guarda o evento na fila dos gatilhos do núcleo, que dispara quando a linha grava (`avisarQuemCaiu`). */
  empilharGatilho: (evento: EventoDoGatilho) => void
  /** O lado da luta de agora: derrubar alguém do próprio lado não conta. */
  mesmoLadoDe: (turnos: TurnosDaCena) => MesmoLadoNaLuta
  /** A peça "De pé": o que esta linha fez da queda dela (`quedasDaCena.ts`). `null` = sem a peça: caiu, como sempre. */
  quedaNaLinha: (sceneKey: string, turnos: TurnosDaCena, personagemId: string) => { antes: QuedaNaBatalha | null; depois: QuedaNaBatalha } | null
}

/** O rastro preso à mesa do núcleo e à fila dos gatilhos dele. */
export function criarRastro({ mesa, mesaDoRpg, empilharGatilho, mesmoLadoDe, quedaNaLinha }: ContextoDoRastro) {
  /**
   * REQUISITOS, fase B3: o rastro do que a linha fez, chamado nos mesmos pontos do
   * `lembrarDepoisDoDano` (antes dele). O dano vem dos efeitos "dano" da linha (o custo de HP da
   * técnica não é dano: não tem efeito); a queda, da parte "ficha" de quem apanhou que levou o HP de
   * mais de 0 a 0; o acerto e o erro, dos alvos de ataque que os `golpes` resolveram agora. Os
   * acumuladores sobem e descem com isso (`acumuladorNaBatalha.ts`). Devolve os turnos novos e as
   * partes da linha: uma "combate" por personagem que mudou e uma "caiu" por queda. Quem tem a peça "De pé" é julgado no
   * fim da linha, com tudo o que ela mudou: a decisão sai daqui já nos turnos, e ninguém a toma de novo.
   */
  const rastrear = (sceneKey: string, turnos: TurnosDaCena, efeitos: readonly EfeitoNovo[], partes: readonly Reversao[], golpes: readonly GolpeNaLinha[] = []): { turnos: TurnosDaCena; partes: Reversao[]; notas: NotaDoRastro[] } => {
    const { personagens, sistema } = mesaDoRpg()
    const vida = sistema === null ? null : recursoDeVida(sistema)
    const doToken = personagemDoTokenNa(turnos)
    const mudados = new Map<string, CombateDoPersonagem>()
    const definicoes = new Map<string, { lista: readonly AcumuladorDaFicha[]; donos: ReadonlyMap<string, Referencia>; segredoDe: string | null }>()
    // Kit magnético (E2): as notas do registro das regras com "só em" ou teto ("Carga Magnética não sobe: já subiu 1 nesta rodada").
    const notas: NotaDoRastro[] = []
    const combateDe = (personagemId: string): CombateDoPersonagem => mudados.get(personagemId) ?? turnos.combate?.[personagemId] ?? combateVazio()
    const anotar = (personagemId: string, mudar: (combate: CombateDoPersonagem) => CombateDoPersonagem): void => {
      const antes = combateDe(personagemId)
      const depois = mudar(antes)
      if (depois !== antes) mudados.set(personagemId, depois)
    }
    const noAcumulador = (personagemId: string, evento: EventoDoAcumulador): void => {
      let dele = definicoes.get(personagemId)
      if (dele === undefined) {
        const personagem = personagens.find((candidato) => candidato.id === personagemId)
        const comDono = personagem === undefined ? [] : acumuladoresComODono(personagem)
        dele = { lista: comDono.map((item) => item.acumulador), donos: new Map(comDono.map((item) => [item.acumulador.id, item.dono])), segredoDe: personagem?.tipo === 'npc' ? personagem.id : null }
        definicoes.set(personagemId, dele)
      }
      const { lista, donos, segredoDe } = dele
      if (lista.length === 0) return
      anotar(personagemId, (combate) => {
        const feito = eventoNosAcumuladores(combate, lista, evento, turnos.rodada, donos)
        // B34: o acumulador é da ficha: o de um NPC, só o mestre lê.
        notas.push(...feito.notas.map((texto) => ({ texto, segredoDe })))
        return feito.combate
      })
    }
    // Kit magnético (E2): os fatos do golpe com as etiquetas do alvo dele (a ficha e os itens equipados), para o "só em".
    // G2 (PLANO.md §10): e as da ficha de quem bate, para o "ao receber dano de quem é Metálico".
    const fichaDe = (personagemId: string | null): Personagem | null => (personagemId === null ? null : (personagens.find((candidato) => candidato.id === personagemId) ?? null))
    const fatosNoAlvo = (golpe: GolpeDaBatalha, alvoPersonagemId: string | null): FatosDoGolpe | undefined => {
      if (golpe.fatos === undefined) return undefined
      return { ...golpe.fatos, etiquetasDoAlvo: etiquetasDaFicha(fichaDe(alvoPersonagemId)), etiquetasDeQuemUsa: etiquetasDaFicha(fichaDe(golpe.atacantePersonagemId)) }
    }
    // REQUISITOS C: o SP que a linha tirou (o custo, o gasto do requisito) sobe o acumulador "a cada N SP gastos".
    const sp = sistema === null ? null : recursoDoCusto(sistema, 'sp')
    if (sp !== null) {
      for (const parte of partes.flatMap(partesSoltas)) {
        if (parte.tipo !== 'ficha') continue
        const gasto = parte.partes.reduce((soma, mudou) => (mudou.parte === 'recurso' && mudou.chave === sp.id && mudou.de > mudou.para ? soma + (mudou.de - mudou.para) : soma), 0)
        if (gasto > 0) noAcumulador(parte.personagemId, { quando: 'gastaSp', sp: gasto })
      }
    }
    // O dano: o de verdade (o que esquivou ou contra-atacou não apanhou).
    const apanharam = new Map<string, string>()
    for (const efeito of efeitos) {
      if (efeito.tipo !== 'dano' || !(efeito.valor > 0) || efeito.saida === 'esquiva' || efeito.saida === 'contra') continue
      const personagemId = doToken(efeito.tokenId)
      if (personagemId === undefined || personagemId === null) continue
      const valor = efeito.valor
      anotar(personagemId, (combate) => comDanoNoRastro(combate, valor))
      noAcumulador(personagemId, { quando: 'apanha' })
      if (!apanharam.has(personagemId)) apanharam.set(personagemId, efeito.tokenId)
    }
    const cairam = new Set<string>()
    /** Com a peça "De pé": caiu ou não, só o fim da linha diz (o acumulador que sobe ao apanhar pode abrir a técnica). */
    const aDecidir = new Set<string>([...apanharam.keys()].filter((personagemId) => seguraDePe(turnos.quedas, personagemId)))
    if (vida !== null) {
      for (const parte of partes.flatMap(partesSoltas)) {
        if (parte.tipo !== 'ficha' || !parte.partes.some((mudou) => mudou.parte === 'recurso' && mudou.chave === vida.id && mudou.de > 0 && mudou.para <= 0)) continue
        const ficha = fichaDe(parte.personagemId)
        // A que caiu pelo próprio preço em vida também responde aqui, antes de a linha tirar os invocados dela.
        if (ficha !== null && podeFicarDePe(ficha)) aDecidir.add(parte.personagemId)
        else if (apanharam.has(parte.personagemId)) cairam.add(parte.personagemId)
      }
    }
    /** Quem acertou cada um dos que esperam a decisão, na ordem dos golpes. */
    const acertos = new Map<string, QuemDerrubaNaQueda[]>()
    /** Quem já entrou na conta de derrubados nesta linha: dois golpes no mesmo caído contam um. */
    const contados = new Set<string>()
    const contarODerrubado = (quem: string, caido: string): void => {
      const ficha = fichaDe(quem)
      if (contados.has(caido) || ficha === null || !contaQuemDerruba(ficha) || mesmoLadoDe(turnos)(quem, caido)) return
      contados.add(caido)
      const invocado = (turnos.invocados ?? []).some((candidato) => candidato.personagemId === caido)
      anotar(quem, (combate) => comDerrubado(combate, { quem: caido, ...(invocado ? { invocado: true } : {}) }))
    }
    // O golpe: o último ataque, o "acertou na vez", e os acumuladores de quem acerta, esquiva ou derruba.
    const vezDeAgora = chaveDaVezDe(turnos)
    for (const { antes, depois } of golpes) {
      const agora = alvosResolvidosAgora(antes, depois)
      const quem = depois.atacantePersonagemId
      if (agora.length === 0 || quem === null) continue
      anotar(quem, (combate) => comGolpeNoRastro(combate, depois, vezDeAgora))
      for (const alvo of agora) {
        const golpe = fatosNoAlvo(depois, alvo.personagemId)
        const comGolpe = golpe === undefined ? {} : { golpe }
        if (acertouOAlvo(alvo) === true) {
          noAcumulador(quem, { quando: 'acerta', ...comGolpe })
          // Kit magnético (E2): o "apanha" com "só em" sobe aqui, com o golpe que bateu (o laço do dano, sem golpe, só sobe as regras sem filtro).
          if (alvo.personagemId !== null && apanharam.has(alvo.personagemId) && golpe !== undefined) noAcumulador(alvo.personagemId, { quando: 'apanha', golpe, soComFiltro: true })
        } else if (esquivouDeVerdade(alvo) && alvo.personagemId !== null) noAcumulador(alvo.personagemId, { quando: 'esquiva', ...comGolpe })
        if (alvo.personagemId !== null && acertouOAlvo(alvo) === true && aDecidir.has(alvo.personagemId)) {
          acertos.set(alvo.personagemId, [...(acertos.get(alvo.personagemId) ?? []), { personagemId: quem, tokenId: depois.atacanteTokenId, ...comGolpe }])
        }
        if (alvo.personagemId !== null && cairam.has(alvo.personagemId)) {
          noAcumulador(quem, { quando: 'derruba', ...comGolpe })
          contarODerrubado(quem, alvo.personagemId)
        }
      }
      // Fase ED4: o "+N se acertar" da técnica, uma vez por golpe: no primeiro alvo que ele acerta (o de antes já resolvido não conta de novo).
      const tecnicaId = depois.tecnicaId
      const jaAcertara = antes !== null && alvosResolvidosAgora(null, antes).some((alvo) => acertouOAlvo(alvo) === true)
      const primeiroAcertado = agora.find((alvo) => acertouOAlvo(alvo) === true)
      const doPrimeiro = primeiroAcertado === undefined ? undefined : fatosNoAlvo(depois, primeiroAcertado.personagemId)
      if (tecnicaId !== undefined && !jaAcertara && primeiroAcertado !== undefined) noAcumulador(quem, { quando: 'acertaComTecnica', tecnica: { id: tecnicaId, nome: depois.nome }, ...(doPrimeiro === undefined ? {} : { golpe: doPrimeiro }) })
    }
    // A decisão da queda, uma vez, com o combate que a linha inteira deixou. Quem segue (pergunta ou de pé) guarda quem bateu
    // por último, para o prêmio; quem caiu mesmo o dá já, como todo mundo.
    const comOCombate: TurnosDaCena = mudados.size === 0 ? turnos : { ...turnos, combate: { ...(turnos.combate ?? {}), ...Object.fromEntries(mudados) } }
    const decididas = new Map<string, { antes: QuedaNaBatalha | null; depois: QuedaNaBatalha }>()
    for (const personagemId of aDecidir) {
      const decidida = quedaNaLinha(sceneKey, comOCombate, personagemId)
      const deQuem = acertos.get(personagemId) ?? []
      const ultimo = deQuem.at(-1)
      if (decidida !== null) decididas.set(personagemId, decidida.depois.fase === 'caiu' || ultimo === undefined ? decidida : { ...decidida, depois: { ...decidida.depois, porQuem: ultimo } })
      if ((decidida !== null && decidida.depois.fase !== 'caiu') || !apanharam.has(personagemId)) continue
      cairam.add(personagemId)
      for (const { personagemId: quem, golpe } of deQuem) {
        noAcumulador(quem, { quando: 'derruba', ...(golpe === undefined ? {} : { golpe }) })
        contarODerrubado(quem, personagemId)
      }
    }
    // Rework das habilidades (D6, E5): o que dispara os gatilhos das passivas montadas fica na fila até a linha gravar
    // (`avisarQuemCaiu`): quem acertou ("Ao acertar", com o alvo), quem apanhou ("Ao receber dano", com quem bateu, e
    // "Vida abaixo de N%") e quem caiu ("Ao cair").
    // L5 (GAT): quem bateu derrubou ("Ao derrubar", com o caído) e quem desviou ("Ao esquivar", com quem bateu); cada evento leva a
    // ficha de quem o viveu (a distância do "de quem") e se o golpe já era fora da vez (o "Age fora da vez" não gera outro).
    if (sistema !== null) {
      const quemBateu = new Map<string, { tokenId: string; golpe: FatosDoGolpe | undefined; foraDaVez: boolean }>()
      for (const { antes, depois } of golpes) {
        const quem = depois.atacantePersonagemId
        const fora = depois.contraDe === undefined ? {} : FORA_DA_VEZ
        for (const alvo of alvosResolvidosAgora(antes, depois)) {
          // Kit magnético (E2): o gatilho leva os fatos do golpe (o "só em" do "Ao acertar" e do "Ao receber dano").
          const golpe = fatosNoAlvo(depois, alvo.personagemId)
          const comGolpe = golpe === undefined ? {} : { golpe }
          if (esquivouDeVerdade(alvo) && alvo.personagemId !== null) empilharGatilho({ momento: 'aoEsquivar', personagemId: alvo.personagemId, tokenId: alvo.tokenId, alvoTokenId: depois.atacanteTokenId, ...comGolpe, ...fora })
          if (acertouOAlvo(alvo) !== true) continue
          if (alvo.personagemId !== null && !quemBateu.has(alvo.personagemId)) quemBateu.set(alvo.personagemId, { tokenId: depois.atacanteTokenId, golpe, foraDaVez: depois.contraDe !== undefined })
          if (quem === null) continue
          empilharGatilho({ momento: 'aoAcertar', personagemId: quem, tokenId: depois.atacanteTokenId, alvoTokenId: alvo.tokenId, ...comGolpe, ...fora })
          if (alvo.personagemId !== null && cairam.has(alvo.personagemId)) empilharGatilho({ momento: 'aoDerrubar', personagemId: quem, tokenId: depois.atacanteTokenId, alvoTokenId: alvo.tokenId, ...comGolpe, ...fora })
        }
      }
      for (const [personagemId, tokenId] of apanharam) {
        const atacante = quemBateu.get(personagemId)
        const fora = atacante?.foraDaVez === true ? FORA_DA_VEZ : {}
        empilharGatilho(atacante === undefined ? { momento: 'aoReceber', personagemId, tokenId } : { momento: 'aoReceber', personagemId, tokenId, alvoTokenId: atacante.tokenId, ...(atacante.golpe === undefined ? {} : { golpe: atacante.golpe }), ...fora })
        empilharGatilho({ momento: cairam.has(personagemId) ? 'aoCair' : 'vidaAbaixo', personagemId, tokenId, ...fora })
      }
    }
    let novos = turnos
    const novas: Reversao[] = []
    for (const [personagemId, depois] of mudados) {
      novas.push({ tipo: 'combate', personagemId, antes: turnos.combate?.[personagemId] ?? null, depois })
      novos = { ...novos, combate: { ...(novos.combate ?? {}), [personagemId]: depois } }
    }
    for (const personagemId of cairam) {
      const tokenId = apanharam.get(personagemId)
      const comEla = tokenId === undefined ? null : comQueda(novos, tokenId)
      if (comEla === null || tokenId === undefined) continue
      novos = comEla
      novas.push({ tipo: 'caiu', tokenId })
    }
    for (const [personagemId, { antes, depois }] of decididas) {
      if (depois === antes) continue
      novas.push({ tipo: 'queda', personagemId, antes })
      novos = { ...novos, quedas: { ...(novos.quedas ?? {}), [personagemId]: depois } }
    }
    // D7: a técnica "Ligar e manter" que a linha ligou (nova em `mantidas`) põe o selo `ligada` no dono.
    if (sistema !== null) {
      for (const parte of partes.flatMap(partesSoltas)) {
        if (parte.tipo !== 'combate') continue
        const personagem = personagens.find((candidato) => candidato.id === parte.personagemId)
        const jaEram = new Set(parte.antes?.mantidas ?? [])
        for (const cartaoId of parte.depois.mantidas ?? []) {
          const ligada = personagem === undefined || jaEram.has(cartaoId) ? null : comOSeloDaLigada(novos, personagem, sistema, cartaoId, catalogoDaMesa(mesa))
          if (ligada === null) continue
          novos = ligada.turnos
          novas.push(ligada.parte)
        }
      }
    }
    return { turnos: novos, partes: novas, notas }
  }

  /**
   * REQUISITOS, fase B3: a ação de `personagemId` no rastro (a técnica, o Atacar ou o item; a
   * técnica da reação só entra nas usadas) e o acumulador que sobe ao usar a técnica. `naVez` = a
   * chave da vez dele quando a carta da vez é a dele; senão `null`. Nada mudou = sem parte.
   */
  const anotarAcao = (turnos: TurnosDaCena, personagemId: string, acao: UltimaAcaoDoRastro | { tipo: 'reacao'; cartaoId: string; nome: string }, naVez: string | null): { turnos: TurnosDaCena; partes: Reversao[] } => {
    const antes = turnos.combate?.[personagemId]
    const base = antes ?? combateVazio()
    let depois = acao.tipo === 'reacao' ? comReacaoNoRastro(base, acao.cartaoId, turnos.rodada) : comAcaoNoRastro(base, acao, turnos.rodada, naVez)
    if (acao.tipo === 'cartao' || acao.tipo === 'reacao') {
      const personagem = mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
      const definicoes = personagem === undefined ? [] : acumuladoresDoPersonagem(personagem)
      if (definicoes.length > 0) depois = comOEventoNosAcumuladores(depois, definicoes, { quando: 'usaTecnica', tecnica: { id: acao.cartaoId, nome: acao.nome } }, turnos.rodada)
    }
    if (depois === base) return { turnos, partes: [] }
    return { turnos: { ...turnos, combate: { ...(turnos.combate ?? {}), [personagemId]: depois } }, partes: [{ tipo: 'combate', personagemId, antes: antes ?? null, depois }] }
  }

  return { rastrear, anotarAcao }
}
