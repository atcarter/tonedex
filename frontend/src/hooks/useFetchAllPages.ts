import { useEffect } from "react";

interface PagedQuery {
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: (options?: { cancelRefetch?: boolean }) => unknown;
}

// Keeps fetching until an infinite query holds every page. A failed page
// stops it until a refetch succeeds, so an outage isn't hammered.
export function useFetchAllPages({
  hasNextPage,
  isFetching,
  isFetchNextPageError,
  fetchNextPage,
}: PagedQuery) {
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) {
      fetchNextPage({ cancelRefetch: false });
    }
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
}
