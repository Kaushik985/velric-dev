import { Blueprint } from '@/types/blueprint';

export const sqlQueryBuilder: Blueprint = {
  id: 'bp_sql_builder_001',
  name: 'Safe SQL Query Builder',
  slug: 'sql-query-builder',
  description: 'A parameterized SQL query builder that prevents SQL injection. Tests security best practices, input sanitization, and proper escaping.',

  category: 'backend',
  subcategory: 'security',
  language: 'javascript',
  framework: undefined,
  difficulty: 'intermediate',

  code: `/**
 * Safe SQL Query Builder
 * Builds parameterized queries to prevent SQL injection
 */

class QueryBuilder {
  constructor(table) {
    if (!table || typeof table !== 'string') {
      throw new Error('Table name is required');
    }

    // Validate table name (only alphanumeric and underscore)
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)) {
      throw new Error('Invalid table name');
    }

    this.table = table;
    this.columns = ['*'];
    this.whereClauses = [];
    this.params = [];
    this.orderByClause = null;
    this.limitValue = null;
    this.offsetValue = null;
  }

  /**
   * Specify columns to select
   * @param {string[]} columns
   */
  select(columns) {
    if (!Array.isArray(columns) || columns.length === 0) {
      throw new Error('Columns must be a non-empty array');
    }

    // Validate each column name
    for (const col of columns) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(col)) {
        throw new Error(\`Invalid column name: \${col}\`);
      }
    }

    this.columns = columns;
    return this;
  }

  /**
   * Add WHERE condition with parameterized value
   * @param {string} column
   * @param {string} operator
   * @param {*} value
   */
  where(column, operator, value) {
    // Validate column name
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(column)) {
      throw new Error(\`Invalid column name: \${column}\`);
    }

    // Validate operator
    const validOperators = ['=', '!=', '<', '>', '<=', '>=', 'LIKE', 'IN', 'IS NULL', 'IS NOT NULL'];
    const upperOp = operator.toUpperCase();

    if (!validOperators.includes(upperOp)) {
      throw new Error(\`Invalid operator: \${operator}\`);
    }

    // Handle special operators
    if (upperOp === 'IS NULL' || upperOp === 'IS NOT NULL') {
      this.whereClauses.push(\`\${column} \${upperOp}\`);
    } else if (upperOp === 'IN') {
      if (!Array.isArray(value) || value.length === 0) {
        throw new Error('IN operator requires a non-empty array');
      }
      const placeholders = value.map((_, i) => \`$\${this.params.length + i + 1}\`).join(', ');
      this.whereClauses.push(\`\${column} IN (\${placeholders})\`);
      this.params.push(...value);
    } else {
      this.params.push(value);
      this.whereClauses.push(\`\${column} \${upperOp} $\${this.params.length}\`);
    }

    return this;
  }

  /**
   * Add AND condition (alias for where)
   */
  andWhere(column, operator, value) {
    return this.where(column, operator, value);
  }

  /**
   * Add ORDER BY clause
   * @param {string} column
   * @param {'ASC'|'DESC'} direction
   */
  orderBy(column, direction = 'ASC') {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(column)) {
      throw new Error(\`Invalid column name: \${column}\`);
    }

    const upperDir = direction.toUpperCase();
    if (upperDir !== 'ASC' && upperDir !== 'DESC') {
      throw new Error('Direction must be ASC or DESC');
    }

    this.orderByClause = \`\${column} \${upperDir}\`;
    return this;
  }

  /**
   * Add LIMIT clause
   * @param {number} limit
   */
  limit(limit) {
    if (typeof limit !== 'number' || limit < 0 || !Number.isInteger(limit)) {
      throw new Error('Limit must be a non-negative integer');
    }
    this.limitValue = limit;
    return this;
  }

  /**
   * Add OFFSET clause
   * @param {number} offset
   */
  offset(offset) {
    if (typeof offset !== 'number' || offset < 0 || !Number.isInteger(offset)) {
      throw new Error('Offset must be a non-negative integer');
    }
    this.offsetValue = offset;
    return this;
  }

  /**
   * Build the final query
   * @returns {{ sql: string, params: any[] }}
   */
  build() {
    let sql = \`SELECT \${this.columns.join(', ')} FROM \${this.table}\`;

    if (this.whereClauses.length > 0) {
      sql += \` WHERE \${this.whereClauses.join(' AND ')}\`;
    }

    if (this.orderByClause) {
      sql += \` ORDER BY \${this.orderByClause}\`;
    }

    if (this.limitValue !== null) {
      sql += \` LIMIT \${this.limitValue}\`;
    }

    if (this.offsetValue !== null) {
      sql += \` OFFSET \${this.offsetValue}\`;
    }

    return {
      sql,
      params: [...this.params],
    };
  }

  /**
   * Build an INSERT query
   * @param {Object} data - key-value pairs to insert
   */
  static insert(table, data) {
    if (!table || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)) {
      throw new Error('Invalid table name');
    }

    if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
      throw new Error('Data must be a non-empty object');
    }

    const columns = [];
    const placeholders = [];
    const params = [];

    let paramIndex = 1;
    for (const [key, value] of Object.entries(data)) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) {
        throw new Error(\`Invalid column name: \${key}\`);
      }
      columns.push(key);
      placeholders.push(\`$\${paramIndex++}\`);
      params.push(value);
    }

    const sql = \`INSERT INTO \${table} (\${columns.join(', ')}) VALUES (\${placeholders.join(', ')}) RETURNING *\`;

    return { sql, params };
  }

  /**
   * Build an UPDATE query
   * @param {Object} data - key-value pairs to update
   */
  update(data) {
    if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
      throw new Error('Data must be a non-empty object');
    }

    const setClauses = [];
    const params = [];

    let paramIndex = 1;
    for (const [key, value] of Object.entries(data)) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) {
        throw new Error(\`Invalid column name: \${key}\`);
      }
      setClauses.push(\`\${key} = $\${paramIndex++}\`);
      params.push(value);
    }

    let sql = \`UPDATE \${this.table} SET \${setClauses.join(', ')}\`;

    if (this.whereClauses.length > 0) {
      // Re-number the where clause placeholders
      const whereWithOffset = this.whereClauses.map(clause => {
        return clause.replace(/\\$([0-9]+)/g, (_, num) => \`$\${parseInt(num) + params.length}\`);
      });
      sql += \` WHERE \${whereWithOffset.join(' AND ')}\`;
      params.push(...this.params);
    }

    sql += ' RETURNING *';

    return { sql, params };
  }
}

module.exports = { QueryBuilder };`,

  codeFilename: 'queryBuilder.js',

  testCode: `const { QueryBuilder } = require('./queryBuilder');

describe('QueryBuilder', () => {
  describe('SELECT queries', () => {
    test('should build simple SELECT query', () => {
      const qb = new QueryBuilder('users');
      const { sql, params } = qb.build();

      expect(sql).toBe('SELECT * FROM users');
      expect(params).toEqual([]);
    });

    test('should build SELECT with specific columns', () => {
      const qb = new QueryBuilder('users').select(['id', 'name', 'email']);
      const { sql } = qb.build();

      expect(sql).toBe('SELECT id, name, email FROM users');
    });

    test('should build SELECT with WHERE clause', () => {
      const qb = new QueryBuilder('users').where('id', '=', 5);
      const { sql, params } = qb.build();

      expect(sql).toBe('SELECT * FROM users WHERE id = $1');
      expect(params).toEqual([5]);
    });

    test('should build SELECT with multiple WHERE clauses', () => {
      const qb = new QueryBuilder('users')
        .where('status', '=', 'active')
        .andWhere('age', '>=', 18);
      const { sql, params } = qb.build();

      expect(sql).toBe('SELECT * FROM users WHERE status = $1 AND age >= $2');
      expect(params).toEqual(['active', 18]);
    });

    test('should handle IN operator with array', () => {
      const qb = new QueryBuilder('users').where('id', 'IN', [1, 2, 3]);
      const { sql, params } = qb.build();

      expect(sql).toBe('SELECT * FROM users WHERE id IN ($1, $2, $3)');
      expect(params).toEqual([1, 2, 3]);
    });

    test('should handle IS NULL operator', () => {
      const qb = new QueryBuilder('users').where('deleted_at', 'IS NULL', null);
      const { sql, params } = qb.build();

      expect(sql).toBe('SELECT * FROM users WHERE deleted_at IS NULL');
      expect(params).toEqual([]);
    });

    test('should build SELECT with ORDER BY', () => {
      const qb = new QueryBuilder('users').orderBy('created_at', 'DESC');
      const { sql } = qb.build();

      expect(sql).toBe('SELECT * FROM users ORDER BY created_at DESC');
    });

    test('should build SELECT with LIMIT and OFFSET', () => {
      const qb = new QueryBuilder('users').limit(10).offset(20);
      const { sql } = qb.build();

      expect(sql).toBe('SELECT * FROM users LIMIT 10 OFFSET 20');
    });
  });

  describe('INSERT queries', () => {
    test('should build INSERT query with parameterized values', () => {
      const { sql, params } = QueryBuilder.insert('users', {
        name: 'John',
        email: 'john@example.com',
      });

      expect(sql).toBe('INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *');
      expect(params).toEqual(['John', 'john@example.com']);
    });
  });

  describe('UPDATE queries', () => {
    test('should build UPDATE query with WHERE clause', () => {
      const qb = new QueryBuilder('users').where('id', '=', 5);
      const { sql, params } = qb.update({ name: 'Jane', status: 'active' });

      expect(sql).toBe('UPDATE users SET name = $1, status = $2 WHERE id = $3 RETURNING *');
      expect(params).toEqual(['Jane', 'active', 5]);
    });
  });

  describe('SQL Injection Prevention', () => {
    test('should reject invalid table names', () => {
      expect(() => new QueryBuilder('users; DROP TABLE users;')).toThrow('Invalid table name');
      expect(() => new QueryBuilder("users' OR '1'='1")).toThrow('Invalid table name');
    });

    test('should reject invalid column names', () => {
      const qb = new QueryBuilder('users');
      expect(() => qb.select(["id; DROP TABLE users;"])).toThrow('Invalid column name');
      expect(() => qb.where("id' OR '1'='1", '=', 1)).toThrow('Invalid column name');
    });

    test('should reject invalid operators', () => {
      const qb = new QueryBuilder('users');
      expect(() => qb.where('id', 'INVALID', 1)).toThrow('Invalid operator');
    });

    test('should parameterize user values, not concatenate them', () => {
      const qb = new QueryBuilder('users')
        .where('name', '=', "Robert'; DROP TABLE users;--");
      const { sql, params } = qb.build();

      // The dangerous string should be in params, not in SQL
      expect(sql).not.toContain('DROP TABLE');
      expect(params).toContain("Robert'; DROP TABLE users;--");
    });
  });

  describe('Validation', () => {
    test('should throw for empty columns array', () => {
      const qb = new QueryBuilder('users');
      expect(() => qb.select([])).toThrow('Columns must be a non-empty array');
    });

    test('should throw for empty IN array', () => {
      const qb = new QueryBuilder('users');
      expect(() => qb.where('id', 'IN', [])).toThrow('IN operator requires a non-empty array');
    });

    test('should throw for invalid limit/offset', () => {
      const qb = new QueryBuilder('users');
      expect(() => qb.limit(-1)).toThrow('Limit must be a non-negative integer');
      expect(() => qb.offset(-1)).toThrow('Offset must be a non-negative integer');
      expect(() => qb.limit(1.5)).toThrow('Limit must be a non-negative integer');
    });

    test('should throw for empty insert data', () => {
      expect(() => QueryBuilder.insert('users', {})).toThrow('Data must be a non-empty object');
    });
  });
});`,

  testFilename: 'queryBuilder.test.js',
  testFramework: 'jest',
  expectedTestCount: 18,
  testDependencies: {},

  targetFunctions: [
    {
      name: 'where',
      startLine: 53,
      endLine: 80,
      sabotageIdeas: [
        'Use string concatenation instead of parameterization (SQL injection!)',
        'Not validating the column name',
        'Using template literal without proper escaping',
        'Wrong placeholder numbering for IN operator',
      ]
    },
    {
      name: 'constructor',
      startLine: 11,
      endLine: 25,
      sabotageIdeas: [
        'Remove table name validation (allows injection)',
        'Use loose regex that allows special characters',
        'Not checking for empty table name',
      ]
    },
    {
      name: 'update',
      startLine: 188,
      endLine: 216,
      sabotageIdeas: [
        'Not re-numbering where clause placeholders (wrong params order)',
        'String concatenation for values',
        'Missing column validation',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the SQL vulnerability in {{companyName}}'s {{systemType}}",
    descriptionTemplate: "Security audit found potential SQL injection in {{companyName}}'s query builder. The parameterization isn't working correctly. Fix it before attackers exploit it.",
    contextTemplate: `You're a security engineer at {{companyName}}, a {{industry}} company.

During a security audit of your {{systemType}}, a vulnerability was discovered in the SQL query builder. User input isn't being properly sanitized, potentially allowing SQL injection attacks.

The penetration testing team has provided tests that demonstrate the vulnerability. Your task is to fix the query builder to properly parameterize all user inputs.

This is a critical security fix - SQL injection could expose {{dataType}}.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['SecureDB', 'DataGuard', 'SafeQuery', 'TrustData', 'ShieldSQL']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['user management system', 'payment processor', 'customer portal', 'admin dashboard', 'API backend']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['fintech', 'healthcare', 'e-commerce', 'enterprise SaaS', 'government']
      },
      {
        name: 'dataType',
        type: 'custom',
        options: ['financial records', 'patient data', 'customer PII', 'trade secrets', 'classified information']
      }
    ]
  },

  skills: ['JavaScript', 'SQL', 'Security', 'SQL Injection Prevention', 'Input Validation'],
  industries: ['Technology', 'Fintech', 'Healthcare', 'Enterprise'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
