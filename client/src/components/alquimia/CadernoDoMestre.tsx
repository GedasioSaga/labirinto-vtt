import { useId, useMemo, useRef, useState } from 'react'
import { urlDoIcone, type NomeDoIcone } from '../../minigames/alquimia/icones'
import type { AjustesDaMistura, AlquimiaDoGrupo } from '../../regras/alquimia/grupo'
import { misturaEscrita, NOME_DA_SECAO, SECOES_DO_CADERNO } from '../../regras/alquimia/bancadaLivre'
import { comInterruptor, comNumero, estaLigado, INTERRUPTORES_DA_MISTURA, mudouAlgoDe, numeroDe, NUMEROS_DA_MISTURA, semAjustesDe, type InterruptorDaMistura, type NumeroDaMistura } from '../../regras/alquimia/livre/ajustes'
import { cadernoDoMestre, comAjustes, devolverPagina, pergaminhoDe, revelarPagina, tirarPagina, type PaginaDoMestre, type PaginaTirada } from '../../regras/alquimia/livre/caderno'
import { INGREDIENTES } from '../../regras/alquimia/tabela'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { alquimiaDoGrupo, guardarAlquimiaDoGrupo, useAlquimiaDoGrupo } from '../../stores/alquimiaDoGrupoStore'
import { desenhoDoPergaminho } from '../../stores/desenhosDaAlquimia'
import { useToastStore } from '../../stores/toastStore'
import { CampoInteiro } from '../batalha/blocos/controles'
import { Pastilhas } from '../controlesDoMinigame/campos'
import { Botao } from '../grimorio/Botao'
import { Dialogo } from '../grimorio/Dialogo'
import { Toggle } from '../Toggle'
import './cadernoDoMestre.css'

/**
 * O CADERNO DE ALQUIMIA do mestre (docs/design/alquimia/DESENHO.md): todas as páginas, com o que o grupo já achou; mostrar e apagar
 * uma página, fazer dela um pergaminho; e os números e os liga e desliga da mistura. O que muda aqui chega na hora a quem está com a
 * mesa aberta.
 */

const SEM_NADA: AlquimiaDoGrupo = { paginas: [] }
/** O aviso da página que saiu traz o "Desfazer": tempo de ler o nome e chegar ao botão. */
const PRAZO_DO_DESFAZER_MS = 15_000
/** O que saiu do caderno nesta visita, pela chave da página, com o aviso que o devolve. */
type Tiradas = Map<string, { tirada: PaginaTirada; aviso: string }>

type Aba = 'paginas' | 'numeros'
const ABAS: readonly { valor: Aba; rotulo: string }[] = [
  { valor: 'paginas', rotulo: 'Páginas' },
  { valor: 'numeros', rotulo: 'Números e regras' },
]

type Quais = 'todas' | 'achadas' | 'faltam'
const QUAIS: readonly { valor: Quais; rotulo: string }[] = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'achadas', rotulo: 'O grupo tem' },
  { valor: 'faltam', rotulo: 'Faltam' },
]

const Icone = ({ nome, cor }: { nome: NomeDoIcone; cor?: string }) => {
  const url = useMemo(() => urlDoIcone(nome, cor), [nome, cor])
  return <img className="lb-alq__icone" src={url} alt="" decoding="async" draggable={false} />
}

export function CadernoDoMestre({ aberto, onFechar }: { aberto: boolean; onFechar(): void }) {
  const [aba, setAba] = useState<Aba>('paginas')
  return (
    <Dialogo aberto={aberto} titulo="Caderno de alquimia" onFechar={onFechar} classe="lb-alq" descricao="O que o grupo já descobriu na mesa Livre, e tudo o que ainda pode descobrir. Só você vê esta janela.">
      <Pastilhas rotulo="O que ver" opcoes={ABAS} valor={aba} onChange={(nova) => setAba(nova)} />
      {aba === 'paginas' ? <Paginas /> : <Numeros />}
    </Dialogo>
  )
}

function Paginas() {
  const grupo = useAlquimiaDoGrupo()
  const paginas = useMemo(() => cadernoDoMestre(grupo), [grupo])
  const [quais, setQuais] = useState<Quais>('todas')
  const [aberta, setAberta] = useState(paginas[0]?.chave)
  // O que saiu nesta visita: religar a chave devolve a mesma página, com quem a achou, a quem não alcança o aviso pelo teclado.
  const tiradas = useRef<Tiradas>(new Map()).current
  const pagina = paginas.find(({ chave }) => chave === aberta)
  const naLista = paginas.filter(({ achada, chave }) => chave === aberta || quais === 'todas' || achada === (quais === 'achadas'))
  return (
    <>
      <div className="lb-alq__filtro">
        <Pastilhas rotulo="Quais páginas" opcoes={QUAIS} valor={quais} onChange={(outras) => setQuais(outras)} />
        <span>
          O grupo tem {paginas.filter(({ achada }) => achada).length} de {paginas.length}
        </span>
      </div>
      <div className="lb-alq__duas">
        <div className="lb-alq__lista" data-gr-foco="">
          {SECOES_DO_CADERNO.map((secao) => {
            const daqui = naLista.filter((uma) => uma.secao === secao)
            return daqui.length === 0 ? null : (
              <section key={secao} aria-label={NOME_DA_SECAO[secao]}>
                <h4>{NOME_DA_SECAO[secao]}</h4>
                {daqui.map(({ chave, nome, forma, cor, achada }) => (
                  <button key={chave} type="button" className="lb-alq__linha" aria-current={chave === aberta || undefined} data-achada={achada} onClick={() => setAberta(chave)}>
                    <Icone nome={forma} cor={cor} />
                    <span>{nome}</span>
                    {achada && <span className="lb-alq__tem">no caderno</span>}
                  </button>
                ))}
              </section>
            )
          })}
        </div>
        {pagina !== undefined && <PaginaAberta pagina={pagina} grupo={grupo} tiradas={tiradas} />}
      </div>
    </>
  )
}

function PaginaAberta({ pagina, grupo, tiradas }: { pagina: PaginaDoMestre; grupo: AlquimiaDoGrupo | undefined; tiradas: Tiradas }) {
  const { chave, nome, faz, forma, cor, receita, quem, forte, achada, agora } = pagina
  const mudar = (tem: boolean) => {
    const { push, dismiss } = useToastStore.getState()
    const saiu = tiradas.get(chave)
    // Página de volta: o aviso dela não tem mais o que desfazer.
    if (saiu !== undefined) dismiss(saiu.aviso)
    if (tem) return guardarAlquimiaDoGrupo(saiu === undefined ? revelarPagina(grupo, chave) : devolverPagina(grupo, saiu.tirada))
    const { grupo: sem, tirada } = tirarPagina(grupo ?? SEM_NADA, chave)
    guardarAlquimiaDoGrupo(sem)
    // Só a página volta, e ao caderno da hora do clique: o que o grupo descobriu enquanto o aviso estava na tela fica.
    const aviso = push('info', `${nome} saiu do caderno do grupo.`, PRAZO_DO_DESFAZER_MS, { actions: [{ label: 'Desfazer', run: () => guardarAlquimiaDoGrupo(devolverPagina(alquimiaDoGrupo(), tirada)) }] })
    tiradas.set(chave, { tirada, aviso })
  }
  const fazerPergaminho = async () => {
    const pergaminho = pergaminhoDe(chave, grupo, await desenhoDoPergaminho())
    if (pergaminho === null) return
    await useAcervoDeItensStore.getState().salvarItem(pergaminho)
    useToastStore.getState().push('info', `${pergaminho.nome} está no Acervo, em ${pergaminho.categoria}. Entregue como qualquer item.`)
  }
  return (
    <article className="lb-alq__pagina" aria-live="polite">
      <Icone nome={forma} cor={cor} />
      <h3>{nome}</h3>
      <p>{faz}</p>
      {forte !== undefined && <p>Com a Flor Branca: {forte}</p>}
      <p className="lb-alq__receita">{misturaEscrita(receita)}</p>
      <Toggle label="No caderno do grupo" checked={achada} onChange={mudar} />
      <p className="lb-alq__fraco">{!achada ? 'O grupo vê só uma silhueta, sem nome.' : quem === '' ? 'Você mostrou esta página.' : `Achada por ${quem}.`}</p>
      {agora !== undefined && <p className="lb-alq__fraco">A página guarda o que o grupo descobriu. Com as regras de agora, o próximo frasco sai: {agora}</p>}
      <Botao onClick={() => void fazerPergaminho()}>Pôr o pergaminho no Acervo</Botao>
      <p className="lb-alq__fraco">O pergaminho leva a receita escrita. A página só abre quando alguém fizer a mistura.</p>
    </article>
  )
}

const REGRA = 'regra'

/** Os números juntos por chave que os segura, na ordem da tabela; os que valem sempre ficam num grupo só. */
const porChave = (numeros: readonly NumeroDaMistura[]): NumeroDaMistura[][] => [...new Set(numeros.map(({ depende }) => depende))].map((chave) => numeros.filter(({ depende }) => depende === chave))

/** Os números que a mesma chave segura. Com ela desligada eles param, dizem por quê e dão o botão que liga. */
function NumerosDaChave({ numeros, ajustes, guardar }: { numeros: readonly NumeroDaMistura[]; ajustes: AjustesDaMistura | undefined; guardar(novos: AjustesDaMistura | undefined): void }) {
  const motivoId = useId()
  const caixa = useRef<HTMLFieldSetElement>(null)
  const chave = INTERRUPTORES_DA_MISTURA.find((um) => um.chave === numeros[0]?.depende)
  const parada = chave === undefined || estaLigado(ajustes, chave.chave) ? null : chave
  const ligar = (qual: InterruptorDaMistura) => {
    guardar(comInterruptor(ajustes, qual.chave, true))
    // O botão some com o motivo: o foco vai para o número que acabou de voltar, e não para o mapa atrás da janela.
    requestAnimationFrame(() => caixa.current?.querySelector('input')?.focus({ preventScroll: true }))
  }
  return (
    <>
      <fieldset ref={caixa} className="lb-alq__numeros" disabled={parada !== null} aria-describedby={parada === null ? undefined : motivoId}>
        {numeros.map(({ chave: qual, rotulo, min, max, padrao }) => (
          <CampoInteiro key={qual} rotulo={rotulo} valor={numeroDe(ajustes, qual)} minimo={min} maximo={max} onChange={(valor) => guardar(comNumero(ajustes, qual, valor))} depois={numeroDe(ajustes, qual) === padrao ? undefined : `de fábrica: ${padrao}`} />
        ))}
      </fieldset>
      {parada !== null && (
        <div className="lb-alq__parado">
          <p id={motivoId}>
            {numeros.length === 1 ? 'Parado' : 'Parados'}: “{parada.rotulo}” está desligado.
          </p>
          <Botao tamanho="p" onClick={() => ligar(parada)}>Ligar “{parada.rotulo}”</Botao>
        </div>
      )}
    </>
  )
}

function Numeros() {
  const grupo = useAlquimiaDoGrupo()
  const ajustes = grupo?.ajustes
  const [de, setDe] = useState(REGRA)
  const tituloId = useId()
  const planta = INGREDIENTES.find(({ id }) => id === de)
  const guardar = (novos: AjustesDaMistura | undefined) => guardarAlquimiaDoGrupo(comAjustes(grupo ?? SEM_NADA, novos))
  const donos = [{ id: REGRA, nome: 'A mistura' }, ...INGREDIENTES.filter(({ id }) => NUMEROS_DA_MISTURA.some((numero) => numero.de === id) || INTERRUPTORES_DA_MISTURA.some((um) => um.de === id))]
  return (
    <div className="lb-alq__duas">
      <div className="lb-alq__lista" data-gr-foco="">
        {donos.map(({ id, nome }) => {
          const icone = INGREDIENTES.find((outra) => outra.id === id)?.nome as NomeDoIcone | undefined
          return (
            <button key={id} type="button" className="lb-alq__linha" aria-current={id === de || undefined} data-achada="true" onClick={() => setDe(id)}>
              <Icone nome={icone ?? 'Frasco vazio'} />
              <span>{nome}</span>
              {mudouAlgoDe(ajustes, id) && <span className="lb-alq__tem">mudado</span>}
            </button>
          )
        })}
      </div>
      <section className="lb-alq__pagina lb-alq__pagina--rola" aria-labelledby={tituloId}>
        <h3 id={tituloId}>{planta?.nome ?? 'A mistura'}</h3>
        <p>{planta === undefined ? 'Vale para toda mistura, seja qual for a planta.' : `${planta.tema}. ${planta.textura}`}</p>
        {porChave(NUMEROS_DA_MISTURA.filter((numero) => numero.de === de)).map((numeros) => (
          <NumerosDaChave key={`${de} ${numeros[0].depende}`} numeros={numeros} ajustes={ajustes} guardar={guardar} />
        ))}
        {INTERRUPTORES_DA_MISTURA.filter((um) => um.de === de).map(({ chave, rotulo }) => (
          <Toggle key={chave} label={rotulo} checked={estaLigado(ajustes, chave)} onChange={(ligado) => guardar(comInterruptor(ajustes, chave, ligado))} />
        ))}
        <Botao disabled={!mudouAlgoDe(ajustes, de)} onClick={() => guardar(semAjustesDe(ajustes, de))}>Voltar à fábrica</Botao>
        <p className="lb-alq__fraco">A parte da mistura que você desliga vira texto no frasco, e você decide na hora. Frasco já feito não muda.</p>
      </section>
    </div>
  )
}
