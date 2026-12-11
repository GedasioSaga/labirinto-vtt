/**
 * Os tipos de dano do golpe: o que a causa do cartão bate (queimadura = fogo...), o tipo pelo nome e a
 * lista que vai no golpe. Saiu de `golpe.ts` no corte da Fase 3; a fachada reexporta os públicos, então
 * importe de lá, como sempre.
 */

import type { ChaveDaMecanica } from '../mecanicasAMao'
import { pecasDoCartao } from '../mecanica/leitura'
import { type TipoQueCausa, lerMecanica, type TipoQueBate } from '../mecanica/modelo'
import { type TipoDoGolpe as TipoDoDanoDoGolpe, TIPOS_DE_DANO, chaveDaCondicao, NOMES_DOS_TIPOS_DE_DANO } from '../../condicoes/modelo'

/** O tipo do dano de cada condição que o golpe montado causa (as que não são dano de um elemento ficam sem tipo). */
const TIPO_DO_DANO_DA_CAUSA: Readonly<Partial<Record<TipoQueCausa, TipoDoDanoDoGolpe>>> = { queimadura: 'fogo', veneno: 'veneno', congelamento: 'gelo', choque: 'eletricidade' }

/** Os tipos de dano que um golpe pode ter (o "qualquer" é a ausência). */
const TIPOS_DO_DANO_DO_GOLPE: readonly TipoDoDanoDoGolpe[] = TIPOS_DE_DANO.filter((tipo): tipo is TipoDoDanoDoGolpe => tipo !== 'qualquer')

/**
 * L8f (o recorte B9b (h) do balanceador): o tipo do dano de cada condição que o cartão causa (Queimadura = Fogo), lido da
 * mecânica CRUA, como `bateDoCartao`: `pecasDoCartao` já trocou o `golpe` pelos selos (`pecasParaOMotor`) e não tem mais a
 * `causa`. Sem mecânica montada, o que as peças lidas ainda trazem. O motor (`tiposDoGolpe`) e o robô (`tiposDoGolpeDoRobo`)
 * leem daqui: uma conta só.
 */
export function tiposDaCausaDoCartao(cartao: ChaveDaMecanica | null): TipoDoDanoDoGolpe[] {
  if (cartao === null || typeof cartao === 'string') return []
  const crua = cartao.mecanica === undefined ? null : lerMecanica(cartao.mecanica)
  const causas = crua?.tipo === 'pecas' ? (crua.mecanica.golpe?.causa ?? []) : (pecasDoCartao(cartao)?.golpe?.causa ?? [])
  const tipos = new Set<TipoDoDanoDoGolpe>()
  for (const causa of causas) {
    const tipo = TIPO_DO_DANO_DA_CAUSA[causa.tipo]
    if (tipo !== undefined) tipos.add(tipo)
  }
  return [...tipos]
}

/** O tipo de dano de um nome ("Fogo", o rótulo do elemento do Imbuir); `null` = não é tipo de dano. */
function tipoDoDanoPeloNome(nome: string): TipoDoDanoDoGolpe | null {
  const chave = chaveDaCondicao(nome)
  return TIPOS_DO_DANO_DO_GOLPE.find((tipo) => tipo === chave || chaveDaCondicao(NOMES_DOS_TIPOS_DE_DANO[tipo]) === chave) ?? null
}

/**
 * Rework das condições (PLANO.md risco 3, E3): os tipos do dano do golpe, cada um uma vez: como ele bate (a resposta
 * vence o gravado), o que as peças causam (Queimadura = Fogo) e o elemento escolhido do Imbuir (o rótulo dele é o
 * nome do tipo). Vazio = qualquer tipo.
 */
export function tiposDoGolpe(bate: TipoQueBate | null, cartao: ChaveDaMecanica | null, rotulos: readonly string[]): TipoDoDanoDoGolpe[] {
  const tipos = new Set<TipoDoDanoDoGolpe>()
  if (bate !== null) tipos.add(bate)
  for (const tipo of tiposDaCausaDoCartao(cartao)) tipos.add(tipo)
  for (const rotulo of rotulos) {
    const tipo = tipoDoDanoPeloNome(rotulo)
    if (tipo !== null) tipos.add(tipo)
  }
  return [...tipos]
}
