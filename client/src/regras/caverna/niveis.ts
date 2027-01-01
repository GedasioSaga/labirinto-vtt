/**
 * OS NÍVEIS E O ABISMO: o pincel que baixa, levanta ou abre um buraco no que se cavou. Começou na rocha, cava junto; começou no chão, fica no
 * que já está aberto. O abismo contorna as fichas: ninguém acorda sem chão. O que cada nível vale em altura é conta do relevo. Pura.
 */
import { comprimento, type Ponto } from '../cidade/contas'
import { arrematar, nada, naoEscreve, pincelar, refazer, type CenaDaCaverna, type GestoFeito } from './gestos'
import { ABISMO, ALTO, CHAO, FUNDO_DA_CAVERNA, MAIS_ALTO, celulaNoPonto, ehAberta } from './malha'

export type NivelDaCaverna = 'fundo' | 'chao' | 'alto' | 'maisAlto'
export const CODIGO_DO_NIVEL: Readonly<Record<NivelDaCaverna, number>> = { fundo: FUNDO_DA_CAVERNA, chao: CHAO, alto: ALTO, maisAlto: MAIS_ALTO }
const NOME: readonly string[] = ['o abismo', 'o fundo', 'o chão', 'o alto', 'o mais alto']

/** O traço que começa aqui cava junto? Só o que nasce na rocha, ou onde ainda não há caverna. */
export const cavaJunto = (cena: CenaDaCaverna, comeco: Ponto): boolean => !ehAberta(celulaNoPonto(cena, cena.celulas, comeco))

/** Pinta o chão com o código `alvo`. `cava` = o traço nasceu na rocha; `fechado` = os pontos são o contorno de uma área. */
export function porNivel(cena: CenaDaCaverna, pontos: readonly Ponto[], largura: number, alvo: number, cava: boolean, fechado = false): GestoFeito {
  let aberto = false
  const pegada: number[] = []
  const r = refazer(cena, (celulas) => {
    const caixa = pincelar(cena, pontos, largura, (q, x, y) => {
      if (naoEscreve(cena.reservas[q]) || (!cava && !ehAberta(celulas[q]))) return
      aberto = true
      if (alvo === ABISMO && cena.fichas.some((f) => comprimento(f.x - x, f.y - y) < f.raio)) return
      celulas[q] = alvo
      pegada.push(q)
    }, fechado)
    return cava ? arrematar(cena, celulas, caixa) : caixa
  })
  return r.caixa === null ? nada(cena, aberto ? `Aqui já é ${NOME[alvo]}.` : 'Pinte no que já está cavado, ou comece na rocha para cavar junto.') : alvo === CHAO ? r : { ...r, parte: { que: alvo === ABISMO ? 'abismo' : 'nivel', celulas: pegada, nivel: alvo } }
}
