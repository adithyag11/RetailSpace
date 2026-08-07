"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";
import { deleteShift } from "@/actions/shift";

export function DeleteShiftButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to cancel this shift?")) {
      return;
    }
    
    setLoading(true);
    try {
      const res = await deleteShift(id);
      if (!res.success) {
        alert("Failed to cancel shift");
      }
    } catch (err) {
      alert("Error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button 
      onClick={handleDelete}
      disabled={loading}
      className="p-1 rounded-full hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-600 transition-colors"
      title="Cancel Shift"
    >
      <XIcon className="w-3 h-3" />
      <span className="sr-only">Cancel Shift</span>
    </button>
  );
}
