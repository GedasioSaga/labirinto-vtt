import { useId, useMemo } from 'react'
import { CD_MAX, CASAS_MAX, REGRA_DE_PARTIDA, SELOS_NO_GOLPE_MAX, TESTE_DO_TIPO_DE_PARTIDA, TIPOS_QUE_BATEM, TIPOS_QUE_CAUSAM, type GolpeDaMecanica, type MecanicaV1, type QuandoOTipoPega, type RegraQuePoeCondicao, type TesteDoTipo, type TipoComRegra, type TipoDoGolpe, type TipoQueBate, type TipoQueCausa } from '../../../../lib/batalha/mecanica/modelo'
import { CONDICAO_DO_TIPO, NOME_DO_TIPO, pecasParaOMotor } from '../../../../lib/batalha/mecanica/golpe'
import { frasesDoGolpe, type FichaDaPrevia } from '../../../../lib/batalha/mecanica/resumo'
import { DANO_MAX, NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX } from '../../../../lib/batalha/combate'
import type { ConditionSymbol } from '../../../../lib/tokenConditions'
import { simboloDoCatalogo } from '../../../condicoes/PorCondicao'
import { PastilhaDeCondicao } from '../../../PastilhaDeCondicao'
import { CampoInteiro, Escolha, Texto } from '../../blocos/controles'
import { CASAS_DO_MOVER_MAX } from '../../../../lib/batalha/mecanica/pecas'
import type { MudarNoEditor } from '../mudarNoEditor'
import { condicaoDoSeletor, useCatalogoDoSeletor, type CatalogoDoSeletor } from '../pecas/condicoesNoSeletor'
import '../../blocos/SeletorDeCondicao.css'

type EscolhaDoTipo = TipoComRegra<TipoDoGolpe>

/** O que a tela muda numa regra (cada tipo usa os seus). */
interface MudancaNaRegra {
  quando?: QuandoOTipoPega
  teste?: TesteDoTipo
  vezes?: number
  casas?: number
  porVez?: number
  porcento?: number
  forca?: number
  dano?: number
  nome?: string
  /** Condições personalizáveis (§1 linha 8): "Só o que o tipo diz" (`true`) ou "A condição inteira" (`false`). */
  soOQueOTipoDiz?: boolean
}

const QUANDO_PEGA: readonly { valor: QuandoOTipoPega; rotulo: string }[] = [
  { valor: 'sempre', rotulo: 'Sempre que acertar' },
  { valor: 'teste', rotulo: 'Com teste' },
  { valor: 'soTipo', rotulo: 'Só o tipo, sem efeito' },
]

type OQueATipoTraz = 'inteira' | 'soOTipo'

const O_QUE_O_TIPO_TRAZ: readonly { valor: OQueATipoTraz; rotulo: string }[] = [
  { valor: 'inteira', rotulo: 'A condição inteira' },
  { valor: 'soOTipo', rotulo: 'Só o que o tipo diz' },
]

/** O teto do "por cento que passa o Escudo" e do "quanto cai" do Enfraquecer. */
const PORCENTO_MAX = 100

function regraQuePoe(regra: RegraQuePoeCondicao, mudanca: MudancaNaRegra): RegraQuePoeCondicao {
  const quando = mudanca.quando ?? regra.quando
  // O teste só existe no "com teste"; voltar a ele traz o de antes (ou o de partida).
  const teste = quando === 'teste' ? (mudanca.teste ?? regra.teste ?? TESTE_DO_TIPO_DE_PARTIDA) : undefined
  // A escolha da condição segue a regra em toda mudança; no "só o tipo" não há condição, então ela sai (o leitor a recusa ali).
  const soOQueOTipoDiz = quando !== 'soTipo' && (mudanca.soOQueOTipoDiz ?? regra.soOQueOTipoDiz === true)
  return { quando, vezes: mudanca.vezes ?? regra.vezes, ...(teste === undefined ? {} : { teste }), ...(soOQueOTipoDiz ? { soOQueOTipoDiz: true } : {}) }
}

/** A escolha com a regra mudada, no tipo dela. */
function comMudanca(escolha: EscolhaDoTipo, mudanca: MudancaNaRegra): EscolhaDoTipo {
  switch (escolha.tipo) {
    case 'perfurante':
      return { tipo: 'perfurante', regra: { porcento: mudanca.porcento ?? escolha.regra.porcento } }
    case 'impacto':
      return { tipo: 'impacto', regra: { ...regraQuePoe(escolha.regra, mudanca), casas: mudanca.casas ?? escolha.regra.casas } }
    case 'congelamento':
      return { tipo: 'congelamento', regra: { ...regraQuePoe(escolha.regra, mudanca), casas: mudanca.casas ?? escolha.regra.casas } }
    case 'cortante':
      return { tipo: 'cortante', regra: { ...regraQuePoe(escolha.regra, mudanca), porVez: mudanca.porVez ?? escolha.regra.porVez } }
    case 'queimadura':
      return { tipo: 'queimadura', regra: { ...regraQuePoe(escolha.regra, mudanca), porVez: mudanca.porVez ?? escolha.regra.porVez } }
    case 'veneno':
      return { tipo: 'veneno', regra: { ...regraQuePoe(escolha.regra, mudanca), porVez: mudanca.porVez ?? escolha.regra.porVez } }
    case 'choque':
      return { tipo: 'choque', regra: { ...regraQuePoe(escolha.regra, mudanca), porVez: mudanca.porVez ?? escolha.regra.porVez } }
    case 'cegueira':
      return { tipo: 'cegueira', regra: regraQuePoe(escolha.regra, mudanca) }
    case 'enfraquecer':
      return { tipo: 'enfraquecer', regra: { ...regraQuePoe(escolha.regra, mudanca), forca: mudanca.forca ?? escolha.regra.forca, dano: mudanca.dano ?? escolha.regra.dano } }
    case 'outro':
      return { tipo: 'outro', regra: { ...regraQuePoe(escolha.regra, mudanca), nome: mudanca.nome ?? escolha.regra.nome, porVez: mudanca.porVez ?? escolha.regra.porVez } }
  }
}

/** O tipo novo com a regra de partida (os padrões aprovados no protótipo). */
function tipoQueBateNovo(tipo: TipoQueBate): TipoComRegra<TipoQueBate> {
  switch (tipo) {
    case 'impacto':
      return { tipo, regra: REGRA_DE_PARTIDA.impacto }
    case 'cortante':
      return { tipo, regra: REGRA_DE_PARTIDA.cortante }
    case 'perfurante':
      return { tipo, regra: REGRA_DE_PARTIDA.perfurante }
  }
}

function tipoQueCausaNovo(tipo: TipoQueCausa): TipoComRegra<TipoQueCausa> {
  switch (tipo) {
    case 'queimadura':
      return { tipo, regra: REGRA_DE_PARTIDA.queimadura }
    case 'veneno':
      return { tipo, regra: REGRA_DE_PARTIDA.veneno }
    case 'congelamento':
      return { tipo, regra: REGRA_DE_PARTIDA.congelamento }
    case 'choque':
      return { tipo, regra: REGRA_DE_PARTIDA.choque }
    case 'cegueira':
      return { tipo, regra: REGRA_DE_PARTIDA.cegueira }
    case 'enfraquecer':
      return { tipo, regra: REGRA_DE_PARTIDA.enfraquecer }
    case 'outro':
      return { tipo, regra: REGRA_DE_PARTIDA.outro }
  }
}

function ehQueBate(escolha: EscolhaDoTipo): escolha is TipoComRegra<TipoQueBate> {
  return escolha.tipo === 'impacto' || escolha.tipo === 'cortante' || escolha.tipo === 'perfurante'
}

/** A mecânica com o golpe novo; sem tipo nenhum, a chave sai (a técnica volta a caber na versão de antes). */
function comGolpe(mecanica: MecanicaV1, golpe: GolpeDaMecanica): MecanicaV1 {
  const { golpe: _antes, ...sem } = mecanica
  const causa = golpe.causa === undefined || golpe.causa.length === 0 ? undefined : golpe.causa
  if (golpe.bate === undefined && causa === undefined) return sem
  return { ...sem, golpe: { ...(golpe.bate === undefined ? {} : { bate: golpe.bate }), ...(causa === undefined ? {} : { causa }) } }
}

/** A condição que o tipo põe, no botão do tipo (pedido de 29/11): o nome e a pastilha dela; sem `nome` = não põe. */
interface CondicaoDoBotao {
  nome: string | null
  simbolo: ConditionSymbol | null
}

/**
 * A condição de cada tipo, pela lista dos seletores (uma criada com o mesmo nome vence a de fábrica, como na batalha).
 * O Perfurante não põe; o Outro põe a do nome escolhido, e sem estar escolhido ainda não tem nome.
 */
function condicaoDoBotao(tipo: TipoDoGolpe, escolha: EscolhaDoTipo | undefined, catalogo: CatalogoDoSeletor): CondicaoDoBotao {
  const nome = tipo === 'perfurante' ? null : tipo === 'outro' ? (escolha?.tipo === 'outro' && escolha.regra.nome.trim() !== '' ? escolha.regra.nome.trim() : null) : CONDICAO_DO_TIPO[tipo]
  const condicao = nome === null ? null : condicaoDoSeletor(catalogo, nome)
  return { nome, simbolo: condicao === null ? null : simboloDoCatalogo(condicao) }
}

/** O `title` do botão do tipo: a condição que ele põe e, travado, o porquê. */
function dicaDoBotao(tipo: TipoDoGolpe, condicao: CondicaoDoBotao, travado: boolean): string | undefined {
  const poe = condicao.nome !== null ? `Põe ${condicao.nome}` : tipo === 'outro' ? 'Põe a condição com o nome que você escrever' : null
  const partes = [poe, travado ? `Até ${SELOS_NO_GOLPE_MAX} condições no mesmo golpe` : null].filter((parte): parte is string => parte !== null)
  return partes.length === 0 ? undefined : partes.join('. ')
}

/** Quantas condições o golpe põe: os tipos que pegam (o Perfurante e o "só o tipo" não) e os selos dos Efeitos no alvo. */
function condicoesNoGolpe(mecanica: MecanicaV1): number {
  const { bate, causa = [] } = mecanica.golpe ?? {}
  const tipos = [...(bate === undefined || bate.tipo === 'perfurante' ? [] : [bate]), ...causa].filter((escolha) => escolha.regra.quando !== 'soTipo')
  return tipos.length + mecanica.efeitos.filter((efeito) => efeito.tipo === 'selo' && efeito.em === undefined).length
}

interface RegraDoTipoProps {
  escolha: EscolhaDoTipo
  frase: string
  ficha: FichaDaPrevia
  onMudar: (mudanca: MudancaNaRegra) => void
  onTirar: () => void
}

/** Um tipo escolhido: o que faz em frase, os números dele, quando pega e o teste. */
function RegraDoTipo({ escolha, frase, ficha, onMudar, onTirar }: RegraDoTipoProps) {
  const nome = NOME_DO_TIPO[escolha.tipo]
  const atributos = ficha.sistema.atributos
  return (
    <div className="lb-ed__regra" data-tipo={escolha.tipo}>
      <div className="lb-ed__regra-cab">
        <span className="lb-ed__regra-tit">{nome}</span>
        <span className="lb-ed__etq" data-c="auto" title="O motor da batalha já faz isto">
          o app já faz
        </span>
        <button type="button" className="lb-ed__bt lb-ed__bt--fantasma lb-ed__bt--p lb-ed__bt--ic" aria-label={`Tirar ${nome}`} onClick={onTirar}>
          ×
        </button>
      </div>
      <p className="lb-ed__dica lb-ed__regra-frase">{frase}</p>
      <div className="lb-ed__regra-faz">
        {escolha.tipo === 'perfurante' ? (
          <CampoInteiro rotulo="Passa" valor={escolha.regra.porcento} minimo={1} maximo={PORCENTO_MAX} depois="% do dano direto no HP" onChange={(porcento) => onMudar({ porcento })} />
        ) : (
          escolha.regra.quando !== 'soTipo' && (
            <>
              {escolha.tipo === 'outro' && <Texto rotulo="Nome" valor={escolha.regra.nome} maximo={NOME_DO_SELO_MAX} placeholder="Marcado" onChange={(nomeDoSelo) => onMudar({ nome: nomeDoSelo })} />}
              <CampoInteiro rotulo="Dura" valor={escolha.regra.vezes} minimo={1} maximo={TURNOS_DO_SELO_MAX} depois={escolha.regra.vezes === 1 ? 'vez dele' : 'vezes dele'} onChange={(vezes) => onMudar({ vezes })} />
              {(escolha.tipo === 'cortante' || escolha.tipo === 'queimadura' || escolha.tipo === 'veneno' || escolha.tipo === 'outro') && (
                <CampoInteiro rotulo="Tira" valor={escolha.regra.porVez} minimo={escolha.tipo === 'outro' ? 0 : 1} maximo={DANO_MAX} depois="de HP por vez" onChange={(porVez) => onMudar({ porVez })} />
              )}
              {escolha.tipo === 'choque' && <CampoInteiro rotulo="Tira" valor={escolha.regra.porVez} minimo={1} maximo={DANO_MAX} depois="de SP por vez" onChange={(porVez) => onMudar({ porVez })} />}
              {escolha.tipo === 'congelamento' && <CampoInteiro rotulo="Alcance" valor={escolha.regra.casas} minimo={1} maximo={CASAS_MAX} depois="casas a menos" onChange={(casas) => onMudar({ casas })} />}
              {escolha.tipo === 'enfraquecer' && (
                <>
                  <CampoInteiro rotulo="Força −" valor={escolha.regra.forca} minimo={0} maximo={DANO_MAX} onChange={(forca) => onMudar({ forca })} />
                  <CampoInteiro rotulo="Dano −" valor={escolha.regra.dano} minimo={0} maximo={DANO_MAX} onChange={(dano) => onMudar({ dano })} />
                </>
              )}
            </>
          )
        )}
        {/* Kit magnético (D11): o app empurra (o Mover para longe, sem atravessar parede, com Desfazer), não mais o mestre. */}
        {escolha.tipo === 'impacto' && <CampoInteiro rotulo="Empurra" valor={escolha.regra.casas} minimo={0} maximo={CASAS_DO_MOVER_MAX} depois="casas para longe de quem usa" onChange={(casas) => onMudar({ casas })} />}
      </div>
      {escolha.tipo !== 'perfurante' && (
        <div className="lb-ed__regra-quando">
          <Escolha<QuandoOTipoPega> legenda={`Quando ${nome} pega`} opcoes={QUANDO_PEGA} valor={escolha.regra.quando} onChange={(quando) => onMudar({ quando })} />
          {escolha.regra.quando !== 'soTipo' && (
            <Escolha<OQueATipoTraz>
              legenda="O que a condição traz"
              opcoes={O_QUE_O_TIPO_TRAZ}
              valor={escolha.regra.soOQueOTipoDiz === true ? 'soOTipo' : 'inteira'}
              onChange={(traz) => onMudar({ soOQueOTipoDiz: traz === 'soOTipo' })}
            />
          )}
          {escolha.regra.quando === 'teste' && (
            <div className="lb-mec__linha">
              <span className="lb-mec__numero">
                <label className="lb-mec__numero-rotulo">
                  O alvo testa{' '}
                  <select
                    className="lb-input lb-ed__sel"
                    value={escolha.regra.teste?.atributo ?? TESTE_DO_TIPO_DE_PARTIDA.atributo}
                    onChange={(evento) => onMudar({ teste: { atributo: evento.target.value, cd: escolha.regra.teste?.cd ?? TESTE_DO_TIPO_DE_PARTIDA.cd } })}
                  >
                    {!atributos.some((atributo) => atributo.id === (escolha.regra.teste?.atributo ?? TESTE_DO_TIPO_DE_PARTIDA.atributo)) && <option value={escolha.regra.teste?.atributo ?? TESTE_DO_TIPO_DE_PARTIDA.atributo}>{escolha.regra.teste?.atributo ?? TESTE_DO_TIPO_DE_PARTIDA.atributo}</option>}
                    {atributos.map((atributo) => (
                      <option key={atributo.id} value={atributo.id}>
                        {atributo.nome}
                      </option>
                    ))}
                  </select>
                </label>
              </span>
              <CampoInteiro
                rotulo="contra CD"
                valor={escolha.regra.teste !== undefined && 'fixo' in escolha.regra.teste.cd ? escolha.regra.teste.cd.fixo : 12}
                minimo={1}
                maximo={CD_MAX}
                depois="; falhou, pega"
                onChange={(cd) => onMudar({ teste: { atributo: escolha.regra.teste?.atributo ?? TESTE_DO_TIPO_DE_PARTIDA.atributo, cd: { fixo: cd } } })}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * LINHA GOLPE (EDITOR.md §3.1 e §3.2; protótipo `htmlGolpe`): como bate (um só) e o que causa
 * (vários, até o teto de condições no mesmo golpe). Grava a ESCOLHA na mecânica (`golpe`, versão
 * 4); quem a vira peças é a leitura do motor (`pecasParaOMotor`), nunca o editor.
 */
export function LinhaDoGolpe({ mecanica, ficha, onChange }: { mecanica: MecanicaV1; ficha: FichaDaPrevia; onChange: MudarNoEditor }) {
  const rotuloId = useId()
  const catalogo = useCatalogoDoSeletor()
  const golpe = mecanica.golpe ?? {}
  const causa = golpe.causa ?? []
  const cheio = condicoesNoGolpe(mecanica) >= SELOS_NO_GOLPE_MAX
  const frases = useMemo(() => frasesDoGolpe(mecanica, ficha), [mecanica, ficha])
  // O que a batalha lê hoje: o motivo de ir à mão (desde a ED4 o teste para pegar e o Congelado rodam) aparece sem esconder.
  const motor = useMemo(() => pecasParaOMotor(mecanica), [mecanica])
  const escolhidos: EscolhaDoTipo[] = [...(golpe.bate === undefined ? [] : [golpe.bate]), ...causa]

  const trocarBate = (tipo: TipoQueBate) => onChange(comGolpe(mecanica, { ...golpe, bate: golpe.bate?.tipo === tipo ? undefined : tipoQueBateNovo(tipo) }))
  const trocarCausa = (tipo: TipoQueCausa) => {
    const tem = causa.some((escolha) => escolha.tipo === tipo)
    if (!tem && cheio) return
    onChange(comGolpe(mecanica, { ...golpe, causa: tem ? causa.filter((escolha) => escolha.tipo !== tipo) : [...causa, tipoQueCausaNovo(tipo)] }))
  }
  const mudar = (escolha: EscolhaDoTipo, mudanca: MudancaNaRegra) => {
    const nova = comMudanca(escolha, mudanca)
    if (ehQueBate(nova)) onChange(comGolpe(mecanica, { ...golpe, bate: nova }))
    else onChange(comGolpe(mecanica, { ...golpe, causa: causa.map((atual) => (atual.tipo === nova.tipo ? nova : atual)) }))
  }
  const tirar = (escolha: EscolhaDoTipo) => (ehQueBate(escolha) ? trocarBate(escolha.tipo) : trocarCausa(escolha.tipo))

  return (
    <>
      <div className="lb-ed__tipos-linha">
        <span className="lb-ed__rot" id={`${rotuloId}-bate`}>
          Como bate
        </span>
        <div className="lb-ed__tipos" role="group" aria-labelledby={`${rotuloId}-bate`}>
          {TIPOS_QUE_BATEM.map((tipo) => {
            const condicao = condicaoDoBotao(tipo, golpe.bate?.tipo === tipo ? golpe.bate : undefined, catalogo)
            return (
              <button key={tipo} type="button" className="lb-ed__tipo lb-cs-tipo" aria-pressed={golpe.bate?.tipo === tipo} title={dicaDoBotao(tipo, condicao, false)} data-tipo={tipo} onClick={() => trocarBate(tipo)}>
                {condicao.simbolo !== null && <PastilhaDeCondicao symbol={condicao.simbolo} tamanho={18} />}
                {NOME_DO_TIPO[tipo]}
              </button>
            )
          })}
        </div>
      </div>
      <div className="lb-ed__tipos-linha">
        <span className="lb-ed__rot" id={`${rotuloId}-causa`}>
          O que causa
        </span>
        <div className="lb-ed__tipos" role="group" aria-labelledby={`${rotuloId}-causa`}>
          {TIPOS_QUE_CAUSAM.map((tipo) => {
            const escolhido = causa.find((escolha) => escolha.tipo === tipo)
            const marcado = escolhido !== undefined
            const travado = !marcado && cheio
            const condicao = condicaoDoBotao(tipo, escolhido, catalogo)
            return (
              <button
                key={tipo}
                type="button"
                className="lb-ed__tipo lb-cs-tipo"
                aria-pressed={marcado}
                aria-disabled={travado || undefined}
                title={dicaDoBotao(tipo, condicao, travado)}
                data-tipo={tipo}
                onClick={() => trocarCausa(tipo)}
              >
                {condicao.simbolo !== null && <PastilhaDeCondicao symbol={condicao.simbolo} tamanho={18} />}
                {NOME_DO_TIPO[tipo]}
              </button>
            )
          })}
        </div>
      </div>
      {escolhidos.length === 0 ? (
        <p className="lb-ed__vazio">O golpe ainda não tem tipo. Escolha como bate e o que causa; cada um já vem com uma regra que dá para mudar. Sem tipo, ele só dá o dano.</p>
      ) : (
        <div className="lb-ed__regras">
          {escolhidos.map((escolha, indice) => (
            <RegraDoTipo key={escolha.tipo} escolha={escolha} frase={frases[indice] ?? ''} ficha={ficha} onMudar={(mudanca) => mudar(escolha, mudanca)} onTirar={() => tirar(escolha)} />
          ))}
        </div>
      )}
      {cheio && <p className="lb-ed__dica">Este golpe já põe {SELOS_NO_GOLPE_MAX} condições: o máximo num golpe só. Para outra, mude um tipo para "Só o tipo, sem efeito".</p>}
      {motor.tipo === 'invalida' && (
        <p className="lb-ed__depois" role="note">
          Na batalha, por enquanto, esta técnica vai à mão: {motor.motivo}.
        </p>
      )}
    </>
  )
}
