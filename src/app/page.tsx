import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/queryClient";
import { scenarioKeys } from "@/lib/queryKeys";
import { listComments, listScenarios } from "@/server/store";
import { RunwayWorkspace } from "@/components/RunwayWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const queryClient = makeQueryClient();
  const scenarios = await listScenarios();

  queryClient.setQueryData(scenarioKeys.list(), scenarios);

  if (scenarios[0]) {
    const initialComments = await listComments(scenarios[0].id);
    queryClient.setQueryData(
      scenarioKeys.comments(scenarios[0].id),
      initialComments
    );
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <RunwayWorkspace />
    </HydrationBoundary>
  );
}
