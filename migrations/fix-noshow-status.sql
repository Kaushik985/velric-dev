-- Fix all interviews that have no-show status but aren't cancelled
UPDATE interview_requests 
SET status = 'cancelled'
WHERE interview_status IN ('no-show', 'no-show-both', 'no-show-recruiter', 'no-show-candidate')
  AND status != 'cancelled';
