import type { LinhaDoRegistro, VidaNaLinha } from '../../lib/batalha/doRegistro/tipos'
import { partesDe } from '../../lib/batalha/doRegistro/vez'
import { recursoDeVida, recursoDoEscudo } from '../../lib/vidaDaFicha'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'

/**
 * O HP E O ESCUDO, ANTES E DEPOIS, NA LINHA DO REGISTRO (pedido do dono de 02/11/2026: "um log para ver quem deu dano em
 * quem", com "HP antes e depois"). O número já mora na linha: é o "de" e o "para" que o Desfazer guarda (as partes
 * "ficha" da reversão). Aqui ele só é lido, sem mexer no motor nem nos 200 caracteres do texto.
 *
 * Quem pode ver o quê fica com o `LeitorDasVidas`: o mestre lê todo mundo; o recorte do jogador devolve `null` para
 * quem ele não pode saber (`lib/batalha/vistaDoJogador.ts`), e a vida dessa ficha nem entra na lista.
 *
 * Puro: sem store, sem rede, sem tela.
 */

/** Quantas vidas uma linha leva (um golpe em área numa mesa cheia não chega perto). */
export const VIDAS_NA_LINHA_MAX = 12
/** Tetos do fio: o nome da ficha e o do recurso ("HP", "Escudo"). */
export const NOME_NA_VIDA_MAX = 80
export const ROTULO_DA_VIDA_MAX = 40

const SEM_NOME = 'Ficha'

/** Como ler as vidas de uma linha: o nome que quem olha dá à ficha (`null` = ele não pode ver a vida dela) e os recursos que contam. */
export interface LeitorDasVidas {
  nomeDe: (personagemId: string) => string | null
  recursos: readonly { id: string; rotulo: string }[]
}

/** Os recursos que a linha mostra: o HP e o Escudo do sistema. O Escudo entra porque o golpe que só gasta Escudo ficaria sem número. */
export function recursosDaVida(sistema: SistemaDeRpg | null): LeitorDasVidas['recursos'] {
  if (sistema === null) return []
  return [recursoDeVida(sistema), recursoDoEscudo(sistema)].flatMap((recurso) => (recurso === null ? [] : [{ id: recurso.id, rotulo: recurso.nome }]))
}

/**
 * As vidas que a linha mudou, na ordem em que mudaram. O golpe que bate várias vezes na mesma ficha vira um pedaço só
 * (450 → 320, 320 → 190 = 450 → 190); o que voltou ao mesmo número sai. A linha "ficha" (o ajuste à mão) fica de fora:
 * o texto dela já diz "HP 450 → 380".
 */
export function vidasDaLinha(linha: Pick<LinhaDoRegistro, 'tipo' | 'reversao'>, leitor: LeitorDasVidas): VidaNaLinha[] {
  if (linha.tipo === 'ficha') return []
  const vidas: (VidaNaLinha & { chave: string })[] = []
  for (const parte of partesDe(linha.reversao)) {
    if (parte.tipo !== 'ficha') continue
    const nome = leitor.nomeDe(parte.personagemId)
    if (nome === null) continue
    for (const mudanca of parte.partes) {
      const recurso = mudanca.parte === 'recurso' ? leitor.recursos.find((candidato) => candidato.id === mudanca.chave) : undefined
      if (recurso === undefined) continue
      const [de, para] = [Math.max(0, Math.round(mudanca.de)), Math.max(0, Math.round(mudanca.para))]
      const chave = `${parte.personagemId}|${recurso.id}`
      const anterior = vidas.find((vida) => vida.chave === chave && vida.para === de)
      if (anterior !== undefined) anterior.para = para
      else vidas.push({ chave, nome: nome.trim().slice(0, NOME_NA_VIDA_MAX) || SEM_NOME, rotulo: recurso.rotulo.slice(0, ROTULO_DA_VIDA_MAX), de, para })
    }
  }
  return vidas
    .filter((vida) => vida.de !== vida.para)
    .slice(0, VIDAS_NA_LINHA_MAX)
    .map(({ nome, rotulo, de, para }) => ({ nome, rotulo, de, para }))
}
