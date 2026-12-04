import { Component } from '@angular/core';

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [],
  templateUrl: './task-list.html',
  styleUrl: './task-list.scss'
})
export class TaskList {

  selectedFilter = 'All';

  tasks = [
    {
      id: 1,
      title: 'Design login interface',
      description: 'Create the login page design.',
      project: 'Website Redesign',
      priority: 'High',
      status: 'Completed',
      deadline: '10 December 2026'
    },
    {
      id: 2,
      title: 'Create database schema',
      description: 'Design the application database.',
      project: 'Mobile Application',
      priority: 'High',
      status: 'In Progress',
      deadline: '15 December 2026'
    },
    {
      id: 3,
      title: 'Prepare documentation',
      description: 'Write the project documentation.',
      project: 'Task Management',
      priority: 'Medium',
      status: 'Pending',
      deadline: '18 December 2026'
    },
    {
      id: 4,
      title: 'Implement navigation',
      description: 'Create the main application navigation.',
      project: 'Website Redesign',
      priority: 'Medium',
      status: 'In Progress',
      deadline: '20 December 2026'
    },
    {
      id: 5,
      title: 'Test registration form',
      description: 'Verify registration form validation.',
      project: 'Mobile Application',
      priority: 'Low',
      status: 'Completed',
      deadline: '12 December 2026'
    }
  ];

  get filteredTasks() {
    if (this.selectedFilter === 'All') {
      return this.tasks;
    }

    return this.tasks.filter(
      task => task.status === this.selectedFilter
    );
  }

  changeFilter(filter: string): void {
    this.selectedFilter = filter;
  }
}