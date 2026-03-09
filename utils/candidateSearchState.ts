/**
 * Candidate Search State Management Utility
 *
 * Manages URL-based state persistence and sessionStorage caching for recruiter candidates page.
 * Enables shareable URLs, browser back/forward navigation, and fast cache-based returns.
 */

export interface FilterState {
  location: string[];
  remoteWork: string[];
  sponsorship: string[];
  citizenship: string[];
  yearsOfExperience: { min: number; max: number };
  educationLevel: string[];
  graduationYear: { min: number | null; max: number | null };
  domain: string[];
  skillClusters: string[];
  seniority: string[];
  availability: string[];
  velricScore: { min: number; max: number };
}

export interface CachedCandidatesData {
  candidates: any[];
  total: number;
  timestamp: number;
}

// Default filter values
export const DEFAULT_FILTERS: FilterState = {
  location: [],
  remoteWork: [],
  sponsorship: [],
  citizenship: [],
  yearsOfExperience: { min: 0, max: 50 },
  educationLevel: [],
  graduationYear: { min: null, max: null },
  domain: [],
  skillClusters: [],
  seniority: [],
  availability: [],
  velricScore: { min: 0, max: 10 },
};

/**
 * Returns true if filters match default state (all cleared).
 * Used to auto-apply "reset" when user manually clears all filters.
 */
export function isFiltersDefault(filters: FilterState): boolean {
  return (
    filters.location.length === 0 &&
    filters.remoteWork.length === 0 &&
    filters.sponsorship.length === 0 &&
    filters.citizenship.length === 0 &&
    filters.yearsOfExperience.min === 0 &&
    filters.yearsOfExperience.max === 50 &&
    filters.educationLevel.length === 0 &&
    filters.graduationYear.min === null &&
    filters.graduationYear.max === null &&
    filters.domain.length === 0 &&
    filters.skillClusters.length === 0 &&
    filters.seniority.length === 0 &&
    filters.availability.length === 0 &&
    filters.velricScore.min === 0 &&
    filters.velricScore.max === 10
  );
}

/**
 * Serializes filters, search query, and page number to URL query parameters
 */
export function serializeFiltersToUrl(
  filters: FilterState,
  searchQuery: string,
  page: number
): URLSearchParams {
  const params = new URLSearchParams();

  // Search query
  if (searchQuery.trim()) {
    params.set('q', searchQuery.trim());
  }

  // Array filters - only add if non-empty
  if (filters.educationLevel.length > 0) {
    params.set('edu', filters.educationLevel.join(','));
  }
  if (filters.graduationYear.min !== null || filters.graduationYear.max !== null) {
    if (filters.graduationYear.min !== null) {
      params.set('minGrad', filters.graduationYear.min.toString());
    }
    if (filters.graduationYear.max !== null) {
      params.set('maxGrad', filters.graduationYear.max.toString());
    }
  }
  if (filters.domain.length > 0) {
    params.set('domain', filters.domain.join(','));
  }
  if (filters.seniority.length > 0) {
    params.set('seniority', filters.seniority.join(','));
  }
  if (filters.availability.length > 0) {
    params.set('avail', filters.availability.join(','));
  }

  if (filters.velricScore.min > 0 || filters.velricScore.max < 10) {
    if (filters.velricScore.min > 0) {
      params.set('minScore', filters.velricScore.min.toString());
    }
    if (filters.velricScore.max < 10) {
      params.set('maxScore', filters.velricScore.max.toString());
    }
  }

  // Page number - only add if > 1
  if (page > 1) {
    params.set('page', page.toString());
  }

  return params;
}

/**
 * Deserializes URL query parameters into filters, search query, and page number
 */
export function deserializeFiltersFromUrl(query: any): {
  filters: FilterState;
  searchQuery: string;
  page: number;
} {
  const filters: FilterState = { ...DEFAULT_FILTERS };
  const searchQuery = (query.q as string) || '';
  const page = parseInt(query.page as string) || 1;

  // Parse array filters
  if (query.edu) {
    filters.educationLevel = (query.edu as string).split(',').filter(Boolean);
  }
  if (query.minGrad !== undefined || query.maxGrad !== undefined) {
    const minGrad = query.minGrad ? parseInt(query.minGrad as string) : null;
    const maxGrad = query.maxGrad ? parseInt(query.maxGrad as string) : null;
    filters.graduationYear = { min: minGrad, max: maxGrad };
  }
  if (query.domain) {
    filters.domain = (query.domain as string).split(',').filter(Boolean);
  }
  if (query.seniority) {
    // Map old seniority values to new survey form values
    const seniorityMapping: { [key: string]: string } = {
      'Beginner': 'Developing',
      'Intermediate': 'Proficient',
      'Professional': 'Expert'
    };
    
    filters.seniority = (query.seniority as string)
      .split(',')
      .map((s) => s.trim())
      .map((s) => seniorityMapping[s] || s) // Map old values to new, or keep if already new
      .filter(Boolean);
  }
  if (query.avail) {
    filters.availability = (query.avail as string).split(',').filter(Boolean);
  }

  if (query.minScore !== undefined || query.maxScore !== undefined) {
    const minScore = parseFloat(query.minScore as string) || 0;
    const maxScore = parseFloat(query.maxScore as string) || 10;
    filters.velricScore = {
      min: Math.max(0, Math.min(minScore, 10)),
      max: Math.max(0, Math.min(maxScore, 10)),
    };
  }

  return { filters, searchQuery, page };
}

/**
 * Generates a cache key from URL query parameters
 */
export function getCacheKey(query: any): string {
  // Create a sorted, deterministic string from query params
  const params = new URLSearchParams();
  const keys = Object.keys(query).sort();

  for (const key of keys) {
    const value = query[key];
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }

  return `recruiter_candidates_${params.toString()}`;
}

/**
 * Saves candidates data to sessionStorage cache
 */
export function saveCandidatesToCache(
  key: string,
  candidates: any[],
  total: number
): void {
  try {
    const data: CachedCandidatesData = {
      candidates,
      total,
      timestamp: Date.now(),
    };
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    // Handle quota exceeded or other storage errors gracefully
    console.warn('Failed to save to cache:', error);
  }
}

/**
 * Loads candidates data from sessionStorage cache
 */
export function loadCandidatesFromCache(key: string): CachedCandidatesData | null {
  try {
    const cached = sessionStorage.getItem(key);
    if (!cached) return null;

    const data = JSON.parse(cached) as CachedCandidatesData;
    return data;
  } catch (error) {
    console.warn('Failed to load from cache:', error);
    return null;
  }
}

/**
 * Checks if cached data is still valid based on age
 * @param timestamp Cache timestamp in milliseconds
 * @param maxAgeMinutes Maximum age in minutes (default: 5)
 */
export function isCacheValid(timestamp: number, maxAgeMinutes: number = 5): boolean {
  const ageMs = Date.now() - timestamp;
  const maxAgeMs = maxAgeMinutes * 60 * 1000;
  return ageMs < maxAgeMs;
}

/**
 * Clears old caches from sessionStorage (older than 24 hours)
 */
export function clearOldCaches(): void {
  try {
    const keysToRemove: string[] = [];
    const oneDayMs = 24 * 60 * 60 * 1000;

    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith('recruiter_candidates_')) {
        const cached = sessionStorage.getItem(key);
        if (cached) {
          try {
            const data = JSON.parse(cached) as CachedCandidatesData;
            if (Date.now() - data.timestamp > oneDayMs) {
              keysToRemove.push(key);
            }
          } catch {
            // Invalid data, mark for removal
            keysToRemove.push(key);
          }
        }
      }
    }

    keysToRemove.forEach(key => sessionStorage.removeItem(key));
  } catch (error) {
    console.warn('Failed to clear old caches:', error);
  }
}

const SAVED_CANDIDATES_KEY_PREFIX = 'recruiter_saved_candidates';

/**
 * Loads saved candidates set from sessionStorage (per recruiter to avoid leaking across accounts)
 * @param recruiterId - Current recruiter user id; if empty, uses a fallback key (e.g. pre-login)
 */
export function loadSavedCandidates(recruiterId?: string): Set<string> {
  try {
    const key = recruiterId ? `${SAVED_CANDIDATES_KEY_PREFIX}_${recruiterId}` : SAVED_CANDIDATES_KEY_PREFIX;
    const saved = sessionStorage.getItem(key);
    return saved ? new Set(JSON.parse(saved)) : new Set();
  } catch {
    return new Set();
  }
}

/**
 * Saves saved candidates set to sessionStorage (per recruiter)
 * @param recruiterId - Current recruiter user id; if empty, uses fallback key
 */
export function saveSavedCandidates(savedCandidates: Set<string>, recruiterId?: string): void {
  try {
    const key = recruiterId ? `${SAVED_CANDIDATES_KEY_PREFIX}_${recruiterId}` : SAVED_CANDIDATES_KEY_PREFIX;
    sessionStorage.setItem(key, JSON.stringify([...savedCandidates]));
  } catch (error) {
    console.warn('Failed to save saved candidates:', error);
  }
}

/**
 * Saves accumulated candidates list (for multi-page navigation)
 * Key format: recruiter_accumulated_candidates_{filterKey}
 */
export function saveAccumulatedCandidates(
  filters: FilterState,
  searchQuery: string,
  candidates: any[],
  total: number = 0
): void {
  try {
    // Create cache key WITHOUT page number to identify filter state
    const params = new URLSearchParams();
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    if (filters.educationLevel.length > 0) {
      params.set('edu', filters.educationLevel.join(','));
    }
    if (filters.graduationYear.min !== null || filters.graduationYear.max !== null) {
      if (filters.graduationYear.min !== null) {
        params.set('minGrad', filters.graduationYear.min.toString());
      }
      if (filters.graduationYear.max !== null) {
        params.set('maxGrad', filters.graduationYear.max.toString());
      }
    }
    if (filters.domain.length > 0) {
      params.set('domain', filters.domain.join(','));
    }
    if (filters.seniority.length > 0) {
      params.set('seniority', filters.seniority.join(','));
    }
    if (filters.availability.length > 0) {
      params.set('avail', filters.availability.join(','));
    }
    if (filters.velricScore.min > 0 || filters.velricScore.max < 10) {
      if (filters.velricScore.min > 0) {
        params.set('minScore', filters.velricScore.min.toString());
      }
      if (filters.velricScore.max < 10) {
        params.set('maxScore', filters.velricScore.max.toString());
      }
    }

    const key = `recruiter_accumulated_candidates_${params.toString()}`;
    const data = {
      candidates,
      total,
      timestamp: Date.now(),
    };
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.warn('Failed to save accumulated candidates:', error);
  }
}

/**
 * Loads accumulated candidates list (for multi-page navigation)
 * Returns { candidates, total } or null
 */
export function loadAccumulatedCandidates(
  filters: FilterState,
  searchQuery: string
): { candidates: any[]; total: number } | null {
  try {
    // Create cache key WITHOUT page number to identify filter state
    const params = new URLSearchParams();
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    if (filters.educationLevel.length > 0) {
      params.set('edu', filters.educationLevel.join(','));
    }
    if (filters.graduationYear.min !== null || filters.graduationYear.max !== null) {
      if (filters.graduationYear.min !== null) {
        params.set('minGrad', filters.graduationYear.min.toString());
      }
      if (filters.graduationYear.max !== null) {
        params.set('maxGrad', filters.graduationYear.max.toString());
      }
    }
    if (filters.domain.length > 0) {
      params.set('domain', filters.domain.join(','));
    }
    if (filters.seniority.length > 0) {
      params.set('seniority', filters.seniority.join(','));
    }
    if (filters.availability.length > 0) {
      params.set('avail', filters.availability.join(','));
    }
    if (filters.velricScore.min > 0 || filters.velricScore.max < 10) {
      if (filters.velricScore.min > 0) {
        params.set('minScore', filters.velricScore.min.toString());
      }
      if (filters.velricScore.max < 10) {
        params.set('maxScore', filters.velricScore.max.toString());
      }
    }

    const key = `recruiter_accumulated_candidates_${params.toString()}`;
    const cached = sessionStorage.getItem(key);
    if (!cached) return null;

    const data = JSON.parse(cached);
    // Check if data is still valid (< 5 minutes old)
    if (isCacheValid(data.timestamp, 5)) {
      return {
        candidates: data.candidates,
        total: data.total || 0,
      };
    }
    return null;
  } catch (error) {
    console.warn('Failed to load accumulated candidates:', error);
    return null;
  }
}
