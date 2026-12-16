import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchDestinations } from "@/lib/passhub.functions";
import { useAccess } from "@/components/AccessProvider";
import { getValidAccessToken } from "@/integrations/supabase/session";

type City = { id: string; name: string; type: string };
type Result = { items: City[]; error?: string };
const cache = new Map<string, { items: City[]; expiresAt: number }>();
const POSITIVE_CACHE_MS = 5 * 60_000;
const pending = new Map<string, Promise<Result>>();

export function useCitySuggestions(query: string) {
  const search = useServerFn(searchDestinations);
  const { userId } = useAccess();
  const [state, setState] = useState<{ query: string; user: string; items: City[]; loading: boolean; error: string }>({ query: "", user: "", items: [], loading: false, error: "" });
  const text = query.trim().slice(0, 80);
  useEffect(() => {
    if (text.length < 3 || !userId) return;
    let current = true;
    const key = userId + ":" + text.toLocaleLowerCase("pt-BR");
    const saved = cache.get(key);
    if (saved && saved.expiresAt > Date.now()) {
      setState({ query: text, user: userId, items: saved.items, loading: false, error: "" });
      return;
    }
    if (saved) cache.delete(key);
    setState({ query: text, user: userId, items: [], loading: true, error: "" });
    const timer = setTimeout(async () => {
      try {
        let request = pending.get(key);
        if (!request) {
          request = getValidAccessToken().then((accessToken) =>
            search({ data: { q: text, accessToken } }),
          );
          pending.set(key, request);
          request.finally(() => pending.delete(key)).catch(() => {});
        }
        const result = await request;
        const items = result.items.slice(0, 8);
        if (!result.error && items.length) {
          if (cache.size >= 100) cache.clear();
          cache.set(key, { items, expiresAt: Date.now() + POSITIVE_CACHE_MS });
        }
        if (current) setState({ query: text, user: userId, items, loading: false, error: result.error ?? "" });
      } catch (error) {
        if (current) setState({
          query: text,
          user: userId,
          items: [],
          loading: false,
          error: error instanceof Error ? error.message : "Não foi possível buscar as cidades.",
        });
      }
    }, 120);
    return () => { current = false; clearTimeout(timer); };
  }, [text, search, userId]);
  return text.length >= 3 && state.query === text && state.user === userId ? state : { items: [], loading: !!userId && text.length >= 3, error: "" };
}