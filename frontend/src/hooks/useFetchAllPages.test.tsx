import type { ReactNode } from "react";
import { renderHook, waitFor, act } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { useFetchAllPages } from "./useFetchAllPages";

// A network-like delay, so each request renders as in flight
const later = <T,>(value: () => T) =>
  new Promise<T>((resolve, reject) =>
    setTimeout(() => {
      try {
        resolve(value());
      } catch (error) {
        reject(error);
      }
    }, 10),
  );

// Three pages, 0 to 2, each pointing at the next
function renderAllPages(fetchPage: (page: number) => Promise<number>) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => {
      const query = useInfiniteQuery({
        queryKey: ["pages"],
        queryFn: ({ pageParam }) => fetchPage(pageParam),
        initialPageParam: 0,
        getNextPageParam: (last: number) => (last < 2 ? last + 1 : undefined),
      });
      useFetchAllPages(query);
      return query;
    },
    { wrapper },
  );
}

describe("useFetchAllPages", () => {
  it("fetches every page once", async () => {
    const fetchPage = vi.fn((page: number) => later(() => page));
    const { result } = renderAllPages(fetchPage);

    await waitFor(() => expect(result.current.data?.pages).toEqual([0, 1, 2]));
    expect(fetchPage.mock.calls).toEqual([[0], [1], [2]]);
  });

  it("stops at a failed page until a refetch resumes it", async () => {
    let down = true;
    const fetchPage = vi.fn((page: number) =>
      later(() => {
        if (page === 1 && down) throw new Error("500");
        return page;
      }),
    );
    const { result } = renderAllPages(fetchPage);

    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));
    // Give a refetch loop the chance to show itself
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(fetchPage.mock.calls).toEqual([[0], [1]]);

    down = false;
    await act(() => result.current.refetch());

    await waitFor(() => expect(result.current.data?.pages).toEqual([0, 1, 2]));
  });
});
