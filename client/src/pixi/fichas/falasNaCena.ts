import type { Container } from 'pixi.js'
import { criarBalaoDaFala, encostarBalao, escreverNoBalao, type BalaoDaFala } from './balaoDaFala'
import { caixaDaMarca, type Caixa, type Disco } from './lugarDoBalao'

/*
 * AS FALAS DA CENA: a frase de cada ficha no balão dela e os balões fora de cima das marcas "?" e "!" da vida e das fichas vizinhas. Igual no
 * mapa do mestre (`pixi/tokensRenderer.ts`) e no da jogadora (`player/vista/fichas.ts`).
 */

/** A ficha desenhada, como as falas a conhecem. */
export interface VistaQueFala {
  readonly wrapper: Container
  fala: BalaoDaFala | null
}

/** Escreve `fala` no balão da ficha, que nasce na primeira frase. `true` = a frase mudou. O lugar e o tamanho são de quem chama. */
export function escreverAFala(vista: VistaQueFala, fala: string): boolean {
  if (vista.fala === null) {
    if (fala === '') return false
    vista.fala = criarBalaoDaFala()
    vista.wrapper.addChild(vista.fala.raiz)
  }
  return escreverNoBalao(vista.fala, fala) && fala !== ''
}

export interface CenaComFalas<V extends VistaQueFala> {
  readonly fichas: ReadonlyArray<{ readonly id: string; readonly x: number; readonly y: number; readonly size: number }>
  readonly vistaDe: (id: string) => V | undefined
  /** O y do que a ficha tem mais alto sem o balão (`topoDaFicha`). */
  readonly alto: (vista: V) => number
  /** As fichas com marca na cabeça agora. */
  readonly marcadas: ReadonlySet<string>
  readonly casa: number
}

/**
 * Os balões vão para o lado livre: sem tapar a marca da própria ficha, as das vizinhas nem as vizinhas. Chame depois de cada desenho
 * das fichas e quando as marcas mudarem; o zoom e a cabeça que cresce já acham o lugar sozinhos (`encostarBalao`).
 */
export function livrarAsMarcas<V extends VistaQueFala>({ fichas, vistaDe, alto, marcadas, casa }: CenaComFalas<V>): void {
  for (const ficha of fichas) {
    const vista = vistaDe(ficha.id)
    const balao = vista?.fala ?? null
    if (vista === undefined || balao === null || balao.texto.text === '') continue
    // A marca acaba antes da frase: o balão que já subiu por ela fica onde está, para não pular enquanto se lê.
    if (marcadas.has(ficha.id)) balao.subiuPelaDela = true
    const marcas: Caixa[] = []
    const discos: Disco[] = []
    for (const outra of fichas) {
      if (outra.id === ficha.id) continue
      const la = { x: outra.x - ficha.x, y: outra.y - ficha.y }
      discos.push({ ...la, raio: (outra.size * casa) / 2 })
      if (marcadas.has(outra.id)) marcas.push(caixaDaMarca(la, casa))
    }
    balao.volta = { raio: (ficha.size * casa) / 2, marcaDela: balao.subiuPelaDela ? [caixaDaMarca({ x: 0, y: 0 }, casa)] : [], marcas, discos }
    encostarBalao(balao, alto(vista))
  }
}
