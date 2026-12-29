import type { NivelDaCena } from '../../regras/vida/alarme'

/** Os textos do alarme, do nível da cena e da luta (R4.3 e R4.4 da rotina de NPC). Num lugar só. */

export const ESTE_E_UM_ALARME = 'Este é um alarme'
export const DICA_DO_ALARME = 'O guarda com “Vai ao alarme” corre até aqui e leva 3 s para tocar. Tocado, a gente que ouviu foge e até 4 guardas vêm ver.'
export const ALARME_SEM_FURTIVIDADE = 'Para os guardas, só vale com a Furtividade ligada. O Tocar agora funciona sem ela.'
export const SECAO_DO_ALARME = 'Alarme'
export const ALCANCE_DO_TOQUE = 'Ouve-se a'
export const TOCAR_AGORA = 'Tocar agora'
export const CORTAR_A_CORDA = 'Cortar a corda'
export const CONSERTAR_A_CORDA = 'Consertar a corda'
export const CORTA_DE_PERTO = 'Para cortar a corda, uma ficha de jogador precisa estar a 1,6 casa do alarme.'
export const CORDA_CORTADA = 'Corda cortada: o alarme não toca.'

export const NOME_DO_NIVEL: Readonly<Record<NivelDaCena, string>> = { calmo: 'Calmo', atento: 'Atento', cacada: 'Caçada' }
export const NIVEL_DA_CENA = 'Nível da cena'
export const CALAR_O_ALARME = 'Calar o alarme'
export const ACALMAR_TAMBEM = 'Acalmar também'

/** Nenhum guarda atrás de ninguém, e a cena ainda não se acalmou: por que o cartão continua aqui. */
export const NINGUEM_SEGUIDO: Readonly<Record<Exclude<NivelDaCena, 'calmo'>, string>> = {
  atento: 'Ninguém sendo seguido. Os guardas ainda estão atentos.',
  cacada: 'Ninguém sendo seguido. A caçada continua.',
}

export const correAoAlarme = (guarda: string, ficha: string): string => `${guarda} viu ${ficha} e corre ao alarme.`
export const tocaOAlarme = (guarda: string): string => `${guarda} está tocando o alarme.`
/** Quem tocou e já não está na cena. */
export const ALGUEM = 'Alguém'
export const tocou = (quem: string | null): string => (quem === null ? 'Você tocou o alarme.' : `${quem} tocou o alarme.`)

export function resumoDoAlarme(ligado: boolean, alcance: number): string {
  return ligado ? `Alarme, ouve-se a ${alcance} casas` : 'Não é alarme'
}

/** "Acalmar também" pergunta como o "Todos esquecem" quando há ficha presa. `null` = faz direto. */
export function perguntaDoAcalmar(presas: readonly string[]): string | null {
  if (presas.length === 0) return null
  return presas.length === 1 ? `Soltar ${presas[0]} e acalmar?` : `Soltar ${presas.length} fichas e acalmar?`
}

// ------------------------------------------------------------------ R4.4, a luta

export const lutaOuvida = (n: number): string => (n === 1 ? '1 guarda ouviu a luta.' : `${n} guardas ouviram a luta.`)
export const LUTA_NA_CENA = 'Luta na cena: a gente foge e os NPCs param.'
export const ENTRAM = 'Entram'
export const NAO_ENTRAM = 'Não entram'
export const A_LUTA_ACABOU = 'A luta acabou'
