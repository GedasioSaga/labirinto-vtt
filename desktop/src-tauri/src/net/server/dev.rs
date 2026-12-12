//! A página do jogador (`/player`) e o proxy do Vite em `tauri dev`. Com o
//! build embutido a página sai do `AssetSource`; sem ele, vem do Vite servida
//! NA ORIGEM DA SALA, só pela lista fechada de caminhos daqui.

use std::net::IpAddr;
use std::sync::{Arc, OnceLock};
use std::time::Duration;

use axum::extract::State;
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri};
use axum::response::{IntoResponse, Response};

use super::arquivos::{asset_response, CACHE_SEMPRE_CONFERIR};
use super::origem::{host_da_sala, host_is_tunnel, host_without_port};
use super::{Room, DEV_OFFLINE, DEV_ORIGIN, DEV_PLAYER_PATH, DEV_URL_ENV};

pub(super) async fn player_page(State(room): State<Arc<Room>>) -> Response {
    match (room.assets)("player.html") {
        Some(asset) => asset_response(asset, CACHE_SEMPRE_CONFERIR),
        // Em `tauri dev` com `devUrl`, o resolver só acha o build se `client/dist`
        // existia na hora de compilar. Sem ele, a página vem do Vite — mas
        // SERVIDA por esta sala, nunca por redirecionamento.
        //
        // Redirecionar para `localhost:1420` mudava a origem da página: o
        // `location.host` do jogador virava o do Vite, o `socketUrl()` apontava
        // para `ws://localhost:1420/ws`, e o Vite aceita o TCP e nunca responde
        // ao upgrade. O socket ficava pendurado para sempre — sem `open`, sem
        // `close` — e a tela do jogador acusava "A sala X não respondeu" depois
        // de 8 segundos, culpando a sala por um erro que era de endereço.
        // Também quebrava o celular, que não resolve `localhost` do mestre.
        None => dev_proxy(DEV_PLAYER_PATH).await,
    }
}

/// Raiz do Vite a usar agora: `LAB_DEV_URL` quando existe, senão `DEV_ORIGIN`.
/// Lido a cada chamada, não guardado: o teste troca a raiz entre casos, e o
/// custo de uma leitura de ambiente some ao lado de uma ida ao Vite.
///
/// Só loopback. O conteúdo buscado aqui é servido NA ORIGEM DA SALA, a mesma de
/// `/ws`: uma raiz apontada para fora da máquina daria a um terceiro um script
/// rodando com a origem da sala.
fn dev_origin() -> String {
    std::env::var(DEV_URL_ENV).ok().filter(|raiz| dev_origin_loopback(raiz)).unwrap_or_else(|| DEV_ORIGIN.to_owned())
}

fn dev_origin_loopback(raiz: &str) -> bool {
    let Some(autoridade) = raiz.strip_prefix("http://") else {
        return false;
    };
    let host = host_without_port(autoridade).trim_start_matches('[').trim_end_matches(']');
    host.eq_ignore_ascii_case("localhost") || host.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}

/// Cliente reaproveitado do proxy de desenvolvimento. `no_proxy`: o Vite é
/// loopback e um proxy de sistema configurado na máquina não pode entrar no
/// meio.
fn dev_client() -> Option<&'static reqwest::Client> {
    static CLIENT: OnceLock<Option<reqwest::Client>> = OnceLock::new();
    CLIENT
        .get_or_init(|| {
            reqwest::Client::builder()
                .no_proxy()
                // Prazo obrigatório: `reqwest` não põe nenhum sozinho, e outro
                // processo na porta do Vite que aceite o TCP sem responder
                // deixaria `/player` pendurado — o MESMO modo de falha que esta
                // mudança existe para matar.
                .connect_timeout(Duration::from_secs(2))
                .timeout(Duration::from_secs(10))
                .build()
                .ok()
        })
        .as_ref()
}

/// Busca `path` no Vite e devolve como se a sala tivesse servido — mesma
/// origem, então `/ws` existe e o teste de `Origin` passa. Só em build de
/// desenvolvimento; em release o front está embutido e caminho desconhecido é
/// 404 como antes.
pub(super) async fn dev_proxy(path: &str) -> Response {
    if !cfg!(debug_assertions) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let Some(client) = dev_client() else {
        return (StatusCode::BAD_GATEWAY, DEV_OFFLINE).into_response();
    };
    let Ok(upstream) = client.get(format!("{}{path}", dev_origin())).send().await else {
        return (StatusCode::BAD_GATEWAY, DEV_OFFLINE).into_response();
    };
    let status = StatusCode::from_u16(upstream.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
    let mime = upstream
        .headers()
        .get(header::CONTENT_TYPE.as_str())
        .and_then(|value| value.to_str().ok())
        .and_then(|value| HeaderValue::from_str(value).ok())
        .unwrap_or(HeaderValue::from_static("application/octet-stream"));
    let Ok(bytes) = upstream.bytes().await else {
        return (StatusCode::BAD_GATEWAY, DEV_OFFLINE).into_response();
    };
    (
        status,
        [
            (header::CONTENT_TYPE, mime),
            // Mesmo `nosniff` de `asset_response`: o tipo vem do Vite, e o
            // navegador não pode adivinhar outro em cima dele.
            (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
            (header::CACHE_CONTROL, HeaderValue::from_static(CACHE_SEMPRE_CONFERIR)),
        ],
        bytes,
    )
        .into_response()
}

/// O que o proxy de dev aceita buscar. O Vite serve o projeto INTEIRO na porta
/// dele, e a porta dele é loopback; este proxy é a LAN. Sem esta lista, abrir
/// a sala em `tauri dev` daria a qualquer pessoa da rede leitura do repositório
/// do mestre por `/@fs/<caminho absoluto>`. A lista é só o que a página do
/// jogador pede de verdade.
///
/// `/minigames/`: o jogo Godot que o plugin `jogoDoFogoEmDev` do Vite serve
/// (só chega aqui sem pacote instalado; ver `minigame_arquivo`).
const DEV_PREFIXOS: [&str; 8] =
    ["/player.html", "/src/", "/node_modules/", "/@vite/", "/@react-refresh", "/@id/", "/favicon.", "/minigames/"];

/// `/@fs/<caminho absoluto>` é a porta do Vite para o disco inteiro, e o
/// próprio cliente dele precisa de uma: `@vite/client` importa
/// `/@fs/<projeto>/node_modules/vite/dist/client/env.mjs`. Só essa passa —
/// dependência instalada, código público, dentro do projeto.
///
/// Pelo túnel a régua é mais curta: só o `env.mjs` que o `@vite/client` pede
/// de verdade. Pela LAN (já confiada, é a rede do mestre) qualquer dependência
/// instalada passa, porque é lá que o resto do bundler pede módulo por módulo.
fn dev_fs_permitido(path: &str, pelo_tunel: bool) -> bool {
    if !path.starts_with("/@fs/") {
        return false;
    }
    if pelo_tunel {
        path.ends_with("/node_modules/vite/dist/client/env.mjs")
    } else {
        path.contains("/node_modules/")
    }
}

/// Decide pelo CAMINHO, nunca pela linha inteira da requisição.
///
/// Duas armadilhas, as duas medidas contra o Vite real numa revisão de
/// segurança desta mudança, as duas respondendo 200 com arquivo do repositório
/// antes deste conserto:
///
/// 1. `?` — julgar `path_and_query` deixava a QUERY satisfazer a regra:
///    `/@fs/<projeto>/HANDOFF.md?x=/node_modules/` contém `/node_modules/` sem
///    que o arquivo pedido tenha nada a ver com isso.
/// 2. `%` — `Uri` não decodifica nada, então `..` escrito como `%2e%2e`
///    atravessava intacto: `/src/%2e%2e/porta.js` saía do que a página precisa.
///    Nenhum caminho que a página do jogador pede traz `%`, então o sinal de
///    porcentagem é recusado inteiro em vez de decodificado — regra que não tem
///    como errar a decodificação.
fn dev_path_permitido(path: &str, pelo_tunel: bool) -> bool {
    if path.contains("..") || path.contains('\\') || path.contains('%') {
        return false;
    }
    dev_fs_permitido(path, pelo_tunel) || DEV_PREFIXOS.iter().any(|prefixo| path.starts_with(prefixo))
}

/// `/player` já atravessa o túnel (`player_page`, sem checar `Host`): a página
/// do Vite chega, mas antes desta função TODO módulo que ela pede
/// (`/src/player/main.tsx`, `/@vite/client`, ...) levava 404 aqui — o splash
/// "Abrindo a mesa" nunca saía da tela porque o módulo que o remove nunca
/// rodava. A regra agora é "Host literal (LAN/localhost) OU o túnel ativo",
/// não "Host literal E NÃO o túnel": o túnel também precisa da lista de
/// caminhos, só que mais curta (`dev_fs_permitido` acima).
pub(super) fn dev_fallback_permitido(headers: &HeaderMap, tunnel_host: Option<&str>, path: &str) -> bool {
    let pelo_tunel = tunnel_host.is_some_and(|tunnel| host_is_tunnel(headers, tunnel));
    host_da_sala(headers, tunnel_host) && dev_path_permitido(path, pelo_tunel)
}

/// Caminho que nenhuma rota atendeu. Em dev, a página do jogador vinda do Vite
/// pede `/src/...`, `/@vite/client` e `/@react-refresh`: tudo isso passa por
/// aqui. Em release, 404.
pub(super) async fn dev_fallback(State(room): State<Arc<Room>>, method: Method, headers: HeaderMap, uri: Uri) -> Response {
    // Só leitura: o Vite de dev não tem nada que a sala precise escrever.
    if method != Method::GET && method != Method::HEAD {
        return StatusCode::METHOD_NOT_ALLOWED.into_response();
    }
    // O túnel público aponta para ESTA porta (`net/tunnel.rs`). Sem este freio,
    // "Tornar pública" em `tauri dev` levaria o projeto do mestre para a
    // internet junto com a sala. Fora do túnel, exigir `Host` literal é a mesma
    // defesa contra DNS rebinding que `/ws` já tem.
    if !dev_fallback_permitido(&headers, room.tunnel_host().as_deref(), uri.path()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    // A query segue para o Vite (`?v=`, `?t=` são o cache dele), mas NÃO decide
    // nada: quem decide é o caminho, conferido acima.
    let alvo = uri.path_and_query().map_or_else(|| uri.path().to_owned(), |pq| pq.as_str().to_owned());
    dev_proxy(&alvo).await
}
