import { Blueprint } from '@/types/blueprint';

export const expressAuthMiddleware: Blueprint = {
  id: 'bp_express_auth_001',
  name: 'Express JWT Authentication Middleware',
  slug: 'express-auth-middleware',
  description: 'A middleware function that validates JWT tokens and attaches user data to the request object. Tests authentication flows including missing headers, invalid tokens, and expired tokens.',

  category: 'backend',
  subcategory: 'authentication',
  language: 'javascript',
  framework: 'express',
  difficulty: 'intermediate',

  code: `const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

/**
 * Authentication middleware that validates JWT tokens
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function authMiddleware(req, res, next) {
  // Get token from header
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      error: 'Access denied',
      message: 'No authorization header provided'
    });
  }

  // Check Bearer format
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({
      error: 'Access denied',
      message: 'Invalid authorization format. Use: Bearer <token>'
    });
  }

  const token = parts[1];

  // Verify token
  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // Check if token is expired
    if (decoded.exp && decoded.exp < Date.now() / 1000) {
      return res.status(401).json({
        error: 'Token expired',
        message: 'Please login again'
      });
    }

    // Attach user to request
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role || 'user'
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: 'Invalid token',
        message: 'Token verification failed'
      });
    }
    return res.status(500).json({
      error: 'Server error',
      message: 'Authentication failed'
    });
  }
}

module.exports = { authMiddleware };`,

  codeFilename: 'authMiddleware.js',

  testCode: `const { authMiddleware } = require('./authMiddleware');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'your-secret-key';

// Mock response object
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

// Mock next function
const mockNext = jest.fn();

describe('authMiddleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should reject requests without authorization header', () => {
    const req = { headers: {} };
    const res = mockRes();

    authMiddleware(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Access denied' })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  test('should reject requests with invalid authorization format', () => {
    const req = { headers: { authorization: 'InvalidFormat token123' } };
    const res = mockRes();

    authMiddleware(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockNext).not.toHaveBeenCalled();
  });

  test('should reject requests with invalid token', () => {
    const req = { headers: { authorization: 'Bearer invalid.token.here' } };
    const res = mockRes();

    authMiddleware(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Invalid token' })
    );
  });

  test('should accept valid token and attach user to request', () => {
    const token = jwt.sign(
      { userId: '123', email: 'test@example.com', role: 'admin' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const req = { headers: { authorization: \`Bearer \${token}\` } };
    const res = mockRes();

    authMiddleware(req, res, mockNext);

    expect(mockNext).toHaveBeenCalled();
    expect(req.user).toEqual({
      id: '123',
      email: 'test@example.com',
      role: 'admin'
    });
  });

  test('should reject expired tokens', () => {
    const token = jwt.sign(
      { userId: '123', email: 'test@example.com', exp: Math.floor(Date.now() / 1000) - 3600 },
      JWT_SECRET
    );
    const req = { headers: { authorization: \`Bearer \${token}\` } };
    const res = mockRes();

    authMiddleware(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Token expired' })
    );
  });

  test('should default role to user when not specified', () => {
    const token = jwt.sign(
      { userId: '456', email: 'user@example.com' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const req = { headers: { authorization: \`Bearer \${token}\` } };
    const res = mockRes();

    authMiddleware(req, res, mockNext);

    expect(req.user.role).toBe('user');
  });
});`,

  testFilename: 'authMiddleware.test.js',
  testFramework: 'jest',
  expectedTestCount: 6,
  testDependencies: {
    'jsonwebtoken': '^9.0.0',
  },

  targetFunctions: [
    {
      name: 'authMiddleware',
      startLine: 10,
      endLine: 60,
      sabotageIdeas: [
        'Remove the null check for authHeader (line 13-18)',
        'Return wrong status code (200 instead of 401)',
        'Skip token verification entirely (remove try-catch)',
        'Forget to call next() on success (line 52)',
        'Use wrong comparison operator in expiry check (> instead of <)',
        'Attach wrong user properties to req.user (swap id and email)'
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the authentication bug in {{companyName}}'s {{systemType}} API",
    descriptionTemplate: '{{companyName}} users are reporting they can access protected endpoints without valid tokens. The authentication middleware has a critical bug that needs to be fixed immediately.',
    contextTemplate: `You're a backend engineer at {{companyName}}, a {{industry}} company.

Your team's {{systemType}} API has been experiencing security issues. Users have reported being able to access protected resources without proper authentication.

After investigation, your senior engineer traced the issue to the authentication middleware. There's a bug in the token validation logic that's allowing unauthorized access.

Your task is to find and fix the bug in the authentication middleware. The tests will tell you if your fix is correct.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['HealthSync', 'FinanceFlow', 'ShopStream', 'DataVault', 'CloudNine']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['patient data', 'payment processing', 'order management', 'user account', 'inventory']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['healthcare', 'fintech', 'e-commerce', 'enterprise SaaS', 'logistics']
      }
    ]
  },

  skills: ['Node.js', 'Express', 'JWT', 'Authentication', 'Middleware', 'Security'],
  industries: ['Technology', 'Fintech', 'Healthcare', 'E-commerce'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
