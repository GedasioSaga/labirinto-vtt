/** AS TECLAS COM O BOTÃO CIDADE NA MÃO. As letras das outras ferramentas continuam trocando de ferramenta; aqui os números abrem as gavetas. */
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { selecaoQueExiste } from '../../stores/construtor/fazerNoConstrutor'
import { apagarOEscolhido, copiarOEscolhido, duplicarOEscolhido } from '../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor, type GavetaDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import { PASSO_DO_GIRO, type MaoNoMapa } from './maoNoMapa'

const EM_ORDEM: readonly GavetaDoConstrutor[] = ['selecionar', 'zonas', 'ruas', 'predios', 'verde', 'chao', 'apagar']
/** Onde a tecla é da pessoa, e não do mapa. */
const ESCREVENDO = 'input:not([type="range"], [type="checkbox"], [type="color"]), textarea, select, [contenteditable="true"], dialog, [role="dialog"]'

const temEscolha = (): boolean => useConstrutorStore.getState().selecao.quarteirao !== null || selecaoQueExiste().length > 0

/** Devolve se a tecla era do Construtor. */
export function teclar(evento: KeyboardEvent, mao: MaoNoMapa): boolean {
  if (evento.altKey || (evento.target instanceof Element && evento.target.closest(ESCREVENDO) !== null) || document.querySelector('dialog[open], [aria-modal="true"]') !== null) return false
  const tecla = evento.key.toLowerCase()
  if (evento.ctrlKey || evento.metaKey) return !evento.shiftKey && comControl(tecla)
  const gaveta = EM_ORDEM[Number(tecla) - 1]
  if (gaveta !== undefined) useMaoDoConstrutor.getState().abrir(gaveta)
  else if (tecla === 'escape') {
    // Sem nada para largar, Esc larga a ferramenta.
    if (!mao.esc()) useMapStore.getState().setActiveTool('select')
  } else if (tecla === 'enter') return mao.terminar()
  else if (tecla === 'backspace' && mao.voltarUmPonto()) return true
  else if (tecla === 'r' && (temEscolha() || useMaoDoConstrutor.getState().gaveta === 'predios')) mao.girar(evento.shiftKey ? -PASSO_DO_GIRO : PASSO_DO_GIRO)
  else if ((tecla === 'delete' || tecla === 'backspace') && temEscolha()) apagarOEscolhido()
  else return false
  return true
}

function comControl(tecla: string): boolean {
  if (tecla === 'd') duplicarOEscolhido()
  else if (tecla === 'c') return copiarOEscolhido()
  else if (tecla === 'x') {
    if (!copiarOEscolhido()) return false
    apagarOEscolhido()
  } else if (tecla === 'v' && useMaoDoConstrutor.getState().temCopia) useMaoDoConstrutor.getState().pedir({ tipo: 'colar' })
  else return false
  return true
}
