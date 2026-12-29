import { distanceToWall, tokenReachesDoor } from '../lib/doorReach'
import { NOME_DO_LOCK_PICK, temLockPick, vagaDaPeca } from '../lib/fechaduras/lockPick'
import type { Fechadura } from '../lib/fechaduras/tipos'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { CarriedItem, MapData, Token } from '../types/map'

/**
 * O CONVITE DA FECHADURA (28/12/2026): a ficha encosta na porta trancada e o minigame se oferece sozinho, sem procurar menu. Aqui mora
 * a regra, a mesma na tela do mestre (`components/fechaduras/FechaduraDoMestre.tsx`) e na da jogadora
 * (`player/fechadura/FechaduraDoJogador.tsx`): que portas a ficha encosta, qual delas chama agora e o que falta para tentar. Uma vez
 * por encostada: quem chama guarda as que já foram vistas, e afastar-se as apaga.
 */

export interface PortaEncostada {
  wallId: string
  tokenId: string
  fechadura: Fechadura
}

/**
 * As portas fechadas com fechadura em que uma das `fichas` encosta (a régua de alcance do host, no mesmo piso), a mais perto primeiro.
 * `soTrancada` é do mestre: no recorte da jogadora a porta nunca se diz trancada, e a fechadura só chega enquanto ela está.
 */
export function portasEncostadas({ walls, grid }: Pick<MapData, 'walls' | 'grid'>, fichas: readonly Token[], soTrancada: boolean): PortaEncostada[] {
  const achadas: { porta: PortaEncostada; longe: number }[] = []
  for (const wall of walls) {
    const { door } = wall
    if (door?.fechadura === undefined || door.secret === true) continue
    if (soTrancada ? !door.locked : door.open) continue
    for (const ficha of fichas) {
      if (pisoDe(ficha) !== pisoDe(wall) || !tokenReachesDoor(ficha, wall, grid)) continue
      achadas.push({ porta: { wallId: wall.id, tokenId: ficha.id, fechadura: door.fechadura }, longe: distanceToWall(ficha, wall) })
    }
  }
  return achadas.sort((a, b) => a.longe - b.longe).map(({ porta }) => porta)
}

export const chaveDaEncostada = ({ tokenId, wallId }: Pick<PortaEncostada, 'tokenId' | 'wallId'>): string => `${tokenId}|${wallId}`

/** As já vistas que ainda encostam: quem se afastou sai da memória, e a próxima encostada chama de novo. Nada mudou: a mesma lista. */
export function aindaEncostadas(vistas: ReadonlySet<string>, encostadas: readonly PortaEncostada[]): ReadonlySet<string> {
  const agora = new Set(encostadas.map(chaveDaEncostada))
  const restam = [...vistas].filter((chave) => agora.has(chave))
  return restam.length === vistas.size ? vistas : new Set(restam)
}

/**
 * A porta `wallId` já se ofereceu a quem tem todas as `encostadas` na mesma tela (a ficha dela e o ajudante): vale para todas, senão
 * fechar o convite de uma chamava o da outra, igual. Nada mudou: a mesma lista.
 */
export function comAPortaVista(vistas: ReadonlySet<string>, encostadas: readonly PortaEncostada[], wallId: string): ReadonlySet<string> {
  const novas = encostadas.filter((porta) => porta.wallId === wallId).map(chaveDaEncostada).filter((chave) => !vistas.has(chave))
  return novas.length === 0 ? vistas : new Set([...vistas, ...novas])
}

/** A porta que se oferece agora: a mais perto que chama ao encostar e ainda não foi vista nesta encostada. */
export function conviteDeAgora(encostadas: readonly PortaEncostada[], vistas: ReadonlySet<string>, pode: boolean): PortaEncostada | null {
  if (!pode) return null
  return encostadas.find((porta) => porta.fechadura.chamaAoEncostar === true && !vistas.has(chaveDaEncostada(porta))) ?? null
}

export interface OQueFalta {
  texto: string
  /** Sem ele o host nem deixa começar. */
  impede: boolean
}

/** O item que falta a quem tenta, dito com todas as letras; `mochila` = `null`: não se sabe o que ela tem, e nada é dito. */
export function oQueFalta(fechadura: Fechadura, mochila: readonly CarriedItem[] | null): OQueFalta | null {
  if (mochila === null) return null
  if (fechadura.tipo === 'lockpick') return temLockPick(mochila) ? null : { texto: `Falta um ${NOME_DO_LOCK_PICK} na mochila.`, impede: true }
  if (fechadura.tipo !== 'mecanismo' || fechadura.peca === undefined || vagaDaPeca(mochila, fechadura) !== undefined) return null
  return { texto: `Falta a peça: ${fechadura.peca}.`, impede: false }
}
