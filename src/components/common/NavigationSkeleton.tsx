"use client";

/**
 * Esqueleto mostrado na hora do clique em links de listagem (categoria, marca, busca)
 * ou de produto, enquanto a página nova é gerada no servidor.
 *
 * Por que não loading.tsx: com loading.tsx o Next envia a página aos poucos (streaming) e
 * responde sempre 200, então categoria/produto inexistente deixava de dar 404 de verdade.
 * Aqui o esqueleto é só uma camada na tela; o servidor continua respondendo 404 quando deve.
 */

import { useEffect, useRef, useState } from "react";
import { ListingSkeleton, ProductSkeleton } from "./Skeletons";

type Destino = "listagem" | "produto" | null;

function destinoDoLink(url: URL): Destino {
  const p = url.pathname;
  if (p.startsWith("/produto/")) return "produto";
  if (p === "/categoria" || p.startsWith("/categoria/") || p.startsWith("/marca/") || p === "/busca") {
    return "listagem";
  }
  return null;
}

export default function NavigationSkeleton() {
  const [destino, setDestino] = useState<Destino>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const limparTimers = () => {
      timers.current.forEach((t) => {
        window.clearTimeout(t);
        window.clearInterval(t);
      });
      timers.current = [];
    };
    const esconder = () => {
      limparTimers();
      setDestino(null);
    };

    const aoClicar = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;

      const url = new URL(link.href, window.location.href);
      const origem = window.location.pathname;
      if (url.origin !== window.location.origin || url.pathname === origem) return;

      const proximo = destinoDoLink(url);
      if (!proximo) return;

      esconder();
      // Espera um instante: página já pré-carregada abre antes disso e o esqueleto nem aparece
      timers.current.push(
        window.setTimeout(() => {
          if (window.location.pathname !== origem) return;
          setDestino(proximo);
          // O Next só troca o endereço quando a página nova já está na tela: aí o esqueleto sai.
          // (Olhar o endereço é mais confiável que esperar o usePathname nesta camada.)
          timers.current.push(
            window.setInterval(() => {
              if (window.location.pathname !== origem) esconder();
            }, 50)
          );
        }, 120)
      );
      // Segurança: se a navegação falhar, o esqueleto não fica preso na tela
      timers.current.push(window.setTimeout(esconder, 15000));
    };

    document.addEventListener("click", aoClicar);
    return () => {
      document.removeEventListener("click", aoClicar);
      limparTimers();
    };
  }, []);

  if (!destino) return null;

  return (
    <div className="fixed inset-0 z-40 bg-white overflow-hidden pointer-events-none" aria-hidden="true">
      {destino === "produto" ? <ProductSkeleton /> : <ListingSkeleton />}
    </div>
  );
}
