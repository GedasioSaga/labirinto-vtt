/** AS TECLAS COM O BOTÃO CIDADE NA MÃO. As letras das outras ferramentas continuam trocando de ferramenta; aqui os números abrem as gavetas. */
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { selecaoQueExiste } from '../../stores/construtor/fazerNoConstrutor'
import { apagarOEscolhido, copiarOEscolhido, duplicarOEscolhido } from '../../stores/construtor/gestosDaTela'
import { apagarNpc, copiarNpc, npcDoMapa } from '../../stores/construtor/genteDaTela'
import { useMaoDoConstrutor, type GavetaDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { aVezEDaPagina, desfazerNaPagina, refazerNaPagina } from '../../stores/desfazerDaPagina'
import { useMapStore } from '../../stores/mapStore'
import { PASSO_DO_GIRO, type MaoNoMapa } from './maoNoMapa'

/** De 1 a 9, e o 0 por último, como no teclado. */
const EM_ORDEM: readonly GavetaDoConstrutor[] = ['selecionar', 'zonas', 'ruas', 'predios', 'gente', 'agua', 'verde', 'chao', 'apagar', 'vistas']
const gavetaDaTecla = (tecla: string): GavetaDoConstrutor | undefined => (/^[0-9]$/.test(tecla) ? EM_ORDEM[(Number(tecla) + 9) % 10] : undefined)
/** Onde a tecla é da pessoa, e não do mapa. */
const ESCREVENDO = 'input:not([type="range"], [type="checkbox"], [type="color"]), textarea, select, [contenteditable="true"], dialog, [role="dialog"]'

const temEscolha = (): boolean => useConstrutorStore.getState().selecao.quarteirao !== null || selecaoQueExiste().length > 0

const npcEscolhido = (): string | null => npcDoMapa(useConstrutorStore.getState().npc)?.id ?? null

/**
 * O nome de uma pessoa da População muda na campanha, que tem um desfazer próprio. Com a Cidade na mão a ordem é uma só: se a última coisa foi lá,
 * o Ctrl+Z a desfaz; senão a tecla segue para o mapa, como sempre.
 */
function voltarNaPopulacao(tecla: string, shift: boolean): boolean {
  const refaz = tecla === 'y' || (tecla === 'z' && shift)
  if (refaz) return aVezEDaPagina('desfeitos') && refazerNaPagina()
  return tecla === 'z' && aVezEDaPagina('feitos') && desfazerNaPagina()
}

/** Devolve se a tecla era do Construtor. */
export function teclar(evento: KeyboardEvent, mao: MaoNoMapa): boolean {
  if (evento.altKey || (evento.target instanceof Element && evento.target.closest(ESCREVENDO) !== null) || document.querySelector('dialog[open], [aria-modal="true"]') !== null) return false
  const tecla = evento.key.toLowerCase()
  if (evento.ctrlKey || evento.metaKey) return voltarNaPopulacao(tecla, evento.shiftKey) || (!evento.shiftKey && comControl(tecla))
  const gaveta = gavetaDaTecla(tecla)
  if (gaveta !== undefined) useMaoDoConstrutor.getState().abrir(gaveta)
  else if (tecla === 'escape') {
    // Sem nada para largar, Esc larga a ferramenta.
    if (!mao.esc()) useMapStore.getState().setActiveTool('select')
  } else if (tecla === 'enter') return mao.terminar()
  else if (tecla === 'backspace' && mao.voltarUmPonto()) return true
  else if (tecla === 'r' && (temEscolha() || useMaoDoConstrutor.getState().gaveta === 'predios')) mao.girar(evento.shiftKey ? -PASSO_DO_GIRO : PASSO_DO_GIRO)
  else if ((tecla === 'delete' || tecla === 'backspace') && temEscolha()) apagarOEscolhido()
  else if ((tecla === 'delete' || tecla === 'backspace') && npcEscolhido() !== null) apagarNpc(npcEscolhido() ?? '')
  else return false
  return true
}

function comControl(tecla: string): boolean {
  const npc = npcEscolhido()
  if (tecla === 'd' && npc !== null) copiarNpc(npc)
  else if (tecla === 'd') duplicarOEscolhido()
  else if (tecla === 'c') return copiarOEscolhido()
  else if (tecla === 'x') {
    if (!copiarOEscolhido()) return false
    apagarOEscolhido()
  } else if (tecla === 'v' && useMaoDoConstrutor.getState().temCopia) useMaoDoConstrutor.getState().pedir({ tipo: 'colar' })
  else return false
  return true
}
