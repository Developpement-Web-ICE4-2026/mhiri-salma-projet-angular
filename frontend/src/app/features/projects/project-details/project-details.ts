import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-project-details',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './project-details.html',
  styleUrl: './project-details.scss'
})
export class ProjectDetails implements OnInit {

  projectId = 0;

  projects = [
    {
      id: 1,
      name: 'Website Redesign',
      description: 'Redesigning the company website and improving user experience.',
      progress: 75,
      deadline: '20 December 2026',
      status: 'In Progress',
      color: 'lavender'
    },
    {
      id: 2,
      name: 'Mobile Application',
      description: 'Developing a mobile application for project management.',
      progress: 45,
      deadline: '25 December 2026',
      status: 'In Progress',
      color: 'pink'
    },
    {
      id: 3,
      name: 'Task Management',
      description: 'Building a platform to organize daily tasks.',
      progress: 90,
      deadline: '15 December 2026',
      status: 'In Progress',
      color: 'mint'
    },
    {
      id: 4,
      name: 'Marketing Campaign',
      description: 'Preparing a new digital marketing campaign.',
      progress: 30,
      deadline: '30 December 2026',
      status: 'Pending',
      color: 'peach'
    }
  ];

  project = this.projects[0];

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.projectId = Number(params.get('id'));

      this.project =
        this.projects.find(p => p.id === this.projectId) ??
        this.projects[0];
    });
  }
}