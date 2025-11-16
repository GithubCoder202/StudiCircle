import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Calendar, Sparkles } from "lucide-react";
import { useProfile } from "@/contexts/ProfileContext"; // <-- 1. Import our hook

// Define a type for our task
type Task = {
  id: number;
  title: string;
  priority: "high" | "medium" | "low";
  dueDate: string;
  category: string;
  completed: boolean;
};

// We'll use the sample tasks as the *initial* state
const SAMPLE_TASKS: Task[] = [
  { id: 1, title: "Complete calculus homework", priority: "high", dueDate: "2025-11-20", category: "Math", completed: false },
  { id: 2, title: "Read history chapter 5", priority: "medium", dueDate: "2025-11-22", category: "History", completed: false },
  { id: 3, title: "Chemistry lab report", priority: "high", dueDate: "2025-11-18", category: "Science", completed: false },
  { id: 4, title: "Practice coding exercises", priority: "low", dueDate: "2025-11-25", category: "CS", completed: true },
];

// Helper function to get a date string (YYYY-MM-DD)
const getDateString = (date: Date) => {
  return date.toISOString().split("T")[0];
};

const getTodayDateString = () => {
  return getDateString(new Date());
};

// --- Helper function to add days to a date ---
const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

interface TasksProps {
  classes: string[];
}

const Tasks = () => {
  // --- 3. Get profile data from the context ---
  const { profile } = useProfile();
  // We can create a 'classes' variable that's guaranteed to be an array
  const classes = profile?.classes || [];

  // --- AI Planner State ---
  const [showAiPlanner, setShowAiPlanner] = useState(false);
  const [subject, setSubject] = useState("");
  const [deadline, setDeadline] = useState("");
  const [aiPlanCategory, setAiPlanCategory] = useState("General");
  const [generatedPlan, setGeneratedPlan] = useState(false);
  // --- This state will hold our "AI-generated" tasks ---
  const [generatedTasksList, setGeneratedTasksList] = useState<Omit<Task, "id" | "completed">[]>([]);


  // --- Core Task Management State ---
  const [tasks, setTasks] = useState<Task[]>(SAMPLE_TASKS);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  
  // --- New Task Form State ---
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<Task["priority"]>("medium");
  const [newTaskDueDate, setNewTaskDueDate] = useState(getTodayDateString());
  const [newTaskCategory, setNewTaskCategory] = useState("");

  // --- This is our "mock" AI ---
  const generatePlan = () => {
    if (!subject || !deadline || !aiPlanCategory) return;

    const today = new Date();
    const endDate = new Date(deadline);
    // Ensure deadline is in the future
    if (endDate <= today) return; 

    const diffTime = Math.abs(endDate.getTime() - today.getTime());
    const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24))); // Ensure at least 1 day

    // Define the steps for the plan
    const planSteps = [
      `Review notes for ${subject}`,
      `Complete practice problems for ${subject}`,
      `Identify weak areas in ${subject}`,
      `Create summary/flashcards for ${subject}`,
      `Do a final review for ${subject}`,
    ];

    // Calculate how to spread the tasks out
    const stepIncrement = Math.max(1, Math.floor(diffDays / planSteps.length));
    let dayOffset = 0;

    const newGeneratedTasks: Omit<Task, "id" | "completed">[] = planSteps.map((title) => {
      dayOffset += stepIncrement;
      // Clamp the due date to not go past the deadline
      const taskDate = addDays(today, dayOffset);
      const dueDate = taskDate > endDate ? getDateString(endDate) : getDateString(taskDate);

      return {
        title,
        priority: "medium" as Task["priority"],
        dueDate,
        category: aiPlanCategory,
      };
    });

    setGeneratedTasksList(newGeneratedTasks);
    setGeneratedPlan(true);
  };

  // --- Function to add the generated plan to the main tasks list ---
  const addPlanToTasks = () => {
    let lastId = Math.max(0, ...tasks.map(t => t.id));
    
    const tasksToAdd: Task[] = generatedTasksList.map((task) => {
      lastId++; // Increment ID for each new task
      return {
        ...task,
        id: lastId,
        completed: false,
      };
    });

    setTasks([...tasksToAdd, ...tasks]); // Add new tasks to the beginning
    
    // Reset the planner
    setGeneratedPlan(false);
    setSubject("");
    setDeadline("");
    setAiPlanCategory("General");
    setGeneratedTasksList([]);
  };


  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-destructive/10 text-destructive";
      case "medium": return "bg-secondary/20 text-secondary-foreground";
      case "low": return "bg-accent/20 text-accent-foreground";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const resetTaskForm = () => {
    setNewTaskTitle("");
    setNewTaskPriority("medium");
    setNewTaskDueDate(getTodayDateString());
    setNewTaskCategory("");
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return; 

    const newTask: Task = {
      id: Math.max(0, ...tasks.map(t => t.id)) + 1,
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
      dueDate: newTaskDueDate || getTodayDateString(),
      category: newTaskCategory || "General", 
      completed: false,
    };

    setTasks([newTask, ...tasks]); 
    resetTaskForm();
    setIsAddDialogOpen(false);
  };

  const toggleTaskCompletion = (taskId: number) => {
    setTasks(
      tasks.map(task =>
        task.id === taskId ? { ...task, completed: !task.completed } : task
      )
    );
  };

  const upcomingTasks = tasks.filter(task => !task.completed);
  const completedTasks = tasks.filter(task => task.completed);

  // 4. Show a loading state until the profile (and classes) are loaded
  if (!profile) {
    return <div>Loading tasks...</div>
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Tasks</h1>
          <p className="text-muted-foreground">
            Manage your tasks and create AI-powered study plans
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={() => setShowAiPlanner(!showAiPlanner)}
            className="bg-gradient-secondary"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            AI Study Plan
          </Button>

          {/* --- "Add Task" Dialog (Unchanged) --- */}
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-primary">
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add a new task</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="task-title" className="text-right">
                    Task
                  </Label>
                  <Input
                    id="task-title"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="col-span-3"
                    placeholder="What do you need to do?"
                    onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="task-priority" className="text-right">
                    Priority
                  </Label>
                  <Select
                    value={newTaskPriority}
                    onValueChange={(value) => setNewTaskPriority(value as Task["priority"])}
                  >
                    <SelectTrigger id="task-priority" className="col-span-3">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="task-duedate" className="text-right">
                    Due Date
                  </Label>
                  <Input
                    id="task-duedate"
                    type="date"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    className="col-span-3"
                  />
                </div>
                {/* --- 5. This dropdown now reads from the 'classes' variable --- */}
                {/* which we got from the useProfile() hook. No other change needed! */}
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="task-category" className="text-right">
                    Category
                  </Label>
                  <Select
                    value={newTaskCategory}
                    onValueChange={(value) => setNewTaskCategory(value)}
                  >
                    <SelectTrigger id="task-category" className="col-span-3">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="General">General</SelectItem>
                      {classes.map((className) => (
                        <SelectItem key={className} value={className}>
                          {className}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleAddTask}>Save Task</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* --- UPDATED AI Planner Card --- */}
      {showAiPlanner && (
        <Card className="p-6 bg-gradient-to-br from-secondary/5 to-accent/5 border-2 border-secondary/20">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-secondary" />
            <h2 className="text-xl font-semibold">AI Study Plan Generator</h2>
          </div>
          
          {!generatedPlan ? (
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium mb-2 block">Topic or Subject</Label>
                <Input 
                  placeholder="E.g., Calculus Midterm, History Paper..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium mb-2 block">Deadline</Label>
                  <Input 
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium mb-2 block">Category</Label>
                  <Select
                    value={aiPlanCategory}
                    onValueChange={(value) => setAiPlanCategory(value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="General">General</SelectItem>
                      {classes.map((className) => (
                        <SelectItem key={className} value={className}>
                          {className}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button 
                onClick={generatePlan}
                disabled={!subject || !deadline || !aiPlanCategory}
                className="bg-gradient-secondary"
              >
                Generate Study Plan
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-card rounded-lg p-4 space-y-3">
                <h3 className="font-semibold">Your Study Plan for {subject}</h3>
                {/* --- This now lists the *actual* generated tasks --- */}
                {generatedTasksList.map((task, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                    <Calendar className="w-4 h-4 text-primary mt-1" />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{task.title}</p>
                      <p className="text-sm text-muted-foreground">
                        Due: {new Date(task.dueDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                {/* --- This button is now functional --- */}
                <Button className="bg-gradient-primary" onClick={addPlanToTasks}>
                  Add to Tasks
                </Button>
                <Button variant="outline" onClick={() => setGeneratedPlan(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* --- Tabs and Task Lists (Unchanged) --- */}
      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All Tasks</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-6">
          <div className="space-y-3">
            {tasks.map((task) => (
              <Card key={task.id} className="p-4 hover:shadow-hover transition-all">
                <div className="flex items-start gap-4">
                  <Checkbox
                    id={`task-all-${task.id}`}
                    className="mt-1"
                    checked={task.completed}
                    onCheckedChange={() => toggleTaskCompletion(task.id)}
                  />
                  <div className="flex-1">
                    <label
                      htmlFor={`task-all-${task.id}`}
                      className={`font-medium cursor-pointer ${
                        task.completed ? "line-through text-muted-foreground" : ""
                      }`}
                    >
                      {task.title}
                    </label>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      <Badge className={getPriorityColor(task.priority)} variant="secondary">
                        {task.priority}
                      </Badge>
                      <Badge variant="outline">{task.category}</Badge>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground ml-auto">
                        <Calendar className="w-4 h-4" />
                        {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="upcoming" className="mt-6">
          <div className="space-y-3">
            {upcomingTasks.map((task) => (
              <Card key={task.id} className="p-4 hover:shadow-hover transition-all">
                <div className="flex items-start gap-4">
                  <Checkbox
                    id={`task-upcoming-${task.id}`}
                    className="mt-1"
                    checked={task.completed}
                    onCheckedChange={() => toggleTaskCompletion(task.id)}
                  />
                  <div className="flex-1">
                    <label
                      htmlFor={`task-upcoming-${task.id}`}
                      className="font-medium cursor-pointer"
                    >
                      {task.title}
                    </label>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      <Badge className={getPriorityColor(task.priority)} variant="secondary">
                        {task.priority}
                      </Badge>
                      <Badge variant="outline">{task.category}</Badge>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground ml-auto">
                        <Calendar className="w-4 h-4" />
                        {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="completed" className="mt-6">
          <div className="space-y-3">
            {completedTasks.map((task) => (
              <Card key={task.id} className="p-4 opacity-70">
                <div className="flex items-start gap-4">
                  <Checkbox
                    id={`task-completed-${task.id}`}
                    className="mt-1"
                    checked={task.completed}
                    onCheckedChange={() => toggleTaskCompletion(task.id)}
                  />
                  <div className="flex-1">
                    <label
                      htmlFor={`task-completed-${task.id}`}
                      className="font-medium line-through text-muted-foreground cursor-pointer"
                    >
                      {task.title}
                    </label>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      <Badge className={getPriorityColor(task.priority)} variant="secondary">
                        {task.priority}
                      </Badge>
                      <Badge variant="outline">{task.category}</Badge>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground ml-auto">
                        <Calendar className="w-4 h-4" />
                        {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Tasks;