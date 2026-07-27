import { useState } from "react";
import { useGetDashboardStats, useGetEbook } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Users, UserCog, BookOpen, Layers, Download, FileText, FileCode2, Printer, BookMarked, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface FormatOption {
  id: "epub" | "docx" | "html" | "pdf";
  icon: React.ReactNode;
  label: string;
  description: string;
  badge: string;
  badgeColor: string;
}

const FORMATS: FormatOption[] = [
  {
    id: "epub",
    icon: <BookMarked className="w-5 h-5" />,
    label: "EPUB",
    description: "Amazon KDP, Apple Books, Kobo",
    badge: "KDP Ready",
    badgeColor: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  },
  {
    id: "pdf",
    icon: <Printer className="w-5 h-5" />,
    label: "PDF",
    description: "Print or share — opens browser dialog",
    badge: "Most popular",
    badgeColor: "bg-primary/10 text-primary",
  },
  {
    id: "docx",
    icon: <FileText className="w-5 h-5" />,
    label: "Word (DOCX)",
    description: "Editable in Word or Google Docs",
    badge: "Editable",
    badgeColor: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  },
  {
    id: "html",
    icon: <FileCode2 className="w-5 h-5" />,
    label: "HTML",
    description: "Self-contained web page",
    badge: "Web ready",
    badgeColor: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  },
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const { data: stats, isLoading, error } = useGetDashboardStats();
  const { data: ebook } = useGetEbook();
  const { toast } = useToast();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Record<string, boolean>>({});

  const apiBase = (import.meta.env.VITE_API_URL || "") + "/api";
  const token = localStorage.getItem("jba_token");

  const handleDownload = async (format: FormatOption["id"]) => {
    if (format === "pdf") {
      toast({
        title: "Opening print dialog…",
        description: 'Navigate to the ebook page, then select "Save as PDF". Enable Background Graphics for full colour.',
      });
      window.open("/ebook", "_blank");
      return;
    }

    setDownloading(format);
    try {
      const res = await fetch(`${apiBase}/ebook/export/${format}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Download failed" })) as { error: string };
        throw new Error(err.error || "Download failed");
      }

      const blob = await res.blob();
      const contentDisposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
      const filename = filenameMatch?.[1] || `jewellery-business-audit.${format}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setCompleted(prev => ({ ...prev, [format]: true }));
      toast({ title: `${format.toUpperCase()} downloaded!`, description: filename });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Download failed", description: err.message });
    } finally {
      setDownloading(null);
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex h-64 w-full items-center justify-center">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      </AdminLayout>
    );
  }

  if (error || !stats) {
    return (
      <AdminLayout>
        <div className="p-8 text-center text-destructive bg-destructive/10 rounded-md">
          Failed to load dashboard stats.
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Welcome back, {user?.name}</h1>
          <p className="text-muted-foreground mt-1">Here's what's happening with the platform today.</p>
        </div>

        {/* Stats */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-sans">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground mt-1">Registered accounts</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ebook Title</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold truncate" title={stats.ebookTitle}>{stats.ebookTitle}</div>
              <p className="text-xs text-muted-foreground mt-1">Current publication</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Pages</CardTitle>
              <Layers className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-sans">{stats.totalPages}</div>
              <p className="text-xs text-muted-foreground mt-1">Active chapters/pages</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Admins</CardTitle>
              <UserCog className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-sans">{stats.adminCount}</div>
              <p className="text-xs text-muted-foreground mt-1">Platform managers</p>
            </CardContent>
          </Card>
        </div>

        {/* Download Panel */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Download className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif">Download Ebook</CardTitle>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Export <span className="font-medium text-foreground">{ebook?.title ?? stats.ebookTitle}</span> — publication-ready in all formats
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {FORMATS.map((fmt) => (
                <div
                  key={fmt.id}
                  className="flex flex-col gap-3 p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-muted/20 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="p-2 rounded-lg bg-muted text-muted-foreground">
                      {fmt.icon}
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${fmt.badgeColor}`}>
                      {fmt.badge}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">{fmt.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{fmt.description}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full mt-auto"
                    onClick={() => handleDownload(fmt.id)}
                    disabled={downloading === fmt.id}
                  >
                    {downloading === fmt.id ? (
                      <><Spinner className="w-3.5 h-3.5 mr-1.5" />Building…</>
                    ) : completed[fmt.id] ? (
                      <><CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-green-500" />Downloaded</>
                    ) : (
                      <><Download className="w-3.5 h-3.5 mr-1.5" />Download</>
                    )}
                  </Button>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              EPUB and DOCX include all chapter images. For PDF, use browser print → Save as PDF with Background Graphics enabled.
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
