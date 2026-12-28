import { anulacaoNoGolpe } from '../batalha/anulacaoNoGolpe'
import { tiposDaCausaDoCartao } from '../batalha/golpe'
import { bateDasRespostas, bateDoCartao, type ChaveDaMecanica } from '../batalha/mecanicasAMao'
import type { RespostasDoPedido } from '../batalha/perguntaNaHora'
import {
  acrescimosDoDanoCausado,
  acrescimosDosSelos,
  danoComAsReducoes,
  danoComOsAcrescimos,
  reducoesDoDano,
  reducoesDoDanoCausado,
  reducoesDosSelos,
} from '../batalha/reducaoDoDano'
import { nomesDosSelos } from '../batalha/requisitos/montar'
import type { TurnosDaCena } from '../batalha/turnos'
import type { TipoDoGolpe } from '../condicoes/modelo'
import { numeroDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, recursoDoEscudo, vidaDoPersonagem } from '../vidaDaFicha'

/**
 * A ESTRATÉGIA ESPERTA DO ROBÔ (balanceador completo, docs/design/balanceador-completo/PLANO.md §6, B9). A Esperta é a
 * Simples (o robô de `robo.ts`) mais as contas daqui, que `robo.ts` chama só com `OpcoesDoRobo.estrategia === 'esperta'`:
 *  (a) ABATE: o inimigo que cai com o melhor golpe de agora vem antes do sugerido (`alvoDoAbate`);
 *  (b) DANO ESPERADO: o golpe pesa pelo que chega no alvo, com o "toma 0" e os cortes que o motor aplica (o que o alvo
 *      anula, resiste e recebe a mais pelos selos, a forma, a raça e a Determinação, e o dano causado de quem bate),
 *      não pelo dano cru (`danoEsperado`, a mesma conta de `acertoComOsCortes` da store do golpe);
 *  (c) o apoio sem a regra da rodada ímpar quando não há abate (a decisão mora em `robo.ts`, `preparoDaVez`);
 *  (g) o Buff com número de dano que mira inimigo vira golpe, com o selo que a mira manda (`papelDaTecnica` em `robo.ts`).
 * O resto da B9 (a Pergunta na hora pela resposta de mais dano, as formas completas e o acumulador gasto no abate) está
 * escrito no plano, na B9b, com o recorte.
 *
 * Puro: sem store, sem React. Importa só do motor (nunca de `robo.ts`: a Esperta é chamada por ele).
 */

/** O d20 do teste do "Anula o dano" da passiva na conta do esperado: a média do dado (o robô não sabe o que vai sair). */
const D20_DA_CONTA = 10

/**
 * Os tipos do dano do golpe, cada um uma vez, como o motor os lê para os cortes: como ele bate (a resposta vence o
 * gravado) e o que as peças causam (Queimadura = Fogo; L8f: a mesma conta do motor, `tiposDaCausaDoCartao`, que lê a
 * mecânica crua). O Atacar lê a arma (`cartao` = a arma; `null` = sem arma). Fica de fora o elemento do Imbuir (o rótulo
 * da resposta), que o motor também conta. Vazio = qualquer tipo.
 */
export function tiposDoGolpeDoRobo(cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined): TipoDoGolpe[] {
  if (cartao === null) return []
  const tipos = new Set<TipoDoGolpe>()
  const bate = bateDasRespostas(cartao, respostas) ?? bateDoCartao(cartao)
  if (bate !== null) tipos.add(bate)
  for (const tipo of tiposDaCausaDoCartao(cartao)) tipos.add(tipo)
  return [...tipos]
}

/** O golpe que a Esperta pesa num alvo: quem bate, quem toma, o nome e os tipos (para as exceções e os cortes) e o dano cru. */
export interface GolpeQueAEspertaPesa {
  turnos: TurnosDaCena
  sistema: SistemaDeRpg
  atacante: Personagem
  atacanteTokenId: string
  alvo: Personagem
  alvoTokenId: string
  /** O nome do golpe (a exceção "a não ser que o golpe tenha X" compara com ele). */
  nome: string
  tipos: readonly TipoDoGolpe[]
  /** O dano cru que o robô manda no pedido. */
  dano: number
  /** B26: a luta sem as passivas que disparam sozinhas: o "Anula o dano" do alvo não conta. Ausente = conta. */
  semPassivas?: boolean
}

/**
 * (b) O dano que chega no alvo, pela mesma ordem do motor (`acertoComOsCortes`): o "toma 0" (o corte de 100%, a
 * Intangível, o "Anula o dano" da passiva, com o d20 da média), depois as % (forma, raça, Determinação, selos do alvo
 * pelo tipo, dano causado de quem bate) e por último os números ("recebe +10"). Sem marca nem reação: elas não mudam qual
 * golpe vale mais no mesmo alvo.
 */
export function danoEsperado(golpe: GolpeQueAEspertaPesa): number {
  const { turnos, sistema, alvo, alvoTokenId, atacanteTokenId, tipos } = golpe
  if (golpe.dano <= 0) return 0
  const doAlvo = [...reducoesDoDano(alvo, sistema, turnos.combate?.[alvo.id], nomesDosSelos(turnos.selos, alvoTokenId)), ...reducoesDosSelos(turnos.selos, alvoTokenId, tipos)]
  const anulacao = anulacaoNoGolpe({
    turnos,
    golpe: { nome: golpe.nome, atacanteTokenId, tipos: [...tipos] },
    alvoTokenId,
    alvo,
    sistema,
    atacante: golpe.atacante,
    reducoes: doAlvo,
    nomeDoAlvo: alvo.nome,
    rolarD20: () => D20_DA_CONTA,
    dano: golpe.dano,
    semPassivas: golpe.semPassivas === true,
  })
  const depoisDoAnula = anulacao !== null && anulacao.anulou ? anulacao.dano : golpe.dano
  if (depoisDoAnula <= 0) return 0
  const reducoes = [...doAlvo, ...reducoesDoDanoCausado(turnos.selos, atacanteTokenId)]
  const acrescimos = [...acrescimosDosSelos(turnos.selos, alvoTokenId, tipos), ...acrescimosDoDanoCausado(turnos.selos, atacanteTokenId)]
  return danoComOsAcrescimos(danoComAsReducoes(depoisDoAnula, reducoes), acrescimos)
}

/**
 * B10f ("Ficou da B10e" (a)): o Escudo de agora como o motor o guarda e o gasta: o número da ficha, sem o limite do máximo
 * (a Barreira soma sem teto, `curaDoRecurso.ts`, e o dano gasta o número inteiro, `ajustesDoDano` em `reacao.ts`). `null` =
 * o sistema sem Escudo, ou a ficha que não conta Escudo (sem máximo, como `vidaDoPersonagem` a lê).
 * R1 do bloco 15 (regra do dono: o hash antigo do guarda não muda): a leitura sem teto vem da opção `escudoAcimaDoMaximo`;
 * `acimaDoMaximo` falso = a leitura de antes da B10f, o Escudo limitado ao máximo (`vidaDoPersonagem`).
 */
export function escudoDeAgora(personagem: Personagem, sistema: SistemaDeRpg, acimaDoMaximo: boolean): number | null {
  const recurso = recursoDoEscudo(sistema)
  const ateOMaximo = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  if (recurso === null || ateOMaximo === null) return null
  return Math.max(0, acimaDoMaximo ? numeroDaFicha(personagem.recursos, recurso.id) : ateOMaximo.atual)
}

/**
 * O que o golpe precisa tirar para derrubar a ficha agora: a vida e o Escudo de pé (`escudoDeAgora`, pela opção
 * `escudoAcimaDoMaximo`). `null` = sem vida legível (nunca é abate).
 */
export function quantoFaltaParaCair(personagem: Personagem, sistema: SistemaDeRpg, escudoAcimaDoMaximo: boolean): number | null {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  if (vida === null) return null
  return Math.max(0, vida.atual) + (escudoDeAgora(personagem, sistema, escudoAcimaDoMaximo) ?? 0)
}

/** Um inimigo que a Esperta olha para o abate: quanto falta para cair, o melhor golpe esperado nele agora e o quanto ele bate. */
export interface InimigoNoAbate<T> {
  quem: T
  /** `quantoFaltaParaCair`; `null` = sem vida legível. */
  falta: number | null
  /** O melhor golpe de agora nele, já com o `danoEsperado`; 0 = nada sai. */
  melhorGolpe: number
  /** O quanto ele bate (o golpe mais forte da ficha): no empate de abates, cai primeiro quem bate mais. */
  ameaca: number
}

/**
 * (a) ABATE: o inimigo que cai com o melhor golpe de agora (o esperado chega à vida mais o Escudo). Mais de um: o que bate
 * mais; empate, a ordem de `inimigos` (do mais ferido ao menos, a do robô). Nenhum: `undefined` (vale o sugerido).
 */
export function alvoDoAbate<T>(inimigos: readonly InimigoNoAbate<T>[]): T | undefined {
  let escolhido: InimigoNoAbate<T> | undefined
  for (const inimigo of inimigos) {
    if (inimigo.falta === null || inimigo.melhorGolpe <= 0 || inimigo.melhorGolpe < inimigo.falta) continue
    if (escolhido === undefined || inimigo.ameaca > escolhido.ameaca) escolhido = inimigo
  }
  return escolhido?.quem
}
