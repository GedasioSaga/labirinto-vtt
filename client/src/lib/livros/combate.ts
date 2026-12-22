import type { Token } from '../../types/map'
import { maximoComposto } from '../ajusteDaFicha'
import { ACERVO_DA_BATALHA } from '../batalha/municoesDoAcervo'
import { CONTADOR_CHOQUE_USADO, CONTADOR_USOS_TRANSF_MAXIMA } from '../dbt/batalha/leitura'
import { ATRIBUTO_DO_TIPO, fichaDBTVazia, LIMITES_DBT, novoIdDBT, type ContadorDBT, type FichaDBT, type TecnicaDBT } from '../dbt/modelo'
import { ehArmaEquipada, guardada } from '../mochila/armaNaMochila'
import { MOTOR_DRAGON_BALL, motorDoSistema } from '../motores'
import {
  FORCA_PADRAO,
  RECURSO_QUE_A_FORCA_MULTIPLICA,
  forcaDe,
  forcaNoPasso,
  novoCartao,
  novoIdDePersonagem,
  novoPersonagem,
  type CartaoDaFicha,
  type Personagem,
} from '../personagem'
import type { AbaDoSistema, SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida } from '../vidaDaFicha'

/**
 * NPCS DE COMBATE do mundo do livro de regras (M1,
 * docs/planos/livros-de-regras-plano.md §2.1): quem entra na batalha, a
 * força, os modelos e as variações, a ficha mínima e a caixa "Quem entra na
 * batalha?". Puro: sem store, sem disco, sem rede.
 *
 * A força em si (`forcaDe`, `aplicarForca`) mora em lib/personagem.ts: os
 * funis do HP e do dano a leem, e eles não podem importar daqui sem ciclo.
 */

/** Os atalhos do deslizante da força, na ordem da tela. */
export const ATALHOS_DA_FORCA: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2]
/** "Ficha mínima (HP 300, golpe 80)" (decisão 2 do README). */
export const FICHA_MINIMA_HP = 300
export const FICHA_MINIMA_DANO = '80'
export const NOME_DO_GOLPE_MINIMO = 'Golpe'
/** O texto de ação que o leitor da batalha entende (`lerAcao`, lib/batalha/leituraDaFicha.ts). */
const ACAO_DO_GOLPE_MINIMO = 'Ação Simples'
/** A aba das técnicas (`ABA_DAS_TECNICAS`, lib/batalha/leituraDaFicha.ts): importá-la puxaria a batalha inteira para cá. */
const ABA_DAS_TECNICAS = 'habilidades'
const CAMPO_DO_DANO = 'dano'
const CAMPO_DA_ACAO = 'acao'

/**
 * Entra na ordem dos turnos? Jogador sempre; NPC sim, salvo "Só no cenário".
 * NPC antigo sem marca nenhuma conta como de combate (decisão D5): nada muda
 * para quem já usa a batalha.
 */
export function entraNaBatalha(personagem: Personagem): boolean {
  return personagem.tipo === 'jogador' || personagem.soCenario !== true
}

/** O aviso de quem fica de fora por não ter HP (resposta da Saga). */
export const AVISO_SEM_HP = 'ficha sem HP'

/**
 * Conserto das fichas F2 (fatia A, resposta da Saga): a ficha com HP máximo 0
 * (com os modificadores e a força do NPC) não entra na batalha, nem no
 * treino, no duelo ou na Arena; quem a escolheu vê "ficha sem HP". Sistema
 * sem recurso de vida: ninguém fica de fora por isso.
 */
export function fichaSemHp(personagem: Personagem, sistema: SistemaDeRpg | null): boolean {
  const vida = recursoDeVida(sistema)
  return vida !== null && maximoComposto(personagem, vida.id).total <= 0
}

/** É variação de um modelo (a ficha vem dele, `sincronizarVariacoes`). */
export function ehVariacao(personagem: Personagem): boolean {
  return personagem.combate?.modeloId !== undefined
}

/** As variações do modelo, na ordem da lista. */
export function variacoesDe(modeloId: string, personagens: readonly Personagem[]): Personagem[] {
  return personagens.filter((personagem) => personagem.combate?.modeloId === modeloId)
}

/**
 * O mesmo personagem com força 1: a conta "riscada" do detalhe do NPC passa
 * pelos MESMOS funis (`maximoComposto`, `danoDoAtaque`) com esta cópia, em vez
 * de dividir o número de volta (o arredondamento não desfaz).
 */
export function semForca(personagem: Personagem): Personagem {
  if (personagem.combate === undefined || personagem.combate.forca === FORCA_PADRAO) return personagem
  return { ...personagem, combate: { ...personagem.combate, forca: FORCA_PADRAO } }
}

/**
 * Grava a força nova (no passo do deslizante) e reescala o HP ATUAL na mesma
 * proporção do máximo: o NPC cheio continua cheio e o a 50% continua a 50%.
 * O máximo não é gravado multiplicado — a força só entra na leitura
 * (`maximoComposto`). Jogador não tem força: sai como entrou. Mesma força = a
 * mesma referência.
 */
export function trocarForca(personagem: Personagem, nova: number): Personagem {
  if (personagem.tipo !== 'npc') return personagem
  const antiga = forcaDe(personagem)
  const forca = forcaNoPasso(nova)
  if (forca === antiga && personagem.combate !== undefined) return personagem
  const copia: Personagem = { ...personagem, combate: { ...personagem.combate, forca } }
  const atual = personagem.recursos[RECURSO_QUE_A_FORCA_MULTIPLICA]
  if (atual !== undefined && forca !== antiga) {
    // Ficha de um número só (sem máximo gravado): o máximo base É o atual. Grava antes, senão reescalar o atual arrastaria a base junto.
    if (personagem.maximos[RECURSO_QUE_A_FORCA_MULTIPLICA] === undefined) copia.maximos = { ...personagem.maximos, [RECURSO_QUE_A_FORCA_MULTIPLICA]: atual }
    copia.recursos = { ...personagem.recursos, [RECURSO_QUE_A_FORCA_MULTIPLICA]: atualNaForcaNova(atual, personagem, copia) }
  }
  return copia
}

/**
 * O atual na proporção dos dois máximos lidos (`maximoComposto`, com força,
 * modificador e forma). Cheio vira o máximo novo exato: a conta pela razão das
 * forças arredondava o atual e o máximo cada um por si, e o cheio saía 1 abaixo
 * do máximo depois de "Deixar Justo" e Desfazer (1.151 → 500/501 → 1.150/1.151).
 */
function atualNaForcaNova(atual: number, antes: Personagem, depois: Personagem): number {
  const maximoAntes = maximoComposto(antes, RECURSO_QUE_A_FORCA_MULTIPLICA).total
  const maximoDepois = maximoComposto(depois, RECURSO_QUE_A_FORCA_MULTIPLICA).total
  if (atual === maximoAntes) return maximoDepois
  // Máximo 0 com atual fora dele (ficha torta): não há proporção, o número fica.
  return maximoAntes > 0 ? Math.round((atual * maximoDepois) / maximoAntes) : atual
}

/** "Soltar do modelo": a variação vira NPC único, com a ficha que tem agora. */
export function soltarDoModelo(personagem: Personagem): Personagem {
  if (personagem.combate?.modeloId === undefined) return personagem
  const { modeloId: _modeloId, ...marca } = personagem.combate // só a ligação ao modelo sai; força e selo ficam
  return { ...personagem, combate: marca }
}

/** O modelo da família do NPC: o da variação, ou ele mesmo (modelo ou NPC único). */
export function idDaFamilia(personagem: Personagem): string {
  return personagem.combate?.modeloId ?? personagem.id
}

/** NPC que entra no bestiário de combate e pode mudar de família: não é jogador, nem "Só no cenário", nem invocado temporário. */
function npcDoBestiario(personagem: Personagem): boolean {
  return personagem.tipo === 'npc' && entraNaBatalha(personagem) && !ehInvocadoTemporario(personagem)
}

/**
 * O NPC pode VIRAR VARIAÇÃO da família de `alvo` (pedido de 23/11/2026, "puxar
 * o cavaleiro de escudo para dentro do cavaleiro com clava")? Os dois são do
 * bestiário de combate; o arrastado não é modelo de ninguém (as variações dele
 * ficariam sem lugar na lista: soltam-se antes); e ainda não está nessa
 * família. Alvo que é variação conta como o modelo dela.
 */
export function podeVirarVariacaoDe(personagem: Personagem, alvo: Personagem, personagens: readonly Personagem[]): boolean {
  if (!npcDoBestiario(personagem) || !npcDoBestiario(alvo)) return false
  const familia = idDaFamilia(alvo)
  if (familia === personagem.id || personagem.combate?.modeloId === familia) return false
  return variacoesDe(personagem.id, personagens).length === 0
}

/**
 * "Virar variação" de NPC que já existe: só a ligação ao modelo muda
 * (`combate.modeloId`); id, nome, retrato próprio, nota, histórico e força
 * ficam, então o token do mapa (`characterId`) continua achando a ficha. A
 * ficha (técnicas, armas, atributos) passa a seguir o modelo, como toda
 * variação (`sincronizarVariacoes`, aqui mesmo: o HP cheio continua cheio no
 * máximo novo). Recusado (`podeVirarVariacaoDe`) ou ficha que sumiu: a MESMA
 * lista.
 */
export function virarVariacaoDe(personagens: Personagem[], personagemId: string, alvoId: string): Personagem[] {
  const personagem = personagens.find((candidato) => candidato.id === personagemId)
  const alvo = personagens.find((candidato) => candidato.id === alvoId)
  if (personagem === undefined || alvo === undefined || !podeVirarVariacaoDe(personagem, alvo, personagens)) return personagens
  const ligada: Personagem = { ...personagem, combate: { forca: FORCA_PADRAO, ...personagem.combate, modeloId: idDaFamilia(alvo) } }
  const sincronizados = sincronizarVariacoes(personagens.map((candidato) => (candidato.id === personagemId ? ligada : candidato)))
  if (!hpCheio(personagem)) return sincronizados
  return sincronizados.map((candidato) => (candidato.id === personagemId ? comHpCheio(candidato) : candidato))
}

/**
 * Virar variação de `alvoId` troca a ficha do NPC? Sim quando o sincronismo
 * mudaria alguma parte que vem do modelo (`PARTES_DO_MODELO`: técnicas,
 * armas, atributos e o resto da ficha): a dele some, e a tela pergunta antes
 * (pedido de 23/11/2026). Ficha igual à do modelo, recusa
 * (`podeVirarVariacaoDe`) ou NPC que sumiu: não.
 */
export function virarVariacaoTrocaAFicha(personagens: readonly Personagem[], personagemId: string, alvoId: string): boolean {
  const antes = personagens.find((candidato) => candidato.id === personagemId)
  if (antes === undefined) return false
  const depois = virarVariacaoDe([...personagens], personagemId, alvoId).find((candidato) => candidato.id === personagemId)
  return depois !== undefined && mexeuNoQueVemDoModelo(antes, depois)
}

/** O HP atual é o máximo lido (com força e modificadores)? Sem HP na ficha: não. */
function hpCheio(personagem: Personagem): boolean {
  const atual = personagem.recursos[RECURSO_QUE_A_FORCA_MULTIPLICA]
  return atual !== undefined && atual === maximoComposto(personagem, RECURSO_QUE_A_FORCA_MULTIPLICA).total
}

function comHpCheio(personagem: Personagem): Personagem {
  const maximo = maximoComposto(personagem, RECURSO_QUE_A_FORCA_MULTIPLICA).total
  if (personagem.recursos[RECURSO_QUE_A_FORCA_MULTIPLICA] === maximo) return personagem
  return { ...personagem, recursos: { ...personagem.recursos, [RECURSO_QUE_A_FORCA_MULTIPLICA]: maximo } }
}

/** O selo "criado na batalha" (decisão D3): a ficha fica no bestiário depois da luta. */
export function criadaNaBatalha(personagem: Personagem): Personagem {
  if (personagem.combate?.criadoNaBatalha === true) return personagem
  return { ...personagem, combate: { forca: FORCA_PADRAO, ...personagem.combate, criadoNaBatalha: true } }
}

/** O mesmo valor de dado (JSON do disco): a cópia lida de novo não conta como mudança. */
function mesmoValor(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

/**
 * O que a variação recebe do modelo; o resto (id, nome, recursos atuais,
 * cartões ligados, histórico, combate, nota) é dela. `dbt` só existe no
 * Dragon Ball (o One Piece nunca tem) e vem sem o estado da mesa
 * (`dbtDaVariacao`).
 */
const PARTES_DO_MODELO = ['atributos', 'modificadoresDosAtributos', 'maximos', 'modificadoresDosRecursos', 'abas', 'escolhas', 'etiquetas', 'descricao', 'dbt'] as const

/** Os contadores que a batalha Dragon Ball grava (desgaste até o Descanso Longo): o número é sempre da variação. */
const CONTADORES_DO_DESGASTE: readonly string[] = [CONTADOR_USOS_TRANSF_MAXIMA, CONTADOR_CHOQUE_USADO]

function ehDesgaste(contador: ContadorDBT): boolean {
  return CONTADORES_DO_DESGASTE.includes(contador.id)
}

/** O estado da mesa de uma ficha Dragon Ball: a forma ligada, o Ki bloqueado e os contadores. */
type MesaDBT = Pick<FichaDBT, 'transformacaoAtiva' | 'kiBloqueado' | 'contadores'>

/** Variação que ainda não tem ficha Dragon Ball (ou acabou de nascer): nada do estado da mesa do modelo. */
const MESA_VAZIA: MesaDBT = { transformacaoAtiva: null, kiBloqueado: 0, contadores: [] }

/**
 * Os contadores da variação: os do modelo (nome e máximo são definição da
 * ficha) com o número de agora da variação, pelo id; contador novo no modelo
 * chega com o número do modelo, menos o desgaste, que nasce em 0. O desgaste
 * que só a variação tem fica, até o teto de contadores.
 */
function contadoresDaVariacao(daVariacao: readonly ContadorDBT[], doModelo: readonly ContadorDBT[]): ContadorDBT[] {
  const porId = new Map(daVariacao.map((contador) => [contador.id, contador]))
  const doModeloComONumero = doModelo.map((contador) => {
    const atual = porId.get(contador.id)?.atual ?? (ehDesgaste(contador) ? 0 : contador.atual)
    return { ...contador, atual: contador.maximo === null ? atual : Math.min(atual, contador.maximo) }
  })
  const idsDoModelo = new Set(doModelo.map((contador) => contador.id))
  const desgasteSoDaVariacao = daVariacao.filter((contador) => ehDesgaste(contador) && !idsDoModelo.has(contador.id))
  return [...doModeloComONumero, ...desgasteSoDaVariacao].slice(0, LIMITES_DBT.contadores)
}

/**
 * A ficha Dragon Ball da variação: técnicas, ND, EP, raça, contadores e o
 * resto do modelo, com o estado da mesa da própria variação (a forma ligada,
 * se o modelo ainda a tem, o Ki bloqueado e o número de cada contador).
 */
function dbtDaVariacao(mesa: MesaDBT, modelo: FichaDBT): FichaDBT {
  const formaLigada = modelo.transformacoes.some((forma) => forma.id === mesa.transformacaoAtiva) ? mesa.transformacaoAtiva : null
  return { ...modelo, transformacaoAtiva: formaLigada, kiBloqueado: mesa.kiBloqueado, contadores: contadoresDaVariacao(mesa.contadores, modelo.contadores) }
}

/** A ficha Dragon Ball sem o estado da mesa (o número dos contadores e o desgaste fora): o que a variação recebe do modelo. */
function dbtSemAMesa(ficha: FichaDBT | undefined): FichaDBT | undefined {
  if (ficha === undefined) return undefined
  const contadores = ficha.contadores.filter((contador) => !ehDesgaste(contador)).map((contador) => ({ ...contador, atual: 0 }))
  return { ...ficha, ...MESA_VAZIA, contadores }
}

/**
 * Mexeu, na ficha de uma variação, no que vem do modelo (some no próximo
 * sincronismo)? Só para AVISAR o mestre na hora (`GavetaDaFicha`).
 */
export function mexeuNoQueVemDoModelo(antes: Personagem, salvo: Personagem): boolean {
  return PARTES_DO_MODELO.some((parte) =>
    parte === 'dbt' ? !mesmoValor(dbtSemAMesa(antes.dbt), dbtSemAMesa(salvo.dbt)) : !mesmoValor(antes[parte], salvo[parte]),
  )
}

/** O modelo na raiz: variação de variação copia do primeiro modelo. Ciclo ou modelo ausente = `undefined`. */
function modeloRaiz(modeloId: string, porId: ReadonlyMap<string, Personagem>): Personagem | undefined {
  const vistos = new Set<string>()
  let atual = porId.get(modeloId)
  while (atual !== undefined && atual.combate?.modeloId !== undefined) {
    if (vistos.has(atual.id)) return undefined
    vistos.add(atual.id)
    atual = porId.get(atual.combate.modeloId)
  }
  return atual
}

/** A variação com a ficha do modelo; a mesma referência quando já está igual. */
function variacaoSincronizada(variacao: Personagem, modelo: Personagem): Personagem {
  let copia: Personagem | null = null
  for (const parte of PARTES_DO_MODELO) {
    if (parte === 'dbt') {
      // Sem ficha no modelo, fica a da variação.
      if (modelo.dbt === undefined) continue
      const dbt = dbtDaVariacao(variacao.dbt ?? MESA_VAZIA, modelo.dbt)
      if (mesmoValor(variacao.dbt, dbt)) continue
      copia ??= { ...variacao }
      copia.dbt = dbt
      continue
    }
    if (mesmoValor(variacao[parte], modelo[parte])) continue
    copia ??= { ...variacao }
    // Cada parte com o tipo dela: a atribuição por chave genérica não estreita a união.
    if (parte === 'descricao') copia.descricao = modelo.descricao
    else if (parte === 'etiquetas') copia.etiquetas = modelo.etiquetas
    else if (parte === 'abas') copia.abas = modelo.abas
    else if (parte === 'escolhas') copia.escolhas = modelo.escolhas
    else copia[parte] = modelo[parte]
  }
  if (variacao.retrato === null && modelo.retrato !== null) {
    copia ??= { ...variacao }
    copia.retrato = modelo.retrato
  }
  return copia ?? variacao
}

/**
 * VARIAÇÃO MATERIALIZADA: cada variação recebe do modelo atributos,
 * modificadores, máximos, abas, escolhas, etiquetas, descrição e a ficha
 * Dragon Ball (sem o estado da mesa, `dbtDaVariacao`); fica com o
 * id, o nome, o retrato próprio (sem ele, o do modelo), os recursos atuais,
 * os cartões ligados, o histórico, o combate e a nota. Modelo apagado (ou
 * ciclo de modelos, de arquivo mexido à mão): a variação perde `modeloId` e
 * vira NPC único. Idempotente; devolve a MESMA lista quando nada muda (o
 * host compara por referência para não reenviar).
 *
 * Por que materializar: dezenas de leitores (ficha, batalha, rede, IA) leem
 * `Personagem` cru; materializar mexe num funil de gravação só
 * (`mundoDoLivroStore.mudar` e `donoDosPersonagens().gravar`).
 */
export function sincronizarVariacoes(personagens: Personagem[]): Personagem[] {
  const porId = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  let mudou = false
  const novos = personagens.map((personagem) => {
    const modeloId = personagem.combate?.modeloId
    if (modeloId === undefined) return personagem
    const modelo = modeloRaiz(modeloId, porId)
    const sincronizado = modelo === undefined || modelo.id === personagem.id ? soltarDoModelo(personagem) : variacaoSincronizada(personagem, modelo)
    if (sincronizado !== personagem) mudou = true
    return sincronizado
  })
  return mudou ? novos : personagens
}

/**
 * O recurso de vida da ficha mínima: o de tom "vida" com atual e máximo (o
 * HP do One Piece, o PV do Dragon Ball, o de um sistema do mestre); sem ele,
 * o `hp` de sempre, se o sistema o tem. `null` = o sistema não tem vida.
 */
function vidaDaFichaMinima(sistema: SistemaDeRpg): string | null {
  const vida = recursoDeVida(sistema)
  if (vida !== null) return vida.id
  return sistema.recursos.some((recurso) => recurso.id === RECURSO_QUE_A_FORCA_MULTIPLICA) ? RECURSO_QUE_A_FORCA_MULTIPLICA : null
}

/** O campo do cartão pelo id ou pelo rótulo ("Dano" de um sistema do mestre com outro id), sem caixa nem acento. */
function campoDaAba(aba: AbaDoSistema, id: string): string | null {
  const porId = aba.campos.find((campo) => campo.id === id)
  if (porId !== undefined) return porId.id
  return aba.campos.find((campo) => semAcentoNemCaixa(campo.rotulo) === id)?.id ?? null
}

function semAcentoNemCaixa(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()
}

/**
 * A aba das técnicas da ficha mínima: a `habilidades` (a que a batalha lê);
 * sem ela, a primeira aba com campo de dano (sistema do mestre). `null` = o
 * sistema não tem onde guardar um golpe.
 */
function abaDasTecnicasMinima(sistema: SistemaDeRpg): { aba: AbaDoSistema; dano: string } | null {
  const propria = sistema.abas.find((aba) => aba.id === ABA_DAS_TECNICAS)
  const danoDaPropria = propria === undefined ? null : campoDaAba(propria, CAMPO_DO_DANO)
  if (propria !== undefined && danoDaPropria !== null) return { aba: propria, dano: danoDaPropria }
  for (const aba of sistema.abas) {
    const dano = campoDaAba(aba, CAMPO_DO_DANO)
    if (dano !== null) return { aba, dano }
  }
  return null
}

/** O golpe da ficha mínima no Dragon Ball: técnica física pronta para uso, com a faixa à mão (¼, ½ e o dano cheio, a proporção do livro). */
function golpeMinimoDBT(): TecnicaDBT {
  const dano = Number(FICHA_MINIMA_DANO)
  return {
    id: novoIdDBT('tec'),
    nome: NOME_DO_GOLPE_MINIMO,
    rank: 'E',
    tipo: 'fisica',
    atributo: ATRIBUTO_DO_TIPO.fisica,
    rotulos: [],
    alcance: '',
    descricao: '',
    // NPC não segue a regra de ST (Livro do Narrador 4.0.5): tudo pronto para uso.
    ativa: true,
    especial: null,
    efeitoDaFaixa: 'dano',
    kiManual: null,
    danoManual: { minimo: Math.round(dano / 4), medio: Math.round(dano / 2), completo: dano },
  }
}

/**
 * "Ficha mínima (HP 300, golpe 80)": NPC de combate com força 1, a vida do
 * sistema em 300/300 e a técnica "Golpe" de dano 80, em qualquer sistema:
 * One Piece (HP e Habilidades), Dragon Ball (PV fixado à mão no bloco de NPC
 * e a técnica na ficha estruturada, `Personagem.dbt`) e os do mestre (o
 * recurso de vida e a aba com campo de dano). O que o sistema não tiver fica
 * de fora (a ficha vazia com o nome, no pior caso).
 */
export function fichaMinima(sistema: SistemaDeRpg, nome: string): Personagem {
  const ficha: Personagem = { ...novoPersonagem(sistema, 'npc', nome), combate: { forca: FORCA_PADRAO } }
  const vida = vidaDaFichaMinima(sistema)
  if (vida !== null) {
    ficha.recursos = { ...ficha.recursos, [vida]: FICHA_MINIMA_HP }
    ficha.maximos = { [vida]: FICHA_MINIMA_HP }
  }
  if (motorDoSistema(sistema) === MOTOR_DRAGON_BALL) {
    const base = ficha.dbt ?? fichaDBTVazia()
    // O PV do NPC sai do ND; sem ND escolhido, o ajuste à mão segura os 300 (a regra grava o máximo de novo ao mexer na ficha).
    ficha.dbt = {
      ...base,
      npc: { nd: null, categoria: 'comum', rank: 'E', passivas: [], prontoId: null },
      ajustes: vida === null ? base.ajustes : { ...base.ajustes, pvMax: FICHA_MINIMA_HP },
      tecnicas: [golpeMinimoDBT()],
    }
    return ficha
  }
  const tecnicas = abaDasTecnicasMinima(sistema)
  if (tecnicas !== null) ficha.abas = { ...ficha.abas, [tecnicas.aba.id]: [golpeNaAba(tecnicas, FICHA_MINIMA_DANO)] }
  return ficha
}

/** A técnica "Golpe" com o `dano` no campo de dano da aba (Ação Simples, se a aba tem o campo da ação): a da ficha mínima e a do invocado. */
function golpeNaAba(tecnicas: { aba: AbaDoSistema; dano: string }, dano: string): CartaoDaFicha {
  const golpe = novoCartao(NOME_DO_GOLPE_MINIMO)
  golpe.campos = { [tecnicas.dano]: dano }
  const acao = campoDaAba(tecnicas.aba, CAMPO_DA_ACAO)
  if (acao !== null) golpe.campos[acao] = ACAO_DO_GOLPE_MINIMO
  return golpe
}

/** De onde a ficha nova de NPC começa: a mínima, em branco ou como variação de um modelo do bestiário. */
export type ComecoDaFicha = { readonly tipo: 'minima' } | { readonly tipo: 'branco' } | { readonly tipo: 'modelo'; readonly modelo: Personagem }

/**
 * A FICHA NOVA DE NPC PELO COMEÇO: o "Novo NPC" do bestiário
 * (`NovoNpcDialog`) e o "Virar NPC" do Prelúdio montam por aqui. Em branco
 * também nasce de combate, com força 1.
 */
export function fichaPeloComeco(comeco: ComecoDaFicha, sistema: SistemaDeRpg, nome: string): Personagem {
  if (comeco.tipo === 'minima') return fichaMinima(sistema, nome)
  if (comeco.tipo === 'modelo') return novaVariacao(comeco.modelo, nome)
  return { ...novoPersonagem(sistema, 'npc', nome), combate: { forca: FORCA_PADRAO } }
}

/** Os números do invocado como a ficha temporária os recebe (já conferidos por quem chama). */
export interface NumerosDaFichaDoInvocado {
  hp: number
  dano: number
}

/**
 * INVOCAÇÃO (docs/planos/batalha-invocacao-plano.md): o personagem
 * TEMPORÁRIO de um invocado, no molde da `fichaMinima`: NPC de força 1, a
 * vida do sistema em `hp`/`hp` e a técnica "Golpe" com o dano `dano` (Ação
 * Simples) na aba das técnicas, com a marca `invocadoPor` (o dono) e
 * `invocadoNaCena` (a batalha). A vida e a aba saem como na ficha mínima
 * (linha 3 da fila, bloco 17): no One Piece o HP e as Habilidades; num
 * sistema do mestre o recurso de tom vida (o "Vigor") e a aba com o campo
 * "Dano". Sistema sem vida ou sem aba com dano: o que faltar fica de fora.
 */
export function fichaDoInvocado(sistema: SistemaDeRpg, nome: string, numeros: NumerosDaFichaDoInvocado, donoId: string, sceneKey: string): Personagem {
  const ficha: Personagem = { ...novoPersonagem(sistema, 'npc', nome), combate: { forca: FORCA_PADRAO, invocadoPor: donoId, invocadoNaCena: sceneKey } }
  const vida = vidaDaFichaMinima(sistema)
  if (vida !== null) {
    ficha.recursos = { ...ficha.recursos, [vida]: numeros.hp }
    ficha.maximos = { [vida]: numeros.hp }
  }
  const tecnicas = abaDasTecnicasMinima(sistema)
  if (tecnicas !== null) ficha.abas = { ...ficha.abas, [tecnicas.aba.id]: [golpeNaAba(tecnicas, String(numeros.dano))] }
  return ficha
}

/**
 * Transformações (M3b, D4): a ficha temporária com o "Golpe" (o da peça) no dano `dano`: o 1º golpe do invocado com
 * `primeiroDano` troca o Golpe para o dano de depois. `null` = a ficha não tem o Golpe (o molde com dano 0, sistema sem aba).
 */
export function comODanoDoGolpe(sistema: SistemaDeRpg, personagem: Personagem, dano: number): Personagem | null {
  const achado = golpeDaFicha(sistema, personagem)
  if (achado === null) return null
  const { tecnicas, lista, indice, golpe } = achado
  const novo: CartaoDaFicha = { ...golpe, campos: { ...golpe.campos, [tecnicas.dano]: String(dano) } }
  return { ...personagem, abas: { ...personagem.abas, [tecnicas.aba.id]: lista.map((cartao, i) => (i === indice ? novo : cartao)) } }
}

/** M3b (D4): o dano do "Golpe" da ficha temporária agora (o Desfazer do 1º golpe o devolve); `null` = sem o Golpe ou sem número. */
export function danoDoGolpe(sistema: SistemaDeRpg, personagem: Personagem): number | null {
  const achado = golpeDaFicha(sistema, personagem)
  const dano = achado === null ? NaN : Number(achado.golpe.campos[achado.tecnicas.dano])
  return Number.isFinite(dano) ? dano : null
}

function golpeDaFicha(sistema: SistemaDeRpg, personagem: Personagem): { tecnicas: { aba: AbaDoSistema; dano: string }; lista: readonly CartaoDaFicha[]; indice: number; golpe: CartaoDaFicha } | null {
  const tecnicas = abaDasTecnicasMinima(sistema)
  const lista = tecnicas === null ? undefined : personagem.abas[tecnicas.aba.id]
  const indice = lista === undefined ? -1 : lista.findIndex((cartao) => cartao.nome === NOME_DO_GOLPE_MINIMO)
  const golpe = indice < 0 ? undefined : lista?.[indice]
  if (tecnicas === null || lista === undefined || golpe === undefined) return null
  return { tecnicas, lista, indice, golpe }
}

/**
 * As abas em que a cópia leva só as técnicas que ficam: a das técnicas do sistema (a da ficha mínima) e a `habilidades`,
 * a que a batalha lê, se o sistema tem as duas. No One Piece as duas são a mesma.
 */
function abasComTecnicas(sistema: SistemaDeRpg, tecnicas: { aba: AbaDoSistema } | null): string[] {
  return sistema.abas.filter((aba) => aba.id === ABA_DAS_TECNICAS || aba.id === tecnicas?.aba.id).map((aba) => aba.id)
}

/**
 * L2 (laboratório de mecânicas §3.1 e §3.2, "Molde"): o temporário do invocado com molde. A ficha do molde (o NPC do
 * bestiário ou quem invoca) copiada como a "Nova variação" (sem dono, sem jogador, sem histórico), com a vida da peça
 * (a que o mestre confirmou no Colocar) e só as técnicas que `ficaATecnica` deixa (as escolhidas, nunca outra
 * invocação: quem chama decide). Com dano, a peça também dá o "Golpe" dela, antes das do molde (dano 0 = só as do molde
 * e o Atacar com a arma da ficha). As marcas `invocadoPor` e `invocadoNaCena`, como a criatura simples. A vida e a aba
 * das técnicas saem como na ficha mínima (linha 3 da fila, bloco 17): num sistema do mestre, o "Vigor" e os "Poderes".
 */
export function fichaDoMolde(sistema: SistemaDeRpg, molde: Personagem, nome: string, numeros: NumerosDaFichaDoInvocado, ficaATecnica: (cartao: CartaoDaFicha) => boolean, donoId: string, sceneKey: string): Personagem {
  // Nasce sem as formas ligadas do molde (a cópia de quem invoca não chega transformada).
  const ficha: Personagem = { ...novaVariacao(molde, nome), cartoesAtivos: [], combate: { forca: FORCA_PADRAO, invocadoPor: donoId, invocadoNaCena: sceneKey } }
  const vida = vidaDaFichaMinima(sistema)
  if (vida !== null) {
    ficha.recursos = { ...ficha.recursos, [vida]: numeros.hp }
    ficha.maximos = { ...ficha.maximos, [vida]: numeros.hp }
    // G1: o máximo é a vida da peça. O "+N de HP" que a ficha do molde soma (o modificador do recurso) não vem junto; as
    // formas já nascem desligadas. Sem isso a cópia do Kael com +300 nascia com 1200 de 900.
    const { [vida]: _somaDoMolde, ...outrosModificadores } = ficha.modificadoresDosRecursos ?? {}
    ficha.modificadoresDosRecursos = outrosModificadores
  }
  const tecnicas = abaDasTecnicasMinima(sistema)
  const golpe = numeros.dano > 0 && tecnicas !== null ? golpeNaAba(tecnicas, String(numeros.dano)) : null
  const abas = { ...ficha.abas }
  for (const id of abasComTecnicas(sistema, tecnicas)) {
    const doMolde = (abas[id] ?? []).filter(ficaATecnica)
    abas[id] = golpe !== null && id === tecnicas?.aba.id ? [golpe, ...doMolde] : doMolde
  }
  ficha.abas = abas
  return ficha
}

/** O personagem é o temporário de um invocado (sai no fim da batalha, nunca vai ao bestiário). */
export function ehInvocadoTemporario(personagem: Personagem): boolean {
  return personagem.combate?.invocadoPor !== undefined
}

/**
 * "Nova variação" (e o "Como Recruta da Marinha" do Iniciar): a ficha do
 * modelo copiada, com id e nome novos, força 1, HP cheio, sem histórico, sem
 * nota e sem ligação a jogador. Variação de variação aponta para o modelo raiz.
 */
export function novaVariacao(modelo: Personagem, nome: string): Personagem {
  const raiz = modelo.combate?.modeloId ?? modelo.id
  const { dono: _dono, nomeDoJogador: _nome, notaDoMestre: _nota, soCenario: _cenario, ...ficha } = modelo // a variação nasce sem nada que é do modelo como pessoa
  const variacao: Personagem = {
    ...ficha,
    id: novoIdDePersonagem(),
    tipo: 'npc',
    nome: nome.trim() || modelo.nome,
    historico: [],
    combate: { forca: FORCA_PADRAO, modeloId: raiz },
  }
  // A ficha Dragon Ball nasce sem o estado da mesa do modelo (forma ligada, Ki bloqueado, desgaste da última luta).
  if (modelo.dbt !== undefined) variacao.dbt = dbtDaVariacao(MESA_VAZIA, modelo.dbt)
  const temHp = variacao.recursos[RECURSO_QUE_A_FORCA_MULTIPLICA] !== undefined || variacao.maximos[RECURSO_QUE_A_FORCA_MULTIPLICA] !== undefined
  if (temHp) variacao.recursos = { ...variacao.recursos, [RECURSO_QUE_A_FORCA_MULTIPLICA]: maximoComposto(variacao, RECURSO_QUE_A_FORCA_MULTIPLICA).total }
  return variacao
}

/**
 * "Dar ficha" ao NPC de cenário: a ficha `nova` traz os números e as técnicas,
 * e o que é da PESSOA continua o de `antes`: o id (os tokens do mapa seguem
 * ligados), o retrato, a nota, os documentos, as condições, as
 * características, as moedas e de quem ela é. A descrição, as etiquetas, as
 * escolhas (Raça, Ofício) e os atributos ficam só na ficha mínima e na em
 * branco: os da variação são sempre os do modelo (`sincronizarVariacoes`), e a
 * janela avisa (`oQueOModeloTroca`). A mochila soma, a dela primeiro: as armas
 * da ficha de um modelo moram na mochila dele.
 */
export function comOQueEraDele(nova: Personagem, antes: Personagem): Personagem {
  const { notaDoMestre, documentos, condicoes, caracteristicas, moedas, dono, nomeDoJogador } = antes
  const dela = antes.mochila ?? []
  const daFicha = (nova.mochila ?? []).filter((vaga) => !dela.some((sua) => sua.id === vaga.id))
  // A ficha que já vem armada luta com a arma dela: a da pessoa, ainda na mão, passaria do "Armas por batalha" e, por vir primeiro, virava a padrão.
  const vemArmada = daFicha.some((vaga) => ehArmaEquipada(vaga, ACERVO_DA_BATALHA))
  const mochila = [...dela.map((vaga) => (vemArmada && ehArmaEquipada(vaga, ACERVO_DA_BATALHA) ? guardada(vaga) : vaga)), ...daFicha]
  return {
    ...nova,
    id: antes.id,
    retrato: antes.retrato ?? nova.retrato,
    descricao: nova.descricao === '' ? antes.descricao : nova.descricao,
    ...(nova.combate?.modeloId === undefined
      ? {
          etiquetas: antes.etiquetas,
          escolhas: antes.escolhas,
          atributos: { ...nova.atributos, ...antes.atributos },
          modificadoresDosAtributos: antes.modificadoresDosAtributos,
          ...(nova.dbt === undefined || antes.dbt === undefined ? {} : { dbt: comAPessoaDBT(nova.dbt, antes.dbt) }),
        }
      : {}),
    ...(mochila.length === 0 ? {} : { mochila }),
    ...(moedas === undefined ? {} : { moedas }),
    ...(documentos === undefined ? {} : { documentos }),
    ...(condicoes === undefined ? {} : { condicoes }),
    ...(caracteristicas === undefined ? {} : { caracteristicas }),
    ...(dono === undefined ? {} : { dono }),
    ...(nomeDoJogador === undefined ? {} : { nomeDoJogador }),
    ...(notaDoMestre === undefined ? {} : { notaDoMestre }),
  }
}

/** Dragon Ball: quem ele é e o que carrega moram na ficha estruturada; os números e as técnicas são os da `nova`. */
function comAPessoaDBT(nova: FichaDBT, antes: FichaDBT): FichaDBT {
  const { raca, variante, racaLivre, inventario, tamanho, idade, personalidade, historia, notas } = antes
  return { ...nova, raca, variante, racaLivre, inventario, tamanho, idade, personalidade, historia, notas }
}

/**
 * O que `personagem` tem preenchido e perde ao virar variação de um modelo, com o nome que a ficha dá: a janela do "Dar
 * ficha" diz antes de gravar. Atributo no valor de uma ficha nova não conta como preenchido.
 */
export function oQueOModeloTroca(personagem: Personagem, sistema: SistemaDeRpg): string[] {
  const { dbt } = personagem
  const deFabrica = novoPersonagem(sistema, 'npc', personagem.nome).atributos
  const temAtributos =
    Object.entries(personagem.atributos).some(([id, valor]) => valor !== (deFabrica[id] ?? 0)) || Object.values(personagem.modificadoresDosAtributos).some((valor) => valor !== 0)
  return [
    ...(personagem.descricao === '' ? [] : ['descrição']),
    ...(personagem.etiquetas.length === 0 ? [] : ['etiquetas']),
    ...sistema.escolhas.filter((escolha) => (personagem.escolhas[escolha.id] ?? '') !== '').map((escolha) => escolha.rotulo),
    ...(temAtributos ? ['atributos'] : []),
    ...(dbt === undefined || dbt.raca === '' ? [] : ['raça']),
    ...(dbt === undefined || [dbt.historia, dbt.personalidade, dbt.notas].every((texto) => texto === '') ? [] : ['história']),
    ...(dbt === undefined || dbt.inventario.length === 0 ? [] : ['inventário']),
  ]
}

// ───────────────────────────────────────────────────────────────────────────
// "Quem entra na batalha?" (o Iniciar batalha, components/livro/QuemEntraNaBatalha.tsx)
// ───────────────────────────────────────────────────────────────────────────

/** Como o token está para a batalha: com ficha de combate, sem ficha nenhuma, ou com ficha "Só no cenário". */
export type SituacaoNaBatalha = 'combate' | 'semFicha' | 'soCenario' | 'semHp'

export interface CandidatoDaBatalha {
  tokenId: string
  /** O nome do token no mapa (o de trabalho do mestre). */
  nome: string
  /** O personagem ligado que ainda existe; `null` = sem ficha. */
  personagemId: string | null
  situacao: SituacaoNaBatalha
}

/**
 * Com que ficha o token marcado entra: a própria (só quem tem uma, inclusive
 * a "Só no cenário", que entra só nesta batalha), a mínima, ou uma variação
 * nova do modelo, com o nome do token.
 */
export type ComoEntra = { tipo: 'propria' } | { tipo: 'minima' } | { tipo: 'modelo'; modeloId: string }

/** Um token MARCADO na caixa. Token desmarcado não aparece na lista. */
export interface EscolhaDaBatalha {
  tokenId: string
  como: ComoEntra
}

type TokenDaCaixa = Pick<Token, 'id' | 'characterId' | 'name' | 'hidden'>

/**
 * Os tokens da cena que a caixa lista, na ordem do mapa: os não escondidos no
 * editor (os escondidos já ficam fora da ordem, `combatentesIniciais`).
 * Ligado a personagem apagado = sem ficha.
 */
export function quemPodeEntrar(tokens: readonly TokenDaCaixa[], personagens: readonly Personagem[], sistema: SistemaDeRpg | null = null): CandidatoDaBatalha[] {
  const porId = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  return tokens
    .filter((token) => token.hidden !== true)
    .map((token): CandidatoDaBatalha => {
      const personagem = token.characterId === null ? undefined : porId.get(token.characterId)
      if (personagem === undefined) return { tokenId: token.id, nome: token.name, personagemId: null, situacao: 'semFicha' }
      // F2 (fatia A): ficha sem HP fica de fora e a caixa diz por quê.
      if (fichaSemHp(personagem, sistema)) return { tokenId: token.id, nome: token.name, personagemId: personagem.id, situacao: 'semHp' }
      return { tokenId: token.id, nome: token.name, personagemId: personagem.id, situacao: entraNaBatalha(personagem) ? 'combate' : 'soCenario' }
    })
}

/**
 * A ficha NOVA que a escolha da caixa cria para o token, já com o selo
 * "criado na batalha" (D3) e o nome do token: a mínima, ou uma variação do
 * modelo. `null` = não cria nada (`propria`, ou o modelo sumiu da lista): o
 * token entra com a ficha que tem, ou fica de fora se não tem nenhuma.
 */
export function fichaDaEscolha(como: ComoEntra, sistema: SistemaDeRpg, nomeDoToken: string, personagens: readonly Personagem[]): Personagem | null {
  if (como.tipo === 'propria') return null
  if (como.tipo === 'minima') return criadaNaBatalha(fichaMinima(sistema, nomeDoToken))
  const modelo = personagens.find((personagem) => personagem.id === como.modeloId)
  return modelo === undefined ? null : criadaNaBatalha(novaVariacao(modelo, nomeDoToken))
}

/** Os NPCs que servem de modelo na caixa e no "Novo NPC": de combate (não "Só no cenário") e que não são variação. */
export function modelosDeNpc(personagens: readonly Personagem[]): Personagem[] {
  return personagens.filter((personagem) => personagem.tipo === 'npc' && personagem.soCenario !== true && !ehVariacao(personagem) && !ehInvocadoTemporario(personagem))
}
