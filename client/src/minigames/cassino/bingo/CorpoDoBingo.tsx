import type { JSX, ReactNode } from 'react'
import { APELIDOS, LETRAS, letraDo, NUMEROS } from '../../../regras/cassino/bingo/cartela'
import { FrenteDaGaiola, FundoDaGaiola } from '../globo/gaiola'
import { PlacarDeBolas } from '../globo/PlacarDeBolas'
import { ALTURA, Degrades, LARGURA, Lampadas, naReta, type LugarDaFesta } from '../tela/corpos'
import { CALHA, GLOBO } from './encenacao'

/**
 * O CORPO DO BINGO: a gaiola de manivela na mesa de madeira, a calha por onde a bola rola, a bola da vez em ponto grande e o
 * painel de números, com as cores do globo e do painel que ficam no mapa. A bola da vez e o painel são texto de verdade.
 */

export const MEDIDAS_DO_BINGO: LugarDaFesta = {
  vidro: { x: GLOBO.x - GLOBO.r, y: GLOBO.y - GLOBO.r, w: 2 * GLOBO.r, h: 2 * GLOBO.r },
  // A placa do prêmio menor fica debaixo do globo: a bola da vez e os números continuam à vista.
  bandeja: { x: GLOBO.x, y: CALHA.y, w: 300 },
}

const TRACO = '#3f474b'
const REBITES = [...naReta(25, 26, 25, 694, 8), ...naReta(735, 26, 735, 694, 8)]
const LUZES = naReta(76, 34, 684, 34, 17)
/** Quantas das que acabaram de passar ficam na calha, para quem se atrasou marcando. */
const NA_CALHA = 4

function Fundo(): JSX.Element {
  return (
    <svg className="cas-corpo" viewBox={`0 0 ${LARGURA} ${ALTURA}`} aria-hidden="true">
      <Degrades />
      <rect x="8" y="6" width="744" height="708" rx="16" fill="url(#cas-metal)" stroke={TRACO} strokeWidth="4" />
      <rect x="40" y="18" width="680" height="684" rx="6" fill="#241a1c" stroke={TRACO} strokeWidth="4" />
      {REBITES.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="5" fill="#8c9599" stroke={TRACO} strokeWidth="2" />)}
      <Lampadas cor="ouro" r={6} pontos={LUZES} />
      {/* A mesa de madeira, e a calha que leva a bola do funil até a frente. */}
      <path d="M42 352h676v78H42Z" fill="url(#cas-madeira)" />
      <path d="M42 352h676" stroke="#3a1d12" strokeWidth="4" />
      <FundoDaGaiola lugar={GLOBO} pe={168} />
      <rect x={GLOBO.x - 34} y={CALHA.y - 27} width="506" height="54" rx="27" fill="#2a1710" stroke="url(#cas-ouro)" strokeWidth="5" />
      <path d={`M${GLOBO.x - 8} ${CALHA.y + 15}h454`} stroke="#6b4a10" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
    </svg>
  )
}

const Frente = (): JSX.Element => (
  <svg className="cas-corpo bg-frente" viewBox={`0 0 ${LARGURA} ${ALTURA}`} aria-hidden="true">
    <FrenteDaGaiola lugar={GLOBO} />
  </svg>
)

const Bola = ({ numero, classe }: { numero: number; classe: string }): JSX.Element => (
  <div className={classe} data-letra={letraDo(numero)}>
    <span><b>{letraDo(numero)}</b>{numero}</span>
  </div>
)

interface CorpoDoBingoProps {
  /** As que já chegaram à frente, na ordem. */
  sairam?: readonly number[]
  /** Outra bola está a caminho: a da vez sai do lugar dela. */
  vemOutra?: boolean
  /** O globo com as bolas, entre o fundo e a frente. */
  children?: ReactNode
}

export function CorpoDoBingo({ sairam = [], vemOutra = false, children }: CorpoDoBingoProps): JSX.Element {
  const daVez = sairam.at(-1)
  return (
    <>
      <Fundo />
      {children}
      <Frente />
      {daVez === undefined ? (
        <p className="bg-espera" aria-hidden="true">{LETRAS.map((letra) => <b key={letra} data-letra={letra}>{letra}</b>)}</p>
      ) : (
        <>
          <Bola key={daVez} classe={`bg-bola${vemOutra ? ' sai' : ''}`} numero={daVez} />
          <p className="bg-apelido" data-some={vemOutra || undefined}>{APELIDOS[daVez] ?? ''}</p>
        </>
      )}
      <div className="bg-antes" aria-hidden="true">
        {sairam.slice(-NA_CALHA - 1, -1).reverse().map((numero) => <Bola key={numero} classe="bg-bolinha" numero={numero} />)}
      </div>
      <PlacarDeBolas classe="bg-quadro" quantas={NUMEROS} letras={LETRAS} sairam={sairam} />
    </>
  )
}
