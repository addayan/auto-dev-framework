import { BrowserRouter, Routes, Route } from 'react-router-dom'
import MainLayout from './components/MainLayout'
import ErrorBoundary from './components/ErrorBoundary'
import DashboardPage from './pages/DashboardPage'
import ProjectsPage from './pages/ProjectsPage'
import TasksPage from './pages/TasksPage'
import TaskDetailPage from './pages/TaskDetailPage'
import PendingPage from './pages/PendingPage'
import DraftsPage from './pages/DraftsPage'
import LogsPage from './pages/LogsPage'
import LogDetailPage from './pages/LogDetailPage'
import UiEditorPage from './pages/UiEditorPage'
import WorkerPage from './pages/WorkerPage'
import BatchPlanPage from './pages/BatchPlanPage'
import CollabReportsPage from './pages/CollabReportsPage'
import SettingsPage from './pages/SettingsPage'
import SearchPage from './pages/SearchPage'
import { useGlobalKeyboard } from './hooks/useKeyboard'

function AppInner() {
  useGlobalKeyboard()
  return (
      <MainLayout>
        <ErrorBoundary>
        <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/tasks/:taskKey" element={<TaskDetailPage />} />
        <Route path="/pending" element={<PendingPage />} />
        <Route path="/drafts" element={<DraftsPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="/logs/:logKey" element={<LogDetailPage />} />
        <Route path="/ui-editor" element={<UiEditorPage />} />
        <Route path="/worker" element={<WorkerPage />} />
          <Route path="/batch-plan" element={<BatchPlanPage />} />
          <Route path="/collab-reports" element={<CollabReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/search" element={<SearchPage />} />
       </Routes>
        </ErrorBoundary>
    </MainLayout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  )
}
