import Head from "next/head";
import { useMemo, useState, useEffect, useCallback, useRef, ReactElement } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Filter, Search, Bookmark, BookmarkCheck, MapPin, Mail, Linkedin, Github, X, SlidersHorizontal, Loader2, User, Calendar, Briefcase, ChevronDown, ThumbsUp, ThumbsDown, UserCheck, Shield, Clock, MessageCircle, Download, Lock } from "lucide-react";
import CandidateProfileModal from "@/components/recruiter/CandidateProfileModal";
import HiringConstraintsModal from "@/components/recruiter/HiringConstraintsModal";
import ScheduleInterviewFormModal from "@/components/recruiter/ScheduleInterviewFormModal";
import SendMessageModal from "@/components/recruiter/SendMessageModal";
import CandidateFilterSidebar from "@/components/recruiter/CandidateFilterSidebar";
import RecruiterDecisionModal from "@/components/recruiter/RecruiterDecisionModal";
import { ProtectedDashboardRoute } from "@/components/auth/ProtectedRoute";
import { useRouter } from "next/router";
import RecruiterDashboardLayout from "@/components/layouts/RecruiterDashboardLayout";
import { getIndustryOptions } from "@/utils/surveyValidation";
import { useSnackbar } from "@/hooks/useSnackbar";
import { usePermissions } from "@/hooks/usePermissions";
import ThreeDotsLoader from "@/components/ThreeDotsLoader";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { api } from "@/utils/apiClient";
import { NextPageWithLayout } from "../_app";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import {
  deserializeFiltersFromUrl,
  serializeFiltersToUrl,
  getCacheKey,
  loadCandidatesFromCache,
  saveCandidatesToCache,
  isCacheValid,
  clearOldCaches,
  DEFAULT_FILTERS,
  isFiltersDefault,
  type FilterState,
} from "@/utils/candidateSearchState";

// All industries from survey form (Step 1)
const allIndustries = [
  "Technology & Software",
  "Finance & Banking",
  "Product Management",
  "Healthcare & Medical",
  "Marketing & Advertising",
  "Education & Learning",
  "Design & Creative",
  "E-commerce & Retail",
  "Data Science & Analytics",
  "Startup Founder",
  "Other"
];

// Domain filters use industries from survey
const domainFilters = ["All", ...allIndustries];

// MSM departments for department filtering (same as backend)
const MSM_DEPARTMENTS = ["msm", "msm-finance", "msm-productmanagement", "msm-marketing", "msm-technology", "msm-education"];

// Map candidate domain to survey industry for filtering
const candidateDomainAliases: Record<string, string> = {
  "frontend": "Technology & Software",
  "frontend development": "Technology & Software",
  "backend": "Technology & Software",
  "backend development": "Technology & Software",
  "full stack": "Technology & Software",
  "data": "Data Science & Analytics",
 "data analytics": "Data Science & Analytics",
  "data science": "Data Science & Analytics",
  "marketing": "Marketing & Advertising",
  "growth marketing": "Marketing & Advertising",
  "finance": "Finance & Banking",
  "product management": "Product Management",
  "healthcare": "Healthcare & Medical",
  "education": "Education & Learning",
  "design": "Design & Creative",
  "e-commerce": "E-commerce & Retail",
  "startup": "Startup Founder",
};

interface CandidateClustersDisplay {
  core_stack: string[];
  domain_tags: string[];
  strength_tags: string[];
}

interface DisplayCandidate {
  id: string;
  name: string;
  email?: string;
  domain: string;
  industry?: string;
  velricScore: number;
  missionsCompleted?: number;
  location?: string;
  skills: string[];
  clusters: CandidateClustersDisplay;
  about?: string;
  linkedin?: string;
  github?: string;
  profile_image?: string | null;
  docverifyStatus?: 'Verified' | 'Pending' | 'Flagged' | null;
  isUserVerified?: boolean;
}

// Check if a candidate matches an industry option
function candidateMatchesIndustryOption(candidate: DisplayCandidate, industryOption: string): boolean {
  const optionLower = industryOption.toLowerCase();

  const skillsMatch = (candidate.skills || []).some((skill) =>
    skill.toLowerCase().includes(optionLower)
  );

  const specializationSources = [
    ...(candidate.clusters?.core_stack || []),
    ...(candidate.clusters?.domain_tags || []),
    ...(candidate.clusters?.strength_tags || []),
    candidate.domain,
    candidate.industry,
  ].filter(Boolean) as string[];

  const specializationMatch = specializationSources.some((spec) =>
    spec.toLowerCase().includes(optionLower) || optionLower.includes(spec.toLowerCase())
  );

  const keywordMatches = [
    (optionLower.includes("frontend") || optionLower.includes("react")) &&
      (candidate.domain.toLowerCase().includes("frontend") ||
        candidate.skills.some((s) => ["react", "typescript", "javascript"].some((tech) => s.toLowerCase().includes(tech)))),
    (optionLower.includes("backend") || optionLower.includes("node")) &&
      (candidate.domain.toLowerCase().includes("backend") ||
        candidate.skills.some((s) => ["node", "python", "java", "api"].some((tech) => s.toLowerCase().includes(tech)))),
    optionLower.includes("full stack") && candidate.skills.length > 5,
    optionLower.includes("ai") &&
      candidate.skills.some((s) => ["ai", "ml", "tensorflow", "pytorch"].some((tech) => s.toLowerCase().includes(tech))),
    optionLower.includes("data") &&
      (candidate.domain.toLowerCase().includes("data") ||
        candidate.skills.some((s) => ["sql", "tableau", "pandas"].some((tech) => s.toLowerCase().includes(tech)))),
    optionLower.includes("marketing") &&
      (candidate.domain.toLowerCase().includes("marketing") ||
        candidate.skills.some((s) => ["marketing", "growth", "content"].some((tech) => s.toLowerCase().includes(tech)))),
  ].some(Boolean);

  return skillsMatch || specializationMatch || keywordMatches;
}

interface ApiCandidate {
  id: string;
  name: string;
  email: string;
  onboarded: boolean;
  profile_complete: boolean;
  velricScore?: number;
  missionsCompleted?: number;
  domain?: string;
  location?: string;
  industry?: string;
  mission_focus?: string[];
  strength_areas?: string[];
  experience_summary?: string;
  education_level?: string;
  learning_preference?: string;
  skills?: string[];
  clusters?: string[];
  profile_image?: string | null;
  logistics_preferences?: {
    current_region?: string;
    current_country?: string;
    current_state?: string;
    current_city?: string;
    legal_authorized_work?: string;
    requires_sponsorship?: string;
    relocation_openness?: string;
    work_preference?: string;
    legal_work_regions?: string[];
    sponsorship_consideration?: string;
    sponsorship_regions?: string[];
    relocation_regions?: string;
    remote_work_international?: string;
  };
  interview_availability?: {
    timeSlots?: Array<{ day: string; startTime: string; endTime: string }>;
    timezone?: string;
  };
  docverifyStatus?: 'Verified' | 'Pending' | 'Flagged' | null;
  isUserVerified?: boolean;
}

interface HiringConstraints {
  location?: string[];
  visaSponsorshipAllowed: boolean;
  relocationRequired: boolean;
  preferredTimezone?: string;
  workPreference?: "on_site" | "hybrid" | "remote" | "open_to_all";
}

function CandidatesPageContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { can } = usePermissions();

  // Track if we're programmatically updating the URL to prevent loops
  const isUpdatingUrl = useRef(false);
  // Track the previous page to detect when we return from a profile
  const prevPageRef = useRef<number>(1);
  // Track last recruiter id so we clear candidates when a different recruiter logs in (avoid showing wrong company cache)
  const lastRecruiterIdRef = useRef<string | undefined>(undefined);
  // Increment on each fetch so we only apply the latest response (avoid wrong data when switching scope/filters quickly)
  const fetchIdRef = useRef(0);
  const candidateIdsRef = useRef<string>('');
  const sentinelRef = useRef<HTMLDivElement>(null);
  const activeFiltersRef = useRef<FilterState>(DEFAULT_FILTERS);
  type CandidateScope = 'company' | 'all' | 'saved';
  const candidateScopeRef = useRef<CandidateScope>('company');

  // Saved candidates (bookmarks) - loaded per recruiter when recruiterUser is set
  const [savedCandidates, setSavedCandidates] = useState<Set<string>>(() => new Set());
  // Initialize search query from URL
  const [searchQuery, setSearchQuery] = useState(() => {
    if (!router.isReady) return "";
    const { searchQuery } = deserializeFiltersFromUrl(router.query);
    return searchQuery;
  });
  const [showFilters, setShowFilters] = useState(false);
  // Filters per scope (All vs Company) so switching tabs doesn't carry over the other tab's filters
  const [filtersByScope, setFiltersByScope] = useState<Record<'company' | 'all', FilterState>>(() => ({
    company: DEFAULT_FILTERS,
    all: DEFAULT_FILTERS,
  }));
  const [activeFiltersByScope, setActiveFiltersByScope] = useState<Record<'company' | 'all', FilterState>>(() => ({
    company: DEFAULT_FILTERS,
    all: DEFAULT_FILTERS,
  }));
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedProfileCandidate, setSelectedProfileCandidate] = useState<{
    id: string;
    name: string;
    email?: string;
    velricScore?: number;
  } | null>(null);
  const [candidates, setCandidates] = useState<ApiCandidate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCandidates, setTotalCandidates] = useState(0);
  // Initialize current page from URL
  const [currentPage, setCurrentPage] = useState(() => {
    if (!router.isReady) return 1;
    const { page } = deserializeFiltersFromUrl(router.query);
    return page;
  });
  const [showConstraintsModal, setShowConstraintsModal] = useState(false);
  const [hiringConstraints, setHiringConstraints] = useState<HiringConstraints | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<{
    id: string;
    name: string;
    email?: string;
  } | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [decisionType, setDecisionType] = useState<'offer' | 'reject' | 'second-interview'>('offer');
  const [isZoomRequiredModalOpen, setIsZoomRequiredModalOpen] = useState(false);
  const [zoomConnected, setZoomConnected] = useState(false);
  const [checkingZoom, setCheckingZoom] = useState(false);
  const [candidateInterviewRequests, setCandidateInterviewRequests] = useState<Map<string, any[]>>(new Map());
  const [candidateEligibility, setCandidateEligibility] = useState<Map<string, { canSchedule: boolean; reason?: string }>>(new Map());
  const [isLoadingBatchStatus, setIsLoadingBatchStatus] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportSelectionMode, setIsExportSelectionMode] = useState(false);
  const [selectedForExport, setSelectedForExport] = useState<Set<string>>(() => new Set());
  const [actionPermissions, setActionPermissions] = useState<Map<string, {
    canSendOffer: boolean;
    canSendRejection: boolean;
    canRequestSecondRound: boolean;
    reasons: {
      offer?: string;
      rejection?: string;
      secondRound?: string;
    };
  }>>(new Map());

  const CANDIDATES_SCOPE_KEY = 'velric_recruiter_candidates_scope';
  const [candidateScope, setCandidateScope] = useState<CandidateScope>(() => {
    if (typeof window === 'undefined') return 'company';
    const stored = localStorage.getItem(CANDIDATES_SCOPE_KEY);
    if (stored === 'all' || stored === 'saved') return stored;
    return 'company';
  });
  const setCandidateScopeAndStore = useCallback((scope: CandidateScope) => {
    setCandidateScope(scope);
    if (typeof window !== 'undefined') localStorage.setItem(CANDIDATES_SCOPE_KEY, scope);
  }, []);

  const [recruiterUser, setRecruiterUser] = useState<{ id?: string; company?: string | null } | null>(null);
  const showCompanyScopeToggle = Boolean(recruiterUser?.company);
  
  // MSM department filter state
  const [companyDepartmentFilter, setCompanyDepartmentFilter] = useState<string>("all");
  const [availableDepartments, setAvailableDepartments] = useState<string[] | undefined>(undefined);
  const [userCompanyFromApi, setUserCompanyFromApi] = useState<string | null>(null);
  // If recruiter has no company in localStorage, switch away from 'company' scope
  useEffect(() => {
    if (candidateScope !== "company") return;
    if (!userCompanyFromApi?.trim()) setCandidateScopeAndStore("all");
  }, [candidateScope, userCompanyFromApi, setCandidateScopeAndStore]);

  // When scope is 'saved', use same filters as 'all'
  const filterScope: 'company' | 'all' = candidateScope === 'saved' ? 'all' : candidateScope;
  const filters = filtersByScope[filterScope];
  const activeFilters = activeFiltersByScope[filterScope];

  // Reset export selection when changing tab (scope)
  useEffect(() => {
    setIsExportSelectionMode(false);
    setSelectedForExport(new Set());
    // Reset department filter when leaving company scope
    if (candidateScope !== 'company') {
      setCompanyDepartmentFilter('all');
    }
  }, [candidateScope]);

  // Check Zoom connection status on component mount
  useEffect(() => {
    const checkZoomStatus = async () => {
      try {
        setCheckingZoom(true);
        
        // Get Supabase token from localStorage
        let token = '';
        const possibleKeys = [
          'sb-yzszgcnuxpkvxueivbyx-auth-token',
          'supabase.auth.token',
          'auth.token',
        ];
        
        for (const key of possibleKeys) {
          const stored = localStorage.getItem(key);
          if (stored) {
            try {
              const parsed = JSON.parse(stored);
              token = parsed.access_token || stored;
              break;
            } catch (e) {
              if (stored.startsWith('eyJ')) {
                token = stored;
                break;
              }
            }
          }
        }

        // If no token found, search all localStorage keys
        if (!token) {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key) {
              const stored = localStorage.getItem(key);
              if (stored && stored.startsWith('eyJ')) {
                token = stored;
                break;
              }
            }
          }
        }

        if (!token) {
          console.log('[Candidates] No auth token found for Zoom check');
          return;
        }

        const headers: HeadersInit = {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        };

        const response = await fetch('/api/recruiter/zoom/status', {
          method: 'GET',
          headers,
          credentials: 'include',
        });

        if (response.ok) {
          const data = await response.json();
          setZoomConnected(data.connected || false);
          console.log('[Candidates] Zoom connection status:', data.connected);
        } else {
          console.warn('[Candidates] Failed to check Zoom status:', response.status);
          setZoomConnected(false);
        }
      } catch (error) {
        console.error('[Candidates] Error checking Zoom status:', error);
        setZoomConnected(false);
      } finally {
        setCheckingZoom(false);
      }
    };

    checkZoomStatus();
  }, []);

  activeFiltersRef.current = activeFilters;
  candidateScopeRef.current = candidateScope;

  // Search runs only on Search button click or Enter; activeSearchQuery is what we send to the API
  const [activeSearchQuery, setActiveSearchQuery] = useState(searchQuery);
  const [activePage, setActivePage] = useState(currentPage);

  // Clear old caches on mount
  useEffect(() => {
    clearOldCaches();
  }, []);

  // Clear candidates and load this recruiter's saved list from DB when recruiter is set or changes
  useEffect(() => {
    const currentId = recruiterUser?.id;
    if (!currentId) return;
    if (lastRecruiterIdRef.current !== undefined && lastRecruiterIdRef.current !== currentId) {
      setCandidates([]);
      setTotalCandidates(0);
    }
    lastRecruiterIdRef.current = currentId;

    const fetchSaved = async () => {
      try {
        const response = await api.get("/api/recruiter/saved-candidates");
        if (response.success && Array.isArray((response.data as { savedIds?: string[] })?.savedIds)) {
          setSavedCandidates(new Set((response.data as { savedIds: string[] }).savedIds));
        }
      } catch {
        // keep empty set on error
      }
    };
    fetchSaved();
  }, [recruiterUser?.id]);

  // Load recruiter user (localStorage + /api/user) to show company scope toggle - same condition as recruiter-dashboard company sections
  useEffect(() => {
    const initUser = async () => {
      const userDataString = localStorage.getItem("velric_user");
      if (!userDataString) return;
      try {
        const parsedUser = JSON.parse(userDataString);
        const isRecruiter = Boolean(parsedUser.isRecruiter ?? parsedUser.is_recruiter);
        if (!isRecruiter) return;
        setRecruiterUser(parsedUser);
        
        // Initialize available departments immediately for MSM main recruiter
        if (parsedUser?.company?.toLowerCase() === 'msm') {
          setAvailableDepartments(MSM_DEPARTMENTS);
          // Keep "all" as default to show all departments
        }
        
        if (parsedUser?.id) {
          try {
            const response = await api.get("/api/user");
            if (response.success && response.data?.user) {
              const fresh = response.data.user;
              const companyFromUsersTable = (fresh as { company?: string | null }).company ?? null;
              setUserCompanyFromApi(companyFromUsersTable?.trim() ?? null);
              setRecruiterUser((prev) => (prev ? { ...prev, ...fresh } : { ...fresh }));
              // Re-check for MSM with fresh data
              if (fresh?.company?.toLowerCase() === 'msm' && !availableDepartments) {
                setAvailableDepartments(MSM_DEPARTMENTS);
                // Keep "all" as default
              }
            } else {
              setUserCompanyFromApi(null);
            }
          } catch {
            setUserCompanyFromApi(null);
          }
        }
      } catch {
        // ignore
      }
    };
    initUser();
  }, []);

  // Restore tab (scope) from URL when returning from profile; allow "company" only when user has company in users table (from API)
  useEffect(() => {
    if (!router.isReady) return;
    const scopeFromUrl = router.query.scope as string | undefined;
    if (scopeFromUrl && (scopeFromUrl === "all" || scopeFromUrl === "saved" || scopeFromUrl === "company")) {
      if (scopeFromUrl === "company" && !userCompanyFromApi?.trim()) return;
      setCandidateScopeAndStore(scopeFromUrl as CandidateScope);
    }
  }, [router.isReady, router.query.scope, userCompanyFromApi, setCandidateScopeAndStore]);

  // Sync URL changes back to state (filters, search, page only; tab can also come from URL above)
  useEffect(() => {
    if (!router.isReady || isUpdatingUrl.current) return;

    const { filters: urlFilters, searchQuery: urlSearch, page: urlPage } =
      deserializeFiltersFromUrl(router.query);

    const currentStateStr = JSON.stringify({
      filters: filtersByScope[filterScope],
      searchQuery,
      currentPage,
    });
    const urlStateStr = JSON.stringify({
      filters: urlFilters,
      searchQuery: urlSearch,
      currentPage: urlPage,
    });

    if (currentStateStr !== urlStateStr) {
      const isReturningFromProfile = prevPageRef.current > 1 && urlPage === 1;
      if (isReturningFromProfile && candidates.length > 0) {
        setCandidates([]);
      }

      setFiltersByScope((prev) => ({ ...prev, [filterScope]: urlFilters }));
      setActiveFiltersByScope((prev) => ({ ...prev, [filterScope]: urlFilters }));
      setSearchQuery(urlSearch);
      setCurrentPage(urlPage);
      setActiveSearchQuery(urlSearch);
      setActivePage(urlPage);
      prevPageRef.current = urlPage;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.query, router.isReady]);

  const prevFiltersDefaultRef = useRef(true);
  useEffect(() => {
    const nowDefault = isFiltersDefault(filters);
    if (nowDefault && !prevFiltersDefaultRef.current) {
      setActiveFiltersByScope((prev) => ({ ...prev, [filterScope]: { ...DEFAULT_FILTERS } }));
      setCurrentPage(1);
      setActivePage(1);
    }
    prevFiltersDefaultRef.current = nowDefault;
  }, [filters, filterScope]);

  // Search: apply when user clicks Search, presses Enter, or clears the input (empty = call API without search param). Always send page 1.
  useEffect(() => {
    if (searchQuery === "") {
      setActiveSearchQuery("");
      setCurrentPage(1);
      setActivePage(1);
    }
  }, [searchQuery]);

  // Sync state changes to URL (filters, search, page, scope so return from profile keeps tab)
  useEffect(() => {
    if (!router.isReady) return;

    const params = serializeFiltersToUrl(filters, searchQuery, currentPage);
    params.set("scope", candidateScope);
    const newQuery = Object.fromEntries(params.entries());

    const currentQuery = new URLSearchParams(
      Object.entries(router.query).map(([k, v]) => [k, String(v)])
    ).toString();
    const newQueryString = params.toString();

    if (currentQuery !== newQueryString) {
      isUpdatingUrl.current = true;
      router.replace(
        { pathname: router.pathname, query: newQuery },
        undefined,
        { shallow: true }
      ).then(() => {
        isUpdatingUrl.current = false;
      });
    }
  }, [filters, searchQuery, currentPage, router.isReady, router]);

  // Check if constraints modal should be shown on first load
  useEffect(() => {
    const hasSeenModal = sessionStorage.getItem("recruiter_constraints_seen");
    const savedConstraints = sessionStorage.getItem("recruiter_hiring_constraints");
    
    if (!hasSeenModal && !savedConstraints) {
      setShowConstraintsModal(true);
    } else if (savedConstraints) {
      try {
        const parsed = JSON.parse(savedConstraints);
        setHiringConstraints(parsed);
      } catch (e) {
        console.warn("Failed to parse saved constraints:", e);
      }
    }
  }, []);

  /** True only when constraints are set to non-default values (used for Constraints button active state) */
  const hasActiveConstraints = (c: HiringConstraints | null): boolean => {
    if (!c) return false;
    const hasLocation = c.location && c.location.length > 0;
    const hasRelocation = c.relocationRequired === true;
    const hasTimezone = !!(c.preferredTimezone && c.preferredTimezone.trim());
    const hasWorkPreference = !!(c.workPreference && c.workPreference.trim());
    return hasLocation || hasRelocation || hasTimezone || hasWorkPreference;
  };

  const handleConstraintsSave = (constraints: HiringConstraints | null) => {
    setHiringConstraints(constraints);
    setCurrentPage(1);
    setActivePage(1);
    setCandidates([]);
    setShowConstraintsModal(false);
    sessionStorage.setItem("recruiter_constraints_seen", "true");
    if (constraints == null) {
      sessionStorage.removeItem("recruiter_hiring_constraints");
    }
  };

  const handleConstraintsClose = () => {
    setShowConstraintsModal(false);
  };

  const handleConstraintsReset = () => {
    sessionStorage.removeItem("recruiter_hiring_constraints");
    setHiringConstraints(null);
    setCurrentPage(1);
    setActivePage(1);
    setCandidates([]);
    setShowConstraintsModal(false);
  };

  // Fetch candidates from API with active values (with cache support)
  useEffect(() => {
    const fetchCandidates = async () => {
      // So we only apply this fetch's result if scope/filters haven't changed (avoid wrong data when switching tabs)
      const thisFetchId = ++fetchIdRef.current;

      // If we're on a page > 1 but have no candidates, it means we reloaded on that page
      // Reset to page 1 to load all pages in sequence
      if (activePage > 1 && candidates.length === 0) {
        console.log(`[Candidates] Page > 1 with empty candidates (reload detected), resetting to page 1`);
        setActivePage(1);
        setCurrentPage(1);
        return; // Exit early, the effect will run again with page 1
      }

      // Only show full-page loader on initial load (page 1) or when filters change
      if (activePage === 1) {
        setIsLoading(true);
      } else {
        setLoadingMore(true);
      }

      // Saved tab with no saved candidates: show empty, skip API
      if (candidateScopeRef.current === 'saved' && savedCandidates.size === 0) {
        if (thisFetchId !== fetchIdRef.current) return;
        setCandidates([]);
        setTotalCandidates(0);
        setIsLoading(false);
        setLoadingMore(false);
        return;
      }

      try {
        // Include recruiter id in cache key so different company recruiters don't see each other's cached list
        const userDataString = localStorage.getItem("velric_user");
        const recruiterId = (() => {
          try {
            return userDataString ? (JSON.parse(userDataString) as { id?: string })?.id ?? "" : "";
          } catch {
            return "";
          }
        })();

        // Only use sessionStorage cache when we have a valid recruiter id (avoid stale/wrong cache)
        // Never use cache for Saved tab: the list comes from DB and changes when user saves/unsaves; cache key does not include saved IDs so would show stale list
        const isSavedTab = candidateScopeRef.current === "saved";
        const canUseCache = Boolean(recruiterId) && !isSavedTab;

        const queryForCache = serializeFiltersToUrl(activeFiltersRef.current, activeSearchQuery, activePage);
        const cacheKeyQuery = Object.fromEntries(queryForCache.entries());
        (cacheKeyQuery as Record<string, string>).recruiterId = recruiterId || "anon";
        (cacheKeyQuery as Record<string, string>).scope = candidateScopeRef.current;
        // Include department filter in cache key for MSM recruiters
        if (companyDepartmentFilter !== "all") {
          (cacheKeyQuery as Record<string, string>).companyDepartment = companyDepartmentFilter;
        }
        if (hiringConstraints) {
          (cacheKeyQuery as Record<string, string>).constraintLocation = (hiringConstraints.location && hiringConstraints.location[0]) || "";
          (cacheKeyQuery as Record<string, string>).constraintRelocationRequired = hiringConstraints.relocationRequired ? "true" : "false";
          (cacheKeyQuery as Record<string, string>).constraintVisaSponsorshipAllowed = hiringConstraints.visaSponsorshipAllowed ? "true" : "false";
          (cacheKeyQuery as Record<string, string>).constraintWorkPreference = hiringConstraints.workPreference || "";
        }
        const cacheKey = getCacheKey(cacheKeyQuery);
        const cached = canUseCache ? loadCandidatesFromCache(cacheKey) : null;

        // Use cache if valid (< 5 minutes old) - only when we have a recruiter id and not on Saved tab
        if (cached && isCacheValid(cached.timestamp)) {
          if (thisFetchId !== fetchIdRef.current) return; // Stale: user switched scope/filters
          console.log(`[Candidates] Using cached data for page ${activePage}`);
          if (activePage === 1) {
            setCandidates(cached.candidates);
          } else {
            setCandidates((prev) => [...prev, ...cached.candidates]);
          }
          setTotalCandidates(cached.total);
          setIsLoading(false);
          setLoadingMore(false);
          return;
        }

        // Send scope as-is (all | company | saved). When scope=saved, API loads saved IDs from DB; we do not send savedIds.
        const scopeToSend = candidateScopeRef.current;
        const filtersToSend = activeFiltersRef.current;

        const params = new URLSearchParams();
        if (activeSearchQuery) params.append("search", activeSearchQuery);

        if (filtersToSend.domain.length > 0) {
          params.append("domain", filtersToSend.domain.join(","));
        }
        params.append("minScore", filtersToSend.velricScore.min.toString());
        params.append("maxScore", filtersToSend.velricScore.max.toString());
        if (filtersToSend.skillClusters.length > 0) {
          params.append("skillClusters", filtersToSend.skillClusters.join(","));
        }
        if (filtersToSend.location.length > 0) {
          params.append("location", filtersToSend.location.join(","));
        }
        if (filtersToSend.remoteWork.length > 0) {
          params.append("remoteWork", filtersToSend.remoteWork.join(","));
        }
        if (filtersToSend.sponsorship.length > 0) {
          params.append("sponsorship", filtersToSend.sponsorship.join(","));
        }
        if (filtersToSend.citizenship.length > 0) {
          params.append("citizenship", filtersToSend.citizenship.join(","));
        }
        if (filtersToSend.yearsOfExperience.min > 0 || filtersToSend.yearsOfExperience.max < 50) {
          params.append("minExperience", filtersToSend.yearsOfExperience.min.toString());
          params.append("maxExperience", filtersToSend.yearsOfExperience.max.toString());
        }
        if (filtersToSend.educationLevel.length > 0) {
          params.append("educationLevel", filtersToSend.educationLevel.join(","));
        }
        if (filtersToSend.graduationYear.min !== null && filtersToSend.graduationYear.max !== null &&
            (filtersToSend.graduationYear.min > 2000 || filtersToSend.graduationYear.max < new Date().getFullYear())) {
          params.append("minGraduationYear", filtersToSend.graduationYear.min.toString());
          params.append("maxGraduationYear", filtersToSend.graduationYear.max.toString());
        }
        if (filtersToSend.seniority.length > 0) {
          params.append("seniority", filtersToSend.seniority.join(","));
        }
        if (filtersToSend.availability.length > 0) {
          params.append("availability", filtersToSend.availability.join(","));
        }

        params.append("page", activePage.toString());
        params.append("limit", "10");

        params.append("scope", scopeToSend);
        
        // Add company department filter for MSM recruiters
        if (scopeToSend === 'company' && companyDepartmentFilter !== "all") {
          params.append("companyDepartment", companyDepartmentFilter);
          console.log('[Candidates FE] Adding companyDepartment filter:', companyDepartmentFilter);
        }
        console.log('[Candidates FE] API request params:', params.toString());

        if (hiringConstraints) {
          if (hiringConstraints.location && hiringConstraints.location.length > 0) {
            params.append("constraintLocation", hiringConstraints.location[0]);
          }
          params.append("constraintRelocationRequired", hiringConstraints.relocationRequired ? "true" : "false");
          params.append("constraintVisaSponsorshipAllowed", hiringConstraints.visaSponsorshipAllowed ? "true" : "false");
          if (hiringConstraints.workPreference) {
            params.append("constraintWorkPreference", hiringConstraints.workPreference);
          }
        }

        const response = await api.get(`/api/recruiter/candidates?${params.toString()}`);

        if (thisFetchId !== fetchIdRef.current) return; // Stale: user switched scope/filters before this completed

        if (!response.success) {
          // Handle error gracefully without throwing
          console.error("Error fetching candidates:", response.error);
          showSnackbar(response.error || "Failed to load candidates", "error");
          if (activePage === 1) {
            setCandidates([]);
          }
          setTotalCandidates(0);
          setIsLoading(false);
          setLoadingMore(false);
          return;
        }

        const result = response.data || response;
        const candidatesData = result.candidates || [];
        const total = result.total || result.pagination?.total || 0;
        
        // Store available departments for MSM recruiters (preserve from earlier if not in response)
        if (result.availableDepartments) {
          setAvailableDepartments(result.availableDepartments);
          // Keep "all" as default to show all departments
        }

        if (recruiterId && !isSavedTab) {
          const queryForCacheWrite = serializeFiltersToUrl(activeFiltersRef.current, activeSearchQuery, activePage);
          const cacheKeyQueryWrite = Object.fromEntries(queryForCacheWrite.entries());
          (cacheKeyQueryWrite as Record<string, string>).recruiterId = recruiterId;
          (cacheKeyQueryWrite as Record<string, string>).scope = candidateScopeRef.current;
          // Include department filter in cache key for MSM recruiters
          if (companyDepartmentFilter !== "all") {
            (cacheKeyQueryWrite as Record<string, string>).companyDepartment = companyDepartmentFilter;
          }
          if (hiringConstraints) {
            (cacheKeyQueryWrite as Record<string, string>).constraintLocation = (hiringConstraints.location && hiringConstraints.location[0]) || "";
            (cacheKeyQueryWrite as Record<string, string>).constraintRelocationRequired = hiringConstraints.relocationRequired ? "true" : "false";
            (cacheKeyQueryWrite as Record<string, string>).constraintVisaSponsorshipAllowed = hiringConstraints.visaSponsorshipAllowed ? "true" : "false";
            (cacheKeyQueryWrite as Record<string, string>).constraintWorkPreference = hiringConstraints.workPreference || "";
          }
          const cacheKeyWrite = getCacheKey(cacheKeyQueryWrite);
          saveCandidatesToCache(cacheKeyWrite, candidatesData, total);
        }

        if (thisFetchId !== fetchIdRef.current) return; // Don't overwrite with stale data
        if (activePage === 1) {
          setCandidates(candidatesData);
        } else {
          setCandidates((prev) => [...prev, ...candidatesData]);
        }
        setTotalCandidates(total);
      } catch (err: any) {
        if (thisFetchId !== fetchIdRef.current) return;
        // Handle unexpected errors (network errors, etc.)
        console.error("Error fetching candidates:", err);
        showSnackbar(err.message || "Failed to load candidates. Please try again.", "error");
        if (activePage === 1) {
          setCandidates([]);
        }
        setTotalCandidates(0);
      } finally {
        if (thisFetchId === fetchIdRef.current) {
          setIsLoading(false);
          setLoadingMore(false);
        }
      }
    };

    if (router.isReady) {
      fetchCandidates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSearchQuery, activeFilters, activePage, candidateScope, router.isReady, recruiterUser?.id, companyDepartmentFilter, candidateScope === 'saved' ? Array.from(savedCandidates).sort().join(',') : '', hiringConstraints ? JSON.stringify({ location: hiringConstraints.location, relocationRequired: hiringConstraints.relocationRequired, visaSponsorshipAllowed: hiringConstraints.visaSponsorshipAllowed, workPreference: hiringConstraints.workPreference }) : null]);

  // Reset to page 1 only when user clicks Apply (handled in applyFilters)

  const applyFilters = useCallback(() => {
    setActiveFiltersByScope((prev) => ({ ...prev, [filterScope]: filters }));
    setCurrentPage(1);
    setActivePage(1);
    setShowFilters(false);
  }, [filters, filterScope]);

  candidateIdsRef.current = candidates.map((c) => c.id).sort().join(',');

  const refetchBatchStatus = useCallback(async () => {
    if (candidates.length === 0) return;

    const requestedIds = candidates.map((c) => c.id).sort().join(',');
    setIsLoadingBatchStatus(true);

    try {
      const userDataString = localStorage.getItem("velric_user");
      if (!userDataString) return;

      const parsedUser = JSON.parse(userDataString);
      const recruiterId = parsedUser.id;

      const candidateIds = candidates.map((c) => c.id);

      // Build candidate data map for eligibility checking
      const candidatesData: { [key: string]: { velricScore: number; missionsCompleted: number } } = {};
      candidates.forEach((candidate) => {
        candidatesData[candidate.id] = {
          velricScore: candidate.velricScore ?? 0,
          missionsCompleted: candidate.missionsCompleted ?? 0,
        };
      });

      const response = await api.post('/api/recruiter/candidates/batch-status', {
        recruiterId,
        candidateIds,
        candidatesData,
      });

      if (response.success && response.data) {
        if (candidateIdsRef.current !== requestedIds) return;

        const { interviews, eligibility, permissions } = response.data;

        const requestsMap = new Map<string, any[]>();
        Object.entries(interviews).forEach(([candidateId, interviewList]) => {
          requestsMap.set(candidateId, interviewList as any[]);
        });

        const eligibilityMap = new Map<string, { canSchedule: boolean; reason?: string }>();
        Object.entries(eligibility).forEach(([candidateId, status]) => {
          eligibilityMap.set(candidateId, status as any);
        });

        const permissionsMap = new Map<string, any>();
        Object.entries(permissions).forEach(([candidateId, perms]) => {
          permissionsMap.set(candidateId, perms);
        });

        setCandidateInterviewRequests(requestsMap);
        setCandidateEligibility(eligibilityMap);
        setActionPermissions(permissionsMap);
      }
    } catch (error) {
      console.error("Error fetching batch status:", error);
    } finally {
      setIsLoadingBatchStatus(false);
    }
  }, [candidates]);

  // Fetch interview requests and action permissions for candidates when they're loaded
  useEffect(() => {
    refetchBatchStatus();
  }, [candidates]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMoreCandidates = async () => {
    if (candidates.length < totalCandidates && !isLoading && !loadingMore) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      setActivePage(nextPage); // Also update active page
    }
  };

  // Intersection observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        // When the sentinel becomes visible and we have more candidates to load
        if (entry.isIntersecting && candidates.length < totalCandidates && !isLoading && !loadingMore) {
          loadMoreCandidates();
        }
      },
      {
        root: null,
        rootMargin: '100px', // Start loading 100px before reaching the bottom
        threshold: 0.01,
      }
    );

    if (sentinelRef.current) {
      observer.observe(sentinelRef.current);
    }

    return () => {
      if (sentinelRef.current) {
        observer.unobserve(sentinelRef.current);
      }
    };
  }, [candidates.length, totalCandidates, isLoading, loadingMore, loadMoreCandidates]);

  const resetFilters = () => {
    setFiltersByScope((prev) => ({ ...prev, [filterScope]: DEFAULT_FILTERS }));
    setActiveFiltersByScope((prev) => ({ ...prev, [filterScope]: { ...DEFAULT_FILTERS } }));
    setCurrentPage(1);
    setActivePage(1);
  };

  // Build same query params as list fetch (for export); includes hiring constraints when set
  const buildExportParams = useCallback(() => {
    const f = activeFiltersRef.current;
    const params = new URLSearchParams();
    params.set("scope", candidateScopeRef.current);
    if (activeSearchQuery) params.set("search", activeSearchQuery);
    if (f.domain?.length) params.set("domain", f.domain.join(","));
    params.set("minScore", String(f.velricScore?.min ?? 0));
    params.set("maxScore", String(f.velricScore?.max ?? 10));
    if (f.skillClusters?.length) params.set("skillClusters", f.skillClusters.join(","));
    if (f.location?.length) params.set("location", f.location.join(","));
    if (f.remoteWork?.length) params.set("remoteWork", f.remoteWork.join(","));
    if (f.sponsorship?.length) params.set("sponsorship", f.sponsorship.join(","));
    if (f.citizenship?.length) params.set("citizenship", f.citizenship.join(","));
    if (f.yearsOfExperience?.min > 0 || f.yearsOfExperience?.max < 50) {
      params.set("minExperience", String(f.yearsOfExperience?.min ?? 0));
      params.set("maxExperience", String(f.yearsOfExperience?.max ?? 50));
    }
    if (f.educationLevel?.length) params.set("educationLevel", f.educationLevel.join(","));
    if (f.graduationYear?.min != null || f.graduationYear?.max != null) {
      if (f.graduationYear?.min != null) params.set("minGraduationYear", String(f.graduationYear.min));
      if (f.graduationYear?.max != null) params.set("maxGraduationYear", String(f.graduationYear.max));
    }
    if (f.seniority?.length) params.set("seniority", f.seniority.join(","));
    if (f.availability?.length) params.set("availability", f.availability.join(","));
    if (hiringConstraints) {
      if (hiringConstraints.location?.length) params.set("constraintLocation", hiringConstraints.location[0]);
      params.set("constraintRelocationRequired", hiringConstraints.relocationRequired ? "true" : "false");
      params.set("constraintVisaSponsorshipAllowed", hiringConstraints.visaSponsorshipAllowed ? "true" : "false");
      if (hiringConstraints.workPreference) params.set("constraintWorkPreference", hiringConstraints.workPreference);
    }
    return params;
  }, [hiringConstraints]);

  const handleExportSelected = useCallback(async () => {
    const ids = Array.from(selectedForExport);
    if (ids.length === 0) {
      showSnackbar("Select at least one candidate to export", "error");
      return;
    }
    setIsExporting(true);
    try {
      const params = buildExportParams();
      params.set("ids", ids.join(","));
      const res = await api.getRaw(`/api/recruiter/candidates/export?${params.toString()}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        showSnackbar((j as { error?: string }).error || "Export failed", "error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disp = res.headers.get("Content-Disposition");
      const match = disp?.match(/filename="?([^";]+)"?/);
      a.download = match?.[1]?.trim() || "candidates-export.csv";
      a.click();
      URL.revokeObjectURL(url);
      showSnackbar("Export downloaded", "success");
      setSelectedForExport(new Set());
      setIsExportSelectionMode(false);
    } catch (e: any) {
      showSnackbar(e?.message || "Export failed", "error");
    } finally {
      setIsExporting(false);
    }
  }, [buildExportParams, selectedForExport, showSnackbar]);



  const toggleExportSelection = useCallback((candidateId: string) => {
    setSelectedForExport((prev) => {
      const next = new Set(prev);
      if (next.has(candidateId)) next.delete(candidateId);
      else next.add(candidateId);
      return next;
    });
  }, []);

  // Convert API candidate to display format
  const convertToDisplayCandidate = (apiCandidate: ApiCandidate): DisplayCandidate => {
    // Generate mock clusters structure
    const generateMockClusters = () => {
      return {
        core_stack: apiCandidate.mission_focus || [],
        domain_tags: apiCandidate.industry ? [apiCandidate.industry] : [],
        strength_tags: apiCandidate.strength_areas || [],
      };
    };

    const displayDomain =
      apiCandidate.domain ||
      (apiCandidate.mission_focus && apiCandidate.mission_focus.length > 0
        ? apiCandidate.mission_focus[0]
        : apiCandidate.industry) ||
      "General";

    return {
      id: apiCandidate.id,
      name: apiCandidate.name,
      email: apiCandidate.email,
      domain: displayDomain,
      industry: apiCandidate.industry,
      velricScore: typeof apiCandidate.velricScore === "number" ? Number(apiCandidate.velricScore.toFixed(1)) : 0,
      missionsCompleted: apiCandidate.missionsCompleted || 0,
      location: apiCandidate.location || undefined,
      skills: apiCandidate.skills || [],
      clusters: generateMockClusters(),
      about: apiCandidate.experience_summary || "",
      linkedin: undefined,
      github: undefined,
      profile_image: apiCandidate.profile_image || null,
      docverifyStatus: apiCandidate.docverifyStatus || null,
      isUserVerified: apiCandidate.isUserVerified || false,
    };
  };

  const filteredCandidates = useMemo<DisplayCandidate[]>(() => {
    return candidates.map(convertToDisplayCandidate);
  }, [candidates]);

  const selectAllOnPage = useCallback(() => {
    setSelectedForExport((prev) => {
      const next = new Set(prev);
      filteredCandidates.forEach((c) => next.add(c.id));
      return next;
    });
  }, [filteredCandidates]);

  const deselectAll = useCallback(() => {
    setSelectedForExport(new Set());
  }, []);

  const toggleSaveCandidate = async (candidateId: string) => {
    const isCurrentlySaved = savedCandidates.has(candidateId);
    try {
      const response = isCurrentlySaved
        ? await api.delete(`/api/recruiter/saved-candidates?candidateId=${encodeURIComponent(candidateId)}`)
        : await api.post("/api/recruiter/saved-candidates", { candidateId });
      if (response.success) {
        setSavedCandidates((prev) => {
          const next = new Set(prev);
          if (isCurrentlySaved) next.delete(candidateId);
          else next.add(candidateId);
          return next;
        });
      } else {
        showSnackbar((response as { error?: string }).error || "Failed to update saved candidate", "error");
      }
    } catch (e: any) {
      showSnackbar(e?.message || "Failed to update saved candidate", "error");
    }
  };

  const handleDecisionSubmit = async (formData: any) => {
    if (!selectedCandidate) return;

    try {
      const userDataStr = localStorage.getItem('velric_user');
      if (!userDataStr) {
        showSnackbar('Please log in to send decisions', 'error');
        return;
      }

      const userData = JSON.parse(userDataStr);
      const recruiterId = userData.id;

      const response = await fetch('/api/recruiter/candidate-decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recruiterId,
          candidateId: selectedCandidate.id,
          candidateName: selectedCandidate.name,
          type: decisionType,
          data: formData,
        }),
      });

      const result = await response.json();

      if (result.success) {
        showSnackbar(
          decisionType === 'offer'
            ? 'Offer sent successfully!'
            : decisionType === 'reject'
            ? 'Rejection notice sent'
            : 'Second interview request sent!',
          'success'
        );
        setIsDecisionModalOpen(false);

        // Refetch batch status to update UI with new decision status
        refetchBatchStatus();
      } else {
        showSnackbar(result.error || 'Failed to send decision', 'error');
      }
    } catch (error) {
      console.error('Error submitting decision:', error);
      showSnackbar('Failed to send decision. Please try again.', 'error');
    }
  };

  const getActiveFiltersCount = () => {
    if (!filters) return 0;
    let count = 0;
    if (filters.location?.length > 0) count++;
    if (filters.remoteWork?.length > 0) count++;
    if (filters.sponsorship?.length > 0) count++;
    if (filters.citizenship?.length > 0) count++;
    if (filters.yearsOfExperience && (filters.yearsOfExperience.min > 0 || filters.yearsOfExperience.max < 50)) count++;
    if (filters.educationLevel?.length > 0) count++;
    if (filters.graduationYear && filters.graduationYear.min !== null && filters.graduationYear.max !== null && (filters.graduationYear.min > 2000 || filters.graduationYear.max < new Date().getFullYear())) count++;
    // Domain filter: exclude "All" since it means no filtering
    const activeDomainFilters = filters.domain?.filter(d => d !== 'All') ?? [];
    if (activeDomainFilters.length > 0) count++;
    if (filters.skillClusters?.length > 0) count++;
    if (filters.seniority?.length > 0) count++;
    if (filters.availability?.length > 0) count++;
    if (filters.velricScore && (filters.velricScore.min > 0 || filters.velricScore.max < 10)) count++;
    return count;
  };

  return (
    <>
      <Head>
        <title>Search Candidates | Velric Recruiter</title>
        <meta
          name="description"
          content="Search and filter Velric candidates with powerful filters."
        />
      </Head>

      <div className="text-white min-h-screen">
        <div className="mb-6">
          {/* Breadcrumb */}
          <div className="mb-4">
            <Breadcrumb
              items={[
                { label: 'Recruiter Dashboard', href: '/recruiter-dashboard', icon: <Briefcase strokeWidth={1.1} className="w-5 h-5" /> },
                { label: 'Candidates' },
              ]}
            />
          </div>

          <h1 className="text-3xl font-serif font-[400] text-white mb-6 flex items-center gap-3">
            Candidates
            {isLoading && (
              <span className="flex items-center gap-2 text-sm font-normal text-gray-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading...
              </span>
            )}
          </h1>

          {/* Tabs: All candidates + Saved (all recruiters); Company sourced (company recruiters only) */}
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-gray-400 mr-2">Show:</span>
            <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1 flex-wrap gap-1">
              <button
                type="button"
                onClick={() => {
                  if (candidateScope !== 'all') {
                    setCandidateScopeAndStore('all');
                    setCurrentPage(1);
                    setActivePage(1);
                    setCandidates([]);
                  }
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  candidateScope === 'all'
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                All candidates
              </button>
              <button
                type="button"
                onClick={() => {
                  if (candidateScope !== 'saved') {
                    setCandidateScopeAndStore('saved');
                    setCurrentPage(1);
                    setActivePage(1);
                    setCandidates([]);
                  }
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                  candidateScope === 'saved'
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <BookmarkCheck className="w-4 h-4" />
                Saved
                {savedCandidates.size > 0 && (
                  <span className="bg-white/20 rounded-full px-1.5 py-0.5 text-xs">
                    {savedCandidates.size}
                  </span>
                )}
              </button>
              {showCompanyScopeToggle && (
                <button
                  type="button"
                  onClick={() => {
                    if (candidateScope !== 'company') {
                      setCandidateScopeAndStore('company');
                      setCurrentPage(1);
                      setActivePage(1);
                      setCandidates([]);
                    }
                  }}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    candidateScope === 'company'
                      ? 'bg-purple-600 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Company sourced
                </button>
              )}
            </div>
            
            {/* MSM Department Filter Dropdown - Only show when in company scope and MSM recruiter */}
            {candidateScope === 'company' && availableDepartments && availableDepartments.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-400">Redirected from:</span>
                <select
                  value={companyDepartmentFilter}
                  onChange={(e) => {
                    setCompanyDepartmentFilter(e.target.value);
                    setCurrentPage(1);
                    setActivePage(1);
                    setCandidates([]);
                  }}
                  disabled={isLoading}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-purple-500 disabled:opacity-50 cursor-pointer"
                >
                  <option value="all" className="bg-gray-900">All Departments</option>
                  {availableDepartments.filter(dept => dept !== 'msm').map((dept) => (
                    <option key={dept} value={dept} className="bg-gray-900">
                      {dept.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Search and Filter Bar */}
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setActiveSearchQuery(searchQuery);
                    setCurrentPage(1);
                    setActivePage(1);
                  }
                }}
                className="w-full pl-12 pr-4 py-3 rounded-xl bg-[#0D0D0D] border border-white/10 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                placeholder="Search by name..."
              />
            </div>

            <motion.button
              type="button"
              onClick={() => {
                setActiveSearchQuery(searchQuery);
                setCurrentPage(1);
                setActivePage(1);
              }}
              className="px-4 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 border border-purple-500 text-white font-medium flex items-center gap-2 transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              title="Search candidates"
            >
              <Search className="w-5 h-5" />
              <span>Search</span>
            </motion.button>

            <motion.button
              onClick={() => setShowConstraintsModal(true)}
              className={`relative px-4 py-3 rounded-xl border transition-all flex items-center gap-2 ${
                hasActiveConstraints(hiringConstraints)
                  ? "bg-purple-600/20 border-purple-500 text-white"
                  : "bg-white/5 border-white/10 text-gray-400 hover:border-white/30 hover:text-white"
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              title={hasActiveConstraints(hiringConstraints) ? "Update hiring constraints" : "Set hiring constraints"}
            >
              <Briefcase className="w-5 h-5" />
              <span className="font-medium">Constraints</span>
              {hasActiveConstraints(hiringConstraints) && (
                <span className="absolute -top-2 -right-2 w-2 h-2 bg-purple-600 rounded-full"></span>
              )}
            </motion.button>

            <motion.button
              onClick={() => setShowFilters(true)}
              className={`relative px-4 py-3 rounded-xl border transition-all flex items-center gap-2 ${
                showFilters
                  ? "bg-purple-500/20 border-purple-400 text-white"
                  : "bg-white/5 border-white/10 text-gray-400 hover:border-white/30 hover:text-white"
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <SlidersHorizontal className="w-5 h-5" />
              <span className="font-medium">Filters</span>
              {getActiveFiltersCount() > 0 && (
                <span className="absolute -top-2 -right-2 w-5 h-5 bg-purple-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {getActiveFiltersCount()}
                </span>
              )}
            </motion.button>

            <motion.button
              type="button"
              onClick={() => {
                if (isExportSelectionMode) {
                  setIsExportSelectionMode(false);
                  setSelectedForExport(new Set());
                } else {
                  setIsExportSelectionMode(true);
                }
              }}
              disabled={isExporting}
              className={`px-4 py-3 rounded-xl border flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                isExportSelectionMode
                  ? "border-orange-500/50 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20"
                  : "border-white/10 bg-white/5 text-gray-400 hover:border-white/30 hover:text-white"
              }`}
              whileHover={!isExporting ? { scale: 1.02 } : undefined}
              whileTap={!isExporting ? { scale: 0.98 } : undefined}
              title={isExportSelectionMode ? "Cancel selection" : "Select candidates to export"}
            >
              {isExporting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Download className="w-5 h-5" />
              )}
              <span className="font-medium">{isExportSelectionMode ? "Cancel" : "Export"}</span>
            </motion.button>
          </div>
        </div>

        {/* Export selection bar */}
        {isExportSelectionMode && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3">
            <span className="text-sm font-medium text-orange-200">Select candidates to export</span>
            <button
              type="button"
              onClick={selectAllOnPage}
              className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-sm text-white hover:bg-white/10"
            >
              Select all on page
            </button>
            <button
              type="button"
              onClick={deselectAll}
              className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-sm text-white hover:bg-white/10"
            >
              Deselect all
            </button>
            <button
              type="button"
              onClick={handleExportSelected}
              disabled={selectedForExport.size === 0 || isExporting}
              className="rounded-lg bg-orange-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Export {selectedForExport.size} selected
            </button>
          </div>
        )}

        {/* Filter Sidebar */}
        <CandidateFilterSidebar
          isOpen={showFilters}
          onClose={() => setShowFilters(false)}
          filters={filters}
          onFiltersChange={(next) =>
            setFiltersByScope((prev) => ({ ...prev, [filterScope]: next }))
          }
          onReset={resetFilters}
          onApply={applyFilters}
        />

        {/* Main Content - Candidate Grid */}
        <main>
          {isLoading ? (
            <div className="flex items-center justify-center" style={{ minHeight: 'calc(100vh - 200px)' }}>
              <div className="w-full max-w-6xl">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="bg-white/5 rounded-2xl border border-white/10 p-6 animate-pulse">
                      <div className="h-8 bg-white/10 rounded mb-4"></div>
                      <div className="space-y-3">
                        <div className="h-4 bg-white/10 rounded w-3/4"></div>
                        <div className="h-4 bg-white/10 rounded w-1/2"></div>
                        <div className="h-4 bg-white/10 rounded"></div>
                      </div>
                      <div className="mt-6 flex gap-2">
                        <div className="h-6 bg-white/10 rounded flex-1"></div>
                        <div className="h-6 bg-white/10 rounded flex-1"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-6">
              <div className="flex items-center justify-between mb-6">
                <p className="text-sm text-gray-400">
                  Showing <span className="text-white font-semibold">{filteredCandidates.length}</span> candidate{filteredCandidates.length !== 1 ? 's' : ''}
                </p>
              </div>

              {filteredCandidates.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white/5 border border-white/10">
                  {candidateScope === 'saved' ? (
                    savedCandidates.size > 0 ? (
                      <>
                        <Bookmark className="w-12 h-12 text-white/30 mx-auto mb-3" />
                        <p className="text-gray-400 mb-2">No match for search</p>
                        <p className="text-sm text-gray-500">None of your saved candidates match your current constraints or filters. Try adjusting them to see your saved list.</p>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-12 h-12 text-white/30 mx-auto mb-3" />
                        <p className="text-gray-400 mb-2">No saved candidates</p>
                        <p className="text-sm text-gray-500">Bookmark candidates from All candidates to see them here</p>
                      </>
                    )
                  ) : (
                    <>
                      <p className="text-gray-400 mb-2">No candidates found</p>
                      <p className="text-sm text-gray-500">Try adjusting your search or filters</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <AnimatePresence>
                    {filteredCandidates.map((candidate, index) => {
                  const isSaved = savedCandidates.has(candidate.id);
                  const isSelectedForExport = selectedForExport.has(candidate.id);
                  return (
                    <motion.div
                      key={candidate.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ delay: index * 0.05 }}
                      className={`bg-white/5 rounded-2xl p-6 transition-all ${
                        isExportSelectionMode
                          ? "border-2 cursor-default " + (isSelectedForExport ? "border-orange-500 bg-orange-500/10" : "border-white/10 hover:border-orange-500/40")
                          : "border border-white/10 hover:border-purple-500/50 cursor-pointer"
                      }`}
                      onClick={() => {
                        if (isExportSelectionMode) {
                          toggleExportSelection(candidate.id);
                          return;
                        }
                        const currentSearch = serializeFiltersToUrl(filters, searchQuery, currentPage);
                        currentSearch.set("scope", candidateScope);
                        const pathAndSearch = `/recruiter/candidates?${currentSearch.toString()}`;
                        const returnUrl =
                          typeof window !== "undefined"
                            ? `${window.location.origin}${pathAndSearch}`
                            : pathAndSearch;
                        router.push({
                          pathname: `/profile/${candidate.id}`,
                          query: { returnUrl },
                        });
                      }}
                    >
                      {/* Export selection checkbox */}
                      {isExportSelectionMode && (
                        <div
                          className="flex items-center gap-2 mb-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => toggleExportSelection(candidate.id)}
                            className={`flex items-center justify-center w-5 h-5 rounded border-2 transition-colors ${
                              isSelectedForExport
                                ? "bg-orange-500 border-orange-500 text-white"
                                : "border-white/40 bg-transparent hover:border-orange-500/60"
                            }`}
                            aria-label={isSelectedForExport ? "Deselect for export" : "Select for export"}
                          >
                            {isSelectedForExport && (
                              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </button>
                          <span className="text-xs text-white/60">Export</span>
                        </div>
                      )}

                      {/* Header */}
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-start space-x-3 flex-1">
                          {/* Profile Image */}
                          <div className="relative w-12 h-12 rounded-full bg-purple-600/20 flex items-center justify-center border border-purple-500/30 overflow-hidden flex-shrink-0">
                            {candidate.profile_image ? (
                              <img
                                src={candidate.profile_image}
                                alt={candidate.name}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <User className="w-6 h-6 text-purple-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-xl font-bold text-white truncate sm:whitespace-normal">
                                {candidate.name}
                              </h3>
                            </div>
                            <p className="text-sm text-white/60 mb-2">
                              {candidate.domain}
                            </p>
                            {candidate.location && (
                              <div className="flex items-center text-xs text-white/50">
                                <MapPin className="w-3 h-3 mr-1" />
                                {candidate.location}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaveCandidate(candidate.id);
                          }}
                          className={`p-2 rounded-lg transition-colors ${
                            isSaved
                              ? "text-yellow-400 bg-yellow-400/10"
                              : "text-white/40 hover:text-yellow-400 hover:bg-white/5"
                          }`}
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-5 h-5" />
                          ) : (
                            <Bookmark className="w-5 h-5" />
                          )}
                        </button>
                      </div>

                      {/* Verification Status Badge - Only show for verified candidates */}
                      {candidate.isUserVerified && (
                        <div className="mb-3">
                          <VerifiedBadge size="sm" />
                        </div>
                      )}

                      {/* Velric Score */}
                      <div className="mb-4 p-4 rounded-xl bg-purple-600/10 border border-purple-500/20">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Velric Score (Avg mission score)</p>
                            {candidate.velricScore === 0 ? (
                              <p className="text-lg text-gray-400 italic">No activity yet</p>
                            ) : (
                              <p className="text-3xl font-bold text-purple-400 flex items-baseline gap-1">
                                {candidate.velricScore.toFixed(1)}
                              </p>
                            )}
                          </div>
                        </div>
                        {/* Missions Completed */}
                        <div className="pt-3 border-t border-purple-500/20">
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-gray-400">Missions Completed</p>
                            <p className="text-lg font-bold text-white">
                              {candidate.missionsCompleted || 0}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Interview Requests Status */}
                      {(() => {
                        if (isLoadingBatchStatus) {
                          // Loading skeleton for Schedule Interview button
                          return (
                            <>
                              <div className="w-full mb-4 px-4 py-2.5 rounded-lg bg-gray-700/30 animate-pulse">
                                <div className="h-5 bg-gray-600/50 rounded w-3/4 mx-auto"></div>
                              </div>
                            </>
                          );
                        }

                        const requests = candidateInterviewRequests.get(candidate.id) || [];
                        const pendingRequests = requests.filter((r: any) => 
                          ['pending', 'accepted', 'scheduled', 'in-progress'].includes(r.status)
                        );
                        const eligibility = candidateEligibility.get(candidate.id);
                        const canSchedule = eligibility?.canSchedule ?? true;
                        const reason = eligibility?.reason;

                        return (
                          <>
                            {pendingRequests.length > 0 && (
                              <div className="mb-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-xs font-medium text-blue-300">Interview Status</span>
                                  <span className={`text-xs px-2 py-1 rounded-full border ${
                                    pendingRequests[0].interview_status === 'completed'
                                      ? 'bg-green-500/20 text-green-300 border-green-500/30'
                                      : pendingRequests[0].status === 'accepted'
                                      ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                                      : 'bg-gray-500/20 text-gray-300 border-gray-500/30'
                                  }`}>
                                    {pendingRequests[0].interview_status === 'completed'
                                      ? 'Completed'
                                      : pendingRequests[0].status === 'accepted'
                                      ? 'Scheduled'
                                      : pendingRequests[0].status.charAt(0).toUpperCase() + pendingRequests[0].status.slice(1)
                                    }
                                  </span>
                                </div>
                                
                                {/* Job Posting Info */}
                                {pendingRequests[0].job_posting && (
                                  <div className="mb-2 pb-2 border-b border-blue-500/20">
                                    <p className="text-xs font-medium text-blue-200 flex items-center gap-1">
                                      <Briefcase className="w-3 h-3" />
                                      {pendingRequests[0].job_posting.job_title}
                                    </p>
                                    {pendingRequests[0].job_posting.company_name && (
                                      <p className="text-xs text-blue-200/60 ml-4 mt-0.5">
                                        {pendingRequests[0].job_posting.company_name}
                                      </p>
                                    )}
                                    {pendingRequests[0].stage_name && (
                                      <p className="text-xs text-blue-200/60 ml-4 mt-0.5">
                                        Stage: {pendingRequests[0].stage_name}
                                      </p>
                                    )}
                                  </div>
                                )}
                                
                                {/* Interview Details */}
                                <p className="text-xs text-blue-200/70">
                                  {pendingRequests[0].interview_type} - {pendingRequests[0].context}
                                </p>
                                <p className="text-xs text-blue-200/50 mt-1">
                                  {pendingRequests[0].preferred_date} at {pendingRequests[0].preferred_time || pendingRequests[0].start_time}
                                </p>
                              </div>
                            )}

                            {/* Schedule Interview & Send Message Buttons */}
                            <div className="flex gap-2 mb-4">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();

                                  // If interview needs feedback or is completed, navigate to feedback page
                                  if (pendingRequests.length > 0 && (
                                    pendingRequests[0].interview_status === 'awaiting-feedback' ||
                                    pendingRequests[0].interview_status === 'completed'
                                  )) {
                                    router.push(`/recruiter/interview/${pendingRequests[0].id}/feedback`);
                                    return;
                                  }

                                  // Check permission
                                  if (!can("interviews", "schedule")) {
                                    showSnackbar("You don't have permission to schedule interviews", "error");
                                    return;
                                  }

                                  if (!canSchedule) {
                                    showSnackbar(reason || "Cannot schedule interview", "error");
                                    return;
                                  }

                                  // Check if Zoom is connected before opening schedule modal
                                  if (!zoomConnected) {
                                    setIsZoomRequiredModalOpen(true);
                                    return;
                                  }

                                  setSelectedCandidate({
                                    id: candidate.id,
                                    name: candidate.name,
                                    email: candidate.email,
                                  });
                                  setIsScheduleModalOpen(true);
                                }}
                                disabled={(!canSchedule && pendingRequests.length === 0) || !can("interviews", "schedule")}
                                title={!can("interviews", "schedule") ? "You don't have permission to schedule interviews" : reason}
                                className={`flex-1 px-2 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 text-xs sm:text-sm ${
                                  ((canSchedule || (pendingRequests.length > 0 && (pendingRequests[0].interview_status === 'awaiting-feedback' || pendingRequests[0].interview_status === 'completed'))) && can("interviews", "schedule"))
                                    ? "bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                                    : "bg-gray-600/50 text-gray-400 cursor-not-allowed"
                                }`}
                              >
                                <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                                <span className="truncate">
                                  Schedule Interview
                                </span>
                              </button>

                              {/* Send Message Button — hidden for viewers */}
                              {can('messaging', 'send') && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCandidate({
                                      id: candidate.id,
                                      name: candidate.name,
                                      email: candidate.email,
                                    });
                                    setIsMessageModalOpen(true);
                                  }}
                                  className="flex-1 px-2 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 text-xs sm:text-sm bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                                  <span className="truncate">Message</span>
                                </button>
                              )}
                            </div>
                          </>
                        );
                      })()}

                      {/* Decision Buttons */}
                      {(() => {
                        if (isLoadingBatchStatus) {
                          // Loading skeleton for decision buttons
                          return (
                            <div className="grid grid-cols-3 gap-2 mb-4">
                              <div className="px-3 py-2 rounded-lg bg-gray-700/30 animate-pulse">
                                <div className="h-4 bg-gray-600/50 rounded"></div>
                              </div>
                              <div className="px-3 py-2 rounded-lg bg-gray-700/30 animate-pulse">
                                <div className="h-4 bg-gray-600/50 rounded"></div>
                              </div>
                              <div className="px-3 py-2 rounded-lg bg-gray-700/30 animate-pulse">
                                <div className="h-4 bg-gray-600/50 rounded"></div>
                              </div>
                            </div>
                          );
                        }

                        const permissions = actionPermissions.get(candidate.id) || {
                          canSendOffer: false,
                          canSendRejection: false,
                          canRequestSecondRound: false,
                          reasons: {
                            offer: "Loading permissions...",
                            rejection: "Loading permissions...",
                            secondRound: "Loading permissions...",
                          },
                        };

                        return (
                          <div className="grid grid-cols-3 gap-2 mb-4">
                            {/* Send Offer Button */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!can("offers", "createDraft")) {
                                  showSnackbar("You don't have permission to create offers", "error");
                                  return;
                                }
                                if (!permissions.canSendOffer) {
                                  showSnackbar(permissions.reasons.offer || "Cannot send offer", "error");
                                  return;
                                }
                                setSelectedCandidate({
                                  id: candidate.id,
                                  name: candidate.name,
                                  email: candidate.email,
                                });
                                setDecisionType('offer');
                                setIsDecisionModalOpen(true);
                              }}
                              disabled={!permissions.canSendOffer || !can("offers", "createDraft")}
                              title={!can("offers", "createDraft") ? "You don't have permission to create offers" : permissions.reasons.offer}
                              className={`px-3 py-2 rounded-lg border font-medium transition-all flex items-center justify-center gap-1.5 text-sm ${
                                (permissions.canSendOffer && can("offers", "createDraft"))
                                  ? "bg-green-600/20 hover:bg-green-600/30 border-green-500/30 text-green-400 cursor-pointer"
                                  : "bg-gray-600/50 border-gray-500/30 text-gray-400 cursor-not-allowed"
                              }`}
                            >
                              <ThumbsUp className="w-4 h-4" />
                              <span>Offer</span>
                            </button>

                            {/* Second Round Button */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!can("interviews", "schedule")) {
                                  showSnackbar("You don't have permission to schedule interviews", "error");
                                  return;
                                }
                                if (!permissions.canRequestSecondRound) {
                                  showSnackbar(permissions.reasons.secondRound || "Cannot request second round", "error");
                                  return;
                                }
                                setSelectedCandidate({
                                  id: candidate.id,
                                  name: candidate.name,
                                  email: candidate.email,
                                });
                                setDecisionType('second-interview');
                                setIsDecisionModalOpen(true);
                              }}
                              disabled={!permissions.canRequestSecondRound || !can("interviews", "schedule")}
                              title={!can("interviews", "schedule") ? "You don't have permission to schedule interviews" : permissions.reasons.secondRound}
                              className={`px-3 py-2 rounded-lg border font-medium transition-all flex items-center justify-center gap-1.5 text-sm ${
                                (permissions.canRequestSecondRound && can("interviews", "schedule"))
                                  ? "bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/30 text-blue-400 cursor-pointer"
                                  : "bg-gray-600/50 border-gray-500/30 text-gray-400 cursor-not-allowed"
                              }`}
                            >
                              <UserCheck className="w-4 h-4" />
                              <span>2nd Round</span>
                            </button>

                            {/* Reject Button */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!can("candidates", "reject")) {
                                  showSnackbar("You don't have permission to reject candidates", "error");
                                  return;
                                }
                                if (!permissions.canSendRejection) {
                                  showSnackbar(permissions.reasons.rejection || "Cannot send rejection", "error");
                                  return;
                                }
                                setSelectedCandidate({
                                  id: candidate.id,
                                  name: candidate.name,
                                  email: candidate.email,
                                });
                                setDecisionType('reject');
                                setIsDecisionModalOpen(true);
                              }}
                              disabled={!permissions.canSendRejection || !can("candidates", "reject")}
                              title={!can("candidates", "reject") ? "You don't have permission to reject candidates" : permissions.reasons.rejection}
                              className={`px-3 py-2 rounded-lg border font-medium transition-all flex items-center justify-center gap-1.5 text-sm ${
                                (permissions.canSendRejection && can("candidates", "reject"))
                                  ? "bg-red-600/20 hover:bg-red-600/30 border-red-500/30 text-red-400 cursor-pointer"
                                  : "bg-gray-600/50 border-gray-500/30 text-gray-400 cursor-not-allowed"
                              }`}
                            >
                              <ThumbsDown className="w-4 h-4" />
                              <span>Reject</span>
                            </button>
                          </div>
                        );
                      })()}

                      {/* Core Clusters */}
                      <div className="mb-4">
                        <p className="text-xs text-white/60 mb-2">Core Expertise</p>
                        {candidate.clusters.core_stack.length === 0 ? (
                          <p className="text-xs text-white/50">No specializations listed</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {candidate.clusters.core_stack.slice(0, 4).map((label, idx) => (
                              <span
                                key={`${candidate.id}-core-${idx}`}
                                className="px-2 py-1 rounded-lg text-xs border border-white/15 bg-white/5 text-white/80"
                              >
                                {label}
                              </span>
                            ))}
                            {candidate.clusters.core_stack.length > 4 && (
                              <span className="px-2 py-1 rounded-lg text-xs text-white/60 border border-white/10">
                                +{candidate.clusters.core_stack.length - 4}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* About Preview */}
                      {candidate.about && (
                        <p className="text-sm text-white/70 line-clamp-2 mb-4">
                          {candidate.about}
                        </p>
                      )}

                      {/* Contact Links */}
                      <div className="flex items-center gap-3 pt-4 border-t border-white/10">
                        {candidate.email && (
                          <a
                            href={`mailto:${candidate.email}`}
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-purple-400 transition-colors"
                          >
                            <Mail className="w-4 h-4" />
                            <span>Email</span>
                          </a>
                        )}
                        {candidate.linkedin && (
                          <a
                            href={`https://${candidate.linkedin}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-purple-400 transition-colors"
                          >
                            <Linkedin className="w-4 h-4" />
                            <span>LinkedIn</span>
                          </a>
                        )}
                        {candidate.github && (
                          <a
                            href={`https://${candidate.github}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-purple-400 transition-colors"
                          >
                            <Github className="w-4 h-4" />
                            <span>GitHub</span>
                          </a>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
                  </AnimatePresence>
                </div>
              )}

              {/* Infinite scroll sentinel */}
              {candidates.length > 0 && candidates.length < totalCandidates && (
                <div ref={sentinelRef} className="flex justify-center mt-12 py-8">
                  {loadingMore && (
                    <div className="flex items-center gap-2 text-gray-400">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Loading more candidates...</span>
                    </div>
                  )}
                </div>
              )}

              {/* End of list indicator */}
              {candidates.length > 0 && candidates.length >= totalCandidates && totalCandidates > 0 && (
                <div className="flex justify-center mt-12 py-8">
                  <div className="text-center">
                    <p className="text-gray-400 text-sm">Showing all {totalCandidates} candidates</p>
                  </div>
                </div>
              )}


            </div>
          )}
        </main>

        {/* Candidate Profile Modal */}
        {selectedProfileCandidate && (
          <CandidateProfileModal
            isOpen={isProfileModalOpen}
            onClose={() => {
              setIsProfileModalOpen(false);
              setSelectedProfileCandidate(null);
            }}
            candidateId={selectedProfileCandidate.id}
            candidateName={selectedProfileCandidate.name}
            candidateEmail={selectedProfileCandidate.email}
            candidateVelricScore={selectedProfileCandidate.velricScore}
          />
        )}

        {/* Hiring Constraints Modal */}
        <HiringConstraintsModal
          isOpen={showConstraintsModal}
          onSave={handleConstraintsSave}
          onClose={handleConstraintsClose}
          onReset={handleConstraintsReset}
          initialConstraints={hiringConstraints}
        />

        {/* Schedule Interview Modal */}
        {selectedCandidate && (
          <ScheduleInterviewFormModal
            isOpen={isScheduleModalOpen}
            onClose={() => {
              setIsScheduleModalOpen(false);
              setSelectedCandidate(null);
            }}
            onSuccess={() => {
              // Refetch batch status to update interview status in UI
              refetchBatchStatus();
            }}
            candidateId={selectedCandidate.id}
            candidateName={selectedCandidate.name}
            candidateEmail={selectedCandidate.email}
          />
        )}

        {/* Send Message Modal */}
        {selectedCandidate && (
          <SendMessageModal
            isOpen={isMessageModalOpen}
            onClose={() => {
              setIsMessageModalOpen(false);
              setSelectedCandidate(null);
            }}
            onMessageSent={() => {
              // Optionally refetch data or trigger a notification
              // For now, the message will appear in the candidate's inbox automatically
            }}
            candidateId={selectedCandidate.id}
            candidateName={selectedCandidate.name}
            showSnackbar={showSnackbar}
          />
        )}

        {/* Recruiter Decision Modal */}
        {selectedCandidate && (
          <RecruiterDecisionModal
            isOpen={isDecisionModalOpen}
            onClose={() => {
              setIsDecisionModalOpen(false);
              setSelectedCandidate(null);
            }}
            onConfirm={handleDecisionSubmit}
            type={decisionType}
            candidateName={selectedCandidate.name}
          />
        )}

        {/* Zoom Connection Required Modal */}
        {isZoomRequiredModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-gray-900 border border-gray-700 rounded-lg p-8 max-w-md mx-4 shadow-2xl"
            >
              <div className="flex items-center justify-center mb-6">
                <div className="w-16 h-16 bg-purple-500/20 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-purple-400" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M15.5 1h-8C6.12 1 5 2.12 5 3.5v17C5 21.88 6.12 23 7.5 23h8c1.38 0 2.5-1.12 2.5-2.5v-17C18 2.12 16.88 1 15.5 1zm-4 21c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm4.5-4H7V4h8.5v14z"/>
                  </svg>
                </div>
              </div>

              <h3 className="text-2xl font-bold text-white mb-3 text-center">Zoom Connection Required</h3>
              
              <p className="text-gray-300 text-center mb-6">
                To schedule interviews, you need to connect your Zoom account first. This allows us to create meetings directly from your calendar.
              </p>

              <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-4 mb-6">
                <p className="text-sm text-purple-200 text-center">
                  <span className="font-semibold">Instructions:</span> Settings → Connect Zoom → Login
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => {
                    setIsZoomRequiredModalOpen(false);
                    router.push('/recruiter/settings');
                  }}
                  className="w-full px-4 py-3 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4m-4-6l6-6m0 0l6 6m-6-6v12"/>
                  </svg>
                  Go to Settings
                </button>

                <button
                  onClick={() => setIsZoomRequiredModalOpen(false)}
                  className="w-full px-4 py-3 bg-gray-800 hover:bg-gray-700 text-gray-200 font-medium rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>

              <p className="text-xs text-gray-400 text-center mt-6">
                Once you connect your Zoom account, you'll be able to schedule interviews and meetings will be created automatically.
              </p>
            </motion.div>
          </div>
        )}
      </div>
    </>
  );
}

const RecruiterCandidatesPage: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <CandidatesPageContent />
    </ProtectedDashboardRoute>
  );
};

RecruiterCandidatesPage.getLayout = function getLayout(page: ReactElement) {
  return <RecruiterDashboardLayout activeTab="candidates">{page}</RecruiterDashboardLayout>;
};

export default RecruiterCandidatesPage;
