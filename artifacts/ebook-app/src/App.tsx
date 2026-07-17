import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { AuthProvider } from '@/hooks/use-auth';
import { setAuthTokenGetter, setBaseUrl } from '@workspace/api-client-react';

import Home from '@/pages/home';
import Login from '@/pages/login';
import AdminDashboard from '@/pages/admin/dashboard';
import AdminUsers from '@/pages/admin/users';
import AdminEditor from '@/pages/admin/editor';
import ChapterEditor from '@/pages/admin/chapter-editor';
import EbookReader from '@/pages/user/ebook';
import EbookDownload from '@/pages/user/download';
import ConvertPage from '@/pages/user/convert';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Configure the API client
setBaseUrl(import.meta.env.VITE_API_URL || null);
setAuthTokenGetter(() => localStorage.getItem("jba_token"));

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/admin/users" component={AdminUsers} />
      <Route path="/admin/editor" component={AdminEditor} />
      <Route path="/admin/editor/page/:id" component={ChapterEditor} />
      <Route path="/ebook" component={EbookReader} />
      <Route path="/ebook/download" component={EbookDownload} />
      <Route path="/ebook/convert" component={ConvertPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
