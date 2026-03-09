import { useState, useCallback, useEffect } from 'react';

export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface UsePaginationOptions {
  initialPage?: number;
  initialLimit?: number;
  onLoadMore?: (page: number, limit: number) => Promise<any>;
}

export interface UsePaginationReturn<T> {
  data: T[];
  pagination: PaginationState;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  loadMore: () => Promise<void>;
  reset: () => void;
  refresh: () => Promise<void>;
}

/**
 * Custom hook for pagination with "Load More" functionality
 * @param options - Configuration options
 * @returns Pagination state and methods
 */
export function usePagination<T = any>(
  options: UsePaginationOptions = {}
): UsePaginationReturn<T> {
  const { initialPage = 1, initialLimit = 20, onLoadMore } = options;

  const [data, setData] = useState<T[]>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    page: initialPage,
    limit: initialLimit,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (page: number, append: boolean = false) => {
      if (!onLoadMore) return;

      try {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoading(true);
        }
        setError(null);

        const response = await onLoadMore(page, pagination.limit);
        
        // Handle different response formats
        let newData: T[] = [];
        let paginationInfo: Partial<PaginationState> = {};

        if (response.pagination) {
          // Response has pagination object
          newData = response.data || response.missions || response.candidates || response.interviewRequests || response.applications || [];
          paginationInfo = {
            page: response.pagination.page,
            limit: response.pagination.limit,
            total: response.pagination.total,
            totalPages: response.pagination.totalPages,
            hasNext: response.pagination.hasNext,
            hasPrev: response.pagination.hasPrev,
          };
        } else if (Array.isArray(response)) {
          // Response is directly an array
          newData = response;
        } else if (response.data) {
          // Response has data property
          newData = Array.isArray(response.data) ? response.data : [];
        } else if (response.missions) {
          newData = response.missions;
        } else if (response.candidates) {
          newData = response.candidates;
        } else if (response.interviewRequests) {
          newData = response.interviewRequests;
        } else if (response.applications) {
          newData = response.applications;
        }

        if (append) {
          setData((prev) => [...prev, ...newData]);
        } else {
          setData(newData);
        }

        setPagination((prev) => ({
          ...prev,
          ...paginationInfo,
        }));
      } catch (err: any) {
        setError(err.message || 'Failed to load data');
        console.error('Pagination error:', err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [onLoadMore, pagination.limit]
  );

  const loadMore = useCallback(async () => {
    if (!pagination.hasNext || loadingMore || loading) return;
    
    const nextPage = pagination.page + 1;
    await loadData(nextPage, true);
  }, [pagination.hasNext, pagination.page, loadingMore, loading, loadData]);

  const reset = useCallback(() => {
    setData([]);
    setPagination({
      page: initialPage,
      limit: initialLimit,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    });
    setError(null);
  }, [initialPage, initialLimit]);

  const refresh = useCallback(async () => {
    reset();
    await loadData(initialPage, false);
  }, [reset, loadData, initialPage]);

  // Initial load
  useEffect(() => {
    if (onLoadMore) {
      loadData(initialPage, false);
    }
  }, []); // Only run on mount

  return {
    data,
    pagination,
    loading,
    loadingMore,
    error,
    loadMore,
    reset,
    refresh,
  };
}

