import { linhaParaDesfazer } from '../components/dbt/batalha/dadosDaBatalhaDBT'
import type { LinhaDBT } from '../lib/dbt/batalha/tipos'
import { ehGestoDoMestre, fraseDoCtrlZ, quandoDosPassos, ultimaLinhaQueSeDesfaz, vezJaJogada, type ProximoCtrlZ } from '../regras/batalha/desfazerAUltima'
import { useAdventureStore } from '../stores/adventureStore'
import { useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { useBatalhaStore } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Token } from '../types/map'

/**
 * O CTRL+Z DO MAPA COM A BATALHA LIGADA (pedido do dono de 02/11/2026). O mapa e a batalha têm cada um a sua pilha, e o
 * mestre não pensa em pilhas: ele quer voltar a última coisa que ELE fez. Aqui as duas viram uma só, pela hora: volta a
 * mais nova, esteja o foco onde estiver. A jogada de um jogador nunca sai pelo Ctrl+Z; para ela há o Desfazer da linha.
 *
 * A tela diz antes o que vai voltar (o pé da mesa encostada e o registro fixo) e um aviso confirma depois. Sem batalha na
 * cena, nada muda: o Ctrl+Z é do mapa. A janela à parte não tem mapa, e nela a tecla segue sendo só da batalha.
 */

const MESTRE = { tipo: 'mestre' } as const

/** Um aviso só para o Desfazer: o seguinte troca o texto no lugar, em vez de empilhar. */
const AVISO_DO_DESFAZER = 'batalha-desfazer'

/** No Dragon Ball, arrastar a ficha é um passo do mapa e a linha "andou", no mesmo soltar do mouse: até esta folga, um gesto só. */
const MESMO_GESTO_MS = 1_000

/** A hora de cada passo de `past`, na mesma ordem. O mapa não guarda hora: ela é anotada quando o passo entra na pilha. */
let quando: readonly number[] = quandoDosPassos([], [], useMapStore.getState().past, 0)

useMapStore.subscribe(
  (state) => state.past,
  (depois, antes) => {
    quando = quandoDosPassos(quando, antes, depois, Date.now())
  },
)

// Trocar de cena traz a pilha que ela tinha, e as horas dela se perderam: os passos valem como mais velhos que a batalha.
// A cena acende antes de o mapa dela entrar no editor, na mesma volta: por isso a conta é refeita logo depois.
useAdventureStore.subscribe((estado, antes) => {
  if (estado.activeSceneId === antes.activeSceneId) return
  queueMicrotask(() => {
    quando = useMapStore.getState().past.map(() => 0)
  })
})

const mesmosCampos = (a: Token, b: Token): boolean => {
  const { x: _ax, y: _ay, ...deA } = a
  const { x: _bx, y: _by, ...deB } = b
  return JSON.stringify(deA) === JSON.stringify(deB)
}

/** As fichas que andaram entre os dois mapas, quando foi SÓ isso que mudou; `null` = mudou mais alguma coisa. */
function soAndaram(antes: MapData, agora: MapData): Token[] | null {
  const campos = new Set([...Object.keys(antes), ...Object.keys(agora)])
  campos.delete('tokens')
  for (const campo of campos) if (Reflect.get(antes, campo) !== Reflect.get(agora, campo)) return null
  if (antes.tokens.length !== agora.tokens.length) return null
  const mudaram = agora.tokens.filter((token, indice) => token !== antes.tokens[indice])
  return mudaram.every((token) => {
    const deAntes = antes.tokens.find((candidato) => candidato.id === token.id)
    return deAntes !== undefined && mesmosCampos(deAntes, token)
  })
    ? mudaram.filter((token) => antes.tokens.some((deAntes) => deAntes.id === token.id && (deAntes.x !== token.x || deAntes.y !== token.y)))
    : null
}

function textoDoPasso(andaram: readonly Token[] | null): string {
  if (andaram === null || andaram.length === 0) return 'a última mudança no mapa'
  return andaram.length === 1 ? `${andaram[0].name.trim() || 'a ficha'} andou` : `${andaram.length} fichas andaram`
}

type LinhaDoMestre = Pick<LinhaDBT, 'id' | 'quando' | 'texto'> & { andou: readonly string[]; presa: boolean }

/** A última linha da batalha da cena que é gesto do mestre e ainda se desfaz; `undefined` = a cena não tem batalha. */
function linhaDoMestre(sceneKey: string): LinhaDoMestre | null | undefined {
  const { cenas } = useBatalhaStore.getState()
  if (Object.hasOwn(cenas, sceneKey)) {
    const { registro } = cenas[sceneKey]
    const linha = ultimaLinhaQueSeDesfaz(registro, { soDoMestre: true })
    return linha === null ? null : { id: linha.id, quando: linha.quando, texto: linha.texto, andou: [], presa: vezJaJogada(registro, linha) }
  }
  const cenasDBT = useBatalhaDBTStore.getState().cenas
  if (!Object.hasOwn(cenasDBT, sceneKey)) return undefined
  // No Dragon Ball só a última linha de pé se desfaz: se ela é de um jogador, o Ctrl+Z não mexe na batalha.
  const linha = linhaParaDesfazer(cenasDBT[sceneKey].registro)
  if (linha === null || !ehGestoDoMestre(linha)) return null
  return { id: linha.id, quando: linha.quando, texto: linha.texto, andou: linha.tipo === 'movimento' ? linha.envolve.tokenIds : [], presa: false }
}

type Volta = ProximoCtrlZ & { linhaId: string | null }

/** O que o próximo Ctrl+Z volta na cena, ou `null` (nada do mestre para voltar, ou cena sem batalha). */
export function proximoCtrlZ(sceneKey: string): Volta | null {
  const linha = linhaDoMestre(sceneKey)
  if (linha === undefined) return null
  const { map, past } = useMapStore.getState()
  // A vez presa para a tecla ali: pular para um passo do mapa de antes dela voltaria as coisas fora da ordem.
  const naBatalha: Volta | null = linha === null ? null : linha.presa ? { onde: 'parado', texto: linha.texto, linhaId: null } : { onde: 'batalha', texto: linha.texto, linhaId: linha.id }
  if (past.length === 0) return naBatalha
  const passo = quando[past.length - 1] ?? 0
  const andaram = soAndaram(past[past.length - 1], map)
  const doMapa: Volta = { onde: 'mapa', texto: textoDoPasso(andaram), linhaId: null }
  if (linha === null || passo > linha.quando) return doMapa
  // A linha "andou" e o passo do mapa são o mesmo arrasto: um Ctrl+Z só volta a ficha e o deslocamento gasto.
  const mesmoGesto = linha.quando - passo <= MESMO_GESTO_MS && andaram !== null && andaram.some((token) => linha.andou.includes(token.id))
  return mesmoGesto ? { ...doMapa, linhaId: linha.id } : naBatalha
}

function desfazerALinha(sceneKey: string, linhaId: string): boolean {
  if (Object.hasOwn(useBatalhaStore.getState().cenas, sceneKey)) return useBatalhaStore.getState().desfazer(sceneKey, linhaId, MESTRE)
  return useBatalhaDBTStore.getState().desfazer(sceneKey, linhaId, MESTRE)
}

/**
 * O Ctrl+Z do editor. `false` = a cena não tem batalha, e quem chamou desfaz o mapa como sempre. Com batalha, volta a
 * última coisa do mestre e diz o que foi; sem nada dele para voltar, diz isso, para a tecla não parecer quebrada.
 */
export function desfazerComABatalha(sceneKey: string): boolean {
  if (linhaDoMestre(sceneKey) === undefined) return false
  const avisar = (texto: string) => useToastStore.getState().push('info', texto, undefined, { chave: AVISO_DO_DESFAZER, lugar: 'registro' })
  const proximo = proximoCtrlZ(sceneKey)
  if (proximo === null) {
    avisar('Nada seu para desfazer agora. A jogada de um jogador volta pelo Desfazer da linha dela, no registro.')
    return true
  }
  if (proximo.onde === 'parado') {
    avisar('Um jogador já jogou depois que você passou a vez. Para voltar, use o Desfazer da mesa: primeiro a jogada dele, depois a vez.')
    return true
  }
  if (proximo.linhaId !== null && !desfazerALinha(sceneKey, proximo.linhaId)) return true
  if (proximo.onde === 'batalha') {
    avisar(`Desfeito na batalha: ${proximo.texto}`)
    return true
  }
  const { past } = useMapStore.getState()
  useMapStore.getState().undo()
  // No meio de um arrasto o mapa segura o desfazer: nada voltou, e o aviso não pode dizer que voltou.
  if (useMapStore.getState().past !== past) avisar(`Desfeito no mapa: ${proximo.texto}. Ctrl+Y refaz.`)
  return true
}

/** A frase do que o Ctrl+Z volta agora, para o registro fixo da faixa do mestre. A faixa já redesenha com a batalha. */
export function useFraseDoCtrlZ(sceneKey: string): string | null {
  return useMapStore(() => fraseDoCtrlZ(proximoCtrlZ(sceneKey)))
}
