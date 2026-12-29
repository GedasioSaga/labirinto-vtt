import type { FichaDoJogador } from '../../../components/batalha/BatalhaDoJogador'
import { faixaDoJogador, recursosDaCarta, type DadosDaFaixa, type FichaNaFaixa } from '../../../components/batalha/dadosDaFaixa'
import { CASA_DA_ARENA } from '../../../lib/arena/grade'
import type { EstadoParaJogador } from '../../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../../lib/personagem'
import type { DueloNoFio } from '../../../lib/treino/duelo'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { CasaDoTreino, VagaDaLuta } from '../../../lib/treino/mesaEmMemoria'
import { retratoDoBoneco } from './grade/retratos'
import { dePe } from './quemJoga'

/**
 * O que a Arena do site lê de uma luta: o fio do treino e do duelo
 * (`DueloNoFio`, 2 lados) e o da luta de N lados (`LutaNoFio`, Arena
 * multijogador F5) cabem aqui. Só os campos que a grade e o HUD leem.
 */
export interface FioDaArena {
  fim: { tipo: string } | null
  lutadores: { vagas: readonly VagaDaLuta[]; personagens: readonly Personagem[] }
  posicoes: Readonly<Record<string, CasaDoTreino>>
  turnos: DueloNoFio['turnos']
  regras: DueloNoFio['regras']
  efeitos: DueloNoFio['efeitos']
  registro: DueloNoFio['registro']
}

/**
 * O QUE O HUD DA ARENA LÊ numa luta do site (fatia H): o `BatalhaDoJogador` e
 * a `FaixaDaOrdem` do app pedem as fichas da tela (nome, retrato, posição) e
 * as cópias do lado de quem joga; aqui elas saem do fio (`DueloNoFio`), que o
 * treino monta no navegador e o duelo recebe do servidor. Puro: sem React.
 */

/** As fichas da luta como o HUD as lê: o id é o do token, o retrato é o da grade (na demo, o rosto inventado), a posição em px da grade. */
export function fichasDaLuta(fio: FioDaArena, demo: boolean): (FichaDoJogador & { characterId: string })[] {
  const porId = new Map(fio.lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  return fio.lutadores.vagas.map((vaga) => {
    const doc = porId.get(vaga.personagemId)
    const casa = fio.posicoes[vaga.tokenId]
    const ficha: FichaDoJogador & { characterId: string } = {
      id: vaga.tokenId,
      name: doc?.nome ?? 'Ficha',
      imageData: retratoDoBoneco(doc?.retrato ?? null, vaga.origem, demo),
      characterId: vaga.personagemId,
    }
    if (casa !== undefined) {
      ficha.x = casa.col * CASA_DA_ARENA
      ficha.y = casa.row * CASA_DA_ARENA
    }
    return ficha
  })
}

/** As cópias de quem joga (`ehMinha`: no treino e no duelo, o lado inteiro; no time, só as da conta): o menu da vez, a reação e a mira leem a ficha delas. */
export function copiasDoLado(fio: FioDaArena, ehMinha: (vaga: VagaDaLuta) => boolean): Personagem[] {
  const ids = new Set(fio.lutadores.vagas.filter(ehMinha).map((vaga) => vaga.personagemId))
  return fio.lutadores.personagens.filter((personagem) => ids.has(personagem.id))
}

/**
 * A ficha é pública no treino e no duelo (revisão da M2): a carta do outro
 * lado, que a vista manda sem a Vida ("oculta", como na mesa), ganha os
 * números, o Escudo e o "caiu" da cópia que o fio já traz inteira, como as
 * cartas da Arena do app mostram os dois lados. Os números são os do sistema da campanha.
 */
export function faixaComFichaPublica(dados: DadosDaFaixa, fio: FioDaArena, sistema: SistemaDeRpg): DadosDaFaixa {
  const vagaDoToken = new Map(fio.lutadores.vagas.map((vaga) => [vaga.tokenId, vaga]))
  const porId = new Map(fio.lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  const cartas = dados.cartas.map((carta) => {
    if (carta.vida !== 'oculta') return carta
    const vaga = vagaDoToken.get(carta.tokenId)
    const doc = vaga === undefined ? undefined : porId.get(vaga.personagemId)
    if (doc === undefined) return carta
    const recursos = recursosDaCarta(doc, sistema)
    const escudo = doc.recursos.escudo ?? 0
    return { ...carta, vida: recursos.length > 0 ? ('numeros' as const) : ('sem' as const), recursos, caiu: !dePe(doc, sistema, fio.turnos.quedas), ...(escudo > 0 ? { escudo } : {}) }
  })
  return { ...dados, cartas }
}

/**
 * A faixa de quem arbitra a luta de N lados: o servidor manda ao árbitro todas
 * as fichas como "eu" (ele vê os números de todas), mas nenhuma é dele. A
 * faixa diz "Vez de <ficha>" e "Depois: <ficha>", como a do mestre, e nunca
 * "Sua vez", "Você joga em 2 turnos" nem "Abre a sua ficha".
 */
function faixaDeQuemArbitra(dados: DadosDaFaixa): DadosDaFaixa {
  const proxima = dados.proxima === null || dados.proxima === dados.vez ? undefined : dados.cartas.find((carta) => carta.id === dados.proxima)
  return {
    ...dados,
    cartas: dados.cartas.map((carta) => (carta.minha ? { ...carta, minha: false } : carta)),
    minhaVez: false,
    depois: proxima === undefined ? null : `Depois: ${proxima.nome}`,
  }
}

/** O que a faixa da ordem da Arena do site lê. `arbitra` = quem olha arbitra a luta de N lados. */
export interface EntradaDaFaixa {
  vista: EstadoParaJogador
  fio: FioDaArena
  fichas: readonly FichaNaFaixa[]
  /** As cópias de quem joga (`copiasDoLado`). */
  meus: readonly Personagem[]
  sistema: SistemaDeRpg
  arbitra: boolean
}

/**
 * A faixa da ordem da Arena do site: a do jogador, com a ficha pública. A de
 * quem arbitra lê os números de todas as fichas (ele não tem cópias suas, e
 * sem elas a carta diria "Sem vida na ficha") e diz de quem é a vez.
 */
export function faixaDaArena({ vista, fio, fichas, meus, sistema, arbitra }: EntradaDaFaixa): DadosDaFaixa {
  const personagens = arbitra ? fio.lutadores.personagens : meus
  const dados = faixaComFichaPublica(faixaDoJogador({ estado: vista, fichas, personagens, sistema }), fio, sistema)
  return arbitra ? faixaDeQuemArbitra(dados) : dados
}
