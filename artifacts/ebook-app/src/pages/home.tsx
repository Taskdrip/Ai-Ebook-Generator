import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Spinner } from "@/components/ui/spinner";

export default function Home() {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading) {
      if (user?.role === "admin") {
        setLocation("/admin");
      } else if (user?.role === "user") {
        setLocation("/ebook");
      } else {
        setLocation("/login");
      }
    }
  }, [user, isLoading, setLocation]);

  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Spinner className="h-8 w-8 text-primary" />
    </div>
  );
}
