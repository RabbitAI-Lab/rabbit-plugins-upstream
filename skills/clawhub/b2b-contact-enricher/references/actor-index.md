# Actor index

Every Actor this skill routes to. All are pay-per-event, need no cookies or login, and return one row per input entry with `_status`, `_input` and, on a row that is not a result, `_error`

Prices are per 1,000 results, read from the Apify API on 2026-12-09, and every run adds $0.0002 for the start. The Pricing tab of each Actor is the authority. Misses are free everywhere. Plan names: Free, Starter, Scale, Business; the plans above Business pay the Business price. One number means every plan pays it

On the Free Apify plan each Actor gives an account 500 rows a month (found rows and misses alike) and up to 100 rows per run; `people-database-search`, `b2b-leads-finder`, `b2b-leads-with-phones` and `sales-navigator-search` return up to 25 rows per run when started through the API, which includes an agent, the MCP server and n8n. Counts and previews stay free. Any paid Apify plan lifts these limits

Fetch the input schema before building input:

    apify actors info "ACTOR_ID" --input --json \
      --user-agent b2bsearch-skills/apify-b2b-contact-enrichment 2>/dev/null

## From a LinkedIn profile URL

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/profile-lookup` | `profileUrls`, `contacts`, `includePhones`, `includeSocialLinks`, `mustHave`, `compact` | full career profile: `fullName`, `headline`, `jobTitle`, `companyName`, `experience`, `education`, `skills`; with `contacts: true` also `email`, `emailType`, `phone`, `workEmails`, `personalEmails` | $3.20 on Free and Starter, $2.88 on Scale, $2.56 on Business and up; $8 on Free and Starter, $7.20 on Scale, $6.40 on Business and up with contacts; a phone found adds $10 on Free and Starter, $9 on Scale, $8 on Business and up, social links add $3 |
| `b2bsearch/linkedin-email-finder` | `profileUrls`, `includePersonalEmails`, `includeProfilesWithoutEmail`, `includePhones`, `includeSocialLinks` (the last three are off by default) | `email`, `emailType` (`work_current`, `work_other`, `personal`), `workEmails`, `emailCount`, `fullName`, `jobTitle`, `companyName`, `profileUrl`, the full profile on the row | $10 on Free and Starter, $9 on Scale, $8 on Business and up for an address at the current employer or a personal one; $3.50 on Free and Starter, $3.15 on Scale, $2.80 on Business and up when only an earlier work address is on record; no address and no `includeProfilesWithoutEmail`, no charge |
| `b2bsearch/linkedin-to-phone` | `profileUrls` | `primaryPhone`, `phones`, `phoneCount`, `fullName`, `jobTitle`, `company` | $18 on Free and Starter, $16 on Scale, $14 on Business and up per profile with a verified mobile |

## From an email address

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/reverse-email-lookup` | `emails`, `contacts`, `includePhones`, `includeSocialLinks`, `mustHave`, `compact` | the person: `fullName`, `jobTitle`, `companyName`, `profileUrl`, `location`, career history; `contacts: true` adds their other emails, phones and social links (the route to an employer, a job title, or an X or Facebook link) | $6 on Free and Starter, $4.50 on Scale, $2.56 on Business and up; $8 on Free and Starter, $7.20 on Scale, $6.40 on Business and up with contacts |
| `b2bsearch/email-to-linkedin` | `emails` (a name beside a work address raises the hit rate) | `linkedinUrl`, `fullName`, `jobTitle`, `company`, `matchedVia` | $6 on Free and Starter, $4.50 on Scale, $2.56 on Business and up |
| `b2bsearch/email-to-phone` | `emails` | `primaryPhone`, `phones`, `linkedinUrl`, `fullName` | $18 on Free and Starter, $16 on Scale, $14 on Business and up |

## From a social handle

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/social-handle-lookup` | `network` (`github`, `twitter`, `facebook`), `handles`, `contacts`, `mustHave`, `compact` | the person's full profile; with `contacts: true` also emails and phones (the route to an email or phone from a handle, and for GitHub handles) | $3.20 on Free and Starter, $2.88 on Scale, $2.56 on Business and up; $8 on Free and Starter, $7.20 on Scale, $6.40 on Business and up with contacts |
| `b2bsearch/facebook-to-email` | `profiles` | `primaryEmail`, `workEmails`, `personalEmails`, `linkedinUrl` | $8 on Free and Starter, $7.20 on Scale, $6.40 on Business and up |

## From a name

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/name-to-profile` | `names` ("Jane Doe, example.com"), `companyDomain`, `includeFullProfile` (on by default), `contacts` | LinkedIn profile URL and, unless `includeFullProfile` is off, the full career profile; namesakes come back as a free refusal | $3.20 on Free and Starter, $2.88 on Scale, $2.56 on Business and up, plus $2 on Free and Starter, $1.80 on Scale, $1.60 on Business and up for the full profile; $8 on Free and Starter, $7.20 on Scale, $6.40 on Business and up with contacts |
| `b2bsearch/work-email-finder` | `lookups` (`domain` plus `full_name`, or `first_name` and `last_name`), `csv`, `csvFile`, `verifyTopCandidate` | `candidates` (ranked work email candidates, each with its evidence), `email`, `email_validity` | $8 on Free and Starter, $7.20 on Scale, $6.40 on Business and up per name with candidates; a verified top candidate adds $6 on Free and Starter, $5.40 on Scale, $4.80 on Business and up |
| `b2bsearch/name-to-phone` | `names` ("Jane Doe, example.com"), `companyDomain` | `primaryPhone`, `phones`, `phoneCount`, `linkedinUrl`, `fullName`, `jobTitle` | $18 on Free and Starter, $16 on Scale, $14 on Business and up per name with a number |

## From a company domain

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/domain-to-decision-makers` | `domains`, `roles`, `maxPerCompany`, `includeEmails` (on by default), `titleKeywords` | founders, C-level, VPs, directors: `fullName`, `jobTitle`, `seniority`, `linkedinUrl`, `email`, `emailType`, `hasWorkEmail` | $3.20 per person, plus $4.80 on Free and Starter, $4.30 on Scale, $3.80 on Business and up per person delivered with an email; `includeEmails: false` drops the email and its charge |
| `b2bsearch/company-employees` | `companies`, `roles`, `titleContains`, `titleExcludes`, `profileDetail` (`roster` / `profile` / `contacts`), `maxRows` | current staff: `fullName`, `title`, `seniority`, `profileUrl`, `hasWorkEmail`, and the employer on every row | $2.25 on Free and Starter, $1.85 on Scale, $1.10 on Business and up roster; $6 on Free and Starter, $4.50 on Scale, $3 on Business and up profile; $9 on Free and Starter, $7.50 on Scale, $6 on Business and up with contacts |
| `b2bsearch/domain-to-company` | `domains` | the company: `companyName`, `linkedinUrl`, `employeeCount`, `employeeRange`, `industry`, `country`, `hqLocality`, `founded`, `lastRoundType`, `lastRoundAmountUsd` | $6.50 on Free and Starter, $5.50 on Scale, $4.40 on Business and up |
| `b2bsearch/former-employees-finder` | `companyDomains`, `leftAfterYear`, `onlyWithCurrentEmployer`, `titleKeywords`, `pastTitleKeywords`, `seniority`, `countries`, `previewOnly` (on by default), `maxResults` | people who left: `fullName`, `linkedinUrl`, `currentTitle`, `currentCompany`, `currentCompanyDomain`, `formerCompany`, `hasWorkEmail` | $0.10 on Free and Starter, $0.09 on Scale, $0.08 on Business and up per page of up to 50 people; count preview free |
| `b2bsearch/new-hires-finder` | `companyDomains`, `sinceMonths` or `since`, `seniority`, `departments`, `jobTitles`, `countries`, `maxPerCompany`, `maxResults`, `includeEmails` (on by default) | people who joined recently: `fullName`, `jobTitle`, `seniority`, `startedAt`, `previousCompany`, `previousTitle`, `previousEndedAt`, `linkedinUrl`, `email`, `hasWorkEmail` | $3.20 per new hire, plus $3.60 per hire delivered with an email; companies with nobody new free |
| `b2bsearch/lookalike-company-finder` | `seedDomains`, `maxPerSeed`, `sameCountry`, `sameSize`, `countries` | similar companies: `companyName`, `domain`, `linkedinUrl`, `industry`, `employeeCount`, `country`, `founded`, `lastRoundType`, `matchedOn` | $1.50 on Free and Starter, $1.35 on Scale, $1.20 on Business and up per lookalike; seed and duplicates free |

## Search

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/people-database-search` | `mode` (`people` / `count` / `market`), `countries`, `countryGroups`, `titleKeywords`, `titleMatch`, `seniority`, `departments`, `companyDomains`, `employerIndustries`, `employeeCountMin` / `Max`, `pastEmployerDomains`, `localityKeywords`, `segments`, `maxPerCompany`, `excludeDatasets`, `mustHave`, `maxResults`, `profileDetail` | people: `fullName`, `jobTitle`, `companyName`, `companyDomain`, `profileUrl`, `hasWorkEmail`, `hasPersonalEmail`, `personId`; market rows: `dimension`, `value`, `count`, `share` | row $2 on Free and Starter, $1.80 on Scale, $1.40 on Business and up; profile $6 on Free and Starter, $5.10 on Scale, $3.90 on Business and up; contacts $10.50 on Free and Starter, $9.15 on Scale, $7.50 on Business and up; count and market modes have no per-row charge |
| `b2bsearch/b2b-leads-finder` | `jobTitles`, `seniority`, `departments`, `countries`, `cities`, `industries`, `companySizeMin` / `Max`, `companyDomains`, `keywords`, `emailType` (`any` / `work` / `personal`), `includePhones` (off by default), `maxPerCompany`, `excludeDatasets`, `maxResults`, `apolloUrl` | leads: `fullName`, `firstName`, `lastName`, `jobTitle`, `email`, `emailType`, `workEmail`, `personalEmail`, `companyName`, `companyDomain`, `companySize`, `linkedinUrl`, `phoneOnRecord` | $3 on the Free Apify plan, $2.50 on Starter, $2 on Scale, $1.50 on Business and up per lead with an email; a phone found adds $5 on the Free Apify plan, $4 on Starter, $3.50 on Scale, $3 on Business and up; people without an email are free |
| `b2bsearch/b2b-leads-with-phones` | the leads filters above, `phoneRequired` (on by default), `apolloUrl` | leads with a verified mobile and a live email | lead and phone prices as for `b2b-leads-finder` |
| `b2bsearch/sales-navigator-search` | `salesNavigatorUrl` (a lead-search results page), `mode`, `profileDetail` | the people the search describes, no Sales Navigator seat or cookies | same three tiers as `people-database-search` |
| `b2bsearch/company-database-search` | `countries`, `industries`, `hqLocations`, `employeesMin` / `Max`, `foundedFrom` / `To`, `hasFunding`, `fundingRounds`, `fundedAfter`, `sort`, `previewOnly`, `maxResults` | companies, largest first: `name`, `domain`, `linkedinUrl`, `industry`, `employeeCount`, `funding`, `description` | $2 on Free and Starter, $1.75 on Scale, $1.50 on Business and up; count preview free |

Through an MCP agent, `b2b-leads-finder`, `company-database-search` and `domain-to-decision-makers` also answer one request through a dedicated tool without a run: up to 25 leads, 100 companies, or 10 domains with 25 people each (250 people at most). Anything bigger, or a rerun with `excludeDatasets`, goes through `call-actor`

## Bulk

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/bulk-people-enrichment` | `csv` (file or link; columns `email`, `profile_url`, `github`, `twitter`, `facebook`, `full_name`, `domain`), `contacts`, `includePhones`, `includeSocialLinks`, `mustHave`, `compact` | one enriched row per CSV row, up to 50,000 rows per run | $3.20; $8 with contacts; a phone found adds $10 on Free and Starter, $9 on Scale, $8 on Business and up, social links add $3 |

## Job postings and hiring

| Actor | Input | Returns | Price |
|-------|-------|---------|-------|
| `b2bsearch/linkedin-job-search-api` | `titleSearch`, `descriptionSearch` (boolean), `locationSearch`, `timeRange`, employer, size, industry, seniority, salary, `previewOnly`, `limit`, `decisionMakers` | 50M+ postings from the last 180 days with the employer card; `previewOnly` returns counts and breakdowns free | $1.60 on Free and Starter, $1.40 on Scale, $1.20 on Business and up per job; $3.20 per decision maker or hiring-manager profile |
| `b2bsearch/linkedin-jobs-scraper` | `jobTitles`, `locations`, `company`, `postedLimit`, `experienceLevel`, `maxItems`, `decisionMakers` | the same postings in the shape of a jobs scraper: job, full description, company card, recruiter | $0.80 on Free and Starter, $0.70 on Scale, $0.60 on Business and up per job; $3.20 per decision maker |
| `b2bsearch/hiring-companies-finder` | `jobTitles`, `locations`, `maxCompanies`, `postedLimit`, `previewOnly`, `decisionMakers` | employers hiring for a role now, with open postings and the company card; agencies left out | $2.40 on Free and Starter, $2.10 on Scale, $1.80 on Business and up per employer; $3.20 per decision maker |

## Retired ids and their successors

These ids still run but are no longer developed, and two no longer exist. Use the successor

| Retired id | Use instead |
|---|---|
| `company-email-format-finder` | `work-email-finder` (a name and a domain in, ranked candidates out) |
| `waterfall-lead-enrichment` | `bulk-people-enrichment`; bare company domains go to `domain-to-company` |
| `email-to-company` | `reverse-email-lookup`, or `domain-to-company` for the company card |
| `email-to-twitter`, `email-to-facebook` (removed) | `reverse-email-lookup` with `contacts: true` (social links on the row) |
| `twitter-to-email`, `facebook-to-phone` | `social-handle-lookup` with `contacts: true` |
| `twitter-to-linkedin`, `facebook-to-linkedin` (removed) | `social-handle-lookup` |
