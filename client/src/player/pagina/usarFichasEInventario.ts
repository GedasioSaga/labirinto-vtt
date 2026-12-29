// Sessão do jogador (`main.tsx`), 3º bloco de hooks: as fichas dele (chat, terreno alto, chegada, painel),
// a mochila, o inventário, a ficha de personagem, a cor do laser, o "Onde estou" e o ferrolho.

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import { NO_TOKENS, filtroDaVistaDeBaixo, SEM_FICHAS_DE_CIMA } from './constantes'
import { useMemo, useState, useRef, useCallback, useEffect, useSyncExternalStore } from 'react'
import { chatFacesByName } from '../../lib/chat'
import { criarEspelhoDaCamera } from '../espelhoDaCamera'
import type { PlayerCharacter } from '../PlayerPanel'
import { readContract } from '../../lib/tokenLoan'
import { decodeExploration } from '../../lib/exploration'
import { giveTargets, carriedItemsOf } from '../../lib/items'
import { purseToward, moedasDe, ownTradeToken } from '../../lib/troca'
import type { InventarioDoJogador } from '../PlayerFicha'
import { fichasComAMochilaDasLigacoes } from '../../lib/batalha/municaoDaFicha'
import type { Token } from '../../types/map'
import { limiteDeArmas } from '../../lib/batalha/leituraDaFicha'
import { inventoryCharacters, stableSlotOrder, type ItemTexts, rememberItemTexts } from '../inventario'
import { OWN_TOKEN_CSS } from '../PlayerView'
import { isEditableTarget } from '../../lib/keymap'
import { selectedTokenColor } from '../../lib/tokenColor'
import { whereAmI } from '../whereAmI'
import { acaoDeFerrolho } from '../../lib/ferrolho'

type EntradaDeUsarFichasEInventario = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'state' | 'setFocus' | 'personagensDoJogador' | 'focus'>

/** Cena sem trem: nada a ouvir. */
const SEM_TREM = () => () => {}

/**
 * Os hooks do `Session` das fichas e do inventário, na mesma ordem de antes.
 */
export function usarFichasEInventario(ctx: EntradaDeUsarFichasEInventario) {
  const { state, setFocus, personagensDoJogador, focus } = ctx
  const ownTokens = state.ownTokens ?? NO_TOKENS
  // CHAT: a foto de quem falou, só das fichas que esta tela já tem — a dele e a dos colegas que ele vê agora
  // (`party[].tokenIds`, o host só manda as do recorte). Nada de imagem na mensagem.
  const selfName = state.selfName
  const party = state.party
  const tokensOnScreen = state.map?.tokens
  const chatFaces = useMemo(() => {
    const speakers = [...(selfName === undefined ? [] : [{ name: selfName, tokenIds: ownTokens }]), ...(party ?? []).map((member) => ({ name: member.name, tokenIds: member.tokenIds ?? [] }))]
    return chatFacesByName(speakers, tokensOnScreen ?? [])
  }, [selfName, ownTokens, party, tokensOnScreen])
  // ENCONTRO MARCADO: a marca "esperando". Mesma referência estável dos tokens: sem ninguém esperando, nada a redesenhar.
  const waitingTokens = state.waitingTokens ?? NO_TOKENS
  const map = state.map
  // TERRENO ALTO (`lib/terrenoAlto.ts`): de cima, o piso de baixo numa segunda tela por trás, borrada pela
  // altura e na mesma câmera (`espelhoDaCamera`); a visão de cima abre a névoa onde a de baixo alcança.
  const espelhoDaCamera = useMemo(criarEspelhoDaCamera, [])
  const vistaDeBaixo = state.alto?.abaixo
  const visaoNaTela = useMemo(
    () => (vistaDeBaixo === undefined || state.vision === undefined ? state.vision : [...state.vision, ...vistaDeBaixo.vision]),
    [state.vision, vistaDeBaixo],
  )
  // O que ela já olhou do piso de baixo: aparece lembrado na tela dele, e abre a névoa na dela.
  const lembrancaNoFio = vistaDeBaixo?.explored
  const exploradoDeBaixo = useMemo(() => (lembrancaNoFio === undefined ? undefined : (decodeExploration(lembrancaNoFio) ?? undefined)), [lembrancaNoFio])
  const filtroDaAltura = vistaDeBaixo === undefined ? null : filtroDaVistaDeBaixo(vistaDeBaixo.altura)
  const fichasDeCima = state.alto?.acima ?? SEM_FICHAS_DE_CIMA

  // ATALHO NA MESMA CENA: o mapa não mudou, então a câmera não reenquadra
  // sozinha. Cada chegada assim centra a ficha que atravessou (não a primeira
  // dele: com duas fichas, o host diz qual foi), pelo mesmo caminho do
  // "Minha ficha" (o pulso mostra onde ela foi parar) — mas com a ficha direto
  // do outro lado (`snap`): o deslize da ficha numa cena só a levaria pela
  // tela, atravessando as paredes. Um objeto novo por chegada: a ficha andando
  // depois não move a câmera.
  // No mesmo render do snapshot da chegada (padrão "estado derivado"), e não num
  // efeito depois dele: o snapshot já começa o deslize na PlayerView, e entre
  // os dois desenhos cabia um quadro da ficha andando em linha reta pela parede.
  const arrivalFocus = state.arrivalFocus
  const [focusedArrival, setFocusedArrival] = useState(arrivalFocus)
  if (focusedArrival !== arrivalFocus) {
    setFocusedArrival(arrivalFocus)
    const arrivedTokenId = arrivalFocus?.tokenId ?? null
    if (arrivedTokenId !== null) setFocus((current) => ({ tokenId: arrivedTokenId, seq: current.seq + 1, animate: false, snap: true }))
  }

  const characters = useMemo((): PlayerCharacter[] => {
    if (!map) return []
    const byId = new Map(map.tokens.map((t) => [t.id, t]))
    return ownTokens.flatMap((id): PlayerCharacter[] => {
      const token = byId.get(id)
      if (!token) return []
      // AJUDANTE CONTRATADO: o host só manda `contrato` na ficha emprestada a este jogador.
      const contrato = readContract(token.contrato)
      if (contrato !== undefined) return [{ id, name: token.name, contrato }]
      // NPC EMPRESTADO: o host só manda `emprestada` no NPC dado a este jogador sem acordo.
      return [token.emprestada === true ? { id, name: token.name, emprestada: true } : { id, name: token.name }]
    })
  }, [map, ownTokens])
  // ESCONDER-SE: o personagem próprio do painel (o primeiro sem acordo de
  // ajudante) chega marcado quando o mestre deixou ele se esconder.
  const mineId = characters.find((c) => !('contrato' in c))?.id
  const ownHidden = mineId !== undefined && map?.tokens.find((t) => t.id === mineId)?.secret === true
  const partyTokens = state.partyTokens ?? NO_TOKENS
  // ITEM PEGÁVEL: "Comigo" é a mochila das fichas dele; "Dar a…" oferece só
  // fichas de COLEGAS encostadas numa delas — NPC do mestre o host recusaria.
  // MOEDAS E TROCA: a bolsa do painel é a da ficha dele que mais tem — o host
  // não junta bolsas de fichas diferentes num pagamento só. Cada colega leva a
  // bolsa que o paga de verdade: a da ficha dele ENCOSTADA no colega.
  // ITEM QUE ILUMINA: o "Acender" do "Comigo" sabe a ficha de cada vaga que
  // ilumina — só as da ficha DELE; a emprestada (ajudante, NPC) o host recusa.
  const backpack = useMemo(() => {
    if (!map) return { items: [], colleagues: [], moedas: 0, acendiveis: new Map<string, string>() }
    const own = map.tokens.filter((t) => ownTokens.includes(t.id))
    const colleagues = giveTargets(map, ownTokens, partyTokens).map((colleague) => ({
      ...colleague,
      moedas: purseToward(own, map.tokens.find((t) => t.id === colleague.tokenId), map.grid),
    }))
    const acendiveis = new Map<string, string>()
    for (const token of own) {
      if (token.contrato !== undefined || token.emprestada === true) continue
      for (const item of carriedItemsOf(token)) if (item.luz !== undefined) acendiveis.set(item.id, token.id)
    }
    return {
      items: own.flatMap(carriedItemsOf),
      colleagues,
      moedas: own.reduce((maior, t) => Math.max(maior, moedasDe(t)), 0),
      acendiveis,
    }
  }, [map, ownTokens, partyTokens])

  // INVENTÁRIO NA FICHA DE PERSONAGEM: a mochila do token ligado ao personagem,
  // como o recorte já a trouxe (só a do dono atravessa, `tokenForPlayer`), e os
  // colegas encostados NESSE token — o host confere o "Dar a…" por ele.
  // Token noutra cena (o recorte só traz a desta): sem inventário na ficha.
  const ligacoesDaFicha = state.personagens?.tokens
  const inventarioDoPersonagem = (personagemId: string): InventarioDoJogador | undefined => {
    // O boneco DESTE recorte: a ficha com dois bonecos (um noutro andar) mostrava a mochila de nenhum.
    const ligado = ligacoesDaFicha?.find((token) => token.personagemId === personagemId && map?.tokens.some((candidato) => candidato.id === token.tokenId) === true)
    const token = ligado === undefined ? undefined : map?.tokens.find((candidato) => candidato.id === ligado.tokenId)
    if (token === undefined || !map) return undefined
    return { itens: carriedItemsOf(token), colegas: giveTargets(map, [token.id], partyTokens), tokenId: token.id }
  }
  // MUNIÇÃO NA BATALHA: a ficha chega sem a mochila (`paraOFio`); a mira conta a bala da mochila do boneco, a do inventário.
  const mapTokens = map?.tokens
  const meusNaBatalha = useMemo(() => fichasComAMochilaDasLigacoes(state.personagens?.personagens, ligacoesDaFicha, mapTokens), [state.personagens?.personagens, ligacoesDaFicha, mapTokens])
  const aliadosNaBatalha = useMemo(() => fichasComAMochilaDasLigacoes(state.aliados, ligacoesDaFicha, mapTokens), [state.aliados, ligacoesDaFicha, mapTokens])

  // MOEDAS E TROCA: a contraproposta sai da ficha da OFERTA — o host não junta
  // mochilas nem bolsas de fichas diferentes, então o formulário só oferece dela.
  const trocaTokenId = state.troca?.tokenId
  const tradeStock = useMemo(() => {
    const ficha = !map || trocaTokenId === undefined ? undefined : ownTradeToken(map.tokens, ownTokens, trocaTokenId)
    return ficha === undefined ? { items: [], moedas: 0 } : { items: carriedItemsOf(ficha), moedas: moedasDe(ficha) }
  }, [map, ownTokens, trocaTokenId])

  // INVENTÁRIO ESTILO RE: as fichas DELE no mapa da tela, lidas do recorte que
  // já chegou (nada novo atravessa para o jogador por causa desta tela).
  // A grade não embaralha: o host acrescenta no fim e põe a bolsa na frente só
  // quando há saldo, então a tela lembra a ordem que já mostrou (por ficha,
  // nesta sessão) e só acrescenta no fim o que é novo. Um ref, e não estado:
  // gravar a ordem não deve pedir outra renderização.
  const slotOrder = useRef(new Map<string, readonly string[]>())
  // E5a: o "Armas por batalha" de cada ficha dele, lido do personagem ligado (o limite do Equipar na tela).
  const inventoryList = useMemo(() => {
    const limiteDe = (token: Token): number | null => {
      const personagemId = ligacoesDaFicha?.find((ligacao) => ligacao.tokenId === token.id)?.personagemId
      const personagem = personagemId === undefined || personagemId === null ? undefined : personagensDoJogador?.find((p) => p.id === personagemId)
      return personagem === undefined ? null : limiteDeArmas(personagem)
    }
    // ITEM QUE ILUMINA (bug de 04/12/2026): a mesa aceita o "Acender" das fichas que ela manda em `personagens.tokens`
    // (`fichasDoPersonagem`), também a peça do acervo ligada ao Jogador que o recorte marca `emprestada`.
    const fichasDele = new Set(ligacoesDaFicha?.map((ligacao) => ligacao.tokenId))
    return (map ? inventoryCharacters(map, ownTokens, partyTokens, OWN_TOKEN_CSS, limiteDe) : []).map((character) => ({
      ...character,
      slots: stableSlotOrder(slotOrder.current.get(character.tokenId), character.slots),
      acende: character.editable || fichasDele.has(character.tokenId),
    }))
  }, [map, ownTokens, partyTokens, ligacoesDaFicha, personagensDoJogador])
  // FECHADURAS: a ficha de personagem de uma ficha dele no mapa (o atributo que ajuda e a peça do Mecanismo).
  const fichaDoToken = useCallback(
    (tokenId: string) => {
      const personagemId = ligacoesDaFicha?.find((ligacao) => ligacao.tokenId === tokenId)?.personagemId
      return personagemId === undefined || personagemId === null ? null : (personagensDoJogador?.find((p) => p.id === personagemId) ?? null)
    },
    [ligacoesDaFicha, personagensDoJogador],
  )
  useEffect(() => {
    for (const character of inventoryList) slotOrder.current.set(character.tokenId, character.slots.map((slot) => slot.key))
  }, [inventoryList])
  const canOpenInventory = inventoryList.length > 0
  const [inventory, setInventory] = useState<{ instant: boolean } | null>(null)
  // O texto do mestre no visor do item. O recorte só traz a descrição do pino
  // enquanto ele está no chão (e só de perto, se o mestre a guardou para perto);
  // o "Pegar" tira o pino e a mochila chega só com { id, nome }. Então o cliente
  // guarda o que o jogador já leu, pelo id do pino, que é o id do item na mochila.
  const [itemTexts, setItemTexts] = useState<ItemTexts>(() => new Map())
  const pins = map?.pins
  useEffect(() => {
    if (pins !== undefined) setItemTexts((memory) => rememberItemTexts(memory, pins))
  }, [pins])
  const closeInventory = useCallback(() => setInventory(null), [])
  // FICHA DE PERSONAGEM (botão "Ficha" da barra): só existe onde o host serve ficha — numa aventura.
  const [ficha, setFicha] = useState<{ instant: boolean } | null>(null)
  const closeFicha = useCallback(() => setFicha(null), [])
  const servePersonagens = state.personagens !== undefined
  // Sem ficha dele no mapa (viajou, o mestre tirou), o inventário fecha — e não reabre sozinho depois.
  useEffect(() => {
    if (!canOpenInventory) setInventory(null)
  }, [canOpenInventory])
  // A tecla I abre e fecha, como o expandir do "Inventário" do painel. Nunca dentro de campo
  // de texto, com Ctrl/Alt/Cmd (atalho do navegador) nem por cima de outro cartão modal.
  useEffect(() => {
    if (!canOpenInventory) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'i' && event.key !== 'I') return
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const alvo = event.target
      if (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      const outroCartao = document.querySelector('[aria-modal="true"]:not(.pp-inv__quadro)') !== null
      setInventory((aberto) => (aberto !== null ? null : outroCartao ? null : { instant: true }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canOpenInventory])

  // A cor do próprio laser: a da ficha (a mesma que os outros veem, escolhida
  // pelo host); ficha sem cor, o azul "este é o seu" da tela do jogador.
  const ownLaserColor = useMemo(() => {
    const owned = new Set(ownTokens)
    const token = map?.tokens.find((t) => owned.has(t.id) && selectedTokenColor(t) !== null)
    return (token === undefined ? null : selectedTokenColor(token)) ?? OWN_TOKEN_CSS
  }, [map, ownTokens])

  // FAIXA "ONDE ESTOU": o caminho da Sala da ficha em foco, lido do mapa que
  // já chegou (o recorte decide o que ela pode dizer). Recalcula a cada
  // snapshot, não a cada quadro do arrasto: o arrasto é local ao `PlayerView`.
  // Os quadros do trem moram fora do estado da página: ela só se refaz quando a ficha entra no túnel ou sai dele.
  const trens = state.trens
  const noTunel = useSyncExternalStore(trens === undefined ? SEM_TREM : trens.ouvir, () => trens?.quadros().at(-1)?.tunel === true)
  const where = useMemo(() => (map ? whereAmI(map, ownTokens, focus.tokenId, noTunel) : null), [map, ownTokens, focus.tokenId, noTunel])
  // "Minha ficha", "Centralizar" e "Onde estou": `animate` diz que o pedido veio do dedo ou do mouse (desliza); sem ele, do teclado (salta).
  const focusToken = useCallback((tokenId: string, animate = false) => setFocus((current) => ({ tokenId, seq: current.seq + 1, animate, snap: false })), [])
  // JOGADOR TRANCA A PORTA: a porta que a ficha dele alcança agora, lida do
  // recorte (a marca "do meu lado" só chega a quem está do lado do ferrolho).
  const acaoFerrolho = useMemo(() => (map ? acaoDeFerrolho(map, ownTokens) : null), [map, ownTokens])
  return {
    map, ownTokens, servePersonagens, vistaDeBaixo, exploradoDeBaixo, filtroDaAltura, espelhoDaCamera, visaoNaTela, waitingTokens, ownLaserColor, fichasDeCima,
    meusNaBatalha, aliadosNaBatalha, characters, focusToken, ownHidden, backpack, inventoryList, canOpenInventory, setInventory, chatFaces, setFicha,
    where, fichaDoToken, acaoFerrolho, inventory, closeInventory, itemTexts, ficha, closeFicha, inventarioDoPersonagem, tradeStock,
  }
}
