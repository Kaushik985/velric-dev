/**
 * Apply Database Indexes - Direct PostgreSQL Connection
 * 
 * Uses PostgreSQL pooler URL to execute SQL directly
 * 
 * Usage:
 *   node scripts/apply-indexes-direct.js
 * 
 * Requirements:
 *   - SUPABASE_POOLER_URL in .env.local
 *   - pg package installed (npm install pg)
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: '.env' });
require('dotenv').config({ path: '.env.local', override: false });

const poolerUrl = process.env.SUPABASE_POOLER_URL;

if (!poolerUrl) {
  console.error('❌ Missing SUPABASE_POOLER_URL environment variable');
  console.error('   Add it to .env.local:');
  console.error('   SUPABASE_POOLER_URL="postgresql://..."');
  process.exit(1);
}

/**
 * Apply indexes migration
 */
async function applyIndexes() {
  console.log('🚀 Applying Database Indexes Migration...\n');
  console.log('📋 Environment Check:');
  console.log(`   Pooler URL: ${poolerUrl ? '✅' : '❌'}\n`);

  const client = new Client({
    connectionString: poolerUrl,
    ssl: { rejectUnauthorized: false }, // Supabase uses SSL
  });

  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'add-indexes.sql');
    
    if (!fs.existsSync(migrationPath)) {
      console.error(`❌ Migration file not found: ${migrationPath}`);
      process.exit(1);
    }

    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Split by semicolon and clean up
    const statements = migrationSQL
      .split(';')
      .map(stmt => {
        // Remove comments
        return stmt
          .split('\n')
          .map(line => {
            const commentIndex = line.indexOf('--');
            return commentIndex >= 0 ? line.substring(0, commentIndex).trim() : line.trim();
          })
          .filter(line => line.length > 0)
          .join(' ')
          .trim();
      })
      .filter(stmt => {
        // Filter out empty statements and section headers
        return stmt && 
               stmt.length > 10 &&
               !stmt.startsWith('=') &&
               stmt.toUpperCase().includes('CREATE INDEX');
      });

    console.log(`📝 Found ${statements.length} index creation statements\n`);

    let successCount = 0;
    let errorCount = 0;
    const errors = [];
    const created = [];

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (!statement) continue;

      // Extract index name for logging
      const indexMatch = statement.match(/CREATE INDEX (?:IF NOT EXISTS )?(\w+)/i);
      const indexName = indexMatch ? indexMatch[1] : `index_${i + 1}`;

      try {
        console.log(`[${i + 1}/${statements.length}] Creating index: ${indexName}...`);
        
        await client.query(statement + ';');
        
        console.log(`   ✅ Index ${indexName} created successfully`);
        successCount++;
        created.push(indexName);
      } catch (error) {
        // Check if it's a "already exists" error
        if (error.message && (
          error.message.includes('already exists') ||
          error.message.includes('duplicate key') ||
          error.code === '42P07' // duplicate_table error code
        )) {
          console.log(`   ⚠️  Index ${indexName} already exists, skipping`);
          successCount++;
        } else {
          console.error(`   ❌ Error: ${error.message}`);
          errorCount++;
          errors.push({ index: indexName, error: error.message, sql: statement });
        }
      }
    }

    console.log('\n' + '='.repeat(80));
    console.log('MIGRATION SUMMARY');
    console.log('='.repeat(80));
    console.log(`✅ Successfully created/verified: ${successCount} indexes`);
    console.log(`❌ Failed: ${errorCount} indexes`);

    if (created.length > 0) {
      console.log('\n📋 Created Indexes:');
      created.forEach(name => console.log(`   - ${name}`));
    }

    if (errorCount > 0) {
      console.log('\n❌ Errors:');
      errors.forEach(({ index, error }) => {
        console.log(`   - ${index}: ${error}`);
      });
    }

    if (successCount === statements.length) {
      console.log('\n✅ All indexes created/verified successfully!');
      console.log('\n📊 Next steps:');
      console.log('   1. Re-run load test: k6 run -e TEST_EMAIL=... scripts/load-test-k6-simple.js');
      console.log('   2. Monitor query performance in Supabase dashboard');
      console.log('   3. Check index usage: SELECT * FROM pg_stat_user_indexes WHERE schemaname = \'public\';');
    }

    await client.end();
    return { success: successCount === statements.length, successCount, errorCount, errors };
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    if (client) {
      await client.end().catch(() => {});
    }
    return { success: false, error: error.message };
  }
}

// Run migration
if (require.main === module) {
  applyIndexes()
    .then((result) => {
      if (result.success) {
        console.log('\n✅ Migration completed successfully!');
        process.exit(0);
      } else {
        console.log('\n⚠️  Migration completed with some issues (see above)');
        process.exit(result.errorCount > 0 ? 1 : 0);
      }
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { applyIndexes };

