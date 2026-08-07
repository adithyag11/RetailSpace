"use client";

import { useState, useEffect } from "react";
import { 
  Plus, 
  Trash2, 
  ArrowRight, 
  ArrowLeft, 
  Clock, 
  Calendar, 
  ListTodo,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

interface Task {
  id: string;
  title: string;
  status: "todo" | "progress" | "done";
  createdAt: string;
}

export function PlannerBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");
  
  // Add task inputs
  const [todoInput, setTodoInput] = useState("");
  const [progressInput, setProgressInput] = useState("");
  const [doneInput, setDoneInput] = useState("");
  
  // Toggle input forms
  const [showAddTodo, setShowAddTodo] = useState(false);
  const [showAddProgress, setShowAddProgress] = useState(false);
  const [showAddDone, setShowAddDone] = useState(false);

  // Live clock and LocalStorage hydration
  useEffect(() => {
    setMounted(true);
    
    // Load tasks from localStorage
    const savedTasks = localStorage.getItem("workhorse_planner_tasks");
    if (savedTasks) {
      try {
        setTasks(JSON.parse(savedTasks));
      } catch (e) {
        console.error("Failed to parse saved planner tasks", e);
      }
    }

    // Set initial date/time
    const updateDateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      setDate(now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }));
    };

    updateDateTime();
    const interval = setInterval(updateDateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Save tasks to localStorage whenever they change
  useEffect(() => {
    if (mounted) {
      localStorage.setItem("workhorse_planner_tasks", JSON.stringify(tasks));
    }
  }, [tasks, mounted]);

  if (!mounted) {
    return (
      <div className="w-full h-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-center">
        <span className="text-slate-400 animate-pulse text-sm">Initializing Planner Board...</span>
      </div>
    );
  }

  const handleAddTask = (title: string, status: "todo" | "progress" | "done") => {
    if (!title.trim()) return;

    const newTask: Task = {
      id: Math.random().toString(36).substring(2, 9),
      title: title.trim(),
      status,
      createdAt: new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
    };

    setTasks((prev) => [...prev, newTask]);
    
    // Reset forms
    if (status === "todo") {
      setTodoInput("");
      setShowAddTodo(false);
    } else if (status === "progress") {
      setProgressInput("");
      setShowAddProgress(false);
    } else {
      setDoneInput("");
      setShowAddDone(false);
    }
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleMoveTask = (id: string, direction: "next" | "prev") => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;

        let nextStatus: "todo" | "progress" | "done" = t.status;
        if (t.status === "todo" && direction === "next") nextStatus = "progress";
        else if (t.status === "progress" && direction === "next") nextStatus = "done";
        else if (t.status === "progress" && direction === "prev") nextStatus = "todo";
        else if (t.status === "done" && direction === "prev") nextStatus = "progress";

        return { ...t, status: nextStatus };
      })
    );
  };

  const getTasksByStatus = (status: "todo" | "progress" | "done") => {
    return tasks.filter((t) => t.status === status);
  };

  return (
    <div className="w-full space-y-6">
      {/* Live Date-Time Panel */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm gap-4 transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-base">Planner Desk</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">{date}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-xl">
          <Clock className="w-4 h-4 text-slate-400 animate-pulse" />
          <span className="font-mono text-base font-semibold text-slate-800 dark:text-slate-200">
            {time}
          </span>
        </div>
      </div>

      {/* Kanban Board columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* COLUMN 1: TO DO */}
        <div className="flex flex-col bg-slate-50/50 dark:bg-slate-900/20 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 p-4 min-h-[300px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
              <h4 className="font-bold text-slate-800 dark:text-slate-200">To Do</h4>
            </div>
            <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30">
              {getTasksByStatus("todo").length}
            </span>
          </div>

          {/* Add task button or form */}
          {!showAddTodo ? (
            <button
              onClick={() => setShowAddTodo(true)}
              className="flex items-center justify-center gap-2 w-full py-2 border border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-xl text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 text-sm font-medium transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          ) : (
            <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-2 animate-in fade-in duration-200">
              <Input
                placeholder="Enter task title..."
                value={todoInput}
                onChange={(e) => setTodoInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddTask(todoInput, "todo")}
                className="w-full text-sm"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setShowAddTodo(false)} className="h-8 text-xs">
                  Cancel
                </Button>
                <Button size="sm" onClick={() => handleAddTask(todoInput, "todo")} className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white">
                  Add
                </Button>
              </div>
            </div>
          )}

          {/* Task cards */}
          <div className="mt-4 flex-1 flex flex-col gap-3">
            {getTasksByStatus("todo").map((task) => (
              <div
                key={task.id}
                className="group p-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80 shadow-sm hover:shadow-md transition-all space-y-3 relative animate-in fade-in zoom-in-95 duration-200"
              >
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug pr-6">
                  {task.title}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-900 text-[10px] text-slate-400 dark:text-slate-500">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {task.createdAt}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-md transition-all mr-1"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveTask(task.id, "next")}
                      className="p-1 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 rounded-md transition-colors"
                      title="Move to In Progress"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {getTasksByStatus("todo").length === 0 && (
              <div className="flex-1 flex items-center justify-center min-h-[120px] text-center border border-dashed border-slate-200/50 dark:border-slate-800/50 rounded-xl">
                <p className="text-xs text-slate-400 font-medium px-4">No tasks to do.</p>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 2: IN PROGRESS */}
        <div className="flex flex-col bg-slate-50/50 dark:bg-slate-900/20 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 p-4 min-h-[300px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <h4 className="font-bold text-slate-800 dark:text-slate-200">In Progress</h4>
            </div>
            <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30">
              {getTasksByStatus("progress").length}
            </span>
          </div>

          {/* Add task button or form */}
          {!showAddProgress ? (
            <button
              onClick={() => setShowAddProgress(true)}
              className="flex items-center justify-center gap-2 w-full py-2 border border-dashed border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600 rounded-xl text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 text-sm font-medium transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          ) : (
            <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-2 animate-in fade-in duration-200">
              <Input
                placeholder="Enter task title..."
                value={progressInput}
                onChange={(e) => setProgressInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddTask(progressInput, "progress")}
                className="w-full text-sm"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setShowAddProgress(false)} className="h-8 text-xs">
                  Cancel
                </Button>
                <Button size="sm" onClick={() => handleAddTask(progressInput, "progress")} className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white">
                  Add
                </Button>
              </div>
            </div>
          )}

          {/* Task cards */}
          <div className="mt-4 flex-1 flex flex-col gap-3">
            {getTasksByStatus("progress").map((task) => (
              <div
                key={task.id}
                className="group p-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80 shadow-sm hover:shadow-md transition-all space-y-3 relative animate-in fade-in zoom-in-95 duration-200"
              >
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug pr-6">
                  {task.title}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-900 text-[10px] text-slate-400 dark:text-slate-500">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {task.createdAt}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleMoveTask(task.id, "prev")}
                      className="p-1 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-600 rounded-md transition-colors"
                      title="Move to To Do"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-md transition-all mx-0.5"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveTask(task.id, "next")}
                      className="p-1 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-600 rounded-md transition-colors"
                      title="Move to Completed"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {getTasksByStatus("progress").length === 0 && (
              <div className="flex-1 flex items-center justify-center min-h-[120px] text-center border border-dashed border-slate-200/50 dark:border-slate-800/50 rounded-xl">
                <p className="text-xs text-slate-400 font-medium px-4">No tasks in progress.</p>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 3: COMPLETED */}
        <div className="flex flex-col bg-slate-50/50 dark:bg-slate-900/20 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 p-4 min-h-[300px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <h4 className="font-bold text-slate-800 dark:text-slate-200">Completed</h4>
            </div>
            <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30">
              {getTasksByStatus("done").length}
            </span>
          </div>

          {/* Add task button or form */}
          {!showAddDone ? (
            <button
              onClick={() => setShowAddDone(true)}
              className="flex items-center justify-center gap-2 w-full py-2 border border-dashed border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 rounded-xl text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 text-sm font-medium transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          ) : (
            <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-2 animate-in fade-in duration-200">
              <Input
                placeholder="Enter task title..."
                value={doneInput}
                onChange={(e) => setDoneInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddTask(doneInput, "done")}
                className="w-full text-sm"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setShowAddDone(false)} className="h-8 text-xs">
                  Cancel
                </Button>
                <Button size="sm" onClick={() => handleAddTask(doneInput, "done")} className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white">
                  Add
                </Button>
              </div>
            </div>
          )}

          {/* Task cards */}
          <div className="mt-4 flex-1 flex flex-col gap-3">
            {getTasksByStatus("done").map((task) => (
              <div
                key={task.id}
                className="group p-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80 shadow-sm hover:shadow-md transition-all space-y-3 relative animate-in fade-in zoom-in-95 duration-200"
              >
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug pr-6 line-through decoration-slate-400/80 dark:decoration-slate-500/80">
                  {task.title}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-900 text-[10px] text-slate-400 dark:text-slate-500">
                  <span className="flex items-center gap-1 font-mono">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    {task.createdAt}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleMoveTask(task.id, "prev")}
                      className="p-1 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 rounded-md transition-colors"
                      title="Move to In Progress"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-md transition-all"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {getTasksByStatus("done").length === 0 && (
              <div className="flex-1 flex items-center justify-center min-h-[120px] text-center border border-dashed border-slate-200/50 dark:border-slate-800/50 rounded-xl">
                <p className="text-xs text-slate-400 font-medium px-4">No completed tasks.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
