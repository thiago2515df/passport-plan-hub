import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { routeTree } from "./routeTree.gen";

const requestNonce = createIsomorphicFn().server(() => {
  const nonce = getRequestHeader("x-proposal-csp-nonce");
  return nonce && /^[A-Za-z0-9_-]{24}$/.test(nonce) ? nonce : undefined;
}).client(() => undefined);

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    ssr: import.meta.env.VITE_PROPOSAL_BUNNY_NATIVE === "1" ? { nonce: requestNonce() } : undefined,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
