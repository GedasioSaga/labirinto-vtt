/**
 * OS ENFEITES DA FESTA no cartão dela (30/12/2026): a chave e as horas à vista; o palco, os músicos, a roda, os varais, a cor e a música em
 * "Mais escolhas". Só tela e só do mestre: a conta é de `regras/populacao/eventos.ts` e `enfeites/`, e quem põe as peças no mapa é
 * `stores/bancasDaFeira.ts`.
 */
import { enfeitesDaTela } from '../../regras/populacao/eventos'
import { arrumarDeNovo } from '../../stores/bancasDaFeira'
import type { Periodo } from '../../types/map'
import type { RodaDaFesta } from '../../types/mapa/festaNoMapa'
import { ENFEITES_DE_FABRICA, type EnfeitesDaFesta, type EventoDaCidade, LIMITES_DOS_ENFEITES } from '../../types/populacao'
import { CollapsibleSection } from '../CollapsibleSection'
import { Botao } from '../grimorio/Botao'
import { CampoChips } from '../grimorio/CampoChips'
import { CampoCor } from '../grimorio/CampoCor'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSeg } from '../grimorio/CampoSeg'
import { AjustesDoSom } from '../livro/BrilhoESomDoObjetoFicha'
import * as E from './rotulosDosEventos'

const HORAS: readonly { valor: Periodo; rotulo: string }[] = [{ valor: 'dia', rotulo: 'Dia' }, { valor: 'tarde', rotulo: 'Tarde' }, { valor: 'noite', rotulo: 'Noite' }]
const RODAS: readonly { valor: RodaDaFesta; rotulo: string }[] = [{ valor: 'fogueira', rotulo: 'Fogueira' }, { valor: 'mastro', rotulo: 'Mastro de fitas' }, { valor: 'nada', rotulo: 'Nada' }]
const CORES = [
  { valor: ENFEITES_DE_FABRICA.cor, nome: 'Âmbar' },
  { valor: '#ff9a7a', nome: 'Coral' },
  { valor: '#ffd84a', nome: 'Amarelo' },
  { valor: '#9be08a', nome: 'Verde' },
  { valor: '#8fc7ff', nome: 'Azul' },
  { valor: '#d9a6ff', nome: 'Lilás' },
]

interface FestaNoCartaoProps {
  readonly festa: Pick<EventoDaCidade, 'enfeites'>
  /** `campo` junta os passos de um mesmo arrasto num só do desfazer. */
  readonly mudar: (enfeites: Partial<EnfeitesDaFesta>, campo?: string) => void
}

export function FestaNoCartao({ festa, mudar }: FestaNoCartaoProps) {
  const enfeites = enfeitesDaTela(festa)
  return (
    <>
      <CampoChips rotulo={E.QUANDO} opcoes={HORAS} valores={enfeites.horas} onChange={(horas) => mudar({ horas })} />
      <CampoLiga rotulo={E.ENFEITES} ajuda={E.AJUDA_DOS_ENFEITES} ligado={enfeites.ligado} onChange={(ligado) => mudar({ ligado })} />
      {enfeites.ligado && (
        <CollapsibleSection id="pop-festa-mais" title={E.MAIS_ESCOLHAS} defaultOpen={false} headingLevel={3} lazy>
          <EscolhasDosEnfeites enfeites={enfeites} mudar={mudar} />
        </CollapsibleSection>
      )}
    </>
  )
}

function EscolhasDosEnfeites({ enfeites, mudar }: { enfeites: EnfeitesDaFesta; mudar: FestaNoCartaoProps['mudar'] }) {
  const { palco, musicos, roda, bandeirinhas, lanternas, cor, musica, limpa = false } = enfeites
  const { varais } = LIMITES_DOS_ENFEITES
  const toca = musica.desligado !== true
  const tocar = (liga: boolean): void => {
    const { desligado: _desligado, ...ajustes } = musica
    mudar({ musica: liga ? ajustes : { ...ajustes, desligado: true } })
  }
  return (
    <div className="pop-evento__corpo">
      <CampoLiga rotulo={E.PALCO} ligado={palco} onChange={(liga) => mudar({ palco: liga })} />
      {palco && <CampoNum rotulo={E.MUSICOS} valor={musicos} min={0} max={LIMITES_DOS_ENFEITES.musicos} onChange={(n) => mudar({ musicos: n }, 'musicos')} />}
      <CampoSeg rotulo={E.NO_MEIO_DA_RODA} opcoes={RODAS} valor={roda} onChange={(qual) => mudar({ roda: qual })} />
      {(palco || roda !== 'nada') && <CampoLiga rotulo={E.LIMPA} ajuda={E.AJUDA_DA_LIMPA} ligado={limpa} onChange={(liga) => mudar({ limpa: liga })} />}
      <CampoNum rotulo={E.BANDEIRINHAS} valor={bandeirinhas} min={0} max={varais} onChange={(n) => mudar({ bandeirinhas: n }, 'bandeirinhas')} />
      <CampoNum rotulo={E.LUZES} valor={lanternas} min={0} max={varais} onChange={(n) => mudar({ lanternas: n }, 'lanternas')} />
      {lanternas > 0 && <CampoCor rotulo={E.COR_DAS_LUZES} opcoes={CORES} valor={cor} onChange={(nova) => mudar({ cor: nova })} />}
      <CampoLiga rotulo={E.MUSICA} ajuda={E.AJUDA_DA_MUSICA} ligado={toca} onChange={tocar} />
      {toca && <AjustesDoSom som={musica} mudar={(som, arrasto) => mudar({ musica: som }, arrasto === undefined ? undefined : `musica:${arrasto}`)} />}
      <ArrumarDeNovo evento="festa" />
    </div>
  )
}

/** Volta atrás de tudo o que o mestre moveu ou apagou da feira ou da festa desta cena. Ctrl+Z desfaz. */
export function ArrumarDeNovo({ evento }: { evento: 'feira' | 'festa' }) {
  return (
    <Botao variante="fantasma" tamanho="p" title={E.AJUDA_DE_ARRUMAR[evento]} onClick={() => arrumarDeNovo(evento)}>
      {E.ARRUMAR_DE_NOVO}
    </Botao>
  )
}
