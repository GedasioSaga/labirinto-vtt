import { useEffect } from 'react'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { LIMITES_DAS_CASAS, usePuxarTelaStore } from '../../stores/puxarTelaStore'
import { Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import { armarAPuxada, desarmarAPuxada, DONO_DA_PUXADA, type PuxarParaOPonto } from './puxarNoMapa'
import './puxar.css'

export interface PuxarTelaProps {
  salaAberta: boolean
  /** `null` = a sala não está aberta. `emOutraCena`: os nomes de quem não foi puxado. */
  onPuxar: PuxarParaOPonto
}

/**
 * PUXAR A TELA (22/12/2026, item 36), a ficha do Livro › Mesa: o botão arma o clique no mapa, e a chave "Aproximar" com a
 * barra são a força. A força fica à mão com a sala fechada: é preferência do mestre, e dá para deixar pronta.
 */
export function PuxarTela({ salaAberta, onPuxar }: PuxarTelaProps) {
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_PUXADA)
  const { aproximar, casas, setAproximar, setCasas } = usePuxarTelaStore()

  // A sala fechou com a escolha armada: o clique não levaria a tela de ninguém.
  useEffect(() => {
    if (!salaAberta) desarmarAPuxada()
  }, [salaAberta])

  return (
    <div className="lb-puxar">
      <Botao largo aria-pressed={armado} disabled={!salaAberta} onClick={() => (armado ? desarmarAPuxada() : armarAPuxada(onPuxar))}>
        Escolher o ponto no mapa
      </Botao>
      <p className="gr-nota">
        {salaAberta ? 'Leva a tela de quem está nesta cena até o ponto. Cada um pode voltar para onde estava olhando.' : 'Abre junto com a mesa online.'}
      </p>
      <CampoLiga rotulo="Aproximar" ajuda="Desligado, cada um fica no zoom em que já está." ligado={aproximar} onChange={setAproximar} />
      <CampoFaixa
        rotulo="Quanto mostrar"
        valor={casas}
        onChange={setCasas}
        min={LIMITES_DAS_CASAS.minimo}
        max={LIMITES_DAS_CASAS.maximo}
        unidade="casas"
        desativado={!aproximar}
      />
    </div>
  )
}
