/**
 * Um jogo de mesa já começado com a frase do Narrador por cima, sem rede: o `page.evaluate` importa este arquivo pelo
 * Vite e chama `porAFrase`. São a janela e a frase de verdade; quem joga até ali é o robô do jogo (ou o primeiro lance que vale).
 */
import { createRoot, type Root } from 'react-dom/client'
import { jogosDeMesa, type IdDoJogo } from '../../src/lib/jogosDeMesa'
import { JanelaDoJogoDeMesa } from '../../src/minigames/mesa/JanelaDoJogoDeMesa'
import type { JogoDeMesaEstadoMessage } from '../../src/net/protocoloDoJogoDeMesa'
import { NarracaoNaTela } from '../../src/player/narracao/NarracaoNaTela'
import { AJUSTES_DE_FABRICA } from '../../src/regras/narracao'

const NOMES = ['Bia', 'Caio', 'Duda', 'Enzo']
const SEMENTE = 7

/** Do jeito que chega pela rede: só JSON. */
const noFio = (x: unknown): ReturnType<typeof JSON.parse> => JSON.parse(JSON.stringify(x))

function mesaNoMeio(id: IdDoJogo, lugares: number, lances: number): JogoDeMesaEstadoMessage {
  const jogo = jogosDeMesa[id]
  let estado = jogo.comecar(lugares, SEMENTE)
  let sorte = SEMENTE
  const acaso = (): number => (sorte = (sorte * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < lances; i += 1) {
    const vez = jogo.vez(estado)
    if (vez === null) break
    const podem = jogo.lancesValidos(estado, vez)
    const qual = jogo.robo?.escolher(jogo.visaoDoLugar(estado, vez), podem, acaso) ?? 0
    const feito = jogo.jogar(estado, vez, podem[qual])
    if (!feito.ok) break
    estado = feito.estado
  }
  const vez = jogo.vez(estado)
  return { type: 'jogoDeMesa.estado', partida: 'p', jogo: id, versao: 1, lugar: 0, nomes: NOMES.slice(0, lugares), vez, visao: noFio(jogo.visaoDoLugar(estado, 0)), lances: noFio(jogo.lancesValidos(estado, 0)) }
}

let raiz: Root | null = null
const nada = (): void => undefined

export function porAFrase(id: IdDoJogo, lugares: number, lances: number, texto: string, letra: number): void {
  raiz?.unmount()
  document.body.innerHTML = '<div id="mesa-de-teste"></div>'
  const chao = document.getElementById('mesa-de-teste')
  if (chao === null) return
  const frase = { id: `${id}-${lugares}-${innerWidth}-${letra}`, texto, tela: { ...AJUSTES_DE_FABRICA, letra, som: 0 }, recebidaEm: performance.now() }
  raiz = createRoot(chao)
  raiz.render(
    <>
      <div className="pp-jogo-de-mesa">
        <JanelaDoJogoDeMesa estado={mesaNoMeio(id, lugares, lances)} onLance={nada} onDesistir={nada} onFechar={nada} chat={{ novas: 1, onAbrir: nada }} />
      </div>
      <NarracaoNaTela narracoes={[frase]} comJogo acoes={{ narracaoApareceu: nada, narracaoAcabou: nada }} />
    </>,
  )
}
