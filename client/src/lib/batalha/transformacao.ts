import { alcanceDaForma, aplicarAjuste, aplicarAjustes, atributoComposto, cartoesQueLigam, maximoComposto, partesDoDanoDaForma, temMaximo, type Ajuste } from '../ajusteDaFicha'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { MOTIVO_DO_OVERLOAD_USADO, motivoDaAcao, motivoDoCustoAcimaDoMaximo, type AcoesDaVez, type MovimentoDaForma } from './acoes'
import { NUMEROS_DA_FORMA_MAX, type AcaoDaForma, type CombateDoPersonagem, type FormaNaBatalha, type ModDoSelo, type NumeroDaForma, type SeloDaBatalha, type SeloDoGolpe } from './combate'
import { normalizar } from './formula'
import { alvoDoMaximo, recursoDoAlvoDoMaximo } from './selos'
import { CAMPO_DA_ACAO, CAMPO_DO_CUSTO, ehOverload, lerAcao, lerCusto, tecnicaPorId } from './leituraDaFicha'
import { pecasDoCartao } from './mecanica/leitura'
import { mecanicaDoCartao, partesEmOrdem, sobeDeParte, usosContamOAdicional, vezesDaForma, type FormaAMao } from './mecanicasAMao'
import { mesmaReferencia, type ContextoDosRequisitos, type QuemUsaNoContexto } from './requisitos/contexto'
import { motivoDosRequisitosNoMenu } from './requisitos/portao'
import { enquantoVale } from './requisitos/soSe'
import type { ControleDaForma, EfeitoDaForma, FimDaForma } from './mecanica/pecas'
import type { TipoDeAura } from '../auras'
import type { Token } from '../../types/map'
import { recursoDoCusto, recursoDoEscudo } from '../vidaDaFicha'
import type { Referencia } from './requisitos/modelo'
import { blocoDoCartao, motivoDaOrdem, motivoDoSoLigaPor, subidaDaParte, MOTIVO_FORMA_DESLIGADA, MOTIVO_ULTIMA_PARTE } from './requisitos/partes'

/**
 * TRANSFORMAÇÃO NA BATALHA, F3 fatia T (seção 3.2 de
 * docs/planos/batalha-one-piece-f3-plano.md; decisão 16 e respostas Q1 a Q3):
 * a tira Transformação do menu da vez. Ativar liga o cartão, gasta a ação do
 * campo Ação (vazio = Completa) e o ATUAL de cada recurso com atual e máximo
 * ganha a diferença do máximo (Q1: HP e SP). Desfazer a forma é ação livre.
 * Ligar pela FICHA no meio da batalha continua manual (Q2). Conserto das
 * fichas F1 (troca a Q3): ao encerrar, TODAS as formas ligadas desligam
 * sozinhas (`desfazerFormasNoFim`).
 *
 * Puro: sem store, sem rede.
 */

/**
 * R2 (lote de 01/11): o campo Grupo. Formas do MESMO grupo se trocam (ligar
 * a Parte 2 desliga a Parte 1 e fica só com os modificadores da 2); grupos
 * diferentes, ou sem grupo, acumulam como antes.
 */
export const CAMPO_DO_GRUPO = 'grupo'
/**
 * R6 (lote de 01/11, os modos Lunarianos Ignição e Resiliente): os campos da
 * forma que mexem na batalha enquanto ela está ligada. Texto livre, lido com
 * folga: "Dano recebido" = "-20%"; "Deslocamento" = "+2" e/ou "máx 6";
 * "Ataques extras" = "1" (por rodada, ao usar Atacar); "Usos por batalha" =
 * "2". A Ação "Livre" liga e desliga sem gastar ação.
 */
export const CAMPO_DO_DANO_RECEBIDO = 'danoRecebido'
export const CAMPO_DO_DESLOCAMENTO = 'deslocamento'
export const CAMPO_DOS_ATAQUES_EXTRAS = 'ataquesExtras'
export const CAMPO_DOS_USOS = 'usos'
/** Teto do que o texto pode pedir (texto torto não vira 1000 ataques). */
const NUMERO_DO_CAMPO_MAX = 99

/** O primeiro inteiro do campo, de 1 ao teto; ausente ou torto, `null`. */
function inteiroDoCampo(cartao: Pick<CartaoDaFicha, 'campos'>, campo: string): number | null {
  const achado = /\d+/.exec(cartao.campos[campo] ?? '')
  const numero = achado === null ? Number.NaN : Number.parseInt(achado[0], 10)
  return Number.isInteger(numero) && numero >= 1 && numero <= NUMERO_DO_CAMPO_MAX ? numero : null
}

// ─── Rework das habilidades (PLANO.md D5 e D10, E5): a forma montada (a peça Transformação) ───

/** O cartão que as leituras da forma recebem: o de texto basta; com `id` e `mecanica`, a forma montada vale antes. */
type CartaoDaForma = Pick<CartaoDaFicha, 'campos'> & Partial<Pick<CartaoDaFicha, 'id' | 'mecanica'>>

/**
 * A forma montada: o que a peça Transformação dá (`MecanicaAMao.forma`, traduzida em `mecanica/leitura.ts`)
 * e o que a mecânica diz da forma. `acao`: a Overload de transformação liga como Livre, no começo da vez, e
 * já age na mesma vez (decisão do protótipo); as outras ligam com a Ação da mecânica ("perguntar" =
 * Completa, como o campo vazio). `null` = forma de texto: segue pelo ramo de hoje.
 */
export interface FormaMontada {
  forma: FormaAMao
  overload: boolean
  usosPorBatalha: number | null
  acao: AcaoDaForma
}

export function formaMontada(cartao: CartaoDaForma): FormaMontada | null {
  if (cartao.id === undefined || cartao.mecanica === undefined) return null
  const chave = { id: cartao.id, mecanica: cartao.mecanica }
  const pecas = pecasDoCartao(chave)
  const forma = pecas === null ? undefined : mecanicaDoCartao(chave)?.forma
  if (pecas === null || forma === undefined) return null
  const overload = pecas.limite.overload === true
  const { acao } = pecas
  return {
    forma,
    overload,
    usosPorBatalha: pecas.limite.usosPorBatalha ?? null,
    acao: overload ? 'livre' : acao === 'simples' || acao === 'bonus' || acao === 'livre' ? acao : 'completa',
  }
}

/** A forma é Overload (1 por batalha): a montada pela mecânica; a de texto pelo Ação, Tempo ou extra "Overload" (`ehOverload`). */
export function formaEhOverload(cartao: CartaoDaFicha): boolean {
  const montada = formaMontada(cartao)
  return montada === null ? ehOverload(cartao) : montada.overload
}

/** D10: as ações Simples a mais em cada vez do dono com a forma ligada (`AcoesExtras.daForma`); 0 = nenhuma (a de texto: o "Ataques extras" de sempre). */
export function acoesAMaisDaForma(cartao: CartaoDaForma): number {
  return formaMontada(cartao)?.forma.acoesAMais ?? 0
}

/** D10: a Fadiga que a forma montada deixa no dono quando acaba; `null` = nenhuma. A forma montada nunca deixa o cansaço antigo do Overload. */
export function fadigaDaForma(cartao: CartaoDaForma): SeloDoGolpe | null {
  return formaMontada(cartao)?.forma.fadiga ?? null
}

/**
 * Transformações (M1, D1): os mods da Fadiga que tira `porcento`% de TODOS os atributos do sistema, com os números da ficha
 * `semAForma` (a ficha depois do desfazer, sem os bônus da forma), para baixo, como a queda em % fixada (`quedaFixada`).
 * Atributo em 0 ou abaixo fica de fora. HP e SP atuais não entram.
 */
export function modsDaFadigaEmPorcento(semAForma: Personagem, sistema: SistemaDeRpg, porcento: number): ModDoSelo[] {
  return sistema.atributos.flatMap((atributo) => {
    const tira = Math.trunc((Math.max(0, atributoComposto(semAForma, atributo.id).total) * porcento) / 100)
    return tira === 0 ? [] : [{ alvo: atributo.id, delta: -tira }]
  })
}

/**
 * M2b (D1): a queda do máximo de HP e de SP da Fadiga com "também o máximo": `porcento`% do máximo da ficha `semAForma`,
 * para baixo, como os atributos. Recurso que o sistema não tem (ou sem máximo) fica de fora.
 */
export function modsDaFadigaNosMaximos(semAForma: Personagem, sistema: SistemaDeRpg, porcento: number): ModDoSelo[] {
  return (['hp', 'sp'] as const).flatMap((qual) => {
    const recurso = recursoDoCusto(sistema, qual)
    if (recurso === null || !temMaximo(sistema, recurso.id)) return []
    const tira = Math.trunc((maximoComposto(semAForma, recurso.id).total * porcento) / 100)
    return tira <= 0 ? [] : [{ alvo: alvoDoMaximo(recurso.id), delta: -tira }]
  })
}

/** Quanto os selos tiram do máximo de cada recurso de cada personagem (chave `personagemId|recursoId`). */
function quedasDosMaximos(selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'mods'>[], donoDoToken: ReadonlyMap<string, string>): Map<string, number> {
  const quedas = new Map<string, number>()
  for (const selo of selos) {
    const personagemId = donoDoToken.get(selo.tokenId)
    if (personagemId === undefined) continue
    for (const mod of selo.mods ?? []) {
      const recursoId = recursoDoAlvoDoMaximo(mod.alvo)
      if (recursoId === null) continue
      const chave = `${personagemId}|${recursoId}`
      quedas.set(chave, (quedas.get(chave) ?? 0) + mod.delta)
    }
  }
  return quedas
}

/** O pedaço dos turnos que `mudancasDosMaximos` lê. */
export interface SelosECartas {
  selos?: readonly Pick<SeloDaBatalha, 'tokenId' | 'mods'>[]
  cartas: readonly { tokenId: string; personagemId: string | null }[]
}

/** Uma mudança do modificador de máximo de um recurso na ficha: `delta` < 0 tira (selo entrou), > 0 devolve (selo saiu). */
export interface MudancaDoMaximo {
  personagemId: string
  recursoId: string
  delta: number
}

/**
 * M2b (D1): o que muda no máximo das fichas entre dois estados da batalha (`undefined` = sem batalha). O máximo vem só da
 * ficha (`maximoComposto`), então a queda entra no modificador do recurso enquanto o selo existe e sai quando ele sai, por
 * qualquer caminho (os turnos acabam, o mestre tira, o Desfazer, o Encerrar). Sem selo de máximo dos dois lados = nada, e
 * a conta nem roda.
 */
export function mudancasDosMaximos(antes: SelosECartas | undefined, depois: SelosECartas | undefined): MudancaDoMaximo[] {
  if (antes?.selos === depois?.selos) return []
  const comMaximo = (turnos: SelosECartas | undefined): boolean => (turnos?.selos ?? []).some((selo) => (selo.mods ?? []).some((mod) => recursoDoAlvoDoMaximo(mod.alvo) !== null))
  if (!comMaximo(antes) && !comMaximo(depois)) return []
  const donoDoToken = new Map<string, string>()
  for (const carta of [...(antes?.cartas ?? []), ...(depois?.cartas ?? [])]) if (carta.personagemId !== null && !donoDoToken.has(carta.tokenId)) donoDoToken.set(carta.tokenId, carta.personagemId)
  const quedasAntes = quedasDosMaximos(antes?.selos ?? [], donoDoToken)
  const quedasDepois = quedasDosMaximos(depois?.selos ?? [], donoDoToken)
  const mudancas: MudancaDoMaximo[] = []
  for (const chave of new Set([...quedasAntes.keys(), ...quedasDepois.keys()])) {
    const delta = (quedasDepois.get(chave) ?? 0) - (quedasAntes.get(chave) ?? 0)
    const [personagemId, recursoId] = chave.split('|')
    if (delta !== 0 && personagemId !== undefined && recursoId !== undefined) mudancas.push({ personagemId, recursoId, delta })
  }
  return mudancas
}

/** M2b (D1): a ficha com a mudança do máximo; o atual acima do novo máximo é cortado (`aplicarAjustes`) e não volta. */
export function comAMudancaDoMaximo(personagem: Personagem, sistema: SistemaDeRpg, mudanca: Pick<MudancaDoMaximo, 'recursoId' | 'delta'>): Personagem {
  const valor = numeroDaFicha(personagem.modificadoresDosRecursos, mudanca.recursoId) + mudanca.delta
  return aplicarAjuste(personagem, sistema, { parte: 'modRecurso', chave: mudanca.recursoId, valor })
}

/** M1 (D12): o motivo do Desfazer recusado na forma "não deixa desligar antes do fim da batalha"; `null` = desliga. */
export function motivoDaFormaTravada(cartao: CartaoDaForma, nome: string): string | null {
  return formaMontada(cartao)?.forma.travada === true ? `${nome} só desliga no fim da batalha` : null
}

/** R6: a forma liga e desliga sem gastar ação (Ação "Livre"). E5: a montada, pela ação da forma (a Overload de transformação é Livre). */
export function formaLivre(cartao: CartaoDaForma): boolean {
  const montada = formaMontada(cartao)
  if (montada !== null) return montada.acao === 'livre'
  return normalizar(cartao.campos[CAMPO_DA_ACAO] ?? '').trim().startsWith('livre')
}

/**
 * R6: quantas vezes a forma liga numa batalha; `null` = sem limite. F2
 * (fatia D, Ignição): na forma da tabela os Usos são dos ataques adicionais
 * (`adicionaisPorBatalha`), e ela liga quantas vezes quiser. E5: a montada
 * pelos usos por batalha da mecânica (`limite.usosPorBatalha`).
 */
export function usosDaForma(cartao: Pick<CartaoDaFicha, 'id' | 'campos'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>): number | null {
  const montada = formaMontada(cartao)
  if (montada !== null) return montada.usosPorBatalha
  return usosContamOAdicional(cartao) ? null : inteiroDoCampo(cartao, CAMPO_DOS_USOS)
}

/** F2 (fatia D, Ignição): os ataques adicionais que a forma dá na batalha INTEIRA (trocar de forma não renova); `null` = sem teto na batalha. */
export function adicionaisPorBatalha(cartao: Pick<CartaoDaFicha, 'id' | 'campos'>): number | null {
  return usosContamOAdicional(cartao) ? inteiroDoCampo(cartao, CAMPO_DOS_USOS) : null
}

/**
 * R6: a forma de "Usos por batalha" que já ligou todas as vezes, com a frase;
 * `null` = ainda pode (ou não tem limite). `usados` = `combate.usos` do
 * personagem. O host recusa com a mesma frase (`golpe.ts`); a tela apaga o Ativar.
 */
export function motivoDosUsosDaForma(cartao: Pick<CartaoDaFicha, 'id' | 'campos'>, usados: Readonly<Record<string, number>> | undefined): string | null {
  const usos = usosDaForma(cartao)
  return usos !== null && (usados?.[cartao.id] ?? 0) >= usos ? `Já usou as ${usos} vezes desta batalha` : null
}

export interface EfeitosDasFormas {
  /** Quanto do dano recebido sai (20 = -20%), de 0 a 100. */
  reducaoDoDano: number
  /** O nome da forma dessa redução ("Resiliente"), para o registro; `null` = nenhuma reduz. */
  formaDaReducao: string | null
  /** Casas a mais de deslocamento (a maior vale, não somam); `null` = nenhuma. */
  deslocamentoAMais: number | null
  /** Teto do deslocamento da vez inteira (o menor vale); `null` = sem teto. */
  deslocamentoMax: number | null
  /** Ataques a mais por rodada ao usar Atacar (o maior vale). */
  ataquesExtras: number
  /** F2 (fatia D, Ignição): a forma ligada que conta os adicionais na batalha (os usados ficam em `combate.usos[cartaoId]`); `null` = sem teto. */
  adicionaisNaBatalha: { cartaoId: string; teto: number } | null
}

/** R6: o que as formas ligadas do personagem fazem na batalha agora. Nenhuma: tudo zerado. */
export function efeitosDasFormasLigadas(personagem: Personagem, sistema: SistemaDeRpg): EfeitosDasFormas {
  const efeitos: EfeitosDasFormas = { reducaoDoDano: 0, formaDaReducao: null, deslocamentoAMais: null, deslocamentoMax: null, ataquesExtras: 0, adicionaisNaBatalha: null }
  for (const cartao of cartoesQueLigam(personagem, sistema)) {
    if (!personagem.cartoesAtivos.includes(cartao.id)) continue
    const porcento = reducaoDaForma(cartao) ?? 0
    if (porcento > efeitos.reducaoDoDano) {
      efeitos.reducaoDoDano = porcento
      efeitos.formaDaReducao = cartao.nome.trim() || 'forma'
    }
    const { aMais, max } = deslocamentoDaForma(cartao)
    if (aMais !== null) efeitos.deslocamentoAMais = Math.max(efeitos.deslocamentoAMais ?? 0, aMais)
    if (max !== null) efeitos.deslocamentoMax = Math.min(efeitos.deslocamentoMax ?? NUMERO_DO_CAMPO_MAX, max)
    efeitos.ataquesExtras = Math.max(efeitos.ataquesExtras, ataquesExtrasDaForma(cartao) ?? 0)
    const teto = adicionaisPorBatalha(cartao)
    if (teto !== null && efeitos.adicionaisNaBatalha === null) efeitos.adicionaisNaBatalha = { cartaoId: cartao.id, teto }
  }
  return efeitos
}

/**
 * R6: o Dano recebido de UMA forma ("-20%" = 20), no teto de 100; `null` = a ficha não diz. E5: a montada
 * pela peça (-10 = leva 10% a menos) quando ela corta; sem corte na peça, o campo de texto de antes vale.
 */
export function reducaoDaForma(cartao: CartaoDaForma): number | null {
  // Uma coisa, um lugar: na forma montada vale só a peça (o campo de texto sai dela ao gravar, D5).
  const montada = formaMontada(cartao)
  if (montada !== null) return montada.forma.danoRecebido < 0 ? Math.min(100, -montada.forma.danoRecebido) : null
  const reducao = /-\s*(\d+)\s*%/.exec(cartao.campos[CAMPO_DO_DANO_RECEBIDO] ?? '')
  return reducao === null ? null : Math.min(100, Number.parseInt(reducao[1] ?? '0', 10))
}

/** R6: o campo Deslocamento de UMA forma ("+2", "máx 6"), no teto do campo; cada parte `null` = a ficha não diz. E5: a peça vale onde diz um número. */
export function deslocamentoDaForma(cartao: CartaoDaForma): { aMais: number | null; max: number | null } {
  const montada = formaMontada(cartao)
  if (montada === null) return deslocamentoDoTexto(cartao)
  // Na forma montada vale só a peça (o campo de texto sai dela ao gravar, D5).
  const { deslocamento, deslocamentoMax } = montada.forma
  return {
    aMais: deslocamento > 0 ? Math.min(NUMERO_DO_CAMPO_MAX, deslocamento) : null,
    max: deslocamentoMax > 0 ? Math.min(NUMERO_DO_CAMPO_MAX, deslocamentoMax) : null,
  }
}

function deslocamentoDoTexto(cartao: Pick<CartaoDaFicha, 'campos'>): { aMais: number | null; max: number | null } {
  const deslocamento = normalizar(cartao.campos[CAMPO_DO_DESLOCAMENTO] ?? '')
  const aMais = /\+\s*(\d+)/.exec(deslocamento)
  const teto = /max\w*\s*(\d+)/.exec(deslocamento)
  return {
    aMais: aMais === null ? null : Math.min(NUMERO_DO_CAMPO_MAX, Number.parseInt(aMais[1] ?? '0', 10)),
    max: teto === null ? null : Math.min(NUMERO_DO_CAMPO_MAX, Number.parseInt(teto[1] ?? '0', 10)),
  }
}

/** R6: os ataques a mais por rodada ao usar Atacar de UMA forma (Ignição: 1); `null` = a ficha não diz. */
export function ataquesExtrasDaForma(cartao: CartaoDaForma): number | null {
  // A forma montada dá as ações a mais pela peça (`acoesAMaisDaForma`); o campo de texto (escrito dela) somaria de novo.
  if (formaMontada(cartao) !== null) return null
  return inteiroDoCampo(cartao, CAMPO_DOS_ATAQUES_EXTRAS)
}

/**
 * Conserto das fichas F0c (A Caçada Começa como forma): o campo Duração. O
 * primeiro número é quantas vezes do dono a forma dura DEPOIS da vez em que
 * ligou ("5 turnos" = 5 vezes do Alexei, respostas-do-grilling.md); no fim da
 * última ela desliga sozinha (`fimDaVezDasMecanicas`, batalhaFabrica.ts).
 */
export const CAMPO_DA_DURACAO = 'duracao'

/**
 * As vezes que a forma dura: o campo Duração; sem ele, a linha do cartão (`vezesDaForma`: a tabela à mão,
 * ou o "dura N vezes" da peça Transformação, D4: pelo cartão); `null` = até alguém desfazer.
 */
export function duracaoDaForma(cartao: Pick<CartaoDaFicha, 'id' | 'campos'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>): number | null {
  const chave = cartao.mecanica === undefined ? cartao.id : { id: cartao.id, mecanica: cartao.mecanica }
  // Na forma montada vale só a peça: o campo Duração sai dela ao gravar (D5), e o de antes não manda mais.
  if (formaMontada(cartao) !== null) return vezesDaForma(chave)
  return inteiroDoCampo(cartao, CAMPO_DA_DURACAO) ?? vezesDaForma(chave)
}

/** R6: o dano que chega com a redução das formas (Resiliente: -20%), arredondado. */
export function danoComAReducao(dano: number, reducaoDoDano: number): number {
  return reducaoDoDano <= 0 ? dano : Math.max(0, Math.round((dano * (100 - reducaoDoDano)) / 100))
}

/**
 * R6: o que as formas ligadas mudam na vez de quem age (`acoesDaVez`): o
 * deslocamento e o ataque adicional, com os já feitos na `rodada`. O mesmo
 * no mestre (`acoesDaCarta`) e no recorte do jogador.
 */
export function formaNaVez(personagem: Personagem, sistema: SistemaDeRpg, combate: (Pick<CombateDoPersonagem, 'ataquesExtras'> & Partial<Pick<CombateDoPersonagem, 'usos'>>) | undefined, rodada: number): MovimentoDaForma {
  const efeitos = efeitosDasFormasLigadas(personagem, sistema)
  const vez: MovimentoDaForma = { aMais: efeitos.deslocamentoAMais, max: efeitos.deslocamentoMax }
  if (efeitos.ataquesExtras <= 0) return vez
  const usados = combate?.ataquesExtras?.rodada === rodada ? combate.ataquesExtras.usados : 0
  // F2 (fatia D, Ignição): o que sobra dos adicionais da batalha limita os da rodada (os 2 acabaram = nenhum, mesmo trocando de forma).
  const teto = efeitos.adicionaisNaBatalha
  const restam = teto === null ? efeitos.ataquesExtras : Math.max(0, teto.teto - (combate?.usos?.[teto.cartaoId] ?? 0))
  const total = Math.min(efeitos.ataquesExtras, usados + restam)
  if (total > 0) vez.ataquesExtras = { total, usados }
  return vez
}

/**
 * R6: o combate depois do ataque adicional da forma: +1 nesta `rodada` (outra
 * rodada recomeça do 1). F2 (fatia D): `formaDoTeto` = a forma que conta os
 * adicionais da batalha (Ignição): +1 nos usos dela.
 */
export function comAtaqueExtra(combate: CombateDoPersonagem, rodada: number, formaDoTeto?: string): CombateDoPersonagem {
  const usados = combate.ataquesExtras?.rodada === rodada ? combate.ataquesExtras.usados : 0
  const depois: CombateDoPersonagem = { ...combate, ataquesExtras: { rodada, usados: usados + 1 } }
  return formaDoTeto === undefined ? depois : { ...depois, usos: { ...depois.usos, [formaDoTeto]: (depois.usos[formaDoTeto] ?? 0) + 1 } }
}
/** C6 (lote de 01/11): o que é preciso para transformar ("Vida abaixo de 50%"). Só mostra: o app não confere. */
export const CAMPO_DO_REQUISITO = 'requisito'

/** O grupo como a ficha o escreve, aparado; vazio ou "-" = sem grupo (`null`). E5: o da peça Transformação vence. */
export function grupoDaForma(cartao: CartaoDaForma): string | null {
  const daPeca = formaMontada(cartao)?.forma.grupo
  if (daPeca !== undefined) return daPeca
  const texto = (cartao.campos[CAMPO_DO_GRUPO] ?? '').trim()
  return texto.length === 0 || texto === '-' ? null : texto
}

/** O requisito como a ficha o escreve, aparado; vazio ou "-" = nenhum (`null`). */
export function requisitoDaForma(cartao: Pick<CartaoDaFicha, 'campos'>): string | null {
  const texto = (cartao.campos[CAMPO_DO_REQUISITO] ?? '').trim()
  return texto.length === 0 || texto === '-' ? null : texto
}

/** As formas LIGADAS do mesmo grupo de `cartao` (sem ele): as que Ativar desliga. Sem grupo = nenhuma. Grupo comparado sem caixa nem acento. */
export function formasQueTroca(personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha): CartaoDaFicha[] {
  const grupo = grupoDaForma(cartao)
  if (grupo === null) return []
  const chave = normalizar(grupo)
  return cartoesQueLigam(personagem, sistema).filter((outra) => {
    if (outra.id === cartao.id || !personagem.cartoesAtivos.includes(outra.id)) return false
    const dela = grupoDaForma(outra)
    return dela !== null && normalizar(dela) === chave
  })
}

export interface FormaNoMenu {
  cartao: CartaoDaFicha
  ligada: boolean
  /** R2: o grupo da forma ("Lunariano"); `null` = sem grupo (acumula com tudo). */
  grupo: string | null
  /** R2: os nomes das formas ligadas do mesmo grupo que Ativar desliga ("troca com Forma Híbrida Parte 1"). */
  troca: string[]
  /** C6: o que é preciso para transformar, como a ficha escreve; `null` = a ficha não diz. */
  requisito: string | null
  /** O campo Ação; vazio ou ilegível = "completa". */
  acaoDaFicha: AcaoDaForma
  imagem: string | null
  /** A prévia do que muda (modificadores, máximos, atual). Vazia na forma já ligada. */
  numeros: NumeroDaForma[]
  /** Nomes dos subcartões (entram nas Habilidades quando ligada: já é a F2). */
  tecnicas: string[]
  /** Apagada com a ação DA FICHA e por quê; `null` = pode. O seletor relê com `motivoDaForma`. */
  motivo: string | null
  /** R6: os "Usos por batalha" acabaram (`motivoDosUsosDaForma`); ausente ou `null` = ainda pode. Vale também na forma Livre. */
  motivoDosUsos?: string | null
  /**
   * Transformações, Fechamento da rodada 2 (pendência 29): o que apaga o Ativar com QUALQUER ação, como o host recusa (o
   * Overload já usado, o "só liga por", a ordem das Partes, o custo acima do máximo e o "Para ligar" que falta, como a
   * Concentração da Carregada). Ausente ou `null` = nada disso.
   */
  motivoDaFicha?: string | null
}

/**
 * A ação que o campo Ação da forma diz: Simples, Bônus, Livre ("Livre" liga
 * sem gastar); o resto (vazio, ilegível) = Completa. S4: na mesa quem se
 * transforma escolhe na hora (a tela não marca nada); isto é só o que a ficha
 * diz, para o duelo do Lobby (onde o cliente não escolhe) e para a dica.
 */
export function acaoDaForma(cartao: CartaoDaFicha): AcaoDaForma {
  // E5: a forma montada liga com a ação dela (a Overload de transformação, Livre).
  const montada = formaMontada(cartao)
  if (montada !== null) return montada.acao
  if (formaLivre(cartao)) return 'livre'
  const { acao } = lerAcao(cartao.campos[CAMPO_DA_ACAO] ?? '')
  return acao === 'simples' || acao === 'bonus' ? acao : 'completa'
}

/**
 * L5c do laboratório (GAT): o cartão de forma pelo nome que o gatilho escreve ("só a técnica Pedra"), sem caixa e sem os
 * espaços das pontas, como o "só a técnica X" da ação fora da vez compara. `null` = a ficha não tem forma com esse nome.
 */
export function formaPeloNome(personagem: Personagem, sistema: SistemaDeRpg, nome: string): CartaoDaFicha | null {
  const procurado = nome.trim().toLocaleLowerCase('pt-BR')
  if (procurado === '') return null
  return cartoesQueLigam(personagem, sistema).find((cartao) => cartao.nome.trim().toLocaleLowerCase('pt-BR') === procurado) ?? null
}

/** O cartão de forma (aba que liga) pelo id; `null` = não é forma desta ficha. */
export function formaDaFicha(personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string): CartaoDaFicha | null {
  return cartoesQueLigam(personagem, sistema).find((cartao) => cartao.id === cartaoId) ?? null
}

/**
 * Por que Ativar está apagado com a ação ESCOLHIDA na tela, ou `null`.
 * Forma ligada: nada a ativar (Desfazer é ação livre, sempre pode). `acoes`
 * null = sem a conta da vez (o mestre fora da vez): não apaga.
 */
export function motivoDaForma(forma: Pick<FormaNoMenu, 'ligada'>, acao: AcaoDaForma, acoes: AcoesDaVez | null): string | null {
  if (forma.ligada) return null
  return acoes === null ? null : motivoDaAcao(acoes, acao)
}

/**
 * Conserto das fichas F1 (resposta do Jimboy, valendo para forma): o Custo da
 * forma acima do MÁXIMO do recurso a deixa bloqueada com o motivo ("Precisa
 * de 200 SP (o máximo é 120)"). `null` = cabe, ou a forma não tem custo.
 */
export function motivoDoCustoDaForma(cartao: Pick<CartaoDaFicha, 'campos'>, personagem: Personagem, sistema: SistemaDeRpg): string | null {
  return motivoDoCustoAcimaDoMaximo(lerCusto(cartao.campos[CAMPO_DO_CUSTO] ?? '', personagem), personagem, sistema)
}

/**
 * As formas da ficha para a tira Transformação, com a prévia de cada uma
 * desligada. `combate` = o do personagem nesta batalha: os "Usos por
 * batalha" e o Overload já usado (1 por batalha) apagam o Ativar, com a
 * mesma frase que o host usa ao recusar (`podeAgir`).
 */
export function formasNoMenu(
  personagem: Personagem,
  sistema: SistemaDeRpg,
  acoes: AcoesDaVez | null,
  combate?: Pick<CombateDoPersonagem, 'usos' | 'overload'>,
  /** O retrato do menu (as cargas, a vida): o "Para ligar" que FALTA apaga o Ativar. Ausente = não confere (o robô, como antes). */
  requisitos?: ContextoDosRequisitos,
): FormaNoMenu[] {
  return cartoesQueLigam(personagem, sistema).map((cartao) => {
    const ligada = personagem.cartoesAtivos.includes(cartao.id)
    const motivoDosUsos = ligada ? null : motivoDosUsosDaForma(cartao, combate?.usos)
    // F2 (fatia E): a Forma Híbrida liga em ordem (a mesma frase que o host usa ao recusar).
    // REQUISITOS D (I2): a forma que só liga por uma técnica fica cinza no Ativar ("Só liga com o Grito").
    const motivoDaFicha = ligada
      ? null
      : formaEhOverload(cartao) && combate?.overload === true
        ? MOTIVO_DO_OVERLOAD_USADO
        : (motivoDoSoLigaPor(blocoDoCartao(cartao)) ?? motivoDaOrdemDasPartes(personagem, sistema, cartao) ?? motivoDoCustoDaForma(cartao, personagem, sistema) ?? motivoDosRequisitosNoMenu(cartao.requisitos, 'usar', requisitos))
    const acaoDaFicha = acaoDaForma(cartao)
    // A prévia é a própria ativação feita no ar (o histórico e o relógio não importam aqui).
    const previa = ligada ? null : ativarForma(personagem, sistema, cartao.id, '', 0)
    return {
      cartao,
      ligada,
      grupo: grupoDaForma(cartao),
      troca: ligada ? [] : formasQueTroca(personagem, sistema, cartao).map((outra) => outra.nome),
      requisito: requisitoDaForma(cartao),
      acaoDaFicha,
      imagem: cartao.imagem,
      numeros: previa?.numeros ?? [],
      tecnicas: cartao.subcartoes.map((subcartao) => subcartao.nome),
      motivo: motivoDosUsos ?? motivoDaFicha ?? motivoDaForma({ ligada }, acaoDaFicha, acoes),
      motivoDosUsos,
      motivoDaFicha,
    }
  })
}

/** As chaves que os modificadores dos cartões mexem, separadas: atributos e recursos de atual e máximo. */
function chavesDoCartao(cartoes: readonly CartaoDaFicha[], sistema: SistemaDeRpg): { atributos: string[]; recursos: string[] } {
  const chaves = [...new Set(cartoes.flatMap((cartao) => cartao.modificadores.map((mod) => mod.atributo)))]
  return {
    atributos: sistema.atributos.filter((atributo) => chaves.includes(atributo.id)).map((atributo) => atributo.id),
    recursos: sistema.recursos.filter((recurso) => chaves.includes(recurso.id) && temMaximo(sistema, recurso.id)).map((recurso) => recurso.id),
  }
}

/** "FOR 160 → 220", "HP máx 1.200 → 1.800", "HP 900 → 1.500": o que mudou de `antes` para `depois`, na ordem atributos, depois cada recurso (máximo e atual). */
function numerosDaForma(antes: Personagem, depois: Personagem, sistema: SistemaDeRpg, cartoes: readonly CartaoDaFicha[]): NumeroDaForma[] {
  const { atributos, recursos } = chavesDoCartao(cartoes, sistema)
  const numeros: NumeroDaForma[] = []
  for (const atributo of sistema.atributos) {
    if (!atributos.includes(atributo.id)) continue
    const de = atributoComposto(antes, atributo.id).total
    const para = atributoComposto(depois, atributo.id).total
    if (de !== para) numeros.push({ rotulo: atributo.abreviacao || atributo.nome, de, para })
  }
  for (const recurso of sistema.recursos) {
    if (!recursos.includes(recurso.id)) continue
    const maximoDe = maximoComposto(antes, recurso.id).total
    const maximoPara = maximoComposto(depois, recurso.id).total
    if (maximoDe !== maximoPara) numeros.push({ rotulo: `${recurso.nome} máx`, de: maximoDe, para: maximoPara })
    const atualDe = numeroDaFicha(antes.recursos, recurso.id)
    const atualPara = numeroDaFicha(depois.recursos, recurso.id)
    if (atualDe !== atualPara) numeros.push({ rotulo: recurso.nome, de: atualDe, para: atualPara })
  }
  numeros.push(...numerosDoGolpeDaForma(antes, depois, sistema))
  return numeros.slice(0, NUMEROS_DA_FORMA_MAX)
}

/** O fator do "multiplica" em % (150 = x1,5). */
const PORCENTO = 100

/**
 * Item 35: o que a forma muda no golpe, depois dos atributos e dos recursos: "Dano 0 → 20", "Dano (%) 100 → 150" (o
 * multiplica) e "Alcance 0 → 2". O número do letreiro não tem sinal (`NumeroDaForma`), por isso o "0 → 20".
 */
function numerosDoGolpeDaForma(antes: Personagem, depois: Personagem, sistema: SistemaDeRpg): NumeroDaForma[] {
  const somaDoDano = (personagem: Personagem): number => partesDoDanoDaForma(personagem, sistema).somas.reduce((total, parcela) => total + parcela.delta, 0)
  const fatorDoDano = (personagem: Personagem): number => partesDoDanoDaForma(personagem, sistema).multiplicadores.reduce((total, { vezes }) => Math.trunc((total * vezes) / PORCENTO), PORCENTO)
  // Cada forma dá o Alcance duas vezes (armas e técnicas, D35-3): o letreiro conta o das armas, que é o mesmo número.
  const alcance = (personagem: Personagem): number => alcanceDaForma(personagem, sistema).reduce((total, { alcance: mudanca }) => total + (mudanca.vale === 'armas' ? mudanca.n : 0), 0)
  const linhas: NumeroDaForma[] = [
    { rotulo: 'Dano', de: somaDoDano(antes), para: somaDoDano(depois) },
    { rotulo: 'Dano (%)', de: fatorDoDano(antes), para: fatorDoDano(depois) },
    { rotulo: 'Alcance', de: alcance(antes), para: alcance(depois) },
  ]
  return linhas.filter((linha) => linha.de !== linha.para)
}

/**
 * Ativar: liga o cartão e, para cada recurso de atual e máximo que a forma
 * AUMENTA, soma a diferença do máximo ao atual (Q1: HP e SP; o
 * `aplicarAjuste` limita no máximo novo). Máximo que cai (a troca para uma
 * Parte menor): o atual perde a diferença (bug 9, `atualSeguindoOMaximo`). R2: antes, desliga as formas ligadas do mesmo grupo
 * (`formasQueTroca`): fica só com os modificadores da nova, e a diferença do
 * máximo conta desde antes da troca. Tudo pelo `aplicarAjustes`, com o
 * histórico da ficha em nome de `quem`. `null` = não ativou (não é forma da
 * ficha, ou já está ligada). `desligadas` = os cartões que a troca desligou.
 */
export function ativarForma(
  personagem: Personagem,
  sistema: SistemaDeRpg,
  cartaoId: string,
  quem: string,
  quando: number,
): { personagem: Personagem; numeros: NumeroDaForma[]; desligadas: CartaoDaFicha[] } | null {
  const cartao = formaDaFicha(personagem, sistema, cartaoId)
  if (cartao === null || personagem.cartoesAtivos.includes(cartaoId)) return null
  const desligadas = formasQueTroca(personagem, sistema, cartao)
  const { recursos } = chavesDoCartao([cartao, ...desligadas], sistema)
  const maximosAntes = new Map(recursos.map((recurso) => [recurso, maximoComposto(personagem, recurso).total]))
  const trocas: Ajuste[] = [...desligadas.map((outra): Ajuste => ({ parte: 'cartao', chave: outra.id, valor: 0 })), { parte: 'cartao', chave: cartaoId, valor: 1 }]
  const ligado = aplicarAjustes(personagem, sistema, trocas, quem, quando)
  if (!ligado.cartoesAtivos.includes(cartaoId)) return null
  const depois = atualSeguindoOMaximo(personagem, ligado, sistema, maximosAntes, quem, quando)
  return { personagem: depois, numeros: numerosDaForma(personagem, depois, sistema, [cartao, ...desligadas]), desligadas }
}

/**
 * Bug 9 (P4 do grilling: "desfazer a forma tira o HP/SP que ela deu"): o
 * atual de cada recurso de `maximosAntes` anda o que o máximo andou, a partir
 * do atual de ANTES da troca: o máximo que subiu soma, o que desceu tira (no
 * 0; o `aplicarAjuste` limita no máximo novo). Assim ativar e desfazer (ou
 * trocar de Parte e voltar) não curam de graça. Nada a mudar = `depois`.
 */
function atualSeguindoOMaximo(antes: Personagem, depois: Personagem, sistema: SistemaDeRpg, maximosAntes: ReadonlyMap<string, number>, quem: string, quando: number): Personagem {
  const ajustes = [...maximosAntes].flatMap(([recurso, maximoAntes]): Ajuste[] => {
    const diferenca = maximoComposto(depois, recurso).total - maximoAntes
    return diferenca === 0 ? [] : [{ parte: 'recurso', chave: recurso, valor: Math.max(0, numeroDaFicha(antes.recursos, recurso) + diferenca) }]
  })
  return ajustes.length === 0 ? depois : aplicarAjustes(depois, sistema, ajustes, quem, quando)
}

/**
 * "Desfazer a forma" (ação livre): desliga o cartão e, bug 9, o atual perde o
 * que a forma deu no máximo (300/700 → ativa 600/1.000 → desfaz 300/700).
 * `null` = não estava ligada.
 */
export function desfazerForma(personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string, quem: string, quando: number): Personagem | null {
  if (!personagem.cartoesAtivos.includes(cartaoId)) return null
  const cartao = formaDaFicha(personagem, sistema, cartaoId)
  const { recursos } = chavesDoCartao(cartao === null ? [] : [cartao], sistema)
  const maximosAntes = new Map(recursos.map((recurso) => [recurso, maximoComposto(personagem, recurso).total]))
  const desligado = aplicarAjustes(personagem, sistema, [{ parte: 'cartao', chave: cartaoId, valor: 0 }], quem, quando)
  if (desligado.cartoesAtivos.includes(cartaoId)) return null
  return atualSeguindoOMaximo(personagem, desligado, sistema, maximosAntes, quem, quando)
}

/**
 * Conserto das fichas F1 (resposta do Vagn, "formas no fim da batalha
 * desligam sozinhas, todas, de todo personagem"): cada forma ligada desliga
 * como no Desfazer (o atual perde o que ela deu, bug 9). Nenhuma ligada =
 * `null` (nada a gravar).
 */
export function desfazerFormasNoFim(personagem: Personagem, sistema: SistemaDeRpg, quem: string, quando: number): Personagem | null {
  const ligadas = cartoesQueLigam(personagem, sistema).filter((cartao) => personagem.cartoesAtivos.includes(cartao.id))
  let atual = personagem
  for (const cartao of ligadas) atual = desfazerForma(atual, sistema, cartao.id, quem, quando) ?? atual
  return atual === personagem ? null : atual
}

/** A imagem da forma para o token e o retrato: só enquanto o cartão segue ligado (R5: desligou pela ficha, a imagem volta sozinha). */
export function aparenciaDaForma(forma: FormaNaBatalha | undefined, personagem: Personagem | undefined): string | null {
  if (forma === undefined || personagem === undefined || !personagem.cartoesAtivos.includes(forma.cartaoId)) return null
  return forma.imagem
}

/**
 * P6 (resposta da Ryoko, "sem SP, a forma desce uma Parte"): a forma do
 * MESMO grupo que vem antes na ficha (Parte 2 → Parte 1). A primeira do
 * grupo, ou forma sem grupo = `null` (volta para a base).
 */
export function parteAnterior(personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha): CartaoDaFicha | null {
  const grupo = grupoDaForma(cartao)
  if (grupo === null) return null
  const chave = normalizar(grupo)
  const formas = cartoesQueLigam(personagem, sistema)
  const indice = formas.findIndex((outra) => outra.id === cartao.id)
  for (let i = indice - 1; i >= 0; i -= 1) {
    const outra = formas[i]
    const dela = outra === undefined ? null : grupoDaForma(outra)
    if (outra !== undefined && dela !== null && normalizar(dela) === chave) return outra
  }
  return null
}

/** F2 (fatia E): as formas do MESMO grupo de `cartao`, na ordem da ficha (ele junto). Sem grupo: só ele. */
function formasDoGrupo(personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha): CartaoDaFicha[] {
  const grupo = grupoDaForma(cartao)
  if (grupo === null) return [cartao]
  const chave = normalizar(grupo)
  return cartoesQueLigam(personagem, sistema).filter((outra) => {
    const dela = grupoDaForma(outra)
    return dela !== null && normalizar(dela) === chave
  })
}

/**
 * F2 (fatia E, resposta da Ryoko: "Partes em ordem 1 → 2 → 3, uma por vez"):
 * a Parte do grupo que pode ligar agora: a seguinte à ligada (a mais alta
 * ligada), ou a primeira sem nenhuma ligada. `null` = a última já está ligada.
 */
function parteQueLiga(personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha): CartaoDaFicha | null {
  const grupo = formasDoGrupo(personagem, sistema, cartao)
  const ligada = grupo.reduce((maior, forma, indice) => (personagem.cartoesAtivos.includes(forma.id) ? indice : maior), -1)
  return grupo[ligada + 1] ?? null
}

/** A referência do cartão (o que o bloco dos requisitos compara). */
function referenciaDe(cartao: Pick<CartaoDaFicha, 'id' | 'nome'>): Referencia {
  return { id: cartao.id, nome: cartao.nome }
}

/** A posição da Parte ligada mais alta do grupo (-1 = nenhuma). */
function indiceDaLigada(personagem: Personagem, grupo: readonly CartaoDaFicha[]): number {
  return grupo.reduce((maior, forma, indice) => (personagem.cartoesAtivos.includes(forma.id) ? indice : maior), -1)
}

/**
 * F2 (fatia E): por que Ativar esta forma fura a ordem das Partes, ou `null`.
 * REQUISITOS D (I2): a Parte com bloco manda (`forma.partesEmOrdem`); sem
 * bloco, a tabela à mão (a Forma Híbrida). As outras trocam no grupo como sempre.
 */
export function motivoDaOrdemDasPartes(personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha): string | null {
  const bloco = blocoDoCartao(cartao)
  if (bloco !== null) {
    const grupo = formasDoGrupo(personagem, sistema, cartao)
    return motivoDaOrdem(bloco, grupo.map(referenciaDe), grupo.findIndex((forma) => forma.id === cartao.id), indiceDaLigada(personagem, grupo))
  }
  if (!partesEmOrdem(cartao.id)) return null
  const seguinte = parteQueLiga(personagem, sistema, cartao)
  if (seguinte?.id === cartao.id) return null
  return seguinte === null ? MOTIVO_ULTIMA_PARTE : `Uma Parte por vez: a próxima é ${seguinte.nome.trim() || 'a Parte seguinte'}`
}

/**
 * F2 (fatia E, Fúria do Dragão): a Parte que a técnica liga (a seguinte à
 * forma de onde ela vem), ou o motivo de não subir. `null` = a técnica não
 * sobe de Parte. REQUISITOS D (I1): a técnica com bloco manda
 * (`aoUsar.sobeParte`); sem bloco, a tabela à mão.
 */
export function subidaDeParte(personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string): { para: CartaoDaFicha } | { motivo: string } | null {
  const dona = cartoesQueLigam(personagem, sistema).find((forma) => forma.subcartoes.some((subcartao) => subcartao.id === cartaoId))
  const tecnica = dona?.subcartoes.find((subcartao) => subcartao.id === cartaoId) ?? tecnicaPorId(personagem, sistema, cartaoId)?.cartao
  const bloco = tecnica === undefined ? null : blocoDoCartao(tecnica)
  // Bug de 28/11/2026: o bloco que não diz nada da subida (só o requisito do marco do acumulador) não apaga a da tabela à mão.
  const peloBloco = bloco?.aoUsar?.sobeParte === true
  // Migração das habilidades (P4, R2): a tabela pelo cartão achado, para a técnica montada com "sobe a Parte" valer.
  if (!peloBloco && !sobeDeParte(tecnica ?? cartaoId)) return null
  if (dona === undefined || !personagem.cartoesAtivos.includes(dona.id)) return { motivo: MOTIVO_FORMA_DESLIGADA }
  const grupo = formasDoGrupo(personagem, sistema, dona)
  const indice = grupo.findIndex((forma) => forma.id === dona.id)
  // A mesma conta nos dois caminhos: o bloco pela função pura dos requisitos, a tabela pela ordem do grupo.
  const subida = bloco === null || !peloBloco ? null : subidaDaParte(bloco, { partes: grupo.map(referenciaDe), indice, ligada: true })
  if (subida !== null && 'motivo' in subida) return subida
  const seguinte = grupo[indice + 1]
  return seguinte === undefined ? { motivo: MOTIVO_ULTIMA_PARTE } : { para: seguinte }
}

/**
 * REQUISITOS D (I2, `forma.soLigaPor`): a forma desligada da ficha que a técnica `tecnica` liga ao ser
 * usada (a forma lista a técnica em "Só liga com"), ou `null`. Mais de uma: a primeira na ordem da ficha.
 */
export function formaQueATecnicaLiga(personagem: Personagem, sistema: SistemaDeRpg, tecnica: Pick<CartaoDaFicha, 'id' | 'nome'>): CartaoDaFicha | null {
  const ref = referenciaDe(tecnica)
  return (
    cartoesQueLigam(personagem, sistema).find((forma) => {
      if (personagem.cartoesAtivos.includes(forma.id)) return false
      const lista = blocoDoCartao(forma)?.forma?.soLigaPor
      return lista !== undefined && lista.some((pela) => mesmaReferencia(pela, ref))
    }) ?? null
  )
}

/**
 * P6: a forma desce uma Parte: desliga (o atual perde o que ela deu, bug 9) e
 * liga a Parte anterior do grupo (`parteAnterior`), se houver. `anterior` =
 * o cartão que ligou; `null` = voltou para a base. `null` no todo = a forma
 * não estava ligada.
 */
export function descerUmaParte(personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string, quem: string, quando: number): { personagem: Personagem; anterior: CartaoDaFicha | null } | null {
  const cartao = formaDaFicha(personagem, sistema, cartaoId)
  if (cartao === null) return null
  const semEla = desfazerForma(personagem, sistema, cartaoId, quem, quando)
  if (semEla === null) return null
  const anterior = parteAnterior(personagem, sistema, cartao)
  const ligada = anterior === null ? null : ativarForma(semEla, sistema, anterior.id, quem, quando)
  return ligada === null ? { personagem: semEla, anterior: null } : { personagem: ligada.personagem, anterior }
}

/**
 * Conserto das fichas F1 (resposta do Vagn): no Encerrar TODAS as formas
 * desligam (`desfazerFormasNoFim`). As linhas "Bruno saiu de Punho Negro (fim
 * da batalha)", uma por personagem com forma ligada, lidas ANTES de desligar,
 * para a tela do Encerrar avisar.
 */
export function formasQueDesligamNoFim(personagemIds: Iterable<string>, personagens: readonly Personagem[], sistema: SistemaDeRpg | null): string[] {
  if (sistema === null) return []
  const linhas: string[] = []
  for (const personagemId of new Set(personagemIds)) {
    const personagem = personagens.find((candidato) => candidato.id === personagemId)
    if (personagem === undefined) continue
    const nomes = cartoesQueLigam(personagem, sistema)
      .filter((cartao) => personagem.cartoesAtivos.includes(cartao.id))
      .map((cartao) => cartao.nome.trim() || 'a forma')
    if (nomes.length > 0) linhas.push(`${personagem.nome.trim() || 'A ficha'} saiu de ${nomes.join(', ')} (fim da batalha)`)
  }
  return linhas
}

/** O nome da forma ativada pelo menu, enquanto o cartão segue ligado (a carta mostra "PUNHO NEGRO"). */
export function nomeDaFormaLigada(forma: FormaNaBatalha | undefined, personagem: Personagem | undefined): string | null {
  if (personagem === undefined) return null
  const cartoes = Object.values(personagem.abas).flat()
  if (forma !== undefined && personagem.cartoesAtivos.includes(forma.cartaoId)) return cartoes.find((candidato) => candidato.id === forma.cartaoId)?.nome ?? null
  // Rodada 2 (pendência 24): a forma ligada pela ficha antes da batalha não entra em `turnos.formas`; a carta mostra a montada
  // (a peça Transformação diz que o cartão é forma) que está ligada na ficha; a oculta não sai (a carta vai ao jogador).
  return cartoes.find((cartao) => personagem.cartoesAtivos.includes(cartao.id) && cartao.oculta !== true && formaMontada(cartao) !== null)?.nome ?? null
}

// ─── L10b (FRM): a área da forma, o Escudo da forma e o "acaba quando" ────────

/** Uma ficha na cena: o token e de quem é. */
export interface FichaNaCena {
  tokenId: string
  personagemId: string
}

/**
 * L10b (FRM): quem o "ao ligar" ou o "ao acabar" pega em volta de `dono`: cada token da cena uma vez (a carta extra é o
 * mesmo token), nunca o dono, a até `efeito.casas` de borda a borda (`casasEntre`; `null` = a mesa sem mapa não sabe, e
 * ninguém entra), dos inimigos, dos aliados (`mesmoLado`) ou de todos. Na ordem da cena.
 */
export function quemAAreaDaFormaPega(
  cartas: readonly { tokenId: string; personagemId: string | null }[],
  dono: FichaNaCena,
  efeito: Pick<EfeitoDaForma, 'casas' | 'quem'>,
  casasEntre: (deTokenId: string, ateTokenId: string) => number | null,
  mesmoLado: (personagemId: string, outroId: string) => boolean,
): FichaNaCena[] {
  const vistos = new Set<string>([dono.tokenId])
  const pegos: FichaNaCena[] = []
  for (const carta of cartas) {
    const { personagemId } = carta
    if (personagemId === null || vistos.has(carta.tokenId)) continue
    vistos.add(carta.tokenId)
    const casas = casasEntre(dono.tokenId, carta.tokenId)
    if (casas === null || casas > efeito.casas) continue
    const aliado = mesmoLado(dono.personagemId, personagemId)
    if ((efeito.quem === 'inimigos' && aliado) || (efeito.quem === 'aliados' && !aliado)) continue
    pegos.push({ tokenId: carta.tokenId, personagemId })
  }
  return pegos
}

/**
 * M3 (D3): quanto de Escudo a forma dá ao ligar: o número fixo (`escudo`) ou o valor do atributo da ficha de quem liga
 * (`escudoDe`, a Resistência da Resiliente), lido agora. `undefined` = a forma não dá Escudo (ou o atributo vale 0 ou menos).
 */
export function escudoDaFormaAoLigar(forma: Pick<FormaAMao, 'escudo' | 'escudoDe'>, personagem: Personagem): number | undefined {
  if (forma.escudo !== undefined) return forma.escudo
  if (forma.escudoDe === undefined) return undefined
  const valor = atributoComposto(personagem, forma.escudoDe).total
  return valor > 0 ? valor : undefined
}

/** L10b (FRM): o ajuste que soma o Escudo da forma no Escudo do dono (sem Escudo no sistema, nada). */
export function ajustesDoEscudoDaForma(personagem: Personagem, sistema: SistemaDeRpg, escudo: number): Ajuste[] {
  const recurso = recursoDoEscudo(sistema)
  return recurso === null || !(escudo > 0) ? [] : [{ parte: 'recurso', chave: recurso.id, valor: numeroDaFicha(personagem.recursos, recurso.id) + escudo }]
}

/**
 * L10b (FRM): por que a forma ligada acaba agora, pelo "acaba quando" que a batalha confere sem ver o acontecimento: o
 * Escudo do dono em 0 (o Escudo da forma zerou) ou o "Enquanto" que deixou de valer (`retrato` = o estado do dono agora).
 * `null` = segue ligada. As saídas (dano, cura, agir) marcam a forma na hora (`FormaNaBatalha.acabou`).
 */
export function porqueAFormaAcaba(fim: FimDaForma | undefined, dona: Pick<Personagem, 'recursos'>, sistema: SistemaDeRpg, retrato: () => QuemUsaNoContexto): string | null {
  if (fim === undefined) return null
  const escudo = recursoDoEscudo(sistema)
  if (fim.escudoZerou === true && escudo !== null && numeroDaFicha(dona.recursos, escudo.id) <= 0) return 'o Escudo da forma zerou'
  if (fim.enquanto !== undefined && !enquantoVale(fim.enquanto, retrato())) return 'o «Enquanto» deixou de valer'
  return null
}

/**
 * Transformações (M4, D8): a aura da forma ligada por último que tem aura (a ordem de `cartoesAtivos`, como a imagem em
 * `formaNoToken`). A descida de Parte troca o cartão ativo, então a aura passa à da Parte de baixo sozinha. `null` = nenhuma.
 */
export function auraDaFormaLigada(personagem: Personagem, sistema: SistemaDeRpg): TipoDeAura | null {
  if (personagem.cartoesAtivos.length === 0) return null
  const formas = cartoesQueLigam(personagem, sistema)
  for (let i = personagem.cartoesAtivos.length - 1; i >= 0; i -= 1) {
    const cartao = formas.find((uma) => uma.id === personagem.cartoesAtivos[i])
    const aura = cartao === undefined ? undefined : formaMontada(cartao)?.forma.aura
    if (aura !== undefined) return aura
  }
  return null
}

/**
 * M4 (D8): por tokenId, a aura da forma ligada na ficha de personagem do token (`auraDaFormaLigada`). O mestre desenha e o
 * host põe no recorte do jogador (`tokensComAsAurasDasFormas`). `undefined` = nenhum token com forma de aura ligada.
 */
export function aurasDasFormasDoMapa(tokens: readonly Pick<Token, 'id' | 'characterId'>[], personagens: readonly Personagem[], sistema: SistemaDeRpg | null | undefined): ReadonlyMap<string, TipoDeAura> | undefined {
  if (sistema === null || sistema === undefined) return undefined
  let auras: Map<string, TipoDeAura> | undefined
  let porId: ReadonlyMap<string, Personagem> | undefined
  for (const token of tokens) {
    if (token.characterId === null) continue
    porId ??= new Map(personagens.map((personagem) => [personagem.id, personagem]))
    const personagem = porId.get(token.characterId)
    const aura = personagem === undefined ? null : auraDaFormaLigada(personagem, sistema)
    if (aura === null) continue
    auras ??= new Map()
    auras.set(token.id, aura)
  }
  return auras
}

/** M4 (D8): as mesmas auras (o host compara para saber se o recorte do jogador sairia igual). */
export function mesmasAurasDasFormas(a: ReadonlyMap<string, TipoDeAura> | undefined, b: ReadonlyMap<string, TipoDeAura> | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a.size !== b.size) return false
  for (const [tokenId, tipo] of a) if (b.get(tokenId) !== tipo) return false
  return true
}

/** M4 (D7): quem controla a ficha agora e se pode bater no aliado; `nome` = a forma. */
export interface FormaDescontrolada {
  controle: ControleDaForma
  atacaAliados: boolean
  nome: string
}

/** M4 (D7): a forma ligada (a última, como a aura) que tira o controle do dono; `null` = o dono decide, como antes. */
export function controleDaForma(personagem: Personagem, sistema: SistemaDeRpg | null): FormaDescontrolada | null {
  if (sistema === null || personagem.cartoesAtivos.length === 0) return null
  const formas = cartoesQueLigam(personagem, sistema)
  for (let i = personagem.cartoesAtivos.length - 1; i >= 0; i -= 1) {
    const cartao = formas.find((uma) => uma.id === personagem.cartoesAtivos[i])
    const forma = cartao === undefined ? undefined : formaMontada(cartao)?.forma
    if (cartao !== undefined && forma?.controle !== undefined) return { controle: forma.controle, atacaAliados: forma.atacaAliados === true, nome: cartao.nome.trim() || 'a forma' }
  }
  return null
}

/** M4 (D7): o motivo do pedido do JOGADOR recusado com a forma no controle do mestre ou do robô; `null` = ele decide. */
export function motivoDoDescontrole(personagem: Personagem | null, sistema: SistemaDeRpg | null): string | null {
  const forma = personagem === null ? null : controleDaForma(personagem, sistema)
  if (personagem === null || forma === null) return null
  return `${personagem.nome.trim() || 'A ficha'} está descontrolado (${forma.nome}): quem decide é ${forma.controle === 'mestre' ? 'o mestre' : 'o robô'}`
}
