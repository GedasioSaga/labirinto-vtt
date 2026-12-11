import type { CartaoDaFicha, Personagem } from '../../personagem'
import { numeroDaFicha } from '../../personagem'
import type { SeloPedido } from '../combate'
import type { FormaDaArea } from '../area'
import type { LeituraDaAcao, LeituraDoCusto, LeituraDoTempo } from '../leituraDaFicha'
import type { LimpezaAMao, MecanicaAMao, ReacaoAMao, SaidaDaReacaoAMao } from '../mecanicasAMao'
import { type PecaLigada, type PecaReageComoSempre, pecasDo } from './pecas'
import type { ReacaoDoTipo } from '../tiposDaHabilidade'
import { lerMecanicaParaOMotor } from './golpe'
import { avisoDaMecanica, centroDaArea, type Custo, type FormaDoAlvo, type MecanicaLida, type MecanicaV1, type MultiplicadorExtra, type Numero, type NumeroSimples, type Porcento, type ReacaoDaMecanica, testeRolado, VIDA_DO_PORCENTO } from './modelo'
import { disputaDoTeste } from './teste'
import { mantidaParaComACondicao, motivoDoAlvoExigido, selosDasPecas } from './daLeitura/selos'
import { comAPeca, foraDaVezDaLinha, moverDaLinha, zonaDaLinha } from './daLeitura/camposDasPecas'

/**
 * A TRADUÇÃO DAS PEÇAS (construtor de mecânicas, fatia C1; seção 2 do plano):
 * as peças do cartão viram as MESMAS leituras que o texto dá (custo, ação,
 * tempo, Overload) e a MESMA linha que a tabela à mão da F2 dá
 * (`MecanicaAMao`). Assim o resto do motor (menu, mira, golpe, store, duelo)
 * não percebe a diferença: quem procura a mecânica passa o cartão
 * (`mecanicaDoCartao`) e recebe a linha das peças no lugar da da tabela.
 *
 * Tudo ou nada: cartão com o campo `mecanica` nunca cai na tabela nem no
 * texto. Peça torta ou versão futura = cartão à mão (custo e dano digitados,
 * ação perguntada) com o aviso no lembrete da mira.
 *
 * Puro: sem store, sem rede.
 *
 * Arrumação (Fase 3): os selos das peças e os campos que cada peça nova põe na linha moram em
 * `daLeitura/`. Este arquivo reexporta o que exportava (os chamadores não mudam).
 */

/**
 * A leitura de cada objeto de mecânica, uma vez por nome de cartão (o cartão é imutável: editar troca o objeto). A chave
 * é o próprio nome, `undefined` incluído: o cartão sem nome não divide a leitura com o que tem. 13c (f), otimização das
 * personas: sem montar uma string de chave a cada leitura (esta função era 3,8% de tempo próprio nas 100 lutas 6x6).
 */
const lidas = new WeakMap<object, Map<string | undefined, MecanicaLida>>()

/**
 * As peças do cartão para o MOTOR, lidas e conferidas: com o tipo do golpe já montado em peças
 * (`lerMecanicaParaOMotor`, fase ED1). Quem edita e grava lê a escolha por `lerMecanica`.
 * Versão 5: o `nome` do cartão dá o nome do selo do "Muda atributo". A memória é por objeto de
 * mecânica E por nome (bug de 28/11/2026): antes valia o nome da PRIMEIRA leitura, e quem lê só
 * `{ id, mecanica }` (a invocação, a marca da passiva, a forma) chegava antes do cartão do item e o
 * selo do "Muda atributo" saía "Muda atributo" em vez do nome do item. Editar o cartão troca o objeto.
 */
export function mecanicaLidaDoCartao(cartao: Pick<CartaoDaFicha, 'mecanica'> & { nome?: string }): MecanicaLida {
  const guardada = cartao.mecanica
  if (guardada === undefined) return { tipo: 'nenhuma' }
  const porNome = lidas.get(guardada)
  const memoria = porNome?.get(cartao.nome)
  if (memoria !== undefined) return memoria
  const lida = lerMecanicaParaOMotor(guardada, cartao.nome)
  if (porNome === undefined) lidas.set(guardada, new Map([[cartao.nome, lida]]))
  else porNome.set(cartao.nome, lida)
  return lida
}

/** O cartão é montado por peças (mesmo torto ou de app mais novo): o texto não vale mais. */
export function cartaoMontado(cartao: Pick<CartaoDaFicha, 'mecanica'>): boolean {
  return cartao.mecanica !== undefined
}

/** As peças válidas do cartão, para o motor (o tipo do golpe já em peças: nunca grave isto); `null` = sem campo, torto ou futuro. */
export function pecasDoCartao(cartao: Pick<CartaoDaFicha, 'mecanica'>): MecanicaV1 | null {
  const lida = mecanicaLidaDoCartao(cartao)
  return lida.tipo === 'pecas' ? lida.mecanica : null
}

/** Migração das habilidades (rodada 2, M2): a passiva montada que liga à mão, com a mecânica dela; `null` = não é. */
export interface PassivaLigadaDasPecas {
  mecanica: MecanicaV1
  peca: PecaLigada
}

/** M2: a peça Liga à mão da passiva montada (`uso: 'passiva'`, mecânica válida); `null` = o cartão não a tem. */
export function ligadaDoCartao(cartao: Partial<Pick<CartaoDaFicha, 'mecanica'>>): PassivaLigadaDasPecas | null {
  if (cartao.mecanica === undefined) return null
  const mecanica = pecasDoCartao({ mecanica: cartao.mecanica })
  const peca = mecanica?.uso === 'passiva' ? pecasDo(mecanica.pecas, 'ligada')[0] : undefined
  return mecanica === null || peca === undefined ? null : { mecanica, peca }
}

/**
 * M3 (rodada 2): a peça Reage como sempre da técnica montada que reage (mecânica válida); `null` = o cartão não a tem. Com
 * ela, a caixa REAÇÃO dá as saídas de partida (`saidasDaTecnica`) e a marcada é a da peça, nunca a lida do texto.
 */
export function reageComoSempreDoCartao(cartao: Partial<Pick<CartaoDaFicha, 'mecanica'>>): PecaReageComoSempre | null {
  if (cartao.mecanica === undefined) return null
  const mecanica = pecasDoCartao({ mecanica: cartao.mecanica })
  return mecanica === null || !usoDeReacao(mecanica) ? null : (pecasDo(mecanica.pecas, 'reageComoSempre')[0] ?? null)
}

/**
 * O texto de um número simples na gramática de `lerDano` (o fixo vira "30").
 * Fase 5 (B10): a base pela vida do alvo vira a frase que a fórmula de sempre
 * lê ("25% da vida máxima do alvo"), e segue pelo caminho da vida do alvo
 * (`comDanoPelaVida`), alvo a alvo.
 */
/** L4 (FOR): a variável da batalha de cada parte da vida (a base "N% da vida que falta", "de quem usa"). */
const VARIAVEL_DO_PORCENTO: Readonly<Record<Porcento['de'], string>> = { hpAtual: 'Vida', hpMaximo: 'Vida máxima', hpQueFalta: 'Vida que falta', spMaximo: 'SP máximo' }

/**
 * A base "N% da vida": a atual e a máxima do alvo pelo atalho de sempre ("10% da vida atual do alvo", a técnica de antes
 * igual); L4 (FOR), a que falta e a de quem usa pelas variáveis da batalha ("Vida que falta do alvo × 25 / 100").
 */
function formulaDoPorcento(numero: Porcento): string {
  const vida = VIDA_DO_PORCENTO[numero.de]
  if (numero.deQuem === 'alvo' && vida !== undefined) return `${numero.porcento}% da vida ${vida} do alvo`
  return `${VARIAVEL_DO_PORCENTO[numero.de]}${numero.deQuem === 'alvo' ? ' do alvo' : ''} × ${numero.porcento} / 100`
}

export function formulaDoNumero(numero: NumeroSimples | Porcento): string {
  if ('porcento' in numero) return formulaDoPorcento(numero)
  return 'fixo' in numero ? String(numero.fixo) : numero.formula
}

/** A fórmula do dano do cartão montado ("" = sem dano, torto ou futuro); `null` = cartão de texto (vale o campo Dano). */
export function formulaDoDanoDasPecas(cartao: Pick<CartaoDaFicha, 'mecanica'>): string | null {
  if (!cartaoMontado(cartao)) return null
  const dano = pecasDoCartao(cartao)?.dano
  return dano === undefined ? '' : formulaDoNumero(dano.base)
}

/** O número na carga 0 (o de sempre). */
function semCarga(numero: Numero): NumeroSimples {
  return 'porCarga' in numero ? numero.porCarga[0] : numero
}

/** O número do custo na ficha de quem usa, para baixo; `null` = a fórmula não fecha (vira pergunta). */
function valorDoCusto(custo: Custo, personagem: Personagem, lerFormula: (formula: string) => number | null): number | null {
  const { quanto } = custo
  if ('fixo' in quanto) return quanto.fixo
  if ('formula' in quanto) {
    const valor = lerFormula(quanto.formula)
    return valor === null ? null : Math.max(0, Math.floor(valor))
  }
  // O máximo que a ficha não tem não vira 0 de custo: vira pergunta (como `custoPeloMaximo` da F2).
  const maximo: number | undefined = personagem.maximos[custo.recurso]
  const base = quanto.de === 'maximo' ? maximo : numeroDaFicha(personagem.recursos, custo.recurso)
  return base === undefined ? null : Math.max(0, Math.floor((base * quanto.porcento) / 100))
}

/**
 * O custo que bloqueia, como o texto o daria: o "ao usar" (ou, sem ele, o
 * "por vez", com `porTurno`). O "depois" não bloqueia: vai na linha
 * (`custoEmHp`) e cobra ao lançar.
 */
export function custoDasPecas(mecanica: MecanicaV1, personagem: Personagem, lerFormula: (formula: string) => number | null): LeituraDoCusto {
  const aoUsar = mecanica.custos.find((custo) => custo.quando === 'aoUsar')
  const custo = aoUsar ?? mecanica.custos.find((custo) => custo.quando === 'porTurno')
  if (custo === undefined) return { tipo: 'nada' }
  const valor = valorDoCusto(custo, personagem, lerFormula)
  if (valor === null) return { tipo: 'pergunta', recurso: custo.recurso, sugestao: null, texto: 'A fórmula do custo não fecha com esta ficha' }
  return { tipo: 'valor', recurso: custo.recurso, valor, porTurno: custo.quando === 'porTurno' }
}

/** A ação como `lerAcao` daria; `perguntar` = `null` (a mira pergunta, como na transformação). */
export function acaoDasPecas(mecanica: MecanicaV1): LeituraDaAcao {
  const acao = mecanica.acao === 'perguntar' ? null : mecanica.acao
  // Fase 4: "no lugar da reação" (ou os dois) aparece também na caixa REAÇÃO.
  return { acao, overload: mecanica.limite.overload === true, transformacao: false, tambemReacao: usoDeReacao(mecanica) }
}

/** Fase 4: a técnica entra na caixa REAÇÃO (só nela, ou também na vez). */
export function usoDeReacao(mecanica: Pick<MecanicaV1, 'uso'>): boolean {
  return mecanica.uso === 'reacao' || mecanica.uso === 'ativaOuReacao'
}

/** O nome do botão de cada defesa montada, como a caixa REAÇÃO o mostra. */
function rotuloDaDefesa(defesa: Exclude<ReacaoDaMecanica['defesa'], { tipo: 'rola' }>): string {
  if (defesa.tipo === 'anula') return 'Anula o golpe'
  return defesa.tipo === 'fica' ? `Fica com ${defesa.porcento}%` : 'Toma o golpe'
}

/**
 * Fase 4: a reação montada vira a MESMA linha da tabela à mão que a Armadura
 * Humana e o Giro da Lança usam (`ReacaoAMao`): uma saída com a parte do dano
 * que fica, o que volta em quem atacou e a cura, ou a rolagem própria. Assim a
 * caixa REAÇÃO, o host e o Desfazer não mudam.
 */
export function reacaoNaTabela(reacao: ReacaoDaMecanica): ReacaoAMao {
  const { defesa } = reacao
  const lida: ReacaoAMao = {}
  if (defesa.tipo === 'rola') {
    lida.rolagem = { atributos: defesa.atributos, anulaCom: defesa.anulaCom }
  } else {
    const saida: SaidaDaReacaoAMao =
      defesa.tipo === 'anula'
        ? { saida: 'esquiva', rotulo: rotuloDaDefesa(defesa), noAlvo: 'esquiva', fator: 0 }
        : defesa.tipo === 'fica'
          ? { saida: 'metade', rotulo: rotuloDaDefesa(defesa), noAlvo: 'metade', fator: defesa.porcento / 100 }
          : { saida: 'cheio', rotulo: rotuloDaDefesa(defesa), noAlvo: 'cheio', fator: 1 }
    if (reacao.devolve !== undefined) saida.devolveDividido = reacao.devolve.divididoPor
    if (reacao.curaDoQueChegava !== undefined) saida.curaDoQueChega = reacao.curaDoQueChegava
    lida.saidas = [saida]
  }
  if (reacao.valeContra?.includes('overload') === true) lida.contraOverload = true
  if (reacao.valeContra?.includes('surpresa') === true) lida.contraSurpresa = true
  if (reacao.soOMestre === true) lida.soOMestre = MOTIVO_SO_O_MESTRE_NA_REACAO
  return lida
}

/**
 * P12 (migração das habilidades): o motivo do Evoluir recusado sem o selo da passiva pedida. Genérico: a linha não sabe o
 * nome da passiva (só o id), como o veto da resposta da P1.
 */
export const MOTIVO_DO_EVOLUIR_PEDE = 'Para evoluir, a passiva pedida tem de estar ligada (na opção principal) em alguém'

/** O motivo da reação montada marcada "só o mestre" (o jogador vê o botão apagado e pede a ele). */
export const MOTIVO_SO_O_MESTRE_NA_REACAO = 'Só o mestre usa esta reação: peça a ele'

/** Fase 4: o selo que a reação montada põe em quem atacou; `null` = nenhum. */
export function seloNoAtacanteDasPecas(mecanica: MecanicaV1): SeloPedido | null {
  const selo = mecanica.efeitos.find((efeito) => efeito.tipo === 'selo' && efeito.em === 'atacante')
  if (selo === undefined || selo.tipo !== 'selo') return null
  return { nome: selo.nome, turnos: typeof selo.duracao === 'number' ? selo.duracao : null }
}

/** O Tempo como `lerTempo` daria. */
export function tempoDasPecas(mecanica: MecanicaV1): LeituraDoTempo {
  const { recarga, usosPorBatalha, overload } = mecanica.limite
  if (recarga !== undefined) return { tipo: 'recarga', turnos: recarga }
  if (usosPorBatalha !== undefined) return { tipo: 'usos', vezes: usosPorBatalha }
  return overload === true ? { tipo: 'overload' } : { tipo: 'livre' }
}

/**
 * Quem reage: "não erra" ou o golpe em si ou nos aliados (ajuda não se
 * esquiva, como o Buff) = ninguém; com selo ou sem dano = reage sempre
 * (esquivou, o efeito não pega); o resto, só com dano. O alvo caído (o
 * reviver) nunca reage.
 */
export function reacaoDasPecas(mecanica: MecanicaV1): ReacaoDoTipo {
  // Construtor C4: com teste de resistência ou disputa, a defesa é o teste rolado ao usar (o alvo não reage com o d20 de sempre).
  // L6d do laboratório (h), decisão do Claude: quem está com 0 de vida não se esquiva do reviver (o Erguer no inimigo caído
  // pegava a vida e perdia o selo "Erguido" na esquiva: o caído levantava do lado de sempre). Um lugar só para o host, a mira e o robô.
  if (mecanica.alvo.estado === 'caido') return 'nunca'
  // Migração das habilidades (P2): o teste no acerto "com a reação do alvo" deixa o alvo reagir antes (o teste só no acertado).
  const testeNoLugarDaReacao = testeRolado(mecanica.teste) && mecanica.teste.noAcerto !== 'comReacao'
  if (mecanica.teste.tipo === 'naoErra' || testeNoLugarDaReacao || mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si') return 'nunca'
  const temSelo = mecanica.efeitos.some((efeito) => efeito.tipo === 'selo')
  return temSelo || mecanica.dano === undefined ? 'sempre' : 'comDano'
}

/** Os multiplicadores do golpe montado, na ordem de `danoQueChega` (os extras na ordem da lista). */
export interface MultiplicadoresDasPecas {
  surpresa: boolean
  /** Os extras que valem em todo alvo (sem "só se"). */
  extras: readonly number[]
  /** Laboratório L4: o "soma +N" dos extras sem "só se" (todo alvo), somado à base. Ausente = nada. */
  soma?: number
  /** L4 (SOS): os extras com "só se", conferidos em cada alvo na hora do golpe (`extrasNoAlvo`). */
  soSe?: readonly MultiplicadorExtra[]
}

export function multiplicadoresDasPecas(mecanica: MecanicaV1): MultiplicadoresDasPecas {
  const mult = mecanica.dano?.multiplicadores
  const extras = mult?.extra ?? []
  const sempre = extras.filter((extra) => extra.soSe === undefined)
  const lidos: MultiplicadoresDasPecas = { surpresa: mult?.surpresa !== false, extras: sempre.map((extra) => extra.vezes) }
  const soma = sempre.reduce((total, extra) => total + (extra.soma ?? 0), 0)
  if (soma > 0) lidos.soma = soma
  const condicionais = extras.filter((extra) => extra.soSe !== undefined)
  if (condicionais.length > 0) lidos.soSe = condicionais
  return lidos
}

/** L4 (SOS): o que os extras com "só se" dão num alvo: os que cumprem (`vale`) multiplicam e somam o "+N". */
export function extrasNoAlvo(condicionais: readonly MultiplicadorExtra[], vale: (extra: MultiplicadorExtra) => boolean): { extras: number[]; soma: number } {
  const valem = condicionais.filter(vale)
  return { extras: valem.map((extra) => extra.vezes), soma: valem.reduce((total, extra) => total + (extra.soma ?? 0), 0) }
}

/**
 * O dano divide entre os marcados depois das somas e dos multiplicadores (com o teto de alvos); `null` = cada um toma o
 * golpe inteiro, ou (M1) a base já se dividiu antes das somas (`somaInteiraNaDivisao`), que não dividem de novo.
 */
export function divisaoDasPecas(mecanica: MecanicaV1): number | null {
  const { forma } = mecanica.alvo
  return forma.tipo === 'varios' && forma.dividirDano === true && forma.somaInteira !== true ? forma.max : null
}

/**
 * Migração das habilidades (M1): a técnica montada que divide a BASE entre os marcados e soma depois, inteiro em cada alvo
 * (a resposta, a raça, o de todo golpe), como a linha `divide` da tabela à mão (`comDanoDividido` e `comSomaNoDano`).
 */
export function somaInteiraNaDivisao(mecanica: MecanicaV1 | null): boolean {
  const forma = mecanica?.alvo.forma
  return forma?.tipo === 'varios' && forma.dividirDano === true && forma.somaInteira === true
}

/** A forma do alvo como a área de hoje (`area.ts`) a desenha; `null` = alvo marcado à mão. */
function areaDaForma(forma: FormaDoAlvo): FormaDaArea | null {
  switch (forma.tipo) {
    case 'linha':
      return forma.diagonal === true ? { tipo: 'linha', alcance: forma.casas, diagonal: true } : { tipo: 'linha', alcance: forma.casas }
    case 'raio':
      return { tipo: 'raio', casas: forma.casas }
    case 'quadrado':
      // Em volta de quem usa, lado ímpar (a leitura confere): 3x3 = raio 1, 5x5 = raio 2.
      return forma.centro === 'frente' ? { tipo: 'frente', lado: forma.lado } : { tipo: 'raio', casas: (forma.lado - 1) / 2 }
    case 'um':
    case 'varios':
      return null
    // Fase C do alcance (ALCANCE.md §5): a cruz e o leque marcam pela grade como as outras áreas de quem usa.
    case 'cruz':
      return { tipo: 'cruz', casas: forma.casas }
    case 'leque':
      return { tipo: 'leque', casas: forma.casas }
  }
}

/**
 * B21 (fase 5): a técnica montada muda com a Concentração guardada? Só o
 * dano que multiplica com ela, a cura por carga e a CD por carga. A que não
 * muda não gasta a carga (`gastaACarga`).
 */
export function pecasUsamACarga(mecanica: MecanicaV1): boolean {
  if (mecanica.dano?.multiplicadores.concentracao === true) return true
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'cura' && 'porCarga' in efeito.quanto)) return true
  return mecanica.teste.tipo === 'resistencia' && 'porCarga' in mecanica.teste.cd
}

/** A cura e a limpeza das peças como a da Revigorar (`LimpezaAMao`); `null` = nenhuma das duas. */
function limpezaDasPecas(mecanica: MecanicaV1): LimpezaAMao | null {
  const [cura, outra] = mecanica.efeitos.filter((efeito): efeito is Extract<MecanicaV1['efeitos'][number], { tipo: 'cura' }> => efeito.tipo === 'cura' && efeito.em === undefined)
  const tirar = mecanica.efeitos.find((efeito): efeito is Extract<MecanicaV1['efeitos'][number], { tipo: 'tirarSelos' }> => efeito.tipo === 'tirarSelos')
  const tira = tirar !== undefined
  if (cura === undefined && !tira) return null
  // Só tirar selos: a limpeza da F2 sempre cura; "0" não mexe na ficha. Fase 7: a parte do máximo do alvo vai à parte (a store lê o alvo).
  const limpeza: LimpezaAMao = { cura: cura === undefined || 'porcento' in cura.quanto ? '0' : formulaDoNumero(semCarga(cura.quanto)) }
  if (cura !== undefined && 'porcento' in cura.quanto) limpeza.porcentoDoMaximo = cura.quanto.porcento
  // Fase 7 (o Elixir): a segunda cura no mesmo alvo, de outro recurso.
  if (outra !== undefined) limpeza.tambem = 'porcento' in outra.quanto ? { recurso: outra.recurso, formula: '0', porcentoDoMaximo: outra.quanto.porcento } : { recurso: outra.recurso, formula: formulaDoNumero(semCarga(outra.quanto)) }
  if (cura !== undefined && 'porCarga' in cura.quanto) {
    const [, um, dois, tres] = cura.quanto.porCarga
    limpeza.porCarga = { 1: formulaDoNumero(um), 2: formulaDoNumero(dois), 3: formulaDoNumero(tres) }
  }
  if (!tira) limpeza.soCura = true
  // Fase 5: recuperar SP ou dar Escudo; tirar pelo nome, as positivas ou todas.
  if (cura !== undefined && cura.recurso !== 'hp') limpeza.recurso = cura.recurso
  if (tirar !== undefined && tirar.quais !== 'negativos') limpeza.tira = tirar.quais
  // L4 (EMQ): fora da ajuda (aliado ou em si), cada efeito pega o lado dele entre os alvos (sem lado, em todos).
  if (mecanica.alvo.quem !== 'aliados' && mecanica.alvo.quem !== 'si') {
    if (cura !== undefined) limpeza.ladoDaCura = cura.lado ?? 'todos'
    if (tirar !== undefined) limpeza.ladoDoTira = tirar.lado ?? 'todos'
  }
  return limpeza
}

export { seloDasPecas, seloDaPeca, selosDasPecas, selosDasPecasDoItem, motivoDoSeloExigido, motivoDoAlvoExigido, mantidaParaComACondicao, mantidaParaNaMecanica, selosNoAlvoDaMecanica } from './daLeitura/selos'
export type { SelosDasPecasDoItem } from './daLeitura/selos'

/** Os lembretes à mão, juntos (a mira mostra um texto só). */
function lembretesDasPecas(mecanica: MecanicaV1): string | null {
  const textos = mecanica.efeitos.flatMap((efeito) => (efeito.tipo === 'aMao' ? [efeito.texto] : []))
  return textos.length === 0 ? null : textos.join(' · ')
}

/**
 * A linha da tabela à mão que as peças dão. Só os campos que as peças
 * preenchem; o resto fica ausente (= "não tem", como na técnica sem linha).
 */
export function linhaDasPecas(nome: string, mecanica: MecanicaV1): MecanicaAMao {
  const linha: MecanicaAMao = { nome }
  if (mecanica.acao !== 'perguntar') linha.acao = mecanica.acao
  if (mecanica.limite.usosPorBatalha !== undefined) linha.usosPorBatalha = mecanica.limite.usosPorBatalha
  if (mecanica.teste.tipo === 'naoErra') linha.semReacao = true
  // Construtor C4: o teste vira a disputa da F2, rolada ao usar; o alvo não reage (a defesa é o teste).
  const disputa = disputaDoTeste(mecanica.teste)
  if (disputa !== null) {
    linha.disputa = disputa
    // P2: com o teste no acerto "com reação", o alvo reage antes (sem o `semReacao`).
    if (!testeRolado(mecanica.teste) || mecanica.teste.noAcerto !== 'comReacao') linha.semReacao = true
  }
  // P3: a técnica sem alvo (a mira abre sem ninguém e aceita lançar).
  if (mecanica.alvo.semAlvo === true) linha.semAlvo = true
  for (const custo of mecanica.custos) {
    if (custo.quando === 'aoUsar' && 'porcento' in custo.quanto && custo.quanto.de === 'maximo') linha.custoDoMaximo = { recurso: custo.recurso, porcento: custo.quanto.porcento }
    // A técnica mantida: o "por vez" é sempre fixo (a leitura confere).
    // P8 (migração das habilidades): a carga por vez mantida vai ao mesmo campo da tabela à mão (`manterNaVez`, `gastaACarga`).
    if (custo.quando === 'porTurno' && 'fixo' in custo.quanto) linha.mantida = { custoPorVez: { recurso: custo.recurso, valor: custo.quanto.fixo }, ...(custo.cargaPorVez === true ? { cargaPorVez: true } : {}) }
    // O "depois" em HP fixo é o "Técnica Incompleta" da Sai Dai Rin: cobra ao lançar, sem bloquear.
    if (custo.quando === 'depois' && custo.recurso === 'hp' && 'fixo' in custo.quanto) linha.custoEmHp = custo.quanto.fixo
  }
  const { dano } = mecanica
  if (dano !== undefined) {
    linha.dano = formulaDoNumero(dano.base)
    // Fase 5 (B13): a perfuração parcial deixa o golpe perfurante, com só aquela parte direto no HP.
    linha.perfurante = dano.perfurante === true || dano.perfuracao !== undefined
    if (dano.perfuracao !== undefined) linha.perfuracao = dano.perfuracao
    // Fase 5 (B17): o 2º golpe das peças pela mesma porta do da tabela (o Rapid Dash).
    // L8 (SAL): e o salto, pela mesma porta.
    if (dano.segundoGolpe !== undefined) linha.segundoGolpe = { fracao: dano.segundoGolpe.fracao, perfurante: dano.segundoGolpe.perfurante, ...(dano.segundoGolpe.salta === undefined ? {} : { salta: dano.segundoGolpe.salta }) }
    if (!dano.multiplicadores.concentracao) linha.semConcentracao = true
  } else {
    linha.perfurante = false
  }
  const { forma, quem } = mecanica.alvo
  const area = areaDaForma(forma)
  // Construtor C3: "a escolher" e "todos" marcam todos na área (quem usa desmarca); "aliados" só os do lado dele.
  if (area !== null) linha.area = { forma: area, quem: quem === 'inimigos' || quem === 'aliados' ? quem : 'todos' }
  // Fase 6: a área longe (em volta de um ponto ou de uma ficha), o alcance e o reviver.
  const centro = centroDaArea(forma)
  if (linha.area !== undefined && centro !== null) linha.area.centro = centro
  if (mecanica.alvo.alcance !== undefined) linha.alcance = mecanica.alvo.alcance
  const reviver = mecanica.efeitos.find((efeito) => efeito.tipo === 'reviver')
  // L6g (LAD): o "Entra no bando de quem ergueu" vai junto (ausente = entra, o padrão).
  if (reviver !== undefined && reviver.tipo === 'reviver') linha.reviver = { ...('porcento' in reviver.volta ? { porcento: reviver.volta.porcento } : { formula: formulaDoNumero(reviver.volta) }), ...(reviver.bando === undefined ? {} : { bando: reviver.bando }) }
  if (forma.tipo === 'varios' && forma.dividirDano === true) linha.divide = { teto: forma.max }
  else if (forma.tipo === 'varios') linha.tetoDeAlvosComDano = forma.max
  else if (forma.tipo === 'um') linha.tetoDeAlvosComDano = 1
  const { noAlvo, emQuemUsa } = selosDasPecas(mecanica)
  const [selo, ...selosAMais] = noAlvo
  if (selo !== undefined) linha.selo = selo
  // Fase 5: os outros selos do golpe e o de quem usa (o golpe os relê com a ficha, para a fórmula dos números: `golpe.ts`).
  if (selosAMais.length > 0) linha.selosAMais = selosAMais
  // Bug do dono (30/11/2026, o Abraço Armado): a técnica mantida que para quando a condição dela sai do alvo.
  const porTurno = mecanica.custos.find((custo) => custo.quando === 'porTurno')
  if (linha.mantida !== undefined && porTurno !== undefined && mantidaParaComACondicao(porTurno, noAlvo)) linha.mantida = { ...linha.mantida, paraComACondicao: true }
  // Pedido do dono (30/11/2026): a espera que começa ao usar.
  if (linha.mantida !== undefined && porTurno?.esperaAoUsar === true) linha.mantida = { ...linha.mantida, esperaAoUsar: true }
  if (emQuemUsa !== null) linha.seloEmQuemUsa = emQuemUsa
  // Kit magnético (lacuna 4): o selo, a etiqueta ou os dois (basta um).
  const { exigeSelo, exigeEtiqueta } = mecanica.alvo
  if (exigeSelo !== undefined || exigeEtiqueta !== undefined) linha.soContraOSelo = { ...(exigeSelo === undefined ? {} : { nome: exigeSelo }), ...(exigeEtiqueta === undefined ? {} : { etiqueta: exigeEtiqueta }), motivo: motivoDoAlvoExigido(exigeSelo, exigeEtiqueta) }
  // Kit magnético (lacuna 5): a caixa "Golpe corpo a corpo" soma o corpo a corpo da raça, como as técnicas à mão.
  // P7 (migração das habilidades): o "sem somar a raça" (o texto da técnica já escreve o bônus), como o Chute da tabela à mão.
  if (mecanica.alvo.corpoACorpo === true) linha.corpoACorpo = { somaDaRaca: mecanica.alvo.corpoACorpoSemRaca !== true }
  // P9 (migração das habilidades): o dreno no fim da vez do selo vai à linha (o motor o lê pelo cartão de quem pôs o selo).
  const comDreno = mecanica.efeitos.find((efeito) => efeito.tipo === 'selo' && efeito.drenoNoFimDaVez !== undefined)
  if (comDreno !== undefined && comDreno.tipo === 'selo' && comDreno.drenoNoFimDaVez !== undefined) linha.drenoNoFimDaVez = { ...comDreno.drenoNoFimDaVez }
  // P11 (migração das habilidades): o selo da passiva que reforça o dono (o motor acha a regra pelo cartão da ficha do dono).
  const reforco = mecanica.efeitos.find((efeito) => efeito.tipo === 'selo' && efeito.danoDoDonoContra !== undefined)
  if (reforco !== undefined && reforco.tipo === 'selo' && reforco.danoDoDonoContra !== undefined) linha.contraOSeloDaPassiva = { dano: reforco.danoDoDonoContra }
  // P12 (migração das habilidades): a Evolução que pede o selo da passiva e a que volta depois do Overload.
  const { evolucao } = mecanica
  if (evolucao?.pedeOSeloDe !== undefined) linha.evoluirPede = { cartaoId: evolucao.pedeOSeloDe, motivo: MOTIVO_DO_EVOLUIR_PEDE }
  if (evolucao?.voltaDepoisDoOverload === true) linha.voltaDepoisDoOverload = true
  // Kit magnético (E3): o Mover (um por técnica: o primeiro vale; o Impacto com casas já virou Mover em `pecasParaOMotor`).
  const mover = mecanica.efeitos.find((efeito) => efeito.tipo === 'mover')
  if (mover !== undefined && mover.tipo === 'mover') linha.mover = moverDaLinha(mover)
  // Kit magnético (E4): a Zona no chão, com a forma da área da técnica (a leitura garante que há área).
  const zona = mecanica.efeitos.find((efeito) => efeito.tipo === 'zona')
  if (zona !== undefined && zona.tipo === 'zona' && linha.area !== undefined) linha.zona = zonaDaLinha(zona, linha.area)
  // Fase 5: a cura em quem usa, o roubo de vida e o item da mochila (a Medicina das peças).
  const curaEmQuemUsa = mecanica.efeitos.find((efeito) => efeito.tipo === 'cura' && efeito.em === 'quemUsa')
  // A parte do máximo em quem usa é recusada na leitura (`lerMecanica`): aqui só chega número ou fórmula.
  if (curaEmQuemUsa !== undefined && curaEmQuemUsa.tipo === 'cura' && !('porcento' in curaEmQuemUsa.quanto)) linha.curaEmQuemUsa = { recurso: curaEmQuemUsa.recurso, formula: formulaDoNumero(semCarga(curaEmQuemUsa.quanto)) }
  const dreno = mecanica.efeitos.find((efeito) => efeito.tipo === 'dreno')
  if (dreno !== undefined && dreno.tipo === 'dreno') linha.curaDoDano = dreno.porcentoDoDano
  // L3 do laboratório (FORA): o "Age fora da vez" (um por técnica).
  const fora = mecanica.efeitos.find((efeito) => efeito.tipo === 'foraDaVez')
  if (fora !== undefined && fora.tipo === 'foraDaVez') linha.foraDaVez = foraDaVezDaLinha(fora)
  // P4 (migração das habilidades): usar liga a Parte seguinte da forma (`subidaDeParte`, pelo cartão montado).
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'sobeDeParte')) linha.sobeDeParte = true
  const item = mecanica.custoEmItem
  if (item !== undefined) {
    linha.gastaItem = item.nome
    if (item.quantos !== 1) linha.gastaItemQuantos = item.quantos
    if (item.itemId !== undefined) linha.gastaItemId = item.itemId
  }
  const limpa = limpezaDasPecas(mecanica)
  if (limpa !== null) linha.limpa = limpa
  if (mecanica.dano?.lado !== undefined) linha.danoSoEm = mecanica.dano.lado
  // L4 (EMQ, nº 9b): o selo do alvo só no lado dele (`seloPegaNoAlvo`).
  const seloComLado = mecanica.efeitos.find((efeito) => efeito.tipo === 'selo' && efeito.em === undefined && efeito.lado !== undefined)
  if (seloComLado !== undefined && seloComLado.tipo === 'selo' && seloComLado.lado !== undefined) linha.seloSoEm = seloComLado.lado
  const lembrete = lembretesDasPecas(mecanica)
  if (lembrete !== null) linha.lembreteNaMira = lembrete
  if (mecanica.reacao !== undefined) linha.reacao = reacaoNaTabela(mecanica.reacao)
  // Versão 5 (PLANO.md D3): as peças novas e o "Ligar e manter". Sem elas (versões 1 a 4) nada muda aqui.
  if (mecanica.uso === 'manter' && linha.mantida === undefined) linha.mantida = { custoPorVez: { recurso: 'sp', valor: 0 } }
  for (const peca of mecanica.pecas ?? []) comAPeca(linha, peca, mecanica)
  return linha
}

export { CHAVE_DO_IMBUIR, RESPOSTA_SEM_IMBUIR, chaveDaPerguntaDaPeca, CHAVE_DA_MARCA, CHAVE_DOS_TURNOS_DO_SELO, CHAVE_DO_ATRIBUTO_DO_SELO, CHAVE_DO_IMBUIR_SEMPRE, RESPOSTA_DE_IMBUIR, motivoDaRespostaVetadaDaPeca, RESPOSTA_DE_MARCAR_PAGANDO, RESPOSTA_DE_MARCAR_PELO_TESTE, invocacaoDaPeca, seloDaCondicao } from './daLeitura/camposDasPecas'

/** As linhas já traduzidas, pela mesma chave da leitura. */
const linhas = new WeakMap<object, MecanicaAMao>()

/**
 * A linha do cartão montado: a das peças, ou (torto, futuro) a linha vazia
 * com o aviso na mira. `null` = o cartão não é montado (vale a tabela).
 */
export function linhaDoCartaoMontado(cartao: Pick<CartaoDaFicha, 'mecanica'> & { nome?: string }): MecanicaAMao | null {
  const guardada = cartao.mecanica
  if (guardada === undefined) return null
  const memoria = linhas.get(guardada)
  if (memoria !== undefined) return memoria
  const lida = mecanicaLidaDoCartao(cartao)
  const nome = cartao.nome?.trim() || 'Técnica montada'
  const linha: MecanicaAMao = lida.tipo === 'pecas' ? linhaDasPecas(nome, lida.mecanica) : { nome, lembreteNaMira: avisoDaMecanica(lida.tipo === 'nenhuma' ? { tipo: 'invalida', motivo: 'vazia' } : lida) }
  linhas.set(guardada, linha)
  return linha
}

/** O aviso do cartão montado que o app não executa; `null` = peças válidas ou cartão de texto. */
export function avisoDoCartaoMontado(cartao: Pick<CartaoDaFicha, 'mecanica'>): string | null {
  const lida = mecanicaLidaDoCartao(cartao)
  return lida.tipo === 'invalida' || lida.tipo === 'futura' ? avisoDaMecanica(lida) : null
}
