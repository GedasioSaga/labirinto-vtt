/**
 * O TREM no jogador (28/12/2026, `net/protocoloDoTrem.ts`). Os vagões chegam cinco vezes por segundo: moram num objeto só, com ouvintes,
 * e não no estado da página, que se refaria inteira a cada vez. O estado muda quando o primeiro aparece e quando o último some.
 */
import { PARTE_DA_CASA, PARTES_DO_GIRO, parseTremDoMestre, type RecusaDoTrem, type TremVistaHostMessage, type VagaoNoFio } from '../../net/protocoloDoTrem'
import type { PlayerMessage } from '../../net/protocol'
import type { PortasAbertas } from '../../regras/ferrovia/estacao'
import type { CargaDoMinerio, TipoDeVagao } from '../../types/mapa/trens'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'
import type { MoveNoticeReason } from './prazos'

/** Em casas do mapa e radianos. */
export interface VagaoNaTela {
  x: number
  y: number
  ang: number
  de: number
  ate: number
  andando: boolean
  /** As do metrô; 0 = fechadas. */
  portas: PortasAbertas
}
export interface CaraDoVagao {
  tipo: TipoDeVagao
  comprimento: number
  largura: number
  fumaca: number
  balanco: number
  som: number
  apito: number
  cor?: string
  carga?: CargaDoMinerio
}
export interface PassageiroNaTela {
  tokenId: string
  n: number
  frente: number
  lado: number
}
export interface QuadroDosTrens {
  /** A hora do mestre. */
  t: number
  vagoes: ReadonlyMap<number, VagaoNaTela>
  gente: readonly PassageiroNaTela[]
  /** Ela vai dentro do túnel. */
  tunel: boolean
}

export interface TrensNaPagina {
  /** Do mais velho ao mais novo, nunca vazio. */
  quadros: () => readonly QuadroDosTrens[]
  cara: (n: number) => CaraDoVagao | undefined
  /** A hora do mestre que a tela mostra agora: um pouco atrás, para haver sempre dois quadros entre os quais andar. */
  hora: () => number
  ouvir: (avisar: () => void) => () => void
}
/** O apito que ela ouviu: de um vagão que vê, ou só a força, sem dizer de onde. */
export type ApitoNaPagina = { readonly vez: number; readonly n: number } | { readonly vez: number; readonly forca: 1 | 2 | 3 }

/** O trem vem na direção da ficha dela, que está no trilho. `lado`: 0 = de cima, no sentido do relógio; as forças vão de 0 a 100. */
export interface AvisoDoTremNaPagina {
  readonly vez: number
  readonly lado: number
  readonly tremor: number
  readonly apito: number
}

const ATRASO_MS = 260
/** Mais que isto sem quadro é trem que estava parado: a arrancada não se espalha pela espera inteira. */
const ESPACO_MAX_MS = 400
const UM_TIQUE_MS = 200
const QUADROS = 6
/** O relógio da máquina dela pode correr mais devagar que o do mestre: a folga cresce este tanto por mensagem. */
const DERIVA_MS = 2

/** O vagão do fio, de volta a casas e radianos. */
const vagaoDoFio = ([n, x, y, giro, de, ate, andando, portas]: VagaoNoFio): readonly [number, VagaoNaTela] => [
  n,
  { x: x / PARTE_DA_CASA, y: y / PARTE_DA_CASA, ang: (giro / PARTES_DO_GIRO) * Math.PI * 2, de, ate, andando: andando === 1, portas: portas ?? 0 },
]

export function criarTrensNaPagina(relogio: () => number): TrensNaPagina & { receber: (msg: TremVistaHostMessage) => void } {
  let quadros: QuadroDosTrens[] = []
  const caras = new Map<number, CaraDoVagao>()
  const ouvintes = new Set<() => void>()
  let folga: number | null = null
  return {
    quadros: () => quadros,
    cara: (n) => caras.get(n),
    hora: () => relogio() - (folga ?? 0) - ATRASO_MS,
    ouvir(avisar) {
      ouvintes.add(avisar)
      return () => ouvintes.delete(avisar)
    },
    receber({ t, v, novos = [], gente = [], tunel }) {
      for (const [n, tipo, comprimento, largura, [fumaca, balanco, som, apito], cor, carga] of novos) {
        caras.set(n, { tipo, comprimento, largura, fumaca, balanco, som, apito, ...(cor === '' ? {} : { cor }), ...(carga === '' ? {} : { carga }) })
      }
      // Sem a cara não há o que desenhar: o vagão que veio sem ela fica de fora.
      const vagoes = new Map(v.filter(([n]) => caras.has(n)).map(vagaoDoFio))
      for (const n of [...caras.keys()]) if (!vagoes.has(n)) caras.delete(n)
      const agora = relogio()
      folga = folga === null ? agora - t : Math.min(agora - t, folga + DERIVA_MS)
      const ultimo = quadros.at(-1)
      if (ultimo !== undefined && t < ultimo.t) quadros = []
      // A mesma hora outra vez (um vagão entrou ou saiu da vista dela): é o mesmo instante, visto de novo. Os dois juntos dariam um trem
      // parado entre um e outro, e o som batia os engates.
      else if (t === ultimo?.t) quadros = quadros.slice(0, -1)
      else if (ultimo !== undefined && t - ultimo.t > ESPACO_MAX_MS) quadros = [{ ...ultimo, t: t - UM_TIQUE_MS }]
      quadros = [...quadros, { t, vagoes, gente: gente.map(([tokenId, n, frente, lado]) => ({ tokenId, n, frente: frente / PARTE_DA_CASA, lado: lado / PARTE_DA_CASA })), tunel: tunel === 1 }].slice(-QUADROS)
      for (const avisar of [...ouvintes]) avisar()
    },
  }
}

const AVISO_DA_RECUSA: Readonly<Record<Exclude<RecusaDoTrem, 'paused'>, MoveNoticeReason>> = {
  andando: 'trem_andando',
  longe: 'trem_longe',
  cheio: 'trem_cheio',
  tunel: 'trem_no_tunel',
  batalha: 'trem_na_batalha',
  portas: 'trem_portas',
  sem_saida: 'veiculo_sem_saida',
  a_bordo: 'a_bordo',
  locked: 'locked',
}

export interface ContextoDoTremNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
  readonly showMoveNotice: (reason: MoveNoticeReason) => void
}

export function criarTremNaConexao(ctx: ContextoDoTremNaConexao): { despacharTrem: (data: Record<string, unknown>) => void; pedidosDoTrem: Pick<PlayerConnection, 'subirNoTrem' | 'descerDoTrem'> } {
  /** Os do piso dela, e os que ela vê do alto no piso de baixo. */
  const abertos: Record<'trens' | 'trensDeBaixo', ReturnType<typeof criarTrensNaPagina> | null> = { trens: null, trensDeBaixo: null }
  const mostrar = (onde: keyof typeof abertos, trens: TrensNaPagina | undefined): void => ctx.setState(onde === 'trens' ? { trens } : { trensDeBaixo: trens })
  let apitos = 0
  let avisos = 0
  return {
    despacharTrem(data) {
      const msg = parseTremDoMestre(data)
      if (msg === null) return
      if (msg.type === 'trem.recusa') {
        // A pausa já tem a faixa dela.
        if (msg.reason !== 'paused' && ctx.state.status === 'playing') ctx.showMoveNotice(AVISO_DA_RECUSA[msg.reason])
      } else if (msg.type === 'trem.dentro') {
        ctx.setState({ noMetro: msg.pode === undefined ? undefined : { pode: msg.pode === 1 } })
      } else if (msg.type === 'trem.apito') {
        apitos += 1
        ctx.setState({ apitoDoTrem: 'n' in msg ? { vez: apitos, n: msg.n } : { vez: apitos, forca: msg.forca } })
      } else if (msg.type === 'trem.aviso') {
        avisos += 1
        ctx.setState({ avisoDoTrem: { vez: avisos, lado: msg.lado, tremor: msg.tremor, apito: msg.apito } })
      } else {
        const onde = msg.type === 'trem.abaixo' ? 'trensDeBaixo' : 'trens'
        if (msg.v.length === 0) {
          abertos[onde] = null
          if (ctx.state[onde] !== undefined) mostrar(onde, undefined)
          return
        }
        // A queda apaga o estado (`NADA_ACESO`): o que se tinha era de outra conexão.
        const antes = abertos[onde]
        const naTela = antes !== null && ctx.state[onde] === antes ? antes : criarTrensNaPagina(() => performance.now())
        abertos[onde] = naTela
        naTela.receber(msg)
        if (ctx.state[onde] !== naTela) mostrar(onde, naTela)
      }
    },
    pedidosDoTrem: {
      subirNoTrem: (tokenId, n) => ctx.state.status === 'playing' && ctx.send({ type: 'trem.subir', tokenId, n }),
      descerDoTrem: (tokenId) => ctx.state.status === 'playing' && ctx.send({ type: 'trem.descer', tokenId }),
    },
  }
}
