/**
 * AS TECLAS DOS PINOS, só com a ferramenta Pino na mão ou com um pino novo aberto: 1 a 9, 0 e - pegam o pino, Shift e o número pega um dos "Meus
 * pinos", R repete, C e V copiam e colam o estilo, L e / abrem a lista, Esc larga. Em captura, para o número não tocar também o som da barra.
 */
import { useEffect } from 'react'
import { isEditableTarget } from '../../lib/keymap'
import { intencaoDaTecla } from '../../regras/pinos/intencoes'
import { moldeDaIntencao, type MoldeDoPino } from '../../regras/pinos/molde'
import { colarEstiloNosPinos, copiarEstiloDoPino, duplicarPino, pinosEscolhidos, terminarPino } from '../../stores/gestosDosPinos'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMaoDosPinos } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import { useMeusPinos } from '../../stores/meusPinosStore'

const FICHA_DOS_PINOS = 'pins'
const digitando = (alvo: EventTarget | null): boolean => alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)
const noCartao = (alvo: EventTarget | null): boolean => alvo instanceof Element && alvo.closest('.pn-cartao') !== null

/** Pega o pino; de fora da ferramenta, entra nela. */
function pegar(qual: string, molde: MoldeDoPino): void {
  const mao = useMaoDosPinos.getState()
  if (mao.mao?.qual === qual) {
    mao.largar()
    return
  }
  mao.pegar(qual, molde)
  const { activeTool, setActiveTool, setSelectedPin } = useMapStore.getState()
  setSelectedPin(null)
  if (activeTool !== 'pin') setActiveTool('pin')
}

/** `true` = a tecla era daqui. */
function atender(event: KeyboardEvent): boolean {
  const { activeTool, map, selectedPinId, selection } = useMapStore.getState()
  const aberto = map.pins.find(({ id, estilo }) => id === selectedPinId && estilo !== undefined) ?? null
  const mao = useMaoDosPinos.getState()
  if (activeTool !== 'pin' && aberto === null && mao.ligando === null) return false
  if (event.key === 'Escape') {
    if (digitando(event.target) && !noCartao(event.target)) return false
    if (mao.mao !== null) mao.largar()
    else if (mao.ligando !== null) mao.ligar(null)
    else if (aberto !== null) terminarPino(false)
    else return false
    return true
  }
  if (digitando(event.target) || event.altKey) return false
  const tecla = event.key.toLowerCase()
  if (event.ctrlKey || event.metaKey) {
    if (tecla !== 'd' || aberto === null) return false
    duplicarPino(aberto)
    return true
  }
  const numero = event.shiftKey ? /^Digit([1-9])$/.exec(event.code) : null
  if (numero !== null) {
    const meu = useMeusPinos.getState().meus[Number(numero[1]) - 1]
    if (meu === undefined) return false
    pegar(`meu:${meu.id}`, meu.molde)
    return true
  }
  const intencao = event.shiftKey ? null : intencaoDaTecla(event.key)
  if (intencao !== null) {
    pegar(intencao, moldeDaIntencao(intencao))
    return true
  }
  switch (tecla) {
    case 'r':
      if (mao.ultimo === null) return false
      pegar(mao.ultimo.qual, mao.ultimo.molde)
      return true
    case 'c':
      if (aberto === null) return false
      copiarEstiloDoPino(aberto)
      return true
    case 'v':
      return colarEstiloNosPinos(aberto !== null ? [aberto.id] : pinosEscolhidos(mao.escolhidos, selection))
    case 'l':
    case '/':
      useLivroDoMestreStore.getState().abrirNaPagina('cena', FICHA_DOS_PINOS)
      return true
    default:
      return false
  }
}

export function useTeclasDosPinos(): void {
  useEffect(() => {
    const apertou = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || document.querySelector('dialog[open], [aria-modal="true"]') !== null || !atender(event)) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', apertou, true)
    return () => window.removeEventListener('keydown', apertou, true)
  }, [])
}
