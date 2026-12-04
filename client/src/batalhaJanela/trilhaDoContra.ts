// O QUE A MESA ESCREVE NA TROCA DE QUEM AGE FORA DA VEZ (L7g, fila nº 14d (a), docs/design/laboratorio-de-mecanicas/PLANO.md
// §6 L7, "Ficou da L7f"). A troca serve a três origens: o 20 na reação (o contra-ataque de hoje), a técnica que dá a ação a
// outro ("Comando: Ataque!") e o gatilho do próprio dono (a Sentinela do Bastião Vigia). Só o 20 na reação tem o selo do dado,
// e a vez volta sempre para quem a tinha (`vezDe`), que no gatilho não é o dono.
import type { ContraNoEspelho } from './tipos'

type ContraDaTrilha = Pick<ContraNoEspelho, 'quem' | 'de' | 'vezDe' | 'motivo' | 'origem'>

/** O que deu a ação: "Morvath atacou", "Mira usou Comando: Ataque!" ou "Sentinela de Bastião Vigia disparou". */
function oQueDeu(contra: ContraDaTrilha): string {
  if (contra.motivo === 'reacao' || contra.origem === null) return `${contra.de} atacou`
  return contra.motivo === 'gatilho' ? `${contra.origem} de ${contra.quem} disparou` : `${contra.de} usou ${contra.origem}`
}

/** A trilha "1. … / 2. … / 3. …" da troca. */
export function trilhaDoContra(contra: ContraDaTrilha): readonly [string, string, string] {
  const age = contra.motivo === 'reacao' ? `${contra.quem} contra-ataca` : `${contra.quem} age fora da vez`
  return [`1. ${oQueDeu(contra)}`, `2. ${age}`, `3. Volta para ${contra.vezDe}`]
}

/** O selo "20" ("Tirou 20 na reação"): só no contra-ataque que nasceu do 20 na reação. */
export function tirouVinte(contra: ContraDaTrilha): boolean {
  return contra.motivo === 'reacao'
}

/** O aviso do rodapé depois de usar a ação: "Vera contra-atacou com Soco." ou "Bastião Vigia agiu fora da vez com Golpe de Escudo." */
export function textoDoUso(contra: ContraDaTrilha, golpe: string, mesmoAssim: boolean): string {
  const verbo = contra.motivo === 'reacao' ? 'contra-atacou' : 'agiu fora da vez'
  return `${contra.quem} ${verbo} com ${golpe}${mesmoAssim ? ' mesmo assim' : ''}.`
}

/** O aviso do rodapé no "Abrir mão (mover)": para quem a vez voltou. */
export function textoDoAbrirMao(contra: ContraDaTrilha): string {
  return `${contra.quem} abriu mão do golpe: a vez voltou para ${contra.vezDe}.`
}
