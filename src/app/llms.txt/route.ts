/**
 * /llms.txt — resumo do site em Markdown para assistentes de IA (padrão llmstxt.org).
 * Gerado a partir do Strapi (Global, marcas, categorias e produtos ativos) e renovado a cada 1 hora.
 * Ver docs/05-funcionalidades/layout-menus-seo.md
 */
import { SITE_URL, DEFAULT_DESCRIPTION, textoCurto } from "@/utils/seo";
import { getStrapiURL, fetchStrapi } from "@/utils/api";

export const revalidate = 3600;

async function buscarTodos(caminho: string): Promise<any[]> {
  const sep = caminho.includes("?") ? "&" : "?";
  const itens: any[] = [];
  for (let n = 1; n <= 20; n++) {
    const res = await fetchStrapi(getStrapiURL(`${caminho}${sep}pagination[pageSize]=100&pagination[page]=${n}`), {
      next: { revalidate: 3600 },
    });
    if (!res.ok) break;
    const json = await res.json();
    itens.push(...(json?.data || []));
    if (n >= (json?.meta?.pagination?.pageCount || 1)) break;
  }
  return itens;
}

async function buscarGlobal(): Promise<any> {
  try {
    const res = await fetchStrapi(getStrapiURL("/api/global?populate[0]=Footer.redes_sociais"), {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    return (await res.json())?.data || null;
  } catch {
    return null;
  }
}

const link = (titulo: string, caminho: string, nota?: string) =>
  `- [${titulo}](${SITE_URL}${caminho})${nota ? `: ${nota}` : ""}`;

export async function GET() {
  const [global, marcas, categorias, produtos] = await Promise.all([
    buscarGlobal(),
    buscarTodos("/api/marcas?fields[0]=Nome&fields[1]=slug&sort[0]=Nome:asc").catch(() => []),
    buscarTodos(
      "/api/categorias?fields[0]=Nome&fields[1]=slug&fields[2]=Texto&populate[categoria_pai][fields][0]=slug&sort[0]=Nome:asc"
    ).catch(() => []),
    buscarTodos(
      "/api/produtos?filters[Ativo][$ne]=false&fields[0]=Nome&fields[1]=slug&fields[2]=Subtitulo&populate[marca][fields][0]=Nome&sort[0]=Nome:asc"
    ).catch(() => []),
  ]);

  const footer = global?.Footer || {};
  const redes: string[] = Array.isArray(footer.redes_sociais)
    ? footer.redes_sociais.map((r: any) => r?.Link_rede).filter(Boolean)
    : [];

  const linhas: string[] = [];
  linhas.push("# Haka");
  linhas.push("");
  linhas.push(`> ${DEFAULT_DESCRIPTION}`);
  linhas.push("");
  linhas.push(
    "A Haka vende cadeiras ergonômicas e mobiliário corporativo das marcas parceiras listadas abaixo. " +
      "Os preços são sob consulta: o cliente monta o pedido no site e envia pelo WhatsApp, ou usa o configurador de orçamento."
  );
  linhas.push("");
  linhas.push("## Contato");
  if (footer.telefone || global?.Whatsapp_numero) linhas.push(`- WhatsApp/telefone: ${footer.telefone || global.Whatsapp_numero}`);
  if (footer.email) linhas.push(`- E-mail: ${footer.email}`);
  if (footer.cidade) linhas.push(`- Cidade: ${footer.cidade}`);
  redes.forEach((r) => linhas.push(`- ${r}`));
  linhas.push("");
  linhas.push("## Páginas principais");
  linhas.push(link("Catálogo completo", "/categoria", "todos os produtos, com filtros por linha, marca e preço"));
  linhas.push(link("Monte seu orçamento", "/orcamentos", "configurador com preços e envio do pedido pelo WhatsApp"));
  linhas.push(link("Showroom", "/showroom", "espaço físico para conhecer os produtos"));
  linhas.push(link("Blog", "/blog", "artigos sobre ergonomia e ambientes de trabalho"));

  if (marcas.length > 0) {
    linhas.push("");
    linhas.push("## Marcas");
    marcas
      .filter((m: any) => m?.slug && m?.Nome)
      .forEach((m: any) => linhas.push(link(m.Nome, `/marca/${m.slug}`)));
  }

  const principais = categorias.filter((c: any) => c?.slug && c?.Nome && !c?.categoria_pai);
  if (principais.length > 0) {
    linhas.push("");
    linhas.push("## Categorias e linhas");
    principais.forEach((c: any) => linhas.push(link(c.Nome, `/categoria/${c.slug}`, textoCurto(c.Texto, 140) || undefined)));
  }

  if (produtos.length > 0) {
    linhas.push("");
    linhas.push("## Produtos");
    produtos
      .filter((p: any) => p?.slug && p?.Nome)
      .forEach((p: any) => {
        const nota = [p.marca?.Nome, textoCurto(p.Subtitulo, 120)].filter(Boolean).join(" — ");
        linhas.push(link(p.Nome, `/produto/${p.slug}`, nota || undefined));
      });
  }

  linhas.push("");
  return new Response(linhas.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600",
    },
  });
}
