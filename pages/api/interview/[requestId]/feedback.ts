import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

interface FeedbackResponse {
  success: boolean;
  data?: any;
  message?: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<FeedbackResponse>
) {
  const supabase = getPooledSupabaseClient();
  const { requestId } = req.query;

  if (!requestId || typeof requestId !== "string") {
    return res.status(400).json({
      success: false,
      error: "Interview request ID is required",
    });
  }

  if (req.method === "POST") {
    try {
      const {
        userId,
        userType, // 'recruiter' or 'candidate'
        interviewTookPlace,
        noShowReason,
        overallRating,
        technicalRating,
        communicationRating,
        culturalFitRating,
        professionalismRating,
        roleClarityRating,
        interestLevelRating,
        strengths,
        areasForImprovement,
        recommendation,
        notes,
        // New interview decision fields
        interviewDecision,
        nextStepIntent,
      } = req.body;

      // Validation
      if (!userId || !userType) {
        return res.status(400).json({
          success: false,
          error: "userId and userType are required",
        });
      }

      if (userType !== "recruiter" && userType !== "candidate") {
        return res.status(400).json({
          success: false,
          error: "userType must be 'recruiter' or 'candidate'",
        });
      }

      if (interviewTookPlace === undefined || interviewTookPlace === null) {
        return res.status(400).json({
          success: false,
          error: "interviewTookPlace is required",
        });
      }

      // Fetch the interview request to validate and get details
      const { data: interviewRequest, error: fetchError } = await supabase
        .from("interview_requests")
        .select("*, candidate:users!interview_requests_candidate_id_fkey(id, email, name), recruiter:users!interview_requests_recruiter_id_fkey(id, email, name)")
        .eq("id", requestId)
        .single();

      if (fetchError || !interviewRequest) {
        return res.status(404).json({
          success: false,
          error: "Interview request not found",
        });
      }

      // Verify user is part of this interview
      if (
        userType === "recruiter" &&
        interviewRequest.recruiter_id !== userId
      ) {
        return res.status(403).json({
          success: false,
          error: "You can only submit feedback for your own interviews",
        });
      }

      if (
        userType === "candidate" &&
        interviewRequest.candidate_id !== userId
      ) {
        return res.status(403).json({
          success: false,
          error: "You can only submit feedback for your own interviews",
        });
      }

      // Check if interview has passed scheduled time
      if (interviewRequest.scheduled_end_time) {
        const endTime = new Date(interviewRequest.scheduled_end_time);
        const now = new Date();
        if (now < endTime) {
          return res.status(400).json({
            success: false,
            error: "Cannot submit feedback before interview scheduled end time",
          });
        }
      }

      // Check if feedback already exists
      const { data: existingFeedback, error: checkError } = await supabase
        .from("interview_feedback")
        .select("id")
        .eq("interview_request_id", requestId)
        .eq("submitted_by_user_id", userId)
        .maybeSingle();

      if (checkError && checkError.code !== "PGRST116") {
        console.error("[Feedback API] Error checking existing feedback:", checkError);
        return res.status(500).json({
          success: false,
          error: "Failed to check existing feedback",
        });
      }

      if (existingFeedback) {
        return res.status(400).json({
          success: false,
          error: "You have already submitted feedback for this interview",
        });
      }

      // Prepare feedback data
      const feedbackData: any = {
        interview_request_id: requestId,
        submitted_by_user_id: userId,
        submitted_by_type: userType,
        interview_took_place: interviewTookPlace,
        no_show_reason: interviewTookPlace ? null : noShowReason,
      };

      // Add ratings only if interview took place
      if (interviewTookPlace) {
        feedbackData.overall_rating = overallRating || null;
        feedbackData.technical_rating = technicalRating || null;
        feedbackData.communication_rating = communicationRating || null;
        feedbackData.cultural_fit_rating = culturalFitRating || null;
        feedbackData.professionalism_rating = professionalismRating || null;
        feedbackData.role_clarity_rating = roleClarityRating || null;
        feedbackData.interest_level_rating = interestLevelRating || null;
        feedbackData.strengths = strengths || null;
        feedbackData.areas_for_improvement = areasForImprovement || null;
        feedbackData.recommendation = recommendation || null;
        feedbackData.notes = notes || null;

        // Add new decision fields (only for recruiters)
        if (userType === "recruiter") {
          feedbackData.interview_decision = interviewDecision || null;
          feedbackData.next_step_intent = nextStepIntent || null;
        }
      }

      // Insert feedback
      const { data: feedback, error: insertError } = await supabase
        .from("interview_feedback")
        .insert(feedbackData)
        .select()
        .single();

      if (insertError) {
        console.error("[Feedback API] Error inserting feedback:", insertError);
        return res.status(500).json({
          success: false,
          error: insertError.message || "Failed to submit feedback",
        });
      }

      // If recruiter says interview didn't take place (no-show), update interview status immediately
      if (userType === "recruiter" && !interviewTookPlace) {
        const { error: updateError } = await supabase
          .from("interview_requests")
          .update({
            interview_status: "no-show",
            status: "cancelled",
          })
          .eq("id", requestId);

        if (updateError) {
          console.error("[Feedback API] Error updating interview status for no-show:", updateError);
          // Continue anyway - feedback was submitted successfully
        } else {
          console.log(`[Feedback API] Interview ${requestId} marked as no-show`);
        }
      }

      // Send notification to candidate if recruiter made a decision
      if (userType === "recruiter" && interviewDecision && interviewTookPlace) {
        try {
          const candidateId = interviewRequest.candidate_id;
          const recruiterName = interviewRequest.recruiter?.name || "Recruiter";
          const candidateName = interviewRequest.candidate?.name || "Candidate";

          // Generate notification message based on decision
          const message = generateInterviewDecisionMessage(
            interviewDecision,
            candidateName,
            recruiterName,
            interviewRequest.interview_type
          );

          // Insert notification into candidate inbox
          // Map interview decision to valid message_type
          const messageType = interviewDecision === 'fail' ? 'rejection' : 'system';

          const { error: notificationError } = await supabase
            .from("candidate_inbox_messages")
            .insert({
              candidate_id: candidateId,
              message_type: messageType,
              title: message.title,
              message: message.message,
              recruiter_id: interviewRequest.recruiter_id,
              recruiter_name: recruiterName,
              is_read: false,
            });

          if (notificationError) {
            console.error("[Feedback API] Error sending notification:", notificationError);
            // Don't fail the request - feedback was submitted successfully
          } else {
            console.log(`[Feedback API] Decision notification sent to candidate ${candidateId}`);
          }
        } catch (err) {
          console.error("[Feedback API] Error in notification logic:", err);
          // Don't fail the request
        }
      }

      // Check if both parties have submitted feedback
      const { data: allFeedback, error: allFeedbackError } = await supabase
        .from("interview_feedback")
        .select("*")
        .eq("interview_request_id", requestId);

      if (allFeedbackError) {
        console.error("[Feedback API] Error fetching all feedback:", allFeedbackError);
        // Continue anyway - feedback was submitted successfully
      }

      // If both parties have submitted feedback, update interview status
      if (allFeedback && allFeedback.length === 2) {
        const recruiterFeedback = allFeedback.find(
          (f) => f.submitted_by_type === "recruiter"
        );
        const candidateFeedback = allFeedback.find(
          (f) => f.submitted_by_type === "candidate"
        );

        let newInterviewStatus = "completed";

        // Determine final status based on both feedbacks
        if (
          recruiterFeedback?.interview_took_place &&
          candidateFeedback?.interview_took_place
        ) {
          newInterviewStatus = "completed";

          // Create completion tracking entry (use upsert to handle race conditions)
          const roundNumber = interviewRequest.round_number || 1;
          const { error: completionError } = await supabase
            .from("interview_completion_tracking")
            .upsert(
              {
                recruiter_id: interviewRequest.recruiter_id,
                candidate_id: interviewRequest.candidate_id,
                interview_request_id: requestId,
                round_number: roundNumber,
                completion_status: "completed",
                completed_at: new Date().toISOString(),
              },
              {
                onConflict: "recruiter_id,candidate_id,round_number",
                ignoreDuplicates: false, // Update if exists
              }
            );

          if (completionError) {
            console.error(
              "[Feedback API] Error creating completion tracking:",
              completionError
            );
            // Continue anyway - completion tracking is supplementary
          }
        } else if (
          !recruiterFeedback?.interview_took_place &&
          !candidateFeedback?.interview_took_place
        ) {
          newInterviewStatus = "no-show-both";
        } else if (!recruiterFeedback?.interview_took_place) {
          newInterviewStatus = "no-show-recruiter";
        } else if (!candidateFeedback?.interview_took_place) {
          newInterviewStatus = "no-show-candidate";
        }

        // Update interview status
        const updateData: any = {
          interview_status: newInterviewStatus,
          actual_start_time:
            newInterviewStatus === "completed"
              ? interviewRequest.scheduled_start_time
              : null,
          actual_end_time:
            newInterviewStatus === "completed"
              ? interviewRequest.scheduled_end_time
              : null,
        };

        // If interview didn't take place (any no-show status), also cancel it
        if (newInterviewStatus.startsWith("no-show")) {
          updateData.status = "cancelled";
        }

        const { error: updateError } = await supabase
          .from("interview_requests")
          .update(updateData)
          .eq("id", requestId);

        if (updateError) {
          console.error(
            "[Feedback API] Error updating interview status:",
            updateError
          );
          // Continue anyway - feedback was submitted successfully
        }
      }

      return res.status(201).json({
        success: true,
        data: feedback,
        message: "Feedback submitted successfully",
      });
    } catch (err: any) {
      console.error("[Feedback API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }
}

// Helper function to generate interview decision messages
function generateInterviewDecisionMessage(
  decision: 'pass' | 'fail' | 'maybe',
  candidateName: string,
  recruiterName: string,
  interviewType: string
): { title: string; message: string } {
  const name = candidateName || 'there';
  
  switch (decision) {
    case 'pass':
      return {
        title: `🎉 Great News - ${interviewType} Interview Update`,
        message: `Hi ${name},\n\nGreat news! You passed your ${interviewType} interview with ${recruiterName}. They were impressed with your performance and are considering next steps.\n\nYou should hear back from them soon regarding the next phase of the process.\n\nCongratulations on your successful interview!`
      };
      
    case 'maybe':
      return {
        title: `📋 ${interviewType} Interview Update - Under Review`,
        message: `Hi ${name},\n\nThank you for your ${interviewType} interview with ${recruiterName}. They are currently reviewing your performance and considering the next steps.\n\nYou may be contacted for additional rounds or further discussion. We appreciate your patience during this process.\n\nBest regards!`
      };
      
    case 'fail':
      return {
        title: `📝 ${interviewType} Interview Feedback`,
        message: `Hi ${name},\n\nThank you for your time during the ${interviewType} interview with ${recruiterName}. After careful consideration, they have decided to move forward with other candidates for this particular role.\n\nWe encourage you to keep applying for positions that match your skills and experience.\n\nBest of luck with your job search!`
      };
      
    default:
      return {
        title: 'Interview Update',
        message: `Hi ${name},\n\nYour interview with ${recruiterName} has been reviewed. We will be in touch with updates soon.\n\nThank you!`
      };
  }
}
