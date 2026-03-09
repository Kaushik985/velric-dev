import { Blueprint } from '@/types/blueprint';

export const oauth2TokenRefresh: Blueprint = {
  id: 'bp_oauth2_refresh_001',
  name: 'OAuth2 Token Refresh Handler',
  slug: 'oauth2-token-refresh',
  description: 'An OAuth2 token manager with automatic refresh, race condition prevention, and token rotation. Tests security patterns and concurrent request handling.',

  category: 'backend',
  subcategory: 'authentication',
  language: 'javascript',
  framework: undefined,
  difficulty: 'advanced',

  code: `/**
 * OAuth2 Token Manager
 * Handles token storage, refresh, and concurrent request coordination
 */

class TokenManager {
  constructor(options = {}) {
    this.accessToken = null;
    this.refreshToken = null;
    this.expiresAt = null;

    this.refreshEndpoint = options.refreshEndpoint;
    this.onTokenRefresh = options.onTokenRefresh || (() => {});
    this.onTokenError = options.onTokenError || (() => {});

    // Refresh threshold (refresh when < 60s remaining)
    this.refreshThreshold = options.refreshThreshold || 60000;

    // Lock for concurrent refresh prevention
    this.refreshPromise = null;
    this.isRefreshing = false;
  }

  /**
   * Set tokens from initial auth or refresh
   */
  setTokens({ accessToken, refreshToken, expiresIn }) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.expiresAt = Date.now() + (expiresIn * 1000);
  }

  /**
   * Get valid access token, refreshing if needed
   * Handles concurrent requests by reusing in-flight refresh
   */
  async getAccessToken() {
    // If refresh is in progress, wait for it
    if (this.isRefreshing && this.refreshPromise) {
      await this.refreshPromise;
      return this.accessToken;
    }

    // Check if token needs refresh
    if (this.shouldRefresh()) {
      await this.refresh();
    }

    if (!this.accessToken) {
      throw new Error('No access token available');
    }

    return this.accessToken;
  }

  /**
   * Check if token should be refreshed
   */
  shouldRefresh() {
    if (!this.accessToken || !this.expiresAt) {
      return true;
    }

    const timeUntilExpiry = this.expiresAt - Date.now();
    return timeUntilExpiry < this.refreshThreshold;
  }

  /**
   * Check if token is expired
   */
  isExpired() {
    if (!this.expiresAt) return true;
    return Date.now() >= this.expiresAt;
  }

  /**
   * Refresh the access token
   * Uses lock to prevent concurrent refresh requests
   */
  async refresh() {
    // Prevent concurrent refreshes
    if (this.isRefreshing) {
      return this.refreshPromise;
    }

    if (!this.refreshToken) {
      throw new Error('No refresh token available');
    }

    this.isRefreshing = true;

    this.refreshPromise = this._doRefresh();

    try {
      await this.refreshPromise;
    } finally {
      this.isRefreshing = false;
      this.refreshPromise = null;
    }
  }

  /**
   * Perform the actual refresh request
   * @private
   */
  async _doRefresh() {
    try {
      const response = await fetch(this.refreshEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: this.refreshToken,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error_description || 'Token refresh failed');
      }

      const data = await response.json();

      // Validate response
      if (!data.access_token) {
        throw new Error('Invalid token response');
      }

      // Update tokens
      this.accessToken = data.access_token;
      this.expiresAt = Date.now() + (data.expires_in * 1000);

      // Handle refresh token rotation
      if (data.refresh_token) {
        this.refreshToken = data.refresh_token;
      }

      // Notify callback
      this.onTokenRefresh({
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        expiresAt: this.expiresAt,
      });

    } catch (error) {
      // Clear tokens on refresh failure
      this.accessToken = null;
      this.expiresAt = null;

      this.onTokenError(error);
      throw error;
    }
  }

  /**
   * Clear all tokens (logout)
   */
  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    this.expiresAt = null;
    this.isRefreshing = false;
    this.refreshPromise = null;
  }

  /**
   * Get token status
   */
  getStatus() {
    return {
      hasAccessToken: !!this.accessToken,
      hasRefreshToken: !!this.refreshToken,
      expiresAt: this.expiresAt,
      isExpired: this.isExpired(),
      isRefreshing: this.isRefreshing,
      timeUntilExpiry: this.expiresAt ? this.expiresAt - Date.now() : null,
    };
  }

  /**
   * Create fetch wrapper with automatic token injection
   */
  createAuthenticatedFetch() {
    return async (url, options = {}) => {
      const token = await this.getAccessToken();

      const headers = {
        ...options.headers,
        'Authorization': \`Bearer \${token}\`,
      };

      const response = await fetch(url, { ...options, headers });

      // Handle 401 - token might have been revoked
      if (response.status === 401) {
        // Try one refresh
        await this.refresh();
        const newToken = await this.getAccessToken();

        return fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            'Authorization': \`Bearer \${newToken}\`,
          },
        });
      }

      return response;
    };
  }
}

module.exports = { TokenManager };`,

  codeFilename: 'tokenManager.js',

  testCode: `const { TokenManager } = require('./tokenManager');

// Mock fetch
global.fetch = jest.fn();

describe('TokenManager', () => {
  let tokenManager;
  const mockRefreshEndpoint = 'https://auth.example.com/token';

  beforeEach(() => {
    jest.clearAllMocks();
    tokenManager = new TokenManager({
      refreshEndpoint: mockRefreshEndpoint,
      refreshThreshold: 60000,
    });
  });

  describe('Token Storage', () => {
    test('should store tokens correctly', () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: 3600,
      });

      expect(tokenManager.accessToken).toBe('access123');
      expect(tokenManager.refreshToken).toBe('refresh456');
      expect(tokenManager.expiresAt).toBeGreaterThan(Date.now());
    });

    test('should clear tokens on logout', () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: 3600,
      });

      tokenManager.clearTokens();

      expect(tokenManager.accessToken).toBeNull();
      expect(tokenManager.refreshToken).toBeNull();
      expect(tokenManager.expiresAt).toBeNull();
    });
  });

  describe('Token Expiry', () => {
    test('should detect expired token', () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: -100, // Already expired
      });

      expect(tokenManager.isExpired()).toBe(true);
    });

    test('should detect valid token', () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: 3600,
      });

      expect(tokenManager.isExpired()).toBe(false);
    });

    test('should refresh when within threshold', () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: 30, // 30 seconds, less than 60s threshold
      });

      expect(tokenManager.shouldRefresh()).toBe(true);
    });
  });

  describe('Token Refresh', () => {
    test('should refresh token successfully', async () => {
      tokenManager.setTokens({
        accessToken: 'old_access',
        refreshToken: 'refresh456',
        expiresIn: 10,
      });

      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          access_token: 'new_access',
          expires_in: 3600,
        }),
      });

      await tokenManager.refresh();

      expect(tokenManager.accessToken).toBe('new_access');
      expect(fetch).toHaveBeenCalledWith(mockRefreshEndpoint, expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('refresh456'),
      }));
    });

    test('should handle refresh token rotation', async () => {
      tokenManager.setTokens({
        accessToken: 'old_access',
        refreshToken: 'old_refresh',
        expiresIn: 10,
      });

      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          access_token: 'new_access',
          refresh_token: 'new_refresh',
          expires_in: 3600,
        }),
      });

      await tokenManager.refresh();

      expect(tokenManager.refreshToken).toBe('new_refresh');
    });

    test('should throw error when no refresh token', async () => {
      tokenManager.accessToken = 'access';
      tokenManager.refreshToken = null;

      await expect(tokenManager.refresh()).rejects.toThrow('No refresh token available');
    });

    test('should handle refresh failure', async () => {
      tokenManager.setTokens({
        accessToken: 'old_access',
        refreshToken: 'refresh456',
        expiresIn: 10,
      });

      fetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error_description: 'Invalid refresh token' }),
      });

      await expect(tokenManager.refresh()).rejects.toThrow('Invalid refresh token');
      expect(tokenManager.accessToken).toBeNull();
    });
  });

  describe('Concurrent Refresh Prevention', () => {
    test('should prevent concurrent refresh requests', async () => {
      tokenManager.setTokens({
        accessToken: 'old_access',
        refreshToken: 'refresh456',
        expiresIn: 10,
      });

      let resolveRefresh;
      fetch.mockImplementationOnce(() => new Promise(resolve => {
        resolveRefresh = () => resolve({
          ok: true,
          json: () => Promise.resolve({
            access_token: 'new_access',
            expires_in: 3600,
          }),
        });
      }));

      // Start two refresh calls
      const refresh1 = tokenManager.refresh();
      const refresh2 = tokenManager.refresh();

      // Both should be waiting on same promise
      expect(tokenManager.isRefreshing).toBe(true);

      resolveRefresh();
      await Promise.all([refresh1, refresh2]);

      // Fetch should only be called once
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    test('should handle concurrent getAccessToken calls', async () => {
      tokenManager.setTokens({
        accessToken: 'old_access',
        refreshToken: 'refresh456',
        expiresIn: 10,
      });

      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          access_token: 'new_access',
          expires_in: 3600,
        }),
      });

      // Call getAccessToken concurrently
      const [token1, token2] = await Promise.all([
        tokenManager.getAccessToken(),
        tokenManager.getAccessToken(),
      ]);

      expect(token1).toBe('new_access');
      expect(token2).toBe('new_access');
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('getStatus', () => {
    test('should return correct status', () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: 3600,
      });

      const status = tokenManager.getStatus();

      expect(status.hasAccessToken).toBe(true);
      expect(status.hasRefreshToken).toBe(true);
      expect(status.isExpired).toBe(false);
      expect(status.isRefreshing).toBe(false);
      expect(status.timeUntilExpiry).toBeGreaterThan(0);
    });
  });

  describe('createAuthenticatedFetch', () => {
    test('should add authorization header', async () => {
      tokenManager.setTokens({
        accessToken: 'access123',
        refreshToken: 'refresh456',
        expiresIn: 3600,
      });

      fetch.mockResolvedValueOnce({ status: 200 });

      const authFetch = tokenManager.createAuthenticatedFetch();
      await authFetch('https://api.example.com/data');

      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/data',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer access123',
          }),
        })
      );
    });

    test('should retry on 401', async () => {
      tokenManager.setTokens({
        accessToken: 'old_access',
        refreshToken: 'refresh456',
        expiresIn: 3600,
      });

      // First call returns 401
      fetch.mockResolvedValueOnce({ status: 401 });
      // Refresh succeeds
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          access_token: 'new_access',
          expires_in: 3600,
        }),
      });
      // Retry succeeds
      fetch.mockResolvedValueOnce({ status: 200 });

      const authFetch = tokenManager.createAuthenticatedFetch();
      const response = await authFetch('https://api.example.com/data');

      expect(response.status).toBe(200);
      expect(fetch).toHaveBeenCalledTimes(3);
    });
  });
});`,

  testFilename: 'tokenManager.test.js',
  testFramework: 'jest',
  expectedTestCount: 14,
  testDependencies: {},

  targetFunctions: [
    {
      name: 'getAccessToken',
      startLine: 41,
      endLine: 56,
      sabotageIdeas: [
        'Not waiting for existing refresh promise (race condition)',
        'Returning token without checking refresh needed',
        'Not handling isRefreshing flag correctly',
      ]
    },
    {
      name: 'refresh',
      startLine: 76,
      endLine: 94,
      sabotageIdeas: [
        'Not checking if already refreshing (concurrent refresh bug)',
        'Not resetting isRefreshing in finally',
        'Not awaiting refreshPromise',
      ]
    },
    {
      name: '_doRefresh',
      startLine: 100,
      endLine: 141,
      sabotageIdeas: [
        'Not handling refresh token rotation',
        'Not clearing tokens on failure',
        'Wrong expiry calculation',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the auth bug in {{companyName}}'s {{systemType}}",
    descriptionTemplate: "{{companyName}}'s OAuth2 integration is broken. Tokens aren't refreshing correctly, or there's a race condition causing duplicate refresh requests. Debug and fix it.",
    contextTemplate: `You're a backend engineer at {{companyName}}, a {{industry}} company.

Your {{systemType}} uses OAuth2 for authentication, but users are experiencing issues:
- Random logouts during long sessions
- Multiple 401 errors in the console
- Token refresh seems to race against itself

The TokenManager needs to properly handle token refresh, including concurrent request coordination and token rotation.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['AuthFlow', 'SecureLogin', 'TokenPro', 'IdentityHub', 'AccessGuard']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['single sign-on service', 'API gateway', 'mobile app backend', 'third-party integration', 'microservices auth']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['enterprise', 'fintech', 'healthcare', 'SaaS', 'developer tools']
      }
    ]
  },

  skills: ['JavaScript', 'OAuth2', 'Authentication', 'Async/Await', 'Race Conditions', 'Security'],
  industries: ['Technology', 'Enterprise', 'Fintech', 'Healthcare'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
