import { bonusParaOGolpe, golpeDoBonus } from '../../lib/batalha/bonusDoGolpe'
import type { BonusDaBatalha } from '../../lib/batalha/combate'
import { CAMPO_DO_DANO, formulaUsaBala, lerFormula, type LeituraDoDano } from '../../lib/batalha/formula'
import { SUFIXO_DO_GOLPE, armasDe, balaDoPedido, type ArmaDaFicha, type BalaDaArma } from '../../lib/batalha/leituraDaFicha'
import { danoDaTecnica } from '../../lib/batalha/leituraDaTecnica'
import { comAPadraoNaFrente } from '../../lib/batalha/mecanica/arma'
import { formulaDoDanoDasPecas, pecasDoCartao } from '../../lib/batalha/mecanica/leitura'
import { danoUsaArma } from '../../lib/batalha/mecanica/modelo'
import { formulaDaMecanica } from '../../lib/batalha/mecanicasAMao'
import type { CartaoDaFicha, Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'

/**
 * B38 (28/12/2026): COM QUAL ARMA A TÉCNICA SAI. A fórmula com "Dano da Arma" ou "Dano da Bala", de quem leva mais de uma
 * arma, somava a primeira equipada: um arremesso de dano 0 e sem bala deixava a técnica só com o atributo. Aqui cada arma
 * equipada ganha a conta pronta (com a bala do pente dela), e uma vem marcada:
 *  - a Arma padrão da ficha, sempre: a escolha é de quem joga. Se ela não serve à fórmula, o aviso diz o que conta 0;
 *  - sem padrão, a de maior dano entre as que servem: com bala, se a fórmula pede bala, e com dano, se pede o da arma;
 *  - nenhuma serve: a de maior dano, com o aviso.
 *
 * A mesma escolha para a jogadora, o mestre, a sugestão do NPC, o Testar e o editor da habilidade.
 * Pura: sem store, sem rede.
 */

/** O que a leitura do dano precisa da técnica: sem `id`, vale só o texto do campo Dano (o editor). */
type CartaoDaTecnica = Pick<CartaoDaFicha, 'campos'> & Partial<Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>>

export interface QuemUsaATecnica {
  personagem: Personagem
  sistema: SistemaDeRpg
  /** O bônus dos selos de quem age; as partes que não valem com a arma saem aqui. */
  bonus?: BonusDaBatalha
  acumuladores?: Readonly<Record<string, number>>
}

/** Uma arma equipada, com a técnica já calculada com ela. */
export interface ArmaParaATecnica {
  arma: ArmaDaFicha
  /** A bala que sai com ela (a do pente), quando a fórmula pede bala. */
  bala: BalaDaArma | null
  dano: LeituraDoDano
  /** Por que não serve à fórmula, em duas palavras; `null` = serve. */
  nota: 'não usa bala' | 'pente vazio' | 'dano 0' | null
  /** A mesma coisa numa frase, para quando ela é a escolhida. */
  aviso: string | null
}

export interface EscolhaDaArma {
  /** As equipadas, a padrão na frente. Mais de uma = a mira pergunta. */
  armas: readonly ArmaParaATecnica[]
  /** A que vem marcada; `null` = nenhuma equipada. */
  marcada: ArmaParaATecnica | null
  /** O aviso da marcada, ou o de não haver arma nenhuma. */
  aviso: string | null
}

const NENHUMA_USA_BALA = 'Nenhuma arma equipada usa bala: a bala conta 0.'

/** A fórmula que a batalha lê: a das peças, a da tabela à mão, ou o campo Dano. */
function formulaDaTecnica(cartao: CartaoDaTecnica): string {
  return formulaDoDanoDasPecas(cartao) ?? (cartao.id === undefined ? null : formulaDaMecanica(cartao.id)) ?? cartao.campos[CAMPO_DO_DANO] ?? ''
}

/** A conta para sem uma arma? Na montada, só a que liga o Dano da Arma na peça. */
function pedeArma(cartao: CartaoDaTecnica, { personagem, sistema }: QuemUsaATecnica): boolean {
  const pecas = pecasDoCartao(cartao)
  if (pecas !== null && !danoUsaArma(pecas.dano)) return false
  return danoDaTecnica(cartao, { personagem, sistema, arma: null }).tipo === 'precisaArma'
}

function comAArma(cartao: CartaoDaTecnica, quem: QuemUsaATecnica, pede: { arma: boolean; bala: boolean }, arma: ArmaDaFicha): Omit<ArmaParaATecnica, 'aviso'> {
  const { personagem, sistema, bonus, acumuladores } = quem
  const bala = pede.bala ? balaDoPedido(arma, undefined) : null
  const bonusDaBatalha = bonusParaOGolpe(bonus, golpeDoBonus({ id: cartao.id ?? '', nome: cartao.nome ?? '', mecanica: cartao.mecanica }, arma))
  const dano = danoDaTecnica(cartao, { personagem, sistema, arma, bala, bonusDaBatalha, acumuladores })
  if (pede.bala && bala === null) return { arma, bala, dano, nota: arma.exigeMunicao === true ? 'pente vazio' : 'não usa bala' }
  const soDela = pede.arma ? lerFormula('Dano da Arma', { personagem, sistema, arma, vidaDoAlvo: null }) : null
  return { arma, bala, dano, nota: soDela?.tipo === 'valor' && soDela.valor <= 0 ? 'dano 0' : null }
}

function avisoDaArma({ arma, nota }: Omit<ArmaParaATecnica, 'aviso'>, algumaUsaBala: boolean): string | null {
  const nome = arma.nome.trim() || 'A arma'
  switch (nota) {
    case null:
      return null
    case 'pente vazio':
      return `O pente de ${nome} está vazio: a bala conta 0.`
    case 'dano 0':
      return `${nome} tem dano 0.`
    case 'não usa bala':
      if (!algumaUsaBala) return NENHUMA_USA_BALA
      return `${nome} ${arma.armaPadrao === true ? 'é a arma padrão e ' : ''}não usa bala: a bala conta 0.`
  }
}

/** A de maior dano; empate fica com a primeira. O dano que a ficha não lê perde de qualquer número. */
function aMaisForte(armas: readonly ArmaParaATecnica[]): ArmaParaATecnica | null {
  const valor = ({ dano }: ArmaParaATecnica): number => (dano.tipo === 'valor' ? dano.valor : Number.NEGATIVE_INFINITY)
  return armas.reduce<ArmaParaATecnica | null>((melhor, uma) => (melhor === null || valor(uma) > valor(melhor) ? uma : melhor), null)
}

/** As armas da técnica e a que vem marcada; `null` = a fórmula não usa o Dano da Arma nem o da Bala (nada muda). */
export function armaDaTecnica(cartao: CartaoDaTecnica, quem: QuemUsaATecnica): EscolhaDaArma | null {
  const pede = { arma: pedeArma(cartao, quem), bala: formulaUsaBala(formulaDaTecnica(cartao)) }
  if (!pede.arma && !pede.bala) return null
  // O golpe da Híbrida não atira: quando a fórmula pede bala, dela só vale o tiro.
  const equipadas = armasDe(quem.personagem).filter((arma) => !pede.bala || !arma.id.endsWith(SUFIXO_DO_GOLPE))
  const contas = comAPadraoNaFrente(equipadas).map((arma) => comAArma(cartao, quem, pede, arma))
  const algumaUsaBala = contas.some((conta) => conta.nota !== 'não usa bala')
  const armas = contas.map((conta) => ({ ...conta, aviso: avisoDaArma(conta, algumaUsaBala) }))
  const marcada = armas.find(({ arma }) => arma.armaPadrao === true) ?? aMaisForte(armas.filter(({ nota }) => nota === null)) ?? aMaisForte(armas)
  // Sem arma nenhuma, a conta que pede a arma já para e diz isso; a que só pede a bala sairia menor, calada.
  return { armas, marcada, aviso: marcada === null ? (pede.arma ? null : NENHUMA_USA_BALA) : marcada.aviso }
}
