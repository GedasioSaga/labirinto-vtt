use std::collections::HashMap;
use std::future::Future;
use std::net::{IpAddr, SocketAddr};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant as StdInstant};

use axum::extract::ws::{CloseFrame, Message, WebSocket, WebSocketUpgrade};
use axum::extract::{ConnectInfo, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{any, get};
use axum::Router;
use serde::Serialize;
use serde_json::Value;
use tokio::net::TcpListener;
use tokio::sync::{mpsc, watch, OwnedSemaphorePermit, Semaphore};
use tokio::time::Instant;

use super::animacoes::Pacote;
use super::minigames;
use super::conexao::{vigiar_pedido, ConexaoHttp, LimitesDaSala, ListenerDaSala};
use super::sons::{self, ErroDosSons, LimiteDasBuscas, SonsDaSala};

mod arquivos;
mod dev;
mod origem;

pub use arquivos::is_safe_asset_path;
pub use origem::{effective_client_ip, limit_key, origin_allowed, origin_matches_host};

use arquivos::{
    animacoes_arquivo, animacoes_indice, asset_file, media_file, minigame_arquivo, sons_arquivo, MarcaDoArquivo,
    VIDEOS_CONFERIDOS_MAX,
};
use dev::{dev_fallback, player_page};
use origem::veio_pelo_tunel;

/// Tamanho máximo de uma mensagem recebida de um jogador.
pub const MAX_MESSAGE_BYTES: usize = 64 * 1024;
/// Orçamento de mensagens por segundo por conexão (token bucket).
pub const MAX_MESSAGES_PER_SECOND: f64 = 30.0;
/// Jogadores simultâneos (conexões que já passaram por um `join` válido).
pub const MAX_PLAYERS: usize = 16;
/// Conexões abertas que ainda não mandaram `join` (teto global).
pub const MAX_PENDING: usize = 32;
/// Conexões sem `join` por IP: um só aparelho não esgota as vagas pendentes.
pub const MAX_PENDING_PER_IP: usize = 4;
/// Porta preferida; se ocupada, tenta as próximas `PORT_ATTEMPTS - 1`.
pub const DEFAULT_PORT: u16 = 7777;
pub const PORT_ATTEMPTS: u16 = 10;
/// Tempo para o jogador mandar o `join` depois do upgrade.
const JOIN_TIMEOUT: Duration = Duration::from_secs(5);
/// Fila de saída por conexão; cheia = cliente lento, `send` falha.
const OUTBOX_CAPACITY: usize = 256;
/// PONG DA SALA: o `{"type":"ping"}` do jogador é respondido aqui mesmo, sem
/// esperar a interface do mestre, enquanto o mestre (TS) mandou alguma coisa a
/// esta conexão há menos que isto. Com o app do mestre travado uns segundos, o
/// jogador segue ouvindo o host e não se dá por caído (o prazo dele é 5 s,
/// `SILENCE_DEAD_AFTER_MS` em `playerConnection.ts`), e os pedidos pendentes não
/// somem. Passado o prazo sem nada do mestre (interface morta, ou conexão que
/// ele não reconhece e não fechou), a sala se cala e o jogador volta pelo
/// resume, como antes. O ping continua indo ao TS (prova de vida do lado do
/// mestre), que também responde: pong em dobro não muda nada no jogador.
const PRAZO_DO_PONG_DA_SALA: Duration = Duration::from_secs(15);
/// O mesmo texto do `pong` do TS (`hostSession.ts`, `{ type: 'pong' }`).
const PONG_JSON: &str = r#"{"type":"pong"}"#;
/// Medido em unidades UTF-16, igual ao `string.length` do TS (protocol.ts).
const MAX_NAME_UTF16_UNITS: usize = 32;
/// Código de fechamento WebSocket 1008 (policy violation).
const CLOSE_POLICY: u16 = 1008;
/// Raiz do Vite em `tauri dev` (o mesmo `devUrl` de `tauri.conf.json`).
pub const DEV_ORIGIN: &str = "http://localhost:1420";
/// Variável que troca a raiz do Vite: a porta muda por árvore de trabalho
/// (`client/porta.js`) e o teste precisa apontar para um Vite de mentira.
pub const DEV_URL_ENV: &str = "LAB_DEV_URL";
/// Página do jogador dentro do Vite.
pub const DEV_PLAYER_PATH: &str = "/player.html";
/// Resposta quando o Vite não está no ar e o build também não foi embutido.
const DEV_OFFLINE: &str = "A página do jogador não está disponível: rode o app com `npm run tauri:dev` (Vite no ar) ou gere o build com `npm run build`.";
/// Joins com código errado, por IP efetivo, antes de bloquear.
pub const MAX_BAD_CODES: u32 = 5;
/// Duração do bloqueio e janela em que as falhas se acumulam.
pub const BAD_CODE_BLOCK: Duration = Duration::from_secs(60);
/// Cabeçalho em que a Cloudflare manda o IP real do visitante.
const CF_CONNECTING_IP: &str = "cf-connecting-ip";

pub type ClientId = u64;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum PeerEvent {
    Connected,
    Disconnected,
}

/// Destino dos eventos do servidor (no app, o webview do mestre).
pub trait NetSink: Send + Sync + 'static {
    fn on_message(&self, client_id: ClientId, msg: Value);
    fn on_peer(&self, client_id: ClientId, event: PeerEvent, name: Option<&str>);
}

pub struct Asset {
    pub bytes: Vec<u8>,
    pub mime_type: String,
}

/// Resolve um caminho relativo do build do front (ex.: `player.html`).
pub type AssetSource = Arc<dyn Fn(&str) -> Option<Asset> + Send + Sync>;

enum Outgoing {
    /// Mensagem do mestre (TS): conta como o mestre falando com a conexão.
    Text(String),
    /// Frame que nasce na própria sala (a chave dos sons): não prova que o
    /// mestre conhece a conexão, então não liga o pong da sala.
    DaSala(String),
    Kick,
}

/// Estado de uma sala aberta. Compartilhado entre rotas e comandos.
pub struct Room {
    code: String,
    sink: Arc<dyn NetSink>,
    assets: AssetSource,
    clients: Mutex<HashMap<ClientId, mpsc::Sender<Outgoing>>>,
    next_id: AtomicU64,
    pending: Arc<Semaphore>,
    pending_by_ip: Arc<Mutex<HashMap<IpAddr, usize>>>,
    players: Arc<Semaphore>,
    shutdown_tx: watch::Sender<bool>,
    /// Nome público do Quick Tunnel ativo (ex.: `abc-def.trycloudflare.com`).
    tunnel_host: Mutex<Option<String>>,
    bad_codes: Mutex<BadCodeLimiter>,
    /// Pasta de onde `/media/{id}` lê (`<appData>/midia`); `None` = a rota só dá 404.
    media_dir: Mutex<Option<PathBuf>>,
    /// Vídeos da cutscene já conferidos (hash e assinatura) nesta sala, com o
    /// tamanho e a data do arquivo de quando foram: conferir 500 MB a cada
    /// `Range` seria inviável. Arquivo mudou = confere de novo.
    videos_conferidos: Mutex<HashMap<String, MarcaDoArquivo>>,
    /// Uma conferência de vídeo por vez: dez jogadores pedindo o mesmo vídeo
    /// ao mesmo tempo leem o arquivo uma vez só.
    vez_de_conferir: tokio::sync::Mutex<()>,
    /// Pacote de onde `/animacoes/...` lê (`<appData>/animacoes`); `None` = só 404.
    animacoes: Mutex<Option<Pacote>>,
    /// Pacotes de onde `/minigames/{jogo}/...` lê (`<appData>/minigames/<jogo>`).
    minigames: Mutex<Vec<minigames::Pacote>>,
    /// SONS AO VIVO: chave e liberações por conexão e a pasta da aventura (`sons.rs`).
    sons: Mutex<SonsDaSala>,
    /// Taxa e buscas simultâneas de `/sons/{id}`; a vaga vive no corpo da resposta.
    buscas: Arc<Mutex<LimiteDasBuscas>>,
}

/// Conta joins com código errado por IP. `MAX_BAD_CODES` falhas dentro de
/// `BAD_CODE_BLOCK` bloqueiam o IP por `BAD_CODE_BLOCK`. O tempo entra por
/// parâmetro para os testes não dependerem de relógio.
#[derive(Debug, Default)]
pub struct BadCodeLimiter {
    entries: HashMap<IpAddr, BadCodeEntry>,
}

#[derive(Debug)]
struct BadCodeEntry {
    failures: u32,
    last_failure: StdInstant,
    blocked_until: Option<StdInstant>,
}

impl BadCodeEntry {
    fn expired(&self, now: StdInstant) -> bool {
        let block_over = self.blocked_until.is_none_or(|until| until <= now);
        block_over && now.saturating_duration_since(self.last_failure) >= BAD_CODE_BLOCK
    }
}

impl BadCodeLimiter {
    pub fn is_blocked(&self, ip: IpAddr, now: StdInstant) -> bool {
        self.entries.get(&ip).and_then(|e| e.blocked_until).is_some_and(|until| until > now)
    }

    pub fn record_failure(&mut self, ip: IpAddr, now: StdInstant) {
        // Limpa quem já não conta nem está bloqueado: o mapa só guarda IPs que
        // erraram no último minuto.
        self.entries.retain(|_, e| !e.expired(now));
        let entry =
            self.entries.entry(ip).or_insert(BadCodeEntry { failures: 0, last_failure: now, blocked_until: None });
        if entry.blocked_until.is_some_and(|until| until <= now) {
            entry.blocked_until = None;
            entry.failures = 0;
        }
        entry.failures = entry.failures.saturating_add(1); // contador que para no teto
        entry.last_failure = now;
        if entry.failures >= MAX_BAD_CODES {
            entry.blocked_until = Some(now + BAD_CODE_BLOCK);
            entry.failures = 0;
        }
    }

    pub fn tracked_ips(&self) -> usize {
        self.entries.len()
    }
}

/// Vaga de conexão sem `join`: segura a vaga global e a contagem do IP até o
/// `join` válido (ou o fim da conexão).
struct PendingSlot {
    _permit: OwnedSemaphorePermit,
    ip: IpAddr,
    by_ip: Arc<Mutex<HashMap<IpAddr, usize>>>,
}

impl PendingSlot {
    fn acquire(room: &Room, ip: IpAddr) -> Option<Self> {
        let mut by_ip = lock(&room.pending_by_ip);
        let count = by_ip.entry(ip).or_insert(0);
        if *count >= MAX_PENDING_PER_IP {
            return None;
        }
        let permit = room.pending.clone().try_acquire_owned().ok()?;
        *count += 1;
        Some(Self { _permit: permit, ip, by_ip: room.pending_by_ip.clone() })
    }
}

impl Drop for PendingSlot {
    fn drop(&mut self) {
        let mut by_ip = lock(&self.by_ip);
        if let Some(count) = by_ip.get_mut(&self.ip) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                by_ip.remove(&self.ip);
            }
        }
    }
}

/// Poison só acontece se um panic ocorreu com o lock; os mapas continuam
/// consistentes (operações são inserts/removes atômicos), então seguimos.
pub(crate) fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

#[derive(Debug, PartialEq, Eq)]
pub enum SendError {
    UnknownClient,
    Backlogged,
}

/// Falha de um `net_send` com `liberar`: nada fica liberado e nada sai.
#[derive(Debug, PartialEq, Eq)]
pub enum ErroAoLiberar {
    Envio(SendError),
    Sons(ErroDosSons),
}

impl Room {
    pub fn new(code: String, sink: Arc<dyn NetSink>, assets: AssetSource) -> Arc<Self> {
        let (shutdown_tx, _) = watch::channel(false);
        Arc::new(Self {
            code,
            sink,
            assets,
            clients: Mutex::new(HashMap::new()),
            next_id: AtomicU64::new(1),
            pending: Arc::new(Semaphore::new(MAX_PENDING)),
            pending_by_ip: Arc::new(Mutex::new(HashMap::new())),
            players: Arc::new(Semaphore::new(MAX_PLAYERS)),
            shutdown_tx,
            tunnel_host: Mutex::new(None),
            bad_codes: Mutex::new(BadCodeLimiter::default()),
            media_dir: Mutex::new(None),
            videos_conferidos: Mutex::new(HashMap::new()),
            vez_de_conferir: tokio::sync::Mutex::new(()),
            animacoes: Mutex::new(None),
            minigames: Mutex::new(Vec::new()),
            sons: Mutex::new(SonsDaSala::default()),
            buscas: Arc::new(Mutex::new(LimiteDasBuscas::default())),
        })
    }

    /// `net_sons_aventura` começou: a vez dele (`SonsDaSala::nova_vez`).
    pub fn nova_vez_dos_sons(&self) -> u64 {
        lock(&self.sons).nova_vez()
    }

    /// `net_sons_aventura`: `/sons/{id}` passa a ler só de `raiz` (`<aventura>/midia`,
    /// já validada por `sons::raiz_da_aventura`); `None` = só 404. Outra pasta
    /// revoga todas as liberações. Só vale se `vez` ainda é a mais nova;
    /// devolve se aplicou.
    pub fn definir_aventura_dos_sons(&self, vez: u64, raiz: Option<PathBuf>) -> bool {
        lock(&self.sons).definir_raiz_na_vez(vez, raiz)
    }

    /// A `midia` de onde `/sons/{id}` lê agora.
    pub fn raiz_dos_sons(&self) -> Option<PathBuf> {
        lock(&self.sons).raiz().map(PathBuf::from)
    }

    /// Queda ou kick: a chave morre e as conexões que levavam som para ela
    /// caem (a vaga e a memória voltam quando o corpo cai). Locks em sequência,
    /// nunca um dentro do outro.
    fn esquecer_sons(&self, client_id: ClientId) {
        let chave = lock(&self.sons).esquecer(client_id);
        if let Some(chave) = chave {
            lock(&self.buscas).cortar_da_chave(&chave);
        }
    }

    /// `net_send` com `liberar`: libera os áudios para `client_id` e manda a
    /// mensagem num passo só. Se o envio falha, o que esta chamada liberou é
    /// desfeito (o que já estava liberado fica).
    pub fn send_liberando(&self, client_id: ClientId, msg: &Value, liberar: &[String]) -> Result<(), ErroAoLiberar> {
        sons::conferir_ids_para_liberar(liberar).map_err(ErroAoLiberar::Sons)?;
        let text = msg.to_string();
        // O lock dos sons fica preso durante o `try_send` (síncrono, sem await):
        // nenhuma busca vê a liberação de uma mensagem que acabou não saindo.
        // Ordem dos locks: sons, depois clientes; ninguém pega no sentido inverso.
        let mut sala = lock(&self.sons);
        let novos = sala.liberar(client_id, liberar).map_err(ErroAoLiberar::Sons)?;
        let enviado = match self.client(client_id) {
            Some(tx) => tx.try_send(Outgoing::Text(text)).map_err(|_| SendError::Backlogged),
            None => Err(SendError::UnknownClient),
        };
        if let Err(erro) = enviado {
            sala.desfazer(client_id, &novos);
            return Err(ErroAoLiberar::Envio(erro));
        }
        // Saiu: no teto, só agora saem as liberações mais velhas.
        sala.confirmar(client_id);
        Ok(())
    }

    /// Passa a servir `/media/{id}` desta pasta (ver `media.rs`).
    pub fn set_media_dir(&self, dir: PathBuf) {
        *lock(&self.media_dir) = Some(dir);
    }

    fn media_dir(&self) -> Option<PathBuf> {
        lock(&self.media_dir).clone()
    }

    fn video_ja_conferido(&self, id: &str, marca: &MarcaDoArquivo) -> bool {
        lock(&self.videos_conferidos).get(id) == Some(marca)
    }

    fn marcar_video_conferido(&self, id: &str, marca: MarcaDoArquivo) {
        let mut conferidos = lock(&self.videos_conferidos);
        // Teto: a tabela não cresce sem fim numa sessão longa.
        if conferidos.len() >= VIDEOS_CONFERIDOS_MAX {
            conferidos.clear();
        }
        conferidos.insert(id.to_owned(), marca);
    }

    /// Passa a servir `/animacoes/...` deste pacote (ver `animacoes.rs`).
    pub fn set_animacoes(&self, pacote: Pacote) {
        *lock(&self.animacoes) = Some(pacote);
    }

    fn animacoes(&self) -> Option<Pacote> {
        lock(&self.animacoes).clone()
    }

    /// Passa a servir `/minigames/<jogo>/...` deste pacote (ver `minigames.rs`);
    /// troca o que já houvesse para o mesmo jogo.
    pub fn set_minigame(&self, pacote: minigames::Pacote) {
        let mut pacotes = lock(&self.minigames);
        pacotes.retain(|existente| existente.jogo() != pacote.jogo());
        pacotes.push(pacote);
    }

    fn minigame(&self, jogo: &str) -> Option<minigames::Pacote> {
        lock(&self.minigames).iter().find(|pacote| pacote.jogo() == jogo).cloned()
    }

    pub fn code(&self) -> &str {
        &self.code
    }

    /// Passa a aceitar conexões vindas do túnel com este nome público.
    pub fn set_tunnel_host(&self, host: String) {
        *lock(&self.tunnel_host) = Some(host);
    }

    pub fn clear_tunnel_host(&self) {
        *lock(&self.tunnel_host) = None;
    }

    pub fn tunnel_host(&self) -> Option<String> {
        lock(&self.tunnel_host).clone()
    }

    fn is_blocked(&self, ip: IpAddr) -> bool {
        lock(&self.bad_codes).is_blocked(ip, StdInstant::now())
    }

    fn record_bad_code(&self, ip: IpAddr) {
        lock(&self.bad_codes).record_failure(ip, StdInstant::now());
    }

    pub fn send(&self, client_id: ClientId, msg: &Value) -> Result<(), SendError> {
        let text = msg.to_string();
        let tx = self.client(client_id).ok_or(SendError::UnknownClient)?;
        tx.try_send(Outgoing::Text(text)).map_err(|_| SendError::Backlogged)
    }

    pub fn kick(&self, client_id: ClientId) -> Result<(), SendError> {
        let tx = self.client(client_id).ok_or(SendError::UnknownClient)?;
        // Kick não pode se perder atrás de uma fila cheia: se não couber, o
        // drop do sender (abaixo) também encerra o loop da conexão.
        let _ = tx.try_send(Outgoing::Kick);
        self.lock_clients().remove(&client_id);
        // A chave, as liberações e as buscas dela morrem junto: o kick não
        // espera o socket fechar.
        self.esquecer_sons(client_id);
        Ok(())
    }

    /// Encerra o accept loop e todas as conexões.
    pub fn shutdown(&self) {
        let _ = self.shutdown_tx.send(true);
    }

    fn client(&self, client_id: ClientId) -> Option<mpsc::Sender<Outgoing>> {
        self.lock_clients().get(&client_id).cloned()
    }

    fn lock_clients(&self) -> MutexGuard<'_, HashMap<ClientId, mpsc::Sender<Outgoing>>> {
        lock(&self.clients)
    }
}

/// Abre um listener por IP, todos na mesma porta (tenta `first_port` até
/// `first_port + attempts - 1`). Se algum IP falhar numa porta, tenta a próxima.
pub async fn bind_all(ips: &[IpAddr], first_port: u16, attempts: u16) -> std::io::Result<Vec<TcpListener>> {
    let Some((&first, rest)) = ips.split_first() else {
        return Err(std::io::Error::other("nenhum IP para abrir"));
    };
    let mut last_err = None;
    for offset in 0..attempts {
        let Some(port) = first_port.checked_add(offset) else {
            break;
        };
        let head = match TcpListener::bind(SocketAddr::new(first, port)).await {
            Ok(listener) => listener,
            Err(e) => {
                last_err = Some(e);
                continue;
            }
        };
        // Porta 0: as demais seguem a porta que o SO escolheu para o primeiro.
        let port = head.local_addr()?.port();
        let mut listeners = vec![head];
        for &ip in rest {
            match TcpListener::bind(SocketAddr::new(ip, port)).await {
                Ok(listener) => listeners.push(listener),
                Err(e) => {
                    last_err = Some(e);
                    break;
                }
            }
        }
        if listeners.len() == ips.len() {
            return Ok(listeners);
        }
    }
    Err(last_err.unwrap_or_else(|| std::io::Error::other("nenhuma porta disponível")))
}

/// Tenta `ip:first_port` até `ip:first_port + attempts - 1`.
pub async fn bind(ip: IpAddr, first_port: u16, attempts: u16) -> std::io::Result<TcpListener> {
    let mut last_err = None;
    for offset in 0..attempts {
        let Some(port) = first_port.checked_add(offset) else {
            break;
        };
        match TcpListener::bind(SocketAddr::new(ip, port)).await {
            Ok(listener) => return Ok(listener),
            Err(e) => last_err = Some(e),
        }
    }
    Err(last_err.unwrap_or_else(|| std::io::Error::other("nenhuma porta disponível")))
}

pub fn router(room: Arc<Room>) -> Router {
    Router::new()
        .route("/ws", get(ws_handler))
        .route("/player", get(player_page))
        .route("/assets/{*path}", get(asset_file))
        .route("/media/{id}", get(media_file))
        // `any`: método errado também é o mesmo 404 da rota, não um 405.
        .route("/sons/{id}", any(sons_arquivo))
        // A rota fixa vence a com parâmetro: `indice.json` nunca cai em `{nome}`.
        .route("/animacoes/indice.json", get(animacoes_indice))
        .route("/animacoes/{nome}", get(animacoes_arquivo))
        .route("/minigames/{jogo}/{nome}", get(minigame_arquivo))
        .fallback(dev_fallback)
        // Depois das rotas e do fallback: vale para todos eles.
        .layer(axum::middleware::from_fn(vigiar_pedido))
        .with_state(room)
}

/// Future do servidor; termina quando `room.shutdown()` é chamado. Toda
/// conexão tem os prazos e o teto de `conexao.rs` (`LimitesDaSala`).
pub fn serve(listener: TcpListener, room: Arc<Room>) -> impl Future<Output = std::io::Result<()>> + Send {
    serve_com_limites(listener, room, LimitesDaSala::default())
}

/// `serve` com outro prazo de escrita sem progresso (o teste não espera 30 s).
pub fn serve_com_prazo(
    listener: TcpListener,
    room: Arc<Room>,
    prazo_sem_progresso: Duration,
) -> impl Future<Output = std::io::Result<()>> + Send {
    serve_com_limites(listener, room, LimitesDaSala { sem_progresso: prazo_sem_progresso, ..LimitesDaSala::default() })
}

/// `serve` com outros limites (os testes encurtam os prazos e o teto).
pub fn serve_com_limites(
    listener: TcpListener,
    room: Arc<Room>,
    limites: LimitesDaSala,
) -> impl Future<Output = std::io::Result<()>> + Send {
    let mut shutdown_rx = room.shutdown_tx.subscribe();
    let app = router(room);
    async move {
        axum::serve(ListenerDaSala::novo(listener, limites), app.into_make_service_with_connect_info::<ConexaoHttp>())
            .with_graceful_shutdown(async move {
                let _ = shutdown_rx.wait_for(|stopped| *stopped).await;
            })
            .await
    }
}

async fn ws_handler(
    State(room): State<Arc<Room>>,
    ConnectInfo(conexao): ConnectInfo<ConexaoHttp>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> Response {
    let peer = conexao.par;
    let tunnel_host = room.tunnel_host();
    if !origin_allowed(&headers, peer, tunnel_host.as_deref()) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let ip = limit_key(effective_client_ip(peer, &headers, tunnel_host.as_deref()));
    if room.is_blocked(ip) {
        return StatusCode::TOO_MANY_REQUESTS.into_response();
    }
    let Some(slot) = PendingSlot::acquire(&room, ip) else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    // A chave de mídia fica presa a este aparelho, menos pelo túnel (a
    // Cloudflare pode alternar IPv4 e IPv6 entre o socket e a busca).
    let aparelho = (!veio_pelo_tunel(peer, &headers, tunnel_host.as_deref())).then_some(ip);
    ws.max_message_size(MAX_MESSAGE_BYTES)
        .max_frame_size(MAX_MESSAGE_BYTES)
        .on_upgrade(move |socket| handle_socket(room, socket, slot, aparelho))
}

async fn handle_socket(room: Arc<Room>, mut socket: WebSocket, slot: PendingSlot, aparelho: Option<IpAddr>) {
    let mut shutdown_rx = room.shutdown_tx.subscribe();
    let Some((client_id, name, join_msg)) = await_join(&room, &mut socket, slot.ip).await else {
        return;
    };
    // Só um `join` válido ocupa vaga de jogador; a vaga pendente é liberada aqui.
    let Ok(_player) = room.players.clone().try_acquire_owned() else {
        let _: Option<()> = reject(&mut socket, "room_full").await;
        return;
    };
    drop(slot);
    let (tx, mut rx) = mpsc::channel(OUTBOX_CAPACITY);
    // SONS AO VIVO: a chave da mídia é o PRIMEIRO frame da fila, antes de o
    // mestre saber que a conexão existe (e antes do `welcome` dele).
    let chave = sons::nova_chave();
    if let Some(chave) = &chave {
        // Canal recém-criado, vazio e só nosso: a primeira vaga sempre cabe.
        let _ = tx.try_send(Outgoing::DaSala(sons::frame_da_chave(chave)));
    }
    lock(&room.sons).registrar(client_id, chave, aparelho);
    room.lock_clients().insert(client_id, tx);
    room.sink.on_peer(client_id, PeerEvent::Connected, Some(&name));
    room.sink.on_message(client_id, join_msg);

    let mut bucket = TokenBucket::new(MAX_MESSAGES_PER_SECOND);
    // PONG DA SALA: quando o mestre mandou a última mensagem a esta conexão.
    // `None` até a primeira (o `welcome`): antes disso o mestre ainda não a aceitou.
    let mut mestre_falou_em: Option<Instant> = None;
    loop {
        tokio::select! {
            // O `watch::Ref` não é `Send`; o bloco o descarta antes do próximo await.
            () = async { let _ = shutdown_rx.wait_for(|stopped| *stopped).await; } => {
                let _ = socket.send(close_message("room_closed")).await;
                break;
            }
            outgoing = rx.recv() => match outgoing {
                Some(Outgoing::Text(text)) => {
                    if socket.send(Message::Text(text.into())).await.is_err() {
                        break;
                    }
                    mestre_falou_em = Some(Instant::now());
                }
                Some(Outgoing::DaSala(text)) => {
                    if socket.send(Message::Text(text.into())).await.is_err() {
                        break;
                    }
                }
                // O mestre (TS) já mandou `{"type":"kicked"}`; aqui só o close frame.
                Some(Outgoing::Kick) | None => {
                    let _ = socket.send(close_message("kicked")).await;
                    break;
                }
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Text(text))) => {
                    if !bucket.try_take() {
                        continue; // excesso descartado; o cliente deve limitar a taxa
                    }
                    match parse_object(text.as_str()) {
                        Some(msg) => {
                            // Decide antes de entregar: o `on_message` consome a mensagem.
                            let responde = sala_responde_o_ping(&msg, mestre_falou_em, Instant::now());
                            room.sink.on_message(client_id, msg);
                            if responde && socket.send(Message::Text(PONG_JSON.into())).await.is_err() {
                                break;
                            }
                        }
                        None => {
                            let _ = socket.send(Message::Text(error_json("bad_json").into())).await;
                        }
                    }
                }
                Some(Ok(Message::Binary(_))) => {
                    let _ = socket.send(close_message("binary_not_supported")).await;
                    break;
                }
                Some(Ok(Message::Ping(_) | Message::Pong(_))) => {}
                // Close, erro de protocolo (inclui mensagem > 64 KB) ou fim do stream.
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
            },
        }
    }

    room.lock_clients().remove(&client_id);
    room.esquecer_sons(client_id);
    room.sink.on_peer(client_id, PeerEvent::Disconnected, None);
}

/// Espera a primeira mensagem, que precisa ser `{"type":"join","code","name"}`
/// com o código da sala. Qualquer outra coisa recebe `error` e fecha.
async fn await_join(room: &Room, socket: &mut WebSocket, ip: IpAddr) -> Option<(ClientId, String, Value)> {
    let first = tokio::time::timeout(JOIN_TIMEOUT, socket.recv()).await;
    let text = match first {
        Ok(Some(Ok(Message::Text(text)))) => text,
        Ok(Some(Ok(Message::Close(_)) | Err(_)) | None) => return None,
        Ok(Some(Ok(_))) => return reject(socket, "bad_join").await,
        Err(_) => return reject(socket, "join_timeout").await,
    };
    let Some(msg) = parse_object(text.as_str()) else {
        return reject(socket, "bad_join").await;
    };
    let (Some("join"), Some(code), Some(name)) = (
        msg.get("type").and_then(Value::as_str),
        msg.get("code").and_then(Value::as_str),
        msg.get("name").and_then(Value::as_str),
    ) else {
        return reject(socket, "bad_join").await;
    };
    if !code.trim().eq_ignore_ascii_case(&room.code) {
        // Conta antes de responder: quando o cliente vê o erro, o bloqueio já vale.
        room.record_bad_code(ip);
        return reject(socket, "bad_code").await;
    }
    let Some(name) = sanitize_name(name) else {
        return reject(socket, "bad_name").await;
    };
    let client_id = room.next_id.fetch_add(1, Ordering::Relaxed);
    Some((client_id, name, msg))
}

async fn reject<T>(socket: &mut WebSocket, reason: &str) -> Option<T> {
    let _ = socket.send(Message::Text(error_json(reason).into())).await;
    let _ = socket.send(close_message(reason)).await;
    None
}

pub fn sanitize_name(raw: &str) -> Option<String> {
    let name = raw.trim();
    let units = name.encode_utf16().count();
    if units == 0 || units > MAX_NAME_UTF16_UNITS || name.chars().any(char::is_control) {
        return None;
    }
    Some(name.to_owned())
}

fn parse_object(text: &str) -> Option<Value> {
    serde_json::from_str::<Value>(text).ok().filter(Value::is_object)
}

/// PONG DA SALA: `ping` do jogador (com ou sem `away`) recebe `pong` daqui se o
/// mestre falou com a conexão há menos de `PRAZO_DO_PONG_DA_SALA`. Nunca antes
/// da primeira mensagem do mestre: só quem ele aceitou ouve o pong, como no TS.
fn sala_responde_o_ping(msg: &Value, mestre_falou_em: Option<Instant>, agora: Instant) -> bool {
    msg.get("type").and_then(Value::as_str) == Some("ping")
        && mestre_falou_em.is_some_and(|quando| agora.saturating_duration_since(quando) < PRAZO_DO_PONG_DA_SALA)
}

fn error_json(reason: &str) -> String {
    serde_json::json!({ "type": "error", "reason": reason }).to_string()
}

fn close_message(reason: &str) -> Message {
    Message::Close(Some(CloseFrame { code: CLOSE_POLICY, reason: reason.to_owned().into() }))
}

struct TokenBucket {
    rate: f64,
    tokens: f64,
    last: Instant,
}

impl TokenBucket {
    fn new(rate: f64) -> Self {
        Self { rate, tokens: rate, last: Instant::now() }
    }

    fn try_take(&mut self) -> bool {
        let now = Instant::now();
        let elapsed = now.duration_since(self.last).as_secs_f64();
        self.last = now;
        self.tokens = (self.tokens + elapsed * self.rate).min(self.rate);
        if self.tokens >= 1.0 {
            self.tokens -= 1.0;
            true
        } else {
            false
        }
    }
}

#[cfg(test)]
mod tests;
