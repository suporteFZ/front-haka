import type { MetadataRoute } from "next";
import { SITE_URL } from "@/utils/seo";
import { getStrapiURL, fetchStrapi } from "@/utils/api";

export const revalidate = 3600; // Revalida a cada 1 hora

/**
 * Busca TODAS as páginas de uma coleção do Strapi (100 itens por página, o máximo da API).
 * Antes o sitemap lia só a primeira página e deixava de fora itens acima de 100.
 */
async function buscarTodos(caminho: string): Promise<any[]> {
  const sep = caminho.includes("?") ? "&" : "?";
  const pagina = async (n: number) => {
    const res = await fetchStrapi(getStrapiURL(`${caminho}${sep}pagination[pageSize]=100&pagination[page]=${n}`), {
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`Strapi respondeu ${res.status} em ${caminho}`);
    return res.json();
  };
  const primeira = await pagina(1);
  const itens: any[] = [...(primeira?.data || [])];
  const total = primeira?.meta?.pagination?.pageCount || 1;
  for (let n = 2; n <= total; n++) {
    const json = await pagina(n);
    itens.push(...(json?.data || []));
  }
  return itens;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // 1. Páginas Estáticas e Institucionais
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/categoria`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/showroom`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/orcamentos`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  // 2. Produtos Dinâmicos
  let productEntries: MetadataRoute.Sitemap = [];
  try {
    const products = await buscarTodos("/api/produtos?filters[Ativo][$ne]=false&fields[0]=slug&fields[1]=updatedAt");
    {
      productEntries = products
        .filter((p: any) => Boolean(p.slug))
        .map((p: any) => ({
          url: `${SITE_URL}/produto/${p.slug}`,
          lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
          changeFrequency: "weekly" as const,
          priority: 0.9,
        }));
    }
  } catch (error) {
    console.error("Erro ao gerar sitemap de produtos:", error);
  }

  // 3. Categorias Dinâmicas
  let categoryEntries: MetadataRoute.Sitemap = [];
  try {
    const categories = await buscarTodos("/api/categorias?fields[0]=slug&fields[1]=updatedAt");
    {
      categoryEntries = categories
        .filter((c: any) => Boolean(c.slug))
        .map((c: any) => ({
          url: `${SITE_URL}/categoria/${c.slug}`,
          lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }));
    }
  } catch (error) {
    console.error("Erro ao gerar sitemap de categorias:", error);
  }

  // 4. Posts do Blog Dinâmicos
  let postEntries: MetadataRoute.Sitemap = [];
  try {
    const posts = await buscarTodos("/api/posts?fields[0]=slug&fields[1]=updatedAt");
    {
      postEntries = posts
        .filter((post: any) => Boolean(post.slug))
        .map((post: any) => ({
          url: `${SITE_URL}/blog/${post.slug}`,
          lastModified: post.updatedAt ? new Date(post.updatedAt) : now,
          changeFrequency: "monthly" as const,
          priority: 0.8,
        }));
    }
  } catch (error) {
    console.error("Erro ao gerar sitemap de posts:", error);
  }

  // 5. Projetos Dinâmicos
  let projectEntries: MetadataRoute.Sitemap = [];
  try {
    const projects = await buscarTodos("/api/projetos?fields[0]=slug&fields[1]=updatedAt");
    {
      projectEntries = projects
        .filter((proj: any) => Boolean(proj.slug))
        .map((proj: any) => ({
          url: `${SITE_URL}/projetos/${proj.slug}`,
          lastModified: proj.updatedAt ? new Date(proj.updatedAt) : now,
          changeFrequency: "monthly" as const,
          priority: 0.7,
        }));
    }
  } catch (error) {
    console.error("Erro ao gerar sitemap de projetos:", error);
  }

  // 6. Marcas (/marca/<slug>)
  let brandEntries: MetadataRoute.Sitemap = [];
  try {
    const marcas = await buscarTodos("/api/marcas?fields[0]=slug&fields[1]=updatedAt");
    brandEntries = marcas
      .filter((m: any) => Boolean(m.slug))
      .map((m: any) => ({
        url: `${SITE_URL}/marca/${m.slug}`,
        lastModified: m.updatedAt ? new Date(m.updatedAt) : now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));
  } catch (error) {
    console.error("Erro ao gerar sitemap de marcas:", error);
  }

  // /projetos só entra quando há projeto publicado (sem projetos a página responde 404)
  const projetosPage: MetadataRoute.Sitemap =
    projectEntries.length > 0
      ? [{ url: `${SITE_URL}/projetos`, lastModified: now, changeFrequency: "weekly", priority: 0.8 }]
      : [];

  return [
    ...staticPages,
    ...projetosPage,
    ...brandEntries,
    ...productEntries,
    ...categoryEntries,
    ...postEntries,
    ...projectEntries,
  ];
}
