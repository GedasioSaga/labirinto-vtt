/**
 * Os textos do guarda que investiga (R4.1 e R4.2 da rotina de NPC): o "Ao flagrar" da ficha, o cartão do alcance e os
 * botões do guarda. Nenhum vai ao jogador. Os nomes entram sem artigo ("Prender Cris"): a ficha não diz se é "o" ou "a".
 */
import type { AoFlagrar, MomentoDaFala } from '../../types/mapa/vida'

export const ROTULO_DO_AO_FLAGRAR = 'Ao flagrar'

export const NOME_DO_AO_FLAGRAR: Readonly<Record<AoFlagrar, string>> = {
  corre: 'Corre atrás',
  pergunta: 'Me pergunta',
  alarme: 'Vai ao alarme',
  avisa: 'Só me avisa',
}

/** Com a Furtividade desligada, toda escolha age como "Só me avisa". */
export const GUARDA_SEM_FURTIVIDADE = 'Só vale com a Furtividade ligada. Sem ela, este guarda só avisa você.'

/** As falas em balão: a chave e a frase de cada hora. */
export const FALA_EM_BALAO = 'Fala em balão'
export const QUANDO_FALA: Readonly<Record<MomentoDaFala, string>> = {
  estranha: 'Quando estranha',
  corre: 'Quando corre',
  alcanca: 'Quando alcança',
}
export const DICA_DAS_FALAS = 'Uma frase por vez. Só lê quem vê o guarda e quem ele viu. No barulho, fala quem vai ver, e lê quem também ouviu. Vazio, ele não fala nessa hora.'

export const TITULO_DO_CARTAO = 'Guardas'
/** Quem o guarda viu, quando a ficha já não está em cena nenhuma. */
export const ALGUEM = 'alguém'

/** As linhas do cartão, uma por guarda que espera o mestre. */
export const alcancou = (guarda: string, ficha: string) => `${guarda} alcançou ${ficha}`
export const flagrouPergunta = (guarda: string, ficha: string) => `${guarda} flagrou ${ficha}`
export const viu = (guarda: string, ficha: string) => `${guarda} viu ${ficha}`
export const prendeu = (guarda: string, ficha: string) => `${guarda} prendeu ${ficha}`
export const conversa = (guarda: string, ficha: string) => `${guarda} conversa com ${ficha}`
export const emLuta = (guarda: string, ficha: string) => `${guarda} vai à luta com ${ficha}`
export const correAtras = (guarda: string, ficha: string) => `${guarda} corre atrás de ${ficha}`
export const procura = (guarda: string, ficha: string) => `${guarda} procura ${ficha}`

/** Os botões do alcance. */
export const prender = (ficha: string) => `Prender ${ficha}`
export const soltar = (ficha: string) => `Soltar ${ficha}`
export const DEIXAR_ESCAPAR = 'Deixar escapar'
export const ABRIR_BATALHA = 'Abrir batalha'
export const CONVERSAR = 'Conversar'
export const CORRER_ATRAS = 'Correr atrás'
export const MANDAR_ATRAS = 'Mandar atrás'
export const DEIXAR_PASSAR = 'Deixar passar'

/** O que os guardas das cenas de fundo fazem: a frase da linha com o nome da cena ("Tomé viu Ana em Porão"). */
export const EM_OUTRAS_CENAS = 'Em outras cenas'
export const emOutraCena = (frase: string, cena: string) => `${frase.replace(/[.]$/, '')} em ${cena}`
export const IR_ATE = 'Ir até'
/** O nome do botão para o leitor de tela: há um por linha. */
export const irAteOGuarda = (guarda: string, cena: string) => `Ir até ${guarda}, em ${cena}`

/** Quantos ficam fora do cartão (no máximo 3 linhas). */
export const maisGuardas = (n: number) => (n === 1 ? 'mais 1 guarda' : `mais ${n} guardas`)

/** Os botões do guarda na ficha dele. */
export const pararGuarda = (guarda: string) => `Parar ${guarda}`
export const fazerAndar = (guarda: string) => `Fazer ${guarda} andar`
export const esquece = (guarda: string) => `${guarda} esquece`

/** "Todos esquecem": o primeiro clique pergunta (a cena calma faz direto). */
export const TODOS_ESQUECEM = 'Todos esquecem'
export function perguntaDoTodosEsquecem(presas: readonly string[], cacando: boolean): string | null {
  if (presas.length === 1) return `Soltar ${presas[0] ?? ''} e acalmar?`
  if (presas.length > 1) return `Soltar ${presas.length} fichas e acalmar?`
  return cacando ? 'Encerrar a caçada e acalmar?' : null
}
