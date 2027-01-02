# Drafts

An engross draft is GitHub-flavored Markdown, with a few conventions that
make the parts of a legal document. A complete example is at the end.

## Front matter

Optional YAML between `---` lines at the top of the draft:

- `attach`: PDFs to attach after the document's own pages, with paths
  relative to the draft: a path, or a list of paths, or of `file` with
  `pages`, in qpdf's syntax for page ranges (`1-3,5`; `z` is the last
  page). Attached pages keep their own footers, and the document's "Page 1
  of 4" counts only its own pages.
- `style`: `formal`, `plain`, or `certificate`, in place of the style that
  engross picks (see "Styles").
- `author`: the PDF's author, unless `--author` gives one.

## Placeholders

- A `[bracketed phrase]` is a placeholder. A value fills it in, brackets
  and all, wherever it appears, the front matter included; the value's key
  is the phrase, in any case, with its runs of spaces as one. A placeholder
  that no value fills in stays open, highlighted, and counted in the draft
  footer.
- Square brackets always make a placeholder, even escaped. Links
  (`[text](url)`) and footnotes (`[^1]`) don't. Use parentheses for
  anything else in brackets.
- A paragraph that is nothing but a placeholder is a drafting note, such
  as `[Note to draft: confirm the price with counsel.]`, set apart in a box.
  It counts as open: delete it before the final version.
- In a signature block or a form, a placeholder is a blank to fill in by
  hand: it isn't open, unless a value fills it in.

## Title and headings

- `# Title`: the document's title, centered, in capitals. A title that ends
  with "of" and a company's name, such as
  `# Bylaws of The Poetical Science Company`, sets them on lines of their
  own.
- `## Article 1: Definitions`, or `## Article 1. Definitions`: an article,
  its label centered over its title.
- `## Exhibit A: Form of Agreement`: an attachment, on a new page, its label
  centered over its title. So are `Schedule`, `Annex`, `Appendix`, and
  `Attachment`.
- Any other `##` heading is a section heading, and `###` a sub-heading.

## Clauses and paragraphs

In the formal style:

- A paragraph that begins with a label is a numbered clause, its first
  line indented one step for each level: `1.1` or `1.1.`, or the `A.` of a
  recital, at the first level; `(a)` or `(1)` at the second; and `(i)`,
  `(ii)`, and so on, at the third. Write the label yourself, as the
  paragraph's first word; a caption after it may be bold, as in `1.1
  **Fees.** The Company pays...`. Three-part numbers such as `1.1.1` aren't
  labels.
- A line that begins `1.` is a Markdown list item, not a clause. A short
  agreement can number its clauses so, as a list. A longer one numbers its
  sections, as in `## 1. Services`, or `## Article 1: Services`, and their
  clauses `1.1`, `1.2`, and so on.
- A paragraph that begins with "Whereas,", "Resolved,", "Resolved
  Further,", "Further Resolved,", "Now, Therefore,", or "In Witness
  Whereof," (or the same in capitals) sets that phrase in bold.
- Other paragraphs have their first line indented.

In any style:

- A paragraph that is all bold, such as `**COMPANY:**`, is a caption that
  stays with what follows it.
- `<!-- pagebreak -->` begins a new page.
- Tables, lists, emphasis, links, footnotes, block quotes, and images (with
  paths relative to the draft) are as in GitHub-flavored Markdown.

## Signature blocks

A signature block is a paragraph of `Label: value` lines whose first label
is `Signature:`. End each line but the last with a backslash (`\`), which
makes a hard line break; without it, the lines run together. Put a caption
before it, with the party's capacity or name. The block is set on the right
half of the page: a rule to sign on, then the other lines beneath it.

```markdown
**THE POETICAL SCIENCE COMPANY**

Signature: [signature]\
Name: Ada Lovelace\
Title: Chief Executive Officer\
Date: [date]
```

- `Signature: [signature]`, or a bare `Signature:`, is for the party that
  the `Name:` line names to sign on paper, or with `engross --sign NAME`,
  which also fills in the `Date:` line. The name may be a placeholder that
  a value fills in.
- `Signature: {{signature}}` is for an e-signature service. The markers
  `{{signature}}`, `{{initials}}`, `{{name}}`, and `{{date}}` make fields
  that the service places where they are, in a signature block or in a
  form. No other marker is allowed, and a document with any marker must
  have a `{{signature}}`; engross fails (exit 65) otherwise, as the service
  would. A line without a marker, such as `Name: Grace Hopper`, is printed
  as it's written.

```markdown
**PURCHASER:**

Signature: {{signature}}\
Name: [purchaser name]\
Date: {{date}}
```

## Forms

A paragraph of `Label: value` lines, with hard line breaks, that has a
placeholder or a field in it is a form: each placeholder is a blank that
runs to the end of its line.

```markdown
Name: [name]\
Address: [address]\
Initials: {{initials}}
```

## Styles

Engross picks the style from the draft, unless `style` in the front matter
names one:

- `formal`: a draft with a signature block. Numbered clauses, lead-ins,
  and indented paragraphs.
- `certificate`: a draft whose title ends with "Stock Certificate", "Unit
  Certificate", or "Share Certificate". The first page has a border, the
  short lines before the first `##` section are centered, and each `##`
  section begins a new page.
- `plain`: any other draft, such as a memo. Paragraphs are set flush, and
  a numbered label is just text; give `style: formal` for clauses without
  a signature block.

## Example

```markdown
---
attach:
  - file: plan.pdf
    pages: 1-3
---

# Stock Purchase Agreement of The Poetical Science Company

This Stock Purchase Agreement (the "Agreement") is made as of [date of
signing] between The Poetical Science Company, a Delaware corporation (the
"Company"), and [purchaser name] (the "Purchaser").

## Article 1: Purchase and Sale

1.1 Sale of Stock. The Purchaser buys [number of shares] shares of the
Company's Common Stock at $0.0001 per share.

1.2 Closing. The closing takes place on the date of this Agreement, when:

(a) the Company delivers the shares; and

(b) the Purchaser pays the price.

[Note to draft: confirm the number of shares with the cap table.]

In Witness Whereof, the parties have signed this Agreement.

**COMPANY:**

Signature: [signature]\
Name: Ada Lovelace\
Title: Chief Executive Officer\
Date: [date]

**PURCHASER:**

Signature: {{signature}}\
Name: [purchaser name]\
Date: {{date}}

## Exhibit A: Equity Incentive Plan

The plan follows.
```

`engross --check` lists `[date of signing]`, `[purchaser name]`, `[number
of shares]`, and the drafting note as open; the blanks of the signature
blocks aren't. Once those are filled in and the note is deleted, `engross
--sign "Ada Lovelace"` signs the company's block, and the purchaser signs
with an e-signature service. The first three pages of `plan.pdf` follow the
exhibit.
