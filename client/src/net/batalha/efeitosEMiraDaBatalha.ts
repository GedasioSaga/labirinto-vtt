/**
 * Os leitores dos efeitos (`batalha.efeitos`), da resposta (`batalha.resultado`) e da mira
 * (`batalha.mira`, `batalha.miraNaMesa`). Fase 3: saiu do `protocoloDaBatalha.ts`, que reexporta.
 */

import { ehImagemDaMesa } from '../../lib/midia'
import {
  ALVOS_MAX,
  DANO_MAX,
  EFEITOS_POR_MENSAGEM,
  NOME_DA_FORMA_MAX,
  NOME_DO_GOLPE_MAX,
  NUMERO_DA_FORMA_MAX,
  NUMEROS_DA_FORMA_MAX,
  ROTULO_DO_NUMERO_MAX,
  type NumeroDaForma,
  ATRIBUTO_DO_TESTE_MAX,
  CD_DO_TESTE_MAX,
  ORIGENS_DO_TESTE,
  TESTES_POR_EFEITO_MAX,
  type ContraDoTeste,
  type OrigemDoTeste,
  type RolagemDoTeste,
  type TesteNaTela,
} from '../../lib/batalha/combate'
import { LADOS_DA_MIRA, type Casa, type LadoDaMira } from '../../lib/batalha/area'
import { formaDoAlcanceGuardada } from '../../lib/batalha/alcanceDoCartao'
import { CASAS_MAX } from '../../lib/batalha/mecanica/modelo'
import { LADOS_DO_DADO } from '../../lib/batalha/mecanica/pecas'
import type { AcaoDaMira } from '../../lib/batalha/golpe'
import { ehNomeDeSelo } from '../../lib/batalha/selos'
import { lerVisualNaTela } from '../../regras/visualDoGolpe'
import { type EfeitoParaJogador } from '../../lib/batalha/vistaDoJogador'
import { leitorTolerante } from '../../lib/fio/leitorTolerante'
import { ehTextoAte as textoAte, isRecord } from '../../lib/fio/validar'
import { inteiroAte, lerLista, idOuNulo, cheia, lerTexto } from './leitoresComunsDaBatalha'
import { SEQ_MAX, lerD20, TIPO_DE_EFEITO_MAX } from './estadoDaBatalhaNoFio'
import {
  ID_DA_BATALHA_MAX,
  type BatalhaEfeitosMessage,
  type BatalhaResultadoMessage,
  REQ_ID_MAX,
  MOTIVO_DA_RECUSA_MAX,
  type BatalhaMiraMessage,
  type BatalhaMiraNaMesaMessage,
} from './mensagensDaBatalha'
import { lerModificador, lerSaida } from './pedidosDaBatalha'

/**
 * Um efeito do fio. Dados 3D, E0 (D-4): `'desconhecido'` = `seq` válido e um `tipo` texto curto que este leitor não conhece
 * (host de versão mais nova): o lote o pula. `null` = tipo CONHECIDO com campo torto (forjado): recusa a mensagem, como antes.
 */
const opcionalNosEfeitos = leitorTolerante('jogador:batalha.efeitos')

function lerEfeito(value: unknown): EfeitoParaJogador | 'desconhecido' | null {
  if (!isRecord(value) || !inteiroAte(value.seq, 1, SEQ_MAX)) return null
  const { seq } = value
  switch (value.tipo) {
    case 'golpe': {
      const { golpeId, atacanteTokenId, nome, surpresa, overload } = value
      const alvos = lerLista(value.alvos, ALVOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
      if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(atacanteTokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_DO_GOLPE_MAX)) return null
      if (alvos === null || alvos.length === 0 || typeof surpresa !== 'boolean' || typeof overload !== 'boolean') return null
      // Só aparência (22/12/2026, Fila 8): torto sai sozinho e o golpe chega.
      const visual = opcionalNosEfeitos('visual', value.visual, (bruto) => lerVisualNaTela(bruto) ?? null)
      return { seq, tipo: 'golpe', golpeId, atacanteTokenId, nome, alvos, surpresa, overload, ...(visual === undefined ? {} : { visual }) }
    }
    case 'reacao': {
      const { golpeId, tokenId, d20, modificador, total } = value
      if (!idOuNulo(golpeId) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !lerD20(d20) || !lerModificador(modificador) || total !== d20 + modificador) return null
      return { seq, tipo: 'reacao', golpeId, tokenId, d20, modificador, total }
    }
    case 'dano': {
      const { tokenId, valor } = value
      const saida = value.saida === 'direto' ? 'direto' : lerSaida(value.saida)
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(valor, 0, DANO_MAX) || saida === null) return null
      return { seq, tipo: 'dano', tokenId, valor, saida }
    }
    case 'cura': {
      const { tokenId, valor } = value
      return textoAte(tokenId, 1, ID_DA_BATALHA_MAX) && inteiroAte(valor, 1, DANO_MAX) ? { seq, tipo: 'cura', tokenId, valor } : null
    }
    case 'judge':
      // F3 (fatia J): um gesto só por enquanto; outro valor é forjado.
      return value.gesto === 'carta' ? { seq, tipo: 'judge', gesto: 'carta' } : null
    // F3 (fatia T): a forma ligou (números só a dono e aliado: quem monta é o host), desfez, selo acabou.
    case 'transformacao': {
      const { tokenId, forma, imagem } = value
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(forma, 0, NOME_DA_FORMA_MAX) || (imagem !== null && !ehImagemDaMesa(imagem))) return null
      const efeito: EfeitoParaJogador = { seq, tipo: 'transformacao', tokenId, forma, imagem, ...(value.dePe === true ? { dePe: true } : {}) }
      // Fase 2 da arrumação: a prévia torta sai sozinha com aviso e a forma liga sem ela.
      const numeros = opcionalNosEfeitos('numeros', value.numeros, (item) => cheia(lerLista(item, NUMEROS_DA_FORMA_MAX, lerNumeroDaForma)))
      if (numeros !== undefined) efeito.numeros = numeros
      return efeito
    }
    case 'forma': {
      const { tokenId, forma } = value
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(forma, 0, NOME_DA_FORMA_MAX) || value.ligou !== false) return null
      return { seq, tipo: 'forma', tokenId, forma, ligou: false }
    }
    case 'selo': {
      const { tokenId, nome } = value
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !ehNomeDeSelo(nome) || value.acabou !== true) return null
      return { seq, tipo: 'selo', tokenId, nome, acabou: true }
    }
    // Dados 3D, E2 (D-2): os testes contra CD de uma origem; de 1 a TESTES_POR_EFEITO_MAX (acima é forjado: o host fatia).
    case 'teste': {
      const origem = lerOrigemDoTeste(value.origem)
      const testes = lerLista(value.testes, TESTES_POR_EFEITO_MAX, lerTesteNaTela)
      if (origem === null || testes === null || testes.length === 0) return null
      return { seq, tipo: 'teste', origem, testes }
    }
    default:
      return textoAte(value.tipo, 1, TIPO_DE_EFEITO_MAX) ? 'desconhecido' : null
  }
}

/**
 * Dados 3D, E0 (D-4): os efeitos do lote. O de tipo desconhecido sai sozinho (antes derrubava o lote inteiro, e o golpe e o
 * dano junto dele sumiam da tela do jogador). A lista acima do teto, o tipo conhecido torto e o `seq` fora de ordem
 * (contando também os pulados) recusam tudo, como no `lerLista`, que segue estrito para as outras listas.
 */
function lerEfeitos(value: unknown): EfeitoParaJogador[] | null {
  if (!Array.isArray(value) || value.length > EFEITOS_POR_MENSAGEM) return null
  const lidos: EfeitoParaJogador[] = []
  let seqAnterior = 0
  for (const item of value) {
    if (!isRecord(item) || !inteiroAte(item.seq, 1, SEQ_MAX) || item.seq <= seqAnterior) return null
    seqAnterior = item.seq
    const lido = lerEfeito(item)
    if (lido === null) return null
    if (lido !== 'desconhecido') lidos.push(lido)
  }
  return lidos
}

/** Dados 3D, E2 (D-3): a origem do teste; a que este leitor não conhece (host mais novo) vira 'outro' (a tela diz Passou / Não passou). */
function lerOrigemDoTeste(value: unknown): OrigemDoTeste | null {
  if (!textoAte(value, 1, TIPO_DE_EFEITO_MAX)) return null
  return ORIGENS_DO_TESTE.find((origem) => origem === value) ?? 'outro'
}

/** Dados 3D, E2: um d20 do teste; o total bate com o dado e o modificador; `outro` (o d20 descartado da vantagem) é um d20. */
function lerRolagemDoTeste(value: Record<string, unknown>, lados = 20): RolagemDoTeste | null {
  const { d20, modificador, total } = value
  if (!inteiroAte(d20, 1, lados) || !lerModificador(modificador) || total !== d20 + modificador) return null
  // Fase 2 da arrumação: o `outro` torto sai sozinho com aviso e o teste chega sem ele.
  const outro = opcionalNosEfeitos('outro', value.outro, (item) => (lerD20(item) ? item : null))
  return outro === undefined ? { d20, modificador, total } : { d20, modificador, total, outro }
}

/** Dados 3D, E2: contra a CD, ou contra o d20 de quem resiste (`tokenId` null = fora da tela do jogador). */
function lerContraDoTeste(value: unknown): ContraDoTeste | null {
  if (!isRecord(value)) return null
  if (value.tipo === 'cd') return inteiroAte(value.cd, -CD_DO_TESTE_MAX, CD_DO_TESTE_MAX) ? { tipo: 'cd', cd: value.cd } : null
  if (value.tipo !== 'rolagem') return null
  const { tokenId, atributo } = value
  const rolagem = lerRolagemDoTeste(value)
  if (!idOuNulo(tokenId) || !textoAte(atributo, 0, ATRIBUTO_DO_TESTE_MAX) || rolagem === null) return null
  return { tipo: 'rolagem', tokenId, atributo, ...rolagem }
}

/** Dados 3D, E2: um teste do efeito 'teste'. Obrigatório torto = forjado (recusa a mensagem, como o resto dos tipos conhecidos). */
function lerTesteNaTela(value: unknown): TesteNaTela | null {
  if (!isRecord(value)) return null
  const { tokenId, lado, atributo, passou } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || (lado !== 'quemUsa' && lado !== 'alvo') || !textoAte(atributo, 0, ATRIBUTO_DO_TESTE_MAX) || typeof passou !== 'boolean') return null
  // A peça "De pé" rola o dado que quem montou escolheu (d4 a d100); os outros testes são d20 e não dizem os lados.
  const lados = LADOS_DO_DADO.find((candidato) => candidato === value.lados)
  if (value.lados !== undefined && lados === undefined) return null
  const rolagem = lerRolagemDoTeste(value, lados)
  const contra = lerContraDoTeste(value.contra)
  if (rolagem === null || contra === null) return null
  return { tokenId, lado, atributo, ...rolagem, contra, passou, ...(lados === undefined ? {} : { lados }) }
}

/** F3: uma linha da prévia da forma ("FOR 160 → 220"). */
function lerNumeroDaForma(value: unknown): NumeroDaForma | null {
  if (!isRecord(value)) return null
  const { rotulo, de, para, nota } = value
  if (!textoAte(rotulo, 0, ROTULO_DO_NUMERO_MAX) || !inteiroAte(de, -NUMERO_DA_FORMA_MAX, NUMERO_DA_FORMA_MAX) || !inteiroAte(para, -NUMERO_DA_FORMA_MAX, NUMERO_DA_FORMA_MAX)) return null
  const numero: NumeroDaForma = { rotulo, de, para }
  const notaLida = opcionalNosEfeitos('nota', nota, lerTexto(0, ROTULO_DO_NUMERO_MAX))
  if (notaLida !== undefined) numero.nota = notaLida
  return numero
}

/** Os efeitos novos; o `seq` sobe estritamente (fora de ordem = forjado); o de tipo desconhecido sai sozinho (`lerEfeitos`). */
export function parseBatalhaEfeitos(value: unknown): BatalhaEfeitosMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.efeitos') return null
  const efeitos = lerEfeitos(value.efeitos)
  return efeitos === null ? null : { type: 'batalha.efeitos', efeitos }
}

export function parseBatalhaResultado(value: unknown): BatalhaResultadoMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.resultado') return null
  const { reqId, ok } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || typeof ok !== 'boolean') return null
  const { motivo } = value
  // O motivo torto só sai da mensagem: sem ele, o pedido ainda sai do ar e o jogador lê a recusa genérica.
  if (ok || !textoAte(motivo, 1, MOTIVO_DA_RECUSA_MAX)) return { type: 'batalha.resultado', reqId, ok }
  return { type: 'batalha.resultado', reqId, ok, motivo }
}

/** A casa no fio: o maior mapa do app cabe com folga; acima é forjado. */
const CASA_DA_MIRA_MAX = 10_000

function lerCasaDaMira(value: unknown): Casa | null {
  if (!isRecord(value)) return null
  const { col, row } = value
  return inteiroAte(col, 0, CASA_DA_MIRA_MAX) && inteiroAte(row, 0, CASA_DA_MIRA_MAX) ? { col, row } : null
}

function lerDirecaoDaMira(value: unknown): LadoDaMira | null {
  return LADOS_DA_MIRA.find((direcao) => direcao === value) ?? null
}

function lerAcaoDaMira(value: unknown): AcaoDaMira | null {
  if (!isRecord(value)) return null
  switch (value.tipo) {
    case 'atacar':
      return idOuNulo(value.armaId) ? { tipo: 'atacar', armaId: value.armaId } : null
    case 'habilidade':
      return textoAte(value.cartaoId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'habilidade', cartaoId: value.cartaoId } : null
    case 'item':
      return textoAte(value.vagaId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'item', vagaId: value.vagaId } : null
    default:
      return null
  }
}

interface OndeDaMira {
  direcao?: LadoDaMira
  ponto?: Casa
  centroId?: string
  poupadas?: Casa[]
}

/** As casas poupadas da mira (Fila 8): de 1 a `CASAS_MAX`. */
function lerPoupadasDaMira(value: unknown): Casa[] | null {
  return cheia(lerLista(value, CASAS_MAX, lerCasaDaMira))
}

/** Os campos opcionais da mira (lado, ponto, centro, poupadas) no pedido do jogador: ausente fica ausente; torto derruba a mensagem inteira. */
function lerOndeDaMira(value: Record<string, unknown>): OndeDaMira | null {
  const onde: OndeDaMira = {}
  if (value.direcao !== undefined) {
    const direcao = lerDirecaoDaMira(value.direcao)
    if (direcao === null) return null
    onde.direcao = direcao
  }
  if (value.ponto !== undefined) {
    const ponto = lerCasaDaMira(value.ponto)
    if (ponto === null) return null
    onde.ponto = ponto
  }
  if (value.centroId !== undefined) {
    if (!textoAte(value.centroId, 1, ID_DA_BATALHA_MAX)) return null
    onde.centroId = value.centroId
  }
  if (value.poupadas !== undefined) {
    const poupadas = lerPoupadasDaMira(value.poupadas)
    if (poupadas === null) return null
    onde.poupadas = poupadas
  }
  return onde
}

/** Os mesmos campos do mestre para a mesa: cada um torto sai sozinho com aviso, e a mira do colega aparece. */
function lerOndeDaMiraNaMesa(value: Record<string, unknown>): OndeDaMira {
  const opcional = leitorTolerante('jogador:batalha.miraNaMesa')
  const onde: OndeDaMira = {}
  const direcao = opcional('direcao', value.direcao, lerDirecaoDaMira)
  if (direcao !== undefined) onde.direcao = direcao
  const ponto = opcional('ponto', value.ponto, lerCasaDaMira)
  if (ponto !== undefined) onde.ponto = ponto
  const centroId = opcional('centroId', value.centroId, lerTexto(1, ID_DA_BATALHA_MAX))
  if (centroId !== undefined) onde.centroId = centroId
  const poupadas = opcional('poupadas', value.poupadas, lerPoupadasDaMira)
  if (poupadas !== undefined) onde.poupadas = poupadas
  return onde
}

/** Jogador → host. A forma, a cor e o nome que o jogador mandasse nem são lidos: o host os tira do cartão dele. */
export function parseBatalhaMira(value: unknown): BatalhaMiraMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.mira') return null
  if (value.off === true) return { type: 'batalha.mira', off: true }
  const acao = lerAcaoDaMira(value.acao)
  const onde = lerOndeDaMira(value)
  if (!textoAte(value.tokenId, 1, ID_DA_BATALHA_MAX) || acao === null || onde === null) return null
  if (value.alvos === undefined) return { type: 'batalha.mira', tokenId: value.tokenId, acao, ...onde }
  const alvos = lerLista(value.alvos, ALVOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  return alvos === null ? null : { type: 'batalha.mira', tokenId: value.tokenId, acao, ...onde, alvos }
}

/** Host → jogador. A forma pela mesma leitura do campo guardado (`formaDoAlcanceGuardada`): torta derruba a mensagem. */
export function parseBatalhaMiraNaMesa(value: unknown): BatalhaMiraNaMesaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.miraNaMesa' || !textoAte(value.tokenId, 1, ID_DA_BATALHA_MAX)) return null
  const { tokenId } = value
  if (value.off === true) return { type: 'batalha.miraNaMesa', tokenId, off: true }
  const forma = formaDoAlcanceGuardada(value.forma)
  const cor = value.cor === 'azul' || value.cor === 'verde' ? value.cor : null
  if (forma === null || cor === null || typeof value.acendeQuemUsa !== 'boolean') return null
  return { type: 'batalha.miraNaMesa', tokenId, forma, cor, acendeQuemUsa: value.acendeQuemUsa, ...lerOndeDaMiraNaMesa(value) }
}
