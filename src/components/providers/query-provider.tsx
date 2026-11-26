"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiClientError } from "@/lib/api/client";

/** A wrong request (4xx) is not retried; a network or server failure is, twice. */
const retry = (count: number, error: unknown) => !(error instanceof ApiClientError && error.status >= 400 && error.status < 500) && count < 2;

/** TanStack Query for the data that lives on the server. The modules move to it one at a time; Zustand keeps the screen state. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry, refetchOnWindowFocus: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
