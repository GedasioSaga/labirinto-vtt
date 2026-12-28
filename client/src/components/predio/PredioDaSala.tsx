import { useId, useRef } from 'react'
import { roomHasRoof } from '../../lib/roomOps'
import { materialDoPredio } from '../../regras/predioNaCena'
import { useMapStore } from '../../stores/mapStore'
import { usePrediosNoEditor } from '../../stores/prediosNoEditor'
import { COR_DO_MATERIAL } from '../../texturas/fachada/pintarFachada'
import { PALETA_MEIO_TERMO } from '../../texturas/meioTermo/paleta'
import {
  ALTURAS_DO_ANDAR,
  ANDARES_DO_JEITO,
  ANDARES_MINIMOS_DO_PREDIO,
  EFEITOS_DOS_PREDIOS_PADRAO,
  JEITOS_DO_PREDIO,
  MATERIAIS_DO_PREDIO,
  TETO_DE_ANDARES_DO_PREDIO,
  type AlturaDoAndar,
  type JeitoDoPredio,
  type PredioDaSala as Predio,
} from '../../types/mapa/predios'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { CampoCor, type OpcaoDeCor } from '../grimorio/CampoCor'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'
import { IconeDaParede } from './IconeDaParede'
import { IconeDoJeito } from './iconesDosJeitos'
import * as R from './rotulosDoPredio'
import './predio.css'

/** O prédio que nasce ao ligar a chave: a casa de dois andares do protótipo aprovado. */
const JEITO_AO_LIGAR: JeitoDoPredio = 'sobrado'

/** A cor de cada material e a do ocre, todas do Meio-Termo (a do tijolo é a Terracota). */
const CORES: readonly OpcaoDeCor[] = [
  { valor: PALETA_MEIO_TERMO.linho.base, nome: 'Linho' },
  { valor: PALETA_MEIO_TERMO.reboco.base, nome: 'Cal' },
  { valor: PALETA_MEIO_TERMO.granito.base, nome: 'Pedra' },
  { valor: PALETA_MEIO_TERMO.carvalho.base, nome: 'Carvalho' },
  { valor: PALETA_MEIO_TERMO.ocre.base, nome: 'Ocre' },
  { valor: PALETA_MEIO_TERMO.telhaTerracota.base, nome: 'Terracota' },
  { valor: PALETA_MEIO_TERMO.pedra.base, nome: 'Concreto' },
  { valor: PALETA_MEIO_TERMO.telhaAzulClara.base, nome: 'Vidro azulado' },
]

const DA_CENA = 'cena'

const semCampo = (predio: Predio, campo: 'corDaParede' | 'alturaDoAndar' | 'placa'): Predio => {
  const { [campo]: _fora, ...resto } = predio
  return resto
}

/** "Sobrado, 2 andares": o resumo da ficha fechada. */
export function useResumoDoPredio(salaId: string | undefined): string {
  return useMapStore((s) => R.resumoDoPredio(s.map.regions.find((r) => r.id === salaId)?.room))
}

/**
 * O MIOLO DA FICHA "PRÉDIO" DA SALA (Cidade viva, A2 a A5): a chave que faz da sala um prédio visto da rua e, ligada, o jeito, os
 * andares, a parede, a altura do andar e a placa. O modelo e a cor do telhado ficam onde sempre estiveram ("O que os jogadores
 * veem"). Desligar e ligar de novo traz de volta o que estava escolhido enquanto a ficha estiver aberta.
 */
export function PredioDaSala({ salaId }: { salaId: string }) {
  const room = useMapStore((s) => s.map.regions.find((r) => r.id === salaId)?.room)
  const ehLoja = useMapStore((s) => s.map.moradia?.lojas?.some((loja) => 'sala' in loja.lugar && loja.lugar.sala === salaId) === true)
  const alturaDaCena = useMapStore((s) => s.map.predios?.altura) ?? EFEITOS_DOS_PREDIOS_PADRAO.altura
  const epoca = useMapStore((s) => s.map.epoca)
  const mudarPredioDaSala = useMapStore((s) => s.mudarPredioDaSala)
  const verDentro = usePrediosNoEditor((s) => s.verDentro.has(salaId))
  const mudarVerDentro = usePrediosNoEditor((s) => s.mudarVerDentro)
  const guardado = useRef<Predio | null>(null)
  const sobreId = useId()
  const verDentroId = useId()
  const andaresId = useId()
  const alturaId = useId()
  const placaId = useId()
  if (room === undefined) return null
  // Sem o teto o prédio não vale: a chave mostra o que está no mapa, e ligar traz o teto de volta.
  const predio = roomHasRoof(room) ? room.predio : undefined

  const ligar = (ligado: boolean) => {
    if (ligado) {
      const novo: Predio = { jeito: JEITO_AO_LIGAR, andares: ANDARES_DO_JEITO[JEITO_AO_LIGAR], ...(ehLoja ? { placa: true as const } : {}) }
      return mudarPredioDaSala(salaId, room.predio ?? guardado.current ?? novo)
    }
    guardado.current = room.predio ?? null
    mudarVerDentro(salaId, false)
    mudarPredioDaSala(salaId, null)
  }

  return (
    <div className="lb-predio" data-testid="predio-da-sala">
      <div className="lb-switch-com-ajuda">
        <Toggle label={R.CHAVE} checked={predio !== undefined} describedBy={sobreId} onChange={ligar} />
        <p className="gr-nota" id={sobreId}>
          {predio === undefined ? R.DICA_DESLIGADO : R.DICA_LIGADO}
        </p>
      </div>
      {predio !== undefined && (
        <>
          <div className="lb-switch-com-ajuda">
            <Toggle label={R.VER_DENTRO} checked={verDentro} describedBy={verDentroId} onChange={(ligado) => mudarVerDentro(salaId, ligado)} />
            <p className="gr-nota" id={verDentroId}>
              {R.DICA_VER_DENTRO}
            </p>
          </div>
          <CampoSeg
            rotulo={R.JEITO}
            forma="grade"
            opcoes={JEITOS_DO_PREDIO.map((valor) => ({ valor, rotulo: R.NOME_DO_JEITO[valor], icone: <IconeDoJeito jeito={valor} /> }))}
            valor={predio.jeito}
            onChange={(jeito) => mudarPredioDaSala(salaId, { ...predio, jeito, andares: ANDARES_DO_JEITO[jeito] })}
          />
          <div className="lb-predio__campo" role="group" aria-describedby={andaresId}>
            <CampoNum
              rotulo={R.ANDARES}
              valor={predio.andares}
              min={ANDARES_MINIMOS_DO_PREDIO}
              max={TETO_DE_ANDARES_DO_PREDIO}
              onChange={(andares) => mudarPredioDaSala(salaId, { ...predio, andares }, `predio-andares-${salaId}`)}
            />
            <p className="gr-nota" id={andaresId}>
              {R.DICA_ANDARES}
            </p>
          </div>
          <CampoSeg
            rotulo={R.PAREDE}
            forma="grade"
            opcoes={MATERIAIS_DO_PREDIO.map((valor) => ({ valor, rotulo: R.NOME_DO_MATERIAL[valor], icone: <IconeDaParede material={valor} /> }))}
            valor={materialDoPredio(predio, epoca)}
            onChange={(material) => mudarPredioDaSala(salaId, { ...predio, material })}
          />
          <CorDaParede predio={predio} padrao={COR_DO_MATERIAL[materialDoPredio(predio, epoca)]} onMudar={(novo) => mudarPredioDaSala(salaId, novo, `predio-cor-${salaId}`)} />
          <div className="lb-predio__campo" role="group" aria-describedby={alturaDaCena.ligado ? undefined : alturaId}>
            <CampoSeg<AlturaDoAndar | typeof DA_CENA>
              rotulo={R.ALTURA_DO_ANDAR}
              opcoes={[{ valor: DA_CENA, rotulo: R.A_DA_CENA }, ...ALTURAS_DO_ANDAR.map((valor) => ({ valor, rotulo: R.NOME_DA_ALTURA[valor] }))]}
              valor={predio.alturaDoAndar ?? DA_CENA}
              onChange={(altura) => mudarPredioDaSala(salaId, altura === DA_CENA ? semCampo(predio, 'alturaDoAndar') : { ...predio, alturaDoAndar: altura })}
            />
            {!alturaDaCena.ligado && (
              <p className="gr-nota" id={alturaId}>
                {R.ALTURA_DESLIGADA}
              </p>
            )}
          </div>
          <div className="lb-switch-com-ajuda">
            <Toggle
              label={R.PLACA}
              checked={predio.placa === true}
              describedBy={predio.placa === true ? placaId : undefined}
              onChange={(placa) => mudarPredioDaSala(salaId, placa ? { ...predio, placa: true } : semCampo(predio, 'placa'))}
            />
            {predio.placa === true && (
              <p className="gr-nota" id={placaId}>
                {room.name.trim() === '' ? R.PLACA_SEM_NOME : room.nameHiddenFromPlayers === true ? R.PLACA_ESCONDIDA : R.PLACA_LIDA}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

/** As cores prontas, a livre com a pipeta e "Cor padrão", que volta à `padrao`, a do material. */
function CorDaParede({ predio, padrao, onMudar }: { predio: Predio; padrao: string; onMudar: (predio: Predio) => void }) {
  const cor = predio.corDaParede ?? padrao
  const daPaleta = CORES.some((c) => c.valor.toLowerCase() === cor.toLowerCase())
  const mudar = (corDaParede: string) => onMudar({ ...predio, corDaParede })
  return (
    <CampoCor
      rotulo={R.COR}
      opcoes={CORES}
      valor={cor}
      onChange={mudar}
      onPadrao={() => onMudar(semCampo(predio, 'corDaParede'))}
      extra={
        <CampoDeCorComPipeta
          className={daPaleta ? 'gr-cor lb-pin-outra-cor' : 'gr-cor lb-pin-outra-cor lb-pin-outra-cor--marcada'}
          aria-label={R.OUTRA_COR}
          title={R.OUTRA_COR}
          rotuloDaPipeta={R.PEGAR_A_COR}
          value={cor}
          onChange={mudar}
        />
      }
    />
  )
}
