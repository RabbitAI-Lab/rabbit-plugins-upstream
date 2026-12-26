## Description:

Generate HTML visualization reports. Simple mode: single-page responsive (Tailwind+Mermaid). Complex mode: multi-page fixed 1017x720px with 13+ SVG charts and Chrome screenshot.

This skill is ready for commercial/non-commercial use.

## Publisher:

[paudyyin](https://clawhub.ai/user/paudyyin)

### License/Terms of Use:

MIT-0

## Use Case:

Developers, analysts, and report authors use this skill to turn analysis, code review findings, project health information, and presentation material into HTML reports. It supports quick responsive single-page reports and fixed-size multi-page presentation-style reports.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill may rely on external CDNs or WebSearch for unsupported diagram structures.

Mitigation: Avoid including confidential report details in search queries, and use local or vetted assets when external network access is not appropriate.

Risk: Generated HTML reports can contain incorrect, misleading, or unintended content before review.

Mitigation: Review generated HTML, charts, and screenshots before sharing or publishing reports.

Risk: The skill is optimized for Chinese-style HTML reports and specific Chinese font assumptions.

Mitigation: Validate typography, layout, and localization for the target audience before distribution.

## Reference(s):

- [ClawHub Skill Page](https://clawhub.ai/paudyyin/skills/html-report)
- [Canvas and Structure Rules](artifact/templates/complex/01-canvas.md)
- [Design System and Visual Templates](artifact/templates/complex/02-design-system.md)
- [Layout Workflow](artifact/templates/complex/03-layout.md)
- [Color and Font Rules](artifact/templates/complex/04-color-font.md)
- [Content and Chart Guidance](artifact/templates/complex/05-content.md)
- [Generation Workflow and Quality Checklist](artifact/templates/complex/06-workflow.md)
- [Special Page Patterns](artifact/templates/complex/07-special-pages.md)
- [Extended SVG Chart Library](artifact/templates/complex/08-svg-extended.md)
- [Report Components](artifact/templates/complex/09-components.md)
- [Business Diagram Types](artifact/templates/complex/10-diagram-types.md)

## Skill Output:

**Output Type(s):** [Text, Markdown, Code, Shell commands, Configuration, Guidance]

**Output Format:** [Markdown guidance with HTML, CSS, SVG, Mermaid, and shell command snippets]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Produces single-page responsive HTML reports or multi-page fixed-size HTML presentation reports; complex mode may include screenshot instructions for Chrome or Puppeteer.]

## Skill Version(s):

2.0.0 (source: frontmatter and release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
