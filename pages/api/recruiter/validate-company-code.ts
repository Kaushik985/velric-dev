import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { isValidCompanyCode } from '@/utils/companyCodeUtils';

const supabase = getPooledSupabaseClient();

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { companyCode, userId } = req.body;

    console.log('[validate-company-code] Validating company code:', companyCode?.substring(0, 3) + '---');

    // Validate format
    if (!isValidCompanyCode(companyCode)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid company code format. Please enter a 6-digit code.'
      });
    }

    // Check if company exists (look for recruiter with this company code)
    const { data: companies, error: companyError } = await supabase
      .from('users')
      .select('id, name, company, company_code, company_role')
      .eq('company_code', companyCode.trim())
      .eq('company_role', 'creator')
      .limit(1);

    if (companyError) {
      console.error('[validate-company-code] Error querying company:', companyError);
      return res.status(500).json({
        success: false,
        error: 'Failed to validate company code'
      });
    }

    const company = companies?.[0];

    if (!company) {
      console.log('[validate-company-code] No company found with code:', companyCode);
      return res.status(400).json({
        success: false,
        error: 'Company code not found. Please check and try again.'
      });
    }

    // Check if user is already part of this company
    if (userId) {
      const { data: existingMember } = await supabase
        .from('users')
        .select('id')
        .eq('id', userId)
        .eq('company_code', companyCode.trim())
        .maybeSingle();

      if (existingMember) {
        return res.status(400).json({
          success: false,
          error: 'You are already part of this company'
        });
      }
    }

    console.log('[validate-company-code] Company found:', company.company);

    return res.status(200).json({
      success: true,
      valid: true,
      company: {
        id: company.id,
        name: company.company || company.name,
        creatorName: company.name
      }
    });

  } catch (error) {
    console.error('[validate-company-code] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}
