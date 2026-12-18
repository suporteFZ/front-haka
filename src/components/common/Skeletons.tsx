/**
 * Esqueletos mostrados enquanto a página carrega (usados pelos loading.tsx).
 * Assim o clique leva o visitante na hora para a página nova, com os blocos
 * "piscando" no lugar dos produtos, em vez de ficar parado na página anterior.
 * As medidas seguem ProductListing / ProductCard e a página de produto.
 */

const bloco = "bg-stone-200 animate-pulse";

function CardSkeleton() {
  return (
    <div className="flex flex-col h-full bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-4 pb-4 md:pb-6 border border-[#EDEDED]/80">
      <div className={`aspect-square w-full rounded-[12px] md:rounded-[16px] ${bloco}`} />
      <div className="w-full border-t border-[#EDEDED] my-2.5 md:my-4" />
      <div className="flex flex-col gap-2 px-0.5 md:px-1">
        <div className={`h-2.5 w-1/3 rounded ${bloco}`} />
        <div className={`h-4 md:h-5 w-3/4 rounded ${bloco}`} />
        <div className={`h-3 w-full rounded ${bloco}`} />
        <div className={`h-5 md:h-6 w-1/2 rounded mt-2 ${bloco}`} />
      </div>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="w-full min-h-screen bg-white pt-24 md:pt-36 pb-20 md:pb-28" aria-busy="true" aria-label="Carregando produtos">
      <div className="w-full max-w-[1600px] mx-auto px-[17px] md:px-8">
        <div className={`h-9 md:h-12 w-56 md:w-80 rounded-lg ${bloco}`} />
        <div className={`h-3.5 w-72 max-w-full rounded mt-3 md:mt-4 ${bloco}`} />
        <div className="w-full border-t border-[#EDEDED] mt-6 md:mt-10 mb-5 md:mb-8" />
        {/* Barra de filtros: 3 itens no celular, linha centralizada no desktop */}
        <div className="grid grid-cols-3 md:hidden items-center">
          <div className={`h-4 w-16 rounded justify-self-start ${bloco}`} />
          <div className={`h-4 w-16 rounded justify-self-center ${bloco}`} />
          <div className={`h-4 w-16 rounded justify-self-end ${bloco}`} />
        </div>
        <div className="hidden md:flex items-center justify-center gap-8">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`h-4 w-20 rounded ${bloco}`} />
          ))}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6 mt-6 md:mt-10">
          {Array.from({ length: 8 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="w-full min-h-screen bg-white px-0 md:px-8 min-[1600px]:px-0 flex justify-center" aria-busy="true" aria-label="Carregando produto">
      <div className="w-full max-w-[1600px] pt-26 sm:pt-24 md:pt-32 pb-24 md:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_560px] xl:grid-cols-[minmax(0,1fr)_600px] gap-8 lg:gap-10 xl:gap-[50px] items-start">
          {/* Galeria */}
          <div className={`w-full aspect-square max-w-[950px] max-h-[calc(100vh-140px)] rounded-none md:rounded-[26px] ${bloco}`} />
          {/* Informações: marca, nome, preço, lista de modelos e botão */}
          <div className="w-full max-w-[600px] flex flex-col px-4 sm:px-6 md:px-0">
            <div className={`h-3 w-24 rounded ${bloco}`} />
            <div className={`h-8 md:h-10 w-3/4 rounded-lg mt-3 ${bloco}`} />
            <div className={`h-6 w-40 rounded mt-4 ${bloco}`} />
            <div className={`h-3.5 w-32 rounded mt-8 ${bloco}`} />
            <div className="mt-3 flex flex-col gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`h-12 w-full rounded-[6px] ${bloco}`} />
              ))}
            </div>
            <div className={`h-12 w-full rounded-full mt-8 ${bloco}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
