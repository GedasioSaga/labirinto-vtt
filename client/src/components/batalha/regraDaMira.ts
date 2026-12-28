import { DIRECOES, LADOS_DA_MIRA, type Direcao, type LadoDaMira } from '../../lib/batalha/area'
import { alcanceComCondicoes, type AlcanceComCondicoes, type GrupoDoAlcance, type SeloQueMudaOAlcance } from '../../lib/batalha/alcance/condicoes'
import { olhaNaDiagonal, usaDirecao, type FormaDoAlcance } from '../../lib/batalha/alcance/forma'
import type { ForaDasCasas } from '../../lib/batalha/alcance/quemEntra'
import { ALVOS_MAX } from '../../lib/batalha/combate'
import { listaComE } from '../../lib/batalha/mecanica/doResumo/numerosNaFrase'
import type { AreaAMao } from '../../lib/batalha/mecanicasAMao'
import { alvosNaAreaPelaGrade, areaComFrente, direcaoDaAreaAoAbrir, golpeDeAjuda, miraComGrade, type AlvoNaMira, type EscolhaNoAlcance, type GolpeNaTela } from './dadosDoMenu'
import { quemFicaForaNaMira } from './doMenu/alvosDaMira'

/**
 * A REGRA DA MIRA, uma só para o menu da vez (`MiraDoGolpe`) e para a Mesa da batalha
 * (`batalhaJanela/espelhoOP.ts`). Conserto de 25/11/2026 do levantamento das mecânicas duplicadas
 * (item 16): a Mesa mirava com a frente do token, sem marcar quem está na área e sem o "usar mesmo
 * assim?" do fora do alcance. Aqui moram a forma com as condições de quem usa, a área montada que marca
 * sozinha pela grade, o lado ao abrir, o lado que vai no pedido e quem sai das casas acesas ao mandar.
 */

/** Fase E do alcance: de onde vem o golpe, para as condições que valem só em armas, habilidades ou itens (a mesma regra do host). */
export function grupoDoGolpe(golpe: GolpeNaTela): GrupoDoAlcance {
  if (golpe.vagaId !== undefined) return 'itens'
  return golpe.tipo === 'atacar' ? 'armas' : 'habilidades'
}

/** Fase E do alcance: a forma que vale agora, com as condições de quem usa (Ofuscado, Mira Firme): a mesma conta do host. `null` = sem alcance definido. */
export function alcanceDaMira(golpe: GolpeNaTela, condicoes: readonly SeloQueMudaOAlcance[] | undefined): AlcanceComCondicoes | null {
  return golpe.formaDoAlcance === undefined ? null : alcanceComCondicoes(golpe.formaDoAlcance, grupoDoGolpe(golpe), condicoes ?? [])
}

/** A forma com as condições de quem age (a ficha da mira que tem a grade). */
function alcanceDosAlvos(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): AlcanceComCondicoes | null {
  return alcanceDaMira(golpe, alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade?.condicoes)
}

/** Construtor C3: a área da técnica montada marca sozinha (tem a grade); `null` = a regra de sempre. */
export function areaDaGrade(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): AreaAMao | null {
  return golpe.areaPelaGrade === true && golpe.area !== undefined && miraComGrade(alvos) ? golpe.area : null
}

/** Fase E: a forma olha para um lado (linha, quadrado à frente, leque): as setas e o mouse no mapa viram. */
export function formaOlhaParaUmLado(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): boolean {
  const area = areaDaGrade(golpe, alvos)
  if (area !== null) return areaComFrente(area)
  const alcance = alcanceDosAlvos(golpe, alvos)
  return alcance !== null && usaDirecao(alcance.forma) && miraComGrade(alvos)
}

/**
 * A linha reta com "Inclui diagonal" (29/11/2026) vira nos 8 lados (as setas e o mouse no mapa), com a área montada
 * ou sem ela, como no menu da vez; as outras formas, nos 4. A Mesa da batalha mostra as 8 setas por aqui.
 */
export function formaViraNaDiagonal(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): boolean {
  if (!formaOlhaParaUmLado(golpe, alvos)) return false
  const alcance = alcanceDosAlvos(golpe, alvos)
  return alcance !== null && olhaNaDiagonal(alcance.forma)
}

/**
 * Fase C do alcance: a área pela grade manda o lado escolhido (o host vira a mesma área). Fase E: a forma
 * que olha sem área montada também manda (o host confere as casas do lado que o chão mostrou). `false` = o
 * pedido vai sem lado.
 */
export function mandaOLado(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): boolean {
  return areaDaGrade(golpe, alvos) !== null || formaOlhaParaUmLado(golpe, alvos)
}

/** Construtor C3: a área montada aponta para a frente de quem age (ou o lado que pega mais); sem área, a frente (ou para cima). */
export function direcaoAoAbrirAMira(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): Direcao {
  const area = areaDaGrade(golpe, alvos)
  return area === null ? (alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade?.frente ?? 'norte') : direcaoDaAreaAoAbrir(area, alvos)
}

/**
 * Construtor C3: quem a área montada pega virada para `direcao`, com as condições de quem usa (virar e
 * andar remarcam por esta conta; o que quem usa mudou à mão sai junto: é outra mira). `null` = o golpe
 * sem área pela grade.
 */
export function marcasDaAreaVirada(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], direcao: LadoDaMira): string[] | null {
  const area = areaDaGrade(golpe, alvos)
  if (area === null) return null
  const alcance = alcanceDosAlvos(golpe, alvos)
  // A forma com as condições só quando elas mudam o número (sem mudança, a área conta pela forma dela).
  const comCondicoes = alcance?.muda === true ? alcance.forma : undefined
  return alvosNaAreaPelaGrade(area, alvos, direcao, comCondicoes, golpeDeAjuda(golpe)).slice(0, ALVOS_MAX)
}

/**
 * Fase E do alcance: o que sai das casas acesas ao mandar (o centro da área longe e TODOS os marcados de fora, B34), com as
 * condições de quem usa, como o host; `null` = nada sai. L7d (p): `oportunidade` = quem fugiu (ou chegou) de perto no ataque
 * de oportunidade, alcançado da casa de onde saiu (a mesma conta do host, `golpeForaDasCasas`): fica fora da conta.
 */
export function todosQueSaemAoMandar(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance, oportunidade: string | null = null): ForaDasCasas | null {
  const marcados = oportunidade === null ? escolha.marcados : escolha.marcados.filter((tokenId) => tokenId !== oportunidade)
  const fora = quemFicaForaNaMira({ formaDoAlcance: alcanceDosAlvos(golpe, alvos)?.forma }, alvos, { ...escolha, marcados })
  return fora === null || (!fora.centro && fora.alvos.length === 0) ? null : fora
}

/**
 * Conserto de 27/11/2026 (a Rosa Fúnebre no site do Lobby, sessão ao vivo): sem o chão (a grade da luta do site não
 * acende as casas nem vira a forma com o mouse; a mira chega sem `mapa`), a forma que olha para um lado vira sozinha
 * para o lado em que todos os marcados cabem, a começar do escolhido. Antes a linha ficava para o norte (o token do
 * site não tem frente) e o inimigo a 2 casas a leste, em linha reta, caía no "Fora do alcance". `null` = vale o lado
 * escolhido (com chão, a área pela grade, ou nenhum lado em que todos caibam).
 */
export function ladoQueCabeSemChao(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], escolha: EscolhaComOLado): LadoDaMira | null {
  const grade = alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade
  if (grade === undefined || grade.mapa !== undefined || areaDaGrade(golpe, alvos) !== null || !formaOlhaParaUmLado(golpe, alvos)) return null
  // A linha com "Inclui diagonal" procura também nas 4 diagonais.
  const forma = alcanceDosAlvos(golpe, alvos)?.forma
  const todos: readonly LadoDaMira[] = forma !== undefined && olhaNaDiagonal(forma) ? LADOS_DA_MIRA : DIRECOES
  const lados = [escolha.direcao, ...todos.filter((lado) => lado !== escolha.direcao)]
  return lados.find((lado) => todosQueSaemAoMandar(golpe, alvos, { ...escolha, direcao: lado }) === null) ?? null
}

/** O que a mira escolheu, com o lado que ela mostra. */
export type EscolhaComOLado = EscolhaNoAlcance & { direcao: LadoDaMira }

/** O lado que vai no pedido: o escolhido, ou o em que todos os marcados cabem quando a tela não tem o chão; `null` = a forma não olha para um lado. */
export function ladoDoPedidoDaMira(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], escolha: EscolhaComOLado): LadoDaMira | null {
  return mandaOLado(golpe, alvos) ? (ladoQueCabeSemChao(golpe, alvos, escolha) ?? escolha.direcao) : null
}

/** O texto de quem está marcado enquanto a área longe não tem centro: nada dá para prometer ainda. */
export const TEXTO_SEM_O_CENTRO = 'escolha o centro'
const NINGUEM_FORA: ReadonlyMap<string, string> = new Map()

/**
 * B27 (28/12/2026): os marcados que o golpe NÃO alcança como a mira está agora, cada um com o que a linha dele diz no lugar
 * do "chega N": "fora da explosão", "fora da área" ou "fora do alcance". É a conta do "usar mesmo assim?" e do host
 * (`todosForaDasCasas`), com as condições de quem usa e o lado que vai no pedido. Sem grade ou sem alcance definido: ninguém.
 */
export function foraDaMira(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], escolha: EscolhaComOLado, oportunidade: string | null = null): ReadonlyMap<string, string> {
  const forma = alcanceDosAlvos(golpe, alvos)?.forma
  if (forma === undefined || !miraComGrade(alvos)) return NINGUEM_FORA
  const marcados = escolha.marcados.filter((tokenId) => tokenId !== oportunidade)
  const semCentro = (golpe.area?.centro === 'ponto' && escolha.ponto === null) || (golpe.area?.centro === 'alvo' && escolha.centroId === null)
  if (semCentro) return new Map(marcados.map((tokenId) => [tokenId, TEXTO_SEM_O_CENTRO]))
  const fora = quemFicaForaNaMira({ formaDoAlcance: forma }, alvos, { ...escolha, marcados, direcao: ladoDoPedidoDaMira(golpe, alvos, escolha) })
  if (fora === null || fora.alvos.length === 0) return NINGUEM_FORA
  // Sem área (a arma ou a técnica só com o alcance em linha), o golpe vale no alvo de fora, como a pergunta diz: ele está só longe.
  const texto = golpe.area === undefined ? 'fora do alcance' : textoDeQuemFicaFora(forma.tipo, golpe.area.centro !== undefined)
  return new Map(fora.alvos.map((tokenId) => [tokenId, texto]))
}

/** Sem centro escolhido no pedido, a forma longe mede cada alvo pela distância, como a de um alvo só. */
function textoDeQuemFicaFora(tipo: FormaDoAlcance['tipo'], comCentro: boolean): string {
  if (tipo === 'ponto' || tipo === 'ficha') return comCentro ? 'fora da explosão' : 'fora do alcance'
  return tipo === 'alvo' || tipo === 'si' ? 'fora do alcance' : 'fora da área'
}

/**
 * Fase E do alcance: o porquê da confirmação e o que ela faz. B34: cita todos os de fora e diz o mesmo que o golpe. Na área,
 * quem está fora não é pego (`foraDaAreaNoPedido`, no host); no alvo escolhido, o golpe vale no alvo longe. `fora` null = a
 * recusa veio do host, e a tela não sabe quem ficou de fora.
 */
export function textoDoForaDoAlcance(fora: ForaDasCasas | null, alvos: readonly AlvoNaMira[], golpe: GolpeNaTela, marcados: readonly string[]): string {
  const naArea = golpe.area !== undefined
  if (fora === null) return `O mestre conta o alcance com uma parede ou condição que esta tela não mostra. ${naArea ? 'Quem ficar fora da área não é atingido.' : 'O golpe sai e vale mesmo assim; o registro anota "(fora do alcance)".'}`
  const nomes = fora.alvos.map((tokenId) => alvos.find((alvo) => alvo.tokenId === tokenId)?.nome ?? 'Alguém')
  const quem = `${listaComE(nomes)} ${nomes.length === 1 ? 'está' : 'estão'}`
  if (!naArea) return `${quem} fora das casas acesas. O golpe sai e vale mesmo assim; o registro anota "(fora do alcance)".`
  const doCentro = fora.centro ? ['O centro da área está fora das casas acesas: o golpe sai lá mesmo assim, e o registro anota "(fora do alcance)".'] : []
  if (nomes.length === 0) return doCentro.join(' ')
  const forma = alcanceDosAlvos(golpe, alvos)?.forma
  const onde = forma === undefined ? 'fora da área' : textoDeQuemFicaFora(forma.tipo, golpe.area?.centro !== undefined)
  const quemSobra = marcados.length > nomes.length ? 'Ele sai só para quem está dentro.' : 'O golpe sai, gasta a ação e não pega ninguém.'
  return [...doCentro, `${quem} ${onde}: o golpe não chega lá.`, quemSobra].join(' ')
}
