import { getPlatformImpactServer } from "@/lib/services/server-data";
import { HomeClient } from "@/components/home/home-client";

export default async function HomePage() {
  const { data: impact } = await getPlatformImpactServer();
  return <HomeClient impact={impact} />;
}
