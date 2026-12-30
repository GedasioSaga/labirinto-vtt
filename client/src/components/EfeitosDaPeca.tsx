import { CampoFaixa } from './grimorio/CampoFaixa'
import { CampoLiga } from './grimorio/CampoLiga'
import { efeitosEmVigor, faixaDoEfeito, type EfeitoEmVigor, type MudancaDosEfeitos } from '../lib/mobilia/efeitosDaPeca'
import { tresQuartosAtivo } from '../lib/mobilia/vistaTresQuartos'
import { useMapStore } from '../stores/mapStore'
import type { NomeDoEfeito, Prop } from '../types/mapa/objetos'

const POR_CENTO = 100

/** O nome da barra de cada efeito. */
const ROTULO_DA_BARRA: Readonly<Record<NomeDoEfeito, string>> = {
  giro: 'Velocidade', fornalha: 'Força do fogo', vapor: 'Força do vapor', fumaca: 'Força da fumaça', faisca: 'Força das faíscas', janela: 'Força da luz', bandeira: 'Força do vento', balanco: 'Força do balanço', agua: 'Força da água', nuvem: 'Opacidade', fogo: 'Força do fogo',
}

const SENTIDOS = [{ nome: 'Horário', aoContrario: false }, { nome: 'Anti-horário', aoContrario: true }] as const

interface EfeitosDaPecaProps {
  prop: Prop
  /** Só o que mudou; um arrasto na barra é um passo do Ctrl+Z. */
  onMudar: (mudanca: MudancaDosEfeitos) => void
  /** A peça é o corpo de um veículo: os efeitos que só acontecem no ar entram também. */
  noVeiculo?: boolean
}

/** OS EFEITOS DA MÁQUINA na ficha do objeto (29/12/2026, `lib/mobilia/efeitosDaPeca.ts`): uma chave por efeito e, ligado, a barra dele. */
export function EfeitosDaPeca({ prop, onMudar, noVeiculo = false }: EfeitosDaPecaProps) {
  const vistaDoMapa = useMapStore((state) => state.map.vistaDosMoveis)
  const efeitos = efeitosEmVigor(prop).filter(({ doEfeito }) => noVeiculo || doEfeito.soNoAr !== true)
  /** A peça que gira só mexe na vista de cima (`pixi/pecasQueMexem.ts`): o painel diz por que ela está parada. */
  const paradaNaVista = efeitos.some(({ nome }) => nome === 'giro') && tresQuartosAtivo(prop, vistaDoMapa)
  return (
    <>
      {efeitos.map((efeito) => (
        <UmEfeito key={efeito.nome} efeito={efeito} onMudar={onMudar} />
      ))}
      {paradaNaVista && <p className="lb-field__hint">Na vista 3/4 ela fica parada.</p>}
    </>
  )
}

function UmEfeito({ efeito: { nome, doEfeito, ligado, valor, aoContrario }, onMudar }: { efeito: EfeitoEmVigor; onMudar: EfeitosDaPecaProps['onMudar'] }) {
  const { minimo, maximo } = faixaDoEfeito(nome)
  return (
    <>
      <CampoLiga rotulo={doEfeito.nome} ligado={ligado} onChange={(liga) => onMudar({ [nome]: { desligado: !liga } })} />
      {ligado && (
        <CampoFaixa
          rotulo={doEfeito.barra ?? ROTULO_DA_BARRA[nome]}
          valor={Math.round(valor * POR_CENTO)}
          min={minimo * POR_CENTO}
          max={maximo * POR_CENTO}
          passo={5}
          unidade="%"
          onChange={(novo) => onMudar({ [nome]: { valor: novo / POR_CENTO } })}
        />
      )}
      {ligado && nome === 'giro' && doEfeito.semSentido !== true && (
        <div className="lb-field">
          <span className="lb-label">Sentido</span>
          <div className="lb-seg" role="radiogroup" aria-label="Sentido">
            {SENTIDOS.map((opcao, i) => (
              <button
                key={opcao.nome}
                type="button"
                role="radio"
                aria-checked={aoContrario === opcao.aoContrario}
                className="lb-seg__option"
                onClick={() => onMudar({ giro: { aoContrario: opcao.aoContrario } })}
              >
                {doEfeito.sentidos?.[i] ?? opcao.nome}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
