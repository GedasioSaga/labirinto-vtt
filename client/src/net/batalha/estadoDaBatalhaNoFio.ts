/**
 * O leitor do recorte da batalha que o host manda a cada jogador (`batalha.estado`) e dos
 * aliados (`batalha.aliados`). Fase 3: saiu do `protocoloDaBatalha.ts`, que reexporta.
 */

import { ehImagemDaMesa, ehRefDeMidia } from '../../lib/midia'
import { NUMERO_DA_FICHA_MAX } from '../../lib/ajusteDaFicha'
import { personagemDoArquivo, type Personagem } from '../../lib/personagem'
import {
  ALVOS_MAX,
  CARGA_MAX,
  CHAVE_DA_LEMBRADA_MAX,
  CUSTO_MAX,
  DANO_MAX,
  EVOLUIDAS_MAX,
  GOLPES_PENDENTES_MAX,
  LEMBRADAS_MAX,
  LEMBRETES_MAX,
  MEMBROS_DO_BANDO_MAX,
  MODIFICADOR_DA_REACAO_MAX,
  NATUREZAS_DO_SELO,
  NOME_DA_FORMA_MAX,
  FORMAS_PENDENTES_MAX,
  NOME_DO_GOLPE_MAX,
  NOME_DO_INVOCADO_MAX,
  PASSIVAS_ATIVAS_MAX,
  PERFURACAO_MAX,
  PERFURACAO_MIN,
  SELOS_POR_TOKEN_MAX,
  TIPOS_DO_LEMBRETE,
  TURNOS_DO_SELO_MAX,
  VANTAGENS_DO_DADO,
  type LembreteDaPassiva,
  type RolagemDaReacao,
  type VantagemNaRolagem,
  type MuralhaDaZona,
  type ArmadilhaParaJogador,
  NOME_DO_SELO_MAX,
} from '../../lib/batalha/combate'
import { LEMBRETES_DA_MARCA_MAX } from '../../lib/batalha/marca'
import { NOME_DA_EQUIPE_MAX } from '../../lib/batalha/equipes'
import { lerJudgeNaCena } from '../../lib/batalha/judge'
import type { GrupoNaEscolha, OpcaoDeCompanion } from '../../lib/caracteristicas/companions'
import { LIMITE_DE_ARMAS_MAX } from '../../lib/batalha/leituraDaFicha'
import { type FormaDaArea, type QuemEntraNaArea } from '../../lib/batalha/area'
import { ITENS_PARA_JOGADOR_MAX, type ItemParaJogador } from '../../lib/batalha/itemNaBatalha'
import { lerAlcanceDoSelo, SALTO_CASAS_MAX, SALTOS_MAX, type QuemOAlvoPega, type SaltoDoGolpe } from '../../lib/batalha/mecanica/modelo'
import type { ReacaoDoTipo } from '../../lib/batalha/tiposDaHabilidade'
import type { AreaAMao } from '../../lib/batalha/mecanicasAMao'
import { ITEM_QUANTIDADE_MAX } from '../../lib/leituraDoItem'
import { AUTOR_NO_REGISTRO_MAX, REGISTRO_PARA_JOGADOR_MAX, REGISTRO_TEXTO_MAX, type LinhaParaJogador, type VidaNaLinha } from '../../lib/batalha/registro'
import { lerRegrasDaBatalha, type RegrasDaBatalha } from '../../lib/batalha/regrasDoCampo'
import { ehNomeDeSelo } from '../../lib/batalha/selos'
import type { DuracaoDaExtra } from '../../lib/batalha/turnos'
import { CRITA_ATE_MAX, CRITICO_VEZES_MAX, CRITICO_VEZES_MIN } from '../../lib/condicoes/modelo'
import {
  TECNICAS_DA_QUEDA_MAX,
  ACUMULADORES_DO_DONO_MAX,
  cartasComAsCriadas,
  CHAVE_DA_SUBIDA_MAX,
  APARENCIAS_MAX,
  CASA_DA_MURALHA_MAX,
  CASAS_DA_MURALHA_MAX,
  MURALHAS_PARA_JOGADOR_MAX,
  ATACANTE_SEM_NOME,
  CARTAS_PARA_JOGADOR_MAX,
  CARTOES_NO_COMBATE_MAX,
  INVOCACOES_DO_DONO_MAX,
  MEUS_NO_COMBATE_MAX,
  NOME_NA_CARTA_MAX,
  type AcoesParaJogador,
  type AlvoParaJogador,
  type BandoParaJogador,
  type CartaParaJogador,
  type ComandoDoBando,
  type MembroNoComando,
  type EscolhaDeCompanionsParaJogador,
  type CombateParaJogador,
  type ContraParaJogador,
  type EstadoParaJogador,
  type GolpeParaJogador,
  type FormaEsperandoOMestre,
  type InvocacaoDoDono,
  type MarcaParaJogador,
  type AjudaParaJogador,
  AJUDAS_PARA_JOGADOR_MAX,
  TEXTO_DA_AJUDA_MAX,
  type LadoNaCarta,
  type MembroDoBandoParaJogador,
  type ReacaoParaJogador,
  type SaidaParaJogador,
  type SeloParaJogador,
  type VidaNaCarta,
} from '../../lib/batalha/vistaDoJogador'
import { lerCatalogoDeCondicoes } from '../../lib/condicoesProprias'
import { condicaoParaOJogador } from '../../lib/condicoes/paraOJogador'
import { lerPilhas, lerSaidaDaCondicao, lerTipoDaCondicao } from '../../lib/condicoes/leitura'
import { DERRUBADOS_MAX } from '../../lib/batalha/derrubados'
import type { ContaDeDerrubados } from '../../lib/batalha/requisitos/contexto'
import { NIVEL_DO_ACUMULADOR_MAX, SUBIDAS_POR_RODADA_MAX } from '../../lib/batalha/requisitos/modelo'
import { lerAreaADedo } from '../../regras/areaADedo'
import { bloqueiosLidos } from '../../regras/batalha/bloqueiosNaTela'
import { regraDaFichaLida } from '../../regras/batalha/regraDaFicha'
import { NOME_NA_VIDA_MAX, ROTULO_DA_VIDA_MAX, VIDAS_NA_LINHA_MAX } from '../../regras/batalha/vidasNoRegistro'
import { avisarCampoIgnorado, leitorTolerante, lerSoVerdadeiro, type LerOpcional } from '../../lib/fio/leitorTolerante'
import { ehTextoAte as textoAte, isRecord } from '../../lib/fio/validar'
import {
  ID_DA_BATALHA_MAX,
  COR_HEX,
  PERSONAGEM_ID_MAX,
  RODADA_MAX,
  type BatalhaEstadoMessage,
  type BatalhaAliadosMessage,
  ALIADOS_MAX,
} from './mensagensDaBatalha'
import { lerTexto, lerInteiro, cheia, lerLista, lerListaSemOsTortos, inteiroAte, idOuNulo } from './leitoresComunsDaBatalha'
import {
  lerModsOpcionais,
  CARTAO_ID_MAX,
  lerArmas,
  lerCartaoId,
  lerAcaoDaTecnica,
  LADOS_DO_D20,
  lerModificador,
  SAIDAS_TIRADAS_MAX,
  lerSaida,
} from './pedidosDaBatalha'

// ---- host → jogador ----

function lerLado(value: unknown): LadoNaCarta | null {
  return value === 'eu' || value === 'aliado' || value === 'outro' ? value : null
}

function lerDuracao(value: unknown): DuracaoDaExtra | null {
  return value === 'rodada' || value === 'sempre' ? value : null
}

function lerCarta(value: unknown): CartaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, tokenId, nome, lado } = value
  const ladoLido = lerLado(lado)
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_NA_CARTA_MAX) || ladoLido === null) return null
  const carta: CartaParaJogador = { id, tokenId, nome, lado: ladoLido }
  // Fase 2 da arrumação: cada opcional abaixo, torto (ou no lado errado), sai sozinho com aviso e a carta chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.cartas')
  // Perfil, queda e Escudo (C10) só nas cartas dele e dos aliados: na de "outro" (NPC), é forjado.
  const doLado = ladoLido !== 'outro'
  const equipe = opcional('equipe', value.equipe, (item) => (isRecord(item) && textoAte(item.nome, 1, NOME_DA_EQUIPE_MAX) && typeof item.cor === 'string' && COR_HEX.test(item.cor) ? { nome: item.nome, cor: item.cor } : null))
  if (equipe !== undefined) carta.equipe = equipe
  const personagemId = opcional('personagemId', value.personagemId, (item) => (doLado ? lerTexto(1, PERSONAGEM_ID_MAX)(item) : null))
  if (personagemId !== undefined) carta.personagemId = personagemId
  const extra = opcional('extra', value.extra, lerDuracao)
  if (extra !== undefined) carta.extra = extra
  if (opcional('caiu', value.caiu, (item) => (doLado ? lerSoVerdadeiro(item) : null))) carta.caiu = true
  if (opcional('dePe', value.dePe, lerSoVerdadeiro)) carta.dePe = true
  const escudo = opcional('escudo', value.escudo, (item) => (doLado ? lerInteiro(1, DANO_MAX)(item) : null))
  if (escudo !== undefined) carta.escudo = escudo
  // C10: o cheio da barra só junto do Escudo e acima dele.
  const escudoMax = opcional('escudoMax', value.escudoMax, (item) => (escudo === undefined ? null : lerInteiro(escudo + 1, DANO_MAX)(item)))
  if (escudoMax !== undefined) carta.escudoMax = escudoMax
  // F3 (fatia T): o nome da forma e os selos vão a quem vê a carta, de qualquer lado (Q5).
  const forma = opcional('forma', value.forma, lerTexto(1, NOME_DA_FORMA_MAX))
  if (forma !== undefined) carta.forma = forma
  const selos = opcional('selos', value.selos, (item) => cheia(lerLista(item, SELOS_POR_TOKEN_MAX, lerSeloVisto)))
  if (selos !== undefined) carta.selos = selos
  const bando = opcional('bando', value.bando, (item) => lerBando(item, ladoLido))
  if (bando !== undefined) carta.bando = bando
  // Unificação do combate (10/11/2026): o host de antes não manda (a mira cai na equipe) e a página de antes não lê.
  const ladoNaLuta = opcional('ladoNaLuta', value.ladoNaLuta, lerInteiro(1, CARTAS_PARA_JOGADOR_MAX))
  if (ladoNaLuta !== undefined) carta.ladoNaLuta = ladoNaLuta
  // A vida na carta é só a do NPC que luta do lado dele: o da equipe (sai como "outro") e o que ele controla (sai como
  // "eu", e fora da vez do NPC a página não tem a ficha). A do aliado ele lê da ficha que já tem.
  const vida = opcional('vida', value.vida, (item) => (ladoLido === 'aliado' || carta.bando !== undefined ? null : lerVidaNaCarta(item)))
  if (vida !== undefined) carta.vida = vida
  // COMPANION: o nome do dono; o host de antes não manda, e a página de antes não lê.
  const companionDe = opcional('companionDe', value.companionDe, lerTexto(1, NOME_DO_DONO_MAX))
  if (companionDe !== undefined) carta.companionDe = companionDe
  return carta
}

/** COMPANION: o nome do dono e o do grupo no fio (o nome do personagem tem 80 de teto). */
const NOME_DO_DONO_MAX = 80
const GRUPOS_NA_ESCOLHA_MAX = 12
const OPCOES_DO_GRUPO_MAX = 40
const LIMITE_NO_FIO_MAX = 20

/** 27/11/2026: o nível do companion saiu ("serve para nada"); o `nivel` de um host antigo é ignorado, sem recusar a opção. */
function lerOpcaoDeCompanion(value: unknown): OpcaoDeCompanion | null {
  if (!isRecord(value)) return null
  const { personagemId, nome, retrato, modo, vida, agilidade, desmaiada } = value
  if (!textoAte(personagemId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 1, NOME_DO_DONO_MAX)) return null
  if ((modo !== 'luta' && modo !== 'efeito') || typeof desmaiada !== 'boolean' || typeof agilidade !== 'number' || !Number.isFinite(agilidade)) return null
  if (retrato !== null && !ehRefDeMidia(retrato)) return null
  const vidaLida = vida === null ? null : lerVidaNaCarta(vida)
  if (vida !== null && vidaLida === null) return null
  return { personagemId, nome, retrato, modo, vida: vidaLida, agilidade, desmaiada }
}

function lerGrupoNaEscolha(value: unknown): GrupoNaEscolha | null {
  if (!isRecord(value)) return null
  const { id, nome, limite } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 1, NOME_DO_DONO_MAX) || !inteiroAte(limite, 1, LIMITE_NO_FIO_MAX)) return null
  const opcoes = lerLista(value.opcoes, OPCOES_DO_GRUPO_MAX, lerOpcaoDeCompanion)
  const padrao = lerLista(value.padrao, OPCOES_DO_GRUPO_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  if (opcoes === null || padrao === null) return null
  return { id, nome, limite, opcoes, padrao: padrao.filter((ide) => opcoes.some((opcao) => opcao.personagemId === ide)) }
}

function lerEscolhaDeCompanions(value: unknown): EscolhaDeCompanionsParaJogador | null {
  if (!isRecord(value)) return null
  const { donoPersonagemId, donoNome } = value
  if (!textoAte(donoPersonagemId, 1, ID_DA_BATALHA_MAX) || !textoAte(donoNome, 1, NOME_DO_DONO_MAX)) return null
  const grupos = lerLista(value.grupos, GRUPOS_NA_ESCOLHA_MAX, lerGrupoNaEscolha)
  return grupos === null || grupos.length === 0 ? null : { donoPersonagemId, donoNome, grupos }
}

/** A vida no fio: o atual de 0 ao teto, o máximo de 1 ao teto. */
function lerVidaNaCarta(value: unknown): VidaNaCarta | null {
  if (!isRecord(value) || !inteiroAte(value.atual, 0, DANO_MAX) || !inteiroAte(value.maximo, 1, DANO_MAX)) return null
  return { atual: value.atual, maximo: value.maximo }
}

/**
 * Invocação: o bando na carta. Dono opcional (só se a tela dele tem a
 * ficha), até `MEMBROS_DO_BANDO_MAX` membros. A vida do invocado só vem do
 * lado do dono: vida numa carta de "outro" é mensagem forjada (decisão 7). O dono e a vida, tortos ou forjados, saem
 * sozinhos: o bando chega sem eles.
 */
function lerBando(value: unknown, lado: LadoNaCarta): BandoParaJogador | null {
  if (!isRecord(value)) return null
  const donoTokenId = leitorTolerante('jogador:batalha.estado.cartas.bando')('donoTokenId', value.donoTokenId, lerTexto(1, ID_DA_BATALHA_MAX))
  const membros = lerLista(value.membros, MEMBROS_DO_BANDO_MAX, (membro) => lerMembroDoBando(membro, lado))
  if (membros === null) return null
  const bando: BandoParaJogador = { membros }
  if (donoTokenId !== undefined) bando.donoTokenId = donoTokenId
  return bando
}

function lerMembroDoBando(value: unknown, lado: LadoNaCarta): MembroDoBandoParaJogador | null {
  if (!isRecord(value)) return null
  const { tokenId, nome, erguido } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_NA_CARTA_MAX)) return null
  const membro: MembroDoBandoParaJogador = { tokenId, nome }
  // L6g: o erguido no bando (só `true`; o resto é ignorado).
  if (erguido === true) membro.erguido = true
  const vida = leitorTolerante('jogador:batalha.estado.cartas.bando')('vida', value.vida, (item) => (lado === 'outro' ? null : lerVidaNaCarta(item)))
  if (vida !== undefined) membro.vida = vida
  return membro
}

/**
 * F3: o selo na carta. Turnos de 0 a `TURNOS_DO_SELO_MAX` (0 = acaba no fim desta vez), ou `null` = até tirar.
 * Tipos de habilidade F2: `mods` (1 a `MODS_POR_SELO_MAX`) e `natureza` em enum fechado, os dois opcionais: torto sai
 * sozinho, com aviso, e o selo fica.
 */
function lerSeloVisto(value: unknown): SeloParaJogador | null {
  if (!isRecord(value)) return null
  const { nome, turnos } = value
  if (!ehNomeDeSelo(nome) || (turnos !== null && !inteiroAte(turnos, 0, TURNOS_DO_SELO_MAX))) return null
  const selo: SeloParaJogador = { nome, turnos }
  const opcional = leitorTolerante('jogador:batalha.estado.cartas.selos')
  const mods = opcional('mods', value.mods, (item) => lerModsOpcionais(item, 1) || null)
  if (mods !== undefined) selo.mods = mods
  const natureza = opcional('natureza', value.natureza, (item) => NATUREZAS_DO_SELO.find((candidata) => candidata === item) ?? null)
  if (natureza !== undefined) selo.natureza = natureza
  // Fase B do alcance: aditivo e tolerante; o torto (de um host mais novo) sai calado, sem recusar o selo nem a lista.
  const alcance = value.alcance === undefined ? null : lerAlcanceDoSelo(value.alcance)
  if (alcance !== null) selo.alcance = alcance
  // Rework das condições (E9): o tipo e as pilhas, aditivos e tolerantes como o alcance.
  const tipo = lerTipoDaCondicao(value.tipo)
  if (tipo !== null) selo.tipo = tipo
  const pilhas = lerPilhas(value.pilhas)
  if (pilhas !== null) selo.pilhas = pilhas
  // L6e (g): o Provocado forte ("só mira quem pôs") chega à mira do jogador na LAN (`dadosDoMenu.ts`, o `soMira` do selo
  // de quem age). Aditivo e tolerante como o alcance: o torto sai calado.
  const soMira = isRecord(value.soMira) ? value.soMira : null
  if (soMira !== null && textoAte(soMira.tokenId, 1, ID_DA_BATALHA_MAX) && textoAte(soMira.nome, 0, NOME_DO_SELO_MAX)) selo.soMira = { tokenId: soMira.tokenId, nome: soMira.nome }
  // LC-2 (i) (o 23): a marca da criada do mestre, aditiva e tolerante como o alcance (a regra NUNCA vem do fio: `cartasComAsCriadas`).
  if (textoAte(value.criada, 1, ID_DA_BATALHA_MAX)) selo.criada = value.criada
  // B34: a regra que mora numa técnica, aditiva; torta = incerta, para a mira não voltar a ler pelo nome.
  if (value.regraDaFicha !== undefined) selo.regraDaFicha = regraDaFichaLida(value.regraDaFicha)
  // B36: o que a condição proíbe, igual: torto = incertos.
  if (value.bloqueios !== undefined) selo.bloqueios = bloqueiosLidos(value.bloqueios)
  return selo
}

function lerLinha(value: unknown): LinhaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, rodada, autor, texto, desfeita, podeDesfazer } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  if (!textoAte(autor, 1, AUTOR_NO_REGISTRO_MAX) || !textoAte(texto, 0, REGISTRO_TEXTO_MAX) || typeof podeDesfazer !== 'boolean') return null
  const linha: LinhaParaJogador = { id, rodada, autor, texto, podeDesfazer }
  // Fase 2 da arrumação: o "desfeita" torto sai sozinho com aviso e a linha chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.registro')
  const lida = opcional('desfeita', desfeita, (item) => (isRecord(item) && textoAte(item.por, 1, AUTOR_NO_REGISTRO_MAX) ? { por: item.por } : null))
  if (lida !== undefined) linha.desfeita = lida
  // O HP antes e depois: o host de antes não manda, e a página de antes não lê. Torto sai sozinho, e a linha fica.
  const vidas = opcional('vidas', value.vidas, (item) => cheia(lerLista(item, VIDAS_NA_LINHA_MAX, lerVidaNaLinha)))
  if (vidas !== undefined) linha.vidas = vidas
  return linha
}

function lerVidaNaLinha(value: unknown): VidaNaLinha | null {
  if (!isRecord(value)) return null
  const { nome, rotulo, de, para } = value
  if (!textoAte(nome, 1, NOME_NA_VIDA_MAX) || !textoAte(rotulo, 1, ROTULO_DA_VIDA_MAX)) return null
  return inteiroAte(de, 0, NUMERO_DA_FICHA_MAX) && inteiroAte(para, 0, NUMERO_DA_FICHA_MAX) ? { nome, rotulo, de, para } : null
}

// ---- F2: os campos novos do recorte ----

/** Teto de uma contagem de ações (1 + as extras do mestre). */
const CONTAGEM_MAX = 1_000
/** Teto dos blocos andados e do limite. */
const BLOCOS_NO_FIO_MAX = 100_000
/** Teto de uma recarga ou de um contador de usos. */
const CONTADOR_DE_TECNICA_MAX = 1_000
/** Teto das rerolagens de uma reação (sem limite na regra; o fio tem). */
const REROLAGENS_MAX = 10_000
/** O `seq` dos efeitos sobe de 1 em 1 por cena. */
export const SEQ_MAX = Number.MAX_SAFE_INTEGER
/** Dados 3D, E0 (D-4): o teto do nome de um tipo de efeito que este leitor não conhece (acima disso é lixo, não versão nova). */
export const TIPO_DE_EFEITO_MAX = 32

function lerContagem(value: unknown): { usadas: number; total: number } | null {
  if (!isRecord(value)) return null
  const { usadas, total } = value
  return inteiroAte(usadas, 0, CONTAGEM_MAX) && inteiroAte(total, 0, CONTAGEM_MAX) ? { usadas, total } : null
}

function lerAcoes(value: unknown): AcoesParaJogador | null {
  if (!isRecord(value) || !isRecord(value.blocos)) return null
  const simples = lerContagem(value.simples)
  const movimento = lerContagem(value.movimento)
  const bonus = lerContagem(value.bonus)
  const { andados, limite } = value.blocos
  if (simples === null || movimento === null || bonus === null || !inteiroAte(andados, 0, BLOCOS_NO_FIO_MAX)) return null
  if (limite !== null && !inteiroAte(limite, 0, BLOCOS_NO_FIO_MAX)) return null
  const acoes: AcoesParaJogador = { simples, movimento, bonus, blocos: { andados, limite } }
  // R6 (lote de 01/11): o ataque adicional da forma ligada (Ignição). Ausente (ou torto) = a forma não dá.
  const ataqueExtra = leitorTolerante('jogador:batalha.estado.acoes')('ataqueExtra', value.ataqueExtra, lerAtaqueExtra)
  if (ataqueExtra !== undefined) acoes.ataqueExtra = ataqueExtra
  return acoes
}

function lerAtaqueExtra(value: unknown): AcoesParaJogador['ataqueExtra'] | null {
  const extra = lerContagem(value)
  return extra === null || !isRecord(value) || typeof value.liberado !== 'boolean' ? null : { ...extra, liberado: value.liberado }
}

/** cartaoId → contador, até `CARTOES_NO_COMBATE_MAX` chaves. */
function lerContadores(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null
  const entradas = Object.entries(value)
  if (entradas.length > CARTOES_NO_COMBATE_MAX) return null
  const lidos: Record<string, number> = {}
  for (const [chave, numero] of entradas) {
    if (!textoAte(chave, 1, CARTAO_ID_MAX) || !inteiroAte(numero, 0, CONTADOR_DE_TECNICA_MAX)) return null
    lidos[chave] = numero
  }
  return lidos
}

function lerCombate(value: unknown): CombateParaJogador | null {
  if (!isRecord(value)) return null
  const { personagemId, overload, carga, concentrouNestaVez, limiteDeArmas } = value
  const recargas = lerContadores(value.recargas)
  const usos = lerContadores(value.usos)
  const armas = value.armas === null ? null : lerArmas(value.armas)
  if (!textoAte(personagemId, 1, PERSONAGEM_ID_MAX) || recargas === null || usos === null || typeof overload !== 'boolean') return null
  if (!inteiroAte(carga, 0, CARGA_MAX) || typeof concentrouNestaVez !== 'boolean' || (value.armas !== null && armas === null)) return null
  if (limiteDeArmas !== null && !inteiroAte(limiteDeArmas, 1, LIMITE_DE_ARMAS_MAX)) return null
  const combate: CombateParaJogador = { personagemId, recargas, usos, overload, carga, concentrouNestaVez, armas, limiteDeArmas }
  return comPassivasLidas(combate, value)
}

/** Tipos de habilidade F3: um lembrete de passiva. Tipo em enum fechado; ids, chave e rodada no teto. */
function lerLembrete(value: unknown): LembreteDaPassiva | null {
  if (!isRecord(value)) return null
  const { cartaoId, tokenId, chave, rodada } = value
  const tipo = TIPOS_DO_LEMBRETE.find((candidato) => candidato === value.tipo)
  if (!textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || tipo === undefined) return null
  if (!textoAte(chave, 1, CHAVE_DA_LEMBRADA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  return { cartaoId, tokenId, tipo, chave, rodada }
}

function lerChaveLembrada(value: unknown): string | null {
  return textoAte(value, 1, CHAVE_DA_LEMBRADA_MAX) ? value : null
}

/** Rework das condições (E9): o selo e a saída de um "Tentar sair" do dono; a saída pelo leitor das condições (só a "pagar"). */
function lerSaidaParaJogador(value: unknown): SaidaParaJogador | null {
  if (!isRecord(value)) return null
  const { seloId, nome } = value
  const saida = lerSaidaDaCondicao(value.saida)
  if (!textoAte(seloId, 1, CARTAO_ID_MAX) || !ehNomeDeSelo(nome) || saida === null || saida.tipo !== 'pagar') return null
  return { seloId, nome, saida }
}

/** REQUISITOS C: id do acumulador → nível (id no teto, inteiro de 1 ao máximo). */
function lerAcumuladores(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null
  const entradas = Object.entries(value)
  if (entradas.length > ACUMULADORES_DO_DONO_MAX) return null
  const niveis: Record<string, number> = {}
  for (const [id, nivel] of entradas) {
    if (!textoAte(id, 1, CARTAO_ID_MAX) || !inteiroAte(nivel, 1, NIVEL_DO_ACUMULADOR_MAX)) return null
    niveis[id] = nivel
  }
  return niveis
}

/**
 * Tipos de habilidade F3: `lembretes`, `lembradas` e `passivasAtivas`, cada um ausente ou lista no teto.
 * F4: `evoluidas` também. 0.6.39: cada campo torto sai sozinho, com aviso, e o combate fica: antes um só apagava o
 * menu e a ficha de todos os personagens dele.
 */
function comPassivasLidas(combate: CombateParaJogador, value: Record<string, unknown>): CombateParaJogador {
  const opcional = leitorTolerante('jogador:batalha.estado.meus')
  const lembretes = opcional('lembretes', value.lembretes, (item) => lerLista(item, LEMBRETES_MAX, lerLembrete))
  const lembradas = opcional('lembradas', value.lembradas, (item) => lerLista(item, LEMBRADAS_MAX, lerChaveLembrada))
  const ativas = opcional('passivasAtivas', value.passivasAtivas, (item) => lerLista(item, PASSIVAS_ATIVAS_MAX, lerCartaoId))
  const evoluidas = opcional('evoluidas', value.evoluidas, (item) => lerLista(item, EVOLUIDAS_MAX, lerCartaoId))
  // Invocação F3: as pendências e os postos do dono (nome, rótulo, opção; nada de números).
  const invocacoes = opcional('invocacoes', value.invocacoes, (item) => lerLista(item, INVOCACOES_DO_DONO_MAX, lerInvocacaoDoDono))
  // Construtor C6: as formas dele esperando o mestre decidir os números (só o nome).
  const formasEsperando = opcional('formasEsperando', value.formasEsperando, (item) => lerLista(item, FORMAS_PENDENTES_MAX, lerFormaEsperando))
  if (invocacoes !== undefined) combate.invocacoes = invocacoes
  if (formasEsperando !== undefined) combate.formasEsperando = formasEsperando
  if (lembretes !== undefined) combate.lembretes = lembretes
  if (lembradas !== undefined) combate.lembradas = lembradas
  if (ativas !== undefined) combate.passivasAtivas = ativas
  if (evoluidas !== undefined) combate.evoluidas = evoluidas
  // E9: o selo e a saída de cada "Tentar sair" dele; aditivo e tolerante (a lista torta sai calada, o combate fica).
  const saidas = value.saidas === undefined ? null : lerLista(value.saidas, LEMBRETES_MAX, lerSaidaParaJogador)
  if (saidas !== null && saidas.length > 0) combate.saidas = saidas
  const acumuladores = opcional('acumuladores', value.acumuladores, lerAcumuladores)
  if (acumuladores !== undefined) combate.acumuladores = acumuladores
  // L4 (ACU): as contas do teto por rodada; aditivo e tolerante (a torta sai calada, o combate fica).
  if (isRecord(value.subidasNaRodada)) {
    const contas: Record<string, { rodada: number; n: number }> = {}
    for (const [chave, conta] of Object.entries(value.subidasNaRodada).slice(0, ACUMULADORES_DO_DONO_MAX)) {
      if (textoAte(chave, 1, CHAVE_DA_SUBIDA_MAX) && isRecord(conta) && inteiroAte(conta.rodada, 1, Number.MAX_SAFE_INTEGER) && inteiroAte(conta.n, 1, SUBIDAS_POR_RODADA_MAX)) contas[chave] = { rodada: conta.rodada, n: conta.n }
    }
    if (Object.keys(contas).length > 0) combate.subidasNaRodada = contas
  }
  // R5: sem reação até a vez dele; R1: os lembretes da marca do atirador.
  if (opcional('semReacao', value.semReacao, lerSoVerdadeiro)) combate.semReacao = true
  const marcas = opcional('marcas', value.marcas, (item) => cheia(lerLista(item, LEMBRETES_DA_MARCA_MAX, lerMarcaParaJogador)))
  if (marcas !== undefined) combate.marcas = marcas
  // REQUISITOS E: os pedidos de ajuda dele (quem pede e a quem pediram).
  const ajudas = opcional('ajudas', value.ajudas, (item) => cheia(lerLista(item, AJUDAS_PARA_JOGADOR_MAX, lerAjudaParaJogador)))
  if (ajudas !== undefined) combate.ajudas = ajudas
  // Fase 8: os itens da mochila dele (frase e mira, sem as peças do efeito).
  const itens = opcional('itens', value.itens, (item) => cheia(lerLista(item, ITENS_PARA_JOGADOR_MAX, lerItemParaJogador)))
  if (itens !== undefined) combate.itens = itens
  // A peça "De pé" e o "Só abre quando": a pergunta da queda, se ele já caiu e a conta dele.
  const queda = opcional('queda', value.queda, lerQuedaDoDono)
  if (queda !== undefined) combate.queda = queda
  if (opcional('jaCaiu', value.jaCaiu, lerSoVerdadeiro)) combate.jaCaiu = true
  const derrubados = opcional('derrubados', value.derrubados, lerContaDeDerrubados)
  if (derrubados !== undefined) combate.derrubados = derrubados
  return combate
}

/** A pergunta "Você caiu" do personagem dele: a ficha e as técnicas abertas (pelo menos uma). */
function lerQuedaDoDono(value: unknown): CombateParaJogador['queda'] | null {
  if (!isRecord(value) || !textoAte(value.tokenId, 1, ID_DA_BATALHA_MAX)) return null
  const tecnicas = cheia(lerLista(value.tecnicas, TECNICAS_DA_QUEDA_MAX, lerCartaoId))
  return tecnicas === null ? null : { tokenId: value.tokenId, tecnicas }
}

function lerContaDeDerrubados(value: unknown): ContaDeDerrubados | null {
  if (!isRecord(value)) return null
  const { so, comInvocados, comRepetidos, tudo } = value
  if (!inteiroAte(so, 0, DERRUBADOS_MAX) || !inteiroAte(comInvocados, 0, DERRUBADOS_MAX) || !inteiroAte(comRepetidos, 0, DERRUBADOS_MAX) || !inteiroAte(tudo, 0, DERRUBADOS_MAX)) return null
  return { so, comInvocados, comRepetidos, tudo }
}

const QUEM_DO_ITEM: readonly QuemOAlvoPega[] = ['inimigos', 'aliados', 'todos', 'si', 'escolha']
const QUEM_NA_AREA: readonly QuemEntraNaArea[] = ['inimigos', 'aliados', 'todos']
const REACOES_DO_ITEM: readonly ReacaoDoTipo[] = ['nunca', 'sempre', 'comDano']
/** Fase 8: casas no alcance e na área do item (a grade de um mapa não passa disso). */
const CASAS_DO_ITEM_MAX = 200
/** Fase 8: o nome da vaga e a frase do efeito no fio (a frase tem até 200 letras, `efeitoResumoLido`). */
const NOME_DO_ITEM_MAX = 200
const RESUMO_DO_ITEM_MAX = 200

/** A forma e, por cima, as casas postas e tiradas a dedo (22/12/2026, Fila 8); a máscara torta sai sozinha. */
function lerFormaDaArea(forma: Record<string, unknown>): FormaDaArea | null {
  const base = lerFormaPura(forma)
  const aDedo = lerAreaADedo(forma.aDedo)
  return base === null || aDedo === undefined ? base : { ...base, aDedo }
}

/** Fase 8: a forma da área do item (raio, frente ou linha), no teto das casas. */
function lerFormaPura(forma: Record<string, unknown>): FormaDaArea | null {
  if (forma.tipo === 'raio' && inteiroAte(forma.casas, 0, CASAS_DO_ITEM_MAX)) return { tipo: 'raio', casas: forma.casas }
  if (forma.tipo === 'frente' && inteiroAte(forma.lado, 1, CASAS_DO_ITEM_MAX)) return { tipo: 'frente', lado: forma.lado }
  if (forma.tipo === 'linha' && inteiroAte(forma.alcance, 1, CASAS_DO_ITEM_MAX)) return { tipo: 'linha', alcance: forma.alcance }
  // Fase C do alcance: a cruz e o leque também são área de quem usa.
  if ((forma.tipo === 'cruz' || forma.tipo === 'leque') && inteiroAte(forma.casas, 1, CASAS_DO_ITEM_MAX)) return { tipo: forma.tipo, casas: forma.casas }
  return null
}

/** Fase 8: a área do item na mira (a forma, quem entra e o centro). */
function lerAreaDoItem(value: unknown): AreaAMao | null {
  if (!isRecord(value) || !isRecord(value.forma)) return null
  const forma = lerFormaDaArea(value.forma)
  const quem = QUEM_NA_AREA.find((candidato) => candidato === value.quem)
  if (forma === null || quem === undefined) return null
  const { centro } = value
  if (centro === undefined) return { forma, quem }
  return centro === 'ponto' || centro === 'alvo' ? { forma, quem, centro } : null
}

/** L8e: o salto com "quem usa escolhe" do item no recorte (as casas e os saltos no teto da peça); torto = `null`. */
function lerSaltoDoItem(value: unknown): SaltoDoGolpe | null {
  if (!isRecord(value) || !inteiroAte(value.casas, 1, SALTO_CASAS_MAX) || !inteiroAte(value.saltos, 1, SALTOS_MAX) || value.escolhe !== true) return null
  if (value.paraSeErrar !== undefined && value.paraSeErrar !== true) return null
  return { casas: value.casas, saltos: value.saltos, escolhe: true, ...(value.paraSeErrar === true ? { paraSeErrar: true } : {}) }
}

/** Fase 8: um item no recorte. Ids, nome e frase no teto; enums fechados; nada de peças. */
function lerItemParaJogador(value: unknown): ItemParaJogador | null {
  if (!isRecord(value)) return null
  const { vagaId, nome, resumo, quantos, gasta } = value
  const acao = lerAcaoDaTecnica(value.acao)
  const quem = QUEM_DO_ITEM.find((candidato) => candidato === value.quem)
  const reacao = REACOES_DO_ITEM.find((candidata) => candidata === value.reacao)
  if (!textoAte(vagaId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 1, NOME_DO_ITEM_MAX) || !textoAte(resumo, 0, RESUMO_DO_ITEM_MAX)) return null
  if (!inteiroAte(quantos, 0, ITEM_QUANTIDADE_MAX) || typeof gasta !== 'boolean' || acao === null || quem === undefined || reacao === undefined) return null
  const item: ItemParaJogador = { vagaId, nome, resumo, quantos, gasta, acao, quem, reacao }
  // A mira é dica de tela (o host confere o pedido): o campo torto sai sozinho e o item continua na mochila dele.
  const opcional = leitorTolerante('jogador:batalha.estado.meus.itens')
  const alcance = opcional('alcance', value.alcance, lerInteiro(0, CASAS_DO_ITEM_MAX))
  if (alcance !== undefined) item.alcance = alcance
  const tetoDeAlvos = opcional('tetoDeAlvos', value.tetoDeAlvos, lerInteiro(1, ITENS_PARA_JOGADOR_MAX))
  if (tetoDeAlvos !== undefined) item.tetoDeAlvos = tetoDeAlvos
  const area = opcional('area', value.area, lerAreaDoItem)
  if (area !== undefined) item.area = area
  for (const chave of ['reviver', 'cura', 'semAlvo'] as const) if (opcional(chave, value[chave], lerSoVerdadeiro)) item[chave] = true
  const salta = opcional('salta', value.salta, lerSaltoDoItem)
  if (salta !== undefined) item.salta = salta
  // L8g: o dano que o host lê das peças (só para a mira); o número no teto do dano, ou 'pelaVida'.
  const dano = opcional('dano', value.dano, (lido) => (lido === 'pelaVida' ? lido : lerInteiro(0, DANO_MAX)(lido)))
  if (dano !== undefined) item.dano = dano
  return item
}

/** R1: um lembrete da marca no recorte do atirador. Só ids, no teto. */
function lerMarcaParaJogador(value: unknown): MarcaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, tokenId, alvoTokenId, cartaoId } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(alvoTokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  return { id, tokenId, alvoTokenId, cartaoId }
}

const ESTADOS_DA_AJUDA = ['esperando', 'recusado', 'venceu', 'cancelado', 'naoPassou'] as const
const RECURSOS_DO_ALIADO = ['sp', 'hp', 'escudo'] as const

/** REQUISITOS E: um pedido de ajuda no recorte. Textos no teto, enums fechados, prazo inteiro ou `null`. */
function lerAjudaParaJogador(value: unknown): AjudaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, papel, frase, nomeDe, nomePara, tecnica, prazoS } = value
  const estado = ESTADOS_DA_AJUDA.find((candidato) => candidato === value.estado)
  const texto = (campo: unknown): campo is string => textoAte(campo, 0, TEXTO_DA_AJUDA_MAX)
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || (papel !== 'pede' && papel !== 'responde') || estado === undefined) return null
  if (!texto(frase) || !texto(nomeDe) || !texto(nomePara) || !texto(tecnica)) return null
  if (prazoS !== null && !inteiroAte(prazoS, 1, 3_600)) return null
  const lida: AjudaParaJogador = { id, papel, frase, nomeDe, nomePara, tecnica, estado, prazoS }
  // O motivo e o preço, tortos, saem sozinhos com aviso: o pedido continua na tela para ele responder.
  const opcional = leitorTolerante('jogador:batalha.estado.meus.ajudas')
  const motivo = opcional('motivo', value.motivo, lerTexto(0, TEXTO_DA_AJUDA_MAX))
  if (motivo !== undefined) lida.motivo = motivo
  const paga = opcional('paga', value.paga, lerPagaDaAjuda)
  if (paga !== undefined) lida.paga = paga
  return lida
}

function lerPagaDaAjuda(value: unknown): AjudaParaJogador['paga'] | null {
  if (!isRecord(value)) return null
  const recurso = RECURSOS_DO_ALIADO.find((candidato) => candidato === value.recurso)
  return recurso === undefined || !inteiroAte(value.n, 1, CUSTO_MAX) ? null : { recurso, n: value.n }
}

/** Invocação F3: um invocado do dono no recorte. Ids, opção, nome e rótulo no teto; `posto` booleano. */
function lerFormaEsperando(value: unknown): FormaEsperandoOMestre | null {
  if (!isRecord(value)) return null
  const { id, cartaoId, nome } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(nome, 0, NOME_DA_FORMA_MAX)) return null
  return { id, cartaoId, nome }
}

function lerInvocacaoDoDono(value: unknown): InvocacaoDoDono | null {
  if (!isRecord(value)) return null
  const { id, cartaoId, opcao, nome, rotulo, posto } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(opcao, 1, NOME_DO_GOLPE_MAX)) return null
  if (!textoAte(nome, 0, NOME_DO_INVOCADO_MAX) || !textoAte(rotulo, 0, NOME_DO_GOLPE_MAX) || typeof posto !== 'boolean') return null
  return { id, cartaoId, opcao, nome, rotulo, posto }
}

export function lerD20(value: unknown): value is number {
  return inteiroAte(value, 1, LADOS_DO_D20)
}

/** A rolagem do host: o total tem de bater com o dado e o modificador. */
function lerRolagem(value: unknown): RolagemDaReacao | null {
  if (!isRecord(value)) return null
  const { d20, modificador, total, vezes } = value
  if (!lerD20(d20) || !lerModificador(modificador) || total !== d20 + modificador || !inteiroAte(vezes, 1, REROLAGENS_MAX)) return null
  const rolagem: RolagemDaReacao = { d20, modificador, total, vezes }
  // Cada opcional torto sai sozinho com aviso: a rolagem (o d20 e o total) é o que a caixa precisa.
  const opcional = leitorTolerante('jogador:batalha.estado.reacoes.rolagem')
  const vantagem = opcional('vantagem', value.vantagem, (item) => lerVantagemNaRolagem(item, d20))
  if (vantagem !== undefined) rolagem.vantagem = vantagem
  // F2 (revisão da fatia E, Marcado): o dado da esquiva é um d20 e nunca passa do que ficou (é o menor dos dois).
  const d20DaEsquiva = opcional('d20DaEsquiva', value.d20DaEsquiva, lerInteiro(1, d20))
  if (d20DaEsquiva !== undefined) rolagem.d20DaEsquiva = d20DaEsquiva
  // L10 (CRI, "Ficou da L10" (d)): a faixa e o multiplicador do crítico da Marca e do Ataca com, na faixa do editor
  // (`criticoLido`); sem eles o jogador pela LAN via o dano do crítico com o x1,5 de sempre no botão.
  const critaAte = opcional('critaAte', value.critaAte, lerInteiro(2, CRITA_ATE_MAX))
  if (critaAte !== undefined) rolagem.critaAte = critaAte
  const critico = opcional('critico', value.critico, lerInteiro(CRITICO_VEZES_MIN, CRITICO_VEZES_MAX))
  if (critico !== undefined) rolagem.critico = critico
  return rolagem
}

/** Conserto das fichas F1 (S4): o outro d20 tem de ser dado e o que ficou tem de ser o melhor (ou o pior). */
function lerVantagemNaRolagem(value: unknown, d20: number): VantagemNaRolagem | null {
  if (!isRecord(value)) return null
  const { outro } = value
  const modo = VANTAGENS_DO_DADO.find((candidato) => candidato === value.modo)
  if (modo === undefined || !lerD20(outro)) return null
  const ficouCerto = modo === 'vantagem' ? d20 >= outro : d20 <= outro
  return ficouCerto ? { modo, outro } : null
}

function lerReacao(value: unknown): ReacaoParaJogador | null {
  if (!isRecord(value)) return null
  const { golpeId, tokenId, nome, dano } = value
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(value.atacante, 0, NOME_NA_CARTA_MAX)) return null
  // O atacante sem nome (o host de antes mandava vazio) não tira a caixa REAÇÃO da tela.
  const atacante = value.atacante === '' ? ATACANTE_SEM_NOME : value.atacante
  if (!textoAte(nome, 0, NOME_DO_GOLPE_MAX) || (dano !== null && !inteiroAte(dano, 0, DANO_MAX))) return null
  const reacao: ReacaoParaJogador = { golpeId, tokenId, atacante, nome, dano }
  // A CAIXA DE REAÇÃO (Fase 2 da arrumação): os opcionais abaixo, tortos, saem sozinhos com aviso e a caixa chega
  // sem eles (antes um torto recusava o recorte inteiro, e a caixa não aparecia). Ausente = o host de antes não manda.
  const opcional = leitorTolerante('jogador:batalha.estado.reacoes')
  // F2 (fatia B): a ficha dele que rebate no lugar do alvo (o "perto" do Aplauso); ausente = o próprio alvo.
  const por = opcional('por', value.por, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  if (por !== undefined) reacao.por = por
  if (opcional('perfurante', value.perfurante, lerSoVerdadeiro)) reacao.perfurante = true
  // A porcentagem só anda com o Perfurante (sem ele não há o que perfurar).
  const perfuracao = opcional('perfuracao', value.perfuracao, (item) => (reacao.perfurante === true && inteiroAte(item, PERFURACAO_MIN, PERFURACAO_MAX) ? item : null))
  if (perfuracao !== undefined) reacao.perfuracao = perfuracao
  // Conserto das fichas F1: o golpe Overload. F2 (revisão da fatia E): o golpe Surpresa que espera a técnica contra ela.
  if (opcional('overload', value.overload, lerSoVerdadeiro)) reacao.overload = true
  if (opcional('surpresa', value.surpresa, lerSoVerdadeiro)) reacao.surpresa = true
  const rolagem = opcional('rolagem', value.rolagem, lerRolagem)
  if (rolagem !== undefined) reacao.rolagem = rolagem
  // Rework das habilidades (D3): as saídas que a raça de quem atacou tira (lista vazia = torta).
  const semSaidas = opcional('semSaidas', value.semSaidas, (item) => {
    const lidas = lerLista(item, SAIDAS_TIRADAS_MAX, lerSaida)
    return lidas === null || lidas.length === 0 ? null : [...new Set(lidas)]
  })
  if (semSaidas !== undefined) reacao.semSaidas = semSaidas
  return reacao
}

function lerAlvoVisto(value: unknown): AlvoParaJogador | null {
  if (!isRecord(value)) return null
  const { tokenId, d20, total } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX)) return null
  const alvo: AlvoParaJogador = { tokenId }
  // Fase 2 da arrumação: o opcional torto sai sozinho com aviso e o alvo (e o golpe) chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.golpes')
  // O dado e o total andam juntos: um sem o outro, ou o total fora do alcance do dado, tira os dois.
  const dado = d20 === undefined && total === undefined ? undefined : opcional('d20', { d20, total }, () => (lerD20(d20) && inteiroAte(total, d20 - MODIFICADOR_DA_REACAO_MAX, d20 + MODIFICADOR_DA_REACAO_MAX) ? { d20, total } : null))
  if (dado !== undefined) Object.assign(alvo, dado)
  const saida = opcional('saida', value.saida, lerSaida)
  if (saida !== undefined) alvo.saida = saida
  return alvo
}

function lerGolpeVisto(value: unknown): GolpeParaJogador | null {
  if (!isRecord(value)) return null
  const { golpeId, atacanteTokenId, nome } = value
  const alvos = cheia(lerLista(value.alvos, ALVOS_MAX, lerAlvoVisto))
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(atacanteTokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_DO_GOLPE_MAX) || alvos === null) return null
  // Tipos de habilidade F4: a opção escolhida, opcional; torta sai sozinha com aviso (Fase 2 da arrumação).
  const variante = leitorTolerante('jogador:batalha.estado.golpes')('variante', value.variante, lerTexto(1, NOME_DO_GOLPE_MAX))
  return variante === undefined ? { golpeId, atacanteTokenId, nome, alvos } : { golpeId, atacanteTokenId, nome, alvos, variante }
}

function lerContra(value: unknown): ContraParaJogador | null {
  if (!isRecord(value)) return null
  const { golpeId, tokenId, atacanteTokenId } = value
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !idOuNulo(atacanteTokenId)) return null
  const contra: ContraParaJogador = { golpeId, tokenId, atacanteTokenId }
  // L3 (FORA): a técnica que deu a ação, o "só isto" e o "de graça" (ausente = o contra-ataque de hoje). Fase 2 da
  // arrumação: cada um, torto, sai sozinho com aviso e o contra chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.contras')
  const origem = opcional('origem', value.origem, lerTexto(1, NOME_DO_GOLPE_MAX))
  if (origem !== undefined) contra.origem = origem
  const so = opcional('so', value.so, (item) => (item === 'atacar' ? item : isRecord(item) && Object.keys(item).length === 1 && textoAte(item.tecnica, 1, NOME_DO_GOLPE_MAX) ? { tecnica: item.tecnica } : null))
  if (so !== undefined) contra.so = so
  if (opcional('deGraca', value.deGraca, lerSoVerdadeiro)) contra.deGraca = true
  if (opcional('seguraAVez', value.seguraAVez, lerSoVerdadeiro)) contra.seguraAVez = true
  // L7d (p): quem fugiu de perto no ataque de oportunidade (o menu o marca na mira).
  const oportunidade = opcional('oportunidade', value.oportunidade, lerTexto(1, ID_DA_BATALHA_MAX))
  if (oportunidade !== undefined) contra.oportunidade = oportunidade
  return contra
}

/** Os campos da F2 já lidos (cada um torto saiu sozinho, com aviso). */
interface CamposDaF2 {
  acoes?: AcoesParaJogador
  meus?: CombateParaJogador[]
  reacoes?: ReacaoParaJogador[]
  golpes?: GolpeParaJogador[]
  contras?: ContraParaJogador[]
}

function lerCamposDaF2(value: Record<string, unknown>, minhaVez: boolean, opcional: LerOpcional): CamposDaF2 {
  // As ações só vêm na vez dele: fora dela é forjado (sai o campo).
  const acoes = opcional('acoes', value.acoes, (item) => (minhaVez ? lerAcoes(item) : null))
  const meus = opcional('meus', value.meus, (item) => lerLista(item, MEUS_NO_COMBATE_MAX, lerCombate))
  const reacoes = opcional('reacoes', value.reacoes, (item) => lerLista(item, GOLPES_PENDENTES_MAX, lerReacao))
  const golpes = opcional('golpes', value.golpes, (item) => lerLista(item, GOLPES_PENDENTES_MAX, lerGolpeVisto))
  const contras = opcional('contras', value.contras, (item) => lerLista(item, GOLPES_PENDENTES_MAX, lerContra))
  const campos: CamposDaF2 = {}
  if (acoes !== undefined) campos.acoes = acoes
  if (meus !== undefined) campos.meus = meus
  if (reacoes !== undefined) campos.reacoes = reacoes
  if (golpes !== undefined) campos.golpes = golpes
  if (contras !== undefined) campos.contras = contras
  return campos
}

/** O recorte inteiro. A vez e a próxima, quando há, têm de ser cartas da lista. */
export function lerEstadoParaJogador(value: unknown): EstadoParaJogador | null {
  if (!isRecord(value)) return null
  const { rodada, turno, vez, proxima, minhaVez, vezForaDaVista, cartas, registro, regras } = value
  if (!inteiroAte(rodada, 1, RODADA_MAX) || !isRecord(turno)) return null
  const { n, m } = turno
  if (!inteiroAte(m, 0, CARTAS_PARA_JOGADOR_MAX) || !inteiroAte(n, 0, m)) return null
  if (!idOuNulo(vez) || !idOuNulo(proxima) || typeof minhaVez !== 'boolean' || typeof vezForaDaVista !== 'boolean') return null
  const cartasLidas = lerLista(cartas, CARTAS_PARA_JOGADOR_MAX, lerCarta)
  // 0.6.39: a linha torta sai sozinha, com aviso: uma linha de histórico não vale a batalha inteira.
  const linhas = lerListaSemOsTortos(registro, REGISTRO_PARA_JOGADOR_MAX, lerLinha, () => avisarCampoIgnorado('jogador:batalha.estado', 'registro'))
  if (cartasLidas === null || linhas === null) return null
  const ids = new Set(cartasLidas.map((carta) => carta.id))
  if ((vez !== null && !ids.has(vez)) || (proxima !== null && !ids.has(proxima))) return null
  // Fase 2 da arrumação: daqui para baixo, cada opcional torto (ou fora da vez certa) sai sozinho com aviso e o
  // recorte chega sem ele. Antes, um só recusava o estado inteiro e a batalha sumia da tela do jogador.
  const opcional = leitorTolerante('jogador:batalha.estado')
  // As regras do campo tortas (ou ausentes) viram "sem regras do campo": quem confere o pedido dele é o host.
  const regrasLidas: RegrasDaBatalha | null = regras === null ? null : (opcional('regras', regras, lerRegrasDaBatalha) ?? null)
  const daF2 = lerCamposDaF2(value, minhaVez, opcional)
  // F3 (fatia J): o Judge, só `{ x, y }` finitos no teto.
  const judge = opcional('judge', value.judge, lerJudgeNaCena)
  // F3 (fatia T): as imagens de forma, só de fichas com carta na lista.
  const tokensDasCartas = new Set(cartasLidas.map((carta) => carta.tokenId))
  const aparencias = opcional('aparencias', value.aparencias, (item) => lerAparencias(item, tokensDasCartas))
  // C8/C9: os retratos dos colegas, só referência de mídia (curta), de fichas com carta na lista.
  const retratos = opcional('retratos', value.retratos, (item) => lerAparencias(item, tokensDasCartas, ehRefDeMidia))
  // Conserto de 19/11: a vez dele espera o contra-ataque de outra ficha (só na vez dele; quem contra-ataca, carta da lista ou fora da vista).
  const esperaContra = opcional('esperaContra', value.esperaContra, (item) => (minhaVez ? lerEsperaDoContra(item, tokensDasCartas) : null))
  // G1 (L2): o comando do bando, só na vez da carta de bando que saiu, com membros dela.
  const comando = opcional('comando', value.comando, (item) => lerComandoDoBando(item, vez, cartasLidas))
  // L6e (g2): a vez da ficha dele que o mestre comanda (encantada por outro): só `true`, com a vez na lista e sem `minhaVez`.
  const vezDoMestre = opcional('vezDoMestre', value.vezDoMestre, (item) => (vez === null || minhaVez ? null : lerSoVerdadeiro(item)))
  // LC-2 (i) (o 23 e o E6): as criadas do mestre nos selos à vista, aditivas e tolerantes (a torta sai calada) e de novo no
  // recorte do jogador; cada selo marcado ganha aqui, na tela dele, a regra dela (o menu e a mira a leem). Nunca do fio.
  const condicoesCriadas = lerCatalogoDeCondicoes(value.condicoesCriadas).map(condicaoParaOJogador)
  const estado: EstadoParaJogador = { rodada, turno: { n, m }, vez, proxima, minhaVez, vezForaDaVista, cartas: cartasComAsCriadas(cartasLidas, condicoesCriadas), registro: linhas, regras: regrasLidas, ...daF2 }
  if (vezDoMestre === true) estado.vezDoMestre = true
  if (judge !== undefined) estado.judge = judge
  if (aparencias !== undefined) estado.aparencias = aparencias
  if (retratos !== undefined) estado.retratos = retratos
  if (esperaContra !== undefined) estado.esperaContra = esperaContra
  if (comando !== undefined) estado.comando = comando
  // COMPANION: as escolhas de quem vai que esperam este jogador.
  const companions = opcional('companions', value.companions, (item) => lerLista(item, GRUPOS_NA_ESCOLHA_MAX, lerEscolhaDeCompanions))
  if (companions !== undefined && companions.length > 0) estado.companions = companions
  // L7 (MUR): as Muralhas de pé (casas na grade e se barram a visão).
  const muralhas = opcional('muralhas', value.muralhas, (item) => lerLista(item, MURALHAS_PARA_JOGADOR_MAX, lerMuralha))
  if (muralhas !== undefined && muralhas.length > 0) estado.muralhas = muralhas
  // L8 (ARM): as armadilhas que ele vê, com os tetos da Muralha.
  const armadilhas = opcional('armadilhas', value.armadilhas, (item) => lerLista(item, MURALHAS_PARA_JOGADOR_MAX, lerArmadilha))
  if (armadilhas !== undefined && armadilhas.length > 0) estado.armadilhas = armadilhas
  if (condicoesCriadas.length > 0) estado.condicoesCriadas = condicoesCriadas
  return estado
}

/**
 * G1 (L2): o comando do bando (`EstadoParaJogador.comando`). Só com a `vez` na carta de bando da lista, `cartaId` igual a
 * ela, e cada membro um token da carta (até `MEMBROS_DO_BANDO_MAX`, ao menos 1), com ficha e ações lidas. Torto = `null`.
 */
function lerComandoDoBando(value: unknown, vez: string | null, cartas: readonly CartaParaJogador[]): ComandoDoBando | null {
  if (!isRecord(value) || vez === null || value.cartaId !== vez) return null
  const doBando = cartas.find((carta) => carta.id === vez)?.bando
  if (doBando === undefined) return null
  const tokens = new Set(doBando.membros.map((membro) => membro.tokenId))
  const membros = lerLista(value.membros, MEMBROS_DO_BANDO_MAX, (item) => lerMembroNoComando(item, tokens))
  if (membros === null || membros.length === 0) return null
  return { cartaId: vez, membros }
}

function lerMembroNoComando(value: unknown, tokens: ReadonlySet<string>): MembroNoComando | null {
  if (!isRecord(value)) return null
  const { tokenId, personagemId } = value
  if (typeof tokenId !== 'string' || !tokens.has(tokenId) || !textoAte(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  const acoes = lerAcoes(value.acoes)
  return acoes === null ? null : { tokenId, personagemId, acoes }
}

/** `{ tokenId }`: o token de uma carta da lista; o que não é carta dela vira "alguém" (`null`). Torto = `null` do leitor. */
function lerEsperaDoContra(value: unknown, tokensDasCartas: ReadonlySet<string>): { tokenId: string | null } | null {
  if (!isRecord(value)) return null
  const { tokenId } = value
  if (tokenId === null) return { tokenId: null }
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX)) return null
  return { tokenId: tokensDasCartas.has(tokenId) ? tokenId : null }
}

/** F3: tokenId → imagem da forma (referência de mídia ou a embutida). Token sem carta na lista = forjado; vazio também. */
function lerAparencias(value: unknown, tokensDasCartas: ReadonlySet<string>, imagemValida: (imagem: unknown) => imagem is string = ehImagemDaMesa): Record<string, string> | null {
  if (!isRecord(value)) return null
  const entradas = Object.entries(value)
  if (entradas.length === 0 || entradas.length > APARENCIAS_MAX) return null
  const lidas: Record<string, string> = {}
  for (const [tokenId, imagem] of entradas) {
    if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !tokensDasCartas.has(tokenId) || !imagemValida(imagem)) return null
    lidas[tokenId] = imagem
  }
  return lidas
}

/** L7 (MUR): uma Muralha no fio: as casas (no teto, dentro da grade) e se barra a visão. Sem casa nenhuma = torta. */
/** L8 (ARM): uma armadilha no fio: só as casas, nos tetos da Muralha. */
function lerArmadilha(value: unknown): ArmadilhaParaJogador | null {
  if (!isRecord(value)) return null
  const casas = lerCasasDaZona(value.casas)
  return casas === null || casas.length === 0 ? null : { casas }
}

/** As casas da Muralha e da armadilha no fio (o teto e a maior coluna ou linha). */
function lerCasasDaZona(value: unknown): { col: number; row: number }[] | null {
  return lerLista(value, CASAS_DA_MURALHA_MAX, (item) => {
    if (!isRecord(item)) return null
    const { col, row } = item
    return inteiroAte(col, 0, CASA_DA_MURALHA_MAX) && inteiroAte(row, 0, CASA_DA_MURALHA_MAX) ? { col, row } : null
  })
}

function lerMuralha(value: unknown): MuralhaDaZona | null {
  if (!isRecord(value) || typeof value.visao !== 'boolean') return null
  const casas = lerCasasDaZona(value.casas)
  return casas === null || casas.length === 0 ? null : { casas, visao: value.visao }
}

export function parseBatalhaEstado(value: unknown): BatalhaEstadoMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.estado' || !('estado' in value)) return null
  if (value.estado === null) return { type: 'batalha.estado', estado: null }
  const estado = lerEstadoParaJogador(value.estado)
  return estado === null ? null : { type: 'batalha.estado', estado }
}

/** Personagem torto sai sozinho (como no `personagens`); a lista que não é lista, ou acima do teto, recusa. */
export function parseBatalhaAliados(value: unknown): BatalhaAliadosMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.aliados') return null
  if (!Array.isArray(value.personagens) || value.personagens.length > ALIADOS_MAX) return null
  const personagens = value.personagens.map(personagemDoArquivo).filter((p): p is Personagem => p !== null)
  return { type: 'batalha.aliados', personagens }
}
