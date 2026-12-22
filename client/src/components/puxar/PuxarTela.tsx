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
  /** A janela "Visão de jogador" está aberta: o mestre que testa sozinho puxa a tela dela, com ou sem a sala. */
  visaoAberta?: boolean
  /** `null` = não há tela para puxar. `emOutraCena`: os nomes de quem não foi puxado. */
  onPuxar: PuxarParaOPonto
}

/**
 * PUXAR A TELA (22/12/2026, item 36), a ficha do Livro › Mesa: o botão arma o clique no mapa, e a chave "Aproximar" com a
 * barra são a força. A força fica à mão com a sala fechada: é preferência do mestre, e dá para deixar pronta.
 */
export function PuxarTela({ salaAberta, visaoAberta = false, onPuxar }: PuxarTelaProps) {
  const haTela = salaAberta || visaoAberta
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_PUXADA)
  const { aproximar, casas, setAproximar, setCasas } = usePuxarTelaStore()

  // Fechou tudo com a escolha armada: o clique não levaria a tela de ninguém.
  useEffect(() => {
    if (!haTela) desarmarAPuxada()
  }, [haTela])

  return (
    <div className="lb-puxar">
      <Botao largo aria-pressed={armado} disabled={!haTela} onClick={() => (armado ? desarmarAPuxada() : armarAPuxada(onPuxar))}>
        Escolher o ponto no mapa
      </Botao>
      <p className="gr-nota">
        {haTela
          ? 'Leva a tela de quem está nesta cena até o ponto. Cada um pode voltar para onde estava olhando.'
          : 'Abre junto com a mesa online. Para testar sozinho, abra a Visão de jogador.'}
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
