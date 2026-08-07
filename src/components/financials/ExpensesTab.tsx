"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Search, Plus, Trash2, FolderPlus, CreditCard, Calendar } from "lucide-react";
import { createExpense, deleteExpense, createExpenseCategory } from "@/actions/expense";
import { format } from "date-fns";

interface ExpensesTabProps {
  expenses: {
    id: string;
    amount: number;
    description: string | null;
    date: Date;
    category: {
      id: string;
      name: string;
    };
  }[];
  categories: {
    id: string;
    name: string;
  }[];
}

export function ExpensesTab({ expenses, categories }: ExpensesTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  
  // Dialog Open States
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  
  // Expense Form States
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [loadingExpense, setLoadingExpense] = useState(false);

  // Category Form States
  const [newCatName, setNewCatName] = useState("");
  const [loadingCategory, setLoadingCategory] = useState(false);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setLoadingCategory(true);
    try {
      const res = await createExpenseCategory(newCatName);
      if (res.success) {
        setCategoryOpen(false);
        setNewCatName("");
      } else {
        alert(res.error || "Failed to create category");
      }
    } catch (err) {
      alert("An error occurred");
    } finally {
      setLoadingCategory(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !amount || !date) return;

    setLoadingExpense(true);
    try {
      const res = await createExpense({
        categoryId,
        amount: parseFloat(amount),
        description: description.trim(),
        date: new Date(date),
      });

      if (res.success) {
        setExpenseOpen(false);
        // Reset form
        setAmount("");
        setCategoryId("");
        setDescription("");
        setDate(format(new Date(), "yyyy-MM-dd"));
      } else {
        alert(res.error || "Failed to log expense");
      }
    } catch (err) {
      alert("An error occurred");
    } finally {
      setLoadingExpense(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Are you sure you want to delete this expense?")) return;

    try {
      const res = await deleteExpense(id);
      if (!res.success) {
        alert(res.error || "Failed to delete expense");
      }
    } catch (err) {
      alert("An error occurred");
    }
  };

  const filteredExpenses = expenses.filter((exp) => {
    const matchesSearch = exp.description?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          exp.category.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || exp.category.id === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Search & Actions Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800/60 backdrop-blur-xl">
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search expenses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 rounded-lg"
            />
          </div>
          <div className="w-full sm:w-[200px]">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2 shrink-0">
          {/* Add Category Dialog */}
          <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
            <DialogTrigger render={
              <Button variant="outline" className="gap-1.5 h-9">
                <FolderPlus className="w-4 h-4" />
                <span>Add Category</span>
              </Button>
            } />
            <DialogContent className="sm:max-w-[400px]">
              <DialogHeader>
                <DialogTitle>Add Expense Category</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateCategory} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="categoryName">Category Name</Label>
                  <Input
                    id="categoryName"
                    placeholder="e.g. Rent, Marketing, Insurance"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    required
                  />
                </div>
                <div className="pt-4 flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setCategoryOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loadingCategory}>
                    {loadingCategory ? "Saving..." : "Add Category"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          {/* Log Expense Dialog */}
          <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
            <DialogTrigger render={
              <Button className="bg-blue-600 hover:bg-blue-700 gap-1.5 h-9 shadow-lg shadow-blue-600/20">
                <Plus className="w-4 h-4" />
                <span>Log Expense</span>
              </Button>
            } />
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Log Business Expense</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateExpense} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="expenseAmount">Amount ($)</Label>
                    <Input
                      id="expenseAmount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="150.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="expenseDate">Expense Date</Label>
                    <Input
                      id="expenseDate"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="expenseCategory">Category</Label>
                  <select
                    id="expenseCategory"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    required
                  >
                    <option value="">Select Category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="expenseDesc">Description (Optional)</Label>
                  <Input
                    id="expenseDesc"
                    placeholder="e.g. Office internet billing for June"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="pt-4 flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setExpenseOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loadingExpense}>
                    {loadingExpense ? "Logging..." : "Log Expense"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Expenses List */}
      <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
        <CardHeader>
          <CardTitle className="text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-blue-500" />
            <span>Operational Expenses Ledger</span>
          </CardTitle>
          <CardDescription className="text-slate-500 dark:text-slate-400">All registered operating expenses and outflows for the current organization.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-slate-200/60 dark:border-slate-800/60">
            <Table>
              <TableHeader className="bg-slate-50/50 dark:bg-slate-950/20">
                <TableRow>
                  <TableHead className="w-[120px]">Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="w-[80px] text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExpenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-slate-500 dark:text-slate-400">
                      No matching expenses logged.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredExpenses.map((exp) => (
                    <TableRow key={exp.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                      <TableCell className="font-medium">
                        <span className="flex items-center gap-1.5 text-slate-900 dark:text-slate-100 text-xs">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {format(new Date(exp.date), "MMM dd, yyyy")}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                          {exp.category.name}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-slate-600 dark:text-slate-300 font-medium">
                        {exp.description || "N/A"}
                      </TableCell>
                      <TableCell className="text-right font-bold text-slate-900 dark:text-white">
                        -${exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-center">
                        <button
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/25 transition-colors"
                          title="Delete expense"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
