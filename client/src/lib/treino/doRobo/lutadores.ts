/** Quem está na luta: de pé, o mais ferido, o invocado que cai logo e quem pode ser alvo, tirado de robo.ts na Fase 3 da arrumação. */
import { motivoDoNaoAlvo, motivoDoProvocado } from '../../batalha/condicoes'
import { seguraDePe, type TurnosDaCena } from '../../batalha/turnos'
import { type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../../vidaDaFicha'
import { type VistaDasPassivas, type Lutador } from './tipos'

/** De pé = vida acima de 0, sem vida legível, ou segura pela peça "De pé" (a mesma leitura de `fimDaLuta`). */
export function dePe(personagem: Personagem, sistema: SistemaDeRpg | null, quedas: TurnosDaCena['quedas']): boolean {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  return vida === null || vida.atual > 0 || seguraDePe(quedas, personagem.id)
}

/** As vagas de pé que estão na ordem, na ordem das vagas. */
export function lutadoresDePe(vista: VistaDasPassivas): Lutador[] {
  const recurso = recursoDeVida(vista.sistema)
  const porId = new Map(vista.personagens.map((personagem) => [personagem.id, personagem]))
  // L2: o invocado em campo também luta (a carta é a do bando, não a dele): é alvo e aliado como as fichas.
  const naOrdem = new Set([...vista.turnos.cartas.map((carta) => carta.tokenId), ...(vista.turnos.invocados ?? []).map((invocado) => invocado.tokenId)])
  const lista: Lutador[] = []
  for (const vaga of vista.vagas) {
    if (!naOrdem.has(vaga.tokenId)) continue
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined) continue
    const vida = recurso === null ? null : vidaDoPersonagem(copia, recurso)
    if (vida !== null && vida.atual <= 0 && !seguraDePe(vista.turnos.quedas, vaga.personagemId)) continue
    lista.push({ vaga, copia, vida, proporcao: vida === null ? 1 : vida.atual / vida.maximo })
  }
  return lista
}

/** Do mais ferido ao menos (empate: a ordem das vagas; `sort` é estável). */
export function doMaisFerido(lutadores: readonly Lutador[]): Lutador[] {
  return [...lutadores].sort((a, b) => a.proporcao - b.proporcao)
}

/** Quem ainda tem vida para perder: bater em quem está de pé com 0 (a peça "De pé") não tira nada. Só eles = todos, para a luta andar. */
export function comVidaAPerder(inimigos: Lutador[]): Lutador[] {
  const comVida = inimigos.filter((lutador) => lutador.vida === null || lutador.vida.atual > 0)
  return comVida.length === 0 ? inimigos : comVida
}

/** L2: em até quantos golpes do melhor golpe de agora o invocado inimigo cai para valer o alvo no lugar do sugerido. */
const GOLPES_PARA_DERRUBAR_O_INVOCADO = 2

/**
 * L2 (opção `invocacao`): o invocado inimigo com menos vida que cai em até `GOLPES_PARA_DERRUBAR_O_INVOCADO` golpes de
 * `dano` (o melhor golpe no sugerido); `undefined` = fica o sugerido. O app só sugere quem tem carta na ordem (o invocado
 * age na carta do bando), e sem isto o robô nunca batia num invocado: ele nunca caía e o dono nunca invocava de novo (o
 * estresse dava sempre o máximo por luta). O mais duro que isso o robô deixa e bate no dono, que o chamaria de novo de
 * graça: bater sempre no invocado travava a luta de dois invocadores (Kael x Morvath passava das 40 rodadas). Com o dono
 * caído, o invocado que ficou é o único inimigo de pé e vira o alvo (`inimigos[0]`, em `golpesDoRobo`), e a luta não
 * trava. Por isso o invocado duro de máximo 1 sai 1 vez por luta (a Armadura Viva do Kael no estresse): é o esperado.
 */
export function invocadoQueCaiLogo(inimigos: readonly Lutador[], invocados: ReadonlySet<string>, dano: number): Lutador | undefined {
  if (dano <= 0) return undefined
  let maisFraco: Lutador | undefined
  let vidaDoMaisFraco = Number.POSITIVE_INFINITY
  for (const lutador of inimigos) {
    const atual = lutador.vida?.atual
    if (atual === undefined || !invocados.has(lutador.vaga.tokenId) || atual > dano * GOLPES_PARA_DERRUBAR_O_INVOCADO || atual >= vidaDoMaisFraco) continue
    maisFraco = lutador
    vidaDoMaisFraco = atual
  }
  return maisFraco
}

/**
 * B5 (`trocarAlvo`): a regra aceita o golpe de alvo escolhido neste inimigo (ele não tem o "Não pode ser alvo"). L6 (PRO):
 * nem quem mira (`quemMiraTokenId`) está provocado por outro ("Só mira quem pôs"); a mesma regra do host.
 */
export function podeSerAlvo(turnos: TurnosDaCena, lutador: Lutador, quemMiraTokenId: string): boolean {
  if (motivoDoNaoAlvo(turnos.selos, lutador.vaga.tokenId, { area: false, ajuda: false }) !== null) return false
  return motivoDoProvocado(turnos.selos, quemMiraTokenId, lutador.copia.id, () => null) === null
}
