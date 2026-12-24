import type { JeitoDeAndar } from '../../lib/vida/furtividade'
import { GRAU_MAXIMO_DO_MEDIDOR } from '../../regras/vida/furtividade'
import type { RecusaDaPedra } from '../../tipos/rede'

/**
 * OS TEXTOS DA FURTIVIDADE (R5, `docs/design/imersao/rotina/DESENHO.md` §5 e §7): a página Cena do mestre e a tela do
 * jogador. Um lugar só, para o mestre e a jogadora lerem a mesma palavra.
 */

export const ROTULO_DA_FURTIVIDADE = 'Furtividade'
export const LIGAR_A_FURTIVIDADE = 'Ligar a Furtividade'

export const DICA_DA_FURTIVIDADE = {
  ligada: 'Os jogadores veem o anel do passo, o medidor dos guardas, "Te viram" e a borda; jogam pedra e acendem a lanterna.',
  desligada: 'Desligada: o guarda que vê alguém só avisa você. Nada disso aparece para os jogadores.',
  desligadaSemGuarda: 'Desligada: nada aparece para os jogadores. Ligada, vale mesmo sem guarda nesta cena: eles veem o anel do passo, jogam pedra e acendem a lanterna.',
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

const casasEscritas = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',')
/** "1 casa", "1,5 casa", "5 casas". */
function comACasa(n: number): string {
  const escrito = Math.round(n * 10) / 10
  return `${casasEscritas(n)} ${escrito > 0 && escrito < 2 ? 'casa' : 'casas'}`
}

/** O que o número do som faz, para o mestre (`regras/vida/onda.ts`: "claro" até a metade do alcance; `lib/vida/barulho.ts`: só um vai ver). */
export function oQueOSomDaPedraFaz(alcance: number): string {
  return `Só o guarda mais perto vai ver, se estiver a até ${comACasa(alcance / 2)} de onde ela cai. Os outros, a até ${comACasa(alcance)}, só viram o rosto. Parede no caminho abafa o som.`
}

/** "Sempre: 5 casas a cada 3 s". */
export function resumoDoFolego(casas: number, segundos: number): string {
  return `Sempre: ${comACasa(casas)} a cada ${segundos} s`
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

// Os botões dela (23/12/2026).
export const ROTULO_DA_PEDRA = 'Pedra'
export const ROTULO_DA_LANTERNA = 'Lanterna'
export const LANTERNA_ACESA = 'Lanterna acesa: os guardas veem você no escuro'
export const ROTULOS_DA_MIRA = { desistir: 'Desistir' } as const

/** A dica da mira: onde clicar e o que o barulho faz. */
export function ondeAPedraCai(som: number): string {
  return `Clique onde a pedra cai: só o guarda mais perto dali, a até ${comACasa(som / 2)}, vai olhar; os outros viram o rosto`
}

/** O mostrador do fôlego: "Fôlego: 5 casas", "Fôlego: 2 de 5 casas · mais em 2 s", "Sem fôlego · volta em 2 s". */
export function folegoNoMostrador(resta: number, casas: number, faltaMs: number): string {
  if (faltaMs <= 0) return `Fôlego: ${comACasa(casas)}`
  const s = Math.max(1, Math.ceil(faltaMs / 1000))
  return resta < 0.05 ? `Sem fôlego · volta em ${s} s` : `Fôlego: ${casasEscritas(resta)} de ${comACasa(casas)} · mais em ${s} s`
}
export function dicaDoFolego(casas: number, segundos: number): string {
  return `Você anda até ${comACasa(casas)} a cada ${segundos} s`
}

/** Por que a pedra não saiu. Só o que ela já vê: nada aqui diz o que há do outro lado da parede. */
export function recusaDaPedra(porque: RecusaDaPedra, casas: number, faltaS: number): string {
  if (porque === 'longe') return `Longe demais: a pedra vai até ${casas} ${casas === 1 ? 'casa' : 'casas'}`
  if (porque === 'parede') return 'Tem uma parede no caminho'
  if (porque === 'naoVe') return 'Você não está vendo esse lugar'
  if (porque === 'espera') return faltaS > 0 ? `Espere ${faltaS} s para jogar outra` : 'Já pode jogar outra'
  return 'Agora não dá para jogar a pedra'
}

// ---------------------------------------------------------------------------------- por que ninguém vê (a página Cena)

/** Por que os jogadores não veem a Furtividade (ou só parte dela) nesta cena; `null` = está tudo certo. */
export function porQueNinguemVe(fichasDeJogadorNaCena: number, guardasNaCena: number): string | null {
  if (fichasDeJogadorNaCena === 0) return 'Ninguém está vendo ainda: nenhum jogador na mesa tem ficha nesta cena. Para testar, abra a Visão de jogador.'
  if (guardasNaCena === 0) return 'Sem guarda nesta cena: os jogadores veem o anel, a pedra e a lanterna, mas ninguém escuta nem procura. Para ter um guarda, abra a ficha de um NPC e escolha o jeito Guarda.'
  return null
}
