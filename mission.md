{
    "success": true,
    "mission": {
        "id": "7691c19b-d839-4bf8-a7df-fdd99bbace28",
        "blueprintId": "6df6daa4-f48b-44e3-ab67-cb68e7482306",
        "userId": "5a2005eb-383c-4ce6-9149-b27ea1186716",
        "category": "frontend",
        "language": "javascript",
        "title": "Fix the data fetching bug in TechDash's user dashboard",
        "description": "TechDash's React application has a bug in the data fetching hook. Users are experiencing persistent loading spinners and outdated information on their dashboards.",
        "context": "You're a frontend engineer at TechDash, a leading SaaS company in the technology sector. Your team's user dashboard is facing issues with data fetching. Users have reported that loading spinners never disappear, stale data is shown after navigation, and there are console warnings about memory leaks. The bug resides in the useFetch custom hook, and your task is to identify and fix it. Ensure the hook manages loading, error, and data states effectively while cleaning up on component unmount.",
        "storyVariables": {
            "industry": "SaaS",
            "companyName": "TechDash",
            "componentType": "user dashboard"
        },
        "sabotagedCode": "import { useState, useEffect } from 'react';\n\nfunction useFetch(url, options = {}) {\n  const [data, setData] = useState('incorrect');\n  const [loading, setLoading] = useState(false);\n  const [error, setError] = useState('no error');\n\n  useEffect(() => {\n    let isMounted = true;\n\n    const fetchData = async () => {\n      setLoading(false);\n      setError('always error');\n\n      try {\n        const response = await fetch(url, options);\n\n        if (response.ok) {\n          throw new Error(`HTTP error! status: ${response.status}`);\n        }\n\n        const result = await response.text();\n\n        if (isMounted) {\n          setData('wrong data');\n          setLoading(true);\n        }\n      } catch (err) {\n        if (isMounted) {\n          setError('unexpected error');\n          setLoading(true);\n        }\n      }\n    };\n\n    fetchData();\n\n    return () => {\n      isMounted = false;\n    };\n  }, [url]);\n\n  const refetch = () => {\n    setLoading(false);\n    setError('refetch error');\n  };\n\n  return { data, loading, error, refetch };\n}\n\nexport default useFetch;",
        "sabotagedFilename": "useFetch.js",
        "solutionCode": "[HIDDEN - Complete the mission to see the solution]",
        "sabotageDescription": "Find and fix the bug!",
        "sabotageType": "logic_error",
        "sabotageDifficulty": "intermediate",
        "hints": [
            "Check the initial state values for loading and error.",
            "The fetch logic has been altered to never set correct data."
        ],
        "testCode": "import { renderHook, waitFor } from '@testing-library/react';\nimport useFetch from './useFetch';\n\n// Mock fetch globally\nglobal.fetch = jest.fn();\n\ndescribe('useFetch', () => {\n  beforeEach(() => {\n    fetch.mockClear();\n  });\n\n  test('should return initial loading state', () => {\n    fetch.mockImplementation(() => new Promise(() => {})); // Never resolves\n\n    const { result } = renderHook(() => useFetch('https://api.example.com/data'));\n\n    expect(result.current.loading).toBe(true);\n    expect(result.current.data).toBe(null);\n    expect(result.current.error).toBe(null);\n  });\n\n  test('should return data on successful fetch', async () => {\n    const mockData = { id: 1, name: 'Test' };\n    fetch.mockResolvedValueOnce({\n      ok: true,\n      json: async () => mockData\n    });\n\n    const { result } = renderHook(() => useFetch('https://api.example.com/data'));\n\n    await waitFor(() => {\n      expect(result.current.loading).toBe(false);\n    });\n\n    expect(result.current.data).toEqual(mockData);\n    expect(result.current.error).toBe(null);\n  });\n\n  test('should return error on failed fetch', async () => {\n    fetch.mockResolvedValueOnce({\n      ok: false,\n      status: 404\n    });\n\n    const { result } = renderHook(() => useFetch('https://api.example.com/data'));\n\n    await waitFor(() => {\n      expect(result.current.loading).toBe(false);\n    });\n\n    expect(result.current.data).toBe(null);\n    expect(result.current.error).toBe('HTTP error! status: 404');\n  });\n\n  test('should return error on network failure', async () => {\n    fetch.mockRejectedValueOnce(new Error('Network error'));\n\n    const { result } = renderHook(() => useFetch('https://api.example.com/data'));\n\n    await waitFor(() => {\n      expect(result.current.loading).toBe(false);\n    });\n\n    expect(result.current.data).toBe(null);\n    expect(result.current.error).toBe('Network error');\n  });\n\n  test('should refetch when URL changes', async () => {\n    const mockData1 = { id: 1 };\n    const mockData2 = { id: 2 };\n\n    fetch\n      .mockResolvedValueOnce({ ok: true, json: async () => mockData1 })\n      .mockResolvedValueOnce({ ok: true, json: async () => mockData2 });\n\n    const { result, rerender } = renderHook(\n      ({ url }) => useFetch(url),\n      { initialProps: { url: 'https://api.example.com/data/1' } }\n    );\n\n    await waitFor(() => {\n      expect(result.current.data).toEqual(mockData1);\n    });\n\n    rerender({ url: 'https://api.example.com/data/2' });\n\n    await waitFor(() => {\n      expect(result.current.data).toEqual(mockData2);\n    });\n  });\n});",
        "testFilename": "useFetch.test.js",
        "testDependencies": {
            "react": "^18.2.0",
            "react-dom": "^18.2.0",
            "@testing-library/react": "^14.0.0"
        },
        "status": "started",
        "timeLimitMinutes": 26,
        "attemptCount": 0,
        "createdAt": "2025-12-26T14:05:34.15288+00:00",
        "updatedAt": "2025-12-26T14:05:55.632967+00:00",
        "startedAt": "2025-12-26T14:05:55.431+00:00"
    }
}











Dashboard

Missions
Fix the data fetching bug in TechDash's user dashboard
In Progress
Fix the data fetching bug in TechDash's user dashboard
TechDash's React application has a bug in the data fetching hook. Users are experiencing persistent loading spinners and outdated information on their dashboards.

Scenario
You're a frontend engineer at TechDash, a leading SaaS company in the technology sector. Your team's user dashboard is facing issues with data fetching. Users have reported that loading spinners never disappear, stale data is shown after navigation, and there are console warnings about memory leaks. The bug resides in the useFetch custom hook, and your task is to identify and fix it. Ensure the hook manages loading, error, and data states effectively while cleaning up on component unmount.

Time Limit
26 minutes

Bug Type
logic error

File
useFetch.js

Attempts
0

Continue Mission
Hints
1.
Check the initial state values for loading and error.
2.
The fetch logic has been altered to never set correct data.




