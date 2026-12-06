import { useId, useState } from 'react'
import { alcanceDaMecanica } from '../../../lib/batalha/alcanceDoCartao'
import { corDoAlcance } from '../../../lib/batalha/alcance/cor'
import { descreverAlcance } from '../../../lib/batalha/alcance/forma'
import { NOME_DO_SELO_MAX } from '../../../lib/batalha/combate'
import { CASAS_MAX, alcanceAceitaOValor, areaAceitaOValor, testeRolado, type AlvoDaMecanica, type QuemOAlvoPega } from '../../../lib/batalha/mecanica/modelo'
import { alvoComForma, ehAjuda, formaNova, ladoValido, motivoDoQuem, trocarQuem } from '../../../lib/batalha/mecanica/modelos'
import { fraseDoAlvo, fraseDoQueOAlvoPrecisa } from '../../../lib/batalha/mecanica/resumo'
import { valorDaFicha, valoresDaFicha, type ValorDaFicha } from '../../../lib/batalha/valoresDaFicha'
import { CampoDeEtiquetas } from '../../SugestoesDeEtiqueta'
import { EscolhaDaForma } from '../alcance/EscolhaDaForma'
import { ANEL_MINIMO, FORMAS_NA_TELA, alvoNaForma, formaNaTelaDoAlvo } from '../alcance/formaNaTela'
import { Bloco, CampoInteiro, Escolha, Marcar, Texto, type BlocosProps } from './controles'

/**
 * O bloco 4 da mecânica: em quem pega, a forma do alcance (fase F do alcance, ALCANCE.md §8: os
 * 7 desenhos do protótipo mais a área num ponto e numa ficha, o número em toda forma), (fase 5)
 * o selo que o alvo precisa ter e (kit magnético, PLANO.md D8 e lacunas 4 e 5) o golpe corpo a
 * corpo, a etiqueta que o alvo precisa ter e o alcance e a área "do valor" da ficha.
 */

/** Por que a arma montada não pega em aliado nem em quem usa: o Atacar com ela vai em inimigo. */
const ARMA_SO_EM_INIMIGO = 'Na arma, o Atacar vai em inimigo'

const QUEM: readonly { valor: QuemOAlvoPega; rotulo: string }[] = [
  { valor: 'inimigos', rotulo: 'Inimigos' },
  { valor: 'aliados', rotulo: 'Aliados' },
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'escolha', rotulo: 'A escolher' },
  { valor: 'si', rotulo: 'Em quem usa' },
]

type Mudar = (alvo: AlvoDaMecanica) => void

/** Fase 6: o alcance de partida ao desmarcar "Sem limite" (o da Explosão à distância). */
const ALCANCE_DE_PARTIDA = 6

/** O alvo escolhido um a um: 1 alvo ou vários (e o "dividir o dano"). */
function QuantosAlvos({ alvo, onChange }: { alvo: AlvoDaMecanica; onChange: Mudar }) {
  const { forma } = alvo
  if (forma.tipo !== 'um' && forma.tipo !== 'varios') return null
  return (
    <>
      <Escolha
        legenda="Quantos"
        opcoes={[
          { valor: 'um', rotulo: '1 alvo' },
          { valor: 'varios', rotulo: 'Vários' },
        ]}
        valor={forma.tipo}
        onChange={(tipo) => onChange(alvoComForma(alvo, formaNova(tipo, forma)))}
      />
      {forma.tipo === 'varios' && (
        <>
          <CampoInteiro rotulo="Até" valor={forma.max} minimo={2} maximo={CASAS_MAX} depois="alvos" onChange={(max) => onChange(alvoComForma(alvo, { ...forma, max }))} />
          <Marcar rotulo="Dividir o dano entre eles" marcado={forma.dividirDano === true} onChange={(sim) => onChange(alvoComForma(alvo, sim ? { ...forma, dividirDano: true } : { tipo: 'varios', max: forma.max }))} />
          {/* Migração das habilidades (M1): só a base se divide; as somas (resposta, raça, todo golpe) vão inteiras em cada alvo. */}
          {forma.dividirDano === true && (
            <Marcar
              rotulo="Somas inteiras em cada alvo (só a base se divide)"
              marcado={forma.somaInteira === true}
              onChange={(sim) => onChange(alvoComForma(alvo, sim ? { ...forma, somaInteira: true } : { tipo: 'varios', max: forma.max, dividirDano: true }))}
            />
          )}
        </>
      )}
    </>
  )
}

/**
 * Kit magnético (D8): "do valor [Campo ▾]": o número segue um valor da ficha de quem usa (a peça Valores da ficha)
 * e o número do campo fica de reserva, para a técnica copiada para outra ficha. Sem valor na ficha, nada a escolher.
 */
function DoValor({ oQue, nome, reserva, valores, onChange }: { oQue: string; nome: string | undefined; reserva: number; valores: readonly ValorDaFicha[]; onChange: (nome: string | undefined) => void }) {
  const id = useId()
  const achado = nome === undefined ? null : valorDaFicha(valores, nome)
  if (valores.length === 0 && nome === undefined) return null
  return (
    <>
      <span className="lb-mec__texto">
        <label className="lb-mec__numero-rotulo" htmlFor={id}>
          do valor
        </label>
        <select id={id} className="lb-input" aria-label={`do valor da ficha (${oQue})`} value={nome ?? ''} onChange={(evento) => onChange(evento.target.value === '' ? undefined : evento.target.value)}>
          <option value="">não: o número</option>
          {valores.map((valor) => (
            <option key={valor.nome} value={valor.nome}>
              {valor.nome} ({valor.n})
            </option>
          ))}
          {nome !== undefined && achado === null && <option value={nome}>{nome} (não está nesta ficha)</option>}
        </select>
      </span>
      {nome !== undefined && (
        <p className="lb-field__hint">
          {achado === null ? `Esta ficha não tem o valor ${nome}: vale o ${reserva}.` : `${oQue} segue o ${achado.nome} da ficha (agora ${achado.n}); o ${reserva} vale na ficha sem ele.`}
        </p>
      )}
    </>
  )
}

/** O alvo com o "do valor" do alcance trocado (ausente = sem o campo). */
function comOAlcanceDoValor(alvo: AlvoDaMecanica, nome: string | undefined): AlvoDaMecanica {
  const { alcanceDoValor: _antes, ...sem } = alvo
  return nome === undefined ? sem : { ...sem, alcanceDoValor: nome }
}

/** O alvo com o "do valor" do tamanho da área trocado (ausente = sem o campo). */
function comAAreaDoValor(alvo: AlvoDaMecanica, nome: string | undefined): AlvoDaMecanica {
  const { areaDoValor: _antes, ...sem } = alvo
  return nome === undefined ? sem : { ...sem, areaDoValor: nome }
}

/** O alcance do alvo escolhido ou do centro da área longe; sem marcar = sem limite (a mesa não confere, como antes). */
function AteQuantasCasas({ alvo, rotulo, valores, onChange }: { alvo: AlvoDaMecanica; rotulo: string; valores: readonly ValorDaFicha[]; onChange: Mudar }) {
  const trocar = (casas: number | null) => {
    // O "do valor" vai junto com o alcance de reserva dele.
    const { alcance: _antes, alcanceMinimo: _minimo, alcanceDoValor: _doValor, ...sem } = alvo
    onChange(casas === null ? sem : { ...sem, alcance: casas, ...(alvo.alcanceDoValor === undefined ? {} : { alcanceDoValor: alvo.alcanceDoValor }) })
  }
  return (
    <>
      {alvo.alcance !== undefined && <CampoInteiro rotulo={rotulo} valor={alvo.alcance} minimo={1} maximo={CASAS_MAX} depois="casas de quem usa" onChange={(casas) => trocar(casas)} />}
      {alcanceAceitaOValor(alvo) && alvo.alcance !== undefined && <DoValor oQue="O alcance" nome={alvo.alcanceDoValor} reserva={alvo.alcance} valores={valores} onChange={(nome) => onChange(comOAlcanceDoValor(alvo, nome))} />}
      <Marcar rotulo="Sem limite de distância" marcado={alvo.alcance === undefined} onChange={(sim) => trocar(sim ? null : ALCANCE_DE_PARTIDA)} />
    </>
  )
}

/** O tamanho da área (raio, linha, cruz, leque) com o "do valor" ao lado. */
function TamanhoDaArea({ alvo, casas, rotulo, depois, valores, onChange }: { alvo: AlvoDaMecanica; casas: number; rotulo: string; depois: string; valores: readonly ValorDaFicha[]; onChange: Mudar }) {
  const { forma } = alvo
  if (!('casas' in forma) || !areaAceitaOValor(forma)) return null
  return (
    <>
      <CampoInteiro rotulo={rotulo} valor={casas} minimo={1} maximo={CASAS_MAX} depois={depois} onChange={(novas) => onChange(alvoComForma(alvo, { ...forma, casas: novas }))} />
      <DoValor oQue="O tamanho da área" nome={alvo.areaDoValor} reserva={casas} valores={valores} onChange={(nome) => onChange(comAAreaDoValor(alvo, nome))} />
    </>
  )
}

function NumerosDoAlvo({ alvo, valores, onChange }: { alvo: AlvoDaMecanica; valores: readonly ValorDaFicha[]; onChange: Mudar }) {
  const { forma } = alvo
  switch (forma.tipo) {
    case 'um':
    case 'varios': {
      const { alcance, alcanceMinimo } = alvo
      if (alcanceMinimo !== undefined && alcance !== undefined) {
        // O anel: de `alcanceMinimo` a `alcance`, nunca colado (o mínimo de 2 até o máximo).
        return (
          <>
            <QuantosAlvos alvo={alvo} onChange={onChange} />
            <CampoInteiro rotulo="De" valor={alcanceMinimo} minimo={ANEL_MINIMO} maximo={alcance} depois="casas" onChange={(de) => onChange({ ...alvo, alcanceMinimo: de })} />
            <CampoInteiro rotulo="Até" valor={alcance} minimo={Math.max(ANEL_MINIMO, alcanceMinimo)} maximo={CASAS_MAX} depois="casas (nunca colado)" onChange={(ate) => onChange({ ...alvo, alcance: ate })} />
          </>
        )
      }
      return (
        <>
          <QuantosAlvos alvo={alvo} onChange={onChange} />
          <AteQuantasCasas alvo={alvo} rotulo="Até" valores={valores} onChange={onChange} />
        </>
      )
    }
    case 'linha':
      return (
        <>
          <TamanhoDaArea alvo={alvo} casas={forma.casas} rotulo="Distância" depois="casas" valores={valores} onChange={onChange} />
          <Marcar rotulo="Inclui diagonal" marcado={forma.diagonal === true} onChange={(sim) => onChange(alvoComForma(alvo, sim ? { tipo: 'linha', casas: forma.casas, diagonal: true } : { tipo: 'linha', casas: forma.casas }))} />
        </>
      )
    case 'cruz':
    case 'leque':
      return <TamanhoDaArea alvo={alvo} casas={forma.casas} rotulo="Distância" depois="casas" valores={valores} onChange={onChange} />
    case 'raio':
      if (forma.centro === undefined) return <TamanhoDaArea alvo={alvo} casas={forma.casas} rotulo="Distância" depois="casas em volta de quem usa" valores={valores} onChange={onChange} />
      return (
        <>
          <AteQuantasCasas alvo={alvo} rotulo={forma.centro === 'ponto' ? 'O ponto a até' : 'A ficha a até'} valores={valores} onChange={onChange} />
          <TamanhoDaArea alvo={alvo} casas={forma.casas} rotulo="Explode" depois={`${forma.casas === 1 ? 'casa' : 'casas'} em volta ${forma.centro === 'ponto' ? 'do ponto' : 'da ficha'}`} valores={valores} onChange={onChange} />
        </>
      )
    case 'quadrado':
      return (
        <>
          {forma.centro === 'ponto' && <AteQuantasCasas alvo={alvo} rotulo="O ponto a até" valores={valores} onChange={onChange} />}
          <CampoInteiro rotulo="Lado" valor={forma.lado} minimo={1} maximo={CASAS_MAX} depois={`casas (${forma.lado} x ${forma.lado})`} onChange={(lado) => onChange(alvoComForma(alvo, { ...forma, lado: ladoValido(lado, forma.centro) }))} />
          {forma.centro !== 'frente' && <p className="lb-field__hint">Em volta, o lado é ímpar: 3 x 3 pega 1 casa para cada lado.</p>}
        </>
      )
  }
}

/** O texto digitado de um campo do "só em quem tem": vazio (só espaço) = sem o campo. */
function textoOuNada(texto: string): string | undefined {
  return texto.trim() === '' ? undefined : texto
}

/**
 * Fase 5 (`exigeSelo`) e kit magnético (lacuna 4, `exigeEtiqueta`): só vale em quem tem o selo, a etiqueta (a da
 * ficha ou de um item equipado) ou um dos dois; a mira recusa os outros com o motivo. Marcada e vazia, nada vale
 * ainda: a caixa fica aberta para escrever (apagar o texto para trocar não a fecha).
 */
function SoEmQuemTem({ alvo, onChange }: { alvo: AlvoDaMecanica; onChange: Mudar }) {
  const idBase = useId()
  const { exigeSelo: selo, exigeEtiqueta: etiqueta } = alvo
  const [aberta, setAberta] = useState(selo !== undefined || etiqueta !== undefined)
  const marcada = aberta || selo !== undefined || etiqueta !== undefined
  const trocar = (novoSelo: string | undefined, novaEtiqueta: string | undefined) => {
    const { exigeSelo: _selo, exigeEtiqueta: _etiqueta, ...sem } = alvo
    onChange({ ...sem, ...(novoSelo === undefined ? {} : { exigeSelo: novoSelo }), ...(novaEtiqueta === undefined ? {} : { exigeEtiqueta: novaEtiqueta }) })
  }
  return (
    <>
      <Marcar
        rotulo={ehAjuda(alvo.quem) ? 'Só em quem já tem um selo ou uma etiqueta' : 'Só contra quem já tem um selo ou uma etiqueta'}
        marcado={marcada}
        onChange={(sim) => {
          setAberta(sim)
          if (!sim) trocar(undefined, undefined)
        }}
      />
      {marcada && (
        <>
          <div className="lb-mec__linha lb-mec__linha--recuo">
            <Texto rotulo="O selo" valor={selo ?? ''} maximo={NOME_DO_SELO_MAX} placeholder="Ex.: Polarizado" onChange={(texto) => trocar(textoOuNada(texto), etiqueta)} />
          </div>
          {/* O mesmo seletor da ficha e do item (pedido de 04/12/2026), com uma etiqueta só: marcar outra troca. */}
          <div className="lb-mec__linha--recuo">
            <CampoDeEtiquetas
              idBase={`${idBase}-etiqueta`}
              rotulo="ou a etiqueta"
              maximo={1}
              etiquetas={etiqueta === undefined ? [] : [etiqueta]}
              dica="Basta um dos dois. A etiqueta é a da ficha ou de um item equipado (o Sabre Metálico). Nenhum, vale em qualquer um."
              onMudar={(lista) => trocar(selo, lista[0])}
            />
          </div>
        </>
      )}
    </>
  )
}

export function BlocoDoAlvo({ mecanica, ficha, onChange, naArma = false }: Pick<BlocosProps, 'mecanica' | 'ficha' | 'onChange' | 'naArma'>) {
  const { alvo } = mecanica
  // A cor das casas: a de toda a mesa (`corDoAlcance`): a arma é o Atacar, e sem peça de dano não há dano (`danoDasPecas`).
  const cor = corDoAlcance(naArma || mecanica.dano !== undefined ? { tipo: 'atacar' } : { tipo: 'cartao', dano: { tipo: 'semDano' } })
  const forma = alcanceDaMecanica(mecanica)
  const valores = valoresDaFicha(ficha.personagem)
  const trocarAlvo = (novo: AlvoDaMecanica) => onChange({ ...mecanica, alvo: novo })
  const trocarCorpo = (sim: boolean) => {
    const { corpoACorpo: _antes, corpoACorpoSemRaca: _semRaca, ...sem } = alvo
    trocarAlvo(sim ? { ...sem, corpoACorpo: true } : sem)
  }
  // P7 (migração das habilidades): o golpe corpo a corpo que não soma a raça (o texto da técnica já escreve o bônus).
  const trocarSemRaca = (sim: boolean) => {
    const { corpoACorpoSemRaca: _antes, ...sem } = alvo
    trocarAlvo(sim ? { ...sem, corpoACorpoSemRaca: true } : sem)
  }
  // Migração das habilidades (P3): "Sem alvo" só no alvo escolhido, sem caído nem teste rolado (a leitura recusa o resto).
  const semAlvoCabe = (alvo.forma.tipo === 'um' || alvo.forma.tipo === 'varios') && alvo.estado === undefined && !testeRolado(mecanica.teste)
  const trocarSemAlvo = (sim: boolean) => {
    const { semAlvo: _antes, ...sem } = alvo
    trocarAlvo(sim ? { ...sem, semAlvo: true } : sem)
  }
  return (
    <Bloco numero={4} titulo="Em quem pega" frase={`${fraseDoAlvo(mecanica)}${fraseDoQueOAlvoPrecisa(alvo)}`} abertoAoMontar>
      <Escolha
        legenda="Pega"
        // ED7: na arma montada, o Atacar vai em inimigo (`motivoDaArmaNasPecas`): ajuda e "em quem usa" ficam cinza com o motivo.
        opcoes={QUEM.map((quem) => ({ ...quem, bloqueio: quem.valor === alvo.quem ? null : naArma && ehAjuda(quem.valor) ? ARMA_SO_EM_INIMIGO : motivoDoQuem(mecanica, quem.valor) }))}
        valor={alvo.quem}
        onChange={(quem) => onChange(trocarQuem(mecanica, quem))}
      />
      {alvo.quem !== 'si' ? (
        <>
          <EscolhaDaForma legenda="Forma do alcance" opcoes={naArma ? FORMAS_DA_ARMA : FORMAS_NA_TELA} valor={formaNaTelaDoAlvo(alvo)} cor={cor} onChange={(tipo) => trocarAlvo(alvoNaForma(alvo, tipo))} />
          {naArma && <p className="lb-field__hint">Na arma montada, o Atacar vai em 1 ou vários alvos: alvo até N ou anel. Linha, leque e área ficam nas técnicas, ou no alcance da arma sem mecânica.</p>}
          <div className="lb-mec__linha lb-mec__linha--recuo">
            <NumerosDoAlvo alvo={alvo} valores={valores} onChange={trocarAlvo} />
          </div>
          <p className="lb-field__hint">
            {forma === null ? 'Sem limite de distância: na mesa nada acende e a distância não é conferida.' : `${descreverAlcance(forma)}. Casas em ${cor === 'azul' ? 'azul: dá dano' : 'verde claro: não dá dano'}.`}
          </p>
          {/* Kit magnético (lacuna 5): marcada à mão, nada sai do alcance; a arma diz o dela pelo próprio tipo. */}
          {!naArma && (
            <>
              <Marcar rotulo="Golpe corpo a corpo" marcado={alvo.corpoACorpo === true} onChange={trocarCorpo} />
              {alvo.corpoACorpo === true && (
                <div className="lb-mec__linha--recuo">
                  <Marcar rotulo="Sem somar o corpo a corpo da raça" marcado={alvo.corpoACorpoSemRaca === true} onChange={trocarSemRaca} />
                  <p className="lb-field__hint">
                    {alvo.corpoACorpoSemRaca === true
                      ? 'Não soma o corpo a corpo da raça (o bônus já está na técnica), mas passa nos filtros «Só corpo a corpo» (acumulador, gatilho, marca).'
                      : 'Soma o corpo a corpo da raça e passa nos filtros «Só corpo a corpo» (acumulador, gatilho, marca).'}
                  </p>
                </div>
              )}
              {(semAlvoCabe || alvo.semAlvo === true) && <Marcar rotulo="Sem alvo" marcado={alvo.semAlvo === true} onChange={trocarSemAlvo} />}
              {alvo.semAlvo === true && <p className="lb-field__hint">A mira abre sem ninguém marcado e aceita lançar assim (posicionar, subir a forma).</p>}
            </>
          )}
        </>
      ) : (
        <p className="lb-field__hint">Só em quem usa: na mesa acende a casa dele.</p>
      )}
      {alvo.estado === 'caido' && <p className="lb-field__hint">Só em aliado caído (0 de vida): é o reviver.</p>}
      <SoEmQuemTem alvo={alvo} onChange={trocarAlvo} />
    </Bloco>
  )
}

/**
 * Na arma montada o alvo é 1 ou vários, marcados na mira (`motivoDaArmaNasPecas`, lib/batalha/mecanica/arma.ts):
 * só o alvo até N e o anel. A arma sem mecânica guarda qualquer forma no campo do cartão.
 */
const FORMAS_DA_ARMA = FORMAS_NA_TELA.filter((opcao) => opcao.tipo === 'alvo' || opcao.tipo === 'anel')
