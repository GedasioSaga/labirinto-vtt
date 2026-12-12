//! As rotas de arquivo da sala: o build do Vite em `/assets`, a mídia em
//! `/media` (imagem, e vídeo em fluxo com `Range`), o áudio em `/sons` (com a
//! chave da conexão), o pacote de animações e o módulo de minigame. Cada uma
//! com o seu `Cache-Control`.

use std::sync::Arc;
use std::time::{Duration, Instant as StdInstant};

use axum::body::Body;
use axum::extract::{ConnectInfo, Path, State};
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri};
use axum::response::{IntoResponse, Response};

use super::dev::{dev_fallback_permitido, dev_proxy};
use super::origem::{effective_client_ip, host_da_sala, limit_key};
use super::{lock, Asset, Room};
use crate::net::conexao::ConexaoHttp;
use crate::net::minigames;
use crate::net::sons::{self, VagaDeBusca};

pub(super) async fn asset_file(State(room): State<Arc<Room>>, Path(path): Path<String>) -> Response {
    if !is_safe_asset_path(&path) {
        return StatusCode::NOT_FOUND.into_response();
    }
    match (room.assets)(&format!("assets/{path}")) {
        Some(asset) => {
            let cache = cache_do_asset(&path, &asset.bytes);
            asset_response(asset, cache)
        }
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

/// Só nomes de arquivo do build do Vite: sem `..`, sem barra invertida, sem
/// segmento vazio ou oculto.
pub fn is_safe_asset_path(path: &str) -> bool {
    !path.is_empty()
        && !path.contains('\\')
        && path.split('/').all(|seg| {
            !seg.is_empty() && !seg.starts_with('.') && seg.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
        })
}

/// `/media/{id}`: a imagem de `<appData>/midia` (item do acervo, retrato da
/// ficha) e o vídeo da cutscene (`video_file`, em fluxo e com `Range`). Toda
/// recusa é o mesmo 404 — id torto, arquivo que falta, grande demais, que não
/// confere ou de áudio —, para não ensinar quais ids existem.
///
/// Áudio (SONS F5d, 24/10): nunca sai aqui, nem sem pasta de mídia. Sai só por
/// `/sons/{id}`, com a chave da conexão e a liberação do host (a música da
/// dança inclusive); o id de áudio nem toca o disco.
pub(super) async fn media_file(State(room): State<Arc<Room>>, Path(id): Path<String>, headers: HeaderMap) -> Response {
    if crate::net::media::tipo_do_id(&id).is_some_and(|tipo| tipo.eh_audio()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let Some(pasta) = room.media_dir() else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if crate::net::media::tipo_do_video(&id).is_some() {
        let faixa = headers.get(header::RANGE).and_then(|valor| valor.to_str().ok());
        return video_file(&room, &pasta, &id, faixa).await.unwrap_or_else(|| StatusCode::NOT_FOUND.into_response());
    }
    match crate::net::media::ler_midia(&pasta, &id).await {
        // `ler_midia` já exige o tipo dos bytes igual ao do id; o filtro é a
        // segunda trava contra áudio.
        Ok((bytes, tipo)) if !tipo.eh_audio() => media_response(bytes, tipo.mime()),
        Ok(_) | Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

/// O nome é o hash do conteúdo: conteúdo novo é nome novo, então o aparelho
/// guarda por um ano sem perguntar. `private`: cache compartilhado (o da
/// Cloudflare, no link público) não guarda a mídia de uma mesa.
const CACHE_DA_MIDIA: &str = "private, max-age=31536000, immutable";

/// `mime` é sempre um `TipoDeMidia::mime` de imagem (ASCII fixo).
/// `same-origin`: só a página do jogador, servida por esta mesma sala, embute
/// a imagem.
fn media_response(bytes: Vec<u8>, mime: &'static str) -> Response {
    (
        [
            (header::CONTENT_TYPE, HeaderValue::from_static(mime)),
            (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
            (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DA_MIDIA)),
            (header::HeaderName::from_static("cross-origin-resource-policy"), HeaderValue::from_static("same-origin")),
        ],
        bytes,
    )
        .into_response()
}

/// Tamanho e data do arquivo quando o vídeo foi conferido.
pub(super) type MarcaDoArquivo = (u64, Option<std::time::SystemTime>);
/// Vídeos conferidos lembrados por sala (a tabela zera ao passar disso).
pub(super) const VIDEOS_CONFERIDOS_MAX: usize = 256;
/// Pedaço de leitura do vídeo em fluxo.
const PEDACO_DO_FLUXO: usize = 256 * 1024;

/// O vídeo da cutscene (`<64 hex>.<mp4|webm>`), em fluxo e com `Range`: o
/// `<video>` pede pedaços e o jogador que baixa tudo (para tocar junto com os
/// outros) lê de uma vez, sem o arquivo inteiro na memória. A primeira vez de
/// cada arquivo na sala confere hash e assinatura lendo o arquivo todo (em
/// `spawn_blocking`); as seguintes só conferem que o tamanho e a data não
/// mudaram. `None` = o mesmo 404 de toda recusa.
async fn video_file(room: &Room, pasta: &std::path::Path, id: &str, faixa: Option<&str>) -> Option<Response> {
    let caminho = pasta.join(id);
    let info = tokio::fs::metadata(&caminho).await.ok()?;
    if !info.is_file() || info.len() > crate::net::media::MIDIA_VIDEO_MAX_BYTES {
        return None;
    }
    let marca: MarcaDoArquivo = (info.len(), info.modified().ok());
    let tipo = if room.video_ja_conferido(id, &marca) {
        crate::net::media::tipo_do_video(id)?
    } else {
        let _vez = room.vez_de_conferir.lock().await;
        // Outro pedido pode ter conferido enquanto este esperava a vez.
        if room.video_ja_conferido(id, &marca) {
            crate::net::media::tipo_do_video(id)?
        } else {
            let (pasta, id_da_tarefa) = (pasta.to_path_buf(), id.to_owned());
            let conferido = tokio::task::spawn_blocking(move || crate::net::media::conferir_video(&pasta, &id_da_tarefa)).await.ok()?.ok()?;
            if conferido.tamanho != marca.0 {
                return None;
            }
            room.marcar_video_conferido(id, marca);
            conferido.tipo
        }
    };
    let tamanho = marca.0;
    let (status, inicio, quantos) = match crate::net::media::faixa_pedida(faixa, tamanho) {
        crate::net::media::FaixaPedida::Inteiro => (StatusCode::OK, 0, tamanho),
        crate::net::media::FaixaPedida::Parte { inicio, fim } => (StatusCode::PARTIAL_CONTENT, inicio, fim.saturating_sub(inicio).saturating_add(1)),
        crate::net::media::FaixaPedida::ForaDoArquivo => {
            let mut resposta = StatusCode::RANGE_NOT_SATISFIABLE.into_response();
            resposta.headers_mut().insert(header::CONTENT_RANGE, HeaderValue::from_str(&format!("bytes */{tamanho}")).ok()?);
            return Some(resposta);
        }
    };
    let mut arquivo = tokio::fs::File::open(&caminho).await.ok()?;
    if inicio > 0 {
        tokio::io::AsyncSeekExt::seek(&mut arquivo, std::io::SeekFrom::Start(inicio)).await.ok()?;
    }
    let corpo = Body::from_stream(CorpoDoArquivo::novo(arquivo, quantos));
    let mut resposta = Response::new(corpo);
    *resposta.status_mut() = status;
    let cabecalhos = resposta.headers_mut();
    cabecalhos.insert(header::CONTENT_TYPE, HeaderValue::from_static(tipo.mime()));
    cabecalhos.insert(header::CONTENT_LENGTH, HeaderValue::from(quantos));
    cabecalhos.insert(header::ACCEPT_RANGES, HeaderValue::from_static("bytes"));
    cabecalhos.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    cabecalhos.insert(header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DA_MIDIA));
    cabecalhos.insert(header::HeaderName::from_static("cross-origin-resource-policy"), HeaderValue::from_static("same-origin"));
    if status == StatusCode::PARTIAL_CONTENT {
        let fim = inicio.saturating_add(quantos).saturating_sub(1);
        cabecalhos.insert(header::CONTENT_RANGE, HeaderValue::from_str(&format!("bytes {inicio}-{fim}/{tamanho}")).ok()?);
    }
    Some(resposta)
}

/// O corpo do vídeo: lê `restante` bytes do arquivo (já posicionado no começo
/// da faixa) em pedaços de 256 KiB, um por vez, só quando o hyper pede. O
/// arquivo encurtado no meio só termina antes: o `Content-Length` não fecha e
/// o hyper derruba a conexão.
struct CorpoDoArquivo {
    leitor: tokio::io::Take<tokio::fs::File>,
    buffer: Box<[u8]>,
}

impl CorpoDoArquivo {
    fn novo(arquivo: tokio::fs::File, restante: u64) -> Self {
        Self { leitor: tokio::io::AsyncReadExt::take(arquivo, restante), buffer: vec![0_u8; PEDACO_DO_FLUXO].into_boxed_slice() }
    }
}

impl futures_core::Stream for CorpoDoArquivo {
    type Item = Result<axum::body::Bytes, std::io::Error>;

    fn poll_next(self: std::pin::Pin<&mut Self>, cx: &mut std::task::Context<'_>) -> std::task::Poll<Option<Self::Item>> {
        let corpo = self.get_mut();
        let mut lido = tokio::io::ReadBuf::new(&mut corpo.buffer);
        match tokio::io::AsyncRead::poll_read(std::pin::Pin::new(&mut corpo.leitor), cx, &mut lido) {
            std::task::Poll::Pending => std::task::Poll::Pending,
            std::task::Poll::Ready(Err(erro)) => std::task::Poll::Ready(Some(Err(erro))),
            std::task::Poll::Ready(Ok(())) if lido.filled().is_empty() => std::task::Poll::Ready(None),
            std::task::Poll::Ready(Ok(())) => std::task::Poll::Ready(Some(Ok(axum::body::Bytes::copy_from_slice(lido.filled())))),
        }
    }
}

/// `/sons/{id}`: o áudio da aventura aberta, só para a conexão a quem o host o
/// liberou (`sons.rs`). A ordem é a do contrato da F5: método, `Host`, taxa e
/// simultâneas (429, antes de olhar chave e id), chave, liberação, caminho
/// real e, por fim, teto, assinatura e hash. Toda recusa é `recusa_do_som()`,
/// byte a byte igual; nada aqui vai para log.
pub(super) async fn sons_arquivo(
    State(room): State<Arc<Room>>,
    ConnectInfo(conexao): ConnectInfo<ConexaoHttp>,
    method: Method,
    headers: HeaderMap,
    uri: Uri,
) -> Response {
    if method != Method::GET {
        return recusa_do_som();
    }
    let tunnel_host = room.tunnel_host();
    if !host_da_sala(&headers, tunnel_host.as_deref()) {
        return recusa_do_som();
    }
    let ip = limit_key(effective_client_ip(conexao.par, &headers, tunnel_host.as_deref()));
    let chave = headers.get(sons::CABECALHO_DA_CHAVE).and_then(|valor| sons::chave_do_cabecalho(valor.as_bytes()));
    let vaga = match VagaDeBusca::pedir(&room.buscas, ip, chave.as_ref(), StdInstant::now(), conexao.corte) {
        Ok(vaga) => vaga,
        Err(espera) => return muitos_pedidos(espera),
    };
    // O caminho cru, sem decodificar `%`: o id válido não tem nenhum.
    let (Some(chave), Some(id)) = (chave, uri.path().strip_prefix("/sons/")) else {
        return recusa_do_som();
    };
    if !sons::eh_id_de_audio(id) {
        return recusa_do_som();
    }
    let Some(raiz) = lock(&room.sons).autorizar(&chave, id, ip) else {
        return recusa_do_som();
    };
    let id = id.to_owned();
    match tokio::task::spawn_blocking(move || sons::ler_audio_conferido(&raiz, &id)).await {
        Ok(Ok(audio)) => resposta_do_som(audio, vaga),
        Ok(Err(_)) | Err(_) => recusa_do_som(),
    }
}

/// `private, no-store`: a URL não leva a chave, então o que um aparelho
/// guardasse valeria para a próxima sessão; e cache compartilhado (Cloudflare)
/// nunca guarda o som de uma mesa.
const CACHE_DO_SOM: &str = "private, no-store";
/// A resposta depende do cabeçalho da chave, não só da URL.
const VARY_DO_SOM: &str = "X-Labirinto-Chave";

/// A ÚNICA recusa de `/sons/{id}`: 404, corpo vazio, os mesmos cabeçalhos.
fn recusa_do_som() -> Response {
    (
        StatusCode::NOT_FOUND,
        [
            (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
            (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DO_SOM)),
            (header::VARY, HeaderValue::from_static(VARY_DO_SOM)),
        ],
    )
        .into_response()
}

/// 429 com `Retry-After` em segundos inteiros, arredondado para cima (mínimo 1).
pub(super) fn muitos_pedidos(espera: Duration) -> Response {
    // `espera` vem de `sons.rs`: no máximo a janela de 10 s.
    let segundos = espera.as_secs().saturating_add(u64::from(espera.subsec_nanos() > 0)).max(1);
    (
        StatusCode::TOO_MANY_REQUESTS,
        [
            (header::RETRY_AFTER, HeaderValue::from(segundos)),
            (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
            (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DO_SOM)),
            (header::VARY, HeaderValue::from_static(VARY_DO_SOM)),
        ],
    )
        .into_response()
}

/// O 200: tipo pela assinatura (`TipoDeMidia::mime`, ASCII fixo), tamanho
/// exato e o corpo em fluxo. A vaga da busca vai junto com o corpo e só volta
/// quando o último pedaço sair (ou o cliente desistir, ou um prazo vencer).
fn resposta_do_som(audio: sons::AudioConferido, vaga: VagaDeBusca) -> Response {
    let corpo = Body::from_stream(sons::CorpoDoSom::novo(audio.pedacos, vaga, sons::PRAZO_TOTAL_DO_CORPO));
    (
        [
            (header::CONTENT_TYPE, HeaderValue::from_static(audio.tipo.mime())),
            (header::CONTENT_LENGTH, HeaderValue::from(audio.tamanho)),
            (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
            (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DO_SOM)),
            (header::VARY, HeaderValue::from_static(VARY_DO_SOM)),
            (header::HeaderName::from_static("cross-origin-resource-policy"), HeaderValue::from_static("same-origin")),
        ],
        corpo,
    )
        .into_response()
}

/// `/animacoes/indice.json`: o índice do pacote instalado, com a assinatura
/// reconferida agora. O mestre já conferiu; o jogador confia no mestre.
pub(super) async fn animacoes_indice(State(room): State<Arc<Room>>) -> Response {
    let Some(pacote) = room.animacoes() else {
        return StatusCode::NOT_FOUND.into_response();
    };
    match pacote.ler_indice().await {
        Ok(verificado) => (
            [
                (header::CONTENT_TYPE, HeaderValue::from_static("application/json")),
                (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
                (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_SEMPRE_CONFERIR)),
                (header::HeaderName::from_static("cross-origin-resource-policy"), HeaderValue::from_static("same-origin")),
            ],
            verificado.texto,
        )
            .into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

/// `/animacoes/{nome}`: um módulo do pacote, só se o índice assinado o listar
/// e o conteúdo bater com o sha256 dele. Toda recusa é o mesmo 404.
///
/// O nome NÃO leva o hash (`porta-rangendo.js` pode mudar de conteúdo numa
/// versão nova do pacote), então não dá para guardar como imutável: o
/// navegador confere a cada vez, com o sha256 de `ETag`, e recebe 304 sem
/// corpo quando já tem a versão certa.
pub(super) async fn animacoes_arquivo(State(room): State<Arc<Room>>, Path(nome): Path<String>, headers: HeaderMap) -> Response {
    let nao_encontrado = || StatusCode::NOT_FOUND.into_response();
    let Some(pacote) = room.animacoes() else {
        return nao_encontrado();
    };
    let Ok(verificado) = pacote.ler_indice().await else {
        return nao_encontrado();
    };
    let Some(arquivo) = verificado.arquivo(&nome) else {
        return nao_encontrado();
    };
    // O sha256 do índice validado é hex puro: sempre vale como header.
    let Ok(etag) = HeaderValue::from_str(&format!("\"{}\"", arquivo.sha256)) else {
        return nao_encontrado();
    };
    let cabecalhos = [
        (header::CONTENT_TYPE, HeaderValue::from_static("text/javascript; charset=utf-8")),
        (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
        (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DO_MODULO)),
        (header::HeaderName::from_static("cross-origin-resource-policy"), HeaderValue::from_static("same-origin")),
        (header::ETAG, etag.clone()),
    ];
    if headers.get(header::IF_NONE_MATCH) == Some(&etag) {
        return (StatusCode::NOT_MODIFIED, cabecalhos).into_response();
    }
    match pacote.ler_arquivo_de(arquivo).await {
        Ok(bytes) => (cabecalhos, bytes).into_response(),
        Err(_) => nao_encontrado(),
    }
}

/// `private`: o cache da Cloudflare (link público) não guarda o código da
/// mesa; `no-cache`: o navegador confere o `ETag` antes de reusar.
const CACHE_DO_MODULO: &str = "private, no-cache";

/// `/minigames/{jogo}/{nome}`: um arquivo do export web do jogo (`index.html`,
/// `index.wasm`...), só se o índice assinado do pacote instalado o listar e o
/// sha256 bater. Sai como está guardado, em gzip, com `Content-Encoding: gzip`
/// (o navegador descompacta; o motor de 38 MB viaja como ~10 MB) e o tipo pela
/// extensão (`application/wasm`, sem o qual o Godot não carrega). Toda recusa
/// é o mesmo 404. `get` também responde `HEAD` (a tela do jogador confere a
/// entrada antes de abrir o iframe).
///
/// Sem pacote instalado, em `tauri dev`, o arquivo vem do Vite (plugin
/// `jogoDoFogoEmDev`), pelas mesmas regras do `dev_fallback`. Com pacote, ele
/// manda: nome fora do índice é 404, nunca o Vite.
pub(super) async fn minigame_arquivo(
    State(room): State<Arc<Room>>,
    Path((jogo, nome)): Path<(String, String)>,
    headers: HeaderMap,
    uri: Uri,
) -> Response {
    let nao_encontrado = || StatusCode::NOT_FOUND.into_response();
    let tunnel_host = room.tunnel_host();
    if !host_da_sala(&headers, tunnel_host.as_deref()) {
        return nao_encontrado();
    }
    let instalado = match room.minigame(&jogo) {
        Some(pacote) => pacote.ler_indice().await.ok().map(|verificado| (pacote, verificado)),
        None => None,
    };
    let Some((pacote, verificado)) = instalado else {
        let em_dev = cfg!(debug_assertions) && minigames::jogo_conhecido(&jogo).is_some();
        if em_dev && dev_fallback_permitido(&headers, tunnel_host.as_deref(), uri.path()) {
            return dev_proxy(uri.path()).await;
        }
        return nao_encontrado();
    };
    let (Some(arquivo), Some(tipo)) = (verificado.indice.arquivo(&nome), minigames::tipo_do_arquivo(&nome)) else {
        return nao_encontrado();
    };
    let Ok(etag) = HeaderValue::from_str(&format!("\"{}\"", arquivo.sha256)) else {
        return nao_encontrado();
    };
    let cabecalhos = [
        (header::CONTENT_TYPE, HeaderValue::from_static(tipo)),
        (header::CONTENT_ENCODING, HeaderValue::from_static("gzip")),
        (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
        (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_DO_MODULO)),
        (header::HeaderName::from_static("cross-origin-resource-policy"), HeaderValue::from_static("same-origin")),
        (header::ETAG, etag.clone()),
    ];
    if headers.get(header::IF_NONE_MATCH) == Some(&etag) {
        return (StatusCode::NOT_MODIFIED, cabecalhos).into_response();
    }
    match pacote.ler_arquivo_de(arquivo).await {
        Ok(bytes) => (cabecalhos, bytes).into_response(),
        Err(_) => nao_encontrado(),
    }
}

/// `Cache-Control` do que o navegador confere a cada abertura: a `player.html`
/// (é ela que aponta para os nomes do build atual), o proxy de dev e o que em
/// `/assets` não é arquivo do build. Sem `ETag`, conferir é baixar de novo.
pub(super) const CACHE_SEMPRE_CONFERIR: &str = "no-cache";
/// `Cache-Control` dos arquivos do build em `/assets`: o nome leva o hash do
/// conteúdo, então conteúdo novo sai com nome novo e o navegador guarda por um
/// ano sem perguntar (`immutable` vale também para o recarregar).
const CACHE_IMUTAVEL: &str = "public, max-age=31536000, immutable";
/// Tamanho do `[hash]` que o Rollup põe no nome (`player-6b9PUy9d.js`).
const TAMANHO_HASH_VITE: usize = 8;
/// Como começa uma página HTML (comparado sem diferença de caixa).
const MARCAS_DE_HTML: [&[u8]; 3] = [b"<!doctype html", b"<html", b"<!--"];

/// Só o arquivo do build vai com `CACHE_IMUTAVEL`; o resto continua conferindo.
///
/// - Nome sem o hash do Vite: conteúdo novo sairia com o mesmo nome (o que vem
///   de `client/public/assets` é copiado assim) e o celular ficaria com o velho
///   por um ano.
/// - Corpo que é página HTML: em release, o resolver do Tauri responde caminho
///   que não existe com o `index.html` (fallback final de
///   `AppManager::get_asset`, tauri 2.11). Acontece quando uma página aberta de
///   um build pede um chunk de outro; guardada por um ano, essa resposta ficaria
///   no lugar do chunk mesmo depois que o build dele voltasse.
fn cache_do_asset(path: &str, bytes: &[u8]) -> &'static str {
    if nome_com_hash_do_vite(path) && !parece_pagina_html(bytes) {
        CACHE_IMUTAVEL
    } else {
        CACHE_SEMPRE_CONFERIR
    }
}

/// Nome no formato `[name]-[hash].ext` do Vite: os 8 caracteres antes da
/// extensão são base64 de URL, vêm depois de um hífen e têm ao menos uma
/// maiúscula ou um dígito. A última regra separa o hash de uma palavra de 8
/// letras (`porta-rangendo.mp3`); um hash sem maiúscula nem dígito (~0,1% dos
/// nomes) só perde o cache longo.
pub(super) fn nome_com_hash_do_vite(path: &str) -> bool {
    let arquivo = path.rsplit_once('/').map_or(path, |(_, nome)| nome);
    let Some((base, extensao)) = arquivo.rsplit_once('.') else {
        return false;
    };
    let base = base.as_bytes();
    let Some((nome, hash)) = base.len().checked_sub(TAMANHO_HASH_VITE).and_then(|corte| base.split_at_checked(corte)) else {
        return false;
    };
    !extensao.is_empty()
        && nome.ends_with(b"-")
        && hash.iter().all(|&b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        && hash.iter().any(|&b| b.is_ascii_uppercase() || b.is_ascii_digit())
}

/// Corpo que começa como página HTML, depois de BOM e espaço. As páginas do
/// build começam com `<!doctype html>`; JS, CSS, imagem e fonte, não.
pub(super) fn parece_pagina_html(bytes: &[u8]) -> bool {
    let inicio = bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes).trim_ascii_start();
    MARCAS_DE_HTML.iter().any(|marca| inicio.get(..marca.len()).is_some_and(|prefixo| prefixo.eq_ignore_ascii_case(marca)))
}

/// `cache_control` é sempre uma das constantes `CACHE_*` acima: ASCII visível,
/// que `HeaderValue::from_static` aceita sem pânico.
pub(super) fn asset_response(asset: Asset, cache_control: &'static str) -> Response {
    let mime = HeaderValue::from_str(&asset.mime_type).unwrap_or(HeaderValue::from_static("application/octet-stream"));
    (
        [
            (header::CONTENT_TYPE, mime),
            (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
            (header::CACHE_CONTROL, HeaderValue::from_static(cache_control)),
        ],
        asset.bytes,
    )
        .into_response()
}
