import { criarRoboDeGente, type PartidaDoRobo, type RoboDeGente } from '../../lib/fechaduras/roboDeGente'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import type { RoboDaFechadura } from '../tipos'
import { avancar, criarPartida, efeito, girar, modulo, quantosAlinhados, RUNAS_POR_ANEL, terminou, type FaseDasRunas, type PartidaDasRunas, type Sentido } from './logica'

/**
 * O ROBÔ DO SELO RÚNICO (regra global de teste de jogos, camada 1): joga a
 * `logica.ts` como gente, sem tela, vendo só o que a tela mostra.
 *
 * - NÃO sabe a regra do arrasto: acha que cada anel gira sozinho até girá-lo
 *   uma vez e ver quem mais andou (aí aprende aquele anel).
 * - Escolhe olhando o selo: quantas ᛟ estão na marca e quão longe estão as
 *   outras. Primeiro procura um giro que melhore; se nenhum melhora, pensa dois
 *   giros à frente (demora mais); se nem assim, mexe num anel para ver o que
 *   acontece. Lembra os últimos estados e não volta a eles (gente lembra).
 * - Cada giro: uma reação de ~250 ms, o tempo de pensar e o tempo de ver o
 *   giro na tela. Às vezes (erro de gente) gira para o lado errado.
 *
 * O relógio do jogo só anda depois do primeiro giro, como na tela.
 */

/** O giro na tela: o robô espera vê-lo acabar antes de decidir de novo. */
export const ANIMACAO_DO_GIRO_MS = 180
/** Ler o selo e escolher o giro que melhora. */
const PENSAR_MS = 450
/** Nenhum giro melhora: procurar dois giros à frente. */
const PENSAR_FUNDO_MS = 1_400
/** Nem dois giros: mexer num anel para ver o que acontece. */
const MEXER_PARA_VER_MS = 700
/** Chance de girar para o lado errado (fator sobre a chance base de erro). */
const FATOR_DO_LADO_ERRADO = 0.3
/** Quantos estados ele lembra para não voltar a eles. */
const MEMORIA = 10
/** Teto de segurança do laço. */
const TETO_DE_GIROS = 400

export interface AmostraDasRunas {
  /** Segundos de jogo. */
  t: number
  posicoes: number[]
  alinhados: number
  giros: number
  fase: FaseDasRunas
}

/** O que ele vê no selo: cada ᛟ na marca vale muito; cada passo longe dela custa. */
function nota(posicoes: readonly number[]): number {
  let longe = 0
  for (const p of posicoes) {
    const m = modulo(p)
    longe += Math.min(m, RUNAS_POR_ANEL - m)
  }
  return quantosAlinhados(posicoes) * 10 - longe
}

interface Jogo {
  p: PartidaDasRunas
  aoPasso?: (p: PartidaDasRunas) => void
}

function esperar(jogo: Jogo, ms: number): void {
  if (!jogo.p.comecou || terminou(jogo.p)) return
  jogo.p = avancar(jogo.p, ms).partida
  jogo.aoPasso?.(jogo.p)
}

function jogar(fechadura: Fechadura, gente: RoboDeGente, aoPasso?: (p: PartidaDasRunas) => void): { resultado: PartidaDoRobo; partida: PartidaDasRunas } {
  // O selo sai do próprio robô: a mesma semente de gente dá o mesmo selo.
  const jogo: Jogo = { p: criarPartida(fechadura, Math.floor(gente.sortear() * 2 ** 31)), aoPasso }
  const { config } = jogo.p
  const n = config.aneis
  const conhece = Array.from({ length: n }, () => false)
  const lembrados: string[] = [jogo.p.posicoes.map(modulo).join(',')]
  let erros = 0
  // O que ele ACHA que acontece: o anel que ele já girou, com o arrasto que viu; o outro, sozinho.
  const preve = (posicoes: readonly number[], anel: number, sentido: Sentido): number[] =>
    posicoes.map((p, j) => p + sentido * (conhece[anel] ? efeito(config, anel, j) : j === anel ? 1 : 0))
  const giros: { anel: number; sentido: Sentido }[] = []
  for (let anel = 0; anel < n; anel++) giros.push({ anel, sentido: 1 }, { anel, sentido: -1 })
  const novo = (posicoes: readonly number[]): boolean => !lembrados.includes(posicoes.map(modulo).join(','))

  for (let vez = 0; vez < TETO_DE_GIROS && !terminou(jogo.p); vez++) {
    const agora = jogo.p.posicoes
    const notaAgora = nota(agora)
    let escolha: { anel: number; sentido: Sentido } | null = null
    let pensar = PENSAR_MS
    let melhor = notaAgora
    for (const g of giros) {
      const depois = preve(agora, g.anel, g.sentido)
      const valor = nota(depois)
      if (valor > melhor && novo(depois)) {
        melhor = valor
        escolha = g
      }
    }
    if (escolha === null) {
      pensar = PENSAR_FUNDO_MS
      for (const g of giros) {
        const meio = preve(agora, g.anel, g.sentido)
        if (!novo(meio) && quantosAlinhados(meio) < quantosAlinhados(agora)) continue
        for (const h of giros) {
          const valor = nota(preve(meio, h.anel, h.sentido))
          if (valor > melhor && novo(meio)) {
            melhor = valor
            escolha = g
          }
        }
      }
    }
    if (escolha === null) {
      // Mexe para ver: de preferência num anel que ainda não girou.
      pensar = MEXER_PARA_VER_MS
      const naoGirados = giros.filter((g) => !conhece[g.anel])
      const lista = naoGirados.length > 0 ? naoGirados : giros
      escolha = lista[Math.floor(gente.sortear() * lista.length)]
    }
    esperar(jogo, gente.reacao() + pensar)
    if (terminou(jogo.p)) break
    let sentido = escolha.sentido
    if (gente.errou(FATOR_DO_LADO_ERRADO)) {
      sentido = sentido === 1 ? -1 : 1
      erros += 1
    }
    jogo.p = girar(jogo.p, escolha.anel, sentido).partida
    jogo.aoPasso?.(jogo.p)
    conhece[escolha.anel] = true
    lembrados.push(jogo.p.posicoes.map(modulo).join(','))
    if (lembrados.length > MEMORIA) lembrados.shift()
    esperar(jogo, ANIMACAO_DO_GIRO_MS)
  }
  const p = jogo.p
  return { resultado: { venceu: p.fase === 'aberta', segundos: p.tempoMs / 1000, passos: p.giros, erros }, partida: p }
}

export function jogarRunas(fechadura: Fechadura, gente: RoboDeGente): PartidaDoRobo {
  return jogar(fechadura, gente).resultado
}

export const ROBO: RoboDaFechadura | null = jogarRunas

/** O gráfico do estado (camada 2): uma partida do robô, amostrada a cada 0,1 s do relógio do jogo, sem tela. */
export function amostrarPartida(fechadura: Fechadura, semente: number): { amostras: AmostraDasRunas[]; partida: PartidaDasRunas; resultado: PartidaDoRobo } {
  const amostras: AmostraDasRunas[] = []
  let proxima = 0
  let anterior: PartidaDasRunas | null = null
  const amostrar = (p: PartidaDasRunas): void => {
    // O estado vale de `anterior` até o instante de `p`: as amostras entre os dois mostram o que estava na tela.
    const vale = anterior ?? p
    while (p.comecou && proxima <= p.tempoMs + 1e-9) {
      const fonte = proxima < p.tempoMs - 1e-9 ? vale : p
      amostras.push({ t: Math.round(proxima) / 1000, posicoes: [...fonte.posicoes], alinhados: quantosAlinhados(fonte.posicoes), giros: fonte.giros, fase: fonte.fase })
      proxima += 100
    }
    // O giro que abre não anda o relógio: a amostra seguinte já mostra o selo aberto (depois do fim nada muda).
    const ultima = amostras[amostras.length - 1]
    if (terminou(p) && ultima !== undefined && ultima.fase !== p.fase) {
      amostras.push({ t: Math.round(proxima) / 1000, posicoes: [...p.posicoes], alinhados: quantosAlinhados(p.posicoes), giros: p.giros, fase: p.fase })
      proxima += 100
    }
    anterior = p
  }
  const { resultado, partida } = jogar(fechadura, criarRoboDeGente({ semente }), amostrar)
  return { amostras, partida, resultado }
}
