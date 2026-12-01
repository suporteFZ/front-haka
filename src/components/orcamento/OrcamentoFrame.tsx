"use client";

import { useCallback, useEffect, useRef } from "react";
import { useLenis } from "lenis/react";

/**
 * Configurador de orçamento (public/orcamento/orcamento-universal.html) embutido na página.
 *
 * O HTML do cliente fica intacto (ele substitui o arquivo quando muda a tabela de preços).
 * Como é servido pelo mesmo domínio, este componente:
 *  - injeta os ajustes visuais da Haka (fundo branco, sem padding lateral);
 *  - faz o iframe ter a altura do conteúdo (sem scroll interno; quem rola é a página);
 *  - repassa a rodinha do mouse para o Lenis da página;
 *  - simula o "sticky" do carrinho (desktop) e o "fixed" da barra/gaveta do carrinho (mobile),
 *    que dentro de um iframe alto ficariam presos ao topo/fundo do próprio iframe.
 */

// Distância do topo da janela para o carrinho "grudar" no desktop (header em cápsula + respiro)
const STICKY_TOP_DESKTOP = 112;
// Espaço que o header ocupa no mobile (a gaveta do carrinho não passa por baixo dele)
const HEADER_MOBILE = 80;

const ESTILO_HAKA = `
  html { overflow: hidden !important; }
  body.embed { background: #fff !important; }
  body.embed .wrap { max-width: none; padding-top: 0; padding-left: 0; padding-right: 0; }
  @media (min-width: 961px) {
    body.embed .cart {
      position: relative !important;
      top: 0 !important;
      max-height: calc(var(--uo-vh, 100vh) - ${STICKY_TOP_DESKTOP + 24}px) !important;
      will-change: transform;
    }
  }
  @media (max-width: 960px) {
    body.embed .cart {
      bottom: var(--uo-off, 0px) !important;
      max-height: min(85vh, calc(var(--uo-vh, 100vh) - ${HEADER_MOBILE}px)) !important;
    }
    body.embed .mbar { bottom: calc(10px + var(--uo-off, 0px)) !important; }
  }
  body.embed .toast { bottom: calc(20px + var(--uo-off, 0px)) !important; }
`;

const STYLE_ID = "haka-overrides";
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

// Verifica se algum elemento rolável dentro do iframe (ex.: lista do carrinho) ainda pode rolar nessa direção
function podeRolarDentro(alvo: EventTarget | null, dy: number, win: Window): boolean {
  // (instanceof Element não funciona entre janelas diferentes, por isso checa nodeType)
  let el = alvo && (alvo as Node).nodeType === 1 ? (alvo as HTMLElement) : null;
  while (el && el !== el.ownerDocument.body) {
    const { overflowY } = win.getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) {
      if (dy < 0 && el.scrollTop > 0) return true;
      if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    el = el.parentElement;
  }
  return false;
}

export default function OrcamentoFrame({ src }: { src: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const lenisRef = useRef<ReturnType<typeof useLenis>>(undefined);
  const lenis = useLenis();
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  const conecta = useCallback(() => {
    const iframe = ref.current;
    let doc: Document | null | undefined;
    let win: (Window & typeof globalThis) | null | undefined;
    try {
      doc = iframe?.contentDocument;
      win = iframe?.contentWindow as (Window & typeof globalThis) | null;
    } catch {
      return; // outro domínio: segue com o comportamento padrão do iframe
    }
    if (!iframe || !doc?.body || !win || !doc.body.classList.contains("embed")) return;

    cleanupRef.current?.();

    if (!doc.getElementById(STYLE_ID)) {
      const style = doc.createElement("style");
      style.id = STYLE_ID;
      style.textContent = ESTILO_HAKA;
      doc.head.appendChild(style);
    }

    const root = doc.documentElement;
    const body = doc.body;
    const cart = doc.querySelector<HTMLElement>(".cart");
    const desktop = win.matchMedia("(min-width: 961px)");
    let raf = 0;

    // Posiciona carrinho/barra conforme a rolagem da página
    const posiciona = () => {
      raf = 0;
      const rect = iframe.getBoundingClientRect();
      const vh = window.innerHeight;
      const altura = iframe.offsetHeight;

      root.style.setProperty("--uo-vh", `${vh}px`);
      root.style.setProperty("--uo-off", `${clamp(altura - (vh - rect.top), 0, altura)}px`);

      if (cart) {
        if (desktop.matches) {
          const limite = body.offsetHeight - 40 - cart.offsetTop - cart.offsetHeight;
          const y = clamp(STICKY_TOP_DESKTOP - rect.top - cart.offsetTop, 0, Math.max(0, limite));
          cart.style.transform = `translateY(${y}px)`;
        } else if (cart.style.transform) {
          cart.style.transform = ""; // no mobile o transform é usado pela própria gaveta
        }
      }
    };
    const agenda = () => {
      if (!raf) raf = requestAnimationFrame(posiciona);
    };

    // Altura do iframe = altura do conteúdo
    const ajustaAltura = () => {
      const h = body.offsetHeight;
      if (h && Math.abs(iframe.offsetHeight - h) > 1) {
        iframe.style.height = `${h}px`;
        lenisRef.current?.resize();
      }
      agenda();
    };
    const ro = new win.ResizeObserver(ajustaAltura);
    ro.observe(body);
    ajustaAltura();

    // Rodinha do mouse sobre o configurador rola a página (via Lenis)
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !lenisRef.current) return;
      if (podeRolarDentro(e.target, e.deltaY, win)) return;
      e.preventDefault();
      window.dispatchEvent(
        new WheelEvent("wheel", {
          deltaX: e.deltaX,
          deltaY: e.deltaY,
          deltaMode: e.deltaMode,
          bubbles: true,
          cancelable: true,
        })
      );
    };
    doc.addEventListener("wheel", onWheel, { passive: false });

    window.addEventListener("scroll", agenda, { passive: true });
    window.addEventListener("resize", agenda);
    desktop.addEventListener("change", agenda);

    cleanupRef.current = () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      doc?.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", agenda);
      window.removeEventListener("resize", agenda);
      desktop.removeEventListener("change", agenda);
    };
  }, []);

  // O iframe pode terminar de carregar antes da hidratação (e aí o onLoad não dispara de novo)
  useEffect(() => {
    if (ref.current?.contentDocument?.readyState === "complete") conecta();
    return () => cleanupRef.current?.();
  }, [conecta]);

  return (
    <iframe
      ref={ref}
      src={src}
      title="Monte seu orçamento"
      onLoad={conecta}
      scrolling="no"
      // altura inicial até o conteúdo carregar; depois é ajustada via style.height
      className="block w-full border-0 bg-white h-[600px]"
    />
  );
}
