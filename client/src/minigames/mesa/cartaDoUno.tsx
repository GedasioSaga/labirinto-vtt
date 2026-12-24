import { lerCartaDoUno, type CorDoUno, type FaceDoUno } from '../../lib/jogosDeMesa/uno'

/**
 * A arte do baralho, toda própria: carta de pergaminho com fio de latão, campo
 * de esmalte na cor e um medalhão redondo no meio. Cada cor tem também um
 * símbolo (chama, gota, folha, sol), que vai junto do número no canto: quem não
 * distingue as cores joga igual, e é essa faixa que sobra com a mão cheia.
 * Nada da arte da marca: nem logotipo, nem a elipse inclinada.
 */

interface CorNaTela {
  nome: string
  simbolo: string
  campo: string
  /** Tom escuro da própria cor: contorno e a tinta do medalhão. */
  fundo: string
  /** Tinta do canto, sobre o campo. */
  tinta: string
}

export const COR_NA_TELA: Readonly<Record<CorDoUno, CorNaTela>> = {
  vermelho: { nome: 'vermelho', simbolo: 'chama', campo: '#b23a2e', fundo: '#7c211a', tinta: '#fff3dc' },
  azul: { nome: 'azul', simbolo: 'gota', campo: '#2f629d', fundo: '#1c4270', tinta: '#fff3dc' },
  verde: { nome: 'verde', simbolo: 'folha', campo: '#3b7442', fundo: '#24502b', tinta: '#fff3dc' },
  amarelo: { nome: 'amarelo', simbolo: 'sol', campo: '#dba331', fundo: '#7a5208', tinta: '#3a2503' },
}

const PERGAMINHO = '#f1e6cb'
const LATAO = '#b98a3c'
const NOITE = '#2c2430'
const COURO = '#3b2417'

const NOME_DA_FACE: Partial<Record<FaceDoUno, string>> = { pular: 'Pula a vez', inverter: 'Inverte', mais2: '+2' }

/** "5 vermelho", "Inverte azul", "Coringa +4". */
export function nomeDaCarta(carta: string): string {
  const { cor, face } = lerCartaDoUno(carta)
  if (cor === null) return face === 'mais4' ? 'Coringa +4' : 'Coringa'
  return `${NOME_DA_FACE[face] ?? face} ${COR_NA_TELA[cor].nome}`
}

const RAIOS_DO_SOL = 'M12 1.6v3.6M12 18.8v3.6M1.6 12h3.6M18.8 12h3.6M4.7 4.7l2.5 2.5M16.8 16.8l2.5 2.5M4.7 19.3l2.5-2.5M16.8 7.2l2.5-2.5'

/** O símbolo da cor, num quadro de 24. */
function TracoDoSimbolo({ cor, tinta }: { cor: CorDoUno; tinta: string }) {
  if (cor === 'vermelho') return <path fill={tinta} d="M12.6 1.5c.6 4.3 6.2 6.6 6.2 12.7a6.8 6.8 0 0 1-13.6 0c0-2.8 1.3-4.5 2.6-5.9.2 1.7.9 2.7 2 3.2-.6-3.7.4-7.3 2.8-10z" />
  if (cor === 'azul') return <path fill={tinta} d="M12 1.8c4 5.2 6.9 8.6 6.9 12.7a6.9 6.9 0 0 1-13.8 0c0-4.1 2.9-7.5 6.9-12.7z" />
  if (cor === 'verde') {
    return (
      <>
        <path fill={tinta} d="M20.5 2.8C10.8 2.6 4.6 6.9 4.6 13.6c0 4 2.7 6.7 6.6 6.7 7 0 9.9-7.6 9.3-17.5z" />
        <path fill="none" stroke={tinta} strokeWidth="1.9" strokeLinecap="round" d="M3.2 21.8 7.4 17" />
      </>
    )
  }
  return (
    <>
      <circle cx="12" cy="12" r="5" fill={tinta} />
      <path stroke={tinta} strokeWidth="2.2" strokeLinecap="round" d={RAIOS_DO_SOL} />
    </>
  )
}

/** O símbolo da cor sozinho, para o medalhão da vez e a escolha de cor. */
export function SimboloDaCor({ cor, className }: { cor: CorDoUno; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <TracoDoSimbolo cor={cor} tinta="currentColor" />
    </svg>
  )
}

const QUARTOS: readonly { cor: CorDoUno; d: string; x: number; y: number }[] = [
  { cor: 'vermelho', d: 'M0 0V-1A1 1 0 0 0-1 0z', x: -0.72, y: -0.72 },
  { cor: 'azul', d: 'M0 0H1A1 1 0 0 0 0-1z', x: 0.22, y: -0.72 },
  { cor: 'verde', d: 'M0 0H-1A1 1 0 0 0 0 1z', x: -0.72, y: 0.22 },
  { cor: 'amarelo', d: 'M0 0V1A1 1 0 0 0 1 0z', x: 0.22, y: 0.22 },
]

/** A roda das quatro cores, cada quarto com o seu símbolo. */
function Roda({ x, y, raio, comSimbolos }: { x: number; y: number; raio: number; comSimbolos: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${raio})`}>
      {QUARTOS.map((q) => (
        <g key={q.cor}>
          <path d={q.d} fill={COR_NA_TELA[q.cor].campo} />
          {comSimbolos && (
            <svg x={q.x} y={q.y} width="0.5" height="0.5" viewBox="0 0 24 24">
              <TracoDoSimbolo cor={q.cor} tinta={COR_NA_TELA[q.cor].tinta} />
            </svg>
          )}
        </g>
      ))}
    </g>
  )
}

const TEXTO_DA_FACE: Partial<Record<FaceDoUno, string>> = { mais2: '+2', mais4: '+4' }

/** O número ou o sinal da ação, centrado em (x, y), do tamanho `corpo`. */
function Glifo({ face, x, y, corpo, tinta }: { face: FaceDoUno; x: number; y: number; corpo: number; tinta: string }) {
  if (face === 'pular' || face === 'inverter') {
    return (
      <g transform={`translate(${x} ${y}) scale(${corpo / 40})`} fill="none" stroke={tinta} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        {face === 'pular' ? (
          <>
            <path d="M-17 9C-15-15 13-17 17 5" />
            <path d="M8 1l9 6 6-9" />
            <circle cx="0" cy="11" r="3.5" fill={tinta} />
          </>
        ) : (
          <>
            <path d="M-16-7H15M7-16l9 9-9 8" />
            <path d="M16 9H-15M-7 1l-9 8 9 9" />
          </>
        )}
      </g>
    )
  }
  const texto = TEXTO_DA_FACE[face] ?? face
  return (
    <>
      <text x={x} y={y + corpo * 0.35} fill={tinta} fontSize={corpo} fontWeight="700" textAnchor="middle">
        {texto}
      </text>
      {(face === '6' || face === '9') && <path d={`M${x - corpo * 0.2} ${y + corpo * 0.48}h${corpo * 0.4}`} stroke={tinta} strokeWidth={corpo * 0.075} strokeLinecap="round" />}
    </>
  )
}

function Canto({ cor, face, tinta }: { cor: CorDoUno | null; face: FaceDoUno; tinta: string }) {
  return (
    <>
      {face === 'coringa' ? <Roda x={21} y={24} raio={9} comSimbolos={false} /> : <Glifo face={face} x={21} y={23} corpo={TEXTO_DA_FACE[face] === undefined ? 25 : 20} tinta={tinta} />}
      {cor !== null && (
        <svg x="13" y="39" width="16" height="16" viewBox="0 0 24 24">
          <TracoDoSimbolo cor={cor} tinta={tinta} />
        </svg>
      )}
    </>
  )
}

/** A frente da carta. O nome para quem usa leitor de tela fica no botão que a contém. */
export function CartaDoUno({ carta }: { carta: string }) {
  const { cor, face } = lerCartaDoUno(carta)
  const naTela = cor === null ? { campo: NOITE, fundo: '#171219', tinta: '#fff3dc' } : COR_NA_TELA[cor]
  return (
    <svg className="un-face" viewBox="0 0 100 150" aria-hidden="true">
      <rect x="0.75" y="0.75" width="98.5" height="148.5" rx="9" fill={PERGAMINHO} stroke="#4a3118" strokeWidth="1.5" />
      <rect x="5.5" y="5.5" width="89" height="139" rx="6" fill={naTela.campo} stroke={LATAO} strokeWidth="1.6" />
      <circle cx="54" cy="84" r="33" fill="none" stroke={naTela.fundo} strokeWidth="2.5" />
      <circle cx="54" cy="84" r="30" fill={PERGAMINHO} stroke={LATAO} strokeWidth="2" />
      {cor === null ? (
        <>
          <Roda x={54} y={84} raio={27} comSimbolos />
          {face === 'mais4' && (
            <>
              <circle cx="54" cy="84" r="15" fill={PERGAMINHO} stroke={LATAO} strokeWidth="1.6" />
              <Glifo face={face} x={54} y={84} corpo={19} tinta="#2c2430" />
            </>
          )}
        </>
      ) : (
        <Glifo face={face} x={54} y={84} corpo={TEXTO_DA_FACE[face] === undefined ? 42 : 34} tinta={naTela.fundo} />
      )}
      <Canto cor={cor} face={face} tinta={naTela.tinta} />
    </svg>
  )
}

/** As costas: couro e um labirinto de latão. */
export function CostasDaCarta() {
  return (
    <svg className="un-face" viewBox="0 0 100 150" aria-hidden="true">
      <rect x="0.75" y="0.75" width="98.5" height="148.5" rx="9" fill={PERGAMINHO} stroke="#4a3118" strokeWidth="1.5" />
      <rect x="5.5" y="5.5" width="89" height="139" rx="6" fill={COURO} stroke={LATAO} strokeWidth="1.6" />
      <path
        d="M50 80V68H62V92H38V56H74V104H26V44H82V116H18V32H82M82 32V22H18"
        fill="none"
        stroke={LATAO}
        strokeWidth="3.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="50" cy="80" r="3.4" fill={LATAO} />
    </svg>
  )
}
