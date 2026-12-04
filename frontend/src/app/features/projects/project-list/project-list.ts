import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './project-list.html',
  styleUrl: './project-list.scss'
})
export class ProjectList {

  projects = [
    {
      id: 1,
      name: 'Website Redesign',
      description: 'Redesigning the company website and improving user experience.',
      progress: 75,
      tasks: 12,
      completed: 9,
      color: 'lavender',
      deadline: '20 December 2026'
    },
    {
      id: 2,
      name: 'Mobile Application',
      description: 'Developing a mobile application for project management.',
      progress: 45,
      tasks: 20,
      completed: 9,
      color: 'pink',
      deadline: '25 December 2026'
    },
    {
      id: 3,
      name: 'Task Management',
      description: 'Building a platform to organize daily tasks.',
      progress: 90,
      tasks: 10,
      completed: 9,
      color: 'mint',
      deadline: '15 December 2026'
    },
    {
      id: 4,
      name: 'Marketing Campaign',
      description: 'Preparing a new digital marketing campaign.',
      progress: 30,
      tasks: 10,
      completed: 3,
      color: 'peach',
      deadline: '30 December 2026'
    }
  ];
}