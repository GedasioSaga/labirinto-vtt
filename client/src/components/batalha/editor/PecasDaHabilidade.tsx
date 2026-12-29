import { useState } from 'react'
import type { MecanicaV1, UsoDaMecanica } from '../../../lib/batalha/mecanica/modelo'
import { trocarUso } from '../../../lib/batalha/mecanica/modelos'
import { comOEnquanto, GATILHOS_MAX, levaEnquanto, motivoDasPecasComOUso, pecaNova, PECAS_MAX, type FamiliaDaPeca, type PecaDaMecanica } from '../../../lib/batalha/mecanica/pecas'
import { SoSe } from '../blocos/SoSe'
import { acumuladorParaGuardar, lerAcumulador } from '../../../lib/batalha/requisitos/ler'
import type { AcumuladorDaFicha } from '../../../lib/batalha/requisitos/modelo'
import type { CartaoDaFicha, Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { MudarNoEditor } from './mudarNoEditor'
import { avisoDaPeca, MolduraDaPeca } from './pecas/MolduraDaPeca'
import { useVariavelCss } from './pecas/controlesDaPeca'
import { Glifo } from './pecas/glifos'
import { entradaDaPeca, fazDaPeca, ORDEM_NA_TELA, REGISTRO_DAS_PECAS, type ArredoresDaPeca } from './pecas/registro'

/**
 * AS PEÇAS NO EDITOR (rework das habilidades, E6; protótipo aprovado, `blocoPecas`): as peças da
 * mecânica, uma por moldura, na ordem da lista (subir, descer, tirar), e o catálogo "Pôr peça" com as
 * 11 famílias. O corpo de cada peça é o componente do registro (E4); aqui mora só a lista.
 *
 * O Acumulador não é peça da mecânica (D9): a moldura dele edita o `cartao.acumulador` do próprio
 * cartão. A peça que só vale num jeito de usar (a Passiva, o "Ligar e manter", a reação) troca a Ação
 * do topo ao entrar, com aviso e Desfazer, quando as outras peças deixam; senão a moldura avisa.
 */

interface PecasDaHabilidadeProps {
  mecanica: MecanicaV1
  cartao: CartaoDaFicha
  personagem: Personagem
  sistema: SistemaDeRpg
  onMudar: MudarNoEditor
  /** O cartão editado mudou fora da mecânica (o Acumulador); `aviso` = um passo próprio no Ctrl+Z. */
  onMudarCartao: (cartao: CartaoDaFicha, aviso?: string) => void
  /** D8: a ligação que mora no requisito de outro cartão da ficha; ausente = a peça só explica. */
  onMudarOutroCartao?: (cartao: CartaoDaFicha) => void
  /** O id da seção de cada peça (o papel leva até a lista). */
  prefixo: string
}

/** O jeito de usar que cada família pede (`motivoDasPecasComOUso`); `null` = vale em vários. */
const USO_QUE_PEDE: Readonly<Partial<Record<FamiliaDaPeca, UsoDaMecanica>>> = { gatilho: 'passiva', raca: 'passiva', ligada: 'passiva', imbuir: 'manter', transformacao: 'manter', devolve: 'reacao', reageComoSempre: 'ativaOuReacao', dePe: 'ativa' }

/** Por que a família não entra mais (o teto da lista, uma por família, até 5 gatilhos); `null` = entra. */
function motivoDeNaoCaber(familia: FamiliaDaPeca, pecas: readonly PecaDaMecanica[]): string | null {
  if (pecas.length >= PECAS_MAX) return `Até ${PECAS_MAX} peças numa habilidade.`
  const iguais = pecas.filter((peca) => peca.tipo === familia).length
  if (familia === 'gatilho') return iguais >= GATILHOS_MAX ? `Até ${GATILHOS_MAX} gatilhos numa passiva.` : null
  return iguais > 0 ? 'Esta peça entra uma vez só; edite a que já está na lista.' : null
}

/**
 * A mecânica com a peça nova no fim. Se a peça não roda com a Ação de agora e a troca para a Ação que
 * ela pede não quebra as outras, a Ação troca junto (com o aviso que diz isso).
 */
function comAPecaNova(mecanica: MecanicaV1, peca: PecaDaMecanica): { mecanica: MecanicaV1; trocouPara: UsoDaMecanica | null } {
  return comOUsoQueAPecaPede(mecanica, [...(mecanica.pecas ?? []), peca], peca)
}

/** A peça cabe na Ação de agora da mecânica. */
function cabeNaAcao(mecanica: MecanicaV1, pecas: readonly PecaDaMecanica[]): boolean {
  return motivoDasPecasComOUso(pecas, { ...(mecanica.uso === undefined ? {} : { uso: mecanica.uso }), overload: mecanica.limite.overload === true }) === null
}

/**
 * Migração das habilidades (M3; achado pela jornada no Fechamento da rodada 2): o "Reage como sempre" É o que a técnica faz
 * com o golpe na reação, e não junta com a defesa montada. A troca para "Reação (ou na vez)" põe a defesa de partida
 * ("anula"), então, na troca que esta peça pede, a defesa sai: sem isso o Salvar ficava apagado sem o mestre ter feito nada.
 */
function semADefesaDePartida(mecanica: MecanicaV1, peca: PecaDaMecanica): MecanicaV1 {
  if (peca.tipo !== 'reageComoSempre') return mecanica
  const { reacao: _defesaDePartida, ...semDefesa } = mecanica
  return semDefesa
}

/** A mecânica com a lista de peças; se `peca` (já na lista) não cabe na Ação de agora, troca para a que ela pede, quando as outras deixam. */
function comOUsoQueAPecaPede(mecanica: MecanicaV1, pecas: readonly PecaDaMecanica[], peca: PecaDaMecanica): { mecanica: MecanicaV1; trocouPara: UsoDaMecanica | null } {
  const junto: MecanicaV1 = { ...mecanica, pecas }
  if (cabeNaAcao(mecanica, [peca])) return { mecanica: junto, trocouPara: null }
  const pede = USO_QUE_PEDE[peca.tipo]
  // A forma Overload já vale (Overload de transformação): só a Transformação fora dela pede o "Ligar e manter".
  if (pede === undefined) return { mecanica: junto, trocouPara: null }
  const trocada = semADefesaDePartida({ ...trocarUso(mecanica, pede), pecas }, peca)
  const cabe = motivoDasPecasComOUso(pecas, { ...(trocada.uso === undefined ? {} : { uso: trocada.uso }), overload: trocada.limite.overload === true }) === null
  return cabe ? { mecanica: trocada, trocouPara: pede } : { mecanica: junto, trocouPara: null }
}

const NOME_DO_USO: Readonly<Record<UsoDaMecanica, string>> = { ativa: 'na vez', reacao: 'Reação', ativaOuReacao: 'Reação (ou na vez)', passiva: 'Passiva', manter: 'Ligar e manter' }

/** A mecânica com a lista de peças (vazia = a chave sai). */
function comAsPecas(mecanica: MecanicaV1, pecas: readonly PecaDaMecanica[]): MecanicaV1 {
  if (pecas.length > 0) return { ...mecanica, pecas }
  const { pecas: _fora, ...sem } = mecanica
  return sem
}

/**
 * M4 (migração das habilidades, P6): a troca da Ação que uma peça fez (ao entrar ou ao mudar), guardada para desfazer
 * sozinha quando a peça deixa de pedir aquela Ação (o Imbuir que passa a valer sem ligar). `antes` = a mecânica de antes
 * da troca; `depois` = a de logo depois.
 */
interface TrocaDaAcao {
  familia: FamiliaDaPeca
  antes: MecanicaV1
  depois: MecanicaV1
}

/** O resto da mecânica (fora as peças), para saber se algo mudou desde a troca. */
function semAsPecas(mecanica: MecanicaV1): string {
  const { pecas: _pecas, ...resto } = mecanica
  return JSON.stringify(resto)
}

/**
 * A troca desfeita, ou `null` (fica): a peça que trocou cabe de novo na Ação de antes, com as outras. Sem nada mudado fora
 * das peças desde a troca, volta a mecânica de antes (o dano, o alcance e o acerto que a troca tirou); senão, só a Ação.
 */
function semATroca(troca: TrocaDaAcao, atual: MecanicaV1, pecas: readonly PecaDaMecanica[], peca: PecaDaMecanica): MecanicaV1 | null {
  if (peca.tipo !== troca.familia || atual.uso !== troca.depois.uso || !cabeNaAcao(troca.antes, pecas)) return null
  if (semAsPecas(atual) === semAsPecas(troca.depois)) return comAsPecas(troca.antes, pecas)
  return comAsPecas(trocarUso(atual, troca.antes.uso ?? 'ativa'), pecas)
}

export function PecasDaHabilidade({ mecanica, cartao, personagem, sistema, onMudar, onMudarCartao, onMudarOutroCartao, prefixo }: PecasDaHabilidadeProps) {
  // Só a peça que acabou de entrar anima (as que já estavam, ao abrir, não).
  const [novaEm, setNovaEm] = useState<number | 'acumulador' | null>(null)
  const [comAcumulador, setComAcumulador] = useState(false)
  const [troca, setTroca] = useState<TrocaDaAcao | null>(null)
  const pecas = mecanica.pecas ?? []
  const acumulador = lerAcumulador(cartao.acumulador).acumulador ?? undefined
  const mostraAcumulador = acumulador !== undefined || comAcumulador
  const arredores: ArredoresDaPeca = {
    cartao: { id: cartao.id, nome: cartao.nome },
    personagem,
    atributos: sistema.atributos.map((atributo) => ({ id: atributo.id, nome: atributo.nome })),
    ...(onMudarOutroCartao === undefined ? {} : { aoMudarOutroCartao: onMudarOutroCartao }),
    fichaAberta: { personagem, sistema },
    ...(cartao.requisitos === undefined ? {} : { requisitosDoCartao: cartao.requisitos }),
    aoMudarOsRequisitos: (requisitos, nova) => {
      const comOsRequisitos = (atual: CartaoDaFicha): CartaoDaFicha => {
        const { requisitos: _antes, ...sem } = atual
        return requisitos === undefined ? sem : { ...sem, requisitos }
      }
      if (nova === undefined) onMudarCartao(comOsRequisitos(cartao))
      else onMudar(nova, undefined, comOsRequisitos)
    },
  }

  const comPecas = (lista: readonly PecaDaMecanica[]): MecanicaV1 => comAsPecas(mecanica, lista)
  // M4 (P6): a peça mudou; se ela deixa de pedir a Ação que trocou, a troca se desfaz; se passa a pedir outra, a Ação troca.
  const trocarNa = (indice: number, peca: PecaDaMecanica) => {
    const lista = pecas.map((atual, i) => (i === indice ? peca : atual))
    const nome = entradaDaPeca(peca.tipo).nome
    const desfeita = troca === null ? null : semATroca(troca, mecanica, lista, peca)
    if (troca !== null && desfeita !== null) {
      setTroca(null)
      onMudar(desfeita, `${nome} não pede mais ${NOME_DO_USO[troca.depois.uso ?? 'ativa']}: a Ação voltou a ${NOME_DO_USO[desfeita.uso ?? 'ativa']}.`)
      return
    }
    const anterior = pecas[indice]
    const cabia = anterior !== undefined && cabeNaAcao(mecanica, [anterior])
    const { mecanica: depois, trocouPara } = cabia ? comOUsoQueAPecaPede(mecanica, lista, peca) : { mecanica: comPecas(lista), trocouPara: null }
    if (trocouPara === null) {
      onMudar(depois)
      return
    }
    setTroca({ familia: peca.tipo, antes: mecanica, depois })
    onMudar(depois, `${nome} pede a Ação ${NOME_DO_USO[trocouPara]}: a Ação virou ${NOME_DO_USO[trocouPara]}.`)
  }
  const mover = (indice: number, para: number) => {
    const lista = [...pecas]
    const [peca] = lista.splice(indice, 1)
    if (peca === undefined) return
    lista.splice(para, 0, peca)
    setNovaEm(null)
    onMudar(comPecas(lista), `${entradaDaPeca(peca.tipo).nome} ${para < indice ? 'subiu' : 'desceu'}.`)
  }
  const tirar = (indice: number) => {
    const peca = pecas[indice]
    if (peca === undefined) return
    setNovaEm(null)
    onMudar(
      comPecas(pecas.filter((_atual, i) => i !== indice)),
      `${entradaDaPeca(peca.tipo).nome} saiu.`,
    )
  }
  const por = (familia: FamiliaDaPeca) => {
    const { mecanica: depois, trocouPara } = comAPecaNova(mecanica, pecaNova(familia))
    setNovaEm(pecas.length)
    if (trocouPara !== null) setTroca({ familia, antes: mecanica, depois })
    const nome = entradaDaPeca(familia).nome
    onMudar(depois, trocouPara === null ? `${nome} entrou: ajuste os números na peça.` : `${nome} entrou e a Ação virou ${NOME_DO_USO[trocouPara]}, que esta peça pede.`)
  }
  const porAcumulador = () => {
    setComAcumulador(true)
    setNovaEm('acumulador')
  }
  const mudarAcumulador = (definicao: AcumuladorDaFicha) => onMudarCartao({ ...cartao, acumulador: acumuladorParaGuardar(definicao) })
  const tirarAcumulador = () => {
    setComAcumulador(false)
    setNovaEm(null)
    const { acumulador: _fora, ...sem } = cartao
    onMudarCartao(sem, acumulador === undefined ? undefined : `O medidor ${acumulador.nome} saiu deste cartão.`)
  }

  const entradaDoAcumulador = REGISTRO_DAS_PECAS.acumulador
  return (
    <>
      {(pecas.length > 0 || mostraAcumulador) && (
        <div className="lb-ed__pecas">
          {pecas.map((peca, indice) => {
            const entrada = entradaDaPeca(peca.tipo)
            const { Componente } = entrada
            return (
              <MolduraDaPeca
                // A família e a posição: subir e descer trocam a peça de lugar sem perder o que ela tem na tela.
                key={`${peca.tipo}-${indice}`}
                id={`${prefixo}-peca-${indice}`}
                entrada={{ ...entrada, faz: fazDaPeca(peca) }}
                aviso={avisoDaPeca(peca, mecanica)}
                nova={novaEm === indice}
                {...(indice > 0 ? { onSubir: () => mover(indice, indice - 1) } : {})}
                {...(indice < pecas.length - 1 ? { onDescer: () => mover(indice, indice + 1) } : {})}
                onTirar={() => tirar(indice)}
              >
                <Componente peca={peca} mecanica={mecanica} aoMudar={(nova) => trocarNa(indice, nova)} aoMudarAMecanica={(nova) => onMudar(nova)} arredores={arredores} />
                {/* L4 (SOS 1): o "Enquanto" da passiva, o mesmo componente do "Só se" do golpe (uma coisa, um lugar). */}
                {mecanica.uso === 'passiva' && levaEnquanto(peca) && (
                  <SoSe onde="passiva" estados={peca.soSe} ficha={{ personagem, sistema }} cartaoId={cartao.id} de={entrada.nome} onChange={(soSe) => trocarNa(indice, comOEnquanto(peca, soSe))} />
                )}
              </MolduraDaPeca>
            )
          })}
          {mostraAcumulador && entradaDoAcumulador !== undefined && (
            <MolduraDaPeca entrada={entradaDoAcumulador} nova={novaEm === 'acumulador'} onTirar={tirarAcumulador} id={`${prefixo}-peca-acumulador`}>
              <entradaDoAcumulador.Componente acumulador={acumulador} aoMudar={mudarAcumulador} arredores={arredores} />
            </MolduraDaPeca>
          )}
        </div>
      )}
      <div className="lb-ed__por-peca" role="group" aria-label="Pôr peça">
        <p className="lb-ed__por-peca-tit">Pôr peça</p>
        <div className="lb-ed__tipos-peca">
          {ORDEM_NA_TELA.map((familia) => {
            if (familia === 'acumulador') {
              if (entradaDoAcumulador === undefined) return null
              return <BotaoDoCatalogo key={familia} entrada={entradaDoAcumulador} motivo={mostraAcumulador ? 'O cartão já tem o medidor: edite na lista.' : null} onPor={porAcumulador} />
            }
            const entrada = entradaDaPeca(familia)
            return <BotaoDoCatalogo key={familia} entrada={entrada} motivo={motivoDeNaoCaber(familia, pecas)} onPor={() => por(familia)} />
          })}
        </div>
      </div>
    </>
  )
}

interface EntradaNoCatalogo {
  nome: string
  faz: string
  icone: string
  cor: string
  novo: boolean
}

/** Um botão do "Pôr peça": medalhão, nome (com "novo"), a frase do que faz. Apagado, diz por quê. */
function BotaoDoCatalogo({ entrada, motivo, onPor }: { entrada: EntradaNoCatalogo; motivo: string | null; onPor: () => void }) {
  const pintar = useVariavelCss('--cor-peca', entrada.cor)
  return (
    <button ref={pintar} type="button" className="lb-ed__tipo-peca" disabled={motivo !== null} title={motivo ?? undefined} onClick={onPor}>
      <span className="lb-pc__med lb-pc__med--p" aria-hidden="true">
        <Glifo nome={entrada.icone} />
      </span>
      <b>
        {entrada.nome}
        {entrada.novo && <span className="lb-ed__selo-novo">novo</span>}
      </b>
      <small>{motivo ?? entrada.faz}</small>
    </button>
  )
}

/** O medalhão de uma família (o "Começar de um modelo" mostra a peça que o modelo novo traz). */
export function MedalhaoDaPeca({ familia }: { familia: FamiliaDaPeca }) {
  const { icone, cor } = entradaDaPeca(familia)
  return <Medalhao icone={icone} cor={cor} />
}

/** O medalhão de um desenho solto: o modelo que não monta peça nenhuma (os que abrem por derrubados) também tem o seu. */
export function Medalhao({ icone, cor }: { icone: string; cor: string }) {
  const pintar = useVariavelCss('--cor-peca', cor)
  return (
    <span ref={pintar} className="lb-pc__med lb-pc__med--p" aria-hidden="true">
      <Glifo nome={icone} />
    </span>
  )
}
