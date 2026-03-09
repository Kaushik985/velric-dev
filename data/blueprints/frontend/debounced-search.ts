import { Blueprint } from '@/types/blueprint';

export const debouncedSearch: Blueprint = {
  id: 'bp_debounced_search_001',
  name: 'Debounced Search with AbortController',
  slug: 'debounced-search',
  description: 'A React hook for debounced search with request cancellation using AbortController. Tests async patterns, race condition prevention, and cleanup.',

  category: 'frontend',
  subcategory: 'hooks',
  language: 'javascript',
  framework: 'react',
  difficulty: 'intermediate',

  code: `import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Custom hook for debounced search with request cancellation
 * Prevents race conditions and cleans up on unmount
 */
export function useDebouncedSearch(searchFn, delay = 300) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Refs for cleanup
  const abortControllerRef = useRef(null);
  const debounceTimerRef = useRef(null);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  // Search function
  const search = useCallback(async (searchQuery) => {
    // Cancel any pending request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new AbortController for this request
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setIsLoading(true);
    setError(null);

    try {
      const data = await searchFn(searchQuery, signal);

      // Only update state if request wasn't aborted
      if (!signal.aborted) {
        setResults(data);
        setIsLoading(false);
      }
    } catch (err) {
      // Ignore abort errors
      if (err.name === 'AbortError') {
        return;
      }

      if (!signal.aborted) {
        setError(err.message || 'Search failed');
        setResults([]);
        setIsLoading(false);
      }
    }
  }, [searchFn]);

  // Handle query changes with debounce
  useEffect(() => {
    // Clear previous timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Clear results if query is empty
    if (!query.trim()) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    // Set new debounce timer
    debounceTimerRef.current = setTimeout(() => {
      search(query);
    }, delay);

    // Cleanup on query change
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, delay, search]);

  // Cleanup on unmount
  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  // Reset function
  const reset = useCallback(() => {
    cleanup();
    setQuery('');
    setResults([]);
    setIsLoading(false);
    setError(null);
  }, [cleanup]);

  return {
    query,
    setQuery,
    results,
    isLoading,
    error,
    reset,
  };
}

export default useDebouncedSearch;`,

  codeFilename: 'useDebouncedSearch.js',

  testCode: `import { renderHook, act, waitFor } from '@testing-library/react';
import { useDebouncedSearch } from './useDebouncedSearch';

// Mock timers
jest.useFakeTimers();

describe('useDebouncedSearch', () => {
  let mockSearchFn;

  beforeEach(() => {
    mockSearchFn = jest.fn();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  test('should initialize with empty state', () => {
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn));

    expect(result.current.query).toBe('');
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('should debounce search calls', async () => {
    mockSearchFn.mockResolvedValue(['result1']);
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 300));

    act(() => {
      result.current.setQuery('test');
    });

    // Should not call immediately
    expect(mockSearchFn).not.toHaveBeenCalled();

    // Fast-forward past debounce delay
    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(mockSearchFn).toHaveBeenCalledWith('test', expect.any(AbortSignal));
  });

  test('should cancel previous request on new query', async () => {
    let abortedSignals = [];
    mockSearchFn.mockImplementation((query, signal) => {
      signal.addEventListener('abort', () => abortedSignals.push(query));
      return new Promise(resolve => setTimeout(() => resolve([query]), 500));
    });

    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    // First query
    act(() => {
      result.current.setQuery('first');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    // Second query before first completes
    act(() => {
      result.current.setQuery('second');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    // First request should have been aborted
    expect(abortedSignals).toContain('first');
  });

  test('should set loading state during search', async () => {
    mockSearchFn.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve([]), 100)));
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 50));

    act(() => {
      result.current.setQuery('test');
    });

    act(() => {
      jest.advanceTimersByTime(50);
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(100);
    });

    expect(result.current.isLoading).toBe(false);
  });

  test('should update results on successful search', async () => {
    mockSearchFn.mockResolvedValue(['result1', 'result2']);
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    act(() => {
      result.current.setQuery('test');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    await waitFor(() => {
      expect(result.current.results).toEqual(['result1', 'result2']);
    });
  });

  test('should handle errors', async () => {
    mockSearchFn.mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    act(() => {
      result.current.setQuery('test');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    await waitFor(() => {
      expect(result.current.error).toBe('Network error');
      expect(result.current.results).toEqual([]);
    });
  });

  test('should ignore abort errors', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    mockSearchFn.mockRejectedValue(abortError);

    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    act(() => {
      result.current.setQuery('test');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    await waitFor(() => {
      expect(result.current.error).toBeNull();
    });
  });

  test('should clear results on empty query', () => {
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    act(() => {
      result.current.setQuery('   ');
    });

    expect(mockSearchFn).not.toHaveBeenCalled();
    expect(result.current.results).toEqual([]);
  });

  test('should reset state', () => {
    mockSearchFn.mockResolvedValue(['result']);
    const { result } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    act(() => {
      result.current.setQuery('test');
    });

    act(() => {
      result.current.reset();
    });

    expect(result.current.query).toBe('');
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('should cleanup on unmount', () => {
    mockSearchFn.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve([]), 1000)));
    const { result, unmount } = renderHook(() => useDebouncedSearch(mockSearchFn, 100));

    act(() => {
      result.current.setQuery('test');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    // Unmount while request is pending
    unmount();

    // Should not throw or cause memory leak warnings
    act(() => {
      jest.advanceTimersByTime(1000);
    });
  });
});`,

  testFilename: 'useDebouncedSearch.test.js',
  testFramework: 'jest',
  expectedTestCount: 11,
  testDependencies: {
    '@testing-library/react': '^14.0.0',
    'react': '^18.2.0',
    'react-dom': '^18.2.0',
  },

  targetFunctions: [
    {
      name: 'search',
      startLine: 28,
      endLine: 58,
      sabotageIdeas: [
        'Not aborting previous request before starting new one',
        'Updating state after abort (race condition)',
        'Not checking signal.aborted before updating state',
        'Missing AbortController creation',
      ]
    },
    {
      name: 'useEffect (query change)',
      startLine: 61,
      endLine: 82,
      sabotageIdeas: [
        'Not clearing previous debounce timer',
        'Missing cleanup return function',
        'Not checking for empty query',
        'Wrong dependency array',
      ]
    },
    {
      name: 'cleanup',
      startLine: 17,
      endLine: 26,
      sabotageIdeas: [
        'Not calling abort on the controller',
        'Not clearing the timeout',
        'Not nullifying refs after cleanup',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the search bug in {{companyName}}'s {{systemType}}",
    descriptionTemplate: "Users are seeing stale search results and the search is making too many API calls. Fix the debouncing and request cancellation logic.",
    contextTemplate: `You're a frontend engineer at {{companyName}}, a {{industry}} company.

Your {{systemType}} has a search feature that's causing issues:
- Search results sometimes show results for old queries (race condition)
- The API is being hammered with requests (missing debounce)
- Users report memory warnings (cleanup not working)

The useDebouncedSearch hook needs to properly debounce requests, cancel stale requests, and clean up on unmount.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['SearchPro', 'FindIt', 'QueryMaster', 'LookupHQ', 'SearchWave']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['product catalog', 'user directory', 'document search', 'knowledge base', 'marketplace']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['e-commerce', 'enterprise', 'education', 'healthcare', 'media']
      }
    ]
  },

  skills: ['React', 'Hooks', 'Async/Await', 'AbortController', 'Debouncing', 'Race Conditions'],
  industries: ['Technology', 'E-commerce', 'Enterprise', 'Media'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
