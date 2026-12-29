/**
 * A VAGA NO LOTE (28/12/2026): só quem está no desenho de agora escreve nos vértices do lote.
 *
 * O Pixi junta as formas pequenas num lote só: cada uma ganha uma vaga na fila de vértices quando a cena é
 * montada, e quem só se mexe entre duas montagens reescreve a própria vaga. A máscara entra na fila junto com
 * a camada que ela recorta. Quando a camada se esconde, a máscara fica fora da montagem seguinte, mas continua
 * visível para o Pixi, com o número da vaga antiga; e a vaga já é de outro. Parado, nada acontece. Com o mundo
 * andando sem remontar (o balanço do trem, do navio e da carroça mexe a câmera a cada quadro), a máscara
 * escrevia por cima do piso, dos bancos e das fichas: uma folha branca com pontas.
 *
 * Aqui cada montagem ganha um número, e a escrita de quem não entrou na montagem de agora é ignorada. Não falta
 * nada na tela: quem está fora da montagem não é desenhado, e quando a camada volta o Pixi monta tudo de novo.
 * Vale para toda máscara de camada que liga e desliga (trem, trilhos, relevo, água, luz), sem cuidar de cada uma.
 */
import { Batcher, type BatchableElement } from 'pixi.js'

/** O número da montagem de agora de cada lote, e o da montagem em que cada forma entrou. */
const montagemDoLote = new WeakMap<Batcher, number>()
const montagemDaForma = new WeakMap<BatchableElement, number>()
let montagens = 0
let ligada = false

/** Liga a guarda no Pixi, uma vez por programa. Chame antes de criar a `Application`. */
export function guardarAsVagasDoLote(): void {
  if (ligada) return
  ligada = true
  const { begin, add, updateElement } = Batcher.prototype
  Batcher.prototype.begin = function (this: Batcher) {
    montagens += 1
    montagemDoLote.set(this, montagens)
    begin.call(this)
  }
  Batcher.prototype.add = function (this: Batcher, forma: BatchableElement) {
    montagemDaForma.set(forma, montagemDoLote.get(this) ?? 0)
    add.call(this, forma)
  }
  Batcher.prototype.updateElement = function (this: Batcher, forma: BatchableElement) {
    if (montagemDaForma.get(forma) === (montagemDoLote.get(this) ?? 0)) updateElement.call(this, forma)
  }
}
