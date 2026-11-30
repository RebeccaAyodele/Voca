import { createBrowserRouter } from 'react-router-dom'
import WelcomeView from '@/features/auth/WelcomeView'
import AuthView from '@/features/auth/AuthView'
import GoalAssessmentView from '@/features/onboarding/GoalAssessmentView'
import SpeakingStudioView from '@/features/speaking-studio/SpeakingStudioView'
import AnalysisResultsView from '@/features/speech-analysis/AnalysisResultsView'
import DashboardView from '@/features/dashboard/DashboardView'
import ChallengesView from '@/features/challenges/ChallengesView'
import SkillMapView from '@/features/skill-map/SkillMapView'
import ProgressView from '@/features/progress/ProgressView'
import ProfileView from '@/features/profile/ProfileView'
import AppLayout from '@/components/layout/AppLayout'
import ProtectedRoute from '@/components/auth/ProtectedRoute'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <WelcomeView />
  },
  {
    path: '/auth',
    element: <AuthView />
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/onboarding/goals',
        element: <GoalAssessmentView />
      },
      {
        element: <AppLayout />,
        children: [
          {
            path: '/dashboard',
            element: <DashboardView />
          },
          {
            path: '/challenges',
            element: <ChallengesView />
          },
          {
            path: '/studio',
            element: <SpeakingStudioView />
          },
          {
            path: '/analysis',
            element: <AnalysisResultsView />
          },
          {
            path: '/skills',
            element: <SkillMapView />
          },
          {
            path: '/progress',
            element: <ProgressView />
          },
          {
            path: '/profile',
            element: <ProfileView />
          }
        ]
      }
    ]
  }
])
