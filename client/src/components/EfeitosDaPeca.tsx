import { Fragment } from 'react'
import { CampoFaixa } from './grimorio/CampoFaixa'
import { CampoLiga } from './grimorio/CampoLiga'
import { RosaDoVento } from './RosaDoVento'
import { CORES_DA_FUMACA, corMudadaDaFumaca, efeitosEmVigor, ehFumaca, faixaDoEfeito, type EfeitoEmVigor, type MudancaDosEfeitos } from '../lib/mobilia/efeitosDaPeca'
import { vistaDoDesenho } from '../lib/mobilia/vistaTresQuartos'
import { useMapStore } from '../stores/mapStore'
import type { CorDaFumaca, NomeDoEfeito, Prop } from '../types/mapa/objetos'

const POR_CENTO = 100

/** O nome da barra de cada efeito. */
const ROTULO_DA_BARRA: Readonly<Record<NomeDoEfeito, string>> = {
  giro: 'Velocidade', fornalha: 'Força do fogo', vapor: 'Força do vapor', fumaca: 'Força da fumaça', faisca: 'Força das faíscas', janela: 'Força da luz', bandeira: 'Força do vento', balanco: 'Força do balanço', agua: 'Força da água', nuvem: 'Opacidade', fogo: 'Força do fogo', calor: 'Derrete a neve até', tremor: 'Força do tremor',
}

const SENTIDOS = [{ nome: 'Horário', aoContrario: false }, { nome: 'Anti-horário', aoContrario: true }] as const

const NOME_DA_COR: Readonly<Record<CorDaFumaca, string>> = { escura: 'Escura', cinza: 'Cinza', branca: 'Branca' }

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
  const paradaNaVista = efeitos.some(({ nome }) => nome === 'giro') && vistaDoDesenho(prop, vistaDoMapa) !== undefined
  return (
    <>
      {efeitos.map((efeito) => (
        <Fragment key={efeito.nome}>
          <UmEfeito efeito={efeito} onMudar={onMudar} />
          {efeito.ligado && ehFumaca(efeito.nome) && <CorEVento prop={prop} nome={efeito.nome} deFabrica={efeito.doEfeito.cor} onMudar={onMudar} />}
        </Fragment>
      ))}
      {paradaNaVista && <p className="lb-field__hint">Na vista 3/4 ela fica parada.</p>}
    </>
  )
}

function UmEfeito({ efeito: { nome, doEfeito, ligado, valor, aoContrario }, onMudar }: { efeito: EfeitoEmVigor; onMudar: EfeitosDaPecaProps['onMudar'] }) {
  const { minimo, maximo } = faixaDoEfeito(nome)
  // O calor é alcance, e não força: a barra anda de casa em casa.
  const [vezes, passo, unidade] = nome === 'calor' ? [1, 1, ' casas'] : [POR_CENTO, 5, '%']
  return (
    <>
      <CampoLiga rotulo={doEfeito.nome} ligado={ligado} onChange={(liga) => onMudar({ [nome]: { desligado: !liga } })} />
      {ligado && (
        <CampoFaixa
          rotulo={doEfeito.barra ?? ROTULO_DA_BARRA[nome]}
          valor={Math.round(valor * vezes)}
          min={minimo * vezes}
          max={maximo * vezes}
          passo={passo}
          unidade={unidade}
          onChange={(novo) => onMudar({ [nome]: { valor: novo / vezes } })}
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

/** A cor da fumaça e para onde o vento a leva. O gás tem a cor dele: só o vento. */
function CorEVento({ prop, nome, deFabrica, onMudar }: { prop: Prop; nome: 'vapor' | 'fumaca'; deFabrica: CorDaFumaca | undefined; onMudar: EfeitosDaPecaProps['onMudar'] }) {
  const cor = corMudadaDaFumaca(prop, nome) ?? deFabrica
  const vento = prop.efeitos?.[nome]?.vento ?? null
  const de = nome === 'vapor' ? 'do vapor' : 'da fumaça'
  return (
    <>
      {cor !== undefined && (
        <div className="lb-field">
          <span className="lb-label">Cor {de}</span>
          <div className="lb-seg" role="radiogroup" aria-label={`Cor ${de}`}>
            {CORES_DA_FUMACA.map((opcao) => (
              <button key={opcao} type="button" role="radio" aria-checked={cor === opcao} className="lb-seg__option" onClick={() => onMudar({ [nome]: { cor: opcao } })}>
                {NOME_DA_COR[opcao]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="lb-field">
        <span className="lb-label">Vento {de}</span>
        <RosaDoVento
          rotulo={`Vento ${de}`}
          direcao={vento}
          onEscolher={(direcao) => onMudar({ [nome]: { vento: direcao } })}
          meio={{ nome: 'O vento da cena', onEscolher: () => onMudar({ [nome]: { vento: null } }) }}
        />
      </div>
    </>
  )
}
