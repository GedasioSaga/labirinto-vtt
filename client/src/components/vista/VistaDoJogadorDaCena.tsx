import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { cleanFloorLabel, FLOOR_BUILDING_MAX_LENGTH, FLOOR_LABEL_MAX_LENGTH } from '../../lib/buildingFloors'
import { IMAGEM_DA_VISTA_MAX } from '../../lib/doMapFile/vistaDoArquivo'
import { RETRATO_A, RETRATO_L } from '../../lib/vista/arteDaVista'
import { quadroDoRetrato } from '../../lib/vista/comporRetrato'
import { andaresDoPredio, andaresNaImagem, avisoDoSecreto, divisasIguais, efeitoDeFora, frasedeFora, MAX_ANDARES_DO_RETRATO, ordemDosAndares, retratoQueVale } from '../../regras/vistaDoPredio'
import { hostWorldOf } from '../../stores/aventura/seletores'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { PAISAGENS, type AberturaParaBaixo, type AlturaDoPiso, type DivisaDoAndar, type IdDaPaisagem, type MapData, type RetratoDoPredio } from '../../types/map'
import { Toggle } from '../Toggle'
import { ContornoDaAberturaNoMapa, LEGENDA_DO_CONTORNO } from './ContornoDaAberturaNoMapa'
import './vistaDoJogador.css'

/** Os textos da vista do jogador moram aqui, junto do único lugar que os mostra. */
const T = {
  titulo: 'A vista do jogador',
  andar: 'Andar do prédio',
  predio: 'Prédio',
  rotulo: 'Nome do andar (até 4 letras)',
  secreto: 'Andar secreto',
  retrato: 'Retrato do prédio',
  semRetrato: 'Sem retrato',
  farol: 'Farol',
  minha: 'Enviar a minha',
  arraste: 'Agora arraste cada linha até o andar dela.',
  nomes: 'Nomes',
  iguais: 'Iguais aos seus',
  semNumero: 'Sem número',
  mostrarSem: 'Mostrar sem números',
  naoEntrega: 'Os números não entregam. Confira a emenda do desenho na tela de um jogador.',
  fora: 'Lado de fora',
  paisagem: 'Paisagem',
  altura: 'Altura',
  abertura: 'Abertura',
  porAbertura: 'Abrir para o andar de baixo',
  daqui: 'Daqui os jogadores podem ver o andar de baixo, até a beira da abertura.',
  parada: 'Imagem parada',
  paradaSobre: 'Cenário bonito. Nunca mostra quem está lá.',
  aoVivo: 'Ao vivo',
  aoVivoSobre: 'Mostra o guarda andando. Pesa mais no computador do jogador.',
  recomendado: 'Recomendado',
  motivo: 'Motivo: ver quem passa embaixo.',
  novidade: 'O programa já faz o ao vivo entre pisos da mesma cena. A novidade é entre cenas diferentes.',
  secretoAbaixo: 'Este andar é secreto: pela abertura os jogadores vão vê-lo.',
  tirar: 'Tirar',
  outra: 'Outra abertura',
} as const

const NOME_DA_PAISAGEM: Readonly<Record<IdDaPaisagem, string>> = { ceuAlto: 'Céu alto', telhados: 'Telhados à noite', mar: 'Mar com neblina' }
const ALTURAS: readonly { id: AlturaDoPiso; nome: string }[] = [
  { id: 'baixa', nome: 'Baixa' },
  { id: 'media', nome: 'Média' },
  { id: 'alta', nome: 'Alta' },
]
const FUNDOS: readonly { id: AberturaParaBaixo['fundo']; nome: string }[] = [
  { id: 'andar', nome: 'O andar de baixo' },
  { id: 'nada', nome: 'Escuro' },
  { id: 'brasa', nome: 'Brasa' },
  { id: 'verde', nome: 'Água verde' },
]
const PREVIA_L = 160
/** O arquivo cresce ~4/3 no `data:` em base64: a imagem lida tem de caber no teto do mapa, com folga para o cabeçalho. */
const ARQUIVO_POR_BASE64 = 0.74

/**
 * Os andares do prédio desta cena, em todas as cenas carregadas, e o retrato que vale (o mais novo): a mesma conta
 * do corte da jogadora (`regras/vistaDoPredio.ts`), para o aviso do secreto falar da lista que ela recebe.
 */
function usarPredio(map: MapData) {
  const adventure = useAdventureStore((s) => s.adventure)
  const cache = useAdventureStore((s) => s.cache)
  const activeSceneId = useAdventureStore((s) => s.activeSceneId)
  return useMemo(() => {
    const mundo = hostWorldOf({ adventure, cache, activeSceneId }, map)
    const cenas = [mundo.open, ...mundo.background]
    const andares = andaresDoPredio(map, cenas.map((c) => c.map))
    const retrato = retratoQueVale(andares)
    // A cena sem id (mapa solto, sem aventura) não pode ser o andar de baixo: a abertura guarda o id.
    const outras = cenas.flatMap((c) => (c.sceneId === null || c.sceneId === mundo.open.sceneId ? [] : [{ sceneId: c.sceneId, name: c.name, map: c.map }]))
    return { cenas: outras, andares, retrato }
  }, [adventure, cache, activeSceneId, map])
}

function PreviaDoRetrato({ retrato }: { retrato: RetratoDoPredio }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [carregou, setCarregou] = useState(0)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d') ?? null
    if (c === null || ctx === null) return
    const quadro = quadroDoRetrato(retrato.imagem, retrato.ajuste, () => setCarregou((n) => n + 1))
    ctx.clearRect(0, 0, c.width, c.height)
    if (quadro !== null) ctx.drawImage(quadro, 0, 0, c.width, c.height)
    // As divisas ficam à vista no ajuste: uma linha por andar, com o nome.
    ctx.font = '600 11px system-ui, sans-serif'
    for (const d of retrato.divisas) {
      const y = d.fim * c.height
      ctx.fillStyle = 'rgb(255 214 120 / 0.95)'
      ctx.fillRect(0, y - 1, c.width, 2)
      ctx.fillText(d.rotulo, 4, y - 4)
    }
  }, [retrato, carregou])
  return <canvas ref={ref} className="lb-vista__previa" width={PREVIA_L} height={Math.round((PREVIA_L * RETRATO_A) / RETRATO_L)} aria-label={T.retrato} />
}

function lerImagem(e: ChangeEvent<HTMLInputElement>, aoLer: (dados: string) => void): void {
  const arquivo = e.target.files?.[0]
  e.target.value = ''
  if (arquivo === undefined || !arquivo.type.startsWith('image/') || arquivo.size > IMAGEM_DA_VISTA_MAX * ARQUIVO_POR_BASE64) return
  const leitor = new FileReader()
  leitor.onload = () => {
    if (typeof leitor.result === 'string' && leitor.result.startsWith('data:image/')) aoLer(leitor.result)
  }
  leitor.readAsDataURL(arquivo)
}

function RetratoDoPredioControls({ andares, retrato }: { andares: { rotulo: string; secreto: boolean }[]; retrato: RetratoDoPredio | undefined }) {
  const setRetrato = useMapStore((s) => s.setRetratoDoPredio)
  const [acabouDeEnviar, setAcabouDeEnviar] = useState(false)
  const novo = (imagem: string): Omit<RetratoDoPredio, 'em'> => ({ imagem, divisas: divisasIguais(ordemDosAndares(andares, []).map((a) => a.rotulo)), ...(retrato?.nomes === undefined ? {} : { nomes: retrato.nomes }) })
  const mudar = (m: Partial<Omit<RetratoDoPredio, 'em'>>, juntar?: string) => {
    if (retrato !== undefined) setRetrato({ ...retrato, ...m }, juntar)
  }
  const naImagem = retrato === undefined ? [] : andaresNaImagem(ordemDosAndares(andares, retrato.divisas), retrato.divisas)
  const aviso = retrato === undefined ? null : avisoDoSecreto(naImagem, retrato.nomes)
  const divisa = (d: DivisaDoAndar, fim: number) => mudar({ divisas: (retrato?.divisas ?? []).map((x) => (x.rotulo === d.rotulo ? { ...x, fim } : x)) }, `divisa:${d.rotulo}`)
  return (
    <fieldset className="lb-vista__grupo">
      <legend>{T.retrato}</legend>
      <div className="lb-vista__linha" role="group" aria-label={T.retrato}>
        <button type="button" className="lb-btn lb-btn--compact" aria-pressed={retrato === undefined} onClick={() => setRetrato(undefined)}>{T.semRetrato}</button>
        <button type="button" className="lb-btn lb-btn--compact" aria-pressed={retrato?.imagem === 'farol'} onClick={() => setRetrato(novo('farol'))}>{T.farol}</button>
        <label className="lb-vista__enviar">
          {T.minha}
          <input type="file" accept="image/*" onChange={(e) => lerImagem(e, (dados) => { setRetrato(novo(dados)); setAcabouDeEnviar(true) })} />
        </label>
      </div>
      {retrato !== undefined && (
        <>
          {acabouDeEnviar && <p className="lb-vista__dica" role="status">{T.arraste}</p>}
          <div className="lb-vista__retrato">
            <PreviaDoRetrato retrato={retrato} />
            <div className="lb-vista__divisas">
              {ordemDosAndares(andares, retrato.divisas).map((a) => {
                const d = retrato.divisas.find((x) => x.rotulo === a.rotulo)
                return d === undefined ? null : (
                  <label key={a.rotulo}>
                    {a.rotulo}
                    {a.secreto ? ' (secreto)' : ''}
                    <input className="lb-range" type="range" min={0} max={1} step={0.01} value={d.fim} onChange={(e) => divisa(d, Number(e.target.value))} />
                  </label>
                )
              })}
              {!retrato.imagem.startsWith('data:') ? null : (
                <label>
                  Tamanho
                  <input className="lb-range" type="range" min={0.5} max={3} step={0.05} value={retrato.ajuste?.k ?? 1} onChange={(e) => mudar({ ajuste: { cx: retrato.ajuste?.cx ?? 0.5, cy: retrato.ajuste?.cy ?? 0.5, k: Number(e.target.value) } }, 'ajuste')} />
                </label>
              )}
            </div>
          </div>
          <div className="lb-field">
            <span className="lb-label" id="lb-vista-nomes">{T.nomes}</span>
            <div className="lb-seg" role="radiogroup" aria-labelledby="lb-vista-nomes">
              <button type="button" role="radio" className="lb-seg__option" aria-checked={retrato.nomes !== 'semNumero'} onClick={() => mudar({ nomes: undefined })}>{T.iguais}</button>
              <button type="button" role="radio" className="lb-seg__option" aria-checked={retrato.nomes === 'semNumero'} onClick={() => mudar({ nomes: 'semNumero' })}>{T.semNumero}</button>
            </div>
          </div>
          {aviso?.tipo === 'entrega' && (
            <p className="lb-vista__aviso lb-vista__aviso--ruim" role="alert">
              Os números entregam o andar secreto: pula de {aviso.de} para {aviso.para}.{' '}
              <button type="button" className="lb-btn lb-btn--compact" onClick={() => mudar({ nomes: 'semNumero' })}>{T.mostrarSem}</button>
            </p>
          )}
          {aviso?.tipo === 'naoEntrega' && <p className="lb-vista__aviso lb-vista__aviso--bom">{T.naoEntrega}</p>}
          {andares.length > MAX_ANDARES_DO_RETRATO && <p className="lb-vista__aviso lb-vista__aviso--ruim">O retrato mostra até {MAX_ANDARES_DO_RETRATO} andares.</p>}
        </>
      )}
    </fieldset>
  )
}

function LadoDeForaControls({ fora }: { fora: MapData['ladoDeFora'] }) {
  const setFora = useMapStore((s) => s.setLadoDeFora)
  const frase = fora === undefined ? null : frasedeFora(efeitoDeFora(fora), 'de um jogador')
  return (
    <fieldset className="lb-vista__grupo">
      <legend>{T.fora}</legend>
      <Toggle label="Mostrar a paisagem além da beira do prédio" checked={fora !== undefined} onChange={(ligado) => setFora(ligado ? { paisagem: 'ceuAlto', altura: 'media' } : undefined)} />
      {fora !== undefined && (
        <>
          <label className="lb-vista__linha">
            {T.paisagem}
            <select className="lb-input" value={fora.paisagem} onChange={(e) => setFora({ ...fora, paisagem: PAISAGENS.find((p) => p === e.target.value) ?? fora.paisagem })}>
              {PAISAGENS.map((p) => <option key={p} value={p}>{NOME_DA_PAISAGEM[p]}</option>)}
            </select>
          </label>
          <label className="lb-vista__linha">
            {T.altura}
            <select className="lb-input" value={fora.altura} onChange={(e) => setFora({ ...fora, altura: ALTURAS.find((a) => a.id === e.target.value)?.id ?? fora.altura })}>
              {ALTURAS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          <label className="lb-vista__linha">
            Desfoque
            <input className="lb-range" type="range" min={0} max={12} step={1} value={efeitoDeFora(fora).desfoque} onChange={(e) => setFora({ ...fora, fino: { ...fora.fino, desfoque: Number(e.target.value) } }, 'fora:desfoque')} />
          </label>
          {frase !== null && <p className={frase.bom ? 'lb-vista__aviso lb-vista__aviso--bom' : 'lb-vista__aviso lb-vista__aviso--ruim'}>{frase.texto}</p>}
        </>
      )}
    </fieldset>
  )
}

function AberturaControls({ abertura, cenas }: { abertura: AberturaParaBaixo; cenas: { sceneId: string; name: string; map: MapData }[] }) {
  const mudar = useMapStore((s) => s.mudarAbertura)
  const tirar = useMapStore((s) => s.tirarAbertura)
  const deBaixo = cenas.find((c) => c.sceneId === abertura.cenaDeBaixo)
  return (
    <div className="lb-vista__abertura">
      <label className="lb-vista__linha">
        Andar de baixo
        <select className="lb-input" value={abertura.cenaDeBaixo ?? ''} onChange={(e) => mudar(abertura.id, { cenaDeBaixo: e.target.value === '' ? undefined : e.target.value })}>
          <option value="">Nenhum</option>
          {cenas.map((c) => <option key={c.sceneId} value={c.sceneId}>{c.name}{c.map.andar === undefined ? '' : ` (${c.map.andar.rotulo})`}</option>)}
        </select>
      </label>
      {deBaixo?.map.andar?.secreto === true && <p className="lb-vista__aviso lb-vista__aviso--ruim">{T.secretoAbaixo}</p>}
      <label className="lb-vista__linha">
        Fundo
        <select className="lb-input" value={abertura.fundo} onChange={(e) => mudar(abertura.id, { fundo: FUNDOS.find((f) => f.id === e.target.value)?.id ?? abertura.fundo })}>
          {FUNDOS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
      </label>
      <div className="lb-vista__mostrar" role="radiogroup" aria-label="O que se vê lá embaixo">
        <label><input type="radio" checked={abertura.mostrar === 'parada'} onChange={() => mudar(abertura.id, { mostrar: 'parada' })} /><b>{T.parada}</b> {T.paradaSobre}</label>
        <label><input type="radio" checked={abertura.mostrar === 'aoVivo'} onChange={() => mudar(abertura.id, { mostrar: 'aoVivo' })} /><b>{T.aoVivo}</b> <span className="lb-vista__selo">{T.recomendado}</span> {T.aoVivoSobre} {T.motivo}</label>
        <p className="lb-vista__dica">{T.novidade}</p>
      </div>
      <div className="lb-seg" role="radiogroup" aria-label="De onde se vê">
        <button type="button" role="radio" className="lb-seg__option" aria-checked={abertura.deOnde === 'beira'} onClick={() => mudar(abertura.id, { deOnde: 'beira' })}>Só na beira</button>
        <button type="button" role="radio" className="lb-seg__option" aria-checked={abertura.deOnde === 'qualquer'} onClick={() => mudar(abertura.id, { deOnde: 'qualquer' })}>De qualquer lugar</button>
      </div>
      <label className="lb-vista__linha">
        {T.altura}
        <select className="lb-input" value={abertura.altura} onChange={(e) => mudar(abertura.id, { altura: ALTURAS.find((a) => a.id === e.target.value)?.id ?? abertura.altura })}>
          {ALTURAS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
      </label>
      <p className="lb-vista__dica">{T.daqui}</p>
      <button type="button" className="lb-btn lb-btn--compact lb-vista__tirar" onClick={() => tirar(abertura.id)}>{T.tirar}</button>
    </div>
  )
}

/**
 * A VISTA DO JOGADOR (item 10) na página "Esta cena" do Livro: o andar do prédio (com o secreto), o retrato do prédio,
 * o lado de fora e as aberturas para o andar de baixo. Cada mudança tem desfazer (`stores/mapa/fatiaDaVista.ts`); o
 * que cada jogadora vê sai cortado pela sessão (`net/vistaDoPredioNoHost.ts`).
 */
export function VistaDoJogadorDaCena() {
  const map = useMapStore((s) => s.map)
  const setSceneFloor = useMapStore((s) => s.setSceneFloor)
  const porAbertura = useMapStore((s) => s.porAberturaEm)
  const { cenas, andares, retrato } = usarPredio(map)
  const [origem, setOrigem] = useState('')
  const [outra, setOutra] = useState(false)
  const [contorno, setContorno] = useState(true)
  const aberturas = map.aberturas ?? []
  const andar = map.andar
  const origens = [...map.regions.filter((r) => r.room !== undefined && r.points.length >= 3).map((r) => ({ id: r.id, nome: r.room?.name ?? 'Sala' })), ...(map.abismos ?? []).map((a, i) => ({ id: a.id, nome: `Buraco ${i + 1}` }))].filter((o) => !(map.aberturas ?? []).some((a) => a.id === o.id))
  return (
    <section className="lb-vista" aria-label={T.titulo}>
      <h3 className="lb-vista__titulo">{T.titulo}</h3>
      <fieldset className="lb-vista__grupo">
        <legend>{T.andar}</legend>
        <label className="lb-vista__linha">
          {T.predio}
          <input className="lb-input" value={andar?.predio ?? ''} maxLength={FLOOR_BUILDING_MAX_LENGTH} onChange={(e) => setSceneFloor(e.target.value.trim() === '' ? undefined : { predio: e.target.value, rotulo: andar?.rotulo ?? 'T', ...(andar?.secreto === true ? { secreto: true } : {}) })} />
        </label>
        {andar !== undefined && (
          <>
            <label className="lb-vista__linha">
              {T.rotulo}
              <input className="lb-input" value={andar.rotulo} maxLength={FLOOR_LABEL_MAX_LENGTH} onChange={(e) => setSceneFloor({ ...andar, rotulo: cleanFloorLabel(e.target.value) || andar.rotulo })} />
            </label>
            <Toggle label={T.secreto} checked={andar.secreto === true} onChange={(ligado) => { const { secreto: _fora, ...resto } = andar; setSceneFloor(ligado ? { ...resto, secreto: true } : resto) }} />
          </>
        )}
      </fieldset>
      {andar !== undefined && <RetratoDoPredioControls andares={andares} retrato={retrato} />}
      <LadoDeForaControls fora={map.ladoDeFora} />
      <fieldset className="lb-vista__grupo">
        <legend>{T.abertura}</legend>
        {aberturas.map((a) => <AberturaControls key={a.id} abertura={a} cenas={cenas} />)}
        {aberturas.length > 0 && (
          <label className="lb-switch lb-vista__legenda">
            <span className="lb-vista__linha">
              <span className="lb-vista__quadradinho" aria-hidden="true" />
              {LEGENDA_DO_CONTORNO}
            </span>
            <span className="lb-switch__track">
              <input className="lb-switch__input" type="checkbox" checked={contorno} onChange={(e) => setContorno(e.target.checked)} />
            </span>
          </label>
        )}
        {contorno && aberturas.length > 0 && <ContornoDaAberturaNoMapa aberturas={aberturas} casa={map.grid} cenas={cenas} />}
        {origens.length > 0 && aberturas.length > 0 && !outra && (
          <button type="button" className="lb-btn lb-btn--compact lb-vista__outra" onClick={() => setOutra(true)}>{T.outra}</button>
        )}
        {origens.length > 0 && (aberturas.length === 0 || outra) && (
          <div className="lb-vista__linha">
            <select className="lb-input" value={origem} onChange={(e) => setOrigem(e.target.value)} aria-label="Sala ou buraco">
              <option value="">Sala ou buraco…</option>
              {origens.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </select>
            <button type="button" className="lb-btn lb-btn--compact" disabled={origem === ''} onClick={() => { porAbertura(origem); setOrigem(''); setOutra(false) }}>{T.porAbertura}</button>
          </div>
        )}
      </fieldset>
    </section>
  )
}
