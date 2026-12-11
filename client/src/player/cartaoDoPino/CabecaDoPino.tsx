import { PIN_GLYPH, PIN_ICON_LABELS, isPinIcon } from '../../lib/pins'
import { PinControleArt, PinLeverArt, PinSymbolArt, PinTravelArt } from '../../components/PinSymbolArt'
import { textosDoJogoDoSelo } from '../../minigames/textosDoCartao'
import type { PinDoCartao } from './props'

/** Nome da cabeça do pino para quem não vê o desenho: o que ela mostra no mapa. */
function nomeDaCabeca(pin: PinDoCartao): string {
  if (pin.kind === 'viagem') return 'passagem'
  if (pin.kind === 'alavanca') return 'alavanca'
  if (pin.kind === 'minigame') return `selo de ${textosDoJogoDoSelo(pin.minigameVisivel).titulo}`
  if (isPinIcon(pin.icon)) return PIN_ICON_LABELS[pin.icon].toLocaleLowerCase('pt-BR')
  return pin.kind === 'interrogacao' ? 'interrogação' : 'exclamação'
}

/**
 * A CABEÇA DO PINO, igual à do mapa (`pixi/drawPins.ts`): a passagem no pino de
 * viagem (nunca o símbolo escolhido), o símbolo que o mestre escolheu, ou o
 * "!"/"?" de sempre. Liga o que se lê ao que acabou de ser tocado — e, no
 * cartão sem foto, é ela a imagem do cartão. Tem nome para o leitor de tela:
 * o símbolo diz algo ("baú", "armadilha") que o rótulo do cartão não diz.
 */
export function CabecaDoPino({ pin }: { pin: PinDoCartao }) {
  const viagem = pin.kind === 'viagem'
  // A alavanca, como a passagem, desenha o próprio símbolo, nunca o escolhido.
  const alavanca = pin.kind === 'alavanca'
  const minigame = pin.kind === 'minigame'
  const simbolo = !viagem && !alavanca && !minigame && isPinIcon(pin.icon) ? pin.icon : null
  return (
    <span
      className={viagem ? 'pp-pincard__glyph pp-pincard__glyph--viagem' : 'pp-pincard__glyph'}
      role="img"
      aria-label={`Símbolo do pino: ${nomeDaCabeca(pin)}`}
    >
      {viagem ? <PinTravelArt size={16} /> : alavanca ? <PinLeverArt size={16} /> : minigame ? <PinControleArt size={16} /> : simbolo !== null ? <PinSymbolArt icon={simbolo} size={16} /> : PIN_GLYPH[pin.kind]}
    </span>
  )
}
