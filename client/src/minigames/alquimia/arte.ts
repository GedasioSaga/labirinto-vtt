import { ampulheta } from './arte/mao'
import { cenaExtrair, cenaFerver, cenaMisturar, cenaMoer } from './arte/cenas'
import { fundo } from './arte/fundos'
import { cenaDoNascimento, type FrascoNascendo } from './arte/nascimento'
import { anda, pintaParticulas } from './arte/particulas'
import { H, W, type Pincel } from './arte/pincel'
import { limitar, type Etapa } from './sim'

/**
 * ARTE: tudo o que se vê na bancada, desenhado por código. Lê o estado da simulação, nunca muda. As plantas e os frascos são os
 * ícones de `icones.ts`, postos pela tela. Luz de vela vinda de cima e da esquerda; sem contorno preto; cor contida.
 *
 * Porte do protótipo aprovado pelo dono (23/12/2026), traço por traço. O desenho mora em `arte/`; aqui, o quadro.
 */

export { mostra } from './arte/mao'
export { fundo, LUGARES, type LugaresDaBancada } from './arte/fundos'
export { comeca, limpar, reage } from './arte/particulas'
export { nascer, temposDe, type FrascoNascendo } from './arte/nascimento'
export { corDaMistura, corPura, H, W } from './arte/pincel'

/** O fim de cada etapa em segundos, para a ampulheta: a do alambique acaba no último pingo. */
function duracaoDa(etapa: Etapa): number {
  if (etapa.tipo !== 'extrair') return etapa.numeros.tempo
  return etapa.pingos[etapa.pingos.length - 1].nasce + etapa.numeros.incha + 0.6
}

function cenaDa(c: Pincel, etapa: Etapa, ids: readonly string[], calmo: boolean): void {
  switch (etapa.tipo) {
    case 'moer':
      return cenaMoer(c, etapa, ids)
    case 'extrair':
      return cenaExtrair(c, etapa, ids, calmo)
    case 'ferver':
      return cenaFerver(c, etapa, ids, calmo)
    case 'misturar':
      return cenaMisturar(c, etapa, ids, calmo)
  }
}

/** Um quadro do frasco nascendo, na mesa Livre. */
export function desenharNascimento(c: Pincel, nascendo: FrascoNascendo, { calmo, escala }: { calmo: boolean; escala: number }): void {
  c.drawImage(fundo('nascimento', escala), 0, 0, W, H)
  cenaDoNascimento(c, nascendo, calmo)
}

/** Um quadro da bancada vazia (`cena` nula) ou da etapa de agora. */
export function desenhar(c: Pincel, cena: { etapa: Etapa; ids: readonly string[] } | null, { bancada, calmo, dt, escala }: { bancada: 'receitas' | 'livre'; calmo: boolean; dt: number; escala: number }): void {
  if (cena === null) {
    c.drawImage(fundo(bancada, escala), 0, 0, W, H)
    return
  }
  const { etapa, ids } = cena
  c.drawImage(fundo(etapa.tipo, escala), 0, 0, W, H)
  anda(dt)
  cenaDa(c, etapa, ids, calmo)
  pintaParticulas(c)
  ampulheta(c, 48, 48, limitar(1 - etapa.t / duracaoDa(etapa), 0, 1))
}
