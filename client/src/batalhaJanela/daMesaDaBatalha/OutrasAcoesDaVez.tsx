import { useId } from 'react'
import type { OutrasAcoesNoEspelho, TelaDoMenuDoMapa } from '../tipos'

/**
 * AS OUTRAS AÇÕES DA VEZ DO NPC NA MESA (corte da Fase 3 de `MesaDaBatalha.tsx`): Concentrar, Transformação, Passivas
 * e Usar item, além do golpe. O Concentrar sai daqui; as outras abrem o menu da vez sobre o mapa já na tela delas.
 */

/** "1 forma", "3 passivas". */
function contagem(quantos: number, um: string, varios: string): string {
  return `${quantos} ${quantos === 1 ? um : varios}`
}

interface BotaoDaOutraProps {
  nome: string
  /** A segunda linha: o estado (carga, forma ativa, quantos) ou o motivo de estar apagado. */
  detalhe: string
  motivo: string | null
  parado: boolean
  onEscolher: () => void
}

function BotaoDaOutra({ nome, detalhe, motivo, parado, onEscolher }: BotaoDaOutraProps) {
  return (
    <button type="button" className="mb-bt mb-outras__bt" disabled={parado || motivo !== null} onClick={onEscolher}>
      <span className="mb-outras__nome">{nome}</span>
      <small>{detalhe}</small>
    </button>
  )
}

interface OutrasAcoesProps {
  outras: OutrasAcoesNoEspelho
  ocupado: boolean
  desligado: boolean
  onConcentrar: () => void
  /** Abre o menu da vez sobre o mapa já na tela; `rotulo` vai na frase do status. */
  onAbrir: (tela: TelaDoMenuDoMapa, rotulo: string) => void
}

/**
 * Pedido do dono de 26/11/2026 (a mesa reduzida "sentindo falta do concentração, transformação e usar item"):
 * o Concentrar SEMPRE, com o mesmo pedido da tira do menu da vez; a Transformação, as Passivas e o Usar item só
 * quando a ficha tem, e abrem o menu da vez sobre o mapa já na tela deles (as mesmas telas e regras do menu
 * completo: a ação que a forma gasta, a troca da imagem, o custo da passiva, a mira do item).
 */
export function OutrasAcoesDaVez({ outras, ocupado, desligado, onConcentrar, onAbrir }: OutrasAcoesProps) {
  const tituloId = useId()
  const { concentrar, transformacao, passivas, itens } = outras
  const parado = ocupado || desligado
  const noMapa = (texto: string) => `${texto} · abre no mapa`
  return (
    <section className="mb-outras" aria-labelledby={tituloId}>
      <h3 className="mb-outras__tit" id={tituloId}>
        Outras ações
      </h3>
      <div className="mb-outras__lista">
        <BotaoDaOutra
          nome="Concentrar"
          detalhe={concentrar.motivo ?? (concentrar.carga > 0 ? `Carga ${concentrar.carga}` : 'Gasta a Simples: o próximo golpe sai ×1,5')}
          motivo={concentrar.motivo}
          parado={parado}
          onEscolher={onConcentrar}
        />
        {transformacao !== null && (
          <BotaoDaOutra
            nome="Transformação"
            detalhe={transformacao.motivo ?? noMapa(transformacao.ativa !== null ? `Ativa: ${transformacao.ativa}` : contagem(transformacao.quantas, 'forma', 'formas'))}
            motivo={transformacao.motivo}
            parado={parado}
            onEscolher={() => onAbrir('formas', 'A Transformação')}
          />
        )}
        {passivas !== null && (
          <BotaoDaOutra
            nome="Passivas"
            detalhe={passivas.motivo ?? noMapa(passivas.ativas > 0 ? contagem(passivas.ativas, 'ativa', 'ativas') : contagem(passivas.quantas, 'passiva', 'passivas'))}
            motivo={passivas.motivo}
            parado={parado}
            onEscolher={() => onAbrir('passivas', 'As Passivas')}
          />
        )}
        {itens !== null && (
          <BotaoDaOutra
            nome="Usar item"
            detalhe={itens.motivo ?? noMapa(contagem(itens.quantos, 'item', 'itens'))}
            motivo={itens.motivo}
            parado={parado}
            onEscolher={() => onAbrir('itens', 'Os itens')}
          />
        )}
      </div>
    </section>
  )
}
