import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { LogOut, BookOpen, Download } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export function UserLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !user) {
      setLocation("/login");
    }
  }, [user, isLoading, setLocation]);

  if (isLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Spinner className="h-8 w-8 text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-0 z-10 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 no-print">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/ebook" className="flex items-center gap-2 font-serif font-bold text-lg text-primary">
              <BookOpen className="h-5 w-5" />
              The Jewellery Business Audit
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/ebook/download" className="hidden sm:flex items-center gap-2">
                <Download className="h-4 w-4" />
                Download PDF
              </Link>
            </Button>
            <div className="h-6 w-px bg-border hidden sm:block" />
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium hidden sm:block">{user.name}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  logout();
                  setLocation("/login");
                }}
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>
      <main className="flex-1 flex flex-col container mx-auto">
        {children}
      </main>
    </div>
  );
}
