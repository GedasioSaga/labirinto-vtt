import type { CartaoDaFicha } from '../personagem'
import { CHAVE_DO_IMBUIR_SEMPRE, pecasDoCartao, pecasUsamACarga } from './mecanica/leitura'
import type { LadoDoEfeito } from './mecanica/modelo'
import type { MoverDoGolpe, SaidaDaTecnica, SeloDaBatalha, SeloDoGolpe } from './combate'
import { textoDaVolta, type VoltaDoGolpe } from './mecanica/pecas'
export { textoDaVolta, type VoltaDoGolpe }
import { CAMPO_DO_DANO, normalizar } from './formula'
import type { FormaDaArea } from './area'
import { motivoDasRespostas, type PerguntaNaHora, type RespostasDoPedido } from './perguntaNaHora'
import { PREFIXO_DA_PERGUNTA_DA_SUBIDA, PREFIXO_DA_RESPOSTA } from './requisitos/modelo'
import { temEtiqueta } from './etiquetas'
import type { SeloDasRespostasAMao, ChaveDaMecanica, AtaqueBasicoAMao, EmTodoGolpeAMao, LigadasDoDono, ExtraDeTodoGolpe, DisputaAMao, ReacaoAMao, DevolveAMao, SaidaDaReacaoAMao, LimpezaAMao, MantidaAMao, ItemQueATecnicaGasta } from './aMao/tipos'
import { SELO_DA_PRATA } from './aMao/tabela'
import { mecanicaDoCartao, idDaChave } from './aMao/consulta'
import { corpoACorpoDe } from './aMao/raca'
import { mudancaDasRespostas, perguntasDoCartao } from './aMao/respostas'
import { NADA_LIGADO, imbuirLigado, elementoEscolhido } from './aMao/pecasNovasNoGolpe'
export { NADA_LIGADO, ligadasDoDono, imbuirLigado, bateDoCartao, bateDasRespostas, selosDasRespostas, somaNosFisicos, saidasTiradasPeloAtacante, marcaDoCartao, marcaVaiNoGolpe, custoDaMarca, custoDaPergunta, perguntasComOPreco, respostasDeMaisDano, BALAS_DO_TIRO, balasParaAResposta, motivoDoPrecoDaResposta, formaQueMarca } from './aMao/pecasNovasNoGolpe'
export { perguntasDoCartao, motivoDasRespostasDoCartao, respostasPadrao, mudancaDasRespostas, semSeloPelaResposta, rotulosDasRespostas } from './aMao/respostas'
export { resistesDoDono, racaDoDono, bonusDasPassivas, reducaoDaRaca, saidasTiradasDoDono, corpoACorpoDe, somaCorpoACorpo } from './aMao/raca'
export { SEPARADOR_DA_COPIA, origemDaCopia, temLinhaNaTabela, perdeuARegraAoSerTrazida, mecanicaDoCartao, COPIAS_REGISTRADAS_MAX, registrarCopiaDaFicha, esquecerCopiaDaFicha, origemDaFicha, chavesDoDono, idDaChave, cartoesLigados } from './aMao/consulta'
export { NOME_DA_BENCAO_DA_RAPOSA, NOME_DO_PRESO_NO_CAMPO, NOME_DO_PUXADO_PELA_ATRACAO, NOME_DA_REDOMA, CHAVE_DA_RACA, CHAVE_DA_FICHA } from './aMao/tabela'
export type { EfeitoDaDisputa, SaidaDaReacaoAMao, RolagemDaReacaoAMao, ReacaoAMao, RacaAMao, CorpoACorpoAMao, RespostaVetadaAMao, LimpezaAMao, CuraEmQuemUsaAMao, DrenoNoFimDaVezAMao, MantidaAMao, DisputaAMao, AreaAMao, ReviverAMao, MudancaDaResposta, ResisteAMao, SegundoGolpeAMao, RebateAMao, SeloDasRespostasAMao, AtaqueBasicoAMao, EmTodoGolpeAMao, ElementoAMao, ImbuirAMao, EfeitoDoGatilhoAMao, GatilhoAMao, AtributosDaPassivaAMao, MarcaAMao, FormaAMao, DiminuiAMao, UltraAMao, InvocacaoAMao, DevolveAMao, MecanicaAMao, ChaveDaMecanica, MudancaNoGolpe, ExtraDeTodoGolpe, ItemQueATecnicaGasta, LigadasDoDono, SelosDasRespostas, QueQuemUsaTem } from './aMao/tipos'

/**
 * AS MECÂNICAS DAS FICHAS DE HOJE, PROGRAMADAS À MÃO (conserto das fichas F2;
 * decisão do mestre de 08/11; seção 6 de
 * docs/planos/construtor-de-mecanicas-2026-11-08.md). Uma tabela por
 * `cartaoId` que só passa parâmetros às funções gerais (`disputa.ts`,
 * `area.ts`, `perguntaNaHora.ts`, a tabela de selos de `condicoes.ts`): nada de
 * `if (nome === ...)` espalhado, campo novo no pedido, regex nova ou extra com
 * nome mágico. Quando o construtor chegar, cada linha vira a peça do cartão.
 *
 * Os números saem de docs/auditoria-fichas/respostas-do-grilling.md (lei) e
 * os ids das fichas reais da pasta da mesa. O que ainda falta decidir fica
 * fora da linha (ver as pendências da fatia A no relatório).
 *
 * Puro: sem store, sem rede.
 */

/** L4 (EMQ): o lado vale para este alvo? Quem usa conta como aliado; ausente ou 'todos' = vale em todos. */
export function ladoVale(lado: LadoDoEfeito | 'todos' | undefined, aliado: boolean): boolean {
  return lado === undefined || lado === 'todos' || (lado === 'aliados') === aliado
}

/** F2 (fatia B): a fórmula do dano da tabela, com o que as respostas mudam; `null` = vale o campo Dano da ficha. */
export function formulaDaMecanica(cartao: ChaveDaMecanica, respostas?: RespostasDoPedido): string | null {
  return mudancaDasRespostas(cartao, respostas).dano ?? mecanicaDoCartao(cartao)?.dano ?? null
}

/**
 * F2 (fatia B): o selo que a tabela põe no acerto (vence o da mira, que é
 * leitura de texto): o da resposta, o fixo da técnica, ou o da disputa (que
 * só pega se quem usa vencer). `null` = vale o da mira.
 */
/**
 * MUNIÇÃO COMO FONTE ÚNICA (decisão do dono de 25/11/2026): o selo que a bala deixa em quem o tiro
 * acerta pelo que ela É, e não pelo cartão do Vincent: a bala que fala de prata (no nome ou no efeito,
 * do item do Acervo ou do tipo de bala da ficha) deixa a Cura reduzida (25/11/2026, no lugar do lembrete
 * "Ferido por prata"): a cura que o alvo recebe já vem pela metade (`condicoes.ts`). `null` = a bala não deixa selo.
 */
export function seloDaBala(bala: { id: string; nome: string; efeito: string }): SeloDoGolpe | null {
  return seloDaMecanica(bala.id) ?? (/prata/.test(normalizar(`${bala.nome} ${bala.efeito}`)) ? SELO_DA_PRATA : null)
}

export function seloDaMecanica(cartao: ChaveDaMecanica, respostas?: RespostasDoPedido, valorNaFicha?: (formula: string) => number | null): SeloDoGolpe | null {
  const mecanica = mecanicaDoCartao(cartao)
  if (mecanica === null) return null
  const montado = mecanica.seloDasRespostas === undefined ? null : seloMontado(mecanica.seloDasRespostas, respostas, valorNaFicha)
  return mudancaDasRespostas(cartao, respostas).selo ?? mecanica.selo ?? montado ?? mecanica.disputa?.seQuemUsaVence?.selo ?? null
}

/**
 * F2 (fatia C): o selo das respostas. Sem a resposta de turnos: até o mestre
 * tirar. Sem `valorNaFicha` (a prévia que não tem a ficha) ou sem a resposta
 * do atributo, o selo sai sem o mod.
 */
function seloMontado(molde: SeloDasRespostasAMao, respostas: RespostasDoPedido | undefined, valorNaFicha: ((formula: string) => number | null) | undefined): SeloDoGolpe {
  const turnos = respostas?.[molde.turnosDe]
  const selo: SeloDoGolpe = { nome: molde.nome, turnos: typeof turnos === 'number' ? turnos : null, natureza: molde.natureza }
  const atributo = molde.mod === undefined ? undefined : respostas?.[molde.mod.atributoDe]
  const valor = molde.mod === undefined || valorNaFicha === undefined ? null : valorNaFicha(molde.mod.formula)
  if (typeof atributo === 'string' && valor !== null) selo.mods = [{ alvo: atributo, delta: Math.floor(valor) }]
  return selo
}

/**
 * F2 (fatia C): o selo do golpe pega neste alvo? Com `seloSoNosAliados` (A
 * Luz do Sol), só nos aliados de quem usa (`aliados`: ids de personagem); o
 * resto das técnicas, em todo alvo acertado.
 */
export function seloPegaNoAlvo(cartao: ChaveDaMecanica, alvoPersonagemId: string | null, aliados: ReadonlySet<string>, quemUsaId: string | null = null): boolean {
  const mecanica = mecanicaDoCartao(cartao)
  // L4 (EMQ, nº 9b): o "Pega em" do selo; quem usa conta como aliado, como na cura (`ladoVale`).
  if (mecanica?.seloSoEm !== undefined) return ladoVale(mecanica.seloSoEm, alvoPersonagemId !== null && (alvoPersonagemId === quemUsaId || aliados.has(alvoPersonagemId)))
  if (mecanica?.seloSoNosAliados !== true) return true
  return alvoPersonagemId !== null && aliados.has(alvoPersonagemId)
}

/**
 * F2 (fatia C): por que os alvos passam do teto de quem toma dano (A Luz do
 * Sol: "em um inimigo"), ou `null`. `alvosPersonagemIds`: o personagem de
 * cada alvo marcado; com `seloSoNosAliados`, os aliados de quem usa não
 * contam (eles só levam o selo). `nomeDaTecnica` vai no motivo. `daDano`
 * falso (construtor C8: a arma montada sem peça de dano, o Boomerang) troca o
 * "dá dano em" por "acerta", que é o que ela faz. A técnica que só cura ou
 * limpa diz em quantos alvos ela vale.
 */
export function motivoDoTetoDeDano(cartao: ChaveDaMecanica, nomeDaTecnica: string, alvosPersonagemIds: readonly (string | null | undefined)[], aliados: ReadonlySet<string>, daDano = true): string | null {
  const mecanica = mecanicaDoCartao(cartao)
  const teto = mecanica?.tetoDeAlvosComDano
  if (mecanica === null || teto === undefined) return null
  const comDano = mecanica.seloSoNosAliados === true ? alvosPersonagemIds.filter((id) => typeof id !== 'string' || !aliados.has(id)) : alvosPersonagemIds
  if (comDano.length <= teto) return null
  // Segunda auditoria (09/11, achado 5): a técnica que só cura ou limpa (a Bolha) não "dá dano em inimigos".
  if (mecanica.limpa !== undefined && mecanica.dano === undefined) return teto === 1 ? `${nomeDaTecnica} vale em um alvo só` : `${nomeDaTecnica} vale em no máximo ${teto} alvos`
  const verbo = daDano ? 'dá dano em' : 'acerta'
  return teto === 1 ? `${nomeDaTecnica} ${verbo} um inimigo só` : `${nomeDaTecnica} ${verbo} no máximo ${teto} inimigos`
}

/**
 * F2 (fatia C): o Atacar melhorado do dono agora (Aira com um aliado
 * abençoado), ou `null`. `cartoesIds` = os cartões da ficha dele; vale o selo
 * `enquanto` (sem acento nem caixa) que um desses cartões pôs em OUTRO token.
 */
export function ataqueComOSelo(cartoesIds: readonly ChaveDaMecanica[], selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'nome' | 'cartaoId'>[] | undefined, tokenIdDoDono: string): AtaqueBasicoAMao | null {
  const dele = new Set(cartoesIds.map(idDaChave))
  for (const cartaoId of cartoesIds) {
    const ataque = mecanicaDoCartao(cartaoId)?.ataqueBasico
    if (ataque === undefined) continue
    const nome = normalizar(ataque.enquanto)
    const ativo = (selos ?? []).some((selo) => selo.tokenId !== tokenIdDoDono && selo.cartaoId !== undefined && dele.has(selo.cartaoId) && normalizar(selo.nome).trim() === nome)
    if (ativo) return ataque
  }
  return null
}

/**
 * F2 (fatia C): o que vale em todo golpe do dono, pelos cartões da ficha dele
 * (o Electro da Aira). F2 (fatia E): com `cartaoId` (`null` = Atacar), o que é
 * só de golpe corpo a corpo (vantagem de Ogro) fica de fora da técnica que não é.
 */
function emTodoGolpeDo(cartoesDoDono: readonly ChaveDaMecanica[], cartaoId?: ChaveDaMecanica | null): EmTodoGolpeAMao[] {
  return cartoesDoDono.flatMap((chave) => {
    const emTodo = mecanicaDoCartao(chave)?.emTodoGolpe
    if (emTodo === undefined) return []
    return emTodo.soCorpoACorpo === true && cartaoId !== undefined && cartaoId !== null && corpoACorpoDe(cartaoId) === null ? [] : [emTodo]
  })
}

/**
 * F2 (fatia C): as perguntas do golpe: as da técnica (`cartaoId`; `null` = Atacar) e as de todo golpe do dono, sem chave repetida.
 * Rework das habilidades (D7): com `ligadas`, também o "Imbuir?" da técnica "Ligar e manter" ligada (sem `ligadas`, como antes).
 */
export function perguntasDoGolpe(cartaoId: ChaveDaMecanica | null, cartoesDoDono: readonly ChaveDaMecanica[], ligadas: LigadasDoDono = NADA_LIGADO): PerguntaNaHora[] {
  const daTecnica = cartaoId === null ? [] : perguntasDoCartao(cartaoId)
  const chaves = new Set(daTecnica.map((pergunta) => pergunta.chave))
  const imbuir = imbuirLigado(cartoesDoDono, ligadas)
  const doDono = [...emTodoGolpeDo(cartoesDoDono, cartaoId).map((emTodo) => emTodo.pergunta), ...(imbuir === null ? [] : [imbuir.pergunta])]
  return [...daTecnica, ...doDono.filter((pergunta) => !chaves.has(pergunta.chave))]
}

/**
 * F2 (fatia C): por que as respostas não valem para o golpe (técnica ou
 * Atacar, com as do dono), ou `null`. As da técnica são todas obrigatórias;
 * as de todo golpe do dono, só quando vêm (sem resposta = "Não": o pedido
 * de antes, ou de quem não tocou, segue valendo).
 */
export function motivoDasRespostasDoGolpe(cartaoId: ChaveDaMecanica | null, cartoesDoDono: readonly ChaveDaMecanica[], todas: RespostasDoPedido | undefined, ligadas: LigadasDoDono = NADA_LIGADO): string | null {
  // REQUISITOS C: as respostas dos requisitos (`req.*`, a caixa e o "Um destes") são do portão dos requisitos, não da mecânica.
  // L4 (ACU): as das perguntas das subidas do acumulador (`acu.`) também não (`motivoDasRespostasDasSubidas` confere).
  const daMecanica = todas === undefined ? [] : Object.entries(todas).filter(([chave]) => !chave.startsWith(PREFIXO_DA_RESPOSTA) && !chave.startsWith(PREFIXO_DA_PERGUNTA_DA_SUBIDA))
  const respostas: RespostasDoPedido | undefined = todas === undefined || daMecanica.length === 0 ? undefined : Object.fromEntries(daMecanica)
  const daTecnica = new Set((cartaoId === null ? [] : perguntasDoCartao(cartaoId)).map((pergunta) => pergunta.chave))
  // D7: o "Imbuir?" é do dono, como o Electro: só conferido quando vem (sem resposta = "Não"); sem a técnica ligada, a resposta é recusada.
  const conferidas = perguntasDoGolpe(cartaoId, cartoesDoDono, ligadas).filter((pergunta) => daTecnica.has(pergunta.chave) || respostas?.[pergunta.chave] !== undefined)
  return motivoDasRespostas(conferidas, respostas)
}

/**
 * F2 (fatia C): o que vale em todo golpe do dono (`emTodoGolpe`). Rework das habilidades (D7): com
 * `ligadas`, também o elemento do Imbuir escolhido (o "Não" não soma nem cobra nada).
 */
export function extraDeTodoGolpe(cartoesDoDono: readonly ChaveDaMecanica[], respostas: RespostasDoPedido | undefined, ligadas: LigadasDoDono = NADA_LIGADO): ExtraDeTodoGolpe {
  const rotulos: string[] = []
  const extra: ExtraDeTodoGolpe = { dano: 0, custoEmSp: 0, rotulos, desvantagemNoAlvo: false, surpresaEmQuemNaoViu: null, selos: [] }
  if (respostas === undefined) return extra
  const elemento = elementoEscolhido(imbuirLigado(cartoesDoDono, ligadas), respostas)
  if (elemento !== null) {
    extra.dano += elemento.dano
    extra.custoEmSp += elemento.custoEmSp
    extra.rotulos.push(elemento.rotulo)
    if (elemento.desvantagemNoAlvo === true) extra.desvantagemNoAlvo = true
    if (elemento.selo !== undefined) extra.selos.push(elemento.selo)
  }
  for (const emTodo of emTodoGolpeDo(cartoesDoDono)) {
    if (respostas[emTodo.pergunta.chave] !== emTodo.valor) continue
    extra.dano += emTodo.dano
    extra.custoEmSp += emTodo.custoEmSp
    if (emTodo.desvantagemNoAlvo === true) extra.desvantagemNoAlvo = true
    // F2b (Aparência Inofensiva): o rótulo só vai ao registro se algum alvo levou a Surpresa (quem lança decide, `golpe.ts`).
    if (emTodo.surpresaEmQuemNaoViu === true) extra.surpresaEmQuemNaoViu = emTodo.rotulo
    else extra.rotulos.push(emTodo.rotulo)
  }
  return extra
}

/**
 * Migração das habilidades (P6): o Imbuir sem ligar das peças do dono (a pergunta de todo golpe que a peça Imbuir com "vale
 * sem ligar" põe, `CHAVE_DO_IMBUIR_SEMPRE`), para o robô responder; o de todo golpe da tabela à mão fica de fora, como antes.
 */
export function imbuirSempreDoDono(cartoesDoDono: readonly ChaveDaMecanica[]): EmTodoGolpeAMao[] {
  return emTodoGolpeDo(cartoesDoDono).filter((emTodo) => emTodo.pergunta.chave === CHAVE_DO_IMBUIR_SEMPRE)
}

/**
 * F2b (Aparência Inofensiva): o dono tem cartão que faz Surpresa em quem não o
 * viu lutar? Com ele, todo alvo dos golpes dele passa a tê-lo visto
 * (`CombateDoPersonagem.viramLutar`), com a resposta "Sim" ou não.
 */
export function contaQuemOViuLutar(cartoesDoDono: readonly ChaveDaMecanica[]): boolean {
  return emTodoGolpeDo(cartoesDoDono).some((emTodo) => emTodo.surpresaEmQuemNaoViu === true)
}

/** F2 (fatia B): a disputa que o app rola depois do acerto (Corta Cenoura); `null` = nenhuma. */
export function disputaNoAcerto(cartao: ChaveDaMecanica): DisputaAMao | null {
  const disputa = mecanicaDoCartao(cartao)?.disputa
  return disputa !== undefined && disputa.quando === 'acerto' ? disputa : null
}

/** F2 (fatia B): a área em volta de quem usa onde a técnica rebate o golpe Overload em outro alvo (Aplauso); `null` = só quando o alvo é quem usa. */
export function rebatePertoDe(cartao: ChaveDaMecanica): FormaDaArea | null {
  return mecanicaDoCartao(cartao)?.rebate?.perto ?? null
}

/** F2 (fatia B): o aviso ao cair a 0 de um dos cartões (o primeiro que tem), com o id dele; `null` = nenhum. */
export function avisoAoCairDe(cartoesIds: readonly string[]): { cartaoId: string; texto: string } | null {
  for (const cartaoId of cartoesIds) {
    const texto = mecanicaDoCartao(cartaoId)?.avisoAoCair
    if (texto !== undefined) return { cartaoId, texto }
  }
  return null
}

/** F2 (fatia D, Projeção Letal): o perfurante pela resposta (a última que casa vence) ou o fixo da tabela; `null` = vale o da mira. */
export function perfuranteDaMecanica(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): boolean | null {
  const mecanica = mecanicaDoCartao(cartao)
  if (mecanica === null) return null
  let pelaResposta: boolean | null = null
  for (const regra of mecanica.respostasMudam ?? []) {
    if (respostas?.[regra.chave] !== regra.valor) continue
    if (regra.perfurante !== undefined) pelaResposta = regra.perfurante
    // Rework das habilidades (D3): a resposta com perfuração em % deixa o golpe perfurante (só aquela parte direto no HP).
    else if (regra.perfuracao !== undefined) pelaResposta = true
  }
  return pelaResposta ?? mecanica.perfurante ?? null
}

/** Rework das habilidades (D3, a Pergunta na hora): a perfuração em % da resposta (a última que casa vence); `null` = nenhuma resposta muda a perfuração. */
export function perfuracaoDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): number | null {
  if (respostas === undefined) return null
  let perfuracao: number | null = null
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (respostas[regra.chave] !== regra.valor) continue
    if (regra.perfuracao !== undefined) perfuracao = regra.perfuracao
    // "Todo o dano direto no HP" (o perfurante da resposta) vence a perfuração parcial da técnica.
    else if (regra.perfurante === true) perfuracao = PERFURACAO_TOTAL
  }
  return perfuracao
}

/** A perfuração inteira: todo o dano passa do Escudo (o golpe perfurante sem porcentagem). */
const PERFURACAO_TOTAL = 100

/**
 * F2 (fatia D, Explosão): a disputa que o app rola LOGO AO USAR, antes do
 * dano; `null` = nenhuma. Construtor C4: pelo cartão, também o teste da
 * técnica montada (pelo id, só a tabela à mão).
 */
export function disputaNoUso(cartao: ChaveDaMecanica): DisputaAMao | null {
  const disputa = mecanicaDoCartao(cartao)?.disputa
  return disputa !== undefined && disputa.quando === 'uso' ? disputa : null
}

/**
 * F2 (fatia D): a reação da tabela (Armadura Humana, Giro da Lança); `null` = a de sempre, lida do texto.
 * Rework das habilidades (D3): com a peça Devolve o golpe, as saídas já levam o que volta em quem bateu.
 */
export function reacaoAMaoDe(cartao: ChaveDaMecanica): ReacaoAMao | null {
  const mecanica = mecanicaDoCartao(cartao)
  const reacao = mecanica?.reacao ?? null
  return reacao === null || mecanica?.devolve === undefined ? reacao : reacaoComODevolve(reacao, mecanica.devolve)
}

/**
 * D3 (a peça Devolve o golpe): a defesa de sempre (`reacao.saidas`) e o que volta em quem bateu (o
 * dano que ficou ÷ `divididoPor`, mais o atributo `soma` de quem reage). Sem escolha, a defesa também
 * devolve; com escolha, a pessoa escolhe entre defender (só a defesa) e devolver (toma o golpe inteiro
 * e devolve), como "Atacar e devolver" da Armadura Humana. A reação que rola o d20 fica como era.
 */
function reacaoComODevolve(reacao: ReacaoAMao, devolve: DevolveAMao): ReacaoAMao {
  if (devolve.volta !== undefined) return reacaoComAVolta(reacao, devolve.escolha, devolve.volta)
  const defesas = reacao.saidas
  if (defesas === undefined || defesas.length === 0) return reacao
  const volta: Pick<SaidaDaReacaoAMao, 'devolveDividido' | 'devolveSoma'> = { devolveDividido: devolve.divididoPor, ...(devolve.soma === undefined ? {} : { devolveSoma: devolve.soma }) }
  if (!devolve.escolha) return { ...reacao, saidas: defesas.map((saida) => ({ ...saida, ...volta })) }
  const comSoma = devolve.soma === undefined ? '' : ` + ${devolve.soma}`
  // A saída do fio precisa ser outra que a da defesa: "contra", como na Armadura Humana; a defesa já em "contra" devolve por "cheio".
  const saida: SaidaDaTecnica = defesas.some((defesa) => defesa.saida === 'contra') ? 'cheio' : 'contra'
  const devolver: SaidaDaReacaoAMao = { saida, rotulo: `Devolver ÷ ${devolve.divididoPor}${comSoma}`, noAlvo: 'cheio', fator: 1, ...volta }
  return { ...reacao, saidas: [...defesas, devolver] }
}

/**
 * L3 (o Devolve combinável): a defesa da linha Reação E o que volta. Sem escolha, cada defesa leva a volta; com escolha,
 * quem reage escolhe "só defender" (a defesa) ou "defender e devolver" (a mesma defesa com a volta, numa saída do fio que a
 * defesa não usa). O d20 da reação leva a volta junto: o dado decide, sem a escolha.
 */
function reacaoComAVolta(reacao: ReacaoAMao, escolha: boolean, volta: VoltaDoGolpe): ReacaoAMao {
  if (reacao.rolagem !== undefined) return { ...reacao, rolagem: { ...reacao.rolagem, volta } }
  const defesas = reacao.saidas
  if (defesas === undefined || defesas.length === 0) return reacao
  if (!escolha) return { ...reacao, saidas: defesas.map((saida) => ({ ...saida, rotulo: `${saida.rotulo} e ${textoDaVolta(volta)}`, volta })) }
  const usadas = new Set(defesas.map((defesa) => defesa.saida))
  const livres = SAIDAS_DA_VOLTA.filter((saida) => !usadas.has(saida))
  const comVolta = defesas.flatMap((defesa, indice): SaidaDaReacaoAMao[] => {
    const saida = livres[indice]
    return saida === undefined ? [] : [{ ...defesa, saida, rotulo: `${defesa.rotulo} e ${textoDaVolta(volta)}`, volta }]
  })
  return { ...reacao, saidas: [...defesas, ...comVolta] }
}

/** As saídas do fio que a "defender e devolver" pode usar (a da defesa fica com ela), na ordem do Devolve de antes. */
const SAIDAS_DA_VOLTA: readonly SaidaDaTecnica[] = ['contra', 'cheio', 'metade', 'esquiva']


/** F2 (fatia D, Imbuir Fogo com a Ignição): por que a resposta não vale com as formas ligadas (`ativos` = os `cartoesAtivos` da ficha), ou `null`. */
export function motivoDaRespostaVetada(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined, ativos: readonly string[]): string | null {
  // Migração das habilidades (P1): pelo cartão, para o veto da técnica montada (a peça Pergunta) valer como o da tabela.
  const veto = mecanicaDoCartao(cartao)?.respostaVetada
  if (veto === undefined || respostas?.[veto.chave] !== veto.valor || !ativos.includes(veto.formaId)) return null
  return veto.motivo
}

/** F2 (fatia D): as perguntas como a mira mostra com as formas ligadas: a opção vetada some (a Ignição ligada deixa só "Não" no fogo). */
export function perguntasComAsFormas(perguntas: readonly PerguntaNaHora[], cartao: ChaveDaMecanica, ativos: readonly string[]): PerguntaNaHora[] {
  const veto = mecanicaDoCartao(cartao)?.respostaVetada
  if (veto === undefined || !ativos.includes(veto.formaId)) return [...perguntas]
  return perguntas.map((pergunta) => (pergunta.chave === veto.chave && pergunta.tipo === 'opcoes' ? { ...pergunta, opcoes: pergunta.opcoes.filter((opcao) => opcao.valor !== veto.valor) } : pergunta))
}

/** F2 (fatia D, Ignição): os Usos desta forma contam os ataques adicionais da batalha, não as vezes que ela liga. */
export function usosContamOAdicional(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.usosContamOAdicional === true
}

/** F2 (fatia D, Revigorar): a limpeza da técnica; `null` = a técnica não limpa. */
export function limpezaDe(cartao: ChaveDaMecanica): LimpezaAMao | null {
  return mecanicaDoCartao(cartao)?.limpa ?? null
}

/** F2 (revisão da fatia D, Revigorar): a fórmula da cura com a carga que o golpe gastou (3 = "Espírito * 3"); sem fórmula para a carga, a `cura`. */
export function formulaDaCura(limpeza: LimpezaAMao, carga: number): string {
  const porCarga = carga === 1 || carga === 2 || carga === 3 ? limpeza.porCarga?.[carga] : undefined
  return porCarga ?? limpeza.cura
}

/** F2 (revisão da fatia D): a técnica mantida (Giro, Campo); `null` = usar marca a recarga na hora, como sempre. */
export function mantidaDe(cartao: ChaveDaMecanica): MantidaAMao | null {
  return mecanicaDoCartao(cartao)?.mantida ?? null
}

/**
 * F2 (revisão da fatia D, Campo): usar a técnica gasta a Concentração
 * guardada? A que dá carga por vez não gasta; F2 (fatia F, Florescer): a que
 * não aceita Concentração também não (nem a usa).
 */
export function gastaACarga(cartao: ChaveDaMecanica | null): boolean {
  if (cartao === null) return true
  if (mantidaDe(cartao)?.cargaPorVez === true || mecanicaDoCartao(cartao)?.semConcentracao === true) return false
  // Fase 5 (B21): a técnica montada que nada muda com a Concentração (sem dano que multiplica, cura e CD sem carga) não gasta a guardada.
  const pecas = typeof cartao === 'string' ? null : pecasDoCartao(cartao)
  return pecas === null || pecasUsamACarga(pecas)
}

/**
 * Kit magnético (E3): o Mover do golpe com a resposta da Pergunta: a resposta que puxa ou empurra troca o rumo e as
 * casas (o teste, a colisão e a condição seguem os do efeito Mover, se houver); a resposta que não move (`null`) tira o
 * Mover. Sem resposta que diga nada: o Mover da técnica. `undefined` = ninguém anda.
 */
export function moverDoGolpe(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): MoverDoGolpe | undefined {
  const mecanica = mecanicaDoCartao(cartao)
  const base = mecanica?.mover
  if (respostas === undefined) return base
  for (const regra of mecanica?.respostasMudam ?? []) {
    if (regra.mover === undefined || respostas[regra.chave] !== regra.valor) continue
    if (regra.mover === null) return undefined
    // L7 (MOV): a resposta que puxa ou empurra não é troca de lugar (o `ate` da base sai; o "a partir do centro" fica).
    const daBase: Partial<MoverDoGolpe> = base === undefined || base.quem === 'quemUsa' ? {} : base
    const { ate: _ate, pelo: _pelo, metal: _metal, ...semARumoNovo } = daBase
    return { ...semARumoNovo, quem: 'alvo', rumo: regra.mover.rumo, casas: regra.mover.casas }
  }
  return base
}

/** F2 (fatia E, Forma Híbrida): a forma liga em ordem dentro do grupo (uma Parte por vez). */
export function partesEmOrdem(cartaoId: string): boolean {
  return mecanicaDoCartao(cartaoId)?.partesEmOrdem === true
}

/**
 * F2 (fatia E, Fúria do Dragão): usar a técnica liga a Parte seguinte. Migração das habilidades (P4, R2): pelo CARTÃO, para
 * a técnica montada (o efeito "sobe a Parte da forma") valer; pelo id, só a tabela à mão, como antes.
 */
export function sobeDeParte(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.sobeDeParte === true
}

/** F2 (fatia E, Recuperação de forças): a técnica de reação vale também contra golpe Overload. */
export function reageContraOverload(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.reacao?.contraOverload === true
}

/** F2 (revisão da fatia E, Recuperação de forças): a técnica de reação vale também contra golpe Surpresa. */
export function reageContraSurpresa(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.reacao?.contraSurpresa === true
}

/** F2 (revisão da fatia E, Recuperação de forças): o motivo de a reação com a técnica ser só do mestre; `null` = o jogador também usa. */
export function soOMestreReage(cartao: ChaveDaMecanica): string | null {
  return mecanicaDoCartao(cartao)?.reacao?.soOMestre ?? null
}

/** F2 (fatia F): o dono pede a arma nas técnicas com "Dano da Arma" (a linha da ficha do Siegfried). */
export function perguntaAArma(chaves: readonly ChaveDaMecanica[]): boolean {
  return chaves.some((chave) => mecanicaDoCartao(chave)?.perguntaAArma === true)
}

/**
 * ITENS REFEITOS, E6b (decisão 13): a técnica sem regra própria: não é montada (sem peças), não tem
 * linha à mão e não tem Dano escrito. O que ela pede da mochila sai pelos requisitos, como nas outras,
 * e o efeito o mestre narra.
 */
export function tecnicaSemRegraPropria(cartao: CartaoDaFicha): boolean {
  if (pecasDoCartao(cartao) !== null || mecanicaDoCartao(cartao) !== null) return false
  const dano = normalizar(cartao.campos[CAMPO_DO_DANO] ?? '').trim()
  return dano === '' || dano === '-'
}

/** O item que a técnica gasta; `null` = não gasta item. */
export function itemQueATecnicaGasta(cartao: ChaveDaMecanica, idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM): ItemQueATecnicaGasta | null {
  const linha = mecanicaDoCartao(cartao)
  const nome = linha?.gastaItem
  if (linha === null || nome === undefined) return null
  // Fase 5: a peça pode gastar mais de 1 por uso e dizer o id do item no Acervo.
  return { nome, ids: linha.gastaItemId === undefined ? idsDoItem : new Set([...idsDoItem, linha.gastaItemId]), porUso: linha.gastaItemQuantos ?? 1 }
}

/**
 * F2 (fatia F, Medicina): quantos do item que a técnica gasta a mochila tem;
 * `null` = a técnica não gasta item. Conta a `quantidade` de cada vaga
 * (ausente = 1): 3 kits empilhados são 3. FRENTE A (25/11/2026): o uso tira o
 * item da mochila de verdade (`gastarConsumivelNaMesa`), então a sobra é a
 * mochila, sem descontar os usos da batalha (contaria o kit gasto 2 vezes).
 */
export function itensQueSobram(
  cartao: ChaveDaMecanica,
  mochila: readonly { nome: string; quantidade?: number; itemId?: string }[] | undefined,
  idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM,
): { nome: string; sobram: number; porUso?: number } | null {
  const item = itemQueATecnicaGasta(cartao, idsDoItem)
  if (item === null) return null
  const sobram = quantosDoConsumivel(mochila ?? [], item.nome, item.ids)
  return item.porUso === 1 ? { nome: item.nome, sobram } : { nome: item.nome, sobram, porUso: item.porUso }
}

const SEM_IDS_DO_ITEM: ReadonlySet<string> = new Set()

/** O que a conta do consumível lê de cada vaga. */
type VagaDoConsumivel = { nome: string; quantidade?: number; itemId?: string }

/** A vaga é do consumível `nome` (regra de `quantosDoConsumivel`)? */
function vagaEhDoConsumivel(mochila: readonly VagaDoConsumivel[], nome: string, idsDoItem: ReadonlySet<string>): (item: VagaDoConsumivel) => boolean {
  const procurado = normalizar(nome).trim()
  const peloNome = (item: { nome: string }): boolean => normalizar(item.nome).trim() === procurado
  const ids = new Set(idsDoItem)
  for (const item of mochila) if (item.itemId !== undefined && peloNome(item)) ids.add(item.itemId)
  return (item) => (item.itemId !== undefined && ids.has(item.itemId)) || (item.itemId === undefined && peloNome(item))
}

/** A primeira vaga do consumível com algo dentro, de onde o uso tira 1; `undefined` = acabou. */
export function vagaDoConsumivel<T extends VagaDoConsumivel>(mochila: readonly T[], nome: string, idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM): T | undefined {
  const eh = vagaEhDoConsumivel(mochila, nome, idsDoItem)
  return mochila.find((item) => (item.quantidade ?? 1) > 0 && eh(item))
}

/**
 * COISA x REGRA (Fase 5): quantos do consumível `nome` a mochila tem, pela
 * COISA do Acervo (`itemId`) e com o nome como reserva. A coisa é o Kit
 * Médico quando o id dela está em `idsDoItem` (quem chama sabe pelo Acervo ou
 * pela regra ligada do livro) ou quando alguma vaga dela tem o nome do
 * consumível: as outras vagas da mesma coisa contam junto, mesmo com outro
 * nome. Vaga sem `itemId` (pino "!", ficha de antes) conta só pelo nome.
 * Soma a `quantidade` de cada vaga (ausente = 1).
 */
export function quantosDoConsumivel(mochila: readonly VagaDoConsumivel[], nome: string, idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM): number {
  const eh = vagaEhDoConsumivel(mochila, nome, idsDoItem)
  return mochila.reduce((soma, item) => (eh(item) ? soma + (item.quantidade ?? 1) : soma), 0)
}

/**
 * F2 (fatia F, Florescer): por que algum alvo não tem o selo que a técnica
 * pede (pelo nome, sem acento nem caixa), ou `null`. `selosDoAlvo` = os nomes
 * dos selos de cada alvo marcado.
 */
export function motivoDoSeloPedido(cartao: ChaveDaMecanica, selosDosAlvos: readonly (readonly string[])[], etiquetasDosAlvos: readonly (readonly string[])[] = []): string | null {
  const pedido = mecanicaDoCartao(cartao)?.soContraOSelo
  if (pedido === undefined) return null
  return selosDosAlvos.length === 0 || selosDosAlvos.some((nomes, i) => !alvoTemOPedido(pedido, nomes, etiquetasDosAlvos[i] ?? [])) ? pedido.motivo : null
}

/** Kit magnético (lacuna 4): o alvo tem o selo OU a etiqueta pedidos (basta um). Uma função para o host e a mira. */
export function alvoTemOPedido(pedido: { nome?: string; etiqueta?: string }, selos: readonly string[], etiquetas: readonly string[]): boolean {
  const nome = pedido.nome === undefined ? null : normalizar(pedido.nome).trim()
  if (nome !== null && selos.some((outro) => normalizar(outro).trim() === nome)) return true
  return pedido.etiqueta !== undefined && temEtiqueta(etiquetas, pedido.etiqueta)
}

/**
 * F2 (fatia F, Melodia): o dano a mais do dono neste alvo, pelos selos de
 * passiva que ELE pôs ali na opção principal (`opcao` ausente) de um cartão
 * com `contraOSeloDaPassiva`. 0 = nenhum.
 */
export function somaContraOSelo(selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'cartaoId' | 'donoId' | 'opcao'>[] | undefined, alvoTokenId: string, donoPersonagemId: string | null, cartoesDoDono: readonly ChaveDaMecanica[] = []): number {
  if (donoPersonagemId === null) return 0
  return (selos ?? []).reduce((soma, selo) => {
    const { cartaoId } = selo
    if (selo.tokenId !== alvoTokenId || selo.donoId !== donoPersonagemId || cartaoId === undefined || selo.opcao !== undefined) return soma
    // P11 (migração das habilidades, R2): a passiva MONTADA pelo cartão da ficha do dono; sem ele, pelo id, como antes.
    const chave = cartoesDoDono.find((candidata) => idDaChave(candidata) === cartaoId) ?? cartaoId
    return soma + (mecanicaDoCartao(chave)?.contraOSeloDaPassiva?.dano ?? 0)
  }, 0)
}

/**
 * F2 (fatia F, CAÇA): por que o Evoluir não vale sem o selo da passiva pedida (posto pelo dono, na opção principal), ou
 * `null`. P12 (migração das habilidades, R2): pelo cartão, também a técnica montada (pelo id, só a tabela à mão).
 */
export function motivoDoEvoluirPelaMecanica(cartao: ChaveDaMecanica, selos: readonly Pick<SeloDaBatalha, 'cartaoId' | 'donoId' | 'opcao'>[] | undefined, donoPersonagemId: string): string | null {
  const pede = mecanicaDoCartao(cartao)?.evoluirPede
  if (pede === undefined) return null
  const ligada = (selos ?? []).some((selo) => selo.cartaoId === pede.cartaoId && selo.donoId === donoPersonagemId && selo.opcao === undefined)
  return ligada ? null : pede.motivo
}

/** F2 (fatia F, Chamas Celestes): o custo pela porcentagem do máximo (para baixo); `null` = vale o texto da ficha. */
export function custoPeloMaximo(cartao: ChaveDaMecanica, maximos: Readonly<Record<string, number>> | undefined): { recurso: 'sp' | 'hp'; valor: number } | null {
  const regra = mecanicaDoCartao(cartao)?.custoDoMaximo
  const maximo = regra === undefined ? undefined : maximos?.[regra.recurso]
  if (regra === undefined || maximo === undefined) return null
  return { recurso: regra.recurso, valor: Math.floor((maximo * regra.porcento) / 100) }
}

/** F2 (fatia F): a porcentagem de um máximo, para baixo (3% de 900 = 27). */
export function porcentoDoMaximo(maximo: number, porcento: number): number {
  return Math.max(0, Math.floor((maximo * porcento) / 100))
}

/** F2b (Imbuir Fogo do Siegfried): o que as respostas SOMAM no dano de cada alvo, por cima da fórmula; 0 = nada. */
export function somaDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): number {
  if (respostas === undefined) return 0
  return (mecanicaDoCartao(cartao)?.respostasMudam ?? []).reduce((soma, regra) => (regra.soma !== undefined && respostas[regra.chave] === regra.valor ? soma + regra.soma : soma), 0)
}

/** F2b (Ignição): o fator da Velocidade pelas formas ligadas (D4: `cartoesLigados`); 1 = nenhuma muda. */
export function fatorDaVelocidade(ativos: readonly ChaveDaMecanica[]): number {
  return ativos.reduce((fator, cartao) => fator * (mecanicaDoCartao(cartao)?.velocidade ?? 1), 1)
}

/** F2b (A Caçada Começa): quantas vezes do dono a forma dura depois da vez em que ligou; `null` = até alguém desfazer. D4: passe o cartão. */
export function vezesDaForma(cartao: ChaveDaMecanica): number | null {
  return mecanicaDoCartao(cartao)?.duraVezesDoDono ?? null
}

/** F2b (A Caçada Começa): alguma forma ligada (D4: `cartoesLigados`) faz todo golpe do dono ser Overload. */
export function golpesSaoOverload(ativos: readonly ChaveDaMecanica[]): boolean {
  return ativos.some((cartao) => mecanicaDoCartao(cartao)?.golpesSaoOverload === true)
}

/** F2 (fatia F, Doença das Trevas): a porcentagem do HP máximo que o dono perde no fim da vez em que agiu; `null` = nenhuma. */
export function perdaNoFimDaVez(chaves: readonly ChaveDaMecanica[]): { cartaoId: string; hpPorcento: number } | null {
  for (const chave of chaves) {
    const perde = mecanicaDoCartao(chave)?.perdeNoFimDaVez
    if (perde !== undefined) return { cartaoId: idDaChave(chave), hpPorcento: perde.hpPorcento }
  }
  return null
}
