import { WorkspaceLoader } from "@/components/workstation/WorkspaceLoader";

export default async function InspectPage({ searchParams }: { readonly searchParams: Promise<{ authority?: string | string[] }> }) {
  const { authority } = await searchParams;
  const value = typeof authority === "string" ? authority : "";
  return <WorkspaceLoader key={value} mode="inspect" authority={value} />;
}
