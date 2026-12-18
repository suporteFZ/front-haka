/**
 * Acesso ao Strapi (CMS do repositório haka).
 * - getStrapiURL / getStrapiMedia: base = STRAPI_URL > NEXT_PUBLIC_STRAPI_URL > padrão por NODE_ENV.
 * - fetchStrapi: fetch com dois fallbacks (sem parâmetros de Configuracoes; localhost -> produção).
 * Ver docs/02-arquitetura.md e docs/adr/0002-fallback-para-strapi-de-producao.md
 */

/**
 * Endereço do Strapi de produção. Único lugar do código com esse endereço:
 * usado como padrão em produção e como alternativa quando o Strapi local falha.
 */
export const STRAPI_PRODUCAO_URL = "https://admin.hakacadeiras.com.br";
export function getStrapiURL(path = "") {
  const defaultUrl =
    process.env.NODE_ENV === "production"
      ? STRAPI_PRODUCAO_URL
      : "http://localhost:1337";

  const baseUrl = (
    process.env.STRAPI_URL ||
    process.env.NEXT_PUBLIC_STRAPI_URL ||
    defaultUrl
  ).replace(/\/$/, "");

  const cleanPath = path ? (path.startsWith("/") ? path : `/${path}`) : "";
  return `${baseUrl}${cleanPath}`;
}

/**
 * Monta a URL de uma mídia do Strapi. Recebendo texto, sempre devolve texto;
 * recebendo vazio/nulo, devolve null (as sobrecargas abaixo deixam isso claro para o TypeScript).
 */
export function getStrapiMedia(url: string): string;
export function getStrapiMedia(url: string | null | undefined): string | null;
export function getStrapiMedia(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }

  // Se a URL já for absoluta (ex: imagens externas ou S3 no futuro)
  if (url.startsWith("http") || url.startsWith("//")) {
    return url;
  }

  const defaultUrl =
    process.env.NODE_ENV === "production"
      ? STRAPI_PRODUCAO_URL
      : "http://localhost:1337";

  // Adiciona a URL do Strapi como base para imagens relativas
  const baseUrl = (
    process.env.STRAPI_URL ||
    process.env.NEXT_PUBLIC_STRAPI_URL ||
    defaultUrl
  ).replace(/\/$/, "");

  const cleanUrl = url.startsWith("/") ? url : `/${url}`;
  return `${baseUrl}${cleanUrl}`;
}

export function stripConfiguracoesParam(url: string): string {
  try {
    const u = new URL(url);
    const newParams = new URLSearchParams();
    for (const [key, value] of u.searchParams.entries()) {
      if (
        key.includes("Configuracoes") ||
        value.includes("Configuracoes") ||
        key === "populate[categoria]" ||
        key.includes("[categoria]")
      ) {
        continue;
      }
      newParams.append(key, value);
    }
    u.search = newParams.toString();
    return u.toString();
  } catch {
    return url
      .replace(/[?&]populate\[Configuracoes\][^&]*/g, "")
      .replace(/[?&]filters\[.*?\]\[Configuracoes\][^&]*/g, "")
      .replace(/[?&]populate\[categoria\][^&]*/g, "")
      .replace(/[?&]&/g, "?");
  }
}

/** true quando a URL aponta para o Strapi local (desenvolvimento). */
const ehStrapiLocal = (url: string) => url.includes("localhost") || url.includes("127.0.0.1");

/** Troca o endereço do Strapi local pelo de produção. */
const paraProducao = (url: string) =>
  url
    .replace("http://localhost:1337", STRAPI_PRODUCAO_URL)
    .replace("http://127.0.0.1:1337", STRAPI_PRODUCAO_URL);

/**
 * Resposta sem conteúdo: `data` nulo ou lista vazia. No Strapi local isso costuma significar
 * "banco local desatualizado", não "não existe" (ex.: produto que só existe na produção).
 */
async function respostaVazia(res: Response): Promise<boolean> {
  try {
    const json = await res.clone().json();
    return json?.data == null || (Array.isArray(json.data) && json.data.length === 0);
  } catch {
    return false;
  }
}

/**
 * Realiza fetch no Strapi com fallback resiliente para remoção de parâmetros
 * do novo campo `Configuracoes` e fallback para o ambiente remoto de produção
 * quando o Strapi LOCAL falha (404, 500, rede) ou responde sem conteúdo
 * (ex.: Pagina Home não publicada, produto que só existe na produção).
 * URLs que não são locais nunca caem na produção por aqui.
 */
export async function fetchStrapi(url: string, init?: RequestInit): Promise<Response> {
  try {
    const res = await fetch(url, init);
    // Desenvolvimento: o Strapi local respondeu, mas sem o conteúdo pedido. Busca na produção
    // para não misturar fontes (ex.: Home vinda da produção linkando produto que não existe no local).
    if (res.ok && ehStrapiLocal(url) && (await respostaVazia(res))) {
      try {
        const prodRes = await fetch(paraProducao(url), init);
        if (prodRes.ok && !(await respostaVazia(prodRes))) return prodRes;
      } catch {}
      return res;
    }
    if (!res.ok) {
      if (url.includes("Configuracoes")) {
        const fallbackUrl = stripConfiguracoesParam(url);
        const fallbackRes = await fetch(fallbackUrl, init);
        if (fallbackRes.ok) return fallbackRes;
      }
      if ((res.status === 404 || res.status === 500) && ehStrapiLocal(url)) {
        const prodRes = await fetch(paraProducao(url), init);
        if (prodRes.ok) return prodRes;
      }
    }
    return res;
  } catch (err) {
    if (ehStrapiLocal(url)) {
      return fetch(paraProducao(url), init);
    }
    throw err;
  }
}
