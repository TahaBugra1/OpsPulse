import { GoogleOAuthProvider } from '@react-oauth/google'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { AppShell, getLandingPath } from '@/components/AppShell'
import { GuestOnlyRoute, IncompleteProfileRoute, PasswordChangeRoute, ProtectedRoute, RoleRoute } from '@/components/ProtectedRoute'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { SocketProvider } from '@/context/SocketContext'
import { ApiError, setUnauthorizedHandler } from '@/lib/api'
import AdminCatalog from '@/pages/AdminCatalog'
import AdminUsers from '@/pages/AdminUsers'
import Analytics from '@/pages/Analytics'
import ChangePassword from '@/pages/ChangePassword'
import CompleteProfile from '@/pages/CompleteProfile'
import Login from '@/pages/Login'
import NewRequest from '@/pages/NewRequest'
import NotFound from '@/pages/NotFound'
import Profile from '@/pages/Profile'
import Queue from '@/pages/Queue'
import Register from '@/pages/Register'
import RequestDetail from '@/pages/RequestDetail'
import Requests from '@/pages/Requests'
import Team from '@/pages/Team'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx is the server's final answer. Anything else may pass, so it gets
      // the library's usual three retries.
      retry: (failureCount, error) => !(error instanceof ApiError && error.status < 500) && failureCount < 3,
    },
  },
})

function AuthWiring() {
  const { logout } = useAuth()

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      queryClient.clear()
    })
    return () => setUnauthorizedHandler(null)
  }, [logout])

  return null
}

function RootRedirect() {
  const { user } = useAuth()
  return <Navigate to={getLandingPath(user!.role)} replace />
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
          <AuthProvider>
            <AuthWiring />
            <SocketProvider>
              <BrowserRouter>
                <Routes>
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route index element={<RootRedirect />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route path="/requests" element={<Requests />} />
                      <Route path="/requests/new" element={<NewRequest />} />
                      <Route path="/requests/:id" element={<RequestDetail />} />
                      <Route path="/profile" element={<Profile />} />
                      <Route element={<RoleRoute roles={['DEPARTMENT_AUTHORITY', 'ADMIN']} />}>
                        <Route path="/queue" element={<Queue />} />
                      </Route>
                      <Route element={<RoleRoute roles={['DEPARTMENT_AUTHORITY']} />}>
                        <Route path="/team" element={<Team />} />
                      </Route>
                      <Route element={<RoleRoute roles={['ADMIN']} />}>
                        <Route path="/admin/users" element={<AdminUsers />} />
                        <Route path="/admin/catalog" element={<AdminCatalog />} />
                      </Route>
                    </Route>
                  </Route>
                  {/* Deliberately OUTSIDE ProtectedRoute: ProtectedRoute is what
                      redirects here, so nesting it there would loop forever.
                      IncompleteProfileRoute does its own unauthenticated check. */}
                  <Route element={<IncompleteProfileRoute />}>
                    <Route path="/complete-profile" element={<CompleteProfile />} />
                  </Route>
                  {/* Also OUTSIDE ProtectedRoute for the same reason: ProtectedRoute redirects here. */}
                  <Route element={<PasswordChangeRoute />}>
                    <Route path="/change-password" element={<ChangePassword />} />
                  </Route>
                  <Route element={<GuestOnlyRoute />}>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                  </Route>
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
            </SocketProvider>
            <Toaster />
          </AuthProvider>
        </GoogleOAuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}

export default App
