import React, { useState, useEffect, useRef } from 'react'; // <-- Import useRef
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Timer } from "lucide-react";

// Helper to format seconds into MM:SS
const formatTime = (seconds: number) => {
  if (seconds < 0) seconds = 0;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
};

export type TimerMode = 'POMODORO' | 'SHORT_BREAK' | 'LONG_BREAK';

export const MODE_TIMES: Record<TimerMode, number> = {
  POMODORO: 25 * 60,   // 25 minutes
  // POMODORO: 10, // <-- Make sure to change this back after testing!
  SHORT_BREAK: 5 * 60,    // 5 minutes
  LONG_BREAK: 15 * 60,   // 15 minutes
};

// --- Define the props our component will now receive ---
interface PomodoroTimerProps {
  mode: TimerMode;
  endTime: string | null; // ISO timestamp
  isRunning: boolean;
  onStart: () => void;
  // onPause: () => void; // <-- 1. REMOVED onPause
  onSetMode: (mode: TimerMode) => void;
  onCycle: () => void;
}

export const PomodoroTimer = ({
  mode,
  endTime,
  isRunning,
  onStart,
  // onPause, // <-- 2. REMOVED onPause
  onSetMode,
  onCycle,
}: PomodoroTimerProps) => {

  const [timeLeft, setTimeLeft] = useState(MODE_TIMES[mode]);
  
  // --- 3. Use a ref for the cycle lock instead of state ---
  const isCycling = useRef(false);

  useEffect(() => {
    // When the mode changes from the server, reset the 'isCycling' lock
    isCycling.current = false; 

    const interval = setInterval(() => {
      if (isRunning && endTime) {
        // Calculate remaining time
        const end = new Date(endTime).getTime();
        const now = new Date().getTime();
        const remaining = Math.round((end - now) / 1000);
        
        if (remaining <= 0) {
          setTimeLeft(0);
          
          // --- 4. Check the ref lock ---
          if (!isCycling.current) {
            console.log('Timer finished! Calling onCycle...');
            isCycling.current = true; // Set lock to prevent multiple calls
            onCycle(); // Call the function passed from Rooms.tsx
          }
        } else {
          setTimeLeft(remaining);
        }
      } else {
        // If not running, just show the mode's default time
        setTimeLeft(MODE_TIMES[mode]);
      }
    }, 500); // Check every half-second for accuracy

    // Clear interval on cleanup
    return () => clearInterval(interval);
  }, [isRunning, endTime, mode, onCycle]); // <-- 5. Removed isCycling from dependencies

  const getModeLabel = (mode: TimerMode) => {
    if (mode === 'POMODORO') return 'Focus Session';
    if (mode === 'SHORT_BREAK') return 'Short Break';
    if (mode === 'LONG_BREAK') return 'Long Break';
    return 'Pomodoro';
  }

  return (
    <Card className="p-8 text-center bg-gradient-to-br from-primary/5 to-accent/5 border-0">
      <div className="space-y-4">
        
        {/* Mode Buttons (unchanged, but now 'disabled' is more important) */}
        <div className="flex gap-2 justify-center">
          <Button 
            variant={mode === 'POMODORO' ? "default" : "outline"} 
            className={mode === 'POMODORO' ? "bg-gradient-primary" : ""}
            onClick={() => onSetMode('POMODORO')}
            size="sm"
            disabled={isRunning}
          >
            Pomodoro
          </Button>
          <Button 
            variant={mode === 'SHORT_BREAK' ? "default" : "outline"}
            className={mode === 'SHORT_BREAK' ? "bg-gradient-primary" : ""}
            onClick={() => onSetMode('SHORT_BREAK')} 
            size="sm"
            disabled={isRunning}
          >
            Short Break
          </Button>
          <Button 
            variant={mode === 'LONG_BREAK' ? "default" : "outline"}
            className={mode === 'LONG_BREAK' ? "bg-gradient-primary" : ""} 
            onClick={() => onSetMode('LONG_BREAK')} 
            size="sm"
            disabled={isRunning}
          >
            Long Break
          </Button>
        </div>

        {/* Timer Display (unchanged) */}
        <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Timer className="w-4 h-4" />
          {getModeLabel(mode)}
        </div>
        <div className="text-7xl font-bold bg-gradient-primary bg-clip-text text-transparent">
          {formatTime(timeLeft)}
        </div>

        {/* --- 6. UPDATED Action Buttons --- */}
        <div className="flex gap-2 justify-center">
          <Button 
            onClick={onStart} // No longer checks for isRunning, just calls onStart
            className="bg-gradient-primary w-24"
            disabled={isRunning} // Disabled if timer is already running
          >
            Start
          </Button>
          <Button 
            variant="outline" 
            onClick={() => onSetMode(mode)} // "Reset" button
            disabled={isRunning} // Also disabled if running
          >
            Reset
          </Button>
        </div>
      </div>
    </Card>
  );
};