import type { JeitoDeAndar } from '../../lib/vida/furtividade'
import { GRAU_MAXIMO_DO_MEDIDOR } from '../../regras/vida/furtividade'

/**
 * OS TEXTOS DA FURTIVIDADE (R5, `docs/design/imersao/rotina/DESENHO.md` §5 e §7): a página Cena do mestre e a tela do
 * jogador. Um lugar só, para o mestre e a jogadora lerem a mesma palavra.
 */

export const ROTULO_DA_FURTIVIDADE = 'Furtividade'

export const DICA_DA_FURTIVIDADE = {
  ligada: 'Os jogadores veem o anel do passo, o medidor dos guardas, "Te viram" e a borda; jogam pedra e acendem a lanterna.',
  desligada: 'Desligada: o guarda que vê alguém só avisa você. Nada disso aparece para os jogadores.',
} as const

export const ROTULOS_DOS_AJUSTES = {
  folego: 'Fôlego',
  casas: 'Casas',
  segundos: 'A cada (s)',
  pedra: 'Pedra',
  alcanceDaPedra: 'Som (casas)',
  lanterna: 'Lanterna',
  anel: 'Anel do passo',
  borda: 'Borda vermelha',
  segundosDaBorda: 'Some em (s)',
  contar: 'Contar ao jogador como foi visto',
} as const

/** "Sempre: 5 casas a cada 3 s". */
export function resumoDoFolego(casas: number, segundos: number): string {
  return `Sempre: ${casas} casas a cada ${segundos} s`
}

// ---------------------------------------------------------------------------------------------- a tela do jogador

export const TE_VIRAM = 'Te viram'

/** O anel do passo: a dica e o texto ("Parada: sem som", "Passo: 1 casa", "Passo: 3 casas"). */
export const DICA_DO_ANEL = 'O seu passo soa até aqui'
export function passoNoAnel(casas: number): string {
  return casas === 0 ? 'Parada: sem som' : `Passo: ${casas} ${casas === 1 ? 'casa' : 'casas'}`
}

/** O medidor de um guarda que ela vê: "Tomé: 2 de 4"; sem nome, "Guarda". */
export const GUARDA_SEM_NOME = 'Guarda'
export function grauDoGuarda(nome: string, grau: number): string {
  return `${nome}: ${grau} de ${GRAU_MAXIMO_DO_MEDIDOR}`
}

const PALAVRA_DO_ANDAR: Record<JeitoDeAndar, string> = { parado: 'sem se mexer', devagar: 'devagar', andando: 'andando', correndo: 'correndo' }

/** A frase longa, só com "Contar ao jogador como foi visto": "Te viram: a 4 casas, no claro, correndo." */
export function teViramComo(casas: number, noClaro: boolean, andar: JeitoDeAndar): string {
  const perto = casas < 1 ? 'cara a cara' : casas === 1 ? 'a 1 casa' : `a ${casas} casas`
  return `${TE_VIRAM}: ${perto}, ${noClaro ? 'no claro' : 'no escuro'}, ${PALAVRA_DO_ANDAR[andar]}.`
}

/** "Tomé te alcançou…", até o mestre decidir. */
export function alcancouVoce(nome: string): string {
  return `${nome} te alcançou…`
}

export const PRESA = 'Um guarda prendeu você. Só o mestre solta.'
