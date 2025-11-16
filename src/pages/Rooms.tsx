import { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Send, Loader2 } from "lucide-react";
import { PomodoroTimer, TimerMode, MODE_TIMES } from "@/components/PomodoroTimer";
import { supabase } from "@/lib/supabaseClient";
import { RealtimeChannel } from "@supabase/supabase-js";
import { useProfile } from "@/contexts/ProfileContext";

// Full Room type matching our database
type Room = {
  id: number;
  name: string;
  subject: string;
  is_live: boolean;
  current_mode: TimerMode;
  end_time: string | null;
  is_running: boolean;
  pomodoro_cycle: number; // Make sure your type includes this
};

// --- NEW: Type for presence state ---
type UserPresence = {
  name: string;
  mood: string;
  task: string;
};

const MOODS = ["😊", "�", "🎯", "💪", "🧘", "🔥"];

// --- 1. NEW: Helper function to determine the room's status message and style ---
const getBrowserRoomStatus = (room: Room): { text: string; badgeClass: string } => {
  if (!room.is_live) {
    return { text: "Offline", badgeClass: "bg-muted text-muted-foreground" };
  }
  if (room.current_mode === 'SHORT_BREAK' || room.current_mode === 'LONG_BREAK') {
    return { text: "On Break", badgeClass: "bg-accent/20 text-accent-foreground" };
  }
  // If we're here, is_live is true and it's a POMODORO (running or paused)
  return { text: "Live", badgeClass: "bg-gradient-primary" };
};

const Rooms = () => {
  const { user, profile } = useProfile();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [currentTask, setCurrentTask] = useState("");
  const [inRoom, setInRoom] = useState(false);
  const [chatMessage, setChatMessage] = useState("");

  const [liveRoomData, setLiveRoomData] = useState<Room | null>(null);
  
  const [userCount, setUserCount] = useState(0);
  
  const [presentUsers, setPresentUsers] = useState<UserPresence[]>([]);
  
  const channelRef = useRef<RealtimeChannel | null>(null);

  // --- Fetch rooms (We need to select the new pomodoro_cycle column) ---
  useEffect(() => {
    const getRooms = async () => {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("rooms")
        .select("id, name, subject, is_live, current_mode, end_time, is_running, pomodoro_cycle"); // <-- Added pomodoro_cycle

      if (error) {
        console.error("Error fetching rooms:", error);
      } else if (data) {
        setRooms(data as Room[]);
      }
      setIsLoading(false);
    };

    getRooms();
  }, []);

  // --- This is the REAL-TIME part (now with Presence) ---
  // Subscribe to room changes when we "join"
  useEffect(() => {
    if (!inRoom || !selectedRoom || !profile || !user) {
      return;
    }

    // Set the initial live data
    setLiveRoomData(selectedRoom);

    // Create a Supabase channel for the specific room
    const channel = supabase.channel(`room:${selectedRoom.id}`);

    // --- UPDATED: Add a 'presence' listener that gets user list ---
    channel.on(
      'presence',
      { event: 'sync' },
      () => {
        const presenceState = channel.presenceState();
        const users: UserPresence[] = [];
        
        for (const id in presenceState) {
          // Filter out the current user so we don't see ourselves
          if (id !== user.id) {
            // The state can be an array of presences (if user is logged in multiple times)
            // We just take the first one
            const pres = presenceState[id][0] as unknown as UserPresence;
            if(pres) {
              users.push(pres);
            }
          }
        }
        
        setPresentUsers(users); // Set the list of *other* users
        setUserCount(Object.keys(presenceState).length); // Set the *total* count
      }
    );

    // --- This is our existing timer listener ---
    channel.on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${selectedRoom.id}` // Only listen for changes to *this* room
        },
        (payload) => {
          console.log('Realtime: Room data updated!', payload.new);
          // When we get an update, set our live state
          setLiveRoomData(payload.new as Room);
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // --- UPDATED: Track our name from profile ---
          // We'll track our mood and task, just like the concept doc!
          await channel.track({ 
            name: profile.name || 'Anonymous',
            mood: selectedMood,
            task: currentTask
          });
          console.log('Presence: Tracked user');
        }
      });

    // Store the channel in a ref so we can unsubscribe
    channelRef.current = channel;

    // Cleanup function: Unsubscribe when we leave the room
    return () => {
      if (channelRef.current) {
        // --- UPDATED: Announce we are "leaving" ---
        channelRef.current.untrack();
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [inRoom, selectedRoom, currentTask, selectedMood, profile, user]); // Add dependencies

  const joinRoom = () => {
    if (selectedMood && currentTask && selectedRoom) {
      setInRoom(true);
    }
  };

  const leaveRoom = () => {
    setInRoom(false);
    setSelectedRoom(null);
    setCurrentTask("");
    setSelectedMood(null);
    setLiveRoomData(null); // Clear live data
    setUserCount(0); // Reset user count
    setPresentUsers([]); // Clear the user list
    // The useEffect cleanup will handle unsubscribing and untracking
  };

  // --- These are the functions we pass to the timer component ---
  
  const handleTimerStart = async () => {
    if (!liveRoomData) return;

    // Calculate the end time
    const now = new Date();
    const endTime = new Date(now.getTime() + MODE_TIMES[liveRoomData.current_mode] * 1000);

    // Send the update to Supabase
    await supabase
      .from('rooms')
      .update({ 
        is_running: true,
        end_time: endTime.toISOString() // '2025-11-15T....Z'
      })
      .eq('id', liveRoomData.id);
    
    // Note: We don't call setLiveRoomData here.
    // The database will update, send a broadcast, and our subscription
    // will pick it up and update the state automatically.
  };

  const handleTimerPause = async () => {
    if (!liveRoomData) return;
    await supabase
      .from('rooms')
      .update({ is_running: false }) // Pausing just sets running to false
      .eq('id', liveRoomData.id);
  };

  const handleTimerSetMode = async (mode: TimerMode) => {
    if (!liveRoomData) return;
    await supabase
      .from('rooms')
      .update({
        current_mode: mode,
        is_running: false,
        end_time: null // Reset end_time
      })
      .eq('id', liveRoomData.id);
  };

  // --- 1. NEW: Add the function to call our Edge Function ---
  const handleTimerCycle = async () => {
    if (!liveRoomData) return;
    
    console.log(`Timer for room ${liveRoomData.id} finished. Invoking cycle function...`);
    try {
      const { data, error } = await supabase.functions.invoke('cycle-timer', {
        body: { roomId: liveRoomData.id },
      });
      if (error) throw error;
      console.log('Cycle function response:', data);
    } catch (error) {
      console.error('Error invoking cycle-timer:', error);
    }
  };

  // --- This is the main "in-room" view ---
  if (inRoom && selectedRoom && liveRoomData) {
    return (
      <div className="space-y-6 animate-slide-up">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{liveRoomData.name}</h1>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="secondary">{liveRoomData.subject}</Badge>
              <span className="text-muted-foreground flex items-center gap-1">
                <Users className="w-4 h-4" />
                {userCount} studying 
              </span>
            </div>
          </div>
          <Button variant="outline" onClick={leaveRoom}>
            Leave Room
          </Button>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            
            {/* --- 2. UPDATED: Pass the new onCycle prop down --- */}
            <PomodoroTimer
              mode={liveRoomData.current_mode}
              endTime={liveRoomData.end_time}
              isRunning={liveRoomData.is_running}
              onStart={handleTimerStart}
              // onPause={handleTimerPause} // <-- DELETE THIS LINE
              onSetMode={handleTimerSetMode}
              onCycle={handleTimerCycle}
            />
            {/* ... (Rest of the "in-room" UI is the same) ... */}
            <Card className="p-6">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <span className="text-2xl">{selectedMood}</span>
                Your Current Task
              </h3>
              <p className="text-lg font-medium mb-4">{currentTask}</p>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">AI-generated subtasks:</p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="rounded" />
                    <span>Review chapter concepts</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="rounded" />
                    <span>Practice 5 problems</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="rounded" />
                    <span>Take notes on key formulas</span>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-semibold mb-4">What Others Are Working On</h3>
              <div className="space-y-3">
                {presentUsers.length > 0 ? (
                  presentUsers.map((goal, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                      <span className="text-2xl">{goal.mood}</span>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{goal.name}</p>
                        <p className="text-sm text-muted-foreground">{goal.task}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    You're the first one here!
                  </p>
                )}
              </div>
            </Card>
          </div>

          {/* Chat Sidebar */}
          <div className="lg:col-span-1">
            <Card className="p-6 h-[600px] flex flex-col">
              <h3 className="font-semibold mb-4">Room Chat</h3>
              <div className="flex-1 space-y-3 overflow-y-auto mb-4">
                <div className="text-sm">
                  <span className="font-medium">Alex:</span>
                  <span className="text-muted-foreground ml-2">Good luck everyone! 🎯</span>
                </div>
                <div className="text-sm">
                  <span className="font-medium">Sam:</span>
                  <span className="text-muted-foreground ml-2">Let's focus! 💪</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Input 
                  placeholder="Type a message..." 
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                />
                <Button size="icon" className="bg-gradient-primary">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // --- This is the "Join Room" modal view ---
  if (selectedRoom) {
    return (
      <div className="space-y-6 animate-slide-up">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-2">Join {selectedRoom.name}</h1>
          <p className="text-muted-foreground">
            Set your task and mood to get started.
          </p>
        </div>
        <Card className="p-6 max-w-2xl mx-auto">
          {/* ... (This UI is the same) ... */}
          <div className="space-y-6">
            <div>
              <label className="text-sm font-medium mb-3 block">How are you feeling?</label>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    onClick={() => setSelectedMood(mood)}
                    className={`text-4xl p-3 rounded-xl transition-all hover:scale-110 ${
                      selectedMood === mood ? "bg-primary/20 scale-110" : "bg-muted/50"
                    }`}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">What task will you work on?</label>
              <Input
                placeholder="E.g., Study calculus chapter 3"
                value={currentTask}
                onChange={(e) => setCurrentTask(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <Button 
                className="flex-1 bg-gradient-primary"
                onClick={joinRoom}
                disabled={!selectedMood || !currentTask}
              >
                Join Room
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setSelectedRoom(null)} // Go back to room list
              >
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // --- This is the default "Room Browser" view ---
return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-3xl font-bold mb-2">Focus Rooms</h1>
        <p className="text-muted-foreground">
          Join a virtual study room and focus together with other students
        </p>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All Rooms</TabsTrigger>
          <TabsTrigger value="math">Math</TabsTrigger>
          <TabsTrigger value="science">Science</TabsTrigger>
          <TabsTrigger value="cs">Computer Science</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : (
            // --- 2. UPDATED Room Card Layout ---
            <div className="grid md:grid-cols-2 gap-4">
              {rooms.map((room) => {
                const status = getBrowserRoomStatus(room); // Get the status object
                return (
                  <Card 
                    key={room.id} 
                    className="p-6 hover:shadow-hover transition-all cursor-pointer" 
                    onClick={() => setSelectedRoom(room)}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-semibold text-lg mb-1">{room.name}</h3>
                        <Badge variant="secondary">{room.subject}</Badge>
                      </div>
                      {/* This badge now shows the new dynamic status */}
                      <Badge className={status.badgeClass}>
                        {status.text === "Live" && (
                          <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse-soft mr-1.5" />
                        )}
                        {status.text}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      {/* I removed the "Users studying" text from here
                          since it was confusing and not live.
                          We can add a user count here later if we
                          implement a count aggregate in Supabase. */}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Rooms;