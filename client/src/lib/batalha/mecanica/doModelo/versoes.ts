import { type CondicaoDaPeca, devolveCombinavel, GATILHOS_DE_PERTO, invocacaoDaVersao8, type PecaDaMecanica, type PedidoDaCondicaoPosta } from '../pecas'
import { NOME_DO_SELO_MAX } from '../../combate'
// Condições personalizáveis (E2): só funções (nenhuma chamada no topo do módulo), então o ciclo condicoes ↔ mecanica não pesa na carga.
import { type AjusteDaCondicao, type CondicaoNaHabilidade, pecasComCritico } from '../../../condicoes/modelo'
import { centroDaArea, type Efeito, type GolpeDaMecanica, type MecanicaV2, type RegraQuePoeCondicao, testeRolado } from './tipos'
import { extraDaVersao10 } from './leituraDoDano'
import { baseDaVersao10 } from './leitor'

/** Quando a mecânica precisa de cada versão (`precisaDaVersao2` a `precisaDaVersao18`) e a migração da 1 para a 2 (parte de `modelo.ts`, que reexporta tudo). */

/** O golpe com o que vale: sem tipo nenhum (nem como bate, nem o que causa) = `undefined` (o cartão não precisa da 4). */
export function golpeQueVale(golpe: GolpeDaMecanica | undefined): GolpeDaMecanica | undefined {
  if (golpe === undefined) return undefined
  const causa = golpe.causa === undefined || golpe.causa.length === 0 ? undefined : golpe.causa
  if (golpe.bate === undefined && causa === undefined) return undefined
  return { ...(golpe.bate === undefined ? {} : { bate: golpe.bate }), ...(causa === undefined ? {} : { causa }) }
}

/** Fase ED4: o selo com peça que só a 4 diz (o teste do selo, `pega`, ou o "reage com desvantagem" da regra, o Congelado). */
export function seloDaVersao4(efeito: Efeito): boolean {
  return efeito.tipo === 'selo' && (efeito.pega !== undefined || efeito.regra?.reageComDesvantagem === true)
}

/**
 * Versão 4: a mecânica tem peça que só a 4 diz (fase ED1: o tipo do golpe; ED4: o teste do selo e o
 * "reage com desvantagem" nos Efeitos; o "+N" no acumulador mora na definição do acumulador, não
 * aqui). Quem grava usa a 4 só nesse caso: o app de antes (que lê até a 3) lê a 4 como "atualize o
 * app" e o cartão fica à mão sem perder nada; toda outra mecânica continua 1, 2 ou 3.
 */
export function precisaDaVersao4(mecanica: Pick<MecanicaV2, 'golpe' | 'efeitos'>): boolean {
  return golpeQueVale(mecanica.golpe) !== undefined || mecanica.efeitos.some(seloDaVersao4)
}

/**
 * Versão 5 (PLANO.md D1): a mecânica tem peça nova (`pecas`) ou uso novo ('passiva', 'manter'). Quem
 * grava usa a 5 só nesse caso: o app de antes (que lê até a 4) lê a 5 como "atualize o app" e o cartão
 * fica à mão sem perder nada; toda outra mecânica continua 1 a 4.
 */
export function precisaDaVersao5(mecanica: Pick<MecanicaV2, 'uso' | 'pecas'>): boolean {
  return (mecanica.pecas !== undefined && mecanica.pecas.length > 0) || mecanica.uso === 'passiva' || mecanica.uso === 'manter'
}

/** A peça só da 6: os Valores da ficha, o "Vale em" do Imbuir, o "só em" do gatilho e a Marca x1, com vantagem ou "só em". */
function pecaDaVersao6(peca: PecaDaMecanica): boolean {
  if (peca.tipo === 'valor') return true
  if (peca.tipo === 'imbuir') return peca.valeEm !== undefined
  if (peca.tipo === 'gatilho') return peca.se !== undefined
  if (peca.tipo === 'marca') return peca.vezes === 1 || peca.vantagem === true || peca.so !== undefined
  // E3: o Resiste e a resposta da Pergunta que puxa ou empurra.
  if (peca.tipo === 'resiste') return true
  if (peca.tipo === 'pergunta') return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => resposta.mover !== undefined))
  return false
}

/** E3: o efeito só da 6: o Mover e o selo com teste de categoria. */
function efeitoDaVersao6(efeito: Efeito): boolean {
  return efeito.tipo === 'mover' || efeito.tipo === 'zona' || (efeito.tipo === 'selo' && efeito.pega?.contra !== undefined)
}

/** E3: o tipo do golpe com teste de categoria ("com teste" contra deslocamento). */
function golpeComCategoria(golpe: GolpeDaMecanica | undefined): boolean {
  if (golpe === undefined) return false
  const regras: readonly RegraQuePoeCondicao[] = [...(golpe.bate === undefined || golpe.bate.tipo === 'perfurante' ? [] : [golpe.bate.regra]), ...(golpe.causa ?? []).map((causa) => causa.regra)]
  return regras.some((regra) => regra.teste?.contra !== undefined)
}

/**
 * Versão 6 (kit magnético, PLANO.md D1): a mecânica usa um campo novo (a Ação de Movimento, o corpo a
 * corpo, a etiqueta exigida, o alcance ou a área do valor da ficha, ou uma peça só da 6). Quem grava usa a
 * 6 só nesse caso: o app de antes (que lê até a 5) lê a 6 como "atualize o app" e o cartão fica à mão sem
 * perder nada; toda outra mecânica continua gravada como 1 a 5.
 */
export function precisaDaVersao6(mecanica: Pick<MecanicaV2, 'acao' | 'alvo' | 'pecas'> & Partial<Pick<MecanicaV2, 'efeitos' | 'teste' | 'golpe'>>): boolean {
  const { alvo } = mecanica
  if (mecanica.acao === 'movimento' || alvo.corpoACorpo === true || alvo.exigeEtiqueta !== undefined || alvo.alcanceDoValor !== undefined || alvo.areaDoValor !== undefined) return true
  // E3: o Mover, o teste com categoria (o da técnica, o do selo e o do tipo do golpe) e o Resiste.
  if ((mecanica.efeitos ?? []).some(efeitoDaVersao6) || golpeComCategoria(mecanica.golpe)) return true
  if (mecanica.teste !== undefined && testeRolado(mecanica.teste) && mecanica.teste.contra !== undefined) return true
  return (mecanica.pecas ?? []).some(pecaDaVersao6)
}

/** Condições personalizáveis (D6): a condição posta com pilhas, força ou "só o nome". */
function pedidoDaVersao7(pedido: PedidoDaCondicaoPosta | undefined): boolean {
  return pedido !== undefined && (pedido.pilhas !== undefined || pedido.forca !== undefined || pedido.semRegra === true)
}

/** O efeito só da 7: o selo com a condição escolhida (variação, própria, pilhas, força, "só o nome"), e a condição da zona e do puxão com o pedido. */
function efeitoDaVersao7(efeito: Efeito): boolean {
  if (efeito.tipo === 'selo') return efeito.ajuste !== undefined || efeito.propria !== undefined || pedidoDaVersao7(efeito)
  if (efeito.tipo === 'zona') return efeito.pegas.some((pega) => pedidoDaVersao7(pega.condicao))
  if (efeito.tipo === 'mover') return pedidoDaVersao7(efeito.aoChegarColado)
  return false
}

/** A peça só da 7: o "desvia" e o x1 sozinho da Marca, o "só o nome" do Diminui, a marca e o fim da forma, e o pedido nas condições das peças. */
function pecaDaVersao7(peca: PecaDaMecanica): boolean {
  switch (peca.tipo) {
    case 'marca':
      return peca.desvDesv !== undefined || (peca.vezes === 1 && peca.vantagem !== true)
    case 'diminui':
      return peca.semRegra === true
    case 'transformacao':
      return peca.marcaComo !== undefined || peca.fadigaCond !== undefined
    case 'pergunta':
      return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => pedidoDaVersao7(resposta.condicao)))
    case 'imbuir':
      return peca.elementos.some((elemento) => pedidoDaVersao7(elemento.condicao))
    case 'gatilho':
      return peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && pedidoDaVersao7(efeito.condicao))
    default:
      return false
  }
}

/** O tipo do golpe com "Só o que o tipo diz" em algum tipo que põe condição. */
function golpeDaVersao7(golpe: GolpeDaMecanica | undefined): boolean {
  if (golpe === undefined) return false
  const regras: readonly RegraQuePoeCondicao[] = [...(golpe.bate === undefined || golpe.bate.tipo === 'perfurante' ? [] : [golpe.bate.regra]), ...(golpe.causa ?? []).map((causa) => causa.regra)]
  return regras.some((regra) => regra.soOQueOTipoDiz === true)
}

/**
 * Versão 7 (condições personalizáveis, PLANO.md §3 e E2): a mecânica usa um campo novo da condição posta (no selo, nas
 * peças, na zona, no puxão ou no tipo do golpe). Quem grava usa a 7 só nesse caso: o app de antes (que lê até a 6) lê a
 * 7 como "atualize o app" e o cartão fica à mão sem perder nada; toda outra mecânica continua gravada como 1 a 6.
 */
export function precisaDaVersao7(mecanica: Pick<MecanicaV2, 'efeitos'> & Partial<Pick<MecanicaV2, 'pecas' | 'golpe'>>): boolean {
  return mecanica.efeitos.some(efeitoDaVersao7) || golpeDaVersao7(mecanica.golpe) || (mecanica.pecas ?? []).some(pecaDaVersao7)
}

/**
 * Versão 8 (laboratório de mecânicas, PLANO.md §3.5 e L2): a peça Invocação usa uma chave nova, o Número com fórmula ou
 * anda fora de 1 a 4 casas (`invocacaoDaVersao8`). Quem grava usa a 8 só nesse caso: o app de antes lê a 8 como
 * "atualize o app", e a Invocação de antes (v7) continua gravada igual.
 */
export function precisaDaVersao8(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'invocacao' && invocacaoDaVersao8(peca))
}

/**
 * Versão 9 (LC-2, PENDENCIAS das condições personalizáveis nº 9): a condição criada na técnica guarda o símbolo digitado
 * (`propria.texto`). Quem grava usa a 9 só nesse caso: o app de antes lê a 9 como "atualize o app", e a própria sem
 * símbolo digitado continua gravada igual.
 */
export function precisaDaVersao9(mecanica: Pick<MecanicaV2, 'efeitos'> & Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return mecanica.efeitos.some(efeitoDaVersao9) || (mecanica.pecas ?? []).some(pecaDaVersao9)
}

/**
 * Versão 10 (laboratório, L3): a peça Devolve o golpe com as opções novas (`devolveCombinavel`: quanto volta em %, de onde,
 * quando e o revide). Quem grava usa a 10 só nesse caso: o app de antes lê a 10 como "atualize o app", e o Devolve de antes
 * continua gravado igual.
 */
export function precisaDaVersao10(mecanica: Partial<Pick<MecanicaV2, 'pecas' | 'efeitos' | 'custos' | 'dano' | 'alvo' | 'uso'>>): boolean {
  // L4 (SOS 1): o "Enquanto" das peças da passiva, e o Muda atributo na passiva (o app de antes recusava os dois).
  if ((mecanica.pecas ?? []).some((peca) => ('soSe' in peca && peca.soSe !== undefined) || (peca.tipo === 'status' && mecanica.uso === 'passiva'))) return true
  // L4 (EMQ): o lado de cada efeito, e a cura ou o tirar condições numa técnica que não é de ajuda (o app de antes recusava).
  if (mecanica.dano?.lado !== undefined || (mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'tirarSelos' || (efeito.tipo === 'cura' && efeito.em === undefined) ? efeito.lado !== undefined || (mecanica.alvo !== undefined && mecanica.alvo.quem !== 'aliados' && mecanica.alvo.quem !== 'si') : false)) return true
  // L4 (EMQ, nº 9b): o selo do alvo com lado (o app de antes recusava a chave).
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.lado !== undefined)) return true
  // L3 (FORA): o "Age fora da vez" também é da 10 (a 10 ainda não saiu em versão do app; decisão do Claude, 30/11).
  // Bug do dono (30/11/2026): e o "para quando a condição sair do alvo" escrito na técnica mantida (a 10 ainda não saiu).
  if ((mecanica.custos ?? []).some((custo) => custo.paraComACondicao !== undefined || custo.esperaAoUsar !== undefined)) return true
  // L4 (SOS): o "só se" e o "soma +N" do multiplicador extra. L4 (FOR): a base pela vida que falta ou pela de quem usa.
  if ((mecanica.dano?.multiplicadores.extra ?? []).some(extraDaVersao10) || baseDaVersao10(mecanica.dano)) return true
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && devolveCombinavel(peca)) || (mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'foraDaVez')
}

/**
 * Versão 11 (laboratório, L5 GAT): o gatilho "ao derrubar" ou "ao esquivar", com o "de quem" ou com o "Age fora da vez".
 * Quem grava usa a 11 só nesse caso: o gatilho de antes continua gravado igual.
 */
export function precisaDaVersao11(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'gatilho' && (peca.quando === 'aoDerrubar' || peca.quando === 'aoEsquivar' || peca.deQuem !== undefined || peca.efeitos.some((efeito) => efeito.tipo === 'foraDaVez')))
}

/** Versão 12 (laboratório, L6 LAD): o alvo caído que não é só dos aliados (o Erguer no inimigo caído). */
export function precisaDaVersao12(mecanica: Partial<Pick<MecanicaV2, 'alvo'>>): boolean {
  return mecanica.alvo?.estado === 'caido' && mecanica.alvo.quem !== 'aliados'
}

/** Versão 13 (laboratório, L7 MOV): os rumos novos do Mover (a troca, a casa escolhida, o centro da área e quem usa recuando). */
export function precisaDaVersao13(mecanica: Partial<Pick<MecanicaV2, 'efeitos' | 'pecas' | 'dano'>>): boolean {
  // L8 (SAL): o 2º golpe que salta também entra na 13 (ainda não publicada). L8 (ARM): e a armadilha da zona (nos efeitos, abaixo).
  if (mecanica.dano?.segundoGolpe?.salta !== undefined) return true
  // L7 (MUR): a Muralha entra na mesma 13 (ainda não publicada). L5f (DEV (a)): e o "com a reação de quem atacou" do Devolve.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && peca.comReacao === true)) return true
  // L7 (PER): o "perto" (inimigo entra, inimigo sai) e o "1 vez por rodada" do Dispara sozinha, também na 13.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'gatilho' && (GATILHOS_DE_PERTO.includes(peca.quando) || peca.vezes === 'umaPorRodada'))) return true
  // L10 (PCU): a resposta da Pergunta que custa, também na 13 (ainda não publicada).
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'pergunta' && peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => resposta.custo !== undefined)))) return true
  return (mecanica.efeitos ?? []).some((efeito) => (efeito.tipo === 'mover' && (efeito.ate !== undefined || efeito.pelo !== undefined || efeito.de !== undefined || (efeito.quem === 'quemUsa' && efeito.rumo === 'longe'))) || (efeito.tipo === 'zona' && (efeito.bloqueia !== undefined || efeito.armadilha !== undefined)))
}

/**
 * Versão 14 (laboratório, L10d): o que entrou depois da 0.6.22, que já lê a 13. A 0.6.22 lê a 14 como "atualize o app";
 * a técnica gravada 13 por uma versão de teste com estas chaves continua lida (só a de antes da 13 é recusada).
 */
export function precisaDaVersao14(mecanica: Partial<Pick<MecanicaV2, 'efeitos' | 'pecas'>>): boolean {
  // L6g (LAD): o "Entra no bando de quem ergueu" desligado ou com as casas.
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'reviver' && efeito.bando !== undefined)) return true
  // L7f (MOV): o "há metal ali?" da casa escolhida (o Passo de Tração).
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'mover' && efeito.metal === true)) return true
  // L10e (PCU): a resposta da Pergunta que custa balas (a 0.6.22 lê só SP e HP e a recusaria como mecânica inválida).
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'pergunta' && peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => resposta.custo?.recurso === 'balas')))) return true
  // L10b (FRM): o "ao ligar", o Escudo da forma, o "acaba quando" e o "ao acabar" da Transformação.
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'transformacao' && (peca.aoLigar !== undefined || peca.escudo !== undefined || peca.acabaQuando !== undefined || peca.aoAcabar !== undefined))
}

/**
 * Versão 15 (Transformações, M1 a M4): o que entrou depois da 0.6.25, que lê a 14. M1: a Fadiga que tira X% de todos os
 * atributos (e o máximo de HP e SP), o "multiplica" do atributo da forma e o "não deixa desligar antes do fim da batalha".
 * M2: o "sem recurso, desce e cobra a Parte de baixo" (`semRecurso`).
 * M3: o Escudo da forma pelo atributo (`escudoDe`); a invocação presa à forma (`dura: 'forma'`, `porAtaque`); a forma que liga
 * sozinha (`ligaSozinha`) e a Passiva por baixo (`daForma`).
 * M4: a aura da forma (`aura`) e quem controla (`controle`, `atacaAliados`).
 * M3b: o dano do 1º golpe do invocado (`primeiroDano`).
 */
/** Mecânica 18 (pedido de 28/12/2026): a peça De pé. */
export function precisaDaVersao18(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'dePe')
}

/** Mecânica 17 (22/12/2026, frente G): a área feita a dedo, o "poupar", a zona que gira ou para na parede e o visual do golpe. */
export function precisaDaVersao17(mecanica: Partial<Pick<MecanicaV2, 'alvo' | 'efeitos' | 'visual'>>): boolean {
  const forma = mecanica.alvo?.forma
  if (mecanica.visual !== undefined || mecanica.alvo?.poupa !== undefined) return true
  if (forma !== undefined && 'aDedo' in forma && forma.aDedo !== undefined) return true
  return (mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'zona' && (efeito.gira === true || efeito.paredes === true))
}

/** Mecânica 16 (pedido de 07/12/2026): a condição do gatilho (em si ou no alvo) que fica até tirarem. */
export function precisaDaVersao16(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'gatilho' && peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && efeito.ateTirar === true))
}

export function precisaDaVersao15(mecanica: Partial<Pick<MecanicaV2, 'pecas' | 'teste' | 'alvo' | 'efeitos' | 'custos' | 'evolucao'>>): boolean {
  // Migração das habilidades (M1): as somas inteiras do dano dividido, o selo com o nome inteiro de uma do catálogo e a CD da Marca.
  if (mecanica.alvo?.forma.tipo === 'varios' && mecanica.alvo.forma.somaInteira === true) return true
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.nome.length > NOME_DO_SELO_MAX)) return true
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'marca' && peca.cd !== undefined)) return true
  // Migração das habilidades (rodada 3): a Marca que dura até ser usada.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'marca' && peca.ateUsada === true)) return true
  // Migração das habilidades (rodada 2, M3): a técnica que reage pelas saídas de partida, sem defesa própria.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'reageComoSempre')) return true
  // Migração das habilidades (rodada 2, M2): a passiva que liga à mão (opções, selo até tirar e o "a cada vez" que soma).
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'ligada')) return true
  // Migração das habilidades (P10 a P12): o rebate do Devolve, o selo da passiva que reforça o dono e a Evolução que pede e volta.
  if (mecanica.evolucao !== undefined || (mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && peca.doQueChega !== undefined)) return true
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.danoDoDonoContra !== undefined)) return true
  // Migração das habilidades (P7 a P9): o corpo a corpo sem a raça, a mantida que dá carga e o dreno no fim da vez.
  if (mecanica.alvo?.corpoACorpoSemRaca === true || (mecanica.custos ?? []).some((custo) => custo.cargaPorVez !== undefined)) return true
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.drenoNoFimDaVez !== undefined)) return true
  // Migração das habilidades (P4 a P6): o "sobe a Parte da forma", a peça Selo pelas respostas e o Imbuir sem ligar.
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'sobeDeParte')) return true
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'seloPelasRespostas' || (peca.tipo === 'imbuir' && peca.sempre !== undefined))) return true
  // Migração das habilidades (P1 a P3): a fórmula, o veto e a escolha da Pergunta; o teste no acerto e o "dobra os debuffs"; o sem alvo.
  if (mecanica.alvo?.semAlvo === true || (mecanica.teste !== undefined && testeRolado(mecanica.teste) && (mecanica.teste.noAcerto !== undefined || (mecanica.teste.tipo === 'resistencia' && mecanica.teste.seFalhar !== undefined)))) return true
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'pergunta' && peca.perguntas.some((pergunta) => pergunta.escolha !== undefined || pergunta.respostas.some((resposta) => resposta.formula !== undefined || resposta.naoValeCom !== undefined)))) return true
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'transformacao' && (peca.fadigaPorcento !== undefined || peca.fadigaMaximos !== undefined || peca.travada !== undefined || peca.semRecurso !== undefined || peca.escudoDe !== undefined || peca.ligaSozinha !== undefined || peca.aura !== undefined || peca.controle !== undefined || peca.atacaAliados !== undefined || peca.mods.some((mod) => mod.modo !== undefined)) || (peca.tipo === 'invocacao' && (peca.dura === 'forma' || peca.porAtaque !== undefined || peca.primeiroDano !== undefined)) || (peca.tipo === 'gatilho' && peca.daForma !== undefined))
}

/** O crítico de peça na condição que a técnica põe (a variação ou a criada nela). */
function condicaoComCritico(condicao: { ajuste?: AjusteDaCondicao; propria?: CondicaoNaHabilidade } | undefined): boolean {
  return pecasComCritico(condicao?.ajuste?.pecas) || pecasComCritico(condicao?.propria?.pecas)
}

/**
 * L10d ("Ficou da L10c" (f1)): a técnica põe uma condição com o crítico de peça (o selo, a zona, o puxão, a Pergunta, o
 * Imbuir, o Gatilho e a Invocação, os lugares da 9). Só quem GRAVA olha: grava a 13, a 1ª que a 0.6.22 lê com o crítico,
 * e o app de antes dela diz "atualize o app" em vez de ler a condição torta. O leitor não recusa a 7 a 12 com o crítico,
 * porque a 0.6.22 já gravou assim.
 */
export function criticoNaCondicaoDaTecnica(mecanica: Partial<Pick<MecanicaV2, 'efeitos' | 'pecas'>>): boolean {
  const noEfeito = (efeito: Efeito): boolean =>
    efeito.tipo === 'selo' ? condicaoComCritico(efeito) : efeito.tipo === 'zona' ? efeito.pegas.some((pega) => condicaoComCritico(pega.condicao)) : efeito.tipo === 'mover' && condicaoComCritico(efeito.aoChegarColado)
  const naPeca = (peca: PecaDaMecanica): boolean => {
    switch (peca.tipo) {
      case 'pergunta':
        return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => condicaoComCritico(resposta.condicao)))
      case 'imbuir':
        return peca.elementos.some((elemento) => condicaoComCritico(elemento.condicao))
      case 'gatilho':
        return peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && condicaoComCritico(efeito.condicao))
      case 'invocacao':
        return (peca.aoNascer ?? []).some(condicaoComCritico)
      default:
        return false
    }
  }
  return (mecanica.efeitos ?? []).some(noEfeito) || (mecanica.pecas ?? []).some(naPeca)
}

/** LC-2 (nº 5): a condição posta por peça com o "Ajustar só nesta habilidade"; LC-3c: ou a criada na peça ("+ Criar condição nova"). */
function ajustada(condicao: CondicaoDaPeca | undefined): boolean {
  return condicao?.ajuste !== undefined || condicao?.propria !== undefined
}

/** O efeito só da 9: a própria do selo com o símbolo digitado, e a condição ajustada da zona e do puxão. */
function efeitoDaVersao9(efeito: Efeito): boolean {
  if (efeito.tipo === 'selo') return efeito.propria?.texto !== undefined
  if (efeito.tipo === 'zona') return efeito.pegas.some((pega) => ajustada(pega.condicao))
  if (efeito.tipo === 'mover') return ajustada(efeito.aoChegarColado)
  return false
}

/** A peça só da 9: a condição ajustada da Pergunta, do Imbuir e do Gatilho (os mesmos lugares do pedido da 7). */
function pecaDaVersao9(peca: PecaDaMecanica): boolean {
  switch (peca.tipo) {
    case 'pergunta':
      return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => ajustada(resposta.condicao)))
    case 'imbuir':
      return peca.elementos.some((elemento) => ajustada(elemento.condicao))
    case 'gatilho':
      return peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && ajustada(efeito.condicao))
    case 'invocacao':
      return (peca.aoNascer ?? []).some(ajustada)
    default:
      return false
  }
}

/** O nome da fatia C1, mantido para quem já o usa: são as mesmas peças lidas (`MecanicaV2`). */
export type MecanicaV1 = MecanicaV2

/**
 * A 1 vira 2: só a versão muda, o resto é igual (a 2 é superconjunto). Pura
 * e total. Quem grava chama quando a mecânica ganha uma peça só da 2.
 */
export function migrarV1ParaV2(mecanica: MecanicaV2): MecanicaV2 {
  return mecanica.versao === 2 ? mecanica : { ...mecanica, versao: 2 }
}

/**
 * A mecânica tem peça que só a versão 2 diz (fase 4: a reação montada, o selo
 * em quem atacou). Quem grava usa a 2 só nesse caso: o app de antes e o site do
 * Lobby leem a 2 como "atualize o app" (o cartão fica à mão, nada se perde), e
 * toda outra mecânica continua 1 e abre neles como sempre.
 */
export function precisaDaVersao2(mecanica: Pick<MecanicaV2, 'uso' | 'reacao' | 'efeitos' | 'alvo' | 'custoEmItem' | 'dano' | 'teste'>): boolean {
  if ((mecanica.uso !== undefined && mecanica.uso !== 'ativa') || mecanica.reacao !== undefined) return true
  // Fase 5: a perfuração parcial, o 2º golpe e a metade para quem passa.
  if (mecanica.dano?.perfuracao !== undefined || mecanica.dano?.segundoGolpe !== undefined) return true
  if (mecanica.dano !== undefined && 'porcento' in mecanica.dano.base) return true
  if (mecanica.teste.tipo === 'resistencia' && mecanica.teste.sePassar === 'metade') return true
  // Fase 5: as peças do lote A (o app de antes as recusa; com a 2 ele diz "atualize o app").
  if (mecanica.alvo.exigeSelo !== undefined || mecanica.custoEmItem !== undefined) return true
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'dreno' || (efeito.tipo === 'cura' && (efeito.recurso !== 'hp' || efeito.em !== undefined)) || (efeito.tipo === 'tirarSelos' && efeito.quais !== 'negativos'))) return true
  if (mecanica.efeitos.filter((efeito) => efeito.tipo === 'selo').length > 1) return true
  // Fase 7: a cura pela parte do máximo e duas curas no mesmo alvo (o Elixir).
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'cura' && 'porcento' in efeito.quanto)) return true
  if (mecanica.efeitos.filter((efeito) => efeito.tipo === 'cura' && efeito.em === undefined).length > 1) return true
  // Fase 6: a área longe, o alcance, o alvo caído e o reviver.
  if (mecanica.alvo.alcance !== undefined || mecanica.alvo.estado !== undefined || centroDaArea(mecanica.alvo.forma) !== null) return true
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'reviver')) return true
  return mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && seloDaVersao2(efeito))
}

/**
 * Versão 3 (fase B do alcance, ALCANCE.md §3.3): a mecânica tem peça que só a 3 diz (a cruz, o leque,
 * o anel, o selo que muda o alcance). Quem grava usa a 3 só nesse caso: o app de antes (que lê até a 2)
 * lê a 3 como "atualize o app" e o cartão fica à mão sem perder nada; toda outra mecânica continua 1 ou 2.
 */
export function precisaDaVersao3(mecanica: Pick<MecanicaV2, 'alvo' | 'efeitos'>): boolean {
  const { forma, alcanceMinimo } = mecanica.alvo
  if (forma.tipo === 'cruz' || forma.tipo === 'leque' || alcanceMinimo !== undefined) return true
  return mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && efeito.alcance !== undefined)
}

/** O selo com peça só da 2: em quem usa ou em quem atacou, com número, com regra, ou o "por vez" que não é o HP tirado. */
function seloDaVersao2(selo: Extract<Efeito, { tipo: 'selo' }>): boolean {
  const porTurno = selo.porTurno
  const porTurnoNovo = porTurno !== undefined && (porTurno.recurso !== 'hp' || porTurno.sinal !== undefined || porTurno.paraQuemUsa !== undefined)
  return selo.em !== undefined || selo.mods !== undefined || selo.regra !== undefined || porTurnoNovo
}
