"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import { ArrowRight, AlertCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../ui/table";
import { api } from "@/utils/apiClient";
import ScheduleInterviewFormModal from "./ScheduleInterviewFormModal";

interface InterviewPipelineItem {
  id: number;
  candidate_id: string;
  candidate_name: string;
  candidate_email?: string;
  interview_type: string;
  interview_date: string;
  interview_time?: string;
  status: string;
  interview_took_place?: boolean;
  interview_decision?: "pass" | "fail" | "maybe";
  next_step_intent?: string;
  recommendation?: string;
  overall_rating?: number;
  action_taken?: string;
  current_stage?: number;
  next_stage?: string;
  job_title?: string;
  job_posting_id?: string;
  total_stages?: number;
  recruiter_id?: string;
  recruiter_name?: string;
  created_at: string;
  updated_at: string;
}

interface InterviewPipelineTableProps {
  recruiterId?: string;
  companyWide?: boolean;
}

export default function InterviewPipelineTable({ recruiterId, companyWide = false }: InterviewPipelineTableProps) {
  const router = useRouter();
  const [pipelineData, setPipelineData] = useState<InterviewPipelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [selectedInterview, setSelectedInterview] = useState<InterviewPipelineItem | null>(null);

  useEffect(() => {
    const fetchPipelineData = async () => {
      if (!recruiterId) {
        console.log("InterviewPipelineTable: No recruiterId provided");
        return;
      }

      const isCompanyWide = companyWide ? "true" : "false";
      console.log("InterviewPipelineTable: Fetching data for recruiterId:", recruiterId, "companyWide:", companyWide);

      try {
        setLoading(true);
        const response = await api.get(`/api/recruiter/interview-pipeline?recruiterId=${recruiterId}&limit=50&companyWide=${isCompanyWide}`);
        
        console.log("Interview Pipeline API Response:", response);
        console.log("Response data:", response.data);
        
        if (response.success) {
          setPipelineData(Array.isArray(response.data) ? response.data : []);
        } else {
          console.error("API returned success=false:", response);
          setPipelineData([]);
        }
      } catch (err: any) {
        console.error("Error fetching interview pipeline:", err);
        setPipelineData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchPipelineData();
  }, [recruiterId, companyWide]);

  const getNextActionBadge = (interview: InterviewPipelineItem) => {
    // Priority 1: If there's a next stage in the pipeline (HIGHEST PRIORITY - actionable!)
    if (interview.next_stage) {
      return (
        <Badge
          className="border-blue-500/30 bg-blue-500/10 text-blue-400 cursor-pointer hover:bg-blue-500/20 transition-colors"
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/recruiter/interview-overview?candidateId=${interview.candidate_id}&jobPostingId=${interview.job_posting_id}`);
          }}
        >
          Schedule: {interview.next_stage}
        </Badge>
      );
    }

    // Priority 2: If action already taken (offer sent, rejected, etc.) - process is complete
    if (interview.action_taken) {
      // For rejection - no next action, just show dash
      if (interview.action_taken === "rejection") {
        return (
          <Badge variant="outline" className="border-white/20 text-gray-400">
            -
          </Badge>
        );
      } else if (interview.action_taken === "offer" || interview.action_taken === "job_offer") {
        return (
          <Badge className="border-gray-500/30 bg-gray-500/10 text-gray-400">
            Awaiting Response
          </Badge>
        );
      } else if (interview.action_taken === "second_round" || interview.action_taken === "second_interview") {
        return (
          <Badge className="border-gray-500/30 bg-gray-500/10 text-gray-400">
            Next Round Scheduled
          </Badge>
        );
      }
    }

    // Priority 3: If recruiter indicated intent (offer, reject, etc.)
    if (interview.next_step_intent && interview.next_step_intent !== "none") {
      return (
        <Badge className="border-purple-500/30 bg-purple-500/10 text-purple-400">
          {interview.next_step_intent.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}
        </Badge>
      );
    }

    // Default: No action yet
    return (
      <Badge variant="outline" className="border-white/20 text-gray-400">
        Awaiting Decision
      </Badge>
    );
  };

  const handleScheduleNextStage = (interview: InterviewPipelineItem) => {
    setSelectedInterview(interview);
    setIsScheduleModalOpen(true);
  };

  const handleRowClick = (interview: InterviewPipelineItem) => {
    // Navigate to interview overview page
    router.push(`/recruiter/interview-overview?candidateId=${interview.candidate_id}&jobPostingId=${interview.job_posting_id}`);
  };

  if (loading) {
    return (
      <Card className="bg-gradient-to-br from-purple-500/5 to-transparent border-white/10 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-white">
            {companyWide ? "Company Interview Pipeline" : "Interview Pipeline"}
          </CardTitle>
          <CardDescription className="text-gray-400">
            {companyWide ? "View all interviews scheduled across your company" : "Track your interview progress and decisions"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center text-gray-400 py-8">
            <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-2"></div>
            Loading interview pipeline...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="bg-gradient-to-br from-purple-500/5 to-transparent border-white/10 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-white">
            {companyWide ? "Company Interview Pipeline" : "Interview Pipeline"}
          </CardTitle>
          <CardDescription className="text-gray-400">
            {companyWide ? "View all interviews scheduled across your company" : "Track your interview progress and decisions"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center text-red-400 py-8">
            <AlertCircle className="w-12 h-12 mx-auto mb-2" />
            <p>{error}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-purple-500/5 to-transparent border-white/10 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-white">
          {companyWide ? "Company Interview Pipeline" : "Interview Pipeline"}
        </CardTitle>
        <CardDescription className="text-gray-400">
          {companyWide ? "View all interviews scheduled across your company" : "Track your interview progress and decisions"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow className="border-white/10 hover:bg-transparent">
              <TableHead className="text-gray-300">Candidate</TableHead>
              <TableHead className="text-gray-300">Position</TableHead>
              {companyWide && <TableHead className="text-gray-300">Recruiter</TableHead>}
              <TableHead className="text-gray-300">Interview Type</TableHead>
              <TableHead className="text-gray-300">Date</TableHead>
              <TableHead className="text-gray-300">Next Action</TableHead>
              <TableHead className="text-gray-300">Rating</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pipelineData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={companyWide ? 7 : 6} className="text-center text-gray-400 py-8">
                  No interviews yet. Start scheduling interviews to see your pipeline here!
                </TableCell>
              </TableRow>
            ) : (
              pipelineData.map((interview) => (
                <TableRow
                  key={interview.id}
                  className="border-white/10 hover:bg-white/5 cursor-pointer transition-colors group"
                  onClick={() => handleRowClick(interview)}
                >
                  <TableCell className="font-medium text-white">
                    <div>
                      <div className="font-medium">{interview.candidate_name}</div>
                      {interview.candidate_email && (
                        <div className="text-sm text-gray-400">{interview.candidate_email}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-gray-300">
                    <div className="text-sm font-medium">
                      {interview.job_title || "N/A"}
                    </div>
                    {interview.current_stage && interview.total_stages && (
                      <div className="text-xs text-gray-500">
                        Stage {interview.current_stage}/{interview.total_stages}
                      </div>
                    )}
                  </TableCell>
                  {companyWide && (
                    <TableCell className="text-gray-300">
                      <div className="text-sm font-medium">
                        {interview.recruiter_name || "Unknown"}
                      </div>
                    </TableCell>
                  )}
                  <TableCell className="text-gray-300">
                    <Badge variant="outline" className="border-white/20">
                      {interview.interview_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-gray-300">
                    <div>
                      <div className="text-sm">
                        {new Date(interview.interview_date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </div>
                      {interview.interview_time && (
                        <div className="text-xs text-gray-400">
                          {new Date(`2000-01-01T${interview.interview_time}`).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                            hour12: true
                          })}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {getNextActionBadge(interview)}
                  </TableCell>
                  <TableCell>
                    {interview.overall_rating ? (
                      <Badge
                        variant="outline"
                        className={`
                          ${interview.overall_rating >= 4
                            ? 'border-green-500/30 bg-green-500/10 text-green-400'
                            : interview.overall_rating >= 3
                            ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400'
                            : 'border-red-500/30 bg-red-500/10 text-red-400'
                          }
                        `}
                      >
                        {interview.overall_rating}/5
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-white/20 text-gray-400">
                        -
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-purple-400 transition-colors" />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      {/* Schedule Next Stage Modal */}
      {isScheduleModalOpen && selectedInterview && (
        <ScheduleInterviewFormModal
          isOpen={isScheduleModalOpen}
          onClose={() => {
            setIsScheduleModalOpen(false);
            setSelectedInterview(null);
          }}
          candidateId={selectedInterview.candidate_id}
          candidateName={selectedInterview.candidate_name}
          candidateEmail={selectedInterview.candidate_email}
          preselectedStage={selectedInterview.next_stage}
          preselectedJobPostingId={selectedInterview.job_posting_id}
        />
      )}
    </Card>
  );
}