import { modificadorDoTeste } from '../../lib/batalha/marca'
import { IDS_DAS_PERICIAS } from '../../lib/dbt/modelo'
import { epBase, periciaDaFicha } from '../../lib/dbt/regras/ficha'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { Vez } from './agir'
import { semAcento } from './desenhoDaCategoria'
import { atendida, casaDe, liga, valorDe, type MundoDaLoja, type Negocio } from './mundo'

/**
 * O TESTE DE PERÍCIA na pechincha: uma vez por conversa, a mesa rola 1d20 com o bônus dela. Passou ou não, muda a vela ou o piso da loja, e
 * nunca além do limite que os preços contam (`Negocio.limite`). A dificuldade é do mestre: ela lê só se deu certo.
 */

/** Quanto o teste vale na vela, em ofertas. */
const NA_VELA = 2
/** E no piso, como parte da etiqueta. */
const NO_PISO = 0.05

export interface RolagemDaPericia {
  dado: number
  bonus: number
}

const aberta = (n: Negocio | null | undefined): Negocio | null => (n !== null && n !== undefined && n.fim === null ? n : null)

/** `null` = pode testar agora. */
export function porQueNaoTesta(mundo: MundoDaLoja, quem: string): string | null {
  if (!liga(mundo, 'pericia')) return 'O teste está desligado.'
  const p = mundo.pessoas[quem]
  const n = aberta(p?.negocio)
  if (n === null) return 'Não há conversa aberta.'
  if (!atendida(mundo, quem)) return 'Espere a sua vez.'
  if (n.teste !== undefined) return 'Você já testou nesta conversa.'
  return p.esperando === null ? null : 'A loja ainda está pensando.'
}

/** O piso anda a favor dela ou contra, sem passar do limite nem do que a loja já disse. */
function mexerNoPiso(n: Negocio, passou: boolean): void {
  const passo = Math.max(1, Math.round(n.etiqueta * NO_PISO))
  if (n.lado === 'compra') n.segredo = passou ? Math.max(n.limite, n.segredo - passo) : Math.min(n.pedido, n.segredo + passo)
  else n.segredo = passou ? Math.min(n.limite, n.segredo + passo) : Math.max(n.pedido, n.segredo - passo)
}

function mexerNaVela(n: Negocio, paciencia: number, passou: boolean): void {
  n.paciencia = Math.max(0, paciencia + (passou ? NA_VELA : -NA_VELA))
  n.pacienciaMax = Math.max(n.pacienciaMax ?? 0, n.paciencia)
  // A vela que apaga aqui é a palavra final da loja, como quando apaga por oferta.
  n.ultima = n.paciencia === 0
}

export function aplicarOTeste({ mundo, p, quem, diz }: Vez, { dado, bonus }: RolagemDaPericia): string | undefined {
  const porque = porQueNaoTesta(mundo, quem)
  const n = aberta(p.negocio)
  if (porque !== null || n === null) return porque ?? 'Não há conversa aberta.'
  const passou = dado + bonus >= valorDe(mundo, 'pericia')
  n.teste = { passou }
  if (casaDe(mundo).pericia.muda === 'paciencia' && n.paciencia !== null) mexerNaVela(n, n.paciencia, passou)
  else mexerNoPiso(n, passou)
  diz(passou ? 'testeBom' : 'testeRuim')
  return undefined
}

const ABA_DAS_PERICIAS = 'pericias'

/**
 * O bônus dela pelas regras do sistema da aventura. No motor com lista própria de perícias, o da ficha; nos outros, o do atributo com esse nome,
 * ou o melhor entre os atributos da perícia: os do cartão dela, senão os do livro. Sem nada disso, o dado puro.
 */
export function bonusDaPericia(personagem: Personagem, sistema: SistemaDeRpg, nome: string): number {
  const procurado = semAcento(nome)
  if (sistema.motor === 'dragon-ball-tales' && personagem.dbt !== undefined) {
    const id = IDS_DAS_PERICIAS.find((pericia) => pericia.replaceAll('-', ' ') === procurado)
    if (id !== undefined) return periciaDaFicha(id, personagem.dbt, personagem.atributos, epBase(personagem.dbt).valor).bonus
  }
  const direto = sistema.atributos.find((atributo) => semAcento(atributo.nome) === procurado)
  const doCartao = (personagem.abas[ABA_DAS_PERICIAS] ?? []).find((cartao) => semAcento(cartao.nome) === procurado)?.atributos ?? []
  const doLivro = (sistema.catalogos?.pericias ?? []).find((pericia) => semAcento(pericia.nome) === procurado)?.atributos ?? []
  const ligados = direto !== undefined ? [direto.id] : doCartao.length > 0 ? doCartao : doLivro
  return ligados.length === 0 ? 0 : Math.max(...ligados.map((id) => modificadorDoTeste(personagem, sistema, id)))
}
