/**
 * init-skill: Initialize a new skill with template SKILL.md
 */

import { existsSync, mkdirSync, writeFileSync, readFileSync } from "fs";
import { join, dirname } from "path";

export interface InitSkillOptions {
  skillName: string;
  description?: string;
  worksBestAt?: string;
  includeScripts?: boolean;
  includeReferences?: boolean;
  includeExamples?: boolean;
  includePostmortem?: boolean;
}

const SKILL_TEMPLATE = `\`\`\`\`skill
---
name: {{SKILL_NAME}}
description: {{DESCRIPTION}}
metadata:
  author: your-team@microsoft.com
  version: "1.0.0"{{WORKS_BEST_AT}}
---

# {{TITLE}}

## Overview

TODO: Add a brief overview of what this skill does.

## When to Use

Use this skill when:
- TODO: Add trigger conditions

## Quick Start

\`\`\`bash
# Example command
npx -y bun .github/skills/telemetry/helix.ts <command> --option value
\`\`\`

## Workflow

### Step 1: TODO

TODO: Document the workflow steps

## Reference

- TODO: Add reference links
{{POSTMORTEM_SECTION}}
## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- TODO: Add trigger keywords

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Basic | "TODO" | TODO |

### Known Limitations

- TODO: Document known limitations
\`\`\`\`
`;

const POSTMORTEM_TEMPLATE = `
## Postmortem Protocol

When encountering difficulties during execution:

1. **Detect**: Recognize repeated failures or suboptimal execution
2. **Analyze**: Identify what's missing or incorrect in the skill
3. **Propose**: Ask user for permission:
   > "我刚才发现执行流程有一些问题：[问题描述]。我想修改 skills 来完善下一次的流程，请问你是否同意我去修改？"
4. **Wait**: Get explicit user approval before modifying skill files
5. **Update**: Make targeted improvements

`;

function findRepoRoot(): string {
  let dir = process.cwd();
  while (dir !== dirname(dir)) {
    if (existsSync(join(dir, ".git"))) {
      return dir;
    }
    dir = dirname(dir);
  }
  return process.cwd();
}

export async function cmdInitSkill(options: InitSkillOptions): Promise<void> {
  const { 
    skillName, 
    description = "TODO: Add skill description. Use when asked to TODO.",
    worksBestAt,
    includeScripts = false,
    includeReferences = false,
    includeExamples = false,
    includePostmortem = false,
  } = options;

  if (!skillName) {
    throw new Error("Skill name is required. Use --skill-name <name>");
  }

  // Validate skill name
  if (!/^[a-z0-9-]+$/.test(skillName)) {
    throw new Error("Skill name must be lowercase with hyphens only (e.g., 'my-skill-name')");
  }

  const repoRoot = findRepoRoot();
  const skillDir = join(repoRoot, ".github", "skills", skillName);

  if (existsSync(skillDir)) {
    throw new Error(`Skill directory already exists: ${skillDir}`);
  }

  console.log(`🚀 Creating skill: ${skillName}`);
  console.log(`   Location: ${skillDir}`);

  // Create directories
  mkdirSync(skillDir, { recursive: true });
  console.log(`   ✅ Created skill directory`);

  if (includeScripts) {
    mkdirSync(join(skillDir, "scripts"), { recursive: true });
    console.log(`   ✅ Created scripts/`);
  }

  if (includeReferences) {
    mkdirSync(join(skillDir, "references"), { recursive: true });
    console.log(`   ✅ Created references/`);
  }

  if (includeExamples) {
    mkdirSync(join(skillDir, "examples"), { recursive: true });
    console.log(`   ✅ Created examples/`);
  }

  // Generate SKILL.md content
  const title = skillName
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  const worksBestAtYaml = worksBestAt ? `\n  works-best-at: ${worksBestAt}` : "";
  const postmortemSection = includePostmortem ? POSTMORTEM_TEMPLATE : "";

  const content = SKILL_TEMPLATE
    .replace(/{{SKILL_NAME}}/g, skillName)
    .replace(/{{TITLE}}/g, title)
    .replace(/{{DESCRIPTION}}/g, description)
    .replace(/{{WORKS_BEST_AT}}/g, worksBestAtYaml)
    .replace(/{{POSTMORTEM_SECTION}}/g, postmortemSection);

  writeFileSync(join(skillDir, "SKILL.md"), content);
  console.log(`   ✅ Created SKILL.md`);

  console.log(`\n✨ Skill created successfully!`);
  console.log(`\nNext steps:`);
  console.log(`  1. Edit ${join(skillDir, "SKILL.md")}`);
  console.log(`  2. Replace TODO placeholders with actual content`);
  console.log(`  3. Update the description for proper skill triggering`);
}
