import type { MapData, Prop } from '../../types/map'
import type { AlarmeDoObjeto } from '../../types/mapa/objetos'

/**
 * O ALARME E O NÍVEL DA CENA (R4.3 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §6; o `tocarAlarme`,
 * `mudarNivel` e `cortarCorda` do protótipo `vida.js`). Puro: o estado de cada cena entra e sai, o relógio é o dos NPCs
 * (ms) e quem o guarda é `stores/vidaStore.ts`. Nada daqui vai ao jogador: nem o nível, nem o alarme, nem a corda.
 *
 * - Qualquer peça vira alarme ("Este é um alarme", `Prop.alarme`, salvo no mapa).
 * - O guarda com "Vai ao alarme" corre até o mais perto e leva `puxaMs` para tocar (a máquina mora em `lib/vida/guarda.ts`).
 * - A corda cortada antes do toque impede o toque: o guarda chega, vê e corre atrás.
 * - O alarme tocado põe a cena em Caçada e chama os guardas; a Caçada desce a Atento e o Atento a Calmo sozinhos.
 * - O nível vale só para quem tem jeito: multiplica a suspeita do guarda e, na Caçada, recolhe quem não é guarda.
 */

export const NIVEIS_DA_CENA = ['calmo', 'atento', 'cacada'] as const
export type NivelDaCena = (typeof NIVEIS_DA_CENA)[number]

/** Os números do protótipo (`cfg.alarme`, `cfg.guarda`). Cada um é opção: quem quiser outro passa o seu `AjusteDoAlarme`. */
export const ALARME = {
  /** O guarda leva isto para tocar o alarme. */
  puxaMs: 3000,
  /** O alarme tocado toca isto. */
  tocaMs: 8000,
  /** O guarda só corre a um alarme a até isto em linha reta (o `longe + 5` do protótipo), em casas. */
  longeCasas: 20,
  /** A ficha a até isto do alarme pode cortar a corda (o `aoAlcance(..., 1.6)` do protótipo), em casas. */
  cortaCasas: 1.6,
  atentoMs: 180_000,
  cacadaMs: 120_000,
  /** Na hora de descer, com algum guarda correndo ou com a ficha na mão, o nível segura mais isto. */
  seguraMs: 20_000,
  /** A Caçada manda até tantos guardas ao último lugar visto. */
  vaoVer: 4,
  /** O grito do flagra anda isto, em casas (`sons.grito.alc`). */
  gritoCasas: 10,
  /** O grito chama no máximo tantos vizinhos. */
  vizinhos: 2,
  /** O susto do tiro e do barulho do mestre: a fuga e a volta cabem nos 10 s do pico da medida (R0.3). */
  sustoDoTiroMs: 6000,
  /** O susto do alarme, da luta e do tiro da história: corre para longe e volta aos poucos em 60 s (`DESENHO.md` §6). */
  sustoDoAlarmeMs: 60_000,
} as const
export type AjusteDoAlarme = { readonly [K in keyof typeof ALARME]: number }

/** O alcance do toque que o mestre escolhe na ficha do objeto, em casas. */
export const ALCANCE_DO_ALARME = { min: 10, max: 60, padrao: 40 } as const
export const ALARME_PADRAO: AlarmeDoObjeto = { alcance: ALCANCE_DO_ALARME.padrao }

export interface AlarmeTocando {
  /** O id do objeto que toca. */
  readonly objeto: string
  /** Até quando toca (ms do relógio dos NPCs). */
  readonly ate: number
  /** O guarda que tocou; `null` = o mestre. */
  readonly por: string | null
}

/** O estado de uma cena (da sessão: nunca vai ao arquivo nem ao jogador). */
export interface AlarmeDaCena {
  readonly nivel: NivelDaCena
  /** Até quando o nível vale antes de descer (ms); 0 no Calmo. */
  readonly nivelAte: number
  readonly tocando: AlarmeTocando | null
  /** Os alarmes com a corda cortada (ids de objeto). */
  readonly cortadas: readonly string[]
}

export const CENA_CALMA: AlarmeDaCena = { nivel: 'calmo', nivelAte: 0, tocando: null, cortadas: [] }

/** A cena calma de corda inteira: o estado que não precisa ser guardado. */
export function cenaSemNada(a: AlarmeDaCena): boolean {
  return a.nivel === 'calmo' && a.tocando === null && a.cortadas.length === 0
}

/** O nível novo, com o prazo dele; o mesmo nível renova o prazo. */
export function comNivel(a: AlarmeDaCena, nivel: NivelDaCena, agora: number, ajuste: AjusteDoAlarme = ALARME): AlarmeDaCena {
  const nivelAte = nivel === 'calmo' ? 0 : agora + (nivel === 'cacada' ? ajuste.cacadaMs : ajuste.atentoMs)
  return { ...a, nivel, nivelAte }
}

/**
 * Um tique do relógio dos NPCs: o toque acaba no prazo e o nível desce um degrau quando o prazo dele passa (Caçada ›
 * Atento › Calmo), a não ser que algum guarda esteja correndo ou com a ficha: então segura mais `seguraMs`. Sem mudança,
 * o mesmo objeto.
 */
export function nivelDepois(a: AlarmeDaCena, agora: number, alguemCorrendo: boolean, ajuste: AjusteDoAlarme = ALARME): AlarmeDaCena {
  let depois = a
  if (depois.tocando !== null && agora >= depois.tocando.ate) depois = { ...depois, tocando: null }
  if (depois.nivel !== 'calmo' && agora > depois.nivelAte) {
    if (alguemCorrendo) depois = { ...depois, nivelAte: agora + ajuste.seguraMs }
    else depois = comNivel(depois, depois.nivel === 'cacada' ? 'atento' : 'calmo', agora, ajuste)
  }
  return depois
}

export const cordaCortada = (a: AlarmeDaCena, objeto: string): boolean => a.cortadas.includes(objeto)

/** O alarme `objeto` toca: Caçada. A corda cortada não toca (o mesmo estado volta). */
export function tocar(a: AlarmeDaCena, objeto: string, por: string | null, agora: number, ajuste: AjusteDoAlarme = ALARME): AlarmeDaCena {
  if (cordaCortada(a, objeto)) return a
  return { ...comNivel(a, 'cacada', agora, ajuste), tocando: { objeto, ate: agora + ajuste.tocaMs, por } }
}

/** "Calar o alarme": o som para; o nível fica. */
export function calar(a: AlarmeDaCena): AlarmeDaCena {
  return a.tocando === null ? a : { ...a, tocando: null }
}

/** "Acalmar também" e "Todos esquecem": Calmo, sem som. As cordas cortadas seguem cortadas. */
export function acalmar(a: AlarmeDaCena): AlarmeDaCena {
  return a.nivel === 'calmo' && a.tocando === null ? a : { ...a, nivel: 'calmo', nivelAte: 0, tocando: null }
}

export function cortarCorda(a: AlarmeDaCena, objeto: string): AlarmeDaCena {
  if (cordaCortada(a, objeto)) return a
  // Cortada enquanto toca, o som para (o protótipo: "A corda foi cortada na hora").
  return { ...a, cortadas: [...a.cortadas, objeto], tocando: a.tocando?.objeto === objeto ? null : a.tocando }
}

export function consertarCorda(a: AlarmeDaCena, objeto: string): AlarmeDaCena {
  return cordaCortada(a, objeto) ? { ...a, cortadas: a.cortadas.filter((id) => id !== objeto) } : a
}

/** A PAUSA (R4.4): o relógio dos NPCs parou `ms`; os prazos andam junto, e nada vence durante a pausa. */
export function adiarAlarme(a: AlarmeDaCena, ms: number): AlarmeDaCena {
  if (ms <= 0 || (a.nivelAte === 0 && a.tocando === null)) return a
  return { ...a, nivelAte: a.nivelAte === 0 ? 0 : a.nivelAte + ms, tocando: a.tocando === null ? null : { ...a.tocando, ate: a.tocando.ate + ms } }
}

// ------------------------------------------------------------------------------------------------ a peça

/** A peça é um alarme ligado? */
export function alarmeLigado(p: Pick<Prop, 'alarme'>): boolean {
  return p.alarme !== undefined && p.alarme.desligado !== true
}

/** O alcance do toque, dentro dos limites. */
export function alcanceDoAlarme(p: Pick<Prop, 'alarme'>): number {
  const v = p.alarme?.alcance ?? ALCANCE_DO_ALARME.padrao
  return Math.min(Math.max(Math.round(v), ALCANCE_DO_ALARME.min), ALCANCE_DO_ALARME.max)
}

/** LEITOR TOLERANTE do disco: forma certa fica limpa; torta sai e a peça deixa de ser alarme. Ausente continua ausente. */
export function lerAlarmeDoArquivo(prop: Prop): Prop {
  const bruto: unknown = prop.alarme
  if (bruto === undefined) return prop
  const { alarme: _fora, ...sem } = prop
  if (typeof bruto !== 'object' || bruto === null) return sem
  const lido: { alcance?: unknown; desligado?: unknown } = bruto
  if (typeof lido.alcance !== 'number' || !Number.isFinite(lido.alcance)) return sem
  const alarme: AlarmeDoObjeto = { alcance: alcanceDoAlarme({ alarme: { alcance: lido.alcance } }) }
  if (lido.desligado === true) alarme.desligado = true
  return { ...sem, alarme }
}

/** O mapa com o alarme da peça `id` trocado (`undefined` tira o campo). Sem a peça ou sem mudança, o mesmo mapa. */
export function comAlarmeNaPeca(map: MapData, id: string, alarme: AlarmeDoObjeto | undefined): MapData {
  const atual = map.props.find((p) => p.id === id)
  if (atual === undefined || JSON.stringify(atual.alarme ?? null) === JSON.stringify(alarme ?? null)) return map
  return {
    ...map,
    props: map.props.map((p) => {
      if (p.id !== id) return p
      if (alarme === undefined) {
        const { alarme: _fora, ...sem } = p
        return sem
      }
      return { ...p, alarme }
    }),
  }
}

/** A corda dá para cortar agora? Alguma das fichas está a até `cortaCasas` do alarme. */
export function podeCortarACorda(alarme: { readonly x: number; readonly y: number }, fichas: ReadonlyArray<{ readonly x: number; readonly y: number }>, grid: number, ajuste: AjusteDoAlarme = ALARME): boolean {
  return fichas.some((f) => Math.hypot(f.x - alarme.x, f.y - alarme.y) <= ajuste.cortaCasas * grid)
}
