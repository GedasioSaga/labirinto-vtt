import type { CartaoDaFicha, Personagem } from '../../personagem'
import { numeroDaFicha } from '../../personagem'
import { NOME_DO_SELO_MAX, type SeloDoGolpe, type SeloPedido } from '../combate'
import { pedidoDaMarca, textoDoPedidoDaMarca } from '../comoMarca'
import type { FormaDaArea } from '../area'
import type { LeituraDaAcao, LeituraDoCusto, LeituraDoTempo } from '../leituraDaFicha'
import type { SoSe } from '../requisitos/soSe'
import type { AtributosDaPassivaAMao, DevolveAMao, VoltaDoGolpe, DiminuiAMao, EfeitoDoGatilhoAMao, ElementoAMao, FormaAMao, GatilhoAMao, InvocacaoAMao, LimpezaAMao, MarcaAMao, MecanicaAMao, MudancaDaResposta, RacaAMao, ReacaoAMao, ResisteAMao, SaidaDaReacaoAMao, UltraAMao } from '../mecanicasAMao'
import type { ArmadilhaDaZonaNoGolpe, ForaDaVezDoGolpe, MoverDoGolpe, ZonaDoGolpe } from '../combate'
import type { OpcaoDaPergunta, PerguntaNaHora } from '../perguntaNaHora'
import { atributoNoMotor, devolveCombinavel, NOME_DA_FADIGA, nomeDoAtributoDaPeca, PECA_DE_PARTIDA, pecasDo, precoDaResposta, type CondicaoDaPeca, type PecaDaMecanica, type PecaDiminui, type PecaGatilho, type PecaInvocacao, type PecaLigada, type PecaMarca, type PecaReageComoSempre, type PecaStatus, type PedidoDaCondicaoPosta } from './pecas'
import type { ReacaoDoTipo } from '../tiposDaHabilidade'
import { lerMecanicaParaOMotor, pecasParaOMotor } from './golpe'
import { avisoDaMecanica, centroDaArea, testeRolado, VERSAO_DA_MECANICA, VIDA_DO_PORCENTO, type Custo, type ArmadilhaDaZona, type FormaDoAlvo, type MecanicaLida, type MecanicaV1, type MultiplicadorExtra, type Numero, type NumeroSimples, type Porcento, type ReacaoDaMecanica } from './modelo'
import { cdDoTeste, disputaDoTeste } from './teste'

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

/**
 * O selo que o golpe põe no acerto; `null` = nenhum. Construtor C5: a regra
 * do selo vem do nome (`condicoes.ts`), e a peça leva o que o nome não diz: o
 * "tira X por vez" (o `porVez` que o lembrete Aplicar usa) e o "até o próximo
 * golpe" (sem turnos: sai quando outro golpe chega nele).
 */
export function seloDasPecas(mecanica: MecanicaV1): SeloDoGolpe | null {
  return selosDasPecas(mecanica).noAlvo[0] ?? null
}

type SeloDaPeca = Extract<MecanicaV1['efeitos'][number], { tipo: 'selo' }>

/**
 * Um selo da peça como o golpe o guarda. Fase 5: os números ("Força +20"; a
 * fórmula é lida na ficha de quem usa, e sem `valorNaFicha` o número da
 * fórmula fica de fora), a regra, a regeneração e o dreno de SP por vez.
 */
export function seloDaPeca(selo: SeloDaPeca, valorNaFicha?: (formula: string) => number | null): SeloDoGolpe {
  const lido: SeloDoGolpe = { nome: selo.nome, turnos: typeof selo.duracao === 'number' ? selo.duracao : null }
  if (selo.natureza !== undefined) lido.natureza = selo.natureza
  const porTurno = selo.porTurno
  // O HP tirado por vez é o de sempre (o lembrete "Aplicar"); o SP tirado é o dreno do fim da vez; o "dá" é a regeneração.
  if (porTurno !== undefined && porTurno.sinal !== 'da' && porTurno.recurso === 'hp') lido.porVez = porTurno.quanto.fixo
  if (selo.duracao === 'proximoGolpe') lido.saiNoProximoGolpe = true
  const mods = (selo.mods ?? []).flatMap((mod) => {
    const valor = 'fixo' in mod.delta ? mod.delta.fixo : (valorNaFicha?.(mod.delta.formula) ?? null)
    const delta = valor === null ? 0 : Math.trunc(valor)
    return delta === 0 ? [] : [{ alvo: mod.alvo, delta }]
  })
  if (mods.length > 0) lido.mods = mods
  if (selo.regra !== undefined) {
    const regra: NonNullable<SeloDoGolpe['regra']> = {}
    if (selo.regra.danoRecebido !== undefined) regra.danoRecebido = selo.regra.danoRecebido
    if (selo.regra.curaRecebida !== undefined) regra.curaRecebida = selo.regra.curaRecebida
    // Fase ED4: o Congelado do tipo do golpe (a reação de quem o tem rola com desvantagem).
    if (selo.regra.reageComDesvantagem === true) regra.reageComDesvantagem = true
    lido.regra = regra
  }
  if (porTurno?.sinal === 'da') lido.regenera = { recurso: porTurno.recurso, quanto: porTurno.quanto.fixo }
  else if (porTurno?.recurso === 'sp') lido.drenaSp = { quanto: porTurno.quanto.fixo, paraQuemUsa: porTurno.paraQuemUsa ?? 0 }
  // Fase C do alcance: o selo que muda o alcance de quem o tem segue para a carta (o host lê na hora do golpe).
  if (selo.alcance !== undefined) lido.alcance = selo.alcance
  // Fase ED4: o teste do selo ("com teste"): o alvo acertado rola antes de o selo entrar (`stores/batalha/selos.ts`).
  // Kit magnético (E3): com a categoria ("contra deslocamento"), a Resiste de quem testa entra.
  if (selo.pega !== undefined) lido.pega = { atributoId: selo.pega.atributo, cd: cdDoTeste(selo.pega.cd), ...(selo.pega.contra === undefined ? {} : { contra: selo.pega.contra }) }
  // Condições personalizáveis (D1, D4, D6): a escolha da condição vai à store, que a resolve ao pôr (`pedidoComACondicao`).
  if (selo.propria !== undefined) lido.propria = selo.propria
  if (selo.ajuste !== undefined) lido.ajuste = selo.ajuste
  return comOPedidoDaCondicao(lido, selo)
}

/** Condições personalizáveis (D6): as pilhas, a força e o "só o nome" de quem põe a condição, no selo do golpe. */
function comOPedidoDaCondicao(lido: SeloDoGolpe, pedido: PedidoDaCondicaoPosta): SeloDoGolpe {
  if (pedido.pilhas !== undefined) lido.pilhas = pedido.pilhas
  if (pedido.forca !== undefined) lido.forca = pedido.forca
  if (pedido.semRegra === true) lido.semRegra = true
  return lido
}

/**
 * Fase 5: os selos do golpe da vez (até 3 no alvo e 1 em quem usa). O selo
 * em quem atacou é da reação (`seloNoAtacanteDasPecas`), nunca do golpe da vez.
 */
export function selosDasPecas(mecanica: MecanicaV1, valorNaFicha?: (formula: string) => number | null): { noAlvo: SeloDoGolpe[]; emQuemUsa: SeloDoGolpe | null } {
  const selos = mecanica.efeitos.filter((efeito): efeito is SeloDaPeca => efeito.tipo === 'selo')
  const emQuemUsa = selos.find((selo) => selo.em === 'quemUsa')
  return { noAlvo: selos.filter((selo) => selo.em === undefined).map((selo) => seloDaPeca(selo, valorNaFicha)), emQuemUsa: emQuemUsa === undefined ? null : seloDaPeca(emQuemUsa, valorNaFicha) }
}

/** Os selos que as peças de atributo do "Ao acertar" do item dão: os do Muda atributo (no alvo e em quem usa) e o do Diminui. */
export interface SelosDasPecasDoItem {
  noAlvo: SeloDoGolpe[]
  emQuemUsa: SeloDoGolpe | null
  diminui: SeloDoGolpe | null
}

/**
 * Pedido de 27/11/2026 ("os itens eles conseguem dar e diminuir status?"): o Muda atributo e o Diminui
 * atributo do "Ao acertar" da arma, do arremesso e da bala, pelo MESMO caminho da técnica montada que
 * bate: a mecânica do golpe que já acertou (ação Livre, sem custo, sem teste, nos inimigos: a de partida
 * do "Ao acertar" do editor do item) com só estas peças, lida para o motor (`pecasParaOMotor`: o Muda
 * atributo vira os selos dos Efeitos, com `nome` = o do item), e os selos dela (`selosDasPecas`, a
 * fórmula na ficha de quem bate) e o do Diminui (`diminuiDaPeca`). As condições do item não entram aqui:
 * vão para a ficha do alvo (`aoAcertarDoItem.ts`). Texto = o motivo da recusa da leitura.
 */
export function selosDasPecasDoItem(pecas: readonly (PecaStatus | PecaDiminui)[], nome: string, valorNaFicha?: (formula: string) => number | null): SelosDasPecasDoItem | string {
  if (pecas.length === 0) return { noAlvo: [], emQuemUsa: null, diminui: null }
  const lida = pecasParaOMotor({ versao: VERSAO_DA_MECANICA, acao: 'livre', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas }, nome)
  if (lida.tipo === 'invalida') return lida.motivo
  const diminui = pecasDo(lida.mecanica.pecas, 'diminui').at(0)
  return { ...selosDasPecas(lida.mecanica, valorNaFicha), diminui: diminui === undefined ? null : diminuiDaPeca(diminui).selo }
}

/** Fase 5: a recusa do alvo sem o selo que a técnica pede (`alvo.exigeSelo`). */
export function motivoDoSeloExigido(nome: string): string {
  return `Só vale em quem tem ${nome}`
}

/** Kit magnético (lacuna 4): "Só vale em quem tem Polarizado ou é Metálico". */
export function motivoDoAlvoExigido(selo: string | undefined, etiqueta: string | undefined): string {
  if (etiqueta === undefined) return motivoDoSeloExigido(selo ?? '')
  return selo === undefined ? `Só vale em quem é ${etiqueta}` : `Só vale em quem tem ${selo} ou é ${etiqueta}`
}

/**
 * Bug do dono (30/11/2026): a técnica mantida (`custo` = o "por vez") para quando a condição que ela põe no alvo sai?
 * Sem condição no alvo, nunca. Com a opção escrita, ela. Sem a opção (a técnica gravada antes): sim quando alguma é
 * "até tirarem" (`turnos: null`); a de prazo em turnos sai sozinha e a técnica seguia, então fica como era.
 */
export function mantidaParaComACondicao(custo: Pick<Custo, 'paraComACondicao'>, noAlvo: readonly Pick<SeloDoGolpe, 'turnos'>[]): boolean {
  if (noAlvo.length === 0) return false
  return custo.paraComACondicao ?? noAlvo.some((selo) => selo.turnos === null)
}

/** `mantidaParaComACondicao` da mecânica como o editor a tem (o tipo do golpe ainda não virou peças): a frase e a caixa do editor. */
export function mantidaParaNaMecanica(mecanica: MecanicaV1): boolean {
  const porTurno = mecanica.custos.find((custo) => custo.quando === 'porTurno')
  return porTurno !== undefined && mantidaParaComACondicao(porTurno, selosNoAlvoDaMecanica(mecanica))
}

/** Os selos que a técnica põe no alvo acertado, com o tipo do golpe já em peças (o mesmo que `linhaDasPecas` vê). */
export function selosNoAlvoDaMecanica(mecanica: MecanicaV1): SeloDoGolpe[] {
  const lida = pecasParaOMotor(mecanica)
  return selosDasPecas(lida.tipo === 'pecas' ? lida.mecanica : mecanica).noAlvo
}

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

// ─── Versão 5: cada peça nova vira campos da linha (D3) ────────────────────

/** A chave da pergunta do Imbuir e a resposta que não imbui (o "Não", sempre grátis). */
export const CHAVE_DO_IMBUIR = 'pecaImbuir'
export const RESPOSTA_SEM_IMBUIR = 'nao'
/** A chave da pergunta N (de 1) da Pergunta na hora, e a da pergunta "Marcar?". */
export function chaveDaPerguntaDaPeca(indice: number): string {
  return `pecaPergunta${indice + 1}`
}
export const CHAVE_DA_MARCA = 'pecaMarca'
/**
 * P5 (migração das habilidades): as chaves das 2 perguntas do Selo pelas respostas (uma peça por técnica). A do número vai
 * ao registro como veio ("turnos: 3", `rotulosDasRespostas`), a mesma da tabela à mão.
 */
export const CHAVE_DOS_TURNOS_DO_SELO = 'turnos'
export const CHAVE_DO_ATRIBUTO_DO_SELO = 'pecaSeloAtributo'
/** P6: a chave da pergunta do Imbuir sem ligar (a de todo golpe do dono) e a resposta que imbui. */
export const CHAVE_DO_IMBUIR_SEMPRE = 'pecaImbuirSempre'
export const RESPOSTA_DE_IMBUIR = 'sim'

/** P6: o Imbuir sem ligar como a pergunta de todo golpe ("Imbuir eletricidade? (+20 de dano, -10 SP)"; "Não" é grátis). */
function emTodoGolpeDoImbuir(elemento: ElementoAMao): NonNullable<MecanicaAMao['emTodoGolpe']> {
  const rotulo = elemento.rotulo.trim().toLocaleLowerCase('pt-BR')
  const preco = [elemento.dano === 0 ? '' : `${elemento.dano > 0 ? '+' : ''}${elemento.dano} de dano`, elemento.custoEmSp === 0 ? '' : `-${elemento.custoEmSp} SP`].filter((parte) => parte !== '').join(', ')
  const opcoes: OpcaoDaPergunta[] = [
    { valor: RESPOSTA_SEM_IMBUIR, rotulo: 'Não' },
    { valor: RESPOSTA_DE_IMBUIR, rotulo: 'Sim' },
  ]
  const pergunta: PerguntaNaHora = { chave: CHAVE_DO_IMBUIR_SEMPRE, texto: `Imbuir ${rotulo}?${preco === '' ? '' : ` (${preco})`}`, para: 'quemUsa', tipo: 'opcoes', opcoes }
  return { pergunta, valor: RESPOSTA_DE_IMBUIR, dano: elemento.dano, custoEmSp: elemento.custoEmSp, rotulo, ...(elemento.desvantagemNoAlvo === true ? { desvantagemNoAlvo: true } : {}) }
}
/** P1: por que o host recusa a resposta que a forma ligada veta (a frase do `respostaVetada` da peça). */
export function motivoDaRespostaVetadaDaPeca(resposta: string): string {
  return `Com a forma ligada não dá para responder "${resposta}"`
}
/** As respostas do "Marcar?" que marcam: o "Sim" (paga o SP; a 1ª, a que o NPC e o robô dão) e, na 'ou', o "Sim, pelo teste" (não paga). */
export const RESPOSTA_DE_MARCAR_PAGANDO = 'sim'
export const RESPOSTA_DE_MARCAR_PELO_TESTE = 'teste'
const SIM_E_NAO: readonly OpcaoDaPergunta[] = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' },
]

/**
 * A peça Invocação como o motor a lê (`InvocacaoAMao`). L2 (versão 8): cada opção nova só vai quando a peça a diz; a
 * peça de antes (v7) sai igual à de sempre (§3.4).
 */
export function invocacaoDaPeca(peca: PecaInvocacao): InvocacaoAMao {
  const invocacao: InvocacaoAMao = { nome: peca.nome, vida: peca.vida, dano: peca.dano, casas: peca.casas, max: peca.max, concentracao: peca.concentracao }
  if (peca.ultra) {
    const ultra: UltraAMao = { carga: peca.carga }
    if (peca.ultraForca !== undefined) ultra.forca = peca.ultraForca
    if (peca.ultraNome !== undefined && peca.ultraNome.trim() !== '') ultra.nome = peca.ultraNome.trim()
    if (peca.ultraImagem !== undefined) ultra.imagem = peca.ultraImagem
    if (peca.ultraTamanho !== undefined) ultra.tamanho = peca.ultraTamanho
    if (peca.ultraTiraComuns === false) ultra.tiraComuns = false
    if (peca.ultraGastaCarga === false) ultra.gastaCarga = false
    invocacao.ultra = ultra
  }
  if (peca.imagem !== undefined) invocacao.imagem = peca.imagem
  if (peca.tamanho !== undefined) invocacao.tamanho = peca.tamanho
  if (peca.porUso !== undefined) invocacao.porUso = peca.porUso
  if (peca.gastaCarga === false) invocacao.gastaCarga = false
  if (peca.reage !== undefined) invocacao.reage = peca.reage.atributo === undefined ? { mod: peca.reage.mod } : { mod: peca.reage.mod, atributo: peca.reage.atributo }
  if (peca.aoNascer !== undefined && peca.aoNascer.length > 0) invocacao.aoNascer = peca.aoNascer
  if (peca.someComODono === true) invocacao.someComODono = true
  if (peca.molde !== undefined) invocacao.molde = peca.molde
  if (peca.molde !== undefined && peca.tecnicas !== undefined) invocacao.tecnicas = peca.tecnicas
  if (peca.comanda === 'dono') invocacao.comanda = 'dono'
  if (peca.nasce === 'colado') invocacao.nasce = 'colado'
  if (peca.dura !== undefined) invocacao.dura = peca.dura
  if (peca.porAtaque === true) invocacao.porAtaque = true
  if (peca.primeiroDano !== undefined) invocacao.primeiroDano = peca.primeiroDano
  return invocacao
}

/** A condição posta por peça, como o golpe a guarda (o nome dá o comportamento, como no selo dos Efeitos). */
export function seloDaCondicao(condicao: CondicaoDaPeca, natureza: 'buff' | 'debuff' = 'debuff'): SeloDoGolpe {
  // LC-2 (nº 5): a variação da peça vai à store como a do selo dos Efeitos (`pedidoComACondicao` a resolve ao pôr).
  // LC-3c (parte 5): a criada na peça também (o mesmo `pedidoComACondicao` a resolve, como a `propria` do selo).
  return comOPedidoDaCondicao({ nome: condicao.nome, turnos: condicao.turnos, natureza, ...(condicao.ajuste === undefined ? {} : { ajuste: condicao.ajuste }), ...(condicao.propria === undefined ? {} : { propria: condicao.propria }) }, condicao)
}

/** O selo de atributos do cartão (o nome do cartão, até o teto do nome do selo), com a natureza pelo sinal. */
function seloDeAtributos(nome: string, turnos: number | null, mods: readonly { atributo: string; valor: number }[]): SeloDoGolpe {
  const natureza = mods.every((mod) => mod.valor > 0) ? 'buff' : 'debuff'
  return { nome: nome.slice(0, NOME_DO_SELO_MAX).trim() || 'Selo', turnos, natureza, mods: mods.map((mod) => ({ alvo: atributoNoMotor(mod.atributo), delta: mod.valor })) }
}

/**
 * As respostas do "Marcar?" pelo que a peça pede (`pedidoDaMarca`, pedido de 27/11/2026, "e/ou"): o "Sim" de
 * quem paga (o SP sai com a técnica; na 'e' é pagar E ter passado no teste), o "Sim, pelo teste" da 'ou' (não
 * paga) e o "Não". Sem SP nem teste, o Sim e o Não de sempre.
 */
function opcoesDoMarcar(peca: PecaMarca): readonly OpcaoDaPergunta[] {
  const pedido = pedidoDaMarca(peca.paga, peca.teste, peca.como)
  const teste = `passou no teste de ${nomeDoAtributoDaPeca(peca.teste)}`
  const sp = `paga ${peca.paga} SP`
  switch (pedido) {
    case 'nada':
      return SIM_E_NAO
    case 'ou':
      return [{ valor: RESPOSTA_DE_MARCAR_PAGANDO, rotulo: `Sim, ${sp}` }, { valor: RESPOSTA_DE_MARCAR_PELO_TESTE, rotulo: `Sim, ${teste}` }, { valor: 'nao', rotulo: 'Não' }]
    default:
      return [{ valor: RESPOSTA_DE_MARCAR_PAGANDO, rotulo: `Sim, ${textoDoPedidoDaMarca(pedido, sp, teste)}` }, { valor: 'nao', rotulo: 'Não' }]
  }
}

/** L3 (FORA): o efeito como o golpe o leva; 'qualquer' = sem "só isto". */
function foraDaVezDaLinha(efeito: Extract<MecanicaV1['efeitos'][number], { tipo: 'foraDaVez' }>): ForaDaVezDoGolpe {
  const fora: ForaDaVezDoGolpe = { de: efeito.de }
  if (efeito.acao !== 'qualquer') fora.so = efeito.acao
  if (efeito.deGraca) fora.deGraca = true
  return fora
}

function marcaDaPeca(peca: PecaMarca): MarcaAMao {
  // Migração das habilidades (rodada 3): a marca "até ser usada" nasce sem turnos (`criarMarca`: o selo não vence; sai no golpe que a usa).
  const marca: MarcaAMao = { selo: { nome: peca.nome, turnos: peca.ateUsada === true ? null : peca.turnos, natureza: 'debuff' }, vezes: peca.vezes, soDoDono: peca.quem === 'dono', some: peca.some, quando: peca.quando }
  if (peca.quando === 'pergunta') marca.pergunta = { chave: CHAVE_DA_MARCA, texto: 'Marcar?', para: 'quemUsa', tipo: 'opcoes', opcoes: opcoesDoMarcar(peca) }
  // O SP e o teste vão sempre: na técnica só o "Marcar?" os cobra (`custoDaMarca`); na passiva (pedido de 27/11/2026)
  // a pergunta "Marcar?" depois do acerto pede os dois em qualquer "quando" (`passivaDaMarca`).
  if (peca.paga > 0) marca.custoEmSp = peca.paga
  if (peca.teste !== '') marca.teste = peca.teste
  // Migração das habilidades (M1): a CD do teste da passiva (a batalha rola d20 + o atributo contra ela).
  if (peca.cd !== undefined) marca.cd = peca.cd
  if (peca.como !== undefined) marca.como = peca.como
  // Kit magnético (lacuna 6): a vantagem e o "só em" da marca.
  if (peca.vantagem === true) marca.vantagem = true
  if (peca.so !== undefined) marca.so = peca.so
  // Condições personalizáveis (§1 linha 3): a caixa "Desvia com desvantagem"; ausente (a peça de antes) = o nome decide (D2, `criarMarca`).
  if (peca.desvDesv !== undefined) marca.desvDesv = peca.desvDesv
  return marca
}

function diminuiDaPeca(peca: PecaDiminui): DiminuiAMao {
  const alvo = atributoNoMotor(peca.atributo)
  const passo = [{ alvo, delta: -peca.valor }]
  const emPorcento: { emPorcento?: true } = peca.modo === 'porcento' ? { emPorcento: true } : {}
  const teto = peca.teto ? { teto: peca.tetoValor } : {}
  const turnos = peca.volta !== 'turnos' ? null : peca.ritmo === 'umaVez' ? peca.dura : peca.voltaEm
  const selo: SeloDoGolpe = { nome: peca.nome, turnos, natureza: 'debuff' }
  // Condições personalizáveis (§1 linha 7): sem a caixa "Com a regra de Lento", o selo é só o nome (nada pelo nome depois).
  if (peca.semRegra === true) selo.semRegra = true
  // O protótipo (`perdaNaRodada`): de uma vez perde no acerto; a cada turno perde no acerto e de novo em cada vez do alvo; "depois de N" começa na vez N+1.
  if (peca.ritmo === 'umaVez' && peca.modo === 'fixo') selo.mods = passo
  else if (peca.ritmo === 'umaVez') selo.queda = { passo, desde: 0, vezes: 1, ...emPorcento }
  else if (peca.ritmo === 'cadaTurno') selo.queda = { passo, desde: 0, ...teto, ...emPorcento }
  else selo.queda = { passo, desde: peca.depoisDe, ...(peca.depoisVezes === 'uma' ? { vezes: 1 } : teto), ...emPorcento }
  return { selo, volta: peca.volta }
}

function gatilhoDaPeca(peca: PecaGatilho, nomeDoCartao: string): GatilhoAMao {
  const efeitos = peca.efeitos.map((efeito): EfeitoDoGatilhoAMao => {
    switch (efeito.tipo) {
      case 'atributo':
        return { tipo: 'selo', em: 'dono', selo: seloDeAtributos(nomeDoCartao, efeito.turnos, [{ atributo: efeito.atributo, valor: efeito.valor }]) }
      case 'recuperar':
        return { tipo: 'recupera', recurso: efeito.recurso, valor: efeito.valor, turnos: efeito.turnos }
      case 'escudo':
        return { tipo: 'escudo', valor: efeito.valor }
      // Mecânica 16: o "até tirarem" do gatilho põe o selo sem turnos (o prazo da peça não vale).
      case 'condSi':
        return { tipo: 'selo', em: 'dono', selo: efeito.ateTirar === true ? { ...seloDaCondicao(efeito.condicao), turnos: null } : seloDaCondicao(efeito.condicao) }
      case 'condAlvo':
        return { tipo: 'selo', em: 'alvo', selo: efeito.ateTirar === true ? { ...seloDaCondicao(efeito.condicao), turnos: null } : seloDaCondicao(efeito.condicao) }
      case 'aviso':
        return { tipo: 'aviso', texto: efeito.texto }
      case 'anula': {
        const { tipo: _tipo, ...regra } = efeito
        return { tipo: 'anula', regra }
      }
      case 'foraDaVez': {
        const fora: Extract<EfeitoDoGatilhoAMao, { tipo: 'foraDaVez' }> = { tipo: 'foraDaVez' }
        if (efeito.acao !== 'qualquer') fora.so = efeito.acao
        if (efeito.deGraca) fora.deGraca = true
        return fora
      }
    }
  })
  const gatilho: GatilhoAMao = { quando: peca.quando, n: peca.n, efeitos }
  if (peca.vezes === 'umaPorBatalha') gatilho.umaPorBatalha = true
  if (peca.vezes === 'umaPorRodada') gatilho.umaPorRodada = true
  if (peca.pergunta) gatilho.pergunta = true
  if (peca.ficaCom !== undefined) gatilho.ficaCom = peca.ficaCom
  // Kit magnético (E2): o "só em" do gatilho de golpe (o disparo confere nos fatos do golpe).
  if (peca.se !== undefined) gatilho.se = peca.se
  // L4 (SOS 1): o "Enquanto", conferido no disparo com o retrato do dono.
  if (peca.soSe !== undefined) gatilho.enquanto = peca.soSe
  // L5 (GAT): o "de quem", conferido no disparo.
  if (peca.deQuem !== undefined) gatilho.deQuem = peca.deQuem
  return gatilho
}

/** O gatilho que é o "avisa o mestre quando o dono cai, uma vez por batalha" de sempre (`avisoAoCair`). */
function avisoAoCairDe(peca: PecaGatilho): string | null {
  const [efeito, ...outros] = peca.efeitos
  const soAviso = efeito !== undefined && efeito.tipo === 'aviso' && outros.length === 0
  return soAviso && peca.quando === 'aoCair' && peca.vezes === 'umaPorBatalha' && !peca.pergunta && peca.ficaCom === undefined ? efeito.texto : null
}

/** A peça vira os campos da linha (D3): os de sempre quando já existem, os novos quando não. */
function comAPeca(linha: MecanicaAMao, peca: PecaDaMecanica, mecanica: MecanicaV1): void {
  switch (peca.tipo) {
    case 'pergunta': {
      // L10 (PCU): a resposta que custa diz o preço no rótulo ("Forte (+20 HP)") e o leva para a mira apagar a que não cabe.
      // P1 (migração das habilidades): a pergunta de escolha de quem usa (o robô Esperto pesa a fórmula que ela troca).
      const perguntas = peca.perguntas.map((pergunta, i): PerguntaNaHora => ({ chave: chaveDaPerguntaDaPeca(i), texto: pergunta.texto, para: 'quemUsa', tipo: 'opcoes', opcoes: pergunta.respostas.map((resposta) => (resposta.custo === undefined ? { valor: resposta.nome, rotulo: resposta.nome } : { valor: resposta.nome, rotulo: `${resposta.nome} (+${precoDaResposta(resposta.custo)})`, custo: resposta.custo })), ...(pergunta.escolha === true ? { escolha: true } : {}) }))
      const mudam = peca.perguntas.flatMap((pergunta, i) =>
        pergunta.respostas.flatMap((resposta): MudancaDaResposta[] => {
          const muda: MudancaDaResposta = { chave: chaveDaPerguntaDaPeca(i), valor: resposta.nome }
          if (resposta.dano !== 0) muda.soma = resposta.dano
          if (resposta.condicao !== undefined) muda.selo = seloDaCondicao(resposta.condicao)
          if (resposta.perfuracao === 100) muda.perfurante = true
          else if (resposta.perfuracao > 0) muda.perfuracao = resposta.perfuracao
          if (resposta.bate !== undefined) muda.bate = resposta.bate
          // Kit magnético (E3): na pergunta que move em alguma resposta, a resposta que não move tira o Mover (`null`).
          if (pergunta.respostas.some((outra) => outra.mover !== undefined)) muda.mover = resposta.mover === undefined ? null : { rumo: resposta.mover.rumo, casas: resposta.mover.casas }
          // L10 (PCU): o preço da resposta, cobrado com a técnica (`custoDaPergunta`).
          if (resposta.custo !== undefined) muda.custo = { recurso: resposta.custo.recurso, valor: resposta.custo.valor }
          // P1: a fórmula do dano no lugar da da técnica (a mesma `MudancaDaResposta.dano` da tabela à mão).
          if (resposta.formula !== undefined) muda.dano = resposta.formula
          return Object.keys(muda).length > 2 ? [muda] : []
        }),
      )
      // P1: a resposta que a forma ligada veta (uma por técnica: a leitura recusa a 2ª).
      peca.perguntas.forEach((pergunta, i) => {
        for (const resposta of pergunta.respostas) {
          if (resposta.naoValeCom !== undefined) linha.respostaVetada = { chave: chaveDaPerguntaDaPeca(i), valor: resposta.nome, formaId: resposta.naoValeCom, motivo: motivoDaRespostaVetadaDaPeca(resposta.nome) }
        }
      })
      linha.perguntas = [...(linha.perguntas ?? []), ...perguntas]
      if (mudam.length > 0) linha.respostasMudam = [...(linha.respostasMudam ?? []), ...mudam]
      if (peca.npc === 'primeira') linha.npcRespondeAPrimeira = true
      return
    }
    case 'imbuir': {
      const elementos = peca.elementos.map((elemento, i): ElementoAMao => {
        const lido: ElementoAMao = { valor: elemento.id === 'proprio' ? `proprio${i + 1}` : elemento.id, rotulo: elemento.nome, dano: elemento.dano, custoEmSp: elemento.sp }
        if (elemento.condicao !== undefined) lido.selo = seloDaCondicao(elemento.condicao)
        if (elemento.desvantagem) lido.desvantagemNoAlvo = true
        return lido
      })
      // Sem elemento ligado, não pergunta nada (o resumo diz).
      if (elementos.length === 0) return
      // P6 (migração das habilidades): sem ligar, a pergunta de todo golpe do dono (o mesmo `emTodoGolpe` da tabela à mão).
      const [unico] = elementos
      if (peca.sempre === true && unico !== undefined) {
        linha.emTodoGolpe = emTodoGolpeDoImbuir(unico)
        return
      }
      const opcoes: OpcaoDaPergunta[] = [{ valor: RESPOSTA_SEM_IMBUIR, rotulo: 'Não' }, ...elementos.map((elemento) => ({ valor: elemento.valor, rotulo: elemento.rotulo }))]
      linha.imbuir = { pergunta: { chave: CHAVE_DO_IMBUIR, texto: 'Imbuir?', para: 'quemUsa', tipo: 'opcoes', opcoes }, elementos, ...(peca.valeEm === undefined ? {} : { valeEm: peca.valeEm }) }
      return
    }
    case 'gatilho': {
      const aviso = avisoAoCairDe(peca)
      if (aviso !== null && linha.avisoAoCair === undefined) linha.avisoAoCair = aviso
      else linha.gatilhos = [...(linha.gatilhos ?? []), gatilhoDaPeca(peca, linha.nome)]
      return
    }
    case 'raca': {
      const raca: RacaAMao = {}
      if (peca.corta) raca.reducao = { nome: linha.nome, porcento: peca.cortaPorcento }
      if (peca.soma && peca.somaEm === 'corpo') raca.somaCorpoACorpo = peca.somaValor
      if (peca.soma && peca.somaEm === 'fisico') raca.somaNosFisicos = peca.somaValor
      if (peca.naoDesvia && peca.naoDesviaQuem === 'dono') raca.soDefende = true
      if (peca.naoDesvia && peca.naoDesviaQuem === 'alvo') raca.alvoNaoDesvia = true
      if (peca.soSe !== undefined) raca.enquanto = peca.soSe
      linha.raca = raca
      return
    }
    case 'transformacao': {
      const forma: FormaAMao = { acoesAMais: peca.acoes, danoRecebido: peca.danoRecebido, deslocamento: peca.deslocamento, deslocamentoMax: peca.deslocamentoMax }
      if (peca.grupo.trim() !== '') forma.grupo = peca.grupo.trim()
      // D10: a marca da forma é a da peça Marca de partida (só o dono aproveita, o dobro, some no golpe). Condições
      // personalizáveis (§1 linha 5): com `marcaComo`, as opções da peça Marca no lugar das de partida.
      if (peca.marca) forma.marca = marcaDaPeca(peca.marcaComo === undefined ? PECA_DE_PARTIDA.marca : { ...PECA_DE_PARTIDA.marca, ...peca.marcaComo })
      // §1 linha 6: a condição que vem quando a forma acaba (`fadigaCond`; ausente = a Fadiga). Os números próprios valem com ela.
      const nomeDaFadiga = peca.fadigaCond ?? NOME_DA_FADIGA
      // Transformações (M1, D1): a Fadiga que tira X% de todos os atributos; o motor faz a conta com a ficha ao acabar.
      if (peca.fadiga && peca.fadigaPorcento !== undefined) {
        forma.fadiga = { nome: nomeDaFadiga, turnos: peca.fadigaTurnos, natureza: 'debuff' }
        forma.fadigaPorcento = peca.fadigaPorcento
        if (peca.fadigaMaximos === true) forma.fadigaMaximos = true
      } else if (peca.fadiga && peca.fadigaMods.length > 0) forma.fadiga = seloDeAtributos(nomeDaFadiga, peca.fadigaTurnos, peca.fadigaMods)
      else if (peca.fadiga) forma.fadiga = { nome: nomeDaFadiga, turnos: peca.fadigaTurnos, natureza: 'debuff' }
      // L10b (FRM): as partes novas vão como gravadas (o motor as lê em stores/batalha/formas.ts).
      if (peca.aoLigar !== undefined) forma.aoLigar = peca.aoLigar
      if (peca.escudo !== undefined) forma.escudo = peca.escudo
      // M3 (D3): o Escudo pelo atributo; o motor lê o valor na ficha quando a forma liga (`escudoDaFormaAoLigar`).
      if (peca.escudoDe !== undefined) forma.escudoDe = peca.escudoDe
      if (peca.acabaQuando !== undefined) forma.acabaQuando = peca.acabaQuando
      if (peca.aoAcabar !== undefined) forma.aoAcabar = peca.aoAcabar
      // M1 (D12): o Desfazer fica bloqueado até o fim da batalha.
      if (peca.travada === true) forma.travada = true
      // M2 (D5): sem recurso, desce e cobra a Parte de baixo.
      if (peca.semRecurso !== undefined) forma.semRecurso = peca.semRecurso
      // M4 (D8, D7): a aura da forma e quem controla vão como gravados (a tela lê em `auraNaTela`, o motor em `controleDaForma`).
      if (peca.aura !== undefined) forma.aura = peca.aura
      if (peca.controle !== undefined) forma.controle = peca.controle
      if (peca.atacaAliados === true) forma.atacaAliados = true
      linha.forma = forma
      if (peca.dura > 0) linha.duraVezesDoDono = peca.dura
      if (mecanica.limite.overload === true && peca.naoErra) linha.golpesSaoOverload = true
      return
    }
    case 'diminui':
      linha.diminui = diminuiDaPeca(peca)
      return
    case 'marca':
      linha.marca = marcaDaPeca(peca)
      return
    case 'invocacao':
      linha.invocacao = invocacaoDaPeca(peca)
      return
    case 'devolve': {
      // P10 (migração das habilidades): o rebate vai ao campo da tabela à mão (`rebate`, que o motor joga na saída Contra), e
      // sem o `devolve` (a peça de rebate não divide nem escolhe). A soma é o atributo da peça, como a fórmula da tabela ("Força").
      if (peca.doQueChega !== undefined) {
        const perto: FormaDaArea | undefined = peca.doQueChega.perto === undefined ? undefined : { ...peca.doQueChega.perto }
        linha.rebate = { soma: peca.soma === '' ? '0' : nomeDoAtributoDaPeca(peca.soma), ...(perto === undefined ? {} : { perto }) }
        return
      }
      const devolve: DevolveAMao = { escolha: peca.escolha, divididoPor: peca.divide }
      if (peca.soma !== '') devolve.soma = nomeDoAtributoDaPeca(peca.soma)
      // L3: a peça nova leva a volta inteira (a de antes segue pelo ÷ de sempre).
      if (devolveCombinavel(peca)) {
        const volta: VoltaDoGolpe = { divididoPor: peca.divide, de: peca.de ?? 'tomou', quando: peca.quando ?? 'sempre', revida: peca.revida === true }
        if (peca.porcento !== undefined) volta.porcento = peca.porcento
        if (devolve.soma !== undefined) volta.soma = devolve.soma
        if (peca.comReacao === true) volta.comReacao = true
        devolve.volta = volta
      }
      linha.devolve = devolve
      return
    }
    // Kit magnético (E3): a Resiste da passiva, com o nome da técnica para o registro ("resiste com vantagem (Âncora)").
    case 'resiste': {
      const resiste: ResisteAMao = { nome: linha.nome, contra: peca.contra, como: peca.como }
      // L4 (SOS 1): o `enquanto` de antes (acumulador no nível) é o estado "contador" do mesmo componente do "Enquanto".
      const deAntes: SoSe = peca.enquanto === undefined ? [] : [{ id: 's0', tipo: 'contador', acumulador: { ...peca.enquanto.acumulador }, nivel: peca.enquanto.nivel }]
      const enquanto = [...deAntes, ...(peca.soSe ?? [])]
      if (enquanto.length > 0) resiste.enquanto = enquanto
      if (peca.testaSempre !== undefined) resiste.testaSempre = { atributoId: atributoNoMotor(peca.testaSempre.atributo), cd: peca.testaSempre.cd }
      linha.resiste = resiste
      return
    }
    // P5 (migração das habilidades): as 2 perguntas, o selo montado com elas, o "só nos aliados" e o Atacar reforçado,
    // nos MESMOS campos da tabela à mão (o motor os acha pelo cartão: `seloDaMecanica`, `ataqueComOSelo`).
    case 'seloPelasRespostas': {
      const turnos: PerguntaNaHora = { chave: CHAVE_DOS_TURNOS_DO_SELO, texto: `Quantos turnos dura ${peca.nome}?`, para: 'quemUsa', tipo: 'numero', minimo: peca.turnos.minimo, maximo: peca.turnos.maximo }
      const atributo: PerguntaNaHora[] =
        peca.atributo === undefined ? [] : [{ chave: CHAVE_DO_ATRIBUTO_DO_SELO, texto: `Qual atributo ganha ${peca.nome}?`, para: 'quemUsa', tipo: 'opcoes', opcoes: peca.atributo.opcoes.map((id) => ({ valor: atributoNoMotor(id), rotulo: nomeDoAtributoDaPeca(id) })) }]
      linha.perguntas = [...(linha.perguntas ?? []), turnos, ...atributo]
      linha.seloDasRespostas = { nome: peca.nome, natureza: peca.natureza, turnosDe: CHAVE_DOS_TURNOS_DO_SELO, ...(peca.atributo === undefined ? {} : { mod: { atributoDe: CHAVE_DO_ATRIBUTO_DO_SELO, formula: peca.atributo.formula } }) }
      if (peca.soNosAliados === true) linha.seloSoNosAliados = true
      const reforco = peca.reforcaOAtacar
      if (reforco !== undefined) linha.ataqueBasico = { enquanto: peca.nome, golpes: reforco.golpes, soma: reforco.formula, selo: seloDaCondicao(reforco.condicao) }
      return
    }
    // O "Muda atributo" já virou selo dos Efeitos na leitura do motor (`pecasParaOMotor`, golpe.ts). L4 (SOS 1): na
    // passiva, ele soma no dono enquanto o "Enquanto" valer (`bonusDasPassivas`), sem selo.
    case 'status':
      if (mecanica.uso === 'passiva') {
        const atributos: AtributosDaPassivaAMao = { nome: linha.nome, mods: peca.itens.map((item) => ({ alvo: atributoNoMotor(item.atributo), delta: item.valor })) }
        if (peca.soSe !== undefined) atributos.enquanto = peca.soSe
        linha.atributosDaPassiva = atributos
      }
      return
  }
}

/** Kit magnético (E3): o efeito Mover como o golpe o leva (o teste na forma da disputa, a condição como selo). */
function moverDaLinha(mover: Extract<MecanicaV1['efeitos'][number], { tipo: 'mover' }>): MoverDoGolpe {
  const lido: MoverDoGolpe = { quem: mover.quem, rumo: mover.rumo, casas: mover.casas }
  if (mover.teste !== undefined) lido.teste = { atributoId: mover.teste.atributo, cd: cdDoTeste(mover.teste.cd), contra: 'deslocamento' }
  if (mover.colisao !== undefined) lido.colisao = mover.colisao
  if (mover.aoChegarColado !== undefined) lido.aoChegarColado = seloDaCondicao(mover.aoChegarColado)
  // L7 (MOV): os rumos novos (a casa e o centro chegam do pedido da mira, no golpe).
  if (mover.ate !== undefined) lido.ate = mover.ate
  if (mover.pelo !== undefined) lido.pelo = mover.pelo
  if (mover.metal === true) lido.metal = true
  if (mover.de !== undefined) lido.de = mover.de
  return lido
}

/** Kit magnético (E4): a Zona como o golpe a leva (a forma da área, o teste na forma da disputa, a condição como selo). */
function zonaDaLinha(zona: Extract<MecanicaV1['efeitos'][number], { tipo: 'zona' }>, area: NonNullable<MecanicaAMao['area']>): ZonaDoGolpe {
  return {
    rodadas: zona.rodadas,
    presa: zona.presa,
    forma: area.forma,
    longe: area.centro !== undefined,
    ...(zona.bloqueia === undefined ? {} : { bloqueia: zona.bloqueia }),
    // L8 (ARM): o dano entra no golpe (`golpe.ts`), com a ficha de quem pôs; aqui fica 0.
    ...(zona.armadilha === undefined ? {} : { armadilha: armadilhaDaLinha(zona.armadilha) }),
    pegas: zona.pegas.map((pega) => ({
      quem: pega.quem,
      // A pega nos aliados (o Campo Magnético) é positiva: o "tira as negativas" não a leva.
      selo: seloDaCondicao(pega.condicao, pega.quem === 'aliados' ? 'buff' : 'debuff'),
      ...(pega.teste === undefined ? {} : { teste: { atributoId: pega.teste.atributo, cd: cdDoTeste(pega.teste.cd), ...(pega.teste.contra === undefined ? {} : { contra: pega.teste.contra }) } }),
    })),
  }
}

/** L8 (ARM): a armadilha da peça como o golpe a leva (o teste na forma do selo, como o da pega). */
function armadilhaDaLinha(armadilha: ArmadilhaDaZona): ArmadilhaDaZonaNoGolpe {
  const { teste } = armadilha
  return {
    quem: armadilha.quem,
    dano: 0,
    disparos: armadilha.disparos,
    escondida: armadilha.escondida === true,
    ...(teste === undefined ? {} : { teste: { atributoId: teste.atributo, cd: cdDoTeste(teste.cd), ...(teste.contra === undefined ? {} : { contra: teste.contra }) } }),
  }
}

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
