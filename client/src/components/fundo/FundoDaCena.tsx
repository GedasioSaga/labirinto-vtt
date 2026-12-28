import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { fundoComAreia } from '../../lib/agua/areiaDoFundo'
import { cenaTemChao, foraDoChaoLivre } from '../../lib/offFloor'
import { selectionOfItem } from '../../lib/selectionModel'
import { chaoQueCobreOMapa } from '../../lib/vista/chaoSobreOFundo'
import { miniaturaDaVistaDoAlto, miniaturaDoFundo } from '../../lib/vista/miniaturasDosFundos'
import { ehVistaDoAlto } from '../../lib/vista/paisagemNaTela'
import { ehFundoDaCena, FICHA_DO_FUNDO, fundoNoLugarDoEscuro, VIDA_DE_FABRICA, VIDA_MAX, VIDA_MIN, vidaDoFundo } from '../../regras/fundoDaCena'
import { efeitoDeFora, frasedeFora } from '../../regras/vistaDoPredio'
import { useFerramentaDaAgua } from '../../stores/ferramentaDaAgua'
import { useFundoNoEditor, useFundoSendoPintado } from '../../stores/fundoNoEditorStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { PAISAGENS, type IdDaPaisagem, type Periodo } from '../../types/map'
import { FUNDOS_DA_CENA, type AjusteFinoDeFora, type AlturaDoFundo, type IdDoFundo, type LadoDeFora } from '../../types/mapa/vista'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { andarPelosRadios } from '../grimorio/comum'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { Toggle } from '../Toggle'
import './fundoDaCena.css'

const T = {
  titulo: 'Fundo da cena',
  sobre: 'Aparece atrás do mapa, onde não há chão. Os jogadores veem o mesmo.',
  sem: 'Sem fundo',
  pintando: 'Pintando o fundo...',
  naMiniatura: 'Pintando',
  doAlto: 'Vistas do alto',
  altura: 'Altura',
  voltarACor: 'Voltar à cor de fábrica',
  hora: 'Hora do fundo',
  dicaDaHora: 'A cena de tarde ou de noite também escurece o fundo. Chuva e neve ficam em "Ambiente da cena".',
  voltarAoAjuste: 'Voltar ao ajuste da altura',
  soNoChao: 'Nesta cena os jogadores só enxergam dentro do Chão: em volta dele fica preto, e o fundo só aparece além do mapa. O botão muda "Fora do Chão" para Livre: eles veem o fundo em volta e também podem andar ali. Parede continua barrando.',
  emVoltaDoChao: 'Mostrar em volta do Chão',
  chaoCobre: 'O Chão desta cena cobre o mapa inteiro, então o fundo só aparece em volta dele. Para ver o fundo dentro do mapa, esconda ou apague esse Chão.',
  escolherOChao: 'Escolher esse Chão no mapa',
  noEscuro: 'Fundo no lugar do escuro',
  comNoEscuro: 'Os jogadores veem o fundo em tudo o que ainda não descobriram.',
  semNoEscuro: 'O que os jogadores ainda não descobriram fica preto.',
  cenaEscura: 'Esta cena está escura: o que os jogadores não veem fica preto.',
  areia: 'Pintar areia neste mar',
  dicaDaAreia: 'Faz ilhas e bancos de areia com o pincel. A ficha anda na areia.',
  seMexe: 'O fundo se mexe',
  forca: 'Força',
  parado: 'O fundo fica parado, como uma pintura.',
  menosMovimento: 'Quem pede menos movimento vê parado.',
  noMeuMapa: 'Mostrar no meu mapa',
  escondido: 'Escondido só para você, neste computador. Os jogadores continuam vendo.',
} as const

const NOME_DA_VISTA: Readonly<Record<IdDaPaisagem, string>> = { ceuAlto: 'Céu alto', telhados: 'Telhados à noite', mar: 'Mar com neblina' }

const ALTURAS_DO_ALTO: readonly OpcaoDoSeg<AlturaDoFundo>[] = [
  { valor: 'baixa', rotulo: 'Baixa' },
  { valor: 'media', rotulo: 'Média' },
  { valor: 'alta', rotulo: 'Alta' },
]
const ALTURAS: readonly OpcaoDoSeg<AlturaDoFundo>[] = [{ valor: 'rente', rotulo: 'Rente' }, ...ALTURAS_DO_ALTO]
/** O que cada altura faz, na frase embaixo do seletor. */
const DICA_DA_ALTURA: Readonly<Record<AlturaDoFundo, string>> = {
  rente: 'No nível do mapa: anda junto com ele.',
  baixa: 'Um pouco abaixo do mapa.',
  media: 'Longe, lá embaixo: menor e mais devagar que o mapa.',
  alta: 'Muito longe: quase parado quando o mapa anda.',
}

type HoraEscolhida = Periodo | 'cena'
const HORAS: readonly OpcaoDoSeg<Periodo>[] = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'tarde', rotulo: 'Tarde' },
  { valor: 'noite', rotulo: 'Noite' },
]
const HORAS_DO_FUNDO: readonly OpcaoDoSeg<HoraEscolhida>[] = [{ valor: 'cena', rotulo: 'Da cena' }, ...HORAS]
const HORAS_DA_VISTA: readonly OpcaoDoSeg<HoraEscolhida>[] = [{ valor: 'cena', rotulo: 'Da pintura' }, ...HORAS]

type AjusteComBarra = 'tamanho' | 'desfoque' | 'escuro'
/** Menor que isto, a pintura da vista do alto não cobriria a tela (`lugarDaPaisagem`). */
const MENOR_VISTA_DO_ALTO = 70
/** As faixas são as que o arquivo aceita (`lib/doMapFile/vistaDoArquivo.ts`). */
const AJUSTES: readonly { readonly id: AjusteComBarra; readonly nome: string; readonly min: number; readonly max: number; readonly passo: number; readonly unidade: string }[] = [
  { id: 'tamanho', nome: 'Tamanho', min: 40, max: 200, passo: 5, unidade: '%' },
  { id: 'desfoque', nome: 'Desfoque', min: 0, max: 12, passo: 1, unidade: '' },
  { id: 'escuro', nome: 'Escuro', min: 0, max: 90, passo: 5, unidade: '%' },
]

/** As faixas da força: a mesma do arquivo (`VIDA_MIN` a `VIDA_MAX`). */
const PASSO_DA_VIDA = 5

const nomeDe = (id: string): string => (ehFundoDaCena(id) ? FICHA_DO_FUNDO[id].nome : ehVistaDoAlto(id) ? NOME_DA_VISTA[id] : 'De outra versão')

/**
 * O fundo novo nasce na altura de fábrica dele e na cor de fábrica; a hora e a areia pintada ficam, e o ajuste fino também
 * entre fundos do mesmo tipo. O que se mexe nasce vivo; entre dois que se mexem, fica como o mestre deixou, parado ou não.
 */
function trocar(antes: LadoDeFora | undefined, paisagem: IdDoFundo | IdDaPaisagem): LadoDeFora {
  const mesmoTipo = antes !== undefined && ehFundoDaCena(antes.paisagem) === ehFundoDaCena(paisagem)
  const vida = vidaDoFundo(paisagem) === null ? undefined : antes !== undefined && vidaDoFundo(antes.paisagem) !== null ? antes.vida : VIDA_DE_FABRICA
  return {
    paisagem,
    altura: ehFundoDaCena(paisagem) ? FICHA_DO_FUNDO[paisagem].altura : 'media',
    ...(antes?.hora === undefined ? {} : { hora: antes.hora }),
    // Fora do mar ela só espera: de volta ao mar, as ilhas estão lá.
    ...(antes?.areia === undefined ? {} : { areia: antes.areia }),
    ...(mesmoTipo && antes.fino !== undefined ? { fino: antes.fino } : {}),
    ...(mesmoTipo && antes.noEscuro !== undefined ? { noEscuro: antes.noEscuro } : {}),
    ...(vida === undefined ? {} : { vida }),
  }
}

/** A miniatura é o próprio desenho em pequeno, feito só quando entra na vista; até lá, a cor de fábrica. */
function Miniatura({ id }: { id: IdDoFundo | IdDaPaisagem }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const [pronta, setPronta] = useState(false)
  useEffect(() => {
    const canvas = ref.current
    if (canvas === null) return
    let vivo = true
    const observador = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return
      observador.disconnect()
      const desenho = ehFundoDaCena(id) ? miniaturaDoFundo(id) : miniaturaDaVistaDoAlto(id)
      desenho
        .then((imagem) => {
          if (!vivo || imagem === null) return
          canvas.width = imagem.width
          canvas.height = imagem.height
          canvas.getContext('2d')?.drawImage(imagem, 0, 0)
          setPronta(true)
        })
        .catch((erro: unknown) => console.error('[fundo] a miniatura falhou', erro))
    })
    observador.observe(canvas)
    return () => {
      vivo = false
      observador.disconnect()
    }
  }, [id])
  return (
    <span className="lb-fundo__figura" style={ehFundoDaCena(id) ? { backgroundColor: FICHA_DO_FUNDO[id].cor } : undefined}>
      <canvas ref={ref} aria-hidden="true" data-pronta={pronta} />
    </span>
  )
}

function Opcao({ id, nome, escolhida, focavel, pintando, onEscolher }: { id: IdDoFundo | IdDaPaisagem | null; nome: string; escolhida: boolean; focavel: boolean; pintando: boolean; onEscolher: () => void }) {
  return (
    <button type="button" role="radio" className="lb-fundo__opcao" aria-checked={escolhida} tabIndex={focavel ? 0 : -1} data-fundo={id ?? 'nenhum'} onClick={onEscolher}>
      {id === null ? <span className="lb-fundo__figura lb-fundo__figura--sem" /> : <Miniatura id={id} />}
      {pintando && <span className="lb-fundo__pintando" aria-hidden="true">{T.naMiniatura}</span>}
      <span className="lb-fundo__nome">{nome}</span>
    </button>
  )
}

function Ajustes({ fora }: { fora: LadoDeFora }) {
  const setFora = useMapStore((s) => s.setLadoDeFora)
  const corId = useId()
  const efeito = efeitoDeFora(fora)
  const ficha = ehFundoDaCena(fora.paisagem) ? FICHA_DO_FUNDO[fora.paisagem] : null
  const frase = ficha === null ? frasedeFora(efeito, 'de um jogador') : null
  const alturaNaTela = ficha === null && fora.altura === 'rente' ? 'baixa' : fora.altura
  const escolherHora = (hora: HoraEscolhida) => {
    const { hora: _antes, ...resto } = fora
    setFora(hora === 'cena' ? resto : { ...resto, hora })
  }
  const semCor = () => {
    const { cor: _antes, ...resto } = fora
    setFora(resto)
  }
  const semFino = () => {
    const { fino: _antes, ...resto } = fora
    setFora(resto)
  }
  const ajustar = (id: AjusteComBarra, valor: number) => {
    const fino: AjusteFinoDeFora = { ...fora.fino, [id]: valor }
    setFora({ ...fora, fino }, `fundo:${id}`)
  }
  return (
    <div className="lb-fundo__ajustes">
      <div className="lb-field">
        <CampoSeg rotulo={T.altura} opcoes={ficha === null ? ALTURAS_DO_ALTO : ALTURAS} valor={alturaNaTela} onChange={(altura) => setFora({ ...fora, altura })} />
        <p className="lb-field__hint" aria-live="polite">{DICA_DA_ALTURA[alturaNaTela]}</p>
      </div>
      <div className="lb-field">
        <label className="lb-fundo__rotulo" htmlFor={corId}>{ficha === null ? 'Cor da vista' : `Cor ${ficha.daCor}`}</label>
        <div className="lb-fundo__cor">
          <CampoDeCorComPipeta id={corId} value={fora.cor ?? ficha?.cor ?? '#8899aa'} onChange={(cor) => setFora({ ...fora, cor }, 'fundo:cor')} />
          <button type="button" className="lb-btn lb-btn--compact" disabled={fora.cor === undefined} onClick={semCor}>{T.voltarACor}</button>
        </div>
      </div>
      <div className="lb-field">
        {ficha?.semHora === undefined ? (
          <CampoSeg rotulo={T.hora} opcoes={ficha === null ? HORAS_DA_VISTA : HORAS_DO_FUNDO} valor={fora.hora ?? 'cena'} onChange={escolherHora} />
        ) : (
          <>
            <span className="lb-fundo__rotulo">{T.hora}</span>
            <p className="lb-field__hint">{ficha.semHora}</p>
          </>
        )}
        <p className="lb-field__hint">{T.dicaDaHora}</p>
      </div>
      <div className="lb-fundo__barras">
        {AJUSTES.map(({ id, nome, min, max, passo, unidade }) => (
          <label key={id} className="lb-fundo__barra">
            <span>{nome}</span>
            <input className="lb-range" type="range" min={ficha === null && id === 'tamanho' ? MENOR_VISTA_DO_ALTO : min} max={max} step={passo} value={efeito[id]} onChange={(e) => ajustar(id, Number(e.target.value))} />
            <output>{efeito[id]}{unidade}</output>
          </label>
        ))}
        {fora.fino !== undefined && <button type="button" className="lb-btn lb-btn--compact lb-fundo__voltar" onClick={semFino}>{T.voltarAoAjuste}</button>}
      </div>
      {frase !== null && <p className={frase.bom ? 'lb-fundo__aviso lb-fundo__aviso--bom' : 'lb-fundo__aviso'}>{frase.texto}</p>}
    </div>
  )
}

/** O FUNDO QUE SE MEXE (27/12/2026): as ondas, as nuvens e o vento, com a força. Só nos fundos que têm o que mexer. */
function VidaDoFundo({ fora }: { fora: LadoDeFora }) {
  const setFora = useMapStore((s) => s.setLadoDeFora)
  const dicaId = useId()
  const ultima = useRef(VIDA_DE_FABRICA)
  const frase = vidaDoFundo(fora.paisagem)
  if (frase === null) return null
  const ligar = (liga: boolean) => {
    const { vida: antes, ...resto } = fora
    if (antes !== undefined) ultima.current = antes
    setFora(liga ? { ...resto, vida: ultima.current } : resto)
  }
  return (
    <div className="lb-field">
      <Toggle label={T.seMexe} checked={fora.vida !== undefined} onChange={ligar} describedBy={dicaId} />
      {fora.vida !== undefined && (
        <label className="lb-fundo__barra">
          <span>{T.forca}</span>
          <input className="lb-range" type="range" min={VIDA_MIN} max={VIDA_MAX} step={PASSO_DA_VIDA} value={fora.vida} onChange={(e) => setFora({ ...fora, vida: Number(e.target.value) }, 'fundo:vida')} />
          <output>{fora.vida}%</output>
        </label>
      )}
      <p id={dicaId} className="lb-field__hint lb-field__hint--fixa">{fora.vida === undefined ? T.parado : `${frase} ${T.menosMovimento}`}</p>
    </div>
  )
}

/** A peça de Chão que tapa o fundo: escolhida no mapa e com a ficha dela aberta, onde o mestre a esconde ou apaga. */
function escolherOChao(id: string): void {
  const mapa = useMapStore.getState()
  if (mapa.pisoAtivo !== 0) mapa.setPisoAtivo(0)
  mapa.setSelection(selectionOfItem({ kind: 'floor', id }))
  useLivroDoMestreStore.getState().abrirPagina('ficha')
}

/** O pincel de areia da ferramenta Água, já apontado para o mar do fundo, no térreo (é lá que ela mora). */
function pintarAreia(): void {
  const mapa = useMapStore.getState()
  if (mapa.pisoAtivo !== 0) mapa.setPisoAtivo(0)
  mapa.setActiveTool('agua')
  useFerramentaDaAgua.getState().setAreiaNoFundo(true)
  useLivroDoMestreStore.getState().abrirPagina('ficha')
}

/** Por que o fundo não aparece dentro do mapa, com o botão que resolve. */
function AvisoDoChao({ noEscuro }: { noEscuro: boolean }) {
  const map = useMapStore((s) => s.map)
  const soltarOChao = useMapStore((s) => s.setSceneOffFloor)
  const textoId = useId()
  const cobre = useMemo(() => chaoQueCobreOMapa(map), [map])
  if (cobre === null && (noEscuro || !cenaTemChao(map) || foraDoChaoLivre(map))) return null
  return (
    <div className="lb-field">
      <p id={textoId} className="lb-field__hint lb-field__hint--fixa">{cobre === null ? T.soNoChao : T.chaoCobre}</p>
      <button type="button" className="lb-btn lb-btn--compact" aria-describedby={textoId} onClick={() => (cobre === null ? soltarOChao('free') : escolherOChao(cobre))}>
        {cobre === null ? T.emVoltaDoChao : T.escolherOChao}
      </button>
    </div>
  )
}

/**
 * O FUNDO DA CENA (26/12/2026) na página "Esta cena" do Livro: o único lugar que o escolhe, por miniaturas. Os 15 fundos
 * novos e as três vistas do alto (o antigo "Lado de fora"). Grava em `MapData.ladoDeFora`, com desfazer. "Mostrar no meu
 * mapa" é só deste computador (`stores/fundoNoEditorStore.ts`).
 */
export function FundoDaCena() {
  const fora = useMapStore((s) => s.map.ladoDeFora)
  const setFora = useMapStore((s) => s.setLadoDeFora)
  const cenaEscura = useMapStore((s) => s.map.dark === true)
  const mostrar = useFundoNoEditor((s) => s.mostrar)
  const definirMostrar = useFundoNoEditor((s) => s.definir)
  const sendoPintado = useFundoSendoPintado((s) => s.pintando)
  const doAltoId = useId()
  const dicaId = useId()
  const noEscuroId = useId()
  const areiaId = useId()
  const ligado = fora !== undefined && fora.desligado !== true ? fora : undefined
  const escolhido = ligado?.paisagem ?? null
  const pintando = sendoPintado && mostrar && escolhido !== null
  const noEscuro = ligado !== undefined && !cenaEscura && fundoNoLugarDoEscuro(ligado)
  const mudarNoEscuro = (valor: boolean) => {
    if (ligado === undefined) return
    const { noEscuro: _antes, ...resto } = ligado
    // O valor de fábrica não vai para o arquivo.
    setFora(valor === fundoNoLugarDoEscuro(resto) ? resto : { ...resto, noEscuro: valor })
  }
  const escolher = (id: IdDoFundo | IdDaPaisagem | null) => {
    if (id === escolhido) return
    setFora(id === null ? undefined : trocar(fora, id))
  }
  const opcao = (id: IdDoFundo | IdDaPaisagem | null) => (
    <Opcao key={id ?? 'nenhum'} id={id} nome={id === null ? T.sem : nomeDe(id)} escolhida={id === escolhido} focavel={id === escolhido} pintando={pintando && id === escolhido} onEscolher={() => escolher(id)} />
  )
  return (
    <div className="gr-paginas gr-paginas__corpo">
      <FichaDaPagina id="fundo-da-cena" titulo={T.titulo} icone="imagem" padrao={false} lazy resumo={escolhido === null ? T.sem : nomeDe(escolhido)}>
        <div className="lb-fundo">
          <p className="lb-field__hint">{T.sobre}</p>
          <div role="radiogroup" aria-label={T.titulo} className="lb-fundo__galeria" onKeyDown={andarPelosRadios}>
            <div className="lb-fundo__grade">{[null, ...FUNDOS_DA_CENA].map(opcao)}</div>
            <h4 className="lb-fundo__divisa" id={doAltoId}>{T.doAlto}</h4>
            <div className="lb-fundo__grade" role="group" aria-labelledby={doAltoId}>{PAISAGENS.map(opcao)}</div>
          </div>
          <p role="status" className="lb-sr-only">{pintando ? T.pintando : ''}</p>
          {ligado !== undefined && (
            <>
              {fundoComAreia(ligado) && (
                <div className="lb-field">
                  <button type="button" className="lb-btn" aria-describedby={areiaId} onClick={pintarAreia}>{T.areia}</button>
                  <p id={areiaId} className="lb-field__hint">{T.dicaDaAreia}</p>
                </div>
              )}
              <AvisoDoChao noEscuro={noEscuro} />
              <VidaDoFundo fora={ligado} />
              <div className="lb-field">
                <Toggle label={T.noEscuro} checked={noEscuro} disabled={cenaEscura} onChange={mudarNoEscuro} describedBy={noEscuroId} />
                <p id={noEscuroId} className="lb-field__hint lb-field__hint--fixa">{cenaEscura ? T.cenaEscura : noEscuro ? T.comNoEscuro : T.semNoEscuro}</p>
              </div>
              <Ajustes fora={ligado} />
              <div className="lb-field">
                <Toggle label={T.noMeuMapa} checked={mostrar} onChange={definirMostrar} describedBy={mostrar ? undefined : dicaId} />
                {!mostrar && <p id={dicaId} className="lb-field__hint">{T.escondido}</p>}
              </div>
            </>
          )}
        </div>
      </FichaDaPagina>
    </div>
  )
}
