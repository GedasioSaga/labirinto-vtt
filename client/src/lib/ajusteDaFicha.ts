import type { FichaDBT } from './dbt/modelo'
import {
  FORCA_PADRAO,
  HISTORICO_MAX,
  RECURSO_QUE_A_FORCA_MULTIPLICA,
  aplicarCamposDBT,
  aplicarForca,
  camposDBTMudados,
  forcaDe,
  numeroDaFicha,
  type CartaoDaFicha,
  type ParteDoAjuste,
  type Personagem,
  type RegistroDaFicha,
} from './personagem'
import type { SistemaDeRpg } from './sistemaDeRpg'
import type { MudancaDoAlcance } from './batalha/alcance/condicoes'
import type { CarriedItem } from '../types/map'

/** Os campos do mundo do livro que a ficha não edita (`salvarSobreOAtual`). */
const CAMPOS_DO_MUNDO = ['combate', 'soCenario', 'nomeDoJogador', 'notaDoMestre'] as const

/**
 * AJUSTE RÁPIDO DA FICHA — o − e o + do HP, o "-50" de dano, a Força que
 * sobe de nível, a transformação que liga: muda NA HORA, sem Editar/Salvar,
 * e fica no "Histórico" da ficha.
 *
 * As contas são as mesmas nas três pontas: o mestre (`adventureStore`), a
 * ficha otimista do jogador (o que ele vê antes de a mesa confirmar) e o host
 * (o pedido do jogador aceito). Por isso o host não confia no número que
 * chega: passa de novo por `aplicarAjuste`, que limita cada parte.
 *
 * Regras (decisões de 08/10/2026):
 *  - o ATUAL do HP/SP fica entre 0 e o máximo de verdade: o dano para no 0
 *    (o personagem caiu; o excesso não é guardado) e a cura para no máximo
 *    (vida extra é o Escudo); o máximo que cai puxa o atual junto;
 *  - máximo base, base de atributo e recurso de um número só (Escudo) não
 *    ficam negativos; modificador pode (é penalidade);
 *  - o total de um atributo (e o máximo de um recurso) é base + modificador
 *    + os cartões LIGADOS que mexem nele; vários ligados SOMAM — a regra que
 *    a pessoa prevê sem ler manual, e o mestre desliga o que não acumula;
 *  - o rank sai do total (`valorDoRank`).
 *
 * Puro: nada de store, nada de rede, nada de relógio (quem chama dá o `quando`).
 */

/** Teto de qualquer número da ficha: sobra para toda mesa e nunca vira notação científica na tela. */
export const NUMERO_DA_FICHA_MAX = 1_000_000

/**
 * Um ajuste: o valor NOVO de uma parte, e não "−1". Absoluto, para o jogador
 * poder juntar dez cliques num pedido só (vale o último) e para o mesmo
 * pedido, repetido, não descontar duas vezes. `cartao`: 1 liga, 0 desliga.
 */
export interface Ajuste {
  parte: ParteDoAjuste
  chave: string
  valor: number
  /**
   * Conserto das fichas F1 (bug 5): o número de que a pessoa partiu (o que
   * ela via antes do primeiro clique). Se o de agora já não é ele (um golpe
   * entrou no meio), vale a DIFERENÇA (`ajusteSobreOAtual`). Ausente = o valor
   * como veio (o mestre, que mexe na ficha de agora). O cartão ignora.
   */
  de?: number
}

/** Um cartão ligado que soma num número: "+10 Forma Híbrida". */
export interface ParcelaDoCartao {
  nome: string
  delta: number
}

/** Um número da ficha aberto em partes: base + modificador + cartões ligados = total. */
export interface ValorComposto {
  base: number
  modificador: number
  cartoes: ParcelaDoCartao[]
  total: number
  /** MUNDO DO LIVRO: a força do NPC que multiplicou o total (só no HP). Ausente = 1. */
  forca?: number
}

type CampoNumerico = 'recursos' | 'maximos' | 'modificadoresDosRecursos' | 'atributos' | 'modificadoresDosAtributos'

const CAMPOS_NUMERICOS: readonly CampoNumerico[] = ['recursos', 'maximos', 'modificadoresDosRecursos', 'atributos', 'modificadoresDosAtributos']

const limitar = (valor: number, min: number, max: number): number => Math.min(max, Math.max(min, valor))

/** Os cartões de primeiro nível da ficha, em todas as abas (a transformação; a técnica dentro dela não liga sozinha). */
function cartoesDaFicha(personagem: Personagem): CartaoDaFicha[] {
  return Object.values(personagem.abas).flat()
}

/** Os cartões que PODEM ligar: os das abas com modificadores (as transformações do One Piece). */
export function cartoesQueLigam(personagem: Personagem, sistema: SistemaDeRpg): CartaoDaFicha[] {
  return sistema.abas.filter((aba) => aba.modificadores === true).flatMap((aba) => personagem.abas[aba.id] ?? [])
}

/**
 * O que os cartões ligados somam numa chave — atributo, ou recurso de atual
 * e máximo (o modificador "HP +100" da transformação mexe no máximo). Cartão
 * ligado que não existe mais (apagado na edição) não soma nada.
 */
export function parcelasDosCartoes(personagem: Personagem, chave: string): ParcelaDoCartao[] {
  if (personagem.cartoesAtivos.length === 0) return []
  const ligados = new Set(personagem.cartoesAtivos)
  return cartoesDaFicha(personagem)
    .filter((cartao) => ligados.has(cartao.id))
    .flatMap((cartao) => {
      const delta = cartao.modificadores.filter((mod) => mod.atributo === chave).reduce((soma, mod) => soma + mod.delta, 0)
      return delta === 0 ? [] : [{ nome: cartao.nome, delta }]
    })
}

function composto(base: number, modificador: number, cartoes: ParcelaDoCartao[]): ValorComposto {
  return { base, modificador, cartoes, total: base + modificador + cartoes.reduce((soma, parcela) => soma + parcela.delta, 0) }
}

/** Transformações (M1, D2): os cartões ligados que MULTIPLICAM o atributo, na ordem da ficha (o `vezes` de cada um, em %). */
function multiplicadoresDosCartoes(personagem: Personagem, chave: string): { nome: string; vezes: number }[] {
  if (personagem.cartoesAtivos.length === 0) return []
  const ligados = new Set(personagem.cartoesAtivos)
  return cartoesDaFicha(personagem)
    .filter((cartao) => ligados.has(cartao.id))
    .flatMap((cartao) => cartao.modificadores.flatMap((mod) => (mod.atributo === chave && mod.vezes !== undefined ? [{ nome: cartao.nome, vezes: mod.vezes }] : [])))
}

/** Transformações, item 35: o que as formas ligadas fazem no Dano do golpe (as somas primeiro, depois as multiplicações). */
export interface DanoDaForma {
  somas: ParcelaDoCartao[]
  multiplicadores: { nome: string; vezes: number }[]
}

/** Item 35: as chaves da linha "Muda" da forma que valem no golpe, e não num atributo (a CA saiu por ordem do dono, 07/12). */
export const CHAVE_DO_DANO_DA_FORMA = 'dano'
export const CHAVE_DO_ALCANCE_DA_FORMA = 'alcance'
/** D35-3: o Alcance da forma vale fixo nas armas e nas técnicas; o item de uso fica de fora. */
const GRUPOS_DO_ALCANCE_DA_FORMA = ['armas', 'habilidades'] as const

/** D35-5: a chave que é atributo do sistema já entra no atributo (`atributoComposto`); a leitura do golpe não a conta de novo. */
function ehAtributoDoSistema(sistema: SistemaDeRpg, chave: string): boolean {
  return sistema.atributos.some((atributo) => atributo.id === chave)
}

/** Item 35: o Dano que as formas ligadas mudam no golpe (técnica e arma): "+20 (Fúria)", depois "x1,5 (Brasa)". Desligada, nada. */
export function partesDoDanoDaForma(personagem: Personagem, sistema: SistemaDeRpg): DanoDaForma {
  if (ehAtributoDoSistema(sistema, CHAVE_DO_DANO_DA_FORMA)) return { somas: [], multiplicadores: [] }
  return { somas: parcelasDosCartoes(personagem, CHAVE_DO_DANO_DA_FORMA), multiplicadores: multiplicadoresDosCartoes(personagem, CHAVE_DO_DANO_DA_FORMA) }
}

/**
 * Item 35: o Alcance que as formas ligadas somam, no formato do selo de alcance (`alcanceComCondicoes`), um por grupo
 * (D35-3). D35-4: o Alcance só soma; o "multiplica" gravado nele (delta 0) não conta.
 */
export function alcanceDaForma(personagem: Personagem, sistema: SistemaDeRpg): { nome: string; alcance: MudancaDoAlcance }[] {
  if (ehAtributoDoSistema(sistema, CHAVE_DO_ALCANCE_DA_FORMA)) return []
  return parcelasDosCartoes(personagem, CHAVE_DO_ALCANCE_DA_FORMA).flatMap(({ nome, delta }) =>
    GRUPOS_DO_ALCANCE_DA_FORMA.map((vale) => {
      const alcance: MudancaDoAlcance = { mexe: 'soma', n: delta, vale }
      return { nome, alcance }
    }),
  )
}

export function atributoComposto(personagem: Personagem, atributoId: string): ValorComposto {
  const valor = composto(numeroDaFicha(personagem.atributos, atributoId), numeroDaFicha(personagem.modificadoresDosAtributos, atributoId), parcelasDosCartoes(personagem, atributoId))
  return comOsMultiplicadores(valor, multiplicadoresDosCartoes(personagem, atributoId))
}

/** M1 (D2): o valor composto vezes os cartões que multiplicam (nenhum = o mesmo valor). O atributo e o máximo do recurso. */
function comOsMultiplicadores(valor: ValorComposto, multiplicadores: readonly { nome: string; vezes: number }[]): ValorComposto {
  if (multiplicadores.length === 0) return valor
  // M1 (D2): total = trunc((base + somas) × produto das vezes). Cada cartão entra como a parcela do que a conta dele somou
  // (as parcelas continuam fechando o total). A conta em inteiros (% sobre 100) não erra no ponto flutuante (50 × 1,2 = 60).
  const cartoes = [...valor.cartoes]
  let numerador = 1
  let denominador = 1
  let antes = valor.total
  for (const { nome, vezes } of multiplicadores) {
    numerador *= vezes
    denominador *= 100
    const agora = Math.trunc((valor.total * numerador) / denominador)
    cartoes.push({ nome, delta: agora - antes })
    antes = agora
  }
  return { ...valor, cartoes, total: antes }
}

/** O número que vai na tabela de rank: o TOTAL do atributo (decisão do usuário, 08/10/2026). Trocar a regra é mexer só aqui. */
export function valorDoRank(personagem: Personagem, atributoId: string): number {
  return atributoComposto(personagem, atributoId).total
}

/** O máximo base gravado; na ficha de antes (um número só), o próprio atual. */
export function maximoBase(personagem: Personagem, recursoId: string): number {
  return personagem.maximos[recursoId] ?? numeroDaFicha(personagem.recursos, recursoId)
}

/**
 * O máximo de verdade (base + modificador + cartões), nunca abaixo de 0. No
 * HP do NPC de combate, vezes a força (`forcaDe`): é a única porta da força no
 * máximo. Ela entra só na LEITURA: o que se grava (`maximos`, o "máximo" da
 * edição, `comMaximoGravado`) é sempre a `base`, nunca o total multiplicado.
 */
export function maximoComposto(personagem: Personagem, recursoId: string): ValorComposto {
  // Transformações, rodada 2 (motor-5): o "multiplica" da forma vale também no máximo do recurso ("Vida: Multiplica 150%").
  const valor = comOsMultiplicadores(
    composto(maximoBase(personagem, recursoId), numeroDaFicha(personagem.modificadoresDosRecursos, recursoId), parcelasDosCartoes(personagem, recursoId)),
    multiplicadoresDosCartoes(personagem, recursoId),
  )
  const forca = forcaDoRecurso(personagem, recursoId)
  const total = Math.max(0, aplicarForca(valor.total, forca))
  return forca === FORCA_PADRAO ? { ...valor, total } : { ...valor, total, forca }
}

/** A força que multiplica o recurso: só o HP do NPC de combate; o resto, a padrão. */
export function forcaDoRecurso(personagem: Personagem, recursoId: string): number {
  return recursoId === RECURSO_QUE_A_FORCA_MULTIPLICA ? forcaDe(personagem) : FORCA_PADRAO
}

/**
 * O atual como se DIGITA: o HP normal, sem a força. Decisão do usuário
 * (01/11): com Força ×1,5 o número digitado é o HP normal e o app põe a força
 * por cima. O campo mostra este número e devolve por `ajusteDoAtualDigitado`,
 * para o que aparece ser o que ele aceita (o "Máximo" do painel já é a base).
 */
export function atualSemForca(personagem: Personagem, recursoId: string): number {
  const forca = forcaDoRecurso(personagem, recursoId)
  const atual = numeroDaFicha(personagem.recursos, recursoId)
  return forca === FORCA_PADRAO ? atual : Math.round(atual / forca)
}

/** O ajuste do atual digitado como HP normal: a força entra aqui, uma vez (par de `atualSemForca`). */
export function ajusteDoAtualDigitado(personagem: Personagem, recursoId: string, digitado: number): Ajuste {
  return { parte: 'recurso', chave: recursoId, valor: aplicarForca(digitado, forcaDoRecurso(personagem, recursoId)) }
}

/** O recurso tem atual e máximo neste sistema? Chave que o sistema não conhece: não. */
export function temMaximo(sistema: SistemaDeRpg, recursoId: string): boolean {
  return sistema.recursos.some((recurso) => recurso.id === recursoId && recurso.atualEMaximo === true)
}

function trocar(personagem: Personagem, campo: CampoNumerico, chave: string, valor: number): Personagem {
  if (personagem[campo][chave] === valor) return personagem
  const copia: Personagem = { ...personagem }
  copia[campo] = { ...personagem[campo], [chave]: valor }
  return copia
}

/** Grava o máximo que hoje é só "o atual de antes": mudar o atual depois não pode arrastar o máximo junto. */
function comMaximoGravado(personagem: Personagem, recursoId: string): Personagem {
  return personagem.maximos[recursoId] === undefined ? trocar(personagem, 'maximos', recursoId, maximoBase(personagem, recursoId)) : personagem
}

/** O atual que passou do máximo (o máximo caiu, a transformação desligou) desce até ele. */
function atualAteOMaximo(personagem: Personagem, recursoId: string): Personagem {
  const maximo = maximoComposto(personagem, recursoId).total
  return numeroDaFicha(personagem.recursos, recursoId) <= maximo ? personagem : trocar(personagem, 'recursos', recursoId, maximo)
}

/** Os recursos de atual e máximo que os modificadores do cartão mexem. */
function recursosDoCartao(sistema: SistemaDeRpg, cartao: CartaoDaFicha): string[] {
  return [...new Set(cartao.modificadores.map((mod) => mod.atributo).filter((chave) => temMaximo(sistema, chave)))]
}

function ligarCartao(personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string, ligar: boolean): Personagem {
  if (personagem.cartoesAtivos.includes(cartaoId) === ligar) return personagem
  const cartao = cartoesQueLigam(personagem, sistema).find((candidato) => candidato.id === cartaoId)
  // Desligar o que não existe mais só limpa a lista; ligar exige o cartão numa aba de transformações.
  if (cartao === undefined && ligar) return personagem
  const recursos = cartao === undefined ? [] : recursosDoCartao(sistema, cartao)
  const gravado = recursos.reduce(comMaximoGravado, personagem)
  const cartoesAtivos = ligar ? [...gravado.cartoesAtivos, cartaoId] : gravado.cartoesAtivos.filter((id) => id !== cartaoId)
  return recursos.reduce(atualAteOMaximo, { ...gravado, cartoesAtivos })
}

/**
 * Um ajuste, já dentro das regras (ver o topo). Chave que o sistema não
 * conhece, parte que o recurso não tem (o máximo do Escudo) e número que não
 * é número são ignorados: devolve o MESMO personagem, e quem chama sabe que
 * nada mudou.
 */
export function aplicarAjuste(personagem: Personagem, sistema: SistemaDeRpg, ajuste: Ajuste): Personagem {
  const { parte, chave } = ajuste
  if (!Number.isFinite(ajuste.valor)) return personagem
  const valor = Math.trunc(ajuste.valor)
  const recurso = sistema.recursos.some((candidato) => candidato.id === chave)
  const atributo = sistema.atributos.some((candidato) => candidato.id === chave)
  switch (parte) {
    case 'recurso': {
      if (!recurso) return personagem
      if (!temMaximo(sistema, chave)) return trocar(personagem, 'recursos', chave, limitar(valor, 0, NUMERO_DA_FICHA_MAX))
      const gravado = comMaximoGravado(personagem, chave)
      const novo = trocar(gravado, 'recursos', chave, limitar(valor, 0, maximoComposto(gravado, chave).total))
      return novo === gravado ? personagem : novo
    }
    case 'maximo':
      if (!temMaximo(sistema, chave)) return personagem
      return atualAteOMaximo(trocar(personagem, 'maximos', chave, limitar(valor, 0, NUMERO_DA_FICHA_MAX)), chave)
    case 'modRecurso': {
      if (!temMaximo(sistema, chave)) return personagem
      const gravado = comMaximoGravado(personagem, chave)
      const novo = atualAteOMaximo(trocar(gravado, 'modificadoresDosRecursos', chave, limitar(valor, -NUMERO_DA_FICHA_MAX, NUMERO_DA_FICHA_MAX)), chave)
      return novo === gravado ? personagem : novo
    }
    case 'atributo':
      return atributo ? trocar(personagem, 'atributos', chave, limitar(valor, 0, NUMERO_DA_FICHA_MAX)) : personagem
    case 'modAtributo':
      return atributo ? trocar(personagem, 'modificadoresDosAtributos', chave, limitar(valor, -NUMERO_DA_FICHA_MAX, NUMERO_DA_FICHA_MAX)) : personagem
    case 'cartao':
      return valor === 0 || valor === 1 ? ligarCartao(personagem, sistema, chave, valor === 1) : personagem
  }
}

/**
 * A troca CRUA de um número, para a edição (Editar/Salvar): sem as regras do
 * ajuste, porque o campo passa por valores do meio enquanto a pessoa digita
 * ("8" antes de "800" no máximo puxaria o atual para 8). Só o teto. Aqui o
 * máximo NÃO é gravado antes de o atual mudar: gravar o "atual de antes" a
 * cada tecla deixaria 600/6. O Atual de HP/SP na edição passa por
 * `trocarAtualNaEdicao`, que grava o máximo de quando a edição ABRIU.
 */
export function trocarNumero(personagem: Personagem, parte: Exclude<ParteDoAjuste, 'cartao'>, chave: string, valor: number): Personagem {
  const dentro = limitar(Math.trunc(valor), -NUMERO_DA_FICHA_MAX, NUMERO_DA_FICHA_MAX)
  switch (parte) {
    case 'recurso':
      return trocar(personagem, 'recursos', chave, dentro)
    case 'maximo':
      return trocar(personagem, 'maximos', chave, Math.max(0, dentro))
    case 'modRecurso':
      return trocar(personagem, 'modificadoresDosRecursos', chave, dentro)
    case 'atributo':
      return trocar(personagem, 'atributos', chave, dentro)
    case 'modAtributo':
      return trocar(personagem, 'modificadoresDosAtributos', chave, dentro)
  }
}

/**
 * Conserto das fichas F1 (bug 4): o Atual de um recurso de atual e máximo
 * digitado na edição. Digitar o atual nunca muda o máximo: a ficha de um
 * número só (sem máximo gravado) ganha, antes de o atual mudar, o máximo que
 * tinha quando a edição abriu (`aberta`) — e não o da tecla anterior, que
 * deixaria 600/6. Digitado junto, o Máximo vale o que foi digitado (1300/1300).
 * A ficha vazia (0, a nova) não tem máximo a proteger: segue de um número só
 * (600 vira 600/600).
 */
export function trocarAtualNaEdicao(personagem: Personagem, aberta: Personagem, recursoId: string, valor: number): Personagem {
  const maximoAoAbrir = maximoBase(aberta, recursoId)
  const gravar = personagem.maximos[recursoId] === undefined && maximoAoAbrir > 0
  return trocarNumero(gravar ? trocar(personagem, 'maximos', recursoId, maximoAoAbrir) : personagem, 'recurso', recursoId, valor)
}

/** O valor de uma parte como a ficha o mostra: o máximo da ficha de antes é o atual; o cartão é 1 (ligado) ou 0. */
export function valorDaParte(personagem: Personagem, parte: ParteDoAjuste, chave: string): number {
  switch (parte) {
    case 'recurso':
      return numeroDaFicha(personagem.recursos, chave)
    case 'maximo':
      return maximoBase(personagem, chave)
    case 'modRecurso':
      return numeroDaFicha(personagem.modificadoresDosRecursos, chave)
    case 'atributo':
      return numeroDaFicha(personagem.atributos, chave)
    case 'modAtributo':
      return numeroDaFicha(personagem.modificadoresDosAtributos, chave)
    case 'cartao':
      return personagem.cartoesAtivos.includes(chave) ? 1 : 0
  }
}

/** O nome da parte agora: o do recurso, do atributo ou do cartão; sem nome conhecido, a chave. */
export function rotuloDaParte(sistema: SistemaDeRpg, personagem: Personagem, parte: ParteDoAjuste, chave: string): string {
  if (parte === 'cartao') return cartoesDaFicha(personagem).find((cartao) => cartao.id === chave)?.nome ?? chave
  const itens: readonly { id: string; nome: string }[] = parte === 'atributo' || parte === 'modAtributo' ? sistema.atributos : sistema.recursos
  return itens.find((item) => item.id === chave)?.nome ?? chave
}

/** As partes que um ajuste pode mudar: a dele e, quando mexe no máximo, o atual que o máximo empurra. */
function partesMexidas(sistema: SistemaDeRpg, personagem: Personagem, ajuste: Ajuste): { parte: ParteDoAjuste; chave: string }[] {
  const propria = { parte: ajuste.parte, chave: ajuste.chave }
  if (ajuste.parte === 'maximo' || ajuste.parte === 'modRecurso') return [propria, { parte: 'recurso', chave: ajuste.chave }]
  if (ajuste.parte !== 'cartao') return [propria]
  const cartao = cartoesDaFicha(personagem).find((candidato) => candidato.id === ajuste.chave)
  const recursos = cartao === undefined ? [] : recursosDoCartao(sistema, cartao)
  return [propria, ...recursos.map((chave): { parte: ParteDoAjuste; chave: string } => ({ parte: 'recurso', chave }))]
}

/**
 * Ajustes do mesmo campo, pela mesma pessoa, com menos que isto entre um e
 * outro, viram UMA linha: dez cliques no "−" são "HP 600 → 590", e não dez.
 */
export const JANELA_DO_REGISTRO_MS = 5_000

/**
 * Mais uma linha no histórico, juntando com a anterior do MESMO campo quando
 * é da mesma pessoa e ainda dentro da janela (a linha juntada vai para o
 * fim, com o "de" de quando começou). Se outra pessoa mexeu no campo no meio,
 * a linha dela fica e a nova começa do valor que ela deixou. Ida e volta
 * (−1 e +1) não deixa linha. No máximo `HISTORICO_MAX`: as mais velhas saem.
 */
export function registrar(historico: readonly RegistroDaFicha[], novo: RegistroDaFicha): RegistroDaFicha[] {
  let indice = -1
  for (let i = historico.length - 1; i >= 0; i -= 1) {
    if (historico[i].parte === novo.parte && historico[i].chave === novo.chave) {
      indice = i
      break
    }
  }
  const anterior = indice === -1 ? undefined : historico[indice]
  const passou = anterior === undefined ? Infinity : novo.quando - anterior.quando
  if (anterior === undefined || anterior.quem !== novo.quem || passou < 0 || passou >= JANELA_DO_REGISTRO_MS) return [...historico, novo].slice(-HISTORICO_MAX)
  const semAnterior = [...historico.slice(0, indice), ...historico.slice(indice + 1)]
  if (anterior.de === novo.para) return semAnterior
  return [...semAnterior, { ...novo, de: anterior.de }].slice(-HISTORICO_MAX)
}

/**
 * Os ajustes em ordem, cada um pelas regras, e cada valor que MUDOU de
 * verdade no histórico em nome de `quem` (o atual que o máximo empurrou
 * também). Nada mudou = o MESMO personagem.
 */
export function aplicarAjustes(personagem: Personagem, sistema: SistemaDeRpg, ajustes: readonly Ajuste[], quem: string, quando: number): Personagem {
  let atual = personagem
  let historico = personagem.historico
  for (const pedido of ajustes) {
    const ajuste = ajusteSobreOAtual(atual, pedido)
    const depois = aplicarAjuste(atual, sistema, ajuste)
    if (depois === atual) continue
    for (const { parte, chave } of partesMexidas(sistema, atual, ajuste)) {
      const de = valorDaParte(atual, parte, chave)
      const para = valorDaParte(depois, parte, chave)
      if (de !== para) historico = registrar(historico, { quem, parte, chave, rotulo: rotuloDaParte(sistema, atual, parte, chave), de, para, quando })
    }
    atual = depois
  }
  return atual === personagem ? personagem : { ...atual, historico }
}

/**
 * Os ajustes por cima da ficha, sem histórico: a ficha otimista do jogador
 * enquanto a mesa não confirma. Com `de`, a diferença por cima da ficha que
 * chegou (o golpe que entrou no meio aparece na hora: 265 − 10 = 255).
 */
export function comAjustes(personagem: Personagem, sistema: SistemaDeRpg, ajustes: readonly Ajuste[]): Personagem {
  return ajustes.reduce((atual, ajuste) => aplicarAjuste(atual, sistema, ajusteSobreOAtual(atual, ajuste)), personagem)
}

/**
 * Conserto das fichas F1 (bug 5): o ajuste que diz de onde partiu (`de`)
 * vira DIFERENÇA quando o número de agora já não é aquele. O jogador apertou
 * "−" dez vezes (365 → 355) e um golpe de 100 entrou antes de o pedido chegar
 * (HP 265): vale 265 − 10 = 255, e não 355 (que apagaria o golpe). Sem `de`,
 * com o de agora igual a ele, ou cartão (liga e desliga): o valor como veio.
 */
export function ajusteSobreOAtual(personagem: Personagem, ajuste: Ajuste): Ajuste {
  const { de } = ajuste
  if (de === undefined || ajuste.parte === 'cartao') return ajuste
  const agora = valorDaParte(personagem, ajuste.parte, ajuste.chave)
  return agora === de ? ajuste : { parte: ajuste.parte, chave: ajuste.chave, valor: agora + (ajuste.valor - de) }
}

/**
 * Conserto das fichas F1 (bug 5): o clique do jogador como sai da tela, sobre
 * a ficha que ele vê (`mostrado`, a otimista): diz de onde partiu (`de`) e o
 * valor já no limite da parte. O "+" no máximo não muda nada; sem o limite, a
 * fila (que soma o passo de cada clique) guardaria um ganho que a tela nunca
 * mostrou, e um golpe no meio o revelaria. Cartão (liga e desliga) vai como veio.
 */
export function cliqueDaTela(mostrado: Personagem, sistema: SistemaDeRpg, ajuste: Ajuste): Ajuste {
  if (ajuste.parte === 'cartao') return ajuste
  const de = valorDaParte(mostrado, ajuste.parte, ajuste.chave)
  return { parte: ajuste.parte, chave: ajuste.chave, valor: valorDaParte(aplicarAjuste(mostrado, sistema, ajuste), ajuste.parte, ajuste.chave), de }
}

/**
 * O que a pessoa digitou no campo do ajuste, como o valor NOVO:
 *  - "-50" tira 50 (dano) e "+30" soma 30 (cura): sinal na frente é conta;
 *  - "450", sem sinal, é o valor exato (como no Foundry);
 *  - qualquer outra coisa (vazio, "abc", "5-", "1e3", "2.5") = `null`, nada muda.
 * O "−" tipográfico, que teclado de celular às vezes dá, vale como "-".
 */
export function interpretarAjuste(texto: string, atual: number): number | null {
  const casado = /^([+\-−]?)\s*(\d{1,9})$/.exec(texto.trim())
  if (casado === null) return null
  const numero = Number(casado[2])
  if (casado[1] === '+') return atual + numero
  if (casado[1] === '') return numero
  return atual - numero
}

/**
 * O valor exato, com sinal opcional ("+5", "-3", "7"): o campo do
 * MODIFICADOR, onde o sinal é do número e não conta — "+3" no modificador
 * +5 quer dizer +3, e não +8. Torto = `null`.
 */
export function interpretarValor(texto: string): number | null {
  const casado = /^([+\-−]?)\s*(\d{1,9})$/.exec(texto.trim())
  if (casado === null) return null
  const numero = Number(casado[2])
  return casado[1] === '' || casado[1] === '+' ? numero : -numero
}

/** "+5", "-3", "+0": o modificador sempre com sinal, para não se confundir com a base. */
export function comSinal(valor: number): string {
  return valor < 0 ? String(valor) : `+${valor}`
}

/** A conta do total, para quem pede o detalhe: "75 = 60 base +5 mod +10 Forma Híbrida". */
export function textoDaConta(valor: ValorComposto): string {
  const parcelas = [`${valor.base} base`]
  if (valor.modificador !== 0) parcelas.push(`${comSinal(valor.modificador)} mod`)
  for (const cartao of valor.cartoes) parcelas.push(`${comSinal(cartao.delta)} ${cartao.nome}`)
  // A força do NPC (só o mestre vê NPC): "450 = (300 base) x1,5".
  if (valor.forca !== undefined) return `${valor.total} = (${parcelas.join(' ')}) x${String(valor.forca).replace('.', ',')}`
  return `${valor.total} = ${parcelas.join(' ')}`
}

/** Quem o histórico diz que mexeu, quando foi o mestre. */
export const NOME_DO_MESTRE = 'Mestre'

/** O jogador que se chama "Mestre" na mesa não assina como o mestre no histórico. */
export function nomeDoJogadorNoHistorico(nome: string): string {
  return nome.trim().toLocaleLowerCase('pt-BR') === NOME_DO_MESTRE.toLocaleLowerCase('pt-BR') ? `${nome} (jogador)` : nome
}

/** Uma linha do histórico em português: "HP 600 → 590", "Força mod. +5 → +6", "ativou Forma Híbrida". */
export function descreverRegistro(registro: RegistroDaFicha): string {
  const { rotulo, de, para } = registro
  switch (registro.parte) {
    case 'recurso':
    case 'atributo':
      return `${rotulo} ${de} → ${para}`
    case 'maximo':
      return `${rotulo} máx. ${de} → ${para}`
    case 'modRecurso':
      return `${rotulo} máx. mod. ${comSinal(de)} → ${comSinal(para)}`
    case 'modAtributo':
      return `${rotulo} mod. ${comSinal(de)} → ${comSinal(para)}`
    case 'cartao':
      return para === 1 ? `ativou ${rotulo}` : `desativou ${rotulo}`
  }
}

/** O que `quem` mudou nesta ficha na última janela, já juntado: as linhas do aviso do mestre. */
export function linhasDoAviso(historico: readonly RegistroDaFicha[], quem: string): string[] {
  const dele = historico.filter((registro) => registro.quem === quem)
  const ultimo = dele.at(-1)
  if (ultimo === undefined) return []
  return dele.filter((registro) => ultimo.quando - registro.quando < JANELA_DO_REGISTRO_MS).map(descreverRegistro)
}

/** As chaves do rascunho cujo valor não é o da base. */
function chavesMudadas(base: Record<string, number>, rascunho: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(rascunho).filter(([chave, valor]) => base[chave] !== valor))
}

/**
 * O "Salvar" do MESTRE sobre a ficha de AGORA: número que ele não tocou na
 * edição fica como está agora (o jogador tomou dano enquanto o mestre
 * escrevia a descrição), e o histórico, os cartões ligados, a mochila, a
 * bolsa e os documentos não voltam no tempo — a edição não mexe neles. O
 * resto é o rascunho.
 */
export function salvarSobreOAtual(base: Personagem, rascunho: Personagem, atual: Personagem): Personagem {
  const salvo: Personagem = { ...rascunho, cartoesAtivos: atual.cartoesAtivos, historico: atual.historico }
  // CONTAS DOS JOGADORES: o dono muda na tela das contas, não na ficha — vale o de agora.
  if (atual.dono === undefined) delete salvo.dono
  else salvo.dono = atual.dono
  // MOCHILA NA FICHA: muda no jogo (pegar, dar, trocar), não na edição — vale a de agora (a Poção pega com a janela aberta fica),
  // mais as vagas que o "Passar para a mochila" pôs no rascunho.
  const mochila = mochilaSobreAAtual(base, rascunho, atual)
  if (mochila === undefined) delete salvo.mochila
  else salvo.mochila = mochila
  if (atual.moedas === undefined) delete salvo.moedas
  else salvo.moedas = atual.moedas
  // DOCUMENTOS: a lista muda no jogo (ler o papel, o "Dar a…" da página Documentos), não na edição — vale a de agora,
  // senão a janela da ficha aberta desfazia a entrega.
  if (atual.documentos === undefined) delete salvo.documentos
  else salvo.documentos = atual.documentos
  // MUNDO DO LIVRO: força, cenário, nome de entrada e nota mudam no mundo, não na ficha — vale o de agora.
  for (const campo of CAMPOS_DO_MUNDO) {
    if (atual[campo] === undefined) delete salvo[campo]
  }
  if (atual.combate !== undefined) salvo.combate = atual.combate
  if (atual.soCenario !== undefined) salvo.soCenario = atual.soCenario
  if (atual.nomeDoJogador !== undefined) salvo.nomeDoJogador = atual.nomeDoJogador
  if (atual.notaDoMestre !== undefined) salvo.notaDoMestre = atual.notaDoMestre
  for (const campo of CAMPOS_NUMERICOS) salvo[campo] = { ...atual[campo], ...chavesMudadas(base[campo], rascunho[campo]) }
  // DRAGON BALL: só os campos que o mestre mudou; a transformação ligada e o PK bloqueado de agora ficam.
  const dbt = dbtSobreOAtual(base.dbt, rascunho.dbt, atual.dbt)
  if (dbt === undefined) delete salvo.dbt
  else salvo.dbt = dbt
  salvo.abas = propostasSobreOAtual(base, rascunho, atual, salvo.abas)
  return salvo
}

/**
 * A mochila do Salvar do mestre: a de AGORA (o que entrou e saiu com a janela
 * aberta fica como está) mais as vagas que o RASCUNHO ganhou nesta edição — o
 * "Passar para a mochila" — e que a de agora ainda não tem. Sem as do
 * rascunho, o Salvar tirava os cartões da aba e as vagas não chegavam à
 * mochila: o item sumia (conserto de 16/11/2026). A edição não tira vaga, então
 * só o que é novo desde a `base` conta.
 */
function mochilaSobreAAtual(base: Personagem, rascunho: Personagem, atual: Personagem): CarriedItem[] | undefined {
  const novas = vagasNovasDaEdicao(base, rascunho, atual.mochila)
  return novas.length === 0 ? atual.mochila : [...(atual.mochila ?? []), ...novas]
}

/**
 * As vagas que o RASCUNHO ganhou nesta edição (o "Passar para a mochila") e
 * que a mochila de AGORA do dono (`deAgora`: a da ficha, ou a do boneco antes
 * da migração) ainda não tem, pelo id. A regra de `mochilaSobreAAtual`, à
 * parte para quem leva as vagas ao boneco e para a grade da edição.
 */
export function vagasNovasDaEdicao(base: Personagem, rascunho: Personagem, deAgora: readonly CarriedItem[] | undefined): CarriedItem[] {
  const idsDaBase = new Set((base.mochila ?? []).map((vaga) => vaga.id))
  const idsDeAgora = new Set((deAgora ?? []).map((vaga) => vaga.id))
  return (rascunho.mochila ?? []).filter((vaga) => !idsDaBase.has(vaga.id) && !idsDeAgora.has(vaga.id))
}

const MOCHILA_VAZIA: readonly CarriedItem[] = []

/**
 * O que o Salvar vai deixar na mochila do dono: a de AGORA (o item que chegou
 * por outro caminho com a janela aberta, o pego do pino, o dado pelo Acervo)
 * mais as vagas novas do rascunho. É o que a grade da edição mostra: sem isso,
 * o item que chegou depois só aparecia depois do Salvar (pedido de 16/11/2026).
 */
export function mochilaDoSalvar(base: Personagem, rascunho: Personagem, deAgora: readonly CarriedItem[] | undefined): readonly CarriedItem[] {
  const novas = vagasNovasDaEdicao(base, rascunho, deAgora)
  return novas.length === 0 ? (deAgora ?? MOCHILA_VAZIA) : [...(deAgora ?? MOCHILA_VAZIA), ...novas]
}

/** A proposta de mecânica de cada cartão, pelo id, subcartões juntos. */
function propostasDe(abas: Record<string, CartaoDaFicha[]>): Map<string, string> {
  const propostas = new Map<string, string>()
  const visitar = (cartao: CartaoDaFicha): void => {
    if (cartao.mecanicaProposta !== undefined) propostas.set(cartao.id, JSON.stringify(cartao.mecanicaProposta))
    cartao.subcartoes.forEach(visitar)
  }
  for (const cartoes of Object.values(abas)) cartoes.forEach(visitar)
  return propostas
}

/**
 * CONSTRUTOR DE MECÂNICAS C2: a proposta que o dono mandou com a janela do
 * mestre aberta não some no Salvar dele. Cartão em que o mestre não mexeu na
 * proposta (nem aceitou nem recusou) fica com a proposta de AGORA.
 */
function propostasSobreOAtual(base: Personagem, rascunho: Personagem, atual: Personagem, abas: Record<string, CartaoDaFicha[]>): Record<string, CartaoDaFicha[]> {
  const deAgora = propostasDe(atual.abas)
  const daBase = propostasDe(base.abas)
  const doMestre = propostasDe(rascunho.abas)
  if (deAgora.size === 0 && daBase.size === 0) return abas
  const ajustar = (cartao: CartaoDaFicha): CartaoDaFicha => {
    const subcartoes = cartao.subcartoes.map(ajustar)
    const comSubs = subcartoes.every((sub, i) => sub === cartao.subcartoes[i]) ? cartao : { ...cartao, subcartoes }
    if (daBase.get(cartao.id) !== doMestre.get(cartao.id)) return comSubs
    const agora = deAgora.get(cartao.id)
    if (agora === doMestre.get(cartao.id)) return comSubs
    const { mecanicaProposta: _velha, ...semProposta } = comSubs
    if (agora === undefined) return semProposta
    const proposta: unknown = JSON.parse(agora)
    return typeof proposta === 'object' && proposta !== null && !Array.isArray(proposta) ? { ...semProposta, mecanicaProposta: { ...proposta } } : semProposta
  }
  return Object.fromEntries(Object.entries(abas).map(([abaId, cartoes]) => [abaId, cartoes.map(ajustar)]))
}

/** A ficha Dragon Ball do Salvar do mestre: sem rascunho, a de agora; sem a de agora, a do rascunho. */
function dbtSobreOAtual(base: FichaDBT | undefined, rascunho: FichaDBT | undefined, atual: FichaDBT | undefined): FichaDBT | undefined {
  if (rascunho === undefined) return atual
  if (atual === undefined) return rascunho
  const campos = camposDBTMudados(base, rascunho)
  return campos === undefined ? atual : aplicarCamposDBT(atual, campos)
}
