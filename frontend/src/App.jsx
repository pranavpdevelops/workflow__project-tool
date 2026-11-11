import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/auth/Login";
import AdminDashboard from "./pages/admin/AdminDashboard";
import EmployeeDashboard from "./pages/employee/EmployeeDashboard";


import AppLayout from "./components/layout/AppLayout";
import ComingSoon from "./pages/common/ComingSoon";
import Employees from "./pages/admin/Employees";
import Projects from "./pages/admin/Projects";
import Tasks from "./pages/admin/Tasks";
import AdminBugReports from "./pages/admin/BugReports";

import MyTasks from "./pages/employee/MyTasks";
import BugReports from "./pages/employee/BugReports";
import AssignedBugs from "./pages/employee/AssignedBugs";
import Chat from "./pages/shared/Chat";
import ActivityLogs from "./pages/admin/ActivityLogs";
import MyProjects from "./pages/employee/MyProjects";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public route */}
        <Route path="/login" element={<Login />} />

        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Admin workspace */}
        <Route path="/admin" element={<AppLayout role="admin" />}>
          <Route index element={<AdminDashboard />} />
          <Route path="employees" element={<Employees />} />
          <Route path="projects" element={<Projects />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="bugs" element={<AdminBugReports />} />
          <Route path="chat" element={<Chat />} />
          <Route path="activity-logs" element={<ActivityLogs />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>

        {/* Employee workspace */}
        <Route path="/employee" element={<AppLayout role="employee" />}>
          <Route index element={<EmployeeDashboard />} />
          <Route path="projects" element={<MyProjects />} />
          <Route path="tasks" element={<MyTasks />} />
          <Route path="bugs" element={<BugReports />} />
          <Route path="assigned-bugs" element={<AssignedBugs />} />
          <Route path="chat" element={<Chat />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;