import { ListingSkeleton } from "@/components/common/Skeletons";

// Mostrado na hora do clique enquanto a listagem busca os produtos no Strapi.
export default function Loading() {
  return <ListingSkeleton />;
}
