import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Send, Globe, ChevronLeft, ChevronRight } from "lucide-react";
import { useSnackbar } from "@/hooks/useSnackbar";
import { GradientButton } from "@/components/v2/ui/gradient-button";
import { api } from "@/utils/apiClient";
import JobPostingSelector from "./JobPostingSelector";

interface ScheduleInterviewFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  candidateId: string;
  candidateName: string;
  candidateEmail?: string;
  missionTitle?: string; // Optional mission title for auto-fill
  preselectedStage?: string; // Auto-select this stage (for scheduling next stage)
  preselectedJobPostingId?: string; // Auto-select this job posting
}

export default function ScheduleInterviewFormModal({
  isOpen,
  onClose,
  onSuccess,
  candidateId,
  candidateName,
  candidateEmail,
  missionTitle,
  preselectedStage,
  preselectedJobPostingId,
}: ScheduleInterviewFormModalProps) {
  const { showSnackbar } = useSnackbar();
  const [formData, setFormData] = useState({
    context: missionTitle || "",
    preferredDate: "",
    preferredTime: "",
    message: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [recruiterId, setRecruiterId] = useState<string | null>(null);
  const [selectedJobPostingId, setSelectedJobPostingId] = useState<string>("");
  const [jobStages, setJobStages] = useState<string[]>([]);
  const [selectedStageIndex, setSelectedStageIndex] = useState<number | null>(null);
  const [stageLoading, setStageLoading] = useState(false);
  const [startHour, setStartHour] = useState<string>("9");
  const [startMinute, setStartMinute] = useState<string>("00");
  const [startAmPm, setStartAmPm] = useState<"AM" | "PM">("AM");
  const [endHour, setEndHour] = useState<string>("10");
  const [endMinute, setEndMinute] = useState<string>("00");
  const [endAmPm, setEndAmPm] = useState<"AM" | "PM">("AM");
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [availableTimesForDate, setAvailableTimesForDate] = useState<string[]>([]);
  const [scheduledDates, setScheduledDates] = useState<string[]>([]);
  const [scheduledInterviews, setScheduledInterviews] = useState<Array<{
    id: string;
    preferred_date: string;
    start_time: string | null;
    end_time: string | null;
  }>>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isFetchingSlots, setIsFetchingSlots] = useState(true);

  // Auto-detect recruiter's timezone from browser
  const [recruiterTimezone] = useState<string>(() =>
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC"
  );

  // Get recruiter ID from localStorage
  useEffect(() => {
    const userData = localStorage.getItem("velric_user");
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        if (parsedUser.id) {
          setRecruiterId(parsedUser.id);
        }
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }
  }, []);

  // Initialize preselected job posting if provided
  useEffect(() => {
    if (preselectedJobPostingId && isOpen) {
      setSelectedJobPostingId(preselectedJobPostingId);
    }
  }, [preselectedJobPostingId, isOpen]);

  // Fetch available slots and scheduled interviews when modal opens
  useEffect(() => {
    if (isOpen && candidateId) {
      fetchAvailableSlotsAndInterviews();
    }
  }, [isOpen, candidateId]);

  // Update available times when date changes
  useEffect(() => {
    if (formData.preferredDate && availableSlots.length > 0) {
      let timesForDate = availableSlots
        .filter((slot) => slot.startsWith(formData.preferredDate))
        .map((slot) => {
          const parts = slot.split(" ");
          return parts[parts.length - 1]; // Get time part
        })
        .filter((v, i, a) => a.indexOf(v) === i)
        .sort();

      // Filter out times that are in the past (based on Asia/Calcutta timezone)
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
      });

      const currentTimeInIST = formatter.format(now);
      const [currentDate, currentTime] = currentTimeInIST.split(', ');
      const [currentHour, currentMinute] = currentTime.split(':').map(Number);
      const currentMinutes = currentHour * 60 + currentMinute;

      // Filter out past times
      timesForDate = timesForDate.filter((timeSlot) => {
        // timeSlot is in HH:MM format
        const [slotHour, slotMinute] = timeSlot.split(":").map(Number);
        const slotMinutes = slotHour * 60 + slotMinute;

        // If this is today, filter out times that have already passed
        if (formData.preferredDate === currentDate) {
          return slotMinutes > currentMinutes; // Keep only future times
        }

        // For future dates, all times are valid (unless booked)
        return true;
      });

      // Filter out times that overlap with scheduled interviews
      const scheduledOnDate = scheduledInterviews.filter(
        (interview) => interview.preferred_date === formData.preferredDate
      );

      if (scheduledOnDate.length > 0) {
        timesForDate = timesForDate.filter((timeSlot) => {
          // timeSlot is in HH:MM format
          const [slotHour, slotMinute] = timeSlot.split(":").map(Number);
          const slotStartMinutes = slotHour * 60 + slotMinute;
          const slotEndMinutes = slotStartMinutes + 60; // Assuming 1-hour slots
          
          // Check if this time slot conflicts with any scheduled interview
          for (const scheduled of scheduledOnDate) {
            if (scheduled.start_time && scheduled.end_time) {
              const [existingHour, existingMinute] = scheduled.start_time.split(":").map(Number);
              const existingStartMinutes = existingHour * 60 + existingMinute;
              const [existingEndHour, existingEndMinute] = scheduled.end_time.split(":").map(Number);
              const existingEndMinutes = existingEndHour * 60 + existingEndMinute;
              
              // Check for overlap: (start1 < end2) AND (start2 < end1)
              if (slotStartMinutes < existingEndMinutes && existingStartMinutes < slotEndMinutes) {
                // This slot conflicts
                return false;
              }
            }
          }
          
          return true;
        });
      }

      setAvailableTimesForDate(timesForDate);

      // Auto-select first available time if current selection is not available
      if (timesForDate.length > 0) {
        const convertTo24Hour = (hour: string, minute: string, ampm: "AM" | "PM"): string => {
          let hour24 = parseInt(hour, 10);
          if (ampm === "PM" && hour24 !== 12) {
            hour24 += 12;
          } else if (ampm === "AM" && hour24 === 12) {
            hour24 = 0;
          }
          return `${hour24.toString().padStart(2, "0")}:${minute}`;
        };

        const currentStartTime = convertTo24Hour(startHour, startMinute, startAmPm);
        if (!timesForDate.includes(currentStartTime)) {
          const [hour, minute] = timesForDate[0].split(":");
          const hour24 = parseInt(hour, 10);
          const ampm = hour24 >= 12 ? "PM" : "AM";
          const hour12 = hour24 % 12 || 12;
          setStartHour(hour12.toString());
          setStartMinute(minute);
          setStartAmPm(ampm);
        }
      }
    }
  }, [formData.preferredDate, availableSlots, scheduledInterviews]);

  // Update preferredTime when time range changes (for backward compatibility)
  useEffect(() => {
    if (startHour && startMinute && startAmPm) {
      const convertTo24Hour = (hour: string, minute: string, ampm: "AM" | "PM"): string => {
        let hour24 = parseInt(hour, 10);
        if (ampm === "PM" && hour24 !== 12) {
          hour24 += 12;
        } else if (ampm === "AM" && hour24 === 12) {
          hour24 = 0;
        }
        return `${hour24.toString().padStart(2, "0")}:${minute}`;
      };

      const startTime24 = convertTo24Hour(startHour, startMinute, startAmPm);
      setFormData((prev) => ({
        ...prev,
        preferredTime: startTime24,
      }));

      if (errors.preferredTime) {
        setErrors((prev) => {
          const newErrors = { ...prev };
          delete newErrors.preferredTime;
          return newErrors;
        });
      }
    }
  }, [startHour, startMinute, startAmPm]);

  // Update end time to be 1 hour after start time
  useEffect(() => {
    const convertTo24Hour = (hour: string, minute: string, ampm: "AM" | "PM"): string => {
      let hour24 = parseInt(hour, 10);
      if (ampm === "PM" && hour24 !== 12) {
        hour24 += 12;
      } else if (ampm === "AM" && hour24 === 12) {
        hour24 = 0;
      }
      return `${hour24.toString().padStart(2, "0")}:${minute}`;
    };

    const startTime24 = convertTo24Hour(startHour, startMinute, startAmPm);
    const [startHour24, startMin24] = startTime24.split(":").map(Number);
    
    let endHour24 = startHour24 + 1;
    const endMin24 = startMin24;
    
    if (endHour24 >= 24) {
      endHour24 = 0;
    }

    const endAmPm = endHour24 >= 12 ? "PM" : "AM";
    const endHour12 = endHour24 % 12 || 12;
    
    setEndHour(endHour12.toString());
    setEndMinute(endMin24.toString().padStart(2, "0"));
    setEndAmPm(endAmPm);
  }, [startHour, startMinute, startAmPm]);

  const fetchAvailableSlotsAndInterviews = async () => {
    setIsFetchingSlots(true);
    try {
      // Fetch available slots
      const slotsResponse = await api.get(
        `/api/recruiter/candidate-availability?userId=${candidateId}`
      );

      if (slotsResponse?.success) {
        const timeSlots = (slotsResponse as any)?.timeSlots || slotsResponse?.data?.timeSlots;
        if (timeSlots && Array.isArray(timeSlots)) {
          setAvailableSlots(timeSlots);
        }
      }

      // Fetch ALL scheduled interviews for this candidate (across all recruiters)
      try {
        const interviewsResponse = await api.get(
          `/api/recruiter/candidate-scheduled-interviews?candidateId=${candidateId}`
        );

        if (interviewsResponse?.success) {
          const interviews = (interviewsResponse as any)?.interviews || interviewsResponse?.data?.interviews;
          if (interviews && Array.isArray(interviews)) {
            // Store full interview objects for time slot filtering
            const filteredInterviews = interviews.filter((interview: any) => 
              interview.status === "pending" ||
              interview.status === "accepted" ||
              interview.status === "scheduled" ||
              interview.interview_status === "scheduled" || 
              interview.interview_status === "accepted"
            );
            
            setScheduledInterviews(filteredInterviews);
            
            // Get all dates where the candidate has scheduled/pending interviews
            const scheduled = filteredInterviews.map((interview: any) => interview.preferred_date);
            setScheduledDates(scheduled);
            
            console.log(`[SCHEDULE-INTERVIEW] Found ${filteredInterviews.length} total scheduled interviews for candidate`, {
              candidateId,
              scheduledDates: scheduled,
              interviews: filteredInterviews.map((i: any) => `${i.preferred_date} ${i.start_time}-${i.end_time}`),
            });
          }
        }
      } catch (err) {
        console.error("Error fetching scheduled interviews:", err);
        // Continue without scheduled dates - just use availability
      }
    } catch (err) {
      console.error("Error fetching available slots:", err);
    } finally {
      setIsFetchingSlots(false);
    }
  };

  const handleInputChange = (field: string) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const value = e.target.value;
    setFormData((prev) => ({ ...prev, [field]: value }));
    
    // Clear error for this field
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const convertTo24Hour = (hour: string, minute: string, ampm: "AM" | "PM"): string => {
    let hour24 = parseInt(hour, 10);
    if (ampm === "PM" && hour24 !== 12) {
      hour24 += 12;
    } else if (ampm === "AM" && hour24 === 12) {
      hour24 = 0;
    }
    return `${hour24.toString().padStart(2, "0")}:${minute}`;
  };

  const handleTimeRangeChange = () => {
    const startTime24 = convertTo24Hour(startHour, startMinute, startAmPm);
    
    // Use start time as preferred time
    setFormData((prev) => ({
      ...prev,
      preferredTime: startTime24,
    }));
    
    // Clear errors
    if (errors.preferredTime) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors.preferredTime;
        return newErrors;
      });
    }
  };

  // Update preferredTime when time range changes (for backward compatibility)
  useEffect(() => {
    if (startHour && startMinute && startAmPm) {
      const startTime24 = convertTo24Hour(startHour, startMinute, startAmPm);
      setFormData((prev) => ({
        ...prev,
        preferredTime: startTime24,
      }));

      // Clear errors
      if (errors.preferredTime) {
        setErrors((prev) => {
          const newErrors = { ...prev };
          delete newErrors.preferredTime;
          return newErrors;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startHour, startMinute, startAmPm]);

  // Fetch next stage when job posting or candidate changes
  useEffect(() => {
    const fetchNext = async () => {
      if (!selectedJobPostingId) {
        setJobStages([]);
        setSelectedStageIndex(null);
        return;
      }

      setStageLoading(true);
      try {
        const response = await api.get(
          `/api/interview/next-stage?candidateId=${candidateId}&jobPostingId=${selectedJobPostingId}`
        );

        if (!response.success) {
          // No stages or error — clear selection
          setJobStages([]);
          setSelectedStageIndex(null);
        } else {
          const data = response.data;
          const stages = data?.interviewStages || [];
          setJobStages(stages);
          const nextIdx = typeof data?.nextStageIndex === 'number' ? data.nextStageIndex : (stages.length ? 0 : null);
          setSelectedStageIndex(nextIdx);
        }
      } catch (err) {
        console.error('Error fetching next stage:', err);
        setJobStages([]);
        setSelectedStageIndex(null);
      } finally {
        setStageLoading(false);
      }
    };

    fetchNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedJobPostingId, candidateId]);

  // Auto-select preselected stage once stages are loaded
  useEffect(() => {
    if (preselectedStage && jobStages.length > 0) {
      const stageIndex = jobStages.findIndex(stage => stage === preselectedStage);
      if (stageIndex !== -1) {
        setSelectedStageIndex(stageIndex);
      }
    }
  }, [preselectedStage, jobStages]);

  // Auto-update end time to 1 hour after start time when start time changes
  useEffect(() => {
    // Convert start time to 24-hour format
    let startHour24 = parseInt(startHour, 10);
    if (startAmPm === "PM" && startHour24 !== 12) {
      startHour24 += 12;
    } else if (startAmPm === "AM" && startHour24 === 12) {
      startHour24 = 0;
    }

    // Add 1 hour
    let endHour24 = startHour24 + 1;

    // Handle overflow past midnight
    if (endHour24 >= 24) {
      endHour24 = endHour24 - 24;
    }

    // Convert back to 12-hour format
    let newEndAmPm: "AM" | "PM" = endHour24 >= 12 ? "PM" : "AM";
    let newEndHour = endHour24 % 12;
    if (newEndHour === 0) newEndHour = 12;

    setEndHour(newEndHour.toString());
    setEndMinute(startMinute); // Keep same minute
    setEndAmPm(newEndAmPm);
  }, [startHour, startMinute, startAmPm]);



  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    if (!selectedJobPostingId) {
      newErrors.jobPosting = "Job posting is required";
    }

    if (selectedStageIndex === null || selectedStageIndex === undefined) {
      newErrors.stage = "Interview stage is required";
    }

    if (!formData.context.trim()) {
      newErrors.context = "Context/Message is required";
    }

    if (!formData.preferredDate) {
      newErrors.preferredDate = "Preferred date is required";
    }

    // Validate that selected date has available slots
    if (formData.preferredDate && availableSlots.length > 0) {
      const hasSlots = availableSlots.some((slot) => slot.startsWith(formData.preferredDate));
      if (!hasSlots) {
        newErrors.preferredDate = "No available slots on selected date. Please choose a different date.";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Calendar helper functions
  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const getDayAvailability = (day: number) => {
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    
    // Get all slots for this date
    let timesForDate = availableSlots
      .filter((slot) => slot.startsWith(dateStr))
      .map((slot) => {
        const parts = slot.split(" ");
        return parts[parts.length - 1]; // Get time part
      })
      .filter((v, i, a) => a.indexOf(v) === i); // Remove duplicates

    // Filter out times that are in the past (based on Asia/Calcutta timezone)
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    });

    const currentTimeInIST = formatter.format(now);
    const [currentDate, currentTime] = currentTimeInIST.split(', ');
    const [currentHour, currentMinute] = currentTime.split(':').map(Number);
    const currentMinutes = currentHour * 60 + currentMinute;

    // Filter out past times
    timesForDate = timesForDate.filter((timeSlot) => {
      // timeSlot is in HH:MM format
      const [slotHour, slotMinute] = timeSlot.split(":").map(Number);
      const slotMinutes = slotHour * 60 + slotMinute;

      // If this is today, filter out times that have already passed
      if (dateStr === currentDate) {
        return slotMinutes > currentMinutes; // Keep only future times
      }

      // For future dates, all times are valid (unless booked)
      return true;
    });

    // Filter out times that overlap with scheduled interviews
    const scheduledOnDate = scheduledInterviews.filter(
      (interview) => interview.preferred_date === dateStr
    );

    if (scheduledOnDate.length > 0) {
      timesForDate = timesForDate.filter((timeSlot) => {
        // timeSlot is in HH:MM format
        const [slotHour, slotMinute] = timeSlot.split(":").map(Number);
        const slotStartMinutes = slotHour * 60 + slotMinute;
        const slotEndMinutes = slotStartMinutes + 60; // Assuming 1-hour slots
        
        // Check if this time slot conflicts with any scheduled interview
        for (const scheduled of scheduledOnDate) {
          if (scheduled.start_time && scheduled.end_time) {
            const [existingHour, existingMinute] = scheduled.start_time.split(":").map(Number);
            const existingStartMinutes = existingHour * 60 + existingMinute;
            const [existingEndHour, existingEndMinute] = scheduled.end_time.split(":").map(Number);
            const existingEndMinutes = existingEndHour * 60 + existingEndMinute;
            
            // Check for overlap: (start1 < end2) AND (start2 < end1)
            if (slotStartMinutes < existingEndMinutes && existingStartMinutes < slotEndMinutes) {
              // This slot conflicts
              return false;
            }
          }
        }
        
        return true;
      });
    }

    // Date has availability if there are any time slots available after filtering
    const hasAvailability = timesForDate.length > 0;
    
    return { hasAvailability, dateStr };
  };

  const handleDateClick = (day: number) => {
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const { hasAvailability } = getDayAvailability(day);
    
    if (hasAvailability) {
      setFormData((prev) => ({ ...prev, preferredDate: dateStr }));
    }
  };

  const renderCalendar = () => {
    const daysInMonth = getDaysInMonth(currentMonth);
    const firstDay = getFirstDayOfMonth(currentMonth);
    const days = [];

    // Empty cells for days before month starts
    for (let i = 0; i < firstDay; i++) {
      days.push(
        <div key={`empty-${i}`} className="aspect-square" />
      );
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const { hasAvailability, dateStr } = getDayAvailability(day);
      const isSelected = formData.preferredDate === dateStr;
      const isToday = dateStr === new Date().toISOString().split("T")[0];

      let bgColor = "bg-white/5";
      let borderColor = "border-white/10";
      let textColor = "text-white/40";
      let cursorStyle = "cursor-not-allowed";

      if (hasAvailability) {
        bgColor = "bg-green-500/20";
        borderColor = "border-green-500/50";
        textColor = "text-green-400 font-semibold";
        cursorStyle = "cursor-pointer hover:bg-green-500/30";
      }

      if (isSelected) {
        bgColor = "bg-purple-600";
        borderColor = "border-purple-600";
        textColor = "text-white font-bold";
      }

      days.push(
        <button
          key={day}
          type="button"
          onClick={() => handleDateClick(day)}
          disabled={!hasAvailability}
          className={`aspect-square p-2 rounded-lg border ${bgColor} ${borderColor} ${textColor} ${cursorStyle} text-sm transition-colors`}
        >
          {day}
        </button>
      );
    }

    return days;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check if candidate has available slots first
    if (availableSlots.length === 0) {
      showSnackbar(
        "No interview slots available. This candidate hasn't set any interview availability yet. Please contact them directly to schedule an interview.",
        "error"
      );
      return;
    }

    if (!validateForm()) {
      showSnackbar("Please fill in all required fields", "error");
      return;
    }

    // Check if recruiter ID is available
    if (!recruiterId) {
      showSnackbar("Recruiter authentication required. Please log in again.", "error");
      return;
    }

    setIsLoading(true);

    try {
      const startTime24 = convertTo24Hour(startHour, startMinute, startAmPm);
      const endTime24 = convertTo24Hour(endHour, endMinute, endAmPm);

      // Get interview type from stage name
      const interviewType = jobStages[selectedStageIndex!] || "Interview";

      const response = await api.post("/api/recruiter/schedule-interview", {
        candidateId,
        candidateName,
        candidateEmail,
        recruiterId,
        interviewType,
        context: formData.context,
        preferredDate: formData.preferredDate,
        preferredTime: formData.preferredTime, // Keep for backward compatibility
        startTime: startTime24,
        endTime: endTime24,
        message: formData.message,
        jobPostingId: selectedJobPostingId,
        recruiterTimezone, // Send recruiter's timezone for correct calendar event creation
        override_stage_index: selectedStageIndex !== null && selectedStageIndex !== undefined ? selectedStageIndex : undefined,
      });

      if (!response.success) {
        // Check if it's a duplicate domain error
        if (response.isDuplicateDomain) {
          // Show the error message from backend which includes remaining days
          showSnackbar(
            response.error || "This candidate has already been sent an interview request by another recruiter from your organization.",
            "warning"
          );
          setIsLoading(false);
          return;
        }

        // Build error message with availability info if available
        let errorMessage = response.error || "Failed to schedule interview";
        
        // Add availability information to help recruiter
        if (response.availability) {
          errorMessage += ` | Full Availability: ${response.availability}`;
        } else if (response.availableTimesOnDay) {
          errorMessage += ` | Available on ${response.requestedDay}: ${response.availableTimesOnDay}`;
        } else if (response.nearestAvailableDay) {
          errorMessage += ` | Nearest available day: ${response.nearestAvailableDay}`;
        }
        
        // Show error with availability details
        showSnackbar(errorMessage, "error");
        
        // Also log availability for debugging
        if (response.availability) {
          console.log("Candidate Availability:", response.availability);
        }
        
        setIsLoading(false);
        return;
      }

      showSnackbar(`Interview request sent to ${candidateName}`, "success");

      // Trigger success callback to refresh parent component data
      if (onSuccess) {
        onSuccess();
      }

      handleClose();
    } catch (err: any) {
      console.error("Error scheduling interview:", err);
      const errorMessage = err instanceof TypeError && err.message.includes("fetch")
        ? "Network error. Please check your connection and try again."
        : err.message || "Failed to schedule interview. Please try again.";
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setFormData({
      context: missionTitle || "",
      preferredDate: "",
      preferredTime: "",
      message: "",
    });
    setSelectedJobPostingId("");
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={handleClose}
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-3xl bg-[#1C1C1E] border border-[#6A0DAD]/30 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-[#6A0DAD]/30">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA] flex items-center justify-center">
                <Calendar className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">Schedule Interview</h2>
                <p className="text-sm text-white/60">with {candidateName}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5 text-white/70" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)] custom-scroll">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Job Posting Selection */}
              <JobPostingSelector
                value={selectedJobPostingId}
                onChange={(postingId) => {
                  setSelectedJobPostingId(postingId);
                  // Clear error when job posting is selected
                  if (errors.jobPosting) {
                    setErrors((prev) => {
                      const newErrors = { ...prev };
                      delete newErrors.jobPosting;
                      return newErrors;
                    });
                  }
                }}
                error={errors.jobPosting}
                required={true}
                label="Job Posting"
                placeholder="Select the job posting for this interview"
              />

              {/* Stage Selection (auto-populated from job posting) */}
              <div>
                <label className="block text-sm font-medium text-white/80 mb-2">
                  Interview Stage <span className="text-red-400">*</span>
                </label>
                {stageLoading ? (
                  <div className="text-sm text-gray-400">Loading stages...</div>
                ) : jobStages && jobStages.length > 0 ? (
                  <>
                    <select
                      value={selectedStageIndex ?? ''}
                      onChange={(e) => setSelectedStageIndex(Number(e.target.value))}
                      className={`w-full px-4 py-3 rounded-xl bg-white/5 border ${
                        errors.stage ? "border-red-500" : "border-white/10"
                      } text-white focus:outline-none focus:ring-2 focus:ring-purple-600`}
                    >
                      {jobStages.map((s, idx) => (
                        <option key={idx} value={idx} className="bg-[#1a0b2e]">
                          {`${idx + 1}. ${s}`}
                        </option>
                      ))}
                    </select>
                    {errors.stage && (
                      <p className="mt-1 text-sm text-red-400">{errors.stage}</p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-sm text-gray-400 mb-1">No stages configured for this job.</div>
                    <p className="text-xs text-yellow-400">Please add interview stages to the job posting first.</p>
                  </>
                )}
              </div>

              {/* Context / Message */}
              <div>
                <label className="block text-sm font-medium text-white/80 mb-2">
                  Context / Message <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={formData.context}
                  onChange={handleInputChange("context")}
                  placeholder="Enter interview context or mission title..."
                  rows={3}
                  className={`w-full px-4 py-3 rounded-xl bg-white/5 border ${
                    errors.context ? "border-red-500" : "border-white/10"
                  } text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none`}
                />
                {errors.context && (
                  <p className="mt-1 text-sm text-red-400">{errors.context}</p>
                )}
              </div>

              {/* Date and Time Range Selection */}
              <div className="space-y-4">
                {/* Loading Slots */}
                {isFetchingSlots && (
                  <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                    <p className="text-sm text-blue-400">Loading candidate availability...</p>
                  </div>
                )}

                {/* No Available Slots Message */}
                {!isFetchingSlots && availableSlots.length === 0 && (
                  <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                    <p className="text-sm text-yellow-400 font-medium mb-2">No interview slots available</p>
                    <p className="text-xs text-yellow-300/80">Sorry, this candidate hasn't set any interview availability yet. Please try contacting them directly to schedule an interview.</p>
                  </div>
                )}

                {/* Calendar Section */}
                {!isFetchingSlots && availableSlots.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-white/80 mb-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Interview Date <span className="text-red-400">*</span>
                    </div>
                  </label>

                  {/* Legend */}
                  <div className="mb-4 grid grid-cols-2 gap-4 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-green-500/20 border border-green-500/50 rounded"></div>
                      <span className="text-green-400">Available</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-white/5 border border-white/10 rounded"></div>
                      <span className="text-white/40">No Available Slots</span>
                    </div>
                  </div>

                  {/* Calendar */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    {/* Month Navigation */}
                    <div className="flex items-center justify-between mb-4">
                      <button
                        type="button"
                        onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4 text-gray-400" />
                      </button>
                      <h3 className="text-white font-semibold text-center flex-1">
                        {currentMonth.toLocaleDateString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                      >
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </button>
                    </div>

                    {/* Day Headers */}
                    <div className="grid grid-cols-7 gap-2 mb-2">
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                        <div key={day} className="aspect-square flex items-center justify-center text-xs font-semibold text-white/60">
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-2">
                      {renderCalendar()}
                    </div>
                  </div>
                  {errors.preferredDate && (
                    <p className="mt-2 text-sm text-red-400">{errors.preferredDate}</p>
                  )}
                </div>
                )}

                {/* Time Range Selection */}
                {!isFetchingSlots && availableSlots.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-white/80 mb-2">
                    Time Range <span className="text-red-400">*</span>
                  </label>
                  {/* Timezone indicator */}
                  <div className="flex items-center gap-2 mb-2 text-xs text-white/50">
                    <Globe className="w-3 h-3" />
                    <span>Times in {recruiterTimezone.replace(/_/g, " ")}</span>
                  </div>

                  {/* Available times for selected date */}
                  {formData.preferredDate && availableTimesForDate.length > 0 && (
                    <div className="mb-3 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                      <p className="text-xs text-green-400 font-medium mb-2">Available times for this date:</p>
                      <div className="flex flex-wrap gap-2">
                        {availableTimesForDate.map((time) => (
                          <span key={time} className="px-2 py-1 bg-green-500/20 border border-green-500/50 rounded text-xs text-green-300 font-mono">
                            {time}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-4">
                    {/* Start Time */}
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-16">
                        <span className="text-xs text-white/60 font-medium">From</span>
                      </div>
                      <div className="flex items-center gap-2 flex-1">
                        <select
                          value={startHour}
                          onChange={(e) => setStartHour(e.target.value)}
                          className="flex-1 px-3 py-2.5 rounded-lg bg-[#0D0D0D] border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600 transition-all"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                            <option key={h} value={h} className="bg-[#1a0b2e]">
                              {h}
                            </option>
                          ))}
                        </select>
                        <span className="text-white/60 font-semibold">:</span>
                        <select
                          value={startMinute}
                          onChange={(e) => setStartMinute(e.target.value)}
                          className="flex-1 px-3 py-2.5 rounded-lg bg-[#0D0D0D] border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600 transition-all"
                        >
                          {["00", "15", "30", "45"].map((m) => (
                            <option key={m} value={m} className="bg-[#1a0b2e]">
                              {m}
                            </option>
                          ))}
                        </select>
                        <select
                          value={startAmPm}
                          onChange={(e) => setStartAmPm(e.target.value as "AM" | "PM")}
                          className="flex-1 px-3 py-2.5 rounded-lg bg-[#0D0D0D] border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600 transition-all"
                        >
                          <option value="AM" className="bg-[#1a0b2e]">AM</option>
                          <option value="PM" className="bg-[#1a0b2e]">PM</option>
                        </select>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-16"></div>
                      <div className="flex-1 h-px bg-white/10"></div>
                    </div>

                    {/* End Time */}
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-16">
                        <span className="text-xs text-white/60 font-medium">To</span>
                      </div>
                      <div className="flex items-center gap-2 flex-1">
                        <select
                          value={endHour}
                          onChange={(e) => setEndHour(e.target.value)}
                          className="flex-1 px-3 py-2.5 rounded-lg bg-[#0D0D0D] border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600 transition-all"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                            <option key={h} value={h} className="bg-[#1a0b2e]">
                              {h}
                            </option>
                          ))}
                        </select>
                        <span className="text-white/60 font-semibold">:</span>
                        <select
                          value={endMinute}
                          onChange={(e) => setEndMinute(e.target.value)}
                          className="flex-1 px-3 py-2.5 rounded-lg bg-[#0D0D0D] border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600 transition-all"
                        >
                          {["00", "15", "30", "45"].map((m) => (
                            <option key={m} value={m} className="bg-[#1a0b2e]">
                              {m}
                            </option>
                          ))}
                        </select>
                        <select
                          value={endAmPm}
                          onChange={(e) => setEndAmPm(e.target.value as "AM" | "PM")}
                          className="flex-1 px-3 py-2.5 rounded-lg bg-[#0D0D0D] border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600 transition-all"
                        >
                          <option value="AM" className="bg-[#1a0b2e]">AM</option>
                          <option value="PM" className="bg-[#1a0b2e]">PM</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  {errors.preferredTime && (
                    <p className="mt-1 text-sm text-red-400">{errors.preferredTime}</p>
                  )}
                </div>
                )}
              </div>

              {/* Additional Message */}
              <div>
                <label className="block text-sm font-medium text-white/80 mb-2">
                  Additional Message (Optional)
                </label>
                <textarea
                  value={formData.message}
                  onChange={handleInputChange("message")}
                  placeholder="Add any additional notes or instructions..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              {/* Submit Button */}
              <div className="flex items-center justify-end space-x-4 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-6 py-3 rounded-xl font-medium text-white/70 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <GradientButton
                  type="submit"
                  disabled={isLoading}
                  className="px-6"
                >
                  {isLoading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      <span>Send Interview Request</span>
                    </>
                  )}
                </GradientButton>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

