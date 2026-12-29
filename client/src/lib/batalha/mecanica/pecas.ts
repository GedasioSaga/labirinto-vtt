import type { PecaDa, PecaDaMecanica } from './dasPecas/tiposDaInvocacaoEDoDevolve'
import { type ElementoDaPeca, type FamiliaDaPeca, FAMILIAS_DAS_PECAS, GATILHOS_MAX, PECAS_MAX } from './dasPecas/tipos'
import { type Cru, lista, ONDE, PecaTorta, registro, torta, umDe } from './dasPecas/leitor'
import { lerGatilho, lerImbuir, lerPergunta, lerRaca, lerSeloPelasRespostas } from './dasPecas/leituraDaPerguntaEDoGatilho'
import { lerDiminui, lerMarca, lerStatus, lerTransformacao } from './dasPecas/leituraDaForma'
import { lerInvocacao } from './dasPecas/leituraDaInvocacao'
import { lerDePe } from './dasPecas/pecaDePe'
import { lerDevolve, lerLigada, lerReageComoSempre, lerResiste, lerValor } from './dasPecas/leituraDoDevolveEDaLigada'
import { elementoDeFabrica, PECA_DE_PARTIDA, pecasDo } from './dasPecas/padroes'

/**
 * AS PEÇAS DA VERSÃO 5 (rework do editor de habilidades, E1; docs/design/habilidades-rework/PLANO.md
 * D1 a D3, protótipo aprovado `prototipo.html`, `PECAS` e `pecaNova`). A `mecanica` da versão 5 é a 4
 * com a lista `pecas`: as famílias do protótipo, menos o Acumulador, que mora no `cartao.acumulador`
 * (D9). Cada peça guarda só o que difere do padrão (`PECA_DE_PARTIDA`, o `pecaNova` do protótipo):
 * o leitor completa o resto e `pecaParaGuardar` tira o que é igual ao padrão.
 *
 * Tudo ou nada, como as outras peças: família desconhecida, chave desconhecida ou número fora da faixa
 * = a mecânica inteira é inválida (o cartão fica à mão). O motor nunca lê a peça crua: a tradução para
 * a linha da tabela à mão (`MecanicaAMao`) mora em `leitura.ts` (D3), e o "Muda atributo" vira selo dos
 * Efeitos na leitura do motor (`pecasParaOMotor`, `golpe.ts`).
 *
 * Fora da peça, de propósito (uma coisa, um lugar): os usos por batalha da forma (`limite.usosPorBatalha`
 * da mecânica), a defesa da reação que devolve (`reacao.defesa`), a técnica que a forma libera (o
 * requisito B3 da técnica liberada, D8) e o acumulador (`cartao.acumulador`, D9). A tela da peça mostra
 * e muda esses lugares.
 *
 * API pública (estável para E2 a E7):
 * - tipos: `FamiliaDaPeca`, `PecaDaMecanica` e uma interface por família (`PecaPergunta` ... `PecaDevolve`),
 *   `CondicaoDaPeca`, `RespostaDaPeca`, `PerguntaDaPeca`, `ElementoDaPeca`, `EfeitoDoGatilho`,
 *   `QuandoOGatilhoDispara`, `ModDaForma`, `ItemDoStatus`; condições personalizáveis (mecânica 7):
 *   `PedidoDaCondicaoPosta` e `MarcaDaForma`;
 * - dados: `FAMILIAS_DAS_PECAS` (a ordem da tela), `PECA_DE_PARTIDA`, `ELEMENTOS_DE_FABRICA`,
 *   `NOME_DA_FADIGA`, `ATRIBUTO_DA_VELOCIDADE` e os tetos (`PECAS_MAX` ...);
 * - funções: `lerPecas` (nunca lança), `pecaNova`, `pecaParaGuardar`, `pecasParaGuardar`, `pecasDo`,
 *   `motivoDasPecasComOUso`, `lerPedidoDaCondicao` (nunca lança; o selo dos Efeitos usa o mesmo).
 *
 * Puro: sem store, sem rede.
 *
 * Arrumação (Fase 3): os tetos, os tipos, os padrões e os leitores de cada família moram em `dasPecas/`.
 * Este arquivo reexporta tudo (os chamadores não mudam) e guarda `lerPecas`, o uso e o gravar.
 */

export { PECAS_MAX, GATILHOS_MAX, PERGUNTAS_MAX, RESPOSTAS_POR_PERGUNTA_MIN, RESPOSTAS_POR_PERGUNTA_MAX, TEXTO_DA_PERGUNTA_MAX, AVISO_DO_GATILHO_MAX, NOME_CURTO_MAX, CD_DA_MARCA_MAX, ELEMENTOS_MAX, EFEITOS_DO_GATILHO_MAX, MODS_DA_FORMA_MAX, ITENS_DO_STATUS_MAX, TURNOS_DA_PECA_MAX, CORTE_DA_RACA_MAX, NOME_DA_FADIGA, ATRIBUTO_DA_VELOCIDADE, nomeDoAtributoDaPeca, atributoNoMotor, FAMILIAS_DAS_PECAS, CATEGORIAS_DO_TESTE, CASAS_DO_MOVER_MAX, CD_DO_RESISTE_MAX, VALORES_MAX, VALOR_DA_FICHA_MAX, NOMES_QUE_NAO_SAO_VALOR, precoDaResposta, CUSTO_DA_RESPOSTA_MAX, respostasVetadas, TURNOS_DO_SELO_PERGUNTADO_MAX, GOLPES_DO_ATACAR_REFORCADO_MAX, FORMULA_DA_PECA_MAX, GATILHOS_DE_PERTO, CASAS_DO_PERTO_MAX, GATILHOS_COM_DE_QUEM, CASAS_DO_DE_QUEM_MAX, GATILHO_ANTES_DO_DANO, ligaAFormaAntesDoDano, GATILHOS_DE_GOLPE, MULTIPLICA_DA_FORMA_MIN, MULTIPLICA_DA_FORMA_MAX, FADIGA_PORCENTO_MIN, FADIGA_PORCENTO_MAX, FADIGA_PORCENTO_PADRAO, QUEM_NA_AREA_DA_FORMA, CASAS_DA_FORMA_MAX, DANO_DA_FORMA_MAX, ESCUDO_DA_FORMA_MAX } from './dasPecas/tipos'
export type { FamiliaDaPeca, CategoriaDoTeste, PedidoDaCondicaoPosta, CondicaoDaPeca, RespostaDaPeca, CustoDaResposta, RecursoDaResposta, MoverDaResposta, PerguntaDaPeca, PecaPergunta, IdDoElemento, ElementoDaPeca, PecaImbuir, PecaSeloPelasRespostas, QuandoOGatilhoDispara, DeQuemDoGatilho, EfeitoDoGatilho, PecaGatilho, PecaRaca, ModDaForma, EfeitoDaForma, SaidaDaForma, FimDaForma, PecaTransformacao, ControleDaForma, LigaSozinha, ItemDoStatus, PecaStatus, PecaDiminui, PecaMarca, MarcaDaForma } from './dasPecas/tipos'
export { CASAS_DO_INVOCADO_MAX, POR_USO_MAX, VEZES_DO_ULTRA_MAX, CONDICOES_AO_NASCER_MAX, MOD_DO_DESVIO_MAX, TECNICAS_DO_MOLDE_MAX, VEZES_DO_INVOCADO_MAX, PORCENTO_DO_DEVOLVE_MAX, PERTO_DO_REBATE_MAX, textoDaVolta, devolveCombinavel, OPCOES_DA_LIGADA_MAX, RODADA_DA_LIGADA_MAX, RECURSO_A_CADA_VEZ_MAX } from './dasPecas/tiposDaInvocacaoEDoDevolve'
export type { ValorDaPeca, NumeroDaInvocacao, TamanhoDoInvocado, ForcaDoUltra, MoldeDoInvocado, DesvioDoInvocado, DuracaoDoInvocado, PecaInvocacao, DeOndeVolta, QuandoVolta, PecaDevolve, PertoDoRebate, VoltaDoGolpe, AcumuladorDaPeca, PecaResiste, OpcaoDaLigada, ACadaVezDaLigada, PecaLigada, PecaReageComoSempre, PecaDaMecanica, PecaDa } from './dasPecas/tiposDaInvocacaoEDoDevolve'
export { LADOS_DO_DADO, VIDA_DO_DE_PE_MAX, PRECO_DO_DE_PE_MAX, PASSA_DO_DADO_MAX, SOBE_DO_DADO_MAX, temCondicao } from './dasPecas/pecaDePe'
export type { PecaDePe, CondicoesDoDePe, DadoDoDePe } from './dasPecas/pecaDePe'
export { ELEMENTOS_DE_FABRICA, PECA_DE_PARTIDA, pecaNova, pecasDo, modificadoresDaPecaDaForma } from './dasPecas/padroes'

// ─── A leitura ──────────────────────────────────────────────────────────────

/** O que a leitura das peças dá. Nunca lança: a peça torta volta com o motivo em português simples. */
export type PecasLidas = { ok: true; pecas: readonly PecaDaMecanica[] } | { ok: false; motivo: string }

export { CHAVES_DO_PEDIDO_DA_CONDICAO, lerPedidoDaCondicao, CHAVES_DA_CONDICAO_DA_PECA, lerEscolhaDaPeca } from './dasPecas/leitor'
export { levaEnquanto, comOEnquanto } from './dasPecas/leituraDaPerguntaEDoGatilho'
export type { PecaComEnquanto } from './dasPecas/leituraDaPerguntaEDoGatilho'
export { CHAVES_DA_INVOCACAO, invocacaoDaVersao8 } from './dasPecas/leituraDaInvocacao'
export { chaveDoValor } from './dasPecas/leituraDoDevolveEDaLigada'

const LEITORES: { readonly [F in FamiliaDaPeca]: (peca: Cru, onde: string) => PecaDa<F> } = {
  pergunta: lerPergunta,
  imbuir: lerImbuir,
  gatilho: lerGatilho,
  raca: lerRaca,
  transformacao: lerTransformacao,
  status: lerStatus,
  diminui: lerDiminui,
  marca: lerMarca,
  invocacao: lerInvocacao,
  devolve: lerDevolve,
  valor: lerValor,
  resiste: lerResiste,
  seloPelasRespostas: lerSeloPelasRespostas,
  ligada: lerLigada,
  reageComoSempre: lerReageComoSempre,
  dePe: lerDePe,
}

function pecaLida(valor: unknown, indice: number): PecaDaMecanica {
  const peca = registro(valor, `peça ${indice + 1}`)
  const familia = umDe(peca.tipo, FAMILIAS_DAS_PECAS, `peça ${indice + 1} (família)`)
  return LEITORES[familia](peca, `${ONDE[familia]} (peça ${indice + 1})`)
}

/**
 * Lê o campo `pecas` da mecânica. Nunca lança: família ou chave desconhecida, número fora da faixa ou
 * família repetida (só o gatilho repete, até `GATILHOS_MAX`) = `{ ok: false, motivo }`.
 */
export function lerPecas(valor: unknown): PecasLidas {
  try {
    const pecas = lista(valor, 0, PECAS_MAX, 'peças').map(pecaLida)
    for (const familia of FAMILIAS_DAS_PECAS) {
      const quantas = pecasDo(pecas, familia).length
      const teto = familia === 'gatilho' ? GATILHOS_MAX : 1
      if (quantas > teto) torta(`${ONDE[familia]} entra ${teto === 1 ? 'uma vez só' : `até ${teto} vezes`} na mesma técnica`)
    }
    return { ok: true, pecas }
  } catch (erro) {
    if (erro instanceof PecaTorta) return { ok: false, motivo: erro.message }
    throw erro
  }
}

/** O que a mecânica diz de como entra em jogo, para conferir as peças (o `uso` e a Overload). */
export interface UsoParaAsPecas {
  uso?: 'ativa' | 'reacao' | 'ativaOuReacao' | 'passiva' | 'manter'
  overload: boolean
}

/**
 * Por que as peças não combinam com o jeito de usar, ou `null` (combinam). A peça que não teria como
 * rodar vira o motivo (tudo ou nada): Imbuir só na "Ligar e manter" (pergunta com ela ligada, D7);
 * Dispara sozinha e Passiva de raça só na passiva; Transformação na "Ligar e manter" ou na Overload;
 * Devolve só no lugar da reação; as peças do golpe (Pergunta, Diminui) e as de uso (Muda atributo,
 * Invocação) nunca na passiva nem na técnica só de reação; a Marca vale na passiva (marca quem o dono
 * acerta, pela pergunta "Marcar?") e só fica de fora da técnica só de reação.
 */
export function motivoDasPecasComOUso(pecas: readonly PecaDaMecanica[], { uso, overload }: UsoParaAsPecas): string | null {
  const passiva = uso === 'passiva'
  const deReacao = uso === 'reacao' || uso === 'ativaOuReacao'
  for (const peca of pecas) {
    const nome = ONDE[peca.tipo]
    switch (peca.tipo) {
      case 'imbuir':
        // P6 (migração das habilidades): o Imbuir sem ligar vale com o cartão na ficha, em qualquer jeito de usar.
        if (uso !== 'manter' && peca.sempre !== true) return `${nome} só vale na técnica "Ligar e manter" (ou marque "vale sem ligar")`
        break
      case 'gatilho':
      case 'raca':
      case 'resiste':
        if (!passiva) return `${nome} só vale na passiva`
        break
      // M2 (migração das habilidades): o Liga à mão é o Ativar da passiva; o Dispara sozinha e a Marca têm o deles.
      case 'ligada':
        if (!passiva) return `${nome} só vale na passiva`
        if (pecas.some((outra) => outra.tipo === 'gatilho' || outra.tipo === 'marca')) return `${nome} não junta com o Dispara sozinha nem com a Marca (cada um tem o próprio Ativar)`
        break
      case 'transformacao':
        if (uso !== 'manter' && !overload) return `${nome} só vale na "Ligar e manter" ou na Overload`
        break
      case 'devolve':
        if (!deReacao) return `${nome} só vale no lugar da reação`
        break
      // M3 (migração das habilidades): a reação de partida é a da técnica que reage; o Devolve o golpe tem a defesa dele.
      case 'reageComoSempre':
        if (!deReacao) return `${nome} só vale no lugar da reação (ou na vez e no lugar da reação)`
        if (pecas.some((outra) => outra.tipo === 'devolve')) return `${nome} não junta com o Devolve o golpe (cada um diz o que a técnica faz com o golpe)`
        break
      case 'marca':
        // Pedido de 27/11/2026 (o Olhar Artístico): a passiva marca quem o dono ACERTA (a pergunta "Marcar?" sai depois
        // do acerto, como a passiva de marca de texto); só a técnica de reação pura não tem acerto do dono para marcar.
        if (uso === 'reacao') return `${nome} não vale na técnica só de reação`
        // Migração das habilidades (M1): só a passiva rola o teste da marca contra a CD (`marcaDaPassivaMontada`).
        if (peca.cd !== undefined && !passiva) return `${nome}: a CD do teste só vale na passiva`
        break
      case 'invocacao':
        if (passiva || uso === 'reacao') return `${nome} não vale na passiva nem na técnica só de reação`
        // L2 (§3.1, frase 5): "enquanto ligada" sai quando a técnica para; sem a "Ligar e manter", nada a parar.
        if (peca.dura === 'ligada' && uso !== 'manter') return `${nome}: "dura enquanto ligada" só vale na técnica "Ligar e manter"`
        // M3 (D4): "enquanto a forma estiver ligada" e "a cada ataque" só com a forma na mesma mecânica (a Overload também).
        if ((peca.dura === 'forma' || peca.porAtaque === true) && !pecas.some((outra) => outra.tipo === 'transformacao')) return `${nome}: "enquanto a forma" e "a cada ataque" só valem com a peça Transformação`
        break
      case 'status':
        // L4 (SOS 1): na passiva, o Muda atributo soma no dono enquanto a passiva valer (o "Enquanto" liga e desliga).
        if (passiva) {
          if (peca.quem !== 'si' || peca.itens.some((item) => item.modo !== 'fixo')) return `${nome} na passiva só vale no dono, com número fixo`
          break
        }
        if (uso === 'reacao') return `${nome} não vale na passiva nem na técnica só de reação`
        if (peca.soSe !== undefined) return `${nome}: o "Enquanto" só vale na passiva`
        break
      case 'pergunta':
      case 'diminui':
      // P5: as perguntas do selo saem ao usar, como as da Pergunta na hora.
      case 'seloPelasRespostas':
        if (passiva || uso === 'reacao') return `${nome} não vale na passiva nem na técnica só de reação`
        break
      // O De pé espera um "Ativar" (na queda, na vez ou na reação): vale em toda Ação que alguém usa.
      case 'dePe':
        if (passiva) return `${nome} não vale na passiva: ela vale sozinha, e na queda a batalha pergunta se a pessoa ativa. Escolha outra Ação`
        break
    }
  }
  return null
}

// ─── Gravar: só o que difere do padrão ─────────────────────────────────────

/** Igualdade de valor (JSON: número, texto, sim/não, lista, objeto). */
function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    const listaB: readonly unknown[] = b
    return a.every((item: unknown, i) => iguais(item, listaB[i]))
  }
  const chaves = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const chave of chaves) {
    const deA: unknown = Reflect.get(a, chave)
    const deB: unknown = Reflect.get(b, chave)
    if (!iguais(deA, deB)) return false
  }
  return true
}

/** Os campos de `valor` diferentes dos de `padrao` (o que vale guardar). */
function soOQueMuda(valor: object, padrao: object, fora: readonly string[]): Record<string, unknown> {
  const guardado: Record<string, unknown> = {}
  for (const chave of Object.keys(valor)) {
    const deValor: unknown = Reflect.get(valor, chave)
    if (fora.includes(chave) || deValor === undefined || iguais(deValor, Reflect.get(padrao, chave))) continue
    guardado[chave] = deValor
  }
  return guardado
}

/** O elemento do Imbuir como o disco o guarda: o de fábrica só com o que mudou (`condicao: null` = tirou a condição de fábrica). */
function elementoParaGuardar(elemento: ElementoDaPeca): Record<string, unknown> {
  if (elemento.id === 'proprio') return { ...elemento }
  const fabrica = elementoDeFabrica(elemento.id)
  const guardado: Record<string, unknown> = { id: elemento.id, ...soOQueMuda(elemento, fabrica, ['id']) }
  if (elemento.condicao === undefined && fabrica.condicao !== undefined) guardado.condicao = null
  return guardado
}

/**
 * A peça como o disco a guarda: a família e só os campos diferentes do padrão (`PECA_DE_PARTIDA`). As
 * listas vão inteiras quando diferem (os elementos do Imbuir, cada um só com o que mudou da fábrica).
 * O leitor devolve a MESMA peça (ida e volta sem perda).
 */
export function pecaParaGuardar(peca: PecaDaMecanica): Record<string, unknown> {
  const guardada: Record<string, unknown> = { tipo: peca.tipo, ...soOQueMuda(peca, PECA_DE_PARTIDA[peca.tipo], ['tipo']) }
  if (peca.tipo === 'imbuir' && guardada.elementos !== undefined) guardada.elementos = peca.elementos.map(elementoParaGuardar)
  return guardada
}

/** As peças como o disco as guarda (`pecaParaGuardar` em cada uma). */
export function pecasParaGuardar(pecas: readonly PecaDaMecanica[]): Record<string, unknown>[] {
  return pecas.map(pecaParaGuardar)
}
