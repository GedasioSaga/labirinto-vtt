// Teste do Worker do Lobby contra o `wrangler dev` (plano do Lobby, fatia W1).
// Confere a saída esperada de cada passo, então é teste, não só fumaça.
//
// Como rodar (em lobby/nuvem):
//   1. npx wrangler dev src/dev.ts --local --port 8787
//   2. node fumaca.mjs                    -> o aceite inteiro da W1; sai 0 se tudo bateu
//      node fumaca.mjs exportar <campanha> -> lista as ops da campanha, com autor
//      node fumaca.mjs limites             -> o limitador: ritmo vira adiado; frames tortos fecham e bloqueiam
//      node fumaca.mjs midia               -> o aceite da W3: PNG de 2 MiB sobe e volta com o mesmo sha256;
//                                             hash errado = 400; .png com HTML dentro = 400
//      node fumaca.mjs galeria             -> a Galeria de cutscenes (14/11): o vídeo sobe em pedaços de 4 MiB pelo app,
//                                             o fechar confere o sha256 e a jogadora o vê na lista; Range = 206 de até
//                                             4 MiB, 416 fora; pelo site = 404; pedaço torto/HTML = 400; 150 MiB+1 = 413;
//                                             faltando = 409; hash errado = 400; tirar: jogadora 403, mestre tira
//                                             (lápide) e subir de novo reabre; 5º vídeo de 150 MiB na campanha = 413
//      node fumaca.mjs galeria-grande      -> um vídeo de 150 MiB inteiro: o fechar (DigestStream) termina com 200
//      node fumaca.mjs foto                -> a foto de perfil (07/11): a Nami troca a própria (256 KiB exatos) e o
//                                             Zoro a vê no estado; +1 byte = 413; HTML = 400; o DELETE do Zoro não
//                                             mexe na da Nami; não membro = 404; tirar apaga a mídia; 4ª seguida = 429
//      node fumaca.mjs vercomo             -> ver como jogador (07/11): a Nami pede = recusa so-mestre; o mestre como
//                                             a Nami recebe a projeção dela (sem nota, e-mail nem privado), com mural e
//                                             duelos; como o mestre = nao-e-jogador; o socket do mestre segue o dele
//      node fumaca.mjs chat                -> o aceite da C1 (mestre, Nami e Zoro em três sockets): sala chega
//                                             aos 3; privado Nami<->Zoro não chega ao mestre; chat.antes com
//                                             canal 'dm:a:b' em texto = recusa; 6º envio em rajada = ritmo;
//                                             exportar sem nenhum privado; presença por conta, sem e-mail;
//                                             trocar o e-mail da Nami não abre o privado dela ao e-mail novo
//      node fumaca.mjs mural               -> o aceite da M1 (mestre, Nami e Zoro): notícia do mestre chega aos 3;
//                                             jogador que tenta postar ou fixar = recusado (sem-permissao); aviso
//                                             fixado aparece no mural.estado de quem entra e some para quem leu;
//                                             modificações da jogadora sem notaDoMestre, NPC nem e-mail
//      node fumaca.mjs duelo               -> a T6 (Nami e Zoro, contas falsas): convite, aceite (cada conta recebe a
//                                             vista do lado dela, M2); o montar (a casa de largada): na metade do
//                                             outro e a ficha do outro = recusa, na própria metade as duas contas
//                                             veem a casa nova, e depois da 1ª jogada = recusa; o andar na grade (M1): fora da vez,
//                                             casa ocupada e ficha do outro lado = recusa, a ficha da vez anda
//                                             e as duas contas veem a casa nova, sem o que só o outro lado vê;
//                                             duelo curto até o fim
//                                             com todo Atacar pedindo dano 99999 (o servidor aplica o da ficha);
//                                             no meio, a 2ª aba fecha sem deixar ausente e a única aba fecha e volta
//                                             antes dos 3 min; imprime o vencedor. Depois: Zoro convida de novo,
//                                             desiste no meio e a Nami vence; por último, 20 duelo.* tortos fazem o
//                                             servidor fechar a aba da Nami e o Zoro a vê ausente na hora
//      node fumaca.mjs sala                -> a B2 (sala aberta no app e bilhete): IP público = 400; o app abre a sala e
//                                             recebe a chave; a Nami vê a sala (frame, ola com ops e estado) SEM a chave;
//                                             o bilhete dela confere com a chave; não membro e Service Token = 404,
//                                             mestre pelo site = 403; a batida mantém a chave e troca os endereços;
//                                             o 7º bilhete seguido = 429; fechar manda sala null, bilhete = 409 e
//                                             reabrir sorteia outra chave
//      node fumaca.mjs bordas              -> o fechamento (06/11): o dono do duelo lido do doc (ficha do outro, NPC sem
//                                             dono e a troca de dono depois do convite = fichas); o frame de 64 KiB + 1
//                                             não é lido e o de 64 KiB exatos passa; duelo.estado sem "dono" nem nota do
//                                             mestre; HTML literal no chat e no mural; o privado preso ao e-mail do Zoro
//      node fumaca.mjs ausencia            -> 12.15 de verdade (~3,5 min): a Nami cai e não volta; aos 2,5 min nada,
//                                             depois dos 3 min o Zoro vence por ausência
//      node fumaca.mjs luta                -> a Arena multijogador F4 (17 contas falsas e o mestre, ~4 min): a 13ª conta
//                                             no criar = cheia; 2 contra 2 até o fim com o mestre árbitro e um espectador
//                                             (colega de time = naoEDaConta, espectador = naoJoga e sem combate, o desfazer
//                                             do árbitro chega às 6 contas; pausar = a jogada volta pausada; retomar = vale
//                                             de novo), com as linhas gravadas no DO por jogada e pela luta inteira (a cota,
//                                             pela porta de dev /dev/linhas); o mestre como Judge (cópia da ficha do j01) joga,
//                                             fecha a aba, e depois dos 3 min o robô assume e a luta chega ao fim; o
//                                             histórico com o vencedor certo; todos contra
//                                             todos com 3 até o fim; o convite pendente não prende (quem só foi convidado
//                                             assiste a outra luta; assistindo, aceitar = ocupado; parar e assistir de novo
//                                             seguem o índice); 12 contas numa luta e a 13ª no assistir = cheia; a conta
//                                             fora 3 min sai da ordem e a luta segue; imprime o maior frame enviado e recebido
//      node fumaca.mjs encanto             -> L6e (i2) do laboratório: a Nami (a Yume das personas, com o Encantar) e o
//                                             Zoro (a Rosa das personas), fichas de fumaca-encanto.json; a Nami encanta
//                                             o Zoro, o único de pé do outro lado, e o duelo acaba na hora com a vitória
//                                             dela (o encantado luta pelo lado de quem pôs)
// Outro endereço: NUVEM_URL=http://127.0.0.1:9000 node fumaca.mjs
//
// Com outra sessão editando o client (o Worker empacota lib/batalha, lib/treino...), o `wrangler dev` recarrega no
// meio e derruba os sockets: o `luta` falha nas duas ausências de 3 min ("não saiu", "não assumiu"; B10d, 03/12).
// Para ele, o bundle congelado: `npx wrangler deploy src/dev.ts --dry-run --outdir <pasta>` e depois
// `npx wrangler dev <pasta>/dev.js -c wrangler.toml --no-bundle --local --port 8797` (sem o -c, sem os DOs).
//
// Prova do bundle (nada de Tauri, React, DOM ou Pixi):
//   npx wrangler deploy --dry-run --outdir <pasta> --metafile <pasta>/meta.json
//   e conferir as entradas do meta.json e o texto do index.js (a porta src/dev.ts não entra).
//
// Só fala com a porta de dev local (identidade pela URL, ?eu=&origem=); nunca com a conta real.
// Nomes e e-mails inventados (@example.com).

import { createHash, createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const BASE = process.env.NUVEM_URL ?? 'http://127.0.0.1:8787'
const MESTRE = 'mestre@example.com'
const NAMI = 'nami@example.com'
const ZORO = 'zoro@example.com'
const VERSAO = 1
/** O ritmo do servidor deixa 5 frames seguidos e depois 1 a cada 700 ms por conta (limites.ts). */
const INTERVALO_ENTRE_FRAMES_MS = 750
const ESPERA_MS = 8000
const MIDIA_FALSA = `midia:${'a'.repeat(64)}.png`
const FOTO_EMBUTIDA = 'data:image/png;base64,iVBORw0KGgo='

let falhas = 0

function conferir(descricao, condicao, detalhe = '') {
  if (condicao) console.log(`ok      ${descricao}`)
  else {
    falhas += 1
    console.log(`FALHOU  ${descricao}${detalhe === '' ? '' : `: ${detalhe}`}`)
  }
}

function enderecoDe(caminho, eu, origem, protocolo = 'http') {
  const url = new URL(caminho, BASE)
  url.searchParams.set('eu', eu)
  url.searchParams.set('origem', origem)
  if (protocolo === 'ws') url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url
}

async function pedir(metodo, caminho, eu, origem, corpo) {
  const resposta = await fetch(enderecoDe(caminho, eu, origem), {
    method: metodo,
    headers: corpo === undefined ? {} : { 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
  const texto = await resposta.text()
  let json = null
  try {
    json = JSON.parse(texto)
  } catch {
    json = { texto }
  }
  return { status: resposta.status, corpo: json }
}

const doApp = (metodo, caminho, corpo) => pedir(metodo, caminho, MESTRE, 'app', corpo)

// ── WebSocket do site ────────────────────────────────────────────────────────

const ultimoFrame = new Map()

async function esperarVez(email) {
  const ultimo = ultimoFrame.get(email) ?? 0
  const falta = ultimo + INTERVALO_ENTRE_FRAMES_MS - Date.now()
  if (falta > 0) await new Promise((pronto) => setTimeout(pronto, falta))
  ultimoFrame.set(email, Date.now())
}

class Sala {
  static abrir(campanhaId, email) {
    return new Promise((pronto, falhou) => {
      const ws = new WebSocket(enderecoDe(`/api/c/${campanhaId}/ws`, email, 'site', 'ws'))
      const sala = new Sala(ws, email)
      ws.addEventListener('open', () => pronto(sala), { once: true })
      ws.addEventListener('error', () => falhou(new Error(`WebSocket de ${email} não abriu`)), { once: true })
    })
  }

  constructor(ws, email) {
    this.ws = ws
    this.email = email
    this.recebidas = []
    this.esperando = []
    /** Todo texto que chegou, na ordem (o chat confere que o privado alheio nunca passou por aqui). */
    this.todas = []
    ws.addEventListener('message', (evento) => this.chegou(String(evento.data)))
  }

  chegou(texto) {
    this.todas.push(texto)
    let mensagem
    try {
      mensagem = JSON.parse(texto)
    } catch {
      mensagem = { cru: texto }
    }
    const achou = this.esperando.findIndex((espera) => espera.criterio(mensagem))
    if (achou >= 0) this.esperando.splice(achou, 1)[0].pronto(mensagem)
    else this.recebidas.push(mensagem)
  }

  async mandar(frame) {
    await esperarVez(this.email)
    this.ws.send(typeof frame === 'string' ? frame : JSON.stringify(frame))
  }

  /** A primeira mensagem (já chegada ou a chegar) que passa no critério; some da fila. */
  esperar(criterio, descricao) {
    const ja = this.recebidas.findIndex(criterio)
    if (ja >= 0) return Promise.resolve(this.recebidas.splice(ja, 1)[0])
    return new Promise((pronto, falhou) => {
      const espera = { criterio, pronto }
      this.esperando.push(espera)
      setTimeout(() => {
        const indice = this.esperando.indexOf(espera)
        if (indice < 0) return
        this.esperando.splice(indice, 1)
        falhou(new Error(`${this.email}: não chegou ${descricao}`))
      }, ESPERA_MS)
    })
  }

  respostaDe(opId) {
    return this.esperar((m) => ['ack', 'conflito', 'negado', 'adiado'].includes(m.t) && m.opId === opId, `a resposta de ${opId}`)
  }

  fechar() {
    this.ws.close(1000, 'fim do teste')
  }
}

// ── Dados inventados ─────────────────────────────────────────────────────────

function ficha(id, dono, extra = {}) {
  return {
    id,
    tipo: 'jogador',
    nome: id.replace('pers_', ''),
    descricao: '',
    retrato: null,
    escolhas: {},
    etiquetas: [],
    recursos: { hp: 300 },
    maximos: {},
    modificadoresDosRecursos: {},
    atributos: {},
    modificadoresDosAtributos: {},
    cartoesAtivos: [],
    historico: [],
    abas: { tecnicas: [] },
    dono,
    notaDoMestre: 'Nota que o jogador nunca vê',
    ...extra,
  }
}

function cartao(id, nome, imagem) {
  return { id, nome, campos: {}, extras: [], atributos: [], imagem, modificadores: [], subcartoes: [] }
}

let contador = 0

function op(fichaId, caminho, acao, baseRev, clienteId, extra = {}) {
  contador += 1
  return { opId: `op_${contador}`, loteId: `lote_${contador}`, fichaId, caminho, acao, baseRev, clienteId, quandoCliente: Date.now(), ...extra }
}

/**
 * O sistema do aceite (F1): um que a leitura do app aceita (tem atributo), com
 * o livro e um catálogo, que o `estado` do jogador NÃO leva.
 */
const SISTEMA_DO_ACEITE = {
  id: 'one-piece',
  nome: 'One Piece',
  atributos: [{ id: 'forca', nome: 'Força', abreviacao: 'FOR' }],
  recursos: [{ id: 'hp', nome: 'Vida', tom: 'vida', atualEMaximo: true }],
  abas: [{ id: 'tecnicas', nome: 'Técnicas' }],
  livro: [{ id: 'cap_regras', titulo: 'Regras', ordem: 1, texto: 'O livro fica no app.' }],
  catalogos: { pericias: [], vantagens: [{ nome: 'Sorte', descricao: 'Do livro.' }], desvantagens: [], racas: [], oficios: [] },
}

function pedidoDePublicar(fichas) {
  return {
    v: VERSAO,
    clienteId: 'cli_app',
    nome: 'Fumaça One Piece',
    nomeDoMestre: 'Mestre',
    sistema: SISTEMA_DO_ACEITE,
    membros: [
      { contaId: 'conta_nami', email: NAMI, nome: 'Nami' },
      { contaId: 'conta_zoro', email: ZORO, nome: 'Zoro' },
    ],
    fichas,
  }
}

async function exportarTudo(campanhaId, eu, origem, limite) {
  const ops = []
  let pagina = await pedir('GET', `/api/c/${campanhaId}/exportar?limite=${limite}`, eu, origem)
  const primeira = pagina.corpo
  ops.push(...pagina.corpo.ops)
  while (pagina.corpo.proximaDeRev !== null && pagina.status === 200) {
    pagina = await pedir('GET', `/api/c/${campanhaId}/exportar?limite=${limite}&deRev=${pagina.corpo.proximaDeRev}`, eu, origem)
    ops.push(...pagina.corpo.ops)
  }
  return { primeira, ops }
}

const revsSeguidas = (ops, ate) => ops.length === ate && ops.every((gravada, indice) => gravada.rev === indice + 1)

// ── O aceite ─────────────────────────────────────────────────────────────────

async function publicar(campanhaId) {
  const nami = ficha('pers_nami', 'conta_nami')
  const zoro = ficha('pers_zoro', 'conta_zoro')
  const fotoNoRetrato = ficha('pers_foto_retrato', 'conta_nami', { retrato: FOTO_EMBUTIDA })
  const fotoNoCartao = ficha('pers_foto_cartao', 'conta_nami', { abas: { tecnicas: [cartao('cart_foto', 'Foto', FOTO_EMBUTIDA)] } })
  const { status, corpo } = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([nami, zoro, fotoNoRetrato, fotoNoCartao]))
  const resposta = (fichaId) => corpo.fichas?.find((f) => f.fichaId === fichaId)?.resposta ?? {}
  conferir('publicar ok (2 fichas criadas, rev 1 e 2)', status === 200 && resposta('pers_nami').rev === 1 && resposta('pers_zoro').rev === 2, JSON.stringify(corpo))
  const negadaPorFoto = (r) => r.t === 'negado' && r.motivo === 'fora-do-esquema'
  conferir('publicar ficha com data URL no retrato = negado (fora-do-esquema)', negadaPorFoto(resposta('pers_foto_retrato')), JSON.stringify(resposta('pers_foto_retrato')))
  conferir('publicar ficha com data URL num cartão = negado (fora-do-esquema)', negadaPorFoto(resposta('pers_foto_cartao')), JSON.stringify(resposta('pers_foto_cartao')))
  const denovo = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([nami, zoro]))
  conferir('publicar de novo = ja-publicada, nenhuma rev nova', denovo.corpo.rev === 2 && denovo.corpo.fichas.every((f) => f.resposta.t === 'ja-publicada'), JSON.stringify(denovo.corpo))
  const eu = await pedir('GET', '/api/eu', NAMI, 'site')
  conferir('Diretório: /api/eu da Nami lista a campanha como jogadora', eu.corpo.campanhas?.some((c) => c.campanhaId === campanhaId && c.papel === 'jogador'), JSON.stringify(eu.corpo))
  const estranho = await pedir('GET', `/api/c/${campanhaId}/exportar`, 'ninguem@example.com', 'site')
  conferir('quem não é membro = 404 (mesma resposta de "não existe")', estranho.status === 404, String(estranho.status))
  // exportar e desde são rotas do app (§5.4): pelo site não há ritmo nem bloqueio, então nem membro passa.
  const jogadoraNoSite = await pedir('GET', `/api/c/${campanhaId}/exportar`, NAMI, 'site')
  conferir('exportar pela jogadora no site = 404 (rota só do app)', jogadoraNoSite.status === 404, String(jogadoraNoSite.status))
  const mestreNoSite = await pedir('GET', `/api/c/${campanhaId}/desde/0`, MESTRE, 'site')
  conferir('desde pelo mestre no site = 404 (a regra olha a origem, não o papel)', mestreNoSite.status === 404, String(mestreNoSite.status))
}

async function entrarNaSala(campanhaId) {
  const nami = await Sala.abrir(campanhaId, NAMI)
  const zoro = await Sala.abrir(campanhaId, ZORO)
  await nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
  await zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
  const estado = await nami.esperar((m) => m.t === 'estado', 'o estado')
  await zoro.esperar((m) => m.t === 'estado', 'o estado')
  const minha = estado.fichas.find((f) => f.doc.id === 'pers_nami')
  const doZoro = estado.fichas.find((f) => f.doc.id === 'pers_zoro')
  conferir(
    'estado da Nami: a ficha dela é dela, a do Zoro não, e nada do mestre (dono, nota)',
    minha?.ehMinha === true && doZoro?.ehMinha === false && !('dono' in minha.doc) && !('notaDoMestre' in minha.doc) && doZoro.nomeDoDono === 'Zoro',
    JSON.stringify(estado.fichas.map((f) => [f.doc.id, f.ehMinha, Object.keys(f.doc).includes('dono')])),
  )
  const sistema = estado.sistema
  conferir(
    'estado da Nami leva o sistema publicado (F1), sem o livro e sem os catálogos',
    sistema?.id === SISTEMA_DO_ACEITE.id && sistema.recursos?.[0]?.nome === 'Vida' && sistema.atributos?.[0]?.id === 'forca' && !('livro' in sistema) && !('catalogos' in sistema),
    JSON.stringify(sistema),
  )
  await nami.mandar('ping')
  const pong = await nami.esperar((m) => m.cru === 'pong', 'o pong')
  conferir('ping = pong (auto-resposta do Hibernation)', pong.cru === 'pong')
  return { nami, zoro, rev: estado.rev }
}

async function mesclar(campanhaId, nami, zoro, base) {
  const vidaDoMestre = op('pers_nami', ['recursos', 'hp'], 'definir', base, 'cli_app', { valor: 25 })
  const doApp1 = await doApp('POST', `/api/c/${campanhaId}/ops`, { v: VERSAO, clienteId: 'cli_app', lote: [vidaDoMestre] })
  const descricao = op('pers_nami', ['descricao'], 'definir', base, 'cli_nami', { valor: 'Navegadora dos Chapéus de Palha' })
  await nami.mandar({ t: 'ops', lote: [descricao] })
  const ackDaNami = await nami.respostaDe(descricao.opId)
  const ackDoApp = doApp1.corpo.respostas?.[0] ?? {}
  conferir('2 acks (mestre no app e Nami no site, campos diferentes, mesma base)', ackDoApp.t === 'ack' && ackDaNami.t === 'ack' && ackDaNami.rev === ackDoApp.rev + 1, JSON.stringify([ackDoApp, ackDaNami]))
  const aplicadas = await Promise.all([vidaDoMestre.opId, descricao.opId].map((opId) => zoro.esperar((m) => m.t === 'aplicada' && m.op.opId === opId, `a aplicada de ${opId}`)))
  conferir('o Zoro recebeu as duas como aplicada, com o autor de cada uma', aplicadas.map((m) => m.op.autorNome).join(',') === 'Mestre,Nami')
  const vidaDaNami = op('pers_nami', ['recursos', 'hp'], 'definir', base, 'cli_nami', { valor: 28 })
  await nami.mandar({ t: 'ops', lote: [vidaDaNami] })
  const conflito = await nami.respostaDe(vidaDaNami.opId)
  conferir('1 conflito (mesmo campo, o mestre mudou depois da base): valorAtual 25, quem Mestre', conflito.t === 'conflito' && conflito.valorAtual === 25 && conflito.quem === 'Mestre', JSON.stringify(conflito))
  return { descricao, ackDaNami, vidaDaNami, conflito }
}

async function reenviar(nami, zoro, feitas) {
  await nami.mandar({ t: 'ops', lote: [feitas.descricao] })
  const denovo = await nami.respostaDe(feitas.descricao.opId)
  conferir('reenvio = mesma rev (ack de antes, nada gravado de novo)', denovo.t === 'ack' && denovo.rev === feitas.ackDaNami.rev, JSON.stringify(denovo))
  await nami.mandar({ t: 'ops', lote: [feitas.vidaDaNami] })
  const conflitoDeNovo = await nami.respostaDe(feitas.vidaDaNami.opId)
  conferir('recusada reenviada = mesma resposta (o conflito guardado em recusadas)', JSON.stringify(conflitoDeNovo) === JSON.stringify(feitas.conflito), JSON.stringify(conflitoDeNovo))
  const alheia = { ...feitas.vidaDaNami, fichaId: 'pers_zoro', caminho: ['descricao'], valor: 'Espadachim', clienteId: 'cli_zoro' }
  await zoro.mandar({ t: 'ops', lote: [alheia] })
  const negada = await zoro.respostaDe(alheia.opId)
  conferir('opId alheio = negado sem vazar nada da recusada', negada.t === 'negado' && negada.motivo === 'sem-permissao' && !('valorAtual' in negada) && !('quem' in negada), JSON.stringify(negada))
}

async function desfazer(nami, feitas) {
  await nami.mandar({ t: 'desfazer', opId: feitas.descricao.opId, novoOpId: 'op_desfaz_descricao' })
  const resposta = await nami.respostaDe('op_desfaz_descricao')
  const aplicada = await nami.esperar((m) => m.t === 'aplicada' && m.op.opId === 'op_desfaz_descricao', 'a aplicada do desfazer')
  conferir('desfazer ok (a descrição volta ao vazio, op nova com desfaz)', resposta.t === 'ack' && aplicada.op.desfaz === feitas.descricao.opId && aplicada.op.valor === '', JSON.stringify([resposta, aplicada.op]))
}

async function cartaoComImagem(nami, base) {
  const comImagem = op('pers_nami', ['abas', 'tecnicas', 'cart_haki'], 'criar', base, 'cli_nami', { valor: cartao('cart_haki', 'Haki', MIDIA_FALSA) })
  await nami.mandar({ t: 'ops', lote: [comImagem] })
  const negada = await nami.respostaDe(comImagem.opId)
  conferir('cartão novo com imagem mandado pelo jogador = negado (sem-permissao)', negada.t === 'negado' && negada.motivo === 'sem-permissao', JSON.stringify(negada))
  const semImagem = op('pers_nami', ['abas', 'tecnicas', 'cart_clima'], 'criar', base, 'cli_nami', { valor: cartao('cart_clima', 'Clima-Tact', null) })
  await nami.mandar({ t: 'ops', lote: [semImagem] })
  const aceita = await nami.respostaDe(semImagem.opId)
  conferir('o mesmo cartão sem imagem = ack (a permissão olha a mudança, não só o caminho)', aceita.t === 'ack', JSON.stringify(aceita))
}

async function fichaTrocadaInteira(campanhaId) {
  const rev = (await doApp('GET', `/api/c/${campanhaId}/desde/0?limite=1`)).corpo.revAtual
  const zoroNovo = ficha('pers_zoro', 'conta_zoro', { nome: 'Zoro (trocado)' })
  const trocar = (valor) => {
    const lote = `lote_troca_${contador}`
    const apagar = op('pers_zoro', [], 'apagar', rev, 'cli_app', { loteId: lote, atomico: true })
    const criar = op('pers_zoro', [], 'criar', rev, 'cli_app', { loteId: lote, atomico: true, valor })
    return [apagar, criar]
  }
  const ruim = await doApp('POST', `/api/c/${campanhaId}/ops`, { v: VERSAO, clienteId: 'cli_app', lote: trocar({ ...zoroNovo, retrato: FOTO_EMBUTIDA }) })
  const depoisDoRuim = await doApp('GET', `/api/c/${campanhaId}/exportar`)
  const zoroAinda = depoisDoRuim.corpo.tabelas.fichas.find((f) => f.doc.id === 'pers_zoro')
  conferir(
    'atomico: ficha trocada inteira com o criar recusado = apagar também recusado, ficha continua',
    ruim.corpo.respostas.every((r) => r.t === 'negado') && depoisDoRuim.corpo.revAtual === rev && zoroAinda?.apagada === false,
    JSON.stringify(ruim.corpo),
  )
  const boa = await doApp('POST', `/api/c/${campanhaId}/ops`, { v: VERSAO, clienteId: 'cli_app', lote: trocar(zoroNovo) })
  const [a, b] = boa.corpo.respostas
  conferir('atomico: par válido = 2 acks em revs seguidas', a?.t === 'ack' && b?.t === 'ack' && b.rev === a.rev + 1 && boa.corpo.revAtual === rev + 2, JSON.stringify(boa.corpo))
}

async function exportarEDesde(campanhaId, conflitoId) {
  const inteira = await exportarTudo(campanhaId, MESTRE, 'app', 500)
  const total = inteira.primeira.revAtual
  const emPaginas = await exportarTudo(campanhaId, MESTRE, 'app', 3)
  const recusadas = inteira.primeira.tabelas.recusadas.map((r) => r.opId)
  conferir(
    `exportar com todas as ops (${total}, revs 1..${total}; de 3 em 3 = o mesmo; recusada guardada)`,
    revsSeguidas(inteira.ops, total) && JSON.stringify(emPaginas.ops) === JSON.stringify(inteira.ops) && recusadas.includes(conflitoId),
    `ops=${inteira.ops.length} paginas=${emPaginas.ops.length} recusadas=${recusadas}`,
  )
  const lidas = []
  let desde = 0
  let soOps = true
  for (let volta = 0; volta < 100 && desde < total; volta += 1) {
    const pagina = (await doApp('GET', `/api/c/${campanhaId}/desde/${desde}?limite=2`)).corpo
    soOps &&= pagina.t === 'ops' && !('fichas' in pagina) && pagina.lista.length <= 2
    lidas.push(...pagina.lista)
    desde = pagina.ate
  }
  conferir('desde paginado sem snapshot (de 2 em 2 até a rev atual, só ops)', soOps && revsSeguidas(lidas, total), `lidas=${lidas.length} de ${total}`)
}

/**
 * O sistema e o livro do site (revisão da F1), num socket da Nami só deste passo (os de antes não ganham frame a mais):
 * o `estado` leva o resumo do livro e a marca; o `livro.pedir` devolve o livro em partes (e recusa outro sistema);
 * o mestre republica trocando Vida por Fôlego com o canal dela fechado (fichas iguais) e a volta com a marca velha
 * recebe o `estado` com o sistema novo, não uma página de ops; com a marca nova, ops.
 */
async function livroEMarcaDoSistema(campanhaId) {
  const antes = await Sala.abrir(campanhaId, NAMI)
  await antes.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami_livro', marcaDoSistema: null })
  const estado = await antes.esperar((m) => m.t === 'estado', 'o estado com o livro')
  const marcaVelha = estado.marcaDoSistema
  conferir(
    'estado leva o resumo do livro (1 capítulo, o catálogo de vantagens) e a marca do sistema',
    estado.livro?.capitulos === 1 && estado.livro?.catalogos?.includes('vantagens') && typeof marcaVelha === 'string' && marcaVelha.length > 0,
    JSON.stringify({ livro: estado.livro, marca: marcaVelha }),
  )
  await antes.mandar({ t: 'livro.pedir', reqId: 'req_livro', sistemaId: SISTEMA_DO_ACEITE.id })
  const primeira = await antes.esperar((m) => m.t === 'livro.parte' && m.reqId === 'req_livro', 'a 1ª parte do livro')
  const partes = [primeira]
  while (partes.length < primeira.total) partes.push(await antes.esperar((m) => m.t === 'livro.parte' && m.reqId === 'req_livro', 'mais uma parte do livro'))
  const pacote = JSON.parse(partes.sort((a, b) => a.indice - b.indice).map((p) => p.texto).join(''))
  conferir(
    'livro.pedir devolve o livro e os catálogos em partes, do sistema pedido',
    pacote.sistemaId === SISTEMA_DO_ACEITE.id && pacote.livro?.[0]?.id === 'cap_regras' && pacote.catalogos?.vantagens?.[0]?.nome === 'Sorte',
    JSON.stringify(pacote),
  )
  await antes.mandar({ t: 'livro.pedir', reqId: 'req_outro', sistemaId: 'dragon-ball' })
  const recusa = await antes.esperar((m) => m.t?.startsWith('livro.') && m.reqId === 'req_outro', 'a resposta do livro de outro sistema')
  conferir('livro.pedir de outro sistema = livro.recusa', recusa.t === 'livro.recusa', JSON.stringify(recusa))
  antes.fechar()
  const recursoNovo = { ...SISTEMA_DO_ACEITE.recursos[0], nome: 'Fôlego' }
  const republicar = { ...pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro')]), sistema: { ...SISTEMA_DO_ACEITE, recursos: [recursoNovo] } }
  const publicado = await doApp('POST', `/api/c/${campanhaId}/publicar`, republicar)
  conferir('republicar só trocando o nome do recurso = ok', publicado.status === 200, JSON.stringify(publicado.corpo))
  const revDeAgora = publicado.corpo.rev
  const volta = await Sala.abrir(campanhaId, NAMI)
  try {
    await volta.mandar({ t: 'ola', desdeRev: revDeAgora, v: VERSAO, clienteId: 'cli_nami_livro', marcaDoSistema: marcaVelha })
    const naVolta = await volta.esperar((m) => m.t === 'estado' || m.t === 'ops', 'a resposta do ola da volta')
    conferir(
      'volta em dia com a marca velha = estado com o sistema novo (Fôlego) e outra marca, não ops',
      naVolta.t === 'estado' && naVolta.sistema?.recursos?.[0]?.nome === 'Fôlego' && typeof naVolta.marcaDoSistema === 'string' && naVolta.marcaDoSistema !== marcaVelha,
      JSON.stringify({ t: naVolta.t, recursos: naVolta.sistema?.recursos, marca: naVolta.marcaDoSistema }),
    )
    await volta.mandar({ t: 'ola', desdeRev: naVolta.rev, v: VERSAO, clienteId: 'cli_nami_livro', marcaDoSistema: naVolta.marcaDoSistema })
    const emDia = await volta.esperar((m) => m.t === 'estado' || m.t === 'ops', 'a resposta do ola com a marca nova')
    conferir('volta em dia com a marca de agora = ops (página vazia), sem estado', emDia.t === 'ops' && emDia.lista.length === 0, JSON.stringify({ t: emDia.t }))
  } finally {
    volta.fechar()
  }
}

async function aceite() {
  const campanhaId = `fumaca-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  await publicar(campanhaId)
  const { nami, zoro, rev } = await entrarNaSala(campanhaId)
  try {
    const feitas = await mesclar(campanhaId, nami, zoro, rev)
    await reenviar(nami, zoro, feitas)
    await desfazer(nami, feitas)
    await cartaoComImagem(nami, feitas.ackDaNami.rev)
    await fichaTrocadaInteira(campanhaId)
    await exportarEDesde(campanhaId, feitas.vidaDaNami.opId)
    await livroEMarcaDoSistema(campanhaId)
  } finally {
    nami.fechar()
    zoro.fechar()
  }
  console.log(falhas === 0 ? `TUDO OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

/** O limitador (§6.5): rajada acima do ritmo vira `adiado`, nunca `negado`; frames tortos demais fecham o socket e bloqueiam a conta. */
async function limites() {
  const campanhaId = `fumaca-limites-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro')]))
  const nami = await Sala.abrir(campanhaId, NAMI)
  await nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
  await nami.esperar((m) => m.t === 'estado', 'o estado')
  const rajada = Array.from({ length: 8 }, (_, indice) => op('pers_nami', ['descricao'], 'definir', 2, 'cli_nami', { valor: `rajada ${indice}` }))
  for (const mudanca of rajada) nami.ws.send(JSON.stringify({ t: 'ops', lote: [mudanca] }))
  const respostas = await Promise.all(rajada.map((mudanca) => nami.respostaDe(mudanca.opId)))
  const tipos = respostas.map((r) => (r.t === 'adiado' ? `adiado:${r.motivo}` : r.t))
  conferir('rajada acima do ritmo: as primeiras entram, as outras = adiado (ritmo), nenhuma negada', tipos[0] === 'ack' && tipos.at(-1) === 'adiado:ritmo' && !tipos.includes('negado'), tipos.join(' '))
  nami.fechar()
  const zoro = await Sala.abrir(campanhaId, ZORO)
  const fechou = new Promise((pronto) => zoro.ws.addEventListener('close', (evento) => pronto(evento.code), { once: true }))
  for (let vez = 0; vez < 20; vez += 1) zoro.ws.send('{torto')
  const codigo = await Promise.race([fechou, new Promise((pronto) => setTimeout(() => pronto('não fechou'), ESPERA_MS))])
  conferir('20 frames fora do formato = socket fechado (1008)', codigo === 1008, String(codigo))
  const deNovo = await Sala.abrir(campanhaId, ZORO).then(
    (sala) => (sala.fechar(), 'abriu'),
    () => 'recusado',
  )
  conferir('upgrade logo depois do bloqueio = recusado', deNovo === 'recusado', deNovo)
  console.log(falhas === 0 ? 'LIMITES OK' : `${falhas} FALHA(S)`)
}

// ── Mídia (W3, plano §6.6) ───────────────────────────────────────────────────

const MIB = 1024 * 1024
const ASSINATURA_DO_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

function pedacoDoPng(tipo, dados) {
  const tamanho = Buffer.alloc(4)
  tamanho.writeUInt32BE(dados.length)
  const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), dados])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(corpo))
  return Buffer.concat([tamanho, corpo, crc])
}

/**
 * Um PNG de verdade (ruído RGB `lado`×`lado`, guardado sem compressão) com um pedaço
 * privado de enchimento (`laBi`, que o leitor de PNG ignora) até `tamanho` bytes exatos.
 */
function pngDe(tamanho, lado) {
  const cabecalho = Buffer.alloc(13)
  cabecalho.writeUInt32BE(lado, 0)
  cabecalho.writeUInt32BE(lado, 4)
  cabecalho[8] = 8 // 8 bits por canal
  cabecalho[9] = 2 // RGB
  const linha = lado * 3 + 1
  const pixels = randomBytes(linha * lado)
  for (let y = 0; y < lado; y += 1) pixels[y * linha] = 0 // filtro "nenhum" em cada linha
  const partes = [pedacoDoPng('IHDR', cabecalho), pedacoDoPng('IDAT', deflateSync(pixels, { level: 0 })), pedacoDoPng('IEND', Buffer.alloc(0))]
  const semEnchimento = ASSINATURA_DO_PNG.length + partes.reduce((soma, parte) => soma + parte.length, 0)
  const enchimento = tamanho - semEnchimento - 12
  if (enchimento < 0) throw new Error(`o PNG de ${lado}px já passa de ${tamanho} bytes`)
  return Buffer.concat([ASSINATURA_DO_PNG, partes[0], pedacoDoPng('laBi', Buffer.alloc(enchimento)), partes[1], partes[2]])
}

async function pedirMidia(metodo, campanhaId, midiaId, eu, origem, bytes) {
  const resposta = await fetch(enderecoDe(`/api/c/${campanhaId}/midia/${midiaId}`, eu, origem), {
    method: metodo,
    headers: bytes === undefined ? {} : { 'content-type': 'image/png' },
    body: bytes,
  })
  const corpo = Buffer.from(await resposta.arrayBuffer())
  let json = null
  try {
    json = JSON.parse(corpo.toString('utf8'))
  } catch {
    json = null
  }
  return { status: resposta.status, cabecalhos: resposta.headers, bytes: corpo, json }
}

const subirMidia = (campanhaId, midiaId, bytes) => pedirMidia('PUT', campanhaId, midiaId, MESTRE, 'app', bytes)

async function aceiteDaMidia() {
  const campanhaId = `fumaca-midia-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami')]))
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)

  // 1. Imagem de 2 MiB exatos (o teto, §6.6): o mestre sobe pelo app; a jogadora baixa pelo site.
  const imagem = pngDe(2 * MIB, 835)
  const hash = sha256(imagem)
  const id = `${hash}.png`
  const subida = await subirMidia(campanhaId, id, imagem)
  const baixada = await pedirMidia('GET', campanhaId, id, NAMI, 'site')
  const hashBaixado = sha256(baixada.bytes)
  console.log(`        PUT ${imagem.length} bytes -> ${subida.status} ${JSON.stringify(subida.json)}`)
  console.log(`        sha256 enviado ${hash}`)
  console.log(`        sha256 baixado ${hashBaixado} (${baixada.bytes.length} bytes, GET ${baixada.status})`)
  conferir(
    '2 MiB: PUT 200 e o GET da jogadora no site devolve os mesmos bytes (sha256 igual)',
    subida.status === 200 && subida.json?.novo === true && baixada.status === 200 && baixada.bytes.length === 2 * MIB && hashBaixado === hash,
  )
  const cabecalho = (nome) => baixada.cabecalhos.get(nome)
  conferir(
    'GET: image/png, cache privado e imutável, nosniff, CSP sem nada e em sandbox',
    cabecalho('content-type') === 'image/png' &&
      cabecalho('cache-control') === 'private, max-age=31536000, immutable' &&
      cabecalho('x-content-type-options') === 'nosniff' &&
      cabecalho('content-security-policy') === "default-src 'none'; sandbox",
    JSON.stringify(Object.fromEntries(baixada.cabecalhos)),
  )

  // 2. Hash errado: bytes de PNG válido num endereço cujo hash é de outro conteúdo.
  const outra = pngDe(64 * 1024, 64)
  const idErrado = `${sha256(Buffer.from('outro conteúdo'))}.png`
  const errada = await subirMidia(campanhaId, idErrado, outra)
  const depoisDaErrada = await pedirMidia('GET', campanhaId, idErrado, NAMI, 'site')
  console.log(`        hash errado: PUT -> ${errada.status} ${JSON.stringify(errada.json)}; GET depois -> ${depoisDaErrada.status}`)
  conferir('hash errado = 400 (hash-errado) e nada gravado (GET 404)', errada.status === 400 && errada.json?.erro === 'hash-errado' && depoisDaErrada.status === 404)

  // 3. Um .png que é HTML por dentro, com o hash CERTO: só o tipo pelos bytes barra.
  const html = Buffer.from('<!doctype html><html><body><script>alert(1)</script></body></html>', 'utf8')
  const idHtml = `${sha256(html)}.png`
  const comHtml = await subirMidia(campanhaId, idHtml, html)
  const depoisDoHtml = await pedirMidia('GET', campanhaId, idHtml, NAMI, 'site')
  console.log(`        .png com HTML: PUT -> ${comHtml.status} ${JSON.stringify(comHtml.json)}; GET depois -> ${depoisDoHtml.status}`)
  conferir('.png com HTML dentro (hash certo) = 400 (tipo-errado) e nada gravado (GET 404)', comHtml.status === 400 && comHtml.json?.erro === 'tipo-errado' && depoisDoHtml.status === 404)

  console.log(falhas === 0 ? `MIDIA OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Foto de perfil (07/11/2026) ─────────────────────────────────────────────

async function pedirFoto(metodo, campanhaId, eu, bytes, tipo = 'image/png') {
  const resposta = await fetch(enderecoDe(`/api/c/${campanhaId}/foto`, eu, 'site'), {
    method: metodo,
    headers: bytes === undefined ? {} : { 'content-type': tipo },
    body: bytes,
  })
  let json = null
  try {
    json = JSON.parse(await resposta.text())
  } catch {
    json = null
  }
  return { status: resposta.status, json }
}

const membroNoEstado = (estado, contaId) => estado.membros?.find((membro) => membro.contaId === contaId)

/**
 * A foto é da PRÓPRIA conta: não há como apontar outra (a conta sai do e-mail);
 * teto de 256 KiB exatos; só imagem pelos bytes; quem está na mesa recebe o
 * `estado` com a foto; tirar a de um não mexe na do outro; ritmo por conta.
 */
async function aceiteDaFoto() {
  const campanhaId = `fumaca-foto-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro')]))
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const zoro = await Sala.abrir(campanhaId, ZORO)
  await zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro_foto' })
  const primeiro = await zoro.esperar((m) => m.t === 'estado', 'o estado')
  conferir('antes: ninguém tem foto (o campo nem vai)', primeiro.membros.every((membro) => !('foto' in membro)), JSON.stringify(primeiro.membros))

  // 1. A Nami troca a PRÓPRIA foto com 256 KiB exatos: o Zoro vê a foto nela e em mais ninguém.
  const foto = pngDe(256 * 1024, 64)
  const id = `${sha256(foto)}.png`
  const troca = await pedirFoto('PUT', campanhaId, NAMI, foto)
  const comFoto = await zoro.esperar((m) => m.t === 'estado' && membroNoEstado(m, 'conta_nami')?.foto !== undefined, 'o estado com a foto da Nami')
  console.log(`        PUT ${foto.length} bytes -> ${troca.status} ${JSON.stringify(troca.json)}`)
  conferir(
    '256 KiB exatos: PUT 200 com o id do sha256; o Zoro recebe o estado com a foto na Nami e nenhuma nele',
    troca.status === 200 && troca.json?.foto === id && membroNoEstado(comFoto, 'conta_nami')?.foto === id && membroNoEstado(comFoto, 'conta_zoro')?.foto === undefined,
    JSON.stringify(comFoto.membros),
  )
  const baixada = await pedirMidia('GET', campanhaId, id, ZORO, 'site')
  conferir('a foto é mídia da campanha: o Zoro baixa os mesmos bytes, com os cabeçalhos da W3', baixada.status === 200 && sha256(baixada.bytes) === sha256(foto) && baixada.cabecalhos.get('x-content-type-options') === 'nosniff')

  // 2. Um byte a mais: 413, e a foto dela não muda.
  const grande = await pedirFoto('PUT', campanhaId, NAMI, pngDe(256 * 1024 + 1, 64))
  console.log(`        PUT ${256 * 1024 + 1} bytes -> ${grande.status} ${JSON.stringify(grande.json)}`)
  conferir('256 KiB + 1 = 413 (foto-grande)', grande.status === 413 && grande.json?.erro === 'foto-grande')

  // 3. HTML com nome de imagem: o tipo vem dos bytes.
  const html = await pedirFoto('PUT', campanhaId, ZORO, Buffer.from('<!doctype html><script>alert(1)</script>', 'utf8'))
  conferir('HTML no corpo = 400 (foto-tipo)', html.status === 400 && html.json?.erro === 'foto-tipo', `${html.status} ${JSON.stringify(html.json)}`)

  // 4. O Zoro tira a foto: só a dele; a da Nami continua.
  const tiraZoro = await pedirFoto('DELETE', campanhaId, ZORO)
  const depoisDoZoro = await zoro.esperar((m) => m.t === 'estado', 'o estado depois do DELETE do Zoro')
  conferir('DELETE do Zoro = 200 foto null, e a foto da Nami continua lá', tiraZoro.status === 200 && tiraZoro.json?.foto === null && membroNoEstado(depoisDoZoro, 'conta_nami')?.foto === id, JSON.stringify(depoisDoZoro.membros))

  // 5. Quem não é membro: a mesma resposta de "não existe".
  const estranho = await pedirFoto('PUT', campanhaId, 'ninguem@example.com', foto)
  conferir('quem não é membro = 404', estranho.status === 404, String(estranho.status))

  // 6. A Nami tira a dela: a mídia (só foto de perfil) some; a 4ª tentativa seguida esbarra no ritmo.
  const tiraNami = await pedirFoto('DELETE', campanhaId, NAMI)
  const semFoto = await zoro.esperar((m) => m.t === 'estado' && membroNoEstado(m, 'conta_nami')?.foto === undefined, 'o estado sem a foto da Nami')
  const sumiu = await pedirMidia('GET', campanhaId, id, ZORO, 'site')
  conferir('DELETE da Nami = 200; o estado volta sem foto e a mídia some (GET 404)', tiraNami.status === 200 && membroNoEstado(semFoto, 'conta_nami') !== undefined && sumiu.status === 404, `${tiraNami.status} GET ${sumiu.status}`)
  const rajada = await pedirFoto('DELETE', campanhaId, NAMI)
  conferir('4ª troca seguida da Nami = 429 (ritmo) com tentarDepoisDe', rajada.status === 429 && rajada.json?.erro === 'ritmo' && typeof rajada.json?.tentarDepoisDe === 'number', `${rajada.status} ${JSON.stringify(rajada.json)}`)

  zoro.fechar()
  console.log(falhas === 0 ? `FOTO OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Ver como jogador (07/11) ────────────────────────────────────────────────

async function aceiteDoVerComo() {
  const campanhaId = `fumaca-vercomo-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro')]))
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const s = await abrirOs3(campanhaId)
  try {
    // Um privado entre os dois jogadores: a vista do mestre nunca o traz.
    const marcador = `privado-${Date.now().toString(36)}`
    await s.nami.mandar({ t: 'chat.enviar', canal: { dm: 'conta_zoro' }, texto: `segredo ${marcador}`, idDoCliente: 'c_vc_dm' })
    await okDe(s.nami, 'c_vc_dm')

    // 1. A jogadora pede: recusa só para ela (o socket dela segue o mesmo).
    await s.nami.mandar({ t: 'verComo', reqId: 'vc_nami', contaId: 'conta_zoro' })
    const recusa = await s.nami.esperar((m) => m.t === 'verComo.recusa' && m.reqId === 'vc_nami', 'a recusa do verComo da Nami')
    conferir('a Nami pede verComo = recusa so-mestre', recusa.motivo === 'so-mestre', JSON.stringify(recusa))

    // 2. O mestre pede como a Nami: a vista é a projeção dela, com mural e duelos dela.
    await s.mestre.mandar({ t: 'verComo', reqId: 'vc_mestre', contaId: 'conta_nami' })
    const vista = await s.mestre.esperar((m) => m.t === 'verComo.vista' && m.reqId === 'vc_mestre', 'a vista da Nami')
    const texto = JSON.stringify(vista)
    const minha = vista.estado?.fichas?.find((f) => f.doc.id === 'pers_nami')
    const doZoro = vista.estado?.fichas?.find((f) => f.doc.id === 'pers_zoro')
    conferir('a vista é da Nami: eu = Nami jogadora, a ficha dela é dela, a do Zoro não', vista.estado?.eu?.contaId === 'conta_nami' && vista.estado?.eu?.papel === 'jogador' && minha?.ehMinha === true && doZoro?.ehMinha === false, texto.slice(0, 300))
    conferir('a vista não traz nota do mestre, e-mail nem o privado entre jogadores', !texto.includes('notaDoMestre') && !texto.includes('Nota que o jogador nunca vê') && !texto.includes('@') && !texto.includes(marcador), texto.slice(0, 300))
    conferir('a vista traz o mural e os duelos como a Nami os recebe', vista.mural?.t === 'mural.estado' && vista.duelos?.t === 'duelo.lista', `${vista.mural?.t} ${vista.duelos?.t}`)

    // 3. Como o mestre (não é jogador): recusa.
    await s.mestre.mandar({ t: 'verComo', reqId: 'vc_mestre_2', contaId: 'mestre' })
    const comoMestre = await s.mestre.esperar((m) => m.t === 'verComo.recusa' && m.reqId === 'vc_mestre_2', 'a recusa do verComo do mestre como mestre')
    conferir('o mestre pede como o mestre = recusa nao-e-jogador', comoMestre.motivo === 'nao-e-jogador', JSON.stringify(comoMestre))

    // 4. A identidade do socket não mudou: o chat do mestre continua saindo como o mestre.
    await s.mestre.mandar({ t: 'chat.enviar', canal: 'sala', texto: 'ainda sou o mestre', idDoCliente: 'c_vc_sala' })
    const naSala = await s.zoro.esperar((m) => m.t === 'chat.msg' && m.canal === 'sala' && m.msg.texto === 'ainda sou o mestre', 'a mensagem do mestre na sala')
    conferir('depois da vista, o socket do mestre continua o do mestre', naSala.msg.autorContaId === 'mestre', JSON.stringify(naSala.msg))
    conferir('nenhum frame verComo chegou a quem não pediu (Zoro)', !s.zoro.todas.some((t) => t.includes('verComo')))
  } finally {
    for (const sala of Object.values(s)) sala.fechar()
  }
  console.log(falhas === 0 ? `VERCOMO OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Chat (C1, plano 8.2; liberado pela 12.18 f) ─────────────────────────────

const esperarMs = (ms) => new Promise((pronto) => setTimeout(pronto, ms))

async function abrirOs3(campanhaId) {
  const salas = { mestre: await Sala.abrir(campanhaId, MESTRE), nami: await Sala.abrir(campanhaId, NAMI), zoro: await Sala.abrir(campanhaId, ZORO) }
  for (const [nome, sala] of Object.entries(salas)) await sala.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: `cli_${nome}` })
  for (const sala of Object.values(salas)) await sala.esperar((m) => m.t === 'estado', 'o estado')
  const presenca = await salas.mestre.esperar((m) => m.t === 'presenca' && m.naMesa.length === 3, 'a presença com os 3')
  const contas = presenca.naMesa.map((p) => p.contaId).join(',')
  const textoDaPresenca = JSON.stringify(presenca)
  conferir('presença: os 3 na mesa, uma linha por conta, mestre primeiro, sem e-mail', contas === 'mestre,conta_nami,conta_zoro' && !textoDaPresenca.includes('@') && !textoDaPresenca.includes('email'), textoDaPresenca)
  return salas
}

const okDe = (sala, idDoCliente) => sala.esperar((m) => (m.t === 'chat.ok' || m.t === 'chat.recusado') && m.idDoCliente === idDoCliente, `a resposta de ${idDoCliente}`)
const msgNoCanal = (sala, id, eDm) => sala.esperar((m) => m.t === 'chat.msg' && m.msg.id === id && (eDm(m.canal)), `a chat.msg ${id}`)

async function salaEPrivados(s, marcadorDm) {
  const pedido = { t: 'chat.enviar', canal: 'sala', texto: '  oi, sala! @Zoro  ', idDoCliente: 'c_sala_1' }
  await s.nami.mandar(pedido)
  const ok = await okDe(s.nami, 'c_sala_1')
  const [doMestre, doZoro] = await Promise.all([s.mestre, s.zoro].map((sala) => msgNoCanal(sala, ok.msg?.id, (canal) => canal === 'sala')))
  conferir(
    'sala chega aos 3 (chat.ok da Nami; mestre e Zoro recebem a mesma; texto limpo; @Zoro = conta_zoro)',
    ok.t === 'chat.ok' && ok.msg.texto === 'oi, sala! @Zoro' && ok.msg.mencoes.join() === 'conta_zoro' && doMestre.msg.id === ok.msg.id && doZoro.msg.autorNome === 'Nami',
    JSON.stringify(ok),
  )
  await s.nami.mandar(pedido)
  const deNovo = await okDe(s.nami, 'c_sala_1')
  conferir('reenvio do mesmo idDoCliente = a mesma mensagem (nada gravado de novo)', deNovo.t === 'chat.ok' && deNovo.msg.id === ok.msg.id, JSON.stringify(deNovo))

  await s.nami.mandar({ t: 'chat.enviar', canal: { dm: 'conta_zoro' }, texto: `segredo ${marcadorDm}`, idDoCliente: 'c_dm_1' })
  const okDm = await okDe(s.nami, 'c_dm_1')
  const noZoro = await msgNoCanal(s.zoro, okDm.msg?.id, (canal) => canal?.dm === 'conta_nami')
  conferir('privado Nami -> Zoro chega ao Zoro como {dm: conta_nami}', okDm.t === 'chat.ok' && noZoro.msg.texto === `segredo ${marcadorDm}`, JSON.stringify(okDm))

  await s.mestre.mandar({ t: 'chat.enviar', canal: { dm: 'conta_nami' }, texto: 'oi Nami, aqui é o mestre', idDoCliente: 'c_dm_mestre' })
  const okMestre = await okDe(s.mestre, 'c_dm_mestre')
  const naNami = await msgNoCanal(s.nami, okMestre.msg?.id, (canal) => canal?.dm === 'mestre')
  conferir('privado mestre -> Nami existe (12.16) e chega a ela como {dm: mestre}', okMestre.t === 'chat.ok' && naNami.msg.autorContaId === 'mestre', JSON.stringify(okMestre))
  return ok.msg
}

/** O mestre tenta ler o privado Nami<->Zoro por todos os caminhos que tem: ao vivo, pela volta (`chat.desde`) e pelo privado dele com a Nami. */
async function mestreNaoVePrivadoAlheio(s, marcadorDm) {
  await s.mestre.mandar({ t: 'chat.desde', cursor: 0 })
  const resumo = await s.mestre.esperar((m) => m.t === 'chat.resumo', 'o resumo do mestre')
  const mudancas = await s.mestre.esperar((m) => m.t === 'chat.mudancas', 'as mudanças do mestre')
  await s.mestre.mandar({ t: 'chat.antes', canal: { dm: 'conta_nami' }, antesDeId: null, limite: 50 })
  const comANami = await s.mestre.esperar((m) => m.t === 'chat.lista', 'o privado do mestre com a Nami')
  const vazou = s.mestre.todas.some((texto) => texto.includes(marcadorDm))
  conferir(
    'privado Nami<->Zoro não chega ao mestre (ao vivo, chat.desde 0, chat.antes do privado dele com a Nami)',
    !vazou && mudancas.lista.some((m) => m.canal === 'sala') && comANami.lista.length === 1 && resumo.canais.every((c) => c.canal === 'sala' || c.canal.dm === 'conta_nami'),
    `vazou=${vazou} mudancas=${JSON.stringify(mudancas.lista.map((m) => m.canal))} privado=${comANami.lista.length} canais=${JSON.stringify(resumo.canais.map((c) => c.canal))}`,
  )
  await s.mestre.mandar({ t: 'chat.antes', canal: 'dm:conta_nami:conta_zoro', antesDeId: null, limite: 50 })
  const recusa = await s.mestre.esperar((m) => m.t === 'chat.recusado' || m.t === 'chat.lista', 'a resposta do chat.antes torto')
  conferir("chat.antes com canal 'dm:conta_nami:conta_zoro' em texto = chat.recusado (formato), sem lista", recusa.t === 'chat.recusado' && recusa.pedido === 'chat.antes' && recusa.motivo === 'formato', JSON.stringify(recusa))
}

async function lidasELapide(s, daSala) {
  await s.zoro.mandar({ t: 'chat.desde', cursor: null })
  const antes = await s.zoro.esperar((m) => m.t === 'chat.resumo', 'o resumo do Zoro')
  await s.zoro.mandar({ t: 'chat.lida', canal: { dm: 'conta_nami' }, ateId: 999 })
  const depois = await s.zoro.esperar((m) => m.t === 'chat.resumo', 'o resumo do Zoro depois de ler')
  const naoLidas = (resumo, eSala) => resumo.canais.find((c) => (eSala ? c.canal === 'sala' : c.canal.dm === 'conta_nami'))?.naoLidas
  conferir(
    'não lidas do Zoro: sala 1 e privado com a Nami 1; chat.lida (ateId além do fim) zera o privado e deixa a sala',
    naoLidas(antes, true) === 1 && naoLidas(antes, false) === 1 && naoLidas(depois, false) === 0 && naoLidas(depois, true) === 1,
    JSON.stringify([antes.canais, depois.canais]),
  )
  await s.nami.mandar({ t: 'chat.apagar', canal: 'sala', id: daSala.id })
  const [paraZoro, paraNami] = await Promise.all([s.zoro, s.nami].map((sala) => sala.esperar((m) => m.t === 'chat.apagada' && m.id === daSala.id, 'a lápide')))
  conferir('apagar = lápide para todos (chat.apagada com mudou novo)', paraZoro.canal === 'sala' && paraNami.mudou > daSala.mudou, JSON.stringify(paraZoro))
}

async function rajada(s) {
  await esperarVez(ZORO)
  await esperarMs(INTERVALO_ENTRE_FRAMES_MS)
  const ids = Array.from({ length: 6 }, (_, indice) => `c_rajada_${indice}`)
  ids.forEach((idDoCliente, indice) => s.zoro.ws.send(JSON.stringify({ t: 'chat.enviar', canal: 'sala', texto: `rajada ${indice}`, idDoCliente })))
  const respostas = await Promise.all(ids.map((idDoCliente) => okDe(s.zoro, idDoCliente)))
  ultimoFrame.set(ZORO, Date.now())
  const tipos = respostas.map((r) => (r.t === 'chat.recusado' ? `recusado:${r.motivo}` : r.t))
  conferir('rajada de 6 na sala: 5 entram, o 6º = chat.recusado (ritmo) com tentarDepoisDe', tipos.slice(0, 5).every((t) => t === 'chat.ok') && tipos[5] === 'recusado:ritmo' && respostas[5].tentarDepoisDe > 0, tipos.join(' '))
}

async function semPrivadoNoApp(campanhaId, marcadorDm) {
  const exportada = await doApp('GET', `/api/c/${campanhaId}/exportar`)
  const texto = JSON.stringify(exportada.corpo)
  const sala = exportada.corpo.tabelas?.chatSala ?? []
  conferir(
    'exportar: a sala inteira (5 da rajada + 1 lápide sem texto), nenhum privado',
    exportada.status === 200 && sala.length === 6 && sala.filter((m) => m.apagadaEm !== null && m.texto === '').length === 1 && !texto.includes(marcadorDm) && !texto.includes('aqui é o mestre'),
    `status=${exportada.status} sala=${sala.length}`,
  )
  const copia = await doApp('GET', `/api/c/${campanhaId}/chat/sala?desde=0`)
  const lista = copia.corpo.lista ?? []
  conferir(
    'cópia da sala do app (GET chat/sala?desde=0): as 6 com a lápide, nenhum privado, ate = cursor de agora',
    copia.status === 200 && lista.length === 6 && lista.some((m) => m.apagadaEm !== null) && !JSON.stringify(copia.corpo).includes(marcadorDm) && copia.corpo.ate === copia.corpo.cursorAtual,
    JSON.stringify({ status: copia.status, n: lista.length, ate: copia.corpo.ate, cursorAtual: copia.corpo.cursorAtual }),
  )
}

const MESTRE_ALT = 'mestre.alt@example.com'

function membrosComANami(emailDaNami) {
  return {
    v: VERSAO,
    nomeDoMestre: 'Mestre',
    membros: [
      { contaId: 'conta_nami', email: emailDaNami, nome: 'Nami' },
      { contaId: 'conta_zoro', email: ZORO, nome: 'Zoro' },
    ],
  }
}

/** Abre o socket, manda `ola`, pede o privado com o Zoro e devolve a `chat.lista` (fecha o socket no fim). */
async function privadoComOZoro(campanhaId, email, clienteId, depois = async () => {}) {
  const sala = await Sala.abrir(campanhaId, email)
  try {
    await sala.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId })
    await sala.esperar((m) => m.t === 'estado', `o estado de ${email}`)
    await sala.mandar({ t: 'chat.antes', canal: { dm: 'conta_zoro' }, antesDeId: null, limite: 50 })
    const lista = await sala.esperar((m) => m.t === 'chat.lista', 'o privado com o Zoro')
    return { lista, ...(await depois(sala)) }
  } finally {
    sala.fechar()
  }
}

/**
 * Achado da revisão da C1: quem liga conta a e-mail é o mestre. Ele troca o e-mail da Nami pelo de
 * uma segunda conta dele e entra no site com ela; o privado Nami<->Zoro não pode aparecer por nenhum
 * caminho. Depois o e-mail volta e a Nami lê tudo de novo (o privado ficou fechado, não apagado).
 */
async function trocaDeEmailNaoAbrePrivado(campanhaId, marcadorDm) {
  const trocou = await doApp('POST', `/api/c/${campanhaId}/membros`, membrosComANami(MESTRE_ALT))
  const comOAlt = await privadoComOZoro(campanhaId, MESTRE_ALT, 'cli_mestre_alt', async (alt) => {
    await alt.mandar({ t: 'chat.desde', cursor: 0 })
    const resumo = await alt.esperar((m) => m.t === 'chat.resumo', 'o resumo da conta trocada')
    const mudancas = await alt.esperar((m) => m.t === 'chat.mudancas', 'as mudanças da conta trocada')
    return { resumo, mudancas, vazou: alt.todas.some((texto) => texto.includes(marcadorDm)) }
  })
  const soSala = (canais) => canais.every((canal) => canal === 'sala')
  conferir(
    'mestre troca o e-mail da Nami pelo de outra conta dele: o privado Nami<->Zoro não aparece (chat.antes, chat.desde 0, resumo)',
    trocou.status === 200 &&
      !comOAlt.vazou &&
      comOAlt.lista.lista.length === 0 &&
      soSala(comOAlt.resumo.canais.map((c) => c.canal)) &&
      soSala(comOAlt.mudancas.lista.map((m) => m.canal)),
    `membros=${trocou.status} vazou=${comOAlt.vazou} lista=${comOAlt.lista.lista.length} canais=${JSON.stringify(comOAlt.resumo.canais.map((c) => c.canal))}`,
  )
  const voltou = await doApp('POST', `/api/c/${campanhaId}/membros`, membrosComANami(NAMI))
  const daNami = await privadoComOZoro(campanhaId, NAMI, 'cli_nami_de_volta')
  conferir(
    'o e-mail volta para a Nami: ela lê o privado com o Zoro de novo (fechado, não apagado)',
    voltou.status === 200 && daNami.lista.lista.some((m) => m.texto === `segredo ${marcadorDm}`),
    `membros=${voltou.status} lista=${JSON.stringify(daNami.lista.lista.map((m) => m.texto))}`,
  )
}

async function aceiteDoChat() {
  const campanhaId = `fumaca-chat-${Date.now().toString(36)}`
  const marcadorDm = `dm-${randomBytes(4).toString('hex')}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro')]))
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const s = await abrirOs3(campanhaId)
  try {
    const daSala = await salaEPrivados(s, marcadorDm)
    await mestreNaoVePrivadoAlheio(s, marcadorDm)
    await lidasELapide(s, daSala)
    await rajada(s)
    await semPrivadoNoApp(campanhaId, marcadorDm)
    s.mestre.recebidas = s.mestre.recebidas.filter((m) => m.t !== 'presenca')
    s.zoro.fechar()
    const semZoro = await s.mestre.esperar((m) => m.t === 'presenca', 'a presença depois que o Zoro saiu')
    conferir('Zoro fecha a aba: a presença do mestre fica só com mestre e Nami', semZoro.naMesa.map((p) => p.contaId).join(',') === 'mestre,conta_nami', JSON.stringify(semZoro))
    await trocaDeEmailNaoAbrePrivado(campanhaId, marcadorDm)
  } finally {
    for (const sala of Object.values(s)) sala.fechar()
  }
  console.log(falhas === 0 ? `CHAT OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Mural (M1, plano 8.2; permissão e projeção liberadas pela 12.18 b e c) ───

/** Sistema com o nome do recurso: a frase do feed diz "Vida", não "hp". */
const SISTEMA_DO_MURAL = { id: 'one-piece', nome: 'One Piece', recursos: [{ id: 'hp', nome: 'Vida' }], abas: [{ id: 'tecnicas', nome: 'Técnicas' }] }

const doMural = (sala, criterio, descricao) => sala.esperar((m) => typeof m.t === 'string' && m.t.startsWith('mural.') && criterio(m), descricao)

async function noticiaChegaAos3(s, marcador) {
  await s.mestre.mandar({ t: 'mural.postar', texto: `  Sessão no sábado! @Nami ${marcador}  `, imagem: null, idDoCliente: 'n_1' })
  const ok = await doMural(s.mestre, (m) => (m.t === 'mural.ok' || m.t === 'mural.recusado') && m.idDoCliente === 'n_1', 'o mural.ok do mestre')
  const [naNami, noZoro] = await Promise.all([s.nami, s.zoro].map((sala) => doMural(sala, (m) => m.t === 'mural.noticia' && m.noticia.id === ok.noticia?.id, 'a notícia do mestre')))
  conferir(
    'notícia do mestre chega aos 3 (mural.ok ao mestre; Nami e Zoro recebem a mesma; texto limpo; @Nami = conta_nami)',
    ok.t === 'mural.ok' && ok.noticia.texto === `Sessão no sábado! @Nami ${marcador}` && ok.noticia.mencoes.join() === 'conta_nami' && naNami.noticia.texto === ok.noticia.texto && noZoro.noticia.autorNome === 'Mestre',
    JSON.stringify(ok),
  )
  return ok.noticia
}

async function jogadorNaoPostaNemFixa(s, noticia) {
  await s.nami.mandar({ t: 'mural.postar', texto: 'post da Nami', imagem: null, idDoCliente: 'n_nami' })
  const postar = await doMural(s.nami, (m) => m.t === 'mural.recusado' || m.t === 'mural.ok', 'a resposta do postar da Nami')
  conferir(
    'jogadora tenta postar = mural.recusado (sem-permissao), nada chega ao mestre',
    postar.t === 'mural.recusado' && postar.motivo === 'sem-permissao' && postar.idDoCliente === 'n_nami' && !s.mestre.todas.some((texto) => texto.includes('post da Nami')),
    JSON.stringify(postar),
  )
  await s.zoro.mandar({ t: 'mural.fixar', id: noticia.id, fixada: true })
  const fixar = await doMural(s.zoro, (m) => m.t === 'mural.recusado' || (m.t === 'mural.noticia' && m.noticia.fixada), 'a resposta do fixar do Zoro')
  conferir('jogador tenta fixar = mural.recusado (sem-permissao)', fixar.t === 'mural.recusado' && fixar.pedido === 'mural.fixar' && fixar.motivo === 'sem-permissao', JSON.stringify(fixar))
}

/** Abre outro socket da conta, manda `ola` e devolve o `mural.estado` que chega (fecha o socket no fim). */
async function estadoDoMuralAoEntrar(campanhaId, email, clienteId) {
  const sala = await Sala.abrir(campanhaId, email)
  try {
    await sala.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId })
    return await sala.esperar((m) => m.t === 'mural.estado', `o mural.estado de ${email}`)
  } finally {
    sala.fechar()
  }
}

async function avisoAteLer(campanhaId, s, noticia) {
  await s.mestre.mandar({ t: 'mural.fixar', id: noticia.id, fixada: true })
  const fixada = await doMural(s.zoro, (m) => m.t === 'mural.noticia' && m.noticia.id === noticia.id && m.noticia.fixada, 'o aviso fixado no Zoro')
  await s.zoro.mandar({ t: 'mural.lido', id: noticia.id, versao: fixada.noticia.versao })
  await doMural(s.zoro, (m) => m.t === 'mural.noticia' && m.noticia.id === noticia.id && m.noticia.lida, 'o lido do Zoro')
  const daNami = await estadoDoMuralAoEntrar(campanhaId, NAMI, 'cli_nami_2')
  const doZoro = await estadoDoMuralAoEntrar(campanhaId, ZORO, 'cli_zoro_2')
  const aviso = (estado) => estado.fixadas.find((n) => n.id === noticia.id)
  conferir(
    'aviso fixado aparece no mural.estado de quem entra (Nami não leu: lida=false, mesma versão)',
    aviso(daNami)?.lida === false && aviso(daNami)?.versao === fixada.noticia.versao,
    JSON.stringify(daNami.fixadas),
  )
  conferir('o aviso some para quem marcou lido (Zoro entra de novo: lida=true, a faixa de aviso não aparece)', aviso(doZoro)?.lida === true, JSON.stringify(doZoro.fixadas))
}

async function confirmar(sala, lote) {
  await sala.mandar({ t: 'ops', lote })
  const respostas = await Promise.all(lote.map((uma) => sala.respostaDe(uma.opId)))
  if (!respostas.every((r) => r.t === 'ack')) throw new Error(`ops do teste não entraram: ${JSON.stringify(respostas)}`)
}

const pedirModificacoes = async (sala, filtros = {}) => {
  await sala.mandar({ t: 'mural.modificacoes', fichaId: null, autorContaId: null, antesDeRev: null, limite: 50, ...filtros })
  return doMural(sala, (m) => m.t === 'mural.modificacoes', `as modificações de ${sala.email}`)
}

async function modificacoesPelaProjecao(s, base, marcadorNota) {
  await confirmar(s.mestre, [
    op('pers_nami', ['notaDoMestre'], 'definir', base, 'cli_mestre', { valor: `nota ${marcadorNota}` }),
    op('pers_npc', ['recursos', 'hp'], 'definir', base, 'cli_mestre', { valor: 1 }),
  ])
  await confirmar(s.nami, [op('pers_nami', ['recursos', 'hp'], 'definir', base, 'cli_nami', { valor: 250 })])
  const daNami = await pedirModificacoes(s.nami)
  const texto = JSON.stringify(daNami)
  conferir(
    'modificações vistas pela jogadora: "Nami mudou Vida de 300 para 250", sem notaDoMestre, NPC nem e-mail',
    daNami.lista.some((linha) => linha.frase === 'Nami mudou Vida de 300 para 250') &&
      !texto.includes(marcadorNota) &&
      !texto.includes('nota do mestre') &&
      !texto.includes('nunca vê') &&
      !texto.includes('pers_npc') &&
      !texto.includes('@'),
    texto,
  )
  const doMestre = await pedirModificacoes(s.mestre)
  conferir(
    'o mestre vê no feed dele a nota do mestre e o NPC (o filtro é a projeção de quem lê)',
    doMestre.lista.some((linha) => linha.frase === 'Mestre mudou a nota do mestre') && doMestre.lista.some((linha) => linha.fichaId === 'pers_npc'),
    JSON.stringify(doMestre.lista.map((linha) => linha.frase)),
  )
  const filtrada = await pedirModificacoes(s.zoro, { fichaId: 'pers_nami', autorContaId: 'conta_nami' })
  conferir(
    'filtro por ficha e por pessoa: o Zoro pede pers_nami + conta_nami e só vem a mudança da Nami na ficha dela',
    filtrada.lista.length === 1 && filtrada.lista[0].fichaId === 'pers_nami' && filtrada.lista[0].autorNome === 'Nami' && filtrada.proximaAntesDeRev === null,
    JSON.stringify(filtrada),
  )
}

async function aceiteDoMural() {
  const campanhaId = `fumaca-mural-${Date.now().toString(36)}`
  const marcador = `aviso-${randomBytes(4).toString('hex')}`
  const marcadorNota = `nota-${randomBytes(4).toString('hex')}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const npc = ficha('pers_npc', undefined, { tipo: 'npc', nome: 'Capitão da Marinha' })
  const pedido = { ...pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro'), npc]), sistema: SISTEMA_DO_MURAL }
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedido)
  if (publicada.status !== 200 || publicada.corpo.rev !== 3) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const s = await abrirOs3(campanhaId)
  try {
    const noticia = await noticiaChegaAos3(s, marcador)
    await jogadorNaoPostaNemFixa(s, noticia)
    await avisoAteLer(campanhaId, s, noticia)
    await modificacoesPelaProjecao(s, publicada.corpo.rev, marcadorNota)
  } finally {
    for (const sala of Object.values(s)) sala.fechar()
  }
  console.log(falhas === 0 ? `MURAL OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Duelo (T6, plano 8.2) ────────────────────────────────────────────────────

/** Um One Piece mínimo: Vida e SP como a batalha lê (tom e atual/máximo), Força e Agilidade, a aba Armas. */
const SISTEMA_DO_DUELO = {
  id: 'one-piece',
  nome: 'One Piece',
  recursos: [
    { id: 'hp', nome: 'HP', tom: 'vida', atualEMaximo: true },
    { id: 'sp', nome: 'SP', tom: 'energia', atualEMaximo: true },
  ],
  atributos: [
    { id: 'forca', nome: 'Força', abreviacao: 'FOR' },
    { id: 'agilidade', nome: 'Agilidade', abreviacao: 'AGI' },
  ],
  abas: [{ id: 'armas', nome: 'Armas', campos: [{ id: 'dano', rotulo: 'Dano', forma: 'linha' }] }],
}

/** O dano que o cliente "pede" em todo Atacar: o servidor tem de ignorar e usar o da ficha. */
const DANO_FORJADO = 99999

/**
 * A ficha como o app a publica depois da conversão dos itens (E6a, `f0924b71c`, 26/11): o Atacar lista só a arma
 * EQUIPADA da mochila (`armasDe`), e o cartão da aba Armas fica só para ler (`naMochila`). O Worker não tem o
 * Acervo: o ataque vai na `regra` da vaga, como `blocosDaArma` converte o cartão de antes (o dano dele, a Força
 * somada, a ação vazia = Simples, o teto de alvos 12 da batalha, sem alcance).
 */
function lutadoraDoDuelo(id, dono, vida, forca, agilidade, arma) {
  const itemId = `item_${arma.id}`
  return ficha(id, dono, {
    recursos: { hp: vida, sp: 50 },
    maximos: { hp: vida, sp: 50 },
    atributos: { forca, agilidade },
    abas: { armas: [{ id: arma.id, nome: arma.nome, campos: { dano: String(arma.dano) }, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], naMochila: true, itemId }] },
    mochila: [{ id: `vaga_${arma.id}`, nome: arma.nome, itemId, tipo: 'corpo', quantidade: 1, equipado: true, regra: { ataque: { dano: arma.dano, soma: 'forca', acao: '', alvos: 12 } } }],
  })
}

/** O id da 1ª arma equipada da cópia da ficha, como o Atacar a pede (`mochila:<vaga>`, `PREFIXO_DA_ARMA_DA_MOCHILA`). */
function armaEquipadaDe(copia) {
  const vaga = (copia.mochila ?? []).find((candidata) => candidata.equipado === true)
  if (vaga === undefined) throw new Error(`a ficha ${copia.id} não tem arma equipada na mochila`)
  return `mochila:${vaga.id}`
}

const doDuelo = (sala, criterio, descricao) => sala.esperar((m) => typeof m.t === 'string' && m.t.startsWith('duelo.') && criterio(m), descricao)

function vagaDoToken(duelo, tokenId) {
  const vaga = duelo.lutadores.vagas.find((candidata) => candidata.tokenId === tokenId)
  if (vaga === undefined) throw new Error(`token ${tokenId} sem vaga`)
  return vaga
}

function vidaDoToken(duelo, tokenId) {
  const { personagemId } = vagaDoToken(duelo, tokenId)
  return duelo.lutadores.personagens.find((p) => p.id === personagemId).recursos.hp
}

/**
 * A próxima jogada, como dois jogadores bem simples: golpe esperando reação = "não reagir" (toma
 * inteiro); na vez, Atacar com a primeira arma no outro lado pedindo DANO_FORJADO; depois do
 * Atacar (Simples gasta), passar a vez.
 */
function proximaJogada(duelo) {
  const { turnos, seq } = duelo
  const contaDoToken = (tokenId) => duelo.jogadores[vagaDoToken(duelo, tokenId).lado].contaId
  for (const golpe of turnos.golpes ?? []) {
    for (const alvo of golpe.alvos) {
      if (alvo.danoFinal !== undefined || !alvo.podeReagir) continue
      return { contaId: contaDoToken(alvo.tokenId), golpe: { dano: alvo.dano, tokenId: alvo.tokenId }, jogada: { tipo: 'reagir', seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: alvo.tokenId } } }
    }
  }
  const carta = turnos.cartas.find((candidata) => candidata.id === turnos.vez)
  if (carta === undefined) throw new Error('duelo sem vez')
  const vez = { cartaId: carta.id, rodada: turnos.rodada }
  const contaId = contaDoToken(carta.tokenId)
  if ((turnos.gastos?.[carta.id]?.simples ?? 0) > 0) return { contaId, jogada: { tipo: 'passar', seq, vez } }
  const minha = vagaDoToken(duelo, carta.tokenId)
  const alvo = duelo.lutadores.vagas.find((vaga) => vaga.lado !== minha.lado)
  const copia = duelo.lutadores.personagens.find((p) => p.id === minha.personagemId)
  const pedido = { tipo: 'atacar', armaId: armaEquipadaDe(copia), alvos: [{ tokenId: alvo.tokenId, dano: DANO_FORJADO }], surpresa: false, perfurante: false }
  return { contaId, jogada: { tipo: 'agir', seq, vez, pedido } }
}

async function jogarUmaVez(salas, duelo, golpesConferidos) {
  const { contaId, jogada, golpe } = proximaJogada(duelo)
  const sala = salas[contaId]
  await sala.mandar({ t: 'duelo.jogar', id: duelo.id, jogada })
  const resposta = await doDuelo(sala, (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq + 1) || (m.t === 'duelo.recusado' && m.id === duelo.id), `o estado depois de ${jogada.tipo}`)
  // O `texto` é o motivo que a regra da batalha deu (o Worker já manda; sem ele, "regra" não diz qual conferência recusou).
  if (resposta.t === 'duelo.recusado') throw new Error(`${jogada.tipo} recusado: ${resposta.motivo}${resposta.texto === undefined ? '' : ` (${resposta.texto})`}`)
  if (golpe !== undefined) {
    const antes = vidaDoToken(duelo, golpe.tokenId)
    const depois = vidaDoToken(resposta.duelo, golpe.tokenId)
    golpesConferidos.push({ pedido: DANO_FORJADO, servidor: golpe.dano, antes, depois })
  }
  return resposta.duelo
}

/**
 * No meio do duelo (achado Tr9 e resposta 12.15): a 2ª aba da Nami fecha e a conta NÃO fica
 * ausente; depois a única aba fecha (Zoro vê a Nami ausente), ela reabre antes dos 3 minutos e
 * recebe o duelo de volta, presente, no mesmo `seq`.
 */
async function caiEVolta(campanhaId, salas, duelo) {
  const zoro = salas.conta_zoro
  const segunda = await Sala.abrir(campanhaId, NAMI)
  await segunda.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami_aba2' })
  await doDuelo(segunda, (m) => m.t === 'duelo.lista', 'a lista da 2ª aba')
  zoro.recebidas.length = 0
  segunda.fechar()
  await esperarMs(1500)
  const ausenteCedo = zoro.recebidas.some((m) => m.t === 'duelo.estado' && m.duelo.jogadores.a.ausenteDesde !== null)
  conferir('fechar a 2ª aba da Nami (a 1ª segue aberta) não a deixa ausente', !ausenteCedo)
  salas.conta_nami.fechar()
  const caiu = await doDuelo(zoro, (m) => m.t === 'duelo.estado' && m.duelo.jogadores.a.ausenteDesde !== null, 'a Nami ausente')
  zoro.recebidas.length = 0
  const volta = await Sala.abrir(campanhaId, NAMI)
  await volta.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami_volta' })
  const lista = await doDuelo(volta, (m) => m.t === 'duelo.lista', 'a lista da volta')
  const voltou = await doDuelo(zoro, (m) => m.t === 'duelo.estado' && m.duelo.jogadores.a.ausenteDesde === null, 'a Nami de volta')
  const naLista = lista.duelos.find((d) => d.id === duelo.id)
  conferir(
    'Nami fecha a única aba: Zoro vê ausente; ela reabre antes dos 3 min e o duelo volta (mesmo seq, presente, sem fim)',
    caiu.duelo.seq === duelo.seq && naLista?.seq === duelo.seq && naLista.jogadores.a.ausenteDesde === null && naLista.fim === null && voltou.duelo.fim === null,
    JSON.stringify({ caiu: caiu.duelo.jogadores, lista: naLista?.jogadores, seq: naLista?.seq }),
  )
  salas.conta_nami = volta
  return naLista
}

/**
 * `de` convida `para` (conta `contaPara`), cada um com uma ficha (ou a lista delas), e `para` aceita: o duelo começado.
 * As filas das duas salas são limpas antes (o convite de um duelo velho não pode passar por este).
 */
async function comecarDuelo(de, para, contaPara, fichaDe, fichaPara) {
  de.recebidas.length = 0
  para.recebidas.length = 0
  await de.mandar({ t: 'duelo.convidar', para: contaPara, fichas: [fichaDe].flat() })
  const enviado = await doDuelo(de, (m) => m.t === 'duelo.convite' || m.t === 'duelo.recusado', 'o convite enviado')
  if (enviado.t !== 'duelo.convite') throw new Error(`convite recusado: ${enviado.motivo}`)
  const { id } = enviado.convite
  await doDuelo(para, (m) => m.t === 'duelo.convite' && m.convite.id === id, 'o convite')
  await para.mandar({ t: 'duelo.aceitar', id, fichas: [fichaPara].flat() })
  const inicio = await doDuelo(para, (m) => (m.t === 'duelo.estado' && m.duelo.id === id) || (m.t === 'duelo.recusado' && m.id === id), 'o duelo começar')
  if (inicio.t !== 'duelo.estado') throw new Error(`aceitar recusado: ${inicio.motivo}`)
  return inicio.duelo
}

/**
 * Fatia M2: cada conta recebe a vista do lado DELA (o recorte do HUD da Arena). No começo, só a
 * conta da vez tem `minhaVez` e as ações; a ficha dela é "eu" na vista dela e "outro" na do outro lado.
 */
async function vistasDoComeco(salas, duelo) {
  const daNami = await doDuelo(salas.conta_nami, (m) => m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq, 'o começo do duelo na Nami')
  const vistas = { a: daNami.duelo.vista, b: duelo.vista }
  const carta = duelo.turnos.cartas.find((candidata) => candidata.id === duelo.turnos.vez)
  const ladoDaVez = carta === undefined ? null : vagaDoToken(duelo, carta.tokenId).lado
  const tokenDo = (lado) => duelo.lutadores.vagas.find((vaga) => vaga.lado === lado).tokenId
  const ladoNaVista = (vista, tokenId) => vista?.cartas.find((candidata) => candidata.tokenId === tokenId)?.lado
  const certo = ['a', 'b'].every((lado) => {
    const outro = lado === 'a' ? 'b' : 'a'
    const vista = vistas[lado]
    return vista !== undefined && vista.minhaVez === (lado === ladoDaVez) && (vista.acoes !== undefined) === (lado === ladoDaVez) && ladoNaVista(vista, tokenDo(lado)) === 'eu' && ladoNaVista(vista, tokenDo(outro)) === 'outro'
  })
  console.log(`        duelo.estado do começo: ${Buffer.byteLength(JSON.stringify(daNami))} bytes para a Nami, vez do Lado ${String(ladoDaVez).toUpperCase()}`)
  conferir(
    'cada conta recebe a vista do lado dela: a vez e as ações só na conta da vez; a ficha dela é "eu" nela e "outro" na outra (M2)',
    certo,
    JSON.stringify({ ladoDaVez, a: vistas.a && { minhaVez: vistas.a.minhaVez, cartas: vistas.a.cartas }, b: vistas.b && { minhaVez: vistas.b.minhaVez, cartas: vistas.b.cartas } }),
  )
  // O resto do frame também é do lado (o fio recortado): combate, contra-ataques e lembretes só das fichas dele.
  // As fichas não: a ficha é pública no duelo (Vida e Escudo de todas), inteira e igual nos dois frames.
  const frames = { a: daNami.duelo, b: duelo }
  const fichasIguais = JSON.stringify(frames.a.lutadores.personagens) === JSON.stringify(frames.b.lutadores.personagens)
  const recorte = (lado) => {
    const { turnos, lutadores } = frames[lado]
    const doLado = lutadores.vagas.filter((vaga) => vaga.lado === lado)
    const minhas = new Set(doLado.map((vaga) => vaga.personagemId))
    const meusTokens = new Set(doLado.map((vaga) => vaga.tokenId))
    return {
      combate: Object.keys(turnos.combate ?? {}).every((id) => minhas.has(id)),
      contras: (turnos.contras ?? []).every((contra) => meusTokens.has(contra.tokenId)),
      lembretes: (turnos.lembretesDaMarca ?? []).every((lembrete) => meusTokens.has(lembrete.tokenId)),
      fichasInteiras: fichasIguais && lutadores.vagas.every((vaga) => lutadores.personagens.some((ficha) => ficha.id === vaga.personagemId)),
    }
  }
  const recortes = { a: recorte('a'), b: recorte('b') }
  conferir('o fio de cada conta vem recortado para o lado dela: combate, contra-ataques e lembretes só das fichas dela; as fichas (Vida e Escudo) inteiras e iguais nos dois (M2)', Object.values(recortes).every((r) => Object.values(r).every(Boolean)), JSON.stringify(recortes))
}

// ── O andar na grade (M1) pelo DO de verdade ────────────────────────────────

/** A grade do duelo (`GRADE_DO_TREINO` em mesaEmMemoria.ts): a pequena da Arena. */
const GRADE_DO_DUELO = { colunas: 12, linhas: 8 }

/** A carta da vez: o lado, o token e a `vez` que o andar leva (como o agir). */
function cartaDaVezNoDuelo(duelo) {
  const carta = duelo.turnos.cartas.find((candidata) => candidata.id === duelo.turnos.vez)
  if (carta === undefined) throw new Error('duelo sem vez')
  return { lado: vagaDoToken(duelo, carta.tokenId).lado, cartaId: carta.id, tokenId: carta.tokenId, vez: { cartaId: carta.id, rodada: duelo.turnos.rodada } }
}

/** Uma casa vizinha de `tokenId`, dentro da grade e sem ficha (o passo de 1 bloco). */
function casaLivreAoLado(duelo, tokenId) {
  const { col, row } = duelo.posicoes[tokenId]
  const ocupadas = new Set(Object.values(duelo.posicoes).map((casa) => `${casa.col},${casa.row}`))
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const casa = { col: col + dc, row: row + dr }
    const naGrade = casa.col >= 0 && casa.row >= 0 && casa.col < GRADE_DO_DUELO.colunas && casa.row < GRADE_DO_DUELO.linhas
    if (naGrade && !ocupadas.has(`${casa.col},${casa.row}`)) return casa
  }
  throw new Error(`nenhuma casa livre ao lado de ${tokenId}`)
}

/** Manda um andar sobre o `seq` de `duelo` e devolve o motivo da recusa, ou "aceito" se o estado andou. */
async function motivoDoAndar(sala, duelo, andar) {
  await sala.mandar({ t: 'duelo.jogar', id: duelo.id, jogada: { tipo: 'andar', seq: duelo.seq, ...andar } })
  const resposta = await doDuelo(sala, (m) => (m.t === 'duelo.recusado' && m.id === duelo.id) || (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq > duelo.seq), `a resposta do andar de ${sala.email}`)
  return resposta.t === 'duelo.recusado' ? resposta.motivo : `aceito (seq ${resposta.duelo.seq})`
}

/**
 * O que, no frame de um lado, só o OUTRO lado pode ver: a vez e as ações dele; o combate (`meus`), os
 * contra-ataques, as reações e os lembretes das fichas dele; e a carta dele aberta (perfil, Escudo, caiu).
 * Vazio = nada vazou.
 */
function vazamentosDoOutroLado(frame, lado, ladoDaVez) {
  const doLado = frame.lutadores.vagas.filter((vaga) => vaga.lado === lado)
  const meusTokens = new Set(doLado.map((vaga) => vaga.tokenId))
  const minhasFichas = new Set(doLado.map((vaga) => vaga.personagemId))
  const { vista, turnos } = frame
  const achados = []
  if (vista.minhaVez !== (lado === ladoDaVez)) achados.push(`vista.minhaVez ${vista.minhaVez}`)
  if (lado !== ladoDaVez && vista.acoes !== undefined) achados.push('vista.acoes da vez do outro')
  for (const id of Object.keys(turnos.combate ?? {})) if (!minhasFichas.has(id)) achados.push(`turnos.combate ${id}`)
  for (const contra of turnos.contras ?? []) if (!meusTokens.has(contra.tokenId)) achados.push(`turnos.contras ${contra.tokenId}`)
  for (const lembrete of turnos.lembretesDaMarca ?? []) if (!meusTokens.has(lembrete.tokenId)) achados.push(`turnos.lembretesDaMarca ${lembrete.tokenId}`)
  for (const meu of vista.meus ?? []) if (!minhasFichas.has(meu.personagemId)) achados.push(`vista.meus ${meu.personagemId}`)
  for (const reacao of vista.reacoes ?? []) if (!meusTokens.has(reacao.tokenId)) achados.push(`vista.reacoes ${reacao.tokenId}`)
  for (const contra of vista.contras ?? []) if (!meusTokens.has(contra.tokenId)) achados.push(`vista.contras ${contra.tokenId}`)
  for (const carta of vista.cartas) {
    const aberta = carta.lado !== 'outro' || 'personagemId' in carta || 'escudo' in carta || 'caiu' in carta
    if (!meusTokens.has(carta.tokenId) && aberta) achados.push(`vista.cartas ${carta.tokenId} (${carta.lado})`)
  }
  return achados
}

/**
 * Fatia M1 contra o DO: antes de qualquer golpe, as três recusas (fora da vez, casa ocupada, ficha do
 * outro lado) sobre o mesmo `seq`, depois o andar da ficha da vez para a casa vizinha livre. Se uma
 * recusa tivesse sido aplicada, o andar certo chegaria com `seq` velho e seria recusado.
 */
async function andarNaGrade(salas, duelo) {
  const daVez = cartaDaVezNoDuelo(duelo)
  const outroLado = daVez.lado === 'a' ? 'b' : 'a'
  const salaDaVez = salas[duelo.jogadores[daVez.lado].contaId]
  const salaDoOutro = salas[duelo.jogadores[outroLado].contaId]
  const vagaDoOutro = duelo.lutadores.vagas.find((vaga) => vaga.lado === outroLado)
  const casaDoOutro = duelo.posicoes[vagaDoOutro.tokenId]
  const livreDoOutro = casaLivreAoLado(duelo, vagaDoOutro.tokenId)
  console.log(`        andar: vez do Lado ${daVez.lado.toUpperCase()} (${daVez.tokenId} em ${JSON.stringify(duelo.posicoes[daVez.tokenId])}); ${vagaDoOutro.tokenId} em ${JSON.stringify(casaDoOutro)}`)

  const foraDaVez = await motivoDoAndar(salaDoOutro, duelo, { vez: daVez.vez, tokenId: vagaDoOutro.tokenId, ...livreDoOutro })
  console.log(`        (b) Lado ${outroLado.toUpperCase()} anda a própria ficha fora da vez para ${JSON.stringify(livreDoOutro)}: ${foraDaVez}`)
  conferir('andar fora da vez = recusado (regra)', foraDaVez === 'regra', foraDaVez)

  const ocupada = await motivoDoAndar(salaDaVez, duelo, { vez: daVez.vez, tokenId: daVez.tokenId, ...casaDoOutro })
  console.log(`        (c) a ficha da vez anda para a casa ocupada ${JSON.stringify(casaDoOutro)}: ${ocupada}`)
  conferir('andar para casa ocupada = recusado (regra)', ocupada === 'regra', ocupada)

  const fichaDoOutro = await motivoDoAndar(salaDaVez, duelo, { vez: daVez.vez, tokenId: vagaDoOutro.tokenId, ...livreDoOutro })
  console.log(`        (d) o Lado ${daVez.lado.toUpperCase()} anda a ficha do outro lado para ${JSON.stringify(livreDoOutro)}: ${fichaDoOutro}`)
  conferir('andar com a ficha do outro lado = recusado (naoEDaConta)', fichaDoOutro === 'naoEDaConta', fichaDoOutro)

  const destino = casaLivreAoLado(duelo, daVez.tokenId)
  const depois = (sala) => doDuelo(sala, (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq + 1) || (m.t === 'duelo.recusado' && m.id === duelo.id), `o estado depois do andar em ${sala.email}`)
  const chegaram = Promise.all([depois(salaDaVez), depois(salaDoOutro)])
  await salaDaVez.mandar({ t: 'duelo.jogar', id: duelo.id, jogada: { tipo: 'andar', seq: duelo.seq, vez: daVez.vez, tokenId: daVez.tokenId, ...destino } })
  const [naVez, noOutro] = await chegaram
  if (naVez.t !== 'duelo.estado') throw new Error(`andar recusado: ${naVez.motivo}`)
  const frames = { [daVez.lado]: naVez.duelo, [outroLado]: noOutro.duelo }
  const naCasa = (frame, tokenId, casa) => frame?.posicoes?.[tokenId]?.col === casa.col && frame.posicoes[tokenId].row === casa.row
  const andouNasDuas = [naVez, noOutro].every((resposta) => resposta.t === 'duelo.estado' && naCasa(resposta.duelo, daVez.tokenId, destino) && naCasa(resposta.duelo, vagaDoOutro.tokenId, casaDoOutro))
  const mov = naVez.duelo.turnos.gastos?.[daVez.cartaId]?.blocos
  console.log(`        (a) a ficha da vez anda para ${JSON.stringify(destino)}: seq ${naVez.duelo.seq} nas duas contas, MOV da vez ${mov} bloco(s)`)
  conferir(
    'a ficha da vez anda para a casa livre: as duas contas recebem o estado com a posição nova (e a do outro igual)',
    andouNasDuas,
    JSON.stringify({ naVez: naVez.t === 'duelo.estado' ? naVez.duelo.posicoes : naVez, noOutro: noOutro.t === 'duelo.estado' ? noOutro.duelo.posicoes : noOutro }),
  )

  const vazouEmA = vazamentosDoOutroLado(frames.a, 'a', daVez.lado)
  const vazouEmB = vazamentosDoOutroLado(frames.b, 'b', daVez.lado)
  // Controle: o que falta no frame de A existe no de B (o combate da ficha de B), então é recorte, não ausência.
  const fichaDeB = frames.b.lutadores.vagas.find((vaga) => vaga.lado === 'b').personagemId
  const bTemOProprio = (frames.b.vista.meus ?? []).some((meu) => meu.personagemId === fichaDeB)
  console.log(`        (e) depois do andar, só-do-outro no frame de A: ${JSON.stringify(vazouEmA)}; no de B: ${JSON.stringify(vazouEmB)}; B traz o combate da ficha dele: ${bTemOProprio}`)
  conferir('a vista de A não traz o que só B vê (combate, contra-ataques, reações, ações e carta aberta de B), e B traz o dele', vazouEmA.length === 0 && vazouEmB.length === 0 && bTemOProprio, JSON.stringify({ vazouEmA, vazouEmB, bTemOProprio }))
  return naVez.duelo
}

// ── A montagem por arrasto (a casa de largada escolhida) pelo DO de verdade ──

/** Manda um montar sobre o `seq` de `duelo` e devolve o motivo da recusa, ou "aceito" se o estado andou. */
async function motivoDoMontar(sala, duelo, montar) {
  await sala.mandar({ t: 'duelo.jogar', id: duelo.id, jogada: { tipo: 'montar', seq: duelo.seq, ...montar } })
  const resposta = await doDuelo(sala, (m) => (m.t === 'duelo.recusado' && m.id === duelo.id) || (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq > duelo.seq), `a resposta do montar de ${sala.email}`)
  return resposta.t === 'duelo.recusado' ? resposta.motivo : `aceito (seq ${resposta.duelo.seq})`
}

/**
 * Antes de qualquer vez, a Nami (Lado A, colunas 0 a 5) põe a ficha dela numa casa livre da metade
 * dela. Sobre o mesmo `seq`: na metade do Zoro = regra; a ficha do Zoro = naoEDaConta. Depois o
 * montar certo: as duas contas recebem a casa nova, ainda na montagem e sem MOV gasto. O `fechada`
 * devolvido roda depois da 1ª jogada da luta (o andar da vez): aí o montar é recusado (regra).
 */
async function montarNaLargada(salas, duelo) {
  const { conta_nami: nami, conta_zoro: zoro } = salas
  const daNami = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'a').tokenId
  const doZoro = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'b').tokenId
  const casa = { col: 5, row: 7 }
  console.log(`        montar: ${daNami} em ${JSON.stringify(duelo.posicoes[daNami])}, ${doZoro} em ${JSON.stringify(duelo.posicoes[doZoro])}, montagem ${duelo.montagem}`)
  const naMetadeDoOutro = await motivoDoMontar(nami, duelo, { tokenId: daNami, col: 6, row: 7 })
  const fichaDoOutro = await motivoDoMontar(nami, duelo, { tokenId: doZoro, col: 8, row: 1 })
  console.log(`        a Nami monta na metade do Zoro (6, 7): ${naMetadeDoOutro}; monta a ficha do Zoro: ${fichaDoOutro}`)
  conferir('montar na metade do outro = recusado (regra); montar a ficha do outro lado = recusado (naoEDaConta)', naMetadeDoOutro === 'regra' && fichaDoOutro === 'naoEDaConta', JSON.stringify({ naMetadeDoOutro, fichaDoOutro }))

  const depois = (sala) => doDuelo(sala, (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq + 1) || (m.t === 'duelo.recusado' && m.id === duelo.id), `o estado depois do montar em ${sala.email}`)
  const chegaram = Promise.all([depois(nami), depois(zoro)])
  await nami.mandar({ t: 'duelo.jogar', id: duelo.id, jogada: { tipo: 'montar', seq: duelo.seq, tokenId: daNami, ...casa } })
  const [naNami, noZoro] = await chegaram
  if (naNami.t !== 'duelo.estado' || noZoro.t !== 'duelo.estado') throw new Error(`montar recusado: ${naNami.motivo ?? noZoro.motivo}`)
  const naCasa = (frame, tokenId, alvo) => frame?.posicoes?.[tokenId]?.col === alvo.col && frame.posicoes[tokenId].row === alvo.row
  const certo = [naNami, noZoro].every(
    (resposta) => naCasa(resposta.duelo, daNami, casa) && naCasa(resposta.duelo, doZoro, duelo.posicoes[doZoro]) && resposta.duelo.montagem === true && JSON.stringify(resposta.duelo.turnos.gastos ?? {}) === JSON.stringify(duelo.turnos.gastos ?? {}),
  )
  console.log(`        a Nami monta a ficha dela em ${JSON.stringify(casa)}: seq ${naNami.duelo.seq} nas duas contas, montagem ${naNami.duelo.montagem}`)
  conferir('montar na própria metade antes da 1ª vez: as duas contas recebem a casa nova, ainda na montagem e sem MOV gasto', certo, JSON.stringify({ nami: naNami.duelo.posicoes, zoro: noZoro.duelo.posicoes }))

  const fechada = async (agora) => {
    const motivo = await motivoDoMontar(nami, agora, { tokenId: daNami, col: 4, row: 0 })
    console.log(`        depois da 1ª jogada da luta, a Nami monta de novo em (4, 0): ${motivo} (montagem ${agora.montagem})`)
    conferir('montar depois da 1ª jogada da luta = recusado (regra)', motivo === 'regra' && agora.montagem === false, JSON.stringify({ motivo, montagem: agora.montagem }))
  }
  // O andar segue do frame do Zoro, como sem a montagem (o `comecarDuelo` devolve o de quem aceitou).
  return { duelo: noZoro.duelo, fechada }
}

/**
 * Sem tempo por turno (12.15), quem cansou de esperar desiste. Zoro convida (o duelo acabado não o
 * deixou "ocupado"), a Nami aceita e o Zoro desiste no meio: os dois recebem o fim, a Nami vence.
 */
async function desistencia(salas) {
  const { conta_nami: nami, conta_zoro: zoro } = salas
  const duelo = await comecarDuelo(zoro, nami, 'conta_nami', 'pers_zoro', 'pers_nami')
  await zoro.mandar({ t: 'duelo.desistir', id: duelo.id })
  const fimPara = (sala) => doDuelo(sala, (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.fim !== null) || (m.t === 'duelo.recusado' && m.id === duelo.id), 'o fim por desistência')
  const [paraZoro, paraNami] = await Promise.all([fimPara(zoro), fimPara(nami)])
  const fimDe = (resposta) => (resposta.t === 'duelo.estado' ? resposta.duelo.fim : resposta)
  const venceuANami = (resposta) => resposta.t === 'duelo.estado' && resposta.duelo.fim.tipo === 'desistencia' && resposta.duelo.fim.vencedor === 'b'
  console.log(`        desistência: ${JSON.stringify(fimDe(paraNami))} (Lado B = ${paraNami.t === 'duelo.estado' ? paraNami.duelo.jogadores.b.nome : '?'})`)
  conferir('Zoro (Lado A) desiste no meio: os dois recebem o fim por desistência com a Nami (Lado B) vencendo', venceuANami(paraZoro) && venceuANami(paraNami), JSON.stringify({ zoro: fimDe(paraZoro), nami: fimDe(paraNami) }))
}

/**
 * Achado da revisão: 20 frames duelo.* tortos fazem o SERVIDOR fechar a única aba da Nami (e
 * bloquear a conta). Ela fica ausente na hora (o Zoro vê), então os 3 minutos dela começam e o
 * duelo não para para sempre. Fica por último: a Nami sai bloqueada por 5 minutos.
 */
async function fechadaPorViolacao(salas) {
  const { conta_nami: nami, conta_zoro: zoro } = salas
  const duelo = await comecarDuelo(nami, zoro, 'conta_zoro', 'pers_nami', 'pers_zoro')
  const fechou = new Promise((pronto) => nami.ws.addEventListener('close', (evento) => pronto(evento.code), { once: true }))
  // 'duelo.jogar' sem a jogada = fora do formato, uma violação cada; 20 = LIMITES.violacoesAteFechar.
  for (let vez = 0; vez < 20; vez += 1) nami.ws.send(JSON.stringify({ t: 'duelo.jogar', id: duelo.id }))
  const codigo = await Promise.race([fechou, esperarMs(ESPERA_MS).then(() => 'não fechou')])
  const ausente = await doDuelo(zoro, (m) => m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.jogadores.a.ausenteDesde !== null, 'a Nami ausente').catch(() => null)
  conferir(
    '20 duelo.* tortos: o servidor fecha a aba da Nami (1008) e o Zoro a vê ausente na hora (os 3 min dela começam)',
    codigo === 1008 && ausente !== null && ausente.duelo.fim === null,
    JSON.stringify({ codigo, jogadores: ausente?.duelo.jogadores ?? null }),
  )
}

/** Achado da auditoria da Arena: o duelo acabado vai ao histórico de lutas com o modo 'duelo' e o vencedor do fim (resumoDoDuelo). */
async function dueloNoHistorico(sala, duelo) {
  await mandarNaLuta(sala, { t: 'luta.historico', limite: 20 })
  const pagina = await doLuta(sala, (m) => m.t === 'luta.historico', 'a página do histórico')
  const achado = pagina.lista.find((item) => item.id === duelo.id)
  conferir(
    `histórico: o duelo ${duelo.id.slice(0, 13)} com modo 'duelo', vencedor ${duelo.fim.vencedor} e motivo ${duelo.fim.tipo}`,
    achado !== undefined && achado.modo === 'duelo' && achado.vencedor === duelo.fim.vencedor && achado.motivo === duelo.fim.tipo,
    JSON.stringify(achado ?? pagina.lista),
  )
}

/**
 * L6e (i2) do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6d"): o duelo com um encantado
 * pelo Worker de verdade, o que o `duelo.l6d.test.ts` prova pela regra sem o `wrangler dev`. A Nami joga a Yume das personas
 * (com o Encantar), o Zoro a Rosa; quem tiver a 1ª vez do lado do Zoro passa, a Nami encanta o Zoro e o duelo acaba na hora
 * com a vitória dela, porque ele luta agora pelo lado de quem pôs.
 */
async function aceiteDoEncanto() {
  const campanhaId = `fumaca-encanto-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const fixas = JSON.parse(readFileSync(new URL('./fumaca-encanto.json', import.meta.url), 'utf8'))
  const nami = { ...fixas.yume, id: 'pers_nami', tipo: 'jogador', dono: 'conta_nami' }
  const zoro = { ...fixas.rosa, id: 'pers_zoro', tipo: 'jogador', dono: 'conta_zoro' }
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, { ...pedidoDePublicar([nami, zoro]), sistema: SISTEMA_DO_DUELO })
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const salas = { conta_nami: await Sala.abrir(campanhaId, NAMI), conta_zoro: await Sala.abrir(campanhaId, ZORO) }
  try {
    await salas.conta_nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
    await salas.conta_zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
    await Promise.all([salas.conta_nami, salas.conta_zoro].map((sala) => doDuelo(sala, (m) => m.t === 'duelo.lista', 'a lista vazia')))
    let duelo = await comecarDuelo(salas.conta_nami, salas.conta_zoro, 'conta_zoro', 'pers_nami', 'pers_zoro')
    const doZoro = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'b').tokenId
    const jogar = async (contaId, jogada, oQue) => {
      const sala = salas[contaId]
      await sala.mandar({ t: 'duelo.jogar', id: duelo.id, jogada })
      const resposta = await doDuelo(sala, (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq + 1) || (m.t === 'duelo.recusado' && m.id === duelo.id), oQue)
      if (resposta.t === 'duelo.recusado') throw new Error(`${oQue} recusado: ${resposta.motivo}`)
      return resposta.duelo
    }
    const vez = () => ({ cartaId: duelo.turnos.vez, rodada: duelo.turnos.rodada })
    const daVez = () => duelo.turnos.cartas.find((carta) => carta.id === duelo.turnos.vez)
    if (daVez()?.tokenId === doZoro) duelo = await jogar('conta_zoro', { tipo: 'passar', seq: duelo.seq, vez: vez() }, 'o Zoro passar a vez')
    const pedido = { tipo: 'habilidade', cartaoId: fixas.encantarId, armaId: null, alvos: [{ tokenId: doZoro, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
    duelo = await jogar('conta_nami', { tipo: 'agir', seq: duelo.seq, vez: vez(), pedido }, 'o Encantar da Nami')
    const golpe = duelo.turnos.golpes?.[0]
    if (duelo.fim === null && golpe !== undefined) duelo = await jogar('conta_zoro', { tipo: 'reagir', seq: duelo.seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: doZoro } }, 'o Zoro não reagir')
    const selos = (duelo.turnos.selos ?? []).filter((selo) => selo.tokenId === doZoro).map((selo) => selo.nome)
    console.log(`        selos do Zoro: ${JSON.stringify(selos)}; fim: ${JSON.stringify(duelo.fim)}, seq ${duelo.seq}`)
    conferir('a Nami encanta o Zoro pelo Worker: o selo Encantado no Zoro e o duelo acaba com a vitória da Nami', selos.includes('Encantado') && duelo.fim?.tipo === 'vitoria' && duelo.fim.vencedor === 'a', JSON.stringify({ selos, fim: duelo.fim }))
  } finally {
    salas.conta_nami.fechar()
    salas.conta_zoro.fechar()
  }
}

/**
 * L6h (e) do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6g"; W1 do bloco 13): o Erguer no
 * duelo do site pelo Worker de verdade, com o "Entra no bando de quem ergueu" ligado (o padrão) e desligado. A Nami joga a
 * Yume Encantadora (a Lâmina Ilusória, alcance 12) e o Morvath Erguedor; o Zoro, o Recruta (40 de vida) e o Brakka. A Yume
 * derruba o Recruta, o Morvath o ergue, e o Recruta luta pela Nami com o Erguido; o duelo segue (o Brakka de pé). Ligado: o
 * Recruta entra na carta do bando do Morvath (`turnos.invocados` com `erguido`). Desligado: ninguém no bando, e o Recruta
 * joga pela carta própria; W1b: a vez dele é da conta da Nami (o Zoro recebe naoEDaConta). Fichas de fumaca-erguer.json
 * (das personas do laboratório).
 */
async function aceiteDoErguer() {
  const fixas = JSON.parse(readFileSync(new URL('./fumaca-erguer.json', import.meta.url), 'utf8'))
  for (const bando of [true, false]) await dueloDoErguer(fixas, bando)
  console.log(falhas === 0 ? 'ERGUER OK' : `${falhas} FALHA(S)`)
}

async function dueloDoErguer(fixas, bando) {
  const comBando = bando ? 'com o bando' : 'sem o bando'
  const campanhaId = `fumaca-erguer-${bando ? 'bando' : 'sem-bando'}-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE} (${comBando})`)
  const de = (ficha, id, dono) => ({ ...ficha, id, tipo: 'jogador', dono })
  const fichas = [de(fixas.yume, 'pers_yume', 'conta_nami'), de(bando ? fixas.morvath : fixas.morvathSemBando, 'pers_morvath', 'conta_nami'), de(fixas.recruta, 'pers_recruta', 'conta_zoro'), de(fixas.brakka, 'pers_brakka', 'conta_zoro')]
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, { ...pedidoDePublicar(fichas), sistema: SISTEMA_DO_DUELO })
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const salas = { conta_nami: await Sala.abrir(campanhaId, NAMI), conta_zoro: await Sala.abrir(campanhaId, ZORO) }
  try {
    await salas.conta_nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
    await salas.conta_zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
    await Promise.all([salas.conta_nami, salas.conta_zoro].map((sala) => doDuelo(sala, (m) => m.t === 'duelo.lista', 'a lista vazia')))
    let duelo = await comecarDuelo(salas.conta_nami, salas.conta_zoro, 'conta_zoro', ['pers_yume', 'pers_morvath'], ['pers_recruta', 'pers_brakka'])
    // A cópia da ficha no duelo ganha o id da vaga (treino_a1...): cada um pelo nome.
    const nomeDoToken = (tokenId) => duelo.lutadores.personagens.find((personagem) => personagem.id === vagaDoToken(duelo, tokenId).personagemId).nome
    const recrutaTok = duelo.lutadores.vagas.find((vaga) => nomeDoToken(vaga.tokenId) === 'Recruta').tokenId
    const contaDoToken = (tokenId) => duelo.jogadores[vagaDoToken(duelo, tokenId).lado].contaId
    const tentar = async (contaId, jogada, oQue) => {
      await salas[contaId].mandar({ t: 'duelo.jogar', id: duelo.id, jogada })
      return doDuelo(salas[contaId], (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq + 1) || (m.t === 'duelo.recusado' && m.id === duelo.id), oQue)
    }
    const jogar = async (contaId, jogada, oQue) => {
      const resposta = await tentar(contaId, jogada, oQue)
      if (resposta.t === 'duelo.recusado') throw new Error(`${oQue} recusado: ${resposta.motivo}${resposta.texto === undefined ? '' : ` (${resposta.texto})`}`)
      return resposta.duelo
    }
    const pendente = () => (duelo.turnos.golpes ?? []).flatMap((golpe) => golpe.alvos.filter((alvo) => alvo.danoFinal === undefined && alvo.podeReagir).map((alvo) => ({ golpe, alvo })))[0]
    const tecnica = (cartaoId) => ({ tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: recrutaTok, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} })
    let ergueu = false
    let agiuNaVez = null
    for (let jogadas = 0; !ergueu || pendente() !== undefined; jogadas += 1) {
      if (jogadas >= 40 || duelo.fim !== null) throw new Error(`o Erguer não saiu em ${jogadas} jogadas (fim ${JSON.stringify(duelo.fim)})`)
      const { turnos, seq } = duelo
      const reacao = pendente()
      if (reacao !== undefined) {
        duelo = await jogar(contaDoToken(reacao.alvo.tokenId), { tipo: 'reagir', seq, pedido: { tipo: 'naoReagir', golpeId: reacao.golpe.id, tokenId: reacao.alvo.tokenId } }, 'não reagir')
        continue
      }
      const carta = turnos.cartas.find((candidata) => candidata.id === turnos.vez)
      if (carta === undefined) throw new Error('duelo sem vez')
      const vez = { cartaId: carta.id, rodada: turnos.rodada }
      const chave = `${turnos.rodada}/${carta.id}`
      const quem = nomeDoToken(carta.tokenId)
      const caido = vidaDoToken(duelo, recrutaTok) <= 0
      const pedido = agiuNaVez === chave ? null : quem === 'Yume Encantadora' && !caido ? tecnica(fixas.laminaId) : quem === 'Morvath Erguedor' && caido ? tecnica(bando ? fixas.erguerId : fixas.erguerSemBandoId) : null
      if (pedido === null) {
        duelo = await jogar(contaDoToken(carta.tokenId), { tipo: 'passar', seq, vez }, `passar a vez de ${quem}`)
        continue
      }
      agiuNaVez = chave
      duelo = await jogar('conta_nami', { tipo: 'agir', seq, vez, pedido }, quem === 'Morvath Erguedor' ? `o Erguer do Morvath (${comBando})` : 'a Lâmina da Yume')
      if (quem === 'Morvath Erguedor') ergueu = true
    }
    const selos = (duelo.turnos.selos ?? []).filter((selo) => selo.tokenId === recrutaTok).map((selo) => selo.nome)
    const noBando = (duelo.turnos.invocados ?? []).filter((invocado) => invocado.erguido !== undefined).map((invocado) => invocado.tokenId)
    console.log(`        ${comBando}: selos do Recruta ${JSON.stringify(selos)}, vida ${vidaDoToken(duelo, recrutaTok)}, erguidos no bando ${JSON.stringify(noBando)}, fim ${JSON.stringify(duelo.fim)}`)
    conferir(`${comBando}: o Morvath ergue o Recruta pelo Worker (o Erguido, de pé, e o duelo segue com o Brakka)`, selos.includes('Erguido') && vidaDoToken(duelo, recrutaTok) > 0 && duelo.fim === null, JSON.stringify({ selos, fim: duelo.fim }))
    if (bando) {
      conferir('com o bando: o Recruta entra na carta do bando do Morvath', noBando.includes(recrutaTok), JSON.stringify(duelo.turnos.invocados))
      return
    }
    conferir('sem o bando: ninguém entra no bando', noBando.length === 0, JSON.stringify(duelo.turnos.invocados))
    // A vez própria do erguido: passa as outras até chegar a dele (no máximo 2 rodadas) e vê qual conta a joga.
    for (let jogadas = 0; duelo.turnos.cartas.find((carta) => carta.id === duelo.turnos.vez)?.tokenId !== recrutaTok; jogadas += 1) {
      if (jogadas >= 12 || duelo.fim !== null) throw new Error('a vez do Recruta erguido não chegou')
      const carta = duelo.turnos.cartas.find((candidata) => candidata.id === duelo.turnos.vez)
      duelo = await jogar(contaDoToken(carta.tokenId), { tipo: 'passar', seq: duelo.seq, vez: { cartaId: carta.id, rodada: duelo.turnos.rodada } }, 'passar até a vez do Recruta')
    }
    // W1b (decisão 17 do balanceador): a vez própria do erguido é da conta de quem ergueu. O Zoro tenta primeiro (no Worker
    // de antes ele a jogava, e a Nami recebia naoEDaConta); depois a Nami, sobre o mesmo seq.
    const passarORecruta = { tipo: 'passar', seq: duelo.seq, vez: { cartaId: duelo.turnos.vez, rodada: duelo.turnos.rodada } }
    const peloZoro = await tentar('conta_zoro', passarORecruta, 'o Zoro passar a vez do Recruta')
    const pelaNami = peloZoro.t === 'duelo.recusado' ? await tentar('conta_nami', passarORecruta, 'a Nami passar a vez do Recruta') : null
    const quemJoga = pelaNami?.t === 'duelo.estado' ? 'a Nami (quem ergueu)' : peloZoro.t === 'duelo.estado' ? 'o Zoro (o dono da ficha)' : 'ninguém'
    console.log(`        sem o bando: a vez própria do Recruta erguido é jogada por ${quemJoga}${peloZoro.t === 'duelo.recusado' ? ` (o Zoro: ${peloZoro.motivo})` : ''}`)
    conferir('sem o bando: a vez própria do Recruta erguido é da conta de quem ergueu (o Zoro recebe naoEDaConta, a Nami a passa)', peloZoro.t === 'duelo.recusado' && peloZoro.motivo === 'naoEDaConta' && pelaNami?.t === 'duelo.estado', JSON.stringify({ zoro: peloZoro.t === 'duelo.recusado' ? peloZoro.motivo : peloZoro.t, nami: pelaNami?.t ?? null }))
  } finally {
    salas.conta_nami.fechar()
    salas.conta_zoro.fechar()
  }
}

async function aceiteDoDuelo() {
  const campanhaId = `fumaca-duelo-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const nami = lutadoraDoDuelo('pers_nami', 'conta_nami', 300, 60, 80, { id: 'arma_bastao', nome: 'Bastão', dano: 20 })
  const zoro = lutadoraDoDuelo('pers_zoro', 'conta_zoro', 150, 30, 10, { id: 'arma_faca', nome: 'Faca', dano: 10 })
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, { ...pedidoDePublicar([nami, zoro]), sistema: SISTEMA_DO_DUELO })
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const salas = { conta_nami: await Sala.abrir(campanhaId, NAMI), conta_zoro: await Sala.abrir(campanhaId, ZORO) }
  try {
    await salas.conta_nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
    await salas.conta_zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
    await Promise.all([salas.conta_nami, salas.conta_zoro].map((sala) => doDuelo(sala, (m) => m.t === 'duelo.lista', 'a lista vazia')))
    const golpes = []
    let duelo = await comecarDuelo(salas.conta_nami, salas.conta_zoro, 'conta_zoro', 'pers_nami', 'pers_zoro')
    await vistasDoComeco(salas, duelo)
    const montagem = await montarNaLargada(salas, duelo)
    duelo = await andarNaGrade(salas, montagem.duelo)
    await montagem.fechada(duelo)
    let caiuEVoltou = false
    for (let jogadas = 0; duelo.fim === null; jogadas += 1) {
      if (jogadas >= 40) throw new Error('o duelo não acabou em 40 jogadas')
      duelo = await jogarUmaVez(salas, duelo, golpes)
      // Depois do primeiro golpe resolvido: cai e volta no meio do duelo.
      if (!caiuEVoltou && golpes.length === 1 && duelo.fim === null) {
        duelo = await caiEVolta(campanhaId, salas, duelo)
        caiuEVoltou = true
      }
    }
    const forjadoIgnorado = golpes.length > 0 && golpes.every((g) => g.servidor !== DANO_FORJADO && g.servidor > 0 && g.antes - g.depois === Math.min(g.antes, g.servidor))
    conferir(`dano forjado ignorado em ${golpes.length} golpes (pedido ${DANO_FORJADO}; aplicado o da ficha)`, forjadoIgnorado, JSON.stringify(golpes))
    const [primeiro] = golpes
    if (primeiro !== undefined) console.log(`        1º golpe: pedido ${primeiro.pedido}, o servidor aplicou ${primeiro.servidor} (vida ${primeiro.antes} -> ${primeiro.depois})`)
    const vencedor = duelo.fim.tipo === 'vitoria' ? `Lado ${duelo.fim.vencedor.toUpperCase()} (${duelo.jogadores[duelo.fim.vencedor].nome})` : JSON.stringify(duelo.fim)
    console.log(`        vencedor: ${vencedor}, na rodada ${duelo.turnos.rodada}, seq ${duelo.seq}`)
    conferir('o duelo acaba com vencedor (não por tempo): a Nami', duelo.fim.tipo === 'vitoria' && duelo.fim.vencedor === 'a', JSON.stringify(duelo.fim))
    await dueloNoHistorico(salas.conta_zoro, duelo)
    await desistencia(salas)
    await fechadaPorViolacao(salas)
  } finally {
    salas.conta_nami.fechar()
    salas.conta_zoro.fechar()
  }
  await armaSoNoCartao()
  console.log(falhas === 0 ? `DUELO OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

/**
 * W1 do bloco 13 (a pendência da B10d-Worker-duelo): a ficha publicada antes de 26/11 e não publicada de novo, com a arma
 * só no cartão da aba Armas e sem mochila. O Worker converte na leitura (`fichaDaLuta`): a cópia da ficha no duelo traz a
 * vaga equipada, e o Atacar por ela tira o dano do cartão mais a Força (Bastão 20 + 60 = 80), em vez de "A arma não está
 * equipada".
 */
async function armaSoNoCartao() {
  const campanhaId = `fumaca-arma-antiga-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const antiga = (id, dono, vida, forca, agilidade, arma) => ficha(id, dono, { recursos: { hp: vida, sp: 50 }, maximos: { hp: vida, sp: 50 }, atributos: { forca, agilidade }, abas: { armas: [{ id: arma.id, nome: arma.nome, campos: { dano: String(arma.dano) }, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [] }] } })
  const nami = antiga('pers_nami', 'conta_nami', 300, 60, 80, { id: 'arma_bastao', nome: 'Bastão', dano: 20 })
  const zoro = antiga('pers_zoro', 'conta_zoro', 150, 30, 10, { id: 'arma_faca', nome: 'Faca', dano: 10 })
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, { ...pedidoDePublicar([nami, zoro]), sistema: SISTEMA_DO_DUELO })
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const salas = { conta_nami: await Sala.abrir(campanhaId, NAMI), conta_zoro: await Sala.abrir(campanhaId, ZORO) }
  try {
    await salas.conta_nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
    await salas.conta_zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
    await Promise.all([salas.conta_nami, salas.conta_zoro].map((sala) => doDuelo(sala, (m) => m.t === 'duelo.lista', 'a lista vazia')))
    let duelo = await comecarDuelo(salas.conta_nami, salas.conta_zoro, 'conta_zoro', 'pers_nami', 'pers_zoro')
    const golpes = []
    for (let jogadas = 0; golpes.length === 0 || duelo.turnos.golpes?.length > 0; jogadas += 1) {
      if (jogadas >= 10 || duelo.fim !== null) break
      duelo = await jogarUmaVez(salas, duelo, golpes)
    }
    const daNami = golpes.find((golpe) => golpe.servidor === 80)
    console.log(`        a arma só no cartão: golpes ${JSON.stringify(golpes)}`)
    conferir('a ficha com a arma só no cartão (publicada antes de 26/11): o Worker a equipa na leitura e o Atacar sai com o dano da ficha', golpes.length > 0 && golpes.every((golpe) => golpe.servidor > 0 && golpe.antes - golpe.depois === Math.min(golpe.antes, golpe.servidor)), JSON.stringify({ golpes, daNami: daNami !== undefined }))
  } finally {
    salas.conta_nami.fechar()
    salas.conta_zoro.fechar()
  }
}

// ── Bordas do fechamento (rodada final do Lobby, 06/11/2026) ─────────────────

/** Nami e Zoro com outro e-mail cada, para a troca de e-mail de um dos lados do privado. */
function membrosCom(emailDaNami, emailDoZoro) {
  return {
    v: VERSAO,
    nomeDoMestre: 'Mestre',
    membros: [
      { contaId: 'conta_nami', email: emailDaNami, nome: 'Nami' },
      { contaId: 'conta_zoro', email: emailDoZoro, nome: 'Zoro' },
    ],
  }
}

/** O pedido de duelo de `sala` e a primeira resposta dele (convite ou recusa). */
async function convidarCom(sala, para, fichas) {
  await sala.mandar({ t: 'duelo.convidar', para, fichas })
  return doDuelo(sala, (m) => m.t === 'duelo.convite' || (m.t === 'duelo.recusado' && m.pedido === 'duelo.convidar'), `a resposta do convite de ${sala.email}`)
}

/**
 * O dono vem do DOC guardado (achado Tr5), nunca do pedido: a Nami não convida com a ficha do Zoro nem
 * com o NPC sem dono; e se o mestre passa a ficha dela ao Zoro depois do convite, o aceite fecha o
 * convite (`fichas`) em vez de começar o duelo com a ficha de outro dono.
 */
async function donoLidoDoDoc(s, base) {
  const comADoZoro = await convidarCom(s.nami, 'conta_zoro', ['pers_zoro'])
  conferir('a Nami convida com a ficha do Zoro = duelo.recusado (fichas)', comADoZoro.t === 'duelo.recusado' && comADoZoro.motivo === 'fichas', JSON.stringify(comADoZoro))
  const comONpc = await convidarCom(s.nami, 'conta_zoro', ['pers_npc'])
  conferir('a Nami convida com o NPC do mestre (sem dono) = duelo.recusado (fichas)', comONpc.t === 'duelo.recusado' && comONpc.motivo === 'fichas', JSON.stringify(comONpc))
  const inexistente = await convidarCom(s.nami, 'conta_zoro', ['pers_que_nao_existe'])
  conferir('ficha que não existe = duelo.recusado (fichas)', inexistente.t === 'duelo.recusado' && inexistente.motivo === 'fichas', JSON.stringify(inexistente))

  const convite = await convidarCom(s.nami, 'conta_zoro', ['pers_nami'])
  if (convite.t !== 'duelo.convite') throw new Error(`o convite certo foi recusado: ${convite.motivo}`)
  await doDuelo(s.zoro, (m) => m.t === 'duelo.convite' && m.convite.id === convite.convite.id, 'o convite no Zoro')
  await confirmar(s.mestre, [op('pers_nami', ['dono'], 'definir', base, 'cli_mestre', { valor: 'conta_zoro' })])
  await s.zoro.mandar({ t: 'duelo.aceitar', id: convite.convite.id, fichas: ['pers_zoro'] })
  const depois = await doDuelo(s.zoro, (m) => (m.t === 'duelo.fechado' || m.t === 'duelo.estado' || m.t === 'duelo.recusado') && (m.id === convite.convite.id || m.duelo?.id === convite.convite.id), 'o aceite depois da troca de dono')
  conferir(
    'o mestre passa a ficha da Nami ao Zoro depois do convite: o aceite fecha o convite (fichas), nenhum duelo começa',
    depois.t === 'duelo.fechado' && depois.motivo === 'fichas',
    JSON.stringify(depois),
  )
  // A ficha volta para a Nami (o resto do teste duela com ela).
  await confirmar(s.mestre, [op('pers_nami', ['dono'], 'definir', base + 1, 'cli_mestre', { valor: 'conta_nami' })])
}

/** A jogada `passar` de quem tem a vez, com o frame acolchoado por espaços (JSON válido) até `bytes`. */
function passarComTamanho(duelo, bytes) {
  const { tokenId, vez } = cartaDaVezNoDuelo(duelo)
  const lado = vagaDoToken(duelo, tokenId).lado
  const frame = JSON.stringify({ t: 'duelo.jogar', id: duelo.id, jogada: { tipo: 'passar', seq: duelo.seq, vez } })
  return { contaId: duelo.jogadores[lado].contaId, texto: frame + ' '.repeat(bytes - Buffer.byteLength(frame)) }
}

/**
 * O teto de 64 KiB do cliente para o DO (`LIMITES.frameBytes`): o frame de 64 KiB + 1 byte não é lido
 * (nem resposta nem estado novo, e o `seq` não anda); o de 64 KiB exatos, com a MESMA jogada, passa.
 */
async function tetoDoFrame(salas, duelo) {
  const acima = passarComTamanho(duelo, 64 * 1024 + 1)
  const sala = salas[acima.contaId]
  sala.recebidas.length = 0
  await esperarVez(sala.email)
  sala.ws.send(acima.texto)
  await esperarMs(2000)
  const andou = sala.recebidas.some((m) => typeof m.t === 'string' && m.t.startsWith('duelo.') && (m.duelo?.seq ?? -1) > duelo.seq)
  const respondeu = sala.recebidas.filter((m) => m.t === 'duelo.recusado')
  conferir(`frame de ${Buffer.byteLength(acima.texto)} bytes (64 KiB + 1): não é lido, o duelo não anda`, !andou && respondeu.length === 0, JSON.stringify(sala.recebidas.map((m) => m.t)))
  const noTeto = passarComTamanho(duelo, 64 * 1024)
  await esperarVez(sala.email)
  sala.ws.send(noTeto.texto)
  const resposta = await doDuelo(sala, (m) => (m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.seq === duelo.seq + 1) || (m.t === 'duelo.recusado' && m.id === duelo.id), 'o estado depois do frame de 64 KiB')
  conferir(`frame de ${Buffer.byteLength(noTeto.texto)} bytes (64 KiB exatos) com a mesma jogada: aceito (seq ${duelo.seq} -> ${duelo.seq + 1})`, resposta.t === 'duelo.estado', JSON.stringify(resposta.t === 'duelo.estado' ? resposta.duelo.seq : resposta))
  return resposta.t === 'duelo.estado' ? resposta.duelo : duelo
}

/** Todo `duelo.*` que chegou às duas contas: sem o dono, sem a nota do mestre (as fichas vão projetadas). */
function estadoNoFioSemDono(salas) {
  const frames = Object.values(salas).flatMap((sala) => sala.todas.filter((texto) => texto.startsWith('{"t":"duelo.estado"') || texto.startsWith('{"t":"duelo.lista"')))
  const comDono = frames.filter((texto) => texto.includes('"dono"'))
  const comNota = frames.filter((texto) => texto.includes('notaDoMestre') || texto.includes('nunca vê'))
  conferir(`${frames.length} frames duelo.estado/duelo.lista: nenhum com "dono" nem a nota do mestre`, frames.length > 0 && comDono.length === 0 && comNota.length === 0, `comDono=${comDono.length} comNota=${comNota.length}`)
}

const XSS_DO_CHAT = '<img src=x onerror="alert(1)"> & <script>alert(2)</script>'
const XSS_DO_MURAL = '<svg onload=alert(3)></svg> "aspas" \'simples\''

/** O texto com HTML chega igual a quem lê: o servidor não escapa, não apaga, não muda (quem mostra nunca interpreta). */
async function htmlLiteral(s) {
  await s.nami.mandar({ t: 'chat.enviar', canal: 'sala', texto: XSS_DO_CHAT, idDoCliente: 'c_xss' })
  const ok = await okDe(s.nami, 'c_xss')
  const noZoro = await msgNoCanal(s.zoro, ok.msg?.id, (canal) => canal === 'sala')
  conferir('chat: o texto com <img onerror> e <script> chega ao Zoro literal, byte a byte', ok.t === 'chat.ok' && noZoro.msg.texto === XSS_DO_CHAT, JSON.stringify(noZoro.msg?.texto))
  await s.mestre.mandar({ t: 'mural.postar', texto: XSS_DO_MURAL, imagem: null, idDoCliente: 'n_xss' })
  const postada = await doMural(s.mestre, (m) => (m.t === 'mural.ok' || m.t === 'mural.recusado') && m.idDoCliente === 'n_xss', 'o mural.ok do HTML')
  const naNami = await doMural(s.nami, (m) => m.t === 'mural.noticia' && m.noticia.id === postada.noticia?.id, 'a notícia com HTML na Nami')
  conferir('mural: a notícia com <svg onload> e aspas chega à Nami literal', postada.t === 'mural.ok' && naNami.noticia.texto === XSS_DO_MURAL, JSON.stringify(naNami.noticia?.texto))
}

/**
 * O privado é do par COM os dois e-mails de agora (chat.ts, `DA_CONVERSA`): o chat.ts já tem o lado da
 * Nami (`trocaDeEmailNaoAbrePrivado`); aqui o do Zoro. O mestre põe o e-mail do Zoro numa conta dele:
 * quem entra com ela é a conta_zoro, mas não lê o privado Nami<->Zoro; o e-mail volta e o Zoro lê.
 */
async function privadoPresoAoEmailDoZoro(campanhaId, s) {
  const marcador = `dm-zoro-${randomBytes(4).toString('hex')}`
  await s.nami.mandar({ t: 'chat.enviar', canal: { dm: 'conta_zoro' }, texto: marcador, idDoCliente: 'c_dm_zoro' })
  await okDe(s.nami, 'c_dm_zoro')
  const trocou = await doApp('POST', `/api/c/${campanhaId}/membros`, membrosCom(NAMI, MESTRE_ALT))
  const alt = await Sala.abrir(campanhaId, MESTRE_ALT)
  let lista
  try {
    await alt.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_alt_zoro' })
    await alt.esperar((m) => m.t === 'estado', 'o estado da conta trocada')
    await alt.mandar({ t: 'chat.antes', canal: { dm: 'conta_nami' }, antesDeId: null, limite: 50 })
    lista = await alt.esperar((m) => m.t === 'chat.lista', 'o privado com a Nami pela conta trocada')
  } finally {
    alt.fechar()
  }
  const vazou = alt.todas.some((texto) => texto.includes(marcador))
  conferir('o mestre troca o e-mail do ZORO por outra conta dele: o privado Nami<->Zoro não aparece para ela', trocou.status === 200 && !vazou && lista.lista.length === 0, `membros=${trocou.status} vazou=${vazou} lista=${lista.lista.length}`)
  const voltou = await doApp('POST', `/api/c/${campanhaId}/membros`, membrosCom(NAMI, ZORO))
  const zoro = await Sala.abrir(campanhaId, ZORO)
  try {
    await zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro_volta' })
    await zoro.esperar((m) => m.t === 'estado', 'o estado do Zoro de volta')
    await zoro.mandar({ t: 'chat.antes', canal: { dm: 'conta_nami' }, antesDeId: null, limite: 50 })
    const deVolta = await zoro.esperar((m) => m.t === 'chat.lista', 'o privado do Zoro de volta')
    conferir('o e-mail volta para o Zoro: ele lê o privado com a Nami de novo', voltou.status === 200 && deVolta.lista.some((m) => m.texto === marcador), JSON.stringify(deVolta.lista.map((m) => m.texto)))
  } finally {
    zoro.fechar()
  }
}

async function publicarAsBordas(campanhaId) {
  const nami = lutadoraDoDuelo('pers_nami', 'conta_nami', 300, 60, 80, { id: 'arma_bastao', nome: 'Bastão', dano: 20 })
  const zoro = lutadoraDoDuelo('pers_zoro', 'conta_zoro', 150, 30, 10, { id: 'arma_faca', nome: 'Faca', dano: 10 })
  const npc = lutadoraDoDuelo('pers_npc', undefined, 200, 40, 40, { id: 'arma_sabre', nome: 'Sabre', dano: 15 })
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, { ...pedidoDePublicar([nami, zoro, { ...npc, tipo: 'npc' }]), sistema: SISTEMA_DO_DUELO })
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  return publicada.corpo.rev
}

async function aceiteDasBordas() {
  const campanhaId = `fumaca-bordas-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const rev = await publicarAsBordas(campanhaId)
  const s = await abrirOs3(campanhaId)
  try {
    await Promise.all([s.nami, s.zoro].map((sala) => doDuelo(sala, (m) => m.t === 'duelo.lista', 'a lista vazia')))
    await donoLidoDoDoc(s, rev)
    const salas = { conta_nami: s.nami, conta_zoro: s.zoro }
    const duelo = await comecarDuelo(s.nami, s.zoro, 'conta_zoro', 'pers_nami', 'pers_zoro')
    await tetoDoFrame(salas, duelo)
    estadoNoFioSemDono(salas)
    await htmlLiteral(s)
    await privadoPresoAoEmailDoZoro(campanhaId, s)
  } finally {
    for (const sala of Object.values(s)) sala.fechar()
  }
  console.log(falhas === 0 ? `BORDAS OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

/**
 * 12.15 pelo DO de verdade (demora ~3 min e meio): a Nami fecha a única aba no meio do duelo e não
 * volta; o alarme do DO dá a vitória ao Zoro por ausência depois dos 3 minutos, não antes.
 */
async function aceiteDaAusencia() {
  const campanhaId = `fumaca-ausencia-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE} (espera ~3,5 min)`)
  await publicarAsBordas(campanhaId)
  const nami = await Sala.abrir(campanhaId, NAMI)
  const zoro = await Sala.abrir(campanhaId, ZORO)
  try {
    await nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
    await zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
    await Promise.all([nami, zoro].map((sala) => doDuelo(sala, (m) => m.t === 'duelo.lista', 'a lista vazia')))
    const duelo = await comecarDuelo(nami, zoro, 'conta_zoro', 'pers_nami', 'pers_zoro')
    nami.fechar()
    const caiu = await doDuelo(zoro, (m) => m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.jogadores.a.ausenteDesde !== null, 'a Nami ausente')
    const desde = caiu.duelo.jogadores.a.ausenteDesde
    await esperarMs(150_000)
    const cedo = zoro.recebidas.find((m) => m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.fim !== null)
    conferir('aos 2 min e meio de ausência o duelo ainda não acabou', cedo === undefined, JSON.stringify(cedo?.duelo.fim))
    const limite = Date.now() + 75_000
    let fim
    while (fim === undefined && Date.now() < limite) {
      fim = zoro.recebidas.find((m) => m.t === 'duelo.estado' && m.duelo.id === duelo.id && m.duelo.fim !== null)
      if (fim === undefined) await esperarMs(1000)
    }
    const quando = Date.now()
    conferir(
      'passados os 3 min sem a Nami voltar: o Zoro vence por ausência (fim ausencia, vencedor b)',
      fim !== undefined && fim.duelo.fim.tipo === 'ausencia' && fim.duelo.fim.vencedor === 'b',
      JSON.stringify(fim?.duelo.fim ?? 'não acabou'),
    )
    console.log(`        ausente desde ${desde}; fim visto ${Math.round((quando - desde) / 1000)} s depois (prazo 180 s)`)
  } finally {
    nami.fechar()
    zoro.fechar()
  }
  console.log(falhas === 0 ? `AUSENCIA OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Luta de N lados (Arena multijogador F4) ──────────────────────────────────

/** 17 contas falsas (j01..j17), cada uma com uma ficha dela na mesa (a j17 luta contra o mestre como Judge). */
const LUTADORES = Array.from({ length: 17 }, (_, indice) => {
  const n = String(indice + 1).padStart(2, '0')
  return { contaId: `conta_j${n}`, email: `j${n}@example.com`, nome: `Lutador ${n}`, ficha: `pers_j${n}` }
})
const lutador = (n) => LUTADORES[n - 1]
const CONTA_DO_MESTRE_NA_LUTA = 'mestre'
/** As fichas fortes: o lado delas tem de vencer (j01 e j02 no 2 contra 2, j05 no todos contra todos). */
const FORTES = new Set([1, 2, 5])
/** A ausência de verdade (12.15): 3 min, com folga para o alarme. */
const AUSENCIA_MS = 180_000

/** A j17, contra o Judge: vida para durar até o robô assumir (o golpe do mestre antes de sair não a derruba). */
const RESISTENTE = 17
/**
 * Os ajustes do mestre como Judge (versão 2 de `lib/treino/juiz.ts`): a cópia da ficha de um colega (a do j01) com
 * a vida trocada por cima da base. No lado a só o Judge do mestre; no lado b, a j17.
 */
const VIDA_DO_JUIZ = 200
const AJUSTES_DO_JUIZ = { versao: 2, baseFichaId: lutador(1).ficha, hp: VIDA_DO_JUIZ, sp: null, escudo: null, reage: 'd20', atributos: {}, tecnicas: [], salvoEm: 0 }

function fichaDoLutador(n) {
  const { contaId, ficha } = lutador(n)
  if (n === RESISTENTE) return lutadoraDoDuelo(ficha, contaId, 300, 60, 80, { id: `arma_j${n}`, nome: 'Bastão', dano: 20 })
  return FORTES.has(n)
    ? lutadoraDoDuelo(ficha, contaId, 120, 60, 80, { id: `arma_j${n}`, nome: 'Bastão', dano: 20 })
    : lutadoraDoDuelo(ficha, contaId, 40, 30, 10, { id: `arma_j${n}`, nome: 'Faca', dano: 10 })
}

const doLuta = (sala, criterio, descricao) => sala.esperar((m) => typeof m.t === 'string' && m.t.startsWith('luta.') && criterio(m), descricao)

/** O maior frame que a fumaça mandou ao DO (o teto de 64 KiB é deste lado) e as latências de cada jogada aceita. */
const medidas = { maiorEnviado: 0, latencias: [] }

/**
 * As linhas que o DO da campanha gravou desde que acordou (`rowsWritten` de cada `exec`, índices incluídos), pela
 * porta de dev (`GET /dev/linhas/<campanha>`, `Campanha.linhasGravadas`). A diferença entre duas leituras é quanto
 * o que aconteceu no meio custou na cota do dia (plano da Arena, Riscos).
 */
async function linhasGravadas(campanhaId) {
  const resposta = await pedir('GET', `/dev/linhas/${encodeURIComponent(campanhaId)}`, MESTRE, 'site')
  if (resposta.status !== 200 || typeof resposta.corpo.linhas !== 'number') throw new Error(`linhas do DO: ${resposta.status} ${JSON.stringify(resposta.corpo)}`)
  return resposta.corpo.linhas
}

/** O limite de linhas gravadas por dia do plano grátis dos DO com SQLite, e a fatia dele que o plano da Arena reserva. */
const LINHAS_POR_DIA = 100_000
const LINHAS_DA_ARENA_POR_DIA = 62_500

async function mandarNaLuta(sala, frame) {
  medidas.maiorEnviado = Math.max(medidas.maiorEnviado, Buffer.byteLength(JSON.stringify(frame)))
  await sala.mandar(frame)
}

/** O maior `luta.estado` que chegou a qualquer socket (o DO não tem teto na saída). */
function maiorEstadoRecebido(salas) {
  let maior = 0
  for (const sala of salas) for (const texto of sala.todas) if (texto.startsWith('{"t":"luta.estado"')) maior = Math.max(maior, Buffer.byteLength(texto))
  return maior
}

/** Cada conta abre o socket, manda o `ola` e o `luta.lista` (o site novo: só assim recebe o que a luta difunde). */
async function abrirNaLuta(campanhaId, emails) {
  const salas = await Promise.all(
    emails.map(async ({ contaId, email }) => {
      const sala = await Sala.abrir(campanhaId, email)
      await sala.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: `cli_${contaId}` })
      await mandarNaLuta(sala, { t: 'luta.lista' })
      await doLuta(sala, (m) => m.t === 'luta.lista', 'a lista das lutas')
      return [contaId, sala]
    }),
  )
  return Object.fromEntries(salas)
}

function vagaNaLuta(luta, tokenId) {
  const vaga = luta.lutadores.vagas.find((candidata) => candidata.tokenId === tokenId)
  if (vaga === undefined) throw new Error(`token ${tokenId} sem vaga`)
  return vaga
}

function copiaNaLuta(luta, vaga) {
  return luta.lutadores.personagens.find((p) => p.id === vaga.personagemId)
}

const vidaNaLuta = (luta, tokenId) => copiaNaLuta(luta, vagaNaLuta(luta, tokenId)).recursos.hp

/**
 * A próxima jogada, como jogadores bem simples (o do duelo, com N lados): golpe esperando reação =
 * "não reagir", pela conta da ficha atingida; na vez, Atacar o primeiro inimigo de pé pedindo
 * DANO_FORJADO; depois do Atacar, ou com a ficha da vez caída, passar.
 */
function proximaJogadaNaLuta(luta) {
  const { turnos, seq } = luta
  for (const golpe of turnos.golpes ?? []) {
    for (const alvo of golpe.alvos) {
      if (alvo.danoFinal !== undefined || !alvo.podeReagir) continue
      const jogada = { tipo: 'reagir', seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: alvo.tokenId } }
      return { contaId: vagaNaLuta(luta, alvo.tokenId).contaId, golpe: { tokenId: alvo.tokenId }, jogada }
    }
  }
  const carta = turnos.cartas.find((candidata) => candidata.id === turnos.vez)
  if (carta === undefined) throw new Error('luta sem vez')
  const vez = { cartaId: carta.id, rodada: turnos.rodada }
  const minha = vagaNaLuta(luta, carta.tokenId)
  const passar = { contaId: minha.contaId, jogada: { tipo: 'passar', seq, vez } }
  if ((turnos.gastos?.[carta.id]?.simples ?? 0) > 0 || vidaNaLuta(luta, carta.tokenId) <= 0) return passar
  const alvo = luta.lutadores.vagas.find((vaga) => vaga.lado !== minha.lado && vaga.fora !== true && vidaNaLuta(luta, vaga.tokenId) > 0)
  if (alvo === undefined) return passar
  const pedido = { tipo: 'atacar', armaId: armaEquipadaDe(copiaNaLuta(luta, minha)), alvos: [{ tokenId: alvo.tokenId, dano: DANO_FORJADO }], surpresa: false, perfurante: false }
  return { contaId: minha.contaId, jogada: { tipo: 'agir', seq, vez, pedido } }
}

/** Manda `jogada` por `sala` e devolve o estado novo (seq maior) ou a recusa. */
async function jogadaNaLuta(sala, luta, jogada) {
  await mandarNaLuta(sala, { t: 'luta.jogar', id: luta.id, jogada })
  const inicio = Date.now()
  const resposta = await doLuta(sala, (m) => (m.t === 'luta.estado' && m.luta.id === luta.id && m.luta.seq > luta.seq) || (m.t === 'luta.recusado' && m.id === luta.id), `a resposta de ${jogada.tipo} de ${sala.email}`)
  if (resposta.t === 'luta.estado') medidas.latencias.push(Date.now() - inicio)
  return resposta
}

async function jogarUmaVezNaLuta(salas, luta) {
  const { contaId, jogada, golpe } = proximaJogadaNaLuta(luta)
  const resposta = await jogadaNaLuta(salas[contaId], luta, jogada)
  if (resposta.t === 'luta.recusado') throw new Error(`${jogada.tipo} de ${contaId} recusado: ${resposta.motivo}`)
  return { luta: resposta.luta, golpe }
}

/**
 * `criador` cria a sala de espera; os outros aceitam (com a ficha deles, ou sem nada quem arbitra ou assiste; o mestre
 * como Judge com os `ajustesDoAceite` dele); `criador` começa.
 */
async function lutaComecada(salas, criador, corpo, ajustesDoAceite = {}) {
  await mandarNaLuta(salas[criador], { t: 'luta.criar', ...corpo })
  const criada = await doLuta(salas[criador], (m) => m.t === 'luta.espera' || m.t === 'luta.recusado', 'a sala de espera')
  if (criada.t !== 'luta.espera') throw new Error(`criar recusado: ${criada.motivo}`)
  const { id } = criada.espera
  for (const convidado of corpo.convidados) {
    if (convidado.contaId === criador) continue
    const sala = salas[convidado.contaId]
    const fichas = convidado.papel === 'jogador' ? [LUTADORES.find((l) => l.contaId === convidado.contaId).ficha] : []
    const ajustes = ajustesDoAceite[convidado.contaId]
    await mandarNaLuta(sala, { t: 'luta.aceitar', id, lado: null, fichas, ...(ajustes === undefined ? {} : { ajustes }) })
    const aceito = await doLuta(
      sala,
      (m) => (m.t === 'luta.espera' && m.espera.id === id && m.espera.contas.some((c) => c.contaId === convidado.contaId && c.aceitou)) || (m.t === 'luta.recusado' && m.id === id),
      `o aceite de ${convidado.contaId}`,
    )
    if (aceito.t !== 'luta.espera') throw new Error(`aceitar de ${convidado.contaId} recusado: ${aceito.motivo}`)
  }
  await mandarNaLuta(salas[criador], { t: 'luta.comecar', id })
  const comeco = await doLuta(salas[criador], (m) => (m.t === 'luta.estado' && m.luta.id === id) || (m.t === 'luta.recusado' && m.id === id), 'a luta começar')
  if (comeco.t !== 'luta.estado') throw new Error(`comecar recusado: ${comeco.motivo}`)
  return comeco.luta
}

const jogadorNoLado = (n, lado) => ({ contaId: lutador(n).contaId, papel: 'jogador', lado })

/** 13 contas no criar: recusado `cheia` (12 é o teto, somando quem joga, arbitra e assiste). */
async function trezeNoCriar(salas) {
  const convidados = [13, 14, 15, 16, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => jogadorNoLado(n, i === 0 ? 'a' : 'b'))
  await mandarNaLuta(salas[lutador(13).contaId], { t: 'luta.criar', modo: 'times', lados: ['a', 'b'], convidados, fichas: [lutador(13).ficha] })
  const resposta = await doLuta(salas[lutador(13).contaId], (m) => m.t === 'luta.recusado' || m.t === 'luta.espera', 'a resposta do criar com 13')
  conferir('criar com 13 contas = recusado cheia', resposta.t === 'luta.recusado' && resposta.motivo === 'cheia', JSON.stringify(resposta))
}

/** Todos contra todos com j10, j11 e j12; j12 fecha a única aba. A luta segue até os 3 min (o fim é conferido em `ausenciaTermina`). */
async function ausenciaComeca(salas) {
  const convidados = [jogadorNoLado(10, 'a'), jogadorNoLado(11, 'b'), jogadorNoLado(12, 'c')]
  const luta = await lutaComecada(salas, lutador(10).contaId, { modo: 'todos', lados: ['a', 'b', 'c'], convidados, fichas: [lutador(10).ficha] })
  salas[lutador(12).contaId].fechar()
  const vigia = salas[lutador(10).contaId]
  const caiu = await doLuta(vigia, (m) => m.t === 'luta.estado' && m.luta.id === luta.id && m.luta.participantes.some((p) => p.contaId === lutador(12).contaId && p.ausenteDesde !== null), 'o j12 ausente')
  const desde = caiu.luta.participantes.find((p) => p.contaId === lutador(12).contaId).ausenteDesde
  conferir('j12 fecha a única aba: j10 vê ausente na hora, a luta segue', caiu.luta.fim === null, JSON.stringify(caiu.luta.fim))
  return { luta, desde }
}

async function ausenciaTermina(salas, { luta, desde }) {
  const vigia = salas[lutador(10).contaId]
  const falta = desde + AUSENCIA_MS - Date.now()
  if (falta > 0) {
    console.log(`        esperando ${Math.round(falta / 1000)} s para os 3 min do j12...`)
    await esperarMs(falta - 20_000)
    const cedo = vigia.recebidas.find((m) => m.t === 'luta.estado' && m.luta.id === luta.id && m.luta.lutadores.vagas.some((v) => v.contaId === lutador(12).contaId && v.fora === true))
    conferir('20 s antes dos 3 min o j12 ainda está na ordem', cedo === undefined)
  }
  const saiu = await new Promise((pronto) => {
    const limite = Date.now() + 60_000
    const olhar = () => {
      const achou = vigia.recebidas.find((m) => m.t === 'luta.estado' && m.luta.id === luta.id && m.luta.lutadores.vagas.some((v) => v.contaId === lutador(12).contaId && v.fora === true))
      if (achou !== undefined || Date.now() > limite) pronto(achou)
      else setTimeout(olhar, 1000)
    }
    olhar()
  })
  const fichasDoJ12 = saiu?.luta.lutadores.vagas.filter((v) => v.contaId === lutador(12).contaId) ?? []
  const naOrdem = saiu?.luta.turnos.cartas.some((carta) => fichasDoJ12.some((v) => v.tokenId === carta.tokenId)) ?? true
  conferir(
    'passados os 3 min sem o j12 voltar: as fichas dele saem da ordem (fora) e a luta segue entre j10 e j11 (sem fim)',
    saiu !== undefined && fichasDoJ12.every((v) => v.fora === true) && !naOrdem && saiu.luta.fim === null,
    JSON.stringify(saiu === undefined ? 'não saiu' : { fim: saiu.luta.fim, naOrdem }),
  )
  if (saiu !== undefined) console.log(`        j12 ausente desde ${desde}; fora visto ${Math.round((Date.now() - desde) / 1000)} s depois (prazo 180 s)`)
}

/** O estado da luta `seq` que `sala` recebeu (de qualquer ordem na fila). */
const estadoNoSeq = (sala, luta, seq, descricao) => doLuta(sala, (m) => m.t === 'luta.estado' && m.luta.id === luta.id && m.luta.seq === seq, descricao)

/** Na 1ª vez da luta: o colega de time manda a jogada da ficha do outro = naoEDaConta. */
async function colegaNaoJoga(salas, luta) {
  const { contaId, jogada } = proximaJogadaNaLuta(luta)
  const meu = luta.lutadores.vagas.find((vaga) => vaga.contaId === contaId)
  const colega = luta.lutadores.vagas.find((vaga) => vaga.lado === meu.lado && vaga.contaId !== contaId)
  const resposta = await jogadaNaLuta(salas[colega.contaId], luta, jogada)
  conferir(`colega de time (${colega.contaId}) joga a ficha de ${contaId} = naoEDaConta`, resposta.t === 'luta.recusado' && resposta.motivo === 'naoEDaConta', JSON.stringify(resposta.t === 'luta.recusado' ? resposta : resposta.t))
}

/** O espectador: a jogada dele = naoJoga; o estado dele vem como quem assiste, sem combate, contra-ataques nem lembretes de ninguém. */
async function espectadorNaoJoga(salas, luta, espectador) {
  const sala = salas[espectador]
  const visto = await estadoNoSeq(sala, luta, luta.seq, 'o estado no espectador')
  const { turnos } = visto.luta
  conferir(
    'espectador recebe a luta como quem assiste: sem combate, contras nem lembretes da marca',
    visto.luta.olhar === 'assistindo' && !('combate' in turnos) && !('contras' in turnos) && !('lembretesDaMarca' in turnos),
    JSON.stringify({ olhar: visto.luta.olhar, chaves: Object.keys(turnos) }),
  )
  const carta = turnos.cartas.find((candidata) => candidata.id === turnos.vez)
  const resposta = await jogadaNaLuta(sala, luta, { tipo: 'passar', seq: luta.seq, vez: { cartaId: carta.id, rodada: turnos.rodada } })
  conferir('espectador joga = naoJoga', resposta.t === 'luta.recusado' && resposta.motivo === 'naoJoga', JSON.stringify(resposta.t === 'luta.recusado' ? resposta : resposta.t))
}

/** Depois do 1º golpe resolvido: o árbitro desfaz; as 6 contas recebem seq+1, a vida volta e a linha fica riscada. */
async function desfazerDoArbitro(salas, luta, golpe, antes, contas) {
  await mandarNaLuta(salas[CONTA_DO_MESTRE_NA_LUTA], { t: 'luta.arbitrar', id: luta.id, pedido: { tipo: 'desfazer', seq: luta.seq } })
  const vistos = await Promise.all(contas.map((contaId) => estadoNoSeq(salas[contaId], luta, luta.seq + 1, `o desfazer em ${contaId}`)))
  const doArbitro = vistos[contas.indexOf(CONTA_DO_MESTRE_NA_LUTA)].luta
  const riscada = doArbitro.registro.some((linha) => linha.desfeita !== undefined)
  conferir(
    `desfazer do árbitro chega às ${contas.length} contas (seq ${luta.seq + 1}), a vida volta (${vidaNaLuta(luta, golpe.tokenId)} -> ${vidaNaLuta(doArbitro, golpe.tokenId)}) e a linha fica riscada`,
    vistos.length === contas.length && vidaNaLuta(doArbitro, golpe.tokenId) === antes && riscada,
    JSON.stringify({ vida: vidaNaLuta(doArbitro, golpe.tokenId), antes, riscada }),
  )
  return doArbitro
}

/** `medir` (`{ campanhaId, linhas: [] }`): as linhas que cada jogada gravou no DO, lidas antes e depois dela. */
async function lutaAteOFim(salas, luta, rotulo, aoResolverOPrimeiro = async (atual) => atual, medir = null) {
  let atual = luta
  let primeiro = true
  for (let jogadas = 0; atual.fim === null; jogadas += 1) {
    if (jogadas >= 150) throw new Error(`${rotulo}: não acabou em 150 jogadas`)
    const antes = atual
    const linhasAntes = medir === null ? 0 : await linhasGravadas(medir.campanhaId)
    const feita = await jogarUmaVezNaLuta(salas, atual)
    if (medir !== null) medir.linhas.push((await linhasGravadas(medir.campanhaId)) - linhasAntes)
    atual = feita.luta
    if (primeiro && feita.golpe !== undefined && atual.fim === null) {
      primeiro = false
      atual = await aoResolverOPrimeiro(atual, feita.golpe, vidaNaLuta(antes, feita.golpe.tokenId))
    }
  }
  return atual
}

/** O árbitro manda `tipo` (pausar ou retomar) sobre `luta`; devolve o estado novo que cada uma das `contas` recebeu. */
async function pedidoDoArbitro(salas, luta, tipo, contas) {
  await mandarNaLuta(salas[CONTA_DO_MESTRE_NA_LUTA], { t: 'luta.arbitrar', id: luta.id, pedido: { tipo, seq: luta.seq } })
  return Promise.all(contas.map((contaId) => estadoNoSeq(salas[contaId], luta, luta.seq + 1, `o ${tipo} em ${contaId}`)))
}

/**
 * Depois do desfazer (plano §3): o árbitro pausa e as contas veem a luta pausada; a jogada da vez volta `pausada` e
 * a luta não anda; o árbitro retoma e a mesma jogada, no seq novo, vale. Os dois ficam nos marcos.
 */
async function pausarERetomar(salas, luta, contas) {
  const pausadas = await pedidoDoArbitro(salas, luta, 'pausar', contas)
  const pausada = pausadas[contas.indexOf(CONTA_DO_MESTRE_NA_LUTA)].luta
  const { contaId, jogada } = proximaJogadaNaLuta(pausada)
  const naPausa = await jogadaNaLuta(salas[contaId], pausada, jogada)
  conferir(
    `árbitro pausa: as ${contas.length} contas veem pausada (seq ${pausada.seq}) e a jogada de ${contaId} na pausa = pausada`,
    pausadas.every((visto) => visto.luta.pausada === true) && naPausa.t === 'luta.recusado' && naPausa.motivo === 'pausada',
    JSON.stringify({ pausadas: pausadas.map((visto) => visto.luta.pausada === true), naPausa: naPausa.t === 'luta.recusado' ? naPausa.motivo : naPausa.t }),
  )
  const retomadas = await pedidoDoArbitro(salas, pausada, 'retomar', contas)
  const retomada = retomadas[contas.indexOf(CONTA_DO_MESTRE_NA_LUTA)].luta
  const depois = await jogadaNaLuta(salas[contaId], retomada, { ...jogada, seq: retomada.seq })
  const marcos = (retomada.marcos ?? []).map((marco) => marco.tipo)
  conferir(
    'árbitro retoma: ninguém mais vê pausada, os marcos têm pausar e retomar, e a mesma jogada no seq novo vale',
    retomadas.every((visto) => visto.luta.pausada !== true) && marcos.includes('pausar') && marcos.includes('retomar') && depois.t === 'luta.estado',
    JSON.stringify({ marcos, depois: depois.t === 'luta.recusado' ? depois.motivo : depois.t }),
  )
  if (depois.t !== 'luta.estado') throw new Error(`jogada depois do retomar recusada: ${depois.motivo}`)
  return depois.luta
}

/**
 * 2 contra 2 (j01+j02 x j03+j04), o mestre árbitro e o j08 assistindo, até o fim; depois o histórico. Mede a cota:
 * as linhas que a luta inteira gravou no DO (do criar ao fim) e as de cada jogada.
 */
async function doisContraDois(salas, campanhaId) {
  const convidados = [jogadorNoLado(1, 'a'), jogadorNoLado(2, 'a'), jogadorNoLado(3, 'b'), jogadorNoLado(4, 'b'), { contaId: CONTA_DO_MESTRE_NA_LUTA, papel: 'arbitro', lado: null }, { contaId: lutador(8).contaId, papel: 'espectador', lado: null }]
  const contas = convidados.map((c) => c.contaId)
  const linhasAntes = await linhasGravadas(campanhaId)
  const luta = await lutaComecada(salas, lutador(1).contaId, { modo: 'times', lados: ['a', 'b'], convidados, fichas: [lutador(1).ficha] })
  conferir('2 contra 2 começa com 4 fichas, 6 contas e a vaga levando a conta', luta.lutadores.vagas.length === 4 && luta.participantes.length === 6 && luta.lutadores.vagas.every((v) => typeof v.contaId === 'string'), JSON.stringify(luta.lutadores.vagas))
  await colegaNaoJoga(salas, luta)
  await espectadorNaoJoga(salas, luta, lutador(8).contaId)
  const medir = { campanhaId, linhas: [] }
  const fim = await lutaAteOFim(
    salas,
    luta,
    '2 contra 2',
    async (atual, golpe, antes) => pausarERetomar(salas, await desfazerDoArbitro(salas, atual, golpe, antes, contas), contas),
    medir,
  )
  const linhasDaLuta = (await linhasGravadas(campanhaId)) - linhasAntes
  console.log(`        2 contra 2: fim ${JSON.stringify(fim.fim)} na rodada ${fim.turnos.rodada}, seq ${fim.seq}`)
  conferir('2 contra 2 acaba com o time forte vencendo (vitoria, lado a)', fim.fim.tipo === 'vitoria' && fim.fim.vencedor === 'a', JSON.stringify(fim.fim))
  const porJogada = [...medir.linhas].sort((a, b) => a - b)
  medidas.cota = { linhasDaLuta, porJogada, seq: fim.seq }
  conferir('cota: o contador do DO andou (nenhuma leitura voltou para trás, o DO não hibernou no meio)', linhasDaLuta > 0 && porJogada.every((linhas) => linhas >= 0), JSON.stringify({ linhasDaLuta, porJogada }))
  return fim
}

/**
 * O mestre como Judge (plano §2; pedido de 07/11 "convidar alguém para ser o Judge, no caso o mestre"): a j17 cria e
 * convida; o mestre aceita com os ajustes (a cópia da ficha do j01, vida trocada) e joga até dar o primeiro golpe;
 * depois fecha a única aba. O robô assume em `juizTermina`, depois dos 3 min, que correm junto com os do j12.
 */
async function juizComeca(salas) {
  const criador = lutador(RESISTENTE).contaId
  const convidados = [jogadorNoLado(RESISTENTE, 'b'), { contaId: CONTA_DO_MESTRE_NA_LUTA, papel: 'juiz', lado: 'a' }]
  let luta = await lutaComecada(salas, criador, { modo: 'times', lados: ['a', 'b'], convidados, fichas: [lutador(RESISTENTE).ficha] }, { [CONTA_DO_MESTRE_NA_LUTA]: AJUSTES_DO_JUIZ })
  const doJuiz = luta.lutadores.vagas.filter((vaga) => vaga.contaId === CONTA_DO_MESTRE_NA_LUTA)
  const copia = doJuiz.length === 1 ? copiaNaLuta(luta, doJuiz[0]) : undefined
  conferir(
    `o mestre aceita como Judge com a base do j01: uma vaga no lado a, "${copia?.nome}" com a vida dos ajustes (${VIDA_DO_JUIZ})`,
    doJuiz.length === 1 && doJuiz[0].lado === 'a' && copia?.nome === `Cópia de ${lutador(1).ficha.replace('pers_', '')}` && copia.recursos.hp === VIDA_DO_JUIZ,
    JSON.stringify({ vagas: doJuiz, nome: copia?.nome, hp: copia?.recursos.hp }),
  )
  for (let jogadas = 0; ; jogadas += 1) {
    if (jogadas >= 20 || luta.fim !== null) throw new Error(`Judge: o mestre não golpeou em ${jogadas} jogadas (fim ${JSON.stringify(luta.fim)})`)
    const { contaId, jogada } = proximaJogadaNaLuta(luta)
    const resposta = await jogadaNaLuta(salas[contaId], luta, jogada)
    if (resposta.t === 'luta.recusado') throw new Error(`Judge: ${jogada.tipo} de ${contaId} recusado: ${resposta.motivo}`)
    luta = resposta.luta
    if (contaId === CONTA_DO_MESTRE_NA_LUTA && jogada.tipo === 'agir') break
  }
  conferir('o mestre joga como Judge: o golpe dele é aceito e a luta segue', luta.fim === null, JSON.stringify(luta.fim))
  salas[CONTA_DO_MESTRE_NA_LUTA].fechar()
  const vigia = salas[criador]
  const caiu = await doLuta(vigia, (m) => m.t === 'luta.estado' && m.luta.id === luta.id && m.luta.participantes.some((p) => p.contaId === CONTA_DO_MESTRE_NA_LUTA && p.ausenteDesde !== null), 'o mestre ausente')
  return { luta: caiu.luta, desde: caiu.luta.participantes.find((p) => p.contaId === CONTA_DO_MESTRE_NA_LUTA).ausenteDesde }
}

/** O último `luta.estado` da luta `id` que `sala` já recebeu (o de maior seq), sem tirar da fila; `undefined` = nenhum. */
function ultimoEstado(sala, id) {
  return sala.recebidas.filter((m) => m.t === 'luta.estado' && m.luta.id === id).reduce((maior, m) => (maior === undefined || m.luta.seq > maior.luta.seq ? m : maior), undefined)
}

/** Espera (até 60 s, olhando a cada 1 s) o primeiro estado da luta `id` em `sala` que passa no critério. */
function quandoChegar(sala, id, criterio) {
  return new Promise((pronto) => {
    const limite = Date.now() + 60_000
    const olhar = () => {
      const achou = sala.recebidas.find((m) => m.t === 'luta.estado' && m.luta.id === id && criterio(m.luta))
      if (achou !== undefined || Date.now() > limite) pronto(achou)
      else setTimeout(olhar, 1000)
    }
    olhar()
  })
}

const roboNoJuiz = (luta) => luta.participantes.some((p) => p.contaId === CONTA_DO_MESTRE_NA_LUTA && p.robo === true)

/** Passados os 3 min sem o mestre voltar: o robô assume o Judge e joga as vezes dele; a j17 joga as dela até o fim. */
async function juizTermina(salas, { luta, desde }) {
  const vigia = salas[lutador(RESISTENTE).contaId]
  const falta = desde + AUSENCIA_MS - Date.now()
  if (falta > 20_000) {
    console.log(`        esperando ${Math.round(falta / 1000)} s para os 3 min do mestre...`)
    await esperarMs(falta - 20_000)
    conferir('20 s antes dos 3 min o robô ainda não assumiu o Judge', ultimoEstado(vigia, luta.id) === undefined || !roboNoJuiz(ultimoEstado(vigia, luta.id).luta))
  }
  const assumiu = await quandoChegar(vigia, luta.id, roboNoJuiz)
  const vagaDoJuiz = assumiu?.luta.lutadores.vagas.find((vaga) => vaga.contaId === CONTA_DO_MESTRE_NA_LUTA)
  conferir(
    'passados os 3 min sem o mestre voltar: o robô assume o Judge (robo), que segue na ordem (não sai como quem joga) e a luta segue',
    assumiu !== undefined && vagaDoJuiz?.fora !== true && assumiu.luta.fim === null,
    JSON.stringify(assumiu === undefined ? 'não assumiu' : { fim: assumiu.luta.fim, vaga: vagaDoJuiz }),
  )
  if (assumiu === undefined) return
  console.log(`        mestre ausente desde ${desde}; robô no Judge visto ${Math.round((Date.now() - desde) / 1000)} s depois (prazo 180 s)`)
  let atual = ultimoEstado(vigia, luta.id).luta
  let vezesDoRobo = atual.seq - luta.seq - 1
  for (let jogadas = 0; atual.fim === null; jogadas += 1) {
    if (jogadas >= 150) throw new Error('Judge: não acabou em 150 jogadas')
    const { contaId, jogada } = proximaJogadaNaLuta(atual)
    if (contaId === CONTA_DO_MESTRE_NA_LUTA) throw new Error('Judge: a vez é do Judge e o robô não jogou')
    const resposta = await jogadaNaLuta(vigia, atual, jogada)
    if (resposta.t === 'luta.recusado') throw new Error(`Judge: ${jogada.tipo} da j17 recusado: ${resposta.motivo}`)
    // O robô joga logo depois da jogada de gente, como outra mudança: o seq anda 2.
    if (resposta.luta.seq > atual.seq + 1) vezesDoRobo += 1
    atual = resposta.luta
  }
  console.log(`        Judge do mestre: fim ${JSON.stringify(atual.fim)} na rodada ${atual.turnos.rodada}, seq ${atual.seq}, o robô jogou ${vezesDoRobo} vez(es)`)
  conferir('a luta do Judge chega ao fim com o robô jogando pelo mestre (vitoria de um lado)', atual.fim.tipo === 'vitoria' && vezesDoRobo > 0, JSON.stringify({ fim: atual.fim, vezesDoRobo }))
}

async function todosContraTodos(salas) {
  const convidados = [jogadorNoLado(5, 'a'), jogadorNoLado(6, 'b'), jogadorNoLado(7, 'c')]
  const luta = await lutaComecada(salas, lutador(5).contaId, { modo: 'todos', lados: ['a', 'b', 'c'], convidados, fichas: [lutador(5).ficha] })
  conferir('todos contra todos com 3: 3 lados, a grade média', new Set(luta.lutadores.vagas.map((v) => v.lado)).size === 3 && luta.tamanho === 'media', `${luta.tamanho}`)
  const fim = await lutaAteOFim(salas, luta, 'todos contra todos')
  console.log(`        todos contra todos: fim ${JSON.stringify(fim.fim)} na rodada ${fim.turnos.rodada}, seq ${fim.seq}`)
  conferir('todos contra todos acaba com 1 vencedor (vitoria)', fim.fim.tipo === 'vitoria', JSON.stringify(fim.fim))
  return fim
}

/** Uma luta terminada aparece no histórico (para quem nem lutou) com o vencedor certo; pelo id, com o registro final. */
async function historicoDasLutas(salas, acabadas) {
  const quemLe = salas[lutador(16).contaId]
  await mandarNaLuta(quemLe, { t: 'luta.historico', limite: 20 })
  const pagina = await doLuta(quemLe, (m) => m.t === 'luta.historico', 'a página do histórico')
  for (const luta of acabadas) {
    const achada = pagina.lista.find((item) => item.id === luta.id)
    conferir(
      `histórico: ${luta.modo} ${luta.id.slice(0, 13)} com vencedor ${luta.fim.vencedor}, sem o registro na página`,
      achada !== undefined && achada.vencedor === luta.fim.vencedor && achada.motivo === luta.fim.tipo && achada.modo === luta.modo && achada.registro === undefined,
      JSON.stringify(achada),
    )
  }
  const [primeira] = acabadas
  await mandarNaLuta(quemLe, { t: 'luta.historico', id: primeira.id })
  const uma = await doLuta(quemLe, (m) => m.t === 'luta.historico', 'a luta do histórico')
  const item = uma.lista[0]
  const contasDoA = item?.lados.find((lado) => lado.lado === 'a')?.contas.map((c) => c.contaId) ?? []
  conferir(
    'histórico pelo id: o registro final e quem lutou no lado a (j01 e j02)',
    item !== undefined && Array.isArray(item.registro) && item.registro.length > 0 && contasDoA.includes(lutador(1).contaId) && contasDoA.includes(lutador(2).contaId),
    JSON.stringify({ lados: item?.lados, linhas: item?.registro?.length }),
  )
}

/**
 * O convite pendente não prende (revisão da F4): j16, convidado pelo j15 sem aceitar, assiste à luta da
 * ausência; assistindo, aceitar a sala = ocupado. Parar e assistir de novo: a linha do j16 sai do índice e
 * volta (o índice grava só a diferença; a linha que ficasse daria chave repetida). No fim o j15 desiste.
 */
async function conviteNaoPrende(salas, { luta }) {
  const criador = salas[lutador(15).contaId]
  const convidada = salas[lutador(16).contaId]
  await mandarNaLuta(criador, { t: 'luta.criar', modo: 'todos', lados: ['a', 'b'], convidados: [jogadorNoLado(15, 'a'), jogadorNoLado(16, 'b')], fichas: [lutador(15).ficha] })
  const criada = await doLuta(criador, (m) => m.t === 'luta.espera' || m.t === 'luta.recusado', 'a sala de espera do j15')
  if (criada.t !== 'luta.espera') throw new Error(`criar do j15 recusado: ${criada.motivo}`)
  const { id } = criada.espera
  const assistir = async () => {
    await mandarNaLuta(convidada, { t: 'luta.assistir', id: luta.id })
    return doLuta(convidada, (m) => (m.t === 'luta.estado' && m.luta.id === luta.id) || (m.t === 'luta.recusado' && m.id === luta.id), 'o assistir do j16')
  }
  const parar = async () => {
    await mandarNaLuta(convidada, { t: 'luta.parar', id: luta.id })
    return doLuta(convidada, (m) => (m.t === 'luta.fechada' || m.t === 'luta.recusado') && m.id === luta.id, 'o parar do j16')
  }
  const assistiu = await assistir()
  await mandarNaLuta(convidada, { t: 'luta.aceitar', id, lado: null, fichas: [lutador(16).ficha] })
  const aceite = await doLuta(
    convidada,
    (m) => (m.t === 'luta.recusado' && m.id === id) || (m.t === 'luta.espera' && m.espera.id === id && m.espera.contas.some((c) => c.contaId === lutador(16).contaId && c.aceitou)),
    'o aceite do j16 assistindo',
  )
  conferir(
    'convite pendente não prende: j16 (convidado pelo j15) assiste à luta da ausência; assistindo, aceitar a sala = ocupado',
    assistiu.t === 'luta.estado' && assistiu.luta.olhar === 'assistindo' && aceite.t === 'luta.recusado' && aceite.motivo === 'ocupado',
    JSON.stringify({ assistir: assistiu.t === 'luta.estado' ? assistiu.luta.olhar : assistiu.motivo, aceite: aceite.t === 'luta.recusado' ? aceite.motivo : 'aceitou' }),
  )
  const parou = await parar()
  const voltou = await assistir()
  const parouDeNovo = await parar()
  conferir(
    'parar, assistir de novo e parar: o j16 sai do índice e volta (fechada, estado, fechada)',
    parou.t === 'luta.fechada' && voltou.t === 'luta.estado' && voltou.luta.participantes.filter((p) => p.contaId === lutador(16).contaId).length === 1 && parouDeNovo.t === 'luta.fechada',
    JSON.stringify([parou.t === 'luta.recusado' ? parou.motivo : parou.t, voltou.t === 'luta.recusado' ? voltou.motivo : voltou.t, parouDeNovo.t === 'luta.recusado' ? parouDeNovo.motivo : parouDeNovo.t]),
  )
  await mandarNaLuta(criador, { t: 'luta.recusar', id })
  await doLuta(convidada, (m) => m.t === 'luta.fechada' && m.id === id && m.motivo === 'desistiu', 'a sala do j15 fechada')
}

/** j13 x j14, e 10 contas assistem: 12 contas; a 13ª (j16) no assistir = cheia. */
async function dozeEATreze(salas) {
  const luta = await lutaComecada(salas, lutador(13).contaId, { modo: 'todos', lados: ['a', 'b'], convidados: [jogadorNoLado(13, 'a'), jogadorNoLado(14, 'b')], fichas: [lutador(13).ficha] })
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 15]) {
    const sala = salas[lutador(n).contaId]
    await mandarNaLuta(sala, { t: 'luta.assistir', id: luta.id })
    const visto = await doLuta(sala, (m) => (m.t === 'luta.estado' && m.luta.id === luta.id) || (m.t === 'luta.recusado' && m.id === luta.id), `o assistir de j${n}`)
    if (visto.t !== 'luta.estado') throw new Error(`assistir de j${n} recusado: ${visto.motivo}`)
  }
  const trezeAvos = salas[lutador(16).contaId]
  await mandarNaLuta(trezeAvos, { t: 'luta.assistir', id: luta.id })
  const resposta = await doLuta(trezeAvos, (m) => (m.t === 'luta.recusado' || m.t === 'luta.estado') && (m.id === luta.id || m.luta?.id === luta.id), 'o assistir da 13ª')
  conferir('12 contas na luta (2 jogam, 10 assistem); a 13ª no assistir = recusado cheia', resposta.t === 'luta.recusado' && resposta.motivo === 'cheia', JSON.stringify(resposta.t === 'luta.recusado' ? resposta : resposta.luta.participantes.length))
  // As listas que a difusão já mandou (lutas começando, acabando, gente assistindo) saem da fila: vale a resposta deste pedido.
  const semListasVelhas = trezeAvos.recebidas.filter((m) => m.t !== 'luta.lista')
  trezeAvos.recebidas.splice(0, trezeAvos.recebidas.length, ...semListasVelhas)
  await mandarNaLuta(trezeAvos, { t: 'luta.lista' })
  const lista = await doLuta(trezeAvos, (m) => m.t === 'luta.lista', 'a lista com as lutas acontecendo')
  const naLista = lista.acontecendo.find((item) => item.id === luta.id)
  conferir('"Lutas acontecendo agora" mostra a luta com 10 assistindo e 0 vagas', naLista?.assistindo === 10 && naLista.vagas === 0, JSON.stringify(naLista ?? lista.acontecendo))
}

async function aceiteDaLuta() {
  const campanhaId = `fumaca-luta-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE} (espera ~4 min pelas ausências do j12 e do mestre, que correm juntas)`)
  const fichas = LUTADORES.map((_, indice) => fichaDoLutador(indice + 1))
  const membros = LUTADORES.map(({ contaId, email, nome }) => ({ contaId, email, nome }))
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, { ...pedidoDePublicar(fichas), sistema: SISTEMA_DO_DUELO, membros })
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const salas = await abrirNaLuta(campanhaId, [...LUTADORES, { contaId: CONTA_DO_MESTRE_NA_LUTA, email: MESTRE }])
  try {
    await trezeNoCriar(salas)
    const ausencia = await ausenciaComeca(salas)
    const dois = await doisContraDois(salas, campanhaId)
    // O mestre arbitrou o 2 contra 2; agora é o Judge (um papel por luta) e sai: os 3 min dele correm junto com os do j12.
    const juiz = await juizComeca(salas)
    const todos = await todosContraTodos(salas)
    await historicoDasLutas(salas, [dois, todos])
    await conviteNaoPrende(salas, ausencia)
    await dozeEATreze(salas)
    await ausenciaTermina(salas, ausencia)
    await juizTermina(salas, juiz)
    if (medidas.cota !== undefined) {
      const { linhasDaLuta, porJogada, seq } = medidas.cota
      const mediana = porJogada[Math.floor(porJogada.length / 2)] ?? 0
      console.log(`        cota: o 2 contra 2 inteiro (criar, 5 aceites, começar, seq ${seq}, desfazer, pausar, retomar, fim e histórico) gravou ${linhasDaLuta} linhas`)
      console.log(`        cota: ${porJogada.length} jogadas medidas: mediana ${mediana} linhas, mín ${porJogada[0] ?? 0}, máx ${porJogada.at(-1) ?? 0}`)
      console.log(`        cota: ${Math.floor(LINHAS_DA_ARENA_POR_DIA / linhasDaLuta)} lutas 2 contra 2 por dia nas ${LINHAS_DA_ARENA_POR_DIA} da Arena (${Math.floor(LINHAS_POR_DIA / linhasDaLuta)} nas ${LINHAS_POR_DIA} do dia)`)
    }
    const latencias = [...medidas.latencias].sort((a, b) => a - b)
    const p95 = latencias[Math.floor(latencias.length * 0.95)] ?? 0
    console.log(`        maior frame enviado ao DO: ${medidas.maiorEnviado} bytes (teto 65536); maior luta.estado recebido: ${maiorEstadoRecebido(Object.values(salas))} bytes`)
    console.log(`        ${latencias.length} jogadas aceitas: latência mediana ${latencias[Math.floor(latencias.length / 2)] ?? 0} ms, p95 ${p95} ms, máx ${latencias.at(-1) ?? 0} ms`)
    conferir('o maior frame enviado cabe no teto de 64 KiB', medidas.maiorEnviado <= 65536, String(medidas.maiorEnviado))
  } finally {
    for (const sala of Object.values(salas)) sala.fechar()
  }
  console.log(falhas === 0 ? `LUTA OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

// ── Sala aberta no app e bilhete do jogador (B2) ─────────────────────────────

const CODIGO_DA_SALA = 'ABC234'
const LAN = { tipo: 'lan', url: 'http://192.168.0.10:7878/player' }
const TUNEL = { tipo: 'tunel', url: 'https://alfa-beta-gama-delta.trycloudflare.com/player' }
/** Bilhete pedido em seguida: 6 por minuto por conta (salaAberta.ts), o 7º = 429. */
const RAJADA_DO_BILHETE = 6
const VALIDADE_DO_BILHETE_MS = 120_000
const PRAZO_DA_SALA_MS = 10 * 60_000

/** Lê o bilhete como o host faria: confere o HMAC-SHA256 de "v1.<payload>" com a chave e decodifica o payload. */
function lerBilhete(bilhete, chave) {
  const [versao, payloadB64, assinatura] = String(bilhete).split('.')
  const esperada = createHmac('sha256', Buffer.from(chave, 'base64url')).update(`${versao}.${payloadB64}`).digest('base64url')
  let payload = null
  try {
    payload = JSON.parse(Buffer.from(payloadB64 ?? '', 'base64url').toString('utf8'))
  } catch {
    payload = null
  }
  return { confere: versao === 'v1' && assinatura === esperada, payload }
}

const doSite = (metodo, caminho, eu, corpo) => pedir(metodo, caminho, eu, 'site', corpo)
const mesmos = (a, b) => JSON.stringify(a) === JSON.stringify(b)

async function salaAbreSemAChave(campanhaId, nami, rev) {
  const rota = `/api/c/${campanhaId}/sala`
  const publica = await doApp('POST', rota, { codigo: CODIGO_DA_SALA, enderecos: [{ tipo: 'lan', url: 'http://8.8.8.8:7878/player' }] })
  conferir('abrir a sala com IP público = 400 (só rede local ou trycloudflare)', publica.status === 400 && publica.corpo.erro === 'fora-do-formato', `${publica.status} ${JSON.stringify(publica.corpo)}`)
  const pelaJogadora = await doSite('POST', rota, NAMI, { codigo: CODIGO_DA_SALA, enderecos: [LAN] })
  conferir('abrir a sala pelo site = 404 (rota só do app)', pelaJogadora.status === 404, String(pelaJogadora.status))
  const aberta = await doApp('POST', rota, { codigo: CODIGO_DA_SALA, enderecos: [LAN, TUNEL] })
  const { chave, agora, expiraEm } = aberta.corpo
  conferir(
    'o app abre a sala: chave de 32 bytes, agora e expiraEm = agora + 10 min',
    aberta.status === 200 && typeof chave === 'string' && Buffer.from(chave, 'base64url').length === 32 && expiraEm - agora === PRAZO_DA_SALA_MS,
    `${aberta.status} ${JSON.stringify({ agora, expiraEm, tamanho: typeof chave === 'string' ? chave.length : null })}`,
  )
  const frame = await nami.esperar((m) => m.t === 'sala', 'o frame sala')
  conferir('a Nami recebe o frame sala com o código e os 2 endereços, sem chave nem prazo', mesmos(frame.sala, { codigo: CODIGO_DA_SALA, enderecos: [LAN, TUNEL] }), JSON.stringify(frame))
  // A volta com ops (desdeRev em dia) não traz `estado`: a sala vem no frame próprio.
  const volta = await Sala.abrir(campanhaId, NAMI)
  await volta.mandar({ t: 'ola', desdeRev: rev, v: VERSAO, clienteId: 'cli_nami_volta' })
  const naVolta = await volta.esperar((m) => m.t === 'sala', 'a sala no ola com ops')
  conferir('o ola com ops (sem estado) também traz a sala', mesmos(naVolta.sala, frame.sala) && !volta.recebidas.some((m) => m.t === 'estado'), JSON.stringify(naVolta))
  volta.fechar()
  const zoro = await Sala.abrir(campanhaId, ZORO)
  await zoro.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro' })
  const estadoDoZoro = await zoro.esperar((m) => m.t === 'estado', 'o estado do Zoro')
  conferir('o estado de quem chega traz a sala', mesmos(estadoDoZoro.sala, frame.sala), JSON.stringify(estadoDoZoro.sala))
  return { chave, expiraEm, zoro, sockets: [nami, volta, zoro] }
}

async function bilheteDaJogadora(campanhaId, chave) {
  const rota = `/api/c/${campanhaId}/bilhete`
  const antes = Date.now()
  const pedido = await doSite('POST', rota, NAMI)
  const { confere, payload } = lerBilhete(pedido.corpo.bilhete, chave)
  conferir(
    'o bilhete da Nami confere com a chave da sala: s = código, c = conta_nami, n = Nami, j de 16 bytes, vale 120 s',
    pedido.status === 200 &&
      confere &&
      payload?.s === CODIGO_DA_SALA &&
      payload.c === 'conta_nami' &&
      payload.n === 'Nami' &&
      /^[A-Za-z0-9_-]{22}$/.test(payload.j) &&
      payload.e === pedido.corpo.validoAte &&
      payload.e - antes >= VALIDADE_DO_BILHETE_MS - 5000 &&
      payload.e - Date.now() <= VALIDADE_DO_BILHETE_MS + 5000,
    `${pedido.status} ${JSON.stringify({ confere, payload, validoAte: pedido.corpo.validoAte })}`,
  )
  conferir('a resposta do bilhete traz a sala, sem a chave', mesmos(pedido.corpo.sala, { codigo: CODIGO_DA_SALA, enderecos: [LAN, TUNEL] }) && !JSON.stringify(pedido.corpo).includes(chave), JSON.stringify(pedido.corpo.sala))
  const estranho = await doSite('POST', rota, 'ninguem@example.com')
  conferir('bilhete de quem não é membro = 404', estranho.status === 404, `${estranho.status} ${JSON.stringify(estranho.corpo)}`)
  const peloApp = await doApp('POST', rota)
  conferir('bilhete pelo Service Token = 404 (rota só do site)', peloApp.status === 404, String(peloApp.status))
  const mestre = await doSite('POST', rota, MESTRE)
  conferir('bilhete do mestre pelo site = 403 (ele entra pelo app)', mestre.status === 403 && mestre.corpo.erro === 'mestre', `${mestre.status} ${JSON.stringify(mestre.corpo)}`)
}

async function batidaERitmo(campanhaId, nami, chave, expiraEm) {
  const batida = await doApp('POST', `/api/c/${campanhaId}/sala`, { codigo: CODIGO_DA_SALA, enderecos: [LAN] })
  conferir('a batida mantém a chave e renova o prazo', batida.status === 200 && batida.corpo.chave === chave && batida.corpo.expiraEm >= expiraEm, `${batida.status} ${batida.corpo.expiraEm - expiraEm}`)
  const frame = await nami.esperar((m) => m.t === 'sala', 'a sala da batida')
  conferir('a batida que troca os endereços manda a sala nova (só a LAN)', mesmos(frame.sala, { codigo: CODIGO_DA_SALA, enderecos: [LAN] }), JSON.stringify(frame))
  // A Nami já pediu 1 bilhete: mais 5 passam e o 7º seguido leva 429.
  const status = []
  for (let vez = 0; vez < RAJADA_DO_BILHETE; vez += 1) status.push((await doSite('POST', `/api/c/${campanhaId}/bilhete`, NAMI)).status)
  conferir('ritmo do bilhete: 6 seguidos passam, o 7º = 429', mesmos(status, [200, 200, 200, 200, 200, 429]), JSON.stringify(status))
}

async function fecharESumir(campanhaId, nami, zoro, chave) {
  const fechada = await doApp('POST', `/api/c/${campanhaId}/sala/fechar`)
  conferir('o app fecha a sala', fechada.status === 200, `${fechada.status} ${JSON.stringify(fechada.corpo)}`)
  const frame = await nami.esperar((m) => m.t === 'sala', 'a sala fechada')
  conferir('fechar: a Nami recebe sala null', frame.sala === null, JSON.stringify(frame))
  const semSala = await doSite('POST', `/api/c/${campanhaId}/bilhete`, ZORO)
  conferir('bilhete com a sala fechada = 409 sem-sala', semSala.status === 409 && semSala.corpo.erro === 'sem-sala', `${semSala.status} ${JSON.stringify(semSala.corpo)}`)
  const depois = await Sala.abrir(campanhaId, ZORO)
  await depois.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_zoro_depois' })
  const estado = await depois.esperar((m) => m.t === 'estado', 'o estado depois de fechar')
  depois.fechar()
  conferir('o estado depois de fechar traz sala null', estado.sala === null, JSON.stringify(estado.sala))
  const vazou = [...nami.todas, ...zoro.todas, ...depois.todas].some((texto) => texto.includes(chave))
  conferir('a chave nunca passou por nenhum socket de jogador', !vazou)
  const reaberta = await doApp('POST', `/api/c/${campanhaId}/sala`, { codigo: CODIGO_DA_SALA, enderecos: [LAN] })
  conferir('reabrir depois de fechar sorteia outra chave', reaberta.status === 200 && typeof reaberta.corpo.chave === 'string' && reaberta.corpo.chave !== chave, String(reaberta.status))
  await doApp('POST', `/api/c/${campanhaId}/sala/fechar`)
}

async function aceiteDaSala() {
  const campanhaId = `fumaca-sala-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami'), ficha('pers_zoro', 'conta_zoro')]))
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  const nami = await Sala.abrir(campanhaId, NAMI)
  const abertas = [nami]
  try {
    await nami.mandar({ t: 'ola', desdeRev: null, v: VERSAO, clienteId: 'cli_nami' })
    const estado = await nami.esperar((m) => m.t === 'estado', 'o estado')
    conferir('sem sala aberta, o estado traz sala null', estado.sala === null, JSON.stringify(estado.sala))
    const cedo = await doSite('POST', `/api/c/${campanhaId}/bilhete`, ZORO)
    conferir('bilhete antes de abrir = 409 sem-sala', cedo.status === 409 && cedo.corpo.erro === 'sem-sala', `${cedo.status} ${JSON.stringify(cedo.corpo)}`)
    const { chave, expiraEm, zoro, sockets } = await salaAbreSemAChave(campanhaId, nami, estado.rev)
    abertas.push(...sockets)
    await bilheteDaJogadora(campanhaId, chave)
    await batidaERitmo(campanhaId, nami, chave, expiraEm)
    await fecharESumir(campanhaId, nami, zoro, chave)
  } finally {
    for (const sala of abertas) sala.fechar()
  }
  console.log(falhas === 0 ? `SALA OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

async function listarOps(campanhaId) {
  const { primeira, ops } = await exportarTudo(campanhaId, MESTRE, 'app', 500)
  if (primeira.ops === undefined) {
    console.log(`exportar falhou: ${JSON.stringify(primeira)}`)
    falhas += 1
    return
  }
  console.log(`campanha ${campanhaId}: ${ops.length} ops (rev atual ${primeira.revAtual})`)
  for (const gravada of ops) {
    const autor = `${gravada.autorNome} (${gravada.origem}${gravada.atestadoPeloApp ? ', atestado pelo app' : ''})`
    const mudanca = gravada.delta === undefined ? JSON.stringify(gravada.valor ?? null).slice(0, 60) : `${gravada.delta > 0 ? '+' : ''}${gravada.delta}`
    console.log(`${String(gravada.rev).padStart(5)}  ${autor}  ${gravada.fichaId}  ${gravada.acao} [${gravada.caminho.join(', ')}] ${mudanca}`)
  }
}

// ── Galeria de cutscenes (14/11/2026) ───────────────────────────────────────

/** O pedaço de cada PUT do vídeo (o mesmo do app e do `galeria.ts`). */
const PEDACO_DO_VIDEO = 4 * MIB

/** Um webm de mentira: o cabeçalho EBML com o DocType "webm" e um enchimento que muda com a semente. */
function webmDe(tamanho, semente) {
  const cabeca = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d, 0x42, 0x87, 0x81, 0x04])
  const resto = Buffer.alloc(tamanho - cabeca.length)
  for (let i = 0; i < resto.length; i += 1) resto[i] = (i * 31 + semente) & 0xff
  return Buffer.concat([cabeca, resto])
}

async function pedirVideo(metodo, caminho, eu, origem, { corpo, tipo, range } = {}) {
  const headers = {}
  if (tipo !== undefined) headers['content-type'] = tipo
  if (range !== undefined) headers.range = range
  const resposta = await fetch(enderecoDe(caminho, eu, origem), { method: metodo, headers, body: corpo })
  const bytes = Buffer.from(await resposta.arrayBuffer())
  let json = null
  try {
    json = JSON.parse(bytes.toString('utf8'))
  } catch {
    json = null
  }
  return { status: resposta.status, cabecalhos: resposta.headers, bytes, json }
}

const parteDoVideo = (campanhaId, id, parte, total, pedaco, { eu = MESTRE, origem = 'app' } = {}) =>
  pedirVideo('PUT', `/api/c/${campanhaId}/video/${id}/parte/${parte}?tamanho=${total}`, eu, origem, { corpo: pedaco, tipo: 'application/octet-stream' })

async function subirVideo(campanhaId, id, bytes) {
  const status = []
  for (let parte = 0; parte * PEDACO_DO_VIDEO < bytes.length; parte += 1) {
    status.push((await parteDoVideo(campanhaId, id, parte, bytes.length, bytes.subarray(parte * PEDACO_DO_VIDEO, (parte + 1) * PEDACO_DO_VIDEO))).status)
  }
  return status
}

const fecharOVideo = (campanhaId, id, titulo) => pedirVideo('POST', `/api/c/${campanhaId}/video/${id}/fechar`, MESTRE, 'app', { corpo: JSON.stringify({ titulo }), tipo: 'application/json' })
const verGaleria = (campanhaId, eu = NAMI, origem = 'site') => pedir('GET', `/api/c/${campanhaId}/galeria`, eu, origem)
const assistir = (campanhaId, id, range) => pedirVideo('GET', `/api/c/${campanhaId}/video/${id}`, NAMI, 'site', range === undefined ? {} : { range })
const tirarVideo = (campanhaId, id, eu, origem) => pedir('POST', `/api/c/${campanhaId}/galeria/${id}/tirar`, eu, origem, {})

async function campanhaDaGaleria(nome) {
  const campanhaId = `fumaca-${nome}-${Date.now().toString(36)}`
  console.log(`campanha ${campanhaId} em ${BASE}`)
  const publicada = await doApp('POST', `/api/c/${campanhaId}/publicar`, pedidoDePublicar([ficha('pers_nami', 'conta_nami')]))
  if (publicada.status !== 200) throw new Error(`publicar falhou (${publicada.status}): ${JSON.stringify(publicada.corpo)}`)
  return campanhaId
}

async function aceiteDaGaleria() {
  const campanhaId = await campanhaDaGaleria('galeria')

  // 1. Subir: 9 MiB + 123 bytes = 3 pedaços (4 + 4 + 1); fechar confere o sha256; só então a jogadora vê na lista.
  const video = webmDe(9 * MIB + 123, 7)
  const id = `${sha256(video)}.webm`
  const pedacos = await subirVideo(campanhaId, id, video)
  const antes = await verGaleria(campanhaId)
  const fechado = await fecharOVideo(campanhaId, id, 'A chegada a Goa')
  const lista = await verGaleria(campanhaId)
  const item = lista.corpo.videos?.[0]
  console.log(`        PUT ${pedacos.join(',')}; lista antes ${JSON.stringify(antes.corpo)}; fechar ${fechado.status} ${JSON.stringify(fechado.json)}`)
  conferir(
    'subir: 3 pedaços PUT 200, nada na lista antes do fechar, fechar 200 e o vídeo na lista da jogadora no site',
    pedacos.length === 3 && pedacos.every((s) => s === 200) && antes.corpo.videos?.length === 0 && fechado.status === 200 && fechado.json?.novo === true && lista.corpo.videos?.length === 1 && item?.id === id && item?.titulo === 'A chegada a Goa' && item?.tamanho === video.length,
    JSON.stringify(lista.corpo),
  )

  // 2. Assistir com Range (como o <video> da Galeria): 206 de no máximo 4 MiB; o fim; fora = 416; sem Range = tudo.
  const comeco = await assistir(campanhaId, id, 'bytes=0-')
  const meio = await assistir(campanhaId, id, 'bytes=5000000-5000999')
  const ultimos = await assistir(campanhaId, id, 'bytes=-100')
  const fora = await assistir(campanhaId, id, `bytes=${video.length}-`)
  const inteiro = await assistir(campanhaId, id)
  console.log(`        bytes=0- -> ${comeco.status} ${comeco.cabecalhos.get('content-range')} (${comeco.bytes.length} bytes, ${comeco.cabecalhos.get('content-type')})`)
  conferir(
    'Range bytes=0-: 206 de 4 MiB (não o vídeo todo), Content-Range certo, video/webm, os mesmos bytes',
    comeco.status === 206 && comeco.bytes.length === 4 * MIB && comeco.cabecalhos.get('content-range') === `bytes 0-${4 * MIB - 1}/${video.length}` && comeco.cabecalhos.get('content-type') === 'video/webm' && comeco.bytes.equals(video.subarray(0, 4 * MIB)),
  )
  conferir(
    'Range do meio e os últimos 100 bytes iguais ao arquivo; começar no fim = 416 com bytes */total; sem Range = 200 com o sha256 do vídeo',
    meio.status === 206 && meio.bytes.equals(video.subarray(5000000, 5001000)) && ultimos.status === 206 && ultimos.bytes.equals(video.subarray(video.length - 100)) && fora.status === 416 && fora.cabecalhos.get('content-range') === `bytes */${video.length}` && inteiro.status === 200 && sha256(inteiro.bytes) === sha256(video),
    `meio ${meio.status}, últimos ${ultimos.status}, fora ${fora.status} ${fora.cabecalhos.get('content-range')}, inteiro ${inteiro.status} ${inteiro.bytes.length}`,
  )

  // 3. Recusas da subida: pelo site, pedaço de tamanho errado, HTML no pedaço 0, total acima de 150 MiB.
  const pequeno = webmDe(MIB, 9)
  const idPequeno = `${sha256(pequeno)}.webm`
  const pelaJogadora = await parteDoVideo(campanhaId, idPequeno, 0, pequeno.length, pequeno, { eu: NAMI, origem: 'site' })
  const peloMestreNoSite = await parteDoVideo(campanhaId, idPequeno, 0, pequeno.length, pequeno, { origem: 'site' })
  const cortado = await parteDoVideo(campanhaId, idPequeno, 0, pequeno.length, pequeno.subarray(0, pequeno.length - 1))
  const html = Buffer.from('<!doctype html><html><body><script>alert(1)</script></body></html>', 'utf8')
  const comHtml = await parteDoVideo(campanhaId, `${sha256(html)}.webm`, 0, html.length, html)
  const grande = await parteDoVideo(campanhaId, idPequeno, 0, 150 * MIB + 1, pequeno)
  console.log(`        site ${pelaJogadora.status}/${peloMestreNoSite.status}; cortado ${cortado.status} ${cortado.json?.erro}; html ${comHtml.status} ${comHtml.json?.erro}; 150 MiB+1 ${grande.status} ${grande.json?.erro}`)
  conferir('PUT de pedaço pelo site (jogadora e mestre) = 404', pelaJogadora.status === 404 && peloMestreNoSite.status === 404)
  conferir(
    'pedaço do tamanho errado = 400 pedaco-incompleto; pedaço 0 com HTML = 400 tipo-errado; total acima de 150 MiB = 413',
    cortado.status === 400 && cortado.json?.erro === 'pedaco-incompleto' && comHtml.status === 400 && comHtml.json?.erro === 'tipo-errado' && grande.status === 413,
  )

  // 4. Fechar: com pedaço faltando = 409; hash que não bate = 400 e os pedaços somem (fechar de novo = 409).
  const dois = webmDe(5 * MIB, 3)
  const idDois = `${sha256(dois)}.webm`
  await parteDoVideo(campanhaId, idDois, 0, dois.length, dois.subarray(0, PEDACO_DO_VIDEO))
  const faltando = await fecharOVideo(campanhaId, idDois, 'Faltando')
  const errado = webmDe(MIB, 4)
  const idErrado = `${sha256(Buffer.from('outro conteúdo'))}.webm`
  await parteDoVideo(campanhaId, idErrado, 0, errado.length, errado)
  const hashErrado = await fecharOVideo(campanhaId, idErrado, 'Errado')
  const deNovo = await fecharOVideo(campanhaId, idErrado, 'Errado')
  console.log(`        faltando ${faltando.status} ${faltando.json?.erro}; hash errado ${hashErrado.status} ${hashErrado.json?.erro}; de novo ${deNovo.status} ${deNovo.json?.erro}`)
  conferir('fechar com pedaço faltando = 409', faltando.status === 409)
  conferir('fechar com hash que não bate = 400 hash-errado e os pedaços somem (o 2º fechar = 409)', hashErrado.status === 400 && hashErrado.json?.erro === 'hash-errado' && deNovo.status === 409)

  // 5. Tirar: a jogadora = 403; o mestre pelo site tira; de novo pelo app responde igual; some da lista e do Range.
  const pelaNami = await tirarVideo(campanhaId, id, NAMI, 'site')
  const peloMestre = await tirarVideo(campanhaId, id, MESTRE, 'site')
  const outraVez = await tirarVideo(campanhaId, id, MESTRE, 'app')
  const listaDepois = await verGaleria(campanhaId)
  const depois = await assistir(campanhaId, id, 'bytes=0-')
  console.log(`        tirar: Nami ${pelaNami.status}, mestre ${peloMestre.status} ${JSON.stringify(peloMestre.corpo)}, de novo ${outraVez.status}; lista ${JSON.stringify(listaDepois.corpo)}; Range depois ${depois.status}`)
  conferir('tirar pela jogadora = 403; o mestre pelo site tira; tirar de novo pelo app = a mesma resposta', pelaNami.status === 403 && peloMestre.status === 200 && peloMestre.corpo.tirado === true && outraVez.status === 200 && outraVez.corpo.tirado === true)
  conferir('tirado: some da lista (lápide fora) e o vídeo dá 404', listaDepois.corpo.videos?.length === 0 && depois.status === 404)
  const reaberto = await subirVideo(campanhaId, id, video)
  const fechadoDeNovo = await fecharOVideo(campanhaId, id, 'De volta')
  const listaReaberta = await verGaleria(campanhaId, MESTRE, 'app')
  conferir(
    'subir o mesmo vídeo depois de tirado reabre a linha: volta à lista (pelo app também) com o título novo',
    reaberto.every((s) => s === 200) && fechadoDeNovo.status === 200 && listaReaberta.corpo.videos?.length === 1 && listaReaberta.corpo.videos[0].titulo === 'De volta',
    JSON.stringify(listaReaberta.corpo),
  )

  // 6. Teto da campanha: 4 vídeos de 150 MiB declarados (só o pedaço 0 de cada) somam 600 MiB; o 5º = 413 campanha-cheia.
  const cheia = await campanhaDaGaleria('galeria-cheia')
  const respostas = []
  for (let n = 0; n < 5; n += 1) {
    const pedaco = webmDe(PEDACO_DO_VIDEO, 40 + n)
    respostas.push(await parteDoVideo(cheia, `${sha256(Buffer.from(`video ${n}`))}.webm`, 0, 150 * MIB, pedaco))
  }
  console.log(`        teto: ${respostas.map((r) => `${r.status}${r.json?.erro ? ` ${r.json.erro}` : ''}`).join(', ')}`)
  conferir('teto da campanha: 4 x 150 MiB entram, o 5º = 413 campanha-cheia', respostas.slice(0, 4).every((r) => r.status === 200) && respostas[4].status === 413 && respostas[4].json?.erro === 'campanha-cheia')

  console.log(falhas === 0 ? `GALERIA OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

/** O vídeo de 150 MiB inteiro (38 pedaços): o fechar confere o sha256 pelo DigestStream do runtime sem estourar. */
async function aceiteDaGaleriaGrande() {
  const campanhaId = await campanhaDaGaleria('galeria-grande')
  const video = webmDe(150 * MIB, 11)
  const id = `${sha256(video)}.webm`
  const inicio = Date.now()
  const pedacos = await subirVideo(campanhaId, id, video)
  const subiu = Date.now()
  const fechado = await fecharOVideo(campanhaId, id, 'Cento e cinquenta')
  const fechou = Date.now()
  const fim = await assistir(campanhaId, id, `bytes=${150 * MIB - 4096}-`)
  console.log(`        ${pedacos.length} pedaços em ${((subiu - inicio) / 1000).toFixed(1)} s; fechar ${fechado.status} em ${((fechou - subiu) / 1000).toFixed(1)} s; últimos 4 KiB ${fim.status}`)
  conferir('150 MiB: 38 pedaços PUT 200, o fechar confere o hash e termina com 200, o fim sai por Range', pedacos.length === 38 && pedacos.every((s) => s === 200) && fechado.status === 200 && fim.status === 206 && fim.bytes.equals(video.subarray(150 * MIB - 4096)), JSON.stringify(fechado.json))
  console.log(falhas === 0 ? `GALERIA GRANDE OK (campanha ${campanhaId})` : `${falhas} FALHA(S)`)
}

const [modo, campanha] = process.argv.slice(2)
try {
  if (modo === 'exportar') {
    if (campanha === undefined) throw new Error('uso: node fumaca.mjs exportar <campanha>')
    await listarOps(campanha)
  } else if (modo === 'limites') {
    await limites()
  } else if (modo === 'midia') {
    await aceiteDaMidia()
  } else if (modo === 'galeria') {
    await aceiteDaGaleria()
  } else if (modo === 'galeria-grande') {
    await aceiteDaGaleriaGrande()
  } else if (modo === 'foto') {
    await aceiteDaFoto()
  } else if (modo === 'vercomo') {
    await aceiteDoVerComo()
  } else if (modo === 'chat') {
    await aceiteDoChat()
  } else if (modo === 'mural') {
    await aceiteDoMural()
  } else if (modo === 'duelo') {
    await aceiteDoDuelo()
  } else if (modo === 'encanto') {
    await aceiteDoEncanto()
  } else if (modo === 'erguer') {
    await aceiteDoErguer()
  } else if (modo === 'sala') {
    await aceiteDaSala()
  } else if (modo === 'bordas') {
    await aceiteDasBordas()
  } else if (modo === 'ausencia') {
    await aceiteDaAusencia()
  } else if (modo === 'luta') {
    await aceiteDaLuta()
  } else {
    await aceite()
  }
} catch (erro) {
  falhas += 1
  console.log(`FALHOU  ${erro instanceof Error ? erro.message : String(erro)}`)
}
process.exit(falhas === 0 ? 0 : 1)
