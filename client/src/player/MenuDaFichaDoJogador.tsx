import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { nomeDaAura, type AuraDaFicha } from '../lib/auras'
import { JEITOS_DE_ANDAR } from '../regras/movimento/jeito'
import { numeroDeCasas } from '../regras/movimento/rotulo'
import type { JeitoDeAndar, JeitoEspecial } from '../types/mapa/movimento'
import './menuDaFicha.css'

/** Distância, em px de tela, entre o ponto do toque e o canto do menu: ele abre ao lado do dedo, não por cima da ficha. */
const AFASTAMENTO_PX = 16
/** Tamanho do menu (o mesmo do CSS `.pp-pointmenu`), para virar de lado perto da borda. */
const LARGURA_PX = 192
/** Cada item (44 px e 2 px de folga), mais a margem e a borda do menu. */
const ALTURA_DO_ITEM_PX = 46
const ALTURA_DA_MOLDURA_PX = 8
/** A altura do voo que a jogadora escolhe, de casa em casa. */
const ALTURA_MAX_NO_MENU = 20

const MARGEM_DA_BORDA_PX = 8

/** O que cada jeito diz no menu dela. */
const ROTULO_DO_JEITO: Readonly<Record<JeitoDeAndar, string>> = { andar: 'Andar no chão', nadar: 'Nadar', voar: 'Voar', escalar: 'Escalar' }

/** Abre à direita/abaixo do ponto; sem espaço, vira para o outro lado; sem espaço dos dois, prende na margem. */
function inicioDoMenu(ponto: number, tamanho: number, janela: number): number {
  const depois = ponto + AFASTAMENTO_PX
  if (depois + tamanho <= janela - MARGEM_DA_BORDA_PX) return depois
  return Math.max(MARGEM_DA_BORDA_PX, ponto - AFASTAMENTO_PX - tamanho)
}

/** O mestre aceita uma troca do jeito a cada 300 ms (`TOKEN_JEITO_MIN_INTERVAL_MS`, no host) e desfaz a que vem antes; a folga é da rede. */
const ESPACO_ENTRE_TROCAS_MS = 450

interface MenuDaFichaDoJogadorProps {
  /** Onde o jogador clicou (botão direito) ou segurou, em px da janela. */
  screenX: number
  screenY: number
  /** A aura que o mestre deu à ficha dele, como está agora. Ausente = sem aura para ligar. */
  aura?: { atual: AuraDaFicha; aoTrocar: (ligada: boolean) => void }
  /** O JEITO DE ANDAR (22/12/2026, item 22), entre os que o mestre deixou. Ausente = só o mestre troca. */
  jeito?: { atual: JeitoDeAndar; altura: number; opcoes: readonly JeitoEspecial[]; aoTrocar: (jeito: JeitoDeAndar, altura?: number) => void }
  onClose: () => void
}

/**
 * AURA DA FICHA (pedido de 14/11/2026): o menu do botão direito, ou do toque
 * longo, na PRÓPRIA ficha do jogador. "Aura: ligada / desligada": qual aura é,
 * quem escolhe é o mestre; o jogador liga e desliga. E o jeito de andar (voar,
 * nadar, escalar), se o mestre deixou trocar; voando, a altura fica à mão. Só
 * abre em ficha que tem uma das duas coisas.
 *
 * Mesmo molde do menu do ponto (`PointActionMenu`, e as classes dele): o foco
 * entra no item, Escape fecha, e tocar fora fecha.
 */
export function MenuDaFichaDoJogador({ screenX, screenY, aura, jeito, onClose }: MenuDaFichaDoJogadorProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  /** A altura clicada que ainda não foi ao mestre: cliques seguidos somam na tela e saem num pedido só. */
  const [alturaNaMao, setAlturaNaMao] = useState<number | null>(null)
  const ultimaTroca = useRef(Number.NEGATIVE_INFINITY)
  const espera = useRef<number | undefined>(undefined)

  useEffect(() => {
    const menu = menuRef.current
    // No jeito de agora, como num menu de escolha; sem ele, no primeiro.
    const primeiro = menu?.querySelector<HTMLButtonElement>('[role="menuitemradio"][aria-checked="true"]') ?? menu?.querySelector<HTMLButtonElement>('[role^="menuitem"]')
    primeiro?.focus()
  }, [])

  // `pointerdown`, como nos menus do mestre: fecha antes de o toque acertar o que está por baixo.
  useEffect(() => {
    const fora = (event: PointerEvent) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      onClose()
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [onClose])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const itens = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const agora = itens.findIndex((item) => item === document.activeElement)
      const passo = event.key === 'ArrowDown' ? 1 : -1
      itens[(agora + passo + itens.length) % itens.length]?.focus()
      return
    }
    if (event.key !== 'Escape' && event.key !== 'Tab') return
    if (event.key === 'Escape') event.preventDefault()
    onClose()
  }

  /** Manda já, ou assim que o mestre aceitar outra. Só a última vale, e ela sai mesmo com o menu fechado. */
  const trocar = (novo: JeitoDeAndar, altura?: number) => {
    if (jeito === undefined) return
    window.clearTimeout(espera.current)
    const mandar = () => {
      ultimaTroca.current = performance.now()
      setAlturaNaMao(null)
      jeito.aoTrocar(novo, altura)
    }
    const falta = ultimaTroca.current + ESPACO_ENTRE_TROCAS_MS - performance.now()
    if (falta <= 0) return mandar()
    espera.current = window.setTimeout(mandar, falta)
    if (novo !== 'voar') onClose()
  }
  const alturaNaTela = alturaNaMao ?? jeito?.altura ?? 0
  const mudarAltura = (altura: number) => {
    setAlturaNaMao(altura)
    trocar('voar', altura)
  }

  const itensDeJeito = jeito === undefined ? [] : JEITOS_DE_ANDAR.filter((opcao) => opcao === 'andar' || opcao === jeito.atual || jeito.opcoes.includes(opcao))
  const voando = jeito?.atual === 'voar' && jeito.opcoes.includes('voar')
  const linhas = itensDeJeito.length + (voando ? 1 : 0) + (aura === undefined ? 0 : 1)
  const left = inicioDoMenu(screenX, LARGURA_PX, window.innerWidth)
  const top = inicioDoMenu(screenY, linhas * ALTURA_DO_ITEM_PX + ALTURA_DA_MOLDURA_PX, window.innerHeight)

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Minha ficha"
      className="pp-pointmenu pp-menudaficha"
      style={{ left: `${left}px`, top: `${top}px`, transformOrigin: `${screenX - left}px ${screenY - top}px` }}
      onKeyDown={onKeyDown}
      // O menu do navegador não abre por cima deste.
      onContextMenu={(event) => event.preventDefault()}
    >
      {jeito !== undefined &&
        itensDeJeito.map((opcao) => (
          <button
            key={opcao}
            type="button"
            role="menuitemradio"
            aria-checked={opcao === jeito.atual}
            className="pp-pointmenu__item"
            // O jeito que o mestre pôs e ela não pode ligar aparece marcado, sem clique que ligue de novo.
            onClick={() => (opcao === jeito.atual ? onClose() : trocar(opcao))}
          >
            {ROTULO_DO_JEITO[opcao]}
          </button>
        ))}
      {jeito !== undefined && voando && (
        <div className="pp-menudaficha__altura" role="group" aria-label="Altura do voo">
          <button type="button" role="menuitem" className="pp-menudaficha__passo" aria-label="Descer uma casa" disabled={alturaNaTela <= 1} onClick={() => mudarAltura(Math.max(1, Math.ceil(alturaNaTela) - 1))}>
            −
          </button>
          <output className="pp-menudaficha__casas" aria-live="polite">
            {`${numeroDeCasas(alturaNaTela)} ${alturaNaTela === 1 ? 'casa' : 'casas'}`}
          </output>
          <button type="button" role="menuitem" className="pp-menudaficha__passo" aria-label="Subir uma casa" disabled={alturaNaTela >= ALTURA_MAX_NO_MENU} onClick={() => mudarAltura(Math.min(ALTURA_MAX_NO_MENU, Math.floor(alturaNaTela) + 1))}>
            +
          </button>
        </div>
      )}
      {aura !== undefined && (
        <button type="button" role="menuitemcheckbox" aria-checked={aura.atual.ligada} title={nomeDaAura(aura.atual.tipo)} className="pp-pointmenu__item" onClick={() => aura.aoTrocar(!aura.atual.ligada)}>
          {aura.atual.ligada ? 'Aura: ligada' : 'Aura: desligada'}
        </button>
      )}
    </div>
  )
}
