import type { SistemaDeRpg } from '../sistemaDeRpg'
import { comOsSegredos, type AlvoDoGolpe, type CombateDoPersonagem, type TesteNaTela } from './combate'
import { quemUsaVence, rolarDisputa, textoDaDisputa, type FichaNaDisputa } from './disputa'
import { testeDaDisputa } from './efeitoDoTeste'
import type { GolpeLancado } from './golpe'
import type { DisputaAMao } from './mecanicasAMao'
import type { CategoriaDoTeste } from './mecanica/pecas'
import { disputaComAResistencia, textoDaResistencia, trechosDaResistencia, type ResistenciaNoTeste } from './resiste'

/**
 * A DISPUTA ROLADA LOGO AO USAR (conserto das fichas F2, fatia D; resposta
 * do Guilherme sobre a Explosão): antes do dano, o app rola a disputa da
 * mecânica à mão em cada alvo. Quem passou não toma nada (fica resolvido com
 * 0); se NINGUÉM falhou e a mecânica devolve o custo, a técnica não gasta: o
 * SP e o uso voltam (a ação da vez, não).
 *
 * Puro: o d20 entra por parâmetro, sem store, sem rede.
 */

export interface ContextoDaDisputaNoUso {
  /** Quem usa a técnica (a CD por fórmula e a concentração são dele). */
  usa: FichaNaDisputa
  /** A ficha de cada alvo; `null` = alvo sem ficha (não testa: a técnica pega e o mestre resolve; na montada, a linha avisa). */
  fichaDoAlvo: (alvo: AlvoDoGolpe) => FichaNaDisputa | null
  /** O combate de quem usa ANTES do golpe (para devolver o uso). */
  combateAntes: CombateDoPersonagem | undefined
  sistema: SistemaDeRpg
  carga: number
  rolarD20: () => number
  /**
   * Kit magnético (E3): a Resiste do alvo no teste com categoria ("contra deslocamento"): vantagem no d20 dele, ou
   * imune (passa sem rolar). Ausente, ou o teste sem categoria = o teste de sempre.
   */
  resistenciaDoAlvo?: (alvo: AlvoDoGolpe, categoria: CategoriaDoTeste) => ResistenciaNoTeste | null
}

export interface UsoComADisputa {
  lancado: GolpeLancado
  /** Os tokens em que quem usa venceu (a técnica pegou). */
  venceuEm: string[]
  /** Ninguém falhou e a mecânica devolve o custo: não gastou SP nem uso. */
  naoGastou: boolean
  /** Dados 3D, E3: os testes rolados, na ordem dos alvos, para o efeito 'teste' (origem 'disputa'); o MESMO d20 do texto. */
  testes: TesteNaTela[]
}

/** Construtor C4 (revisão): a linha do alvo sem ficha na técnica montada, que pega sem teste. */
export const TEXTO_DO_ALVO_SEM_FICHA = 'sem teste: o alvo não tem ficha (o mestre confere)'

/** O combate com os usos, recargas, Overload e o "gastou SP" de antes (a técnica não gastou). */
function semOGastoDaTecnica(depois: CombateDoPersonagem, antes: CombateDoPersonagem | undefined): CombateDoPersonagem {
  const { gastouSp: _gastou, ...semGasto } = depois
  const devolvido: CombateDoPersonagem = { ...semGasto, usos: antes?.usos ?? {}, recargas: antes?.recargas ?? {}, overload: antes?.overload ?? false }
  return antes?.gastouSp === true ? { ...devolvido, gastouSp: true } : devolvido
}

/** O golpe lançado com a disputa rolada em cada alvo. Golpe nenhum: o mesmo lançado. */
export function comADisputaNoUso(lancado: GolpeLancado, disputa: DisputaAMao, ctx: ContextoDaDisputaNoUso): UsoComADisputa {
  const { golpe } = lancado
  if (golpe === null) return { lancado, venceuEm: [], naoGastou: false, testes: [] }
  const venceuEm: string[] = []
  const testes: TesteNaTela[] = []
  const alvos = golpe.alvos.map((noGolpe): AlvoDoGolpe => {
    const doAlvo = ctx.fichaDoAlvo(noGolpe)
    if (doAlvo === null) {
      venceuEm.push(noGolpe.tokenId)
      return disputa.avisaSemFicha === true ? { ...noGolpe, disputa: TEXTO_DO_ALVO_SEM_FICHA } : noGolpe
    }
    const alvoTesta = disputa.testa === 'alvo'
    // Kit magnético (E3): no teste com categoria, a Resiste do alvo dá vantagem no d20 dele ou o deixa passar sem rolar.
    const resistencia = disputa.categoria === undefined ? null : (ctx.resistenciaDoAlvo?.(noGolpe, disputa.categoria) ?? null)
    const alvo = comOsSegredos(noGolpe, trechosDaResistencia(resistencia, doAlvo.personagem))
    const daResistencia = resistencia === null ? '' : `${textoDaResistencia(resistencia)}; `
    const comAResistencia = resistencia?.como === 'imune' ? null : disputaComAResistencia(disputa, resistencia)
    const resultado = comAResistencia === null ? null : rolarDisputa(comAResistencia, { testa: alvoTesta ? doAlvo : ctx.usa, usa: ctx.usa, resiste: alvoTesta ? ctx.usa : doAlvo, alvo: doAlvo }, ctx.sistema, ctx.carga, ctx.rolarD20)
    // Dados 3D, E3: quem testa rola do lado dele (o alvo resiste; quem usa vence); o outro lado é quem resiste ao d20.
    const naTela = resultado === null || comAResistencia === null ? null : testeDaDisputa(resultado, comAResistencia, alvoTesta ? { tokenId: alvo.tokenId, lado: 'alvo', contraTokenId: golpe.atacanteTokenId } : { tokenId: golpe.atacanteTokenId, lado: 'quemUsa', contraTokenId: alvo.tokenId }, ctx.sistema)
    if (naTela !== null) testes.push(naTela)
    const venceu = resultado !== null && quemUsaVence(resultado, disputa.testa)
    const textoDoTeste = resultado === null ? daResistencia.replace(/; $/, '') : `${daResistencia}${textoDaDisputa(resultado)}`
    if (venceu) {
      venceuEm.push(alvo.tokenId)
      return { ...alvo, disputa: `${textoDoTeste}, pegou` }
    }
    // Fase 5 (B16): passou no teste da Explosão = metade do dano (para baixo), sem o selo.
    if (disputa.seQuemUsaPerde?.metade === true && alvo.dano !== null) {
      const metade = (valor: number): number => Math.floor(valor / 2)
      const comMetade: AlvoDoGolpe = { ...alvo, disputa: `${textoDoTeste}, passou: toma metade do dano`, dano: metade(alvo.dano), passouNoTeste: true }
      if (alvo.danoFinal !== undefined) comMetade.danoFinal = metade(alvo.danoFinal)
      return comMetade
    }
    // Resistir não é esquivar (07/12/2026): a saída "esquiva" fecha o alvo sem dano nem selo, e a marca tira o "Esquivar" e o "Ao esquivar".
    return { ...alvo, disputa: `${textoDoTeste}, não pegou: nada acontece`, podeReagir: false, saida: 'esquiva', danoFinal: 0, semDano: true, resistiuNoUso: true }
  })
  // B34: com todos os marcados fora da área não houve teste nenhum: "usar mesmo assim" gasta o golpe.
  const ninguemNaArea = golpe.alvos.length === 0 && golpe.foraDaArea !== undefined
  const naoGastou = venceuEm.length === 0 && !ninguemNaArea && disputa.seQuemUsaPerde?.devolveOCusto === true
  const novo = { ...golpe, alvos: naoGastou ? alvos.map((alvo) => ({ ...alvo, disputa: `${alvo.disputa ?? ''} (não gastou SP nem uso)`.trim() })) : alvos }
  const resolvidos = novo.alvos.filter((alvo) => alvo.danoFinal !== undefined)
  if (!naoGastou) return { lancado: { ...lancado, golpe: novo, resolvidos }, venceuEm, naoGastou, testes }
  const combate = lancado.combate === null ? null : semOGastoDaTecnica(lancado.combate, ctx.combateAntes)
  return { lancado: { ...lancado, golpe: novo, resolvidos, custo: [], combate }, venceuEm, naoGastou, testes }
}
