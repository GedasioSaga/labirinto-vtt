import { aplicarAjustes, type Ajuste } from '../lib/ajusteDaFicha'
import { fichaComAMochilaDoBoneco } from '../lib/batalha/municaoDaFicha'
import { fichaSolta, fichasQueRecebem, resolverUsoFora, textoDoUsoFora, type FichaQueRecebe } from '../lib/mochila/usarItemFora'
import { fichaComMochila } from '../lib/mochila/juncao'
import { mochilaSemAMudanca } from '../lib/mochila/editarVaga'
import { numeroDaFicha, type Personagem } from '../lib/personagem'
import { moedasDe } from '../lib/troca'
import type { CarriedItem, Token } from '../types/map'
import { mesaDaAventura } from './mesaDaAventura'
import { MESTRE } from './batalha/cena'
import { useBatalhaStore } from './batalhaStore'

/**
 * O "USAR" FORA DA BATALHA NA MESA DO MESTRE (SISTEMA.md §5.2, Fase 8): lê a
 * cópia do mestre (a ficha, a mochila de agora, o token na cena), resolve
 * (`lib/mochila/usarItemFora.ts`) e grava: o gasto pela mochila (a da ficha,
 * ou a do boneco na aventura que não migrou), a cura pelo funil da ficha, as
 * condições pelo token. O mesmo para o "Usar" do mestre e para o pedido do
 * jogador, que o host confere antes (a ficha é dele) e manda para cá.
 *
 * A FICHA SEM PERSONAGEM (24/12/2026) usa também: a mochila e as condições são
 * do token (`fichaSolta`), e não há recurso de personagem a gravar.
 */

export interface PedidoDeUsoFora {
  sceneKey: string
  /** O token de quem usa (o dono da mochila na aventura que não migrou). */
  tokenId: string
  /** O personagem de quem usa; `null` = a ficha do mapa não tem um, e a mochila é a do token. */
  personagemId: string | null
  vagaId: string
  /** O personagem de quem recebe; `null` = ficha sem personagem, achada pelo `alvoTokenId`. */
  alvoPersonagemId: string | null
  alvoTokenId?: string
  /** Quem aparece no histórico da ficha ("Mestre", o nome do jogador). */
  quem: string
}

export type FeitoDoUsoFora = { ok: true; texto: string; desfazer: () => boolean } | { ok: false; motivo: string }

/** Os ajustes de recurso que levam `antes` a `depois`, com o `de` (o número de partida) para não pisar em mudança do meio. */
function ajustesEntre(antes: Personagem, depois: Personagem): Ajuste[] {
  const chaves = new Set([...Object.keys(antes.recursos), ...Object.keys(depois.recursos)])
  return [...chaves].flatMap((chave): Ajuste[] => {
    const de = numeroDaFicha(antes.recursos, chave)
    const valor = numeroDaFicha(depois.recursos, chave)
    return de === valor ? [] : [{ parte: 'recurso', chave, valor, de }]
  })
}

/** O inverso: volta ao número de antes (pela diferença, se outra mudança entrou no meio). */
function inversos(ajustes: readonly Ajuste[]): Ajuste[] {
  return ajustes.map((ajuste) => ({ parte: ajuste.parte, chave: ajuste.chave, valor: ajuste.de ?? ajuste.valor, de: ajuste.valor }))
}

/** As condições do token (pastilhas e prazos), para o Desfazer devolver. */
function condicoesDo(token: Token): Pick<Token, 'conditions' | 'condicoesProprias' | 'prazosDasCondicoes'> {
  return { conditions: token.conditions, condicoesProprias: token.condicoesProprias, prazosDasCondicoes: token.prazosDasCondicoes }
}

/** As fichas da cena que podem receber o item de `personagemId`, quem usa primeiro. */
export function candidatosAoUsoFora(sceneKey: string, personagemId: string): FichaQueRecebe[] {
  const personagens = mesaDaAventura.personagens()
  const quemUsa = personagens.find((candidato) => candidato.id === personagemId)
  return quemUsa === undefined ? [] : fichasQueRecebem(quemUsa, mesaDaAventura.fichasDaCena?.(sceneKey) ?? [], personagens)
}

/** Quem usa, e onde a mochila dele mora: na ficha de personagem ou no token. */
interface QuemUsaNaMesa {
  quemUsa: Personagem
  solta: boolean
  mochilaDeAgora: () => readonly CarriedItem[]
  gravarMochila: (mochila: CarriedItem[]) => boolean
}

function quemUsaNaMesa({ sceneKey, tokenId, personagemId }: PedidoDeUsoFora): QuemUsaNaMesa | null {
  const mesa = mesaDaAventura
  const fichaDe = () => mesa.personagens().find((candidato) => candidato.id === personagemId)
  const tokenDe = () => (mesa.fichasDaCena?.(sceneKey) ?? []).find((candidato) => candidato.id === tokenId)
  const noToken = (mochila: CarriedItem[]): boolean => mesa.gravarMochilaDoBoneco?.(sceneKey, tokenId, mochila) === true
  const ficha = fichaDe()
  if (ficha === undefined) {
    const token = tokenDe()
    return token === undefined ? null : { quemUsa: fichaSolta(token).personagem, solta: true, mochilaDeAgora: () => tokenDe()?.mochila ?? [], gravarMochila: noToken }
  }
  // A aventura que não migrou a mochila: a dona é a do boneco (como no tiro com munição).
  const doBoneco = mesa.mochilaDoBoneco?.(sceneKey, tokenId) ?? null
  if (doBoneco !== null) return { quemUsa: fichaComAMochilaDoBoneco(ficha, doBoneco), solta: false, mochilaDeAgora: () => mesa.mochilaDoBoneco?.(sceneKey, tokenId) ?? [], gravarMochila: noToken }
  return {
    quemUsa: ficha,
    solta: false,
    mochilaDeAgora: () => fichaDe()?.mochila ?? [],
    gravarMochila: (mochila) => mesa.ajustarPersonagem(ficha.id, (atual) => fichaComMochila(atual, mochila, moedasDe(atual))),
  }
}

/** Quem recebe: o personagem na cena ou, sem personagem, a ficha do mapa pelo id. */
function quemRecebeNaMesa(pedido: PedidoDeUsoFora, quemUsa: Personagem): FichaQueRecebe | undefined {
  const tokens = mesaDaAventura.fichasDaCena?.(pedido.sceneKey) ?? []
  if (pedido.alvoPersonagemId !== null) return fichasQueRecebem(quemUsa, tokens, mesaDaAventura.personagens()).find((candidata) => candidata.personagem.id === pedido.alvoPersonagemId)
  const token = tokens.find((candidato) => candidato.id === pedido.alvoTokenId && candidato.characterId === null)
  return token === undefined ? undefined : fichaSolta(token)
}

export function usarItemForaNaMesa(pedido: PedidoDeUsoFora): FeitoDoUsoFora {
  const mesa = mesaDaAventura
  const sistema = mesa.sistema()
  const dono = quemUsaNaMesa(pedido)
  if (dono === null) return { ok: false, motivo: 'A ficha de quem usa não está mais nesta cena' }
  const { quemUsa, gravarMochila, mochilaDeAgora } = dono
  const alvo = quemRecebeNaMesa(pedido, quemUsa)
  if (alvo === undefined) return { ok: false, motivo: 'Quem recebe precisa ser você ou uma ficha de jogador nesta cena' }
  const uso = resolverUsoFora(quemUsa, pedido.vagaId, alvo, sistema, pedido.quem, Date.now(), dono.solta)
  if (typeof uso === 'string') return { ok: false, motivo: uso }
  const vagaAntes: CarriedItem = uso.vaga
  if (!gravarMochila(uso.quemUsa.mochila ?? [])) return { ok: false, motivo: 'A mesa não gravou a mochila' }
  // A cura pelo funil da ficha, com o número de partida (`de`): o que mudou no meio não é pisado. A ficha solta não tem onde.
  const curas: { personagemId: string; ajustes: Ajuste[] }[] = dono.solta ? [] : [{ personagemId: quemUsa.id, ajustes: ajustesEntre(quemUsa, uso.quemUsa) }]
  if (uso.alvo !== null && alvo.solta !== true) curas.push({ personagemId: uso.alvo.id, ajustes: ajustesEntre(alvo.personagem, uso.alvo) })
  const curar = (ajustesDe: (ajustes: Ajuste[]) => Ajuste[]): void => {
    if (sistema === null) return
    for (const cura of curas) if (cura.ajustes.length > 0) mesa.ajustarPersonagem(cura.personagemId, (atual) => aplicarAjustes(atual, sistema, ajustesDe(cura.ajustes), pedido.quem, Date.now()))
  }
  curar((ajustes) => ajustes)
  const tokenAntes = alvo.token
  const tokenDepois = uso.tokenDoAlvo
  if (tokenAntes !== null && tokenDepois !== null) mesa.mudarFichaDaCena?.(pedido.sceneKey, tokenAntes.id, (atual) => ({ ...atual, ...condicoesDo(tokenDepois) }))
  // Nº 3 do levantamento: com batalha na cena, a limpeza tira também o selo de mesmo nome (senão o veneno seguiria pedindo "Aplicar").
  const linhaDosSelos = tokenAntes === null ? null : useBatalhaStore.getState().tirarSelosPeloUso(pedido.sceneKey, tokenAntes.id, uso.tirou, pedido.quem)
  const texto = textoDoUsoFora(quemUsa.nome, uso.vaga.nome, uso.alvo === null ? null : uso.alvo.nome, uso)
  const desfazer = (): boolean => {
    if (!gravarMochila(mochilaSemAMudanca(mochilaDeAgora(), vagaAntes.id, vagaAntes))) return false
    curar(inversos)
    if (tokenAntes !== null && tokenDepois !== null) mesa.mudarFichaDaCena?.(pedido.sceneKey, tokenAntes.id, (atual) => ({ ...atual, ...condicoesDo(tokenAntes) }))
    if (linhaDosSelos !== null) useBatalhaStore.getState().desfazer(pedido.sceneKey, linhaDosSelos, MESTRE)
    return true
  }
  return { ok: true, texto, desfazer }
}
