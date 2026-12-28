import { mesmoTraco, paredesEmCimaDe } from '../../../regras/populacao/rua/paredesDaRua'
import type { MapData } from '../../../types/map'
import { passoPassa, pontoLivre, type SalaDaVida } from '../sala'
import type { Ponto } from '../tipos'

/**
 * NUNCA PRENDER (Cidade viva, B5): a feira que começa, o móvel arrastado ou o buraco pintado podem cair em cima de quem já
 * andava na rua. Quem ficou debaixo sai em linha reta para o chão livre mais perto, passando só pelo que caiu nele: a parede da
 * casa ao lado segura como sempre.
 */

/** Procura em volta, em casas: de quanto em quanto, até onde, e em quantas direções. */
const PASSO_DA_PROCURA = 0.25
const LONGE_DEMAIS = 8
const DIRECOES = 16
/** Confere a reta em passos deste tamanho, em casas. */
const PASSO_DA_RETA = 0.2

export interface SaidaDeBaixo {
  /** A mesma rua sem as paredes do que está em cima dele. */
  readonly sala: SalaDaVida
  /** O chão livre mais perto; `null` = nenhum por perto. */
  readonly para: Ponto | null
}

/** A reta de `de` a `para` passa inteira, com o corpo. */
function retaPassa(sala: SalaDaVida, de: Ponto, para: Ponto, corpo: number): boolean {
  const passos = Math.max(1, Math.ceil(Math.hypot(para.x - de.x, para.y - de.y) / (PASSO_DA_RETA * sala.grid)))
  const ponto = (k: number): Ponto => ({ x: de.x + ((para.x - de.x) * k) / passos, y: de.y + ((para.y - de.y) * k) / passos })
  for (let k = 1; k <= passos; k += 1) if (!passoPassa(sala, ponto(k - 1), ponto(k), corpo)) return false
  return true
}

/** O que `f` faz para sair de baixo do que caiu nele na rua; `null` = nada em cima nem encostado nele (ou não é rua). */
export function saidaDeBaixo(map: MapData, sala: SalaDaVida, f: Ponto, corpo: number, folga: number): SaidaDeBaixo | null {
  const { rua } = sala
  // Quase todos chegam a uma ponta de onde estão: só quem não chega paga a procura.
  if (rua === undefined || rua.alcance.chega(f)) return null
  const emCima = paredesEmCimaDe(map, sala.piso, f)
  // Já passou do contorno e ainda encosta nele: termina de sair, senão fica rente ao móvel para sempre, sem caminho.
  const encostado = emCima.length === 0
  if (encostado && rua.alcance.livre(f)) return null
  const solta: SalaDaVida = encostado ? sala : { ...sala, rua: { ...rua, perto: (x0, y0, x1, y1) => rua.perto(x0, y0, x1, y1).filter((w) => !emCima.some((o) => mesmoTraco(w, o))) } }
  for (let raio = PASSO_DA_PROCURA; raio <= LONGE_DEMAIS; raio += PASSO_DA_PROCURA) {
    for (let k = 0; k < DIRECOES; k += 1) {
      const lado = (k * 2 * Math.PI) / DIRECOES
      const para = { x: f.x + Math.cos(lado) * raio * sala.grid, y: f.y + Math.sin(lado) * raio * sala.grid }
      if (pontoLivre(sala, para, folga) && rua.alcance.chega(para) && retaPassa(solta, f, para, corpo)) return { sala: solta, para }
    }
  }
  return encostado ? null : { sala: solta, para: null }
}
