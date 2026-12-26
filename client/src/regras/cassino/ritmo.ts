/**
 * O RITMO DA PUXADA: quando cada rolo para e quanto dura a puxada inteira. A tela encena por aqui, e o mestre usa a mesma
 * conta para só acender a festa do mapa depois do último rolo de quem joga. A espera maior do último rolo existe quando o
 * que já parou pode mesmo dar o prêmio grande, e só então.
 */
import { FRENTE_DA_MAQUINA, type Giro, type MaquinaDoCassino, type Rodada } from './maquinas'

/** Do puxar ao primeiro rolo parar, e de um rolo ao outro. */
const PRIMEIRO_ROLO_MS: Readonly<Record<MaquinaDoCassino, number>> = { antigo: 850, moderno: 650, pirata: 650 }
const ENTRE_ROLOS_MS: Readonly<Record<MaquinaDoCassino, number>> = { antigo: 420, moderno: 230, pirata: 240 }
/** O último rolo demora mais quando os outros já mostraram o símbolo do prêmio grande na linha do meio. */
const SUSPENSE_MS = 1100
/** O balanço do último rolo até ficar quieto: só então o prêmio aparece. */
export const ASSENTAR_MS = 380
/** Entre um giro grátis e o outro, com o ganho daquele à vista. */
export const ENTRE_GIROS_MS = 700
/** Os giros grátis depois que ela pede pressa: os rolos param quase juntos, e a pausa entre um giro e outro é um piscar. */
export const GRATIS_LIGEIRO = { primeiroRoloMs: 420, entreRolosMs: 25, entreGirosMs: 120 } as const
/** O baú tremendo até abrir. */
export const TESOURO_MS = 1800

/** Faltando só o último rolo, a linha do meio ainda pode dar o prêmio grande. */
export function quaseOGrande(maquina: MaquinaDoCassino, { janela }: Pick<Rodada, 'janela'>): boolean {
  const { grande, linhas } = FRENTE_DA_MAQUINA[maquina]
  return janela.slice(0, -1).every((rolo, i) => rolo[linhas[0][i]] === grande)
}

/** Em que instante cada rolo desta rodada para, em ms desde o começo dela. */
export function paradasDosRolos(maquina: MaquinaDoCassino, rodada: Pick<Rodada, 'janela'>): number[] {
  const ultimo = rodada.janela.length - 1
  return rodada.janela.map((_, i) => PRIMEIRO_ROLO_MS[maquina] + i * ENTRE_ROLOS_MS[maquina] + (i === ultimo && quaseOGrande(maquina, rodada) ? SUSPENSE_MS : 0))
}

/** Da puxada até o resultado inteiro à vista. */
export function duracaoDoGiro(maquina: MaquinaDoCassino, giro: Pick<Giro, 'rodadas' | 'tesouro'>): number {
  const dosRolos = giro.rodadas.reduce((soma, rodada) => soma + Math.max(...paradasDosRolos(maquina, rodada)) + ASSENTAR_MS, 0)
  return dosRolos + (giro.rodadas.length - 1) * ENTRE_GIROS_MS + (giro.tesouro === undefined ? 0 : TESOURO_MS)
}
