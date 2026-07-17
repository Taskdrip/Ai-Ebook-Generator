import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Download, ArrowLeft } from "lucide-react";

/**
 * Download page — guides the user to use the ebook reader's built-in
 * "Download PDF" button which triggers window.print() directly on the
 * fully-rendered page (including covers, chapters, and footer).
 */
export default function EbookDownload() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-background gap-6 text-center px-4">
      <div className="space-y-3">
        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
          <Download className="w-7 h-7 text-primary" />
        </div>
        <h1 className="text-2xl font-serif font-bold text-primary">Download Your Ebook</h1>
        <p className="text-muted-foreground max-w-sm">
          Use the <strong>Download PDF</strong> button on the ebook reader page. 
          Your browser's print dialog will open — choose <em>"Save as PDF"</em> and 
          enable <em>"Background Graphics"</em> for the best result.
        </p>
      </div>
      <div className="flex gap-3">
        <Button variant="outline" onClick={() => setLocation("/ebook")}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Ebook
        </Button>
        <Button onClick={() => { setLocation("/ebook"); setTimeout(() => window.print(), 800); }}>
          <Download className="w-4 h-4 mr-2" /> Open &amp; Print
        </Button>
      </div>
    </div>
  );
}
