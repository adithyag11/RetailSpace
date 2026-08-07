"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  User, 
  Lock, 
  Building, 
  Sliders, 
  Info, 
  Shield, 
  Check, 
  AlertCircle, 
  Copy, 
  Database,
  Sun,
  Moon,
  Monitor
} from "lucide-react";

type ActiveTab = "account" | "organization" | "preferences" | "about" | "security";

export default function SettingsPage() {
  const { data: session, update: updateSession } = useSession();
  const { theme, setTheme } = useTheme();
  
  const [activeTab, setActiveTab] = useState<ActiveTab>("account");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copied, setCopied] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // Org states
  const [orgId, setOrgId] = useState("");
  const [orgName, setOrgName] = useState("");

  // Preference states
  const [stockAlerts, setStockAlerts] = useState(true);
  const [attendanceAlerts, setAttendanceAlerts] = useState(false);

  // Security audit states
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [searchAudit, setSearchAudit] = useState("");

  useEffect(() => {
    if (activeTab === "security") {
      async function loadLogs() {
        const { getAuditLogs } = await import("@/actions/audit");
        const res = await getAuditLogs();
        if (res.success && res.logs) {
          setAuditLogs(res.logs);
        }
      }
      loadLogs();
    }
  }, [activeTab]);

  // Fetch current user and org settings
  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await fetch("/api/user/settings");
        if (!res.ok) throw new Error("Failed to fetch settings");
        
        const data = await res.json();
        setName(data.user.name || "");
        setEmail(data.user.email || "");
        setRole(data.user.role || "");
        
        if (data.organization) {
          setOrgId(data.organization.id || "");
          setOrgName(data.organization.name || "");
        }
      } catch (err: any) {
        setError("Error loading settings from the server.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const handleCopyOrgId = () => {
    if (orgId) {
      navigator.clipboard.writeText(orgId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Password validation
    if (newPassword || confirmPassword) {
      if (!currentPassword) {
        setError("Current password is required to change password.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("New password and confirm password do not match.");
        return;
      }
      if (newPassword.length < 6) {
        setError("New password must be at least 6 characters.");
        return;
      }
    }

    setSaving(true);

    try {
      const payload: any = {
        name,
      };

      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      if (orgName && (role === "ADMIN" || role === "STORE_MANAGER")) {
        payload.organizationName = orgName;
      }

      const res = await fetch("/api/user/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Something went wrong saving settings.");
      }

      setSuccess("Settings updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      
      // Update local NextAuth session if name was updated
      await updateSession({ name });
    } catch (err: any) {
      setError(err.message || "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium animate-pulse">Loading settings...</p>
        </div>
      </div>
    );
  }

  const isManagement = role === "ADMIN" || role === "STORE_MANAGER" || role === "SUPER_ADMIN";

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Settings</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Configure your personal preferences and organization details.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Navigation Sidebar Cards */}
        <div className="md:col-span-1 flex flex-col gap-2">
          <button
            onClick={() => setActiveTab("account")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all font-medium ${
              activeTab === "account"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50"
            }`}
          >
            <User className="w-5 h-5" />
            <span>Profile & Security</span>
          </button>
          <button
            onClick={() => setActiveTab("organization")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all font-medium ${
              activeTab === "organization"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50"
            }`}
          >
            <Building className="w-5 h-5" />
            <span>Organization Settings</span>
          </button>
          <button
            onClick={() => setActiveTab("preferences")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all font-medium ${
              activeTab === "preferences"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50"
            }`}
          >
            <Sliders className="w-5 h-5" />
            <span>Preferences</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("about")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all font-medium ${
              activeTab === "about"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50"
            }`}
          >
            <Info className="w-5 h-5" />
            <span>About Us & Diagnostics</span>
          </button>
          {isManagement && (
            <button
              type="button"
              onClick={() => setActiveTab("security")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all font-medium ${
                activeTab === "security"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50"
              }`}
            >
              <Shield className="w-5 h-5" />
              <span>Audit Logs & Security</span>
            </button>
          )}
        </div>

        {/* Settings Content Area */}
        <div className="md:col-span-3">
          <form onSubmit={handleSaveSettings} className="space-y-6">
            
            {/* Status Messages */}
            {error && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="text-sm font-medium">{error}</span>
              </div>
            )}

            {success && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <Check className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="text-sm font-medium">{success}</span>
              </div>
            )}

            {/* TAB: Account & Security */}
            {activeTab === "account" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                      <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Account Details
                    </CardTitle>
                    <CardDescription>Manage your store login profile name and view permissions.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="text-slate-700 dark:text-slate-300">Full Name</Label>
                        <Input
                          id="name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email" className="text-slate-700 dark:text-slate-300">Email Address (Read-only)</Label>
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          disabled
                          className="w-full bg-slate-50 dark:bg-slate-900/50 cursor-not-allowed opacity-80"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-700 dark:text-slate-300">Role Designation</Label>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-800/30 flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5" />
                          {role}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500">
                          Permissions are configured by organization level.
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                      <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Security & Credentials
                    </CardTitle>
                    <CardDescription>Update your password to keep your store account secure.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="curr-pass" className="text-slate-700 dark:text-slate-300">Current Password</Label>
                      <Input
                        id="curr-pass"
                        type="password"
                        placeholder="••••••••"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="new-pass" className="text-slate-700 dark:text-slate-300">New Password</Label>
                        <Input
                          id="new-pass"
                          type="password"
                          placeholder="••••••••"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="conf-pass" className="text-slate-700 dark:text-slate-300">Confirm New Password</Label>
                        <Input
                          id="conf-pass"
                          type="password"
                          placeholder="••••••••"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="flex justify-end">
                  <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl shadow-lg shadow-blue-600/10">
                    {saving ? "Saving Updates..." : "Save Changes"}
                  </Button>
                </div>
              </div>
            )}

            {/* TAB: Organization Settings */}
            {activeTab === "organization" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                      <Building className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Organization Identity
                    </CardTitle>
                    <CardDescription>Manage the profile settings of your tenant organization.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="org-name" className="text-slate-700 dark:text-slate-300">Organization Name</Label>
                      <Input
                        id="org-name"
                        type="text"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        disabled={!isManagement}
                        className={`w-full ${!isManagement ? "bg-slate-50 dark:bg-slate-900/50 cursor-not-allowed opacity-80" : ""}`}
                        required
                      />
                      {!isManagement && (
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Only Administrators or Store Managers can change the organization name.
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-700 dark:text-slate-300">Organization Identification Code</Label>
                      <div className="flex items-center gap-2">
                        <code className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 font-mono text-xs text-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-800 select-all flex-1 md:flex-none">
                          {orgId}
                        </code>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCopyOrgId}
                          className="flex items-center gap-1.5 px-3 py-2 h-auto"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-xs font-semibold text-emerald-600">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span className="text-xs font-medium">Copy ID</span>
                            </>
                          )}
                        </Button>
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        This token uniquely identifies your retail portal tenant in our cloud registry.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {isManagement && (
                  <div className="flex justify-end">
                    <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl shadow-lg shadow-blue-600/10">
                      {saving ? "Saving Updates..." : "Save Changes"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* TAB: Preferences */}
            {activeTab === "preferences" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Visual Styling Mode
                    </CardTitle>
                    <CardDescription>Choose how Workhorse looks on your device.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => setTheme("light")}
                        className={`flex flex-col items-center justify-center p-4 rounded-xl border transition-all text-center gap-2 ${
                          theme === "light"
                            ? "border-blue-600 bg-blue-50/50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400 shadow-sm"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                        }`}
                      >
                        <Sun className="w-6 h-6" />
                        <span className="text-xs font-medium">Light Mode</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme("dark")}
                        className={`flex flex-col items-center justify-center p-4 rounded-xl border transition-all text-center gap-2 ${
                          theme === "dark"
                            ? "border-blue-600 bg-blue-50/50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400 shadow-sm"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                        }`}
                      >
                        <Moon className="w-6 h-6" />
                        <span className="text-xs font-medium">Dark Mode</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme("system")}
                        className={`flex flex-col items-center justify-center p-4 rounded-xl border transition-all text-center gap-2 ${
                          theme === "system"
                            ? "border-blue-600 bg-blue-50/50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400 shadow-sm"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                        }`}
                      >
                        <Monitor className="w-6 h-6" />
                        <span className="text-xs font-medium">System Auto</span>
                      </button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Alert Notifications
                    </CardTitle>
                    <CardDescription>Select which email notifications you wish to receive.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-900 hover:bg-slate-50/50 dark:hover:bg-slate-900/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={stockAlerts}
                        onChange={(e) => setStockAlerts(e.target.checked)}
                        className="mt-1 w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Critical Stock Threshold Alerts</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Send a real-time warning email if inventory items drop below minimum margins.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-900 hover:bg-slate-50/50 dark:hover:bg-slate-900/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={attendanceAlerts}
                        onChange={(e) => setAttendanceAlerts(e.target.checked)}
                        className="mt-1 w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Staff Shift Notifications</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Receive email digests when a staff worker clocks in or registers shifts.</p>
                      </div>
                    </label>
                  </CardContent>
                </Card>

                <div className="flex justify-end">
                  <Button type="button" onClick={() => setSuccess("Preferences saved successfully!")} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl shadow-lg shadow-blue-600/10">
                    Save Preferences
                  </Button>
                </div>
              </div>
            )}

            {/* TAB: About & Diagnostics */}
            {activeTab === "about" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm overflow-hidden">
                  <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-8 text-white relative">
                    <div className="absolute right-6 top-6 opacity-10">
                      <Building className="w-36 h-36" />
                    </div>
                    <h3 className="text-2xl font-bold tracking-tight">Workhorse Retail Manager</h3>
                    <p className="text-blue-100 mt-1 max-w-md text-sm">
                      A modern, resilient multi-tenant operational control platform tailored for retail environments.
                    </p>
                    <div className="mt-6 flex gap-4 text-xs font-semibold">
                      <span className="px-2.5 py-1 bg-white/20 backdrop-blur-md rounded-md">Version 1.2.0</span>
                      <span className="px-2.5 py-1 bg-white/20 backdrop-blur-md rounded-md">License: Commercial Enterprise</span>
                    </div>
                  </div>
                  <CardContent className="p-6 space-y-4">
                    <h4 className="font-semibold text-slate-900 dark:text-white">Product Mission</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Workhorse provides businesses with a single pane of glass to coordinate staff scheduling, log active attendance, verify live warehouse inventories, and analyze overall retail efficiency. Built using Next.js, React, and Prisma, it optimizes real-time shopfront logistics with state-of-the-art security compliance.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                      <Database className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Database Diagnostics
                    </CardTitle>
                    <CardDescription>Current operational state of system storage layers.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-900/50">
                      <div className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Main Storage Engine</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">SQLite Embedded Relational Database</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">ONLINE</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* TAB: Audit Logs & Security */}
            {activeTab === "security" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <Card className="border border-slate-200 dark:border-slate-800/80 shadow-sm">
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200/40 dark:border-slate-800/40">
                    <div>
                      <CardTitle className="text-slate-900 dark:text-white flex items-center gap-2">
                        <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        Audit & Activity Logs
                      </CardTitle>
                      <CardDescription>Searchable activity history and security event tracking for compliance auditing.</CardDescription>
                    </div>
                    <div className="relative max-w-xs w-full">
                      <Input
                        placeholder="Filter logs..."
                        value={searchAudit}
                        onChange={(e) => setSearchAudit(e.target.value)}
                        className="h-9 rounded-lg"
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                      <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400">
                        <thead className="text-xs uppercase bg-slate-50/50 dark:bg-slate-950/20 text-slate-700 dark:text-slate-350 sticky top-0 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="px-4 py-3">Timestamp</th>
                            <th className="px-4 py-3">User</th>
                            <th className="px-4 py-3">Action</th>
                            <th className="px-4 py-3">Details</th>
                            <th className="px-4 py-3 text-right">IP Address</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-850">
                          {auditLogs
                            .filter(log => 
                              log.action.toLowerCase().includes(searchAudit.toLowerCase()) ||
                              log.details?.toLowerCase().includes(searchAudit.toLowerCase()) ||
                              log.userName.toLowerCase().includes(searchAudit.toLowerCase()) ||
                              log.ipAddress.includes(searchAudit)
                            )
                            .map((log) => (
                              <tr key={log.id} className="hover:bg-slate-50/55 dark:hover:bg-slate-800/20 transition-colors">
                                <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap">
                                  {new Date(log.timestamp).toLocaleString()}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100">{log.userName}</div>
                                  <div className="text-[10px] text-slate-450">{log.userRole.replace("_", " ")}</div>
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
                                    log.action === "User Login" 
                                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400" 
                                      : log.action.toLowerCase().includes("failed") || log.action.toLowerCase().includes("unauthorized")
                                      ? "bg-red-500/10 text-red-600 dark:text-red-400"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-650 dark:text-slate-350"
                                  }`}>
                                    {log.action}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-305 max-w-xs truncate" title={log.details}>
                                  {log.details}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">
                                  {log.ipAddress}
                                </td>
                              </tr>
                            ))}
                          {auditLogs.length === 0 && (
                            <tr>
                              <td colSpan={5} className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
                                No audit logs found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

          </form>
        </div>
      </div>
    </div>
  );
}
