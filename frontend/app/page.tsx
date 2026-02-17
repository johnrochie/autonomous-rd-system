import { DashboardStats } from '@/components/dashboard/DashboardStats';
import { PipelineChart } from '@/components/dashboard/PipelineChart';
import { LeadPriorityChart } from '@/components/dashboard/LeadPriorityChart';
import { RecentActivities } from '@/components/dashboard/RecentActivities';
import { AgentStatus } from '@/components/dashboard/AgentStatus';
import { QuickActions } from '@/components/dashboard/QuickActions';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-600">
          Real-time overview of your autonomous research and development system
        </p>
      </div>

      <DashboardStats />
      
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PipelineChart />
        <LeadPriorityChart />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentActivities />
        </div>
        <div className="space-y-6">
          <AgentStatus />
          <QuickActions />
        </div>
      </div>
    </div>
  );
}