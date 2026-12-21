export const scenarioKeys = {
  all: ["scenarios"] as const,
  list: () => [...scenarioKeys.all, "list"] as const,
  detail: (id: string) => [...scenarioKeys.all, "detail", id] as const,
  comments: (id: string) => [...scenarioKeys.all, "comments", id] as const,
};
