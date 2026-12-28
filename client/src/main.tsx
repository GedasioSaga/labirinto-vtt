// Sempre o primeiro import: liga os erros em arquivo antes de o resto da página carregar.
import './lib/ligarRegistroDeErros'
import './lib/ligarAnimacoes'
import { isTauri } from '@tauri-apps/api/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// O livro do Dragon Ball Tales só no app do mestre (a página do jogador não o carrega; caça 12/11, O7).
import './lib/dbt/livroDoApp'
import App from './App'
import { EditorErrorBoundary } from './components/EditorErrorBoundary'
import { guardarHabilidadeNoCatalogo, nomesDasHabilidadesNoCatalogo } from './components/habilidades/guardarNoCatalogo'
import { registrarGuardarNoCatalogo, registrarNomesNoCatalogo } from './components/habilidades/ponteDoCatalogo'
// Rework das condições (E7/E8): as criadas da pasta chegam aos seletores; o import registra (não depende de outra tela importar).
import './components/batalha/editor/pecas/condicoesDoApp'
import './components/batalha/editor/pecas/bestiarioDoApp'
// ROTINA DE NPC (R0.1): o relógio da vida, só no app do mestre; não liga enquanto nenhum mapa tem vida.
import { medidasDaVida, useVidaStore } from './stores/vidaStore'
import { MidiaDoMestre } from './components/MidiaDoMestre'
import { voltaDestaAbertura } from './doApp/aberturaDepoisDaVolta'
import { contarAUltimaVolta } from './doApp/voltarNoTempoDoApp'
import { instalarDicasDoPainel } from './lib/dicaDoPainel'
import { instalarEndireitarComAlt } from './lib/endireitarComAlt'
import { carregarPacoteDaPagina } from './lib/pacoteDeAnimacoes'
import { ligarAvisoDosPontos, pedirPonto } from './lib/pontos/pedirPonto'
import { registrarNaSonda } from './lib/sondaDeDesempenho'
import { iniciarNuvem } from './net/nuvem/nuvemNoApp'
import { useAdventureStore } from './stores/adventureStore'
import { useBatalhaStore } from './stores/batalhaStore'
import { useMapStore } from './stores/mapStore'
import { ligarPonteDasCondicoes } from './stores/ponteDasCondicoes'
import { useToastStore } from './stores/toastStore'
import { themeCss } from './theme'
import './main.css'

// Harness de desempenho (`client/desempenho/`): só no dev e no build `VITE_LAB_SONDA=1`.
registrarNaSonda('mapStore', useMapStore)
registrarNaSonda('adventureStore', useAdventureStore)
// MODO BATALHA (B5): o harness liga a batalha para medir o pan com a grade de batalha (`LAB_DES_BATALHA=1`).
registrarNaSonda('batalhaStore', useBatalhaStore)
// R0.3 da rotina de NPC: o spec de peso (`desempenho/peso-da-rotina.spec.ts`) dá o tiro e lê o tempo do tique.
registrarNaSonda('vidaStore', useVidaStore)
registrarNaSonda('medidasDaVida', medidasDaVida)

// Animações do pacote JÁ INSTALADO (baixado numa abertura anterior), antes do
// primeiro render: a galeria e o mapa já nascem com elas. Só no app — fora
// dele (Vite no navegador, jornadas e2e) não há pacote. A procura por pacote
// NOVO é da tela inicial (`screens/MainMenu.tsx`).
if (isTauri()) void carregarPacoteDaPagina()

// LOBBY (docs/planos/lobby-jogadores-2026-11-05.md §5.5-5.6): cada pasta já
// publicada liga o sincronizador na abertura, antes de o mestre mexer em
// qualquer ficha. Sem isso, a mudança feita antes de alguém abrir a aba do
// Lobby não entrava na fila e o acerto da reabertura a desfazia. Sem pasta
// publicada, só lê `<appData>/nuvem/campanhas.json` (que não existe) e para.
if (isTauri()) void iniciarNuvem()

// Os tokens de `theme.ts` viram custom properties aqui, antes do primeiro
// render, para `main.css` ter os `var(--lb-*)` já resolvidos no primeiro paint.
const themeStyle = document.createElement('style')
themeStyle.id = 'lb-theme'
themeStyle.textContent = themeCss()
document.head.prepend(themeStyle)

// A frase de cada controle do painel vira balão sob demanda: ligado antes do
// primeiro render, para a coluna já nascer sem as frases no fluxo.
instalarDicasDoPainel(document)

// Alt tocado endireita a linha selecionada (pedido 5). Também antes do primeiro
// render: dos ouvintes de captura da janela, o primeiro a ser ligado é o
// primeiro a ouvir, e nenhum outro esconde do detector a tecla ou o clique que
// fazem do Alt um modificador (Alt+arrastar, Alt+setas).
instalarEndireitarComAlt(window)

// CONDIÇÃO ÚNICA (Fase 3): o selo do One Piece e a condição do Dragon Ball
// acendem e apagam a pastilha de mesmo nome no token (`stores/ponteDasCondicoes.ts`).
ligarPonteDasCondicoes()

// "Guardar também no catálogo do livro" (rework das habilidades): só o app grava no catálogo do disco;
// a lista da ficha é a mesma do site, que não pode importar o Tauri (`components/habilidades/ponteDoCatalogo.ts`).
registrarGuardarNoCatalogo(guardarHabilidadeNoCatalogo)
// L5i (a): e lê os nomes do catálogo para o selo "também no catálogo" nas linhas da ficha.
registrarNomesNoCatalogo(nomesDasHabilidadesNoCatalogo)

// Arquivo solto fora de uma área que o aceite (hoje só a imagem do pino) não
// pode abrir na janela no lugar do app. O Tauri entrega o arrastar ao DOM
// (`dragDropEnabled: false`), então a trava fica aqui.
for (const tipo of ['dragover', 'drop'] as const) {
  window.addEventListener(tipo, (event) => {
    // Já tratado pela área que aceita: ela decide o cursor.
    if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'none'
  })
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <MidiaDoMestre>
      <EditorErrorBoundary>
        <App />
      </EditorErrorBoundary>
    </MidiaDoMestre>
  </StrictMode>,
)

// VOLTAR NO TEMPO (0.6.40): a campanha como ficou da última vez vira um ponto, com o que mudou fora do Salvar (as
// bibliotecas se gravam sozinhas). Depois do render e só um pedido: a primeira tela não espera. O aviso (sem espaço,
// teto) sai uma vez por sessão e pede uma ação do mestre, então fica até ele dispensar.
ligarAvisoDosPontos((texto) => useToastStore.getState().push('instrucao', texto))
pedirPonto('abrir')
// E, se o app acabou de reabrir por causa de uma volta, como ela terminou (o Rust conta uma vez só). Fica até ele dispensar:
// é a resposta do que ele pediu antes do reinício.
void contarAUltimaVolta(voltaDestaAbertura, (tipo, texto) => useToastStore.getState().push(tipo, texto, null))
