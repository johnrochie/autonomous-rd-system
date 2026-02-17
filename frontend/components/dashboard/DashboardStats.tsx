'use client';

import {
  BuildingOfficeIcon,
  ArrowTrendingUpIcon,
  DocumentTextIcon,
  CurrencyEuroIcon,
} from '@heroicons/react/24/outline';

const stats = [
  {
    name: 'Total Businesses',
    value: '1,248',
    change: '+12.5%',
    changeType: 'positive',
    icon: BuildingOfficeIcon,
    color: 'bg-primary-500',
  },
  {
    name: 'Active Leads',
    value: '342',
    change: '+8.2%',
    changeType: 'positive',
    icon: ArrowTrendingUpIcon,
    color: 'bg-success-500',
  },
  {
    name: 'Proposals Generated',
    value: '89',
    change: '+23.1%',
    changeType: 'positive',
    icon: DocumentTextIcon,
    color: 'bg-warning-500',
  },
  {
    name: 'Pipeline Value',
    value: '€856K',
    change: '+15.7%',
    changeType: 'positive',
    icon: CurrencyEuroIcon,
    color: 'bg-purple-500',
  },
];

export function DashboardStats() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.name}
          className="relative overflow-hidden rounded-lg bg-white px-4 py-5 shadow hover-card sm:px-6 sm:py-6"
        >
          <div className="flex items-center">
            <div className={`flex-shrink-0 rounded-md p-3 ${stat.color}`}>
              <stat.icon className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="truncate text-sm font-medium text-gray-500">
                  {stat.name}
                </dt>
                <dd className="flex items-baseline">
                  <div className="text-2xl font-semibold text-gray-900">
                    {stat.value}
                  </div>
                  <div
                    className={`ml-2 flex items-baseline text-sm font-semibold ${
                      stat.changeType === 'positive'
                        ? 'text-success-600'
                        : 'text-danger-600'
                    }`}
                  >
                    {stat.change}
                  </div>
                </dd>
              </dl>
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-current to-transparent opacity-10"></div>
        </div>
      ))}
    </div>
  );
}