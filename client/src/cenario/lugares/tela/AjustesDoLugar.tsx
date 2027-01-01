import { Botao } from '../../../components/grimorio/Botao'
import { CampoCor, type OpcaoDeCor } from '../../../components/grimorio/CampoCor'
import { CampoFaixa } from '../../../components/grimorio/CampoFaixa'
import { CampoLiga } from '../../../components/grimorio/CampoLiga'
import { CampoSeg, type OpcaoDoSeg } from '../../../components/grimorio/CampoSeg'
import { CampoSel, CampoTexto, type OpcaoDoSel } from '../../../components/grimorio/CampoTexto'
import { GrupoAvancado } from '../../../components/grimorio/Nota'
import type { CenarioDoPino } from '../../catalogo'
import {
  CAMERAS,
  CORES_DO_LUGAR,
  DURACAO_COMBINADA_S,
  DURACAO_MAX_S,
  DURACAO_MIN_S,
  FORCA_MAX,
  FORCA_MIN,
  IDS_DOS_LETREIROS,
  LETREIROS,
  LINHA_MAX,
  OPCOES_DE_FABRICA,
  PARTICULAS_MAX,
  ehCamera,
  ehLetreiro,
  infoDoLugar,
  type CameraDoLugar,
  type IdDoLetreiro,
  type IdDoLugar,
} from '../dados'
import { comEscolhas, type EscolhasDoLugar } from '../escolhas'
import './escolhas.css'

const VOLTAS: readonly OpcaoDoSeg<'curta' | 'inteira' | 'nada'>[] = [
  { valor: 'curta', rotulo: 'Versão de 1 s' },
  { valor: 'inteira', rotulo: 'Toca inteira' },
  { valor: 'nada', rotulo: 'Não toca' },
]
const NOMES_DAS_CORES: Readonly<Record<(typeof CORES_DO_LUGAR)[number], string>> = {
  '#3c5a4a': 'Verde-musgo', '#8a5a44': 'Telha', '#1f7f8c': 'Mar', '#6d5a4c': 'Terra', '#7a5bb0': 'Violeta', '#8e2f26': 'Vermelho', '#c99a3c': 'Ouro', '#5f6a6c': 'Aço',
}
const CORES: readonly OpcaoDeCor[] = CORES_DO_LUGAR.map((valor) => ({ valor, nome: NOMES_DAS_CORES[valor] }))
const OPCOES_DE_CAMERA: readonly OpcaoDoSel<CameraDoLugar>[] = Object.entries(CAMERAS).flatMap(([valor, rotulo]) => (ehCamera(valor) ? [{ valor, rotulo }] : []))

const emSegundos = (s: number): string => `${s.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
const duracaoEscrita = (s: number): string => (s > DURACAO_COMBINADA_S ? `${emSegundos(s)}, acima do combinado de ${DURACAO_COMBINADA_S} s` : emSegundos(s))
const porCento = (x: number): string => `${Math.round(x * 100)}%`
/** O deslizante que volta ao de fábrica apaga a escolha, em vez de gravá-la: se a animação mudar, o de fábrica muda junto. */
const seMudou = (valor: number, deFabrica: number): number | undefined => (Math.abs(valor - deFabrica) < 0.001 ? undefined : valor)

export interface AjustesDoLugarProps {
  cenario: CenarioDoPino
  animacao: IdDoLugar
  /** `chave`: mudanças seguidas do mesmo campo viram um passo só do Ctrl+Z. */
  aoMudar: (cenario: CenarioDoPino, chave: string) => void
}

/** AS ESCOLHAS de uma animação de lugar. O básico à vista, o resto em "Mais escolhas"; tudo nasce no jeito de fábrica. */
export function AjustesDoLugar({ cenario, animacao, aoMudar }: AjustesDoLugarProps) {
  const info = infoDoLugar(animacao)
  const lugar = cenario.lugar ?? {}
  const mudar = (campo: keyof EscolhasDoLugar, pedaco: Partial<EscolhasDoLugar>): void => aoMudar(comEscolhas(cenario, { ...lugar, ...pedaco }), campo)
  const duracaoS = Math.min(DURACAO_MAX_S, Math.max(DURACAO_MIN_S, cenario.duracaoS ?? info.duracaoS))
  const letreiros: readonly OpcaoDoSel<IdDoLetreiro | ''>[] = [
    { valor: '', rotulo: `O da animação (${LETREIROS[info.letreiro].nome.toLowerCase()})` },
    ...IDS_DOS_LETREIROS.map((valor) => ({ valor, rotulo: LETREIROS[valor].nome })),
  ]
  // O jeito é tudo menos a animação e o que está escrito nela.
  const { animacao: _animacao, linha, texto, ...jeito } = lugar
  const deFabrica = cenario.som && cenario.duracaoS === undefined && Object.keys(jeito).length === 0
  return (
    <>
      <CampoTexto rotulo="Linha de baixo" valor={linha ?? ''} maxLength={LINHA_MAX} placeholder="Opcional" onChange={(valor) => mudar('linha', { linha: valor === '' ? undefined : valor })} />
      <CampoFaixa
        rotulo="Duração"
        min={DURACAO_MIN_S}
        max={DURACAO_MAX_S}
        passo={0.1}
        valor={duracaoS}
        formatar={duracaoEscrita}
        onChange={(valor) => aoMudar({ ...cenario, duracaoS: seMudou(valor, info.duracaoS) }, 'duracao')}
      />
      <CampoSeg rotulo="Para quem já viu este lugar" opcoes={VOLTAS} valor={lugar.volta ?? 'curta'} onChange={(volta) => mudar('volta', { volta: volta === 'curta' ? undefined : volta })} />
      <CampoLiga rotulo="Som" ligado={cenario.som} onChange={(som) => aoMudar({ ...cenario, som }, 'som')} />
      <CampoLiga
        rotulo="Escrever o texto do pino"
        ajuda="O texto aparece letra por letra ao lado da imagem. Desligado, ele vem depois, no cartão."
        ligado={texto === true}
        onChange={(ligado) => mudar('texto', { texto: ligado ? true : undefined })}
      />
      <GrupoAvancado rotulo="Mais escolhas">
        <CampoFaixa rotulo="Força do movimento" min={FORCA_MIN} max={FORCA_MAX} passo={0.05} valor={lugar.forca ?? OPCOES_DE_FABRICA.forca} formatar={porCento} onChange={(valor) => mudar('forca', { forca: seMudou(valor, OPCOES_DE_FABRICA.forca) })} />
        <CampoFaixa rotulo={info.graos} min={0} max={PARTICULAS_MAX} passo={0.1} valor={lugar.particulas ?? OPCOES_DE_FABRICA.particulas} formatar={porCento} onChange={(valor) => mudar('particulas', { particulas: seMudou(valor, OPCOES_DE_FABRICA.particulas) })} />
        <CampoFaixa rotulo="Volume" min={0} max={1} passo={0.05} valor={lugar.volume ?? 1} formatar={porCento} desativado={!cenario.som} onChange={(valor) => mudar('volume', { volume: seMudou(valor, 1) })} />
        <CampoSel rotulo="De onde a câmera vem" opcoes={OPCOES_DE_CAMERA} valor={lugar.camera ?? 'propria'} onChange={(camera) => mudar('camera', { camera: camera === 'propria' ? undefined : camera })} />
        <CampoSel rotulo="Letreiro" opcoes={letreiros} valor={lugar.letreiro ?? ''} onChange={(valor) => mudar('letreiro', { letreiro: ehLetreiro(valor) ? valor : undefined })} />
        <CampoCor
          rotulo="Cor"
          opcoes={CORES}
          valor={lugar.cor ?? ''}
          onChange={(cor) => mudar('cor', { cor })}
          extra={
            <>
              <input type="color" className="lb-cor-do-lugar" aria-label="Outra cor" title="Outra cor" value={lugar.cor ?? info.cor} onChange={({ target }) => mudar('cor', { cor: target.value })} />
              <Botao variante="fantasma" tamanho="p" aria-pressed={lugar.cor === undefined} onClick={() => mudar('cor', { cor: undefined })}>
                A da animação
              </Botao>
            </>
          }
        />
        <Botao variante="fantasma" tamanho="p" disabled={deFabrica} onClick={() => aoMudar(comEscolhas({ ...cenario, duracaoS: undefined, som: true }, { animacao: lugar.animacao, linha, texto }), 'fabrica')}>
          Voltar ao jeito de fábrica
        </Botao>
      </GrupoAvancado>
    </>
  )
}
