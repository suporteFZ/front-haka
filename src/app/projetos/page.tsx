import React from "react";
import { Metadata } from "next";
import { getStrapiURL } from "@/utils/api";
import { notFound } from "next/navigation";
import { ProjetoItem, CategoriaProjetoItem } from "@/data/projects";
import ProjectsView from "@/components/projetos/ProjectsView";

import { SITE_URL, generateBreadcrumbSchema } from "@/utils/seo";
import JsonLd from "@/components/seo/JsonLd";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projetos Corporativos & Portfólio | Haka",
  description:
    "Conheça os projetos corporativos desenvolvidos pela Haka. Ambientes completos que transformam a rotina de trabalho em experiência de conforto, sofisticação e produtividade.",
  alternates: {
    canonical: "/projetos",
  },
  openGraph: {
    title: "Projetos Corporativos & Portfólio | Haka",
    description:
      "Conheça os projetos corporativos desenvolvidos pela Haka. Ambientes corporativos completos.",
    url: `${SITE_URL}/projetos`,
    siteName: "Haka",
    type: "website",
  },
};

async function getProjetosPageData(): Promise<{
  projetos: ProjetoItem[];
  categories: CategoriaProjetoItem[];
  headerData: any;
}> {
  try {
    const [projetosRes, paginaRes, categoriasRes] = await Promise.all([
      fetch(
        getStrapiURL(
          "/api/projetos?populate[0]=Logo_cliente&populate[1]=Imagem_capa&populate[2]=Galeria&populate[3]=Itens.Icone&populate[4]=Depoimento&populate[5]=categorias&sort[0]=Ordem:asc&sort[1]=createdAt:desc"
        ),
        { cache: "no-store" }
      ),
      fetch(
        getStrapiURL("/api/pagina-projeto?populate=*"),
        { cache: "no-store" }
      ),
      fetch(
        getStrapiURL("/api/categoria-projetos?sort[0]=Ordem:asc&sort[1]=Nome:asc"),
        { cache: "no-store" }
      ),
    ]);

    let categories: CategoriaProjetoItem[] = [];

    if (categoriasRes.ok) {
      const catJson = await categoriasRes.json();
      if (catJson?.data && Array.isArray(catJson.data) && catJson.data.length > 0) {
        categories = catJson.data;
      }
    }

    let projetos: ProjetoItem[] = [];
    if (projetosRes.ok) {
      const json = await projetosRes.json();
      if (json?.data && Array.isArray(json.data) && json.data.length > 0) {
        projetos = json.data.map((item: any) => {
          const depoimentoObj = item.Depoimento || {};
          return {
            ...item,
            Desafio:
              item.Desafio ||
              (typeof item.Texto === "string" ? item.Texto : null) ||
              item.Descricao_curta,
            Itens: Array.isArray(item.Itens) ? item.Itens : [],
            categorias: Array.isArray(item.categorias) ? item.categorias : [],
            Depoimento_texto: depoimentoObj.Texto || item.Depoimento_texto,
            Depoimento_autor: depoimentoObj.Autor || item.Depoimento_autor,
            Depoimento_cargo: depoimentoObj.Cargo || item.Depoimento_cargo,
          };
        });
      }
    }

    let headerData = null;
    if (paginaRes.ok) {
      const paginaJson = await paginaRes.json();
      headerData = paginaJson?.data || null;
    }

    return { projetos, categories, headerData };
  } catch (error) {
    console.error("Erro ao buscar dados da página de projetos:", error);
    return {
      projetos: [],
      categories: [],
      headerData: null,
    };
  }
}

interface ProjetosPageProps {
  searchParams?: Promise<{ slug?: string }>;
}

export default async function ProjetosPage({ searchParams }: ProjetosPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const { projetos, categories, headerData } = await getProjetosPageData();

  // Enquanto não houver projetos cadastrados no Strapi, a página fica oculta (404)
  if (projetos.length === 0) {
    notFound();
  }

  const breadcrumbs = [
    { name: "Início", url: "/" },
    { name: "Projetos", url: "/projetos" },
  ];

  return (
    <>
      <JsonLd data={generateBreadcrumbSchema(breadcrumbs)} />
      <ProjectsView
        initialProjects={projetos}
        initialSlug={resolvedSearchParams.slug}
        headerData={headerData}
        categories={categories}
      />
    </>
  );
}
