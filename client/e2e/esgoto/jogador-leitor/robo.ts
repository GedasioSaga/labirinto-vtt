/**
 * O MESTRE-ROBÔ do jogador-leitor (plano 10, seção 7, item 3): responde o que o app pergunta ao mestre, pelos MESMOS
 * botões que o mestre clica, sem dar dica e sem saber a solução. Regras fixas, escritas aqui e só aqui:
 *   - "Deixar" (a lista de efeitos que pergunta, pegar item que pede, se esconder): deixa. O host já conferiu tudo.
 *   - Porta pedida: "forçar" é teste na mesa, um d20 da semente (11 ou mais abre, +1 no relógio do robô); pedir ou
 *     bater numa porta trancada, o robô diz não.
 *   - Gás: com máscara na mochila, "Nada"; sem, o primeiro dano que o app oferece.
 * O relógio do robô (segmentos) só conta no registro: o robô não mexe no cronômetro do app.
 */
import type { Page } from '@playwright/test'

/** O sorteio da mesa, repetível: a mesma semente dá a mesma sessão. */
export class Dado {
  constructor(private estado: number) {}
  d20(): number {
    this.estado = (Math.imul(this.estado, 1664525) + 1013904223) >>> 0
    return (this.estado % 20) + 1
  }
}

export interface ContextoDoRobo {
  /** O último gesto da jogadora (o robô só decide a porta quando ela pediu para forçar). */
  gesto: string
  /** Os nomes da mochila dela agora. */
  mochila: string[]
}

const PEDE_FORCAR = /^for[cç]ar /i
const MASCARA = /m[aá]scara/i

async function clicar(mestre: Page, nome: string | RegExp): Promise<boolean> {
  const botao = mestre.getByRole('button', { name: nome, exact: typeof nome === 'string' }).first()
  if (!(await botao.isVisible().catch(() => false))) return false
  await botao.click({ timeout: 3_000 }).catch(() => undefined)
  return true
}

export class MestreRobo {
  relogio = 0
  constructor(private readonly dado: Dado) {}

  /** Responde o que estiver pedindo resposta no mestre; devolve o que fez (para o registro, nunca para a jogadora). */
  async atender(mestre: Page, contexto: ContextoDoRobo): Promise<string[]> {
    if (mestre.isClosed()) return ['mestre fora do ar']
    const feito: string[] = []
    for (let volta = 0; volta < 4; volta += 1) {
      const antes = feito.length
      const porta = mestre.getByRole('button', { name: 'Destrancar e abrir', exact: true }).first()
      if (await porta.isVisible().catch(() => false)) {
        const forca = PEDE_FORCAR.test(contexto.gesto)
        const rolou = forca ? this.dado.d20() : 0
        const abre = forca && rolou >= 11
        if (abre) {
          await porta.click({ timeout: 3_000 }).catch(() => undefined)
          this.relogio += 1
        } else await porta.locator('xpath=..').getByRole('button', { name: 'Não', exact: true }).first().click({ timeout: 3_000 }).catch(() => undefined)
        feito.push(forca ? `porta forçada: d20 = ${rolou}, ${abre ? 'abriu (+1 no relógio)' : 'não abriu'}` : 'porta pedida: não (trancada)')
      }
      if (await clicar(mestre, 'Deixar')) feito.push('deixou (pergunta do app ao mestre)')
      const comMascara = contexto.mochila.some((n) => MASCARA.test(n))
      if (comMascara && (await mestre.getByRole('button', { name: /^Dano \d+$/ }).first().isVisible().catch(() => false))) {
        if (await clicar(mestre, 'Nada')) feito.push('gás: nada (máscara)')
      } else if (await clicar(mestre, /^Dano \d+$/)) feito.push('gás: dano')
      if (feito.length === antes) break
      await mestre.waitForTimeout(300)
    }
    // Vazio no registro não distinguia "nada pediu resposta" de "o robô nem olhou" (1ª rodada cega, 20/12).
    return feito.length > 0 ? feito : ['sem pedido do app']
  }
}
