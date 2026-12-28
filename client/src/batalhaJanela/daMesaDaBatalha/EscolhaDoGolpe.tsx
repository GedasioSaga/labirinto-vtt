import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as TeclaDoReact } from 'react'
import type { LadoDaMira } from '../../lib/batalha/area'
import { contaDoGolpe, textoDoQueChega } from '../../components/batalha/doMenu/contaDoGolpe'
import { LADOS_COM_DIAGONAL, LADOS_DA_AREA, NOME_DO_LADO, textoDaAreaNaMira } from '../../components/batalha/ladosDaMira'
import { escolhaDoSaltoNaMesa, saltosNaMesa } from '../saltosDaMesa'
import type { AjusteDoGolpe, AlvoNoEspelho, CliqueNoMapaDaMesa, GolpeNoEspelho, LanceDaMesa, RespostaDaMesa } from '../tipos'
import { Avatar } from './pecas'

/**
 * A ESCOLHA DO GOLPE NA MESA (corte da Fase 3 de `MesaDaBatalha.tsx`): o golpe, os alvos, o lado da forma, o salto, o
 * ajuste do dano e o Lançar, na vez do NPC e no contra-ataque. Acende a mira no mapa do app (`onMira`) e devolve o
 * lance a quem monta a mesa (`onLancar`), que manda o pedido.
 */

function alvosDoGolpe(golpe: GolpeNoEspelho | null, alvos: readonly AlvoNoEspelho[]): AlvoNoEspelho[] {
  if (golpe === null || golpe.alvo === 'nenhum') return []
  const permitidos = golpe.alvosPermitidos === null ? null : new Set(golpe.alvosPermitidos)
  return alvos.filter((alvo) => alvo.motivo === null && (permitidos === null || permitidos.has(alvo.id)))
}

export const lancavel = (golpe: GolpeNoEspelho) => golpe.motivo === null && golpe.noMapa === null
/** REQUISITOS G: o cinza só dos requisitos fica escolhível: o mestre usa mesmo assim. */
const escolhivel = (golpe: GolpeNoEspelho) => golpe.motivo === null || golpe.forcavel
/** O mesmo aviso do "Usar mesmo assim" do menu do centro (a mesa é só do mestre). */
const NOTA_DO_FORCAR = 'O registro anota o que faltava; o custo normal continua.'

/** O golpe que a escolha abre marcado: a sugestão que sai daqui, ou o primeiro que dá. */
function golpeAoAbrir(golpes: readonly GolpeNoEspelho[], sugestao: { golpe: string | null }): GolpeNoEspelho | null {
  const sugerido = golpes.find((golpe) => golpe.chave === sugestao.golpe && lancavel(golpe))
  // Sem sugestão (o contra-ataque), o primeiro golpe que sai daqui e faz dano; a cura e o buff ficam para a escolha.
  return sugerido ?? golpes.find((golpe) => lancavel(golpe) && (golpe.dano ?? 0) > 0) ?? golpes.find(lancavel) ?? golpes.find(escolhivel) ?? null
}

/**
 * Item 16 do levantamento (25/11/2026): quem a área montada pega virada para `lado`, pela regra do menu da
 * vez (contada na principal, que tem a grade). `null` = o golpe sem área: os alvos são marcados à mão.
 */
function marcasDaArea(golpe: GolpeNoEspelho | null, lado: LadoDaMira | null): readonly string[] | null {
  // A diagonal só vem contada na linha com "Inclui diagonal"; sem ela, os alvos ficam como estão.
  return golpe === null || golpe.area === undefined || lado === null ? null : (golpe.area.pega[lado] ?? null)
}

/** Item 16: o lado de abrir do golpe, preso nele (trocar de golpe volta ao lado de abrir do outro). */
function viradaAoAbrir(golpe: GolpeNoEspelho | null): { golpe: string; lado: LadoDaMira } | null {
  return golpe === null || golpe.lado === undefined ? null : { golpe: golpe.chave, lado: golpe.lado.aoAbrir }
}

/**
 * B33: quanto chega nesta ficha, com o Dano base e a Surpresa do ajuste; `null` = o golpe chega cheio (nada nela nem em quem
 * bate mexe no dano, e ele não se divide). `pegos` = os marcados que o golpe pega: ele se divide entre eles, e quem ainda não
 * está marcado conta como mais um.
 */
function oQueChega({ dano, cortes, divide, carga, semSurpresa, extras }: GolpeNoEspelho, id: string, danoBase: number, surpresa: boolean, pegos: readonly string[]): string | null {
  const doAlvo = cortes?.[id]
  const divisao = divide === undefined ? undefined : { ...divide, entre: Math.min(divide.teto, pegos.includes(id) ? pegos.length : pegos.length + 1) }
  const divideAqui = divisao !== undefined && divisao.entre > 1 && pegos.includes(id)
  if (dano === null || (doAlvo === undefined && !divideAqui)) return null
  return textoDoQueChega(contaDoGolpe(danoBase, carga ?? 0, surpresa && semSurpresa !== true, extras?.[id], divisao), doAlvo ?? null)
}

interface EscolhaProps {
  /** A identidade da escolha (a vez, ou o contra): trocou, a escolha recomeça. */
  chave: string
  golpes: readonly GolpeNoEspelho[]
  alvos: readonly AlvoNoEspelho[]
  sugestao: { golpe: string | null; alvo: string | null }
  verbo: 'Lançar' | 'Contra-atacar com'
  ocupado: boolean
  desligado: boolean
  /** Manda o golpe; a resposta com `foraDoAlcance` abre o "Fora do alcance, usar mesmo assim?". */
  onLancar: AoLancar
  /** Presente = o golpe que pede escolha a mais pode abrir o menu da vez sobre o mapa. */
  menuDoMapa?: { aberto: boolean; onAlternar: () => void }
  /** Presente = a escolha acende as casas do alcance no mapa do app; `null` = apagar (lançou, Esc, saiu). */
  onMira?: AoMirar
  /** Item 16: o lado do mouse no mapa do app (a forma que olha vira com ele, como no menu da vez); `null` = nenhum. */
  ladoNoMapa: LadoDaMira | null
  /** MIRA TRAVADA NA MESA (05/12/2026): o último clique no mapa do app com a mira da mesa no chão; `null` = nenhum. */
  cliqueNoMapa: CliqueNoMapaDaMesa | null
}

/** `lance`: o alcance (o lado, o "usar mesmo assim") e, no golpe que salta com escolha, os saltos (L8e). */
export type AoLancar = (golpe: GolpeNoEspelho, alvos: readonly string[], ajuste: AjusteDoGolpe | undefined, lance: LanceDaMesa) => Promise<RespostaDaMesa>

/** O golpe, os alvos e o lado escolhidos agora, para as casas no mapa do app; `null` = apagar. */
export type AoMirar = (escolha: { golpe: string; alvos: readonly string[]; direcao?: LadoDaMira } | null) => void

/** O golpe e o alvo da vez do NPC (e do contra-ataque dele): a lista, os alvos em duas colunas, o ajuste do dano e o Lançar. */
export function EscolhaDoGolpe({ chave, golpes, alvos, sugestao, verbo, ocupado, desligado, onLancar, menuDoMapa, onMira, ladoNoMapa, cliqueNoMapa }: EscolhaProps) {
  const idDoAjuste = useId()
  const idDoFora = useId()
  const [escolhido, setEscolhido] = useState<string | null>(() => golpeAoAbrir(golpes, sugestao)?.chave ?? null)
  // Item 16 (25/11/2026): o lado da forma como o menu da vez (o de abrir; as setas e o mouse no mapa viram).
  const [virada, setVirada] = useState(() => viradaAoAbrir(golpeAoAbrir(golpes, sugestao)))
  const [marcados, setMarcados] = useState<readonly string[]>(() => {
    // Item 16: o golpe de área abre marcando quem ela pega, como o menu da vez; o resto abre na sugestão.
    const aberto = golpeAoAbrir(golpes, sugestao)
    return marcasDaArea(aberto, viradaAoAbrir(aberto)?.lado ?? null) ?? (sugestao.alvo === null ? [] : [sugestao.alvo])
  })
  /** Item 16: o "Fora do alcance, usar mesmo assim?" aberto, com o porquê; `null` = fechado. */
  const [foraDoAlcance, setForaDoAlcance] = useState<string | null>(null)
  const botaoDoFora = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (foraDoAlcance !== null) botaoDoFora.current?.focus({ preventScroll: true })
  }, [foraDoAlcance])
  const [todos, setTodos] = useState(false)
  const [ajusteAberto, setAjusteAberto] = useState(false)
  const [dano, setDano] = useState<number | null>(null)
  const [surpresa, setSurpresa] = useState(false)
  const [perfurante, setPerfurante] = useState<boolean | null>(null)
  const [verApagados, setVerApagados] = useState(false)

  const golpe = golpes.find((candidato) => candidato.chave === escolhido) ?? null
  const possiveis = useMemo(() => alvosDoGolpe(golpe, alvos), [golpe, alvos])
  const doOutroLado = possiveis.filter((alvo) => alvo.lado === 'outro')
  const escondidos = possiveis.length - doOutroLado.length
  // Item 16: com a área, todos à vista (ela pega aliado e quem usa também), como no menu da vez.
  const naLista = todos || doOutroLado.length === 0 || golpe?.area !== undefined ? possiveis : doOutroLado
  const direcao = golpe === null || golpe.lado === undefined ? null : virada !== null && virada.golpe === golpe.chave ? virada.lado : golpe.lado.aoAbrir
  const naArea = marcasDaArea(golpe, direcao)
  // Trocar de ação deixa só os alvos que ainda valem (e no máximo o teto dela).
  const validos = marcados.filter((id) => possiveis.some((alvo) => alvo.id === id)).slice(0, Math.max(golpe?.alvosMax ?? 0, 0))
  /** Marcado e fora da área (mudado à mão), o golpe não o pega; quem fugiu de perto, no ataque de oportunidade, ele pega. */
  const foraDaArea = (id: string) => naArea !== null && !naArea.includes(id) && golpe?.area?.oportunidade !== id
  const pegos = validos.filter((id) => !foraDaArea(id))
  const umSo = golpe?.alvo === 'um'
  const nada = golpes.length > 0 && golpes.every((candidato) => !escolhivel(candidato))
  // L8e ("Ficou da L8c" (b)): o salto que quem usa escolhe, um grupo por salto (abre no mais perto, como o menu da vez).
  // Trocar de golpe ou de alvo volta todos ao mais perto.
  const chaveDosSaltos = golpe === null ? '' : `${golpe.chave}|${validos.join(',')}`
  const [escolhaDosSaltos, setEscolhaDosSaltos] = useState<{ chave: string; lista: readonly string[] }>({ chave: '', lista: [] })
  const doSalto = golpe?.salto === undefined || golpe.alvo === 'nenhum' ? null : saltosNaMesa(golpe.salto, validos, escolhaDosSaltos.chave === chaveDosSaltos ? escolhaDosSaltos.lista : [])
  const nomeDoToken = (id: string): string => alvos.find((alvo) => alvo.id === id)?.nome ?? id

  // Sobra do alcance (23/11/2026): a escolha acende as casas no mapa do app, como a mira do menu da vez.
  // Lançar e o Esc apagam até a próxima troca de golpe ou de alvo; sair da vez (ou fechar a mesa) apaga também.
  const [miraApagada, setMiraApagada] = useState(false)
  const aoMirar = useRef(onMira)
  aoMirar.current = onMira
  const alvosDaMira = useRef<readonly string[]>([])
  alvosDaMira.current = golpe === null || golpe.alvo === 'nenhum' ? [] : validos
  const golpeDaMira = golpe === null || desligado || miraApagada ? null : golpe.chave
  const assinaturaDosAlvos = alvosDaMira.current.join('|')
  useEffect(() => {
    aoMirar.current?.(golpeDaMira === null ? null : { golpe: golpeDaMira, alvos: alvosDaMira.current, ...(direcao === null ? {} : { direcao }) })
  }, [golpeDaMira, assinaturaDosAlvos, direcao])
  useEffect(() => () => aoMirar.current?.(null), [])

  /** Trocar de golpe volta ao lado de abrir dele; o golpe de área marca quem ela pega (o que foi mudado à mão sai: é outra mira). */
  const escolherGolpe = (item: GolpeNoEspelho) => {
    setMiraApagada(false)
    setForaDoAlcance(null)
    setEscolhido(item.chave)
    const aoAbrir = viradaAoAbrir(item)
    setVirada(aoAbrir)
    const daArea = marcasDaArea(item, aoAbrir?.lado ?? null)
    if (daArea !== null) setMarcados(daArea)
  }

  /** Item 16: virar a forma (as setas, ou o mouse no mapa); a área remarca quem está nela, como no menu da vez. */
  const virar = (lado: LadoDaMira) => {
    if (golpe === null || golpe.lado === undefined) return
    setMiraApagada(false)
    setForaDoAlcance(null)
    setVirada({ golpe: golpe.chave, lado })
    const daArea = marcasDaArea(golpe, lado)
    if (daArea !== null) setMarcados(daArea)
  }
  const virarAgora = useRef(virar)
  virarAgora.current = virar
  const direcaoAgora = useRef(direcao)
  direcaoAgora.current = direcao
  const vira = golpe?.lado?.vira === true
  // MIRA TRAVADA NA MESA (pedido de 04/12/2026, a regra do menu da vez de 6e26a4cae): a forma segue o mouse no mapa só
  // até a primeira escolha de quem usa (a seta, o clique no mapa, marcar ou desmarcar um alvo). Depois só a seta ou o
  // clique no mapa a viram. Presa ao golpe: trocar de golpe volta a seguir o mouse, como o lado volta ao de abrir.
  const [travadaNo, setTravadaNo] = useState<string | null>(null)
  const travada = golpe !== null && travadaNo === golpe.chave
  const travadaAgora = useRef(travada)
  travadaAgora.current = travada
  const travar = () => {
    if (golpe !== null) setTravadaNo(golpe.chave)
  }
  /** A seta ou o clique no mapa: vira a forma e trava. */
  const escolherLado = (lado: LadoDaMira) => {
    travar()
    virar(lado)
  }
  const escolherAgora = useRef(escolherLado)
  escolherAgora.current = escolherLado
  useEffect(() => {
    if (ladoNoMapa !== null && vira && !travadaAgora.current && ladoNoMapa !== direcaoAgora.current) virarAgora.current(ladoNoMapa)
  }, [ladoNoMapa, vira])
  // O clique no mapa do app (só os que vieram depois desta escolha abrir): vira para o lado do clique e trava.
  const cliqueVisto = useRef(cliqueNoMapa?.vez ?? 0)
  useEffect(() => {
    if (cliqueNoMapa === null || cliqueNoMapa.vez === cliqueVisto.current) return
    cliqueVisto.current = cliqueNoMapa.vez
    if (vira) escolherAgora.current(cliqueNoMapa.lado)
  }, [cliqueNoMapa, vira])

  // Item 16: quem usa andou com a escolha aberta: a área remarca da casa nova, como no menu da vez (conserto de 25/11).
  const casaDaArea = golpe?.area?.casa ?? null
  const golpeDaArea = golpe?.chave ?? null
  const casaDasMarcas = useRef({ golpe: golpeDaArea, casa: casaDaArea })
  const remarcar = useRef<() => void>(() => undefined)
  remarcar.current = () => {
    if (naArea !== null) setMarcados(naArea)
  }
  useEffect(() => {
    const antes = casaDasMarcas.current
    if (casaDaArea === antes.casa && golpeDaArea === antes.golpe) return
    casaDasMarcas.current = { golpe: golpeDaArea, casa: casaDaArea }
    // Trocar de golpe já marcou quem a área pega, e o mouse no mapa pode já ter virado a forma: remarcar aqui poria de
    // volta quem estava no lado de abrir, fora da área que está acesa.
    if (casaDaArea !== null && golpeDaArea === antes.golpe) remarcar.current()
  }, [casaDaArea, golpeDaArea])

  const alternar = (id: string) => {
    setMiraApagada(false)
    setForaDoAlcance(null)
    // MIRA TRAVADA NA MESA: marcar ou desmarcar é escolha de quem usa; o mouse não vira mais a forma.
    travar()
    if (umSo) {
      setMarcados([id])
      return
    }
    setMarcados(validos.includes(id) ? validos.filter((outro) => outro !== id) : [...validos, id])
  }

  const faltaAlvo = golpe !== null && golpe.alvo !== 'nenhum' && validos.length === 0
  // REQUISITOS G: o cinza só dos requisitos sai daqui "mesmo assim" (a principal confere de novo); com `noMapa`, pelo menu do mapa.
  const forcando = golpe !== null && golpe.forcavel && golpe.noMapa === null
  const pronto = golpe !== null && (lancavel(golpe) || forcando)
  const podeLancar = pronto && !faltaAlvo && !desligado && !ocupado
  const doCinza = golpe === null || golpe.forcavel ? null : golpe.motivo
  const porQueNao = golpe === null ? 'Escolha um golpe.' : (doCinza ?? golpe.noMapa ?? (faltaAlvo ? (possiveis.length === 0 ? 'Ninguém pode ser alvo deste golpe agora.' : 'Escolha o alvo.') : null))
  const ajustavel = golpe !== null && golpe.ajustavel && pronto
  const danoBase = dano ?? golpe?.dano ?? 0
  const perfuranteAgora = perfurante ?? golpe?.perfurante ?? false
  const ajuste: AjusteDoGolpe | undefined = ajustavel && (dano !== null || surpresa || perfurante !== null) ? { dano, surpresa, perfurante: perfuranteAgora } : undefined
  const nomeDoAlvo = validos.length === 1 ? (alvos.find((alvo) => alvo.id === validos[0])?.nome ?? null) : validos.length > 1 ? `${validos.length} alvos` : null
  const marcasDoAjuste = [surpresa ? 'surpresa' : null, perfuranteAgora && golpe?.perfurante !== true ? 'perfurante' : null, !perfuranteAgora && golpe?.perfurante === true ? 'sem perfurar' : null].filter(Boolean).join(', ')

  /** `confirmouForaDoAlcance`: o "usar mesmo assim" da pergunta do alcance (o pedido vai com `foraDoAlcance`). */
  const lancar = (confirmouForaDoAlcance = false) => {
    if (!podeLancar || golpe === null) return
    setForaDoAlcance(null)
    const alcance: LanceDaMesa = {}
    if (direcao !== null) alcance.direcao = direcao
    if (confirmouForaDoAlcance) alcance.foraDoAlcance = true
    if (doSalto !== null) alcance.saltos = doSalto.escolhidos
    void onLancar(golpe, golpe.alvo === 'nenhum' ? [] : validos, ajuste, alcance).then((resposta) => {
      // Item 16: lançou, a mira apaga até a próxima troca. Alguém fora das casas acesas: a mira fica e a pergunta
      // do menu da vez abre (antes a mesa só mostrava a recusa do host, sem como seguir).
      if (resposta.ok) setMiraApagada(true)
      else if (resposta.foraDoAlcance === true && !confirmouForaDoAlcance) setForaDoAlcance(resposta.motivo ?? 'Alguém está fora das casas acesas.')
    })
  }
  // Enter numa opção (golpe ou alvo) lança: o atalho do protótipo, só com o foco na escolha. O "mesmo assim" é só no botão.
  // O Esc na escolha cancela a mira no mapa (segue para a mesa, que fecha o que estiver aberto). Com a pergunta do
  // alcance aberta, o Esc só fecha a pergunta (a mira continua), como no menu da vez.
  const teclas = (evento: TeclaDoReact<HTMLDivElement>) => {
    if (evento.key === 'Escape' && foraDoAlcance !== null) {
      evento.stopPropagation()
      setForaDoAlcance(null)
      return
    }
    if (evento.key === 'Escape' && golpeDaMira !== null) setMiraApagada(true)
    if (evento.key !== 'Enter' || evento.ctrlKey || evento.metaKey || evento.altKey || evento.shiftKey || forcando) return
    const alvo = evento.target
    if (alvo instanceof HTMLInputElement && (alvo.type === 'radio' || alvo.type === 'checkbox') && alvo.closest('[data-escolha]') !== null) {
      evento.preventDefault()
      lancar()
    }
  }

  if (nada && !verApagados) {
    return (
      <div className="mb-escolha">
        <p className="mb-nota">
          Nada mais para lançar nesta vez: {golpes[0]?.motivo ?? 'as ações acabaram'}.{' '}
          <button type="button" className="mb-elo" onClick={() => setVerApagados(true)}>
            Ver as ações
          </button>
        </p>
      </div>
    )
  }

  return (
    <div className="mb-escolha" onKeyDown={teclas}>
      <fieldset className="mb-grupo" data-escolha disabled={desligado}>
        <legend>Golpe</legend>
        {golpes.map((item) => {
          const apagado = !escolhivel(item)
          return (
            <label key={item.chave} className="mb-op" data-apagado={apagado ? 'sim' : undefined} data-mapa={item.noMapa !== null ? 'sim' : undefined} data-forcar={item.forcavel ? 'sim' : undefined}>
              <input
                type="radio"
                name={`mb-golpe-${chave}`}
                checked={escolhido === item.chave}
                disabled={apagado}
                onChange={() => escolherGolpe(item)}
              />
              <span className="mb-op__nome">
                {item.nome}
                {sugestao.golpe === item.chave && <span className="mb-sug">sugestão</span>}
              </span>
              <span className="mb-op__lado">{item.dano === null ? item.detalhe.split(' · ')[0] : `dano ${item.dano}`}</span>
              {(item.motivo ?? item.noMapa ?? item.arma ?? null) !== null && <span className="mb-op__porque">{item.motivo ?? item.noMapa ?? item.arma}</span>}
            </label>
          )
        })}
      </fieldset>
      {/* Item 16: a forma que olha para um lado vira aqui, como nos chips do menu da vez (ou pelo mouse no mapa). */}
      {vira && (
        <fieldset className="mb-grupo" data-escolha disabled={desligado}>
          <legend>Para onde a forma aponta · ou aponte com o mouse no mapa</legend>
          {/* A linha reta com "Inclui diagonal" (29/11/2026): as 8 setas, numa rosa dos ventos; as outras formas, as 4. */}
          <div className="mb-lados" data-oito={golpe?.lado?.diagonal === true ? 'sim' : undefined}>
            {(golpe?.lado?.diagonal === true ? LADOS_COM_DIAGONAL : LADOS_DA_AREA).map((lado) => (
              <label key={lado.direcao} className="mb-op mb-op--lado" title={lado.rotulo} data-lado={lado.direcao}>
                {/* MIRA TRAVADA: a seta já escolhida (sem `onChange`) também trava. */}
                <input type="radio" className="mb-sr" name={`mb-lado-${chave}`} checked={direcao === lado.direcao} onChange={() => escolherLado(lado.direcao)} onClick={travar} />
                <span aria-hidden="true">{lado.seta}</span>
                <span className="mb-sr">{lado.rotulo}</span>
              </label>
            ))}
          </div>
          {travada && direcao !== null && <p className="mb-nota" data-forma-travada>{`Travado ${NOME_DO_LADO[direcao]} · clique numa seta ou no mapa para virar`}</p>}
        </fieldset>
      )}
      {golpe !== null && golpe.alvo !== 'nenhum' && (
        <fieldset className="mb-grupo" data-escolha disabled={desligado || golpe.noMapa !== null}>
          <legend>
            <span>{umSo ? 'Alvo' : `Alvos${golpe.alvosMax < 24 ? ` (até ${golpe.alvosMax})` : ''}`}</span>
            {escondidos > 0 && doOutroLado.length > 0 && (
              <button type="button" className="mb-elo" aria-pressed={todos} onClick={() => setTodos((antes) => !antes)}>
                {todos ? 'Só o outro lado' : `Mostrar todos (+${escondidos})`}
              </button>
            )}
          </legend>
          {naLista.length === 0 ? (
            <p className="mb-nota">Ninguém pode ser alvo deste golpe agora.</p>
          ) : (
            <div className="mb-alvos">
              {naLista.map((alvo) => {
                // B27: o que o golpe faz de diferente nele: marcado e fora da área, fora do alcance, ou o que chega com os cortes dele e a divisão (B33).
                const nota = validos.includes(alvo.id) && foraDaArea(alvo.id) ? 'fora da área' : (golpe.notas?.[alvo.id] ?? oQueChega(golpe, alvo.id, danoBase, surpresa, pegos))
                return (
                  <label key={alvo.id} className="mb-op mb-op--alvo" data-caiu={alvo.caiu ? 'sim' : undefined}>
                    <input type={umSo ? 'radio' : 'checkbox'} name={`mb-alvo-${chave}`} checked={validos.includes(alvo.id)} onChange={() => alternar(alvo.id)} />
                    <Avatar nome={alvo.nome} cor={null} />
                    <span className="mb-op__alvo">
                      <span className="mb-op__nome">{alvo.nome}</span>
                      <small>{[alvo.lado === 'eu' ? 'ele mesmo' : alvo.lado === 'aliado' ? 'aliado' : null, alvo.caiu ? 'caiu' : null, alvo.detalhe].filter(Boolean).join(' · ') || 'outro lado'}</small>
                      {nota !== null && <small className="mb-op__nota">{nota}</small>}
                    </span>
                  </label>
                )
              })}
            </div>
          )}
          {naArea !== null && <p className="mb-nota">{textoDaAreaNaMira(naArea.length, vira)}</p>}
        </fieldset>
      )}
      {doSalto?.saltos.map((salto, vez) => (
        <fieldset key={`${vez}-${salto.de}`} className="mb-grupo" data-escolha disabled={desligado}>
          <legend>{`${vez + 1}º salto · de ${nomeDoToken(salto.de)}`}</legend>
          <div className="mb-alvos">
            {salto.opcoes.map((opcao) => (
              <label key={opcao.id} className="mb-op">
                <input type="radio" name={`mb-salto-${chave}-${vez}`} checked={doSalto.escolhidos[vez] === opcao.id} onChange={() => setEscolhaDosSaltos({ chave: chaveDosSaltos, lista: escolhaDoSaltoNaMesa(doSalto.escolhidos, vez, opcao.id) })} />
                <span className="mb-op__nome">{`${nomeDoToken(opcao.id)} · ${opcao.casas} ${opcao.casas === 1 ? 'casa' : 'casas'}`}</span>
              </label>
            ))}
            <label className="mb-op">
              <input type="radio" name={`mb-salto-${chave}-${vez}`} checked={doSalto.escolhidos[vez] === undefined} onChange={() => setEscolhaDosSaltos({ chave: chaveDosSaltos, lista: escolhaDoSaltoNaMesa(doSalto.escolhidos, vez, null) })} />
              <span className="mb-op__nome">Não saltar</span>
            </label>
          </div>
        </fieldset>
      ))}
      {ajustavel && ajusteAberto && (
        <div className="mb-ajuste" id={idDoAjuste}>
          <label>
            Dano base
            <input
              type="number"
              min={0}
              step={5}
              value={danoBase}
              onChange={(evento) => {
                const valor = Number(evento.target.value)
                setDano(Number.isFinite(valor) && valor >= 0 ? Math.round(valor) : null)
              }}
            />
          </label>
          <label>
            <input type="checkbox" checked={surpresa} onChange={(evento) => setSurpresa(evento.target.checked)} /> Surpresa <small>×1,5 e sem reação</small>
          </label>
          <label>
            <input type="checkbox" checked={perfuranteAgora} onChange={(evento) => setPerfurante(evento.target.checked)} /> Perfurante <small>direto no HP, sem gastar o Escudo</small>
          </label>
        </div>
      )}
      {foraDoAlcance !== null && (
        <div className="mb-fora" role="alertdialog" aria-labelledby={`${idDoFora}-titulo`} aria-describedby={`${idDoFora}-texto`} data-entra>
          <p className="mb-fora__titulo" id={`${idDoFora}-titulo`}>
            Fora do alcance, usar mesmo assim?
          </p>
          <p className="mb-fora__texto" id={`${idDoFora}-texto`}>
            {foraDoAlcance}
          </p>
          <div className="mb-troca__acoes">
            <button ref={botaoDoFora} type="button" className="mb-bt mb-bt--alto mb-bt--ouro" disabled={!podeLancar} onClick={() => lancar(true)}>
              {ocupado ? 'Lançando…' : 'Usar mesmo assim'}
            </button>
            <button type="button" className="mb-bt mb-bt--alto" onClick={() => setForaDoAlcance(null)}>
              Voltar <kbd aria-hidden="true">Esc</kbd>
            </button>
          </div>
        </div>
      )}
      <div className="mb-lancar">
        {golpe !== null && golpe.noMapa !== null && menuDoMapa !== undefined ? (
          <button type="button" className="mb-bt mb-bt--alto" aria-pressed={menuDoMapa.aberto} onClick={menuDoMapa.onAlternar} disabled={desligado}>
            {menuDoMapa.aberto ? 'Fechar o menu no mapa' : 'Usar pelo menu no mapa'}
          </button>
        ) : forcando && golpe !== null ? (
          <button type="button" className="mb-bt mb-bt--alto mb-bt--ouro" disabled={!podeLancar} onClick={() => lancar()}>
            <span>{ocupado ? 'Lançando…' : `Usar ${golpe.nome} mesmo assim`}</span>
          </button>
        ) : (
          <button type="button" className="mb-bt mb-bt--alto mb-bt--golpe" disabled={!podeLancar} onClick={() => lancar()}>
            <span>{ocupado ? 'Lançando…' : golpe === null ? verbo.replace(' com', '') : `${verbo} ${golpe.nome}${nomeDoAlvo === null || verbo !== 'Lançar' ? '' : ` em ${nomeDoAlvo}`}`}</span>
            <kbd aria-hidden="true">Enter</kbd>
          </button>
        )}
        {ajustavel && (
          <button type="button" className="mb-bt mb-bt--alto" aria-expanded={ajusteAberto} aria-controls={ajusteAberto ? idDoAjuste : undefined} onClick={() => setAjusteAberto((antes) => !antes)}>
            Dano <b>{danoBase}</b>
            {marcasDoAjuste !== '' && <small>{marcasDoAjuste}</small>}
          </button>
        )}
        {porQueNao !== null && !podeLancar && <p className="mb-lancar__porque">{porQueNao}</p>}
        {forcando && golpe !== null && (
          <p className="mb-lancar__porque mb-lancar__forcar">
            {golpe.motivo}. {NOTA_DO_FORCAR}
          </p>
        )}
      </div>
    </div>
  )
}
