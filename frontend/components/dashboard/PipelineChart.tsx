'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const options = {
  responsive: true,
  plugins: {
    legend: {
      position: 'top' as const,
    },
    title: {
      display: true,
      text: 'Pipeline Value by City (€)',
    },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: {
        callback: function(value: any) {
          return '€' + value + 'K';
        },
      },
    },
  },
};

const labels = ['Dublin', 'Cork', 'Galway', 'Limerick', 'Waterford'];

const data = {
  labels,
  datasets: [
    {
      label: 'Restaurants',
      data: [320, 180, 120, 80, 40],
      backgroundColor: 'rgba(59, 130, 246, 0.8)',
    },
    {
      label: 'Hotels',
      data: [280, 150, 100, 60, 30],
      backgroundColor: 'rgba(16, 185, 129, 0.8)',
    },
    {
      label: 'Retail',
      data: [240, 120, 80, 40, 20],
      backgroundColor: 'rgba(245, 158, 11, 0.8)',
    },
  ],
};

export function PipelineChart() {
  return (
    <div className="rounded-lg bg-white p-6 shadow">
      <div className="h-80">
        <Bar options={options} data={data} />
      </div>
      <div className="mt-4 text-sm text-gray-500">
        <p>Total pipeline value across all cities: <span className="font-semibold text-gray-900">€1.86M</span></p>
        <p className="mt-1">Average deal size: <span className="font-semibold text-gray-900">€3,450</span></p>
      </div>
    </div>
  );
}