/**
 * DADOS 3D, o rolador livre da sala (E6 do plano, tmp/dado-de-teste/plano.md seção 5): cada rolagem que CHEGA (id que
 * esta tela ainda não viu) rola na mesa 3D numa caixa no pé do mapa, com quem rolou, a fórmula e a conta embaixo. Ao
 * montar, as rolagens que já estão na lista contam como vistas e não rolam (como o `ultimoSeq` do EfeitosDaBatalha).
 * - Os valores são os que o host mandou (`results`); a mesa só encena. Semente = `sementeDoTexto(id)` (D-1): o mestre e
 *   o jogador veem o MESMO arremesso.
 * - Até 12 corpos na mesa (o d100 conta 2); o resto vira "+N" na conta, que soma todos.
 * - Rolagem nova durante outra: a de agora pula para o fim (0,16 s) e a nova começa logo depois.
 * - Não toca som: o 'dado' já toca na chegada (lib/sons/sonsDoMestre.ts, player/quandoTocarSom.ts).
 * - Decorativa (`aria-hidden`) e sem clique: a lista de rolagens (`DiceFeed`, role="log") já anuncia o resultado, e o
 *   mapa, a lista e o painel embaixo continuam clicáveis.
 */
import { useEffect, useRef, useState } from 'react'
import { formatDiceExpression, formatDiceTotal, ladosDeCadaDado, rollerLabel, sinalDeCadaDado, type HostDiceRoll } from '../../lib/dice'
import { sementeDoTexto } from '../../lib/dados3d/acaso'
import { corDoAtributo, type EstiloDoDado, type Rgb } from '../../lib/dados3d/estilos'
import { planoDaRolagemLivre, type PlanoDaRolagemLivre } from '../../lib/dados3d/rolagemLivre'
import { useEstiloDoDado } from '../../stores/estiloDoDado'
import { movimentoReduzido } from '../batalha/dadosDoMenu'
import { criarMesaDeDados } from './mesaDeDados'

/** Depois de assentar, quanto a rolagem fica à vista antes de sair: dá para ler a conta sem a caixa morar no mapa. */
export const ROLAGEM_NA_MESA_MS = 2200
/** A cascata dos valores no revelar: 30 ms entre eles, mas inteira em até 180 ms (protótipo dados-3d.html:1983). */
const PASSO_DA_CASCATA_MS = 30
const CASCATA_INTEIRA_MS = 180
/** A soma entra logo depois do último valor. */
const ATRASO_DA_SOMA_MS = 60
/** O menos tipográfico, o mesmo de lib/dice.ts. */
const MENOS = '−'

interface CamadaDeRolagensProps {
  /** As rolagens da mesa, da mais antiga à mais nova (no mestre, a escondida também, marcada). */
  rolls: readonly HostDiceRoll[]
  /** A, B ou C fixo; sem ele, a preferência deste aparelho (`stores/estiloDoDado.ts`), lida quando cada rolagem começa. */
  estilo?: EstiloDoDado
  /** Onde a caixa mora na tela: 'mestre' (acima da barra do pé) ou 'jogador' (no meio da faixa livre do mapa). */
  tela: 'mestre' | 'jogador'
}

interface RolagemNaTela {
  roll: HostDiceRoll
  plano: PlanoDaRolagemLivre
  estilo: EstiloDoDado
  /** O número já deitou: a conta mostra os valores e a soma. */
  pronto: boolean
}

/** Quem a camada avisa quando chega rolagem nova (vive enquanto a mesa vive). */
interface Tocador {
  chegaram(novas: readonly HostDiceRoll[]): void
}

const corCss = (rgb: Rgb): string => `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`

/** O passo da cascata para `n` itens: 30 ms, encurtado para a cascata inteira caber em 180 ms. */
function passoDaCascata(n: number): number {
  return n <= 1 ? 0 : Math.min(PASSO_DA_CASCATA_MS, CASCATA_INTEIRA_MS / (n - 1))
}

export function CamadaDeRolagens({ rolls, estilo, tela }: CamadaDeRolagensProps) {
  const raizRef = useRef<HTMLDivElement | null>(null)
  const palcoRef = useRef<HTMLDivElement | null>(null)
  const tocadorRef = useRef<Tocador | null>(null)
  /** Os ids já vistos nesta tela; null = ainda não montou (as que estão na lista ao montar não rolam). */
  const vistosRef = useRef<ReadonlySet<string> | null>(null)
  const estiloRef = useRef(estilo)
  const [naTela, setNaTela] = useState<RolagemNaTela | null>(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    estiloRef.current = estilo
  }, [estilo])

  // A mesa nasce uma vez e a fila vive dentro deste efeito: o quadro a quadro é da mesa (canvas), e o React só
  // renderiza três vezes por rolagem (chegou, revelou, saiu).
  useEffect(() => {
    const palco = palcoRef.current
    if (palco === null) return
    const mesa = criarMesaDeDados(palco, { reduzido: movimentoReduzido })
    const fila: HostDiceRoll[] = []
    let tocando = false
    let viva = true
    let saida: ReturnType<typeof setTimeout> | null = null

    function terminou(): void {
      if (!viva) return
      if (fila.length > 0) {
        tocarProxima()
        return
      }
      tocando = false
      saida = setTimeout(() => {
        saida = null
        setVisivel(false)
      }, ROLAGEM_NA_MESA_MS)
    }

    function tocarProxima(): void {
      const roll = fila.shift()
      if (roll === undefined) {
        tocando = false
        return
      }
      let plano: PlanoDaRolagemLivre
      try {
        plano = planoDaRolagemLivre(roll.results, ladosDeCadaDado(roll), sinalDeCadaDado(roll))
      } catch {
        // Face fora do dado: o host e o leitor do fio já recusam; aqui só não trava a fila por causa dela.
        tocarProxima()
        return
      }
      tocando = true
      if (saida !== null) clearTimeout(saida)
      saida = null
      const cor = corDoAtributo(rollerLabel(roll))
      raizRef.current?.style.setProperty('--dados3d-cor', corCss(cor.base))
      // E7: o botão "Dado: Papel" troca a preferência; a rolagem que começa agora já sai no estilo escolhido.
      const estiloDaRolagem = estiloRef.current ?? useEstiloDoDado.getState().estilo
      setNaTela({ roll, plano, estilo: estiloDaRolagem, pronto: false })
      setVisivel(true)
      const rolagem = mesa.rolar({
        dados: plano.dados,
        semente: sementeDoTexto(roll.id),
        modo: 'livre',
        estilo: estiloDaRolagem,
        cor,
        aoRevelar: () => {
          if (viva) setNaTela((agora) => (agora !== null && agora.roll.id === roll.id ? { ...agora, pronto: true } : agora))
        },
      })
      // Mais rolagens esperando: esta só passa pelo fim, para a fila não atrasar a mesa.
      if (fila.length > 0) mesa.pular()
      void rolagem.then(terminou, terminou)
    }

    tocadorRef.current = {
      chegaram(novas) {
        fila.push(...novas)
        if (tocando) mesa.pular()
        else tocarProxima()
      },
    }
    return () => {
      viva = false
      tocadorRef.current = null
      if (saida !== null) clearTimeout(saida)
      mesa.parar()
    }
  }, [])

  useEffect(() => {
    const antes = vistosRef.current
    vistosRef.current = new Set(rolls.map((roll) => roll.id))
    if (antes === null) return
    const novas = rolls.filter((roll) => !antes.has(roll.id))
    if (novas.length > 0) tocadorRef.current?.chegaram(novas)
  }, [rolls])

  return (
    <div
      ref={raizRef}
      className={`dados3d-rolagens dados3d-rolagens--${tela}`}
      data-visivel={visivel ? '1' : undefined}
      data-fase={naTela === null ? undefined : naTela.pronto ? 'pronto' : 'rolando'}
      data-estilo={naTela?.estilo}
      data-rolagem={naTela?.roll.id}
      aria-hidden="true"
    >
      {naTela !== null && (
        <p className="dados3d-rolagens__cabeca">
          <span className="dados3d-rolagens__quem">{rollerLabel(naTela.roll)}</span>
          <span className="dados3d-rolagens__expr">{formatDiceExpression(naTela.roll)}</span>
          {naTela.roll.hidden === true && <span className="dados3d-rolagens__escondido">escondido</span>}
          {naTela.roll.soMestre === true && <span className="dados3d-rolagens__escondido">só para o mestre</span>}
        </p>
      )}
      <div ref={palcoRef} className="dados3d-rolagens__palco" />
      {naTela !== null && <ContaDaRolagem key={naTela.roll.id} rolagem={naTela} />}
    </div>
  )
}

/** A conta embaixo da mesa: um valor por dado visível, "+N" dos que ficaram fora, o modificador e a soma. */
function ContaDaRolagem({ rolagem }: { rolagem: RolagemNaTela }) {
  const { roll, plano, pronto } = rolagem
  const itens = plano.visiveis.length + (plano.mais === null ? 0 : 1)
  const passo = passoDaCascata(itens)
  const atraso = (i: number) => ({ animationDelay: `${Math.round(i * passo)}ms` })
  return (
    <p className="dados3d-rolagens__conta">
      {/* Os valores quebram linha entre eles; a soma fica inteira à direita, no meio da altura. */}
      <span className="dados3d-rolagens__valores">
        {plano.visiveis.map((dado, i) => (
          <span key={i} className="dados3d-rolagens__valor">
            <b style={atraso(i)}>{pronto ? dado.texto : '?'}</b>
            {pronto && dado.detalhe !== '' && <small>{dado.detalhe}</small>}
          </span>
        ))}
        {plano.mais !== null && (
          <span className="dados3d-rolagens__valor dados3d-rolagens__valor--mais">
            <b style={atraso(plano.visiveis.length)}>+{plano.mais.quantos}</b>
            <small>{pronto ? `soma ${formatDiceTotal(plano.mais.soma)}` : 'fora da mesa'}</small>
          </span>
        )}
        {roll.modifier !== 0 && (
          <span className="dados3d-rolagens__op">
            {roll.modifier > 0 ? '+' : MENOS} {Math.abs(roll.modifier)}
          </span>
        )}
      </span>
      <span className="dados3d-rolagens__soma">
        <span className="dados3d-rolagens__op">=</span>
        <b className="dados3d-rolagens__total" style={{ animationDelay: `${Math.round(Math.max(0, itens - 1) * passo + ATRASO_DA_SOMA_MS)}ms` }}>
          {pronto ? formatDiceTotal(roll.total) : '?'}
        </b>
      </span>
    </p>
  )
}
