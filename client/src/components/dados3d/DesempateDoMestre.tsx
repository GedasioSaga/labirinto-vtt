/**
 * DADOS 3D, E9 (docs/design/dados-3d/PLANO.md; plano de encaixe tmp/dado-de-teste/plano.md seção 6, D-7): o desempate
 * de iniciativa rola na mesa 3D SÓ na tela do mestre. Sem efeito novo e sem fio: a tela olha o `turnos.d20` da cena
 * aberta e, quando o Ordenar ou o Iniciar grava números novos, rola os d20 dos empatados numa caixa no pé do mapa, com o
 * nome de cada um embaixo do número. O jogador nunca monta este componente e nunca recebe o número.
 * - Os números são os que o `ordenarPelaAgilidade` já sorteou; a mesa só encena. Semente pelo texto (D-1), sem crypto.
 * - Montado no App FORA do `batalhaNaCenaAberta`: o Iniciar cria a cena da batalha já com os d20 gravados, no mesmo
 *   instante em que o resto da batalha monta; quem nasce junto veria os números como "já estavam lá".
 * - Ao montar e ao trocar de cena, o que já está gravado conta como visto e não rola.
 * - A caixa é a do rolador livre (`.dados3d-rolagens`, E6): o mesmo lugar, a mesma entrada e saída. Decorativa
 *   (`aria-hidden`): a carta da ordem já anuncia "desempate d20 N". Toca o 'dado' uma vez por desempate.
 * C1: o corpo é o `DesempateNaMesa`, que também serve à Arena de testes (`arena/DesempateDaArena.tsx`): muda só a store
 * da batalha, de onde vêm os nomes e o lugar da caixa.
 */
import { useEffect, useRef, useState } from 'react'
import { sementeDoTexto } from '../../lib/dados3d/acaso'
import { corDoAtributo, type EstiloDoDado, type Rgb } from '../../lib/dados3d/estilos'
import type { CartaDaOrdem } from '../../lib/batalha/turnos'
import type { Personagem } from '../../lib/personagem'
import { tocarNoQuadro } from '../../lib/sons/sonsDoCombate'
import type { Token } from '../../types/map'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useBatalhaStore, type LojaDaBatalha } from '../../stores/batalhaStore'
import { useEstiloDoDado } from '../../stores/estiloDoDado'
import { useMapStore } from '../../stores/mapStore'
import { movimentoReduzido } from '../batalha/dadosDoMenu'
import { d20sNaOrdemDaFaixa, d20sNovosDoDesempate, type D20NaMesa } from '../batalha/desempateEmDados'
import { nomesNumerados } from '../batalha/nomesNumerados'
import { ROLAGEM_NA_MESA_MS } from './CamadaDeRolagens'
import { criarMesaDeDados, type MesaDeDados } from './mesaDeDados'

/** Sem batalha na cena: nenhum número gravado. */
const SEM_D20: Readonly<Record<string, number>> = {}
/** O nome da carta sem ficha no mapa e sem nome próprio (o mesmo da faixa "Vez de" do mestre). */
const NOME_SEM_FICHA = 'Ficha'
/** A cascata dos números no revelar, como a do rolador livre: 30 ms entre eles, a cascata inteira em até 180 ms. */
const PASSO_DA_CASCATA_MS = 30
const CASCATA_INTEIRA_MS = 180

function passoDaCascata(n: number): number {
  return n <= 1 ? 0 : Math.min(PASSO_DA_CASCATA_MS, CASCATA_INTEIRA_MS / (n - 1))
}

interface DesempateNaTela {
  /** Conta as rolagens: a resposta de uma rolagem cortada por outra não mexe na caixa da nova. */
  vez: number
  itens: readonly D20NaMesa[]
  estilo: EstiloDoDado
  /** O número já deitou: a conta mostra os d20. */
  pronto: boolean
}

interface Tocador {
  rolar(itens: readonly D20NaMesa[], semente: number): void
}

const corCss = (rgb: Rgb): string => `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`

/**
 * O nome que a carta da ordem mostra (`dadosDaFaixa`): o da ficha (com número se repete), o da carta, o do personagem.
 * `fichas` e `personagens` são os da tela que monta a faixa: o mapa e a aventura (mestre) ou a luta da Arena.
 */
export function nomeDaCartaNaFaixa(carta: CartaDaOrdem, fichas: readonly Token[], personagens: readonly Personagem[]): string {
  const ficha = fichas.find((candidata) => candidata.id === carta.tokenId)
  const rotulo = ficha?.name.trim() ? nomesNumerados(fichas.map((cada) => ({ id: cada.id, nome: cada.name }))).get(carta.tokenId) : undefined
  const personagem = carta.personagemId === null ? undefined : personagens.find((candidato) => candidato.id === carta.personagemId)
  return rotulo || carta.nome?.trim() || personagem?.nome || NOME_SEM_FICHA
}

/** O nome na faixa do mapa do mestre: as fichas do mapa aberto e os personagens da aventura. */
function nomeNoMapaDoMestre(carta: CartaDaOrdem): string {
  return nomeDaCartaNaFaixa(carta, useMapStore.getState().map.tokens, personagensAtivos(useAdventureStore.getState()))
}

/** As classes de posição da caixa: no meio do mapa livre do mestre (E9) ou por cima da tela da luta da Arena (C1). */
const CLASSES_DO_LUGAR = {
  mestre: 'dados3d-rolagens--mestre dados3d-rolagens--desempate',
  arena: 'dados3d-rolagens--desempate dados3d-rolagens--arena',
} as const satisfies Record<string, string>

export interface DesempateNaMesaProps {
  /** A store da batalha onde o Ordenar e o Iniciar (ou o "Começar o teste" da Arena) gravam `turnos.d20`. Fixa enquanto montado. */
  loja: LojaDaBatalha
  sceneKey: string
  /** O nome embaixo de cada número, o mesmo da carta da ordem daquela tela; lido quando rola. */
  nomeDaCarta: (carta: CartaDaOrdem) => string
  lugar: keyof typeof CLASSES_DO_LUGAR
}

export function DesempateDoMestre({ sceneKey }: { sceneKey: string }) {
  return <DesempateNaMesa loja={useBatalhaStore} sceneKey={sceneKey} nomeDaCarta={nomeNoMapaDoMestre} lugar="mestre" />
}

export function DesempateNaMesa({ loja, sceneKey, nomeDaCarta, lugar }: DesempateNaMesaProps) {
  const d20 = loja((state) => (Object.hasOwn(state.cenas, sceneKey) ? state.cenas[sceneKey]?.turnos.d20 : undefined)) ?? SEM_D20
  const raizRef = useRef<HTMLDivElement | null>(null)
  const palcoRef = useRef<HTMLDivElement | null>(null)
  const tocadorRef = useRef<Tocador | null>(null)
  /** O último `turnos.d20` visto e de que cena; null = ainda não montou. */
  const vistoRef = useRef<{ sceneKey: string; d20: Readonly<Record<string, number>> } | null>(null)
  const [naTela, setNaTela] = useState<DesempateNaTela | null>(null)
  const [visivel, setVisivel] = useState(false)

  // A mesa nasce no 1º desempate e fica até desmontar; o quadro a quadro é dela (canvas). O React renderiza três vezes por
  // desempate. Correções: sem desempate, nenhuma mesa escondida na página (a Arena e o mestre não pagam o canvas à toa).
  useEffect(() => {
    const palco = palcoRef.current
    if (palco === null) return
    let mesa: MesaDeDados | null = null
    let viva = true
    let vezAtual = 0
    let saida: ReturnType<typeof setTimeout> | null = null

    tocadorRef.current = {
      rolar(itens, semente) {
        vezAtual += 1
        const vez = vezAtual
        if (saida !== null) clearTimeout(saida)
        saida = null
        // D-6: sem atributo, a cor do estilo C é a do nome; aqui, de quem ganhou o desempate (o primeiro da faixa).
        const cor = corDoAtributo(itens[0]?.nome ?? NOME_SEM_FICHA)
        raizRef.current?.style.setProperty('--dados3d-cor', corCss(cor.base))
        const estilo = useEstiloDoDado.getState().estilo
        setNaTela({ vez, itens, estilo, pronto: false })
        setVisivel(true)
        tocarNoQuadro('dado')
        const acabou = () => {
          if (!viva || vez !== vezAtual) return
          saida = setTimeout(() => {
            saida = null
            setVisivel(false)
          }, ROLAGEM_NA_MESA_MS)
        }
        mesa ??= criarMesaDeDados(palco, { reduzido: movimentoReduzido })
        const rolagem = mesa.rolar({
          dados: itens.map((item) => ({ lados: 20, valor: item.d20 })),
          semente,
          modo: 'livre',
          estilo,
          cor,
          aoRevelar: () => {
            if (viva) setNaTela((agora) => (agora !== null && agora.vez === vez ? { ...agora, pronto: true } : agora))
          },
        })
        void rolagem.then(acabou, acabou)
      },
    }
    return () => {
      viva = false
      tocadorRef.current = null
      if (saida !== null) clearTimeout(saida)
      mesa?.parar()
    }
  }, [])

  useEffect(() => {
    const antes = vistoRef.current
    vistoRef.current = { sceneKey, d20 }
    // Ao montar e ao trocar de cena, o que está gravado já tinha rolado.
    if (antes === null || antes.sceneKey !== sceneKey) return
    const novos = d20sNovosDoDesempate(antes.d20, d20)
    if (novos.length === 0) return
    const cartas = loja.getState().cenas[sceneKey]?.turnos.cartas ?? []
    const itens = d20sNaOrdemDaFaixa(novos, cartas, nomeDaCarta)
    if (itens.length === 0) return
    const semente = sementeDoTexto(`${sceneKey}:${itens.map((item) => `${item.cartaId}=${item.d20}`).join(',')}`)
    // Numa tarefa própria: o clique do Iniciar já monta a batalha inteira, e a mesa não soma o preço dela ao dele.
    const adiada = setTimeout(() => tocadorRef.current?.rolar(itens, semente), 0)
    return () => clearTimeout(adiada)
    // `loja` e `nomeDaCarta` são fixos enquanto montado (os dois lugares passam constantes do módulo).
  }, [sceneKey, d20])

  return (
    <div
      ref={raizRef}
      className={`dados3d-rolagens ${CLASSES_DO_LUGAR[lugar]}`}
      data-visivel={visivel ? '1' : undefined}
      data-fase={naTela === null ? undefined : naTela.pronto ? 'pronto' : 'rolando'}
      data-estilo={naTela?.estilo}
      aria-hidden="true"
    >
      {naTela !== null && (
        <p className="dados3d-rolagens__cabeca">
          <span className="dados3d-rolagens__quem">Desempate</span>
          <span className="dados3d-rolagens__expr">1d20 cada</span>
        </p>
      )}
      <div ref={palcoRef} className="dados3d-rolagens__palco" />
      {naTela !== null && (
        <p key={naTela.vez} className="dados3d-rolagens__conta">
          <span className="dados3d-rolagens__valores">
            {naTela.itens.map((item, i) => (
              <span key={item.cartaId} className="dados3d-rolagens__valor" data-carta={item.cartaId}>
                <b style={{ animationDelay: `${Math.round(i * passoDaCascata(naTela.itens.length))}ms` }}>{naTela.pronto ? item.d20 : '?'}</b>
                <small>{item.nome}</small>
              </span>
            ))}
          </span>
        </p>
      )}
    </div>
  )
}
