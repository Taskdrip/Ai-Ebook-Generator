import { useState } from "react";
import { UserLayout } from "@/components/layout/user-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useGetEbook } from "@workspace/api-client-react";
import { Spinner } from "@/components/ui/spinner";
import {
  FileText,
  BookOpen,
  FileCode2,
  Printer,
  Download,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { useLocation } from "wouter";

interface FormatOption {
  id: "pdf" | "epub" | "docx" | "html";
  icon: React.ReactNode;
  label: string;
  description: string;
  badge?: string;
  badgeColor?: string;
  recommended?: boolean;
}

const FORMATS: FormatOption[] = [
  {
    id: "pdf",
    icon: <Printer className="w-7 h-7" />,
    label: "PDF",
    description: "Best for sharing and printing. Uses your browser's print dialog — enable Background Graphics for full colour.",
    badge: "Most popular",
    badgeColor: "bg-primary/10 text-primary",
    recommended: true,
  },
  {
    id: "epub",
    icon: <BookOpen className="w-7 h-7" />,
    label: "EPUB (Kindle / e-readers)",
    description: "Standard format for Amazon KDP, Apple Books, Kobo, and all major e-reader platforms. Includes covers, contents, and professionally structured audits.",
    badge: "Amazon KDP ready",
    badgeColor: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  },
  {
    id: "docx",
    icon: <FileText className="w-7 h-7" />,
    label: "Word Document (DOCX)",
    description: "Editable in Microsoft Word or Google Docs. Ideal for further editing, sending to a designer, or submitting to publishers.",
    badge: "Editable",
    badgeColor: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  },
  {
    id: "html",
    icon: <FileCode2 className="w-7 h-7" />,
    label: "Standalone HTML",
    description: "A fully self-contained web page with your brand colours and styles. Open in any browser, host online, or convert further.",
    badge: "Web ready",
    badgeColor: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  },
];

export default function ConvertPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: ebook, isLoading } = useGetEbook();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Record<string, boolean>>({});

  const apiBase = (import.meta.env.VITE_API_URL || "") + "/api";
  const token = localStorage.getItem("jba_token");

  const handleDownload = async (format: FormatOption["id"]) => {
    if (format === "pdf") {
      toast({
        title: "Opening print dialog…",
        description: 'Select "Save as PDF" in your browser. Enable Background Graphics for best results.',
      });
      setLocation("/ebook");
      setTimeout(() => window.print(), 600);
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

      setCompleted((prev) => ({ ...prev, [format]: true }));
      toast({ title: `${format.toUpperCase()} downloaded!`, description: filename });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Download failed", description: err.message });
    } finally {
      setDownloading(null);
    }
  };

  if (isLoading) {
    return (
      <UserLayout>
        <div className="flex h-64 items-center justify-center">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      </UserLayout>
    );
  }

  return (
    <UserLayout>
      <div className="max-w-2xl mx-auto py-10 px-4 space-y-8">
        {/* Header */}
        <div>
          <Button variant="ghost" size="sm" className="mb-4 -ml-2" onClick={() => setLocation("/ebook")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Ebook
          </Button>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-primary/10 shrink-0">
              <Download className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-serif font-bold text-foreground">Export &amp; Convert</h1>
              <p className="text-muted-foreground mt-1">
                Download <span className="font-medium text-foreground">{ebook?.title}</span> in your preferred format — ready for publishing, sharing, or further editing.
              </p>
            </div>
          </div>
        </div>

        {/* AI quality note */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/5 border border-primary/20">
          <Sparkles className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <p className="text-sm text-muted-foreground">
            All exports use your ebook's brand colours, professional typography, front &amp; back covers, and full book structure — ready to upload to Amazon KDP or share directly.
          </p>
        </div>

        {/* Format cards */}
        <div className="space-y-3">
          {FORMATS.map((fmt) => (
            <div
              key={fmt.id}
              className={`relative flex items-start gap-4 p-5 rounded-xl border transition-all ${
                fmt.recommended
                  ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                  : "border-border bg-card hover:border-primary/30 hover:bg-muted/20"
              }`}
            >
              {fmt.recommended && (
                <div className="absolute -top-2.5 left-5">
                  <span className="text-xs font-semibold bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
                    Recommended
                  </span>
                </div>
              )}
              <div className={`p-2 rounded-lg shrink-0 ${fmt.recommended ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                {fmt.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-semibold text-foreground">{fmt.label}</h3>
                  {fmt.badge && (
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${fmt.badgeColor}`}>
                      {fmt.badge}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{fmt.description}</p>
              </div>
              <Button
                size="sm"
                variant={fmt.recommended ? "default" : "outline"}
                className="shrink-0 min-w-[100px]"
                onClick={() => handleDownload(fmt.id)}
                disabled={downloading === fmt.id}
              >
                {downloading === fmt.id ? (
                  <><Spinner className="w-4 h-4 mr-2" />Building…</>
                ) : completed[fmt.id] ? (
                  <><CheckCircle2 className="w-4 h-4 mr-2 text-green-500" />Done</>
                ) : (
                  <><Download className="w-4 h-4 mr-2" />Download</>
                )}
              </Button>
            </div>
          ))}
        </div>

        {/* Publishing guide */}
        <div className="rounded-xl border border-border p-5 space-y-3">
          <h3 className="font-semibold text-foreground">Publishing guide</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            <div className="flex gap-3">
              <Badge className="shrink-0 bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 font-normal">Amazon KDP</Badge>
              <span>Upload the <strong>EPUB</strong> file at kdp.amazon.com → Create Ebook → Upload manuscript.</span>
            </div>
            <div className="flex gap-3">
              <Badge className="shrink-0 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 font-normal">Apple Books</Badge>
              <span>Use the <strong>EPUB</strong> via Apple Books for Authors or iTunes Producer.</span>
            </div>
            <div className="flex gap-3">
              <Badge className="shrink-0 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 font-normal">Gumroad / Payhip</Badge>
              <span>Upload the <strong>PDF</strong> directly as a digital product file.</span>
            </div>
            <div className="flex gap-3">
              <Badge className="shrink-0 bg-muted text-muted-foreground font-normal">Editor / Designer</Badge>
              <span>Share the <strong>DOCX</strong> with a designer or editor for final polish.</span>
            </div>
          </div>
        </div>
      </div>
    </UserLayout>
  );
}
