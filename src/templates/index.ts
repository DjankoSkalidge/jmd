// Built-in templates for File → New from Template.
import projectIdea from "./project-idea.md?raw";
import skill from "./skill.md?raw";

export interface Template {
  id: string;
  name: string;
  description: string;
  /** Suggested file name for the first save. */
  fileName: string;
  content: string;
}

export const templates: Template[] = [
  {
    id: "project-idea",
    name: "Project idea",
    description: "Pitch a new project: problem, idea, key features, scope, stack and first steps.",
    fileName: "project_idea.md",
    content: projectIdea,
  },
  {
    id: "skill",
    name: "Agent skill (SKILL.md)",
    description: "A skill for Claude and other agents: YAML front matter with name and description, then instructions.",
    fileName: "SKILL.md",
    content: skill,
  },
];
