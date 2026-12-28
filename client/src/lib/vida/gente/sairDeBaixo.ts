import { mesmoTraco, paredesEmCimaDe } from '../../../regras/populacao/rua/paredesDaRua'
import type { RuaViva } from '../../../regras/populacao/rua/ruaViva'
import type { MapData, Wall } from '../../../types/map'
import { type ChaoDaGente, chaoSemMoveis } from '../assentosDaCena'
import { naAguaDaSala, passoPassa, pontoLivre, type SalaDaVida } from '../sala'
import type { Ponto } from '../tipos'

/**
 * NUNCA PRENDER (Cidade viva, B5): a feira que começa, o móvel arrastado ou o buraco pintado podem cair em cima de quem já
 * andava na rua ou na Sala. Quem ficou debaixo sai em linha reta para o chão livre mais perto, passando só pelo que caiu nele: a
 * parede da casa ao lado segura como sempre. Na Sala sai também quem o lago novo alcançou e quem os móveis cercaram (dali ele não
 * chega à porta, e sem eles chegaria).
 */

/** Procura em volta, em casas: de quanto em quanto, até onde, e em quantas direções. */
const PASSO_DA_PROCURA = 0.25
const LONGE_DEMAIS = 8
const DIRECOES = 16
/** Confere a reta em passos deste tamanho, em casas. */
const PASSO_DA_RETA = 0.2

export interface SaidaDeBaixo {
  /** A mesma sala sem as paredes do que o prende. */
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

/** A mesma sala sem estas paredes e, com `semAgua`, sem a água dela. */
function salaSem(sala: SalaDaVida, paredes: readonly Wall[], semAgua: boolean): SalaDaVida {
  const { agua, rua, perto, ...resto } = sala
  const semElas = (as: RuaViva['perto']): RuaViva['perto'] => (x0, y0, x1, y1) => as(x0, y0, x1, y1).filter((w) => !paredes.some((o) => mesmoTraco(w, o)))
  return {
    ...resto,
    ...(agua === undefined || semAgua ? {} : { agua }),
    ...(rua === undefined ? {} : { rua: { ...rua, perto: semElas(rua.perto) } }),
    ...(perto === undefined ? {} : { perto: semElas(perto) }),
  }
}

/** O chão livre mais perto de `f` que `serve`, em reta pela sala `solta`; `null` = nenhum por perto. */
function chaoMaisPerto(sala: SalaDaVida, solta: SalaDaVida, f: Ponto, corpo: number, folga: number, serve: (p: Ponto) => boolean): Ponto | null {
  for (let raio = PASSO_DA_PROCURA; raio <= LONGE_DEMAIS; raio += PASSO_DA_PROCURA) {
    for (let k = 0; k < DIRECOES; k += 1) {
      const lado = (k * 2 * Math.PI) / DIRECOES
      const para = { x: f.x + Math.cos(lado) * raio * sala.grid, y: f.y + Math.sin(lado) * raio * sala.grid }
      if (pontoLivre(sala, para, folga) && serve(para) && retaPassa(solta, f, para, corpo)) return para
    }
  }
  return null
}

/** O que `f` faz para sair de baixo do que caiu nele; `null` = nada o prende. */
export function saidaDeBaixo(map: MapData, { sala, alcance, desvia }: ChaoDaGente, f: Ponto, corpo: number, folga: number): SaidaDeBaixo | null {
  // Quase todos chegam a uma ponta de onde estão: só quem não chega paga a procura.
  if (!desvia || alcance.chega(f)) return null
  const emCima = paredesEmCimaDe(map, sala.piso, f)
  const naAgua = naAguaDaSala(sala, f)
  // Já passou do contorno e ainda encosta nele: termina de sair, senão fica rente ao móvel para sempre, sem caminho.
  const encostado = emCima.length === 0 && !naAgua
  const livre = alcance.livre(f)
  if (sala.rua !== undefined && encostado && livre) return null
  // Atrás da porta fechada ele também não chega à porta da rua, com móveis ou sem: ali não é o móvel que o prende.
  const semMoveis = sala.rua === undefined ? chaoSemMoveis(map, sala.sala.id) : null
  const cercado = semMoveis?.alcance.chega(f) === true
  if (encostado && livre && !cercado) return null
  const solta = encostado ? sala : salaSem(sala, emCima, naAgua)
  // No quarto de porta fechada vale qualquer chão dele, e o miolo de outro móvel não é chão.
  const serve = semMoveis === null || cercado ? alcance.chega : (p: Ponto) => alcance.pedacos(p).length > 0 && paredesEmCimaDe(map, sala.piso, p).length === 0
  const para = chaoMaisPerto(sala, solta, f, corpo, folga, serve)
  if (para !== null) return { sala: solta, para }
  // Um móvel encostado no outro: passa pelos dois.
  const porCima = !cercado || semMoveis === null ? null : chaoMaisPerto(sala, semMoveis.sala, f, corpo, folga, serve)
  if (porCima !== null && semMoveis !== null) return { sala: semMoveis.sala, para: porCima }
  return encostado ? null : { sala: solta, para: null }
}
