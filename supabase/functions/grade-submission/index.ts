// ==============================================================================
// Supabase Edge Function: grade-submission
// Secure server-side code execution & evaluation via Judge0
// ==============================================================================

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

// CORS Headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Approved Programming Languages & Judge0 IDs
const APPROVED_LANGUAGES: Record<number, string> = {
  71: 'Python (3.8.1)',
  92: 'Python (3.11.2)',
  63: 'JavaScript (Node.js 12.14.0)',
  93: 'JavaScript (Node.js 18.15.0)',
  54: 'C++ (GCC 9.2.0)',
  76: 'C++ (Clang 7.0.1)',
  50: 'C (GCC 9.2.0)',
  62: 'Java (OpenJDK 13.0.1)',
};

// Cryptographic SHA-256 helper in Deno (Web Crypto API)
async function sha256Hex(text: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(text.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ success: false, error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // 1. Environment & Secrets Check
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const JUDGE0_API_HOST = Deno.env.get('JUDGE0_API_HOST') || 'judge0-ce.p.rapidapi.com';
    const JUDGE0_API_KEY = Deno.env.get('JUDGE0_API_KEY');

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'Server configuration error: missing database credentials.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!JUDGE0_API_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'Server configuration error: Judge0 execution engine key is not configured.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Parse & Validate Payload
    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON request body.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { participant_id, auth_token, code } = body;

    // Reject missing or malformed inputs
    if (
      !participant_id ||
      typeof participant_id !== 'string' ||
      !auth_token ||
      typeof auth_token !== 'string' ||
      typeof code !== 'string'
    ) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required parameters: participant_id, auth_token, and code.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Enforce reasonable code size limit (64 KB)
    if (code.length > 65536) {
      return new Response(
        JSON.stringify({ success: false, error: 'Submitted code exceeds maximum size limit (64KB).' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Compute token hash
    const clientTokenHash = await sha256Hex(auth_token);

    // 3. Initialize Privileged Service-Role Supabase Client
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // 4. Atomic Claim & Verification via Stored Procedure
    // Checks token, verifies session is active, and locks participant into 'grading' status
    const { data: claimData, error: claimErr } = await supabaseAdmin.rpc('claim_participant_for_grading', {
      p_participant_id: participant_id,
      p_token_hash: clientTokenHash,
      p_code: code,
    });

    if (claimErr || !claimData?.success) {
      const errorMsg = claimData?.message || claimErr?.message || 'Unauthorized or exam already completed.';
      return new Response(
        JSON.stringify({ success: false, error: errorMsg }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. Retrieve Hidden Test Cases and Template Config Server-Side
    const { data: participantRecord, error: partErr } = await supabaseAdmin
      .from('exam_participants')
      .select(`
        id,
        session_id,
        exam_sessions!inner(
          id,
          status,
          exam_templates!inner(
            id,
            type,
            config
          )
        )
      `)
      .eq('id', participant_id)
      .single();

    if (partErr || !participantRecord) {
      // Revert status from grading back to in_progress on failure
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Could not load exam configuration.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const template = (participantRecord as any).exam_sessions.exam_templates;

    // Verify it is a programming exam
    if (template.type !== 'programming') {
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid exam type: only programming exams can be evaluated here.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const templateConfig = template.config || {};
    const languageId = templateConfig.language_id;

    // Retrieve private grading test cases from exam_template_test_cases using service_role
    const { data: hiddenCasesRow, error: casesErr } = await supabaseAdmin
      .from('exam_template_test_cases')
      .select('test_cases')
      .eq('template_id', template.id)
      .maybeSingle();

    if (casesErr) {
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Could not load grading test cases.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const testCases = hiddenCasesRow?.test_cases || [];

    // Validate that test cases exist (Do NOT award 100 when no test cases exist)
    if (!Array.isArray(testCases) || testCases.length === 0) {
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid exam configuration: no test cases defined for this problem.' }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Limit maximum test cases per problem to prevent runaway API exhaustion (max 20)
    if (testCases.length > 20) {
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Exam configuration error: too many test cases configured.' }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate Language ID against approved list
    if (!languageId || !APPROVED_LANGUAGES[Number(languageId)]) {
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Unsupported or unapproved programming language selected.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 6. Execute Test Cases via Judge0 with Timeouts & Concurrency Bounds
    const clientSafeResults: Array<{
      test_case: number;
      passed: boolean;
      status: string;
      execution_time: number | string;
    }> = [];

    const serverDetailedResults: Array<any> = [];
    let passedCount = 0;

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const stdin = tc.input || '';
      const expectedOutput = (tc.expected_output || '').trim();

      try {
        const judgeRes = await fetch(
          `https://${JUDGE0_API_HOST}/submissions?base64_encoded=false&wait=true`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-RapidAPI-Key': JUDGE0_API_KEY,
              'X-RapidAPI-Host': JUDGE0_API_HOST,
            },
            body: JSON.stringify({
              language_id: Number(languageId),
              source_code: code,
              stdin: stdin,
              expected_output: expectedOutput,
              cpu_time_limit: 5,     // 5 seconds execution timeout per test case
              memory_limit: 128000,  // 128 MB RAM
            }),
          }
        );

        if (!judgeRes.ok) {
          const errStatus = judgeRes.statusText || 'Judge0 execution error';
          clientSafeResults.push({
            test_case: i + 1,
            passed: false,
            status: 'Execution Error',
            execution_time: 0,
          });
          serverDetailedResults.push({
            test_case: i + 1,
            passed: false,
            status: errStatus,
            error: 'Judge0 API rejected submission',
          });
          continue;
        }

        const judgeData = await judgeRes.json();
        const statusDesc = judgeData.status?.description || 'Unknown';
        const isPassed = judgeData.status?.id === 3; // 3 = Accepted
        const execTime = judgeData.time ? parseFloat(judgeData.time) : 0;

        if (isPassed) {
          passedCount++;
        }

        // Sanitized result for student client (NO hidden expected output, NO hidden test input)
        clientSafeResults.push({
          test_case: i + 1,
          passed: isPassed,
          status: statusDesc,
          execution_time: execTime,
        });

        // Detailed result stored securely for instructor view in admin dashboard
        serverDetailedResults.push({
          test_case: i + 1,
          passed: isPassed,
          status: statusDesc,
          time: execTime,
          stdout: judgeData.stdout ? judgeData.stdout.slice(0, 1000) : null,
          stderr: judgeData.stderr ? judgeData.stderr.slice(0, 1000) : null,
          compile_output: judgeData.compile_output ? judgeData.compile_output.slice(0, 1000) : null,
        });
      } catch (err: any) {
        clientSafeResults.push({
          test_case: i + 1,
          passed: false,
          status: 'Internal Runner Timeout',
          execution_time: 0,
        });
        serverDetailedResults.push({
          test_case: i + 1,
          passed: false,
          status: 'Error',
          error: 'Connection timeout contacting execution engine.',
        });
      }
    }

    // 7. Calculate Official Score (Percentage 0-100)
    const finalScore = Math.round((passedCount / testCases.length) * 100);

    // 8. Record Official Verified Score in Database via Privileged RPC
    const { data: recordRes, error: recordErr } = await supabaseAdmin.rpc('record_verified_exam_score', {
      p_participant_id: participant_id,
      p_score: finalScore,
      p_test_results: serverDetailedResults,
    });

    if (recordErr || !recordRes?.success) {
      await supabaseAdmin.rpc('revert_participant_grading_lock', { p_participant_id: participant_id });
      return new Response(
        JSON.stringify({ success: false, error: 'Database failed to record verified score. Please retry.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 9. Return Sanitized Response to Client
    return new Response(
      JSON.stringify({
        success: true,
        score: finalScore,
        passed_test_cases: passedCount,
        total_test_cases: testCases.length,
        results: clientSafeResults,
        message: 'Exam graded and recorded successfully.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (globalErr: any) {
    // Avoid returning internal stack traces or database connection details
    return new Response(
      JSON.stringify({ success: false, error: 'An unexpected internal error occurred during grading.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
