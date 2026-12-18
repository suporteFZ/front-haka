/**
 * Regra de bloqueio de indexação (noindex) por ambiente. Usada pelo proxy (src/proxy.ts).
 * Bloqueia quando NOINDEX="true", ou quando NOINDEX não é "false" e o endereço acessado
 * é diferente do domínio oficial (NEXT_PUBLIC_SITE_URL, padrão https://hakacadeiras.com.br).
 * Ver docs/05-funcionalidades/layout-menus-seo.md.
 */

export function normalizarHost(valor: string | null | undefined): string {
  return (valor || "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
}

function hostDaUrl(url: string): string {
  try {
    return normalizarHost(new URL(url).host);
  } catch {
    return "";
  }
}

export function deveBloquearIndexacao(hostAcessado: string, siteUrl: string, noindexEnv?: string): boolean {
  const forcado = (noindexEnv || "").trim().toLowerCase();
  if (forcado === "true") return true;
  if (forcado === "false") return false;
  const oficial = hostDaUrl(siteUrl);
  const atual = normalizarHost(hostAcessado);
  return Boolean(oficial && atual && atual !== oficial);
}
