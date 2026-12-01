import type { Metadata } from "next";
import { SITE_URL, generateBreadcrumbSchema } from "@/utils/seo";
import JsonLd from "@/components/seo/JsonLd";
import OrcamentoFrame from "@/components/orcamento/OrcamentoFrame";

/**
 * Página /orcamentos
 *
 * Exibe o configurador de orçamento enviado pela Universal Office
 * (public/orcamento/orcamento-universal.html) dentro de um iframe,
 * mantendo o header e o footer do site.
 *
 * O HTML fica intacto em /public/orcamento para que, quando a tabela de
 * preços mudar, baste substituir o arquivo (sem mexer no código do Next).
 *
 * Parâmetros aceitos na URL e repassados ao configurador:
 *   /orcamentos?linha=iconic-25mm
 *   /orcamentos?linha=infinite-25mm&cat=Mesa%20em%20L&q=140
 */

const CONFIGURADOR_PATH = "/orcamento/orcamento-universal.html";
const PARAMS_PERMITIDOS = ["linha", "cat", "q"] as const;

export const metadata: Metadata = {
  title: "Monte seu orçamento",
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
  },
};

interface OrcamentosPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function OrcamentosPage({ searchParams }: OrcamentosPageProps) {
  const sp = await searchParams;

  const qs = new URLSearchParams({ embed: "1" });
  for (const key of PARAMS_PERMITIDOS) {
    const value = sp[key];
    const v = Array.isArray(value) ? value[0] : value;
    if (v) qs.set(key, v);
  }

  const breadcrumbs = [
    { name: "Início", url: "/" },
    { name: "Orçamentos", url: "/orcamentos" },
  ];

  return (
    <>
      <JsonLd data={generateBreadcrumbSchema(breadcrumbs)} />

      <div className="w-full bg-white text-[#000000] px-4 md:px-8 min-[1600px]:px-0 flex justify-center">
        <div className="w-full max-w-[1600px] pt-24 md:pt-32 pb-16 md:pb-24 flex flex-col gap-6 md:gap-8">
          <header className="flex flex-col gap-2">
            <h1 className="font-heading text-[28px] md:text-[40px] leading-tight font-semibold">
              Monte seu orçamento
            </h1>
            <p className="font-sans text-[14px] md:text-[16px] text-[#69736B] max-w-[640px]">
              Escolha o produto, a medida e as cores. O preço aparece na hora e o pedido chega pronto
              no nosso WhatsApp.
            </p>
          </header>

          <OrcamentoFrame src={`${CONFIGURADOR_PATH}?${qs.toString()}`} />
        </div>
      </div>
    </>
  );
}
