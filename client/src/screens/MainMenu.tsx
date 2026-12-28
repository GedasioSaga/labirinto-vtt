import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AvisoDeAtualizacao, BotaoProcurarAtualizacao, useAtualizacaoDoApp } from '../components/AvisoDeAtualizacao'
import { AvisoDeMovimento } from '../components/animacoes/AvisoDeMovimento'
import { useProcuraDeAnimacoes, useProcuraDeAnimacoesNaAbertura } from '../components/ProcurarAnimacoes'
import { memoriaDaAbertura, portaDoTauri, type MemoriaDaAbertura, type PortaDoAtualizador } from '../lib/atualizacao'
import { memoriaDaProcuraDeAnimacoes, portaDoPacoteNoApp, type MemoriaDaProcuraDeAnimacoes, type PortaDoPacote } from '../lib/pacoteDeAnimacoes'
import { FEATURES, type FeatureFlags } from '../lib/features'
import { alternarPreparoNestePc, ehAtalhoDoPreparo, preparoDesligadoNestePc, preparoLigadoNestePc } from '../lib/preparo/chave'
import { useToastStore } from '../stores/toastStore'
import { HomeMaze } from './HomeMaze'
import { useLampGlow } from './useLampGlow'
import './MainMenu.css'

/** Trabalho não salvo que o salvamento automático guardou antes de o app fechar. */
export interface RecoveryOffer {
  mapName: string
  /** Hora da cópia já escrita para o mestre ("hoje às 14:05"). */
  savedAtLabel: string
  onRecover: () => void
  /** Esconde a oferta nesta abertura do app; a cópia continua no disco. */
  onDismiss: () => void
  /**
   * Apaga a cópia de vez (quem chama confirma antes). A oferta não some mais
   * sozinha ao abrir outro mapa, então o mestre precisa de um jeito de dizer
   * "não quero esta". Ausente = sem o botão.
   */
  onDiscard?: () => void
}

interface MainMenuProps {
  onCreate: () => void
  onLoad: () => void
  onOptions: () => void
  onRoleplay: () => void
  /**
   * Porta "Prelúdio" (preparação de sessão), entre Roleplay e Livros. Ausente =
   * sem a porta; presente, ela só aparece com a chave `preparo` ligada no app ou
   * neste PC (Ctrl+Alt+P aqui na tela inicial liga e desliga).
   */
  onPreludio?: () => void
  /** Porta "04 · Livros de regras" (o mundo do livro, M1). Ausente = sem a porta. */
  onLivros?: () => void
  /** Default `FEATURES`; o teste passa outro valor para provar o estado religado. */
  flags?: Readonly<FeatureFlags>
  /** Cópia de recuperação de uma abertura que fechou sem salvar; ausente = nada a oferecer. */
  recovery?: RecoveryOffer | null
  /** Default o updater do Tauri; o teste passa uma porta falsa. */
  atualizador?: PortaDoAtualizador
  /** Default a memória do processo; o teste passa uma nova para começar do zero. */
  memoriaDaAtualizacao?: MemoriaDaAbertura
  /** Default o pacote de animações do app (Rust); o teste passa uma porta falsa. */
  pacoteDeAnimacoes?: PortaDoPacote
  /** Default a memória do processo da procura de animações. */
  memoriaDasAnimacoes?: MemoriaDaProcuraDeAnimacoes
}

interface HomeDoorProps {
  title: string
  description: string
  badge?: string
  /** Classe extra; a de Criar Mapas leva o view-transition-name que vira o formulário. */
  className?: string
  onClick: () => void
}

/**
 * Uma "porta" da tela inicial. O número (01, 02…) vem de um contador CSS e a
 * seta é SVG: nada disso entra no `textContent`, então o nome do botão começa
 * pelo título — é por ele que os testes e o leitor de tela acham a porta.
 */
function HomeDoor({ title, description, badge, className, onClick }: HomeDoorProps) {
  return (
    <button type="button" className={className ? `lb-home__door ${className}` : 'lb-home__door'} onClick={onClick}>
      <span className="lb-home__door-body">
        <span className="lb-home__door-title">
          <span className="lb-menucard__title">{title}</span>
          {badge && <span className="lb-home__badge">{badge}</span>}
        </span>
        <span className="lb-home__door-desc">{description}</span>
      </span>
      <svg className="lb-home__door-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" />
      </svg>
    </button>
  )
}

/**
 * ↑/↓ andam entre as portas (com volta no fim), como numa lista de menu.
 * Ouvido na tela inteira: ao abrir, o foco está no título, fora das portas.
 */
function moveFocusBetweenDoors(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const doors = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.lb-home__door'))
  const current = doors.indexOf(document.activeElement as HTMLButtonElement)
  const delta = event.key === 'ArrowDown' ? 1 : -1
  const next = current === -1 ? 0 : (current + delta + doors.length) % doors.length
  doors[next]?.focus()
  event.preventDefault()
}

/**
 * Raiz da navegação: a tela inicial. Título grande, as portas do app (Opções
 * só com `flags.optionsScreen`) e, quando houver, a oferta de recuperar o
 * trabalho não salvo. À direita, um labirinto que se desenha na abertura sob
 * um halo de lampião que segue o mouse.
 */
export function MainMenu({
  onCreate,
  onLoad,
  onOptions,
  onRoleplay,
  onPreludio,
  onLivros,
  flags = FEATURES,
  recovery,
  atualizador = portaDoTauri,
  memoriaDaAtualizacao = memoriaDaAbertura,
  pacoteDeAnimacoes = portaDoPacoteNoApp,
  memoriaDasAnimacoes = memoriaDaProcuraDeAnimacoes,
}: MainMenuProps) {
  // Procurar atualização só aqui, na tela inicial: dentro do editor ou da
  // mesa a pergunta atrapalharia. Sala aberta (voltar ao menu não a fecha) é
  // conferida no Rust antes de qualquer aviso.
  const atualizacao = useAtualizacaoDoApp(atualizador, memoriaDaAtualizacao)
  // Pacote de animações: junto, uma vez por abertura, em silêncio salvo
  // animação nova (aviso). O botão "Procurar atualizações" procura as duas.
  useProcuraDeAnimacoesNaAbertura(pacoteDeAnimacoes, memoriaDasAnimacoes)
  const animacoes = useProcuraDeAnimacoes(pacoteDeAnimacoes)
  const stageRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  useLampGlow(stageRef, glowRef)

  // Abre com a primeira porta em foco (qualidade de vida, 26/11/2026): o rodapé
  // promete "Enter entra", e com o foco no título o Enter não fazia nada.
  useEffect(() => {
    stageRef.current?.querySelector<HTMLButtonElement>('.lb-home__door')?.focus()
  }, [])

  // PRELÚDIO escondido: Ctrl+Alt+P liga e desliga a porta só neste PC. Ouvido
  // na janela, e não no `.lb-home`, para valer com o foco em qualquer lugar.
  const [preludioNestePc, setPreludioNestePc] = useState(preparoLigadoNestePc)
  const temPreludio = onPreludio !== undefined
  const trocarOPreludio = () => {
    const ligado = alternarPreparoNestePc()
    setPreludioNestePc(ligado)
    useToastStore.getState().push('info', ligado ? 'Prelúdio ligado neste PC. Ctrl+Alt+P desliga.' : 'Prelúdio desligado neste PC. Ctrl+Alt+P liga de novo.')
  }
  useEffect(() => {
    if (!temPreludio) return
    const aoTeclar = (evento: WindowEventMap['keydown']) => {
      if (!ehAtalhoDoPreparo(evento)) return
      evento.preventDefault()
      trocarOPreludio()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [temPreludio])

  // Sem os outros tipos, "Criar Mapas" cria direto um Dungeon Map: a linha
  // de apoio diz o que ele é, em vez de prometer isométrico e mundo.
  const createDescription = flags.otherMapTypes ? 'Dungeon, isométrico ou mundo' : 'Planta em grade, paredes, portas e tokens'
  return (
    <div className="lb-home" ref={stageRef} onKeyDown={moveFocusBetweenDoors}>
      <div className="lb-home__grid" aria-hidden="true" />
      <div className="lb-home__glow" ref={glowRef} aria-hidden="true" />
      <div className="lb-home__vignette" aria-hidden="true" />

      <main className="lb-home__stage">
        <section className="lb-home__intro">
          <header className="lb-home__brand">
            <p className="lb-home__eyebrow">Mesa de mapas</p>
            <h1 className="lb-home__title">
              Labirinto
            </h1>
            <p className="lb-home__tagline">
              Desenhe a masmorra. Conduza a mesa.
              <br />
              Seus jogadores só veem o que a luz alcança.
            </p>
          </header>

          {recovery && (
            // Aviso na própria tela, não modal: o menu continua clicável e o
            // mestre decide quando quiser.
            <section className="lb-recovery lb-home__recovery" aria-labelledby="lb-recovery-title">
              <div className="lb-recovery__body">
                <h2 id="lb-recovery-title" className="lb-recovery__title">
                  Trabalho não salvo
                </h2>
                <p className="lb-recovery__text">
                  O app fechou sem salvar <strong>{recovery.mapName}</strong>. Há uma cópia de recuperação de {recovery.savedAtLabel}.
                </p>
              </div>
              <div className="lb-recovery__actions">
                <button type="button" className="lb-btn lb-btn--primary" onClick={recovery.onRecover}>
                  Recuperar mapa
                </button>
                <button type="button" className="lb-btn lb-btn--ghost" onClick={recovery.onDismiss}>
                  Agora não
                </button>
                {recovery.onDiscard && (
                  <button type="button" className="lb-btn lb-btn--ghost" onClick={recovery.onDiscard}>
                    Descartar cópia
                  </button>
                )}
              </div>
            </section>
          )}

          <AvisoDeAtualizacao atualizacao={atualizacao} />
          <AvisoDeMovimento botoes={['lb-btn lb-btn--primary', 'lb-btn lb-btn--ghost']} trocarDepois="em Configurações do mapa, na parte Animações" />

          <nav className="lb-home__doors" aria-label="Começar">
            <HomeDoor title="Criar Mapas" description={createDescription} className="lb-home__door--novo-mapa" onClick={onCreate} />
            <HomeDoor title="Carregar Mapa existente" description="Continuar de onde parou" onClick={onLoad} />
            <HomeDoor title="Roleplay" description="Mesa narrativa, sem mapa" badge="Em construção" onClick={onRoleplay} />
            {onPreludio !== undefined && (flags.preparo || preludioNestePc) && (
              <HomeDoor title="Prelúdio" description="Roteiro, enciclopédia e segredos da campanha" onClick={onPreludio} />
            )}
            {onLivros !== undefined && <HomeDoor title="Livros de regras" description="Fichas, NPCs de combate e itens de cada sistema" onClick={onLivros} />}
            {flags.optionsScreen && <HomeDoor title="Opções" description="Conexão, personagens, cenário" onClick={onOptions} />}
          </nav>

          {temPreludio && !flags.preparo && !preludioNestePc && preparoDesligadoNestePc() && (
            <p className="lb-home__preludio-desligado">
              Prelúdio desligado neste PC.
              <button type="button" className="lb-btn lb-btn--ghost" title="Ctrl+Alt+P" onClick={trocarOPreludio}>
                Ligar
              </button>
            </p>
          )}
          <BotaoProcurarAtualizacao atualizacao={atualizacao} animacoes={animacoes} />
        </section>

        <div className="lb-home__art">
          <HomeMaze />
        </div>
      </main>

      <p className="lb-home__foot" aria-hidden="true">
        <kbd>↑</kbd>
        <kbd>↓</kbd> escolhe a porta · <kbd>Enter</kbd> entra
      </p>
    </div>
  )
}
