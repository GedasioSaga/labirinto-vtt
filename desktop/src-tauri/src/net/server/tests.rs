use axum::http::{header, HeaderValue};

use super::arquivos::{muitos_pedidos, nome_com_hash_do_vite, parece_pagina_html};
use super::dev::dev_fallback_permitido;
use super::*;
use crate::net::sons::VagaDeBusca;

fn headers(origin: Option<&str>, host: &str) -> HeaderMap {
    let mut h = HeaderMap::new();
    h.insert(header::HOST, HeaderValue::from_str(host).unwrap_or(HeaderValue::from_static("x")));
    if let Some(o) = origin {
        h.insert(header::ORIGIN, HeaderValue::from_str(o).unwrap_or(HeaderValue::from_static("x")));
    }
    h
}

#[test]
fn origin_precisa_bater_com_host_ip() {
    assert!(origin_matches_host(&headers(Some("http://192.168.0.5:7777"), "192.168.0.5:7777")));
    assert!(origin_matches_host(&headers(Some("http://localhost:7777"), "localhost:7777")));
    assert!(!origin_matches_host(&headers(Some("http://evil.com"), "192.168.0.5:7777")));
    assert!(!origin_matches_host(&headers(None, "192.168.0.5:7777")));
    // DNS rebinding: Origin == Host, mas Host é um nome.
    assert!(!origin_matches_host(&headers(Some("http://evil.com:7777"), "evil.com:7777")));
}

const TUNNEL: &str = "calm-river-42.trycloudflare.com";

fn loopback() -> SocketAddr {
    SocketAddr::from(([127, 0, 0, 1], 50_000))
}

fn lan_peer() -> SocketAddr {
    SocketAddr::from(([192, 168, 0, 9], 50_000))
}

fn with_cf_ip(mut h: HeaderMap, ip: &str) -> HeaderMap {
    h.insert(CF_CONNECTING_IP, HeaderValue::from_str(ip).unwrap_or(HeaderValue::from_static("x")));
    h
}

/// O que a `player.html` do Vite pede ao abrir (medido no Vite real: o
/// `@vite/client` importa o `env.mjs` por `/@fs/`).
const MODULOS_DA_PAGINA: [&str; 6] = [
    "/src/player/main.tsx",
    "/@vite/client",
    "/@react-refresh",
    "/node_modules/.vite-1420/deps/react.js",
    "/@fs/C:/dev/labirinto/node_modules/vite/dist/client/env.mjs",
    "/favicon.svg",
];

/// Jornada vermelha do "link público fica carregando para sempre": em
/// `tauri dev` o `/player` atravessava o túnel, mas cada módulo que a página
/// pede levava 404 e o splash "Abrindo a mesa" nunca saía da tela.
#[test]
fn link_publico_em_dev_recebe_os_modulos_da_pagina() {
    let tunel = headers(None, TUNNEL);
    for caminho in MODULOS_DA_PAGINA {
        assert!(dev_fallback_permitido(&tunel, Some(TUNNEL), caminho), "pelo túnel, {caminho} levou 404 e a página do jogador não monta");
    }
    let com_porta = headers(None, "Calm-River-42.trycloudflare.com:443");
    assert!(dev_fallback_permitido(&com_porta, Some(TUNNEL), "/src/player/main.tsx"));
}

#[test]
fn link_publico_em_dev_nao_abre_o_disco_do_mestre() {
    let tunel = headers(None, TUNNEL);
    let ataques = [
        "/@fs/C:/Windows/win.ini",
        "/@fs/C:/dev/labirinto/HANDOFF.md",
        // Pela LAN passa (dependência instalada); pela internet, só o
        // arquivo que o cliente do Vite importa.
        "/@fs/C:/dev/labirinto/node_modules/pixi.js/package.json",
        "/@fs/C:/dev/labirinto/node_modules/vite/dist/client/client.mjs",
        "/@fs/C:/dev/labirinto/node_modules/vite/dist/client/env.mjs/../../../../../HANDOFF.md",
        "/@fs/C:/dev/labirinto/node_modules/vite/dist/client/env.mjs%2f..",
        "/package.json",
        "/.env",
        "/",
        "/src/../package.json",
        "/src/%2e%2e/package.json",
    ];
    for caminho in ataques {
        assert!(!dev_fallback_permitido(&tunel, Some(TUNNEL), caminho), "pelo túnel, o proxy de dev aceitou {caminho}");
    }
    // Nome que não é o túnel ativo: DNS rebinding, continua 404.
    let outro = headers(None, "evil-1.trycloudflare.com");
    assert!(!dev_fallback_permitido(&outro, Some(TUNNEL), "/src/player/main.tsx"));
    assert!(!dev_fallback_permitido(&tunel, None, "/src/player/main.tsx"));
}

#[test]
fn lan_em_dev_segue_com_a_lista_de_antes() {
    for tunel in [None, Some(TUNNEL)] {
        let lan = headers(None, "192.168.0.5:7777");
        for caminho in MODULOS_DA_PAGINA {
            assert!(dev_fallback_permitido(&lan, tunel, caminho), "pela LAN, {caminho} passou a levar 404");
        }
        assert!(dev_fallback_permitido(&lan, tunel, "/@fs/C:/dev/labirinto/node_modules/pixi.js/package.json"));
        assert!(!dev_fallback_permitido(&lan, tunel, "/@fs/C:/Windows/win.ini"));
        assert!(!dev_fallback_permitido(&lan, tunel, "/package.json"));
    }
}

#[test]
fn origin_do_tunel_exige_loopback_e_nome_ativo() {
    let tunnel = headers(Some("https://calm-river-42.trycloudflare.com"), TUNNEL);
    assert!(origin_allowed(&tunnel, loopback(), Some(TUNNEL)));
    // Host com porta e maiúsculas continuam sendo o mesmo nome.
    let upper = headers(Some("https://CALM-river-42.trycloudflare.com"), "Calm-River-42.trycloudflare.com:443");
    assert!(origin_allowed(&upper, loopback(), Some(TUNNEL)));
    // Peer fora do loopback: alguém na LAN forjando o Host.
    assert!(!origin_allowed(&tunnel, lan_peer(), Some(TUNNEL)));
    // Sem túnel ativo.
    assert!(!origin_allowed(&tunnel, loopback(), None));
    // Outro nome, mesmo que também seja do trycloudflare.
    let other = headers(Some("https://evil-1.trycloudflare.com"), "evil-1.trycloudflare.com");
    assert!(!origin_allowed(&other, loopback(), Some(TUNNEL)));
    // Host certo, Origin de outro site ou sem https.
    assert!(!origin_allowed(&headers(Some("https://evil.com"), TUNNEL), loopback(), Some(TUNNEL)));
    assert!(!origin_allowed(&headers(Some("http://calm-river-42.trycloudflare.com"), TUNNEL), loopback(), Some(TUNNEL)));
    assert!(!origin_allowed(&headers(None, TUNNEL), loopback(), Some(TUNNEL)));
    // LAN continua como antes, com ou sem túnel.
    let lan = headers(Some("http://192.168.0.5:7777"), "192.168.0.5:7777");
    assert!(origin_allowed(&lan, lan_peer(), Some(TUNNEL)));
    assert!(origin_allowed(&lan, lan_peer(), None));
}

#[test]
fn ip_efetivo_so_confia_no_cloudflare_via_tunel() {
    let real: IpAddr = "203.0.113.7".parse().unwrap_or(IpAddr::from([0, 0, 0, 0]));
    let tunnel = with_cf_ip(headers(Some("https://calm-river-42.trycloudflare.com"), TUNNEL), "203.0.113.7");
    assert_eq!(effective_client_ip(loopback(), &tunnel, Some(TUNNEL)), real);
    // Peer da LAN mandando o cabeçalho: ignorado.
    assert_eq!(effective_client_ip(lan_peer(), &tunnel, Some(TUNNEL)), lan_peer().ip());
    // Loopback com Host diferente do túnel: ignorado.
    let lan_host = with_cf_ip(headers(Some("http://127.0.0.1:7777"), "127.0.0.1:7777"), "203.0.113.7");
    assert_eq!(effective_client_ip(loopback(), &lan_host, Some(TUNNEL)), loopback().ip());
    // Sem túnel ativo: ignorado.
    assert_eq!(effective_client_ip(loopback(), &tunnel, None), loopback().ip());
    // Valor inválido ou ausente: cai no IP do socket.
    let junk = with_cf_ip(headers(None, TUNNEL), "not-an-ip");
    assert_eq!(effective_client_ip(loopback(), &junk, Some(TUNNEL)), loopback().ip());
    assert_eq!(effective_client_ip(loopback(), &headers(None, TUNNEL), Some(TUNNEL)), loopback().ip());
}

fn ip(raw: &str) -> IpAddr {
    raw.parse().unwrap_or(IpAddr::from([0, 0, 0, 0]))
}

#[test]
fn chave_de_limite_agrupa_ipv6_por_64() {
    // IPv4 fica como está.
    assert_eq!(limit_key(ip("203.0.113.7")), ip("203.0.113.7"));
    assert_ne!(limit_key(ip("203.0.113.7")), limit_key(ip("203.0.113.8")));
    // IPv6: mesmo /64 vira a mesma chave, com os 4 segmentos baixos zerados.
    assert_eq!(limit_key(ip("2001:db8:1:2:aaaa:bbbb:cccc:dddd")), ip("2001:db8:1:2::"));
    assert_eq!(limit_key(ip("2001:db8:1:2::1")), limit_key(ip("2001:db8:1:2:ffff:ffff:ffff:ffff")));
    // /64 vizinho é outra chave.
    assert_ne!(limit_key(ip("2001:db8:1:2::1")), limit_key(ip("2001:db8:1:3::1")));
    // IPv4-mapeado vira o IPv4 (não o /64 ::ffff:0:0, que juntaria todo mundo).
    assert_eq!(limit_key(ip("::ffff:203.0.113.9")), ip("203.0.113.9"));
    assert_ne!(limit_key(ip("::ffff:203.0.113.9")), limit_key(ip("::ffff:203.0.113.10")));
    // Bordas: não especificado e loopback continuam distinguíveis.
    assert_eq!(limit_key(ip("::")), ip("::"));
    assert_eq!(limit_key(ip("::1")), ip("::"));
    assert_eq!(limit_key(ip("127.0.0.1")), ip("127.0.0.1"));
}

#[test]
fn limitador_bloqueia_na_quinta_falha_e_expira() {
    let ip = IpAddr::from([10, 0, 0, 1]);
    let other = IpAddr::from([10, 0, 0, 2]);
    let t0 = StdInstant::now();
    let mut limiter = BadCodeLimiter::default();
    for i in 0..(MAX_BAD_CODES - 1) {
        limiter.record_failure(ip, t0 + Duration::from_secs(u64::from(i)));
        assert!(!limiter.is_blocked(ip, t0 + Duration::from_secs(u64::from(i))));
    }
    let t5 = t0 + Duration::from_secs(10);
    limiter.record_failure(ip, t5);
    assert!(limiter.is_blocked(ip, t5));
    assert!(!limiter.is_blocked(other, t5));
    assert!(limiter.is_blocked(ip, t5 + BAD_CODE_BLOCK - Duration::from_millis(1)));
    assert!(!limiter.is_blocked(ip, t5 + BAD_CODE_BLOCK));

    // Falhas espaçadas além da janela não acumulam.
    let mut spaced = BadCodeLimiter::default();
    for i in 0..(MAX_BAD_CODES * 2) {
        let at = t0 + (BAD_CODE_BLOCK + Duration::from_secs(1)) * i;
        spaced.record_failure(ip, at);
        assert!(!spaced.is_blocked(ip, at));
    }

    // Entradas vencidas são removidas na próxima falha registrada.
    let later = t5 + BAD_CODE_BLOCK * 3;
    limiter.record_failure(other, later);
    assert_eq!(limiter.tracked_ips(), 1);
}

#[test]
fn caminho_de_asset_rejeita_traversal() {
    assert!(is_safe_asset_path("player-abc123.js"));
    assert!(!is_safe_asset_path("../secret"));
    assert!(!is_safe_asset_path("a/../../b"));
    assert!(!is_safe_asset_path("..%2fb"));
    assert!(!is_safe_asset_path("a\\b"));
    assert!(!is_safe_asset_path(""));
}

#[test]
fn nome_e_sanitizado() {
    assert_eq!(sanitize_name("  Ana "), Some("Ana".to_owned()));
    assert_eq!(sanitize_name("   "), None);
    assert_eq!(sanitize_name("a\u{0007}b"), None);
    assert_eq!(sanitize_name(&"x".repeat(33)), None);
    // Casa com `string.length` do TS: emoji conta 2, acento conta 1.
    assert!(sanitize_name(&"\u{1F600}".repeat(16)).is_some());
    assert_eq!(sanitize_name(&format!("{}x", "\u{1F600}".repeat(16))), None);
    assert!(sanitize_name(&"é".repeat(32)).is_some());
}

struct SinkMudo;

impl NetSink for SinkMudo {
    fn on_message(&self, _client_id: ClientId, _msg: Value) {}
    fn on_peer(&self, _client_id: ClientId, _event: PeerEvent, _name: Option<&str>) {}
}

type Erro = Box<dyn std::error::Error>;

/// Começo do `client/index.html`: é o que o resolver do Tauri devolve em
/// release para caminho que não existe.
const INDEX_DO_EDITOR: &[u8] = b"<!doctype html>\r\n<html lang=\"pt-BR\">\r\n  <head>";

/// Build de mentira com o fallback do Tauri em release
/// (`AppManager::get_asset`, tauri 2.11): o que não existe vira o
/// `index.html`, com o tipo deduzido do conteúdo (`text/html`).
fn resolver_de_release(path: &str) -> Option<Asset> {
    let (bytes, mime): (&[u8], &str) = match path {
        "player.html" => (b"<!doctype html>\r\n<html lang=\"pt-BR\"><body>jogador", "text/html"),
        "assets/player-6b9PUy9d.js" => (b"import{a as b}from\"./PinSymbolArt-DnFA_kqj.js\";", "text/javascript"),
        // Arquivo de `client/public/assets`: o Vite copia sem hash no nome.
        "assets/porta-rangendo.mp3" => (b"ID3\x04\x00\x00", "audio/mpeg"),
        _ => (INDEX_DO_EDITOR, "text/html"),
    };
    Some(Asset { bytes: bytes.to_vec(), mime_type: mime.to_owned() })
}

async fn sala_de_release() -> Result<SocketAddr, Erro> {
    let room = Room::new("ABC234".to_owned(), Arc::new(SinkMudo), Arc::new(resolver_de_release));
    let listener = bind(IpAddr::from([127, 0, 0, 1]), 0, 1).await?;
    let addr = listener.local_addr()?;
    tokio::spawn(serve(listener, room));
    Ok(addr)
}

/// Status e `Cache-Control` de `GET caminho` na sala.
async fn cache_de(sala: SocketAddr, caminho: &str) -> Result<(u16, String), Erro> {
    let resposta = reqwest::Client::builder().no_proxy().build()?.get(format!("http://{sala}{caminho}")).send().await?;
    let cache = match resposta.headers().get(reqwest::header::CACHE_CONTROL) {
        Some(valor) => valor.to_str()?.to_owned(),
        None => String::new(),
    };
    Ok((resposta.status().as_u16(), cache))
}

/// Jornada do celular que reabre a página do jogador: o chunk com hash vem
/// do cache sem nem perguntar à sala; a página continua conferindo, porque
/// é ela que aponta para os nomes do build atual (cache longo nela = tela
/// branca depois de atualizar o app).
#[tokio::test]
async fn chunk_com_hash_fica_guardado_e_a_pagina_continua_conferindo() -> Result<(), Erro> {
    let sala = sala_de_release().await?;
    assert_eq!(cache_de(sala, "/assets/player-6b9PUy9d.js").await?, (200, "public, max-age=31536000, immutable".to_owned()));
    assert_eq!(cache_de(sala, "/player").await?, (200, "no-cache".to_owned()));
    Ok(())
}

/// Página aberta de um build pedindo o chunk de outro: em release o Tauri
/// responde com o `index.html` (200, como antes). Guardada por um ano, essa
/// resposta ficaria no lugar do chunk mesmo depois que o build dele voltasse.
#[tokio::test]
async fn chunk_que_volta_como_index_html_nao_fica_guardado() -> Result<(), Erro> {
    let sala = sala_de_release().await?;
    assert_eq!(cache_de(sala, "/assets/WebGLRenderer-0ldH4sh1.js").await?, (200, "no-cache".to_owned()));
    Ok(())
}

/// Sem hash no nome, conteúdo novo sairia com o mesmo nome: continua conferindo.
#[tokio::test]
async fn asset_sem_hash_no_nome_continua_conferindo() -> Result<(), Erro> {
    let sala = sala_de_release().await?;
    assert_eq!(cache_de(sala, "/assets/porta-rangendo.mp3").await?, (200, "no-cache".to_owned()));
    Ok(())
}

#[test]
fn nome_com_hash_do_vite_reconhece_o_build_e_recusa_o_resto() {
    // Os 15 nomes de `client/dist/assets` no build de 29/09/2026.
    let do_build = [
        "BitmapFont-Dg2WovPQ.js",
        "BufferResource-DgVDCwmy.js",
        "CanvasRenderer-CHs4d_n6.js",
        "Filter-C-Xp9yWn.js",
        "PinSymbolArt-D6LVVYbC.css",
        "PinSymbolArt-DnFA_kqj.js",
        "RenderTargetSystem-wfv1jQ2b.js",
        "WebGLRenderer-CeIFwG0M.js",
        "WebGPURenderer-Br2fMSIu.js",
        "browserAll-UsrcHHJd.js",
        "main-CHGk2oUA.js",
        "main-DtSnaguN.css",
        "player-6b9PUy9d.js",
        "player-C6DohELb.css",
        "webworkerAll-OtQ9Fee5.js",
    ];
    for nome in do_build {
        assert!(nome_com_hash_do_vite(nome), "{nome} é do build e perdeu o cache longo");
    }
    assert!(nome_com_hash_do_vite("sons/porta-AbCd1234.mp3"), "em subpasta vale o último segmento");
    let sem_hash = [
        "",
        ".js",
        "player.js",
        // Palavra de 8 letras depois do hífen, com e sem hífen dentro.
        "porta-rangendo.mp3",
        "som-da-porta.mp3",
        // Hash de 7; sem o hífen antes do hash.
        "x-AbCd123.js",
        "xAbCd1234.js",
        // Sem extensão; extensão vazia; o hash não fica antes da última extensão.
        "player-6b9PUy9d",
        "player-6b9PUy9d.",
        "player-6b9PUy9d.js.map",
        // Byte fora de ASCII no hash, e corte no meio de um caractere de 2 bytes.
        "x-AbCd12é.js",
        "é1234567.js",
    ];
    for nome in sem_hash {
        assert!(!nome_com_hash_do_vite(nome), "{nome:?} não tem o hash do Vite e ganhou cache longo");
    }
}

#[test]
fn parece_pagina_html_pega_as_paginas_do_build_e_nao_os_arquivos() {
    // As duas páginas reais do front; o Tauri devolve o `index.html` no lugar
    // de chunk que não existe.
    assert!(parece_pagina_html(include_bytes!("../../../../../client/index.html")));
    assert!(parece_pagina_html(include_bytes!("../../../../../client/player.html")));
    assert!(parece_pagina_html(b"\xEF\xBB\xBF\r\n  <!DOCTYPE HTML>"));
    assert!(parece_pagina_html(b"<html lang=\"pt-BR\">"));
    assert!(parece_pagina_html(b"<!-- gerado -->"));
    let arquivos: [&[u8]; 8] = [
        b"",
        b"<",
        b"<!doctype",
        b"import{a as b}from\"./x.js\";",
        b".pe-page{position:relative}",
        b"\x89PNG\r\n\x1a\n",
        b"<svg xmlns=\"http://www.w3.org/2000/svg\">",
        b"<?xml version=\"1.0\"?>",
    ];
    for corpo in arquivos {
        assert!(!parece_pagina_html(corpo), "{:?} foi tratado como página", String::from_utf8_lossy(corpo));
    }
}

const CHAVE_DO_7: sons::Chave = [7; sons::TAMANHO_DA_CHAVE];

/// Sala com o cliente 7 conectado e uma fila de saída de `capacidade`.
fn sala_com_cliente(capacidade: usize) -> (Arc<Room>, mpsc::Receiver<Outgoing>) {
    let room = Room::new("ABC234".to_owned(), Arc::new(SinkMudo), Arc::new(|_: &str| None));
    let (tx, rx) = mpsc::channel(capacidade);
    lock(&room.sons).registrar(7, Some(CHAVE_DO_7), None);
    room.lock_clients().insert(7, tx);
    (room, rx)
}

/// `Retry-After` em segundos inteiros, para cima. Mutação vermelha: sem o
/// arredondamento, 6,1 s vira "6" e o jogador volta cedo demais.
#[test]
fn retry_after_arredonda_para_cima() {
    let segundos = |espera: Duration| {
        let resposta = muitos_pedidos(espera);
        assert_eq!(resposta.status(), StatusCode::TOO_MANY_REQUESTS);
        resposta.headers().get(header::RETRY_AFTER).and_then(|valor| valor.to_str().ok()).map(str::to_owned)
    };
    assert_eq!(segundos(Duration::from_millis(6_100)).as_deref(), Some("7"));
    assert_eq!(segundos(Duration::from_secs(6)).as_deref(), Some("6"));
    assert_eq!(segundos(Duration::from_millis(200)).as_deref(), Some("1"));
    assert_eq!(segundos(Duration::ZERO).as_deref(), Some("1"));
}

/// No teto de liberadas, o `net_send` sai e despeja a mais velha (antes
/// recusava tudo). Mutação vermelha: não chamar `confirmar` depois do envio.
#[test]
fn net_send_no_teto_despeja_a_liberacao_mais_velha() {
    let msg = serde_json::json!({ "type": "som.tocar" });
    let (room, _rx) = sala_com_cliente(64);
    let ids: Vec<String> = (0..sons::LIBERADAS_MAX_POR_CONEXAO).map(|n| format!("{n:064x}.mp3")).collect();
    for lote in ids.chunks(sons::LIBERAR_MAX_POR_ENVIO) {
        assert_eq!(room.send_liberando(7, &msg, lote), Ok(()));
    }
    let novo = format!("{}.ogg", "f".repeat(64));
    assert_eq!(room.send_liberando(7, &msg, std::slice::from_ref(&novo)), Ok(()));
    assert!(lock(&room.sons).esta_liberado(7, &novo));
    assert!(!lock(&room.sons).esta_liberado(7, &ids[0]), "a mais velha ficou: passou do teto");
    assert!(lock(&room.sons).esta_liberado(7, &ids[1]));
}

/// SONS AO VIVO: `net_send` com `liberar` libera no mesmo passo do envio e,
/// se a mensagem não sai, desfaz só o que ele mesmo liberou.
#[test]
fn net_send_libera_antes_e_desfaz_se_falhar() {
    let a = format!("{}.mp3", "a".repeat(64));
    let b = format!("{}.ogg", "b".repeat(64));
    let msg = serde_json::json!({ "type": "som.tocar" });
    let (room, mut rx) = sala_com_cliente(1);
    assert_eq!(room.send_liberando(7, &msg, std::slice::from_ref(&a)), Ok(()));
    assert!(lock(&room.sons).esta_liberado(7, &a));
    // Fila cheia (capacidade 1, nada lido): `b` não fica, `a` (de antes) fica.
    assert_eq!(room.send_liberando(7, &msg, &[a.clone(), b.clone()]), Err(ErroAoLiberar::Envio(SendError::Backlogged)));
    assert!(lock(&room.sons).esta_liberado(7, &a));
    assert!(!lock(&room.sons).esta_liberado(7, &b));
    assert!(matches!(rx.try_recv(), Ok(Outgoing::Text(texto)) if serde_json::from_str::<Value>(&texto).ok().as_ref() == Some(&msg)));
    assert!(rx.try_recv().is_err(), "a mensagem recusada saiu");

    // Sem conexão registrada; registrada nos sons mas fora da lista de envio.
    assert_eq!(room.send_liberando(8, &msg, std::slice::from_ref(&b)), Err(ErroAoLiberar::Sons(ErroDosSons::ClienteInvalido)));
    lock(&room.sons).registrar(9, None, None);
    assert_eq!(room.send_liberando(9, &msg, std::slice::from_ref(&b)), Err(ErroAoLiberar::Envio(SendError::UnknownClient)));
    assert!(!lock(&room.sons).esta_liberado(9, &b));
    // Imagem e excesso: recusa antes de liberar ou mandar qualquer coisa.
    let png = format!("{}.png", "c".repeat(64));
    assert_eq!(room.send_liberando(7, &msg, &[b.clone(), png]), Err(ErroAoLiberar::Sons(ErroDosSons::MidiaInvalida)));
    let demais = vec![b.clone(); sons::LIBERAR_MAX_POR_ENVIO + 1];
    assert_eq!(room.send_liberando(7, &msg, &demais), Err(ErroAoLiberar::Sons(ErroDosSons::LimiteDeLiberacao)));
    assert!(!lock(&room.sons).esta_liberado(7, &b));
}

/// Kick apaga a chave e as liberações na hora, sem esperar o socket fechar,
/// e derruba as conexões que levavam som para a chave dele. Mutação
/// vermelha: `esquecer` sem `cortar_da_chave`.
#[test]
fn kick_esquece_a_conexao_dos_sons() {
    use crate::net::conexao::Corte;
    let a = format!("{}.wav", "a".repeat(64));
    let (room, _rx) = sala_com_cliente(4);
    assert_eq!(room.send_liberando(7, &serde_json::json!({ "type": "x" }), std::slice::from_ref(&a)), Ok(()));
    let ip = IpAddr::from([10, 0, 0, 7]);
    let (corte_do_7, corte_de_outro) = (Arc::new(Corte::default()), Arc::new(Corte::default()));
    let busca_do_7 = VagaDeBusca::pedir(&room.buscas, ip, Some(&CHAVE_DO_7), StdInstant::now(), corte_do_7.clone());
    let busca_de_outro = VagaDeBusca::pedir(&room.buscas, ip, Some(&[8; sons::TAMANHO_DA_CHAVE]), StdInstant::now(), corte_de_outro.clone());
    assert!(busca_do_7.is_ok() && busca_de_outro.is_ok());
    assert_eq!(room.kick(7), Ok(()));
    assert!(!lock(&room.sons).esta_liberado(7, &a));
    assert!(corte_do_7.cortada(), "a busca de quem levou kick seguiu no ar");
    assert!(!corte_de_outro.cortada());
}

/// Sala servindo `/media` da `pasta`, em 127.0.0.1.
async fn sala_com_midia(pasta: PathBuf) -> Result<SocketAddr, Erro> {
    let room = Room::new("ABC234".to_owned(), Arc::new(SinkMudo), Arc::new(resolver_de_release));
    room.set_media_dir(pasta);
    let listener = bind(IpAddr::from([127, 0, 0, 1]), 0, 1).await?;
    let addr = listener.local_addr()?;
    tokio::spawn(serve(listener, room));
    Ok(addr)
}

/// Um mp4 de mentira (`ftyp` no byte 4) de `tamanho` bytes na `pasta`, com o nome pelo hash.
fn mp4_na_pasta(pasta: &std::path::Path, tamanho: usize) -> Result<(String, Vec<u8>), Erro> {
    let mut bytes = b"\x00\x00\x00\x18ftypisom".to_vec();
    bytes.extend((0..tamanho.saturating_sub(bytes.len())).map(|i| u8::try_from(i % 251).unwrap_or(0)));
    let id = format!("{}.mp4", crate::net::media::hash_hex(&bytes));
    std::fs::write(pasta.join(&id), &bytes)?;
    Ok((id, bytes))
}

/// `GET /media/<id>` com o `Range` dado: status, cabeçalhos e corpo.
async fn pedir_video(sala: SocketAddr, id: &str, faixa: Option<&str>) -> Result<(u16, reqwest::header::HeaderMap, Vec<u8>), Erro> {
    let mut pedido = reqwest::Client::builder().no_proxy().build()?.get(format!("http://{sala}/media/{id}"));
    if let Some(faixa) = faixa {
        pedido = pedido.header(reqwest::header::RANGE, faixa);
    }
    let resposta = pedido.send().await?;
    let (status, cabecalhos) = (resposta.status().as_u16(), resposta.headers().clone());
    Ok((status, cabecalhos, resposta.bytes().await?.to_vec()))
}

fn cabecalho<'a>(cabecalhos: &'a reqwest::header::HeaderMap, nome: &str) -> &'a str {
    cabecalhos.get(nome).and_then(|valor| valor.to_str().ok()).unwrap_or("")
}

/// Cutscene (14/11): o vídeo sai inteiro (200) ou pela faixa (206) com os
/// cabeçalhos certos, e a faixa que começa no fim é 416 com `bytes */<tamanho>`.
#[tokio::test]
async fn video_sai_em_200_206_e_416_com_os_cabecalhos_do_range() -> Result<(), Erro> {
    let pasta = std::env::temp_dir().join(format!("labirinto-video-range-{}", std::process::id()));
    std::fs::create_dir_all(&pasta)?;
    let (id, bytes) = mp4_na_pasta(&pasta, 4096)?;
    let sala = sala_com_midia(pasta.clone()).await?;
    let (status, cabecalhos, corpo) = pedir_video(sala, &id, None).await?;
    assert_eq!((status, corpo.len()), (200, 4096));
    assert_eq!(corpo, bytes);
    assert_eq!(cabecalho(&cabecalhos, "content-length"), "4096");
    assert_eq!(cabecalho(&cabecalhos, "accept-ranges"), "bytes");
    assert_eq!(cabecalho(&cabecalhos, "content-type"), "video/mp4");
    for (faixa, inicio, fim) in [("bytes=0-", 0, 4095), ("bytes=1000-1999", 1000, 1999), ("bytes=-500", 3596, 4095)] {
        let (status, cabecalhos, corpo) = pedir_video(sala, &id, Some(faixa)).await?;
        assert_eq!(status, 206, "{faixa}");
        assert_eq!(cabecalho(&cabecalhos, "content-range"), format!("bytes {inicio}-{fim}/4096"), "{faixa}");
        assert_eq!(corpo.as_slice(), bytes.get(inicio..=fim).unwrap_or_default(), "{faixa}");
    }
    let (status, cabecalhos, _) = pedir_video(sala, &id, Some("bytes=4096-")).await?;
    assert_eq!((status, cabecalho(&cabecalhos, "content-range")), (416, "bytes */4096"));
    std::fs::remove_dir_all(&pasta)?;
    Ok(())
}

/// O hash é conferido uma vez por arquivo; trocado no disco com o mesmo
/// nome (tamanho e data mudam), confere de novo e o conteúdo que não bate é 404.
#[tokio::test]
async fn video_trocado_no_disco_e_conferido_de_novo() -> Result<(), Erro> {
    let pasta = std::env::temp_dir().join(format!("labirinto-video-trocado-{}", std::process::id()));
    std::fs::create_dir_all(&pasta)?;
    let (id, bytes) = mp4_na_pasta(&pasta, 2048)?;
    let sala = sala_com_midia(pasta.clone()).await?;
    assert_eq!(pedir_video(sala, &id, None).await?.0, 200);
    let mut trocado = bytes.clone();
    trocado.extend_from_slice(b"mais um pouco");
    std::fs::write(pasta.join(&id), &trocado)?;
    assert_eq!(pedir_video(sala, &id, None).await?.0, 404);
    std::fs::write(pasta.join(&id), &bytes)?;
    assert_eq!(pedir_video(sala, &id, Some("bytes=0-")).await?.0, 206);
    std::fs::remove_dir_all(&pasta)?;
    Ok(())
}

/// PONG DA SALA (conserto de 18/11/2026, jogador caía da batalha com o
/// mestre ocupado): a sala responde o `ping` só depois da primeira mensagem
/// do mestre e enquanto ele falou há menos de `PRAZO_DO_PONG_DA_SALA`.
#[test]
fn sala_responde_o_ping_so_depois_do_mestre_e_dentro_do_prazo() {
    let ping = serde_json::json!({ "type": "ping" });
    let ausente = serde_json::json!({ "type": "ping", "away": true });
    let outra = serde_json::json!({ "type": "token.move" });
    let quando = Instant::now();
    let logo_depois = quando + Duration::from_secs(1);
    // Antes da primeira mensagem do mestre: só quem ele aceitou ouve o pong.
    assert!(!sala_responde_o_ping(&ping, None, quando));
    assert!(sala_responde_o_ping(&ping, Some(quando), logo_depois));
    assert!(sala_responde_o_ping(&ausente, Some(quando), logo_depois));
    assert!(!sala_responde_o_ping(&outra, Some(quando), logo_depois));
    // Mestre calado há 15 s ou mais: a sala não fala por ele.
    assert!(!sala_responde_o_ping(&ping, Some(quando), quando + PRAZO_DO_PONG_DA_SALA));
    // `agora` antes de `quando` satura em zero: responde.
    assert!(sala_responde_o_ping(&ping, Some(logo_depois), quando));
}
