"use client";

import { useState, useEffect } from "react";
import { Calendar, X, Globe, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/utils/apiClient";

interface RescheduleInterviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  interviewId: string;
  candidateId: string;
  currentDate: string;
  currentTime: string;
  startTime?: string;
  endTime?: string;
  interviewType: string;
}

export default function RescheduleInterviewModal({
  isOpen,
  onClose,
  onSuccess,
  interviewId,
  candidateId,
  currentDate,
  currentTime,
  startTime: initialStartTime,
  endTime: initialEndTime,
  interviewType,
}: RescheduleInterviewModalProps) {
  const [preferredDate, setPreferredDate] = useState(currentDate);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingSlots, setIsFetchingSlots] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [availableTimesForDate, setAvailableTimesForDate] = useState<string[]>([]);
  const [scheduledDates, setScheduledDates] = useState<string[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Parse initial times or set defaults
  const parseTime12 = (time24: string): { hour: string; minute: string; ampm: "AM" | "PM" } => {
    if (!time24) return { hour: "9", minute: "00", ampm: "AM" };
    const [hours, minutes] = time24.split(":");
    const hour = parseInt(hours, 10);
    const ampmValue: "AM" | "PM" = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return {
      hour: hour12.toString(),
      minute: minutes || "00",
      ampm: ampmValue,
    };
  };

  const initialStart = parseTime12(initialStartTime || currentTime || "09:00");
  const initialEnd = parseTime12(initialEndTime || currentTime || "10:00");

  const [startHour, setStartHour] = useState<string>(initialStart.hour);
  const [startMinute, setStartMinute] = useState<string>(initialStart.minute);
  const [startAmPm, setStartAmPm] = useState<"AM" | "PM">(initialStart.ampm);
  const [endHour, setEndHour] = useState<string>(initialEnd.hour);
  const [endMinute, setEndMinute] = useState<string>(initialEnd.minute);
  const [endAmPm, setEndAmPm] = useState<"AM" | "PM">(initialEnd.ampm);

  const recruiterTimezone = typeof Intl !== "undefined"
    ? Intl.DateTimeFormat().resolvedOptions().timeZone
    : "UTC";

  // Fetch available slots and scheduled interviews on component mount
  useEffect(() => {
    if (isOpen && candidateId) {
      fetchAvailableSlotsAndInterviews();
    }
  }, [isOpen, candidateId]);

  // Auto-select first available date when slots are loaded
  useEffect(() => {
    if (availableSlots.length > 0) {
      // Get first available date from slots
      const firstSlot = availableSlots[0];
      const firstDate = firstSlot.split(" ")[0]; // Extract date from "YYYY-MM-DD HH:MM"
      
      // Only update if current preferredDate is not in available slots
      const currentHasSlots = availableSlots.some(slot => slot.startsWith(preferredDate));
      if (!currentHasSlots && firstDate) {
        setPreferredDate(firstDate);
      }
    }
  }, [availableSlots]);

  // Update available times when date changes
  useEffect(() => {
    if (preferredDate && availableSlots.length > 0) {
      let timesForDate = availableSlots
        .filter((slot) => slot.startsWith(preferredDate))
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
        if (preferredDate === currentDate) {
          return slotMinutes > currentMinutes; // Keep only future times
        }

        // For future dates, all times are valid
        return true;
      });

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
  }, [preferredDate, availableSlots]);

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

      // Fetch recruiter's interview requests and filter for this candidate
      try {
        const interviewsResponse = await api.get(
          `/api/recruiter/interview-requests`
        );

        if (interviewsResponse?.success) {
          const interviews = (interviewsResponse as any)?.interviewRequests || interviewsResponse?.data?.interviewRequests;
          if (interviews && Array.isArray(interviews)) {
            // Filter for this candidate's interviews only
            const candidateInterviews = interviews.filter(
              (interview: any) => interview.candidate_id === candidateId
            );
            
            const scheduled = candidateInterviews
              .filter((interview: any) => 
                interview.interview_status === "scheduled" || 
                interview.interview_status === "accepted"
              )
              .map((interview: any) => interview.preferred_date);
            setScheduledDates(scheduled);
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

  if (!isOpen) return null;

  const convertTo24Hour = (hour: string, minute: string, ampm: "AM" | "PM"): string => {
    let hour24 = parseInt(hour, 10);
    if (ampm === "PM" && hour24 !== 12) {
      hour24 += 12;
    } else if (ampm === "AM" && hour24 === 12) {
      hour24 = 0;
    }
    return `${hour24.toString().padStart(2, "0")}:${minute}`;
  };

  const getErrorMessage = (err: any, fallback: string): string => {
    if (typeof err === "string") return err;
    if (err?.error && typeof err.error === "string") return err.error;
    if (err?.error?.message && typeof err.error.message === "string") return err.error.message;
    if (err?.message && typeof err.message === "string") return err.message;
    return fallback;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (!preferredDate) {
        setError("Please select a date");
        setIsLoading(false);
        return;
      }

      // Verify the selected date has available slots
      const hasSlots = availableSlots.some(slot => slot.startsWith(preferredDate));
      if (!hasSlots) {
        setError(`No available slots on ${preferredDate}. Please select an available date.`);
        setIsLoading(false);
        return;
      }

      const startTime24 = convertTo24Hour(startHour, startMinute, startAmPm);
      const endTime24 = convertTo24Hour(endHour, endMinute, endAmPm);

      if (endTime24 <= startTime24) {
        setError("End time must be after start time");
        setIsLoading(false);
        return;
      }

      const response = await api.put(
        `/api/recruiter/interview/${interviewId}/reschedule`,
        {
          preferredDate,
          startTime: startTime24,
          endTime: endTime24,
          candidateId,
        }
      );

      if (!response?.success) {
        const errorMsg =
          (typeof response?.error === "string"
            ? response.error
            : (response?.error as any)?.message) ||
          "Failed to reschedule interview";
        setError(errorMsg);
        setIsLoading(false);
        return;
      }

      onSuccess();
    } catch (err: any) {
      console.error("Error rescheduling interview:", err);
      setError(getErrorMessage(err, "Failed to reschedule interview. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  // Calendar generation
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

      // For future dates, all times are valid
      return true;
    });

    // Date has availability if there are any times available after filtering
    const hasAvailability = timesForDate.length > 0;
    
    return { hasAvailability, dateStr };
  };

  const handleDateClick = (day: number) => {
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const { hasAvailability } = getDayAvailability(day);
    
    if (hasAvailability) {
      setPreferredDate(dateStr);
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
      const isSelected = preferredDate === dateStr;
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

  const monthYear = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl p-6 w-full max-w-2xl mx-4 shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Reschedule Interview</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Interview Info */}
        <div className="mb-6 p-4 bg-white/5 rounded-lg border border-white/10">
          <p className="text-sm text-gray-400 mb-2">Interview Type</p>
          <p className="text-white font-medium">{interviewType}</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Loading Slots */}
          {isFetchingSlots && (
            <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <p className="text-sm text-blue-400">Loading candidate availability...</p>
            </div>
          )}

          {/* Calendar Section */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Interview Date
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
                <h3 className="text-white font-semibold text-center flex-1">{monthYear}</h3>
                <button
                  type="button"
                  onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-2 mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div key={day} className="text-center text-xs text-white/50 font-semibold">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Days */}
              <div className="grid grid-cols-7 gap-2">
                {renderCalendar()}
              </div>
            </div>
          </div>

          {/* Time Range Selection */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Time Range
            </label>
            {/* Timezone indicator */}
            <div className="flex items-center gap-2 mb-3 text-xs text-white/50">
              <Globe className="w-3 h-3" />
              <span>Times in {recruiterTimezone.replace(/_/g, " ")}</span>
            </div>
            {/* Available Times Info */}
            {preferredDate && availableTimesForDate.length > 0 && (
              <div className="mb-3 p-2 bg-green-500/10 border border-green-500/20 rounded">
                <p className="text-xs text-green-400">
                  Available times: {availableTimesForDate.map(t => {
                    const [h, m] = t.split(":");
                    const hour = parseInt(h);
                    const ampm = hour >= 12 ? "PM" : "AM";
                    const hour12 = hour % 12 || 12;
                    return `${hour12}:${m} ${ampm}`;
                  }).join(", ")}
                </p>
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
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  Rescheduling...
                </>
              ) : (
                "Reschedule"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
