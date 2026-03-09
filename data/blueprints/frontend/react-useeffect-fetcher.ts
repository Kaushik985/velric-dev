import { Blueprint } from '@/types/blueprint';

export const reactUseEffectFetcher: Blueprint = {
  id: 'bp_react_fetcher_001',
  name: 'React useEffect Data Fetcher',
  slug: 'react-useeffect-fetcher',
  description: 'A custom React hook that fetches data using useEffect with proper loading states, error handling, and cleanup to prevent memory leaks.',

  category: 'frontend',
  subcategory: 'hooks',
  language: 'javascript',
  framework: 'react',
  difficulty: 'beginner',

  code: `import { useState, useEffect } from 'react';

/**
 * Custom hook for fetching data with loading and error states
 * @param {string} url - The URL to fetch data from
 * @param {Object} options - Fetch options (method, headers, etc.)
 * @returns {Object} - { data, loading, error, refetch }
 */
function useFetch(url, options = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Flag to prevent state updates after unmount
    let isMounted = true;

    const fetchData = async () => {
      // Reset states at the start of fetch
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(url, options);

        if (!response.ok) {
          throw new Error(\`HTTP error! status: \${response.status}\`);
        }

        const result = await response.json();

        // Only update state if component is still mounted
        if (isMounted) {
          setData(result);
          setLoading(false);
        }
      } catch (err) {
        // Only update state if component is still mounted
        if (isMounted) {
          setError(err.message || 'An error occurred');
          setLoading(false);
        }
      }
    };

    fetchData();

    // Cleanup function to prevent memory leaks
    return () => {
      isMounted = false;
    };
  }, [url]); // Re-fetch when URL changes

  // Function to manually refetch data
  const refetch = () => {
    setLoading(true);
    setError(null);
    // Trigger re-fetch by updating a dummy state or calling fetch directly
  };

  return { data, loading, error, refetch };
}

export default useFetch;`,

  codeFilename: 'useFetch.js',

  testCode: `import { renderHook, waitFor } from '@testing-library/react';
import useFetch from './useFetch';

// Mock fetch globally
global.fetch = jest.fn();

describe('useFetch', () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  test('should return initial loading state', () => {
    fetch.mockImplementation(() => new Promise(() => {})); // Never resolves

    const { result } = renderHook(() => useFetch('https://api.example.com/data'));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBe(null);
    expect(result.current.error).toBe(null);
  });

  test('should return data on successful fetch', async () => {
    const mockData = { id: 1, name: 'Test' };
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockData
    });

    const { result } = renderHook(() => useFetch('https://api.example.com/data'));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual(mockData);
    expect(result.current.error).toBe(null);
  });

  test('should return error on failed fetch', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 404
    });

    const { result } = renderHook(() => useFetch('https://api.example.com/data'));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toBe(null);
    expect(result.current.error).toBe('HTTP error! status: 404');
  });

  test('should return error on network failure', async () => {
    fetch.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useFetch('https://api.example.com/data'));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toBe(null);
    expect(result.current.error).toBe('Network error');
  });

  test('should refetch when URL changes', async () => {
    const mockData1 = { id: 1 };
    const mockData2 = { id: 2 };

    fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockData1 })
      .mockResolvedValueOnce({ ok: true, json: async () => mockData2 });

    const { result, rerender } = renderHook(
      ({ url }) => useFetch(url),
      { initialProps: { url: 'https://api.example.com/data/1' } }
    );

    await waitFor(() => {
      expect(result.current.data).toEqual(mockData1);
    });

    rerender({ url: 'https://api.example.com/data/2' });

    await waitFor(() => {
      expect(result.current.data).toEqual(mockData2);
    });
  });
});`,

  testFilename: 'useFetch.test.js',
  testFramework: 'jest',
  expectedTestCount: 5,
  testDependencies: {
    '@testing-library/react': '^14.0.0',
    'react': '^18.2.0',
    'react-dom': '^18.2.0',
  },

  targetFunctions: [
    {
      name: 'useFetch',
      startLine: 8,
      endLine: 58,
      sabotageIdeas: [
        'Remove isMounted check causing memory leak warnings',
        'Forget to set loading to false after fetch completes',
        'Missing url in dependency array causing stale data',
        'Not resetting error state before new fetch',
        'Wrong order of state updates (data before loading)'
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the data fetching bug in {{companyName}}'s {{componentType}}",
    descriptionTemplate: "{{companyName}}'s React application has a bug in the data fetching hook. Users are seeing stale data, loading spinners that never stop, or memory leak warnings.",
    contextTemplate: `You're a frontend engineer at {{companyName}}, a {{industry}} company.

Your team's {{componentType}} is experiencing issues with data fetching. Users have reported:
- Loading spinners that never disappear
- Stale data showing after navigation
- Console warnings about memory leaks

The bug is in the useFetch custom hook. Your task is to find and fix it.

The hook should properly manage loading, error, and data states, and clean up when the component unmounts.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        options: ['TechDash', 'DataView', 'AppFlow', 'UILabs', 'ReactCore']
      },
      {
        name: 'componentType',
        type: 'domain',
        options: ['user dashboard', 'analytics panel', 'product catalog', 'notification center']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['SaaS', 'e-commerce', 'fintech', 'social media']
      }
    ]
  },

  skills: ['React', 'Hooks', 'useEffect', 'Async/Await', 'State Management'],
  industries: ['Technology', 'SaaS', 'E-commerce', 'Fintech'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
