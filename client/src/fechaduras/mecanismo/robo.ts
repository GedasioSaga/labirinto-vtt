import type { PartidaDoRobo, RoboDeGente } from '../../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura } from '../../lib/fechaduras/tipos'
import type { RoboDaFechadura } from '../tipos'
import { acionar, colocar, estadoInicial, gerarMecanismo, porAPeca, tirar, type EstadoDoMecanismo, type Mecanismo, type Tamanho } from './logica'

/**
 * O ROBÔ DO MECANISMO (teste de jogos, camada 1): joga a `logica.ts` como
 * gente. Monta a corrente da manivela até a trava uma engrenagem por vez;
 * cada passo custa a reação de gente (roboDeGente) mais o tempo de procurar
 * a peça na bandeja e arrastá-la. Às vezes se engana (tamanho errado, eixo
 * errado), às vezes puxa a alavanca antes da hora para testar, e quando uma
 * engrenagem bate na vizinha tira a que atrapalha. Nunca reage em tempo zero.
 */

/** Segundos para achar a peça certa, por peça na bandeja: bandeja cheia demora mais. */
const OLHAR_POR_PECA_S = 0.35
/** Segundos para arrastar a engrenagem até o eixo. */
const ARRASTAR_S = 0.9
/** Segundos para conferir antes de puxar a alavanca. */
const CONFERIR_S = 0.8
/** Gente desiste depois de tantos passos. */
const PASSOS_MAX = 80
/** Mais eixos e mais iscas confundem mais: multiplica a chance de erro. */
const CONFUSAO: Readonly<Record<DificuldadeDaFechadura, number>> = { facil: 1, normal: 1.6, dificil: 2.4 }
/** Chance, por passo, de puxar a alavanca antes de terminar (para ver até onde gira). */
const TESTAR_ANTES = 0.05

function tamanhoPosto(m: Mecanismo, e: EstadoDoMecanismo, eixoId: string): Tamanho | undefined {
  const pecaId = e.postas[eixoId]
  return pecaId === undefined ? undefined : m.pecas.find((p) => p.id === pecaId)?.tamanho
}

/** A peça para pôr: do `tamanho` pedido (ou de outro, se `errado`), preferindo a que está fora do lugar certo. */
function escolherPeca(m: Mecanismo, e: EstadoDoMecanismo, tamanho: Tamanho, errado: boolean, gente: RoboDeGente): string | undefined {
  const bemPostas = new Set(Object.entries(e.postas).filter(([eixo, peca]) => m.solucao[eixo] !== undefined && m.pecas.find((p) => p.id === peca)?.tamanho === m.solucao[eixo]).map(([, peca]) => peca))
  const candidatas = m.pecas.filter((p) => !bemPostas.has(p.id) && (errado ? p.tamanho !== tamanho : p.tamanho === tamanho))
  if (candidatas.length === 0) return undefined
  const naBandeja = candidatas.filter((p) => !Object.values(e.postas).includes(p.id))
  const lista = naBandeja.length > 0 ? naBandeja : candidatas
  return lista[Math.floor(gente.sortear() * lista.length)].id
}

export function jogarMecanismo(fechadura: Fechadura, gente: RoboDeGente): PartidaDoRobo {
  const m = gerarMecanismo(fechadura, Math.floor(gente.sortear() * 2 ** 31))
  const caminho = Object.entries(m.solucao) as [string, Tamanho][]
  const fator = CONFUSAO[fechadura.dificuldade]
  let e = estadoInicial()
  let segundos = 0
  let atrapalha: string | undefined
  const reagir = () => gente.reacao() / 1000
  const olhar = () => reagir() + OLHAR_POR_PECA_S * m.pecas.length * (0.6 + 0.8 * gente.sortear())

  while (e.passos < PASSOS_MAX) {
    if (atrapalha !== undefined) {
      segundos += reagir() + ARRASTAR_S * 0.6
      e = tirar(e, atrapalha)
      atrapalha = undefined
      continue
    }
    const alvo = caminho.find(([eixo, tamanho]) => tamanhoPosto(m, e, eixo) !== tamanho)
    if (alvo === undefined && m.encaixe !== null && !e.pecaPosta) {
      segundos += olhar()
      const r = porAPeca(m, e)
      e = r.estado
      if (!r.ok) atrapalha = r.contra
      continue
    }
    if (alvo === undefined || (e.passos > 2 && gente.sortear() < TESTAR_ANTES * fator)) {
      segundos += reagir() + CONFERIR_S
      const r = acionar(m, e)
      e = r.estado
      if (r.resultado.tipo === 'abriu') return { venceu: true, segundos, passos: e.passos, erros: e.erros }
      continue
    }
    const [eixoCerto, tamanhoCerto] = alvo
    segundos += olhar() + ARRASTAR_S
    let eixo = eixoCerto
    let peca: string | undefined
    if (gente.errou(fator)) {
      if (gente.sortear() < 0.6) {
        peca = escolherPeca(m, e, tamanhoCerto, true, gente)
      } else {
        const fora = m.eixos.filter((x) => m.solucao[x.id] === undefined && (m.encaixe === null || m.encaixe.eixo.id !== x.id))
        if (fora.length > 0) eixo = fora[Math.floor(gente.sortear() * fora.length)].id
        peca = escolherPeca(m, e, tamanhoCerto, false, gente)
      }
    }
    peca ??= escolherPeca(m, e, tamanhoCerto, false, gente)
    if (peca === undefined) break
    const r = colocar(m, e, peca, eixo)
    e = r.estado
    // Bateu: se quem atrapalha é peça posta fora da solução (ou no tamanho errado), tira.
    if (!r.ok && r.contra !== undefined && r.contra in e.postas && tamanhoPosto(m, e, r.contra) !== m.solucao[r.contra]) atrapalha = r.contra
  }
  return { venceu: false, segundos, passos: e.passos, erros: e.erros }
}

export const ROBO: RoboDaFechadura | null = jogarMecanismo
