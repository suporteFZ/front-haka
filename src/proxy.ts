/**
 * Proxy (antigo "middleware" do Next 16): roda antes de cada página.
 *
 * Bloqueio de indexação em ambientes que não são o domínio oficial: manda o cabeçalho
 * `X-Robots-Tag: noindex, nofollow` quando a regra de src/utils/noindex.ts manda bloquear.
 * Ex.: qualquer endereço que não seja hakacadeiras.com.br (NEXT_PUBLIC_SITE_URL), como um
 * subdomínio de testes, não entra no Google; no domínio oficial o site é indexado normalmente.
 * A variável NOINDEX ("true"/"false") força um lado ou outro.
 * O cabeçalho vale mais que a meta tag `robots` das páginas (o Google aplica a regra mais restritiva).
 * Não bloqueie o site no robots.txt: o Google precisa acessar as páginas para ver o noindex.
 * Ver docs/05-funcionalidades/layout-menus-seo.md.
 */
import { NextResponse, type NextRequest } from "next/server";
import { deveBloquearIndexacao } from "@/utils/noindex";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://hakacadeiras.com.br";

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  if (deveBloquearIndexacao(host, SITE_URL, process.env.NOINDEX)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  // Todas as rotas, menos arquivos estáticos do Next
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
