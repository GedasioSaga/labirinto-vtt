/**
 * A fatia dos SELOS da store da batalha One Piece: o selo que o golpe põe no acerto (e o que renova), os
 * aliados que ele poupa, e o que o mestre põe, edita e tira à mão (`porSelo`, `editarSelo`, `tirarSelo`).
 */
import { bonusDaBatalhaNaCena } from '../../lib/batalha/passivaEnquanto'
import { comOsSegredos, NOME_DO_SELO_MAX, type AlvoDoGolpe, type CombateDoPersonagem, type GolpeDaBatalha, type MoverDoGolpe, type SeloDaBatalha, type SeloDoGolpe, type TesteDoSeloNoGolpe, type TrechoDaFicha } from '../../lib/batalha/combate'
import { comCondicaoDaMantida } from '../../lib/batalha/custoPorTurno'
import { tecnicaPorId } from '../../lib/batalha/leituraDaFicha'
import { distanciaEmCasas } from '../../lib/batalha/area'
import { ehQueda, paradaBate, textoDaBatidaNaParede, textoDaBatidaNoChao, textoDoDeslocamento, trechosDaParedeEscondida, textoDoMover } from '../../lib/batalha/deslocamento'
import { casasDaMuralha } from '../../lib/batalha/zona'
import { catalogoDaMesa } from '../../lib/batalha/mesa'
import { disputaComAResistencia, textoDaResistencia, trechosDaResistencia } from '../../lib/batalha/resiste'
import { testeDaDisputa, type AnotarTeste, type TesteDaOrigem } from '../../lib/batalha/efeitoDoTeste'
import { resistenciaDaFicha, testeSempreDaFicha } from '../../lib/batalha/resisteNaFicha'
import { nomesDosSelos } from '../../lib/batalha/requisitos/montar'
import type { CondicaoPropria } from '../../types/map'
import type { Ajuste } from '../../lib/ajusteDaFicha'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import {
  totalDoBonus,
  criarSelo,
  ehNomeDeSelo,
  entradaDoSelo,
  ondeNaVez,
  modsIguais,
  naturezaDosMods,
  novoIdDeSelo,
  pegaOSelo,
  quedaEmNumeros,
  temQuedaEmPorcento,
  seloComPilhas,
  seloComQuedaNoToken,
  seloEditado,
  seloPedidoValido,
  textoDoSelo,
  textoDoSeloComMods,
  tiradosDeOutroAlvo,
  type EntradaDoSelo,
} from '../../lib/batalha/selos'
import { valorDoRank } from '../../lib/ajusteDaFicha'
import { curaComOsSelos, vezEmNumeros } from '../../lib/batalha/condicoes'
import { ajustesDaCura, ajustesDoDano } from '../../lib/batalha/reacao'
import { ajustesDoRecursoDaCura } from '../../lib/batalha/curaDoRecurso'
import { chaveDaCondicao, type CondicaoMontada, type EfeitoNaVez } from '../../lib/condicoes/modelo'
import { condicaoDoPedido, condicaoDoSelo, pedidoComACondicao, PREFIXO_DA_PROPRIA, traducaoDaCondicao, type CondicaoDoPedido } from '../../lib/condicoes/seloResultante'
import type { AoAcertarDoGolpe } from '../../lib/batalha/aoAcertarDoItem'
import { condicaoDoCatalogo, condicaoDoCatalogoPeloNome } from '../../lib/condicoes/catalogo'
import { montarCondicao } from '../../lib/condicoes/montadaDaAntiga'
import { versaoDoSelo } from '../../lib/batalha/regraNovaNoSelo'
import { moraNaTecnica } from '../../regras/batalha/regraDaFicha'
import { versoesDeAntes } from './versoesDaCondicao'
import { condicoesNaFicha, espelhoNaHora, porCondicoesDoAcerto, tirarDaFichaPeloEspelho } from './condicoesNaFicha'
import { aliadosNaLuta, quemLutaPeloDono } from '../../lib/batalha/equipes'
import { quemUsaVence, rolarDisputa, textoDaDisputa } from '../../lib/batalha/disputa'
import { disputaNoAcerto, mantidaDe, seloPegaNoAlvo } from '../../lib/batalha/mecanicasAMao'
import { TEXTO_DO_ALVO_SEM_FICHA } from '../../lib/batalha/disputaNoUso'
import { disputaDoTesteDoSelo } from '../../lib/batalha/mecanica/teste'
import { novoIdDeLinha, type Reversao } from '../../lib/batalha/registro'
import { estourosDasPilhas, pedidoDaPecaDoGatilho, textoDoEstouro } from '../../lib/batalha/condicoesNaVez'
import { selosQueALimpezaTira } from '../../lib/batalha/debuffs'
import { modsPorParte, partesDaPilula, seloDaPilula } from '../../lib/batalha/selosDaMesmaPilula'
import type { AutorDaAcao, TurnosDaCena } from '../../lib/batalha/turnos'
import type { Personagem } from '../../lib/personagem'
import { textoDoDisparo } from '../../lib/condicoes/gatilho'
import type { BatalhaState } from './tipos'
import { comMudanca, MESTRE, type EfeitoNovo, nomeDoBandoNa, nomeDoTokenNa, personagemDoTokenNa, quemNaFicha } from './cena'
import { comBandosEmDia } from '../../lib/batalha/invocacao'
import { mexerNaFicha, reversaoDaFicha, tirarPastilhasNaMesa } from './naMesa'
import type { NucleoDaBatalha } from './nucleo'

/** Um efeito "selo" por selo que acabou ("ATORDOADO ACABOU"). */

/**
 * Bug de 28/11/2026: a queda em % do Diminui atributo (e da condição) vira número com o atributo de AGORA de quem leva:
 * a ficha mais os mods da batalha (o Cansaço do Overload, outra queda), nunca abaixo de 0. O token sem ficha perde 0.
 */
export function atributoDeAgora(turnos: TurnosDaCena, tokenId: string, dele: Personagem | undefined, sistema: SistemaDeRpg | null): (atributo: string) => number {
  const bonus = bonusDaBatalhaNaCena(turnos, tokenId, dele, sistema)
  return (atributo) => (dele === undefined ? 0 : Math.max(0, valorDoRank(dele, atributo) + totalDoBonus(bonus, atributo)))
}
/** Kit magnético (lacuna 8): a linha dos selos que o "um alvo por vez" tirou da ficha anterior. */
export function textoDosTrocados(trocados: readonly SeloDaBatalha[], nomeDe: (tokenId: string) => string): string {
  return trocados.map((selo) => `${selo.nome} sai de ${nomeDe(selo.tokenId)} (um alvo por vez)`).join('; ')
}
export function efeitosDosSelos(acabaram: readonly SeloDaBatalha[]): EfeitoNovo[] {
  return acabaram.map((selo): EfeitoNovo => ({ tipo: 'selo', tokenId: selo.tokenId, nome: selo.nome, acabou: true }))
}

// ─── Rework das condições (PLANO.md D2, D4, D7, E3): o selo congela a condição ao nascer ───

/**
 * Condições personalizáveis (E4): a resolução da condição do pedido (`condicaoDoPedido`, `pedidoComACondicao`) mora em
 * lib/condicoes/seloResultante.ts, para a frase pura (`fraseDoSelo`) usar a mesma função que põe o selo. Os nomes seguem
 * exportados daqui para quem já os importava.
 */
export { condicaoDoPedido, pedidoComACondicao, type CondicaoDoPedido }

/**
 * PENDENCIAS do rework, nº 6: TODO selo que a store cria nasce por aqui (`criarSelo` com `pedidoComACondicao`),
 * para o que tem nome de condição congelar a regra dela (D2) por qualquer caminho: o "Pôr selo", o golpe, a
 * passiva, o gatilho, a preparação, o contador, o "Ajustar" e o cansaço. Nome que não é condição = o selo de sempre.
 */
export function criarSeloComACondicao(tokenId: string, pedido: SeloDoGolpe, onde: Parameters<typeof criarSelo>[2], criadas: readonly CondicaoPropria[], quemPos: string | null): SeloDaBatalha {
  return criarSelo(tokenId, pedidoComACondicao(pedido, criadas, quemPos), onde)
}

/**
 * A condição do selo de antes, achada de novo para as pilhas: pelo `condId` congelado (o catálogo, a de fábrica, as das
 * fichas); sem ele, pelo nome (fora o "só o nome"). A variação e a própria moram na técnica (D4): só o pedido novo da
 * mesma (`doNovo`, o mesmo `condId` e o mesmo rótulo) as traz de volta; sem ele, `null` (só a conta das pilhas muda).
 */
function condicaoDoSeloNaMesa(antes: SeloDaBatalha, criadas: readonly CondicaoPropria[], doNovo: CondicaoDoPedido | null): CondicaoMontada | null {
  const regras = antes.regras
  if (regras === undefined) return antes.semRegra === true ? null : condicaoDoSelo(antes.nome, criadas)
  if (regras.variacao !== undefined || regras.condId.startsWith(PREFIXO_DA_PROPRIA)) return doNovo !== null && doNovo.montada.id === regras.condId && doNovo.variacao === regras.variacao ? doNovo.montada : null
  return condicaoDoCatalogo(regras.condId, criadas)?.montada ?? null
}

/**
 * O personagem que pôs o selo, quando o selo sabe (a Marca "só de quem pôs", ou o `posPor` das condições que guardam quem
 * pôs); `null` = não sabe. Um lugar só para as pilhas e para o que o gatilho do selo põe (L5d, a sobra da AGR nº 2).
 */
export function quemPosDoSelo(selo: Pick<SeloDaBatalha, 'marcaDe' | 'posPor'>): string | null {
  return selo.marcaDe ?? selo.posPor ?? null
}

/**
 * D7: o selo de antes com `pilhas` pilhas, pela condição dele achada de novo (`condicaoDoSeloNaMesa`), com a mesma força
 * de quando pegou (D6: a força não muda quando pega de novo). Exportada para o gatilho também somar a pilha (PENDENCIAS
 * nº 5). `doNovo` = a condição que o pedido novo escolheu (a variação e a própria da técnica que acertou de novo).
 * B36: a condição editada com o selo em campo soma pela versão de que ele nasceu; só o "Atualizar" o leva à nova.
 */
export function comPilhasDaMesa(
  criadas: readonly CondicaoPropria[],
  doNovo: CondicaoDoPedido | null = null,
  atributoDeQuemPos: ((atributo: string) => number) | null = null,
): (antes: SeloDaBatalha, pilhas: number) => SeloDaBatalha {
  return (antes, pilhas) => {
    const condicao = condicaoDoSeloNaMesa(antes, criadas, doNovo)
    if (condicao === null) return { ...antes, pilhas }
    const quemPos = quemPosDoSelo(antes)
    const forca = antes.regras?.forca
    // Agarrão completo (30/11): o Efeito na vez pelo atributo de quem pôs em número dos dois lados, para a pilha nova o multiplicar.
    const com = (montada: CondicaoMontada, quantas: number) => vezEmNumeros(traducaoDaCondicao(montada, antes, criadas, quantas, quemPos, forca), atributoDeQuemPos)
    const deAntes = antes.regras === undefined || moraNaTecnica(antes) ? [] : versoesDeAntes(antes.regras.condId).map(montarCondicao)
    const versoes = [condicao, ...deAntes].map((montada) => ({ montada, selo: com(montada, antes.pilhas ?? 1) }))
    const nasceuDe = antes.regras === undefined ? null : versaoDoSelo(antes, antes.regras, versoes.map(({ selo }) => selo))
    const { montada, selo: antigo } = versoes.find(({ selo }) => selo === nasceuDe) ?? versoes[0]
    return seloComPilhas(antes, pilhas, antigo, com(montada, pilhas))
  }
}

/** A entrada do selo como a store a grava: os selos de agora e a parte do Desfazer (o selo novo e os que o contra apagou, ou o de antes renovado). Não entrou = `null`. */
export function selosDaEntrada(entrada: EntradaDoSelo): { selos: SeloDaBatalha[]; parte: Reversao; trocados?: SeloDaBatalha[] } | null {
  switch (entrada.tipo) {
    case 'entrou': {
      const doSelo: Reversao = { tipo: 'selo', seloId: entrada.selo.id, antes: null }
      const apagados = entrada.apagados.map((apagado): Reversao => ({ tipo: 'selo', seloId: apagado.id, antes: apagado }))
      // Kit magnético (lacuna 8): os que saíram de outra ficha pelo "um alvo por vez" vão para a linha (`comOsTrocados`).
      const trocados = tiradosDeOutroAlvo(entrada)
      return { selos: entrada.selos, parte: apagados.length === 0 ? doSelo : { tipo: 'composta', partes: [doSelo, ...apagados] }, ...(trocados.length === 0 ? {} : { trocados }) }
    }
    case 'renovou':
    case 'pilha':
      return { selos: entrada.selos, parte: { tipo: 'selo', seloId: entrada.antes.id, antes: entrada.antes, editado: true } }
    default:
      return null
  }
}

/** O ajuste da ficha de um Efeito na vez "ao entrar" (fixo); `null` = o motor ainda não o faz ao entrar (tirar SP ou Escudo: E5). */
function ajusteAoEntrar(efeito: EfeitoNaVez, selos: readonly SeloDaBatalha[], tokenId: string): { ajustes: (atual: Personagem, sistema: SistemaDeRpg) => readonly Ajuste[]; texto: string } | null {
  if (efeito.faz === 'da' && efeito.recurso === 'vida') {
    const cura = curaComOsSelos(efeito.v, selos, tokenId)
    return { ajustes: (atual, sistema) => ajustesDaCura(atual, sistema, cura), texto: `+${cura} HP` }
  }
  if (efeito.faz === 'da') {
    const recurso = efeito.recurso === 'sp' ? 'sp' : 'escudo'
    return { ajustes: (atual, sistema) => ajustesDoRecursoDaCura(atual, sistema, recurso, efeito.v), texto: `+${efeito.v} ${recurso === 'sp' ? 'SP' : 'de Escudo'}` }
  }
  if (efeito.recurso === 'vida') return { ajustes: (atual, sistema) => ajustesDoDano(atual, sistema, efeito.v, efeito.direto === true), texto: `-${efeito.v} HP` }
  return null
}

/**
 * Q6: o selo do golpe no alvo que ele ACERTOU (resolvido com saída que pega). Sem selo, sem acerto, barrado,
 * igual ou no teto: `null`. `fixarQueda` = a queda em % em números com o atributo do alvo (D10), depois da
 * condição traduzida (a queda em % do Enfraquecido vem dela).
 */
function seloDoGolpe(
  turnos: TurnosDaCena,
  golpe: GolpeDaBatalha,
  alvo: AlvoDoGolpe,
  criadas: readonly CondicaoPropria[],
  fixarQueda: (pedido: SeloDoGolpe) => SeloDoGolpe,
  atributoDeQuemPos: ((atributo: string) => number) | null,
): { selos: SeloDaBatalha[]; parte: Reversao; trocados?: SeloDaBatalha[] } | null {
  // Fase 5 (B16): quem passou no teste da Explosão toma metade, mas o selo não pega.
  if (golpe.selo === undefined || alvo.saida === undefined || !pegaOSelo(alvo.saida) || alvo.passouNoTeste === true) return null
  // Rework das condições (D2): o selo leva a regra da condição congelada (a de fábrica ou a criada da mesa).
  // Agarrão completo (30/11): o Efeito na vez pelo atributo de quem pôs vira número com o atributo de quem bateu agora.
  const pedido = vezEmNumeros(fixarQueda(pedidoComACondicao(golpe.selo, criadas, golpe.atacantePersonagemId)), atributoDeQuemPos)
  // Rework das habilidades (PLANO.md D10, decisão 12): o Diminui atributo que o alvo já tem desta técnica só recomeça o prazo (não soma outra queda).
  const comQueda = seloComQuedaNoToken(turnos.selos, alvo.tokenId, pedido)
  if (comQueda !== undefined) {
    const depois: SeloDaBatalha = { ...comQueda, turnos: pedido.turnos, total: pedido.turnos }
    return { selos: (turnos.selos ?? []).map((selo) => (selo.id === comQueda.id ? depois : selo)), parte: { tipo: 'selo', seloId: comQueda.id, antes: comQueda, editado: true } }
  }
  // Rework das condições ("ao entrar"): a Contra-condição, o "se ganhar de novo" (o Queimando renova, o Envenenado soma pilha) e o teto.
  const selo = criarSelo(alvo.tokenId, pedido, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), origem: golpe.nome })
  // Condições personalizáveis (D4): a variação e a própria da técnica somam pilha pela condição que ela escolheu.
  return selosDaEntrada(entradaDoSelo(turnos.selos, selo, { comPilhas: comPilhasDaMesa(criadas, condicaoDoPedido(golpe.selo, criadas), atributoDeQuemPos) }))
}

/**
 * E6c: as condições do acerto do item como selos da batalha (a mesa sem condição na ficha, o token sem
 * ficha): os turnos da duração ("até o fim da batalha" = sem turnos, sai com ela), a vida por vez da de
 * regra `vida` e o corte da de regra `cura`, pelo catálogo (LC-3, nº 15: as criadas da mesa também, como a técnica).
 */
function selosDasCondicoesDoAcerto(aoAcertar: Pick<AoAcertarDoGolpe, 'condicoes'>, criadas: readonly CondicaoPropria[]): SeloDoGolpe[] {
  return aoAcertar.condicoes.flatMap((condicao): SeloDoGolpe[] => {
    const pedido: SeloDoGolpe = { nome: condicao.nome, turnos: typeof condicao.duracao === 'number' ? condicao.duracao : null, natureza: 'debuff' }
    // LC-3c (nº 5 no item): as pilhas, a força e a variação vão no pedido, como as do selo da técnica (`pedidoComACondicao` resolve).
    if (condicao.pilhas !== undefined) pedido.pilhas = condicao.pilhas
    if (condicao.forca !== undefined) pedido.forca = condicao.forca
    if (condicao.ajuste !== undefined) pedido.ajuste = condicao.ajuste
    // Rework das condições (D4): só o número próprio da peça do item vai no pedido; a regra da condição vem da tradução (`seloDoGolpe`).
    const doCatalogo = condicao.n === undefined ? null : condicaoDoCatalogoPeloNome(condicao.nome, criadas)
    const n = condicao.n ?? 0
    if (doCatalogo?.regra === 'vida' && n > 0) pedido.porVez = n
    if (doCatalogo?.regra === 'cura' && n > 0) pedido.regra = { curaRecebida: -n }
    return ehNomeDeSelo(pedido.nome) ? [pedido] : []
  })
}

/** Os selos presos ao núcleo da store. */
/**
 * O que o acerto deixou: os selos de agora, a parte do Desfazer e, bug do dono (30/11/2026), o combate de quem bateu
 * com a condição que a técnica mantida dele pôs (`condicoesDaMantida`). Quem grava usa `comOSelado`.
 */
export interface SeladoNoAcerto {
  selos: SeloDaBatalha[]
  parte: Reversao
  trocados?: SeloDaBatalha[]
  combate?: { personagemId: string; depois: CombateDoPersonagem }
}

/** Os turnos com o que o acerto deixou: os selos e, se a mantida guardou a condição, o combate de quem bateu. */
export function comOSelado(turnos: TurnosDaCena, selado: SeladoNoAcerto): TurnosDaCena {
  const { combate } = selado
  if (combate === undefined) return { ...turnos, selos: selado.selos }
  return { ...turnos, selos: selado.selos, combate: { ...(turnos.combate ?? {}), [combate.personagemId]: combate.depois } }
}

export function criarSelos(nucleo: NucleoDaBatalha) {
  const { mesa, deps, mesaDoRpg, cenaDe, gravarCena } = nucleo
  /** L7 (MUR): as casas da Muralha da cena agora, que o deslocamento da mesa trata como parede. */
  const muralhaDa = (sceneKey: string) => casasDaMuralha(cenaDe(sceneKey)?.turnos.zonas)
  /** D2: as condições criadas da mesa (a de fábrica vale em toda mesa; o treino não tem criadas; a Arena lê o catálogo do mestre, L1). */
  const criadas = (): readonly CondicaoPropria[] => catalogoDaMesa(mesa)

  /**
   * "Ao entrar" (E3): os Efeitos na vez da condição que valem quando o selo entra (Protegido: +30 de Escudo), na
   * ficha de quem o recebeu, com o Desfazer junto. A ficha que não grava fica sem (o selo já entrou).
   */
  const efeitosAoEntrar = (selo: SeloDaBatalha, personagemId: string | null, quem: string, selos: readonly SeloDaBatalha[]): { partes: Reversao[]; notas: string[] } => {
    const partes: Reversao[] = []
    const notas: string[] = []
    if (personagemId === null) return { partes, notas }
    for (const efeito of selo.regras?.vez ?? []) {
      if (efeito.quando !== 'entrar' || efeito.conta !== 'fixo' || efeito.v <= 0) continue
      const ajuste = ajusteAoEntrar(efeito, selos, selo.tokenId)
      const feitas = ajuste === null ? null : mexerNaFicha(mesa, personagemId, ajuste.ajustes, quem)
      if (ajuste === null || feitas === null || feitas === 'recusada') continue
      partes.push(...reversaoDaFicha(personagemId, feitas))
      notas.push(`${selo.nome}: ${ajuste.texto}`)
    }
    return { partes, notas }
  }

  /** Os selos que acabaram de entrar no token (os ids que `antes` não tinha). */
  const entraramNoToken = (antes: readonly SeloDaBatalha[] | undefined, depois: readonly SeloDaBatalha[], tokenId: string): SeloDaBatalha[] => {
    const eram = new Set((antes ?? []).map((selo) => selo.id))
    return depois.filter((selo) => selo.tokenId === tokenId && !eram.has(selo.id))
  }

  /**
   * Rework das condições (D2, "ao entrar"): o selo que a store põe direto numa ficha (o "em quem usa" da técnica, o
   * da reação em quem atacou), pelo mesmo caminho do selo do golpe: a condição do nome congelada (D4: os números do
   * pedido vencem), a queda em % em números com o atributo de quem leva, a Contra-condição, o "se ganhar de novo",
   * as pilhas e o Efeito na vez "ao entrar". `quemPos` = o personagem que pôs (a Marca "só de quem pôs").
   * Barrado, igual ou no teto = `null` (nada muda); `notas` = o que o "ao entrar" fez, para a linha. L5 (PIL): e o
   * estouro das pilhas, na hora (`estouroDasPilhas`).
   */
  const seloPostoNaFicha = (
    turnos: TurnosDaCena,
    onde: { tokenId: string; personagemId: string | null },
    pedido: SeloDoGolpe,
    quem: { autor: AutorDaAcao; quemPos: string | null; origem?: string },
  ): { selos: SeloDaBatalha[]; parte: Reversao; notas: string[] } | null => {
    const posto = seloPostoSemEstouro(turnos, onde, pedido, quem)
    const estouro = posto === null ? null : estouroDasPilhas(turnos, posto.selos, onde, quem.autor)
    if (posto === null || estouro === null) return posto
    return { selos: estouro.selos, parte: { tipo: 'composta', partes: [posto.parte, ...estouro.partes] }, notas: [...posto.notas, ...estouro.notas] }
  }

  /**
   * L5 (PIL, a Toxina Cumulativa da Sombra): o gatilho "Ao chegar a N pilhas" dos selos de `onde.tokenId` que juntaram
   * N agora (`estourosDasPilhas`). As peças caem em quem tem o selo NA HORA, como o gatilho da vez (`stores/batalha/vez.ts`):
   * o dano direto no HP, a cura com o corte das condições, a condição pelo "Pôr selo" de sempre (a do nome congelada, a
   * Contra-condição, as pilhas; sem estourar de novo) e o "tira condição". "Some" tira o selo; "continua" o marca. Tudo
   * com o Desfazer junto. `null` = nada estourou; `notas` = a frase de cada estouro para a linha.
   */
  const estouroDasPilhas = (
    turnos: TurnosDaCena,
    selos: readonly SeloDaBatalha[],
    onde: { tokenId: string; personagemId: string | null },
    autor: AutorDaAcao,
  ): { selos: SeloDaBatalha[]; partes: Reversao[]; notas: string[] } | null => {
    const estouros = estourosDasPilhas(selos, onde.tokenId)
    if (estouros.disparos.length === 0) return null
    let agora = estouros.selos
    const partes: Reversao[] = [
      ...estouros.contados.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo, editado: true })),
      ...estouros.sairam.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo })),
    ]
    const notas: string[] = []
    for (const disparo of estouros.disparos) {
      const extras: string[] = []
      for (const peca of disparo.pecas) {
        if (peca.tipo === 'condicao') {
          // L5d (sobra da AGR nº 2): quem pôs a condição do estouro é quem pôs a que estourou (o Efeito na vez pelo atributo dele vira número).
          const posto = seloPostoSemEstouro({ ...turnos, selos: agora }, onde, pedidoDaPecaDoGatilho(peca, criadas()), { autor, quemPos: quemPosDoSelo(disparo.selo), origem: disparo.selo.nome })
          if (posto === null) {
            extras.push(`${peca.nome} não pegou`)
            continue
          }
          agora = posto.selos
          partes.push(posto.parte)
          extras.push(...posto.notas)
        } else if (peca.tipo === 'tirar') {
          const saem = selosQueALimpezaTira(agora, onde.tokenId, peca.nome === null ? undefined : { nomes: [peca.nome] }).filter((selo) => selo.id !== disparo.selo.id && selo.daPastilha !== true)
          const ids = new Set(saem.map((selo) => selo.id))
          agora = agora.filter((selo) => !ids.has(selo.id))
          partes.push(...saem.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo })))
        } else if (onde.personagemId !== null) {
          const vida = agora
          const ajustes =
            peca.tipo === 'dano'
              ? (atual: Personagem, sistema: SistemaDeRpg) => ajustesDoDano(atual, sistema, peca.valor, true)
              : (atual: Personagem, sistema: SistemaDeRpg) => ajustesDaCura(atual, sistema, curaComOsSelos(peca.fixo, vida, onde.tokenId))
          const feitas = mexerNaFicha(mesa, onde.personagemId, ajustes, quemNaFicha(autor))
          if (feitas !== null && feitas !== 'recusada') partes.push(...reversaoDaFicha(onde.personagemId, feitas))
        }
      }
      notas.push(textoDoEstouro(disparo, extras))
    }
    return { selos: agora, partes, notas }
  }

  /** O "Pôr selo" na ficha sem conferir o estouro das pilhas (o estouro põe a condição dele por aqui, sem estourar de novo). */
  const seloPostoSemEstouro = (
    turnos: TurnosDaCena,
    onde: { tokenId: string; personagemId: string | null },
    pedido: SeloDoGolpe,
    quem: { autor: AutorDaAcao; quemPos: string | null; origem?: string },
  ): { selos: SeloDaBatalha[]; parte: Reversao; notas: string[] } | null => {
    const dele = onde.personagemId === null ? undefined : mesaDoRpg().personagens.find((candidato) => candidato.id === onde.personagemId)
    // Agarrão completo (30/11): e o Efeito na vez pelo atributo de quem pôs, em número (`vezEmNumeros`).
    const resolvido = vezEmNumeros(quedaEmNumeros(pedidoComACondicao(pedido, criadas(), quem.quemPos), atributoDeAgora(turnos, onde.tokenId, dele, mesaDoRpg().sistema)), atributoDeQuemPos(turnos, quem.quemPos))
    const selo = criarSelo(onde.tokenId, resolvido, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), ...(quem.origem === undefined ? {} : { origem: quem.origem }) })
    const entrada = entradaDoSelo(turnos.selos, selo, { comPilhas: comPilhasDaMesa(criadas(), null, atributoDeQuemPos(turnos, quem.quemPos)) })
    const gravada = selosDaEntrada(entrada)
    if (gravada === null) return null
    const aoEntrar = entrada.tipo === 'entrou' ? efeitosAoEntrar(selo, onde.personagemId, quemNaFicha(quem.autor), gravada.selos) : { partes: [], notas: [] }
    const trocados = gravada.trocados ?? []
    const notas = trocados.length === 0 ? aoEntrar.notas : [...aoEntrar.notas, textoDosTrocados(trocados, nomeDoTokenNa(turnos, mesaDoRpg().personagens))]
    return { selos: gravada.selos, parte: aoEntrar.partes.length === 0 ? gravada.parte : { tipo: 'composta', partes: [gravada.parte, ...aoEntrar.partes] }, notas }
  }

  /**
   * F2 (fatia B): o selo do golpe no alvo acertado, com a disputa da mecânica
   * à mão (Corta Cenoura: d20 + FOR com vantagem contra d20 + RES do alvo): o
   * app rola e o selo só pega se quem usou vencer. O resultado vai no alvo
   * (`disputa`) para a linha do golpe. Sem disputa: o selo de sempre.
   */
  const seloNoAcerto = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe): { selado: SeladoNoAcerto | null; alvo: AlvoDoGolpe; testes: readonly TesteDaOrigem[] } => {
    // Dados 3D, E3: os testes rolados neste acerto (a disputa, o teste do selo, o do Mover), na ordem; quem chama faz os efeitos.
    const testes: TesteDaOrigem[] = []
    const anotar: AnotarTeste = (origem, teste) => {
      testes.push({ origem, teste })
    }
    // Bug do dono (30/11/2026, o Abraço Armado): a técnica mantida guarda as condições que pôs (para parar quando saem).
    return { ...comAsCondicoesDaMantida(turnos, golpe, seloNoAcertoSemAMantida(sceneKey, turnos, golpe, alvo, anotar)), testes }
  }

  /**
   * Bug do dono (30/11/2026): os selos que a técnica MANTIDA do golpe (`golpe.selo.cartaoId`, ainda nas `mantidas` de
   * quem bateu, com "para quando a condição sair do alvo") acabou de pôr no alvo vão para o registro dela
   * (`condicoesDaMantida`); a parte "combate" vai no Desfazer do golpe. Quem chama aplica o `combate` (`comOSelado`).
   */
  const comAsCondicoesDaMantida = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, feito: { selado: SeladoNoAcerto | null; alvo: AlvoDoGolpe }): { selado: SeladoNoAcerto | null; alvo: AlvoDoGolpe } => {
    const { selado } = feito
    const cartaoId = golpe.selo?.cartaoId
    const quemPos = golpe.atacantePersonagemId
    if (selado === null || cartaoId === undefined || quemPos === null) return feito
    const antes = turnos.combate?.[quemPos]
    if (antes === undefined || !(antes.mantidas ?? []).includes(cartaoId)) return feito
    const { personagens, sistema } = mesaDoRpg()
    const dono = personagens.find((candidato) => candidato.id === quemPos)
    const cartao = dono === undefined || sistema === null ? null : (tecnicaPorId(dono, sistema, cartaoId)?.cartao ?? null)
    if (mantidaDe(cartao ?? cartaoId)?.paraComACondicao !== true) return feito
    let depois = antes
    for (const selo of selado.selos) {
      if (selo.tokenId === feito.alvo.tokenId && selo.cartaoId === cartaoId) depois = comCondicaoDaMantida(depois, cartaoId, { seloId: selo.id, tokenId: selo.tokenId, nome: selo.nome })
    }
    if (depois === antes) return feito
    const parte: Reversao = { tipo: 'composta', partes: [selado.parte, { tipo: 'combate', personagemId: quemPos, antes, depois }] }
    return { ...feito, selado: { ...selado, parte, combate: { personagemId: quemPos, depois } } }
  }

  const seloNoAcertoSemAMantida = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, anotar: AnotarTeste): { selado: ReturnType<typeof seloDoGolpe>; alvo: AlvoDoGolpe } => {
    const dosSelos = selosNoAcerto(turnos, golpe, alvo, anotar)
    // ITENS REFEITOS, E6c: depois dos selos, o "Ao acertar" do item (a condição na ficha, o empurrão), com o Desfazer junto.
    const doItem = itemNoAcerto(sceneKey, dosSelos.selado === null ? turnos : { ...turnos, selos: dosSelos.selado.selos }, golpe, dosSelos.alvo)
    const comItem: { selado: { selos: SeloDaBatalha[]; parte: Reversao } | null; alvo: AlvoDoGolpe } =
      doItem === null ? dosSelos : { selado: dosSelos.selado === null ? doItem.selado : { selos: doItem.selado.selos, parte: { tipo: 'composta', partes: [dosSelos.selado.parte, doItem.selado.parte] } }, alvo: doItem.alvo }
    // Kit magnético (E3): depois do item, o Mover do golpe (o alvo puxado ou empurrado, ou quem usa até ele), com o Desfazer junto.
    const doMover = moverNoAcerto(sceneKey, comItem.selado === null ? turnos : { ...turnos, selos: comItem.selado.selos }, golpe, comItem.alvo, anotar)
    const juntos: { selado: { selos: SeloDaBatalha[]; parte: Reversao } | null; alvo: AlvoDoGolpe } =
      doMover === null ? comItem : { selado: comItem.selado === null ? doMover.selado : { selos: doMover.selado.selos, parte: { tipo: 'composta', partes: [comItem.selado.parte, doMover.selado.parte] } }, alvo: doMover.alvo }
    if (juntos.selado === null) return juntos
    // Rework das condições ("ao entrar"): o Efeito na vez de cada selo que entrou agora (o Protegido dá o Escudo).
    const { selos, parte } = juntos.selado
    const efeitos = entraramNoToken(turnos.selos, selos, alvo.tokenId).map((selo) => efeitosAoEntrar(selo, alvo.personagemId, quemNaFicha(golpe.autor), selos))
    // L5 (PIL): a Toxina que juntou as N pilhas neste acerto estoura na hora (o 5º acerto já paralisa).
    const estouro = estouroDasPilhas(turnos, selos, { tokenId: alvo.tokenId, personagemId: alvo.personagemId }, golpe.autor)
    const partes = [...efeitos.flatMap((efeito) => efeito.partes), ...(estouro?.partes ?? [])]
    if (partes.length === 0) return juntos
    const notas = [...efeitos.flatMap((efeito) => efeito.notas), ...(estouro?.notas ?? [])].join('; ')
    const comNota: AlvoDoGolpe = { ...juntos.alvo, disputa: juntos.alvo.disputa === undefined || juntos.alvo.disputa === '' ? notas : `${juntos.alvo.disputa}; ${notas}` }
    return { selado: { selos: estouro?.selos ?? selos, parte: { tipo: 'composta', partes: [parte, ...partes] } }, alvo: comNota }
  }

  /**
   * ITENS REFEITOS, E6c: o "Ao acertar" do item (`golpe.aoAcertar`, a arma e a bala do tiro) no alvo que o
   * golpe ACERTOU. As condições vão para a FICHA dele (o espelho entra na hora); na mesa sem condição na
   * ficha (o treino, a Arena) ou no token sem ficha, viram selo da batalha. O empurrão move o token pela mesa
   * (A5). O texto do alvo na linha do golpe diz o que houve. `null` = nada a fazer.
   */
  const itemNoAcerto = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe): { selado: { selos: SeloDaBatalha[]; parte: Reversao }; alvo: AlvoDoGolpe } | null => {
    const aoAcertar = golpe.aoAcertar
    if (aoAcertar === undefined || alvo.saida === undefined || !pegaOSelo(alvo.saida) || alvo.passouNoTeste === true) return null
    let selos: SeloDaBatalha[] = [...(turnos.selos ?? [])]
    const partes: Reversao[] = []
    const notas: string[] = []
    const naFicha = alvo.personagemId === null ? null : porCondicoesDoAcerto(mesa, alvo.personagemId, aoAcertar)
    if (naFicha !== null) {
      partes.push(naFicha.parte)
      notas.push(`${aoAcertar.condicoes.map((condicao) => condicao.nome).join(', ')} na ficha`)
      // L5d ("Ficou da L5b" (b)): a condição que juntou N pilhas na ficha estourou agora; o dano e a cura dela na vida, com o Desfazer da linha.
      const { personagemId } = alvo
      if (naFicha.disparos.length > 0 && personagemId !== null) {
        const nome = nomeDoTokenNa(turnos, mesa.personagens())(alvo.tokenId)
        notas.push(...naFicha.disparos.map((disparo) => textoDoDisparo(disparo, nome)))
        // Um de cada vez: o ajuste da vida é o valor final, e a cura lê a vida depois do dano.
        const naVida = (ajustes: (atual: Personagem, sistema: SistemaDeRpg) => ReturnType<typeof ajustesDoDano>): void => {
          const feitas = mexerNaFicha(mesa, personagemId, ajustes, quemNaFicha(MESTRE))
          if (feitas !== null && feitas !== 'recusada') partes.push(...reversaoDaFicha(personagemId, feitas))
        }
        if (naFicha.dano > 0) naVida((atual, sistema) => ajustesDoDano(atual, sistema, naFicha.dano, true))
        if (naFicha.cura > 0) naVida((atual, sistema) => ajustesDaCura(atual, sistema, naFicha.cura))
      }
      const espelho = alvo.personagemId === null ? null : espelhoNaHora(mesa, sceneKey, selos, alvo.tokenId, alvo.personagemId, turnos.rodada)
      if (espelho !== null) {
        partes.push(...espelho.partes)
        selos = espelho.selos
      }
    } else if (!condicoesNaFicha(mesa) || alvo.personagemId === null) {
      // O treino, a Arena e o token sem ficha: a condição fica só nesta batalha, como o selo de uma técnica.
      for (const pedido of selosDasCondicoesDoAcerto(aoAcertar, criadas())) {
        const feito = seloDoGolpe({ ...turnos, selos }, { ...golpe, nome: aoAcertar.origem, selo: pedido }, alvo, criadas(), (resolvido) => quedaFixadaNoAlvo(resolvido, alvo, turnos), atributoDeQuemPos(turnos, golpe.atacantePersonagemId, golpe.atacanteTokenId))
        if (feito === null) continue
        partes.push(feito.parte)
        selos = feito.selos
      }
    }
    const casas = aoAcertar.empurrar ?? 0
    if (casas > 0 && mesa.empurrarToken !== undefined) {
      const empurrao = mesa.empurrarToken(sceneKey, alvo.tokenId, golpe.atacanteTokenId, casas)
      if (empurrao !== null && empurrao.casas > 0) partes.push({ tipo: 'empurrao', tokenId: alvo.tokenId, empurrao: { de: empurrao.de, para: empurrao.para, casas: empurrao.casas } })
      if (empurrao !== null) notas.push(textoDoDeslocamento({ quem: 'alvo', rumo: 'longe' }, empurrao.casas, 'fim', '', ''))
    }
    if (partes.length === 0 && notas.length === 0) return null
    const texto = notas.join('; ')
    const comTexto: AlvoDoGolpe = texto === '' ? alvo : { ...alvo, disputa: alvo.disputa === undefined || alvo.disputa === '' ? texto : `${alvo.disputa}; ${texto}` }
    return { selado: { selos, parte: { tipo: 'composta', partes } }, alvo: comTexto }
  }

  /**
   * Kit magnético (E3, D7): o teste do Mover no alvo (sempre "contra deslocamento"): a Resiste dele dá vantagem ou o deixa
   * imune; sem teste no Mover, o "testa sempre" da Resiste pede um (o atributo contra a CD fixa). `move` = falhou (ou não
   * houve teste); `texto` = a rolagem para a linha do golpe ('' = nada rolado), com os `segredos` dela (B34).
   */
  const testeDoMover = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, mover: MoverDoGolpe, alvo: AlvoDoGolpe, anotar: AnotarTeste): { move: boolean; texto: string; segredos?: readonly TrechoDaFicha[] } => {
    const { personagens, sistema } = mesaDoRpg()
    const resiste = alvo.personagemId === null ? undefined : personagens.find((candidato) => candidato.id === alvo.personagemId)
    const combate = resiste === undefined ? undefined : turnos.combate?.[resiste.id]
    const selosDele = nomesDosSelos(turnos.selos, alvo.tokenId)
    const resistencia = resistenciaDaFicha(resiste, combate, 'deslocamento', sistema, selosDele, turnos)
    const segredos = trechosDaResistencia(resistencia, resiste)
    if (resistencia?.como === 'imune') return { move: false, texto: `${textoDaResistencia(resistencia)}, não se move`, segredos }
    const sempre = mover.teste === undefined ? testeSempreDaFicha(resiste, combate, 'deslocamento', sistema, selosDele, turnos) : null
    const teste: TesteDoSeloNoGolpe | null = mover.teste ?? (sempre === null ? null : { atributoId: sempre.atributoId, cd: { tipo: 'fixa', cd: sempre.cd }, contra: 'deslocamento' })
    if (teste === null) return { move: true, texto: resistencia === null ? '' : textoDaResistencia(resistencia), segredos }
    const usa = personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
    // O "testa sempre" é contra a CD fixa da própria Resiste: não precisa da ficha de quem usa.
    if (resiste === undefined || sistema === null || (usa === undefined && sempre === null)) return { move: true, texto: TEXTO_DO_ALVO_SEM_FICHA }
    const doAlvo = { personagem: resiste, bonus: bonusDaBatalhaNaCena(turnos, alvo.tokenId, resiste, sistema) }
    // L4 (FOR, nº 9b): a CD por fórmula lê o acumulador de quem usa pelo nome.
    const deQuemUsa = usa === undefined ? doAlvo : { personagem: usa, bonus: bonusDaBatalhaNaCena(turnos, golpe.atacanteTokenId, usa, sistema), acumuladores: turnos.combate?.[usa.id]?.acumuladores }
    const disputa = disputaComAResistencia(disputaDoTesteDoSelo(teste), resistencia)
    const resultado = rolarDisputa(disputa, { testa: doAlvo, usa: deQuemUsa, resiste: deQuemUsa, alvo: doAlvo }, sistema, golpe.carga ?? 0, deps.rolarD20)
    // Dados 3D, E3: o alvo resiste ao Mover (o MESMO d20 do texto).
    const naTela = testeDaDisputa(resultado, disputa, { tokenId: alvo.tokenId, lado: 'alvo', contraTokenId: golpe.atacanteTokenId }, sistema)
    if (naTela !== null) anotar('mover', naTela)
    const move = quemUsaVence(resultado, 'alvo')
    const atributo = sistema.atributos.find((candidato) => candidato.id === teste.atributoId)?.nome.trim()
    const quem = atributo === undefined || atributo === '' ? teste.atributoId : atributo
    const antes = resistencia === null ? '' : `${textoDaResistencia(resistencia)}; `
    const rolagem = textoDaDisputa(resultado)
    const comOSempre = sempre === null ? rolagem : `${rolagem} (${sempre.nome}: testa sempre)`
    if (sempre !== null && resiste.tipo === 'npc') segredos.push({ trecho: comOSempre, publico: rolagem, de: resiste.id })
    return { move, texto: `${antes}${quem}: ${comOSempre}${move ? '' : ', não se move'}`, segredos }
  }

  /** Kit magnético (E3): a colisão (dano comum, sem reação e sem tipo) na ficha do token; o Desfazer junto. Token sem ficha na luta = nada. */
  const danoDaColisao = (turnos: TurnosDaCena, tokenId: string, dano: number, golpe: GolpeDaBatalha): Reversao[] => {
    const personagemId = personagemDoTokenNa(turnos)(tokenId)
    if (personagemId === null || personagemId === undefined) return []
    const feitas = mexerNaFicha(mesa, personagemId, (atual, sistema) => ajustesDoDano(atual, sistema, dano, false), quemNaFicha(golpe.autor))
    return feitas === null || feitas === 'recusada' ? [] : reversaoDaFicha(personagemId, feitas)
  }

  /**
   * Kit magnético (PLANO.md E3, D6, D10): o Mover do golpe (`golpe.mover`) no alvo que ele ACERTOU (não passou no teste
   * da técnica). O alvo testa (`testeDoMover`); falhou, ou sem teste, anda pelo caminho único (`mesa.deslocarToken`): para
   * longe de quem usa ou na direção dele. Quem usa (`quem: 'quemUsa'`) anda até o PRIMEIRO alvo, sem teste, sem gastar
   * blocos. Parou em parede ou ficha antes do fim = a colisão em quem andou e na ficha batida; terminou colado no puxão =
   * a condição do puxado. Sem mapa (a Arena, o treino): a nota "sem mapa: o mestre move". `null` = nada a fazer.
   */
  const moverNoAcerto = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, anotar: AnotarTeste): { selado: { selos: SeloDaBatalha[]; parte: Reversao }; alvo: AlvoDoGolpe } | null => {
    const mover = golpe.mover
    // L7 (MOV): a casa escolhida não depende de acerto: quem usa vai até ela quando o golpe sai (`saltoDoGolpe`).
    if (mover === undefined || mover.ate === 'casa' || alvo.saida === undefined || !pegaOSelo(alvo.saida) || alvo.passouNoTeste === true) return null
    if ((mover.quem === 'quemUsa' || mover.ate === 'troca') && golpe.alvos[0]?.tokenId !== alvo.tokenId) return null
    let selos: SeloDaBatalha[] = [...(turnos.selos ?? [])]
    const partes: Reversao[] = []
    const notas: string[] = []
    const segredos: TrechoDaFicha[] = []
    let choques: AlvoDoGolpe['choques'] = alvo.choques
    const fechar = (): { selado: { selos: SeloDaBatalha[]; parte: Reversao }; alvo: AlvoDoGolpe } => {
      const texto = notas.filter((nota) => nota !== '').join('; ')
      const comTexto: AlvoDoGolpe = texto === '' ? alvo : { ...alvo, disputa: alvo.disputa === undefined || alvo.disputa === '' ? texto : `${alvo.disputa}; ${texto}` }
      return { selado: { selos, parte: { tipo: 'composta', partes } }, alvo: comOsSegredos(choques === undefined ? comTexto : { ...comTexto, choques }, segredos) }
    }
    if (mover.quem === 'alvo') {
      const teste = testeDoMover(turnos, golpe, mover, alvo, anotar)
      segredos.push(...(teste.segredos ?? []))
      notas.push(teste.texto)
      if (!teste.move) return fechar()
    }
    const nomeDo = nomeDoTokenNa(turnos, mesaDoRpg().personagens)
    if (mover.ate === 'troca') {
      const trocado = trocaDeLugar(sceneKey, golpe, alvo.tokenId, mover.casas, nomeDo)
      partes.push(...trocado.partes)
      notas.push(trocado.nota)
      return fechar()
    }
    const movidoId = mover.quem === 'alvo' ? alvo.tokenId : golpe.atacanteTokenId
    // L7 (MOV): o Vórtice mede o rumo do centro da área (a casa ou a ficha do centro; a área em volta de quem usa = quem usa).
    const deQuem = mover.quem === 'quemUsa' ? alvo.tokenId : mover.de === 'centro' ? (mover.ponto ?? mover.centroId ?? golpe.atacanteTokenId) : golpe.atacanteTokenId
    const plano = textoDoMover(mover)
    const feito = mesa.deslocarToken === undefined ? undefined : mesa.deslocarToken(sceneKey, movidoId, { de: deQuem, rumo: mover.rumo, casas: mover.casas, muralha: muralhaDa(sceneKey) })
    if (feito === undefined || feito === null) {
      notas.push(`${feito === undefined ? 'sem mapa' : 'fora do mapa'}: o mestre move (${plano})`)
      return fechar()
    }
    if (feito.casas > 0) partes.push({ tipo: 'empurrao', tokenId: movidoId, empurrao: { de: feito.de, para: feito.para, casas: feito.casas } })
    const andou = textoDoDeslocamento(mover, feito.casas, feito.parou, nomeDo(golpe.atacanteTokenId), nomeDo(alvo.tokenId))
    notas.push(andou)
    const colisao = mover.colisao ?? 0
    if (feito.paredeEscondida === true) segredos.push(...trechosDaParedeEscondida(andou, colisao))
    if (colisao > 0 && paradaBate(feito.parou)) {
      const batido = typeof feito.parou === 'object' && !ehQueda(feito.parou) ? feito.parou.ficha : null
      partes.push(...danoDaColisao(turnos, movidoId, colisao, golpe), ...(batido === null ? [] : danoDaColisao(turnos, batido, colisao, golpe)))
      if (ehQueda(feito.parou)) notas.push(textoDaBatidaNoChao(colisao))
      else if (batido === null) notas.push(textoDaBatidaNaParede(colisao))
      else {
        const trecho = `${nomeDo(movidoId)} e ${nomeDo(batido)} se chocam: ${colisao} em cada`
        notas.push(trecho)
        choques = [...(choques ?? []), { trecho, tokenId: batido }]
      }
    }
    const condicao = mover.aoChegarColado
    if (condicao !== undefined && mover.quem === 'alvo' && feito.parou === 'colado') {
      const posto = seloDoGolpe({ ...turnos, selos }, { ...golpe, selo: condicao }, alvo, criadas(), (resolvido) => resolvido, atributoDeQuemPos(turnos, golpe.atacantePersonagemId, golpe.atacanteTokenId))
      if (posto !== null) {
        partes.push(posto.parte)
        selos = posto.selos
        notas.push(`fica ${condicao.nome}`)
        if (posto.trocados !== undefined) notas.push(textoDosTrocados(posto.trocados, nomeDo))
      }
    }
    return fechar()
  }

  /**
   * L7 (MOV): a troca de lugar (a Substituição): quem usa salta para a casa do alvo e o alvo para a casa de antes de quem
   * usa, 2 deslocamentos com 1 Desfazer (as 2 partes "empurrao" vão na linha do golpe). O alvo a mais de `casas` casas, a
   * casa barrada (parede no meio) ou a mesa sem mapa: ninguém anda, e a nota diz por quê.
   */
  const trocaDeLugar = (sceneKey: string, golpe: GolpeDaBatalha, alvoId: string, casas: number, nomeDo: (tokenId: string) => string): { partes: Reversao[]; nota: string } => {
    const quemUsaId = golpe.atacanteTokenId
    const casaDe = (tokenId: string) => mesa.posicaoDoToken?.(sceneKey, tokenId)?.casa ?? null
    const deQuemUsa = casaDe(quemUsaId)
    const doAlvo = casaDe(alvoId)
    if (mesa.deslocarToken === undefined || deQuemUsa === null || doAlvo === null) return { partes: [], nota: `sem mapa: o mestre move (troca de lugar com ${nomeDo(alvoId)})` }
    if (distanciaEmCasas(deQuemUsa, doAlvo) > casas) return { partes: [], nota: `${nomeDo(alvoId)} está a mais de ${casas} ${casas === 1 ? 'casa' : 'casas'}: não trocam de lugar` }
    const muralha = muralhaDa(sceneKey)
    const ida = mesa.deslocarToken(sceneKey, quemUsaId, { de: alvoId, rumo: 'salto', casas, muralha })
    if (ida === null || ida.casas === 0) return { partes: [], nota: `${nomeDo(quemUsaId)} não tinha como trocar de lugar com ${nomeDo(alvoId)}` }
    const volta = mesa.deslocarToken(sceneKey, alvoId, { de: deQuemUsa, rumo: 'salto', casas, muralha })
    const idaNoRegistro: Reversao = { tipo: 'empurrao', tokenId: quemUsaId, empurrao: { de: ida.de, para: ida.para, casas: ida.casas } }
    if (volta === null || volta.casas === 0) {
      // O alvo não coube na casa de antes: quem usa volta, e ninguém troca (a mesa nunca fica com 2 fichas na mesma casa).
      mesa.voltarEmpurrao?.(sceneKey, quemUsaId, idaNoRegistro.empurrao)
      return { partes: [], nota: `${nomeDo(alvoId)} não tinha como ir para a casa de ${nomeDo(quemUsaId)}` }
    }
    return { partes: [idaNoRegistro, { tipo: 'empurrao', tokenId: alvoId, empurrao: { de: volta.de, para: volta.para, casas: volta.casas } }], nota: `${nomeDo(quemUsaId)} e ${nomeDo(alvoId)} trocam de lugar` }
  }

  /**
   * L7 (MOV): a casa escolhida (o salto, o teleporte; "pelo chão", o Passo de Tração): quem usa vai até a casa do centro da
   * área quando o golpe sai, acertando ou não. A casa a mais de `casas` casas, ocupada, atrás de parede (no salto, a mesa
   * confere a casa de chegada) ou sem mapa: fica onde está, e a nota diz por quê. `null` = o golpe não tem esse Mover.
   */
  const saltoDoGolpe = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha): { partes: Reversao[]; nota: string } | null => {
    const mover = golpe.mover
    if (mover === undefined || mover.ate !== 'casa') return null
    const nome = nomeDoTokenNa(turnos, mesaDoRpg().personagens)(golpe.atacanteTokenId)
    const de = mesa.posicaoDoToken?.(sceneKey, golpe.atacanteTokenId)?.casa ?? null
    if (mover.ponto === undefined) return { partes: [], nota: `${nome}: sem a casa escolhida, o mestre move` }
    if (mesa.deslocarToken === undefined || de === null) return { partes: [], nota: `sem mapa: o mestre move (${textoDoMover(mover)})` }
    if (distanciaEmCasas(de, mover.ponto) > mover.casas) return { partes: [], nota: `${nome}: a casa escolhida está a mais de ${mover.casas} ${mover.casas === 1 ? 'casa' : 'casas'}` }
    const feito = mesa.deslocarToken(sceneKey, golpe.atacanteTokenId, { de: mover.ponto, rumo: mover.pelo === 'chao' ? 'ate' : 'salto', casas: mover.casas, muralha: muralhaDa(sceneKey) })
    if (feito === null) return { partes: [], nota: `${nome} está fora do mapa: o mestre move` }
    if (feito.casas === 0) return { partes: [], nota: `${nome} não tinha como chegar à casa escolhida` }
    const chegou = mover.pelo !== 'chao' || feito.parou === 'fim'
    const parte: Reversao = { tipo: 'empurrao', tokenId: golpe.atacanteTokenId, empurrao: { de: feito.de, para: feito.para, casas: feito.casas } }
    return { partes: [parte], nota: chegou ? `${nome} ${mover.pelo === 'chao' ? 'anda' : 'salta'} até a casa escolhida` : `${nome} anda ${feito.casas} ${feito.casas === 1 ? 'casa' : 'casas'} e para antes da casa escolhida` }
  }

  /** Os selos do golpe (o da mira ou da técnica, o da bala de texto e os a mais) no alvo acertado. */
  const selosNoAcerto = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, anotar: AnotarTeste): { selado: ReturnType<typeof seloDoGolpe>; alvo: AlvoDoGolpe } => {
    // Rework das habilidades (D10): o selo principal com a queda em % também já vai em números (o mesmo golpe nos outros campos).
    const feito = seloDoGolpeNoAcerto(turnos, golpe.selo?.queda?.emPorcento === true ? { ...golpe, selo: quedaFixadaNoAlvo(golpe.selo, alvo, turnos) } : golpe, alvo, anotar)
    // F2 (revisão da fatia E, Bala de Prata): o selo da bala pega junto, por cima do da mira, do da técnica e da marca.
    // Fase 5: os selos a mais da técnica montada pegam do mesmo jeito, um depois do outro (cada um com o seu Desfazer).
    // Fase ED4: cada um com o seu teste (`pega`), rolado na ordem dos selos.
    // Rework das habilidades (D10): a queda em % do Diminui atributo vira números com o atributo do alvo agora ("fixado no acerto").
    const extras = [...(golpe.seloDaBala === undefined ? [] : [golpe.seloDaBala]), ...(golpe.selosAMais ?? [])].map((extra) => quedaFixadaNoAlvo(extra, alvo, turnos))
    return extras.reduce((ate, extra) => {
      const teste = testeDoSelo(turnos, golpe, extra, ate.alvo, anotar)
      if (!teste.pega) return { ...ate, alvo: teste.alvo }
      const mais = seloDoGolpe(ate.selado === null ? turnos : { ...turnos, selos: ate.selado.selos }, { ...golpe, selo: extra }, teste.alvo, criadas(), (resolvido) => quedaFixadaNoAlvo(resolvido, alvo, turnos), atributoDeQuemPos(turnos, golpe.atacantePersonagemId, golpe.atacanteTokenId))
      if (mais === null) return { ...ate, alvo: teste.alvo }
      return { alvo: comOsTrocados(teste.alvo, mais, turnos), selado: ate.selado === null ? mais : { selos: mais.selos, parte: { tipo: 'composta', partes: [ate.selado.parte, mais.parte] } } }
    }, feito)
  }

  /**
   * Agarrão completo (30/11/2026): o atributo de agora (com os bônus dos selos) de quem pôs a condição, pela ficha e pelo
   * token dele na ordem; sem ficha (o mestre, o token sem personagem) = `null` (o Efeito na vez pelo atributo não tira nada).
   */
  const atributoDeQuemPos = (turnos: TurnosDaCena, personagemId: string | null | undefined, tokenId?: string): ((atributo: string) => number) | null => {
    const dele = personagemId === null || personagemId === undefined ? undefined : mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
    if (dele === undefined) return null
    const doToken = tokenId ?? turnos.cartas.find((carta) => carta.personagemId === dele.id && carta.extra === undefined)?.tokenId ?? ''
    return atributoDeAgora(turnos, doToken, dele, mesaDoRpg().sistema)
  }

  /** D10: o selo com queda em % já em números, pelo atributo do alvo (o token sem ficha perde 0). Sem queda em %: o MESMO pedido. */
  const quedaFixadaNoAlvo = (pedido: SeloDoGolpe, alvo: AlvoDoGolpe, turnos: TurnosDaCena): SeloDoGolpe => {
    // Nº 5 das pendências do rework: as quedas a mais da condição em % também (`temQuedaEmPorcento`).
    if (!temQuedaEmPorcento(pedido)) return pedido
    const dele = alvo.personagemId === null ? undefined : mesaDoRpg().personagens.find((candidato) => candidato.id === alvo.personagemId)
    return quedaEmNumeros(pedido, atributoDeAgora(turnos, alvo.tokenId, dele, mesaDoRpg().sistema))
  }

  /**
   * Fase ED4: o teste do selo (a peça `pega`, o "com teste" do tipo do golpe). No alvo que o golpe
   * acertou, ele rola d20 + mod do atributo contra a CD de quem usa (`rolarDisputa`, o mesmo dado do
   * teste da técnica, com os selos de cada um); passou, o selo não entra. A rolagem vai no texto do alvo
   * (a linha do golpe: "Resistência: teste 9 + 2 = 11 contra CD 12, Atordoado"); o Desfazer da linha
   * tira o selo junto. Sem teste, sem acerto, ou o alvo que já passou no teste da técnica: nada a rolar.
   */
  const testeDoSelo = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, selo: SeloDoGolpe, alvo: AlvoDoGolpe, anotar: AnotarTeste): { pega: boolean; alvo: AlvoDoGolpe } => {
    const pega = selo.pega
    if (pega === undefined || alvo.saida === undefined || !pegaOSelo(alvo.saida) || alvo.passouNoTeste === true) return { pega: true, alvo }
    const comTexto = (texto: string): AlvoDoGolpe => ({ ...alvo, disputa: alvo.disputa === undefined || alvo.disputa === '' ? texto : `${alvo.disputa}; ${texto}` })
    const { personagens, sistema } = mesaDoRpg()
    const usa = personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
    const resiste = personagens.find((candidato) => candidato.id === alvo.personagemId)
    // O alvo sem ficha (token genérico) não rola: o selo entra e a linha avisa, como no teste da técnica montada.
    if (usa === undefined || resiste === undefined || sistema === null) return { pega: true, alvo: comTexto(`${selo.nome}: ${TEXTO_DO_ALVO_SEM_FICHA}`) }
    const deQuemUsa = { personagem: usa, bonus: bonusDaBatalhaNaCena(turnos, golpe.atacanteTokenId, usa, sistema), acumuladores: turnos.combate?.[usa.id]?.acumuladores }
    const doAlvo = { personagem: resiste, bonus: bonusDaBatalhaNaCena(turnos, alvo.tokenId, resiste, sistema) }
    const atributo = sistema.atributos.find((candidato) => candidato.id === pega.atributoId)?.nome.trim()
    const quem = atributo === undefined || atributo === '' ? pega.atributoId : atributo
    // Kit magnético (E3): no teste com categoria, a Resiste do alvo dá vantagem ou o deixa passar sem rolar.
    const resistencia = resistenciaDaFicha(resiste, turnos.combate?.[resiste.id], pega.contra, sistema, nomesDosSelos(turnos.selos, alvo.tokenId), turnos)
    const segredos = trechosDaResistencia(resistencia, resiste)
    if (resistencia?.como === 'imune') return { pega: false, alvo: comOsSegredos(comTexto(`${quem}: ${textoDaResistencia(resistencia)}, sem ${selo.nome}`), segredos) }
    const disputa = disputaComAResistencia(disputaDoTesteDoSelo(pega), resistencia)
    const resultado = rolarDisputa(disputa, { testa: doAlvo, usa: deQuemUsa, resiste: deQuemUsa, alvo: doAlvo }, sistema, golpe.carga ?? 0, deps.rolarD20)
    // Dados 3D, E3: o alvo resiste ao selo (o MESMO d20 do texto).
    const naTela = testeDaDisputa(resultado, disputa, { tokenId: alvo.tokenId, lado: 'alvo', contraTokenId: golpe.atacanteTokenId }, sistema)
    if (naTela !== null) anotar('selo', naTela)
    const pegou = quemUsaVence(resultado, 'alvo')
    const antes = resistencia === null ? '' : `${textoDaResistencia(resistencia)}; `
    return { pega: pegou, alvo: comOsSegredos(comTexto(`${antes}${quem}: ${textoDaDisputa(resultado)}, ${pegou ? selo.nome : `sem ${selo.nome}`}`), segredos) }
  }

  /** O selo principal do golpe no alvo, depois do teste dele (`testeDoSelo`); sem selo = nada. */
  const seloComOTeste = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, anotar: AnotarTeste): { selado: ReturnType<typeof seloDoGolpe>; alvo: AlvoDoGolpe } => {
    if (golpe.selo === undefined) return { selado: null, alvo }
    const teste = testeDoSelo(turnos, golpe, golpe.selo, alvo, anotar)
    const selado = teste.pega ? seloDoGolpe(turnos, golpe, teste.alvo, criadas(), (resolvido) => quedaFixadaNoAlvo(resolvido, alvo, turnos), atributoDeQuemPos(turnos, golpe.atacantePersonagemId, golpe.atacanteTokenId)) : null
    return { selado, alvo: comOsTrocados(teste.alvo, selado, turnos) }
  }

  /** Kit magnético (lacuna 8): "Polarizado sai de Goblin (um alvo por vez)" no texto do alvo, a linha do golpe. Nada saiu = o MESMO alvo. */
  const comOsTrocados = (alvo: AlvoDoGolpe, selado: ReturnType<typeof seloDoGolpe>, turnos: TurnosDaCena): AlvoDoGolpe => {
    const trocados = selado?.trocados ?? []
    if (trocados.length === 0) return alvo
    const texto = textoDosTrocados(trocados, nomeDoTokenNa(turnos, mesaDoRpg().personagens))
    return { ...alvo, disputa: alvo.disputa === undefined || alvo.disputa === '' ? texto : `${alvo.disputa}; ${texto}` }
  }

  /**
   * U3 (plano de 10/11): os aliados de `personagemId` nesta luta, a regra única de "quem pode ajudar quem" (`aliadosNaLuta`):
   * quem está do lado dele entre as fichas da ordem e os invocados, jogador ou NPC.
   */
  const aliadosNaLutaDe = (personagemId: string | null, turnos: TurnosDaCena, personagens: readonly Personagem[]): Set<string> => {
    const invocados = turnos.invocados ?? []
    return aliadosNaLuta(personagemId, [...turnos.cartas.map((carta) => carta.personagemId), ...invocados.map((invocado) => invocado.personagemId)], { equipes: mesa.equipes(), personagens, invocados: quemLutaPeloDono(turnos) })
  }

  /** O selo do golpe (o da mira ou o da técnica) no alvo que ele acertou, com a disputa da mecânica à mão quando há. */
  const seloDoGolpeNoAcerto = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, anotar: AnotarTeste): { selado: ReturnType<typeof seloDoGolpe>; alvo: AlvoDoGolpe } => {
    const cartaoId = golpe.selo?.cartaoId
    const { personagens, sistema } = mesaDoRpg()
    // F2 (fatia C, A Luz do Sol): o selo só nos aliados de quem usou (no inimigo vai só o dano). U3: os aliados na luta, a mesma lista do golpe.
    // L4 (EMQ, nº 9b): pelo cartão de quem usou (a técnica montada não está na tabela pelo id), para o "Pega em" do selo valer.
    const dono = golpe.atacantePersonagemId === null ? undefined : personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
    const chaveDoSelo = cartaoId === undefined || dono === undefined || sistema === null ? cartaoId : (tecnicaPorId(dono, sistema, cartaoId)?.cartao ?? cartaoId)
    if (chaveDoSelo !== undefined && golpe.atacantePersonagemId !== null && !seloPegaNoAlvo(chaveDoSelo, alvo.personagemId, aliadosNaLutaDe(golpe.atacantePersonagemId, turnos, personagens), golpe.atacantePersonagemId)) return { selado: null, alvo }
    const disputa = cartaoId === undefined || alvo.saida === undefined || !pegaOSelo(alvo.saida) ? null : disputaNoAcerto(chaveDoSelo ?? cartaoId)
    const usa = personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
    const resiste = personagens.find((candidato) => candidato.id === alvo.personagemId)
    if (disputa === null || usa === undefined || resiste === undefined || sistema === null) return seloComOTeste(turnos, golpe, alvo, anotar)
    const deQuemUsa = { personagem: usa, bonus: bonusDaBatalhaNaCena(turnos, golpe.atacanteTokenId, usa, sistema), acumuladores: turnos.combate?.[usa.id]?.acumuladores }
    const doAlvo = { personagem: resiste, bonus: bonusDaBatalhaNaCena(turnos, alvo.tokenId, resiste, sistema) }
    const quemUsaTesta = disputa.testa === 'quemUsa'
    // F2 (fatia C): a carga gasta no golpe entra na CD (a dança da Aira).
    const resultado = rolarDisputa(disputa, { testa: quemUsaTesta ? deQuemUsa : doAlvo, usa: deQuemUsa, resiste: quemUsaTesta ? doAlvo : deQuemUsa, alvo: doAlvo }, sistema, golpe.carga ?? 0, deps.rolarD20)
    // Quando o alvo testa, quem usa vence se o alvo NÃO passou; sem teste (concentração), quem usa vence.
    const venceu = quemUsaVence(resultado, disputa.testa)
    // Dados 3D, E3: quem testa rola do lado dele (Corta Cenoura: quem usa; a dança: o alvo), o MESMO d20 do texto.
    const naTela = testeDaDisputa(resultado, disputa, quemUsaTesta ? { tokenId: golpe.atacanteTokenId, lado: 'quemUsa', contraTokenId: alvo.tokenId } : { tokenId: alvo.tokenId, lado: 'alvo', contraTokenId: golpe.atacanteTokenId }, sistema)
    if (naTela !== null) anotar('seloNoAcerto', naTela)
    const comTexto: AlvoDoGolpe = { ...alvo, disputa: `${textoDaDisputa(resultado)}, ${venceu ? 'o selo pegou' : 'o selo não pegou'}` }
    return venceu ? seloComOTeste(turnos, golpe, comTexto, anotar) : { selado: null, alvo: comTexto }
  }

  /**
   * O selo trocado ou tirado (`null`), com a linha "selo" do mestre. D33: o efeito que nasceu em partes é uma pílula só na
   * tela, então `mudar` passa por todas as partes, numa linha só.
   */
  const mudarSelo = (sceneKey: string, seloId: string, mudar: (parte: SeloDaBatalha, indice: number) => SeloDaBatalha | null): boolean => {
    const cena = cenaDe(sceneKey)
    const partesDele = partesDaPilula(cena?.turnos.selos, seloId)
    const [antes, ...outras] = partesDele
    if (cena === undefined || antes === undefined) return false
    const mudadas = new Map(partesDele.map((parte, indice) => [parte.id, mudar(parte, indice)]))
    const [depois = null, ...outrasDepois] = [...mudadas.values()].filter((parte) => parte !== null)
    const selos = (cena.turnos.selos ?? []).flatMap((selo) => {
      const mudada = mudadas.get(selo.id)
      return mudada === undefined ? [selo] : mudada === null ? [] : [mudada]
    })
    const { personagens, sistema } = mesaDoRpg()
    const nome = nomeDoTokenNa(cena.turnos, personagens)(antes.tokenId)
    const texto = depois === null ? `Mestre tirou ${textoDoSelo(antes)} de ${nome}` : `Mestre: ${textoDoSeloComMods(seloDaPilula(antes, outras), sistema)} → ${textoDoSeloComMods(seloDaPilula(depois, outrasDepois), sistema)} em ${nome}`
    // De trás para a frente: o Desfazer começa pela última parte, e cada uma volta na ordem em que estava.
    const dosSelos = [...partesDele].reverse().map((parte): Reversao => (mudadas.get(parte.id) === null ? { tipo: 'selo', seloId: parte.id, antes: parte } : { tipo: 'selo', seloId: parte.id, antes: parte, editado: true }))
    // Nº 3 do levantamento: tirar o espelho tira a pastilha dele (e o prazo) da ficha do mapa; senão a vez seguinte o poria de volta.
    const daFicha = depois === null && antes.daPastilha === true ? tirarPastilhasNaMesa(mesa, sceneKey, antes.tokenId, [antes.nome]) : null
    // ITENS REFEITOS, E6c: o espelho de uma condição da FICHA de personagem: ela sai da ficha também.
    // L6h (d): o erguido no bando de quem o ergueu não tem carta; a ficha dele vem dos invocados.
    const personagemId = cena.turnos.cartas.find((carta) => carta.tokenId === antes.tokenId)?.personagemId ?? cena.turnos.invocados?.find((membro) => membro.tokenId === antes.tokenId)?.personagemId ?? null
    const daPersonagem = depois === null && antes.daPastilha === true && personagemId !== null ? tirarDaFichaPeloEspelho(mesa, personagemId, antes.nome) : null
    const partes = [...dosSelos, ...(daFicha === null ? [] : [daFicha]), ...(daPersonagem === null ? [] : [daPersonagem.parte])]
    const [unica, ...maisPartes] = partes
    const reversao: Reversao = unica !== undefined && maisPartes.length === 0 ? unica : { tipo: 'composta', partes }
    // L6f: tirar o selo do Erguer devolve o erguido às cartas dele (e o Desfazer da linha, pelo `desfazerLinha`, o põe de volta no bando).
    const turnos = comBandosEmDia({ ...cena.turnos, selos }, nomeDoBandoNa(cena.turnos, personagens))
    gravarCena(sceneKey, comMudanca(cena, turnos, { tipo: 'selo', texto, tokenIds: [antes.tokenId], reversao }))
    return true
  }

  const acoes: Pick<BatalhaState, 'porSelo' | 'editarSelo' | 'tirarSelo' | 'tirarSelosPeloUso' | 'renomearSelos'> = {
    renomearSelos: (de, para) => {
      const chave = chaveDaCondicao(de)
      const nome = para.trim().slice(0, NOME_DO_SELO_MAX)
      if (chave === '' || nome === '' || chave === chaveDaCondicao(nome)) return 0
      let trocados = 0
      for (const [sceneKey, cena] of Object.entries(nucleo.get().cenas)) {
        const antes = cena.turnos.selos ?? []
        const deles = antes.filter((selo) => chaveDaCondicao(selo.nome) === chave).length
        if (deles === 0) continue
        trocados += deles
        const selos = antes.map((selo) => (chaveDaCondicao(selo.nome) === chave ? { ...selo, nome } : selo))
        // `turnosRev`: o host refaz o `batalha.estado`, e o jogador vê o nome novo na faixa.
        gravarCena(sceneKey, { ...cena, turnos: { ...cena.turnos, selos }, turnosRev: cena.turnosRev + 1 })
      }
      return trocados
    },

    porSelo: (sceneKey, tokenId, pedido) => {
      const cena = cenaDe(sceneKey)
      const { personagens, sistema } = mesaDoRpg()
      const selo = seloPedidoValido(pedido, sistema)
      if (cena === undefined || selo === null || !cena.turnos.cartas.some((carta) => carta.tokenId === tokenId)) return false
      const { turnos } = cena
      // Tipos de habilidade F2: a cor do selo à mão vem do sinal dos mods ("Reação +3" = buff).
      // Rework das condições (D2): a condição do nome (a de fábrica ou a criada) vai congelada no selo; os mods digitados vencem (D4).
      const personagemId = turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId ?? null
      // D10: a queda em % da condição (Enfraquecido) em números com o atributo de quem leva (o token sem ficha perde 0).
      const dele = personagemId === null ? undefined : personagens.find((candidato) => candidato.id === personagemId)
      const pedidoComRegra = quedaEmNumeros(pedidoComACondicao({ ...selo, natureza: naturezaDosMods(selo.mods) }, criadas(), null), atributoDeAgora(turnos, tokenId, dele, mesaDoRpg().sistema))
      const novo = criarSelo(tokenId, pedidoComRegra, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos) })
      // "Ao entrar": a Contra-condição, o "se ganhar de novo" e as pilhas; barrado, igual ou no teto = nada muda.
      const entrada = entradaDoSelo(turnos.selos, novo, { comPilhas: comPilhasDaMesa(criadas()) })
      const gravada = selosDaEntrada(entrada)
      if (gravada === null) return false
      const nome = nomeDoTokenNa(turnos, personagens)(tokenId)
      const apagados = entrada.tipo === 'entrou' && entrada.apagados.length > 0 ? ` (tirou ${entrada.apagados.map((apagado) => apagado.nome).join(', ')})` : ''
      const aoEntrar = entrada.tipo === 'entrou' ? efeitosAoEntrar(novo, personagemId, quemNaFicha(MESTRE), gravada.selos) : { partes: [], notas: [] }
      // L5 (PIL): a pilha que o mestre pôs à mão também estoura na hora, com o Desfazer na mesma linha.
      const estouro = estouroDasPilhas(turnos, gravada.selos, { tokenId, personagemId }, MESTRE)
      const todasAsNotas = [...aoEntrar.notas, ...(estouro?.notas ?? [])]
      const notas = todasAsNotas.length === 0 ? '' : ` · ${todasAsNotas.join('; ')}`
      const texto =
        entrada.tipo === 'renovou'
          ? `Mestre renovou ${textoDoSelo(entrada.depois)} em ${nome}`
          : entrada.tipo === 'pilha'
            ? `Mestre pôs mais ${novo.nome} em ${nome} (${entrada.depois.pilhas ?? 1} pilhas)${notas}`
            : `Mestre pôs ${textoDoSeloComMods(novo, sistema)} em ${nome}${apagados}${notas}`
      const depois = [...aoEntrar.partes, ...(estouro?.partes ?? [])]
      const reversao: Reversao = depois.length === 0 ? gravada.parte : { tipo: 'composta', partes: [gravada.parte, ...depois] }
      gravarCena(sceneKey, comMudanca(cena, { ...turnos, selos: estouro?.selos ?? gravada.selos }, { tipo: 'selo', texto, tokenIds: [tokenId], reversao }))
      return true
    },

    editarSelo: (sceneKey, seloId, pedido) => {
      const partes = partesDaPilula(cenaDe(sceneKey)?.turnos.selos, seloId)
      const { sistema } = mesaDoRpg()
      const digitados = pedido.mods ?? []
      const selos = (partes.length === 1 ? [digitados] : modsPorParte(partes, digitados)).flatMap((mods) => seloPedidoValido({ ...pedido, mods }, sistema) ?? [])
      if (partes.length === 0 || selos.length !== partes.length) return false
      if (partes.every((parte, i) => parte.nome === selos[i]?.nome && parte.turnos === selos[i]?.turnos && modsIguais(parte.mods, selos[i]?.mods))) return false
      const mods = selos.flatMap((selo) => selo.mods ?? [])
      // A parte que ficou sem número nenhum sai; sem número em nenhuma, fica a primeira, como o selo que só marca.
      const fica = Math.max(0, selos.findIndex((selo) => selo.mods !== undefined))
      return mudarSelo(sceneKey, seloId, (parte, i) => {
        const selo = selos[i]
        if (selo === undefined || (selo.mods === undefined && i !== fica)) return null
        // A cor sai do sinal de TODOS os números: com cores diferentes, as partes virariam duas pílulas.
        const { mods: _todos, ...editado } = seloEditado(parte, { ...selo, mods })
        return selo.mods === undefined ? editado : { ...editado, mods: selo.mods }
      })
    },

    tirarSelo: (sceneKey, seloId) => mudarSelo(sceneKey, seloId, () => null),

    tirarSelosPeloUso: (sceneKey, tokenId, nomes, quem) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined || nomes.length === 0) return null
      const saem = selosQueALimpezaTira(cena.turnos.selos, tokenId, { nomes }).filter((selo) => selo.daPastilha !== true)
      if (saem.length === 0) return null
      const ids = new Set(saem.map((selo) => selo.id))
      const selos = (cena.turnos.selos ?? []).filter((selo) => !ids.has(selo.id))
      const nome = nomeDoTokenNa(cena.turnos, mesaDoRpg().personagens)(tokenId)
      const texto = `${quem} tirou ${saem.map((selo) => textoDoSelo(selo)).join(', ')} de ${nome} (item usado fora da batalha)`
      const reversao: Reversao = { tipo: 'composta', partes: saem.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo })) }
      const id = novoIdDeLinha()
      gravarCena(sceneKey, comMudanca(cena, { ...cena.turnos, selos }, { id, tipo: 'selo', texto, tokenIds: [tokenId], reversao }))
      return id
    },
  }
  return { seloNoAcerto, seloPostoNaFicha, aliadosNaLutaDe, estouroDasPilhas, atributoDeQuemPos, saltoDoGolpe, acoes }
}

/** O que `criarSelos` devolve. */
export type SelosDaBatalha = ReturnType<typeof criarSelos>
