import Image from "next/image";
import Link from "next/link";
import { getStrapiMedia } from "@/utils/api";

interface FooterProps {
  globalData: any;
}

export default function Footer({ globalData }: FooterProps) {
  if (!globalData || !globalData.Footer) return null;

  const { Footer, Logo_branca } = globalData;
  const logoUrl = getStrapiMedia(Logo_branca?.url) || "";
  const bgImage = getStrapiMedia(Footer.cta_imagem_fundo?.url);
  const logoFzUrl = getStrapiMedia(Footer.logo_fz?.url);

  const rawFzLink = Footer.link_logo_fz || globalData.link_logo_fz;
  const fzLink = rawFzLink
    ? rawFzLink.startsWith("http://") || rawFzLink.startsWith("https://") || rawFzLink.startsWith("/")
      ? rawFzLink
      : `https://${rawFzLink}`
    : null;

  return (
    <footer className="w-full flex flex-col mt-auto bg-black text-white">
      {/* 1. SEÇÃO PRE-FOOTER (CTA) */}
      {/* Se houver bgImage, ele tenta usar. Enquanto o design não manda, forçamos um fundo preto/cinza muito escuro */}
      <div className="relative w-full py-12 md:py-24 px-[17px] md:px-8 flex items-center bg-stone-950 overflow-hidden">
        {/* Placeholder do background enquanto não tem a imagem final */}
        <div className="absolute inset-0 bg-stone-950 z-0"></div>

        {bgImage && (
          <Image
            src={bgImage}
            alt="Fundo CTA"
            fill
            className="object-cover z-0"
          />
        )}

        <div className="relative z-10 w-full max-w-[1600px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8 md:gap-12">
          <div className="max-w-2xl w-full">
            <h2 className="text-[26px] md:text-[44px] font-heading font-medium leading-tight mb-4">
              {Footer.cta_titulo}
            </h2>
            <p className="text-[#88948E] md:text-stone-400 text-[14px] md:text-xl font-sans">
              {Footer.cta_descricao}
            </p>
          </div>

          {Footer.cta_texto_botao && (
            <Link
              href={Footer.cta_link_botao || "/"}
              className="w-full md:w-auto justify-center bg-white text-black px-8 py-3.5 rounded-full font-medium text-[14px] md:text-base hover:bg-stone-200 transition-colors flex items-center gap-2"
            >
              {Footer.cta_texto_botao}
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
            </Link>
          )}
        </div>
      </div>

      {/* 2. SEÇÃO FOOTER PRINCIPAL */}
      <div className="w-full bg-black py-16 px-[17px] md:px-8">
        <div className="max-w-[1600px] mx-auto">
          {/* Topo do Footer */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12 mb-12 md:mb-16 border-b border-white/10 pb-12 md:pb-16">

            {/* Coluna 1: Logo e Descrição */}
            <div className="flex flex-col gap-6 items-start">
              {logoUrl && (
                <Image
                  src={logoUrl}
                  alt="Haka Logo"
                  width={50}
                  height={50}
                  style={{ width: "auto", height: "auto" }}
                />
              )}
              <p className="text-stone-400 text-sm max-w-xs font-sans leading-relaxed text-left">
                {Footer.descricao_curta}
              </p>
            </div>

            {/* Coluna 2: Menu */}
            <div className="flex flex-col md:items-center justify-center">
              <nav className="flex flex-col md:flex-row gap-4 md:gap-8 font-sans text-sm font-medium text-left">
                {Footer.menu_links?.map((link: any) => {
                  // Campo "Link Direto" do item (Footer > Colunas de Links do Menu)
                  const href = link.Link?.trim() || "/";
                  const externo = /^https?:\/\//.test(href);
                  return (
                    <Link
                      key={link.id}
                      href={href}
                      {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="hover:text-stone-300 transition-colors"
                    >
                      {link.Nome}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Coluna 3: Redes Sociais */}
            <div className="flex items-center justify-start md:justify-end gap-4">
              {Footer.redes_sociais?.map((rede: any) => {
                const iconeUrl = getStrapiMedia(rede.Icone?.url);
                const link = rede.Link_rede || "/";
                const externo = /^https?:\/\//.test(link);
                // Nome acessível: texto alternativo da imagem ou o domínio do link (ex.: instagram)
                const dominio = externo ? link.replace(/^https?:\/\/(www\.)?/, "").split(/[./]/)[0] : "";
                const nome = rede.Icone?.alternativeText || dominio || "Rede social";
                return (
                  <Link
                    key={rede.id}
                    href={link}
                    aria-label={nome}
                    {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center overflow-hidden hover:border-white hover:bg-white/10 transition-all"
                  >
                    {iconeUrl ? (
                      // Ícone enviado no Strapi (Footer > Redes sociais > Icone). Os SVGs já vêm como
                      // "selo" (círculo + símbolo com margem interna), então ocupam o botão inteiro.
                      <Image
                        src={iconeUrl}
                        alt=""
                        width={40}
                        height={40}
                        unoptimized={iconeUrl.toLowerCase().split("?")[0].endsWith(".svg")}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      // Sem ícone cadastrado: ícone genérico
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="m4.93 4.93 4.24 4.24"></path>
                        <path d="m14.83 9.17 4.24-4.24"></path>
                        <path d="m14.83 14.83 4.24 4.24"></path>
                        <path d="m9.17 14.83-4.24 4.24"></path>
                        <circle cx="12" cy="12" r="4"></circle>
                      </svg>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Base do Footer (Copyright e Contato) */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 md:gap-6 text-[13px] md:text-sm text-stone-500 font-sans">
            
            {/* Contato (No mobile fica em cima do feito com) */}
            <div className="flex flex-col md:flex-row gap-4 md:gap-6 text-left order-1 md:order-2">
              {Footer.cidade && <span>{Footer.cidade}</span>}
              {Footer.email && (
                <a
                  href={`mailto:${Footer.email}`}
                  className="hover:text-stone-300 transition-colors"
                >
                  {Footer.email}
                </a>
              )}
              {Footer.telefone && (
                <a
                  href={`tel:${Footer.telefone.replace(/[^\d+]/g, "")}`}
                  className="hover:text-stone-300 transition-colors"
                >
                  {Footer.telefone}
                </a>
              )}
            </div>

            {/* Feito com (No mobile fica no meio) */}
            <div className="flex items-center gap-2 order-2 md:order-3">
              <span>Feito com 💛 por</span>
              {fzLink ? (
                <a
                  href={fzLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-80 transition-opacity inline-flex items-center"
                  aria-label="FZ Commerce"
                >
                  {logoFzUrl ? (
                    <Image
                      src={logoFzUrl}
                      alt="FZ Commerce"
                      width={160}
                      height={24}
                      className="h-[18px] md:h-[22px] w-auto object-contain"
                    />
                  ) : (
                    <span className="text-white font-bold tracking-wider">FZ COMMERCE</span>
                  )}
                </a>
              ) : logoFzUrl ? (
                <Image
                  src={logoFzUrl}
                  alt="FZ Commerce"
                  width={160}
                  height={24}
                  className="h-[18px] md:h-[22px] w-auto object-contain"
                />
              ) : (
                <span className="text-white font-bold tracking-wider">FZ COMMERCE</span>
              )}
            </div>

            {/* Copyright (No mobile fica por último) */}
            <p className="order-3 md:order-1 max-w-[280px] md:max-w-none text-left leading-relaxed">
              {Footer.texto_copyright}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
