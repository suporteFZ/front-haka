import type { Metadata } from "next";
import { SITE_URL, generateBreadcrumbSchema, DEFAULT_OG_IMAGE } from "@/utils/seo";
import { getStrapiURL, getStrapiMedia, fetchStrapi } from "@/utils/api";
import JsonLd from "@/components/seo/JsonLd";
import Configurador from "@/components/orcamento/Configurador";
import { CONFIG_PADRAO, type ConfigOrcamento, type Tabela, tabelaValida } from "@/utils/orcamento";

/**
 * Página /orcamentos — configurador de orçamento da Universal Office.
 *
 * A tabela (produtos, medidas, preços e cores) vem do arquivo tabela-universal.json enviado
 * no Strapi (single type "Configurador de Orçamento", campo Tabela). Sem arquivo (ou com arquivo
 * inválido), a página mostra a mensagem de "sem produtos".
 * WhatsApp, empresa e nota também podem ser alterados no Strapi.
 *
 * Parâmetros aceitos na URL: ?linha=iconic-25mm&cat=Mesa%20em%20L&q=140
 */

export const metadata: Metadata = {
  title: "Monte seu orçamento | Haka",
  description:
    "Escolha o produto, a medida e as cores, veja o preço na hora e envie seu pedido de orçamento direto pelo WhatsApp.",
  alternates: {
    canonical: "/orcamentos",
  },
  openGraph: {
    title: "Monte seu orçamento | Haka",
    description:
      "Escolha o produto, a medida e as cores, veja o preço na hora e envie seu pedido de orçamento direto pelo WhatsApp.",
    url: `${SITE_URL}/orcamentos`,
    siteName: "Haka",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
};

// Tempo de cache da tabela/configuração vinda do Strapi (segundos)
const REVALIDATE = 60;

async function getDadosConfigurador(): Promise<{ tabela: Tabela | null; config: ConfigOrcamento }> {
  let tabela: Tabela | null = null;
  let config: ConfigOrcamento = CONFIG_PADRAO;

  try {
    const res = await fetchStrapi(getStrapiURL("/api/configurador-orcamento?populate[Tabela]=true"), {
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return { tabela, config };

    const data = (await res.json())?.data;
    if (!data) return { tabela, config };

    config = {
      empresa: data.Empresa || CONFIG_PADRAO.empresa,
      whatsapp: data.Whatsapp || CONFIG_PADRAO.whatsapp,
      nota: data.Nota ?? CONFIG_PADRAO.nota,
    };

    const urlTabela = getStrapiMedia(data.Tabela?.url);
    if (urlTabela) {
      const resTabela = await fetch(urlTabela, { next: { revalidate: REVALIDATE } });
      if (resTabela.ok) {
        const json = await resTabela.json();
        if (tabelaValida(json)) tabela = json;
        else console.error("tabela-universal.json do Strapi está em formato inválido.");
      }
    }
  } catch (error) {
    console.error("Erro ao carregar o configurador de orçamento do Strapi:", error);
  }

  return { tabela, config };
}

interface OrcamentosPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function OrcamentosPage({ searchParams }: OrcamentosPageProps) {
  const [sp, { tabela, config }] = await Promise.all([searchParams, getDadosConfigurador()]);

  const breadcrumbs = [
    { name: "Início", url: "/" },
    { name: "Orçamentos", url: "/orcamentos" },
  ];

  return (
    <>
      <JsonLd data={generateBreadcrumbSchema(breadcrumbs)} />

      <div className="w-full min-h-screen bg-white text-black pt-24 md:pt-36 pb-28 lg:pb-28">
        <div className="w-full max-w-[1600px] mx-auto px-[17px] md:px-8">
          <div className="flex flex-col">
            <h1 className="text-[32px] md:text-[44px] font-heading font-medium md:font-semibold text-black leading-tight tracking-tight">
              Monte seu orçamento
            </h1>
            <p className="mt-2.5 md:mt-3 text-[13px] md:text-[14px] font-sans text-[#777777] max-w-3xl leading-relaxed">
              Escolha o produto, a medida e as cores. O preço aparece na hora e o pedido chega pronto no nosso
              WhatsApp.
            </p>
          </div>

          <div className="w-full border-t border-[#EDEDED] mt-6 md:mt-10 mb-6 md:mb-10" />

          {tabela ? (
            <Configurador
              tabela={tabela}
              config={config}
              linhaInicial={primeiro(sp.linha)}
              catInicial={primeiro(sp.cat)}
              buscaInicial={primeiro(sp.q)}
            />
          ) : (
            <div className="flex flex-col items-center text-center py-20 md:py-28 px-4">
              <p className="text-[18px] md:text-[20px] font-heading font-semibold text-black">
                Nenhum produto disponível no momento
              </p>
              <p className="mt-2 text-[13px] md:text-[14px] font-sans text-[#777777] max-w-md leading-relaxed">
                Nossa tabela de orçamento está sendo atualizada. Volte em breve ou fale com a gente pelo WhatsApp.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
