//! Quem pode falar com a sala: `Origin` e `Host` conferidos (anti-CSWSH e
//! anti-DNS-rebinding), a conexão que o `cloudflared` repassa pelo túnel e o
//! IP que conta para os limites por aparelho.

use std::net::{IpAddr, Ipv6Addr, SocketAddr};

use axum::http::{header, HeaderMap};

use super::CF_CONNECTING_IP;

/// Anti-CSWSH e anti-DNS-rebinding: `Origin` precisa apontar para o mesmo
/// `Host` e o `Host` precisa ser um IP literal (ou `localhost`), nunca um nome
/// que um site externo possa fazer resolver para a LAN.
pub fn origin_matches_host(headers: &HeaderMap) -> bool {
    let (Some(origin), Some(host)) = (header_str(headers, header::ORIGIN), header_str(headers, header::HOST)) else {
        return false;
    };
    let Some(origin_authority) = origin.strip_prefix("http://").or_else(|| origin.strip_prefix("https://")) else {
        return false;
    };
    origin_authority.eq_ignore_ascii_case(host) && host_is_literal(host)
}

/// Regra do LAN (`origin_matches_host`) ou, com túnel ativo, conexão que o
/// `cloudflared` repassa pelo loopback com `Host` e `Origin` do nome público.
/// O nome é aleatório e só existe enquanto o túnel vive; um site de terceiros
/// não o controla, então a proteção contra DNS rebinding continua valendo.
pub fn origin_allowed(headers: &HeaderMap, peer: SocketAddr, tunnel_host: Option<&str>) -> bool {
    if origin_matches_host(headers) {
        return true;
    }
    let (Some(tunnel), Some(origin)) = (tunnel_host, header_str(headers, header::ORIGIN)) else {
        return false;
    };
    let origin_ok = origin.strip_prefix("https://").is_some_and(|authority| authority.eq_ignore_ascii_case(tunnel));
    peer.ip().is_loopback() && host_is_tunnel(headers, tunnel) && origin_ok
}

/// IP usado para limites por aparelho. Só confia em `Cf-Connecting-Ip` quando a
/// conexão veio do `cloudflared` (loopback) com o `Host` do túnel; de qualquer
/// outro lugar o cabeçalho é forjável e é ignorado.
pub fn effective_client_ip(peer: SocketAddr, headers: &HeaderMap, tunnel_host: Option<&str>) -> IpAddr {
    if !veio_pelo_tunel(peer, headers, tunnel_host) {
        return peer.ip();
    }
    headers
        .get(CF_CONNECTING_IP)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.trim().parse::<IpAddr>().ok())
        .unwrap_or_else(|| peer.ip())
}

/// Conexão que o `cloudflared` repassa pelo loopback com o `Host` do túnel.
pub(super) fn veio_pelo_tunel(peer: SocketAddr, headers: &HeaderMap, tunnel_host: Option<&str>) -> bool {
    peer.ip().is_loopback() && tunnel_host.is_some_and(|tunnel| host_is_tunnel(headers, tunnel))
}

/// Chave dos limites por aparelho (código errado e pendentes). IPv4 como veio;
/// IPv6 pelo prefixo /64, porque um provedor entrega o /64 inteiro a um cliente
/// e trocar de endereço dentro dele é de graça. IPv4-mapeado vira o IPv4.
pub fn limit_key(ip: IpAddr) -> IpAddr {
    match ip {
        IpAddr::V4(_) => ip,
        IpAddr::V6(v6) => match v6.to_ipv4_mapped() {
            Some(v4) => IpAddr::V4(v4),
            None => {
                let [a, b, c, d, ..] = v6.segments();
                IpAddr::V6(Ipv6Addr::new(a, b, c, d, 0, 0, 0, 0))
            }
        },
    }
}

pub(super) fn host_is_tunnel(headers: &HeaderMap, tunnel: &str) -> bool {
    header_str(headers, header::HOST).is_some_and(|host| host_without_port(host).eq_ignore_ascii_case(tunnel))
}

/// `nome:443` vira `nome`; sem sufixo numérico, devolve como veio.
pub(super) fn host_without_port(host: &str) -> &str {
    match host.rsplit_once(':') {
        Some((name, port)) if !port.is_empty() && port.bytes().all(|b| b.is_ascii_digit()) => name,
        _ => host,
    }
}

fn header_str(headers: &HeaderMap, name: header::HeaderName) -> Option<&str> {
    headers.get(name).and_then(|v| v.to_str().ok())
}

fn host_is_literal(host: &str) -> bool {
    if let Ok(addr) = host.parse::<SocketAddr>() {
        return !addr.ip().is_unspecified();
    }
    let name = host.rsplit_once(':').map_or(host, |(name, _)| name);
    name.eq_ignore_ascii_case("localhost") || name.parse::<IpAddr>().is_ok()
}

/// `Host` que é desta sala: IP literal (LAN, loopback) ou o nome do túnel
/// ativo. Nome qualquer é DNS rebinding.
pub(super) fn host_da_sala(headers: &HeaderMap, tunnel_host: Option<&str>) -> bool {
    header_str(headers, header::HOST).is_some_and(host_is_literal)
        || tunnel_host.is_some_and(|tunnel| host_is_tunnel(headers, tunnel))
}
