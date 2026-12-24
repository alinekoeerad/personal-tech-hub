import { PortfolioHomeClient } from "@/components/portfolio/PortfolioHomeClient";
import { fetchServerPortfolio } from "@/lib/server-api";

export const dynamic = "force-dynamic";

export default async function PortfolioHomePage() {
  const initialData = await fetchServerPortfolio();
  return <PortfolioHomeClient initialData={initialData} />;
}
