import { ProductSkeleton } from "@/components/common/Skeletons";

// Mostrado na hora do clique enquanto a página do produto é gerada
// (só na primeira visita depois do cache expirar; nas demais ela sai do cache).
export default function Loading() {
  return <ProductSkeleton />;
}
