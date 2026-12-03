import { useEffect } from "react";

interface PagedQuery {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}

// Keeps fetching until an infinite query holds every page
export function useFetchAllPages({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: PagedQuery) {
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
}
