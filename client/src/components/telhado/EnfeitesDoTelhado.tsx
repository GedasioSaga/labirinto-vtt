import { useId, useMemo, type ReactNode } from 'react'
import { meioTermoLigado } from '../../lib/estiloDoMapa'
import { jaEAForma } from '../../lib/telhado/paletas'
import { ehLaje, temCumeeira, temDescida, temLadoDaCumeeira } from '../../regras/telhado/catalogo'
import { enfeitesDoTelhado } from '../../regras/telhado/enfeites'
import { montarTelhado } from '../../regras/telhado/montar'
import { correNoX } from '../../regras/telhado/planta'
import { useMapStore } from '../../stores/mapStore'
import { COISAS_DO_TERRACO, LIMITES_DO_TELHADO, type CoisaDoTerraco, type TelhadoDaSala } from '../../types/mapa/telhados'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'
import * as R from './rotulosDoTelhado'
import './telhado.css'

const QUARTOS = [0, 1, 2, 3] as const
type Quarto = `${(typeof QUARTOS)[number]}`
const LUCARNAS_AO_LIGAR = 2
const SEM_TELHADO: TelhadoDaSala = {}

/**
 * AS MEDIDAS E OS ENFEITES DO TELHADO da sala. Só aparece o que faz diferença na forma que está no mapa: a laje não tem
 * inclinação nem calha, e a descida só existe onde o mestre a escolhe. O enfeite que não coube inteiro diz quantos entraram.
 */
export function EnfeitesDoTelhado({ salaId }: { salaId: string }) {
  const sala = useMapStore((s) => s.map.regions.find((r) => r.id === salaId))
  const grade = useMapStore((s) => s.map.grid)
  const mudarTelhado = useMapStore((s) => s.mudarTelhado)
  const definirChamine = useMapStore((s) => s.definirChamine)
  const room = sala?.room
  const pontos = sala?.points
  const telhado = room?.telhado ?? SEM_TELHADO
  const giro = room?.rotation ?? 0
  const chamine = room?.chamine === true
  const montado = useMemo(() => (pontos === undefined ? null : montarTelhado(pontos, telhado, grade, giro)), [pontos, telhado, grade, giro])
  const noLugar = useMemo(() => (montado === null ? null : enfeitesDoTelhado(montado, telhado, chamine)), [montado, telhado, chamine])
  if (room === undefined || montado === null || noLugar === null) return null

  // A forma que está no mapa: a escolhida, ou a que entrou no lugar dela.
  const { forma, planta } = montado
  const mudar = (mudanca: Parameters<typeof mudarTelhado>[1]) => mudarTelhado(salaId, mudanca)
  const semForma = jaEAForma(room.modeloDoTeto)
  const inclinado = !ehLaje(forma)
  const quantas = (tipo: 'lucarna' | 'claraboia') => noLugar.pecas.filter((p) => p.tipo === tipo).length
  // A obra do Meio-Termo desligada não desenha chaminé: o interruptor nem entra.
  const daChamine = meioTermoLigado() && (
    <Enfeite rotulo={R.CHAMINE} ligado={chamine} aoLigar={(ligada) => definirChamine(salaId, ligada)}>
      {!semForma && (
        <>
          <CampoNum rotulo={R.QUANTAS_CHAMINES} valor={telhado.quantasChamines ?? 1} min={1} max={LIMITES_DO_TELHADO.quantasChamines.max} onChange={(n) => mudar({ quantasChamines: n === 1 ? null : n })} />
          <NotaDoQueCoube quantos={noLugar.chamines.length} pedidos={telhado.quantasChamines ?? 1} />
          <Toggle label={R.FUMACA} checked={telhado.fumaca === true} onChange={(ligada) => mudar({ fumaca: ligada ? true : null })} />
        </>
      )}
    </Enfeite>
  )
  // A cúpula e a lona já são a forma: nenhuma destas medidas mudaria o desenho delas, e na lona nem chaminé há.
  if (semForma) return room.modeloDoTeto === 'lona' ? null : <div className="lb-enfeites-do-telhado">{daChamine}</div>

  const daSerra = forma === 'dentesDeSerra'
  // A água dos dentes de serra corre no comprido da sala: as duas direções de lado não mudariam nada.
  const eixoNoX = correNoX(planta.caixa) !== (telhado.atravessada === true)
  const quartos = QUARTOS.filter((q) => {
    if (!daSerra) return true
    const a = ((giro + q * 90) * Math.PI) / 180
    const [x, y] = [-Math.sin(a), Math.cos(a)]
    return Math.abs(eixoNoX ? x * planta.cos + y * planta.sen : y * planta.cos - x * planta.sen) > Math.SQRT1_2
  })
  const descida = telhado.descida ?? 0
  const naTela = quartos.includes(descida) ? descida : quartos[0]

  return (
    <div className="lb-enfeites-do-telhado">
      {inclinado && (
        <>
          <CampoFaixa
            rotulo={R.INCLINACAO}
            valor={telhado.inclinacao ?? LIMITES_DO_TELHADO.inclinacao.fabrica}
            min={LIMITES_DO_TELHADO.inclinacao.min}
            max={LIMITES_DO_TELHADO.inclinacao.max}
            passo={LIMITES_DO_TELHADO.inclinacao.passo}
            formatar={(graus) => `${graus}°`}
            falar={(graus) => `${graus} graus`}
            onChange={(inclinacao) => mudar({ inclinacao })}
          />
          <CampoFaixa
            rotulo={R.BEIRAL}
            valor={telhado.beiral ?? LIMITES_DO_TELHADO.beiral.fabrica}
            min={LIMITES_DO_TELHADO.beiral.min}
            max={LIMITES_DO_TELHADO.beiral.max}
            unidade="px"
            onChange={(beiral) => mudar({ beiral })}
          />
        </>
      )}
      {temLadoDaCumeeira(forma, planta) && (
        <CampoSeg
          rotulo={R.CUMEEIRA}
          opcoes={[
            { valor: 'comprida', rotulo: R.NO_COMPRIDO },
            { valor: 'atravessada', rotulo: R.ATRAVESSADA },
          ]}
          valor={telhado.atravessada === true ? 'atravessada' : 'comprida'}
          onChange={(lado) => mudar({ atravessada: lado === 'atravessada' ? true : null })}
        />
      )}
      {temDescida(forma) && (
        <CampoSeg<Quarto>
          rotulo={R.DESCIDA}
          forma="icone"
          opcoes={quartos.map((q) => ({ valor: `${q}`, rotulo: R.NOME_DA_DESCIDA[q], soIcone: true, icone: <Seta graus={giro + q * 90} /> }))}
          valor={`${naTela}`}
          onChange={(valor) => {
            const q = QUARTOS.find((n) => `${n}` === valor) ?? 0
            mudar({ descida: q === 0 ? null : q })
          }}
        />
      )}
      {daChamine}
      {inclinado && (
        <Enfeite rotulo={R.LUCARNAS} ligado={telhado.lucarnas !== undefined} aoLigar={(ligada) => mudar({ lucarnas: ligada ? LUCARNAS_AO_LIGAR : null })}>
          <CampoNum rotulo={R.QUANTAS_LUCARNAS} valor={telhado.lucarnas ?? LUCARNAS_AO_LIGAR} min={LIMITES_DO_TELHADO.lucarnas.min} max={LIMITES_DO_TELHADO.lucarnas.max} onChange={(lucarnas) => mudar({ lucarnas })} />
          <NotaDoQueCoube quantos={quantas('lucarna')} pedidos={telhado.lucarnas ?? 0} />
          <JanelasAcesas acesas={telhado.lucarnasApagadas !== true} aoMudar={(acesas) => mudar({ lucarnasApagadas: acesas ? null : true })} />
        </Enfeite>
      )}
      {forma !== 'jardim' && (
        <Enfeite rotulo={R.CLARABOIAS} ligado={telhado.claraboias !== undefined} aoLigar={(ligada) => mudar({ claraboias: ligada ? 1 : null })}>
          <CampoNum rotulo={R.QUANTAS_CLARABOIAS} valor={telhado.claraboias ?? 1} min={LIMITES_DO_TELHADO.claraboias.min} max={LIMITES_DO_TELHADO.claraboias.max} onChange={(claraboias) => mudar({ claraboias })} />
          <NotaDoQueCoube quantos={quantas('claraboia')} pedidos={telhado.claraboias ?? 0} />
        </Enfeite>
      )}
      <Toggle label={R.CATA_VENTO} checked={telhado.cataVento === true} onChange={(ligado) => mudar({ cataVento: ligado ? true : null })} />
      {temCumeeira(forma) && <Toggle label={R.CUMEEIRA_ENFEITADA} checked={telhado.cumeeiraEnfeitada === true} onChange={(ligada) => mudar({ cumeeiraEnfeitada: ligada ? true : null })} />}
      {inclinado && <Toggle label={R.CALHA} checked={telhado.calha === true} onChange={(ligada) => mudar({ calha: ligada ? true : null })} />}
      <CampoFaixa
        rotulo={R.NEVE}
        valor={telhado.neve ?? 0}
        min={0}
        max={LIMITES_DO_TELHADO.neve.max}
        passo={LIMITES_DO_TELHADO.neve.passo}
        formatar={(quanta) => (quanta === 0 ? R.SEM_NEVE : `${quanta}%`)}
        falar={(quanta) => (quanta === 0 ? R.SEM_NEVE : `${quanta} por cento`)}
        onChange={(quanta) => mudar({ neve: quanta === 0 ? null : quanta })}
      />
      <Enfeite rotulo={R.TORRINHA} ligado={telhado.torrinha !== undefined} aoLigar={(ligada) => mudar({ torrinha: ligada ? 1 : null })}>
        <CampoSeg<Quarto>
          rotulo={R.QUAL_CANTO}
          forma="icone"
          opcoes={QUARTOS.map((q) => ({ valor: `${q}`, rotulo: R.NOME_DO_CANTO[q], soIcone: true, icone: <Canto graus={giro + q * 90} /> }))}
          valor={`${telhado.torrinha === undefined ? 0 : QUARTOS[telhado.torrinha - 1]}`}
          onChange={(valor) => mudar({ torrinha: ([1, 2, 3, 4] as const)[QUARTOS.findIndex((q) => `${q}` === valor)] ?? 1 })}
        />
      </Enfeite>
      {forma === 'terraco' && COISAS_DO_TERRACO.map((coisa) => <CoisaNoTerraco key={coisa} coisa={coisa} sem={telhado.semNoTerraco ?? []} coube={noLugar.pecas.some((p) => p.tipo === coisa)} aoMudar={(semNoTerraco) => mudar({ semNoTerraco })} />)}
    </div>
  )
}

/** O interruptor do enfeite e, ligado, o que ele tem para escolher. */
function Enfeite({ rotulo, ligado, aoLigar, children }: { rotulo: string; ligado: boolean; aoLigar: (ligado: boolean) => void; children: ReactNode }) {
  return (
    <div className="lb-enfeites-do-telhado__item">
      <Toggle label={rotulo} checked={ligado} onChange={aoLigar} />
      {ligado && <div className="lb-enfeites-do-telhado__escolhas">{children}</div>}
    </div>
  )
}

function NotaDoQueCoube({ quantos, pedidos }: { quantos: number; pedidos: number }) {
  if (quantos >= pedidos) return null
  return (
    <p className="gr-nota" role="status">
      {R.soCouberam(quantos, pedidos)}
    </p>
  )
}

function JanelasAcesas({ acesas, aoMudar }: { acesas: boolean; aoMudar: (acesas: boolean) => void }) {
  const dica = useId()
  return (
    <div className="lb-switch-com-ajuda">
      <Toggle label={R.LUCARNAS_ACESAS} checked={acesas} describedBy={dica} onChange={aoMudar} />
      <p className="gr-nota" id={dica}>
        {R.DICA_LUCARNAS}
      </p>
    </div>
  )
}

function CoisaNoTerraco({ coisa, sem, coube, aoMudar }: { coisa: CoisaDoTerraco; sem: readonly CoisaDoTerraco[]; coube: boolean; aoMudar: (sem: CoisaDoTerraco[]) => void }) {
  const ligada = !sem.includes(coisa)
  return (
    <div className="lb-enfeites-do-telhado__item">
      <Toggle label={R.NOME_DA_COISA[coisa]} checked={ligada} onChange={(quer) => aoMudar(quer ? sem.filter((c) => c !== coisa) : [...sem, coisa])} />
      {ligada && !coube && (
        <p className="gr-nota" role="status">
          {R.NAO_COUBE_NO_TERRACO}
        </p>
      )}
    </div>
  )
}

const TRACO = { className: 'gr-ic', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false } as const

/** A seta para onde a água corre no mapa: a de zero graus aponta para baixo, a frente da sala. */
function Seta({ graus }: { graus: number }) {
  return (
    <svg {...TRACO}>
      <path d="M12 4.5v15 M6.5 14L12 19.5 17.5 14" transform={`rotate(${graus} 12 12)`} />
    </svg>
  )
}

/** A sala vista de cima com a torrinha no canto. */
function Canto({ graus }: { graus: number }) {
  return (
    <svg {...TRACO}>
      <g transform={`rotate(${graus} 12 12)`}>
        <path d="M11 6.5h7.5v12h-12V11" />
        <circle cx="6.5" cy="6.5" r="3.4" fill="currentColor" />
      </g>
    </svg>
  )
}
