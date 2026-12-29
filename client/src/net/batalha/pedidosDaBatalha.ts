/**
 * Os leitores dos pedidos de batalha do jogador ao host (Fase 3: saiu do
 * `protocoloDaBatalha.ts`, que reexporta). Campo torto derruba o pedido inteiro.
 */

import {
  ALVOS_MAX,
  ARMAS_NA_BATALHA_MAX,
  CUSTO_MAX,
  DANO_MAX,
  MODIFICADOR_DA_REACAO_MAX,
  MODS_POR_SELO_MAX,
  NOME_DO_GOLPE_MAX,
  PERFURACAO_MAX,
  PERFURACAO_MIN,
  SAIDAS_DA_TECNICA,
  TURNOS_DO_SELO_MAX,
  ACOES_DA_FORMA,
  VANTAGENS_DO_DADO,
  type AcaoDaForma,
  type AcaoDaTecnica,
  type ModDoSelo,
  type PedidoDeAcao,
  type PedidoDeEvolucao,
  type PedidoDeInvocacao,
  type PedidoDePassiva,
  type PedidoDeAlvo,
  type PedidoDeReacao,
  type SaidaDaReacao,
  type SaidaDaTecnica,
  type SeloPedido,
  type VantagemDoDado,
  MUDANCAS_DO_AJUSTE_MAX,
  type MudancaDoAjuste,
} from '../../lib/batalha/combate'
import { NUMERO_DA_FICHA_MAX } from '../../lib/ajusteDaFicha'
import { COMO_MARCA } from '../../lib/batalha/marca'
import { LADOS_DA_MIRA, type LadoDaMira } from '../../lib/batalha/area'
import { CASAS_MAX, SALTOS_MAX } from '../../lib/batalha/mecanica/modelo'
import { lerRespostas } from '../../lib/batalha/perguntaNaHora'
import { PREFIXO_DA_AJUDA } from '../../lib/batalha/requisitos/modelo'
import type { VezEsperada } from '../../lib/batalha/ponte'
import { ehAlvoDeMod, ehNomeDeSelo } from '../../lib/batalha/selos'
import { ehTextoAte as textoAte, isRecord } from '../../lib/fio/validar'
import {
  type BatalhaPassarMessage,
  REQ_ID_MAX,
  ID_DA_BATALHA_MAX,
  RODADA_MAX,
  type BatalhaDesfazerMessage,
  PERSONAGEM_ID_MAX,
  type BatalhaAgirMessage,
  type BatalhaReagirMessage,
  type BatalhaDanoMessage,
  type BatalhaArmasMessage,
  type BatalhaZerarCargaMessage,
  type BatalhaRecarregarMessage,
  type BatalhaPassivaMessage,
  type BatalhaEvoluirMessage,
  type BatalhaInvocarMessage,
  type BatalhaMarcarMessage,
  type BatalhaAjustarMessage,
  type BatalhaAjudaMessage,
  type BatalhaQuedaMessage,
  type BatalhaContadorMessage,
  type BatalhaCompanionsMessage,
} from './mensagensDaBatalha'
import { inteiroAte, lerLista, idOuNulo } from './leitoresComunsDaBatalha'

// ---- jogador → host ----

export function parseBatalhaPassar(value: unknown): BatalhaPassarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.passar') return null
  const { reqId, cartaId, rodada } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(cartaId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  return { type: 'batalha.passar', reqId, cartaId, rodada }
}

export function parseBatalhaDesfazer(value: unknown): BatalhaDesfazerMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.desfazer') return null
  const { reqId, linhaId } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(linhaId, 1, ID_DA_BATALHA_MAX)) return null
  return { type: 'batalha.desfazer', reqId, linhaId }
}

/** Id de cartão da ficha (técnica, arma): o mesmo teto do personagem (`protocoloDoPersonagem.ts`). */
export const CARTAO_ID_MAX = PERSONAGEM_ID_MAX
export const LADOS_DO_D20 = 20

function cartaoOuNulo(value: unknown): value is string | null {
  return value === null || textoAte(value, 1, CARTAO_ID_MAX)
}

function lerVezEsperada(value: unknown): VezEsperada | null {
  if (!isRecord(value)) return null
  const { cartaId, rodada } = value
  if (!textoAte(cartaId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  return { cartaId, rodada }
}

function lerAlvoDoPedido(value: unknown): PedidoDeAlvo | null {
  if (!isRecord(value)) return null
  const { tokenId, dano } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || (dano !== null && !inteiroAte(dano, 0, DANO_MAX))) return null
  return { tokenId, dano }
}

/** Os alvos do pedido: entre `minimo` e `ALVOS_MAX`, sem ficha repetida. */
function lerAlvosDoPedido(value: unknown, minimo: number): PedidoDeAlvo[] | null {
  const alvos = lerLista(value, ALVOS_MAX, lerAlvoDoPedido)
  if (alvos === null || alvos.length < minimo) return null
  return new Set(alvos.map((alvo) => alvo.tokenId)).size === alvos.length ? alvos : null
}

/**
 * L8c: para quem cada salto vai (a técnica com "quem usa escolhe"), até `SALTOS_MAX`, sem ficha repetida; lista vazia = não
 * saltar. Se cada um cabe no salto, quem confere é a store (`motivoDosSaltos`). Ausente, ou `false` = torto.
 */
function lerSaltosDoPedido(value: unknown): string[] | undefined | false {
  if (value === undefined) return undefined
  const saltos = lerLista(value, SALTOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  return saltos !== null && new Set(saltos).size === saltos.length ? saltos : false
}

export function lerAcaoDaTecnica(value: unknown): AcaoDaTecnica | null {
  return value === 'simples' || value === 'completa' || value === 'bonus' || value === 'livre' ? value : null
}

/** Teto das saídas tiradas de uma reação: cada saída da reação uma vez (são 8). */
export const SAIDAS_TIRADAS_MAX = 8

export function lerSaida(value: unknown): SaidaDaReacao | null {
  return value === 'critico' || value === 'cheio' || value === 'metade' || value === 'esquiva' || value === 'contra' || value === 'naoReagiu' || value === 'passou' || value === 'semReacao'
    ? value
    : null
}

/** `contraDe` ausente, ou o id do golpe. `false` = torto. */
function lerContraDe(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, ID_DA_BATALHA_MAX) ? value : false
}

/** `balaId` ausente, ou o id do subcartão da bala (a mesma forma do id de cartão). `false` = torto. */
/** Fase 6: teto da coluna e da linha da casa no fio (a grade de qualquer mapa cabe). */
const CASA_DO_PONTO_MAX = 100_000

/** Fase 6: o centro da área longe: a casa da grade (dois inteiros), ausente, ou `false` = torto. */
function lerPonto(value: unknown): { col: number; row: number } | undefined | false {
  if (value === undefined) return undefined
  if (!isRecord(value) || Object.keys(value).length !== 2) return false
  const { col, row } = value
  return inteiroAte(col, -CASA_DO_PONTO_MAX, CASA_DO_PONTO_MAX) && inteiroAte(row, -CASA_DO_PONTO_MAX, CASA_DO_PONTO_MAX) ? { col, row } : false
}

/** Fila 8 (22/12/2026): as casas da área que quem usa poupou, de 1 a `CASAS_MAX`; ausente, ou `false` = torto. */
function lerPoupadas(value: unknown): { col: number; row: number }[] | undefined | false {
  if (value === undefined) return undefined
  const casas = lerLista(value, CASAS_MAX, (item) => lerPonto(item) || null)
  return casas === null || casas.length === 0 ? false : casas
}

/** Fase 6: a ficha no centro da área em volta de um alvo; ausente, ou `false` = torto. */
function lerCentroId(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, ID_DA_BATALHA_MAX) ? value : false
}

/** Fase C do alcance: o lado que a mira escolheu (as 4 diagonais da linha com "Inclui diagonal" também); ausente, ou `false` = torto. */
function lerDirecao(value: unknown): LadoDaMira | undefined | false {
  if (value === undefined) return undefined
  return LADOS_DA_MIRA.find((direcao) => direcao === value) ?? false
}

/** Fase C do alcance: a confirmação do "Fora do alcance, usar mesmo assim?" (só `true`); ausente, ou `false` = torto. */
function lerForaDoAlcance(value: unknown): true | undefined | false {
  if (value === undefined) return undefined
  return value === true ? true : false
}

/** Fase C do alcance: a direção e a confirmação do pedido, juntas (o `false` torna o pedido torto). */
function lerAlcanceDoPedido(value: Record<string, unknown>): { direcao?: LadoDaMira; foraDoAlcance?: true } | false {
  const direcao = lerDirecao(value.direcao)
  const foraDoAlcance = lerForaDoAlcance(value.foraDoAlcance)
  if (direcao === false || foraDoAlcance === false) return false
  return { ...(direcao === undefined ? {} : { direcao }), ...(foraDoAlcance === undefined ? {} : { foraDoAlcance }) }
}

function lerBalaId(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, CARTAO_ID_MAX) ? value : false
}

/** `perfuracao` ausente, ou o inteiro de 1 a 100. `false` = torto (fração, 0, acima de 100, texto). */
function lerPerfuracao(value: unknown): number | undefined | false {
  if (value === undefined) return undefined
  return inteiroAte(value, PERFURACAO_MIN, PERFURACAO_MAX) ? value : false
}

/**
 * F3: o selo do pedido (o sugerido na mira). Turnos de 1 a `TURNOS_DO_SELO_MAX`, ou `null` = até tirar.
 * Tipos de habilidade F2: `mods` opcional, até `MODS_POR_SELO_MAX` (lista vazia = sem mods). Se o alvo
 * é atributo do sistema, quem confere é a store (`seloPedidoValido`); natureza e cartaoId nunca vêm do fio.
 */
export function lerSeloPedido(value: unknown): SeloPedido | null {
  if (!isRecord(value)) return null
  const { nome, turnos } = value
  const mods = lerModsOpcionais(value.mods, 0)
  if (!ehNomeDeSelo(nome) || (turnos !== null && !inteiroAte(turnos, 1, TURNOS_DO_SELO_MAX)) || mods === false) return null
  return mods === undefined || mods.length === 0 ? { nome, turnos } : { nome, turnos, mods }
}

/** Tipos de habilidade F2: uma linha "atributo / delta". Alvo com a forma de id, delta inteiro dentro de ±`DANO_MAX`. */
function lerModDoSelo(value: unknown): ModDoSelo | null {
  if (!isRecord(value)) return null
  const { alvo, delta } = value
  return ehAlvoDeMod(alvo) && inteiroAte(delta, -DANO_MAX, DANO_MAX) ? { alvo, delta } : null
}

/** `mods` ausente, ou a lista de `minimo` a `MODS_POR_SELO_MAX` itens. `false` = torto. */
export function lerModsOpcionais(value: unknown, minimo: number): ModDoSelo[] | undefined | false {
  if (value === undefined) return undefined
  const mods = lerLista(value, MODS_POR_SELO_MAX, lerModDoSelo)
  return mods === null || mods.length < minimo ? false : mods
}

/** `selo` ausente, ou o selo lido. `false` = torto. */
function lerSeloOpcional(value: unknown): SeloPedido | undefined | false {
  if (value === undefined) return undefined
  return lerSeloPedido(value) ?? false
}

/**
 * Tipos de habilidade F4: `variante` ausente, ou a chave da opção (1 a
 * `NOME_DO_GOLPE_MAX`). Se é opção da técnica, quem confere é a store
 * (`varianteDoPedido`). `false` = torto.
 */
function lerVarianteOpcional(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, NOME_DO_GOLPE_MAX) ? value : false
}

function lerAcaoDaForma(value: unknown): AcaoDaForma | null {
  // Conserto das fichas F1 (S4): o jogador diz a ação que gastou, Livre inclusive.
  return ACOES_DA_FORMA.find((acao) => acao === value) ?? null
}

/** REQUISITOS C: `forcarRequisitos` ausente = `undefined`; `true` = o mestre força; outro valor = torto (`false`). */
function forcarDoPedido(value: Record<string, unknown>): true | undefined | false {
  if (value.forcarRequisitos === undefined) return undefined
  return value.forcarRequisitos === true ? true : false
}

/** O pedido de ação, enum fechado no `tipo`. */
export function lerPedidoDeAcao(value: unknown): PedidoDeAcao | null {
  if (!isRecord(value)) return null
  switch (value.tipo) {
    case 'atacar': {
      const { armaId, alvos, surpresa, perfurante } = value
      const contraDe = lerContraDe(value.contraDe)
      const selo = lerSeloOpcional(value.selo)
      const perfuracao = lerPerfuracao(value.perfuracao)
      const balaId = lerBalaId(value.balaId)
      const alvosLidos = lerAlvosDoPedido(alvos, 1)
      const doAlcance = lerAlcanceDoPedido(value)
      if (doAlcance === false) return null
      // F2 (fatia C): as respostas de todo golpe do dono (Electro); se valem, quem confere é a store.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      if (respostas === null) return null
      if (!cartaoOuNulo(armaId) || alvosLidos === null || typeof surpresa !== 'boolean' || typeof perfurante !== 'boolean' || contraDe === false || selo === false || perfuracao === false || balaId === false) return null
      // Bala sem arma não existe: a bala é subcartão da arma.
      if (balaId !== undefined && armaId === null) return null
      const pedido: PedidoDeAcao = { tipo: 'atacar', armaId, alvos: alvosLidos, surpresa, perfurante, ...doAlcance }
      if (perfuracao !== undefined) pedido.perfuracao = perfuracao
      if (contraDe !== undefined) pedido.contraDe = contraDe
      if (selo !== undefined) pedido.selo = selo
      if (balaId !== undefined) pedido.balaId = balaId
      if (respostas !== undefined) pedido.respostas = respostas
      // REQUISITOS C: o "usar mesmo assim" do mestre; quem confere o autor é a store.
      if (forcarDoPedido(value) === false) return null
      if (forcarDoPedido(value) === true) pedido.forcarRequisitos = true
      // REQUISITOS E: o aliado a quem pede a ajuda (se ele pode, quem confere é a store).
      const ajudaDe = ajudaDoPedido(value)
      if (ajudaDe === false) return null
      if (ajudaDe !== undefined) pedido.ajudaDe = ajudaDe
      const saltos = lerSaltosDoPedido(value.saltos)
      if (saltos === false) return null
      if (saltos !== undefined) pedido.saltos = saltos
      return pedido
    }
    case 'habilidade': {
      const { cartaoId, armaId, alvos, surpresa, perfurante, custo, acao } = value
      const contraDe = lerContraDe(value.contraDe)
      const selo = lerSeloOpcional(value.selo)
      const perfuracao = lerPerfuracao(value.perfuracao)
      const variante = lerVarianteOpcional(value.variante)
      // F2 (revisão da fatia E): a bala da técnica que diz "Dano da Bala" (Desenhar o alvo); se vale para a técnica, quem confere é a store.
      const balaId = lerBalaId(value.balaId)
      // Fase 6: o centro da área longe; se ele vale (alcance, área), quem confere é a store, pelo mapa.
      const ponto = lerPonto(value.ponto)
      const centroId = lerCentroId(value.centroId)
      // Fase C do alcance: a direção da mira e a confirmação do fora do alcance; se valem, quem confere é a store.
      const doAlcance = lerAlcanceDoPedido(value)
      if (doAlcance === false) return null
      // F2 (fatia A): as respostas das perguntas na hora; se valem para a técnica, quem confere é a store.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      if (respostas === null) return null
      // Habilidade de suporte pode não ter alvo.
      const alvosLidos = lerAlvosDoPedido(alvos, 0)
      const acaoLida = acao === null ? null : lerAcaoDaTecnica(acao)
      if (!textoAte(cartaoId, 1, CARTAO_ID_MAX) || !cartaoOuNulo(armaId) || alvosLidos === null || typeof surpresa !== 'boolean' || typeof perfurante !== 'boolean') return null
      if ((custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) || (acao !== null && acaoLida === null) || contraDe === false || selo === false || perfuracao === false || variante === false || balaId === false || ponto === false || centroId === false) return null
      // Bala sem arma não existe: a bala é subcartão da arma.
      if (balaId !== undefined && armaId === null) return null
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId, alvos: alvosLidos, surpresa, perfurante, custo, acao: acaoLida, ...doAlcance }
      if (balaId !== undefined) pedido.balaId = balaId
      if (perfuracao !== undefined) pedido.perfuracao = perfuracao
      if (contraDe !== undefined) pedido.contraDe = contraDe
      if (selo !== undefined) pedido.selo = selo
      if (variante !== undefined) pedido.variante = variante
      if (respostas !== undefined) pedido.respostas = respostas
      if (ponto !== undefined) pedido.ponto = ponto
      if (centroId !== undefined) pedido.centroId = centroId
      const poupadas = lerPoupadas(value.poupadas)
      if (poupadas === false) return null
      if (poupadas !== undefined) pedido.poupadas = poupadas
      if (forcarDoPedido(value) === false) return null
      if (forcarDoPedido(value) === true) pedido.forcarRequisitos = true
      const ajudaDe = ajudaDoPedido(value)
      if (ajudaDe === false) return null
      if (ajudaDe !== undefined) pedido.ajudaDe = ajudaDe
      // L8c: os saltos escolhidos na mira (o "quem usa escolhe").
      const saltos = lerSaltosDoPedido(value.saltos)
      if (saltos === false) return null
      if (saltos !== undefined) pedido.saltos = saltos
      return pedido
    }
    case 'concentrar':
      return { tipo: 'concentrar' }
    case 'mover': {
      const contraDe = lerContraDe(value.contraDe)
      return contraDe === undefined || contraDe === false ? null : { tipo: 'mover', contraDe }
    }
    // F3 (fatia T): Ativar e Desfazer a forma. Sempre na vez (nunca contra-ataque).
    case 'transformar': {
      const { cartaoId, trocarImagem } = value
      const acao = lerAcaoDaForma(value.acao)
      if (!textoAte(cartaoId, 1, CARTAO_ID_MAX) || acao === null || typeof trocarImagem !== 'boolean') return null
      // REQUISITOS C: a caixa e a escolha do "Para ligar" e o "usar mesmo assim" do mestre.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      const forcar = forcarDoPedido(value)
      if (respostas === null || forcar === false) return null
      return { tipo: 'transformar', cartaoId, acao, trocarImagem, ...(respostas === undefined ? {} : { respostas }), ...(forcar === true ? { forcarRequisitos: true } : {}) }
    }
    case 'destransformar': {
      const { cartaoId } = value
      return textoAte(cartaoId, 1, CARTAO_ID_MAX) ? { tipo: 'destransformar', cartaoId } : null
    }
    // Fase 8: usar item. Só a vaga e os alvos (o dano de cada um é ignorado pelo host); se a vaga é da ficha que age, quem confere é a store.
    case 'item': {
      const { vagaId } = value
      const alvosLidos = lerAlvosDoPedido(value.alvos, 0)
      const ponto = lerPonto(value.ponto)
      const centroId = lerCentroId(value.centroId)
      const doAlcance = lerAlcanceDoPedido(value)
      if (!textoAte(vagaId, 1, ID_DA_BATALHA_MAX) || alvosLidos === null || ponto === false || centroId === false || doAlcance === false || value.contraDe !== undefined) return null
      // REQUISITOS C: as respostas dos requisitos do item e o "usar mesmo assim" do mestre.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      const forcar = forcarDoPedido(value)
      if (respostas === null || forcar === false) return null
      const poupadas = lerPoupadas(value.poupadas)
      if (poupadas === false) return null
      const pedido: PedidoDeAcao = { tipo: 'item', vagaId, alvos: alvosLidos, ...doAlcance }
      if (poupadas !== undefined) pedido.poupadas = poupadas
      if (ponto !== undefined) pedido.ponto = ponto
      if (centroId !== undefined) pedido.centroId = centroId
      if (respostas !== undefined) pedido.respostas = respostas
      if (forcar === true) pedido.forcarRequisitos = true
      const ajudaDe = ajudaDoPedido(value)
      if (ajudaDe === false) return null
      if (ajudaDe !== undefined) pedido.ajudaDe = ajudaDe
      // L8e: os saltos escolhidos na mira do item virado técnica, como na técnica.
      const saltos = lerSaltosDoPedido(value.saltos)
      if (saltos === false) return null
      if (saltos !== undefined) pedido.saltos = saltos
      return pedido
    }
    default:
      return null
  }
}

function contraDoPedido(pedido: PedidoDeAcao): string | undefined {
  return pedido.tipo === 'concentrar' || pedido.tipo === 'transformar' || pedido.tipo === 'destransformar' || pedido.tipo === 'item' ? undefined : pedido.contraDe
}

export function parseBatalhaAgir(value: unknown): BatalhaAgirMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.agir' || !('vez' in value)) return null
  const { reqId } = value
  const vez = value.vez === null ? null : lerVezEsperada(value.vez)
  const pedido = lerPedidoDeAcao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null || (value.vez !== null && vez === null)) return null
  // Sem vez SÓ o contra-ataque (Q6, fora da vez); e o contra-ataque nunca vem com vez.
  if ((vez === null) !== (contraDoPedido(pedido) !== undefined)) return null
  if (value.invocado === undefined) return { type: 'batalha.agir', reqId, vez, pedido }
  const { invocado } = value
  if (vez === null || !textoAte(invocado, 1, ID_DA_BATALHA_MAX)) return null
  return { type: 'batalha.agir', reqId, vez, pedido, invocado }
}

export function lerModificador(value: unknown): value is number {
  return inteiroAte(value, -MODIFICADOR_DA_REACAO_MAX, MODIFICADOR_DA_REACAO_MAX)
}

/** O pedido de reação, enum fechado no `tipo`. Nenhum campo de dado: quem rola é o host. */
export function lerPedidoDeReacao(value: unknown): PedidoDeReacao | null {
  if (!isRecord(value)) return null
  const { golpeId, tokenId } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX)) return null
  switch (value.tipo) {
    case 'rolar': {
      const vantagem = lerVantagemDoDado(value.vantagem)
      if (!idOuNulo(golpeId) || !lerModificador(value.modificador) || vantagem === false) return null
      return { tipo: 'rolar', golpeId, tokenId, modificador: value.modificador, ...(vantagem === undefined ? {} : { vantagem }) }
    }
    case 'rerolar': {
      const vantagem = lerVantagemDoDado(value.vantagem)
      if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !lerModificador(value.modificador) || vantagem === false) return null
      return { tipo: 'rerolar', golpeId, tokenId, modificador: value.modificador, ...(vantagem === undefined ? {} : { vantagem }) }
    }
    case 'escolher': {
      const saida = lerSaida(value.saida)
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) && saida !== null ? { tipo: 'escolher', golpeId, tokenId, saida } : null
    }
    case 'naoReagir':
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'naoReagir', golpeId, tokenId } : null
    case 'passar':
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'passar', golpeId, tokenId } : null
    // R3 (lote de 01/11): passar sem tomar dano, antes ou depois do dado (o host confere que o alvo é dele e espera).
    case 'semDano':
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'semDano', golpeId, tokenId } : null
    // Tipos de habilidade F1: a técnica de reação no lugar do d20.
    case 'tecnica':
      return lerReacaoComTecnica(value, golpeId, tokenId)
    default:
      return null
  }
}

/** Conserto das fichas F1 (S4): `vantagem` ausente = dado normal; fora do enum = pedido recusado. */
function lerVantagemDoDado(value: unknown): VantagemDoDado | undefined | false {
  if (value === undefined) return undefined
  return VANTAGENS_DO_DADO.find((modo) => modo === value) ?? false
}

function lerSaidaDaTecnica(value: unknown): SaidaDaTecnica | null {
  return SAIDAS_DA_TECNICA.find((saida) => saida === value) ?? null
}

/**
 * Tipos de habilidade F1: `{ tipo: 'tecnica', golpeId, tokenId, cartaoId,
 * saida, custo, modificador?, seloNoAtacante? }`. Saída em enum fechado,
 * custo de 0 a `CUSTO_MAX` ou `null`, modificador só com "rolar", selo pela
 * regra do selo do pedido. Nenhum dado: quem rola é o host.
 */
function lerReacaoComTecnica(value: Record<string, unknown>, golpeId: unknown, tokenId: string): PedidoDeReacao | null {
  const { cartaoId, custo, modificador } = value
  const saida = lerSaidaDaTecnica(value.saida)
  const selo = lerSeloOpcional(value.seloNoAtacante)
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || saida === null || selo === false) return null
  if (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) return null
  if (modificador !== undefined && (saida !== 'rolar' || !lerModificador(modificador))) return null
  const vantagem = lerVantagemDoDado(value.vantagem)
  if (vantagem === false || (vantagem !== undefined && saida !== 'rolar')) return null
  // F2 (fatia B): quem reage no lugar do alvo (o "perto" do Aplauso); a store confere se é um dos `porPerto` dele.
  const { por } = value
  if (por !== undefined && !textoAte(por, 1, ID_DA_BATALHA_MAX)) return null
  return {
    tipo: 'tecnica',
    golpeId,
    tokenId,
    cartaoId,
    saida,
    custo,
    ...(modificador === undefined ? {} : { modificador }),
    ...(vantagem === undefined ? {} : { vantagem }),
    ...(selo === undefined ? {} : { seloNoAtacante: selo }),
    ...(por === undefined ? {} : { por }),
  }
}

export function parseBatalhaReagir(value: unknown): BatalhaReagirMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.reagir') return null
  const { reqId } = value
  const pedido = lerPedidoDeReacao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.reagir', reqId, pedido }
}

export function parseBatalhaDano(value: unknown): BatalhaDanoMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.dano') return null
  const { reqId, tokenId, valor } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(valor, 1, DANO_MAX)) return null
  return { type: 'batalha.dano', reqId, tokenId, valor }
}

export function lerCartaoId(value: unknown): string | null {
  return textoAte(value, 1, CARTAO_ID_MAX) ? value : null
}

/** Ids de cartão sem repetição, até `ARMAS_NA_BATALHA_MAX`. */
export function lerArmas(value: unknown): string[] | null {
  const armas = lerLista(value, ARMAS_NA_BATALHA_MAX, lerCartaoId)
  return armas !== null && new Set(armas).size === armas.length ? armas : null
}

export function parseBatalhaArmas(value: unknown): BatalhaArmasMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.armas') return null
  const { reqId, personagemId } = value
  const armas = lerArmas(value.armas)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(personagemId, 1, PERSONAGEM_ID_MAX) || armas === null) return null
  return { type: 'batalha.armas', reqId, personagemId, armas }
}

export function parseBatalhaZerarCarga(value: unknown): BatalhaZerarCargaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.zerarCarga') return null
  const { reqId, personagemId } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  return { type: 'batalha.zerarCarga', reqId, personagemId }
}

export function parseBatalhaRecarregar(value: unknown): BatalhaRecarregarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.recarregar') return null
  const { reqId } = value
  const vez = lerVezEsperada(value.vez)
  const armaId = lerCartaoId(value.armaId)
  const balaId = lerCartaoId(value.balaId)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || vez === null || armaId === null || balaId === null) return null
  return { type: 'batalha.recarregar', reqId, vez, armaId, balaId }
}

/**
 * Tipos de habilidade F3: o pedido da passiva, enum fechado no `tipo`. Ids no
 * teto, custo de 0 a `CUSTO_MAX` ou `null`, selo pela regra do selo do
 * pedido (natureza, cartaoId e dono o host tira da ficha, nunca do fio).
 */
export function lerPedidoDePassiva(value: unknown): PedidoDePassiva | null {
  if (!isRecord(value)) return null
  const { tokenId, cartaoId } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  switch (value.tipo) {
    case 'passiva': {
      const { ligar, custo, alvoTokenId } = value
      const selo = lerSeloOpcional(value.selo)
      const variante = lerVarianteOpcional(value.variante)
      if (typeof ligar !== 'boolean' || (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) || selo === false || variante === false) return null
      if (alvoTokenId !== undefined && !textoAte(alvoTokenId, 1, ID_DA_BATALHA_MAX)) return null
      const pedido: PedidoDePassiva = { tipo: 'passiva', tokenId, cartaoId, ligar, custo }
      if (alvoTokenId !== undefined) pedido.alvoTokenId = alvoTokenId
      if (selo !== undefined) pedido.selo = selo
      if (variante !== undefined) pedido.variante = variante
      return pedido
    }
    case 'lembrete': {
      // Conserto das fichas F1 (S4): a Preparação para a Batalha manda o atributo escolhido.
      const { atributoId, sair } = value
      if (typeof value.aplicar !== 'boolean' || (atributoId !== undefined && !ehAlvoDeMod(atributoId))) return null
      // Bug do dono (30/11/2026): o caminho escolhido no "Tentar sair" da saída "pagar OU teste" (enum fechado).
      if (sair !== undefined && sair !== 'pagar' && sair !== 'teste') return null
      return { tipo: 'lembrete', tokenId, cartaoId, aplicar: value.aplicar, ...(atributoId === undefined ? {} : { atributoId }), ...(sair === undefined ? {} : { sair }) }
    }
    default:
      return null
  }
}

export function parseBatalhaPassiva(value: unknown): BatalhaPassivaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.passiva') return null
  const { reqId } = value
  const pedido = lerPedidoDePassiva(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.passiva', reqId, pedido }
}

/**
 * Tipos de habilidade F4: `{ tipo: 'evoluir', tokenId, cartaoId, custo }`.
 * Ids no teto, custo de 0 a `CUSTO_MAX` ou `null`. Se a técnica evolui, se é
 * a vez e se a ficha é dele, quem confere é o host e a store.
 */
export function lerPedidoDeEvolucao(value: unknown): PedidoDeEvolucao | null {
  if (!isRecord(value) || value.tipo !== 'evoluir') return null
  const { tokenId, cartaoId, custo } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  if (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) return null
  // REQUISITOS C: as respostas do "Para evoluir" e o "evoluir mesmo assim" do mestre.
  const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
  const forcar = forcarDoPedido(value)
  const ajudaDe = ajudaDoPedido(value)
  if (respostas === null || forcar === false || ajudaDe === false) return null
  return { tipo: 'evoluir', tokenId, cartaoId, custo, ...(respostas === undefined ? {} : { respostas }), ...(forcar === true ? { forcarRequisitos: true } : {}), ...(ajudaDe === undefined ? {} : { ajudaDe }) }
}

export function parseBatalhaEvoluir(value: unknown): BatalhaEvoluirMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.evoluir') return null
  const { reqId } = value
  const pedido = lerPedidoDeEvolucao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.evoluir', reqId, pedido }
}

/**
 * Invocação: `{ tipo: 'invocar', tokenId, cartaoId, opcao, custo, acao }`.
 * Ids no teto, a chave da opção de 1 a `NOME_DO_GOLPE_MAX`, custo de 0 a
 * `CUSTO_MAX` ou `null`, ação em enum fechado ou `null`. Se a técnica é de
 * invocação, se a opção existe, o máximo, a carga e a vez, quem confere é o
 * host e a store (`motivoDaInvocacao`).
 */
export function lerPedidoDeInvocacao(value: unknown): PedidoDeInvocacao | null {
  if (!isRecord(value) || value.tipo !== 'invocar') return null
  const { tokenId, cartaoId, opcao, custo, acao } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(opcao, 1, NOME_DO_GOLPE_MAX)) return null
  if (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) return null
  const acaoLida = acao === null ? null : lerAcaoDaTecnica(acao)
  if (acao !== null && acaoLida === null) return null
  return { tipo: 'invocar', tokenId, cartaoId, opcao, custo, acao: acaoLida }
}

export function parseBatalhaInvocar(value: unknown): BatalhaInvocarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.invocar') return null
  const { reqId } = value
  const pedido = lerPedidoDeInvocacao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.invocar', reqId, pedido }
}

/** R1: `{ tipo: 'marcar', lembreteId, como, modificador? }`, `como` em enum fechado, modificador só com "teste". Se o lembrete é dele, o host confere. */
export function parseBatalhaMarcar(value: unknown): BatalhaMarcarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.marcar' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tipo, lembreteId, como, modificador } = value.pedido
  const comoLido = COMO_MARCA.find((candidato) => candidato === como)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || tipo !== 'marcar' || !textoAte(lembreteId, 1, ID_DA_BATALHA_MAX) || comoLido === undefined) return null
  if (modificador !== undefined && (comoLido !== 'teste' || !lerModificador(modificador))) return null
  return { type: 'batalha.marcar', reqId, pedido: { tipo: 'marcar', lembreteId, como: comoLido, ...(modificador === undefined ? {} : { modificador }) } }
}

/** R4: uma mudança do "Ajustar...": id no teto do alvo de selo, valor de 0 ao teto da ficha, delta não zero. O sistema, a store confere. */
function lerMudancaDoAjuste(value: unknown): MudancaDoAjuste | null {
  if (!isRecord(value)) return null
  const { tipo } = value
  if (tipo === 'atributo') {
    const { atributoId, delta } = value
    return ehAlvoDeMod(atributoId) && inteiroAte(delta, -DANO_MAX, DANO_MAX) && delta !== 0 ? { tipo, atributoId, delta } : null
  }
  if (tipo !== 'atual' && tipo !== 'maximo') return null
  const { recursoId, valor } = value
  return ehAlvoDeMod(recursoId) && inteiroAte(valor, 0, NUMERO_DA_FICHA_MAX) ? { tipo, recursoId, valor } : null
}

/** R4: `{ tokenId, mudancas }`, de 1 a `MUDANCAS_DO_AJUSTE_MAX` mudanças; uma torta recusa tudo. */
export function parseBatalhaAjustar(value: unknown): BatalhaAjustarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.ajustar' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tokenId, mudancas } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !Array.isArray(mudancas) || mudancas.length === 0 || mudancas.length > MUDANCAS_DO_AJUSTE_MAX) return null
  const lidas: MudancaDoAjuste[] = []
  for (const mudanca of mudancas) {
    const lida = lerMudancaDoAjuste(mudanca)
    if (lida === null) return null
    lidas.push(lida)
  }
  return { type: 'batalha.ajustar', reqId, pedido: { tokenId, mudancas: lidas } }
}

/**
 * REQUISITOS E (§7.3): `{ tipo: 'responderAjuda', ajudaId, aceita }` ou `{ tipo: 'cancelarAjuda', ajudaId }`.
 * Quem pode (o dono da ficha pedida; quem pediu) o host confere.
 */
export function parseBatalhaAjuda(value: unknown): BatalhaAjudaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.ajuda' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tipo, ajudaId, aceita } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(ajudaId, PREFIXO_DA_AJUDA.length + 1, ID_DA_BATALHA_MAX) || !ajudaId.startsWith(PREFIXO_DA_AJUDA)) return null
  if (tipo === 'responderAjuda') return typeof aceita === 'boolean' ? { type: 'batalha.ajuda', reqId, pedido: { tipo, ajudaId, aceita } } : null
  return tipo === 'cancelarAjuda' && aceita === undefined ? { type: 'batalha.ajuda', reqId, pedido: { tipo, ajudaId } } : null
}

/** A resposta da pergunta da queda. `cartaoId` fora do molde derruba o pedido: só um id ou `null` ("Cair") valem. */
export function parseBatalhaQueda(value: unknown): BatalhaQuedaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.queda' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tokenId, cartaoId } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !cartaoOuNulo(cartaoId)) return null
  return { type: 'batalha.queda', reqId, pedido: { tokenId, cartaoId } }
}

/** REQUISITOS E: `ajudaDe` ausente = `undefined`; um tokenId no teto = o aliado escolhido; outro valor = torto (`false`). */
function ajudaDoPedido(value: Record<string, unknown>): string | undefined | false {
  if (value.ajudaDe === undefined) return undefined
  return textoAte(value.ajudaDe, 1, ID_DA_BATALHA_MAX) ? value.ajudaDe : false
}

/** R5: `{ tipo: 'ganhar', tokenId, cartaoId }`. "zerar" recusa aqui: é só do mestre. */
export function parseBatalhaContador(value: unknown): BatalhaContadorMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.contador' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tipo, tokenId, cartaoId } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || tipo !== 'ganhar' || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  return { type: 'batalha.contador', reqId, pedido: { tipo, tokenId, cartaoId } }
}

/** COMPANION: quantas fichas uma escolha leva no fio (o limite de cada grupo o host confere). */
const ESCOLHIDOS_MAX = 60

export function parseBatalhaCompanions(value: unknown): BatalhaCompanionsMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.companions') return null
  const { reqId, donoPersonagemId } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(donoPersonagemId, 1, ID_DA_BATALHA_MAX)) return null
  const escolhidos = lerLista(value.escolhidos, ESCOLHIDOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  if (escolhidos === null || escolhidos.length !== (Array.isArray(value.escolhidos) ? value.escolhidos.length : -1)) return null
  return { type: 'batalha.companions', reqId, donoPersonagemId, escolhidos }
}
