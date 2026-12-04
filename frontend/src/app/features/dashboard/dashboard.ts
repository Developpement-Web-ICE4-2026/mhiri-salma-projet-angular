import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard {

  stats = [
    {
      title: 'Total Projects',
      value: 8,
      icon: 'bi-folder2-open',
      color: 'lavender'
    },
    {
      title: 'Total Tasks',
      value: 24,
      icon: 'bi-list-check',
      color: 'pink'
    },
    {
      title: 'Completed Tasks',
      value: 16,
      icon: 'bi-check-circle',
      color: 'mint'
    },
    {
      title: 'Pending Tasks',
      value: 8,
      icon: 'bi-clock',
      color: 'peach'
    }
  ];

  recentProjects = [
    {
      id: 1,
      name: 'Website Redesign',
      description: 'Redesigning the company website.',
      progress: 75,
      color: 'lavender'
    },
    {
      id: 2,
      name: 'Mobile Application',
      description: 'Developing a mobile application.',
      progress: 45,
      color: 'pink'
    },
    {
      id: 3,
      name: 'Task Management',
      description: 'Building a task management platform.',
      progress: 90,
      color: 'mint'
    }
  ];

  recentTasks = [
    {
      title: 'Design login interface',
      project: 'Website Redesign',
      status: 'Completed',
      color: 'mint'
    },
    {
      title: 'Create database schema',
      project: 'Mobile Application',
      status: 'In Progress',
      color: 'lavender'
    },
    {
      title: 'Prepare project documentation',
      project: 'Task Management',
      status: 'Pending',
      color: 'peach'
    }
  ];
}