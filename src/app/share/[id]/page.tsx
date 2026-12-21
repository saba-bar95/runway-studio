import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/queryClient";
import { scenarioKeys } from "@/lib/queryKeys";
import { getScenarioById, listComments } from "@/server/store";
import { computeProjection, formatCurrency, formatRunway } from "@/lib/finance";
import { SharedBoardView } from "@/components/SharedBoardView";

export const dynamic = "force-dynamic";

interface SharePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { id } = await params;
  const scenario = await getScenarioById(id);
  if (!scenario) {
    return { title: "Scenario Not Found — Runway Studio" };
  }
  const { summary } = computeProjection(scenario, 24);
  return {
    title: `${scenario.name} — Runway Studio`,
    description: `Runway: ${formatRunway(summary.runwayMonths, 24)} · 24m Ending Cash: ${formatCurrency(summary.endingCash, "USD", true)} · ARR: ${formatCurrency(summary.endingArr, "USD", true)}`,
  };
}

export default async function ShareScenarioPage({ params }: SharePageProps) {
  const { id } = await params;
  const scenario = await getScenarioById(id);
  if (!scenario) {
    notFound();
  }

  const comments = await listComments(id);
  const queryClient = makeQueryClient();
  queryClient.setQueryData(scenarioKeys.detail(id), scenario);
  queryClient.setQueryData(scenarioKeys.comments(id), comments);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SharedBoardView scenarioId={id} />
    </HydrationBoundary>
  );
}
