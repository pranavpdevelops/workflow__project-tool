
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// Authentication
import Login from "./pages/auth/Login";
import SetupPassword from "./pages/auth/SetupPassword";
import ProtectedRoute from "./routes/ProtectedRoute";

// Layout
import AppLayout from "./components/layout/AppLayout";

// Common
import ComingSoon from "./pages/common/ComingSoon";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import Employees from "./pages/admin/Employees";
import Projects from "./pages/admin/Projects";
import Tasks from "./pages/admin/Tasks";
import AdminBugReports from "./pages/admin/BugReports";
import ActivityLogs from "./pages/admin/ActivityLogs";

// Employee pages
import EmployeeDashboard from "./pages/employee/EmployeeDashboard";
import MyTasks from "./pages/employee/MyTasks";
import MyProjects from "./pages/employee/MyProjects";
import BugReports from "./pages/employee/BugReports";
import AssignedBugs from "./pages/employee/AssignedBugs";

// Shared pages
import Chat from "./pages/shared/Chat";
import AIAssistant from "./pages/shared/AIAssistant";

import Settings from "./pages/shared/Settings";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/setup-password" element={<SetupPassword />} />

        {/* Admin protected routes */}
        <Route
          element={<ProtectedRoute allowedRoles={["admin"]} />}
        >
          <Route
            path="/admin"
            element={<AppLayout role="admin" />}
          >
            <Route index element={<AdminDashboard />} />
            <Route path="employees" element={<Employees />} />
            <Route path="projects" element={<Projects />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="bugs" element={<AdminBugReports />} />
            <Route path="chat" element={<Chat />} />
            <Route path="activity-logs" element={<ActivityLogs />} />
            <Route path="ai-assistant" element={<AIAssistant />} />

            {/* Settings */}
            <Route path="settings" element={<Settings />} />

            <Route path="*" element={<ComingSoon />} />
          </Route>
        </Route>

        {/* Employee protected routes */}
        <Route
          element={<ProtectedRoute allowedRoles={["employee"]} />}
        >
          <Route
            path="/employee"
            element={<AppLayout role="employee" />}
          >
            <Route index element={<EmployeeDashboard />} />
            <Route path="projects" element={<MyProjects />} />
            <Route path="tasks" element={<MyTasks />} />
            <Route path="bugs" element={<BugReports />} />
            <Route path="assigned-bugs" element={<AssignedBugs />} />
            <Route path="chat" element={<Chat />} />
            <Route path="ai-assistant" element={<AIAssistant />} />

            {/* Settings */}
            <Route path="settings" element={<Settings />} />

            <Route path="*" element={<ComingSoon />} />
          </Route>
        </Route>

        {/* Default route */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
