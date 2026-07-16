import { useEffect } from "react";
import { useLocation } from "wouter";

export default function EbookDownload() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    // Small delay to ensure styles are applied
    const timer = setTimeout(() => {
      window.print();
      // After print dialog closes (or is cancelled), return to ebook
      setLocation("/ebook");
    }, 500);

    return () => clearTimeout(timer);
  }, [setLocation]);

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-background">
      <h1 className="text-2xl font-serif font-bold text-primary mb-4">Preparing PDF Download...</h1>
      <p className="text-muted-foreground text-center max-w-md">
        Please use your browser's Print dialog to save the document as a PDF. 
        Background graphics should be enabled for the best result.
      </p>
    </div>
  );
}
