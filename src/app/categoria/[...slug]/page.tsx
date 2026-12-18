import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getStrapiURL, fetchStrapi, getStrapiMedia } from "@/utils/api";
import ProductListing from "@/components/common/ProductListing";
import { ProductCardItem } from "@/components/common/ProductCard";
import { expandProductsForListing, prioritizeFeaturedProducts } from "@/utils/productUtils";
import { SITE_URL, generateBreadcrumbSchema, DEFAULT_OG_IMAGE } from "@/utils/seo";
import JsonLd from "@/components/seo/JsonLd";

interface CategoryPageProps {
  params: Promise<{
    slug: string[];
  }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (!slug || slug.length === 0) {
    return { title: "Categoria | Haka" };
  }

  const currentSlug = slug[slug.length - 1];
  const category = await getCategoryData(currentSlug);

  if (!category) {
    return {
      title: "Categoria não encontrada | Haka",
      robots: { index: false, follow: false },
    };
  }

  const title = `${category.Nome} | Haka - Ergonomia Corporativa`;
  const description =
    category.Texto ||
    `Confira a linha completa de ${category.Nome} da Haka. Soluções ergonômicas de alta performance para ambientes de trabalho corporativos.`;

  const canonicalPath = `/categoria/${slug.join("/")}`;
  const bannerUrl = getStrapiMedia(category.Banner_desktop?.url || category.Banner_mobile?.url);
  const ogImage = bannerUrl ? { url: bannerUrl, alt: category.Nome } : DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${canonicalPath}`,
      siteName: "Haka",
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.url],
    },
  };
}

// Buscar dados da categoria com hierarquia (pais e filhas)
async function getCategoryData(slug: string) {
  try {
    const url = getStrapiURL(
      `/api/categorias?filters[slug][$eq]=${encodeURIComponent(
        slug
      )}&populate[Banner_desktop]=true&populate[Banner_mobile]=true&populate[categoria_pai][populate][categoria_pai]=true&populate[subcategorias]=true&populate[Produtos_destaque][fields][0]=documentId`
    );

    const res = await fetchStrapi(url, { cache: "no-store" });
    if (!res.ok) return null;

    const json = await res.json();
    if (!json.data || json.data.length === 0) return null;

    return json.data[0];
  } catch (error) {
    console.error("Erro ao buscar categoria:", error);
    return null;
  }
}

// Buscar produtos vinculados à categoria ou suas subcategorias
async function getCategoryProducts(
  categorySlug: string,
  subcategorySlugs: string[] = []
): Promise<ProductCardItem[]> {
  try {
    const allSlugs = [categorySlug, ...subcategorySlugs].filter(Boolean);

    const orClauses: string[] = [];
    allSlugs.forEach((s, idx) => {
      const enc = encodeURIComponent(s);
      orClauses.push(`filters[$or][0][categorias][slug][$in][${idx}]=${enc}`);
      orClauses.push(`filters[$or][1][Configuracoes][categorias][slug][$in][${idx}]=${enc}`);
    });

    const filterQuery = orClauses.length > 0 ? `&${orClauses.join("&")}` : "";

    const url = getStrapiURL(
      `/api/produtos?filters[Ativo][$ne]=false${filterQuery}&pagination[pageSize]=100&populate[Variacoes][populate]=*&populate[Configuracoes][populate]=*&populate[Grupos_variacao][populate][Opcoes][populate]=*&populate[marca]=true&populate[categorias]=true&populate[Galeria]=true&populate[Foto_mais_vendidos]=true`
    );

    const res = await fetchStrapi(url, { cache: "no-store" });
    if (!res.ok) return [];

    const json = await res.json();
    let rawItems = json.data || [];

    const totalPages = json.meta?.pagination?.pageCount || 1;
    if (totalPages > 1) {
      const pagePromises = [];
      for (let p = 2; p <= totalPages; p++) {
        const nextUrl = getStrapiURL(
          `/api/produtos?filters[Ativo][$ne]=false${filterQuery}&pagination[page]=${p}&pagination[pageSize]=100&populate[Variacoes][populate]=*&populate[Configuracoes][populate]=*&populate[Grupos_variacao][populate][Opcoes][populate]=*&populate[marca]=true&populate[categorias]=true&populate[Galeria]=true&populate[Foto_mais_vendidos]=true`
        );
        pagePromises.push(
          fetchStrapi(nextUrl, { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.data || [])
            .catch(() => [])
        );
      }
      const otherPages = await Promise.all(pagePromises);
      otherPages.forEach((items) => {
        rawItems = rawItems.concat(items);
      });
    }

    return expandProductsForListing(rawItems, undefined, allSlugs);
  } catch (error) {
    console.error("Erro ao buscar produtos da categoria:", error);
    return [];
  }
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;

  if (!slug || slug.length === 0) {
    notFound();
  }

  // O último slug do array é a categoria atual que estamos visualizando
  const currentSlug = slug[slug.length - 1];
  const category = await getCategoryData(currentSlug);

  if (!category) {
    notFound();
  }

  const subcategories = category.subcategorias || [];
  const subcategorySlugs = subcategories.map((s: any) => s.slug).filter(Boolean);
  // Produtos escolhidos no campo "Produtos_destaque" da categoria aparecem primeiro, na ordem do admin
  const products = prioritizeFeaturedProducts(
    await getCategoryProducts(currentSlug, subcategorySlugs),
    category.Produtos_destaque
  );

  const breadcrumbs = [
    { name: "Início", url: "/" },
    { name: category.Nome, url: `/categoria/${slug.join("/")}` },
  ];

  return (
    <>
      <JsonLd data={generateBreadcrumbSchema(breadcrumbs)} />
      <ProductListing
        title={category.Nome}
        description={category.Texto}
        products={products}
        initialProducts={products}
        categorySlug={currentSlug}
        subcategorySlugs={subcategorySlugs}
      />
    </>
  );
}
