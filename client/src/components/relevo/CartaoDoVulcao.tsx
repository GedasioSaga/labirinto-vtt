import { useState, type ReactNode } from 'react'
import { outraSemente } from '../../regras/relevo/gestos'
import { ANDARES_MAX, dizerAltura, LIMITES_DO_VULCAO, metrosDe, RAIO_DA_MONTANHA, TETO } from '../../regras/relevo/medidas'
import { degrausDaMontanha } from '../../regras/relevo/montanha'
import { cenaDoRelevo, type RelevoNoMapa } from '../../regras/relevo/noMapa'
import { alturaDoPedido, alturaPeloTamanho, danoDaLavaDoVulcao, lugarDoVulcao, mudarAtividade, mudarDanoDaLava, mudarErupcao, mudarVulcao, TAMANHOS_DO_VULCAO, type MudancaDoVulcao } from '../../regras/relevo/vulcao'
import { useFerramentaDoRelevo, type VulcaoNovo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { fazerOVulcao } from '../../stores/vulcaoPronto'
import type { MapData } from '../../types/map'
import type { MontanhaDoRelevo } from '../../types/mapa/relevo'
import type { AtividadeDoVulcao, VulcaoDaMontanha } from '../../types/mapa/vulcao'
import { CollapsibleSection } from '../CollapsibleSection'
import { Cabeca } from '../cidade/Cabeca'
import { Regua } from '../cidade/Regua'
import { LavaQueFereNoCartao } from '../LavaQueFere'
import { ErupcaoNoCartao } from './ErupcaoNoCartao'
import { Chave, Opcoes } from './EscolhasDoRelevo'
import { usePlantasDoPiso } from './PlantasDoRelevo'

/**
 * O CARTÃO DO VULCÃO (tecla 9 do Relevo): o próximo, com o botão que o põe no lugar mais livre, ou o que o clique pegou. O que se mexe mais
 * fica à vista (tamanho, rios de lava, atividade, semente); o resto, em "Mais escolhas".
 */

const ATIVIDADES: readonly { readonly valor: AtividadeDoVulcao; readonly nome: string }[] = [{ valor: 'dormindo', nome: 'Dormindo' }, { valor: 'fumegando', nome: 'Fumegando' }, { valor: 'erupcao', nome: 'Erupção' }]
const O_QUE_FAZ: Readonly<Record<AtividadeDoVulcao, string>> = {
  dormindo: 'A lava esfriou: crosta escura, sem brilho, e a ficha passa por cima.',
  fumegando: 'A lava anda devagar, clareia pouco e barra a passagem. Uma fumaça fina sobe da cratera.',
  erupcao: 'A lava corre viva, clareia a noite e barra a passagem. De tempos em tempos ele explode e solta pedras.',
}
const TAMANHOS: readonly { readonly valor: string; readonly nome: string }[] = TAMANHOS_DO_VULCAO.map(({ id, nome }) => ({ valor: id, nome }))
const tamanhoDo = (raio: number): string => TAMANHOS_DO_VULCAO.find((t) => t.raio === raio)?.id ?? ''
const raioDo = (id: string): number | undefined => TAMANHOS_DO_VULCAO.find((t) => t.id === id)?.raio

const quadrados = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'quadrado' : 'quadrados'}`
const porCento = (n: number): string => `${Math.round(n * 100)}%`
const contarRios = (n: number): string => (n === 0 ? 'Nenhum' : String(n))
const comMetros = (n: number): string => `${dizerAltura(n)} (${metrosDe(n)})`
const deCinza = (n: number): string => (n === 0 ? 'Sem cinza' : `até ${n.toLocaleString('pt-BR')} vezes o tamanho`)

type Medida = keyof typeof LIMITES_DO_VULCAO
interface Escolhas {
  readonly raio: number
  readonly altura: number
  readonly andares: number
  readonly irregular: number
  readonly escadas: boolean
  readonly vulcao: Readonly<Record<Medida, number>>
}
type Mudar = (muda: MudancaDoVulcao, juntar?: string) => void

const Rios = ({ valor, mudar }: { readonly valor: number; readonly mudar: Mudar }) => (
  <Regua id="lb-vulcao-rios" rotulo="Rios de lava" limites={LIMITES_DO_VULCAO.rios} passo={1} dizer={contarRios} valor={valor} aoMudar={(rios, juntar) => mudar({ vulcao: { rios } }, juntar)} />
)

function Atividade({ valor, aoEscolher }: { readonly valor: AtividadeDoVulcao; readonly aoEscolher: (atividade: AtividadeDoVulcao) => void }) {
  return (
    <>
      <Opcoes rotulo="Atividade" opcoes={ATIVIDADES} valor={valor} aoEscolher={aoEscolher} />
      <p className="lb-field__hint">{O_QUE_FAZ[valor]}</p>
    </>
  )
}

/** As medidas que quase ninguém mexe. `daMao`: os andares têm contorno próprio, e as medidas do sorteio não valem mais. `children` = o que só o vulcão novo tem. */
function MaisDoVulcao({ valor: { raio, altura, andares, irregular, escadas, vulcao }, mudar, daMao = false, children }: { readonly valor: Escolhas; readonly mudar: Mudar; readonly daMao?: boolean; readonly children?: ReactNode }) {
  const medida = (nome: Medida, rotulo: string, passo: number, dizer: (n: number) => string) => (
    <Regua id={`lb-vulcao-${nome}`} rotulo={rotulo} limites={LIMITES_DO_VULCAO[nome]} passo={passo} dizer={dizer} valor={vulcao[nome]} aoMudar={(v, juntar) => mudar({ vulcao: { [nome]: v } }, juntar)} />
  )
  return (
    <CollapsibleSection id="relevo-vulcao-mais" title="Mais escolhas" defaultOpen={false} headingLevel={3} lazy>
      {!daMao && <Regua id="lb-vulcao-raio" rotulo="Tamanho exato" limites={RAIO_DA_MONTANHA} passo={0.5} dizer={(r) => `${(r * 2).toLocaleString('pt-BR')} de ponta a ponta`} valor={raio} aoMudar={(v, juntar) => mudar({ raio: v }, juntar)} />}
      {!daMao && <Regua id="lb-vulcao-altura" rotulo="Altura" limites={[1, TETO]} passo={1} dizer={comMetros} valor={altura} aoMudar={(v, juntar) => mudar({ altura: v }, juntar)} />}
      {!daMao && <Regua id="lb-vulcao-andares" rotulo="Andares" limites={[1, ANDARES_MAX]} passo={1} dizer={String} valor={andares} aoMudar={(v, juntar) => mudar({ andares: v }, juntar)} />}
      {medida('cratera', 'Largura da cratera', 0.02, porCento)}
      {medida('fundo', 'Fundo da cratera', 1, comMetros)}
      {medida('larguraDoRio', 'Largura dos rios', 0.5, quadrados)}
      {medida('cinza', 'Campo de cinza', 0.1, deCinza)}
      {!daMao && <Regua id="lb-vulcao-contorno" rotulo="Contorno" menos="Redondo" mais="Irregular" valor={irregular} aoMudar={(v, juntar) => mudar({ irregular: v }, juntar)} />}
      <Chave ligada={escadas} aoMudar={(sim) => mudar({ escadas: sim })} dica="Uma escada talhada em cada andar, longe da lava.">Escadas até o topo</Chave>
      {children}
    </CollapsibleSection>
  )
}

function Semente({ valor, aoMudar }: { readonly valor: number | undefined; readonly aoMudar: (semente: number | undefined) => void }) {
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor="lb-vulcao-semente">Semente</label>
      <input
        id="lb-vulcao-semente"
        className="lb-input"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Sorteada a cada vez"
        aria-describedby="lb-vulcao-semente-dica"
        value={valor ?? ''}
        onChange={(evento) => {
          const numeros = evento.target.value.replace(/[^0-9]/g, '').slice(0, 6)
          aoMudar(numeros === '' ? undefined : Number(numeros))
        }}
      />
      <p className="lb-field__hint" id="lb-vulcao-semente-dica">O mesmo número repete o mesmo vulcão, com as mesmas escolhas.</p>
    </div>
  )
}

export function CartaoDoVulcaoNovo() {
  const novo = useFerramentaDoRelevo((s) => s.novo.vulcao)
  const { mudarNovo, escolher, dizer } = useFerramentaDoRelevo.getState()
  const { tem } = usePlantasDoPiso()
  const [vezes, setVezes] = useState(1)
  const [fazendo, setFazendo] = useState(false)
  const mudarEste = (muda: Partial<VulcaoNovo>): void => mudarNovo('vulcao', muda)
  const mudar: Mudar = ({ vulcao, ...daMontanha }) => mudarEste({ ...daMontanha, ...vulcao })
  const valor: Escolhas = { ...novo, ...alturaDoPedido(novo), vulcao: novo }

  async function fazer(): Promise<void> {
    if (fazendo) return
    const { map, pisoAtivo } = useMapStore.getState()
    const { piso, medida } = cenaDoRelevo(map, pisoAtivo)
    const lugar = lugarDoVulcao(map, pisoAtivo, novo.raio, [medida.L / 4, medida.A / 4])
    const semente = novo.semente ?? outraSemente(piso, vezes)
    setFazendo(true)
    const feito = await fazerOVulcao(novo, { lugar, semente }).finally(() => setFazendo(false))
    if (feito === null) return
    setVezes(vezes + 1)
    if (feito.id !== null) escolher(feito.id)
    dizer(['O vulcão nasceu no lugar mais livre do mapa. Ctrl+Z tira tudo.', ...feito.avisos].join(' '))
  }

  return (
    <>
      <Cabeca titulo="Vulcão novo">Montanha, lava, cinza e pedras de uma vez</Cabeca>
      <div className="lb-field">
        <button type="button" className="lb-btn lb-btn--primary lb-btn--block" aria-busy={fazendo} onClick={() => void fazer()}>{fazendo ? 'Fazendo o vulcão...' : 'Fazer o vulcão'}</button>
        <p className="lb-field__hint">O botão acha o lugar mais livre. Para escolher onde, clique no mapa.</p>
      </div>
      {/* Tamanho novo volta à altura que combina com ele: a que o mestre fixou era do outro. */}
      <Opcoes rotulo="Tamanho" opcoes={TAMANHOS} valor={tamanhoDo(novo.raio)} aoEscolher={(id) => mudarEste({ raio: raioDo(id) ?? novo.raio, altura: undefined, andares: undefined })} />
      <Rios valor={novo.rios} mudar={mudar} />
      <Atividade valor={novo.atividade} aoEscolher={(atividade) => mudarEste({ atividade })} />
      <Semente valor={novo.semente} aoMudar={(semente) => mudarEste({ semente })} />
      <MaisDoVulcao valor={valor} mudar={mudar}>
        <Regua id="lb-vulcao-pedras" rotulo="Pedras em volta" menos="Nenhuma" mais="Muitas" valor={novo.pedras} aoMudar={(pedras) => mudarEste({ pedras })} />
        {tem.arvores > 0 && <Regua id="lb-vulcao-arvores" rotulo="Árvores queimadas" menos="Nenhuma" mais="Muitas" valor={novo.arvores} aoMudar={(arvores) => mudarEste({ arvores })} />}
      </MaisDoVulcao>
    </>
  )
}

function comoEle(m: MontanhaDoRelevo): string {
  const { meios } = degrausDaMontanha(m)
  return `${meios.length} ${meios.length === 1 ? 'andar' : 'andares'}, ${metrosDe(meios.at(-1)?.altura ?? 0)} de altura`
}

export function CartaoDoVulcao({ forma, vulcao, desenho, apagar }: { readonly forma: MontanhaDoRelevo; readonly vulcao: VulcaoDaMontanha; readonly desenho: ReactNode; readonly apagar: ReactNode }) {
  const noRelevo = useMapStore((s) => s.noRelevo)
  const dizer = useFerramentaDoRelevo((s) => s.dizer)
  const gravar = (conta: (map: MapData, piso: number) => RelevoNoMapa, juntar?: string): void => dizer(noRelevo(conta, juntar)?.avisos.join(' ') ?? '')
  const dano = useMapStore((s) => danoDaLavaDoVulcao(s.map, s.pisoAtivo, forma.id))
  const daMao = forma.andaresDaMao !== undefined
  const mudar: Mudar = (muda, juntar) => gravar((map, piso) => mudarVulcao(map, piso, forma.id, muda), juntar)

  function sortear(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    mudar({ semente: outraSemente(cenaDoRelevo(map, pisoAtivo).piso, forma.semente + 1) })
  }
  function trocarTamanho(id: string): void {
    const raio = raioDo(id)
    if (raio !== undefined) mudar({ raio, ...alturaPeloTamanho(raio) })
  }

  return (
    <>
      <Cabeca titulo="Vulcão">{comoEle(forma)}</Cabeca>
      {desenho}
      <Atividade valor={vulcao.atividade} aoEscolher={(atividade) => gravar((map, piso) => mudarAtividade(map, piso, forma.id, atividade))} />
      <ErupcaoNoCartao vulcao={vulcao} mudar={(muda, juntar) => gravar((map, piso) => mudarErupcao(map, piso, forma.id, muda), juntar)} />
      {vulcao.atividade !== 'dormindo' && <LavaQueFereNoCartao prefixo="lb-vulcao" dano={dano} aoMudar={(novo, juntar) => gravar((map, piso) => mudarDanoDaLava(map, piso, forma.id, novo), juntar)} />}
      {!daMao && <Opcoes rotulo="Tamanho" opcoes={TAMANHOS} valor={tamanhoDo(forma.raio)} aoEscolher={trocarTamanho} />}
      <Rios valor={vulcao.rios} mudar={mudar} />
      <div className="lb-field">
        <button type="button" className="lb-btn lb-btn--block" onClick={sortear}>Sorteio novo</button>
        <p className="lb-field__hint">{`A semente de agora é ${forma.semente}. Muda o que você não mexeu à mão: contorno, rios e cinza. As pedras e as árvores em volta ficam.`}</p>
      </div>
      <MaisDoVulcao valor={{ ...forma, vulcao }} mudar={mudar} daMao={daMao} />
      {apagar}
    </>
  )
}
