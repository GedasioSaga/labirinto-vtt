import type { Container, Ticker } from 'pixi.js'
import type { PlataformaVista } from '../types/mapa/plataformas'
import { algumaAnda, poseDaFichaNaViagem } from './plataformasDoMapa'

/** O mínimo de uma ficha desenhada: o id (para achar o invólucro) e o centro no mundo. */
export interface FichaNaCena {
  id: string
  x: number
  y: number
}

export interface FichasNaPlataforma {
  /**
   * As vistas do piso desenhado (com o `inicio` da viagem já no relógio desta tela) e as fichas desenhadas. Não mexe
   * em nada na hora: a pose entra no tique do relógio, antes do desenho do quadro, depois de quem escreve as fichas.
   */
  mostrar: (vistas: readonly PlataformaVista[] | undefined, fichas: readonly FichaNaCena[], animar: boolean) => void
  /** Desmonte: sai do relógio e devolve as fichas tocadas ao que eram. */
  destruir: () => void
}

/** O que a ficha tinha antes da viagem: volta a isto quando a viagem acaba. */
interface Antes {
  escala: number
  alfa: number
  tinta: number
}

/** A tinta (`0xRRGGBB`) escurecida por `escuro` (0 = igual, 1 = preta): o `tint` multiplica a cor. */
function escurecida(tinta: number, escuro: number): number {
  const f = 1 - Math.min(1, Math.max(0, escuro))
  const canal = (deslocamento: number): number => Math.round(((tinta >> deslocamento) & 0xff) * f)
  return (canal(16) << 16) | (canal(8) << 8) | canal(0)
}

/**
 * AS FICHAS NA PLATAFORMA (mecânica 3b, volta 2 do conselho): enquanto uma plataforma anda, a ficha com o centro em
 * cima dela vai na mesma pose (`poseDaFichaNaViagem`): encolhe ou cresce em volta do meio da plataforma, escurece e
 * some junto. O mesmo nos dois lados: o mestre (`canvas/desenho/fichasNoMapa.ts`) e a jogadora
 * (`player/vista/plataformasNaCena.ts`). Nada novo vai pela rede: a jogadora anima só as fichas que o recorte já
 * mandou, com a viagem que já vinha na vista.
 *
 * Mexe no `scale`, no `pivot`, no `alpha` e no `tint` do invólucro, a cada tique do relógio enquanto alguma anda. Quem
 * desenha as fichas reescreve a posição, o alpha e a escala a cada desenho; o tique seguinte põe a pose de novo (o
 * relógio roda antes do desenho do quadro, então nenhum quadro sai com a ficha inteira sobre o poço). Parado, nada
 * roda. No fim, devolve o que cada ficha tinha e chama `aoAcabar` (o mestre redesenha as fichas: a que saiu do piso
 * dele com a plataforma deixa de ser desenhada ali).
 */
export function criarFichasNaPlataforma(dep: {
  buscar: (tokenId: string) => Container | null
  relogio: Pick<Ticker, 'add' | 'remove'>
  aoAcabar?: () => void
}): FichasNaPlataforma {
  let vistas: readonly PlataformaVista[] | undefined
  let fichas: readonly FichaNaCena[] = []
  let animar = true
  let ligado = false
  const tocadas = new Map<string, Antes>()

  const devolver = (id: string): void => {
    const antes = tocadas.get(id)
    tocadas.delete(id)
    const w = dep.buscar(id)
    if (antes === undefined || w === null || w.destroyed) return
    w.scale.set(antes.escala)
    w.pivot.set(0, 0)
    w.alpha = antes.alfa
    w.tint = antes.tinta
  }

  const posar = (agora: number): void => {
    const levadas = new Set<string>()
    for (const f of fichas) {
      const pose = poseDaFichaNaViagem(vistas, f, agora, animar)
      const w = pose === null ? null : dep.buscar(f.id)
      if (pose === null || w === null || w.destroyed) continue
      let antes = tocadas.get(f.id)
      if (antes === undefined) {
        antes = { escala: w.scale.x, alfa: w.alpha, tinta: w.tint }
        tocadas.set(f.id, antes)
      }
      levadas.add(f.id)
      const escala = antes.escala * pose.escala
      w.scale.set(escala)
      // O centro desenhado (posição − escala × pivô) cai em meio + (posição − meio) × pose.escala: a ficha encolhe
      // junto com a plataforma, em volta do meio dela, e não em volta de si mesma.
      w.pivot.set(((w.position.x - pose.cx) * (1 - pose.escala)) / escala, ((w.position.y - pose.cy) * (1 - pose.escala)) / escala)
      w.alpha = antes.alfa * pose.alfa
      w.tint = escurecida(antes.tinta, pose.escuro)
    }
    for (const id of [...tocadas.keys()]) if (!levadas.has(id)) devolver(id)
  }

  const desligar = (): void => {
    if (!ligado) return
    ligado = false
    dep.relogio.remove(tique)
  }

  function tique(): void {
    const agora = Date.now()
    if (algumaAnda(vistas, agora, animar)) {
      posar(agora)
      return
    }
    desligar()
    // Primeiro o redesenho (a ficha que saiu com a plataforma some do piso), depois a devolução das que ficaram.
    dep.aoAcabar?.()
    for (const id of [...tocadas.keys()]) devolver(id)
  }

  return {
    mostrar(novas, novasFichas, novoAnimar) {
      vistas = novas
      fichas = novasFichas
      animar = novoAnimar
      if (ligado || !algumaAnda(vistas, Date.now(), animar)) {
        // Sem viagem: nada a posar; alguma ficha ainda tocada (viagem cortada) volta já.
        if (!ligado) for (const id of [...tocadas.keys()]) devolver(id)
        return
      }
      ligado = true
      dep.relogio.add(tique)
    },
    destruir() {
      desligar()
      for (const id of [...tocadas.keys()]) devolver(id)
    },
  }
}
