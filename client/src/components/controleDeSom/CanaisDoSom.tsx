import { useId } from 'react'
import type { SomId } from '../../lib/sons/receitas'
import { CANAIS_DE_SOM, type CanalDeSom } from '../../regras/canaisDeSom'
import { percentualDoVolume, useSomStore } from '../../stores/somStore'
import { SomIcon, SomMudoIcon } from '../icons'
import { BarraDeVolume } from './BarraDeVolume'
import './canaisDoSom.css'

/**
 * MÚSICA, EFEITOS E SALA (pedido do dono, 23/12/2026): os três sons do jogador, cada um com a barra e o liga/desliga
 * dele, embaixo do volume geral no popover do alto-falante. O que entra em cada um está em `regras/canaisDeSom.ts`. A
 * escolha é do aparelho (`somStore`) e o mestre não fica sabendo.
 */

const TEXTOS: Readonly<Record<CanalDeSom, { nome: string; oQueE: string }>> = {
  musica: { nome: 'Música ambiente', oQueE: 'O que fica tocando de fundo' },
  efeitos: { nome: 'Efeitos sonoros', oQueE: 'Golpes, dados, jogos e cenas' },
  sala: { nome: 'Efeitos de sala', oQueE: 'Chuva, portas e objetos' },
}

/** O que cada barra toca ao soltar: um som do próprio canal (o da música é o sino, a única nota afinada dos sons de clima). */
const AMOSTRA_DO_CANAL: Readonly<Record<CanalDeSom, SomId>> = { musica: 'item', efeitos: 'dado', sala: 'portaFecha' }

const ICONE = { size: 16, strokeWidth: 1.8 }

type TocarNoCanal = (id: SomId, canal: CanalDeSom) => unknown

function LinhaDoCanal({ canal, tocar }: { canal: CanalDeSom; tocar: TocarNoCanal }) {
  const { volume, ligado } = useSomStore((estado) => estado.canais[canal])
  const barraId = useId()
  const oQueEId = useId()
  const { nome, oQueE } = TEXTOS[canal]
  const percentual = percentualDoVolume(volume)
  const amostra = (): unknown => tocar(AMOSTRA_DO_CANAL[canal], canal)

  function alternar(): void {
    useSomStore.getState().alternarCanal(canal)
    // Ligar toca a amostra: o ouvido confirma que voltou.
    if (useSomStore.getState().canais[canal].ligado) amostra()
  }

  return (
    <div className="lb-som__canal" data-ligado={ligado}>
      <button type="button" className="lb-som__mudo" role="switch" aria-checked={ligado} aria-label={nome} aria-describedby={oQueEId} title={ligado ? `Desligar: ${nome}` : `Ligar: ${nome}`} onClick={alternar}>
        {ligado && percentual > 0 ? <SomIcon {...ICONE} /> : <SomMudoIcon {...ICONE} />}
      </button>
      <div className="lb-som__canal-textos">
        <label className="lb-som__canal-nome" htmlFor={barraId}>
          {nome}
        </label>
        {/* O leitor de tela já ouve o valor pela barra (`aria-valuetext`) e o desligado pelo botão. */}
        <span className="lb-som__valor" aria-hidden="true">
          {ligado ? `${percentual}%` : 'Desligado'}
        </span>
        <span id={oQueEId} className="lb-som__canal-o-que-e">
          {oQueE}
        </span>
      </div>
      <BarraDeVolume
        id={barraId}
        percentual={percentual}
        valorFalado={ligado ? `${percentual}%` : `${percentual}%, desligado`}
        aoMudar={(valor) => useSomStore.getState().setVolumeDoCanal(canal, valor / 100)}
        aoSoltar={amostra}
      />
    </div>
  )
}

export function CanaisDoSom({ tocar }: { tocar: TocarNoCanal }) {
  return (
    <div className="lb-som__canais">
      {CANAIS_DE_SOM.map((canal) => (
        <LinhaDoCanal key={canal} canal={canal} tocar={tocar} />
      ))}
    </div>
  )
}
