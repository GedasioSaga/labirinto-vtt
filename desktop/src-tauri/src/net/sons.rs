//! SONS AO VIVO, fatia F5a (contrato em `docs/planos/sons-f5-plano-tecnico-2026-10-23.md`,
//! seção 2): o servidor da sala entrega `/sons/{id}` só à conexão a quem o
//! host liberou aquele áudio, e só da pasta da aventura aberta.
//!
//! - Cada conexão recebe uma CHAVE de 32 bytes sorteados (`midia.chave`, o
//!   primeiro frame do socket). O jogador a manda no cabeçalho
//!   `X-Labirinto-Chave`; a chave nunca passa pelo IPC do mestre.
//! - O host libera os áudios no mesmo `net_send` da mensagem que os entrega
//!   (`liberar`): o liberado é, por construção, o que saiu para aquela conexão.
//!   Queda, kick, troca de aventura e fim da sala revogam.
//! - A leitura confere o caminho real (sem link nem junção no caminho), o teto
//!   de 15 MB, o tipo pela ASSINATURA dos bytes e o SHA-256 igual ao id.
//!
//! Toda recusa da rota é o mesmo 404; a decisão de qual recusa foi fica aqui
//! dentro, nunca na resposta.

use std::collections::{HashMap, VecDeque};
use std::fmt;
use std::io::{self, Read};
use std::net::IpAddr;
use std::path::{Path, PathBuf};
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll};
use std::time::{Duration, Instant};

use axum::body::Bytes;
use rand::TryRngCore;
use sha2::{Digest, Sha256};

use super::conexao::Corte;
use super::media::{tipo_do_id, tipo_dos_bytes, TipoDeMidia, PASTA_DE_MIDIA};
use super::server::{lock, ClientId};

/// Cabeçalho em que o jogador prova a conexão (`carregadorDeSons.ts`).
pub const CABECALHO_DA_CHAVE: &str = "x-labirinto-chave";
/// `type` do primeiro frame de cada conexão.
pub const TIPO_DO_FRAME_DA_CHAVE: &str = "midia.chave";
/// O arquivo que faz de uma pasta uma aventura (`lib/adventure.ts`).
pub const ARQUIVO_DA_AVENTURA: &str = "adventure.json";
/// Ids por `net_send`: o mesmo teto da pré-carga do protocolo (`SOM_PRECARGA_MAX`).
pub const LIBERAR_MAX_POR_ENVIO: usize = 32;
/// Áudios liberados por conexão. A biblioteca tem no máximo 200 efeitos e o id
/// é o hash do conteúdo; passando disso, sai a liberação mais velha (nunca
/// recusa o `net_send`).
pub const LIBERADAS_MAX_POR_CONEXAO: usize = 256;
/// Buscas em andamento com a mesma chave (uma pré-carga e um toque).
pub const BUSCAS_MAX_POR_CHAVE: usize = 2;
/// Buscas em andamento na sala inteira: 6 x 15 MB é o pico de memória aceito.
pub const BUSCAS_MAX_NA_SALA: usize = 6;
/// Buscas por IP dentro de `JANELA_DAS_BUSCAS`.
pub const BUSCAS_MAX_POR_IP: usize = 30;
pub const JANELA_DAS_BUSCAS: Duration = Duration::from_secs(10);
/// IPs com busca na janela que a sala acompanha. Cheia, a busca de um IP novo
/// é recusada (429): a tabela não cresce sem teto sob ataque.
pub const IPS_RASTREADOS_MAX: usize = 4096;
/// `Retry-After` quando o que falta é vaga de busca simultânea.
pub const ESPERA_DAS_SIMULTANEAS: Duration = Duration::from_secs(1);
/// Bytes da chave (256 bits).
pub const TAMANHO_DA_CHAVE: usize = 32;
/// Prazo total do corpo de um som: 15 MB em 120 s pede ~1 Mbit/s; o som
/// típico (até 3 MB) passa com 200 kbit/s.
pub const PRAZO_TOTAL_DO_CORPO: Duration = Duration::from_secs(120);
/// Pedaço de leitura: o corpo sai em pedaços que vão sendo soltos ao enviar.
const PEDACO_DA_LEITURA: usize = 256 * 1024;
/// Marcas (`major_brand` do `ftyp`) aceitas como m4a: as mesmas do TS (`lib/midia.ts`).
const MARCAS_DE_M4A: [&[u8; 4]; 4] = [b"M4A ", b"M4B ", b"mp42", b"isom"];
/// Caixa `ftyp` mínima: tamanho, tipo, marca e versão (4 bytes cada).
const CAIXA_FTYP_MIN: u32 = 16;
/// Cada marca compatível depois do mínimo ocupa 4 bytes.
const MARCA_BYTES: u32 = 4;

pub type Chave = [u8; TAMANHO_DA_CHAVE];
/// SHA-256 da chave: o que os limites guardam no lugar do segredo.
type ResumoDaChave = [u8; 32];

fn resumo_da_chave(chave: &Chave) -> ResumoDaChave {
    Sha256::digest(chave).into()
}

/// Erros dos comandos, em texto fixo (o TS só mostra que falhou).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ErroDosSons {
    SemSala,
    ClienteInvalido,
    MidiaInvalida,
    LimiteDeLiberacao,
    PastaInvalida,
}

impl ErroDosSons {
    pub fn texto(self) -> &'static str {
        match self {
            Self::SemSala => "sem-sala",
            Self::ClienteInvalido => "cliente-invalido",
            Self::MidiaInvalida => "midia-invalida",
            Self::LimiteDeLiberacao => "limite-de-liberacao",
            Self::PastaInvalida => "pasta-invalida",
        }
    }
}

impl fmt::Display for ErroDosSons {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.texto())
    }
}

// --- Chave da conexão ---------------------------------------------------------

/// 32 bytes do gerador do sistema. `None` só se o SO não entregar aleatoriedade:
/// a conexão segue sem chave e os sons não saem para ela.
pub fn nova_chave() -> Option<Chave> {
    let mut chave = [0u8; TAMANHO_DA_CHAVE];
    rand::rngs::OsRng.try_fill_bytes(&mut chave).ok()?;
    Some(chave)
}

pub fn chave_em_hex(chave: &Chave) -> String {
    chave.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// O primeiro frame da conexão: `{"type":"midia.chave","chave":"<64 hex>"}`.
pub fn frame_da_chave(chave: &Chave) -> String {
    serde_json::json!({ "type": TIPO_DO_FRAME_DA_CHAVE, "chave": chave_em_hex(chave) }).to_string()
}

/// O valor do cabeçalho: exatamente 64 hex minúsculos (como o frame manda).
/// Qualquer outra forma é `None`. Decodificar não depende de segredo nenhum.
pub fn chave_do_cabecalho(valor: &[u8]) -> Option<Chave> {
    if valor.len() != TAMANHO_DA_CHAVE * 2 {
        return None;
    }
    let mut chave = [0u8; TAMANHO_DA_CHAVE];
    for (byte, par) in chave.iter_mut().zip(valor.chunks_exact(2)) {
        let [alto, baixo] = par else {
            return None;
        };
        *byte = (valor_do_hex(*alto)? << 4) | valor_do_hex(*baixo)?;
    }
    Some(chave)
}

fn valor_do_hex(c: u8) -> Option<u8> {
    match c {
        b'0'..=b'9' => Some(c - b'0'),
        b'a'..=b'f' => Some(c - b'a' + 10),
        _ => None,
    }
}

/// Compara sem sair no primeiro byte diferente: o tempo não diz quantos bytes
/// do começo a tentativa acertou. `visitar` recebe cada posição lida (no
/// servidor, nada): o teste prova que são sempre as 32.
fn chaves_iguais_contando(a: &Chave, b: &Chave, visitar: &mut dyn FnMut(usize)) -> bool {
    let mut diferenca = 0u8;
    for (posicao, (x, y)) in a.iter().zip(b.iter()).enumerate() {
        visitar(posicao);
        diferenca |= std::hint::black_box(x ^ y);
    }
    std::hint::black_box(diferenca) == 0
}

// --- Estado da sala -------------------------------------------------------------

#[derive(Debug, Default)]
struct Conexao {
    chave: Option<Chave>,
    /// O aparelho (`limit_key`) de onde a conexão veio; `None` = veio pelo
    /// túnel, onde a Cloudflare pode alternar IPv4 e IPv6.
    aparelho: Option<IpAddr>,
    /// Da liberação mais velha para a mais nova: o teto tira as da frente.
    liberadas: VecDeque<String>,
}

impl Conexao {
    fn liberado(&self, id: &str) -> bool {
        self.liberadas.iter().any(|liberado| liberado == id)
    }
}

/// Chaves, liberações e a pasta da aventura de UMA sala (`Room.sons`).
#[derive(Debug, Default)]
pub struct SonsDaSala {
    /// `<pasta canônica da aventura>/midia`; `None` = a rota só dá 404.
    raiz: Option<PathBuf>,
    /// Vez do último `net_sons_aventura`: só a conferência da vez mais nova muda
    /// a raiz (uma pasta de rede lenta não passa por cima da escolha seguinte).
    vez: u64,
    conexoes: HashMap<ClientId, Conexao>,
}

impl SonsDaSala {
    /// A conexão que acabou de entrar, com a chave que foi no primeiro frame.
    pub fn registrar(&mut self, cliente: ClientId, chave: Option<Chave>, aparelho: Option<IpAddr>) {
        self.conexoes.insert(cliente, Conexao { chave, aparelho, liberadas: VecDeque::new() });
    }

    /// Queda ou kick: a chave deixa de valer e as liberações somem. Devolve a
    /// chave que morreu, para cortar as buscas dela (`LimiteDasBuscas`).
    pub fn esquecer(&mut self, cliente: ClientId) -> Option<Chave> {
        self.conexoes.remove(&cliente).and_then(|conexao| conexao.chave)
    }

    /// Libera `ids` (já conferidos por `conferir_ids_para_liberar`) para
    /// `cliente`. O que já estava liberado vira o mais novo. Devolve só os que
    /// eram novos: `desfazer` se o envio falhar, `confirmar` se saiu.
    pub fn liberar(&mut self, cliente: ClientId, ids: &[String]) -> Result<Vec<String>, ErroDosSons> {
        let conexao = self.conexoes.get_mut(&cliente).ok_or(ErroDosSons::ClienteInvalido)?;
        let mut novos: Vec<String> = Vec::new();
        for id in ids {
            match conexao.liberadas.iter().position(|liberado| liberado == id) {
                Some(posicao) => {
                    if let Some(antigo) = conexao.liberadas.remove(posicao) {
                        conexao.liberadas.push_back(antigo);
                    }
                }
                None => {
                    conexao.liberadas.push_back(id.clone());
                    novos.push(id.clone());
                }
            }
        }
        Ok(novos)
    }

    /// O envio saiu: acima do teto, saem as liberações mais velhas. Fica para
    /// depois do envio para um envio que falha não apagar nada que já valia.
    pub fn confirmar(&mut self, cliente: ClientId) {
        if let Some(conexao) = self.conexoes.get_mut(&cliente) {
            while conexao.liberadas.len() > LIBERADAS_MAX_POR_CONEXAO {
                conexao.liberadas.pop_front();
            }
        }
    }

    /// Tira só o que `liberar` acabou de pôr: o que já estava liberado fica.
    pub fn desfazer(&mut self, cliente: ClientId, novos: &[String]) {
        if let Some(conexao) = self.conexoes.get_mut(&cliente) {
            conexao.liberadas.retain(|liberado| !novos.contains(liberado));
        }
    }

    pub fn esta_liberado(&self, cliente: ClientId, id: &str) -> bool {
        self.conexoes.get(&cliente).is_some_and(|conexao| conexao.liberado(id))
    }

    /// Outra aventura (ou nenhuma): toda liberação de antes deixa de valer.
    pub fn definir_raiz(&mut self, raiz: Option<PathBuf>) {
        if self.raiz != raiz {
            for conexao in self.conexoes.values_mut() {
                conexao.liberadas.clear();
            }
            self.raiz = raiz;
        }
    }

    /// Um `net_sons_aventura` começou: a vez dele, pega ANTES da conferência.
    pub fn nova_vez(&mut self) -> u64 {
        // u64 não chega a dar a volta; se desse, só uma vez velha casaria.
        self.vez = self.vez.wrapping_add(1);
        self.vez
    }

    /// `definir_raiz` só se `vez` ainda é a mais nova; devolve se aplicou.
    pub fn definir_raiz_na_vez(&mut self, vez: u64, raiz: Option<PathBuf>) -> bool {
        if vez != self.vez {
            return false;
        }
        self.definir_raiz(raiz);
        true
    }

    pub fn raiz(&self) -> Option<&Path> {
        self.raiz.as_deref()
    }

    /// A conexão dona da chave. Passa por TODAS as chaves, sem parar na que bate.
    pub fn cliente_da_chave(&self, chave: &Chave) -> Option<ClientId> {
        self.cliente_da_chave_contando(chave, &mut |_| ())
    }

    fn cliente_da_chave_contando(&self, chave: &Chave, visitar: &mut dyn FnMut(usize)) -> Option<ClientId> {
        let mut achado = None;
        for (cliente, conexao) in &self.conexoes {
            if let Some(guardada) = &conexao.chave {
                if chaves_iguais_contando(guardada, chave, visitar) {
                    achado = Some(*cliente);
                }
            }
        }
        achado
    }

    /// A pasta de onde ler `id` para quem mostrou `chave` do `aparelho`
    /// (`limit_key` do pedido); `None` = 404. Fora do túnel, a chave só vale no
    /// aparelho que abriu a conexão.
    pub fn autorizar(&self, chave: &Chave, id: &str, aparelho: IpAddr) -> Option<PathBuf> {
        let cliente = self.cliente_da_chave(chave)?;
        let conexao = self.conexoes.get(&cliente)?;
        if conexao.aparelho.is_some_and(|dono| dono != aparelho) || !conexao.liberado(id) {
            return None;
        }
        self.raiz.clone()
    }
}

pub fn eh_id_de_audio(id: &str) -> bool {
    tipo_do_id(id).is_some_and(TipoDeMidia::eh_audio)
}

/// `liberar` do `net_send`: até `LIBERAR_MAX_POR_ENVIO` ids, todos de áudio.
pub fn conferir_ids_para_liberar(ids: &[String]) -> Result<(), ErroDosSons> {
    if ids.len() > LIBERAR_MAX_POR_ENVIO {
        return Err(ErroDosSons::LimiteDeLiberacao);
    }
    if ids.iter().all(|id| eh_id_de_audio(id)) {
        Ok(())
    } else {
        Err(ErroDosSons::MidiaInvalida)
    }
}

// --- Pasta da aventura -------------------------------------------------------------

/// `net_sons_aventura`: a pasta tem de ser absoluta, uma pasta de verdade (não
/// link nem junção) e ter o `adventure.json`. Devolve `<pasta canônica>/midia`.
/// A `midia` não precisa existir ainda (aventura sem som): quem confere o
/// caminho é a leitura, arquivo por arquivo.
pub fn raiz_da_aventura(pasta: &Path) -> Result<PathBuf, ErroDosSons> {
    if !pasta.is_absolute() {
        return Err(ErroDosSons::PastaInvalida);
    }
    let info = std::fs::symlink_metadata(pasta).map_err(|_| ErroDosSons::PastaInvalida)?;
    // `is_dir` do `symlink_metadata` é falso para link e junção (não segue).
    if !info.is_dir() {
        return Err(ErroDosSons::PastaInvalida);
    }
    let marca = std::fs::symlink_metadata(pasta.join(ARQUIVO_DA_AVENTURA)).map_err(|_| ErroDosSons::PastaInvalida)?;
    if !marca.is_file() {
        return Err(ErroDosSons::PastaInvalida);
    }
    let canonica = std::fs::canonicalize(pasta).map_err(|_| ErroDosSons::PastaInvalida)?;
    Ok(canonica.join(PASTA_DE_MIDIA))
}

/// A BIBLIOTECA DE SONS GLOBAL (29/10/2026): `<dados do app>/sons`, com o
/// `sons.json` de todas as aventuras e os áudios em `<dados>/sons/midia`, fora
/// do `<dados>/midia` que `/media` serve sem chave
/// (`client/src/lib/sons/bibliotecaNoDisco.ts`, mesmo nome).
pub const PASTA_DA_BIBLIOTECA_DE_SONS: &str = "sons";

/// `net_sons_aventura` com a biblioteca global: a pasta tem de ser
/// exatamente `<dados>/sons`, uma pasta de verdade (não link nem junção), e
/// não uma pasta qualquer que o webview escolha. Devolve `<pasta canônica>/midia`,
/// a mesma forma de `raiz_da_aventura` (a leitura confere o resto).
pub fn raiz_da_biblioteca(pasta: &Path, dados: &Path) -> Result<PathBuf, ErroDosSons> {
    if !pasta.is_absolute() {
        return Err(ErroDosSons::PastaInvalida);
    }
    let info = std::fs::symlink_metadata(pasta).map_err(|_| ErroDosSons::PastaInvalida)?;
    if !info.is_dir() {
        return Err(ErroDosSons::PastaInvalida);
    }
    let canonica = std::fs::canonicalize(pasta).map_err(|_| ErroDosSons::PastaInvalida)?;
    let esperada = std::fs::canonicalize(dados.join(PASTA_DA_BIBLIOTECA_DE_SONS)).map_err(|_| ErroDosSons::PastaInvalida)?;
    if canonica != esperada {
        return Err(ErroDosSons::PastaInvalida);
    }
    Ok(canonica.join(PASTA_DE_MIDIA))
}

/// A pasta de onde `/sons/{id}` lê: a biblioteca global (com `dados`) ou,
/// como antes dela, a pasta de uma aventura (app antigo, teste).
pub fn raiz_dos_sons(pasta: &Path, dados: Option<&Path>) -> Result<PathBuf, ErroDosSons> {
    if let Some(raiz) = dados.and_then(|dados| raiz_da_biblioteca(pasta, dados).ok()) {
        return Ok(raiz);
    }
    raiz_da_aventura(pasta)
}

// --- Leitura do áudio --------------------------------------------------------------

/// Por que o áudio não saiu. A rota responde o mesmo 404 para todos.
#[derive(Debug, PartialEq, Eq)]
pub enum RecusaDoAudio {
    IdInvalido,
    NaoEncontrado,
    ForaDaPasta,
    GrandeDemais,
    Leitura,
    ConteudoNaoConfere,
}

/// O áudio pronto para sair: o tipo veio da assinatura e o hash bateu.
#[derive(Debug)]
pub struct AudioConferido {
    pub tipo: TipoDeMidia,
    pub tamanho: u64,
    pub pedacos: VecDeque<Bytes>,
}

/// Regra pura do caminho. `raiz` é a guardada (`<aventura canônica>/midia`),
/// `raiz_real` o `canonicalize` dela agora e `real` o do arquivo.
/// - O arquivo real tem de ser exatamente `<raiz_real>/<id>`: link no arquivo
///   leva o caminho real para outro lugar e não passa.
/// - A `raiz_real` tem de continuar na MESMA aventura: uma junção posta no
///   lugar da pasta da aventura depois do `net_sons_aventura` não passa.
///
/// Comparar com `raiz_real`, e não com `raiz`, aceita a `midia` gravada no
/// disco com outra caixa (`Midia`): o Windows a abre, então a rota também.
/// Junção na própria `midia` quem barra é a leitura (`symlink_metadata`); por
/// cima, a `raiz_real` tem de se chamar `midia` (sem diferenciar caixa): uma
/// junção trocada entre a olhada e o `canonicalize` não leva a pasta irmã.
pub fn caminho_real_confere(raiz: &Path, raiz_real: &Path, id: &str, real: &Path) -> bool {
    let chama_midia = raiz_real
        .file_name()
        .and_then(|nome| nome.to_str())
        .is_some_and(|nome| nome.eq_ignore_ascii_case(PASTA_DE_MIDIA));
    chama_midia && raiz_real.parent().is_some() && raiz_real.parent() == raiz.parent() && real == raiz_real.join(id)
}

/// m4a de áudio: a caixa `ftyp` bem formada e com marca de áudio (vídeo MP4,
/// HEIC e AVIF também começam com `ftyp`).
pub fn m4a_de_audio(inicio: &[u8], total: u64) -> bool {
    let Some(tamanho) = inicio.get(0..4).and_then(|b| <[u8; 4]>::try_from(b).ok()).map(u32::from_be_bytes) else {
        return false;
    };
    let marca_ok = inicio.get(8..12).is_some_and(|marca| MARCAS_DE_M4A.iter().any(|aceita| marca == aceita.as_slice()));
    let tamanho_ok =
        tamanho.checked_sub(CAIXA_FTYP_MIN).is_some_and(|resto| resto % MARCA_BYTES == 0) && u64::from(tamanho) <= total;
    inicio.get(4..8) == Some(b"ftyp".as_slice()) && marca_ok && tamanho_ok
}

/// O tipo pela ASSINATURA dos bytes, e só se for o mesmo do id.
pub fn tipo_conferido(inicio: &[u8], total: u64, do_id: TipoDeMidia) -> Option<TipoDeMidia> {
    let tipo = tipo_dos_bytes(inicio).filter(|tipo| *tipo == do_id && tipo.eh_audio())?;
    if tipo == TipoDeMidia::M4a && !m4a_de_audio(inicio, total) {
        return None;
    }
    Some(tipo)
}

/// Lê `<raiz>/<id>` conferido. Bloqueante: roda em `spawn_blocking`.
pub fn ler_audio_conferido(raiz: &Path, id: &str) -> Result<AudioConferido, RecusaDoAudio> {
    let do_id = tipo_do_id(id).filter(|tipo| tipo.eh_audio()).ok_or(RecusaDoAudio::IdInvalido)?;
    // A `midia` tem de ser pasta de verdade: `is_dir` do `symlink_metadata` é
    // falso para link e junção (não segue).
    let info_da_raiz = std::fs::symlink_metadata(raiz).map_err(|_| RecusaDoAudio::NaoEncontrado)?;
    if !info_da_raiz.is_dir() {
        return Err(RecusaDoAudio::ForaDaPasta);
    }
    let raiz_real = std::fs::canonicalize(raiz).map_err(|_| RecusaDoAudio::NaoEncontrado)?;
    let caminho = raiz.join(id);
    // `symlink_metadata` não segue: o próprio arquivo não pode ser link.
    let info = std::fs::symlink_metadata(&caminho).map_err(|_| RecusaDoAudio::NaoEncontrado)?;
    if !info.is_file() {
        return Err(RecusaDoAudio::NaoEncontrado);
    }
    let real = std::fs::canonicalize(&caminho).map_err(|_| RecusaDoAudio::NaoEncontrado)?;
    if !caminho_real_confere(raiz, &raiz_real, id, &real) {
        return Err(RecusaDoAudio::ForaDaPasta);
    }
    let teto = do_id.teto();
    if info.len() > teto {
        return Err(RecusaDoAudio::GrandeDemais);
    }
    let arquivo = std::fs::File::open(&real).map_err(|_| RecusaDoAudio::Leitura)?;
    let (pedacos, tamanho, hash) = ler_em_pedacos(arquivo, teto)?;
    let inicio: &[u8] = match pedacos.front() {
        Some(pedaco) => pedaco.as_ref(),
        None => &[],
    };
    let hash_ok = id.split_once('.').is_some_and(|(nome, _)| nome == hash);
    let tipo = tipo_conferido(inicio, tamanho, do_id).filter(|_| hash_ok).ok_or(RecusaDoAudio::ConteudoNaoConfere)?;
    Ok(AudioConferido { tipo, tamanho, pedacos })
}

/// Lê até `teto` bytes em pedaços, calculando o SHA-256 junto. Um byte além do
/// teto (o arquivo cresceu depois do `metadata`) é recusa.
fn ler_em_pedacos(arquivo: std::fs::File, teto: u64) -> Result<(VecDeque<Bytes>, u64, String), RecusaDoAudio> {
    // `teto` é um dos tetos de `media.rs` (até 15 MB): o `+ 1` não estoura.
    let mut leitor = arquivo.take(teto.saturating_add(1));
    let mut hasher = Sha256::new();
    let mut pedacos = VecDeque::new();
    let mut total: u64 = 0;
    loop {
        let mut pedaco = vec![0u8; PEDACO_DA_LEITURA];
        let lidos = encher(&mut leitor, &mut pedaco)?;
        if lidos == 0 {
            break;
        }
        pedaco.truncate(lidos);
        total = total.checked_add(u64::try_from(lidos).map_err(|_| RecusaDoAudio::GrandeDemais)?).ok_or(RecusaDoAudio::GrandeDemais)?;
        if total > teto {
            return Err(RecusaDoAudio::GrandeDemais);
        }
        hasher.update(&pedaco);
        pedacos.push_back(Bytes::from(pedaco));
        if lidos < PEDACO_DA_LEITURA {
            break;
        }
    }
    let hash: String = hasher.finalize().iter().map(|byte| format!("{byte:02x}")).collect();
    Ok((pedacos, total, hash))
}

/// Enche `buf` até o fim do arquivo; devolve quantos bytes entraram.
fn encher(leitor: &mut impl Read, buf: &mut [u8]) -> Result<usize, RecusaDoAudio> {
    let mut cheio = 0;
    while let Some(resto) = buf.get_mut(cheio..).filter(|resto| !resto.is_empty()) {
        match leitor.read(resto) {
            Ok(0) => break,
            Ok(lidos) => cheio += lidos,
            Err(erro) if erro.kind() == std::io::ErrorKind::Interrupted => {}
            Err(_) => return Err(RecusaDoAudio::Leitura),
        }
    }
    Ok(cheio)
}

// --- Limites de busca -----------------------------------------------------------

/// Taxa por IP (janela deslizante) e buscas simultâneas por chave e na sala.
/// O tempo entra por parâmetro para o teste não depender de relógio.
#[derive(Debug, Default)]
pub struct LimiteDasBuscas {
    por_ip: HashMap<IpAddr, VecDeque<Instant>>,
    /// Buscas em andamento (no máximo `BUSCAS_MAX_NA_SALA`), pela vaga.
    em_voo: HashMap<u64, BuscaEmVoo>,
    proxima_vaga: u64,
}

#[derive(Debug)]
struct BuscaEmVoo {
    /// SHA-256 da chave COMO VEIO no cabeçalho (`None` = sem chave ou torta):
    /// decidido antes de olhar se a chave vale; o segredo não fica guardado.
    chave: Option<ResumoDaChave>,
    /// A conexão HTTP que leva o corpo: `cortar_da_chave` a derruba.
    corte: Arc<Corte>,
}

impl LimiteDasBuscas {
    /// Conta uma busca e devolve a vaga. `Err(espera)` = 429 com `Retry-After`.
    pub fn entrar(&mut self, ip: IpAddr, chave: Option<&Chave>, agora: Instant, corte: Arc<Corte>) -> Result<u64, Duration> {
        if !self.por_ip.contains_key(&ip) && self.por_ip.len() >= IPS_RASTREADOS_MAX {
            self.por_ip.retain(|_, vezes| {
                esquecer_vencidas(vezes, agora);
                !vezes.is_empty()
            });
            if self.por_ip.len() >= IPS_RASTREADOS_MAX {
                return Err(JANELA_DAS_BUSCAS);
            }
        }
        let vezes = self.por_ip.entry(ip).or_default();
        esquecer_vencidas(vezes, agora);
        if vezes.len() >= BUSCAS_MAX_POR_IP {
            let espera = vezes
                .front()
                .map_or(JANELA_DAS_BUSCAS, |primeira| JANELA_DAS_BUSCAS.saturating_sub(agora.saturating_duration_since(*primeira)));
            return Err(espera);
        }
        let resumo = chave.map(resumo_da_chave);
        let da_chave = self.em_voo.values().filter(|busca| busca.chave == resumo).count();
        if da_chave >= BUSCAS_MAX_POR_CHAVE || self.em_voo.len() >= BUSCAS_MAX_NA_SALA {
            return Err(ESPERA_DAS_SIMULTANEAS);
        }
        vezes.push_back(agora);
        let vaga = self.proxima_vaga;
        // u64 não chega a dar a volta; se desse, as vagas em voo (no máximo 6)
        // já teriam saído muito antes.
        self.proxima_vaga = self.proxima_vaga.wrapping_add(1);
        self.em_voo.insert(vaga, BuscaEmVoo { chave: resumo, corte });
        Ok(vaga)
    }

    /// A busca terminou (corpo enviado, cliente saiu, conexão cortada).
    pub fn sair(&mut self, vaga: u64) {
        self.em_voo.remove(&vaga);
    }

    /// Queda ou kick do dono de `chave`: derruba as conexões que levam corpo
    /// para ela. A vaga volta quando o corpo cai, junto com a memória dele (só
    /// zerar a conta deixaria os 15 MB presos e a sala sem teto de memória).
    pub fn cortar_da_chave(&self, chave: &Chave) -> usize {
        let resumo = Some(resumo_da_chave(chave));
        let mut cortadas = 0;
        for busca in self.em_voo.values().filter(|busca| busca.chave == resumo) {
            busca.corte.cortar();
            cortadas += 1;
        }
        cortadas
    }

    pub fn em_voo_na_sala(&self) -> usize {
        self.em_voo.len()
    }

    pub fn ips_rastreados(&self) -> usize {
        self.por_ip.len()
    }
}

fn esquecer_vencidas(vezes: &mut VecDeque<Instant>, agora: Instant) {
    while vezes.front().is_some_and(|vez| agora.saturating_duration_since(*vez) >= JANELA_DAS_BUSCAS) {
        vezes.pop_front();
    }
}

/// Vaga de uma busca: devolvida no `drop`, que acontece quando o CORPO termina
/// de sair (ou o cliente desiste), não quando o handler retorna.
pub struct VagaDeBusca {
    limite: Arc<Mutex<LimiteDasBuscas>>,
    vaga: u64,
    corte: Arc<Corte>,
}

impl VagaDeBusca {
    /// `corte` é o da conexão HTTP que pediu (`ConexaoHttp`).
    pub fn pedir(
        limite: &Arc<Mutex<LimiteDasBuscas>>,
        ip: IpAddr,
        chave: Option<&Chave>,
        agora: Instant,
        corte: Arc<Corte>,
    ) -> Result<Self, Duration> {
        let vaga = lock(limite).entrar(ip, chave, agora, corte.clone())?;
        Ok(Self { limite: limite.clone(), vaga, corte })
    }
}

impl Drop for VagaDeBusca {
    fn drop(&mut self) {
        lock(&self.limite).sair(self.vaga);
    }
}

/// O corpo da resposta 200: os pedaços já conferidos, soltos um a um enquanto
/// saem, e a vaga presa até o último. Passado `PRAZO_TOTAL_DO_CORPO`, o fluxo dá
/// erro (a conexão cai) e o socket da conexão também recusa a escrita seguinte:
/// o prazo vale até quando o hyper, com o buffer cheio, não pede pedaço novo.
/// Soltar o corpo NÃO tira o prazo do socket: o hyper ainda guarda até ~400 KB
/// para escrever. Quem tira é o socket, quando escoa (`Corte::escoou`).
pub struct CorpoDoSom {
    pedacos: VecDeque<Bytes>,
    vence_em: Instant,
    /// Só existe para ser solta junto com o corpo (devolve a vaga).
    _vaga: VagaDeBusca,
}

impl CorpoDoSom {
    pub fn novo(pedacos: VecDeque<Bytes>, vaga: VagaDeBusca, prazo: Duration) -> Self {
        let agora = Instant::now();
        // Prazo que não cabe no relógio vence já: o lado seguro.
        let vence_em = agora.checked_add(prazo).unwrap_or(agora);
        vaga.corte.definir_prazo(Some(vence_em));
        Self { pedacos, vence_em, _vaga: vaga }
    }
}

impl futures_core::Stream for CorpoDoSom {
    type Item = Result<Bytes, io::Error>;

    fn poll_next(self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<Option<Self::Item>> {
        let corpo = self.get_mut();
        if Instant::now() >= corpo.vence_em {
            corpo.pedacos.clear();
            return Poll::Ready(Some(Err(io::Error::new(io::ErrorKind::TimedOut, "prazo total do som"))));
        }
        Poll::Ready(corpo.pedacos.pop_front().map(Ok))
    }

    fn size_hint(&self) -> (usize, Option<usize>) {
        (self.pedacos.len(), Some(self.pedacos.len()))
    }
}

#[cfg(test)]
mod tests;
